// 온도계 학습활동 점검: node weather/test/thermo/thermo.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../../js/config.js');
const TB = require('../../js/temp-bands.js');
globalThis.JMTempBands = TB;
const A = require('../../js/thermo-activity.js'), L = A.logic;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// 기둥 높이 = 숫자 (눈금 −15~35): 7°·12°·23° 는 위로 갈수록 작은 y, 범위 밖은 끝에 멈춤
ok(TB.thermoY(7) > TB.thermoY(12) && TB.thermoY(12) > TB.thermoY(23), 'higher temp = higher column');
ok(TB.thermoY(-99) === TB.thermoY(-15) && TB.thermoY(99) === TB.thermoY(35), 'clamped');
// 눈금 그림 → 기온 되돌리기가 thermoY 와 맞아요(±0)
for (const t of [-15, -3, 0, 7, 12, 23, 35]) assert.equal(L.yToTemp(TB.thermoY(t)), t), n++;

// 1단계 낱말: 경계는 mascotOutfit.bands 에서만 — 1-나(기본) 23°↑ 더워요 · 8°↓ 추워요 · 사이 「덥지도 춥지도 않아요」
const cfg = window.WEATHER_CONFIG.mascotOutfit.bands;
const w = (f, m) => TB.simpleWord(f, m).id;
ok(w(23) === 'hot' && w(22) === 'between' && w(17) === 'between' && w(9) === 'between' && w(8) === 'cold' && w(-5) === 'cold', '1-na');
ok(w(17, '1-ga') === 'hot' && w(16, '1-ga') === 'cold' && w(23, '1-ga') === 'hot', '1-ga');
ok(cfg.find(b => b.key === 'mild').max === 22 && cfg.find(b => b.key === 'chilly').max === 8, 'bands in config');
ok(TB.simpleWord(null) === null, 'no temp = null');

// 3단계: 어제와 견주기
ok(L.compare(12, 7) === 'up' && L.compare(7, 12) === 'down' && L.compare(7, 8) === 'same' && L.compare(7, 7) === 'same' && L.compare(7, null) === null, 'compare 방향 up/down/same');
// 구간별 어제-오늘 표현 (어제 → 오늘): [어제, 오늘, 큰 줄, 화살표, 작은 줄]
const RW = TB;
[[3, 8, '추워요', '↑', '어제보다 덜 추워요'], [5, 9, '쌀쌀해요', '↑', '어제보다 덜 추워요'], [8, 9, '쌀쌀해요', '↑', '어제보다 덜 추워요'], [16, 17, '따뜻해요', '↑', '어제보다 더 따뜻해요'],
 [20, 24, '더워요', '↑', '어제보다 더 더워요'], [24, 20, '따뜻해요', '↓', '어제보다 덜 더워요'], [9, 5, '추워요', '↓', '어제보다 더 추워요'], [7, 7, '추워요', '＝', '어제와 비슷해요'],
 [20, 20, '따뜻해요', '＝', '어제와 비슷해요'], [-2, 3, '추워요', '↑', '어제보다 덜 추워요'], [20, 21, '따뜻해요', '＝', '어제와 비슷해요']].forEach(([y, t, b, a, sm]) => {
  const r = RW.relativeWords(t, y); ok(r && r.big === b && r.arrow === a && r.small === sm, 'relativeWords ' + y + '→' + t + ' ' + (r && (r.big + ' ' + r.arrow + ' ' + r.small)));
});
ok(RW.relativeWords(null, 3) === null && RW.relativeWords(3, undefined) === null, 'relativeWords 값 없으면 null');
// 4단계: ▲▼는 한 칸씩, 목표와 같을 때만 정답(7→8 사이에서 끝나지 않음)
ok(!L.setHit(7, 9, true) && !L.setHit(8, 9, true) && L.setHit(9, 9, true) && !L.setHit(10, 9, true), 'setHit ▲▼ 정확히 목표만');
ok(L.setHit(8, 9, false) && L.setHit(10, 9, false) && !L.setHit(7, 9, false), 'setHit 끌어 놓기 ±1 보정');
ok(L.levelKind(3, false) === 2 && L.levelKind(3, true) === 3 && L.levelKind(5, false) === 5, '3단계는 어제 기온이 없으면 2단계');

// 5단계 숫자 카드: 정답 포함 · 서로 달라요 · 간격 10→5→1
for (const step of [10, 5, 1]) for (const t of [-14, 0, 7, 12, 23, 34]) {
  const c = L.readChoices(t, step, -15, 35); ok(c.length === 3 && new Set(c).size === 3 && c.includes(t), 'choices ' + step + '/' + t);
}
const c10 = L.readChoices(7, 10, -15, 35).sort((a, b) => a - b); ok(c10.join() === '-3,7,17', '10° steps');
const c1 = L.readChoices(7, 1, -15, 35).sort((a, b) => a - b); ok(c1.join() === '5,6,7' || c1.join() === '6,7,8' || c1.join() === '7,8,9' || c1.join() === '6,7,8', '1° steps ' + c1);

// 기록·제안: 자동으로 바꾸지 않고 제안만
const d = (n, i) => ({ n, ind: i });
ok(L.suggest({ '12-01': d(5, 4), '12-02': d(5, 5), '12-03': d(5, 4), '12-04': d(5, 2), '12-05': d(5, 4) }, 2) === 'up', '5일 중 4일 통과');
ok(L.suggest({ '12-04': d(5, 2), '12-05': d(5, 1) }, 3) === 'down', '이틀 연속 50% 미만');
ok(L.suggest({ '12-04': d(5, 2), '12-05': d(5, 4) }, 3) === null, '하루만 낮으면 제안 없음');
ok(L.suggest({ '12-04': d(5, 1), '12-05': d(5, 1) }, 1) !== 'down', '1단계는 더 내리지 않아요');

// 확대 칸·색 칸 계산
[[8, 0], [10, 0], [0, -10], [-2, -10], [33, 30], [23, 20], [-10, -20], [9, 0], [19, 10]].forEach(([t, lo]) => ok(L.zoomLo(t) === lo, 'zoomLo ' + t + ' → ' + lo + ' (' + L.zoomLo(t) + ')'));
const segs = L.zoneSegs(-15, 35);
ok(segs.map(g => g.id).join() === 'cold,cool,warm,hot', 'zoneSegs 순서 ' + segs.map(g => g.id));
ok(segs[0].from === -15 && segs[3].to === 35 && segs.slice(1).every((g, i) => Math.abs(g.from - segs[i].to) < 1e-9), 'zoneSegs 이어짐');
ok([8.5, 16.5, 22.5].every((b, i) => Math.abs(segs[i].to - b) < 1e-9), 'zoneSegs 경계 ' + segs.map(g => g.to));
[[8, 11], [0, 8], [-2, 5], [20, 12]].forEach(([a, b]) => { const lo = L.compareLo(a, b); ok(lo != null && [a, b].every(v => v > lo && v <= lo + 10), 'compareLo ' + a + ',' + b + ' → ' + lo); });
ok(L.compareLo(0, 12) === null, 'compareLo 차이 12는 확대 없음');

// 기록 저장은 이름 없이 날짜별 숫자만
const rec = L.addResult({}, true); L.addResult(rec, false);
const day = Object.values(rec.days)[0]; ok(day.n === 2 && day.ind === 1 && Object.keys(day).sort().join() === 'ind,n', 'record shape');
ok(A.KEY === 'jm.level.temp', 'key');

// 사진 나누기 목록(바꿀 수 있는 JSON)
const P = JSON.parse(readFileSync(new URL('../../data/thermo_photos.json', import.meta.url), 'utf8'));
ok(P.items.length >= 6 && P.items.every(i => ['hot', 'cold', 'between'].includes(i.t) && (i.emoji || i.img) && i.word), 'photos json');

// 한 화면의 숫자·낱말은 하나의 기준(실제 기온 반올림): 경계 8/9 · 16/17 · 22/23 에서 칸 하나만 나와요
for (const [t, id] of [[-5,'cold'],[0,'cold'],[8,'cold'],[9,'cool'],[16,'cool'],[17,'warm'],[22,'warm'],[23,'hot'],[28,'hot']]) {
  ok(TB.simple4(t).id === id, 'simple4 ' + t + ' → ' + id);
  ok(TB.simple4(Math.round(t + 0.4)).id === id, 'rounded ' + t);
}
console.log('thermo OK (' + n + ' checks)');
