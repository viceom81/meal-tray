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
  var SCH_SUF = (g.JMSchool && !g.JMSchool.isDefault && /^[a-z0-9_-]{1,24}$/.test(g.JMSchool.id)) ? '-' + g.JMSchool.id : ''; // 정문이 아닌 학교는 IndexedDB 도 따로(같은 브라우저에서 학교 자료가 섞이지 않게)
  var LS_M = 'jm-weather.myevents.v1', LS = 'jm-weather.calhide.v1', IDB = 'jm-weather-calhide' + SCH_SUF, LS_SCH = 'jm-weather.calboard.school.v1', SS_ADM = 'jm-weather.adm.until';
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
  function idbOp(put, k) {
    k = k || 'store';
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
            if (put) { os.put(put, k); tx.oncomplete = function () { db.close(); res(true); }; tx.onerror = tx.onabort = function () { db.close(); res(null); }; }
            else { var q = os.get(k); q.onsuccess = function () { db.close(); res(q.result || null); }; q.onerror = function () { db.close(); res(null); }; }
          } catch (e) { try { db.close(); } catch (x) {} res(null); }
        };
      } catch (e) { res(null); }
    });
  }
  function fire() { try { document.dispatchEvent(new CustomEvent('jm-calhide-change')); } catch (e) {} }
  // 처음 읽기: 동기로 localStorage(전광판이 바로 쓸 수 있게) → 비동기로 IndexedDB 와 비교해 더 나중에 저장한 쪽
  var a0 = lsRead(); if (a0) st = a0;
  var mine = { v: 1, at: 0, items: [] }; // 「내가 추가한 일정」(아래 2-2)
  var a1 = mLsRead(); if (a1) mine = a1;
  function init() {
    if (ready) return ready;
    ready = Promise.all([idbOp(null), idbOp(null, 'mine')]).then(function (r) {
      var b = r[0] ? clean(r[0]) : null, m = r[1] ? cleanMineStore(r[1]) : null;
      if (b && b.at > st.at) { st = b; lsWrite(); fire(); }
      else if (!b && (st.items.length || st.at)) idbOp(st); // localStorage 에만 있으면 IndexedDB 에도 적어 둬요
      if (m && m.at > mine.at) { mine = m; mLsWrite(); fire(); }
      else if (!m && (mine.items.length || mine.at)) idbOp(mine, 'mine');
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(function (ok) { persisted = ok; }, function () {}); } catch (e) {}
      return st;
    }).catch(function () { return st; });
    return ready;
  }
  function save() { st.at = Date.now(); var a = lsWrite(); return idbOp(st).then(function (b) { fire(); return !!(a || b); }); }

  /* ───────── 숨김 판정 ───────── */
  // 같은 행사인지(이름 비교): 띄어쓰기·꾸밈말(특수학교·찾아가는·안전 …)을 빼고 견줘요 → 「지진교육」「지진 안전교육」「특수학교 찾아가는 지진교육」은 같은 행사
  var GEN = /(특수학교|초등학교|찾아가는|찾아오는|전교생|학교|전체|전교|우리|안전|행사|방송|실시|운영|및|의)/g;
  function core(s) { return key(s).replace(GEN, ''); }
  function same(a, b) {
    var x = key(a), y = key(b); if (!x || !y) return false;
    if (x === y) return true;
    if (x.length >= 4 && y.length >= 4 && (x.indexOf(y) >= 0 || y.indexOf(x) >= 0)) return true;
    var cx = core(a), cy = core(b);
    return cx.length >= 3 && cy.length >= 3 && (cx === cy || cx.indexOf(cy) >= 0 || cy.indexOf(cx) >= 0);
  }
  function nameEq(a, b) { return same(a, b); }
  function overlap(a, b) { return a.start <= (b.end || b.start) && (a.end || a.start) >= b.start; }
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
  function isHidden(it, where, day) { if (!it || it.src === 'class' || it.src === 'class0' || it.src === 'mine') return false; if (where && !on(where)) return false; return !!match(it.name, it.start, it.end, day); }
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
    return (items || []).filter(function (it) { return it.mine || !match(it.title || it.text, it.start, it.end || it.start, ''); });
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


  /* ───────── 2-2) 내가 추가한 일정(관리 화면 「일정 관리」) — 이 기기에만 저장 ─────────
   * 항목: { id, name, start:'YYYYMMDD', end, time:'HH:MM'(선택), show:{led,cal,board}, ahead:전광판에 며칠 전부터(0~30, 기본 3), type }
   * 저장: localStorage + IndexedDB 두 곳(앱을 껐다 켜도·새 판으로 바뀌어도 남아요). 서버·공개 저장소로는 아무것도 보내지 않아요.
   * 행사 방송(Zoom 링크·설치/철거 시각)은 EventBroadcast 의 이 기기 저장소에 id 'm_<id>_<날짜>' 로 따로 적어요(링크가 이 파일에 안 섞이게). */
  function validYmd(x) { if (!/^\d{8}$/.test(x || '')) return false; var d = pd(x); return !isNaN(d) && ymd(d) === x; }
  function cleanMine(x) {
    if (!x || !validYmd(x.start)) return null;
    var name = String(x.name || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); if (!name) return null;
    var end = validYmd(x.end) && x.end >= x.start ? x.end : x.start, sh = x.show && typeof x.show === 'object' ? x.show : {};
    var ah = Math.max(0, Math.min(30, Math.round(+x.ahead))); if (isNaN(ah)) ah = 3;
    return { id: /^[\w-]{3,40}$/.test(x.id || '') ? x.id : 'e' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
      name: name, start: x.start, end: end, time: /^\d{1,2}:\d{2}$/.test(x.time || '') ? x.time : '',
      show: { led: sh.led !== false, cal: sh.cal !== false, board: !!sh.board }, ahead: ah, type: classifyName(name) };
  }
  function cleanMineStore(j) {
    var o = { v: 1, at: 0, items: [] }; if (!j || typeof j !== 'object') return o; o.at = +j.at || 0;
    (Array.isArray(j.items) ? j.items : []).forEach(function (x) { var c = cleanMine(x); if (c && o.items.length < MAX && !o.items.some(function (y) { return y.id === c.id; })) o.items.push(c); });
    return o;
  }
  function mLsRead() { try { var j = JSON.parse(localStorage.getItem(LS_M) || 'null'); return j ? cleanMineStore(j) : null; } catch (e) { return null; } }
  function mLsWrite() { try { localStorage.setItem(LS_M, JSON.stringify(mine)); return true; } catch (e) { return false; } }
  function mSave() { mine.at = Date.now(); var a = mLsWrite(); return idbOp(mine, 'mine').then(function (b) { fire(); return !!(a || b); }); }
  function mineList() { return mine.items.slice().sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : (a.time || '') < (b.time || '') ? -1 : 1; }); }
  function mineGet(id) { return mine.items.filter(function (x) { return x.id === id; })[0] || null; }
  function mineSave(ev) { // → Promise<{ ok, id }>  (id 가 있으면 고치기)
    var c = cleanMine(ev); if (!c) return Promise.resolve({ ok: false });
    var i = -1; mine.items.forEach(function (y, k) { if (y.id === c.id) i = k; });
    if (i >= 0) mine.items[i] = c; else if (mine.items.length < MAX) mine.items.push(c); else return Promise.resolve({ ok: false });
    return mSave().then(function (ok) { return { ok: ok, id: c.id }; });
  }
  function mineDelete(id) { mine.items = mine.items.filter(function (y) { return y.id !== id; }); return mSave(); }

  // 전광판 말투: '○○이 있어요 · 오전 10시'  (날·절·방학은 '○○이에요')
  function batch(w) { var c = String(w).trim().slice(-1).charCodeAt(0); if (c < 0xAC00 || c > 0xD7A3) return /[136780lmnr]$/i.test(w); return (c - 0xAC00) % 28 !== 0; }
  function timeText(t) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return '';
    var h = +m[1], mi = +m[2], ap = h < 12 ? '오전 ' : '오후 ', h12 = h % 12 || 12;
    return ap + h12 + '시' + (mi ? ' ' + mi + '분' : '');
  }
  function ledBody(name, time) {
    var n = String(name).trim(), off = /(날|절|방학)$/.test(n), t = timeText(time);
    return n + (off ? (batch(n) ? '이에요' : '예요') : (batch(n) ? '이' : '가') + ' 있어요') + (t ? ' · ' + t : '');
  }
  function dayDiff(a, b) { return Math.round((pd(b) - pd(a)) / 86400000); }
  function ledLine(startYmd, name, time, todayYmd) { // 전광판에 실제로 흐르는 문장(js/notices.js studentLine 과 같은 규칙)
    var d = startYmd <= todayYmd ? 0 : dayDiff(todayYmd, startYmd), body = ledBody(name, time);
    if (d <= 0) return '오늘 ' + body; if (d === 1) return '내일 ' + body;
    var m = pd(startYmd); return (m.getMonth() + 1) + '월 ' + m.getDate() + '일 ' + ['일', '월', '화', '수', '목', '금', '토'][m.getDay()] + '요일 ' + body;
  }
  // 전광판(app.js buildLed)에 보탤 줄: 오늘이 [시작일-ahead, 끝일] 안일 때
  function ledNotices(now) {
    var t = ymd(now || new Date()), out = [];
    mine.items.forEach(function (e) {
      if (!e.show.led || e.end < t) return;
      var d = e.start <= t ? 0 : dayDiff(t, e.start); if (d > e.ahead) return;
      out.push({ start: e.start, end: e.end, title: e.name, text: (d <= 0 ? '오늘 ' : '') + ledBody(e.name, e.time), mine: true, static: true });
    });
    return out;
  }
  // 전광판 줄 하나로 합치기: 내가 넣은 것이 먼저, 같은 날·같은 행사(이름이 조금 달라도)는 하나만
  function mergeNotices(items, mineItems) {
    var out = [];
    (mineItems || []).concat(items || []).forEach(function (it) {
      var nm = it.title || it.text, s = it.start, e = it.end || it.start;
      if (out.some(function (o) { return o.start <= e && (o.end || o.start) >= s && same(o.title || o.text, nm); })) return;
      out.push(it);
    });
    return out;
  }
  function mineCal() {
    return mine.items.filter(function (e) { return e.show.cal; }).map(function (e) { return { start: e.start, end: e.end, name: e.name, type: classifyName(e.name), src: 'mine', id: e.id, time: e.time }; });
  }
  // 학교 일정 목록 합치기(같은 행사는 하나): 내가 넣은 것 > 저장소·시트
  function dedupeSchool(list) {
    var out = [];
    list.forEach(function (x) { if (!out.some(function (o) { return o.src !== 'teacher' && x.src !== 'teacher' && overlap(o, x) && same(o.name, x.name); })) out.push(x); });
    return out;
  }
  function schoolItems(now, opt) { return schoolItemsRaw(now, opt).then(function (list) { return dedupeSchool(mineCal().concat(list)); }); }

  /* ───────── 백업: 숨김 + 내가 추가한 일정(+ 행사 방송 안내판) 한 파일 ───────── */
  function exportAll(boards) { return JSON.stringify({ app: 'jm-schedule', v: 2, at: new Date().toISOString(), note: '이 기기의 일정 백업이에요. 행사 방송 링크(줌 등)가 들어 있을 수 있으니 공개된 곳에 올리지 마세요.', hide: { scope: st.scope, items: st.items }, mine: mine.items, boards: boards || [] }, null, 1); }
  function importAll(text) { // → Promise<{ ok, hidden, mine, boards:[…] }>  — 합쳐서 넣어요(있던 것은 그대로, 같은 id 는 가져온 것으로)
    var j; try { j = JSON.parse(text); } catch (e) { return Promise.resolve({ ok: false }); }
    if (j && j.app === 'jm-calhide') return importJson(text).then(function (r) { return { ok: r.ok, hidden: r.added || 0, mine: 0, boards: [] }; });
    if (!j || j.app !== 'jm-schedule') return Promise.resolve({ ok: false });
    var hc = clean({ items: (j.hide || {}).items, scope: (j.hide || {}).scope }), hAdd = 0, mAdd = 0;
    hc.items.forEach(function (x) { if (!st.items.some(function (y) { return y.t === x.t && y.d === x.d && key(y.n) === key(x.n); }) && st.items.length < MAX) { st.items.push(x); hAdd++; } });
    if (j.hide && j.hide.scope) st.scope = hc.scope;
    cleanMineStore({ items: j.mine }).items.forEach(function (x) { var k = -1; mine.items.forEach(function (y, i) { if (y.id === x.id) k = i; }); if (k >= 0) mine.items[k] = x; else if (mine.items.length < MAX) { mine.items.push(x); mAdd++; } });
    return save().then(function () { return mSave(); }).then(function (ok) { return { ok: ok, hidden: hAdd, mine: mAdd, boards: Array.isArray(j.boards) ? j.boards : [] }; });
  }

  /* ───────── 학교 일정(나이스 밖) 모으기: 저장소 행사 · 학교 기념일 · 선생님 안내 시트 ───────── */
  function classifyName(n) { return g.JMCalData ? JMCalData.classify(n, '') : 'event'; }
  var schCache = null;
  function staticItems(now) {
    var C = cfg(), out = [], y = now.getFullYear(), N = (C.notices && C.notices.staticItems) || [];
    N.forEach(function (e) { if (e && e.start && e.title) out.push({ start: e.start, end: e.end || e.start, name: e.title, type: classifyName(e.title), src: 'school', via: 'repo' }); });
    (C.calendarDays || []).forEach(function (e) { // { date:'YYYYMMDD' 또는 'MMDD'(해마다), title, type }
      if (!e || !e.title) return;
      [y - 1, y, y + 1].forEach(function (yy) {
        var d = /^\d{8}$/.test(e.date) ? e.date : (/^\d{4}$/.test(e.date) ? yy + e.date : '');
        if (d && (!/^\d{8}$/.test(e.date) || yy === y)) out.push({ start: d, end: e.end || d, name: e.title, type: TYPES_OK(e.type) ? e.type : 'anniv', src: 'school', via: 'repo', ledOff: true });
      });
    });
    return out;
  }
  function TYPES_OK(t) { return ['holiday', 'closure', 'vacation', 'ceremony', 'festival', 'christmas', 'fieldtrip', 'show', 'sports', 'birthday', 'event', 'anniv', 'exam', 'etc'].indexOf(t) >= 0; }
  // → Promise<[{start,end,name,type,src}]>  — 못 받아도 저장소 행사는 늘 있어요. 실패하면 마지막으로 받은 시트 안내를 써요.
  function schoolItemsRaw(now, opt) {
    var out = staticItems(now), N = g.Notices;
    if (isMock() || !N || !N.apiUrl || !N.apiUrl()) return Promise.resolve(out);
    var v = N.view(), k = N.apiUrl() + '|' + v.mode + '|' + v.course, force = opt && opt.force;
    function conv(items) {
      (items || []).forEach(function (it) {
        if (!it || !/^\d{8}$/.test(it.start || '')) return;
        var end = /^\d{8}$/.test(it.end || '') ? it.end : it.start, nm = it.title || it.text;
        if (nm) out.push({ start: it.start, end: end, name: String(nm), type: classifyName(nm), src: 'school', via: 'sheet' });
        if (v.mode === 'teacher' && it.teacherText) out.push({ start: it.start, end: end, name: String(it.teacherText), type: 'event', src: 'teacher' });
      });
      return out;
    }
    if (!force && schCache && schCache.k === k && Date.now() - schCache.at < 30 * 60000) return Promise.resolve(conv(schCache.items));
    var c = null; try { c = JSON.parse(localStorage.getItem(LS_SCH) || 'null'); } catch (e) {}
    if (!force && c && c.k === k && Date.now() - c.at < 30 * 60000) { schCache = c; return Promise.resolve(conv(c.items)); }
    var p = { mode: v.mode, course: v.course, days: 400 };
    if (v.mode === 'teacher') { try { p.pin = (g.Notices && g.Notices.teacherPin) ? g.Notices.teacherPin() : ''; } catch (e) {} }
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
    init: init, isMock: isMock, schoolItems: schoolItems, schoolItemsRaw: schoolItemsRaw, same: same, overlap: overlap,
    mineList: mineList, mineGet: mineGet, mineSave: mineSave, mineDelete: mineDelete, ledNotices: ledNotices, mergeNotices: mergeNotices, ledLine: ledLine, ledBody: ledBody, timeText: timeText,
    exportAll: exportAll, importAll: importAll, classifyName: classifyName, staticItems: staticItems, mockInfo: mockInfo,
    isHidden: isHidden, filterMap: filterMap, filterNews: filterNews, filterNotices: filterNotices, match: match,
    hideEvent: hideEvent, hideDay: hideDay, restore: restore, restoreAll: restoreAll, list: list, count: hiddenCount,
    scope: scope, setScope: setScope, adminOpen: adminOpen, exportJson: exportJson, importJson: importJson,
    persisted: function () { return persisted; }, _state: function () { return st; }
  };
  init();
})(window);
