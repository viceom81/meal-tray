/*
 * baebong-home.js — 서울배봉초가 정문 주소에서 나와 자기 주소(새 집)로 옮길 때 쓰는 문 · 설명: docs/school-own-home.md 6장
 * ----------------------------------------------------------------------------
 * ※ 배봉초(?school=baebong)일 때만 불러와요(js/baebong-plate.js 가 불러요). 정문은 이 파일을 받지도 않아요.
 * - HOME 이 비어 있으면 아무것도 하지 않아요(지금). 새 집이 올라간 것을 확인하고, 주인이 좋다고 한 뒤에만 적어요.
 * - HOME 을 적으면: 쓰던 기기에는 「새 주소로 옮기기」 단추가 30초 동안 나와요. 누르면 설정을 새 창에 바로 건네요(tools/store/move.js — 주소·서버에는 안 실려요).
 *   이미 옮긴 기기와 쓴 적 없는 기기는 옛 주소·짧은 주소·설치한 앱으로 열어도 새 집으로 가요. 되돌리기: 주소 뒤에 &old=1
 */
(function (W) {
  'use strict';
  var HOME = '';
  var S = W.JMSchool, D = W.document, me = D.currentScript;
  if (!HOME || !S || S.id !== 'baebong' || W.JM_HOUSE || W.parent !== W || (W.JMTour && W.JMTour.on !== false) || !me) return;
  var P = 'jm.sch.baebong:', L = W.localStorage; // 이 화면의 저장 칸은 앞말을 뗀 이름으로 보여요(js/school.js)
  var RAW = { get length() { return L.length; }, key: function (i) { var k = L.key(i); return k == null ? null : P + k; }, getItem: function (k) { return L.getItem(k.slice(P.length)); } };
  var q = new URLSearchParams(W.location.search);
  try { if (!q.has('old') && L.getItem('jm.moved.baebong') === HOME) { W.location.replace(HOME + '/'); return; } } catch (e) { return; } // 저장이 막힌 기기는 그대로 써요
  function run() {
    var M = W.JMMove; if (!M) return;
    M.dump(RAW, W.indexedDB, 'baebong').then(function (d) {
      var has = M.chosen(RAW, 'baebong') || d.dbs.some(function (x) { return x.stores.some(function (s) { return s.values.length; }); });
      if (has) {
        var b = D.createElement('button'); b.id = 'move'; b.type = 'button'; b.hidden = true; b.textContent = '새 주소로 옮기기';
        b.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:2147482000;padding:12px 20px;border:0;border-radius:999px;background:#1b5fc1;color:#fff;font:700 20px/1.3 sans-serif;box-shadow:0 1px 5px #0005;cursor:pointer';
        var st = D.createElement('style'); st.textContent = '#move[hidden]{display:none}@media print{#move{display:none}}'; D.head.appendChild(st); D.body.appendChild(b);
      }
      M.house({ to: { baebong: HOME }, get: function () { return M.dump(RAW, W.indexedDB, 'baebong').then(function (x) { delete x.ls['jm.moved.baebong']; return x; }); } }, 'baebong', has, '', '');
    }).catch(function () {}); // 못 읽으면 옛 상황판을 그대로 써요
  }
  var s = D.createElement('script'); s.src = new URL('../../tools/store/move.js', me.src).href; s.onload = function () { if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', run); else run(); }; D.head.appendChild(s);
})(window);
