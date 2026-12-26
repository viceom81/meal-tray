// 학년별 종으로 「지금 여기 · 곧 와요 · 곧 가요」 정하기: node weather/test/flag/flag-kit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const K = createRequire(import.meta.url)('../../js/flag-kit.js');
const bell = JSON.parse(readFileSync(new URL('../../schools/baebong.json', import.meta.url), 'utf8')).bell;
const MON = new Date(2027, 2, 8), WED = new Date(2027, 2, 10);
const at = (g, ps, t, d = MON) => K.state(K.stays(K.rowsFor(bell, g, d), ps), K.toMin(t));

test('같은 시각이라도 학년이 다르면 4교시가 달라요', () => {
  assert.equal(at(5, [4], '11:40').k, 'here');   // 4~6학년 4교시 11:30~12:10
  assert.equal(at(2, [4], '11:40').k, 'later');  // 1~3학년은 점심, 4교시는 12:10
  assert.equal(at(2, [4], '12:07').k, 'soon');
  assert.equal(at(5, [4], '12:07').k, 'go');
});
test('이어진 교시는 쉬는 시간까지 한 묶음, 점심이 끼면 나눠요', () => {
  const low = K.stays(K.rowsFor(bell, 1, MON), [2, 3, 4]);
  assert.deepEqual(low.map((s) => s.ps), [[2, 3], [4]]);
  assert.equal(K.hm(low[0].s) + '~' + K.hm(low[0].e), '9:50~11:20');
  assert.deepEqual(K.stays(K.rowsFor(bell, 6, MON), [2, 3, 4]).map((s) => s.ps), [[2, 3, 4]]);
  assert.equal(at(1, [2, 3], '10:35').k, 'here');
});
test('경계: 5분 전부터 곧, 끝나는 분에는 다녀간 것', () => {
  assert.equal(at(3, [2], '9:44').k, 'later');
  assert.equal(at(3, [2], '9:45').k, 'soon');
  assert.equal(at(3, [2], '9:50').k, 'here');
  assert.equal(at(3, [2], '10:25').k, 'go');
  assert.equal(at(3, [2], '10:30').k, 'done');
});
test('그날 없는 교시와 안 오는 날', () => {
  assert.equal(at(5, [6], '13:55', WED).k, 'none'); // 수요일은 5교시까지
  assert.equal(at(5, [], '10:00').k, 'none');
  assert.equal(K.rowsFor(bell, 5, new Date(2027, 1, 2)).filter((r) => r.kind === 'class').length, 4); // 개학식
});
test('학년을 아직 안 정한 친구는 교실 종을 따라요', () => {
  assert.equal(K.rowsFor({ ...bell, room: 'low' }, 0, MON).find((r) => r.period === 4).s, K.toMin('12:10'));
  assert.equal(K.rowsFor(bell, 0, MON).find((r) => r.period === 4).s, K.toMin('11:30'));
  assert.deepEqual(K.rowsFor(null, 3, null), []);
});
test('쉬는 시간이 끝나는 때: 다음 수업까지, 바로 점심이면 5분, 마지막이면 10분', () => {
  const low = K.rowsFor(bell, 1, MON), sp = (p) => { const x = K.span(low, p); return x && [x.s, x.e, x.n].map(K.hm).join(' '); };
  assert.equal(sp(2), '9:50 10:30 10:40');
  assert.equal(sp(3), '10:40 11:20 11:25');
  const last = Math.max(...low.map((r) => r.period)), x = K.span(low, last);
  assert.equal(x.n, x.e + 10);
  assert.equal(K.span(low, 9), null);
});
