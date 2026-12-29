/*
 * baebong-plate.js — 서울배봉초 전용 반 명패(복도 돌출형 명판 모양) · 이미지 없이 SVG 로 그려요
 * ----------------------------------------------------------------------------
 * ※ 이 파일은 배봉초(?school=baebong)일 때만 불러와요(js/school.js 가 학교가 배봉일 때만 넣어요). 정문(기본)에서는 내려받지도 실행되지도 않아요.
 *   그래도 한 번 더: JMSchool.id 가 baebong 이 아니면 아무것도 하지 않고 끝나요.
 * - js/class-plate.js 가 그리는 #classPlate 는 그대로 두고, 그린 뒤에 배봉 명판으로 바꿔 끼워요(MutationObserver).
 *   · 반을 정한 상태(그림/글씨 명패) → 흰 정사각 판 + 칸칸이 색 테두리 + 글자마다 색이 다른 굵은 기하학 글씨(「1학년 / 1반」)
 *   · 안내(우리 반을 입력해요)·교과 선생님·관리자·둘러보기 명패 → 같은 테두리 틀만 입혀요(글은 그대로)
 * - 글자는 SVG 선으로 직접 그려요(학 년 반 통 합 교 육 실 + 숫자). 그 밖의 글자는 굵은 글씨체로 대신해요.
 *   어떤 반 이름이든(1~6학년 1~3반, 통합교육실1·2, 특수학급…) 글자만 바꿔서 같은 모양으로 나와요.
 * - 책임 선생님 이름 카드는 그리지 않아요(개인정보). 점검용: 주소 뒤 ?bbplate=통합교육실1 (반 명패 자리에 그 이름으로 미리 보기, 저장 안 함)
 * - 쓰는 곳: window.JMBaebongPlate.svg(라벨) → SVG 글, .label(c) → 이름 나누기
 */
(function (W) {
  'use strict';
  if (!W.JMSchool || W.JMSchool.id !== 'baebong') return;
  var D = W.document;

  // 사진에서 뽑은 색(노출 보정)
  var C = { yellow: '#EFC65A', tan: '#C39A6B', lilac: '#C4BEE6', teal: '#5DB5B6', blue: '#2E5DB0', pink: '#D43A82', pinkL: '#F1B9D8', ink: '#2F58AA', num: '#C4306F' };
  var TXT = { blue: '#2F58AA', teal: '#55B0B2', tan: '#C39A6B', pink: '#C4306F' };

  // 테두리 띠(200x200 판, 띠 두께 9.5) — [시작, 끝, 색]
  var T = 9.5;
  var TOP = [[0, 29.7, 'yellow'], [29.7, 42.6, 'tan'], [42.6, 85.5, 'lilac'], [85.5, 109.3, 'teal'], [109.3, 122, 'blue'], [122, 200, 'yellow']];
  var RIGHT = [[T, 39, 'tan'], [39, 54.8, 'teal'], [54.8, 61, 'lilac'], [61, 86, 'blue'], [86, 103, 'pinkL'], [103, 118, 'yellow'], [118, 200 - T, 'teal']];
  var BOTTOM = [[0, 12, 'yellow'], [12, 38.5, 'teal'], [38.5, 160, 'pink'], [160, 183, 'pinkL'], [183, 200, 'teal']];
  var LEFT = [[T, 30, 'yellow'], [30, 53, 'lilac'], [53, 72.5, 'teal'], [72.5, 84, 'lilac'], [84, 117, 'tan'], [117, 125, 'lilac'], [125, 200 - T, 'yellow']];

  function frame() {
    var s = '<rect x="0" y="0" width="200" height="200" fill="#fff"/>';
    TOP.forEach(function (b) { s += '<rect x="' + b[0] + '" y="0" width="' + (b[1] - b[0]) + '" height="' + T + '" fill="' + C[b[2]] + '"/>'; });
    BOTTOM.forEach(function (b) { s += '<rect x="' + b[0] + '" y="' + (200 - T) + '" width="' + (b[1] - b[0]) + '" height="' + T + '" fill="' + C[b[2]] + '"/>'; });
    LEFT.forEach(function (b) { s += '<rect x="0" y="' + b[0] + '" width="' + T + '" height="' + (b[1] - b[0]) + '" fill="' + C[b[2]] + '"/>'; });
    RIGHT.forEach(function (b) { s += '<rect x="' + (200 - T) + '" y="' + b[0] + '" width="' + T + '" height="' + (b[1] - b[0]) + '" fill="' + C[b[2]] + '"/>'; });
    return s;
  }
  function dots() { // 왼쪽 위 작은 점 4개: 청록·연보라·갈색·파랑
    return [[39, C.teal], [49, C.lilac], [60, C.tan], [70, '#244A9A']].map(function (d) { return '<circle cx="' + d[0] + '" cy="31" r="2.6" fill="' + d[1] + '"/>'; }).join('');
  }

  // ───── 글자: 사진의 명판 글자체(획 굵기가 같은 직선·고리) ─────
  // 한 글자 = { r:[[x0,y0,x1,y1]…](막대), o:[[cx,cy,바깥반지름,안쪽반지름]…](고리), l:[{p:[[x,y]…], w}]…(꺾은선), w:글자너비, adv:다음 글자까지 }  — 세로 100 기준
  var T10 = 9.7; // 획 굵기(사진: 글자 높이의 약 9.7%)
  // 사진 속 글자는 실측 픽셀 좌표 그대로 적고 k 배율로 100 기준으로 바꿔요: mk(k, ox, oy, adv, {r,o,l})
  function mk(k, ox, oy, adv, d) {
    var g = { r: [], o: [], l: [], adv: adv * k, w: 0 };
    (d.r || []).forEach(function (q) { var v = [(q[0] - ox) * k, (q[1] - oy) * k, (q[2] - ox) * k, (q[3] - oy) * k]; g.r.push(v); g.w = Math.max(g.w, v[2]); });
    (d.o || []).forEach(function (q) { g.o.push([(q[0] - ox) * k, (q[1] - oy) * k, q[2] * k, q[3] * k]); g.w = Math.max(g.w, (q[0] - ox + q[2]) * k); });
    (d.l || []).forEach(function (q) { g.l.push({ p: q.p.map(function (c) { return [(c[0] - ox) * k, (c[1] - oy) * k]; }), w: q.w * k }); g.w = Math.max(g.w, Math.max.apply(null, q.p.map(function (c) { return (c[0] - ox) * k; }))); });
    return g;
  }
  var K1 = 100 / 423, K2 = 100 / 365, K3 = 100 / 440; // 「통합」줄 · 「교육실」줄 · 「1학년 1반」(두 줄 모두)
  var X = {
    // ── 통합교육실1 사진 ──
    '통': mk(K1, 30, 12, 372, { r: [[110, 30, 378, 72], [150, 93, 370, 132], [110, 155, 378, 195], [110, 30, 152, 195], [222, 195, 265, 235], [30, 228, 443, 270]], o: [[242, 372, 76, 36]] }),
    '합': mk(K1, 402, 12, 440, { r: [[500, 12, 543, 70], [402, 68, 640, 105], [692, 18, 735, 435], [735, 98, 828, 138], [483, 265, 525, 435], [483, 395, 735, 435], [525, 318, 692, 357]], o: [[520, 175, 62, 22]] }),
    '교': mk(K2, 22, 8, 320, { r: [[90, 38, 320, 72], [282, 38, 320, 222], [105, 125, 145, 248], [188, 125, 225, 248], [22, 245, 380, 280]] }),
    '육': mk(K2, 342, 8, 353, { r: [[342, 160, 700, 195], [440, 195, 480, 240], [556, 195, 592, 240], [400, 238, 630, 272], [592, 238, 630, 372]], o: [[520, 70, 60, 22]] }),
    '실': mk(K2, 695, 8, 320, { r: [[928, 8, 965, 308], [752, 222, 945, 256], [752, 272, 928, 308], [752, 272, 790, 370], [752, 335, 975, 370]], l: [{ p: [[708, 192], [778, 58], [866, 188]], w: 38 }] }),
    // ── 1학년 1반 사진 ──
    '학': mk(K3, 283, 45, 429, { r: [[383, 55, 423, 112], [283, 110, 520, 150], [570, 55, 615, 490], [615, 135, 712, 178], [347, 328, 570, 370]], o: [[398, 222, 62, 20]] }),
    '년': mk(K3, 712, 45, 400, { r: [[712, 80, 755, 265], [712, 222, 932, 265], [980, 45, 1025, 395], [865, 92, 980, 135], [865, 158, 980, 198], [772, 320, 815, 485], [772, 440, 1040, 485]] }),
    '반': mk(K3, 755, 507, 410, { r: [[755, 537, 795, 725], [880, 537, 922, 725], [795, 595, 880, 635], [755, 683, 922, 725], [1022, 507, 1065, 852], [1065, 590, 1165, 632], [812, 790, 858, 942], [812, 900, 1085, 942]] })
  };
  // 숫자(1은 사진 그대로 · 나머지는 같은 획 굵기의 둥근 숫자): 위 13 ~ 아래 83
  function num(w, adv, parts) { var g = { r: [], o: [], l: [], p: [], adv: adv, w: w }; (parts.r || []).forEach(function (q) { g.r.push(q); }); (parts.p || []).forEach(function (q) { g.p.push(q); }); (parts.o || []).forEach(function (q) { g.o.push(q); }); return g; }
  var DG = {
    '0': num(40, 55, { p: ['M20 17.9C8 17.9 4.9 30 4.9 48S8 78.1 20 78.1 35.1 66 35.1 48 32 17.9 20 17.9Z'] }),
    '1': num(22, 41, { r: [[0, 13, 22, 22.5], [12.5, 13, 22, 83]] }),
    '2': num(46, 60, { p: ['M5.5 34C5.5 22 12 17.9 22.5 17.9S40 24 40 34C40 50 20 64 4.9 78.1H46'] }),
    '3': num(44, 58, { p: ['M5.5 24C8 19 14 17.9 21 17.9C32 17.9 38 23 38 31C38 40 30 44.5 20 44.5C32 44.5 40 50 40 61C40 72 32 78.1 21 78.1C13 78.1 7 75 4.9 69'] }),
    '4': num(48, 62, { p: ['M34.5 13V83M34.5 17L4.9 60H47'] }),
    '5': num(44, 58, { p: ['M40 17.9H11L7.5 46C12 41 18 39.5 23 39.5C34 39.5 40.5 47 40.5 58.5C40.5 71 33 78.1 22 78.1C13 78.1 7.5 74.5 5.3 68'] }),
    '6': num(44, 58, { p: ['M37 24C32 19 27 17.9 22 17.9C10 17.9 4.9 30 4.9 52V58C4.9 71 12 78.1 22 78.1C33 78.1 39.5 70 39.5 59C39.5 48 33 40.5 22 40.5C12 40.5 4.9 47 4.9 56'] }),
    '7': num(44, 58, { p: ['M4.9 17.9H41L16 83'] }),
    '8': num(42, 56, { o: [[21, 32, 15, 5.3], [21, 62.5, 17, 7.3]] }),
    '9': num(44, 58, { p: ['M7 72C12 77 17 78.1 22 78.1C34 78.1 39.1 66 39.1 44V38C39.1 25 32 17.9 22 17.9C11 17.9 4.5 26 4.5 37C4.5 48 11 55.5 22 55.5C32 55.5 39.1 49 39.1 40'] })
  };
  // ───── 임의의 한글: 자모 부품을 같은 굵기 규칙으로 조합 ─────
  var CH = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', FIN = [' ', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  var FINP = { 'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ', 'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ' };
  var DBL = { 'ㄲ': 'ㄱ', 'ㄸ': 'ㄷ', 'ㅃ': 'ㅂ', 'ㅆ': 'ㅅ', 'ㅉ': 'ㅈ' };
  // 모음: [종류 v/h/m, 세로획 오른쪽 가지 수, 왼쪽 가지 수, 두 번째 세로획, 가로획 줄기 수, 줄기 방향 u/d]
  var VW = [['v', 1, 0, 0], ['v', 1, 0, 1], ['v', 2, 0, 0], ['v', 2, 0, 1], ['v', 0, 1, 0], ['v', 0, 1, 1], ['v', 0, 2, 0], ['v', 0, 2, 1], ['h', 1, 'u'], ['m', 1, 'u', 1, 0, 0], ['m', 1, 'u', 1, 0, 1], ['m', 1, 'u', 0, 0, 0], ['h', 2, 'u'], ['h', 1, 'd'], ['m', 1, 'd', 0, 1, 0], ['m', 1, 'd', 0, 1, 1], ['m', 1, 'd', 0, 0, 0], ['h', 2, 'd'], ['h', 0, 'u'], ['m', 0, 'u', 0, 0, 0, 1], ['v', 0, 0, 0]];
  function consParts(c, x, y, w, h, out) { // 자음 하나를 (x,y,w,h) 칸에 — 막대 r · 고리 o · 꺾은선 l
    var t = Math.min(T10, h / 4.4, w / 3.2), R = out.r, O = out.o, L = out.l; // 칸이 작으면 획을 조금 가늘게(막대가 서로 붙지 않게)
    function rc(a, b, c2, d) { R.push([a, b, a + c2, b + d]); }
    if (DBL[c]) { var hw = (w - 6) / 2; consParts(DBL[c], x, y, hw, h, out); consParts(DBL[c], x + hw + 6, y, hw, h, out); return true; }
    switch (c) {
      case 'ㄱ': rc(x, y, w, t); rc(x + w - t, y, t, h); break;
      case 'ㅋ': rc(x, y, w, t); rc(x + w - t, y, t, h); rc(x, y + (h - t) / 2, w, t); break;
      case 'ㄴ': rc(x, y, t, h); rc(x, y + h - t, w, t); break;
      case 'ㄷ': rc(x, y, w, t); rc(x, y, t, h); rc(x, y + h - t, w, t); break;
      case 'ㅌ': rc(x, y, t, h); rc(x, y, w, t); rc(x, y + (h - t) / 2, w, t); rc(x, y + h - t, w, t); break;
      case 'ㄹ': rc(x, y, w, t); rc(x + w - t, y, t, (h - t) / 2 + t); rc(x, y + (h - t) / 2, w, t); rc(x, y + (h - t) / 2, t, (h - t) / 2 + t); rc(x, y + h - t, w, t); break;
      case 'ㅁ': rc(x, y, w, t); rc(x, y + h - t, w, t); rc(x, y, t, h); rc(x + w - t, y, t, h); break;
      case 'ㅂ': rc(x, y, t, h); rc(x + w - t, y, t, h); rc(x, y + h * 0.31, w, t); rc(x, y + h - t, w, t); break;
      case 'ㅍ': rc(x, y, w, t); rc(x, y + h - t, w, t); rc(x + w * 0.2, y, t, h); rc(x + w * 0.8 - t, y, t, h); break;
      case 'ㅅ': L.push({ p: [[x, y + h], [x + w * 0.45, y + t * 1.1], [x + w, y + h]], w: t }); break;
      case 'ㅈ': rc(x, y, w, t); L.push({ p: [[x + w * 0.05, y + h], [x + w * 0.5, y + t * 2.2], [x + w * 0.95, y + h]], w: t }); break;
      case 'ㅊ': rc(x + w / 2 - t / 2, y, t, t * 1.1); rc(x, y + t * 1.5, w, t); L.push({ p: [[x + w * 0.05, y + h], [x + w * 0.5, y + t * 3.6], [x + w * 0.95, y + h]], w: t }); break;
      case 'ㅇ': { var r = Math.min(w, h) / 2; O.push([x + w / 2, y + h / 2, r, Math.max(2, r - t)]); break; }
      case 'ㅎ': { var rr = Math.min(w / 2, (h - t * 2.3) / 2); rc(x + w / 2 - t / 2, y, t, t * 1.3); rc(x, y + t * 1.3, w, t); O.push([x + w / 2, y + h - rr, rr, Math.max(2, rr - t)]); break; }
      default: return false;
    }
    return true;
  }
  function finalParts(f, x, y, w, h, out) {
    if (FINP[f]) { var a = FINP[f], hw = (w - 4) / 2; consParts(a[0], x, y, hw, h, out); consParts(a[1], x + hw + 4, y, hw, h, out); return true; }
    return consParts(f, x, y, w, h, out);
  }
  function syllable(ch) {
    var s = ch.charCodeAt(0) - 0xAC00; if (s < 0 || s > 11171) return null;
    var Li = Math.floor(s / 588), Vi = Math.floor((s % 588) / 28), Fi = s % 28, v = VW[Vi], f = Fi ? FIN[Fi] : '', cons = CH[Li], t = T10, out = { r: [], o: [], l: [], p: [], adv: 94, w: 100 };
    function rc(a, b, c, d) { out.r.push([a, b, a + c, b + d]); }
    var ok = true;
    if (v[0] === 'v') {
      var two = v[3], tick = v[1] || v[2], left = v[2], cw = two ? 36 : left ? 44 : 46, sx = two ? 54 : left ? 76 : 60 + (f ? 0 : 6), sy2 = two ? sx + 24 : 0, bot = f ? 78 : 100;
      ok = consParts(cons, 0, f ? 6 : 17, cw, f ? 44 : 66, out) && ok;
      rc(sx, 0, t, bot); if (two) rc(sy2, 0, t, bot);
      [0, 1].forEach(function (i) { if (i >= tick) return; var ty = 18 + i * 22, tx = left ? sx - 22 : sx + t, tw = left ? 22 : (two ? sy2 - sx - t : 23); rc(tx, ty, tw, t); });
      if (f) { ok = finalParts(f, 8, 70, sx - 8 + t + 6, 30, out) && ok; }
      out.w = sy2 ? sy2 + t : sx + t + (left ? 0 : 23);
    } else if (v[0] === 'h') {
      var n = v[1], up = v[2] === 'u', bt = f ? 38 : 52, ch0 = f ? 0 : 8;
      ok = consParts(cons, 14, ch0, 72, f ? 30 : 40, out) && ok;
      rc(0, bt, 100, t);
      var xs = n === 2 ? [26, 64] : n === 1 ? [45] : [];
      xs.forEach(function (xx) { if (up) rc(xx, bt - 9, t, 9); else rc(xx, bt + t, t, 12); });
      if (f) ok = finalParts(f, 22, up ? 58 : 66, 56, up ? 42 : 34, out) && ok;
      out.w = 100;
    } else { // 겹모음: 가로획 + 세로획
      var up2 = v[2] === 'u', st = v[3], st2 = v[5], isEui = v[6], bot2 = f ? 78 : 100, sx2 = 74;
      ok = consParts(cons, 0, f ? 4 : 10, 50, f ? 34 : 40, out) && ok;
      var by = f ? 50 : 58; rc(0, by, 64, t);
      if (!isEui) { if (up2) rc(26, by - 9, t, 9); else rc(26, by + t, t, 12); }
      rc(sx2, 0, t, bot2);
      if (v[1] && !(v[4] && false)) rc(sx2 + t, 24, 17, t);
      if (v[4]) { rc(sx2 - 24, 24, 24, t); } // ㅝ ㅞ: 왼쪽 가지
      if (st2) rc(sx2 + 20, 0, t, bot2);
      if (f) ok = finalParts(f, 10, 70, 70, 30, out) && ok;
      out.w = sx2 + t + 17;
    }
    out.supported = ok; out.adv = out.w + 2;
    return ok ? out : null;
  }
  var MISS = {}; // 못 그려서 글씨체로 바꾼 글자 모음(점검용)
  function getGlyph(ch) { return X[ch] || DG[ch] || syllable(ch); }
  function glyph(ch, col, x, y, s) {
    var g = getGlyph(ch);
    if (!g) { MISS[ch] = 1; var fs = 88 * s; return ['<text x="' + (x + 46 * s) + '" y="' + (y + 82 * s) + '" text-anchor="middle" font-size="' + fs + '" font-weight="900" fill="' + col + '" font-family="Jua,\'Noto Sans KR\',\'Malgun Gothic\',sans-serif">' + esc(ch) + '</text>', 92 * s]; }
    var o = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="' + col + '" stroke="none">';
    var r4 = function (v) { return Math.round(v * 100) / 100; };
    g.r.forEach(function (q) { o += '<rect x="' + r4(q[0]) + '" y="' + r4(q[1]) + '" width="' + r4(q[2] - q[0]) + '" height="' + r4(q[3] - q[1]) + '"/>'; });
    g.o.forEach(function (q) { var rm = (q[2] + q[3]) / 2; o += '<circle cx="' + r4(q[0]) + '" cy="' + r4(q[1]) + '" r="' + r4(rm) + '" fill="none" stroke="' + col + '" stroke-width="' + r4(q[2] - q[3]) + '"/>'; });
    (g.l || []).forEach(function (q) { o += '<polyline points="' + q.p.map(function (c) { return r4(c[0]) + ',' + r4(c[1]); }).join(' ') + '" fill="none" stroke="' + col + '" stroke-width="' + r4(q.w) + '" stroke-linejoin="miter" stroke-miterlimit="10"/>'; });
    (g.p || []).forEach(function (d) { o += '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + T10 + '" stroke-linejoin="miter" stroke-miterlimit="6"/>'; });
    return [o + '</g>', g.adv * s];
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function advOf(ch) { var g = getGlyph(ch); return g ? g.adv : 92; }
  function widthOf(ch) { var g = getGlyph(ch); return g ? g.w : 92; }
  function lineW(chars, s) { var w = 0; chars.forEach(function (c, i) { w += (i < chars.length - 1 ? advOf(c.ch) : widthOf(c.ch)) * s; }); return w; }

  // 이름 나누기: [[{ch,col}…], [{ch,col}…]]  (사진의 색 규칙)
  function split(label) {
    label = String(label || '').replace(/\s+/g, ' ').trim();
    var m, T1 = TXT;
    function run(txt, cols) { return txt.split('').map(function (ch, i) { return { ch: ch, col: cols[Math.min(i, cols.length - 1)] }; }); }
    if ((m = /^(?:초)?(\d)\s*학년\s*(\d)\s*반$/.exec(label)) || (m = /^(?:초)?(\d)\s*[-·]\s*(\d)$/.exec(label)))
      return [[{ ch: m[1], col: T1.blue }, { ch: '학', col: T1.teal }, { ch: '년', col: T1.tan }], [{ ch: m[2], col: T1.pink }, { ch: '반', col: T1.blue }]];
    if ((m = /^통합\s*교육실\s*(\d*)$/.exec(label)))
      return [[{ ch: '통', col: T1.teal }, { ch: '합', col: T1.tan }], run('교육실', [T1.blue]).concat(m[1] ? run(m[1], [T1.pink]) : [])];
    // 그 밖의 이름: 띄어쓰기로 두 줄, 없으면 4글자 이하는 반반(3글자 이하는 한 줄), 글자마다 색 돌려 쓰기
    var cyc = [T1.teal, T1.tan, T1.blue, T1.blue], words = label.split(' ').filter(Boolean), ci = 0;
    function col(ch) { return /\d/.test(ch) ? T1.pink : cyc[ci++ % cyc.length]; }
    var lines = words.length >= 2 ? [words[0], words.slice(1).join('')] : label.length <= 3 ? [label] : [label.slice(0, Math.ceil(label.length / 2)), label.slice(Math.ceil(label.length / 2))];
    return lines.map(function (t) { return t.split('').map(function (ch) { return { ch: ch, col: col(ch) }; }); });
  }

  // 판 하나(200x200 좌표) 안에 글자 그리기 — 줄 위치·크기는 사진 실측(통합교육실: 위 줄 왼쪽 정렬·아래 줄 넓게 / 1학년 1반: 아래 줄 오른쪽 정렬)
  function plateInner(label) {
    var lines = split(label), out = '', MAXW = 158, cls = /^(?:초)?\d\s*학년\s*\d\s*반$|^(?:초)?\d\s*[-·]\s*\d$/.test(String(label).trim());
    var pos = cls ? [[0, 40, 0.64, 'L', 21], [1, 106, 0.64, 'R', 169]] : [[0, 42, 0.62, 'L', 25], [1, 112, 0.53, 'L', 22]];
    if (lines.length === 1) {
      var s0 = Math.min(0.66, MAXW / Math.max(1, lineW(lines[0], 1))), w0 = lineW(lines[0], s0), x0 = 100 - w0 / 2;
      lines[0].forEach(function (c) { var r = glyph(c.ch, c.col, x0, 70, s0); out += r[0]; x0 += r[1]; });
      return out;
    }
    pos.forEach(function (L) {
      var ln = lines[L[0]]; if (!ln) return;
      var s = Math.min(L[2], MAXW / Math.max(1, lineW(ln, 1))), w = lineW(ln, s), x = L[3] === 'L' ? L[4] : L[4] - w;
      ln.forEach(function (c) { var r = glyph(c.ch, c.col, x, L[1], s); out += r[0]; x += r[1]; });
    });
    return out;
  }
  function plateSvg(label, cls) {
    return '<svg class="' + (cls || 'bb-plate') + '" viewBox="0 0 200 200" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' + frame() + dots() + plateInner(label) + '</svg>';
  }
  function frameSvg() { return '<svg class="bb-frame" viewBox="0 0 200 200" preserveAspectRatio="none" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' + frame() + '</svg>'; }

  // ───── #classPlate 바꿔 끼우기 ─────
  var HAND = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10"/><path d="M12 9.5a1.5 1.5 0 0 1 3 0V11"/><path d="M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-4.8-2.4L3.6 15a1.5 1.5 0 0 1 2.3-1.9L9 15.5"/></svg>';
  var btn = null, mo = null, busy = false, Q = new URLSearchParams(W.location.search), PREVIEW = Q.get('bbplate') || '';
  function labelFromDom() {
    if (PREVIEW) return PREVIEW;
    var im = btn.querySelector('.cp-img'), lb = btn.querySelector('.np__label'), m;
    if (im && (m = /classplate\/(?:big\/)?e(\d)-(\d)\.png/.exec(im.getAttribute('src') || ''))) return m[1] + '학년 ' + m[2] + '반';
    if (lb && !btn.querySelector('.cp-adm')) { m = /^초(\d)-(\d)$/.exec(lb.textContent.trim()); return m ? m[1] + '학년 ' + m[2] + '반' : lb.textContent.trim(); }
    return '';
  }
  function upgrade() {
    if (!btn || busy) return; busy = true;
    try {
      if (mo) mo.disconnect();
      var board = btn.querySelector('.cp-board'); if (!board) return;
      var isSet = btn.classList.contains('set') && !btn.classList.contains('admin') && !btn.classList.contains('subj') && !btn.querySelector('.cp-adm, .cp-ask');
      if (isSet) {
        var lab = labelFromDom(), key = 'bb|' + lab;
        if (lab && !(board.getAttribute('data-bb') === key && board.querySelector('.bb-plate'))) {
          var nick = board.querySelector('.cp-nick'), nickHtml = nick ? nick.outerHTML : '';
          board.innerHTML = plateSvg(lab) + nickHtml; board.setAttribute('data-bb', key); btn.classList.add('bb-set');
        }
      } else {
        btn.classList.remove('bb-set');
        board.removeAttribute('data-bb');
        var uim = board.querySelector('.cp-img');
        if (uim && /classplate\/unset\.png/.test(uim.getAttribute('src') || '')) board.innerHTML = '<span class="np np--fluid"><span class="cp-ask">우리 반을<br>입력해요</span><span class="cp-tap">눌러요</span></span>'; // 정문 모양 그림(unset.png) 대신 글씨 명패
        var np = board.querySelector('.np');
        if (np && !np.querySelector(':scope > .bb-frame')) np.insertAdjacentHTML('afterbegin', frameSvg());
      }
    } finally {
      busy = false;
      if (mo && btn) mo.observe(btn, { childList: true, subtree: true });
    }
  }
  function start() {
    btn = D.getElementById('classPlate');
    if (!btn) return false;
    mo = new MutationObserver(function () { upgrade(); });
    upgrade();
    return true;
  }
  function init() {
    if (start()) return;
    var n = 0, t = setInterval(function () { if (start() || ++n > 80) clearInterval(t); }, 150);
  }
  W.JMBaebongPlate = { svg: plateSvg, split: split, refresh: upgrade, missed: function () { return Object.keys(MISS); }, glyph: getGlyph };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();
  // 새 주소로 옮기기(js/baebong-home.js): 지금 주소의 상황판에서만. 새 집(공동 창고) 안에서는 부르지 않아요
  var me = D.currentScript;
  if (!W.JM_HOUSE && W.parent === W && me && me.src) { var h = D.createElement('script'); h.src = new URL('baebong-home.js', me.src).href; h.async = false; D.head.appendChild(h); }
})(window);
