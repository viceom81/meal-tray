/*
 * cal-level-logic.js — 「달력 활동」 공통 수준 틀(쉬움·보통·어려움) 문항 계산 (화면 없음, node 로 시험해요)
 * 틀: js/level-kit.js JMLevelKit · 저장 키 jm.level.calact · 화면 연결 js/cal-level.js · window.JMCalLevelLogic
 *   쉬움   = 오늘 날짜·요일 한 가지 고르기(며칠 → 무슨 요일 → 몇 월, 보기 2장)       ← 옛 「몇 월」「며칠」「무슨 요일」 단계
 *   보통   = 어제·오늘·내일 3칸 순서(어제 → 오늘 → 내일 한 칸씩, 보기 3장)          ← 옛 「어제·오늘·내일」 단계
 *   어려움 = 이번 주 일정 읽기 · 체험학습 · 공휴일 · 날짜 계산(며칠 뒤)을 돌아가며(보기 3장)  ← 옛 「이번 달 달력」「다가오는 일」 단계
 * 달력 자료 info 는 calendar/js/data.js 의 load() 결과({ events:[{name,type,start,end,off}], off:{YYYYMMDD:이름} })를 그대로 받아요. 없으면(null) 날짜 계산만 나와요.
 * 날짜는 모두 Date, 하루 열쇠는 'YYYYMMDD'. 정답은 judge 한 곳.
 */
(function (global) {
  'use strict';
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var KIT_ID = 'calact';
  var LEVELS = [
    { n: 1, id: 'easy', name: '쉬움 · 오늘 날짜', icon: '🌱', cards: 2 },
    { n: 2, id: 'normal', name: '보통 · 어제 오늘 내일', icon: '🌿', cards: 3 },
    { n: 3, id: 'hard', name: '어려움 · 이번 주 일정', icon: '🌳', cards: 3 }
  ];
  var clampLevel = function (n) { n = Math.round(+n); return n >= 1 && n <= 3 ? n : 0; };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function parse(s) { s = String(s).replace(/-/g, ''); return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function sod(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function md(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function mdw(d) { return md(d) + ' ' + DAYS[d.getDay()] + '요일'; }
  function hasBat(w) { var s = String(w).replace(/[\s)\]」』'"!.?]+$/, ''), c = s.charCodeAt(s.length - 1); if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28 !== 0; return /[013678]$/.test(s); }
  var iy = function (w) { return w + (hasBat(w) ? '이에요' : '예요'); };
  var eun = function (w) { return w + (hasBat(w) ? '은' : '는'); };
  function shuffle(a, r) { r = r || Math.random; var x = a.slice(); for (var i = x.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = x[i]; x[i] = x[j]; x[j] = t; } return x; }
  /** 월요일이 첫날인 이번 주의 월~금 (토·일요일에는 곧 오는 다음 주 월~금) */
  function weekOf(today) { var t = sod(today), g = t.getDay(), mon = addDays(t, g === 6 ? 2 : g === 0 ? 1 : -(g - 1)), out = []; for (var i = 0; i < 5; i++) out.push(addDays(mon, i)); return out; }
  function weekWord(today) { var g = sod(today).getDay(); return g === 0 || g === 6 ? '다음 주' : '이번 주'; }

  function dateOpt(d, say) { return { id: 'd' + ymd(d), date: ymd(d), kind: 'date', num: d.getDate(), wd: d.getDay(), label: md(d), say: say || mdw(d) }; }
  function wdOpt(i) { return { id: 'w' + i, kind: 'wd', wd: i, label: DAYS[i] + '요일', say: DAYS[i] + '요일' }; }

  /** 이번 주(월~금) 학교 일정 · 다가오는 체험학습 · 다가오는 쉬는 날(공휴일) 찾기 */
  function eventsOf(info, today) {
    var t = ymd(today), wk = weekOf(today), w0 = ymd(wk[0]), w4 = ymd(wk[4]), out = { week: [], trip: [], holiday: [] };
    var evs = (info && info.events) || [], seen = {};
    evs.forEach(function (e) {
      if (!e || !e.name || e.type === 'vacation' || e.off || e.type === 'closure' || e.type === 'holiday' || e.type === 'festival') return;
      var k = e.name + e.start; if (seen[k]) return; seen[k] = 1;
      var s = e.start < w0 ? w0 : e.start; if (e.end >= w0 && s <= w4 && s >= t) { var d = parse(s), w = d.getDay(); if (w >= 1 && w <= 5) out.week.push({ name: e.name, date: s, type: e.type }); }
      if (e.type === 'fieldtrip' && e.end >= t) out.trip.push({ name: e.name, date: e.start < t ? t : e.start, type: e.type });
    });
    var offs = (info && info.off) || {}; Object.keys(offs).sort().forEach(function (k) {
      if (k <= t) return; var w = parse(k).getDay(); if (w === 0 || w === 6) return;
      var nm = offs[k]; if (/방학/.test(nm) && !/성탄|설날|추석/.test(nm)) return; out.holiday.push({ name: nm, date: k, type: 'holiday' });
    });
    // 같은 이름의 쉬는 날(연휴)은 첫 날만
    var hs = {}; out.holiday = out.holiday.filter(function (h) { if (hs[h.name]) return false; hs[h.name] = 1; return true; });
    return out;
  }
  /** 이번 번에 낼 수 있는 어려움 종류 */
  function hardKinds(ev) {
    var k = []; if (ev.week.length) k.push('week'); if (ev.trip.length) k.push('trip'); if (ev.holiday.length) k.push('holiday'); k.push('calc'); k.push('calcwd'); return k;
  }

  /** 다른 날짜 보기: 정답 근처에서 겹치지 않게(오늘 달 안, 정답과 다른 날) */
  function nearDates(ans, count, r, minAfter) {
    var pool = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6].map(function (d) { return addDays(ans, d); }).filter(function (d) { return !minAfter || ymd(d) > minAfter; });
    return shuffle(pool, r).slice(0, count);
  }

  /**
   * 문제 하나. ctx = { today:Date, info } · st = { pos, k } (보통: 놓은 칸 수 · 쉬움·어려움: 몇 번째 문제) — 맞힌 뒤 advance() 로 올려요
   */
  function buildQuestion(level, ctx, st, rng) {
    var r = rng || Math.random, today = sod(ctx && ctx.today || new Date()); st = st || { pos: 0, k: 0 }; level = clampLevel(level) || 1;
    var yest = addDays(today, -1), tomo = addDays(today, 1);
    if (level === 1) {
      var kind = ['date', 'weekday', 'month'][(st.k || 0) % 3], opts, ans, prompt;
      if (kind === 'date') {
        var last = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate(), pool = [];
        for (var x = Math.max(1, today.getDate() - 6); x <= Math.min(last, today.getDate() + 6); x++) if (x !== today.getDate()) pool.push(x);
        var o = pool[Math.floor(r() * pool.length)];
        var mk = function (n) { return { id: 'd' + n, kind: 'date', num: n, label: n + '일', say: n + '일' }; };
        opts = shuffle([mk(today.getDate()), mk(o)], r); ans = 'd' + today.getDate(); prompt = '오늘은 며칠일까요?';
      } else if (kind === 'weekday') {
        var ow = (today.getDay() + 1 + Math.floor(r() * 6)) % 7; opts = shuffle([wdOpt(today.getDay()), wdOpt(ow)], r); ans = 'w' + today.getDay(); prompt = '오늘은 무슨 요일일까요?';
      } else {
        var m = today.getMonth() + 1, om = ((m - 1 + 1 + Math.floor(r() * 11)) % 12) + 1, mo = function (n) { return { id: 'm' + n, kind: 'month', num: n, label: n + '월', say: n + '월' }; };
        opts = shuffle([mo(m), mo(om)], r); ans = 'm' + m; prompt = '오늘은 몇 월일까요?';
      }
      return { level: 1, kind: kind, answer: ans, prompt: prompt, options: opts, mark: kind };
    }
    if (level === 2) {
      var pos = ((st.pos || 0) % 3 + 3) % 3, days = [['어제', yest, 'y'], ['오늘', today, 't'], ['내일', tomo, 'm']];
      var opt3 = shuffle(days.map(function (a) { var o = dateOpt(a[1]); o.id = a[2]; o.word = a[0]; return o; }), r);
      return { level: 2, kind: 'order', pos: pos, answer: days[pos][2], prompt: eun(days[pos][0]) + ' 어느 날일까요?', options: opt3,
        slots: days.map(function (a, i) { return { word: a[0], done: i < pos, now: i === pos, text: i < pos ? md(a[1]) : '', wd: a[1].getDay() }; }) };
    }
    var ev = eventsOf(ctx && ctx.info, today), kinds = hardKinds(ev), k = st.k || 0, kk = kinds[k % kinds.length], round = Math.floor(k / kinds.length);
    if (kk === 'week') {
      var e = ev.week[round % ev.week.length], d = parse(e.date), wk = weekOf(today).map(function (x) { return x.getDay(); }).filter(function (w) { return w !== d.getDay(); });
      var o3 = shuffle([d.getDay()].concat(shuffle(wk, r).slice(0, 2)), r).map(wdOpt);
      return { level: 3, kind: 'week', answer: 'w' + d.getDay(), prompt: weekWord(today) + ' ' + eun(e.name) + ' 무슨 요일일까요?', say: weekWord(today) + ' ' + eun(e.name) + ' ' + DAYS[d.getDay()] + '요일이에요.', event: e, options: o3 };
    }
    if (kk === 'trip' || kk === 'holiday') {
      var e2 = ev[kk][round % ev[kk].length], d2 = parse(e2.date), near = nearDates(d2, 2, r, ymd(today));
      var o4 = shuffle([dateOpt(d2)].concat(near.map(function (x) { return dateOpt(x); })), r);
      return { level: 3, kind: kk, answer: 'd' + e2.date, prompt: (kk === 'trip' ? eun(e2.name) + ' 며칠일까요?' : '쉬는 날 ' + eun(e2.name) + ' 며칠일까요?'), say: e2.name + ' ' + mdw(d2) + '이에요.', event: e2, options: o4 };
    }
    var n = 1 + (round * 2 + (kk === 'calcwd' ? 1 : 0)) % 6, tgt = addDays(today, n);
    if (kk === 'calc') {
      var ne = nearDates(tgt, 2, r, null);
      return { level: 3, kind: 'calc', n: n, answer: 'd' + ymd(tgt), prompt: '오늘부터 ' + n + '일 뒤는 며칠일까요?', say: n + '일 뒤는 ' + mdw(tgt) + '이에요.', options: shuffle([dateOpt(tgt)].concat(ne.map(function (x) { return dateOpt(x); })), r) };
    }
    var wo = shuffle([0, 1, 2, 3, 4, 5, 6].filter(function (w) { return w !== tgt.getDay(); }), r).slice(0, 2);
    return { level: 3, kind: 'calcwd', n: n, answer: 'w' + tgt.getDay(), prompt: n + '일 뒤는 무슨 요일일까요?', say: n + '일 뒤는 ' + mdw(tgt) + '이에요.', options: shuffle([tgt.getDay()].concat(wo), r).map(wdOpt) };
  }
  /** 맞힌 뒤 한 칸 올려요: 보통은 놓은 칸 수(3칸 끝나면 처음부터), 쉬움·어려움은 문제 번호 */
  function advance(st, level) {
    st = st || { pos: 0, k: 0 };
    if (clampLevel(level) === 2) st.pos = ((st.pos || 0) + 1) % 3; else st.k = (st.k || 0) + 1;
    return st;
  }
  function judge(q, id) { return !!q && String(id) === String(q.answer); }

  var API = { KIT_ID: KIT_ID, LEVELS: LEVELS, DAYS: DAYS, clampLevel: clampLevel, buildQuestion: buildQuestion, advance: advance, judge: judge, eventsOf: eventsOf, hardKinds: hardKinds, weekOf: weekOf, weekWord: weekWord, ymd: ymd, parse: parse, addDays: addDays, md: md, mdw: mdw, iy: iy, eun: eun };
  global.JMCalLevelLogic = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
