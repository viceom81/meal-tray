// 주소 하나로 새 학교 연결하기(docs/new-school.md): node --test tools/store/test/new-school.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { TEMPLATES } from '../scenes/draw.mjs';
import { sceneCard } from '../scenes/scene.mjs';
import '../setup-core.js';
import { HOUSES, MODEL_PARTS, RINGS } from '../schools.mjs';

const J = globalThis.JMSetup, CARD = HOUSES.find((h) => h.id === 'anyclass'), SCHOOL = HOUSES.find((h) => h.id === 'anyschool'), KIT = { models: MODEL_PARTS, pics: Object.fromEntries(Object.keys(TEMPLATES).map((k) => [k, sceneCard(k)])) };
const REG = JSON.parse(fs.readFileSync(new URL('../regions.json', import.meta.url), 'utf8'));
const school = (code, name) => ({ v: 1, neis: { atpt: 'D10', code, name }, name: J.shortName(name), place: J.placeOf('대구광역시 수성구 지구별로 1', REG), tpl: 't3', at: 100 });
const a = school('7000001', '대구지구별초등학교'), full = { ...a, bells: [J.bell('low', [1, 2, 3], { after: 3, last: { 1: 5, 2: 5, 3: 5, 4: 5, 5: 5 } }), J.bell('high', [4, 5, 6])], room: 'low', bellAt: 1798000000123, rooms: ['도움반 1', '도움반&2~'], done: true };

test('주소에 넣었다 꺼내도 설정이 같다', () => {
  for (const s of [a, full]) assert.deepEqual(J.fromLink('#' + J.toLink(s, KIT), REG, KIT), { ...J.clean(s, KIT), model: null });
  const memo = 'LAB1 ' + decodeURI(J.toLink(a, KIT)); // 통합 관리 메모 칸은 300자까지
  assert.ok(memo.length < 200); assert.deepEqual(J.fromLink(memo.slice(5), REG, KIT), { ...J.clean(a, KIT), model: null });
});
test('틀린 주소는 학교를 정하지 않고, 틀린 칸만 버린다', () => {
  for (const x of ['', '#', '#s=B10', '#s=B107021095', '#s=jeongmun&f=x', '#%']) assert.equal(J.fromLink(x, REG, KIT), null, x);
  const s = J.fromLink('#s=D107000001&f=지구별초등학교&t=__proto__&p=constructor.x&l=9999.0900.40.10.3.50.55555&h=x&g=a.1.2~b&c=mid&v=!', REG, KIT);
  assert.deepEqual([s.tpl, s.place, s.bells, s.room, s.rooms, s.done, s.at], [null, null, null, null, null, false, 0]);
});
test('학교마다 id 와 저장 칸이 다르고, 진짜 자료·모두 쓰는 판을 쓴다', () => {
  const x = J.apply(CARD, full, KIT), y = J.apply(CARD, school('7000002', '대구지구별초등학교'), KIT);
  assert.deepEqual([x.id, x.storagePrefix, x.name, x.short, x.code, x.atpt, x.airStation], ['sd107000001', 'jm.sch.sd107000001:', '대구지구별초등학교', '지구별초', '7000001', 'D10', '수성구']);
  assert.notEqual(x.storagePrefix, y.storagePrefix); assert.match(x.id, /^[a-z][a-z0-9]{1,23}$/);
  assert.deepEqual([x.practice, x.features.msgbox, x.msgboxSchool, x.msgboxQuiet, x.features.remote, x.features.stats, RINGS[CARD.id]], [false, true, 'sd107000001', true, false, false, 'now']);
  assert.deepEqual([CARD.msgboxSchool, y.msgboxSchool], ['', 'sd107000002']); // 학교를 모르면 메시지함을 열지 않고, 학교마다 표시가 달라요
  assert.deepEqual([x.specialClass.rooms, x.bell.courseTable['초등'], x.bell.checked], [['도움반 1', '도움반 2'], 'low', true]);
  assert.ok(!y.bell.checked && !/시범|연습/.test(JSON.stringify(y)));
});
test('특수학교는 시범 특수학교를 바탕으로, 집과 주소 표시만 달라요', () => {
  const s = { v: 1, model: 'school', neis: { atpt: 'D10', code: '7000009', name: '대구지구학교' }, name: J.shortName('대구지구학교'), place: a.place, tpl: 't1', at: 100, bells: [J.bell('low', [], { after: 3 }), J.bell('high', [], { n: 7 })], bellAt: 1798000000123, done: true };
  const link = J.toLink(s, KIT); assert.match(link, /&m=school&/); assert.ok(!/m=school/.test(J.toLink(a, KIT))); assert.deepEqual(J.fromLink('#' + link, REG, KIT), J.clean(s, KIT));
  const x = J.apply(SCHOOL, J.fromLink(link, REG, KIT), KIT), pilot = HOUSES.find((h) => h.id === 'pilotschool');
  assert.deepEqual([x.id, x.name, x.short, x.boardName, x.level, x.model, x.specialClass, x.practice, x.realNeis, RINGS[SCHOOL.id]], ['sd107000009', '대구지구학교', '지구학교', '지구학교 상황판', 'sps', 'school', undefined, false, true, 'now-school']);
  assert.deepEqual([x.features, x.courses, x.classFallback, x.bell.courseTable], [pilot.features, pilot.courses, pilot.classFallback, pilot.bell.courseTable]);
  assert.deepEqual([x.bell.tables.high.at(-1).label, x.bell.dayLast.high[1], x.bell.checked], ['7교시', 7, true]);
  assert.ok(!/시범|연습/.test(JSON.stringify(x)));
  assert.deepEqual(['서울지구학교', '서울맹학교', '서울지구초등학교'].map(J.shortName), ['지구학교', '서울맹학교', '지구초']);
  assert.equal(J.apply(CARD, J.fromLink(link, REG, KIT), KIT).model, 'class'); // 집을 잘못 찾아온 주소가 집의 종류를 바꾸지 못해요
});
test('한 학교만의 그림은 그 학교에서만 나오고, 이미 보낸 주소에서도 저절로 나온다', () => {
  for (const [k, t] of Object.entries(TEMPLATES).filter(([, x]) => x.only)) {
    const link = (name, tpl) => J.fromLink('#s=D107000003&f=' + encodeURIComponent(name) + '&t=' + tpl, REG, KIT).tpl;
    assert.ok(TEMPLATES[t.instead] && !TEMPLATES[t.instead].only);
    assert.deepEqual([link(t.only, t.instead), link(t.only, 's2'), link('대구지구별초등학교', k), link('대구지구별초등학교', t.instead)], [k, 's2', null, t.instead]);
    assert.equal(J.picsFor(KIT, t.only)[0], k); assert.ok(!J.picsFor(KIT, t.only).includes(t.instead));
    for (const n of ['대구지구별초등학교', '', null, undefined]) assert.deepEqual(J.picsFor(KIT, n), Object.keys(TEMPLATES).filter((x) => !TEMPLATES[x].only));
  }
});
test('새 주소를 다시 보내면 적힌 칸만 바뀌고, 옛 주소나 다른 학교는 섞이지 않는다', () => {
  const mine = J.clean({ ...full, at: 200 }, KIT), re = (o) => J.fromLink(J.toLink({ ...a, ...o }, KIT), REG, KIT);
  assert.deepEqual(J.merge(mine, re({ tpl: 's2', at: 300 })), { ...mine, tpl: 's2', at: 300 });
  assert.deepEqual(J.merge(mine, re({ tpl: 's2', at: 100 })), mine);
  const other = J.fromLink(J.toLink(school('7000002', '대구다른초등학교'), KIT), REG, KIT); assert.deepEqual(J.merge(mine, other), other);
});

const old = (after, o) => ({ arrive: '08:50', start: '09:00', len: 40, rest: 10, after, lunch: 50, last: { 1: 6, 2: 6, 3: 5, 4: 6, 5: 6 }, ...o });
test('옛 모양으로 저장한 종 시간과 이미 보낸 주소를 그대로 읽는다', () => {
  const bell = { low: old(3, { start: '09:10', len: 35 }), high: old(4) }, x = J.apply(CARD, { ...a, bell, room: 'low', done: true }, KIT);
  assert.deepEqual(x.bell.tables.low.map((r) => r.from + r.label), ['08:50등교', '09:101교시', '09:552교시', '10:403교시', '11:15점심시간', '12:054교시', '12:505교시', '13:356교시']);
  assert.deepEqual([x.bell.tables.high[5], x.bell.gradeGroup, x.bell.dayLast.high, x.bell.courseTable['초등'], x.bell.checked, x.bell.at], [{ from: '12:10', to: '13:00', label: '점심시간', kind: 'lunch' }, { 1: 'low', 2: 'low', 3: 'low', 4: 'high', 5: 'high', 6: 'high' }, old(4).last, 'low', true, undefined]);
  const l = J.fromLink('#s=D107000001&f=대구지구별초등학교&l=0850.0910.35.10.3.50.66566&h=0850.0900.40.10.4.50.66566&c=low&d=1&v=2s', REG, KIT);
  assert.deepEqual(J.apply(CARD, l, KIT).bell, x.bell.checkedAt === 6000000 ? x.bell : { ...x.bell, checkedAt: 6000000 });
  assert.equal(J.fromOld('low', [], old(7)).after, 0); // 마지막 교시보다 뒤의 점심은 옛 화면에서도 없었어요
});
test('학년을 어떻게 묶어도, 시각을 하나씩 고쳐도 주소·상황판까지 똑같이 간다', () => {
  let b = J.bell('g1', [1, 6], { after: 3 }); b = J.bellGap(b, '1', 10); b = J.bellShift(b, 'l', 'to', 5); b = J.bellShift(b, 'p4', 'from', 2); b = J.bellShift(b, 'l', 'from', 3);
  const t = (x) => J.bellRows(x).map((r) => r.from + '~' + r.to).join(' ');
  assert.equal(t(b), '08:50~09:00 09:00~09:40 09:50~10:30 10:50~11:30 11:33~12:28 12:28~13:08 13:20~14:00 14:10~14:50');
  assert.equal(t(J.bellQuick(b, 'gap', 5)), '08:50~09:00 09:00~09:40 09:45~10:25 10:45~11:25 11:28~12:23 12:23~13:03 13:15~13:55 14:00~14:40'); // 손으로 맞춘 20분·12분은 그대로
  const c0 = J.bell('g1', [1]); assert.equal(t(J.bellShift(c0, 'l', 'from', -5)).slice(48, 71), '11:30~12:05 12:05~12:55'); assert.equal(t(J.bellShift(c0, 'p1', 'from', -15)).slice(12, 35), '09:00~09:35 09:35~10:15'); // 쉬는 시간이 없으면 앞 시간이 짧아져요
  const only = { ...J.bell('g2', [], { n: 4, after: 0 }), arrive: null }, bells = [b, J.bell('low', [2, 3, 4, 5]), only], s = { ...a, bells, room: 'g2', done: true, bellAt: 5000000000 };
  assert.deepEqual(J.fromLink(J.toLink(s, KIT), REG, KIT).bells, bells);
  const c = J.apply(CARD, s, KIT).bell;
  assert.deepEqual([Object.keys(c.tables), c.gradeGroup, c.courseTable['초등'], c.room, c.at], [['g1', 'low', 'g2'], { 1: 'g1', 2: 'low', 3: 'low', 4: 'low', 5: 'low', 6: 'g1' }, 'g2', 'g2', 5000000000]);
  for (const x of bells) assert.deepEqual(J.bellRows(J.fromRows(x.id, x.grades, J.bellRows(x), x.last)), J.bellRows(x));
  for (const x of [bells.concat(bells[0]), [bells[0], J.bell('z', [6])], [], [J.bellShift(b, 'p1', 'from', -60)]]) assert.equal(J.clean({ ...s, bells: x }, KIT).bells, null);
});
test('상황판 「시정표 설정」에서 저장하면 학교 설정에도 적히고, 나중에 고친 쪽이 이긴다', () => {
  const mine = J.clean({ ...full, bellAt: 9e9, at: 100 }, KIT), g = J.bell('my1', [1, 2, 3, 4, 5, 6], { after: 5 }), set = { at: 12e9, room: 'my1', groups: [{ id: 'my1', grades: g.grades, rows: J.bellRows(g), last: g.last }] };
  const n = J.adopt(mine, set, KIT); assert.deepEqual(n, { ...mine, bells: [g], room: 'my1', bellAt: 12e9, at: 2e5 });
  assert.equal(J.adopt(n, set, KIT), null); assert.equal(J.adopt({ ...mine, bellAt: 13e9 }, set, KIT), null);
  for (const bad of [null, {}, { ...set, room: 'x' }, { ...set, groups: [null] }, { ...set, groups: [{ ...set.groups[0], rows: [{ from: '10:00', to: '09:00', label: '1교시' }] }] }]) assert.equal(J.adopt(mine, bad, KIT), null);
  assert.equal(J.apply(CARD, n, KIT).bell.at, 12e9);
});

test('저장 소식: 통합 관리가 읽을 수 있고, 교실 이름·손으로 적은 이름·마크는 안 들어간다', () => {
  const png = 'data:image/png;base64,AAAA', s = { ...full, bells: J.bellDefault('class'), name: '비밀이름', rooms: ['가나다반', '라마바반'], mark: { day: png, night: png }, done: true, at: 29974029 };
  const t = J.report(s, KIT); assert.ok(t && t.length < 1000);
  for (const no of ['비밀이름', '가나다반', '라마바반', 'base64']) assert.ok(!decodeURIComponent(t).includes(no), no);
  const r = J.readReport(t.replace(/&/g, '＆'), REG, KIT); // 서버가 바꿔 적은 모양
  assert.deepEqual([J.idOf(r.neis), r.neis.name, r.place, r.bells, r.roomCount, r.at, r.rooms], [J.idOf(s.neis), s.neis.name, J.clean(s, KIT).place, s.bells, 2, 29974029, null]);
  assert.equal(J.report({ ...s, done: false }, KIT), ''); for (const bad of ['', '안녕', 'LABSET x', t.replace('&d=1', '')]) assert.equal(J.readReport(bad, REG, KIT), null);
});
test('깃발 명패는 숭인초 그림에만 있고, 보내는 코드에서 그 그림일 때만 켜진다', () => {
  assert.ok(!sceneCard('p2').layout.flag); // 응암초는 판 모양 그대로, 봉만 그림에 있어요
  assert.deepEqual(Object.keys(TEMPLATES).filter((k) => sceneCard(k).layout.flag), ['p1']);
  const [x, y] = sceneCard('p1').layout.flag; assert.ok(x > 0 && x + 240 < 372 && y > 0 && y + 156 < 640); // 화면 왼쪽 끝·날짜 네온(372부터)·소식 띠에 닿지 않게
});
test('정애학교 마크와 학급명패는 정애학교에서만, 다른 건물을 골라도 나온다', () => {
  const set = (name, tpl, more) => ({ v: 1, model: 'school', neis: { atpt: 'B10', code: '7010520', name }, tpl, done: true, ...more }), png = 'data:image/png;base64,AAAA';
  const at = (...a) => J.apply(SCHOOL, set(...a), KIT).scene, me = at('서울정애학교', 'p3');
  assert.deepEqual([me.emblem.tinted, me.emblem.night], ['schools/tpl/p3/engine/mark_day.webp', 'schools/tpl/p3/engine/mark_night.webp']);
  for (const f of ['mark_day.webp', 'mark_night.webp', 'sign.svg']) assert.ok(fs.existsSync(new URL('../scenes/img/p3/engine/' + f, import.meta.url)), f);
  const [x, y] = me.layout.sign; assert.ok(x > 0 && x + 204 < 372 && y > 0 && y + 258 < 640);
  const other = at('서울정애학교', 's2'); assert.ok(other.emblem && other.layout.sign && other.layout.sign[0] + 204 < 1920);
  assert.equal(at('서울정애학교', 'p3', { mark: { day: png, night: png } }).emblem.tinted, png); // 선생님이 넣은 마크가 먼저
  for (const n of ['서울정문학교', '서울서진학교']) { const s = at(n, 's2'); assert.ok(!s.emblem && !s.layout.sign, n); }
  assert.ok(!J.apply(CARD, { ...a, tpl: 's1' }, KIT).scene.layout.sign);
});
