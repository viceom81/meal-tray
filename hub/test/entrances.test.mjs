// 학교별 입구 순수 함수 시험: node hub/test/entrances.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const E = require('../js/entrances.js');
const root = fileURLToPath(new URL('../../', import.meta.url));
const rd = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const ix = rd('weather/schools/index.json');
const ss = E.schools(ix);
ok(ss.length >= 2, '실제 index.json 학교 ' + ss.length);
const cards = {};
ss.forEach((s) => { const p = rd(E.profilePath(s)); ok(p.id === s.id, s.id + ' 프로필 id'); cards[s.id] = E.card(s, p, '../../', ix.default); });
const jm = cards.jeongmun, bb = cards.baebong;
ok(jm.links[0].href === '../../weather/?school=jeongmun' && jm.isDefault && jm.mascot, '정문 입구: 명시 ?school=jeongmun');
ok(bb.links[0].href === '../../weather/?school=baebong' && !bb.isDefault && !bb.mascot, '배봉 입구');
ok(bb.links.some((l) => l.href === '../../special/?school=baebong'), '배봉 특수학급 링크');
ok(!jm.links.some((l) => /special/.test(l.href)), '정문은 특수학급 링크 없음(프로필에 specialClass 없음)');
ok(bb.via.map((v) => v.key).join() === 'meal,tray,calendar,timetable', '배봉 상황판 안 기능');
// 학교 추가 = index 한 줄 + 프로필: 가짜 학교 하나로 확인
const fake = E.card({ id: 'newsch', name: '새학교', board: 'weather/?school=newsch' }, { id: 'newsch', features: { tray: false } }, '../../');
ok(fake.links[0].href === '../../weather/?school=newsch' && fake.via.map((v) => v.key).join() === 'meal,calendar,timetable', '새 학교 카드(기능 끈 것 빠짐)');
// 한 학교 자료 오류가 다른 카드에 번지지 않음 + 위험 주소 거부
const bad = E.card({ id: 'evil', name: 'x', board: 'https://evil.example/' }, null, '../../');
ok(bad.links[0].href === '../../weather/?school=evil' && !bad.profileOk && bad.via.length === 0, '바깥 주소·프로필 없음 방어');
ok(E.schools({ schools: [{ id: 'A b' }, { id: 'ok-1x' }, { id: 'ok-1x' }, null] }).length === 1, '잘못된·중복 id 거름');
ok(E.safeRel('../x') === '' && E.safeRel('//x') === '' && E.safeRel('javascript:1') === '', 'safeRel');
console.log('entrances 시험 통과 ' + n + '개');
