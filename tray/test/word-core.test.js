// node tray/test/word-core.test.js — 「낱말 만들기」·「칠판 놀이」 규칙: 낱말 뽑기·글자 섞기·빈칸·카드·투표
const assert = require('assert'), fs = require('fs'), path = require('path');
const C = require('../js/core.js'), W = require('../js/word-core.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const rd = f => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');

// 메뉴 이름 → 낱말
Object.entries({ 수제야채피클: '피클', 투움바파스타: '파스타', 티라미수케이크: '케이크', 리코타치즈과일샐러드: '샐러드', 닭살찹스테이크: '찹스테이크', 배추김치: '김치', 메론: '메론', 흑미밥: '흑미밥',
  양념두부조림: '두부조림', 쇠고기미역국: '미역국', 애호박새우살볶음: '볶음', 호박잎된장국: '된장국', 안동찜닭: '찜닭', 배: '', '': '' }).forEach(([a, b]) => eq(W.coreWord(a), b, a));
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
eq(items.map(i => i.short), ['파스타', '찹스테이크', '피클', '피클', '배'], '메뉴마다 하나씩, 하나도 안 빠짐');
eq(items.map(i => i.full), ['투움바파스타', '닭살찹스테이크', '수제야채피클', '오이피클', '배']);
eq(W.groups('안동찜닭'), ['안동찜닭'], '네 글자까지는 나누지 않음'); eq(W.groups('분모자순살안동찜닭'), ['분모자', '순살', '안동찜닭']); eq(W.groups('수제야채피클'), ['수제', '야채피클']); eq(W.groups('쇠고기미역국'), ['쇠고기', '미역국']);
names.forEach(x => { const h = W.hangul(x); ok(W.groups(x).join('') === h, x + ' 묶음을 이으면 이름 전부'); ok(W.rows(h).flat().length === h.length && W.rows(h).length <= 2, x + ' 줄 나누기'); });
const many = W.wordItems([...slots, ...names.filter((_, i) => i % 12 === 0).map((x, i) => ({ key: 'n' + i, name: x, photo: null }))]);
for (let s = 0; s < 12; s++) many.forEach(it => {
  const others = many.filter(x => x !== it).slice(0, 5).map(x => x.full);
  [1, 2, 3].forEach(lv => ['w2', 'w3', 'w4', 'w5'].forEach(st => {
    const P = W.puzzle(st, it, others, C.rng(s), lv), L = [...P.word], m = it.name + ' ' + st + ' ' + lv;
    assert.strictEqual(P.word, lv === 1 ? it.short : it.full, m + ': 수준마다 낱말이 정해져 있음'); assert.strictEqual(P.ghost, st === 'w2');
    assert.deepStrictEqual(P.rounds.flatMap(x => x.idx), L.map((_, i) => i), m + ': 칸이 빠지지 않음');
    if (st !== 'w3') assert.strictEqual(P.given.length, 0, m + ': 미리 놓인 글자가 없음'); else assert.strictEqual(L.length - P.given.length, lv === 3 && L.length > 3 ? 2 : 1, m);
    if (lv !== 2 || st === 'w3') assert.strictEqual(P.rounds.length, 1, m);
    P.rounds.forEach(q => {
      const need = q.idx.filter(i => !P.given.includes(i)).map(i => L[i]), extra = [...q.tiles];
      need.forEach(c => { assert.ok(extra.includes(c), m); extra.splice(extra.indexOf(c), 1); });
      assert.ok(extra.every(c => !L.includes(c)), m + ': 섞은 글자는 낱말에 없는 글자');
      if (st === 'w2' || st === 'w4') { assert.strictEqual(extra.length, 0); if (new Set(need).size > 1) assert.notDeepStrictEqual(q.tiles, need, m + ': 섞인 차례는 정답과 다름'); } else assert.ok(extra.length >= 2, m);
    });
  }));
}); n++;
eq(W.parseWordLv(null), 2, '처음에는 이름 전부'); eq(W.parseWordLv('1'), 1);
eq(W.puzzle('w6', W.chunkItems(slots)[2], [], C.rng(1)).parts, ['수제', '야채', '피클']);
[1, 2, 3].forEach(lv => { const d = W.memoryDeck(slots.concat(slots.map(s => ({ ...s, name: s.name + '밥' }))), lv, C.rng(3)); eq(d.length, [0, 6, 8, 12][lv]); ok(d.every(c => d.filter(x => x.pair === c.pair).length === 2)); eq(d.some(c => c.face === 'name'), lv > 1); });
eq(W.winners([1, 3, 3]), [1, 2]); eq(W.winners([0, 0]), []);
eq(W.josa('피클', '이', '가'), '피클이'); eq(W.josa('파스타', '이에요', '예요'), '파스타예요'); eq(W.josa('피클', '으로', '로'), '피클로');
eq(W.parseAct('w4,p2'), { word: 'w4', play: 'p2' }); eq(W.parseAct('깨짐'), { word: 'w1', play: 'p1' }); eq(W.parsePlayLv('9'), 1);
const b = rd('tray/js/board.js'); [...W.ACTS.word, ...W.ACTS.play].forEach(a => ok(new RegExp('\\b' + a.id + ': \\w+').test(b), a.id + ' 화면 있음'));
console.log('OK ' + n + ' checks');
