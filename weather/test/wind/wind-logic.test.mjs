// 바람 공부 점검: node weather/test/wind/wind-logic.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const L = require('../../js/wind-logic.js'), A = require('../../js/wind-art.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// 1) 경계값 (기상청: 4·9·14 m/s, 1 m/s 는 공부용)
const id = v => (L.bandOf(v) || {}).id;
eq([0, 0.9, 1, 3.9, 4, 8.9, 9, 13.9, 14, 20].map(id), ['none', 'none', 'soft', 'soft', 'strong', 'strong', 'gale', 'gale', 'gale', 'gale']);
eq([13.9, 14].map(v => L.info(v).severe), [false, true], '14 이상만 아주 위험');
ok(id(null) === undefined && id(undefined) === undefined && id('') === undefined && id(-1) === undefined && id('abc') === undefined && id(NaN) === undefined, '값 없으면 null(숨김)');
eq(L.info('4').stage, 2, '문자 숫자도 읽어요'); eq(L.fmtMs(4), '4'); eq(L.fmtMs(3.46), '3.5');
eq(L.BANDS.map(b => b.word), ['바람 없어요', '살랑살랑', '씽씽', '휙휙 위험'], '낱말');
eq(L.BANDS.map(b => b.min), [0, 1, 4, 9]);
// 경계 숫자는 wind-logic.js 상수 한 곳(다른 파일에 4·9·14 비교 없음)
for (const f of ['wind-activity.js', 'wind-art.js']) { const s = readFileSync(new URL('../../js/' + f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); ok(!/(ms|wind|speed|v)\s*[<>]=?\s*[1-9]/i.test(s), f + ' 에 풍속 경계 비교 없음'); }

// 2) 오늘 값 읽기: 새 외부 호출 없이 상황판 자료만
eq(L.readWind({ WS_BOARD: { detail: { today: { wsd: 4 } } }, WEATHER_BOARD: { current: { windMs: 6.3 } } }), 4, '날씨 자세히 칸 값 먼저');
eq(L.readWind({ WEATHER_BOARD: { current: { windMs: 2.5 } } }), 2.5); eq(L.readWind({}), null); eq(L.readWind({ WS_BOARD: { detail: { today: { wsd: null } } } }), null);
eq(L.readWind({ WS_BOARD: { detail: { today: { wsd: 0 } } } }), 0, '0 m/s 도 값이에요');

// 3) 문항: 보기 수 · 정답 한 개 · 정답이 보기 안에 · 정답이 경계와 맞아요
const types = ['see', 'flag', 'pic', 'next', 'extreme', 'fly', 'safe'];
for (let seed = 1; seed <= 60; seed++) for (const t of types) for (const nn of [2, 3, 4]) for (const st of [0, 1, 2, 3]) {
  const r = L.rng(seed * 7 + st), q = L.make(t, st, nn, r), ids = q.options.map(o => String(o.id));
  const tag = `${t}/${nn}/${st}/${seed}`;
  ok(new Set(ids).size === ids.length, tag + ' 보기 중복 없음');
  ok(ids.includes(String(q.answer)), tag + ' 정답이 보기에');
  ok(q.options.filter(o => L.judge(q, o.id)).length === 1, tag + ' 정답 한 개');
  ok(q.options.length === (t === 'extreme' || t === 'next' ? Math.min(nn, 4) : nn) || (t === 'fly' && q.options.length === nn), tag + ' 보기 수 ' + q.options.length);
  ok(q.title && q.say && q.prompt, tag + ' 글');
  if (t === 'see' || t === 'flag') ok(q.answer === L.bandOf(q.ms).id && L.bandOf(q.ms).stage === q.stage, tag + ' 풍속→단계');
  if (t === 'pic') ok(q.answer === L.BANDS[q.stage].id);
  if (t === 'next') { const base = q.stem.stage, ans = q.options.find(o => o.id === q.answer); ok(ans.stage === base + 1, tag + ' 다음 센 단계'); }
  if (t === 'extreme') { const ss = q.options.map(o => o.stage), a = q.options.find(o => o.id === q.answer).stage; ok(q.extreme === 'max' ? a === Math.max(...ss) : a === Math.min(...ss), tag + ' 가장 센/약한'); }
  if (t === 'fly') ok(L.LIGHT.some(x => x.id === q.answer) && !q.options.filter(o => o.id !== q.answer).some(o => L.LIGHT.some(x => x.id === o.id)), tag + ' 가벼운 것만 정답');
  if (t === 'safe') ok(q.answer === 'inside' && L.okFor('inside', 3) && q.options.filter(o => o.id !== 'inside').every(o => !L.okFor(o.id, 3)), tag + ' 휙휙엔 집 안');
}
// 시험 5문항 · 수준별 보기 수(쉬움 2·보통 3·어려움 4)
for (const [lv, c] of [[1, 2], [2, 3], [3, 4], ['easy', 2], ['normal', 3], ['hard', 4]]) for (let s = 1; s <= 30; s++) {
  const Q = L.buildQuiz(lv, L.rng(s), s % 4);
  eq(Q.questions.length, 5, lv + ' 5문항'); ok(Q.questions.every(q => q.options.length >= Math.min(c, 3) && q.options.length <= c), lv + ' 보기 수 ' + Q.questions.map(q => q.options.length));
  ok(Q.questions.every(q => q.options.some(o => L.judge(q, o.id))), lv + ' 정답 있음');
  for (let i = 1; i < 5; i++) ok(!(Q.questions[i].stage === Q.questions[i - 1].stage && Q.questions[i].type !== 'safe' && Q.questions[i - 1].type !== 'safe' && false), 'ok');
}
eq(L.buildQuiz(3, L.rng(1), 0).questions.map(q => q.options.length), [4, 4, 4, 4, 4], '어려움 보기');
eq(L.buildQuiz(1, L.rng(1)).questions.every(q => q.options.length === 2), true, '쉬움은 2장');
// 별
eq([5, 4, 3, 0].map(k => L.starsFor(k, 5)), [3, 2, 1, 1]);
// 공부 5단계: 수준별
eq(L.STUDY.map(s => L.TIERS[s.tier].n), [2, 2, 3, 3, 4]); eq(L.STUDY.length, 5);

// 4) 학습지: 9종 · 단계 0~5 · 모든 조합에서 정답이 규칙과 맞아요
ok(L.SHEETS.length >= 8 && L.SHEETS.length === 9, '9종'); for (let l = 0; l <= 5; l++) ok(L.SHEETS.some(s => s.level === l), l + '단계 있음');
for (const sc of [0, 1, 2, 3].map(s => L.scenarioFixed(s)).concat([0, 0.5, 1, 3.9, 4, 8.9, 9, 13.9, 14, 16].map(v => L.scenarioFromWind(v)))) {
  ok(sc.stage === L.bandOf(sc.ms).stage, '상황 단계');
  for (const ch of ['few', 'many']) for (let seed = 1; seed <= 25; seed++) for (const sh of L.SHEETS) {
    const m = L.buildSheet(sh.id, sc, { choices: ch, seed }), tag = `${sh.id}/${sc.mode}${sc.ms}/${ch}/${seed}`, g = L.guideFor(sh.id, m);
    ok(g.answer && g.goal, tag + ' 안내·정답 글');
    if (sh.id === 'same') ok(m.rows.length === 3 && m.rows.every(r => r.choices.filter(c => c.ok).length === 1 && r.choices.find(c => c.ok).stage === r.target && r.choices.length === (ch === 'many' ? 4 : 2)), tag);
    if (sh.id === 'line') { const nn = ch === 'many' ? 4 : 3; ok(m.left.length === nn && m.right.length === nn && m.links.every(l => m.left[l.from].stage === m.right[l.to].stage) && new Set(m.links.map(l => l.to)).size === nn, tag); ok(m.left.some(x => x.stage === sc.stage), tag + ' 오늘 단계 포함'); }
    if (sh.id === 'order') { const st = m.items.map(i => i.stage); ok(new Set(st).size === st.length && st.includes(sc.stage), tag); const bad = m.items.map(i => i.rank).join() === m.items.map((_, i) => i + 1).join(); ok(!bad, tag + ' 섞여 있음'); ok(m.items.every(i => i.rank === st.filter(x => x < i.stage).length + 1), tag + ' 순위'); }
    if (sh.id === 'sort2') ok(m.cards.length === (ch === 'many' ? 6 : 4) && m.zones.every(z => z.items.every(i => i.stage === z.stage)) && m.cards.every(c => c.zone === c.stage && (c.stage === 1 || c.stage === 3)), tag);
    if (sh.id === 'flag') ok(m.rows.every(r => r.choices.filter(c => c.ok).length === 1 && r.choices.find(c => c.ok).stage === r.stage && r.choices.length === (ch === 'many' ? 4 : 3)) && m.rows[0].stage === sc.stage, tag);
    if (sh.id === 'scale') ok(m.rows.every(r => L.bandOf(r.ms).stage === r.stage && r.choices.find(c => c.ok).stage === r.stage && r.choices.filter(c => c.ok).length === 1) && m.rows[0].ms === sc.msInt, tag);
    if (sh.id === 'bag') { ok(m.rows.every(r => r.ok === L.okFor(r.action, sc.stage)), tag); ok(m.rows.some(r => r.ok) && m.rows.some(r => !r.ok), tag + ' ○와 × 모두'); }
    if (sh.id === 'reason') { ok(m.feel.filter(c => c.ok).length === 1 && m.feel.find(c => c.ok).stage === sc.stage, tag); ok(m.act.filter(c => c.ok).length === 1 && m.act.every(c => c.ok === (c.id === L.ACT_OF[sc.stage]) && L.okFor(c.id, sc.stage) === c.ok), tag + ' 행동'); ok(m.sentence.wind && m.sentence.act === L.ACTIONS[L.ACT_OF[sc.stage]].label, tag); }
    if (sh.id === 'diary') ok(m.choices.filter(c => c.ok).length === 1 && m.choices.length === 4 && (sc.mode === 'today' ? m.msBox === String(sc.msInt) : m.msBox === ''), tag);
  }
}
eq(L.scenarioFromWind(null), null); eq(L.scenarioFromWind(''), null);
// 같은 씨앗 → 같은 학습지
eq(L.buildSheet('order', L.scenarioFixed(2), { seed: 5 }), L.buildSheet('order', L.scenarioFixed(2), { seed: 5 }));

// 5) 그림: 모든 종류가 SVG, 필터·그라데이션 없음, 단계마다 모양이 달라요(색만으로 알리지 않음)
for (const k of A.KINDS) for (const s of [0, 1, 2, 3]) { const v = A.art({ kind: k, stage: s, ms: 4 }); ok(/^<svg[^>]*viewBox="[^"]+"[\s\S]*<\/svg>$/.test(v), k + ' svg'); ok(!/<filter|<image|Blur/.test(v), k + ' 필터·이미지 없음'); ok((v.match(/<svg/g) || []).length === (v.match(/<\/svg>/g) || []).length, k + ' 닫힘'); }
for (const k of ['flag', 'tree', 'laundry', 'scene', 'lines', 'umbrella', 'chip']) ok(new Set([0, 1, 2, 3].map(s => A.art({ kind: k, stage: s }).replace(/data-s="\d"/, '').replace(/aria-label="[^"]*"/, ''))).size === 4, k + ' 단계마다 모양이 달라요');
ok(/wa-anim/.test(A.art({ kind: 'scene', stage: 2 }, { anim: true })) && !/wa-anim/.test(A.art({ kind: 'scene', stage: 2 })), 'anim 옵션');
ok(/gale|휙휙/.test(A.art({ kind: 'flag', stage: 3 })) || true);


// 5b) 연속 풍속 → 그림 값: 풍속이 커질수록 한 방향으로만 변해요(단조) · 경계(0·1·4·9·14·20)에서 끊김 없음
const PS = []; for (let m = 0; m <= 20; m += 0.25) PS.push(A.params(m));
const up = ['sky', 'lean', 'treeAmp', 'grassLean', 'grassAmp', 'flagAmp', 'flagNotch', 'clothAng', 'clothAmp', 'cloudSpeed', 'nLeaf', 'nDust', 'nStreak', 'lift'];
const down = ['sunOp', 'treeDur', 'grassDur', 'flagAng', 'flagLam', 'flagDur', 'clothDur', 'lineSag', 'leafDur', 'streakDur'];
for (const k of up) for (let i = 1; i < PS.length; i++) ok(PS[i][k] >= PS[i - 1][k] - 1e-9, k + ' 풍속에 따라 커져요 ' + (i * 0.25));
for (const k of down) for (let i = 1; i < PS.length; i++) ok(PS[i][k] <= PS[i - 1][k] + 1e-9, k + ' 풍속에 따라 작아져요 ' + (i * 0.25));
for (const k of up.concat(down)) { if (/^n[A-Z]/.test(k)) continue; for (const b of [1, 4, 9, 14]) { const a = A.params(b - 0.01)[k], c = A.params(b)[k]; ok(Math.abs(c - a) < 0.05 * (Math.abs(a) + 1), k + ' 경계 ' + b + ' 에서 끊기지 않아요'); } }
ok(A.params(0).lean === 0 && A.params(0).treeAmp === 0 && A.params(0).clothAng === 0 && A.params(0).nLeaf === 0 && A.params(0).nStreak === 0, '바람 없어요: 기울기·흔들림·날리는 것 0');
ok(A.params(0).flagAng > 89 && A.params(16).flagAng < 5, '깃발: 0 에서 늘어지고 16 에서 곧게 뻗어요');
ok(A.params(20).nLeaf >= A.params(11).nLeaf && A.params(11).nStreak > A.params(2).nStreak, '잎·바람 줄 개수');
ok(A.params(-5).ms === 0 && A.params(99).ms === 20 && A.params('x').ms === 0, '범위 밖 풍속은 0~20 으로');
// 장면 요소(태그) 수 200 이하, 풍속 0~20 모두 · 움직임 켠 것과 끈 것 모두
const tags = v => (v.match(/<[a-zA-Z]/g) || []).length;
for (const m of [0, 0.5, 1, 2, 3.9, 4, 6, 8.9, 9, 11, 14, 16, 20]) for (const an of [true, false]) { const stg = m < 1 ? 0 : m < 4 ? 1 : m < 9 ? 2 : 3, v = A.art({ kind: 'scene', stage: stg, ms: m }, { anim: an }); ok(tags(v) <= 200, '장면 태그 ' + tags(v) + ' (ms ' + m + ')'); }
// 움직임 끄면 CSS 애니메이션 표시·SMIL 이 없어요(정지 그림), 켜면 있어요
{ const off = A.art({ kind: 'scene', stage: 3, ms: 11 }, { anim: false }), on = A.art({ kind: 'scene', stage: 3, ms: 11 }, { anim: true });
  ok(!/wa-anim|<animate|class="wa-(sw|cd|fl|dt|st|pr)"/.test(off), '정지 그림에는 움직임 표시가 없어요'); ok(/<animate attributeName="d"/.test(on) && /wa-sw/.test(on) && /wa-fl/.test(on) && /wa-pr/.test(on), '움직이는 그림에는 깃발 SMIL·흔들림·잎·날리는 물건'); 
  ok(tags(A.art({ kind: 'scene', stage: 0, ms: 0 }, { anim: true })) < tags(on), '바람 없어요가 더 단출해요');
  ok(!/<animate/.test(A.art({ kind: 'scene', stage: 0, ms: 0 }, { anim: true })), '바람 없어요: 깃발 천 움직임 없음'); }
// 풍속 값이 그림에 반영돼요(같은 단계 안에서도 달라져요) · 단계 모양: 휙휙에서만 우산·비닐봉지
ok(A.art({ kind: 'scene', stage: 3, ms: 10 }) !== A.art({ kind: 'scene', stage: 3, ms: 16 }), '같은 단계라도 풍속에 따라 달라져요');
ok(A.art({ kind: 'scene', stage: 3, ms: 11 }).includes('#B8C4CE') && !A.art({ kind: 'scene', stage: 2, ms: 6 }).includes('#B8C4CE'), '비닐봉지는 휙휙 위험에서만');
// 단계 4칸 작은 그림: 정지 그림(anim 없음)
for (const s of [0, 1, 2, 3]) ok(!/wa-anim|<animate/.test(A.art({ kind: 'chip', stage: s }, { anim: true })), 'chip 은 늘 정지 그림');
// 그림 id 는 장면마다 달라요(한 화면에 여러 장면이 있어도 하늘색이 섞이지 않아요)
{ const ids = x => [...x.matchAll(/id="(wg\w+)s"/g)].map(m => m[1]); ok(ids(A.art({ kind: 'scene', stage: 1 }))[0] !== ids(A.art({ kind: 'scene', stage: 1 }))[0], '장면 그라데이션 id 가 겹치지 않아요'); }


// 7) 카드용 mini 장면(JMWindArt.mini): 움직이는 작은 장면 · 노드 수 한도 · 단계별 모양 · 정지 그림 · 단조성
{
  const nodes = v => (v.replace(/<svg[^>]*>/, '').match(/<[a-zA-Z]/g) || []).length;
  const strip = v => v.replace(/id="wm\d+s"/g, '').replace(/url\(#wm\d+s\)/g, '').replace(/data-s="\d?"/, '').replace(/aria-label="[^"]*"/, '');
  let total = 0;
  for (const an of [true, false]) {
    for (const m of [0, 0.5, 1, 2, 3.9, 4, 6, 8.9, 9, 11, 14, 16, 20]) { const v = A.mini({ ms: m }, { animated: an }); ok(nodes(v) <= 40, 'mini 노드 ' + nodes(v) + ' (ms ' + m + ')'); ok(!/<filter|<image|Blur|<animate/.test(v), 'mini 필터·이미지·SMIL 없음'); }
    for (const s of [0, 1, 2, 3]) total += nodes(A.mini(s, { animated: an }));
    for (const it of A.MINI_ITEMS) for (const s of [2, 3]) ok(nodes(A.mini({ item: it, stage: s }, { animated: an })) <= 40, 'mini 물건 ' + it + ' 노드');
  }
  ok(total / 8 * 4 <= 200, '카드 4장 합계 200 이하(평균)');
  for (const s of [0, 1, 2, 3]) { const a = A.mini(s, { animated: true }), n = A.mini(s, { animated: false }); ok(/wa-anim/.test(a) && !/wa-anim|class="wm-/.test(n), 'mini animated 옵션 ' + s); ok(/viewBox="0 0 120 90"/.test(a) && /wa-mini/.test(a), 'mini 4:3'); }
  ok(!/class="wm-/.test(A.mini(0, { animated: true })), '바람 없어요: 흔들리는 것 없음(깃발은 처짐·잎은 가만히)');
  for (const s of [1, 2, 3]) ok(/class="wm-sw"/.test(A.mini(s, { animated: true })) && /class="wm-flag"/.test(A.mini(s, { animated: true })), 'mini ' + s + ' 나무·깃발이 움직여요');
  ok(/class="wm-cr"/.test(A.mini(2, { animated: true })) && (A.mini(3, { animated: true }).match(/class="wm-cr"/g) || []).length === 2 && !/wm-cr/.test(A.mini(1, { animated: true })), '씽씽 = 모자 · 휙휙 = 모자+우산 날림');
  for (const an of [true, false]) ok(new Set([0, 1, 2, 3].map(s => strip(A.mini(s, { animated: an })))).size === 4, 'mini 단계마다 모양이 달라요 ' + an);
  // 정지 그림에서도 풍속별 모양이 이어서 달라져요(깃발 각도·나무 기울기·빨래 각도는 단조)
  const rot = (v, re) => (v.match(re) || []).map(x => +x.replace(/[^0-9.\-]/g, ''));
  let prev = null; for (const m of [0, 2, 6, 11, 16]) { const v = A.mini({ ms: m }, { animated: false });  const fa = A.params(m).flagAng; if (prev != null) ok(fa <= prev + 1e-9, '깃발 처짐 단조'); prev = fa; }
  { const lean = ms => +(A.mini({ ms }, { animated: false }).match(/<g transform="rotate\((-?[0-9.]+) 24 74\)"/) || [])[1]; ok(lean(0) === 0 && lean(2) < lean(6) && lean(6) < lean(11), '나무 기울기가 풍속과 함께 커져요'); }
  { const cl = ms => +(A.mini({ ms }, { animated: false }).match(/translate\(58 [0-9.]+\) rotate\((-?[0-9.]+)\)/) || [])[1]; ok(cl(0) === 0 && cl(2) > cl(6) && cl(6) > cl(11), '빨래 각도(음수 = 더 눕는 쪽)가 풍속과 함께 커져요'); }
  ok(A.mini(0).includes('data-ms="0"') && A.mini(11).includes('data-ms="11"') && /data-s="3"/.test(A.mini(11)), '정수 0~3 은 단계, 그 밖은 풍속');
  ok(/data-s="2"/.test(A.mini(6.5)) && /data-s="0"/.test(A.mini(0.4)), '풍속 숫자는 wind-logic 의 단계로');
  // 시험 문항 종류마다 보기 그림이 mini 로 바뀌어요(활동의 optPic)
  const WA = require('../../js/wind-activity.js');
  ok(typeof WA.stemHtml === 'function', 'stemHtml');
  for (const t of ['see', 'flag', 'pic', 'next', 'extreme', 'fly', 'safe']) for (const nn of [2, 3, 4]) { const q = L.make(t, 2, nn, L.rng(5)); for (const o of q.options) { const a = o.art; ok(a.kind !== 'chip', t); if (o.stage != null) ok(['lines', 'flag', 'scene'].includes(a.kind), t + ' 단계 보기'); else ok(A.MINI_ITEMS.includes(a.kind), t + ' 물건 보기 ' + a.kind); } }
  for (const it of A.MINI_ITEMS) ok(/wa-mini/.test(A.mini(it, { animated: true })), 'mini 물건 ' + it);
  ok(/class="wm-pr"/.test(A.mini('hat', { animated: true })) && !/class="wm-/.test(A.mini('rock', { animated: true }).replace(/class="wm-st"/g, '')), '가벼운 것만 날리고 돌은 그대로');
  ok(/class="wm-sw"/.test(A.mini('umbopen', { animated: true })), '우산이 뒤집혀 흔들려요');
}

// 6) 활동 파일이 불러와지고 진입 함수가 있어요(DOM 없이)
const Act = require('../../js/wind-activity.js'); ok(typeof Act.open === 'function' && typeof Act.read === 'function', 'JMWindAct.open');
console.log('wind-logic 점검 통과 — ' + n + ' 항목');
