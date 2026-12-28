// 주소 하나로 새 학교 연결하기(docs/new-school.md): node --test tools/store/test/new-school.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { TEMPLATES } from '../scenes/draw.mjs';
import { sceneCard } from '../scenes/scene.mjs';
import '../setup-core.js';
import { HOUSES, MODEL_PARTS, RINGS } from '../schools.mjs';

const J = globalThis.JMSetup, CARD = HOUSES.find((h) => h.open), KIT = { models: MODEL_PARTS, pics: Object.fromEntries(Object.keys(TEMPLATES).map((k) => [k, sceneCard(k)])) };
const REG = JSON.parse(fs.readFileSync(new URL('../regions.json', import.meta.url), 'utf8'));
const school = (code, name) => ({ v: 1, neis: { atpt: 'D10', code, name }, name: J.shortName(name), place: J.placeOf('대구광역시 수성구 지구별로 1', REG), tpl: 't3', at: 100 });
const a = school('7000001', '대구지구별초등학교'), full = { ...a, bell: J.bellDefault('class'), room: 'low', rooms: ['도움반 1', '도움반&2~'], done: true };

test('주소에 넣었다 꺼내도 설정이 같다', () => {
  for (const s of [a, full]) assert.deepEqual(J.fromLink('#' + J.toLink(s, KIT), REG, KIT), { ...J.clean(s, KIT), model: null });
  const memo = 'LAB1 ' + decodeURI(J.toLink(a, KIT)); // 통합 관리 메모 칸은 300자까지
  assert.ok(memo.length < 200); assert.deepEqual(J.fromLink(memo.slice(5), REG, KIT), { ...J.clean(a, KIT), model: null });
});
test('틀린 주소는 학교를 정하지 않고, 틀린 칸만 버린다', () => {
  for (const x of ['', '#', '#s=B10', '#s=B107021095', '#s=jeongmun&f=x', '#%']) assert.equal(J.fromLink(x, REG, KIT), null, x);
  const s = J.fromLink('#s=D107000001&f=지구별초등학교&t=__proto__&p=constructor.x&l=9999.0900.40.10.3.50.55555&h=x&c=mid&v=!', REG, KIT);
  assert.deepEqual([s.tpl, s.place, s.bell, s.room, s.rooms, s.done, s.at], [null, null, null, null, null, false, 0]);
});
test('학교마다 id 와 저장 칸이 다르고, 진짜 자료·모두 쓰는 판을 쓴다', () => {
  const x = J.apply(CARD, full, KIT), y = J.apply(CARD, school('7000002', '대구지구별초등학교'), KIT);
  assert.deepEqual([x.id, x.storagePrefix, x.name, x.short, x.code, x.atpt, x.airStation], ['sd107000001', 'jm.sch.sd107000001:', '대구지구별초등학교', '지구별초', '7000001', 'D10', '수성구']);
  assert.notEqual(x.storagePrefix, y.storagePrefix); assert.match(x.id, /^[a-z][a-z0-9]{1,23}$/);
  assert.deepEqual([x.practice, x.features.msgbox, x.features.remote, x.features.stats, RINGS[CARD.id]], [false, false, false, false, 'now']);
  assert.deepEqual([x.specialClass.rooms, x.bell.courseTable['초등'], x.bell.checked], [['도움반 1', '도움반 2'], 'low', true]);
  assert.ok(!y.bell.checked && !/시범|연습/.test(JSON.stringify(y)));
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
