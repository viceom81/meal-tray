// 글자 짝꿍 「만들 범위」(scope) 점검: node weather/test/hangul/hangul-scope.test.mjs
//   planWord scope 3가지 × 수준 3가지 × 낱말(아기·꽃·닭갈비·뷔페·돼지고기김치볶음밥) · 학습지 계획(대체 코드 포함)과 같음 ·
//   보기 조각 개수(정답 + 방해 적게) · 설정 저장이 다른 칸(input 등)을 지우지 않음
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const root = new URL('../../', import.meta.url).pathname.replace(/\/$/, '');
const L = require('../../js/hangul-logic.js'); require('../../js/hangul-words.js');   // 덩어리 사전(MEAL_CHUNKS) 채움
const J = x => JSON.parse(JSON.stringify(x));   // vm 안 배열·객체 비교용
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

const WORDS = ['아기', '꽃', '닭갈비', '뷔페', '돼지고기김치볶음밥'], LVS = ['easy', 'normal', 'hard'], SCS = ['level', 'chunks', 'all'];
const P = (lv, w, sc) => L.planWord(lv, w, false, { scope: sc });

// ① 범위 값·이름
eq(L.SCOPES.map(x => x.id), SCS); eq(L.clampScope('x'), 'level'); eq(L.clampScope(undefined), 'level'); eq(L.clampScope('all'), 'all');
eq(L.scopeInfo('all').label, '모든 글자 만들기');
// 'level' 은 예전과 같아요(넷째 인자 없음 = level)
for (const w of WORDS) for (const lv of LVS) { const a = L.planWord(lv, w, true), b = L.planWord(lv, w, true, { scope: 'level' }); eq(a.build, b.build, w + lv); eq(a.steps, b.steps); eq(b.scope, 'level'); }
// 셋째 인자에 {first, scope} 도 돼요
eq(L.planWord('easy', '꽃', { scope: 'all', first: false }).build, [0]);

// ② 3 × 3 × 낱말: 공통 규칙
for (const w of WORDS) for (const lv of LVS) for (const sc of SCS) {
  const p = P(lv, w, sc), all = p.syls.map((_, i) => i), tag = `${w} ${lv} ${sc}`;
  eq([...p.build, ...p.pre].sort((a, b) => a - b), all, tag + ' 만들 글자 + 미리 채움 = 모든 글자');
  eq(p.scope, sc);
  if (sc === 'all') { eq(p.build, all, tag + ' 모든 글자를 학생이 만들어요'); eq(p.pre, [], tag + ' 미리 채움 없음'); }
  else ok(p.build.every(i => L.isBuildable(p.syls[i].ch, lv)), tag + ' 수준이 만드는 글자만');
  if (sc === 'chunks') eq(p.build, all.filter(i => L.isBuildable(p.syls[i].ch, lv)), tag + ' 덩어리 전부(글자는 수준대로)');
  if (!p.build.length) eq(p.steps.map(s => s.kind), ['hear']);
  else eq(p.steps.map(s => s.si), p.build, tag + ' 단계 = 만들 글자 순서');
  // 단계 모양은 수준 그대로
  const kinds = new Set(p.steps.map(s => s.kind));
  if (p.build.length) ok(lv === 'easy' ? [...kinds].every(k => k === 'seq') : lv === 'normal' ? [...kinds].every(k => k === 'one') : [...kinds].every(k => k === 'seq' || k === 'two'), tag + ' 단계 모양 = 수준');
  // 칸마다 정답이 있고 보기는 정답 1개 + 수준만큼(쉬움 1 · 보통 2 · 어려움 3) — 방해 적게
  p.steps.forEach(st => {
    if (st.kind === 'hear') return;
    const s = p.syls[st.si];
    L.blanksOf(st, s, lv).forEach(r => {
      const ans = L.answerOf(s, r); ok(ans, tag + ' 정답 ' + r);
      const pool = L.poolFor(lv, r, ans, 7);
      eq(pool.filter(x => x.j === ans).length, 1, tag + ' 정답 조각은 한 개');
      ok(pool.length <= L.level(lv).nd + 1, tag + ' 보기 개수 ' + pool.length);
      if (lv !== 'hard') ok(!pool.some(x => x.j === L.NONE), tag + ' 쉬움·보통 받침 보기에 「없음」 없음');
    });
  });
}
// ③ 낱말별 기대값
eq(P('easy', '꽃', 'level').build, [], '꽃 쉬움 수준대로 = 들어요'); eq(P('easy', '꽃', 'chunks').build, []); eq(P('easy', '꽃', 'all').build, [0], '꽃 쉬움 모든 글자');
eq(L.rolesOf(L.syllables('꽃')[0], 'easy'), ['c', 'v', 'f'], '꽃: ㄲ·ㅗ·ㅊ 조각');
eq(P('easy', '닭갈비', 'level').build, [2]); eq(P('easy', '닭갈비', 'all').build, [0, 1, 2]);
eq(L.rolesOf(L.syllables('닭')[0], 'easy'), ['c', 'v', 'f', 'f2'], '겹받침은 어려움처럼 조각 2개(ㄹ+ㄱ)');
eq(P('easy', '닭갈비', 'all').steps.map(s => s.kind), ['seq', 'seq', 'seq'], '쉬움 = 순서대로 → 닭 은 ㄷ·ㅏ·ㄹ·ㄱ 모두');
eq(L.blanksOf({ kind: 'seq', si: 0 }, L.syllables('닭')[0], 'easy'), ['c', 'v', 'f', 'f2']);
eq(P('easy', '뷔페', 'level').build, []); eq(P('normal', '뷔페', 'level').build, [1]); eq(P('easy', '뷔페', 'all').build, [0, 1]);
eq(L.blanksOf({ kind: 'seq', si: 0 }, L.syllables('뷔')[0], 'easy'), ['c', 'v', 'v2'], '합성 모음 ㅟ = ㅜ + ㅣ 조각 2개');
const DG = '돼지고기김치볶음밥';
eq(P('easy', DG, 'level').build, [5], '수준대로 쉬움 = 김치의 치'); eq(P('easy', DG, 'level').buildChunks, [1]);
eq(P('easy', DG, 'chunks').build, [1, 2, 3, 5], '덩어리 전부 쉬움 = 지·고·기·치'); eq(P('easy', DG, 'chunks').buildChunks, [0, 1]);
eq(P('normal', DG, 'chunks').build, [1, 2, 3, 5]); eq(P('hard', DG, 'chunks').build, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
for (const lv of LVS) { eq(P(lv, DG, 'all').build, [0, 1, 2, 3, 4, 5, 6, 7, 8], DG + ' ' + lv + ' 모든 글자'); eq(P(lv, DG, 'all').buildChunks, [0, 1, 2]); eq(P(lv, DG, 'all').keyChunk, 2); }
eq(L.blanksOf({ kind: 'seq', si: 0 }, L.syllables(DG)[0], 'easy'), ['c', 'v', 'v2'], '돼 = ㄷ + ㅗ + ㅐ');

// ④ 학습지 계획 = 활동 계획(공용 모듈이 있을 때 · 없을 때 대체 코드)
globalThis.JMHangulLogic = L;
const H = await import(root + '/worksheet/hangul-sheets.js');
const LW = WORDS.concat(['유기농바나나우유', '꽃게탕', '월요일', '친환경현미밥', '쇠고기미역국', '닭다리살간장조림']);
for (const w of LW) for (const lv of LVS) for (const sc of SCS) {
  const a = P(lv, w, sc), b = H.planWord(w, lv, { scope: sc });
  eq(b.act, a.build, `${w} ${lv} ${sc} 학습지 = 활동(만들 글자)`);
  if (a.long) eq(b.chunks.filter(c => c.blank).map(c => c.i), a.buildChunks, `${w} ${lv} ${sc} 학습지 덩어리 = 활동`);
  delete globalThis.JMHangulLogic; const c = H.planWord(w, lv, { scope: sc }); globalThis.JMHangulLogic = L;
  if (c.chunks.map(x => x.text).join('|') === b.chunks.map(x => x.text).join('|')) eq(c.act, b.act, `${w} ${lv} ${sc} 대체 코드도 같음`);
}
eq(H.planWord(DG, 'easy').act, [5], '학습지 범위 없음 = 수준대로');
// 학습지 쪽 만들기: 모든 글자에서 미리 채운 회색 글자가 없어요 · 「만들 범위」 표시
for (const sc of SCS) {
  const pages = H.buildPages({ ids: H.SHEETS.map(s => s.id), tier: 'easy', scope: sc, words: [DG, '꽃', '아기'], pics: {} });
  ok(pages.length > 3, sc + ' 쪽 만들기');
  if (sc === 'all') ok(pages.every(p => p.html.includes('· 모든 글자')), '쪽 머리에 「모든 글자」');
}
const mt = H.mealTarget(H.planWord(DG, 'easy', { scope: 'all' }), 'easy', 'all'); eq(mt.act, [0, 1, 2, 3, 4, 5, 6, 7, 8], '⑧ 급식 판 모든 글자 = 이름 전체');
eq(H.mealTarget(H.planWord(DG, 'normal'), 'normal').si.map(i => DG[i]).join(''), '김치', '⑧ 수준대로는 예전 그대로');
const cardsAll = H.cardSections({ tier: 'easy', scope: 'all', words: ['꽃', '닭갈비'], plans: {} }).flatMap(s => s.items);
ok(['ㄲ', 'ㅊ', 'ㄹ', 'ㄱ'].every(j => cardsAll.includes(j)), '① 카드(쉬움·모든 글자)에 ㄲ·받침 조각까지');

// ⑤ 설정 저장: 다른 칸(2팀 input 등)을 지우지 않고 합쳐요
function sandbox() {
  const store = {}, ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const g = { localStorage: ls, JMHangulLogic: L, JMHangulWords: require('../../js/hangul-words.js'), console, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } }, dispatchEvent() {}, addEventListener() {}, location: { search: '' } };
  g.window = g; g.self = g; vm.createContext(g); return { g, store };
}
{
  const { g, store } = sandbox();
  vm.runInContext(readFileSync(root + '/js/hangul-flip.js', 'utf8'), g);
  store['jm.level.hangul'] = JSON.stringify({ level: 2, input: 'dial', hintSec: 6, words: { easy: ['아기'] } });
  g.JMHangulFlip.saveRec({ scope: 'all' });
  eq(JSON.parse(store['jm.level.hangul']), { level: 2, input: 'dial', hintSec: 6, words: { easy: ['아기'] }, scope: 'all' }, '활동 톱니 저장 = 병합(input 그대로)');
  g.JMHangulFlip.saveRec({ level: 3 });
  eq(JSON.parse(store['jm.level.hangul']).input, 'dial'); eq(JSON.parse(store['jm.level.hangul']).scope, 'all');
  // 관리 화면 기본 범위
  vm.runInContext(readFileSync(root + '/js/hangul-hooks-admin.js', 'utf8'), g);
  g.JMHangulHooksAdmin.writeRec({ scope: 'chunks' });
  const r = JSON.parse(store['jm.level.hangul']); eq(r.scope, 'chunks'); eq(r.input, 'dial', '관리 화면 저장도 input 그대로'); eq(r.level, 3);
  // 위치별 범위(jm.hangul.hooks) — 다른 칸(on·off)과 합쳐요, '' = 기본 따름(지움)
  vm.runInContext(readFileSync(root + '/js/hangul-hooks.js', 'utf8'), g);
  const Hk = g.JMHangulHooks;
  Hk.setPrefs({ off: ['dust'] }); Hk.setPrefs({ scope: { tray: 'all', weather: 'chunks', nope: 'all', calendar: 'bad' } });
  eq(J(Hk.prefs().off), ['dust'], 'off 그대로'); eq(J(Hk.prefs().scope), { tray: 'all', weather: 'chunks' }, '아는 위치·값만');
  eq(Hk.scopeFor('tray'), 'all'); eq(Hk.scopeFor('dust'), undefined, '정하지 않은 위치 = 기본 따름');
  Hk.setPrefs({ on: false }); eq(J(Hk.prefs().scope), { tray: 'all', weather: 'chunks' }, '켜기 바꿔도 범위 그대로');
  Hk.setPrefs({ scope: { weather: '' } }); eq(J(Hk.prefs().scope), { tray: 'all' }, '「기본 따름」 = 지움');
  eq(JSON.parse(store['jm.level.hangul']).input, 'dial', '위치별 저장은 jm.level.hangul 을 건드리지 않음');
  eq(J(Hk.mergePrefs({}, { scope: 'x' }).scope), {}, '잘못된 저장값');
}
console.log('hangul-scope ok', n);
