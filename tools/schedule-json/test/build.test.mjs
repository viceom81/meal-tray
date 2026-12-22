// 학사일정 미리 받기 시험(가짜 나이스): node tools/schedule-json/test/build.test.mjs
// 도구(나눠 부르기·과정별·실패) + 화면 쪽 고르기(weather/js/news.js pickJson·load: 파일 먼저, 없거나 낡으면 직접 호출)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { buildSchool, fetchRange, coursesFor, emptyDoc, todayKst, addYmd } from '../build.mjs';
const HERE = path.dirname(new URL(import.meta.url).pathname), ROOT = path.resolve(HERE, '..', '..', '..');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('  X 실패: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (기대 ' + JSON.stringify(b) + ' / 실제 ' + JSON.stringify(a) + ')');

// 가짜 나이스: 키 없으면 5줄까지만. db = [{AA_YMD, EVENT_NM, SCHUL_CRSE_SC_NM, …}]
function fakeNeis(db, opt = {}) {
  const log = [];
  const f = async (u) => {
    const q = new URL(u).searchParams; log.push(u);
    if (opt.down) return { ok: false, status: 503, json: async () => ({}) };
    const from = q.get('AA_FROM_YMD'), to = q.get('AA_TO_YMD'), c = q.get('SCHUL_CRSE_SC_NM') || '', size = +q.get('pSize');
    if (q.get('ATPT_OFCDC_SC_CODE') !== 'B10') return { ok: true, json: async () => ({ RESULT: { CODE: 'INFO-200' } }) };
    const hit = db.filter((r) => r.AA_YMD >= from && r.AA_YMD <= to && (!c || r.SCHUL_CRSE_SC_NM === c));
    if (!hit.length) return { ok: true, json: async () => ({ RESULT: { CODE: 'INFO-200', MESSAGE: '해당하는 데이터가 없습니다.' } }) };
    return { ok: true, json: async () => ({ SchoolSchedule: [{ head: [{ list_total_count: hit.length }, { RESULT: { CODE: 'INFO-000' } }] }, { row: hit.slice(0, size) }] }) };
  };
  return { f, log };
}
const NOW = Date.parse('2026-12-22T01:00:00Z'), TODAY = '20261222';
const db = [];
['초등학교', '중학교', '고등학교', '전공과'].forEach((c, ci) => {
  for (let i = 0; i < 12; i++) db.push({ AA_YMD: addYmd(TODAY, i * 7 - 14), EVENT_NM: '행사' + i, SBTR_DD_SC_NM: i % 3 ? '해당없음' : '휴업일', SCHUL_CRSE_SC_NM: c, ONE_GRADE_EVENT_YN: 'Y', SECRET_X: '안 남길 칸', ATPT_OFCDC_SC_CODE: 'B10' });
  if (ci === 0) db.push({ AA_YMD: '20261224', EVENT_NM: '칭찬의 날', SBTR_DD_SC_NM: '해당없음', SCHUL_CRSE_SC_NM: c });
});
const SPS = { atpt: 'B10', code: '7010457', level: 'sps' };

eq(todayKst(Date.parse('2026-12-21T16:00:00Z')), '20261222', '한국 날짜');
eq([coursesFor(SPS), coursesFor({ level: 'els' }), coursesFor({})], [['', '초등학교', '중학교', '고등학교', '전공과'], ['', '초등학교'], ['']], '과정 목록: 특수학교는 과정별, 일반 학교는 전체 + 그 학교급');
{
  const N = fakeNeis(db), ctx = { fetch: N.f, atpt: 'B10', code: '7010457', key: '', calls: 0, maxCalls: 500 };
  const rows = await fetchRange(ctx, addYmd(TODAY, -31), addYmd(TODAY, 120), '초등학교');
  eq(rows.length, 13, '5줄 제한에서도 나눠 불러 모두 받음'); ok(ctx.calls > 3 && N.log.every((u) => /pSize=5&/.test(u) && !/KEY=/.test(u)), '키 없이 5줄씩(' + ctx.calls + '번)');
}
{
  const N = fakeNeis(db), r = await buildSchool({ id: 'jeongmun', profile: SPS, fetch: N.f, now: NOW });
  const d = r.doc;
  eq([d.v, d.school, d.atpt, d.code, d.from, d.to], [1, 'jeongmun', 'B10', '7010457', addYmd(TODAY, -31), addYmd(TODAY, 120)], '문서 머리');
  eq(Object.keys(d.byCourse), ['', '초등학교', '중학교', '고등학교', '전공과'], '과정별 묶음');
  eq([d.byCourse['초등학교'].length, d.byCourse['중학교'].length, d.byCourse[''].length], [13, 12, 49], '과정별 줄 수');
  ok(d.byCourse['초등학교'].every((x) => x.SCHUL_CRSE_SC_NM === '초등학교') && !JSON.stringify(d).includes('SECRET_X'), '그 과정 줄만 · 필요한 칸만');
  ok(d.byCourse[''].every((x, i, a) => !i || a[i - 1].AA_YMD <= x.AA_YMD), '날짜순');
  // 화면 쪽 고르기
  const win = { WEATHER_CONFIG: { news: { atpt: 'B10', school: '7010457', course: '초등학교', days: 40 } }, JMSchool: { id: 'jeongmun', strict: false } };
  const ls = {}; let jsonBody = JSON.stringify(d), jsonOk = true; const direct = [];
  const N2 = fakeNeis(db);
  const fetch2 = async (u, o) => { if (/^data\/schedule\//.test(u)) { direct.push('json:' + u); return { ok: jsonOk, status: jsonOk ? 200 : 404, json: async () => JSON.parse(jsonBody) }; } direct.push('neis'); return N2.f(u, o); };
  class FDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const ctx = { window: win, localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = v; } }, fetch: fetch2, console: { warn() {} }, setTimeout, clearTimeout, Date: FDate, Promise, JSON, Math, encodeURIComponent };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'weather/js/news.js'), 'utf8'), ctx);
  const News = win.News, P = News._pickJson, o = { atpt: 'B10', code: '7010457', from: TODAY, to: addYmd(TODAY, 40), course: '초등학교', now: NOW };
  eq(P(d, o).length, 13, '새 파일: 그 과정 줄을 씀');
  eq(P(emptyDoc('jeongmun'), o), null, '「아직 없음」 틀 → 직접 호출로');
  eq(P(d, Object.assign({}, o, { now: NOW + 3 * 86400000 + 1000 })), null, '3일 넘게 낡음 → 직접 호출로');
  eq(P(d, Object.assign({}, o, { now: NOW + 2 * 86400000 })).length, 13, '2일 된 파일은 씀');
  eq(P(d, Object.assign({}, o, { code: '7021095' })), null, '다른 학교 파일은 안 씀(학교 섞임 방지)');
  eq(P(d, Object.assign({}, o, { to: addYmd(TODAY, 200) })), null, '기간을 다 못 덮으면 안 씀');
  eq(P(d, Object.assign({}, o, { course: '유치원' })), null, '없는 과정이면 안 씀');
  eq(P({ v: 1, generatedAt: 'x', byCourse: {} }, o), null, '모양이 틀린 파일'); eq(P(null, o), null, '빈 응답');
  // load: 파일이 좋으면 나이스 0번
  let r1 = await News.load(new FDate(NOW));
  eq([direct.filter((x) => x === 'neis').length, direct[0]], [0, 'json:data/schedule/jeongmun.json'], '좋은 파일이 있으면 나이스를 한 번도 안 부름');
  ok(r1.live && r1.events.some((e) => e.name === '칭찬의 날') && r1.items.length > 1, '파일에서 온 일정으로 문장');
  // 파일이 없음(404) → 직접 호출
  Object.keys(ls).forEach((k) => delete ls[k]); direct.length = 0; jsonOk = false;
  const r2 = await News.load(new FDate(NOW));
  ok(direct.filter((x) => x === 'neis').length > 0 && r2.live, '파일이 없으면 예전처럼 직접 불러요');
  eq(r2.events, r1.events, '두 길의 결과가 같음');
  // 「아직 없음」 틀 → 직접 호출
  Object.keys(ls).forEach((k) => delete ls[k]); direct.length = 0; jsonOk = true; jsonBody = JSON.stringify(emptyDoc('jeongmun'));
  const r3 = await News.load(new FDate(NOW)); ok(direct.filter((x) => x === 'neis').length > 0, '빈 틀이면 직접 불러요'); eq(r3.events, r1.events, '결과 같음');
  // 깨진 파일 → 직접 호출
  Object.keys(ls).forEach((k) => delete ls[k]); direct.length = 0; jsonBody = '{깨짐';
  const r4 = await News.load(new FDate(NOW)); eq(r4.events, r1.events, '깨진 파일이어도 직접 불러 같은 결과');
}
{ // 일반 학교 · 학교 코드 없음 · 서버 고장
  const N = fakeNeis(db.map((r) => Object.assign({}, r, { SCHUL_CRSE_SC_NM: '초등학교' })).slice(0, 8));
  const r = await buildSchool({ id: 'baebong', profile: { atpt: 'B10', code: '7021095', level: 'els' }, fetch: N.f, now: NOW });
  eq(Object.keys(r.doc.byCourse), ['', '초등학교'], '일반 학교는 전체 + 그 학교급');
  eq((await buildSchool({ id: 'x', profile: { atpt: '', code: '' }, fetch: N.f, now: NOW })).skip, 'no-code', '학교 코드 없으면 건너뜀');
  let threw = false; try { await buildSchool({ id: 'jeongmun', profile: SPS, fetch: fakeNeis(db, { down: true }).f, now: NOW }); } catch (e) { threw = true; }
  ok(threw, '나이스가 고장이면 오류(도구는 옛 파일을 그대로 둬요)');
}
{ // 하루에 5줄 넘는 과정은 빼요(화면이 그 과정만 직접 부름)
  const dense = []; for (let i = 0; i < 7; i++) dense.push({ AA_YMD: TODAY, EVENT_NM: '한날' + i, SCHUL_CRSE_SC_NM: '초등학교' });
  const r = await buildSchool({ id: 'jeongmun', profile: SPS, fetch: fakeNeis(dense).f, now: NOW });
  ok(!('초등학교' in r.doc.byCourse) && !('' in r.doc.byCourse) && '중학교' in r.doc.byCourse, '다 못 받은 과정은 파일에 안 넣음');
}
{ // 저장소의 첫 파일: 학교마다 「아직 없음」 틀이거나 제대로 된 문서
  const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/schools/index.json'), 'utf8'));
  idx.schools.forEach((s) => { const f = path.join(ROOT, 'weather/data/schedule', s.id + '.json'); ok(fs.existsSync(f), s.id + ' 학사일정 파일 자리 있음(없으면 화면 콘솔에 404 가 떠요)'); if (fs.existsSync(f)) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); ok(j.v === 1 && j.school === s.id && typeof j.byCourse === 'object', s.id + ' 파일 모양'); } });
}
console.log(fail ? `실패 ${fail} / ${n}` : `모두 통과 ${n}개`);
process.exit(fail ? 1 : 0);
