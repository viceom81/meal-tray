/*
 * fix.js — 「Claude에게 맡기기」 단추: window.JMHubFix
 * · 누르면 새 창에서 claude.ai/code 가 열려요. 로그인이 안 되어 있으면 Claude 가 로그인 창을 먼저 보여 줘요.
 *   글과 저장소가 미리 채워질 뿐이고, 「보내기」는 선생님이 자기 계정에서 직접 눌러요(이 화면은 아무것도 보내지 않아요).
 * · 주소에 넣는 글은 화면에 이미 보이는 점검 결과뿐이에요. PIN·로그인 열쇠·메시지 내용은 넣지 않아요.
 * · 주소 모양(공식 안내): https://code.claude.com/docs/en/web-quickstart#pre-fill-sessions
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.JMHubFix = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var REPO = 'viceom81/meal-tray', MAX = 1800;
  /** list = [{ title, state(글자), now, todo }] */
  function prompt(list) {
    var body = list.map(function (x) { return '■ ' + x.title + ' (' + x.state + ')\n지금: ' + (x.now || '') + (x.todo ? '\n화면 안내: ' + x.todo : ''); }).join('\n\n');
    if (body.length > MAX) body = body.slice(0, MAX).replace(/[\uD800-\uDBFF]$/, '') + '…';
    return '지구별 LAB 통합 관리의 「종합 점검」에 아래 문제가 나왔어요.\n\n' + body +
      '\n\nCLAUDE.md 규칙을 먼저 읽고 까닭을 찾아 주세요. 고칠 것이 있으면 고쳐서 PR로 올리고, 합치기는 제가 확인한 뒤에 할게요. 고칠 것이 없으면 까닭만 쉬운 한국어로 알려 주세요.';
  }
  function url(list) { return 'https://claude.ai/code?prompt=' + encodeURIComponent(prompt(list)) + '&repositories=' + REPO; }
  // 글은 모두 %XX 로 바뀌어 꺾쇠·큰따옴표가 남지 않아요. label 은 화면 코드가 정한 글자만 넣어요
  function button(list, label, small) {
    if (!list || !list.length) return '';
    return '<a class="btn main fixb' + (small ? ' sm' : '') + '" href="' + url(list).replace(/&/g, '&amp;') + '" target="_blank" rel="noopener noreferrer">' + (label || 'Claude에게 맡기기') + '</a>';
  }
  var NOTE = '<p class="fixn">내 Claude가 새 창에서 열려요. 적혀 있는 글을 보고 「보내기」를 눌러 주세요.</p>';
  return { prompt: prompt, url: url, button: button, NOTE: NOTE };
});
