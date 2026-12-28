/*
 * stats-view.js — 「통계」 화면(정이·무니 하단 바 → 통계) · 서울정문학교 상황판
 * ------------------------------------------------------------------------
 * 이 기기의 사용 기록(js/usage-log.js)을 그림으로 보여 줘요. 차트 라이브러리 없이 SVG로 그려요.
 *   한눈에(숫자 타일 + 날짜별 사용 시간) · 기능 순위 · 시간대 지도(요일×8~15시) · 주별 추이(최근 12주)
 *   · 학습 활동(달력 활동·학습지/PPT·영상) · 날씨와 함께 · 표로 보기
 * 기간: 이번 주 / 이번 달 / 최근 30일 / 전체(최근 120일까지)
 * 버튼: CSV로 내보내기 · 기록 지우기(화면 안 확인 창) · 학교 전체 통계 보내기(소식 웹 앱 주소가 있을 때)
 * 관리 화면 「사용 통계」 탭: JMStats.renderSchool(pane, { pin }) — 웹 앱 statGet
 * 점검용: ?stats=demo (연습 자료, 저장 안 함) · ?stats=open · &stab=heat|rank|trend|learn|weather|table · &speriod=week|month|d30|all
 */
(function (global) {
  'use strict';
  var UL = function () { return global.UsageLog; };
  var NS = 'http://www.w3.org/2000/svg';
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  // 색(dataviz 기본 팔레트, 밝은 화면): 한 가지 값 = 파랑, 세 계열 = 파랑·주황·청록(검사 통과, 대비 부족분은 범례·표로 보완)
  var C = { s1: '#257de0', s2: '#f47230', s3: '#00b894', ink: '#191919', ink2: '#666666', grid: '#e7e7e7', base: '#c2c2c2', empty: '#f1f3f5', surface: '#ffffff' };
  var SEQ = ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e'];
  var PERIODS = [['week', '이번 주'], ['month', '이번 달'], ['d30', '최근 30일'], ['all', '전체']];
  var TABS = [['overview', '한눈에'], ['rank', '기능 순위'], ['heat', '시간대 지도'], ['trend', '주별 추이'], ['learn', '학습 활동'], ['weather', '날씨와 함께'], ['table', '표로 보기']];
  var ICON = 'bar/icons/';
  // 기능(순위에 쓰는 묶음): 같은 동작을 두 번 세지 않게 창(팝업) 또는 링크 버튼 하나만 셉니다
  var FEAT = [
    ['detail', '날씨 자세히', ['popup:detail'], 'img/kma/kma_01_clear.png'],
    ['hours', '시간대별 날씨', ['popup:hours'], ICON + 'btn_weather.svg'],
    ['timetable', '시간표', ['popup:timetable'], ICON + 'btn_timetable.png'],
    ['dust', '오늘 공기', ['popup:dust'], ICON + 'btn_dust.png'],
    ['outfit', '옷차림', ['popup:outfit'], ICON + 'btn_outfit.png'],
    ['calendar', '달력', ['popup:calendar'], ICON + 'btn_calendar.png'],
    ['meal', '급식', ['btn:btn_meal'], ICON + 'btn_meal.png'],
    ['worksheet', '학습지', ['btn:btn_worksheet'], ICON + 'btn_worksheet.png'],
    ['daily', '하루 일과', ['btn:btn_daily'], ICON + 'btn_daily.png'],
    ['classplate', '우리 반 명패', ['popup:classplate'], ''],
    ['settings', '설정(소리)', ['popup:settings'], ''],
    ['credits', '출처', ['popup:credits'], ICON + 'btn_credits.svg'],
    ['stats', '통계', ['popup:stats'], ICON + 'btn_stats.svg']
  ];
  var FEAT_KEYS = {}; FEAT.forEach(function (f) { f[2].forEach(function (k) { FEAT_KEYS[k] = 1; }); });
  var SKIP_POPUP = { 'popup:soon': 1, 'popup:admin': 1, 'popup:led': 1, 'popup:popup': 1 }; // 전광판 누름은 달력 창으로 세요
  var WICON = { clear: 'img/kma/kma_01_clear.png', mostly_cloudy: 'img/kma/kma_02_mostly_cloudy.png', cloudy: 'img/kma/kma_03_cloudy.png', rain: 'img/kma/kma_04_rain.png', shower: 'img/kma/kma_08_shower.png', snow: 'img/kma/kma_07_snow.png', dust_bad: 'img/icons/dust_kma/dust_bad.png' };
  var WORDER = ['clear', 'mostly_cloudy', 'cloudy', 'rain', 'shower', 'snow', 'dust_bad'];

  var S = { el: null, period: 'd30', tab: 'overview', prevFocus: null };

  // ───────── 작은 도구 ─────────
  function V(u) { return global.APP_V && u && !/^https?:/.test(u) ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + global.APP_V : u; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function pd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function today() { var d = global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function monday(d) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
  function md(d) { return (d.getMonth() + 1) + '/' + d.getDate(); }
  function fmtMin(m) { m = Math.round(m); if (m < 60) return m + '분'; var h = Math.floor(m / 60), r = m % 60; return h + '시간' + (r ? ' ' + r + '분' : ''); }
  function fmtN(n) { n = Math.round(n); return n >= 10000 ? (Math.round(n / 100) / 10) + '만' : n.toLocaleString('ko-KR'); }
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] == null || attrs[k] === false) return; if (k === 'text') e.textContent = attrs[k]; else if (k === 'cls') e.className = attrs[k]; else e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); });
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function s(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] == null) return; if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(e);
    return e;
  }
  function svgRoot(w, hh, label) { var r = s('svg', { viewBox: '0 0 ' + w + ' ' + hh, width: w, height: hh, role: 'img', 'aria-label': label, class: 'st-svg' }); return r; }
  // 막대: 끝(값 쪽)만 4px 둥글게, 바닥은 반듯하게
  function colPath(x, y0, w, y1, round) {
    var hgt = y0 - y1; if (hgt <= 0) return '';
    var r = round ? Math.min(4, w / 2, hgt) : 0;
    return 'M' + x + ',' + y0 + 'V' + (y1 + r) + (r ? 'Q' + x + ',' + y1 + ' ' + (x + r) + ',' + y1 : '') + 'H' + (x + w - r) + (r ? 'Q' + (x + w) + ',' + y1 + ' ' + (x + w) + ',' + (y1 + r) : '') + 'V' + y0 + 'Z';
  }
  function rowPath(x0, y, hgt, x1) {
    var w = x1 - x0; if (w <= 0) return '';
    var r = Math.min(4, hgt / 2, w);
    return 'M' + x0 + ',' + y + 'H' + (x1 - r) + 'Q' + x1 + ',' + y + ' ' + x1 + ',' + (y + r) + 'V' + (y + hgt - r) + 'Q' + x1 + ',' + (y + hgt) + ' ' + (x1 - r) + ',' + (y + hgt) + 'H' + x0 + 'Z';
  }
  function niceStep(max, steps, n) { for (var i = 0; i < steps.length; i++) if (max / steps[i] <= (n || 5)) return steps[i]; return steps[steps.length - 1] * Math.ceil(max / (steps[steps.length - 1] * (n || 5))); }
  var MIN_STEPS = [5, 10, 15, 30, 60, 120, 180, 300, 600, 1200, 3000, 6000];
  var CNT_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

  // ───────── 자료 모으기 ─────────
  function range(p) {
    var t = today(), from, to = t, label;
    if (p === 'week') { from = monday(t); to = addDays(from, 6); label = '이번 주 ' + md(from) + '~' + md(to); }
    else if (p === 'month') { from = new Date(t.getFullYear(), t.getMonth(), 1); to = new Date(t.getFullYear(), t.getMonth() + 1, 0); label = (t.getMonth() + 1) + '월 ' + md(from) + '~' + md(to); }
    else if (p === 'all') {
      var ks = Object.keys(data().days).sort(); from = ks.length ? pd(ks[0]) : addDays(t, -29);
      if ((t - from) / 864e5 < 29) from = addDays(t, -29);
      label = '전체 ' + md(from) + '~' + md(t) + ' (최근 120일까지 보관)';
    } else { from = addDays(t, -29); label = '최근 30일 ' + md(from) + '~' + md(t); }
    var days = []; for (var d = new Date(from); d <= to; d = addDays(d, 1)) days.push(ymd(d));
    return { from: from, to: to, days: days, label: label, today: ymd(t) };
  }
  var cache = null;
  function data() { if (!cache) cache = UL() ? UL().data() : { days: {} }; return cache; }
  function dayObj(k) { return data().days[k] || null; }
  function dayMin(o) { if (!o || !o.s) return 0; var t = 0; for (var i = 0; i < o.s.length; i++) t += o.s[i] || 0; return t / 60; }
  function sumWhere(o, pred) { if (!o || !o.c) return 0; var t = 0; Object.keys(o.c).forEach(function (k) { if (pred(k)) t += o.c[k] || 0; }); return t; }
  function featKey(k) { return FEAT_KEYS[k] || (k.indexOf('popup:') === 0 && !SKIP_POPUP[k]); }
  function featUses(o) { return sumWhere(o, featKey); }
  var isDl = function (k) { return k.indexOf('download:') === 0; };
  var isAct = function (k) { return /^([a-z]+_)?activity(:|$)/.test(k); }; // activity:… · timetable_activity:… 등
  var isVid = function (k) { return k.indexOf('video:') === 0; };
  var isVoice = function (k) { return k.indexOf('voice:') === 0; };
  function featTotals(days) {
    var tot = {};
    days.forEach(function (k) { var o = dayObj(k); if (!o) return; Object.keys(o.c || {}).forEach(function (c) { if (featKey(c)) tot[c] = (tot[c] || 0) + o.c[c]; }); });
    var rows = FEAT.map(function (f) { var v = 0; f[2].forEach(function (k) { v += tot[k] || 0; delete tot[k]; }); return { id: f[0], name: f[1], v: v, icon: f[3] }; });
    Object.keys(tot).forEach(function (k) { rows.push({ id: k, name: UL().nameOf(k).replace(/^창: /, ''), v: tot[k], icon: '' }); });
    return rows.filter(function (r) { return r.v > 0; }).sort(function (a, b) { return b.v - a.v; });
  }
  function sumDays(days, f) { var t = 0; days.forEach(function (k) { t += f(dayObj(k)) || 0; }); return t; }
  function hasAny(days) { return days.some(function (k) { var o = dayObj(k); return o && (dayMin(o) > 0 || Object.keys(o.c || {}).length); }); }
  function domWeather(o) { if (!o || !o.w) return ''; var b = '', bv = 0; Object.keys(o.w).forEach(function (s0) { if (o.w[s0] > bv) { bv = o.w[s0]; b = s0; } }); return b; }

  // ───────── 말풍선(툴팁) ─────────
  function tip() { return S.el.querySelector('.st-tip'); }
  function scale() { var r = S.el.getBoundingClientRect(); return { r: r, k: r.width / S.el.offsetWidth || 1 }; }
  function showTip(x, y, title, rows) {
    if (!S.el || S.el.hidden) return; // 관리 화면 안에서는 말풍선 없이(값은 표에)
    var t = tip(); t.textContent = '';
    if (title) t.appendChild(h('div', { cls: 'st-tip-t', text: title }));
    rows.forEach(function (r) {
      var line = h('div', { cls: 'st-tip-r' });
      if (r.color) line.appendChild(h('i', { cls: 'st-key' + (r.box ? ' box' : ''), style: '--c:' + r.color }));
      line.appendChild(h('b', { text: r.v })); line.appendChild(h('span', { text: r.k }));
      t.appendChild(line);
    });
    t.hidden = false;
    var W = S.el.offsetWidth, H = S.el.offsetHeight, tw = t.offsetWidth, th = t.offsetHeight;
    var left = x + 18, top = y - th - 14;
    if (left + tw > W - 12) left = x - tw - 18; if (top < 12) top = y + 22; if (top + th > H - 12) top = H - th - 12;
    t.style.left = Math.max(12, left) + 'px'; t.style.top = top + 'px';
  }
  function hideTip() { var t = S.el && tip(); if (t) t.hidden = true; }
  function local(evt) { if (!S.el || S.el.hidden) return { x: 0, y: 0 }; var sc = scale(); return { x: (evt.clientX - sc.r.left) / sc.k, y: (evt.clientY - sc.r.top) / sc.k }; }
  function centerOf(el) { if (!S.el || S.el.hidden) return { x: 0, y: 0 }; var sc = scale(), b = el.getBoundingClientRect(); return { x: (b.left + b.width / 2 - sc.r.left) / sc.k, y: (b.top - sc.r.top) / sc.k }; }
  // 표시(막대·칸)마다 손가락·마우스·키보드로 값 보기
  function bindMark(el, title, rows) {
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', title + ': ' + rows.map(function (r) { return r.k + ' ' + r.v; }).join(', '));
    el.classList.add('st-mark');
    el.addEventListener('pointerenter', function (e) { var p = local(e); showTip(p.x, p.y, title, rows); });
    el.addEventListener('pointermove', function (e) { var p = local(e); showTip(p.x, p.y, title, rows); });
    el.addEventListener('pointerleave', hideTip);
    el.addEventListener('focus', function () { var p = centerOf(el); showTip(p.x, p.y, title, rows); });
    el.addEventListener('blur', hideTip);
  }

  // ───────── 차트: 세로 막대(쌓기 가능) ─────────
  // items: [{ key, xLabel, segs:[{v, color, name}], title, rows }]
  function columns(o) {
    var W = o.w, H = o.h, L = 96, R = o.avg ? 150 : 24, T = 40, B = 58, pw = W - L - R, ph = H - T - B;
    var svg = svgRoot(W, H, o.label);
    var max = 0; o.items.forEach(function (it) { var t = 0; it.segs.forEach(function (sg) { t += sg.v; }); it.total = t; if (t > max) max = t; });
    var steps = o.minutes ? MIN_STEPS : CNT_STEPS, step = niceStep(Math.max(max, o.minutes ? 10 : 4), steps, 5), top = Math.ceil(Math.max(max, 1) / step) * step;
    var y = function (v) { return T + ph - (v / top) * ph; };
    var g = s('g', { class: 'st-grid' }, svg);
    for (var v = 0; v <= top + 1e-9; v += step) {
      s('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: v === 0 ? C.base : C.grid, 'stroke-width': 1, 'shape-rendering': 'crispEdges' }, g);
      s('text', { x: L - 14, y: y(v) + 7, 'text-anchor': 'end', class: 'st-tick', text: o.minutes ? (v === 0 ? '0' : fmtMin(v)) : fmtN(v) }, g);
    }
    var n = o.items.length, slot = pw / n, bw = Math.max(4, Math.min(24, slot - 6));
    // 평균선(가는 실선 + 이름)
    if (o.avg != null && o.avg > 0) {
      s('line', { x1: L, x2: W - R, y1: y(o.avg), y2: y(o.avg), stroke: C.ink2, 'stroke-width': 1.5, 'shape-rendering': 'crispEdges' }, svg);
      var at = s('text', { x: W - R + 12, y: y(o.avg) - 4, class: 'st-anno' }, svg); // 오른쪽 여백에 두 줄(막대와 겹치지 않게)
      s('tspan', { x: W - R + 12, text: o.avgLabel || '평균' }, at); s('tspan', { x: W - R + 12, dy: 24, class: 'st-anno-v', text: fmtMin(o.avg) }, at);
    }
    var maxI = -1, mv = 0; o.items.forEach(function (it, i) { if (it.total > mv) { mv = it.total; maxI = i; } });
    o.items.forEach(function (it, i) {
      var x = L + slot * i + (slot - bw) / 2, base = y(0), grp = s('g', { class: 'st-col' + (it.dim ? ' dim' : '') }, svg);
      var nz = it.segs.filter(function (sg) { return sg.v > 0; });
      nz.forEach(function (sg, j) {
        var y1 = y(sg.v + (base === y(0) ? 0 : 0)), hgt = (sg.v / top) * ph, top1 = base - hgt;
        var last = j === nz.length - 1, gapTop = last ? top1 : top1 + 2; // 칸 사이 2px 흰 틈
        if (base - gapTop > 0.5) s('path', { d: colPath(x, base, bw, gapTop, last), fill: sg.color }, grp);
        base = top1;
      });
      // 손가락으로 누르기 쉬운 넓은 자리
      var hit = s('rect', { x: L + slot * i, y: T, width: slot, height: ph, fill: 'transparent' }, grp);
      bindMark(hit, it.title, it.rows);
      if (it.xLabel) s('text', { x: x + bw / 2, y: T + ph + 32, 'text-anchor': 'middle', class: 'st-tick' + (it.today ? ' strong' : ''), text: it.xLabel }, svg);
      if (it.xSub) s('text', { x: x + bw / 2, y: T + ph + 54, 'text-anchor': 'middle', class: 'st-tick small', text: it.xSub }, svg);
      // 값 글자는 고른 것만: 가장 큰 날 · 오늘
      if (it.total > 0 && (i === maxI || it.today)) s('text', { x: x + bw / 2, y: y(it.total) - 12, 'text-anchor': 'middle', class: 'st-val', text: o.minutes ? fmtMin(it.total) : fmtN(it.total) }, svg);
    });
    return svg;
  }

  // ───────── 차트: 가로 막대(순위) ─────────
  function hbars(o) {
    var rowH = o.rowH || 60, W = o.w, L = o.left || 330, R = 150, T = 8, H = T + rowH * o.rows.length + 8;
    var svg = svgRoot(W, H, o.label), max = 0; o.rows.forEach(function (r) { if (r.v > max) max = r.v; });
    var x = function (v) { return L + (v / (max || 1)) * (W - L - R); };
    s('line', { x1: L, x2: L, y1: T, y2: H - 8, stroke: C.base, 'stroke-width': 1, 'shape-rendering': 'crispEdges' }, svg);
    o.rows.forEach(function (r, i) {
      var y0 = T + i * rowH, bh = Math.min(24, rowH - 16), by = y0 + (rowH - bh) / 2, g = s('g', { class: 'st-row' }, svg);
      if (r.icon) s('image', { href: V(r.icon), x: 6, y: y0 + (rowH - 44) / 2, width: 44, height: 44 }, g);
      s('text', { x: r.icon ? 62 : 8, y: y0 + rowH / 2 + 9, class: 'st-name' + (i === 0 && o.firstStrong ? ' strong' : ''), text: (o.rank ? (i + 1) + '. ' : '') + r.name }, g);
      if (r.v > 0) s('path', { d: rowPath(L, by, bh, Math.max(L + 3, x(r.v))), fill: r.color || C.s1 }, g);
      s('text', { x: Math.max(L + 3, x(r.v)) + 14, y: y0 + rowH / 2 + 9, class: 'st-val', text: r.label }, g);
      var hit = s('rect', { x: 0, y: y0, width: W, height: rowH, fill: 'transparent' }, g);
      bindMark(hit, r.name, r.rows || [{ k: o.unitName || '', v: r.label }]);
    });
    return svg;
  }

  // ───────── 차트: 선(주별) — 십자선이 가장 가까운 주를 찾아요 ─────────
  function line(o) {
    var W = o.w, H = o.h, L = 110, R = 150, T = 44, B = 56, pw = W - L - R, ph = H - T - B;
    var svg = svgRoot(W, H, o.label), pts = o.points, n = pts.length, max = 0;
    pts.forEach(function (p) { if (p.v > max) max = p.v; });
    var step = niceStep(Math.max(max, o.minMax || 4), o.steps || CNT_STEPS, 4), top = Math.ceil(Math.max(max, 1) / step) * step;
    var X = function (i) { return L + (n === 1 ? pw / 2 : (i / (n - 1)) * pw); }, Y = function (v) { return T + ph - (v / top) * ph; };
    for (var v = 0; v <= top + 1e-9; v += step) {
      s('line', { x1: L, x2: L + pw, y1: Y(v), y2: Y(v), stroke: v === 0 ? C.base : C.grid, 'stroke-width': 1, 'shape-rendering': 'crispEdges' }, svg);
      s('text', { x: L - 14, y: Y(v) + 7, 'text-anchor': 'end', class: 'st-tick', text: o.fmtTick ? o.fmtTick(v) : fmtN(v) }, svg);
    }
    pts.forEach(function (p, i) { if (p.xLabel) s('text', { x: X(i), y: T + ph + 34, 'text-anchor': 'middle', class: 'st-tick' + (i === n - 1 ? ' strong' : ''), text: p.xLabel }, svg); });
    var dpath = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(i) + ',' + Y(p.v); }).join('');
    s('path', { d: dpath + 'L' + X(n - 1) + ',' + Y(0) + 'L' + X(0) + ',' + Y(0) + 'Z', fill: o.color || C.s1, 'fill-opacity': 0.1 }, svg);
    s('path', { d: dpath, fill: 'none', stroke: o.color || C.s1, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    var cross = s('line', { x1: 0, x2: 0, y1: T, y2: T + ph, stroke: C.ink2, 'stroke-width': 1, visibility: 'hidden' }, svg);
    var dot = s('circle', { r: 7, fill: o.color || C.s1, stroke: C.surface, 'stroke-width': 3, visibility: 'hidden' }, svg);
    var maxI = 0; pts.forEach(function (p, i) { if (p.v > pts[maxI].v) maxI = i; });
    pts.forEach(function (p, i) { if (i === n - 1 || i === maxI) s('circle', { cx: X(i), cy: Y(p.v), r: 6, fill: o.color || C.s1, stroke: C.surface, 'stroke-width': 2 }, svg); });
    var last = pts[n - 1]; s('text', { x: X(n - 1) + 16, y: Y(last.v) + 8, class: 'st-val', text: o.fmt(last.v) }, svg);
    if (maxI !== n - 1 && pts[maxI].v > 0) s('text', { x: X(maxI), y: Y(pts[maxI].v) - 16, 'text-anchor': 'middle', class: 'st-anno', text: '최고 ' + o.fmt(pts[maxI].v) }, svg);
    // 십자선 + 하나의 말풍선(모든 값)
    var hit = s('rect', { x: L - 20, y: T, width: pw + 40, height: ph, fill: 'transparent', tabindex: 0, class: 'st-mark', 'aria-label': o.label + ' — 왼쪽·오른쪽 화살표로 주를 골라요' }, svg);
    var cur = n - 1;
    function show(i, px, py) {
      cur = i; var p = pts[i];
      cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', X(i)); dot.setAttribute('cy', Y(p.v)); dot.setAttribute('visibility', 'visible');
      if (px == null && S.el && !S.el.hidden) { var sc = scale(), b = svg.getBoundingClientRect(); px = (b.left - sc.r.left) / sc.k + X(i) * (b.width / sc.k) / W; py = (b.top - sc.r.top) / sc.k + Y(p.v) * (b.height / sc.k) / H; }
      showTip(px, py, p.title, o.tipRows(i));
    }
    function off() { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); hideTip(); }
    function nearest(e) { var b = svg.getBoundingClientRect(), xx = (e.clientX - b.left) * (W / b.width); return Math.max(0, Math.min(n - 1, Math.round((xx - L) / (pw / Math.max(1, n - 1))))); }
    hit.addEventListener('pointermove', function (e) { var p = local(e); show(nearest(e), p.x, p.y); });
    hit.addEventListener('pointerdown', function (e) { var p = local(e); show(nearest(e), p.x, p.y); });
    hit.addEventListener('pointerleave', off);
    hit.addEventListener('focus', function () { show(cur); });
    hit.addEventListener('blur', off);
    hit.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowLeft' ? -1 : 1)))); } });
    return svg;
  }

  // ───────── 화면 조각 ─────────
  function card(title, sub, body, cls) {
    return h('section', { cls: 'st-card' + (cls ? ' ' + cls : '') }, [h('h3', { text: title }), sub ? h('p', { cls: 'st-sub', text: sub }) : null, body]);
  }
  function tile(label, value, sub, hero, icon) {
    return h('div', { cls: 'st-tile' + (hero ? ' hero' : '') }, [
      h('div', { cls: 'st-tl' }, [icon ? h('img', { src: V(icon), alt: '' }) : null, label]),
      h('div', { cls: 'st-tv' + (String(value).length > (hero ? 7 : 6) ? ' long' : ''), text: value }),
      sub ? h('div', { cls: 'st-ts', text: sub }) : null
    ]);
  }
  function empty(msg) {
    return h('div', { cls: 'st-empty' }, [h('img', { src: V('img/mascot/mascot_idle.png'), alt: '' }), h('div', {}, [h('b', { text: '아직 기록이 없어요' }), h('span', { text: msg || '상황판을 쓰면 저절로 모여요. 기간을 「전체」로 바꿔 보세요.' })])]);
  }
  function legend(items) { return h('div', { cls: 'st-legend' }, items.map(function (it) { return h('span', {}, [h('i', { cls: 'st-key box', style: '--c:' + it.color }), it.name]); })); }

  // ───────── 보기(탭)마다 ─────────
  function vOverview(rg) {
    var box = h('div', { cls: 'st-pane-in' });
    var t = rg.today, tO = dayObj(t), tMin = dayMin(tO), yMin = dayMin(dayObj(ymd(addDays(today(), -1))));
    var wk = monday(today()), wdays = 0; for (var i = 0; i < 7; i++) { var k = ymd(addDays(wk, i)); if (dayMin(dayObj(k)) >= 1 || (dayObj(k) && featUses(dayObj(k)) > 0)) wdays++; }
    var feats = featTotals(rg.days), top = feats[0];
    var dl = sumDays(rg.days, function (o) { return sumWhere(o, isDl); });
    var bars = sumDays(rg.days, function (o) { return sumWhere(o, function (k) { return k === 'bar:open'; }); });
    var voice = sumDays(rg.days, function (o) { return sumWhere(o, isVoice); });
    var diff = Math.round(tMin - yMin);
    box.appendChild(h('div', { cls: 'st-tiles' }, [
      tile('오늘 사용 시간', fmtMin(tMin), yMin || tMin ? '어제보다 ' + (diff === 0 ? '같아요' : (diff > 0 ? '+' : '−') + fmtMin(Math.abs(diff))) : '켜져 보이던 시간', true),
      tile('이번 주 사용 일수', wdays + '일', '월~일 중 상황판을 쓴 날'),
      tile('가장 많이 쓴 기능', top ? top.name : '—', top ? top.v + '번 · ' + S.periodName : S.periodName, false, top && top.icon),
      tile('학습지 내려받기', fmtN(dl) + '번', '인쇄·PPT·파일 · ' + S.periodName, false, ICON + 'btn_worksheet.png'),
      tile('정이·무니 메뉴 열기', fmtN(bars) + '번', S.periodName),
      tile('음성 안내', fmtN(voice) + '번', '읽어 준 횟수 · ' + S.periodName)
    ]));
    if (!hasAny(rg.days)) { box.appendChild(empty()); return box; }
    var many = rg.days.length > 40, tot = 0, used = 0;
    var items = rg.days.map(function (k) {
      var d = pd(k), o = dayObj(k), m = dayMin(o), wd = d.getDay(); if (m > 0) { tot += m; used++; }
      var lab = many ? (wd === 1 ? md(d) : '') : String(d.getDate());
      return { key: k, xLabel: d.getDate() === 1 && !many ? md(d) : lab, xSub: many ? '' : WD[wd], today: k === rg.today, dim: k > rg.today,
        segs: [{ v: m, color: wd === 0 || wd === 6 ? '#84b9f3' : C.s1 }], title: md(d) + ' (' + WD[wd] + ')' + (k === rg.today ? ' 오늘' : ''),
        rows: [{ k: '사용 시간', v: fmtMin(m), color: C.s1, box: true }, { k: '기능 사용', v: featUses(o) + '번' }, { k: '정이·무니 메뉴', v: sumWhere(o, function (c) { return c === 'bar:open'; }) + '번' }] };
    });
    var avg = used ? tot / used : 0;
    box.appendChild(card('날짜별 사용 시간', rg.label + ' · 상황판이 켜져 화면에 보이던 시간 · 연한 막대는 주말 · 선은 쓴 날 평균',
      columns({ w: 1792, h: 500, items: items, minutes: true, avg: avg, avgLabel: '쓴 날 평균', label: '날짜별 사용 시간 막대 그래프' }), 'grow'));
    return box;
  }

  function vRank(rg) {
    var box = h('div', { cls: 'st-pane-in' });
    var rows = featTotals(rg.days);
    if (!rows.length) { box.appendChild(empty()); return box; }
    var tot = rows.reduce(function (a, r) { return a + r.v; }, 0);
    rows = rows.slice(0, 12).map(function (r) { return { name: r.name, v: r.v, icon: r.icon, label: fmtN(r.v) + '번', rows: [{ k: '누른 횟수', v: fmtN(r.v) + '번', color: C.s1, box: true }, { k: '전체 중', v: Math.round(r.v / tot * 100) + '%' }] }; });
    box.appendChild(card('기능별 사용 횟수 순위', rg.label + ' · 모두 ' + fmtN(tot) + '번 · 창을 열거나 링크 버튼을 누른 횟수(같은 동작은 한 번만)',
      hbars({ w: 1792, rows: rows, rowH: Math.min(64, Math.floor(720 / rows.length)), rank: true, firstStrong: true, label: '기능별 사용 횟수 가로 막대 그래프', unitName: '누른 횟수' }), 'grow'));
    return box;
  }

  function vHeat(rg) {
    var box = h('div', { cls: 'st-pane-in' });
    if (!hasAny(rg.days)) { box.appendChild(empty()); return box; }
    var HRS = [8, 9, 10, 11, 12, 13, 14, 15], ROWS = [1, 2, 3, 4, 5], sum = {}, cnt = {};
    rg.days.forEach(function (k) {
      if (k > rg.today) return; var wd = pd(k).getDay(); if (ROWS.indexOf(wd) < 0) return;
      cnt[wd] = (cnt[wd] || 0) + 1; var o = dayObj(k);
      HRS.forEach(function (hh) { var key = wd + '-' + hh; sum[key] = (sum[key] || 0) + ((o && o.s && o.s[hh]) || 0) / 60; });
    });
    var W = 1792, L = 120, T = 56, cw = (W - L - 40) / HRS.length, ch = 104, H = T + ch * ROWS.length + 20;
    var svg = svgRoot(W, H, '요일×시간대 사용 지도'), best = null;
    HRS.forEach(function (hh, j) { s('text', { x: L + cw * j + cw / 2, y: T - 18, 'text-anchor': 'middle', class: 'st-tick', text: hh + '시' }, svg); });
    ROWS.forEach(function (wd, i) {
      s('text', { x: L - 24, y: T + ch * i + ch / 2 + 9, 'text-anchor': 'end', class: 'st-name', text: WD[wd] + '요일' }, svg);
      HRS.forEach(function (hh, j) {
        var n = cnt[wd] || 0, v = n ? sum[wd + '-' + hh] / n : 0, idx = v <= 0.5 ? -1 : Math.min(SEQ.length - 1, Math.floor((v / 60) * SEQ.length));
        if (!best || v > best.v) best = { v: v, wd: wd, hh: hh };
        var x = L + cw * j + 1, y = T + ch * i + 1, g = s('g', {}, svg);
        s('rect', { x: x, y: y, width: cw - 2, height: ch - 2, rx: 4, fill: idx < 0 ? C.empty : SEQ[idx] }, g);
        if (v > 0.5) s('text', { x: x + (cw - 2) / 2, y: y + ch / 2 + 9, 'text-anchor': 'middle', class: 'st-cell' + (idx >= 7 ? ' on-dark' : ''), text: Math.round(v) + '분' }, g);
        bindMark(g, WD[wd] + '요일 ' + hh + '시', [{ k: '하루 평균', v: fmtMin(v), color: idx < 0 ? C.empty : SEQ[idx], box: true }, { k: '날짜 수', v: n + '일' }]);
      });
    });
    var scaleBox = h('div', { cls: 'st-scale' }, [h('span', { text: '0분' }), h('i', { style: 'background:linear-gradient(90deg,' + SEQ.join(',') + ')' }), h('span', { text: '60분(한 시간 내내)' })]);
    var c = card('요일 × 시간대 사용 지도', rg.label + ' · 학교 시간(8~15시) 칸마다 하루 평균 몇 분 켜져 있었나요? 진할수록 많이 써요' + (best && best.v > 0.5 ? ' · 가장 많이: ' + WD[best.wd] + '요일 ' + best.hh + '시' : ''), svg, 'grow');
    c.appendChild(scaleBox);
    box.appendChild(c);
    return box;
  }

  function vTrend() {
    var box = h('div', { cls: 'st-pane-in two' });
    var w0 = monday(today()), weeks = [];
    for (var i = 11; i >= 0; i--) {
      var st = addDays(w0, -7 * i), m = 0, f = 0, used = 0;
      for (var j = 0; j < 7; j++) { var o = dayObj(ymd(addDays(st, j))); var mm = dayMin(o); m += mm; f += featUses(o); if (mm >= 1) used++; }
      weeks.push({ st: st, m: m, f: f, used: used, cur: i === 0 });
    }
    if (!weeks.some(function (w) { return w.m > 0 || w.f > 0; })) { box.appendChild(empty('최근 12주 동안 기록이 없어요.')); return box; }
    function tipRows(i) { var w = weeks[i]; return [{ k: '사용 시간', v: fmtMin(w.m), color: C.s1 }, { k: '기능 사용', v: fmtN(w.f) + '번', color: C.s1 }, { k: '쓴 날', v: w.used + '일' }]; }
    function pts(get) { return weeks.map(function (w, i) { return { v: get(w), xLabel: i % 2 === 1 || i === 11 ? md(w.st) : '', title: md(w.st) + ' 주' + (w.cur ? ' (이번 주, 진행 중)' : '') }; }); }
    box.appendChild(card('주별 사용 시간', '최근 12주(기간 고르기와 상관없이) · 월요일부터 한 주 · 시간 단위',
      line({ w: 1792, h: 300, points: pts(function (w) { return w.m / 60; }), steps: [0.5, 1, 2, 5, 10, 20, 50], minMax: 2, fmt: function (v) { return fmtMin(v * 60); }, fmtTick: function (v) { return v ? v + '시간' : '0'; }, tipRows: tipRows, label: '주별 사용 시간 선 그래프' })));
    box.appendChild(card('주별 기능 사용 횟수', '같은 12주 · 창을 열거나 링크 버튼을 누른 횟수',
      line({ w: 1792, h: 300, points: pts(function (w) { return w.f; }), fmt: function (v) { return fmtN(v) + '번'; }, tipRows: tipRows, label: '주별 기능 사용 횟수 선 그래프' })));
    return box;
  }

  function vLearn(rg) {
    var box = h('div', { cls: 'st-pane-in' });
    var act = sumDays(rg.days, function (o) { return sumWhere(o, function (k) { return k === 'activity:calendar_done'; }); });
    var actAll = sumDays(rg.days, function (o) { return sumWhere(o, isAct); });
    var dl = sumDays(rg.days, function (o) { return sumWhere(o, isDl); });
    var ppt = sumDays(rg.days, function (o) { return sumWhere(o, function (k) { return /^download:pptx?$/.test(k); }); });
    var vid = sumDays(rg.days, function (o) { return sumWhere(o, isVid); });
    box.appendChild(h('div', { cls: 'st-tiles three' }, [
      tile('달력 활동 완료', fmtN(act) + '번', '학습 활동 모두 ' + fmtN(actAll) + '번 · ' + S.periodName, false, ICON + 'btn_calendar.png'),
      tile('학습지·PPT 내려받기', fmtN(dl) + '번', '그중 PPT ' + fmtN(ppt) + '번 · ' + S.periodName, false, ICON + 'btn_worksheet.png'),
      tile('영상 보기', fmtN(vid) + '번', S.periodName)
    ]));
    var SER = [{ name: '학습 활동(달력·시간표 등)', color: C.s1, f: isAct }, { name: '학습지·PPT 내려받기', color: C.s2, f: isDl }, { name: '영상 보기', color: C.s3, f: isVid }];
    var byWeek = rg.days.length > 40, groups = [];
    if (byWeek) { var cur = null; rg.days.forEach(function (k) { var m0 = ymd(monday(pd(k))); if (!cur || cur.key !== m0) { cur = { key: m0, days: [], start: monday(pd(k)) }; groups.push(cur); } cur.days.push(k); }); }
    else groups = rg.days.map(function (k) { return { key: k, days: [k], start: pd(k) }; });
    var any = false;
    var items = groups.map(function (g, i) {
      var vals = SER.map(function (sr) { return sumDays(g.days, function (o) { return sumWhere(o, sr.f); }); });
      if (vals.some(function (x) { return x > 0; })) any = true;
      var d = g.start;
      return { key: g.key, xLabel: byWeek ? (i % 2 === 0 ? md(d) : '') : String(d.getDate()), xSub: byWeek ? '' : WD[d.getDay()], today: !byWeek && g.key === rg.today, dim: g.key > rg.today,
        segs: SER.map(function (sr, j) { return { v: vals[j], color: sr.color, name: sr.name }; }),
        title: byWeek ? md(d) + ' 주' : md(d) + ' (' + WD[d.getDay()] + ')',
        rows: SER.map(function (sr, j) { return { k: sr.name, v: vals[j] + '번', color: sr.color, box: true }; }) };
    });
    if (!any) { box.appendChild(empty('달력 활동·학습지·영상 기록이 아직 없어요. 달력 활동이 생기면 여기에 쌓여요.')); return box; }
    var c = card('학습 활동 ' + (byWeek ? '(주마다)' : '(날마다)'), rg.label + ' · 쌓은 막대 = 세 가지 활동을 합친 횟수', columns({ w: 1792, h: 440, items: items, label: '학습 활동 쌓은 막대 그래프' }), 'grow');
    c.insertBefore(legend(SER), c.children[2]);
    box.appendChild(c);
    return box;
  }

  function vWeather(rg) {
    var box = h('div', { cls: 'st-pane-in' });
    var grp = {};
    rg.days.forEach(function (k) {
      var o = dayObj(k), w = domWeather(o), m = dayMin(o); if (!w || m < 1) return;
      var g = grp[w] || (grp[w] = { n: 0, m: 0, f: 0, dust: 0, outfit: 0 });
      g.n++; g.m += m; g.f += featUses(o); g.dust += sumWhere(o, function (c) { return c === 'popup:dust'; }); g.outfit += sumWhere(o, function (c) { return c === 'popup:outfit'; });
    });
    var keys = WORDER.filter(function (w) { return grp[w]; }).concat(Object.keys(grp).filter(function (w) { return WORDER.indexOf(w) < 0; }));
    if (!keys.length) { box.appendChild(empty('그날 화면 날씨 기록이 아직 없어요. 상황판이 켜져 있으면 저절로 모여요.')); return box; }
    var names = UL().WEATHER;
    function rowsOf(get, fmt, unit) { return keys.map(function (w) { var g = grp[w], v = get(g) / g.n; return { name: names[w] || w, v: v, icon: WICON[w], label: fmt(v), rows: [{ k: unit, v: fmt(v), color: C.s1, box: true }, { k: '날짜 수', v: g.n + '일' }] }; }); }
    var row = h('div', { cls: 'st-row2' });
    row.appendChild(card('날씨별 하루 평균 사용 시간', rg.label + ' · 그날 화면에 가장 오래 보인 날씨로 나눠요',
      hbars({ w: 880, rows: rowsOf(function (g) { return g.m; }, fmtMin, '하루 평균'), rowH: 70, left: 250, label: '날씨별 하루 평균 사용 시간' })));
    row.appendChild(card('날씨별 하루 평균 기능 사용', '창을 열거나 링크 버튼을 누른 횟수 · 「오늘 공기」·「옷차림」은 아래 표',
      hbars({ w: 880, rows: rowsOf(function (g) { return g.f; }, function (v) { return (Math.round(v * 10) / 10) + '번'; }, '하루 평균'), rowH: 70, left: 250, label: '날씨별 하루 평균 기능 사용 횟수' })));
    box.appendChild(row);
    var tb = h('table', { cls: 'st-table small' });
    tb.appendChild(h('thead', {}, [h('tr', {}, ['날씨', '날짜 수', '하루 평균 사용', '하루 평균 기능', '오늘 공기 창(하루)', '옷차림 창(하루)'].map(function (x) { return h('th', { text: x }); }))]));
    var bd = h('tbody'); keys.forEach(function (w) { var g = grp[w]; bd.appendChild(h('tr', {}, [names[w] || w, g.n + '일', fmtMin(g.m / g.n), (Math.round(g.f / g.n * 10) / 10) + '번', (Math.round(g.dust / g.n * 10) / 10) + '번', (Math.round(g.outfit / g.n * 10) / 10) + '번'].map(function (x) { return h('td', { text: x }); }))); });
    tb.appendChild(bd); box.appendChild(h('div', { cls: 'st-card' }, [tb]));
    return box;
  }

  function vTable(rg) {
    var box = h('div', { cls: 'st-pane-in' });
    var days = rg.days.filter(function (k) { return k <= rg.today && dayObj(k); }).reverse();
    if (!days.length) { box.appendChild(empty()); return box; }
    var names = UL().WEATHER;
    var tb = h('table', { cls: 'st-table' });
    tb.appendChild(h('thead', {}, [h('tr', {}, ['날짜', '반', '사용 시간', '정이·무니 메뉴', '기능 사용', '가장 많이 쓴 기능', '음성 안내', '내려받기', '학습 활동', '영상', '화면 날씨'].map(function (x) { return h('th', { text: x, scope: 'col' }); }))]));
    var bd = h('tbody');
    days.forEach(function (k) {
      var o = dayObj(k), d = pd(k), f = featTotals([k])[0];
      bd.appendChild(h('tr', {}, [md(d) + ' (' + WD[d.getDay()] + ')', o.k || '—', fmtMin(dayMin(o)), sumWhere(o, function (c) { return c === 'bar:open'; }) + '번', featUses(o) + '번', f ? f.name + ' ' + f.v + '번' : '—',
        sumWhere(o, isVoice) + '번', sumWhere(o, isDl) + '번', sumWhere(o, isAct) + '번', sumWhere(o, isVid) + '번', names[domWeather(o)] || '—'].map(function (x, i) { return h(i ? 'td' : 'th', { text: x, scope: i ? null : 'row' }); })));
    });
    tb.appendChild(bd);
    box.appendChild(card('날짜별 표', rg.label + ' · 그래프에 나온 값을 표로 · 자세한 항목은 「CSV로 내보내기」', h('div', { cls: 'st-scroll' }, [tb]), 'grow'));
    return box;
  }

  var VIEWS = { overview: vOverview, rank: vRank, heat: vHeat, trend: vTrend, learn: vLearn, weather: vWeather, table: vTable };

  // ───────── 틀(겉 화면) ─────────
  var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function build() {
    var el = h('div', { id: 'stats', cls: 'st', role: 'dialog', 'aria-modal': 'true', 'aria-label': '통계 — 상황판 사용 기록', hidden: true });
    el.innerHTML =
      '<div class="st-head">' +
      '<img class="st-masc" src="' + V('img/mascot/mascot_idle.png') + '" alt="">' +
      '<h2>통계</h2><span class="st-cls"></span><span class="st-demo" hidden>연습 자료 · 저장 안 됨</span>' +
      '<div class="st-acts"><button type="button" class="st-btn" data-a="push" hidden>지금 바로 보내기</button><button type="button" class="st-btn" data-a="csv">CSV로 내보내기</button><button type="button" class="st-btn danger" data-a="clear">기록 지우기</button>' +
      '<button type="button" class="st-x" data-a="close" aria-label="통계 닫기">' + X_SVG + '</button></div></div>' +
      '<div class="st-bar"><div class="st-tabs" role="tablist" aria-label="보기"></div><div class="st-period" role="radiogroup" aria-label="기간"></div></div>' +
      '<p class="st-msg" role="status" aria-live="polite"></p>' +
      '<div class="st-body" role="tabpanel"></div>' +
      '<div class="st-confirm" hidden><div class="st-cbox" role="alertdialog" aria-modal="true" aria-labelledby="stCt"><img src="' + V('img/mascot/mascot_idle.png') + '" alt=""><div><p id="stCt" class="st-ct">이 기기의 사용 기록을 모두 지울까요?</p><p class="st-cs">지운 기록은 되돌릴 수 없어요. 먼저 「CSV로 내보내기」로 받아 둘 수 있어요.</p>' +
      '<div class="st-cact"><button type="button" class="st-btn danger" data-a="clear-yes">지우기</button><button type="button" class="st-btn" data-a="clear-no">그만두기</button></div></div></div></div>' +
      '<div class="st-tip" hidden></div>';
    var tabs = el.querySelector('.st-tabs'), per = el.querySelector('.st-period');
    TABS.forEach(function (t) { tabs.appendChild(h('button', { type: 'button', cls: 'st-tab', role: 'tab', 'data-tab': t[0], text: t[1] })); });
    PERIODS.forEach(function (p) { per.appendChild(h('button', { type: 'button', cls: 'st-pb', role: 'radio', 'data-p': p[0], text: p[1] })); });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      if (b.dataset.tab) { S.tab = b.dataset.tab; render(); return; }
      if (b.dataset.p) { S.period = b.dataset.p; render(); return; }
      var a = b.dataset.a;
      if (a === 'close') close();
      else if (a === 'csv') { var name = UL().downloadCsv(); msg('내려받았어요: ' + name); }
      else if (a === 'clear') { el.querySelector('.st-confirm').hidden = false; el.querySelector('[data-a=clear-no]').focus(); }
      else if (a === 'clear-no') { el.querySelector('.st-confirm').hidden = true; el.querySelector('[data-a=clear]').focus(); }
      else if (a === 'clear-yes') { UL().clear(); el.querySelector('.st-confirm').hidden = true; cache = null; render(); msg(UL().isDemo ? '연습 자료를 지웠어요(실제 기록은 그대로예요).' : '이 기기의 사용 기록을 지웠어요.'); el.querySelector('[data-a=close]').focus(); }
      else if (a === 'push') push(b);
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); var cf = el.querySelector('.st-confirm'); if (!cf.hidden) { cf.hidden = true; return; } close(); }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.classList.contains('st-tab')) {
        var i = TABS.findIndex(function (t) { return t[0] === S.tab; }) + (e.key === 'ArrowLeft' ? -1 : 1); i = (i + TABS.length) % TABS.length;
        S.tab = TABS[i][0]; render(); el.querySelector('.st-tab[data-tab=' + S.tab + ']').focus();
      }
    });
    el.querySelector('.st-body').addEventListener('scroll', hideTip, { passive: true });
    (document.getElementById('ui') || document.body).appendChild(el);
    S.el = el;
    if (global.JMClassStats && JMClassStats.attach) JMClassStats.attach(el); // 관리자 보기(반별 통계, js/class-stats-view.js)
  }
  function msg(t) { var m = S.el.querySelector('.st-msg'); m.textContent = t || ''; clearTimeout(S.msgT); if (t) S.msgT = setTimeout(function () { m.textContent = ''; }, 6000); }
  function push(b) {
    b.disabled = true; msg('보내는 중… (반 이름과 숫자만 보내요)');
    var Sy = global.JMClassStatsSync; // 반별 통계 서버(js/class-stats-sync.js)로 지금 바로 보내기
    (Sy ? Sy.flush().then(function (r) { if (r && r.error) throw new Error(r.error); if (r && r.skipped === 'nothing') return { days: 0, cls: UL().classLabel() || '반 없음' }; if (r && r.skipped) throw new Error('지금은 보낼 수 없어요(' + r.skipped + ')'); return { days: r.days, cls: UL().classLabel() || '반 없음' }; }) : UL().push())
      .then(function (r) { msg(r.days ? '반별 통계로 보냈어요: ' + r.cls + ' · ' + r.days + '일치' : '이미 모두 보냈어요.'); })
      .catch(function (e) { msg('보내지 못했어요: ' + ((e && e.message) || e)); })
      .then(function () { b.disabled = false; });
  }
  function render() {
    if (!S.el) return;
    hideTip();
    var el = S.el, pn = PERIODS.filter(function (p) { return p[0] === S.period; })[0];
    S.periodName = pn ? pn[1] : '';
    el.querySelectorAll('.st-tab').forEach(function (b) { var on = b.dataset.tab === S.tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    el.querySelectorAll('.st-pb').forEach(function (b) { var on = b.dataset.p === S.period; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); b.disabled = S.tab === 'trend'; });
    el.querySelector('.st-period').classList.toggle('fixed', S.tab === 'trend');
    var cl = UL().classLabel();
    var vw = global.JMClassStatsSync && JMClassStatsSync.via ? (JMClassStatsSync.via() === 'app' ? ' · 앱으로 열었어요' : ' · 브라우저로 열었어요') : ''; // 반별 통계는 어느 쪽이든 똑같이 보내요
    el.querySelector('.st-cls').textContent = el.classList.contains('st-admin') ? '반별 통계 · 관리자' : (cl ? cl + ' 교실' : '반을 아직 안 골랐어요') + ' · 이 기기 기록' + vw;
    el.querySelector('.st-demo').hidden = !UL().isDemo;
    el.querySelector('[data-a=push]').hidden = !(global.JMClassStatsApi && JMClassStatsApi.url() && !JMClassStatsApi.isMock) || UL().isDemo;
    var body = el.querySelector('.st-body'); body.textContent = ''; body.scrollTop = 0;
    body.setAttribute('aria-label', (TABS.filter(function (t) { return t[0] === S.tab; })[0] || [])[1] || '');
    try { body.appendChild(VIEWS[S.tab](range(S.period))); }
    catch (e) { console.error('[통계]', e); body.appendChild(empty('그림을 그리지 못했어요. 표로 보기를 써 보세요.')); }
  }
  function open(o) {
    if (!UL()) return;
    if (!S.el) build();
    o = o || {};
    if (o.tab && VIEWS[o.tab]) S.tab = o.tab;
    if (o.period && PERIODS.some(function (p) { return p[0] === o.period; })) S.period = o.period;
    S.prevFocus = document.activeElement;
    cache = null;
    if (global.JMBoard && JMBoard.modalName && JMBoard.modalName()) JMBoard.closeModal();
    var bar = document.getElementById('bar'); if (bar && bar.classList.contains('open')) { var hd = document.getElementById('barHandle'); if (hd) hd.click(); }
    S.el.hidden = false; document.body.classList.add('st-open');
    UL().log('popup', 'stats');
    cache = null; render();
    setTimeout(function () { var x = S.el.querySelector('.st-tab.on') || S.el.querySelector('[data-a=close]'); x.focus({ preventScroll: true }); }, 30);
  }
  function close() {
    if (!S.el || S.el.hidden) return;
    hideTip(); S.el.hidden = true; S.el.querySelector('.st-confirm').hidden = true; document.body.classList.remove('st-open');
    if (global.JMClassStats && JMClassStats.onClose) JMClassStats.onClose(); // 관리자 비밀번호·반별 숫자는 닫으면 지워요
    if (S.prevFocus && S.prevFocus.focus && document.contains(S.prevFocus)) try { S.prevFocus.focus({ preventScroll: true }); } catch (e) {}
  }

  // ───────── 관리 화면: 학교 전체 통계(웹 앱 statGet) ─────────
  function renderSchool(pane, o) {
    if (!pane) return;
    o = o || {};
    pane.textContent = '';
    pane.classList.add('st-school');
    var NV = global.Notices;
    var head = h('div', { cls: 'sts-head' }, [h('b', { text: '학교 전체 사용 통계 (최근 30일)' }), h('button', { type: 'button', cls: 'adm-btn soft', text: '새로 받기' })]);
    var out = h('div', { cls: 'sts-out' }, [h('p', { cls: 'adm-note', text: '불러오는 중…' })]);
    pane.appendChild(head); pane.appendChild(out);
    pane.appendChild(h('p', { cls: 'adm-note small', text: '교실 기기의 「통계 → 학교 전체 통계 보내기」로 모인 하루 묶음이에요(반 이름과 숫자만, 학생 이름 없음). 웹 앱에 statPush·statGet이 들어간 Code.gs로 다시 배포해야 보여요(DEPLOY.md).' }));
    function load() {
      if (!NV || !NV.apiUrl()) { out.textContent = ''; out.appendChild(h('p', { cls: 'adm-msg bad', text: '소식 웹 앱 주소가 없어요. 「화면 설정」에서 넣어 주세요.' })); return; }
      if (!o.pin) { out.textContent = ''; out.appendChild(h('p', { cls: 'adm-msg bad', text: '관리자 비밀번호로 들어온 뒤에 볼 수 있어요.' })); return; }
      NV.get({ action: 'statGet', pin: o.pin, days: 30 }).then(function (j) {
        out.textContent = '';
        if (!j || !j.ok) { out.appendChild(h('p', { cls: 'adm-msg bad', text: (j && j.message) || '통계를 받지 못했어요. 웹 앱을 새 Code.gs로 다시 배포했는지 확인해 주세요.' })); return; }
        drawSchool(out, j.rows || []);
      }).catch(function (e) { out.textContent = ''; out.appendChild(h('p', { cls: 'adm-msg bad', text: '웹 앱에 연결하지 못했어요. (' + ((e && e.message) || e) + ')' })); });
    }
    head.querySelector('button').addEventListener('click', load);
    load();
  }
  function drawSchool(out, rows) {
    if (!rows.length) { out.appendChild(h('p', { cls: 'adm-note', text: '아직 보낸 교실이 없어요.' })); return; }
    var byCls = {}, devs = {}, feat = {}, total = 0;
    rows.forEach(function (r) {
      var c = byCls[r.cls] || (byCls[r.cls] = { cls: r.cls, min: 0, days: {}, last: '', f: 0 });
      c.min += +r.min || 0; total += +r.min || 0; if (+r.min > 0) c.days[r.d] = 1; if (r.d > c.last) c.last = r.d; devs[r.dev] = 1;
      var cc = r.c || {}; Object.keys(cc).forEach(function (k) { if (featKey(k)) { feat[k] = (feat[k] || 0) + (+cc[k] || 0); c.f += +cc[k] || 0; } });
    });
    var list = Object.keys(byCls).map(function (k) { return byCls[k]; }).sort(function (a, b) { return b.min - a.min; });
    out.appendChild(h('div', { cls: 'st-tiles sts-tiles' }, [tile('보낸 교실', list.length + '곳', '기기 ' + Object.keys(devs).length + '대'), tile('모두 사용 시간', fmtMin(total), '최근 30일'), tile('기능 사용', fmtN(Object.keys(feat).reduce(function (a, k) { return a + feat[k]; }, 0)) + '번', '창·링크 누름')]));
    var W = Math.max(560, Math.min(1100, (out.clientWidth || 900) - 8));
    out.appendChild(card('반별 사용 시간', '최근 30일 합계 · 막대 끝 = 합계', hbars({ w: W, left: 170, rowH: 50, rows: list.slice(0, 30).map(function (c) { var n = Object.keys(c.days).length; return { name: c.cls, v: c.min, label: fmtMin(c.min), rows: [{ k: '합계', v: fmtMin(c.min), color: C.s1, box: true }, { k: '쓴 날', v: n + '일' }, { k: '쓴 날 평균', v: fmtMin(n ? c.min / n : 0) }, { k: '마지막으로 보낸 날', v: c.last ? md(pd(c.last)) : '—' }] }; }), label: '반별 사용 시간' })));
    var fr = FEAT.map(function (f) { var v = 0; f[2].forEach(function (k) { v += feat[k] || 0; }); return { name: f[1], v: v, icon: f[3], label: fmtN(v) + '번' }; }).filter(function (r) { return r.v > 0; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 10);
    if (fr.length) out.appendChild(card('학교 전체 기능 순위', '최근 30일', hbars({ w: W, left: 240, rowH: 50, rows: fr, rank: true, label: '학교 전체 기능 순위', unitName: '누른 횟수' })));
    var tb = h('table', { cls: 'st-table small' });
    tb.appendChild(h('thead', {}, [h('tr', {}, ['반', '쓴 날', '사용 시간', '쓴 날 평균', '기능 사용', '마지막 기록'].map(function (x) { return h('th', { text: x }); }))]));
    var bd = h('tbody'); list.forEach(function (c) { var n = Object.keys(c.days).length; bd.appendChild(h('tr', {}, [c.cls, n + '일', fmtMin(c.min), fmtMin(n ? c.min / n : 0), fmtN(c.f) + '번', c.last ? md(pd(c.last)) : '—'].map(function (x) { return h('td', { text: x }); }))); });
    tb.appendChild(bd); out.appendChild(h('div', { cls: 'st-card' }, [tb]));
    // 화면 안의 말풍선은 관리 화면에서는 쓰지 않아요(값은 표에 모두 있어요)
  }

  // 관리 화면 「사용 통계」 탭(admin.js 의 NoticeAdminExt 방식으로 붙여요)
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push({
    id: 'stats', label: '사용 통계', wide: true, html: '',
    init: function () {},
    show: function (api) { var pane = api.el && api.el.querySelector('.adm-pane[data-pane=stats]'); if (global.JMClassStats && JMClassStats.mount) { pane.classList.add('st-school'); JMClassStats.mount(pane, { pin: api.pin() }); } else renderSchool(pane, { pin: api.pin() }); }
  });

  global.JMStats = { open: open, close: close, render: render, renderSchool: renderSchool, isOpen: function () { return !!(S.el && !S.el.hidden); } };

  function init() {
    var q = new URLSearchParams(location.search), sv = q.get('stats');
    if (sv === 'demo' || sv === 'open' || sv === 'admin') setTimeout(function () { open({ tab: q.get('stab'), period: q.get('speriod') }); }, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
