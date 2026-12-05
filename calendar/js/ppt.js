/*
 * ppt.js — 「오늘의 달력」 PPT(.pptx) 만들기 (16:9, 맑은 고딕, 브라우저 안에서 PptxGenJS)
 * ------------------------------------------------------------
 * JMCalPpt.make({ today: Date, info: JMCalData.load() 결과 }, { download: true|false }) → Promise<{ fileName, base64? }>
 * 순서: 표지 → 몇 월?(문제·정답) → 며칠?(문제·정답) → 무슨 요일?(문제·정답) → 어제·오늘·내일 → 이번 달 달력 → 다가오는 일 → 정리
 * PptxGenJS(MIT)는 저장소의 ../vendor/pptxgen.bundle.js 를 처음 누를 때만 불러와요(인터넷 CDN 안 씀).
 * 그림: 직접 그린 SVG(art.js) + 학교 캐릭터 정이·무니(weather/img/mascot).
 */
(function (global) {
  'use strict';
  var ROOT = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/js\/[^\/]*$/, '') : ''; })();
  var A = global.JMCalArt, D = global.JMCalData;
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var FONT = '맑은 고딕';
  var INK = '404040', BLUE = '00B0F0', CREAM = 'FFFDF6', W = 13.333;

  function loadScript(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('PptxGenJS 파일을 못 불러왔어요')); }; document.head.appendChild(s); });
  }
  function ensureLib() { return global.PptxGenJS ? Promise.resolve() : loadScript(ROOT + '../vendor/pptxgen.bundle.js'); }
  function svgPng(svg, px) {
    svg = svg.replace(/<svg([^>]*?)\swidth="[^"]*"/, '<svg$1').replace(/<svg([^>]*?)\sheight="[^"]*"/, '<svg$1').replace('<svg', '<svg width="' + px + '" height="' + px + '"');
    return new Promise(function (res) {
      var img = new Image();
      img.onload = function () { try { var c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(img, 0, 0, px, px); res(c.toDataURL('image/png')); } catch (e) { res(null); } };
      img.onerror = function () { res(null); };
      img.src = A.svgUri(svg);
    });
  }
  function urlData(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { res(null); }; fr.readAsDataURL(b); });
    }).catch(function () { return null; });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hex(c) { return String(c).replace('#', '').toUpperCase(); }
  function noData(u) { return u ? u.replace(/^data:/, '') : null; }

  function make(ctx, opts) {
    opts = opts || {};
    var T = ctx.today, info = ctx.info, WD = A.WD;
    var m = T.getMonth() + 1, dn = T.getDate(), wd = T.getDay();
    var yest = D.addDays(T, -1), tomo = D.addDays(T, 1);
    var events = info ? D.upcoming(info, T, 4, 60) : [];
    return ensureLib().then(function () {
      var jobs = { season_winter: svgPng(A.SEASON_PIC.winter, 200), season_spring: svgPng(A.SEASON_PIC.spring, 200), season_summer: svgPng(A.SEASON_PIC.summer, 200), season_autumn: svgPng(A.SEASON_PIC.autumn, 200), calendar: svgPng(A.ICONS.calendar, 300), masc: urlData(ROOT + '../weather/img/mascot/mascot_hover.png'), mascIdle: urlData(ROOT + '../weather/img/mascot/mascot_idle.png') };
      for (var i = 0; i < 7; i++) jobs['wd' + i] = svgPng(A.wdPic(i, 100), 240);
      var types = {};
      events.forEach(function (e) { types[e.type] = 1; });
      if (info) Object.keys(info.days).forEach(function (k) { if (k.slice(0, 6) === D.ymd(T).slice(0, 6)) types[info.days[k][0].type] = 1; });
      Object.keys(types).forEach(function (t) { jobs['ev_' + t] = svgPng(A.ICONS[t] || A.ICONS.event, 240); });
      var keys = Object.keys(jobs);
      return Promise.all(keys.map(function (k) { return jobs[k]; })).then(function (vals) {
        var P = {}; keys.forEach(function (k, i) { P[k] = noData(vals[i]); });
        return build(P);
      });
    });

    function build(P) {
      var pptx = new global.PptxGenJS();
      pptx.layout = 'LAYOUT_WIDE';
      pptx.author = '서울정문학교'; pptx.company = '서울정문학교'; pptx.title = '오늘의 달력 ' + iso(T);
      var R = pptx.ShapeType.roundRect;
      var dateStr = m + '월 ' + dn + '일 ' + DAYS[wd] + '요일';
      function text(s, t, o) { s.addText(t, Object.assign({ fontFace: FONT, color: INK, bold: true, align: 'center', valign: 'middle', margin: 0 }, o)); }
      function card(s, o) { s.addShape(R, { x: o.x, y: o.y, w: o.w, h: o.h, fill: { color: hex(o.fill || 'FFFFFF') }, line: { color: hex(o.line || BLUE), width: o.lw || 4 }, rectRadius: o.r || 0.3 }); }
      function slide(title) {
        var s = pptx.addSlide();
        s.background = { color: CREAM };
        s.addShape(R, { x: 0.15, y: 0.15, w: 13.03, h: 7.2, fill: { color: CREAM }, line: { color: BLUE, width: 5 }, rectRadius: 0.35 });
        if (P.calendar) s.addImage({ data: P.calendar, x: 0.45, y: 0.38, w: 1.0, h: 1.0 });
        text(s, title, { x: 1.6, y: 0.35, w: 10.1, h: 1.1, fontSize: 46 });
        text(s, '서울정문학교 · 오늘의 달력', { x: 0.5, y: 6.85, w: 8, h: 0.35, fontSize: 12, color: '8A99A6', align: 'left', bold: false });
        return s;
      }
      function answerLine(s, runs) { text(s, runs, { x: 0.8, y: 6.0, w: W - 1.6, h: 0.8, fontSize: 44 }); }
      // 질문 슬라이드 맨 위 「오늘 12월 5일 토요일」 한 줄(앱 화면과 같아요) — 맞는 부분만 파랗게
      var LY = 0.6;
      function dateLineRow(s, part) {
        var c = function (k) { return { color: part === k ? '00A0DC' : INK, underline: part === k ? { style: 'sng', color: 'FFB800' } : undefined }; };
        s.addShape(R, { x: 1.2, y: 1.42, w: W - 2.4, h: 0.82, fill: { color: 'FFFFFF' }, line: { color: BLUE, width: 3 }, rectRadius: 0.22 });
        text(s, [{ text: '오늘 ', options: { color: '7A8A99', fontSize: 30, bold: false } }, { text: m + '월', options: c('m') }, { text: ' ' + dn + '일', options: c('d') }, { text: ' ' + DAYS[wd] + '요일', options: c('w') }], { x: 1.2, y: 1.42, w: W - 2.4, h: 0.82, fontSize: 42 });
      }
      function choices(s, list, isAns, draw) {
        var n = list.length, cw = n > 3 ? 2.15 : 3.0, g = 0.35, x0 = (W - (n * cw + (n - 1) * g)) / 2;
        list.forEach(function (v, i) {
          var x = x0 + i * (cw + g), ok = isAns && draw.correct(v);
          card(s, { x: x, y: 1.75 + LY, w: cw, h: 3.55, fill: ok ? 'FFF4C2' : draw.fill(v), line: ok ? 'FFB800' : 'BFE9F9', lw: ok ? 8 : 3 });
          draw.body(s, v, x, cw, ok);
          if (ok) text(s, '정답!', { x: x + cw - 1.25, y: 1.5 + LY, w: 1.4, h: 0.55, fontSize: 22, color: 'FFFFFF', shape: R, fill: { color: 'FF7A59' }, rectRadius: 0.27 });
        });
      }

      // 표지
      var s0 = pptx.addSlide(); s0.background = { color: 'FFFFFF' };
      s0.addShape(pptx.ShapeType.ellipse, { x: W / 2 - 2.6, y: 0.7, w: 5.2, h: 5.2, fill: { color: 'DFF5FD' }, line: { color: 'BFE9F9', width: 2 } });
      if (P.masc) s0.addImage({ data: P.masc, x: W / 2 - 1.3, y: 0.95, w: 2.6, h: 2.43 });
      text(s0, '오늘의 달력', { x: 1.5, y: 3.45, w: W - 3, h: 1.3, fontSize: 64, color: '0A7FB0' });
      text(s0, '오늘은 몇 월 며칠 무슨 요일일까요?', { x: 1.5, y: 4.75, w: W - 3, h: 0.8, fontSize: 32 });
      s0.addNotes('오늘의 달력 · ' + T.getFullYear() + '년 ' + dateStr);
      text(s0, '서울정문학교', { x: 1.5, y: 6.5, w: W - 3, h: 0.5, fontSize: 18, color: '8A99A6', bold: false });

      // 몇 월
      var months = [m === 1 ? 12 : m - 1, m, m === 12 ? 1 : m + 1];
      var mDraw = { correct: function (v) { return v === m; }, fill: function (v) { return A.SEASON_BG[A.seasonOf(v)]; },
        body: function (s, v, x, cw) { var se = P['season_' + A.seasonOf(v)]; if (se) s.addImage({ data: se, x: x + cw / 2 - 0.45, y: 2.0 + LY, w: 0.9, h: 0.9 }); text(s, [{ text: String(v), options: { fontSize: 110 } }, { text: '월', options: { fontSize: 54 } }], { x: x, y: 2.85 + LY, w: cw, h: 2.2 }); } };
      [false, true].forEach(function (ans) {
        var s = slide('오늘은 몇 월일까요?'); dateLineRow(s, 'm');
        choices(s, months, ans, mDraw);
        if (ans) answerLine(s, [{ text: '오늘은 ' }, { text: m + '월', options: { color: '00A0DC' } }, { text: '이에요.' }]);
      });
      // 며칠
      var last = new Date(T.getFullYear(), m, 0).getDate();
      var dates = [dn - 1, dn, dn + 1].map(function (x) { return x < 1 ? dn + 2 : x > last ? dn - 2 : x; }).sort(function (a, b) { return a - b; });
      var dDraw = { correct: function (v) { return v === dn; }, fill: function () { return 'FFFFFF'; },
        body: function (s, v, x, cw) { text(s, [{ text: String(v), options: { fontSize: 120 } }, { text: '일', options: { fontSize: 54 } }], { x: x, y: 2.2 + LY, w: cw, h: 2.6 }); } };
      [false, true].forEach(function (ans) {
        var s = slide('오늘은 며칠일까요?'); dateLineRow(s, 'd');
        choices(s, dates, ans, dDraw);
        if (ans) answerLine(s, [{ text: '오늘은 ' + m + '월 ' }, { text: dn + '일', options: { color: '00A0DC' } }, { text: '이에요.' }]);
      });
      // 무슨 요일
      var wds = [0, 1, 2, 3, 4, 5, 6];
      [false, true].forEach(function (ans) {
        var s = slide('오늘은 무슨 요일일까요?'); dateLineRow(s, 'w');
        var w = 1.6, g = 0.17, xs = (W - (7 * w + 6 * g)) / 2;
        wds.forEach(function (k) {
          var ok = ans && k === wd, x = xs + k * (w + g), yy = (ok ? 1.78 : 1.9) + LY, h = ok ? 3.2 : 2.9;
          card(s, { x: x, y: yy, w: w, h: h, fill: ok ? 'FFF4C2' : hex(WD[k].bg), line: ok ? 'FFB800' : 'BFE9F9', lw: ok ? 7 : 3, r: 0.25 });
          if (P['wd' + k]) s.addImage({ data: P['wd' + k], x: x + 0.35, y: yy + 0.25, w: 0.9, h: 0.9 });
          text(s, DAYS[k], { x: x, y: yy + 1.25, w: w, h: 1.1, fontSize: ok ? 72 : 60, color: hex(WD[k].c) });
          text(s, '요일', { x: x, y: yy + 2.3, w: w, h: 0.6, fontSize: 24, color: hex(WD[k].c) });
        });
        if (ans) answerLine(s, [{ text: '오늘은 ' }, { text: DAYS[wd] + '요일', options: { color: hex(WD[wd].c) } }, { text: '이에요.' }]);
      });
      // 어제·오늘·내일
      var s4 = slide('어제 · 오늘 · 내일');
      var cards = [['어제', yest, 'F2F4F7', 'A9B8C6', '7A8A99'], ['오늘', T, 'FFF8DC', 'FFB800', 'E39A00'], ['내일', tomo, 'E6F6F1', '8ED1C0', '2E9C80']];
      var cxs = [0.55, 4.57, 9.14], cws = [3.65, 4.2, 3.65];
      cards.forEach(function (cd, i) {
        var isT = i === 1, x = cxs[i], cw = cws[i], yy = isT ? 1.6 : 1.95, h = isT ? 4.95 : 4.3, dd = cd[1], k = dd.getDay();
        card(s4, { x: x, y: yy, w: cw, h: h, fill: cd[2], line: cd[3], lw: isT ? 8 : 5 });
        text(s4, cd[0], { x: x + cw / 2 - 1.05, y: yy + 0.3, w: 2.1, h: 0.95, fontSize: isT ? 46 : 40, color: cd[4], shape: R, fill: { color: 'FFFFFF' }, line: { color: cd[4], width: 4 }, rectRadius: 0.47 });
        text(s4, D.md(dd), { x: x, y: yy + 1.45, w: cw, h: 1.2, fontSize: isT ? 54 : 46 });
        if (P['wd' + k]) s4.addImage({ data: P['wd' + k], x: x + cw / 2 - 0.45, y: yy + 2.6, w: 0.9, h: 0.9 });
        text(s4, DAYS[k] + '요일', { x: x, y: yy + 3.45, w: cw, h: 0.8, fontSize: isT ? 42 : 36, color: hex(WD[k].c) });
      });
      text(s4, '→', { x: 4.15, y: 3.6, w: 0.5, h: 0.8, fontSize: 40, color: BLUE });
      text(s4, '→', { x: 8.72, y: 3.6, w: 0.5, h: 0.8, fontSize: 40, color: BLUE });

      // 이번 달 달력
      var s5 = slide(m + '월 달력');
      var first = new Date(T.getFullYear(), m - 1, 1).getDay(), rows = Math.ceil((first + last) / 7);
      var cw5 = 1.15, g5 = 0.06, x0 = 0.55, y0 = 1.55, hh = 0.45, rh = rows > 5 ? 0.76 : 0.9;
      card(s5, { x: x0 - 0.12, y: y0 - 0.1, w: 7 * cw5 + 6 * g5 + 0.24, h: hh + rows * (rh + g5) + 0.22, r: 0.2 });
      DAYS.forEach(function (n, i) { text(s5, n, { x: x0 + i * (cw5 + g5), y: y0, w: cw5, h: hh, fontSize: 22, color: i === 0 ? 'E8463B' : i === 6 ? '2F7FD0' : INK }); });
      var legend = [], seen = {};
      for (var c = 0; c < rows * 7; c++) {
        var day = c - first + 1; if (day < 1 || day > last) continue;
        var dt = new Date(T.getFullYear(), m - 1, day), w5 = c % 7, isT = day === dn;
        var cx = x0 + w5 * (cw5 + g5), cy = y0 + hh + g5 + Math.floor(c / 7) * (rh + g5);
        var ev = info ? D.eventsOn(info, dt)[0] : null, off = info && info.off[D.ymd(dt)];
        s5.addShape(R, { x: cx, y: cy, w: cw5, h: rh, fill: { color: isT ? 'FFF4C2' : off ? 'FFF0F0' : 'FAFDFF' }, line: { color: isT ? 'FFB800' : 'DCE7EE', width: isT ? 4 : 1 }, rectRadius: 0.12 });
        text(s5, String(day), { x: cx + 0.06, y: cy + 0.03, w: 0.6, h: 0.42, fontSize: 22, align: 'left', color: w5 === 0 ? 'E8463B' : w5 === 6 ? '2F7FD0' : INK });
        if (isT) text(s5, '오늘', { x: cx + cw5 - 0.62, y: cy + 0.06, w: 0.56, h: 0.3, fontSize: 12, color: 'FFFFFF', shape: R, fill: { color: 'FF7A59' }, rectRadius: 0.15 });
        if (ev) {
          if (P['ev_' + ev.type]) s5.addImage({ data: P['ev_' + ev.type], x: cx + cw5 - 0.42, y: cy + rh - 0.42, w: 0.36, h: 0.36 });
          if (!seen[ev.name]) { seen[ev.name] = 1; legend.push([day, ev]); }
        }
      }
      var lx = 9.35, ly = 1.45;
      card(s5, { x: lx, y: ly, w: 3.55, h: 5.25, fill: 'FFFBEA', line: 'FFC93C', lw: 4 });
      text(s5, m + '월 학교 일정', { x: lx, y: ly + 0.1, w: 3.55, h: 0.6, fontSize: 22, color: 'B07A00' });
      if (!legend.length) text(s5, '학교 일정이 없어요', { x: lx, y: ly + 2, w: 3.55, h: 0.6, fontSize: 18, color: '8A99A6' });
      legend.slice(0, 8).forEach(function (L, i) {
        var yy = ly + 0.8 + i * 0.55;
        if (P['ev_' + L[1].type]) s5.addImage({ data: P['ev_' + L[1].type], x: lx + 0.15, y: yy, w: 0.45, h: 0.45 });
        text(s5, [{ text: L[0] + '일 ', options: { color: '0A7FB0' } }, { text: L[1].name }], { x: lx + 0.68, y: yy, w: 2.8, h: 0.45, fontSize: 15, align: 'left', fit: 'shrink' });
      });

      // 다가오는 일
      var s6 = slide('다가오는 일'), evs = events.slice(0, 3);
      if (!evs.length) text(s6, '앞으로 두 달 동안 학교 일정이 없어요', { x: 1, y: 3, w: W - 2, h: 1.5, fontSize: 40, color: '7A8A99' });
      var rh6 = 1.5, ys = 1.7 + (3 - evs.length) * rh6 / 2;
      evs.forEach(function (e, i) {
        var yy = ys + i * (rh6 + 0.15);
        card(s6, { x: 0.9, y: yy, w: W - 1.8, h: rh6, r: 0.3 });
        if (P['ev_' + e.type]) s6.addImage({ data: P['ev_' + e.type], x: 1.12, y: yy + 0.13, w: 1.25, h: 1.25 });
        text(s6, e.badge, { x: 2.6, y: yy + 0.3, w: 2.5, h: 0.9, fontSize: 30, fit: 'shrink', color: 'FFFFFF', shape: R, fill: { color: e.dday <= 1 ? 'FF7A59' : BLUE }, rectRadius: 0.45 });
        text(s6, e.name, { x: 5.25, y: yy + 0.12, w: 6.9, h: 0.8, fontSize: 38, align: 'left', fit: 'shrink' });
        var dd = D.parseYmd(e.start);
        text(s6, (e.ongoing ? '~ ' + D.md(D.parseYmd(e.end)) + '까지' : D.mdw(dd)) + (e.from === 'class' ? '  · 우리 반' : ''), { x: 5.25, y: yy + 0.88, w: 6.9, h: 0.5, fontSize: 22, color: '6A7A88', align: 'left', bold: false });
      });
      var src = !info || info.source === 'none' ? '나이스에 연결하지 못해 공휴일만 넣었어요' : '학사일정: 나이스 교육정보 개방 포털';
      text(s6, src, { x: 7.9, y: 6.85, w: 5, h: 0.35, fontSize: 12, color: '8A99A6', align: 'right', bold: false });

      // 정리
      var s7 = slide('오늘의 달력');
      card(s7, { x: 1.0, y: 1.6, w: W - 2, h: 5.0, fill: 'FFF8DC', line: 'FFB800', lw: 8 });
      if (P.masc) s7.addImage({ data: P.masc, x: 1.35, y: 2.35, w: 2.9, h: 2.71 });
      var lines = [{ text: '오늘은 ' + D.md(T) + ' ', options: { fontSize: 50 } }, { text: DAYS[wd] + '요일', options: { fontSize: 50, color: hex(WD[wd].c) } }, { text: '이에요.', options: { fontSize: 50, breakLine: true } }];
      lines.push({ text: '어제는 ' + D.mdw(yest) + ', 내일은 ' + D.mdw(tomo), options: { fontSize: 28, color: '5A6A78', breakLine: true } });
      if (events[0]) lines.push({ text: events[0].say, options: { fontSize: 36, color: 'C55A11' } });
      text(s7, lines, { x: 4.5, y: 1.9, w: 7.6, h: 4.4, align: 'left', lineSpacingMultiple: 1.3 });
      s7.addNotes('오늘은 ' + D.ieyo(dateStr) + '.' + (events[0] ? ' ' + events[0].say : ''));

      var fileName = '오늘의달력_' + iso(T) + '.pptx';
      if (opts.download === false) return pptx.write({ outputType: 'base64' }).then(function (b64) { return { fileName: fileName, base64: b64 }; });
      return pptx.writeFile({ fileName: fileName }).then(function () { return { fileName: fileName }; });
    }
  }

  global.JMCalPpt = { make: make, svgPng: svgPng };
})(window);
