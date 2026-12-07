/*
 * calendar-board.js — 「달력」 큰 창(달·주 보기) · 서울정문학교 상황판
 * ------------------------------------------------------------------------
 * 막대(달력)·네온 날짜 간판·총모음 카드가 누르는 openCalendar 가 이 창을 열어요(js/app.js).
 * 보여 주는 것
 *   - 그 달(또는 그 주) 달력: 나이스 학사일정 · 공휴일 · 기념일 · 선생님 안내(시트) · 저장소 행사 · 우리 반 일정
 *   - 날짜를 누르면 오른쪽에 그날 모두 · 「읽어 주기」
 *   - 오른쪽 아래에 기존 기능: 오늘의 달력 활동 · 달력 학습지 · 이번 주 학습지 · PPT · 행사 자료
 * 우리 반 일정(생일 등)
 *   - 이 기기에만 저장해요(서버로 보내지 않아요). localStorage + IndexedDB 두 곳에 같이 적고,
 *     앱 업데이트·껐다 켜기·다시 실행해도 남아요(저장 공간 영구 보관도 요청해요).
 *   - 반(jm-weather.tt.class, 반 명패와 같은 값)마다 따로 저장해서 그 반 화면에만 보여요.
 *   - 고치기는 톱니바퀴를 꾹 눌러야 열려요(학생이 실수로 지우지 않게). 백업 파일 내려받기·불러오기 가능.
 * 학교 전체 행사·기념일은 선생님이 관리 화면(안내 시트)이나 config.js 의 calendarDays 에 적어요.
 * 사용 기록(jm-usage): type 'calendar', detail 은 view_month · view_week · class_add … (이름·내용은 기록하지 않아요)
 * 쓰기: JMCalBoard.open(ctx)  — ctx 는 app.js 가 넘겨 줘요(openModal, now, V, bubbleImg, activity, ppt, sheet, speak, chime, evt)
 */
(function (g) {
  'use strict';
  var SCH_SUF = (g.JMSchool && !g.JMSchool.isDefault && /^[a-z0-9_-]{1,24}$/.test(g.JMSchool.id)) ? '-' + g.JMSchool.id : ''; // 정문이 아닌 학교는 IndexedDB 도 따로(같은 브라우저에서 학교 자료가 섞이지 않게)
  var LS = 'jm-weather.calboard.cls.v1', LS_SCH = 'jm-weather.calboard.school.v1', IDB = 'jm-weather-calboard' + SCH_SUF;
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var MAXCLS = 400, TITLE_MAX = 20;
  var TYPES = { // 색 · 그림
    holiday: ['공휴일', '#E0342B', '#FDECEA', ''], closure: ['쉬는 날', '#C0572B', '#FDEFE6', '🏠'], vacation: ['방학', '#C0572B', '#FDEFE6', '🏖️'],
    ceremony: ['식', '#6A4BB5', '#F0EAFB', '🎓'], festival: ['명절', '#D4730E', '#FFF1DF', '🌕'], christmas: ['성탄', '#2E8B57', '#E8F6EE', '🎄'],
    fieldtrip: ['체험학습', '#0A7FB0', '#E4F4FB', '🚌'], show: ['공연·음악회', '#B03A8E', '#FBE9F5', '🎭'], sports: ['체육', '#2A8A3A', '#E7F6E9', '🏃'],
    birthday: ['생일', '#D6336C', '#FFE8F0', '🎂'], event: ['행사', '#0A7FB0', '#E4F4FB', '📌'], anniv: ['기념일', '#7A6A1E', '#FBF5D9', '🌱'],
    exam: ['시험·평가', '#7048B8', '#EEE8FA', '✏️'], etc: ['알림', '#4A7A2A', '#EAF5E0', '🔔']
  };
  var CLS_TYPES = ['birthday', 'event', 'exam', 'etc'];
  // 달력에 기본으로 표시하는 기념일(쉬는 날 아님). 공휴일은 학사일정·data.js 에서 와요.
  var ANNIV = [['0405', '식목일'], ['0420', '장애인의 날'], ['0421', '과학의 날'], ['0422', '지구의 날'], ['0423', '세계 책의 날'], ['0508', '어버이날'], ['0515', '스승의 날'],
    ['0519', '발명의 날'], ['0531', '바다의 날'], ['0605', '환경의 날'], ['0625', '6·25 전쟁일'], ['0717', '제헌절'], ['1001', '국군의 날'], ['1025', '독도의 날'],
    ['1103', '학생독립운동 기념일'], ['1111', '농업인의 날'], ['1224', '크리스마스 이브']];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function pd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function addD(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function addY(s, n) { return ymd(addD(pd(s), n)); }
  function usage(detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'calendar', detail: detail } })); } catch (e) {} }
  function key(s) { return String(s || '').replace(/[\s·.,!?~()\[\]'"-]/g, ''); }

  /* ───────── 우리 반 일정 저장소(이 기기에만) ───────── */
  var store = null, ready = null, persisted = null;
  function empty() { return { v: 1, at: 0, byClass: {} }; }
  function migrate(s) { // 앞으로 모양이 바뀌어도 옛 자료를 잃지 않게 여기서 고쳐 써요
    if (!s || typeof s !== 'object' || !s.byClass || typeof s.byClass !== 'object') return empty();
    Object.keys(s.byClass).forEach(function (k) { if (!Array.isArray(s.byClass[k])) s.byClass[k] = []; });
    s.v = 1; s.at = +s.at || 0; return s;
  }
  function lsRead() { try { var j = JSON.parse(localStorage.getItem(LS) || 'null'); return j ? migrate(j) : null; } catch (e) { return null; } }
  function lsWrite(s) { try { localStorage.setItem(LS, JSON.stringify(s)); return true; } catch (e) { return false; } }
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
            var tx = db.transaction('kv', put ? 'readwrite' : 'readonly'), st = tx.objectStore('kv');
            if (put) { st.put(put, 'store'); tx.oncomplete = function () { db.close(); res(true); }; tx.onerror = tx.onabort = function () { db.close(); res(null); }; }
            else { var q = st.get('store'); q.onsuccess = function () { db.close(); res(q.result || null); }; q.onerror = function () { db.close(); res(null); }; }
          } catch (e) { try { db.close(); } catch (x) {} res(null); }
        };
      } catch (e) { res(null); }
    });
  }
  function init() {
    if (ready) return ready;
    ready = Promise.all([Promise.resolve(lsRead()), idbOp(null)]).then(function (r) {
      var a = r[0], b = r[1] ? migrate(r[1]) : null;
      var s = a && b ? (b.at > a.at ? b : a) : (a || b || empty()); // 두 곳 중 더 나중에 저장한 쪽
      store = s;
      if (!a || (b && b.at > a.at)) lsWrite(store);
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(function (ok) { persisted = ok; }, function () {}); } catch (e) {}
      return store;
    }).catch(function () { store = store || empty(); return store; });
    return ready;
  }
  function save() { // → Promise<boolean>  (한 곳이라도 저장되면 true)
    store.at = Date.now();
    var a = lsWrite(store);
    return idbOp(store).then(function (b) { return !!(a || b); });
  }
  function listFor(label) { return label ? ((store && store.byClass[label]) || []) : []; }
  function occurs(ev, d) {
    if (d < ev.date) return false;
    if (ev.repeat === 'yearly') return ev.date.slice(4) === d.slice(4);
    if (ev.repeat === 'monthly') return ev.date.slice(6) === d.slice(6);
    return ev.date === d;
  }
  function cleanTitle(t) { return String(t || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX); }
  function cleanEv(x) {
    if (!x || !/^\d{8}$/.test(x.date || '')) return null;
    var t = cleanTitle(x.title); if (!t) return null;
    var d = pd(x.date); if (isNaN(d) || ymd(d) !== x.date) return null;
    return { id: /^[\w-]{3,24}$/.test(x.id || '') ? x.id : 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
      date: x.date, title: t, repeat: ['once', 'yearly', 'monthly'].indexOf(x.repeat) >= 0 ? x.repeat : 'once', type: CLS_TYPES.indexOf(x.type) >= 0 ? x.type : 'event' };
  }

  /* ───────── 학교 전체 일정(저장소 행사 · 시트 안내): js/school-events.js 한 곳에서 — 전광판과 같은 출처 ───────── */
  function schoolItems(now, opt) { return g.JMSchoolEvents ? JMSchoolEvents.schoolItems(now, opt) : Promise.resolve([]); }

  /* ───────── 날짜별 모으기 ───────── */
  function collect(info, from, to, sch, label, now) {
    var map = {};
    function add(d, it) { if (d < from || d > to) return; (map[d] = map[d] || []).push(it); }
    function nm(a, b) { var HE = g.JMSchoolEvents; if (HE && HE.same(a, b)) return true; var h = key(a), k = key(b); return !!(h && k && (h.indexOf(k) >= 0 || k.indexOf(h) >= 0)); } // 이름이 조금 달라도 같은 행사
    function has(d, name) { return (map[d] || []).some(function (x) { return x.src !== 'class' && x.src !== 'class0' && nm(x.name, name); }); }
    function purge(d, name) { if (map[d]) map[d] = map[d].filter(function (x) { return x.src === 'class' || x.src === 'class0' || !nm(x.name, name); }); } // 내가 넣은 일정이 있으면 같은 행사의 다른 출처 것은 빼요
    function span(s, e, it) { for (var x = s < from ? from : s, last = e > to ? to : e; x <= last; x = addY(x, 1)) add(x, Object.assign({ start: s, end: e }, it)); }
    (info && info.events || []).forEach(function (e) {
      var o = { name: e.name, type: e.type, off: !!e.off, src: e.from === 'class' ? 'class0' : 'neis' };
      for (var x = e.start < from ? from : e.start, last = e.end > to ? to : e.end; x <= last; x = addY(x, 1)) {
        var w = pd(x).getDay(); if (e.type === 'vacation' && (w === 0 || w === 6)) continue;
        add(x, Object.assign({ start: e.start, end: e.end }, o));
      }
    });
    // 공휴일 보충(학사일정 못 받았을 때도 빨간 날은 보이게)
    if (g.JMCalData) { var m0 = from.slice(0, 6), m1 = to.slice(0, 6); for (var ym = m0; ym <= m1; ym = (function (s) { var d = new Date(+s.slice(0, 4), +s.slice(4, 6), 1); return d.getFullYear() + pad(d.getMonth() + 1); })(ym)) {
      JMCalData.baseHolidays(ym).forEach(function (h) { if (!has(h.d, h.n)) add(h.d, { name: h.n, type: 'holiday', off: true, src: 'neis', start: h.d, end: h.d }); });
    } }
    (sch || []).forEach(function (s) {
      if (s.end < from || s.start > to) return;
      if (s.src === 'mine') { for (var x = s.start < from ? from : s.start, last = s.end > to ? to : s.end; x <= last; x = addY(x, 1)) purge(x, s.name); }
      else if (has(s.start, s.name) && s.src === 'school') return;
      span(s.start, s.end, { name: s.name, type: s.type, off: false, src: s.src, time: s.time, id: s.id });
    });
    var y0 = +from.slice(0, 4), y1 = +to.slice(0, 4);
    for (var y = y0; y <= y1; y++) ANNIV.forEach(function (a) { var d = y + a[0]; if (!has(d, a[1])) add(d, { name: a[1], type: 'anniv', off: false, src: 'anniv', start: d, end: d }); });
    listFor(label).forEach(function (ev) {
      for (var x = from; x <= to; x = addY(x, 1)) if (occurs(ev, x)) add(x, { name: ev.title, type: ev.type, off: false, src: 'class', id: ev.id, start: x, end: x, repeat: ev.repeat });
    });
    var rank = { neis: 0, mine: 0.5, school: 1, teacher: 2, anniv: 3, class0: 4, class: 5 };
    Object.keys(map).forEach(function (d) { map[d].sort(function (a, b) { return (b.off ? 1 : 0) - (a.off ? 1 : 0) || rank[a.src] - rank[b.src]; }); });
    return map;
  }

  /* ───────── 창 ───────── */
  var C = null, st = null;
  function open(ctx) {
    C = ctx; var today = ctx.now(); infoMemo = {}; fetchAt = {};
    st = { td: ymd(today), full: {}, hidList: false, cur: new Date(today.getFullYear(), today.getMonth(), today.getDate()), sel: ymd(today), mode: 'month', weekend: false, unlock: 0, info: null, sch: [], loading: true, msg: '', form: null, pop: null };
    try { var m = localStorage.getItem('jm-weather.calboard.mode'); if (m === 'week') st.mode = 'week'; if (localStorage.getItem('jm-weather.calboard.weekend') === '1') st.weekend = true; } catch (e) {}
    C.openModal('<div class="cb-load">달력을 불러오는 중…</div>', { name: 'calendar', cls: 'cb-box', width: 1840, label: '오늘의 달력' });
    clearInterval(tickT); tickT = setInterval(tick, 60000); // 날짜가 바뀌면·30분이 지나면 학교 일정을 다시 받아요
    Promise.all([C.load(), init(), g.JMSchoolEvents ? JMSchoolEvents.init() : null]).then(function () { fetchData(); }, function () { st.loading = false; st.msg = '달력을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'; paint(); });
  }
  function box() { return document.getElementById('modalBox'); }
  function alive() { var b = box(); return b && b.classList.contains('cb-box') && !document.getElementById('modal').hidden; }
  function label() { return g.JMCalData ? JMCalData.classInfo().label : ''; }
  var infoMemo = {}, fetchAt = {}, tickT = 0, REFRESH_MS = 30 * 60000;
  function fetchData() {
    var ym = ymd(st.cur).slice(0, 6), today = C.now(), HE = g.JMSchoolEvents, mock = HE && HE.isMock();
    if (!mock && Date.now() - (fetchAt[ym] || 0) > REFRESH_MS) { // 30분이 지났으면 메모를 비워 새로 받아요(받지 못하면 마지막 성공 값 → data.js)
      try { JMCalData._clearMem(); } catch (e) {} delete infoMemo[ym]; fetchAt[ym] = Date.now();
    }
    st.loading = true; st.fetchedAt = Date.now(); paint();
    var pInfo = mock ? Promise.resolve(HE.mockInfo(ym)) : (infoMemo[ym] || (infoMemo[ym] = JMCalData.month(ym).catch(function () { delete infoMemo[ym]; return null; })));
    Promise.all([pInfo, schoolItems(today, { force: false }).catch(function () { return []; })]).then(function (r) {
      if (!alive()) return; st.info = r[0]; st.sch = r[1]; st.loading = false; paint();
    });
  }
  function tick() {
    if (!alive()) { clearInterval(tickT); return; }
    var td = ymd(C.now());
    if (td !== st.td) { st.td = td; infoMemo = {}; fetchAt = {}; try { JMCalData._clearMem(); } catch (e) {} fetchData(); return; } // 자정을 넘기면 오늘 표시·일정을 새로
    if (Date.now() - st.fetchedAt > REFRESH_MS && !st.form && !st.pop) { try { localStorage.removeItem('jm-weather.calboard.school.v1'); } catch (e) {} if (g.JMSchoolEvents) JMSchoolEvents.schoolItems(C.now(), { force: true }).then(function (r) { if (alive()) { st.sch = r; fetchData(); } }, function () { fetchData(); }); else fetchData(); }
  }
  document.addEventListener('jm-calhide-change', function () { // 숨김·일정 관리가 바뀌면(관리 화면·다른 곳) 학교 일정을 다시 모아서 바로 그려요
    if (!(alive() && st && st.info !== undefined)) return;
    if (g.JMSchoolEvents) JMSchoolEvents.schoolItems(C.now()).then(function (r) { if (alive()) { st.sch = r; paint(); } }, function () { paint(); }); else setTimeout(paint, 0);
  }); // 숨김이 바뀌면(관리 화면·다른 곳) 바로 다시 그려요

  function range() { // 보이는 칸의 처음·끝
    var c = st.cur;
    if (st.mode === 'week') { var mon = addD(c, -((c.getDay() + 6) % 7)); return { first: mon, n: st.weekend ? 7 : 5, start: mon, startsSun: false }; }
    var f = new Date(c.getFullYear(), c.getMonth(), 1), s = addD(f, -f.getDay()), last = new Date(c.getFullYear(), c.getMonth() + 1, 0), rows = Math.ceil((f.getDay() + last.getDate()) / 7);
    return { first: s, n: rows * 7, rows: rows };
  }

  function paint() {
    if (!alive()) return;
    var b = box(), keepScroll = (b.querySelector('.cb-side') || {}).scrollTop || 0, lab = label();
    var R = range(), cells = [], i;
    if (st.mode === 'week') { for (i = 0; i < R.n; i++) cells.push(addD(R.first, i)); if (st.weekend) { /* 월~일 */ } }
    else for (i = 0; i < R.n; i++) cells.push(addD(R.first, i));
    var from = ymd(cells[0]), to = ymd(cells[cells.length - 1]);
    var HE = g.JMSchoolEvents, full = collect(st.info, from, to, st.sch, lab, C.now());
    var map = HE ? HE.filterMap(full, 'cal') : full;            // 달력 칸: 숨긴 일정 빼기
    st.full = full; st.map = HE ? HE.filterMap(full, 'panel') : full; // 오른쪽 목록(·읽어 주기)
    var adm = HE && HE.adminOpen();
    var td = ymd(C.now()), cm = st.cur.getMonth();
    var title = st.mode === 'month' ? st.cur.getFullYear() + '년 ' + (cm + 1) + '월' : (function () { var a = cells[0], z = cells[cells.length - 1]; return (a.getMonth() + 1) + '/' + a.getDate() + ' ~ ' + (z.getMonth() === a.getMonth() ? '' : (z.getMonth() + 1) + '/') + z.getDate(); })();
    var weekHdr = st.mode === 'week' ? (st.weekend ? [1, 2, 3, 4, 5, 6, 0] : [1, 2, 3, 4, 5]) : [0, 1, 2, 3, 4, 5, 6];
    var maxChips = st.mode === 'week' ? 12 : R.rows === 6 ? 3 : R.rows === 5 ? 4 : 5;
    var h = '<div class="cb-head"><span class="cb-ico"><svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="#E8463B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></span>' +
      '<div class="cb-nav"><button type="button" class="cb-nb" data-a="prev" aria-label="이전">‹</button><span class="cb-month">' + esc(title) + '</span><button type="button" class="cb-nb" data-a="next" aria-label="다음">›</button><button type="button" class="cb-today" data-a="today">오늘</button></div>' +
      '<span class="cb-sp"></span>' + (st.loading ? '<span class="cb-ld">불러오는 중…</span>' : '') +
      '<div class="cb-seg" role="group" aria-label="보기"><button type="button" data-a="m-month" class="' + (st.mode === 'month' ? 'on' : '') + '">달</button><button type="button" data-a="m-week" class="' + (st.mode === 'week' ? 'on' : '') + '">주</button></div>' +
      (st.mode === 'week' ? '<button type="button" class="cb-wk' + (st.weekend ? ' on' : '') + '" data-a="weekend">토·일 ' + (st.weekend ? '빼기' : '보기') + '</button>' : '') +
      (adm ? '' : '<button type="button" class="cb-lock" data-a="adm" aria-label="학교 일정 숨기기(선생님)" title="선생님: 학교 일정 숨기기·복원">🔒</button>') + '<button type="button" class="cb-gear' + (unlocked() ? ' on' : '') + '" data-a="gear" aria-label="우리 반 일정 고치기(꾹 누르기)" title="꾹 누르면 우리 반 일정을 고칠 수 있어요"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button>' +
      '<button type="button" class="m-x" data-close aria-label="닫기"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
    var g1 = '<div class="cb-grid ' + st.mode + (st.mode === 'week' && !st.weekend ? ' c5' : '') + '" style="' + (st.mode === 'month' ? 'grid-template-rows:44px repeat(' + R.rows + ',1fr)' : '') + '">';
    weekHdr.forEach(function (w) { g1 += '<div class="cb-wd w' + w + '">' + WD[w] + '</div>'; });
    cells.forEach(function (d) {
      var s = ymd(d), items = map[s] || [], w = d.getDay(), other = st.mode === 'month' && d.getMonth() !== cm;
      var hol = items.some(function (x) { return x.src !== 'class' && x.src !== 'class0' && (x.type === 'holiday' || x.type === 'festival' || (x.off && x.type !== 'vacation' && x.type !== 'closure')); });
      var shown = items.slice(0, maxChips), more = items.length - shown.length;
      g1 += '<div class="cb-c' + (s === td ? ' today' : '') + (s === st.sel ? ' sel' : '') + (other ? ' other' : '') + (w === 0 || hol ? ' red' : w === 6 ? ' blue' : '') + '" data-d="' + s + '" tabindex="0" role="button" aria-label="' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[w] + '요일, 일정 ' + items.length + '개">' +
        '<span class="cb-n">' + (st.mode === 'week' || d.getDate() === 1 ? (d.getMonth() + 1) + '/' : '') + d.getDate() + (s === td ? '<i>오늘</i>' : '') + '</span><div class="cb-ch">';
      shown.forEach(function (x) { g1 += chip(x, s, w); });
      if (more > 0) g1 += '<span class="cb-more">+' + more + '개 더</span>';
      g1 += '</div></div>';
    });
    g1 += '</div>';
    var legend = '<div class="cb-leg"><span><i class="lg red"></i>공휴일·쉬는 날</span><span><i class="lg sch"></i>학교 행사</span><span><i class="lg an"></i>기념일</span><span><i class="lg cls"></i>우리 반' + (lab ? '(' + esc(lab) + ')' : '') + '</span>' +
      (HE && HE.isMock() ? '<span class="cb-warn">시험용 자료(?mock) — 실제 나이스 일정이 아니에요</span>' : '') + (st.info && (st.info.source === 'none' || st.info.source === 'stale') ? '<span class="cb-warn">학교 일정을 못 받아 공휴일·기념일만 보여요</span>' : '') + '</div>';
    h += '<div class="cb-body"><div class="cb-main">' + g1 + legend + '</div><aside class="cb-side">' + side(st.map, lab) + '</aside></div>' +
      '<p class="cb-msg" role="status" aria-live="polite">' + esc(st.msg || '') + '</p>' + (st.form ? formHtml(lab) : '') + (st.pop ? popHtml() : '');
    b.innerHTML = h;
    var sd = b.querySelector('.cb-side'); if (sd) sd.scrollTop = keepScroll;
    bind(b);
  }

  function chip(x, day, w) {
    var T = TYPES[x.type] || TYPES.event, cls = x.src === 'class' || x.src === 'class0' ? ' cls' : x.src === 'anniv' ? ' an' : '';
    if (x.off && x.type !== 'vacation' && x.type !== 'closure') T = [T[0], TYPES.holiday[1], TYPES.holiday[2], T[3]];
    var multi = x.start !== x.end, text = multi && day !== x.start && w !== 0 && w !== 1 && st.mode === 'month' ? '' : x.name;
    var red = x.off || x.type === 'holiday';
    return '<span class="cb-chip' + cls + (red ? ' off' : '') + (multi ? ' multi' : '') + (text ? '' : ' cont') + '" style="--c:' + T[1] + ';--b:' + T[2] + '">' + (T[3] && text ? '<em>' + T[3] + '</em>' : '') + esc(text || ' ') + '</span>';
  }

  function side(map, lab) {
    var HE = g.JMSchoolEvents, adm = !!(HE && HE.adminOpen());
    var d = pd(st.sel), items = map[st.sel] || [], day = '' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일';
    var h = '<div class="cb-day"><div class="cb-dh"><b>' + day + '</b>' + (st.sel === ymd(C.now()) ? '<i>오늘</i>' : '') + '<button type="button" class="cb-say" data-a="say" aria-label="읽어 주기">🔊 읽어 주기</button></div>';
    if (adm) { // 선생님(관리 화면 비밀번호를 넣은 뒤)만: 숨긴 것도 흐리게 보여 주고 숨기기·복원
      items = (st.full[st.sel] || []).map(function (x) { return x.src === 'class' || x.src === 'class0' ? x : Object.assign({}, x, { hid: !!HE.isHidden(x, null, st.sel) }); });
    }
    st.panelItems = items;
    if (!items.length) h += '<p class="cb-none">이날은 적힌 일정이 없어요.</p>';
    else {
      h += '<ul class="cb-list">';
      items.forEach(function (x, ix) {
        var T = TYPES[x.type] || TYPES.event, mine = x.src === 'class', tag = mine ? '우리 반' : x.src === 'anniv' ? '기념일' : x.src === 'teacher' ? '교사용' : x.off ? T[0] : (T[0] === '행사' ? '학교' : T[0]); if (x.time && g.JMSchoolEvents) tag += ' · ' + JMSchoolEvents.timeText(x.time);
        h += '<li style="--c:' + T[1] + ';--b:' + T[2] + '" class="' + (mine ? 'cls' : '') + (x.hid ? ' hid' : '') + '"><span class="cb-lic">' + (T[3] || '🎌') + '</span><span class="cb-lt"><b>' + esc(x.name) + '</b><small>' + esc(tag) + (x.start !== x.end ? ' · ' + (pd(x.start).getMonth() + 1) + '/' + pd(x.start).getDate() + '~' + (pd(x.end).getMonth() + 1) + '/' + pd(x.end).getDate() : '') + (mine && x.repeat === 'yearly' ? ' · 해마다' : mine && x.repeat === 'monthly' ? ' · 매달' : '') + '</small></span>' +
          (mine && unlocked() ? '<button type="button" class="cb-ed" data-a="edit" data-id="' + esc(x.id) + '">고치기</button>' : '') +
          (adm && !mine && x.src !== 'mine' ? (x.hid ? '<button type="button" class="cb-hd show" data-a="unhide" data-i="' + ix + '">다시 보이기</button>' : '<button type="button" class="cb-hd" data-a="hide" data-i="' + ix + '">숨기기</button>') : '') + '</li>';
      });
      h += '</ul>';
    }
    if (adm) h += hideAdmin(items);
    if (unlocked()) {
      h += lab ? '<div class="cb-adm"><button type="button" class="cb-add" data-a="add">＋ 우리 반 일정 넣기</button><button type="button" class="cb-bk" data-a="backup">백업</button></div><p class="cb-hint">' + esc(lab) + ' 반 화면에만 보이고, 이 기기에만 저장돼요.</p>'
        : '<p class="cb-hint warn">먼저 우리 반을 정해 주세요(학교 앞 반 명패를 눌러요). 반을 정해야 우리 반 일정을 넣을 수 있어요.</p>';
    }
    h += '</div><div class="cb-feat"><div class="cb-ft">달력으로 하는 것들</div><div class="cb-fg">' +
      F('activity', 'menu_activity.svg', '오늘의 달력 활동', '다 같이 아침 활동') + F('month', 'menu_month.svg', '달력 학습지', (st.cur.getMonth() + 1) + '월 · 인쇄') +
      F('week', 'menu_week.svg', '이번 주 학습지', '월~금 · 인쇄') + F('ppt', 'menu_ppt.svg', 'PPT 내려받기', '오늘 아침 활동용') + evBtn() + '</div></div>';
    return h;
  }
  /* 선생님 전용 줄: 이 날 모두 숨기기 · 숨긴 일정 N개 보기/복원 */
  function hideAdmin(items) {
    var HE = g.JMSchoolEvents, n = HE.count(), sch = items.some(function (x) { return x.src !== 'class' && x.src !== 'class0'; }), dayHid = HE.list().some(function (x) { return x.t === 'day' && x.d === st.sel; });
    var h = '<div class="cb-hadm"><div class="cb-hrow">' + (sch || dayHid ? (dayHid ? '<button type="button" class="cb-hd show" data-a="unhideday">이 날 숨김 풀기</button>' : '<button type="button" class="cb-hd" data-a="hideday">이 날 학교 일정 모두 숨기기</button>') : '') +
      '<button type="button" class="cb-hd show" data-a="hidlist">숨긴 일정 ' + n + '개 ' + (st.hidList ? '닫기' : '보기·복원') + '</button><button type="button" class="cb-hd" data-a="adm" aria-label="숨김 설정·백업">설정·백업</button></div>';
    if (st.hidList) {
      h += n ? '<ul class="cb-hl">' + HE.list().map(function (x, i) { var dd = pd(x.d); return '<li><span>' + (dd.getMonth() + 1) + '/' + dd.getDate() + ' ' + (x.t === 'day' ? '<b>(이 날 전부)</b>' : '<b>' + esc(x.n) + '</b>') + '</span><button type="button" class="cb-hd show" data-a="restore" data-i="' + i + '">복원</button></li>'; }).join('') + '</ul>' : '<p class="cb-hint">숨긴 일정이 없어요.</p>';
    }
    return h + '<p class="cb-hint">숨기면 이 기기의 달력·목록·전광판에서 안 보여요(앱을 다시 켜도 그대로). 학생 화면에는 이 줄이 안 보여요.</p></div>';
  }
  function F(k, img, t, sub) { return '<button type="button" class="cb-f cb-f-' + k + '" data-f="' + k + '"><img src="' + esc(C.V('../calendar/img/' + img)) + '" alt=""><span><b>' + esc(t) + '</b><small>' + esc(sub) + '</small></span></button>'; }
  function evBtn() {
    try { var it = g.EvtMedia && EvtMedia.visible(C.now()); if (it && it.length) return '<button type="button" class="cb-f cb-f-evt" data-f="evt"><span class="cb-fi">🖼️</span><span><b>행사 자료</b><small>' + esc((it[0].title || it[0].ref || '오늘의 자료') + (it.length > 1 ? ' 외 ' + (it.length - 1) + '개' : '')) + '</small></span></button>'; } catch (e) {}
    return '';
  }

  /* 고치기 잠금(톱니바퀴 꾹) */
  function unlocked() { return st && st.unlock > Date.now(); }
  function lockSoon() { clearTimeout(st.lockT); st.lockT = setTimeout(function () { if (!alive()) return; if (unlocked()) { lockSoon(); return; } st.unlock = 0; paint(); }, Math.max(1000, st.unlock - Date.now() + 200)); }

  function popHtml() {
    return '<div class="cb-ov"><div class="cb-dlg"><p>' + esc(st.pop.text) + '</p><div class="cb-dr">' + st.pop.btns.map(function (b) { return '<button type="button" class="' + (b.cls || '') + '" data-p="' + b.id + '">' + esc(b.t) + '</button>'; }).join('') + '</div></div></div>';
  }
  function formHtml(lab) {
    var f = st.form, d = f.date, ym = d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8);
    return '<div class="cb-ov"><form class="cb-form" autocomplete="off"><h3>' + (f.id ? '우리 반 일정 고치기' : '우리 반 일정 넣기') + ' <small>' + esc(lab) + '</small></h3>' +
      '<label>날짜<input type="date" name="date" value="' + ym + '" required></label>' +
      '<label>무엇<input type="text" name="title" maxlength="' + TITLE_MAX + '" value="' + esc(f.title) + '" placeholder="예) 하늘이 생일 · 현장학습 준비물" required></label>' +
      '<div class="cb-two"><label>되풀이<select name="repeat"><option value="once"' + (f.repeat === 'once' ? ' selected' : '') + '>한 번만</option><option value="yearly"' + (f.repeat === 'yearly' ? ' selected' : '') + '>해마다(생일)</option><option value="monthly"' + (f.repeat === 'monthly' ? ' selected' : '') + '>매달</option></select></label>' +
      '<label>종류<select name="type">' + CLS_TYPES.map(function (t) { return '<option value="' + t + '"' + (f.type === t ? ' selected' : '') + '>' + TYPES[t][3] + ' ' + TYPES[t][0] + '</option>'; }).join('') + '</select></label></div>' +
      '<p class="cb-priv">이름은 성 빼고 이름만, 연락처·집 주소·학생 사진 정보는 쓰지 않아요. 글자는 ' + TITLE_MAX + '자까지예요.</p><p class="cb-ferr" role="alert"></p>' +
      '<div class="cb-dr">' + (f.id ? '<button type="button" class="del" data-fm="del">지우기</button>' : '') + '<span class="cb-sp"></span><button type="button" data-fm="cancel">그만두기</button><button type="submit" class="ok">저장</button></div></form></div>';
  }

  /* ───────── 이벤트 ───────── */
  var pressT = 0;
  function bind(b) {
    b.addEventListener('click', onClick);
    b.querySelectorAll('[data-close]').forEach(function (x) { x.addEventListener('click', function () { clearTimeout(st.lockT); C.closeModal(); }); });
    var gear = b.querySelector('.cb-gear');
    if (gear) {
      var down = function () { clearTimeout(pressT); pressT = setTimeout(function () { pressT = 0; gearLong(); }, 800); };
      var up = function () { clearTimeout(pressT); };
      gear.addEventListener('pointerdown', down); gear.addEventListener('pointerup', up); gear.addEventListener('pointerleave', up); gear.addEventListener('pointercancel', up);
      gear.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    var fm = b.querySelector('.cb-form'); if (fm) { fm.addEventListener('submit', onSubmit); var t = fm.elements.title; if (t) setTimeout(function () { try { t.focus(); } catch (e) {} }, 50); }
    b.querySelectorAll('.cb-c').forEach(function (c) { c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectDay(c.dataset.d); } }); });
  }
  function gearLong() {
    if (!alive()) return;
    if (unlocked()) { st.unlock = 0; st.msg = '우리 반 일정 고치기를 닫았어요.'; paint(); return; }
    st.pop = { text: '우리 반 일정을 넣고 고치는 화면을 열까요? (10분 동안 열려요)', btns: [{ id: 'unlock', t: '열기', cls: 'ok' }, { id: 'no', t: '그만두기' }] }; paint();
  }
  function selectDay(s) { st.sel = s; st.msg = ''; var d = pd(s); if (st.mode === 'month' && d.getMonth() !== st.cur.getMonth()) { st.cur = d; fetchData(); } else paint(); }
  function nav(n) {
    var c = st.cur;
    st.cur = st.mode === 'month' ? new Date(c.getFullYear(), c.getMonth() + n, 1) : addD(c, 7 * n);
    st.sel = ymd(st.mode === 'month' ? st.cur : st.cur); st.msg = '';
    fetchData();
  }
  function onClick(e) {
    var t = e.target.closest('[data-a],[data-d],[data-f],[data-p],[data-fm]'); if (!t || !alive()) return;
    if (t.dataset.d) { selectDay(t.dataset.d); return; }
    if (t.dataset.f) { feature(t.dataset.f, t); return; }
    if (t.dataset.p) { popAct(t.dataset.p); return; }
    if (t.dataset.fm) { formAct(t.dataset.fm); return; }
    var a = t.dataset.a;
    if (a === 'prev') nav(-1); else if (a === 'next') nav(1);
    else if (a === 'today') { var n = C.now(); st.cur = new Date(n.getFullYear(), n.getMonth(), n.getDate()); st.sel = ymd(n); fetchData(); }
    else if (a === 'm-month' || a === 'm-week') { st.mode = a === 'm-week' ? 'week' : 'month'; if (st.mode === 'month') st.cur = new Date(pd(st.sel).getFullYear(), pd(st.sel).getMonth(), 1); else st.cur = pd(st.sel); try { localStorage.setItem('jm-weather.calboard.mode', st.mode); } catch (x) {} usage('view_' + st.mode); fetchData(); }
    else if (a === 'weekend') { st.weekend = !st.weekend; try { localStorage.setItem('jm-weather.calboard.weekend', st.weekend ? '1' : '0'); } catch (x) {} paint(); }
    else if (a === 'gear') { if (!pressT && !st.pop) { /* 짧게 누르면 안내만 */ st.msg = unlocked() ? '우리 반 일정을 고칠 수 있어요. 톱니바퀴를 꾹 누르면 닫혀요.' : '톱니바퀴를 꾹 누르면 우리 반 일정을 넣을 수 있어요.'; paint(); } }
    else if (a === 'say') say();
    else if (a === 'adm') { try { if (g.NoticeAdmin) { NoticeAdmin.open({ tab: 'events' }); } else { st.msg = '관리 화면을 불러오지 못했어요.'; paint(); } } catch (x) {} }
    else if (/^(hide|unhide|hideday|unhideday|hidlist|restore)$/.test(a)) hideAct(a, t);
    else if (a === 'add') { if (!label()) return; st.form = { id: '', date: st.sel, title: '', repeat: 'once', type: 'birthday' }; paint(); }
    else if (a === 'edit') { var ev = listFor(label()).filter(function (x) { return x.id === t.dataset.id; })[0]; if (ev) { st.form = { id: ev.id, date: ev.date, title: ev.title, repeat: ev.repeat, type: ev.type }; paint(); } }
    else if (a === 'backup') { st.pop = { text: '우리 반 일정을 백업 파일로 내려받거나, 백업 파일에서 불러올 수 있어요. 파일은 이 기기에만 있고 인터넷으로 보내지 않아요. 설치한 앱과 인터넷 창은 저장 공간이 따로라서, 옮길 때도 이 백업을 쓰면 돼요.', btns: [{ id: 'exp', t: '내려받기', cls: 'ok' }, { id: 'imp', t: '불러오기' }, { id: 'no', t: '닫기' }] }; paint(); }
  }
  function hideAct(a, t) {
    var HE = g.JMSchoolEvents; if (!HE) return;
    if (!HE.adminOpen()) { st.msg = '선생님만 바꿀 수 있어요. 🔒를 눌러 비밀번호를 넣어 주세요.'; paint(); return; }
    var x = st.panelItems && st.panelItems[+t.dataset.i];
    if (a === 'hidlist') { st.hidList = !st.hidList; paint(); }
    else if (a === 'hide' && x) { st.pop = { text: '「' + x.name + '」을(를) 숨길까요? 달력·오른쪽 목록·전광판 소식에서 안 보이게 돼요(이 기기에서만, 언제든 다시 보이게 할 수 있어요).', x: x, btns: [{ id: 'hideok', t: '숨기기', cls: 'del' }, { id: 'no', t: '그만두기' }] }; paint(); }
    else if (a === 'unhide' && x) { var m = HE.match(x.name, x.start, x.end, st.sel); if (m && m.t === 'day') { HE.restore(m).then(function () { st.msg = '다시 보이게 했어요.'; usage('hide_restore'); }); } else if (m) { HE.restore(m).then(function () { st.msg = '다시 보이게 했어요.'; usage('hide_restore'); }); } }
    else if (a === 'hideday') { st.pop = { text: (pd(st.sel).getMonth() + 1) + '월 ' + pd(st.sel).getDate() + '일의 학교 일정을 모두 숨길까요? (우리 반 일정은 그대로예요)', btns: [{ id: 'hidedayok', t: '모두 숨기기', cls: 'del' }, { id: 'no', t: '그만두기' }] }; paint(); }
    else if (a === 'unhideday') { HE.restore({ t: 'day', d: st.sel, n: '' }).then(function () { st.msg = '이 날 숨김을 풀었어요.'; usage('hide_restore'); }); }
    else if (a === 'restore') { var it = HE.list()[+t.dataset.i]; if (it) HE.restore(it).then(function () { st.msg = '복원했어요.'; usage('hide_restore'); }); }
  }
  function say() {
    try { var d = pd(st.sel), items = (st.map && st.map[st.sel]) || [], t = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일. ';
      t += items.length ? items.slice(0, 6).map(function (x) { return x.name; }).join(', ') + ' 일정이 있어요.' : '적힌 일정이 없어요.'; C.speak(t); } catch (e) {}
  }
  function feature(k, btn) {
    if (k === 'evt') { try { var it = EvtMedia.visible(C.now()); if (it && it.length) { C.closeModal(); EvtMedia.open(it, 0); } } catch (e) {} return; }
    if (k === 'activity') C.activity(msg); else if (k === 'ppt') C.ppt(btn, msg); else C.sheet(k);
  }
  function msg(t) { if (st) st.msg = t || ''; var m = alive() && box().querySelector('.cb-msg'); if (m) m.textContent = t || ''; }
  function popAct(id) {
    var p = st.pop; st.pop = null;
    if (id === 'unlock') { st.unlock = Date.now() + 10 * 60000; lockSoon(); st.msg = '우리 반 일정을 넣고 고칠 수 있어요(10분).'; usage('class_unlock'); paint(); }
    else if (id === 'hideok' && p.x && g.JMSchoolEvents && JMSchoolEvents.adminOpen()) { JMSchoolEvents.hideEvent(p.x.name, p.x.start).then(function (ok) { st.msg = ok ? '숨겼어요. 다시 보이게 하려면 「숨긴 일정」에서 복원해요.' : '저장하지 못했어요.'; usage('hide_event'); if (alive()) paint(); }); }
    else if (id === 'hidedayok' && g.JMSchoolEvents && JMSchoolEvents.adminOpen()) { JMSchoolEvents.hideDay(st.sel).then(function (ok) { st.msg = ok ? '이 날 학교 일정을 숨겼어요.' : '저장하지 못했어요.'; usage('hide_day'); if (alive()) paint(); }); }
    else if (id === 'exp') exportFile();
    else if (id === 'imp') importPick();
    else if (id === 'delok') { var f = p.f; var lab = label(); store.byClass[lab] = listFor(lab).filter(function (x) { return x.id !== f.id; }); st.form = null; done('지웠어요.', 'class_del'); }
    else paint();
  }
  function formAct(a) {
    if (a === 'cancel') { st.form = null; paint(); }
    else if (a === 'del') { st.pop = { text: '이 일정을 지울까요? 되돌릴 수 없어요.', f: st.form, btns: [{ id: 'delok', t: '지우기', cls: 'del' }, { id: 'no', t: '그만두기' }] }; paint(); }
  }
  function done(text, ev) {
    save().then(function (ok) { st.msg = ok ? text : '저장하지 못했어요. 이 기기의 저장 공간을 확인해 주세요.'; if (ok && ev) usage(ev); if (alive()) paint(); });
  }
  function onSubmit(e) {
    e.preventDefault();
    var fm = e.target, lab = label(), f = st.form, err = fm.querySelector('.cb-ferr');
    var ev = cleanEv({ id: f.id, date: String(fm.elements.date.value).replace(/-/g, ''), title: fm.elements.title.value, repeat: fm.elements.repeat.value, type: fm.elements.type.value });
    if (!ev) { err.textContent = '날짜와 내용을 확인해 주세요.'; return; }
    var list = listFor(lab).slice();
    if (!f.id && list.length >= MAXCLS) { err.textContent = '일정이 너무 많아요. 지난 일정을 지워 주세요.'; return; }
    var i = list.map(function (x) { return x.id; }).indexOf(f.id);
    if (i >= 0) list[i] = ev; else list.push(ev);
    store.byClass[lab] = list; st.form = null; st.sel = ev.date;
    var d = pd(ev.date); if (st.mode === 'month') st.cur = new Date(d.getFullYear(), d.getMonth(), 1); else st.cur = d;
    done('저장했어요.', i >= 0 ? 'class_edit' : 'class_add');
    fetchData();
  }

  function exportFile() {
    var lab = label(), data = { app: 'jm-calboard', v: 1, cls: lab, at: new Date().toISOString(), events: listFor(lab) };
    try {
      var blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = '우리반일정_' + lab + '_' + ymd(C.now()) + '.json'; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      st.msg = '백업 파일을 내려받았어요.'; usage('backup_export');
    } catch (e) { st.msg = '백업 파일을 만들지 못했어요.'; }
    paint();
  }
  function importPick() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json'; inp.style.display = 'none'; document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; inp.remove(); if (!f) { paint(); return; }
      var r = new FileReader();
      r.onload = function () {
        try {
          var j = JSON.parse(String(r.result)); if (!j || j.app !== 'jm-calboard' || !Array.isArray(j.events)) throw new Error('bad');
          var lab = label(), list = listFor(lab).slice(), added = 0;
          j.events.slice(0, MAXCLS).forEach(function (x) { var ev = cleanEv(Object.assign({}, x, { id: '' })); if (!ev) return; if (list.some(function (y) { return y.date === ev.date && y.title === ev.title && y.repeat === ev.repeat; })) return; if (list.length < MAXCLS) { list.push(ev); added++; } });
          store.byClass[lab] = list; done(added + '개를 불러왔어요.', 'backup_import'); fetchData();
        } catch (e) { st.msg = '이 파일은 불러올 수 없어요. 상황판에서 만든 백업 파일(.json)인지 확인해 주세요.'; paint(); }
      };
      r.onerror = function () { st.msg = '파일을 읽지 못했어요.'; paint(); };
      r.readAsText(f);
    });
    inp.click();
  }

  g.JMCalBoard = { open: open, _store: function () { return store; }, _init: init };
})(window);
