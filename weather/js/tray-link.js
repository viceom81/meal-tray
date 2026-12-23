/*
 * tray-link.js — 「급식판 차리기」 상황판 진입점 + 앱 안 창 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 학생용 웹앱 「오늘의 급식판 차리기」(../tray/, 같은 오리진)를 상황판 안의 창(iframe)으로 열어 줘요. 상황판을 떠나지 않고 하고, 닫으면 바로 상황판이에요.
 * 열리는 곳(학습 모음 창의 급식 카드 옆): 날짜 간판 「오늘 하루」 · 시간 간판 · 「학습지 총모음」 급식 줄 (js/bundle.js 가 JMTray.open 을 불러요).
 *   · 하단 바의 「급식」 단추는 그대로 급식판 학습지 앱(루트)으로 가요. 그 앱 위쪽에 「학생이 직접 해 보기: 급식판 차리기」 단추가 있어요.
 * 창 규칙(기존 .sg-ov 방식): 열려 있는 동안 점심시간 영상 창·쉬는 시간 동요 창·쉬는 시간 안내창은 알아서 비켜요(blocked() 가 .sg-ov 를 봐요) → 닫으면 남은 시간 안에서 다시 떠요.
 *   점심시간의 위쪽 남은 시간 칩은 그대로예요(칩 옆에 단추를 더하지 않았어요). 전체 화면 영상·동요 재생 중에는 열지 않아요.
 *   소리: 열면 상황판 배경음·음성 안내를 잠시 끄고(JMBoard.duck) 닫으면 되돌려요. 급식판 차리기 안의 소리는 그 앱이 알아서 해요.
 *   전자칠판 터치: 닫기 단추는 크게(높이 84px), 바깥 어두운 곳을 눌러도 닫히지 않아요(학생이 놓다가 실수로 닫히지 않게). Esc 로도 닫혀요.
 * 켜기/끄기: 관리 화면 「급식판 차리기」 탭(기본 켬, 이 기기에만 저장 localStorage 'jm-weather.tray'). 끄면 학습 모음의 카드가 사라져요. ?tray=off 로 이번에만 끄기, ?tray=on 으로 켜기.
 * 사용 기록: jm-usage { type:'popup', detail:'tray' } (열 때마다 1번) — 반별 통계에서는 「급식」으로 합쳐 세요.
 * 직접 주소 접속(2026-12-03): 급식판(루트 ../ · ../tray/) · 시간표(../timetable/) · 달력(../calendar/ · ../calendar/print.html)은 상황판을 거치지 않고
 *   주소로 바로 들어오면 이 상황판 첫 화면으로 돌려보내요(각 페이지 <head> 맨 위 「상황판 거쳐 오기」, 상황판 링크는 ?from=board 를 붙여요).
 *   그때 붙는 ?via=meal|tray|timetable|calendar 를 여기서
 *   ① 주소에서 바로 지우고(새로 고침해도 다시 세지 않게) ② 사용 기록 direct:<via> 를 1번 남기고(「직접 주소 접속(급식판)」·「…(시간표)」·「…(달력)」)
 *   ③ 정이·무니 위에 「급식판은 여기서 열어요」(시간표·달력은 그 이름) 말풍선을 몇 초 보여 줘요(누르면 정이·무니 메뉴가 열려요). 관리자 모드 기기는 「직접 열기」 링크가 더 붙어요.
 *   반별 통계 서버는 정해진 기능 이름만 받아서 direct:* 는 보내지 않아요(돌려보내진 뒤 「급식」 단추를 누르면 그게 '급식'으로 세어져요. 두 번 세지 않게).
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.tray) || {};
  var LS = 'jm-weather.tray';
  var SRC = '../tray/?from=board';
  var Q = new URLSearchParams(global.location ? global.location.search : '');
  var ov = null, opener = null;

  function lsOn() { try { var j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j && typeof j.on === 'boolean') return j.on; } catch (e) {} return C.enabled !== false; }
  function enabled() { var q = Q.get('tray'); return q === 'off' ? false : q === 'on' ? true : lsOn(); }
  function setOn(on) { try { localStorage.setItem(LS, JSON.stringify({ v: 1, on: !!on })); } catch (e) {} }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function B() { return global.JMBoard || {}; }
  function mascot() { return B().bubbleImg ? B().bubbleImg() : 'img/mascot/mascot_idle.png'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function isOpen() { return !!(ov && !ov.hidden); }

  var CLOSE = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var ICON = 'bar/icons/btn_tray.svg'; // 카드 그림: 다섯 칸 식판

  function other() { // 전체 화면 재생(점심 영상·동요)이 떠 있으면 열지 않아요
    return !!document.querySelector('#lunchFs, #songFs, .vid-ov');
  }
  function build() {
    ov = document.createElement('div'); ov.id = 'trayOv'; ov.className = 'sg-ov tl-ov'; ov.hidden = true;
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '오늘의 급식판 차리기');
    ov.innerHTML = '<div class="tl-back"></div><div class="tl-box">' +
      '<div class="tl-head"><img class="tl-mas" alt="" src="' + esc(mascot()) + '"><b class="tl-title">급식판 차리기</b>' +
      '<button type="button" class="tl-x" aria-label="급식판 차리기 닫기">' + CLOSE + '<span>닫기</span></button></div>' +
      '<div class="tl-body"><p class="tl-wait">급식판을 펴는 중이에요…</p></div></div>';
    ov.querySelector('.tl-x').addEventListener('click', close);
    (document.getElementById('ui') || document.body).appendChild(ov);
  }
  function open() {
    if (!enabled() || isOpen() || other()) return false;
    try { if (B().modalName && B().modalName() && B().closeModal) B().closeModal(); } catch (e) {} // 학습 모음 창은 닫고 열어요
    opener = document.activeElement;
    if (!ov) build();
    var body = ov.querySelector('.tl-body');
    var im = ov.querySelector('.tl-mas'), s = mascot(); if (im && im.getAttribute('src') !== s) im.setAttribute('src', s);
    var f = document.createElement('iframe'); f.className = 'tl-frame'; f.title = '오늘의 급식판 차리기'; f.setAttribute('allow', 'autoplay; fullscreen'); f.src = SRC;
    f.addEventListener('load', function () { try { f.contentWindow.addEventListener('keydown', onKey); } catch (e) {} }); // 급식판 안을 누른 뒤에도 Esc 로 닫혀요
    body.appendChild(f);
    ov.hidden = false;
    log('popup', 'tray');
    try { if (B().duck) B().duck(true); } catch (e) {}
    document.addEventListener('keydown', onKey, true);
    var x = ov.querySelector('.tl-x'); if (x) x.focus({ preventScroll: true });
    return true;
  }
  function close() {
    if (!isOpen()) return;
    var body = ov.querySelector('.tl-body'), f = body.querySelector('iframe');
    if (f) { f.src = 'about:blank'; f.remove(); } // 안에서 나던 소리·읽기도 같이 멈춰요
    try { if (global.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    ov.hidden = true;
    document.removeEventListener('keydown', onKey, true);
    try { if (B().duck) B().duck(false); } catch (e) {}
    try { if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true }); } catch (e) {}
    opener = null;
  }
  function onKey(e) { if (e.key === 'Escape' && isOpen()) { e.stopPropagation(); close(); } }

  // ───────── 관리 화면 「급식판 차리기」 탭 ─────────
  var api = null;
  function $(s) { return api.el.querySelector('.adm-tl ' + s); }
  var HTML = '<div class="adm-sg adm-tl">' +
    '<p class="adm-note">학습 모음 창(날짜 간판 · 시간 간판 · 학습지 총모음)의 <b>「급식판 차리기」</b> 카드를 이 기기에서 보일지 정해요. 누르면 상황판 안에 <b>오늘의 급식판 차리기</b>가 창으로 열려요(학생이 급식 사진을 식판 칸에 놓는 활동). 기본은 켬이에요.</p>' +
    '<div class="sg-row"><b>급식판 차리기 카드</b><label class="sg-sw"><input type="checkbox" id="tlOn"> <span id="tlOnT"></span></label></div>' +
    '<div class="adm-actions"><button type="button" class="adm-btn main" id="tlSave">저장</button><button type="button" class="adm-btn soft" id="tlTest">지금 열어 보기</button><span id="tlMsg" class="adm-msg" role="status"></span></div>' +
    '</div>';
  function msg(t, k) { var m = $('#tlMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (k ? ' ' + k : ''); } }
  function paint() { $('#tlOn').checked = lsOn(); $('#tlOnT').textContent = $('#tlOn').checked ? '켜짐' : '꺼짐'; }
  var ext = {
    id: 'tray', label: '급식판 차리기', html: HTML,
    init: function (a) {
      api = a;
      $('#tlOn').addEventListener('change', function () { $('#tlOnT').textContent = this.checked ? '켜짐' : '꺼짐'; });
      $('#tlSave').addEventListener('click', function () { setOn($('#tlOn').checked); paint(); msg('저장했어요.', 'ok'); });
      $('#tlTest').addEventListener('click', function () { if (!enabled()) { msg('꺼져 있어요. 켜고 저장한 뒤 열어 보세요.', 'bad'); return; } if (api.close) api.close(); setTimeout(open, 80); });
    },
    show: function () { msg(''); paint(); },
    sync: function () {}
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);

  // ───────── 직접 주소 접속 → 상황판으로 돌려보내진 경우(?via=meal|tray|timetable|calendar) ─────────
  // 페이지마다: 통계 이름표 · 말풍선 제목 · 고를 단추 이름 · 관리자 기기 「직접 열기」 주소(?from=board 로 통과)
  var DIRECT = {
    meal: { name: '직접 주소 접속(급식판)', title: '급식판은 여기서 열어요', btn: '급식', href: '../?from=board' },
    tray: { name: '직접 주소 접속(급식판 차리기)', title: '급식판 차리기도 여기서 열어요', btn: '급식', href: '../tray/?from=board' },
    timetable: { name: '직접 주소 접속(시간표)', title: '시간표는 여기서 열어요', btn: '시간표', href: '../timetable/?from=board' },
    calendar: { name: '직접 주소 접속(달력)', title: '달력은 여기서 열어요', btn: '달력', href: '../calendar/?from=board' } // calendar/print.html 도 via=calendar
  };
  var DIRECT_NAMES = {}; Object.keys(DIRECT).forEach(function (k) { DIRECT_NAMES['direct:' + k] = DIRECT[k].name; });
  try { if (global.UsageLog && UsageLog.NAMES) Object.keys(DIRECT_NAMES).forEach(function (k) { if (!UsageLog.NAMES[k]) UsageLog.NAMES[k] = DIRECT_NAMES[k]; }); } catch (e) {}
  var via = Q.get('via'); via = Object.prototype.hasOwnProperty.call(DIRECT, via) ? via : '';
  if (Q.has('via')) try { var u0 = new URL(location.href); u0.searchParams.delete('via'); history.replaceState(history.state, '', u0.pathname + u0.search + u0.hash); } catch (e) {}
  function adminOn() { try { return global.JMAdminMode ? JMAdminMode.on() : localStorage.getItem('jm-weather.adminmode') === '1'; } catch (e) { return false; } }
  var toast = null, toastT = 0;
  function hideToast() {
    clearTimeout(toastT); if (!toast) return;
    var el = toast; toast = null; el.classList.remove('on');
    setTimeout(function () { if (el.parentNode) el.remove(); }, 400);
  }
  function placeToast(el) { // 정이·무니(#mascot) 바로 위에 꼬리가 오게(무대 1920×1080 좌표). 글꼴이 늦게 와도 다시 맞춰요
    if (!el || !el.parentNode) return;
    var ui = el.parentNode, m = document.getElementById('mascot'), W = ui.offsetWidth || 1920, s = el.style;
    var ur = ui.getBoundingClientRect(), sc = ur.width / W, mr = m ? m.getBoundingClientRect() : null;
    var w = el.offsetWidth, hh = el.offsetHeight;
    if (mr && mr.width > 0 && sc > 0 && w > 0) {
      var cx = (mr.left + mr.width / 2 - ur.left) / sc, top = (mr.top - ur.top) / sc;
      var left = Math.max(24, Math.min(W - w - 24, cx - w + 120));
      s.right = 'auto'; s.bottom = 'auto'; s.left = Math.round(left) + 'px'; s.top = Math.round(Math.max(24, top - hh - 26)) + 'px';
      s.setProperty('--tail', Math.round(Math.max(40, Math.min(w - 40, cx - left))) + 'px');
    } else { s.left = 'auto'; s.top = 'auto'; s.right = '40px'; s.bottom = '240px'; s.setProperty('--tail', '80%'); }
  }
  function showToast(kind) {
    if (toast) return;
    var adm = adminOn(), d = DIRECT[kind] || DIRECT.meal;
    var el = document.createElement('div'); el.className = 'tl-toast' + (adm ? ' adm' : ''); el.setAttribute('role', 'status'); el.setAttribute('data-no-shot', '');
    el.innerHTML = '<img class="tl-toast-mas" alt="" src="' + esc(mascot()) + '">' +
      '<div class="tl-toast-tx"><b>' + esc(d.title) + '</b>' +
      '<span>정이·무니를 누르고 <em>「' + esc(d.btn) + '」</em> 단추를 골라요</span>' +
      (adm ? '<a class="tl-toast-go" href="' + esc(d.href) + '">관리자 기기 · 직접 열기</a>' : '') + '</div>' +
      '<i class="tl-toast-tail" aria-hidden="true"></i>';
    el.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) return; // 「직접 열기」 링크는 그대로
      var m = document.getElementById('mascot');
      hideToast();
      if (m && m.getAttribute('aria-expanded') !== 'true') m.click(); // 정이·무니 메뉴 열기(급식·시간표·달력 단추가 보여요)
    });
    (document.getElementById('ui') || document.body).appendChild(el);
    placeToast(el);
    try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placeToast(el); }); } catch (e) {}
    setTimeout(function () { placeToast(el); }, 450);
    toast = el;
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('on'); }); });
    toastT = setTimeout(hideToast, adm ? 12000 : 7000);
    var bar = document.getElementById('bar'); // 메뉴가 열리면 말풍선은 물러나요
    if (bar && global.MutationObserver) { var mo = new MutationObserver(function () { if (bar.classList.contains('open')) { hideToast(); mo.disconnect(); } }); mo.observe(bar, { attributes: true, attributeFilter: ['class'] }); }
  }
  if (via) {
    try { if (global.UsageLog) UsageLog.log('direct', via); else document.addEventListener('DOMContentLoaded', function () { log('direct', via); }); } catch (e) {}
    var waited = 0;
    (function wait() { // 첫 화면 준비(js/smooth.js 의 jm-boot)가 끝나고 조금 뒤에
      var h = document.documentElement;
      if ((h.classList.contains('jm-boot') || !document.getElementById('mascot')) && waited < 8000) { waited += 200; setTimeout(wait, 200); return; }
      setTimeout(function () { showToast(via); }, 900);
    })();
  }

  global.JMTray = { open: open, close: close, isOpen: isOpen, enabled: enabled, setOn: setOn, icon: ICON, src: SRC, directToast: showToast };
})(window);
