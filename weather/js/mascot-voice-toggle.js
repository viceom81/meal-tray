/*
 * mascot-voice-toggle.js — 말하기(안내 멘트) 작은 스위치 두 개 (서울정문학교 상황판)
 * ------------------------------------------------------------
 * ① 정이·무니 오른쪽 「말하기」 스위치: 정이·무니를 누를 때 나오는 옷차림 안내 멘트만 켜고 꺼요.
 *    - 꺼도 정이·무니를 누르면 아래 메뉴(바)·딩동 소리·깡충 움직임은 그대로예요. 멘트만 안 나와요.
 *    - 기기마다 기억: localStorage 'jm-weather.mascotvoice' ('1' 켬 · '0' 끔, 기본 켬)
 *    - 훅: js/mascot-outfit.js 의 say() 맨 앞 한 줄(JMMascotVoice.allow())
 * ② 하단 바 「관리」 바로 위 「안내 멘트」 스위치: 상황판 전체의 말하는 멘트(설정 메뉴의 '음성 안내'와 같은 값)를 켜고 꺼요.
 *    - 효과음·버튼 소리·수업 종·배경 소리는 건드리지 않아요.
 *    - 훅: js/app.js 의 JMBoard.voicePref(on) 한 줄(설정 메뉴 soundPrefs.voice 를 바꾸고 저장·적용·소리 단추 갱신)
 *    - ②가 꺼지면 모든 멘트가 꺼지고 ①은 흐리게(꺼진 모습) 보여요. ②가 켜져 있을 때만 ①로 옷차림 멘트를 따로 꺼요.
 * 관리 화면 「화면 설정」: 정이·무니 말하기 · 토끼 옆 스위치 보이기 · 하단 바 스위치 보이기(모두 이 기기에만)
 * 사용 기록(usage-log): btn:mascot_voice_on / btn:mascot_voice_off / btn:bar_voice_on / btn:bar_voice_off
 * 점검: 주소 ?mvdebug → 콘솔에 JMMascotVoice.info()
 */
(function (global) {
  'use strict';
  var K_ON = 'jm-weather.mascotvoice', K_SHOW = 'jm-weather.mascotvoice.show', K_BAR_SHOW = 'jm-weather.barvoice.show', K_SP = 'jm-weather.soundPrefs';
  var M = { lastSay: 0, saidCount: 0, blocked: 0, el: null, bar: null, tip: 0 };

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function flag(k) { return lsGet(k) !== '0'; } // 기본 켬
  function log(t, d) { try { if (global.UsageLog) UsageLog.log(t, d); } catch (e) {} }

  /* ── 상태 ── */
  function mascotOn() { return flag(K_ON); }
  function showMascot() { return flag(K_SHOW); }
  function showBar() { return flag(K_BAR_SHOW); }
  // 상황판 전체 음성 안내(설정 메뉴 '음성 안내' + '모두 끄기')
  function voiceOn() {
    var B = global.JMBoard;
    if (B && B.voicePref) { try { return !!B.voicePref(); } catch (e) {} }
    try { var p = JSON.parse(lsGet(K_SP) || 'null') || {}; return p.master !== false && p.voice !== false; } catch (e) { return true; }
  }
  // 정이·무니 옷차림 멘트를 낼까요? (mascot-outfit.js say() 가 물어봐요)
  function allow() {
    if (!mascotOn()) { M.blocked++; return false; }
    M.lastSay = Date.now(); M.saidCount++;
    return true;
  }

  /* ── 바꾸기 ── */
  function stopMascotLine() {
    // 옷차림 멘트를 말한 지 얼마 안 됐고 아직 말하는 중일 때만 멈춰요(다른 음성 안내는 건드리지 않게)
    if (Date.now() - M.lastSay > 12000) return;
    try { var sy = global.speechSynthesis; if (sy && (sy.speaking || sy.pending)) sy.cancel(); } catch (e) {}
  }
  function setMascot(on, src) {
    on = !!on; lsSet(K_ON, on ? '1' : '0');
    if (!on) stopMascotLine();
    if (src !== 'admin') log('btn', on ? 'mascot_voice_on' : 'mascot_voice_off');
    render();
  }
  function setVoice(on) {
    var B = global.JMBoard; on = !!on;
    if (B && B.voicePref) { try { B.voicePref(on); } catch (e) {} }
    log('btn', on ? 'bar_voice_on' : 'bar_voice_off');
    render();
  }
  function setShow(k, on) { lsSet(k, on ? '1' : '0'); render(); }

  /* ── 그림(아이콘) ── */
  var ICON_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" fill-opacity=".18"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6"/><path d="M18 7a7 7 0 0 1 0 10"/></svg>';
  var ICON_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" fill-opacity=".18"/><path d="M16 10l4.5 4.5M20.5 10L16 14.5"/></svg>';

  /* ── ① 정이·무니 옆 스위치 ── */
  function buildMascot() {
    var layer = document.getElementById('sceneLayer'), m = document.getElementById('mascot');
    if (!layer || !m || M.el) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'mvToggle'; b.className = 'mv-tg';
    b.innerHTML = '<span class="mv-ic"></span><span class="mv-tx">말하기</span><span class="mv-sw" aria-hidden="true"><i></i></span><span class="mv-tip" role="status" aria-live="polite"></span>';
    // 정이·무니 누르기로 번지지 않게(메뉴가 열리거나 바깥 누르기로 닫히지 않게)
    // app.js 는 document 잡기 단계(pointerdown)에서 '바 바깥 누르기 → 바 닫기'를 해요 → window 잡기 단계에서 먼저 멈춰요
    if (!M.capt) { M.capt = 1; global.addEventListener('pointerdown', function (e) { if (e.target && e.target.closest && e.target.closest('#mvToggle')) e.stopPropagation(); }, true); }
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend'].forEach(function (t) { b.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    b.addEventListener('click', function (e) {
      e.stopPropagation(); e.preventDefault();
      if (!voiceOn()) { tip('아래 메뉴의 「안내 멘트」가 꺼져 있어요'); return; }
      setMascot(!mascotOn());
      tip(mascotOn() ? '정이·무니가 말해요' : '정이·무니가 조용해요');
    });
    b.addEventListener('keydown', function (e) { e.stopPropagation(); }); // Enter·Space 는 단추 기본 동작(click)으로
    layer.appendChild(b); M.el = b;
    place();
  }
  function tip(text) {
    if (!M.el) return; var t = M.el.querySelector('.mv-tip'); if (!t) return;
    t.textContent = text; M.el.classList.add('tip-on');
    clearTimeout(M.tip); M.tip = setTimeout(function () { M.el.classList.remove('tip-on'); }, 1800);
  }
  // 정이·무니 오른쪽 아래, 무대(1920×1080) 안쪽에 붙여요
  function place() {
    var b = M.el, m = document.getElementById('mascot'); if (!b || !m) return;
    var L = parseFloat(m.style.left), T = parseFloat(m.style.top), W = parseFloat(m.style.width), H = parseFloat(m.style.height);
    if (!(L >= 0) || !(W > 0)) { L = m.offsetLeft; T = m.offsetTop; W = m.offsetWidth; H = m.offsetHeight; }
    if (!(W > 0)) return;
    var bw = 44, bh = 80;
    var x = Math.min(L + W + 2, 1920 - bw - 3), y = Math.min(T + H - bh - 6, 1080 - bh - 4);
    b.style.left = Math.round(x) + 'px'; b.style.top = Math.round(Math.max(0, y)) + 'px';
  }

  /* ── ② 하단 바 「관리」 위 스위치 ── */
  function buildBar() {
    var box = document.getElementById('barBtns'); if (!box) return;
    var adm = box.querySelector('.bar-admin'); if (!adm) return;
    if (adm.parentNode && adm.parentNode.classList && adm.parentNode.classList.contains('mvb-col') && M.bar && M.bar.isConnected) return;
    var col = document.createElement('div'); col.className = 'mvb-col';
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'mvb-tg'; b.id = 'mvBarToggle';
    b.innerHTML = '<span class="mvb-row"><span class="mv-ic"></span><span class="mv-sw" aria-hidden="true"><i></i></span></span><span class="mvb-tx">안내 멘트</span>';
    b.addEventListener('click', function () {
      try { if (global.JMBoard && JMBoard.chime) JMBoard.chime(); } catch (x) {} // 버튼 소리(설정의 '버튼 소리'를 따라요)
      setVoice(!voiceOn());
    });
    box.insertBefore(col, adm); col.appendChild(b); col.appendChild(adm);
    M.bar = b;
  }

  /* ── 모습 맞추기 ── */
  function render() {
    var v = voiceOn(), mo = mascotOn();
    if (M.el) {
      var eff = v && mo;
      M.el.hidden = !showMascot();
      M.el.classList.toggle('on', eff); M.el.classList.toggle('dim', !v);
      M.el.setAttribute('aria-pressed', eff ? 'true' : 'false');
      M.el.setAttribute('aria-label', !v ? '정이·무니 말하기 — 안내 멘트가 꺼져 있어요(아래 메뉴에서 켜요)' : (mo ? '정이·무니 말하기 끄기' : '정이·무니 말하기 켜기'));
      if (!v) M.el.setAttribute('aria-disabled', 'true'); else M.el.removeAttribute('aria-disabled');
      M.el.title = !v ? '안내 멘트가 꺼져 있어요' : (mo ? '정이·무니 말하기: 켬' : '정이·무니 말하기: 끔');
      var ic = M.el.querySelector('.mv-ic'), want = eff ? ICON_ON : ICON_OFF;
      if (ic.getAttribute('data-k') !== String(eff)) { ic.innerHTML = want; ic.setAttribute('data-k', String(eff)); }
    }
    if (M.bar) {
      var col = M.bar.parentNode;
      M.bar.hidden = !showBar(); if (col && col.classList) col.classList.toggle('mvb-solo', !showBar());
      M.bar.classList.toggle('on', v);
      M.bar.setAttribute('aria-pressed', v ? 'true' : 'false');
      M.bar.setAttribute('aria-label', v ? '안내 멘트 끄기' : '안내 멘트 켜기');
      M.bar.title = '안내 멘트: ' + (v ? '켬' : '끔') + ' (효과음·종소리는 그대로)';
      var bi = M.bar.querySelector('.mv-ic');
      if (bi.getAttribute('data-k') !== String(v)) { bi.innerHTML = v ? ICON_ON : ICON_OFF; bi.setAttribute('data-k', String(v)); }
    }
    renderAdmin();
  }

  /* ── 관리 화면 「화면 설정」 (js/admin.js 는 고치지 않고 열릴 때 붙여요) ── */
  var ADM_ROWS = [
    { k: 'on', label: '정이·무니 말하기', sub: '정이·무니를 누를 때 옷차림 안내 멘트' },
    { k: 'show', label: '토끼 옆 「말하기」 스위치 보이기', sub: '끄면 스위치만 숨어요(설정은 그대로)' },
    { k: 'bar', label: '하단 바 「안내 멘트」 스위치 보이기', sub: '「관리」 버튼 위' }
  ];
  function admVal(k) { return k === 'on' ? mascotOn() : k === 'show' ? showMascot() : showBar(); }
  function mountAdmin() {
    var pane = document.querySelector('.adm-pane[data-pane="conf"]'); if (!pane || pane.querySelector('.mv-adm')) return;
    var box = document.createElement('div'); box.className = 'mv-adm';
    box.innerHTML = '<b class="mv-adm-h">정이·무니 말하기 <small>(이 기기에만)</small></b>' + ADM_ROWS.map(function (r) {
      return '<label class="mv-adm-row"><input type="checkbox" data-mv-adm="' + r.k + '"><span>' + r.label + ' <small>' + r.sub + '</small></span></label>';
    }).join('') + '<p class="adm-note small">상황판 전체 멘트는 하단 바 「안내 멘트」 스위치나 오른쪽 위 소리(설정) 메뉴의 「음성 안내」로 켜고 꺼요.</p>';
    var act = pane.querySelector('.adm-actions'); // 「저장」 줄 다음
    if (act && act.nextSibling) pane.insertBefore(box, act.nextSibling); else pane.appendChild(box);
    box.addEventListener('change', function (e) {
      var k = e.target && e.target.getAttribute('data-mv-adm'); if (!k) return;
      var on = e.target.checked;
      if (k === 'on') setMascot(on, 'admin'); else if (k === 'show') setShow(K_SHOW, on); else setShow(K_BAR_SHOW, on);
    });
    renderAdmin();
  }
  function renderAdmin() {
    var box = document.querySelector('.mv-adm'); if (!box) return;
    box.querySelectorAll('[data-mv-adm]').forEach(function (i) { i.checked = admVal(i.getAttribute('data-mv-adm')); });
  }

  /* ── 시작 ── */
  function init() {
    buildMascot(); buildBar(); render();
    var box = document.getElementById('barBtns');
    if (box && global.MutationObserver) new MutationObserver(function () { buildBar(); render(); }).observe(box, { childList: true }); // 바를 다시 만들 때
    if (global.MutationObserver) new MutationObserver(function () { if (document.body.classList.contains('adm-open')) mountAdmin(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    // 설정 메뉴(소리)에서 바꾸면 바로 맞춰요 + 혹시 몰라 2초마다 한 번
    document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#sndMenu')) setTimeout(render, 0); });
    global.addEventListener('storage', function (e) { if (!e.key || e.key === K_ON || e.key === K_SP || e.key === K_SHOW || e.key === K_BAR_SHOW) render(); });
    setInterval(function () { if (!document.hidden) render(); }, 2000);
    var n = 0, t = setInterval(function () { place(); if (++n > 20) clearInterval(t); }, 500); // 마스코트 자리(mascot_rect.json)를 받은 뒤
    global.addEventListener('resize', place);
    document.addEventListener('jm-env', place);
    if (/[?&]mvdebug\b/.test(location.search)) setTimeout(function () { console.log('[mascot-voice]', info()); }, 3000);
  }
  function info() { return { mascotOn: mascotOn(), voiceOn: voiceOn(), showMascot: showMascot(), showBar: showBar(), saidCount: M.saidCount, blocked: M.blocked, lastSay: M.lastSay }; }

  global.JMMascotVoice = { allow: allow, on: mascotOn, set: setMascot, voiceOn: voiceOn, setVoice: setVoice, place: place, render: render, info: info };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
