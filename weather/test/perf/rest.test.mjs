// 느려짐·영상 끊김이 되돌아오지 않게 지키는 시험(2026-12-23): node --test weather/test/perf/rest.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function boot(cls, session) { // smooth.js 를 가짜 화면에서 돌려 「가림 풀기」만 봐요
  const set = new Set(cls);
  const html = { classList: { add: (...a) => a.forEach(x => set.add(x)), remove: (...a) => a.forEach(x => set.delete(x)), contains: x => set.has(x) }, style: {} };
  const store = { getItem: k => session[k] ?? null, setItem() {}, removeItem() {} };
  const w = { matchMedia: () => ({ matches: false }), addEventListener() {}, location: { pathname: '/' }, sessionStorage: store, localStorage: store, setTimeout: () => 0,
    document: { documentElement: html, querySelectorAll: () => [], querySelector: () => null } };
  w.window = w; vm.runInNewContext(read('js/smooth.js'), w);
  return { set, api: w.JMSmooth };
}
test('보기 전환이 건너뛰어져도 jm-soft-vt 가 풀려요(남으면 단추 코드가 8초 넘게 늦어져요)', () => {
  const { set, api } = boot(['jm-soft', 'jm-soft-vt'], {});
  api.release();
  assert.deepEqual([...set], []);
});
test('그릴 것이 없으면 날씨 캔버스가 쉬어요', () => {
  assert.match(read('js/scene.js'), /if \(!systems\.length\) \{ running = false; return; \}/);
});
test('영상·큰 창이 떠 있으면 뒤 장면이 쉬어요', () => {
  const js = read('js/fx-lite.js'), css = read('css/fx-lite.css');
  for (const id of ['#lunchFs', '#songFs', '.vid-ov', '.xp-root', 'iframe[src*="youtube"]']) assert.ok(js.includes(id), id);
  assert.match(css, /html\.bg-rest .*animation-play-state: paused|html\.bg-rest[\s\S]*animation-play-state: paused/);
  assert.match(css, /html\.vid-full:not\(\.do-running\) #stage \{ visibility: hidden/);
});
test('영상을 보는 중에는 새 판 자동 새로 고침을 미뤄요', () => {
  const js = read('js/app.js');
  assert.match(js, /if \(videoOn\(\)\) return 'video';/);
  for (const id of ['#lunchFs', '#songFs', '.xp-root', 'iframe[src*="youtube"]']) assert.ok(js.slice(js.indexOf('function videoOn')).slice(0, 400).includes(id), id);
});
