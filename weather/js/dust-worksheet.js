/* dust-worksheet.js — 「오늘의 공기 학습지」 (A4 세로 한 장)
 * 상황판 '오늘 공기' 창에서 버튼을 누르면 브라우저 안에서 바로 PDF 파일을 만들어 내려받아요.
 *  - 그림판(canvas)에 학습지를 그리고(주아체·우리 미세먼지 아이콘), 그 그림을 A4 PDF 한 쪽으로 감싸요.
 *  - 글자도 그림으로 들어가서 어느 컴퓨터에서 열어도 한글이 깨지지 않아요(글꼴 따로 넣을 필요 없음).
 *  - 외부 라이브러리 없이 작은 PDF 작성기(아래 makePdf)를 써요. 압축은 브라우저의 CompressionStream,
 *    없으면 JPEG로 넣어요.
 *  - 쉬움: 동그라미·따라 쓰기 / 보통: 동그라미 + 낱말 쓰기 / 정답지: 쉬움·보통 정답 두 쪽
 * 쓰는 법: DustWorksheet.download({ level:'easy'|'normal'|'answer', data }) · DustWorksheet.print({...})
 *   data = { date: Date, pm10:{grade,word}, pm25:{grade,word}, credit:'자료 출처', sample: true|false }
 * 그림: 미세먼지 얼굴·마스크는 상황판 아이콘(img/icons/dust_kma, item_mask — 서울정문학교 자체 제작),
 *       손 씻기·바깥 놀이·창문·물컵·신호등은 이 파일에서 선으로 직접 그려요(따로 그림 파일 없음).
 */
(function (global) {
  'use strict';
  var DPI = 200, K = DPI / 25.4;            // 1mm = K px
  var W_MM = 210, H_MM = 297, M = 12;       // A4, 여백 12mm(날씨 학습지와 같음)
  var PT = 25.4 / 72;                       // 1pt = 0.3528mm
  var INK = '#404040', TRACE = '#BFBFBF', ANS = '#E5484D', LINE = '#9A9A9A';
  var WORDS = { 1: '좋음', 2: '보통', 3: '나쁨', 4: '매우 나쁨' };
  var LAMP = { 1: '#3D8EDB', 2: '#2DB35D', 3: '#F08A3C', 4: '#E5484D' };     // 상황판 미세먼지 얼굴 색
  var LAMP_WORD = { 1: '파랑', 2: '초록', 3: '주황', 4: '빨강' };
  var CFG = {
    font: 'Jua',
    fontUrl: 'fonts/Jua-Regular.woff2',
    icons: { 1: 'img/icons/dust_kma/dust_good.png', 2: 'img/icons/dust_kma/dust_normal.png', 3: 'img/icons/dust_kma/dust_bad.png', 4: 'img/icons/dust_kma/dust_verybad.png', mask: 'img/icons/item_mask.png' },
    badGrade: 3
  };
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];

  // ── 준비(글꼴·그림) ──
  var imgCache = {};
  function loadImg(src) {
    if (imgCache[src]) return imgCache[src];
    imgCache[src] = new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; });
    return imgCache[src];
  }
  var fontP = null;
  function loadFont() {
    if (fontP) return fontP;
    fontP = (async function () {
      try {
        if (document.fonts && document.fonts.check('40px ' + CFG.font)) { await document.fonts.load('40px ' + CFG.font, '오늘의 공기'); if (document.fonts.check('40px ' + CFG.font, '가')) return true; }
        if (global.FontFace) { var f = new FontFace(CFG.font, 'url(' + CFG.fontUrl + ')'); await f.load(); document.fonts.add(f); return true; }
      } catch (e) { console.warn('[학습지] 글꼴 준비 실패 — 기본 글꼴로 그려요', e); }
      return false;
    })();
    return fontP;
  }
  async function prepare() {
    var keys = Object.keys(CFG.icons), out = {};
    var ims = await Promise.all(keys.map(function (k) { return loadImg(CFG.icons[k]); }));
    keys.forEach(function (k, i) { out[k] = ims[i]; });
    await loadFont();
    return out;
  }

  // ── 그리기 도우미(단위: mm) ──
  function mk(ctx) {
    var D = {
      ctx: ctx,
      font: function (pt) { ctx.font = (pt * PT * K).toFixed(1) + 'px "' + CFG.font + '", "Noto Sans KR", "Malgun Gothic", sans-serif'; },
      sans: function (pt) { ctx.font = (pt * PT * K).toFixed(1) + 'px "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; },
      rr: function (x, y, w, h, r) {
        x *= K; y *= K; w *= K; h *= K; r = Math.min(r * K, w / 2, h / 2);
        ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
      },
      box: function (x, y, w, h, r, fill, stroke, lw, dash) {
        D.rr(x, y, w, h, r);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.save(); ctx.strokeStyle = stroke; ctx.lineWidth = (lw || .8) * K; if (dash) ctx.setLineDash(dash.map(function (v) { return v * K; })); ctx.stroke(); ctx.restore(); }
      },
      text: function (s, x, y, pt, color, align, base) {
        D.font(pt); ctx.fillStyle = color || INK; ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'middle'; ctx.fillText(s, x * K, y * K);
      },
      tw: function (s, pt) { D.font(pt); return ctx.measureText(s).width / K; },
      circle: function (cx, cy, r, fill, stroke, lw) {
        ctx.beginPath(); ctx.arc(cx * K, cy * K, r * K, 0, Math.PI * 2);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = (lw || .8) * K; ctx.stroke(); }
      },
      ellipse: function (cx, cy, rx, ry, stroke, lw) {
        ctx.beginPath(); ctx.ellipse(cx * K, cy * K, rx * K, ry * K, 0, 0, Math.PI * 2);
        ctx.strokeStyle = stroke; ctx.lineWidth = lw * K; ctx.stroke();
      },
      img: function (im, x, y, w, h) { if (im) ctx.drawImage(im, x * K, y * K, w * K, h * K); },
      line: function (x1, y1, x2, y2, color, lw, dash) {
        ctx.save(); ctx.beginPath(); ctx.moveTo(x1 * K, y1 * K); ctx.lineTo(x2 * K, y2 * K);
        ctx.strokeStyle = color; ctx.lineWidth = lw * K; ctx.lineCap = 'round'; if (dash) ctx.setLineDash(dash.map(function (v) { return v * K; })); ctx.stroke(); ctx.restore();
      }
    };
    return D;
  }

  // 칸 머리: 번호 원 + 제목 + 오른쪽 '하는 법'
  function secHead(D, x, y, w, n, title, how, numColor) {
    D.circle(x + 4.75, y + 4.75, 4.75, numColor);
    D.text(String(n), x + 4.75, y + 5, 19, '#fff', 'center');
    D.text(title, x + 12, y + 5, 23);
    if (how) {
      var tw = D.tw(how, 15) + 5;
      D.box(x + w - tw, y + .6, tw, 8.4, 4, 'rgba(255,255,255,.8)');
      D.text(how, x + w - tw / 2, y + 4.9, 15, '#6B6B6B', 'center');
    }
  }
  function section(D, x, y, w, h, border, bg) { D.box(x, y, w, h, 6, bg, border, 1.1); }

  // ── 직접 그린 그림(선·면) : 가운데 (cx,cy), 크기 s(mm) 안에 ──
  var PIC = {
    hands: function (D, cx, cy, s) { // 손 씻기: 수도꼭지 + 물줄기 + 두 손 + 거품
      var c = D.ctx, u = s / 24 * K; c.save(); c.translate(cx * K, cy * K); c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = .9 * u;
      c.fillStyle = '#B9C3CC'; c.strokeStyle = '#5B6B78'; // 수도꼭지
      c.beginPath(); c.moveTo(-9 * u, -11 * u); c.lineTo(1 * u, -11 * u); c.quadraticCurveTo(4 * u, -11 * u, 4 * u, -8 * u); c.lineTo(4 * u, -6.5 * u); c.lineTo(1 * u, -6.5 * u); c.lineTo(1 * u, -8 * u); c.lineTo(-9 * u, -8 * u); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#6FB8E8'; c.beginPath(); c.moveTo(1.4 * u, -6.2 * u); c.lineTo(3.6 * u, -6.2 * u); c.lineTo(3.2 * u, -1 * u); c.lineTo(1.8 * u, -1 * u); c.closePath(); c.fill();
      function hand(dx, flip) { // 둥근 손바닥 + 엄지
        c.save(); c.translate(dx * u, 4 * u); c.scale(flip, 1); c.rotate(-0.35);
        c.fillStyle = '#FFD9B8'; c.strokeStyle = '#B9805A';
        c.beginPath(); c.moveTo(-3.5 * u, 6 * u); c.lineTo(-3.8 * u, -2 * u); c.quadraticCurveTo(-3.8 * u, -7.5 * u, 0, -7.5 * u); c.quadraticCurveTo(3.8 * u, -7.5 * u, 3.8 * u, -2 * u); c.lineTo(3.5 * u, 6 * u); c.closePath(); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(3.6 * u, 0); c.quadraticCurveTo(7 * u, -1 * u, 6.5 * u, -4 * u); c.stroke();
        c.restore();
      }
      hand(-3.2, 1); hand(3.2, -1);
      c.fillStyle = 'rgba(255,255,255,.95)'; c.strokeStyle = '#7FC4EE'; c.lineWidth = .7 * u; // 거품
      [[-7, 0, 2.2], [7.5, 1, 2], [-5, 7.5, 1.8], [6, 8, 2.3], [0, -2, 1.6], [9, -4, 1.3]].forEach(function (b) { c.beginPath(); c.arc(b[0] * u, b[1] * u, b[2] * u, 0, 7); c.fill(); c.stroke(); });
      c.restore();
    },
    play: function (D, cx, cy, s) { // 바깥 놀이 줄이기: 미끄럼틀 + 공 + 빨간 금지 표시
      var c = D.ctx, u = s / 24 * K; c.save(); c.translate(cx * K, cy * K); c.lineJoin = 'round'; c.lineCap = 'round';
      c.strokeStyle = '#4C7A3A'; c.lineWidth = 1.1 * u; // 사다리
      c.beginPath(); c.moveTo(-6 * u, 8 * u); c.lineTo(-6 * u, -6 * u); c.moveTo(-2 * u, 8 * u); c.lineTo(-2 * u, -6 * u); c.stroke();
      c.lineWidth = .8 * u; for (var i = -4; i <= 6; i += 3) { c.beginPath(); c.moveTo(-6 * u, i * u); c.lineTo(-2 * u, i * u); c.stroke(); }
      c.fillStyle = '#FFC93C'; c.strokeStyle = '#C98A10'; c.lineWidth = .8 * u; // 미끄럼판
      c.beginPath(); c.moveTo(-2 * u, -6 * u); c.quadraticCurveTo(4 * u, -5 * u, 6 * u, 4 * u); c.quadraticCurveTo(7 * u, 8 * u, 9.5 * u, 8 * u); c.lineTo(9.5 * u, 6 * u); c.quadraticCurveTo(8.6 * u, 6 * u, 8 * u, 3 * u); c.quadraticCurveTo(5.5 * u, -7.8 * u, -2 * u, -8.5 * u); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#F26B5B'; c.strokeStyle = '#B2463A'; c.beginPath(); c.arc(-10 * u, 6 * u, 2.6 * u, 0, 7); c.fill(); c.stroke(); // 공
      c.strokeStyle = '#fff'; c.lineWidth = .5 * u; c.beginPath(); c.arc(-10 * u, 6 * u, 2.6 * u, -0.6, 0.9); c.stroke();
      c.strokeStyle = '#8A8A8A'; c.lineWidth = .7 * u; c.beginPath(); c.moveTo(-12.5 * u, 9 * u); c.lineTo(11 * u, 9 * u); c.stroke(); // 땅
      c.strokeStyle = 'rgba(229,72,77,.95)'; c.lineWidth = 1.8 * u; // 금지
      c.beginPath(); c.arc(0, 0, 11.5 * u, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(-8.1 * u, -8.1 * u); c.lineTo(8.1 * u, 8.1 * u); c.stroke();
      c.restore();
    },
    window: function (D, cx, cy, s) { // 창문 닫기: 닫힌 창 + 안쪽 화살표
      var c = D.ctx, u = s / 24 * K; c.save(); c.translate(cx * K, cy * K); c.lineJoin = 'round'; c.lineCap = 'round';
      c.fillStyle = '#F4E6D2'; c.strokeStyle = '#8C6A48'; c.lineWidth = 1 * u;
      c.beginPath(); c.rect(-10 * u, -10 * u, 20 * u, 19 * u); c.fill(); c.stroke();
      c.fillStyle = '#CFE9F8'; c.strokeStyle = '#5B7F99'; c.lineWidth = .8 * u;
      c.beginPath(); c.rect(-8.5 * u, -8.5 * u, 8.2 * u, 16 * u); c.rect(.3 * u, -8.5 * u, 8.2 * u, 16 * u); c.fill(); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = .8 * u; c.beginPath(); c.moveTo(-7 * u, -4 * u); c.lineTo(-4 * u, -7 * u); c.moveTo(2 * u, -4 * u); c.lineTo(5 * u, -7 * u); c.stroke();
      c.fillStyle = '#8C6A48'; c.fillRect(-12 * u, 9 * u, 24 * u, 1.8 * u); // 창틀
      c.fillStyle = '#5B6B78'; c.fillRect(-1.5 * u, -1 * u, 3 * u, 2 * u); // 잠금
      c.strokeStyle = '#2D8FD5'; c.fillStyle = '#2D8FD5'; c.lineWidth = 1.2 * u; // 닫는 화살표
      [[-1, 1], [1, -1]].forEach(function (p) { var sx = p[0] * 12.5, dir = p[1];
        c.beginPath(); c.moveTo(sx * u, 0); c.lineTo((sx + dir * 2.4) * u, 0); c.stroke();
        c.beginPath(); c.moveTo((sx + dir * 3.6) * u, 0); c.lineTo((sx + dir * 1.8) * u, -1.6 * u); c.lineTo((sx + dir * 1.8) * u, 1.6 * u); c.closePath(); c.fill(); });
      c.restore();
    },
    water: function (D, cx, cy, s) { // 물 마시기: 물컵 + 물방울
      var c = D.ctx, u = s / 24 * K; c.save(); c.translate(cx * K, cy * K); c.lineJoin = 'round'; c.lineCap = 'round';
      c.fillStyle = '#7CC4EF'; c.beginPath(); c.moveTo(-6.6 * u, -2 * u); c.lineTo(6.6 * u, -2 * u); c.lineTo(5.4 * u, 10 * u); c.lineTo(-5.4 * u, 10 * u); c.closePath(); c.fill();
      c.strokeStyle = '#4A86AE'; c.lineWidth = 1 * u; c.beginPath(); c.moveTo(-7.5 * u, -8 * u); c.lineTo(-5.6 * u, 10 * u); c.lineTo(5.6 * u, 10 * u); c.lineTo(7.5 * u, -8 * u); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = .8 * u; c.beginPath(); c.moveTo(-4 * u, 1 * u); c.lineTo(-3.4 * u, 7 * u); c.stroke();
      c.fillStyle = '#3FA2E0'; // 물방울
      [[10, -8, 1], [12.5, -3, .75]].forEach(function (p) { var x = p[0] * u, y = p[1] * u, r = 2.2 * p[2] * u;
        c.beginPath(); c.moveTo(x, y - r * 1.8); c.quadraticCurveTo(x + r * 1.1, y - r * .2, x + r, y + r * .2); c.arc(x, y + r * .2, r, 0, Math.PI); c.quadraticCurveTo(x - r * 1.1, y - r * .2, x, y - r * 1.8); c.fill(); });
      c.restore();
    }
  };
  var ACTS = [
    { k: 'mask', word: '마스크 쓰기', w2: '마스크를 써요' },
    { k: 'hands', word: '손 씻기', w2: '손을 씻어요' },
    { k: 'play', word: '바깥 놀이', word2: '줄이기', w2: '바깥 놀이를 줄여요' },
    { k: 'window', word: '창문 닫기', w2: '창문을 닫아요' },
    { k: 'water', word: '물 마시기', w2: '물을 마셔요' }
  ];
  function actAnswers(maxG) { // 나쁨 이상: 다섯 가지 모두 / 좋음·보통: 손 씻기·물 마시기
    if (maxG >= CFG.badGrade) return { mask: 1, hands: 1, play: 1, window: 1, water: 1 };
    if (maxG >= 1) return { hands: 1, water: 1 };
    return {};
  }

  // ── 한 쪽 그리기 ──
  // opt: { level:'easy'|'normal', answer:bool }
  function drawPage(canvas, data, opt, icons) {
    var ctx = canvas.getContext('2d'), D = mk(ctx);
    canvas.width = Math.round(W_MM * K); canvas.height = Math.round(H_MM * K);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    var easy = opt.level !== 'normal', ans = !!opt.answer;
    var g1 = +(data.pm10 && data.pm10.grade) || 0, g2 = +(data.pm25 && data.pm25.grade) || 0, maxG = Math.max(g1, g2);
    var d = data.date instanceof Date ? data.date : new Date();
    var x0 = M, y = M, W = W_MM - 2 * M;

    // 머리
    D.box(x0, y, W, 17, 6, '#F3EEFB', '#C9B6E4', 1.1);
    D.img(icons[2] || icons[1], x0 + 3, y + 2.5, 12, 12);
    D.text('오늘의 공기', x0 + 17, y + 8.9, 30);
    var dt = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAYS[d.getDay()] + '요일';
    var tx = x0 + 17 + D.tw('오늘의 공기', 30) + 4;
    D.text(dt, tx, y + 9.4, 16, '#6B5B8C');
    if (ans) {
      var st = '교사용 정답지 · ' + (easy ? '쉬움' : '보통'); var sw = D.tw(st, 19) + 7;
      ctx.save(); ctx.translate((x0 + W - 3 - sw / 2) * K, (y + 8.5) * K); ctx.rotate(-0.03);
      D.box(-sw / 2, -5, sw, 10, 3, '#fff', ANS, .8); D.text(st, 0, .3, 19, ANS, 'center'); ctx.restore();
    } else {
      // 오른쪽 위: 학년·반(이 기기에서 고른 우리 반이 있으면 숫자만 미리 채움) / 이름(늘 비워 둠)
      var cl = myClass(), rx = x0 + W - 4, ry1 = y + 7.2, ry2 = y + 14.2, ps = 13;
      function field(label, val, xr, yb, lw) { // 오른쪽 끝(xr)에서 거꾸로: 밑줄 → 글자
        D.line(xr - lw, yb + 1.6, xr, yb + 1.6, LINE, .6);
        if (val !== '') D.text(String(val), xr - lw / 2, yb - .2, ps + 2, INK, 'center');
        D.text(label, xr - lw - 1.2, yb, ps, INK, 'right');
        return xr - lw - 1.2 - D.tw(label, ps) - 3;
      }
      var nx = field('이름', '', rx, ry2, 29);
      var bx = field('반', cl.classNo, rx, ry1, 9);
      field('학년', cl.grade, bx, ry1, 9);
    }
    y += 17 + 3;

    // 1. 오늘 공기는 어때요? (미세먼지·초미세먼지 얼굴에 ○, 아래 문장은 쉬움=따라 쓰기 / 보통=쓰기)
    var h1 = 116;
    section(D, x0, y, W, h1, '#F3C59F', '#FFF3E8');
    secHead(D, x0 + 3.5, y + 2.2, W - 7, 1, '오늘 공기는 어때요?', '얼굴에 ○ 해요', '#EB8C4E');
    var rowY = y + 13.5, RH = 40, RS = 43;
    [['미세먼지', g1], ['초미세먼지', g2]].forEach(function (r, ri) {
      var ry = rowY + ri * RS;
      D.box(x0 + 4, ry, 31, RH, 4.5, '#fff');
      D.text(r[0], x0 + 19.5, ry + RH / 2, r[0].length > 4 ? 17 : 20, INK, 'center');
      var cw = (W - 8 - 31 - 3 - 3 * 2.5) / 4;
      for (var gi = 1; gi <= 4; gi++) {
        var cx = x0 + 4 + 31 + 3 + (gi - 1) * (cw + 2.5);
        D.box(cx, ry, cw, RH, 4.5, '#fff');
        D.img(icons[gi], cx + (cw - 26) / 2, ry + 1.5, 26, 26);
        D.text(WORDS[gi], cx + cw / 2, ry + 33.5, gi === 4 ? 19 : 21, INK, 'center');
        if (ans && r[1] === gi) D.ellipse(cx + cw / 2, ry + RH / 2, cw / 2 + .2, RH / 2 + 1.2, ANS, 1);
      }
    });
    var sy = rowY + RS + RH + 9.5;
    (function () {
      var word = WORDS[g1] || '', label = '오늘 미세먼지는', lw = D.tw(label, 23), bw = 50, bx = x0 + 6 + lw + 2.5;
      D.text(label, x0 + 6, sy, 23);
      D.box(bx, sy - 7, bw, 14, 4, '#fff', '#F3C59F', .9);
      if (word && (easy || ans)) D.text(word, bx + bw / 2, sy + .5, word.length > 2 ? 26 : 32, ans ? ANS : TRACE, 'center');
      D.text('이에요.', bx + bw + 2.5, sy, 23);
      D.text(easy ? '글자를 따라 써요' : '알맞은 말을 써요', x0 + W - 6, sy, 15, '#6B6B6B', 'right');
    })();
    y += h1 + 3;

    // 2. 오늘 나는 어떻게 할까요?
    var key = actAnswers(maxG), n = ACTS.length, aw = (W - 8 - (n - 1) * 2.5) / n, ah = easy ? 46 : 43;
    var h2 = easy ? 64 : 74;
    var note = !ans ? (easy ? '할 것에 ○ 해요' : '○ 하고 써요') : maxG >= CFG.badGrade ? '나쁜 날: 다섯 가지 모두' : maxG >= 1 ? '손 씻기·물 마시기는 늘 해요' : '';
    section(D, x0, y, W, h2, '#A6DCCB', '#ECF8F3');
    secHead(D, x0 + 3.5, y + 2.2, W - 7, 2, '오늘 나는 어떻게 할까요?', note, '#48AF95');
    if (ans && note) { var nw = D.tw(note, 15) + 5; D.box(x0 + W - 3.5 - nw, y + 2.8, nw, 8.4, 4, '#fff', ANS, .5); D.text(note, x0 + W - 3.5 - nw / 2, y + 7.1, 15, ANS, 'center'); }
    var ay = y + 13.5;
    ACTS.forEach(function (a, i) {
      var ax = x0 + 4 + i * (aw + 2.5);
      D.box(ax, ay, aw, ah, 4.5, '#fff');
      var pc = ax + aw / 2, ps = easy ? 26 : 24, pcy = ay + 2 + ps / 2;
      if (a.k === 'mask') D.img(icons.mask, pc - ps / 2, pcy - ps / 2, ps, ps);
      else PIC[a.k](D, pc, pcy, ps);
      if (a.word2) { D.text(a.word, pc, ay + ah - 12, 18, INK, 'center'); D.text(a.word2, pc, ay + ah - 5, 18, INK, 'center'); }
      else D.text(a.word, pc, ay + ah - 8.5, 19, INK, 'center');
      if (ans && key[a.k]) D.ellipse(pc, ay + ah / 2, aw / 2 + .3, ah / 2 + .6, ANS, 1);
    });
    if (!easy) {
      var wy = ay + ah + 9, l1 = '오늘 나는';
      D.text(l1, x0 + 6, wy, 23);
      var bx3 = x0 + 6 + D.tw(l1, 23) + 3, bw3 = 105;
      D.line(bx3, wy + 5, bx3 + bw3, wy + 5, LINE, .7);
      D.text('.', bx3 + bw3 + 1.5, wy, 23);
      D.text('(예: 손을 씻어요)', x0 + W - 6, wy, 14, '#8A8A8A', 'right');
      if (ans) D.text(maxG >= CFG.badGrade ? '마스크를 써요' : maxG >= 1 ? '손을 씻어요' : '', bx3 + bw3 / 2, wy, 23, ANS, 'center');
    }
    y += h2 + 3;

    // 3. 미세먼지 신호등 색칠하기
    var h3 = H_MM - M - 6 - y;
    section(D, x0, y, W, h3, '#A9D3F0', '#EEF7FD');
    secHead(D, x0 + 3.5, y + 2.2, W - 7, 3, '미세먼지 신호등을 색칠해요', easy ? '같은 색으로 칠해요' : '알맞은 색을 칠해요', '#4FA6DE');
    var ly = y + 14, lh = h3 - 17, lw = W - 8;
    // 신호등 몸통(가로)
    var bodyW = Math.min(lw - 46, 128), bodyX = x0 + 4, bodyH = Math.min(lh, 44), bodyY = ly + (lh - bodyH) / 2;
    D.box(bodyX + 3, bodyY + bodyH - 2, bodyW - 6, 4, 2, '#7B8794'); // 받침 그림자
    D.box(bodyX, bodyY, bodyW, bodyH - 3, 8, '#4A5868', '#2E3946', .9);
    var lampR = Math.min((bodyW - 10) / 8 - 1.5, (bodyH - 3) / 2 - 7);
    for (var li = 1; li <= 4; li++) {
      var lcx = bodyX + 5 + (bodyW - 10) / 8 * (2 * li - 1), lcy = bodyY + (bodyH - 3) / 2 - 3;
      var fill = ans ? LAMP[li] : '#fff';
      D.circle(lcx, lcy, lampR, fill, easy && !ans ? LAMP[li] : '#2E3946', easy && !ans ? 1.4 : .7);
      if (easy && !ans) { D.circle(lcx, lcy, 2.2, LAMP[li]); } // 쉬움: 가운데 작은 색 점(이 색으로 칠해요)
      D.text(WORDS[li], lcx, bodyY + bodyH - 6.3, li === 4 ? 13 : 15, '#fff', 'center');
      if (ans && !easy && li === maxG) D.ellipse(lcx, lcy + 2.2, lampR + 3, lampR + 5.2, ANS, 1.1);
    }
    // 오른쪽: 색 안내(쉬움) 또는 오늘 켜진 불 묻기
    var rx = bodyX + bodyW + 5, rw = x0 + W - 4 - rx;
    D.box(rx, ly, rw, lh, 4.5, '#fff');
    if (easy) {
      D.text('색', rx + rw / 2, ly + 6, 16, '#6B6B6B', 'center');
      [1, 2, 3, 4].forEach(function (li, i) {
        var yy = ly + 13 + i * ((lh - 16) / 4) + 2;
        D.circle(rx + 8, yy, 3.4, LAMP[li]);
        D.text(LAMP_WORD[li] + ' ' + WORDS[li], rx + 13.5, yy + .3, li === 4 ? 13 : 15, INK);
      });
    } else {
      D.text('오늘 켜진 불에', rx + rw / 2, ly + lh / 2 - 5, 17, INK, 'center');
      D.text('○ 해요', rx + rw / 2, ly + lh / 2 + 5, 17, INK, 'center');
    }

    // 바닥글
    var fy = H_MM - M - 1.5;
    D.sans(8.5); ctx.fillStyle = '#8A8A8A'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    var left = '오늘의 공기 학습지(' + (easy ? '쉬움' : '보통') + ')' + (data.sample ? ' · 예시 자료(연습용)' : ' · 등급: 상황판 오늘 자료');
    ctx.fillText(left, x0 * K, fy * K);
    ctx.textAlign = 'right'; ctx.fillStyle = '#555';
    var cr = (data.credit ? '자료: ' + data.credit + ' · ' : '') + '그림: 서울정문학교 자체 제작';
    ctx.fillText(cr, (x0 + W) * K, fy * K);
    return canvas;
  }

  // ── 아주 작은 PDF 작성기: 쪽마다 그림 한 장(A4 꽉 차게) ──
  var enc = new TextEncoder();
  function utf16hex(s) { var h = 'FEFF'; for (var i = 0; i < s.length; i++) h += ('000' + s.charCodeAt(i).toString(16).toUpperCase()).slice(-4); return '<' + h + '>'; }
  async function deflate(u8) {
    var cs = new CompressionStream('deflate'); // zlib 형식 = PDF FlateDecode
    var buf = await new Response(new Blob([u8]).stream().pipeThrough(cs)).arrayBuffer();
    return new Uint8Array(buf);
  }
  async function pageImage(canvas) {
    if (global.CompressionStream) {
      try {
        var w = canvas.width, h = canvas.height, px = canvas.getContext('2d').getImageData(0, 0, w, h).data, rgb = new Uint8Array(w * h * 3);
        for (var i = 0, j = 0; i < px.length; i += 4) { rgb[j++] = px[i]; rgb[j++] = px[i + 1]; rgb[j++] = px[i + 2]; }
        return { w: w, h: h, filter: 'FlateDecode', bytes: await deflate(rgb) };
      } catch (e) { console.warn('[학습지] 압축 실패 → JPEG', e); }
    }
    var b64 = canvas.toDataURL('image/jpeg', 0.95).split(',')[1], bin = atob(b64), u = new Uint8Array(bin.length);
    for (var k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    return { w: canvas.width, h: canvas.height, filter: 'DCTDecode', bytes: u };
  }
  async function makePdf(canvases, title) {
    var imgs = []; for (var i = 0; i < canvases.length; i++) imgs.push(await pageImage(canvases[i]));
    var PW = 595.28, PH = 841.89, parts = [], off = 0, xref = [];
    function put(x) { var u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); off += u.length; }
    function obj(n, body, stream) {
      xref[n] = off; put(n + ' 0 obj\n');
      if (stream) { put(body.replace('%LEN%', stream.length) + '\nstream\n'); put(stream); put('\nendstream\nendobj\n'); }
      else put(body + '\nendobj\n');
    }
    var n = imgs.length, kids = [];
    for (var p = 0; p < n; p++) kids.push((5 + p * 3) + ' 0 R');
    put('%PDF-1.4\n'); put(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A])); // 이진 파일 표시
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>');
    obj(3, '<< /Title ' + utf16hex(title || '학습지') + ' /Creator ' + utf16hex('서울정문학교 상황판') + ' /Producer (dust-worksheet.js) >>');
    obj(4, '<< >>');
    imgs.forEach(function (im, p) {
      var pg = 5 + p * 3, ct = pg + 1, io = pg + 2;
      obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /XObject << /Im0 ' + io + ' 0 R >> >> /Contents ' + ct + ' 0 R >>');
      var cs = enc.encode('q ' + PW + ' 0 0 ' + PH + ' 0 0 cm /Im0 Do Q');
      obj(ct, '<< /Length %LEN% >>', cs);
      obj(io, '<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /' + im.filter + ' /Length %LEN% >>', im.bytes);
    });
    var total = 5 + n * 3, x = off;
    var xs = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
    for (var q = 1; q < total; q++) xs += ('0000000000' + xref[q]).slice(-10) + ' 00000 n \n';
    put(xs + 'trailer\n<< /Size ' + total + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + x + '\n%%EOF\n');
    return new Blob(parts, { type: 'application/pdf' });
  }

  // 이 기기에서 고른 우리 반(상황판·시간표 설정 jm-weather.tt.class). 없으면 빈칸. 학생 이름은 다루지 않아요.
  function myClass() {
    try { var c = JSON.parse(localStorage.getItem('jm-weather.tt.class') || 'null'); if (c && +c.grade > 0 && +c.classNo > 0) return { grade: +c.grade, classNo: +c.classNo }; } catch (e) {}
    return { grade: '', classNo: '' };
  }

  // ── 바깥에서 쓰는 기능 ──
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function pagesFor(level) { return level === 'answer' ? [{ level: 'easy', answer: true }, { level: 'normal', answer: true }] : [{ level: level === 'normal' ? 'normal' : 'easy', answer: false }]; }
  async function render(o) {
    var icons = await prepare(), data = o.data || {};
    return pagesFor(o.level).map(function (p) { return drawPage(document.createElement('canvas'), data, p, icons); });
  }
  function fileName(o) {
    var d = (o.data && o.data.date instanceof Date) ? o.data.date : new Date();
    return o.level === 'answer' ? '오늘의공기_정답지_' + ymd(d) + '.pdf' : '오늘의공기_학습지_' + ymd(d) + '_' + (o.level === 'normal' ? '보통' : '쉬움') + '.pdf';
  }
  async function pdf(o) {
    var cv = await render(o), name = fileName(o);
    var blob = await makePdf(cv, name.replace(/\.pdf$/, '').replace(/_/g, ' '));
    return { blob: blob, name: name, canvases: cv };
  }
  async function download(o) {
    var r = await pdf(o), url = URL.createObjectURL(r.blob), a = document.createElement('a');
    a.href = url; a.download = r.name; a.rel = 'noopener'; a.style.display = 'none';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 60000);
    return r;
  }
  // 바로 인쇄: 같은 그림을 숨은 틀에 A4로 놓고 인쇄 창을 열어요(여백 0, 그림 안에 12mm 여백이 들어 있음)
  async function print(o) {
    var cv = await render(o);
    var urls = await Promise.all(cv.map(function (c) { return new Promise(function (res) { c.toBlob(function (b) { res(URL.createObjectURL(b)); }, 'image/png'); }); }));
    var old = document.getElementById('dustWsPrint'); if (old) old.remove();
    var f = document.createElement('iframe'); f.id = 'dustWsPrint'; f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
    document.body.appendChild(f);
    var doc = f.contentDocument;
    doc.open(); doc.write('<!doctype html><html><head><meta charset="utf-8"><title>' + fileName(o).replace(/\.pdf$/, '') + '</title><style>@page{size:A4 portrait;margin:0}html,body{margin:0;padding:0}img{display:block;width:210mm;height:297mm;break-after:page;page-break-after:always}img:last-child{break-after:auto;page-break-after:auto}</style></head><body>' +
      urls.map(function (u) { return '<img src="' + u + '" alt="">'; }).join('') + '</body></html>'); doc.close();
    await Promise.all([].map.call(doc.images, function (im) { return im.complete ? 1 : new Promise(function (r) { im.onload = im.onerror = r; }); }));
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { console.warn(e); } }, 50);
    setTimeout(function () { urls.forEach(URL.revokeObjectURL); }, 120000);
    return cv;
  }

  global.DustWorksheet = { CFG: CFG, render: render, pdf: pdf, download: download, print: print, fileName: fileName, drawPage: drawPage, prepare: prepare, makePdf: makePdf };
})(window);
