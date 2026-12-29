#!/usr/bin/env node
/* alab-deploy-build.js — 에이랩 서버 배포용 Code.gs 최종 통합본을 만들어요(라이브에 영향 0: docs/alab-deploy/ 에만 써요).
 *
 * 통합본 = 작업 폴더의 Code.gs(「여러 학교 공유」 변경 포함)
 *        + 기본 주의사항(GAL_DEFAULT_RAW)을 docs/alab-deploy/rules.json 글자 그대로로 교체(판 5, 「엄지현」 이름 없음)
 *        + docs/alab-link-server.md 의 「고침 15개」(tools/alab-link-server-test.js 의 EDITS)
 *        + 「링크 즉시 공개 + 사후 검토」 고침(이 파일의 EDITS_LIVE)
 * 실행: node tools/alab-deploy-build.js            → docs/alab-deploy/Code.gs 쓰기
 *       node tools/alab-deploy-build.js --check    → 지금 파일이 최신인지만 확인
 * 작업 폴더 Code.gs 에 이미 통합본이 들어가 있으면(배포 뒤) 아무것도 안 하고 알려 줘요.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const CODE_PATH = path.join(ROOT, 'weather/notices-backend/Code.gs');
const OUT_DIR = path.join(ROOT, 'docs/alab-deploy');
const { EDITS: EDITS_LINK } = require('./alab-link-server-test.js');

/* 링크 즉시 공개 + 사후 검토 — galUpload_ 안에서 접수 줄을 쓴 직후(같은 잠금 안) 자동으로 전시해요. */
const AUTOPUB_FN = String.raw`/** 링크 「즉시 공개 + 사후 검토」: 접수 줄을 쓴 직후(galUpload_ 의 잠금 안) 호출해요. 돌려주는 값: 지금 전시했으면 true.
 *  아래 중 하나라도 해당하면 전시하지 않고 줄을 「대기」로 그대로 둬요(화면에는 「관리자가 확인한 뒤 전시」로 안내 → 기존 승인 화면에서 처리):
 *   스크립트 속성 GAL_LINK_AUTO 가 off · 주소가 지금 규칙을 통과 못 함 · 제목·설명에 개인정보 모양(C-pii) 주의가 있음 · GitHub 토큰 없음/GitHub 오류.
 *  전시한 뒤에는 관리자가 「신고 건수」(galleryList 의 reports)를 보고 「내리기」(galleryHide)로 사후 검토해요. 내리면 GitHub index.json 의 status 가 hidden. */
function galAutoPublishLink_(o, R) {
  if (!o || o.kind !== 'link' || o.status !== GAL_ST.wait) return false;
  if (String(PropertiesService.getScriptProperties().getProperty('GAL_LINK_AUTO') || '').toLowerCase() === 'off') return false;
  if (galLinkProblem_(o.url, R.rules)) return false;                       // 화면을 믿지 않고 서버가 다시 검사
  if ((o.checks.warn || []).length || (o.checks.block || []).length) return false; // 개인정보 모양이 있으면 사람이 먼저 봐요
  var tok = galToken_(), thumbPath = galThumbPath_(o), tb64 = thumbPath ? galFileGet_(o.id, 'thumb') : '';
  if (tb64) galGhPut_(tok, thumbPath, tb64, '링크 ' + o.id + ' 대표 그림');
  var entry = galIndexManual_(galIndexVideo_(galIndexEntry_(o, R.rules, 'published', R.hash, tb64 ? thumbPath : ''), o), o);
  entry.checks = { warn: [], block: [] }; entry.approvedBy = '자동(바로 전시 · 사후 검토)';
  var commit = galIndexUpdate_(tok, function (idx) {
    idx.rulesVersion = R.version;
    var pos = -1; idx.apps.forEach(function (a, i) { if (a.id === o.id) pos = i; });
    if (pos >= 0) idx.apps[pos] = entry; else idx.apps.push(entry);
  }, '링크 ' + o.id + ' 바로 전시(사후 검토)');
  galSet_(o, { status: GAL_ST.pub, by: '자동(사후 검토)', byAt: galNow_(), commit: commit, reason: '' });
  galFileDrop_(o.id);
  return true;
}
`;
/* 2026-12-29: html 파일도 바로 전시하게 되면서 pub-var·pub-run·pub-ret 의 고친 글이 지금 Code.gs 와 같게 바뀌었어요(되돌리기로 옛 서버 모양을 만들 때 써요). */
const EDITS_LIVE = [
  { id: 'pub-var', where: 'galUpload_ — 바로 전시했는지 기억할 변수',
    find: "  var id, waitN = null, lock = LockService.getScriptLock();\n",
    repl: "  var id, waitN = null, pubNow = false, hold = [], lock = LockService.getScriptLock();\n" },
  { id: 'pub-run', where: 'galUpload_ — 접수 줄을 쓴 직후, 링크면 바로 전시 시도(실패하면 줄은 「대기」 그대로)',
    find: "    galBump_();\n    try { cache.put(kd,",
    repl: "    // 링크도 파일도: 바로 전시 + 사후 검토(안 되면 기존 승인 흐름)\n    try {\n      if (isLink) pubNow = galAutoPublishLink_(galRowBy_(id), R);\n      else { hold = galFileHold_(text, res, meta, rules); pubNow = !hold.length && galAutoPublishFile_(galRowBy_(id), R, b64); }\n    } catch (e) { pubNow = false; }\n    galBump_();\n    try { cache.put(kd," },
  { id: 'pub-ret', where: 'galUpload_ — 알림·응답: 바로 전시했으면 status:published',
    find: "  ntfEvent_('gal', meta.title, waitN); // 선생님 메일 알림(제목 앞 40자·숫자만, 10분 묶음 · 실패해도 접수는 그대로)\n  return { ok: true, id: id, status: 'pending', school: school, message: '올렸어요. 지구별 LAB 관리자가 확인한 뒤에 모든 학교 에이랩에 나와요.', checks: res, rev: galRev_() };\n",
    repl: "  ntfEvent_(pubNow ? 'pub' : 'gal', meta.title, pubNow ? waitN - 1 : waitN); // 선생님 메일 알림(제목 앞 40자·숫자만, 10분 묶음 · 실패해도 접수는 그대로). 바로 전시한 링크는 대기 수에 안 넣어요\n  if (pubNow) return { ok: true, id: id, status: 'published', school: school, message: '올렸어요. 바로 전시관에 걸렸어요. 관리자가 나중에 한 번 더 확인하고, 문제가 있으면 내려요.', checks: res, rev: galRev_() };\n  return { ok: true, id: id, status: 'pending', school: school, hold: hold, message: '올렸어요. ' + (hold.length ? '자동 점검에서 「' + hold.join('·') + '」이(가) 보여서, ' : '') + '지구별 LAB 관리자가 확인한 뒤에 모든 학교 에이랩에 나와요.', checks: res, rev: galRev_() };\n" },
  { id: 'rep-opt', where: 'galReport_ — 화면(gallery.js sendReport)이 보내는 모양(종류·메모 없이 reason:problem)도 받아요',
    find: "  var id = String(b.id == null ? '' : b.id), kind = String(b.kind == null ? '' : b.kind);\n  if (!/^[A-Za-z0-9_-]{3,64}$/.test(id)) throw userErr_('bad', '작품 번호가 맞지 않아요.');\n  if (GAL_REPORT_KINDS.indexOf(kind) < 0) throw userErr_('bad', '신고 종류를 골라 주세요.');\n  var note = noteLine_(String(b.note == null ? '' : b.note).replace(/\\n+/g, ' '), 100);\n",
    repl: "  var id = String(b.id == null ? '' : b.id), kind = String(b.kind == null ? '' : b.kind) || 'other'; // 종류를 안 보내는 화면(문제가 있어요 단추)은 「기타」\n  if (!/^[A-Za-z0-9_-]{3,64}$/.test(id)) throw userErr_('bad', '작품 번호가 맞지 않아요.');\n  if (GAL_REPORT_KINDS.indexOf(kind) < 0) throw userErr_('bad', '신고 종류를 골라 주세요.');\n  var noteRaw = String(b.note == null ? '' : b.note).replace(/\\n+/g, ' ').trim(), note = noteRaw ? noteLine_(noteRaw, 100) : ''; // 메모는 없어도 돼요\n" },
  { id: 'pub-fn', where: 'galAutoPublishLink_ 함수 — galMine_ 바로 위에 붙여 넣기',
    find: "function galMine_(b) {\n",
    repl: AUTOPUB_FN + "function galMine_(b) {\n" }
];
const EDITS_ALL = EDITS_LINK.concat(EDITS_LIVE);

function applyAll(src) {
  let out = src;
  for (const e of EDITS_ALL) {
    const n = out.split(e.find).length - 1;
    if (n !== 1) throw new Error('고침 「' + e.id + '」 의 찾을 글이 ' + n + '곳이에요(딱 1곳이어야 해요).');
    out = out.replace(e.find, () => e.repl);
  }
  return out;
}
/** 통합본에서 링크 고침을 거꾸로 풀어 「링크 고침 전」 글을 만들어요(시험에서 옛 서버 모양이 필요할 때). */
function revertAll(src) {
  let out = src;
  for (const e of EDITS_ALL.slice().reverse()) {
    const n = out.split(e.repl).length - 1;
    if (n !== 1) throw new Error('되돌리기 「' + e.id + '」 의 고친 글이 ' + n + '곳이에요(딱 1곳이어야 해요).');
    out = out.replace(e.repl, () => e.find);
  }
  return out;
}
/** 기본 주의사항(GAL_DEFAULT_RAW)을 규칙 파일 글자 그대로로 */
function withRules(src, rulesText) {
  const re = /^var GAL_DEFAULT_RAW = .*;$/m;
  if (!re.test(src)) throw new Error('GAL_DEFAULT_RAW 줄을 못 찾았어요.');
  return src.replace(re, () => 'var GAL_DEFAULT_RAW = ' + JSON.stringify(rulesText) + ';');
}
function build(baseSrc) {
  const rulesText = fs.readFileSync(path.join(OUT_DIR, 'rules.json'), 'utf8');
  return applyAll(withRules(baseSrc, rulesText));
}
module.exports = { EDITS_LIVE, EDITS_ALL, applyAll, revertAll, withRules, build, OUT_DIR };
if (require.main !== module) return;

const base = fs.readFileSync(CODE_PATH, 'utf8');
if (base.indexOf('galAutoPublishLink_') >= 0) { console.log('작업 폴더 Code.gs 에 이미 통합본이 들어 있어요(배포 뒤). 만들지 않아요.'); process.exit(0); }
const out = build(base);
new vm.Script(out, { filename: 'Code.gs(통합본)' }); // 문법 검사
const dest = path.join(OUT_DIR, 'Code.gs');
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(dest) ? fs.readFileSync(dest, 'utf8') : '';
  console.log(cur === out ? '최신이에요.' : '다시 만들어야 해요(node tools/alab-deploy-build.js).');
  process.exit(cur === out ? 0 : 1);
}
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(dest, out);
console.log('docs/alab-deploy/Code.gs 를 만들었어요(' + out.split('\n').length + '줄, 고침 ' + EDITS_ALL.length + '개).');
