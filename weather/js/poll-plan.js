/*
 * poll-plan.js — 서버(Apps Script) 확인 시각표 · 서울정문학교 상황판 (window.JMPollPlan)
 * ------------------------------------------------------------------------------------------------
 * 왜: 기기마다 원격 제어 60초·메시지함 3분마다 묻던 것을 줄여요(기기 1대 하루 약 2,000번 → 평일 수십~수백 번). docs/maintenance-cost.md
 * 방식(mode 'bell', 기본):
 *   원격 제어(remote)·메시지함(msg)은 ① 상황판을 열 때 ② 화면을 만질 때(누르기·클릭·키) — 바로 한 번 + 그 뒤 10분 동안 3분 간격
 *     ③ 탭이 다시 보일 때 ④ 종 시각(시정표 bell.tables 의 모든 시작·끝 시각, 하루 약 14번, 종 친 뒤 0~60초 사이에 흩어서)
 *     ⑤ 평일 수업 시간대(classStart~classEnd, 기본 07:30~17:00)에는 classMin(기본 10분)마다 — 교실에서 아무도 만지지 않아도 10분 안에 저절로 반영.
 *     시정표가 없으면 종 시각 대신 수업 시간대 30분 간격. 밤·주말·방학은 slowMin(기본 60분, 0 = 열 때·만질 때만).
 *   에이랩(gallery)은 열 때 + 수업일 galleryTimes(기본 아침·점심·하교 3번).
 *   조용한 메시지함(msgq, 주소 하나로 연결한 학교들)도 같은 하루 3번이에요(js/msgbox.js).
 *   방문자 수(visit)·반별 통계(stats)·전광판 소식(notices)·개발자 노트 초안(devnote)은 수업 시간대에는 지금 간격, 밤·주말·방학은 60분.
 *   탭이 숨으면(document.hidden) 멈추고(메시지함만 hiddenKeep 60분 — 작업 표시줄 숫자), 다시 보이면 바로 한 번.
 *   mode 'legacy' = 예전처럼(원격 60초·5분, 메시지함 3분 고정). 실패가 이어질 때 늘리는 기존 동작은 각 폴러가 그대로 가져요(fails 를 넘겨 줘요).
 * 설정: config.js pollPlan(기본값) < 이 기기 localStorage 'jm-weather.pollplan'(관리 화면 「화면 설정 → 서버 확인 간격」에서 바꿈).
 * 쓰는 법(폴러): ms = JMPollPlan.next('remote', 지금간격ms, { fails }) → null 이면 타이머를 잡지 말고 기다려요(onWake 가 깨워요).
 *   JMPollPlan.onWake('remote', function (why) { … })  why = 'open'|'active'|'visible'|'config'. 이 파일이 없으면 폴러는 예전 간격 그대로.
 * 시험: test/pollplan/ · JMPollPlan.status() · JMPollPlan._set({ now, hidden, rand }) (시험 전용)
 */
(function (global) {
  'use strict';
  var LS = 'jm-weather.pollplan';
  var DEF = {
    mode: 'bell', classStart: '07:30', classEnd: '17:00', classMin: 10, noTableMin: 30, bellSpreadSec: 60,
    activeMin: 10, activeSec: 180, slowMin: 60, otherSlowMin: 60,
    galleryTimes: ['08:40', '12:20', '15:10'], hiddenStop: true, hiddenKeep: { msg: 60 }, offDays: []
  };
  var KIND = { remote: 'bell', msg: 'bell', gallery: 'times', msgq: 'times', visit: 'interval', stats: 'interval', notices: 'interval', devnote: 'interval' };
  var LOCAL_KEYS = ['mode', 'classStart', 'classEnd', 'classMin', 'slowMin', 'activeSec'];
  var T = { now: null, hidden: null, rand: null }; // 시험용 바꿔 끼우기
  var S = { lastAct: 0, wakes: {}, cache: null };

  function W() { return global.WEATHER_CONFIG || {}; }
  function mins(s) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; }
  function hhmm(m) { m = ((m % 1440) + 1440) % 1440; var h = Math.floor(m / 60), n = m % 60; return (h < 10 ? '0' : '') + h + ':' + (n < 10 ? '0' : '') + n; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoDay(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function lsGet() { try { var j = JSON.parse(global.localStorage.getItem(LS) || 'null'); return j && typeof j === 'object' ? j : {}; } catch (e) { return {}; } }
  function lsSet(o) { try { if (!o || !Object.keys(o).length) global.localStorage.removeItem(LS); else global.localStorage.setItem(LS, JSON.stringify(o)); } catch (e) {} }

  /* ───── 설정 ───── */
  function clean(o, base) {
    var c = {}, k; for (k in base) c[k] = base[k];
    o = o && typeof o === 'object' ? o : {};
    if (o.mode === 'bell' || o.mode === 'legacy') c.mode = o.mode;
    if (mins(o.classStart) != null) c.classStart = o.classStart;
    if (mins(o.classEnd) != null) c.classEnd = o.classEnd;
    ['classMin', 'noTableMin', 'bellSpreadSec', 'activeMin', 'activeSec', 'slowMin', 'otherSlowMin'].forEach(function (k2) { var v = o[k2]; if (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1440 * 60) c[k2] = v; });
    if (Array.isArray(o.galleryTimes)) c.galleryTimes = o.galleryTimes.filter(function (t) { return mins(t) != null; }).slice(0, 12);
    if (typeof o.hiddenStop === 'boolean') c.hiddenStop = o.hiddenStop;
    if (o.hiddenKeep && typeof o.hiddenKeep === 'object') c.hiddenKeep = o.hiddenKeep;
    if (Array.isArray(o.offDays)) c.offDays = o.offDays;
    if (mins(c.classEnd) <= mins(c.classStart)) { c.classStart = base.classStart; c.classEnd = base.classEnd; }
    if (c.activeSec < 30) c.activeSec = 30;
    if (c.noTableMin < 5) c.noTableMin = 5;
    return c;
  }
  function cfg() { return clean(lsGet(), clean(W().pollPlan, DEF)); }
  function defaults() { return clean(W().pollPlan, DEF); }

  /* ───── 시각·날 ───── */
  function now() {
    if (T.now != null) return new Date(typeof T.now === "function" ? T.now() : T.now);
    try { if (global.JMBoard && JMBoard.now) return JMBoard.now(); } catch (e) {}
    return new Date();
  }
  function hidden() { if (T.hidden != null) return !!T.hidden; try { return !!(global.document && document.hidden); } catch (e) { return false; } }
  function rand() { return T.rand ? T.rand() : Math.random(); }
  function dayAt(d, m) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setMinutes(m); return x; }
  /** 쉬는 날 이름(주말·방학·휴업·공휴일), 수업일이면 '' */
  function offDay(d) {
    var c = cfg(), iso = isoDay(d);
    for (var i = 0; i < (c.offDays || []).length; i++) {
      var r = c.offDays[i], a = Array.isArray(r) ? r[0] : r, b = Array.isArray(r) ? (r[1] || r[0]) : r;
      if (typeof a === 'string' && a <= iso && iso <= b) return (Array.isArray(r) && r[2]) || '방학';
    }
    try { if (global.JMBoard && JMBoard.offDay) { var n = JMBoard.offDay(d); if (n) return n; return ''; } } catch (e) {}
    var wd = d.getDay(); if (wd === 0 || wd === 6) return '주말';
    try { if (global.Bell && Bell.isOffDay) return Bell.isOffDay(d, [], []) || ''; } catch (e) {}
    return '';
  }
  /** 'class'(평일 수업 시간대) · 'night'(평일 밤) · 'off'(주말·방학·휴업일) */
  function timeKind(d) {
    d = d || now();
    if (offDay(d)) return 'off';
    var c = cfg(), m = d.getHours() * 60 + d.getMinutes();
    return m >= mins(c.classStart) && m < mins(c.classEnd) ? 'class' : 'night';
  }
  function course() { try { if (global.Notices && Notices.view) return Notices.view().course; } catch (e) {} return (W().notices && W().notices.course) || '초등'; }
  /** 그날 종 시각(분) — 시정표의 모든 시작·끝, 없으면 수업 시간대 30분 간격 */
  function bellMins() {
    var out = {}, c = cfg();
    try {
      if (global.Bell && Bell.table) Bell.table(course()).forEach(function (r) { out[r.from] = 1; out[r.to] = 1; });
    } catch (e) {}
    var a = Object.keys(out).map(Number).sort(function (x, y) { return x - y; });
    if (!a.length) for (var m = mins(c.classStart); m < mins(c.classEnd); m += c.noTableMin) a.push(m);
    return a;
  }
  /** from 다음에 오는 첫 시각(수업일만, 7일 안). list: 분 배열 */
  function nextAt(list, from) {
    if (!list.length) return null;
    for (var i = 0; i < 8; i++) {
      var day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
      if (offDay(day)) continue;
      for (var j = 0; j < list.length; j++) { var at = dayAt(day, list[j]); if (at.getTime() > from.getTime()) return at; }
    }
    return null;
  }
  function nextBell(from) { return nextAt(bellMins(), from || now()); }
  /** 다음 classStart·classEnd (시간대가 바뀌는 때) */
  function nextBoundary(from) {
    var c = cfg(), a = [mins(c.classStart), mins(c.classEnd)];
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) { var at = dayAt(new Date(from.getFullYear(), from.getMonth(), from.getDate() + i), a[j]); if (at.getTime() > from.getTime()) return at; }
    return null;
  }
  function active(ms) { var c = cfg(), dt = ms - S.lastAct; return S.lastAct > 0 && dt >= 0 && dt < c.activeMin * 60000; }

  /* ───── 다음 확인까지(ms), null = 타이머 없이 기다리기 ───── */
  function next(name, ownMs, o) {
    var c = cfg(), kind = KIND[name];
    ownMs = +ownMs || 60000; o = o || {};
    if (c.mode === 'legacy' || !kind) return ownMs;
    var d = now(), ms = d.getTime(), tk = timeKind(d), act = active(ms), r;
    if (hidden() && c.hiddenStop) { var k = (c.hiddenKeep || {})[name]; return k ? Math.max(ownMs, k * 60000) : null; }
    if (kind === 'interval') {
      if (tk === 'class' || act) return ownMs;
      r = Math.max(ownMs, (c.otherSlowMin || 60) * 60000);
      var nbd = nextBoundary(d); if (nbd && tk === 'night') r = Math.min(r, Math.max(ownMs, nbd.getTime() - ms + 1000));
      return r;
    }
    if (kind === 'times') { var g = nextAt(c.galleryTimes.map(mins), d); return g ? g.getTime() - ms + Math.floor(rand() * c.bellSpreadSec * 1000) : null; }
    var cands = [];
    if (act) cands.push(c.activeSec * 1000);
    var nb = nextBell(d);
    if (nb) cands.push(nb.getTime() - ms + Math.floor(rand() * c.bellSpreadSec * 1000));
    if (tk === 'class' && c.classMin > 0) cands.push(c.classMin * 60000); // 수업 시간대: 종 시각 + 10분마다(아무도 안 만져도 늦어도 10분 안에 반영)
    if (tk !== 'class' && c.slowMin > 0) cands.push(c.slowMin * 60000);
    var bd = nextBoundary(d); if (bd && (tk === 'class' || c.slowMin > 0)) cands.push(bd.getTime() - ms + 1000); // 17:00 이 되면 밤 간격으로 다시 계산
    if (!cands.length) return null;
    r = Math.min.apply(null, cands);
    if (o.fails) r = Math.max(r, 60000 * Math.min(4, 1 + o.fails)); // 실패가 이어지면 늘리기(기존 동작)
    return Math.max(1000, r);
  }

  /* ───── 깨우기(열 때·만질 때·다시 보일 때·설정 바뀔 때) ───── */
  function onWake(name, fn) { if (typeof fn === 'function') (S.wakes[name] = S.wakes[name] || []).push(fn); }
  function wake(why) {
    Object.keys(S.wakes).forEach(function (n) { S.wakes[n].forEach(function (f) { try { f(why); } catch (e) {} }); });
    try { global.dispatchEvent(new CustomEvent('jm-pollplan', { detail: { why: why } })); } catch (e) {}
  }
  function touch() {
    var ms = now().getTime(), was = active(ms);
    S.lastAct = ms;
    if (!was && cfg().mode !== 'legacy') wake('active'); // 10분 넘게 조용하다가 처음 만지면 바로 한 번
  }
  function bind() {
    try {
      ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) { global.document.addEventListener(t, touch, { capture: true, passive: true }); });
      var wasHidden = hidden();
      global.document.addEventListener('visibilitychange', function () { var h = hidden(); if (wasHidden && !h) wake('visible'); wasHidden = h; });
    } catch (e) {}
  }

  /* ───── 상태·글 ───── */
  var KN = { class: '수업 시간', night: '평일 밤', off: '주말·방학' };
  function fmtMs(ms) { if (ms == null) return '열 때·만질 때만'; var m = Math.round(ms / 60000); return m < 1 ? Math.round(ms / 1000) + '초' : m < 60 ? m + '분' : (m % 60 ? Math.floor(m / 60) + '시간 ' + (m % 60) + '분' : (m / 60) + '시간'); }
  function clock(d) { return d.getHours() + '시' + (d.getMinutes() ? ' ' + d.getMinutes() + '분' : ''); }
  function status() {
    var c = cfg(), d = now(), tk = timeKind(d), off = offDay(d), saveT = T.hidden, saveR = T.rand;
    T.hidden = false; T.rand = function () { return 0; }; // 보이는 상태·흩어짐 없이 계산(표시용)
    var rm = next('remote', 60000), gm = next('gallery', 15 * 60000);
    T.hidden = saveT; T.rand = saveR;
    var nb = nextBell(d), times = bellMins().map(hhmm);
    return { mode: c.mode, kind: tk, label: off && off !== '주말' ? off : KN[tk], off: off, active: active(d.getTime()), remoteMs: rm, galleryMs: gm,
      nextBell: nb ? nb.getTime() : 0, bellTimes: times, cfg: c };
  }
  function describe() {
    var s = status(), c = s.cfg;
    if (c.mode === 'legacy') return '예전처럼 — 원격 제어 1분(수업 밖 5분)·메시지함 3분마다 확인해요';
    var head = '지금은 ' + s.label + (s.active ? '(화면 사용 중)' : '') + ' — ';
    if (s.active) return head + '원격·메시지 ' + fmtMs(c.activeSec * 1000) + '마다';
    if (s.kind === 'class') return head + '원격·메시지 ' + (c.classMin > 0 ? fmtMs(c.classMin * 60000) + '마다 + ' : '') + '종 시각(하루 ' + s.bellTimes.length + '번)' + (s.remoteMs != null ? ' (다음 확인 ' + fmtMs(s.remoteMs) + ' 뒤)' : '');
    return head + '원격 ' + (c.slowMin > 0 ? fmtMs(c.slowMin * 60000) + '마다' : '열 때·만질 때만') + (s.remoteMs != null ? ' (다음 확인 ' + fmtMs(s.remoteMs) + ' 뒤)' : '');
  }
  /** 폰 관리자 앱: 보낸 뒤 안내 한 줄(교실 쪽 조작을 요구하지 않아요) */
  function sendHint() {
    var c = cfg();
    if (c.mode === 'legacy') return '교실 화면에 수업 시간 1분, 그 밖 5분 안에 저절로 반영돼요.';
    var a = c.classMin > 0 ? fmtMs(c.classMin * 60000) + ' 안에' : '다음 종 시각에', b = c.slowMin > 0 ? fmtMs(c.slowMin * 60000) + ' 안' : '다음 수업일 아침';
    return '교실 화면에 ' + a + ' 저절로 반영돼요(밤·주말은 ' + b + ').';
  }

  /* ───── 이 기기 설정 바꾸기(관리 화면) ───── */
  function setLocal(o) {
    var cur = lsGet(), k;
    for (k in o) if (LOCAL_KEYS.indexOf(k) >= 0) { if (o[k] === null || o[k] === undefined) delete cur[k]; else cur[k] = o[k]; }
    lsSet(cur); wake('config');
  }

  /* ───── 관리 화면(admin.js 「화면 설정」 탭) 작은 구역 — 관리 화면 비밀번호를 지난 뒤에만 보여요 ───── */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
  function opt(list, sel) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(sel) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function adminUi(el) {
    if (!el) return;
    var c = cfg(), d = defaults(), s = status();
    el.innerHTML = '<div class="adm-actions"><b>서버 확인 간격</b><span class="adm-msg" id="ppNow" role="status">' + esc(describe()) + '</span></div>' +
      '<p class="adm-note small" id="ppTimes">' + (c.mode === 'legacy' ? '예전 방식이라 종 시각과 상관없이 확인해요.' : '수업 시간대에는 정한 간격마다 + 종 시각(시정표: ' + esc(s.bellTimes.join(' · ')) + ')에 확인해요. 화면을 열거나 만질 때도 바로 확인해요.') + '</p>' +
      '<label class="adm-f"><span>확인 방식</span><select id="ppMode">' + opt([['bell', '시각표: 수업 시간 간격 + 종 시각 + 만질 때(권장)'], ['legacy', '예전처럼(원격 60초·메시지 3분 고정)']], c.mode) + '</select></label>' +
      '<label class="adm-f"><span>평일 수업 시간대 시작</span><input id="ppStart" type="time" value="' + esc(c.classStart) + '"></label>' +
      '<label class="adm-f"><span>평일 수업 시간대 끝</span><input id="ppEnd" type="time" value="' + esc(c.classEnd) + '"></label>' +
      '<label class="adm-f"><span>수업 시간대 자동 확인</span><select id="ppClass">' + opt([[5, '5분마다'], [10, '10분마다'], [15, '15분마다'], [30, '30분마다'], [0, '종 시각에만']], c.classMin) + '</select></label>' +
      '<label class="adm-f"><span>밤·주말·방학 간격</span><select id="ppSlow">' + opt([[30, '30분'], [60, '60분'], [120, '2시간'], [0, '확인 안 함(열 때·만질 때만)']], c.slowMin) + '</select></label>' +
      '<label class="adm-f"><span>화면을 만진 뒤 10분 동안</span><select id="ppAct">' + opt([[60, '1분마다'], [180, '3분마다'], [300, '5분마다']], c.activeSec) + '</select></label>' +
      '<div class="adm-actions"><button type="button" id="ppSave" class="adm-btn main">간격 저장</button><button type="button" id="ppReset" class="adm-btn ghost">기본값으로</button><span id="ppMsg" class="adm-msg" role="status"></span></div>' +
      '<p class="adm-note small">이 기기에만 저장돼요. 모든 기기의 기본값은 config.js 의 pollPlan(지금 기본: 수업 ' + esc(d.classStart + '~' + d.classEnd) + ' ' + esc(d.classMin ? d.classMin + '분' : '종 시각만') + ', 밤·주말 ' + esc(d.slowMin ? d.slowMin + '분' : '확인 안 함') + ')이에요.</p>';
    var q = function (id) { return el.querySelector('#' + id); };
    q('ppSave').onclick = function () {
      var st = q('ppStart').value, en = q('ppEnd').value;
      if (mins(st) == null || mins(en) == null || mins(en) <= mins(st)) { q('ppMsg').textContent = '시작이 끝보다 빨라야 해요.'; q('ppMsg').className = 'adm-msg bad'; return; }
      setLocal({ mode: q('ppMode').value, classStart: st, classEnd: en, classMin: +q('ppClass').value, slowMin: +q('ppSlow').value, activeSec: +q('ppAct').value });
      adminUi(el); q('ppMsg').textContent = '저장했어요.'; q('ppMsg').className = 'adm-msg ok';
    };
    q('ppReset').onclick = function () { lsSet({}); wake('config'); adminUi(el); q('ppMsg').textContent = '기본값으로 되돌렸어요.'; q('ppMsg').className = 'adm-msg ok'; };
  }

  bind();
  global.JMPollPlan = {
    adminUi: adminUi,
    next: next, onWake: onWake, wake: wake, touch: touch,
    timeKind: timeKind, offDay: offDay, nextBell: nextBell, bellTimes: function () { return bellMins().map(hhmm); },
    status: status, describe: describe, sendHint: sendHint, fmt: fmtMs,
    cfg: cfg, defaults: defaults, local: lsGet, setLocal: setLocal, reset: function () { lsSet({}); wake('config'); },
    _set: function (o) { o = o || {}; if ('now' in o) T.now = o.now; if ('hidden' in o) T.hidden = o.hidden; if ('rand' in o) T.rand = o.rand; if ('lastAct' in o) S.lastAct = o.lastAct; },
    _kinds: KIND
  };
})(typeof window !== 'undefined' ? window : globalThis);
