// 「배봉 소식」 뉴스 전광판 순수 함수 점검: node weather/test/school/news-board.test.mjs  (js/news-board.js 의 JMNewsBoardCore)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const ROOT = new URL('../../', import.meta.url).pathname;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m); n++; };
const C = require('../../js/news-board.js');
eq(C.MODES, ['flow', 'slide'], '보기 두 가지');
eq([C.cleanMode('slide'), C.cleanMode('x'), C.cleanMode('x', 'slide'), C.cleanMode(undefined, 'nope')], ['slide', 'flow', 'slide', 'flow'], '모드 정리');
eq(C.clockText(new Date(2026, 11, 8, 0, 5)), '오전 12:05', '자정'); eq(C.clockText(new Date(2026, 11, 8, 12, 0)), '오후 12:00', '정오');
eq(C.clockText(new Date(2026, 11, 8, 21, 7)), '오후 9:07', '밤'); eq(C.dateText(new Date(2026, 11, 8)), '12월 8일 (화)', '날짜');
const date = [{ text: '오늘은 12월 8일 화요일이에요', teacher: false }];
eq(C.decorate(date, '안내').map(x => x.text), ['오늘은 12월 8일 화요일이에요', '안내'], '날짜 한 줄 → 안내 더함');
eq(C.decorate(['오늘은 12월 8일 화요일이에요'], '안내').length, 2, '문자열 한 줄도');
eq(C.decorate(date.concat([{ text: '내일은 체육대회가 있어요' }]), '안내').length, 2, '소식 있으면 그대로');
eq(C.decorate([{ text: '오늘 체육대회가 있어요' }], '안내').length, 1, '소식 한 건뿐이면 그대로');
eq(C.decorate(date, ''), date, '안내 없으면 그대로');
ok(C.decorate(null, 'x') === null, 'null 안전');
eq([C.fitFont(38, 20, s => s > 30), C.fitFont(38, 20, () => false), C.fitFont(38, 20, () => true)], [30, 38, 20], '글자 크기 줄이기');
eq(C.dateShort(new Date(2026, 11, 8)), '12/8(화)', '좁은 판 날짜'); eq(C.clockLines(new Date(2026, 11, 8, 12, 0)), ['오후', '12:00'], '좁은 판 시계');
eq([C.next(0, 3), C.next(2, 3), C.next(0, 0)], [1, 0, 0], '다음 칸');
// 학교 프로필: 배봉만 newsBoard, 정문은 없음
const load = (id) => { const c = { window: {} }; vm.runInNewContext(readFileSync(ROOT + 'schools/' + id + '.js', 'utf8'), c); return c.window.JM_SCHOOLS[id]; };
eq(load('baebong').newsBoard, { name: '배봉 소식', style: 'wall', rect: { x: 8, y: 386, w: 100, h: 356 }, hideNeon: true, mode: 'flow' }, '배봉 프로필 newsBoard');
ok(load('jeongmun').newsBoard === undefined, '정문 프로필에는 newsBoard 없음');
console.log('news-board: ' + n + ' 통과');
