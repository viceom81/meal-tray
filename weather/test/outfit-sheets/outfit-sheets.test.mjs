// node weather/test/outfit-sheets/outfit-sheets.test.mjs — 옷차림 학습지 12종: 수준·날씨·비·미세먼지별 생성, 정답 = 상황판 옷 규칙
import { readFileSync } from 'node:fs';
import { load } from './loadenv.mjs';
const root = new URL('../../', import.meta.url).pathname.replace(/\/$/, '');
const w = load(root);
for (const k of ['JMTempBands', 'JMOutfitKit', 'JMOutfit', 'WEATHER_CONFIG']) globalThis[k] = w[k];
const C = await import(root + '/worksheet/outfit-sheets-core.js');
const S = await import(root + '/worksheet/outfit-sheets.js');
const W = await import(root + '/worksheet/worksheet.js');
const TB = globalThis.JMTempBands, K = globalThis.JMOutfitKit;
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };

// 0) 기온 숫자를 규칙에 새로 적지 않았는지(대표 기온 상수 REP_TEMP 한 줄만 허용)
const src = readFileSync(root + '/worksheet/outfit-sheets-core.js', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
ok(!/(feels|temp|band\w*)\s*[<>]=?\s*-?\d/.test(src), '기온 숫자 비교가 없어요');
ok(C.LEVELS.length === 6 && C.SHEETS.length === 12, '6단계 · 12종');
ok(C.SHEETS.every(s => s.level >= 0 && s.level <= 5), '단계 번호');
for (const l of [0, 1, 2, 3, 4, 5]) ok(C.SHEETS.some(s => s.level === l), l + '단계에 학습지가 있어요');

// 1) 4칸 낱말은 temp-bands 그대로
const WORDS = TB.S4.map(s => s.word);
ok(JSON.stringify(WORDS.slice().sort()) === JSON.stringify(['따뜻해요', '더워요', '쌀쌀해요', '추워요'].sort()), '4칸 낱말 ' + WORDS);
for (const s of C.S4_ORDER) {
  const sc = C.scenarioFixed(s);
  ok(sc.s4 === s && sc.word === TB.s4(s).word, s + ' 대표 기온이 4칸과 맞아요(' + sc.s4 + ')');
}

// 2) 모든 조합에서 만들어지고 정답이 규칙과 맞아요
const items = new Set(); let combos = 0;
const P = C.neutralPlans();
for (const s4 of C.S4_ORDER) for (const rain of [false, true]) for (const dust of [1, 3]) {
  const sc = C.scenarioFixed(s4, { rain, dust });
  const plan = K.plan(sc.plan.env, dust, true);                         // 같은 계산을 한 번 더
  ok(JSON.stringify(plan.items) === JSON.stringify(sc.items), `${s4} 정답 = 옷차림 창 계산`);
  ok(rain === (!!sc.rain), `${s4} 비 표시`); ok(dust < 3 || sc.items.includes('mask'), `${s4} 미세먼지 나쁨이면 마스크`);
  for (const choices of ['few', 'many']) for (const sh of C.SHEETS) {
    combos++;
    let m; try { m = C.buildSheet(sh.id, sc, { choices }); } catch (e) { ok(false, `${sh.id}/${s4}/${rain}/${dust}/${choices} 만들기 오류 ${e.message}`); continue; }
    const tag = `${sh.id}/${s4}${rain ? '+비' : ''}${dust > 1 ? '+먼지' : ''}/${choices}`;
    const keys = [];
    const check = (k, where) => { keys.push(k); ok(k && C.labelOf(k) && C.labelOf(k) !== k && !!C.itemSrc(k), `${tag} ${where} 옷 이름·그림 ${k}`); items.add(k); };
    const noDup = (arr, where) => ok(new Set(arr).size === arr.length, `${tag} ${where} 중복 ${arr}`);
    if (sh.id === 'same') {
      ok(m.rows.length === 3, tag + ' 3줄');
      m.rows.forEach(r => { r.choices.forEach(c => check(c.key, '보기')); noDup(r.choices.map(c => c.key), '보기'); ok(r.choices.filter(c => c.ok).length === 1 && r.choices.find(c => c.ok).key === r.target, tag + ' 같은 그림 정답 1개'); ok(r.choices.length === (choices === 'few' ? 3 : 4), tag + ' 보기 수'); });
    } else if (sh.id === 'color') {
      m.items.forEach(k => check(k, '색칠')); ok(m.items.length === (choices === 'few' ? 3 : 4), tag + ' 개수'); noDup(m.items, '색칠');
    } else if (sh.id === 'line') {
      ok(m.left.length === m.right.length && m.links.length === m.left.length, tag + ' 짝 수');
      noDup(m.right, '오른쪽'); ok(new Set(m.links.map(l => l.to)).size === m.links.length, tag + ' 일대일');
      m.left.forEach((l, i) => { check(l.item, '짝'); ok(m.right[m.links[i].to] === l.item, tag + ' 선 정답'); ok(l.word === TB.s4(l.s4).word, tag + ' 낱말'); ok(P[l.s4].items.includes(l.item), tag + ' 짝 옷은 그 칸 옷'); });
      ok(m.links.some((l, i) => l.to !== i), tag + ' 오른쪽이 섞여 있어요');
    } else if (['sort2', 'sortwx', 'sort4'].includes(sh.id)) {
      const all = m.zones.flatMap(z => z.items); all.forEach(k => check(k, '분류')); noDup(all, '분류');
      ok(JSON.stringify(m.cards.map(c => c.key).sort()) === JSON.stringify(all.slice().sort()), tag + ' 오릴 카드 = 칸 정답');
      m.cards.forEach(c => ok(m.zones.find(z => (z.s4 || z.key) === c.zone).items.includes(c.key), tag + ' 카드의 칸'));
      ok(m.zones.every(z => z.items.length >= 1), tag + ' 빈 칸 없음');
      if (sh.id === 'sort2') { for (const z of m.zones) for (const k of z.items) { ok(P[z.s4].items.includes(k), tag + ' 칸 옷 ' + k); const other = z.s4 === 'cold' ? ['warm', 'hot'] : ['cold', 'cool']; ok(other.every(o => !P[o].items.includes(k)), tag + ' 반대쪽에 없는 옷 ' + k); } }
      if (sh.id === 'sort4') for (const z of m.zones) for (const k of z.items) ok(P[z.s4].items.includes(k), tag + ' 칸 옷 ' + k);
    } else if (sh.id === 'thermo') {
      m.rows.forEach(r => { r.choices.forEach(c => check(c.key, '보기')); noDup(r.choices.map(c => c.key), '보기'); ok(r.choices.filter(c => c.ok).length === 1, tag + ' 정답 1개'); const okk = r.choices.find(c => c.ok).key; ok(P[r.s4].items.includes(okk), tag + ' 정답은 그 칸 옷'); r.choices.filter(c => !c.ok).forEach(c => ok(!P[r.s4].items.includes(c.key), tag + ' 틀린 보기는 그 칸 옷이 아님 ' + c.key)); });
    } else if (['today', 'bag'].includes(sh.id)) {
      const list = sh.id === 'today' ? m.choices : m.rows; list.forEach(c => check(c.key, '보기')); noDup(list.map(c => c.key), '보기');
      list.filter(c => c.ok).forEach(c => ok(sc.items.includes(c.key), tag + ' 정답은 오늘 옷 ' + c.key));
      list.filter(c => !c.ok).forEach(c => ok(!sc.items.includes(c.key), tag + ' 틀린 보기는 오늘 옷이 아님 ' + c.key));
      if (sh.id === 'today') { ok(list.filter(c => c.ok).length >= 1, tag + ' 정답 있음'); ok(list.length === (choices === 'few' ? 4 : 6), tag + ' 보기 수 ' + list.length); ok(list.filter(c => c.ok).every(c => sc.shown.includes(c.key)), tag + ' 정답은 보여 줄 정답'); }
      else ok(choices === 'few' ? list.length === 4 : (list.length >= 4 && list.length <= 5), tag + ' 줄 수 ' + list.length);
    } else if (sh.id === 'dress') {
      m.slots.forEach(s => check(s.key, '칸')); ok(m.slots.length >= 1 && m.slots.every(s => sc.items.includes(s.key)), tag + ' 칸 옷은 오늘 옷');
      m.cards.forEach(c => { check(c.key, '카드'); ok(c.ok === sc.items.includes(c.key), tag + ' 카드 정답 표시'); });
      ok(m.slots.every(s => m.cards.some(c => c.key === s.key && c.ok)), tag + ' 칸마다 붙일 카드');
    } else if (sh.id === 'reason') {
      ok(m.feel.filter(f => f.ok).length === 1 && m.feel.find(f => f.ok).s4 === sc.s4, tag + ' 느낌 정답');
      ok(m.wear.filter(c => c.ok).length === 1 && sc.items.includes(m.wear.find(c => c.ok).key), tag + ' 옷 정답'); m.wear.forEach(c => check(c.key, '옷'));
      ok(m.sentence.because.includes(sc.word.replace('워요', '').replace('해요', '').replace('요', '')) || /니까$/.test(m.sentence.because), tag + ' ~니까 ' + m.sentence.because);
      ok(['을', '를'].includes(m.sentence.eul), tag + ' 조사');
    } else if (sh.id === 'diary') {
      m.mine.forEach(k => check(k, '입은 옷')); ok(m.feelChoices.filter(f => f.ok).length === 1, tag + ' 느낌'); ok(m.wxChoices.includes(sc.wxIcon), tag + ' 날씨 그림');
    }
    // 그리기: 쪽 하나가 만들어지고 정답지에서만 정답 표시가 늘어나요
    for (const ans of [false, true]) {
      const r = S.renderPage(sh.id, { sc, choices, answer: ans, orient: 'portrait', char: 'jeongi' });
      ok(r.html.includes('os-page') && !/undefined|NaN/.test(r.html), `${tag} 그리기 undefined 없음`);
      const rings = (r.html.match(/os-ring/g) || []).length, filled = (r.html.match(/os-slot filled/g) || []).length;
      if (!ans) ok(rings === 0 && filled === 0, tag + ' 문제지에는 정답 표시 없음');
      else if (sh.id === 'line') ok(r.html.includes('os-links'), tag + ' 정답지에는 정답 선');
      else if (!['color', 'diary'].includes(sh.id)) ok(rings + filled > 0, tag + ' 정답지에는 정답 표시');
    }
  }
}
// 3) 오늘 자료로(실제 오늘 날씨 모양) 정답이 옷차림 창과 같아요
for (const [state, temp, dust] of [['clear', -3, 2], ['rain', 8, 3], ['snow', 1, 1], ['cloudy', 14, 2], ['clear', 19, 1], ['rain', 24, 2], ['clear', 31, 1]]) {
  const b = W.normalizeBoard(W.mockBoard({ state, temp, dust })), sc = C.scenarioFromBoard(b);
  const plan = K.plan(b.env, b.dust.grade, true);
  ok(JSON.stringify(plan.items) === JSON.stringify(sc.items), `오늘(${state} ${temp}°) 정답 = 옷차림 창`);
  ok(sc.word === TB.s4OfBand(plan.band).word, `오늘 ${temp}° 낱말 ${sc.word}`);
  for (const id of ['today', 'dress', 'bag', 'reason', 'diary']) { const m = C.buildSheet(id, sc, { choices: 'many' }); ok(!!m, `오늘 ${id}`); const g = C.guideFor(id, m); ok(g.answer && g.goal && !/undefined/.test(JSON.stringify(g)), `안내 ${id}`); }
  const r = S.renderPage('today', { sc, choices: 'few', answer: true });
  ok((r.html.match(/os-ring/g) || []).length === r.m.choices.filter(c => c.ok).length, `오늘 학습지 정답 동그라미 수 ${temp}°`);
}
// 4) 안내 쪽 · 가로
{
  const sc = C.scenarioFixed('hot'), ms = C.SHEETS.map(s => C.buildSheet(s.id, sc, {}));
  const d = document0();
  function document0() { const o = { innerHTML: '' }; S.renderSet(o, { sc, ids: C.SHEETS.map(s => s.id), choices: 'few', guide: true, orient: 'land', bw: true }); return o.innerHTML; }
  ok((d.match(/class="ws-page os-page/g) || []).length === 13, '12장 + 안내 쪽');
  ok(d.includes('land') && d.includes('bw'), '가로·흑백 표시');
  for (const m of ms) ok(C.guideFor(m.id, m).tip.length > 5, '안내 ' + m.id);
}
console.log(`옷 종류 ${items.size}가지 · 조합 ${combos}개 · 확인 ${n}개`);
if (fails) { console.log(fails + '개 실패'); process.exit(1); } else console.log('모두 통과');
