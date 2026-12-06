// 단계 틀 점검: node weather/test/levelkit/levelkit.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const K = require('../../js/level-kit.js'), L = K.logic;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// 저장 키: jm.level.<활동>, 온도계 jm.level.temp 와 함께 있어도 서로 안 겹쳐요
eq(L.storageKey('temp'), 'jm.level.temp'); eq(L.storageKey('calendar'), 'jm.level.calendar');
// 달력 활동(calact)·시간표 활동(ttact)도 같은 규칙, 옛 시간표 4단계 키(jm.level.timetable)와 안 겹쳐요
eq(L.storageKey('calact'), 'jm.level.calact'); eq(L.storageKey('ttact'), 'jm.level.ttact'); ok(L.storageKey('ttact') !== 'jm.level.timetable'); ok(L.storageKey('a') !== L.storageKey('b'));
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m }; };
const st = mem(); st.setItem('jm.level.temp', JSON.stringify({ level: 3 }));
L.saveRec('calendar', { level: 2 }, st); eq(L.loadRec('temp', st).level, 3); eq(L.loadRec('calendar', st).level, 2); eq(L.loadRec('none', st), {});
st.setItem('jm.level.bad', '{x'); eq(L.loadRec('bad', st), {}, '깨진 저장값은 빈 기록');

// 단계 이동: 처음의 앞·끝의 다음은 없음(0), 범위 밖 번호는 무시
eq(L.neighbor(1, -1, 4), 0); eq(L.neighbor(1, 1, 4), 2); eq(L.neighbor(4, 1, 4), 0); eq(L.neighbor(4, -1, 4), 3);
eq(L.clampLevel(0, 4), 0); eq(L.clampLevel(5, 4), 0); eq(L.clampLevel('3', 4), 3); eq(L.clampLevel('x', 4), 0);

// 도움 사다리 전부(2)→일부(1)→없음(0): 도움 없이 2연속 맞힘마다 한 칸 줄고, 도움 받은 2번이면 한 칸 늘어요(점수 감점 없음)
let h = { help: 2, streak: 0, miss: 0 };
h = K.logic.nextHelp(h, 'ind'); eq(h.help, 2); h = L.nextHelp(h, 'ind'); eq(h.help, 1); h = L.nextHelp(h, 'ind'); h = L.nextHelp(h, 'ind'); eq(h.help, 0);
h = L.nextHelp(h, 'ind'); eq(h.help, 0, '0 밑으로 안 내려가요');
h = L.nextHelp(h, 'assist'); eq(h.help, 0); h = L.nextHelp(h, 'assist'); eq(h.help, 1, '도움 2번 → 한 칸 늘림');
h = L.nextHelp({ help: 1, streak: 1, miss: 0 }, 'assist'); eq(h.streak, 0, '도움 받으면 연속 끊김');
eq(L.nextHelp({ help: 2 }, 'ind', 'always').help, 2); eq(L.startHelp('min'), 0); eq(L.startHelp('ladder'), 2);
eq(L.nextHelp({ help: 0, miss: 1 }, 'assist', 'min').help, 0, '틀릴 때만 모드는 더 늘리지 않아요');

// 통과 규칙: 최근 5일 중 4일이 (도움 없이 ≥70%) → 올리기 제안 / 최근 두 날이 모두 <50% → 내리기
const day = (i, n, ind) => [`2026-12-0${i}`, { n, ind }];
const mk = a => Object.fromEntries(a.map(x => day(...x)));
eq(L.suggest(mk([[1, 5, 4], [2, 5, 4], [3, 5, 5], [4, 5, 4]]), 2, null, 5), 'up', '4/5일 통과(4일만 기록돼도)');
eq(L.suggest(mk([[1, 5, 4], [2, 5, 4], [3, 5, 5]]), 2, null, 5), null, '3일은 아직');
eq(L.suggest(mk([[1, 5, 4], [2, 5, 4], [3, 5, 5], [4, 5, 4]]), 5, null, 5), null, '마지막 단계는 올릴 곳 없음');
eq(L.suggest(mk([[1, 5, 1], [2, 5, 2]]), 3, null, 5), 'down'); eq(L.suggest(mk([[1, 5, 1], [2, 5, 2]]), 1, null, 5), null, '1단계는 내릴 곳 없음');
eq(L.suggest(mk([[1, 5, 4], [2, 5, 4]]), 2, { days: 2, pass: 2 }, 5), 'up', '선생님 규칙 변경');
eq(L.suggest({}, 2, null, 5), null);

// 하루 기록: 같은 날 합치고, 14일만 남겨요
let r = L.addResult({}, true, '2026-12-01'); r = L.addResult(r, false, '2026-12-01'); eq(r.days['2026-12-01'], { n: 2, ind: 1 });
let big = {}; for (let i = 1; i <= 20; i++) big = L.addResult(big, true, '2026-11-' + String(i).padStart(2, '0')); eq(Object.keys(big.days).length, 14);

// 정답 판정 한 곳: 화면의 정답 칸도 같은 judge 로 찾아요
const spec = { check: (q, id) => id === q.answer };
const q = { answer: 'b', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] };
ok(L.judge(spec, q, 'b') && !L.judge(spec, q, 'a')); eq(L.correctOption(spec, q).label, 'B');
ok(L.judge({}, { answer: 7 }, '7'), '기본 판정은 글자 비교');
const q2 = { options: [{ id: 'x', label: 'X' }, { id: 'y', label: 'Y' }] }; const sp2 = { check: (qq, id) => id === 'y' };
eq(L.correctOption(sp2, q2).id, 'y', 'answer 필드 없이 check 만으로도 정답 칸 결정');

// 날짜 한 줄
eq(L.dateLine(new Date(2026, 11, 5)), '오늘 12월 5일 토요일'); eq(L.ymd(new Date(2026, 0, 9)), '2026-01-09');

// 하루 열기 등록: JMActivities 없으면 건너뛰고(오류 없음), 나중에 생기면 flush 로 등록
const act1 = K.create({ id: 'zz1', name: '시험', icon: '🧪', group: '아침', levels: [{ id: 1, name: 'a' }], buildQuestion: () => ({ options: [] }) });
ok(typeof act1.open === 'function'); eq(K.flush(), 1, '등록부가 없으면 대기');
const got = []; globalThis.JMActivities = { register: it => got.push(it) };
eq(K.flush(), 0); eq(got.length, 1); eq(got[0].id, 'zz1'); eq(got[0].levelKey, 'jm.level.zz1'); ok(typeof got[0].open === 'function');
K.create({ id: 'zz1', name: '시험', icon: '🧪', group: '아침', levels: [{ id: 1, name: 'a' }] }); eq(got.length, 1, '같은 id 는 한 번만');
K.create({ name: '필수 빠짐', levels: [{ id: 1, name: 'a' }] }); eq(got.length, 1, 'id·name·icon·group 이 다 있어야 등록');
let myOpen = 0; K.create({ id: 'zz2', name: 'n', icon: 'i', group: 'g', open: () => myOpen++, levels: [{ id: 1, name: 'a' }] }); got[1].open(); eq(myOpen, 1, 'spec.open 이 있으면 그것을 열어요');
console.log('level-kit 점검 통과 ' + n + '개');
