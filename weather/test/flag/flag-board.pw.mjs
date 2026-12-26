// 시간표 판 · 「선생님」 서랍 · 칭찬 별 · 친구 뽑기 · 수업 순서 시험: node weather/test/flag/flag-board.pw.mjs [출력폴더]
//  (a) 칸을 누르면 그 자리에서 바뀌고 되돌리기 · 교시 이름 = 모두 · 매주가 이날만을 덮음 · 과목 칠하기 · 반 정하기
//  (b) 서랍: 한 번 꾹 누르면 그냥 눌러도 열림 · 잠그기 · 상황판으로 나가면 잠김
//  (c) 칭찬 별 5개 · (d) 친구 뽑기는 한 바퀴 돌 때까지 겹치지 않음 · (e) 수업 순서 이어 하기
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'); // 전역 설치된 playwright 도 찾도록 require 로 불러요
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-board';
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
const click = async (pg, sel) => { await pg.locator(sel).first().click(); await pg.waitForTimeout(250); };
const teach = async (pg, k) => { const t = pg.locator('.ftd-wrap [data-hold="teacher"], .fhb-wrap [data-hold="teacher"]').first(); if (!(await pg.locator('.fbd-draw').count())) { await t.hover(); await pg.mouse.down(); await pg.waitForTimeout(1250); await pg.mouse.up(); await pg.waitForTimeout(250); } if (k) await click(pg, '.fbd-draw [data-d="' + k + '"]'); }; // 「선생님」 서랍 열고 고르기
const hold = async (pg, sel) => { await pg.locator(sel).first().hover(); await pg.mouse.down(); await pg.waitForTimeout(1100); await pg.mouse.up(); await pg.waitForTimeout(250); };
const c = await ctxnew(), { pg, errs } = await openPage(c, BB), n = (s) => pg.locator(s).count(), txt = (s) => pg.locator(s).first().innerText();
await pg.evaluate(() => {
  const F = JMFlag, FS = JMFlagStudent, r = F.rooms()[0], T = JMTT.core; JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 4);
  for (let i = 1; i <= 3; i++) { F.putStu(r, i, { g: i, c: 1 }); FS.putVisit(r, i, { 1: [2] }); for (let d = 1; d <= 5; d++) ['국어', '수학', '체육'].forEach((s, p) => T.setOverride({ classKey: { course: '초등', grade: i, classNo: 1, nickname: '' }, scope: 'weekly', weekday: d, period: p + 1, subject: s })); }
  JMFlagToday.open({ view: 'day' });
});
await pg.waitForTimeout(400);
const here = () => n('.fbd-tcell.fbd-here'), visit = (no, wd) => pg.evaluate(([a, w]) => (JMFlagStudent.visit(JMFlag.rooms()[0], a)[w] || []).join(), [no, wd]);
// (a) 시간표 판
await teach(pg, 'board'); check(await here() === 3 && await n('.fbd-tcell') === 24, '(a) 친구 4명 × 6교시, 이 교실 3칸');
await click(pg, '[data-k="c-1-3"]'); check(await here() === 4 && await n('.fbd-ov') === 0, '(a) 칸을 누르면 창 없이 바로 이 교실로');
await click(pg, '[data-k="undo"]'); check(await here() === 3, '(a) 되돌리기');
await click(pg, '[data-k="p-1"]'); check(await here() === 7, '(a) 1교시를 누르면 모든 친구'); await click(pg, '[data-k="undo"]'); check(await here() === 3, '(a) 한 번에 되돌리기');
await click(pg, '[data-k="c-1-3"]'); check(await visit(1, 1) === '2', '(a) 오늘만 바꾸면 매주는 그대로');
await click(pg, '[data-k="week"]'); await click(pg, '[data-k="c-1-3"]'); await click(pg, '[data-k="c-1-3"]'); await click(pg, '[data-k="c-1-1"]'); check(await visit(1, 1) === '1,2,3', '(a) 매주로 바꾸기 ' + await visit(1, 1));
await click(pg, '[data-k="w+"]'); check(await n('.fbd-here[data-k^="c-1-"]') === 3, '(a) 다음 주도 바뀜'); await click(pg, '[data-k="w-"]');
await click(pg, '[data-k="day"]'); await click(pg, '[data-k="b-s:음악"]'); await click(pg, '[data-k="c-2-1"]'); check(/음악/.test(await txt('[data-k="c-2-1"]')) && /국어/.test(await txt('[data-k="c-3-1"]')), '(a) 과목 칠하기는 그 반만');
await click(pg, '[data-k="b-reset"]'); await click(pg, '[data-k="undo"]'); check(/국어/.test(await txt('[data-k="c-2-1"]')), '(a) 과목 되돌리기');
await pg.fill('.fbd-own input', '<b>현장학습'); await click(pg, '.fbd-own button'); await click(pg, '[data-k="c-3-1"]'); check(/현장학습/.test(await txt('[data-k="c-3-1"]')), '(a) 직접 쓴 이름');
await click(pg, '[data-k="cls-4"]'); await click(pg, '[data-c="g4"]'); await click(pg, '[data-c="c1"]'); check(/4학년 1반/.test(await txt('[data-k="cls-4"]')), '(a) 반 정하기');
await pg.screenshot({ path: OUT + '/1-시간표판.png' });
await click(pg, '[data-k="__back"]'); check(await n('.ftd-row:first-child .ftd-chip') === 1, '(a) 「뒤로」 → 우리 교실에도 바로 반영');
// (b) 서랍
await click(pg, '[data-hold="teacher"]'); check(await n('.fbd-draw') === 1, '(b) 열려 있는 동안은 그냥 눌러도 열림'); await pg.screenshot({ path: OUT + '/2-서랍.png' });
await click(pg, '[data-d="lock"]'); await click(pg, '[data-hold="teacher"]'); check(await n('.fbd-draw') === 0, '(b) 잠그면 꾹 눌러야 열림');
// (c) 칭찬 별
await teach(pg, 'stars'); for (let i = 0; i < 4; i++) await click(pg, '[data-k="s1"]'); await click(pg, '[data-k="m1"]'); check(await n('.fbd-got') === 3, '(c) 별 넷 주고 하나 빼기');
await click(pg, '[data-k="s1"]'); await click(pg, '[data-k="s1"]'); check(await n('.fbd-party') === 1 && await pg.evaluate(() => JMFlagRoutine.stars(JMFlag.rooms()[0], 1)) === 0, '(c) 다섯이면 축하하고 다시 0부터'); await click(pg, '[data-k="__back"]');
// (d) 친구 뽑기
await teach(pg, 'pick'); for (let i = 1; i <= 4; i++) if (await pg.locator('[data-k="t' + i + '"]').getAttribute('aria-pressed') === 'false') await click(pg, '[data-k="t' + i + '"]');
const got = []; for (let i = 0; i < 4; i++) { await click(pg, '[data-k="go"]'); await pg.waitForSelector('.fbd-party', { timeout: 6000 }); got.push(await pg.locator('.fbd-party [data-k]').getAttribute('data-k')); }
check(new Set(got).size === 4, '(d) 네 번 뽑으면 네 명 모두 한 번씩'); await click(pg, '[data-k="__back"]');
// (e) 수업 순서
await pg.evaluate(() => { JMFlagToday.close(); JMFlagPlan.open({ back: () => JMFlagToday.open() }); }); await pg.waitForTimeout(400); check(await n('.fbd-plan') === 1, '(e) 활동 이어 하기'); await click(pg, '[data-k="p-3"]');
const s0 = await n('.fbd-plan .fbd-s:not(.fbd-add)'); check(s0 === 4, '(e) 활동 4개 ' + s0);
await click(pg, '[data-k="go"]'); await pg.waitForTimeout(400); await click(pg, '.fbd-donebar'); check(await n('.fbd-plan') === 1 && await n('.fbd-plan .fbd-stamp') === 1 && /다음 활동/.test(await txt('.fbd-pf')), '(e) 하나 하면 별 도장, 다음 활동으로');
await click(pg, '[data-hold="edit"]'); await click(pg, '[data-k="slot-5"]'); check(await n('.fbd-ov') === 1 && await n('[data-p="p:plan"]') === 0, '(e) 순서 안에 순서는 못 넣음'); await click(pg, '[data-p="p:calm"]'); check(await n('.fbd-plan .fbd-s:not(.fbd-add)') === 5, '(e) 활동 넣기'); await pg.screenshot({ path: OUT + '/3-순서.png' });
await click(pg, '[data-k="ed-off"]'); await click(pg, '[data-k="__back"]'); check(await n('.ftd-wrap') === 1, '(e) 「뒤로」 → 우리 교실');
await click(pg, '[data-ftd="close"]'); await pg.evaluate(() => JMFlagToday.open({ view: 'day' })); await pg.waitForTimeout(300); await click(pg, '.ftd-wrap [data-hold="teacher"]'); check(await n('.fbd-draw') === 0, '(b) 상황판으로 나가면 잠김');
// (f) 반을 안 정한 친구 화면
await pg.evaluate(() => { JMFlag.putStu(JMFlag.rooms()[0], 4, null); JMFlagToday.close(); JMFlagHub.open(JMFlag.rooms()[0], 4); }); await pg.waitForTimeout(400);
await pg.screenshot({ path: OUT + '/4-반없음.png' }); await hold(pg, '[data-hold="cls"]'); check(await n('.fbd-cls') === 1, '(f) 학생 화면에서 바로 반 정하기'); await click(pg, '.fbd-cls [data-c="x"]');
await click(pg, '[data-hold="teacher"]'); check(await n('.fbd-draw [data-d="lvl"]') === 1, '(f) 학생 화면의 서랍에는 그 친구 단추도'); await pg.screenshot({ path: OUT + '/5-학생서랍.png' });
check(await pg.evaluate(() => !/보리|다솜|새싹|꽃잎/.test(JSON.stringify(localStorage))), '저장값에 별칭이 없음');
check(errs.length === 0, '콘솔 오류 0 ' + errs.slice(0, 3).join(' | '));
await b.close();
console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과');
process.exit(fails.length ? 1 : 0);
