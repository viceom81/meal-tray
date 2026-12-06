// 하루 열기 하루 세트 순수 함수 점검: node weather/test/dayset/dayset.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../../js/dayset-logic.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
let seq = 0; const mk = () => 'id' + (++seq);
const known = id => ['calendar', 'weather', 'timetable', 'daily', 'study', 'tray'].includes(id);
const TSL = [{ k: 'morning', name: '아침 열기', slots: ['calendar', 'weather', 'timetable', 'daily'] }, { k: 'class', name: '수업 중', slots: ['timetable', 'study'] }];

// 최대 10
ok(L.MAX_SETS === 10, '10세트'); ok(L.canAdd(9) && !L.canAdd(10), '10개면 더 못 만듦');
// 시각·범위(자정 걸침 포함)
eq([L.parseHM('7:05'), L.parseHM('24:00'), L.parseHM('12:60'), L.parseHM('x')], [425, null, null, null], 'parseHM');
ok(L.inRange('08:00', '09:00', 8 * 60) && !L.inRange('08:00', '09:00', 9 * 60) && !L.inRange('08:00', '09:00', 479), '일반 범위 [시작,끝)');
ok(L.inRange('22:00', '06:00', 23 * 60) && L.inRange('22:00', '06:00', 60) && L.inRange('22:00', '06:00', 22 * 60) && !L.inRange('22:00', '06:00', 6 * 60) && !L.inRange('22:00', '06:00', 12 * 60), '자정 걸치는 범위');
ok(!L.inRange('09:00', '09:00', 540) && !L.inRange('', '09:00', 10) && !L.inRange('08:00', 'zz', 10), '같은 시각·빈 값은 범위 아님');
eq(L.cleanRange('8:30', '09:00'), { from: '08:30', to: '09:00' }, '시각 정리'); eq(L.cleanRange('08:30', ''), { from: '', to: '' }, '한쪽만 있으면 수동');
ok(L.rangeText('08:30', '09:00') === '08:30~09:00' && L.rangeText('', '') === '', 'rangeText');
// 이름·부제·아이콘
ok(L.cleanName('  가나  다\n라  ', 8) === '가나 다 라', '이름 공백 정리'); ok(L.cleanName('1234567890123456') .length === 12, '이름 12자 상한');
ok(L.cleanName('<b>x</b>') === 'bx/b', '꺾쇠 제거(textContent 로만 쓰지만 한 번 더)');
ok(L.cleanSub('가'.repeat(30)).length === 16, '부제 16자');
ok(L.cleanIcon('e:🌞') === 'e:🌞' && L.cleanIcon('e:a') === '' && L.cleanIcon('e:<') === '' && L.cleanIcon('e:🌞🌞🌞') === '' && L.cleanIcon('i:btn_meal.png') === 'i:btn_meal.png' && L.cleanIcon('i:../x.png') === '' && L.cleanIcon('x:1') === '' && L.cleanIcon(5) === '', '아이콘 검사');
eq(L.parseIcon('i:btn_a.svg'), { k: 'i', v: 'btn_a.svg' }, 'parseIcon'); ok(L.parseIcon('zz') === null, 'parseIcon 실패');
// 칸: 중복·없는 id 제거, 10칸
eq(L.normalizeSlots(['calendar', 'calendar', 'nope', null, 'weather', 'bad id', 'site'], known), ['calendar', 'weather'], '중복·없는 id 제거');
eq(L.normalizeSlots(['x1', 'x1', 'x2'], null), ['x1', 'x2'], 'known 없으면 모양만');
eq(L.normalizeSlots(['a', { t: 'site', u: 'https://a.b' }, 'b'], null), ['a', { t: 'site', u: 'https://a.b' }, 'b'], '사이트 칸 유지');
ok(L.normalizeSlots(Array.from({ length: 15 }, (_, i) => 'a' + i), null).length === 10, '칸 10개 상한');
eq(L.addSlot(['calendar'], 'weather', known), ['calendar', 'weather'], '칸 추가'); eq(L.addSlot(['calendar'], 'calendar', known), ['calendar'], '중복 추가 안 됨'); eq(L.addSlot(['calendar'], 'nope', known), ['calendar'], '없는 id 추가 안 됨');
ok(L.addSlot(Array.from({ length: 10 }, (_, i) => 'a' + i), 'weather', known).length === 10, '10칸이면 더 못 넣음');
// 순서 이동·삭제
eq(L.move(['a', 'b', 'c'], 1, -1), ['b', 'a', 'c'], '앞으로'); eq(L.move(['a', 'b', 'c'], 1, 1), ['a', 'c', 'b'], '뒤로');
eq(L.move(['a', 'b'], 0, -1), ['a', 'b'], '맨 앞은 그대로'); eq(L.move(['a', 'b'], 1, 1), ['a', 'b'], '맨 뒤는 그대로'); eq(L.move(['a'], 5, 1), ['a'], '범위 밖');
const orig = ['a', 'b', 'c']; L.move(orig, 0, 1); eq(orig, ['a', 'b', 'c'], '원본 안 바뀜');
eq(L.removeAt(['a', 'b', 'c'], 1), ['a', 'c'], '삭제'); eq(L.removeAt(['a'], 9), ['a'], '범위 밖 삭제');
// 복제
const base = { id: 's1', name: '아침 열기', slots: ['calendar'], ts: 'morning', ex: true, hidden: true, icon: 'e:🌞', sub: '등교', from: '08:00', to: '09:00', remind: { on: true, time: '08:40' }, acts: {} };
const cp = L.duplicate(base, 'n1', ['아침 열기']);
ok(cp.id === 'n1' && cp.name === '아침 열기 복사' && cp.ts === '' && !cp.hidden && !cp.ex && cp.remind.on === false && cp.slots[0] === 'calendar' && cp.icon === 'e:🌞' && cp.from === '08:00', '복제: 새 id·이름·시간대 비움·알림 끔·나머지 복사');
cp.slots.push('x'); ok(base.slots.length === 1, '복제는 깊은 복사');
{ const d2 = L.duplicate(base, 'n2', ['아침 열기', '아침 열기 복사']).name; ok(d2 !== '아침 열기 복사' && Array.from(d2).length <= 8 && /2$/.test(d2), '복제 이름 겹치면 번호(8자 안) ' + d2); }
ok(Array.from(L.duplicate({ id: 'a', name: '여덟글자이름입니다', slots: [] }, 'n3', []).name).length <= 8, '복제 이름 8자 안');
// 기본값 복원
const edited = { id: 's1', name: '내 이름', slots: ['tray'], ts: 'morning', icon: 'e:🌞', sub: 'x', from: '01:00', to: '02:00', hidden: true, acts: { 날씨: { off: ['a'], order: [] } } };
const rs = L.restore(edited, TSL, ['calendar']);
ok(rs.name === '아침 열기' && rs.slots.join() === 'calendar,weather,timetable,daily' && rs.icon === '' && rs.sub === '' && rs.from === '' && !rs.hidden && !Object.keys(rs.acts).length && rs.id === 's1', '기본 세트 복원');
const rs2 = L.restore({ id: 'u', name: '내 하루', slots: ['tray'], ts: '' }, TSL, ['calendar', 'weather']);
ok(rs2.name === '내 하루' && rs2.slots.join() === 'calendar,weather', '내 세트는 처음 예시 칸으로(이름 유지)');
// 숨기기·보이기
const hs = [{ id: 'a' }, { id: 'b', hidden: true }, { id: 'c' }];
ok(L.visible(hs).length === 2 && L.canHide(hs, 'a') && !L.canHide(hs.slice(0, 2), 'a') && !L.canHide(hs, 'b'), '마지막 하나는 숨길 수 없음');
// 지금 규칙
const ns = [{ id: 'm', ts: 'morning' }, { id: 'c', ts: 'class' }, { id: 'u', ts: '', from: '15:00', to: '16:00' }, { id: 'h', ts: 'lunch', hidden: true }];
ok(L.pickNow(ns, 8 * 60, 'morning') === 'm', '시간대 자동'); ok(L.pickNow(ns, 15 * 60 + 10, 'class') === 'c' || L.pickNow(ns, 15 * 60 + 10, 'class') === 'c', '시간대 세트가 먼저(카드 순서)');
ok(L.pickNow([{ id: 'u', from: '15:00', to: '16:00' }, { id: 'c', ts: 'class' }], 15 * 60 + 10, 'class') === 'u', '범위 세트가 카드 순서에서 앞이면 그것');
ok(L.pickNow([{ id: 'm', ts: 'morning', from: '10:00', to: '11:00' }], 8 * 60, 'morning') === '', '범위를 정한 시간대 세트는 범위로만');
ok(L.pickNow([{ id: 'm', ts: 'morning', from: '10:00', to: '11:00' }], 10 * 60 + 5, 'class') === 'm', '범위가 맞으면 시간대와 무관');
ok(L.pickNow([{ id: 'h', ts: 'lunch', hidden: true }], 700, 'lunch') === '', '숨긴 세트는 표시 안 함');
ok(L.pickNow([{ id: 'n', from: '22:00', to: '06:00' }], 30, '') === 'n', '자정 걸치는 범위 지금');
ok(/08:00~09:00/.test(L.nowRule({ from: '08:00', to: '09:00' })) && /밤을 넘겨요/.test(L.nowRule({ from: '22:00', to: '06:00' })) && /자동/.test(L.nowRule({ ts: 'class' }, '1~6교시')) && /없이/.test(L.nowRule({})), '규칙 미리보기 문장');
// 마이그레이션
const old = { id: 'abc', name: '아침 열기', slots: ['calendar', null, 'weather'], remind: { on: true, time: '08:40' }, ts: 'morning', acts: { 날씨: { off: [], order: [] } }, ex: true };
const mg = L.migrate(old, 'zz', 0);
ok(mg.id === 'abc' && mg.icon === '' && mg.sub === '' && mg.from === '' && mg.to === '' && !('hidden' in mg) && mg.slots.join() === 'calendar,weather' && mg.remind.time === '08:40' && mg.ts === 'morning' && mg.ex === true, '옛 저장값 → 새 형식(새 칸은 빈 값)');
ok(L.migrate(null, 'q', 2).name === '하루 3' && L.migrate({ name: '', id: 'bad id!' }, 'q', 0).id === 'q', '깨진 값도 기본값');
const all = L.migrateAll(Array.from({ length: 14 }, (_, i) => ({ id: i < 2 ? 'same' : 'x' + i, name: 'n' + i, slots: [] })), mk);
ok(all.length === 10 && new Set(all.map(x => x.id)).size === 10, '마이그레이션: 10개까지·id 겹침 해소');
eq(L.cleanMeta({ icon: 'e:🌞', sub: ' 가 ', from: '8:00', to: '9:00', hidden: true }), { icon: 'e:🌞', sub: '가', from: '08:00', to: '09:00', hidden: true }, 'cleanMeta');
eq(L.cleanMeta(undefined), { icon: '', sub: '', from: '', to: '' }, 'cleanMeta 빈 값');
// 내보내기 → 가져오기 왕복
const exp = L.exportSets([{ id: 'a', name: '아침', icon: 'e:🌞', sub: '등교', from: '08:00', to: '09:00', ts: 'morning', slots: ['calendar', { t: 'site', u: 'https://secret.example/x' }, 'weather'], hidden: true }, { id: 'b', name: '내 하루', slots: ['tray'] }]);
ok(!/secret/.test(exp), '사이트 주소는 내보내지 않음');
const im = L.parseImport(exp, { known });
ok(im.ok && im.sets.length === 2 && im.sets[0].slots.join() === 'calendar,weather' && im.sets[0].hidden === true && im.sets[0].from === '08:00' && im.sets[1].name === '내 하루', '왕복');
// 가져오기 검증
ok(!L.parseImport('', {}).ok && !L.parseImport('{oops', {}).ok && !L.parseImport('[]', {}).ok && !L.parseImport('{"kind":"other","sets":[]}', {}).ok, '잘못된 글 거절');
ok(!L.parseImport('x'.repeat(70000), {}).ok, '너무 긴 글 거절');
const bad = JSON.stringify({ kind: 'jm-dayset', v: 1, sets: [{ name: '', slots: [] }, { name: '가'.repeat(13), slots: [] }, 5, { name: '좋아', slots: ['calendar', 'calendar', 'zzz'], from: '8:00', to: 'x', ts: 'hacker', icon: 'e:<' }] });
const ib = L.parseImport(bad, { known });
ok(ib.ok && ib.sets.length === 1 && ib.sets[0].name === '좋아' && ib.sets[0].slots.join() === 'calendar' && ib.sets[0].from === '' && ib.sets[0].ts === '' && ib.sets[0].icon === '' && ib.notes.length >= 4, '잘못된 세트·값은 건너뛰고 알림 ' + ib.notes.join('|'));
ok(!L.parseImport(JSON.stringify({ kind: 'jm-dayset', sets: [{ name: '', slots: [] }] }), {}).ok, '가져올 게 없으면 실패');
const many = JSON.stringify({ kind: 'jm-dayset', v: 1, sets: Array.from({ length: 13 }, (_, i) => ({ name: '하루' + i, slots: ['calendar'] })) });
const im2 = L.parseImport(many, { known }); ok(im2.sets.length === 10 && im2.notes.some(s => /10개/.test(s)), '가져오기도 10개까지');
// 적용: 덧붙이기 / 모두 바꾸기
const cur = Array.from({ length: 8 }, (_, i) => ({ id: 'c' + i, name: '하루' + i, slots: [], remind: { on: true, time: '08:00' } }));
const ad = L.applyImport(cur, im2.sets, 'add', mk);
ok(ad.sets.length === 10 && ad.added === 2 && ad.ignored === 8 && ad.sets.slice(8).every(x => x.remind.on === false), '덧붙이면 10개까지, 넘친 것은 무시');
ok(new Set(ad.sets.map(x => x.name)).size === 10, '덧붙일 때 이름 겹침 해소');
const rp = L.applyImport(cur, im2.sets, 'replace', mk); ok(rp.sets.length === 10 && rp.added === 10 && rp.sets.every(x => /^id/.test(x.id)), '모두 바꾸기');
ok(L.applyImport([], [{ name: '숨김', slots: [], hidden: true }], 'replace', mk).sets[0].hidden !== true, '모두 숨겨지면 첫 세트는 보이게');
// uniqName
ok(L.uniqName('아침', ['아침']) === '아침 2' && L.uniqName('아침', ['x']) === '아침' && L.uniqName('', []) === '새 하루', 'uniqName');
console.log('dayset logic OK — ' + n + ' checks');
