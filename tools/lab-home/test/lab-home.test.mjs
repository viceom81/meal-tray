import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-'));
execFileSync('node', [path.join(HERE, '../build.mjs'), OUT]);
const read = (f) => fs.readFileSync(path.join(OUT, f), 'utf8');
test.after(() => fs.rmSync(OUT, { recursive: true, force: true }));

test('화면이 부르는 파일이 모두 새 집 안에 있어요', () => {
  const refs = [...read('index.html').matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1]).filter((u) => !/^https?:/.test(u));
  const shell = [...read('sw.js').match(/var SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((u) => u !== './');
  for (const u of [...refs, ...shell]) assert.ok(fs.existsSync(path.join(OUT, path.posix.join('/', u.split('?')[0]))), u);
});
test('에이랩 관리 창이 부르는 파일도 새 집 안에 있고, 상황판 파일 내용으로 판 번호가 붙어요', () => {
  const html = read('alab/index.html'), refs = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 8);
  for (const u of refs) assert.ok(fs.existsSync(path.join(OUT, path.posix.join('/alab', u.split('?')[0]))), u);
  assert.match(html, /gallery-admin\.js\?v=[0-9a-f]{12}"/);
  assert.ok(fs.existsSync(path.join(OUT, 'weather/js/gallery-manage.js')) && fs.existsSync(path.join(OUT, 'weather/css/gallery-manage.css'))); // 「고치기」를 누를 때 불러와요
});
test('설치 구역은 이 집뿐이고 정문 상황판을 가리키지 않아요', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.deepEqual([m.scope, m.id], ['./', './']);
  assert.match(m.start_url, /^\.\//);
  assert.match(read('index.html'), /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.ok(!fs.existsSync(path.join(OUT, 'weather/index.html')) && !fs.existsSync(path.join(OUT, 'weather/sw.js')));
});
test('다른 사이트 창에 안 뜨고 검색에 안 나와요', () => {
  assert.match(read('_headers'), /X-Frame-Options: DENY/);
  assert.match(read('_headers'), /noindex/);
});
test('여러 학교가 같이 쓰는 집이 갈래마다 하나씩이에요', () => {
  assert.deepEqual(JSON.parse(read('data/houses.json')).homes, { class: 'https://jigu-class-home.pages.dev/', school: 'https://jigu-school-home.pages.dev/' });
});
test('시범학교 두 곳이 갈래와 함께 들어가요', () => {
  assert.deepEqual(JSON.parse(read('data/houses.json')).houses.map((x) => [x.model, x.url]), [['school', 'https://jigu-school-pilot.pages.dev/'], ['class', 'https://jigu-class-pilot.pages.dev/']]);
});
