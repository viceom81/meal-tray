// 공동 창고 시험: node --test tools/store/test/store.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TEMPLATES } from '../scenes/draw.mjs';
import '../setup-core.js';
import { HOUSES, MODELS, MODEL_PARTS, RINGS } from '../schools.mjs';
import { look } from '../check-live.mjs';
import { sceneCard, spots } from '../scenes/scene.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'store-')), OUT = path.join(TMP, 'next');
const run = (...a) => spawnSync(process.execPath, [path.join(ROOT, 'tools/store/build.mjs'), ...a], { encoding: 'utf8' });
const built = run('program', OUT, '--label', '시험');
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
const files = fs.readdirSync(OUT, { recursive: true }).map((f) => String(f).split(path.sep).join('/'));
const rd = (f) => fs.readFileSync(path.join(TMP, f), 'utf8');

test('만들어지고, 빈 폴더가 아니거나 저장소면 멈춘다', () => {
  assert.equal(built.status, 0, built.stderr);
  assert.notEqual(run('program', OUT).status, 0);
  assert.notEqual(run('program', ROOT).status, 0);
});
test('모든 화면에서 문지기가 첫 스크립트이고 배봉초 설정은 없다', () => {
  const pages = files.filter((f) => f.endsWith('.html'));
  assert.ok(pages.length > 10);
  for (const f of pages) {
    const s = rd('next/' + f), src = /src="([^"]+)"/.exec(/<script[^>]*>/.exec(s)[0]);
    assert.ok(src && path.posix.join(path.posix.dirname(f), src[1]) === 'store.js', f);
    assert.ok(!/schools\/baebong\.js/.test(s), f);
  }
});
test('문지기를 못 받으면 한 번 더 받고, 그래도 없으면 나머지를 돌리지 않는다', () => {
  for (const f of files.filter((f) => f.endsWith('.html'))) {
    const [one, two] = [...rd('next/' + f).matchAll(/<script data-again>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    const go = (code, JM_HOUSE) => { let wrote = '', wait = 0; vm.runInNewContext(code, { window: { JM_HOUSE }, document: { write: (s) => { wrote = s; } }, setTimeout: (fn, ms) => { wait = ms; } }); return [wrote, wait]; };
    assert.deepEqual([go(one, {}), go(two, {})], [['', 0], ['', 0]], f);
    assert.equal(path.posix.join(path.posix.dirname(f), /^<script src="([^"]+)"><\/script>$/.exec(go(one)[0])[1]), 'store.js?again', f);
    assert.ok(/<plaintext/.test(go(two)[0]) && go(two)[1] === 8000, f);
  }
});
test('학사일정: 한 번 끊기면 그것만 다시 묻는다', () => { assert.match(rd('next/weather/js/news.js'), /return ask\(\)\.catch\(/); });
test('창고에는 관리자 앱·서버 코드·다른 학교 자료·학교 설정 카드가 없다', () => {
  assert.deepEqual(files.filter((f) => /^weather\/(admin|notices-backend|install|sw\.js)|baebong|^hub\/|^weather\/schools\/index\.json/.test(f)), []);
  for (const h of HOUSES) assert.ok(!rd('next/store.js').includes(h.id));
});
test('클라우드플레어 한도: 세 판을 같이 담아도 파일 2만 개·25MiB 아래', () => {
  const list = files.map((f) => fs.statSync(path.join(OUT, f))).filter((s) => s.isFile());
  assert.ok(list.length * 3 < 19000 && Math.max(...list.map((s) => s.size)) < 25 * 1024 * 1024);
});
test('학교 집: 자기 카드만 있고, 서버는 메시지함만(연습용 학교는 서버 없이 이 브라우저 안에서)', () => {
  const real = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/schools/index.json'), 'utf8')).schools.map((s) => s.id);
  for (const h of HOUSES) {
    assert.equal(run('house', h.id, path.join(TMP, h.id), '--store', 'https://s.pages.dev').status, 0);
    const s = rd(h.id + '/index.html');
    assert.ok(s.includes('"id":"' + (h.as || h.id) + '"') && s.includes('"https://s.pages.dev"') && !/\{\{|__CARD__|__STORE__|__PICS__/.test(s));
    for (const o of HOUSES) if (o !== h && o.id !== h.as) assert.ok(!s.includes('"' + o.id + '"') || h.id === o.from, h.id + ' ← ' + o.id);
    assert.ok(!real.includes(h.id) && h.practice !== !!h.open); // 연습용이거나, 여러 학교가 같이 쓰는 집이거나
    assert.deepEqual([h.servers.statsUrl, h.servers.visitorsUrl, h.servers.controlUrl, h.servers.galleryBackend], ['', '', '', '']);
    assert.deepEqual([h.features.msgbox, h.features.gallery, h.msgboxQuiet, h.scene.layout.hideGalleryDoor], [true, true, true, undefined]);
    assert.equal(/"msgApiUrl":"([^"]*)"/.exec(s)[1].replace(/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/, 'server'), h.open ? 'server' : 'mock');
    assert.equal(RINGS[h.id], h.practice ? 'next' : { class: 'now', school: 'now-school' }[h.model]);
  }
  assert.notEqual(run('house', 'nope', path.join(TMP, 'nope'), '--store', 'https://s.pages.dev').status, 0);
});
test('창고 첫머리: 커밋 번호가 아니면 멈춘다', () => {
  assert.notEqual(run('front', TMP, '--now', 'main', '--next', 'main').status, 0);
  assert.equal(run('front', TMP, '--now', 'a'.repeat(40), '--next', 'b'.repeat(40)).status, 0);
  assert.equal(JSON.parse(rd('version.json')).prev, 'a'.repeat(40));
});
test('문지기: 카드가 없으면 안내만, 카드가 있으면 그 학교로. 연습용은 밖으로 안 묻는다', async () => {
  const src = rd('next/store.js');
  const open = (name, search) => {
    const sent = []; let url = '', wrote = '';
    const W = { name, location: { search, pathname: '/x/', hash: '', href: 'https://h.test/x/' + search }, history: { state: null, replaceState: (a, b, u) => { url = u; } }, localStorage: {}, sessionStorage: {},
      navigator: {}, document: { addEventListener() {}, write: (s) => { wrote = s; } }, XMLHttpRequest: function () {}, fetch: async (u) => { sent.push(String(u)); return 'real'; } };
    W.parent = W; W.XMLHttpRequest.prototype.open = () => {};
    vm.runInNewContext(src, { window: W, URL, URLSearchParams, Response, Date, Promise, TypeError, Error });
    return { W, sent, url, wrote };
  };
  const card = (o) => 'jmhouse:' + JSON.stringify({ ...HOUSES[0], ...o });
  for (const n of ['', 'jmhouse:{', card({ id: 'jeongmun' }), card({ id: '../x' })]) { const r = open(n, '?school=jeongmun'); assert.match(r.wrote, /어느 학교인지/); assert.ok(!r.W.JM_HOUSE); }
  const r = open(card({ storagePrefix: '' }), '?school=jeongmun');
  assert.match(r.url, /school=pilotschool/); assert.equal(r.W.JM_SCHOOLS.pilotschool.storagePrefix, 'jm.sch.pilotschool:');
  const neis = 'https://open.neis.go.kr/hub/mealServiceDietInfo?MLSV_FROM_YMD=20261221&MLSV_TO_YMD=20261227';
  assert.equal((await (await r.W.fetch(neis)).json()).mealServiceDietInfo[1].row.length, 5);
  await assert.rejects(r.W.fetch('https://script.google.com/macros/s/x/exec'));
  assert.deepEqual(r.sent, []);
  assert.equal(await open(card({ practice: false }), '').W.fetch(neis), 'real');
  const p = open(card({ realNeis: true, code: '7000001' }), '');
  assert.equal(p.W.JM_SCHOOLS.pilotschool.storagePrefix, 'jm.sch.pilotschool:7000001:'); assert.equal(await p.W.fetch(neis), 'real');
  await assert.rejects(p.W.fetch('https://script.google.com/macros/s/x/exec'));
});
test('특수학교용과 특수학급용이 이름·주소·설정에서 구분된다', () => {
  assert.equal(new Set(HOUSES.map((h) => h.site)).size, HOUSES.length);
  for (const h of HOUSES) {
    const m = MODELS[h.model];
    assert.ok(m && h.site.startsWith('jigu-' + h.model + '-') && h.modelLabel === m.label && h.level === m.level && (h.open || h.short.includes('특수' + m.mark)), h.id);
    assert.equal(!!h.specialClass, h.model === 'class');
  }
  assert.deepEqual([...new Set(HOUSES.map((h) => h.model))].sort(), Object.keys(MODELS).sort());
});
test('정문만의 말과 그림이 다른 학교 화면으로 가지 않는다', () => {
  assert.ok(!files.some((f) => /jeongmuni/.test(f)));
  assert.ok(!/정이·무니를 누르고/.test(rd('next/weather/js/tray-link.js')));
  assert.ok(!/item\('(정이|무니|서울정문학교)'/.test(rd('next/weather/js/hangul-domains.js')));
  assert.ok(!/<img src="\$\{MASCOT\}/.test(rd('next/timetable/js/sheets.js')));
  assert.match(rd('next/weather/js/app.js'), /제작: [^<]*서울정문\\u2060학교/); // 만든 곳은 바뀌지 않아요
  for (const f of ['weather/js/app.js', 'weather/js/hangul-domains.js', 'weather/js/tray-link.js', 'weather/js/dayopen.js', 'timetable/js/sheets.js']) assert.equal(spawnSync(process.execPath, ['--check', path.join(TMP, 'next', f)]).status, 0, f);
});
test('학교 그림 틀: 어느 학교든 목록에 있는 틀 하나를 쓰고, 그림 파일이 모두 있다', () => {
  for (const h of HOUSES) assert.ok(TEMPLATES[h.scene.tpl], h.id);
  for (const id of Object.keys(TEMPLATES)) {
    const j = JSON.parse(rd('next/weather/schools/tpl/' + id + '/scene.json'));
    const all = [j.todPlates.night, ...Object.values(j.plateMap).map((k) => j.todPlates.day.replace('{plate}', k))];
    for (const f of all) for (const n of ['plate', 'wide', 'tall']) assert.ok(files.includes('weather/' + f.replace('engine/plate_', 'engine/' + n + '_')), f + ' ' + n);
    const r = TEMPLATES[id].roofline; assert.ok(r[0][0] === 0 && r.at(-1)[0] === 1600 && r.every((p, i) => !i || p[0] > r[i - 1][0]), id);
  }
});
const J = globalThis.JMSetup, KIT = { models: MODEL_PARTS, pics: Object.fromEntries(Object.keys(TEMPLATES).map((k) => [k, sceneCard(k)])) };
const REG = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/store/regions.json'), 'utf8'));
test('학교 설정: 종 시간 처음 값은 학교 카드의 시정표와 같고, 틀린 값은 알려 준다', () => {
  for (const h of HOUSES) { // 학교 카드의 시정표를 읽었다가 다시 쓰면 그대로예요(교시 수는 카드의 표만큼)
    const a = J.fromCard(h); assert.equal(J.bellsProblem(a), ''); assert.deepEqual(a.map((b) => b.id), ['low', 'high']);
    for (const b of a) { assert.deepEqual(b.last, h.bell.dayLast[b.id]); assert.deepEqual(J.bellRows(b), h.bell.tables[b.id]); }
  }
  assert.deepEqual(J.bellDefault('class').map((b) => J.gradeName(b.grades)), ['전 학년']); assert.deepEqual(J.bellDefault('school').map((b) => b.id), ['low', 'high']);
  const b = J.bellDefault('class')[0]; assert.equal(J.bellProblem(b), '');
  for (const bad of [{ start: 0 }, { arrive: 560 }, { len: [40] }, { len: null }, { gap: [10, 10, -5, 10, 10] }, { lunch: 1.5 }, { after: 7 }, { last: { 1: 5 } }, { start: 1200 }, { id: '__proto__' }]) assert.notEqual(J.bellProblem({ ...b, ...bad }), '', JSON.stringify(bad));
});
test('학교 설정: 카드에 겹쳐 쓰고, 저장 칸·서버·id 와 원본 카드는 바꾸지 못한다', () => {
  const card = HOUSES[0], before = JSON.stringify(card), png = 'data:image/png;base64,AAAA';
  const c = J.apply(card, { v: 1, id: 'jeongmun', storagePrefix: 'x', servers: { msgApiUrl: 'https://x' }, model: 'class', tpl: 't5', mark: { day: png, night: png }, name: '지구별<초>', neis: { atpt: 'J10', code: '7000001', name: '지구별초등학교' }, place: { sido: '경기', gu: '수원시 장안구', lat: 37.314, lon: 127.003 }, bell: J.bellDefault('class') }, KIT);
  assert.equal(JSON.stringify(card), before);
  assert.deepEqual([c.id, c.storagePrefix, c.servers, c.site], [card.id, card.storagePrefix, card.servers, card.site]);
  assert.deepEqual([c.model, c.level, c.scene.tpl, c.code, c.lat, c.airStation, c.realNeis, c.practice], ['class', 'els', 't5', '7000001', 37.314, '장안구', true, true]);
  assert.ok(!/[<>]/.test(c.name) && c.scene.emblem.rect.x === TEMPLATES.t5.emblem[0] - 48);
  for (const junk of [null, 1, {}, { v: 2, tpl: 't1' }]) assert.deepEqual(J.apply(card, junk, KIT), card);
  const d = J.apply(card, { v: 1, model: '__proto__', tpl: 'constructor', mark: { day: 'https://x/a.png', night: png }, neis: { atpt: 'x', code: '1', name: 'a' }, place: { gu: 'a', lat: 0, lon: 0 }, bell: { low: {} } }, KIT);
  assert.deepEqual(d, card);
});
test('학교 설정: 주소에서 시·군·구를 찾고, 하나로 못 정하면 비워 둔다', () => {
  const at = (a) => { const p = J.placeOf(a, REG); return p && p.sido + ' ' + p.gu; };
  assert.deepEqual(['서울특별시 동대문구 시험로 1', '경기도 수원시 장안구 시험로', '강원특별자치도 고성군 길', '경상남도 고성군 길', '전북특별자치도 전주시 덕진구 길', '세종특별자치시 시험로 1', '대구광역시 군위군 길'].map(at), ['서울 동대문구', '경기 수원시 장안구', '강원 고성군', '경남 고성군', '전북 전주시 덕진구', '세종 세종시', '대구 군위군']);
  assert.equal(at('모름특별시 중구 길'), null); assert.equal(at(''), null);
  for (const [k, v] of Object.entries(REG)) for (const r of v) assert.ok(r[1] > 33 && r[1] < 38.7 && r[2] > 124 && r[2] < 131.5, k + r);
  assert.ok(J.fits('school', '특수학교') && !J.fits('school', '초등학교') && J.fits('class', '초등학교') && !J.fits('class', '중학교'));
  assert.deepEqual(J.schools({ RESULT: { CODE: 'INFO-200' } }), []); assert.equal(J.schools({}), null);
});
test('학교 설정 창: 연습용 학교 집에만 있고, 고른 학교가 있을 때만 나이스에 묻는다', () => {
  for (const h of HOUSES) {
    const s = rd(h.id + '/setup/index.html'); assert.ok(!/\{\{|__[A-Z]+__/.test(s) && s.includes('setup-core.js'));
    assert.ok(fs.existsSync(path.join(TMP, h.id, 'setup-core.js')));
    for (const o of HOUSES) if (o !== h && o.id !== h.as) assert.ok(!s.includes('"' + o.id + '"') || h.id === o.from, h.id + ' ← ' + o.id);
  }
  assert.match(rd('next/store.js'), /open\.neis\.go\.kr' && !card\.realNeis/);
  assert.match(rd('next/weather/js/app.js'), /if \(SC\.emblem\) A\.emblem = SC\.emblem/);
});
test('첫 화면 묶음: 빠진 파일 없이 적힌 순서대로, 이름은 내용으로, 판 번호에 커밋', () => {
  const src = fs.readFileSync(path.join(ROOT, 'weather/index.html'), 'utf8'), out = rd('next/weather/index.html');
  const names = (s, re) => [...s.matchAll(re)].map((m) => m[1]);
  const want = names(src, /<script src="([^"?]+)\?[^"]*"/g).filter((f) => !/schools\/baebong|sw-register/.test(f));
  const packs = names(out, /<script src="(js\/pack-[^"?]+)/g);
  assert.equal(packs.length, 3);
  const got = packs.flatMap((f) => { const s = rd('next/weather/' + f); return JSON.parse(s.slice(s.lastIndexOf('})([') + 3, s.lastIndexOf(')'))).map((x) => x[0].split('?')[0]).filter(Boolean); });
  assert.deepEqual(got, want);
  assert.equal(names(out, /<link rel="stylesheet" href="([^"]+)"/g).length, 1);
  assert.deepEqual(names(out, /<link rel="packed" href="([^"?]+)/g), names(src, /<link rel="stylesheet" href="([^"?]+)/g));
});
test('창고 첫머리에 404 화면이 있다', () => {
  assert.equal(run('front', TMP, '--now', 'a'.repeat(40), '--next', 'b'.repeat(40)).status, 0);
  assert.ok(rd('404.html') && !/immutable/.test(rd('_headers')));
});
test('올린 뒤 확인: 파일 하나라도 다른 것이 오면 알아챈다', async () => {
  const html = '<script src="../store.js"></script><script src="js/a.js?v=1"></script>', want = { now: 'a', next: 'b', nowSchool: 'c' };
  const web = (broken) => async (u) => { const p = new URL(u).pathname, js = { headers: { 'content-type': 'application/javascript' } };
    if (p === '/version.json') return Response.json(want);
    if (/no-such/.test(p)) return new Response('', { status: 404 });
    if (p.endsWith('/')) return new Response(html);
    return broken && p.endsWith('a.js') ? new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }) : new Response('1', js); };
  assert.deepEqual(await look('https://s.test', want, { get: web(false), tries: 1 }), []);
  assert.equal((await look('https://s.test', want, { get: web(true), tries: 1 })).length, 3);
});
test('그림 틀마다 「에이랩」 문과 우체통 자리가 있고, 전광판·신호등과 겹치지 않는다', () => {
  for (const id of Object.keys(TEMPLATES)) {
    const { alabDoor: d, suggestBox: b } = spots(id), bx = b.x * 1.2; // 무대 좌표
    assert.ok(d.y >= 745 && d.y + d.h <= 952 && d.w >= 80 && d.x > 105 && bx > d.x + d.w + 60, id + ' 문');
    assert.ok(b.y * 1.2 - 60 >= 745 && bx + 67 < 1390 && b.y + 74 <= 842, id + ' 우체통');
  }
});

test('앱 설치 정보: 학교마다 제 이름·주소로 열리고, 교실 이름은 넣지 않는다', async () => {
  for (const h of HOUSES) {
    const at = (f) => path.join(TMP, h.id, f), html = rd(h.id + '/index.html');
    assert.ok(!/rel="manifest"/.test(html) && fs.existsSync(at(`icons/${h.model}-192.png`)));
    if (!h.open) { const m = JSON.parse(fs.readFileSync(at('manifest.webmanifest'))); assert.ok(m.icons.every((i) => fs.existsSync(at(i.src))) && !fs.existsSync(at('_worker.js'))); continue; }
    assert.ok(!fs.existsSync(at('manifest.webmanifest')));
    assert.deepEqual(JSON.parse(fs.readFileSync(at('_routes.json'))).include, ['/app.webmanifest']);
    fs.copyFileSync(at('_worker.js'), at('_w.mjs')); const w = (await import(at('_w.mjs'))).default, env = { ASSETS: { fetch: () => new Response('file') } };
    const get = (q) => w.fetch(new Request('https://x.test/app.webmanifest?' + q), env);
    const q = 's=B107010520&m=school&f=' + encodeURIComponent('서울정애학교') + '&t=p3&d=1&v=abc&r=' + encodeURIComponent('비밀교실') + '&n=' + encodeURIComponent('정애학교') + '&i=p3';
    const m = await (await get(q)).json();
    assert.deepEqual([m.id, m.name, m.short_name, m.scope], ['/app/B107010520', '정애학교 상황판', '정애학교', '/']);
    assert.ok(m.start_url.startsWith('/?s=B107010520&m=school&') && !decodeURIComponent(m.start_url).includes('비밀교실') && m.icons.every((i) => /^\/icons\/p3-/.test(i.src) && fs.existsSync(at(i.src))));
    const back = J.fromLink(m.start_url.slice(1), REG, KIT); assert.deepEqual([back.neis.name, back.name, back.done], ['서울정애학교', '정애학교', true]);
    assert.ok((await (await get(q.replace('i=p3', 'i=../x'))).json()).icons[0].src === `/icons/${h.model}-192.png`);
    for (const bad of ['', q.replace('B107010520', 'x'), q.replace(/n=[^&]*/, 'n=%3Cb%3E')]) assert.equal((await get(bad)).status, 404);
    assert.equal(await (await w.fetch(new Request('https://x.test/'), env)).text(), 'file');
  }
  const win = rd('next/weather/js/app-install.js'); assert.ok(!/정문|jeongmun|img\/icon/.test(win.replace(/^\/\*[\s\S]*?\*\//, '')) && win.includes('jm-app-install'));
});
