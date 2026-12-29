#!/usr/bin/env node
/* alab-deploy-test.js — 에이랩 서버 배포용 통합본(docs/alab-deploy/Code.gs)을 시험해요. 구글·GitHub 는 메모리 가짜(tools/gallery-server-test.js 의 틀을 빌려요).
 *   1) 정적 확인: 문법 · 「엄지현」 없음 · 기본 주의사항 = rules.json 글자 그대로 · 링크 고침을 되돌리면 원래 글
 *   2) 새 기능·회귀: 링크 즉시 공개 · 안전 규칙 서버 재검사 · 신고 접수 · reports 건수 · 내리기/다시 공개 · 실패하면 승인 흐름으로 · 옛 html 흐름 그대로
 *   3) 기존 시험 3개(gallery-server-test · gallery-manage-test · alab-link-server-test)를 통합본에 맞춘 임시 폴더에서 실행
 * 실행: node tools/alab-deploy-test.js               (모두 통과하면 종료 코드 0)
 *       node tools/alab-deploy-test.js --patch-tests (배포 뒤에만: 기존 시험 파일 4곳을 통합본에 맞게 고쳐요)
 * 이 시험은 작업 폴더의 weather/ 파일을 바꾸지 않아요(임시 폴더 /tmp 에서만 복사해서 써요).
 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), vm = require('vm'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const DEP = path.join(ROOT, 'docs/alab-deploy');
const B = require('./alab-deploy-build.js');

/* 기존 시험 파일을 통합본에 맞게 고치는 곳(찾을 글 → 바꿀 글). 배포 전에는 임시 복사본에만, 배포 뒤에는 --patch-tests 로 진짜 파일에. */
const TEST_PATCHES = [
  { file: 'gallery-server-test.js', find: ".every(it => it.id === 'R-review'), '점검 없는 꼭 확인 항목은 읽기 확인(R-review)뿐');", repl: ".every(it => it.id === 'R-review' || it.ask), '점검 없는 꼭 확인 항목은 읽기 확인(R-review)과 「묻는」 항목(ask)뿐');" },
  { file: 'gallery-server-test.js', find: "!JSON.stringify(r).includes('\"html\"') && !JSON.stringify(r).includes(TOK)", repl: "!JSON.stringify(r).includes('\"html\":') && !JSON.stringify(r).includes(TOK)" },
  { file: 'gallery-manage-test.js', find: 'r.limits.maxBytes === 512000', repl: 'r.limits.maxBytes === 300000' },
  { file: 'alab-link-server-test.js', find: "const SRC0 = fs.readFileSync(CODE_PATH, 'utf8');", repl: "const SRC0 = (s => s.indexOf('galAutoPublishLink_') >= 0 ? require('./alab-deploy-build.js').revertAll(s) : s)(fs.readFileSync(CODE_PATH, 'utf8')); // 통합본(링크 즉시 공개까지 들어간 Code.gs)이면 링크 고침 전 글로 되돌려서 시험해요" }
];
function patchText(text, file) { // 이미 고쳐졌으면 그대로, 아니면 고쳐요. 둘 다 아니면 null
  let out = text;
  for (const p of TEST_PATCHES) {
    if (p.file !== file) continue;
    if (out.indexOf(p.repl) >= 0) continue;
    if (out.split(p.find).length - 1 !== 1) return null;
    out = out.replace(p.find, () => p.repl);
  }
  return out;
}
if (process.argv.includes('--patch-tests')) {
  for (const f of ['gallery-server-test.js', 'gallery-manage-test.js', 'alab-link-server-test.js']) {
    const fp = path.join(__dirname, f), t = fs.readFileSync(fp, 'utf8'), o = patchText(t, f);
    if (o === null) { console.error(f + ': 찾을 글을 못 찾았어요(파일이 바뀌었는지 확인해 주세요).'); process.exit(2); }
    if (o !== t) { fs.writeFileSync(fp, o); console.log(f + ' 고쳤어요.'); } else console.log(f + ' 이미 고쳐져 있어요.');
  }
  process.exit(0);
}

let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('  X 실패: ' + m); } }
function eq(a, b, m) { const A = JSON.stringify(a), B2 = JSON.stringify(b); ok(A === B2, m + '  (기대 ' + B2 + ' / 실제 ' + A + ')'); }
function section(t) { console.log('\n■ ' + t); }

const DEPLOY = fs.readFileSync(path.join(DEP, 'Code.gs'), 'utf8');
const RULES_TEXT = fs.readFileSync(path.join(DEP, 'rules.json'), 'utf8');

/* ───────── 1. 정적 확인 ───────── */
section('정적 확인 — 문법 · 이름 · 규칙 글자 · 되돌리기');
let syn = null; try { new vm.Script(DEPLOY, { filename: 'Code.gs(통합본)' }); } catch (e) { syn = e; }
ok(!syn, '통합본 문법 오류 없음' + (syn ? ': ' + syn.message : ''));
ok(DEPLOY.indexOf('엄지현') < 0 && RULES_TEXT.indexOf('엄지현') < 0, 'Code.gs · rules.json 에 「엄지현」 이름이 없어요');
const RJ = JSON.parse(RULES_TEXT);
ok(RJ.version === 5 && RJ.reviewerName === '에이랩 담당', 'rules.json 판 5 · reviewerName 중립 문구(' + RJ.reviewerName + ')');
const pre = B.revertAll(DEPLOY);
ok(pre.indexOf('galLinkProblem_') < 0 && pre.indexOf('galAutoPublishLink_') < 0, '링크 고침을 되돌리면 링크 코드가 모두 사라져요');
eq(B.applyAll(pre) === DEPLOY, true, '되돌린 글에 고침을 다시 넣으면 통합본과 똑같아요');
const wc = fs.readFileSync(path.join(ROOT, 'weather/notices-backend/Code.gs'), 'utf8');
if (wc.indexOf('galAutoPublishLink_') < 0) {
  let built = null; try { built = B.build(wc); } catch (e) { console.log('  (참고) 작업 폴더 Code.gs 가 통합본의 바탕 글이 아니라서 「최신인지」 확인은 건너뛰었어요: ' + e.message.slice(0, 60)); }
  if (built !== null) ok(built === DEPLOY, '지금 작업 폴더 Code.gs + 고침 = docs/alab-deploy/Code.gs(최신)');
}
else ok(wc === DEPLOY, '작업 폴더 Code.gs = 통합본(배포 뒤)');

/* ───────── 2. 새 기능·회귀 ───────── */
const T = fs.readFileSync(path.join(__dirname, 'gallery-server-test.js'), 'utf8');
const SRCLINE = "const SRC = fs.readFileSync(path.join(ROOT, 'weather/notices-backend/Code.gs'), 'utf8');";
if (T.indexOf(SRCLINE) < 0) throw new Error('gallery-server-test.js 의 Code.gs 읽는 줄이 바뀌었어요. 이 시험의 틀 빌리기를 고쳐 주세요.');
const head = T.slice(0, T.indexOf('/* ───── 시험 틀 ───── */')).replace(SRCLINE, 'const SRC = global.__PATCHED_SRC__;').replace(/^#!.*\n/, '');
global.__PATCHED_SRC__ = DEPLOY;
const makeEnv = new Function('require', '__dirname', head + '\nreturn makeEnv;')(require, __dirname);
global.window = global;
const L = require('../weather/js/gallery-link.js');
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const GOOD = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>시험 프로그램</title></head><body><button id="b">누르기</button><script>var n=0;document.getElementById("b").onclick=function(){n++;this.textContent=n;};</script></body></html>';
const TOK = 'a'.repeat(32), TOK2 = 'b'.repeat(32), TOK3 = 'c'.repeat(32);
function setup() {
  const E = makeEnv(), { post, props, gh } = E;
  props.TEACHER_PIN = '123456'; props.ADMIN_PIN = '987654'; props.GH_TOKEN = gh.token;
  const rules = post({ action: 'galleryRules' });
  const items = rules.rules.items.filter(i => i.level === 'must');
  E.rules = rules; E.mustLink = items.filter(i => L.itemApplies(i, 'link')).map(i => i.id); E.mustHtml = items.filter(i => L.itemApplies(i, 'html')).map(i => i.id); E.mustAll = items.map(i => i.id);
  E.idx = () => JSON.parse(Buffer.from(gh.files['index.json'].b64, 'base64').toString('utf8'));
  E.nonGet = () => gh.calls.filter(c => c.method !== 'GET').length;
  E.link = (o, m) => post(Object.assign({ action: 'galleryUpload', name: '시험선생님', token: TOK, tok: TOK, clientV: 1, type: 'link',
    meta: Object.assign({ type: 'link', url: 'https://padlet.com/example/number-play', title: '숫자 놀이 모음', desc: '패들렛에 모아 둔 숫자 놀이예요.', how: '', sources: '', subjects: ['math'], grades: ['초3~4'], level: ['기본교육과정'], tags: [], authorShown: true, thumb: null }, m || {}),
    bytes: 0, rulesVersion: rules.version, rulesHash: rules.hash, agreed: E.mustLink, checks: { block: [], warn: [] } }, o || {}));
  E.html = (o, m) => post(Object.assign({ action: 'galleryUpload', name: '박선생', token: TOK2, tok: TOK2, clientV: 1,
    meta: Object.assign({ title: '시험 프로그램', desc: '1부터 세어요.', how: '', sources: '직접 만듦', subjects: ['math'], grades: ['초3~4'], level: ['기본교육과정'], tags: [], authorShown: true, thumb: null }, m || {}),
    html: b64(GOOD), bytes: Buffer.byteLength(GOOD), sha256: sha256(GOOD), rulesVersion: rules.version, rulesHash: rules.hash, agreed: E.mustHtml, checks: { block: [], warn: [] } }, o || {}));
  E.atk = post({ action: 'msgLogin', pin: '987654', label: '시험' }).atk;
  E.adm = (a, o) => post(Object.assign({ action: a, atk: E.atk }, o || {}));
  return E;
}

section('규칙 판 5 — 항목이 종류별로 나뉘어요');
{
  const E = setup();
  ok(E.rules.version === 5 && E.rules.raw === RULES_TEXT && E.rules.hash === sha256(RULES_TEXT), '서버 기본 규칙 = rules.json 글자 그대로(판 5, 해시 같음)');
  ok(E.mustLink.indexOf('R-link') >= 0 && E.mustLink.indexOf('R-review') < 0 && E.mustLink.indexOf('R-send') < 0, '링크용 꼭 확인 항목: R-link 있음 · R-review·R-send 없음 → ' + E.mustLink.join(','));
  ok(E.mustHtml.indexOf('R-link') < 0 && E.mustHtml.indexOf('R-review') >= 0 && E.mustHtml.indexOf('R-send') >= 0, 'html용 꼭 확인 항목: R-link 없음 · R-review·R-send 있음 → ' + E.mustHtml.join(','));
  eq(vm.runInContext('galRulesValidate_(galDefaultRules_(), null)', E.ctx), null, '기본 규칙은 형식 검사를 통과');
  ok(/바로 전시/.test(JSON.stringify(RJ.items.find(i => i.id === 'R-link'))) && !/심사를 거쳐/.test(JSON.stringify(RJ.items.find(i => i.id === 'R-share'))), '링크 안내 문구는 「바로 전시」 · 공통 항목에 「심사를 거쳐」가 없어요');
}

section('링크 즉시 공개(status published) + 안전 규칙 서버 재검사');
{
  const E = setup(), { gh } = E;
  let r = E.link();
  ok(r.ok && r.status === 'published' && /바로 전시관/.test(r.message) && /^g-\d{8}-001$/.test(r.id), '링크 올리면 status:published 로 답해요(' + r.id + ')');
  const lk = r.id, ent = E.idx().apps.find(a => a.id === lk);
  ok(ent && ent.type === 'link' && ent.kind === 'link' && ent.status === 'published' && ent.url === 'https://padlet.com/example/number-play' && ent.file === '' && ent.sha256 === '' && ent.school && ent.license, 'index.json 에 링크 칸이 바로 올라갔어요(type·url·status published·학교·라이선스)');
  ok(!Object.keys(gh.files).some(p => /apps\//.test(p) && p.indexOf(lk) >= 0), 'GitHub 에 파일(apps/…)을 만들지 않아요');
  ok(L.typeOf(ent) === 'link', '화면(gallery-link.js)이 그 칸을 링크로 읽어요');
  const S = E.sheets['갤러리접수'], row = S.d.find(x => x[0] === lk);
  ok(row && row[18] === '게시' && /자동/.test(row[20]) && row.indexOf('link') >= 0, '시트 줄: 상태 게시 · 처리자 자동(사후 검토)');
  ok(!E.sheets['갤러리파일'] || !E.sheets['갤러리파일'].d.some(x => x[0] === lk), '파일 조각 시트에 남은 것이 없어요');
  r = E.adm('galleryList');
  ok(r.ok && r.wait.length === 0 && r.done.some(x => x.id === lk && x.status === '게시' && x.type === 'link' && x.reports === 0), '관리자 목록: 대기 0 · 「최근 처리」에 게시 상태로 · reports 0');
  ok(E.post({ action: 'galleryBlocklist' }).ids.indexOf(lk) < 0, '차단 목록에는 없어요(전시 중)');
  // 같은 주소·위험 주소는 즉시 공개 이전에 거절(안전 규칙 서버 재검사 그대로)
  const n0 = E.idx().apps.length, w0 = E.nonGet();
  eq([E.link({ token: TOK3, tok: TOK3 }).error], ['dup'], '같은 주소는 dup');
  for (const [u, why] of [['javascript:alert(1)', 'javascript'], ['data:text/html,x', 'data'], ['http://padlet.com/x', 'http'], ['https://bit.ly/abc', '단축'], ['https://a.com/setup.exe', '확장자'], ['https://localhost/x', 'localhost'], ['https://127.0.0.1/x', 'IP'], ['https://a.com/x?token=abc', '열쇠'], ['https://pastebin.com/x', '붙여넣기'], ['https://user:pw@padlet.com/x', '계정']]) {
    const rr = E.link({ token: TOK3, tok: TOK3 }, { url: u });
    eq([rr.ok, rr.error], [false, 'link'], '위험 주소(' + why + ')는 거절 — 전시되지 않아요');
  }
  eq([E.idx().apps.length, E.nonGet()], [n0, w0], '거절된 요청은 index 도 GitHub 쓰기도 없어요');
  eq([E.link({ token: TOK3, tok: TOK3, html: b64(GOOD) }, { url: 'https://padlet.com/o/1' }).error], ['bad'], '링크에 파일을 같이 보내면 거절');
  eq([E.link({ token: TOK3, tok: TOK3, agreed: E.mustLink.filter(x => x !== 'R-link') }, { url: 'https://padlet.com/o/2' }).error], ['agree'], 'R-link 동의가 빠지면 거절');
  eq([E.link({ token: TOK3, tok: TOK3, rulesVersion: 2 }, { url: 'https://padlet.com/o/3' }).error], ['rules'], '옛 판 번호는 rules');
  // 개인정보 모양이 있으면 바로 전시하지 않고 기존 승인 흐름으로
  r = E.link({ token: TOK3, tok: TOK3 }, { url: 'https://padlet.com/pii/1', desc: '연락처 ' + ['010', '0000', '0000'].join('-') });
  ok(r.ok && r.status === 'pending' && /확인한 뒤/.test(r.message), '개인정보 모양(전화번호)이 있으면 접수만 되고 status:pending(바로 전시 안 함)');
  const pii = r.id; ok(!E.idx().apps.some(a => a.id === pii), '그 링크는 index 에 없어요');
  r = E.adm('galleryList'); ok(r.wait.some(x => x.id === pii && x.type === 'link' && x.cchecks === null || x.id === pii), '관리자 대기 목록에 나와요(기존 승인 화면)');
  r = E.adm('galleryApprove', { id: pii }); ok(r.ok && r.status === '게시' && E.idx().apps.find(a => a.id === pii).type === 'link', '기존 「승인하고 전시」가 링크에도 그대로 동작');
}

section('즉시 공개가 안 될 때는 기존 승인 흐름으로(접수는 항상 성공)');
{
  // GitHub 오류
  let E = setup(); E.gh.fail = 500; let r = E.link();
  ok(r.ok && r.status === 'pending', 'GitHub 가 안 될 때: 접수는 되고 status:pending'); const id1 = r.id; E.gh.fail = 0;
  ok(!E.gh.files['index.json'], 'index.json 은 만들어지지 않았어요');
  r = E.adm('galleryList'); ok(r.wait.some(x => x.id === id1), '관리자 대기 목록에 남아요');
  r = E.adm('galleryApprove', { id: id1 }); ok(r.ok && E.idx().apps.some(a => a.id === id1 && a.status === 'published'), 'GitHub 가 살아난 뒤 승인하면 전시돼요');
  // 토큰 없음
  E = setup(); delete E.props.GH_TOKEN; r = E.link(); ok(r.ok && r.status === 'pending', 'GitHub 토큰이 없을 때도 접수 → pending');
  // 스위치
  E = setup(); E.props.GAL_LINK_AUTO = 'off'; r = E.link(); ok(r.ok && r.status === 'pending' && !E.gh.files['index.json'], '스크립트 속성 GAL_LINK_AUTO=off 이면 즉시 공개를 끄고 승인 흐름으로');
  E.props.GAL_LINK_AUTO = 'on'; r = E.link({ token: TOK3, tok: TOK3 }, { url: 'https://padlet.com/two/1' }); ok(r.status === 'published', '다시 켜면 즉시 공개');
  // 규칙이 막는 주소는 즉시 공개 전에 걸러요(규칙 문서의 blockHosts)
  E = setup(); const rr = JSON.parse(JSON.stringify(E.rules.rules)); rr.links.blockHosts = rr.links.blockHosts.concat(['blocked.example']);
  r = E.adm('galleryRules', { rules: rr }); ok(r.ok, '관리자가 규칙에 차단 주소를 더해 저장');
  const rl = E.post({ action: 'galleryRules' }); E.rules = rl;
  r = E.post({ action: 'galleryUpload', name: '시험선생님', token: TOK, tok: TOK, clientV: 1, type: 'link', meta: { type: 'link', url: 'https://x.blocked.example/p', title: '막힌 주소', desc: '설명', how: '', sources: '', subjects: ['math'], grades: ['전학년'], level: [], tags: [], authorShown: true, thumb: null }, bytes: 0, rulesVersion: rl.version, rulesHash: rl.hash, agreed: E.mustLink, checks: { block: [], warn: [] } });
  eq([r.ok, r.error], [false, 'link'], '새 규칙의 차단 주소는 즉시 공개 이전에 거절');
}

section('사후 검토 — 신고 접수 · reports 건수 · 내리기 · 다시 공개');
{
  const E = setup(), { gh } = E;
  const lk = E.link().id;
  let r = E.post({ action: 'galleryReport', id: lk, kind: 'copyright', note: '출처가 의심돼요', token: TOK2, school: 'baebong' });
  ok(r.ok && !r.dup, '신고 접수(전시 중인 링크): ' + (r.message || r.error));
  r = E.adm('galleryList');
  const row = r.done.find(x => x.id === lk);
  ok(row && row.reports === 1 && r.reports.length === 1 && r.reports[0].id === lk && r.reports[0].n === 1 && r.reports[0].kinds.copyright === 1 && r.reports[0].school, '관리자 목록: 그 줄 reports=1 · 신고 묶음(종류·학교)');
  r = E.post({ action: 'galleryReport', id: lk, kind: 'copyright', token: TOK2 }); ok(r.ok && r.dup === true, '같은 기기의 같은 작품 신고는 1건만(dup)');
  r = E.post({ action: 'galleryReport', id: lk, kind: 'privacy', token: TOK3 }); ok(r.ok && !r.dup, '다른 기기 신고는 따로 쌓여요');
  eq([E.adm('galleryList').done.find(x => x.id === lk).reports], [2], 'reports=2');
  r = E.post({ action: 'galleryReport', id: lk, token: 'k'.repeat(32), tok: 'k'.repeat(32), reason: 'problem' }); // 지금 화면(gallery.js sendReport)이 보내는 모양: 종류·메모 없음
  ok(r.ok && !r.dup, '화면의 「문제가 있어요(신고)」 모양(종류·메모 없이 reason:problem)도 접수');
  eq([E.adm('galleryList').done.find(x => x.id === lk).reports], [3], 'reports=3(종류 없는 신고는 기타로 센다)');
  ok(!JSON.stringify(E.sheets['갤러리신고'].d).includes(TOK2) && !JSON.stringify(E.sheets['갤러리신고'].d).includes(TOK3), '신고 시트에 기기 열쇠 원문이 없어요(해시만)');
  eq([E.post({ action: 'galleryReport', id: lk, kind: 'xx', token: TOK3 }).error], ['bad'], '모르는 신고 종류는 거절');
  eq([E.post({ action: 'galleryReport', id: 'g-20990101-777', kind: 'other', token: TOK3 }).error], ['none'], '없는 작품은 신고할 수 없어요');
  eq([E.idx().apps.find(a => a.id === lk).status, E.adm('galleryList').done.find(x => x.id === lk).status], ['hidden', '비공개'], '서로 다른 기기 2대가 신고하면 저절로 내려가요');
  r = E.adm('galleryHide', { id: lk, hide: false }); ok(r.ok && E.idx().apps.find(a => a.id === lk).status === 'published', '관리자가 다시 걸 수 있어요');
  r = E.post({ action: 'galleryReport', id: lk, kind: 'other', token: 'z'.repeat(32) }); ok(r.ok && !r.hidden && E.idx().apps.find(a => a.id === lk).status === 'published', '관리자가 다시 건 뒤에는 신고만으로 내려가지 않아요');
  // 내리기
  r = E.adm('galleryHide', { id: lk, hide: true });
  ok(r.ok && r.status === '비공개' && E.idx().apps.find(a => a.id === lk).status === 'hidden', '내리기(galleryHide): index status hidden');
  ok(E.post({ action: 'galleryBlocklist' }).ids.indexOf(lk) >= 0, '차단 목록에 올라요(화면에서 바로 사라져요)');
  eq([E.adm('galleryList').done.find(x => x.id === lk).status], ['비공개'], '관리자 목록에 비공개로');
  r = E.post({ action: 'galleryReport', id: lk, kind: 'other', token: 'd'.repeat(32) }); ok(r.ok, '내린 뒤에도 신고는 받아요');
  r = E.adm('galleryHide', { id: lk, hide: false });
  const e2 = E.idx().apps.find(a => a.id === lk);
  ok(r.ok && e2.status === 'published' && e2.type === 'link' && e2.url, '다시 공개해도 링크 칸이 그대로');
  r = E.adm('galleryReportClear', { id: lk }); ok(r.ok, '신고 확인 처리');
  eq([E.adm('galleryList').done.find(x => x.id === lk).reports, E.adm('galleryList').reports.length], [0, 0], '확인 처리하면 reports 0 · 묶음에서 빠져요');
  // 하루 신고 한도(기기 5건): 기기마다 다른 열쇠로 링크를 6개 올려 한 기기가 6건 신고
  const ids = []; for (let i = 0; i < 6; i++) { const t = String.fromCharCode(103 + i).repeat(32); ids.push(E.link({ token: t, tok: t }, { url: 'https://padlet.com/many/' + i })); }
  const okIds = ids.filter(x => x.ok && x.status === 'published').map(x => x.id);
  eq([okIds.length], [6], '링크 6개가 모두 바로 전시돼요');
  const reps = okIds.map(id => E.post({ action: 'galleryReport', id: id, kind: 'other', token: 'e'.repeat(32) }));
  eq([reps.slice(0, 5).every(q => q.ok), reps[5].ok, reps[5].error], [true, false, 'limit'], '신고는 기기마다 하루 5건까지(6번째는 limit)');
  // 삭제
  r = E.adm('galleryDelete', { id: lk }); ok(r.ok && !E.idx().apps.some(a => a.id === lk), '삭제하면 index 에서 빠져요(파일이 없어도 오류 없이)');
}

section('html 파일도 바로 전시(2026-12-29) — 점검을 통과하면 저장소에 저장, 의심되면 대기');
{
  const E = setup(), { gh } = E, png = n => 'data:image/png;base64,' + 'QUJD'.repeat(n), withImg = (t) => GOOD.replace('<button', '<img src="' + t + '"><button');
  const f = (h, m, k) => E.html({ html: b64(h), bytes: Buffer.byteLength(h), sha256: sha256(h), token: (k || 'b').repeat(32), tok: (k || 'b').repeat(32) }, m);
  let r = E.html(); const e = E.idx().apps.find(a => a.id === r.id);
  ok(r.ok && r.status === 'published' && /바로/.test(r.message), 'html 이 올리는 순간 전시돼요: ' + (r.message || r.error));
  ok(e && e.status === 'published' && e.type === 'html' && e.sha256 === sha256(GOOD) && gh.files[e.file] && Buffer.from(gh.files[e.file].b64, 'base64').toString('utf8') === GOOD, '저장소의 파일이 올린 것과 글자 하나까지 같아요');
  ok(/자동/.test(e.approvedBy) && E.adm('galleryList').done.some(x => x.id === r.id && x.status === '게시') && !E.adm('galleryList').wait.length, '관리자 목록에는 「게시」로, 대기에는 없음');
  ok(E.mail.sent.length === 1 && /새 작품 1건/.test(E.mail.sent[0].subject) && /시험 프로그램/.test(E.mail.sent[0].body), '선생님께 새 작품 메일');
  const id = r.id; r = E.adm('galleryHide', { id, hide: true }); ok(r.ok && E.idx().apps.find(a => a.id === id).status === 'hidden' && E.post({ action: 'galleryBlocklist' }).ids.includes(id), '단추 한 번으로 내려가요');
  const hold = (h, m, k, why, t) => { const w = E.nonGet(); r = f(h, m, k); ok(r.ok && r.status === 'pending' && r.hold.join() === why && r.message.includes(why) && E.nonGet() === w, '대기: ' + t + ' → ' + JSON.stringify(r.hold || r.error)); };
  hold(GOOD.replace('누르기', '010-1234-5678'), null, 'c', '개인정보처럼 보이는 글자', '파일 속 전화번호');
  hold(GOOD, { title: '문의', desc: 'a.b@c.kr', how: '', sources: '직접', subjects: ['math'], grades: ['초'], level: [], tags: [], authorShown: true, thumb: null }, 'd', '개인정보처럼 보이는 글자', '설명 속 이메일');
  hold(withImg('data:image/jpeg;base64,' + 'QUJD'.repeat(6000)), null, 'e', '사진', '큰 사진이 든 파일');
  r = f(withImg(png(6000)), null, 'f'); ok(r.status === 'published', '그림(PNG)은 바로 전시');
  r = f(GOOD.replace('var n=0;', 'eval("1+1");'), null, 'g'); eq([r.ok, r.error], [false, 'block'], '위험한 코드는 접수부터 거절');
  const c0 = E.nonGet(); delete E.props.GH_TOKEN; r = f(GOOD, null, 'h'); ok(r.ok && r.status === 'pending' && E.nonGet() === c0, '토큰이 없으면 대기로 남아요');
}

section('옛 html 흐름은 그대로 — 승인 뒤에 전시');
{
  const E = setup(), { gh } = E; E.props.GAL_FILE_AUTO = 'off'; // 바로 전시를 꺼 두면 예전처럼
  const w0 = E.nonGet();
  let r = E.html();
  ok(r.ok && r.status === 'pending' && /확인한 뒤/.test(r.message), 'html 올리기는 status:pending(즉시 공개 아님)');
  const h1 = r.id;
  ok(E.nonGet() === w0 && !gh.files['index.json'], '올리기만으로는 GitHub 에 아무것도 쓰지 않아요');
  ok(E.html({}, { title: '다른 제목' }).ok, '같은 기기 연속 올리기도 기존대로 접수');
  r = E.html({ agreed: E.mustHtml.filter(x => x !== 'R-send') }); eq([r.ok, r.error], [false, 'agree'], 'html 전용 동의(R-send)가 빠지면 agree');
  r = E.html({ agreed: E.mustAll }); ok(r.ok, 'R-link 까지 모두 동의해서 보내도 html 은 받아요(여분 동의는 무시)');
  r = E.html({ html: b64('plain text'), bytes: 10, sha256: sha256('plain text') }); eq([r.ok, r.error], [false, 'block'], 'html 이 아닌 글은 기존대로 block');
  r = E.html({ html: '', bytes: 0, sha256: '' }); ok(!r.ok && /올릴 파일이 없어요/.test(r.message), '파일 없는 html 은 기존 문구(옛 서버 신호와 같아요)');
  r = E.adm('galleryList'); const wh = r.wait.find(x => x.id === h1);
  ok(wh && wh.type === 'html' && wh.url === '', '관리자 목록: html 줄은 type html');
  r = E.adm('galleryGet', { id: h1 }); ok(r.ok && r.html && !r.gone, 'html 미리보기(galleryGet)는 본문을 줘요');
  r = E.adm('galleryApprove', { id: h1 });
  const ent = E.idx().apps.find(a => a.id === h1);
  ok(r.ok && ent && ent.type === 'html' && ent.file === 'apps/' + h1 + '/app.html.txt' && /^[0-9a-f]{64}$/.test(ent.sha256) && gh.files[ent.file], 'html 승인: 파일·해시·type html 그대로');
  r = E.adm('galleryHide', { id: h1, hide: true }); ok(r.ok && E.idx().apps.find(a => a.id === h1).status === 'hidden', 'html 내리기');
  r = E.adm('galleryHide', { id: h1, hide: false }); ok(r.ok && E.idx().apps.find(a => a.id === h1).status === 'published', 'html 다시 공개');
  const h2 = E.html({ token: TOK3, tok: TOK3 }, { title: '반려 시험' }).id;
  r = E.adm('galleryReject', { id: h2, reason: '다시 만들어 주세요' }); ok(r.ok && r.status === '반려', 'html 반려');
  r = E.post({ action: 'galleryMine', token: TOK3 }); ok(r.ok && r.items.some(x => x.id === h2 && x.status === '반려'), '「내 작품」에 반려가 보여요');
  r = E.adm('galleryManageEditCode', { id: h1, html: b64(GOOD.replace('누르기', '눌러요')), baseSha: ent.sha256 }); ok(r.ok, '관리자 코드 고치기(html)는 기존대로');
  // 호환 표식 카드(옛 화면의 안내 카드 html)도 기존처럼 승인 대기
  const stub = L.stubHtml({ title: '숫자 놀이 모음', desc: '설명이에요.', url: 'https://padlet.com/example/stub' });
  r = E.html({ token: TOK3, tok: TOK3, html: b64(stub), bytes: Buffer.byteLength(stub), sha256: sha256(stub), agreed: E.mustHtml }, { how: L.compatHow('https://padlet.com/example/stub', '', 300), sources: L.COMPAT_SRC, tags: [L.COMPAT_TAG] });
  ok(r.ok && r.status === 'pending', '호환 표식 카드(html)는 즉시 공개하지 않고 기존 승인 대기');
  r = E.adm('galleryManageEditCode', { id: E.link({ token: 'f'.repeat(32), tok: 'f'.repeat(32) }, { url: 'https://padlet.com/edit/1' }).id, html: b64(GOOD), baseSha: '' });
  eq([r.ok, r.error], [false, 'link'], '관리자 코드 고치기는 링크 작품에 막혀요');
}

section('개인정보·비밀 점검(서버 코드)');
{
  const src = DEPLOY.replace(/^var GAL_DEFAULT_RAW = .*$/m, '');
  const emails = (src.match(/[A-Za-z0-9._%+-]{2,40}@[A-Za-z0-9-]{2,40}\.[A-Za-z]{2,}/g) || []).filter(x => !/^teacher@school\.test$/.test(x) && !/github\.io@evil\.com$/.test(x));
  eq(emails, [], '서버 코드(주석 포함)에 이메일 주소가 없어요');
  ok(!/\b01[016789][- .]?\d{3,4}[- .]?\d{4}\b/.test(src), '전화번호 모양이 없어요');
  ok(!/(?:github_pat_|ghp_)[A-Za-z0-9_]{20,}/.test(src) && !/AKfycb[A-Za-z0-9_-]{20,}/.test(src), '토큰·웹앱 주소가 코드에 들어 있지 않아요');
}

/* ───────── 3. 기존 시험 3개를 통합본에 맞춘 임시 폴더에서 ───────── */
section('기존 시험 3개 — 통합본에 맞춘 임시 폴더에서 실행');
function tree(codeText) {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'alab-deploy-')), w = p => path.join(D, p);
  fs.mkdirSync(w('tools')); fs.mkdirSync(w('weather/notices-backend'), { recursive: true }); fs.mkdirSync(w('weather/gallery'), { recursive: true }); fs.mkdirSync(w('docs'));
  for (const f of fs.readdirSync(__dirname).filter(f => /\.(js|mjs)$/.test(f))) {
    const t = fs.readFileSync(path.join(__dirname, f), 'utf8'), o = patchText(t, f);
    if (o === null) throw new Error(f + ': 시험 고침의 찾을 글이 없어요(--patch-tests 로 이미 고쳤다면 괜찮은데 둘 다 아니에요).');
    fs.writeFileSync(w('tools/' + f), o);
  }
  fs.symlinkSync(path.join(ROOT, 'weather/js'), w('weather/js'));
  fs.writeFileSync(w('weather/notices-backend/Code.gs'), codeText);
  fs.copyFileSync(path.join(DEP, 'rules.json'), w('weather/gallery/rules.json'));
  return D;
}
function runTest(D, f) {
  try { const out = cp.execFileSync(process.execPath, [path.join(D, 'tools', f)], { encoding: 'utf8', cwd: D, timeout: 300000 }); return { code: 0, out }; }
  catch (e) { return { code: e.status || 1, out: String(e.stdout || '') + String(e.stderr || '') }; }
}
const lastLine = o => (o.trim().split('\n').pop() || '');
const D1 = tree(DEPLOY), D2 = tree(pre);
try {
  for (const f of ['gallery-server-test.js', 'gallery-manage-test.js']) {
    const x = runTest(D1, f), m = /통과 (\d+) · 실패 (\d+)/.exec(x.out);
    ok(x.code === 0 && m && Number(m[2]) === 0, f + ' (통합본): ' + lastLine(x.out) + (x.code ? '\n' + x.out.split('\n').filter(l => /X 실패/.test(l)).slice(0, 6).join('\n') : ''));
  }
  const x = runTest(D2, 'alab-link-server-test.js'), m = /통과 (\d+) · 실패 (\d+)/.exec(x.out);
  ok(x.code === 0 && m && Number(m[2]) === 0, 'alab-link-server-test.js (링크 고침 15개를 얹은 기본 글, 판 5 규칙): ' + lastLine(x.out) + (x.code ? '\n' + x.out.split('\n').filter(l => /X 실패/.test(l)).slice(0, 6).join('\n') : ''));
} finally { fs.rmSync(D1, { recursive: true, force: true }); fs.rmSync(D2, { recursive: true, force: true }); }

console.log('\n통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
