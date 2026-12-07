// node special/test/core.test.js — 특수학급 시간표 순수 로직 시험
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../js/core.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m); n++; };

// 시정표(배봉초 학년군 low/high 흉내) — 4교시·점심 자리가 달라요
const mk = (rows) => rows.map(([f, t, label, kind]) => { const m = /^(\d+)교시$/.exec(label); const toMin = (x) => +x.split(':')[0] * 60 + +x.split(':')[1]; return { kind: kind || 'class', period: m ? +m[1] : null, label, start: f, end: t, startMin: toMin(f), endMin: toMin(t) }; });
const LOW = mk([['08:50', '09:00', '등교', 'arrive'], ['09:00', '09:40', '1교시'], ['09:50', '10:30', '2교시'], ['10:40', '11:20', '3교시'], ['11:20', '12:10', '점심시간', 'lunch'], ['12:10', '12:50', '4교시'], ['13:00', '13:40', '5교시'], ['13:50', '14:30', '6교시']]);
const HIGH = mk([['08:50', '09:00', '등교', 'arrive'], ['09:00', '09:40', '1교시'], ['09:50', '10:30', '2교시'], ['10:40', '11:20', '3교시'], ['11:30', '12:10', '4교시'], ['12:10', '13:00', '점심시간', 'lunch'], ['13:00', '13:40', '5교시'], ['13:50', '14:30', '6교시']]);
const mm = (h, m) => h * 60 + m;

// ── 1) 처음 상태·저장 칸 이름
let st = C.defaultState();
eq(st.classes.map((c) => c.name), ['특수학급 1', '특수학급 2'], '학급 2개');
ok(st.classes.every((c) => c.cap === 6) && st.periods === 6 && st.students.length === 0, '정원 6·6교시·학생 없음');
eq(C.storageKey('baebong', 'state'), 'jm.sp.baebong.state', '저장 칸 접두어');
eq(C.storageKey('', 'photo.s1'), 'jm.sp.jeongmun.photo.s1', '학교 없으면 정문');

// ── 2) 학생 추가·삭제·별칭
let r = C.addStudent(st, 'sp1', '');
ok(r.ok && r.student.alias === '' && C.displayName(st, r.student) === '친구1' && r.student.sc === 'sp1' && r.student.home === null, '별칭이 비면 「친구1」로 보임');
ok(C.addStudent(st, 'sp1', '  하늘   이 ').student.alias === '하늘 이', '공백 정리');
ok(C.addStudent(st, 'sp1', '아주아주긴별칭이름입니다').student.alias.length === 8, '별칭 8글자까지');
ok(C.addStudent(st, 'sp1', 'data:image/png;base64,AAAA').student.alias === '', '그림 글자는 별칭이 될 수 없음 → 비어서 자동 이름');
ok(C.addStudent(st, 'sp1', 'https://x.y/a.png').student.alias === '', '주소 글자도 별칭 불가');
eq(C.addStudent(st, 'sp1', '<b>나</b>').student.alias, 'b나/b', '꺾쇠 제거');
eq(C.addStudent(st, 'sp1', '일곱째'), { ok: false, reason: 'full' }, '한 학급 카드는 6칸까지');
eq(C.addStudent(st, 'nope', 'x'), { ok: false, reason: 'noclass' }, '없는 학급');
ok(C.studentsOf(st, 'sp1').length === 6 && C.cardsFree(st, 'sp1') === 0 && C.cardsFree(st, 'sp2') === 6, '카드 남은 칸');
const ids = st.students.map((s) => s.id); ok(new Set(ids).size === 6, '학생 번호는 서로 달라요');
ok(C.removeStudent(st, ids[0]) && C.studentsOf(st, 'sp1').length === 5, '삭제');
ok(!C.removeStudent(st, 'zzz'), '없는 학생 삭제는 거짓');
const reuse = C.addStudent(st, 'sp1', '새친구'); ok(reuse.ok && !ids.includes(reuse.student.id), '삭제한 번호를 다시 쓰지 않아요');
ok(C.setAlias(st, reuse.student.id, '바꿈') && C.studentById(st, reuse.student.id).alias === '바꿈', '별칭 바꾸기');
ok(C.setAlias(st, reuse.student.id, '   ') && C.studentById(st, reuse.student.id).alias === '' && /^친구\d+$/.test(C.displayName(st, C.studentById(st, reuse.student.id))), '빈 별칭 → 「친구N」');
C.setHome(st, reuse.student.id, 3, 2); eq(C.displayName(st, C.studentById(st, reuse.student.id)), '3학년 2반', '빈 별칭 + 원적학급 → 「3학년 2반」');
C.setAlias(st, reuse.student.id, '하늘이'); eq(C.displayName(st, C.studentById(st, reuse.student.id)), '하늘이', '별칭이 있으면 별칭');
C.setAlias(st, reuse.student.id, '   '); C.setHome(st, reuse.student.id, null);
// 실명처럼 보이는 입력 알아보기(안내만, 막지 않음)
['김민수', '이서', '박지후', '최하윤'].forEach((t) => ok(C.looksLikeRealName(t), '실명 꼴 안내: ' + t));
['3번', '친구1', '1반', '별이', '토끼', 'A반', '민', '김민수정이야', '', '12', '3학년 2반'].forEach((t) => ok(!C.looksLikeRealName(t), '안내 안 함: ' + t));
ok(C.setAlias(st, reuse.student.id, '김민수') && C.studentById(st, reuse.student.id).alias === '김민수', '실명 꼴이어도 막지는 않아요');
C.setAlias(st, reuse.student.id, '새친구');
ok(C.setChar(st, reuse.student.id, 3) && !C.setChar(st, reuse.student.id, 10), '캐릭터 번호 0~9');

// ── 3) 원적학급
st = C.defaultState();
const a = C.addStudent(st, 'sp1', '가').student, b = C.addStudent(st, 'sp2', '나').student;
ok(C.setHome(st, a.id, 3, 2) && C.homeLabel(a) === '3학년 2반', '3학년 2반');
ok(!C.setHome(st, a.id, 7, 1) && !C.setHome(st, a.id, 3, 0) && !C.setHome(st, a.id, 'x', 'y'), '범위 밖 거부');
ok(C.homeLabel(a) === '3학년 2반', '거부하면 그대로');
ok(C.setHome(st, a.id, null) && C.homeLabel(a) === '', '지우기');
C.setHome(st, a.id, 3, 2);
eq(C.whereName(st, a.id, 'g'), '3학년 2반', '일반학급 이름 = 원적학급');
eq(C.whereName(st, b.id, 'g'), '일반학급', '원적학급 없으면 일반학급');
eq(C.whereName(st, a.id, 'sp2'), '특수학급 2', '특수학급 이름');
eq([C.shapeOf(st, 'g'), C.shapeOf(st, 'sp1'), C.shapeOf(st, 'sp2')], ['square', 'circle', 'triangle'], '모양(색만으로 구분하지 않음)');
eq([C.shortName(st, 'g'), C.shortName(st, 'sp1'), C.shortName(st, 'sp2')], ['일반', '특수1', '특수2'], '짧은 글자');

// ── 4) 칸 선택(기본 일반, 한 칸에 하나)
eq(C.cellOf(st, a.id, 1, 1), 'g', '기본은 일반학급');
ok(C.setCell(st, a.id, 1, 1, 'sp1') && C.cellOf(st, a.id, 1, 1) === 'sp1', '특수1로');
ok(C.setCell(st, a.id, 1, 1, 'sp2') && C.cellOf(st, a.id, 1, 1) === 'sp2', '같은 칸을 특수2로 → 덮어씀(동시에 둘은 불가)');
ok(Object.keys(a.pat).length === 1, '저장은 바꾼 칸만');
ok(C.setCell(st, a.id, 1, 1, 'g') && Object.keys(a.pat).length === 0, '일반으로 되돌리면 저장에서 사라짐');
ok(!C.setCell(st, a.id, 6, 1, 'sp1') && !C.setCell(st, a.id, 0, 1, 'sp1') && !C.setCell(st, a.id, 1, 8, 'sp1') && !C.setCell(st, a.id, 1, 0, 'sp1'), '요일·교시 범위');
ok(!C.setCell(st, a.id, 1, 1, 'sp9') && !C.setCell(st, 'nobody', 1, 1, 'sp1'), '없는 학급·학생');
C.toggleCell(st, a.id, 2, 3, 'sp1'); eq(C.cellOf(st, a.id, 2, 3), 'sp1', '붓 한 번');
C.toggleCell(st, a.id, 2, 3, 'sp1'); eq(C.cellOf(st, a.id, 2, 3), 'g', '붓 두 번 = 되돌리기');
eq(C.setRow(st, a.id, 2, 'sp1'), 5, '한 행(교시) 전체');
eq(C.setCol(st, a.id, 3, 'sp2'), 6, '한 열(요일) 전체(6교시)');
eq(C.countSpecial(st, a.id), 10, '특수 칸 수(5+6, 겹친 1칸은 한 번)');
C.clearPattern(st, a.id); eq(C.countSpecial(st, a.id), 0, '모두 일반으로');
const wk = C.studentWeek(st, a.id); ok(wk.length === 5 && wk.every((d) => d.length === 6 && d.every((x) => x === 'g')), '한 주 5×6');
// 교시 7
ok(C.setPeriods(st, 7) && !C.setPeriods(st, 8) && st.periods === 7, '7교시 옵션');
eq(C.setCol(st, a.id, 1, 'sp1'), 7, '7교시면 열 전체 7칸');
ok(C.studentWeek(st, a.id)[0].length === 7, '한 주 5×7');
ok(C.setCell(st, a.id, 5, 7, 'sp1'), '7교시 칸 선택');
C.setPeriods(st, 6); eq(C.studentWeek(st, a.id)[0].length, 6, '6교시로 줄여도 7교시 선택은 보관(보이지 않음)');
ok(a.pat['5-7'] === 'sp1', '보관된 7교시 선택');
C.clearPattern(st, a.id);

// ── 5) 학급 이름·정원
ok(C.renameClass(st, 'sp1', '  사랑반 ') && st.classes[0].name === '사랑반', '학급 이름');
ok(C.renameClass(st, 'sp1', '   ') && st.classes[0].name === '특수학급 1', '빈 이름은 기본 이름');
ok(C.renameClass(st, 'sp2', '열글자를넘는아주긴학급이름') && Array.from(st.classes[1].name).length === 10, '학급 이름 10글자');
ok(!C.renameClass(st, 'nope', 'x'), '없는 학급');
C.renameClass(st, 'sp1', '특수학급 1'); C.renameClass(st, 'sp2', '특수학급 2');
ok(C.setCap(st, 'sp1', 4) && st.classes[0].cap === 4 && !C.setCap(st, 'sp1', 0) && !C.setCap(st, 'sp1', 13) && !C.setCap(st, 'sp1', 1.5), '정원 1~12');
C.setCap(st, 'sp1', 6);

// ── 6) 종합표: 1명·6명·7명·두 학급
function fresh(nSp1, nSp2) {
  const s = C.defaultState();
  for (let i = 0; i < nSp1; i++) C.addStudent(s, 'sp1', '가' + i);
  for (let i = 0; i < nSp2; i++) C.addStudent(s, 'sp2', '나' + i);
  return s;
}
let s1 = fresh(1, 0);
C.setCell(s1, s1.students[0].id, 1, 1, 'sp1');
let sm = C.summary(s1, 'sp1');
ok(sm.cells.length === 5 && sm.cells[0].length === 6, '종합표 5×6');
eq(sm.cells[0][0].count, 1, '1명'); ok(!sm.cells[0][0].over && sm.over === 0, '1명은 경고 없음');
eq(sm.cells[0][1].count, 0, '다른 칸은 0명');
eq(C.summary(s1, 'sp2').cells[0][0].count, 0, '다른 학급에는 0명');
ok(C.summary(s1, 'nope') === null, '없는 학급은 null');
eq(C.warnings(s1), [], '경고 없음');

let s6 = fresh(6, 0);
s6.students.forEach((s) => C.setCell(s6, s.id, 2, 3, 'sp1'));
sm = C.summary(s6, 'sp1'); eq(sm.cells[1][2].count, 6, '6명'); ok(!sm.cells[1][2].over && C.warnings(s6).length === 0, '6명은 경고 없음(정원 6)');

let s7 = fresh(6, 1);
s7.students.forEach((s) => C.setCell(s7, s.id, 2, 3, 'sp1'));      // 특수1 6명 + 특수2 소속 1명 = 7명
sm = C.summary(s7, 'sp1'); eq(sm.cells[1][2].count, 7, '7명'); ok(sm.cells[1][2].over && sm.over === 1, '7명은 빨간 경고');
eq(C.warnings(s7), [{ classId: 'sp1', name: '특수학급 1', day: 2, period: 3, count: 7, cap: 6 }], '경고 목록');
ok(!C.summary(s7, 'sp2').cells[1][2].over, '다른 학급은 경고 없음');
C.setCap(s7, 'sp1', 8); ok(C.warnings(s7).length === 0, '정원을 8로 늘리면 경고 없음');
C.setCap(s7, 'sp1', 5); eq(C.warnings(s7).length, 1, '정원 5, 7명 → 경고'); eq(C.warnings(s7)[0].cap, 5, '경고에 정원 표시');

let s2c = fresh(3, 3);
s2c.students.forEach((s, i) => { C.setCell(s2c, s.id, 1, 1, i < 3 ? 'sp1' : 'sp2'); C.setCell(s2c, s.id, 1, 2, i % 2 ? 'sp1' : 'sp2'); });
eq(C.summary(s2c, 'sp1').cells[0][0].count, 3, '두 학급 — 특수1 3명'); eq(C.summary(s2c, 'sp2').cells[0][0].count, 3, '특수2 3명');
eq(C.summary(s2c, 'sp1').cells[0][1].count + C.summary(s2c, 'sp2').cells[0][1].count, 6, '같은 칸에서 두 학급 합이 학생 수(한 학생은 한 학급에만)');
eq(C.conflicts(s2c), [], '한 학생이 한 칸에 두 학급: 없음');
// 한 학생이 같은 칸에 두 학급 — 구조상 불가: 바꾸면 덮어쓰기
const one = s2c.students[0]; C.setCell(s2c, one.id, 1, 1, 'sp2');
eq(C.summary(s2c, 'sp1').cells[0][0].count, 2, '옮기면 이전 학급에서 빠짐'); eq(C.summary(s2c, 'sp2').cells[0][0].count, 4, '새 학급에 들어감');
eq(C.conflicts(s2c), [], '옮긴 뒤에도 충돌 없음');
// 사람 순서·ids
ok(C.summary(s2c, 'sp2').cells[0][0].ids.includes(one.id), '종합표 칸에 학생 번호');
// 교시 7
const s7p = fresh(2, 0); C.setPeriods(s7p, 7); C.setCell(s7p, s7p.students[0].id, 4, 7, 'sp1');
ok(C.summary(s7p, 'sp1').cells[3].length === 7 && C.summary(s7p, 'sp1').cells[3][6].count === 1, '7교시 종합표');
// 일반 칸 학생은 종합표에 안 보임
const sg = fresh(2, 0); eq(C.summary(sg, 'sp1').cells.flat().reduce((m, x) => m + x.count, 0), 0, '일반학급 칸은 종합표에 안 보여요');
// 삭제하면 종합표에서도 사라짐
C.removeStudent(s6, s6.students[0].id); eq(C.summary(s6, 'sp1').cells[1][2].count, 5, '삭제 반영');
// 학급 id 가 정리된 뒤 없는 학급을 가리키는 선택은 일반학급
const odd = fresh(1, 0); odd.students[0].pat['1-1'] = 'ghost'; eq(C.cellOf(odd, odd.students[0].id, 1, 1), 'g', '없는 학급 선택은 일반학급으로 봄');

// ── 7) 하루 줄·지금/다음
const stu = fresh(1, 0).students; const dd = C.defaultState(); const q = C.addStudent(dd, 'sp1', '하나').student; C.setHome(dd, q.id, 3, 2);
C.setCell(dd, q.id, 1, 1, 'sp1'); C.setCell(dd, q.id, 1, 4, 'sp2');
let list = C.dayList(dd, q.id, 1, LOW);
eq(list.map((x) => x.kind === 'lunch' ? '점심' : x.period + ':' + x.where), ['1:sp1', '2:g', '3:g', '점심', '4:sp2', '5:g', '6:g'], '낮은 학년 하루 줄(점심 3교시 뒤)');
list = C.dayList(dd, q.id, 1, HIGH);
eq(list.map((x) => x.kind === 'lunch' ? '점심' : x.period), [1, 2, 3, 4, '점심', 5, 6], '높은 학년 하루 줄(점심 4교시 뒤)');
eq(C.dayList(dd, q.id, 1, LOW, { lastPeriod: 5 }).filter((x) => x.kind === 'class').length, 5, '그날 마지막 교시까지만');
let nn = C.findNowNext(C.dayList(dd, q.id, 1, LOW), mm(9, 10));
eq([nn.phase, nn.now.period, nn.next.period, nn.now.where, nn.next.where], ['class', 1, 2, 'sp1', 'g'], '1교시 중: 지금 특수1, 다음 일반');
nn = C.findNowNext(list = C.dayList(dd, q.id, 1, LOW), mm(9, 45)); eq([nn.phase, nn.now, nn.next.period], ['break', null, 2], '쉬는 시간');
nn = C.findNowNext(list, mm(11, 30)); eq([nn.phase, nn.now.kind, nn.next.period], ['lunch', 'lunch', 4], '점심시간');
nn = C.findNowNext(list, mm(8, 0)); eq([nn.phase, nn.next.period], ['before', 1], '수업 전');
nn = C.findNowNext(list, mm(14, 40)); eq([nn.phase, nn.next], ['after', null], '수업 끝');
nn = C.findNowNext(list, mm(14, 29)); eq([nn.phase, nn.now.period, nn.next], ['class', 6, null], '마지막 교시: 다음 없음');
eq(C.findNowNext([], 600).phase, 'empty', '빈 하루');
const bellFor = (d) => LOW;
eq(C.nextDayFirst(dd, q.id, 5, bellFor).day, 1, '금요일 끝 → 월요일 1교시'); eq(C.nextDayFirst(dd, q.id, 5, bellFor).offset, 3, '3일 뒤');
eq(C.nextDayFirst(dd, q.id, 1, bellFor).day, 2, '월 → 화');
eq(C.nextDayFirst(dd, q.id, 6, bellFor).day, 1, '토요일 → 월요일'); eq(C.nextDayFirst(dd, q.id, 7, bellFor).offset, 1, '일요일 → 다음날');
eq(C.nextDayFirst(dd, q.id, 1, () => []), null, '시정표 없으면 null');

// ── 8) 저장·정리(normalize)
st = fresh(2, 1); C.setHome(st, st.students[0].id, 4, 3); C.setCell(st, st.students[0].id, 3, 2, 'sp2'); C.renameClass(st, 'sp1', '사랑반');
const back = C.parseStored(C.serialize(st)); eq(back, st, '저장 → 읽기 같음');
eq(C.parseStored('{깨짐'), C.defaultState(), '깨진 저장 글 → 처음 상태');
eq(C.parseStored(''), C.defaultState(), '빈 저장 글'); eq(C.parseStored(null), C.defaultState(), 'null');
eq(C.parseStored('[]'), C.defaultState(), '배열');
ok(C.normalize(null).ok === false && C.normalize('x').ok === false && C.normalize([]).ok === false, '이상한 값 거부');
let bad = C.normalize({ periods: 9, classes: [{ id: 'A B', name: 'x' }, { id: 'ok1', name: 'x'.repeat(30), cap: 99 }], students: [{ id: 'bad' }, null, 5, { id: 's1', alias: '', sc: 'ghost', ch: 77, home: { grade: 9, classNo: 1 }, pat: { '1-1': 'ok1', '9-9': 'ok1', '1-2': 'ghost', '2-1': 'g' } }, { id: 's1', alias: '같은번호' }] });
ok(bad.ok, '정리됨'); eq(bad.state.periods, 6, '교시 9 → 6'); eq(bad.state.classes.map((c) => c.id), ['ok1'], '나쁜 학급 id 버림');
eq(bad.state.classes[0].cap, 6, '정원 99 → 6'); eq(Array.from(bad.state.classes[0].name).length, 10, '학급 이름 10글자');
eq(bad.state.students.length, 1, '나쁜 학생·같은 번호 버림'); eq(bad.dropped.students, 4, '버린 학생 수');
eq(bad.state.students[0].sc, 'ok1', '없는 학급 → 첫 학급'); eq(bad.state.students[0].home, null, '이상한 원적학급 버림'); eq(bad.state.students[0].ch, 0, '이상한 캐릭터 → 0');
eq(bad.state.students[0].pat, { '1-1': 'ok1' }, '이상한 칸 선택 버림'); eq(bad.dropped.cells, 3, '버린 칸 수(9-9·없는 학급·g)');
eq(bad.state.students[0].alias, '', '빈 별칭은 빈 채로(화면에서 자동 이름)');
// 7명 넣어 오면 학급당 6명만
const seven = { classes: [{ id: 'sp1', name: 'a' }], students: Array.from({ length: 7 }, (_, i) => ({ id: 's' + (i + 1), alias: 'x' + i, sc: 'sp1' })) };
let nr = C.normalize(seven); eq(nr.state.students.length, 6, '한 학급 카드 7명 → 6명'); eq(nr.dropped.students, 1, '넘친 1명');
ok(C.normalize({ classes: Array.from({ length: 9 }, (_, i) => ({ id: 'c' + i, name: 'c' })) }).state.classes.length === 4, '학급은 4개까지');
ok(C.normalize({}).ok && C.normalize({}).state.classes.length === 2, '빈 객체 → 처음 상태');
// 새 번호가 겹치지 않음
const ns = C.normalize({ students: [{ id: 's7', alias: 'a', sc: 'sp1' }] }).state; const na = C.addStudent(ns, 'sp1', 'b'); ok(na.student.id !== 's7' && +na.student.id.slice(1) > 7, '가져온 뒤 새 번호는 겹치지 않음');

// ── 9) 내보내기: 사진 칸 자체가 없음 · 실명 칸 제외
const photoState = C.defaultState(); const ps = C.addStudent(photoState, 'sp1', '시험친구').student;
ps.photo = 'data:image/jpeg;base64,/9j/AAAA'; ps.image = 'x'; ps.name = '가나다'; ps.realName = '라마바'; C.setCell(photoState, ps.id, 1, 1, 'sp1'); C.setHome(photoState, ps.id, 3, 2);
const exp = C.exportSettings(photoState, { school: 'baebong', at: '2026-12-07T00:00:00Z' });
ok(!/data:image|base64|photo|image|picture|avatar|가나다|라마바|realName/i.test(exp), '내보내기에 사진·실명·이름 칸 없음');
eq(Object.keys(JSON.parse(exp).students[0]).sort(), ['alias', 'ch', 'home', 'id', 'pat', 'sc'], '내보낸 학생 칸은 여섯 가지뿐');
ok(!/data:image|base64/.test(C.serialize(photoState)) && !('photo' in C.parseStored(C.serialize(photoState)).students[0]), '저장 글(state)에도 사진 칸 없음');
ok(C.containsPhoto === undefined, '사진 검사 함수는 없어졌어요');
// 옛 사진 저장 칸 이름 알아보기(앱을 열 때 지움)
['jm.sp.baebong.photo.s1', 'jm.sp.jeongmun.photo.s12', 'jm.sch.baebong:jm.sp.baebong.photo.s3', 'jm.sp.x.photo'].forEach((k) => ok(C.isLegacyPhotoKey(k), '옛 사진 칸 ' + k));
['jm.sp.baebong.state', 'jm.sp.baebong.ui', 'jm.sch.baebong:jm.sp.baebong.state', 'photos.json', 'jm.sp.baebong.photographer', '', null].forEach((k) => ok(!C.isLegacyPhotoKey(k), '지우면 안 되는 칸 ' + k));
// 별칭에 그림 글자를 억지로 넣은 상태 → 정리에서 막힘
const sneaky = C.defaultState(); C.addStudent(sneaky, 'sp1', 'x').student.alias = 'data:image/png;base64,AAA';
ok(!/data:image/.test(C.exportSettings(sneaky)), '별칭에 숨긴 그림 글자는 정리돼서 내보내기에 안 나감');
const sn2 = C.defaultState(); sn2.classes[0].name = 'data:image/png;base64,AAA'; ok(!/data:image/.test(C.exportSettings(sn2)), '학급 이름에 숨긴 그림 글자도 정리');
// 사진 칸이 들어 있는 옛 파일을 가져와도 사진은 버려짐
const oldFile = JSON.stringify({ kind: 'jm-special-settings', v: 1, students: [{ id: 's1', alias: '옛친구', sc: 'sp1', photo: 'data:image/jpeg;base64,AAAA', image: 'data:image/png;base64,BBB' }] });
const oi = C.importSettings(oldFile); ok(oi.ok && !/data:image|photo|image/i.test(JSON.stringify(oi.state)), '옛 파일의 사진 칸은 가져오지 않고 버려요');
// 가져오기
const imp = C.importSettings(exp); ok(imp.ok && imp.counts.students === 1 && imp.counts.cells === 1, '가져오기 성공'); eq(imp.state.students[0].alias, '시험친구', '별칭 복원');
eq(C.cellOf(imp.state, imp.state.students[0].id, 1, 1), 'sp1', '선택 복원'); eq(imp.state.students[0].home, { grade: 3, classNo: 2 }, '원적학급 복원');
// 잘못된 가져오기
['', '   ', '{깨짐', 'null', '[]', '123', '"글"', '{}', '{"kind":"other"}', '<html>'].forEach((t) => { const x = C.importSettings(t); ok(x.ok === false && typeof x.error === 'string' && x.error.length > 0, '잘못된 가져오기 거부: ' + JSON.stringify(t).slice(0, 30)); });
eq(C.importSettings(undefined).ok, false, 'undefined 거부');
const dimg = C.importSettings('{"kind":"jm-special-settings","students":[{"id":"s1","alias":"data:image/png;base64,AAA"}]}'); ok(dimg.ok && dimg.state.students[0].alias === '' && C.displayName(dimg.state, dimg.state.students[0]) === '친구1', '별칭 자리의 그림 글자는 비워져 「친구1」로 보여요');
const mixed = C.importSettings(JSON.stringify({ kind: 'jm-special-settings', v: 1, periods: 7, classes: [{ id: 'sp1', name: '가', cap: 4 }], students: [{ id: 's1', alias: '일', sc: 'sp1', pat: { '1-7': 'sp1', '1-8': 'sp1' } }] }));
ok(mixed.ok && mixed.state.periods === 7 && mixed.dropped.cells === 1 && mixed.counts.cells === 1, '일부만 맞아도 맞는 것만 가져오고 틀린 칸 수를 알려 줌');
// 내보내기 → 가져오기 → 내보내기 같음
const e1 = C.exportSettings(st, { at: 'T', school: 'x' }), e2 = C.exportSettings(C.importSettings(e1).state, { at: 'T', school: 'x' }); eq(e1, e2, '내보내기-가져오기-내보내기 같음');

// ── 10) 파일 점검: 화면 코드에 학생 정보를 밖으로 보내는 코드가 없는가
const dir = path.join(__dirname, '..');
const appSrc = fs.readFileSync(path.join(dir, 'js', 'app.js'), 'utf8');
ok(!/sendBeacon|XMLHttpRequest|WebSocket|navigator\.share|mailto:/.test(appSrc), 'app.js 에 학생 정보를 보내는 코드 없음');
const fetches = appSrc.match(/\bfetch\s*\(/g) || []; ok(fetches.length === 0, 'app.js 는 직접 fetch 를 쓰지 않아요(나이스는 timetable-core 만)');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
ok(!/usage-log|tray-link|googleapis|script\.google|firebase/i.test(html.replace(/fonts\.googleapis\.com/g, '')), 'index.html 에 사용 기록·외부 서버 없음');
ok(/이름 대신 별칭\(또는 번호\)만 써 주세요\. 이 컴퓨터 안에만 저장돼요/.test(appSrc), '별칭 안내 문구');
ok(!/FileReader|type = 'file'[^;]*image|getContext\(|toDataURL|createObjectURL\(file|capture=|photoIn|pick-photo/.test(appSrc) && !/type="file"/.test(html), 'app.js·index.html 에 사진 올리기·canvas 축소 코드 없음');
ok(!/사진은 이 컴퓨터에만 저장돼요/.test(html + appSrc), '옛 사진 안내 문구 없음');
eq(fs.readFileSync(path.join(dir, 'js', 'core.js'), 'utf8').match(/function\s+\w*[Pp]hoto\w*/g), ['function isLegacyPhotoKey'], 'core.js 에 사진 함수는 옛 칸 이름 알아보기뿐');
ok((appSrc.match(/\.alias\b/g) || []).length === 2, 'app.js 는 입력 칸(값·경고 판정) 말고는 별칭을 직접 쓰지 않고 displayName(nm)으로만 보여 줘요(카드·종합표·오늘 보기·인쇄 같은 규칙)');
const allSrc = appSrc + fs.readFileSync(path.join(dir, 'js', 'core.js'), 'utf8');
ok(!/localStorage[^;]*photo|setPhoto|getPhoto|resizeToDataURL/.test(allSrc.replace(/purgeLegacyPhotos/g, '')), '사진을 저장·읽는 코드 없음');
const cs = fs.readFileSync(path.join(dir, 'css', 'special.css'), 'utf8'); ok(!/\.av img/.test(cs), 'css 에 사진 표시 규칙 없음');

console.log('special core.test.js: ' + n + '개 통과');
