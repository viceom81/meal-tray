/*
 * wind-art.js — 「바람 공부」 그림(인라인 SVG 글자열) · 의존 없음, 필터·이미지 없음(색 면·선·부드러운 하늘/땅 그라데이션만)
 * ------------------------------------------------------------
 *   JMWindArt.art({ kind, stage, ms }, { anim:true|false, label }) → '<svg …>'
 *   kind: scene(먼 산·마을·나무·빨래·깃발·잔디·구름·날리는 것 한 장면) flag tree laundry umbrella · chip(단계 비교 단추의 작은 풍경)
 *         lines(바람 줄 표시) · gauge(풍속 막대, ms) · cups(풍속계) · 물건: hat paper balloon rock bench house treeunder umbopen play
 *   stage 0 바람 없어요 · 1 살랑살랑 · 2 씽씽 · 3 휙휙 위험 (단계 경계는 wind-logic.js 한 곳)
 *   ms    풍속(m/s, 0~20 연속값). 없으면 단계의 대표 풍속(0·2·6·11). 그림의 모든 크기·각도·빠르기는 ms 하나에서 부드럽게 이어져요 → JMWindArt.params(ms)
 *
 * 움직임: anim:true 이면 <svg class="wa-anim"> — 흔들림은 CSS animation(css/wind-activity.css 의 키프레임), 깃발 천은 SMIL(path d 여러 조각).
 *   그림의 「서 있는 모양」(나무 기울기·깃발 각도·빨래 각도·잔디 눕기·날리는 것 위치)은 속성으로 풍속마다 따로 그려 두어서,
 *   움직임을 꺼도(prefers-reduced-motion · ?fx=lite · html.mg-zoom · 인쇄) 풍속이 한눈에 보여요(anim:false 는 깃발 SMIL·애니메이션 없이 같은 모양).
 *   흔들리는 안쪽 요소(.wa-sw)와 서 있는 모양(바깥 속성 transform)은 서로 덮어쓰지 않아요.
 * 글을 못 읽어도 알 수 있게: 같은 단계는 색뿐 아니라 모양(깃발 각도·나무 기울기·빨래·바람 줄·날리는 물건)도 달라요.
 * 한 장면의 요소(태그) 수는 200개 이하(시험이 확인해요).
 */
(function (root) {
  'use strict';
  var COL = ['#6F8499', '#2E9E57', '#D9701F', '#D6343A'];
  var REP = [0, 2, 6, 11];
  var VB = { scene: '0 0 400 250', flag: '0 0 110 150', tree: '-14 0 148 150', laundry: '-4 -4 206 130', umbrella: '-16 -12 164 156', lines: '0 0 100 60', gauge: '0 0 360 112', cups: '0 0 100 100', chip: '0 0 120 72', mini: '0 0 120 90',
    hat: '0 0 100 100', paper: '0 0 100 100', balloon: '0 0 100 100', rock: '0 0 100 100', bench: '0 0 100 100', house: '0 0 100 100', treeunder: '0 0 100 100', umbopen: '0 0 120 130', play: '0 0 100 100' };
  var NAME = { scene: '바람 그림', flag: '깃발', tree: '나무', laundry: '빨래', umbrella: '우산', lines: '바람', gauge: '풍속 막대', cups: '풍속계', chip: '바람 풍경', mini: '바람 풍경', hat: '모자', paper: '종이', balloon: '풍선', rock: '돌',
    bench: '긴 의자', house: '집', treeunder: '나무 밑', umbopen: '우산', play: '밖에서 놀기' };
  var WORD = ['바람 없어요', '살랑살랑', '씽씽', '휙휙 위험'];
  var UID = 0;
  function st(s) { s = Math.round(+s); return s >= 0 && s <= 3 ? s : 1; }
  function n1(v) { return Math.round(v * 10) / 10; }
  var f = n1;
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function frac(v) { return v - Math.floor(v); }
  function sm(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function hx(n) { n = Math.round(clamp(n, 0, 255)); return (n < 16 ? '0' : '') + n.toString(16); }
  function mix(a, b, t) {
    var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), r = [16, 8, 0].map(function (sh) { var x = (A >> sh) & 255, y = (B >> sh) & 255; return hx(x + (y - x) * t); });
    return '#' + r.join('');
  }

  // ───────── 풍속 한 값 → 그림의 모든 값 (전부 풍속에 대해 매끄럽게 이어지고 한 방향으로만 변해요) ─────────
  function params(ms) {
    ms = clamp(+ms || 0, 0, 20);
    var t = Math.tanh;
    return {
      ms: ms,
      sky: sm(ms / 13),                                    // 0 맑음 → 1 어두운 회청색
      sunOp: 1 - clamp(ms / 9, 0, 1),                       // 해가 흐려짐
      lean: 17 * t(ms / 11),                                // 나무 몸통이 기우는 각도(°)
      treeAmp: 5 * t(ms / 7),                               // 나뭇잎이 흔들리는 폭(°)
      treeDur: 4.2 / (1 + ms * 0.28),                       // 흔들리는 한 번(초)
      grassLean: 24 * t(ms / 9),                            // 잔디가 눕는 각도
      grassAmp: 6 * t(ms / 6),
      grassDur: 3.2 / (1 + ms * 0.3),
      flagAng: 90 * Math.exp(-ms / 5),                      // 깃발: 90 아래로 처짐 → 0 곧게 뻗음
      flagAmp: 0.8 + 6.2 * t(ms / 9),                       // 천 물결 높이
      flagLam: 34 - 14 * t(ms / 8),                         // 천 물결 길이(바람 셀수록 촘촘)
      flagNotch: 12 * clamp((ms - 3) / 8, 0, 1),            // 센 바람에 깃발 끝이 갈라져 보임
      flagDur: 4 / (1 + ms * 0.35),
      clothAng: 68 * t(ms / 9),                             // 빨래가 날리는 각도
      clothAmp: 14 * t(ms / 8),
      clothDur: 3.4 / (1 + ms * 0.32),
      lineSag: 12 - 6 * t(ms / 8),                          // 빨랫줄이 팽팽해짐
      cloudSpeed: 1.2 + 3 * ms,                             // 구름 이동(그림 칸/초)
      nLeaf: Math.round(10 * clamp((ms - 0.8) / 12, 0, 1)), // 떠다니는 나뭇잎 수
      nDust: Math.round(6 * clamp((ms - 3) / 10, 0, 1)),
      nStreak: Math.round(8 * clamp((ms - 0.5) / 13, 0, 1)),
      leafDur: 460 / (20 + 14 * ms),                        // 한 번 가로지르는 초
      streakDur: 460 / (60 + 30 * ms),
      lift: clamp((ms - 4) / 8, 0, 1)                       // 모자가 떠오르는 정도
    };
  }
  function msOf(spec, s) { var m = spec && spec.ms; if (m == null || m === '' || !isFinite(+m)) return REP[s]; return clamp(+m, 0, 20); }
  function swayStyle(sa, sd, k, delay, ox, oy, extra) {
    return 'transform-origin:' + f(ox) + 'px ' + f(oy) + 'px;--sa:' + f(sa) + 'deg;--sd:' + f(sd) + 's;--k:' + k + ';animation-delay:-' + f(delay) + 's' + (extra || '');
  }

  // ───────── 깃발(천 = 여러 조각 path, SMIL 로 물결이 흘러요) ─────────
  function clothPaths(P, anim) {
    var L = 64, H = 34, c = { A: P.flagAmp, lam: P.flagLam, L: L }, nd = P.flagNotch, KF = 8, i, k;
    function wave(x, phi) { return c.A * Math.pow(x / L, 0.85) * Math.sin(6.2832 * x / c.lam - phi); }
    function strip(xa, xb, ya, yb, phi, notch, n) {
      var top = [], bot = [], j, x, w;
      for (j = 0; j <= n; j++) { x = xa + (xb - xa) * j / n; w = wave(x, phi); top.push(f(x) + ' ' + f(w + ya)); bot.push(f(x) + ' ' + f(w + yb)); }
      return 'M' + top.join(' L') + (notch ? ' L' + f(xb - notch) + ' ' + f(wave(xb, phi) + (ya + yb) / 2) : '') + ' L' + bot.reverse().join(' L') + 'Z';
    }
    var defs = [
      { cls: 'm', fill: '#D4504B', extra: ' stroke="#A83B38" stroke-width="1" stroke-linejoin="round"', fn: function (p) { return strip(0, L, -H / 2, H / 2, p, nd, 11); } },
      { cls: 'b', fill: '#F6EEDF', extra: '', fn: function (p) { return strip(0, L - nd * 0.9, -H * 0.15, H * 0.15, p, 0, 10); } },
      { cls: 's1', fill: '#6E1D22', extra: ' opacity=".14"', fn: function (p) { return strip(L * 0.16, L * 0.3, -H / 2, H / 2, p, 0, 3); } },
      { cls: 's2', fill: '#6E1D22', extra: ' opacity=".14"', fn: function (p) { return strip(L * 0.56, L * 0.7, -H / 2, H / 2, p, 0, 3); } },
      { cls: 'h', fill: '#FFFFFF', extra: ' opacity=".12"', fn: function (p) { return strip(L * 0.3, L * 0.42, -H / 2, H / 2, p, 0, 3); } }
    ], phi0 = 1.05, out = '';
    defs.forEach(function (d) {
      var base = d.fn(phi0), anm = '';
      if (anim && P.ms > 0.3) {
        var vals = []; for (k = 0; k <= KF; k++) vals.push(d.fn(phi0 + 6.2832 * k / KF));
        anm = '<animate attributeName="d" dur="' + f(P.flagDur) + 's" repeatCount="indefinite" values="' + vals.join(';') + '"/>';
      }
      out += '<path d="' + base + '" fill="' + d.fill + '"' + d.extra + '>' + anm + '</path>';
    });
    return out;
  }
  function flagIn(s, ms, o) {
    var P = params(ms), H = 34;
    return '<ellipse cx="22" cy="144" rx="' + f(20 + P.flagAng * 0.1) + '" ry="4.5" fill="#35552F" opacity=".22"/>' +
      '<rect x="19" y="10" width="5" height="134" rx="2.5" fill="#8E7D68"/><path d="M21 12 V142" stroke="#fff" stroke-width="1.2" opacity=".35"/><circle cx="21.5" cy="9" r="5" fill="#E4B64B"/><circle cx="20" cy="7.5" r="1.8" fill="#fff" opacity=".6"/>' +
      '<g transform="translate(24 ' + f(16 + H / 2) + ') rotate(' + f(P.flagAng) + ')">' + clothPaths(P, o.anim) + '</g>';
  }

  // ───────── 나무(몸통·가지·잎 3겹: 층마다 흔들림 시간차) ─────────
  function treeIn(s, ms, o) {
    var P = params(ms), sky = P.sky, a = o.anim && P.treeAmp > 0.05, L1 = P.lean * 0.5, L2 = P.lean * 0.55, d = P.treeDur;
    var cBack = mix('#3E7C50', '#34604A', sky), cMid = mix('#5C9B5E', '#476F52', sky), cFront = mix('#80BB6C', '#5F8A60', sky), cHi = mix('#B9DC9B', '#8FB394', sky);
    function lay(k, ph, inner) { return '<g' + (a ? ' class="wa-sw" style="' + swayStyle(P.treeAmp, d, k, ph * d, 60, 92) + '"' : '') + '>' + inner + '</g>'; }
    function el(x, y, rx, ry, c, op) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + c + '"' + (op ? ' opacity="' + op + '"' : '') + '/>'; }
    return el(f(62 + P.lean * 0.9), 146, f(34 + P.lean * 0.7), 6, '#2F5B35', 0.22) +
      '<g transform="rotate(' + f(L1) + ' 60 146)"><g' + (a ? ' class="wa-sw" style="' + swayStyle(P.treeAmp, d, 0.28, 0, 60, 146) + '"' : '') + '>' +
      '<path d="M51 146 C54 122 55 102 56 84 L65 84 C66 102 67 124 71 146Z" fill="#7C5E44"/><path d="M60 146 C62 124 63 102 65 84 L61 84 C61 104 60 124 57 146Z" fill="#5E4531" opacity=".55"/>' +
      '<path d="M58 104 C47 96 39 88 31 74 M62 98 C73 90 82 82 90 68 M60 88 L60 62" fill="none" stroke="#6B4F38" stroke-width="5" stroke-linecap="round"/>' +
      '<g transform="rotate(' + f(L2) + ' 60 92)">' +
      lay(0.6, 0.35, el(36, 64, 30, 24, cBack) + el(84, 64, 30, 24, cBack) + el(60, 42, 32, 26, cBack) + el(60, 76, 42, 20, cBack) + el(60, 88, 34, 8, '#26503A', 0.35)) +
      lay(1, 0.15, el(40, 68, 26, 20, cMid) + el(82, 66, 26, 20, cMid) + el(60, 46, 30, 24, cMid) + el(60, 76, 34, 15, cMid)) +
      lay(1.5, 0, el(48, 52, 22, 18, cFront) + el(74, 46, 22, 18, cFront) + el(62, 30, 20, 16, cFront) + el(52, 27, 9, 5, cHi, 0.55) + el(40, 50, 8, 4, cHi, 0.5) + el(76, 38, 8, 4, cHi, 0.5)) +
      '</g></g></g>';
  }

  // ───────── 빨래(줄·옷 3벌: 비스듬히 날리고 흔들려요) ─────────
  function laundryIn(s, ms, o) {
    var P = params(ms), a = o.anim && P.clothAmp > 0.2, sag = P.lineSag, dark = P.sky;
    function ly(x) { var t = (x - 8) / 154; return 18 + 4 * sag * t * (1 - t); }
    var G = [
      { x: 40, k: 1, ph: 0, body: mix('#78AFD3', '#6A8CA6', dark), shade: '#2D5A7A', path: 'M-13 0 H13 L13 9 L21 16 L14 21 L13 20 V44 H-13 V20 L-14 21 L-21 16 L-13 9Z', extra: '<path d="M-6 0 Q0 7 6 0Z" fill="#2D5A7A" opacity=".35"/>', shadeD: 'M4 0 H13 L13 9 L21 16 L14 21 L13 20 V44 H4Z' },
      { x: 86, k: 0.85, ph: 0.4, body: mix('#F4EFE4', '#CFD0CE', dark), shade: '#8A8372', path: 'M-16 0 H16 V40 H-16Z', extra: '<path d="M-16 28 H16 M-16 33 H16" stroke="#5A94BF" stroke-width="2.4" opacity=".85"/>', shadeD: 'M5 0 H16 V40 H5Z' },
      { x: 130, k: 1.15, ph: 0.75, body: mix('#E9A3B5', '#B88C98', dark), shade: '#8E3F56', path: 'M-8 0 H8 L9 10 L19 42 H-19 L-9 10Z', extra: '<path d="M-9 10 H9" stroke="#8E3F56" stroke-width="2" opacity=".5"/>', shadeD: 'M3 0 H8 L9 10 L19 42 H5Z' }
    ], out = '';
    out += '<ellipse cx="9" cy="118" rx="9" ry="3" fill="#35552F" opacity=".22"/><ellipse cx="161" cy="118" rx="9" ry="3" fill="#35552F" opacity=".22"/>' +
      '<rect x="5.5" y="10" width="5" height="108" rx="2.5" fill="#8E7D68"/><rect x="159.5" y="10" width="5" height="108" rx="2.5" fill="#8E7D68"/>' +
      '<path d="M8 18 Q85 ' + f(18 + 2 * sag) + ' 162 18" fill="none" stroke="#6E7378" stroke-width="2" stroke-linecap="round"/>';
    G.forEach(function (g) {
      var y = ly(g.x), ang = P.clothAng * (0.85 + 0.15 * g.k);
      out += '<g transform="translate(' + g.x + ' ' + f(y) + ') rotate(' + f(-ang) + ')"><g' + (a ? ' class="wa-sw" style="' + swayStyle(P.clothAmp, P.clothDur * (0.9 + 0.2 * g.k), g.k, g.ph * P.clothDur, 0, 0) + '"' : '') + '>' +
        '<path d="' + g.path + '" fill="' + g.body + '" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/><path d="' + g.shadeD + '" fill="' + g.shade + '" opacity=".14"/>' + g.extra +
        '<path d="M-12 -3 h5 v9 h-5z M7 -3 h5 v9 h-5z" fill="#E6CFA0" stroke="#B89A5E" stroke-width=".8"/></g></g>';
    });
    return out;
  }

  // ───────── 우산 ─────────
  var UMB_PANEL = 'M60 4 Q41 18 33 58 Q47 49 60 58Z M60 4 Q79 18 87 58 Q73 49 60 58Z';
  function umbrellaIn(s, ms) {
    var P = params(ms);
    if (s >= 3) {   // 뒤집힌 우산
      return '<g transform="rotate(22 60 100)"><path d="M8 40 Q60 116 112 40 Q96 50 84 40 Q72 50 60 40 Q48 50 36 40 Q24 50 8 40Z" fill="#D4504B" stroke="#A83B38" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M60 40 Q42 78 36 42 Q48 50 60 40Z M60 40 Q78 78 84 42 Q72 50 60 40Z" fill="#6E1D22" opacity=".16"/><path d="M18 46 Q34 84 54 92" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".3"/>' +
        '<path d="M8 40 l-9 -12 M112 40 l9 -12 M60 40 v-14" stroke="#6E7378" stroke-width="3.5" stroke-linecap="round"/><path d="M60 78 V112 q0 14 -14 14" fill="none" stroke="#6E7378" stroke-width="5" stroke-linecap="round"/></g>';
    }
    var tilt = 22 * Math.tanh(P.ms / 9);
    return '<g transform="rotate(' + f(tilt) + ' 60 100)"><path d="M6 58 Q60 -14 114 58 Q99 48 87 58 Q73 48 60 58 Q47 48 33 58 Q21 48 6 58Z" fill="#D4504B" stroke="#A83B38" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="' + UMB_PANEL + '" fill="#6E1D22" opacity=".16"/><path d="M20 46 Q30 18 54 9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"/><circle cx="60" cy="4" r="3.5" fill="#6E7378"/>' +
      '<path d="M60 58 V106 q0 14 -14 14" fill="none" stroke="#6E7378" stroke-width="5" stroke-linecap="round"/></g>';
  }

  // ───────── 바람 줄 표시(글자 줄 옆 작은 그림) ─────────
  function wavy(y, len, w) { return 'M10 ' + y + ' q ' + len / 4 + ' -9 ' + len / 2 + ' 0 t ' + len / 2 + ' 0'; }
  function linesIn(s) {
    var c = COL[s];
    if (s === 0) return '<circle cx="28" cy="30" r="5" fill="' + c + '"/><circle cx="50" cy="30" r="5" fill="' + c + '"/><circle cx="72" cy="30" r="5" fill="' + c + '"/>';
    var rows = s === 1 ? [[24, 52, 5], [40, 40, 5]] : s === 2 ? [[14, 78, 6], [30, 84, 6], [46, 70, 6]] : [[8, 84, 7], [21, 90, 7], [34, 84, 7], [47, 90, 7]];
    return rows.map(function (r) { return '<path d="' + wavy(r[0], r[1]) + '" fill="none" stroke="' + c + '" stroke-width="' + r[2] + '" stroke-linecap="round" stroke-linejoin="round"/>'; }).join('');
  }
  // ───────── 한 장면 ─────────
  function ell(x, y, rx, ry, c, op) { return '<ellipse cx="' + f(x) + '" cy="' + f(y) + '" rx="' + f(rx) + '" ry="' + f(ry) + '" fill="' + c + '"' + (op ? ' opacity="' + op + '"' : '') + '/>'; }
  function cloud(P, x0, y, sc, p, mult, anim) {
    var top = mix('#FFFFFF', '#C6CFD9', P.sky), shade = mix('#DCE8F0', '#8A97A7', P.sky), dur = (520 / P.cloudSpeed) * mult, x = anim ? x0 : x0 + 520 * p;
    return '<g' + (anim ? ' class="wa-cd" style="animation-duration:' + f(dur) + 's;animation-delay:-' + f(dur * p) + 's"' : '') + '>' +
      ell(x, y + 7 * sc, 40 * sc, 9 * sc, shade) + ell(x, y, 36 * sc, 12 * sc, top) + ell(x - 14 * sc, y - 9 * sc, 18 * sc, 13 * sc, top) + ell(x + 10 * sc, y - 13 * sc, 22 * sc, 16 * sc, top) + '</g>';
  }
  function tuft(x, y, h, dx, c) {
    var d = '', j, bx, bh, tx;
    [-4, 0, 4].forEach(function (off, i) {
      bh = h * (i === 1 ? 1 : 0.72); tx = x + off * 1.4 + dx * (bh / h);
      d += 'M' + f(x + off - 1.8) + ' ' + f(y) + ' Q' + f(x + off + dx * 0.3) + ' ' + f(y - bh * 0.6) + ' ' + f(tx) + ' ' + f(y - bh) + ' Q' + f(x + off + dx * 0.6 + 1.2) + ' ' + f(y - bh * 0.5) + ' ' + f(x + off + 1.8) + ' ' + f(y) + 'Z';
    });
    return d;
  }
  var TUFTS = [[16, 232], [46, 214], [96, 238], [132, 208], [170, 230], [214, 242], [246, 214], [282, 234], [316, 226], [352, 240], [384, 218], [70, 196], [196, 200], [300, 198], [4, 200], [150, 190]];
  function particles(P, anim) {
    var out = '', i, p, y, len, dur, x0, sty, rot, c, sz, LC = ['#D9A441', '#C9772E', '#9DB556', '#B5642B'];
    for (i = 0; i < P.nStreak; i++) {
      p = frac(0.13 + i * 0.618); y = 36 + frac(i * 0.382 + 0.1) * 126; len = 34 + frac(i * 0.77) * 30 + P.ms * 1.4; dur = P.streakDur * (0.85 + 0.3 * frac(i * 0.51)); x0 = anim ? -70 : -70 + 520 * p;
      out += '<path' + (anim ? ' class="wa-st" style="animation-duration:' + f(dur) + 's;animation-delay:-' + f(p * dur) + 's"' : '') + ' d="M' + f(x0) + ' ' + f(y) + ' q' + f(len / 4) + ' -4 ' + f(len / 2) + ' 0 t' + f(len / 2) + ' 0" fill="none" stroke="#fff" stroke-width="' + f(1.8 + P.ms * 0.12) + '" stroke-linecap="round" opacity=".5"/>';
    }
    for (i = 0; i < P.nLeaf; i++) {
      p = frac(0.37 + i * 0.618); y = 62 + frac(i * 0.7071 + 0.2) * 130; dur = P.leafDur * (0.9 + 0.25 * frac(i * 0.43)); x0 = anim ? -30 : -30 + 460 * p; rot = (i * 67) % 360; sz = 4.5 + frac(i * 0.31) * 3; c = LC[i % 4];
      var ca = Math.cos(rot * Math.PI / 180), sa = Math.sin(rot * Math.PI / 180), q = function (px, py) { return f(x0 + px * ca - py * sa) + ' ' + f(y + px * sa + py * ca); };
      out += '<path' + (anim ? ' class="wa-fl" style="--ly:' + f(10 + 8 * frac(i * 0.9)) + 'px;animation-duration:' + f(dur) + 's;animation-delay:-' + f(p * dur) + 's"' : '') + ' d="M' + q(0, 0) + ' Q' + q(sz * 0.55, -sz * 0.85) + ' ' + q(sz * 1.6, -sz * 0.1) + ' Q' + q(sz * 0.6, sz * 0.7) + ' ' + q(0, 0) + 'Z" fill="' + c + '"/>';
    }
    for (i = 0; i < P.nDust; i++) {
      p = frac(0.21 + i * 0.618); y = 120 + frac(i * 0.57 + 0.3) * 100; dur = P.leafDur * (0.7 + 0.2 * frac(i * 0.7)); x0 = anim ? -20 : -20 + 440 * p;
      out += '<circle' + (anim ? ' class="wa-dt" style="--ly:' + f(6 + 6 * frac(i * 0.4)) + 'px;animation-duration:' + f(dur) + 's;animation-delay:-' + f(p * dur) + 's"' : '') + ' cx="' + f(x0) + '" cy="' + f(y) + '" r="' + f(1.2 + frac(i * 0.8)) + '" fill="#F2E9D2" opacity=".75"/>';
    }
    return out;
  }
  function prop(inner, x0w, y0, p, dur, py, anim, sc) {
    return '<g' + (anim ? ' class="wa-pr" style="--py:' + f(py) + 'px;animation-duration:' + f(dur) + 's;animation-delay:-' + f(p * dur) + 's"' : '') + '><g transform="translate(' + f(anim ? x0w : x0w + 520 * p) + ' ' + f(y0) + ') scale(' + sc + ')">' + inner + '</g></g>';
  }
  var HAT = '<ellipse cx="50" cy="68" rx="42" ry="11" fill="#D9A23A"/><path d="M26 68 Q26 24 50 24 Q74 24 74 68Z" fill="#F0BE50"/><path d="M30 46 Q38 30 52 28" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".35"/><rect x="27" y="54" width="46" height="9" fill="#D4504B"/>';
  var BAG = '<path d="M30 16 Q38 4 46 16 M54 16 Q62 4 70 16" fill="none" stroke="#C9D3DB" stroke-width="3"/><path d="M26 18 Q14 40 20 70 Q50 86 80 70 Q86 40 74 18 Q50 26 26 18Z" fill="#fff" fill-opacity=".85" stroke="#B8C4CE" stroke-width="3" stroke-linejoin="round"/><path d="M34 30 Q30 50 36 66" fill="none" stroke="#DCE5EC" stroke-width="3" stroke-linecap="round"/>';
  function props(P, s, ms, anim) {
    if (s < 2) return '';
    var y0 = 196 - 80 * P.lift, out = prop(HAT, -50, y0, 0.38, 460 / (30 + 16 * P.ms), 8 + 22 * P.lift, anim, 0.34);
    if (s >= 3) {
      out += prop('<g transform="scale(0.8)">' + umbrellaIn(3, ms) + '</g>', -70, 36, 0.55, 460 / (26 + 13 * P.ms), 22, anim, 0.78);
      out += prop(BAG, -50, 40, 0.76, 460 / (36 + 20 * P.ms), 18, anim, 0.4);
    }
    return out;
  }
  function sceneIn(s, ms, o) {
    var P = params(ms), k = P.sky, an = o.anim, id = 'wg' + (++UID), c = '', i;
    c += '<defs><linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + mix('#8EC8E8', '#5E6F84', k) + '"/><stop offset="1" stop-color="' + mix('#E5F3F4', '#A8B4C0', k) + '"/></linearGradient>' +
      '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + mix('#9CC788', '#7EA775', k) + '"/><stop offset="1" stop-color="' + mix('#74A464', '#587F52', k) + '"/></linearGradient></defs>';
    c += '<svg x="0" y="0" width="400" height="250" viewBox="0 0 400 250"><rect width="400" height="250" fill="url(#' + id + 's)"/>';
    c += '<circle cx="306" cy="46" r="36" fill="#FFE9A8" opacity="' + f(0.22 * P.sunOp) + '"/><circle cx="306" cy="46" r="17" fill="#FFD968" opacity="' + f(P.sunOp) + '"/>';
    c += cloud(P, -100, 40, 1, 0.28, 1.2, an) + cloud(P, -100, 70, 0.7, 0.62, 1.5, an) + cloud(P, -100, 26, 0.55, 0.9, 1.9, an);
    c += '<path d="M0 146 C30 120 54 112 86 130 C112 144 132 118 168 106 C204 96 232 128 262 134 C296 140 314 110 346 106 C372 104 390 118 400 124 V184 H0Z" fill="' + mix('#BCD0DC', '#8697A6', k) + '"/>';
    c += '<path d="M0 166 C40 150 82 150 128 160 C180 172 226 150 280 152 C330 154 370 164 400 160 V184 H0Z" fill="' + mix('#A9C9A1', '#7F9981', k) + '"/>';
    c += '<path d="M206 158 v-9 l6 -6 l6 6 v9z M226 156 v-7 l5 -5 l5 5 v7z M244 154 v-8 l6 -6 l6 6 v8z M168 164 v-6 l5 -5 l5 5 v6z M290 156 v-7 l5 -5 l5 5 v7z" fill="' + mix('#9DB3B8', '#6C8187', k) + '"/>';
    c += '<rect y="170" width="400" height="80" fill="url(#' + id + 'g)"/><path d="M0 172 C80 166 160 176 240 170 C300 166 360 172 400 168 V178 C340 182 280 176 220 180 C140 186 70 178 0 180Z" fill="#fff" opacity=".12"/>';
    c += '<g transform="translate(9 54) scale(1.15)">' + treeIn(s, ms, o) + '</g>';
    c += '<g transform="translate(152 104) scale(0.95)">' + laundryIn(s, ms, o) + '</g>';
    c += '<g transform="translate(322 86) scale(0.85)">' + flagIn(s, ms, o) + '</g>';
    var gc1 = mix('#5E9552', '#4D7A4B', k), gc2 = mix('#7FB566', '#648E5E', k), ga = an && P.grassAmp > 0.2;
    TUFTS.forEach(function (t, i) {
      var h = 8 + (t[1] - 176) * 0.17, near = t[1] > 205;
      c += '<path' + (ga ? ' class="wa-sw" style="' + swayStyle(P.grassAmp, P.grassDur * (0.85 + 0.3 * frac(i * 0.37)), 1, frac(i * 0.61) * P.grassDur, 0, 0, ';transform-box:fill-box;transform-origin:50% 100%') + '"' : '') + ' d="' + tuft(t[0], t[1], h, -P.grassLean * 0.45 * (h / 14), 0) + '" fill="' + (near ? gc2 : gc1) + '"/>';
    });
    c += particles(P, an) + props(P, s, ms, an);
    return c + '</svg>';
  }

  // ───────── 단계 비교 단추의 작은 풍경(같은 그림체) ─────────
  function chipIn(s, ms) {
    var P = params(ms), k = P.sky, id = 'wc' + (++UID), c = '', L = 24, H = 13, A = P.flagAmp * 0.34, a = P.flagAng, i;
    var lean = P.lean * 1.5;
    function wv(x) { return A * Math.pow(x / L, 0.85) * Math.sin(6.2832 * x / (P.flagLam * 0.4) - 1.05); }
    var top = [], bot = [];
    for (i = 0; i <= 8; i++) { var x = L * i / 8; top.push(f(x) + ' ' + f(wv(x) - H / 2)); bot.push(f(x) + ' ' + f(wv(x) + H / 2)); }
    c += '<defs><clipPath id="' + id + 'c"><rect width="120" height="72" rx="12"/></clipPath><linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + mix('#8EC8E8', '#5E6F84', k) + '"/><stop offset="1" stop-color="' + mix('#E5F3F4', '#A8B4C0', k) + '"/></linearGradient></defs>';
    c += '<g clip-path="url(#' + id + 'c)"><rect width="120" height="72" fill="url(#' + id + 's)"/>';
    c += '<circle cx="98" cy="14" r="7" fill="#FFD968" opacity="' + f(P.sunOp) + '"/>';
    c += '<path d="M0 46 C20 34 38 34 58 42 C78 50 98 36 120 40 V72 H0Z" fill="' + mix('#BCD0DC', '#8697A6', k) + '"/><path d="M0 56 C30 48 70 52 120 50 V72 H0Z" fill="' + mix('#9CC788', '#7EA775', k) + '"/>';
    c += '<path d="M0 66 C40 62 80 66 120 62 V72 H0Z" fill="' + mix('#74A464', '#587F52', k) + '"/>';
    c += '<g transform="translate(0 0) rotate(' + f(lean) + ' 30 62)"><path d="M27 62 C28 54 29 48 29 42 H33 C33 48 33 56 35 62Z" fill="#7C5E44"/>' +
      ell(24, 34, 13, 10, mix('#3E7C50', '#34604A', k)) + ell(37, 33, 13, 10, mix('#5C9B5E', '#476F52', k)) + ell(30, 25, 12, 9, mix('#80BB6C', '#5F8A60', k)) + ell(26, 21, 4.5, 2.5, '#B9DC9B', 0.55) + '</g>';
    c += '<rect x="78" y="22" width="2.6" height="40" rx="1.3" fill="#8E7D68"/><circle cx="79.3" cy="21" r="2.4" fill="#E4B64B"/>';
    c += '<g transform="translate(80.6 ' + f(25 + H / 2) + ') rotate(' + f(a) + ')"><path d="M' + top.join(' L') + (P.flagNotch > 1 ? ' L' + f(L - P.flagNotch * 0.35) + ' ' + f(wv(L)) : '') + ' L' + bot.reverse().join(' L') + 'Z" fill="#D4504B"/></g>';
    var ns = Math.min(3, P.nStreak);
    for (i = 0; i < ns; i++) { var yy = 14 + i * 10 + (i % 2) * 3, ln = 20 + P.ms * 0.9; c += '<path d="M' + f(40 + i * 6) + ' ' + yy + ' q' + f(ln / 4) + ' -3 ' + f(ln / 2) + ' 0 t' + f(ln / 2) + ' 0" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>'; }
    var nl = Math.min(3, P.nLeaf);
    for (i = 0; i < nl; i++) c += ell(52 + i * 17, 40 + (i % 2) * 9, 3.4, 1.8, ['#D9A441', '#C9772E', '#9DB556'][i], 1);
    return c + '</g>';
  }
  function cupsIn(s) {
    var arms = '';
    for (var i = 0; i < 3; i++) { var a = i * 120 * Math.PI / 180, x = 50 + 28 * Math.sin(a), y = 38 - 28 * Math.cos(a); arms += '<path d="M50 38 L' + n1(x) + ' ' + n1(y) + '" stroke="#6B6B6B" stroke-width="4" stroke-linecap="round"/><circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="10" fill="' + COL[Math.max(1, s)] + '" stroke="#fff" stroke-width="2"/>'; }
    return '<rect x="47" y="38" width="6" height="58" rx="3" fill="#8B7355"/><rect x="30" y="92" width="40" height="6" rx="3" fill="#7A6548"/><g class="wa-sp">' + arms + '<circle cx="50" cy="38" r="6" fill="#404040"/></g>';
  }
  function gaugeIn(ms) {
    var X = function (v) { return n1(15 + Math.max(0, Math.min(16, v)) / 16 * 330); }, x1 = X(1), x2 = X(4), x3 = X(9), x4 = X(14), xe = 345, xs = 15, T = 58, B = 82;
    var out = '<path d="M' + (xs + 12) + ' ' + T + ' H' + x1 + ' V' + B + ' H' + (xs + 12) + ' A12 12 0 0 1 ' + (xs + 12) + ' ' + T + 'Z" fill="#8FA3B5"/>' +
      '<rect x="' + x1 + '" y="' + T + '" width="' + n1(x2 - x1) + '" height="24" fill="#48B573"/><rect x="' + x2 + '" y="' + T + '" width="' + n1(x3 - x2) + '" height="24" fill="#F29A4B"/>' +
      '<rect x="' + x3 + '" y="' + T + '" width="' + n1(x4 - x3) + '" height="24" fill="#E5484D"/>' +
      '<path d="M' + x4 + ' ' + T + ' H' + (xe - 12) + ' A12 12 0 0 1 ' + (xe - 12) + ' ' + B + ' H' + x4 + 'Z" fill="#A8232A"/><path d="M' + x4 + ' ' + T + ' V' + B + '" stroke="#fff" stroke-width="2.5"/>';
    [0, 1, 4, 9, 14].forEach(function (t) { out += '<path d="M' + X(t) + ' ' + B + ' v7" stroke="#404040" stroke-width="2.5"/><text x="' + X(t) + '" y="106" text-anchor="middle" font-size="17" fill="#404040" font-family="Jua,sans-serif">' + t + '</text>'; });
    out += '<text x="354" y="106" text-anchor="end" font-size="13" fill="#6B6B6B" font-family="Jua,sans-serif">m/s</text>';
    if (ms != null && isFinite(+ms) && +ms >= 0) {
      var v = +ms, x = X(v), txt = (Math.round(v) === v ? v : n1(v)) + ' m/s', anc = x < 56 ? 'start' : x > 304 ? 'end' : 'middle', tx = anc === 'start' ? Math.max(6, x - 10) : anc === 'end' ? Math.min(354, x + 10) : x;
      out += '<path d="M' + n1(x - 10) + ' 26 H' + n1(x + 10) + ' L' + x + ' 56Z" fill="#404040" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<text x="' + tx + '" y="20" text-anchor="' + anc + '" font-size="24" fill="#404040" font-family="Jua,sans-serif">' + txt + '</text>';
    }
    return out;
  }
  /** 작은 친구(날씨 장면 js/wx-scene.js 의 친구와 같은 모습) — 발밑 가운데가 (0, 0), 키 74. 한 팔을 들고 놀아요 */
  function kidIn(coat, coat2) {
    coat = coat || '#FFC94D'; coat2 = coat2 || '#EFB02E';
    return '<path d="M-10 -22H-1V-3H-10ZM1 -22H10V-3H1Z" fill="#5C86C4"/><path d="M-13 -5H-1V0H-13ZM1 -5H13V0H1Z" fill="#7A4E36"/>' +
      '<path d="M-11 -38L-19 -27M11 -38L20 -48" stroke="' + coat2 + '" stroke-width="7" stroke-linecap="round"/><path d="M-20 -25h.1M21 -50h.1" stroke="#F8D3B4" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M-10 -43Q0 -47 10 -43Q14 -38 14 -18Q0 -14 -14 -18Q-14 -38 -10 -43Z" fill="' + coat + '"/>' +
      '<path d="M-17 -54C-19 -80 19 -80 17 -54C17 -46 13 -43 10 -42H-10C-13 -43 -17 -46 -17 -54Z" fill="#4A3429"/><circle cy="-55" r="14.5" fill="#F8D3B4"/>' +
      '<path d="M-14.5 -57C-14 -76 14 -76 14.5 -57C9 -59 7 -62 6 -66C2 -61 -7 -58 -14.5 -57Z" fill="#4A3429"/>' +
      '<path d="M-9.5 -49.5h.1M9.4 -49.5h.1" stroke="#F39A8F" stroke-width="5" stroke-linecap="round" opacity=".6"/><path d="M-6 -54v.6M6 -54v.6" stroke="#33241C" stroke-width="3.6" stroke-linecap="round"/><path d="M-3.6 -48Q0 -44.4 3.6 -48" fill="none" stroke="#A8483F" stroke-width="2" stroke-linecap="round"/>';
  }
  var ITEMS = {
    hat: '<ellipse cx="50" cy="68" rx="42" ry="11" fill="#E0A53A"/><path d="M26 68 Q26 24 50 24 Q74 24 74 68Z" fill="#F2B93B"/><rect x="27" y="54" width="46" height="9" fill="#E5484D"/>',
    paper: '<g transform="rotate(-12 50 50)"><path d="M24 14 H64 L76 26 V86 H24Z" fill="#fff" stroke="#8D99A6" stroke-width="3" stroke-linejoin="round"/><path d="M64 14 V26 H76" fill="#E4E9EE" stroke="#8D99A6" stroke-width="3" stroke-linejoin="round"/><path d="M34 42 H66 M34 54 H66 M34 66 H56" stroke="#B8C2CC" stroke-width="3" stroke-linecap="round"/></g>',
    balloon: '<ellipse cx="50" cy="38" rx="24" ry="29" fill="#E5484D"/><path d="M50 66 L44 74 H56Z" fill="#E5484D"/><path d="M50 74 Q40 84 50 90 Q58 95 50 99" stroke="#6B6B6B" fill="none" stroke-width="2.5"/><ellipse cx="41" cy="27" rx="5" ry="8" fill="#fff" opacity=".6"/>',
    rock: '<path d="M10 82 L22 50 L44 30 L70 36 L90 58 L92 82Z" fill="#8E96A0" stroke="#5F6872" stroke-width="3" stroke-linejoin="round"/><path d="M30 80 L40 56 L58 50 L70 66" fill="none" stroke="#6B7480" stroke-width="3" stroke-linecap="round"/>',
    bench: '<rect x="10" y="22" width="80" height="12" rx="3" fill="#C38B52"/><rect x="10" y="44" width="80" height="12" rx="3" fill="#B07A45"/><rect x="18" y="34" width="8" height="10" fill="#6B4A2B"/><rect x="74" y="34" width="8" height="10" fill="#6B4A2B"/><rect x="18" y="56" width="8" height="32" fill="#6B4A2B"/><rect x="74" y="56" width="8" height="32" fill="#6B4A2B"/>',
    house: '<rect x="20" y="46" width="60" height="44" fill="#F6D58E" stroke="#B88A2C" stroke-width="3"/><path d="M10 48 L50 12 L90 48Z" fill="#E5484D" stroke="#B3262B" stroke-width="3" stroke-linejoin="round"/><rect x="42" y="62" width="16" height="28" fill="#8B6B4A"/><rect x="26" y="56" width="12" height="12" fill="#CDEBFA" stroke="#B88A2C" stroke-width="2"/><rect x="62" y="56" width="12" height="12" fill="#CDEBFA" stroke="#B88A2C" stroke-width="2"/>',
    treeunder: '<rect x="30" y="52" width="12" height="40" rx="3" fill="#8B6B4A"/><circle cx="36" cy="34" r="26" fill="#4FAE5B"/><circle cx="64" cy="76" r="6" fill="#F2C9A0"/><path d="M64 82 V94 M56 88 H72" stroke="#404040" stroke-width="4" stroke-linecap="round"/>',
    play: '<g transform="translate(36 88)">' + kidIn() + '</g><circle cx="76" cy="78" r="13" fill="#F2B93B" stroke="#C48A12" stroke-width="3"/><path d="M66 74 Q76 70 86 74" stroke="#C48A12" stroke-width="2.5" fill="none"/>'
  };


  // ───────── 카드용 「mini 장면」: 4:3 작은 풍경 · 움직임은 CSS(wm-*)만(SMIL·필터 없음) · 노드 40개 이하 ─────────
  //   JMWindArt.mini(단계 0~3 또는 풍속 ms 또는 {stage, ms, item} 또는 물건 이름, {animated:true|false, label})
  //   정수 0~3 은 단계, 그 밖의 숫자는 풍속(m/s). 서 있는 모양(깃발 각도·나무 기울기·빨래 각도·바람 줄·날리는 것)은 속성으로 풍속마다 따로 그려 두어서
  //   animated:false(움직임 줄이기·?fx=lite·mg-zoom) 에서도 단계가 한눈에 보여요. 흔들림은 안쪽 요소(.wm-*)만 → 바깥 속성 transform 과 안 겹쳐요.
  var MITEM = { hat: 2, paper: 2, balloon: 2, rock: 2, bench: 2, house: 3, treeunder: 3, umbopen: 3, play: 3 };
  var MNAME = { hat: '모자', paper: '종이', balloon: '풍선', rock: '돌', bench: '긴 의자', house: '집 안', treeunder: '나무 밑', umbopen: '우산 펴고 걷기', play: '밖에서 놀기' };
  function mSway(sa, sd, k, delay, ox, oy) { return 'transform-origin:' + f(ox) + 'px ' + f(oy) + 'px;--sa:' + f(sa) + 'deg;--sd:' + f(Math.max(0.6, sd)) + 's;--k:' + k + ';animation-delay:-' + f(delay) + 's'; }
  function mMove(cls, dur, delay, ex) { return ' class="' + cls + '" style="animation-duration:' + f(Math.max(0.9, dur)) + 's;animation-delay:-' + f(delay) + 's' + (ex || '') + '"'; }
  function mStreaks(P, n, an) {
    var out = '', i, y, len, d, p;
    for (i = 0; i < n; i++) {
      p = [0.15, 0.55, 0.85][i]; y = [14, 29, 44][i] + (i % 2) * 2; len = 22 + P.ms * 0.8; d = Math.max(0.9, 2.1 / (1 + P.ms * 0.12));
      out += '<path' + (an ? mMove('wm-st', d, p * d) : '') + ' d="M' + f(an ? -30 : -30 + 150 * p) + ' ' + y + ' q' + f(len / 4) + ' -3 ' + f(len / 2) + ' 0 t' + f(len / 2) + ' 0" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".75"/>';
    }
    return out;
  }
  function mLeaves(P, n, an) {
    var out = '', i, p, y, d, LC = ['#D9A441', '#C9772E', '#9DB556'], x0;
    for (i = 0; i < n; i++) {
      p = [0.3, 0.62, 0.9][i]; y = [38, 52, 30][i]; d = Math.max(1, 2.6 / (1 + P.ms * 0.14)); x0 = an ? -8 : -8 + 136 * p;
      out += '<ellipse' + (an ? mMove('wm-fl', d, p * d, ';--ly:' + (6 + 3 * i) + 'px') : '') + ' cx="' + f(x0) + '" cy="' + y + '" rx="3.4" ry="1.8" fill="' + LC[i] + '"' + (an ? '' : ' transform="rotate(' + (-24 + i * 30) + ' ' + f(x0) + ' ' + y + ')"') + '/>';
    }
    return out;
  }
  function mBase(P, id, k, c0) {
    return '<defs><linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + mix('#8EC8E8', '#5E6F84', k) + '"/><stop offset="1" stop-color="' + mix('#E5F3F4', '#A8B4C0', k) + '"/></linearGradient></defs>' +
      '<rect width="120" height="90" fill="url(#' + id + 's)"/>' + (P.sunOp > 0.05 ? '<circle cx="104" cy="13" r="7" fill="#FFD968" opacity="' + f(P.sunOp) + '"/>' : '') +
      '<path d="M0 56 C18 44 36 42 56 50 C76 58 96 44 120 48 V90 H0Z" fill="' + mix('#BCD0DC', '#8697A6', k) + '"/><path d="M0 64 C30 58 80 66 120 61 V90 H0Z" fill="' + mix('#9CC788', '#7EA775', k) + '"/>';
  }
  function miniScene(s, ms, o) {
    var P = params(ms), k = P.sky, an = o.anim, id = 'wm' + (++UID), c = mBase(P, id, k), L = P.lean * 1.15, i;
    var cB = mix('#3E7C50', '#34604A', k), cM = mix('#5C9B5E', '#476F52', k), cF = mix('#80BB6C', '#5F8A60', k), ta = P.treeAmp * 2.2;
    // 나무: 몸통은 기울어 서 있고 잎뭉치만 흔들려요
    c += '<g transform="rotate(' + f(L) + ' 24 74)"><path d="M21 74 C22 62 23 54 23 46 H26 C26 54 27 64 28 74Z" fill="#7C5E44"/><g' + (an && ta > 0.1 ? ' class="wm-sw" style="' + mSway(ta, P.treeDur, 1, 0, 24, 48) + '"' : '') + '>' +
      ell(15, 40, 12, 9.5, cB) + ell(33, 40, 12, 9.5, cM) + ell(24, 29, 13, 10, cF) + '</g></g>';
    // 빨래줄 + 옷 2벌
    var ang = P.clothAng * 0.95, cl = [[58, '#78AFD3', 'M-5 0 H5 V5 L9 8 L5 10 V16 H-5 V10 L-9 8 L-5 5Z', 1, 0], [74, '#E9A3B5', 'M-4 0 H4 L5 6 L9 17 H-9 L-5 6Z', 1.2, 0.5]];
    c += '<path d="M50 38 V70 M86 38 V70" stroke="#8E7D68" stroke-width="2" stroke-linecap="round"/><path d="M50 38 Q68 ' + f(38 + P.lineSag * 0.5) + ' 86 38" fill="none" stroke="#6E7378" stroke-width="1.2"/>';
    cl.forEach(function (g) {
      var y = 38 + (P.lineSag * 0.5) * 0.5 * (1 - Math.pow((g[0] - 68) / 18, 2));
      c += '<g transform="translate(' + g[0] + ' ' + f(y) + ') rotate(' + f(-ang * (0.9 + 0.1 * g[3])) + ')"><g' + (an && P.clothAmp > 0.2 ? ' class="wm-sw" style="' + mSway(P.clothAmp * 1.3, P.clothDur, g[3], g[4] * P.clothDur, 0, 0) + '"' : '') + '><path d="' + g[2] + '" fill="' + g[1] + '" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/></g></g>';
    });
    // 깃발: 처짐(0 아래로 늘어짐) → 곧게 뻗음, 천 물결은 풍속마다 달라요
    var Lw = 22, Hh = 11, A = P.flagAmp * 0.32, pts = [], bt = [], x, w;
    for (i = 0; i <= 8; i++) { x = Lw * i / 8; w = A * Math.pow(x / Lw, 0.85) * Math.sin(6.2832 * x / (P.flagLam * 0.5) - 1.05); pts.push(f(x) + ' ' + f(w - Hh / 2)); bt.push(f(x) + ' ' + f(w + Hh / 2)); }
    var fnotch = P.flagNotch > 1 ? ' L' + f(Lw - P.flagNotch * 0.4) + ' ' + f(A * Math.sin(6.2832 * Lw / (P.flagLam * 0.5) - 1.05)) : '';
    c += '<rect x="90" y="20" width="3" height="52" rx="1.5" fill="#8E7D68"/><circle cx="91.5" cy="19" r="2.6" fill="#E4B64B"/>' +
      '<g transform="translate(93 ' + f(26 + Hh / 2) + ') rotate(' + f(P.flagAng) + ')"><g' + (an && P.ms > 0.3 ? ' class="wm-flag" style="transform-origin:0px 0px;--fa:' + f(2 + 5 * Math.tanh(P.ms / 5)) + 'deg;--fk:' + f(2 + 10 * Math.tanh(P.ms / 6)) + 'deg;--sd:' + f(Math.max(0.55, P.flagDur * 0.6)) + 's"' : '') + '><path d="M' + pts.join(' L') + fnotch + ' L' + bt.reverse().join(' L') + 'Z" fill="#D4504B" stroke="#A83B38" stroke-width=".8" stroke-linejoin="round"/></g></g>';
    c += mStreaks(P, Math.min(3, P.nStreak), an) + mLeaves(P, Math.min(3, P.nLeaf), an);
    // 센 바람에 날아가는 것: 씽씽 = 모자 · 휙휙 = 모자 + 뒤집힌 우산
    if (s >= 2) c += '<g' + (an ? mMove('wm-cr', 2.6 / (1 + P.ms * 0.1), 0.9, ';--py:6px') : '') + '><g transform="translate(' + f(an ? -6 : 18 + P.lift * 14) + ' ' + f(60 - 22 * P.lift) + ') rotate(' + f(-14 - 8 * P.lift) + ')"><path d="M-7 4 H7 Q7 -5 0 -5 Q-7 -5 -7 4Z" fill="#F0BE50"/><ellipse cx="0" cy="4.5" rx="9" ry="2.4" fill="#D9A23A"/></g></g>';
    if (s >= 3) c += '<g' + (an ? mMove('wm-cr', 2.3 / (1 + P.ms * 0.08), 0.2, ';--py:9px') : '') + '><g transform="translate(' + (an ? -10 : 72) + ' 22) rotate(24) scale(.5)"><path d="M-30 0 Q0 52 30 0 Q18 8 10 0 Q0 8 -10 0 Q-18 8 -30 0Z" fill="#D4504B" stroke="#A83B38" stroke-width="2" stroke-linejoin="round"/><path d="M0 0 V-14 M0 22 V46 q0 10 -10 10" fill="none" stroke="#6E7378" stroke-width="4" stroke-linecap="round"/></g></g>';
    return c;
  }
  // 물건 장면(날아가는 것·안전 낱말): 가벼운 것만 날리고 무거운 것·집 안은 그대로
  function miniItem(item, s, ms, o) {
    var P = params(ms), k = P.sky, an = o.anim, id = 'wm' + (++UID), c = mBase(P, id, k), S = ITEMS[item], sw = P.ms, d = Math.max(0.7, 1.7 / (1 + sw * 0.1));
    var ns = Math.min(3, P.nStreak);
    function g(tr, inner, cls, st) { return '<g' + (cls ? ' class="' + cls + '" style="' + st + '"' : '') + '><g transform="' + tr + '">' + inner + '</g></g>'; }
    switch (item) {
      case 'hat': c += g('translate(24 6) rotate(-16 50 50) scale(.7)', S, an ? 'wm-pr' : '', 'animation-duration:' + f(d * 1.2) + 's;--py:5px;--px:10px'); break;
      case 'paper': c += g('translate(24 6) rotate(-6 50 50) scale(.72)', S, an ? 'wm-pr' : '', 'animation-duration:' + f(d * 1.1) + 's;--py:7px;--px:9px'); break;
      case 'balloon': c += '<g' + (an ? ' class="wm-sw" style="' + mSway(26, d * 1.3, 1, 0, 66, 76) + '"' : '') + '><g transform="translate(30 4) rotate(' + (an ? 0 : 16) + ' 30 70) scale(.72)">' + S + '</g></g>'; break;
      case 'rock': c += '<g transform="translate(24 20) scale(.7)">' + S + '</g>'; break;
      case 'bench': c += '<g transform="translate(24 16) scale(.7)">' + S + '</g>'; break;
      case 'house': c += '<g transform="translate(24 14) scale(.7)">' + S + '</g>'; break;
      case 'treeunder': c += '<g transform="translate(26 8) scale(.72)"><g' + (an ? ' class="wm-sw" style="' + mSway(16, 1.3, 1, 0, 36, 92) + '"' : ' transform="rotate(10 36 92)"') + '>' + S + '</g></g>'; break;
      case 'umbopen': c += '<g transform="translate(34 14) scale(.55)"><g' + (an ? ' class="wm-sw" style="' + mSway(26, 1.1, 1, 0, 60, 100) + '"' : '') + '>' + umbrellaIn(3, ms) + '</g></g>'; break;
      case 'play': c += '<g transform="translate(14 16) scale(.7)"><g' + (an ? ' class="wm-sw" style="' + mSway(14, 1.2, 1, 0, 36, 84) + '"' : ' transform="rotate(-10 36 84)"') + '><g transform="translate(36 84)">' + kidIn() + '</g></g></g>' +
        g('translate(64 62)', '<circle r="8" fill="#F2B93B" stroke="#C48A12" stroke-width="2"/><path d="M-6 -2 Q0 -5 6 -2" stroke="#C48A12" stroke-width="1.5" fill="none"/>', an ? 'wm-pr' : '', 'animation-duration:' + f(d * 1.4) + 's;--py:4px;--px:14px'); break;
    }
    return c + mStreaks(P, ns, an) + (item === 'house' ? mLeaves(P, Math.min(2, P.nLeaf), an) : '');
  }
  function mini(x, o) {
    o = o || {}; var spec = typeof x === 'object' && x ? x : typeof x === 'string' ? { item: x } : { v: x }, item = spec.item, s, ms;
    if (item && !MITEM.hasOwnProperty(item)) throw new Error('모르는 mini 물건 ' + item);
    if (spec.v != null) { var n = +spec.v; if (Math.round(n) === n && n >= 0 && n <= 3) spec = { stage: n }; else spec = { ms: n }; }
    s = spec.stage != null ? st(spec.stage) : spec.ms != null ? bandStage(spec.ms) : item ? (MITEM[item] === 3 ? 3 : 2) : 1;
    ms = msOf(spec, s);
    var an = o.animated != null ? !!o.animated : !!o.anim, oo = { anim: an, label: o.label };
    var label = o.label != null ? o.label : item ? MNAME[item] : NAME.scene + ' ' + WORD[s];
    return wrap('mini', item ? miniItem(item, s, ms, oo) : miniScene(s, ms, oo), item ? null : s, { anim: an, label: label }, ms);
  }
  function bandStage(ms) {   // 단계 경계는 wind-logic.js 한 곳: 없으면 가장 가까운 대표 풍속의 단계
    var LG = root.JMWindLogic, b = LG && LG.bandOf ? LG.bandOf(ms) : null, i, best = 0;
    if (b) return b.stage;
    for (i = 1; i < REP.length; i++) if (Math.abs(REP[i] - ms) < Math.abs(REP[best] - ms)) best = i;
    return best;
  }

  // ───────── 바깥(<svg>) ─────────
  function wrap(kind, inner, s, o, ms) {
    o = o || {}; var label = o.label != null ? o.label : (kind === 'scene' || kind === 'flag' || kind === 'tree' || kind === 'laundry' || kind === 'umbrella' || kind === 'lines' || kind === 'cups' || kind === 'chip') && s != null ? NAME[kind] + ' ' + WORD[s] : NAME[kind] || kind;
    return '<svg class="wa-svg wa-' + (kind === 'chip' ? 'minipic' : kind) + (o.anim ? ' wa-anim' : '') + '" data-s="' + (s == null ? '' : s) + '"' + (ms != null ? ' data-ms="' + f(ms) + '"' : '') + ' xmlns="http://www.w3.org/2000/svg" viewBox="' + VB[kind] + '" role="img" aria-label="' + String(label).replace(/"/g, '') + '" focusable="false">' + inner + '</svg>';
  }
  function art(spec, o) {
    spec = spec || {}; o = o || {}; var k = spec.kind, s = st(spec.stage), m = msOf(spec, s);
    switch (k) {
      case 'scene': return wrap(k, sceneIn(s, m, o), s, o, m);
      case 'flag': return wrap(k, flagIn(s, m, o), s, o, m);
      case 'tree': return wrap(k, treeIn(s, m, o), s, o, m);
      case 'laundry': return wrap(k, laundryIn(s, m, o), s, o, m);
      case 'umbrella': return wrap(k, umbrellaIn(s, m), s, o, m);
      case 'umbopen': return wrap(k, umbrellaIn(0, 0), null, o);
      case 'mini': return mini(spec, { animated: o.anim, label: o.label });
      case 'chip': return wrap(k, chipIn(s, m), s, { label: o.label, anim: false }, m);
      case 'lines': return wrap(k, linesIn(s), s, o);
      case 'cups': return wrap(k, cupsIn(s), s, o);
      case 'gauge': return wrap(k, gaugeIn(spec.ms), null, o);
      default: if (ITEMS[k]) return wrap(k, ITEMS[k], null, o);
    }
    throw new Error('모르는 그림 ' + k);
  }
  var API = { art: art, mini: mini, kid: kidIn, MINI_ITEMS: Object.keys(MITEM), params: params, VB: VB, COL: COL, WORD: WORD, REP: REP, KINDS: Object.keys(VB) };
  root.JMWindArt = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
