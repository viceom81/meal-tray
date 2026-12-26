// 「오늘 우리 교실」 탭 두 개 시험: node weather/test/flag/flag-tabs.pw.mjs [출력폴더]
//  (a) 지금 교시: 오는 친구 모두 · (b) 교시 고르기와 따로/다 같이 · (c) 1~6교시 모두와 몇 단계 했는지 · (d) 끝난 뒤·다른 날도 같은 모양, ✓ 와 보상 · (e) 칸은 두 탭 같은 자리
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-tabs';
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

const pg = await page(); await pg.go('10:05'); await seed(pg); await pg.today();
check(await pg.n('.fst-ln') === 6 && /2교시[\s\S]*지금/.test(await pg.txt('.fst-bt')) && await pg.n('.fst-per') === 6, '(a) 지금 2교시, 오는 친구 여섯 명');
const at = async () => { const q = await pg.locator('.ftd-slots').boundingBox(); return Math.round(q.x + q.width); }, x0 = await at();
await pg.tap(L(1) + '.fst-s'); await pg.tap('[data-ftd="view-day"]');
check(await pg.n('.ftd-row') === 6 && await pg.n('.ftd-row:nth-child(2) .ftd-chip') === 6 && await pg.n('.ftd-pg .ftd-on') === 1, '(c) 교시마다 누가 오는지, 한 단계 했음');
check(await at() === x0, '(e) 우리 교실 칸은 같은 자리');
await pg.tap('[data-ftd="go-3"]'); check(await pg.n('.fst-ln') === 3 && /3교시/.test(await pg.txt('.fst-bt')), '(b) 3교시를 누르면 그 교시 친구 셋');
await pg.tap('[data-ftd="grp-3-1"]'); check(await pg.n('.fst-tg .fst-kid') === 3 && await pg.evaluate(() => !JMFlagKit.unlocked()), '(b) 다 같이로 바꿔도 선생님 잠금은 그대로');
await pg.tap('[data-ftd="grp-3-0"]'); await pg.tap('[data-ftd="per-6"]'); check(/6교시에는 오는 친구가 없어요/.test(await pg.txt('.ftd-rest')), '(b) 아무도 안 오는 교시');
await pg.tap('[data-ftd="per-2"]'); check(await pg.n('.fst-ln') === 6 && await pg.n('.fst-ln .ftd-ring') === 6, '(b) 지금 교시로 돌아옴'); await pg.screenshot({ path: OUT + '/1.png' });
// 끝난 뒤
await pg.go('18:30'); await pg.today(); check(await pg.n('.fst-ln') === 1 && /5교시[\s\S]*끝났어요/.test(await pg.txt('.fst-bt')), '(d) 수업이 끝나면 마지막 교시');
await pg.tap('.fst-prize'); await pg.tap('[data-s="z1"]'); for (let i = 1; i <= 3; i++) await pg.tap('.fst-s:nth-child(' + i + ')');
check(await pg.n('.fst-rw') === 1, '(d) 끝난 교시도 모두 ✓ 하면 보상'); await pg.tap('[data-s="go"]'); check(await pg.n('.fst-rw .fst-pie') === 1 && /5분/.test(await pg.txt('.fst-rw .fst-pie')), '(d) 노는 시간 그대로 5분'); await pg.tap('[data-s="stop"]');
await pg.tap('[data-ftd="view-day"]'); check(await pg.n('.ftd-row:nth-child(5) .ftd-full') === 1, '(d) 다 한 교시에 별');
// 다른 날
await pg.go('23:50'); await pg.evaluate(() => JMFlagDay.set('2026-12-14')); await pg.today(); check(await pg.n('.fst-ln') === 6 && /^2교시/.test(await pg.txt('.fst-bt')) && !/끝났어요/.test(await pg.txt('.fst-bt')), '(d) 다른 날은 친구가 오는 첫 교시부터');
await pg.tap(L(2) + '.fst-s'); check(await pg.n(L(2) + '.fst-ok') === 1, '(d) 다른 날에도 ✓'); await pg.screenshot({ path: OUT + '/2.png' });
check(errs.length === 0, '화면 오류 0 ' + errs.slice(0, 3).join(' | '));
await b.close(); console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과'); process.exit(fails.length ? 1 : 0);
