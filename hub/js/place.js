/*
 * place.js — 지금 어느 집에서 열렸나(맨 먼저 읽어요)
 * · 새 집: 클라우드플레어 jigu-lab.pages.dev. 정문 상황판과 주소가 아예 달라서 정문 앱이 이 화면을 가로챌 수 없어요.
 *   학교 목록·점검 자료처럼 자주 바뀌는 공개 파일은 상황판이 있는 곳(FAR)에서 읽어요.
 * · 옛 집: viceom81.github.io/meal-tray/hub/ (정문과 같은 주소). 이사 안내만 보여요.
 * · 그 밖(시험 서버): 저장소 폴더 그대로('../')
 */
(function (g) {
  'use strict';
  var h = (g.location && g.location.hostname) || '', own = h === 'jigu-lab.pages.dev';
  g.JMHubPlace = { HOME: 'https://jigu-lab.pages.dev/', own: own, moved: h === 'viceom81.github.io', FAR: own ? 'https://viceom81.github.io/meal-tray/' : '../', DATA: own ? 'https://viceom81.github.io/meal-tray/hub/data/' : 'data/' };
})(window);
