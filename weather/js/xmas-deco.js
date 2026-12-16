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
      // 나무 밑 이정표(놀이터 간판 + 크리스마스 D-day 판) — 그림 좌표는 이정표 SVG(145×213) 기준을 % 로 얹어요
      '#xmasLayer .xmas-sign{position:absolute;left:178px;top:846px;width:92px;height:135px;pointer-events:none;transition:opacity 1s ease}' +
      '#xmasLayer .xmas-sign img{position:absolute;left:0;top:0;width:100%;height:100%;transition:none}' +
      '#xmasLayer .xmas-sign .t{position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;font-family:Jua,\'Malgun Gothic\',sans-serif;line-height:1.1;color:#5a2d12;white-space:nowrap}' +
      '#xmasLayer .xmas-sign .go{position:absolute;left:3.4%;top:9.9%;width:92.4%;height:40.3%;pointer-events:auto;cursor:pointer;background:transparent;border:0;padding:0;-webkit-tap-highlight-color:transparent}' +
      '#xmasLayer .xmas-sign .go:focus-visible{outline:4px solid #c0392b;border-radius:14px}' +
      // 나무 꼭대기 별 두 개 — 왼쪽=크리스마스 노래 영상, 오른쪽=이야기·율동·만들기 영상(그림 좌표 2400×1000 → 무대 좌표 ×1.2, 왼쪽 -480, 위 -60)
      '#xmasLayer .xmas-star{position:absolute;width:64px;height:64px;margin:-32px 0 0 -32px;border:0;padding:0;border-radius:50%;background:transparent;cursor:pointer;pointer-events:auto;-webkit-tap-highlight-color:transparent;transition:opacity 1s ease}' +
      '#xmasLayer .xmas-star::after{content:"";position:absolute;inset:6px;border-radius:50%;box-shadow:0 0 0 0 #ffe27a;animation:xmStar 2.8s ease-in-out infinite}' +
      '@keyframes xmStar{0%,100%{box-shadow:0 0 6px 2px #ffe27a66}50%{box-shadow:0 0 18px 8px #ffe27acc}}' +
      '#xmasLayer .xmas-star:focus-visible{outline:4px solid #c0392b}' +
      '@media (prefers-reduced-motion:reduce){#xmasLayer .xmas-star::after{animation:none;box-shadow:0 0 12px 4px #ffe27a99}}html.fx-lite #xmasLayer .xmas-star::after{animation:none;box-shadow:0 0 12px 4px #ffe27a99}' +
      'html.mg-zoom #xmasLayer .xmas-star{visibility:hidden!important}';
    document.head.appendChild(css);
    var sg = document.createElement('div'); sg.className = 'xmas-sign'; sg.id = 'xmasSign';
    // 칸 좌표(이정표 SVG 145×213 기준): 제목 x14 y30 w116 h46 · 알약 x42 y78 w77 h20 · 「크리스마스까지」 x13 y127 w118 h18 · 「D-」 x17 y147 w42 h24 · 숫자 x61 y145 w58 h28
    function slot(c, x, y, w, h, fs, txt, id) { return '<span class="t ' + c + '"' + (id ? ' id="' + id + '"' : '') + ' style="left:' + (x / 1.45) + '%;top:' + (y / 2.13) + '%;width:' + (w / 1.45) + '%;height:' + (h / 2.13) + '%;font-size:' + (fs * 0.5).toFixed(1) + 'px">' + txt + '</span>'; }
    sg.innerHTML = '<img alt="" decoding="async" src="' + BASE + 'signpost.svg?v=' + V + '">' +
      slot('a', 14, 30, 116, 46, 17.5, '크리스마스<br>놀이터') + slot('b', 42, 78, 77, 20, 12, '눌러 보세요') +
      slot('c', 13, 127, 118, 18, 12.5, '크리스마스까지') + slot('d', 17, 147, 42, 24, 23, 'D-', 'xmasDm') + slot('e', 61, 145, 58, 28, 27, '', 'xmasDn') +
      '<button class="go" type="button" aria-label="크리스마스 놀이터 열기"></button>';
    sg.querySelector('.go').addEventListener('click', function (e) { e.stopPropagation(); if (global.JMXmasPlay) global.JMXmasPlay.open(); });
    layer.appendChild(sg);
    [['song', 349, 326, '크리스마스 노래 영상 보기(왼쪽 별)'], ['more', 450, 381, '크리스마스 이야기·율동·만들기 영상 보기(오른쪽 별)']].forEach(function (d) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'xmas-star'; b.setAttribute('aria-label', d[3]); b.dataset.k = d[0];
      b.style.left = (d[1] * 1.2 - 480) + 'px'; b.style.top = (d[2] * 1.2 - 60) + 'px';
      b.addEventListener('click', function (e) { e.stopPropagation(); if (global.JMXmasPlay) global.JMXmasPlay.videos(d[0]); });
      layer.appendChild(b);
    });
    return layer;
  }

  // 크리스마스 D-day: 오늘부터 12/25 까지 남은 날(달력 날짜로 세요). 12/25 에는 D-DAY
  function dday(on) {
    var sg = document.getElementById('xmasSign');
    if (!sg) { if (!on || !ensureLayer()) return; sg = document.getElementById('xmasSign'); if (!sg) return; }
    sg.style.opacity = on ? '1' : '0';
    Array.prototype.forEach.call(document.querySelectorAll('#xmasLayer .xmas-star'), function (b) { b.style.opacity = on ? '1' : '0'; b.style.pointerEvents = on ? 'auto' : 'none'; });
    var t = now(), y = t.getFullYear(), n = Math.round((Date.UTC(y, 11, 25) - Date.UTC(y, t.getMonth(), t.getDate())) / 86400000);
    if (FORCE && !/^\d+$/.test(FORCE) && n < 0) n = 8;
    var num = sg.querySelector('#xmasDn'), dm = sg.querySelector('#xmasDm');
    if (n <= 0) { dm.textContent = ''; num.textContent = 'D-DAY'; num.style.left = (17 / 1.45) + '%'; num.style.width = (102 / 1.45) + '%'; }
    else { dm.textContent = 'D-'; num.textContent = String(n); num.style.left = (61 / 1.45) + '%'; num.style.width = (58 / 1.45) + '%'; }
  }

  function apply() {
    var list = seasonOk() ? pick() : [];
    active = list.length > 0;
    swapSeason();
    dday(list.length > 0);
    var key = list.join(',');
    if (key === shown) return;
    if (!ensureLayer()) return;
    shown = key;
    var keep = {};
    list.forEach(function (n) { keep[n] = true; });
    [].slice.call(layer.querySelectorAll('img[data-n]')).forEach(function (im) {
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
