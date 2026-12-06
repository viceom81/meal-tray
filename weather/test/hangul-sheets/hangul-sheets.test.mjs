// node weather/test/hangul-sheets/hangul-sheets.test.mjs — 글자 짝꿍 학습지: 틀 비율·낱말 자모·쪽 만들기 검사
import { readFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url).pathname.replace(/\/$/, '');
const H = await import(root + '/worksheet/hangul-sheets.js');
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };

// 1) FRAME_LAYOUT = 설계서 배치표(값 그대로) = 목업의 상수표
const EXPECT = { v: { nof: { c: [0, 0, 50, 100], v: [50, 0, 50, 100] }, f: { c: [0, 0, 50, 60], v: [50, 0, 50, 60], f: [0, 60, 100, 40] } },
  h: { nof: { c: [0, 0, 100, 55], v: [0, 55, 100, 45] }, f: { c: [0, 0, 100, 38], v: [0, 38, 100, 28], f: [0, 66, 100, 34] } } };
ok(JSON.stringify(H.FRAME_LAYOUT) === JSON.stringify(EXPECT), 'FRAME_LAYOUT 이 설계서 배치표와 같아요');
const mock = readFileSync(root + '/mockup/hangul-flip-v2.html', 'utf8');
const m = mock.match(/var FRAME_LAYOUT=(\{[\s\S]*?\n\});/);
ok(m && JSON.stringify(new Function('return ' + m[1])()) === JSON.stringify(H.FRAME_LAYOUT), '목업 FRAME_LAYOUT 과 같아요');
const mw = mock.match(/var WORDS=(\{[^;]*\});/);
const MW = new Function('return ' + mw[1])();
for (const k of Object.keys(MW)) for (const w of MW[k]) ok(H.WORDS[k] && H.WORDS[k].includes(w), '목업 낱말 ' + w + ' 가 학습지 낱말에 있어요');

// 2) 칸이 틀(100×100)을 틈·겹침 없이 채우는지
for (const o of ['v', 'h']) for (const f of ['nof', 'f']) {
  const cells = Object.values(H.FRAME_LAYOUT[o][f]); const grid = Array.from({ length: 100 }, () => new Array(100).fill(0));
  for (const [x, y, w, h] of cells) for (let i = y; i < y + h; i++) for (let j = x; j < x + w; j++) grid[i][j]++;
  ok(grid.every(r => r.every(v => v === 1)), `${o}/${f} 칸이 틀을 정확히 채워요`);
}
ok(H.FRAME_LAYOUT.v.f.f[3] === 40 && H.FRAME_LAYOUT.h.f.c[3] === 38, '받침 높이 40 / 38');

// 3) 틀 SVG: 정사각형·칸 비율
for (const [ch, o, hf] of [['아', 'v', 0], ['우', 'h', 0], ['감', 'v', 1], ['곰', 'h', 1]]) {
  for (const S of [22.5, 40, 61.3, 80]) {
    const svg = H.frameSvg({ ch, S, cells: { c: 'blank', v: 'blank', f: 'blank' } });
    const w = +svg.match(/<svg[^>]*? width="([\d.]+)mm"/)[1], h = +svg.match(/<svg[^>]*? height="([\d.]+)mm"/)[1];
    ok(w === h && w === S, `${ch} 틀 ${S}mm 가로세로 1:1`);
    ok(svg.includes('viewBox="0 0 100 100"'), '틀 viewBox 100×100');
    ok(svg.includes(`data-o="${o}"`) && svg.includes(`data-hf="${hf}"`), ch + ' 배치 종류');
    const cells = [...svg.matchAll(/data-r="(\w)" data-box="([\d,]+)"/g)].map(x => [x[1], x[2]]);
    const lay = H.FRAME_LAYOUT[o][hf ? 'f' : 'nof'];
    ok(cells.length === Object.keys(lay).length && cells.every(([r, b]) => b === lay[r].join(',')), `${ch} 칸 비율 = FRAME_LAYOUT`);
  }
}

// 4) 낱말 자모 목록
const all = Object.values(H.WORDS).flat();
ok(all.length >= 20, '낱말 20개 이상: ' + all.length);
for (const w of all) {
  ok(H.wordOk(w), w + ' 단모음·기본 자음·단순 받침만');
  const i = H.wordInfo(w);
  ok(i.n === w.length && i.n >= 1 && i.n <= 6, w + ' 글자 수');
  ok(i.syl.every((s, k) => H.compose(s.c, s.v, s.f) === w[k]), w + ' 분해 → 조합 왕복');
  ok(i.pieces.length === i.syl.reduce((a, s) => a + 2 + (s.hasF ? 1 : 0), 0), w + ' 조각 수');
  ok(H.PICS[w] && H.PICS[w].startsWith('<svg'), w + ' 그림');
}
const ag = H.wordInfo('아기');
ok(ag.pieces.map(p => p.r + p.j).join() === 'cㅇ,vㅏ,cㄱ,vㅣ', '아기 = ㅇㅏ ㄱㅣ');
ok(H.wordInfo('감').pieces.map(p => p.r + p.j).join() === 'cㄱ,vㅏ,fㅁ' && H.wordInfo('감').syl[0].ori === 'v', '감 = ㄱ ㅏ ㅁ(받침) 세로');
ok(H.wordInfo('곰').syl[0].ori === 'h' && H.wordInfo('우유').syl.every(s => s.ori === 'h' && !s.hasF), '곰·우유 가로 모음형');
ok(H.wordInfo('아이스크림콘').n === 6 && H.wordInfo('아이스크림콘').syl[5].f === 'ㄴ', '6글자 아이스크림콘');
ok(!H.wordOk('과자') && !H.wordOk('꿀') && !H.wordOk('닭'), '이중모음·쌍자음·겹받침 제외');
for (const t of ['easy', 'normal', 'hard']) ok(H.WORD_TIERS[t].every(w => all.includes(w)), t + ' 추천 낱말이 목록에 있어요');

// 5) 쪽 만들기: 모든 학습지 × 수준 × 방향 × 크기 × 글자 수(2·6글자 포함)
const ids = H.SHEETS.map(s => s.id);
ok(ids.length === 7 && H.SHEETS.every(s => s.level >= 0 && s.level <= 5), '학습지 7종, 단계 0~5');
let pages = 0;
for (const tier of ['easy', 'normal', 'hard']) for (const orient of ['port', 'land']) for (const size of ['A4', 'A3']) for (const answer of [false, true]) {
  const out = H.buildPages({ ids, tier, orient, size, answer, ansPage: true, guide: true, words: ['아기', '감', '곰', '우유', '아이스크림콘', '도토리나무', '하모니카'] });
  pages += out.length;
  ok(out.length >= 8 && out.every(p => p.html.includes('hs-page') && !/undefined|NaN/.test(p.html)), `${tier}/${orient}/${size}/${answer} 쪽 생성`);
  ok(out.every(p => p.html.includes('서울정문학교 글자 짝꿍')), '쪽 하단 출처');
}
ok(pages > 100, '쪽 ' + pages);
// 평가지 문항 수·정답지 쪽
for (const [tier, nq] of [['easy', 6], ['normal', 6], ['hard', 5]]) {
  const o = H.buildPages({ ids: ['check'], tier, words: H.WORD_TIERS[tier], orient: 'port', ansPage: true });
  ok(o.length === 2 && o[1].html.includes('정답지') && !o[0].html.includes('정답지'), tier + ' 평가지 + 정답지 쪽');
  ok((o[0].html.match(/class="hs-qn"/g) || []).length === nq, tier + ' 문항 ' + nq);
}
// 낱말마다 한 쪽
ok(H.buildPages({ ids: ['frames'], tier: 'easy', words: ['아기', '감', '아이스크림'] }).length === 3, '②는 낱말마다 한 쪽');
// 2글자·6글자 틀 한 변이 몸통 안
for (const n of [2, 3, 4, 5, 6]) for (const land of [false, true]) {
  const F = H.fitFrames(n, land ? 224 : 186, land ? 90 : 120, land ? 56 : 80);
  ok(F.side >= 20 && F.rows * F.side <= (land ? 90 : 120) + .01 && F.per * F.side <= (land ? 224 : 186) + .01, `${n}글자 ${land ? '가로' : '세로'} 틀 ${F.side}mm`);
}
console.log(`${n}개 확인 ${fails ? fails + '개 실패' : '모두 통과'}`);
process.exit(fails ? 1 : 0);
