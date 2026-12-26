// 특수학급 화면 편의성 시험(여섯 명이 함께 쓰는 때): node weather/test/flag/flag-easy.pw.mjs [출력폴더]
//  (1) 두 번 눌러도 한 번 · (2) 한 친구 보상이 칠판을 덮지 않음 · (3) 노는 시간은 수업 끝까지, 하던 친구는 쉬는 시간까지 · (4) 친구 화면에 이 시간 공부
//  (5) 끝나는 때 그림 · (6) 과목별 그림 단계 · (7) 물음을 소리로, 별칭은 말하지 않음 · (8) 누른 줄만 크게 · (9) 차례가 아니면 흔들림
//  (10) 이름 · (11) 서랍이 한눈에 · (12) 아래쪽 닫기 · (14) 새로고침해도 이어짐 · (15) 설정 파일 — 번호는 2026-12-26 점검 문서와 같아요
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/flag-easy';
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

const A = (async () => {
  const pg = await page(); await pg.go('10:05'); await seed(pg); await pg.today();
  check(await pg.n('.fst-ln') === 6 && /듣기[\s\S]*세기[\s\S]*문제 풀기/.test(await pg.txt(L(1) + '.fst-steps')), '(6) 안 정한 수학 시간은 그림 단계 세 개');
  check(await pg.n('.fst-ln .ftd-ring') === 6 && /^25/.test(await pg.txt(L(1) + '.ftd-ring')), '(5) 친구마다 줄어드는 동그라미(25분)');
  let slip = 0;
  for (let i = 1; i <= 6; i++) {
    await pg.two(L(i) + '.fst-mood'); if (await pg.n('.fst-mo') !== 1 || await pg.n('.fst-now')) slip++;
    if (i === 1) check(await pg.locator('.fbd-ftc .fbd-pill').boundingBox().then((q) => q.y > 540) && await pg.evaluate(() => said.includes('오늘 기분은 어때요?')), '(7)(12) 물음을 읽어 주고, 아래쪽에도 닫기');
    await pg.two('.fst-pick .fst-b:nth-child(' + (1 + i % 4) + ')'); if (await pg.n('.fst-now') !== 1) slip++;
    await pg.two('[data-s="y0"]'); if (await pg.n('.fbd-ov') || await pg.n('.fst-ok')) slip++;
  }
  check(slip === 0, '(1) 여섯 줄 모두 두 번 눌러도 다음 것이 골라지지 않음 ' + slip);
  await pg.two(L(1) + '.fst-s'); check(await pg.n('.fst-ok') === 1, '(1) 단계를 두 번 눌러도 ✓ 하나');
  check(await pg.evaluate(() => said.includes('듣기')), '(7) 단계 이름을 읽어 줌');
  await pg.locator(L(1) + '.fst-s:nth-child(3)').click(); await pg.waitForTimeout(120); check(await pg.n('.fst-ok') === 1 && await pg.n(L(1) + '.fst-s:nth-child(2).fst-wig') === 1, '(9) 3단계를 먼저 누르면 2단계가 흔들리고 ✓ 는 그대로'); await pg.waitForTimeout(600);
  const hs = await pg.locator('.fst-ln').evaluateAll((a) => a.map((e) => e.getBoundingClientRect().height)); check(hs[0] > hs[1] * 1.4 && await pg.n('.fst-hot') === 1, '(8) 누른 친구 줄만 큼');
  await pg.tap(L(1) + '.fst-prize'); await pg.tap('[data-s="z1"]'); await pg.tap(L(1) + '.fst-s:nth-child(2)'); await pg.tap(L(1) + '.fst-s:nth-child(3)'); await pg.two(L(1) + '.fst-prize');
  check(await pg.n('.fbd-ov') === 0 && await pg.n(L(1) + '.fst-pie') === 1, '(2) 보상은 그 친구 줄 안에(두 번 눌러도 그대로)'); await pg.tap(L(4) + '.fst-s'); check(await pg.n(L(4) + '.fst-ok') === 1, '(2) 다른 친구는 계속 공부'); await pg.screenshot({ path: OUT + '/1-여섯명.png' });
  // 판을 덮는 프로그램 보상
  await pg.evaluate(() => { const k = 'jm-weather.flag.slots', o = JSON.parse(localStorage.getItem(k) || '{}'); o.s = o.s || {}; o.s[JMFlag.room() + '|R'] = [{ p: 'move' }, { p: 'rdraw' }, null, null, null, null]; localStorage.setItem(k, JSON.stringify(o)); });
  await pg.tap(L(4) + '.fst-prize'); await pg.tap('[data-s="z0"]'); await pg.tap(L(4) + '.fst-s:nth-child(2)'); await pg.tap(L(4) + '.fst-s:nth-child(3)'); await pg.tap(L(4) + '.fst-prize'); check(await pg.n('.ftd-wrap') === 1 && /선생님이 꾹/.test(await pg.txt('.jmf-toast')), '(2) 프로그램 보상은 그냥 누르면 안 열림');
  await pg.locator(L(4) + '.fst-prize').hover(); await pg.mouse.down(); await pg.waitForTimeout(1200); await pg.mouse.up(); await pg.waitForTimeout(700); check(await pg.n('.ftd-wrap') === 0 && await pg.n('.fbd-donebar') === 1, '(2) 선생님이 꾹 누르면 열림'); await pg.tap('.fbd-donebar');
  check(await pg.evaluate(() => !said.some((t) => /보리|우주별/.test(t))), '(7) 별칭은 소리로 말하지 않음');
  // 친구 화면
  await pg.evaluate(() => { JMFlagToday.close(); JMFlagHub.open(JMFlag.room(), 2); }); await pg.waitForTimeout(700);
  const top = await pg.locator('.fst-mine').boundingBox(), mine = await pg.locator('.fbd-mine').boundingBox(); check(top.y < mine.y && await pg.n('.fst-mine .fst-s') === 3, '(4) 친구 화면 맨 위에 이 시간 공부'); await pg.tap('.fst-mine .fst-s'); await pg.screenshot({ path: OUT + '/2-친구화면.png' });
  check(/내 할 일/.test(await pg.txt('.fbd-sl')) && /활동 모음/.test(await pg.txt('.fbd-sl')) && /교실 들어오기/.test(await pg.txt('.fbd-rt')), '(10) 서로 다른 이름');
  await pg.evaluate(() => JMFlagKit.unlock()); await pg.tap('.fhb-wrap [data-hold="teacher"]'); check(await pg.locator('.fbd-dr .fbd-scroll').evaluate((e) => e.scrollHeight <= e.clientHeight + 1) && await pg.n('.fbd-dt') === 3, '(11) 친구 화면 서랍도 한눈에, 지금 쓸 것 세 가지'); await pg.screenshot({ path: OUT + '/3-서랍.png' }); await pg.tap('.fbd-dr .fbd-ftc button');
  await pg.evaluate(() => JMFlagHub.close()); await pg.today(); check(await pg.n(L(2) + '.fst-ok') === 1, '(4) 친구 화면에서 한 ✓ 가 판에도'); check(await pg.n('.fst-lk svg') === 1, '(11) 「공부 정하기」에 자물쇠');
})();

const B = (async () => {
  const pg = await page(); await pg.go('10:27'); await seed(pg); await pg.today();
  check(await pg.n('.fst-leave') === 3 && await pg.n('.fst-leave .jmf-plate') === 3, '(5) 5분 전부터 곧 가는 친구는 걸어가고 가는 반이 보임');
  await pg.tap(L(3) + '.fst-prize'); await pg.tap('[data-s="z1"]'); for (let i = 1; i <= 3; i++) await pg.tap(L(3) + '.fst-s:nth-child(' + i + ')'); await pg.tap(L(3) + '.fst-prize');
  const left = () => pg.evaluate(() => { const o = JSON.parse(localStorage.getItem('jm-weather.flag.start')).d; return Object.values(o).filter((v) => v.e).map((v) => v.e - Date.now())[0]; }), t1 = await left();
  check(t1 > 100000 && t1 <= 180000, '(3) 10:27에 시작하면 5분이 아니라 수업 끝(3분)까지 ' + Math.round(t1 / 1000) + '초'); await pg.tap(L(5) + '.fst-s');
  await pg.go('10:28'); await pg.today(); const t2 = await left(); check(await pg.n(L(3) + '.fst-pie') === 1 && t2 < t1, '(14) 새로고침해도 이어서 셈');
  await pg.go('10:33'); await pg.today(); check(await pg.evaluate(() => JSON.stringify(JMFlagStart.people(JMFlag.room()).map((x) => [x.no, x.p]))) === '[[1,3],[2,3],[3,2],[4,3],[5,2]]', '(3) 쉬는 시간: 하던 친구(3·5번) 줄이 남음');
  await pg.evaluate(() => { const k = 'jm-weather.flag.start', o = JSON.parse(localStorage.getItem(k)); Object.values(o.d).forEach((v) => { if (v.e) v.e = Date.now() + 1500; }); localStorage.setItem(k, JSON.stringify(o)); }); await pg.waitForTimeout(3200); check(await pg.n('.fst-pie') === 0 && /끝났어요/.test(await pg.txt('.jmf-toast')), '(14) 시간이 되면 알리고 끝');
  await pg.go('10:41'); await pg.today(); check(await pg.n('.fst-ln') === 3, '(3) 다음 수업이 시작되면 그 시간 친구만');
  // 설정 파일
  await pg.evaluate(() => { localStorage.setItem('jm-weather.flag.start', JSON.stringify({ m: 3, s: { [JMFlag.room() + '|1|수학']: { n: 2, t: ['듣기', '세기'] } }, d: { '20261207|x|1|2': { c: 1 } } })); JMFlagKit.unlock(); });
  await pg.tap('.ftd-wrap [data-hold="teacher"]'); await pg.tap('[data-d="file"]'); const [dl] = await Promise.all([pg.waitForEvent('download'), pg.locator('[data-s="save"]').click()]), file = OUT + '/settings.json'; await dl.saveAs(file); const o = JSON.parse(readFileSync(file, 'utf8')), raw = JSON.stringify(o);
  check(o.school === 'baebong' && o.s.start.m === 3 && !o.s.start.d && o.tt['초등-1-1'] && !/우주별|nick|"mood"/.test(raw), '(15) 파일에 설정과 고친 시간표, 별칭·오늘 기록은 없음');
  await pg.evaluate(() => { localStorage.removeItem('jm-weather.flag.start'); localStorage.removeItem('jm-weather.flag.visit'); JMFlagKit.unlock(); }); await pg.waitForTimeout(600);
  const load = async (f) => { await pg.evaluate(() => { document.querySelectorAll('.fbd-ov').forEach((e) => e.remove()); JMFlagFile.open(); }); await pg.waitForTimeout(650); const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.locator('[data-s="load"]').click()]); await fc.setFiles({ name: '특수학급_설정.json', mimeType: 'application/json', buffer: Buffer.from(f) }); await pg.waitForTimeout(700); };
  await load(JSON.stringify(Object.assign({}, o, { school: 'jeongmun' }))); check(/다른 학교/.test(await pg.txt('.fff')) && await pg.n('[data-s="yes"]') === 0, '(15) 다른 학교 파일은 안 받음');
  await load(raw); check(await pg.n('[data-s="yes"]') === 1 && await pg.evaluate(() => !localStorage.getItem('jm-weather.flag.start')), '(15) 바꾸기 전에 물음');
  await Promise.all([pg.waitForEvent('load'), pg.locator('[data-s="yes"]').click()]); await pg.waitForTimeout(1500); check(await pg.evaluate(() => JSON.parse(localStorage.getItem('jm-weather.flag.start')).m === 3 && !!localStorage.getItem('jm-weather.flag.visit') && JMFlagStudent.label(JMFlag.room(), 2) === '우주별'), '(15) 불러오면 되살아나고 이 기기 별칭은 그대로');
})();
await Promise.all([A, B].map((p) => p.catch((e) => { check(false, '멈춤 ' + String(e).slice(0, 300)); })));
check(errs.length === 0, '화면 오류 0 ' + errs.slice(0, 3).join(' | '));
await b.close();
console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과');
process.exit(fails.length ? 1 : 0);
