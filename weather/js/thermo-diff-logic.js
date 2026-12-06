/*
 * thermo-diff-logic.js — 「어제보다 몇 도?」 순수 계산 (서울정문학교 정문학교 상황판). DOM·저장소 없이 node 로 시험해요.
 * ------------------------------------------------------------
 * 정답 규칙은 이 파일 한 곳: 차이 계산 · 식 · 문항 만들기 · 정답 확인(check) · 별 · 다음 수준 권유 · 교사용 기록.
 *   화면(js/thermo-diff.js)은 여기서 받은 값을 그리기만 해요. 낱말(더워요·추워요…)은 JMTempBands(temp-bands.js)를 그대로 써요.
 *
 * 수준: 1 쉬움(차이 0~3도 · 작은 수 · 식 숨김) · 2 보통(차이 4~8도 · 더하기/빼기 식 완성) · 3 어려움(오늘 또는 어제 값을 찾기 · 옷차림)
 * 기온 범위(연습·시험 문제): −10° ~ 35°.  식은 늘 「어제 ± 차이 = 오늘」: 높아졌으면 6 + 3 = 9 · 낮아졌으면 9 − 3 = 6 · 같으면 6 = 6
 *
 * 공개: window.JMThermoDiffLogic  (node: module.exports)
 */
(function (root) {
  'use strict';
  var TB = root.JMTempBands || null;
  if (!TB && typeof require === 'function') { try { TB = require('./temp-bands.js'); } catch (e) { TB = null; } }

  var MIN = -10, MAX = 35, BIG = 5, KEEP = 20, WIN_MIN = 8;
  var LEVELS = [
    { id: 1, key: 'easy', name: '쉬움', icon: '🌱', dmin: 0, dmax: 3, quiz: 5 },
    { id: 2, key: 'normal', name: '보통', icon: '🌿', dmin: 4, dmax: 8, quiz: 5 },
    { id: 3, key: 'hard', name: '어려움', icon: '🌳', dmin: 1, dmax: 9, quiz: 6 }
  ];
  var DIR_WORD = { up: '높아요', down: '낮아요', same: '같아요' };
  var DIR_ARROW = { up: '↑', down: '↓', same: '＝' };
  var TYPE_WORD = { dir: '높낮이', count: '칸 세기', eq: '식 만들기', today: '오늘 값', yest: '어제 값', dress: '옷차림' };
  var DRESS_WORD = { more: '겉옷 더 입어요', same: '어제처럼 입어요', less: '겉옷 덜 입어요' };

  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function clampLevel(v) {
    if (typeof v === 'string') { var m = { easy: 1, normal: 2, hard: 3, '쉬움': 1, '보통': 2, '어려움': 3 }[v]; if (m) return m; v = parseInt(v, 10); }
    v = Math.round(+v); return v >= 1 && v <= 3 ? v : 0;
  }
  function level(v) { return LEVELS[(clampLevel(v) || 2) - 1]; }

  // ── 난수(시험에서는 씨앗을 줘요) ──
  function rng(seed) { var a = (seed | 0) || 1; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function ri(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function shuffle(r, arr) { arr = arr.slice(); for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }

  // ── 글자 ──
  function fmt(v) { return (v < 0 ? '−' + Math.abs(v) : String(v)); }          // −2
  function fmtDeg(v) { return fmt(v) + '°'; }                                   // −2°
  function sayDeg(v) { return v < 0 ? '영하 ' + Math.abs(v) + '도' : v + '도'; }  // 영하 2도 · 6도

  // ── 차이 ──
  /** 어제 y, 오늘 t(정수) → {d, n, dir, crosses0, below}. crosses0 = 0도를 건너뛰는 길(−1° → 1° 처럼 양쪽에 걸침), below = 영하가 길에 들어 있음 */
  function diff(y, t) {
    y = Math.round(y); t = Math.round(t);
    var d = t - y, n = Math.abs(d), lo = Math.min(y, t), hi = Math.max(y, t);
    return { y: y, t: t, d: d, n: n, dir: d > 0 ? 'up' : d < 0 ? 'down' : 'same', lo: lo, hi: hi, crosses0: lo < 0 && hi > 0, below: lo < 0 };
  }
  /** 한 칸씩: 어제에서 오늘까지 [{k, from, to, lo, hi}] — lo~hi 는 그 칸(눈금 한 칸)의 아래·위 눈금 */
  function steps(y, t) {
    var D = diff(y, t), s = D.d > 0 ? 1 : -1, out = [], i;
    for (i = 1; i <= D.n; i++) { var from = D.y + s * (i - 1), to = D.y + s * i; out.push({ k: i, from: from, to: to, lo: Math.min(from, to), hi: Math.max(from, to) }); }
    return out;
  }
  /** 두 온도계가 같이 쓰는 눈금 창: 어제·오늘을 모두 넣고 위아래 2칸씩, 적어도 WIN_MIN 칸 */
  function windowOf(y, t) {
    var D = diff(y, t), lo = D.lo - 2, hi = D.hi + 2, extra = WIN_MIN - (hi - lo);
    if (extra > 0) { var up = Math.ceil(extra / 2), dn = extra - up; hi += up; lo -= dn; }
    return { lo: lo, hi: hi, cells: hi - lo };
  }

  // ── 식(어제 ± 차이 = 오늘) ──
  /** parts: 같으면 [y,'=',t] · 아니면 [y, '+'|'−', n, '=', t] — blank('b' 차이 | 'c' 오늘 | 'a' 어제)가 있으면 그 자리는 null */
  function equation(y, t, blank) {
    var D = diff(y, t), p = D.dir === 'same' ? [D.y, '=', D.t] : [D.y, D.dir === 'up' ? '+' : '−', D.n, '=', D.t], ans = null;
    if (blank) {
      var i = blank === 'a' ? 0 : blank === 'c' ? p.length - 1 : (p.length === 5 ? 2 : -1);
      if (i >= 0) { ans = p[i]; p = p.slice(); p[i] = null; }
    }
    return { parts: p, text: p.map(function (x) { return x == null ? '□' : typeof x === 'number' ? fmt(x) : x; }).join(' '), answer: ans, dir: D.dir };
  }
  function phrase(y, t) { var D = diff(y, t); return D.dir === 'same' ? '어제와 같아요' : D.n + '도 더 ' + DIR_WORD[D.dir]; }
  function sayLine(y, t) { return '어제는 ' + sayDeg(Math.round(y)) + ', 오늘은 ' + sayDeg(Math.round(t)) + ', ' + phrase(y, t); }
  /** 오늘 4칸 낱말(더워요·쌀쌀해요…)과 어제와 견줘 하는 말 — JMTempBands 규칙 그대로 */
  function zone(t, y) {
    var z = TB && TB.simple4 ? TB.simple4(Math.round(t)) : null, rel = TB && TB.relativeWords && isNum(y) ? TB.relativeWords(Math.round(t), Math.round(y)) : null;
    return { word: z ? z.word : '', color: z ? z.color : '', bg: z ? z.bg : '', id: z ? z.id : '', rel: rel ? rel.small : '' };
  }

  // ── 옷차림(차이 큰 날은 겉옷) ──
  function dressAdvice(y, t) { var d = Math.round(t) - Math.round(y); return d <= -BIG ? 'more' : d >= BIG ? 'less' : 'same'; }

  // ── 짝(어제·오늘) 만들기 ──
  function inRange(v) { return v >= MIN && v <= MAX; }
  function pairFor(r, lv, o) {
    o = o || {};
    var L = level(lv), dmin = o.dmin != null ? o.dmin : L.dmin, dmax = o.dmax != null ? o.dmax : L.dmax, tries = 0, y, t, d, up;
    while (tries++ < 200) {
      up = o.dir ? o.dir === 'up' : r() < 0.5;
      d = o.dir === 'same' ? 0 : ri(r, (o.dir === 'up' || o.dir === 'down') ? Math.max(1, dmin) : dmin, dmax);
      var sd = up ? d : -d;
      if (o.cross && d >= 2) { y = up ? -ri(r, 1, d - 1) : ri(r, 1, d - 1); }
      else if (r() < 0.8) y = ri(r, -5, 28); else y = ri(r, MIN, MAX);
      t = y + sd;
      if (inRange(y) && inRange(t)) return { y: y, t: t };
    }
    return { y: 6, t: 6 + dmin };
  }

  // ── 연습(해 봐요) 문제 ──
  /** kind: move(쉬움: 높낮이 고르고 칸 세기) · moveEq(보통: 칸 세고 식 완성) · findToday/findYest(어려움: 칸 움직여 찾기) · dress(옷차림) */
  function makePractice(lv, r) {
    r = r || Math.random; lv = clampLevel(lv) || 2; var p, kind, blank;
    if (lv === 1) { p = pairFor(r, 1); kind = 'move'; }
    else if (lv === 2) { p = pairFor(r, 2, { cross: r() < 0.25 }); kind = 'moveEq'; blank = r() < 0.5 ? 'b' : 'c'; }
    else {
      var x = r(); kind = x < 0.4 ? 'findToday' : x < 0.75 ? 'findYest' : 'dress';
      p = kind === 'dress' ? (r() < 0.6 ? pairFor(r, 3, { dmin: BIG, dmax: 9 }) : pairFor(r, 3, { dmin: 0, dmax: 2 })) : pairFor(r, 3, { cross: r() < 0.3 });
    }
    return practiceFrom(lv, kind, p.y, p.t, blank);
  }
  function practiceFrom(lv, kind, y, t, blank) {
    var D = diff(y, t), q = { level: lv, kind: kind, y: D.y, t: D.t, d: D.d, n: D.n, dir: D.dir, blank: blank || null };
    q.start = kind === 'findYest' ? D.t : D.y; q.target = kind === 'findYest' ? D.y : D.t;   // 막대가 출발하는 값 · 도착해야 하는 값
    q.moveN = kind === 'dress' ? 0 : D.n; q.moveDir = kind === 'findYest' ? (D.dir === 'up' ? 'down' : D.dir === 'down' ? 'up' : 'same') : D.dir;
    if (kind === 'findToday') { q.hide = 't'; q.answer = D.t; q.input = 'pad'; q.ask = 't'; }
    else if (kind === 'findYest') { q.hide = 'y'; q.answer = D.y; q.input = 'pad'; q.ask = 'y'; }
    else if (kind === 'dress') { q.answer = dressAdvice(D.y, D.t); q.input = 'choice'; q.ask = 'dress'; q.options = dressOptions(); q.hide = null; }
    else if (kind === 'moveEq') { var e = equation(D.y, D.t, q.blank || 'b'); q.answer = e.answer; q.input = 'choice'; q.ask = q.blank || 'b'; q.options = numOptions(rng(D.y * 31 + D.t * 7 + 5), q.answer, 3, q.ask === 'c'); q.hide = null; }
    else { q.answer = D.dir; q.input = 'choice'; q.ask = 'dir'; q.options = dirOptions(); q.hide = null; }
    return q;
  }
  /** 첫 문제로 쓸 오늘·어제 실제 값: 그 수준 차이 범위에 맞을 때만(아니면 null → 일반 연습 문제) */
  function realProblem(lv, today, yesterday) {
    if (!isNum(today) || !isNum(yesterday)) return null;
    var L = level(lv), D = diff(yesterday, today);
    if (D.n < L.dmin || D.n > L.dmax || !inRange(D.y) || !inRange(D.t)) return null;
    var kind, blank;
    if (L.id === 1) kind = 'move'; else if (L.id === 2) { kind = 'moveEq'; blank = 'b'; } else kind = D.n >= BIG ? 'dress' : 'findToday';
    var q = practiceFrom(L.id, kind, D.y, D.t, blank); q.real = true; return q;
  }
  /** 보기(안내)에 쓸 값: 실제 값이 있으면 그것 · 없거나 너무 크면 연습 값(6° → 9°) */
  function seeProblem(today, yesterday) {
    if (isNum(today) && isNum(yesterday) && Math.abs(Math.round(today) - Math.round(yesterday)) <= 14) { var D = diff(yesterday, today); return { y: D.y, t: D.t, real: true }; }
    return { y: 6, t: 9, real: false };
  }
  function seeShows(lv) { lv = clampLevel(lv) || 2; return { eq: lv >= 2, blank: lv === 3 }; }   // 쉬움 식 숨김 · 보통 식 보임 · 어려움 식 완성

  // ── 보기(카드) 만들기 ──
  function dirOptions() { return [{ id: 'up', kind: 'dir' }, { id: 'down', kind: 'dir' }, { id: 'same', kind: 'dir' }]; }
  function dressOptions() { return [{ id: 'more', kind: 'dress', label: DRESS_WORD.more }, { id: 'same', kind: 'dress', label: DRESS_WORD.same }, { id: 'less', kind: 'dress', label: DRESS_WORD.less }]; }
  /** 숫자 카드: 정답 + 가까운 다른 수. temp 이면 기온 범위 안, 아니면 0 이상 */
  function numOptions(r, answer, count, temp) {
    var cand = [], lo = temp ? MIN - 3 : 0, hi = temp ? MAX + 3 : 20, k;
    for (k = 1; k <= 4; k++) { if (answer - k >= lo) cand.push(answer - k); if (answer + k <= hi) cand.push(answer + k); }
    cand.sort(function (a, b) { return Math.abs(a - answer) - Math.abs(b - answer) || (r() < 0.5 ? -1 : 1); });
    var ids = [answer].concat(cand.slice(0, count - 1));
    return shuffle(r, ids).map(function (v) { return { id: v, kind: 'num', label: temp ? fmtDeg(v) : String(v) }; });
  }

  // ── 평가(시험) 문항 ──
  function mkQ(i, type, lv, y, t, o) {
    var D = diff(y, t), q = { id: 'q' + (i + 1), type: type, level: lv, y: D.y, t: D.t, d: D.d, n: D.n, dir: D.dir, hide: null }, r = o.r;
    if (type === 'dir') { q.ask = 'dir'; q.answer = D.dir; q.input = 'choice'; q.options = dirOptions(); }
    else if (type === 'count') { q.ask = 'n'; q.answer = D.n; q.input = o.pad ? 'pad' : 'choice'; if (!o.pad) q.options = numOptions(r, D.n, 3, false); }
    else if (type === 'eq') { var b = o.blank || 'c', e = equation(D.y, D.t, b); q.ask = b; q.blank = b; q.answer = e.answer; q.input = o.pad ? 'pad' : 'choice'; if (!o.pad) q.options = numOptions(r, q.answer, 3, b !== 'b'); }
    else if (type === 'today') { q.ask = 't'; q.hide = 't'; q.answer = D.t; q.input = 'pad'; }
    else if (type === 'yest') { q.ask = 'y'; q.hide = 'y'; q.answer = D.y; q.input = 'pad'; }
    else { q.ask = 'dress'; q.answer = dressAdvice(D.y, D.t); q.input = 'choice'; q.options = dressOptions(); }
    return q;
  }
  /** 수준별 5~6문항. 같은 (어제,오늘)이 겹치지 않아요 */
  function makeQuiz(lv, r) {
    r = r || Math.random; lv = clampLevel(lv) || 2;
    var plan, seen = {}, out = [];
    if (lv === 1) plan = [['dir', { dir: 'up' }], ['dir', { dir: 'down' }], ['dir', { dir: 'same' }], ['count', { dmin: 1 }], ['count', { dmin: 1 }]];
    else if (lv === 2) plan = [['dir', {}], ['count', {}], ['eq', { blank: 'b' }], ['eq', { blank: 'c' }], ['eq', { blank: 'c', pad: true }]];
    else plan = [['today', {}], ['today', { cross: true }], ['yest', {}], ['yest', {}], ['dress', { dmin: BIG, dmax: 9 }], ['dress', { dmin: 0, dmax: 2 }]];
    shuffleKeep(r, plan, lv).forEach(function (pl, i) {
      var type = pl[0], o = pl[1], p, tries = 0;
      do { p = pairFor(r, lv, { dir: o.dir, dmin: o.dmin, dmax: o.dmax, cross: o.cross }); } while (seen[p.y + ',' + p.t] && tries++ < 50);
      seen[p.y + ',' + p.t] = 1;
      var q = mkQ(i, type, lv, p.y, p.t, { r: r, blank: o.blank, pad: o.pad }); out.push(q);
    });
    return out;
  }
  function shuffleKeep(r, plan, lv) { return lv === 3 ? plan.slice(0, 4).sort(function () { return r() - 0.5; }).concat(plan.slice(4)) : shuffle(r, plan); }

  // ── 정답 확인 — 이 함수 하나만 쓰세요(화면의 정답 칸·소리도 같은 값) ──
  function parsePad(s) {
    if (typeof s === 'number') return isFinite(s) ? Math.round(s) : null;
    s = String(s == null ? '' : s).replace(/[−–—]/g, '-').trim();
    return /^-?\d{1,2}$/.test(s) ? parseInt(s, 10) : null;
  }
  function check(q, given) {
    if (!q) return false;
    if (q.input === 'pad') { var v = parsePad(given); return v != null && v === q.answer; }
    return given != null && String(given) === String(q.answer);
  }
  /** 정답 칸은 정확히 하나 */
  function correctCount(q) { return q.input === 'pad' ? 1 : (q.options || []).filter(function (o) { return check(q, o.id); }).length; }
  /** 막대 끌기 확인: 도착 값과 같아야 맞아요. 힌트: 가야 할 쪽 */
  function moveOk(cur, target) { return Math.round(cur) === Math.round(target); }
  function moveHint(cur, target) { cur = Math.round(cur); target = Math.round(target); return cur < target ? 'up' : cur > target ? 'down' : 'ok'; }
  /** 칸 수 세기: 출발에서 cur 까지 움직인 칸 수(부호 없이) */
  function movedCount(start, cur) { return Math.abs(Math.round(cur) - Math.round(start)); }

  // ── 별 · 다음 수준 ──
  function stars(ok, total) { if (!total) return 1; var r = ok / total; return r >= 0.8 ? 3 : r >= 0.6 ? 2 : 1; }
  /** 결과 화면 권유: {kind:'up'|'again'|'down'|'done', to, say} */
  function advice(lv, st) {
    lv = clampLevel(lv) || 2;
    if (st >= 3) return lv < 3 ? { kind: 'up', to: lv + 1, say: '잘했어요! ' + LEVELS[lv].name + '에 가 봐요' } : { kind: 'done', to: 0, say: '어려움도 잘했어요!' };
    if (st === 2) return { kind: 'again', to: lv, say: '한 번 더 해 봐요' };
    return lv > 1 ? { kind: 'down', to: lv - 1, say: LEVELS[lv - 2].name + '으로 연습해 봐요' } : { kind: 'again', to: lv, say: '한 번 더 해 봐요' };
  }

  // ── 교사용 기록(이름 없이 기기 단위, 최근 20회) ──
  function makeLog(lv, results, sec, now) {
    var ok = results.filter(function (x) { return x.ok; }).length, wrong = [];
    results.forEach(function (x) { if (!x.ok && wrong.indexOf(x.type) < 0) wrong.push(x.type); });
    return { at: now || Date.now(), lv: clampLevel(lv) || 2, ok: ok, n: results.length, stars: stars(ok, results.length), sec: Math.max(0, Math.round(sec || 0)), wrong: wrong };
  }
  function addLog(list, rec, keep) {
    list = Array.isArray(list) ? list.filter(function (x) { return x && isNum(x.at); }) : [];
    list.push({ at: rec.at, lv: rec.lv, ok: rec.ok, n: rec.n, stars: rec.stars, sec: rec.sec, wrong: (rec.wrong || []).slice(0, 6) });
    while (list.length > (keep || KEEP)) list.shift();
    return list;
  }
  function logLine(rec) {
    var d = new Date(rec.at), p = function (x) { return (x < 10 ? '0' : '') + x; };
    return { when: (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()), level: level(rec.lv).name, score: rec.ok + ' / ' + rec.n, stars: rec.stars, time: rec.sec >= 60 ? Math.floor(rec.sec / 60) + '분 ' + (rec.sec % 60) + '초' : rec.sec + '초', wrong: (rec.wrong || []).map(function (t) { return TYPE_WORD[t] || t; }).join('·') };
  }

  var API = {
    MIN: MIN, MAX: MAX, BIG: BIG, KEEP: KEEP, LEVELS: LEVELS, DIR_WORD: DIR_WORD, DIR_ARROW: DIR_ARROW, TYPE_WORD: TYPE_WORD, DRESS_WORD: DRESS_WORD,
    clampLevel: clampLevel, level: level, rng: rng, fmt: fmt, fmtDeg: fmtDeg, sayDeg: sayDeg,
    diff: diff, steps: steps, windowOf: windowOf, equation: equation, phrase: phrase, sayLine: sayLine, zone: zone, dressAdvice: dressAdvice,
    makePractice: makePractice, practiceFrom: practiceFrom, realProblem: realProblem, seeProblem: seeProblem, seeShows: seeShows,
    makeQuiz: makeQuiz, numOptions: numOptions, dirOptions: dirOptions, dressOptions: dressOptions,
    parsePad: parsePad, check: check, correctCount: correctCount, moveOk: moveOk, moveHint: moveHint, movedCount: movedCount,
    stars: stars, advice: advice, makeLog: makeLog, addLog: addLog, logLine: logLine
  };
  root.JMThermoDiffLogic = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
