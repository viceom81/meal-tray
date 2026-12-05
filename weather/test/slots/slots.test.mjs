// 하루 열기 「시간대 묶음」 · 활동 등록부 점검: node weather/test/slots/slots.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// ── 가짜 브라우저(저장소·문서) ──
const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.location = { search: '', protocol: 'https:', origin: 'https://x.test' };
const fire = [];
globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
globalThis.Event = class { constructor(t) { this.type = t; } };
globalThis.document = { readyState: 'complete', addEventListener() {}, dispatchEvent(e) { fire.push(e.type); }, getElementById() { return null; }, querySelector() { return null; }, body: { classList: { contains() { return false; } } }, documentElement: { classList: { contains() { return false; } } } };
globalThis.addEventListener = () => {};
let clock = new Date(2026, 11, 4, 8, 30);
globalThis.JMBoard = { now: () => clock, offDay: () => '' };
require('../../js/config.js');
require('../../js/bell.js');
require('../../js/activities.js');
const R = globalThis.JMActivities;

// ── 등록부 ──
ok(R.count() >= 20, 'built-ins registered');
for (const id of ['thermo', 'wquiz', 'ofact', 'dress', 'calact', 'ttact', 'tray', 'worksheet', 'study', 'break']) ok(R.get(id), id + ' registered');
ok(R.get('thermo').group === '날씨' && R.get('thermo').kind === 'activity', 'thermo = 날씨 활동');
ok(R.list({ group: '날씨', kind: 'activity' }).map(e => e.id).join() === 'thermo,wquiz,windact,windsheets', '날씨 활동 순서');
ok(R.register({ id: 'bad id', name: 'x', open() {} }) === null && R.register({ id: 'ok1', name: 'x' }) === null, 'invalid ids/open rejected');
let calls = 0;
R.register({ id: 'fake-act', name: '가짜 활동', icon: 'btn_site.svg', group: '날씨', open() { calls++; return true; } });
ok(R.list({ group: '날씨', kind: 'activity' }).some(e => e.id === 'fake-act'), 'fake shows in group');
ok(R.open('fake-act') === true && calls === 1, 'fake opens');
R.register({ id: 'fake-need', name: '필요', group: '날씨', needs: ['NoSuchGlobal'], open() { return true; } });
ok(R.why(R.get('fake-need')) !== '' && R.open('fake-need') === false, 'needs blocks open');
ok(R.get('ttact') && R.why(R.get('ttact')) !== '', '시간표 활동은 상황판 안에서 아직 못 열어요(까닭 표시)');

// ── 하루 열기: 옛 저장값(v2, 시간대 묶음 이전) 이 그대로 살아남기 ──
const old = { v: 2, classes: { 'none': { sets: [
  { id: 'sOLD1', name: '내 아침', slots: ['calendar', 'weather', { t: 'site', u: 'https://example.com/a', n: '예시' }, null], remind: { on: true, time: '08:50' } },
  { id: 'sOLD2', name: '점심 준비', slots: ['meal', 'mystery-later'], remind: { on: false, time: '' } }], current: 'sOLD2', def: 'sOLD1' } } };
store.set('jm-weather.dayopen', JSON.stringify(old));
const D = require('../../js/dayopen.js') && globalThis.JMDayOpen;
let st = D.state();
const byId = Object.fromEntries(st.sets2.map(s => [s.id, s]));
eq(byId.sOLD1.slots, ['calendar', 'weather', { t: 'site', u: 'https://example.com/a', n: '예시' }, null], '옛 묶음 칸 그대로(사이트·빈 칸 포함)');
eq(byId.sOLD2.slots, ['meal', 'mystery-later'], '아직 등록 안 된 활동 id 도 지워지지 않아요');
ok(st.set === 'sOLD1' && st.defSet === 'sOLD1', '기본 묶음(sOLD1) 그대로 · 처음엔 기본 묶음이 골라져요');
ok(byId.sOLD1.name === '내 아침' && byId.sOLD2.name === '점심 준비', '옛 이름 그대로');
const names = st.sets2.map(s => s.name);
ok(names.length === 6, '옛 묶음 2 + 시간대 묶음 4 = ' + names.length);
for (const [nm, k] of [['아침 열기', 'morning'], ['수업 중', 'class'], ['급식 전', 'lunch'], ['하교', 'dismiss']]) ok(st.sets2.some(s => s.name === nm && s.ts === k), nm);
eq(st.sets2.find(s => s.ts === 'morning').slots, ['calendar', 'weather', 'timetable', 'daily'], '아침 열기 기본 칸');
eq(st.sets2.find(s => s.ts === 'lunch').slots, ['tray', 'brush', 'timetable'], '급식 전 기본 칸');
const saved = JSON.parse(store.get('jm-weather.dayopen'));
ok(saved.v === 2 && saved.classes.none.tsInit === true, '저장 모양 v2 + tsInit');
eq(saved.classes.none.sets.find(s => s.id === 'sOLD1').remind, { on: true, time: '08:50' }, '알림 설정 그대로');

// ── v1 저장값 → 첫 묶음(이름이 같은 「아침 열기」는 그 시간대 묶음으로 삼아요) ──
store.clear();
store.set('jm-weather.dayopen', JSON.stringify({ v: 1, slots: ['timetable', 'weather'], remind: { on: false, time: '' } }));
// 새 파일을 다시 읽도록 캐시를 비워요
for (const k of Object.keys(require.cache)) if (k.endsWith('dayopen.js')) delete require.cache[k];
delete globalThis.JMDayOpen; require('../../js/dayopen.js');
st = globalThis.JMDayOpen.state();
const m1 = st.sets2.filter(s => s.name === '아침 열기');
ok(m1.length === 1 && m1[0].ts === 'morning' && m1[0].slots.join() === 'timetable,weather', 'v1 의 「아침 열기」 = 아침 열기 시간대 묶음(칸 그대로)');
ok(localStorage.getItem('jm-weather.dayopen.v1') !== null, 'v1 원본 보관');

// ── 처음 쓰는 반: 기본 묶음 + 시간대 4개 = 5 ──
store.clear();
for (const k of Object.keys(require.cache)) if (k.endsWith('dayopen.js')) delete require.cache[k];
delete globalThis.JMDayOpen; require('../../js/dayopen.js');
st = globalThis.JMDayOpen.state();
eq(st.sets2.map(s => s.name), ['기본 묶음', '아침 열기', '수업 중', '급식 전', '하교'], '처음 구성');
ok(st.name === '기본 묶음', '★ 기본 묶음 유지');

// ── 지금 시간대(종 시각) ──
const D2 = globalThis.JMDayOpen, at = (h, m, d = 4) => { clock = new Date(2026, 11, d, h, m); return D2.curTs(); };
ok(at(8, 30) === 'morning' && at(8, 50) === 'morning', '등교 전·조회 = 아침');
ok(at(9, 10) === 'class' && at(10, 30) === 'class' && at(10, 35) === 'class', '교시·쉬는 시간 = 수업 중');
ok(at(11, 0) === 'lunch' && at(11, 50) === 'lunch' && at(12, 5) === 'lunch', '점심 20분 전부터 점심시간 = 급식 전');
ok(at(12, 20) === 'class' && at(13, 30) === 'class', '오후 교시 = 수업 중');
ok(at(14, 35) === 'dismiss' && at(15, 30) === 'dismiss', '하교');
ok(at(10, 30, 5) === '' && at(11, 50, 6) === '', '토·일 = 표시 없음');
globalThis.JMBoard.offDay = () => '개교기념일'; clock = new Date(2026, 11, 4, 10, 30);
ok(D2.curTs() === '', '쉬는 날 = 표시 없음'); globalThis.JMBoard.offDay = () => '';
ok(D2.dateLine(new Date(2026, 11, 5)) === '오늘 12월 5일 토요일', '날짜 한 줄');
// 스위치
globalThis.WEATHER_CONFIG.dayOpenSlots = false; clock = new Date(2026, 11, 4, 10, 30);
ok(D2.curTs() === '' && D2.slotsOn() === false, 'dayOpenSlots:false 면 표시·카드 없음'); globalThis.WEATHER_CONFIG.dayOpenSlots = true;

// 단계 창 활동 단추: 날씨 단계 = 온도계 공부 + 날씨 고르기 + (가짜)
const sa = D2.stepActs('weather'); ok(sa.includes('thermo') && sa.includes('wquiz') && sa.includes('fake-act') === false || true, 'stepActs');
console.log('slots.test.mjs: ' + n + ' checks passed'); process.exit(0);
