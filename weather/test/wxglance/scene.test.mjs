// node weather/test/wxglance/scene.test.mjs — 큰 날씨 장면(js/wx-scene.js): 계절·날씨·바람 그림과 「가볍게」 약속 시험
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const G = globalThis; G.window = G;
const src = (f) => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
vm.runInThisContext(src('js/wx-scene.js'), { filename: 'wx-scene.js' });
const S = G.JMWxScene, count = (h, s) => h.split(s).length - 1;
const seasons = ['spring', 'summer', 'autumn', 'winter'], states = ['clear', 'mostly_cloudy', 'cloudy', 'rain', 'shower', 'thunder', 'snow', 'dust_bad'];

test('바람이 셀수록 나무가 더 눕고, 천은 더 펴지고, 바람개비는 더 빨라요', () => {
  let p = S.wind(0);
  assert.equal(p.spin, 0); assert.equal(p.gust, 0);
  for (const ms of [2, 5, 8, 11, 15]) { const w = S.wind(ms); assert.ok(w.lean > p.lean && w.droop < p.droop && w.gust >= p.gust && w.bits >= p.bits, 'ms ' + ms); if (p.spin) assert.ok(w.spin <= p.spin); p = w; }
  assert.ok(S.wind(20).spin >= 0.8, '바람개비는 1초에 한 바퀴 남짓까지만');
  assert.equal(S.wind(NaN).stage, 0);
});
test('단계 경계가 바람 공부(wind-logic.js)와 같아요', () => {
  vm.runInThisContext(src('js/wind-logic.js'), { filename: 'wind-logic.js' });
  for (let ms = 0; ms <= 14; ms += 0.5) assert.equal(S.wind(ms).stage, G.JMWindLogic.bandOf(ms).stage, 'ms ' + ms);
});
test('모든 계절 × 날씨 × 바람 × 밤낮: 그려지고, 움직이는 조각은 45개 이하', () => {
  for (const season of seasons) for (const state of states) for (const ms of [null, 0, 3, 7, 12]) for (const night of [false, true]) {
    const h = S.html({ season, state, ms, night });
    assert.ok(!/NaN|undefined/.test(h), [season, state, ms].join());
    assert.ok(count(h, 'wxs-mv') <= 45, [season, state, ms, count(h, 'wxs-mv')].join());
    assert.ok(count(h, 'wxs-gust') === S.wind(ms).gust);
  }
});
test('비·눈·맑음이 서로 다른 그림이에요', () => {
  const r = S.html({ season: 'winter', state: 'rain', ms: 2 }), s = S.html({ season: 'winter', state: 'snow', ms: 2 }), c = S.html({ season: 'winter', state: 'clear', ms: 2 });
  assert.ok(r.includes('wxs-rain') && !r.includes('wxs-snow') && !r.includes('wxs-sun') && !r.includes('wxs-spin'));
  assert.ok(s.includes('wxs-snow') && !s.includes('wxs-rain')); assert.ok(c.includes('wxs-sun') && c.includes('wxs-spin'));
});
test('가볍게: 움직임은 transform·opacity 만, 흐림 필터·SMIL·캔버스·타이머 없음, 첫 화면에서 받지 않음', () => {
  const css = src('css/wx-scene.css').replace(/\/\*[\s\S]*?\*\//g, ''), js = src('js/wx-scene.js').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of css.matchAll(/@keyframes \w+ \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) for (const d of m[1].matchAll(/([\w-]+)\s*:/g)) assert.ok(['transform', 'opacity'].includes(d[1]), d[1]);
  assert.ok(!/filter\s*:|will-change/.test(css)); assert.ok(!/<animate|setInterval|setTimeout|getContext/.test(js));
  assert.ok(/prefers-reduced-motion/.test(css));
  assert.ok(!src('index.html').includes('wx-scene'), 'index.html 에 넣지 않아요');
});
