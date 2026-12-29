// 반별 통계 보내기(js/class-stats-sync.js) 전송 조건 점검: node weather/test/stats-sync/stats-sync.test.mjs
// 앱(설치 창)·브라우저 탭이 같은 규칙으로 보내는지 · 둘러보기·시험 주소(관리자 ?admin)·자동 점검 도구는 안 보내는지 · 반 없음 = 반미설정
// · 탭을 자주 오가도(다시 보일 때마다 깨우기) 차례가 밀리지 않고 5~10분 안에 보내는지 · 접속 방식 꼬리(-app/-web/-both)
// · 닫을 때(pagehide) sendBeacon 마지막 보내기 · 다른 탭으로 갈 때(hidden) keepalive · 첫 보내기(90초)는 깨우기에도 안 밀림 · 호출 수 3분에 1번 이하
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.equal(a, b, m + ` (받은 값 ${a}, 기대 ${b})`); n++; };
const FILE = '../../js/class-stats-sync.js';
const URL0 = 'https://script.google.com/macros/s/AKfyTEST_abc-123/exec';
const realDate = Date.now;

function ymd(d) { const p = (x) => (x < 10 ? '0' : '') + x; return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()); }
// 가짜 브라우저 하나: o = { search, app, iosStandalone, referrer, fullscreen, tour, webdriver, cls, apiUrl }
function env(o) {
  o = o || {};
  const store = Object.assign({}, o.store), docH = {}, winH = {}, wakes = [], bodies = [], timers = [], beacons = [];
  let clock = 1_800_000_000_000, seq = 0;
  globalThis.window = globalThis;
  globalThis.location = { search: o.search || '' };
  globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  globalThis.document = { readyState: 'complete', visibilityState: 'visible', hidden: false, referrer: o.referrer || '',
    addEventListener: (t, f) => { (docH[t] = docH[t] || []).push(f); }, getElementById: () => null, createElement: () => ({}), head: { appendChild() {} } };
  globalThis.addEventListener = (t, f) => { (winH[t] = winH[t] || []).push(f); };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: Object.assign({ webdriver: !!o.webdriver, standalone: o.iosStandalone === true ? true : undefined },
    o.beacon ? { sendBeacon: (u, data) => { beacons.push({ u, data }); return o.beacon === 'ok'; } } : {}) });
  globalThis.matchMedia = (q) => ({ matches: (/standalone/.test(q) && !!o.app) || (/fullscreen/.test(q) && !!o.fullscreen) });
  globalThis.WEATHER_CONFIG = { statApiUrl: o.apiUrl === undefined ? URL0 : o.apiUrl };
  globalThis.APP_V = '20261207-172';
  globalThis.JMTour = { on: !!o.tour };
  delete globalThis.JMClassUser;
  const day = { s: [0, 0, 0, 0, 0, 0, 0, 0, 0, 600, 1200], c: { 'board:open': 1, 'popup:timetable': 2 }, k: o.cls === undefined ? '초3-1' : o.cls };
  globalThis.UsageLog = { isDemo: false, data: () => ({ days: { [ymd(new Date())]: day } }), classLabel: () => (o.cls === undefined ? '초3-1' : o.cls), _day: day };
  globalThis.JMPollPlan = { next: (name, ms) => (document.hidden ? null : ms), onWake: (name, f) => wakes.push(f) };
  globalThis.fetch = (u, opt) => { bodies.push({ u, opt, body: JSON.parse(opt.body) }); const b = JSON.parse(opt.body); return Promise.resolve({ ok: true, text: () => Promise.resolve(JSON.stringify({ ok: true, saved: b.days.length, okDays: b.days.map((d) => d.d) })) }); };
  Date.now = () => clock;
  globalThis.setTimeout = (f, ms) => { const id = ++seq; timers.push({ id, at: clock + (ms || 0), f }); return id; };
  globalThis.clearTimeout = (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); };
  delete require.cache[require.resolve(FILE)];
  require(FILE);
  const S = globalThis.JMClassStatsSync;
  const flushMicro = () => new Promise((r) => setImmediate(r));
  async function advance(ms) { // 가짜 시계를 앞으로(그 사이 타이머 실행)
    const end = clock + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      const t = timers[0]; if (!t || t.at > end) break;
      timers.shift(); clock = Math.max(clock, t.at); t.f();
      for (let i = 0; i < 5; i++) await flushMicro();
    }
    clock = end; for (let i = 0; i < 5; i++) await flushMicro();
  }
  function setHidden(h) { document.hidden = h; document.visibilityState = h ? 'hidden' : 'visible'; (docH.visibilitychange || []).forEach((f) => f()); if (!h) wakes.forEach((f) => f('visible')); }
  const pagehide = () => (winH.pagehide || []).forEach((f) => f({ persisted: false }));
  const beaconBody = async (i) => JSON.parse(await beacons[i].data.text());
  return { S, bodies, beacons, beaconBody, store, advance, setHidden, pagehide, wake: (why) => wakes.forEach((f) => f(why)), day, now: () => clock };
}

// 1) 접속 방식 판단
eq(env({}).S.via(), 'web', '크롬·엣지 탭(즐겨찾기·바로가기) = web');
eq(env({ app: true }).S.via(), 'app', '설치한 앱 창(display-mode standalone) = app');
eq(env({ iosStandalone: true }).S.via(), 'app', 'iOS 홈 화면 = app');
eq(env({ referrer: 'android-app://com.example.twa/' }).S.via(), 'app', '안드로이드 앱 껍데기(TWA) = app');
eq(env({ fullscreen: true }).S.via(), 'web', 'F11 전체 화면 브라우저는 앱으로 보지 않음');

// 2) 보내지 않는 까닭 — 앱·브라우저가 같아야 해요
eq(env({}).S.status().skip, '', '브라우저 탭 + 반 있음 → 보냄');
eq(env({ app: true }).S.status().skip, '', '앱 창 + 반 있음 → 보냄(브라우저와 같음)');
eq(env({ tour: true }).S.status().skip, 'tour', '둘러보기(?tour=1) → 안 보냄');
eq(env({ tour: true, app: true }).S.status().skip, 'tour', '둘러보기 + 앱 창 → 안 보냄');
eq(env({ search: '?admin=1' }).S.status().skip, 'test', '관리자 시험 주소(?admin) → 안 보냄');
eq(env({ search: '?date=2026-12-01' }).S.status().skip, 'test', '시험 날짜 주소(?date) → 안 보냄');
eq(env({ search: '?stats=demo' }).S.status().skip, 'demo', '연습 자료(?stats=demo) → 안 보냄');
eq(env({ webdriver: true }).S.status().skip, 'webdriver', '자동 점검 도구 → 안 보냄');
eq(env({ apiUrl: '' }).S.status().skip, 'noapi', '서버 주소 없음 → 안 보냄');
eq(env({ cls: '' }).S.status().skip, '', '반 없음도 보냄(반미설정으로)');
const SF = env({}).S._skipFor;
for (const app of [false, true]) eq(SF({ tour: false, api: true, mock: false, demo: false, query: new URLSearchParams(''), webdriver: false, app }), '', '순수 판단에 접속 방식이 끼지 않음 app=' + app);
eq(SF({ tour: false, api: true, mock: true, query: new URLSearchParams('admin=1') }), '', '?mockstats 는 가짜 서버로만(실제 서버로 안 감)');

// 3) 꼬리표
eq(env({}).S._appTag('20261207-172', 'web'), '20261207-172-web', '판 번호 + -web');
ok(env({}).S._appTag('x'.repeat(40), 'both').length === 20 && /-both$/.test(env({}).S._appTag('x'.repeat(40), 'both')), '20자 넘으면 판 번호를 줄이고 꼬리는 살림');
eq(env({}).S._nextMs(1000, 0, 600000), 599000, '다음 차례 = 마지막 시도 + 간격');
eq(env({}).S._nextMs(10 * 60000, 0, 300000), 20000, '이미 지났으면 20초 뒤');

// 4) 실제 보내기 흐름(가짜 시계·가짜 서버)
async function flow() {
  // 4-1) 브라우저 탭: 90초 뒤 첫 전송, 형식
  let e = env({});
  await e.advance(95 * 1000);
  eq(e.bodies.length, 1, '브라우저 탭: 연 뒤 90초에 첫 전송');
  const b = e.bodies[0].body;
  eq(b.action, 'classStatPush', '요청 종류'); eq(b.cls, '초3-1', '반 이름 초3-1'); eq(b.app, '20261207-172-web', '접속 방식 꼬리 -web');
  ok(/^[a-z0-9]{8,24}$/.test(b.dev), '기기 번호 모양');
  ok(b.days.length === 1 && b.days[0].cls === '초3-1' && b.days[0].min === 30 && b.days[0].v === 1, '하루 합계(사용 30분·입장 1)');
  ok(!JSON.stringify(b).match(/이름|학생/), '숫자·반 이름뿐');
  eq(e.bodies[0].u, URL0, '통계 웹 앱 주소로');
  // 4-2) 앱 창도 똑같이
  e = env({ app: true }); await e.advance(95 * 1000);
  ok(e.bodies.length === 1 && e.bodies[0].body.app === '20261207-172-app' && e.bodies[0].body.cls === '초3-1', '앱 창: 같은 때 같은 형식(-app)');
  // 4-3) 둘러보기·관리자 시험 주소: 한 번도 안 보냄
  e = env({ tour: true }); await e.advance(30 * 60000); eq(e.bodies.length, 0, '둘러보기: 30분 동안 0번');
  e = env({ search: '?admin=1' }); await e.advance(30 * 60000); eq(e.bodies.length, 0, '?admin: 30분 동안 0번');
  // 4-4) 반 없음 → 반미설정
  e = env({ cls: '' }); e.day.k = ''; await e.advance(95 * 1000);
  ok(e.bodies.length === 1 && e.bodies[0].body.cls === '반미설정', '반 없음 → 반미설정으로 보냄');
  // 4-5) 다른 탭을 3분마다 오가는 브라우저(예전 버그: 다시 보일 때마다 5~10분을 새로 세어 영영 못 보냄)
  e = env({}); await e.advance(95 * 1000); const n0 = e.bodies.length;
  for (let i = 0; i < 16; i++) { // 48분 동안 3분마다 숨김↔보임
    e.day.s[10] += 60; // 계속 쓰는 중(기록이 늘어남)
    e.setHidden(i % 2 === 0); await e.advance(3 * 60000);
  }
  ok(e.bodies.length - n0 >= 3, '탭을 3분마다 오가도 48분 동안 계속 보냄(' + (e.bodies.length - n0) + '번)');
  // 4-6) 화면 만질 때(깨우기)도 차례를 뒤로 미루지 않음
  e = env({}); await e.advance(95 * 1000); const n1 = e.bodies.length;
  for (let i = 0; i < 20; i++) { e.day.s[10] += 30; e.wake('active'); await e.advance(60000); }
  ok(e.bodies.length - n1 >= 2, '1분마다 깨워도 20분 동안 보냄(' + (e.bodies.length - n1) + '번)');
  // 4-7) 숨을 때·닫을 때(pagehide) 안 보낸 기록이 있으면 한 번(keepalive), 5분 안에는 또 안 보냄
  e = env({}); await e.advance(95 * 1000); const n2 = e.bodies.length;
  e.day.s[10] += 120; await e.advance(6 * 60000 - 1); // 마지막 시도 6분 뒤, 아직 차례 전(간격이 5분 이상이면)
  const before = e.bodies.length;
  e.setHidden(true); await e.advance(10);
  ok(e.bodies.length >= before && e.bodies.slice(before).every((x) => x.opt.keepalive === true), '숨을 때 보낸 것은 keepalive');
  e.day.s[10] += 60; e.setHidden(false); e.setHidden(true); await e.advance(10);
  ok(e.bodies.length - n2 <= 3, '숨김을 되풀이해도 3분 간격 지킴(' + (e.bodies.length - n2) + '번)');
  // 4-8) 같은 기기(같은 저장소)에서 앱·브라우저 둘 다 → 같은 기기 번호, 꼬리 -both
  e = env({}); await e.advance(95 * 1000); const dev1 = e.bodies[0].body.dev, saved = JSON.stringify(e.store);
  const e2 = env({ app: true }); Object.assign(globalThis.localStorage, {}); const st2 = JSON.parse(saved);
  for (const k of Object.keys(st2)) localStorage.setItem(k, st2[k]);
  e2.day.s[10] += 300; await e2.advance(95 * 1000);
  ok(e2.bodies.length === 1 && e2.bodies[0].body.dev === dev1 && e2.bodies[0].body.app === '20261207-172-both', '같은 기기의 앱 창은 같은 기기 번호(중복 아님) + 그날 둘 다 → -both');

  // 4-9) 짧게 쓰고 닫기(첫 보내기 90초 전): 숨을 때 keepalive 로 바로 한 번, 이어진 pagehide 는 겹쳐 보내지 않음
  e = env({ beacon: 'ok' }); await e.advance(60 * 1000);
  eq(e.bodies.length + e.beacons.length, 0, '60초 동안은 아직 안 보냄');
  e.setHidden(true); e.pagehide(); await e.advance(10);
  ok(e.bodies.length === 1 && e.bodies[0].opt.keepalive === true && e.bodies[0].body.days[0].v === 1, '1분 쓰고 닫아도 숨을 때 keepalive 로 입장 1이 감');
  eq(e.beacons.length, 0, '방금 keepalive 로 보냈으면 pagehide 비콘은 겹쳐 보내지 않음');
  // 4-10) 첫 보내기 뒤 몇 분 더 쓰고 닫기(숨을 때 3분 간격 안) → pagehide 에 sendBeacon 으로 오늘 기록
  e = env({ beacon: 'ok' }); await e.advance(95 * 1000); const n3 = e.bodies.length;
  e.day.s[10] += 150; await e.advance(150 * 1000); // 2분 30초 더 씀(다음 차례 전)
  e.setHidden(true); await e.advance(10);
  eq(e.bodies.length, n3, '숨을 때: 마지막 시도 3분 전이면 fetch 안 함');
  e.pagehide(); await e.advance(10);
  eq(e.beacons.length, 1, '닫을 때(pagehide): 안 보낸 기록을 sendBeacon 으로 한 번');
  const bb = await e.beaconBody(0);
  ok(bb.action === 'classStatPush' && bb.cls === '초3-1' && bb.days.length === 1 && bb.days[0].min === 33 && /-web$/.test(bb.app), '비콘 본문 = 오늘 합계(30분 → 33분, 반 초3-1, -web)');
  eq(e.beacons[0].u, URL0, '비콘도 통계 웹 앱 주소로');
  eq(e.beacons[0].data.type, 'text/plain;charset=utf-8', '비콘 형식 text/plain(사전 확인 없이)');
  e.pagehide(); await e.advance(10);
  eq(e.beacons.length, 1, '잇따른 pagehide(15초 안)는 겹쳐 보내지 않음');
  await e.advance(20 * 1000); e.pagehide(); await e.advance(10);
  eq(e.beacons.length, 2, '(bfcache 등으로) 나중에 다시 pagehide 가 오면 보냄 — 비콘은 답이 없어 확인 전까지 남아요');
  // 4-11) 비콘이 안 되면(false) fetch keepalive 로
  e = env({ beacon: 'fail' }); await e.advance(95 * 1000); const n4 = e.bodies.length;
  e.day.s[10] += 60; await e.advance(60 * 1000); e.pagehide(); await e.advance(10);
  ok(e.beacons.length === 1 && e.bodies.length === n4 + 1 && e.bodies[n4].opt.keepalive === true, '비콘 실패 → fetch keepalive 로 대신 보냄');
  // 4-12) 비콘이 없는 브라우저도 keepalive 로
  e = env({}); await e.advance(95 * 1000); const n5 = e.bodies.length;
  e.day.s[10] += 60; await e.advance(60 * 1000); e.pagehide(); await e.advance(10);
  ok(e.bodies.length === n5 + 1 && e.bodies[n5].opt.keepalive === true, 'sendBeacon 없음 → fetch keepalive');
  // 4-13) 보낼 것이 없으면 닫아도 아무것도 안 보냄
  e = env({ beacon: 'ok' }); await e.advance(95 * 1000); const n6 = e.bodies.length;
  e.setHidden(true); e.pagehide(); await e.advance(10);
  ok(e.bodies.length === n6 && e.beacons.length === 0, '새 기록이 없으면 숨기·닫기에 호출 0');
  // 4-14) 둘러보기·시험 주소는 닫아도 안 보냄
  e = env({ beacon: 'ok', tour: true }); await e.advance(30 * 1000); e.setHidden(true); e.pagehide(); await e.advance(10);
  ok(e.bodies.length === 0 && e.beacons.length === 0, '둘러보기: 닫아도 반 통계 0');
  e = env({ beacon: 'ok', search: '?admin=1' }); await e.advance(30 * 1000); e.setHidden(true); e.pagehide(); await e.advance(10);
  ok(e.bodies.length === 0 && e.beacons.length === 0, '?admin: 닫아도 0');
  // 4-15) 첫 보내기(90초)는 깨우기(만질 때·다시 보일 때·설정 바뀜)에도 5~10분 뒤로 밀리지 않음
  for (const why of ['active', 'visible', 'config']) {
    e = env({}); await e.advance(30 * 1000); e.wake(why); await e.advance(30 * 1000); e.wake(why); await e.advance(40 * 1000);
    eq(e.bodies.length, 1, '첫 보내기 100초 안(깨우기 ' + why + ')');
  }
  // 4-16) 호출 수: 1분마다 탭을 오가며 1시간 계속 써도 3분에 1번 이하(서버 기기당 1시간 24번 안)
  e = env({ beacon: 'ok' }); const t0 = e.now();
  for (let i = 0; i < 60; i++) { e.day.s[10] += 30; e.setHidden(i % 2 === 1); await e.advance(60 * 1000); }
  const calls = e.bodies.length + e.beacons.length;
  ok(calls >= 8 && calls <= 21, '1시간 1분마다 오감: 서버 호출 ' + calls + '번(8~21)');
  ok(e.now() - t0 >= 3600000, '1시간 흉내');
  // 4-16b) 예전 스위치로 꺼 둔 기기: 열면 꺼짐 표시가 지워지고 다시 보내요. 이미 받은 날·기기 번호 같은 다른 칸은 그대로
  e = env({ store: { 'jm-weather.cstat.v1': JSON.stringify({ off: 1, dev: 'abcd1234efgh', acked: { 20260101: 'x' } }) } });
  const st0 = JSON.parse(e.store['jm-weather.cstat.v1']);
  ok(!('off' in st0) && st0.dev === 'abcd1234efgh' && st0.acked['20260101'] === 'x', '꺼 둔 표시만 지움');
  await e.advance(95 * 1000);
  ok(e.bodies.length === 1 && e.bodies[0].body.dev === 'abcd1234efgh', '꺼 두었던 기기도 열고 90초 뒤 같은 기기 번호로 보냄');
  ok(!('setEnabled' in e.S) && !('enabled' in e.S), '끄는 길이 없음');
  // 4-17) 순수 판단
  const HA = env({}).S._hideAction, T = 10 * 60000;
  eq(HA({ kind: 'hidden', pending: 1, lastRun: 0, now: T }), 'fetch', '숨을 때·한 번도 안 보냄 → fetch');
  eq(HA({ kind: 'hidden', pending: 1, lastRun: T - 2 * 60000, now: T }), '', '숨을 때·2분 전 보냄 → 기다림');
  eq(HA({ kind: 'hidden', pending: 1, lastRun: T - 3 * 60000, now: T }), 'fetch', '숨을 때·3분 지남 → fetch');
  eq(HA({ kind: 'hidden', pending: 1, busy: true, lastRun: 0, now: T }), '', '숨을 때·보내는 중 → 건너뜀');
  eq(HA({ kind: 'hidden', pending: 0, lastRun: 0, now: T }), '', '보낼 것 없음 → 없음');
  eq(HA({ kind: 'pagehide', pending: 1, lastRun: T - 1000, now: T }), 'beacon', '닫힐 때는 간격 없이 비콘');
  eq(HA({ kind: 'pagehide', pending: 1, busy: true, busyKA: false, now: T }), 'beacon', '닫힐 때 일반 요청이 가는 중이면(끊길 것) 비콘');
  eq(HA({ kind: 'pagehide', pending: 1, busy: true, busyKA: true, kaAt: T - 1000, now: T }), '', '닫힐 때 keepalive 가 가는 중이면 겹치지 않음');
  eq(HA({ kind: 'pagehide', pending: 1, kaAt: T - 5000, now: T }), '', '15초 안에 keepalive 로 보냈으면 겹치지 않음');
  eq(HA({ kind: 'pagehide', pending: 1, skip: 'tour', now: T }), '', '둘러보기 등 보내지 않는 까닭이 있으면 없음');
}
await flow();
Date.now = realDate;
console.log('반별 통계 보내기 점검 ' + n + '개 통과');
