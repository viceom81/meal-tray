// 폰 관리자 앱 통계 「반별 사용」 정렬 단위 시험: node weather/test/admin/stats-sort.test.mjs
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../admin/js/panels.js'), 'utf8');
const store = {};
const g = { JMAdminApp: { state: {}, ext: { A: { loggedIn: () => false }, $: () => null, esc: s => String(s), ACT: {}, pad: n => n } } };
g.window = g; g.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
g.document = { addEventListener() {} }; g.Intl = Intl;
vm.runInNewContext(src, g);
const X = g.JMAdminApp, rows = names => names.map((n, i) => ({ n, v: 100 - i, w: i }));
let ok = 0; const t = (name, f) => { f(); ok++; console.log('ok   ' + name); };
const ns = (list, m) => X.sortCls(list, m).map(r => r.n);

t('학년·반 순: 초1→초6→중→고→전공과→알 수 없음→반미설정', () => {
  const all = ['반미설정', '전공2-1', '고3-3', '특이이름', '초6-15', '초6-2', '초1-2', '초1-1', '중1-1', '고1-1', '전공1-1', '초2-1', '초1-10', '가나다'];
  assert.deepEqual(ns(rows(all), 'grade'), ['초1-1', '초1-2', '초1-10', '초2-1', '초6-2', '초6-15', '중1-1', '고1-1', '고3-3', '전공1-1', '전공2-1', '가나다', '특이이름', '반미설정']);
});
t('「전1-1」 표기도 전공과 자리', () => {
  assert.deepEqual(ns(rows(['반미설정', '전2-1', '고3-3', '전1-1', '초1-1']), 'grade'), ['초1-1', '고3-3', '전1-1', '전2-1', '반미설정']);
});
t('두 자리 반 번호(초6-15 > 초6-2)', () => assert.deepEqual(ns(rows(['초6-15', '초6-2', '초6-9']), 'grade'), ['초6-2', '초6-9', '초6-15']));
t('사용 시간 많은 순 + 동률은 받은 순서 유지', () => {
  const r = [{ n: 'A', v: 5, w: 1 }, { n: 'B', v: 9, w: 1 }, { n: 'C', v: 5, w: 2 }, { n: 'D', v: 5, w: 0 }, { n: 'E', v: 9, w: 3 }];
  assert.deepEqual(ns(r, 'time'), ['B', 'E', 'A', 'C', 'D']);
  assert.deepEqual(ns(r, 'visit'), ['E', 'C', 'A', 'B', 'D']);
  assert.deepEqual(ns(r, 'bogus'), ns(r, 'time'));
});
t('기본(시간순)은 서버가 준 순서와 같다(이미 시간 내림차순)', () => {
  const r = [{ n: '초6-1', v: 851, w: 168 }, { n: '반미설정', v: 700, w: 9 }, { n: '초4-1', v: 420, w: 60 }];
  assert.deepEqual(ns(r, 'time'), ['초6-1', '반미설정', '초4-1']);
});
t('이름순: 숫자 자연 정렬, 원본·수치 불변', () => {
  const r = rows(['초1-10', '초1-2', '고1-1', '전공1-1', '중1-1', '반미설정']);
  const before = JSON.stringify(r);
  const out = X.sortCls(r, 'name');
  assert.deepEqual(out.map(o => o.n), ['고1-1', '반미설정', '전공1-1', '중1-1', '초1-2', '초1-10']);
  assert.equal(JSON.stringify(r), before);
  out.forEach(o => assert.ok(r.find(x => x.n === o.n && x.v === o.v && x.w === o.w)));
});
t('수치는 정렬해도 그대로(합계 같음)', () => {
  const r = rows(['초3-1', '중1-1', '전공1-1', '반미설정']);
  for (const m of ['time', 'visit', 'grade', 'name']) assert.equal(X.sortCls(r, m).reduce((a, o) => a + o.v * 1000 + o.w, 0), r.reduce((a, o) => a + o.v * 1000 + o.w, 0));
});
t('전공과 키', () => { assert.equal(X.clsKey('전공1-1').join(), '3,1,1'); assert.equal(X.clsKey('중1-3').join(), '1,1,3'); assert.equal(X.clsKey('반미설정')[0], 99); });
console.log(ok + '개 통과');
