/*
 * gallery-page.js — 「에이랩」 단독 페이지(gallery/index.html)의 얇은 껍데기. 올리기·점검·실행은 모두 js/gallery.js(JMGallery) 그대로예요.
 *   ① 상황판 대역: JMBoard.V(캐시 번호)만 만들어요. ② 주소 옵션(?tab= ?app= ?embed=1)을 정해진 값만 받아요.
 *   ③ ?embed=1 에서 올리기가 끝나면 부모 창에 { type:'jm-alab', event:'uploaded', status:'published'|'pending' } 만 보내요(제목·이름·열쇠 없음).
 *      부모가 보내는 메시지는 듣지 않아요. ④ 저장이 막힌 창(다른 사이트 안의 iframe 등)이면 쉬운 말로 알려 줘요 — 올리기는 그대로 돼요.
 */
(function (global) {
  'use strict';
  var D = document, Q = new URLSearchParams(location.search);
  var app = Q.get('app') || '', OPT = {
    tab: Q.get('tab') === 'upload' ? 'upload' : 'shelf',
    app: /^[A-Za-z0-9_-]{3,64}$/.test(app) ? app : '', badApp: false,
    embed: Q.get('embed') === '1'
  };
  OPT.badApp = !!app && !OPT.app;
  global.JMGalleryPage = OPT;
  if (OPT.embed) D.documentElement.classList.add('gp-embed');
  if (!global.JMBoard) global.JMBoard = { V: function (u) { return global.APP_V && u && !/^https?:/.test(u) ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + global.APP_V : u; } };

  function canStore() { try { var k = 'jm-gallery.probe'; localStorage.setItem(k, '1'); var ok = localStorage.getItem(k) === '1'; localStorage.removeItem(k); return ok; } catch (e) { return false; } }
  var notes = [];
  function note(t) { notes.push(t); var n = D.getElementById('gpNote'); if (n) { n.textContent = notes.join(' '); n.hidden = false; } }

  global.addEventListener('jm-gallery-uploaded', function (e) {
    if (!OPT.embed || global.parent === global) return;
    var st = e.detail && e.detail.status === 'published' ? 'published' : 'pending';
    try { global.parent.postMessage({ type: 'jm-alab', event: 'uploaded', status: st }, '*'); } catch (x) {}
  });
  function boot() {
    var G = global.JMGallery;
    if (!G) { note('에이랩을 열지 못했어요. 새로 고침해 주세요.'); return; }
    if (!canStore()) note('이 창에서는 저장이 막혀 있어요. 올리기는 그대로 되지만 선생님 이름이 기억되지 않고, 「내 작품」 관리는 이 창에서 안 될 수 있어요. 올린 뒤 나오는 접수 번호를 적어 두세요.');
    G.open(OPT.app ? 'shelf' : OPT.tab);
    if (OPT.badApp) note('작품 주소가 맞지 않아요. 전시관에서 골라 주세요.');
    if (OPT.app) G.openApp(OPT.app).then(function (r) {
      if (!r && !G._state.err) note('그 작품을 찾지 못했어요. 내려갔을 수 있어요. 전시관에서 골라 주세요.'); // 연결 오류는 갤러리 화면이 스스로 알려요
    });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
