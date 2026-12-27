// 「다 같이」 순서 안의 「친구마다 따로」 시험: node weather/test/flag/flag-split.pw.mjs [출력폴더]
//  (a) 「고치기」로 단계에 넣기(한 번만)와 친구마다 할 공부 고치기 · (b) 누르면 친구마다 자기 공부 · (c) 다 하기 전에는 선생님이 꾹, 다 하면 바로 이어 하기 · (d) 새로고침·친구 화면·✓ 취소 · (e) 마지막 단계면 보상
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-split';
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

const steps = '.fst-top .fst-s';
const pg = await page(); await pg.go('10:05'); await seed(pg); await pg.today();
await pg.tap('[data-ftd="grp-2-1"]'); check(await pg.n('.fst-tg .fst-kid') === 6, '다 같이 여섯 명');
// 고치기
await pg.evaluate(() => JMFlagKit.unlock()); await pg.tap('.ftd-top [data-hold="edit"]');
check(await pg.n('[data-ftd="fse-v-0-2"]') === 0, '(a) 넣기 전에는 「친구마다 할 공부 고치기」가 없음');
await pg.tap('[data-ftd="fse-s-0-2-1"]'); await pg.screenshot({ path: OUT + '/1-pick.png' }); await pg.tap('[data-s="solo"]');
check(/친구마다 따로/.test(await pg.txt(steps + ':nth-child(2)')), '(a) 둘째 단계가 「친구마다 따로」'); await pg.screenshot({ path: OUT + '/2-edit.png' });
await pg.tap('[data-ftd="fse-s-0-2-2"]'); await pg.tap('[data-s="solo"]'); check(await pg.n('.fst-name') === 1, '(a) 두 번은 못 넣음'); await pg.tap('.fst-name [data-s="x"]');
await pg.tap('[data-ftd="fse-v-0-2"]'); check(await pg.n('.fst-ln') === 6 && await pg.n('.fst-ln .fst-e.fst-ej') === 6, '(a) 친구마다 할 공부 고치기'); await pg.screenshot({ path: OUT + '/3-editkids.png' });
await pg.tap('[data-ftd="fse-s-1-2-0"]'); check(await pg.n('.fst-name [data-s="solo"]') === 0, '(a) 친구 한 명의 단계에는 없음'); await pg.tap('.fst-name [data-s="n2"]'); check(/쓰기/.test(await pg.txt(L(1) + '.fst-s')), '(a) 그 친구 단계만 바뀜');
await pg.tap('[data-ftd="fse-v-0-2"]'); check(await pg.n('.fst-tg') === 1 && /듣기/.test(await pg.txt(steps)), '(a) 다 같이 순서로 돌아옴'); await pg.tap('[data-ftd="ed-off"]'); await pg.evaluate(() => JMFlagKit.lock());
// 하기
await pg.tap(steps + ':nth-child(1)'); await pg.two(steps + ':nth-child(2)');
check(await pg.n('.fst-ln') === 6 && await pg.n('.fst-ln .fst-ok') === 0 && await pg.n('.fst-vok') === 1 && /친구마다 따로/.test(await pg.txt('.fst-vnow')), '(b) 두 번 눌러도 친구마다 자기 공부 판만 열림');
check(/정리하기/.test(await pg.txt(L(1) + '.fst-next')), '(b) 끝나면 다 같이 무엇을 할지 보임');
await pg.tap(L(1) + '.fst-s'); check(await pg.n(L(1) + '.fst-ok') === 1 && await pg.n('.fst-ln .fst-ok') === 1, '(b) ✓ 는 그 친구에게만'); await pg.screenshot({ path: OUT + '/4-split.png' });
await pg.tap('.fst-vgo'); check(await pg.n('.fst-split') === 1, '(c) 아직이면 짧게 눌러서는 안 넘어감');
await pg.go('10:06'); await pg.today(); check(await pg.n('.fst-split') === 1 && await pg.n(L(1) + '.fst-ok') === 1, '(d) 새로고침해도 이어짐');
await pg.tap(L(2) + '.fst-who'); check(await pg.n('.fst-mine .fst-next') === 1, '(d) 친구 화면도 자기 공부'); await pg.tap('.fst-mine .fst-s'); await pg.screenshot({ path: OUT + '/5-hub.png' });
await pg.evaluate(() => { JMFlagHub.close(); JMFlagToday.open(); }); await pg.waitForTimeout(700); check(await pg.n(L(2) + '.fst-ok') === 1, '(d) 친구 화면에서 한 것이 판에도');
await pg.tap('[data-ftd="grp-2-1"]'); check(await pg.n('.fst-tg') === 1 && await pg.n('.fst-top .fst-ok') === 1, '(d) 「다 같이」를 누르면 ✓ 없이 순서로'); await pg.tap(steps + ':nth-child(2)'); check(await pg.n('.fst-ln .fst-ok') === 2, '(d) 다시 들어가면 하던 그대로');
await pg.locator('.fst-vgo').hover(); await pg.mouse.down(); await pg.waitForTimeout(1200); await pg.mouse.up(); await pg.waitForTimeout(700);
check(await pg.n('.fst-tg') === 1 && await pg.n('.fst-top .fst-ok') === 2 && await pg.n('.fst-top .fst-nx') === 1, '(c) 선생님이 꾹 누르면 ✓ 되고 다음 단계로'); await pg.screenshot({ path: OUT + '/6-back.png' });
await pg.evaluate(() => JMFlagKit.lock()); await pg.tap(steps + ':nth-child(2)'); check(await pg.n('.fst-top .fst-ok') === 1, '(d) ✓ 를 누르면 취소'); await pg.tap(steps + ':nth-child(2)');
for (let i = 1; i <= 6; i++) for (let s = 1; s <= 3; s++) if (await pg.n(L(i) + '.fst-s:nth-child(' + s + '):not(.fst-ok)')) await pg.tap(L(i) + '.fst-s:nth-child(' + s + ')');
check(await pg.n('.fst-next.fst-open') === 6 && await pg.n('.fst-rw') === 0 && /6명 중 6명/.test(await pg.txt('.fst-via')), '(c) 여섯 명 모두 다 함, 보상은 아직'); await pg.screenshot({ path: OUT + '/7-all.png' });
await pg.tap('.fst-vgo'); check(await pg.n('.fst-top .fst-ok') === 2, '(c) 모두 다 하면 바로 이어 하기');
await pg.tap('.fst-prize'); await pg.tap('[data-s="z1"]'); await pg.tap(steps + ':nth-child(3)'); check(await pg.n('.fst-rw') === 1, '(e) 순서가 끝나면 보상'); await pg.tap('.fst-rw [data-s="x"]');
// 마지막 단계가 친구마다 따로
await pg.evaluate(() => { const k = 'jm-weather.flag.start', o = JSON.parse(localStorage.getItem(k)), r = JMFlag.room(); o.s[r + '|0|1-3'] = { on: 1, n: 1, t: ['친구마다 따로'] }; localStorage.setItem(k, JSON.stringify(o)); }); await pg.tap('[data-ftd="per-3"]');
await pg.tap('.fst-prize'); await pg.tap('[data-s="z1"]'); await pg.tap(steps); check(/보상/.test(await pg.txt('.fst-next')), '(e) 마지막이면 끝나고 보상'); await pg.screenshot({ path: OUT + '/8-three.png' });
for (let i = 1; i <= 3; i++) for (let s = 1; s <= 3; s++) await pg.tap(L(i) + '.fst-s:nth-child(' + s + ')');
await pg.tap('.fst-vgo'); check(await pg.n('.fst-rw') === 1, '(e) 이어 하기를 누르면 보상'); await pg.tap('.fst-rw [data-s="x"]');
await pg.evaluate(() => { JMFlagKit.unlock(); JMFlagToday.close(); JMFlagStart.setup({}); }); await pg.waitForTimeout(700); check(await pg.n('.fst-row') === 3 && await pg.n('.fst-gp') === 1, '(a) 「교시마다 공부 정하기」에도 친구마다 할 공부'); await pg.screenshot({ path: OUT + '/9-setup.png' });
check(errs.length === 0, '화면 오류 0 ' + errs.slice(0, 3).join(' | '));
await b.close(); console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과'); process.exit(fails.length ? 1 : 0);
