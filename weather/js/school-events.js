/*
 * school-events.js — 학교 일정 '한 곳' 모으기 + 숨김 목록(이 기기에만)  · window.JMSchoolEvents
 * ------------------------------------------------------------------------
 * 달력 큰 창(calendar-board.js)·전광판 소식(app.js buildLed)·관리 화면 「달력 숨김」 탭(calendar-hide-admin.js)이 같이 써요.
 *
 * 1) 학교 일정 출처(서로 어긋나지 않게 한 곳)
 *    - 나이스 학사일정(JMCalData.month — 달마다 이 기기에 보관, 못 받으면 마지막 성공 값)
 *    - 저장소에 적은 학생용 행사(config.js notices.staticItems) · 학교 전체 기념일(config.js calendarDays)
 *    - 선생님 안내 시트(웹 앱 주소가 있을 때, 30분 보관·실패하면 마지막으로 받은 것)
 *    → schoolItems(now) 가 위 가운데 '나이스 밖' 것을 모아 줘요. 전광판은 같은 staticItems 와 시트 안내를 써요.
 *    ※ 예전엔 달력이 저장소 행사(staticItems)를 못 읽어서 12월 학교 행사가 안 보였어요(ctx.notices 오타) → 여기서 고침.
 * 2) 숨김(선생님만: 관리 화면 비밀번호 게이트 뒤에서만 바꿔요)
 *    - 숨긴 목록은 이 기기 localStorage + IndexedDB 두 곳에 적어요. 서버·공개 저장소에는 아무것도 보내지 않아요.
 *      앱을 껐다 켜도, 새 판으로 업데이트돼도 남아요(저장 공간 영구 보관도 요청). 내보내기·가져오기(.json) 백업.
 *    - 항목 모양: { t:'ev', n:'행사 이름', d:'YYYYMMDD'(시작일) }  또는  { t:'day', d:'YYYYMMDD' }(그날 학교 일정 전부)
 *    - 적용 범위(설정): cal 달력 칸 · panel 오른쪽 목록 · led 전광판 — 기본은 모두.
 *    - 우리 반 일정(생일 등)은 숨김 대상이 아니에요(각 반 기기에 따로 저장돼 있어요).
 *    - 숨김이 바뀌면 document 에 'jm-calhide-change' 이벤트를 보내요(전광판·달력이 다시 그려요).
 * 3) 시험: 주소에 ?mock 를 붙이면 나이스를 부르지 않고 시험용 학사일정을 써요(mockInfo).
 */
(function (g) {
  'use strict';
  var LS = 'jm-weather.calhide.v1', IDB = 'jm-weather-calhide', LS_SCH = 'jm-weather.calboard.school.v1', SS_ADM = 'jm-weather.adm.until';
  var MAX = 500;
  var st = { v: 1, at: 0, items: [], scope: { cal: true, panel: true, led: true } };
  var ready = null, persisted = null;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function pd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function key(s) { return String(s || '').replace(/[\s·.,!?~()\[\]'"-]/g, ''); }
  function isMock() { try { return /[?&]mock(=|&|$)/.test(location.search); } catch (e) { return false; } }
  function cfg() { return g.WEATHER_CONFIG || {}; }

  /* ───────── 숨김 저장소 ───────── */
  function clean(s) {
    var o = { v: 1, at: 0, items: [], scope: { cal: true, panel: true, led: true } };
    if (!s || typeof s !== 'object') return o;
    o.at = +s.at || 0;
    if (s.scope && typeof s.scope === 'object') ['cal', 'panel', 'led'].forEach(function (k) { if (s.scope[k] === false) o.scope[k] = false; });
    var seen = {};
    (Array.isArray(s.items) ? s.items : []).forEach(function (x) {
      if (!x || !/^\d{8}$/.test(x.d || '') || o.items.length >= MAX) return;
      var t = x.t === 'day' ? 'day' : 'ev', n = t === 'ev' ? String(x.n || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 80) : '';
      if (t === 'ev' && !n) return;
      var k = t + '|' + x.d + '|' + key(n); if (seen[k]) return; seen[k] = 1;
      o.items.push({ t: t, d: x.d, n: n });
    });
    return o;
  }
  function lsRead() { try { var j = JSON.parse(localStorage.getItem(LS) || 'null'); return j ? clean(j) : null; } catch (e) { return null; } }
  function lsWrite() { try { localStorage.setItem(LS, JSON.stringify(st)); return true; } catch (e) { return false; } }
  function idbOp(put) {
    return new Promise(function (res) {
      try {
        if (!g.indexedDB) { res(null); return; }
        var r = indexedDB.open(IDB, 1);
        r.onupgradeneeded = function () { try { r.result.createObjectStore('kv'); } catch (e) {} };
        r.onerror = function () { res(null); };
        r.onsuccess = function () {
          var db = r.result;
          try {
            var tx = db.transaction('kv', put ? 'readwrite' : 'readonly'), os = tx.objectStore('kv');
            if (put) { os.put(put, 'store'); tx.oncomplete = function () { db.close(); res(true); }; tx.onerror = tx.onabort = function () { db.close(); res(null); }; }
            else { var q = os.get('store'); q.onsuccess = function () { db.close(); res(q.result || null); }; q.onerror = function () { db.close(); res(null); }; }
          } catch (e) { try { db.close(); } catch (x) {} res(null); }
        };
      } catch (e) { res(null); }
    });
  }
  function fire() { try { document.dispatchEvent(new CustomEvent('jm-calhide-change')); } catch (e) {} }
  // 처음 읽기: 동기로 localStorage(전광판이 바로 쓸 수 있게) → 비동기로 IndexedDB 와 비교해 더 나중에 저장한 쪽
  var a0 = lsRead(); if (a0) st = a0;
  function init() {
    if (ready) return ready;
    ready = idbOp(null).then(function (b) {
      b = b ? clean(b) : null;
      if (b && b.at > st.at) { st = b; lsWrite(); fire(); }
      else if (!b && (st.items.length || st.at)) idbOp(st); // localStorage 에만 있으면 IndexedDB 에도 적어 둬요
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(function (ok) { persisted = ok; }, function () {}); } catch (e) {}
      return st;
    }).catch(function () { return st; });
    return ready;
  }
  function save() { st.at = Date.now(); var a = lsWrite(); return idbOp(st).then(function (b) { fire(); return !!(a || b); }); }

  /* ───────── 숨김 판정 ───────── */
  function nameEq(a, b) {
    var x = key(a), y = key(b); if (!x || !y) return false;
    return x === y || (x.length >= 4 && y.length >= 4 && (x.indexOf(y) >= 0 || y.indexOf(x) >= 0));
  }
  // 이름·시작일·끝일 → 숨긴 항목이면 그 항목, 아니면 null. day: 달력 칸 하나(이 날짜에서 보일지)
  function match(name, start, end, day) {
    var it = st.items, i, x;
    for (i = 0; i < it.length; i++) {
      x = it[i];
      if (x.t === 'ev') { if (nameEq(x.n, name) && x.d >= start && x.d <= (end || start) && (!day || (day >= start && day <= (end || start)))) return x; }
      else if (day ? x.d === day : (x.d >= start && x.d <= (end || start))) return x;
    }
    return null;
  }
  function on(where) { return st.scope[where] !== false; }
  function hiddenCount() { return st.items.length; }
  // 학교 일정(우리 반 것이 아닌 것)만 대상
  function isHidden(it, where, day) { if (!it || it.src === 'class' || it.src === 'class0') return false; if (where && !on(where)) return false; return !!match(it.name, it.start, it.end, day); }
  function filterMap(map, where) { // { 'YYYYMMDD': [item] } → 숨김 뺀 새 map
    if (!st.items.length || !on(where)) return map;
    var out = {}; Object.keys(map).forEach(function (d) { out[d] = map[d].filter(function (it) { return !isHidden(it, where, d); }); });
    return out;
  }
  function filterNews(events) { // News.events [{ymd,name,kind}]
    if (!st.items.length || !on('led')) return events;
    return (events || []).filter(function (e) { return !match(e.name, e.ymd, e.ymd, ''); });
  }
  function filterNotices(items) { // Notices.load().items [{start,end,title,text}]
    if (!st.items.length || !on('led')) return items;
    return (items || []).filter(function (it) { return !match(it.title || it.text, it.start, it.end || it.start, ''); });
  }

  /* ───────── 숨기기·복원(관리자만 부르게 UI 가 막아요) ───────── */
  function adminOpen() { try { return (+sessionStorage.getItem(SS_ADM) || 0) > Date.now(); } catch (e) { return false; } } // 관리 화면 비밀번호를 넣은 뒤 열림 표시가 살아 있는 동안
  function hideEvent(name, start) { return add({ t: 'ev', n: name, d: start }); }
  function hideDay(d) { return add({ t: 'day', d: d }); }
  function add(x) { var c = clean({ items: [x] }).items[0]; if (!c) return Promise.resolve(false); if (!st.items.some(function (y) { return y.t === c.t && y.d === c.d && key(y.n) === key(c.n); })) st.items.push(c); return save(); }
  function restore(x) { st.items = st.items.filter(function (y) { return !(y.t === x.t && y.d === x.d && key(y.n) === key(x.n)); }); return save(); }
  function restoreAll() { st.items = []; return save(); }
  function setScope(k, v) { if (k in st.scope) { st.scope[k] = !!v; return save(); } return Promise.resolve(false); }
  function list() { return st.items.slice().sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }); }
  function scope() { return Object.assign({}, st.scope); }

  function exportJson() { return JSON.stringify({ app: 'jm-calhide', v: 1, at: new Date().toISOString(), scope: st.scope, items: st.items }, null, 1); }
  function importJson(text) { // → { ok, added } 합쳐서 넣어요(있던 숨김은 그대로)
    var j; try { j = JSON.parse(text); } catch (e) { return Promise.resolve({ ok: false }); }
    if (!j || j.app !== 'jm-calhide' || !Array.isArray(j.items)) return Promise.resolve({ ok: false });
    var c = clean({ items: j.items, scope: j.scope }), added = 0;
    c.items.forEach(function (x) { if (!st.items.some(function (y) { return y.t === x.t && y.d === x.d && key(y.n) === key(x.n); }) && st.items.length < MAX) { st.items.push(x); added++; } });
    if (j.scope) st.scope = c.scope;
    return save().then(function (ok) { return { ok: ok, added: added }; });
  }

  /* ───────── 학교 일정(나이스 밖) 모으기: 저장소 행사 · 학교 기념일 · 선생님 안내 시트 ───────── */
  function classifyName(n) { return g.JMCalData ? JMCalData.classify(n, '') : 'event'; }
  var schCache = null;
  function staticItems(now) {
    var C = cfg(), out = [], y = now.getFullYear(), N = (C.notices && C.notices.staticItems) || [];
    N.forEach(function (e) { if (e && e.start && e.title) out.push({ start: e.start, end: e.end || e.start, name: e.title, type: classifyName(e.title), src: 'school' }); });
    (C.calendarDays || []).forEach(function (e) { // { date:'YYYYMMDD' 또는 'MMDD'(해마다), title, type }
      if (!e || !e.title) return;
      [y - 1, y, y + 1].forEach(function (yy) {
        var d = /^\d{8}$/.test(e.date) ? e.date : (/^\d{4}$/.test(e.date) ? yy + e.date : '');
        if (d && (!/^\d{8}$/.test(e.date) || yy === y)) out.push({ start: d, end: e.end || d, name: e.title, type: TYPES_OK(e.type) ? e.type : 'anniv', src: 'school' });
      });
    });
    return out;
  }
  function TYPES_OK(t) { return ['holiday', 'closure', 'vacation', 'ceremony', 'festival', 'christmas', 'fieldtrip', 'show', 'sports', 'birthday', 'event', 'anniv', 'exam', 'etc'].indexOf(t) >= 0; }
  // → Promise<[{start,end,name,type,src}]>  — 못 받아도 저장소 행사는 늘 있어요. 실패하면 마지막으로 받은 시트 안내를 써요.
  function schoolItems(now, opt) {
    var out = staticItems(now), N = g.Notices;
    if (isMock() || !N || !N.apiUrl || !N.apiUrl()) return Promise.resolve(out);
    var v = N.view(), k = N.apiUrl() + '|' + v.mode + '|' + v.course, force = opt && opt.force;
    function conv(items) {
      (items || []).forEach(function (it) {
        if (!it || !/^\d{8}$/.test(it.start || '')) return;
        var end = /^\d{8}$/.test(it.end || '') ? it.end : it.start, nm = it.title || it.text;
        if (nm) out.push({ start: it.start, end: end, name: String(nm), type: classifyName(nm), src: 'school' });
        if (v.mode === 'teacher' && it.teacherText) out.push({ start: it.start, end: end, name: String(it.teacherText), type: 'event', src: 'teacher' });
      });
      return out;
    }
    if (!force && schCache && schCache.k === k && Date.now() - schCache.at < 30 * 60000) return Promise.resolve(conv(schCache.items));
    var c = null; try { c = JSON.parse(localStorage.getItem(LS_SCH) || 'null'); } catch (e) {}
    if (!force && c && c.k === k && Date.now() - c.at < 30 * 60000) { schCache = c; return Promise.resolve(conv(c.items)); }
    var p = { mode: v.mode, course: v.course, days: 400 };
    if (v.mode === 'teacher') { try { p.pin = localStorage.getItem('jm-weather.notices.tpin') || ''; } catch (e) {} }
    return N.get(p).then(function (j) {
      if (!j || j.ok === false || !Array.isArray(j.items)) throw new Error('bad');
      schCache = { k: k, at: Date.now(), items: j.items };
      try { localStorage.setItem(LS_SCH, JSON.stringify(schCache)); } catch (e) {}
      return conv(j.items);
    }).catch(function () {
      if (c && c.k === k && c.items) return conv(c.items); // 마지막 성공 값(오래돼도)
      return N.load(now).then(function (r) { return conv(r.items || []); }, function () { return out; });
    });
  }

  /* ───────── 시험용(?mock): 나이스 없이 보이는 학사일정 ───────── */
  function mockInfo(ym, cls) {
    var Y = ym.slice(0, 4), rows = [], D = g.JMCalData;
    var fake = { '20261225': ['성탄절', '공휴일'], '20261210': ['현장체험학습', ''], '20261222': ['동지', ''], '20261231': ['겨울방학식', ''], '20270101': ['신정', '공휴일'], '20261216': ['교육과정 평가회', ''] };
    var yy = +ym.slice(0, 4), mm = +ym.slice(4, 6), near = [-1, 0, 1].map(function (n) { var t = new Date(yy, mm - 1 + n, 1); return t.getFullYear() + pad(t.getMonth() + 1); });
    Object.keys(fake).forEach(function (d) { if (near.indexOf(d.slice(0, 6)) >= 0) rows.push({ d: d, n: fake[d][0], k: fake[d][1], g: '******' }); });
    if (!D || !D._build) return { source: 'live', events: [], days: {}, off: {} };
    var set = D.settings(), b = D._build(rows, cls || D.classInfo(), set), days = {}, off = {};
    b.events.forEach(function (e) { for (var x = e.start; x <= e.end; x = D.ymd(D.addDays(D.parseYmd(x), 1))) { (days[x] = days[x] || []).push(e); if (e.off && !off[x]) off[x] = e.name; } });
    return { source: 'live', mock: true, cls: cls, events: b.events, days: days, off: off };
  }

  g.JMSchoolEvents = {
    init: init, isMock: isMock, schoolItems: schoolItems, staticItems: staticItems, mockInfo: mockInfo,
    isHidden: isHidden, filterMap: filterMap, filterNews: filterNews, filterNotices: filterNotices, match: match,
    hideEvent: hideEvent, hideDay: hideDay, restore: restore, restoreAll: restoreAll, list: list, count: hiddenCount,
    scope: scope, setScope: setScope, adminOpen: adminOpen, exportJson: exportJson, importJson: importJson,
    persisted: function () { return persisted; }, _state: function () { return st; }
  };
  init();
})(window);
