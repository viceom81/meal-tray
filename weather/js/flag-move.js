/*
 * flag-move.js — 특수학급이 있는 학교 전용 「다른 날 수업 가져오기」
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요). 여는 곳: 설정의 과목 고르기 창(js/flag-setup.js), 「시간표 고치기」 창(js/flag-daytt.js)
 * 왜 있나요: 일 년에 하루 이틀, 다른 날 수업 한 시간을 가져와 6교시까지 하고 그 다른 날은 4교시만 하는 날이 있어요.
 * 하는 일: 어느 날의 한 시간을 다른 날 빈칸(수업 없음)으로 옮겨요. 원래 자리는 수업 없음이 되니 두 날을 더한 시간 수는 그대로예요.
 *   - 매주 시간표는 그대로 두고 그 두 날짜에만 적용해요(JMTT.core.setOverride scope 'date').
 *   - 과목은 반마다 저장하니 같은 반 친구도 함께 옮겨져요. 이 교실에 오던 친구는 옮긴 시간에도 이 교실에 와요(친구마다).
 *   - 되돌리면 두 칸이 함께 돌아가요. 다른 주에서도 가져올 수 있어요(2주 전 ~ 20주 뒤).
 * 저장(이 기기에만): jm-weather.flag.move = [{ c:'초등-1-1', f:'20261223p5', t:'20261228p6', o:[옮기기 전에 이날만 바꿔 둔 것] }] — 이름 없음. 두 날이 모두 2주 지나면 지워요
 * API: window.JMFlagMove { open({ r, no, p, d, done }), link(r,no,d,p) → { to, text }|null, undo(r,no,d,p) → 다시 옮기는 함수|null, move(r,no,{d,p},{d,p}) }
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit, TT = G.JMFlagDayTT; if (!KT || !TT) return;
  var D = G.document, esc = KT.esc, K = 'jm-weather.flag.move', DAYS = ['일', '월', '화', '수', '목', '금', '토'], BACK = -2, AHEAD = 20;
  function T() { return G.JMTT && G.JMTT.core; }
  function y8(d) { return KT.ymd(d).replace(/-/g, ''); }
  function add(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function monday(d) { return add(d, -((d.getDay() + 6) % 7)); }
  function ck(c) { return c.course + '-' + c.grade + '-' + c.classNo; }
  function cell(d, p) { return y8(d) + 'p' + p; }
  function parse(k) { var m = /^(\d{4})(\d\d)(\d\d)p(\d+)$/.exec(k); return { d: new Date(+m[1], m[2] - 1, +m[3]), p: +m[4] }; }
  function name(x) { return (x.d.getMonth() + 1) + '월 ' + x.d.getDate() + '일 ' + DAYS[x.d.getDay()] + '요일 ' + x.p + '교시'; }
  function all() { var v = KT.rd(K); return Array.isArray(v) ? v.filter(function (x) { return x && x.c && /^\d{8}p\d$/.test(x.f) && /^\d{8}p\d$/.test(x.t); }) : []; }
  function put(a) { var lim = y8(add(KT.realNow(), -14)); a = a.filter(function (x) { return x.f.slice(0, 8) >= lim || x.t.slice(0, 8) >= lim; }); KT.wr(K, a.length ? a : null); }
  function ovr(c) { var o = {}; T().listOverrides(c).forEach(function (x) { if (x.scope === 'date') o[x.date + 'p' + x.period] = x; }); return o; }

  /** 이 칸이 옮긴 수업과 이어져 있나요. 나중에 손으로 다르게 고쳤으면 이어진 것으로 보지 않아요 */
  function find(c, d, p) {
    var k = cell(d, p), n = ck(c), a = all().filter(function (x) { return x.c === n && (x.f === k || x.t === k); }); if (!a.length) return null;
    var o = ovr(c); return a.filter(function (x) { return o[x.f] && o[x.f].remove && o[x.t] && o[x.t].subject; })[0] || null;
  }
  function link(r, no, d, p) {
    var c = TT.cls(r, no), x = c && T() ? find(c, d, p) : null; if (!x) return null;
    var to = x.t === cell(d, p);
    return { to: to, text: to ? name(parse(x.f)) + '에서 가져온 수업이에요.' : '이 시간 수업은 ' + name(parse(x.t)) + '로 옮겼어요.' };
  }
  function move(r, no, from, to) {
    var c = TT.cls(r, no), sub = TT.subject(r, no, from.p, from.d), fs = KT.FS(), f = cell(from.d, from.p), t = cell(to.d, to.p);
    if (!c || !sub || !TT.none(r, no, to.p, to.d) || find(c, from.d, from.p) || find(c, to.d, to.p)) return false;
    var o = ovr(c), old = [o[f], o[t]].filter(Boolean);
    for (var i = 1; i <= KT.count(r); i++) { // 이 교실에 오던 친구는 옮긴 시간에도 와요
      var q = TT.cls(r, i); if (!q || ck(q) !== ck(c)) continue;
      var v = fs.visitOn(r, i, to.d), sp = fs.visitOn(r, i, from.d).indexOf(from.p) >= 0;
      if (sp !== v.indexOf(to.p) >= 0) fs.putVisitOn(r, i, to.d, v.filter(function (x) { return x !== to.p; }).concat(sp ? [to.p] : []));
    }
    put(all().filter(function (x) { return x.c !== ck(c) || (x.f !== f && x.t !== t); }).concat([{ c: ck(c), f: f, t: t, o: old }]));
    T().setOverride({ classKey: c, scope: 'date', date: y8(to.d), period: to.p, subject: sub });
    T().setOverride({ classKey: c, scope: 'date', date: y8(from.d), period: from.p, remove: true });
    return true;
  }
  function undo(r, no, d, p) {
    var c = TT.cls(r, no), x = c && T() ? find(c, d, p) : null; if (!x) return null;
    var f = parse(x.f), t = parse(x.t);
    put(all().filter(function (q) { return q.c !== x.c || q.f !== x.f || q.t !== x.t; }));
    [f, t].forEach(function (q) { T().clearOverride({ classKey: c, scope: 'date', date: y8(q.d), period: q.p }); });
    (x.o || []).forEach(function (q) { T().setOverride(Object.assign({ classKey: c }, q)); });
    return function () { move(r, no, f, t); };
  }

  // ───── 고르는 창 ─────
  var ov = null, key = null, st = null, prev = null;
  function close() {
    if (!ov) return; ov.remove(); ov = null; st = null; D.removeEventListener('keydown', key, true); G.removeEventListener('jm-flag-tt', paint); KT.hush();
    try { if (prev && prev.isConnected) prev.focus({ preventScroll: true }); } catch (e) {}
  }
  function cnt(d) { return (TT.cells(st.r, st.no, d) || []).filter(Boolean).length; }
  function paint() {
    if (!ov) return;
    var c = TT.cls(st.r, st.no), mon = add(monday(st.d), 7 * st.wk), cols = [], P = G.JMBellSet && G.JMBellSet.maxPeriod ? G.JMBellSet.maxPeriod() : 6, i, p, h, same = [];
    for (i = 0; i < 5; i++) { var x = add(mon, i), a = TT.cells(st.r, st.no, x); cols.push({ d: x, a: a, v: KT.visitsOn(st.r, st.no, x) }); (a || []).forEach(function (s, q) { if (s) P = Math.max(P, q + 1); }); }
    for (i = 1; i <= KT.count(st.r); i++) { var q = TT.cls(st.r, i); if (i !== st.no && q && ck(q) === ck(c)) same.push(KT.label(st.r, i)); }
    h = '<div class="fbd-wt" style="--p:' + P + '"><span></span>' + cols.map(function (o) { return '<span class="fbd-wh">' + DAYS[o.d.getDay()] + ' <small>' + (o.d.getMonth() + 1) + '/' + o.d.getDate() + '</small></span>'; }).join('');
    for (p = 1; p <= P; p++) h += '<span class="fbd-wp">' + p + '교시</span>' + cols.map(function (o, n) {
      var s = o.a ? o.a[p - 1] || '' : '', me = cell(o.d, p) === cell(st.d, st.p), mv = !!s && !!find(c, o.d, p), on = st.f && cell(st.f.d, st.f.p) === cell(o.d, p), sp = o.v.indexOf(p) >= 0;
      return '<button type="button" class="fbd-wc' + (sp ? ' fbd-here' : '') + (s ? '' : ' fbd-emp') + (me ? ' fmv-me' : '') + (on ? ' fmv-on' : '') + '" data-m="c-' + n + '-' + p + '"' + (s && !mv && !me ? '' : ' disabled') + ' aria-pressed="' + !!on + '" aria-label="' + DAYS[o.d.getDay()] + '요일 ' + p + '교시 ' + esc(me ? '여기로 가져와요' : s || '수업 없음') + (mv ? ', 이미 가져온 수업' : sp ? ', 이 교실' : '') + '">' + (me ? '<b>여기로</b>' : s ? TT.icon(s) + '<b>' + esc(s) + '</b>' : o.a ? '' : '…') + '</button>';
    }).join('');
    var to = { d: st.d, p: st.p }, f = st.f, day = f && KT.ymd(f.d) === KT.ymd(st.d);
    ov.innerHTML = '<div class="fbd-dl fmv-dl"><header><h3>다른 날 수업 가져오기</h3><small>' + name(to) + '로</small><span class="fbd-sp"></span><span class="fbd-wnav"><button type="button" class="fbd-ar" data-m="w-" aria-label="앞 주"' + (st.wk > BACK ? '' : ' disabled') + '>‹</button><b>' + (mon.getMonth() + 1) + '/' + mon.getDate() + ' 주</b><button type="button" class="fbd-ar" data-m="w+" aria-label="뒤 주"' + (st.wk < AHEAD ? '' : ' disabled') + '>›</button></span></header>' + h + '</div>' +
      '<p role="status">' + (!f ? '가져올 수업을 눌러요. 다른 주는 ‹ › 로 찾아요.' : '<b>' + name(f) + ' ' + esc(st.sub) + '</b> 수업을 가져와요. ' + (day ? '같은 날 안에서 자리만 바뀌어요.' : (f.d.getMonth() + 1) + '월 ' + f.d.getDate() + '일은 수업이 ' + (cnt(f.d) - 1) + '시간, ' + (st.d.getMonth() + 1) + '월 ' + st.d.getDate() + '일은 ' + (cnt(st.d) + 1) + '시간이 돼요.') + ' 매주 시간표는 그대로예요.') + (same.length ? ' 같은 반 친구 ' + same.map(esc).join(', ') + '도 함께 옮겨져요.' : '') + '</p>' +
      '<footer><button type="button" class="fbd-pill" data-back data-m="x">닫기</button><button type="button" class="fbd-pill' + (f ? ' fbd-on' : '') + '" data-m="ok"' + (f ? '' : ' disabled') + '>가져오기</button></footer></div>';
    var b = st.last && ov.querySelector('[data-m="' + st.last + '"]:not(:disabled)') || ov.querySelector('[data-m="x"]'); try { b.focus({ preventScroll: true }); } catch (e) {}
  }
  function act(k) {
    var m = /^c-(\d)-(\d+)$/.exec(k); st.last = k;
    if (k === 'x') { close(); return; }
    if (k === 'w-' || k === 'w+') st.wk = Math.max(BACK, Math.min(AHEAD, st.wk + (k === 'w+' ? 1 : -1)));
    else if (m) { st.f = { d: add(monday(st.d), 7 * st.wk + +m[1]), p: +m[2] }; st.sub = TT.subject(st.r, st.no, st.f.p, st.f.d); }
    else if (k === 'ok' && st.f) {
      var s = st, ok = false; close();
      try { ok = move(s.r, s.no, s.f, { d: s.d, p: s.p }); } catch (e) { console.warn('[수업 가져오기]', e); }
      TT.fire(); if (ok && s.done) s.done(); else KT.toast(ok ? '수업을 가져왔어요' : '가져오지 못했어요'); return;
    }
    paint();
  }
  function open(o) {
    if (!TT.cls(o.r, o.no) || !TT.none(o.r, o.no, o.p, o.d)) return false;
    close(); prev = D.activeElement; st = { r: o.r, no: o.no, p: o.p, d: o.d, done: o.done, wk: 0, f: null, sub: '', last: '' };
    ov = D.createElement('div'); ov.className = 'fbd fbd-ov fmv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '다른 날 수업 가져오기');
    ov.addEventListener('click', function (e) { if (e.target === ov) { close(); return; } var b = e.target.closest('[data-m]'); if (b && !b.disabled) { KT.chime(); act(b.getAttribute('data-m')); } });
    key = function (e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } };
    D.addEventListener('keydown', key, true); G.addEventListener('jm-flag-tt', paint);
    (D.getElementById('ui') || D.body).appendChild(ov); KT.hush(); paint(); return true;
  }
  G.JMFlagMove = { open: open, close: close, link: link, undo: undo, move: move };
})(window);
