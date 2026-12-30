// 급식 그림 전용 저장소(js/pic-home.js)와 옮기는 도구(tools/menu-photos/sync.mjs). 실행: node weather/test/pic-home/pic-home.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { sync } from '../../../tools/menu-photos/sync.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SRC = rd('weather/js/pic-home.js'), enc = encodeURIComponent, H = 'https://viceom81.github.io/menu-photos/', SITE = 'https://site.test/meal-tray/';
const LIST = { food: ['배추김치', '새그림'], shared: ['달걀찜'] };
function page({ search = '', fetch, images = () => true } = {}) {
  const on = {}, asked = [], W = { URL, AbortController, setTimeout: (f, ms) => setTimeout(f, ms / 50), clearTimeout, location: { search } };
  W.window = W;
  W.fetch = fetch || (async (u) => ({ ok: true, status: 200, json: async () => LIST, url: u }));
  W.Image = class { set src(u) { asked.push([u, this.crossOrigin]); setTimeout(() => (images(u) ? this.onload() : this.onerror())); } };
  W.document = { baseURI: SITE + 'tray/', currentScript: { src: SITE + 'weather/js/pic-home.js?v=1' }, addEventListener: (t, f, c) => { assert.equal(c, true); on[t] = f; } };
  vm.runInNewContext(SRC, W); return { P: W.JMPics, W, on, asked };
}
const img = (src) => { const a = {}; return { tagName: 'IMG', src, getAttribute: (k) => a[k] ?? null, setAttribute: (k, v) => { a[k] = v; } }; };
const fire = (on, im) => { let stop = false; on.error({ target: im, stopImmediatePropagation: () => { stop = true; } }); return stop; };
let n = 0; const t = async (name, f) => { await f(); n++; };

await t('받기 전에는 예전 주소, 받은 뒤에는 새 주소', async () => {
  const { P } = page(), u = '../photos_food/' + enc('배추김치') + '.png';
  assert.equal(P.url(u), u); assert.equal(await P.ready(), true);
  assert.equal(P.url(u), H + 'photos_food/' + enc('배추김치') + '.png');
  assert.equal(P.url('photos_shared/' + enc('달걀찜') + '.webp'), H + 'photos_shared/' + enc('달걀찜') + '.webp');
  assert.equal(P.url('tray/photos_shared/' + enc('달걀찜') + '.webp'), H + 'photos_shared/' + enc('달걀찜') + '.webp');
});
await t('목록에 없는 그림 · 배봉초 사진 · 내 사진 · 다른 그림은 그대로', async () => {
  const { P } = page(); await P.ready();
  for (const u of ['../photos_food/' + enc('없는메뉴') + '.png', 'photos_baebong/' + enc('배추김치') + '.jpg', 'tray/photos_baebong/' + enc('배추김치') + '.jpg', 'blob:https://x/1', 'data:image/png;base64,AA', '../weather/img/subjects/lunch.png', '../photos_food/constructor.png', H + 'photos_food/' + enc('배추김치') + '.png', '../photos_food/%E0%A4%A.png']) assert.equal(P.url(u), u, u);
  assert.equal(P.url(null), null);
});
await t('이름 목록: 예전 순서 그대로, 새 저장소에만 있는 이름은 뒤에', async () => {
  const { P } = page(); assert.deepEqual([...P.names('food', ['사과', '배추김치'])], ['사과', '배추김치']); await P.ready();
  assert.deepEqual([...P.names('food', ['사과', '배추김치'])], ['사과', '배추김치', '새그림']); assert.deepEqual([...P.names('shared', [])], ['달걀찜']);
});
await t('새 저장소가 막힘·없음·이상한 답·늦음 → 예전 그림(오류 없이)', async () => {
  for (const fetch of [async () => { throw new TypeError('blocked'); }, async () => ({ ok: false, status: 404 }), async () => ({ ok: true, json: async () => ({ food: 'x' }) }), async () => ({ ok: true, json: async () => { throw new Error('html'); } }), () => new Promise(() => {})]) {
    const { P } = page({ fetch }), u = '../photos_food/' + enc('배추김치') + '.png';
    assert.equal(await P.ready(), false); assert.equal(P.url(u), u); assert.deepEqual([...P.names('food', ['사과'])], ['사과']);
  }
});
await t('끄기(?pics=old): 새 저장소에 묻지도 않아요', async () => {
  let asked = 0; const { P } = page({ search: '?school=baebong&pics=old', fetch: async () => { asked++; } });
  assert.equal(await P.ready(), false); assert.equal(asked, 0);
});
await t('그림 한 장이 안 열리면 예전 자리에서 한 번만 더, 그래도 안 되면 원래 처리로', async () => {
  const { P, on } = page(); await P.ready();
  const im = img(H + 'photos_food/' + enc('배추김치') + '.png');
  assert.equal(fire(on, im), true); assert.equal(im.src, SITE + 'photos_food/' + enc('배추김치') + '.png');
  assert.equal(fire(on, im), false, '두 번째 실패는 화면의 「사진 준비 중」이 맡아요');
  const sh = img(H + 'photos_shared/' + enc('달걀찜') + '.webp'); assert.equal(fire(on, sh), true); assert.equal(sh.src, SITE + 'tray/photos_shared/' + enc('달걀찜') + '.webp');
  const old = img(SITE + 'photos_food/' + enc('배추김치') + '.png'); assert.equal(fire(on, old), true); assert.equal(old.src, H + 'photos_food/' + enc('배추김치') + '.png', '예전 그림을 지운 뒤에도 이어져요');
  assert.equal(fire(on, old), false);
  assert.equal(fire(on, img(SITE + 'tray/photos_baebong/' + enc('배추김치') + '.jpg')), false); assert.equal(fire(on, { tagName: 'SCRIPT', src: 'x.js' }), false);
});
await t('PPT·흑백 그림: 다른 주소면 crossOrigin 을 붙이고, 안 되면 예전 자리에서', async () => {
  const u = H + 'photos_food/' + enc('배추김치') + '.png', ok = page(); await ok.P.ready(); await ok.P.image(u); assert.deepEqual(ok.asked, [[u, 'anonymous']]);
  const bad = page({ images: (x) => !x.startsWith(H) }); await bad.P.ready(); await bad.P.image(u); assert.deepEqual(bad.asked[1], [SITE + 'photos_food/' + enc('배추김치') + '.png', undefined]);
  const none = page({ images: () => false }); await none.P.ready(); await assert.rejects(none.P.image(u));
  const g = page({ fetch: async (x) => (x.startsWith(H + 'photos') ? { ok: false, status: 404 } : { ok: true, json: async () => LIST, url: x }) }); await g.P.ready(); assert.equal((await g.P.get(u)).url, SITE + 'photos_food/' + enc('배추김치') + '.png');
});
await t('급식 그림을 쓰는 화면은 모두 pic-home.js 를 먼저 불러요', () => {
  for (const [f, before] of [['index.html', 'window.JMPics'], ['tray/index.html', 'js/core.js'], ['weather/pbs/think/index.html', 'think.js?'], ['weather/pbs/utensil/index.html', 'utensil.js?'], ['weather/worksheet/hangul-sheets.html', 'hangul-domains.js'], ['hangul/index.html', 'word-pics.js']]) {
    const s = rd(f), a = s.indexOf('js/pic-home.js?v='); assert.ok(a > 0 && a < s.indexOf(before), f);
  }
  assert.match(rd('weather/js/hangul-domains.js'), /js\/pic-home\.js\?v=/); assert.doesNotMatch(rd('weather/index.html'), /pic-home/, '상황판 첫 화면에는 넣지 않고 급식 낱말을 쓸 때 받아요');
});
await t('옮기기: 세 폴더만, 배봉초 사진 없이, 있는 그림은 그대로', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-src-')), out = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-out-')), put = (d, f, s) => { fs.mkdirSync(path.join(d, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); };
  put(root, 'photos/가.png', '1'); put(root, 'photos_food/가.png', '2'); put(root, 'photos_food/나.png', '3'); put(root, 'tray/photos_shared/다.webp', '4'); put(root, 'tray/photos_baebong/라.jpg', '5');
  assert.equal(sync(out, { root, check: true }).added.length, 4); assert.deepEqual(fs.readdirSync(out), []);
  put(out, 'photos_food/나.png', '바꾼 그림'); put(out, 'photos_food/새것.png', '6');
  const r = sync(out, { root }); assert.deepEqual(r.added, ['photos/가.png', 'photos_food/가.png', 'photos_shared/다.webp']); assert.deepEqual(r.differ, ['photos_food/나.png']);
  assert.equal(fs.readFileSync(path.join(out, 'photos_food/나.png'), 'utf8'), '바꾼 그림');
  const j = JSON.parse(fs.readFileSync(path.join(out, 'list.json'), 'utf8')); assert.deepEqual([j.food, j.shared], [['가', '나', '새것'], ['다']]); assert.doesNotMatch(JSON.stringify(j), /라/); assert.ok(!fs.existsSync(path.join(out, 'photos_baebong')));
  assert.deepEqual(sync(out, { root }).added, []); assert.equal(sync(out, { root }).stale, false);
  fs.rmSync(root, { recursive: true }); fs.rmSync(out, { recursive: true });
});
console.log('pic-home 시험 통과: ' + n + '가지');
