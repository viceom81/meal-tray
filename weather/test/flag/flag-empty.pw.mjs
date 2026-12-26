// 특수학급 시간표의 빈칸(수업 없음)과 「다른 날 수업 가져오기」 시험: node weather/test/flag/flag-empty.pw.mjs [출력폴더]
//  (a) 빈칸은 특수 표시가 있어도 수업 없음 · (b) 시간표를 못 받으면 표시를 그대로 믿기 · (c) 다른 주의 수업을 빈칸으로 옮기기 · (d) 되돌리기 · (e) 친구 화면에서도
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-edit';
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
// 나이스 대신 보관본을 넣어요: 월 1~5교시, 화 1~5, 수 1~4, 목 1~5, 금 없음(쉬는 날) · 다음 주는 수요일이 5교시
const seed = (pg, neis) => pg.evaluate((neis) => {
  const F = JMFlag, FS = JMFlagStudent, r = F.rooms()[0]; try { JMFlagSetup.close(); } catch (e) {} F.setRoom(r); F.setCount(r, 3);
  [1, 1, 2].forEach((g, i) => F.putStu(r, i + 1, { g, c: 1 }));
  const all = [1, 2, 3, 4, 5, 6]; FS.putVisit(r, 1, { 1: all, 2: all, 3: all, 4: all, 5: all }); FS.putVisit(r, 2, { 1: [2, 6] }); FS.putVisit(r, 3, { 1: [2, 6] });
  const S = ['국어', '수학', '체육', '사회', '미술'], w = (o) => { const d = {}; for (const [k, n] of Object.entries(o)) d[k] = S.slice(0, n); return { at: Date.now(), days: d }; };
  if (neis) for (const c of ['초등-1-1', '초등-2-1']) {
    localStorage.setItem('jm-weather.tt.week.' + c + '.20261207', JSON.stringify(w({ 20261207: 5, 20261208: 5, 20261209: 4, 20261210: 5 })));
    localStorage.setItem('jm-weather.tt.week.' + c + '.20261214', JSON.stringify(w({ 20261214: 5, 20261215: 5, 20261216: 5, 20261217: 5, 20261218: 5 })));
  }
}, neis);
const q = (pg, f) => pg.evaluate(f), setup = async (pg) => { await pg.evaluate(() => JMFlagSetup.open({ setup: true, tab: 'student', no: 1 })); await pg.waitForTimeout(700); };
const on = (pg, no, d) => pg.evaluate(([no, d]) => JMFlagKit.visitsOn(JMFlag.room(), no, new Date(2026, 11, d)).join(), [no, d]);
const E = (k) => '[data-fsu="' + k + '"]', M = (k) => '[data-m="' + k + '"]';

const pg = await page(); await pg.go('10:05'); await seed(pg, true); await pg.evaluate(() => { for (const n of [1, 3]) JMFlagDayTT.cells(JMFlag.room(), n); }); await pg.waitForTimeout(300);
await setup(pg);
check(await pg.n('.fsu-nocls') === 11 && await pg.n('.fsu-tt .fsu-badge-btn') === 19, '(a) 빈칸 11개는 「수업 없음」, 딱지는 수업이 있는 19칸만 ' + await pg.n('.fsu-nocls') + '/' + await pg.n('.fsu-tt .fsu-badge-btn'));
check(/오는 시간 19칸/.test(await pg.txt('.fsu-stu-next')), '(a) 오는 시간도 19칸으로 셈'); await pg.screenshot({ path: OUT + '/1-빈칸.png' });
check(await on(pg, 1, 11) === '' && await on(pg, 2, 7) === '2', '(a) 쉬는 날과 6교시 빈칸은 안 오는 것');
await pg.tap(E('tab-room')); check(await pg.n('.fsu-sum tbody tr:nth-child(6) .fsu-chip') === 0 && await pg.n('.fsu-sum tbody tr:nth-child(2) td:nth-child(2) .fsu-chip') === 3, '(a) 종합표'); await pg.tap(E('tab-student'));
// (c) 다음 주 수요일 5교시 → 이번 주 월요일 6교시
await pg.tap(E('e-1-6')); check(await pg.n(E('pbring')) === 1, '(c) 빈칸을 누르면 「다른 날 수업 가져오기」'); await pg.screenshot({ path: OUT + '/2-빈칸을_누르면.png' });
await pg.tap(E('pbring')); check(await pg.locator(M('c-4-1')).isDisabled() && await pg.locator(M('c-0-6')).isDisabled(), '(c) 빈칸과 자기 자리는 못 고름');
await pg.tap(M('w+')); await pg.tap(M('c-2-5')); const t = await pg.txt('.fmv-dl p'); check(/12월 16일 수요일 5교시 미술/.test(t) && /16일은 수업이 4시간/.test(t) && /7일은 6시간/.test(t), '(c) 두 날의 시간 수를 미리 알려 줌'); check(/함께 옮겨져요/.test(t), '(c) 같은 반 친구 안내'); await pg.screenshot({ path: OUT + '/3-가져오기.png' });
await pg.keyboard.press('Escape'); await pg.waitForTimeout(650); check(await pg.n('.fmv') === 0 && await pg.n('.fsu-wrap') === 1, '(c) Esc 는 위 창만 닫음');
await pg.tap(E('e-1-6')); await pg.tap(E('pbring')); await pg.tap(M('w+')); await pg.tap(M('c-2-5')); await pg.tap(M('ok'));
check(/가져옴/.test(await pg.txt('.fsu-tt tbody tr:nth-child(6) td:nth-child(2)')), '(c) 「가져옴」 표시'); await pg.screenshot({ path: OUT + '/4-가져온뒤.png' });
check(await on(pg, 1, 7) === '1,2,3,4,5,6' && await on(pg, 2, 7) === '2' && await on(pg, 3, 7) === '2', '(c) 이 교실에 오던 친구만 옮긴 시간에도 옴');
check(await on(pg, 1, 16) === '1,2,3,4' && await on(pg, 1, 14) === '1,2,3,4,5', '(c) 원래 자리는 수업 없음, 다음 월요일은 그대로');
check(await q(pg, () => JMFlagKit.rows(JMFlag.room(), 1).some((x) => x.period === 6) && !JMFlagKit.rows(JMFlag.room(), 1, new Date(2026, 11, 14)).some((x) => x.period === 6)), '(c) 월요일은 5교시까지인 학년도 그날만 6교시');
await pg.tap(E('v-1-6')); check(await on(pg, 1, 7) === '1,2,3,4,5', '(c) 가져온 칸의 딱지 바꾸기'); await pg.tap(E('v-1-6'));
// (d)
await pg.tap(E('wk-next')); check(/옮김/.test(await pg.txt('.fsu-tt tbody tr:nth-child(5) td:nth-child(4)')), '(d) 원래 날에는 「옮김」'); await pg.tap(E('e-3-5')); await pg.tap(E('punmove'));
check(await on(pg, 1, 7) === '1,2,3,4,5' && await on(pg, 1, 16) === '1,2,3,4,5' && await q(pg, () => !localStorage.getItem('jm-weather.flag.move')), '(d) 어느 쪽에서든 두 칸이 함께 돌아감');
await pg.tap(E('close')); await pg.waitForTimeout(300);
// (e) 친구 화면
await pg.evaluate(() => { JMFlagKit.unlock(); JMFlagHub.open(JMFlag.room(), 1); }); await pg.waitForTimeout(700); await pg.tap('[data-hold="edit"]'); await pg.tap('[data-fhb="tab-week"]'); await pg.tap('[data-fhb="wt-2-5"]');
check(await pg.locator('.fbd-wb').first().isDisabled(), '(e) 빈칸은 일반·특수를 고르지 않음'); await pg.screenshot({ path: OUT + '/5-친구화면.png' });
await pg.tap('[data-t="bring"]'); await pg.tap(M('c-3-5')); await pg.tap(M('ok')); check(await on(pg, 1, 9) === '1,2,3,4,5' && await on(pg, 1, 10) === '1,2,3,4', '(e) 친구 화면에서 가져오기');
await pg.tap('[data-fhb="wt-2-5"]'); await pg.tap('[data-t="unmove"]'); check(await on(pg, 1, 9) === '1,2,3,4' && await on(pg, 1, 10) === '1,2,3,4,5', '(e) 친구 화면에서 되돌리기');
// (b)
const p2 = await page(); await p2.go('10:05'); await seed(p2, false); await setup(p2); await p2.waitForTimeout(800); check(await p2.n('.fsu-nocls') === 0 && await on(p2, 2, 7) === '2,6', '(b) 시간표를 못 받은 날은 표시를 그대로 믿음');
check(errs.length === 0, '화면 오류 0 ' + errs.slice(0, 3).join(' | '));
await b.close(); console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과'); process.exit(fails.length ? 1 : 0);
