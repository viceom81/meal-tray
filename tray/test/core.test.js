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
ok(C.LEVELS[1].name==='같은 그림 찾기'&&C.LEVELS[2].name==='흑백 그림 보고 찾기'&&C.LEVELS[3].name==='이름 보고 놓기'&&C.LEVELS[4].name==='골라서 차리기'&&!C.LEVELS[5], '새 단계 이름');
for (let lv = 1; lv <= 4; lv++) {
  for (let att = 0; att < 30; att++) {
    const r = C.buildRound({ day, level: lv, foodCut, allNames: names, attempt: att });
    assert.deepStrictEqual(C.validateRound(r, foodCut), []);
    ok(r.slots.length === 6, '칸 수');
    r.slots.forEach(s => { const c = r.cards.find(x => x.today && x.name === s.name); ok(c && c.photo === C.photoPath(s.name) && s.photo === c.photo, '칸-카드-사진 일치 ' + s.name); });
    if (lv <= 2) r.slots.forEach(s => { ok(s.sample && s.sample.src === s.photo && s.sample.mode === (lv === 1 ? 'color' : 'bw'), '견본=정답 사진 ' + lv + ' ' + s.name); });
    else r.slots.forEach(s => ok(!s.sample, '3·4단계는 견본 없음'));
    if (lv === 2) ok(r.cfg.labels === false && r.slots.every(s => !s.forceLabel), '2단계는 이름표 숨김');
    if (lv === 4) { ok(r.cards.length === 10, '후보 10장'); r.cards.filter(c => !c.today).forEach(c => ok(!r.slots.some(s => C.similar(s.name, c.name)), '오늘 메뉴와 겹침 ' + c.name)); }
    else ok(r.cards.every(c => c.today), '1~3단계는 오늘 카드만');
  }
}
// 4) 사진 없는 메뉴: 오류가 아니라 대체 카드(photo=null), 이름은 그대로
const np = C.mockDay('20261203', 'nophoto');
const rn = C.buildRound({ day: np, level: 2, foodCut, allNames: names });
assert.deepStrictEqual(C.validateRound(rn, foodCut), []);
for (let lv = 1; lv <= 4; lv++) {
  const q = C.buildRound({ day: np, level: lv, foodCut, allNames: names });
  assert.deepStrictEqual(C.validateRound(q, foodCut), []);
  const sl = q.slots.find(s => s.name === '새로나온쌈장무침');
  ok(sl.photo === null && sl.sample === null, '사진 없는 칸은 견본 없음 ' + lv);
  if (lv === 2) ok(sl.forceLabel === true, '2단계 사진 없는 칸은 이름표로 대체');
}
const miss = rn.cards.find(c => c.name === '새로나온쌈장무침'); ok(miss && miss.photo === null, '사진 없음 대체');

// 5) 고의로 어긋난 데이터는 검증이 잡는다
const bad = C.buildRound({ day, level: 4, foodCut, allNames: names });
bad.cards.find(c => !c.today).name = bad.slots[0].name; ok(C.validateRound(bad, foodCut).length > 0, '겹치는 헷갈리는 카드 감지');
const bad2 = C.buildRound({ day, level: 2, foodCut, allNames: names });
bad2.cards[0].photo = C.photoPath('메론'); ok(C.validateRound(bad2, foodCut).length > 0, '사진-이름 불일치 감지');
const bad3 = C.buildRound({ day, level: 2, foodCut, allNames: names }); bad3.cards.pop(); ok(C.validateRound(bad3, foodCut).length > 0, '카드 부족 감지');

const bad4 = C.buildRound({ day, level: 2, foodCut, allNames: names }); bad4.slots[0].sample.src = C.photoPath('메론'); ok(C.validateRound(bad4, foodCut).length > 0, '견본-정답 불일치 감지');
const bad5 = C.buildRound({ day, level: 2, foodCut, allNames: names }); bad5.slots[0].sample.mode = 'color'; ok(C.validateRound(bad5, foodCut).length > 0, '견본 종류 불일치 감지');
const bad6 = C.buildRound({ day, level: 2, foodCut, allNames: names }); bad6.slots[1].sample = null; ok(C.validateRound(bad6, foodCut).length > 0, '견본 누락 감지');
// 6) NEIS 응답 파싱·주말·없는 날
const j = { mealServiceDietInfo: [{}, { row: [{ MMEAL_SC_NM: '중식', MLSV_YMD: '20261203', DDISH_NM: '흑미밥<br/>콩비지찌개 (5.9)<br/>메론' }, { MMEAL_SC_NM: '석식', MLSV_YMD: '20261203', DDISH_NM: '라면' }] }] };
const pd = C.parseNeis(j, '20261203'); ok(pd.rice === '흑미밥' && pd.soup === '콩비지찌개' && !JSON.stringify(pd).includes('5.9'), '알레르기 번호 제거');
ok(C.parseNeis(j, '20261204') === null && C.parseNeis({ RESULT: { CODE: 'INFO-200' } }, '20261203') === null, '급식 없는 날');
ok(C.isWeekend('20261205') && !C.isWeekend('20261203') && C.addDays('20261231', 1) === '20270101', '날짜 계산');
// 7) 따라 쓰기(순수 로직): 설정 기본값·저장값, 줄 나누기, 배치, 차례, 획 경로
const td = C.parseTrace(null); ok(td[1] === false && td[2] === false && td[3] === true && td[4] === false, '따라 쓰기 기본: 3단계만 켬');
ok(C.TRACE_KEY === 'jm-tray.trace', '설정 키');
ok(JSON.stringify(C.parseTrace('망가진{')) === JSON.stringify(td) && JSON.stringify(C.parseTrace('[true]')) === JSON.stringify(td), '깨진 저장값은 기본값');
const t1 = C.parseTrace(JSON.stringify({ 1: true, 3: false, 9: true, 2: 'yes' })); ok(t1[1] === true && t1[3] === false && t1[2] === false && !(9 in t1), '저장값 읽기(불린만, 1~4단계만)');
const t2 = C.setTrace(td, 1, true); ok(t2[1] === true && td[1] === false && t2[3] === true, 'setTrace 는 새 객체');
ok(C.parseTrace(JSON.stringify(C.setTrace(t2, 3, false)))[3] === false, '저장→읽기 왕복');
ok(JSON.stringify(C.setTrace(td, 7, true)) === JSON.stringify(td), '없는 단계는 무시');
assert.deepStrictEqual(C.traceLines('메론'), ['메론']);
assert.deepStrictEqual(C.traceLines('삼색나물무침'), ['삼색나물무침']);
assert.deepStrictEqual(C.traceLines('임연수카레구이'), ['임연수', '카레구이']);
assert.deepStrictEqual(C.traceLines('새로나온쌈장무침'), ['새로나온', '쌈장무침']);
assert.deepStrictEqual(C.traceLines('수제 돈까스 정식'), ['수제', '돈까스 정식']);   // 띄어쓰기·낱말 묶음에서만 나눔(길이 차가 같으면 앞쪽)
ok(C.traceLines('가나다라마바사아자차카타파하').length === 3, '아주 긴 이름은 세 줄'); ok(true, '줄 나누기');
['흑미밥', '삼색나물무침', '임연수카레구이', '새로나온쌈장무침', '가나다라마바사아자차카타파하'].forEach(nm => {
  const L = C.traceLayout(nm);
  ok(L.cells.map(c => c.ch).join('') === Array.from(nm).filter(c => c !== ' ').join(''), '배치 글자 순서 ' + nm);
  ok(L.cells.every(c => c.x - c.w / 2 >= 0 && c.x + c.w / 2 <= L.vbW && c.y - c.h / 2 >= 0 && c.y + c.h / 2 <= L.vbH), '배치가 판 안 ' + nm);
  ok(L.pen > 0 && L.stroke > 0 && L.dash.length === 2, '펜·점선 굵기 ' + nm);
});
ok(C.traceLayout('흑미밥').vbW / C.traceLayout('흑미밥').vbH > 1.8 && C.traceLayout('임연수카레구이').lines.length === 2, '긴 이름은 두 줄 배치');
ok(C.traceLayout('흑미밥').vbW === C.traceLayout('흑미밥').vbW && JSON.stringify(C.traceLayout('메론')) === JSON.stringify(C.traceLayout('메론')), '같은 이름은 같은 배치(판·이름표 획 위치 일치)');
assert.deepStrictEqual(C.traceQueue(['s1', 's2', 'rice', 'soup'], { s1: 't0', rice: 't2', soup: 't3' }, { rice: { strokes: [] } }), ['s1', 'soup']);
assert.deepStrictEqual(C.traceQueue(['s1'], {}, {}), []); ok(true, '따라 쓰기 차례(칸 순서, 놓은 칸만, 쓴 칸 빼고)');
ok(C.strokePath([]) === '' && C.strokePath([[1, 2]]) === 'M1 2l0.1 0' && C.strokePath([[1.04, 2], [3.26, 4]]) === 'M1 2L3.3 4', '획 경로');
// 8) 펜 굵기 4단계: 기본=가장 굵게(예전 굵기), 점점 가늘게, 글자 칸에 비례, 저장값 읽기
ok(C.PENW_KEY === 'jm-tray.penw' && C.PEN_WIDTHS.length === 4, '굵기 4단계');
ok(C.parsePenW(null) === 0 && C.parsePenW('') === 0 && C.parsePenW('9') === 0 && C.parsePenW('-1') === 0 && C.parsePenW('2.5') === 0 && C.parsePenW('x') === 0, '굵기 저장값 기본/잘못된 값 → 가장 굵게');
ok(C.parsePenW('3') === 3 && C.parsePenW('1') === 1, '굵기 저장값 읽기');
const LW = C.traceLayout('흑미밥');
ok(C.penWidth(LW, 0) === LW.pen, '가장 굵게 = 예전 굵기');
ok([0, 1, 2].every(i => C.penWidth(LW, i) > C.penWidth(LW, i + 1)) && C.penWidth(LW, 3) > 0, '단계마다 가늘어짐');
ok(C.penWidth(C.traceLayout('임연수카레구이'), 2) === C.penWidth(LW, 2), '굵기는 글자 칸(가상 단위) 기준이라 이름·판 크기와 무관한 비율');
// 점선 굵기 3단계(배봉초 의견 2026-12-23): 기본=보통(예전보다 가늘게), 저장값 읽기 · 한 획 지우기
ok(C.DOTW_KEY === 'jm-tray.dotw' && C.DOT_WIDTHS.length === 3 && C.DOT_WIDTHS[0].k === 1 && C.DOT_WIDTHS[1].k > C.DOT_WIDTHS[2].k && C.DOT_WIDTHS[1].k < 1, '점선 굵기 3단계');
ok([null, '', '3', '-1', '1.5', 'x'].every(v => C.parseDotW(v) === 1) && C.parseDotW('0') === 0 && C.parseDotW('2') === 2, '점선 굵기 저장값');
const st3 = [{ p: 1 }, { p: 2 }, { p: 3 }]; ok(C.undoStroke(st3).length === 2 && C.undoStroke(st3)[1] === st3[1] && st3.length === 3 && C.undoStroke([]).length === 0 && C.undoStroke(null).length === 0, '한 획 지우기(원본은 그대로)');
ok(C.parseLine(null) === 0 && C.parseLine('x') === 0 && C.parseLine('solid') === 1, '글자 테두리: 기본 점선, 실선 기억');
ok(C.parseFont(null) === 0 && C.parseFont('x') === 0 && C.FONTS[C.parseFont('batang')].n === '바탕', '글자체: 기본 바른펜, 저장값 읽기');
// 지우개: 문지른 자리만 지우고 남은 부분은 조각으로(원본은 그대로) · 조각은 한 획으로 되돌리기
{
  const line = { c: '#000', w: 4, g: 1, p: [[0, 50], [100, 50]] }, far = { c: '#000', w: 4, g: 2, p: [[0, 90], [100, 90]] }, src = [line, far];
  const cut = C.eraseStrokes(src, [50, 40], [50, 60], 10);
  ok(cut.length === 3 && cut[2] === far && cut[0].g === 1 && cut[1].g === 1 && src.length === 2 && line.p.length === 2, '지우개: 가운데만 지우면 두 조각, 다른 획은 그대로');
  ok(cut[0].p.every((p) => p[0] <= 38) && cut[1].p.every((p) => p[0] >= 62), '지우개: 문지른 폭만 지움');
  ok(C.eraseStrokes(src, [50, 0], [60, 0], 10) === src, '지우개: 닿지 않으면 그대로');
  ok(C.eraseStrokes([{ c: '#000', w: 4, p: [[5, 5]] }], [5, 5], [5, 5], 10).length === 0, '지우개: 점도 지움');
  ok(C.eraseStrokes([line], [0, 50], [100, 50], 10).length === 0, '지우개: 빨리 문질러도 지나간 길을 다 지움');
  ok(C.undoStroke([far, cut[0], cut[1]]).length === 1, '한 획 지우기: 지우개로 나뉜 조각은 같이');
}
// 이름 줄 나누기: 낱말 가운데서 끊지 않기(2026-12 배봉초 식판 연계)
[['임연수카레구이', ['임연수', '카레구이']], ['목화솜등심탕수육', ['목화솜', '등심탕수육']], ['중국식치킨양상추샐러드', ['중국식치킨', '양상추샐러드']], ['액상요구르트', ['액상', '요구르트']], ['소시지회오리감자', ['소시지', '회오리감자']], ['곤약면골뱅이무침', ['곤약면', '골뱅이무침']], ['크림치즈꽈배기', ['크림치즈', '꽈배기']]].forEach(([n, want]) => {
  assert.deepStrictEqual(C.breakName(n, 2), want, '줄 나누기 ' + n);
});
ok(true, '낱말 묶음 줄 나누기');
{
  const fs2 = require('fs'), nm = JSON.parse(fs2.readFileSync(__dirname + '/../data/baebong/photo-names.json', 'utf8'));
  nm.concat(JSON.parse(fs2.readFileSync(__dirname + '/../../photos_food.json', 'utf8'))).forEach(n => {
    const ls = C.breakName(n, 2);
    assert.strictEqual(ls.join('').replace(/ /g, ''), n.replace(/ /g, ''), '글자가 빠지지 않음 ' + n);
    assert.ok(ls.length <= 2 && ls.every(l => l.length > 0), '두 줄 이하 ' + n);
  });
  ok(true, '배봉·정문 사진 이름 전부 두 줄 이하·글자 보존');
}

// 배봉 식판: 사진 없는 비슷한 메뉴에 정문 그림 별칭(2026-12-08) — 배봉 사진 > 정문 그림 이름 같음 > 별칭표, 정문은 불변
{
  const fs3 = require('fs'), rd = f => JSON.parse(fs3.readFileSync(__dirname + '/../../' + f, 'utf8'));
  const own = rd('tray/data/baebong/photo-names.json'), alias = rd('tray/data/baebong/photo-alias.json'), menus = rd('tray/data/baebong/neis-menus.json').menus;
  const sp = {}; own.forEach(n => { sp[n] = 'photos_baebong/' + n + '.jpg'; });
  const fc = {}; rd('photos_food.json').forEach(n => { fc[n] = true; });
  const al = alias.aliases, eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
  ok(alias.version === 1 && Object.keys(al).length >= 1, '별칭표 형식');
  Object.keys(al).forEach(k => {
    ok(fc[al[k]] || (alias.rule[k] === 'manual' && sp[al[k]]), '별칭 대상은 정문 그림 목록(사람이 정한 별칭은 배봉 사진도)에 있음: ' + k + ' → ' + al[k]);
    ok(!sp[k], '배봉 사진이 있는 이름은 별칭표에 없음: ' + k);
    ok(/^[가-힣]+$/.test(k), '별칭 열쇠는 한글만: ' + k);
  });
  // 우선순위: 배봉 사진 > 별칭
  assert.strictEqual(C.resolvePhoto('가래떡구이', fc, sp, { '가래떡구이': '요플레' }), sp['가래떡구이'], '배봉 사진이 별칭보다 먼저');
  assert.strictEqual(C.resolvePhoto('떠먹는요구르트', fc, sp, al), '../photos_food/' + encodeURIComponent('요플레') + '.png', '별칭: 떠먹는요구르트 → 요플레 그림');
  assert.strictEqual(C.resolvePhoto('하얀콩비지찌개', fc, sp, al), '../photos_food/' + encodeURIComponent('콩비지찌개') + '.png', '별칭: 하얀콩비지찌개 → 콩비지찌개 그림');
  assert.strictEqual(C.resolvePhoto('요구르트', fc, null, null), C.photoPath('요구르트'), '정문 그림 이름이 그대로 같으면 그대로');
  assert.strictEqual(C.resolvePhoto('새로나온쌈장무침', fc, sp, al), null, '모르는 이름은 사진 없음');
  // 사람이 정한 별칭(2026-12-12): 그림이 배봉 사진일 수도 있음
  assert.strictEqual(C.resolvePhoto('샐프미니새우버거', fc, sp, al), sp['미니새우버거'], '별칭: 샐프미니새우버거 → 배봉 미니새우버거 사진');
  assert.strictEqual(C.resolvePhoto('발아현미밥', fc, sp, al), C.photoPath('현미밥'), '별칭: 발아현미밥 → 정문 현미밥 그림');
  assert.strictEqual(C.resolvePhoto('샐프미니새우버거', fc, null, null), null, '정문(학교 사진·별칭 없음)은 그대로 사진 없음');
  ok(true, '사진 찾기 우선순위');
  // 정문 불변: 별칭표·학교 사진이 없으면 예전 규칙(foodCut[이름] ? 정문 그림 : null)과 모든 이름에서 같음
  const names = new Set(), slotsBefore = [];
  Object.keys(menus).forEach(d => { const c = C.classify(menus[d]); const sl = C.slotsOf({ ymd: d, rice: c.rice, soup: c.soup, small: c.small }); Object.keys(sl).forEach(k => { names.add(sl[k]); slotsBefore.push(sl[k]); }); });
  ['쌀밥', '요구르트', '떠먹는요구르트', '하얀콩비지찌개', ...names].concat(Object.keys(fc)).forEach(n => {
    assert.strictEqual(C.resolvePhoto(n, fc, null, null), fc[n] ? C.photoPath(n) : null, '정문(학교 사진·별칭 없음)은 예전과 같음: ' + n);
  });
  ok(true, '정문 동작 불변');
  // 배봉 식판 덮임: 별칭으로 새로 덮인 칸 수·배봉 사진 칸은 그대로
  let before = 0, after = 0, fresh = [];
  slotsBefore.forEach(n => { const p0 = C.resolvePhoto(n, fc, sp, null), p1 = C.resolvePhoto(n, fc, sp, al); if (p0) before++; if (p1) after++; if (p0) assert.strictEqual(p1, p0, '이미 사진이 있던 칸은 그대로: ' + n); else if (p1) fresh.push(n); });
  eq(slotsBefore.length, 1216, '배봉 식판 칸 수(2025-12-01~2026-12-24, 210일)');
  eq([before, after], [1115, 1131], '배봉 식판 사진 있는 칸 전/후(2026-12-12: 사람이 정한 별칭 7종 + 새 그림 8장)');
  eq([...new Set(fresh)].sort(), ['la갈비구이', '과일샐러드', '떠먹는요구르트', '매콤닭다리살치킨스테이크', '발아현미밥', '샐프미니새우버거', '액상요구르트', '요구르트100', '우리밀찹쌀도넛', '우엉쇠고기삼각주먹밥', '직화바로피자', '짜먹는 요구르트2', '하얀콩비지찌개'], '새로 덮인 메뉴 13종');
  ok(true, '배봉 덮임 1102→1107칸 (90.6%→91.0%)');
  // 별칭표는 도구로 만든 것과 같음
  const cp2 = require('child_process');
  cp2.execFileSync(process.execPath, [__dirname + '/../../tools/build-baebong-alias.mjs', '--check'], { stdio: 'pipe' });
  ok(true, '별칭표가 tools/build-baebong-alias.mjs 결과와 같음');
}

console.log('OK ' + n + ' checks');
