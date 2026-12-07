/*
 * scene-fill.js — 화면 비율이 16:9 가 아니어도 장면을 끝까지 채워요(늘리지 않아요) · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------------
 * 선생님 요청(2026-12-03): 「양 사이드가 비는 게 아까워. 끝까지 채워줘.」 — 크롬 일반 탭(1917×905)처럼 가로가 남으면 양옆에 띠가 생겼어요.
 *  · 무대(1920×1080)와 화면 요소 좌표(전광판·간판·시계·우체통·정이·무니·신호등·창 위치)는 그대로예요. 무대 밖에 그림만 더 보여 줘요.
 *  · 가로가 남으면(fill-w): 배경판·계절·밤 불빛·별 그림을 양옆으로 400px(무대 480px)씩 이어 그린 그림(img/.../wide/)으로 바꿔요.
 *    세로가 남으면(fill-t, 4:3 칠판·태블릿 세로): 위(하늘)·아래(땅)로 580px(무대 696px, 원래 잘라 두던 60px 까지 756px)씩 이어 그린 그림(img/.../tall/)으로 바꿔요.
 *    그림 만드는 법: tools/gen_fill.py(하늘은 가장자리에서 비추고, 위층 창은 250px 간격 그대로 반복, 1층은 가장자리 벽·창 반복, 땅은 줄마다 바닥색).
 *  · 시간대·날씨·계절·환경 엔진(배경판 섞기·밝기 필터·빛 색·안개)·불빛·별은 같은 img 요소가 그대로 받아요 — 주소만 넓은 그림으로 바꿔서 따로 맞출 것이 없어요.
 *    환경 엔진의 하늘 띠·빛 색 층(#envSky·#envTint)은 env-engine.js 가 같은 폭만큼 넓혀요.
 *  · 움직이는 하늘(구름·꽃잎)·비·눈 캔버스는 가로가 남을 때 양옆으로 비춰(-webkit-box-reflect, index.html .rfl-o/.rfl-i) 이어요.
 *  · 큰 창(모달·메시지함·학습·영상·관리)이 열리면 양옆도 같이 어두워져요(style.css #stage::after).
 *  · 16:9(전자칠판 전체 화면)에서는 아무것도 바꾸지 않아요 — 원래 그림을 그대로 받아요.
 * 연결: app.js fit() → JMFill.fit(w, h, s) · scene.js·env-engine.js 가 그림 주소를 JMFill.src(주소) 로 받아요.
 * 점검: ?fill=off(끄기 — 예전처럼 띠) · JMFill.mode() → '' | 'w' | 't'
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(global.location.search);
  var OFF = Q.get('fill') === 'off';
  var mode = '';
  var RE_PLATE = /(img\/(?:plates_tod|plates|season)\/)(?:wide\/|tall\/)?([A-Za-z0-9_]+\.png)/;
  var RE_STARS = /(img\/scene\/)(?:wide\/|tall\/)?(stars\.png)/;
  var RE_SCHOOL = /(schools\/[a-z0-9-]+\/img\/engine\/)(?:plate|wide|tall)_([A-Za-z0-9_]+\.webp)/; // 학교 그림(배봉초 C팀): engine/plate_* · wide_* · tall_*
  var SEL = '#bgLayer img, #envPlates img, #seasonLayer img, #nightLights, #starsImg';

  function sub() { return mode === 'w' ? 'wide/' : mode === 't' ? 'tall/' : ''; }
  function src(u) {
    if (!u || typeof u !== 'string') return u;
    var f = function (_, d, n) { return d + sub() + n; };
    return u.replace(RE_PLATE, f).replace(RE_STARS, f).replace(RE_SCHOOL, function (_, d, n) { return d + (mode === 'w' ? 'wide_' : mode === 't' ? 'tall_' : 'plate_') + n; });
  }
  function calc(w, h, s) {
    if (OFF || !(s > 0)) return '';
    var bx = (w / s - 1920) / 2, by = (h / s - 1080) / 2; // 무대 밖에 남는 폭(무대 px)
    return bx > 1.5 ? 'w' : by > 1.5 ? 't' : '';
  }
  // 이미 떠 있는 그림은 새 주소를 먼저 받아 둔 뒤 바꿔요(바꾸는 순간 비거나 늘어나 보이지 않게)
  function remap() {
    var list = document.querySelectorAll(SEL);
    Array.prototype.forEach.call(list, function (im) {
      var cur = im.getAttribute('src'); if (!cur) return;
      var nu = src(cur); if (nu === cur) return;
      var pre = new Image(), done = false;
      var go = function () { if (done) return; done = true; if (im.getAttribute('src') === cur) im.setAttribute('src', nu); };
      pre.onload = go; pre.decoding = 'async'; pre.src = nu;
      if (pre.decode) pre.decode().then(go, function () {});
    });
  }
  function apply(m) {
    var st = document.getElementById('stage');
    if (st) { st.classList.toggle('fill-w', m === 'w'); st.classList.toggle('fill-t', m === 't'); }
    if (m === mode) return;
    mode = m;
    remap();
    try { global.dispatchEvent(new CustomEvent('jm-fill', { detail: { mode: m } })); } catch (e) {}
  }
  function fit(w, h, s) { apply(calc(w, h, s)); }

  // 그림을 만들기 전에 먼저 정해 두기(첫 화면부터 넓은 그림을 받아요 — 원래 그림을 받았다가 다시 받지 않게)
  (function early() {
    var w = global.innerWidth, h = global.innerHeight;
    if (w && h) mode = calc(w, h, Math.min(w / 1920, h / 1080));
  })();

  global.JMFill = { src: src, fit: fit, mode: function () { return mode; }, off: OFF };
})(window);
