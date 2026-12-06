// node tray/test/level-pick.test.js — 수준(쉬움·보통·어려움) ↔ 단계 매핑, 저장 키
const assert = require('assert'), fs = require('fs'), path = require('path');
const C = require('../js/core.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

eq(C.SIMPLE.map(l => l.name), ['쉬움', '보통', '어려움']);
eq([1, 2, 3].map(C.stepOfSimple), [1, 2, 3], '쉬움=1 보통=2 어려움=3');
eq(['easy', 'normal', 'hard'].map(C.stepOfSimple), [1, 2, 3]);
eq([0, 4, 'x', null, ''].map(C.stepOfSimple), [0, 0, 0, 0, 0], '범위 밖은 0');
eq([1, 2, 3, 4, 5, 0].map(C.simpleOfStep), [1, 2, 3, 3, 0, 0], '4단계는 어려움 안');
ok(C.LEVELS[1].sample === 'color' && C.LEVELS[2].sample === 'bw' && C.LEVELS[3].labels && !C.LEVELS[3].sample, '1·2·3단계 규칙 보존');
eq(C.LEVELS[4].distract, true, '4단계 보존');
C.SIMPLE.forEach(l => ok(C.LEVELS[l.step], l.id + ' 단계 존재'));
eq(C.KIT_KEY, 'jm.level.tray');
eq(JSON.parse(C.writeKit(null, 2)), { level: 2 });
eq(JSON.parse(C.writeKit('{"level":1,"days":{"2026-12-05":{"n":3,"ind":2}},"hint":"ladder"}', 3)), { level: 3, days: { '2026-12-05': { n: 3, ind: 2 } }, hint: 'ladder' }, '기록은 보존');
eq(C.readKit('깨진 글'), {}); eq(C.readKit('[1]').level, undefined);
ok(rd('js/app.js').includes("LS_LEVEL = 'jm-tray.level'"), 'jm-tray.level 보존');
ok(rd('index.html').includes('id="levels"'), '단계 줄 보존');
ok(rd('index.html').includes('id="traceSw"'), '따라 쓰기 스위치 보존');
ok(/\.lpb\{[^}]*min-height:max\(56px/.test(rd('css/tray.css')) && rd('css/tray.css').includes('word-break:keep-all'), '56px 이상 · keep-all');
console.log('OK ' + n + ' checks');
