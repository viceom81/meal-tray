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

// ───────── 서비스 카탈로그·학교별 스위치 ─────────
const CAT = (services) => ({ schema: 1, services });
const SV = (id, o = {}) => Object.assign({ id, name: id + ' 이름', scope: 'selected', version: '1.0', description: '쉬운 설명', status: 'active' }, o);
const tableOf = (cat) => Object.fromEntries((Array.isArray(cat.services) ? cat.services : []).filter((x) => x && x.id).map((x) => [x.id, Object.assign({ scope: x.scope, status: x.status }, x.owner ? { owner: x.owner } : {})]));
function svcRepo(cat, profiles = {}, table) {
  return makeRepo((r, { A, B }) => {
    put(r, 'services/catalog.json', cat);
    put(r, 'weather/js/school.js', `var SERVICES = ${JSON.stringify(table || tableOf(cat))}; if (typeof module === 'object') module.exports = { SERVICES: SERVICES }; // 학교 못 찾으면 안내`);
    for (const [id, services] of Object.entries(profiles)) writeProfile(r, Object.assign({}, id === 'aaa' ? A : B, { services }));
  });
}
const cst = (res, iid) => res.common.find((x) => x.id === iid);

test('서비스 카탈로그: 정상이면 통과하고 기본 꺼짐 선언도 통과, 카탈로그가 없으면 주의(실패 아님)', () => {
  const cat = CAT([SV('traffic-light', { scope: 'all', status: 'planned' }), SV('meal-photos'), SV('only-b', { scope: 'school-only', owner: 'bbb' })]);
  const root = svcRepo(cat, { aaa: {}, bbb: { 'traffic-light': { on: false, ver: '1.0' }, 'meal-photos': { on: true, ver: '1.0' }, 'only-b': { on: true, ver: '1.0' } } });
  const res = run(root);
  assert.equal(cst(res, 'S1').status, '통과'); assert.equal(cst(res, 'S5').status, '통과');
  for (const id of ['aaa', 'bbb']) for (const k of ['S2', 'S3', 'S4']) assert.equal(st(res, id, k).status, '통과', `${id} ${k} ${st(res, id, k).detail}`);
  cleanup(root);
  const none = makeRepo(); const r2 = run(none);
  assert.equal(cst(r2, 'S1').status, '주의'); assert.equal(st(r2, 'aaa', 'S2'), undefined); // 카탈로그가 없으면 학교별 서비스 항목도 없음
  cleanup(none);
});

test('서비스 카탈로그 모양: 칸 빠짐·잘못된 값·겹친 id·owner 규칙 위반은 실패(값이 아닌 id·칸 이름만 출력)', () => {
  const bad = [
    SV('dup'), SV('dup'),                                   // id 겹침
    SV('Bad_Id'),                                           // id 모양
    SV('no-owner', { scope: 'school-only' }),               // school-only 인데 owner 없음
    SV('ghost-owner', { scope: 'school-only', owner: 'zzz' }), // owner 가 없는 학교
    SV('extra-owner', { owner: 'aaa' }),                    // school-only 아닌데 owner
    SV('bad-scope', { scope: 'some' }), SV('bad-ver', { version: 'v1' }), SV('bad-status', { status: 'live' }),
    SV('no-name', { name: '' }), SV('no-desc', { description: ' ' }), Object.assign(SV('has-extra'), { pin: 'x' })
  ];
  const root = svcRepo(CAT(bad));
  const it = cst(run(root), 'S1'); assert.equal(it.status, '실패');
  for (const m of ['dup: id 가 겹쳐요', 'Bad_Id', 'no-owner: school-only 는 owner', 'ghost-owner: owner 학교 id', 'extra-owner: owner 는 school-only 일 때만', 'bad-scope: scope', 'bad-ver: version', 'bad-status: status', 'no-name: name', 'no-desc: description', 'has-extra: 모르는 칸 pin']) assert.ok(it.detail.includes(m), m + '\n' + it.detail);
  assert.ok(!it.detail.includes('"x"'));
  const r2 = svcRepo({ schema: 2, services: 'x' }); assert.equal(cst(run(r2), 'S1').status, '실패');
  const r3 = makeRepo((r) => put(r, 'services/catalog.json', '{ 깨짐')); assert.equal(cst(run(r3), 'S1').status, '실패');
  cleanup(root); cleanup(r2); cleanup(r3);
});

test('school-only 서비스: owner 가 아닌 학교의 프로필에 on:true 가 있으면 실패, owner 학교와 on:false 는 통과', () => {
  const cat = CAT([SV('only-b', { scope: 'school-only', owner: 'bbb' })]);
  const root = svcRepo(cat, { aaa: { 'only-b': { on: true, ver: '1.0' } }, bbb: { 'only-b': { on: true, ver: '1.0' } } });
  const res = run(root);
  assert.equal(st(res, 'aaa', 'S2').status, '실패'); assert.match(st(res, 'aaa', 'S2').detail, /only-b: 이 학교가 owner 가 아닌데 on:true/);
  assert.equal(st(res, 'bbb', 'S2').status, '통과');
  const r2 = svcRepo(cat, { aaa: { 'only-b': { on: false, ver: '1.0' } } }); assert.equal(st(run(r2), 'aaa', 'S2').status, '통과');
  cleanup(root); cleanup(r2);
});

test('카탈로그에 없는 서비스 id 가 프로필에 있으면 주의', () => {
  const root = svcRepo(CAT([SV('meal-photos')]), { aaa: { 'meal-phtos': { on: false, ver: '1.0' } } });
  const it = st(run(root), 'aaa', 'S3'); assert.equal(it.status, '주의'); assert.match(it.detail, /meal-phtos/);
  assert.notEqual(runGuard(root, RULES, { school: 'aaa' }).res.schools.aaa.status, '실패');
  cleanup(root);
});

test('새 서비스는 기본 꺼짐: 값 모양이 틀리거나 planned 를 켜면 실패, 프로필에 안 적은 서비스는 문제없음, 내장 표가 카탈로그와 다르면 실패', () => {
  const cat = CAT([SV('plan-x', { status: 'planned' }), SV('live-x')]);
  const root = svcRepo(cat, { bbb: { 'plan-x': { on: true, ver: '1.0' }, 'live-x': { on: 'yes', ver: 'one' } } });
  const it = st(run(root), 'bbb', 'S4'); assert.equal(it.status, '실패');
  for (const m of ['plan-x: 아직 만들지 않은(planned)', 'live-x: on 은 true 또는 false', 'live-x: ver']) assert.ok(it.detail.includes(m), m + '\n' + it.detail);
  const r2 = svcRepo(cat, { bbb: { 'live-x': 5 } }); assert.equal(st(run(r2), 'bbb', 'S4').status, '실패');
  const r3 = svcRepo(cat, {}); const res3 = run(r3); assert.equal(st(res3, 'aaa', 'S4').status, '통과'); assert.equal(st(res3, 'bbb', 'S4').status, '통과');
  // 내장 표(school.js)와 카탈로그 불일치: 빠짐·scope 다름·표에만 있음
  const r4 = svcRepo(cat, {}, { 'live-x': { scope: 'all', status: 'active' }, 'only-in-code': { scope: 'all', status: 'active' } });
  const d = cst(run(r4), 'S5'); assert.equal(d.status, '실패');
  for (const m of ['plan-x: 카탈로그에는 있는데 school.js 표에 없어요', 'live-x: scope 가 달라요', 'only-in-code: school.js 표에는 있는데 카탈로그에 없어요']) assert.ok(d.detail.includes(m), m + '\n' + d.detail);
  cleanup(root); cleanup(r2); cleanup(r3); cleanup(r4);
});

test('원칙 3 정적 확인(G1): 안내 처리가 있으면 통과, 정문으로 대신 여는 코드만 있으면 주의', () => {
  const ok1 = makeRepo((r) => put(r, 'weather/js/school.js', "if (pick.from === 'invalid') { box.id = 'jmSchoolNotFound'; } var x = { from: 'invalid' };"));
  assert.equal(cst(run(ok1), 'G1').status, '통과');
  const warn = makeRepo((r) => put(r, 'weather/js/school.js', "return { id: known[def] ? def : 'x', from: 'default' };"));
  assert.equal(cst(run(warn), 'G1').status, '주의');
  cleanup(ok1); cleanup(warn);
});

test('현재 저장소: 카탈로그·내장 표·두 학교 서비스 항목이 모두 통과한다', () => {
  const rules = JSON.parse(fs.readFileSync(path.join(REPO, 'tools/school-guard/rules.json'), 'utf8'));
  const res = runGuard(REPO, rules, { school: 'all' }).res;
  assert.equal(cst(res, 'S1').status, '통과'); assert.equal(cst(res, 'S5').status, '통과'); assert.equal(cst(res, 'G1').status, '통과');
  for (const id of ['jeongmun', 'baebong']) for (const k of ['S2', 'S3', 'S4']) assert.equal(st(res, id, k).status, '통과', `${id} ${k}`);
});

// ───────── failclosed(2026-12-08): 비상 기본값(정문 값)이 다른 학교로 새는 길 ─────────
const EMG = {
  patterns: [{ id: 'neis-code', re: '7010457' }, { id: 'coord', re: '37\\.4616' }],
  scan: ['weather/js/**', 'tray/js/**'], exclude: ['**/test/**'],
  allow: [{ file: 'tray/js/core.js', ids: ['neis-code'], evidence: [{ includes: 'GUARDED_BY_IDENT' }], 이유: 't' }]
};
const runE = (root) => runGuard(root, Object.assign({}, RULES, { emergencyDefaults: EMG }), { school: 'all' }).res;
const gE = (res, iid) => res.common.find((x) => x.id === iid);

test('G2: 규칙이 없으면 이 검사는 나오지 않는다(예전 규칙 파일도 그대로 동작)', () => {
  const root = makeRepo(); const res = run(root);
  assert.equal(res.common.find((x) => x.id === 'G2'), undefined); assert.equal(st(res, 'bbb', 'G3'), undefined);
  cleanup(root);
});
test('G2: 허용 목록 밖에서 정문 값을 쓰면 실패하고, 값은 출력하지 않는다', () => {
  const root = makeRepo((r) => put(r, 'weather/js/new-thing.js', "var code = cfg.code || '7010457';"));
  const it = gE(runE(root), 'G2'); assert.equal(it.status, '실패');
  assert.match(it.detail, /weather\/js\/new-thing\.js:1 \[neis-code\] 허용 목록에 없는/); assert.ok(!it.detail.includes('7010457'));
  cleanup(root);
});
test('G2: 허용돼 있어도 보호 코드(증거 글자)가 없으면 실패, 있으면 통과', () => {
  const bad = makeRepo((r) => put(r, 'tray/js/core.js', "var c = p.code || '7010457';"));
  const b = gE(runE(bad), 'G2'); assert.equal(b.status, '실패'); assert.match(b.detail, /보호 코드\(증거 글자\)가 없어요/);
  const ok = makeRepo((r) => put(r, 'tray/js/core.js', "var c = p.code || '7010457'; // GUARDED_BY_IDENT"));
  assert.equal(gE(runE(ok), 'G2').status, '통과');
  cleanup(bad); cleanup(ok);
});
test('G2: 주석 줄과 시험 폴더의 정문 값은 보지 않는다 · 좌표도 잡는다', () => {
  const root = makeRepo((r) => { put(r, 'weather/js/a.js', "// 정문 코드 7010457 설명\n/* 37.4616 */\n * 7010457"); put(r, 'weather/js/test/t.js', "var x = '7010457';"); });
  assert.equal(gE(runE(root), 'G2').status, '통과');
  const r2 = makeRepo((r) => put(r, 'weather/js/b.js', 'var LAT = 37.4616;'));
  assert.match(gE(runE(r2), 'G2').detail, /\[coord\]/);
  cleanup(root); cleanup(r2);
});
test('G3: 다른 학교 프로필에 칸에 필요한 값이 없으면 실패(칸·오류 종류만), 다 있으면 통과, 기본 학교는 통과', () => {
  const school = fs.readFileSync(path.join(REPO, 'weather/js/school.js'), 'utf8');
  const good = makeRepo((r, { B }) => { put(r, 'weather/js/school.js', school); writeProfile(r, Object.assign({}, B, { lat: 37.5, lon: 127, level: 'els', airStation: '가나구', features: { msgbox: false, gallery: false } })); });
  const g = runE(good); assert.equal(st(g, 'bbb', 'G3').status, '통과'); assert.equal(st(g, 'aaa', 'G3').status, '통과');
  const bad = makeRepo((r, { B }) => { put(r, 'weather/js/school.js', school); writeProfile(r, Object.assign({}, B, { features: { msgbox: false, gallery: false } })); });
  const it = st(runE(bad), 'bbb', 'G3'); assert.equal(it.status, '실패');
  assert.match(it.detail, /weather\/no-coord/); assert.match(it.detail, /timetable\/no-level/); assert.match(it.detail, /airquality\/no-station/); assert.ok(!/가나|마바|7000002/.test(it.detail));
  cleanup(good); cleanup(bad);
});
test('현재 저장소: G2(비상 기본값 보호)·G3 가 모두 통과한다', () => {
  const rules = JSON.parse(fs.readFileSync(path.join(REPO, 'tools/school-guard/rules.json'), 'utf8'));
  const res = runGuard(REPO, rules, { school: 'all' }).res;
  assert.equal(gE(res, 'G2').status, '통과'); for (const id of ['jeongmun', 'baebong']) assert.equal(st(res, id, 'G3').status, '통과', id);
});

test('병합 후 규칙 번호가 겹치지 않는다: G2(비상 기본값)·G3(프로필 값)·G4(입구 이어가기)가 각각 한 번씩 나온다', () => {
  const rules = JSON.parse(fs.readFileSync(path.join(REPO, 'tools/school-guard/rules.json'), 'utf8'));
  const res = runGuard(REPO, rules, { school: 'all' }).res;
  for (const id of ['G2', 'G4']) assert.equal(res.common.filter((x) => x.id === id).length, 1, id);
  assert.match(gE(res, 'G2').title, /비상 기본값/); assert.match(gE(res, 'G4').title, /입구 페이지/);
  assert.notEqual(gE(res, 'G4').status, '실패');
});
