// 입구 페이지 이동 코드(학교 지정 잇기) 시험 — 실제 저장소의 입구 파일에서 코드를 꺼내 그대로 돌려 보고, G2 규칙을 가짜 저장소로 시험해요.
// 실행: node --test tools/school-guard/test/entry-carry.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { listFiles, entryBlocks, findWeatherNavs, checkEntryCarry, loadContext, OK, WARN, FAIL } from '../guard.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const RULES = JSON.parse(fs.readFileSync(path.join(REPO, 'tools/school-guard/rules.json'), 'utf8'));
const CANON = RULES.entryCarry.canonical;

// 저장소 안의 입구(「상황판 거쳐 오기」 코드) 파일을 저장소 검색으로 찾아요(목록을 적어 두지 않아요)
const entrances = [];
for (const f of listFiles(REPO)) {
  if (!/\.html?$/.test(f) || /^(docs|tools|vendor)\//.test(f) || /\/test\//.test(f)) continue;
  const t = fs.readFileSync(path.join(REPO, f), 'utf8');
  if (!/상황판 거쳐 오기/.test(t)) continue;
  const blk = entryBlocks(t, 'html').find((b) => /function carry\(/.test(b.code) || /상황판 거쳐 오기/.test(t.slice(Math.max(0, b.at - 400), b.at)));
  entrances.push({ f, code: blk.code });
}

/** 입구 코드 한 덩이를 가짜 브라우저에서 돌려 이동한 주소를 돌려줘요(이동하지 않으면 null). 상황판을 거치지 않은 접속(주소 직접 입력)과 같아요. */
function run(code, search, { host = 'wt.test', hash = '', referrer = '', session = null } = {}) {
  const href = `https://${host}/meal-tray/tray/${search}${hash}`, calls = [], sb = {};
  const loc = { protocol: 'https:', hostname: host, search, hash, pathname: '/meal-tray/tray/', href, origin: `https://${host}`, replace(u) { calls.push(u); } };
  Object.assign(sb, {
    URL, URLSearchParams, location: loc, document: { documentElement: { style: {} }, referrer, write() {} },
    sessionStorage: { getItem: () => session, setItem() {} }, history: { state: null, replaceState() {} },
  });
  sb.window = sb; sb.parent = sb;
  vm.runInNewContext(code, sb, { timeout: 2000 });
  return { to: calls[0] || null, pass: sb.MT_VIA_BOARD || null, base: href };
}
const gate = (e) => { const via = /var VIA='([^']*)'/.exec(e.code)[1], home = /HOME='([^']*)'/.exec(e.code)[1]; return { via, home }; };

test('입구 파일을 저장소에서 찾았다(5곳 이상) · 모두 G2 규칙 통과', () => {
  assert.ok(entrances.length >= 5, '입구 ' + entrances.map((e) => e.f).join(','));
  for (const e of entrances) { const n = findWeatherNavs(fs.readFileSync(path.join(REPO, e.f), 'utf8'), 'html', CANON); assert.ok(n.length && n.every((x) => x.carries), e.f); }
});

// 이음 규칙 표: [주소의 검색 부분, 이어 붙는 글자]. ''이면 예전(수정 전)과 글자 그대로 같은 주소로 가요.
const TABLE = [
  ['', ''], ['?x=1', ''], ['?school=', ''], ['?school', ''], ['?school=jeongmun', ''], ['?school=JeongMun', ''], ['?school=%20jeongmun%20', ''], ['?school=jeongmun+', ''],
  ['?x=1&school=jeongmun&y=2', ''], ['?school=%6Aeongmun', ''],
  ['?school=baebong', '&school=baebong'], ['?school=Baebong', '&school=Baebong'], ['?x=1&school=baebong', '&school=baebong'],
  ['?school=nowhere', '&school=nowhere'], ['?school=jeongmun2', '&school=jeongmun2'], ['?school=jeong%20mun', '&school=jeong%20mun'],
  ['?school=%ED%95%99%EA%B5%90', '&school=%ED%95%99%EA%B5%90'], ['?school=%E0%A4%A', '&school=%E0%A4%A'],   // 깨진 퍼센트 글자도 그대로(닫힌 실패)
  ['?school=baebong&school=jeongmun', '&school=baebong'], ['?school=jeongmun&school=baebong', ''],      // 첫 값이 기준(school.js 의 URLSearchParams.get 과 같아요)
  ['?xschool=baebong', ''], ['?school2=baebong', ''],
];
for (const e of entrances) {
  test(`${e.f}: 학교 지정 → 상황판 이동 주소 표`, () => {
    const { via, home } = gate(e);
    for (const [s, add] of TABLE) {
      const r = run(e.code, s);
      const want = new URL(home + '?via=' + via + add, r.base).href;
      assert.equal(r.to, want, `${e.f} ${JSON.stringify(s)}`);
      if (!add) assert.equal(r.to, new URL(home + '?via=' + via, r.base).href, '정문 주소는 예전과 같아야 해요: ' + s);
    }
  });
  test(`${e.f}: 통과 조건·개발 예외에서는 이동하지 않고 학교 지정을 건드리지 않음`, () => {
    for (const s of ['', '?school=baebong', '?school=nowhere']) {
      assert.equal(run(e.code, s + (s ? '&' : '?') + 'from=board').to, null, '?from=board 는 이동 없음');
      assert.equal(run(e.code, s, { session: '1' }).to, null, '이 탭에서 이미 통과');
      assert.equal(run(e.code, s, { host: 'localhost' }).to, null, 'localhost 는 개발 예외');
    }
    assert.equal(run(e.code, '?school=baebong', { referrer: 'https://wt.test/meal-tray/weather/?school=baebong' }).to, null, '상황판에서 넘어옴');
  });
}

test('모든 입구의 이음 함수가 canonical 과 같은 글 · 입구끼리 코드가 VIA·HOME 말고 같음', () => {
  const norm = (c) => c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/var VIA='[^']*', HOME='[^']*'/, 'var VIA, HOME').replace(/\s+/g, ' ').trim();
  const ref = norm(entrances[0].code);
  for (const e of entrances) {
    assert.ok(e.code.replace(/\s+/g, ' ').includes(CANON.replace(/\s+/g, ' ')), e.f + ' 에 canonical 함수가 없어요');
    assert.equal(norm(e.code), ref, e.f);
  }
});

test('canonical 함수 자체(순수 함수): 값 표', () => {
  const fn = vm.runInNewContext('(' + CANON + ')');
  assert.equal(typeof fn, 'function');
  const R = { '': '', '?school=jeongmun': '', '?SCHOOL=baebong': '', '?school=baebong': '&school=baebong', '?a=1&school=baebong#x': '&school=baebong', '?school=a%26b': '&school=a%26b' };
  for (const [k, v] of Object.entries(R)) assert.equal(fn(k), v, k);
  assert.equal(fn(undefined), '');   // 검색 글이 없어도 던지지 않아요
});

// ───────── G2 규칙(가짜 저장소) ─────────
function repo(files, rules = RULES) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eg-'));
  for (const [rel, text] of Object.entries(files)) { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); }
  return { root, ctx: loadContext(root, rules) };
}
const GOOD = fs.readFileSync(path.join(REPO, 'tray/index.html'), 'utf8');
const g2 = (files, rules) => { const { ctx } = repo(files, rules); return checkEntryCarry(ctx); };
const OLD_REPLACE = GOOD.replace("+carry(L.search)", '');

test('G2: 정상 입구는 통과', () => { const r = g2({ 'tray/index.html': GOOD }); assert.equal(r.status, OK, r.detail); assert.match(r.detail, /tray\/index\.html/); });
test('G2: 새 입구가 이음 없이 weather/ 로 보내면 실패(어느 파일 몇 번째 줄인지)', () => {
  const r = g2({ 'tray/index.html': GOOD, 'newpage/index.html': OLD_REPLACE });
  assert.equal(r.status, FAIL); assert.match(r.detail, /newpage\/index\.html:\d+/); assert.doesNotMatch(r.detail, /tray\/index\.html/);
});
test('G2: 다른 모양의 이동(location.href=, replace, assign, 별칭)도 찾아서 실패', () => {
  for (const code of ["location.href = '../weather/?via=x';", "location.replace('../weather/');", "window.location.assign('/meal-tray/weather/');", "var L = location; L.replace('weather/?a=1');", "top.location = '../weather/';", "var W=location; W.href = `../weather/`;"]) {
    const r = g2({ 'a/index.html': `<html><head><script>${code}</script></head></html>` });
    assert.equal(r.status, FAIL, code);
  }
});
test('G2: <meta refresh> 로 weather/ 로 보내면 실패', () => assert.equal(g2({ 'a/index.html': '<meta http-equiv="refresh" content="0;url=../weather/">' }).status, FAIL));
test('G2: 이미 school= 를 적은 이동·JMSchool.url 을 쓴 이동·비교용 글자는 문제 아님', () => {
  assert.equal(g2({ 'baebong/index.html': "<script>location.replace('../weather/?school=baebong');</script>" }).status, OK);
  assert.equal(g2({ 'a/b.js': "location.href = JMSchool.url('../weather/');" }).status, OK);
  assert.equal(g2({ 'a/b.js': "if (document.referrer.indexOf('/weather/') !== -1) { location.href = a.href; }" }).status, OK);
  assert.equal(g2({ 'a/b.js': "// location.replace('../weather/')\n/* location.href = '../weather/' */\nvar x = 1;" }).status, OK);
  assert.equal(g2({ 'a/b.js': "var u = '../weather/'; foo(u);" }).status, OK);   // 이동 없음
});
test('G2: canonical 함수를 바꿔 놓거나 호출을 빼면 실패 · rules 에 canonical 이 없으면 실패', () => {
  assert.equal(g2({ 'tray/index.html': GOOD.replace("d==='jeongmun'", "d==='jeongmun2'") }).status, FAIL);
  assert.equal(g2({ 'tray/index.html': OLD_REPLACE }).status, FAIL);
  assert.equal(g2({ 'tray/index.html': GOOD }, { ...RULES, entryCarry: { scanExclude: [] } }).status, FAIL);
});
test('G2: 「상황판 거쳐 오기」 표시가 있는데 이동 코드로 못 찾으면 실패(점검 도구가 눈 먼 경우)', () => {
  const blind = GOOD.replace(/L\.replace\(new URL\([^;]*;/, "var go = L['rep'+'lace']; go(HOME);").replace(/HOME='\.\.\/weather\/'/, "HOME='../w'+'eather/'");
  const r = g2({ 'tray/index.html': blind }); assert.equal(r.status, FAIL); assert.match(r.detail, /찾지 못했어요/);
});
test('G2: skip 목록은 경고로 남고(조용히 넘기지 않음) 제외 폴더는 보지 않음', () => {
  const rules = { ...RULES, entryCarry: { ...RULES.entryCarry, skip: [{ glob: 'old/**', 이유: 't' }] } };
  const r = g2({ 'old/x.js': "location.href='../weather/'", 'tray/index.html': GOOD }, rules); assert.equal(r.status, WARN); assert.match(r.detail, /old\/x\.js/);
  assert.equal(g2({ 'docs/x.html': OLD_REPLACE, 'weather/test/x.js': "location.href='../weather/'", 'tray/index.html': GOOD }).status, OK);
});
test('G2: 실제 저장소 — 입구 5곳 통과, 알려진 예외는 이유가 적힌 것만', () => {
  const ctx = loadContext(REPO, RULES), r = checkEntryCarry(ctx);
  assert.notEqual(r.status, FAIL, r.detail);
  for (const x of RULES.entryCarry.skip) assert.ok(x.glob && x.이유 && x.이유.length > 20);
});
