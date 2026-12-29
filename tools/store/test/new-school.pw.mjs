// 새 학교 연결 화면 시험(Playwright): node tools/store/test/new-school.pw.mjs [그림 폴더] [--only=class|school]  (따로 두 개를 같이 돌리면 빨라요)
//  통합 관리 「학교 더하기」 → 보낼 주소 → 그 학교 선생님의 처음 설정 → 상황판 → 다른 기기. 나이스·날씨는 흉내 답을 쓰고, 어디에 물었는지 봐요.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('../../../', import.meta.url)), PART = (process.argv.find((x) => /^--only=/.test(x)) || '').slice(7), OUT = process.argv.slice(2).find((x) => !/^--/.test(x)) || '', TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'newschool-'));
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', webmanifest: 'application/json' };
const serve = (dir) => new Promise((ok) => { const s = http.createServer((q, r) => { let p = path.join(dir, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TYPE[p.split('.').pop()] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' }); r.end(e ? '' : b); }); }).listen(0, () => ok(s)); });
const node = (...a) => execFileSync(process.execPath, a, { cwd: ROOT }), url = (s) => 'http://localhost:' + s.address().port, sha = 'a'.repeat(40);
const S = path.join(TMP, 's'), H = path.join(TMP, 'h'), L = path.join(TMP, 'l');
node('tools/store/build.mjs', 'program', S + '/now', '--label', 'test'); fs.symlinkSync('now', S + '/now-school'); node('tools/store/build.mjs', 'front', S, '--now', sha, '--next', sha); node('tools/lab-home/build.mjs', L);
const store = await serve(S), lab = await serve(L); node('tools/store/build.mjs', 'house', 'anyclass', H, '--store', url(store)); const home = await serve(H);
const H2 = path.join(TMP, 'h2'); node('tools/store/build.mjs', 'house', 'anyschool', H2, '--store', url(store)); const home2 = await serve(H2);
const HOUSE = 'https://jigu-class-home.pages.dev/', HOUSE2 = 'https://jigu-school-home.pages.dev/', local = (u) => u.replace(HOUSE, url(home) + '/').replace(HOUSE2, url(home2) + '/');
let bad = 0; const check = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

const b = await chromium.launch(), ROW = { ATPT_OFCDC_SC_CODE: 'D10', ATPT_OFCDC_SC_NM: '대구광역시교육청', SD_SCHUL_CODE: '7000001', SCHUL_NM: '대구지구별초등학교', SCHUL_KND_SC_NM: '초등학교', ORG_RDNMA: '대구광역시 수성구 지구별로 1', LCTN_SC_NM: '대구광역시' };
const SPS = { ...ROW, ATPT_OFCDC_SC_CODE: 'B10', ATPT_OFCDC_SC_NM: '서울특별시교육청', SD_SCHUL_CODE: '7010520', SCHUL_NM: '서울정애학교', SCHUL_KND_SC_NM: '특수학교', ORG_RDNMA: '서울특별시 강남구 봉은사로81길 16', LCTN_SC_NM: '서울특별시' };
const MAIL = { users: {}, msgs: [], asked: [] }; // 메시지함 서버 흉내: 받은 학교 표시를 그대로 돌려주고, 학교마다 따로 둬요
function mail(b) {
  if (!b || !/^msg(Hello|Send|Mine)$/.test(b.action)) return null; const k = b.school + '/' + b.token; MAIL.asked.push(b.action + ' ' + b.school);
  if (b.action === 'msgHello') { MAIL.users[k] = b.name; return { ok: true, school: b.school, name: b.name, kind: b.kind }; }
  if (b.action === 'msgSend') { if (!MAIL.users[k]) return { ok: false, error: 'nouser' }; MAIL.msgs.push({ k, school: b.school, text: b.text }); return { ok: true, school: b.school, id: 'M' + MAIL.msgs.length }; }
  return { ok: true, school: b.school, rev: 'r' + MAIL.msgs.length, registered: !!MAIL.users[k], name: MAIL.users[k] || '', msgs: MAIL.msgs.filter((m) => m.k === k).map((m, i) => ({ id: 'M' + i, dir: 'in', t: Date.now(), text: m.text, ack: 0 })) };
}
async function device() { // 기기 한 대. 바깥 요청은 모두 적어 두고 흉내 답만 줘요
  const c = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: OUT ? 2 : 1, locale: 'ko-KR', serviceWorkers: 'block' }), asked = [], told = [];
  await c.route((u) => u.hostname !== 'localhost', (r) => {
    const u = new URL(r.request().url()); asked.push(u);
    if (u.hostname === 'script.google.com') { const sent = r.request().method() === 'POST' ? JSON.parse(r.request().postData()) : null; if (sent && sent.app === '학교설정') told.push(sent); else if (sent) console.log('     (다른 소식)', sent.app || sent.action, String(sent.title || '').slice(0, 80)); return r.fulfill({ json: mail(sent) || { ok: true, id: 'F' }, headers: { 'Access-Control-Allow-Origin': '*' } }); }
    if (u.hostname !== 'open.neis.go.kr') return r.abort();
    const ep = u.pathname.split('/').pop(), q = u.searchParams, day = q.get('MLSV_FROM_YMD') || q.get('MLSV_YMD') || q.get('AA_FROM_YMD');
    const rows = ep === 'schoolInfo' ? [/정애/.test(q.get('SCHUL_NM')) ? SPS : ROW] : ep === 'classInfo' ? [{ GRADE: q.get('GRADE') || '1', CLASS_NM: '1' }] : ep === 'mealServiceDietInfo' ? [{ MLSV_YMD: day, MMEAL_SC_CODE: '2', MMEAL_SC_NM: '중식', DDISH_NM: '쌀밥<br/>미역국<br/>배추김치', CAL_INFO: '' }] : [];
    return r.fulfill({ json: rows.length ? { [ep]: [{ head: [{ list_total_count: rows.length }, { RESULT: { CODE: 'INFO-000' } }] }, { row: rows }] } : { RESULT: { CODE: 'INFO-200' } } });
  });
  const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e))); return { c, p, asked, errs, told };
}
const shot = async (p, n) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, n + '.png') }); } };

// ① 통합 관리: 학교를 찾아 누르면 보낼 주소가 나와요
const A = await device(), p = A.p;
await p.goto(url(lab) + '/?mock'); await p.fill('#pin', '246810'); await p.click('#lockGo'); await p.waitForSelector('.lanes');
await p.goto(url(lab) + '/?mock#/add'); await p.fill('#wQ', '지구별초'); await p.click('#wForm button'); await p.click('.pickrow');
await p.waitForSelector('#lText'); await shot(p, '1_학교더하기');
check(await p.locator('a:has-text("상황판 바로 열기")').count() === 1 && /학교를 만들었어요/.test(await p.innerText('#main')), '학교를 누르면 다른 단추 없이 바로 만들어진다');
check(await p.inputValue('[data-bind=lsido]') === '대구' && await p.inputValue('[data-bind=lgu]') === '수성구', '주소에서 날씨 위치가 저절로 정해진다');
await p.click('[data-act=lPic][data-v=t3]'); check(await p.locator('#lText').count() === 0, '건물을 바꾸면 옛 주소를 치운다'); await p.click('[data-act=lMake]'); await p.waitForSelector('#lText');
const text = await p.inputValue('#lText'), link = text.split('\n').pop();
check(await p.getAttribute('a:has-text("상황판 바로 열기")', 'href') === link + '&w=1', '「상황판 바로 열기」와 보낼 글의 주소가 같다');
check(link.startsWith(HOUSE + '#s=D107000001'), '보낼 주소가 나오고 목록에 들어간다');
await p.goto(url(lab) + '/?mock#/'); await p.waitForSelector('.card.link'); check((await p.locator('.card.link').innerText()).includes('대구지구별초등학교'), '첫 화면에 학교 카드가 생긴다'); await shot(p, '2_학교목록');
check(await p.locator('.side-school', { hasText: '지구별초' }).count() === 1 && await p.locator('.side-school', { hasText: 'sd10' }).count() === 0 && !A.errs.length, '왼쪽 학교 목록에도 나온다, 오류 없음 ' + A.errs);

if (PART !== 'school') {
// ② 그 학교 선생님: 처음 열면 설정부터
const T = await device(), t = T.p, next = () => t.click('#next');
await t.goto(local(link)); await t.waitForURL(/setup/); check((await t.innerText('h2')).includes('대구지구별초등학교, 맞나요?'), '처음 열면 학교를 확인한다'); await shot(t, '3_학교확인');
await next(); check(/전 학년/.test(await t.innerText('#th')) && !(await t.isVisible('#roomq')) && !(await t.isVisible('#view')), '처음에는 전 학년이 같은 종 하나'); await shot(t, '4_종시간');
await t.click('#w-w2'); await t.click('#s0'); await t.selectOption('#after', '3'); await t.click('#g15'); await t.click('#g15'); // 1~2학년: 3교시 뒤 점심, 2교시 뒤 20분
await t.click('#o-a'); await t.click('#tfrom-5'); await t.click('#tfrom-5'); check((await t.innerText('#o-a')).includes('08:40') && (await t.innerText('#o-l')).includes('11:30 ~ 12:20'), '시각을 하나씩 고치면 시간표가 따라온다');
check((await t.innerText('#s1')).includes('3~6학년') && (await t.innerText('#s1')).includes('4교시 뒤'), '다른 학년의 종은 그대로다'); await shot(t, '4_종시간_나누기');
await t.click('#q-lenu'); await t.click('#undo'); check((await t.innerText('#o-l')).includes('11:30 ~ 12:20'), '되돌리기'); await t.click('#o-p0'); for (let i = 0; i < 3; i++) await t.click('#tto-5'); for (let i = 0; i < 3; i++) await t.click('#tto5'); await t.click('#o-p0');
check(await t.getAttribute('[data-room=all]', 'aria-pressed') === 'true', '우리 교실 종이 골라져 있다');
await next(); await t.fill('[data-r="0"]', '도움반1'); await t.click('#more'); await t.fill('[data-r="1"]', '도움반2'); await shot(t, '5_교실이름');
await next(); check(await t.getAttribute('[data-k=t3]', 'aria-pressed') === 'true', '통합 관리에서 고른 건물이 골라져 있다');
await next(); await next(); await t.click('#save'); await t.waitForSelector('#url'); const second = await t.inputValue('#url'); await shot(t, '6_저장');
await t.click('text=상황판 보기');
async function board(d) {
  await d.p.waitForFunction(() => { const f = document.querySelector('iframe'); return f && f.style.visibility === ''; }, null, { timeout: 60000 });
  const f = d.p.frames().find((x) => x.url().includes('/now/weather/')); await d.p.waitForTimeout(6000);
  return f.evaluate(() => ({ id: JMSchool.id, name: JMSchool.profile.name, rooms: JMFlag.rooms(), bell: WEATHER_CONFIG.bell.tables[WEATHER_CONFIG.bell.courseTable['초등']][0].from, lunch: WEATHER_CONFIG.bell.tables[WEATHER_CONFIG.bell.courseTable['초등']].findIndex((r) => r.kind === 'lunch'), stat: JMBellSet.status(), lat: WEATHER_CONFIG.kma.lat, tag: !!document.getElementById('pilotTag') }));
}
const want = { id: 'sd107000001', name: '대구지구별초등학교', rooms: ['도움반1', '도움반2'], bell: '08:40', lunch: 4, stat: 'ok', tag: false };
const same = (x) => Object.keys(want).every((k) => JSON.stringify(x[k]) === JSON.stringify(want[k])) && Math.abs(x.lat - 35.8) < 0.2;
const one = await board(T); check(same(one), '상황판이 그 학교 이름·교실·종·날씨로 열린다 ' + JSON.stringify(one)); await shot(t, '7_상황판');
const neis = T.asked.filter((u) => u.hostname === 'open.neis.go.kr'), wx = T.asked.filter((u) => /open-meteo/.test(u.hostname));
const eps = [...new Set(neis.map((u) => u.pathname.split('/').pop()))]; console.log('     나이스에 물은 것:', eps.join(', '), '· 날씨:', [...new Set(wx.map((u) => u.hostname))].join(', '));
check(neis.length && neis.every((u) => u.searchParams.get('SD_SCHUL_CODE') === '7000001' && u.searchParams.get('ATPT_OFCDC_SC_CODE') === 'D10'), '나이스에는 그 학교만 묻는다');
check(wx.some((u) => /air-quality/.test(u.hostname)) && wx.every((u) => Math.abs(u.searchParams.get('latitude') - 35.8) < 0.2), '날씨·미세먼지는 그 지역으로 묻는다');
const all = T.told.map((x) => JSON.stringify(x)).join() + T.asked.filter((u) => /script/.test(u.hostname)).join();
check(T.told.length === 1 && T.told[0].school === 'sd107000001' && T.asked.some((u) => u.searchParams.get('action') === 'ctlGet' && u.searchParams.get('school') === 'sd107000001'), '저장하면 통합 관리에 한 번 알리고, 상황판을 연 표시를 남긴다');
check(!decodeURIComponent(all).includes('도움반'), '교실 이름은 보내지 않는다');
// 예전에 저장한 기기(소식을 보낸 적 없음): 다시 설정하지 않고 상황판만 열어도 알린다
await t.evaluate(() => localStorage.removeItem('jm.told.sd107000001')); await t.reload(); await t.waitForTimeout(6500); check(T.told.length === 2 && T.told[1].message === T.told[0].message, '이미 저장해 둔 학교도 상황판을 열면 저절로 알린다');
// 통합 관리에 그 소식이 오면 학교 카드에 나온다
await p.evaluate((b) => JMHubMock.call(b), { ...T.told[0], school: 'sd107000001' }); await p.goto(url(lab) + '/?mock#/'); await p.reload(); await p.waitForSelector('.card.link:has-text("설정 저장함")'); const cardText = await p.locator('.card.link').innerText(); await shot(p, '8_저장소식');
check(/1교시 \d+:\d\d, \d교시까지/.test(cardText) && /교실 2곳/.test(cardText), '통합 관리 카드에 저장한 때·종 시간·교실 수가 나온다 ' + JSON.stringify(cardText));
await p.click('.side-school:has-text("지구별초")'); await p.waitForSelector('.kv'); const manage = await p.innerText('#view'); await shot(p, '9_관리'); check(/저장함/.test(manage) && /1교시\s+09:00 ~ 09:40/.test(manage) && await p.locator('[data-act=lEdit]').count() === 1 && !A.errs.length, '관리 화면에 저장한 종 시간이 나온다 ' + A.errs); await p.goBack(); await p.waitForSelector('.card.link');
const V = await device(), open = local(await p.locator('.card.link a[target]').getAttribute('href')); await V.p.goto(open); const seen1 = await board(V);
check(seen1.name === want.name && seen1.bell === '08:40' && seen1.lunch === one.lunch && !/setup/.test(V.p.url()) && await V.p.evaluate(() => !localStorage.getItem('jm.setup.sd107000001')), '통합 관리에서 열면 설정 화면 없이 그 학교가 저장한 상황판이 바로 나온다'); await shot(V.p, '11_관리자가연화면');
await V.p.goto(local(link) + '&x=1'); await V.p.waitForURL(/setup/); for (let i = 0; i < 5; i++) await V.p.click('#next'); await V.p.click('#save'); await V.p.waitForSelector('#url'); await V.p.waitForTimeout(500);
check(!V.told.length && !V.asked.some((u) => u.searchParams.get('action') === 'ctlGet'), '관리자 기기에서 설정을 저장해도 학교 것을 덮지 않는다'); await V.p.goto(open); check((await board(V)).bell === '08:40', '관리자 기기에 따로 저장한 것이 있어도 학교 것이 나온다');
// 목록에서 빼기 → 미리 만들지 않은 학교가 처음 설정을 마치면 저절로 등록. 나이스에 없는 번호는 넣지 않는다
await p.click('.card.link a:has-text("관리")'); await p.click('#view [data-act=lDel]'); await p.click('#dlgYes'); await p.waitForFunction(() => !document.querySelector('.card.link') && document.querySelector('.lanes')); check(true, '목록에서 뺄 수 있다');
const say = (b) => p.evaluate((x) => JMHubMock.call(x), b); await say(T.told[0]); await say({ ...T.told[0], school: 'sd107999999', message: T.told[0].message.replace('D107000001', 'D107999999') });
await p.reload(); await p.waitForFunction(() => /찾지 못한/.test(document.querySelector('#view').innerText)); await p.waitForFunction(() => { const d = JSON.parse(localStorage.getItem('jm-hub.mock.db')).set; return d.sd107000001 && /^LAB1 /.test(d.sd107000001.memo); });
check(await p.evaluate(() => !JSON.parse(localStorage.getItem('jm-hub.mock.db')).set.sd107999999), '미리 안 만든 학교도 저절로 등록되고, 나이스에 없는 번호는 등록되지 않는다'); await shot(p, '10_저절로등록'); check(!A.errs.length, '통합 관리 오류 없음 ' + A.errs);
check(!T.errs.length, '오류 없음 ' + T.errs);

// 메시지함: 글을 보내기 전에는 서버에 묻지 않고, 보내면 학교 표시가 붙어 통합 관리에 학교 이름으로 보인다
const fr = () => t.frames().find((x) => x.url().includes('/now/weather/'));
check(!MAIL.asked.length, '글을 안 보낸 기기는 메시지함 서버에 묻지 않는다 ' + MAIL.asked);
const spot = await fr().evaluate(() => { const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, top = (q) => { const [a, b, c, d] = r(q), e = document.elementFromPoint((a + c) / 2, (b + d) / 2); return !!e && !!e.closest(q); }; return { box: top('#sgBox'), door: top('#geEntry .hit') }; });
check(spot.box && spot.door, '첫 화면에 우체통과 「에이랩」 문이 보이고 눌린다 ' + JSON.stringify(spot));
await fr().click('#sgBox'); if (await fr().locator('[data-act=toName]:has-text("이름 정하기")').count()) { await fr().click('[data-act=toName]'); await shot(t, '11_메시지함_이름'); await fr().fill('#mbName', '도움반'); await fr().click('[data-act=saveName]'); }
await fr().waitForSelector('#mbText'); await fr().fill('#mbText', '급식 그림이 안 보여요'); await shot(t, '12_메시지함'); await fr().click('#mbSend'); await fr().waitForFunction(() => /보냈어요/.test(document.querySelector('#mbNote').textContent));
check(MAIL.msgs.length === 1 && MAIL.msgs[0].school === 'sd107000001' && MAIL.asked.every((x) => / sd107000001$/.test(x)), '보낸 글에 그 학교 표시가 붙는다 ' + JSON.stringify(MAIL.asked));
MAIL.asked.length = 0; await t.reload(); await board(T); await t.mouse.click(800, 200); await t.waitForTimeout(1500); check(MAIL.asked.join() === 'msgMine sd107000001', '한 번 보낸 기기는 상황판을 열 때 한 번만 확인한다 ' + MAIL.asked);
await fr().click('#geEntry .hit'); check(await fr().waitForSelector('#galleryOv:not([hidden])', { timeout: 8000 }).then(() => true, () => false), '「에이랩」 문을 누르면 전시관이 열린다'); await shot(t, '13_에이랩'); await t.reload(); await board(T);
await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('jm-hub.mock.db')), n = Date.now(); d.users.Uq = { name: '도움반', school: 'sd107000001' }; d.msgs.push({ id: 'Mq', uid: 'Uq', dir: 'in', t: n, text: '급식 그림이 안 보여요', school: 'sd107000001' }); localStorage.setItem('jm-hub.mock.db', JSON.stringify(d)); });
await p.goto(url(lab) + '/?mock#/inbox'); await p.reload(); await p.waitForSelector('.msgs .msg:has-text("급식 그림이")'); await shot(p, '14_통합관리_메시지함');
check((await p.locator('.msg:has-text("급식 그림이") .tag.sc').first().innerText()).includes('지구별초') && !(await p.innerText('#view')).includes('sd107') && await p.locator('.chip:has-text("지구별초")').count() === 1, '통합 관리에 학교 이름으로 보이고 학교별로 거를 수 있다');
check(await p.locator('.side-school:has-text("지구별초") .bdg').innerText() === '1', '왼쪽 학교 목록에 안 읽은 수가 나온다(저장 소식은 세지 않는다)');
await p.click('.side-school:has-text("지구별초")'); await p.waitForSelector('.kv'); await p.waitForSelector('.msg:has-text("급식 그림이")'); check(await p.locator('.msg.un').count() === 1, '학교 「관리」에는 그 학교 글만 나온다');
await p.click('[data-act=mReply]'); await p.fill('#replyTxt', '고쳤어요'); await shot(p, '15_관리_답장'); await p.click('[data-act=mSend]'); await p.waitForSelector('.msg.out:has-text("고쳤어요")'); check(!await p.locator('.side-school:has-text("지구별초") .bdg').count(), '답장하면 안 읽음이 사라진다');

// 상황판 「시정표 설정」에서 고치면 「학교 설정」에도 적히고, 다시 「학교 설정」에서 고치면 그것이 이긴다
const frame = () => t.frames().find((x) => x.url().includes('/now/weather/')), first1 = () => frame().evaluate(() => { const B = WEATHER_CONFIG.bell; return B.tables[B.courseTable['초등']][1].from + ' ' + JMBellSet.status(); });
await frame().evaluate(() => { JMBellSet.open(); document.querySelector('[data-bst=q-start-up]').click(); document.querySelector('[data-bst=save]').click(); }); check(await first1() === '09:05 ok', '상황판에서 저장한 종이 바로 바뀐다');
await t.goto(url(home) + '/setup/'); await t.click('#nav button:nth-child(2)'); check((await t.innerText('#o-p0')).includes('09:05') && await t.getAttribute('#w-w2', 'aria-pressed') === 'true', '상황판에서 고친 종이 학교 설정에도 보인다');
await t.goto(url(home) + '/'); await board(T); check(await first1() === '09:05 ok', '다시 열어도 그대로이고 또 묻지 않는다');
await t.goto(url(home) + '/setup/'); await t.click('#nav button:nth-child(2)'); await t.click('#q-startd'); await t.click('#nav button:nth-child(6)'); await t.click('#save'); await t.goto(url(home) + '/'); await board(T); check(await first1() === '09:00 ok', '학교 설정에서 다시 고치면 그것이 상황판에 나온다');

// 종 시간 화면의 단추를 하나도 빠짐없이 진짜 마우스로 눌러, 누를 때마다 눈에 보이게 바뀌는지(이미 골라진 것만 빼고)
await t.goto(url(home) + '/setup/'); await t.click('#nav button:nth-child(2)');
const look = () => t.evaluate(() => document.getElementById('step').innerHTML + document.getElementById('bside').innerHTML + document.getElementById('nav').innerHTML);
const on = (g, k) => t.getAttribute('#gr' + (g - 1) + (k - 1), 'aria-pressed'); let pressed = 0; const dead = [];
for (const start of ['all', 'w2', 'w3', 'own']) {
  await t.click('#w-' + start); if (start === 'own') await t.click('#more');
  for (const id of await t.$$eval('#step button, #bside button', (a) => a.map((x) => x.id))) {
    const b1 = t.locator('[id="' + id + '"]'); if (!id) dead.push(start + ' 이름 없는 단추'); if (!id || !await b1.count() || await b1.isDisabled() || (/^(w-|s\d|rm)/.test(id) && await b1.getAttribute('aria-pressed') === 'true')) continue;
    const was = await look(); await b1.click({ timeout: 3000 }).catch(() => dead.push(start + ' ' + id + ' 못 누름')); pressed++; if (await look() === was) dead.push(start + ' ' + id);
    if (/^o-/.test(id)) for (const x of ['tfrom-5', 'tfrom-1', 'tfrom1', 'tfrom5', 'tto-5', 'tto-1', 'tto1', 'tto5']) { const w = await look(); await t.click('#' + x); pressed++; if (await look() === w) dead.push(start + ' ' + id + ' ' + x); }
    if (await t.locator('#w-' + start).getAttribute('aria-pressed') !== 'true') await t.click('#w-' + start);
  }
}
check(pressed > 200 && !dead.length, '단추 ' + pressed + '번을 눌러 모두 바뀐다 ' + dead.join(' / '));
await t.reload(); await t.click('#nav button:nth-child(2)'); await t.click('#w-w3'); await t.click('#w-own'); await t.click('#gr00'); check(await on(1, 1) === 'false' && await on(1, 2) === 'true', '켜진 칸을 누르면 꺼지고 다른 종이 켜진다'); await shot(t, '4_직접나누기');
await t.click('#gr01'); check(await on(1, 1) === 'true' && await on(1, 2) === 'false', '다시 누르면 돌아온다'); await t.click('#gr31'); await t.click('#gr31'); await t.click('#gr30'); check(await on(4, 1) === 'true' && await on(4, 2) === 'false', '아무 칸이나 눌러도 켜졌다 꺼졌다 한다');
await t.click('#more'); await t.click('#gr52'); await t.click('#nav button:nth-child(6)'); await t.click('#save'); await t.waitForSelector('#url'); await t.reload(); await t.click('#nav button:nth-child(2)'); check(await on(6, 3) === 'true' && await on(1, 1) === 'true' && await on(5, 2) === 'true', '저장하고 다시 열어도 나눈 학년이 그대로다');
await t.click('#w-w2'); await t.click('#nav button:nth-child(6)'); await t.click('#save'); await t.goto(url(home) + '/'); await board(T);

// ③ 다른 기기: 선생님이 복사한 주소를 열면 설정 없이 똑같이
const O = await device(); await O.p.goto(second); check(same(await board(O)), '다른 기기에서 주소만 열면 똑같이 맞춰진다');
// ④ 통합 관리에서 건물을 바꾼 새 주소: 건물만 바뀌고 선생님이 정한 종·교실은 그대로
await t.goto(local(link).replace('t=t3', 't=s2').replace(/v=\w+/, 'v=zzzzz')); await t.waitForFunction(() => !/zzzzz/.test(location.hash)); const re = await board(T); check(same({ ...re, bell: re.bell === '08:35' ? '08:40' : '' }) && await t.evaluate(() => JSON.parse(localStorage.getItem('jm.setup.sd107000001')).tpl) === 's2', '새 주소를 보내면 건물만 바뀐다');
}
if (PART !== 'class') {
// ⑤ 특수학교: 같은 방법, 다른 집. 바탕은 시범 특수학교
await p.goto(url(lab) + '/?mock#/add'); await p.reload(); if (await p.isVisible('#pin')) { await p.fill('#pin', '246810'); await p.click('#lockGo'); await p.waitForSelector('.lanes'); await p.goto(url(lab) + '/?mock#/add'); }
await p.waitForSelector('#wQ, [data-act=wBack]'); if (await p.locator('[data-act=wBack]').count()) await p.click('[data-act=wBack]');
await p.fill('#wQ', '정애학교'); await p.click('#wForm button'); await p.click('.pickrow'); await p.waitForSelector('#lText'); await shot(p, '8_특수학교더하기');
const sText = await p.inputValue('#lText'), sLink = sText.split('\n').pop();
check(sLink.startsWith(HOUSE2 + '#s=B107010520&m=school') && /t=p3/.test(sLink) && !/특수학급|교실 이름/.test(sText), '특수학교는 특수학교 집 주소가 나오고 그 학교 그림이 골라진다');
await p.goto(url(lab) + '/?mock#/'); await p.waitForSelector('.lane.school .card.link'); check((await p.innerText('.lane.school .card.link')).includes('서울정애학교') && await p.locator('.lane.class .card.link').count() === 1, '특수학교 칸에 카드가 생긴다'); await shot(p, '9_학교목록');
const U = await device(), u = U.p; await u.goto(local(sLink)); await u.waitForURL(/setup/);
check((await u.innerText('h2')).includes('서울정애학교, 맞나요?') && (await u.innerText('#nav')).replace(/\s+/g, ' ') === '1. 학교 2. 종 시간 3. 건물 4. 마크 5. 저장', '처음 설정은 다섯 단계이고 교실 이름은 묻지 않는다'); await shot(u, '10_특수학교_학교확인');
await u.click('#next'); await shot(u, '11_특수학교_종시간'); const look2 = () => u.evaluate(() => document.getElementById('step').innerHTML + document.getElementById('bside').innerHTML), dead2 = []; let n2 = 0;
for (const tab of ['s0', 's1']) {
  await u.click('#' + tab);
  for (const id of await u.$$eval('#step button, #bside button', (a) => a.map((x) => x.id))) {
    const q1 = u.locator('[id="' + id + '"]'); if (!id) dead2.push('이름 없는 단추'); if (!id || /^s\d/.test(id) || !await q1.count() || await q1.isDisabled()) continue;
    const was = await look2(); await q1.click({ timeout: 3000 }).catch(() => dead2.push(id + ' 못 누름')); n2++; if (await look2() === was) dead2.push(tab + ' ' + id);
    if (/^o-/.test(id)) for (const x of ['tfrom-5', 'tfrom-1', 'tfrom1', 'tfrom5', 'tto-5', 'tto-1', 'tto1', 'tto5']) { const w = await look2(); await u.click('#' + x); n2++; if (await look2() === w) dead2.push(tab + ' ' + id + ' ' + x); }
  }
}
check(n2 > 100 && !dead2.length, '종 시간 단추 ' + n2 + '번을 눌러 모두 바뀐다 ' + dead2.join(' / '));
await u.reload(); await u.click('#next'); await u.click('#s1'); await u.click('#q-nu'); check((await u.innerText('#tt')).includes('7교시'), '중학·고등은 7교시로');
await u.click('#next'); check(await u.getAttribute('[data-k=p3]', 'aria-pressed') === 'true' && await u.locator('[data-k=p1], [data-k=p2]').count() === 0, '정애학교 그림이 골라져 있고 다른 학교 그림은 없다'); await shot(u, '12_특수학교_건물');
await u.click('#next'); await u.click('#next'); check(!/교실/.test(await u.innerText('#step dl')), '저장 화면에 교실 칸이 없다'); await u.click('#save'); await u.waitForSelector('#url'); await shot(u, '13_특수학교_저장'); const second2 = await u.inputValue('#url');
const sps = async (d) => { await d.p.waitForFunction(() => { const f = document.querySelector('iframe'); return f && f.style.visibility === ''; }, null, { timeout: 60000 }); await d.p.waitForTimeout(6000); return d.p.frames().find((x) => x.url().includes('/now-school/weather/')).evaluate(() => ({ id: JMSchool.id, name: JMSchool.profile.name, short: JMSchool.profile.short, tpl: JMSchool.profile.scene.tpl, courses: JMSchool.profile.courses.length, last: WEATHER_CONFIG.bell.tables.high.at(-1).label, set: !!window.JMFlag && !!JMFlag.rooms && !!(JMFlag.rooms() || []).length, tag: !!document.getElementById('pilotTag'), lat: Math.round(WEATHER_CONFIG.kma.lat * 10) / 10 })); };
const wantS = JSON.stringify({ id: 'sb107010520', name: '서울정애학교', short: '정애학교', tpl: 'p3', courses: 4, last: '7교시', set: false, tag: false, lat: 37.5 });
await u.click('text=상황판 보기'); const s1 = JSON.stringify(await sps(U)); check(s1 === wantS, '특수학교 상황판이 정애학교로 열린다 ' + s1); await shot(u, '14_특수학교_상황판');
const sign = await U.p.frames().find((x) => x.url().includes('/now-school/weather/')).evaluate(async () => { const cp = document.querySelector('#classPlate'), r = cp.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), ok = (u) => fetch(u).then((x) => x.ok); return [!!e && cp.contains(e), /sign\.svg/.test(getComputedStyle(cp.querySelector('.np')).backgroundImage), JMSchool.get('scene.emblem.tinted', ''), await ok('schools/tpl/p3/engine/sign.svg'), await ok(JMSchool.get('scene.emblem.tinted', ''))]; });
check(sign[0] && sign[1] && /mark_day/.test(sign[2]) && sign[3] && sign[4], '정애학교 학급명패와 마크가 나온다 ' + JSON.stringify(sign));
const n3 = U.asked.filter((x) => x.hostname === 'open.neis.go.kr'); check(n3.length && n3.every((x) => x.searchParams.get('SD_SCHUL_CODE') === '7010520') && U.told.length === 1 && U.told[0].school === 'sb107010520' && /[ &]m=school|&m=school/.test(U.told[0].message) && !U.errs.length, '나이스에는 정애학교만 묻고, 저장 소식은 한 번 보내고, 오류 없음 ' + U.errs);
const V = await device(); await V.p.goto(second2); check(JSON.stringify(await sps(V)) === wantS, '다른 기기에서 주소만 열면 똑같다');
}
await b.close(); [store, lab, home, home2].forEach((s) => { s.close(); s.closeAllConnections(); }); fs.rmSync(TMP, { recursive: true, force: true });
console.log(bad ? bad + '개 실패' : '모두 통과'); process.exit(bad ? 1 : 0);
