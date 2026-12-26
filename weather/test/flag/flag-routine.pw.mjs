// 특수학급 「오늘 일과」 시험(Playwright, node): node weather/test/flag/flag-routine.pw.mjs [출력폴더]
//  (a) 오늘 우리 교실 → 친구 → 일과 · 학습 화면 단추 · 끝낸 친구 칩에 ★
//  (b) 수준 2·3에 따라 고르는 개수·글자 카드·문장틀·장소 맞히기 · 할 일 없으면 단계 빠짐
//  (c) 칭찬 별 · 5개면 보상 고르기 · 선생님 기록(꾹, 추천 점선, 눌러야 저장)
//  (d) 기록에 별칭 없음 · 정문은 파일을 받지 않음 · 콘솔 오류 0
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'); // 전역 설치된 playwright 도 찾도록 require 로 불러요
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-routine';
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
const click = async (pg, sel) => { await pg.locator(sel).first().click(); await pg.waitForTimeout(300); };

const c = await ctxnew();
const { pg, errs } = await openPage(c, BB);
check(await pg.evaluate(() => !!window.JMFlagRoutine), '(a) 배봉: 오늘 일과 코드가 실렸어요');
await pg.evaluate(() => {
  const F = window.JMFlag, FS = window.JMFlagStudent, r = F.rooms()[0];
  window.JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 3);
  F.putStu(r, 1, { g: 1, c: 1 }); F.putStu(r, 2, { g: 2, c: 1 });
  FS.putVisit(r, 1, { 1: [2] }); FS.putVisit(r, 2, { 1: [2, 3] }); FS.putVisit(r, 3, null);
  const h = { s: {}, done: {} }; h.s[r + '|1'] = { todo: ['인사하기', '정리하기'], lvl: 2 }; h.s[r + '|2'] = { todo: [], lvl: 3 };
  localStorage.setItem('jm-weather.flag.hub', JSON.stringify(h));
  window.JMFlagToday.open({ view: 'day' });
});
await pg.waitForTimeout(400);
await click(pg, '[data-ftd="stu-1"]'); await click(pg, '[data-fhb="routine"]');
check(await pg.locator('.frt-wrap').count() === 1, '(a) 오늘 우리 교실에서 친구 → 「오늘 일과」');
check(await pg.locator('.frt-st').count() === 6, '(a) 위쪽 시각 일과표 6단계(할 일이 있어서)');
check(await pg.locator('.frt-find').count() === 3 && await pg.locator('.frt-txt').count() === 0, '(b) 수준 2 나 찾기: 그림 카드 3장');
await pg.screenshot({ path: OUT + '/1-나찾기.png' });
await click(pg, '[data-frt="find-2"]');
check(await pg.locator('.frt-find.frt-no').count() === 1 && await pg.locator('.frt-msg').count() === 1, '(b) 틀리면 「다시 찾아봐요」');
await click(pg, '[data-frt="find-1"]');
check(await pg.locator('.frt-find.frt-yes').count() === 1 && await pg.locator('[data-frt="next"]').count() === 1, '(b) 맞히면 「왔어요」와 다음 단추');
await click(pg, '[data-frt="next"]');
check(await pg.locator('.frt-mood').count() === 4, '(b) 수준 2 마음 표정 4가지');
await click(pg, '[data-frt="mood-happy"]');
await pg.screenshot({ path: OUT + '/2-마음표정.png' });
await click(pg, '[data-frt="next"]');
check(await pg.locator('.frt-friend').count() === 1, '(b) 같은 교시에 오는 친구 1명에게 인사');
await click(pg, '[data-frt="hi-2"]');
check(await pg.locator('.frt-bubble').count() === 1, '(b) 인사 말풍선');
await pg.screenshot({ path: OUT + '/3-친구인사.png' });
await click(pg, '[data-frt="next"]');
check(await pg.locator('.frt-place').count() === 2, '(b) 수준 2 지금 → 다음 카드 2장');
await pg.screenshot({ path: OUT + '/4-지금다음.png' });
await click(pg, '[data-frt="next"]');
check(await pg.locator('.frt-todo').count() === 2, '(b) 할 일 2개');
await click(pg, '[data-frt="td-0"]');
check(await pg.locator('.frt-todo.frt-on').count() === 1, '(b) 할 일 체크');
await click(pg, '[data-frt="next"]');
check(await pg.locator('.frt-slot.frt-got').count() === 1, '(c) 칭찬 별 1개');
await pg.screenshot({ path: OUT + '/5-칭찬별.png' });
await click(pg, '.frt-teach');
check(await pg.locator('.frt-ht').count() === 0, '(c) 선생님 기록은 짧게 누르면 안 열림');
const bb = await pg.locator('.frt-teach').boundingBox();
await pg.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await pg.mouse.down(); await pg.waitForTimeout(1500); await pg.mouse.up(); await pg.waitForTimeout(300);
check(await pg.locator('.frt-ht').count() === 1, '(c) 꾹 누르면 선생님 기록');
check(await pg.locator('[data-frt="help-find-3"].frt-sug').count() === 1, '(c) 나 찾기 1번 틀림 → 3점 추천(점선)');
await click(pg, '[data-frt="help-find-3"]');
await pg.screenshot({ path: OUT + '/6-선생님기록.png' });
const saved = await pg.evaluate(() => JSON.parse(localStorage.getItem('jm-weather.flag.routine')));
const dk = Object.keys(saved.d)[0];
check(saved.d[dk].help.find === 3 && saved.d[dk].m === 'happy' && saved.d[dk].done === 1, '(c) 기록 저장: 도움 3점 · 마음 · 끝');
await click(pg, '[data-frt="back"]');
check(await pg.locator('.frt-ht').count() === 0 && await pg.locator('.frt-wrap').count() === 1, '(a) 기록에서 「뒤로」 → 일과');
await click(pg, '[data-frt="back"]');
check(await pg.locator('.fbd-rt').count() === 1, '(a) 학습 화면에 「오늘 일과」 단추');
await pg.evaluate(() => { window.JMFlagHub.close(); window.JMFlagToday.open({ view: 'day' }); });
await pg.waitForTimeout(300);
check(await pg.locator('[data-ftd="stu-1"] .ftd-done').count() >= 1, '(a) 오늘 우리 교실 칩에 ★와 마음 표정');
await pg.screenshot({ path: OUT + '/7-오늘교실_별.png' });
// 수준 3 + 별 5개
await pg.evaluate(() => { const r = window.JMFlag.rooms()[0], o = JSON.parse(localStorage.getItem('jm-weather.flag.routine')); o.star[r + '|2'] = 4; localStorage.setItem('jm-weather.flag.routine', JSON.stringify(o)); window.JMFlagToday.close(); window.JMFlagRoutine.open(r, 2); });
await pg.waitForTimeout(300);
check(await pg.locator('.frt-find.frt-txt').count() === 3, '(b) 수준 3 나 찾기: 별칭 글자 카드');
await pg.screenshot({ path: OUT + '/8-수준3_나찾기.png' });
await click(pg, '[data-frt="find-2"]'); await click(pg, '[data-frt="next"]');
check(await pg.locator('.frt-mood').count() === 6, '(b) 수준 3 마음 표정 6가지');
await click(pg, '[data-frt="mood-worry"]');
check(await pg.locator('.frt-why .frt-chip').count() === 5, '(b) 수준 3 문장틀 「왜냐하면」');
await pg.screenshot({ path: OUT + '/9-수준3_마음.png' });
await click(pg, '[data-frt="next"]'); await click(pg, '[data-frt="hi-1"]'); await click(pg, '[data-frt="next"]');
check(await pg.locator('.frt-pq').count() === 2, '(b) 수준 3 다음 교시 장소 맞히기');
await click(pg, '[data-frt="when-sp"]');
check(await pg.locator('.frt-pq.frt-yes').count() === 1, '(b) 3교시도 특수학급 → 정답');
await click(pg, '[data-frt="next"]');
check(await pg.locator('.frt-st').count() === 5, '(b) 할 일이 없으면 할 일 단계는 빠짐');
check(await pg.locator('.frt-prize .frt-pz').count() === 6, '(c) 별 5개 → 보상 고르기 6개(수준 3)');
await click(pg, '[data-frt="pz-1"]');
await pg.screenshot({ path: OUT + '/10-보상고르기.png' });
const keys = await pg.evaluate(() => { const o = []; for (let i = 0; i < localStorage.length; i++) o.push(localStorage.key(i) + '=' + localStorage.getItem(localStorage.key(i))); return o.join('\n'); });
check(!/보리|다솜|새싹/.test(keys.split('\n').filter((l) => /flag\.routine/.test(l)).join('')), '(d) 일과 기록에 별칭이 없음');
check(errs.length === 0, '(d) 배봉 콘솔 오류 0 ' + errs.slice(0, 3).join(' | '));
// 폰
const c2 = await ctxnew(412, 915);
const p2 = await openPage(c2, BB);
await p2.pg.evaluate(() => { const F = window.JMFlag, FS = window.JMFlagStudent, r = F.rooms()[0]; window.JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 4); FS.putVisit(r, 1, { 1: [2] }); window.JMFlagRoutine.open(r, 1); });
await p2.pg.waitForTimeout(400);
await p2.pg.screenshot({ path: OUT + '/11-폰.png' });
check(p2.errs.length === 0, '(d) 폰 콘솔 오류 0');
const c3 = await ctxnew();
const p3 = await openPage(c3, JM);
check(await p3.pg.evaluate(() => !window.JMFlagRoutine && ![...document.scripts].some((s) => /flag-routine/.test(s.src))), '(d) 정문은 flag-routine.js 를 받지 않음');
check(p3.errs.length === 0, '(d) 정문 콘솔 오류 0');
await b.close();
console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과');
process.exit(fails.length ? 1 : 0);
