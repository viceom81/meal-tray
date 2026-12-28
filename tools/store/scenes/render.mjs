// 그림 틀을 WebP 로 굽기: node tools/store/scenes/render.mjs [틀 …]  (Playwright 필요). 결과는 tools/store/scenes/img/<틀>/engine/
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { TEMPLATES, svg } from './draw.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url)), ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TEMPLATES);
const FONT = `<style>@font-face{font-family:JmSign;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(HERE, '../../../weather/fonts/Jua-Regular.woff2')).toString('base64')})}</style>`; // 간판 글자(p1)
const b = await chromium.launch(), p = await b.newPage();
for (const id of ids) {
  const dir = path.join(HERE, 'img', id, 'engine'); fs.mkdirSync(dir, { recursive: true });
  for (const f of ['plate', 'wide', 'tall']) for (const s of ['clear', 'cloudy', 'snow', 'night']) {
    const data = await p.evaluate(async (src) => {
      const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src); await im.decode();
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; cv.getContext('2d').drawImage(im, 0, 0); return cv.toDataURL('image/webp', 0.86);
    }, svg(id, s, f).replace('<defs>', (m) => (id[0] === 'p' ? FONT : '') + m));
    fs.writeFileSync(path.join(dir, `${f}_${s}.webp`), Buffer.from(data.split(',')[1], 'base64'));
  }
}
await b.close();
