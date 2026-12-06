// node weather/test/timetable/activity.test.mjs — 시간표 활동 순수 계산(js/tt-activity-logic.js) 점검
import * as L from '../../js/tt-activity-logic.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const mk = (kind, period, subject, s, e, name) => ({ kind, period, subject, startMin: s, endMin: e, name: name || (kind === 'class' ? period + '교시' : kind) });
const DAY = [mk('arrive', null, '', 520, 540, '등교·조회'), mk('class', 1, '자립생활', 540, 580), mk('class', 2, '즐거운생활', 590, 630), mk('class', 3, '슬기로운생활', 640, 680), mk('lunch', null, '', 680, 730, '점심'), mk('class', 4, '수학', 730, 770), mk('leave', null, '', 870, 900, '하교')];
const at = (h, m) => new Date(2026, 11, 2, h, m);
const seq = (f) => { let s = 7; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };

// 재료
ok(L.material(DAY, 'day').length === 7, 'day 재료는 전부');
ok(L.material(DAY, 'tt').map(L.nameOf).join('|') === '1교시 자립생활|2교시 즐거운생활|3교시 슬기로운생활|점심|4교시 수학', 'tt 재료는 교시·점심만 ' + L.material(DAY, 'tt').map(L.nameOf));
// 지금 어디
const T = L.material(DAY, 'tt'), D = L.material(DAY, 'day');
ok(L.focusFor(D, at(8, 30)).mode === 'first' && L.focusFor(D, at(8, 30)).index === 0, '08:30 수업 전 → 첫 칸');
ok(L.focusFor(T, at(8, 30)).mode === 'first', '08:30 시간표 → 첫 칸');
let f = L.focusFor(D, at(10, 30)); ok(f.mode === 'next' && D[f.index].period === 3, '10:30 쉬는 시간 → 다음은 3교시');
f = L.focusFor(D, at(9, 10)); ok(f.mode === 'now' && D[f.index].period === 1, '09:10 → 지금 1교시');
f = L.focusFor(D, at(11, 50)); ok(f.mode === 'now' && D[f.index].kind === 'lunch', '11:50 → 지금 점심 ' + JSON.stringify(f));
f = L.focusFor(D, at(13, 30)); ok(f.mode === 'next' && D[f.index].kind === 'leave', '13:30 하루 일과 → 다음은 하교');
f = L.focusFor(T, at(13, 30)); ok(f.mode === 'tomorrow', '13:30 시간표 → 수업 끝');
f = L.focusFor(D, at(15, 0)); ok(f.mode === 'tomorrow', '15:00 → 끝');
f = L.focusFor(D, at(10, 30), '주말'); ok(f.mode === 'nextday' && f.index === 0, '쉬는 날 → 다음 학교 가는 날');
ok(L.focusFor([], at(9, 0)).mode === 'none', '빈 재료 → none');
// 한 줄
const nd = new Date(2026, 11, 7);
ok(L.stimulusLine(L.focusFor(D, at(9, 10)), D, at(9, 10), at(9, 10)) === '오늘 12월 2일 수요일 · 지금 1교시 자립생활', '한 줄(지금)');
ok(L.stimulusLine(L.focusFor(D, at(10, 30)), D, at(10, 30), at(10, 30)) === '오늘 12월 2일 수요일 · 쉬는 시간 · 다음은 3교시 슬기로운생활', '한 줄(쉬는 시간)');
ok(L.stimulusLine({ mode: 'nextday', index: 0 }, D, new Date(2026, 11, 5, 10, 0), nd) === '오늘 12월 5일 토요일 · 쉬는 날 → 다음 학교 가는 날 12월 7일 월요일', '한 줄(토요일)');
// 오전·점심·오후
ok(D.map((_, i) => L.partOf(D, i)).join() === 'am,am,am,am,noon,pm,pm', '오전/점심/오후 ' + D.map((_, i) => L.partOf(D, i)));
ok(L.partOf([mk('class', 1, 'a', 540, 580), mk('class', 5, 'b', 800, 840)], 1) === 'pm', '점심 칸 없으면 12시 기준');
// 문제 만들기
for (const lv of [1, 2, 3, 4]) for (const list of [D, T]) {
  const ff = L.focusFor(list, at(10, 30)), rs = L.buildRounds(lv, list, ff, seq());
  ok(rs.length >= 1, `단계 ${lv} 문제 있음`);
  for (const r of rs) {
    if (r.type === 'pick') ok(r.target >= 0 && r.target < list.length, '1단계 정답 칸 범위');
    if (r.type === 'choose') { ok(r.answer === r.cur + 1, '2단계 정답은 지금 다음 칸'); ok(r.options.includes(r.answer) && r.options.length === 2 && r.options[0] !== r.options[1], '2단계 보기 둘(정답 포함·서로 다름)'); }
    if (r.type === 'order') { ok(r.pool.slice().sort().join() === r.order.join(), '3단계 놓을 카드가 빠짐없음'); ok(r.order.join() === list.map((_, i) => i).join(), '3단계 정답은 하루 순서'); }
    if (r.type === 'part') ok(['am', 'noon', 'pm'].includes(r.answer) && r.answer === L.partOf(list, r.target), '4단계 정답은 partOf');
  }
}
const r2 = L.buildRounds(2, D, L.focusFor(D, at(10, 30)), seq()); ok(r2[0].cur === 2 && r2[0].answer === 3, '2단계 첫 문제: 쉬는 시간이면 직전 칸 → 다음 칸');
ok(L.buildRounds(2, D, { mode: 'now', index: D.length - 1 }, seq()).every((r) => r.answer <= D.length - 1), '2단계 마지막 칸에서도 범위 안');
ok(L.buildRounds(1, [D[0]], { mode: 'now', index: 0 }).length === 0, '칸이 하나뿐이면 문제 없음');
// 순서 판정
const od = [0, 1, 2]; ok(L.orderOk(0, 0, od) && !L.orderOk(0, 1, od) && L.orderOk(2, 2, od), '순서 판정');
// 말
ok(L.iy('3교시') === '3교시예요' && L.iy('점심') === '점심이에요' && L.eun('수학') === '수학은' && L.eun('국어') === '국어는', '받침 조사');
ok(L.demoSpeech(2, { cur: 3, answer: 4 }, D, {}) === '지금은 3교시, 슬기로운생활. 다음은 점심이에요.', '시범 말 ' + L.demoSpeech(2, { cur: 3, answer: 4 }, D, {}));
ok(L.clampLevel(0) === 1 && L.clampLevel(9) === 1 && L.clampLevel('3') === 3, '단계 번호 범위');
// 공통 수준 틀(쉬움·보통·어려움) 매핑: 옛 4단계 문제 규칙은 그대로 쓰고 이어받아요 (자세한 시험: test/levelacts/tt-level.test.mjs)
import * as LV from '../../js/tt-level-logic.js';
ok(LV.LEGACY_MAP[1] === 1 && LV.LEGACY_MAP[3] === 2 && LV.LEGACY_MAP[2] === 3 && LV.LEGACY_MAP[4] === 3, '옛 4단계 → 새 3수준');
ok(typeof L.askNow === 'function' && L.askNow({ mode: 'now' }, D) === '지금은 어느 시간일까요?', '지금 질문 말은 옛 것 그대로');
ok(LV.buildQuestion(2, D, L.focusFor(D, at(9, 10)), { pos: 2, k: 0 }, seq()).answer === 'b2', '보통 정답 = 옛 order 정답 번호');
console.log(fails ? 'FAILED ' + fails : 'OK 시간표 활동 계산');
process.exit(fails ? 1 : 0);
