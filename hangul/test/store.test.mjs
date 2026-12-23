// 글자 짝꿍 v2 저장 기능 — 낱말 다듬기 · 꾸러미 · 내보내기/가져오기 · 상황판에서 모은 낱말: node hangul/test/store.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function fresh(full) {
  const m = new Map(), win = { localStorage: { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { if (full) throw new Error('QuotaExceeded'); m.set(k, String(v)); }, removeItem: k => m.delete(k) } };
  const ctx = vm.createContext({ window: win, console, Date, Math, JSON, Set, Map });
  for (const f of ['hangul-engine.js', 'curriculum-words.js', 'store.js']) vm.runInContext(fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'), ctx);
  return { S: win.HangulStore, m };
}
const plain = v => JSON.parse(JSON.stringify(v));
test('낱말 다듬기: 괄호·영어·숫자는 빼고 중복은 하나로', () => {
  const { S } = fresh();
  assert.equal(S.cleanWordText(' 김치 볶음밥(매운맛) 12 '), '김치볶음밥'); assert.equal(S.cleanWordText('abc'), ''); assert.equal(S.cleanWordText('가'.repeat(11)), '');
  assert.deepEqual(plain(S.parseBulkWords('사과, 우유\n사과·칫솔 / <b>빵</b>')), ['사과', '우유', '칫솔', '빵']);
});
test('꾸러미: 만들기·더하기(중복 거르기)·빼기·지우기', () => {
  const { S } = fresh(); const p = S.createPack('우리 반', ['사과']);
  let r = S.addWordsToPack(p.id, ['사과', '우유', '!!']); assert.equal(r.added, 1); assert.equal(r.skipped, 2);
  assert.equal(S.removeWordsFromPack(p.id, [r.pack.words[0].id]).words.length, 1);
  S.deletePack(p.id); assert.equal(S.findPackById(p.id), null);
});
test('내보내기 → 가져오기, 나쁜 파일은 거절', () => {
  const { S } = fresh(); const r = S.importPackJson(S.exportPackJson(S.createPack('봄', ['나비', '꽃'])));
  assert.ok(r.ok); assert.deepEqual(plain(r.pack.words.map(w => w.word)), ['나비', '꽃']);
  assert.equal(S.importPackJson('{').ok, false); assert.equal(S.importPackJson('{"a":1}').ok, false);
});
test('상황판에서 모은 낱말: 같은 낱말은 한 번만, 끝없이 늘지 않아요', () => {
  const { S, m } = fresh();
  assert.equal(S.recordBoardWords(['우유', '우유', { word: '사과' }]).added, 2); assert.equal(S.recordBoardWords(['사과']).added, 0);
  const abc = '가나다라마바사아자차카타파하', many = []; for (const a of abc) for (const b of abc) for (const c of abc.slice(0, 3)) many.push(a + b + c);
  assert.ok(S.recordBoardWords(many).total <= 300); assert.ok(m.get('hangul-v2.packs').length < 200000);
});
test('저장 칸이 꽉 차도 멈추지 않아요', () => { const { S } = fresh(true); assert.doesNotThrow(() => { S.recordBoardWords(['우유']); S.saveSettings({ soundOn: false }); S.addLog({}); }); });
test('기록은 30개까지만', () => { const { S } = fresh(); for (let i = 0; i < 40; i++) S.addLog({ i }); assert.equal(S.getLogs().length, 30); });
