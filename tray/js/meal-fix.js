/* meal-fix.js — 급식실에서 메뉴가 바뀌었다고 알려 왔는데 나이스에는 옛 메뉴가 남아 있을 때, 그 학교 그날 중식만 바꿔 보여 줘요.
 * 쓰는 곳: 급식 학습지(index.html), 급식판(tray/), 수저 고르기·생각하기(weather/pbs/), 업무 홈 「오늘의 정문 식탁」(앱스크립트가 아래 목록을 읽어요).
 * 더하는 법: LIST 사이에 한 줄 더하고, 이 파일을 부르는 곳 네 군데의 ?v= 를 올려요. 표시 글자(LIST)와 JSON 모양을 지켜요.
 *   code 나이스 학교 코드 · date 날짜 · from 나이스에 적힌 이름 · to 바꿀 이름(알레르기가 있으면 "두부조림 (5.6)" 처럼 번호까지) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JMMealFix = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var LIST = /*LIST*/[
    {"code": "7010457", "date": "20261229", "from": "메론", "to": "사과"}
  ]/*END*/;
  function bare(s) { return String(s).replace(/<[^>]+>/g, '').replace(/^[\s@*#]+/, '').replace(/\([^)]*\)/g, '').trim(); }
  // 나이스 급식 한 줄(row) → 메뉴 글. 학교·날짜·중식·이름이 모두 맞을 때만 바꾸고, 아니면 받은 글 그대로예요
  function dish(row, list) {
    var text = String(row.DDISH_NM || '');
    (list || LIST).forEach(function (f) {
      if (row.SD_SCHUL_CODE !== f.code || row.MLSV_YMD !== f.date || row.MMEAL_SC_NM !== '중식') return;
      text = text.split('<br/>').map(function (x) { return bare(x) === f.from ? f.to : x; }).join('<br/>');
    });
    return text;
  }
  return { LIST: LIST, dish: dish };
});
