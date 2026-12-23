/*
 * sky-anim.js — 위쪽 하늘을 살아 움직이게 (서울정문학교 상황판)
 * ------------------------------------------------------------
 * 하늘 띠(지붕선 위)에만 그리는 캔버스 2장:
 *   #skyBack  : 배경판 바로 위(계절 층·해와 달 아래) — 노을 숨쉬기, 별, 별똥별, 먼 구름, 비행기, 눈 안개
 *   #skyFront : 해와 달 위(#fx 아래) — 가까운 구름(달 앞을 지나감), 햇살·달빛, 새, 꽃잎·낙엽, 황사 띠, 먼 번개
 * 두 캔버스 모두 pointer-events:none, CSS clip-path 로 지붕선 위만 보여요(해·달 버튼은 그대로 눌려요).
 *
 * 연결: scene.js 가 SkyAnim.init / set / resize 를 불러요.
 *   window.JM_ENV(실시간 하늘 엔진)가 있고 '지금' 칸을 보고 있으면 그 값(구름량·바람·밝기·안개…)을 따르고,
 *   없으면 날씨 상태(clear…dust_bad) × 시간대(dawn/day/sunset/night)로 정해요.
 * 움직임: 보통 / 차분(prefers-reduced-motion, ?motion=calm) / 멈춤(?motion=off)
 * 점검: ?skyfps=1 → 5초마다 콘솔에 fps. SkyAnim.debug.birds() / plane() / star() / flash()
 */
(function (global) {
  'use strict';
  var W = 1920, SH = 176;               // 무대 좌표 기준, 하늘 띠 높이(지붕선 y≈173)
  var Q = new URLSearchParams(global.location.search);
  var MOTION = 'normal', CALM = false, OFF = false, SPEED = 1;
  var back, front, bx, fx, q2 = 1;
  var sprites = {}, tints = {}, tex = {};
  var worlds = [], running = false, raf = 0, last = 0, t = 0;
  var cur = { state: null, season: null, phase: null, sig: '' };
  var cap = { thunder: false, isNow: true };    // WeatherData.sceneState 로 엿본 지금 칸 정보
  var fpsLog = Q.get('skyfps') ? { n: 0, t0: 0, gaps: [] } : null;
  var SUN = sx(1420, 104);              // 해·달 중심(그림 1420,104)
  var wind = { vx: 1, k: 1 };           // 바람: 방향(+오른쪽)·세기 배율 — 매 프레임 부드럽게

  function sx(x, y) { return { x: x * 1.2, y: y * 1.2 - 60 }; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ok(im) { return im && im.complete && im.naturalWidth > 0; }
  function V(u) { return global.APP_V ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + global.APP_V : u; }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // ===== 지붕선(그림 좌표) → clip-path =====
  var ROOF = {
    normal: [[0, 194], [353, 194], [353, 172], [1247, 172], [1247, 194], [1600, 194]],
    snow: [[0, 192], [352, 187], [352, 171], [600, 165], [1247, 161], [1248, 186], [1600, 183]]
  };
  (function () { var r = global.JMSchool && !global.JMSchool.isDefault && global.JMSchool.get('scene.roof', null); if (r && r.length > 1) { ROOF.normal = r; ROOF.snow = r; } })(); // 학교 그림 지붕선(학교 프로필 scene.roof)
  function clipOf(kind) {
    var pts = ROOF[kind].slice().reverse().map(function (p) { var s = sx(p[0], p[1]); return s.x.toFixed(1) + 'px ' + (s.y - 1).toFixed(1) + 'px'; });
    return 'polygon(0 0, ' + W + 'px 0, ' + pts.join(', ') + ')';
  }

  // ===== 미리 그려 두는 무늬(매 프레임 그라디언트를 새로 만들지 않게) =====
  function radialTex(size, stops) {
    var c = mk(size, size), x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    x.fillStyle = g; x.fillRect(0, 0, size, size); return c;
  }
  function makeTex() {
    tex.sunGlow = radialTex(512, [[0, 'rgba(255,240,170,0.75)'], [0.25, 'rgba(255,236,160,0.35)'], [0.6, 'rgba(255,230,150,0.10)'], [1, 'rgba(255,230,150,0)']]);
    tex.lowGlow = radialTex(512, [[0, 'rgba(255,175,110,0.8)'], [0.3, 'rgba(255,150,100,0.35)'], [0.65, 'rgba(255,130,110,0.10)'], [1, 'rgba(255,120,110,0)']]);
    tex.moonGlow = radialTex(256, [[0, 'rgba(215,228,255,0.55)'], [0.4, 'rgba(205,220,255,0.22)'], [1, 'rgba(200,215,255,0)']]);
    tex.star = radialTex(32, [[0, 'rgba(255,252,235,1)'], [0.25, 'rgba(255,250,225,0.85)'], [0.6, 'rgba(255,248,220,0.18)'], [1, 'rgba(255,248,220,0)']]);
    tex.band = radialTex(256, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);
    tex.flash = radialTex(256, [[0, 'rgba(235,240,255,1)'], [0.5, 'rgba(225,232,255,0.4)'], [1, 'rgba(220,230,255,0)']]);
    // 햇살 줄기 12가닥(가운데 밝고 끝으로 사라짐)
    var R = 300, c = mk(R * 2, R * 2), x = c.getContext('2d');
    x.translate(R, R);
    for (var i = 0; i < 12; i++) {
      x.rotate(Math.PI / 6);
      var w = i % 2 ? 0.07 : 0.11;
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, -w, w); x.closePath();
      var g = x.createRadialGradient(0, 0, 30, 0, 0, R);
      g.addColorStop(0, 'rgba(255,246,200,0.9)'); g.addColorStop(0.5, 'rgba(255,246,200,0.3)'); g.addColorStop(1, 'rgba(255,246,200,0)');
      x.fillStyle = g; x.fill();
    }
    tex.rays = c;
  }
  // 색 입힌 구름(위쪽·아래쪽 색) — 시간대·날씨마다 한 번만 만들어 둠
  function tinted(name, pal) {
    var key = name + pal.key; if (tints[key]) return tints[key];
    var im = sprites[name]; if (!ok(im)) return null;
    var c = mk(380, 190), x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    if (pal.k > 0) {
      x.globalCompositeOperation = 'source-atop';
      var g = x.createLinearGradient(0, 25, 0, 185);
      g.addColorStop(0, rgba(pal.top, pal.k)); g.addColorStop(1, rgba(pal.bot, pal.k));
      x.fillStyle = g; x.fillRect(0, 0, 380, 190);
    }
    tints[key] = c; return c;
  }

  // ===== 하늘 조건: JM_ENV(실시간) 또는 날씨 상태로 =====
  var FALL = { // cloud, low, mid, high, precip, snow, haze
    clear: [0.12, 0, 0.08, 0.18, 0, 0, 0], mostly_cloudy: [0.55, 0.3, 0.45, 0.35, 0, 0, 0], cloudy: [0.9, 0.75, 0.7, 0.5, 0, 0, 0.1],
    rain: [0.95, 0.9, 0.8, 0.5, 1, 0, 0.15], shower: [0.95, 0.9, 0.8, 0.5, 3, 0, 0.15], snow: [0.9, 0.7, 0.7, 0.5, 0, 1, 0.25], dust_bad: [0.2, 0.05, 0.15, 0.2, 0, 0, 0.8]
  };
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function frac(v, d) { v = num(v, d); return v > 1.001 ? v / 100 : v; } // 0~1 또는 0~100% 모두 받기
  function cond(state, phase) {
    var f = FALL[state] || FALL.clear, E = global.JM_ENV;
    var c = { state: state, phase: phase, cloud: f[0], low: f[1], mid: f[2], high: f[3], precip: f[4], snow: f[5], haze: f[6],
      windSpeed: 3, windDir: 270, light: phase === 'day' ? 1 : phase === 'night' ? 0 : 0.5, sunAlt: null, moonAlt: null, moonPhase: null,
      thunder: cap.thunder, env: false };
    var forced = Q.get('state') || Q.get('phase'); // 점검 주소일 때는 상태 그대로
    if (E && typeof E === 'object' && cap.isNow && !forced) {
      c.env = true;
      c.cloud = frac(E.cloud, c.cloud);
      c.low = frac(E.cloudLow, c.low); c.mid = frac(E.cloudMid, c.mid); c.high = frac(E.cloudHigh, c.high);
      c.precip = num(E.precipRate, c.precip); c.snow = num(E.snowRate, c.snow);
      c.windSpeed = num(E.windSpeed, c.windSpeed); c.windDir = num(E.windDir, c.windDir);
      c.light = clamp(num(E.light, c.light), 0, 1);
      c.sunAlt = num(E.sunAlt, null); c.moonAlt = num(E.moonAlt, null); c.moonPhase = num(E.moonPhase, null);
      var hz = num(E.haze, null), vis = num(E.visibility, null);
      if (hz != null) c.haze = frac(hz, 0);
      if (vis != null) c.haze = Math.max(c.haze, clamp((10000 - vis) / 9000, 0, 1) * 0.9);
      if (E.thunder != null) c.thunder = !!E.thunder;
      var code = num(E.wmo != null ? E.wmo : E.weatherCode, null);
      if (code != null) c.thunder = c.thunder || (code >= 95 && code <= 99);
      if (state === 'dust_bad') c.haze = Math.max(c.haze, 0.7);
    }
    if (state === 'snow') c.snow = Math.max(c.snow, 0.5);
    c.wet = c.precip > 0.05 || c.snow > 0.05 || state === 'rain' || state === 'shower' || state === 'snow';
    return c;
  }
  function sigOf(c) { // 이 값이 바뀌면 하늘을 새로 꾸려요(바람은 실시간으로 반영)
    return [c.state, c.phase, Math.round(c.cloud * 5), Math.round(c.low * 4), Math.round(c.mid * 4), Math.round(c.high * 4),
      c.precip > 0.05 ? (c.precip > 2 ? 2 : 1) : 0, c.snow > 0.05 ? 1 : 0, Math.round(c.haze * 3), Math.round(c.light * 4), c.thunder ? 1 : 0, cur.season].join('|');
  }

  // 구름 색: 시간대 × 날씨 무리
  function palette(c) {
    var g = c.snow > 0.05 ? 'snow' : c.precip > 0.05 ? 'rain' : c.haze > 0.5 && c.cloud < 0.6 ? 'dust' : c.cloud > 0.78 ? 'grey' : 'light';
    var P = {
      day: { light: [[255, 255, 255], [214, 226, 243], 0.35], grey: [[214, 220, 230], [146, 156, 172], 0.6], rain: [[160, 168, 182], [92, 101, 116], 0.78], snow: [[238, 242, 249], [184, 194, 210], 0.5], dust: [[240, 218, 176], [198, 168, 124], 0.5] },
      dawn: { light: [[255, 222, 208], [206, 162, 202], 0.6], grey: [[218, 190, 196], [128, 118, 146], 0.65], rain: [[176, 158, 170], [92, 90, 114], 0.78], snow: [[240, 222, 228], [176, 170, 196], 0.55], dust: [[246, 206, 170], [190, 150, 130], 0.6] },
      sunset: { light: [[255, 208, 162], [176, 134, 186], 0.65], grey: [[214, 170, 160], [118, 102, 138], 0.7], rain: [[168, 140, 146], [84, 78, 104], 0.8], snow: [[238, 210, 205], [168, 156, 186], 0.6], dust: [[250, 190, 140], [176, 126, 110], 0.65] },
      night: { light: [[156, 170, 205], [62, 74, 108], 0.75], grey: [[118, 128, 156], [52, 60, 86], 0.8], rain: [[92, 102, 126], [38, 44, 64], 0.85], snow: [[150, 160, 186], [70, 80, 108], 0.75], dust: [[150, 140, 130], [70, 64, 70], 0.75] }
    }[c.phase] || null;
    var p = (P || {})[g] || [[255, 255, 255], [214, 226, 243], 0.35];
    return { top: p[0], bot: p[1], k: p[2], key: c.phase + g, group: g };
  }

  // ===== 한 '하늘 장면' 꾸리기 =====
  function cloud(layer, w, i, n) {
    var L = {
      over: { s: [1.05, 1.35], v: [4, 7], a: [0.8, 0.92], y: [-165, -112] },
      far: { s: [0.3, 0.45], v: [3, 6], a: [0.5, 0.7], y: [-12, 78] },
      mid: { s: [0.5, 0.72], v: [7, 12], a: [0.78, 0.92], y: [-40, 60] },
      near: { s: [0.78, 1.05], v: [13, 21], a: [0.55, 0.8], y: [-70, 35] }
    }[layer];
    var s = rnd(L.s[0], L.s[1]);
    var o = { layer: layer, s: s, v: rnd(L.v[0], L.v[1]), a: rnd(L.a[0], L.a[1]), y: rnd(L.y[0], L.y[1]), Ly: L.y,
      img: (w.pal.group === 'rain' || w.pal.group === 'grey') ? (i % 2 ? 'cloud_2' : 'cloud_1') : 'cloud_1', // 회색 구름 그림은 흐림·비에만
      ph: rnd(0, 6.28), bob: rnd(0.08, 0.2), flip: Math.random() < 0.5 };
    if (layer === 'over') { o.span = W + 520; o.x = -260 + (i / n) * o.span + rnd(-40, 40); }
    else o.x = rnd(-380 * s, W);
    if (w.thinNear && layer === 'near') { o.a = rnd(0.38, 0.52); o.y = rnd(-40, 30); } // 달 앞을 지나가는 얇은 구름
    return o;
  }
  function build(c, season) {
    var w = { a: 0, target: 1, c: c, pal: palette(c), clouds: { back: [], front: [] }, fx: [], ev: {} };
    var night = c.phase === 'night', low = c.phase === 'dawn' || c.phase === 'sunset', dark = c.precip > 0.05;
    var dens = CALM ? 0.75 : 1;
    // 구름 개수: 높은 구름→먼 층, 중간→가운데 층, 낮은 구름→가까운 층(해·달 앞)
    var nFar = Math.round((1 + c.high * 4 + c.cloud * 1.5) * dens);
    var nMid = Math.round((c.mid * 5 + (c.cloud > 0.3 ? 1 : 0)) * dens);
    var nNear = Math.round(c.low * 4 * dens);
    var nOver = (c.cloud > 0.82 || dark || c.snow > 0.05) ? 8 : 0;
    if (c.state === 'clear' && !c.env) { nFar = 2; nMid = 1; nNear = 0; }
    if (night && c.cloud < 0.3) { nFar = Math.min(nFar, 2); nMid = Math.min(nMid, 1); }
    if (night && c.cloud >= 0.3 && c.cloud < 0.8) { w.thinNear = true; nNear = Math.max(2, Math.min(nNear, 3)); }
    w.churn = dark || c.cloud > 0.85;
    var i;
    for (i = 0; i < nOver; i++) w.clouds.back.push(cloud('over', w, i, nOver));
    for (i = 0; i < nFar; i++) w.clouds.back.push(cloud('far', w, i));
    for (i = 0; i < nMid; i++) w.clouds.back.push(cloud('mid', w, i));
    for (i = 0; i < nNear; i++) w.clouds.front.push(cloud('near', w, i));
    if (w.churn) w.clouds.back.forEach(function (o) { if (o.layer === 'mid') o.v *= -0.6; }); // 서로 엇갈려 흐르며 꿈틀
    w.cloudAlpha = (0.65 + 0.35 * clamp(c.cloud * 1.4, 0, 1)) * (night ? 0.85 : 1);

    // 노을·새벽: 색 숨쉬기
    if (low) w.fx.push(breathFx(c));
    // 별
    var starN = Math.round(64 * Math.pow(clamp(1 - c.cloud, 0, 1), 1.2) * clamp(1 - c.light * 4, 0, 1));
    if (night && c.state !== 'clear' && c.state !== 'mostly_cloudy' && !c.env) starN = 0;
    if (starN > 2) { w.stars = makeStars(starN); w.shooting = starN >= 14 && !c.wet; }
    // 해 / 달
    var sunUp = c.sunAlt == null ? !night : c.sunAlt > -3;
    var sunVisible = c.state === 'clear' || c.state === 'mostly_cloudy' || c.state === 'dust_bad' || (c.env && c.cloud < 0.75 && !c.wet);
    if (sunUp && !night && sunVisible) {
      w.sun = { low: low || (c.sunAlt != null && c.sunAlt < 8), str: clamp(1 - c.cloud * 0.75, 0.25, 1) * (c.haze > 0.5 ? 0.55 : 1),
        rays: !low && c.haze < 0.5 && c.cloud < 0.7 && (c.sunAlt == null || c.sunAlt > 12) };
    }
    var moonUp = c.moonAlt == null || c.moonAlt > 0;
    if (night && moonUp && c.cloud < 0.88 && !c.wet) {
      var illum = c.moonPhase == null ? 0.7 : (1 - Math.cos(2 * Math.PI * c.moonPhase)) / 2;
      w.moon = { str: clamp(1 - c.cloud * 0.8, 0.2, 1) * (0.45 + 0.55 * illum) };
    }
    // 새·비행기: 밝고 비·눈이 없을 때
    w.birds = !c.wet && c.haze < 0.6 && (c.light > 0.6 || low) && !night;
    w.plane = !c.wet && c.light > 0.7 && c.cloud < 0.7 && c.phase === 'day';
    w.ev.bird = t + (low ? rnd(4, 12) : rnd(8, 22));
    w.ev.plane = t + rnd(25, 70);
    w.ev.star = t + rnd(12, 35);
    w.ev.flash = t + rnd(5, 12);
    w.flocks = []; w.planes = []; w.meteors = []; w.flashes = [];
    w.lightning = c.thunder && !CALM;
    if (c.snow > 0.05) w.mist = makeBands(3, [235, 242, 250], 0.2, 70, 150);
    if (c.haze > 0.3) { w.haze = makeBands(3, night ? [120, 110, 100] : [205, 150, 85], 0.12 + 0.16 * c.haze, 20, 160); w.haze2 = makeBands(2, night ? [150, 140, 130] : [255, 236, 200], 0.14 + 0.16 * c.haze, 40, 150); }
    // 계절: 하늘 높이 꽃잎·낙엽 몇 개
    if (!c.wet && !night && (season === 'spring' || season === 'autumn')) w.season = makeSeason(season);
    return w;
  }
  function makeStars(n) {
    var list = [];
    for (var i = 0; i < n; i++) {
      var x = rnd(0, W), y = rnd(3, 150);
      if (Math.abs(x - SUN.x) < 120 && y < 150) x = rnd(0, SUN.x - 140);
      var r = 0.7 + Math.pow(Math.random(), 3) * 2.1;
      list.push({ x: x, y: y, r: r, b: rnd(0.55, 1), ph: rnd(0, 6.28), sp: rnd(0.7, 2.4) });
    }
    return list;
  }
  function makeBands(n, col, a, y0, y1) {
    var list = [];
    for (var i = 0; i < n; i++) list.push({ x: rnd(-300, W), y: rnd(y0, y1), w: rnd(700, 1100), h: rnd(70, 120), v: rnd(6, 14) * (i % 2 ? 1 : -0.7), ph: rnd(0, 6.28), sp: rnd(0.15, 0.35) });
    return { list: list, col: col, a: a };
  }
  function makeSeason(season) {
    var spring = season === 'spring', n = spring ? 6 : 5, list = [];
    var imgs = spring ? ['cherry_petal_1', 'cherry_petal_2'] : ['leaf_red', 'leaf_orange', 'leaf_yellow'];
    for (var i = 0; i < n; i++) list.push({ x: rnd(0, W), y: rnd(15, 140), v: rnd(22, 40), s: spring ? rnd(13, 19) : rnd(16, 24), img: imgs[i % imgs.length],
      ph: rnd(0, 6.28), sw: rnd(10, 22), rot: rnd(0, 6.28), vr: rnd(-1.4, 1.4), fl: rnd(1.2, 2.2) });
    return { spring: spring, list: list };
  }
  function breathFx(c) {
    var dawn = c.phase === 'dawn';
    var top = dawn ? [150, 118, 205] : [118, 58, 140], bot = dawn ? [255, 178, 160] : [255, 140, 80];
    return function (ctx, a) {
      var k = OFF ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / 11);
      var k2 = OFF ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / 17 + 1.3);
      var g = ctx.createLinearGradient(0, 0, 0, SH);
      g.addColorStop(0, rgba(top, 0.10 + 0.12 * k)); g.addColorStop(0.45, rgba(top, 0)); g.addColorStop(0.7, rgba(bot, 0)); g.addColorStop(1, rgba(bot, 0.12 + 0.14 * k2));
      ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, W, SH);
      // 해 쪽으로 따뜻한 빛이 천천히 번졌다 줄었다
      var r = 520 + 90 * k2; ctx.globalAlpha = a * (0.25 + 0.2 * k); ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(tex.lowGlow, SUN.x - r, SUN.y - r * 0.6, r * 2, r * 1.2);
      ctx.globalCompositeOperation = 'source-over';
    };
  }

  // ===== 움직이기 =====
  function updateWorld(w, dt) {
    var mv = dt * SPEED * wind.k;
    ['back', 'front'].forEach(function (k) {
      w.clouds[k].forEach(function (o) {
        o.x += o.v * mv * wind.vx; o.ph += o.bob * dt * SPEED;
        var wd = 380 * o.s;
        if (o.layer === 'over') { if (o.x > W + 260) o.x -= o.span; else if (o.x < -260 - wd) o.x += o.span; return; }
        if (o.x > W + 30 && o.v * wind.vx > 0) { o.x = -wd - rnd(20, 320); o.y = rnd(o.Ly[0], o.Ly[1]); }
        else if (o.x < -wd - 30 && o.v * wind.vx < 0) { o.x = W + rnd(20, 320); o.y = rnd(o.Ly[0], o.Ly[1]); }
      });
    });
    if (w.stars) w.stars.forEach(function (s) { s.ph += s.sp * dt * (CALM ? 0.4 : 1); });
    [w.mist, w.haze, w.haze2].forEach(function (B) { if (B) B.list.forEach(function (b) { b.x += b.v * dt * SPEED * wind.k; b.ph += b.sp * dt; if (b.x > W + 200) b.x = -b.w - 100; if (b.x < -b.w - 200) b.x = W + 100; }); });
    if (w.season) w.season.list.forEach(function (p) {
      var gust = w.season.spring ? 1 : 1 + 1.6 * Math.max(0, Math.sin(t * 0.45 + p.ph * 0.3));
      p.x += p.v * gust * dt * SPEED * Math.max(0.5, wind.k) * (wind.vx < 0 ? -1 : 1); p.ph += p.fl * dt; p.rot += p.vr * gust * dt;
      if (p.x > W + 40) { p.x = -40; p.y = rnd(15, 140); } if (p.x < -40) { p.x = W + 40; p.y = rnd(15, 140); }
    });
    if (OFF) return;
    // 가끔 일어나는 일
    if (w.birds && t > w.ev.bird) { spawnFlock(w); w.ev.bird = t + (w.c.phase === 'sunset' ? rnd(14, 30) : rnd(25, 55)) * (CALM ? 1.6 : 1); }
    if (w.plane && t > w.ev.plane) { spawnPlane(w); w.ev.plane = t + rnd(90, 180); }
    if (w.shooting && t > w.ev.star) { spawnMeteor(w); w.ev.star = t + rnd(40, 90); }
    if (w.lightning && t > w.ev.flash) { w.flashes.push({ t0: t, x: rnd(200, W - 200) }); w.ev.flash = t + rnd(9, 22); }
    w.flocks = w.flocks.filter(function (f) { f.x += f.vx * dt * SPEED; f.birds.forEach(function (b) { b.fp += b.fs * dt; }); return f.x > -400 && f.x < W + 400; });
    w.planes = w.planes.filter(function (p) { p.x += p.vx * dt * SPEED; p.dist += Math.abs(p.vx) * dt * SPEED; return p.x > -700 && p.x < W + 700; });
    w.meteors = w.meteors.filter(function (m) { return t - m.t0 < m.d; });
    w.flashes = w.flashes.filter(function (f) { return t - f.t0 < 0.9; });
  }
  function spawnFlock(w) {
    var dir = w.c.phase === 'sunset' ? -1 : (Math.random() < 0.5 ? 1 : -1), n = 3 + Math.floor(Math.random() * 5), birds = [];
    for (var i = 0; i < n; i++) { var k = Math.ceil(i / 2), side = i % 2 ? 1 : -1; birds.push({ dx: -dir * k * 24 + rnd(-4, 4), dy: side * k * 11 + rnd(-3, 3), s: rnd(7, 10.5), fp: rnd(0, 6.28), fs: rnd(7, 9.5) }); }
    w.flocks.push({ x: dir > 0 ? -120 : W + 120, y: rnd(30, 115), vx: dir * rnd(60, 85), birds: birds, dir: dir });
  }
  function spawnPlane(w) { var dir = Math.random() < 0.5 ? 1 : -1; w.planes.push({ x: dir > 0 ? -30 : W + 30, y: rnd(22, 52), vx: dir * rnd(34, 44), dir: dir, dist: 0 }); }
  function spawnMeteor(w) {
    var dir = Math.random() < 0.5 ? 1 : -1, ang = rnd(0.32, 0.6);
    w.meteors.push({ t0: t, d: rnd(0.9, 1.3), x: rnd(250, 1450), y: rnd(8, 55), vx: dir * Math.cos(ang) * 820, vy: Math.sin(ang) * 820, len: rnd(120, 190) });
  }

  // ===== 그리기 =====
  function drawClouds(ctx, w, list, a) {
    list.forEach(function (o) {
      var im = tinted(o.img, w.pal); if (!im) return;
      var br = w.churn ? 1 + 0.03 * Math.sin(o.ph * 1.7) : 1;
      var wd = 380 * o.s * br, ht = 190 * o.s * br, y = o.y + Math.sin(o.ph) * (w.churn ? 6 : 3);
      ctx.globalAlpha = a * o.a * w.cloudAlpha;
      if (o.flip) { ctx.save(); ctx.translate(o.x + wd, y); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, wd, ht); ctx.restore(); }
      else ctx.drawImage(im, o.x, y, wd, ht);
    });
  }
  function drawBack(w) {
    var ctx = bx, a = w.a, c = w.c;
    w.fx.forEach(function (f) { f(ctx, a); });
    if (w.stars) {
      w.stars.forEach(function (s) {
        var v = OFF ? 0.8 : 0.55 + 0.45 * Math.sin(s.ph), r = s.r * 3;
        ctx.globalAlpha = a * s.b * v; ctx.drawImage(tex.star, s.x - r, s.y - r, r * 2, r * 2);
        if (s.r > 1.9) { ctx.globalAlpha = a * s.b * v * 0.45; ctx.fillStyle = '#FFFBE6'; ctx.fillRect(s.x - s.r * 4, s.y - 0.5, s.r * 8, 1); ctx.fillRect(s.x - 0.5, s.y - s.r * 4, 1, s.r * 8); }
      });
    }
    w.meteors.forEach(function (m) {
      var p = (t - m.t0) / m.d, e = Math.sin(Math.PI * p), x = m.x + m.vx * (t - m.t0), y = m.y + m.vy * (t - m.t0);
      var sp = Math.hypot(m.vx, m.vy), tx = x - m.vx / sp * m.len, ty = y - m.vy / sp * m.len;
      var g = ctx.createLinearGradient(tx, ty, x, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,252,230,0.95)');
      ctx.globalAlpha = a * e; ctx.strokeStyle = g; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      ctx.drawImage(tex.star, x - 6, y - 6, 12, 12);
    });
    var far = [], mid = [];
    w.clouds.back.forEach(function (o) { (o.layer === 'mid' ? mid : far).push(o); });
    drawClouds(ctx, w, far, a);
    w.planes.forEach(function (p) { drawPlane(ctx, p, a, c.phase); });
    drawClouds(ctx, w, mid, a);
    if (w.mist) drawBands(ctx, w.mist, a);
  }
  function drawBands(ctx, B, a) {
    B.list.forEach(function (b) {
      var k = OFF ? 0.5 : 0.5 + 0.5 * Math.sin(b.ph);
      ctx.globalAlpha = a * B.a * (0.6 + 0.6 * k);
      var y = b.y + Math.sin(b.ph * 0.7) * 14, h = b.h * (0.9 + 0.2 * k);
      ctx.drawImage(B.img || (B.img = tintTex(tex.band, B.col)), b.x, y - h / 2, b.w, h);
    });
  }
  function tintTex(src, col) {
    var c = mk(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = rgba(col, 1); x.fillRect(0, 0, c.width, c.height); return c;
  }
  function drawPlane(ctx, p, a, ph) {
    var trail = Math.min(p.dist, 520), d = p.dir, tailX = p.x - d * 10;
    var g = ctx.createLinearGradient(tailX, p.y, tailX - d * trail, p.y);
    g.addColorStop(0, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = a * 0.8; ctx.strokeStyle = g; ctx.lineCap = 'round';
    ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(tailX, p.y - 1.5); ctx.lineTo(tailX - d * trail, p.y - 1.5 - trail * 0.004); ctx.stroke();
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(tailX, p.y + 1.5); ctx.lineTo(tailX - d * trail, p.y + 2.5 + trail * 0.006); ctx.stroke();
    ctx.globalAlpha = a; ctx.fillStyle = ph === 'day' ? '#6B7480' : '#4A4250';
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(d, 1);
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 2.2, 0, 0, Math.PI * 2); ctx.fill();          // 몸통
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(-4, -7); ctx.lineTo(-6, -7); ctx.lineTo(-2, 0); ctx.lineTo(-6, 7); ctx.lineTo(-4, 7); ctx.closePath(); ctx.fill(); // 날개
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-11, -5); ctx.lineTo(-12, -5); ctx.lineTo(-11, 0); ctx.closePath(); ctx.fill(); // 꼬리
    ctx.restore();
  }
  function drawFront(w) {
    var ctx = fx, a = w.a, c = w.c;
    drawClouds(ctx, w, w.clouds.front, a);
    if (w.sun) {
      var k = OFF ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / 5), S = w.sun;
      ctx.globalCompositeOperation = 'screen';
      var r = (S.low ? 230 : 190) * (0.94 + 0.08 * k);
      ctx.globalAlpha = a * S.str * (S.low ? 0.75 : 0.6) * (0.8 + 0.2 * k);
      ctx.drawImage(S.low ? tex.lowGlow : tex.sunGlow, SUN.x - r, SUN.y - r, r * 2, r * 2);
      if (S.rays) {
        var rr = 270 + 18 * k;
        ctx.save(); ctx.translate(SUN.x, SUN.y); ctx.rotate(CALM ? 0.3 : t * 0.045);
        ctx.globalAlpha = a * S.str * (0.24 + 0.08 * k); ctx.drawImage(tex.rays, -rr, -rr, rr * 2, rr * 2);
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (w.moon) {
      var km = OFF ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / 7), rm = 118 + 14 * km;
      ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = a * w.moon.str * (0.55 + 0.25 * km);
      ctx.drawImage(tex.moonGlow, SUN.x - rm, SUN.y - rm, rm * 2, rm * 2);
      ctx.globalCompositeOperation = 'source-over';
    }
    w.flocks.forEach(function (f) {
      ctx.strokeStyle = c.phase === 'day' ? '#3C4350' : '#2E2230'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = a * 0.85;
      f.birds.forEach(function (b) {
        var x = f.x + b.dx, y = f.y + b.dy + Math.sin(b.fp * 0.3) * 2, s = b.s, wy = -Math.sin(b.fp) * s * 0.55;
        ctx.beginPath(); ctx.moveTo(x - s, y + wy); ctx.quadraticCurveTo(x - s * 0.45, y + wy * 0.3 - s * 0.2, x, y);
        ctx.quadraticCurveTo(x + s * 0.45, y + wy * 0.3 - s * 0.2, x + s, y + wy); ctx.stroke();
      });
    });
    if (w.season) w.season.list.forEach(function (p) {
      var im = sprites[p.img]; if (!ok(im)) return;
      ctx.globalAlpha = a * 0.85; ctx.save(); ctx.translate(p.x, p.y + Math.sin(p.ph) * p.sw); ctx.rotate(p.rot);
      if (!w.season.spring) ctx.scale(1, Math.max(0.25, Math.abs(Math.cos(p.ph))));
      ctx.drawImage(im, -p.s / 2, -p.s / 2, p.s, p.s); ctx.restore();
    });
    if (w.haze) { drawBands(ctx, w.haze, a); drawBands(ctx, w.haze2, a); }
    w.flashes.forEach(function (f) { // 멀리서 번쩍(부드럽게 두 번)
      var p = t - f.t0, e = Math.max(0, 1 - Math.abs(p - 0.08) / 0.08) * 0.55 + Math.max(0, 1 - Math.abs(p - 0.4) / 0.3);
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = a * e * 0.16; ctx.fillStyle = '#DCE4FF'; ctx.fillRect(0, 0, W, SH);
      ctx.globalAlpha = a * e * 0.4; ctx.drawImage(tex.flash, f.x - 420, -200, 840, 420);
      ctx.globalCompositeOperation = 'source-over';
    });
  }

  function frame(now) {
    raf = 0; if (!running) return;
    var gap = last ? (now - last) / 1000 : 1; // 첫 장은 바로 그려요
    if (gap < 1 / 31) { // 구름·햇무리는 느려서 초당 30장이면 충분해요(60장은 그림 칩만 바빠져요)
      raf = requestAnimationFrame(frame); return; }
    var dt = Math.min(0.1, gap); last = now; t += dt;
    if (fpsLog) { fpsLog.n++; if (!fpsLog.t0) fpsLog.t0 = now; if (now - fpsLog.t0 > 5000) { var f = fpsLog.n * 1000 / (now - fpsLog.t0); global.__skyFps = Math.round(f * 10) / 10; console.log('[sky] fps ' + global.__skyFps + ' worlds ' + worlds.length); fpsLog.n = 0; fpsLog.t0 = now; } }
    // 바람(실시간 엔진이 있으면 방향·세기를 부드럽게 따라가요)
    var E = global.JM_ENV, wt = { vx: 1, k: 1 };
    if (worlds.length && worlds[worlds.length - 1].c.env && E) {
      var ws = num(E.windSpeed, 3), wd = num(E.windDir, 270) * Math.PI / 180, gu = num(E.gust, ws);
      var gx = -Math.sin(wd); wt.vx = Math.abs(gx) < 0.25 ? (gx < 0 ? -0.25 : 0.25) : gx; wt.vx = wt.vx > 0 ? Math.max(0.35, wt.vx) : Math.min(-0.35, wt.vx);
      wt.k = clamp(0.45 + ws / 5 + Math.max(0, gu - ws) * 0.08 * (0.5 + 0.5 * Math.sin(t * 0.5)), 0.4, 3);
    }
    wind.vx += (wt.vx - wind.vx) * Math.min(1, dt * 0.3); wind.k += (wt.k - wind.k) * Math.min(1, dt * 0.5);
    for (var i = worlds.length - 1; i >= 0; i--) {
      var w = worlds[i];
      w.a += (w.target > w.a ? 1 : -1) * Math.min(Math.abs(w.target - w.a), dt / 1.2);
      if (w.target === 0 && w.a <= 0.001) { worlds.splice(i, 1); continue; }
      updateWorld(w, OFF ? 0 : dt);
    }
    bx.setTransform(q2, 0, 0, q2, 0, 0); fx.setTransform(q2, 0, 0, q2, 0, 0);
    bx.clearRect(0, 0, W, SH); fx.clearRect(0, 0, W, SH);
    worlds.forEach(function (w) { bx.save(); drawBack(w); bx.restore(); fx.save(); drawFront(w); fx.restore(); });
    if (OFF && worlds.every(function (w) { return w.a === w.target; })) { running = false; return; }
    raf = requestAnimationFrame(frame);
  }
  function start() { if (running || document.hidden || !back) return; running = true; last = 0; raf = requestAnimationFrame(frame); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  // ===== WeatherData.sceneState 엿보기: 천둥 여부·'지금' 칸인지 =====
  function hookSceneState() {
    var WD = global.WeatherData; if (!WD || !WD.sceneState || WD.sceneState.__sky) return;
    var orig = WD.sceneState;
    WD.sceneState = function (s, dust, isNow) {
      cap.thunder = !!(s && (s.thunder || s.state === 'thunder' || s.soundState === 'thunder'));
      cap.isNow = !!isNow;
      return orig.apply(this, arguments);
    };
    WD.sceneState.__sky = true;
  }
  hookSceneState();

  function rebuild(force) {
    if (!cur.state || !back) return;
    var c = cond(cur.state, cur.phase), sig = sigOf(c);
    if (!force && sig === cur.sig) return;
    cur.sig = sig;
    var kind = cur.state === 'snow' ? 'snow' : 'normal';
    back.style.clipPath = front.style.clipPath = clipOf(kind);
    worlds.forEach(function (w) { w.target = 0; });
    worlds.push(build(c, cur.season));
    start();
  }

  var api = {
    active: false,
    init: function (motion) {
      MOTION = motion || 'normal'; CALM = MOTION === 'calm'; OFF = MOTION === 'off'; SPEED = CALM ? 0.5 : 1;
      var stage = document.getElementById('stage'), tod = document.getElementById('todLayer'), fxEl = document.getElementById('fx');
      if (!stage || !fxEl) return;
      function cv(id) {
        var c = document.createElement('canvas'); c.id = id; c.setAttribute('aria-hidden', 'true');
        c.style.cssText = 'position:absolute;left:0;top:0;width:' + W + 'px;height:' + SH + 'px;pointer-events:none;';
        return c;
      }
      back = cv('skyBack'); front = cv('skyFront');
      var host = document.getElementById('skyBackHost'); // 화면이 넓으면 양옆으로 비춰 이어요(index.html .rfl-o/.rfl-i, js/scene-fill.js)
      if (host) host.appendChild(back); else stage.insertBefore(back, tod ? tod.nextSibling : stage.firstChild);
      fxEl.parentNode.insertBefore(front, fxEl);
      bx = back.getContext('2d'); fx = front.getContext('2d');
      ['cloud_1', 'cloud_2', 'cherry_petal_1', 'cherry_petal_2', 'leaf_red', 'leaf_orange', 'leaf_yellow'].forEach(function (n) {
        var im = new Image(); im.decoding = 'async'; im.src = V('img/sprites/' + n + '.png'); sprites[n] = im;
      });
      makeTex(); hookSceneState();
      document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
      global.addEventListener('jm-env', function () { rebuild(false); });
      api.active = true;
      api.resize(1);
    },
    set: function (state, season, phase) {
      hookSceneState();
      cur.state = state; cur.season = season; cur.phase = phase || 'day';
      rebuild(false);
    },
    resize: function (scale) {
      if (!back) return;
      q2 = Math.max(0.5, Math.min(1.5, scale || 1));
      back.width = front.width = Math.round(W * q2); back.height = front.height = Math.round(SH * q2);
      start();
    },
    debug: {
      birds: function () { var w = worlds[worlds.length - 1]; if (w) spawnFlock(w); },
      plane: function () { var w = worlds[worlds.length - 1]; if (w) { spawnPlane(w); w.planes[w.planes.length - 1].x = w.planes[w.planes.length - 1].dir > 0 ? 500 : 1400; w.planes[w.planes.length - 1].dist = 400; } },
      star: function () { var w = worlds[worlds.length - 1]; if (w) spawnMeteor(w); },
      flash: function () { var w = worlds[worlds.length - 1]; if (w) w.flashes.push({ t0: t, x: rnd(300, W - 300) }); },
      get worlds() { return worlds; }, get cond() { return worlds.length ? worlds[worlds.length - 1].c : null; }
    }
  };
  global.SkyAnim = api;
})(window);
