#!/usr/bin/env node
/* gallery-manage-test.js — Code.gs 「에이랩 관리자 수정」 절(galleryManage… 동작)을 Node 에서 시험해요.
 * tools/gallery-server-test.js 의 가짜 구글 서비스·GitHub 틀(makeEnv)을 그대로 빌려 써요(그 파일은 건드리지 않아요).
 * 실행: node tools/gallery-manage-test.js   (모두 통과하면 종료 코드 0)
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, 'gallery-server-test.js'), 'utf8').replace(/^#!.*\n/, '');
const head = src.slice(0, src.indexOf('/* ───── 시험 틀'));
const makeEnv = new Function('require', '__dirname', head + '\nreturn makeEnv;')(require, __dirname);

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  X 실패: ' + m); } };
const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); ok(A === B, m + '  (기대 ' + B + ' / 실제 ' + A + ')'); };
const section = t => console.log('\n■ ' + t);
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const GOOD = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>시험 프로그램</title></head><body><button id="b">누르기</button><script>var n=0;document.getElementById("b").onclick=function(){n++;this.textContent=n;};</script></body></html>';
const GOOD2 = GOOD.replace('누르기', '눌러요');
const JPEG = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.alloc(300, 1)]).toString('base64');
const PNG = 'data:image/png;base64,' + Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), Buffer.alloc(100, 2)]).toString('base64');
const ID = 'g-20261205-001', LID = 'l-math-playground', LID2 = 'l-animal-sound', P = 'https://viceom81.github.io/';

function env() {
  const E = makeEnv();
  E.props.ADMIN_PIN = '987654'; E.props.GH_TOKEN = E.gh.token;
  // 기본 틀의 캐시·시간 도구에 없는 것(getAll·sleep: 비밀번호 문지기가 써요)을 보태요
  const baseCache = E.ctx.CacheService.getScriptCache;
  E.ctx.CacheService.getScriptCache = () => { const c = baseCache(); c.getAll = ks => { const o = {}; ks.forEach(k => { const v = c.get(k); if (v != null) o[k] = v; }); return o; }; return c; };
  E.ctx.Utilities.sleep = () => {};
  // 폴더 목록(GET contents/<dir>)을 흉내: 그 아래 파일이 있으면 배열을 줘요
  const orig = E.ctx.UrlFetchApp.fetch;
  E.ctx.UrlFetchApp.fetch = (url, opt) => {
    const m = /^https:\/\/api\.github\.com\/repos\/viceom81\/jm-gallery\/contents\/(.*)$/.exec(url);
    if (m && (!opt.method || opt.method === 'GET')) {
      const p = decodeURIComponent(m[1]);
      if (!E.gh.files[p]) {
        const kids = Object.keys(E.gh.files).filter(k => k.startsWith(p + '/') && k.indexOf('/', p.length + 1) < 0);
        if (kids.length) { E.gh.calls.push({ method: 'GET', path: p, auth: (opt.headers || {}).Authorization }); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(kids.map(k => ({ name: k.split('/').pop(), size: Buffer.from(E.gh.files[k].b64, 'base64').length, sha: E.gh.files[k].sha }))), getHeaders: () => ({}) }; }
      }
    }
    return orig(url, opt);
  };
  const put = (p, text) => { E.gh.files[p] = { b64: Buffer.from(text, 'utf8').toString('base64'), sha: 'sha' + (++E.gh.seq) }; };
  const app = { id: ID, title: '시험 프로그램', desc: '시험용', how: '숫자를 눌러요', author: '시OO', authorShown: true, subjects: ['study', 'math'], grades: ['전학년'], level: ['기본교육과정'], tags: [], file: 'apps/' + ID + '/app.html.txt', thumb: '', bytes: Buffer.byteLength(GOOD), sha256: sha256(GOOD), version: 1, created: '2026-12-05', updated: '2026-12-05', status: 'published', sources: '', checks: { warn: [], block: [] }, approvedBy: '관리자' };
  const links = [
    { id: LID, title: '수학 놀이터', desc: '수학 활동 모음', author: '지구별 선생님', subject: 'math', grade: '전학년', level: '기본교육과정', thumb: 'link-thumbs/math-playground.jpg', url: P + 'math-playground/', tags: ['수'] },
    { id: LID2, title: '동물 소리 퀴즈', desc: '듣고 고르기', author: '지구별 선생님', subject: 'science', grade: '초1~2', thumb: 'link-thumbs/animal.jpg', url: P + 'animal-sound/', tags: [] }
  ];
  put('index.json', JSON.stringify({ v: 1, updated: 'x', apps: [app, { ...app, id: 'g-20261205-002', title: '손으로 넣은 것' }] }));
  put('links.json', JSON.stringify({ v: 1, links }));
  put('apps/' + ID + '/app.html.txt', GOOD); put('apps/g-20261205-002/app.html.txt', GOOD);
  put('link-thumbs/math-playground.jpg', 'x'); put('link-thumbs/animal.jpg', 'y');
  const login = E.post({ action: 'msgLogin', pin: '987654', label: '지구별' });
  E.atk = login.atk;
  // 접수 시트에도 한 줄(승인된 것) — 업로드 프로그램은 시트 줄이 있을 수도, 없을 수도 있어요
  E.sheets['갤러리접수'] || E.ctx.galSh_();
  E.ctx.galSh_().appendRow([ID, '2026-12-05T07:00:00+09:00', '시OO', 'dev1', '시험 프로그램', '시험용', '숫자를 눌러요', '["study","math"]', '["전학년"]', '["기본교육과정"]', '[]', '', 'Y', app.bytes, app.sha256, '', '{}', '', '게시', '', '관리자', '', 'c1', 1, 2, '']);
  E.idx = () => JSON.parse(Buffer.from(E.gh.files['index.json'].b64, 'base64').toString('utf8'));
  E.lnk = () => JSON.parse(Buffer.from(E.gh.files['links.json'].b64, 'base64').toString('utf8'));
  E.file = p => E.gh.files[p] ? Buffer.from(E.gh.files[p].b64, 'base64').toString('utf8') : null;
  E.m = (action, o) => E.post({ action, atk: E.atk, ...o });
  return E;
}
const allResp = [];
const call = (E, a, o) => { const r = E.m(a, o); allResp.push(JSON.stringify(r)); return r; };

/* ═════ 0. 열쇠 없이는 아무것도 ═════ */
section('관리자 열쇠가 없으면 모든 수정 동작이 막혀요');
let E = env();
['List', 'GetCode', 'History', 'EditMeta', 'EditCode', 'Restore', 'EditLink', 'Hide', 'Delete'].forEach(n => {
  const r = E.post({ action: 'galleryManage' + n, id: ID, meta: { title: 'x' }, html: b64(GOOD2), baseSha: 'a'.repeat(64), name: '20261205-010101-v1.html.txt' });
  eq([r.ok, r.error], [false, 'auth'], n + ': 열쇠 없음 → auth');
  const r2 = E.post({ action: 'galleryManage' + n, atk: 'z'.repeat(48), id: ID });
  eq([r2.ok, r2.error], [false, 'auth'], n + ': 틀린 열쇠 → auth');
});
ok(Object.keys(E.gh.files).length === 6 && E.gh.calls.filter(c => c.method !== 'GET').length === 0, '거절된 요청은 GitHub 에 쓰지 않았어요');

/* ═════ 1. 목록 ═════ */
section('목록(GitHub 에서 바로 읽어요)');
let r = call(E, 'galleryManageList', {});
ok(r.ok && r.apps.length === 2 && r.links.length === 2 && r.limits.maxBytes === 512000 && r.repo === 'viceom81/jm-gallery', '앱·카드·한도');
E.props.GH_TOKEN = ''; delete E.props.GH_TOKEN;
r = E.m('galleryManageList', {}); eq([r.ok, r.error], [false, 'ghtoken'], '토큰이 없으면 ghtoken');
E.props.GH_TOKEN = E.gh.token;

/* ═════ 2. 글 고치기 ═════ */
section('정보 고치기(제목·설명·사용법·교과·학년·수준·태그·작성자 표시)');
r = call(E, 'galleryManageEditMeta', { id: ID, meta: { title: '시험 프로그램 고침', desc: '숫자를 눌러 세요', how: '1. 눌러요\n2. 세요', sources: '직접 만듦', subjects: ['math'], grades: ['초3~4'], level: ['기본교육과정'], tags: ['수', '세기'], authorShown: false } });
ok(r.ok && r.changed.indexOf('title') >= 0 && r.changed.indexOf('authorShown') >= 0, '수정 성공: ' + JSON.stringify(r.changed));
let a = E.idx().apps[0];
ok(a.title === '시험 프로그램 고침' && a.how === '1. 눌러요\n2. 세요' && a.subjects[0] === 'math' && a.grades[0] === '초3~4' && a.tags.join() === '수,세기' && a.author === '' && a.authorShown === false, 'index.json 반영 + 이름 숨김(author 비움)');
ok(E.idx().apps[1].title === '손으로 넣은 것', '다른 칸은 그대로');
const row = E.ctx.galRowBy_(ID); ok(row.title === '시험 프로그램 고침' && row.showName === false && row.subjects[0] === 'math', '시트 접수 줄도 맞춰요');
r = call(E, 'galleryManageEditMeta', { id: ID, meta: { title: '시험 프로그램 고침', desc: '숫자를 눌러 세요', how: '', subjects: ['math'], grades: ['초3~4'], level: ['기본교육과정'], tags: [], authorShown: true } });
a = E.idx().apps[0]; ok(r.ok && a.authorShown === true && a.author === '시OO', '이름 표시를 다시 켜면 접수 줄의 이름을 가져와요');
r = call(E, 'galleryManageEditMeta', { id: 'g-20261205-002', meta: { title: '손 고침', subjects: [], grades: [], authorShown: true } });
ok(r.ok && E.idx().apps[1].title === '손 고침', '시트 줄이 없는 칸도 고쳐져요');
for (const [bad, why] of [[{ title: '' }, '제목 없음'], [{ title: 'ㄱ'.repeat(31) }, '제목 31자'], [{ title: 'a', desc: 'ㄱ'.repeat(121) }, '설명 121자'], [{ title: 'a', how: 'ㄱ'.repeat(301) }, '사용법 301자']]) {
  const x = E.m('galleryManageEditMeta', { id: ID, meta: bad }); eq([x.ok, x.error], [false, 'bad'], why + ' 거절');
}
r = E.m('galleryManageEditMeta', { id: 'g-nope-1', meta: { title: 'a' } }); eq([r.ok, r.error], [false, 'none'], '없는 번호는 none');
r = E.m('galleryManageEditMeta', { id: '../x', meta: { title: 'a' } }); eq([r.ok, r.error], [false, 'bad'], '번호 모양이 틀리면 bad');
r = call(E, 'galleryManageEditMeta', { id: ID, meta: { title: '<b>태그</b>=1+2', desc: '=SUM(1)', subjects: ['math'], grades: ['초3~4'], authorShown: true } });
a = E.idx().apps[0]; ok(r.ok && a.title.indexOf('<') < 0 && E.sheets['갤러리접수'].d[1][5] === "'=SUM(1)", '꺾쇠 무력화·시트 수식 막음: ' + a.title + ' / ' + E.sheets['갤러리접수'].d[1][5]);
r = call(E, 'galleryManageEditMeta', { id: ID, meta: { title: '시험 프로그램 고침', desc: '숫자', subjects: ['math'], grades: ['초3~4'], authorShown: true } });

section('대표 그림 바꾸기');
r = call(E, 'galleryManageEditMeta', { id: ID, meta: { title: '시험 프로그램 고침', subjects: ['math'], grades: ['초3~4'], authorShown: true }, thumb: { kind: 'image', data: JPEG } });
ok(r.ok && E.idx().apps[0].thumb === 'apps/' + ID + '/thumb.jpg' && E.file('apps/' + ID + '/thumb.jpg') !== null, 'JPEG 그림 저장');
r = call(E, 'galleryManageEditMeta', { id: ID, meta: { title: '시험 프로그램 고침', subjects: ['math'], grades: ['초3~4'], authorShown: true }, thumb: { kind: 'preset', key: 'num' } });
ok(r.ok && E.idx().apps[0].thumb === 'preset:num' && E.file('apps/' + ID + '/thumb.jpg') === null, '기본 그림으로 바꾸면 옛 그림 파일을 지워요');
r = E.m('galleryManageEditMeta', { id: ID, meta: { title: 'a' }, thumb: { kind: 'preset', key: 'nope' } }); eq([r.ok, r.error], [false, 'bad'], '모르는 기본 그림 거절');
r = E.m('galleryManageEditMeta', { id: ID, meta: { title: 'a' }, thumb: { kind: 'image', data: 'data:image/jpeg;base64,AAAA' } }); eq([r.ok, r.error], [false, 'bad'], '깨진 그림 거절');
r = call(E, 'galleryManageEditMeta', { id: ID, meta: { title: '시험 프로그램 고침', subjects: ['math'], grades: ['초3~4'], authorShown: true }, thumb: null });
ok(r.ok && E.idx().apps[0].thumb === '', 'thumb:null → 그림 없음');

/* ═════ 3. 코드 고치기 ═════ */
section('코드 고치기(자동 점검·백업·버전)');
const sha0 = sha256(GOOD);
r = call(E, 'galleryManageGetCode', { id: ID });
ok(r.ok && Buffer.from(r.html, 'base64').toString('utf8') === GOOD && r.sha === sha0, '코드 불러오기(sha 포함)');
r = call(E, 'galleryManageEditCode', { id: ID, html: b64(GOOD.replace('var n=0;', 'eval("1");')), baseSha: sha0 });
ok(r.ok === false && r.error === 'block' && r.checks.block.some(x => x.id === 'C-eval'), '막기 점검(eval)에 걸리면 저장 안 해요');
ok(E.file('apps/' + ID + '/app.html.txt') === GOOD && !Object.keys(E.gh.files).some(k => k.indexOf('/history/') >= 0), '걸렸을 때 파일·백업 모두 그대로');
r = E.m('galleryManageEditCode', { id: ID, html: b64(GOOD2), baseSha: 'f'.repeat(64) }); eq([r.ok, r.error], [false, 'stale'], '다른 곳에서 먼저 고쳤으면 stale');
r = E.m('galleryManageEditCode', { id: ID, html: b64(GOOD2) }); eq([r.ok, r.error], [false, 'stale'], 'baseSha 가 없으면 stale');
r = E.m('galleryManageEditCode', { id: ID, html: b64(GOOD), baseSha: sha0 }); eq([r.ok, r.error], [false, 'same'], '같은 내용이면 same');
r = E.m('galleryManageEditCode', { id: ID, html: '', baseSha: sha0 }); eq([r.ok, r.error], [false, 'bad'], '빈 코드 거절');
r = E.m('galleryManageEditCode', { id: ID, html: 'not base64!!', baseSha: sha0 }); eq([r.ok, r.error], [false, 'bad'], 'base64 아니면 거절');
const big = GOOD.replace('<button', '<!--' + 'x'.repeat(520000) + '--><button');
r = E.m('galleryManageEditCode', { id: ID, html: b64(big), baseSha: sha0 }); eq([r.ok, r.error], [false, 'size'], '500KB 넘으면 size');
r = E.m('galleryManageEditCode', { id: ID, html: b64('hello'), baseSha: sha0 }); ok(r.ok === false && r.error === 'block' && r.checks.block.some(x => x.id === 'C-type'), 'HTML 이 아니면 C-type 으로 막혀요');
r = call(E, 'galleryManageEditCode', { id: ID, html: b64(GOOD2), baseSha: sha0 });
ok(r.ok && r.version === 2 && r.sha === sha256(GOOD2) && r.bytes === Buffer.byteLength(GOOD2) && /^\d{8}-\d{6}-v1\.html\.txt$/.test(r.backup), '저장 성공 → v2, 백업 이름 ' + r.backup);
ok(E.file('apps/' + ID + '/app.html.txt') === GOOD2 && E.file('apps/' + ID + '/history/' + r.backup) === GOOD, '새 파일 + 옛 파일 백업');
a = E.idx().apps[0]; ok(a.version === 2 && a.sha256 === sha256(GOOD2) && a.bytes === Buffer.byteLength(GOOD2) && a.updated === E.ctx.Utilities.formatDate(new Date(), 'x', 'yyyy-MM-dd'), 'index.json 의 sha·크기·버전');
ok(E.ctx.galRowBy_(ID).ver === '2' || E.ctx.galRowBy_(ID).ver === 2, '시트 줄의 버전도 맞춰요');
const BK1 = r.backup;
r = call(E, 'galleryManageEditCode', { id: ID, html: b64(GOOD2.replace('눌러요', '눌러 봐요')), baseSha: sha256(GOOD2) });
ok(r.ok && r.version === 3, '두 번째 수정 → v3');
r = call(E, 'galleryManageHistory', { id: ID });
ok(r.ok && r.items.length >= 1 && r.items.every(x => /^\d{8}-\d{6}-v\d+\.html\.txt$/.test(x.name) && x.ver >= 1 && x.bytes > 0), '이전 버전 목록: ' + JSON.stringify(r.items.map(x => x.name + ':' + x.ver)));
const hnames = r.items.map(x => x.name);
r = E.m('galleryManageHistory', { id: 'g-20261205-002' }); ok(r.ok && r.items.length === 0, '백업이 없으면 빈 목록');
r = call(E, 'galleryManageGetCode', { id: ID, hist: BK1 });
ok(r.ok && Buffer.from(r.html, 'base64').toString('utf8') === GOOD, '옛 버전 내용 불러오기');
r = E.m('galleryManageGetCode', { id: ID, hist: '../../index.json' }); eq([r.ok, r.error], [false, 'bad'], 'hist 이름에 경로 못 넣어요');

section('이전 버전으로 되돌리기');
const cur3 = E.file('apps/' + ID + '/app.html.txt');
r = call(E, 'galleryManageRestore', { id: ID, name: BK1 });
ok(r.ok && r.version === 4 && E.file('apps/' + ID + '/app.html.txt') === GOOD, '되돌리기 → 내용은 옛 버전, 번호는 v4');
ok(Object.keys(E.gh.files).some(k => k.indexOf('/history/') >= 0 && E.file(k) === cur3), '되돌리기 전 현재 파일도 백업');
r = E.m('galleryManageRestore', { id: ID, name: 'x.html.txt' }); eq([r.ok, r.error], [false, 'bad'], '이름 모양이 틀리면 bad');
r = E.m('galleryManageRestore', { id: ID, name: '20990101-000000-v9.html.txt' }); eq([r.ok, r.error], [false, 'none'], '없는 옛 버전은 none');
r = E.m('galleryManageRestore', { id: ID, name: BK1 }); eq([r.ok, r.error], [false, 'same'], '지금과 같은 버전이면 same');
// 막히는 옛 버전은 되돌릴 수 없어요
E.gh.files['apps/' + ID + '/history/20260101-000000-v1.html.txt'] = { b64: b64(GOOD.replace('var n=0;', 'eval("1");')), sha: 'shaX' };
r = E.m('galleryManageRestore', { id: ID, name: '20260101-000000-v1.html.txt' }); ok(r.ok === false && r.error === 'block', '지금 규칙에 막히는 옛 버전은 되돌릴 수 없어요');
// 백업 30개 한도
const E3 = env(); let cur = GOOD, ver = 1, tick = 0;
vm.runInContext('galmStamp_ = function () { return "20261205-" + ("000000" + (' + 100000 + ' + (globalThis.__t = (globalThis.__t || 0) + 1))).slice(-6); }', E3.ctx);
for (let i = 0; i < 34; i++) { const nxt = GOOD.replace('누르기', '눌러요' + i); const x = E3.m('galleryManageEditCode', { id: ID, html: b64(nxt), baseSha: sha256(cur) }); if (!x.ok) { ok(false, '반복 수정 실패 ' + JSON.stringify(x)); break; } cur = nxt; ver++; E3.ctx.Utilities.formatDate; E3.gh.files; // 같은 초 이름 겹침 방지
  const keys = Object.keys(E3.gh.files).filter(k => k.indexOf('/history/') >= 0); if (keys.length) { /* 시험은 시계가 같은 초라 이름이 같을 수 있어요 */ } }
const nh = Object.keys(E3.gh.files).filter(k => k.indexOf(ID + '/history/') >= 0);
ok(nh.length === 30 && E3.m('galleryManageHistory', { id: ID }).items.length === 30, '백업은 30개까지만 남겨요(' + nh.length + ')');

/* ═════ 4. 바깥 카드 ═════ */
section('바깥 카드(links.json) 고치기 · url 화이트리스트');
r = call(E, 'galleryManageEditLink', { id: LID, link: { title: '수학 놀이터 2', desc: '고친 설명', author: '지구별 선생님', subjects: ['math', 'study'], grades: ['초3~4', '초5~6'], level: ['기본교육과정'], tags: ['수'], url: P + 'math-playground/index.html' } });
ok(r.ok, '카드 수정 성공 ' + JSON.stringify(r));
let l = E.lnk().links[0];
ok(l.title === '수학 놀이터 2' && l.url === P + 'math-playground/index.html' && l.subjects.join() === 'math,study' && l.grades.join() === '초3~4,초5~6' && l.id === LID && l.thumb === 'link-thumbs/math-playground.jpg' && l.subject === undefined && l.grade === undefined, 'links.json 반영(옛 subject/grade 는 subjects/grades 로)');
ok(E.lnk().links[1].title === '동물 소리 퀴즈' && E.lnk().links[1].subject === 'science', '다른 카드는 그대로');
for (const u of ['https://evil.com/', 'http://viceom81.github.io/x/', 'https://viceom81.github.io.evil.com/x', 'https://viceom81.github.io@evil.com/x', 'https://viceom81.github.io:8080/x', 'javascript:alert(1)', P + 'a b', P + 'a"onload=x', P + '<script>', '', P + '\\evil', P + '@evil.com/x', P + 'x'.repeat(300)]) {
  const x = E.m('galleryManageEditLink', { id: LID, link: { title: 'a', url: u } }); eq([x.ok, x.error], [false, 'url'], 'url 거절: ' + u.slice(0, 50));
}
ok(E.lnk().links[0].url === P + 'math-playground/index.html', '거절된 요청은 links.json 을 바꾸지 않았어요');
r = E.m('galleryManageEditLink', { id: LID, link: { title: '', url: P + 'a/' } }); eq([r.ok, r.error], [false, 'bad'], '제목 없음 거절');
r = E.m('galleryManageEditLink', { id: 'l-nope', link: { title: 'a', url: P + 'a/' } }); eq([r.ok, r.error], [false, 'none'], '없는 카드 none');
r = call(E, 'galleryManageEditLink', { id: LID, link: { title: '수학 놀이터 2', url: P + 'math-playground/', subjects: ['엉뚱'], grades: ['x'] } });
l = E.lnk().links[0]; ok(r.ok && l.subjects[0] === 'study' && l.grades[0] === '전학년', '모르는 교과·학년은 기타·전 학년');
r = call(E, 'galleryManageEditLink', { id: LID, link: { title: '수학 놀이터 2', url: P + 'math-playground/' }, thumb: { kind: 'image', data: PNG } });
l = E.lnk().links[0]; ok(r.ok && l.thumb === 'link-thumbs/' + LID + '.png' && E.file('link-thumbs/' + LID + '.png') !== null && E.file('link-thumbs/math-playground.jpg') === null, '카드 그림 바꾸기(옛 그림은 다른 카드가 안 쓰면 지워요)');
r = E.m('galleryManageEditLink', { id: LID, link: { title: 'a', url: P + 'a/' }, thumb: { kind: 'preset', key: 'num' } }); eq([r.ok, r.error], [false, 'bad'], '카드는 기본 그림 대신 그림 파일만');

/* ═════ 5. 숨기기 / 나타내기 ═════ */
section('숨기기·나타내기(업로드·바깥 카드 모두)');
r = call(E, 'galleryManageHide', { id: ID, hide: true });
ok(r.ok && r.hidden === true && E.idx().apps[0].status === 'hidden' && E.ctx.galRowBy_(ID).status === '비공개', '업로드 숨김: index.json·시트 모두');
ok(E.post({ action: 'galleryBlocklist' }).ids.indexOf(ID) >= 0, '숨기면 차단 목록에 바로 올라가요');
r = call(E, 'galleryManageList', {}); ok(r.apps.find(x => x.id === ID).status === 'hidden', '숨겨도 관리자 목록에는 남아요');
r = call(E, 'galleryManageHide', { id: ID, hide: false });
ok(r.ok && E.idx().apps[0].status === 'published' && E.ctx.galRowBy_(ID).status === '게시' && E.post({ action: 'galleryBlocklist' }).ids.indexOf(ID) < 0, '나타내기: 다시 published·차단 목록에서 빠짐');
r = call(E, 'galleryManageHide', { id: LID2, hide: true });
ok(r.ok && E.lnk().links[1].status === 'hidden' && E.lnk().links[1].subject === 'science', '바깥 카드 숨김(다른 칸은 그대로)');
ok(E.post({ action: 'galleryBlocklist' }).ids.indexOf(LID2) >= 0, '바깥 카드도 차단 목록에 바로');
r = call(E, 'galleryManageList', {}); ok(r.links.find(x => x.id === LID2).status === 'hidden' && r.hidden.indexOf(LID2) >= 0, '숨긴 바깥 카드도 관리자 목록에 남아요');
r = call(E, 'galleryManageHide', { id: LID2, hide: false }); ok(r.ok && E.lnk().links[1].status === 'published' && E.post({ action: 'galleryBlocklist' }).ids.indexOf(LID2) < 0, '바깥 카드 나타내기');
r = E.m('galleryManageHide', { id: 'g-nope-1', hide: true }); eq([r.ok, r.error], [false, 'none'], '없는 번호 none');
r = call(E, 'galleryManageHide', { id: 'g-20261205-002', hide: true }); ok(r.ok && E.idx().apps[1].status === 'hidden', '시트 줄이 없는 업로드 칸도 숨겨져요');
// 기존 galleryHide 와 같이 써도 서로 깨지지 않아요
r = E.m('galleryHide', { id: ID, hide: true }); ok(r.ok && E.idx().apps[0].status === 'hidden', '기존 galleryHide 도 그대로 동작');
r = call(E, 'galleryManageHide', { id: ID, hide: false }); ok(r.ok && E.idx().apps[0].status === 'published', '기존 숨김 → 새 나타내기');

/* ═════ 6. 삭제 ═════ */
section('삭제');
r = call(E, 'galleryManageDelete', { id: ID });
ok(r.ok && !E.idx().apps.some(x => x.id === ID) && E.file('apps/' + ID + '/app.html.txt') === null && !Object.keys(E.gh.files).some(k => k.indexOf('apps/' + ID + '/') === 0) && E.ctx.galRowBy_(ID).status === '삭제', '업로드 삭제: index·파일·백업·시트 상태');
r = call(E, 'galleryManageDelete', { id: LID2 });
ok(r.ok && !E.lnk().links.some(x => x.id === LID2) && E.file('link-thumbs/animal.jpg') === null && E.lnk().links.length === 1, '바깥 카드 삭제(그림도)');
r = E.m('galleryManageDelete', { id: LID2 }); eq([r.ok, r.error], [false, 'none'], '이미 지운 것은 none');

/* ═════ 7. 감사 기록·비밀 ═════ */
section('감사 기록과 비밀');
const log = E.sheets['갤러리수정기록'];
ok(log && log.d.length > 10, '수정 기록 시트가 생겼어요(' + (log && log.d.length) + '줄)');
const ops = log.d.slice(1).map(x => x[2]);
['정보 수정', '코드 수정', '옛 버전 되돌리기', '바깥 카드 수정', '숨기기', '나타내기', '삭제'].forEach(o => ok(ops.indexOf(o) >= 0, '기록 동작: ' + o));
ok(log.d.slice(1).every(x => x[1] === '지구별' && /^\d{4}-\d\d-\d\dT/.test(x[0]) && x[3] && x[4]), '모든 줄에 처리자(로그인 이름표)·시각·대상·요약');
const logText = JSON.stringify(log.d);
ok(logText.indexOf('987654') < 0 && logText.indexOf(E.atk) < 0 && logText.indexOf(E.gh.token) < 0 && logText.indexOf('눌러 봐요') < 0, '기록에 PIN·열쇠·토큰·코드 내용이 없어요');
ok(allResp.every(t => t.indexOf(E.gh.token) < 0 && t.indexOf('987654') < 0 && t.indexOf(E.atk) < 0), '어떤 응답에도 토큰·PIN·열쇠가 없어요');
ok(E.gh.calls.every(c => c.auth === 'Bearer ' + E.gh.token), 'GitHub 는 토큰으로만 불렀어요(서버 안에서만)');

/* ═════ 8. 순수 함수 ═════ */
section('순수 함수');
const U = E.ctx;
const urlOk = s => vm.runInContext('galmUrlOk_(' + JSON.stringify(s) + ')', U);
ok(urlOk(P + 'a/') && urlOk(P) && urlOk(P + 'map/grade4-A1.html?x=1') && !urlOk('http://viceom81.github.io/a') && !urlOk(P + 'a\nb') && !urlOk(null) && !urlOk(5), 'galmUrlOk_');
const hp = s => vm.runInContext('galmHistParse_(' + JSON.stringify(s) + ')', U);
eq(hp('20261205-134501-v7.html.txt'), { at: '2026-12-05 13:45', ver: 7 }, 'galmHistParse_'); eq(hp('../x'), null, 'galmHistParse_ 나쁜 이름');
eq(vm.runInContext('galmHistName_("20261205-134501", 7)', U), '20261205-134501-v7.html.txt', 'galmHistName_');

/* ═════ 사용법 영상 칸(videoUrl · videoTitle · videoThumb) ═════ */
section('사용법 영상: 허용 호스트 검증 · 저장 · 기존 필드 보존 · 지우기 · 수정기록');
{
  const V = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing', YT = 'https://youtu.be/dQw4w9WgXcQ';
  const okU = s => vm.runInContext('galmVideoUrlOk_(' + JSON.stringify(s) + ')', U);
  ok(okU(V) && okU(YT) && okU('https://www.youtube.com/watch?v=abc') && okU('https://youtube.com/watch?v=abc') && okU(P + 'x/') && okU('https://DRIVE.google.com/file/d/abcdefghij/view'), 'galmVideoUrlOk_ 허용 호스트');
  for (const bad of ['http://drive.google.com/file/d/abcdefghij/view', 'javascript:alert(1)', 'https://evil.com/x', 'https://drive.google.com.evil.com/x', 'https://drive.google.com@evil.com/x', 'https://drive.google.com:8080/x', 'https://drive.google.com/a b', 'https://drive.google.com/a"b', 'https://drive.google.com/' + 'x'.repeat(300), '', null, 5, 'data:text/html,x', 'https://m.youtube.com/watch?v=abc'])
    ok(!okU(bad), 'galmVideoUrlOk_ 거절: ' + String(bad).slice(0, 40));
  const E2 = env(); const id = ID;
  const meta = (extra) => ({ title: '시험 프로그램', desc: '설명', subjects: ['math'], grades: ['초3~4'], authorShown: true, ...extra });
  // 영상 칸이 없는 저장은 기존 영상 칸을 건드리지 않아요
  let rr = call(E2, 'galleryManageEditMeta', { id, meta: meta({ videoUrl: V, videoTitle: '시험 프로그램 사용법', videoThumb: 'https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMnOp&sz=w800' }) });
  ok(rr.ok && rr.video === 1 && ['videoUrl', 'videoTitle', 'videoThumb'].every(k => rr.changed.includes(k)), '영상 저장 성공 + 서버가 video:1 로 알려요: ' + JSON.stringify(rr));
  let a2 = E2.idx().apps[0]; ok(a2.videoUrl === V && a2.videoTitle === '시험 프로그램 사용법' && a2.videoThumb.startsWith('https://drive.google.com/thumbnail') && a2.title === '시험 프로그램' && a2.file === 'apps/' + ID + '/app.html.txt' && a2.sha256, 'index.json 반영 + 기존 필드(file·sha256) 보존');
  ok(E2.idx().apps[1].videoUrl === undefined, '다른 카드에는 안 생겨요');
  rr = call(E2, 'galleryManageEditMeta', { id, meta: meta({ title: '글만 고침' }) });
  a2 = E2.idx().apps[0]; ok(rr.ok && a2.videoUrl === V && a2.videoTitle === '시험 프로그램 사용법' && !rr.changed.some(k => /^video/.test(k)), '영상 칸 없이 저장하면 영상은 그대로');
  const row2 = E2.ctx.galRowBy_(id); ok(row2.video && row2.video.u === V && row2.video.t === '시험 프로그램 사용법', '접수 시트 「사용법영상」 열에도 기록(27번째 칸이 자동으로 생겨요)');
  rr = call(E2, 'galleryManageEditMeta', { id, meta: meta({ videoUrl: YT, videoTitle: '' }) });
  a2 = E2.idx().apps[0]; ok(rr.ok && a2.videoUrl === YT && a2.videoTitle === undefined && a2.videoThumb === undefined, '유튜브로 바꾸고 제목·이미지를 비우면 그 칸은 지워져요');
  for (const [why, vm2] of [['허용 밖 호스트', { videoUrl: 'https://evil.com/a.mp4' }], ['javascript:', { videoUrl: 'javascript:alert(1)' }], ['http', { videoUrl: 'http://drive.google.com/file/d/abcdefghij/view' }], ['너무 긴 제목', { videoUrl: V, videoTitle: 'ㄱ'.repeat(41) }], ['허용 밖 이미지 주소', { videoUrl: V, videoThumb: 'https://evil.com/x.jpg' }], ['긴 주소', { videoUrl: 'https://drive.google.com/' + 'x'.repeat(300) }]]) {
    const x = E2.m('galleryManageEditMeta', { id, meta: meta(vm2) }); ok(!x.ok && /^(video|bad)$/.test(x.error), why + ' 거절 → ' + x.error);
  }
  a2 = E2.idx().apps[0]; ok(a2.videoUrl === YT, '거절된 요청은 저장소를 안 바꿔요');
  rr = call(E2, 'galleryManageEditMeta', { id, meta: meta({ videoUrl: '' }) });
  a2 = E2.idx().apps[0]; ok(rr.ok && a2.videoUrl === undefined && a2.videoTitle === undefined && !('videoUrl' in a2), '주소를 비우면 영상 칸이 지워져요');
  const logRows = E2.sheets['갤러리수정기록'] ? E2.sheets['갤러리수정기록'].d || [] : null;
  const logTxt = JSON.stringify(E2.sheets['갤러리수정기록'] || {}); ok(/영상 drive\.google\.com/.test(logTxt) && /영상 지움/.test(logTxt) && !logTxt.includes('1AbCdEfGhIjKlMnOp'), '수정기록 시트에 영상 호스트만 남고 주소 원문은 없어요');
  // 바깥 카드
  rr = call(E2, 'galleryManageEditLink', { id: LID, link: { title: '수학 놀이터', desc: '설명', author: '지구별 선생님', subjects: ['math'], grades: ['전학년'], level: ['기본교육과정'], tags: ['수'], url: P + 'math-playground/', videoUrl: V, videoTitle: '놀이터 사용법' } });
  let l2 = E2.lnk().links[0]; ok(rr.ok && rr.video === 1 && l2.videoUrl === V && l2.videoTitle === '놀이터 사용법' && l2.thumb === 'link-thumbs/math-playground.jpg' && l2.id === LID, '바깥 카드 영상 저장 + 기존 필드(thumb) 보존');
  rr = call(E2, 'galleryManageEditLink', { id: LID, link: { title: '수학 놀이터 둘', url: P + 'math-playground/', subjects: ['math'], grades: ['전학년'] } });
  l2 = E2.lnk().links[0]; ok(rr.ok && l2.videoUrl === V && l2.title === '수학 놀이터 둘', '영상 칸 없이 저장하면 영상은 그대로');
  rr = E2.m('galleryManageEditLink', { id: LID, link: { title: 'a', url: P + 'a/', videoUrl: 'https://evil.com/x' } }); ok(!rr.ok && rr.error === 'video', '바깥 카드도 허용 밖 호스트는 거절');
  rr = call(E2, 'galleryManageEditLink', { id: LID, link: { title: '수학 놀이터 둘', url: P + 'math-playground/', subjects: ['math'], grades: ['전학년'], videoUrl: '' } });
  l2 = E2.lnk().links[0]; ok(rr.ok && !('videoUrl' in l2) && !('videoTitle' in l2) && !('videoThumb' in l2), '바깥 카드 영상 지우기');
  // 올리기 → 접수 줄 → 승인 때 index 칸
  const mm = vm.runInContext('galMeta_(' + JSON.stringify({ title: 't', desc: 'd', videoUrl: V, videoTitle: '제목' }) + ', {maxTitle:30,maxDesc:120,maxHow:300,maxSources:100})', U);
  ok(mm.video && mm.video.url === V && mm.video.title === '제목', 'galMeta_(올리기)가 영상을 받아요');
  eq(vm.runInContext('galMeta_({title:"t"}, {maxTitle:30,maxDesc:120,maxHow:300,maxSources:100}).video', U), null, '영상 칸이 없으면 video=null');
  let thrown = ''; try { vm.runInContext('galMeta_({title:"t",videoUrl:"https://evil.com/x"}, {maxTitle:30,maxDesc:120,maxHow:300,maxSources:100})', U); } catch (e) { thrown = e.code; } eq(thrown, 'video', 'galMeta_ 허용 밖 주소는 video 오류');
  const ent = vm.runInContext('galIndexVideo_({id:"x"}, {video:{u:' + JSON.stringify(V) + ',t:"제목",h:""}})', U); ok(ent.videoUrl === V && ent.videoTitle === '제목' && !('videoThumb' in ent), 'galIndexVideo_ 승인 때 index 칸으로');
  ok(!('videoUrl' in vm.runInContext('galIndexVideo_({id:"x"}, {video:{u:"https://evil.com/x",t:""}})', U)) && !('videoUrl' in vm.runInContext('galIndexVideo_({id:"x"}, {video:null})', U)), '시트에 손으로 넣은 나쁜 주소·빈 칸은 승인 때 무시');
  // 옛 시트(26칸)에 새 열이 자동으로 덧붙는지
  const E3b = env(); const sh = E3b.ctx.galSh_(); ok(typeof sh.getMaxColumns !== 'function' || sh.getMaxColumns() >= 27, '시트에 27번째 칸 확보');
}

/* ═════ 설명서 PDF 칸(manualUrl · manualTitle) ═════ */
section('설명서 PDF: 허용 호스트 검증 · 저장 · 기존 필드 보존 · 지우기 · 수정기록');
{
  const MV = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing', RAW = 'https://raw.githubusercontent.com/viceom81/jm-gallery/main/m.pdf';
  const okM = s => vm.runInContext('galmManualUrlOk_(' + JSON.stringify(s) + ')', U);
  ok(okM(MV) && okM(RAW) && okM(P + 'x/a.pdf') && okM('https://docs.google.com/document/d/abcdefghij/edit'), 'galmManualUrlOk_ 허용');
  for (const bad of ['http://drive.google.com/file/d/abcdefghij/view', 'javascript:alert(1)', 'https://evil.com/a.pdf', 'https://drive.google.com.evil.com/x', 'https://drive.google.com@evil.com/x', 'https://drive.google.com:8080/x', 'https://raw.githubusercontent.com/evil/x/a.pdf', 'https://raw.githubusercontent.com/viceom81/../evil/a.pdf', 'https://raw.githubusercontent.com/viceom81/%2e%2e/a.pdf', 'https://drive.google.com/a b', 'https://drive.google.com/a"b', 'https://drive.google.com/' + 'x'.repeat(300), '', null, 5, 'https://youtube.com/watch?v=abc'])
    ok(!okM(bad), 'galmManualUrlOk_ 거절: ' + String(bad).slice(0, 40));
  const E2 = env(); const id = ID;
  const meta = (extra) => ({ title: '시험 프로그램', desc: '설명', subjects: ['math'], grades: ['초3~4'], authorShown: true, ...extra });
  let rr = call(E2, 'galleryManageEditMeta', { id, meta: meta({ manualUrl: MV, manualTitle: '시험 프로그램 설명서' }) });
  ok(rr.ok && rr.manual === 1 && ['manualUrl', 'manualTitle'].every(k => rr.changed.includes(k)), '설명서 저장 성공 + 서버가 manual:1 로 알려요: ' + JSON.stringify(rr));
  let a2 = E2.idx().apps[0]; ok(a2.manualUrl === MV && a2.manualTitle === '시험 프로그램 설명서' && a2.title === '시험 프로그램' && a2.file === 'apps/' + ID + '/app.html.txt' && a2.sha256, 'index.json 반영 + 기존 필드 보존');
  ok(E2.idx().apps[1].manualUrl === undefined, '다른 카드에는 안 생겨요');
  rr = call(E2, 'galleryManageEditMeta', { id, meta: meta({ title: '글만 고침' }) });
  a2 = E2.idx().apps[0]; ok(rr.ok && a2.manualUrl === MV && !rr.changed.some(k => /^manual/.test(k)), '설명서 칸 없이 저장하면 그대로');
  const row2 = E2.ctx.galRowBy_(id); ok(row2.manual && row2.manual.u === MV && row2.manual.t === '시험 프로그램 설명서', '접수 시트 「설명서」 열에도 기록');
  rr = call(E2, 'galleryManageEditMeta', { id, meta: meta({ manualUrl: RAW, manualTitle: '' }) });
  a2 = E2.idx().apps[0]; ok(rr.ok && a2.manualUrl === RAW && a2.manualTitle === undefined, '바꾸고 이름을 비우면 이름 칸이 지워져요');
  for (const [why, mm] of [['허용 밖 호스트', { manualUrl: 'https://evil.com/a.pdf' }], ['javascript:', { manualUrl: 'javascript:alert(1)' }], ['http', { manualUrl: 'http://drive.google.com/file/d/abcdefghij/view' }], ['너무 긴 이름', { manualUrl: MV, manualTitle: 'ㄱ'.repeat(41) }], ['raw 다른 사용자', { manualUrl: 'https://raw.githubusercontent.com/evil/x/a.pdf' }], ['긴 주소', { manualUrl: 'https://drive.google.com/' + 'x'.repeat(300) }]]) {
    const x = E2.m('galleryManageEditMeta', { id, meta: meta(mm) }); ok(!x.ok && /^(manual|bad)$/.test(x.error), why + ' 거절 → ' + x.error);
  }
  a2 = E2.idx().apps[0]; ok(a2.manualUrl === RAW, '거절된 요청은 저장소를 안 바꿔요');
  rr = call(E2, 'galleryManageEditMeta', { id, meta: meta({ manualUrl: '' }) });
  a2 = E2.idx().apps[0]; ok(rr.ok && !('manualUrl' in a2) && !('manualTitle' in a2), '주소를 비우면 설명서 칸이 지워져요');
  const logTxt = JSON.stringify(E2.sheets['갤러리수정기록'] || {}); ok(/설명서 drive\.google\.com/.test(logTxt) && /설명서 지움/.test(logTxt) && !logTxt.includes('1AbCdEfGhIjKlMnOp'), '수정기록에 호스트만 남아요');
  rr = call(E2, 'galleryManageEditLink', { id: LID, link: { title: '수학 놀이터', desc: '설명', author: '지구별 선생님', subjects: ['math'], grades: ['전학년'], level: ['기본교육과정'], tags: ['수'], url: P + 'math-playground/', manualUrl: MV, manualTitle: '놀이터 설명서', videoUrl: '' } });
  let l2 = E2.lnk().links[0]; ok(rr.ok && rr.manual === 1 && l2.manualUrl === MV && l2.manualTitle === '놀이터 설명서' && l2.thumb === 'link-thumbs/math-playground.jpg', '바깥 카드 설명서 저장 + 기존 필드 보존');
  rr = call(E2, 'galleryManageEditLink', { id: LID, link: { title: '수학 놀이터 둘', url: P + 'math-playground/', subjects: ['math'], grades: ['전학년'] } });
  l2 = E2.lnk().links[0]; ok(rr.ok && l2.manualUrl === MV, '설명서 칸 없이 저장하면 그대로');
  rr = E2.m('galleryManageEditLink', { id: LID, link: { title: 'a', url: P + 'a/', manualUrl: 'https://evil.com/x' } }); ok(!rr.ok && rr.error === 'manual', '바깥 카드도 허용 밖 호스트는 거절');
  rr = call(E2, 'galleryManageEditLink', { id: LID, link: { title: '수학 놀이터 둘', url: P + 'math-playground/', subjects: ['math'], grades: ['전학년'], manualUrl: '' } });
  l2 = E2.lnk().links[0]; ok(rr.ok && !('manualUrl' in l2) && !('manualTitle' in l2), '바깥 카드 설명서 지우기');
  const mm2 = vm.runInContext('galMeta_(' + JSON.stringify({ title: 't', desc: 'd', manualUrl: MV, manualTitle: '제목' }) + ', {maxTitle:30,maxDesc:120,maxHow:300,maxSources:100})', U);
  ok(mm2.manual && mm2.manual.url === MV && mm2.manual.title === '제목', 'galMeta_(올리기)가 설명서를 받아요');
  eq(vm.runInContext('galMeta_({title:"t"}, {maxTitle:30,maxDesc:120,maxHow:300,maxSources:100}).manual', U), null, '설명서 칸이 없으면 manual=null');
  let thrown2 = ''; try { vm.runInContext('galMeta_({title:"t",manualUrl:"https://evil.com/x"}, {maxTitle:30,maxDesc:120,maxHow:300,maxSources:100})', U); } catch (e) { thrown2 = e.code; } eq(thrown2, 'manual', 'galMeta_ 허용 밖 주소는 manual 오류');
  const ent = vm.runInContext('galIndexManual_({id:"x"}, {manual:{u:' + JSON.stringify(MV) + ',t:"제목"}})', U); ok(ent.manualUrl === MV && ent.manualTitle === '제목', 'galIndexManual_ 승인 때 index 칸으로');
  ok(!('manualUrl' in vm.runInContext('galIndexManual_({id:"x"}, {manual:{u:"https://evil.com/x",t:""}})', U)) && !('manualUrl' in vm.runInContext('galIndexManual_({id:"x"}, {manual:null})', U)), '나쁜 주소·빈 칸은 승인 때 무시');
  const E3c = env(); const sh3 = E3c.ctx.galSh_(); ok(typeof sh3.getMaxColumns !== 'function' || sh3.getMaxColumns() >= 28, '시트에 28번째 칸 확보');
}

console.log('\n통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
