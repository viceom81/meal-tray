// 글자 짝꿍 곳곳에(B팀) 하루 열기 연결 점검: node weather/test/hangul-hooks/dayset-seed.test.mjs
// 「급식 전」 기본 칸에 hangul-meal · 「아침 열기」 기본 칸에 hangul-day(처음 보는 반만) · 이미 저장된 묶음은 그대로 · 하루 열기 칸 4개 등록 · config hangulHooks:false 면 모두 없음
// 선생님 설정 jm.hangul.hooks 와 config 합치기(저장값 우선) · 「글자 칸 넣기」 도우미(추천·중복 방지)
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
const morningOf = (st) => st.sets2.find((s) => s.ts === 'morning').slots;
eq(morningOf(D.state()), ['calendar', 'hangul-day', 'weather', 'timetable', 'daily'], '아침 열기 기본 칸에 요일 글자(달력 다음) 하나만');
eq(D.state().sets2.find((s) => s.ts === 'class').slots, ['timetable', 'study'], '수업 중은 그대로');
eq(D.state().sets2.find((s) => s.ts === 'dismiss').slots, ['timetable', 'daily'], '하교는 그대로');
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

const T3 = [{ k: 'morning', slots: ['calendar', 'weather'] }, { k: 'class', slots: ['timetable'] }]; globalThis.JMHangulHooks.seedDaySlots(T3); globalThis.JMHangulHooks.seedDaySlots(T3);
eq(T3[0].slots, ['calendar', 'hangul-day', 'weather'], '아침: 두 번 해도 요일 글자 한 번만');
eq(T3[1].slots, ['timetable'], '수업 중 기본 칸에는 안 넣어요');
const T4 = [{ k: 'morning', slots: ['weather', 'hangul-weather'] }]; globalThis.JMHangulHooks.seedDaySlots(T4);
eq(T4[0].slots, ['weather', 'hangul-weather'], '이미 글자 칸이 있으면 안 넣어요');

// ② 이미 저장된 반(급식 전 묶음이 있음): 하나도 안 바뀌어요
store.clear();
store.set('jm-weather.dayopen', JSON.stringify({ v: 2, classes: { none: { sets: [
  { id: 'sL', name: '급식 전', slots: ['tray', 'brush'], remind: { on: false, time: '' }, ts: 'lunch' },
  { id: 'sM', name: '아침 열기', slots: ['calendar'], remind: { on: false, time: '' }, ts: 'morning' },
  { id: 'sC', name: '수업 중', slots: ['study'], remind: { on: false, time: '' }, ts: 'class' },
  { id: 'sD', name: '하교', slots: ['daily'], remind: { on: false, time: '' }, ts: 'dismiss' }], current: 'sL', def: 'sM', tsInit: true } } }));
D = load(false);
eq(lunchOf(D.state()), ['tray', 'brush'], '저장된 「급식 전」 칸 그대로(기존 사용자 저장값을 깨지 않아요)');
eq(morningOf(D.state()), ['calendar'], '저장된 「아침 열기」 칸 그대로(요일 글자 안 들어가요)');
ok(!/hangul-day/.test(store.get('jm-weather.dayopen')), '저장소에도 요일 글자가 안 들어가요');

// ②-b 시간대 묶음 이전 저장값(tsInit 없음, 「아침 열기」 이름의 내 묶음): 칸은 그대로 · 없는 시간대만 기본(글자 칸 포함)으로 더해요
store.clear();
store.set('jm-weather.dayopen', JSON.stringify({ v: 2, classes: { none: { sets: [
  { id: 'sMy', name: '아침 열기', slots: ['calendar', 'weather'], remind: { on: false, time: '' } }], current: 'sMy', def: 'sMy' } } }));
D = load(false);
eq(morningOf(D.state()), ['calendar', 'weather'], '이름이 같은 내 「아침 열기」 묶음 칸은 그대로');
eq(lunchOf(D.state()), ['tray', 'hangul-meal', 'brush', 'timetable'], '새로 더해진 「급식 전」만 기본 칸');

// ②-c 반이 여럿: 저장된 반 A 는 그대로 · 처음 보는 반 B 만 기본 묶음
store.clear();
store.set('jm-weather.tt.class', JSON.stringify({ course: '초등', grade: 6, classNo: 1 }));
store.set('jm-weather.dayopen', JSON.stringify({ v: 2, classes: { '초등-5-1': { sets: [
  { id: 'sA', name: '아침 열기', slots: ['weather'], remind: { on: false, time: '' }, ts: 'morning' }], current: 'sA', def: 'sA', tsInit: true } } }));
D = load(false);
eq(morningOf(D.state()), ['calendar', 'hangul-day', 'weather', 'timetable', 'daily'], '처음 보는 반(6-1)은 기본 묶음(요일 글자 포함)');
eq(JSON.parse(store.get('jm-weather.dayopen')).classes['초등-5-1'].sets[0].slots, ['weather'], '다른 반(5-1) 저장값은 그대로');
store.delete('jm-weather.tt.class');

// ②-d 선생님이 이 기기에서 글자 짝꿍을 끈 뒤 처음 보는 반: 기본 칸에 글자 칸 없음
store.clear();
store.set('jm.hangul.hooks', JSON.stringify({ on: false }));
D = load(false);
eq(morningOf(D.state()), ['calendar', 'weather', 'timetable', 'daily'], '선생님이 끄면 아침 기본 칸 원래대로');
eq(lunchOf(D.state()), ['tray', 'brush', 'timetable'], '선생님이 끄면 급식 전 기본 칸 원래대로');

// ③ config hangulHooks:false → 기본 칸 그대로 · 등록 없음
store.clear();
D = load(true);
eq(lunchOf(D.state()), ['tray', 'brush', 'timetable'], '끄면 급식 전 기본 칸 원래대로');
ok(!globalThis.JMActivities.get('hangul-meal') && !globalThis.JMActivities.get('hangul-day'), '끄면 하루 열기 칸 등록 없음');
ok(globalThis.JMActivities.get('hangul'), '원래 「글자 짝꿍」 칸은 그대로');
ok(globalThis.JMHangulHooks.on() === false, 'on() 꺼짐');

// ④ 설정 합치기 우선순위(순수 함수): 저장값 > config
store.clear();
D = load(false);
const H = globalThis.JMHangulHooks, M = H.mergePrefs;
eq(M(null, null), { on: true, off: [], scope: {}, from: { on: 'config', off: 'config' } }, 'config 도 저장값도 없으면 켬·끈 곳 없음');
eq(M({ hangulHooks: false, hangulHooksOff: ['calendar'] }, null).on, false, 'config 끔');
eq(M({ hangulHooksOff: ['calendar', 'nope', 'calendar'] }, null).off, ['calendar'], 'config 끈 곳(모르는 id·겹침 버림)');
eq(M({ hangulHooks: false }, { on: true }).on, true, '선생님 켬 > config 끔');
eq(M({ hangulHooks: true }, { on: false }).on, false, '선생님 끔 > config 켬');
eq(M({ hangulHooksOff: ['calendar'] }, { off: ['tray'] }).off, ['tray'], '선생님 끈 곳 목록이 config 목록을 대신해요');
eq(M({ hangulHooksOff: ['calendar'] }, { off: [] }).off, [], '선생님이 모두 켜면(빈 목록) config 끈 곳도 켜져요');
eq(M({ hangulHooks: false, hangulHooksOff: ['dust'] }, { on: true }), { on: true, off: ['dust'], scope: {}, from: { on: 'teacher', off: 'config' } }, '저장값에 없는 칸만 config');
eq(M({}, { on: 'yes', off: 'x' }), { on: true, off: [], scope: {}, from: { on: 'config', off: 'config' } }, '잘못된 저장값은 무시');
eq(H.PLACES.map((p) => p.key), ['weather', 'calendar', 'timetable', 'daily', 'outfit', 'dust', 'classplate', 'todayboard', 'tray'], '위치 id 9곳');
ok(Object.values(H.SPOTS).every((s) => H.PLACES.some((p) => p.key === s.key)), 'SPOTS 의 위치가 모두 설정 목록에 있어요');
// 저장·읽기(localStorage 한 키)
H.setPrefs({ off: ['calendar', 'bogus'] });
eq(JSON.parse(store.get('jm.hangul.hooks')), { off: ['calendar'] }, '준 칸만 저장(모르는 id 버림)');
ok(H.on() && !H.spotOn('calendar') && H.spotOn('weather') && H.spotOn('tray'), '달력만 꺼짐');
H.setPrefs({ on: false });
eq(JSON.parse(store.get('jm.hangul.hooks')), { off: ['calendar'], on: false }, '다른 칸(off)은 그대로 두고 on 만 바꿔요');
ok(!H.on() && !H.spotOn('weather'), '전체 끄면 모든 위치 꺼짐');
globalThis.WEATHER_CONFIG.hangulHooks = false; H.setPrefs({ on: true });
ok(H.on() && H.spotOn('weather'), 'config 가 꺼도 선생님이 켜면 켜져요');
globalThis.WEATHER_CONFIG.hangulHooks = true; globalThis.WEATHER_CONFIG.hangulHooksOff = ['tray'];
H.resetPrefs();
ok(store.get('jm.hangul.hooks') === undefined && H.on() && !H.spotOn('tray') && H.spotOn('calendar'), '처음 설정으로 = config 기본값(급식판 끔)');
delete globalThis.WEATHER_CONFIG.hangulHooksOff;
store.set('jm.hangul.hooks', '{망가진');
ok(H.on() && H.prefs().from.on === 'config', '망가진 저장값은 config 로');
globalThis.location.search = '?hangulhooks=off'; store.set('jm.hangul.hooks', JSON.stringify({ on: true }));
ok(!H.on() && !H.spotOn('weather'), '주소 ?hangulhooks=off 가 가장 먼저');
globalThis.location.search = ''; store.delete('jm.hangul.hooks');

// ⑤ 「글자 칸 넣기」 도우미(편집창): 추천 · 중복 방지 · 가득 참
const A = H.addRecommended;
eq(A(['calendar', 'weather', 'timetable', 'daily'], 'morning', 10), { slots: ['calendar', 'hangul-day', 'weather', 'timetable', 'daily'], added: 'hangul-day', why: '' }, '아침: 달력 뒤 요일 글자');
eq(A(['tray', 'brush'], 'lunch', 10).slots, ['tray', 'hangul-meal', 'brush'], '급식 전: 급식판 뒤 급식 글자');
eq(A(['study', 'timetable'], 'class', 10).slots, ['study', 'timetable', 'hangul-subject'], '수업 중: 시간표 뒤 과목 글자');
eq(A(['weather'], 'morning', 10).slots, ['weather', 'hangul-day'], '달력이 없으면 끝에');
eq(A(['brush', 'tray'], '', 10).added, 'hangul-meal', '내가 만든 하루: 급식판이 있으면 급식 글자');
eq(A(['calendar'], '', 10).slots, ['calendar', 'hangul-day'], '내가 만든 하루: 달력 뒤 요일 글자');
eq(A([], '', 10).slots, ['hangul-day'], '빈 하루: 요일 글자');
const once = A(['calendar', 'weather'], 'morning', 10), twice = A(once.slots, 'morning', 10);
eq(twice, { slots: ['calendar', 'hangul-day', 'weather'], added: '', why: 'have', has: 'hangul-day' }, '두 번 눌러도 한 번만');
eq(A(['calendar', 'hangul-weather'], 'morning', 10).why, 'have', '다른 글자 칸(날씨 글자)이 있어도 안 넣어요');
eq(A(['calendar', 'hangul'], 'morning', 10).why, 'have', '「글자 짝꿍」 칸이 있어도 안 넣어요');
eq(A(['calendar', 'hangulsheets'], 'morning', 10).added, 'hangul-day', '학습지 칸은 글자 칸이 아니에요');
const full = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'calendar'];
eq(A(full, 'morning', 10), { slots: full, added: '', why: 'full' }, '10칸이면 안 넣어요');
const src = ['calendar']; A(src, 'morning', 10); eq(src, ['calendar'], '원래 배열은 안 바뀌어요');
eq(A([{ t: 'site', u: 'https://x.test', n: 'x' }, 'calendar'], 'morning', 10).slots, [{ t: 'site', u: 'https://x.test', n: 'x' }, 'calendar', 'hangul-day'], '사이트 칸이 섞여도 돼요');

console.log('dayset-seed 점검 통과:', n);
process.exit(0); // dayopen.js 의 타이머가 남아 있어 끝내 줘요
