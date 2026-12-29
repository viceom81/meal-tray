// 반 고르기: 나이스가 5줄만 줘도 7반까지 · 못 받으면 직접 더하기 · 정문은 그대로: node weather/test/flag/flag-classes.pw.mjs [출력폴더]
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), OUT = process.argv[2] || '/tmp/flag-classes'; mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let bad = 0; const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const COUNT = { 1: 7, 2: 5, 3: 6, 4: 6, 5: 8, 6: 6 }, b = await chromium.launch();
async function open(q, down) {
  const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: 'block', locale: 'ko-KR' }), asked = [], errs = [];
  await c.route(() => true, (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === 'open.neis.go.kr') {
      const ep = u.pathname.split('/').pop(), p = u.searchParams, g = p.get('GRADE'); if (ep === 'classInfo') asked.push(g);
      if (down) return r.abort();
      const n = ep === 'classInfo' ? COUNT[g] : ep === 'elsTimetable' && +p.get('PERIO') < 6 ? 5 : 0;
      const row = Array.from({ length: Math.min(5, n) }, (_, i) => ep === 'classInfo' ? { GRADE: g, CLASS_NM: String(i + 1) } : { ALL_TI_YMD: '202612' + String(7 + i).padStart(2, '0'), PERIO: p.get('PERIO'), ITRT_CNTNT: p.get('CLASS_NM') === '7' ? '수학' : '국어' });
      return r.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: n ? { [ep]: [{ head: [{ list_total_count: n }] }, { row }] } : { RESULT: { CODE: 'INFO-200' } } });
    }
    if (u.hostname !== 'wt.test') return r.abort();
    let f = join(ROOT, decodeURIComponent(u.pathname)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: TYPES[extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' });
  });
  const p = await c.newPage(); p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto('http://wt.test/weather/index.html?' + q + 'date=2026-12-07&time=10:05');
  await p.waitForFunction(() => !document.documentElement.classList.contains('jm-boot') && window.JMTT && window.JMFlag, null, { timeout: 60000 });
  return { c, p, asked, errs };
}
const nums = (p, sel) => p.locator(sel).allInnerTexts().then((a) => a.map((x) => parseInt(x, 10)).join());
const start = async (p) => { await p.waitForFunction(() => window.JMFlagSetup); await p.evaluate(() => { const F = JMFlag, r = F.rooms()[0]; JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 2); JMFlagSetup.open({ tab: 'student', no: 1, setup: true }); }); };
await Promise.all([(async () => {
  const { p, errs } = await open('school=baebong&');
  await start(p); await p.click('[data-fsu="g-1"]'); await p.waitForSelector('[data-fsu="c-7"]', { timeout: 5000 }).catch(() => {});
  check(await nums(p, '[data-fsu^="c-"]') === '1,2,3,4,5,6,7', '1학년 7반까지 나와요');
  await p.click('[data-fsu="c-7"]'); await p.waitForFunction(() => /수학/.test(document.querySelector('.fsu-card-tt').innerText), null, { timeout: 8000 }).catch(() => {});
  check(/1학년 7반/.test(await p.innerText('.fsu-ban-now')) && /수학/.test(await p.innerText('.fsu-card-tt')), '7반 시간표가 나와요');
  await p.screenshot({ path: OUT + '/1-7반까지.png' });
  await p.click('[data-fsu="g-5"]'); check(await nums(p, '[data-fsu^="c-"]') === '1,2,3,4,5,6,7,8', '5학년 8반까지');
  await p.evaluate(() => { JMFlagSetup.close(); JMFlagBoard.cls({ r: JMFlag.rooms()[0], no: 1 }); });
  check(await nums(p, '.fbd-cls [data-c^="c"]') === '1,2,3,4,5,6,7', '시간표 판의 반 고르기도 7반까지'); await p.screenshot({ path: OUT + '/2-시간표판.png' });
  check(!errs.length, '오류 없음 ' + errs);
})(), (async () => {
  const { p, errs } = await open('school=baebong&', true);
  await start(p); await p.click('[data-fsu="g-1"]'); await p.waitForFunction(() => /못 받았어요/.test(document.querySelector('.fsu-card-ban').innerText), null, { timeout: 8000 }).catch(() => {});
  check(/못 받았어요/.test(await p.innerText('.fsu-card-ban')), '못 받으면 알려 줘요');
  for (let i = 0; i < 4; i++) await p.click('[data-fsu="cmore"]');
  check(await nums(p, '[data-fsu^="c-"]') === '1,2,3,4,5,6,7', '＋로 7반까지 더해요'); await p.click('[data-fsu="cless"]'); check(await nums(p, '[data-fsu^="c-"]') === '1,2,3,4,5,6', '더한 반 빼기');
  await p.screenshot({ path: OUT + '/3-직접더하기.png' });
  await p.click('[data-fsu="c-6"]'); check(/1학년 6반/.test(await p.innerText('.fsu-ban-now')), '더한 반을 고를 수 있어요');
  check(!errs.length, '오류 없음 ' + errs);
})(), (async () => {
  const { p, asked, errs } = await open('');
  await p.waitForTimeout(3000); check(!asked.length && await p.locator('.fl-cmore').count() === 0 && !errs.length, '정문은 반 목록을 새로 묻지 않아요 ' + asked + errs);
})()]);
await b.close(); console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
