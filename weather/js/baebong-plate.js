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

  // ───── 글자(세로 100 · 가로 칸 w) — 선 굵기 9.5, 끝 모양 평평 ─────
  var SW = 11;
  var G = {
    '통': { w: 100, adv: 90, d: 'M20 7H80M20 21H80M20 35H80M20 7V35M0 52H100', c: [[50, 82, 13]] },
    '합': { w: 100, adv: 100, d: 'M28 0V12M0 17H56M73 0V100M73 25H100M22 58V99.75M22 77H73M22 95H73', c: [[28, 36, 10]] },
    '학': { w: 100, adv: 92, d: 'M28 0V12M0 17H56M73 0V58M73 25H100M10 82H82M82 82V99.75', c: [[28, 36, 10]] },
    '년': { w: 100, adv: 100, d: 'M62 0V64M62 20H92M62 38H92M8 4V52H62M22 72V95H92' },
    '반': { w: 100, adv: 100, d: 'M10 0V45H62M10 22H62M62 0V62M62 24H92M22 74V96H92' },
    '교': { w: 100, adv: 90, d: 'M20 14H84M78 14V46M28 34V62M51 34V62M0 70H100' },
    '육': { w: 100, adv: 96, d: 'M0 46H100M18 46V72M18 72H80M74 46V99.75', c: [[49, 15, 11]] },
    '실': { w: 80, adv: 82, d: 'M0 42L24 5L50 52M74 0V100M14 68H74V83H14V98H74' },
    '0': { w: 52, adv: 58, d: 'M8 13H44V75H8Z' },
    '1': { w: 46, adv: 44, d: 'M40 8V80M12 26L40 10' },
    '2': { w: 52, adv: 58, d: 'M6 13H46V44H6V75H48' },
    '3': { w: 52, adv: 58, d: 'M6 13H46V75H6M16 44H46' },
    '4': { w: 52, adv: 58, d: 'M8 8V46H48M42 8V80' },
    '5': { w: 52, adv: 58, d: 'M48 13H8V44H46V75H6' },
    '6': { w: 52, adv: 58, d: 'M46 13H8V75H46V44H8' },
    '7': { w: 52, adv: 58, d: 'M6 13H46V80' },
    '8': { w: 52, adv: 58, d: 'M8 13H44V75H8ZM8 44H44' },
    '9': { w: 52, adv: 58, d: 'M8 44H44M8 13H44V80M8 13V44' }
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // 글자 하나 그리기: x(왼쪽), y(위), s(배율) → [svg 글, 쓴 가로]
  function glyph(ch, col, x, y, s) {
    var g = G[ch];
    if (!g) { var fs = 88 * s; return ['<text x="' + (x + 46 * s) + '" y="' + (y + 80 * s) + '" text-anchor="middle" font-size="' + fs + '" font-weight="900" fill="' + col + '" font-family="Jua,\'Noto Sans KR\',\'Malgun Gothic\',sans-serif">' + esc(ch) + '</text>', 92 * s]; }
    var o = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="none" stroke="' + col + '" stroke-width="' + SW + '" stroke-linejoin="miter" stroke-miterlimit="6"><path d="' + g.d + '"/>';
    (g.c || []).forEach(function (c) { o += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '"/>'; });
    return [o + '</g>', g.adv * s];
  }
  function lineW(chars, s) { var w = 0; chars.forEach(function (c) { w += (G[c.ch] ? G[c.ch].adv : 92) * s; }); return w; }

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
    var cyc = [T1.blue, T1.teal, T1.tan, T1.blue], words = label.split(' ').filter(Boolean), ci = 0;
    function col(ch) { return /\d/.test(ch) ? T1.pink : cyc[ci++ % cyc.length]; }
    var lines = words.length >= 2 ? [words[0], words.slice(1).join('')] : label.length <= 3 ? [label] : [label.slice(0, Math.ceil(label.length / 2)), label.slice(Math.ceil(label.length / 2))];
    return lines.map(function (t) { return t.split('').map(function (ch) { return { ch: ch, col: col(ch) }; }); });
  }

  // 판 하나(200x200 좌표) 안에 글자 그리기
  function plateInner(label) {
    var lines = split(label), out = '', LEFTX = 22, RIGHTX = 178, MAXW = 158;
    if (lines.length === 1) { // 한 줄: 가운데
      var s0 = Math.min(0.66, MAXW / Math.max(1, lineW(lines[0], 1))), w0 = lineW(lines[0], s0), x0 = 100 - w0 / 2;
      lines[0].forEach(function (c) { var r = glyph(c.ch, c.col, x0, 72, s0); out += r[0]; x0 += r[1]; });
      return out;
    }
    [[0, 44, 0.6, 'L'], [1, 112, 0.53, 'R']].forEach(function (L) {
      var ln = lines[L[0]]; if (!ln) return;
      var s = Math.min(L[2], MAXW / Math.max(1, lineW(ln, 1))), w = lineW(ln, s), x = L[3] === 'L' ? LEFTX : RIGHTX - w;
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
        if (uim && /classplate\/unset\.png/.test(uim.getAttribute('src') || '')) board.innerHTML = '<span class="np np--fluid"><span class="cp-ask">우리 반을<br>입력해요</span><span class="cp-tap">' + HAND + '눌러요</span></span>'; // 정문 모양 그림(unset.png) 대신 글씨 명패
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
  W.JMBaebongPlate = { svg: plateSvg, split: split, refresh: upgrade };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();
})(window);
