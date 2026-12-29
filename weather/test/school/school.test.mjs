// 여러 학교(js/school.js · schools/<id>.js) 점검: node weather/test/school/school.test.mjs
//  ① 학교 고르기 우선순위 ② 저장 키 앞말 ③ features 판정 ④ 원격 덮어쓰기 병합 ⑤ 정문 설정 회귀 없음(patchConfig 전후 같음)
//  ⑥ 배봉초 설정 값 ⑦ .js·.json 프로필이 같음 ⑧ 앞말 보관함 ⑨ 브라우저 흉내(학교 정하기·기억·저장 바꿔 끼우기)
//  ⑩ 서비스 스위치(Core.service·JMSchool.service·카탈로그와 내장 표 일치) ⑪ 원칙 3: 모르는 ?school= 는 안내 화면만(resolveId·브라우저 흉내)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const J = (x) => (x && typeof x === "object" ? JSON.parse(JSON.stringify(x)) : x); // vm 창의 배열·객체도 같은 모양이면 같게
const eq = (a, b, m) => { assert.deepEqual(J(a), J(b), m); n++; };

const Core = require('../../js/school.js');
const KNOWN = { jeongmun: 1, baebong: 1 };
const loadProfile = (id) => { const ctx = { window: {} }; vm.runInNewContext(readFileSync(ROOT + 'schools/' + id + '.js', 'utf8'), ctx); return ctx.window.JM_SCHOOLS[id]; };
const JM = loadProfile('jeongmun'), BB = loadProfile('baebong');

// ① 학교 고르기: 주소 > 부모 창 > 이 탭에서 이어 온 값 > 기본 (기기에 기억한 값은 더 이상 안 봐요)
eq(Core.resolveId({ query: '?school=baebong', stored: 'jeongmun', known: KNOWN }), { id: 'baebong', from: 'query' }, '주소가 먼저');
eq(Core.resolveId({ query: '?school=BAEBONG', known: KNOWN }).id, 'baebong', '주소 대소문자');
eq(Core.resolveId({ query: '?school=nowhere', tabId: 'baebong', known: KNOWN }), { id: null, from: 'invalid' }, '모르는 학교 주소는 이어짐으로 열지 않고 안내(원칙 3)');
eq(Core.resolveId({ query: '', parentId: 'baebong', stored: 'jeongmun', known: KNOWN }), { id: 'baebong', from: 'parent' }, '상황판 안의 창은 부모 학교');
eq(Core.resolveId({ query: '?school=jeongmun', parentId: 'baebong', known: KNOWN }).id, 'jeongmun', '주소가 부모보다 먼저');
eq(Core.resolveId({ query: '', tabId: 'baebong', known: KNOWN }).from, 'tab', '이 탭 이어짐');
eq(Core.resolveId({ query: '', stored: 'baebong', known: KNOWN }), { id: 'jeongmun', from: 'default' }, '기기에 기억한 값(stored)은 무시 → 정문');
eq(Core.resolveId({ query: '', stored: 'baebong', parentId: '', tabId: '', known: KNOWN }).id, 'jeongmun', '주소 없음 + 저장값 있어도 정문');
eq(Core.resolveId({ query: '?x=1', stored: 'baebong', known: KNOWN }).id, 'jeongmun', '다른 인자만 있는 주소도 정문');
eq(Core.resolveId({ query: '?school=jeongmun', tabId: 'baebong', known: KNOWN }), { id: 'jeongmun', from: 'query' }, '주소(정문)가 탭 이어짐보다 먼저');
eq(Core.resolveId({ query: '', parentId: 'zzz', tabId: 'baebong', known: KNOWN }).from, 'tab', '모르는 부모 학교는 무시');
// 이동해 온 곳(같은 출처) 판정 · 옛 기억 칸 지우기 · 학교 값 이어 붙이기
ok(Core.refSameOrigin('https://viceom81.github.io/meal-tray/weather/?school=baebong', 'https://viceom81.github.io'), 'referrer 같은 출처');
ok(!Core.refSameOrigin('', 'https://viceom81.github.io') && !Core.refSameOrigin('https://example.com/a', 'https://viceom81.github.io') && !Core.refSameOrigin('https://viceom81.github.io.evil.com/', 'https://viceom81.github.io'), 'referrer 없음·다른 출처는 아님');
{ const st = { m: { 'jm.school': 'baebong', k: 'v' }, getItem(k) { return k in this.m ? this.m[k] : null; }, removeItem(k) { delete this.m[k]; } };
  ok(Core.migrateLegacy(st) === true && st.getItem('jm.school') === null && st.getItem('k') === 'v', '마이그레이션: 옛 기억 칸만 지움'); ok(Core.migrateLegacy(st) === false, '두 번째는 할 일 없음'); }
const HREF0 = 'https://viceom81.github.io/meal-tray/weather/?school=baebong', SB = '/meal-tray/';
eq(Core.withSchool('../timetable/?from=board', 'baebong', HREF0, SB), 'https://viceom81.github.io/meal-tray/timetable/?from=board&school=baebong', '배봉: 학교 이어 붙임');
eq(Core.withSchool('../timetable/?from=board', 'jeongmun', HREF0, SB), '../timetable/?from=board', '정문: 그대로');
eq(Core.withSchool('https://example.com/x', 'baebong', HREF0, SB), 'https://example.com/x', '다른 사이트 그대로');
eq(Core.withSchool('https://viceom81.github.io/jm-gallery/index.json', 'baebong', HREF0, SB), 'https://viceom81.github.io/jm-gallery/index.json', '같은 출처라도 우리 사이트 밖은 그대로');
eq(Core.withSchool('../timetable/?school=jeongmun', 'baebong', HREF0, SB), '../timetable/?school=jeongmun', '이미 school 이 있으면 그대로');
eq(Core.withSchool('#top', 'baebong', HREF0, SB), '#top', '쪽 안 이동 그대로'); eq(Core.withSchool('mailto:a@b.c', 'baebong', HREF0, SB), 'mailto:a@b.c', 'mailto 그대로');
eq(Core.switchUrl('https://x/weather/?school=baebong&a=1', 'jeongmun'), 'https://x/weather/?school=jeongmun&a=1', '학교 바꾸기 주소');
eq(Core.resolveId({ query: '', stored: 'zzz', known: KNOWN }), { id: 'jeongmun', from: 'default' }, '기본 정문');
eq(Core.resolveId({}), { id: 'jeongmun', from: 'default' }, '아무것도 없으면 정문');

// ② 저장 키 앞말
eq(Core.storageKey(JM, 'jm-weather.tt.class'), 'jm-weather.tt.class', '정문은 그대로');
eq(Core.storageKey(BB, 'jm-weather.tt.class'), 'jm.sch.baebong:jm-weather.tt.class', '배봉 앞말');
eq(Core.storageKey(BB, 'jm.school'), 'jm.school', '공용 칸은 앞말 없음');
eq(BB.storagePrefix, 'jm.sch.baebong:', '배봉 프로필 앞말');
eq(JM.storagePrefix, '', '정문 프로필 앞말 없음');

// ③ features 판정
const fJ = Core.mergeFeatures(JM.features, null, null), fB = Core.mergeFeatures(BB.features, null, null);
for (const k of Object.keys(JM.features)) ok(Core.has(JM, fJ, k) === true, '정문 기능 모두 켬: ' + k);
for (const k of ['weather', 'dust', 'meal', 'tray', 'calendar', 'timetable', 'dayopen', 'daily', 'gallery', 'galleryUpload', 'msgbox', 'hangul', 'worksheets', 'remote']) ok(Core.has(BB, fB, k), '배봉 켬: ' + k);
for (const k of ['jmNews', 'eventBroadcast', 'stats', 'visitors', 'suggest', 'trayPhotoGen', 'mascot', 'busPhrase', 'devnote']) ok(!Core.has(BB, fB, k), '배봉 끔: ' + k);
ok(Core.has(BB, {}, 'newThing'), '모르는 기능은 켬');
ok(!Core.has(BB, {}, 'mascot'), '정문 전용(정이·무니)은 중립 학교에서 없으면 끔');
ok(Core.has(JM, {}, 'mascot'), '정문은 없어도 켬');
eq(Core.parseFeat('?feat=remote:on,stats:off,bad,x:maybe'), { remote: true, stats: false }, '주소 시험값');
eq(Core.mergeFeatures({ a: true, b: true }, { b: false, c: true, d: 'yes' }, { c: false }), { a: true, b: false, c: false }, '프로필 < 원격 < 주소, true/false 만');

// ④ 원격 덮어쓰기 병합
let r = Core.remoteMerge(null, { id: 'baebong', features: { remote: true, stats: 1 }, rev: 3 }, 'baebong');
eq(r.next.features, { remote: true }, '원격: 불 값만'); eq(r.changed, ['remote'], '원격: 바뀐 이름'); eq(r.next.rev, 3, '원격 rev');
eq(Core.remoteMerge(r.next, { features: { remote: false }, rev: 3 }, 'baebong').skip, 'same-rev', '같은 rev 는 건너뜀');
eq(Core.remoteMerge(r.next, { id: 'jeongmun', features: { stats: true }, rev: 9 }, 'baebong').skip, 'other-school', '다른 학교 것은 무시');
let r2 = Core.remoteMerge(r.next, { features: { visitors: true }, rev: 4 }, 'baebong');
eq(r2.next.features, { remote: true, visitors: true }, '원격: 이어 붙이기');
let r3 = Core.remoteMerge(r2.next, { features: { visitors: true }, rev: 5, replace: true }, 'baebong');
eq(r3.next.features, { visitors: true }, 'replace: 통째로'); ok(r3.changed.includes('remote'), 'replace: 빠진 이름도 바뀜');
let r4 = Core.remoteMerge(r3.next, { features: null }, 'baebong');
eq(r4.next.features, {}, '원격 지우기'); eq(Core.remoteMerge({ features: {} }, { features: null }, 'baebong').skip, 'same', '지울 것 없음');
eq(Core.remoteMerge(null, 'x', 'baebong').skip, 'bad', '틀린 모양');

// ⑤ 정문 회귀 없음: config.js 를 읽은 그대로 vs 정문 프로필을 덮어쓴 뒤 — 완전히 같아야 해요
function freshConfig() { const ctx = { window: {} }; vm.runInNewContext(readFileSync(ROOT + 'js/config.js', 'utf8'), ctx); return ctx.window.WEATHER_CONFIG; }
const before = JSON.parse(JSON.stringify(freshConfig()));
const afterJ = Core.patchConfig(freshConfig(), JM, (k) => Core.has(JM, fJ, k));
eq(JSON.parse(JSON.stringify(afterJ)), before, '정문 프로필을 덮어써도 config 가 그대로');

// ⑥ 배봉초 설정
const B = Core.patchConfig(freshConfig(), BB, (k) => Core.has(BB, fB, k));
eq(B.school, '서울배봉초등학교', '학교명'); eq([B.news.atpt, B.news.school, B.news.course], ['B10', '7021095', ''], '학사일정 코드');
eq([B.kma.lat, B.kma.lon, B.kma.nx, B.kma.ny], [37.58, 127.0669, null, null], '좌표·격자 자동'); eq(B.air.stationName, '동대문구', '측정소');
eq([B.visitApiUrl, B.statApiUrl], ['', ''], '방문자·통계 끔'); eq(B.notices.staticItems, [], '정문 행사 문구 없음');
ok(!B.eventBroadcast.enabled && !B.eventBroadcast.events.length && !B.todayBoard.enabled, '행사 방송·특별 안내판 끔');
ok(B.suggestBox.msgApiUrl === JM.servers.msgApiUrl && B.suggestBox.school === 'baebong' && !B.suggestBox.url, '메시지함은 같은 서버 + school, 패들렛 없음');
ok(B.control.enabled && B.control.apiUrl === '', '원격 제어 켬(허브 연동, 서버 = 메시지함 웹 앱)'); eq(B.gallery.backend, JM.servers.msgApiUrl, '에이랩 올리기 = 메시지함 서버(학교 이름표를 붙여서)'); ok(!!B.gallery.base, '에이랩 보기');
eq(B.pollPlan.offDays, [['2026-12-25', '2027-02-01'], ['2027-02-13', '2027-02-28']], '방학');
eq(Object.keys(B.bell.tables), ['low', 'high'], '시정표: 1~3학년·4~6학년'); ok(!JSON.stringify(B.bell).includes('버스'), '버스 문구 없음');
eq(B.bell.tables.high.find((x) => x.label === '1교시').from, '09:00', '1교시 9:00'); eq(B.bell.tables.high.find((x) => x.kind === 'lunch').from, '12:10', '고학년 점심 12:10');
eq(B.bell.tables.low.find((x) => x.kind === 'lunch').from, '11:20', '저학년 점심 11:20'); eq(B.bell.tables.low.find((x) => x.kind === 'arrive').from, '08:50', '등교 8:50');
eq(B.bell.courseTable['초등'], 'high', '기본 고학년');

// ⑥-2 요일별 마지막 교시(bell.js): 배봉은 그날 마지막 교시 + 하교 10분, 정문은 그대로
function bellWith(cfg) { const ctx = { window: { WEATHER_CONFIG: cfg } }; vm.runInNewContext(readFileSync(ROOT + 'js/bell.js', 'utf8'), ctx); return ctx.window.Bell; }
const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const BB_BELL = bellWith(B);
let T = BB_BELL.table('초저', new Date(2026, 11, 7)); // 월요일
eq(T[T.length - 1].kind, 'leave', '하교 칸'); eq(hm(T[T.length - 1].from), '13:40', '저학년 월요일 5교시 뒤 하교 13:40');
T = BB_BELL.table('초등', new Date(2026, 11, 9)); eq(hm(T[T.length - 1].from), '13:40', '수요일 전 학년 5교시');
T = BB_BELL.table('초등', new Date(2026, 11, 8)); eq(hm(T[T.length - 1].from), '14:30', '고학년 화요일 6교시');
T = BB_BELL.table('초등', new Date(2026, 11, 24)); eq(T.map((r) => r.label).slice(-3), ['4교시', '점심시간', '하교'], '방학식: 4교시 + 급식 + 하교'); eq(hm(T[T.length - 1].from), '13:00', '방학식 하교 13:00');
eq(BB_BELL.status(new Date(2026, 11, 7, 13, 45), '초저', '').kind, 'leave', '월요일 저학년 13:45 = 하교');
eq(BB_BELL.status(new Date(2026, 11, 7, 11, 25), '초등', '').kind, 'break', '고학년 11:25 = 쉬는 시간');
eq(BB_BELL.status(new Date(2026, 11, 7, 11, 25), '초저', '').kind, 'lunch', '저학년 11:25 = 점심');
const JM_BELL = bellWith(freshConfig());
eq(JM_BELL.table('초등', new Date(2026, 11, 7)).length, before.bell.tables.elem.length, '정문 시정표는 요일 상관없이 그대로');
ok(B.mascotOutfit.enabled === false, '정이·무니 옷차림 끔'); eq(B.ledItems, ['{today}이에요'], '정문 예시 전광판 문구 없음');
ok(B.feedback.openchatUrl.startsWith('https://open.kakao.com/'), '의견: 오픈채팅');

// ⑦ .js 와 .json 이 같음 + 목록
for (const id of ['jeongmun', 'baebong']) eq(JSON.parse(readFileSync(ROOT + 'schools/' + id + '.json', 'utf8')), loadProfile(id), id + ' .js = .json');
const idx = JSON.parse(readFileSync(ROOT + 'schools/index.json', 'utf8'));
eq(idx.schools.map((s) => s.id), ['jeongmun', 'baebong'], '학교 목록'); eq(idx.default, 'jeongmun', '기본 학교');
ok(!/\b7189\b/.test(readFileSync(ROOT + 'schools/baebong.js', 'utf8')), '배봉 프로필에 관리 번호 없음');

// ⑧ 앞말 보관함
function fakeStorage(init) { const m = new Map(Object.entries(init || {})); return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m }; }
const real = fakeStorage({ 'jm-weather.tt.class': '정문반', 'jm.school': 'baebong' });
const P = Core.makePrefixedStorage(real, 'jm.sch.baebong:');
eq(P.getItem('jm-weather.tt.class'), null, '정문 값은 안 보임');
P.setItem('jm-weather.tt.class', '배봉반'); eq(real.getItem('jm.sch.baebong:jm-weather.tt.class'), '배봉반', '앞말로 저장'); eq(real.getItem('jm-weather.tt.class'), '정문반', '정문 값 그대로');
eq(P.getItem('jm.school'), 'baebong', '공용 칸은 같이');
eq(P.length, 1, '길이 = 우리 학교 칸만'); eq(P.key(0), 'jm-weather.tt.class', 'key() 는 앞말 뗀 이름');
eq(P['jm-weather.tt.class'], '배봉반', '속성으로 읽기'); eq(Object.keys(P), ['jm-weather.tt.class'], 'Object.keys');
P.clear(); eq(real.getItem('jm-weather.tt.class'), '정문반', 'clear 는 우리 학교 칸만'); eq(real.getItem('jm.sch.baebong:jm-weather.tt.class'), null, 'clear 됨');

// ⑨ 브라우저 흉내: school.js 를 창 안에서
function boot(search, init, parent, opt) {
  opt = opt || {}; const ls = fakeStorage(init), ss = fakeStorage(opt.ss);
  const listeners = [];
  const docEl = { attrs: {}, classList: { s: new Set(), add(c) { this.s.add(c); }, contains(c) { return this.s.has(c); } }, setAttribute(k, v) { this.attrs[k] = v; } };
  const W = { location: { search, href: 'https://x/weather/' + search, origin: 'https://x', pathname: '/weather/' }, localStorage: ls, sessionStorage: ss, JM_SCHOOLS: { jeongmun: JM, baebong: opt.bb || BB }, console: opt.console,
    document: { documentElement: docEl, readyState: 'complete', referrer: opt.referrer || '', addEventListener() {}, getElementById: () => null, title: '정문학교 상황판 · 서울정문학교', querySelector: () => null, querySelectorAll: () => [], createElement: () => ({}), head: { appendChild() {} } },
    addEventListener: (t, f) => listeners.push([t, f]), dispatchEvent: () => true, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } } };
  W.window = W; W.parent = parent || W;
  W.Proxy = Proxy; W.URL = URL; W.URLSearchParams = URLSearchParams; W.JSON = JSON; W.Object = Object;
  vm.runInNewContext(readFileSync(ROOT + 'js/school.js', 'utf8'), W);
  return { W, ls, ss, docEl };
}
let b = boot('', {});
eq(b.W.JMSchool.id, 'jeongmun', '창: 기본 정문'); ok(b.W.localStorage === b.ls, '정문은 저장소 그대로'); eq(b.W.document.title, '정문학교 상황판 · 서울정문학교', '정문 제목 그대로');
b = boot('?school=baebong', { 'jm-weather.tt.class': 'A' });
eq(b.W.JMSchool.id, 'baebong', '창: 주소로 배봉'); eq(b.ls.getItem('jm.school'), null, '기기(localStorage)에 기억하지 않음'); eq(b.ss.getItem('jm.school.tab'), 'baebong', '이 탭(sessionStorage)에만 이어 둠');
ok(b.W.localStorage !== b.ls, '배봉은 저장소를 바꿔 끼움'); eq(b.W.localStorage.getItem('jm-weather.tt.class'), null, '정문 반 설정 안 보임');
b.W.localStorage.setItem('jm-weather.dayopen', 'x'); eq(b.ls.getItem('jm.sch.baebong:jm-weather.dayopen'), 'x', '하루 열기 학교별');
eq(b.W.document.title, '배봉초 상황판 · 서울배봉초등학교', '배봉 창 제목'); ok(b.docEl.classList.contains('jm-no-mascot') && b.docEl.classList.contains('jm-off-stats'), '정이·무니 숨김·끈 기능 표시');
ok(b.W.JMSchool.has('msgbox') && !b.W.JMSchool.has('stats'), '창: has()'); eq(b.W.JMSchool.get('kma.nx', 'auto'), null, 'get 점 경로'); eq(b.W.JMSchool.get('no.such', 7), 7, 'get 기본값');
eq(b.W.JMSchool.storageKey('jm-weather.msg.tok'), 'jm.sch.baebong:jm-weather.msg.tok', '메시지함 사용자 키 앞말');
let res = b.W.JMSchool.applyRemote({ id: 'baebong', features: { stats: true }, rev: 'r1' });
eq(res.changed, ['stats'], '창: 원격 적용'); ok(b.W.JMSchool.has('stats'), '창: 원격으로 켬'); ok(!!b.ls.getItem('jm.sch.baebong:jm.school.remote'), '원격 값 학교 칸에 보관');
const b2 = boot('', { 'jm.sch.baebong:jm.school.remote': JSON.stringify({ rev: 'r1', features: { stats: true } }) }, null, { ss: { 'jm.school.tab': 'baebong' }, referrer: 'https://x/weather/?school=baebong' });
ok(b2.W.JMSchool.id === 'baebong' && b2.W.JMSchool.from === 'tab' && b2.W.JMSchool.has('stats'), '같은 탭 이동(referrer 같은 출처)이면 배봉 유지 + 보관한 원격 값');
// 정문 보호: 옛 기억값·탭 값이 있어도 주소 없는 새 접속(referrer 없음/다른 출처)은 정문, 옛 기억 칸은 지워짐
const b2a = boot('', { 'jm.school': 'baebong', 'jm.sch.baebong:jm-weather.tt.class': 'B' });
ok(b2a.W.JMSchool.id === 'jeongmun' && b2a.W.JMSchool.isDefault && b2a.ls.getItem('jm.school') === null, '옛 jm.school=baebong 이 있어도 주소 없으면 정문 + 값 지움');
ok(b2a.W.localStorage === b2a.ls && b2a.W.localStorage.getItem('jm-weather.tt.class') === null && b2a.ls.getItem('jm.sch.baebong:jm-weather.tt.class') === 'B', '정문 보관함에 배봉 값 안 보임·배봉 값은 그대로 남음');
const b2b = boot('', {}, null, { ss: { 'jm.school.tab': 'baebong' } });
ok(b2b.W.JMSchool.id === 'jeongmun' && b2b.ss.getItem('jm.school.tab') === null, '탭 값이 있어도 referrer 없음(주소 직접 입력·북마크·앱 시작) → 정문, 탭 값도 지움');
const b2c = boot('', {}, null, { ss: { 'jm.school.tab': 'baebong' }, referrer: 'https://evil.example/' });
ok(b2c.W.JMSchool.id === 'jeongmun', '다른 사이트에서 온 접속 → 정문');
const b2d = boot('?school=jeongmun', {}, null, { ss: { 'jm.school.tab': 'baebong' }, referrer: 'https://x/weather/?school=baebong' });
ok(b2d.W.JMSchool.id === 'jeongmun' && b2d.ss.getItem('jm.school.tab') === null, '정문으로 돌아가기(?school=jeongmun) → 정문 + 탭 이어짐 해제');
ok(b2.W.JMSchool.url('../tray/') === 'https://x/tray/?school=baebong' || b2.W.JMSchool.url('../tray/').indexOf('school=baebong') > 0, 'JMSchool.url 이 학교를 이어 붙임'); ok(b2a.W.JMSchool.url('../tray/') === '../tray/', '정문 JMSchool.url 은 그대로');
const b3 = boot('?school=baebong&feat=stats:off', { 'jm.sch.baebong:jm.school.remote': JSON.stringify({ rev: 'r1', features: { stats: true } }) });
ok(!b3.W.JMSchool.has('stats'), '주소 시험값이 원격보다 먼저');
// 허브 학교 설정: 시정표·방학·한 줄 공지(docs/hub.md 4장, replace:true)
const HB = { tables: { high: [{ from: '09:10', to: '09:50', label: '1교시' }] }, courseTable: { '초등': 'high' } };
res = b.W.JMSchool.applyRemote({ id: 'baebong', rev: 'r2', replace: true, features: null, bell: HB, offDays: [['2027-01-01', '2027-01-02']], notice: { text: '내일은 단축 수업이에요', until: '2026-12-08' } });
ok(res.changed.includes('bell') && res.changed.includes('offDays') && res.changed.includes('notice'), '허브: 시정표·방학·공지 바뀜');
eq(b.W.JMSchool.profile.bell.tables.high[0].from, '09:10', '허브 시정표가 프로필에'); eq(b.W.JMSchool.profile.offDays, [['2027-01-01', '2027-01-02']], '허브 방학');
eq(b.W.JMSchool.noticeText(new Date(2026, 11, 8, 15)), '내일은 단축 수업이에요', '공지: 기한 날까지'); eq(b.W.JMSchool.noticeText(new Date(2026, 11, 9, 8)), '', '공지: 기한 지나면 없음');
res = b.W.JMSchool.applyRemote({ id: 'baebong', rev: 'r3', replace: true, features: null, bell: null, offDays: null, notice: null });
eq(b.W.JMSchool.profile.bell.tables.high[0].label, '등교', '허브 시정표 지우면 프로필 값'); eq(b.W.JMSchool.noticeText(), '', '공지 지움');
eq(Core.cleanExtra('bell', { tables: { a: [{ from: '9시', to: '10:00', label: 'x' }] } }), null, '틀린 시정표는 버림');
eq(Core.cleanExtra('offDays', [['2027-1-1', '2027-01-02']]), null, '틀린 방학은 버림');
const b4 = boot('?school=jeongmun', { 'jm.school': 'baebong' });
ok(b4.W.JMSchool.id === 'jeongmun' && b4.ls.getItem('jm.school') === null, '?school=jeongmun 이면 정문, 옛 기억 칸 지움');
const b5 = boot('', {}, b.W);
eq(b5.W.JMSchool.id, 'baebong', '상황판 안의 창(급식판 등)은 부모 학교');

// ⑩ 서비스 스위치: 모르는 서비스·프로필에 없는 서비스는 꺼짐, 새 서비스는 기본 꺼짐
const CAT = JSON.parse(readFileSync(new URL('../../../services/catalog.json', import.meta.url), 'utf8'));
eq(CAT.schema, 1, '카탈로그 schema 1');
eq(Object.fromEntries(CAT.services.map((x) => [x.id, { scope: x.scope, status: x.status, ...(x.owner ? { owner: x.owner } : {}) }])), J(Core.SERVICES), '카탈로그와 school.js 내장 서비스 표가 같음');
const svcOff = (r, why) => ok(r.on === false && r.ver === '' && r.why === why, '꺼짐(' + why + ') ' + JSON.stringify(r));
svcOff(Core.service(null, 'traffic-light'), 'unset'); svcOff(Core.service({}, 'meal-photos'), 'unset'); svcOff(Core.service(BB, 'meal-photos'), 'unset');
svcOff(Core.service({ services: { nope: { on: true, ver: '1.0' } } }, 'nope'), 'unknown'); svcOff(Core.service({ services: { '__proto__': { on: true } } }, '__proto__'), 'unknown');
svcOff(Core.service({ services: {} }, 'constructor'), 'unknown'); svcOff(Core.service({ services: { 'meal-photos': { on: 'true' } } }, 'meal-photos'), 'unset'); svcOff(Core.service({ services: { 'meal-photos': 1 } }, 'meal-photos'), 'unset');
svcOff(Core.service({ services: { 'meal-photos': { ver: '1.0' } } }, 'meal-photos'), 'unset'); svcOff(Core.service({ services: { 'meal-photos': { on: false, ver: '1.0' } } }, 'meal-photos'), 'unset');
svcOff(Core.service({ services: { 'traffic-light': { on: true, ver: '1.0' } } }, 'traffic-light'), 'planned'); svcOff(Core.service(BB, 'traffic-light'), 'unset'); svcOff(Core.service(BB, 42), 'unknown');
eq(Core.service({ services: { 'meal-photos': { on: true, ver: '1.0' } } }, 'meal-photos'), { on: true, ver: '1.0', why: '' }, '프로필이 on:true 면 켜짐(active)');
{ const T = { 'only-a': { scope: 'school-only', owner: 'aaa', status: 'active' }, 'bad-only': { scope: 'school-only', status: 'active' } };
  const A = { id: 'aaa', services: { 'only-a': { on: true, ver: '1.0' }, 'bad-only': { on: true } } }, Bn = { id: 'bbb', services: { 'only-a': { on: true, ver: '1.0' }, 'bad-only': { on: true } } };
  ok(Core.service(A, 'only-a', T).on === true, 'school-only: owner 학교는 켜짐'); svcOff(Core.service(Bn, 'only-a', T), 'not-owner'); svcOff(Core.service(A, 'bad-only', T), 'not-owner'); }
eq(JM.services, {}, '정문 프로필: 서비스 선언 없음(현재 동작 그대로)'); eq(Object.values(BB.services).filter((x) => x.on).length, 0, '배봉 프로필: 켜진 서비스 없음');
for (const k of Object.keys(JM.features)) ok(!(k in (JM.services || {})), '정문: 지금 켜진 기능을 서비스로 선언하지 않음 ' + k);

// ⑪ 원칙 3(닫힌 실패): 모르는 ?school= 는 정문으로 열지 않아요. 지정이 없을 때·정상 id·부모·탭은 그대로
for (const q of ['?school=nowhere', '?school=baebon', '?school=jeongmun2', '?school=constructor', '?school=__proto__', '?school=toString', '?school=%EC%A0%95%EB%AC%B8'])
  eq(Core.resolveId({ query: q, parentId: 'baebong', tabId: 'baebong', known: KNOWN }), { id: null, from: 'invalid' }, '모르는 학교 → 안내: ' + q);
eq(Core.resolveId({ query: '?school=nowhere', known: KNOWN }).id, null, '모르는 학교는 id 없음(정문 아님)');
eq(Core.resolveId({ query: '?a=1&school=zzz', known: KNOWN }).from, 'invalid', '다른 인자와 같이 있어도 안내');
eq(Core.resolveId({ query: '?school=', known: KNOWN }), { id: 'jeongmun', from: 'default' }, '값이 빈 ?school= 는 지정 없음과 같음');
eq(Core.resolveId({ query: '?school=%20', known: KNOWN }), { id: 'jeongmun', from: 'default' }, '공백뿐인 값도 지정 없음');
eq(Core.resolveId({ query: '?school=%20BaeBong%20', known: KNOWN }), { id: 'baebong', from: 'query' }, '공백·대소문자는 전과 같이 인정');
eq(Core.resolveId({ query: '?school=jeongmun', known: KNOWN }), { id: 'jeongmun', from: 'query' }, '정상 정문 id');
eq(Core.resolveId({ query: '', known: KNOWN }), { id: 'jeongmun', from: 'default' }, '지정 없음 → 정문(그대로)');
eq(Core.resolveId({ query: '?x=1', parentId: 'baebong', known: KNOWN }), { id: 'baebong', from: 'parent' }, '부모 창 경로 그대로'); eq(Core.resolveId({ query: '', tabId: 'baebong', known: KNOWN }), { id: 'baebong', from: 'tab' }, '탭 경로 그대로');
{ // 브라우저 흉내: 안내 화면만, 정문 정보·저장소 접근·학교 이어붙임 없음
  const kids = []; let stopped = 0, written = [];
  const el = (t) => ({ tag: t, kids: [], attrs: {}, appendChild(c) { this.kids.push(c); return c; }, setAttribute(k, v) { this.attrs[k] = v; } });
  const ls = fakeStorage({ a: '1' }), ss = fakeStorage({ 'jm.school.tab': 'baebong' });
  const W = { location: { search: '?school=nowhere', href: 'https://x/weather/?school=nowhere', origin: 'https://x', pathname: '/weather/' }, localStorage: ls, sessionStorage: ss, JM_SCHOOLS: { jeongmun: JM, baebong: BB }, stop() { stopped++; },
    document: { documentElement: { appendChild(c) { kids.push(c); return c; }, setAttribute() { throw new Error('data-school 를 달면 안 돼요'); }, classList: { add() { throw new Error('클래스를 달면 안 돼요'); } } }, readyState: 'loading', referrer: 'https://x/weather/?school=baebong', title: '정문학교 상황판 · 서울정문학교',
      addEventListener() { throw new Error('이벤트를 걸면 안 돼요'); }, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, createTextNode: (t) => ({ text: t }), write(h) { written.push(h); }, head: { appendChild() { throw new Error('head 에 넣으면 안 돼요'); } } },
    addEventListener() { throw new Error('이벤트를 걸면 안 돼요'); }, dispatchEvent: () => true };
  W.window = W; W.parent = W; W.Proxy = Proxy; W.URL = URL; W.URLSearchParams = URLSearchParams; W.JSON = JSON; W.Object = Object;
  vm.runInNewContext(readFileSync(ROOT + 'js/school.js', 'utf8'), W);
  const text = (n) => (n.text != null ? n.text : n.tag === 'br' ? '\n' : (n.textContent || '') + n.kids.map(text).join(''));
  const box = kids.find((k) => k.tag === 'div'), all = kids.map(text).join('|');
  ok(W.JMSchool.invalid === true && W.JMSchool.id === '' && !W.JMSchool.isDefault && !W.JMSchool.has('weather') && W.JMSchool.service('meal-photos').on === false, '잘못된 학교: 비어 있는 JMSchool(아무 기능도 안 켜짐)');
  eq(written, ['<plaintext>'], '나머지 HTML 을 글자로 삼켜 스크립트가 안 돌게 함(파서가 읽는 중일 때)'); eq(stopped, 0, 'window.stop 은 안 씀(화면이 안 그려짐)'); eq(W.document.title, '학교를 찾을 수 없어요', '제목도 안내(정문 제목 아님)');
  ok(box && text(box) === '이 주소의 학교를 찾을 수 없어요.\n주소를 확인해 주세요.', '안내 문구: ' + (box && JSON.stringify(text(box))));
  ok(!/정문|정이|무니|배봉|서울|jeongmun|baebong|nowhere/.test(all), '안내 화면에 학교 이름·캐릭터·입력값 없음: ' + JSON.stringify(all));
  eq(ls.getItem('a'), '1', '기기 저장소 그대로'); eq([...ls._m.keys()].filter((k) => !/^jm\.fail\./.test(k)), ['a'], 'localStorage 에 새로 쓴 것 없음(고장 신고 보관 jm.fail.* 만 예외 — 2026-12-08 failclosed)'); eq(ss.getItem('jm.school.tab'), 'baebong', '탭 이어짐 값도 건드리지 않음(지우지도 쓰지도 않음)');
  ok(W.localStorage !== ls && W.localStorage.getItem('a') === null, '이후 스크립트가 실행돼도 진짜 저장소를 못 봄(메모리 보관함)'); W.localStorage.setItem('z', '1'); ok(ls.getItem('z') === null, '메모리 보관함 쓰기가 기기에 안 감');
}
// 브라우저 흉내: 정상 학교·지정 없음은 그대로(위 ⑨ 와 같은 하네스) + 서비스
b = boot('', {}); eq(b.W.JMSchool.id, 'jeongmun', '지정 없음 → 정문'); ok(!b.W.JMSchool.invalid, '정상 화면은 invalid 표시 없음');
eq(b.W.JMSchool.service('meal-photos'), { on: false, ver: '' }, '정문: 서비스 기본 꺼짐'); eq(b.W.JMSchool.service('nope'), { on: false, ver: '' }, '모르는 서비스 꺼짐'); eq(b.W.JMSchool.service('traffic-light'), { on: false, ver: '' }, '정문 planned 꺼짐');
b = boot('?school=baebong', {}); eq(b.W.JMSchool.service('traffic-light'), { on: false, ver: '' }, '배봉: planned 는 꺼짐'); eq(b.W.JMSchool.service('meal-photos').on, false, '배봉: 프로필에 없으면 꺼짐');
{ const warns = []; const bbx = J(BB); bbx.services = { 'meal-photos': { on: true, ver: '1.0' }, 'only-jm': { on: true, ver: '1.0' } };
  const bx = boot('?school=baebong', {}, null, { bb: bbx, console: { warn: (m) => warns.push(String(m)) } });
  bx.W.JMSchoolCore.SERVICES['only-jm'] = { scope: 'school-only', owner: 'jeongmun', status: 'active' };
  eq(bx.W.JMSchool.service('meal-photos'), { on: true, ver: '1.0' }, '프로필이 켠 selected 서비스는 켜짐');
  eq(bx.W.JMSchool.service('only-jm'), { on: false, ver: '' }, 'school-only 는 owner 가 아닌 학교에서 on:true 여도 꺼짐'); bx.W.JMSchool.service('only-jm'); bx.W.JMSchool.service('only-jm');
  eq(warns.length, 1, '콘솔 경고는 1번만'); ok(warns[0].includes('only-jm') && !/배봉|서울|baebong|정문|jeongmun/.test(warns[0]), '경고에는 서비스 id 만(학교 이름·값 없음): ' + warns[0]); }


// ⑫ 닫힌 실패·고장 신고(2026-12-08 failclosed): 다른 학교는 값이 없으면 정문 값으로 돌아가지 않고 칸을 비워요 · 신고 본문·1시간 한 번·보관
{
  const has = (f) => (name) => (Object.prototype.hasOwnProperty.call(f, name) ? !!f[name] : true);
  eq(Core.problems(BB, has(BB.features)), [], '배봉 프로필: 칸마다 필요한 값이 다 있음(문제 없음)');
  const pr = (o, f) => Core.problems(Object.assign(J(BB), o), has(f || BB.features)).map((x) => x.slot + '/' + x.code);
  eq(pr({ code: '' }), ['school-code/no-code'], '코드 없음 → school-code'); eq(pr({ atpt: undefined }), ['school-code/no-code'], '시도 코드 없음'); eq(pr({ code: '70104' }), ['school-code/no-code'], '코드 모양 이상');
  eq(pr({ lat: undefined }), ['weather/no-coord'], '위도 없음'); eq(pr({ lon: '127' }), ['weather/no-coord'], '경도가 글자'); eq(pr({ lat: 0, lon: 0 }), ['weather/no-coord'], '나라 밖 좌표');
  eq(pr({ level: undefined }), ['timetable/no-level'], '시간표 종류 없음'); eq(pr({ airStation: '' }), ['airquality/no-station'], '측정소 없음');
  eq(pr({ msgboxSchool: '' }), ['msgbox/no-school-tag'], '메시지함 학교 표시 없음(없으면 서버가 정문 메시지함으로 받음)'); eq(pr({ servers: Object.assign(J(BB.servers), { msgApiUrl: '' }) }), ['msgbox/no-server'], '메시지함 서버 없음');
  eq(pr({ servers: Object.assign(J(BB.servers), { galleryBase: '' }) }), ['gallery/no-base'], '갤러리 주소 없음'); eq(pr({ name: '' }), ['identity/no-name'], '이름 없음'); eq(pr({ manifest: '' }), ['identity/no-manifest'], 'manifest 없음');
  eq(pr({ msgboxSchool: '' }, { msgbox: false }), [], '기능이 꺼져 있으면 그 칸 값은 안 봐요'); eq(Core.problems(null).map((x) => x.code), ['no-profile'], '프로필이 없음');
  // 나이스 지정: 정문은 자기 기본값, 다른 학교는 ok:false
  eq(Core.ident({}, true), { ok: true, atpt: 'B10', code: '7010457', level: 'sps', fallback: true }, '정문이 설정을 못 읽음 → 정문 자신의 기본값(fallback 표시)');
  eq(Core.ident(JM, true).fallback, false, '정문 정상 프로필 → fallback 아님'); eq(Core.ident(JM, true).code, JM.code, '정문 정상: 프로필 값 그대로');
  eq(Core.ident({ atpt: 'B10' }, false), { ok: false, atpt: '', code: '', level: '', fallback: false }, '다른 학교 코드 없음 → ok:false(값 없음)');
  eq(Core.ident(BB, false), { ok: true, atpt: BB.atpt, code: BB.code, level: BB.level, fallback: false }, '다른 학교 정상 → 그 학교 값');
  // 설정 덮어쓰기(strict): 정문 값이 안 남아요. strict 아니면(정문) 지금과 같아요
  const baseCfg = () => ({ school: 'JM', kma: { lat: 37.4616, lon: 126.9164, nx: 59, ny: 124 }, air: { stationName: '관악구' }, news: { atpt: 'B10', school: '7010457', course: '초등학교' }, suggestBox: { enabled: true, msgApiUrl: 'X', url: '', embed: '' }, gallery: { base: 'G', rulesUrl: 'GR', backend: 'GB' }, feedback: {}, control: {}, bell: null });
  { const p = Object.assign(J(BB), { lat: undefined, lon: undefined, kma: undefined, code: undefined, airStation: undefined, msgboxSchool: '', servers: { msgApiUrl: 'U', galleryBase: '' } });
    const c = Core.patchConfig(baseCfg(), p, has(p.features), true);
    eq([c.kma.lat, c.kma.lon, c.kma.nx, c.kma.ny], [null, null, null, null], 'strict: 좌표·격자 비움(정문 37.46·59/124 안 남음)'); eq([c.news.atpt, c.news.school], ['', ''], 'strict: 소식 코드 비움'); eq(c.air.stationName, '', 'strict: 측정소 비움');
    eq(c.suggestBox.msgApiUrl, '', 'strict: 학교 표시 없는 메시지함 끔'); eq([c.gallery.base, c.gallery.rulesUrl, c.gallery.backend], ['', '', ''], 'strict: 갤러리 정문 주소 비움');
    ok(!JSON.stringify(c).match(/37\.4616|126\.9164|7010457|"nx":59|"ny":124/), 'strict: 설정 어디에도 정문 값이 없음'); }
  { const c = Core.patchConfig(baseCfg(), BB, has(BB.features), true); eq([c.kma.lat, c.kma.lon], [BB.lat, BB.lon], 'strict 정상 프로필: 배봉 좌표'); eq(c.kma.nx, null, '배봉 격자는 좌표로 계산(정문 59 아님)'); eq(c.news.school, BB.code, '배봉 소식 코드'); }
  eq(J(Core.patchConfig(baseCfg(), JM, has(JM.features))), J(Core.patchConfig(baseCfg(), JM, has(JM.features), false)), '정문(strict 아님): 결과 같음');
  // 고장 신고 본문: 학교 id·칸·오류·시각·주소의 학교 지정·기기 종류뿐, 이름·열쇠·PIN 없음
  const NOW = Date.UTC(2026, 11, 8, 1, 2, 3), B = Core.failBody({ school: 'baebong', slot: 'school-code', code: 'no-code', affects: ['meal', 'timetable'], now: NOW, dev: 'abcdefghijklmnop1234', search: '?school=baebong&pin=123456&atk=SECRETKEY&name=%ED%99%8D%EA%B8%B8%EB%8F%99', page: 'https://viceom81.github.io/meal-tray/weather/?school=baebong&pin=1', deviceKind: 'phone' });
  eq(Object.keys(B).sort(), ['action', 'app', 'contact', 'dev', 'kind', 'message', 'page', 'school', 'title', 'ts', 'ua', 'website'], '본문 칸');
  eq([B.action, B.app, B.kind, B.school, B.contact, B.website, B.ua], ['msgFeedback', '고장신고', 'bug', 'baebong', '', '', 'phone'], '본문 값(기존 앱 의견 길)');
  eq(B.message, '고장 신고(자동)\n학교: baebong\n칸: school-code\n오류: no-code\n영향: meal,timetable\n시각: 2026-12-08T10:02:03+09:00\n주소 학교 지정: ?school=baebong\n기기: phone', '본문 글');
  ok(!/pin|atk|SECRET|123456|홍길동|name=/i.test(JSON.stringify(B)), '주소의 다른 값(pin·열쇠·이름)은 본문에 안 들어감'); eq(B.page, 'https://viceom81.github.io/meal-tray/weather/', '페이지 주소는 물음표 앞까지');
  ok(B.title.length <= 60 && B.message.length < 300, '짧은 본문');
  const B2 = Core.failBody({ school: 'Evil<script>', slot: 'x y', code: '"; DROP', affects: ['a b', '<b>'], search: '?school=%3Cscript%3E', now: NOW, deviceKind: 'toaster' });
  eq([B2.school, B2.message.includes('<'), B2.message.includes('"'), B2.ua], [undefined, false, false, 'unknown'], '이상한 글자는 모두 걸러 냄(학교 id 이상하면 school 표시 없이 unknown)'); ok(B2.message.includes('학교: unknown') && B2.message.includes('주소 학교 지정: ?school=(이상한 값)'), '이상한 값 표시: ' + B2.message);
  { const M = Core.failBody({ school: 'baebong', slot: 'school-code', code: 'no-code', affects: ['meal'], more: [{ slot: 'weather', code: 'no-coord' }, { slot: 'X Y', code: '<b>' }, null, { slot: 'identity', code: 'no-name' }], now: NOW, deviceKind: 'pc' });
    ok(M.message.includes('함께 발견: weather/no-coord, identity/no-name') && !M.message.includes('<') && M.title === '[고장] baebong/school-code/no-code +2', '묶음 신고: 함께 발견 목록(이상한 항목은 걸러짐): ' + M.message + ' / ' + M.title); }
  eq(Core.deviceKind('Mozilla/5.0 (Linux; Android 14; SM-F966N) Mobile Safari'), 'phone', '폰'); eq(Core.deviceKind('Mozilla/5.0 (iPad; CPU OS 17)'), 'tablet', '태블릿'); eq(Core.deviceKind('Mozilla/5.0 (Windows NT 10.0) Chrome'), 'pc', 'PC');
  // 같은 고장은 1시간에 한 번 · 하루 8번
  let thr = {}, T0 = 1e12, day = '2026-12-8', r = Core.failAllow(thr, 'a|b|c', T0, day);
  ok(r.ok, '처음은 보냄'); thr = r.thr; ok(!Core.failAllow(thr, 'a|b|c', T0 + 59 * 60000, day).ok && Core.failAllow(thr, 'a|b|c', T0 + 59 * 60000, day).why === 'throttled', '59분 뒤 같은 고장은 안 보냄');
  r = Core.failAllow(thr, 'a|b|c', T0 + 61 * 60000, day); ok(r.ok, '61분 뒤엔 다시 보냄'); thr = r.thr; ok(Core.failAllow(thr, 'a|b|d', T0 + 61 * 60000, day).ok, '다른 고장은 바로 보냄');
  { let t2 = {}, sent = 0; for (let i = 0; i < 12; i++) { const q = Core.failAllow(t2, 'k' + i, T0 + i, day); t2 = q.thr; if (q.ok) sent++; } eq(sent, 8, '기기 하루 8번까지(폭주 막기)'); ok(Core.failAllow(t2, 'z', T0 + 99, '2026-12-9').ok, '다음 날엔 다시'); }
  { let t3 = {}; for (let i = 0; i < 60; i++) { t3 = Core.failAllow(t3, 'k' + i, T0 + i * 10, 'd' + i).thr; } ok(Object.keys(t3.k).length <= 30, '보관 칸 수 상한'); }
  eq(Core.failAllow({ k: { 'a|b|c': T0 + 5 * 3600000 }, d: day, n: 0 }, 'a|b|c', T0, day).ok, true, '시계가 뒤로 간 기록(미래 시각)은 막지 않음');
  // 서버 답 분류: sent 는 서버가 ok:true 라고 답했을 때만
  eq(Core.failClassify({ ok: true, id: 'F1' }), { what: 'sent', id: 'F1' }, '확인(ok:true)'); eq(Core.failClassify({ ok: false, error: 'dup' }).what, 'sent', '같은 글 중복도 받은 것');
  for (const c of ['action', 'busy', 'rate', 'server', 'http', 'timeout', 'net', 'noapi', 'offline']) eq(Core.failClassify({ ok: false, error: c }).what, 'queue', '나중에 다시: ' + c);
  eq(Core.failClassify({ ok: false, error: 'bad' }).what, 'drop', '받지 않는 글은 버림'); eq(Core.failClassify(null, { code: 'net' }).what, 'queue', '연결 실패는 보관'); eq(Core.failClassify(null).what, 'queue', '답이 없으면(null) 보관');
}

console.log('school: ' + n + '개 통과');
