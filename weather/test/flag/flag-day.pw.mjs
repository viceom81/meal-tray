// 특수학급 「보는 날 바꾸기」 시험(Playwright, node): node weather/test/flag/flag-day.pw.mjs [출력폴더]
//  토요일에 열면 쉬는 날 → 「다음 월요일 시간표로 보기」 → 월요일 친구가 나와요 · ◀ ▶ 는 월~금만
//  학습 화면 날짜도 같이 바뀜 · 「오늘로」 · 다음 날이 되면 저절로 오늘 · 정문은 그대로
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'); // 전역 설치된 playwright 도 찾도록 require 로 불러요
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-day';
mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const fails = [];
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };

const Q = 'date=2026-12-12&time=10:05'; // 토요일
const BB = 'http://wt.test/weather/index.html?school=baebong&' + Q;
const JM = 'http://wt.test/weather/index.html?' + Q;

const b = await chromium.launch();
async function ctxnew(w = 1920, h = 1080) {
  const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'ko-KR', reducedMotion: 'no-preference' });
  await c.route(() => true, (route) => {
    const url = route.request().url();
    if (!url.startsWith('http://wt.test/')) return route.abort();
    let p = decodeURIComponent(url.split('?')[0].replace('http://wt.test', ''));
    let fp = join(ROOT, p);
    if (existsSync(fp) && statSync(fp).isDirectory()) fp = join(fp, 'index.html');
    if (!existsSync(fp)) return route.fulfill({ status: 404, body: 'nf' });
    return route.fulfill({ status: 200, body: readFileSync(fp), contentType: TYPES[extname(fp)] || 'application/octet-stream' });
  });
  return c;
}
async function openPage(c, url) {
  const pg = await c.newPage(), errs = [];
  pg.on('pageerror', (e) => errs.push('PE ' + e));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) errs.push('CE ' + m.text()); });
  await pg.goto(url);
  try { await pg.waitForFunction(() => !document.documentElement.classList.contains('jm-boot'), null, { timeout: 60000 }); } catch (e) {}
  await pg.waitForTimeout(3000);
  return { pg, errs };
}
const click = async (pg, sel) => { await pg.locator(sel).first().click({ force: true }); await pg.waitForTimeout(300); };


const c = await ctxnew();
const { pg, errs } = await openPage(c, BB);
check(await pg.evaluate(() => !!window.JMFlagDay), '배봉: 보는 날 코드가 실렸어요');
await pg.evaluate(() => {
  const F = window.JMFlag, FS = window.JMFlagStudent, r = F.rooms()[0];
  window.JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 2);
  F.putStu(r, 1, { g: 1, c: 1 }); F.putStu(r, 2, { g: 2, c: 1 });
  FS.putVisit(r, 1, { 1: [2] }); FS.putVisit(r, 2, { 2: [3] });
  window.JMFlagToday.open({ view: 'day' });
});
await pg.waitForTimeout(400);
check(await pg.locator('.ftd-rest').count() === 1 && /12일 토요일/.test(await pg.locator('.ftd-dtxt').innerText()), '토요일: 쉬는 날 + 날짜 12일 토요일');
await pg.screenshot({ path: OUT + '/1-토요일.png' });
await click(pg, '[data-ftd="day-mon"]');
check(/14일 월요일/.test(await pg.locator('.ftd-dtxt').innerText()), '「다음 월요일 시간표로 보기」 → 14일 월요일');
check(await pg.locator('.ftd-path .ftd-chip').count() === 1 && await pg.locator('.ftd-dnote').count() === 1 && await pg.locator('[data-ftd="day-today"]').count() === 1, '월요일에 오는 친구 1명 · 「바꿔서 보는 중」 표시 · 「오늘로」 단추');
await pg.screenshot({ path: OUT + '/2-월요일로.png' });
await click(pg, '[data-ftd="day-next"]');
check(/15일 화요일/.test(await pg.locator('.ftd-dtxt').innerText()) && await pg.locator('.ftd-path .ftd-chip').count() === 1, '▶ → 15일 화요일, 화요일 친구');
await click(pg, '[data-ftd="day-prev"]'); await click(pg, '[data-ftd="day-prev"]');
check(/11일 금요일/.test(await pg.locator('.ftd-dtxt').innerText()), '◀ 두 번 → 토·일 건너뛰고 11일 금요일');
await pg.locator('.ftd-dpick').evaluate((el) => { el.value = '2026-12-16'; el.dispatchEvent(new Event('change', { bubbles: true })); });
await pg.waitForTimeout(300);
check(/16일 수요일/.test(await pg.locator('.ftd-dtxt').innerText()), '달력으로 16일 수요일 고르기');
await pg.evaluate(() => { const r = window.JMFlag.rooms()[0]; window.JMFlagToday.close(); window.JMFlagHub.open(r, 1); });
await pg.waitForTimeout(800);
check(/12월 16일 수요일/.test(await pg.locator('.fbd-hd h2 small').innerText()), '학습 화면도 16일 수요일');
await pg.evaluate(() => { window.JMFlagHub.close(); window.JMFlagToday.open({ view: 'day' }); });
await click(pg, '[data-ftd="day-today"]');
check(/12일 토요일/.test(await pg.locator('.ftd-dtxt').innerText()) && await pg.locator('.ftd-dnote').count() === 0 && !(await pg.evaluate(() => localStorage.getItem('jm-weather.flag.day'))), '「오늘로」 → 토요일, 저장값 지움');
// 다음 날이 되면 저절로 돌아와요
await pg.evaluate(() => localStorage.setItem('jm-weather.flag.day', JSON.stringify({ at: '2026-12-11', to: '2026-12-14' })));
await pg.evaluate(() => { window.JMFlagToday.close(); window.JMFlagToday.open({ view: 'day' }); });
check(/12일 토요일/.test(await pg.locator('.ftd-dtxt').innerText()), '어제 바꾼 날짜는 오늘 저절로 풀려요');
check(errs.length === 0, '배봉 콘솔 오류 0 ' + errs.join(' | '));

const c3 = await ctxnew();
const p3 = await openPage(c3, JM);
check(await p3.pg.evaluate(() => !window.JMFlagDay), '정문에는 보는 날 코드가 없어요');
check(p3.errs.length === 0, '정문 콘솔 오류 0');
await b.close();
console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과');
process.exit(fails.length ? 1 : 0);
