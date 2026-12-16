/*
 * xmas-deco.js — 크리스마스 꾸미기(정문 앞 왼쪽 겨울나무 두 그루) · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------------
 * 선생님 요청(2026-12-16): 왼쪽 나무 두 그루를 날마다 조금씩 꾸미고, 금요일(12/18)부터 산타가 여러 모습으로 나와요.
 *  · 그림: img/xmas/*.svg (안티그래비티 시안) — 겨울 나무 그림(img/season/wide/winter.png, 2400×1000)과 같은 좌표계예요.
 *    계절 층과 똑같이 left:-480px · top:-60px · 2880×1200 으로 놓으면 16:9·넓은 화면·세로 화면 모두 나무 위에 딱 겹쳐요.
 *  · 날짜(상황판 시계 JMBoard.now, 점검용 ?date= 따름)
 *      12/16 1일째(갈런드·오너먼트·별) → 12/17 2일째(+꼬마전구·리본) →
 *      12/18~12/25 3일째(+리스·선물상자) + 눈사람 + 산타(날마다 손 흔들기 → 선물 자루 → 굴뚝 차례로)
 *    그 밖의 날에는 아무것도 보이지 않아요.
 *  · 내리는 눈·건물 전구는 넣지 않아요(실제 날씨를 헷갈리지 않게).
 *  · 다른 학교 화면, 계절 그림이 겨울이 아닐 때는 끔.
 * 점검: ?xmas=off(끄기) · ?xmas=1|2|3|snowman|wave|sack|chimney(그 단계 보기) · ?date=2026-12-19
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(global.location.search);
  var FORCE = (Q.get('xmas') || '').toLowerCase();
  if (FORCE === 'off') return;
  var V = '20261216-1';
  var BASE = 'img/xmas/';
  var SANTAS = ['santa_wave', 'santa_sack', 'santa_chimney'];
  var layer = null, shown = '';

  function now() { return global.JMBoard && global.JMBoard.now ? global.JMBoard.now() : new Date(); }

  // 오늘 보일 그림 목록
  function pick() {
    var d1 = ['deco_day1'], d2 = d1.concat('deco_day2'), d3 = d2.concat('deco_day3', 'snowman');
    var f = { '1': d1, '2': d2, '3': d2.concat('deco_day3'), snowman: d3, wave: d3.concat('santa_wave'), sack: d3.concat('santa_sack'), chimney: d3.concat('santa_chimney') };
    if (f[FORCE]) return f[FORCE];
    var t = now(), m = t.getMonth() + 1, day = t.getDate();
    if (m !== 12 || day < 16 || day > 25) return [];
    if (day === 16) return d1;
    if (day === 17) return d2;
    return d3.concat(SANTAS[(day - 18) % SANTAS.length]);
  }

  function seasonOk() {
    if (global.JMSchool && !global.JMSchool.isDefault) return false; // 정문 앞모습에만 맞춘 그림
    var s = document.querySelector('#seasonLayer img:not(.out)');
    return !!(s && /img\/season\/(?:wide\/|tall\/)?winter/.test(s.getAttribute('src') || ''));
  }

  function ensureLayer() {
    if (layer) return layer;
    var season = document.getElementById('seasonLayer');
    if (!season || !season.parentNode) return null;
    layer = document.createElement('div');
    layer.className = 'layer';
    layer.id = 'xmasLayer';
    layer.setAttribute('aria-hidden', 'true');
    season.parentNode.insertBefore(layer, season.nextSibling);
    var css = document.createElement('style');
    css.textContent =
      '#xmasLayer img{position:absolute;left:-480px;top:-60px;width:2880px;height:1200px;pointer-events:none;transition:opacity 1s ease}' +
      '#xmasLayer img.out{opacity:0}' +
      '#xmasLayer{transition:filter 1.4s ease}' +
      'body.tod-night #xmasLayer{filter:brightness(0.8) saturate(0.9)}' +
      'body.tod-dawn #xmasLayer,body.tod-sunset #xmasLayer{filter:brightness(0.92)}' +
      'html.mg-zoom #xmasLayer{visibility:hidden!important}';
    document.head.appendChild(css);
    return layer;
  }

  function apply() {
    var list = seasonOk() ? pick() : [];
    var key = list.join(',');
    if (key === shown) return;
    if (!ensureLayer()) return;
    shown = key;
    var keep = {};
    list.forEach(function (n) { keep[n] = true; });
    [].slice.call(layer.querySelectorAll('img')).forEach(function (im) {
      if (!keep[im.dataset.n]) { im.classList.add('out'); setTimeout(function () { if (im.parentNode) im.parentNode.removeChild(im); }, 1100); }
      else delete keep[im.dataset.n];
    });
    list.forEach(function (n) {
      if (!keep[n]) return;
      var im = new Image(); im.alt = ''; im.className = 'out'; im.dataset.n = n; im.decoding = 'async';
      im.src = BASE + n + '.svg?v=' + V;
      var show = function () { layer.appendChild(im); requestAnimationFrame(function () { requestAnimationFrame(function () { im.classList.remove('out'); }); }); };
      if (im.decode) im.decode().then(show, show); else im.onload = show;
    });
  }

  function start() {
    apply();
    setInterval(apply, 30000); // 계절 그림이 늦게 뜨거나 자정이 지나면 다시 봐요
    var season = document.getElementById('seasonLayer');
    if (season && global.MutationObserver) new MutationObserver(function () { setTimeout(apply, 50); }).observe(season, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  global.JMXmas = { apply: apply, pick: pick };
})(window);
