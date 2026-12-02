/*
 * mobile.js — 휴대폰·태블릿에서 앱으로 쓰기 좋게(전자칠판 1920×1080 화면은 바꾸지 않아요) · 서울정문학교
 * ------------------------------------------------------------------------------------------
 * 1) 안전 영역(노치·둥근 모서리): JMMobile.insets() → app.js fit() 이 무대를 그 안쪽에 맞춰요(데스크톱·전자칠판은 전부 0).
 * 2) 세로로 든 폰(너비 760px 미만): 아래에 작은 안내 「가로로 돌리면 더 크게 보여요」(✕ 로 닫으면 이번 접속 동안 안 보여요).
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
      hint.innerHTML = '<span class="mh-ic" aria-hidden="true">📱</span><span class="mh-tx">가로로 돌리면 더 크게 보여요</span>' +
        '<button type="button" class="mh-x" aria-label="안내 닫기">✕</button>';
      hint.querySelector('.mh-x').addEventListener('click', function () { try { sessionStorage.setItem(SS, '1'); } catch (e) {} hint.hidden = true; });
      document.body.appendChild(hint);
    }
    hint.hidden = false;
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

  function init() {
    ensureProbe(); renderHint();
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
  global.JMMobile = { insets: insets, setWake: setWake, wakeOn: wantOn, supported: supported };
})(window);
