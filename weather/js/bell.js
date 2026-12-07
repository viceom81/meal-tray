/*
 * bell.js — 시정표(config.js 의 bell)로 '지금 몇 교시?'를 알려 줘요 (네온 간판 오른쪽 칸)
 * Bell.status(date, course, offInfo) → { key, label, kind, dim, say }
 *   kind: before(등교 전) · arrive(등교·조회) · class(○교시) · break(쉬는 시간) · lunch(점심시간) · leave(하교 지도) · after(오늘 수업 끝) · off(쉬는 날)
 * Bell.isOffDay(date, neisEvents, noticeItems) → 쉬는 날 이름(없으면 '')
 */
(function (global) {
  'use strict';
  var B = (global.WEATHER_CONFIG && global.WEATHER_CONFIG.bell) || {};
  function mins(hhmm) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '')); return m ? +m[1] * 60 + +m[2] : null; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }

  function table(course, d) {
    var t = (B.courseTable || {})[course] || 'elem';
    var T = ((B.tables || {})[t] || []).map(function (r) { return { from: mins(r.from), to: mins(r.to), label: r.label, kind: r.kind || 'class', say: r.say }; })
      .filter(function (r) { return r.from != null && r.to != null && r.to > r.from; })
      .sort(function (a, b) { return a.from - b.from; });
    return B.dayLast ? cutDay(T, t, d) : T;
  }
  // 요일마다 마지막 교시가 다른 학교(학교 프로필 bell.dayLast · special, 예: 배봉초): 그 교시까지 + 「하교」 한 칸. 정문(dayLast 없음)은 그대로예요.
  function cutDay(T, t, d) {
    if (!d) { try { d = global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); } catch (e) { d = new Date(); } }
    var sp = (B.special || {})[ymd(d)], last = sp && sp.last ? sp.last : ((B.dayLast[t] || {})[d.getDay()] || 0);
    if (!last) return T;
    var endR = null;
    T.forEach(function (r) { var m = /^(\d+)교시$/.exec(r.label || ''); if (r.kind === 'class' && m && +m[1] === last) endR = r; });
    if (!endR) return T;
    var end = endR.to, out = T.filter(function (r) { return r.kind !== 'leave' && (r.to <= end || (r.kind === 'lunch' && r.from === end)); });
    var fin = out.reduce(function (a, r) { return Math.max(a, r.to); }, end), L = B.leave || {};
    out.push({ from: fin, to: fin + (L.min || 10), label: L.label || '하교', kind: 'leave', say: L.say });
    return out;
  }
  function courseName(course) { var l = (B.courseLabel || {})[course]; return l == null ? course : l; }

  // 학사일정·선생님 안내로 오늘이 쉬는 날인지(방학식·종업식은 수업하는 날)
  function isOffDay(d, events, items) {
    var wd = d.getDay(); if (wd === 0 || wd === 6) return '주말';
    var t = ymd(d), name = '';
    (events || []).some(function (e) {
      if (e.ymd !== t) return false;
      var n = String(e.name || '');
      if (/식$/.test(n)) return false;
      if (/휴업|공휴/.test(e.kind || '') || /방학|휴업|휴일|개교기념|대체공휴/.test(n)) { name = n; return true; }
      return false;
    });
    if (name) return name;
    (items || []).some(function (it) { if (it.kind === '공휴일' && it.start <= t && (it.end || it.start) >= t) { name = it.text || it.title || '공휴일'; return true; } return false; });
    return name;
  }

  function status(d, course, off) {
    var lab = B.labels || {}, cn = courseName(course);
    if (off) return { key: 'off', kind: 'off', label: lab.off || '쉬는 날', dim: false, say: '오늘은 쉬는 날이에요' };
    var T = table(course, d), m = d.getHours() * 60 + d.getMinutes();
    if (!T.length) return { key: 'none', kind: 'after', label: '', dim: true, say: '' };
    if (m < T[0].from) return { key: 'before', kind: 'before', label: lab.before || '등교 전', dim: true, say: '' };
    var last = T[T.length - 1];
    if (m >= last.to) return { key: 'after', kind: 'after', label: lab.after || '오늘 수업 끝', dim: true, say: '' };
    for (var i = 0; i < T.length; i++) {
      var r = T[i];
      if (m >= r.from && m < r.to) {
        var label = r.kind === 'class' && cn ? cn + ' ' + r.label : r.label;
        var say = r.say || (r.kind === 'class' ? r.label + '예요' : r.kind === 'lunch' ? '점심시간이에요' : r.kind === 'arrive' ? '등교 시간이에요' : r.kind === 'leave' ? '하교 시간이에요' : r.label + '이에요');
        return { key: r.kind + ':' + r.label, kind: r.kind, label: label, dim: false, say: say, from: r.from, to: r.to };
      }
    }
    return { key: 'break', kind: 'break', label: lab.break || '쉬는 시간', dim: false, say: (lab.break || '쉬는 시간') + '이에요' };
  }

  global.Bell = { status: status, isOffDay: isOffDay, table: table, courseName: courseName };
})(window);
