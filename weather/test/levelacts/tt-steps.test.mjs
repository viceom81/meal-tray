// 정문 시간표 활동 8단계 점검: node weather/test/levelacts/tt-steps.test.mjs
import assert from 'node:assert/strict';
import * as L from '../../js/tt-steps-logic.js';
import * as A from '../../js/tt-activity-logic.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const rng = (seed) => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
const b = (kind, period, subject, s, e, x) => ({ kind, period, subject, startMin: s, endMin: e, name: subject || { arrive: '등교·조회', lunch: '점심', leave: '하교' }[kind], place: '', was: '', ...x });
const D = [b('arrive', null, '', 520, 540), b('class', 1, '국어', 540, 580), b('class', 2, '체육', 590, 630, { place: '운동놀이실', icon: { slug: 'pe' } }), b('class', 3, '국어', 640, 680), b('lunch', null, '', 680, 730), b('class', 4, '미술', 730, 770, { place: '미술실', icon: { slug: 'art' } }), b('class', 5, '수학', 780, 820), b('leave', null, '', 870, 880)];
const name = (i) => L.nameOf(D[i]);

// 단계 표와 옛 수준 이어받기: 쉬움 1 · 보통 3 · 어려움 7, 한 번만
eq(L.STEPS.map((s) => s.n), [1, 2, 3, 4, 5, 6, 7, 8]); eq(L.GROUPS.flatMap((g) => g.steps), [1, 2, 3, 4, 5, 6, 7, 8]);
eq([1, 2, 3].map((l) => L.migrate({ level: l }).level), [1, 3, 7]); eq(L.migrate(null).level, 0);
const once = L.migrate({ level: 3, mat: 'tt', days: { a: 1 } }); eq(once, { level: 7, mat: 'tt', steps: 8 }); eq(L.migrate(once), once, '두 번 옮기지 않아요');
eq([L.stepForGroup(2, 4), L.stepForGroup(2, 7), L.stepForGroup(1, 0), L.stepForGroup(5, 1)], [4, 3, 1, 0]);

// 말: 조사 · 시각 · 날 이름
eq([L.iga('국어'), L.iga('체육'), L.ro('음악실'), L.ro('강당'), L.ro('도서관')], ['국어가', '체육이', '음악실로', '강당으로', '도서관으로']); eq([L.hm(590), L.hm(540)], ['9시 50분', '9시']);
const T = new Date(2026, 11, 24, 19, 10);
eq([24, 25, 28, 31].map((d) => L.dayWord(T, new Date(2026, 11, d))), ['오늘', '내일', '월요일', '다음 학교 가는 날']);

// 지금 하기 좋은 단계: 아침 3 · 쉬는 시간 4 · 하교 뒤 8
const tip = (h, m) => L.tipStep(D, A.focusFor(D, new Date(2026, 11, 24, h, m), false));
eq([tip(8, 0), tip(8, 45), tip(9, 10), tip(9, 45), tip(14, 31), tip(19, 10)], [3, 3, 1, 4, 8, 8]);

// 같은 과목이 두 번 있어도 보기 이름은 겹치지 않고 정답은 남아요
for (let i = 0; i < D.length; i++) { const u = L.uniq(D, i); ok(u.includes(i) && new Set(u.map(name)).size === u.length, '보기 ' + i); }
ok(!L.uniq(D, 4, [3]).map(name).includes('국어'));
eq([L.nowRounds(8, 2), L.nowRounds(8, 7), L.nowRounds(8, -1)], [[2, 3, 4], [7], [0, 1, 2]]); eq([L.firstStart(8, 7), L.firstStart(8, 3)], [6, 3]);
for (let s = 1; s < 20; s++) for (const c of [1, 2, 3]) { const m = L.missing(D, c, rng(s)); ok(m.length === [2, 3, 5][c - 1] && m.every((x, k) => D[x].kind === 'class' && (!k || x > m[k - 1])), '빈칸'); }

// 어디로: 정한 장소가 먼저, 정답 문은 보기와 겹치지 않아요. 장소가 하나도 없으면 교실·급식실
{ const p = L.placeRounds(D, 0, rng(3)); eq(p.map((r) => r.place), ['운동놀이실', '미술실']); ok(p.every((r) => r.others.length >= 2 && !r.others.includes(r.place) && new Set(r.others).size === r.others.length)); }
eq(L.placeRounds(D.map((x) => ({ ...x, place: '' })), 0, rng(3)).map((r) => r.place), ['우리 반 교실', '급식실']);
// 준비물: 기본표와 선생님이 고친 값
eq(L.bagOf('pe', '체육', null), ['shoes', 'bottle']); eq(L.bagOf('korean', '국어', { 국어: ['scissors', 'x'] }), ['scissors']); eq(L.bagOf('pe', '체육', { 체육: [] }), ['shoes', 'bottle']);
eq(L.bagRounds(D).map((r) => name(r.i)), ['국어', '체육', '미술']);

// 바뀐 시간표: 연습은 보기 수만큼, 진짜 바뀐 날은 진짜부터
for (let s = 1; s < 30; s++) { const c = L.changes(D, 3, rng(s)); ok(c.length === 3 && new Set(c.map((x) => x.i)).size === 3 && c.every((x) => x.from === D[x.i].subject && x.to !== x.from && !x.real), '연습 ' + s); }
eq(L.changes(D.map((x) => (x.period === 2 ? { ...x, subject: '음악', was: '체육' } : x)), 1).map((c) => [c.from, c.to, c.why, c.real]), [['체육', '음악', '2교시 체육이 음악으로 바뀌었어요', true]]);
eq(L.changes(D.map((x) => ({ ...x, subject: '' })), 3), [], '과목을 모르면 없어요');

// 시계: 시작 20분 전부터 두 번, 하루 끝이면 마지막 두 수업
eq(L.clockRounds(D, 2), [{ i: 2, goal: 590, start: 570 }, { i: 3, goal: 640, start: 620 }]); eq(L.clockRounds(D, 7).map((r) => r.i), [1, 2]); eq([L.blockAt(D, 585), L.blockAt(D, 590)], [-1, 2]);
// 하루 계획: 오늘 것은 도장, 내일 것은 이어서, 지난 것은 비워요
const P = { date: '20261224', put: { am: 'read', x: 'read', home: 'zzz' }, ok: { am: 1 } };
eq(L.planState(P, '20261224', '20261228'), { date: '20261228', put: { am: 'read' }, ok: { am: 1 }, check: true });
ok(!L.planState(P, '20261223', '20261224').check); eq(L.planState(P, '20261225', '20261228').put, {}); eq(L.planState(null, 'a', 'a').check, false);
console.log('tt-steps OK ' + n);
