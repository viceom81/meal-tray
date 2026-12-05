/*
 * mobile.js — 휴대폰·태블릿에서 앱으로 쓰기 좋게(전자칠판 1920×1080 화면은 바꾸지 않아요) · 서울정문학교
 * ------------------------------------------------------------------------------------------
 * 1) 안전 영역(노치·둥근 모서리): JMMobile.insets() → app.js fit() 이 무대를 그 안쪽에 맞춰요(데스크톱·전자칠판은 전부 0).
 * 2) 세로로 든 폰(너비 760px 미만): 아래에 작은 안내 「가로로 돌리면 더 크게 보여요」(✕ 로 닫으면 이번 접속 동안 안 보여요).
 *    「가로로 보기」 단추: 전체 화면 + 가로 고정(되는 기기만). 세로·폴드 펼침에서 창이 열리면 그 창을 화면 가득(zoomBox → app.js fit()).
 * 3) 화면 꺼짐 방지(Wake Lock): 설정 > 「화면 항상 켜기」(기기별, 기본 꺼짐). 폰·전자칠판 모두 쓸 수 있어요. 지원 안 하는 브라우저면 줄을 숨겨요.
 *    (화면이 가려졌다 돌아오면 자동으로 다시 걸어요.) 사용 기록: btn:wake_on · btn:wake_off
 */
(function (global) {
  'use strict';
  var LS = 'jm-weather.wake', SS = 'jm-weather.mobhint.closed';
  var probe, hint, sentinel = null, row;

  function log(t, d) { try { global.UsageLog && UsageLog.log(t, d); } catch (e) {} }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  // ---- 1) 안전 영역 ----
  function ensureProbe() {
    if (probe || !document.body) return;
    probe = document.createElement('div'); probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(probe);
  }
  function insets() {
    ensureProbe();
    if (!probe) return { t: 0, r: 0, b: 0, l: 0 };
    var c = getComputedStyle(probe);
    var n = function (v) { return parseFloat(v) || 0; };
    return { t: n(c.paddingTop), r: n(c.paddingRight), b: n(c.paddingBottom), l: n(c.paddingLeft) };
  }

  // ---- 2) 세로 폰 안내 ----
  function isPhonePortrait() { return global.innerWidth < 760 && global.innerHeight > global.innerWidth; }
  function renderHint() {
    var closed = false; try { closed = sessionStorage.getItem(SS) === '1'; } catch (e) {}
    var show = isPhonePortrait() && !closed;
    if (!show) { if (hint) hint.hidden = true; return; }
    if (!hint) {
      hint = document.createElement('div'); hint.id = 'mobHint'; hint.className = 'mob-hint'; hint.setAttribute('role', 'status');
      hint.innerHTML = '<span class="mh-ic" aria-hidden="true">📱</span><span class="mh-tx">가로로 돌리면 크게 보여요</span>' +
        '<button type="button" class="mh-go">가로로 보기</button>' +
        '<button type="button" class="mh-x" aria-label="안내 닫기">✕</button>';
      hint.querySelector('.mh-x').addEventListener('click', function () { try { sessionStorage.setItem(SS, '1'); } catch (e) {} hint.hidden = true; });
      hint.querySelector('.mh-go').addEventListener('click', goLandscape);
      document.body.appendChild(hint);
    }
    hint.hidden = false;
  }

  // 「가로로 보기」: 전체 화면 + 가로 고정(안드로이드 크롬·설치한 앱). 안 되는 기기면 직접 돌리라고 알려 줘요.
  function goLandscape() {
    var tx = hint && hint.querySelector('.mh-tx');
    var fail = function () { if (tx) tx.textContent = '자동 회전을 켜고 돌려 주세요'; };
    log('btn', 'mob_landscape');
    try {
      var de = document.documentElement, rq = de.requestFullscreen || de.webkitRequestFullscreen;
      var lock = function () { try { return global.screen.orientation.lock('landscape').then(function () {}, fail); } catch (e) { fail(); } };
      if (!rq || !global.screen || !screen.orientation || !screen.orientation.lock) { fail(); return; }
      var r = rq.call(de); if (r && r.then) r.then(lock, fail); else lock();
    } catch (e) { fail(); }
  }

  // ---- 2-2) 세로·정사각형에 가까운 화면(폰 세로·폴드 펼침)에서 창이 열리면, 줄어든 16:9 무대 대신 그 창을 화면 가득 보여 줘요 ----
  // 무대 안의 창 상자 자리(무대 좌표)를 알려 주면 app.js fit() 이 그 상자에 맞춰 무대를 키워요. 전자칠판·PC(가로 1.5배 이상)는 늘 null.
  var BOXES = '#modal > #modalBox, .sg-ov > .gl-box, #adm > .adm-box', zKey = '', zTimer = 0;
  function narrow() { return global.innerWidth / Math.max(1, global.innerHeight) < 1.5; }
  function openBox() {
    var st = document.getElementById('stage'); if (!st) return null;
    var list = st.querySelectorAll(BOXES), i, el;
    for (i = list.length - 1; i >= 0; i--) { el = list[i]; if (el.offsetWidth > 300 && el.getClientRects().length && !(el.parentNode && el.parentNode.hidden)) return el; }
    return null;
  }
  function zoomBox() {
    if (!narrow()) return null;
    var el = openBox(), st = document.getElementById('stage'); if (!el) return null;
    var sr = st.getBoundingClientRect(), k = sr.width / 1920; if (!(k > 0)) return null;
    var r = el.getBoundingClientRect();
    return { cx: ((r.left + r.right) / 2 - sr.left) / k, cy: ((r.top + r.bottom) / 2 - sr.top) / k, w: el.offsetWidth, h: el.offsetHeight };
  }
  function zoomCheck() {
    zTimer = 0;
    var z = zoomBox(), key = z ? [Math.round(z.cx / 8), Math.round(z.cy / 8), Math.round(z.w / 8), Math.round(z.h / 8)].join(',') : '';
    if (key === zKey) return; zKey = key;
    try { global.dispatchEvent(new Event('resize')); } catch (e) {}
  }
  function zoomSoon() { if (!narrow() && !zKey) return; if (!zTimer) zTimer = setTimeout(zoomCheck, 80); }
  function watchZoom() {
    var ui = document.getElementById('ui'); if (!ui || !global.MutationObserver) return;
    new MutationObserver(function () { zoomSoon(); setTimeout(zoomSoon, 420); }).observe(ui, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    global.addEventListener('resize', function () { setTimeout(zoomSoon, 0); });
  }

  // ---- 3) 화면 꺼짐 방지 ----
  function supported() { return !!(global.navigator && navigator.wakeLock && navigator.wakeLock.request); }
  function wantOn() { return lsGet(LS) === '1'; }
  function acquire() {
    if (!supported() || sentinel || document.visibilityState !== 'visible') return;
    try {
      navigator.wakeLock.request('screen').then(function (s) {
        sentinel = s; s.addEventListener('release', function () { if (sentinel === s) sentinel = null; });
        if (!wantOn()) release();
      }, function () { sentinel = null; });
    } catch (e) { sentinel = null; }
  }
  function release() { var s = sentinel; sentinel = null; if (s) { try { s.release(); } catch (e) {} } }
  function setWake(on) {
    lsSet(LS, on ? '1' : '0'); renderRow(); log('btn', on ? 'wake_on' : 'wake_off');
    if (on) acquire(); else release();
  }
  function renderRow() { if (!row) return; var on = wantOn(); row.classList.toggle('on', on); row.setAttribute('aria-checked', on ? 'true' : 'false'); }

  // ---- 5) 설정 창 묶음 나누기: 한 줄로 길게 이어지던 스위치를 「소리 / 화면 / 우리 반」 제목으로 나눠요(순서·동작은 그대로, 제목만 끼워 넣음) ----
  function groupSettings() {
    var m = document.getElementById('sndMenu'); if (!m || m.querySelector('.snd-sec')) return;
    var put = function (before, text) { if (!before || before.parentNode !== m) return; var d = document.createElement('div'); d.className = 'nv-sec snd-sec'; d.textContent = text; m.insertBefore(d, before); };
    put(document.getElementById('sndAll'), '소리');
    put(document.getElementById('visRow'), '화면');
    var nv = m.querySelector('.nv-sec:not(.snd-sec)'); if (nv && /소식/.test(nv.textContent)) nv.textContent = '우리 반 · 소식 보기';
    var vol = m.querySelector('.snd-vol'), vc = document.getElementById('vcBox'), note = m.querySelector('.snd-note'), vis = m.querySelector('.snd-sec + #visRow') ? document.getElementById('visRow').previousSibling : null;
    // 소리 크기·목소리는 「소리」 묶음 안으로(「화면」 제목 바로 앞)
    if (vis) [vol, vc, note].forEach(function (el) { if (el && el.parentNode === m) m.insertBefore(el, vis); });
  }

  function init() {
    groupSettings();
    ensureProbe(); renderHint(); watchZoom();
    global.addEventListener('resize', renderHint);
    global.addEventListener('orientationchange', function () { setTimeout(function () { renderHint(); try { global.dispatchEvent(new Event('resize')); } catch (e) {} }, 300); });
    row = document.getElementById('wlRow');
    if (row) {
      if (!supported()) row.hidden = true;
      else { row.addEventListener('click', function () { setWake(!wantOn()); }); renderRow(); }
    }
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && wantOn()) acquire(); });
    document.addEventListener('pointerdown', function () { if (wantOn() && !sentinel) acquire(); }, { passive: true }); // 처음 눌렀을 때 다시 시도
    if (wantOn()) acquire();
    // 첫 화면 맞춤 때 안전 영역이 아직 0이었을 수 있으니, 준비된 뒤 한 번 더 맞춰요
    setTimeout(function () { try { global.dispatchEvent(new Event('resize')); } catch (e) {} }, 400);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  global.JMMobile = { insets: insets, zoomBox: zoomBox, setWake: setWake, wakeOn: wantOn, supported: supported };
})(window);
