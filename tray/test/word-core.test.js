// node tray/test/word-core.test.js — 「낱말 만들기」·「칠판 놀이」 규칙: 낱말 뽑기·글자 섞기·빈칸·카드·투표
const assert = require('assert'), fs = require('fs'), path = require('path');
const C = require('../js/core.js'), W = require('../js/word-core.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const rd = f => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');

// 메뉴 이름 → 낱말
Object.entries({ 수제야채피클: '피클', 투움바파스타: '파스타', 티라미수케이크: '케이크', 리코타치즈과일샐러드: '샐러드', 닭살찹스테이크: '찹스테이크', 배추김치: '김치', 메론: '메론', 흑미밥: '흑미밥',
  양념두부조림: '두부조림', 쇠고기미역국: '미역국', 애호박새우살볶음: '볶음', 호박잎된장국: '된장국', 배: '', '': '' }).forEach(([a, b]) => eq(W.coreWord(a), b, a));
eq(W.chunks('수제야채피클'), ['수제', '야채', '피클']); eq(W.chunks('깍두기'), null);
const names = [...JSON.parse(rd('photos_food.json')), ...JSON.parse(rd('tray/data/baebong/photo-names.json'))];
names.forEach(x => {   // 그림이 있는 모든 메뉴(정문·배봉)
  const h = W.hangul(x), w = W.coreWord(x), c = W.chunks(x);
  ok(!w || (h.endsWith(w) && w.length >= 2 && w.length <= 6), x + ' → ' + w);
  ok(!c || (c.join('') === h && c.length >= 2 && c.length <= 4), x + ' → ' + c);
});
ok(names.filter(x => !W.coreWord(x)).length <= 5, '낱말을 못 뽑는 메뉴는 아주 적음');

const slots = ['투움바파스타', '닭살찹스테이크', '수제야채피클', '오이피클', '배'].map((x, i) => ({ key: 's' + i, name: x, photo: null }));
const items = W.wordItems(slots);
eq(items.map(i => i.word), ['파스타', '찹스테이크', '피클', '오이피클'], '같은 낱말은 한 번만, 한 글자는 뺌');
eq(items[2].before, '수제야채');
for (let s = 0; s < 40; s++) items.forEach(it => {
  const r = C.rng(s), others = items.filter(x => x !== it).map(x => x.word), L = [...it.word];
  const p2 = W.puzzle('w2', it, others, r), p3 = W.puzzle('w3', it, others, r), p4 = W.puzzle('w4', it, others, r), p5 = W.puzzle('w5', it, others, r);
  assert.ok(p2.ghost && !p4.ghost && !p5.ghost, '연한 글자는 2단계만');
  assert.deepStrictEqual([...p4.tiles].sort(), [...L].sort()); assert.notDeepStrictEqual(p4.tiles, L, '섞인 차례는 정답과 다름');
  assert.strictEqual(p3.given.length, L.length - 1); const miss = L.findIndex((_, i) => !p3.given.includes(i));
  assert.strictEqual(p3.tiles.filter(t => t === L[miss]).length, 1); assert.strictEqual(p3.tiles.length, 3); assert.ok(p3.tiles.filter(t => t !== L[miss]).every(t => !L.includes(t)));
  const extra = [...p5.tiles]; L.forEach(c => extra.splice(extra.indexOf(c), 1)); assert.ok(extra.length >= 2 && extra.every(c => !L.includes(c)), '섞은 글자는 낱말에 없는 글자');
}); n++;
eq(W.puzzle('w6', W.chunkItems(slots)[2], [], C.rng(1)).parts, ['수제', '야채', '피클']);
[1, 2, 3].forEach(lv => { const d = W.memoryDeck(slots.concat(slots.map(s => ({ ...s, name: s.name + '밥' }))), lv, C.rng(3)); eq(d.length, [0, 6, 8, 12][lv]); ok(d.every(c => d.filter(x => x.pair === c.pair).length === 2)); eq(d.some(c => c.face === 'name'), lv > 1); });
eq(W.winners([1, 3, 3]), [1, 2]); eq(W.winners([0, 0]), []);
eq(W.josa('피클', '이', '가'), '피클이'); eq(W.josa('파스타', '이에요', '예요'), '파스타예요'); eq(W.josa('피클', '으로', '로'), '피클로');
eq(W.parseAct('w4,p2'), { word: 'w4', play: 'p2' }); eq(W.parseAct('깨짐'), { word: 'w1', play: 'p1' }); eq(W.parsePlayLv('9'), 1);
const b = rd('tray/js/board.js'); [...W.ACTS.word, ...W.ACTS.play].forEach(a => ok(new RegExp('\\b' + a.id + ': \\w+').test(b), a.id + ' 화면 있음'));
console.log('OK ' + n + ' checks');
