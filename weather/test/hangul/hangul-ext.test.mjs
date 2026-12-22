// 글자 짝꿍 확장 점검(모든 한글·긴 낱말·급식 메뉴·수준별 만들 글자): node weather/test/hangul/hangul-ext.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../../js/hangul-logic.js'), W = require('../../js/hangul-words.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// ① 11172자 전부: 분해(jamoOf) → 조각 합치기 → 조합 왕복, 배치형 판정, 칸이 틀을 틈·겹침 없이 채움
const VV = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅣ', HV = 'ㅗㅛㅜㅠㅡ', MV = 'ㅘㅙㅚㅝㅞㅟㅢ';
let bad = 0, cnt = { v: 0, h: 0, m: 0 }, dblF = 0, cmpV = 0, dblC = 0;
for (let c = 0xAC00; c <= 0xD7A3; c++) {
  const ch = String.fromCharCode(c), j = L.jamoOf(ch);
  const v = j.vp.length > 1 ? L.joinVowel(j.vp[0], j.vp[1]) : j.vp[0], f = j.fp.length > 1 ? L.joinFinal(j.fp[0], j.fp[1]) : (j.fp[0] || '');
  if (L.compose(j.c, v, f) !== ch || v !== j.v || f !== j.f) bad++;
  const want = VV.includes(j.v) ? 'v' : HV.includes(j.v) ? 'h' : MV.includes(j.v) ? 'm' : null;
  if (j.o !== want) bad++; cnt[j.o]++;
  if (j.dblF) dblF++; if (j.cmpV) cmpV++; if (j.dblC) dblC++;
  const roles = L.rolesOf(j, 'hard'); if (roles.some(r => !L.answerOf(j, r))) bad++;
  if (L.syllables(ch)[0].ch !== ch) bad++;
}
eq(bad, 0, '11172자 분해·합치기·조합 왕복 + 배치형'); eq(cnt.v + cnt.h + cnt.m, 11172);
eq(cnt.m, 19 * 7 * 28, '합성형 글자 수'); eq(cmpV, 19 * 7 * 28); eq(dblF, 19 * 21 * 11, '겹받침 글자 수'); eq(dblC, 5 * 21 * 28, '쌍자음 글자 수');
// 11개 겹받침·7개 합성 모음·5개 쌍자음 각각
eq(Object.keys(L.FPARTS).sort(), ['ㄳ', 'ㄵ', 'ㄶ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅄ'].sort(), '겹받침 11개');
Object.entries(L.FPARTS).forEach(([k, [a, b]]) => { eq(L.joinFinal(a, b), k); ok(L.JONG.includes(k)); ok(L.SND_F[k], k + ' 받침 소리'); });
Object.entries(L.VPARTS).forEach(([k, [a, b]]) => { eq(L.joinVowel(a, b), k); eq(L.orientOf(k), 'm'); ok(HV.includes(a) && 'ㅏㅐㅓㅔㅣ'.includes(b), k + ' 가로+세로 조각'); });
eq(L.joinVowel('ㅏ', 'ㅗ'), ''); eq(L.joinFinal('ㄱ', 'ㄱ'), '');
'ㄲㄸㅃㅆㅉ'.split('').forEach(c => { ok(L.SND[c], c + ' 소리'); ok(L.DIS[c] && L.DIS[c].length >= 3, c + ' 보기 짝'); });
L.JUNG.forEach(v => { ok(L.SND[v], v + ' 소리'); ok(L.DIS[v] && L.DIS[v].every(d => d !== v && L.JUNG.includes(d)), v + ' 보기 짝'); });
L.CHO.forEach(c => ok(L.DIS[c] && L.DIS[c].every(d => d !== c && L.CHO.includes(d)), c + ' 자음 보기 짝'));
L.JONG.slice(1).forEach(f => ok(L.sndOf(f, 'f'), f + ' 받침 소리값'));
// 예시 글자
eq(L.decompose('꽃'), { c: 'ㄲ', v: 'ㅗ', f: 'ㅊ' }); ok(!L.jamoOf('꽃').dblF, '꽃 = ㅊ 받침(겹받침 아님)'); ok(L.jamoOf('꽃').dblC, '꽃 = 쌍자음 ㄲ');
eq(L.jamoOf('닭').fp, ['ㄹ', 'ㄱ']); ok(L.jamoOf('닭').dblF); eq(L.jamoOf('뷔').vp, ['ㅜ', 'ㅣ']); eq(L.jamoOf('뷔').o, 'm'); eq(L.jamoOf('페').o, 'v'); eq(L.jamoOf('돼').vp, ['ㅗ', 'ㅐ']);
eq(L.rolesOf(L.jamoOf('닭'), 'hard'), ['c', 'v', 'f', 'f2']); eq(L.rolesOf(L.jamoOf('뷔'), 'hard'), ['c', 'v', 'v2', 'f']); eq(L.rolesOf(L.jamoOf('왕'), 'hard'), ['c', 'v', 'v2', 'f']);
eq(L.rolesOf(L.jamoOf('읽'), 'hard').map(r => L.answerOf(L.jamoOf('읽'), r)), ['ㅇ', 'ㅣ', 'ㄹ', 'ㄱ']);
eq(L.blanksOf({ kind: 'two', si: 1 }, L.jamoOf('뷔'), 'hard'), ['v', 'v2', 'f']); eq(L.answerOf(L.jamoOf('뷔'), 'f'), L.NONE);
// 배치표: 3형 × 받침 × 겹받침 — 칸이 100×100 을 틈·겹침 없이 채움
['v', 'h', 'm'].forEach(o => [false, true].forEach(hf => [false, true].forEach(db => {
  if (db && !hf) return;
  const t = L.layoutOf(o, hf, db), keys = ['c', 'v'].concat(t.v2 ? ['v2'] : [], hf ? ['f'] : [], db ? ['f2'] : []), g = Array.from({ length: 100 }, () => new Array(100).fill(0));
  keys.forEach(k => { const [x, y, w, h] = t[k]; for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) g[j][i]++; });
  ok(g.every(r => r.every(v => v === 1)), o + (hf ? '+받침' : '') + (db ? '+겹받침' : '') + ' 틀을 꽉 채움(틈·겹침 없음)');
})));
eq(L.layoutOf('m', false).v2, [66, 0, 34, 100], '합성형 세로 조각 = 오른쪽 세로로 길게'); eq(L.layoutOf('m', true).f, [0, 62, 100, 38], '합성형 받침 맨 아래');
ok(L.layoutOf('m', false).c[0] === 0 && L.layoutOf('m', false).c[1] === 0 && L.layoutOf('m', false).v[1] === L.layoutOf('m', false).c[3], '초성 왼위 · 가로 조각은 초성 아래');
eq(L.layoutOf('v', true, true).f, [0, 60, 50, 40]); eq(L.layoutOf('v', true, true).f2, [50, 60, 50, 40]);

// ①-2 글자 틀 배치는 목표 글자(정답 음절)로 처음부터 정해요(2026-12-07): frameFor(글자, 수준) — 11172자 × 수준 3
//      학생이 고르는 조각은 인자에 없어요(같은 글자·수준이면 늘 같은 결과). 방향 = 모음 종류, 받침 칸 = 받침 유무, 겹받침 = f/f2, 「없음」 덧칸 = 어려움 + 받침 없음
const Dl = require('../../js/hangul-dial.js');
let fb = 0, fcnt = { v: 0, h: 0, m: 0 }, gcnt = 0;
for (let c = 0xAC00; c <= 0xD7A3; c++) {
  const ch = String.fromCharCode(c), j = L.jamoOf(ch), want = VV.includes(j.v) ? 'v' : HV.includes(j.v) ? 'h' : 'm';
  ['easy', 'normal', 'hard'].forEach(lv => {
    const t = L.frameFor(ch, lv), t2 = L.frameFor(j, lv), base = L.layoutOf(want, !!j.f, j.fp.length > 1);
    if (t.o !== want || t.hasF !== !!j.f || !!t.f2 !== j.dblF || !!t.v2 !== (want === 'm')) fb++;
    if (JSON.stringify(t) !== JSON.stringify(t2)) fb++;                                   // 글자 문자열 · jamoOf 결과 같은 답
    if (['c', 'v', 'v2', 'f', 'f2'].some(k => JSON.stringify(t[k]) !== JSON.stringify(base[k]))) fb++;
    if (t.ghostF !== (lv === 'hard' && !j.f)) fb++; if (t.ghostF) gcnt++;
    const keys = ['c', 'v'].concat(t.v2 ? ['v2'] : [], t.hasF ? ['f'] : [], t.f2 ? ['f2'] : []);
    const area = keys.reduce((a, k) => a + t[k][2] * t[k][3], 0); if (area !== 10000) fb++;   // 틀을 꽉 채움(배치표 격자 시험과 같은 칸)
    if (lv === 'hard') fcnt[t.o]++;
  });
  if (Dl.boardOrient(j) !== (want === 'h' ? 'h' : 'v')) fb++;                              // 다이얼 판도 목표 글자로(가로형 = 자음 위·모음 아래)
}
eq(fb, 0, '11172자 × 3수준: 틀 배치 = 목표 글자(방향·받침·겹받침·「없음」 덧칸) · 다이얼 판 배치'); eq(fcnt.v + fcnt.h + fcnt.m, 11172); eq(fcnt.h, 19 * 5 * 28, '가로형 글자 수'); eq(gcnt, 19 * 21, '「없음」 덧칸 = 어려움 받침 없는 글자');
// 예시: 홍 = 가로형+받침(위 초성 38% · 가운데 중성 28% · 아래 받침 34%), 감 = 세로형+받침, 아기 = 세로형 받침 없음, 우유 = 가로형 받침 없음, 뷔 = 합성형
eq(L.frameFor('홍', 'easy'), { c: [0, 0, 100, 38], v: [0, 38, 100, 28], f: [0, 66, 100, 34], hasF: true, o: 'h', ghostF: false }, '홍 = 가로형 + 받침');
eq([L.frameFor('감').o, L.frameFor('감').hasF], ['v', true]); eq([L.frameFor('아').o, L.frameFor('기').hasF], ['v', false]); eq([L.frameFor('우').o, L.frameFor('유').hasF], ['h', false]);
eq(L.frameFor('뷔', 'easy').o, 'm'); eq(L.frameFor('뷔', 'easy').v2, [66, 0, 34, 100]); ok(L.frameFor('뷔', 'hard').ghostF && !L.frameFor('뷔', 'easy').ghostF, '뷔: 어려움만 「없음」 덧칸');
eq(L.frameFor('아', 'hard').c, [0, 0, 50, 100], '어려움 받침 없는 글자도 칸은 받침 없는 배치 그대로(덧칸은 겹쳐 보이기만)'); eq(L.frameFor('아', 'hard').f, L.GHOST_F);
// 단계·학생 선택과 무관: 낱말의 모든 단계(구경·시범·채우기)에서 그 글자의 틀은 한 가지
['홍합무국', '감', '우유', '뷔페', '닭갈비', '돼지고기김치볶음밥'].forEach(w => ['easy', 'normal', 'hard'].forEach(lv => ['level', 'all'].forEach(sc => {
  const P = L.planWord(lv, w, true, { scope: sc }), seen = {};
  P.steps.forEach(st => { if (st.kind === 'hear') return; const k = JSON.stringify(L.frameFor(P.syls[st.si], lv)); if (seen[st.si] && seen[st.si] !== k) fb++; seen[st.si] = k; });
}))); eq(fb, 0, '단계마다 같은 틀');

// ② 보기 조각: 11172자 × (어려움 모든 칸) — 정답 한 개, 같은 조각 두 번 없음, 같은 칸 조각만
let pb = 0, pc = 0;
for (let c = 0xAC00; c <= 0xD7A3; c += 3) { const j = L.jamoOf(String.fromCharCode(c)); L.rolesOf(j, 'hard').forEach(r => { const a = L.answerOf(j, r), pool = L.poolFor('hard', r, a, c); pc++;
  if (pool.filter(p => L.judge({ r, j: a }, p)).length !== 1 || new Set(pool.map(p => p.j)).size !== pool.length || pool.some(p => p.r !== r) || pool.length !== 4) pb++;
  if (r === 'v2' && pool.some(p => !'ㅏㅓㅣㅐㅔ'.includes(p.j))) pb++; if (r === 'f2' && pool.some(p => !'ㅅㅈㅎㄱㅁㅂㅌㅍ'.includes(p.j))) pb++; }); }
eq(pb, 0, '어려움 보기 조각 ' + pc + '개 모두 바름'); ok(pc > 12000);

// ③ isBuildable 수준별
eq(L.isBuildable('아', 'easy'), true); eq(L.isBuildable('개', 'easy'), false); eq(L.isBuildable('개', 'normal'), true); eq(L.isBuildable('까', 'easy'), false); eq(L.isBuildable('까', 'normal'), true);
eq(L.isBuildable('감', 'easy'), false); eq(L.isBuildable('감', 'normal'), false); eq(L.isBuildable('감', 'hard'), true); eq(L.isBuildable('과', 'normal'), false); eq(L.isBuildable('얘', 'normal'), true, 'ㅒ 보통 허용'); eq(L.isBuildable('예', 'normal'), true, 'ㅖ 보통 허용'); eq(L.isBuildable('얘', 'easy'), false); eq(L.isBuildable('예', 'easy'), false); eq(L.isBuildable('쁜', 'normal'), false, '받침은 보통에서 미리 채움'); eq(L.isBuildable('쨰', 'normal'), true, '쌍자음+ㅒ');
eq(L.isBuildable('닭', 'hard'), true); eq(L.isBuildable('뷔', 'hard'), true); eq(L.isBuildable('a', 'hard'), false); eq(L.isBuildable('아', 'x'), true, '모르는 수준 = 쉬움'); eq(L.isBuildable('개', 3), true);
let ce = 0, cn = 0, ch3 = 0, mono = 0;
for (let c = 0xAC00; c <= 0xD7A3; c++) { const s = String.fromCharCode(c), e = L.isBuildable(s, 'easy'), nn = L.isBuildable(s, 2), h = L.isBuildable(s, 'hard'); ce += e; cn += nn; ch3 += h; if ((e && !nn) || (nn && !h)) mono++; }
eq(ce, 14 * 10, '쉬움 = 기본 자음 14 × 단모음 10'); eq(cn, 19 * 14, '보통 = 자음 19 × (단모음 10 + ㅐㅒㅔㅖ) = 266'); eq(L.VOW_MID, 'ㅐㅒㅔㅖ'); eq(ch3, 11172); eq(mono, 0, '쉬움 ⊂ 보통 ⊂ 어려움');
ok(L.fitsLevel('easy', '아기') && !L.fitsLevel('easy', '사과') && !L.fitsLevel('normal', '감') && L.fitsLevel('hard', '닭갈비'));

// ④ splitWord: 덩어리 1~4글자, 이어 붙이면 원래 낱말(띄어쓰기 뺌)
const SPLIT = { '돼지고기김치볶음밥': '돼지고기|김치|볶음밥', '친환경현미밥': '친환경|현미밥', '토마토스파게티': '토마토|스파게티', '쇠고기미역국': '쇠고기|미역국', '돈육김치찌개': '돈육|김치찌개',
  '카레라이스': '카레|라이스', '치즈떡볶이': '치즈|떡볶이', '바나나우유': '바나나|우유', '감자채볶음': '감자채|볶음', '오이소박이무침': '오이|소박이|무침', '닭갈비': '닭갈비', '사과': '사과', '꽃': '꽃',
  '건새우아욱된장국': '건새우|아욱|된장국', '건새우마늘쫑볶음': '건새우|마늘쫑|볶음', '느타리버섯볶음': '느타리|버섯|볶음', '순살닭볶음탕': '순살|닭볶음탕', '닭다리살간장조림': '닭다리살|간장조림',
  '배추김치': '배추김치', '돼지고기 김치볶음밥': '돼지고기|김치|볶음밥', '가나다라마바사아자차카': '가나다라|마바사아|자차카' };
Object.entries(SPLIT).forEach(([w, want]) => eq(L.splitWord(w).map(c => c.text).join('|'), want, 'splitWord ' + w));
const MEALW = ['돼지고기김치볶음밥', '친환경현미밥', '쇠고기미역국', '닭다리살간장조림', '수제등심돈까스와소스', '양배추샐러드와드레싱', '유기농바나나우유', '애호박새우젓볶음', '콩나물무침', '오징어야채볶음',
  '불고기비빔밥', '삼색나물', '연근조림', '깍두기', '요구르트', '과일샐러드', '고구마맛탕', '해물짬뽕', '짜장덮밥', '참치김치찌개', '크림파스타', '베이컨감자볶음', '돈육장조림', '닭가슴살샐러드', '모둠과일화채'];
let rt = 0;
MEALW.concat(Object.keys(SPLIT)).forEach(w => { const ch = L.splitWord(w), t = w.replace(/\s+/g, '');
  if (ch.map(c => c.text).join('') !== t || ch.some(c => c.n < 1 || c.n > 4 || c.text.length !== c.n || t.substr(c.a, c.n) !== c.text)) rt++; });
// 무작위 한글 글 1~16글자(띄어쓰기 섞음)
let seed = 7; const rnd = k => (seed = (seed * 1103515245 + 12345) % 2147483648) % k;
for (let t = 0; t < 2000; t++) { let w = ''; const len = 1 + rnd(16); for (let i = 0; i < len; i++) w += rnd(9) === 0 && i ? ' ' : String.fromCharCode(0xAC00 + rnd(11172));
  const ch = L.splitWord(w); if (ch.map(c => c.text).join('') !== w.replace(/\s+/g, '') || ch.some(c => c.n < 1 || c.n > 4)) rt++; }
eq(rt, 0, 'splitWord 덩어리 ≤4 · 재결합 일치(급식 25 + 무작위 2000)');
ok(W.MEAL_CHUNKS.length >= 300, '급식 덩어리 사전 넉넉히: ' + W.MEAL_CHUNKS.length);
['밥', '국', '찌개', '볶음', '무침', '조림', '구이', '김치', '돼지', '고기', '닭', '소고기', '감자', '볶음밥', '덮밥', '카레', '스파게티', '샐러드', '주스', '우유', '요구르트', '떡', '전', '튀김', '만두', '잡채', '나물'].forEach(w => ok(L.isChunk(w), '사전 ' + w));
ok(W.MEAL_CHUNKS.every(w => w.length >= 1 && w.length <= 4 && L.wordOk(w)), '사전 덩어리 1~4글자 한글');
eq(L.isLong('돼지고기김치볶음밥'), true); eq(L.isLong('아이스크림콘'), false);

// ⑤ normalizeMenu: 약속 예 + 나이스 실제 형식 20개(늘 배열)
const MENU = [
  ['돼지고기김치볶음밥1.5.6.9.10.', ['돼지고기김치볶음밥']], ['*친환경현미밥', ['친환경현미밥']], ['우유(백색)2.', ['우유']], ['배추김치(완)9.', ['배추김치']], ['요구르트/바나나', ['요구르트', '바나나']],
  ['기장밥 ', ['기장밥']], ['쇠고기미역국 (5.6.13.16.)', ['쇠고기미역국']], ['닭갈비 (5.6.13.15.)', ['닭갈비']], ['배추김치 (9.13.)', ['배추김치']], ['우유 (2.)', ['우유']],
  ['*수제돈까스&소스 (1.2.5.6.10.12.13.)', ['수제돈까스', '소스']], ['친환경 현미밥', ['친환경현미밥']], ['깍두기(완) (9.13.)', ['깍두기']], ['요구르트(블루베리)2.', ['요구르트']], ['스파게티(토마토)1.2.5.6.10.12.13.', ['스파게티']],
  ['Hot치킨&소스 1.5.6', ['치킨', '소스']], ['사과주스(100%)', ['사과주스']], ['[특식]돼지갈비찜', ['돼지갈비찜']], ['★생일케이크', ['생일케이크']], ['열무된장국(조)5.6.9.', ['열무된장국']],
  ['오징어볶음(고)5.6.13.17.18.', ['오징어볶음']], ['미니붕어빵1.2.5.6', ['미니붕어빵']], ['흑미밥<br/>시금치된장국 (5.6.9.)<br/>떡갈비 (1.2.5.6.10.13.16.)<br/>배추김치 (9.)', ['흑미밥', '시금치된장국', '떡갈비', '배추김치']],
  ['바나나우유 (2.)', ['바나나우유']], ['B.L.T샌드위치', ['샌드위치']], ['누룽지탕ⓢ', ['누룽지탕']], ['쌀밥 / 북어국', ['쌀밥', '북어국']], ['잡곡밥<br/>쇠고기미역국5.6.16.', ['잡곡밥', '쇠고기미역국']],
  ['감자조림(국내산)5.6.', ['감자조림']], ['우유(백색)2.<br>우유(백색)2.', ['우유']], ['', []], [null, []], ['1.2.3.', []], ['(완)', []]
];
MENU.forEach(([inp, want]) => eq(L.normalizeMenu(inp), want, 'normalizeMenu ' + JSON.stringify(inp)));
eq(L.normalizeMenu(['우유(백색)2.', '요구르트/우유']), ['우유', '요구르트']); eq(L.normalizeMenuOne('배추김치(완)9.'), '배추김치'); eq(L.normalizeMenuOne(''), '');
L.normalizeMenu(MENU.map(m => m[0]).filter(Boolean)).forEach(w => ok(/^[가-힣]+$/.test(w) && L.wordOk(w), '정리 결과는 한글만 ' + w));

// ⑥ planWord: 만들 글자·미리 채운 글자 나눔, 긴 낱말 덩어리 수(쉬움 1 · 보통 2 · 어려움 전부), 만들 글자 없으면 hear
const PW = (lv, w) => L.planWord(lv, w, true);
eq(PW('easy', '꽃').steps.map(s => s.kind), ['hear']); eq(PW('normal', '꽃').steps.map(s => s.kind), ['hear']); eq(PW('hard', '꽃').build, [0]);
eq(PW('easy', '사과').build, [0]); eq(PW('easy', '사과').pre, [1]); eq(PW('hard', '사과').build, [0, 1]);
eq(PW('easy', '닭갈비').build, [2]); eq(PW('hard', '닭갈비').build, [0, 1, 2]); eq(PW('easy', '뷔페').steps[0].kind, 'hear'); eq(PW('normal', '뷔페').build, [1], '보통: 페(ㅔ)만');
const dg = PW('easy', '돼지고기김치볶음밥'); eq(dg.long, true); eq(dg.buildChunks, [1], '쉬움: 볶음밥(받침뿐) → 앞 덩어리 김치'); eq(dg.keyChunk, 1); eq(dg.build, [5]); eq(dg.steps.map(s => s.kind + s.si), ['see5', 'seq5']);
eq(PW('normal', '돼지고기김치볶음밥').buildChunks, [0, 1]); eq(PW('normal', '돼지고기김치볶음밥').keyChunk, 1); eq(PW('hard', '돼지고기김치볶음밥').keyChunk, 2, '어려움 핵심 = 볶음밥'); eq(PW('hard', '돼지고기김치볶음밥').build.length, 9);
MEALW.forEach(w => ['easy', 'normal', 'hard'].forEach(lv => { const p = PW(lv, w);
  ok(p.build.length + p.pre.length === p.syls.length && p.build.every(i => !p.pre.includes(i)), lv + ' ' + w + ' 나눔');
  ok(p.build.every(i => L.isBuildable(p.syls[i].ch, lv)), lv + ' ' + w + ' 만들 글자는 그 수준에서 만들 수 있음');
  if (p.long) ok(p.buildChunks.length <= { easy: 1, normal: 2, hard: 99 }[lv], lv + ' ' + w + ' 덩어리 수');
  ok(p.steps.length >= 1 && p.steps.every(s => s.kind === 'hear' || p.build.includes(s.si)), lv + ' ' + w + ' 단계');
}));
eq(L.chunkOf(dg.chunks, 5).text, '김치');
// ⑥-2 핵심 덩어리 pickKeyChunks(2026-12-06): 마지막 덩어리(음식 종류) 먼저, 만들 글자 없는 덩어리는 건너뜀, 쉬움 1 · 보통 2 · 어려움 전부
const KC = (w, lv) => L.pickKeyChunks(Array.isArray(w) ? w : L.splitWord(w), lv);
eq(KC(['돼지고기', '김치', '볶음밥'], 'hard'), [0, 1, 2], '어려움 = 전부');
eq(KC(['돼지고기', '김치', '볶음밥'], 'easy'), [1], '돼지고기김치볶음밥 쉬움 → 볶음밥(볶·음·밥 받침)에 만들 글자 없음 → 김치');
eq(KC(['돼지고기', '김치', '볶음밥'], 'normal'), [0, 1], '보통 → 김치 + 그 앞 돼지고기');
eq(KC(['돼지고기', '김치', '볶음밥'], 'hard').slice(-1), [2], '어려움 핵심 = 마지막 볶음밥');
eq(KC(['배추', '김치'], 'easy'), [1], '배추김치 쉬움 = 김치(치)'); eq(KC(['배추', '김치'], 'normal'), [0, 1]);
eq(KC(['꽃게', '탕'], 'easy'), [], '꽃게탕 쉬움: 탕·꽃게 모두 만들 글자 없음 → []'); eq(KC(['꽃게', '탕'], 'normal'), [0], '꽃게탕 보통: 탕 건너뛰고 꽃게(게)');
eq(PW('easy', '꽃게탕').steps.map(s => s.kind), ['hear'], '꽃게탕 쉬움 → 들어요 → 정해요'); eq(PW('normal', '꽃게탕').build, [1], '꽃게탕 보통 → 게');
eq(KC('유기농바나나우유', 'easy'), [2], '마지막 덩어리 우유(동점이어도 마지막)'); eq(KC('유기농바나나우유', 'normal'), [1, 2]);
eq(KC('닭다리살간장조림', 'easy'), [1], '간장조림의 조'); eq(KC([], 'easy'), []); eq(KC(['삶', '닭'], 'normal'), []);
eq(L.splitWord('돼지고기김치볶음밥').map(c => c.text), ['돼지고기', '김치', '볶음밥']);
// ㅒ·ㅖ 보통 허용: 얘기 → 얘·기 둘 다 만들고, 예쁜 → 예만(쁜은 받침 → 미리 채움)
eq(PW('normal', '얘기').build, [0, 1], '보통 얘기 = 얘·기'); eq(PW('easy', '얘기').build, [1], '쉬움 얘기 = 기만');
eq(PW('normal', '예쁜').build, [0], '보통 예쁜 = 예'); eq(PW('normal', '예쁜').pre, [1]); eq(PW('easy', '예쁜').steps[0].kind, 'hear');
ok(L.poolFor('normal', 'v', 'ㅒ', 1).some(p => p.j === 'ㅒ') && L.poolFor('normal', 'v', 'ㅖ', 2).filter(p => p.j === 'ㅖ').length === 1, '보통 조각 트레이에 ㅒ·ㅖ 정답 조각');


// ⑦ 긴 낱말 미리보기 줄: 12~16글자 · 폭 280~1200 → 칸 ≥ 28px, 줄 폭 안, 넓으면 한 줄 · 좁으면 두 줄
for (const w of ['돼지고기김치볶음밥', '수제등심돈까스와소스', '양배추샐러드와드레싱소스', '가나다라마바사아자차카타파하거', '돼지고기김치볶음밥과배추김치랑']) {
  const lens = L.splitWord(w).map(c => c.n);
  for (const Wd of [280, 360, 505, 614, 800, 1208]) { const f = L.fitPreview(lens, Wd);
    ok(f.cell >= 28, w + ' ' + Wd + ' 칸 28px↑ ' + f.cell);
    f.rows.forEach(r => { const k = r.length, nn = r.reduce((s, i) => s + lens[i], 0), width = nn * f.cell + (nn - k) * f.gap + (k - 1) * f.cgap; ok(width <= Wd + 2 || f.cell === 28, w + ' ' + Wd + ' 줄 폭 안 ' + width); });
    if (Wd >= 800) eq(f.rows.length, 1, w + ' 넓으면 한 줄'); if (Wd >= 505 && lens.reduce((a, b) => a + b, 0) <= 16) ok(f.rows.length <= 2, w + ' 두 줄 이하'); } }
// 완성 때 모든 틀(최대 16글자)이 줄 상자 안
[[1208, 560], [505, 380], [614, 150], [1787, 1000]].forEach(([Wb, Hb]) => { for (let k = 7; k <= 16; k++) { const r = L.layoutFrames(k, Wb, Hb, 0, { final: true });
  r.rect.forEach(a => ok(a.x >= -1 && a.y >= -1 && a.x + a.w <= Wb + 1 && a.y + a.h <= Hb + 1 && a.w >= 24, Wb + 'x' + Hb + ' n' + k + ' 완성 틀 상자 안')); } });

// ⑧ 낱말 공급자(Promise)·get·all·item·그림 없는 낱말
W.provider('meal', () => Promise.resolve(['돼지고기김치볶음밥1.5.6.9.10.', '*친환경현미밥', { word: '우유(백색)2.' }, 'abc', '요구르트']));
W.provider('day', () => ['월요일', { word: '오늘', emoji: '📅' }]);
const meal = await W.get('meal'); eq(meal.map(e => e.word), ['돼지고기김치볶음밥', '친환경현미밥', '우유', '요구르트']); ok(meal.every(e => e.source === 'meal' && e.id && Array.isArray(e.chunks)), '항목 형식');
eq(meal[0].chunks, ['돼지고기', '김치', '볶음밥']); eq(meal[0].emoji, '🍛', '급식 이모지'); ok(meal[2].pic, '우유는 그림 있음');
eq((await W.get('nope')), []);
W.provider('meal2', () => ['요구르트/바나나', { word: '쌀밥<br/>북어국', source: 'meal' }]); eq((await W.get('meal2')).map(e => e.word), ['요구르트', '바나나', '쌀밥', '북어국'], '여러 항목 메뉴 글은 나눔'); W.provider('meal2', null); eq((await W.get('day')).map(e => e.word), ['월요일', '오늘']);
const allw = await W.all(); ok(allw.some(e => e.word === '아기') && allw.some(e => e.word === '돼지고기김치볶음밥') && allw.some(e => e.word === '월요일'), 'all = 공급자 + 기본');
eq(new Set(allw.map(e => e.word)).size, allw.length, 'all 같은 낱말 하나');
eq(W.get('아기').word, '아기', 'get(낱말) 예전 쓰임'); eq(W.item('우유(백색)2.', 'meal').word, '우유'); eq(W.item('1.2.'), null);
W.provider('err', () => { throw new Error('x'); }); eq(await W.get('err'), []); W.provider('rej', () => Promise.reject(new Error('x'))); eq(await W.get('rej'), []);
['meal', 'day', 'err', 'rej'].forEach(k => W.provider(k, null)); eq(W.providers(), []);
ok(W.pic({ word: '월요일', source: 'day' }).includes('📅'), '그림 없는 낱말 = 글자 카드 + 출처 아이콘'); ok(W.pic(W.item({ word: '오늘', emoji: '🌞' })).includes('🌞'));
ok(/^<img/.test(W.pic({ word: '사과', pic: 'img/a.png' })), 'pic 경로 → img'); ok(W.pic({ word: '사과', pic: '<svg></svg>' }) === '<svg></svg>');
eq(W.emojiFor('배추김치'), '🥬'); eq(W.emojiFor('닭갈비'), '🍖'); eq(W.emojiFor('바나나우유'), '🥛'); eq(W.emojiFor('컴퓨터'), '');
eq(W.sourceInfo('meal').name, '급식');

console.log('hangul-ext: ' + n + ' 검사 통과');
