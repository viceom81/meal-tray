// 「이 시간 공부」 판 시험: node weather/test/flag/flag-start.pw.mjs [출력폴더]
//  (a) 처음 열면 이 판 · (b) 기분→이유 · (c) 보상 고르기 · (d) 단계 ✓ 와 취소 → 보상·남은 시간 · (e) 단계 수·이름·모두 이렇게
//  (f) 다 같이: 주제·단계 한 벌, 보상 같이/각자 · (g) 프로그램 보상은 열고 돌아옴 · (h) 손님 화면·저장·정문
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'); // 전역 설치된 playwright 도 찾도록 require 로 불러요
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-start';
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
const click = async (pg, sel) => { await pg.locator(sel).first().click(); await pg.waitForTimeout(650); }; // 같은 자리는 0.6초 뒤부터 다시 세요
const teach = async (pg, k) => { const t = pg.locator('.ftd-wrap [data-hold="teacher"], .fhb-wrap [data-hold="teacher"]').first(); if (!(await pg.locator('.fbd-draw').count())) { await t.hover(); await pg.mouse.down(); await pg.waitForTimeout(1250); await pg.mouse.up(); await pg.waitForTimeout(250); } if (k) await click(pg, '.fbd-draw [data-d="' + k + '"]'); }; // 「선생님」 서랍 열고 고르기
const hold = async (pg, sel) => { await pg.locator(sel).first().hover(); await pg.mouse.down(); await pg.waitForTimeout(1100); await pg.mouse.up(); await pg.waitForTimeout(250); };
const c = await ctxnew(), { pg, errs } = await openPage(c, BB), n = (s) => pg.locator(s).count(), txt = (s) => pg.locator(s).first().innerText();
await pg.evaluate(() => {
  const F = JMFlag, FS = JMFlagStudent, r = F.rooms()[0], T = JMTT.core; JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 4);
  for (let i = 1; i <= 4; i++) { F.putStu(r, i, { g: 1, c: i % 3 + 1 }); FS.putVisit(r, i, i < 4 ? { 1: [2, 3] } : { 1: [5] }); }
  for (let c = 1; c <= 3; c++) for (let d = 1; d <= 5; d++) ['국어', '수학', '체육'].forEach((s, p) => T.setOverride({ classKey: { course: '초등', grade: 1, classNo: c, nickname: '' }, scope: 'weekly', weekday: d, period: p + 1, subject: s }));
  JMFlagToday.open();
});
await pg.waitForTimeout(400);
const lane = (i) => '.fst-ln:nth-child(' + i + ') ';
check(await n('.fst-ln') === 3 && await n('.fst-turn') === 3, '(a) 이 시간에 있는 친구 3명, 모두 기분 고를 차례');
await click(pg, lane(1) + '.fst-mood'); await click(pg, '[data-s="mhappy"]'); check(await n('.fst-now') === 1, '(b) 기분을 고르면 이유를 물음'); await click(pg, '[data-s="y0"]');
check(/기뻐요/.test(await txt(lane(1) + '.fst-mood')) && !(await pg.locator('.fst').first().innerHTML()).includes('친구 때문에'), '(b) 기분은 판에, 이유는 판에 안 보임');
check(await pg.evaluate(() => { const r = JMFlagKit.room(); return JMFlagRoutine.WHY[JMFlagRoutine.why(r, 1)]; }) === '친구 때문에', '(b) 이유는 기록에 남음');
await pg.evaluate(() => JMFlagMood.open({ r: JMFlagKit.room(), no: 1 })); await pg.waitForTimeout(500);
check(await n('.fbd-moodb .fbd-why .fbd-on') === 1 && /친구 때문에/.test(await txt('.fbd-moodb .fbd-why .fbd-on')), '(b) 마음 기록에서는 이유가 보임');
await click(pg, '[data-k="t-stat"]'); check(/친구 때문에/.test(await txt('.fbd-ys')), '(b) 모아 보기에 까닭');
await pg.keyboard.press('Escape'); await pg.waitForTimeout(500);
await click(pg, lane(1) + '.fst-prize'); await click(pg, '[data-s="z1"]'); check(/그림 그리기/.test(await txt(lane(1) + '.fst-prize')), '(c) 끝나면 할 것');
await click(pg, lane(1) + '.fst-s'); check(await n(lane(1) + '.fst-ok') === 1 && await n(lane(2) + '.fst-ok') === 0, '(d) 단계 ✓ 는 그 친구만'); await click(pg, lane(1) + '.fst-ok'); check(await n('.fst-ok') === 0, '(d) 다시 누르면 취소');
for (let i = 1; i <= 3; i++) await click(pg, lane(1) + '.fst-s:nth-child(' + i + ')'); check(await n('.fst-rw') === 0 && await n(lane(1) + '.fst-open') === 1 && /시작하기/.test(await txt(lane(1) + '.fst-prize')), '(d) 모두 ✓ → 여럿이면 칠판을 덮지 않고 그 친구 줄에서 시작'); await pg.screenshot({ path: OUT + '/1-보상.png' });
await click(pg, lane(1) + '.fst-prize'); await pg.waitForTimeout(600); check(await n('.fbd-ov') === 0 && await n(lane(1) + '.fst-pie') === 1 && /노는 중/.test(await txt(lane(1) + '.fst-prize')), '(d) 줄 안에 남은 시간 그림'); await click(pg, lane(1) + '.fst-prize'); await click(pg, '[data-s="stop"]'); check(/다 했어요/.test(await txt(lane(1) + '.fst-prize')), '(d) 그만하면 끝');
for (let i = 1; i <= 3; i++) await click(pg, lane(2) + '.fst-s:nth-child(' + i + ')'); check(await n('.fbd-ov') === 0, '(d) 보상을 안 골랐어도 창이 저절로 뜨지 않음'); await click(pg, lane(2) + '.fst-prize'); await click(pg, '[data-s="z0"]'); check(/시작하기/.test(await txt(lane(2) + '.fst-prize')), '(d) 고르면 시작할 수 있음');
// (e) 단계 정하기
await click(pg, '[data-hold="edit"]'); check(await n('.fst-bar') === 0, '(e) 짧게 누르면 안 열림'); await hold(pg, '[data-hold="edit"]'); await click(pg, '[data-ftd="fse-more"]'); check(await n('.fst-row') === 3, '(e) 꾹 → 단계 정하기');
await click(pg, '[data-k="+3"]'); await click(pg, '[data-k="t3-0"]'); await click(pg, '[data-s="n1"]'); await click(pg, '[data-k="t3-1"]'); await pg.fill('.fst-name input', '<i>발표'); await click(pg, '.fst-name form [type="submit"]');
check(await n('.fst-row:nth-child(4) .fst-tn') === 4 && /읽기/.test(await txt('[data-k="t3-0"]')) && /발표/.test(await txt('[data-k="t3-1"]')), '(e) 단계 4개·이름'); await click(pg, '[data-k="=3"]'); check(await n('.fst-tn') === 12, '(e) 모두 이렇게');
await click(pg, '[data-k="p-5"]'); check(await n('.fst-row') === 1, '(e) 5교시에 오는 친구만'); await click(pg, '[data-k="p-' + (await pg.evaluate(() => JMFlagStart.people(JMFlag.room())[0].p)) + '"]');
// (f) 다 같이
await click(pg, '[data-k="all"]'); await pg.fill('.fst-h', '겨울 카드'); await click(pg, '[data-k="-0"]'); check(/겨울 카드/.test(await pg.locator('.fst-h').inputValue()) && await n('.fst-tn:not(.fst-tp)') === 2, '(f) 주제와 단계 2개'); await click(pg, '[data-k="own"]');
await click(pg, '[data-k="__back"]'); await click(pg, '[data-ftd="ed-off"]'); check(await n('.fst-kid') === 3 && await n('.fst-steps') === 1 && await n('.fst-prize') === 3 && /겨울 카드/.test(await txt('.fst-top')), '(f) 단계 한 벌, 보상은 각자'); await pg.screenshot({ path: OUT + '/2-다같이.png' });
await teach(pg, 'start'); await click(pg, '[data-k="one"]'); await click(pg, '[data-k="slot-0"]'); check(await n('[data-p="p:rmusic"]') === 1, '(f) 보상 칸에 보상 그림'); await click(pg, '[data-p="p:move"]'); await click(pg, '[data-k="__back"]'); check(await n('.fst-prize') === 1, '(f) 보상 같이 하나');
await click(pg, '.fst-prize'); await click(pg, '[data-s="z0"]'); await click(pg, '.fst-s:nth-child(1)'); await click(pg, '.fst-s:nth-child(2)'); check(await n('.fst-rw .fst-all > span') === 3, '(f) 다 같이 축하'); await pg.screenshot({ path: OUT + '/3-다같이보상.png' });
await click(pg, '[data-s="go"]'); await pg.waitForTimeout(600); check(await n('.ftd-wrap') === 0 && await n('.fbd-donebar') === 1, '(g) 프로그램 보상은 바로 열림'); await click(pg, '.fbd-donebar'); check(await n('.fst-kid') === 3, '(g) 끝나면 이 판으로');
await click(pg, '[data-ftd="view-day"]'); check(await n('.ftd-row') === 6 && await n('.fst') === 0, '(a) 「오늘 하루」 보기'); await click(pg, '[data-ftd="view-now"]');
await teach(pg, 'v-guest'); await teach(pg, 'x'); check(!/보리|다솜|새싹|기뻐요/.test(await txt('.ftd-wrap')), '(h) 손님 화면에는 별칭과 기분이 안 보임'); await pg.evaluate(() => JMFlagKit.setView('guest', false));
check(await pg.evaluate(() => { JMFlagStart.forget(JMFlag.room(), 3); return !/\|3\|/.test(localStorage.getItem('jm-weather.flag.start')); }), '(h) 친구를 비우면 단계도 지움');
check(await pg.evaluate(() => !/보리|다솜|새싹|꽃잎/.test(JSON.stringify(localStorage))), '저장값에 별칭이 없음');
check(errs.length === 0, '콘솔 오류 0 ' + errs.slice(0, 3).join(' | '));
const p3 = await openPage(await ctxnew(), JM);
check(await p3.pg.evaluate(() => !window.JMFlagStart && ![...document.scripts].some((s) => /flag-/.test(s.src) && /start/.test(s.src))) && p3.errs.length === 0, '(h) 정문은 받지 않음');
await b.close();
console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과');
process.exit(fails.length ? 1 : 0);
