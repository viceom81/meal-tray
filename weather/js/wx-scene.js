/*
 * wx-scene.js — 「날씨 자세히」 창의 큰 날씨 장면(계절 풍경 + 오늘 하늘 + 바람 세기) · 2026-12-23
 * ------------------------------------------------------------------
 * 이 파일과 css/wx-scene.css 는 첫 화면에서 받지 않아요. 날씨 창을 처음 열 때 app.js wxScene() 이 불러요.
 *   JMWxScene.mount(box, spec)  → 창(#modalBox) 맨 뒤에 장면을 깔아요. 창이 닫히면(숨으면) 움직임도 저절로 멈춰요.
 *   JMWxScene.card(칸, spec)    → 정해진 크기의 칸에 같은 장면(바람 공부 js/wind-activity.js 의 큰 그림)
 *   JMWxScene.html(spec)        → 장면 글자열(시험용, 화면 없이도 돌아요)
 *     spec = { season: spring|summer|autumn|winter, state: 하늘 상태, ms: 풍속|null, temp, night: 밤인가, dusty: 미세먼지 나쁨,
 *              few: 작은 카드 여러 장을 한꺼번에 보일 때 true(구름·날리는 것·바람 줄 수를 줄여요 · 날씨 고르기 js/weather-quiz.js) }
 * 가볍게 하는 방법(고칠 때 지켜 주세요):
 *   1) 움직이는 것마다 그림 한 장(.wxs-mv)이고, 움직임은 transform·opacity 만 써요 → 처음 한 번 그린 그림을 그래픽 카드가 옮기기만 해요(다시 그리지 않아요).
 *      그래서 SVG 「안쪽」 요소에는 애니메이션을 걸지 않아요. 흐림 필터·캔버스·SMIL·타이머도 쓰지 않아요.
 *   2) 펄럭이는 천(깃발·목도리)은 물결 그림을 한 물결만큼 옆으로 미는 거예요(cloth).
 *   3) 비·눈은 작은 그림 한 칸을 바둑판처럼 깐 판 2~3장을 한 칸만큼 미는 거예요.
 * 바람의 모든 값은 풍속(m/s) 하나에서 나와요 → wind(ms). 움직임을 꺼도(prefers-reduced-motion) 서 있는 모양만으로 바람 세기가 달라 보여요.
 * 그림은 모두 이 저장소에서 새로 그린 것이에요.
 */
(function (root) {
  'use strict';
  var PW = 900, PH = 560, HZ = 410;   // 그림 무대(나무·친구·깃발이 서는 곳) 크기와 땅이 시작되는 높이
  function r1(v) { return Math.round(v * 10) / 10; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function frac(v) { return v - Math.floor(v); }

  /** 풍속 하나 → 그림의 모든 값 */
  function wind(ms) {
    ms = clamp(+ms || 0, 0, 20);
    var t = Math.tanh, st = ms < 1 ? 0 : ms < 4 ? 1 : ms < 9 ? 2 : 3;
    return { ms: ms, stage: st,
      lean: r1(26 * t(ms / 10)),                                   // 나무가 눕는 각도
      sway: r1(ms < 0.3 ? 0.4 : 1 + 4 * t(ms / 8)), swayDur: r1(4.4 / (1 + ms * 0.22)),
      droop: r1(84 * Math.exp(-ms / 3.6)),                          // 천: 84 아래로 처짐 → 0 옆으로 쭉
      wave: r1(1.5 + 8.5 * t(ms / 7)), waveDur: r1(clamp(3.2 / (0.4 + ms * 0.3), 0.7, 6)),
      spin: ms < 0.5 ? 0 : r1(clamp(5 / ms, 0.8, 8)),               // 바람개비 한 바퀴(초) — 1초에 한 바퀴 남짓까지만
      body: r1(14 * t(Math.max(0, ms - 3) / 6)),                     // 친구가 바람 쪽으로 버티는 각도
      gust: [0, 3, 5, 7][st], gustDur: r1(clamp(13 / (1 + ms * 0.35), 1.8, 9)), gustW: [0, 7, 11, 14][st],
      bits: [5, 7, 11, 14][st], bitDur: r1(clamp(20 / (1 + ms * 0.4), 2.4, 13)),
      cloud: r1(150 / (1 + ms * 0.28)), slant: r1(clamp(ms * 4, 0, 46)) };
  }

  var SKY = {   // [위, 아래]
    spring: ['#8CCBF2', '#E4F4FB'], summer: ['#3D9BEA', '#BCE4FB'], autumn: ['#6DB3E6', '#F4EBDD'], winter: ['#9CC7E8', '#F1F6FA'],
    cloudy: ['#A3B5C6', '#E3E9EE'], rain: ['#64798C', '#B4C2CE'], thunder: ['#46566A', '#94A3B2'], snow: ['#A9BBCE', '#EEF2F6'], night: ['#0E1F45', '#3C5689']
  };
  var LAND = {  // [먼 산, 가까운 언덕, 땅 위, 땅 아래]
    spring: ['#B9D9D6', '#A9D59A', '#93CB7C', '#74B262'], summer: ['#8FC7C4', '#6DBB72', '#5DB45C', '#3F9549'],
    autumn: ['#D3B9A6', '#DDAA62', '#D7B565', '#BE9548'], winter: ['#C3D3E0', '#CDCDBB', '#D3C9AC', '#B9AC8A'], snow: ['#CBD8E4', '#E7EEF4', '#F7FAFC', '#DCE6EE']
  };
  var TREE = { spring: ['#EE9DBA', '#F8BFD2', '#FFDDE8'], summer: ['#2F8F4C', '#46AC5B', '#7CCB74'], autumn: ['#C9502B', '#E57A33', '#F6A945'] };
  var BIT = { spring: ['#F9A9C4', '#FFC9DA'], summer: ['#4FB05A', '#86CC6A'], autumn: ['#D9552B', '#F0A03A', '#B8442A'], winter: ['#A9794B', '#C39357'] };
  var KID = {
    spring: { coat: '#FFC94D', coat2: '#EFB02E', pants: '#5C86C4', shoe: '#FFFFFF', tail: ['#F58CAB', '#FFD3E0'] },
    summer: { coat: '#FFFFFF', coat2: '#DCE9F5', pants: '#F0883E', shoe: '#3D7DD8', tail: ['#3D8FE8', '#CFE5FB'] },
    autumn: { coat: '#B5533C', coat2: '#98412D', pants: '#5B5A73', shoe: '#6D4630', tail: ['#F0B23C', '#FFE3A3'] },
    winter: { coat: '#3F7FD6', coat2: '#2E68B8', pants: '#3C4A66', shoe: '#7A4E36', tail: ['#E5484D', '#FFD9D2'] },
    rain: { coat: '#FFCB2E', coat2: '#EDB40F', pants: '#4A6A92', shoe: '#E5484D', tail: null }
  };
  var WET = { rain: 1, shower: 1, thunder: 1 };

  function svg(w, h, inner, cls, style) { return '<svg xmlns="http://www.w3.org/2000/svg" class="' + (cls || '') + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '"' + (style ? ' style="' + style + '"' : '') + ' aria-hidden="true">' + inner + '</svg>'; }
  function at(x, y, w, h, inner, style) { return '<div class="wxs-a" style="left:' + r1(x) + 'px;top:' + r1(y) + 'px;width:' + r1(w) + 'px;height:' + r1(h) + 'px;' + (style || '') + '">' + inner + '</div>'; }
  function el(x, y, rx, ry, c, op) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + c + '"' + (op ? ' opacity="' + op + '"' : '') + '/>'; }
  function data(w, h, inner) { return "url(&quot;data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + inner + '</svg>').replace(/'/g, '%27') + "&quot;)"; }

  // ── 펄럭이는 천: 창(가려진 네모) 안에서 물결 그림이 한 물결씩 흘러요 ──
  function cloth(L, H, W, cols, lam, key) {
    var A = W.wave, n = Math.ceil(L / lam) + 1, w = lam * n, hh = H + 2 * A + 4, out = '', i, k = cols.length, y0 = A + 2;
    function edge(y, rev) {   // 사인 물결을 부드러운 곡선으로
      var p = [], j, x, s = lam / 8, m = n * 8;
      for (j = 0; j <= m; j++) { x = (rev ? m - j : j) * s; p.push(r1(x) + ' ' + r1(y + A * Math.sin(6.2832 * x / lam))); }
      return p.join('L');
    }
    for (i = 0; i < k; i++) out += '<path d="M' + edge(y0 + H * i / k) + 'L' + edge(y0 + H * (i + 1) / k + (i < k - 1 ? 0.6 : 0), true) + 'Z" fill="' + cols[i] + '"/>';
    var id = 'wxsc' + key;
    out = '<defs><linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="0" x2="' + lam + '" y1="0" y2="0" spreadMethod="repeat"><stop offset="0" stop-color="#000" stop-opacity=".0"/><stop offset=".3" stop-color="#fff" stop-opacity=".22"/><stop offset=".75" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>' + out +
      '<path d="M' + edge(y0) + 'L' + edge(y0 + H, true) + 'Z" fill="url(#' + id + ')"/>';
    return '<div class="wxs-cloth" style="width:' + L + 'px;height:' + r1(hh) + 'px;top:' + r1(-hh / 2) + 'px;transform:rotate(' + W.droop + 'deg)">' +
      svg(w, r1(hh), out, 'wxs-mv wxs-wave', 'left:' + (-lam) + 'px;--l:' + lam + 'px;animation-duration:' + W.waveDur + 's') + '</div>';
  }

  // ── 나무 ──
  function tree(season, snow, W) {
    var c = TREE[season], trunk, crown = '', front = '', w = 380, h = 470, sty = 'transform-origin:50% 100%;--s:' + W.sway + 'deg;animation-duration:' + W.swayDur + 's';
    if (c) {
      trunk = '<path d="M166 470C174 400 176 340 176 250H206C206 340 210 400 222 470Z" fill="#8A6244"/><path d="M196 250H206C206 340 210 400 222 470H200C200 390 198 330 196 250Z" fill="#6F4C33"/><path d="M184 330C150 306 132 284 118 252M196 318C228 296 246 276 262 246" fill="none" stroke="#8A6244" stroke-width="15" stroke-linecap="round"/>';
      crown = el(190, 118, 112, 98, c[0]) + el(98, 182, 88, 76, c[0]) + el(284, 180, 88, 76, c[0]) + el(190, 226, 128, 62, c[0]) +
        el(182, 108, 98, 84, c[1]) + el(92, 172, 72, 60, c[1]) + el(280, 168, 74, 60, c[1]) + el(188, 206, 104, 48, c[1]);
      front = el(150, 78, 54, 40, c[2]) + el(82, 150, 42, 30, c[2]) + el(262, 140, 46, 32, c[2]) + el(196, 170, 44, 26, c[2]);
      if (season === 'spring') { [[128, 130], [226, 96], [60, 196], [300, 196], [170, 226], [244, 214], [190, 52]].forEach(function (p) { for (var i = 0; i < 5; i++) { var a = i * 1.2566; front += el(r1(p[0] + 9 * Math.cos(a)), r1(p[1] + 9 * Math.sin(a)), 7, 7, '#FFF3F7'); } front += el(p[0], p[1], 4.5, 4.5, '#F2B84B'); }); }
    } else {   // 겨울나무: 잎이 없는 굵은 가지(눈 오는 날은 가지 위에 눈)
      var br = 'M190 300C188 220 192 150 196 60M190 292C150 252 112 226 66 208M116 230C100 196 92 168 90 136M192 252C236 214 276 192 322 180M268 196C288 164 296 138 298 106M192 176C164 142 146 116 136 76M196 140C220 112 236 86 244 52';
      trunk = '<path d="M164 470C174 400 176 350 178 280H204C205 350 210 400 222 470Z" fill="#7B5B47"/>';
      crown = '<path d="' + br + '" fill="none" stroke="#7B5B47" stroke-width="16" stroke-linecap="round"/><path d="M66 208L40 172M90 136L70 106M90 136L112 104M322 180L352 150M298 106L322 78M298 106L278 74M136 76L116 44M244 52L262 22M196 60L190 22" fill="none" stroke="#7B5B47" stroke-width="8" stroke-linecap="round"/>';
      if (snow) crown += '<path d="M74 203C112 219 146 242 180 276M202 240C240 206 278 186 318 172M88 134C90 160 96 184 106 208M198 58V150" transform="translate(-3 -9)" fill="none" stroke="#FFF" stroke-width="9" stroke-linecap="round"/>';
      else front = '<path d="M40 172q-16-4-20 12q16 6 20-12M352 150q18-6 24 10q-16 8-24-10M116 44q-18-2-20 14q16 4 20-14" fill="#B9834C"/>';
    }
    return '<div class="wxs-pose" style="transform-origin:50% 100%;transform:skewX(' + -W.lean + 'deg)">' +
      '<div class="wxs-mv wxs-sway" style="' + sty + '">' + svg(w, h, trunk + crown) + '</div>' +
      (front ? '<div class="wxs-mv wxs-sway b" style="' + sty + '">' + svg(w, h, front) + '</div>' : '') + '</div>';
  }

  // ── 친구 ──
  function hatArt(season) {
    return season === 'winter' ? '<circle cx="60" cy="13" r="13" fill="#FFF"/><path d="M12 66C10 22 40 14 60 14S110 22 108 66Z" fill="#E5484D"/><path d="M42 18C36 34 34 48 34 62M78 18C84 34 86 48 86 62" stroke="#C4353B" stroke-width="5" fill="none"/><rect x="5" y="56" width="110" height="22" rx="11" fill="#FFF"/>'
      : '<ellipse cx="60" cy="64" rx="60" ry="14" fill="#E3B04B"/><path d="M26 62C24 22 42 12 60 12S96 22 94 62Z" fill="#F4CB6B"/><path d="M26 62C40 70 80 70 94 62V50C80 58 40 58 26 50Z" fill="' + (season === 'summer' ? '#3D8FE8' : '#C9502B') + '"/>';
  }
  function kid(season, wet, W) {
    var k = wet ? KID.rain : KID[season], gale = W.stage >= 3, hat = !wet && season !== 'spring', cold = season === 'winter' || season === 'autumn', s = '', skin = '#F8D3B4', hair = '#4A3429';
    s += el(130, 452, 78, 11, '#22324A', 0.18);
    // 다리
    s += '<rect x="96" y="352" width="29" height="86" rx="12" fill="' + (season === 'summer' && !wet ? skin : k.pants) + '"/><rect x="135" y="352" width="29" height="86" rx="12" fill="' + (season === 'summer' && !wet ? skin : k.pants) + '"/>';
    s += '<path d="M88 340H172V376Q172 384 164 384H138L130 366L122 384H96Q88 384 88 376Z" fill="' + k.pants + '"/>';
    if (wet) s += '<path d="M92 396H128V452H86Q82 436 92 432ZM132 396H168V432Q178 436 174 452H132Z" fill="' + k.shoe + '"/>';
    else s += '<path d="M94 430H126V452H84Q82 436 94 434ZM134 430H166V434Q178 436 176 452H134Z" fill="' + k.shoe + '"/><path d="M84 447H126V453H84ZM134 447H176V453H134Z" fill="#33415C" opacity=".35"/>';
    // 왼팔(센 바람이면 머리를 잡아요)
    s += gale ? '<path d="M92 262C54 238 52 190 78 160" fill="none" stroke="' + k.coat2 + '" stroke-width="30" stroke-linecap="round"/><circle cx="82" cy="152" r="16" fill="' + skin + '"/>'
      : '<path d="M88 262C66 286 60 306 60 330" fill="none" stroke="' + k.coat2 + '" stroke-width="30" stroke-linecap="round"/><circle cx="60" cy="342" r="15" fill="' + (season === 'winter' ? '#E5484D' : skin) + '"/>';
    // 몸
    s += '<path d="M92 232Q130 216 168 232Q182 250 184 ' + (wet || season === 'winter' ? 366 : 350) + 'Q130 ' + (wet || season === 'winter' ? 380 : 362) + ' 76 ' + (wet || season === 'winter' ? 366 : 350) + 'Q78 250 92 232Z" fill="' + k.coat + '"/><path d="M150 226Q168 230 168 232Q182 250 184 350Q170 356 156 358Q162 290 150 226Z" fill="' + k.coat2 + '"/>';
    if (season === 'summer' && !wet) s += '<path d="M79 292H181M78 318H183" stroke="#3D8FE8" stroke-width="10"/>'; else s += '<path d="M130 236V360" stroke="' + k.coat2 + '" stroke-width="4"/><circle cx="121" cy="272" r="5" fill="#FFF"/><circle cx="121" cy="302" r="5" fill="#FFF"/><circle cx="121" cy="332" r="5" fill="#FFF"/>';
    // 오른팔(바람개비·우산을 들어요)
    s += '<path d="M170 262C196 264 206 246 210 222" fill="none" stroke="' + k.coat + '" stroke-width="30" stroke-linecap="round"/><circle cx="212" cy="212" r="16" fill="' + (season === 'winter' && !wet ? '#E5484D' : skin) + '"/>';
    // 머리
    s += '<path d="M66 158C60 96 92 78 130 78S200 96 194 158C194 190 186 206 176 212H84C74 206 66 190 66 158Z" fill="' + hair + '"/>';
    s += '<circle cx="130" cy="158" r="58" fill="' + skin + '"/><circle cx="72" cy="162" r="10" fill="' + skin + '"/><circle cx="188" cy="162" r="10" fill="' + skin + '"/>';
    s += '<path d="M74 146C76 100 108 90 130 90S184 100 186 146C168 142 160 128 156 116C140 134 104 142 74 146Z" fill="' + hair + '"/>';
    s += el(92, 182, 12, 8, '#F39A8F', cold || gale ? 0.85 : 0.5) + el(168, 182, 12, 8, '#F39A8F', cold || gale ? 0.85 : 0.5);
    s += gale ? '<path d="M94 154L110 162L94 170M166 154L150 162L166 170" fill="none" stroke="#33241C" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' + el(130, 192, 9, 8, '#8E3B36')
      : el(105, 162, 7, 9, '#33241C') + el(155, 162, 7, 9, '#33241C') + '<circle cx="107.5" cy="158" r="2.6" fill="#FFF"/><circle cx="157.5" cy="158" r="2.6" fill="#FFF"/><path d="M116 186Q130 200 144 186" fill="none" stroke="#8E3B36" stroke-width="5.5" stroke-linecap="round"/>';
    if (wet) s += '<path d="M66 176C56 96 88 70 130 70S204 96 194 176C188 118 164 100 130 100S72 118 66 176Z" fill="' + k.coat + '"/><path d="M130 70C172 70 204 96 194 176C190 140 178 118 160 108Z" fill="' + k.coat2 + '"/>';
    if (hat && !gale) s += '<g transform="translate(' + (season === 'winter' ? '61 52) scale(1.15)' : '52 42) scale(1.3)') + '">' + hatArt(season) + '</g>';
    if (k.tail && cold) s += '<path d="M92 214Q130 240 168 214L172 234Q130 258 88 234Z" fill="' + k.tail[0] + '"/>';
    if (k.tail && !cold) s += '<circle cx="190" cy="126" r="9" fill="' + k.tail[0] + '"/>';
    var tail = '';
    if (k.tail) tail = cold ? at(160, 228, 0, 0, cloth(124, 26, W, [k.tail[0], k.tail[1], k.tail[0]], 62, 'k')) : at(192, 126, 0, 0, cloth(96, 16, W, [k.tail[0], k.tail[1]], 48, 'k'));
    var hold;
    if (wet) {   // 우산: 바람 쪽으로 기울여요
      hold = '<div class="wxs-mv wxs-sway" style="left:112px;top:-14px;width:240px;height:240px;transform-origin:42% 96%;--s:' + r1(1 + W.sway) + 'deg;animation-duration:' + W.swayDur + 's"><div class="wxs-pose" style="transform-origin:42% 96%;transform:rotate(' + r1(-4 - W.body * 1.6) + 'deg)">' +
        svg(240, 240, '<path d="M100 96V228q0 10-10 10t-10-10" fill="none" stroke="#5B6675" stroke-width="7" stroke-linecap="round"/><path d="M-10 104C-8 20 50 6 100 6S208 20 210 104Q192 90 174 104Q156 90 137 104Q118 90 100 104Q82 90 63 104Q44 90 26 104Q8 90-10 104Z" fill="#E5484D"/><path d="M100 6C76 24 64 60 63 104Q82 90 100 104Q118 90 137 104C136 60 124 24 100 6Z" fill="#FFF" opacity=".28"/><path d="M100 0V10" stroke="#5B6675" stroke-width="7" stroke-linecap="round"/>', '', 'overflow:visible') + '</div></div>';
    } else {     // 바람개비: 바람이 셀수록 빨리 돌아요
      var bl = '', C = [['#FF5A5F', '#D93D45'], ['#FFC531', '#E3A512'], ['#36B37E', '#24925F'], ['#3D8FE8', '#2A70C0']], i;
      for (i = 0; i < 4; i++) bl += '<g transform="rotate(' + i * 90 + ' 80 80)"><path d="M80 80V8C112 10 134 32 122 62Z" fill="' + C[i][0] + '"/><path d="M80 80L122 62C112 76 98 80 80 80Z" fill="' + C[i][1] + '"/></g>';
      hold = svg(260, 460, '<path d="M212 236L226 84" stroke="#FFF" stroke-width="9" stroke-linecap="round"/><path d="M212 236L226 84" stroke="#B9C4D0" stroke-width="3"/>', '', 'left:0;top:0;overflow:visible') +
        '<div class="wxs-mv' + (W.spin ? ' wxs-spin' : '') + '" style="left:146px;top:4px;width:160px;height:160px;' + (W.spin ? 'animation-duration:' + W.spin + 's' : '') + '">' + svg(160, 160, bl + '<circle cx="80" cy="80" r="11" fill="#FFF"/><circle cx="80" cy="80" r="5" fill="#5B6675"/>') + '</div>';
    }
    return '<div class="wxs-pose" style="transform-origin:50% 98%;transform:rotate(' + -W.body + 'deg)"><div class="wxs-mv wxs-sway" style="transform-origin:50% 98%;--s:' + r1(0.6 + W.body * 0.12) + 'deg;animation-duration:' + r1(W.swayDur * 1.3) + 's">' +
      (cold ? '' : tail) + svg(260, 460, s, '', 'left:0;top:0;overflow:visible') + (cold ? tail : '') + hold + '</div></div>';
  }

  // ── 계절 꽃·풀 ──
  function flora(season, snow) {
    var s = '', i, x, h;
    function stem(x, h, c) { return '<path d="M' + x + ' 150V' + (150 - h) + '" stroke="' + c + '" stroke-width="6" stroke-linecap="round"/>'; }
    if (season === 'spring') for (i = 0; i < 6; i++) { x = 22 + i * 40; h = 58 + (i % 3) * 14; s += stem(x, h, '#4F9C4E') + '<path d="M' + x + ' 146q-18-8-18-34q16 8 18 34" fill="#5FAE58"/><path d="M' + (x - 15) + ' ' + (150 - h - 22) + 'l8 10l7-12l7 12l8-10v18q0 14-15 14t-15-14z" fill="' + ['#F2545B', '#FFC531', '#F58CAB'][i % 3] + '"/>'; }
    else if (season === 'summer') for (i = 0; i < 4; i++) { x = 34 + i * 58; h = 86 + (i % 2) * 26; s += stem(x, h - 8, '#2F8443') + '<path d="M' + x + ' 128q26-26 34-6q-14 14-34 6M' + x + ' 116q-26-26-34-6q14 14 34 6" fill="#3E9C50"/>'; for (var j = 0; j < 12; j++) s += '<ellipse cx="' + x + '" cy="' + (150 - h - 22) + '" rx="6.5" ry="12" fill="#FFC531" transform="rotate(' + j * 30 + ' ' + x + ' ' + (150 - h) + ')"/>'; s += '<circle cx="' + x + '" cy="' + (150 - h) + '" r="15" fill="#7A4A21"/>'; }
    else if (season === 'autumn') for (i = 0; i < 6; i++) { x = 20 + i * 42; h = 66 + (i % 3) * 18; s += '<path d="M' + x + ' 150V' + (150 - h) + 'M' + x + ' 120l-12-14M' + x + ' 112l12-12" stroke="#7C9A4A" stroke-width="4" stroke-linecap="round"/>'; for (j = 0; j < 8; j++) s += '<ellipse cx="' + x + '" cy="' + (150 - h - 13) + '" rx="6.5" ry="10" fill="' + ['#F58CAB', '#FFFFFF', '#D8447A'][i % 3] + '" transform="rotate(' + j * 45 + ' ' + x + ' ' + (150 - h) + ')"/>'; s += '<circle cx="' + x + '" cy="' + (150 - h) + '" r="6" fill="#F5B82E"/>'; }
    else if (!snow) for (i = 0; i < 9; i++) { x = 14 + i * 27; h = 52 + (i % 4) * 14; s += '<path d="M' + x + ' 150Q' + (x + 2) + ' ' + (150 - h * 0.6) + ' ' + (x + 10) + ' ' + (150 - h) + '" stroke="#B49A63" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="' + (x + 11) + '" cy="' + (150 - h - 8) + '" rx="6" ry="15" fill="#D8BF8A" transform="rotate(14 ' + (x + 11) + ' ' + (150 - h - 8) + ')"/>'; }
    return s;
  }
  function snowman() { return svg(190, 230, el(95, 222, 80, 9, '#22324A', 0.14) + '<circle cx="95" cy="158" r="66" fill="#FFF"/><path d="M118 96A66 66 0 0 1 104 223A66 66 0 0 0 118 96" fill="#DCE8F2"/><circle cx="95" cy="70" r="46" fill="#FFF"/><path d="M108 26A46 46 0 0 1 102 115A46 46 0 0 0 108 26" fill="#DCE8F2"/><circle cx="80" cy="62" r="5.5" fill="#33415C"/><circle cx="108" cy="62" r="5.5" fill="#33415C"/><path d="M94 72L126 80L94 84Z" fill="#F0883E"/><path d="M78 92Q94 102 110 92" fill="none" stroke="#33415C" stroke-width="4" stroke-linecap="round"/><path d="M56 106Q95 128 136 104L138 120Q95 142 56 122Z" fill="#36B37E"/><circle cx="95" cy="156" r="5" fill="#33415C"/><circle cx="95" cy="182" r="5" fill="#33415C"/><path d="M34 140L4 112M156 138L188 112" stroke="#7B5B47" stroke-width="7" stroke-linecap="round"/>'); }

  // ── 하늘 ──
  function cloudArt(dark) { var a = dark ? '#8C9BAA' : '#FFFFFF', b = dark ? '#76869A' : '#DDE9F3'; return '<path d="M52 128A40 40 0 0 1 56 48A62 62 0 0 1 170 34A48 48 0 0 1 248 62A34 34 0 0 1 244 128Z" fill="' + b + '"/><path d="M52 114A34 34 0 0 1 58 46A62 62 0 0 1 170 30A48 48 0 0 1 246 58A30 30 0 0 1 240 114Z" fill="' + a + '"/>'; }
  function lum(hex) { var n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)); }
  function theme(sp) {
    var st = sp.state, wet = !!WET[st], snow = st === 'snow' || st === 'sleet', key = sp.night ? 'night' : st === 'thunder' ? 'thunder' : wet ? 'rain' : snow ? 'snow' : st === 'cloudy' ? 'cloudy' : sp.season;
    return { sky: SKY[key], land: snow ? LAND.snow : LAND[sp.season] || LAND.winter, wet: wet, snow: snow, dark: lum(SKY[key][0]) < 135 };
  }

  function html(sp) {
    sp = sp || {}; var season = LAND[sp.season] && sp.season !== 'snow' ? sp.season : 'winter';
    sp = { season: season, state: sp.state || 'clear', ms: sp.ms == null ? 0 : sp.ms, night: !!sp.night, dusty: !!sp.dusty, few: !!sp.few };
    var W = wind(sp.ms); if (sp.few) { W.gust = Math.min(W.gust, 1 + W.stage); W.bits = Math.min(W.bits, 2 + 2 * W.stage); }
    var T = theme(sp), L = T.land, o = '', i, p, y, d, n;
    var sun = !T.wet && !T.snow && sp.state !== 'cloudy';
    // 1) 멈춰 있는 뒤 그림(한 번만 그려요)
    o += '<div class="wxs-sky" style="background:linear-gradient(' + T.sky[0] + ',' + T.sky[1] + ')"></div>';
    if (sp.night) o += '<div class="wxs-stars" style="background-image:' + data(360, 260, [[30, 40, 2], [120, 90, 1.4], [210, 30, 2.2], [300, 120, 1.5], [70, 180, 1.6], [250, 200, 2], [160, 160, 1.2], [340, 50, 1.4]].map(function (q) { return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="' + q[2] + '" fill="#fff"/>'; }).join('')) + '"></div>';
    if (sun && sp.night) o += '<div class="wxs-sun">' + svg(220, 220, '<circle cx="110" cy="110" r="100" fill="#FFF3C4" opacity=".12"/><path d="M128 44A68 68 0 1 0 176 134A56 56 0 0 1 128 44Z" fill="#FFE9A6"/>') + '</div>';
    else if (sun) o += '<div class="wxs-sun"><div class="wxs-mv wxs-glow">' + svg(220, 220, '<defs><radialGradient id="wxsg"><stop offset=".35" stop-color="#FFE08A" stop-opacity=".85"/><stop offset="1" stop-color="#FFE08A" stop-opacity="0"/></radialGradient></defs><circle cx="110" cy="110" r="110" fill="url(#wxsg)"/>') + '</div>' + svg(220, 220, '<circle cx="110" cy="110" r="54" fill="#FFCB3D"/><circle cx="110" cy="110" r="44" fill="#FFDA66"/>') + '</div>';
    // 2) 구름
    n = sp.state === 'clear' ? 2 : sp.state === 'mostly_cloudy' || sp.state === 'dust_bad' ? 4 : 6; if (sp.few) n = Math.min(n, 2);
    for (i = 0; i < n; i++) { p = frac(0.18 + i * 0.382); d = r1(W.cloud * (0.8 + 0.5 * frac(i * 0.7))); o += '<div class="wxs-mv wxs-cloud" style="top:' + r1(12 + frac(i * 0.618) * 16) + '%;--p:' + r1(p * 100) + '%;--z:' + r1((n > 4 ? 1.3 : 0.9) + 0.5 * frac(i * 0.45)) + ';animation-duration:' + d + 's;animation-delay:-' + r1(d * p) + 's">' + svg(300, 140, cloudArt(T.wet || sp.night)) + '</div>'; }
    // 3) 산·언덕·땅
    var pine = '';
    if (season === 'winter') [[60, 178, 1], [150, 170, 0.8], [1080, 168, 0.9], [1180, 176, 1.1], [1380, 180, 1], [1490, 172, 0.75]].forEach(function (q) { pine += '<g transform="translate(' + q[0] + ' ' + q[1] + ') scale(' + q[2] + ')"><path d="M0-110L34-58H18L46-14H-46L-18-58H-34Z" fill="#4C7F73"/><path d="M0-110L34-58H18L46-14H0Z" fill="#3D6B61"/><rect x="-6" y="-14" width="12" height="16" fill="#7B5B47"/>' + (T.snow ? '<path d="M0-112L22-78Q0-68-22-78ZM-18-58H18L30-38Q0-26-30-38Z" fill="#FFF"/>' : '') + '</g>'; });
    o += '<div class="wxs-hill">' + svg(1600, 220, '<path d="M0 130C140 40 260 20 400 96C520 160 640 60 800 40S1080 150 1220 96S1480 20 1600 90V220H0Z" fill="' + L[0] + '"/><path d="M0 168C200 110 420 130 640 168S1080 190 1280 142S1520 130 1600 150V220H0Z" fill="' + L[1] + '"/>' + pine, '', 'width:100%;height:100%').replace('<svg ', '<svg preserveAspectRatio="none" ') + '</div>';
    o += '<div class="wxs-land" style="background:linear-gradient(' + L[2] + ',' + L[3] + ' 420px)"></div>';
    // 4) 무대 위: 나무 · 깃발 · 친구 · 꽃
    var play = at(-6, -26, 380, 470, tree(season, T.snow, W)) + (T.snow ? at(610, 268, 190, 230, snowman()) : at(560, 356, 250, 150, '<div class="wxs-pose" style="transform-origin:50% 100%;transform:skewX(' + r1(-W.lean * 1.5) + 'deg)"><div class="wxs-mv wxs-sway b" style="transform-origin:50% 100%;--s:' + r1(W.sway * 1.6) + 'deg;animation-duration:' + r1(W.swayDur * 0.8) + 's">' + svg(250, 150, flora(season, T.snow)) + '</div></div>')) +
      at(742, 20, 30, 470, svg(30, 470, el(14, 462, 26, 6, '#22324A', 0.16) + '<rect x="10" y="10" width="9" height="454" rx="4.5" fill="#F4F6F8"/><rect x="15" y="10" width="4" height="454" rx="2" fill="#C3CCD6"/><circle cx="14" cy="10" r="10" fill="#F5B82E"/>', '', 'overflow:visible')) +
      at(760, 76, 0, 0, cloth(146, 86, W, ['#FF7F3F', '#FF7F3F', '#FF7F3F', '#FFE7C7'], 98, 'f')) +
      at(352, 84, 260, 460, kid(season, T.wet, W));
    o += '<div class="wxs-play">' + play + '</div>';
    // 5) 앞에서 날리는 것
    if (T.wet) {
      var drops = ''; for (i = 0; i < 9; i++) drops += '<path d="M' + r1(12 + frac(i * 0.618) * 216) + ' ' + r1(8 + frac(i * 0.382 + 0.1) * 190) + 'v34" stroke="#EAF4FF" stroke-width="5" stroke-linecap="round"/>';
      o += '<div class="wxs-fall" style="transform:rotate(' + r1(-W.slant * 0.8) + 'deg)"><i class="wxs-mv wxs-rain" style="background-image:' + data(240, 240, drops) + '"></i><i class="wxs-mv wxs-rain b" style="background-image:' + data(240, 240, drops) + '"></i></div>';
      for (i = 0; i < 4; i++) o += '<i class="wxs-mv wxs-ring" style="left:' + (34 + i * 17) + '%;margin-top:' + (70 + (i % 2) * 46) + 'px;animation-delay:-' + r1(i * 0.45) + 's"></i>';
      if (sp.state === 'thunder') o += '<div class="wxs-mv wxs-bolt">' + svg(120, 220, '<path d="M70 0L12 118H52L34 220L112 84H68L96 0Z" fill="#FFD94A"/><path d="M70 0L12 118H52L34 220L60 104H30Z" fill="#FFF0A8"/>') + '</div>';
    } else if (T.snow) {
      for (n = sp.few ? 1 : 0; n < 3; n++) { var fl = ''; for (i = 0; i < 8 - n; i++) fl += '<circle cx="' + r1(14 + frac(i * 0.618 + n * 0.3) * 212) + '" cy="' + r1(14 + frac(i * 0.382 + n * 0.2) * 212) + '" r="' + [4, 6.5, 9.5][n] + '" fill="#FFF"/>'; o += '<div class="wxs-fall"><i class="wxs-mv wxs-snow" style="background-image:' + data(240, 240, fl) + ';--x:' + 240 * W.stage + 'px;animation-duration:' + r1((11 - n * 2.6) / (1 + W.stage * 0.45)) + 's"></i></div>'; }
    }
    if (!T.wet && !T.snow) {
      var B = BIT[season], flying = W.stage > 0; n = season === 'winter' ? Math.max(0, W.bits - 4) : W.bits;
      if (season === 'summer' && !flying) n = 0; if (season === 'winter' && !flying) n = 0;
      for (i = 0; i < n; i++) {
        p = frac(0.3 + i * 0.618); d = r1((flying ? W.bitDur : 9) * (0.85 + 0.4 * frac(i * 0.43))); y = r1(flying ? 12 + frac(i * 0.7071) * 60 : 20 + frac(i * 0.7) * 20);
        o += '<div class="wxs-mv ' + (flying ? 'wxs-fly' : 'wxs-drop') + '" style="top:' + y + '%;--p:' + r1(p * 100) + '%;--h:' + r1(20 + 34 * frac(i * 0.9)) + 'px;animation-duration:' + d + 's;animation-delay:-' + r1(d * p) + 's">' +
          svg(44, 34, (season === 'spring' ? '<path d="M4 18C10 2 32 2 40 16C32 32 12 32 4 18Z" fill="' + B[i % B.length] + '"/>' : '<path d="M2 26C6 6 24 0 42 6C40 24 24 34 2 26Z" fill="' + B[i % B.length] + '"/><path d="M2 26Q20 20 34 11" stroke="#FFF" stroke-opacity=".55" stroke-width="2.5" fill="none"/>')) + '</div>';
      }
    }
    if (W.stage >= 3 && !T.wet && season !== 'spring') o += '<div class="wxs-mv wxs-fly hat" style="top:20%;--p:62%;--h:60px;animation-duration:' + r1(W.bitDur * 1.7) + 's">' + svg(120, 84, hatArt(season)) + '</div>';
    // 6) 바람 줄: 흰 줄 아래에 푸른 줄을 깔아 밝은 하늘에서도 또렷해요
    var G = ['M10 62H250a28 28 0 1 0-28-28', 'M10 40H300a26 26 0 1 1-26 26', 'M10 50C70 22 120 78 180 50S290 22 340 50'];
    for (i = 0; i < W.gust; i++) {
      p = frac(0.25 + i * 0.382); d = r1(W.gustDur * (0.85 + 0.35 * frac(i * 0.6)));
      o += '<div class="wxs-mv wxs-gust" style="top:' + r1(9 + frac(i * 0.618 + 0.35) * 62) + '%;--p:' + r1(28 + p * 60) + '%;animation-duration:' + d + 's;animation-delay:-' + r1(d * p) + 's">' + svg(360, 110, '<g fill="none" stroke-linecap="round" transform="translate(0 8)"><path d="' + G[i % 3] + '" stroke="' + (T.dark ? '#24486E' : '#3F8FCB') + '" stroke-opacity=".6" stroke-width="' + (W.gustW + 7) + '"/><path d="' + G[i % 3] + '" stroke="#FFF" stroke-width="' + W.gustW + '"/></g>') + '</div>';
    }
    if (sp.night) o += '<div class="wxs-tint" style="background:rgba(12,26,62,.3)"></div>'; else if (sp.dusty) o += '<div class="wxs-tint" style="background:rgba(206,170,96,.32)"></div>';
    return '<div class="wxs' + (T.dark ? ' dark' : '') + '" data-stage="' + W.stage + '" data-season="' + season + '" aria-hidden="true">' + o + '</div>';
  }

  // ── 자리: 글자 칸(.wxg-view)이 비워 둔 곳에 그림 무대를 맞춰요 ──
  var cur = null;
  function place(e, x, y, w, h, full) {   // 그림 무대를 칸 (x, y, w, h) 아래쪽 가운데에 꽉 차게
    var z = Math.min(w / PW, h / PH), px = x + (w - PW * z) / 2, py = y + h - PH * z, s = e.style;
    s.setProperty('--x', r1(px) + 'px'); s.setProperty('--y', r1(py) + 'px'); s.setProperty('--k', z.toFixed(3)); s.setProperty('--hz', r1(py + HZ * z) + 'px'); s.setProperty('--w', full + 'px');
  }
  /** 창이 아닌 작은 칸(바람 공부의 큰 그림)에 같은 장면을 그려요. 칸은 크기가 정해져 있어야 해요. */
  function card(host, spec) {
    host.innerHTML = html(spec); var e = host.firstChild; e.classList.add('wxs-card');
    function fit() { var w = host.clientWidth, h = host.clientHeight; if (w && h) { var q = clamp(w / 1000, 0.3, 1.6); e.style.zoom = q.toFixed(3); w /= q; h /= q; e.style.height = r1(h) + 'px'; place(e, 0, 0, w, h, w); } }   // 작은 칸에서는 나뭇잎·바람 줄도 같이 작게
    fit(); if (root.ResizeObserver) { if (host.__wxsRo) host.__wxsRo.disconnect(); host.__wxsRo = new ResizeObserver(fit); host.__wxsRo.observe(host); }
    return e;
  }
  function layout() {
    if (!cur || !cur.box.isConnected || !cur.el.isConnected) return;
    var v = cur.box.querySelector('.wxg-view'), b = cur.box.getBoundingClientRect(); if (!b.width) return;
    var k = cur.box.offsetWidth / b.width, s = cur.el.style, r = v && v.getBoundingClientRect();
    if (!r || !r.width) return;   // 다른 탭을 보는 동안은 마지막 자리 그대로
    var bw = cur.box.clientLeft, x = (r.left - b.left) * k - bw, y = (r.top - b.top) * k - bw + cur.box.scrollTop, w = r.width * k, h = r.height * k;
    place(cur.el, x, y, w, h, cur.box.clientWidth);
    var last = cur.box.lastElementChild.getBoundingClientRect();   // 내용이 창보다 길면(작은 폰) 그 끝까지
    s.height = r1(Math.max(cur.box.clientHeight, (last.bottom - b.top) * k - bw + cur.box.scrollTop + 12)) + 'px';
  }
  function mount(box, spec) {
    if (!box) return null;
    var old = box.querySelector(':scope > .wxs'); if (old) old.parentNode.removeChild(old);
    var t = root.document.createElement('div'); t.innerHTML = html(spec); var e = t.firstChild;
    box.insertBefore(e, box.firstChild); box.classList.toggle('wxs-dark', e.classList.contains('dark'));
    if (cur && cur.ro) cur.ro.disconnect();
    cur = { box: box, el: e, ro: null }; layout();
    if (root.ResizeObserver) { var q = 0; cur.ro = new ResizeObserver(function () { if (!q) q = root.requestAnimationFrame(function () { q = 0; layout(); }); }); cur.ro.observe(box); var v = box.querySelector('.wxg-view'); if (v) cur.ro.observe(v); }
    return e;
  }
  root.JMWxScene = { html: html, mount: mount, card: card, layout: layout, wind: wind, theme: theme };
})(typeof window !== 'undefined' ? window : globalThis);
