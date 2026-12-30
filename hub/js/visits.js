/*
 * visits.js — 「방문 횟수」 화면(#/visits · #/visits/<학교> · 학교 관리의 「통계」 칸): window.JMHubVisits
 * ------------------------------------------------------------------------------------------------
 * 기간: 오늘 · 7일 · 30일, 또는 하루(S.days 가 '2026-12-24' 같은 날짜). 하루 고르기 줄(dayBar)은 학교 관리의 정문 「통계」 칸(app.js)도 같이 써요.
 * 자료: 메시지함 서버의 hubVisits {days, date?} (weather/notices-backend/Code.gs 「학교별 방문 횟수」 절). 읽기만 해요. 받은 숫자는 이 화면의 메모리에만 있어요.
 * 보여 주는 것: 학교별 횟수 → 학교를 누르면 날마다 · 요일별 · 시간대별 · 반별(특수학교만) · 자주 쓰는 기능.
 *   특수학급은 학교 단위로만 세요. 학생 이름·별칭·교실 이름은 서버에도 없어요.
 * 정문: 예전부터 쌓인 숫자를 읽기만 해요. 같은 기기가 30분 안에 다시 연 것은 세지 않는 예전 규칙 그대로라 그 말을 함께 보여 줘요.
 * 시험: node --test hub/test/visits.test.mjs
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api; else root.JMHubVisits = api;
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  var FEAT = { detail: '날씨', hours: '시간대별 날씨', outfit: '옷차림', dust: '미세먼지', meal: '급식', timetable: '시간표', calendar: '달력', daily: '하루 일과', worksheet: '학습지' };
  var WD = ['일', '월', '화', '수', '목', '금', '토'], DAYS = [[1, '오늘'], [7, '7일'], [30, '30일']];
  var D = null, S = { days: 7, first: '', data: {}, err: {}, busy: {} };
  function num(v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
  function fmt(n) { return num(n).toLocaleString('ko-KR'); }
  function mins(m) { m = Math.round(num(m)); return m < 60 ? m + '분' : Math.floor(m / 60).toLocaleString('ko-KR') + '시간' + (m % 60 ? ' ' + m % 60 + '분' : ''); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ───── 하루 고르기 ───── */
  function isDay(v) { return /^20\d\d-\d\d-\d\d$/.test(String(v)) && !isNaN(Date.parse(v + 'T00:00:00Z')); }
  function kst(t) { return new Date((t == null ? Date.now() : t) + 9 * 3600000).toISOString().slice(0, 10); }
  function shift(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10); }
  function dayName(d) { return +d.slice(5, 7) + '월 ' + +d.slice(8) + '일 (' + WD[new Date(d + 'T00:00:00Z').getUTCDay()] + ')'; }
  /** 고른 값 다듬기: 오늘이면 1(「오늘」 단추와 같게), 오늘보다 뒤거나 날짜가 아니면 0(바꾸지 않아요) */
  function asDays(v, today) { today = today || kst(); return !isDay(v) || v > today ? 0 : v === today ? 1 : v; }
  /** 하루 고르기 줄. cur = 1 | 7 | 30 | 날짜, first = 처음 센 날(없으면 ''), act = 단추에 붙일 속성 이름, who = 날짜 칸을 받는 화면 */
  function dayBar(cur, first, act, who, today) {
    today = today || kst();
    var d = isDay(cur) ? cur : +cur === 1 ? today : '';
    function arrow(to, off, t, label) { return '<button type="button" class="dayarr" ' + act + '="day" data-v="' + to + '" aria-label="' + label + '"' + (off ? ' disabled' : '') + '>' + t + '</button>'; }
    return '<div class="dayrow" role="group" aria-label="하루 골라 보기">' + (d ? arrow(shift(d, -1), first && d <= first, '‹', '하루 앞으로') : '') +
      '<label class="daypick' + (isDay(cur) ? ' on' : '') + '"><span aria-hidden="true">📅 ' + (d ? dayName(d) : '하루 골라 보기') + '</span><input type="date" data-day="' + who + '" value="' + d + '" max="' + today + '"' + (first ? ' min="' + first + '"' : '') + ' aria-label="볼 날짜 고르기"></label>' +
      (d ? arrow(shift(d, 1), d >= today, '›', '하루 뒤로') : '') + '</div>';
  }

  /* ───── 순수 함수 ───── */
  /** 기간의 모든 날(기록이 없는 날은 0) */
  function fill(daily, from, to) {
    var by = {}, out = []; (daily || []).forEach(function (x) { by[x.d] = x; });
    for (var t = Date.parse(from + 'T00:00:00Z'), e = Date.parse(to + 'T00:00:00Z'); t <= e && out.length < 40; t += 86400000) { var d = new Date(t), k = d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()), x = by[k] || {}; out.push({ d: k, v: num(x.v), n: num(x.n), wd: d.getUTCDay() }); }
    return out;
  }
  function top(list) { var m = -1, k = -1; (list || []).forEach(function (v, i) { if (num(v) > m) { m = num(v); k = i; } }); return m > 0 ? k : -1; }
  /** 그래프에 그릴 시간: 늘 8~17시, 그 밖은 기록이 있을 때만 */
  function hourRange(h) { var a = 8, b = 17; (h || []).forEach(function (v, i) { if (num(v)) { a = Math.min(a, i); b = Math.max(b, i); } }); return [a, b]; }
  /** 반 이름: 교과 선생님 자리(10~15반)는 「교과 선생님」 한 줄로 모아요 */
  function classes(cls) {
    var o = {}; (cls || []).forEach(function (c) { var m = /-(\d+)$/.exec(c.c), k = m && +m[1] >= 10 ? '교과 선생님' : c.c, x = o[k] || (o[k] = { c: k, v: 0, min: 0, n: 0 }); x.v += num(c.v); x.min += num(c.min); x.n += num(c.n); });
    return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return b.v - a.v || (a.c < b.c ? -1 : 1); });
  }
  function feats(f) { return Object.keys(f || {}).filter(function (k) { return FEAT[k] && num(f[k]); }).map(function (k) { return { k: FEAT[k], v: num(f[k]) }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 8); }
  function sum(data) { var v = 0, on = 0, h = []; for (var i = 0; i < 24; i++) h.push(0); (data.schools || []).forEach(function (s) { v += num(s.tot.v); if (num(s.tot.v)) on++; (s.h || []).forEach(function (x, j) { h[j] += num(x); }); }); return { v: v, on: on, all: (data.schools || []).length, peak: top(h) }; }

  /* ───── 그리기 ───── */
  function esc(s) { return D.esc(s); }
  function cols(list, label, unit) { // [{t: 아래 글, v, tip, dim}]
    var mx = Math.max.apply(null, list.map(function (x) { return x.v; }).concat([1]));
    return '<div class="vcols' + (list.length > 14 ? ' many' : '') + '" role="img" aria-label="' + esc(label + ': ' + list.filter(function (x) { return x.v; }).map(function (x) { return x.tip + ' ' + x.v + unit; }).join(', ')) + '">' + list.map(function (x) {
      return '<span class="vc' + (x.v === mx ? ' mx' : '') + (x.dim ? ' dim' : '') + '" title="' + esc(x.tip + ' ' + fmt(x.v) + unit) + '"><b>' + (x.v ? fmt(x.v) : '') + '</b><i style="--p:' + (x.v ? Math.max(.04, Math.round(x.v / mx * 100) / 100) : 0) + '"></i><small>' + esc(x.t) + '</small></span>';
    }).join('') + '</div>';
  }
  function bars(list) { // [{k, v, note, href}]
    var mx = Math.max.apply(null, list.map(function (x) { return x.v; }).concat([1]));
    return '<ul class="bars vbars">' + list.map(function (x) {
      var in_ = '<span class="bl">' + esc(x.k) + '</span><span class="bb"><i style="width:' + (x.v ? Math.max(2, Math.round(x.v / mx * 100)) : 0) + '%"></i></span><span class="bv">' + x.note + '</span>';
      return '<li>' + (x.href ? '<a href="' + esc(x.href) + '">' + in_ + '</a>' : in_) + '</li>';
    }).join('') + '</ul>';
  }
  function kpis(list) { return '<div class="kpis">' + list.map(function (x) { return '<div class="kpi"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>'; }
  function chips() { return '<div class="chips sm" role="group" aria-label="기간">' + DAYS.map(function (d) { return '<button type="button" class="chip' + (S.days === d[0] ? ' on' : '') + '" data-vact="days" data-v="' + d[0] + '" aria-pressed="' + (S.days === d[0]) + '">' + d[1] + '</button>'; }).join('') + '</div>' + dayBar(S.days, S.first, 'data-vact', 'visits'); }
  function panel(t, sub, body) { return '<section class="panel"><h3>' + t + (sub ? ' <small>' + sub + '</small>' : '') + '</h3>' + body + '</section>'; }
  function wait() {
    var e = S.err[S.days];
    if (!e) return '<div class="empty"><span class="spin" aria-hidden="true"></span> 방문 횟수를 불러오는 중…</div>';
    if (e.code === 'action') return '<div class="banner warn" role="status"><b>서버에 새 코드를 한 번 넣어야 해요.</b> 메시지함 시트의 Apps Script 를 새 버전으로 배포하면 ' + (isDay(S.days) ? '지난날도 하루씩 볼 수 있어요.' : '그날부터 학교별 방문 횟수가 쌓여요.') + ' <a href="#/about">배포 방법 보기</a></div>';
    return '<div class="banner bad" role="status">' + esc(e.text) + ' <button type="button" class="btn sm" data-vact="again">다시 시도</button></div>';
  }
  function rule(s) { return s.old ? '정문은 예전 규칙 그대로예요. 같은 기기가 30분 안에 다시 연 것은 방문에 넣지 않아요. 반별은 상황판을 켠 횟수라서 합이 방문과 달라요.' : '상황판을 열 때마다 1씩 올라가요. 하루에 여러 번 열면 그만큼 세고, 새로고침은 세지 않아요.'; }
  /** 한 학교 자세히 */
  function detail(id) {
    var data = S.data[S.days]; if (!data) return chips() + wait();
    var s = (data.schools || []).filter(function (x) { return x.id === id; })[0];
    if (!s) return chips() + '<div class="empty">이 학교는 아직 방문 횟수를 세지 않아요.</div>';
    if (!s.since && !num(s.tot.v)) return chips() + '<div class="empty">아직 들어온 숫자가 없어요. 그 학교에서 상황판을 열면 그때부터 쌓여요.</div>';
    if (isDay(S.days) && !num(s.tot.v) && !num(s.tot.n)) return chips() + '<div class="empty">' + (s.since && S.days < s.since ? '이날은 아직 세기 전이에요. ' + esc(dayName(s.since)) + '부터 볼 수 있어요.' : '이날은 상황판을 연 기록이 없어요.') + '</div>';
    var hs = num(top(s.h) + 1) ? s.h : s.hm, byMin = hs === s.hm && s.old, r = hourRange(hs), hl = [], cl = classes(s.cls), fl = feats(s.feat), pk = top(hs);
    for (var i = r[0]; i <= r[1]; i++) hl.push({ t: i + '시', v: Math.round(num(hs[i])), tip: i + '시' });
    var wd = [1, 2, 3, 4, 5].concat(num(s.wd[6]) ? [6] : [], num(s.wd[0]) ? [0] : []);
    return chips() + kpis([[fmt(s.tot.v), '방문 횟수'], [fmt(s.tot.n), '쓴 기기'], [mins(s.tot.min), '켜 둔 시간'], [fmt(s.tot.act), '끝낸 학습 활동']]) +
      (S.days > 1 ? panel('날마다', '', cols(fill(s.daily, data.from, data.today).map(function (x) { return { t: S.days > 7 ? String(+x.d.slice(8)) : WD[x.wd] + ' ' + +x.d.slice(8), v: x.v, tip: +x.d.slice(5, 7) + '월 ' + +x.d.slice(8) + '일(' + WD[x.wd] + ')', dim: x.wd === 0 || x.wd === 6 }; }), '날마다 방문', '번')) : '') +
      '<div class="grid2 gap">' + panel('시간대별', (byMin ? '켜 둔 시간(분)' : '연 횟수') + (pk >= 0 ? ' · ' + pk + '시가 가장 많아요' : ''), cols(hl, '시간대별', byMin ? '분' : '번')) +
      (S.days > 1 ? panel('요일별', '', cols(wd.map(function (w) { return { t: WD[w], v: num(s.wd[w]), tip: WD[w] + '요일' }; }), '요일별 방문', '번')) : '') +
      (cl.length ? panel('반별', '', bars(cl.map(function (c) { return { k: c.c, v: c.v, note: fmt(c.v) + '번 · ' + mins(c.min) }; }))) : '') +
      (fl.length ? panel('자주 쓰는 기능', '연 횟수', bars(fl.map(function (f) { return { k: f.k, v: f.v, note: fmt(f.v) + '번' }; }))) : '') + '</div>' +
      '<p class="note">' + (s.since ? esc(s.since.replace(/-/g, '.')) + '부터 센 숫자예요. ' : '') + rule(s) + '</p>';
  }
  /** 모든 학교 */
  function overview() {
    var data = S.data[S.days]; if (!data) return chips() + wait();
    var t = sum(data), list = data.schools.filter(function (s) { return s.old || D.known(s.id); }).slice().sort(function (a, b) { return num(b.tot.v) - num(a.tot.v); });
    return chips() + kpis([[fmt(t.v), '모든 학교 방문'], [t.on + '곳', '상황판을 연 학교'], [t.peak >= 0 ? t.peak + '시' : '아직 없음', '가장 많이 여는 시간']]) +
      panel('학교별', '누르면 자세히 봐요', bars(list.map(function (s) { return { k: D.name(s.id), v: num(s.tot.v), note: s.since || num(s.tot.v) ? fmt(s.tot.v) + '번 · 기기 ' + fmt(s.tot.n) + '대' : '아직 없음', href: '#/visits/' + s.id }; }))) +
      '<p class="note">새로 세는 학교는 상황판을 열 때마다 1씩 올라가요. 정문만 예전 규칙대로 같은 기기가 30분 안에 다시 연 것을 빼요. 학생 이름과 교실 이름은 받지 않아요.</p>';
  }

  /* ───── 불러오기 ───── */
  function load(force) {
    var n = S.days; if (S.busy[n] || (!force && (S.data[n] || S.err[n]))) return;
    S.busy[n] = 1; delete S.err[n];
    D.call(isDay(n) ? { action: 'hubVisits', days: 1, date: n } : { action: 'hubVisits', days: n }).then(function (j) {
      if (isDay(n) && j.date !== n) { S.err[n] = { code: 'action' }; return; } // 옛 서버는 날짜를 모르고 오늘 것을 줘요 → 틀린 숫자를 보여 주지 않아요
      S.data[n] = j; (j.schools || []).forEach(function (s) { if (isDay(s.since) && (!S.first || s.since < S.first)) S.first = s.since; });
    }, function (e) { if (e && e.code === 'auth') { D.fail(e); return; } S.err[n] = { code: e && e.code, text: D.friendly(e) }; }).then(function () { S.busy[n] = 0; D.render(); });
  }
  var bound = false;
  function use(d) {
    D = d; if (bound) return; bound = true;
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-vact]'); if (!el) return;
      var act = el.getAttribute('data-vact');
      if (act === 'days') S.days = +el.getAttribute('data-v') || 7; else if (act === 'day') S.days = asDays(el.getAttribute('data-v')) || S.days; else { delete S.data[S.days]; delete S.err[S.days]; }
      load(); D.render();
    });
    document.addEventListener('change', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-day') === 'visits') { S.days = asDays(e.target.value) || S.days; load(); D.render(); } });
    openPicker();
  }
  /** 컴퓨터에서는 날짜 글자 아무 데나 눌러도 달력이 열리게 해요(폰은 원래 열려요) */
  function openPicker() { document.addEventListener('click', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-day') && e.target.showPicker) try { e.target.showPicker(); } catch (x) {} }); openPicker = function () {}; }
  return {
    overview: function (d) { use(d); return overview(); }, detail: function (d, id) { use(d); return detail(id); },
    ensure: function (d) { use(d); load(); }, reset: function () { S = { days: 7, first: '', data: {}, err: {}, busy: {} }; },
    dayBar: dayBar, asDays: asDays, isDay: isDay, dayName: dayName, bindPicker: function () { openPicker(); },
    _: { asDays: asDays, dayBar: dayBar, fill: fill, top: top, hourRange: hourRange, classes: classes, feats: feats, sum: sum, mins: mins, set: function (days, data, d) { S.days = days; S.data[days] = data; D = d; }, overview: overview, detail: detail }
  };
});
