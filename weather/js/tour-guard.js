/*
 * tour-guard.js — 「둘러보기 모드」(외부인 둘러보기) 저장 막기 · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------
 * 공유 주소: …/weather/?tour=1 (또는 ?guest). 이 주소로 들어오면 그 탭(세션) 동안 둘러보기예요.
 *   주소창에서 ?tour=1 을 지워도 같은 탭이면 이어져요(sessionStorage 'jm-tour' = '1' 한 칸).
 * 이 파일은 각 페이지 <head> 맨 앞에서 다른 어떤 스크립트보다 먼저 돌아요(상황판·급식·급식판·시간표·달력·달력 인쇄·학습지).
 *   둘러보기면 window.localStorage · window.sessionStorage · window.indexedDB 를 '둘러보기 보관함'으로 바꿔 끼워요.
 *   - 읽기: 둘러보기 보관함에서만(처음에는 깨끗한 기본값 + 예시 반 초6-1). 이 기기에 원래 있던 설정(반·개발자 모드·하루 열기 …)은 읽지도 바꾸지도 않아요.
 *   - 쓰기·지우기: 둘러보기 보관함에만. 보관함은 이 탭의 sessionStorage 한 칸('jm-tour.store')에 사본을 둬서
 *     같은 탭의 다른 페이지(급식판·시간표·달력 창)와 이어져요. 상황판을 새로고침하면 처음으로 돌아가요.
 *   - IndexedDB(달력 숨김·동요 파일·급식 사진): 둘러보기에서는 열리지 않아요(각 기능은 원래 '저장 못 함' 길로 가요).
 *   - 끝내기(JMTour.end) 또는 탭 닫기 → 'jm-tour'·'jm-tour.store' 가 사라져 흔적이 없어요.
 * 예외 한 칸(통계): 'jm-tour.visit'(localStorage) = 「YYYYMMDD:무작위」 — 같은 브라우저가 같은 날 여러 번 와도 외부인 1명으로 세려고
 *   날짜 표시 하나만 진짜 저장소에 남겨요(js/tour.js 만 씀, 이름·반 없음).
 * 끝 화면: ?tour=done → 'jm-tour' 를 지우고 「둘러보기를 마쳤어요」만 보여 줘요(상황판 코드는 돌지 않아요).
 */
(function () {
  'use strict';
  var W = window, L = location, RS = null, RL = null;
  try { RS = W.sessionStorage; } catch (e) {}
  try { RL = W.localStorage; } catch (e) {}
  var FLAG = 'jm-tour', STORE = 'jm-tour.store', MARK = 'jm-tour.visit';
  var q = null; try { q = new URLSearchParams(L.search); } catch (e) {}
  var p = q ? q.get('tour') : null;
  if (p == null && q && q.has('guest')) p = q.get('guest') || '1';
  var isBoard = /\/weather\/(index\.html)?$/.test(L.pathname);
  function rsGet(k) { try { return RS ? RS.getItem(k) : null; } catch (e) { return null; } }
  function rsSet(k, v) { try { if (RS) { if (v == null) RS.removeItem(k); else RS.setItem(k, v); } } catch (e) {} }

  // ───── 끝·끄기 ─────
  if (p === 'done' || p === '0' || p === 'off') {
    rsSet(FLAG, null); rsSet(STORE, null);
    W.JMTour = { on: false, ended: p === 'done' };
    if (p === 'done' && isBoard) endScreen();
    return;
  }
  var on = p != null || rsGet(FLAG) === '1';
  if (!on) { W.JMTour = { on: false }; return; }
  rsSet(FLAG, '1');

  // ───── 둘러보기 보관함 ─────
  function navType() { try { var n = performance.getEntriesByType('navigation')[0]; return n ? n.type : ''; } catch (e) { return ''; } }
  // 처음 값: 깨끗한 기기 + 예시 반(초6-1). 실제 반 이름으로 기록되지는 않아요(통계는 js/tour.js 의 외부인 방문 1회만).
  function seeds() {
    return {
      'jm-weather.tt.class': JSON.stringify({ course: '초등', grade: 6, classNo: 1, nickname: '' }),
      'jm-weather.user.v1': JSON.stringify({ v: 1, type: 'homeroom', at: 0 }),
      'jm-weather.tt.nudgeSkipped': '1'
    };
  }
  function makeStore() {
    var d = null;
    try { d = JSON.parse(rsGet(STORE) || 'null'); } catch (e) { d = null; }
    if (!d || typeof d !== 'object' || d.v !== 1 || !d.ls || typeof d.ls !== 'object') d = null;
    var nt = navType(), top = W.top === W;
    // 새로 시작: 보관함이 없을 때 · 공유 주소(?tour)를 새로 열었을 때 · 상황판을 새로고침했을 때
    if (!d || (isBoard && top && (nt === 'reload' || (p != null && nt !== 'back_forward')))) d = { v: 1, t: Date.now(), ls: seeds(), ss: (d && d.ss) || {} };
    if (!d.ss || typeof d.ss !== 'object') d.ss = {};
    var S = { d: d, wins: [] };
    S.save = function () { try { RS.setItem(STORE, JSON.stringify(S.d)); } catch (e) {} };
    // 같은 보관함을 쓰는 다른 창(상황판 ↔ 급식판 창)에 storage 이벤트를 보내요(진짜 저장소처럼)
    S.emit = function (part, key, oldV, newV, from) {
      if (part !== 'ls') return;
      S.wins = S.wins.filter(function (w) { try { return !w.closed && w.document; } catch (e) { return false; } });
      S.wins.forEach(function (w) {
        if (w === from) return;
        setTimeout(function () { try { w.dispatchEvent(new w.StorageEvent('storage', { key: key, oldValue: oldV, newValue: newV, url: from.location.href })); } catch (e) {} }, 0);
      });
    };
    S.save();
    return S;
  }
  var S = null;
  try { var P = W.parent; if (P !== W && P.__jmTourStore && P.__jmTourStore.d) S = P.__jmTourStore; } catch (e) {}  // 상황판 안의 창: 상황판과 같은 보관함
  if (!S) S = makeStore();
  S.wins.push(W);
  try { Object.defineProperty(W, '__jmTourStore', { value: S, configurable: true }); } catch (e) { W.__jmTourStore = S; }

  function has(m, k) { return Object.prototype.hasOwnProperty.call(m, k); }
  function makeStorage(part) {
    var api = {
      getItem: function (k) { var m = S.d[part]; k = String(k); return has(m, k) ? m[k] : null; },
      setItem: function (k, v) { var m = S.d[part]; k = String(k); v = String(v); var o = has(m, k) ? m[k] : null; m[k] = v; S.save(); if (o !== v) S.emit(part, k, o, v, W); },
      removeItem: function (k) { var m = S.d[part]; k = String(k); if (!has(m, k)) return; var o = m[k]; delete m[k]; S.save(); S.emit(part, k, o, null, W); },
      clear: function () { S.d[part] = {}; S.save(); S.emit(part, null, null, null, W); },
      key: function (i) { var ks = Object.keys(S.d[part]); i = Math.floor(+i); return i >= 0 && i < ks.length ? ks[i] : null; }
    };
    Object.defineProperty(api, 'length', { get: function () { return Object.keys(S.d[part]).length; }, configurable: true });
    return new Proxy(api, {
      get: function (t, k) { if (k in t) return t[k]; if (typeof k === 'string' && has(S.d[part], k)) return S.d[part][k]; return undefined; },
      set: function (t, k, v) { if (k in t) return true; t.setItem(k, v); return true; },
      deleteProperty: function (t, k) { t.removeItem(k); return true; },
      has: function (t, k) { return (k in t) || (typeof k === 'string' && has(S.d[part], k)); },
      ownKeys: function () { return Object.keys(S.d[part]); },
      getOwnPropertyDescriptor: function (t, k) { if (typeof k === 'string' && has(S.d[part], k)) return { value: S.d[part][k], writable: true, enumerable: true, configurable: true }; return undefined; }
    });
  }
  // IndexedDB: 열기 요청은 곧바로 '실패'로 끝나요(각 기능은 저장 못 함 길로)
  function failReq() {
    var r = { result: undefined, error: null, readyState: 'pending', source: null, transaction: null, onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null,
      addEventListener: function (t, f) { if (t === 'error') r._e = f; }, removeEventListener: function () {}, dispatchEvent: function () { return true; } };
    setTimeout(function () {
      r.readyState = 'done';
      try { r.error = new DOMException('둘러보기에서는 이 기기에 저장하지 않아요', 'InvalidStateError'); } catch (e) { r.error = new Error('tour'); }
      var ev = { type: 'error', target: r, currentTarget: r, preventDefault: function () {}, stopPropagation: function () {} };
      try { if (typeof r.onerror === 'function') r.onerror(ev); } catch (e) {}
      try { if (typeof r._e === 'function') r._e(ev); } catch (e) {}
    }, 0);
    return r;
  }
  var IDB = { open: failReq, deleteDatabase: failReq, databases: function () { return Promise.resolve([]); }, cmp: function () { return 0; } };

  function def(name, val) {
    try { Object.defineProperty(W, name, { configurable: true, enumerable: true, get: function () { return val; }, set: function () {} }); } catch (e) { return false; }
    try { return W[name] === val; } catch (e) { return false; }
  }
  var LS = makeStorage('ls'), SS = makeStorage('ss');
  var okAll = def('localStorage', LS) & def('sessionStorage', SS) & def('indexedDB', IDB);
  if (!okAll) { // 바꿔 끼우지 못하는 브라우저: 선생님 설정이 보이거나 바뀌지 않게 여기서 멈춰요
    try { document.documentElement.style.background = '#cfe3ee'; document.write('<p style="font:24px sans-serif;padding:24px">이 브라우저에서는 둘러보기를 열 수 없어요.</p><plaintext style="display:none">'); } catch (e) {}
    return;
  }

  function boardUrl(qs) { var u = new URL(isBoard ? './' : (/\/weather\//.test(L.pathname) ? '../' : (/\/(tray|timetable|calendar)\//.test(L.pathname) ? '../weather/' : 'weather/')), L.href); return u.href.split('?')[0] + (qs || ''); }
  W.JMTour = {
    on: true,
    since: S.d.t || 0,
    /** 둘러보기 끝내기: 보관함·표시를 지우고 끝 화면으로(상황판 코드는 다시 돌지 않아요) */
    end: function () { rsSet(FLAG, null); rsSet(STORE, null); try { (W.top || W).location.replace(boardUrl('?tour=done')); } catch (e) { L.replace(boardUrl('?tour=done')); } },
    /** 같은 날 다시 와도 1명: 진짜 저장소의 날짜 표시 한 칸만(js/tour.js) */
    mark: { get: function () { try { return RL ? RL.getItem(MARK) : null; } catch (e) { return null; } }, set: function (v) { try { if (RL) RL.setItem(MARK, String(v)); } catch (e) {} } },
    boardUrl: boardUrl
  };

  // ───── 끝 화면(?tour=done) ─────
  function endScreen() {
    var again = L.href.split('?')[0] + '?tour=1';
    try {
      document.documentElement.style.background = '#e9f3f9';
      document.write('<style>html,body{margin:0;height:100%;background:#e9f3f9}body{display:flex;align-items:center;justify-content:center;font-family:"Jua","Noto Sans KR","Malgun Gothic",sans-serif;color:#17324a}' +
        '.te{background:#fff;border-radius:28px;box-shadow:0 18px 50px rgba(23,50,74,.16);padding:40px 48px;max-width:560px;width:calc(100% - 48px);box-sizing:border-box;text-align:center}' +
        '.te img{width:132px;height:auto}.te h1{font-size:34px;margin:10px 0 8px}.te p{font-size:20px;line-height:1.55;margin:6px 0;color:#3c5a73}' +
        '.te a{display:inline-block;margin:22px 8px 0;padding:14px 26px;border-radius:999px;background:#2f6f9f;color:#fff;text-decoration:none;font-size:21px}.te a.g{background:#eef4f8;color:#2f6f9f}</style>' +
        '<div class="te" role="status"><img src="img/mascot/mascot_idle.png" alt=""><h1>둘러보기를 마쳤어요</h1><p>둘러보면서 바꾼 것은 모두 지웠어요.<br>이 기기에는 아무것도 남지 않았어요.</p><p>이제 이 탭을 닫아도 돼요.</p>' +
        '<a href="' + again + '">다시 둘러보기</a><a class="g" href="./">상황판 첫 화면</a></div><plaintext style="display:none">');
    } catch (e) {}
  }
})();
