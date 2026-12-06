// 하루 고치기 「인터넷 사이트」·「에이랩」 칸 넣기 점검: node weather/test/dayset/dayset-site.test.mjs
// 사이트 칸 추가·주소 검증(dayopen parseSite 그대로 + https 만)·중복 방지·10칸 제한·저장 후 다시 읽어도 유지(그림 ic 포함)·내보내기에서 사이트 제외
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.location = { search: '', protocol: 'https:', origin: 'https://x.test' };
globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
globalThis.document = { readyState: 'complete', addEventListener() {}, dispatchEvent() {}, getElementById() { return null; }, querySelector() { return null }, body: { classList: { contains() { return false; } } }, documentElement: { classList: { contains() { return false; }, toggle() {} } } };
globalThis.addEventListener = () => {};
globalThis.JMBoard = { now: () => new Date(2026, 11, 7, 11, 0), offDay: () => '' };
globalThis.fetch = () => Promise.reject(new Error('no net'));
const realSI = globalThis.setInterval; globalThis.setInterval = () => 0; // dayopen init 의 주기 점검은 시험에서 돌리지 않아요
const fresh = (names) => { for (const k of Object.keys(require.cache)) if (names.some((nm) => k.endsWith(nm))) delete require.cache[k]; };
const L = require('../../js/dayset-logic.js');
function load() {
  fresh(['config.js', 'bell.js', 'activities.js', 'dayopen.js']);
  delete globalThis.JMActivities; delete globalThis.JMDayOpen;
  require('../../js/config.js'); require('../../js/bell.js'); require('../../js/activities.js'); require('../../js/dayopen.js');
  return globalThis.JMDayOpen;
}
store.clear();
let D = load();
const P = D.ds.parseSite;
ok(typeof P === 'function' && typeof D.ds.sites === 'function' && typeof D.ds.remember === 'function' && typeof D.ds.mine === 'function' && typeof D.ds.lab === 'function', '편집창 연결(ds)에 사이트 도우미가 있어요');

// ① 주소 검증(같은 parseSite + https 만)
const c1 = L.checkNewSite('https://example.com/song?a=1', '노래', P);
ok(c1.ok && c1.url === 'https://example.com/song?a=1' && c1.host === 'example.com' && c1.name === '노래', 'https 주소 OK');
const c2 = L.checkNewSite('  www.youtube.com/watch?v=abcdefghijk  ', '', P);
ok(c2.ok && c2.url.startsWith('https://www.youtube.com/watch'), '주소만 쓰면 https:// 를 붙여요(같은 규칙)');
ok(!L.checkNewSite('http://example.com', '', P).ok && /https:\/\//.test(L.checkNewSite('http://example.com', '', P).err), 'http:// 는 안 돼요(부드러운 안내)');
ok(!L.checkNewSite('HTTP://example.com', '', P).ok, 'HTTP 대문자도 거절');
const cj = L.checkNewSite('javascript:alert(1)', '', P); ok(!cj.ok && /넣을 수 없어요/.test(cj.err), 'javascript: 거절');
ok(!L.checkNewSite('data:text/html,hi', '', P).ok, 'data: 거절');
ok(!L.checkNewSite('https://me:pw@example.com', '', P).ok, '아이디·비밀번호 주소 거절');
ok(!L.checkNewSite('', '', P).ok && L.checkNewSite('', '', P).err === '사이트 주소를 넣어 주세요', '빈 주소');
ok(!L.checkNewSite('그냥 글자', '', P).ok, '주소 모양이 아니면 거절');
ok(!L.checkNewSite('https://x.test/weather/', '', P).ok, '상황판 자기 자신 거절');
ok(!L.checkNewSite('https://example.com', '', null).ok, '검사 함수가 없으면 넣지 않아요');
ok(Array.from(L.checkNewSite('https://a.com', '아주아주긴사이트이름이에요', P).name).length === 8, '이름 8자');
ok(L.checkNewSite('https://a.com', '<b>x', P).name === 'bx', '이름 꺾쇠 제거');
ok(!/http:\/\/ 나/.test(cj.err), '안내에는 https 만 말해요');

// ② 칸 추가·중복 방지·10칸
const s1 = L.siteSlot(c1.url, c1.name, 'btn_meal.png');
eq(s1, { t: 'site', u: 'https://example.com/song?a=1', n: '노래', ic: 'btn_meal.png' }, '사이트 칸 모양(dayopen 과 같음 + 그림 ic)');
eq(L.siteSlot('https://a.com', 'a', '../evil.svg'), { t: 'site', u: 'https://a.com', n: 'a' }, '이상한 그림 이름은 빼요');
let r = L.addExtra(['calendar'], s1, 10); eq(r.slots, ['calendar', s1], '추가'); ok(r.why === '', '추가 이유 없음');
r = L.addExtra(r.slots, L.siteSlot(c1.url, '다른 이름'), 10); ok(r.why === 'dup' && r.slots.length === 2, '같은 주소는 두 번 안 들어가요');
ok(L.hasExtra(['calendar', s1], { t: 'site', u: c1.url }), 'hasExtra');
ok(!L.hasExtra(['calendar'], s1) && !L.hasExtra([], null), 'hasExtra 없음');
const ten = Array.from({ length: 10 }, (_, i) => 'a' + i);
r = L.addExtra(ten, s1, 10); ok(r.why === 'full' && r.slots.length === 10, '10칸이면 못 넣어요');
ok(L.addExtra(['a'], { t: 'site' }, 10).why === 'bad' && L.addExtra(['a'], null, 10).why === 'bad', '모양이 틀리면 안 넣어요');
const g1 = L.galSlot('g-mock-001', '식판 놀이');
r = L.addExtra(['calendar'], g1, 10); ok(r.why === '' && L.addExtra(r.slots, L.galSlot('g-mock-001', 'x'), 10).why === 'dup', '에이랩 작품도 한 칸만');
eq(L.removeExtra(['calendar', s1, g1], { t: 'site', u: c1.url }), ['calendar', g1], '사이트 칸 빼기(활동·에이랩은 그대로)');
const orig = ['calendar']; L.addExtra(orig, s1, 10); eq(orig, ['calendar'], '원본 안 바뀜');
eq(L.normalizeSlots(['calendar', s1, g1], null), ['calendar', s1, g1], '저장 정리에서도 사이트·에이랩 칸 유지');

// ③ 고를 사이트 목록(지금 칸 → 다른 하루 → 내 사이트 목록, 같은 주소 하나)
const norm = u => { const p = P(u); return p.ok ? p.url : ''; };
const ch = L.siteChoices([[s1, 'calendar'], [{ t: 'site', u: 'https://b.com/', n: '' }, { t: 'gal', id: 'g1' }], [{ u: 'https://b.com/', n: '비사이트', tab: 0 }, { u: 'https://example.com/song?a=1', n: '옛 이름' }, { u: 'javascript:alert(1)', n: 'x' }]], norm);
eq(ch, [{ u: 'https://example.com/song?a=1', n: '노래', ic: 'btn_meal.png' }, { u: 'https://b.com/', n: '비사이트', ic: '' }], '목록 합치기·중복 하나·이름 채우기·못 쓰는 주소 빼기');
ok(L.hostOf('https://www.Example.com:8080/a') === 'example.com' && L.hostOf('x') === '', 'hostOf(칸 구성에 작게 보일 도메인)');

// ④ 저장 → 다시 읽기(새로고침) 해도 유지 · 그림 ic 도 유지 · 이상한 ic 는 빠짐
const bk = D.ds.bk(), set = bk.sets.find(x => x.ts === 'morning');
set.slots = ['calendar', s1, L.siteSlot('https://b.com/', '', '..%2f'), g1];
D.ds.save(); D.ds.remember(s1.u, s1.n);
D = load();
const set2 = D.ds.bk().sets.find(x => x.ts === 'morning');
eq(set2.slots, ['calendar', s1, { t: 'site', u: 'https://b.com/', n: '' }, { t: 'gal', id: 'g-mock-001', n: '식판 놀이' }], '새로고침 뒤에도 사이트·에이랩 칸 그대로(ic 포함)');
const pg = D.ds.progOf(set2.slots[1]); ok(pg && pg.id === 'site' && pg.icon === 'btn_meal.png' && pg.name === '노래' && pg.info.mode.k === 'frame', '사이트 칸: 고른 그림 · 이름 · 여는 방식은 그대로(안 창)');
ok(D.ds.progOf(set2.slots[2]).icon === 'btn_site.svg', '그림 없으면 사이트 기본 그림');
ok(D.ds.sites()[0].u === s1.u && D.ds.sites()[0].n === '노래', '내 사이트 목록에 기억');
// 저장값에 나쁜 주소가 끼어 있으면 읽을 때 빠져요
store.set('jm-weather.dayopen', JSON.stringify({ v: 2, classes: { none: { sets: [{ id: 'sX', name: '시험', slots: [{ t: 'site', u: 'javascript:alert(1)' }, { t: 'site', u: 'https://ok.com', ic: '../../x' }, 'calendar'], ts: 'morning' }], tsInit: true } } }));
D = load();
eq(D.ds.bk().sets.find(x => x.id === 'sX').slots, [null, { t: 'site', u: 'https://ok.com/', n: '' }, 'calendar'], '나쁜 주소·나쁜 그림은 읽을 때 걸러요');

// ⑤ 내보내기에서 사이트·에이랩 칸은 그대로 빠져요(주소 보호)
const exp = L.exportSets([{ id: 'a', name: '아침', slots: ['calendar', s1, g1], ts: 'morning' }]);
ok(!/example\.com/.test(exp) && !/g-mock-001/.test(exp) && JSON.parse(exp).sets[0].slots.join() === 'calendar', '내보내기: 활동 id 만');

globalThis.setInterval = realSI;
console.log('dayset site OK — ' + n + ' checks');
process.exit(0);
