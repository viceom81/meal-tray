// 특수학급 수업 도구 시험(Playwright, node): node weather/test/flag/flag-tools.pw.mjs [출력폴더]
//  (a) 학습 화면 도구 줄 · 오늘 우리 교실 「수업 도구」(닫으면 돌아옴)
//  (b) 고르기판: 수준 1·2·3 → 2·4·6장, 누르면 크게, 탭 바꾸기
//  (c) 먼저-다음: 카드 바꾸기 · 그림 시계 줄어듦 · 끝나면 「다 됐어요」
//  (d) 단계 카드: 한 단계씩 · 끝 화면 · 선생님 카드 만들기(꾹)·지우기 · 저장값에 별칭 없음
//  (e) 정문은 파일을 받지 않음 · 콘솔 오류 0
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'); // 전역 설치된 playwright 도 찾도록 require 로 불러요
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-tools';
mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const fails = [];
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };

const Q = 'date=2026-12-07&time=10:05'; // 월요일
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
check(await pg.evaluate(() => !!window.JMFlagTools), '(a) 배봉: 수업 도구 코드가 실렸어요');
await pg.evaluate(() => {
  const F = window.JMFlag, FS = window.JMFlagStudent, r = F.rooms()[0];
  window.JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 3);
  F.putStu(r, 1, { g: 1, c: 1 }); F.putStu(r, 2, { g: 2, c: 1 }); F.putStu(r, 3, { g: 3, c: 1 });
  FS.putVisit(r, 1, { 1: [2] }); FS.putVisit(r, 2, { 1: [2] }); FS.putVisit(r, 3, { 1: [3] });
  const h = { s: {}, done: {} }; h.s[r + '|1'] = { todo: [], lvl: 1 }; h.s[r + '|2'] = { todo: [], lvl: 2 };
  localStorage.setItem('jm-weather.flag.hub', JSON.stringify(h));
  localStorage.setItem('jm-weather.flag.routine', JSON.stringify({ d: {}, star: {} }));
  window.JMFlagHub.open(r, 1);
});
await pg.waitForTimeout(500);
check(await pg.locator('.fbd-s').count() === 2, '(a) 수준 1 학생 화면의 칸 2개');
await pg.screenshot({ path: OUT + '/1-학생화면.png' });
await pg.evaluate(() => { window.JMFlagHub.close(); window.JMFlagTools.open('choice', window.JMFlag.rooms()[0], 1); }); await pg.waitForTimeout(300);
check(await pg.locator('.ftl-wrap').count() === 1 && await pg.locator('.fhb-wrap').count() === 0, '(a) 고르기판이 열리고 학습 화면은 닫혀요');
check(await pg.locator('.ftl-cc').count() === 2, '(b) 수준 1: 카드 2장');
await pg.screenshot({ path: OUT + '/2-고르기판_수준1.png' });
await click(pg, '[data-ftl="pick-0"]');
check(await pg.locator('.ftl-bigcard').count() === 1 && /화장실/.test(await pg.locator('.ftl-bigt').innerText()), '(b) 누르면 크게 「화장실 가고 싶어요」');
await pg.screenshot({ path: OUT + '/3-고르기판_크게.png' });
await click(pg, '[data-ftl="unpick"]');
await click(pg, '[data-ftl="tab-want"]');
check(await pg.locator('.ftl-tab.ftl-on').innerText() === '하고 싶어요' && await pg.locator('.ftl-cc').count() === 2, '(b) 「하고 싶어요」 탭');
await pg.evaluate(() => { const r = window.JMFlag.rooms()[0]; window.JMFlagTools.open('choice', r, 2); });
check(await pg.locator('.ftl-cc').count() === 4, '(b) 수준 2: 카드 4장');
await pg.evaluate(() => { const r = window.JMFlag.rooms()[0]; window.JMFlagTools.open('choice', r, 3); });
check(await pg.locator('.ftl-cc').count() === 6, '(b) 수준 3(기본): 카드 6장');
await pg.screenshot({ path: OUT + '/4-고르기판_수준3.png' });

// 먼저-다음
await click(pg, '[data-ftl="menu"]');
check(await pg.locator('.ftl-card').count() === 3, '(a) 도구 목록 3개');
await click(pg, '[data-ftl="k-ft"]');
check(await pg.locator('.ftl-ftc').count() === 2 && await pg.locator('.ftl-pie').count() === 1, '(c) 먼저·다음 카드 2장과 그림 시계');
await click(pg, '[data-ftl="slot-t"]');
await click(pg, '[data-ftl="sl-6"]');
check(/간식/.test(await pg.locator('.ftl-then').innerText()), '(c) 다음 카드를 「간식」으로 바꿔요');
await click(pg, '[data-ftl="min-1"]');
await click(pg, '[data-ftl="start"]');
await pg.waitForTimeout(2300);
const lf = await pg.locator('.ftl-left').innerText();
check(/^0:5[0-9]$/.test(lf), '(c) 시작하면 시간이 줄어요: ' + lf);
check(await pg.locator('.ftl-pie path').count() === 1, '(c) 그림 시계 조각이 줄어들어요');
await pg.screenshot({ path: OUT + '/5-먼저다음_시계.png' });
// 끝 화면: 시각을 앞당겨요
await pg.evaluate(() => { const n = Date.now; window.__now0 = n; Date.now = () => n() + 61000; });
await pg.waitForTimeout(1300);
check(await pg.locator('.ftl-done').count() === 1 && /간식/.test(await pg.locator('.ftl-done').innerText()), '(c) 끝나면 「다 됐어요! 이제 간식」');
await pg.screenshot({ path: OUT + '/6-먼저다음_끝.png' });
await pg.evaluate(() => { Date.now = window.__now0; });

// 단계 카드
await click(pg, '[data-ftl="menu"]');
await click(pg, '[data-ftl="k-steps"]');
check(await pg.locator('.ftl-cc').count() === 5, '(d) 기본 단계 카드 5묶음');
await click(pg, '[data-ftl="task-0"]');
check(await pg.locator('.ftl-dot').count() === 5 && /물을 틀어요/.test(await pg.locator('.ftl-bigt').innerText()), '(d) 손 씻기 1단계 「물을 틀어요」, 점 5개');
await pg.screenshot({ path: OUT + '/7-단계카드_1.png' });
for (let i = 0; i < 2; i++) await click(pg, '[data-ftl="snext"]');
check(await pg.locator('.ftl-dot.ftl-ok').count() === 2 && /문질러요/.test(await pg.locator('.ftl-bigt').innerText()), '(d) 했어요 2번 → 3단계, 끝난 점 2개');
await pg.screenshot({ path: OUT + '/8-단계카드_3.png' });
for (let i = 0; i < 3; i++) await click(pg, '[data-ftl="snext"]');
check(await pg.locator('.ftl-fin').count() === 1, '(d) 다 하면 「다 했어요!」');
await pg.screenshot({ path: OUT + '/9-단계카드_끝.png' });
await click(pg, '[data-ftl="tasks"]');
// 선생님 카드: 짧게 누르면 안내만
await click(pg, '[data-hold="make"]');
check(await pg.locator('.ftl-mk').count() === 0 && await pg.locator('.ftl-msg').count() === 1, '(d) 짧게 누르면 「꾹 눌러야」 안내');
const hb = pg.locator('[data-hold="make"]'); const bx = await hb.boundingBox();
await pg.mouse.move(bx.x + 20, bx.y + 20); await pg.mouse.down(); await pg.waitForTimeout(1400); await pg.mouse.up(); await pg.waitForTimeout(300);
check(await pg.locator('.ftl-mk').count() === 1, '(d) 꾹 누르면 새 단계 카드 만들기');
await pg.fill('#ftlMkT', '양치하기');
await pg.fill('.ftl-in[data-si="0"]', '칫솔에 치약');
await pg.fill('.ftl-in[data-si="1"]', '이를 닦아요');
await pg.fill('.ftl-in[data-si="2"]', '물로 헹궈요');
await pg.screenshot({ path: OUT + '/10-선생님_만들기.png' });
await click(pg, '[data-ftl="msave"]');
check(await pg.locator('.ftl-cc').count() === 6, '(d) 만든 카드가 목록에 더해져요');
const saved = await pg.evaluate(() => localStorage.getItem('jm-weather.flag.tools') || '');
check(/양치하기/.test(saved) && !/별칭|친구/.test(saved), '(d) 저장값은 카드 이름·단계만');
await click(pg, '[data-ftl="task-5"]');
check(await pg.locator('.ftl-dot').count() === 3, '(d) 만든 카드 3단계');
for (let i = 0; i < 3; i++) await click(pg, '[data-ftl="snext"]');
await click(pg, '[data-ftl="mdel"]');
check(await pg.locator('.ftl-cc').count() === 5 && !(await pg.evaluate(() => localStorage.getItem('jm-weather.flag.tools'))), '(d) 지우면 저장값도 사라져요');

// 오늘 우리 교실에서 열고 닫으면 돌아오기
await pg.evaluate(() => { window.JMFlagTools.close(); window.JMFlagToday.open({ view: 'day' }); });
await pg.waitForTimeout(400);
await click(pg, '[data-ftd="lesson"]'); await click(pg, '[data-k="a-choice"]'); await click(pg, '[data-ftl="menu"]');
check(await pg.locator('.ftl-wrap').count() === 1 && await pg.locator('.ftl-card').count() === 3, '(a) 오늘 우리 교실 → 「수업 도구」 목록');
await pg.screenshot({ path: OUT + '/11-오늘교실_도구목록.png' });
await click(pg, '[data-ftl="close"]');
check(await pg.locator('.ftl-wrap').count() === 0 && await pg.locator('.jml-home').count() === 1, '(a) 닫으면 수업으로 돌아와요');
await pg.keyboard.press('Escape');
check(errs.length === 0, '(e) 배봉 콘솔 오류 0 ' + errs.join(' | '));

// 폰 크기
const c2 = await ctxnew(390, 844);
const p2 = await openPage(c2, BB);
await p2.pg.evaluate(() => { const F = window.JMFlag, r = F.rooms()[0]; window.JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 2); window.JMFlagTools.open('ft', r, 1); });
await p2.pg.waitForTimeout(300);
await p2.pg.screenshot({ path: OUT + '/12-폰_먼저다음.png' });
check(p2.errs.length === 0, '(e) 폰 콘솔 오류 0');

// 정문
const c3 = await ctxnew();
const p3 = await openPage(c3, JM);
check(await p3.pg.evaluate(() => !window.JMFlagTools && ![...document.scripts].some((s) => /flag-tools/.test(s.src))), '(e) 정문은 flag-tools.js 를 받지 않음');
check(p3.errs.length === 0, '(e) 정문 콘솔 오류 0');
await b.close();
console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과');
process.exit(fails.length ? 1 : 0);
