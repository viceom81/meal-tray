/*
 * outfit-ppt.js — 「오늘의 옷차림」 PPT(.pptx) 만들기 (16:9, 맑은 고딕, 브라우저 안에서 PptxGenJS)
 * ------------------------------------------------------------
 * JMOutfitPpt.make({ plan, date, slot, sample }, { download: true|false }) → Promise<{ fileName, base64? }>
 * 순서(7~9장): 표지 → 오늘 날씨 → 무엇을 입을까요? → 정답 → 입을 옷 카드 → (비·눈이 오면) 우산 → (미세먼지 나쁨이면) 마스크 → 연습 날씨 3가지 → 정리
 * 정답·그림은 상황판 마스코트와 같은 규칙(JMOutfit)·같은 옷 층 그림이에요. PptxGenJS(MIT)는 ../vendor/pptxgen.bundle.js 를 처음 누를 때만 불러와요.
 */
(function (global) {
  'use strict';
  var ROOT = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/js\/[^\/]*$/, '') : ''; })();
  var K = global.JMOutfitKit, S = function () { return global.JMOutfitSheet; };
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var FONT = '맑은 고딕', INK = '404040', GREEN = '48AF95', CREAM = 'FFFDF6', W = 13.333;
  var DUSTIMG = { 1: 'dust_good', 2: 'dust_normal', 3: 'dust_bad', 4: 'dust_verybad' };

  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('PptxGenJS 파일을 못 불러왔어요')); }; document.head.appendChild(s); }); }
  function ensureLib() { return global.PptxGenJS ? Promise.resolve() : loadScript(ROOT + '../vendor/pptxgen.bundle.js'); }
  function urlData(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { res(null); }; fr.readAsDataURL(b); }); }).catch(function () { return null; });
  }
  function noData(u) { return u ? u.replace(/^data:/, '') : null; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function abs(u) { return /^(https?:|data:|\/)/.test(u) ? u : ROOT + u.replace(/^\.?\//, ''); }

  function thermPng() { // 온도계 그림(직접 그림)
    var c = document.createElement('canvas'); c.width = 240; c.height = 240; var x = c.getContext('2d');
    x.lineWidth = 9; x.strokeStyle = '#7B8794'; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(88, 20, 64, 150, 32); x.fill(); x.stroke();
    x.fillStyle = '#E5484D'; x.beginPath(); x.arc(120, 180, 44, 0, 7); x.fill(); x.stroke(); x.fillRect(108, 70, 24, 110);
    return noData(c.toDataURL('image/png'));
  }
  function make(ctx, opts) {
    opts = opts || {};
    var P = ctx.plan, I = P.info || {}, T = ctx.date instanceof Date ? ctx.date : new Date();
    var wx = K.wxOf(P, ctx.slot), t = K.temp(P), f = K.feelsT(P), dg = +I.dust || 0;
    var rainy = !!(I.rain || I.snow), dusty = !!I.mask;
    var practice = [['cold', '추운 날'], ['hot', '더운 날'], ['rain', '비 오는 날']].map(function (x) { return { id: x[0], label: x[1], plan: K.planFor(x[0]) }; });
    return ensureLib().then(function () {
      var jobs = {
        base: S().composite([], 'both', 900), dressed: S().composite(P.layers, 'both', 1000),
        wx: urlData(abs(wx.icon)), dust: dg ? urlData(abs('img/icons/dust_kma/' + DUSTIMG[dg] + '.png')) : Promise.resolve(null), wind: urlData(abs('img/icons/weather_06_wind.png')),
        therm: Promise.resolve(thermPng()),
        umb: urlData(abs(K.iconUrl('umbrella'))), maskI: urlData(abs(K.iconUrl('mask')))
      };
      if (rainy) jobs.pumb = S().composite([I.snow ? 'umbrella_snow_back' : 'umbrella_back'], 'both', 900);
      if (dusty) jobs.pmask = S().composite(['mask'], 'both', 900);
      P.items.forEach(function (k) { jobs['i_' + k] = urlData(abs(K.iconUrl(k, 'j'))); });
      practice.forEach(function (p) { jobs['p_' + p.id] = S().composite(p.plan.layers, 'both', 800); });
      var keys = Object.keys(jobs);
      return Promise.all(keys.map(function (k) { return jobs[k]; })).then(function (vals) { var D = {}; keys.forEach(function (k, i) { D[k] = noData(vals[i]); }); return build(D); });
    });

    function build(D) {
      var pptx = new global.PptxGenJS(); pptx.layout = 'LAYOUT_WIDE';
      pptx.author = '서울정문학교'; pptx.company = '서울정문학교'; pptx.title = '오늘의 옷차림 ' + iso(T);
      var R = pptx.ShapeType.roundRect;
      var dateStr = (T.getMonth() + 1) + '월 ' + T.getDate() + '일 ' + DAYS[T.getDay()] + '요일';
      function text(s, tx, o) { s.addText(tx, Object.assign({ fontFace: FONT, color: INK, bold: true, align: 'center', valign: 'middle', margin: 0 }, o)); }
      function card(s, o) { s.addShape(R, { x: o.x, y: o.y, w: o.w, h: o.h, fill: { color: o.fill || 'FFFFFF' }, line: { color: o.line || GREEN, width: o.lw || 4 }, rectRadius: o.r || 0.3 }); }
      function slide(title) {
        var s = pptx.addSlide(); s.background = { color: CREAM };
        s.addShape(R, { x: 0.15, y: 0.15, w: 13.03, h: 7.2, fill: { color: CREAM }, line: { color: GREEN, width: 5 }, rectRadius: 0.35 });
        text(s, title, { x: 0.8, y: 0.35, w: W - 1.6, h: 1.1, fontSize: 46 });
        text(s, '서울정문학교 · 오늘의 옷차림', { x: 0.5, y: 6.85, w: 8, h: 0.35, fontSize: 12, color: '8A99A6', align: 'left', bold: false });
        return s;
      }
      function pic(s, d, x, y, w, h) { if (d) s.addImage({ data: d, x: x, y: y, w: w, h: h }); }
      var AR = 360 / 336; // 정이·무니 그림 가로세로 비
      var names = P.names.join(', ') || P.items.map(K.labelOf).join(', ');

      // 1 표지
      var s0 = pptx.addSlide(); s0.background = { color: 'FFFFFF' };
      s0.addShape(pptx.ShapeType.ellipse, { x: W / 2 - 3.2, y: 0.5, w: 6.4, h: 4.7, fill: { color: 'DFF5EE' }, line: { color: 'BFE9DD', width: 2 } });
      pic(s0, D.base, W / 2 - 2.1, 0.7, 4.2, 4.2 / AR);
      text(s0, '오늘의 옷차림', { x: 1.5, y: 4.9, w: W - 3, h: 1.2, fontSize: 64, color: '1F8F6F' });
      text(s0, dateStr, { x: 1.5, y: 6.05, w: W - 3, h: 0.7, fontSize: 30 });
      s0.addNotes('오늘의 옷차림 · ' + T.getFullYear() + '년 ' + dateStr);
      text(s0, '서울정문학교', { x: 1.5, y: 6.75, w: W - 3, h: 0.45, fontSize: 16, color: '8A99A6', bold: false });

      // 2 오늘 날씨
      var s1 = slide('오늘 날씨는 어때요?');
      var cells = [
        { fill: 'EAF7FD', line: 'BFE3F5', img: D.wx, label: '날씨', val: wx.word },
        { fill: 'FFF4E3', line: 'F6C27A', img: D.therm, label: '기온', val: (t == null ? '-' : t + '도') + (f != null && f !== t ? '  (체감 ' + f + '도)' : '') },
        { fill: rainy ? 'E8F1FF' : 'F6F8FA', line: rainy ? 'B5CCF2' : 'D5DDE5', img: D.umb, label: '비·눈', val: I.snow ? '눈이 와요' : I.rain ? '비가 와요' : '안 와요' },
        { fill: dusty ? 'FFE9E3' : 'FFF1E3', line: dusty ? 'F0A08A' : 'F3C59F', img: D.dust, label: '미세먼지', val: dg ? K.DUSTW[dg] : '정보 없음' },
        { fill: 'EEF8F3', line: 'A6DCCB', img: D.wind, label: '바람', val: K.windWord(P) }
      ];
      cells.forEach(function (c, i) {
        var col = i % 3, row = Math.floor(i / 3), cw = 3.75, x = i < 3 ? 0.9 + col * (cw + 0.28) : 2.9 + col * (cw + 0.28), y = 1.75 + row * 2.6;
        card(s1, { x: x, y: y, w: cw, h: 2.4, fill: c.fill, line: c.line });
        pic(s1, c.img, x + 0.2, y + 0.35, 1.2, 1.2);
        text(s1, c.label, { x: x + 1.5, y: y + 0.25, w: cw - 1.6, h: 0.5, fontSize: 22, color: '7A7A7A', bold: false });
        text(s1, c.val, { x: x + 1.45, y: y + 0.85, w: cw - 1.55, h: 1.1, fontSize: c.val.length > 6 ? 26 : 36, fit: 'shrink' });
      });
      text(s1, ctx.sample ? '예시 날씨(연습용)예요' : '상황판이 받은 오늘 날씨예요', { x: 7.9, y: 6.85, w: 5, h: 0.35, fontSize: 12, color: '8A99A6', align: 'right', bold: false });
      s1.addNotes('오늘 날씨는 ' + wx.word + ', 기온은 ' + (t == null ? '' : t + '도') + '예요.');

      // 3 질문
      var s2 = slide('오늘 무엇을 입을까요?');
      pic(s2, D.base, 0.9, 1.6, 4.9, 4.9 / AR);
      card(s2, { x: 6.2, y: 1.9, w: 6.2, h: 4.2, fill: 'FFF8DC', line: 'FFB800', lw: 6 });
      text(s2, '?', { x: 6.3, y: 1.95, w: 2.4, h: 4.0, fontSize: 200, color: 'FFB800' });
      text(s2, [{ text: wx.word, options: { breakLine: true, fontSize: 40 } }, { text: (t == null ? '' : t + '도'), options: { fontSize: 60, color: 'E5484D' } }], { x: 8.5, y: 2.2, w: 3.8, h: 3.6 });
      s2.addNotes('오늘은 ' + wx.word + '이고 ' + (t == null ? '' : t + '도') + '예요. 정이와 무니는 무엇을 입으면 좋을까요?');

      // 4 정답
      var s3 = slide('정답! 오늘은 이렇게 입어요');
      pic(s3, D.dressed, 0.7, 1.55, 5.4, 5.4 / AR);
      var show = P.items.filter(function (k) { return ['top', 'bottom'].indexOf(K.ITEMS[k].cat) < 0 || P.items.length < 4; }).slice(0, 5);
      show.forEach(function (k, i) {
        var y = 1.6 + i * 0.98;
        card(s3, { x: 6.5, y: y, w: 6.2, h: 0.88, r: 0.2, lw: 3, line: 'BFE9DD' });
        pic(s3, D['i_' + k], 6.62, y + 0.06, 0.76, 0.76);
        text(s3, K.reasonFor(k, P), { x: 7.5, y: y, w: 5.1, h: 0.88, fontSize: 22, align: 'left', fit: 'shrink' });
      });
      text(s3, P.say, { x: 6.5, y: 6.5, w: 6.2, h: 0.5, fontSize: 20, color: '1F8F6F' });
      s3.addNotes('오늘은 ' + names + ' 입어요. ' + P.say + '.');

      // 5 입을 옷 카드
      var s4 = slide('오늘 입을 옷');
      var list = P.items.slice(0, 8), n = list.length, per = n > 4 ? Math.ceil(n / 2) : n, rows = n > 4 ? 2 : 1, cw = 2.5, g = 0.3;
      list.forEach(function (k, i) {
        var r = Math.floor(i / per), c = i % per, inRow = r === 0 ? per : n - per, x0 = (W - (inRow * cw + (inRow - 1) * g)) / 2;
        var x = x0 + c * (cw + g), y = rows === 1 ? 2.1 : 1.65 + r * 2.7, h = rows === 1 ? 3.6 : 2.5;
        card(s4, { x: x, y: y, w: cw, h: h, fill: 'FFF8DC', line: 'FFB800', lw: 5 });
        pic(s4, D['i_' + k], x + 0.35, y + 0.2, cw - 0.7, cw - 0.7);
        text(s4, K.labelOf(k), { x: x, y: y + h - 0.85, w: cw, h: 0.7, fontSize: 32 });
      });
      s4.addNotes('오늘 입을 옷은 ' + P.items.map(K.labelOf).join(', ') + '이에요.');

      // 6 우산(비·눈이 올 때)
      if (rainy) {
        var s5 = slide(I.snow ? '눈이 와요. 우산이 필요해요' : '비가 와요. 우산이 필요해요');
        pic(s5, D.pumb, 0.8, 1.5, 5.4, 5.4 / AR);
        card(s5, { x: 6.7, y: 1.9, w: 5.8, h: 4.3, fill: 'E8F1FF', line: 'B5CCF2', lw: 6 });
        pic(s5, D.umb, 7.9, 2.1, 3.4, 3.4);
        text(s5, K.reasonFor('umbrella', P), { x: 6.8, y: 5.4, w: 5.6, h: 0.7, fontSize: 24, fit: 'shrink' });
        s5.addNotes(K.reasonFor('umbrella', P) + '.');
      }
      // 7 마스크(미세먼지 나쁨 이상)
      if (dusty) {
        var s6 = slide('미세먼지가 나빠요. 마스크를 써요');
        pic(s6, D.pmask, 0.8, 1.5, 5.4, 5.4 / AR);
        card(s6, { x: 6.7, y: 1.9, w: 5.8, h: 4.3, fill: 'FFF1E3', line: 'F3C59F', lw: 6 });
        pic(s6, D.maskI, 7.9, 2.1, 3.4, 3.4);
        text(s6, K.reasonFor('mask', P), { x: 6.8, y: 5.4, w: 5.6, h: 0.7, fontSize: 24, fit: 'shrink' });
        s6.addNotes(K.reasonFor('mask', P) + '.');
      }

      // 8 연습 날씨
      var s7 = slide('이런 날은 무엇을 입을까요?');
      practice.forEach(function (p, i) {
        var x = 0.7 + i * 4.1;
        card(s7, { x: x, y: 1.6, w: 3.85, h: 5.1, fill: i === 0 ? 'E8F1FF' : i === 1 ? 'FFF8DC' : 'EAF7FD', line: i === 0 ? 'B5CCF2' : i === 1 ? 'F5D77A' : 'BFE3F5', lw: 5 });
        text(s7, p.label, { x: x, y: 1.7, w: 3.85, h: 0.7, fontSize: 32 });
        pic(s7, D['p_' + p.id], x + 0.2, 2.45, 3.45, 3.45 / AR);
        text(s7, p.plan.names.join(', '), { x: x + 0.1, y: 5.75, w: 3.65, h: 0.8, fontSize: 20, fit: 'shrink' });
      });
      s7.addNotes('추운 날, 더운 날, 비 오는 날에는 무엇을 입을까요?');

      // 9 정리
      var s8 = slide('오늘의 옷차림');
      card(s8, { x: 1.0, y: 1.6, w: W - 2, h: 5.0, fill: 'FFF8DC', line: 'FFB800', lw: 8 });
      pic(s8, D.dressed, 1.3, 1.85, 4.6, 4.6 / AR);
      text(s8, [{ text: '오늘은 ' + dateStr, options: { fontSize: 30, color: '5A6A78', breakLine: true } }, { text: names, options: { fontSize: 46, color: '1F8F6F', breakLine: true } }, { text: '입어요!', options: { fontSize: 50 } }], { x: 6.2, y: 1.9, w: 6.4, h: 4.4, align: 'left', lineSpacingMultiple: 1.25, fit: 'shrink' });
      s8.addNotes('오늘은 ' + names + ' 입어요.');

      var fileName = '오늘의옷차림_' + iso(T) + '.pptx';
      if (opts.download === false) return pptx.write({ outputType: 'base64' }).then(function (b64) { return { fileName: fileName, base64: b64 }; });
      return pptx.writeFile({ fileName: fileName }).then(function () { return { fileName: fileName }; });
    }
  }
  global.JMOutfitPpt = { make: make };
})(window);
