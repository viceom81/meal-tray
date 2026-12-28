/*
 * where-view.js — 「어디에 있나」 화면(읽기 전용): window.JMHubWhereView   (#/where)
 * 자료마다 화면 → 처리하는 곳 → 저장하는 곳을 보여 줘요. 점검 결과가 아니라 손으로 적은 지도예요.
 * 요청·저장 없음. 서버나 저장 위치를 바꾸면 ROWS 를 같이 고쳐요.
 * 저장소가 공개라서 시트 주소·서버 주소·비밀번호·사람 이름은 적지 않아요.
 */
(function (root) {
  'use strict';
  var KIND = { github: 'GitHub', script: '앱스 스크립트', sheet: '구글 시트', drive: '구글 드라이브', neis: '나이스', out: '바깥 날씨 서비스', device: '그 기기 안', none: '거치지 않음' };
  // 글은 모두 여기 적은 고정 글이에요(바깥에서 받은 값 없음).
  // [자료, [화면 종류, 설명], [처리 종류, 설명], [[저장 종류, 설명], …]]
  var ROWS = [
    ['상황판 화면과 그림', ['github', '상황판'], ['none', '파일을 그대로 보여 줘요'], [['github', 'meal-tray 저장소']]],
    ['정문 소식(학사 안내)', ['github', '상황판 전광판·달력'], ['script', '소식 웹 앱'], [['sheet', '학교 안내 시트'], ['neis', '학사일정']]],
    ['행사 자료', ['github', '상황판'], ['script', '소식 웹 앱'], [['sheet', '「행사자료」 탭(링크만)'], ['drive', '포스터·사진·영상 파일']]],
    ['고친 시간표', ['github', '상황판'], ['script', '소식 웹 앱'], [['neis', '원래 시간표'], ['sheet', '「시간표수정」 탭']]],
    ['메시지함', ['github', '상황판·관리자 폰 앱'], ['script', '소식 웹 앱'], [['sheet', '메시지 탭']]],
    ['방문자 수', ['github', '상황판 왼쪽 아래'], ['script', '방문자 수 전용 웹 앱'], [['sheet', '「방문」·「방문합계」 탭']]],
    ['에이랩 올리기·승인', ['github', '에이랩 전시관'], ['script', '소식 웹 앱'], [['sheet', '접수·승인 기록'], ['github', 'jm-gallery 저장소']]],
    ['급식 메뉴와 사진', ['github', '급식판·식판 학습지'], ['none', '화면이 직접 받아요'], [['neis', '급식 메뉴'], ['github', '화면에 쓰는 사진'], ['drive', '사진 원본'], ['github', '급식 그림 전용 저장소(준비 중)']]],
    ['날씨·미세먼지', ['github', '상황판'], ['none', '화면이 직접 받아요'], [['out', 'Open-Meteo·공공데이터포털']]],
    ['학생 별칭·학생 기록', ['github', '학급 화면'], ['none', '서버로 보내지 않아요'], [['device', '교실 기기']]]
  ];
  function box(step, x) { return '<div class="wh-box wh-' + x[0] + '"><small>' + step + '</small><b>' + KIND[x[0]] + '</b><span>' + x[1] + '</span></div>'; }
  var ARROW = '<i class="wh-ar" aria-hidden="true">→</i>';
  function html() {
    var SV = root.JMHubStructureView;
    return '<div class="page-head"><div><h2>🗺️ 어디에 있나</h2><p class="sub">자료마다 화면 · 처리하는 곳 · 저장하는 곳 (정문 상황판 기준, 2026-12-28에 적음). 고장 점검 결과는 아니에요.</p></div><div class="acts">' + (SV ? SV.switcher('where') : '') + '</div></div>' +
      '<div class="wh">' + ROWS.map(function (r) {
        return '<section class="wh-row"><h3>' + r[0] + '</h3><div class="wh-flow">' + box('화면', r[1]) + ARROW + box('처리하는 곳', r[2]) + ARROW + '<div class="wh-stores">' + r[3].map(function (s) { return box('저장하는 곳', s); }).join('') + '</div></div></section>';
      }).join('') + '</div><p class="foot">이 지구별 LAB 관리 화면은 Cloudflare에 있어요. 「정문 업무 홈」은 다른 저장소라 여기에는 아직 없어요.</p>';
  }
  var api = { html: html, ROWS: ROWS, KIND: KIND };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.JMHubWhereView = api;
})(typeof self !== 'undefined' ? self : this);
