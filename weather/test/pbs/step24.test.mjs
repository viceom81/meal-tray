// 「미리 생각해요」(Step2)·「집에서도」(Step4) 자료·로직 시험: node weather/test/pbs/step24.test.mjs
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const W = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), R = join(W, '..');
const req = createRequire(import.meta.url);
const U = req(join(W, 'pbs/utensil/utensil-core.js')), K = req(join(W, 'pbs/think/think-core.js')), H = req(join(W, 'pbs/home/home-core.js'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const rd = f => readFileSync(join(W, f), 'utf8');
const T = JSON.parse(rd('pbs/utensil/utensil.json')), TH = JSON.parse(rd('pbs/think/think.json'));
const photos = new Set(JSON.parse(readFileSync(join(R, 'photos_food.json'), 'utf8')));

// ── think.json ──
ok(K.validate(TH).length === 0, 'think.json 형식 이상 없음 ' + K.validate(TH));
const bad = JSON.parse(JSON.stringify(TH)); delete bad.mealSay.both; bad.levels.easy.bins = ['fork']; bad.levels.hard.mealAfterWrong = 0;
ok(K.validate(bad).length >= 3 && K.validate(null).length > 0, '고장 난 think.json 은 문제를 알려 줌');
ok(TH.levels.easy.bins.length === 2 && TH.levels.normal.bins.length === 3 && TH.levels.hard.meal === true && !TH.levels.easy.meal && !TH.levels.normal.meal, '수준표: 쉬움 2택·보통 3택·어려움 한 끼 질문');
ok(TH.levels.easy.think === false && TH.levels.normal.think && TH.levels.hard.think, '쉬움은 바로 고르기, 보통·어려움은 「생각했어요」 먼저');
ok(!/forEach\(|\.rules|contains/.test(JSON.stringify(TH)), 'think.json 에 도구 표 복사 없음(utensil.json 공유)');
// 한 끼 전체 정답
ok(K.mealAnswer([{ tool: 'spoon' }, { tool: 'chopsticks' }]) === 'both', '한 끼: 숟가락+젓가락 → 둘 다');
ok(K.mealAnswer([{ tool: 'chopsticks' }, { tool: 'chopsticks' }]) === 'chopsticks' && K.mealAnswer([{ tool: 'spoon' }]) === 'spoon' && K.mealAnswer([{ tool: 'both' }]) === 'both' && K.mealAnswer([]) === 'both', '한 끼: 한 가지만/둘 다/빈 메뉴');
const day = { rice: '흑미밥', soup: '콩비지찌개', small: ['임연수카레구이', '삼색나물무침', '배추김치', '메론'] };
const names = U.namesOfDay(day, T);
for (let seed = 1; seed <= 80; seed++) {
  const E = K.buildPlan('easy', names, T, TH, U.rng(seed)), N = K.buildPlan('normal', names, T, TH, U.rng(seed)), Hd = K.buildPlan('hard', names, T, TH, U.rng(seed));
  ok(E.steps.length === 3 && E.steps.every(s => s.kind === 'food' && s.choices.length === 2 && s.choices.every(c => c !== 'both') && s.tool !== 'both'), `쉬움 ${seed}: 음식 3·두 선택지`);
  ok(new Set(E.steps.map(s => s.tool)).size === 2, `쉬움 ${seed}: 두 도구가 다 나옴`);
  ok(N.steps.length === 3 && N.steps.every(s => s.choices.length === 3 && s.choices.indexOf(s.tool) >= 0), `보통 ${seed}: 음식 3·세 선택지`);
  ok(new Set(N.steps.map(s => s.tool)).size === 3, `보통 ${seed}: 숟가락·젓가락·둘 다 한 번씩`);
  ok(Hd.steps[0].kind === 'meal' && Hd.steps.length === 1 + Math.min(6, Hd.steps.length - 1) && Hd.steps.length >= 5, `어려움 ${seed}: 첫 질문이 한 끼 전체 ${Hd.steps.length}`);
  ok(Hd.steps[0].answer === K.mealAnswer(Hd.steps.slice(1).map(s => ({ tool: s.tool }))), `어려움 ${seed}: 한 끼 정답이 음식 도구와 맞음`);
  ok(new Set(Hd.steps.slice(1).map(s => s.name)).size === Hd.steps.length - 1, `어려움 ${seed}: 음식 중복 없음`);
  // 같은 씨앗은 같은 문제
  ok(JSON.stringify(K.buildPlan('normal', names, T, TH, U.rng(seed))) === JSON.stringify(N), `같은 씨앗 같은 문제 ${seed}`);
}
// 메뉴가 없을 때: 연습 음식(그림 있음)
for (const lv of ['easy', 'normal', 'hard']) {
  const P = K.buildPlan(lv, [], T, TH, U.rng(5)), foods = P.steps.filter(s => s.kind === 'food');
  ok(foods.length >= 3 && P.usedSamples && foods.every(s => s.sample && photos.has(s.name) && U.toolOf(s.name, T) === s.tool), `${lv}: 메뉴 없음 → 그림 있는 연습 음식 ${foods.length}개`);
}
// 정답 도구는 utensil 표와 같음
const P0 = K.buildPlan('hard', names, T, TH, U.rng(9)); ok(P0.steps.slice(1).every(s => U.toolOf(s.name, T) === s.tool), '정답 도구가 utensil.json 과 같음');
// 한 판 진행·힌트
function play(lv, wrongBefore) {
  const P = K.buildPlan(lv, names, T, TH, U.rng(4)), g = K.createThink(P, TH); let guard = 0, hints = 0;
  while (g.current() && guard++ < 50) {
    const s = g.current(), ans = s.kind === 'meal' ? s.answer : s.tool, wr = s.choices.find(c => c !== ans);
    ok(g.hintNow() === null, `${lv}: 처음엔 힌트 없음`);
    ok(g.attempt('fork').ignored === true, `${lv}: 없는 선택지는 무시`);
    for (let i = 0; i < wrongBefore; i++) { const r = g.attempt(wr); ok(r.ok === false, `${lv}: 틀림`); if (r.hint) hints++; }
    const lim = g.limit(s); ok((wrongBefore >= lim) === (g.hintNow() === ans) || wrongBefore < lim, `${lv}: 힌트 규칙`);
    if (wrongBefore >= lim) ok(g.hintNow() === ans, `${lv}: ${lim}번 틀리면 정답이 반짝`);
    const r = g.attempt(ans); ok(r.ok === true && g.attempt(ans).ignored === true, `${lv}: 맞으면 한 번만 처리`);
    const more = g.next(); ok(more === !r.last, `${lv}: 다음 단계`);
  }
  ok(g.current() === null && g.okCount === g.total, `${lv}: 끝까지 진행`);
  return g;
}
const e0 = play('easy', 0), e1 = play('easy', 1), n2 = play('normal', 2), h3 = play('hard', 3);
ok(e0.firstTry === 3 && e0.wrongTotal === 0, '쉬움 모두 한 번에');
ok(e1.hints === 3 && e1.wrongTotal === 3, '쉬움: 한 번 틀리면 바로 반짝(오류 없는 학습)');
ok(n2.hints === 3, '보통: 두 번 틀리면 반짝'); ok(h3.hints > 0, '어려움: 세 번 틀리면 반짝');
{ const g = K.createThink(K.buildPlan('normal', names, T, TH, U.rng(4)), TH); const s = g.current(); const wr = s.choices.find(c => c !== s.tool); g.attempt(wr); ok(g.hintNow() === null, '보통: 한 번 틀려서는 힌트 없음(벌 없음·점수 없음)'); ok(!('score' in g) && !('lives' in g), '점수·목숨 없음'); }
{ const g = K.createThink(K.buildPlan('hard', names, T, TH, U.rng(4)), TH); const s = g.current(); const wr = s.choices.find(c => c !== s.answer); g.attempt(wr); g.attempt(wr); ok(g.hintNow() === s.answer, '어려움: 한 끼 질문은 두 번 틀리면 반짝'); }

// ── 집에서도 ──
ok(H.weekStart('2026-12-08') === '2026-12-07' && H.weekStart('2026-12-13') === '2026-12-07' && H.weekStart('2026-12-14') === '2026-12-14' && H.weekStart('2027-01-01') === '2026-12-28', '주 시작(월요일)');
ok(H.dayIndex('2026-12-07') === 0 && H.dayIndex('2026-12-13') === 6, '요일 칸(월0~일6)');
ok(H.weekStart('abc') === '' && H.todayOf(new Date(2026, 11, 8)) === '2026-12-08', '날짜 모양');
let s = H.normalize(null, '2026-12-08');
ok(s.one === 0 && s.meals.join() === '0,0,0' && s.days.join() === '0,0,0,0,0,0,0', '처음 상태는 빈 칸');
ok(H.toggle(s, 'easy') === 1 && H.complete(s, 'easy') && H.toggle(s, 'easy') === 0 && !H.complete(s, 'easy'), '쉬움: 누르면 붙고 다시 누르면 떼짐');
[0, 1, 2].forEach(i => H.toggle(s, 'normal', i)); ok(H.complete(s, 'normal') && H.count(s, 'normal') === 3 && H.total('normal') === 3, '보통: 끼니 3개');
[0, 1, 2, 3, 4, 5, 6].forEach(i => H.toggle(s, 'hard', i)); ok(H.complete(s, 'hard') && H.total('hard') === 7, '어려움: 한 주 7칸');
ok(H.toggle(s, 'hard', 9) === null && H.toggle(s, 'normal', -1) === null, '범위 밖은 무시');
const s2 = H.normalize(JSON.parse(JSON.stringify(s)), '2026-12-09'); ok(s2.meals.join() === '0,0,0' && s2.one === 0 && s2.days.every(x => x === 1), '다음 날: 오늘 칸만 비움, 한 주 칸 유지');
const s3 = H.normalize(JSON.parse(JSON.stringify(s)), '2026-12-14'); ok(s3.days.every(x => x === 0), '다음 주: 한 주 칸 비움');
ok(H.normalize('이상한', '2026-12-08').days.length === 7 && H.normalize({ meals: 'x', days: 5, date: '2026-12-08' }, '2026-12-08').meals.length === 3, '모양이 이상한 저장값은 빈 상태');
ok(!JSON.stringify(s).match(/name|이름|school|학교/), '저장 상태에 이름·학교 없음');

// ── 연결·파일 ──
const steps = JSON.parse(rd('pbs/steps.json')).steps;
ok(steps[1].url === 'think/?from=pbs' && steps[1].enabled && steps[1].name === '미리 생각해요', 'steps.json Step2 → think/');
ok(steps[3].url === 'home/?from=pbs' && steps[3].name === '집에서도', 'steps.json Step4 → home/');
ok(steps.every(x => x.name.length <= 7), 'Step 이름 7글자 이내');
for (const f of ['pbs/think/index.html', 'pbs/think/think.js', 'pbs/think/think.css', 'pbs/home/index.html', 'pbs/home/home.js', 'pbs/home/home.css', 'pbs/pbs-common.js']) ok(existsSync(join(W, f)), '파일 ' + f);
for (const f of ['pbs/think/think.js', 'pbs/think/think-core.js', 'pbs/home/home.js', 'pbs/home/home-core.js', 'pbs/pbs-common.js']) {
  const t = rd(f); ok(!/\bfetch\([^)]*(POST|method)|sendBeacon|XMLHttpRequest|XDomainRequest|WebSocket|iframe/i.test(t) || /fetch\(NEIS|TC\.NEIS/.test(t) && !/sendBeacon|XMLHttpRequest|iframe/i.test(t), f + ' 서버로 보내는 코드 없음');
  ok(!/sendBeacon|XMLHttpRequest|method:\s*['"]POST|<iframe|iframe\./i.test(t), f + ' POST·beacon·iframe 없음');
}
for (const f of ['index.html', 'css/pbs-board.css', 'schools/jeongmun.js', 'schools/jeongmun.json', 'schools/baebong.js', 'schools/baebong.json']) if (existsSync(join(W, f))) ok(!/pbs\/(think|home)/.test(rd(f)), f + ' 에 새 페이지 직접 연결 없음');
ok(!/iframe/i.test(rd('pbs/think/index.html') + rd('pbs/home/index.html')), '새 페이지에 iframe 없음');
console.log(`step24: ${pass} 통과, ${fail} 실패`); process.exit(fail ? 1 : 0);
