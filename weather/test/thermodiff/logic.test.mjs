// 어제보다 몇 도 — 순수 계산 점검: node weather/test/thermodiff/logic.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../../js/config.js');
const TB = require('../../js/temp-bands.js'); globalThis.JMTempBands = TB;
const L = require('../../js/thermo-diff-logic.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// 1) 차이 계산: 단조(오늘이 오를수록 차이가 커져요) · 부호 · 같음
for (let y = -10; y <= 35; y += 5) {
  let prev = -Infinity;
  for (let t = -10; t <= 35; t++) { const D = L.diff(y, t); ok(D.d > prev, `단조 ${y}→${t}`); prev = D.d; ok(D.n === Math.abs(t - y) && D.d === t - y, `차이 ${y}→${t}`); ok(D.dir === (t > y ? 'up' : t < y ? 'down' : 'same'), `방향 ${y}→${t}`); }
}
eq(L.diff(6, 9).d, 3); eq(L.diff(9, 6).d, -3); eq(L.diff(6, 6).dir, 'same'); eq(L.diff(6.4, 8.6).d, 3, '반올림 후 계산');
// 0도 경계: 건너기(양쪽에 걸침)와 닿기·영하
const c0 = (y, t) => L.diff(y, t).crosses0;
eq([c0(-2, 1), c0(1, -2), c0(-1, 1), c0(0, 3), c0(-3, 0), c0(-3, -1), c0(1, 4), c0(0, 0)], [true, true, true, false, false, false, false, false], '0도 건너기');
eq([L.diff(-3, 0).below, L.diff(0, 3).below, L.diff(-1, 1).below], [true, false, true], '영하 들어 있음');
// 한 칸씩
const S = L.steps(-2, 1); eq(S.map(s => s.to), [-1, 0, 1], '−2→1 세 칸'); eq(S.map(s => [s.lo, s.hi]), [[-2, -1], [-1, 0], [0, 1]], '칸 위아래 눈금');
eq(L.steps(9, 6).map(s => s.to), [8, 7, 6]); eq(L.steps(5, 5), [], '같으면 칸 없음'); ok(L.steps(6, 9).length === 3);
for (const [y, t] of [[6, 9], [9, 6], [-8, 12], [30, 22], [0, 0], [-1, 1]]) { const ss = L.steps(y, t); ok(ss.length === Math.abs(t - y), `칸 수 ${y}→${t}`); if (ss.length) ok(ss[ss.length - 1].to === t && ss[0].from === y, `끝점 ${y}→${t}`); }
// 눈금 창에 두 값이 모두 들어가고 적어도 8칸
for (const [y, t] of [[6, 9], [-2, 1], [20, 20], [-10, 5], [33, 35]]) { const w = L.windowOf(y, t); ok(w.lo <= Math.min(y, t) - 2 && w.hi >= Math.max(y, t) + 2 && w.cells >= 8, `창 ${y},${t}`); }

// 2) 식: 어제 ± 차이 = 오늘
eq(L.equation(6, 9).text, '6 + 3 = 9', '높아짐'); eq(L.equation(9, 6).text, '9 − 3 = 6', '낮아짐'); eq(L.equation(6, 6).text, '6 = 6', '같음');
eq(L.equation(-2, 1).text, '−2 + 3 = 1', '음수 어제'); eq(L.equation(2, -1).text, '2 − 3 = −1', '음수 오늘');
eq(L.equation(6, 9, 'b').text, '6 + □ = 9'); eq(L.equation(6, 9, 'b').answer, 3); eq(L.equation(6, 9, 'c').answer, 9); eq(L.equation(9, 6, 'c').text, '9 − 3 = □');
for (let y = -10; y <= 35; y += 3) for (let t = -10; t <= 35; t += 4) { const e = L.equation(y, t), p = e.parts; ok(p.length === (y === t ? 3 : 5), '식 길이'); const v = y === t ? p[0] : (p[1] === '+' ? p[0] + p[2] : p[0] - p[2]); ok(v === p[p.length - 1], `식 계산 ${y}→${t}`); }
// 말
eq(L.phrase(6, 9), '3도 더 높아요'); eq(L.phrase(9, 6), '3도 더 낮아요'); eq(L.phrase(6, 6), '어제와 같아요');
eq(L.sayLine(6, 9), '어제는 6도, 오늘은 9도, 3도 더 높아요'); eq(L.sayLine(-2, 1), '어제는 영하 2도, 오늘은 1도, 3도 더 높아요');
eq(L.fmtDeg(-2), '−2°'); eq(L.sayDeg(0), '0도');
// 낱말은 JMTempBands 와 같아요
for (let t = -10; t <= 35; t++) { const z = L.zone(t, 6), s4 = TB.simple4(t); ok(z.word === s4.word && z.id === s4.id, `낱말 ${t}°`); ok(z.rel === TB.relativeWords(t, 6).small, `견줌말 ${t}°`); }
eq(L.zone(9, 6).word, '쌀쌀해요');

// 3) 옷: 차이 큰 날(5 이상)은 겉옷
eq([L.dressAdvice(10, 5), L.dressAdvice(10, 6), L.dressAdvice(10, 15), L.dressAdvice(10, 14), L.dressAdvice(8, 8)], ['more', 'same', 'less', 'same', 'same'], '옷 경계 5도');

// 4) 문항: 정답 한 개 · 정답이 보기에 · 범위 · 수준별 차이 범위
const range = { 1: [0, 3], 2: [4, 8], 3: [0, 9] };
const sizes = { 1: 5, 2: 5, 3: 6 };
for (let seed = 1; seed <= 150; seed++) for (const lv of [1, 2, 3]) {
  const qs = L.makeQuiz(lv, L.rng(seed * 13 + lv)), tag = `L${lv}/${seed}`;
  ok(qs.length === sizes[lv], `${tag} 문항 수 ${qs.length}`);
  const keys = new Set(qs.map(q => q.y + ',' + q.t)); ok(keys.size === qs.length, `${tag} 짝 겹침 없음`);
  for (const q of qs) {
    ok(q.y >= L.MIN && q.y <= L.MAX && q.t >= L.MIN && q.t <= L.MAX, `${tag} 범위 ${q.y},${q.t}`);
    ok(q.n >= range[lv][0] && q.n <= range[lv][1], `${tag} 차이 ${q.n}`);
    ok(L.correctCount(q) === 1, `${tag} ${q.type} 정답 한 개`);
    if (q.input === 'choice') { ok(q.options.some(o => String(o.id) === String(q.answer)), `${tag} ${q.type} 정답이 보기에`); ok(new Set(q.options.map(o => String(o.id))).size === q.options.length, `${tag} 보기 중복 없음`); }
    ok(L.check(q, q.answer) === true, `${tag} 정답 인정`);
    if (q.input === 'pad') { ok(L.check(q, String(q.answer)) && L.check(q, String(q.answer).replace('-', '−')), `${tag} 패드 글자`); ok(!L.check(q, String(q.answer + 1)), `${tag} 오답`); ok(!L.check(q, ''), '빈 답'); }
    else { const bad = q.options.find(o => String(o.id) !== String(q.answer)); ok(!L.check(q, bad.id), `${tag} 오답 거부`); }
    if (q.type === 'dir') ok(q.answer === L.diff(q.y, q.t).dir, '높낮이 정답');
    if (q.type === 'count') ok(q.answer === Math.abs(q.t - q.y), '칸 수 정답');
    if (q.type === 'today') ok(q.answer === q.t && q.hide === 't', '오늘 값 정답'); if (q.type === 'yest') ok(q.answer === q.y && q.hide === 'y', '어제 값 정답');
    if (q.type === 'dress') ok(q.answer === L.dressAdvice(q.y, q.t), '옷 정답');
    if (q.type === 'eq') ok(q.answer === L.equation(q.y, q.t, q.blank).answer, '식 정답');
  }
  if (lv === 1) ok(new Set(qs.filter(q => q.type === 'dir').map(q => q.answer)).size === 3, `${tag} 쉬움은 높아요·낮아요·같아요를 모두 물어요`);
  if (lv === 3) { ok(qs.filter(q => q.type === 'dress').length === 2, '옷 두 문항'); const ds = qs.filter(q => q.type === 'dress').map(q => q.answer); ok(ds.includes('same') && (ds.includes('more') || ds.includes('less')), `${tag} 옷: 차이 큰 날과 작은 날`); }
}
// 연습 문제도 같은 규칙
for (let seed = 1; seed <= 200; seed++) for (const lv of [1, 2, 3]) {
  const q = L.makePractice(lv, L.rng(seed * 17 + lv)), tag = `P${lv}/${seed}/${q.kind}`;
  ok(q.y >= -10 && q.y <= 35 && q.t >= -10 && q.t <= 35, tag + ' 범위');
  ok(L.correctCount(q) === 1 && L.check(q, q.answer), tag + ' 정답 한 개');
  ok(q.n >= (lv === 2 ? 4 : 0) && q.n <= (lv === 1 ? 3 : lv === 2 ? 8 : 9), tag + ' 차이 ' + q.n);
  if (q.kind === 'findToday') ok(q.start === q.y && q.target === q.t && q.moveN === q.n, tag + ' 오늘 찾기 출발·도착');
  if (q.kind === 'findYest') ok(q.start === q.t && q.target === q.y && q.moveN === q.n, tag + ' 어제 찾기 출발·도착');
  if (q.kind === 'findYest' && q.n) ok(q.moveDir === (q.dir === 'up' ? 'down' : 'up'), tag + ' 어제 찾기는 거꾸로 움직여요');
  if (q.kind === 'moveEq') ok(q.options.length === 3, tag + ' 식 보기 3장');
}
ok(Array.from({ length: 200 }, (_, i) => L.makePractice(2, L.rng(i + 1))).some(q => L.diff(q.y, q.t).crosses0), '보통에도 0도 건너기가 나와요');
ok(Array.from({ length: 200 }, (_, i) => L.makePractice(1, L.rng(i + 1))).some(q => q.n === 0), '쉬움에는 같아요도 나와요');

// 5) 실제 값: 수준 범위에 맞을 때만 첫 문제, 값이 없으면 null(숨김)
eq(L.realProblem(1, 9, 6).kind, 'move'); ok(L.realProblem(1, 9, 6).real === true); eq(L.realProblem(2, 9, 6), null, '보통은 4~8만(3은 안 맞음)'); eq(L.realProblem(2, 12, 6).kind, 'moveEq');
eq(L.realProblem(3, 12, 6).kind, 'dress', '차이 6 → 옷'); eq(L.realProblem(3, 8, 6).kind, 'findToday'); eq(L.realProblem(2, null, 6), null); eq(L.realProblem(1, 9, undefined), null); eq(L.realProblem(1, NaN, 3), null);
eq(L.seeProblem(9, 6), { y: 6, t: 9, real: true }); eq(L.seeProblem(null, 6).real, false, '값 없으면 연습 값'); eq(L.seeProblem(40, 6).real, false, '너무 크면 연습 값');
eq(L.seeShows(1), { eq: false, blank: false }); eq(L.seeShows(2), { eq: true, blank: false }); eq(L.seeShows(3), { eq: true, blank: true });
// 움직이기
ok(L.moveOk(9, 9) && !L.moveOk(8, 9)); eq([L.moveHint(5, 9), L.moveHint(12, 9), L.moveHint(9, 9)], ['up', 'down', 'ok']); eq(L.movedCount(6, 9), 3); eq(L.movedCount(9, 6), 3);
// 패드
eq([L.parsePad('−2'), L.parsePad('-2'), L.parsePad('12'), L.parsePad(''), L.parsePad('−'), L.parsePad('123'), L.parsePad(' 7 ')], [-2, -2, 12, null, null, null, 7]);

// 6) 별 · 권유
eq([[5, 5], [4, 5], [3, 5], [2, 5], [0, 5], [6, 6], [5, 6], [4, 6], [3, 6]].map(([a, b]) => L.stars(a, b)), [3, 3, 2, 1, 1, 3, 3, 2, 1], '별');
eq(L.advice(1, 3).kind, 'up'); eq(L.advice(1, 3).to, 2); eq(L.advice(3, 3).kind, 'done'); eq(L.advice(2, 2).kind, 'again'); eq(L.advice(2, 1).kind, 'down'); eq(L.advice(2, 1).to, 1); eq(L.advice(1, 1).kind, 'again');

// 7) 기록: 최근 20회만 · 이름 없음
let list = [];
for (let i = 0; i < 27; i++) list = L.addLog(list, L.makeLog(1 + i % 3, [{ type: 'dir', ok: true }, { type: 'count', ok: i % 2 === 0 }, { type: 'count', ok: false }], 30 + i, 1700000000000 + i * 1000));
eq(list.length, 20, '최근 20회'); eq(list[0].at, 1700000000000 + 7 * 1000, '오래된 것부터 지워요'); eq(list[19].at, 1700000000000 + 26 * 1000);
const lg = L.makeLog(2, [{ type: 'dir', ok: true }, { type: 'count', ok: false }, { type: 'count', ok: false }, { type: 'eq', ok: false }], 75, 1700000000000);
eq(lg.wrong, ['count', 'eq'], '틀린 유형(중복 없이)'); eq([lg.ok, lg.n, lg.stars, lg.sec, lg.lv], [1, 4, 1, 75, 2]);
eq(L.logLine(lg).time, '1분 15초'); eq(L.logLine(lg).wrong, '칸 세기·식 만들기'); eq(L.logLine(lg).level, '보통'); eq(L.logLine(lg).score, '1 / 4');
ok(!JSON.stringify(list).match(/name|이름/), '이름 칸 없음'); eq(L.addLog(null, lg).length, 1, '깨진 저장값도 괜찮아요');
eq(Object.keys(list[0]).sort(), ['at', 'lv', 'n', 'ok', 'sec', 'stars', 'wrong'], '기록 칸 7개');

// 8) 정답 규칙은 이 파일 한 곳: 화면 파일에 정답 계산이 없어요
try { const v = readFileSync(new URL('../../js/thermo-diff.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  ok(!/\.answer\s*===\s*(given|id|String|v\b)|String\([^)]*\)\s*===\s*String\(/.test(v), '화면에 정답 비교 없음(check 만 써요)'); ok(/L\.check\(/.test(v), 'check 를 불러 써요'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
console.log(`ok — ${n} checks`);
