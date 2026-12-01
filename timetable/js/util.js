// util.js — 날짜·글자·그림 도우미
export const WD = '일월화수목금토';
export const RAINBOW = ['#FF3B3B', '#FF8A00', '#E0B000', '#2FA84F', '#2E8BE6', '#7B4FD6', '#C2185B', '#00897B'];
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
export const toDate = s => new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8));
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
export const mondayOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const w = x.getDay(); x.setDate(x.getDate() - (w === 0 ? 6 : w - 1)); return ymd(x); };
export const md = s => `${+s.slice(4, 6)}.${+s.slice(6, 8)}`;
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dayLong = s => { const d = toDate(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일`; };
export const mins = hhmm => { const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || '')); return m ? +m[1] * 60 + +m[2] : null; };
export const nowMins = d => d.getHours() * 60 + d.getMinutes();
// 주 이름: 그 주 목요일이 있는 달의 몇째 주
export function weekName(mon) { const thu = toDate(addDays(mon, 3)); return `${thu.getMonth() + 1}월 ${Math.ceil(thu.getDate() / 7)}주`; }
export const lenClass = (s, a = 4, b = 6) => { const n = [...String(s || '')].length; return n > b ? 'xlong' : n > a ? 'long' : ''; };

// 그림이 없거나 못 불러오면: 첫 글자를 넣은 동그라미 그림
const FALLBACK_COLORS = ['#FFE08A', '#BDEBFC', '#FFD3D3', '#D5EFC0', '#E7D9FF', '#FFE2C2'];
export function fallbackIcon(name) {
  const ch = [...String(name || '?')][0] || '?';
  const c = FALLBACK_COLORS[[...String(name)].reduce((a, x) => a + x.charCodeAt(0), 0) % FALLBACK_COLORS.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="${c}" stroke="#404040" stroke-width="4"/><text x="60" y="78" font-family="Jua, sans-serif" font-size="52" text-anchor="middle" fill="#404040">${esc(ch)}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
// 과목 그림 <img>: 코어 그림 주소(src → alt → fallback) + 마지막엔 글자 동그라미
export function imgTag(it, extra = '') {
  return `<img src="${esc(it.icon || fallbackIcon(it.fb))}" alt="" data-fb="${esc(it.fb || it.display || '')}"${it.alt ? ` data-alt="${esc(it.alt)}"` : ''}${it.fallback ? ` data-fallback="${esc(it.fallback)}"` : ''} ${extra}>`;
}
export function wireIconFallback(root, coreOnError) {
  root.addEventListener('error', e => {
    const t = e.target;
    if (!t || t.tagName !== 'IMG' || t.dataset.fb == null || t.dataset.fbDone) return;
    const a = t.dataset.alt, f = t.dataset.fallback;
    const canCore = (a && !t.dataset.triedAlt) || (f && t.src !== f && !t.dataset.triedFb);
    if (canCore && coreOnError) { if (!(a && !t.dataset.triedAlt)) t.dataset.triedFb = '1'; coreOnError(t); return; }
    t.dataset.fbDone = '1'; t.src = fallbackIcon(t.dataset.fb);
  }, true);
}

// 과목 그림 → PNG dataURL (PPT용, SVG도 래스터로). src → alt → fallback → 글자 동그라미 순서로 시도
const pngCache = new Map();
async function loadImg(url) { const img = new Image(); img.crossOrigin = 'anonymous'; img.src = url; await img.decode(); return img; }
export async function toPNG(it, px = 240) {
  const urls = [it.icon, it.alt, it.fallback].filter(Boolean);
  const key = urls.join('|') + '|' + px;
  if (pngCache.has(key)) return pngCache.get(key);
  const p = (async () => {
    let img = null;
    for (const u of urls) { try { img = await loadImg(u); break; } catch (e) {} }
    if (!img) img = await loadImg(fallbackIcon(it.fb || it.display));
    const c = document.createElement('canvas'); c.width = px; c.height = px;
    const x = c.getContext('2d');
    const nw = img.naturalWidth || px, nh = img.naturalHeight || px, r = Math.min(px / nw, px / nh);
    x.drawImage(img, (px - nw * r) / 2, (px - nh * r) / 2, nw * r, nh * r);
    return c.toDataURL('image/png');
  })();
  pngCache.set(key, p);
  return p;
}
export function waitImages(root) {
  return Promise.all([...root.querySelectorAll('img')].map(i => i.complete && i.naturalWidth ? null : new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); setTimeout(r, 4000); })));
}
