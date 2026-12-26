// 특수학급 「고치기」 시험(보이는 자리에서 바로 고치기): node weather/test/flag/flag-edit.pw.mjs [출력폴더]
//  (a) 꾹 눌러야 켜짐 · (b) 단계 바꾸기·넣기·빼기·모두 이렇게 · (c) 보상과 노는 시간 · (d) 과목 · (e) 다 같이와 주제 · (f) 오는 친구 · (g) 친구 고치기와 돌아오기
//  (h) 오늘 하루 · (i) 친구 화면 · (j) 고치는 동안 ✓ 가 안 바뀜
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
const seed = (pg) => pg.evaluate(() => {
  const F = JMFlag, FS = JMFlagStudent, r = F.rooms()[0], T = JMTT.core; try { JMFlagSetup.close(); } catch (e) {} F.setRoom(r); F.setCount(r, 6);
  const g = [1, 1, 2, 3, 5, 6], v = [[2, 3], [2, 3], [2], [2, 3], [2, 4], [2, 5]];
  for (let i = 1; i <= 6; i++) { F.putStu(r, i, { g: g[i - 1], c: 1 }); FS.putVisit(r, i, { 1: v[i - 1] }); }
  for (const x of [1, 2, 3, 5, 6]) ['국어', '수학', '체육', '사회', '미술'].forEach((s, p) => T.setOverride({ classKey: { course: '초등', grade: x, classNo: 1, nickname: '' }, scope: 'weekly', weekday: 1, period: p + 1, subject: s }));
  const p = JSON.parse(localStorage.getItem('jm-weather.flag.prof') || '{}'); p[r] = Object.assign(p[r] || {}, { 2: { ch: 7, nick: '우주별' } }); localStorage.setItem('jm-weather.flag.prof', JSON.stringify(p));
});

const F = (k) => '[data-ftd="fse-' + k + '"]', X = '.fbd-ftc [data-s="x"]';
const pg = await page(); await pg.go('10:05'); await seed(pg); await pg.today();
await pg.tap('[data-hold="edit"]'); check(await pg.n('.fst-bar') === 0, '(a) 짧게 누르면 안 켜짐');
await pg.locator('[data-hold="edit"]').hover(); await pg.mouse.down(); await pg.waitForTimeout(1150); await pg.mouse.up(); await pg.waitForTimeout(650);
check(await pg.n('.fst-bar') === 1 && await pg.n('.fst-e.fst-s') === 18 && await pg.n('.fst-plus') === 6, '(a) 꾹 → 단계마다 연필'); await pg.screenshot({ path: OUT + '/1-고치기.png' });
await pg.tap(F('s-1-2-0')); await pg.tap('[data-s="n6"]'); check(/만들기/.test(await pg.txt(F('s-1-2-0'))) && /듣기/.test(await pg.txt(F('s-2-2-0'))), '(b) 누른 친구의 그 단계만 바뀜');
await pg.tap(F('a-1-2')); await pg.tap(X); check(await pg.n(F('s-1-2-3')) === 0, '(b) 고르지 않고 닫으면 안 늘어남');
await pg.tap(F('a-1-2')); await pg.fill('.fst-name input', '<i>발표'); await pg.tap('.fst-name form [type="submit"]'); check(/발표/.test(await pg.txt(F('s-1-2-3'))), '(b) + 로 단계 하나 더');
await pg.tap(F('s-1-2-1')); await pg.tap('[data-s="del"]'); check(await pg.n(F('s-1-2-3')) === 0 && /문제 풀기/.test(await pg.txt(F('s-1-2-1'))), '(b) 가운데 단계 빼기');
await pg.tap(F('e-1-2')); check(/만들기/.test(await pg.txt(F('s-6-2-0'))) && /발표/.test(await pg.txt(F('s-6-2-2'))), '(b) 모두 이렇게');
await pg.tap(F('z-1-2')); await pg.tap('[data-s="min10"]'); await pg.tap('[data-s="slot-0"]'); check(await pg.n('.fbd-ov') === 2, '(c) 보상 칸 고르기');
await pg.keyboard.press('Escape'); await pg.waitForTimeout(650); check(await pg.n('.fbd-ov') === 1 && await pg.n('.fst-pe') === 1, '(c) Esc 는 위 창만 닫음');
await pg.tap('[data-s="slot-0"]'); await pg.tap('[data-p="p:calm"]'); check(/쉬어 가기/.test(await pg.txt('.fst-pe')), '(c) 보상이 바로 바뀜'); await pg.tap(X); check(/10분/.test(await pg.txt(F('z-1-2'))), '(c) 노는 시간 10분');
await pg.tap(F('j-1-2')); await pg.locator('.fbd-ov button', { hasText: '음악' }).first().click(); await pg.waitForTimeout(650); await pg.locator('.fbd-ov button', { hasText: '저장하기' }).click(); await pg.waitForTimeout(650); check(/음악/.test(await pg.txt(F('j-1-2'))) && /듣기/.test(await pg.txt(F('s-1-2-0'))), '(d) 과목을 바꾸면 그 과목 단계로');
await pg.tap('[data-ftd="grp-2-1"]'); check(await pg.n('.fst-tg') === 1, '(e) 다 같이'); await pg.tap(F('j-0-2')); await pg.fill('.fst-topic input', '겨울 카드'); await pg.tap('.fst-topic form [type="submit"]'); check(/겨울 카드/.test(await pg.txt(F('j-0-2'))), '(e) 주제');
await pg.tap(F('z-0-2')); await pg.tap('[data-s="own"]'); await pg.tap(X); check(await pg.n('.fst-kid .fst-prize') === 6, '(e) 보상 각자'); await pg.tap('[data-ftd="grp-2-0"]');
await pg.tap(F('c-2')); await pg.tap('[data-s="c6"]'); await pg.tap(X); check(await pg.n('.fst-ln') === 5, '(f) 오늘만 안 오게');
await pg.tap(F('w-1')); await pg.tap('[data-s="mood"]'); check(await pg.n('.fbd-moodb') === 1, '(g) 마음 기록'); await pg.tap('.fbd-moodb [data-k="__back"]'); check(await pg.n('.fst-bar') === 1, '(g) 뒤로 → 이어서 고치기');
await pg.tap(F('w-1')); await pg.tap('[data-s="lvl"]'); check(await pg.n('.fhb-tcard') === 3, '(g) 수준과 할 일'); await pg.tap('[data-fhb="tsave"]'); check(await pg.n('.fst-bar') === 1, '(g) 저장 → 이어서 고치기');
await pg.tap(F('w-1')); await pg.tap('[data-s="hub"]'); check(await pg.n('.fbd-mine.fbd-edit') === 1, '(g) 시간표와 칸'); await pg.tap('[data-fhb="ed-off"]'); check(await pg.n('.fst-bar') === 1, '(g) 다 고쳤어요 → 이어서 고치기');
await pg.tap(F('w-5')); await pg.tap('[data-s="off"]'); check(await pg.n('.fst-ln') === 4, '(g) 오늘 안 와요');
await pg.tap('[data-ftd="view-day"]'); check(await pg.n('.ftd-phe') === 6 && await pg.n('.fbd-chg') === 4, '(h) 오늘 하루에도 연필'); await pg.tap('[data-ftd="stu-1-3"]'); check(/3교시/.test(await pg.txt('.fst-ps .fbd-on')) && await pg.n('.fst-mine .fst-plus') === 1, '(h) 교시의 친구를 누르면 그 교시 공부 정하기'); await pg.tap('[data-fhb="ed-off"]'); await pg.tap('[data-ftd="view-now"]');
check(await pg.evaluate(() => !Object.values(JSON.parse(localStorage.getItem('jm-weather.flag.start')).d).some((v) => v.c)), '(j) 고치는 동안 ✓ 는 안 바뀜');
await pg.tap('[data-ftd="ed-off"]'); check(await pg.n('.fst-bar') === 0 && await pg.n('.fst-e') === 0, '(a) 다 고쳤어요');
await pg.evaluate(() => { JMFlagToday.close(); JMFlagKit.unlock(); JMFlagHub.open(JMFlag.room(), 2); }); await pg.waitForTimeout(700); await pg.tap('[data-hold="edit"]');
await pg.tap('[data-fhb="fse-s-2-2-0"]'); await pg.tap('[data-s="n1"]'); check(/읽기/.test(await pg.txt('[data-fhb="fse-s-2-2-0"]')), '(i) 친구 화면에서도 단계 고치기'); check(await pg.n('.fbd-chg') === 6 && await pg.n('button.fbd-st') > 3, '(i) 칸과 시간표도 함께'); await pg.screenshot({ path: OUT + '/2-친구화면.png' });
check(await pg.evaluate(() => !/우주별/.test(localStorage.getItem('jm-weather.flag.start'))), '별칭은 저장하지 않음'); check(errs.length === 0, '화면 오류 0 ' + errs.slice(0, 3).join(' | '));
// (k) 수업이 끝난 뒤나 다른 날: 우리 교실 칸의 「공부 정하기」, 친구를 누르면 그 교시 공부
await pg.go('18:30'); await pg.evaluate(() => { const r = JMFlag.room(), s = JSON.parse(localStorage.getItem('jm-weather.flag.slots') || '{"s":{},"ok":{}}'); s.s[r + '|0'] = [{ p: 'plan' }, { p: 'meal' }, null, null, null, null]; localStorage.setItem('jm-weather.flag.slots', JSON.stringify(s)); }); await pg.today();
check(/공부 정하기/.test(await pg.txt('.ftd-slots')) && !/활동 이어/.test(await pg.txt('.ftd-slots')), '(k) 「활동 이어 하기」 자리에 「공부 정하기」'); await pg.screenshot({ path: OUT + '/3-끝난뒤.png' });
await pg.evaluate(() => JMFlagKit.lock()); await pg.tap('[data-ftd="slot-0"]'); check(await pg.n('.fst-set') === 1 && await pg.n('.fbd-donebar:visible') === 0, '(k) 공부 정하기: 한 번 누르면 바로'); await pg.tap('[data-k="__back"]'); check(await pg.n('.ftd-wrap') === 1, '(k) 뒤로 → 우리 교실');
await pg.evaluate(() => JMFlagKit.lock()); await pg.tap('[data-ftd="view-day"]'); await pg.tap('[data-ftd="stu-2-3"]'); check(/3교시/.test(await pg.txt('.fst-ps .fbd-on')) && await pg.n('.fst-look button.fst-s') === 3 && await pg.n('.fst-set1') === 1, '(k) 친구를 누르면 그 교시 공부와 「공부 정하기」'); await pg.tap('.fst-look .fst-s'); check(await pg.n('.fst-look .fst-ok') === 1, '(k) 끝난 교시에도 ✓ 를 할 수 있음'); await pg.screenshot({ path: OUT + '/4-친구.png' });
await pg.evaluate(() => JMFlagKit.unlock()); await pg.tap('.fst-set1'); await pg.tap('[data-fhb="fse-s-2-3-0"]'); await pg.tap('[data-s="n6"]'); await pg.tap('[data-fhb="ed-off"]'); check(/만들기/.test(await pg.txt('.fst-look')), '(k) 바로 정해짐');
// (l) 우리 교실 칸을 선생님이 넣고 빼고 바꿔요
const S = '.ftd-slots ', names = () => pg.locator(S + '.fbd-s b').allInnerTexts(), put0 = (a) => pg.evaluate((v) => { const o = { s: {}, ok: {} }; if (v) o.s[JMFlag.room() + '|0'] = v; localStorage.setItem('jm-weather.flag.slots', JSON.stringify(o)); JMFlagKit.lock(); }, a);
await put0(null); await pg.today(); check((await names()).join() === '공부 정하기,하루 열기,급식,오늘 날짜,날씨', '(l) 처음 칸: 엉덩이 쿵 없이 다섯 ' + await names());
check(await pg.n('.ftd-wrap [data-hold="edit"]') === 1 && !/칸 바꾸기/.test(await pg.txt('.ftd-wrap')), '(l) 고치는 단추는 「고치기」 하나'); const hb = pg.locator('.ftd-wrap [data-hold="edit"]'); await hb.hover(); await pg.mouse.down(); await pg.waitForTimeout(1150); await pg.mouse.up(); await pg.waitForTimeout(700);
check(await pg.n(S + '.fbd-del') === 4 && await pg.n(S + '.fbd-chg') === 4 && await pg.n(S + '.fbd-add') === 1, '(l) 「고치기」 → 네 칸에 빼기·연필, 빈칸 하나'); await pg.screenshot({ path: OUT + '/5-칸바꾸기.png' });
await pg.tap('[data-ftd="slot-0"]'); check(await pg.n('.fbd-ov') === 0 && await pg.n(S + '[data-ftd="slotx-0"]') === 0, '(l) 공부 정하기는 뺄 수 없음');
await pg.tap('[data-ftd="slotx-2"]'); check(!/급식/.test((await names()).join()) && await pg.n(S + '.fbd-add') === 2, '(l) 급식 빼기');
await pg.tap('[data-ftd="slot-5"]'); check(await pg.n('.fbd-ov [data-p="p:study"]') === 0, '(l) 고르는 목록에 공부 정하기는 없음'); await pg.tap('[data-p="p:move"]'); await pg.tap('[data-ftd="slot-1"]'); await pg.tap('[data-p="p:calm"]'); await pg.tap('[data-ftd="ed-off"]');
check((await names()).join() === '공부 정하기,쉬어 가기,오늘 날짜,날씨,몸 풀기', '(l) 넣기와 바꾸기 ' + await names()); await pg.screenshot({ path: OUT + '/6-바꾼뒤.png' });
await put0(['move', 'meal', 'calm', 'plan', 'weather', 'song'].map((p) => ({ p }))); await pg.today(); check((await names()).join() === '공부 정하기,몸 풀기,급식,쉬어 가기,날씨,엉덩이 쿵', '(l) 예전에 바꿔 둔 칸은 그대로 두고 공부 정하기만 맨 앞 ' + await names());
await put0(['move', 'meal', 'calm', 'words', 'weather', 'song'].map((p) => ({ p }))); await pg.today(); check((await names())[0] === '공부 정하기' && (await names()).length === 6, '(l) 공부 정하기가 없던 판에도 생김');
// (m) 친구 화면에서 이름과 캐릭터 바꾸기 → 모든 화면에 같은 이름과 캐릭터
await pg.go('10:05'); await seed(pg); await pg.today(); await pg.evaluate(() => { JMFlagHub.open(JMFlag.room(), 1); }); await pg.waitForTimeout(700);
check(await pg.n('[data-fhb="fse-n-1"]') === 0, '(m) 고치기 전에는 안 보임'); await pg.evaluate(() => { JMFlagHub.open(JMFlag.room(), 1, 'edit'); }); await pg.waitForTimeout(700);
check(await pg.n('[data-fhb="fse-n-1"]') === 2, '(m) 고치기 → 이름 옆과 캐릭터 옆'); await pg.screenshot({ path: OUT + '/7-친구고치기.png' });
await pg.tap('.fbd-men'); check(await pg.n('.fst-ch30 .fst-b') === 30, '(m) 캐릭터 30'); await pg.screenshot({ path: OUT + '/8-이름과캐릭터.png' });
await pg.tap('[data-s="c12"]'); check(/꿀벌의 하루/.test(await pg.txt('.fhb-wrap h2')) && await pg.n('.fbd-body img[data-ch="12"]') === 1, '(m) 캐릭터를 고르면 바로 바뀌고 이름도 따라감');
await pg.locator('.fst-ch30 input').fill('초코별'); await pg.tap(X); check(/초코별의 하루/.test(await pg.txt('.fhb-wrap h2')), '(m) 쓰고 닫기만 해도 이름이 남음');
await pg.evaluate(() => JMFlagHub.close && JMFlagHub.close()); await pg.today(); check(/초코별/.test(await pg.txt('.ftd-wrap')) && await pg.n('.ftd-wrap img[data-ch="12"]') > 0 && !/보리/.test(await pg.txt('.ftd-wrap')), '(m) 오늘 우리 교실에도');
check(await pg.evaluate(() => { const r = JMFlag.room(), w = () => document.querySelector('#flagWho'); JMFlagStudent.select(r, 1); return /초코별/.test(w().innerText) && !!w().querySelector('[data-ch="12"]') && JMFlagKit.label(r, 1) === '초코별' && /student_12/.test(JMFlagKit.charH(r, 1)); }), '(m) 상황판의 「지금 보는 친구」에도');
await pg.evaluate(() => { JMFlagHub.open(JMFlag.room(), 1, 'edit'); }); await pg.waitForTimeout(600); await pg.tap('.fbd-hpen'); await pg.tap('[data-s="def"]'); await pg.tap(X); check(/꿀벌의 하루/.test(await pg.txt('.fhb-wrap h2')), '(m) 처음 이름으로');
check(await pg.evaluate(() => Object.keys(localStorage).filter((k) => /초코별/.test(localStorage.getItem(k))).length === 0), '(m) 되돌리면 별칭이 남지 않음'); check(errs.length === 0, '(m) 화면 오류 0 ' + errs.slice(0, 2).join('|'));
await b.close(); console.log(fails.length ? '\n실패 ' + fails.length + '개' : '\n모두 통과'); process.exit(fails.length ? 1 : 0);
