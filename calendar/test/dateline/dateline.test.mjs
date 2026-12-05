// 질문 화면 맨 위 날짜 한 줄 점검: node calendar/test/dateline/dateline.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../../js/data.js');
const D = window.JMCalData;
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const L = (y, m, d) => D.dateLine(new Date(y, m - 1, d));
eq(L(2026, 12, 5).text, '오늘 12월 5일 토요일', '두 자리 월 · 한 자리 일');
eq(L(2025, 10, 9).text, '오늘 10월 9일 목요일', '10/9 목');
eq(L(2026, 1, 1).text, '오늘 1월 1일 목요일', '한 자리 월·일');
eq(L(2026, 12, 31).text, '오늘 12월 31일 목요일', '12/31');
eq(L(2027, 1, 1).text, '오늘 1월 1일 금요일', '12/31 다음 날 1/1');
eq(L(2026, 11, 22).text, '오늘 11월 22일 일요일', '두 자리 월·일 · 일요일');
eq(L(2026, 12, 5).say, '오늘은 12월 5일 토요일이에요.', '읽어 주는 말');
eq([L(2026, 12, 5).m, L(2026, 12, 5).d, L(2026, 12, 5).w], ['12월', '5일', '토요일'], '부분');
eq(D.settings().lineMode, 'always', '기본 강조: 문제마다');
console.log('dateline unit OK (' + n + ')');
