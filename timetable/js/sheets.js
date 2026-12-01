// sheets.js — 인쇄물: 오늘 시간표 학습지(쉬움·보통, A4 세로 한 장) · 과목 카드(코팅용)
import { RAINBOW, esc, toDate, dayLong, lenClass, waitImages, fallbackIcon, imgTag } from './util.js';

const MASCOT = 'img/jeongmuni.png';
const SCISSORS = `<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="7" r="3" fill="none" stroke="#5A5A5A" stroke-width="2"/><circle cx="6" cy="17" r="3" fill="none" stroke="#5A5A5A" stroke-width="2"/><path d="M8.5 8.5L20 18M8.5 15.5L20 6" stroke="#5A5A5A" stroke-width="2" stroke-linecap="round"/></svg>`;
export const PLACE_ICON = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><path d="M60 8c-21 0-38 16-38 37 0 28 38 67 38 67s38-39 38-67C98 24 81 8 60 8z" fill="#FFD3D3" stroke="#404040" stroke-width="4" stroke-linejoin="round"/><path d="M40 54V38l20-12 20 12v16z" fill="#fff" stroke="#404040" stroke-width="4" stroke-linejoin="round"/><rect x="54" y="42" width="12" height="12" fill="#FF6B6B" stroke="#404040" stroke-width="3"/></svg>');

// 날짜로 정해지는 섞기(다시 인쇄해도 같은 순서)
function shuffled(arr, seed) {
  const a = arr.slice(); let s = seed % 2147483647 || 7;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  if (a.length > 1 && a.every((x, i) => x === arr[i])) a.push(a.shift());
  return a;
}
const img = (it, extra = '') => imgTag(it, extra);

export function rowsWithLunch(day, ctx) {
  const items = day.items.slice(0, 7);
  const L = ctx.bell.lunch ? ctx.bell.lunchAfter : 99;
  const out = [];
  let placed = false;
  items.forEach(it => { if (!placed && it.period > L) { out.push({ lunch: true }); placed = true; } out.push(it); });
  if (!placed && L < 99 && items.length && items[items.length - 1].period >= L) out.push({ lunch: true });
  return out;
}
function head(day, ctx, level) {
  const d = toDate(day.ymd);
  const sub = level === 'easy'
    ? `${esc(dayLong(day.ymd))} · ${esc(ctx.clsLabel || '')} · 쉬움`
    : `${d.getMonth() + 1}월 ____일 ____요일 · 보통`;
  return `<div class="ws-head">${level === 'easy' ? `<img src="${MASCOT}" alt="정이와 무니">` : ''}<div class="t"><div>오늘의 시간표</div><div>${sub}</div></div><div class="ws-name">이름</div></div>`;
}

function easySheet(day, ctx) {
  const rows = rowsWithLunch(day, ctx);
  const n = rows.length, k = n > 7 ? 7 / n : 1;
  const H = (mm, f = k) => (mm * f).toFixed(1) + 'mm';
  let h = `<section class="sheet"><div class="ws easy">${head(day, ctx, 'easy')}<div class="ws-guide">같은 그림을 찾아 붙여요</div><div class="ws-rows">`;
  rows.forEach(r => {
    if (r.lunch) {
      h += `<div class="ws-row" style="height:${H(17)}"><div class="badge lunchb">점심</div><div class="slot lunchs">${img(ctx.lunch)}<span>점심</span></div></div>`;
    } else {
      h += `<div class="ws-row" style="height:${H(22)}"><div class="badge" style="background:${RAINBOW[(r.period - 1) % RAINBOW.length]}">${r.period}교시</div><div class="slot" style="height:${H(21)}">${img(r)}<span>${esc(r.display)}</span></div></div>`;
    }
  });
  h += `</div><div class="cutzone"><div class="lab">${SCISSORS}잘라서 붙여요</div><div class="cuts">`;
  const seed = +day.ymd;
  shuffled(day.items.slice(0, 7), seed).forEach(it => {
    h += `<div class="cut"><div class="cd${it.border === 'green' ? ' green' : ''}">${img(it)}<span class="${lenClass(it.display, 4, 6)}">${esc(it.display)}</span></div></div>`;
  });
  h += `</div></div></div></section>`;
  return h;
}

function clockSVG(hh, mm, label) {
  const a = ((hh % 12) + mm / 60) * 30, b = mm * 6;
  const hand = (deg, len) => { const r = (deg - 90) * Math.PI / 180; return [60 + len * Math.cos(r), 60 + len * Math.sin(r)].map(v => v.toFixed(1)); };
  const [hx, hy] = hand(a, 28), [mx, my] = hand(b, 42);
  let nums = '';
  for (let i = 1; i <= 12; i++) { const r = (i * 30 - 90) * Math.PI / 180; nums += `<text x="${(60 + 41 * Math.cos(r)).toFixed(1)}" y="${(64.5 + 41 * Math.sin(r)).toFixed(1)}">${i}</text>`; }
  let ticks = '';
  for (let i = 0; i < 60; i++) { const r = i * 6 * Math.PI / 180, o = 52, l = i % 5 ? 49.5 : 47; ticks += `<line x1="${(60 + o * Math.cos(r)).toFixed(1)}" y1="${(60 + o * Math.sin(r)).toFixed(1)}" x2="${(60 + l * Math.cos(r)).toFixed(1)}" y2="${(60 + l * Math.sin(r)).toFixed(1)}" stroke="#404040" stroke-width="${i % 5 ? 1 : 2}"/>`; }
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(label)}"><circle cx="60" cy="60" r="55" fill="#FFF8E1" stroke="#404040" stroke-width="4"/>${ticks}<g fill="#404040" font-family="Jua,sans-serif" font-size="12.5" text-anchor="middle">${nums}</g><path d="M60 60L${hx} ${hy}" stroke="#404040" stroke-width="5.5" stroke-linecap="round"/><path d="M60 60L${mx} ${my}" stroke="#FF4D4D" stroke-width="3.5" stroke-linecap="round"/><circle cx="60" cy="60" r="4" fill="#404040"/></svg>`;
}

function normalSheet(day, ctx) {
  const rows = rowsWithLunch(day, ctx);
  const n = rows.length, k = n > 7 ? 7 / n : 1;
  const H = mm => (mm * k).toFixed(1) + 'mm';
  let h = `<section class="sheet"><div class="ws normal">${head(day, ctx, 'normal')}<div class="ws-guide">① 과목 카드를 붙여요 &#160; ② 낱말을 따라 써요</div><div class="ws-rows">`;
  rows.forEach(r => {
    if (r.lunch) h += `<div class="ws-row" style="height:${H(16)}"><div class="badge lunchb">점심</div><div class="slot lunchs">${img(ctx.lunch)}</div><span class="trace solid">점심</span><span class="wline"></span></div>`;
    else h += `<div class="ws-row" style="height:${H(18.5)}"><div class="badge" style="background:${RAINBOW[(r.period - 1) % RAINBOW.length]};height:${H(16)}">${r.period}교시</div><div class="slot"></div><span class="trace ${[...r.display].length > 4 ? 'long' : ''}">${esc(r.display)}</span><span class="wline"></span></div>`;
  });
  h += `</div>`;
  // ③ 지금은 몇 교시?
  const ps = day.items.map(x => x.period).filter(p => ctx.bell.time[p]);
  if (ps.length >= 2) {
    const kp = ps[(+day.ymd.slice(6)) % ps.length];
    const t = ctx.bell.time[kp];
    const at = t.from + 10, hh = Math.floor(at / 60), mm = at % 60;
    const i = ps.indexOf(kp), start = Math.max(0, Math.min(i - 1, ps.length - 3));
    const choices = ps.slice(start, start + 3);
    h += `<div class="clockbox">${clockSVG(hh, mm, `${hh}시 ${mm}분을 가리키는 시계`)}<div><div class="q">③ 지금은 몇 교시? <small>동그라미 해요</small></div><div class="ch">${choices.map(p => `<span>${p}교시</span>`).join('')}</div></div></div>`;
  }
  h += `<div class="cutzone"><div class="lab">${SCISSORS}잘라서 붙여요 (그림만 있는 카드)</div><div class="cuts six" style="grid-template-columns:repeat(${Math.max(6, day.items.length)},1fr)">`;
  shuffled(day.items.slice(0, 7), +day.ymd + 3).forEach(it => {
    h += `<div class="cut"><div class="cd${it.border === 'green' ? ' green' : ''}">${img(it)}</div></div>`;
  });
  h += `</div></div></div></section>`;
  return h;
}

export function worksheetHTML(day, level) { return level === 'normal' ? normalSheet(day, this) : easySheet(day, this); }

export function cardsHTML(week, ctx) {
  const seen = new Map();
  week.days.forEach(d => d.items.forEach(it => { if (!seen.has(it.display)) seen.set(it.display, Object.assign({}, it, { name: it.display, kind: it.border === 'green' ? 'green' : 'blue' })); }));
  const places = new Set([week.days.map(d => d.lunchPlace).find(Boolean) || '급식실']);
  week.days.forEach(d => d.items.forEach(it => { if (it.place) places.add(it.place); }));
  const list = [...seen.values()];
  list.push(Object.assign({}, ctx.lunch, { name: '점심', kind: 'red' }));
  places.forEach(p => { const ic = ctx.placeIcon && ctx.placeIcon(p); list.push({ name: p, icon: (ic && ic.src) || PLACE_ICON, alt: ic && ic.alt, fallback: (ic && ic.fallback) || PLACE_ICON, fb: p, kind: 'red' }); });
  const per = 12; let h = '';
  for (let i = 0; i < list.length; i += per) {
    h += `<section class="sheet"><div class="cards">` + list.slice(i, i + per).map(c =>
      `<div class="scard ${c.kind === 'red' ? 'red' : c.kind === 'green' ? 'green' : ''}">${img(c)}<span class="${lenClass(c.name, 3, 5)}">${esc(c.name)}</span></div>`).join('') +
      `</div><div class="cards-foot">서울정문학교 과목 카드 · ${esc(ctx.clsLabel || '')} · 파랑 = 과목, 빨강 = 장소, 연두 = 창의적 체험활동 · 잘라서 코팅해요</div></section>`;
  }
  return h;
}

async function doPrint(html, title) {
  const area = document.getElementById('printArea');
  area.innerHTML = html;
  await waitImages(area);
  try { await document.fonts.ready; } catch (e) {}
  const old = document.title; document.title = title;
  if (window.__TT_NO_PRINT) { document.body.classList.add('preview-print'); return; }
  setTimeout(() => { window.print(); document.title = old; }, 50);
}
export function printWorksheet(day, level, ctx) {
  if (!day || !day.items.length) { alert(day && day.off ? `이 날은 쉬는 날(${day.off})이에요. 위에서 요일을 눌러 다른 날을 골라 주세요.` : '이 날은 시간표가 없어요. 위에서 요일을 눌러 다른 날을 골라 주세요.'); return; }
  return doPrint(worksheetHTML.call(ctx, day, level), `오늘의시간표_${level === 'normal' ? '보통' : '쉬움'}_${day.ymd}`);
}
export function printCards(week, ctx) {
  if (!week || !week.any) return;
  return doPrint(cardsHTML(week, ctx), `과목카드_${ctx.fileLabel || ''}`);
}
export { fallbackIcon };
