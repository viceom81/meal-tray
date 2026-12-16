/*
 * xmas-deco.js — 크리스마스 꾸미기(정문 앞 왼쪽 나무 두 그루 → 광장 크리스마스 트리) · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------------
 * 선생님 요청(2026-12-16): 빈 가지 겨울나무는 꾸며도 허전해요. 이번 크리스마스 시즌만 크기·자리는 비슷하게,
 *   시청·광장에 세우는 풍성한 전나무 트리 두 그루로 바꾸고 날마다 조금씩 꾸며요. 금요일(12/18)부터 산타가 여러 모습으로 나와요.
 *  · 시즌 동안 계절 층의 겨울 그림을 빈 가지 나무만 지운 그림(img/season/…/winter_xmas.png, winter_snow_xmas.png)으로 바꾸고
 *    (화분은 그대로), 그 자리에 트리 그림(img/xmas/tree_*.svg, 안티그래비티 시안)을 얹어요. 시즌이 끝나면 원래 그림으로 돌아가요.
 *  · 그림 좌표: 겨울 나무 그림(img/season/wide/winter.png, 2400×1000)과 같은 좌표계.
 *    계절 층과 똑같이 left:-480px · top:-60px · 2880×1200 으로 놓으면 16:9·넓은 화면·세로 화면 모두 같은 자리에 맞아요.
 *  · 날짜(상황판 시계 JMBoard.now, 점검용 ?date= 따름)
 *      12/16 1일째(트리 + 전구 줄·별) → 12/17 2일째(+큰 공·리본) →
 *      12/18~12/25 3일째(+선물 상자) + 눈사람 + 산타(날마다 손 흔들기 → 선물 자루 → 굴뚝 차례로)
 *    그 밖의 날에는 아무것도 바꾸지 않아요.
 *  · 내리는 눈·건물 전구는 넣지 않아요(실제 날씨를 헷갈리지 않게).
 *  · 다른 학교 화면, 계절 그림이 겨울이 아닐 때는 끔.
 * 점검: ?xmas=off(끄기) · ?xmas=1|2|3|snowman|wave|sack|chimney(그 단계 보기) · ?date=2026-12-19
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(global.location.search);
  var FORCE = (Q.get('xmas') || '').toLowerCase();
  if (FORCE === 'off') return;
  var V = global.APP_V || '20261216-2';
  var BASE = 'img/xmas/';
  var SANTAS = ['santa_wave', 'santa_sack', 'santa_chimney'];
  var RE_ON = /(img\/season\/(?:wide\/|tall\/)?winter(?:_snow)?)(\.png)/;      // 원래 겨울 그림
  var RE_OFF = /(img\/season\/(?:wide\/|tall\/)?winter(?:_snow)?)_xmas(\.png)/; // 나무를 지운 그림
  var layer = null, shown = '', active = false;

  function now() { return global.JMBoard && global.JMBoard.now ? global.JMBoard.now() : new Date(); }

  // 오늘 보일 그림 목록
  function pick() {
    var d1 = ['tree_base', 'tree_lights'], d2 = d1.concat('tree_balls'), d3 = d2.concat('tree_gifts', 'snowman');
    var f = { '1': d1, '2': d2, '3': d2.concat('tree_gifts'), snowman: d3, wave: d3.concat('santa_wave'), sack: d3.concat('santa_sack'), chimney: d3.concat('santa_chimney') };
    if (f[FORCE]) return f[FORCE];
    var t = now(), m = t.getMonth() + 1, day = t.getDate();
    if (m !== 12 || day < 16 || day > 25) return [];
    if (day === 16) return d1;
    if (day === 17) return d2;
    return d3.concat(SANTAS[(day - 18) % SANTAS.length]);
  }

  function seasonOk() {
    if (global.JMSchool && !global.JMSchool.isDefault) return false; // 정문 앞모습에만 맞춘 그림
    var s = document.querySelector('#seasonLayer img:not(.out)') || document.querySelector('#seasonLayer img');
    return !!(s && /img\/season\/(?:wide\/|tall\/)?winter/.test(s.getAttribute('src') || ''));
  }

  // 계절 층 겨울 그림: 시즌 동안은 빈 가지 나무를 지운 그림으로, 끝나면 원래 그림으로
  function swapSeason() {
    [].slice.call(document.querySelectorAll('#seasonLayer img')).forEach(function (im) {
      var s = im.getAttribute('src') || '', nu = s;
      if (active && RE_ON.test(s) && !RE_OFF.test(s)) nu = s.replace(RE_ON, '$1_xmas$2');
      else if (!active && RE_OFF.test(s)) nu = s.replace(RE_OFF, '$1$2');
      if (nu !== s) im.setAttribute('src', nu);
    });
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
      'html.mg-zoom #xmasLayer{visibility:hidden!important}' +
      // 나무를 누르면 크리스마스 놀이터(js/xmas-play.js)가 열려요 — 나무가 있는 자리(2880×1200 좌표)만 눌려요
      '#xmasLayer .xmas-hit{position:absolute;left:-170px;top:340px;width:360px;height:740px;pointer-events:auto;cursor:pointer;background:transparent;border:0;padding:0;-webkit-tap-highlight-color:transparent}' +
      '#xmasLayer .xmas-tip{position:absolute;left:14px;top:300px;width:250px;text-align:center;pointer-events:none;font:800 30px/1.2 inherit;color:#fff;background:#c0392b;border:5px solid #fff;border-radius:40px;padding:10px 0;box-shadow:0 6px 16px #0006}';
    document.head.appendChild(css);
    var hit = document.createElement('button');
    hit.className = 'xmas-hit'; hit.type = 'button'; hit.setAttribute('aria-label', '크리스마스 놀이터 열기');
    hit.addEventListener('click', function (e) { e.stopPropagation(); if (global.JMXmasPlay) global.JMXmasPlay.open(); });
    layer.appendChild(hit);
    var tip = document.createElement('div'); tip.className = 'xmas-tip'; tip.textContent = '🎄 눌러 보세요'; tip.setAttribute('aria-hidden', 'true');
    layer.appendChild(tip);
    return layer;
  }

  function apply() {
    var list = seasonOk() ? pick() : [];
    active = list.length > 0;
    swapSeason();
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
    list.forEach(function (n, i) {
      if (!keep[n]) return;
      var im = new Image(); im.alt = ''; im.className = 'out'; im.dataset.n = n; im.decoding = 'async';
      im.style.zIndex = String(i + 1); // 쌓는 차례(트리 → 전구 → 공 → 선물 → 눈사람 → 산타)
      im.src = BASE + n + '.svg?v=' + V;
      var show = function () { layer.appendChild(im); requestAnimationFrame(function () { requestAnimationFrame(function () { im.classList.remove('out'); }); }); };
      if (im.decode) im.decode().then(show, show); else im.onload = show;
    });
  }

  function start() {
    apply();
    setInterval(apply, 30000); // 계절 그림이 늦게 뜨거나 자정이 지나면 다시 봐요
    var season = document.getElementById('seasonLayer');
    if (season && global.MutationObserver) new MutationObserver(function () { apply(); }).observe(season, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  global.JMXmas = { apply: apply, pick: pick };
})(window);
