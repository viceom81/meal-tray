// 공용 함수(js/util.js) 점검 + 「esc 를 또 복사하지 않기」 지킴이: node weather/test/util/util.test.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const w = {}; new Function('window', readFileSync(join(ROOT, 'weather/js/util.js'), 'utf8'))(w);
const U = w.JMUtil;
assert.equal(U.esc(`<b a="1" c='2'>&`), '&lt;b a=&quot;1&quot; c=&#39;2&#39;&gt;&amp;', '다섯 글자를 모두 바꿔요');
assert.equal(U.esc(null) + U.esc(undefined), ''); assert.equal(U.esc(0), '0');
assert.equal(U.pad(7), '07'); assert.equal(U.pad(12), '12'); assert.equal(U.pad(0), '00');
assert.equal(U.ymd(new Date(2026, 0, 5)), '2026-01-05'); assert.equal(U.ymd(new Date(2026, 0, 5), ''), '20260105');

// 2026-12-23 에 이미 있던 복사본 수(파일마다). 여기에 새로 보태지 말고 JMUtil.esc 를 쓰세요. 복사본을 없앴으면 줄을 지워도 돼요.
const OLD = new Set(readFileSync(new URL('./esc-copies.txt', import.meta.url), 'utf8').split('\n').map(s => s.trim()).filter(s => s && s[0] !== '#'));
const DEF = /(?:function\s+\w*esc\w*\s*\(|(?:const|let|var|,)\s*\w*esc\w*\s*=\s*(?:function\b|\(?\s*\w+\s*\)?\s*=>))[^\n]*&lt;/i;
const found = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    if (/^(\.git|node_modules|vendor|test|docs|lib)$/.test(n)) continue;
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(m?js|html)$/.test(n) && DEF.test(readFileSync(p, 'utf8'))) found.push(relative(ROOT, p).split('\\').join('/'));
  }
})(ROOT);
const extra = found.filter(f => f !== 'weather/js/util.js' && !OLD.has(f));
if (process.argv.includes('--list')) console.log(found.filter(f => f !== 'weather/js/util.js').sort().join('\n'));
else {
  assert.deepEqual(extra, [], 'esc 를 새로 복사한 파일이 있어요. JMUtil.esc(js/util.js)를 쓰세요: ' + extra.join(', '));
  assert.match(readFileSync(join(ROOT, 'weather/index.html'), 'utf8'), /<head>\s*<meta charset="utf-8">\s*(?:<meta http-equiv="Content-Security-Policy"[^>]*>[^\n]*\n)?<script src="js\/util\.js/, '보안 정책 → 공용 함수 차례로 맨 앞');
  console.log('util ok (예전 esc 복사본 ' + found.length + '개, 새 복사본 0개)');
}
