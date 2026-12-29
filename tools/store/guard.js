/* 창고 문지기: 공동 창고의 모든 화면에서 가장 먼저 돌아요(tools/store/build.mjs 가 넣어요. 지금의 정문·배봉초 주소에는 없어요).
 *  ① 학교 설정 카드는 창고에 없어요. 학교 집(tools/store/house.html)이 창 이름(window.name)으로 건네준 카드만 써요.
 *     카드가 없으면 어느 학교로도 열지 않고 안내만 해요(정문으로 가지 않아요).
 *  ② 연습용 학교(card.practice)는 교실 서버·나이스에 아무것도 보내지 않고 연습용 답을 써요.
 *  ③ 브라우저 보관함: 서비스 워커는 쓰지 않아요. 새 창(학습지)은 연 화면의 저장 칸을 그대로 써요. */
(function (W) {
  'use strict';
  var BUILD = /*__BUILD__*/'', MARK = 'jmhouse:';
  function read(w) { try { return w && w !== W && w.JM_HOUSE ? w.JM_HOUSE : null; } catch (e) { return null; } } // 다른 주소의 창은 못 읽어요
  function clean(c) {
    if (!c || typeof c !== 'object' || !/^[a-z][a-z0-9]{1,23}$/.test(c.id || '') || c.id === 'jeongmun' || !c.name) return null;
    c.storagePrefix = 'jm.sch.' + c.id + ':' + (c.practice && c.realNeis && !c.home && /^\d{7}$/.test(c.code) ? c.code + ':' : ''); return c; // 저장 칸 이름은 카드가 정하지 못해요. 연습용 학교에서 진짜 학교를 고르면 칸도 나눠요(연습용 급식·소식이 남아 섞이지 않게)
  }
  var card = null, from = read(W.parent) || read(W.opener);
  try { if (String(W.name).indexOf(MARK) === 0) card = clean(JSON.parse(W.name.slice(MARK.length))); } catch (e) {}
  if (!card && from) card = from.card;
  if (!card) {
    W.document.write('<body style="margin:0;height:100vh;display:grid;place-content:center;text-align:center;background:#f4f4f2;color:#17263a;font:26px/1.6 sans-serif"><p>어느 학교인지 모르겠어요.<br>우리 학교 상황판 주소로 들어와 주세요.</p><plaintext style="display:none">');
    return;
  }
  // 상황판이 뜨는 중에 파일을 못 받았으면(새 판이 퍼지는 몇 초, 끊긴 인터넷) 그 파일만 새로 받아 두고 다시 열어요. 5분에 두 번까지만
  var top1 = W.parent !== W && !read(W.parent), lost = [], tell = function (t) { if (top1) W.parent.postMessage({ type: t, build: BUILD }, '*'); };
  tell('jm-store-alive');
  if (top1) W.document.addEventListener('error', function (e) {
    var t = e.target, u = t && (t.tagName === 'SCRIPT' ? t.src : t.tagName === 'LINK' && t.rel === 'stylesheet' ? t.href : '');
    if (u && u.indexOf(W.location.origin + '/') === 0 && lost.indexOf(u) < 0) lost.push(u);
  }, true);
  function heal(giveUp) { // 다시 받아 보니 정말 없는 파일뿐이면 다시 열지 않아요
    var K = 'jm.store.heal', now = Date.now(), r = [];
    try { r = (JSON.parse(W.sessionStorage.getItem(K)) || []).filter(function (t) { return now - t < 300000; }); } catch (e) {}
    if (r.length >= 2) { giveUp(); return; }
    Promise.all(lost.map(function (u) { return W.fetch(u, { cache: 'reload' }).then(function (x) { return x.arrayBuffer().then(function () { return x.ok; }); }).catch(function () { return false; }); })).then(function (ok) {
      if (ok.indexOf(true) < 0) { giveUp(); return; }
      try { W.sessionStorage.setItem(K, JSON.stringify(r.concat(now))); } catch (e) { giveUp(); return; } // 셀 수 없으면 되풀이될 수 있어서 다시 열지 않아요
      W.setTimeout(function () { W.location.reload(); }, 1000 * r.length);
    });
  }
  var raw = {}; ['localStorage', 'sessionStorage'].forEach(function (k) {
    try { raw[k] = from && !(W.parent !== W && read(W.parent)) ? from.raw[k] : W[k]; if (raw[k] !== W[k]) { var v = raw[k]; Object.defineProperty(W, k, { configurable: true, enumerable: true, get: function () { return v; } }); } } catch (e) { var m = {}; // 브라우저가 다른 사이트 저장을 막으면(쿠키 차단 설정): 화면은 열리고, 고른 반은 창을 닫으면 잊어요
      raw[k] = { getItem: function (x) { return Object.prototype.hasOwnProperty.call(m, x) ? m[x] : null; }, setItem: function (x, y) { m[x] = String(y); }, removeItem: function (x) { delete m[x]; }, clear: function () { m = {}; }, key: function (i) { return Object.keys(m)[i] || null; }, get length() { return Object.keys(m).length; } };
      Object.defineProperty(W, k, { configurable: true, enumerable: true, get: function () { return raw[k]; } }); }
  });
  W.JM_HOUSE = { card: card, raw: raw };
  (W.JM_SCHOOLS = W.JM_SCHOOLS || {})[card.id] = JSON.parse(JSON.stringify(card));

  // 주소의 학교 이름표는 늘 카드의 학교로
  var q = new URLSearchParams(W.location.search);
  if (q.get('school') !== card.id) { q.set('school', card.id); W.history.replaceState(W.history.state, '', W.location.pathname + '?' + q.toString() + W.location.hash); }

  // 하루 한 번 만들어 두는 학사일정 파일이 따로 있는 학교(배봉초)는 그 주소에서 받아요. 없거나 늦으면 예전처럼 나이스에서 바로 받아요
  if (card.schedule) (function () { var f = W.fetch.bind(W), at = 'data/schedule/' + card.id + '.json'; W.fetch = function (x, o) { return f(x === at ? card.schedule : x, o); }; })();

  // ② 연습용 학교: 바깥 요청
  //    학교 설정 창에서 학교를 골랐으면(realNeis) 급식·시간표·학사일정만 나이스에서 진짜로 받아요. 교실 서버는 그래도 막아요.
  if (card.practice) (function () {
  var LUNCH = ['쌀밥<br/>미역국<br/>불고기<br/>시금치나물<br/>배추김치<br/>사과', '보리밥<br/>된장국<br/>생선구이<br/>콩나물무침<br/>깍두기<br/>귤', '카레라이스<br/>달걀국<br/>돈가스<br/>오이무침<br/>배추김치<br/>요구르트', '잡곡밥<br/>콩나물국<br/>닭갈비<br/>감자조림<br/>배추김치<br/>바나나', '비빔밥<br/>유부장국<br/>떡볶이<br/>단무지<br/>배추김치<br/>우유'];
  var SUBJ = ['국어', '수학', '사회', '과학', '음악', '미술', '체육'];
  var toD = function (s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); };
  var toS = function (d) { return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); };
  function days(a, b) { if (!a || a.length < 8) return []; var out = [], d = toD(a), e = toD(b && b.length >= 8 ? b : a); while (d <= e && out.length < 400) { if (d.getDay() % 6) out.push(new Date(d)); d.setDate(d.getDate() + 1); } return out; }
  function neis(u) {
    var p = u.searchParams, ep = u.pathname.split('/').pop(), rows = [];
    if (ep === 'mealServiceDietInfo') days(p.get('MLSV_FROM_YMD') || p.get('MLSV_YMD'), p.get('MLSV_TO_YMD')).forEach(function (d) {
      rows.push({ MLSV_YMD: toS(d), MMEAL_SC_CODE: '2', MMEAL_SC_NM: '중식', DDISH_NM: LUNCH[d.getDay() - 1], CAL_INFO: '700.0 Kcal', ORPLC_INFO: '', NTR_INFO: '', SCHUL_NM: '연습용' });
    });
    else if (ep === 'classInfo') [1, 2].forEach(function (n) { rows.push({ GRADE: p.get('GRADE'), CLASS_NM: String(n) }); });
    else if (/Timetable$/.test(ep)) days(p.get('ALL_TI_YMD') || p.get('TI_FROM_YMD'), p.get('ALL_TI_YMD') || p.get('TI_TO_YMD')).forEach(function (d) {
      [1, 2, 3, 4, 5, 6].forEach(function (n) { if (!p.get('PERIO') || +p.get('PERIO') === n) rows.push({ ALL_TI_YMD: toS(d), PERIO: String(n), GRADE: p.get('GRADE'), CLASS_NM: p.get('CLASS_NM'), ITRT_CNTNT: SUBJ[(d.getDay() * 2 + n) % SUBJ.length] }); });
    });
    else if (ep === 'SchoolSchedule') days(p.get('AA_FROM_YMD') || p.get('AA_YMD'), p.get('AA_TO_YMD')).forEach(function (d) {
      if (d.getDay() === 3 && d.getDate() <= 7) rows.push({ AA_YMD: toS(d), EVENT_NM: '연습용 체험학습', SBTR_DD_SC_NM: '해당없음', SCHUL_CRSE_SC_NM: p.get('SCHUL_CRSE_SC_NM') || '초등학교', ONE_GRADE_EVENT_YN: 'Y', TW_GRADE_EVENT_YN: 'Y', THREE_GRADE_EVENT_YN: 'Y', FR_GRADE_EVENT_YN: 'Y', FIV_GRADE_EVENT_YN: 'Y', SIX_GRADE_EVENT_YN: 'Y' });
    });
    if (!rows.length) return { RESULT: { CODE: 'INFO-200', MESSAGE: '해당하는 데이터가 없습니다.' } };
    var total = rows.length, size = +p.get('pSize') || 100, r = {};
    r[ep] = [{ head: [{ list_total_count: total }, { RESULT: { CODE: 'INFO-000', MESSAGE: '정상 처리되었습니다.' } }] }, { row: rows.slice(0, size) }];
    return r;
  }
  var CLOSED = /(^|\.)(script\.google\.com|script\.googleusercontent\.com|abacus\.jasoncameron\.dev)$/;
  var real = W.fetch.bind(W), hostOf = function (x) { try { return new URL(x && x.url || x, W.location.href); } catch (e) { return null; } };
  W.fetch = function (x, o) {
    var u = hostOf(x);
    if (u && u.hostname === 'open.neis.go.kr' && !card.realNeis) return Promise.resolve(new Response(JSON.stringify(neis(u)), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    if (u && CLOSED.test(u.hostname)) return Promise.reject(new TypeError('연습용 학교는 교실 서버에 연결하지 않아요'));
    return real(x, o);
  };
  var xo = W.XMLHttpRequest.prototype.open;
  W.XMLHttpRequest.prototype.open = function (m, u) { var h = hostOf(u); if (h && (CLOSED.test(h.hostname) || h.hostname === 'open.neis.go.kr' && !card.realNeis)) throw new TypeError('연습용 학교는 교실 서버에 연결하지 않아요'); return xo.apply(this, arguments); };
  if (W.navigator.sendBeacon) { var sb = W.navigator.sendBeacon.bind(W.navigator); W.navigator.sendBeacon = function (u, d) { var h = hostOf(u); return h && CLOSED.test(h.hostname) ? false : sb(u, d); }; }

  })();

  // ③ 보관함
  try { if (W.navigator.serviceWorker) W.navigator.serviceWorker.register = function () { return Promise.reject(new Error('창고 화면은 보관함을 쓰지 않아요')); }; } catch (e) {}

  // 화면 표시: 「정문 화면으로」 단추 숨기기 · 연습용 이름표 · 학교 집에 「열렸어요」 알리기
  W.document.addEventListener('DOMContentLoaded', function () {
    var css = W.document.createElement('style'); css.textContent = '#jmSchoolBack{display:none!important}#pilotTag{position:fixed;left:50%;top:0;transform:translateX(-50%);z-index:2147483000;background:' + (card.model === 'class' ? '#c2410c' : '#1b5fc1') + ';color:#fff;font:700 15px/1.3 sans-serif;padding:3px 14px 5px;border-radius:0 0 10px 10px;pointer-events:none}@media print{#pilotTag{display:none}}';
    W.document.head.appendChild(css);
    if (read(W.parent)) return;
    if (card.practice) { var t = W.document.createElement('div'); t.id = 'pilotTag'; t.textContent = '연습용 · ' + card.modelLabel + ' · ' + card.short + (BUILD ? ' · ' + BUILD : ''); W.document.body.appendChild(t); }
    var ready = function () { tell('jm-store-ready'); };
    if (lost.length) heal(ready); else ready(); // 고치고 다시 여는 동안은 「가져오고 있어요」를 그대로 둬요
  });
})(window);
