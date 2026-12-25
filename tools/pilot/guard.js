/* 시범판 문지기: 시범판의 모든 화면에서 가장 먼저 돌아요(tools/pilot/build.mjs 가 넣어요. 교실판에는 없어요).
 *  ① 시범학교 두 곳만 열려요. 이름표가 없거나 다른 학교면 시범학교로 바꿔요(정문으로 가지 않아요).
 *  ② 진짜 교실 서버(Apps Script)·나이스에는 아무것도 보내지 않아요. 급식·시간표·학사일정은 연습용 답을 줘요.
 *  ③ 같은 기기에서 정문 상황판을 써도 보관함(캐시·IndexedDB)이 섞이지 않게 해요. */
(function (W) {
  'use strict';
  var SCHOOLS = /*__SCHOOLS__*/[], BUILD = /*__BUILD__*/'';
  var REG = W.JM_SCHOOLS = W.JM_SCHOOLS || {}, ok = {}, first = SCHOOLS[0].id;
  SCHOOLS.forEach(function (s) { REG[s.id] = s; ok[s.id] = 1; });

  // ① 주소의 학교 이름표
  var q = new URLSearchParams(W.location.search), id = (q.get('school') || '').trim().toLowerCase();
  if (!ok[id]) {
    var up = ''; try { up = W.parent !== W && W.parent.JMSchool ? W.parent.JMSchool.id : ''; } catch (e) {}
    var tab = ''; try { tab = W.sessionStorage.getItem('jm.school.tab') || ''; } catch (e) {}
    id = ok[up] ? up : ok[tab] ? tab : first;
    q.set('school', id);
    W.history.replaceState(W.history.state, '', W.location.pathname + '?' + q.toString() + W.location.hash);
  }

  // ② 바깥 요청
  var LUNCH = ['쌀밥<br/>미역국<br/>불고기<br/>시금치나물<br/>배추김치<br/>사과', '보리밥<br/>된장국<br/>생선구이<br/>콩나물무침<br/>깍두기<br/>귤', '카레라이스<br/>달걀국<br/>돈가스<br/>오이무침<br/>배추김치<br/>요구르트', '잡곡밥<br/>콩나물국<br/>닭갈비<br/>감자조림<br/>배추김치<br/>바나나', '비빔밥<br/>유부장국<br/>떡볶이<br/>단무지<br/>배추김치<br/>우유'];
  var SUBJ = ['국어', '수학', '사회', '과학', '음악', '미술', '체육'];
  var toD = function (s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); };
  var toS = function (d) { return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); };
  function days(a, b) { var out = [], d = toD(a), e = toD(b || a); while (d <= e && out.length < 400) { if (d.getDay() % 6) out.push(new Date(d)); d.setDate(d.getDate() + 1); } return out; }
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
    if (u && u.hostname === 'open.neis.go.kr') return Promise.resolve(new Response(JSON.stringify(neis(u)), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    if (u && CLOSED.test(u.hostname)) return Promise.reject(new TypeError('시범판은 교실 서버에 연결하지 않아요'));
    return real(x, o);
  };
  var xo = W.XMLHttpRequest.prototype.open;
  W.XMLHttpRequest.prototype.open = function (m, u) { var h = hostOf(u); if (h && (CLOSED.test(h.hostname) || h.hostname === 'open.neis.go.kr')) throw new TypeError('시범판은 교실 서버에 연결하지 않아요'); return xo.apply(this, arguments); };
  if (W.navigator.sendBeacon) { var sb = W.navigator.sendBeacon.bind(W.navigator); W.navigator.sendBeacon = function (u, d) { var h = hostOf(u); return h && CLOSED.test(h.hostname) ? false : sb(u, d); }; }

  // ③ 보관함: 서비스 워커는 쓰지 않고(정문과 보관함 이름이 같아서 서로 지울 수 있어요), 남의 캐시는 안 보이게, IndexedDB 는 이름을 따로
  try { if (W.navigator.serviceWorker) W.navigator.serviceWorker.register = function () { return Promise.reject(new Error('시범판은 보관함을 쓰지 않아요')); }; } catch (e) {}
  try { if (W.caches) { W.caches.keys = function () { return Promise.resolve([]); }; W.caches.delete = function () { return Promise.resolve(false); }; } } catch (e) {}
  try { var io = IDBFactory.prototype.open, idl = IDBFactory.prototype.deleteDatabase, nm = function (n) { n = String(n); return n.indexOf('pilot~') === 0 ? n : 'pilot~' + n; };
    IDBFactory.prototype.open = function (n, v) { return v === undefined ? io.call(this, nm(n)) : io.call(this, nm(n), v); };
    IDBFactory.prototype.deleteDatabase = function (n) { return idl.call(this, nm(n)); }; } catch (e) {}

  // 화면 표시: 「시범판」 이름표 · 정문으로 가는 단추 숨기기
  if (W.parent === W) W.document.addEventListener('DOMContentLoaded', function () {
    var css = W.document.createElement('style'); css.textContent = '#jmSchoolBack{display:none!important}#pilotTag{position:fixed;left:50%;top:0;transform:translateX(-50%);z-index:2147483000;background:#d9381e;color:#fff;font:700 15px/1.3 sans-serif;padding:3px 14px 5px;border-radius:0 0 10px 10px;pointer-events:none}@media print{#pilotTag{display:none}}';
    var t = W.document.createElement('div'); t.id = 'pilotTag'; t.textContent = '시범판 · ' + REG[id].short + (BUILD ? ' · ' + BUILD : '');
    W.document.head.appendChild(css); W.document.body.appendChild(t);
  });
})(window);
