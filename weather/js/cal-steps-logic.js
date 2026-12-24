/*
 * cal-steps-logic.js — 「달력 활동」 8단계(씨앗·새싹·풀잎·나무)의 단계 표와 계산 (화면 없음, node 로 시험해요) · window.JMCalStepsLogic
 *   화면은 js/cal-steps.js, 공통 틀은 js/level-kit.js, 날짜 계산은 js/cal-level-logic.js(3수준 활동)의 것을 같이 써요.
 *   저장 칸은 3수준 때와 같은 jm.level.calact = { level, steps:8, cards:1~3, days }. steps:8 이 없으면 3수준 때 고른 값이라 한 번만 옮겨요.
 */
(function (global) {
  'use strict';
  var Q = global.JMCalLevelLogic || (typeof require === 'function' ? require('./cal-level-logic.js') : null);
  var KIT_ID = 'calact', COUNT = 8;
  var GROUPS = [
    { id: 'seed', name: '씨앗', icon: '🌱', steps: [1, 2] },
    { id: 'sprout', name: '새싹', icon: '🌿', steps: [3, 4] },
    { id: 'leaf', name: '풀잎', icon: '🍀', steps: [5, 6] },
    { id: 'tree', name: '나무', icon: '🌳', steps: [7, 8] }
  ];
  // free: 틀리는 일이 없는 단계(맞힌 수를 세지 않아요)
  var STEPS = [
    { n: 1, id: 'nownext', name: '지금 · 다음', free: true },
    { n: 2, id: 'daytime', name: '아침 · 점심 · 밤' },
    { n: 3, id: 'today', name: '오늘은 며칠' },
    { n: 4, id: 'train3', name: '어제 · 오늘 · 내일' },
    { n: 5, id: 'week', name: '일주일 기차' },
    { n: 6, id: 'month', name: '한 달 달력' },
    { n: 7, id: 'count', name: '며칠 남았을까' },
    { n: 8, id: 'plan', name: '내가 세우는 계획', free: true }
  ];
  var FROM3 = { 1: 3, 2: 4, 3: 7 };   // 쉬움 → 오늘은 며칠 · 보통 → 어제·오늘·내일 · 어려움 → 며칠 남았을까

  function shuffle(a, rng) { var r = rng || Math.random, x = a.slice(); for (var i = x.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = x[i]; x[i] = x[j]; x[j] = t; } return x; }
  function clampStep(n) { n = Math.round(+n); return n >= 1 && n <= COUNT ? n : 0; }
  function clampCards(n) { n = Math.round(+n); return n >= 1 && n <= 3 ? n : 2; }
  function groupOf(n) { return clampStep(n) ? GROUPS[Math.ceil(n / 2) - 1] : null; }
  /** 저장값을 8단계로 옮기기(두 번 옮기지 않아요). 처음 쓰는 기기면 level 0 */
  function migrate(rec) {
    rec = rec && typeof rec === 'object' ? rec : {};
    if (rec.steps === COUNT) return rec;
    var out = {}; for (var k in rec) if (k !== 'days') out[k] = rec[k];   // 맞힌 기록은 활동이 달라서 이어 쓰지 않아요
    out.level = FROM3[rec.level] || 0; out.steps = COUNT;
    return out;
  }
  /** 묶음 단추를 누르면: 마지막에 하던 단계가 그 묶음이면 그 단계, 아니면 묶음의 첫 단계 */
  function stepForGroup(g, cur) { var G = GROUPS[g - 1]; if (!G) return 0; return G.steps.indexOf(cur) >= 0 ? cur : G.steps[0]; }

  /** 보기: 정답 하나 + 다른 것 (count-1)개. pool 은 id 가 있는 목록 */
  function choose(pool, ansId, count, rng) {
    var ans = null, rest = [];
    pool.forEach(function (o) { if (o.id === ansId) ans = o; else rest.push(o); });
    return shuffle([ans].concat(shuffle(rest, rng).slice(0, Math.max(0, count - 1))), rng);
  }
  /** 오늘 근처 날짜 숫자(이번 달 안) */
  function dayPool(today) {
    var last = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate(), t = today.getDate(), out = [];
    for (var i = Math.max(1, t - 4); i <= Math.min(last, t + 4); i++) out.push(i);
    return out;
  }
  /** 일요일부터 시작하는 이번 주 7일 */
  function weekDays(today) { var out = []; for (var i = 0; i < 7; i++) out.push(Q.addDays(today, i - today.getDay())); return out; }
  /** 빠진 요일 칸(월~금 가운데 count 칸, 앞에서부터) */
  function missing(count, rng) { return shuffle([1, 2, 3, 4, 5], rng).slice(0, count).sort(function (a, b) { return a - b; }); }
  function monthInfo(today) {
    var y = today.getFullYear(), m = today.getMonth();
    return { year: y, month: m + 1, first: new Date(y, m, 1).getDay(), last: new Date(y, m + 1, 0).getDate() };
  }
  /** 한 달 달력에서 day 가 있는 줄 번호 */
  function rowOf(mi, day) { return Math.floor((mi.first + day - 1) / 7); }
  function monthTarget(today, rng) {
    var mi = monthInfo(today), t = 1 + Math.floor((rng || Math.random)() * (mi.last - 1));
    return t >= today.getDate() ? t + 1 : t;   // 오늘은 빼요
  }

  function between(a, b) { return Math.round((Q.parse(Q.ymd(b)) - Q.parse(Q.ymd(a))) / 864e5); }
  /**
   * 「며칠 남았을까」에서 셀 날: 2~7밤 뒤에 있는 진짜 학교 일정(방학 시작 포함) → 없으면 다가오는 토요일이나 월요일.
   * round 를 올리면 다음 일정으로 돌아가요. → { name, date, k, type, real }
   */
  function countTarget(info, today, round) {
    var list = [], seen = {}, add = function (name, date, type) {
      var k = between(today, Q.parse(date)); if (k < 2 || k > 7 || seen[date]) return; seen[date] = 1; list.push({ name: name, date: date, k: k, type: type, real: true });
    };
    var ev = Q.eventsOf(info, today), t = Q.ymd(today);
    ev.trip.concat(ev.holiday).forEach(function (e) { add(e.name, e.date, e.type); });
    ((info && info.events) || []).forEach(function (e) {
      if (!e || !e.name || e.start <= t || e.type === 'closure' || e.type === 'birthday') return;
      if (e.type === 'vacation' || !e.off) add(e.name, e.start, e.type);
    });
    list.sort(function (a, b) { return a.k - b.k; });
    if (list.length) return list[(round || 0) % list.length];
    var toSat = 6 - today.getDay(), k = toSat >= 2 ? toSat : toSat + 2;
    var d = Q.addDays(today, k);
    return { name: d.getDay() === 6 ? '토요일' : '월요일', date: Q.ymd(d), k: k, type: d.getDay() === 6 ? 'sat' : 'mon', real: false };
  }
  function countPool(k) { return [k - 2, k - 1, k, k + 1, k + 2].filter(function (x) { return x >= 1; }); }
  /** 「내가 세우는 계획」의 다음 주 월~금. off = 쉬는 날 이름(방학처럼 거의 다 쉬는 주면 모두 붙일 수 있게 비워요) */
  function planWeek(info, today) {
    var mon = Q.addDays(today, 8 - (today.getDay() || 7)), offs = (info && info.off) || {}, days = [];
    for (var i = 0; i < 5; i++) { var d = Q.addDays(mon, i); days.push({ date: d, wd: d.getDay(), off: offs[Q.ymd(d)] || '' }); }
    if (days.filter(function (x) { return x.off; }).length >= 4) days.forEach(function (x) { x.off = ''; });
    return days;
  }

  var API = { KIT_ID: KIT_ID, COUNT: COUNT, GROUPS: GROUPS, STEPS: STEPS, shuffle: shuffle, clampStep: clampStep, clampCards: clampCards, groupOf: groupOf, migrate: migrate, stepForGroup: stepForGroup, choose: choose,
    dayPool: dayPool, weekDays: weekDays, missing: missing, monthInfo: monthInfo, rowOf: rowOf, monthTarget: monthTarget, countTarget: countTarget, countPool: countPool, planWeek: planWeek };
  global.JMCalStepsLogic = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
