// 「시정표 설정」 창 화면 시험(Playwright, node): node weather/test/school/bell-set.pw.mjs [출력폴더]
//  (a) 배봉 특수학급 설정의 「시정표」 단추 → 창: 1~3학년이 미리 골라져 있고, 저장 전에는 교실 화면 그대로
//  (b) 시각 고치기(뒤 시간 같이 밀기) · 겹치면 저장 막기 · 저장하지 않고 닫기 확인 · 저장하면 지금 교시·시간표가 바로 바뀜
//  (c) 다시 열어도 그대로 · 설정 메뉴 한 줄 · 「오늘 우리 교실」 안내 · 특수학급 시간표(special/) · 정문은 이 파일을 받지 않음
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'); // 전역 설치된 playwright 도 찾도록 require 로 불러요
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const OUT = process.argv[2] || '/tmp/bell-set';
mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const fails = [];
const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };

const Q = 'date=2026-12-07&time=11:35'; // 월요일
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
const now = () => pg.evaluate(() => ({ bell: Bell.status(JMBoard.now(), '초등', '').label, tt: JMTT.core.bellTable('초등').find((r) => r.kind === 'lunch').start }));
await pg.evaluate(() => { const F = JMFlag, r = F.rooms()[0]; JMFlagSetup.close(); F.setRoom(r); F.setCount(r, 3); JMFlagSetup.open({ tab: 'room', setup: true }); });
await pg.waitForTimeout(500);
check(/시정표 확인하기/.test(await pg.locator('[data-fsu="bell"]').innerText()), '(a) 설정 창 위에 「시정표 확인하기」');
await pg.screenshot({ path: OUT + '/1-설정창_시정표단추.png' });
await click(pg, '[data-fsu="bell"]');
check(await pg.locator('.bst-g').count() === 2 && /1~3학년/.test(await pg.locator('.bst-g.bst-my').innerText()), '(a) 시정표 두 개, 우리 교실은 1~3학년이 미리 골라짐');
check((await now()).bell === '4교시', '(a) 저장 전에는 교실 화면 그대로(4~6학년)');
check(await pg.evaluate(() => { const w = document.querySelector('.bst-wrap'), t = document.querySelector('.bst-tw'), l = document.querySelector('.bst-left'); return t.scrollHeight <= t.clientHeight + 1 && l.scrollHeight <= l.clientHeight + 1 && w.scrollWidth <= w.clientWidth; }), '(a) 1920×1080 에서 잘리는 곳 없음');
await pg.screenshot({ path: OUT + '/2-시정표설정.png' });
// 시각 고치기
const sel = (i, f, u) => pg.locator(`[data-bsti="${i}"][data-bstf="${f}"][data-bstu="${u}"]`);
const val = async (i, f) => (await sel(i, f, 'h').inputValue()) + ':' + (await sel(i, f, 'm').inputValue());
await sel(3, 'from', 'm').selectOption('50');
check(await val(4, 'from') === '11:30' && await val(7, 'to') === '14:40', '(b) 3교시를 10분 늦추면 점심·6교시도 같이');
await pg.locator('[data-bstpush]').uncheck(); await sel(3, 'to', 'm').selectOption('40');
check(await pg.locator('[data-bst="save"]').isDisabled() && /겹쳐요/.test(await pg.locator('.bst-msg').innerText()), '(b) 겹치면 까닭을 알려 주고 저장을 막아요');
await pg.screenshot({ path: OUT + '/3-겹침안내.png' });
await click(pg, '.ms-close'); // 아래 가운데 공용 「닫기」
check(await pg.locator('.bst-box').count() === 1 && await pg.locator('.fsu-wrap').count() === 1, '(b) 저장하지 않고 닫을지 물어봐요(뒤 설정 창은 그대로)');
await click(pg, '[data-bst="stay"]'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
check(await pg.locator('.bst-box').count() === 1 && await pg.locator('.fsu-wrap').count() === 1, '(b) Esc 도 같아요');
await click(pg, '[data-bst="leave"]'); check(await pg.locator('.bst-wrap').count() === 0 && (await now()).bell === '4교시', '(b) 그냥 닫으면 바뀌지 않아요');
await click(pg, '[data-fsu="bell"]'); await click(pg, '[data-bst="save"]');
let v = await now(); check(v.bell === '점심시간' && v.tt === '11:20', '(b) 확인하고 저장하면 11:35 = 점심시간, 시간표도 11:20 점심: ' + JSON.stringify(v));
check(/✓ 시정표/.test(await pg.locator('[data-fsu="bell"]').innerText()), '(b) 단추가 「✓ 시정표」로'); 
await click(pg, '[data-fsu="bell"]'); await click(pg, '[data-bst="q-n-dn"]'); await click(pg, '[data-bst="add"]'); await click(pg, '[data-bst="gr-4"]');
await pg.screenshot({ path: OUT + '/4-시정표더하기.png' });
await click(pg, '[data-bst="del"]'); await click(pg, '[data-bst="save"]');
check(await pg.locator('.fsu-sum tbody tr').count() === 5, '(b) 5교시까지로 줄이면 종합표도 5줄');
await pg.reload(); await pg.waitForFunction(() => !document.documentElement.classList.contains('jm-boot') && window.JMFlagToday && window.JMBellSet); await pg.waitForTimeout(1500);
check((await now()).bell === '점심시간' && await pg.evaluate(() => JMBellSet.status()) === 'ok', '(c) 다시 열어도 저장한 시정표');
await pg.evaluate(() => { JMFlagSetup.close(); document.getElementById('spk').click(); }); await pg.waitForTimeout(400);
check(/11:20/.test(await pg.locator('#bstRow').innerText()) && !await pg.locator('.nv-course').isVisible(), '(c) 설정 메뉴에 「시정표 설정」 한 줄, 옛 학년군 고르기는 숨김');
await pg.locator('#bstRow').scrollIntoViewIfNeeded(); await click(pg, '#bstRow'); const yes = pg.locator('[data-ag="yes"]');
check(await yes.count() === 1, '(c) 선생님 기기가 아니면 먼저 물어봐요'); await yes.click(); await pg.waitForTimeout(300);
check(await pg.locator('.bst-wrap').count() === 1, '(c) 확인하면 창이 열려요');
await pg.evaluate(() => { JMBellSet.close(); JMSchool.saveBell(null); JMFlagToday.open(); }); await pg.waitForTimeout(400);
check(/아직 확인하지 않았어요/.test(await pg.locator('.ftd-wrap').innerText()), '(c) 「오늘 우리 교실」에 시정표 확인 안내');
await pg.screenshot({ path: OUT + '/5-오늘우리교실.png' });
const hb = await pg.locator('[data-hold="bell"]').boundingBox(); await pg.mouse.move(hb.x + 20, hb.y + 20); await pg.mouse.down(); await pg.waitForTimeout(1700); await pg.mouse.up(); await pg.waitForTimeout(300);
check(await pg.locator('.bst-wrap').count() === 1, '(c) 꾹 누르면 시정표 창');
await pg.evaluate(() => { const g = JMSchool.bellInfo().base, C = JMBellSet.core, d = C.fromBase(g); C.moveGrade(d, 'low', 4); JMSchool.saveBell({ v: 1, at: 1, base: C.sig(g), room: 'low', groups: d.groups }); });
const sp = await openPage(c, 'http://wt.test/special/index.html?school=baebong&mock');
check(await sp.pg.evaluate(() => WEATHER_CONFIG.bell.gradeGroup[4]) === 'low', '(c) 특수학급 시간표(special/)도 바꾼 학년 묶음을 따라가요'); check(sp.errs.length === 0, 'special 오류 없음 ' + sp.errs.join(' | '));
check(errs.length === 0, '배봉 콘솔 오류 없음 ' + errs.join(' | '));

const j = await ctxnew(), got = []; j.on('request', (r) => got.push(r.url()));
const J = await openPage(j, JM);
check(!got.some((u) => /bell-set/.test(u)) && !await J.pg.locator('#bstRow').count(), '(c) 정문: 시정표 설정 파일을 받지 않고 메뉴도 없음');
check(J.errs.length === 0, '정문 콘솔 오류 없음 ' + J.errs.join(' | '));
await b.close();
console.log(fails.length ? '\n실패 ' + fails.length : '\n모두 통과'); process.exit(fails.length ? 1 : 0);
