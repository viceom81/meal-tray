/*
 * admin-mode.js — '관리자 모드'(이 기기가 선생님 기기임) 표시 상태 한 곳 · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------
 * - 이 기기의 localStorage 한 칸('jm-weather.adminmode')에만 '켜짐'을 적어요. 만료는 없고, 「관리자 모드 끄기」로만 꺼요.
 * - 켜지는 길 세 가지: ① 관리 키패드를 통과할 때 「이 기기를 내 관리자 기기로 저장」(admin.js, 기본 켜짐·끌 수 있음)
 *   ② 메시지함 서버 관리자 로그인 성공(msgbox.js) ③ 통계 관리자 보기 인증 성공(class-stats-view.js).
 * - 이 상태는 '표시·편의용'이에요. 서버 권한을 대신하지 않아요: 서버 비밀번호(PIN)·로그인 열쇠 확인은 그대로예요.
 *   (켜져 있으면 관리 화면의 화면 잠금 키패드를 건너뛸 뿐, 시트 저장·반별 통계처럼 서버가 묻는 것은 서버가 물어요.)
 * - 이름은 코드 상수예요(공개 저장소라 이름 말고 다른 개인정보는 넣지 않아요). 관리자 모드가 꺼진 기기·학생 화면에는 이름도 관리자 표시도 그려지지 않아요.
 * - 바뀌면 window 에 'jm-admin-mode' 이벤트({detail:{on}})를 보내요(다른 탭의 변경도 따라가요).
 * - 둘러보기 모드(js/tour-guard.js): 이 기기의 진짜 설정을 읽지 않으니 꺼져 있고, 켤 수도 없어요.
 */
(function (global) {
  'use strict';
  var KEY = 'jm-weather.adminmode';
  var NAME = '엄지현';
  function read() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  var cur = read();
  function paint() { try { document.documentElement.classList.toggle('jm-admin', cur); } catch (e) {} }
  function emit() { paint(); try { global.dispatchEvent(new CustomEvent('jm-admin-mode', { detail: { on: cur } })); } catch (e) {} }
  function set(on, why) {
    on = !!on;
    if (on && global.JMTour && JMTour.on) { if (JMTour.deny) JMTour.deny('개발자 모드'); return cur; } // 둘러보기: 개발자 모드 켜기 없음
    try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) {}
    if (on === cur) return cur;
    cur = on; emit(); return cur;
  }
  global.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) { var n = read(); if (n !== cur) { cur = n; emit(); } } });
  paint();
  global.JMAdminMode = {
    on: function () { return cur; },
    set: set,
    off: function () { return set(false, 'off'); },
    name: function () { return cur ? NAME : ''; } // 꺼져 있으면 이름도 내주지 않아요
  };
})(window);
