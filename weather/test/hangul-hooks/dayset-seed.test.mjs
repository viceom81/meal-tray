// 글자 짝꿍 곳곳에(B팀) 하루 열기 연결 점검: node weather/test/hangul-hooks/dayset-seed.test.mjs
// 「급식 전」 기본 칸에 hangul-meal(처음 보는 반만) · 이미 저장된 묶음은 그대로 · 하루 열기 칸 4개 등록 · config hangulHooks:false 면 모두 없음
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.location = { search: '', protocol: 'https:', origin: 'https://x.test' };
globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
globalThis.Event = class { constructor(t) { this.type = t; } };
globalThis.document = { readyState: 'complete', addEventListener() {}, dispatchEvent() {}, getElementById() { return null; }, querySelector() { return null; }, body: { classList: { contains() { return false; } } }, documentElement: { classList: { contains() { return false; }, toggle() {} } } };
globalThis.addEventListener = () => {};
globalThis.JMBoard = { now: () => new Date(2026, 11, 7, 11, 0), offDay: () => '' };
const fresh = (names) => { for (const k of Object.keys(require.cache)) if (names.some((nm) => k.endsWith(nm))) delete require.cache[k]; };
function load(cfgOff) {
  fresh(['config.js', 'bell.js', 'activities.js', 'hangul-hooks.js', 'dayopen.js']);
  delete globalThis.JMActivities; delete globalThis.JMHangulHooks; delete globalThis.JMDayOpen;
  require('../../js/config.js'); if (cfgOff) globalThis.WEATHER_CONFIG.hangulHooks = false;
  require('../../js/bell.js'); require('../../js/activities.js'); require('../../js/hangul-hooks.js'); require('../../js/dayopen.js');
  return globalThis.JMDayOpen;
}
const lunchOf = (st) => st.sets2.find((s) => s.ts === 'lunch').slots;

// ① 처음 보는 반: 「급식 전」 = 급식판 차리기 → 급식 글자 → 양치 → 시간표
store.clear();
let D = load(false);
eq(lunchOf(D.state()), ['tray', 'hangul-meal', 'brush', 'timetable'], '급식 전 기본 칸에 급식 글자(급식판 차리기 다음)');
eq(D.state().sets2.find((s) => s.ts === 'morning').slots, ['calendar', 'weather', 'timetable', 'daily'], '아침 열기는 그대로');
eq(D.timeSlots.find((t) => t.k === 'lunch').slots, ['tray', 'hangul-meal', 'brush', 'timetable'], '시간대 기본표');
for (const id of ['hangul-meal', 'hangul-weather', 'hangul-day', 'hangul-subject']) {
  const e = globalThis.JMActivities.get(id);
  ok(e && e.group === '한글' && e.card === '.hf-root', id + ' 등록(한글 묶음, 닫힘 감지 .hf-root)');
  eq(globalThis.JMActivities.why(e), '불러오는 중이에요', id + ' 글자 짝꿍이 없으면 「불러오는 중」으로 막아요');
}
// 두 번 불러도 한 번만
globalThis.JMHangulHooks.seedDaySlots(D.timeSlots); // timeSlots 는 복사본이라 원본에 영향 없음
const T = [{ k: 'lunch', slots: ['tray', 'brush'] }]; globalThis.JMHangulHooks.seedDaySlots(T); globalThis.JMHangulHooks.seedDaySlots(T);
eq(T[0].slots, ['tray', 'hangul-meal', 'brush'], '두 번 해도 한 번만');
const T2 = [{ k: 'lunch', slots: ['timetable'] }]; globalThis.JMHangulHooks.seedDaySlots(T2);
eq(T2[0].slots, ['timetable', 'hangul-meal'], '급식판 차리기가 없으면 끝에');

// ② 이미 저장된 반(급식 전 묶음이 있음): 하나도 안 바뀌어요
store.clear();
store.set('jm-weather.dayopen', JSON.stringify({ v: 2, classes: { none: { sets: [
  { id: 'sL', name: '급식 전', slots: ['tray', 'brush'], remind: { on: false, time: '' }, ts: 'lunch' },
  { id: 'sM', name: '아침 열기', slots: ['calendar'], remind: { on: false, time: '' }, ts: 'morning' },
  { id: 'sC', name: '수업 중', slots: ['study'], remind: { on: false, time: '' }, ts: 'class' },
  { id: 'sD', name: '하교', slots: ['daily'], remind: { on: false, time: '' }, ts: 'dismiss' }], current: 'sL', def: 'sM', tsInit: true } } }));
D = load(false);
eq(lunchOf(D.state()), ['tray', 'brush'], '저장된 「급식 전」 칸 그대로(기존 사용자 저장값을 깨지 않아요)');

// ③ config hangulHooks:false → 기본 칸 그대로 · 등록 없음
store.clear();
D = load(true);
eq(lunchOf(D.state()), ['tray', 'brush', 'timetable'], '끄면 급식 전 기본 칸 원래대로');
ok(!globalThis.JMActivities.get('hangul-meal') && !globalThis.JMActivities.get('hangul-day'), '끄면 하루 열기 칸 등록 없음');
ok(globalThis.JMActivities.get('hangul'), '원래 「글자 짝꿍」 칸은 그대로');
ok(globalThis.JMHangulHooks.on() === false, 'on() 꺼짐');
console.log('dayset-seed 점검 통과:', n);
process.exit(0); // dayopen.js 의 타이머가 남아 있어 끝내 줘요
