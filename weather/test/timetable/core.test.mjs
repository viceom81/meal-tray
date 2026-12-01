// node weather/test/timetable/core.test.mjs  — 가짜 나이스 + 가짜 시계로 핵심 모듈 점검
import fs from 'node:fs';
const store = {}; globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, key: (i) => Object.keys(store)[i], get length() { return Object.keys(store).length; } };
globalThis.CustomEvent = class { constructor(n, o) { this.type = n; this.detail = o && o.detail; } };
globalThis.dispatchEvent = () => true; globalThis.addEventListener = () => {};
const dir = new URL('.', import.meta.url);
const week = JSON.parse(fs.readFileSync(new URL('neis_week_20261130.json', dir)));
const ci = JSON.parse(fs.readFileSync(new URL('neis_classinfo_2026.json', dir)));
const { makeMockFetch } = await import('./mock-neis.js');
const TT = await import('../../js/timetable-core.js');
const clean = JSON.parse(fs.readFileSync('/home/claude/timetable_research/neis_samples/week_by_class_clean.json')).timetable;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const mf = makeMockFetch(week, ci); TT.setFetch(mf);
TT.setClock(() => new Date(2026, 11, 2, 10, 5));
// 1) 반 목록
const L = await TT.getClassList({ force: true });
ok(L.source === 'neis' && L['초등'][6].join() === '1,2' && L['전공과'][2].join() === '1,2', 'classlist ' + JSON.stringify(L));
// 2) 모든 반 한 주 → 정리본과 비교
let calls = 0, cmp = 0, diff = 0;
for (const key of Object.keys(clean)) {
  const m = /^(초등학교|중학교|고등학교) (\d)-(\d)$/.exec(key); const course = { 초등학교: '초등', 중학교: '중학', 고등학교: '고등' }[m[1]];
  const r = await TT.fetchWeekFromNeis({ course, grade: +m[2], classNo: +m[3] }, new Date(2026, 11, 2)); calls += r.calls;
  for (const d of Object.keys(clean[key])) { cmp++; const a = (r.days[d] || []).join('|'), b = clean[key][d].join('|'); if (a !== b) { diff++; console.log('DIFF', key, d, a, '≠', b); } }
}
console.log('classes', Object.keys(clean).length, 'days', cmp, 'diff', diff, 'calls', calls);
ok(diff === 0, 'week diff');
// 3) 하루 보기·상태
TT.saveClass({ course: '초등', grade: 6, classNo: 1, nickname: '' });
ok((store['jm-weather.notices.course'] || '초등') === '초등', 'shared course');
const day = await TT.getDay(null, new Date(2026, 11, 2));
console.log(day.rows.map((r) => r.label + ':' + r.subject + ' ' + r.start).join(' / '));
ok(day.rows.length === 7 && day.rows[3].kind === 'lunch', 'rows');
const mk = TT.markRows(day.rows, new Date(2026, 11, 2, 10, 5), day.date);
ok(mk[1].state === 'now' && mk[2].state === 'next' && mk[0].state === 'past', 'mark ' + mk.map((r) => r.state));
ok(TT.currentPeriod(day.rows, new Date(2026, 11, 2, 10, 35)) === null && TT.nextPeriod(day.rows, new Date(2026, 11, 2, 10, 35)).period === 3, 'break');
ok(TT.dayPhase(day.rows, new Date(2026, 11, 2, 11, 30)) === 'lunch', 'lunch');
console.log('neon', TT.neonLabelSync(new Date(2026, 11, 2, 10, 5), '초등'));
ok(TT.neonLabelSync(new Date(2026, 11, 2, 10, 5), '초등') === '초등 2교시 · 의사소통', 'neon');
console.log(TT.speechFor(day, new Date(2026, 11, 2, 10, 5)));
// 4) 장소 층
TT.setPlacesBase([{ subject: '체육', place: '체육관' }, { course: '초등', grade: 6, classNo: 1, weekday: '수', period: 6, place: '강당' }]);
const pe = Object.keys(clean['초등학교 6-1']).find((d) => clean['초등학교 6-1'][d].includes('체육'));
const cls = TT.getClass();
const pd = TT.parseYmd(pe), pp = clean['초등학교 6-1'][pe].indexOf('체육') + 1;
ok(TT.placeFor(cls, pd, pp, '체육').from === 'base', 'base');
TT.setSubjectPlace(cls, '체육', '운동놀이실'); ok(TT.placeFor(cls, pd, pp, '체육').place === '운동놀이실', 'subject');
TT.setSlotPlace(cls, pd.getDay(), pp, '운동장'); ok(TT.placeFor(cls, pd, pp, '체육').place === '운동장', 'slot');
TT.setDatePlace(cls, pd, pp, '-'); ok(TT.placeFor(cls, pd, pp, '체육').place === '' && TT.placeFor(cls, pd, pp, '체육').from === 'date', 'date none');
ok(TT.placeFor(cls, new Date(2026, 11, 2), 6, '실과').place === '강당', 'base slot');
// 5) 주말·다음 수업일
const sat = await TT.getDay(null, new Date(2026, 11, 5)); ok(sat.off === '주말', 'sat');
// 6) 전공과 직접 입력
TT.saveClass({ course: '전공과', grade: 1, classNo: 2 }); ok(store['jm-weather.notices.course'] === '전공', 'shared 전공');
await TT.saveManual(TT.getClass(), { 3: ['직업준비', '[기]외식서비스', '', '체육'] });
const j = await TT.getDay(null, new Date(2026, 11, 2)); console.log('전공과', j.rows.map((r) => r.label + ':' + r.subject).join(' / '));
ok(j.rows.filter((r) => r.kind === 'class').length === 3 && j.rows[1].subject === '외식서비스' && j.rows[0].source === 'manual', 'manual');
// 7) 과정이 바뀌면 반 다시
store['jm-weather.notices.course'] = '중학'; ok(TT.getClass() === null, 'mismatch');
store['jm-weather.notices.course'] = '전체'; ok(TT.getClass() !== null, 'all');
// 8) 나이스 실패 → 캐시
TT.saveClass({ course: '초등', grade: 6, classNo: 1 }); TT.setFetch(makeMockFetch(week, ci, { fail: true }));
const st = await TT.getWeek(null, new Date(2026, 11, 2), { force: true }); ok(st.source === 'stale', 'stale ' + st.source);
ok(TT.subjectIcon('[기]국어').slug === 'korean' && TT.subjectIcon('학급특색').slug === 'study', 'icons'); ok(TT.formatClassLabel('초등', 6, 1) === '초6-1' && TT.placeIcon('체육관').slug === 'motor_play_room' && TT.placeLabel('체육관') === '운동놀이실', 'labels');

// 9) 시간표 고치기 층
TT.setFetch(makeMockFetch(week, ci)); TT.setPlacesBase([]);
store['jm-weather.notices.course'] = '초등'; TT.saveClass({ course: '초등', grade: 6, classNo: 1 });
const K61 = '초등-6-1';
TT.setOverride({ classKey: K61, scope: 'weekly', weekday: 3, period: 2, subject: '체육', place: '체육관' });
TT.setOverride({ classKey: K61, scope: 'date', date: '20261202', period: 3, subject: '학급 산책', note: '날씨 좋으면' });
TT.setOverride({ classKey: K61, scope: 'date', date: '20261202', period: 6, remove: true });
TT.setOverride({ classKey: K61, scope: 'weekly', weekday: 3, period: 7, subject: '방과후' });
const ov = await TT.getTimetable(K61, { from: '20261202', to: '20261202' });
const r = ov.days[0].rows.filter((x) => x.kind === 'class');
console.log(r.map((x) => x.period + ':' + (x.subject || '(없음)') + '[' + x.source + (x.neisSubject && x.neisSubject !== x.subject ? ' 나이스:' + x.neisSubject : '') + ']').join(' '));
ok(r[1].subject === '체육' && r[1].source === 'weekly' && r[1].neisSubject === '의사소통' && r[1].place === '운동놀이실', 'weekly ovr');
ok(r[2].subject === '학급 산책' && r[2].source === 'date' && r[2].icon.slug === 'study', 'date ovr custom');
ok(r.find((x) => x.period === 6).removed && r.find((x) => x.period === 7).subject === '방과후', 'remove/add');
const dayB = await TT.getDay(null, new Date(2026, 11, 2));
ok(!dayB.rows.some((x) => x.period === 6) && dayB.rows.some((x) => x.period === 7), 'board view hides removed');
ok(TT.neonLabelSync(new Date(2026, 11, 2, 10, 5), '') === '2교시 · 체육', 'neon uses override');
const other = await TT.getTimetable(K61, { from: '20261209', to: '20261209' }); // 다음 주 수요일: 매주만
ok(TT.listOverrides(K61).length === 4, 'list');
const exp = TT.exportOverrides(K61);
TT.clearOverride({ classKey: K61, scope: 'weekly', weekday: 3, period: 2 });
const back = await TT.getDay(null, new Date(2026, 11, 2)); ok(back.rows[1].subject === '의사소통' && back.rows[1].source === 'neis', 'revert');
TT.clearAllOverrides(K61); ok(TT.listOverrides(K61).length === 0, 'clear all');
ok(TT.importOverrides(exp) === 1 && TT.listOverrides(K61).length === 4, 'import');
ok(TT.subjectChoices().length >= 35, 'choices ' + TT.subjectChoices().length);
console.log(fails ? fails + ' FAILED' : 'ALL OK');
process.exit(fails ? 1 : 0);
