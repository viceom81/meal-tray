// 작은 화면 터치 크기(touch-min) 점검: node weather/test/touch/touchmin.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const css = readFileSync(new URL('../../css/touch-min.css', import.meta.url), 'utf8');
const js = readFileSync(new URL('../../js/touch-min.js', import.meta.url), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
// 큰 화면은 그대로: 기본값 0, 작은 화면 미디어쿼리 안에서만 46px
ok(/:root\s*\{[^}]*--jm-touch-min:\s*0px/.test(css), 'default 0');
const mq = css.indexOf('@media (max-width: 1100px), (max-height: 620px)');
ok(mq > 0, 'small-screen media query');
ok(css.indexOf('--jm-touch-min: 46px') > mq, '46px only inside media');
ok(!/--jm-touch-min:\s*46px/.test(css.slice(0, mq)), 'none outside');
ok(/min-width: var\(--jm-need/.test(css) && /min-height: var\(--jm-need/.test(css), 'min sizes via --jm-need');
ok(/\.gl-x/.test(css) && /\.m-x/.test(css) && /\.bar-btn/.test(css) && /\.ms-close/.test(css) && /\.mv-tg/.test(css), 'key buttons covered');
ok(!/(^|[^-])width:\s*\d+px\s*!important/.test(css), 'no hard width override');
// 괄호 균형
ok((css.match(/\{/g) || []).length === (css.match(/\}/g) || []).length, 'braces balanced');

// js: 무대 transform 에서 배율을 읽어 --jm-s 로
function run(transform, w, h) {
  const props = {}, st = { style: { transform } };
  const doc = { readyState: 'complete', documentElement: { style: { setProperty: (k, v) => { props[k] = v; } }, setAttribute() {} }, getElementById: () => st, addEventListener() {} };
  const win = { document: doc, innerWidth: w, innerHeight: h, location: { search: '' }, addEventListener() {}, MutationObserver: class { observe() {} } };
  vm.runInNewContext(js, { ...win, window: win, global: win }, {});
  return { props, win };
}
let r = run('translate(0px,10px) scale(0.4604)', 884, 1104); ok(r.props['--jm-s'] === '0.4604', 'reads scale: ' + r.props['--jm-s']);
r = run('', 844, 390); ok(Math.abs(+r.props['--jm-s'] - 390 / 1080) < 0.001, 'fallback from size');
r = run('translate(1px,2px) scale(1)', 1920, 1080); ok(r.props['--jm-s'] === '1', 'big board scale 1');
console.log('touchmin ok (' + n + ')');
