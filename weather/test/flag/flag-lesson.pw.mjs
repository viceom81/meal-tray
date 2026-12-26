// 특수학급 수업 활동·학년별 종·인쇄 시험(Playwright, node): node weather/test/flag/flag-lesson.pw.mjs [출력폴더]
//  (a) 지금 여기·곧 와요·곧 가요  (b) 손님 화면  (c) 수업 활동 모두 열고 닫기  (d) 우리 반 갈 준비 → 다녀왔어요
//  (e) 따로 또 같이  (f) 인쇄: 과목·쪽수·별칭 없음  (g) 배울 말 저장(특수 글자)  (h) 교실을 바꾸면 지워짐 · 정문은 안 받음
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'); // 전역 설치된 playwright 도 찾도록 require 로 불러요
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-lesson';
mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const fails = [];
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };

const Q = 'date=2026-12-07&time=10:27'; // 월요일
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
const teach = async (pg, k) => { const t = pg.locator('.ftd-wrap [data-hold="teacher"], .fhb-wrap [data-hold="teacher"]').first(); if (!(await pg.locator('.fbd-draw').count())) { await t.hover(); await pg.mouse.down(); await pg.waitForTimeout(1250); await pg.mouse.up(); await pg.waitForTimeout(250); } if (k) await click(pg, '.fbd-draw [data-d="' + k + '"]'); }; // 「선생님」 서랍 열고 고르기

const TWO = await Promise.all([ctxnew().then((c) => openPage(c, BB)), ctxnew().then((c) => openPage(c, JM))]);
const { pg, errs } = TWO[0], jm = TWO[1];
pg.setDefaultTimeout(8000);
await pg.evaluate(() => {
  const F = JMFlag, S = JMFlagStudent, r = F.rooms()[0]; JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 3);
  F.putStu(r, 1, { g: 1, c: 1 }); S.putVisit(r, 1, { 1: [2, 3] }); F.putStu(r, 2, { g: 5, c: 1 }); S.putVisit(r, 2, { 1: [2] }); F.putStu(r, 3, { g: 5, c: 2 }); S.putVisit(r, 3, { 1: [4] });
  localStorage.setItem('jm-weather.flag.hub', JSON.stringify({ s: { [r + '|1']: { todo: ['책 읽기'], lvl: 1, sub: { kor: 2, math: 0 } } }, done: {} }));
  JMFlagToday.open({ view: 'day' });
});
const n = (s) => pg.locator(s).count();
check(await n('.ftd-row.ftd-next .ftd-chip') === 1, '(a) 다음 교시 1'); await click(pg, '[data-ftd="view-now"]'); await pg.waitForTimeout(500); check(await n('.fst-ln') === 2 && await n('.fst-leave') === 1, '(a) 지금 2 · 그중 곧 가요 1');
check(/3\s*분/.test(await pg.locator('.fst-leave').innerText()), '(a) 3분 뒤 가요');
await teach(pg, 'v-guest');
check(!(await pg.locator('.ftd-wrap').innerText()).match(/보리|다솜|새싹/), '(b) 손님 화면에는 별칭이 없음');
await teach(pg, 'v-guest'); await teach(pg, 'x');
await click(pg, '[data-ftd="lesson"]');
const tiles = await pg.evaluate(() => [...document.querySelectorAll('.jml-tile')].map((x) => x.dataset.k));
check(tiles.length === 14, '(c) 수업 그림 단추 ' + tiles.length + '개');
for (const t of tiles) {
  await click(pg, `[data-k="${t}"]`);
  check(await n('.jml-home') === 0 && await n('.jmf, .ftl-wrap') === 1, '(c) ' + t + ' 열림');
  await click(pg, await n('.ftl-wrap') ? '[data-ftl="close"]' : '[data-k="__back"]');
  check(await n('.jml-home') === 1, '(c) ' + t + ' 뒤로 → 수업');
}
// 모든 상황 이야기·말 연습을 끝까지
await pg.evaluate(() => { document.querySelector('[data-k="__close"]').click(); JMFlagLesson.act('story', { no: 1 }); });
const ran = await pg.evaluate(async () => {
  const q = (s) => document.querySelector('.jml-stage ' + s), N = document.querySelectorAll('.jma-item').length; let ok = 0;
  for (let i = 0; i < N; i++) { document.querySelectorAll('.jma-item')[i].click(); while (q('[data-a="next"]')) q('[data-a="next"]').click(); if (document.querySelectorAll('.jma-opt').length !== 1) return 'lvl'; q('[data-a="o0"]').click(); if (/undefined/.test(q('.jma-text').textContent)) return 'undef'; q('[data-a="list"]').click(); ok++; }
  return ok + '/' + N;
});
check(ran === '12/12', '(c) 상황 이야기 12편 끝까지(수준 1은 방법 1개) ' + ran);
check(await pg.evaluate(() => JMFlagKit.level(JMFlag.room(), 1, 'kor') === 2 && JMFlagKit.level(JMFlag.room(), 1, 'math') === 1), '(c) 과목별 수준: 국어 2 · 수학은 친구 수준 1');
// 갈 준비
await pg.evaluate(() => { document.querySelector('[data-k="__close"]').click(); JMFlagLesson.act('ready', { no: 1 }); });
await pg.waitForTimeout(700); for (const s of ['[data-a="n"]', '[data-a="g1"]', '[data-a="go"]']) await click(pg, '.jmf ' + s); // 뒤쪽 화면에도 같은 이름표(go)의 단추가 있어서, 열린 창 안에서만 찾아요
check(await pg.evaluate(() => JMFlagKit.away(JMFlag.room(), 1)), '(d) 다녀올게요 → 우리 반에 있어요');
for (const s of ['[data-a="back"]', '[data-a="h0"]']) await click(pg, '.jmf ' + s);
check(await pg.evaluate(() => { const g = JMFlagKit.data().goal[JMFlag.room() + '|1']; return !JMFlagKit.away(JMFlag.room(), 1) && g.g === 1 && g.r === 0; }), '(d) 돌아와서 스스로 점검');
// 친구 화면에서 열면 누구인지 다시 묻지 않아요
check(await n('.jml-who') === 0, '(d) 친구로 연 갈 준비에는 고르는 줄이 없음');
await pg.evaluate(() => { document.querySelector('[data-k="__close"]').click(); JMFlagLesson.open({ no: 2 }); });
check(await n('.jml-who') === 0 && /의 활동 모음/.test(await pg.locator('.jml-home').innerText()), '(d) 친구 화면의 수업: 바로 그 친구의 수업');
check(await n('[data-k="a-split"]') === 0, '(d) 여럿이 하는 따로 또 같이는 학급 수업에만');
await click(pg, '[data-k="a-words"]'); await click(pg, '[data-k="__back"]'); check(await n('.jml-who') === 0 && await n('.jml-home') === 1, '(d) 돌아와도 그 친구의 수업');
await pg.evaluate(() => { document.querySelector('[data-k="__close"]').click(); JMFlagLesson.split({ no: 2 }); });
check(await pg.locator('[data-k="p0w2"]').getAttribute('aria-pressed') === 'true', '(d) 칸에 넣은 따로 또 같이는 첫 칸이 그 친구');
await pg.evaluate(() => { document.querySelector('[data-k="__close"]').click(); JMFlagLesson.open({}); });
await click(pg, '[data-k="w1"]'); await click(pg, '[data-k="a-ready"]'); check(await n('.jml-who') === 0, '(d) 수업에서 고른 뒤에는 다시 묻지 않음');
await click(pg, '[data-k="__back"]'); check(await n('.jml-who') === 1, '(d) 학급 수업으로 돌아오면 고르는 줄이 그대로');
// 따로 또 같이
await pg.evaluate(() => { document.querySelector('[data-k="__close"]').click(); JMFlagLesson.split({}); });
await click(pg, '[data-k="n3"]'); await click(pg, '[data-k="p1acount"]'); await click(pg, '[data-k="p1m5"]'); await click(pg, '[data-k="go"]');
check(await n('.jml-pane') === 3 && await pg.locator('.jml-ring b').nth(1).innerText() === '5', '(e) 3칸 · 둘째 칸 5분');
check(await pg.evaluate(() => [...document.querySelectorAll('.jml-pb')].every((x) => x.children.length && x.scrollWidth <= x.clientWidth + 1)), '(e) 칸마다 활동이 있고 옆으로 넘치지 않음');
await click(pg, '[data-k="rest1"]'); check(await n('.jma-calm') === 1, '(e) 쉬어 가기는 그 칸만');
await pg.screenshot({ path: OUT + '/split.png' });
// 인쇄
await pg.evaluate(() => { document.querySelector('[data-k="__close"]').click(); JMFlagKit.week = () => Promise.resolve([0, 1, 2, 3, 4].map(() => ['국어', '수학', '과학', '영어', '체육', '음악'])); JMFlagPaper.open({}); });
await pg.waitForTimeout(900);
const fr = () => pg.frames().find((f) => f !== pg.mainFrame() && f.url().startsWith('about:srcdoc'));
const paper = async (name) => { const html = await fr().content(), p2 = await pg.context().newPage(); await p2.setContent(html); await p2.waitForTimeout(500); const pdf = await p2.pdf({ path: OUT + '/' + name + '.pdf', preferCSSPageSize: true, printBackground: true }); const over = await p2.evaluate(() => [...document.querySelectorAll('.pg')].some((x) => x.scrollHeight > x.clientHeight + 2)); await p2.close(); return { html, over, pages: (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length }; };
let P = await paper('담임');
check(P.pages === 3 && !P.over, '(f) 담임께: 3명 = 3쪽, 안 넘침 (' + P.pages + ')');
check(/수학/.test(P.html) && /9:50 ~ 11:20/.test(P.html) && /11:30 ~ 12:10/.test(P.html), '(f) 과목과 갈 때·올 때');
check(!/보리|다솜|새싹/.test(P.html), '(f) 종이에 별칭 없음');
await click(pg, '[data-k="card"]'); await pg.waitForTimeout(400); P = await paper('카드'); check(P.pages === 1 && !P.over, '(f) 카드 1쪽 (' + P.pages + ')');
await pg.evaluate(() => { document.querySelector('[data-k="__close"]').click(); JMFlagPaper.note({}); }); await pg.fill('textarea', '<b>체험 학습</b>\n도시락'); await pg.waitForTimeout(800); P = await paper('알림장');
check(P.pages === 1 && !P.over && /&lt;b&gt;체험 학습/.test(P.html), '(f) 알림장 1쪽 · 적은 글은 글자 그대로');
// 배울 말
await pg.evaluate(() => { document.querySelector('[data-k="__close"]').click(); JMFlagLesson.act('words', {}); });
await pg.locator('[data-hold="edit"]').press('Enter'); await pg.fill('[data-w="0"]', '<i>광합성'); await click(pg, '[data-k="esave"]');
check(await n('.jml-stage i i, .jma-flip b i') === 0 && /<i>광합성/.test(await pg.locator('.jml-stage').innerText()), '(g) 배울 말 저장 · 태그는 글자로');
check(await pg.evaluate(() => { document.querySelector('[data-k="__close"]').click(); JMFlag.setRoom(JMFlag.rooms()[1]); return localStorage.getItem('jm-weather.flag.lesson'); }) === null, '(h) 교실을 바꾸면 지워짐');
check(errs.length === 0, '배봉 콘솔 오류 0 ' + errs.slice(0, 3).join(' | '));
check(await jm.pg.evaluate(() => !window.JMFlagKit && ![...document.querySelectorAll('script[src],link[href]')].some((x) => /flag-(kit|acts|lesson|paper|look)/.test(x.src || x.href)) && !performance.getEntriesByType('resource').some((x) => /pretendard/i.test(x.name))), '(h) 정문은 새 파일·글꼴을 받지 않음');
check(jm.errs.length === 0, '정문 콘솔 오류 0');
await b.close();
console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과');
process.exit(fails.length ? 1 : 0);
