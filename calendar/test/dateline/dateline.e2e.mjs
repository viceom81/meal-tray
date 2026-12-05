// 날짜 한 줄 + 카드 창 안 점검 / 스크린샷: node calendar/test/dateline/dateline.e2e.mjs [스크린샷폴더]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const H = 'file://' + fileURLToPath(new URL('./harness.html', import.meta.url));
const OUT = process.argv[2];
if (OUT) mkdirSync(OUT, { recursive: true });
const VP = { fold: [884, 1104], r1820: [1820, 2048], w16x9: [1600, 900], phoneL: [844, 390], phoneP: [390, 844] };
const DATES = [['2026-12-05', '오늘 12월 5일 토요일'], ['2025-10-09', '오늘 10월 9일 목요일'], ['2026-01-01', '오늘 1월 1일 목요일']];
const STEPS = ['month', 'date', 'weekday', 'yttm', 'cal', 'events'];
const b = await chromium.launch(); let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
for (const level of ['easy', 'normal']) for (const [vn, [w, h]] of Object.entries(VP)) for (const [d, text] of DATES) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(H + '?date=' + d + '&level=' + level);
  for (let i = 0; i < 7; i++) {
    await pg.evaluate(i => window.__act.go(i), i); await pg.waitForTimeout(60);
    const tag = `${level}/${vn}/${d}/step${i + 1}`;
    const r = await pg.evaluate(() => {
      const root = document.querySelector('.jmcal').getBoundingClientRect(), st = document.querySelector('.jc-stage').getBoundingClientRect();
      const L = document.querySelector('.jc-line'), line = L && !L.hidden ? { t: L.textContent.replace(/\s+/g, ' ').trim(), r: L.getBoundingClientRect(), fs: parseFloat(getComputedStyle(L).fontSize) * st.width / 1920 } : null;
      const cards = [...document.querySelectorAll('.jc-main .jc-card, .jc-main .jc-day')].map(e => e.getBoundingClientRect());
      const main = document.querySelector('.jc-main').getBoundingClientRect();
      return { root, st, line, cards, main, step: window.__act.step };
    });
    if (i < 6) {
      ok(r.line && r.line.t === text, tag + ' 한 줄 문구: ' + (r.line && r.line.t));
      if (vn === 'fold') ok(r.line.fs >= 40, tag + ' 폴드 글자 ' + r.line.fs.toFixed(1) + 'px');
      ok(r.line.r.left >= r.st.left - 1 && r.line.r.right <= r.st.right + 1, tag + ' 줄이 창 안(가로)');
      ok(r.cards.every(c => c.top >= r.line.r.bottom - 1), tag + ' 카드가 줄과 안 겹침');
      ok(r.cards.every(c => c.left >= r.st.left - 2 && c.right <= r.st.right + 2 && c.bottom <= r.st.bottom + 2), tag + ' 카드가 창 안');
    } else ok(r.line === null, tag + ' 정리 화면엔 줄 없음(날짜가 크게 나옴)');
    if (OUT && level === 'easy') await pg.screenshot({ path: `${OUT}/${vn}_${d}_step${i + 1}-${STEPS[i] || 'final'}.png` });
  }
  ok(errs.length === 0, 'JS 오류 ' + errs.join('|'));
  await pg.close();
}
// 첫 오답 뒤: 맞는 부분 강조 + 카드 hint (강조 '없음'이어도)
{
  const pg = await b.newPage({ viewport: { width: 884, height: 1104 } });
  await pg.goto(H + '?date=2026-12-05&level=easy&mode=off'); await pg.waitForTimeout(100);
  ok(await pg.locator('.jc-line b.em').count() === 0, '강조 없음 모드: 처음엔 강조 없음');
  await pg.locator('.jc-mcard:not([data-m="12"])').first().click();
  ok(await pg.locator('.jc-line .jl-m.em.point').count() === 1, '오답 뒤 12월 강조');
  ok(await pg.locator('.jc-mcard.hint[data-m="12"]').count() === 1, '오답 뒤 정답 카드 hint');
  await pg.goto(H + '?date=2026-12-05&level=easy&mode=always'); await pg.waitForTimeout(100);
  ok(await pg.locator('.jc-line .jl-m.em').count() === 1 && await pg.locator('.jc-line .jl-d.em').count() === 0, '항상: 몇 월 칸만 강조');
  await pg.goto(H + '?date=2026-12-05&level=easy&mode=first'); await pg.waitForTimeout(100);
  ok(await pg.locator('.jc-line .jl-m.em').count() === 1, '첫 단계만: 1단계 강조');
  await pg.evaluate(() => window.__act.go(1)); await pg.waitForTimeout(60);
  ok(await pg.locator('.jc-line b.em').count() === 0, '첫 단계만: 2단계엔 강조 없음');
  // 음성: 줄을 먼저 읽고 질문
  await pg.evaluate(() => { window.__said = []; window.__act.go(2); }); await pg.waitForTimeout(450);
  const said = await pg.evaluate(() => window.__said);
  ok(said[0] === '오늘은 12월 5일 토요일이에요. 오늘은 무슨 요일이에요?', '음성 순서: ' + said[0]);
  await pg.close();
}
await b.close(); console.log('dateline e2e OK (' + n + ')');
