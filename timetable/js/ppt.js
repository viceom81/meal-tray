// ppt.js — 이번 주 시간표 PPT (16:9). 선생님 아침 활동 PPT처럼: 요일마다 제목 슬라이드 → 시간표 판.
// 급식판과 같은 PptxGenJS(../vendor/pptxgen.bundle.js)를 브라우저에서 써요.
import { RAINBOW, dayLong, toPNG, weekName, md, addDays } from './util.js';
import { rowsWithLunch, PLACE_ICON } from './sheets.js';

const FONT = '맑은 고딕';   // 학교 윈도 PC 어디에나 있는 글꼴(굵게)
const W = 13.333, H = 7.5;
const hex = c => c.replace('#', '').toUpperCase();
const chipPt = (t, rh) => Math.round(Math.min(rh * 26, (2.0 * 72) / (Math.max(2, [...t].length) * 1.1)));

async function dataURL(url) {
  const b = await fetch(url).then(r => { if (!r.ok) throw new Error('그림을 못 불러왔어요'); return r.blob(); });
  return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
}

// 수준별 활동 안내(발표자 메모에만 넣어요 — 슬라이드 모양은 그대로)
const LEVEL_NOTE = '수준별 활동(전자칠판 ‘오늘의 시간표 활동’): 1단계 따라 놓기 · 2단계 보고 놓기(시간표를 옆에 두고) · 3단계 기억해서 놓기(잠깐 보고 가림) · 4단계 고르기·말하기(질문 활동). 학생 수준에 맞춰 PPT를 이렇게 진행해도 좋아요 — 1단계: 시간표를 켜 두고 같은 그림 짚기, 2단계: 보면서 순서 말하기, 3단계: 시간표를 가린 뒤 말하기, 4단계: “○교시는?” “점심 다음은?” 묻고 답하기.';
function addLevelNote(s) { try { if (s && typeof s.addNotes === 'function') s.addNotes(LEVEL_NOTE); } catch (e) {} }

function titleSlide(pres, day, mascot) {
  const s = pres.addSlide();
  addLevelNote(s);
  s.background = { color: 'FFFFFF' };
  s.addShape(pres.ShapeType.ellipse, { x: W / 2 - 2.6, y: 0.85, w: 5.2, h: 5.2, fill: { color: 'FFF8CC' }, line: { color: 'FFF1A8', width: 2 } });
  if (mascot) s.addImage({ data: mascot, x: W / 2 - 1.05, y: 1.05, w: 2.1, h: 1.97 });
  s.addText('오늘의 시간표', { x: 1.5, y: 3.05, w: W - 3, h: 1.4, align: 'center', valign: 'middle', fontFace: FONT, fontSize: 60, bold: true, color: '2E75B6', margin: 0 });
  s.addText(dayLong(day.ymd), { x: 1.5, y: 4.45, w: W - 3, h: 0.8, align: 'center', valign: 'middle', fontFace: FONT, fontSize: 34, color: '404040', margin: 0 });
}

function offSlide(pres, day, mascot) {
  const s = pres.addSlide();
  s.background = { color: 'C5E0B4' };
  s.addShape(pres.ShapeType.roundRect, { x: 0.55, y: 0.95, w: 12.2, h: 6.1, rectRadius: 0.55, fill: { color: 'FFFFFF' }, line: { color: 'FFFFFF', width: 0 } });
  if (mascot) s.addImage({ data: mascot, x: W / 2 - 1.3, y: 1.35, w: 2.6, h: 2.43 });
  s.addText(dayLong(day.ymd), { x: 1, y: 3.95, w: W - 2, h: 0.8, align: 'center', valign: 'middle', fontFace: FONT, fontSize: 30, bold: true, color: '404040', margin: 0 });
  s.addText('쉬는 날이에요', { x: 1, y: 4.75, w: W - 2, h: 1.1, align: 'center', valign: 'middle', fontFace: FONT, fontSize: 54, bold: true, color: 'C55A11', margin: 0 });
  s.addText(day.off, { x: 1, y: 5.85, w: W - 2, h: 0.7, align: 'center', valign: 'middle', fontFace: FONT, fontSize: 28, bold: true, color: '7F7F7F', margin: 0 });
}

async function boardSlide(pres, day, ctx, mascot) {
  const s = pres.addSlide();
  addLevelNote(s);
  s.background = { color: 'C5E0B4' };
  s.addText('오늘의 시간표', { shape: pres.ShapeType.rect, x: 0.75, y: 0.14, w: 2.8, h: 0.6, fill: { color: '6AA84F' }, color: 'FFFFFF', fontFace: FONT, fontSize: 24, bold: true, align: 'center', valign: 'middle', margin: 0 });
  s.addText(dayLong(day.ymd), { x: 3.75, y: 0.14, w: 4.5, h: 0.6, color: '385723', fontFace: FONT, fontSize: 22, bold: true, valign: 'middle', margin: 0 });
  const px = 0.55, py = 0.95, pw = 10.4, ph = 6.35;
  s.addShape(pres.ShapeType.roundRect, { x: px, y: py, w: pw, h: ph, rectRadius: 0.55, fill: { color: 'FFFFFF' }, line: { color: 'FFFFFF', width: 0 } });
  const rows = rowsWithLunch(day, ctx);
  const top = py + 0.22, avail = ph - 0.44, rh = Math.min(0.95, avail / rows.length);
  const y0 = top + (avail - rh * rows.length) / 2;
  const lunchPng = await toPNG(ctx.lunch, 200);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], y = y0 + i * rh;
    if (r.lunch) {
      s.addImage({ data: lunchPng, x: px + 0.35, y: y + rh * 0.08, w: rh * 0.84, h: rh * 0.84 });
      s.addText('맛있는 점심시간', { shape: pres.ShapeType.roundRect, rectRadius: 0.1, x: px + 0.35 + rh * 0.95, y: y + rh * 0.18, w: 3.9, h: rh * 0.64, fill: { color: 'E7E6E6' }, color: '404040', fontFace: FONT, fontSize: Math.round(rh * 27), bold: true, valign: 'middle', margin: [0, 10, 0, 10] });
      const lp = day.lunchPlace || '급식실';
      s.addText(lp, { shape: pres.ShapeType.roundRect, rectRadius: 0.15, x: px + 7.3, y: y + rh * 0.2, w: 2.2, h: rh * 0.6, fill: { color: 'FFFFFF' }, line: { color: 'FF0000', width: 3 }, color: 'D40000', fontFace: FONT, fontSize: chipPt(lp, rh), bold: true, align: 'center', valign: 'middle', margin: 0 });
      continue;
    }
    const c = hex(RAINBOW[(r.period - 1) % RAINBOW.length]);
    s.addText(String(r.period), { x: px + 0.3, y, w: 0.75, h: rh, fontFace: FONT, fontSize: Math.round(rh * 56), bold: true, color: c, align: 'center', valign: 'middle', margin: 0 });
    s.addText('교시', { x: px + 1.02, y: y + rh * 0.12, w: 0.85, h: rh * 0.8, fontFace: FONT, fontSize: Math.round(rh * 24), color: '000000', valign: 'middle', margin: 0 });
    const n = [...r.display].length;
    const fs = Math.round(Math.min(rh * 50, (4.2 * 72) / (n * 1.12)));   // 맑은 고딕 굵게: 한 글자 ≈ 1.1em
    s.addText(r.display, { x: px + 1.9, y, w: 4.3, h: rh, fontFace: FONT, fontSize: fs, bold: true, color: c, valign: 'middle', margin: 0, fit: 'shrink' });
    const ip = await toPNG(r, 220);
    s.addImage({ data: ip, x: px + 6.25, y: y + rh * 0.06, w: rh * 0.88, h: rh * 0.88 });
    if (r.place) s.addText(r.place, { shape: pres.ShapeType.roundRect, rectRadius: 0.15, x: px + 7.3, y: y + rh * 0.2, w: 2.2, h: rh * 0.6, fill: { color: 'FFFFFF' }, line: { color: 'FF0000', width: 3 }, color: 'D40000', fontFace: FONT, fontSize: chipPt(r.place, rh), bold: true, align: 'center', valign: 'middle', margin: 0 });
    if (i < rows.length - 1 && !rows[i + 1].lunch && !r.lunch) s.addShape(pres.ShapeType.line, { x: px + 0.45, y: y + rh, w: pw - 0.9, h: 0, line: { color: 'EDEFF1', width: 1 } });
  }
  if (mascot) s.addImage({ data: mascot, x: 11.0, y: 4.85, w: 2.2, h: 2.06 });
}

export async function buildWeekPPT(week, ctx) {
  if (!window.PptxGenJS) throw new Error('PPT 도구를 불러오지 못했어요. 새로고침해 주세요.');
  const pres = new window.PptxGenJS();
  pres.layout = 'LAYOUT_WIDE';
  pres.title = '우리 반 시간표';
  pres.company = '서울정문학교';
  const mascot = await dataURL('img/jeongmuni.png').catch(() => null);
  const days = week.days.filter(d => d.items.length || d.off);
  if (!week.days.some(d => d.items.length)) throw new Error('이번 주는 시간표가 없어요');
  for (const d of days) {
    if (!d.items.length) { offSlide(pres, d, mascot); continue; }
    titleSlide(pres, d, mascot); await boardSlide(pres, d, ctx, mascot);
  }
  const out = await pres.write({ outputType: 'blob' });
  if (window.JSZip) { // 클라우드 드라이브에서 열리지 않는 빈 폴더 항목 제거(급식판과 같은 처리)
    try {
      const z = await window.JSZip.loadAsync(out);
      Object.keys(z.files).forEach(k => { if (z.files[k].dir) delete z.files[k]; });
      return await z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
    } catch (e) {}
  }
  return out;
}
export function fileName(week, ctx) {
  const cls = String(ctx.fileLabel || '우리반').replace(/\s+/g, '');
  return `우리반시간표_${cls}_${weekName(week.mon).replace(/\s+/g, '')}.pptx`;
}
export async function downloadWeekPPT(week, ctx) {
  const b = await buildWeekPPT(week, ctx);
  const name = fileName(week, ctx);
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  return name;
}
export { PLACE_ICON };
