// 반 목록: 나이스가 열쇠 없이는 5줄만 줘도 모든 반이 나와야 해요. node --test weather/test/timetable/class-list.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, key: (i) => Object.keys(store)[i], get length() { return Object.keys(store).length; } };
globalThis.dispatchEvent = () => true; globalThis.addEventListener = () => {};
globalThis.JMSchool = { strict: true, profile: { name: '시험초', courses: ['초등'], classFallback: { 초등: { 1: [1, 2, 3], 2: [1, 2, 3], 3: [1, 2, 3], 4: [1, 2, 3], 5: [1, 2, 3], 6: [1, 2, 3] } } }, ident: () => ({ ok: true, atpt: 'B10', code: '1234567', level: 'els' }) };
const TT = await import('../../js/timetable-core.js');
const COUNT = { 1: 7, 2: 5, 3: 6, 4: 6, 5: 8, 6: 1 };
let calls = 0, down = false;
TT.setClock(() => new Date(2026, 11, 29, 10));
TT.setFetch(async (u) => { // 진짜 나이스처럼 앞 5줄만
  calls++; if (down) throw new Error('인터넷 없음');
  const n = COUNT[new URL(u).searchParams.get('GRADE')], row = Array.from({ length: Math.min(5, n) }, (_, i) => ({ CLASS_NM: String(i + 1) }));
  return { ok: true, json: async () => ({ classInfo: [{ head: [{ list_total_count: n }] }, { row }] }) };
});
const lens = (l) => [1, 2, 3, 4, 5, 6].map((g) => l['초등'][g].length);

test('못 받으면 비상 목록, 그때 더한 반은 나중에 받은 목록과 합쳐져요', async () => {
  down = true;
  assert.equal((await TT.getClassList()).source, 'fallback');
  TT.addClassNo('초등', 1); TT.addClassNo('초등', 6);
  assert.deepEqual([TT.classNumbersNow('초등', 1), TT.classExtraLast('초등', 1)], [[1, 2, 3, 4], 4]);
  down = false;
  const l = await TT.getClassList();
  assert.equal(l.source, 'neis');
  assert.deepEqual(l['초등'][1], [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual([l['초등'][6], TT.classExtraLast('초등', 6), TT.classExtraLast('초등', 1)], [[1, 4], 4, 0]);
  TT.addClassNo('초등', 6, true);
  assert.deepEqual(TT.classNumbersNow('초등', 6), [1]);
});
test('5반이 넘는 학년도 끝 반까지', async () => {
  assert.deepEqual(lens(await TT.getClassList({ force: true })), [7, 5, 6, 6, 8, 1]);
});
test('예전에 5반에서 잘려 저장된 목록은 한 번만 새로 받아요', async () => {
  const K = 'jm-weather.tt.classlist', c = JSON.parse(store[K]); delete c.v; c.list['초등'][1] = [1, 2, 3, 4, 5]; store[K] = JSON.stringify(c);
  calls = 0;
  assert.equal((await TT.getClassList())['초등'][1].length, 7);
  await TT.getClassList();
  assert.equal(calls, 6);
});
test('겹친 줄·숫자가 아닌 반 이름이 섞이면 짐작해서 채우지 않아요', () => {
  const r = (a, total) => TT.classNumbersOf({ total, rows: a.map((CLASS_NM) => ({ CLASS_NM })) });
  assert.deepEqual(r(['1', '2', '3', '4', '4'], 9), [1, 2, 3, 4]);
  assert.deepEqual(r(['1', '2', '3', '4', '가람'], 9), [1, 2, 3, 4]);
  assert.deepEqual(r(['1', '2'], 2), [1, 2]);
});
