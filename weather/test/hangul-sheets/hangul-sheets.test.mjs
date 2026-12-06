// node weather/test/hangul-sheets/hangul-sheets.test.mjs — 글자 짝꿍 학습지: 틀 비율(합성·겹받침)·낱말 자모·긴 낱말 쪽 나누기·자모 카드·급식 정리·쪽 만들기 검사
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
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
ok(ids.length === 9 && H.SHEETS.every(s => s.level >= 0 && s.level <= 5), '학습지 9종(⑧ 급식 글자 판 · ⑨ 요일 글자 판), 단계 0~5');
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

// 6) 모든 한글: 합성 모음(ㄱ자) 틀·겹받침 틀 — 칸이 틀을 정확히 채우고, 틀 SVG 칸 = layoutOf
for (const o of ['v', 'h', 'm']) for (const hf of [false, true]) for (const dbl of hf ? [false, true] : [false]) {
  const lay = H.layoutOf(o, hf, dbl);
  ok(H.layoutCovers(lay), `${o}/${hf ? 'f' : 'nof'}${dbl ? '/겹' : ''} 칸이 틀을 정확히 채워요`);
}
ok(JSON.stringify(H.FRAME_LAYOUT_M) === JSON.stringify({ nof: { c: [0, 0, 66, 54], v: [0, 54, 66, 46], v2: [66, 0, 34, 100] }, f: { c: [0, 0, 66, 36], v: [0, 36, 66, 26], v2: [66, 0, 34, 62], f: [0, 62, 100, 38] } }), '합성형 대체표 값');
for (const [ch, o, roles] of [['과', 'm', 'c,v,v2'], ['광', 'm', 'c,v,v2,f'], ['의', 'm', 'c,v,v2'], ['닭', 'v', 'c,v,f,f2'], ['꽃', 'h', 'c,v,f'], ['뷔', 'm', 'c,v,v2'], ['페', 'v', 'c,v'], ['없', 'v', 'c,v,f,f2']]) {
  const d = H.decompose(ch), lay = H.layoutOf(o, !!d.f, !!H.FPARTS[d.f]);
  for (const S of [22, 40, 70]) {
    const svg = H.frameSvg({ ch, S, cells: { c: 'ans', v: 'ans', v2: 'ans', f: 'ans', f2: 'ans' } });
    const cells = [...svg.matchAll(/data-r="(\w+)" data-box="([\d,.]+)"/g)].map(x => [x[1], x[2]]);
    ok(svg.includes(`data-o="${o}"`) && cells.map(c => c[0]).join() === roles && cells.every(([r, b]) => b === lay[r].join(',')), `${ch} ${S}mm 칸 ${roles} = 배치표`);
    ok(+svg.match(/width="([\d.]+)mm"/)[1] === S && +svg.match(/height="([\d.]+)mm"/)[1] === S, `${ch} ${S}mm 1:1`);
  }
}
ok(H.frameSvg({ ch: '과', S: 40, cells: { c: 'ans', v: 'ans' } }).match(/data-j="([^"]+)"/g).join() === 'data-j="ㄱ",data-j="ㅗ",data-j="ㅏ"', '과 = ㄱ + ㅗ(가로 조각) + ㅏ(세로 조각)');
ok(H.wordInfo('닭').pieces.map(p => p.r + p.j).join() === 'cㄷ,vㅏ,fㄹ,f2ㄱ', '닭 = ㄷ ㅏ ㄹ+ㄱ(겹받침 조각 2개)');
const issues = [];
for (let code = 0xAC00; code <= 0xD7A3; code += 37) { const ch = String.fromCharCode(code), i = H.wordInfo(ch); if (!H.layoutCovers(i.syl[0].lay) || i.syl[0].cells.some(c => !c.j)) issues.push(ch); }
ok(!issues.length, '한글 11172자(37자 간격 표본) 모두 틀·조각이 있어요 ' + issues.slice(0, 5).join(''));

// 7) 수준별 「미리 채워진 글자」 규칙(= js/hangul-logic.js isBuildable)
const CB = [['아', 'easy', true], ['감', 'easy', false], ['꼬', 'easy', false], ['꼬', 'normal', true], ['개', 'normal', true], ['얘', 'normal', true], ['예', 'normal', true], ['얘', 'easy', false], ['과', 'normal', false], ['과', 'hard', true], ['닭', 'hard', true], ['감', 'normal', false]];
for (const [ch, t, e] of CB) ok(H.canBuild(ch, t) === e, `${ch} ${t} 만들기 ${e}`);
ok(H.buildPages({ ids: ['frames'], tier: 'easy', words: ['뷔페'] })[0].html.includes('hs-pre'), '쉬움 뷔페 = 회색 미리 채운 글자');

// 8) 자모 카드 수: 쉬움은 확장 카드 숨김 · 보통 + 쌍자음 5·ㅐㅒㅔㅖ · 어려움 + 이중모음 11·겹받침 11(+그 밖의 받침 10)
const cnt = (t, words = ['아기']) => { const r = { c: 0, v: 0, f: 0, x: 0 }; H.cardSections({ tier: t, words, plans: {} }).forEach(s => { r[s.r] += s.items.filter(Boolean).length; if (/쌍자음|이중모음|겹받침|그 밖의/.test(s.title || '')) r.x += s.items.length; }); return r; };
const ce = cnt('easy', ['꽃게탕', '뷔페', '아기']), cn = cnt('normal'), chd = cnt('hard');
ok(ce.x === 0 && H.cardSections({ tier: 'easy', words: ['꽃게탕', '뷔페', '아기'], plans: {} }).every(s => s.items.every(j => H.CONS_OK.includes(j) || H.VOW_OK.includes(j) || H.FIN_OK.includes(j))), '쉬움 카드: 확장 자모 없음');
ok(cn.c === 19 && cn.v === 14 && cn.f === 6 && cn.x === 9, `보통 카드 자음 19·모음 14(ㅐㅒㅔㅖ)·받침 6 (${cn.c}·${cn.v}·${cn.f}·${cn.x})`);
ok(['ㅒ', 'ㅖ'].every(j => H.TIER_SET.normal.v.includes(j)) && H.cardSet('normal').v.some(g => g.items.includes('ㅒ') && g.items.includes('ㅖ')), '보통 조각·카드 세트에 ㅒ·ㅖ');
ok(H.canBuild('얘', 'normal') && H.canBuild('예', 'normal') && !H.canBuild('얘', 'easy') && !H.canBuild('쁜', 'normal'), '대체 규칙: ㅒ·ㅖ 보통 허용');
ok(chd.c === 19 && chd.v === 21 && chd.f === 27 && chd.x === 5 + 11 + 10 + 11, `어려움 카드 자음 19·모음 21·받침 27 (${chd.c}·${chd.v}·${chd.f})`);
const cardPages = H.buildPages({ ids: ['cards'], tier: 'hard', words: ['아기'] });
ok(cardPages.length >= 2 && cardPages.every(p => !/NaN|undefined/.test(p.html)), '어려움 카드 쪽 ' + cardPages.length);
const pcCount = cardPages.reduce((a, p) => a + (p.html.match(/class="hs-pc"/g) || []).length, 0);
ok(pcCount >= 67, '어려움 카드 그림 ' + pcCount + '장(빈 카드 포함)');

// 9) 급식 정리 · 긴 낱말 덩어리
for (const [a, b] of [['돼지고기김치볶음밥(1.5.9.10)', '돼지고기김치볶음밥'], ['*친환경현미밥5.6.', '친환경현미밥'], ['배추김치(완)9.', '배추김치'], ['@꽃게탕 (5.6.9.13)', '꽃게탕'], ['우유(백색)2.', '우유']]) ok(H.normalizeMenu(a) === b, `정리 ${a} → ${H.normalizeMenu(a)}`);
ok(H.parseWordList('돼지고기김치볶음밥(1.5.9), 뷔페*<br/>꽃게탕 5.6, , abc').join() === '돼지고기김치볶음밥,뷔페,꽃게탕', '쉼표·줄바꿈 여러 낱말 정리');
ok(H.splitWord('돼지고기김치볶음밥').join('/') === '돼지고기/김치/볶음밥', '덩어리 돼지고기/김치/볶음밥');
ok(H.splitWord('친환경현미밥').join('/') === '친환경/현미밥', '덩어리 친환경/현미밥');
for (const w of ['돼지고기김치볶음밥', '친환경돼지고기김치볶음밥', '가나다라마바사아자차카타파하', '닭갈비', '아이스크림콘']) { const c = H.splitWord(w); ok(c.join('') === w && c.every(x => x.length >= 1 && x.length <= 4), w + ' 덩어리 1~4글자 ' + c.join('/')); }
const pl = H.planWord('돼지고기김치볶음밥', 'normal');
ok(pl.long && pl.chunks.filter(c => c.blank).length === 2 && pl.act.every(si => H.canBuild('돼지고기김치볶음밥'[si], 'normal')), '보통 긴 낱말 = 덩어리 2개');
ok(H.planWord('돼지고기김치볶음밥', 'easy').chunks.filter(c => c.blank).length === 1 && H.planWord('돼지고기김치볶음밥', 'hard').act.length === 9, '쉬움 1개 · 어려움 전부(9글자)');
{ /* 핵심 덩어리(대체 코드 — 공용 모듈 없이): 마지막 덩어리 먼저, 만들 글자 없는 덩어리는 건너뜀 */
  const kc = (w, t) => H.planWord(w, t).chunks.filter(c => c.blank).map(c => c.text).join('+'), key = (w, t) => (H.planWord(w, t).chunks.find(c => c.key) || {}).text;
  ok(kc('돼지고기김치볶음밥', 'easy') === '김치' && key('돼지고기김치볶음밥', 'easy') === '김치', '대체: 쉬움 = 김치(볶음밥은 받침뿐) ' + kc('돼지고기김치볶음밥', 'easy'));
  ok(kc('돼지고기김치볶음밥', 'normal') === '돼지고기+김치' && key('돼지고기김치볶음밥', 'normal') === '김치', '대체: 보통 = 돼지고기+김치 ' + kc('돼지고기김치볶음밥', 'normal'));
  ok(key('돼지고기김치볶음밥', 'hard') === '볶음밥', '대체: 어려움 핵심 = 볶음밥');
  ok(H.pickKeyChunks([{ i: 0, text: '꽃게' }, { i: 1, text: '탕' }], 'easy', c => [...c.text].filter(ch => H.canBuild(ch, 'easy')).length).length === 0, '대체: 꽃게|탕 쉬움 = 고를 덩어리 없음');
  ok(H.pickKeyChunks([{ i: 0, text: '배추' }, { i: 1, text: '김치' }], 'easy', c => [...c.text].filter(ch => H.canBuild(ch, 'easy')).length).join() === '1', '대체: 배추|김치 쉬움 = 김치');
  ok(H.mealTarget(H.planWord('돼지고기김치볶음밥', 'normal'), 'normal').si.map(i => '돼지고기김치볶음밥'[i]).join('') === '김치', '⑧ 급식 글자 판 보통 = 핵심 덩어리 김치');
}
ok(!H.planWord('친환경현미밥', 'easy').long && H.planWord('친환경현미밥', 'easy').pre.size >= 1, '6글자는 긴 낱말 아님(7글자↑) · 못 만드는 글자는 회색');

// 10) 긴 낱말 인쇄: 틀 한 변 ≥ 22mm(아니면 쪽을 나눔) · 덩어리 줄 바꿈 · 2·6·9·12·15글자
const LW = { 2: '뷔페', 6: '친환경현미밥', 9: '돼지고기김치볶음밥', 12: '친환경돼지고기김치볶음밥', 15: '친환경돼지고기김치볶음밥과일' };
for (const orient of ['port', 'land']) for (const tier of ['easy', 'normal', 'hard']) for (const [n, w] of Object.entries(LW)) {
  const fr = H.buildPages({ ids: ['frames'], tier, orient, words: [w] }), mk = H.buildPages({ ids: ['make'], tier, orient, words: [w] });
  const cps = fr.filter(p => p.chunkPage);
  ok(fr.every(p => !/NaN|undefined|Infinity/.test(p.html)) && mk.every(p => !/NaN|undefined|Infinity/.test(p.html)), `${n}글자 ${orient} ${tier} 쪽 생성`);
  if (+n >= 7) {
    ok(cps.length === fr.length && cps.every(p => p.chunkPage.side >= 22), `${n}글자 ${orient} ${tier} 덩어리 쪽 ${fr.length}쪽 · 틀 ${cps.map(p => p.chunkPage.side).join('/')}mm ≥ 22`);
    ok(cps.every(p => (p.html.match(/class="hs-chunk/g) || []).length === p.chunkPage.chunks.length), `${n}글자 덩어리 상자 = 덩어리 수`);
    ok(fr[0].html.includes('hs-wseg'), `${n}글자 이름 전체를 위에 한 줄(덩어리 경계)`);
  } else ok(fr.length === 1, `${n}글자 한 쪽`);
}
ok(H.buildPages({ ids: ['frames'], tier: 'hard', orient: 'land', words: [LW[15]] }).length >= 2, '15글자 가로 = 쪽 나눔');
ok(H.chunkPages(H.planWord(LW[15], 'hard'), 120, 60, 60).length >= 2, '좁은 자리 → 쪽 나눔');
// 평가지·정답지: 긴 낱말은 덩어리로, 문항 틀 6개 이하
for (const tier of ['easy', 'normal', 'hard']) for (const orient of ['port', 'land']) {
  const ev = H.buildPages({ ids: ['check'], tier, orient, words: ['돼지고기김치볶음밥', '친환경돼지고기김치볶음밥', '꽃게탕', '뷔페'], ansPage: true });
  ok(ev.length === 2 && ev.every(p => !/NaN|undefined|Infinity/.test(p.html)), `${tier} ${orient} 긴 낱말 평가지+정답지`);
  const maxF = Math.max(...ev[0].html.split('class="hs-q"').slice(1).map(q => (q.match(/class="hs-fr"|class="hs-gl/g) || []).length));
  ok(maxF <= (orient === 'land' ? 4 : 6), `${tier} ${orient} 문항 틀 ${maxF}개 이하`);
  const minW = Math.min(...[...ev[0].html.matchAll(/class="hs-(?:fr|gl[^"]*)"[^>]*? width="([\d.]+)mm"/g)].map(m => +m[1]));
  ok(minW >= 12, `${tier} ${orient} 문항 틀 가장 작은 것 ${minW}mm ≥ 12`);
}
// ⑧ 급식 글자 판 · ⑨ 요일 글자 판
for (const tier of ['easy', 'normal', 'hard']) for (const orient of ['port', 'land']) {
  const mb = H.buildPages({ ids: ['meal', 'days'], tier, orient, words: ['돼지고기김치볶음밥', '친환경현미밥', '꽃게탕', '닭갈비', '뷔페'] });
  ok(mb.length >= 2 && mb.every(p => !/NaN|undefined|Infinity/.test(p.html)) && (mb[0].html.match(/class="hs-mrowb"/g) || []).length === (orient === 'land' ? 4 : 5) || orient === 'land', `${tier} ${orient} 급식 글자 판`);
  ok(mb.filter(p => p.id === 'meal').every(p => p.mealSide >= 20), `${tier} ${orient} 급식 판 틀 ${mb.filter(p => p.id === 'meal').map(p => p.mealSide).join('/')}mm ≥ 20`);
  ok(mb.find(p => p.id === 'days').daySide >= 22, `${tier} ${orient} 요일 틀 ${mb.find(p => p.id === 'days').daySide}mm ≥ 22`);
}
ok(H.mealsFromCache({ [(d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'))(new Date())]: { rice: '*친환경현미밥5.', soup: '꽃게탕(9)', small: ['배추김치(완)9.'] } }).join() === '친환경현미밥,꽃게탕,배추김치', '급식판 캐시 → 오늘 메뉴');

// 11) 상황판 공용 모듈(js/hangul-logic.js · hangul-words.js)이 있으면 그것을 읽어 같은 결과
const lp = root + '/js/hangul-logic.js';
if (existsSync(lp)) {
  const req = createRequire(import.meta.url), L = req(lp);
  if (L.FRAME_LAYOUT && L.FRAME_LAYOUT.m) ok(JSON.stringify(L.FRAME_LAYOUT.m) === JSON.stringify(H.FRAME_LAYOUT_M), '합성형 대체표 = js/hangul-logic.js FRAME_LAYOUT.m');
  ok(JSON.stringify({ v: L.FRAME_LAYOUT.v, h: L.FRAME_LAYOUT.h }) === JSON.stringify(H.FRAME_LAYOUT), '세로·가로 배치표 = js/hangul-logic.js');
  try { req(root + '/js/hangul-words.js'); } catch (e) { /* 낱말 파일이 없어도 돼요 */ }
  globalThis.JMHangulLogic = L;
  if (L.FRAME_LAYOUT && L.FRAME_LAYOUT.m) ok(H.layoutSource() === 'hangul-logic', '확장 배치표를 js/hangul-logic.js 에서 읽어요');
  if (typeof L.isBuildable === 'function') for (let code = 0xAC00; code <= 0xD7A3; code += 53) { const ch = String.fromCharCode(code); for (const t of ['easy', 'normal', 'hard']) { delete globalThis.JMHangulLogic; const mine = H.canBuild(ch, t); globalThis.JMHangulLogic = L; if (mine !== L.isBuildable(ch, t)) { ok(false, `${ch} ${t} 대체 규칙 ≠ isBuildable`); } } }
  if (typeof L.planWord === 'function') for (const w of Object.values(LW).concat(['꽃게탕', '월요일', '의사소통', '닭갈비'])) for (const t of ['easy', 'normal', 'hard']) {
    const a = L.planWord(t, w), b = H.planWord(w, t);
    ok(a.build.join() === b.act.join() && a.pre.join() === [...b.pre].sort((x, y) => x - y).join(), `${w} ${t} 계획 = js/hangul-logic.js planWord`);
  }
  if (typeof L.pickKeyChunks === 'function') for (const w of Object.values(LW).concat(['돼지고기김치볶음밥', '유기농바나나우유', '닭다리살간장조림', '쇠고기미역국'])) for (const t of ['easy', 'normal', 'hard']) {
    const a = L.planWord(t, w), b = H.planWord(w, t), bk = b.chunks.findIndex(c => c.key);
    if (a.long) ok(a.buildChunks.join() === b.chunks.filter(c => c.blank).map(c => c.i).join() && (a.keyChunk < 0 || a.keyChunk === bk), `${w} ${t} 핵심 덩어리 = pickKeyChunks`);
    delete globalThis.JMHangulLogic; const c = H.planWord(w, t); globalThis.JMHangulLogic = L;
    /* 덩어리 나눔이 같을 때만 비교(대체 낱말장은 공용 사전보다 작아요 — 닭다리|살간장|조림) */
    if (c.chunks.map(x => x.text).join('|') === b.chunks.map(x => x.text).join('|')) ok(c.act.join() === b.act.join() && c.chunks.findIndex(x => x.key) === bk, `${w} ${t} 대체 코드 = 공용 pickKeyChunks 결과`);
  }
  if (typeof L.normalizeMenu === 'function') ok(H.parseWordList('돼지고기김치볶음밥1.5.6.9.10., *친환경현미밥, 요구르트/바나나').join() === '돼지고기김치볶음밥,친환경현미밥,요구르트,바나나', 'normalizeMenu(공용) 로 정리');
  const pgs = H.buildPages({ ids, tier: 'normal', words: Object.values(LW), ansPage: true });
  ok(pgs.every(p => !/NaN|undefined|Infinity/.test(p.html)), '공용 모듈을 읽은 상태로 9종 쪽 생성 ' + pgs.length);
  delete globalThis.JMHangulLogic;
}
console.log(`${n}개 확인 ${fails ? fails + '개 실패' : '모두 통과'}`);
process.exit(fails ? 1 : 0);
