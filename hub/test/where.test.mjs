import test from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';
const W = createRequire(import.meta.url)('../js/where-view.js');

test('어디에 있나: 모든 줄에 아는 종류만 있고 화면에 나와요', () => {
  const h = W.html();
  for (const [name, screen, proc, stores] of W.ROWS) {
    for (const x of [screen, proc, ...stores]) assert.ok(W.KIND[x[0]], name + ' ' + x[0]);
    assert.ok(stores.length > 0, name);
    assert.ok(h.includes('<h3>' + name + '</h3>'), name);
  }
});

test('어디에 있나: 주소는 적지 않아요', () => {
  assert.doesNotMatch(W.html(), /https?:|script\.google|docs\.google/);
});
