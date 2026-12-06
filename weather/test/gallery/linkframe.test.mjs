// 바깥 프로그램 안 창(iframe) 열기 점검: node weather/test/gallery/linkframe.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const C = require('../../js/gallery-core.js');
const js = readFileSync(new URL('../../js/gallery.js', import.meta.url), 'utf8');
new Function(js);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const P = 'https://viceom81.github.io/';
const good = { id: 'l-a1', title: '가', url: P + 'a/' };

// openMode: 기본 frame, window 만 window
ok(C.cleanLink(good).openMode === 'frame', 'default frame');
ok(C.cleanLink({ ...good, openMode: 'window' }).openMode === 'window', 'window kept');
ok(C.cleanLink({ ...good, openMode: 'frame' }).openMode === 'frame', 'frame kept');
for (const v of ['popup', '', null, 5, 'WINDOW', {}]) ok(C.cleanLink({ ...good, openMode: v }).openMode === 'frame', 'unknown -> frame: ' + String(v));
ok(C.openModeOf(null) === 'frame' && C.openModeOf({ openMode: 'window' }) === 'window', 'openModeOf');

// 보안: sandbox 에 allow-same-origin 없음, 필요한 것만
const sb = C.LINK_SANDBOX.split(' ').sort();
ok(JSON.stringify(sb) === JSON.stringify(['allow-downloads', 'allow-forms', 'allow-modals', 'allow-popups', 'allow-scripts']), 'sandbox tokens: ' + sb);
ok(!/same-origin|top-navigation|popups-to-escape|pointer-lock|presentation/.test(C.LINK_SANDBOX), 'no dangerous tokens');
ok(/f\.setAttribute\('sandbox', C\.LINK_SANDBOX\)/.test(js) && !/allow-same-origin/.test(js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'gallery.js sets sandbox, no same-origin token in code');
ok(/C\.isAllowedUrl\(a\.url\)/.test(js.slice(js.indexOf('function openLinkFrame'))), 'frame re-checks whitelist');
// 열 때 쓰는 주소는 화이트리스트를 통과한 카드(cleanLink)에서만
ok(C.cleanLink({ ...good, url: 'https://evil.com/' }) === null && C.cleanLink({ ...good, url: 'javascript:alert(1)' }) === null, 'bad url never becomes card');

// 화면 구성
ok(/data-act="lfhome">◀ 상황판으로/.test(js), '◀ 상황판으로 button');
ok(/data-act="runclose">✕ 닫기/.test(js), '✕ 닫기 uses runclose (back-nav UP selector)');
ok(/LINK_WAIT_MS = 8000/.test(js), '8s wait');
ok(/새 창에서 열기/.test(js) && /data-act="linkframe"/.test(js), 'aux new-window + frame open');
ok(/openLink: openLinkById/.test(js), 'JMGallery.openLink public');
const bn = readFileSync(new URL('../../js/back-nav.js', import.meta.url), 'utf8');
ok(/data-act="runclose"/.test(bn), 'back-nav closes run first');

// 실제 links.json (곁에 있으면)
for (const f of ['../../../../jm-gallery/links.json', '../../../jm-gallery/links.json']) {
  const u = new URL(f, import.meta.url); if (!existsSync(u)) continue;
  const j = JSON.parse(readFileSync(u, 'utf8')), cards = j.links.map(a => C.cleanLink(a));
  ok(cards.length === 21 && cards.every(Boolean), 'all 21 valid'); // 2026-12-07 글자 짝꿍(l-hangul) 더함
  const win = cards.filter(c => c.openMode === 'window').map(c => c.id).sort();
  ok(JSON.stringify(win) === JSON.stringify(['l-ddingdong-snack', 'l-follow-me', 'l-handbell', 'l-hangul', 'l-snack-order', 'l-snack-receive']), 'window cards: ' + win);
  ok(j.links.every(a => a.openMode === undefined || ['window', 'frame'].includes(a.openMode)), 'openMode values');
  break;
}
console.log('linkframe ok (' + n + ')');
