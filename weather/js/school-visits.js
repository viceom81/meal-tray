/*
 * school-visits.js — 학교별 방문 횟수 보내기(정문이 아닌 학교만) · 지구별 LAB 「방문 횟수」 화면이 읽어요
 * ------------------------------------------------------------------------------------------------
 * 불러오는 곳: js/class-stats-sync.js 가 「반별 통계 서버 주소가 없는 학교」에서만 불러요. 정문은 주소가 있어서 이 파일을 받지도 않아요.
 * 세는 규칙(2026-12-29 주인이 정함): 상황판을 열 때마다 +1. 하루에 여러 번, 30분 안에 다시 열어도 그만큼 올라가요.
 *   같은 탭에서 새로고침한 것(자동 새 판 포함)은 세지 않아요. 켜 둔 채 날이 바뀌면 그날 1번으로 세요.
 *   특수학급은 학교 단위로만 세요(반·교실 이름을 보내지 않아요). 특수학교는 깃발에 정한 반(초6-1)까지 세요.
 * 보내는 것(숫자뿐): 시간대별 연 횟수 · 켜 둔 분 · 정해진 기능 이름별 연 횟수 · 학습 활동 수 · 기기 표시(무작위 글자). 학생 이름·별칭·글은 보내지 않아요.
 * 어떻게: 그날 합계를 통째로 보내고 서버가 같은 날·같은 기기를 덮어써요(두 번 더해지지 않아요). 못 보낸 날은 이 기기에 남아 다음에 다시 보내요.
 *   보내기(POST)가 막힌 기기는 읽기 길(JSONP)로 한 번 더 보내요. 서버가 아직 이 기능을 모르면 하루 쉬었다가 다시 물어봐요.
 * 언제: 열고 20초 뒤 · 숨거나 닫을 때 · 켜 둔 동안 1시간마다. 서버는 메시지함 서버(suggestBox.msgApiUrl)예요.
 * 안 세는 경우: 연습용 학교 · 통합 관리에서 열어 본 화면 · 둘러보기 · 점검용 주소 · 자동 점검 도구 · 기능 「schoolVisits」를 끈 학교.
 * 시험: node --test weather/test/visits/school-visits.test.mjs
 */
(function (root) {
  'use strict';
  var KEY = 'jm-weather.svisit.v1', TAB = 'jm-weather.svisit.day', KEEP = 14, HOUR = 3600000, GAP = 3 * 60000;
  var FEAT = { 'popup:detail': 'detail', 'popup:hours': 'hours', 'popup:timetable': 'timetable', 'popup:dust': 'dust', 'popup:outfit': 'outfit', 'popup:calendar': 'calendar', 'btn:btn_meal': 'meal', 'popup:tray': 'meal', 'btn:btn_worksheet': 'worksheet', 'btn:btn_daily': 'daily' };
  var SKIP = ['date', 'time', 'envmock', 'state', 'phase', 'env', 'admin', 'day', 'mockstats'];

  /* ───── 순수 함수(시험에서 그대로 불러요) ───── */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  /** 한국 날짜와 시각 → { d:'20261229', h:9 } */
  function kst(t) { var x = new Date(t + 9 * HOUR); return { d: x.getUTCFullYear() + pad(x.getUTCMonth() + 1) + pad(x.getUTCDate()), h: x.getUTCHours() }; }
  function hours() { var a = []; while (a.length < 24) a.push(0); return a; }
  /** 연 것 한 번 적기. tabDay = 이 탭에서 이미 센 날 → 오늘 이미 셌으면 그대로 */
  function hit(st, now, tabDay) {
    var k = kst(now); if (tabDay === k.d) return false;
    st.days = st.days || {}; var o = st.days[k.d] || (st.days[k.d] = { h: hours() });
    o.h[k.h]++; var cut = kst(now - KEEP * 24 * HOUR).d;
    Object.keys(st.days).forEach(function (d) { if (d < cut) { delete st.days[d]; if (st.sent) delete st.sent[d]; } });
    return true;
  }
  /** 하루 합계: 연 횟수 + 사용 기록(usage = UsageLog 의 그날 칸)의 숫자만 */
  function day(d, o, usage, cls) {
    var u = usage || {}, c = u.c || {}, f = {}, a = 0, sec = 0;
    (u.s || []).forEach(function (x) { sec += +x || 0; });
    Object.keys(c).forEach(function (k) { var n = +c[k] || 0; if (n <= 0) return; if (FEAT[k]) f[FEAT[k]] = (f[FEAT[k]] || 0) + n; if (/^([a-z]+_)?activity(:|$)/.test(k) && /(:|_)done$/.test(k)) a += n; });
    var r = { d: d, h: o.h.slice(), m: Math.round(sec / 60), f: f, a: a }; if (cls) r.c = cls; return r;
  }
  function pending(st, list) { var s = st.sent || {}; return list.filter(function (x) { return s[x.d] !== JSON.stringify(x); }); }
  /** 서버 답 → ok(받은 날) · rest(하루 쉼: 서버가 아직 모름·목록에 없는 학교) · retry */
  function verdict(j) {
    if (j && j.ok === true && Array.isArray(j.okDays)) return j.skip ? 'rest' : j.okDays.length ? 'ok' : 'retry';
    return j && (j.error === 'action' || j.ok === true) ? 'rest' : 'retry';
  }
  /** 이 화면에서 셀지: 까닭이 있으면 그 이름, 세면 '' */
  function skipWhy(e) {
    if (!e.id || e.isDefault) return 'jeongmun';
    if (e.practice || !e.school || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(e.url || '')) return 'noserver';
    if (e.off) return 'off';
    if (e.tour || e.quiet || e.webdriver || SKIP.some(function (k) { return e.query.has(k); }) || e.query.get('stats') === 'demo') return 'test';
    return '';
  }
  var api = { kst: kst, hit: hit, day: day, pending: pending, verdict: verdict, skipWhy: skipWhy, FEAT: FEAT };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.JMSchoolVisits = api;

  /* ───── 화면 ───── */
  var SC = root.JMSchool, CFG = (root.WEATHER_CONFIG || {}).suggestBox || {};
  if (!SC || SC.invalid) return;
  var env = { id: SC.id, isDefault: SC.isDefault, practice: !!SC.get('practice', false), school: String(SC.get('msgboxSchool', '') || ''), url: String(CFG.msgApiUrl || '').trim(), off: !SC.has('schoolVisits'),
    tour: !!(root.JMTour && root.JMTour.on), quiet: !!SC.get('noVisit', false), webdriver: !!navigator.webdriver, query: new URLSearchParams(location.search) };
  api.why = skipWhy(env); if (api.why) return;
  var special = SC.get('level', '') === 'sps', busy = false, tried = 0;

  function get(S, k) { try { return S.getItem(k); } catch (e) { return null; } }
  function put(S, k, v) { try { S.setItem(k, v); } catch (e) {} }
  function load() { try { return JSON.parse(get(localStorage, KEY)) || {}; } catch (e) { return {}; } }
  function save(st) { put(localStorage, KEY, JSON.stringify(st)); }
  function dev(st) { if (!/^[a-z0-9]{20}$/.test(st.dev || '')) { var s = ''; while (s.length < 20) s += Math.random().toString(36).slice(2); st.dev = s.slice(0, 20); } return st.dev; }
  function count() { var st = load(), now = Date.now(); if (hit(st, now, get(sessionStorage, TAB))) { dev(st); save(st); put(sessionStorage, TAB, kst(now).d); } }
  function list(st) {
    var u = {}, cls = ''; try { u = root.UsageLog.data().days || {}; } catch (e) {}
    if (special) { try { var l = root.UsageLog.classLabel(); cls = (root.JMClassUser ? root.JMClassUser.serverCls(l) : l) || ''; } catch (e) {} if (!/^(초|중|고|전공)\d-\d{1,2}$/.test(cls)) cls = ''; }
    return Object.keys(st.days || {}).sort().map(function (d) { return day(d, st.days[d], u[d], cls); });
  }
  function post(body) { return root.fetch(env.url, { method: 'POST', keepalive: true, redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }); }
  /** POST 가 막힌 기기: 주소 읽기 길로. 주소가 길어지지 않게 최근 이틀만 보내요 */
  function jsonp(body) {
    return new Promise(function (ok, no) {
      var n = '__jmSv' + Date.now(), s = document.createElement('script'), t = setTimeout(function () { end(no, new Error('timeout')); }, 15000);
      function end(f, v) { clearTimeout(t); root[n] = function () {}; s.remove(); f(v); }
      root[n] = function (j) { end(ok, j); }; s.onerror = function () { end(no, new Error('jsonp')); };
      s.src = env.url + '?action=msgVisitPush&callback=' + n + '&q=' + encodeURIComponent(JSON.stringify({ school: body.school, dev: body.dev, days: body.days.slice(-2) }));
      document.head.appendChild(s);
    });
  }
  function push(closing) {
    var st = load(), now = Date.now(), days = pending(st, list(st)).slice(-KEEP);
    if (!days.length || (st.rest || 0) > now || (busy && !closing) || (closing && now - tried < GAP && tried)) return Promise.resolve();
    var body = { action: 'msgVisitPush', school: env.school, dev: dev(st), days: days }; tried = now;
    if (closing) { // 닫히는 중: 답은 못 받으니 다음에 열 때 한 번 더 확인해요(서버가 덮어써서 안전해요)
      try { if (navigator.sendBeacon && navigator.sendBeacon(env.url, new Blob([JSON.stringify(body)], { type: 'text/plain;charset=utf-8' }))) return Promise.resolve(); } catch (e) {}
    }
    busy = true;
    return post(body).catch(function () { return jsonp(body); }).then(function (j) {
      var s2 = load(), v = verdict(j); s2.sent = s2.sent || {};
      if (v === 'ok') days.forEach(function (x) { if (j.okDays.indexOf(x.d) >= 0) s2.sent[x.d] = JSON.stringify(x); });
      if (v === 'rest') s2.rest = now + 24 * HOUR; else delete s2.rest;
      save(s2);
    }, function () {}).then(function () { busy = false; });
  }
  api.push = push; api.list = function () { return list(load()); };
  count();
  setTimeout(push, 20000);
  setInterval(function () { if (document.visibilityState === 'visible') { count(); push(); } }, HOUR);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') push(true); else count(); });
  root.addEventListener('pagehide', function () { push(true); });
})(typeof self !== 'undefined' ? self : this);
