// school-guard 시험 — 가짜 학교 저장소를 임시 폴더에 만들어 섞임이 있으면 실패하고, 정상이면 통과하는지 확인해요.
// 실행: node --test tools/school-guard/test/guard.test.mjs   (또는 node tools/school-guard/test/guard.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runGuard, loadContext, writeApproval, formatTable } from '../guard.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const GUARD = path.join(HERE, '../guard.mjs');

const RULES = {
  version: 1,
  ownPaths: { common: ['weather/schools/{id}.json', 'weather/schools/{id}.js', 'weather/schools/{id}/**', 'tray/photos_{id}/**', 'tray/data/{id}/**', 'data/{id}/**'], extra: {} },
  scan: { textExtensions: ['js', 'json', 'html', 'md', 'webmanifest', 'txt'], maxFileBytes: 3000000, commonWords: [] },
  schools: { aaa: { characters: ['알파곰'], approval: 'required', protectItems: ['캐릭터'] }, bbb: { characters: [], approval: 'optional', protectItems: ['명판'] } },
  protect: { aaa: [{ glob: 'weather/schools/aaa.json', 이유: 't' }, { glob: 'weather/js/school.js', 이유: 't' }, { glob: 'weather/img/mascot/**', 이유: 't' }], bbb: [] },
  sharedServers: { msgApiUrl: { kind: 'needsSchoolField', field: 'msgboxSchool', evidence: [{ file: 'weather/js/msgbox.js', includes: 'schoolProbe' }] }, galleryBase: { kind: 'intentional', 이유: 't' } }
};

function prof(id, name, o = {}) {
  return Object.assign({
    id, v: 1, name, short: name.slice(0, 3), boardName: name + ' 상황판', appShort: name, atpt: 'B10', code: id === 'aaa' ? '7000001' : '7000002',
    address: id === 'aaa' ? '가나시 다라로 1' : '마바시 사아로 2', character: id === 'aaa' ? 'alpha' : 'neutral',
    servers: { msgApiUrl: 'https://script.google.com/macros/s/SHAREDID/exec', statsUrl: id === 'aaa' ? 'https://script.google.com/macros/s/STATA/exec' : '', galleryBase: 'https://example.invalid/gal/' },
    storagePrefix: id === 'aaa' ? '' : `jm.sch.${id}:`, manifest: id === 'aaa' ? 'manifest.webmanifest' : `schools/${id}/manifest.webmanifest`, msgboxSchool: id === 'aaa' ? '' : id
  }, o);
}
function put(root, rel, text) { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, typeof text === 'string' ? text : JSON.stringify(text, null, 2)); }
function writeProfile(root, p) {
  put(root, `weather/schools/${p.id}.json`, p);
  put(root, `weather/schools/${p.id}.js`, `(window.JM_SCHOOLS = window.JM_SCHOOLS || {})[${JSON.stringify(p.id)}] = ${JSON.stringify(p, null, 2)};\n`);
}
function makeRepo(mod) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-'));
  const A = prof('aaa', '가나다학교'), B = prof('bbb', '마바사초등학교');
  put(root, 'weather/schools/index.json', { v: 1, default: 'aaa', schools: [{ id: 'aaa', name: A.name }, { id: 'bbb', name: B.name }] });
  writeProfile(root, A); writeProfile(root, B);
  put(root, 'weather/manifest.webmanifest', { id: './', start_url: './' });
  put(root, 'weather/schools/bbb/manifest.webmanifest', { id: '../../?school=bbb', start_url: '../../?school=bbb' });
  put(root, 'weather/index.html', '<script src="schools/aaa.js"></script><script src="schools/bbb.js"></script>');
  put(root, 'tray/index.html', '<script src="../weather/schools/aaa.js"></script><script src="../weather/schools/bbb.js"></script>');
  put(root, 'weather/js/school.js', 'var ok = 1; // 학교 못 찾으면 안내');
  put(root, 'weather/js/msgbox.js', 'function schoolProbe(){}');
  put(root, 'weather/img/mascot/a.txt', 'x');
  put(root, 'tray/photos_bbb/list.json', { items: ['사과', '밥'] });
  put(root, 'tray/data/aaa/menu.json', { menus: ['국'] });
  if (mod) mod(root, { A, B });
  return root;
}
const run = (root, school = 'all') => runGuard(root, RULES, { school }).res;
const st = (res, id, iid) => res.schools[id].items.find((x) => x.id === iid);
const cleanup = (root) => fs.rmSync(root, { recursive: true, force: true });

test('정상: 가짜 두 학교는 실패가 없다', () => {
  const root = makeRepo();
  const res = run(root);
  for (const id of ['aaa', 'bbb']) for (const it of res.schools[id].items) assert.notEqual(it.status, '실패', `${id} ${it.id} ${it.detail}`);
  assert.equal(st(res, 'aaa', 'B1').status, '통과');
  assert.equal(st(res, 'aaa', 'C4').status, '주의'); // 공유 서버는 항상 사람 확인 필요
  assert.equal(st(res, 'aaa', 'D1').status, '주의'); // 승인 기록 없음(필수 학교)
  cleanup(root);
});

test('섞임: 한 학교 파일에 다른 학교 이름이 있으면 실패하고 값은 출력하지 않는다', () => {
  const root = makeRepo((r) => put(r, 'tray/photos_bbb/memo.md', '이건 가나다학교 자료예요'));
  const res = run(root);
  const it = st(res, 'bbb', 'B1');
  assert.equal(it.status, '실패');
  assert.match(it.detail, /tray\/photos_bbb\/memo\.md:1 에 aaa 학교의 이름/);
  assert.ok(!JSON.stringify(res).includes('가나다학교 자료'));
  assert.equal(st(res, 'aaa', 'B1').status, '통과');
  cleanup(root);
});

test('섞임: 다른 학교의 id·NEIS 코드·주소·캐릭터·서버 주소도 잡는다', () => {
  const root = makeRepo((r) => {
    put(r, 'tray/photos_bbb/a.json', { w: 'aaa' });
    put(r, 'tray/photos_bbb/b.txt', 'code 7000001 끝');
    put(r, 'tray/photos_bbb/c.txt', '가나시 다라로 1');
    put(r, 'tray/photos_bbb/d.txt', '알파곰이 인사해요');
    put(r, 'weather/schools/bbb/n.json', { u: 'https://script.google.com/macros/s/STATA/exec' });
  });
  const d = st(run(root), 'bbb', 'B1').detail;
  for (const k of ['id', 'NEIS코드', '주소', '캐릭터', '서버주소']) assert.ok(d.includes('학교의 ' + k), k + ' 못 잡음\n' + d);
  cleanup(root);
});

test('섞임: 반대로 정문(기본) 쪽 자료에 다른 학교 값이 들어가도 잡는다', () => {
  const root = makeRepo((r) => put(r, 'tray/data/aaa/menu.json', { x: '마바사초등학교' }));
  assert.equal(st(run(root), 'aaa', 'B1').status, '실패');
  cleanup(root);
});

test('중복: 저장 접두어가 같으면 실패', () => {
  const root = makeRepo((r) => writeProfile(r, prof('bbb', '마바사초등학교', { storagePrefix: 'jm.sch.ccc:' })));
  const root2 = makeRepo((r, { A }) => { writeProfile(r, prof('bbb', '마바사초등학교')); writeProfile(r, Object.assign({}, A, { storagePrefix: 'jm.sch.bbb:' })); });
  assert.equal(st(run(root), 'bbb', 'A3').status, '실패'); // 규칙(jm.sch.<id>:)과 다름
  assert.equal(st(run(root2), 'bbb', 'C2').status, '실패');
  assert.equal(st(run(root2), 'aaa', 'C2').status, '실패');
  cleanup(root); cleanup(root2);
});

test('필수 항목: JSON·JS 불일치, 서버 항목 없음', () => {
  const root = makeRepo((r) => { const p = prof('bbb', '마바사초등학교'); put(r, 'weather/schools/bbb.json', Object.assign({}, p, { short: '바뀜' })); });
  assert.equal(st(run(root), 'bbb', 'A2').status, '실패');
  const root2 = makeRepo((r) => { const p = prof('bbb', '마바사초등학교'); delete p.servers; writeProfile(r, p); });
  assert.equal(st(run(root2), 'bbb', 'A3').status, '실패');
  cleanup(root); cleanup(root2);
});

test('비밀 값: PIN 칸에 값이 있으면 실패하고 값은 출력하지 않는다', () => {
  const root = makeRepo((r) => writeProfile(r, prof('bbb', '마바사초등학교', { ['admin' + 'Pin']: 'FAKE-' + '9876' })));
  const res = run(root);
  assert.equal(st(res, 'bbb', 'A4').status, '실패');
  assert.ok(!JSON.stringify(res).includes('FAKE-9876'));
  cleanup(root);
});

test('공유 서버: 학교 구분 값이 없으면 실패, 허용 목록에 없는 공유도 실패', () => {
  const root = makeRepo((r) => writeProfile(r, prof('bbb', '마바사초등학교', { msgboxSchool: '' })));
  assert.equal(st(run(root), 'bbb', 'C4').status, '실패');
  const root2 = makeRepo((r) => { const p = prof('bbb', '마바사초등학교'); p.servers.statsUrl = 'https://script.google.com/macros/s/STATA/exec'; writeProfile(r, p); });
  assert.equal(st(run(root2), 'bbb', 'C4').status, '실패');
  const root3 = makeRepo((r) => fs.rmSync(path.join(r, 'weather/js/msgbox.js')));
  assert.equal(st(run(root3), 'bbb', 'C4').status, '실패'); // 구분 확인 코드 없음
  cleanup(root); cleanup(root2); cleanup(root3);
});

test('승인 해시: 만들기 전 주의, 만든 뒤 통과, 바뀌면 실패, 덮어쓰기는 --force 필요', () => {
  const root = makeRepo();
  assert.equal(st(run(root), 'aaa', 'D1').status, '주의');
  const ctx = loadContext(root, RULES);
  writeApproval(ctx, 'aaa', false);
  assert.equal(st(run(root), 'aaa', 'D1').status, '통과');
  assert.throws(() => writeApproval(loadContext(root, RULES), 'aaa', false), /--force/);
  put(root, 'weather/js/school.js', 'var changed = 1;');
  const it = st(run(root), 'aaa', 'D1');
  assert.equal(it.status, '실패'); assert.match(it.detail, /weather\/js\/school\.js: 바뀌었어요/);
  fs.rmSync(path.join(root, 'weather/img/mascot/a.txt'));
  assert.match(st(run(root), 'aaa', 'D1').detail, /mascot\/a\.txt: 없어졌어요/);
  put(root, 'weather/img/mascot/new.txt', 'n');
  assert.match(st(run(root), 'aaa', 'D1').detail, /새 파일/);
  cleanup(root);
});

test('줄바꿈(CRLF)만 다른 것은 바뀐 것으로 보지 않는다', () => {
  const root = makeRepo((r) => put(r, 'weather/js/school.js', 'a\nb\n'));
  writeApproval(loadContext(root, RULES), 'aaa', false);
  put(root, 'weather/js/school.js', 'a\r\nb\r\n');
  assert.equal(st(run(root), 'aaa', 'D1').status, '통과');
  cleanup(root);
});

test('체크리스트: 새 학교의 HTML 줄·manifest·서버 구분이 없으면 실패', () => {
  const root = makeRepo((r) => put(r, 'tray/index.html', '<script src="../weather/schools/aaa.js"></script>'));
  const it = st(run(root), 'bbb', 'E1'); assert.equal(it.status, '실패'); assert.match(it.detail, /tray\/index\.html/);
  const root2 = makeRepo((r) => put(r, 'weather/schools/bbb/manifest.webmanifest', { id: './', start_url: './' }));
  assert.equal(st(run(root2), 'bbb', 'E2').status, '실패');
  const root3 = makeRepo((r) => fs.rmSync(path.join(r, 'weather/schools/bbb/manifest.webmanifest')));
  assert.equal(st(run(root3), 'bbb', 'E2').status, '실패');
  cleanup(root); cleanup(root2); cleanup(root3);
});

test('목록에 없는 새 학교는 주의(열리지 않음)', () => {
  const root = makeRepo((r) => writeProfile(r, prof('ccc', '새학교', { storagePrefix: 'jm.sch.ccc:', msgboxSchool: 'ccc', manifest: 'schools/ccc/manifest.webmanifest' })));
  const res = run(root);
  assert.equal(st(res, 'ccc', 'A1').status, '주의');
  cleanup(root);
});

test('명령줄: 실패가 있으면 종료 코드 1, 정상이면 0, JSON 출력', () => {
  const root = makeRepo();
  put(root, 'tools/school-guard/rules.json', RULES);
  let r = spawnSync('node', [GUARD, '--root', root, '--school', 'all', '--json', path.join(root, 'out.json')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const j = JSON.parse(fs.readFileSync(path.join(root, 'out.json'), 'utf8'));
  assert.equal(j.schools.bbb.status, '주의');
  put(root, 'tray/photos_bbb/memo.md', '가나다학교');
  r = spawnSync('node', [GUARD, '--root', root], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /\| bbb \| 실패 \|/);
  r = spawnSync('node', [GUARD, '--root', root, '--fail-on', '없음'], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  cleanup(root);
});

test('현재 저장소에서 끝까지 돌고 정문·배봉초 결과를 낸다(값 출력 없음)', () => {
  const rules = JSON.parse(fs.readFileSync(path.join(REPO, 'tools/school-guard/rules.json'), 'utf8'));
  const res = runGuard(REPO, rules, { school: 'all' }).res;
  assert.ok(res.schools.jeongmun && res.schools.baebong);
  const out = formatTable(res) + JSON.stringify(res);
  const jm = JSON.parse(fs.readFileSync(path.join(REPO, 'weather/schools/jeongmun.json'), 'utf8'));
  assert.ok(!out.includes(jm.servers.msgApiUrl) && !out.includes(jm.code) && !out.includes(jm.address));
});
