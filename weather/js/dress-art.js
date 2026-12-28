/*
 * dress-art.js — 「오늘 뭐 입을까?」 그림 (서울정문학교 정문학교 상황판)
 * ------------------------------------------------------------
 * 외부 그림·CDN 없이 SVG 를 직접 그려요(상황판 학교 그림 톤: 붉은 벽돌 · 베이지 기둥 · 초록 차양 · 회색 보도).
 *  - windowView(sky, season)   창밖 풍경(관악산 · 아파트 · 학교 담장 · 나무 · 운동장) 1060×750
 *  - outside(sky, season)      밖으로 나간 장면(학교 현관 앞) 1920×1080
 *  - entrance()                현관(문 · 매트 · 옷걸이 · 옷 서랍 · 신발장 · 우산꽂이 · 소품 바구니) 1920×1080
 *  - fx(kind, n)               비 · 눈 · 번개 · 안개 · 미세먼지 · 황사 · 아지랑이 · 서리 (HTML 조각, CSS 움직임)
 *  - prop(item)                캐릭터 그림에 그 옷 층이 없을 때 대신 얹는 소품(우산·마스크·모자 …) — 580×920 판 좌표
 *  - mood(kind)                추워요(덜덜·입김) · 젖었어요(물방울) · 더워요(땀) · 콜록 · 반짝(칭찬)
 *  - PLACEHOLDER               캐릭터 그림이 오기 전 임시 실루엣(같은 판 580×920 · 같은 manifest 모양)
 * 날씨 아이콘(빈 곳 채움): img/dressup/wx_*.svg (천둥번개 · 안개 · 황사 · 미세먼지 · 폭염 · 한파)
 */
(function (global) {
  'use strict';
  function rnd(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  // ── 하늘 색 ──
  var SKY = {
    clear: ['#5FB4E8', '#BFE3F6'], cloudy: ['#78B4DA', '#D3E7F1'], overcast: ['#9AA8B4', '#D5DCE1'], rain: ['#6F7E8C', '#AEB9C2'],
    heavy: ['#55626F', '#8E9AA5'], thunder: ['#3E4656', '#727C8C'], snow: ['#AEB9C6', '#E7ECF1'], fog: ['#C9CFD3', '#E9ECEC'],
    dust: ['#B9AE97', '#DCD2BC'], wind: ['#7FB2D2', '#D9E8F0'], yellowdust: ['#D2B270', '#EDDCAE'], heat: ['#3FA5E6', '#FFE6A8'], coldwave: ['#8FC4EA', '#E6F3FB']
  };
  var NIGHT = ['#1C2A4A', '#3E5379'];
  function skyGrad(id, kind, night) { var c = night ? NIGHT : (SKY[kind] || SKY.clear); return '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[1] + '"/></linearGradient>'; }
  function cloud(x, y, s, fill, op) {
    return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')" opacity="' + (op == null ? 1 : op) + '"><path d="M-90,30 C-110,30 -112,2 -88,-2 C-86,-30 -48,-38 -32,-18 C-20,-48 30,-50 40,-14 C62,-26 96,-10 88,16 C104,20 102,30 90,30Z" fill="' + fill + '"/>' +
      '<path d="M-90,30 L90,30 C80,36 -80,36 -90,30Z" fill="#000" opacity=".06"/></g>';
  }
  function sun(x, y, r, hot) {
    var rays = '';
    for (var i = 0; i < 12; i++) { var a = i * 30 * Math.PI / 180; rays += '<line x1="' + (Math.cos(a) * (r + 14)).toFixed(1) + '" y1="' + (Math.sin(a) * (r + 14)).toFixed(1) + '" x2="' + (Math.cos(a) * (r + 40)).toFixed(1) + '" y2="' + (Math.sin(a) * (r + 40)).toFixed(1) + '"/>'; }
    return '<g transform="translate(' + x + ',' + y + ')"><circle r="' + (r + 60) + '" fill="' + (hot ? '#FFB347' : '#FFF4B0') + '" opacity=".35" class="du-glow"/>' +
      '<g class="du-rays" stroke="' + (hot ? '#FF8A2A' : '#FFD54A') + '" stroke-width="9" stroke-linecap="round">' + rays + '</g>' +
      '<circle r="' + r + '" fill="' + (hot ? '#FF9F2E' : '#FFD84D') + '" stroke="' + (hot ? '#E2711A' : '#F2B728') + '" stroke-width="5"/></g>';
  }
  function moon(x, y) { return '<g transform="translate(' + x + ',' + y + ')"><circle r="40" fill="#FFF3C4"/><circle r="40" cx="18" cy="-8" fill="' + NIGHT[0] + '"/></g>'; }

  // ── 나무(계절) ──
  function tree(x, y, s, season, snow) {
    var trunk = '<path d="M-10,0 L-7,-90 C-30,-110 -40,-130 -36,-150 M-7,-90 L-3,-140 M-3,-112 C14,-128 30,-140 34,-160 M-6,-60 C-24,-70 -40,-74 -52,-88" stroke="#6B4A33" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M-12,0 L-8,-92 L4,-92 L10,0Z" fill="#6B4A33"/>';
    var crown = '';
    var col = { spring: ['#F7B7C8', '#F59AB4'], summer: ['#5DAF5A', '#3F8F44'], autumn: ['#F0A64A', '#D9702E'], winter: null }[season];
    if (col) crown = '<g><circle cx="-34" cy="-130" r="46" fill="' + col[1] + '"/><circle cx="30" cy="-138" r="50" fill="' + col[1] + '"/><circle cx="-2" cy="-176" r="54" fill="' + col[0] + '"/><circle cx="-40" cy="-160" r="34" fill="' + col[0] + '"/><circle cx="38" cy="-170" r="36" fill="' + col[0] + '"/></g>';
    var sn = snow ? '<path d="M-48,-90 q8,-6 16,0 M-40,-152 q8,-6 16,0 M24,-162 q8,-6 16,0 M-14,-118 q8,-6 14,0" stroke="#FFF" stroke-width="8" stroke-linecap="round" fill="none"/>' + (col ? '<path d="M-60,-190 C-20,-240 30,-236 60,-196 C30,-206 -20,-210 -60,-190Z" fill="#FFF"/>' : '') : '';
    return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')">' + trunk + crown + sn + '</g>';
  }

  // ── 창밖 풍경 1060×750 ──
  function windowView(S, season) {
    var k = S.kind, night = S.night, snow = k === 'snow' || k === 'coldwave' && season === 'winter';
    var wet = k === 'rain' || k === 'heavy' || k === 'thunder';
    var o = '<svg class="du-view" viewBox="0 0 1060 750" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' + skyGrad('dwSky', k, night) +
      '<linearGradient id="dwGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + (snow ? '#F4F7FA' : wet ? '#B9A989' : '#E3CFA6') + '"/><stop offset="1" stop-color="' + (snow ? '#DCE5EE' : wet ? '#9C8D70' : '#D1B98C') + '"/></linearGradient></defs>' +
      '<rect width="1060" height="750" fill="url(#dwSky)"/>';
    if (night) o += moon(860, 120) + '<g fill="#FFF">' + [[120, 80], [300, 140], [520, 60], [700, 170], [960, 220], [420, 200]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3"/>'; }).join('') + '</g>';
    else if (k === 'clear' || k === 'heat' || k === 'coldwave') o += sun(830, 140, k === 'heat' ? 70 : 56, k === 'heat');
    else if (k === 'cloudy') o += sun(860, 120, 50, false);
    // 구름
    var cl = { clear: [], wind: [[180, 110, 1.1, '#FFF', 1], [520, 80, .9, '#F2F6F9', .95], [880, 150, 1, '#FFF', .95]], heat: [], coldwave: [[200, 120, .7, '#FFF', .9]], cloudy: [[220, 130, 1, '#FFF', 1], [600, 90, .8, '#FFF', .95], [980, 210, .7, '#F4F7FA', 1]],
      overcast: [[160, 110, 1.3, '#E3E7EA', 1], [520, 80, 1.5, '#D6DBDF', 1], [900, 120, 1.3, '#E0E4E7', 1], [340, 190, 1.1, '#CDD3D8', 1], [760, 210, 1.2, '#C8CED3', 1]],
      rain: [[160, 100, 1.4, '#9BA6B0', 1], [520, 70, 1.6, '#8D98A3', 1], [900, 110, 1.4, '#95A0AA', 1], [340, 180, 1.2, '#848F9A', 1], [760, 200, 1.3, '#7F8A95', 1]],
      heavy: [[160, 100, 1.5, '#7D8893', 1], [520, 70, 1.7, '#6E7984', 1], [900, 110, 1.5, '#76818C', 1], [340, 180, 1.3, '#66717C', 1], [760, 200, 1.4, '#616C77', 1]],
      thunder: [[160, 100, 1.5, '#5E6676', 1], [520, 70, 1.7, '#525A6A', 1], [900, 110, 1.5, '#5A6272', 1], [340, 180, 1.3, '#4A5262', 1], [760, 200, 1.4, '#465060', 1]],
      snow: [[160, 100, 1.4, '#E9EDF1', 1], [520, 70, 1.6, '#DEE3E8', 1], [900, 110, 1.4, '#E4E8EC', 1], [340, 180, 1.2, '#D5DBE1', 1]],
      fog: [[300, 140, 1.4, '#F2F4F4', .8], [800, 120, 1.4, '#F2F4F4', .8]], dust: [[300, 140, 1.2, '#E4DCCB', .9], [800, 110, 1.1, '#E4DCCB', .9]], yellowdust: [[300, 140, 1.2, '#F0DFB4', .9], [800, 110, 1.1, '#F0DFB4', .9]] }[k] || [];
    o += '<g class="du-clouds">' + cl.map(function (c) { return cloud(c[0], c[1], c[2], night ? '#55627E' : c[3], c[4]); }).join('') + '</g>';
    // 관악산 · 아파트
    o += '<path d="M0,420 L120,330 L210,370 L330,250 L420,300 L520,220 L640,320 L760,280 L880,350 L1060,300 L1060,470 L0,470Z" fill="' + (night ? '#2E3E5E' : snow ? '#C9D5E0' : '#93AFC0') + '" opacity=".85"/>' +
      (snow ? '<path d="M300,276 L330,250 L356,270 L340,268 L328,280Z M496,240 L520,220 L548,244 L530,240 L518,252Z" fill="#FFF"/>' : '');
    var bx = [[40, 360, 120, 140], [190, 330, 90, 170], [690, 340, 110, 160], [830, 370, 150, 130], [990, 350, 80, 150]];
    o += bx.map(function (b) {
      var w = '', c = night ? '#FFE08A' : '#C6D6E2';
      for (var yy = b[1] + 16; yy < b[1] + b[3] - 10; yy += 26) for (var xx = b[0] + 12; xx < b[0] + b[2] - 10; xx += 24) w += '<rect x="' + xx + '" y="' + yy + '" width="12" height="12" fill="' + c + '" opacity="' + (night ? .8 : .9) + '"/>';
      return '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '" fill="' + (night ? '#46557A' : '#E9E4DA') + '"/>' + w;
    }).join('');
    // 운동장 · 담장 · 나무
    o += '<rect y="470" width="1060" height="280" fill="url(#dwGround)"/>';
    o += '<g>' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (i) { return '<rect x="' + (i * 100) + '" y="470" width="96" height="40" fill="#B5523F"/><rect x="' + (i * 100) + '" y="466" width="96" height="8" fill="#DCD6C8"/>'; }).join('') +
      '<g stroke="#5C6B73" stroke-width="4">' + Array.apply(null, Array(54)).map(function (_, i) { return '<line x1="' + (i * 20) + '" y1="466" x2="' + (i * 20) + '" y2="420"/>'; }).join('') + '<line x1="0" y1="424" x2="1060" y2="424"/></g></g>';
    if (snow) o += '<path d="M0,466 L1060,466 L1060,474 C800,480 300,480 0,474Z" fill="#FFF"/>';
    o += tree(130, 640, 1.25, season, snow) + tree(930, 660, 1.4, season, snow) + tree(560, 560, .8, season, snow);
    if (wet) o += '<ellipse cx="420" cy="690" rx="120" ry="16" fill="#8FA4B5" opacity=".6"/><ellipse cx="760" cy="640" rx="80" ry="11" fill="#8FA4B5" opacity=".55"/>';
    if (snow) o += '<path d="M0,700 C200,680 400,690 600,676 C800,664 950,684 1060,672 L1060,750 L0,750Z" fill="#FFF"/>';
    if (k === 'heat') o += '<rect y="470" width="1060" height="280" fill="#FFB347" opacity=".14"/>';
    o += '</svg>';
    return o;
  }

  // ── 밖으로 나간 장면(학교 현관 앞) 1920×1080 ──
  function outside(S, season) {
    var k = S.kind, night = S.night, snow = k === 'snow' || (k === 'coldwave' && season === 'winter'), wet = k === 'rain' || k === 'heavy' || k === 'thunder';
    var o = '<svg class="du-out-bg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' + skyGrad('doSky', k, night) +
      '<linearGradient id="doPave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + (snow ? '#EEF2F6' : wet ? '#9EA3A6' : '#CFCDC6') + '"/><stop offset="1" stop-color="' + (snow ? '#FFFFFF' : wet ? '#868B8F' : '#BDBAB2') + '"/></linearGradient></defs>' +
      '<rect width="1920" height="1080" fill="url(#doSky)"/>';
    if (night) o += moon(1660, 110);
    else if (k === 'clear' || k === 'heat' || k === 'coldwave') o += sun(1640, 120, k === 'heat' ? 76 : 60, k === 'heat');
    var cc = { cloudy: '#FFFFFF', overcast: '#D9DEE2', rain: '#8E99A4', heavy: '#717C87', thunder: '#525A6A', snow: '#E1E6EB', fog: '#F0F2F2', dust: '#E2D9C6', yellowdust: '#EEDCAE' }[k];
    if (cc) o += '<g class="du-clouds">' + cloud(260, 110, 1.6, night ? '#55627E' : cc, 1) + cloud(820, 80, 1.9, night ? '#55627E' : cc, 1) + cloud(1380, 120, 1.6, night ? '#55627E' : cc, 1) + '</g>';
    // 건물(벽돌 · 창문 · 베이지 기둥 · 초록 차양)
    var brick = '#A8453A', win = night ? '#FFE3A0' : '#BFD3DF';
    o += '<rect x="0" y="230" width="1920" height="520" fill="' + brick + '"/><rect x="0" y="222" width="1920" height="14" fill="#E7E1D3"/><rect x="0" y="246" width="1920" height="8" fill="#D9473A"/>';
    for (var r2 = 0; r2 < 2; r2++) for (var c2 = 0; c2 < 9; c2++) {
      var wx = 40 + c2 * 215, wy = 280 + r2 * 150;
      if (c2 >= 3 && c2 <= 5) continue;
      o += '<rect x="' + (wx - 8) + '" y="' + (wy - 8) + '" width="166" height="106" fill="#8E3A30"/><rect x="' + wx + '" y="' + wy + '" width="150" height="90" fill="' + win + '"/>' +
        '<path d="M' + (wx + 50) + ',' + wy + 'v90M' + (wx + 100) + ',' + wy + 'v90M' + wx + ',' + (wy + 45) + 'h150" stroke="#3E4A52" stroke-width="5"/><rect x="' + (wx - 10) + '" y="' + (wy + 94) + '" width="170" height="8" fill="#E7E1D3"/>';
    }
    o += '<rect x="650" y="190" width="620" height="70" fill="#DCD6C8" stroke="#BDB5A3" stroke-width="3"/>' +
      '<rect x="660" y="260" width="70" height="490" fill="#DCD6C8"/><rect x="1190" y="260" width="70" height="490" fill="#DCD6C8"/>' +
      '<rect x="0" y="560" width="1920" height="56" rx="10" fill="#4E9E86"/><rect x="0" y="566" width="1920" height="8" fill="#7CC0AA"/>' +
      '<rect x="740" y="616" width="440" height="134" fill="#3A3F4A"/><rect x="790" y="636" width="160" height="114" fill="#8FA8A8" opacity=".7"/><rect x="970" y="636" width="160" height="114" fill="#8FA8A8" opacity=".7"/>' +
      '<g fill="#F3E6B0">' + [800, 900, 1020, 1120].map(function (x) { return '<ellipse cx="' + x + '" cy="626" rx="22" ry="5"/>'; }).join('') + '</g>';
    if (snow) o += '<path d="M0,556 L1920,556 L1920,566 C1500,574 400,574 0,566Z" fill="#FFF"/><path d="M650,186 L1270,186 L1270,196 L650,196Z" fill="#FFF"/>';
    if (k === 'coldwave') { var ic = ''; for (var q = 0; q < 30; q++) { var ix = 20 + q * 64; ic += '<path d="M' + ix + ',616 l8,' + (18 + (q * 7) % 22) + ' l8,-' + (18 + (q * 7) % 22) + 'Z" fill="#E6F4FF" stroke="#B9DAF0" stroke-width="2"/>'; } o += ic; }
    // 화분 · 보도
    o += [520, 1360].map(function (x) { return '<path d="M' + (x - 34) + ',708 L' + (x + 34) + ',708 L' + (x + 26) + ',752 L' + (x - 26) + ',752Z" fill="#C27A52"/>' + (season === 'winter' ? '<path d="M' + (x - 20) + ',708 l8,-30 M' + x + ',708 l0,-40 M' + (x + 20) + ',708 l-6,-28" stroke="#6B4A33" stroke-width="5"/>' : '<circle cx="' + x + '" cy="684" r="34" fill="' + (season === 'autumn' ? '#E59A45' : '#5DAF5A') + '"/>'); }).join('');
    o += '<rect y="750" width="1920" height="330" fill="url(#doPave)"/>';
    o += '<g stroke="' + (snow ? '#DDE5EC' : '#A9A69E') + '" stroke-width="3">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (i) { var x = -600 + i * 260; return '<line x1="' + (960 + (x - 960) * .45) + '" y1="750" x2="' + x + '" y2="1080"/>'; }).join('') + '<line x1="0" y1="830" x2="1920" y2="830"/><line x1="0" y1="940" x2="1920" y2="940"/></g>';
    if (wet) o += '<ellipse cx="560" cy="980" rx="190" ry="26" fill="#7E95A8" opacity=".55"/><ellipse cx="1500" cy="900" rx="150" ry="20" fill="#7E95A8" opacity=".5"/><ellipse cx="1160" cy="1030" rx="120" ry="16" fill="#7E95A8" opacity=".5"/>';
    if (snow) o += '<path d="M0,820 C300,800 600,815 960,800 C1300,788 1600,810 1920,796 L1920,1080 L0,1080Z" fill="#FFF" opacity=".9"/>';
    if (k === 'heat') o += '<rect y="750" width="1920" height="330" fill="#FFB347" opacity=".16"/>';
    o += '</svg>';
    return o;
  }

  // ── 현관 1920×1080 (문 · 매트 · 가구 바탕) ──
  function entrance(S) {
    var k = S ? S.kind : 'clear', night = S && S.night;
    var c = night ? NIGHT : (SKY[k] || SKY.clear);
    var o = '<svg class="du-ent-bg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' +
      '<linearGradient id="deWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7F0E4"/><stop offset="1" stop-color="#EFE5D3"/></linearGradient>' +
      '<linearGradient id="deFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D8B587"/><stop offset="1" stop-color="#C79D6C"/></linearGradient>' +
      '<linearGradient id="deDoorSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[1] + '"/></linearGradient></defs>' +
      '<rect width="1920" height="1080" fill="url(#deWall)"/>' +
      '<rect y="640" width="1920" height="14" fill="#C9B79B"/><rect y="654" width="1920" height="300" fill="#E4EDE6"/>' +
      '<rect y="940" width="1920" height="140" fill="url(#deFloor)"/>' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return '<line x1="' + (i * 260) + '" y1="940" x2="' + (i * 260 - 80) + '" y2="1080" stroke="#B68A5A" stroke-width="3"/>'; }).join('') +
      '<rect y="932" width="1920" height="12" fill="#B08A63"/>';
    // 현관문(위쪽 유리로 오늘 하늘이 보여요)
    o += '<rect x="110" y="120" width="480" height="822" rx="8" fill="#8A6A4E"/><rect x="132" y="140" width="436" height="802" fill="#B78D63"/>' +
      '<rect x="166" y="176" width="368" height="300" rx="8" fill="url(#deDoorSky)" stroke="#6E5038" stroke-width="10"/>' +
      '<path d="M350,176 v300 M166,326 h368" stroke="#6E5038" stroke-width="8"/>' +
      '<rect x="166" y="520" width="368" height="360" rx="10" fill="none" stroke="#9C7651" stroke-width="6"/>' +
      '<rect x="500" y="560" width="22" height="90" rx="10" fill="#E2C35A" stroke="#9E8230" stroke-width="3"/>' +
      '<ellipse cx="350" cy="1010" rx="300" ry="40" fill="#5E8C7A"/><ellipse cx="350" cy="1004" rx="270" ry="30" fill="#77A893"/>' +
      '';
    o += '</svg>';
    return o;
  }
  // 가구 칸 바탕(칸 크기에 맞춰 늘어나요) — 옷걸이 · 옷 서랍 · 신발장 · 우산꽂이 · 소품 바구니
  var FURN = {
    rack: '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect x="0" y="6" width="100" height="5" rx="2.5" fill="#9C7651"/><rect x="1" y="3" width="3" height="11" rx="1.5" fill="#7C5A3E"/><rect x="96" y="3" width="3" height="11" rx="1.5" fill="#7C5A3E"/></svg>',
    drawer: '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect x="0" y="14" width="100" height="86" rx="3" fill="#E9D3B2"/><rect x="0" y="10" width="100" height="8" rx="2" fill="#C99A6B"/><rect x="3" y="58" width="94" height="38" rx="2" fill="#DDBF96"/><rect x="44" y="74" width="12" height="4" rx="2" fill="#9C7651"/></svg>',
    shoes: '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect x="0" y="10" width="100" height="90" rx="3" fill="#C9A27A"/><rect x="0" y="8" width="100" height="6" rx="2" fill="#9C7651"/><rect x="4" y="18" width="92" height="76" rx="2" fill="#F3E4CC"/><rect x="4" y="86" width="92" height="4" fill="#C9A27A"/></svg>',
    stand: '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M20,40 L80,40 L74,98 L26,98Z" fill="#6E8FA8"/><rect x="16" y="36" width="68" height="8" rx="3" fill="#56778F"/></svg>',
    basket: '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M1,14 L99,14 L95,99 L5,99Z" fill="#D6A867"/><path d="M1,14 L99,14 L99,20 L1,20Z" fill="#B9853F"/>' +
      [30, 46, 62, 78].map(function (y) { return '<path d="M3,' + y + ' L97,' + y + '" stroke="#C08E4E" stroke-width="1.6"/>'; }).join('') + [12, 26, 40, 54, 68, 82].map(function (x) { return '<path d="M' + x + ',20 L' + (x - 1) + ',99" stroke="#C08E4E" stroke-width="1"/>'; }).join('') + '</svg>'
  };
  var HANGER = '<svg class="du-hanger" viewBox="0 0 120 50" aria-hidden="true"><path d="M60,4 C68,4 70,14 62,18 L60,20 L10,44 L110,44 L60,20" fill="none" stroke="#6B7A85" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></svg>';

  // ── 날씨 움직임(HTML) ──
  function fx(kind, opts) {
    opts = opts || {};
    var R = rnd(opts.seed || 11), h = '', i, n;
    function streaks(n, cls, len) { var s = ''; for (var j = 0; j < n; j++) s += '<i class="' + cls + '" style="left:' + (R() * 104 - 2).toFixed(1) + '%;top:' + (R() * 100).toFixed(1) + '%;animation-delay:-' + (R() * 2).toFixed(2) + 's;animation-duration:' + (len * (0.75 + R() * 0.5)).toFixed(2) + 's;opacity:' + (0.5 + R() * 0.5).toFixed(2) + '"></i>'; return s; }
    if (kind === 'rain' || kind === 'heavy' || kind === 'thunder') h += '<div class="du-rain' + (kind !== 'rain' ? ' heavy' : '') + '">' + streaks(kind === 'rain' ? 70 : 120, 'r', kind === 'rain' ? 0.9 : 0.6) + '</div>';
    if (kind === 'thunder') h += '<div class="du-flash"></div><svg class="du-bolt" viewBox="0 0 100 200" aria-hidden="true"><path d="M58,0 L22,96 L48,96 L30,200 L80,80 L52,80 L72,0Z" fill="#FFE66B" stroke="#F2B728" stroke-width="4" stroke-linejoin="round"/></svg>';
    if (kind === 'snow' || (kind === 'coldwave' && opts.flurry)) { n = kind === 'snow' ? 70 : 18; var s = ''; for (i = 0; i < n; i++) { var z = 8 + R() * 14; s += '<i class="s" style="left:' + (R() * 100).toFixed(1) + '%;top:' + (R() * 100).toFixed(1) + '%;width:' + z.toFixed(0) + 'px;height:' + z.toFixed(0) + 'px;animation-delay:-' + (R() * 8).toFixed(2) + 's;animation-duration:' + (6 + R() * 5).toFixed(2) + 's"></i>'; } h += '<div class="du-snow">' + s + '</div>'; }
    if (kind === 'wind') {   // 바람: 굵은 바람 줄 + 날아가는 나뭇잎(transform 만 움직여요)
      var wv = '', lc = ['#E08A3C', '#D9A441', '#7DAA57', '#C8643C'];
      for (i = 0; i < 6; i++) wv += '<svg class="g" style="top:' + (6 + i * 15 + R() * 6).toFixed(0) + '%;animation-delay:-' + (i * .62 + R() * .3).toFixed(2) + 's" viewBox="0 0 420 70" aria-hidden="true"><path d="M4,40 H300 C350,40 352,8 324,8 C304,8 302,30 320,30 M60,58 H236" fill="none" stroke="#FFF" stroke-width="9" stroke-linecap="round" opacity=".88"/></svg>';
      for (i = 0; i < 12; i++) wv += '<i class="l" style="top:' + (8 + R() * 84).toFixed(0) + '%;--l:' + lc[i % 4] + ';animation-delay:-' + (R() * 3.4).toFixed(2) + 's;animation-duration:' + (2.6 + R() * 1.6).toFixed(2) + 's"></i>';
      h += '<div class="du-wind">' + wv + '</div>';
    }
    if (kind === 'fog') h += '<div class="du-fog"><i></i><i></i><i></i></div>';
    if (kind === 'dust' || kind === 'yellowdust') { var d = ''; for (i = 0; i < 70; i++) d += '<i style="left:' + (R() * 100).toFixed(1) + '%;top:' + (R() * 100).toFixed(1) + '%;animation-delay:-' + (R() * 9).toFixed(2) + 's;width:' + (4 + R() * 7).toFixed(0) + 'px;height:' + (4 + R() * 7).toFixed(0) + 'px"></i>'; h += '<div class="du-dust' + (kind === 'yellowdust' ? ' yellow' : '') + '">' + d + '</div>'; }
    if (kind === 'heat') h += '<div class="du-heat"><i></i><i></i><i></i><i></i><i></i></div>';
    if (kind === 'coldwave' && opts.frost) h += frost();
    if (opts.glass && (kind === 'rain' || kind === 'heavy' || kind === 'thunder')) { var g = ''; for (i = 0; i < 26; i++) g += '<i style="left:' + (R() * 96).toFixed(1) + '%;top:' + (R() * 90).toFixed(1) + '%;width:' + (8 + R() * 10).toFixed(0) + 'px;height:' + (11 + R() * 14).toFixed(0) + 'px;animation-delay:-' + (R() * 6).toFixed(1) + 's"></i>'; h += '<div class="du-glass">' + g + '</div>'; }
    return h;
  }
  function frost() {
    function corner(t) { return '<svg class="du-frost ' + t + '" viewBox="0 0 200 200" aria-hidden="true"><g stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" fill="none" opacity=".9"><path d="M0,0 L120,120 M30,30 L60,10 M30,30 L10,60 M60,60 L100,40 M60,60 L40,100 M90,90 L120,80 M90,90 L80,120"/><path d="M0,40 L70,80 M40,0 L80,70" opacity=".6"/></g><path d="M0,0 L200,0 C120,30 60,70 0,200Z" fill="#FFFFFF" opacity=".28"/></svg>'; }
    return corner('tl') + corner('tr') + corner('bl') + corner('br');
  }

  // ── 소품(캐릭터 그림에 그 층이 없을 때) — 580×920 판 좌표(머리 가운데 290,225 · 손 202,605 / 378,605 · 발 888) ──
  var A = { head: [290, 225], top: [290, 136], eyes: [290, 238], mouth: [290, 282], neck: [290, 330], handL: [202, 605], handR: [378, 605], feet: 888, chest: [290, 430] };
  function setAnchors(a) { if (a) Object.keys(a).forEach(function (k) { A[k] = a[k]; }); }
  var OL = '#43291D';
  function prop(item, who) {
    var hx = A.head[0], hy = A.head[1], R = A.handR, L = A.handL, f = A.feet, s = '';
    switch (item) {
      case 'umbrella': s = '<g><path d="M' + R[0] + ',' + R[1] + ' L' + R[0] + ',70" stroke="#5A4636" stroke-width="7"/><path d="M' + R[0] + ',' + R[1] + ' c0,22 -26,22 -26,4" stroke="#5A4636" stroke-width="7" fill="none" stroke-linecap="round"/>' +
        '<path d="M' + (R[0] - 210) + ',112 C' + (R[0] - 190) + ',-20 ' + (R[0] + 190) + ',-20 ' + (R[0] + 210) + ',112 C' + (R[0] + 160) + ',92 ' + (R[0] + 120) + ',92 ' + (R[0] + 70) + ',112 C' + (R[0] + 30) + ',92 ' + (R[0] - 30) + ',92 ' + (R[0] - 70) + ',112 C' + (R[0] - 120) + ',92 ' + (R[0] - 160) + ',92 ' + (R[0] - 210) + ',112Z" fill="' + (who === 'm' ? '#2F5D9E' : who === 'j' ? '#F07C6C' : '#3E8EDE') + '" stroke="' + OL + '" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M' + (R[0] - 70) + ',112 C' + (R[0] - 60) + ',40 ' + (R[0] - 20) + ',8 ' + R[0] + ',4 M' + (R[0] + 70) + ',112 C' + (R[0] + 60) + ',40 ' + (R[0] + 20) + ',8 ' + R[0] + ',4" stroke="' + OL + '" stroke-width="3" fill="none" opacity=".5"/></g>'; break;
      case 'mask': s = '<path d="M' + (hx - 46) + ',' + (A.mouth[1] - 22) + ' C' + (hx - 20) + ',' + (A.mouth[1] - 30) + ' ' + (hx + 20) + ',' + (A.mouth[1] - 30) + ' ' + (hx + 46) + ',' + (A.mouth[1] - 22) + ' L' + (hx + 40) + ',' + (A.mouth[1] + 18) + ' C' + (hx + 14) + ',' + (A.mouth[1] + 30) + ' ' + (hx - 14) + ',' + (A.mouth[1] + 30) + ' ' + (hx - 40) + ',' + (A.mouth[1] + 18) + 'Z" fill="#FFFFFF" stroke="' + OL + '" stroke-width="3"/><path d="M' + (hx - 46) + ',' + (A.mouth[1] - 18) + ' L' + (hx - 70) + ',' + (A.mouth[1] - 40) + ' M' + (hx + 46) + ',' + (A.mouth[1] - 18) + ' L' + (hx + 70) + ',' + (A.mouth[1] - 40) + '" stroke="#DADADA" stroke-width="4"/><path d="M' + (hx - 34) + ',' + (A.mouth[1] - 6) + ' h68 M' + (hx - 34) + ',' + (A.mouth[1] + 6) + ' h68" stroke="#D5DCE3" stroke-width="3"/>'; break;
      case 'sunglasses': s = '<g fill="#2D3440" stroke="' + OL + '" stroke-width="3"><rect x="' + (hx - 60) + '" y="' + (A.eyes[1] - 16) + '" width="50" height="32" rx="12"/><rect x="' + (hx + 10) + '" y="' + (A.eyes[1] - 16) + '" width="50" height="32" rx="12"/></g><path d="M' + (hx - 10) + ',' + (A.eyes[1] - 6) + ' h20" stroke="' + OL + '" stroke-width="4"/><path d="M' + (hx - 50) + ',' + (A.eyes[1] - 8) + ' l14,-4" stroke="#8FA3B8" stroke-width="4" stroke-linecap="round"/>'; break;
      case 'sunhat': s = '<ellipse cx="' + hx + '" cy="' + (A.top[1] + 40) + '" rx="120" ry="26" fill="#F2D28A" stroke="' + OL + '" stroke-width="3.5"/><path d="M' + (hx - 70) + ',' + (A.top[1] + 40) + ' C' + (hx - 70) + ',' + (A.top[1] - 34) + ' ' + (hx + 70) + ',' + (A.top[1] - 34) + ' ' + (hx + 70) + ',' + (A.top[1] + 40) + 'Z" fill="#F7DE9E" stroke="' + OL + '" stroke-width="3.5"/><path d="M' + (hx - 68) + ',' + (A.top[1] + 22) + ' C' + (hx - 20) + ',' + (A.top[1] + 30) + ' ' + (hx + 20) + ',' + (A.top[1] + 30) + ' ' + (hx + 68) + ',' + (A.top[1] + 22) + '" stroke="#E5584F" stroke-width="10" fill="none"/>'; break;
      case 'earmuffs': s = '<path d="M' + (hx - 76) + ',' + (hy + 4) + ' C' + (hx - 80) + ',' + (A.top[1] - 30) + ' ' + (hx + 80) + ',' + (A.top[1] - 30) + ' ' + (hx + 76) + ',' + (hy + 4) + '" stroke="#C04E73" stroke-width="12" fill="none"/><circle cx="' + (hx - 72) + '" cy="' + (hy + 10) + '" r="30" fill="#F59AB4" stroke="' + OL + '" stroke-width="3"/><circle cx="' + (hx + 72) + '" cy="' + (hy + 10) + '" r="30" fill="#F59AB4" stroke="' + OL + '" stroke-width="3"/>'; break;
      case 'scarf': s = '<path d="M' + (A.neck[0] - 58) + ',' + (A.neck[1] - 6) + ' C' + (A.neck[0] - 30) + ',' + (A.neck[1] + 22) + ' ' + (A.neck[0] + 30) + ',' + (A.neck[1] + 22) + ' ' + (A.neck[0] + 58) + ',' + (A.neck[1] - 6) + ' L' + (A.neck[0] + 60) + ',' + (A.neck[1] + 22) + ' C' + (A.neck[0] + 30) + ',' + (A.neck[1] + 48) + ' ' + (A.neck[0] - 30) + ',' + (A.neck[1] + 48) + ' ' + (A.neck[0] - 60) + ',' + (A.neck[1] + 22) + 'Z" fill="#E5584F" stroke="' + OL + '" stroke-width="3.5"/><path d="M' + (A.neck[0] + 22) + ',' + (A.neck[1] + 30) + ' l10,110 l36,-6 l-14,-108Z" fill="#E5584F" stroke="' + OL + '" stroke-width="3.5"/><path d="M' + (A.neck[0] + 30) + ',' + (A.neck[1] + 128) + ' l2,16 M' + (A.neck[0] + 44) + ',' + (A.neck[1] + 126) + ' l2,16 M' + (A.neck[0] + 58) + ',' + (A.neck[1] + 124) + ' l2,16" stroke="#B83A33" stroke-width="4"/>'; break;
      case 'gloves': s = [L, R].map(function (p) { return '<path d="M' + (p[0] - 18) + ',' + (p[1] - 30) + ' L' + (p[0] + 18) + ',' + (p[1] - 30) + ' C' + (p[0] + 28) + ',' + (p[1] + 10) + ' ' + (p[0] + 20) + ',' + (p[1] + 44) + ' ' + p[0] + ',' + (p[1] + 46) + ' C' + (p[0] - 20) + ',' + (p[1] + 44) + ' ' + (p[0] - 28) + ',' + (p[1] + 10) + ' ' + (p[0] - 18) + ',' + (p[1] - 30) + 'Z" fill="#3E8EDE" stroke="' + OL + '" stroke-width="3"/><rect x="' + (p[0] - 20) + '" y="' + (p[1] - 36) + '" width="40" height="12" rx="5" fill="#F7F3EA" stroke="' + OL + '" stroke-width="2.5"/>'; }).join(''); break;
      case 'fan': s = '<g transform="translate(' + R[0] + ',' + (R[1] - 10) + ') rotate(-20)"><rect x="-5" y="-10" width="10" height="80" rx="4" fill="#B98A57"/><circle cx="0" cy="-60" r="56" fill="#9ED3F0" stroke="' + OL + '" stroke-width="3"/><path d="M-30,-70 q30,-30 60,0" stroke="#FFFFFF" stroke-width="6" fill="none"/></g>'; break;
      case 'drink': s = '<g transform="translate(' + R[0] + ',' + R[1] + ')"><path d="M-24,-56 L24,-56 L18,30 L-18,30Z" fill="#BFE8F7" stroke="' + OL + '" stroke-width="3"/><path d="M-21,-26 L21,-26 L18,30 L-18,30Z" fill="#7FD1F0"/><rect x="-14" y="-10" width="12" height="12" rx="2" fill="#FFF" opacity=".8"/><path d="M6,-56 L14,-92" stroke="#E5584F" stroke-width="6" stroke-linecap="round"/></g>'; break;
      case 'handwarmer': s = '<g transform="translate(' + R[0] + ',' + R[1] + ')"><rect x="-30" y="-24" width="60" height="44" rx="10" fill="#F2A65A" stroke="' + OL + '" stroke-width="3"/><path d="M-12,-36 q6,-10 0,-20 M4,-36 q6,-10 0,-20" stroke="#F06A4A" stroke-width="4" fill="none" stroke-linecap="round"/><text x="0" y="6" font-size="20" text-anchor="middle" fill="#7A3E10" font-family="Jua, sans-serif">핫팩</text></g>'; break;
      case 'vest': s = '<path d="M' + (A.chest[0] - 92) + ',' + (A.neck[1] + 26) + ' L' + (A.chest[0] - 30) + ',' + (A.neck[1] + 10) + ' L' + A.chest[0] + ',' + (A.neck[1] + 80) + ' L' + (A.chest[0] + 30) + ',' + (A.neck[1] + 10) + ' L' + (A.chest[0] + 92) + ',' + (A.neck[1] + 26) + ' L' + (A.chest[0] + 96) + ',' + (A.neck[1] + 210) + ' L' + (A.chest[0] - 96) + ',' + (A.neck[1] + 210) + 'Z" fill="#C8F03C" opacity=".92" stroke="' + OL + '" stroke-width="3"/><path d="M' + (A.chest[0] - 94) + ',' + (A.neck[1] + 140) + ' h188 M' + (A.chest[0] - 94) + ',' + (A.neck[1] + 170) + ' h188" stroke="#E8ECEF" stroke-width="12"/>'; break;
      case 'boots': case 'winterboots':
        var col = item === 'boots' ? '#F2C230' : '#8C5A3C', top = item === 'boots' ? '#E0A800' : '#F3EBDD';
        s = [-1, 1].map(function (d) { var x = 290 + d * 28; return '<path d="M' + (x - 22) + ',' + (f - 96) + ' L' + (x + 22) + ',' + (f - 96) + ' L' + (x + 24) + ',' + (f - 18) + ' C' + (x + 24 + d * 18) + ',' + (f - 14) + ' ' + (x + 26 + d * 22) + ',' + f + ' ' + (x + 14 + d * 18) + ',' + (f + 6) + ' L' + (x - 24) + ',' + (f + 6) + 'Z" fill="' + col + '" stroke="' + OL + '" stroke-width="3"/><rect x="' + (x - 25) + '" y="' + (f - 104) + '" width="50" height="16" rx="6" fill="' + top + '" stroke="' + OL + '" stroke-width="2.5"/>'; }).join(''); break;
    }
    return s;
  }
  // 앞에 얹는 소품인지(우산은 머리 위라 맨 뒤 층이 아니라 맨 앞에 그려도 돼요)
  function propSvg(items, who, vb) { var b = items.map(function (k) { return prop(k, who); }).join(''); return b ? '<svg class="du-prop" viewBox="' + (vb || '0 0 580 920') + '" aria-hidden="true">' + b + '</svg>' : ''; }

  // ── 기분 표시(겹쳐 그려요) ──
  function mood(kind, vb) {
    var hx = A.head[0], hy = A.head[1], s = '';
    if (kind === 'cold') s = '<g class="du-m-cold"><path d="M' + (hx - 120) + ',' + (hy - 20) + ' q-14,14 0,28 q14,14 0,28 M' + (hx + 120) + ',' + (hy - 20) + ' q14,14 0,28 q-14,14 0,28 M' + (hx - 150) + ',' + (hy + 260) + ' q-14,14 0,28 q14,14 0,28 M' + (hx + 150) + ',' + (hy + 260) + ' q14,14 0,28 q-14,14 0,28" stroke="#5BA7E8" stroke-width="7" fill="none" stroke-linecap="round"/>' +
      '<g class="du-breath"><ellipse cx="' + (hx + 70) + '" cy="' + (A.mouth[1] + 4) + '" rx="26" ry="16" fill="#FFF" opacity=".85"/><ellipse cx="' + (hx + 110) + '" cy="' + (A.mouth[1] - 6) + '" rx="20" ry="13" fill="#FFF" opacity=".7"/></g>' +
      '<g fill="#BFE3FF" stroke="#7FB9E6" stroke-width="2">' + [[hx - 170, hy - 90], [hx + 170, hy - 70], [hx - 190, hy + 140], [hx + 190, hy + 160]].map(function (p) { return '<path d="M' + p[0] + ',' + (p[1] - 14) + ' L' + (p[0] + 4) + ',' + (p[1] - 4) + ' L' + (p[0] + 14) + ',' + p[1] + ' L' + (p[0] + 4) + ',' + (p[1] + 4) + ' L' + p[0] + ',' + (p[1] + 14) + ' L' + (p[0] - 4) + ',' + (p[1] + 4) + ' L' + (p[0] - 14) + ',' + p[1] + ' L' + (p[0] - 4) + ',' + (p[1] - 4) + 'Z"/>'; }).join('') + '</g></g>';
    else if (kind === 'wet') s = '<g class="du-m-wet" fill="#5FB1EC" stroke="#2F7FC0" stroke-width="2">' + [[hx - 60, hy - 70], [hx + 50, hy - 60], [hx - 80, hy + 30], [hx + 86, hy + 50], [hx - 110, hy + 220], [hx + 120, hy + 250], [hx - 30, hy + 400], [hx + 40, hy + 520]].map(function (p, i) { return '<path class="dr" style="animation-delay:-' + (i * .35).toFixed(2) + 's" d="M' + p[0] + ',' + (p[1] - 18) + ' C' + (p[0] + 10) + ',' + (p[1] - 2) + ' ' + (p[0] + 12) + ',' + (p[1] + 12) + ' ' + p[0] + ',' + (p[1] + 14) + ' C' + (p[0] - 12) + ',' + (p[1] + 12) + ' ' + (p[0] - 10) + ',' + (p[1] - 2) + ' ' + p[0] + ',' + (p[1] - 18) + 'Z"/>'; }).join('') + '</g><ellipse cx="' + A.chest[0] + '" cy="' + (A.feet + 10) + '" rx="170" ry="22" fill="#7FA9CC" opacity=".55"/>';
    else if (kind === 'hot') s = '<g class="du-m-hot" fill="#8FD3FF" stroke="#3E9AD8" stroke-width="2">' + [[hx - 86, hy - 40], [hx + 92, hy - 30], [hx + 104, hy + 40], [hx - 100, hy + 30]].map(function (p, i) { return '<path class="dr" style="animation-delay:-' + (i * .4).toFixed(2) + 's" d="M' + p[0] + ',' + (p[1] - 16) + ' C' + (p[0] + 9) + ',' + (p[1] - 2) + ' ' + (p[0] + 11) + ',' + (p[1] + 10) + ' ' + p[0] + ',' + (p[1] + 12) + ' C' + (p[0] - 11) + ',' + (p[1] + 10) + ' ' + (p[0] - 9) + ',' + (p[1] - 2) + ' ' + p[0] + ',' + (p[1] - 16) + 'Z"/>'; }).join('') + '</g><g stroke="#FF8A5B" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7" class="du-m-waves"><path d="M' + (hx - 160) + ',' + (hy - 100) + ' q10,-14 0,-28 q-10,-14 0,-28"/><path d="M' + (hx + 160) + ',' + (hy - 100) + ' q10,-14 0,-28 q-10,-14 0,-28"/></g>';
    else if (kind === 'dust' || kind === 'fog') s = '<g class="du-m-dust"><text x="' + (hx + 90) + '" y="' + (A.mouth[1] - 10) + '" font-size="44" fill="#7A6A55" font-family="Jua, sans-serif">' + (kind === 'dust' ? '콜록' : '?') + '</text><circle cx="' + (hx + 70) + '" cy="' + (A.mouth[1] + 10) + '" r="10" fill="#B9AE97" opacity=".8"/><circle cx="' + (hx + 92) + '" cy="' + (A.mouth[1] + 24) + '" r="7" fill="#B9AE97" opacity=".7"/></g>';
    else if (kind === 'happy') s = '<g class="du-m-happy">' + [[hx - 170, hy - 80, 1], [hx + 170, hy - 100, 1.2], [hx - 200, hy + 160, .8], [hx + 200, hy + 140, .9], [hx, A.top[1] - 70, 1]].map(function (p, i) { return '<path class="sp" style="animation-delay:-' + (i * .3).toFixed(2) + 's" transform="translate(' + p[0] + ',' + p[1] + ') scale(' + p[2] + ')" d="M0,-26 C4,-6 6,-4 26,0 C6,4 4,6 0,26 C-4,6 -6,4 -26,0 C-6,-4 -4,-6 0,-26Z" fill="#FFD54A" stroke="#F2A900" stroke-width="2"/>'; }).join('') + '</g>';
    return s ? '<svg class="du-mood" viewBox="' + (vb || '0 0 580 920') + '" aria-hidden="true">' + s + '</svg>' : '';
  }

  // ── 임시 실루엣(캐릭터 그림이 오기 전) — 같은 판 580×920, 같은 manifest 모양 ──
  function svgDoc(body) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 920">' + body + '</svg>'); }
  var SIL = '#9AA7B4', SIL2 = '#7F8C99';
  function phBase(girl) {
    return svgDoc((girl ? '<path d="M200,190 C190,300 200,360 214,372 L366,372 C380,360 390,300 380,190Z" fill="' + SIL2 + '"/>' : '') +
      '<rect x="270" y="300" width="40" height="60" fill="' + SIL + '"/><ellipse cx="290" cy="225" rx="68" ry="90" fill="' + SIL + '"/>' +
      '<path d="M222,214 C222,140 358,140 358,214 C340,180 240,180 222,214Z" fill="' + SIL2 + '"/>' +
      '<path d="M236,356 C226,420 226,480 230,540 L350,540 C354,480 354,420 344,356Z" fill="#C5CDD5"/>' +
      '<path d="M236,360 C214,380 200,460 196,560 L222,566 C226,480 236,420 250,390Z M344,360 C366,380 380,460 384,560 L358,566 C354,480 344,420 330,390Z" fill="' + SIL + '"/>' +
      '<circle cx="208" cy="584" r="22" fill="' + SIL + '"/><circle cx="372" cy="584" r="22" fill="' + SIL + '"/>' +
      '<path d="M232,536 L348,536 L352,640 L296,640 L290,600 L284,640 L228,640Z" fill="' + (girl ? '#B7A3B8' : '#8796AA') + '"/>' +
      '<rect x="244" y="636" width="36" height="236" rx="16" fill="' + SIL + '"/><rect x="300" y="636" width="36" height="236" rx="16" fill="' + SIL + '"/>' +
      '<ellipse cx="258" cy="880" rx="32" ry="13" fill="#6F7B87"/><ellipse cx="322" cy="880" rx="32" ry="13" fill="#6F7B87"/>' +
      '<circle cx="266" cy="232" r="7" fill="#556270"/><circle cx="314" cy="232" r="7" fill="#556270"/><path d="M274,270 Q290,284 306,270" stroke="#556270" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<text x="290" y="470" text-anchor="middle" font-size="26" fill="#55606B" font-family="sans-serif">임시</text>');
  }
  function phTorso(col, long, outer) {
    var w = outer ? 16 : 6;
    return svgDoc('<path d="M' + (236 - w) + ',' + (352 - w / 2) + ' C' + (224 - w) + ',420 ' + (224 - w) + ',480 ' + (228 - w) + ',' + (544 + (outer ? 40 : 0)) + ' L' + (352 + w) + ',' + (544 + (outer ? 40 : 0)) + ' C' + (356 + w) + ',480 ' + (356 + w) + ',420 ' + (344 + w) + ',' + (352 - w / 2) + 'Z" fill="' + col + '" stroke="#43291D" stroke-width="3"/>' +
      (long ? '<path d="M' + (236 - w) + ',358 C' + (212 - w) + ',380 ' + (198 - w) + ',460 ' + (194 - w) + ',560 L' + (224 + w) + ',566 C' + (228 + w) + ',480 ' + (238 + w) + ',420 252,392Z M' + (344 + w) + ',358 C' + (368 + w) + ',380 ' + (382 + w) + ',460 ' + (386 + w) + ',560 L' + (356 - w) + ',566 C' + (352 - w) + ',480 ' + (342 - w) + ',420 328,392Z" fill="' + col + '" stroke="#43291D" stroke-width="3"/>' : '') +
      (outer ? '<path d="M290,360 L290,584" stroke="#43291D" stroke-width="3"/>' : ''));
  }
  var PH_LAYERS = [
    { id: 'shorts', z: 20, d: svgDoc('<path d="M232,536 L348,536 L352,640 L296,640 L290,600 L284,640 L228,640Z" fill="#6C7FA0" stroke="#43291D" stroke-width="3"/>') },
    { id: 'pants', z: 21, d: svgDoc('<path d="M230,536 L350,536 L344,872 L300,872 L290,620 L280,872 L236,872Z" fill="#4F6487" stroke="#43291D" stroke-width="3"/>') },
    { id: 'tshirt', z: 30, d: phTorso('#F3EFE6', false) }, { id: 'longsleeve', z: 31, d: phTorso('#F3EFE6', true) },
    { id: 'cardigan', z: 40, d: phTorso('#F6BCD0', true, true) }, { id: 'windbreaker', z: 41, d: phTorso('#8FD06A', true, true) }, { id: 'padding', z: 42, d: phTorso('#2E3A57', true, true) }, { id: 'raincoat', z: 44, d: phTorso('#F7D34A', true, true) }
  ];
  var PLACEHOLDER = {
    placeholder: true, viewBox: '0 0 580 920',
    characters: { boy: { name: '율이', viewBox: '0 0 580 920', base: phBase(false), faces: {} }, girl: { name: '별이', viewBox: '0 0 580 920', base: phBase(true), faces: {} } },
    layers: PH_LAYERS.map(function (l) { return { id: l.id, z: l.z, files: { boy: l.d, girl: l.d } }; })
  };

  global.JMDressArt = { windowView: windowView, outside: outside, entrance: entrance, FURN: FURN, HANGER: HANGER, fx: fx, frost: frost, prop: prop, propSvg: propSvg, mood: mood, PLACEHOLDER: PLACEHOLDER, anchors: A, setAnchors: setAnchors, SKY: SKY };
})(window);
