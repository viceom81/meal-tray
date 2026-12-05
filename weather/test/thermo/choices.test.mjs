// 그림 고르기 카드·한눈에 창 점검: node test/thermo/choices.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../../js/config.js');
const TB = require('../../js/temp-bands.js'); globalThis.JMTempBands = TB;
const A = require('../../js/thermo-activity.js'), L = A.logic;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

const WORD = { 9: '쌀쌀해요', 0: '추워요', 15: '쌀쌀해요', 25: '더워요', 32: '더워요', 18: '따뜻해요' };
for (const t of [9, 0, 15, 25, 32, 18, -5, 8, 10, 16, 17, 22, 23]) for (const k of [2, 3, 4]) {
  const c = TB.choices(t, k), a = TB.simple4(t);
  ok(c && c.ans === a.id && c.ids.includes(a.id), `정답 낱말이 카드에 있어요 ${t}° ${k}장`);
  ok(new Set(c.ids).size === c.ids.length && c.list.length === c.ids.length, `카드 중복 없음 ${t}°/${k}`);
  ok(c.list.some(x => x.word === a.word), `카드 낱말 = 오늘 기온 낱말 ${t}°`);
  ok(k === 4 ? c.n === 4 : k === 3 ? c.n === 3 : (a.id === 'hot' || a.id === 'cold' ? c.n === 2 : c.n === 3), `장 수 ${t}°/${k} → ${c.n}`);
}
for (const [t, w] of Object.entries(WORD)) ok(TB.simple4(+t).word === w, `${t}° = ${w}`);
// 보기(눈금 칸 색 띠)의 낱말 = 정답 낱말: 9°는 쌀쌀해요 칸
const seg = L.zoneSegs(-15, 35).find(g => 9 >= g.from && 9 <= g.to); ok(seg.id === TB.simple4(9).id && seg.id === 'cool', '9° 칸은 쌀쌀해요');
ok(TB.choices(9, 2).ids.join() === 'cold,cool,hot', '9° 쉬움 = 3장(추워요·쌀쌀해요·더워요)');
ok(TB.choices(0, 2).ids.join() === 'cold,hot', '0° 쉬움 = 2장');
ok(TB.choices(null, 2) === null, '값 없으면 null');

// 한눈에 창: 값 없는 창은 숨겨요 · 낱말은 같은 규칙
const full = L.tourCards({ temp: 9, rain: { status: 'need', when: 'soon', at: '15:00' }, pop: 60, dust: { grade: 3, word: '나쁨', face: '' }, hi: 12, lo: 3 }, false);
ok(full.map(c => c.id).join() === 'now,rain,dust,dress,day', '5개 창 ' + full.map(c => c.id));
ok(full[0].word === '쌀쌀해요' && full[0].big === '9°' && full[3].sub === '쌀쌀해요', '한눈에 낱말 = 쌀쌀해요');
ok(L.tourCards({ temp: 9 }).map(c => c.id).join() === 'now,dress', '자료 없으면 비·미세먼지·하루 창 숨김');
ok(L.tourCards({}).length === 0, '기온 없으면 창 없음');
ok(L.tourCards({ temp: 9, isNow: false, rain: { status: 'need' } }).every(c => c.id !== 'rain'), '오늘이 아니면 비 창 숨김');
ok(L.tourCards({ temp: 25, hi: 27, lo: 18 }).find(c => c.id === 'day').sub === '아침 따뜻해요 → 낮 더워요', '하루 흐름 낱말');
console.log('choices ok', n);
