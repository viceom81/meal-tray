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
import { HOUSES, MODELS, RINGS } from '../schools.mjs';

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
test('창고에는 관리자 앱·서버 코드·다른 학교 자료·학교 설정 카드가 없다', () => {
  assert.deepEqual(files.filter((f) => /^weather\/(admin|notices-backend|install|sw\.js)|baebong|^hub\/|^weather\/schools\/index\.json/.test(f)), []);
  for (const h of HOUSES) assert.ok(!rd('next/store.js').includes(h.id));
});
test('클라우드플레어 한도: 두 판을 같이 담아도 파일 2만 개·25MiB 아래', () => {
  const list = files.map((f) => fs.statSync(path.join(OUT, f))).filter((s) => s.isFile());
  assert.ok(list.length * 2 < 19000 && Math.max(...list.map((s) => s.size)) < 25 * 1024 * 1024);
});
test('학교 집: 자기 카드만 있고, 연습용은 서버 주소가 비어 있다', () => {
  const real = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/schools/index.json'), 'utf8')).schools.map((s) => s.id);
  for (const h of HOUSES) {
    assert.equal(run('house', h.id, path.join(TMP, h.id), '--store', 'https://s.pages.dev').status, 0);
    const s = rd(h.id + '/index.html');
    assert.ok(s.includes('"id":"' + h.id + '"') && s.includes('"https://s.pages.dev"') && !/\{\{|__CARD__|__STORE__|__PICS__/.test(s));
    for (const o of HOUSES) if (o !== h) assert.ok(!s.includes(o.id));
    assert.ok(!real.includes(h.id) && h.practice);
    assert.deepEqual([h.servers.msgApiUrl, h.servers.statsUrl, h.servers.visitorsUrl, h.servers.controlUrl, h.servers.galleryBackend], ['', '', '', '', '']);
    assert.ok(['now', 'next'].includes(RINGS[h.id]));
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
});
test('특수학교용과 특수학급용이 이름·주소·설정에서 구분된다', () => {
  assert.equal(new Set(HOUSES.map((h) => h.site)).size, HOUSES.length);
  for (const h of HOUSES) {
    const m = MODELS[h.model];
    assert.ok(m && h.site.startsWith('jigu-' + h.model + '-') && h.modelLabel === m.label && h.level === m.level && h.short.includes('특수' + m.mark), h.id);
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
test('학교 그림 틀: 어느 학교든 여섯 개 중 하나를 쓰고, 그림 파일이 모두 있다', () => {
  assert.equal(Object.keys(TEMPLATES).length, 6);
  for (const h of HOUSES) assert.ok(TEMPLATES[h.scene.tpl], h.id);
  for (const id of Object.keys(TEMPLATES)) {
    const j = JSON.parse(rd('next/weather/schools/tpl/' + id + '/scene.json'));
    const all = [j.todPlates.night, ...Object.values(j.plateMap).map((k) => j.todPlates.day.replace('{plate}', k))];
    for (const f of all) for (const n of ['plate', 'wide', 'tall']) assert.ok(files.includes('weather/' + f.replace('engine/plate_', 'engine/' + n + '_')), f + ' ' + n);
    const r = TEMPLATES[id].roofline; assert.ok(r[0][0] === 0 && r.at(-1)[0] === 1600 && r.every((p, i) => !i || p[0] > r[i - 1][0]), id);
  }
});
