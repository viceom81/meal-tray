// node weather/test/school/bell-set.test.mjs — 「시정표 설정」(js/bell-set.js 순수 함수 + js/school.js 저장·반영)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url), ROOT = new URL('../../', import.meta.url);
const C = require('../../js/bell-set.js'), SC = require('../../js/school.js');
const BB = JSON.parse(readFileSync(new URL('schools/baebong.json', ROOT), 'utf8'));
const strip = (rows) => rows.map((r) => [r.from, r.to, r.label]);
let n = 0; const t = (name, f) => { f(); n++; console.log('ok   ' + name); };

t('학교 기본값 → 초안: 두 시정표, 우리 교실은 suggest(1~3학년) 먼저', () => {
  const d = C.fromBase(BB.bell);
  assert.equal(d.room, 'low'); assert.deepEqual(d.groups.map((g) => C.gradeName(g.grades)), ['1~3학년', '4~6학년']);
  assert.deepEqual(d.groups[0].last, { 1: 5, 2: 6, 3: 5, 4: 5, 5: 5 }); assert.deepEqual(C.check(d), []);
});
t('빠르게 맞추기로 배봉초 두 시정표가 그대로 만들어져요', () => {
  C.fromBase(BB.bell).groups.forEach((g) => assert.deepEqual(strip(C.build(C.quick(g.rows))), strip(g.rows)));
});
t('시정표가 하나뿐인 학교·없는 학교', () => {
  const d = C.fromBase({ courseTable: { 초등: 'elem' }, tables: { elem: [{ from: '9:00', to: '09:40', label: '1교시' }, { from: '14:30', to: '14:40', label: '하교', kind: 'leave' }] } });
  assert.equal(d.groups.length, 1); assert.equal(C.gradeName(d.groups[0].grades), '전 학년'); assert.deepEqual(strip(d.groups[0].rows), [['09:00', '09:40', '1교시']]);
  assert.equal(C.quick(C.fromBase({}).groups[0].rows).n, 6);
});
t('시각 고치기: 뒤 시간 같이 밀기 / 그 칸만', () => {
  const r = C.fromBase(BB.bell).groups[0].rows, i = r.findIndex((x) => x.label === '3교시');
  const a = C.setTime(r, i, 'from', '10:50', true);
  assert.deepEqual([a[i].from, a[i].to, a[i + 1].from, a.at(-1).to], ['10:50', '11:30', '11:30', '14:40']);
  const b = C.setTime(r, i, 'to', '11:25', false); assert.equal(b[i + 1].from, '11:20');
  assert.match(C.check({ groups: [{ id: 'x', grades: [], rows: b }] })[0].text, /점심시간.*겹쳐요/);
});
t('교시 수 줄이고 늘리기 · 점심 자리 옮기기', () => {
  const g = C.fromBase(BB.bell).groups[0], g5 = C.setQuick(g, 'n', 5), g7 = C.setQuick(g, 'n', 7);
  assert.equal(g5.rows.at(-1).label, '5교시'); assert.equal(g5.last[2], 5);
  assert.deepEqual(strip(g7.rows).at(-1), ['14:40', '15:20', '7교시']); assert.equal(g7.last[1], 5); assert.equal(g7.last[2], 7);
  assert.deepEqual(strip(C.setQuick(g, 'lunchAfter', 4).rows), strip(C.fromBase(BB.bell).groups[1].rows));
  assert.ok(!C.setQuick(g, 'lunchAfter', 0).rows.some((r) => r.kind === 'lunch'));
  assert.equal(C.setQuick(g, 'n', 2).rows.some((r) => r.kind === 'lunch'), false);
});
t('학년 옮기기·시정표 지우기: 학년은 늘 한 곳에만', () => {
  const d = C.moveGrade(C.fromBase(BB.bell), 'low', 4); assert.deepEqual(d.groups.map((g) => g.grades), [[1, 2, 3, 4], [5, 6]]);
  C.removeGroup(d, 'low'); assert.equal(d.room, 'high'); assert.deepEqual(d.groups[0].grades, [1, 2, 3, 4, 5, 6]);
});

function boot(school, init) {
  const m = new Map(Object.entries(init || {})), ev = [];
  const st = { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  const el = () => ({ style: {}, setAttribute() {}, appendChild() {}, classList: { add() {}, toggle() {}, contains: () => false } });
  const search = school ? '?school=' + school : '';
  const W = { location: { search, href: 'https://x/weather/' + search, origin: 'https://x', pathname: '/weather/' }, localStorage: st, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {}, length: 0, key: () => null },
    document: { documentElement: { classList: { add() {}, contains: () => false }, setAttribute() {}, appendChild() {} }, readyState: 'complete', referrer: '', title: '', addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el },
    addEventListener() {}, dispatchEvent: (e) => { ev.push(e); return true; }, CustomEvent: class { constructor(type, o) { this.type = type; this.detail = o && o.detail; } }, URL, URLSearchParams, setTimeout: () => 0 };
  W.window = W; W.parent = W; const ctx = vm.createContext(W);
  for (const f of ['schools/jeongmun.js', 'schools/baebong.js', 'js/school.js', 'js/config.js', 'js/bell.js']) vm.runInContext(readFileSync(new URL(f, ROOT), 'utf8'), ctx);
  return { W, m, ev };
}
const KEY = 'jm.sch.baebong:jm-weather.bell.set';
const draft = (over) => { const d = C.fromBase(BB.bell); return Object.assign({ v: 1, at: 1, base: 'x', room: d.room, groups: d.groups }, over); };
const at = (h, m) => new Date(2026, 11, 7, h, m); // 월요일
t('배봉: 저장 전에는 그대로(4~6학년), 저장하면 바로 1~3학년 점심, 다시 열어도 그대로', () => {
  const b = boot('baebong'); assert.equal(b.W.Bell.status(at(11, 35), '초등', '').kind, 'class');
  assert.equal(b.W.JMSchool.bellInfo().set, null);
  assert.equal(b.W.JMSchool.saveBell(draft()), true);
  assert.equal(b.W.Bell.status(at(11, 35), '초등', '').kind, 'lunch'); assert.equal(b.W.Bell.status(at(12, 15), '초등', '').label, '4교시');
  assert.equal(b.W.Bell.status(at(13, 45), '초등', '').kind, 'leave', '월요일 5교시 뒤 하교');
  assert.equal(b.W.Bell.table('초등', new Date(2026, 11, 24)).at(-2).label, '4교시', '방학식 4교시는 학교 값 그대로');
  assert.ok(b.ev.some((e) => e.type === 'jm-school-change' && e.detail.changed.includes('bell')));
  const b2 = boot('baebong', { [KEY]: b.m.get(KEY) }); assert.equal(b2.W.Bell.status(at(11, 35), '초등', '').kind, 'lunch');
  assert.equal(C.sig(b2.W.JMSchool.bellInfo().base), C.sig(b.W.JMSchool.bellInfo().base), '기본값 표시는 저장과 상관없이 같아요');
  b2.W.JMSchool.saveBell(null); assert.equal(b2.W.Bell.status(at(11, 35), '초등', '').kind, 'class'); assert.equal(b2.m.has(KEY), false);
});
t('허브가 시정표를 바꿔도 선생님이 저장한 값이 먼저, 기본값 표시는 바뀜', () => {
  const b = boot('baebong', { [KEY]: JSON.stringify(draft()) }), s0 = C.sig(b.W.JMSchool.bellInfo().base);
  b.W.JMSchool.applyRemote({ id: 'baebong', rev: 'r9', replace: true, bell: { tables: { high: [{ from: '09:10', to: '09:50', label: '1교시' }] } } });
  assert.equal(b.W.Bell.status(at(11, 35), '초등', '').kind, 'lunch'); assert.notEqual(C.sig(b.W.JMSchool.bellInfo().base), s0);
});
t('허브가 표만 보내도(tables 만) 종이 멈추지 않아요', () => {
  const b = boot('baebong'), T = JSON.parse(JSON.stringify(BB.bell.tables)); T.high[1].from = '09:05';
  b.W.JMSchool.applyRemote({ id: 'baebong', rev: 'r8', replace: true, bell: { tables: T } });
  assert.equal(b.W.Bell.status(at(9, 2), '초등', '').kind, 'break'); assert.equal(b.W.Bell.status(at(9, 6), '초등', '').label, '1교시');
  assert.equal(C.fromBase(b.W.JMSchool.bellInfo().base).groups.length, 2);
});
t('틀린 저장값은 버리고 학교 기본값', () => {
  const bad = [null, {}, draft({ room: 'zz' }), draft({ v: 2 })];
  const o = draft(); o.groups[1].grades = [3]; bad.push(o); const p = draft(); p.groups[0].rows[2].from = '09:10'; bad.push(p);
  bad.forEach((x) => assert.equal(SC.cleanBellSet(x), null));
  assert.equal(boot('baebong', { [KEY]: '{"v":1,"groups":' }).W.Bell.status(at(11, 35), '초등', '').kind, 'class');
});
t('정문: 저장값이 있어도 읽지도 쓰지도 않아요', () => {
  const a = boot(''), b = boot('', { 'jm-weather.bell.set': JSON.stringify(draft()) });
  assert.equal(JSON.stringify(a.W.WEATHER_CONFIG.bell), JSON.stringify(b.W.WEATHER_CONFIG.bell)); assert.equal(b.W.JMSchool.saveBell(draft()), false); assert.equal(b.W.JMSchool.bellInfo(), null);
});
console.log(n + '개 모두 맞아요');
