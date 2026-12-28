/*
 * class-stats-chart.js — 반별 통계 그래프(꺾은선 · 막대 · 쌓은 막대 · 반 비교) · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------
 * 외부 라이브러리 없이 SVG 를 글자로 만들어요(오프라인·CSP 걱정 없음). 자료 가공은 class-stats-view.js 가 하고,
 * 이 파일은 「그리기」와 「마우스·손가락으로 값 보기(툴팁)」만 맡아요.
 * 색: dataviz 범주 색 8가지(정해진 순서, 반 이름 순서대로 고정 — 반 필터를 바꿔도 반 색은 그대로).
 *   색만으로 구분하지 않도록 반마다 점 모양(동그라미·네모·세모·마름모…)을 함께 쓰고, 선 끝에 반 이름을 적어요.
 *   검증: node dataviz/scripts/validate_palette.js "<8색>" --mode light → 통과(밝은 4색은 3:1 미만이라 선 끝 이름 + 「표」 보기로 보완).
 * 글자는 모두 SVG 속성(font-size·fill)으로 적어서 그대로 PNG 로 저장할 수 있어요.
 */
(function (global) {
  'use strict';
  var FONT = "'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR','Noto Sans CJK KR',system-ui,sans-serif";
  var INK = '#191919', INK2 = '#5b6672', GRID = '#e7e7e7', AXIS = '#c2c2c2', SURF = '#ffffff';
  var PAL = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
  var OTHER = '#8a95a1', TOTAL = '#3d4a5c';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function r1(n) { return Math.round(n * 10) / 10; }
  function colorAt(i) { return i >= 0 && i < PAL.length ? PAL[i] : OTHER; }
  function txt(x, y, s, o) {
    o = o || {};
    return '<text x="' + r1(x) + '" y="' + r1(y) + '" font-family="' + esc(FONT) + '" font-size="' + (o.size || 20) + '" fill="' + (o.fill || INK2) + '"' +
      (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + (o.weight ? ' font-weight="' + o.weight + '"' : '') + ' style="font-variant-numeric:tabular-nums">' + esc(s) + '</text>';
  }
  // 눈금: 0부터 깔끔한 수(1·2·5×10ⁿ)로 4~5칸
  function nice(max) {
    max = Math.max(max, 1);
    var raw = max / 4, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), step = p;
    [1, 2, 5, 10].some(function (m) { if (m * p >= raw) { step = m * p; return true; } return false; });
    if (step < 1) step = 1;
    return { step: step, top: Math.ceil(max / step) * step };
  }
  // 글자 폭 어림(한글은 글자 크기만큼, 숫자·영문은 그 절반 남짓)
  function tw(str, size) { var t = 0; String(str || '').split('').forEach(function (ch) { t += ch.charCodeAt(0) > 0x1100 ? 1 : (/[0-9a-zA-Z]/.test(ch) ? 0.58 : 0.36); }); return t * (size || 20); }
  function tickTxt(v) { return Math.round(v).toLocaleString('ko-KR'); }

  // 점 모양 8가지(색과 함께 반을 구분해요). 바깥에 흰 테두리(2px)를 둘러 선과 겹쳐도 보여요.
  function poly(n, rot, rr, x, y) { var s = ''; for (var k = 0; k < n; k++) { var a = (rot + k * 360 / n) * Math.PI / 180; s += (k ? ' ' : '') + r1(x + rr * Math.cos(a)) + ',' + r1(y + rr * Math.sin(a)); } return s; }
  function star(x, y, rr) { var s = ''; for (var k = 0; k < 10; k++) { var a = (-90 + k * 36) * Math.PI / 180, q = k % 2 ? rr * 0.48 : rr; s += (k ? ' ' : '') + r1(x + q * Math.cos(a)) + ',' + r1(y + q * Math.sin(a)); } return s; }
  function marker(i, x, y, r, fill, ring) {
    var st = ' fill="' + fill + '"' + (ring === false ? '' : ' stroke="' + SURF + '" stroke-width="2.5" paint-order="stroke"');
    switch (((i % 8) + 8) % 8) {
      case 0: return '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r + '"' + st + '/>';
      case 1: return '<polygon points="' + poly(4, 45, r * 1.3, x, y) + '"' + st + '/>';
      case 2: return '<polygon points="' + poly(3, -90, r * 1.5, x, y + r * 0.2) + '"' + st + '/>';
      case 3: return '<polygon points="' + poly(4, 0, r * 1.4, x, y) + '"' + st + '/>';
      case 4: return '<polygon points="' + poly(3, 90, r * 1.5, x, y - r * 0.2) + '"' + st + '/>';
      case 5: return '<polygon points="' + poly(5, -90, r * 1.3, x, y) + '"' + st + '/>';
      case 6: return '<polygon points="' + star(x, y, r * 1.6) + '"' + st + '/>';
      default: return '<polygon points="' + poly(6, 0, r * 1.25, x, y) + '"' + st + '/>';
    }
  }
  /** 범례·툴팁용 작은 열쇠 그림(선 + 점 모양 또는 네모) */
  function keySvg(s, kind) {
    var w = 44, h = 26, body;
    if (kind === 'rect') body = '<rect x="10" y="4" width="22" height="18" rx="4" fill="' + s.color + '"/>';
    else body = '<line x1="2" y1="13" x2="42" y2="13" stroke="' + s.color + '" stroke-width="' + (s.total ? 5 : 3) + '" stroke-linecap="round"/>' + (s.total ? '' : marker(s.shape, 22, 13, 6, s.color));
    return '<svg class="csx-key" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + body + '</svg>';
  }
  function svgOpen(w, h, label) { return '<svg xmlns="http://www.w3.org/2000/svg" class="csx-svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" tabindex="0" aria-label="' + esc(label) + '">'; }
  function xLabels(cols, xs, yBase, slot) {
    var every = Math.max(1, Math.ceil(54 / Math.max(1, slot))), s = '';
    cols.forEach(function (c, i) {
      if (i % every && i !== cols.length - 1 && !c.today) return;
      var f = c.today ? INK : (c.nodata ? '#9aa5b1' : INK2), wgt = c.today ? 700 : null;
      s += txt(xs[i], yBase + 26, c.label, { anchor: 'middle', fill: f, size: 21, weight: wgt });
      if (c.sub) s += txt(xs[i], yBase + 50, c.sub, { anchor: 'middle', fill: c.today ? INK : '#8a95a1', size: 16, weight: wgt });
    });
    return s;
  }
  function yGrid(L, Rx, y0, ph, sc) {
    var s = '';
    for (var v = 0; v <= sc.top + 1e-9; v += sc.step) {
      var y = y0 + ph - v / sc.top * ph;
      s += '<line x1="' + L + '" x2="' + Rx + '" y1="' + r1(y) + '" y2="' + r1(y) + '" stroke="' + (v === 0 ? AXIS : GRID) + '" stroke-width="' + (v === 0 ? 2 : 1) + '"/>';
      s += txt(L - 12, y + 7, tickTxt(v), { anchor: 'end', size: 19 });
    }
    return s;
  }
  // 선 끝 이름표가 겹치지 않게 위아래로 벌려요(이름표와 끝점은 가는 연결선으로 이어요).
  function spread(items, lo, hi, gap) {
    items.sort(function (a, b) { return a.y - b.y; });
    items.forEach(function (it, k) { it.ly = Math.max(it.y, k ? items[k - 1].ly + gap : lo); });
    var over = items.length ? items[items.length - 1].ly - hi : 0;
    if (over > 0) for (var k = items.length - 1; k >= 0; k--) { var lim = k === items.length - 1 ? hi : items[k + 1].ly - gap; if (items[k].ly > lim) items[k].ly = lim; }
    items.forEach(function (it) { if (it.ly < lo) it.ly = lo; });
    return items;
  }

  /**
   * 꺾은선(패널 여러 개 가능, x 는 같이 써요 · 패널마다 y 눈금 따로 — 두 눈금을 한 그림에 겹치지 않아요)
   * o = { w, h, cols:[{label, sub, title, today, nodata}], panels:[{title, unit, fmt, series:[{id,name,color,shape,vals,total}]}], endLabels, area, label }
   */
  function line(o) {
    var w = o.w, h = o.h, cols = o.cols, n = cols.length, P = o.panels, np = P.length;
    var longest = 0; P.forEach(function (p) { p.series.forEach(function (s) { var mx = 0; s.vals.forEach(function (v) { if (v != null && v > mx) mx = v; }); longest = Math.max(longest, tw(s.name, 20) + tw((s.fmt || p.fmt)(mx, true), 19)); }); });
    var L = 96, R = o.endLabels ? Math.min(300, 50 + longest) : 34, T = 44, B = 64, gapP = 58;
    var ph = (h - T - B - gapP * (np - 1)) / np, pw = w - L - R, slot = pw / Math.max(1, n);
    var xs = cols.map(function (c, i) { return L + slot * (i + 0.5); });
    var many = n > 16, s = svgOpen(w, h, o.label), geo = { type: 'line', w: w, h: h, L: L, R: R, slot: slot, xs: xs, cols: cols, panels: [], top: T, bottom: T + np * ph + (np - 1) * gapP };
    s += '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="' + SURF + '"/>';
    s += '<g class="csx-band-g"><rect class="csx-band" x="0" y="' + T + '" width="' + r1(slot) + '" height="' + r1(geo.bottom - T) + '" fill="#eef4fb" visibility="hidden"/></g>';
    P.forEach(function (p, pi) {
      var y0 = T + pi * (ph + gapP), max = 0;
      p.series.forEach(function (sr) { sr.vals.forEach(function (v) { if (v != null && v > max) max = v; }); });
      var sc = nice(max), Y = function (v) { return y0 + ph - v / sc.top * ph; };
      s += txt(8, y0 - 18, (p.title ? p.title + ' · ' : '') + '단위 ' + p.unit, { size: 19, fill: INK2, weight: p.title ? 700 : null });
      s += yGrid(L, w - R + 8, y0, ph, sc);
      var labels = [], pg = { y0: y0, ph: ph, top: sc.top, fmt: p.fmt, unit: p.unit, title: p.title || '', series: p.series };
      geo.panels.push(pg);
      // 굵은 합계 선은 맨 뒤(아래)에 깔아요
      p.series.slice().sort(function (a, b) { return (b.total ? 1 : 0) - (a.total ? 1 : 0); }).forEach(function (sr) {
        var runs = [], cur = null, last = -1;
        sr.vals.forEach(function (v, i) { if (v == null) { cur = null; return; } if (!cur) { cur = []; runs.push(cur); } cur.push([xs[i], Y(v), i]); last = i; });
        if (o.area && sr.vals.length) runs.forEach(function (rn) { if (rn.length > 1) s += '<path d="M' + r1(rn[0][0]) + ',' + r1(y0 + ph) + rn.map(function (q) { return ' L' + r1(q[0]) + ',' + r1(q[1]); }).join('') + ' L' + r1(rn[rn.length - 1][0]) + ',' + r1(y0 + ph) + 'Z" fill="' + sr.color + '" opacity="0.10"/>'; });
        runs.forEach(function (rn) { if (rn.length > 1) s += '<polyline fill="none" stroke="' + sr.color + '" stroke-width="' + (sr.total ? 5 : 3) + '" stroke-linejoin="round" stroke-linecap="round" points="' + rn.map(function (q) { return r1(q[0]) + ',' + r1(q[1]); }).join(' ') + '"/>'; });
        runs.forEach(function (rn) {
          rn.forEach(function (q, k) {
            var iso = rn.length === 1, end = q[2] === last;
            if (sr.total) { if (end || iso) s += '<circle cx="' + r1(q[0]) + '" cy="' + r1(q[1]) + '" r="6" fill="' + sr.color + '" stroke="' + SURF + '" stroke-width="2.5" paint-order="stroke"/>'; return; }
            if (!many || iso || end) s += marker(sr.shape, q[0], q[1], end ? 7 : 5.5, sr.color);
          });
        });
        if (last >= 0 && o.endLabels) labels.push({ y: Y(sr.vals[last]), x: xs[last], name: sr.name, v: sr.vals[last], sr: sr, endTxt: sr.endTxt });
        else if (last >= 0 && o.endValue) s += txt(Math.min(xs[last] + 14, w - 6), Y(sr.vals[last]) - 14, p.fmt(sr.vals[last], true), { size: 21, fill: INK, weight: 700, anchor: xs[last] + 80 > w ? 'end' : 'start' });
      });
      if (labels.length) {
        spread(labels, y0 + 10, y0 + ph + 4, 25).forEach(function (lb) {
          var lx = w - R + 22;
          s += '<line x1="' + r1(lb.x + 9) + '" y1="' + r1(lb.y) + '" x2="' + (lx - 6) + '" y2="' + r1(lb.ly) + '" stroke="' + (lb.sr.total ? TOTAL : '#9aa5b1') + '" stroke-width="1"/>';
          s += txt(lx, lb.ly + 7, lb.name, { size: 20, fill: INK, weight: lb.sr.total ? 700 : 600 });
          s += txt(lx + tw(lb.name, 20) + 10, lb.ly + 7, (lb.sr.fmt || p.fmt)(lb.v, true), { size: 19, fill: INK2 });
        });
      }
    });
    s += xLabels(cols, xs, geo.bottom, slot);
    s += '<line class="csx-cross" x1="0" x2="0" y1="' + T + '" y2="' + r1(geo.bottom) + '" stroke="#7b8794" stroke-width="1.5" visibility="hidden"/><g class="csx-dots"></g>';
    s += '<rect class="csx-hit" x="' + L + '" y="' + (T - 10) + '" width="' + r1(pw) + '" height="' + r1(geo.bottom - T + 60) + '" fill="transparent"/>';
    return { svg: s + '</svg>', geo: geo };
  }

  // 막대 끝은 둥글게(4px), 바닥은 반듯하게
  function barPath(x, y, bw, hh, round) {
    if (hh <= 0) return '';
    var r = Math.min(round ? 4 : 0, hh, bw / 2);
    return 'M' + r1(x) + ',' + r1(y + hh) + ' V' + r1(y + r) + (r ? ' Q' + r1(x) + ',' + r1(y) + ' ' + r1(x + r) + ',' + r1(y) : '') + ' H' + r1(x + bw - r) + (r ? ' Q' + r1(x + bw) + ',' + r1(y) + ' ' + r1(x + bw) + ',' + r1(y + r) : '') + ' V' + r1(y + hh) + ' Z';
  }
  /**
   * 막대 · 쌓은 막대. o = { w, h, cols, series:[{name,color,shape,vals}], stack, unit, fmt, label, totalName }
   * colorOf(칸): 막대 색을 칸마다 다르게(오늘만 진하게). 쌓은 막대: 반 순서대로 아래부터, 칸 사이 2px 흰 틈. 막대 위 숫자는 가장 큰 날·오늘(마지막 날)만.
   */
  function bars(o) {
    var w = o.w, h = o.h, cols = o.cols, n = cols.length, L = 96, R = 34, T = 44, B = 64;
    var pw = w - L - R, ph = h - T - B, slot = pw / Math.max(1, n), bw = Math.max(8, Math.min(o.stack ? 36 : 56, slot * 0.62));
    var xs = cols.map(function (c, i) { return L + slot * (i + 0.5); });
    var tot = cols.map(function (c, i) { var t = null; o.series.forEach(function (sr) { var v = sr.vals[i]; if (v != null) t = (t || 0) + v; }); return t; });
    var max = 0; tot.forEach(function (v) { if (v != null && v > max) max = v; });
    var sc = nice(max), Y = function (v) { return T + ph - v / sc.top * ph; };
    var s = svgOpen(w, h, o.label) + '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="' + SURF + '"/>';
    s += '<rect class="csx-band" x="0" y="' + T + '" width="' + r1(slot) + '" height="' + r1(ph) + '" fill="#eef4fb" visibility="hidden"/>';
    s += txt(8, T - 18, '단위 ' + o.unit, { size: 19 });
    s += yGrid(L, w - R + 8, T, ph, sc);
    var lastI = -1; tot.forEach(function (v, i) { if (v != null && v > 0) lastI = i; });
    var maxI = tot.indexOf(max);
    cols.forEach(function (c, i) {
      if (tot[i] == null) return;
      var x = xs[i] - bw / 2;
      if (!o.stack) { var v = tot[i], hh = v / sc.top * ph; s += '<path d="' + barPath(x, Y(v), bw, hh, true) + '" fill="' + (o.colorOf ? o.colorOf(c) : o.series[0].color) + '"/>'; }
      else {
        var acc = 0, segs = [];
        o.series.forEach(function (sr) { var v = sr.vals[i] || 0; if (v > 0) segs.push([sr, acc, v]); acc += v; });
        segs.forEach(function (g, k) {
          var y1 = Y(g[1] + g[2]), y2 = Y(g[1]), top = k === segs.length - 1, hh = y2 - y1 - (k ? 2 : 0);
          if (hh > 0.5) s += '<path d="' + barPath(x, y1, bw, hh, top) + '" fill="' + g[0].color + '"/>';
        });
      }
      if (i === maxI || i === lastI || c.today) s += txt(xs[i], Y(tot[i]) - 10, o.fmt(tot[i], true), { anchor: 'middle', size: 20, fill: INK, weight: 700 });
    });
    s += xLabels(cols, xs, T + ph, slot);
    s += '<rect class="csx-hit" x="' + L + '" y="' + (T - 10) + '" width="' + r1(pw) + '" height="' + r1(ph + 70) + '" fill="transparent"/>';
    return { svg: s + '</svg>', geo: { type: o.stack ? 'stack' : 'bar', w: w, h: h, L: L, R: R, slot: slot, xs: xs, cols: cols, top: T, bottom: T + ph, tot: tot, scTop: sc.top, series: o.series, fmt: o.fmt, totalName: o.totalName } };
  }

  /**
   * 반 비교(가로 막대 순위) — 두 지표를 나란히(각자 눈금, 같은 줄 순서). o = { w, rows:[{name,color,shape,vals:[a,b]}], panels:[{title,unit,fmt}], label, rowH }
   */
  function rank(o) {
    var rows = o.rows, rowH = o.rowH || 50, T = 58, NAMEW = 230, GAP = 70, w = o.w, n = rows.length, h = T + n * rowH + 16;
    var np = o.panels.length, pw = (w - NAMEW - GAP * (np - 1) - 30) / np, bh = Math.min(24, rowH - 18);
    var s = svgOpen(w, h, o.label) + '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="' + SURF + '"/>';
    s += '<rect class="csx-band" x="0" y="' + T + '" width="' + w + '" height="' + rowH + '" fill="#eef4fb" visibility="hidden"/>';
    var maxes = o.panels.map(function (p, k) { var m = 0; rows.forEach(function (r) { if (r.vals[k] > m) m = r.vals[k]; }); return Math.max(m, 1); });
    o.panels.forEach(function (p, k) {
      var x0 = NAMEW + k * (pw + GAP);
      s += txt(x0, 30, p.title, { size: 23, fill: INK, weight: 700 }) + txt(x0 + pw, 30, '단위 ' + p.unit, { size: 18, anchor: 'end' });
      s += '<line x1="' + x0 + '" x2="' + x0 + '" y1="' + (T - 4) + '" y2="' + (T + n * rowH) + '" stroke="' + AXIS + '" stroke-width="2"/>';
    });
    rows.forEach(function (r, i) {
      var cy = T + i * rowH + rowH / 2;
      s += marker(r.shape, 20, cy, 7, r.color) + txt(40, cy + 8, r.name, { size: 23, fill: INK, weight: 600 });
      o.panels.forEach(function (p, k) {
        var x0 = NAMEW + k * (pw + GAP), v = r.vals[k] || 0, ww = (pw - 130) * v / maxes[k];
        if (ww > 0) s += '<path d="M' + x0 + ',' + r1(cy - bh / 2) + ' H' + r1(x0 + ww - Math.min(4, ww)) + ' Q' + r1(x0 + ww) + ',' + r1(cy - bh / 2) + ' ' + r1(x0 + ww) + ',' + r1(cy - bh / 2 + Math.min(4, ww)) + ' V' + r1(cy + bh / 2 - Math.min(4, ww)) + ' Q' + r1(x0 + ww) + ',' + r1(cy + bh / 2) + ' ' + r1(x0 + ww - Math.min(4, ww)) + ',' + r1(cy + bh / 2) + ' H' + x0 + ' Z" fill="' + r.color + '"/>';
        s += txt(x0 + ww + 10, cy + 8, p.fmt(v, true), { size: 21, fill: v ? INK : '#9aa5b1', weight: v ? 700 : null });
      });
    });
    s += '<rect class="csx-hit" x="0" y="' + T + '" width="' + w + '" height="' + (n * rowH) + '" fill="transparent"/>';
    return { svg: s + '</svg>', geo: { type: 'rank', w: w, h: h, top: T, rowH: rowH, rows: rows, panels: o.panels } };
  }

  // ───────── 툴팁(마우스·손가락·키보드) ─────────
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function tipRow(tip, s, value, name, kind, strong) {
    var row = el('div', 'csx-tr' + (strong ? ' on' : ''));
    var k = el('span', 'csx-tk'); k.innerHTML = keySvg(s, kind); row.appendChild(k); // 열쇠 그림은 우리가 만든 SVG(색·모양 숫자뿐)
    row.appendChild(el('b', 'csx-tv', value)); row.appendChild(el('span', 'csx-tn', name)); tip.appendChild(row);
  }
  /** host 안의 svg 에 툴팁을 붙여요. 다시 그려도(geo 만 바뀌어도) 한 번만 붙여요. */
  function bind(host, geo) {
    host._geo = geo;
    if (host._bound) { hide(host); return; }
    host._bound = true;
    var tip = el('div', 'csx-tip'); tip.hidden = true; tip.setAttribute('role', 'status'); host.appendChild(tip); host._tip = tip;
    function svg() { return host.querySelector('svg.csx-svg'); }
    function at(e) {
      var sv = svg(); if (!sv) return null; var r = sv.getBoundingClientRect(), g = host._geo;
      return { x: (e.clientX - r.left) / r.width * g.w, y: (e.clientY - r.top) / r.height * g.h };
    }
    function idxOf(p) {
      var g = host._geo;
      if (g.type === 'rank') { var k = Math.floor((p.y - g.top) / g.rowH); return k >= 0 && k < g.rows.length ? k : -1; }
      if (p.x < g.L - 20 || p.x > g.w - g.R + 20 || p.y < g.top - 20 || p.y > g.bottom + 70) return -1;
      return Math.max(0, Math.min(g.cols.length - 1, Math.floor((p.x - g.L) / g.slot)));
    }
    function move(e) { var p = at(e); if (!p) return; var i = idxOf(p); if (i < 0) { hide(host); return; } show(host, i, p); }
    host.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || host._touchOn) move(e); });
    host.addEventListener('pointerdown', function (e) { if (!e.target.closest || !e.target.closest('svg.csx-svg')) return; host._touchOn = e.pointerType !== 'mouse'; move(e); });
    host.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') host._touchOn = false; });
    host.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(host); });
    host.addEventListener('keydown', function (e) {
      var g = host._geo, n = g.type === 'rank' ? g.rows.length : g.cols.length, i = host._idx == null ? -1 : host._idx;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') i = Math.min(n - 1, i + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') i = Math.max(0, i < 0 ? n - 1 : i - 1);
      else if (e.key === 'Escape') { hide(host); return; } else return;
      e.preventDefault(); show(host, i, null);
    });
    host.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('svg.csx-svg') && host._idx == null) { var g = host._geo, n = g.type === 'rank' ? g.rows.length : g.cols.length, last = 0; if (g.type !== 'rank') g.cols.forEach(function (c, k) { if (!c.nodata && !c.future) last = k; }); show(host, g.type === 'rank' ? 0 : last, null); } });
    host.addEventListener('focusout', function () { setTimeout(function () { if (!host.contains(document.activeElement)) hide(host); }, 0); });
  }
  function hide(host) {
    host._idx = null; if (host._tip) host._tip.hidden = true;
    var sv = host.querySelector('svg.csx-svg'); if (!sv) return;
    ['.csx-cross', '.csx-band'].forEach(function (q) { var e = sv.querySelector(q); if (e) e.setAttribute('visibility', 'hidden'); });
    var d = sv.querySelector('.csx-dots'); if (d) d.innerHTML = '';
  }
  function show(host, i, p) {
    var g = host._geo, sv = host.querySelector('svg.csx-svg'), tip = host._tip; if (!sv || !tip) return;
    host._idx = i; tip.textContent = ''; tip.hidden = false;
    var band = sv.querySelector('.csx-band'), cross = sv.querySelector('.csx-cross'), dots = sv.querySelector('.csx-dots'), ax, ay;
    if (g.type === 'rank') {
      var r = g.rows[i]; band.setAttribute('y', g.top + i * g.rowH); band.setAttribute('visibility', 'visible');
      tip.appendChild(el('div', 'csx-th', r.name));
      g.panels.forEach(function (pn, k) { tipRow(tip, r, pn.fmt(r.vals[k] || 0), pn.tip || pn.title, 'rect', k === 0); });
      ax = g.w * 0.45; ay = g.top + (i + 1) * g.rowH;
    } else {
      var c = g.cols[i], x = g.xs[i];
      tip.appendChild(el('div', 'csx-th', c.title || c.label));
      if (g.type === 'line') {
        cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
        var dh = '';
        g.panels.forEach(function (pn) {
          var rows = pn.series.map(function (s) { return [s, s.vals[i]]; });
          if (g.panels.length === 1) rows.sort(function (a, b) { return (b[1] == null ? -1 : b[1]) - (a[1] == null ? -1 : a[1]); });
          rows.forEach(function (rw) {
            var s = rw[0], v = rw[1];
            tipRow(tip, s, v == null ? '기록 없음' : (s.fmt || pn.fmt)(v), g.panels.length > 1 && pn.series.length === 1 ? pn.title : s.name, 'line', !!s.total);
            if (v != null) dh += s.total ? '<circle cx="' + r1(x) + '" cy="' + r1(pn.y0 + pn.ph - v / pn.top * pn.ph) + '" r="7" fill="' + s.color + '" stroke="#fff" stroke-width="2.5" paint-order="stroke"/>' : marker(s.shape, x, pn.y0 + pn.ph - v / pn.top * pn.ph, 8, s.color);
          });
        });
        dots.innerHTML = dh;
        if (c.nodata) tip.appendChild(el('div', 'csx-tnote', '이날은 어느 반도 기록이 없어요(쉬는 날·서버 연결 전)'));
      } else {
        band.setAttribute('x', r1(x - g.slot / 2)); band.setAttribute('visibility', 'visible');
        if (g.tot[i] == null) tip.appendChild(el('div', 'csx-tnote', c.future ? '아직 오지 않은 날이에요' : '이날은 어느 반도 기록이 없어요'));
        else {
          if (g.type === 'stack' || g.series.length > 1) {
            var hit = -1;
            if (p && g.type === 'stack') { var acc = 0, ph = g.bottom - g.top; g.series.forEach(function (s, k) { var v = s.vals[i] || 0, yB = g.bottom - acc / g.scTop * ph, yT = g.bottom - (acc + v) / g.scTop * ph; acc += v; if (v > 0 && p.y >= yT && p.y <= yB) hit = k; }); }
            g.series.slice().reverse().forEach(function (s) { var k = g.series.indexOf(s); tipRow(tip, s, g.fmt(s.vals[i] || 0), s.name, 'rect', k === hit); });
            var t = el('div', 'csx-tr tot'); t.appendChild(el('span', 'csx-tk')); t.appendChild(el('b', 'csx-tv', g.fmt(g.tot[i]))); t.appendChild(el('span', 'csx-tn', g.totalName || '합계')); tip.appendChild(t);
          } else tipRow(tip, g.series[0], g.fmt(g.tot[i]), g.series[0].name, 'rect', true);
        }
      }
      ax = x; ay = p ? p.y : g.top + 40;
    }
    // 자리: svg 좌표 → host 안 좌표(전체 화면이 축소돼도 offset 단위는 그대로예요)
    var hr = host.getBoundingClientRect(), sr = sv.getBoundingClientRect(), k = (hr.width / (host.offsetWidth || 1)) || 1; // k = 화면 축소 비율
    var scale = sr.width / k / g.w, left = (sr.left - hr.left) / k + ax * scale, top = (sr.top - hr.top) / k + ay * scale;
    var tw = tip.offsetWidth, th = tip.offsetHeight, hw = host.clientWidth;
    var lx = left + 22; if (lx + tw > hw - 4) lx = left - tw - 22; if (lx < 4) lx = 4;
    var ty = top - th / 2; ty = Math.max(4, Math.min(ty, host.clientHeight - th - 4));
    tip.style.left = Math.round(lx) + 'px'; tip.style.top = Math.round(ty) + 'px';
  }

  // ───────── PNG 저장 ─────────
  /** 제목·범례를 붙인 SVG 를 그림(PNG)으로 바꿔 내려받아요. */
  function savePng(chartSvg, o) {
    var w = o.w, head = 96 + (o.legend && o.legend.length ? 46 : 0), body = chartSvg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/<rect class="csx-(hit|band)"[^>]*\/>/g, '').replace(/<line class="csx-cross"[^>]*\/>/g, '');
    var hh = o.h + head + 50, s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + hh + '" viewBox="0 0 ' + w + ' ' + hh + '"><rect width="100%" height="100%" fill="#fff"/>';
    s += txt(24, 46, o.title, { size: 32, fill: INK, weight: 700 }) + txt(24, 82, o.sub, { size: 20 });
    if (o.legend && o.legend.length) {
      var lx = 24;
      o.legend.forEach(function (it) {
        s += (it.kind === 'rect' ? '<rect x="' + lx + '" y="' + (head - 34) + '" width="22" height="18" rx="4" fill="' + it.color + '"/>' : '<line x1="' + lx + '" x2="' + (lx + 40) + '" y1="' + (head - 25) + '" y2="' + (head - 25) + '" stroke="' + it.color + '" stroke-width="' + (it.total ? 5 : 3) + '" stroke-linecap="round"/>' + (it.total ? '' : marker(it.shape, lx + 20, head - 25, 6, it.color)));
        s += txt(lx + (it.kind === 'rect' ? 30 : 48), head - 18, it.name, { size: 20, fill: INK });
        lx += (it.kind === 'rect' ? 30 : 48) + tw(it.name, 20) + 30;
      });
    }
    s += '<g transform="translate(0,' + head + ')">' + body + '</g>';
    s += txt(24, hh - 18, o.foot || '', { size: 17 }) + '</svg>';
    return new Promise(function (ok, no) {
      var img = new Image(), url = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = function () {
        try {
          var k = 2, cv = document.createElement('canvas'); cv.width = w * k; cv.height = hh * k;
          var cx = cv.getContext('2d'); cx.scale(k, k); cx.drawImage(img, 0, 0); URL.revokeObjectURL(url);
          cv.toBlob(function (b) {
            if (!b) { no(new Error('png')); return; }
            var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = o.name; document.body.appendChild(a); a.click();
            setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); ok(o.name);
          }, 'image/png');
        } catch (e) { no(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error('svg')); };
      img.src = url;
    });
  }

  global.JMClassStatsChart = { PAL: PAL, OTHER: OTHER, TOTAL: TOTAL, colorAt: colorAt, line: line, bars: bars, rank: rank, bind: bind, hide: hide, keySvg: keySvg, savePng: savePng };
})(window);
