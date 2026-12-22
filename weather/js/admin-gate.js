/*
 * admin-gate.js — 교사 전용 기능을 학생 화면에서 숨기는 문: 「선생님 기기」(JMAdminMode)일 때만 보여요 · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------------------------
 * 기준: JMAdminMode.on() (js/admin-mode.js, 관리 키패드·메시지함 로그인 등으로 이 기기를 선생님 기기로 저장한 상태). 이 기기에서만 보이는 것:
 *   · 하루 열기 「바꾸기」(칸·순서·시간 알림·묶음 지우기) — 선생님 기기가 아니면 단추를 꾹(0.7초) 눌러 「선생님이세요?」 확인을 거쳐야 열려요(dayopen.js)
 *   · 학습지 모음의 「선생님 메뉴」 카드(시간표 고치기·활동 설정·소리 설정·날씨 출처) — 선생님 기기가 아니면 안 보여요(bundle.js)
 *   · 설정 메뉴의 「과정」 고르기 — html.jm-gate-lock 일 때 css/admin-gate.css 가 숨겨요.
 *     (「소리 모두 끄기」·소리 켜기/끄기 스위치·소리 크기·소식 학생용/교사용(비밀번호 있음)은 누구나 쓰는 기본 기능이라 그대로 둬요.)
 *   에이랩 「올리기」는 에이랩 담당 영역이라 이 문에 안 걸어요.
 * 이 문은 '표시·편의용'이에요(서버 권한·비밀번호를 대신하지 않아요).
 * 끄기(예전처럼 모두 보이기): config.js 의 adminGate: false (이 기기만: 주소 뒤 ?admin=off). 켜기 되돌리기: ?admin=on 은 필요 없고, 주소에서 빼면 돼요.
 * API: JMAdminGate.active() 문이 켜져 있나 · allowed() 지금 보여 줘도 되나(문이 꺼졌거나 선생님 기기) · ask(cb) 「선생님이세요?」 확인 후 cb ·
 *      hold(el, cb) el 을 꾹(0.7초) 누르면 ask → cb (짧게 누르면 hint 한 줄)
 * 바뀌면 <html> 에 jm-gate-lock(문이 켜져 있고 선생님 기기가 아님) 클래스를 켜고 꺼요 — css 와 아직 안 그려진 화면이 따라가요.
 */
(function (global) {
  'use strict';
  var CFG = global.WEATHER_CONFIG || {}, HOLD = 700, ov = null;
  function offByUrl() { try { return /[?&]admin=off(&|$)/.test(global.location.search); } catch (e) { return false; } }
  function active() { return CFG.adminGate !== false && !offByUrl(); }
  function teacherDev() { try { return !!(global.JMAdminMode && JMAdminMode.on()); } catch (e) { return false; } }
  function allowed() { return !active() || teacherDev(); }
  function paint() { try { document.documentElement.classList.toggle('jm-gate-lock', !allowed()); } catch (e) {} }
  global.addEventListener('jm-admin-mode', paint);
  paint();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint);

  function close() { if (ov) { ov.remove(); ov = null; } document.removeEventListener('keydown', key, true); }
  function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
  function ask(cb, o) {
    if (allowed()) { cb(); return; }
    close(); o = o || {};
    ov = document.createElement('div'); ov.className = 'ag-ov'; ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '선생님 확인');
    ov.innerHTML = '<div class="ag-box"><b>선생님이세요?</b><span>' + (o.text || '이것은 선생님이 바꾸는 곳이에요.') + '</span>' +
      '<div class="ag-btns"><button type="button" class="ag-no" data-ag="no">아니요</button><button type="button" class="ag-yes" data-ag="yes">네, 선생님이에요</button></div></div>';
    ov.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-ag]');
      if (!b) { if (e.target === ov) close(); return; }
      var yes = b.dataset.ag === 'yes'; close(); if (yes) cb();
    });
    (document.getElementById('ui') || document.body).appendChild(ov);
    document.addEventListener('keydown', key, true);
    var n = ov.querySelector('.ag-no'); try { n.focus({ preventScroll: true }); } catch (e) {} // 실수로 엔터가 눌려도 「아니요」
  }
  // el 을 꾹 누르면 확인 → cb. 짧게 누르면 hint(문자열)가 있을 때 onShort(hint)
  function hold(el, cb, o) {
    var t = 0, fired = false;
    function cancel() { if (t) { clearTimeout(t); t = 0; } }
    el.addEventListener('pointerdown', function () { fired = false; cancel(); t = setTimeout(function () { t = 0; fired = true; ask(cb, o); }, HOLD); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { el.addEventListener(ev, cancel); });
    el.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (!fired && o && o.onShort) o.onShort(); });
  }
  global.JMAdminGate = { active: active, allowed: allowed, ask: ask, hold: hold, HOLD: HOLD };
})(window);
