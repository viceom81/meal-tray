// 학생 화면·칸·시간표 고치기·마음 판·뒤로 시험(Playwright, node): node weather/test/flag/flag-slots.pw.mjs [출력폴더]
//  (a) 학생 화면 모양  (b) 오늘 ↔ 이번 주  (c) 시간표를 고치면 모든 화면에 바로  (d) 마음 판·한 학기 보관
//  (e) 칸 바꾸기·열기·돌아오기  (f) 「뒤로」는 늘 바로 앞 화면  (g) 손님 화면 · 정문은 받지 않음
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'); // 전역 설치된 playwright 도 찾도록 require 로 불러요
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-slots';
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
// 준비: 친구 3명(1·2번은 같은 1학년 1반) · 1번 시간표 · 지난 마음 기록
await pg.evaluate(() => {
  const F = window.JMFlag, FS = window.JMFlagStudent, r = F.rooms()[0], T = window.JMTT.core;
  window.JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 3);
  F.putStu(r, 1, { g: 1, c: 1 }); F.putStu(r, 2, { g: 1, c: 1 }); F.putStu(r, 3, { g: 3, c: 1 });
  FS.putVisit(r, 1, { 1: [2] }); FS.putVisit(r, 2, { 1: [3] }); FS.putVisit(r, 3, { 2: [2] });
  for (let d = 1; d <= 5; d++) ['국어', '수학', '체육', '과학'].forEach((s, i) => T.setOverride({ classKey: { course: '초등', grade: 1, classNo: 1, nickname: '' }, scope: 'weekly', weekday: d, period: i + 1, subject: s }));
  localStorage.setItem('jm-weather.flag.routine', JSON.stringify({ d: { ['20261204|' + r + '|1']: { m: 'happy', y: 0 }, ['20261103|' + r + '|1']: { m: 'sad' }, ['20260520|' + r + '|1']: { m: 'sad' } }, star: {}, prize: {} }));
  window.JMFlagToday.open({ view: 'day' });
});
await pg.waitForTimeout(500);
await click(pg, '.ftd-path [data-ftd^="stu-1-"]');
check(await n('.fbd-s') === 6 && await n('.fbd-st') === 5 && await n('.fbd-walk') === 1, '(a) 칸 6개 · 시간표 길 5곳(점심 포함) · 걷는 캐릭터');
check(await n('.fbd-st .jmf-plate') === 4 && await n('.fbd-st .jmf-pl-sp') === 1, '(a) 우리 반·이 교실은 반 명패');
// (b) 오늘 ↔ 이번 주
await click(pg, '[data-fhb="tab-week"]'); check(await n('.fbd-wt') === 1 && await n('.fbd-wc img') >= 20 && await n('.fbd-s') === 0, '(b) 「이번 주」 → 월~금 시간표');
await click(pg, '[data-fhb="wk-next"]'); check(/다음 주/.test(await txt('.fbd-wnav')), '(b) ▶ 다음 주'); await pg.screenshot({ path: OUT + '/1-이번주.png' });
await click(pg, '[data-fhb="tab-today"]'); check(await n('.fbd-path') === 1 && await n('.fbd-s') === 6, '(b) 「오늘」 → 다시 오늘 시간표');
// (c) 시간표 바로 고치기
await click(pg, '[data-hold="edit"]'); check(await n('button.fbd-st') === 0, '(c) 짧게 누르면 고치기가 안 열림');
await hold(pg, '[data-hold="edit"]'); await click(pg, '[data-fhb="tt-2"]');
check(await n('.fbd-ov') === 1 && /같은 반/.test(await txt('.fbd-ov')), '(c) 고치기 창 · 같은 반 친구도 바뀐다고 알려 줌');
await pg.locator('.fbd-sb', { hasText: '음악' }).click(); await click(pg, '[data-t="save"]');
check(/음악/.test(await txt('[data-fhb="tt-2"]')), '(c) 저장하면 바로 음악');
await click(pg, '[data-fhb="tt-3"]'); await click(pg, '[data-t="sp"]'); await click(pg, '[data-t="save"]');
check(await n('.fbd-st .jmf-pl-sp') === 2, '(c) 3교시도 이 교실로');
await click(pg, '[data-fhb="ed-off"]'); await click(pg, '[data-fhb="tab-week"]');
check(await pg.evaluate(() => { const t = [...document.querySelectorAll('.fbd-wc')]; return /음악/.test(t[5].textContent) && /수학/.test(t[6].textContent); }), '(c) 오늘만 바뀌고 화요일은 그대로 수학');
await click(pg, '[data-fhb="back"]');
check(await n('.ftd-wrap') === 1 && await n('.ftd-path .ftd-row:nth-child(3) .ftd-chip') === 2, '(c) 「뒤로」 → 오늘 우리 교실, 3교시에 두 친구');
check(await pg.evaluate(() => !JMFlagStudent.visit(JMFlag.rooms()[0], 1)[1].includes(3)), '(c) 매주 시간표는 그대로');
// (d) 마음 판
await click(pg, '.ftd-path [data-ftd^="stu-1-"]'); await click(pg, '[data-fhb="mood-today"]');
await click(pg, '[data-k="pick-tired"]'); await click(pg, '[data-k="why-2"]');
check(await pg.evaluate(() => { const v = JSON.parse(localStorage.getItem('jm-weather.flag.routine')).d, r = JMFlag.rooms()[0]; return v['20261207|' + r + '|1'].m === 'tired' && v['20261207|' + r + '|1'].y === 2 && !!v['20261103|' + r + '|1'] && !v['20260520|' + r + '|1']; }), '(d) 마음·까닭 저장 · 이번 학기 기록은 남고 지난 학기는 지움');
await click(pg, '[data-k="t-week"]'); check(await n('.fbd-dcol') === 5 && await n('.fbd-dcol .fbd-face svg') === 1, '(d) 일주일'); await click(pg, '[data-k="w-"]'); check(await n('.fbd-dcol .fbd-face svg') === 1, '(d) 지난주 금요일 마음');
await click(pg, '[data-k="t-month"]'); check(await n('.fbd-mc') === 23 && await n('.fbd-mc svg') === 2, '(d) 한 달 달력');
await click(pg, '[data-k="t-stat"]'); check(await n('.fbd-bars > div') === 2, '(d) 이번 달 2가지'); await click(pg, '[data-k="s-term"]'); check(await n('.fbd-bars > div') === 3, '(d) 이번 학기 3가지'); await pg.screenshot({ path: OUT + '/2-모아보기.png' });
await click(pg, '[data-k="__back"]'); check(await n('.fhb-wrap') === 1 && /피곤/.test(await txt('.fbd-bub')), '(d) 「뒤로」 → 학생 화면, 말풍선에 피곤해요');
// (e) 칸 바꾸기: 인터넷 주소
check(await n('.fbd-who') === 0, '(e) 아이 화면에는 다른 친구 얼굴 줄이 없음');
await hold(pg, '[data-hold="edit"]'); check(await n('.fbd-who') === 1, '(e) 선생님이 고치는 동안에만 친구 바꾸기'); await click(pg, '[data-fhb="slot-2"]'); await click(pg, '[data-p="t:net"]');
await pg.screenshot({ path: OUT + '/3-칸고르기.png' });
await pg.fill('.fbd-net [name="n"]', '동요 영상'); await pg.fill('.fbd-net [name="u"]', 'https://example.org/song'); await click(pg, '.fbd-net button');
check(/동요 영상/.test(await txt('[data-fhb="slot-2"]')), '(e) 3번 칸에 인터넷 주소'); await click(pg, '[data-fhb="ed-off"]');
check(await pg.evaluate(() => !/보리|다솜|새싹/.test(localStorage.getItem('jm-weather.flag.slots'))), '(e) 칸 저장값에 별칭이 없음');
await click(pg, '[data-fhb="slot-5"]'); await pg.waitForTimeout(500);
check(await n('.ftl-wrap') === 1 && await n('.fbd-donebar') === 1, '(e) 칸을 누르면 고르기판이 열리고 「다 했어요」');
await click(pg, '.fbd-donebar'); check(await n('.fhb-wrap') === 1 && await n('.ftl-wrap') === 0 && await n('.fbd-stamp') === 1, '(e) 「다 했어요」 → 학생 화면, 별 도장');
await click(pg, '[data-fhb="slot-1"]'); await pg.waitForTimeout(2500); check(await n('.fhb-wrap') === 0 && await n('.fbd-donebar') === 1, '(e) 급식 칸 → 급식 창');
await pg.evaluate(() => history.back()); await pg.waitForTimeout(2500); check(await n('.fhb-wrap') === 1, '(f) 급식 창을 닫으면 처음 화면이 아니라 학생 화면');
// (f) 뒤로
await click(pg, '[data-fhb="slot-0"]'); check(await n('.fhb-subhead') === 1, '(f) 오늘 할 일'); await click(pg, '[data-fhb="home"]'); check(await n('.fbd-s') === 6, '(f) 할 일에서 「뒤로」 → 학생 화면');
await click(pg, '[data-fhb="routine"]'); await pg.evaluate(() => history.back()); await pg.waitForTimeout(500); check(await n('.fhb-wrap') === 1, '(f) 일과에서 기기 뒤로 가기 → 학생 화면');
await pg.evaluate(() => history.back()); await pg.waitForTimeout(500); check(await n('.ftd-wrap') === 1, '(f) 한 번 더 → 오늘 우리 교실');
await click(pg, '[data-ftd="moods"]'); check(await n('.fbd-moodb') === 1 && !/보리|다솜|새싹/.test(await txt('.fbd-moodb')), '(f) 우리 교실 마음 판에는 별칭이 없음'); await click(pg, '[data-k="__back"]'); check(await n('.ftd-wrap') === 1, '(f) 「뒤로」 → 오늘 우리 교실');
await click(pg, '[data-ftd="lesson"]'); await click(pg, '[data-k="__back"]'); check(await n('.ftd-wrap') === 1, '(f) 수업에서 「뒤로」 → 오늘 우리 교실');
await teach(pg, 'room'); check(await n('.fsu-wrap') === 1, '(f) 선생님 설정'); await click(pg, '[data-fsu="back"]'); check(await n('.ftd-wrap') === 1, '(f) 설정에서 「뒤로」 → 오늘 우리 교실');
// (g) 손님 화면
await teach(pg, 'v-guest'); await teach(pg, 'x'); check(await n('.ftd-moods') === 0, '(g) 손님 화면에는 마음이 안 보임');
await pg.evaluate(() => { JMFlagToday.close(); JMFlagHub.open(JMFlag.rooms()[0], 1); }); await pg.waitForTimeout(400);
check(await n('.fbd-wk') === 0 && !/보리|피곤/.test(await txt('.fhb-wrap')), '(g) 손님 화면의 학생 화면: 별칭·마음 기록이 안 보임');
await click(pg, '[data-fhb="mood-today"]'); await pg.screenshot({ path: OUT + '/4-손님마음.png' }); check(!/보리/.test(await txt('.fbd-moodb')) && await n('[data-k="t-stat"]') === 0, '(g) 손님 화면의 마음 판은 「오늘」만');
check(errs.length === 0, '콘솔 오류 0 ' + errs.slice(0, 3).join(' | '));
const p3 = await openPage(await ctxnew(), JM);
check(await p3.pg.evaluate(() => !window.JMFlagSlots && !window.JMFlagMood && !window.JMFlagDayTT && ![...document.scripts].some((s) => /flag-(slots|mood|daytt|kit)/.test(s.src))), '(g) 정문은 새 파일을 받지 않음');
check(p3.errs.length === 0, '(g) 정문 콘솔 오류 0');
await b.close();
console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과');
process.exit(fails.length ? 1 : 0);
