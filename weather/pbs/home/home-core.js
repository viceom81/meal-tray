/* 집에서도(Step4) — 순수 로직(브라우저·node 공용): 이 기기에 남기는 「스스로 먹었어요」 스티커 상태.
   학생 이름·가족 정보는 없어요. 날짜가 바뀌면 오늘 칸은 비워지고, 주(월~일)가 바뀌면 한 주 칸이 비워져요. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JMHomeCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MEALS = ['아침', '점심', '저녁'], DAYS = ['월', '화', '수', '목', '금', '토', '일'];

  function parse(ymd) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; }
  function fmt(d) { return d.toISOString().slice(0, 10); }
  function todayOf(date) { var d = date || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function weekStart(ymd) { var d = parse(ymd); if (!d) return ''; var w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return fmt(d); }   // 그 주 월요일
  function dayIndex(ymd) { var d = parse(ymd); return d ? (d.getUTCDay() + 6) % 7 : 0; }
  function zeros(n) { var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }
  function bits(a, n) { var o = zeros(n); if (Array.isArray(a)) for (var i = 0; i < n; i++) o[i] = a[i] ? 1 : 0; return o; }

  // 저장돼 있던 상태를 오늘 날짜에 맞게 정리(모양이 이상해도 빈 상태로)
  function normalize(s, today) {
    s = (s && typeof s === 'object') ? s : {};
    var out = { v: 1, date: today, one: 0, meals: zeros(3), weekStart: weekStart(today), days: zeros(7) };
    if (s.date === today) { out.one = s.one ? 1 : 0; out.meals = bits(s.meals, 3); }
    if (s.weekStart === out.weekStart) out.days = bits(s.days, 7);
    return out;
  }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  // 단계별 스티커 칸 값을 뒤집어요(다시 누르면 떼기). 반환: 새 값(1 붙임 · 0 뗌)
  function toggle(s, level, i) {
    if (level === 'easy') { s.one = s.one ? 0 : 1; return s.one; }
    var a = level === 'normal' ? s.meals : s.days; if (!(i >= 0 && i < a.length)) return null;
    a[i] = a[i] ? 0 : 1; return a[i];
  }
  function count(s, level) { return level === 'easy' ? s.one : level === 'normal' ? sum(s.meals) : sum(s.days); }
  function total(level) { return level === 'easy' ? 1 : level === 'normal' ? 3 : 7; }
  function complete(s, level) { return count(s, level) >= total(level); }

  return { MEALS: MEALS, DAYS: DAYS, todayOf: todayOf, weekStart: weekStart, dayIndex: dayIndex, normalize: normalize, toggle: toggle, count: count, total: total, complete: complete };
});
