/*
 * suggest.js — 기둥 메시지함(우체통, 예전 이름 건의함) · 누르면 메시지함 창(js/msgbox.js: 메시지·답장·개발자 노트·관리자 받은편지함). 패들렛(QR·쓰러 가기)은 보조 「다른 방법」
 * ※ 화면에 보이는 이름만 「메시지함」으로 바꿨어요. 파일·함수 이름·localStorage 키·usage log 키는 그대로예요.
 * ------------------------------------------------------------
 * - 주소: config.js 의 WEATHER_CONFIG.suggestBox.url (공개용 쓰기 주소만. 관리자 주소·계정 정보는 넣지 않아요)
 * - QR: lib/qrcode.js(MIT, 외부 호출 없이 그림으로 직접 그림)
 * - 미리 보기(iframe)는 「여기서 바로 쓰기」를 눌렀을 때만 불러와요(안 열리면 QR·새 창 링크 사용)
 * - 설정 > 「메시지함 보이기」 스위치(기기별). 사용 기록: popup:suggest · btn:suggest_go · btn:suggest_preview
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.suggestBox) || {};
  var LS = 'jm-weather.suggest.show';
  var btn, ov, built = false;

  function lsGet() { try { return localStorage.getItem(LS); } catch (e) { return null; } }
  function showOn() { var v = lsGet(); return v == null ? C.enabled !== false : v === '1'; }
  function setShow(on) { try { localStorage.setItem(LS, on ? '1' : '0'); } catch (e) {} render(); renderRow(); }
  function log(t, d) { try { global.UsageLog && UsageLog.log(t, d); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var BOX_SVG = '<svg viewBox="0 0 64 84" aria-hidden="true">' +
    '<ellipse cx="32" cy="80" rx="22" ry="3" fill="rgba(0,0,0,.18)"/>' +
    '<rect x="4" y="6" width="56" height="64" rx="14" fill="#E8463B" stroke="#A92A22" stroke-width="3"/>' +
    '<rect x="4" y="6" width="56" height="22" rx="14" fill="#F2685D"/>' +
    '<rect x="13" y="20" width="38" height="7" rx="3.5" fill="#5B1510"/>' +
    '<g transform="translate(15 33)"><rect width="34" height="22" rx="3" fill="#FFF"/><path d="M1 2l16 12L33 2" fill="none" stroke="#E8463B" stroke-width="2.4" stroke-linejoin="round"/></g>' +
    '<rect x="14" y="58" width="36" height="9" rx="4.5" fill="#FFF3C4"/>' +
    '<text x="32" y="65.6" font-size="8" font-weight="700" text-anchor="middle" fill="#8A4B00" font-family="Jua,sans-serif">메시지함</text>' +
    // 개발자 각인: 위쪽 밝은 빨강 면에 음각처럼(아래 흐린 하이라이트 + 짙은 빨강 글씨)
    '<g class="sg-engrave" font-family="\'Jua\',\'Malgun Gothic\',sans-serif" font-size="6.8" font-style="italic" font-weight="700" text-anchor="middle" aria-hidden="true">' +
    '<text x="32" y="16.9" fill="#FFB1A8" fill-opacity=".6" textLength="38" lengthAdjust="spacingAndGlyphs">To. Eom J. H</text>' +
    '<text x="32" y="16.2" fill="#8E1F18" fill-opacity=".85" textLength="38" lengthAdjust="spacingAndGlyphs">To. Eom J. H</text></g></svg>';

  function qrSvg(text) {
    try {
      var q = global.qrcode(0, 'M'); q.addData(text); q.make();
      var n = q.getModuleCount(), m = 3, size = n + m * 2, d = '';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
      return '<svg viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges" role="img" aria-label="패들렛 QR 코드"><rect width="' + size + '" height="' + size + '" fill="#FFF"/><path d="' + d + '" fill="#111"/></svg>';
    } catch (e) { return ''; }
  }

  function place() {
    if (!btn || !global.Scene || !Scene.art) return;
    var p = Scene.art(C.x, C.y);
    btn.style.left = p.x + 'px'; btn.style.top = p.y + 'px';
    btn.style.width = (C.w * 1.2) + 'px'; btn.style.height = (C.h * 1.2) + 'px';
  }
  function render() { if (btn) btn.hidden = !(showOn() && canOpen()); }

  function legacyHtml() {
    if (!C.url) return '';
    return '<details class="sg-legacy"><summary>패들렛으로 쓰기 <small>(다른 방법)</small></summary>' +
      '<div class="sg-body"><div class="sg-qr">' + qrSvg(C.url) + '<p>휴대폰·태블릿으로 찍어 보세요</p></div>' +
      '<div class="sg-info"><ul><li>글·<b>그림·사진·말(소리)</b>로 남겨도 돼요. 이름은 <b>안 써도</b> 돼요.</li></ul>' +
      '<a class="sg-go" href="' + esc(C.url) + '" target="_blank" rel="noopener" data-sg-go>패들렛 건의 쓰러 가기 ✏️</a>' +
      (C.embed ? '<button type="button" class="sg-pv" data-sg-pv>여기서 바로 보기</button>' : '') +
      '</div></div><div class="sg-frame" hidden></div></details>';
  }
  function canOpen() { return !!(C.url || (global.MsgBox && MsgBox.available()) || (C.school && C.msgApiUrl)); } // 다른 학교(school): 서버가 학교를 모를 때도 열어서 「○○ 메시지함 준비 중」을 보여요
  function close() { if (global.MsgBox) MsgBox.unmount(); if (ov) { ov.hidden = true; ov.innerHTML = ''; } if (btn) btn.focus({ preventScroll: true }); }
  function open() {
    if (!canOpen()) return;
    log('popup', 'suggest');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'sgOv'; ov.className = 'sg-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '메시지함');
      (document.getElementById('ui') || document.body).appendChild(ov);
    }
    ov.hidden = false;
    ov.innerHTML = '<div class="sg-back" data-sg-x></div><div class="sg-box sg-wide">' +
      '<div class="sg-head"><span class="sg-title">📮 메시지함</span><button type="button" class="sg-x" data-sg-x aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="3" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>' +
      '<div id="sgMsgRoot" class="sg-msgroot"></div><p class="sg-dev">To. Eom J. H · 상황판 개발자</p></div>';
    ov.querySelectorAll('[data-sg-x]').forEach(function (b) { b.addEventListener('click', close); });
    var root = ov.querySelector('#sgMsgRoot');
    if (global.MsgBox) MsgBox.mount(root, { legacy: legacyHtml() }); else root.innerHTML = legacyHtml().replace('<details class="sg-legacy">', '<details class="sg-legacy" open>');
    ov.addEventListener('click', function (e) {
      var go = e.target.closest && e.target.closest('[data-sg-go]'); if (go) { log('btn', 'suggest_go'); return; }
      var pv = e.target.closest && e.target.closest('[data-sg-pv]');
      if (pv) {
        log('btn', 'suggest_preview');
        var fr = ov.querySelector('.sg-frame'); fr.hidden = false;
        fr.innerHTML = '<iframe src="' + esc(C.embed) + '" title="패들렛 미리 보기" loading="lazy" referrerpolicy="no-referrer"></iframe><p>화면이 비어 있으면 QR을 찍거나 「패들렛 건의 쓰러 가기」를 눌러 주세요.</p>'; pv.hidden = true;
      }
    });
    var x = ov.querySelector('.sg-x'); if (x) x.focus({ preventScroll: true });
  }

  // 우편함 아이콘 알림: 숫자 배지 + 은은한 빛(관리자: 안 읽은 메시지, 사용자: 새 답장, 모두: 새 개발자 노트)
  function setBadge(n, kind) {
    if (!btn) return;
    var b = btn.querySelector('.sg-badge'); if (!b) return;
    n = n > 0 ? n : 0;
    b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n);
    btn.classList.toggle('has-new', n > 0); btn.setAttribute('data-kind', n ? (kind || '') : '');
    btn.setAttribute('aria-label', '메시지함' + (n ? ' — 새 ' + (kind === 'admin' ? '메시지' : kind === 'note' ? '개발자 노트' : kind === 'mix' ? '알림' : '답장') + ' ' + n + '개' : ' — 누르면 메시지·건의를 쓸 수 있어요'));
  }

  var row;
  function renderRow() { if (!row) return; var on = showOn(); row.classList.toggle('on', on); row.setAttribute('aria-checked', on ? 'true' : 'false'); }

  function init() {
    var layer = document.getElementById('sceneLayer'); if (!layer || !canOpen()) return;
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'sgBox'; btn.className = 'sg-box-btn';
    btn.setAttribute('aria-label', '메시지함 — 누르면 메시지·건의를 쓸 수 있어요'); btn.setAttribute('aria-haspopup', 'dialog');
    btn.innerHTML = BOX_SVG + '<span class="sg-badge" hidden aria-hidden="true"></span>'; layer.appendChild(btn);
    try { if (global.MsgBox) setBadge(MsgBox.badge(), MsgBox.isAdmin() ? 'admin' : 'user'); } catch (e) {}
    btn.addEventListener('click', open);
    row = document.getElementById('sgRow');
    if (row) { row.addEventListener('click', function () { setShow(!showOn()); }); renderRow(); }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov && !ov.hidden) close(); });
    place(); render();
    // 장면 그림이 준비된 뒤·창 크기가 바뀔 때 자리를 다시 잡아요
    var n = 0, t = setInterval(function () { place(); if (++n > 20) clearInterval(t); }, 500);
    global.addEventListener('resize', place);
    document.addEventListener('jm-env', place);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  global.SuggestBox = { open: open, close: close, setShow: setShow, place: place, setBadge: setBadge };
})(window);
