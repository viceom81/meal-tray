// 방문자 수: 화면에는 안 보이고 뒤에서만 세요 · 통계 끄는 스위치도 없어요(2026-12-30): node --test weather/test/visits/visitors.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const URL0 = 'https://script.google.com/macros/s/AKfyTEST_abc-123/exec';
const store = (init) => { const m = { ...init }; return { m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

/** 화면에 방문자 칸이 없는 상황판에서 visitors.js 를 돌려요 */
async function run(o = {}) {
  const ls = store(o.ls), ss = store(o.ss), calls = [], timers = [];
  const w = { localStorage: ls, sessionStorage: ss, location: { search: o.search || '' }, navigator: { webdriver: !!o.webdriver }, URLSearchParams, Intl, Date,
    document: { readyState: 'complete', body: { classList: { contains: () => false } }, getElementById: () => null, createElement: () => ({}), head: { appendChild() {} } },
    WEATHER_CONFIG: { visitApiUrl: o.url === undefined ? URL0 : o.url }, JMTour: { on: !!o.tour },
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout() {},
    fetch: (u) => { calls.push(u); return o.fail ? Promise.reject(new Error('x')) : Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, v: 1, today: 3, total: 100 }) }); } };
  w.window = w;
  vm.runInNewContext(read('js/visitors.js'), w);
  timers.filter((t) => t.ms === 3000).forEach((t) => t.f());
  for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
  return { calls, ls: ls.m, ss: ss.m, timers };
}

test('열면 3초 뒤 입장 1번을 세고, 그 뒤로는 부르지 않는다', async () => {
  const r = await run();
  assert.equal(r.calls.length, 1); assert.match(r.calls[0], /action=visitHit&dev=[a-z0-9]{8,24}$/);
  assert.ok(r.ls['jm-weather.visit.lastAt'] && r.ss['jm-weather.visit.day']);
  assert.deepEqual(r.timers.filter((t) => t.ms > 12000), [], '숫자만 새로 받는 되풀이 없음');
});
test('「방문자 수 보이기」를 껐던 기기도 똑같이 세고 기기 번호가 그대로다', async () => {
  const r = await run({ ls: { 'jm-weather.visit.show': '0', 'jm-weather.visit.dev': 'abcd1234efgh' } });
  assert.match(r.calls[0], /dev=abcd1234efgh$/);
});
test('세지 않는 경우는 예전 그대로: 새로고침 · 30분 안 · 점검 주소 · 둘러보기 · 자동 도구 · 서버 없는 학교', async () => {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  for (const o of [{ ss: { 'jm-weather.visit.day': day } }, { ls: { 'jm-weather.visit.lastAt': String(Date.now() - 60000) } }, { search: '?date=2026-12-01' }, { search: '?stats=demo' }, { tour: true }, { webdriver: true }, { url: '' }])
    assert.equal((await run(o)).calls.length, 0, JSON.stringify(o));
});
test('연결이 안 되면 셌다는 표시를 남기지 않는다(다음에 다시)', async () => {
  const r = await run({ fail: true });
  assert.ok(!r.ls['jm-weather.visit.lastAt'] && !r.ss['jm-weather.visit.day']);
});
test('어느 학교 화면에도 방문자 수와 두 스위치가 없다', () => {
  const html = read('index.html');
  for (const x of ['visPill', 'visTxt', 'visRow', 'csRow', '방문자 수 보이기', '반별 사용 통계 보내기 <']) assert.ok(!html.includes(x), x);
  for (const f of fs.readdirSync(new URL('../../js/', import.meta.url)).filter((n) => n.endsWith('.js'))) assert.doesNotMatch(read('js/' + f), /visPill|visRow|csRow/, f);
  assert.match(html, /js\/visitors\.js\?v=/); assert.match(html, /js\/class-stats-sync\.js\?v=/);
});
test('설정 창: 「화면」 묶음은 「아래 메뉴 항상 보이기」부터 시작한다', () => {
  const html = read('index.html');
  assert.match(html, /data-k="bell"[^\n]*\n\s*<button[^>]*id="dkRow"/);
  assert.match(read('js/mobile.js'), /put\(document\.getElementById\('dkRow'\), '화면'\)/);
});
