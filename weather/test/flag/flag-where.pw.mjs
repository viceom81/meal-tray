// 「교시마다 공부 정하기」: 안 오는 친구도 흐리게 · 다른 날과 다른 교시 고치기: node weather/test/flag/flag-where.pw.mjs [출력폴더]
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-where';
mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const fails = [];
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const b = await chromium.launch(), errs = [];
async function page() {
  const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: 'block', locale: 'ko-KR', reducedMotion: 'no-preference', acceptDownloads: true });
  await c.route(() => true, (route) => {
    const url = route.request().url(); if (!url.startsWith('http://wt.test/')) return route.abort();
    let fp = join(ROOT, decodeURIComponent(url.split('?')[0].replace('http://wt.test', ''))); if (existsSync(fp) && statSync(fp).isDirectory()) fp = join(fp, 'index.html');
    return existsSync(fp) ? route.fulfill({ status: 200, body: readFileSync(fp), contentType: TYPES[extname(fp)] || 'application/octet-stream' }) : route.fulfill({ status: 404, body: 'nf' });
  });
  const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push('' + e));
  pg.go = async (t) => {
    await pg.goto('http://wt.test/weather/index.html?school=baebong&date=2026-12-07&time=' + t); // 월요일
    await pg.waitForFunction(() => !document.documentElement.classList.contains('jm-boot') && window.JMFlagToday && window.JMFlagFile && window.JMTT, null, { timeout: 30000 }); await pg.waitForTimeout(1200);
    await pg.evaluate(() => { window.said = []; const s = JMBoard.speak; JMBoard.speak = (t) => { said.push(t); }; JMBoard.sayOn = () => true; void s; });
  };
  pg.today = async () => { await pg.evaluate(() => JMFlagToday.open()); await pg.waitForTimeout(700); };
  pg.n = (s) => pg.locator(s).count(); pg.txt = (s) => pg.locator(s).first().innerText();
  pg.tap = async (s) => { await pg.locator(s).first().click({ timeout: 6000 }); await pg.waitForTimeout(650); };
  pg.two = async (s) => { const q = await pg.locator(s).first().boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2; await pg.mouse.click(x, y); await pg.waitForTimeout(150); await pg.mouse.click(x, y); await pg.waitForTimeout(650); };
  return pg;
}
const seed = (pg) => pg.evaluate(() => {
  const F = JMFlag, FS = JMFlagStudent, r = F.rooms()[0], T = JMTT.core; try { JMFlagSetup.close(); } catch (e) {} F.setRoom(r); F.setCount(r, 6);
  const g = [1, 1, 2, 3, 5, 6], v = [[2, 3], [2, 3], [2], [2, 3], [2, 4], [2, 5]];
  for (let i = 1; i <= 6; i++) { F.putStu(r, i, { g: g[i - 1], c: 1 }); FS.putVisit(r, i, { 1: v[i - 1] }); }
  for (const x of [1, 2, 3, 5, 6]) ['국어', '수학', '체육', '사회', '미술'].forEach((s, p) => T.setOverride({ classKey: { course: '초등', grade: x, classNo: 1, nickname: '' }, scope: 'weekly', weekday: 1, period: p + 1, subject: s }));
  const p = JSON.parse(localStorage.getItem('jm-weather.flag.prof') || '{}'); p[r] = Object.assign(p[r] || {}, { 2: { ch: 7, nick: '우주별' } }); localStorage.setItem('jm-weather.flag.prof', JSON.stringify(p));
});
const L = (i) => '.fst-ln:nth-child(' + i + ') ';
const pg = await page(), open = async () => { await pg.evaluate(() => { JMFlagToday.close(); JMFlagStart.setup({}); }); await pg.waitForTimeout(700); }, K = (k) => '[data-k="' + k + '"]';
await pg.go('10:05'); await seed(pg); await open();
check(await pg.n('.fst-row') === 6 && await pg.n('.fst-gone') === 0, '(a) 2교시는 모두 와요');
await pg.tap(K('p-3')); check(await pg.n('.fst-row') === 3 && await pg.n('.fst-gone') === 3 && await pg.n('.fst-gone .fst-rc img, .fst-gone .fst-rc svg') >= 3 && /2학년 1반 · 체육/.test(await pg.txt('.fst-gone')), '(a) 3교시: 안 오는 셋은 흐린 얼굴, 이름, 있는 곳'); await pg.screenshot({ path: OUT + '/1.png' });
await pg.tap(K('all')); check(await pg.n('.fst-gp') === 1 && await pg.n('.fst-sp:not(.fst-gone)') === 3 && await pg.n('.fst-gone') === 3, '(a) 다 같이에서도 누가 어디 있는지'); await pg.tap(K('solo'));
// 다른 날 고치기
await pg.tap(K('d-next')); check(/12월 8일 화요일/.test(await pg.txt('.fst-day')) && await pg.n('.fst-gone') === 6, '(b) 다음 날');
await pg.tap(K('d-prev')); await pg.tap(K('d-prev')); check(/12월 4일 금요일/.test(await pg.txt('.fst-day')), '(b) 앞 날은 주말을 건너뛰어요');
await pg.locator('.fst-dp').fill('2026-12-14'); await pg.waitForTimeout(700); check(/12월 14일 월요일/.test(await pg.txt('.fst-day')) && await pg.n('.fst-row') === 3, '(b) 날짜를 골라 그날로');
await pg.tap('.fst-gone ' + K('f-3')); check(/12월 14일/.test(await pg.txt('.fbd-dl')) && /3교시/.test(await pg.txt('.fbd-dl')), '(b) 고치기 창에 그날과 교시');
await pg.tap('[data-t="sp"]'); await pg.tap('[data-t="save"]'); check(await pg.n('.fst-row') === 4 && await pg.n('.fst-gone') === 2, '(b) 이 교실로 바꾸면 바로 옮겨 와요'); await pg.screenshot({ path: OUT + '/2.png' });
await pg.tap(K('d-today')); check(/12월 7일/.test(await pg.txt('.fst-day')) && await pg.n('.fst-row') === 3, '(b) 이날만 바뀌고 오늘은 그대로');
await pg.tap(K('f-1')); await pg.tap('[data-t="gn"]'); await pg.tap('[data-t="save"]'); check(await pg.n('.fst-row') === 2 && await pg.n('.fst-gone') === 4, '(b) 오는 친구를 우리 반으로');
// 쉬는 날
await pg.locator('.fst-dp').fill('2026-12-13'); await pg.waitForTimeout(700); check(await pg.n('.fst-gone') === 6 && /쉬는 날/.test(await pg.txt('.fst-gone')) && await pg.n('.fst-gone .fbd-pill') === 0, '(c) 일요일에도 모두 흐리게 보여요'); await pg.screenshot({ path: OUT + '/3.png' });
await pg.tap(K('d-next')); check(/12월 14일 월요일/.test(await pg.txt('.fst-day')), '(c) 다음 학교 가는 날로');
// 닫으면 보던 날, 다른 날 기록도 그대로
await pg.tap(K('__back')); check(/12월 7일/.test(await pg.txt('.ftd-date')) && await pg.evaluate(() => !JMFlagDay.get()), '(d) 뒤로 가면 보던 오늘');
await pg.evaluate(() => JMFlagDay.set('2026-12-14')); await pg.today(); await pg.tap('.fst-ln .fst-s'); await open(); await pg.tap(K('d-next')); await pg.tap(K('min-3')); await pg.tap(K('__back')); check(await pg.n('.fst-ok') === 1 && /12월 14일/.test(await pg.txt('.ftd-date')), '(d) 다른 날을 고쳐도 보던 날의 ✓ 는 남아요');
await pg.tap('[data-ftd="per-6"]'); check(await pg.n('.ftd-rest .fst-gone') === 6, '(e) 오늘 우리 교실에서도 빈 교시에 흐린 친구'); await pg.screenshot({ path: OUT + '/4.png' });
await pg.setViewportSize({ width: 400, height: 800 }); await open(); await pg.screenshot({ path: OUT + '/5.png' });
check(errs.length === 0, '화면 오류 0 ' + errs.slice(0, 3).join(' | '));
await b.close(); console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과'); process.exit(fails.length ? 1 : 0);
