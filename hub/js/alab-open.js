/*
 * alab-open.js — 통합 관리에서 여는 에이랩 관리 창(alab/index.html 에서만 써요)
 * 창은 상황판의 것(weather/js/gallery-admin.js · gallery-manage.js)을 그대로 써요. 여기서는 로그인 열쇠를 이어 주고, 창을 닫으면 통합 관리로 돌아가게만 해요.
 * 주소: alab/ (승인·전시·내리기) · alab/?go=manage(모든 작품 고치기) · alab/?go=rules(주의사항 고치기)
 */
(function (g) {
  'use strict';
  var A = g.JMHubApi, PLACE = g.JMHubPlace, go = new URLSearchParams(location.search).get('go');
  var HOME = PLACE.moved ? PLACE.HOME : '../' + (A.mock ? '?mock' : '') + '#/alab';
  var FILES = document.body.getAttribute('data-files'); // 상황판의 창 파일이 있는 폴더(이 화면은 상황판으로 옮겨 가지 않아요. 닫으면 통합 관리로만 돌아가요)
  function leave() { location.replace(HOME); }
  if (PLACE.moved || !A.loggedIn()) { leave(); return; }
  // 관리 창이 기대하는 이웃들(상황판에서는 msgbox.js·board.js 가 맡는 일)
  g.JMAdminMode = { on: function () { return A.loggedIn(); } };
  g.MsgBox = { note: { adminKey: A.key, login: function (pin) { return A.login(pin, A.remembered()); }, friendly: A.friendly } };
  g.JMBoard = { bubbleImg: function () { return FILES + 'img/mascot/mascot_idle.png'; } };
  // 새 집에는 에이랩 전시관이 없어요: 「새 탭으로 열어 보기」는 진짜 전시관 주소로 바꿔요
  if (PLACE.own) ['pointerdown', 'focusin', 'click'].forEach(function (t) {
    document.addEventListener(t, function (e) {
      var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      var u = new URL(a.href); if (u.origin === location.origin && /^\/weather\/gallery\/$/.test(u.pathname)) a.href = PLACE.FAR + u.pathname.slice(1) + u.search;
    }, true);
  });
  function start() {
    var G = g.JMGalleryAdmin, wait = document.getElementById('alabWait');
    if (!G) { wait.textContent = '에이랩 관리 화면을 불러오지 못했어요. '; var a = document.createElement('a'); a.href = HOME; a.textContent = '통합 관리로 돌아가기'; wait.appendChild(a); return; }
    if (go === 'manage') {
      g.addEventListener('jm-gallery-manage-closed', leave);
      G.openManage().then(function () { if (g.JMGalleryManage) wait.hidden = true; else { go = ''; openAdmin(); } });
    } else openAdmin();
    function openAdmin() {
      G.open(go === 'rules' ? 'rules' : 'wait'); wait.hidden = true;
      new MutationObserver(function () { if (!G.running()) leave(); }).observe(document.getElementById('gaOv'), { attributes: true, attributeFilter: ['hidden'] });
    }
  }
  document.addEventListener('DOMContentLoaded', function () {
    if (!A.mock) { start(); return; }
    var s = document.createElement('script'); s.src = FILES + 'js/gallery-admin-mock.js'; s.onload = s.onerror = start; document.head.appendChild(s); // 시험(?mock&mockgalleryadmin=quiet): 가짜 작품
  });
})(window);
