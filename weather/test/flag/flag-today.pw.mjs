// 설정 마무리 · 「오늘 우리 교실」 화면 시험(Playwright, node): node weather/test/flag/flag-today.pw.mjs [출력폴더]
//  (a) 배봉: 친구 목록 「✓ 끝」 딱지 · 「나중에 할게요」로 다음 친구 · 모두 끝/나중에면 「설정 완료」 창
//  (b) 「오늘 우리 교실 보기」 → 교시별 오는 친구 · 친구 누르면 학습 화면 · 다시 들어오면 「오늘 우리 교실」이 먼저
//  (c) 「선생님」 짧게 누르면 안내만, 꾹 누르면 설정 창 · 고친 칸은 다른 친구로 갈 때 저절로 저장(묻는 창 없음)
//  (d) 오늘 안 오는 친구 · 정문은 이 파일을 받지 않음 · 콘솔 오류 0
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'); // 전역 설치된 playwright 도 찾도록 require 로 불러요
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-today';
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
const teach = async (pg, k) => { const t = pg.locator('.ftd-wrap [data-hold="teacher"], .fhb-wrap [data-hold="teacher"]').first(); if (!(await pg.locator('.fbd-draw').count())) { await t.hover(); await pg.mouse.down(); await pg.waitForTimeout(1250); await pg.mouse.up(); await pg.waitForTimeout(250); } if (k) await click(pg, '.fbd-draw [data-d="' + k + '"]'); }; // 「선생님」 서랍 열고 고르기

const c = await ctxnew();
const { pg, errs } = await openPage(c, BB);
check(await pg.evaluate(() => !!window.JMFlagSetup && !!window.JMFlagToday), '(a) 배봉: 설정 창·오늘 우리 교실 코드가 실렸어요');
// 준비: 교실 1 · 친구 3명 · 1번만 원반·오는 교시(월 2·3교시)
await pg.evaluate(() => {
  const F = window.JMFlag, FS = window.JMFlagStudent, r = F.rooms()[0];
  window.JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 3);
  F.putStu(r, 1, { g: 1, c: 1 }); FS.putVisit(r, 1, { 1: [2, 3] }); FS.putVisit(r, 2, null); FS.putVisit(r, 3, null);
  window.JMFlagSetup.open({ tab: 'student', no: 2, setup: true });
});
await pg.waitForTimeout(500);
check(await pg.locator('.fsu-sitem >> nth=0').locator('.fsu-sb-ok').count() === 1, '(a) 1번 친구 목록에 「✓ 끝」 딱지');
check(await pg.locator('.fsu-go').count() === 1, '(a) 위에 「지금은 여기까지 · 수업 시작」 단추');
check(await pg.locator('[data-fsu="later"]').count() === 1, '(a) 안 한 친구에 「나중에 할게요」 단추');
await pg.screenshot({ path: OUT + '/1-학생별_나중에.png' });
await click(pg, '[data-fsu="later"]');
check(await pg.evaluate(() => document.querySelector('.fsu-sitem.fsu-on') === document.querySelectorAll('.fsu-sitem')[2]), '(a) 「나중에 할게요」 → 3번 친구로 넘어감');
check(await pg.locator('.fsu-sitem >> nth=1').locator('.fsu-sb-later').count() === 1, '(a) 2번 친구에 「나중에」 딱지');
await click(pg, '[data-fsu="later"]');
check(await pg.locator('.fsu-done-box').count() === 1, '(a) 모두 끝/나중에 → 「설정 완료」 창');
await pg.screenshot({ path: OUT + '/2-설정완료.png' });
await click(pg, '.fsu-done-box [data-fsu="go"]');
check(await pg.locator('.fst-ln').count() === 1, '(b) 처음에는 「이 시간 공부」 판'); await click(pg, '[data-ftd="view-day"]');
check(await pg.locator('.fsu-wrap').count() === 0 && await pg.locator('.ftd-wrap').count() === 1, '(b) 「오늘 우리 교실 보기」 → 오늘 우리 교실 화면');
check(await pg.locator('.ftd-p-here').count() === 1 && /11:20까지/.test(await pg.locator('.ftd-p-here').innerText()), '(b) 첫 화면 「지금 여기」에 1번 친구 · 11:20까지');
const rowTxt = await pg.evaluate(() => [...document.querySelectorAll('.ftd-row')].map((r) => r.querySelectorAll('.ftd-chip').length).join(','));
check(rowTxt === '0,1,1,0,0,0', '(b) 월요일 2·3교시에 1번 친구 (' + rowTxt + ')');
check(/할 일 [23]/.test(await pg.locator('.ftd-wrap [data-hold="teacher"]').innerText()), '(b) 설정이 덜 된 친구가 「선생님」 단추에 할 일로');
await pg.screenshot({ path: OUT + '/3-오늘우리교실.png' });
// 다시 들어오기: 옵션 없이 열면 오늘 우리 교실
await pg.evaluate(() => { window.JMFlagToday.close(); window.JMFlagSetup.open(); });
await pg.waitForTimeout(300);
check(await pg.locator('.ftd-wrap').count() === 1 && await pg.locator('.fsu-wrap').count() === 0, '(b) 다시 들어오면 「오늘 우리 교실」이 먼저 열림');
// 선생님 단추: 짧게 → 안내, 꾹 → 설정
await click(pg, '.ftd-wrap [data-hold="teacher"]');
check(await pg.locator('.jmf-toast').count() === 1 && await pg.locator('.fbd-draw').count() === 0, '(c) 「선생님」 짧게 누르면 안내 글만');
await teach(pg); check(await pg.locator('.fbd-draw [data-d^="need-"]').count() === 2, '(c) 「선생님」 꾹 → 서랍, 설정이 덜 된 친구 2명');
await click(pg, '.fbd-draw [data-d="need-2"]');
check(await pg.locator('.fsu-wrap').count() === 1, '(c) 「정하기」 → 그 친구 설정');
// 자동 저장: 1번 친구 칸을 고친 뒤 다른 친구로
await pg.evaluate(() => window.JMFlagSetup.open({ tab: 'student', no: 1, setup: true }));
await pg.waitForTimeout(500);
await click(pg, '[data-fsu="e-1-1"]');
await click(pg, '.fsu-pick-box [data-fsu="ps-0"]');
check(await pg.locator('.fsu-savestat.fsu-save-no').count() === 1, '(c) 칸을 고치면 「저장 안 됨」');
await click(pg, '[data-fsu="sel-2"]');
check(await pg.locator('.fsu-confirm-ov').count() === 0, '(c) 다른 친구로 가도 묻는 창이 없음');
check(await pg.locator('.fsu-flash').count() === 1, '(c) 「저절로 저장했어요」 알림');
await click(pg, '[data-fsu="sel-1"]');
check(await pg.locator('.fsu-savestat.fsu-save-ok').count() === 1, '(c) 1번 친구로 돌아오면 저장한 시각이 보임');
// 바로 나가기
await click(pg, '.fsu-go');
check(await pg.locator('.ftd-wrap').count() === 1, '(c) 「지금은 여기까지 · 수업 시작」 → 오늘 우리 교실');
// 오늘 안 오는 친구
await teach(pg, 'off');
await click(pg, '[data-ftd="off-1"]');
await pg.screenshot({ path: OUT + '/4-오늘안와요.png' });
await click(pg, '[data-ftd="off-done"]');
const rowTxt2 = await pg.evaluate(() => [...document.querySelectorAll('.ftd-row')].map((r) => r.querySelectorAll('.ftd-chip').length).join(','));
check(rowTxt2 === '0,0,0,0,0,0' && await pg.locator('.ftd-offline').count() === 1, '(d) 「오늘 안 와요」 친구는 교시 줄에서 빠짐');
await teach(pg, 'off'); await click(pg, '[data-ftd="off-1"]'); await click(pg, '[data-ftd="off-done"]');
// 친구 누르면 학습 화면
await click(pg, '.ftd-chip');
check(await pg.locator('.ftd-wrap').count() === 0 && await pg.evaluate(() => !!document.querySelector('.fhb-wrap')), '(b) 친구를 누르면 그 친구 화면');
const keys = await pg.evaluate(() => { const o = []; for (let i = 0; i < localStorage.length; i++) o.push(localStorage.key(i)); return o; });
check(!keys.some((k) => /보리|다솜|새싹/.test(k)), '(d) 저장 열쇠에 별칭이 없음');
check(errs.length === 0, '(d) 배봉 콘솔 오류 0 ' + errs.slice(0, 3).join(' | '));
// 폰 크기 한 장
const c2 = await ctxnew(412, 915);
const p2 = await openPage(c2, BB);
await p2.pg.evaluate(() => { const F = window.JMFlag, FS = window.JMFlagStudent, r = F.rooms()[0]; window.JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 2); FS.putVisit(r, 1, { 1: [2] }); window.JMFlagToday.open({ view: 'day' }); });
await p2.pg.waitForTimeout(400);
await p2.pg.screenshot({ path: OUT + '/5-폰.png' });
// 정문
const c3 = await ctxnew();
const p3 = await openPage(c3, JM);
check(await p3.pg.evaluate(() => !window.JMFlagToday && ![...document.scripts].some((s) => /flag-today/.test(s.src))), '(d) 정문은 flag-today.js 를 받지 않음');
check(p3.errs.length === 0, '(d) 정문 콘솔 오류 0 ' + p3.errs.slice(0, 3).join(' | '));
await b.close();
console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과');
process.exit(fails.length ? 1 : 0);
