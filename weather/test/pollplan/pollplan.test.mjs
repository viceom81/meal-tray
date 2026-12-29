// 서버 확인 시각표(js/poll-plan.js) 점검 + 하루 호출 수 시뮬레이션(가짜 시계): node weather/test/pollplan/pollplan.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.equal(a, b, m + ` (받은 값 ${a}, 기대 ${b})`); n++; };

function fresh(extraCfg) {
  const handlers = {}, store = {};
  globalThis.window = globalThis;
  globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  globalThis.document = { hidden: false, addEventListener: (t, f) => { (handlers[t] = handlers[t] || []).push(f); } };
  globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
  globalThis.dispatchEvent = () => true;
  delete globalThis.JMBoard; delete globalThis.Notices;
  for (const f of ['../../js/config.js', '../../js/bell.js', '../../js/poll-plan.js']) delete require.cache[require.resolve(f)];
  require('../../js/config.js');
  if (extraCfg) Object.assign(globalThis.WEATHER_CONFIG.pollPlan, extraCfg);
  require('../../js/bell.js');
  require('../../js/poll-plan.js');
  const P = globalThis.JMPollPlan;
  P._set({ rand: () => 0, hidden: false, lastAct: 0 });
  return { P, fire: (t) => (handlers[t] || []).forEach(f => f()), store };
}
const D = (s) => new Date(s).getTime(); // 'YYYY-MM-DDTHH:MM' = 이 기기 시각(KST)
const MIN = 60000;
// 2026-12-07 = 월요일
let { P, fire } = fresh();
const at = (s) => P._set({ now: D(s) });

// 1) 시간대 판단 + 경계 07:30 / 17:00
at('2026-12-07T10:00'); eq(P.timeKind(), 'class', '평일 10시 = 수업 시간');
at('2026-12-07T07:29'); eq(P.timeKind(), 'night', '07:29 = 평일 밤');
at('2026-12-07T07:30'); eq(P.timeKind(), 'class', '07:30 = 수업 시간(경계 포함)');
at('2026-12-07T16:59'); eq(P.timeKind(), 'class', '16:59 = 수업 시간');
at('2026-12-07T17:00'); eq(P.timeKind(), 'night', '17:00 = 평일 밤(경계)');
at('2026-12-07T22:00'); eq(P.timeKind(), 'night', '평일 22시 = 밤');
at('2026-12-12T10:00'); eq(P.timeKind(), 'off', '토요일 = 주말');
at('2026-12-13T10:00'); eq(P.timeKind(), 'off', '일요일 = 주말');
({ P, fire } = fresh({ offDays: [['2027-01-09', '2027-03-01']] }));
at('2027-01-12T10:00'); eq(P.timeKind(), 'off', 'config offDays 방학(평일) = 주말·방학');
eq(P.offDay(new Date(D('2027-01-12T10:00'))), '방학', '방학 이름');
// 학사일정(JMBoard.offDay)이 있으면 그것을 써요
({ P, fire } = fresh());
globalThis.JMBoard = { offDay: d => (d.getDate() === 25 && d.getMonth() === 11 ? '성탄절' : (d.getDay() === 0 || d.getDay() === 6 ? '주말' : '')) };
at('2026-12-25T10:00'); eq(P.timeKind(), 'off', '학사일정 공휴일(성탄절) = 쉬는 날');
delete globalThis.JMBoard;

// 2) 다음 확인까지 — 수업 시간: 10분마다 + 종 시각
({ P, fire } = fresh());
eq(P.bellTimes().length, 14, '초등 시정표 종 시각 14개');
at('2026-12-07T10:00'); eq(P.next('remote', 60000), 10 * MIN, '평일 10:00 → 10분 뒤(종 10:30 보다 먼저)');
at('2026-12-07T10:25'); eq(P.next('remote', 60000), 5 * MIN, '10:25 → 종 10:30 에 맞춰 5분 뒤');
at('2026-12-07T16:55'); eq(P.next('remote', 60000), 5 * MIN + 1000, '16:55 → 17:00 경계에서 다시 계산');
at('2026-12-07T22:00'); eq(P.next('remote', 60000), 60 * MIN, '평일 22시 → 60분');
at('2026-12-08T07:00'); eq(P.next('remote', 60000), 30 * MIN + 1000, '07:00 → 07:30 수업 시간 시작에 맞춰');
at('2026-12-12T12:00'); eq(P.next('remote', 60000), 60 * MIN, '토요일 → 60분');
eq(P.next('msg', 180000), 60 * MIN, '토요일 메시지함 → 60분');
at('2026-12-07T10:00'); eq(P.next('msg', 180000), 10 * MIN, '메시지함도 수업 시간 10분');
// 종 시각 흩어짐(0~60초)
P._set({ rand: () => 0.5 }); at('2026-12-07T10:25'); eq(P.next('remote', 60000), 5 * MIN + 30000, '종 시각 + 흩어짐 30초'); P._set({ rand: () => 0 });

// 3) 화면을 만지면: 바로 한 번(wake 'active') + 10분 동안 3분
let wakes = []; P.onWake('remote', w => wakes.push(w));
at('2026-12-07T22:00'); P.touch();
eq(wakes.join(), 'active', '밤에 처음 만지면 바로 깨움');
eq(P.next('remote', 60000), 3 * MIN, '만진 뒤 → 3분');
at('2026-12-07T22:05'); P.touch(); eq(wakes.length, 1, '10분 안에 또 만지면 다시 깨우지 않음');
at('2026-12-07T22:14:59'); eq(P.next('remote', 60000), 3 * MIN, '마지막으로 만진 뒤 10분 안 = 3분');
at('2026-12-07T22:15:01'); eq(P.next('remote', 60000), 60 * MIN, '10분 지나면 다시 60분');
eq(P.next('remote', 60000, { fails: 3 }), 60 * MIN, '실패 늘리기는 긴 간격을 줄이지 않음');
at('2026-12-07T22:20'); P.touch(); eq(P.next('remote', 60000, { fails: 3 }), 4 * MIN, '실패가 이어지면 3분 → 4분(기존 늘리기)');

// 4) 숨김: 멈춤 / 메시지함만 60분 / 다시 보이면 깨움
({ P, fire } = fresh()); wakes = []; P.onWake('remote', w => wakes.push(w));
at('2026-12-07T10:00');
P._set({ hidden: null }); document.hidden = true; fire('visibilitychange');
eq(P.next('remote', 60000), null, '숨으면 원격 멈춤');
eq(P.next('gallery', 900000), null, '숨으면 에이랩 멈춤');
eq(P.next('visit', 600000), null, '숨으면 방문자 수 멈춤');
eq(P.next('msg', 180000), 60 * MIN, '숨어도 메시지함은 60분(작업 표시줄 숫자)');
document.hidden = false; fire('visibilitychange');
eq(wakes.join(), 'visible', '다시 보이면 깨움');
ok(P.next('remote', 60000) > 0, '보이면 다시 시각표');

// 5) 에이랩: 수업일 08:40·12:20·15:10
at('2026-12-07T07:00'); eq(P.next('gallery', 900000), 100 * MIN, '07:00 → 08:40');
at('2026-12-07T16:00'); eq(P.next('gallery', 900000), (16 * 60 + 40) * MIN, '16:00 → 다음 날 08:40');
at('2026-12-11T16:00'); eq(P.next('gallery', 900000), (64 * 60 + 40) * MIN, '금 16:00 → 월 08:40(주말 건너뜀)');

// 6) 그 밖(방문자 수 등): 수업 시간 지금 간격, 밤·주말 60분
at('2026-12-07T10:00'); eq(P.next('visit', 600000), 600000, '수업 시간 방문자 수 10분 그대로');
at('2026-12-07T22:00'); eq(P.next('visit', 600000), 60 * MIN, '밤 방문자 수 60분');
eq(P.next('unknown', 12345), 12345, '모르는 이름은 그대로');

// 7) 관리 화면 설정(이 기기): 예전처럼 · 간격 바꾸기 · 기본값
let cw = []; P.onWake('x', w => cw.push(w));
P.setLocal({ mode: 'legacy' }); eq(cw.join(), 'config', '설정 바꾸면 깨움(config)');
at('2026-12-07T22:00'); eq(P.next('remote', 300000), 300000, '예전처럼 = 폴러 간격 그대로');
at('2026-12-07T22:00'); P.touch(); eq(cw.length, 1, '예전처럼이면 만져도 깨우지 않음');
P.setLocal({ mode: 'bell', classMin: 5, slowMin: 0 });
at('2026-12-07T10:00'); eq(P.next('remote', 60000), 5 * MIN, '수업 간격 5분으로');
P._set({ lastAct: 0 }); at('2026-12-07T22:00'); eq(P.next('remote', 60000), (10 * 60 + 40) * MIN, '밤 「확인 안 함」 → 다음 날 첫 종(08:40)까지 기다림');
P.reset(); at('2026-12-07T22:00'); eq(P.next('remote', 60000), 60 * MIN, '기본값으로 되돌림');
P.setLocal({ classStart: '09:00', classEnd: '08:00' }); eq(P.cfg().classStart, '07:30', '시작>끝이면 기본값');
P.reset();

// 8) 안내 글(교실 쪽 조작을 요구하지 않음)
const h = P.sendHint(); ok(/10분 안에 저절로 반영/.test(h) && /1시간 안/.test(h) && !/누르/.test(h), '보낸 뒤 안내: ' + h);
at('2026-12-07T22:00'); ok(/평일 밤/.test(P.describe()) && /1시간/.test(P.describe()), '상태 글: ' + P.describe());
at('2026-12-07T10:00'); ok(/수업 시간/.test(P.describe()) && /10분/.test(P.describe()), '상태 글: ' + P.describe());

// 9) 하루 호출 수 시뮬레이션(기기 1대, 24시간 켜 둠, 아무도 안 만짐, 실패 없음)
function simNew(dayStart, name, own, httpPer) {
  ({ P } = fresh()); P._set({ rand: () => 0.5 });
  let t = D(dayStart), end = t + 24 * 60 * MIN, c = 0;
  P._set({ now: t }); c++; // 열 때 한 번(00:00 에 켰다고 봄)
  for (;;) { P._set({ now: t }); const ms = P.next(name, own); if (ms == null) break; t += ms; if (t >= end) break; c++; }
  return c * httpPer;
}
function simOld(dayStart, name, own, httpPer, weekend) {
  let t = D(dayStart), end = t + 24 * 60 * MIN, c = 1;
  for (;;) {
    let ms = own;
    if (name === 'remote') { const d = new Date(t), m = d.getHours() * 60 + d.getMinutes(); ms = (!weekend && m >= 8 * 60 + 20 && m < 15 * 60 + 10 ? 60000 : 300000) + 10000; }
    t += ms; if (t >= end) break; c++;
  }
  return c * httpPer;
}
// 메시지함 확인 1번 = 서버 2번(내 메시지 + 개발자 노트), 에이랩 1번 = Apps Script 1번(숨김 목록) + GitHub index.json
const items = [['remote', 60000, 1], ['msg', 180000, 2], ['gallery', 900000, 1], ['visit', 600000, 1], ['stats', 450000, 1]];
const rows = [];
let tot = { ow: 0, oe: 0, nw: 0, ne: 0 };
for (const [nm, own, per] of items) {
  const ow = simOld('2026-12-07T00:00', nm, own, per, false), oe = simOld('2026-12-12T00:00', nm, own, per, true);
  const nw = simNew('2026-12-07T00:00', nm, own, per), ne = simNew('2026-12-12T00:00', nm, own, per);
  rows.push([nm, ow, nw, oe, ne]); tot.ow += ow; tot.oe += oe; tot.nw += nw; tot.ne += ne;
}
console.log('\n하루 Apps Script 호출(기기 1대·24시간·아무도 안 만짐) — 이름 | 평일 전→후 | 주말 전→후');
rows.forEach(r => console.log(`  ${r[0].padEnd(8)} | ${String(r[1]).padStart(5)} → ${String(r[2]).padStart(4)} | ${String(r[3]).padStart(5)} → ${String(r[4]).padStart(4)}`));
console.log(`  합계     | ${String(tot.ow).padStart(5)} → ${String(tot.nw).padStart(4)} | ${String(tot.oe).padStart(5)} → ${String(tot.ne).padStart(4)}`);
const rw = rows[0], mw = rows[1];
ok(rw[2] >= 70 && rw[2] <= 95, '평일 원격 70~95번: ' + rw[2]);
ok(rows[0][4] >= 24 && rows[0][4] <= 26, '주말 원격 약 24번: ' + rows[0][4]);
ok(mw[2] / 2 === rw[2], '메시지함 확인 횟수 = 원격과 같음');
ok(tot.ow > 1800 && tot.nw < 450 && tot.ne < 200, '합계 크게 줄어듦');
// 조용한 메시지함(주소 하나로 연결한 학교): 글을 보낸 기기도 평일 하루 3번, 주말 0번. 화면이 숨으면 멈추고, 자주 확인하지 않아요
{
  const q = fresh(), days = (from, end) => { let t = D(from), c = 0; for (;;) { q.P._set({ now: t, hidden: false, lastAct: t }); const ms = q.P.next('msgq', 3 * 3600000); if (ms == null || (t += ms) >= D(end)) break; c++; } return c; };
  eq(days('2026-12-07T00:00', '2026-12-08T00:00'), 3, '조용한 메시지함 평일'); eq(days('2026-12-12T00:00', '2026-12-14T00:00'), 0, '조용한 메시지함 주말');
  q.P._set({ now: D('2026-12-07T10:00'), hidden: true }); eq(q.P.next('msgq', 3 * 3600000), null, '숨으면 기다려요');
}
console.log(`\n${n}개 확인 통과`);
