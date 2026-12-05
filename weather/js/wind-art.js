/*
 * wind-art.js — 「바람 공부」 그림(인라인 SVG 글자열) · 의존 없음, 필터·그라데이션 없음(색 면과 선만)
 * ------------------------------------------------------------
 *   JMWindArt.art({ kind, stage, ms }, { anim:true|false, label }) → '<svg …>'
 *   kind: scene(나무·빨래·깃발·나뭇잎 한 장면) flag tree laundry umbrella · lines(바람 줄 표시) · gauge(풍속 막대, ms) · cups(풍속계)
 *         물건: hat paper balloon rock bench house treeunder umbopen play
 *   stage 0 바람 없어요 · 1 살랑살랑 · 2 씽씽 · 3 휙휙 위험 (단계 경계는 wind-logic.js 한 곳)
 *
 * 움직임: anim:true 이면 <svg class="wa-anim" data-s="단계"> — css/wind-activity.css 가 흔들림을 줘요(없으면 정지 그림).
 *   그림의 「서 있는 모양」(깃발 각도·나무 기울기·빨래 각도)은 속성 transform 으로 단계마다 따로 그려 두어서, 움직임을 꺼도(prefers-reduced-motion · ?fx=lite · 인쇄) 단계가 한눈에 보여요.
 *   흔들리는 안쪽 <g class="wa-sw …"> 는 바깥 <g transform> 안에 있어서 서로 덮어쓰지 않아요.
 * 색만으로 알리지 않아요: 같은 단계는 모양(깃발 각도·바람 줄 수)도 달라요.
 */
(function (root) {
  'use strict';
  var COL = ['#6F8499', '#2E9E57', '#D9701F', '#D6343A'];
  var SKY = ['#DDF1FB', '#D2EEF8', '#C4D8E6', '#A9B7C6'];
  var LEAN = [0, 3, 8, 16], FLAG_ANG = [84, 52, 14, 0], FLAG_W = [60, 72, 84, 95], FLAG_AMP = [0, 3, 6, 9], CLOTH_ANG = [0, 8, 28, 58];
  var VB = { scene: '0 0 400 250', flag: '0 0 130 150', tree: '-14 0 148 150', laundry: '0 0 170 120', umbrella: '0 0 120 130', lines: '0 0 100 60', gauge: '0 0 360 112', cups: '0 0 100 100',
    hat: '0 0 100 100', paper: '0 0 100 100', balloon: '0 0 100 100', rock: '0 0 100 100', bench: '0 0 100 100', house: '0 0 100 100', treeunder: '0 0 100 100', umbopen: '0 0 120 130', play: '0 0 100 100' };
  var NAME = { scene: '바람 그림', flag: '깃발', tree: '나무', laundry: '빨래', umbrella: '우산', lines: '바람', gauge: '풍속 막대', cups: '풍속계', hat: '모자', paper: '종이', balloon: '풍선', rock: '돌',
    bench: '긴 의자', house: '집', treeunder: '나무 밑', umbopen: '우산', play: '밖에서 놀기' };
  var WORD = ['바람 없어요', '살랑살랑', '씽씽', '휙휙 위험'];
  function st(s) { s = Math.round(+s); return s >= 0 && s <= 3 ? s : 1; }
  function n1(v) { return Math.round(v * 10) / 10; }

  // ───────── 조각(안쪽 그림) ─────────
  function flagIn(s) {
    var W = FLAG_W[s], A = FLAG_AMP[s], H = 36;
    var top = 'M25 12 q ' + n1(W / 4) + ' ' + (-A) + ' ' + n1(W / 2) + ' 0 t ' + n1(W / 2) + ' 0';
    var right = s === 3 ? ' l -14 18 l 14 18' : ' v ' + H;
    var bot = ' q ' + n1(-W / 4) + ' ' + A + ' ' + n1(-W / 2) + ' 0 t ' + n1(-W / 2) + ' 0 Z';
    var cloth = '<path d="' + top + right + bot + '" fill="#E5484D" stroke="#B3262B" stroke-width="2" stroke-linejoin="round"/><circle cx="' + n1(25 + W * 0.36) + '" cy="30" r="7" fill="#fff"/>';
    var speed = s === 3 ? '<path d="M112 6h14M116 30h12M112 54h14" stroke="#D6343A" stroke-width="3.5" stroke-linecap="round"/>' : s === 2 ? '<path d="M110 14h10M110 46h10" stroke="#D9701F" stroke-width="3" stroke-linecap="round"/>' : '';
    return '<rect x="8" y="142" width="30" height="6" rx="3" fill="#7A6548"/><rect x="20" y="12" width="5" height="132" fill="#8B7355"/><circle cx="22.5" cy="10" r="5.5" fill="#F2B93B"/>' +
      '<g transform="rotate(' + FLAG_ANG[s] + ' 25 30)"><g class="wa-sw wa-fl">' + cloth + '</g></g>' + speed;
  }
  function treeIn(s) {
    return '<g transform="rotate(' + LEAN[s] + ' 60 146)"><g class="wa-sw wa-tr"><rect x="53" y="78" width="14" height="68" rx="3" fill="#8B6B4A"/>' +
      '<circle cx="60" cy="56" r="30" fill="#4FAE5B"/><circle cx="36" cy="78" r="22" fill="#5CBB66"/><circle cx="84" cy="78" r="22" fill="#5CBB66"/></g></g>';
  }
  var SHIRT = 'M-13 0 H13 L13 9 L21 16 L14 21 L13 20 V44 H-13 V20 L-14 21 L-21 16 L-13 9Z';
  function laundryIn(s) {
    var cols = ['#5AA9E6', '#F2B93B', '#F08CA8'], xs = [42, 86, 130], out = '<rect x="6" y="12" width="5" height="106" rx="2" fill="#8B7355"/><rect x="159" y="12" width="5" height="106" rx="2" fill="#8B7355"/><path d="M8 20 Q85 28 162 20" fill="none" stroke="#6B6B6B" stroke-width="2.5"/>';
    xs.forEach(function (x, i) {
      var a = CLOTH_ANG[s] * (i === 1 ? 0.85 : 1);
      out += '<g transform="translate(' + x + ' 23) rotate(' + (-a) + ')"><g class="wa-sw wa-cl" style="animation-delay:-' + (i * 0.37) + 's"><path d="' + SHIRT + '" fill="' + cols[i] + '" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></g></g>';
    });
    return out;
  }
  function umbrellaIn(s) {
    if (s >= 3) {   // 뒤집힌 우산
      return '<g transform="rotate(22 60 100)"><path d="M8 40 Q60 112 112 40 Q96 50 84 40 Q72 50 60 40 Q48 50 36 40 Q24 50 8 40Z" fill="#E5484D" stroke="#B3262B" stroke-width="2"/>' +
        '<path d="M8 40 l-9 -12 M112 40 l9 -12 M60 40 v-14" stroke="#6B6B6B" stroke-width="3.5" stroke-linecap="round"/><path d="M60 76 V112 q0 14 -14 14" fill="none" stroke="#6B6B6B" stroke-width="5" stroke-linecap="round"/></g>';
    }
    var tilt = s === 2 ? 16 : s === 1 ? 5 : 0;
    return '<g transform="rotate(' + tilt + ' 60 100)"><path d="M8 58 Q60 -12 112 58 Q96 48 84 58 Q72 48 60 58 Q48 48 36 58 Q24 48 8 58Z" fill="#E5484D" stroke="#B3262B" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M60 8 V58" stroke="#B3262B" stroke-width="2"/><path d="M60 58 V106 q0 14 -14 14" fill="none" stroke="#6B6B6B" stroke-width="5" stroke-linecap="round"/></g>';
  }
  function wavy(y, len, w) { return 'M10 ' + y + ' q ' + len / 4 + ' -9 ' + len / 2 + ' 0 t ' + len / 2 + ' 0'; }
  function linesIn(s) {
    var c = COL[s];
    if (s === 0) return '<circle cx="28" cy="30" r="5" fill="' + c + '"/><circle cx="50" cy="30" r="5" fill="' + c + '"/><circle cx="72" cy="30" r="5" fill="' + c + '"/>';
    var rows = s === 1 ? [[24, 52, 5], [40, 40, 5]] : s === 2 ? [[14, 78, 6], [30, 84, 6], [46, 70, 6]] : [[8, 84, 7], [21, 90, 7], [34, 84, 7], [47, 90, 7]];
    return rows.map(function (r) { return '<path d="' + wavy(r[0], r[1]) + '" fill="none" stroke="' + c + '" stroke-width="' + r[2] + '" stroke-linecap="round" stroke-linejoin="round"/>'; }).join('');
  }
  var LEAF = '<path d="M0 0 Q9 -13 24 -3 Q10 10 0 0Z" fill="#E8A33D" stroke="#B87A1E" stroke-width="1.5" stroke-linejoin="round"/><path d="M2 -1 L14 -3" stroke="#B87A1E" stroke-width="1.5"/>';
  var LEAVES = [[], [[190, 150, -20, 70, 10]], [[168, 118, -10, 120, 30], [226, 158, 25, 140, -10], [262, 98, 5, 110, 40]],
    [[150, 98, 0, 170, 20], [200, 142, 20, 190, -5], [242, 88, -15, 160, 30], [282, 152, 10, 150, -10], [180, 176, 30, 180, 8]]];
  function sceneIn(s) {
    var c = '';
    c += '<rect width="400" height="250" fill="' + SKY[s] + '"/>';
    if (s <= 1) c += '<circle cx="352" cy="38" r="20" fill="#FFD45C"/>';
    c += '<g class="wa-cd"><ellipse cx="92" cy="40" rx="34" ry="14" fill="' + (s === 3 ? '#8794A3' : '#fff') + '"/><ellipse cx="116" cy="32" rx="26" ry="14" fill="' + (s === 3 ? '#8794A3' : '#fff') + '"/>' +
      (s >= 2 ? '<ellipse cx="230" cy="52" rx="38" ry="14" fill="' + (s === 3 ? '#7A8797' : '#fff') + '"/><ellipse cx="256" cy="44" rx="26" ry="13" fill="' + (s === 3 ? '#7A8797' : '#fff') + '"/>' : '') + '</g>';
    c += '<rect y="190" width="400" height="60" fill="#8FCB7E"/><path d="M0 190 H400" stroke="#6FB460" stroke-width="3"/>';
    c += '<svg x="0" y="60" width="130" height="150" viewBox="' + VB.tree + '">' + treeIn(s) + '</svg>';
    c += '<svg x="132" y="96" width="150" height="106" viewBox="' + VB.laundry + '">' + laundryIn(s) + '</svg>';
    c += '<svg x="288" y="70" width="108" height="125" viewBox="' + VB.flag + '">' + flagIn(s) + '</svg>';
    // 바람 줄(하늘)
    var wl = s === 0 ? [] : s === 1 ? [[170, 60, 40]] : s === 2 ? [[150, 56, 70], [210, 84, 60], [120, 100, 50]] : [[110, 52, 100], [200, 76, 110], [140, 100, 90], [250, 118, 90], [60, 128, 80]];
    wl.forEach(function (w, i) { c += '<path class="wa-wl" style="animation-delay:-' + (i * 0.3) + 's" d="M' + w[0] + ' ' + w[1] + ' h' + w[2] + '" stroke="#fff" stroke-width="' + (s === 3 ? 7 : 5) + '" stroke-linecap="round" opacity=".9"/>'; });
    LEAVES[s].forEach(function (l, i) {
      c += '<g transform="translate(' + l[0] + ' ' + l[1] + ') rotate(' + l[2] + ')"><g class="wa-lf" style="--lx:' + l[3] + 'px;--ly:' + l[4] + 'px;animation-delay:-' + (i * 0.45) + 's">' + LEAF + '</g></g>';
    });
    return c;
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
  var ITEMS = {
    hat: '<ellipse cx="50" cy="68" rx="42" ry="11" fill="#E0A53A"/><path d="M26 68 Q26 24 50 24 Q74 24 74 68Z" fill="#F2B93B"/><rect x="27" y="54" width="46" height="9" fill="#E5484D"/>',
    paper: '<g transform="rotate(-12 50 50)"><path d="M24 14 H64 L76 26 V86 H24Z" fill="#fff" stroke="#8D99A6" stroke-width="3" stroke-linejoin="round"/><path d="M64 14 V26 H76" fill="#E4E9EE" stroke="#8D99A6" stroke-width="3" stroke-linejoin="round"/><path d="M34 42 H66 M34 54 H66 M34 66 H56" stroke="#B8C2CC" stroke-width="3" stroke-linecap="round"/></g>',
    balloon: '<ellipse cx="50" cy="38" rx="24" ry="29" fill="#E5484D"/><path d="M50 66 L44 74 H56Z" fill="#E5484D"/><path d="M50 74 Q40 84 50 90 Q58 95 50 99" stroke="#6B6B6B" fill="none" stroke-width="2.5"/><ellipse cx="41" cy="27" rx="5" ry="8" fill="#fff" opacity=".6"/>',
    rock: '<path d="M10 82 L22 50 L44 30 L70 36 L90 58 L92 82Z" fill="#8E96A0" stroke="#5F6872" stroke-width="3" stroke-linejoin="round"/><path d="M30 80 L40 56 L58 50 L70 66" fill="none" stroke="#6B7480" stroke-width="3" stroke-linecap="round"/>',
    bench: '<rect x="10" y="22" width="80" height="12" rx="3" fill="#C38B52"/><rect x="10" y="44" width="80" height="12" rx="3" fill="#B07A45"/><rect x="18" y="34" width="8" height="10" fill="#6B4A2B"/><rect x="74" y="34" width="8" height="10" fill="#6B4A2B"/><rect x="18" y="56" width="8" height="32" fill="#6B4A2B"/><rect x="74" y="56" width="8" height="32" fill="#6B4A2B"/>',
    house: '<rect x="20" y="46" width="60" height="44" fill="#F6D58E" stroke="#B88A2C" stroke-width="3"/><path d="M10 48 L50 12 L90 48Z" fill="#E5484D" stroke="#B3262B" stroke-width="3" stroke-linejoin="round"/><rect x="42" y="62" width="16" height="28" fill="#8B6B4A"/><rect x="26" y="56" width="12" height="12" fill="#CDEBFA" stroke="#B88A2C" stroke-width="2"/><rect x="62" y="56" width="12" height="12" fill="#CDEBFA" stroke="#B88A2C" stroke-width="2"/>',
    treeunder: '<rect x="30" y="52" width="12" height="40" rx="3" fill="#8B6B4A"/><circle cx="36" cy="34" r="26" fill="#4FAE5B"/><circle cx="64" cy="76" r="6" fill="#F2C9A0"/><path d="M64 82 V94 M56 88 H72" stroke="#404040" stroke-width="4" stroke-linecap="round"/>',
    play: '<circle cx="36" cy="22" r="10" fill="#F2C9A0"/><path d="M36 32 V58 M36 40 L18 50 M36 40 L54 32 M36 58 L24 84 M36 58 L50 82" stroke="#404040" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="76" cy="78" r="13" fill="#F2B93B" stroke="#C48A12" stroke-width="3"/><path d="M66 74 Q76 70 86 74" stroke="#C48A12" stroke-width="2.5" fill="none"/>'
  };

  // ───────── 바깥(<svg>) ─────────
  function wrap(kind, inner, s, o) {
    o = o || {}; var label = o.label != null ? o.label : (kind === 'scene' || kind === 'flag' || kind === 'tree' || kind === 'laundry' || kind === 'umbrella' || kind === 'lines' || kind === 'cups') && s != null ? NAME[kind] + ' ' + WORD[s] : NAME[kind] || kind;
    return '<svg class="wa-svg wa-' + kind + (o.anim ? ' wa-anim' : '') + '" data-s="' + (s == null ? '' : s) + '" xmlns="http://www.w3.org/2000/svg" viewBox="' + VB[kind] + '" role="img" aria-label="' + String(label).replace(/"/g, '') + '" focusable="false">' + inner + '</svg>';
  }
  function art(spec, o) {
    spec = spec || {}; var k = spec.kind, s = st(spec.stage);
    switch (k) {
      case 'scene': return wrap(k, sceneIn(s), s, o);
      case 'flag': return wrap(k, flagIn(s), s, o);
      case 'tree': return wrap(k, treeIn(s), s, o);
      case 'laundry': return wrap(k, laundryIn(s), s, o);
      case 'umbrella': return wrap(k, umbrellaIn(s), s, o);
      case 'umbopen': return wrap(k, umbrellaIn(0), null, o);
      case 'lines': return wrap(k, linesIn(s), s, o);
      case 'cups': return wrap(k, cupsIn(s), s, o);
      case 'gauge': return wrap(k, gaugeIn(spec.ms), null, o);
      default: if (ITEMS[k]) return wrap(k, ITEMS[k], null, o);
    }
    throw new Error('모르는 그림 ' + k);
  }
  var API = { art: art, VB: VB, COL: COL, WORD: WORD, KINDS: Object.keys(VB) };
  root.JMWindArt = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
