/* outfit-sheet.js — 「오늘의 옷차림 학습지」 (A4 세로 한 장)
 * 상황판 '오늘 옷차림' 창에서 버튼을 누르면 브라우저 안에서 바로 PDF 파일을 만들어 내려받아요(dust-worksheet.js 와 같은 방식).
 *  - 그림판(canvas)에 학습지를 그리고(주아체), 그 그림을 A4 PDF 한 쪽으로 감싸요(글자가 그림이라 한글이 안 깨져요).
 *  - 그림: 정이·무니 옷 층(img/mascot/outfits), 옷 카드(img/outfit, img/icons), 기상청 날씨 그림(img/kma), 미세먼지 얼굴 — 모두 상황판에 있는 그림
 *  - 쉬움: ① 날씨에 ○ ② 입을 옷에 ○(그림 8장 이상) ③ 옷 입은 정이·무니 색칠하기 + 따라 쓰기
 *    보통: ① ② ○(12장) ③ 옷 그리고 색칠하기 + '오늘은 ( )이 필요해요' 쓰기 / 정답지: 쉬움·보통 정답 두 쪽
 *  - 정답(어떤 옷이 필요한가)은 js/outfit-kit.js 가 마스코트와 같은 규칙(JMOutfit)으로 정해요.
 * 쓰는 법: JMOutfitSheet.download({ level:'easy'|'normal'|'answer', data }) · .print({...}) · .preview(box, data) · .composite(layers, view, px)
 *   data = { plan: JMOutfitKit.plan(...), date: Date, slot: {word, icon}|null, sample: bool }
 */
(function (global) {
  'use strict';
  var ROOT = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/js\/[^\/]*$/, '') : ''; })();
  var K = global.JMOutfitKit;
  var DPI = 200, KP = DPI / 25.4, W_MM = 210, H_MM = 297, M = 12, PT = 25.4 / 72;
  var INK = '#404040', TRACE = '#BFBFBF', ANS = '#E5484D', LINE = '#9A9A9A';
  var FONT = 'Jua';
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var DUSTIMG = { 1: 'dust_good', 2: 'dust_normal', 3: 'dust_bad', 4: 'dust_verybad' };
  var WXOPT = [['clear', '맑음', 'kma_01_clear.png'], ['cloud', '구름', 'kma_02_mostly_cloudy.png'], ['rain', '비', 'kma_04_rain.png'], ['snow', '눈', 'kma_07_snow.png']];
  // 기온 4칸(더워요·따뜻해요·쌀쌀해요·추워요) — 이름·색·온도계 높이는 js/temp-bands.js 하나에서 가져와요
  var FEELOPT = ((global.JMTempBands && global.JMTempBands.S4) || []).map(function (s) { return [s.id, s.word, s.color, s.level]; });
  var FILL = ['padding', 'tshirt', 'umbrella', 'shorts', 'scarf', 'sunhat', 'longsleeve', 'pants', 'mask', 'gloves', 'boots', 'jumper', 'coat', 'fan', 'cardigan', 'raincoat', 'earmuffs', 'windbreaker', 'trench', 'sunglasses', 'winterboots'];
  var KEYPRI = ['umbrella', 'mask', 'padding', 'coat', 'trench', 'windbreaker', 'jumper', 'cardigan', 'raincoat', 'handwarmer', 'drink', 'sunhat', 'fan', 'longsleeve', 'tshirt'];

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
        if (document.fonts && document.fonts.check('40px ' + FONT, '가')) { await document.fonts.load('40px ' + FONT, '오늘의 옷차림'); if (document.fonts.check('40px ' + FONT, '가')) return true; }
        if (global.FontFace) { var f = new FontFace(FONT, 'url(' + ROOT + 'fonts/Jua-Regular.woff2)'); await f.load(); document.fonts.add(f); return true; }
      } catch (e) { console.warn('[옷차림 학습지] 글꼴 준비 실패 — 기본 글꼴로 그려요', e); }
      return false;
    })();
    return fontP;
  }
  var PDFW = null;
  function loadPdf() {
    if (global.DustWorksheet && global.DustWorksheet.makePdf) return Promise.resolve(global.DustWorksheet.makePdf);
    if (!PDFW) PDFW = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = ROOT + 'js/dust-worksheet.js' + (global.APP_V ? '?v=' + global.APP_V : ''); s.onload = function () { res(global.DustWorksheet.makePdf); }; s.onerror = function () { PDFW = null; rej(new Error('pdf')); }; document.head.appendChild(s); });
    return PDFW;
  }
  var V = function (u) { return ROOT + u + (global.APP_V ? '?v=' + global.APP_V : ''); };

  // ── 정이·무니 그림 만들기(층 겹치기 · 색칠용 선그림) ──
    function cnv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  // 색칠용: 어두운 선은 남기고, 나머지는 흰색(base) 또는 아주 옅은 회색(옷)으로
  function lineArt(img, fill) {
    var c = cnv(img.naturalWidth, img.naturalHeight), x = c.getContext('2d'); x.drawImage(img, 0, 0);
    var d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    for (var i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 12) continue;
      var l = .3 * p[i] + .59 * p[i + 1] + .11 * p[i + 2];
      if (l < 105) { p[i] = p[i + 1] = p[i + 2] = 50; p[i + 3] = 255; }
      else { var f = fill; p[i] = p[i + 1] = p[i + 2] = f; p[i + 3] = p[i + 3] < 255 ? p[i + 3] : 255; }
    }
    x.putImageData(d, 0, 0); return c;
  }
  var layerImgs = {};
  async function layerImg(n) { if (!layerImgs[n]) layerImgs[n] = await loadImg(V('img/mascot/outfits/' + n + '.png')); return layerImgs[n]; }
  // 정이·무니 한 쌍: mode 'color'(옷 입은 모습) | 'outline'(선만) | 'trace'(선 + 옷 모양 옅은 회색)
  async function pairCanvas(layers, mode, px, crop) {
    var CR = crop || K.cropFor(layers);
    var base = await layerImg('base'), ls = await Promise.all(layers.map(layerImg));
    var sc = px / CR[2], c = cnv(Math.round(CR[2] * sc), Math.round(CR[3] * sc)), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    function put(im, art) { if (!im) return; var s = art ? lineArt(im, art) : im; x.drawImage(s, CR[0], CR[1], CR[2], CR[3], 0, 0, c.width, c.height); }
    var back = [], front = [];
    layers.forEach(function (n, i) { (K.BACK.indexOf(n) >= 0 ? back : front).push(ls[i]); });
    if (mode === 'color') { back.forEach(function (im) { put(im); }); put(base); front.forEach(function (im) { put(im); }); }
    else if (mode === 'trace') { back.forEach(function (im) { put(im, 238); }); put(base, 255); front.forEach(function (im) { put(im, 232); }); }
    else put(base, 255);
    return c;
  }
  // 바깥(PPT 등)에서 쓰는: 층 목록 → 그림 주소
  async function composite(layers, view, px) { await loadFont(); var c = await pairCanvas(layers, 'color', px || 900); return c.toDataURL('image/png'); }

  // ── 그리기 도우미(단위: mm) ──
  function mk(ctx) {
    var D = {
      ctx: ctx,
      font: function (pt) { ctx.font = (pt * PT * KP).toFixed(1) + 'px "' + FONT + '", "Noto Sans KR", "Malgun Gothic", sans-serif'; },
      sans: function (pt) { ctx.font = (pt * PT * KP).toFixed(1) + 'px "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif'; },
      rr: function (x, y, w, h, r) { x *= KP; y *= KP; w *= KP; h *= KP; r = Math.min(r * KP, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); },
      box: function (x, y, w, h, r, fill, stroke, lw, dash) { D.rr(x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.save(); ctx.strokeStyle = stroke; ctx.lineWidth = (lw || .8) * KP; if (dash) ctx.setLineDash(dash.map(function (v) { return v * KP; })); ctx.stroke(); ctx.restore(); } },
      text: function (s, x, y, pt, color, align, base) { D.font(pt); ctx.fillStyle = color || INK; ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'middle'; ctx.fillText(s, x * KP, y * KP); },
      tw: function (s, pt) { D.font(pt); return ctx.measureText(s).width / KP; },
      circle: function (cx, cy, r, fill, stroke, lw) { ctx.beginPath(); ctx.arc(cx * KP, cy * KP, r * KP, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = (lw || .8) * KP; ctx.stroke(); } },
      ellipse: function (cx, cy, rx, ry, stroke, lw) { ctx.beginPath(); ctx.ellipse(cx * KP, cy * KP, rx * KP, ry * KP, 0, 0, Math.PI * 2); ctx.strokeStyle = stroke; ctx.lineWidth = lw * KP; ctx.stroke(); },
      img: function (im, x, y, w, h) { if (im) ctx.drawImage(im, x * KP, y * KP, w * KP, h * KP); },
      fit: function (im, x, y, w, h) { if (!im) return; var iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, s = Math.min(w / iw, h / ih); D.img(im, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s); },
      line: function (x1, y1, x2, y2, color, lw, dash) { ctx.save(); ctx.beginPath(); ctx.moveTo(x1 * KP, y1 * KP); ctx.lineTo(x2 * KP, y2 * KP); ctx.strokeStyle = color; ctx.lineWidth = lw * KP; ctx.lineCap = 'round'; if (dash) ctx.setLineDash(dash.map(function (v) { return v * KP; })); ctx.stroke(); ctx.restore(); }
    };
    return D;
  }
  function secHead(D, x, y, w, n, title, how, numColor) {
    D.circle(x + 4.75, y + 4.75, 4.75, numColor); D.text(String(n), x + 4.75, y + 5, 19, '#fff', 'center'); D.text(title, x + 12, y + 5, 23);
    if (how) { var tw = D.tw(how, 15) + 5; D.box(x + w - tw, y + .6, tw, 8.4, 4, 'rgba(255,255,255,.8)'); D.text(how, x + w - tw / 2, y + 4.9, 15, '#6B6B6B', 'center'); }
  }
  function section(D, x, y, w, h, border, bg) { D.box(x, y, w, h, 6, bg, border, 1.1); }
  function thermo(D, cx, cy, h, color, level) { // 온도계 그림
    var w = h * .26, ctx = D.ctx;
    D.rr(cx - w / 2, cy - h / 2, w, h * .78, w / 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#7B8794'; ctx.lineWidth = .7 * KP; ctx.stroke();
    D.circle(cx, cy + h * .34, h * .21, color, '#7B8794', .7);
    var fh = h * .66 * level; D.box(cx - w * .22, cy + h * .3 - fh, w * .44, fh, w * .2, color);
    D.circle(cx, cy + h * .34, h * .15, color);
  }

  // ── 오늘 자료 → 학습지 답 ──
  function info(data) {
    var P = data.plan, i = P.info || {}, W = K.wxOf(P, data.slot), word = W.word;
    var wk = /눈/.test(word) ? 'snow' : /비|소나기|이슬/.test(word) ? 'rain' : /맑/.test(word) ? 'clear' : 'cloud';
    var s4 = global.JMTempBands && global.JMTempBands.s4OfBand(P.band), fk = s4 ? s4.id : null;   // 체감온도 8구간 → 4칸
    var need = P.items.slice();
    var N = Math.min(12, Math.max(8, need.length + 3));
    var normalN = 12, easyN = need.length <= 8 ? 8 : 12;
    function grid(n) { var out = need.slice(); FILL.forEach(function (k) { if (out.length < n && out.indexOf(k) < 0) out.push(k); }); return out.sort(function (a, b) { return K.ORDER.indexOf(a) - K.ORDER.indexOf(b); }); }
    var key = KEYPRI.filter(function (k) { return need.indexOf(k) >= 0; })[0] || need[0] || 'longsleeve';
    var kw = K.labelOf(key);
    return { P: P, word: word, wk: wk, fk: fk, temp: K.temp(P), feels: K.feelsT(P), dust: +i.dust || 0, need: need, grid: { easy: grid(easyN), normal: grid(normalN) }, key: key, kw: kw, kwp: (/[가-힣]$/.test(kw) && (kw.charCodeAt(kw.length - 1) - 0xAC00) % 28 !== 0) ? '이' : '가', icon: W.icon };
  }

  // ── 한 쪽 그리기 ── opt: { level:'easy'|'normal', answer:bool }
  async function drawPage(canvas, data, opt, A) {
    var ctx = canvas.getContext('2d'), D = mk(ctx);
    canvas.width = Math.round(W_MM * KP); canvas.height = Math.round(H_MM * KP);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    var easy = opt.level !== 'normal', ans = !!opt.answer, I = A.info;
    var d = data.date instanceof Date ? data.date : new Date();
    var x0 = M, y = M, W = W_MM - 2 * M;

    // 머리
    D.box(x0, y, W, 15, 6, '#EAF7F2', '#A6DCCB', 1.1);
    D.img(A.menu, x0 + 2.5, y + 1.5, 12, 12);
    D.text('오늘의 옷차림', x0 + 17, y + 8, 24);
    var dt = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAYS[d.getDay()] + '요일';
    D.text(dt, x0 + 17 + D.tw('오늘의 옷차림', 24) + 4, y + 8.4, 14, '#2E8C73');
    if (ans) {
      var st = '교사용 정답지 · ' + (easy ? '쉬움' : '보통'), sw = D.tw(st, 16) + 7;
      ctx.save(); ctx.translate((x0 + W - 3 - sw / 2) * KP, (y + 7.5) * KP); ctx.rotate(-0.03); D.box(-sw / 2, -5, sw, 10, 3, '#fff', ANS, .8); D.text(st, 0, .3, 16, ANS, 'center'); ctx.restore();
    } else { D.text('이름', x0 + W - 46, y + 8.4, 20); D.line(x0 + W - 33, y + 12, x0 + W - 4, y + 12, LINE, .7); }
    y += 15 + 2.5;

    // 오늘 날씨 (진짜 오늘 값이 미리 채워져 있어요)
    var hw = 22;
    section(D, x0, y, W, hw, '#F3C59F', '#FFF8EE');
    D.text('오늘 날씨', x0 + 5, y + hw / 2, 17, '#B8651F');
    var cx = x0 + 34, cw = (W - 34 - 4 - 4) / 3;
    function wcell(i, label, val, im, big) {
      var bx = cx + i * (cw + 2); D.box(bx, y + 2.5, cw, hw - 5, 4, '#fff');
      D.fit(im, bx + 1.5, y + 3.5, 14, hw - 7);
      D.text(label, bx + 17, y + 7.2, 12, '#7A7A7A'); D.text(val, bx + 17, y + 14, big || 21, INK);
    }
    wcell(0, '날씨', I.word, A.wx);
    D.box(cx + 1 * (cw + 2), y + 2.5, cw, hw - 5, 4, '#fff'); thermo(D, cx + 1 * (cw + 2) + 7.5, y + hw / 2, hw - 7, '#E5484D', .65);
    D.text('기온', cx + 1 * (cw + 2) + 17, y + 7.2, 12, '#7A7A7A'); D.text(I.temp == null ? '-' : I.temp + '도', cx + 1 * (cw + 2) + 17, y + 14, 21, INK);
    wcell(2, '미세먼지', I.dust ? K.DUSTW[I.dust] : '정보 없음', A.dust, I.dust === 4 ? 17 : 21);
    y += hw + 2.5;

    // ① 오늘 날씨는?
    var h1 = 40;
    section(D, x0, y, W, h1, '#A9D3F0', '#EEF7FD');
    secHead(D, x0 + 3.5, y + 2, W - 7, 1, '오늘 날씨는 어때요?', '그림에 ○ 해요', '#4FA6DE');
    var ow = (W - 8 - 3 * 2.5) / 4, oy = y + 12.5, oh = 12.5;
    WXOPT.forEach(function (o, i) {
      var bx = x0 + 4 + i * (ow + 2.5); D.box(bx, oy, ow, oh, 3.5, '#fff');
      D.fit(A.wxo[o[0]], bx + 2, oy + .8, 10.5, oh - 1.6); D.text(o[1], bx + ow / 2 + 5.5, oy + oh / 2 + .3, 18, INK, 'center');
      if (ans && I.wk === o[0]) D.ellipse(bx + ow / 2, oy + oh / 2, ow / 2 + .2, oh / 2 + .8, ANS, 1);
    });
    var fy = oy + oh + 2.5, fw = (W - 8 - 3 * 2.5) / 4;
    FEELOPT.forEach(function (o, i) {
      var bx = x0 + 4 + i * (fw + 2.5); D.box(bx, fy, fw, oh, 3.5, '#fff');
      thermo(D, bx + 6.5, fy + oh / 2, oh - 2, o[2], o[3]); D.text(o[1], bx + fw / 2 + 5, fy + oh / 2 + .3, 18, INK, 'center');
      if (ans && I.fk === o[0]) D.ellipse(bx + fw / 2, fy + oh / 2, fw / 2 + .2, oh / 2 + .8, ANS, 1);
    });
    y += h1 + 2.5;

    // ② 오늘 입을 옷에 ○
    var list = I.grid[easy ? 'easy' : 'normal'], rows = Math.ceil(list.length / 4), chH = easy && rows < 3 ? 34 : 29, h2 = 12.5 + rows * (chH + 2) + 2;
    section(D, x0, y, W, h2, '#A6DCCB', '#ECF8F3');
    secHead(D, x0 + 3.5, y + 2, W - 7, 2, '오늘 입을 옷에 ○ 해요', ans ? '필요한 것 ' + I.need.length + '가지' : '모두 찾아요', '#48AF95');
    var cw2 = (W - 8 - 3 * 2.5) / 4;
    list.forEach(function (k, i) {
      var r = Math.floor(i / 4), c = i % 4, bx = x0 + 4 + c * (cw2 + 2.5), by = y + 12.5 + r * (chH + 2);
      D.box(bx, by, cw2, chH, 4, '#fff');
      var isz = chH - 11; D.fit(A.icons[k], bx + (cw2 - isz) / 2, by + 1.5, isz, isz);
      D.text(K.labelOf(k), bx + cw2 / 2, by + chH - 4.8, easy ? 19 : 17, INK, 'center');
      if (ans && I.need.indexOf(k) >= 0) D.ellipse(bx + cw2 / 2, by + chH / 2, cw2 / 2 + .3, chH / 2 + .6, ANS, 1);
    });
    y += h2 + 2.5;

    // ③ 정이·무니
    var h3 = H_MM - M - 6 - y;
    section(D, x0, y, W, h3, '#C9B6E4', '#F6F1FC');
    secHead(D, x0 + 3.5, y + 2, W - 7, 3, ans ? '정이·무니는 이렇게 입어요' : easy ? '정이·무니에게 옷을 색칠해요' : '정이·무니에게 옷을 입혀요', ans ? '' : easy ? '옅은 옷에 색칠' : '옷을 그리고 색칠', '#8E7BB8');
    var ay = y + 12, ah = h3 - 14, aw = ah * A.pairColor.width / A.pairColor.height;
    if (aw > W * .52) { aw = W * .52; ah = aw * A.pairColor.height / A.pairColor.width; }
    D.box(x0 + 4, ay, aw + 4, ah + 2, 4.5, '#fff');
    D.fit(ans ? A.pairColor : easy ? A.pairTrace : A.pairLine, x0 + 6, ay + 1, aw, ah);
    // 오른쪽: 문장 쓰기
    var rx = x0 + 4 + aw + 4 + 4, rw = x0 + W - 4 - rx, ry = ay;
    D.box(rx, ry, rw, ah + 2, 4.5, '#fff');
    D.text('오늘은', rx + 5, ry + 15, 21);
    var bx = rx + 5 + D.tw('오늘은', 21) + 3, bw = Math.min(rw - 10 - D.tw('오늘은', 21) - 3, 60), wy = ry + 15;
    D.box(bx, wy - 7, bw, 14, 4, '#fff', '#C9B6E4', .9);
    if (ans || easy) D.text(I.kw, bx + bw / 2, wy + .6, I.kw.length > 3 ? 20 : 26, ans ? ANS : TRACE, 'center');
    D.text((easy || ans ? I.kwp : '이(가)') + ' 필요해요.', rx + 5, ry + 31, 21);
    D.text(easy ? '글자를 따라 써요' : '알맞은 말을 써요', rx + rw - 4, ry + 4.5, 13, '#8A8A8A', 'right');
    if (!easy && !ans) D.text('(예: 우산)', rx + rw - 4, ry + 36, 13, '#8A8A8A', 'right');
    // 이유 쓰기 줄(보통) / 정답: 이유
    var ly = ry + 44, roomy = ry + 53 < y + h3;
    if (!easy) {
      D.text('이유:', rx + 5, ly + 8, 16, '#6B6B6B'); D.line(rx + 22, ly + 12, rx + rw - 5, ly + 12, LINE, .7);
      if (ans) D.text(K.reasonFor(I.key, I.P), rx + 23, ly + 8.6, 13, ANS);
    } else if (roomy) {
      D.text(ans ? '필요한 옷: ' + I.need.map(K.labelOf).join(', ') : '그림 속 옷의 이름을 읽어 봐요', rx + 5, ly + 8, ans ? 13 : 15, ans ? ANS : '#6B6B6B');
    }
    // 바닥글
    var ft = H_MM - M - 1.5;
    D.sans(8.5); ctx.fillStyle = '#8A8A8A'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('오늘의 옷차림 학습지(' + (easy ? '쉬움' : '보통') + ')' + (data.sample ? ' · 예시 자료(연습용)' : ''), x0 * KP, ft * KP);
    ctx.textAlign = 'right'; ctx.fillStyle = '#555';
    ctx.fillText('날씨 그림: 기상청 날씨누리(공공누리 제4유형) · 그림: 서울정문학교 자체 제작', (x0 + W) * KP, ft * KP);
    return canvas;
  }

  async function prepare(data) {
    var I = info(data), A = { info: I };
    await loadFont();
    var keys = {}; I.grid.easy.concat(I.grid.normal).forEach(function (k) { keys[k] = 1; });
    var kl = Object.keys(keys);
    var ims = await Promise.all(kl.map(function (k) { return loadImg(K.iconUrl(k, 'j').replace(/^/, ROOT)); }));
    A.icons = {}; kl.forEach(function (k, i) { A.icons[k] = ims[i]; });
    A.wxo = {}; await Promise.all(WXOPT.map(function (o) { return loadImg(V('img/kma/' + o[2])).then(function (im) { A.wxo[o[0]] = im; }); }));
    A.wx = await loadImg(/^https?:|^\//.test(I.icon) ? I.icon : ROOT + I.icon.replace(/^\.?\//, ''));
    A.dust = I.dust ? await loadImg(V('img/icons/dust_kma/' + DUSTIMG[I.dust] + '.png')) : null;
    A.menu = await loadImg(V('img/outfit/menu_activity.svg'));
    var layers = data.plan.layers;
    var r = await Promise.all([pairCanvas(layers, 'color', 1100), pairCanvas(layers, 'trace', 1100), pairCanvas([], 'outline', 1100, K.cropFor(layers))]);
    A.pairColor = r[0]; A.pairTrace = r[1]; A.pairLine = r[2];
    return A;
  }
  function pagesFor(level) { return level === 'answer' ? [{ level: 'easy', answer: true }, { level: 'normal', answer: true }] : [{ level: level === 'normal' ? 'normal' : 'easy', answer: false }]; }
  async function render(o) {
    var A = await prepare(o.data), out = [];
    for (var i = 0, ps = pagesFor(o.level); i < ps.length; i++) out.push(await drawPage(document.createElement('canvas'), o.data, ps[i], A));
    return out;
  }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function fileName(o) {
    var d = (o.data && o.data.date instanceof Date) ? o.data.date : new Date();
    return o.level === 'answer' ? '오늘의옷차림_정답지_' + ymd(d) + '.pdf' : '오늘의옷차림_학습지_' + ymd(d) + '_' + (o.level === 'normal' ? '보통' : '쉬움') + '.pdf';
  }
  async function pdf(o) {
    var mp = await loadPdf(), cv = await render(o), name = fileName(o);
    var blob = await mp(cv, name.replace(/\.pdf$/, '').replace(/_/g, ' '));
    return { blob: blob, name: name, canvases: cv };
  }
  async function download(o) {
    var r = await pdf(o), url = URL.createObjectURL(r.blob), a = document.createElement('a');
    a.href = url; a.download = r.name; a.rel = 'noopener'; a.style.display = 'none'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 60000);
    return r;
  }
  async function print(o) {
    var cv = await render(o);
    var urls = await Promise.all(cv.map(function (c) { return new Promise(function (res) { c.toBlob(function (b) { res(URL.createObjectURL(b)); }, 'image/png'); }); }));
    var old = document.getElementById('ofWsPrint'); if (old) old.remove();
    var f = document.createElement('iframe'); f.id = 'ofWsPrint'; f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
    document.body.appendChild(f);
    var doc = f.contentDocument; doc.open();
    doc.write('<!doctype html><html><head><meta charset="utf-8"><title>' + fileName(o).replace(/\.pdf$/, '') + '</title><style>@page{size:A4 portrait;margin:0}html,body{margin:0;padding:0}img{display:block;width:210mm;height:297mm;break-after:page;page-break-after:always}img:last-child{break-after:auto;page-break-after:auto}</style></head><body>' + urls.map(function (u) { return '<img src="' + u + '" alt="">'; }).join('') + '</body></html>'); doc.close();
    await Promise.all([].map.call(doc.images, function (im) { return im.complete ? 1 : new Promise(function (r) { im.onload = im.onerror = r; }); }));
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { console.warn(e); } }, 50);
    setTimeout(function () { urls.forEach(URL.revokeObjectURL); }, 120000);
    return cv;
  }

  // 미리 보기(창 안에서 쉬움·보통·정답지를 넘겨 보며 내려받기·인쇄)
  async function preview(box, data) {
    var pages = await Promise.all([render({ level: 'easy', data: data }), render({ level: 'normal', data: data }), render({ level: 'answer', data: data })]);
    var tabs = [['쉬움', pages[0][0], 'easy'], ['보통', pages[1][0], 'normal'], ['정답지(쉬움)', pages[2][0], 'answer'], ['정답지(보통)', pages[2][1], 'answer']];
    var ov = document.createElement('div'); ov.className = 'ofm-pv';
    ov.innerHTML = '<img class="pg" alt="학습지 미리 보기"><div class="side">' + tabs.map(function (t, i) { return '<button type="button" data-t="' + i + '">' + t[0] + '</button>'; }).join('') +
      '<button type="button" data-a="dl">내려받기 (PDF)</button><button type="button" data-a="pr">바로 인쇄</button><button type="button" class="x" data-a="x">닫기</button></div>';
    box.appendChild(ov);
    var cur = 0, im = ov.querySelector('.pg');
    function show(i) { cur = i; im.src = tabs[i][1].toDataURL('image/jpeg', .9); ov.querySelectorAll('[data-t]').forEach(function (b) { b.classList.toggle('on', +b.dataset.t === i); }); }
    show(0);
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t != null) show(+b.dataset.t);
      else if (b.dataset.a === 'x') ov.remove();
      else if (b.dataset.a === 'dl') download({ level: tabs[cur][2], data: data });
      else if (b.dataset.a === 'pr') print({ level: tabs[cur][2], data: data });
    });
    return ov;
  }

  global.JMOutfitSheet = { render: render, pdf: pdf, download: download, print: print, preview: preview, fileName: fileName, composite: composite, pairCanvas: pairCanvas, loadImg: loadImg, info: info };
})(window);
