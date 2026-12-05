/* touch-min.js — 작은 화면 터치 크기 보조 (정문학교 상황판)
 * css/touch-min.css 가 쓰는 변수 --jm-s(= 무대 배율: 화면에 보이는 크기 ÷ 1920×1080 기준 크기)를 알려 줘요.
 * 상황판은 1920×1080 한 장을 transform: scale(s) 로 줄이므로, 실제 화면에서 N px 이 되려면 기준 크기는 N ÷ s 여야 해요(CSS 가 계산).
 * app.js 의 fit() 이 무대에 쓴 scale 값을 그대로 읽어요(폰 세로·폴드에서 창이 열려 무대를 키울 때도 따라가요). 읽지 못하면 폭·높이로 계산해요.
 * 큰 전자칠판(s≈1)에서는 CSS 가 아무것도 바꾸지 않아요. 끄기: 주소 뒤 ?touchmin=off */
(function (global) {
  'use strict';
  var doc = global.document; if (!doc) return;
  try { if (/[?&]touchmin=off(&|$)/.test(global.location.search)) { doc.documentElement.setAttribute('data-touchmin', 'off'); return; } } catch (e) {}
  var root = doc.documentElement, last = 0;
  function scaleOf(stage) {
    var m = stage && /scale\(\s*([0-9.]+)/.exec(stage.style.transform || '');
    var s = m ? parseFloat(m[1]) : 0;
    if (!(s > 0.02 && s < 20)) s = Math.min(global.innerWidth / 1920, global.innerHeight / 1080);
    return s > 0.02 ? s : 1;
  }
  function update() {
    var s = scaleOf(doc.getElementById('stage'));
    if (Math.abs(s - last) < 0.0005) return;
    last = s; root.style.setProperty('--jm-s', String(Math.round(s * 10000) / 10000));
  }
  function start() {
    update();
    var st = doc.getElementById('stage');
    if (st && global.MutationObserver) { try { new MutationObserver(update).observe(st, { attributes: true, attributeFilter: ['style'] }); } catch (e) {} }
    global.addEventListener('resize', update); global.addEventListener('orientationchange', update);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
  global.JMTouchMin = { update: update, scale: function () { return last; } };
})(typeof window !== 'undefined' ? window : this);
