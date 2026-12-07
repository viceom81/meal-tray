/*
 * class-stats-mock.js — 반별 통계 '가짜 서버'(시험용, ?mockstats 일 때만 불러와요)
 * ------------------------------------------------------------------------------
 * 실제 웹 앱(Stats.gs)과 같은 요청·응답 모양을 이 화면 안에서 흉내 내요. 아무 데도 보내지 않고, 저장도 안 해요(새로고침하면 사라져요).
 * 가상 자료: 초6-1~6, 초5-1·2 여덟 반의 3주치(평일). 반마다 성격이 달라요(많이 쓰는 반 · 늦게 시작한 반 · 오늘 안 켠 반 · 금요일만 짧게 쓰는 반 …).
 * 관리자 비밀번호(가짜): 1234 — 실제 비밀번호가 아니에요. 틀리면 실제 서버처럼 pin 오류, 8번 틀리면 잠금.
 * 주소 옵션: ?mockstats=offline → 서버가 응답하지 않는 상황(「서버 연결 전이에요」 시험) · ?mockstats=empty → 아직 보낸 반이 없는 상황
 */
(function (global) {
  'use strict';
  var MODE = new URLSearchParams(location.search).get('mockstats') || '';
  var PIN = '1234', fails = 0;
  var FEATS = ['detail', 'hours', 'outfit', 'dust', 'meal', 'timetable', 'calendar', 'daily', 'worksheet', 'stats', 'classplate', 'settings', 'credits', 'bar'];
  var CLASSES = [
    // [반, 사용량(1=보통), 시작(며칠 전부터), 오늘 쓰는지, 즐겨 쓰는 기능, 학습 활동 빈도, 쉬는 요일(0=일..6=토)]
    ['초6-1', 1.35, 21, true, { timetable: 3, calendar: 2.4, detail: 1.6, meal: 1.2 }, 1.4, []],
    ['초6-2', 1.0, 21, true, { detail: 2.6, outfit: 2, dust: 1.4, timetable: 1.4 }, 0.8, []],
    ['초6-3', 0.8, 21, true, { calendar: 2.8, daily: 2.2, timetable: 1.4 }, 1.1, [5]],
    ['초6-4', 1.1, 9, true, { worksheet: 2.4, timetable: 1.8, detail: 1.2, meal: 1.4 }, 0.5, []],
    ['초6-5', 0.55, 21, true, { detail: 1.4, hours: 1.2, meal: 1.0 }, 0.3, [3]],
    ['초6-6', 0.9, 21, false, { timetable: 2, calendar: 1.6, outfit: 1.4 }, 0.9, []],
    ['초5-1', 1.15, 21, true, { dust: 2.2, detail: 1.8, outfit: 1.6, calendar: 1.2 }, 0.6, []],
    ['초5-2', 0.7, 14, true, { timetable: 1.8, meal: 1.6, daily: 1.4 }, 0.4, []]
  ];
  var base = null, pushed = {};

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function nowD() { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function generate() {
    var now = nowD(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), rnd = mulberry(20261203), rows = [];
    var nowH = now.getHours(), nowM = now.getMinutes(), lastH = Math.max(9, Math.min(15, nowH));
    for (var back = 21; back >= 0; back--) {
      var d = new Date(today); d.setDate(d.getDate() - back);
      var wd = d.getDay(); if (wd === 0 || wd === 6) continue;
      var key = ymd(d);
      CLASSES.forEach(function (c, ci) {
        if (back > c[2] || c[6].indexOf(wd) >= 0) return;
        if (back === 0 && !c[3]) return;
        if (!c[3] && back < 4) return; // 초6-6: 사흘 전까지만
        if (rnd() < 0.06 && back > 0) return; // 가끔 안 켠 날
        var hrs = [], f = {}, tot = 0, h;
        var endH = back === 0 ? lastH : 15;
        for (h = 0; h < 24; h++) hrs.push(0);
        for (h = 9; h <= endH; h++) {
          var shape = [0.9, 1, 0.8, 0.7, 0.4, 0.9, 0.8, 0.5, 0.3][h - 9] || 0.2; // 9시 1교시 … 점심 12~13시 쉼
          var m = Math.round(Math.min(60, shape * c[1] * (14 + rnd() * 26) * (wd === 5 ? 0.75 : 1)));
          if (back === 0 && h === endH) m = Math.min(m, Math.max(1, nowM)); // 오늘은 지금 시각까지만
          hrs[h] = Math.max(0, m); tot += hrs[h];
        }
        FEATS.forEach(function (fk) {
          var w = c[4][fk] || (fk === 'bar' ? 3 : 0.12); var n = Math.round(w * c[1] * (0.5 + rnd() * 1.1) * (back === 0 ? 0.65 : 1));
          if (n > 0) f[fk] = n;
        });
        var act = Math.round(c[5] * (rnd() * 1.8)), step = act * 3 + Math.round(rnd() * 3);
        var hh = back === 0 ? Math.min(lastH, nowH) : 14, mm = back === 0 ? nowM : Math.floor(rnd() * 50);
        while (hrs.length && !hrs[hrs.length - 1]) hrs.pop();
        rows.push({ d: key, c: c[0], m: tot, h: hrs, f: f, a: act, s: step, dl: rnd() < 0.2 ? 1 : 0, v: 1 + Math.round(rnd() * c[1] * 9 * (back === 0 ? 0.6 : 1)), n: ci === 0 ? 2 : 1, va: ci === 0 ? 1 : (ci % 3 === 1 ? 1 : 0), vw: ci === 0 ? 1 : (ci % 3 === 1 ? 0 : 1), t: iso(d) + ' ' + pad(Math.max(9, hh)) + ':' + pad(mm) });
      });
    }
    return { rows: rows, today: ymd(today), now: iso(now) + ' ' + pad(nowH) + ':' + pad(nowM) };
  }
  function data() { if (!base) base = generate(); if (MODE === 'empty') return { rows: [], today: base.today, now: base.now }; return base; }

  function copyRows(from, to) {
    var d = data(), map = {}, out = [];
    d.rows.forEach(function (r) { map[r.d + '|' + r.c] = JSON.parse(JSON.stringify(r)); });
    Object.keys(pushed).forEach(function (k) { // 이 기기가 보낸 것(시험)을 같은 (날짜·반)에 더해요
      var p = pushed[k], key = p.d + '|' + p.c, r = map[key];
      var pa = p.via && p.via !== 'web' ? 1 : 0, pw = p.via && p.via !== 'app' ? 1 : 0; // 접속 방식(Stats.gs 와 같게: 앱판 끝 -app/-web/-both)
      if (!r) { map[key] = { d: p.d, c: p.c, m: p.m, h: p.h.slice(), f: JSON.parse(JSON.stringify(p.f)), a: p.a, s: p.s, dl: p.dl, v: p.v, n: 1, t: p.t, va: pa, vw: pw }; return; }
      r.m += p.m; r.a += p.a; r.s += p.s; r.dl += p.dl; r.v += p.v; r.n += 1; r.va = (r.va || 0) + pa; r.vw = (r.vw || 0) + pw;
      p.h.forEach(function (x, i) { r.h[i] = (r.h[i] || 0) + x; }); Object.keys(p.f).forEach(function (fk) { r.f[fk] = (r.f[fk] || 0) + p.f[fk]; });
      if (p.t > r.t) r.t = p.t;
    });
    Object.keys(map).forEach(function (k) { var r = map[k]; if ((!from || r.d >= from) && (!to || r.d <= to)) out.push(r); });
    out.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : (a.c < b.c ? -1 : 1); });
    return out;
  }

  function delay(v) { return new Promise(function (ok) { setTimeout(function () { ok(v); }, 120); }); }
  function handle(body) {
    if (MODE === 'offline') return new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, 300); });
    body = body || {};
    if (body.action === 'classStatPush') {
      var okDays = [];
      (body.days || []).forEach(function (o) {
        if (!/^\d{8}$/.test(o.d || '')) return;
        var cls = o.cls || body.cls, m = 0; (o.h || []).forEach(function (x) { m += +x || 0; });
        var vm = /-(app|web|both)$/.exec(String(body.app || ''));
        pushed[o.d + '|' + cls + '|' + body.dev] = { via: vm ? vm[1] : '', d: o.d, c: cls, m: o.min || m, h: o.h || [], f: o.f || {}, a: o.act || 0, s: o.step || 0, dl: o.dl || 0, v: o.v || 0, t: iso(nowD()) + ' ' + pad(nowD().getHours()) + ':' + pad(nowD().getMinutes()) };
        okDays.push(o.d);
      });
      global.JMClassStatsMock.log.push({ action: 'push', days: okDays.length });
      global.JMClassStatsMock.bodies.push(JSON.parse(JSON.stringify(body)));
      return delay({ ok: true, v: 1, saved: okDays.length, skipped: 0, okDays: okDays });
    }
    if (body.action === 'classStatGet') {
      var res = (function () {
        if (fails >= 8) return { ok: false, error: 'locked', message: '비밀번호를 여러 번 틀려서 15분 동안 잠겼어요. 잠시 뒤에 다시 해 주세요.' };
        if (String(body.pin == null ? '' : body.pin) !== PIN) { fails++; return { ok: false, error: 'pin', message: '관리자 비밀번호가 맞지 않아요.' }; }
        fails = 0;
        var d = data();
        return { ok: true, v: 1, today: d.today, now: d.now, from: body.from || '', to: body.to || '', rows: copyRows(body.from, body.to) };
      })();
      global.JMClassStatsMock.log.push({ action: 'get', ok: res.ok, error: res.error || '', hasRows: !!res.rows });
      return delay(res);
    }
    return delay({ ok: false, error: 'action', message: '알 수 없는 요청이에요.' });
  }

  global.JMClassStatsMock = { handle: handle, log: [], bodies: [], PIN: PIN, classes: CLASSES.map(function (c) { return c[0]; }) };
})(window);
