// 율이·별이 옷 그림 더 만들기: 맨투맨 · 코트 · 후드티 · 롱패딩 · 긴 양말 · 손가락장갑
//   이미 있는 층(긴소매 티셔츠 · 짧은 패딩 · 짧은 양말 · 기본 몸)을 바탕으로 모자·주머니·긴 자락을 더 그려서 몸에 꼭 맞아요.
//   결과는 다른 층과 같은 580x960 판의 SVG(안에 webp, 1칸 = 2픽셀). manifest.json 의 bbox·cards 도 함께 고쳐요.
// 쓰는 법: Playwright 가 있는 곳에서  node weather/tools/dress-tops/more.mjs   (build.py 로 윗옷을 바꿨으면 그다음에)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = new URL('../../img/dressup/chars/', import.meta.url);
const TITLE = { sweatshirt: '맨투맨', coat: '코트', hoodie: '후드티', longpadding: '롱패딩', longsocks: '긴 양말', fingergloves: '손가락장갑' };
const COLOR = {
  yul: { sweatshirt: '#4FA3A5', coat: '#B98A5A', hoodie: '#EE8E3C', longpadding: '#4A5468', longsocks: '#4E86D8', fingergloves: '#D9473F' },
  byeol: { sweatshirt: '#F2A65A', coat: '#C9605C', hoodie: '#9A7BD0', longpadding: '#D9698F', longsocks: '#F08BB0', fingergloves: '#6C9FDE' },
};
const src = {};
for (const w of ['yul', 'byeol']) for (const n of ['base', 'longsleeve', 'padding', 'socks']) src[w + '/' + n] = 'data:image/svg+xml;base64,' + readFileSync(new URL(w + '/' + n + '.svg', DIR)).toString('base64');

const b = await chromium.launch();
const p = await b.newPage();
const out = await p.evaluate(async ({ src, COLOR }) => {
  const S = 2, W = 580, H = 960, im = {}, res = {};
  for (const k in src) { const i = new Image(); i.src = src[k]; await i.decode(); im[k] = i; }
  const sheet = () => { const c = document.createElement('canvas'); c.width = W * S; c.height = H * S; const x = c.getContext('2d', { willReadFrequently: true }); x.scale(S, S); return [c, x]; };
  const BB = { yul: [125, 225, 334, 298], byeol: [139, 246, 304, 288] };   // 윗옷 자리: 율이 좌표로 그린 것을 별이 몸에 맞춰 옮겨요
  const fit = (w, x) => { if (w === 'yul') return; const a = BB.yul, t = BB[w]; x.translate(t[0], t[1]); x.scale(t[2] / a[2], t[3] / a[3]); x.translate(-a[0], -a[1]); };
  const lum = (q, i) => 0.3 * q[i] + 0.59 * q[i + 1] + 0.11 * q[i + 2];
  // 밝고 어두움만 남기고 가운데 밝기를 t 로 맞춰요
  const flat = (c, t) => {
    const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), q = d.data, h = new Uint32Array(256); let n = 0, s = 0, m = 0;
    for (let i = 0; i < q.length; i += 4) if (q[i + 3] > 200) { h[Math.round(lum(q, i))]++; n++; }
    while (m < 255 && (s += h[m]) <= n / 2) m++;
    for (let i = 0; i < q.length; i += 4) q[i] = q[i + 1] = q[i + 2] = Math.min(255, lum(q, i) * t / m);
    x.putImageData(d, 0, 0);
  };
  const svg = async (s) => { const i = new Image(); i.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="1920" viewBox="0 0 580 960">${s}</svg>`); await i.decode(); return i; };
  // 색 입히기(가운데 밝기 t = 고른 색)
  const save = (w, n, c, t) => {
    const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), q = d.data, v = [1, 3, 5].map((i) => parseInt(COLOR[w][n].slice(i, i + 2), 16));
    let x0 = 1e4, y0 = 1e4, x1 = 0, y1 = 0;
    for (let i = 0; i < q.length; i += 4) {
      if (q[i + 3] < 6) continue;
      const k = lum(q, i) / t, X = i / 4 % c.width, Y = i / 4 / c.width | 0;
      for (let j = 0; j < 3; j++) q[i + j] = k <= 1 ? v[j] * k : v[j] + (255 - v[j]) * Math.min(1, (k - 1) * t / (255 - t));
      if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
    }
    x.putImageData(d, 0, 0); x0 -= x0 % 2; y0 -= y0 % 2;
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0);
    (res[w] ??= {})[n] = { box: [x0 / S, y0 / S, o.width / S, o.height / S], href: o.toDataURL('image/webp', 0.84) };
  };
  const hood = await svg(`<defs><linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c4c4c4"/><stop offset="1" stop-color="#959595"/></linearGradient><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b0b0b0"/><stop offset="1" stop-color="#a0a0a0"/></linearGradient></defs>
    <path d="M238 214C205 226 196 246 214 262C236 284 268 292 292 300C316 292 348 284 370 262C388 246 379 226 346 214C350 240 326 262 292 262C258 262 234 240 238 214Z" fill="url(#h)" stroke="#6d6d6d" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M244 222C246 246 268 264 292 264C316 264 338 246 340 222" fill="none" stroke="#777" stroke-width="3"/><path d="M292 266V300" stroke="#777" stroke-width="2"/>
    <path d="M268 284C266 306 270 322 266 344M316 284C318 306 314 322 318 344" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
    <path d="M240 424H344L364 474V500H220V474Z" fill="url(#k)" stroke="#747474" stroke-width="2.5" stroke-linejoin="round"/><path d="M246 430L227 476M338 430L357 476" stroke="#8a8a8a" stroke-width="2" stroke-dasharray="5 4"/>`);
  // 맨투맨: 둥근 고무뜨기 목·밑단·소매단 + 가슴의 하얀 별
  const ribs = (x0, x1, y0, y1, d = 6) => { let p = ''; for (let i = x0 + d; i < x1 - 2; i += d) p += `M${i} ${y0}V${y1}`; return p; };
  const sweat = await svg(`<path d="M244 222C250 262 334 262 340 222L349 230C340 282 244 282 235 230Z" fill="#9c9c9c" stroke="#666" stroke-width="2.2" stroke-linejoin="round"/><path d="M256 247l-7 11M270 254l-4 13M284 257l-1 14M300 257l1 14M314 254l4 13M328 247l7 11" stroke="#7b7b7b" stroke-width="1.8"/>
    <path d="M282 276L292 293L302 276" fill="none" stroke="#777" stroke-width="2" stroke-linejoin="round"/>
    <path d="M199 484H386L385 515Q292 521 200 515Z" fill="#a0a0a0" stroke="#666" stroke-width="2.2" stroke-linejoin="round"/><path d="${ribs(199, 386, 488, 513)}" stroke="#808080" stroke-width="1.8"/>
    <path d="M292 330L305 358L336 362L313 383L319 414L292 399L265 414L271 383L248 362L279 358Z" fill="#fff" stroke="#e6e6e6" stroke-width="3" stroke-linejoin="round"/>`);
  // 코트: 넓은 깃 · 두 줄 단추 · 주머니 · 무릎까지 오는 자락
  const btn = (x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="#5a5a5a" stroke="#3c3c3c" stroke-width="1.6"/><path d="M${x - 2.6} ${y}h.1M${x + 2.6} ${y}h.1" stroke="#ddd" stroke-width="2.6" stroke-linecap="round"/>`;
  const tail = await svg(`<defs><linearGradient id="t" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#858585"/><stop offset=".2" stop-color="#a8a8a8"/><stop offset=".75" stop-color="#a3a3a3"/><stop offset="1" stop-color="#828282"/></linearGradient></defs>
    <path d="M194 478H391L406 690Q292 704 179 690Z" fill="url(#t)" stroke="#5f5f5f" stroke-width="2.4" stroke-linejoin="round"/><path d="M182 677Q292 690 403 677" fill="none" stroke="#858585" stroke-width="1.6" stroke-dasharray="6 5"/>
    <path d="M226 560C222 610 220 650 217 688M352 560C358 610 361 650 366 688" fill="none" stroke="#8b8b8b" stroke-width="3" stroke-linecap="round"/>`);
  const front = await svg(`<path d="M292 338C300 344 304 356 304 372V694" fill="none" stroke="#5f5f5f" stroke-width="2.4"/><path d="M298 372V692" stroke="#8b8b8b" stroke-width="1.4" stroke-dasharray="6 5" fill="none"/>
    <path d="M246 212C232 218 224 228 220 240L238 268L226 282L292 344C286 300 268 262 254 236Z" fill="#aeaeae" stroke="#5f5f5f" stroke-width="2.4" stroke-linejoin="round"/><path d="M338 212C352 218 360 228 364 240L346 268L358 282L292 344C298 300 316 262 330 236Z" fill="#aeaeae" stroke="#5f5f5f" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M238 268L262 262M346 268L322 262" stroke="#6d6d6d" stroke-width="2"/>
    <path d="M206 520L256 512L258 528L208 537ZM378 520L334 512L332 528L376 537Z" fill="#a2a2a2" stroke="#5f5f5f" stroke-width="2.2" stroke-linejoin="round"/>
    ${[378, 436, 494].map((y) => btn(272, y) + btn(322, y)).join('')}`);
  let rolls = '';
  for (let i = 0; i < 11; i++) { const y = 500 + i * 25, l = 197 - i * 1.4, r = 389 + i * 1.4; rolls += `<path d="M${l} ${y}H${r}Q${r + 5} ${y + 12} ${r} ${y + 25}H${l}Q${l - 5} ${y + 12} ${l} ${y}Z" fill="url(#r)" stroke="#5f5f5f" stroke-width="1.6"/>`; }
  const skirt = await svg(`<defs><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d8d8d"/><stop offset=".35" stop-color="#b8b8b8"/><stop offset="1" stop-color="#7b7b7b"/></linearGradient><linearGradient id="v"><stop offset="0" stop-opacity=".22"/><stop offset=".25" stop-opacity="0"/><stop offset=".8" stop-opacity="0"/><stop offset="1" stop-opacity=".25"/></linearGradient></defs>${rolls}<path d="M197 500H389L404 775H182Z" fill="url(#v)"/><path d="M293 500V775" stroke="#e9e9e9" stroke-width="4"/><path d="M289 500V775M297 500V775" stroke="#666" stroke-width="1.2"/>`);
  // 기본 몸의 손·종아리를 2칸 두껍게 겹쳐 옷감처럼
  const skin = (w, rects) => { const [c, x] = sheet(); x.save(); x.beginPath(); rects.forEach((r) => x.rect(...r)); x.clip(); for (const [dx, dy] of [[-2, 0], [2, 0], [0, 2], [0, 0]]) x.drawImage(im[w + '/base'], dx, dy, W, H); x.restore(); return [c, x]; };
  for (const w of ['yul', 'byeol']) {
    { const [c, x] = sheet(); for (const [dx, dy] of [[-2, 0], [2, 0], [0, 0]]) x.drawImage(im[w + '/longsleeve'], dx, dy, W, H); flat(c, 160); x.save(); fit(w, x); x.drawImage(sweat, 0, 0, W, H); x.restore(); save(w, 'sweatshirt', c, 160); }
    { const [q, y] = sheet(); for (const [dx, dy] of [[-3, 0], [3, 0], [0, 2], [0, 0]]) y.drawImage(im[w + '/longsleeve'], dx, dy, W, H); flat(q, 160);
      y.save(); fit(w, y); y.clearRect(192, 492, 202, 40); y.globalCompositeOperation = 'destination-out'; y.beginPath(); y.moveTo(238, 200); y.lineTo(346, 200); y.lineTo(332, 236); y.lineTo(292, 342); y.lineTo(252, 236); y.fill(); y.restore();   // 깃 사이로 안쪽 옷이 보여요
      const [c, x] = sheet(); x.save(); fit(w, x); x.drawImage(tail, 0, 0, W, H); x.clearRect(186, 470, 212, 22); x.restore(); x.drawImage(q, 0, 0, W, H); x.save(); fit(w, x); x.drawImage(front, 0, 0, W, H); x.restore(); save(w, 'coat', c, 160); }
    { const [c, x] = sheet(); x.drawImage(im[w + '/longsleeve'], 0, 0, W, H); flat(c, 165); x.save(); fit(w, x); x.drawImage(hood, 0, 0, W, H); x.restore(); save(w, 'hoodie', c, 165); }
    { const [q, y] = sheet(); y.drawImage(im[w + '/padding'], 0, 0, W, H); flat(q, 158); y.save(); fit(w, y); y.clearRect(199, 502, 188, 60); y.restore();   // 밑단 고무줄은 지우고 긴 자락을 이어요
      const [c, x] = sheet(); x.save(); fit(w, x); x.drawImage(skirt, 0, 0, W, H); x.restore(); x.drawImage(q, 0, 0, W, H); save(w, 'longpadding', c, 156); }
    { const top = w === 'yul' ? 700 : 712, [c, x] = skin(w, [[190, top, 200, 150]]); flat(c, 210);
      const [f, y] = sheet(); y.drawImage(im[w + '/socks'], 0, 0, W, H); flat(f, 210); x.drawImage(f, 0, 0, W, H);
      x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(0,0,0,.13)'; x.fillRect(180, top, 220, 15); save(w, 'longsocks', c, 210); }
    { const y0 = w === 'yul' ? 518 : 526, [c, x] = skin(w, [[90, y0, 82, 90], [408, y0, 90, 90]]); flat(c, 165); 
      // 손목단: 손목보다 조금 넓고 끝이 둥근 고무뜨기 띠
      const hands = [[90, 82], [408, 90]].map(([l, n]) => { const q = x.getImageData(l * S, (y0 + 8) * S, n * S, 1).data; let a = n * S, z = 0; for (let i = 0; i < n * S; i++) if (q[i * 4 + 3] > 128) { a = Math.min(a, i); z = i; } return [l + a / S - 3, (z - a) / S + 6]; });
      for (const [l, n] of hands) {
        x.beginPath(); x.roundRect(l, y0 - 1, n, 17, 5); x.fillStyle = '#a9a9a9'; x.fill(); x.strokeStyle = '#5f5f5f'; x.lineWidth = 1.8; x.stroke();
        x.beginPath(); for (let i = 5; i < n - 2; i += 5) { x.moveTo(l + i, y0 + 2); x.lineTo(l + i, y0 + 13); } x.strokeStyle = '#848484'; x.lineWidth = 1.4; x.stroke();
      }
      save(w, 'fingergloves', c, 165); }
  }
  return res;
}, { src, COLOR });
await b.close();

const mf = new URL('manifest.json', DIR), man = JSON.parse(readFileSync(mf, 'utf8'));
for (const w in out) for (const n in out[w]) {
  const { box, href } = out[w][n], [x, y, bw, bh] = box, who = w === 'yul' ? '율이' : '별이';
  writeFileSync(new URL(`${w}/${n}.svg`, DIR), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 960" width="580" height="960"><title>${who} ${TITLE[n]}</title><image x="${x}" y="${y}" width="${bw}" height="${bh}" href="${href}"/></svg>`);
  const L = man.layers.find((l) => l.id === n); L.bbox[w] = L.bbox[w === 'yul' ? 'boy' : 'girl'] = box.map(Math.round);
  man.cards[w][n] = { file: `${w}/${n}.svg`, vb: [x - 4, y - 4, bw + 8, bh + 8], sheet: true };
  console.log(w, n, box.join(' '), Math.round(href.length / 1024) + 'KB');
}
writeFileSync(mf, JSON.stringify(man, null, 1) + '\n');
