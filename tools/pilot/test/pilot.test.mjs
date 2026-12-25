// 시범판 시험: node tools/pilot/test/pilot.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PILOTS } from '../schools.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-'));
const run = (o) => spawnSync(process.execPath, [path.join(ROOT, 'tools/pilot/build.mjs'), o, '--label', '시험'], { encoding: 'utf8' });
const built = run(OUT);
process.on('exit', () => fs.rmSync(OUT, { recursive: true, force: true }));
const files = fs.readdirSync(OUT, { recursive: true }).map((f) => String(f).split(path.sep).join('/'));

test('만들어지고, 빈 폴더가 아니면 멈춘다', () => {
  assert.equal(built.status, 0, built.stderr);
  assert.notEqual(run(OUT).status, 0);
  assert.notEqual(run(ROOT).status, 0);
});
test('모든 화면에서 문지기가 첫 스크립트이고 배봉초 설정은 없다', () => {
  const pages = files.filter((f) => f.endsWith('.html') && f !== 'start.html');
  assert.ok(pages.length > 10);
  for (const f of pages) {
    const s = fs.readFileSync(path.join(OUT, f), 'utf8'), first = /<script[^>]*>/.exec(s)[0];
    const src = /src="([^"]+)"/.exec(first);
    assert.ok(src && path.posix.join(path.posix.dirname(f), src[1]) === 'pilot.js', f);
    assert.ok(!/schools\/baebong\.js/.test(s), f);
  }
});
test('관리자 앱·서버 코드·서비스 워커·다른 학교 자료는 넣지 않는다', () => {
  const bad = files.filter((f) => /^weather\/(admin|notices-backend|sw\.js)|baebong|^hub\/|^weather\/schools\/index\.json/.test(f));
  assert.deepEqual(bad, []);
});
test('시범학교는 진짜 학교 목록에 없고, 서버 주소가 비어 있고, 저장 앞말이 서로 다르다', () => {
  const real = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/schools/index.json'), 'utf8')).schools.map((s) => s.id);
  for (const p of PILOTS) {
    assert.ok(!real.includes(p.id));
    assert.deepEqual([p.servers.msgApiUrl, p.servers.statsUrl, p.servers.visitorsUrl, p.servers.controlUrl, p.servers.galleryBackend], ['', '', '', '', '']);
    assert.equal(p.storagePrefix, 'jm.sch.' + p.id + ':');
    assert.ok(files.includes('weather/' + p.manifest));
  }
});
test('문지기: 이름표가 없거나 정문·배봉초여도 시범학교로, 나이스·교실 서버 요청은 밖으로 안 나간다', async () => {
  const src = fs.readFileSync(path.join(OUT, 'pilot.js'), 'utf8');
  const open = (search) => {
    const sent = []; let url = '';
    const W = { location: { search, pathname: '/x/weather/', hash: '', href: 'https://h.test/x/weather/' + search }, history: { state: null, replaceState: (a, b, u) => { url = u; } },
      sessionStorage: { getItem: () => null }, navigator: {}, document: { addEventListener() {} }, XMLHttpRequest: function () {}, fetch: async (u) => { sent.push(String(u)); return 'real'; } };
    W.parent = W; W.XMLHttpRequest.prototype.open = () => {};
    vm.runInNewContext(src, { window: W, URL, URLSearchParams, Response, IDBFactory: function () {}, Date, Promise, TypeError, Error });
    return { W, sent, url: () => url };
  };
  for (const s of ['', '?school=jeongmun', '?school=baebong', '?school=abc']) assert.match(open(s).url(), /school=pilotsps/, s);
  assert.equal(open('?school=pilotels').url(), '');
  const { W, sent } = open('?school=pilotsps');
  const j = await (await W.fetch('https://open.neis.go.kr/hub/mealServiceDietInfo?MLSV_FROM_YMD=20261221&MLSV_TO_YMD=20261227')).json();
  assert.equal(j.mealServiceDietInfo[1].row.length, 5);
  await assert.rejects(W.fetch('https://script.google.com/macros/s/x/exec'));
  assert.deepEqual(sent, []);
  assert.equal(await W.fetch('https://api.open-meteo.com/v1/forecast'), 'real');
});
