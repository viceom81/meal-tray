// 학교 프로필의 specialClass 모양 검사 시험: node weather/test/flag/flag-profile.test.mjs
//  규칙: 항목이 없거나 모양이 틀리면 기능이 통째로 꺼져요(null). 정문 프로필엔 항목이 없어요. 학교 이름·방 이름은 코드에 없어요.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const W = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = readFileSync(join(W, 'js/flag-unset.js'), 'utf8');
const store = {};
const win = { document: { readyState: 'complete', getElementById: () => null, addEventListener() {}, createElement: () => ({}) }, addEventListener() {}, dispatchEvent() {}, CustomEvent: class {} };
win.setTimeout = () => 0; win.window = win; win.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
vm.createContext(win); vm.runInContext(src, win);
const F = win.JMFlag, cp = (x) => F.cleanProfile(x);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok   ' + m); };

// 좋은 값
let r = cp({ rooms: ['가방', '나방'] });
ok(r && r.rooms.length === 2 && r.def === 6 && r.max === 8, '방 이름만 적으면 기본 6명·최대 8명');
r = cp({ rooms: ['A'], slots: { default: 4, max: 10 } }); ok(r && r.def === 4 && r.max === 10, '기본·최대 지정');
r = cp({ rooms: ['A', 'B'], slots: { max: 5 } }); ok(r && r.def === 5 && r.max === 5, '최대만 5면 기본은 5로 줄여서 인정');
r = cp({ rooms: ['A', 'B'], slots: { byRoom: { B: 3 } } }); ok(r && r.byRoom.B === 3, '방별 기본 인원');
ok(cp({ rooms: ['통합교육실1', '통합교육실2'] }).rooms[1] === '통합교육실2', '한글 방 이름');
// 나쁜 값 → null(꺼짐)
const bad = [
  [undefined, '항목 없음(정문)'], [null, 'null'], [{}, 'rooms 없음'], [{ rooms: [] }, '방 0개'], [{ rooms: 'A' }, 'rooms 가 목록이 아님'],
  [{ rooms: ['A', 'A'] }, '방 이름 중복'], [{ rooms: ['A', ''] }, '빈 이름'], [{ rooms: [' A'] }, '앞뒤 공백'], [{ rooms: [1] }, '이름이 글자가 아님'],
  [{ rooms: ['가나다라마바사아자차카타파'] }, '이름 12자 초과'], [{ rooms: ['<b>'] }, '위험한 글자'], [{ rooms: Array.from({ length: 9 }, (_, i) => 'R' + i) }, '방 9개 초과'],
  [{ rooms: ['A'], slots: { default: 0 } }, '기본 0'], [{ rooms: ['A'], slots: { default: 9 } }, '기본이 최대(8)보다 큼'], [{ rooms: ['A'], slots: { max: 13 } }, '최대가 절대 한도(12) 초과'],
  [{ rooms: ['A'], slots: { max: 0 } }, '최대 0'], [{ rooms: ['A'], slots: { default: 2.5 } }, '소수'], [{ rooms: ['A'], slots: { default: '6' } }, '글자 숫자'],
  [{ rooms: ['A'], slots: [6] }, 'slots 가 목록'], [{ rooms: ['A'], slots: { byRoom: { Z: 3 } } }, '없는 방의 인원'], [{ rooms: ['A'], slots: { byRoom: { A: 99 } } }, '방별 인원 범위 밖'],
  [{ rooms: ['A'], slots: { default: 7, max: 6 } }, '기본 > 최대']
];
bad.forEach(([v, m]) => ok(cp(v) === null, '꺼짐(fail-closed): ' + m));
// 정문·학교 프로필 파일: 정문엔 항목 없음 → 기능 꺼짐
const jm = readFileSync(join(W, 'schools/jeongmun.js'), 'utf8');
ok(!/specialClass/.test(jm), '정문 프로필(schools/jeongmun.js)에 specialClass 없음');
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
// JMBaebongPlate 는 명판 모듈(js/baebong-plate.js)의 전역 이름이에요 — 학교 값(이름·방)이 아니라서 빼고 봐요
ok(!/통합교육실|배봉|baebong|jeongmun/i.test(code.replace(/\bJMBaebongPlate\b/g, '')), '코드(js/flag-unset.js)에 학교 이름·방 이름이 없음');
// 학교 정보(JMSchool)가 없으면 방 목록 비어 있음
ok(F.rooms().length === 0 && F.room() === null, 'JMSchool 이 없으면 기능 꺼짐');
console.log('\n통과 ' + n + '건');
