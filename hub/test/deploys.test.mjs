// 클라우드플레어에 올린 횟수 시험: node --test hub/test/deploys.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { deploys, tally, merge } from '../../tools/hub-health/deploys.mjs';
const H = createRequire(import.meta.url)('../js/health.js'), NOW = new Date('2026-12-29T07:00:00Z'), ACCT = 'a'.repeat(32), FAKE = 'secret-token', ENV = { CLOUDFLARE_API_TOKEN: FAKE, CLOUDFLARE_ACCOUNT_ID: ACCT };
const row = (created_on, build) => ({ created_on, stages: [{ name: 'queued', started_on: created_on, status: 'success' }, { name: 'build', started_on: build ? created_on : null, status: build ? 'success' : 'idle' }] });
const fake = (sites) => async (u) => { const m = /projects\/([a-z-]+)\/deployments\?per_page=25&page=(\d+)/.exec(u); const result = m ? sites[m[1]].slice((m[2] - 1) * 25, m[2] * 25) : Object.keys(sites).map((name) => ({ name, id: 'x' })); return { ok: true, status: 200, json: async () => ({ success: true, result }) }; };

test('사이트마다 쪽을 넘기며 이번 달만 세요', async () => {
  const lab = Array.from({ length: 60 }, () => row('2026-12-28T03:00:00Z')), d = await deploys(null, ENV, fake({ 'jigu-lab': lab, 'jigu-store': [row('2026-12-28T16:00:00Z', true), row('2026-11-30T16:00:00Z'), row('2026-11-30T14:00:00Z')] }), NOW);
  assert.deepEqual(d.days, { '2026-12-01': { n: 1, b: 0 }, '2026-12-28': { n: 60, b: 0 }, '2026-12-29': { n: 1, b: 1 } }); assert.deepEqual(d.sites, { 'jigu-lab': 60, 'jigu-store': 2 });
  const t = JSON.stringify(d); assert.ok(!t.includes(FAKE) && !t.includes(ACCT), '열쇠·계정 번호 없음');
});
test('못 읽거나 열쇠가 없으면 앞의 것, 달이 바뀌면 새로', async () => {
  const p = { month: '2026-12', days: { '2026-12-25': { n: 34, b: 0 } }, sites: {} };
  assert.equal(await deploys(p, {}, null, NOW), p); assert.equal(await deploys(p, ENV, async () => { throw new Error('x'); }, NOW), p); assert.equal(await deploys(p, {}, null, new Date('2027-01-02T00:00:00Z')), null);
  assert.equal(merge(p, tally([], '2026-12'), '2026-12').days['2026-12-25'].n, 34);
});
test('화면 숫자: 한도는 빌드만 견줘요', () => {
  const snap = { deploys: { month: '2026-12', days: { '2026-12-28': { n: 600, b: 0 } }, sites: { a: 1, b: 5 }, at: NOW.toISOString() } }, d = H.deploys(snap, null, +NOW);
  assert.deepEqual([d.n, d.builds, d.left, d.status, d.old, d.sites[0].id], [600, 0, 500, 'ok', false, 'b']);
  snap.deploys.days['2026-12-28'].b = 420; assert.equal(H.deploys(snap, null, +NOW).status, 'warn'); assert.equal(H.deploys({}, null).known, false); assert.equal(H.deploys(snap, null, Date.parse('2027-01-02')).old, true);
});
