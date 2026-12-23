// 글자 짝꿍 모양이 상황판·급식판의 다른 창으로 새지 않는지(2026-12-23 달력 묶음 창이 좁아지던 오류)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { scope, SRC, OUT } from '../tools/scope-css.mjs';
const css = fs.readFileSync(OUT, 'utf8');
test('css/embed.css 가 css/styles.css 와 맞아요(어긋나면 node hangul/tools/scope-css.mjs)', () => assert.equal(css, scope(fs.readFileSync(SRC, 'utf8'))));
test('모든 규칙이 글자 짝꿍 창 안에서만 통해요', () => {
  const flat = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^\n]*\n/g, '').replace(/@media[^{]*\{/g, '');
  const heads = [...flat.matchAll(/([^{}]+)\{[^{}]*\}/g)].map(m => m[1].trim()); assert.ok(heads.length > 100);
  for (const h of heads) for (const s of h.split(/,(?![^(]*\))/)) assert.ok(s.trim().startsWith(':where(.hgv2-overlay)'), s);
});
test('상황판·급식판은 앱 모양(styles.css)을 그대로 부르지 않아요', () => {
  const js = fs.readFileSync(new URL('../../weather/js/hangul-flip.js', import.meta.url), 'utf8');
  assert.ok(js.includes('css/embed.css') && !js.includes("'css/styles.css"));
});
test('교실에 켜 둔 옛 화면(esc 없는 hangul-flip.js)에서도 새 hangul-embed.js 가 돌아요', () => {
  const src = fs.readFileSync(new URL('../js/hangul-embed.js', import.meta.url), 'utf8');
  for (const flip of [undefined, {}, { esc: () => 'E' }]) {
    const doc = { createElement: () => ({ set textContent(v) { this.innerHTML = String(v).replace(/</g, '&lt;'); } }), getElementById: () => null };
    const w = { JMHangulFlip: flip }; new Function('window', 'document', src.replace(/\}\)\(window\);\s*$/, 'window.__esc = esc; })(window);'))(w, doc);
    assert.equal(typeof w.__esc, 'function'); assert.ok(!w.__esc('<b>"').includes('<b'));
  }
});
