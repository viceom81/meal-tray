/* 급식판 차리기 — 순수 로직(브라우저·node 공용). 화면 코드는 app.js.
   메뉴 분류(clean/classify)·칸 구성(SLOTS)은 루트 index.html 의 규칙을 그대로 옮긴 것이다(test/core.test.js 가 같은지 확인한다). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JMTrayCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var W = 10.833, H = 7.5;
  // 루트 앱과 같은 칸 구성: p=사진 자리, l=이름표 자리(인치, 10.833x7.5 식판 그림 기준)
  var SLOTS = {
    s1: { p: [0.58, 1.19, 2.6, 2.27], l: [0.67, 3.21, 2.51, 0.65], base: 32 },
    s2: { p: [3.19, 1.23, 2.46, 2.28], l: [3.27, 3.21, 2.16, 0.65], base: 32 },
    s3: { p: [5.65, 1.19, 2.08, 2.07], l: [5.49, 3.09, 2.56, 0.76], base: 32 },
    s4: { p: [8.14, 1.47, 2.15, 1.72], l: [8.09, 3.08, 2.28, 0.76], base: 32 },
    rice: { p: [1.13, 3.9, 4.59, 3.06], l: [1.27, 6.3, 3.84, 0.79], base: 40 },
    soup: { p: [6.32, 3.82, 3.94, 2.94], l: [6.86, 6.43, 3.12, 0.79], base: 40 }
  };
  // 놓는 칸(터치 영역): 식판 그림의 실제 칸에 맞춘, 서로 겹치지 않는 사각형 [x,y,w,h]
  var ZONES = {
    s1: [0.60, 1.15, 2.55, 2.75], s2: [3.20, 1.15, 2.30, 2.75], s3: [5.52, 1.15, 2.28, 2.75], s4: [7.85, 1.15, 2.55, 2.75],
    rice: [0.62, 3.76, 5.48, 3.34], soup: [6.18, 3.74, 4.37, 3.36]
  };
  var CROP_Y = 0.98;            // 위쪽 '오늘의 급식'·'선생님 확인' 띠는 잘라 낸다
  var STAGE_H = H - CROP_Y;     // 보이는 높이(인치)
  var SLOT_ORDER = ['s1', 's2', 's3', 's4', 'rice', 'soup'];
  var KIM = ['김치', '깍두기', '섞박지', '겉절이', '단무지', '피클', '무생채', '소박이'];
  var FRU = ['감', '배', '사과', '귤', '키위', '메론', '멜론', '수박', '참외', '포도', '파인애플', '바나나', '오렌지', '딸기', '자두', '복숭아', '한라봉', '천혜향', '레드향', '망고', '블루베리', '체리', '방울토마토', '요구르트'];
  var SOUP = ['국', '찌개', '탕', '개장', '전골', '수제비', '스프', '짬뽕', '우동'];
  // 여러 학교(../weather/js/school.js): 상황판과 같은 학교의 급식(없으면 정문 B10/7010457)
  var SCP = (typeof window !== 'undefined' && window.JMSchool && window.JMSchool.profile) || {};
  var NEIS = 'https://open.neis.go.kr/hub/mealServiceDietInfo?Type=json&pSize=100&ATPT_OFCDC_SC_CODE=' + encodeURIComponent(SCP.atpt || 'B10') + '&SD_SCHUL_CODE=' + encodeURIComponent(SCP.code || '7010457');

  function clean(s) {
    s = s.replace(/<[^>]+>/g, '').trim().replace(/^[@n*#]+/, '').replace(/\([^)]*\)/g, '').replace(/\s*&.*$/, '').replace(/(.)\*.*$/, '$1').split('/')[0];
    return s.replace(/[\\:?"<>|*]/g, '').trim();
  }
  function classify(items) {
    var n = items.map(clean).filter(Boolean).filter(function (x) { return !x.startsWith('우유'); });
    var rice = n.find(function (x) { return x.endsWith('밥'); }) || null;
    var soup = n.find(function (x) { return x !== rice && SOUP.some(function (k) { return x.includes(k); }); }) || null;
    var rest = n.filter(function (x) { return x !== rice && x !== soup; });
    var isF = function (x) { return FRU.some(function (f) { return x === f || x.endsWith(f); }); };
    var main = rest.filter(function (x) { return !KIM.some(function (k) { return x.includes(k); }) && !isF(x); });
    var r2 = rice, s2 = soup;
    if (!r2 && main.length) r2 = main.shift();
    if (!s2 && main.length) s2 = main.shift();
    var kim = rest.filter(function (x) { return KIM.some(function (k) { return x.includes(k); }); });
    var fru = rest.filter(function (x) { return !main.includes(x) && !kim.includes(x) && x !== r2 && x !== s2; });
    var small = main.concat(kim, fru);
    while (small.length > 4) { var e = small.find(function (x) { return x.includes('요플레') || x.includes('요거트'); }) || small[small.length - 1]; small.splice(small.indexOf(e), 1); }
    return { rice: r2, soup: s2, small: small };
  }
  function slotsOf(day) {
    var a = {};
    if (day.rice) a.rice = day.rice;
    if (day.soup) a.soup = day.soup;
    (day.small || []).slice(0, 4).forEach(function (n, i) { a['s' + (i + 1)] = n; });
    return a;
  }
  // NEIS 응답 → 그날 {ymd, rice, soup, small} 또는 null(그날 중식 없음)
  function parseNeis(json, ymd) {
    var rows = (json && json.mealServiceDietInfo && json.mealServiceDietInfo[1] && json.mealServiceDietInfo[1].row || [])
      .filter(function (r) { return r.MMEAL_SC_NM === '중식' && r.MLSV_YMD === ymd; });
    if (!rows.length) return null;
    var c = classify(rows[0].DDISH_NM.split('<br/>'));
    var day = { ymd: ymd, rice: c.rice, soup: c.soup, small: c.small };
    return Object.keys(slotsOf(day)).length ? day : null;
  }
  function photoPath(name, base) { return (base == null ? '../photos_food/' : base) + encodeURIComponent(name) + '.png'; }
  function pad(n) { return String(n).padStart(2, '0'); }
  function ymdOf(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function toDate(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function addDays(s, n) { var d = toDate(s); d.setDate(d.getDate() + n); return ymdOf(d); }
  function isWeekend(s) { var g = toDate(s).getDay(); return g === 0 || g === 6; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function shuffle(arr, r) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // 단계(2026-12 개편): 1 같은 그림(컬러 견본) / 2 흑백 견본 / 3 이름 보고 / 4 골라서
  var LEVELS = {
    1: { id: 1, name: '같은 그림 찾기', sample: 'color', labels: true, distract: false },
    2: { id: 2, name: '흑백 그림 보고 찾기', sample: 'bw', labels: false, distract: false },
    3: { id: 3, name: '이름 보고 놓기', sample: null, labels: true, distract: false },
    4: { id: 4, name: '골라서 차리기', sample: null, labels: true, distract: true }
  };
  function similar(a, b) { return a === b || a.includes(b) || b.includes(a); }

  // 4단계 헷갈리는 그림: 오늘 메뉴가 아닌, 사진이 있는 다른 날 메뉴
  function pickDistractors(todayNames, allNames, hasPhoto, r, count) {
    var pool = allNames.filter(function (n) { return hasPhoto(n) && !todayNames.some(function (t) { return similar(t, n); }); });
    pool = shuffle(pool, r);
    var out = [];
    var want = [function (n) { return n.endsWith('밥'); }, function (n) { return SOUP.some(function (k) { return n.includes(k); }); }];
    want.forEach(function (f) { if (out.length < count) { var x = pool.find(function (n) { return f(n) && out.indexOf(n) < 0; }); if (x) out.push(x); } });
    pool.forEach(function (n) { if (out.length < count && out.indexOf(n) < 0) out.push(n); });
    return out;
  }

  // 한 판 만들기. foodCut: {메뉴이름:true}(photos_food.json), allNames: photos_food.json 이름 목록
  function buildRound(o) {
    var lv = LEVELS[o.level] || LEVELS[1];
    var names = slotsOf(o.day), has = function (n) { return !!o.foodCut[n]; };
    var slots = SLOT_ORDER.filter(function (k) { return names[k]; }).map(function (k) {
      var n = names[k];
      var ph = has(n) ? photoPath(n, o.photoBase) : null;
      // sample: 칸에 보이는 견본(정답 사진과 같은 원본). 2단계는 흑백(bw)으로 보여 주고, 사진이 없는 메뉴는 견본 대신 이름표를 보인다
      return { key: k, name: n, photo: ph, sample: lv.sample && ph ? { src: ph, mode: lv.sample } : null,
        forceLabel: lv.sample === 'bw' && !ph, p: SLOTS[k].p, l: SLOTS[k].l, base: SLOTS[k].base, zone: ZONES[k] };
    });
    var r = rng(hash(o.day.ymd + '|' + lv.id + '|' + (o.attempt || 0)));
    var cards = slots.map(function (s, i) { return { id: 't' + i, name: s.name, photo: s.photo, today: true }; });
    if (lv.distract) {
      pickDistractors(slots.map(function (s) { return s.name; }), o.allNames || [], has, r, Math.min(4, 10 - cards.length)).forEach(function (n, i) {
        cards.push({ id: 'd' + i, name: n, photo: photoPath(n, o.photoBase), today: false });
      });
    }
    return { level: lv.id, ymd: o.day.ymd, slots: slots, cards: shuffle(cards, r), cfg: lv };
  }

  // 검증: 문제 목록(빈 배열이면 통과). 오늘 메뉴와 사진·이름이 반드시 일치해야 한다.
  function validateRound(round, foodCut, photoBase) {
    var p = [];
    var seen = {}, names = [];
    round.slots.forEach(function (s) {
      if (!s.name) p.push('빈 이름 칸 ' + s.key);
      if (seen[s.key]) p.push('칸 중복 ' + s.key); seen[s.key] = 1; names.push(s.name);
    });
    var todayCards = round.cards.filter(function (c) { return c.today; });
    if (todayCards.length !== round.slots.length) p.push('오늘 카드 수(' + todayCards.length + ')와 칸 수(' + round.slots.length + ')가 다름');
    var a = todayCards.map(function (c) { return c.name; }).sort().join('|'), b = names.slice().sort().join('|');
    if (a !== b) p.push('오늘 카드 이름과 칸 이름이 다름');
    var ids = {};
    round.cards.forEach(function (c) {
      if (ids[c.id]) p.push('카드 id 중복 ' + c.id); ids[c.id] = 1;
      if (c.photo) {
        if (!foodCut[c.name]) p.push('사진 목록에 없는 이름에 사진 연결: ' + c.name);
        if (c.photo !== photoPath(c.name, photoBase)) p.push('사진 경로가 이름과 다름: ' + c.name);
      } else if (!c.today) p.push('사진 없는 헷갈리는 카드: ' + c.name);
      if (!c.today && names.some(function (n) { return similar(n, c.name); })) p.push('헷갈리는 카드가 오늘 메뉴와 같거나 비슷함: ' + c.name);
    });
    round.slots.forEach(function (s) {
      var c = todayCards.find(function (x) { return x.name === s.name; });
      if (!c) p.push('칸에 맞는 카드가 없음: ' + s.name);
      else if (c.photo !== s.photo) p.push('칸 정답 사진과 카드 사진이 다름: ' + s.name);
      var want = round.cfg.sample;
      if (want && s.photo) {
        if (!s.sample) p.push('견본이 없음: ' + s.name);
        else if (!c || s.sample.src !== c.photo) p.push('견본 사진이 정답 사진과 다름: ' + s.name);
        else if (s.sample.mode !== want) p.push('견본 종류(컬러/흑백)가 단계와 다름: ' + s.name);
      }
      if (!want && s.sample) p.push('견본이 없어야 하는 단계에 견본이 있음: ' + s.name);
      if (want === 'bw' && !s.photo && !s.forceLabel) p.push('사진 없는 메뉴인데 흑백 견본도 이름표도 없음: ' + s.name);
      if (round.cfg.labels === false && !s.photo && !s.forceLabel) p.push('이름표 없는 단계에서 사진 없는 칸에 안내가 없음: ' + s.name);
    });
    return p;
  }

  // 가짜 데이터(?mock): 샌드박스·시연용. kind: '', 'nophoto', 'none'
  var MOCK_DDISH = ['흑미밥', '콩비지찌개', '임연수카레구이', '삼색나물무침', '배추김치', '메론'];
  function mockDay(ymd, kind) {
    if (kind === 'none' || isWeekend(ymd)) return null;
    var items = MOCK_DDISH.slice();
    if (kind === 'nophoto') items[3] = '새로나온쌈장무침';
    var c = classify(items);
    return { ymd: ymd, rice: c.rice, soup: c.soup, small: c.small };
  }

  // ---------- 따라 쓰기(2026-12) ----------
  // 설정: localStorage 'jm-tray.trace' = {"1":false,"2":false,"3":true,"4":false} (단계별 켬/끔, 기본은 3단계만 켬)
  var TRACE_KEY = 'jm-tray.trace';
  var TRACE_DEFAULT = { 1: false, 2: false, 3: true, 4: false };
  function parseTrace(str) {
    var o = { 1: TRACE_DEFAULT[1], 2: TRACE_DEFAULT[2], 3: TRACE_DEFAULT[3], 4: TRACE_DEFAULT[4] }, j = null;
    try { j = JSON.parse(str); } catch (e) { j = null; }
    if (j && typeof j === 'object' && !Array.isArray(j)) [1, 2, 3, 4].forEach(function (k) { if (typeof j[k] === 'boolean') o[k] = j[k]; });
    return o;
  }
  function setTrace(map, level, on) {
    var o = parseTrace(JSON.stringify(map || {}));
    if (o.hasOwnProperty(level)) o[level] = !!on;
    return o;
  }
  // 이름을 줄로 나눈다: 6글자까지 한 줄, 12글자까지 두 줄(띄어쓰기가 있으면 가운데에 가까운 띄어쓰기에서), 그보다 길면 세 줄
  function traceLines(name) {
    var s = String(name == null ? '' : name).replace(/\s+/g, ' ').trim(), ch = Array.from(s), n = ch.length;
    if (n <= 6) return [s];
    var parts = n <= 12 ? 2 : 3, out = [], words = s.split(' ');
    if (parts === 2 && words.length > 1) {
      var best = null;
      for (var i = 1; i < words.length; i++) {
        var a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), d = Math.abs(Array.from(a).length - Array.from(b).length);
        if (!best || d < best.d) best = { a: a, b: b, d: d };
      }
      if (Math.max(Array.from(best.a).length, Array.from(best.b).length) <= 8) return [best.a, best.b];
    }
    var nos = ch.filter(function (c) { return c !== ' '; }), per = Math.ceil(nos.length / parts);
    for (var k = 0; k < nos.length; k += per) out.push(nos.slice(k, k + per).join(''));
    return out;
  }
  // 따라 쓰기 판·칸 이름표가 같이 쓰는 배치(가상 단위, 글자 크기 fs=100). 판과 이름표가 같은 viewBox 를 써서, 아이가 쓴 획이 이름표 위에서도 그 자리에 맞는다.
  function traceLayout(name) {
    var fs = 100, cell = fs * 1.12, lineH = fs * 1.3, pad = fs * 0.2;
    var lines = traceLines(name), maxLen = Math.max(1, Math.max.apply(null, lines.map(function (l) { return Array.from(l).length; })));
    var vbW = Math.round(maxLen * cell + pad * 2), vbH = Math.round(lines.length * lineH + pad * 2), cells = [];
    lines.forEach(function (l, i) {
      var ch = Array.from(l), x0 = (vbW - ch.length * cell) / 2, cy = pad + (i + 0.5) * lineH;
      ch.forEach(function (c, j) { cells.push({ ch: c, x: +(x0 + (j + 0.5) * cell).toFixed(1), y: +cy.toFixed(1), w: cell, h: lineH, line: i }); });
    });
    return { name: String(name), lines: lines, fs: fs, vbW: vbW, vbH: vbH, cells: cells, pen: Math.round(fs * 0.12), dash: [fs * 0.07, fs * 0.05], stroke: fs * 0.034 };
  }
  // 펜 굵기 4단계(0 아주 굵게=기본 · 1 굵게 · 2 보통 · 3 가늘게): 글자 칸(가상 단위)에 비례하므로 판 크기가 바뀌어도 비율이 같다.
  // 마지막 선택은 localStorage 'jm-tray.penw'(0~3)에 기억한다.
  var PENW_KEY = 'jm-tray.penw';
  var PEN_WIDTHS = [{ k: 1, n: '아주 굵게' }, { k: 0.72, n: '굵게' }, { k: 0.5, n: '보통' }, { k: 0.3, n: '가늘게' }];
  function parsePenW(str) { var v = parseInt(str, 10); return (String(v) === String(str).trim() && v >= 0 && v < PEN_WIDTHS.length) ? v : 0; }
  function penWidth(L, idx) { var w = PEN_WIDTHS[idx] || PEN_WIDTHS[0]; return +(L.pen * w.k).toFixed(2); }
  // 따라 쓰기 차례: 칸 순서대로, 놓았고 아직 안 쓴 칸
  function traceQueue(slotKeys, placed, traced) {
    return slotKeys.filter(function (k) { return placed && placed[k] != null && !(traced && traced[k]); });
  }
  // 획(가상 단위 점 목록) → SVG path. 점 하나는 아주 짧은 선(둥근 끝)으로 점을 찍는다.
  function strokePath(pts) {
    if (!pts || !pts.length) return '';
    var f = function (v) { return (Math.round(v * 10) / 10).toString(); };
    var d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    if (pts.length === 1) return d + 'l0.1 0';
    for (var i = 1; i < pts.length; i++) d += 'L' + f(pts[i][0]) + ' ' + f(pts[i][1]);
    return d;
  }


  // 공통 수준(쉬움·보통·어려움) ↔ 급식판 단계. 쉬움=1(같은 그림), 보통=2(흑백 견본), 어려움=3(이름 보고)→4단계는 어려움 안에서 이어서.
  // 저장: jm.level.tray = { level: 1|2|3, … } (상황판 level-kit 와 같은 모양, 이 앱 안의 독립 구현) · 기존 jm-tray.level(1~4)도 그대로 맞춰 둔다.
  var KIT_KEY = 'jm.level.tray';
  var SIMPLE = [
    { id: 'easy', name: '쉬움', sub: '같은 그림 찾기', step: 1 },
    { id: 'normal', name: '보통', sub: '흑백 그림 보고', step: 2 },
    { id: 'hard', name: '어려움', sub: '이름 보고 놓기', step: 3 }
  ];
  function simpleNum(v) { if (v == null || v === '') return 0; for (var i = 0; i < SIMPLE.length; i++) if (SIMPLE[i].id === v || String(i + 1) === String(v)) return i + 1; return 0; }
  function stepOfSimple(n) { n = simpleNum(n); return n ? SIMPLE[n - 1].step : 0; }
  function simpleOfStep(step) { step = Math.round(+step); return step >= 1 && step <= 3 ? step : step === 4 ? 3 : 0; }
  function readKit(raw) { try { var v = JSON.parse(raw || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function writeKit(raw, n) { var r = readKit(raw); r.level = n; return JSON.stringify(r); }   // days 등 다른 칸은 그대로 둔다

  return { KIT_KEY: KIT_KEY, SIMPLE: SIMPLE, simpleNum: simpleNum, stepOfSimple: stepOfSimple, simpleOfStep: simpleOfStep, readKit: readKit, writeKit: writeKit, W: W, H: H, SLOTS: SLOTS, ZONES: ZONES, CROP_Y: CROP_Y, STAGE_H: STAGE_H, SLOT_ORDER: SLOT_ORDER, LEVELS: LEVELS, NEIS: NEIS,
    TRACE_KEY: TRACE_KEY, TRACE_DEFAULT: TRACE_DEFAULT, parseTrace: parseTrace, setTrace: setTrace, traceLines: traceLines, traceLayout: traceLayout, traceQueue: traceQueue, strokePath: strokePath,
    PENW_KEY: PENW_KEY, PEN_WIDTHS: PEN_WIDTHS, parsePenW: parsePenW, penWidth: penWidth,
    clean: clean, classify: classify, slotsOf: slotsOf, parseNeis: parseNeis, photoPath: photoPath, ymdOf: ymdOf, toDate: toDate, addDays: addDays,
    isWeekend: isWeekend, rng: rng, hash: hash, shuffle: shuffle, buildRound: buildRound, validateRound: validateRound, mockDay: mockDay, similar: similar, MOCK_DDISH: MOCK_DDISH };
});
