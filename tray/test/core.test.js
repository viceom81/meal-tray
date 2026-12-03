// node tray/test/core.test.js — 오늘 메뉴와 사진·이름 일치 검증
const fs = require('fs'), path = require('path'), assert = require('assert');
const C = require('../js/core.js');
const root = path.join(__dirname, '..', '..');
const names = JSON.parse(fs.readFileSync(path.join(root, 'photos_food.json'), 'utf8'));
const foodCut = Object.fromEntries(names.map(n => [n, true]));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// 1) 모든 사진 목록 이름은 실제 파일이 있다
names.forEach(x => ok(fs.existsSync(path.join(root, 'photos_food', x + '.png')), '사진 파일 없음: ' + x));

// 2) 루트 index.html 의 clean/classify/SLOTS 와 같은 결과(규칙 복사본이 어긋나지 않았는지)
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const grab = re => { const m = html.match(re); assert.ok(m, '루트 index.html 에서 못 찾음: ' + re); return m[0]; };
const src = [grab(/const KIM = .*;/), grab(/const FRU = .*;/), grab(/const SOUP = .*;/), grab(/function clean\(s\)\{[\s\S]*?\n\}/), grab(/function classify\(items\)\{[\s\S]*?\n\}/), grab(/const SLOTS = \{[\s\S]*?\n\};/)].join('\n');
const R = new Function(src + '; return {clean, classify, SLOTS};')();
const samples = [
  ['흑미밥', '콩비지찌개', '임연수카레구이(5.6)', '삼색나물무침', '배추김치(9)', '메론', '우유'],
  ['스파게티', '마늘빵', '피클', '요플레', '사과', '오이피클', '딸기'],
  ['나물비빔밥', '냉이된장국', '돈육전', '깍두기', '귤'],
  ['@카레라이스', '미역국', '*단무지', '고구마맛탕', '감귤']
];
samples.forEach(s => assert.deepStrictEqual(C.classify(s), R.classify(s)));
ok(true, 'classify 동일');
assert.deepStrictEqual(JSON.parse(JSON.stringify(C.SLOTS)), JSON.parse(JSON.stringify(R.SLOTS))); ok(true, 'SLOTS 동일');

// 3) 목업 오늘 메뉴: 6칸, 이름·사진 일치, 단계별 검증 통과
const day = C.mockDay('20261203');
const exp = { rice: '흑미밥', soup: '콩비지찌개' };
assert.strictEqual(day.rice, exp.rice); assert.strictEqual(day.soup, exp.soup);
assert.deepStrictEqual(day.small, ['임연수카레구이', '삼색나물무침', '배추김치', '메론']); ok(true, '목업 분류');
for (let lv = 1; lv <= 4; lv++) {
  for (let att = 0; att < 30; att++) {
    const r = C.buildRound({ day, level: lv, foodCut, allNames: names, attempt: att });
    assert.deepStrictEqual(C.validateRound(r, foodCut), []);
    ok(r.slots.length === 6, '칸 수');
    r.slots.forEach(s => { const c = r.cards.find(x => x.today && x.name === s.name); ok(c && c.photo === C.photoPath(s.name) && s.photo === c.photo, '칸-카드-사진 일치 ' + s.name); });
    if (lv === 4) { ok(r.cards.length === 10, '후보 10장'); r.cards.filter(c => !c.today).forEach(c => ok(!r.slots.some(s => C.similar(s.name, c.name)), '오늘 메뉴와 겹침 ' + c.name)); }
    else ok(r.cards.every(c => c.today), '1~3단계는 오늘 카드만');
  }
}
// 4) 사진 없는 메뉴: 오류가 아니라 대체 카드(photo=null), 이름은 그대로
const np = C.mockDay('20261203', 'nophoto');
const rn = C.buildRound({ day: np, level: 2, foodCut, allNames: names });
assert.deepStrictEqual(C.validateRound(rn, foodCut), []);
const miss = rn.cards.find(c => c.name === '새로나온쌈장무침'); ok(miss && miss.photo === null, '사진 없음 대체');

// 5) 고의로 어긋난 데이터는 검증이 잡는다
const bad = C.buildRound({ day, level: 4, foodCut, allNames: names });
bad.cards.find(c => !c.today).name = bad.slots[0].name; ok(C.validateRound(bad, foodCut).length > 0, '겹치는 헷갈리는 카드 감지');
const bad2 = C.buildRound({ day, level: 2, foodCut, allNames: names });
bad2.cards[0].photo = C.photoPath('메론'); ok(C.validateRound(bad2, foodCut).length > 0, '사진-이름 불일치 감지');
const bad3 = C.buildRound({ day, level: 2, foodCut, allNames: names }); bad3.cards.pop(); ok(C.validateRound(bad3, foodCut).length > 0, '카드 부족 감지');

// 6) NEIS 응답 파싱·주말·없는 날
const j = { mealServiceDietInfo: [{}, { row: [{ MMEAL_SC_NM: '중식', MLSV_YMD: '20261203', DDISH_NM: '흑미밥<br/>콩비지찌개 (5.9)<br/>메론' }, { MMEAL_SC_NM: '석식', MLSV_YMD: '20261203', DDISH_NM: '라면' }] }] };
const pd = C.parseNeis(j, '20261203'); ok(pd.rice === '흑미밥' && pd.soup === '콩비지찌개' && !JSON.stringify(pd).includes('5.9'), '알레르기 번호 제거');
ok(C.parseNeis(j, '20261204') === null && C.parseNeis({ RESULT: { CODE: 'INFO-200' } }, '20261203') === null, '급식 없는 날');
ok(C.isWeekend('20261205') && !C.isWeekend('20261203') && C.addDays('20261231', 1) === '20270101', '날짜 계산');
console.log('OK ' + n + ' checks');
