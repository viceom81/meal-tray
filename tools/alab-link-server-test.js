#!/usr/bin/env node
/* alab-link-server-test.js — 에이랩 「링크(주소) 올리기」 서버 제안(docs/alab-link-server.md)을 시험해요.
 *
 * Code.gs 는 사용자가 직접 배포하는 파일이라 이 저장소에서는 고치지 않아요. 대신 「Code.gs 에 이렇게 고쳐 넣으세요」 하는 고침 목록(EDITS)을
 *   이 파일에 한 곳으로 적어 두고,
 *   1) 지금 작업 폴더의 Code.gs 글에 그 고침을 메모리에서만 적용해 보고(찾을 글이 딱 한 곳씩 있는지),
 *   2) 구글·GitHub 가짜(tools/gallery-server-test.js 와 같은 가짜)로 doPost 를 진짜로 불러 링크 올리기 → 승인 → 비공개 → 삭제와
 *      기존 html 올리기가 그대로인지, 화면의 주소 규칙(weather/js/gallery-link.js)과 서버 규칙이 같은 결과를 내는지 확인하고,
 *   3) --write-doc 로 docs/alab-link-server.md 의 코드 부분을 같은 글로 다시 써 줘요(설명서의 코드 = 시험한 코드).
 * 실행: node tools/alab-link-server-test.js            (모두 통과하면 종료 코드 0)
 *       node tools/alab-link-server-test.js --write-doc (docs/alab-link-server.md 만들기·고치기)
 */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const CODE_PATH = path.join(ROOT, 'weather/notices-backend/Code.gs');

/* ───────────────────────── 고침 목록 ───────────────────────── */
const HELPERS = String.raw`/* ── 링크(주소) 올리기 (type:'link') ───────────────────────────────────────────────
 * 화면(weather/js/gallery-link.js)의 problem() 과 같은 규칙이에요. 화면에서 걸러도 서버가 한 번 더 걸러요(화면은 믿지 않아요).
 * Apps Script 에는 URL 클래스가 없어서 주소를 손으로 풀어 봐요. 규칙 문서(rules.links)가 있으면 그 목록이 우선, 없으면 아래 기본값. */
var GAL_LINK_DEF = {
  maxLen: 300,
  shorteners: ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'cutt.ly', 'ow.ly', 'buff.ly', 'rebrand.ly', 'shorturl.at', 'vo.la', 'me2.do', 'han.gl', 'url.kr', 'bitly.com', 'rb.gy', 'tiny.cc', 'lnkd.in', 'zrr.kr', 'vvd.bz'],
  blockHosts: ['pastebin.com', 'paste.ee', 'hastebin.com', 'transfer.sh', 'anonfiles.com', 'mega.nz', 'mediafire.com', 'discord.gg', 't.me', 'wa.me', 'kakao.to', 'open.kakao.com', 'line.me', 'invite.kakao.com'],
  blockTlds: ['zip', 'mov', 'xyz', 'top', 'click', 'work', 'gq', 'tk', 'ml', 'cf', 'ga'],
  badExt: ['exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'lnk', 'vbs', 'vbe', 'wsf', 'ps1', 'sh', 'bash', 'jar', 'apk', 'ipa', 'dmg', 'pkg', 'deb', 'rpm', 'iso', 'img', 'dll', 'sys', 'reg', 'hta', 'cpl', 'zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'cab', 'alz', 'egg', 'js', 'mjs', 'swf'],
  askKeys: ['password', 'passwd', 'pwd', 'token', 'secret', 'apikey', 'api_key', 'access_token', 'auth', 'session', 'sid', 'key']
};
var GAL_HTML_ONLY_ = ['R-send', 'R-size', 'R-media', 'R-font']; // 규칙 항목에 for 칸이 없는 옛 판일 때, 링크에 해당하지 않는(html 파일 전용) 항목
/** 규칙 항목이 이 종류(html|link)에 해당하나 — 화면 JMGalleryLink.itemApplies 와 같아요. */
function galItemFor_(it, type) {
  if (!it) return false;
  if (it['for']) return it['for'] === (type === 'link' ? 'link' : 'html');
  return type === 'link' ? GAL_HTML_ONLY_.indexOf(it.id) < 0 : true;
}
function galLinkList_(rules, k) { var L = rules && rules.links; return L && Array.isArray(L[k]) ? L[k] : GAL_LINK_DEF[k]; }
function galLinkHostIn_(host, list) {
  host = String(host || '').toLowerCase().replace(/\.$/, '');
  return (list || []).some(function (h) { h = String(h).toLowerCase(); return host === h || host.slice(-h.length - 1) === '.' + h; });
}
function galLinkNorm_(u) { return String(u == null ? '' : u).replace(/[​-‍⁠﻿]/g, '').trim().replace(/^https:\/\//i, 'https://'); }
/** 문제가 있으면 쉬운 말 한 줄, 없으면 ''. */
function galLinkProblem_(u, rules) {
  var max = Number(rules && rules.links && rules.links.maxLen); if (!(max >= 50 && max <= 1000)) max = GAL_LINK_DEF.maxLen;
  u = galLinkNorm_(u);
  if (!u) return '주소를 넣어 주세요.';
  if (u.length > max) return '주소가 너무 길어요(' + max + '자까지).';
  if (/^(?:javascript|data|vbscript|file|blob|about|ftp|intent|mailto|tel|sms):/i.test(u)) return '이 주소는 쓸 수 없어요. https:// 로 시작하는 인터넷 페이지 주소만 넣어 주세요.';
  if (/[\s\u0000-\u001f\u007f\\<>"'` + "`" + String.raw`{}|^]/.test(u)) return '주소에 띄어쓰기나 특수 글자가 있어요.';
  if (/^http:\/\//i.test(u)) return 'http:// 주소는 안전하지 않아서 올릴 수 없어요. https:// 주소를 올려 주세요.';
  if (u.indexOf('https://') !== 0) return '주소는 https:// 로 시작해야 해요.';
  var m = /^https:\/\/([^\/?#]*)([^?#]*)(?:\?([^#]*))?(?:#.*)?$/.exec(u);
  if (!m || !m[1]) return '주소 모양이 맞지 않아요.';
  var auth = m[1], path = m[2] || '', query = m[3] || '';
  if (auth.indexOf('@') >= 0) return '주소에 아이디·비밀번호가 들어 있어요.';
  if (auth.charAt(0) === '[') return '숫자(IP) 주소는 올릴 수 없어요. 이름이 있는 주소를 써 주세요.';
  var host = auth, port = '', pm = /^(.*):(\d*)$/.exec(auth);
  if (pm) { host = pm[1]; port = pm[2]; }
  if (port && port !== '443') return '특수한 포트 번호가 있는 주소는 올릴 수 없어요.';
  host = host.toLowerCase().replace(/\.$/, '');
  if (host.indexOf(':') >= 0) return '숫자(IP) 주소는 올릴 수 없어요. 이름이 있는 주소를 써 주세요.';
  if (!/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)+$/.test(host)) return host.indexOf('.') < 0 ? '인터넷에 공개된 주소만 올릴 수 있어요.' : '주소 모양이 맞지 않아요.';
  if (host === 'localhost' || /\.(?:local|localhost|internal|lan|home|corp|intranet)$/.test(host)) return '인터넷에 공개된 주소만 올릴 수 있어요.';
  var tld = host.slice(host.lastIndexOf('.') + 1);
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || !/^[a-z]/.test(tld)) return '숫자(IP) 주소는 올릴 수 없어요. 이름이 있는 주소를 써 주세요.'; // 끝 마디가 글자로 시작하지 않으면 모두 숫자 주소(0x7f.1 · 2130706433 …)
  if (/(?:^|\.)xn--/.test(host)) return '이름이 특수 글자로 바뀐 주소는 올릴 수 없어요. 관리자에게 알려 주세요.';
  var LK = rules && rules.links;
  if ((!LK || LK.blockShorteners !== false) && galLinkHostIn_(host, galLinkList_(rules, 'shorteners'))) return '줄인 주소(bit.ly 같은 것)는 어디로 가는지 알 수 없어서 올릴 수 없어요. 원래 주소를 올려 주세요.';
  if (galLinkHostIn_(host, galLinkList_(rules, 'blockHosts'))) return '이 사이트의 주소는 올릴 수 없어요(파일 올리기·메신저 초대 주소).';
  if (galLinkList_(rules, 'blockTlds').indexOf(tld) >= 0) return '이 주소 끝(.' + tld + ')은 위험한 사이트가 많아서 올릴 수 없어요. 관리자에게 알려 주세요.';
  var em = /\.([A-Za-z0-9]{1,5})$/.exec(path.replace(/\/+$/, ''));
  if (em && GAL_LINK_DEF.badExt.indexOf(em[1].toLowerCase()) >= 0) return '파일을 바로 내려받는 주소(.' + em[1].toLowerCase() + ')는 올릴 수 없어요. 그 파일이 있는 설명 페이지 주소를 올려 주세요.';
  var q = query ? query.split('&') : [];
  for (var i = 0; i < q.length; i++) {
    var kv = q[i].split('='), k = '';
    try { k = decodeURIComponent((kv[0] || '').replace(/\+/g, ' ')).toLowerCase(); } catch (e) { k = String(kv[0] || '').toLowerCase(); }
    if (k && GAL_LINK_DEF.askKeys.indexOf(k) >= 0 && kv[1]) return '주소 뒤쪽에 비밀번호·열쇠처럼 보이는 부분(' + k + '=)이 있어요. 그 부분을 지운 주소를 올려 주세요.';
  }
  return '';
}
/** 같은 주소인지 보는 열쇠(www. 와 끝 / 와 # 뒤는 무시) */
function galLinkKey_(u) {
  var m = /^https:\/\/([^\/?#]*)([^?#]*)(\?[^#]*)?/.exec(galLinkNorm_(u));
  return m ? (m[1].toLowerCase().replace(/^www\./, '').replace(/:443$/, '') + m[2].replace(/\/+$/, '') + (m[3] || '')).slice(0, 300) : '';
}
/** 링크 접수용 「점검 결과」: 파일이 없으니 코드 점검은 없고, 제목·설명에 전화·이메일·주민번호 모양이 있으면 개인정보 주의(C-pii)만 남겨서 심사 때 보여요. */
function galLinkChecks_(meta, rules) {
  var t = String(meta.title || '') + ' ' + String(meta.desc || '') + ' ' + String(meta.how || ''), warn = [];
  if (/\d{6}\s?-\s?[1-4]\d{6}|01[016789][- .]?\d{3,4}[- .]?\d{4}|[A-Za-z0-9._%+-]{1,40}@[A-Za-z0-9-]{1,40}\.[A-Za-z]{2,}/.test(t)) warn.push({ id: 'C-pii', n: 1, d: '제목·설명에 전화번호·이메일처럼 보이는 글자가 있어요' });
  return { v: Number(rules && rules.version) || 0, bytes: 0, block: [], warn: warn, pass: [] };
}
`;

// find 는 Code.gs 에서 딱 한 곳이어야 해요. repl 은 그 자리에 들어갈 글.
const EDITS = [
  { id: 'helpers', where: '새 함수 묶음 — galThumb_ 설명 주석 바로 위에 붙여 넣기',
    find: "/** 대표 그림: null → '' · preset → 'preset:키' · image(data URL) → {ext, b64}. 모양이 틀리면 userErr_. */",
    repl: HELPERS + "/** 대표 그림: null → '' · preset → 'preset:키' · image(data URL) → {ext, b64}. 모양이 틀리면 userErr_. */" },
  { id: 'up-type', where: 'galUpload_ — 종류 알아내기(license 줄 바로 아래)',
    find: "  var license = galLicenseIn_(b.license, rules);\n",
    repl: "  var license = galLicenseIn_(b.license, rules);\n  var isLink = (b.type === 'link' || !!(b.meta && b.meta.type === 'link')); // 링크(주소) 올리기: 파일 없이 주소만(meta.url)\n" },
  { id: 'up-need', where: 'galUpload_ — 동의해야 할 꼭 확인 항목은 이 종류에 해당하는 것만',
    find: "  rules.items.forEach(function (it) { if (it.level === 'must') need.push(it.id); });",
    repl: "  rules.items.forEach(function (it) { if (it.level === 'must' && galItemFor_(it, isLink ? 'link' : 'html')) need.push(it.id); });" },
  { id: 'up-file', where: 'galUpload_ — 파일이 없어야 하는 링크는 주소 검사, html 은 기존대로',
    find: "  if (!b64) throw userErr_('bad', '올릴 파일이 없어요.');\n",
    repl: "  var linkUrl = '';\n  if (isLink) { // 링크: 파일을 같이 보낼 수 없어요. 주소는 서버가 다시 검사해요\n    if (b64) throw userErr_('bad', '링크에는 파일을 같이 올릴 수 없어요.');\n    var lp = galLinkProblem_(b.meta && b.meta.url, rules); if (lp) throw userErr_('link', lp);\n    linkUrl = galLinkNorm_(b.meta.url);\n  } else if (!b64) throw userErr_('bad', '올릴 파일이 없어요.');\n" },
  { id: 'up-b64', where: 'galUpload_ — 파일 자료 모양 검사는 html 만',
    find: "  if (!/^[A-Za-z0-9+\\/]+={0,2}$/.test(b64)) throw userErr_('bad', '파일 자료 모양이 맞지 않아요.');",
    repl: "  if (!isLink && !/^[A-Za-z0-9+\\/]+={0,2}$/.test(b64)) throw userErr_('bad', '파일 자료 모양이 맞지 않아요.');" },
  { id: 'up-checks', where: 'galUpload_ — 자동 점검: html 은 기존 점검, 링크는 galLinkChecks_',
    find: "  var res = galRunChecks_(text, bytes.length, rules, meta);\n",
    repl: "  var res = isLink ? galLinkChecks_(meta, rules) : galRunChecks_(text, bytes.length, rules, meta);\n" },
  { id: 'up-dup', where: 'galUpload_ — 같은 링크가 이미 접수·전시 중이면 거절(samePend 줄 바로 아래)',
    find: "    var samePend = rows.filter(function (o) { return o.status === GAL_ST.wait && (o.name === name || o.name === noteCell_(name)); }).length;\n",
    repl: "    var samePend = rows.filter(function (o) { return o.status === GAL_ST.wait && (o.name === name || o.name === noteCell_(name)); }).length;\n    if (isLink && galLinkKey_(linkUrl) && rows.some(function (o) { return o.kind === 'link' && o.status !== GAL_ST.rej && o.status !== GAL_ST.del && galLinkKey_(o.url) === galLinkKey_(linkUrl); })) throw userErr_('dup', '이미 올라와 있거나 승인을 기다리는 링크예요.');\n" },
  { id: 'up-row', where: 'galUpload_ — 시트 줄 끝에 종류(kind)·주소(url) 칸, 링크는 파일 조각을 저장하지 않아요',
    find: "agreed.filter(function (x) { return /^R-[a-z]{2,12}$/.test(x); }).join(',')];\n    galSh_().appendRow(line);\n    galFilePut_(id, 'html', b64);\n",
    repl: "agreed.filter(function (x) { return /^R-[a-z]{2,12}$/.test(x); }).join(',')].concat(isLink ? ['link', linkUrl] : []);\n    galSh_().appendRow(line);\n    if (!isLink) galFilePut_(id, 'html', b64);\n" },
  { id: 'approve', where: 'galApprove_ — 링크는 파일·해시 점검 대신 주소를 다시 검사하고, GitHub 에 파일을 올리지 않아요(index.json 에 칸만)',
    find: "    var b64 = galFileGet_(o.id, 'html');\n    if (!b64) throw userErr_('nofile', '올라온 파일 자료를 찾지 못했어요. 올린 선생님께 다시 올려 달라고 해 주세요.');\n    var bytes = Utilities.base64Decode(b64);\n    if (galSha_(bytes) !== o.sha) throw userErr_('sha', '파일이 접수 때와 달라요(자료가 깨졌어요). 반려하고 다시 올려 달라고 해 주세요.');\n    var text = Utilities.newBlob(bytes).getDataAsString('UTF-8');\n    var again = galRunChecks_(text, bytes.length, R.rules, { sources: o.sources });\n    if (again.block.length) throw userErr_('check', '지금 주의사항으로 다시 점검하니 막히는 곳이 있어요(' + again.block.map(function (x) { return x.id; }).join(', ') + '). 반려해 주세요.');\n",
    repl: "    var isLink = o.kind === 'link', b64 = '', again = { warn: [], block: [] };\n    if (isLink) { // 링크: 파일이 없어요. 지금 규칙으로 주소를 다시 검사해요\n      var lp = galLinkProblem_(o.url, R.rules); if (lp) throw userErr_('check', '지금 링크 규칙으로 다시 점검하니 막혀요(' + lp + '). 반려해 주세요.');\n    } else {\n      b64 = galFileGet_(o.id, 'html');\n      if (!b64) throw userErr_('nofile', '올라온 파일 자료를 찾지 못했어요. 올린 선생님께 다시 올려 달라고 해 주세요.');\n      var bytes = Utilities.base64Decode(b64);\n      if (galSha_(bytes) !== o.sha) throw userErr_('sha', '파일이 접수 때와 달라요(자료가 깨졌어요). 반려하고 다시 올려 달라고 해 주세요.');\n      var text = Utilities.newBlob(bytes).getDataAsString('UTF-8');\n      again = galRunChecks_(text, bytes.length, R.rules, { sources: o.sources });\n      if (again.block.length) throw userErr_('check', '지금 주의사항으로 다시 점검하니 막히는 곳이 있어요(' + again.block.map(function (x) { return x.id; }).join(', ') + '). 반려해 주세요.');\n    }\n" },
  { id: 'approve-put', where: 'galApprove_ — 링크는 apps/<id>/app.html.txt 를 만들지 않아요',
    find: "    galGhPut_(tok, 'apps/' + o.id + '/app.html.txt', b64, '프로그램 ' + o.id + ' 추가');",
    repl: "    if (!isLink) galGhPut_(tok, 'apps/' + o.id + '/app.html.txt', b64, '프로그램 ' + o.id + ' 추가');" },
  { id: 'index-entry', where: 'galIndexEntry_ — index.json 칸에 type 추가(kind 는 이미 있어요). 링크는 해시 칸을 비워요',
    find: "    kind: row.kind === 'link' ? 'link' : 'html', repo:",
    repl: "    type: row.kind === 'link' ? 'link' : 'html', kind: row.kind === 'link' ? 'link' : 'html', repo:" },
  { id: 'index-sha', where: 'galIndexEntry_ — 링크는 sha256 칸을 비워요',
    find: "    bytes: row.bytes, sha256: row.sha, version: 1,",
    repl: "    bytes: row.bytes, sha256: row.kind === 'link' ? '' : row.sha, version: 1," },
  { id: 'pubrow', where: 'galPubRow_ — 관리자 목록(galleryList)에 종류·주소를 내보내요',
    find: "school: o.school, license: o.license, agreed: o.agreed, consent:",
    repl: "school: o.school, license: o.license, agreed: o.agreed, type: o.kind === 'link' ? 'link' : 'html', kind: o.kind === 'link' ? 'link' : 'html', url: o.kind === 'link' ? o.url : '', consent:" },
  { id: 'manage-edit', where: 'galmEditCode_ — 링크 작품은 코드(파일)를 만들 수 없게 막기',
    find: "    var res = galRunChecks_(inp.text, inp.bytes.length, R.rules, { sources: cur.sources });\n    if (res.block.length) return { ok: false, error: 'block', message: '자동 점검에서 걸린 곳이 있어요. 고친 뒤 다시 저장해 주세요.', checks: res };",
    repl: "    if (cur.type === 'link' || cur.kind === 'link') throw userErr_('link', '링크 작품은 코드를 고칠 수 없어요.');\n    var res = galRunChecks_(inp.text, inp.bytes.length, R.rules, { sources: cur.sources });\n    if (res.block.length) return { ok: false, error: 'block', message: '자동 점검에서 걸린 곳이 있어요. 고친 뒤 다시 저장해 주세요.', checks: res };" },
  { id: 'manage-restore', where: 'galmRestore_ — 링크 작품은 옛 버전 되돌리기 없음',
    find: "    var f = galmGetFile_(tok, 'apps/' + id + '/history/' + name);\n    if (!f) throw userErr_('none', '그 옛 버전 파일을 찾지 못했어요.');",
    repl: "    if (cur.type === 'link' || cur.kind === 'link') throw userErr_('link', '링크 작품은 옛 버전이 없어요.');\n    var f = galmGetFile_(tok, 'apps/' + id + '/history/' + name);\n    if (!f) throw userErr_('none', '그 옛 버전 파일을 찾지 못했어요.');" }
];

function applyEdits(src) {
  let out = src;
  for (const e of EDITS) {
    const n = out.split(e.find).length - 1;
    if (n !== 1) throw new Error('고침 「' + e.id + '」 의 찾을 글이 ' + n + '곳이에요(딱 1곳이어야 해요). Code.gs 가 바뀌었는지 확인해 주세요.');
    out = out.replace(e.find, () => e.repl);
  }
  return out;
}
module.exports = { EDITS, applyEdits, HELPERS };
if (require.main !== module) return;

/* ───────────────────────── 설명서 쓰기 ───────────────────────── */
if (process.argv.includes('--write-doc')) {
  const DOC = path.join(ROOT, 'docs/alab-link-server.md'), cur = fs.existsSync(DOC) ? fs.readFileSync(DOC, 'utf8') : '';
  const A = '<!-- EDITS:BEGIN -->', Z = '<!-- EDITS:END -->';
  if (cur.indexOf(A) < 0 || cur.indexOf(Z) < 0) { console.error('docs/alab-link-server.md 에 ' + A + ' ~ ' + Z + ' 표시가 없어요.'); process.exit(2); }
  const fence = t => '```javascript\n' + t.replace(/\n$/, '') + '\n```';
  const body = EDITS.map((e, i) => {
    if (e.id === 'helpers') return '### 고침 ' + (i + 1) + ' · ' + e.where + '\n\n아래 코드 전체를 **새로 붙여 넣어요**(이미 있는 코드는 건드리지 않아요).\n\n' + fence(HELPERS);
    return '### 고침 ' + (i + 1) + ' · ' + e.where + '\n\n**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)\n\n' + fence(e.find) + '\n\n**이렇게 바꿔요**\n\n' + fence(e.repl);
  }).join('\n\n');
  fs.writeFileSync(DOC, cur.slice(0, cur.indexOf(A) + A.length) + '\n\n' + body + '\n\n' + cur.slice(cur.indexOf(Z)));
  console.log('docs/alab-link-server.md 코드 부분을 다시 썼어요(고침 ' + EDITS.length + '개).');
  process.exit(0);
}

/* ───────────────────────── 시험 ───────────────────────── */
const SRC0 = (s => s.indexOf('galAutoPublishLink_') >= 0 ? require('./alab-deploy-build.js').revertAll(s) : s)(fs.readFileSync(CODE_PATH, 'utf8')); // 통합본(링크 즉시 공개까지 들어간 Code.gs)이면 링크 고침 전 글로 되돌려서 시험해요
if (SRC0.indexOf("'agreed', 'kind', 'url', 'repo']") < 0) { // 「에이랩 여러 학교 공유」 Code.gs(시트 칸 kind·url)가 아직 안 들어간 Code.gs 에는 이 고침을 시험할 수 없어요
  console.log('건너뜀: Code.gs 에 「여러 학교 공유」 고침(GAL_KEYS 의 kind·url 칸)이 아직 없어요. 그 고침이 들어간 뒤에 다시 돌려 주세요(docs/alab-link-server.md §2).');
  process.exit(0);
}
const SRC = applyEdits(SRC0);
new vm.Script(SRC, { filename: 'Code.gs(고친 것)' }); // 문법 검사

// 기존 시험(tools/gallery-server-test.js)의 가짜 구글·GitHub(makeEnv)를 그대로 빌려 써요(그 글만 잘라서, 고친 Code.gs 를 읽게 바꿔요)
const T = fs.readFileSync(path.join(__dirname, 'gallery-server-test.js'), 'utf8');
const cut = T.indexOf('/* ───── 시험 틀 ───── */');
const head = T.slice(0, cut).replace("const SRC = fs.readFileSync(path.join(ROOT, 'weather/notices-backend/Code.gs'), 'utf8');", 'const SRC = global.__PATCHED_SRC__;').replace(/^#!.*\n/, '');
global.__PATCHED_SRC__ = SRC;
const makeEnv = new Function('require', '__dirname', head + '\nreturn makeEnv;')(require, __dirname);

let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('  X 실패: ' + m); } }
function eq(a, b, m) { const A = JSON.stringify(a), B = JSON.stringify(b); ok(A === B, m + '  (기대 ' + B + ' / 실제 ' + A + ')'); }
function section(t) { console.log('\n■ ' + t); }
const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const GOOD = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>시험 프로그램</title></head><body><button id="b">누르기</button><script>var n=0;document.getElementById("b").onclick=function(){n++;}</script></body></html>';

/* 1. 주소 규칙: 화면(gallery-link.js)과 서버(galLinkProblem_)가 같은 결과인지 */
section('주소 규칙 — 화면과 서버가 같은 결과');
global.window = global;
const L = require('../weather/js/gallery-link.js');
const E0 = makeEnv(), prob = (u, r) => vm.runInContext('galLinkProblem_(' + JSON.stringify(u) + ', ' + JSON.stringify(r || null) + ')', E0.ctx);
const rulesJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/gallery/rules.json'), 'utf8'));
const longOk = 'https://a.co/' + 'x'.repeat(280), longBad = 'https://a.co/' + 'x'.repeat(300);
const corpus = [
  'https://padlet.com/abc/xyz', 'https://docs.google.com/presentation/d/1AbC/edit?usp=sharing', 'https://www.canva.com/design/DAF1/view', 'https://viceom81.github.io/math-playground/', 'https://sites.google.com/view/abc', 'https://example.co.kr/a/b.html?x=1#top', '  https://padlet.com/abc  ', 'Https://padlet.com/abc', 'HTTPS://padlet.com/abc', 'https://padlet.com:443/x', 'https://a.com/doc.pdf', 'https://a.com/page.html', 'https://a.com/exe/guide', 'https://a.com/zipcode', 'https://a.com/x?token=', 'https://a.com/x?usp=sharing', 'https://a.com./x', longOk,
  '', '   ', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'data:text/html;base64,PHNjcmlwdD4=', 'vbscript:x', 'file:///etc/passwd', 'blob:https://a.com/x', 'about:blank', 'ftp://a.com/x', 'mailto:a\u0040b.com', 'tel:0100000000', 'http://padlet.com/abc', 'padlet.com/abc', 'www.naver.com', '//padlet.com/abc', 'https:padlet.com', 'https://', 'https:///abc', 'https://a b.com/x', 'https://padlet.com/a b', 'https://padlet.com/"onmouseover=x', "https://padlet.com/'x", 'https://padlet.com/<script>', 'https://padlet.com\\\u0040evil.com', 'https://padlet.com/a\nb',
  'https://user:pw\u0040padlet.com/x', 'https://user\u0040padlet.com/x', 'https://padlet.com:8080/x', 'https://padlet.com:443\u0040evil.com/', longBad,
  'https://localhost/x', 'https://127.0.0.1/x', 'https://192.168.0.1/', 'https://10.0.0.5/', 'https://2130706433/', 'https://0x7f.0.0.1/', 'https://[::1]/', 'https://[2001:db8::1]/', 'https://intranet/x', 'https://printer.local/', 'https://nas.lan/', 'https://a.localhost/', 'https://1.2.3/', 'https://a.1/',
  'https://bit.ly/3abc', 'https://tinyurl.com/x', 'https://t.co/x', 'https://goo.gl/x', 'https://is.gd/x', 'https://cutt.ly/x', 'https://me2.do/x', 'https://sub.bit.ly/x', 'https://BIT.LY/x',
  'https://pastebin.com/x', 'https://mega.nz/file/x', 'https://discord.gg/abc', 'https://t.me/x', 'https://open.kakao.com/o/abc', 'https://kakao.to/x',
  'https://a.com/setup.exe', 'https://a.com/x/app.APK', 'https://a.com/x.zip', 'https://a.com/x.msi?dl=1', 'https://a.com/run.bat', 'https://a.com/x.jar', 'https://a.com/x.scr', 'https://a.com/x.7z', 'https://a.com/x.js',
  'https://evil.xyz/x', 'https://evil.zip/x', 'https://xn--e1afmkfd.xn--p1ai/', 'https://한글.kr/x', 'https://a.com/x?token=abc123', 'https://a.com/x?password=1', 'https://a_b.com/x'
];
let mism = [];
for (const u of corpus) for (const R of [null, rulesJson]) { const c = L.problem(u, R) === '', s = prob(u, R) === ''; if (c !== s) mism.push((R ? 'rules.json ' : '기본 ') + JSON.stringify(u) + ' 화면:' + (c ? '통과' : '거절') + ' 서버:' + (s ? '통과' : '거절')); }
ok(mism.length === 0, '화면과 서버의 통과/거절이 모두 같아요(' + corpus.length * 2 + '건)' + (mism.length ? ' 다른 것: ' + mism.slice(0, 6).join(' | ') : ''));
const ruleSet = { links: { maxLen: 60, shorteners: ['kko.to'], blockHosts: ['bad.com'], blockTlds: ['info'] } };
mism = []; for (const u of ['https://a.co/' + 'x'.repeat(60), 'https://kko.to/x', 'https://bit.ly/x', 'https://bad.com/x', 'https://sub.bad.com/x', 'https://z.info/x', 'https://padlet.com/ok']) if ((L.problem(u, ruleSet) === '') !== (prob(u, ruleSet) === '')) mism.push(u);
ok(mism.length === 0, '규칙 문서(links) 설정도 화면과 서버가 같이 따라요 ' + mism.join(','));
ok(/^이 주소는 쓸 수 없어요/.test(prob('javascript:alert(1)')) && /^http:\/\/ 주소는/.test(prob('http://a.com/x')) && /^줄인 주소/.test(prob('https://bit.ly/x')), '서버 안내 문구 몇 가지');
ok(vm.runInContext('galLinkKey_("https://www.A.com/x/") === galLinkKey_("https://a.com/x#top")', E0.ctx), 'galLinkKey_ — www·끝 슬래시·# 뒤 무시');
ok(vm.runInContext('galItemFor_({id:"R-send"}, "link") === false && galItemFor_({id:"R-priv"}, "link") === true && galItemFor_({id:"R-x","for":"link"}, "html") === false && galItemFor_({id:"R-send"}, "html") === true', E0.ctx), 'galItemFor_ — 화면과 같은 규칙');

/* 2. 전체 흐름 */
section('링크 올리기 → 심사 → 승인 → 비공개 → 삭제');
const E = makeEnv(), { post, props, sheets, gh } = E;
props.TEACHER_PIN = '123456'; props.ADMIN_PIN = '987654'; props.GH_TOKEN = gh.token;
const TOK = 'a'.repeat(32), TOK2 = 'b'.repeat(32);
const rules = post({ action: 'galleryRules' });
const mustAll = rules.rules.items.filter(i => i.level === 'must').map(i => i.id);
const mustLink = rules.rules.items.filter(i => i.level === 'must' && L.itemApplies(i, 'link')).map(i => i.id);
ok(mustLink.length && mustLink.length < mustAll.length, '서버 기본 규칙에서 링크용 꼭 확인 항목은 html 전용을 뺀 것: ' + mustLink.join(','));
const lbase = (o, m) => Object.assign({ action: 'galleryUpload', name: '시험선생님', token: TOK, tok: TOK, clientV: 1, type: 'link',
  meta: Object.assign({ type: 'link', url: 'https://padlet.com/example/number-play', title: '숫자 놀이 모음', desc: '패들렛에 모아 둔 숫자 놀이예요.', how: '', sources: '', subjects: ['math'], grades: ['초3~4'], level: ['기본교육과정'], tags: [], authorShown: true, thumb: null }, m || {}),
  bytes: 0, rulesVersion: rules.version, rulesHash: rules.hash, agreed: mustLink, checks: { block: [], warn: [] } }, o || {});
let r = post(lbase());
ok(r.ok && /^g-\d{8}-001$/.test(r.id) && r.status === 'pending', '링크 접수 성공(id ' + r.id + ')');
const lk1 = r;
let S = sheets['갤러리접수'];
const rowCells = S.d[S.d.length - 1];
ok(rowCells.indexOf('link') >= 0 && rowCells.indexOf('https://padlet.com/example/number-play') >= 0, '시트 줄에 kind=link · url 이 들어가요');
ok(!sheets['갤러리파일'] || !sheets['갤러리파일'].d.some(x => x[0] === lk1.id), '링크는 「갤러리파일」(파일 조각)을 안 써요');
r = post(lbase({ token: TOK2, tok: TOK2 }));
eq([r.ok, r.error], [false, 'dup'], '같은 주소(대기 중)는 dup 으로 거절');
r = post(lbase({ token: TOK2, tok: TOK2 }, { url: 'https://www.padlet.com/example/number-play/#top' }));
eq([r.ok, r.error], [false, 'dup'], 'www·끝 슬래시·# 뒤만 다른 같은 주소도 dup');
for (const [u, why] of [['javascript:alert(1)', 'javascript'], ['data:text/html,x', 'data'], ['http://padlet.com/x', 'http'], ['https://bit.ly/abc', '단축'], ['https://a.com/setup.exe', '확장자'], ['https://localhost/x', '내부'], ['', '빈칸']]) {
  const rr = post(lbase({ token: TOK2, tok: TOK2 }, { url: u }));
  eq([rr.ok, rr.error], [false, 'link'], '화면을 거치지 않고 직접 보낸 위험 주소(' + why + ')는 서버가 link 오류로 거절');
}
r = post(lbase({ token: TOK2, tok: TOK2, html: b64(GOOD) }, { url: 'https://padlet.com/other/1' }));
eq([r.ok, r.error], [false, 'bad'], '링크에 파일을 같이 보내면 거절');
r = post(lbase({ token: TOK2, tok: TOK2, agreed: mustLink.slice(1) }, { url: 'https://padlet.com/other/2' }));
eq([r.ok, r.error], [false, 'agree'], '링크용 동의 항목을 빠뜨리면 agree');
r = post(lbase({ token: TOK2, tok: TOK2, agreed: mustAll }, { url: 'https://padlet.com/other/3' }));
ok(r.ok, '동의 항목을 전부 보내도(옛 호환 길과 비슷한 경우) 링크는 받아요');
const lk2 = r;
r = post(lbase({ token: TOK2, tok: TOK2 }, { url: 'https://padlet.com/other/4', title: '' }));
eq([r.ok, r.error], [false, 'bad'], '제목이 비면 거절(링크도 같은 글 검사)');
r = post(lbase({ token: TOK2, tok: TOK2 }, { url: 'https://padlet.com/other/5', desc: '연락처 ' + ['010', '0000', '0000'].join('-') }));
ok(r.ok && r.checks.warn.some(h => h.id === 'C-pii'), '제목·설명에 전화번호 모양이 있으면 접수는 되고 개인정보 주의(C-pii)가 남아요(심사 때 보여요)');
const lk3 = r;
r = post(lbase({ token: TOK2, tok: TOK2, rulesVersion: 99 }, { url: 'https://padlet.com/other/6' }));
eq([r.ok, r.error], [false, 'rules'], '다른 판 번호는 링크도 rules');

// 기존 html 올리기는 그대로(모든 꼭 확인 항목 동의)
const hbase = (o) => Object.assign({ action: 'galleryUpload', name: '박선생', token: TOK2, tok: TOK2, clientV: 1, meta: { title: '시험 프로그램', desc: '1부터 세어요.', how: '', sources: '직접 만듦', subjects: ['math'], grades: ['초5~6'], level: ['기본교육과정'], tags: [], authorShown: true, thumb: null },
  html: b64(GOOD), bytes: Buffer.byteLength(GOOD), sha256: sha256(GOOD), rulesVersion: rules.version, rulesHash: rules.hash, agreed: mustAll, checks: { block: [], warn: [] } }, o || {});
r = post(hbase());
ok(r.ok && /^g-\d{8}-00\d$/.test(r.id), '기존 html 올리기가 그대로 접수돼요(id ' + r.id + ')'); const hh = r;
r = post(hbase({ agreed: mustLink }));
eq([r.ok, r.error], [false, 'agree'], 'html 은 html 전용 항목(R-send 등)에도 동의해야 해요(링크용 항목만으로는 거절)');
r = post(hbase({ html: '', bytes: 0, sha256: '' }));
eq([r.ok, r.error], [false, 'bad'], 'html 올리기에서 파일이 없으면 기존처럼 「올릴 파일이 없어요」');
ok(/올릴 파일이 없어요/.test(r.message), '그 문구(화면이 옛 서버를 알아보는 글과 같아요)');
r = post(hbase({ html: b64('plain text'), bytes: 10, sha256: sha256('plain text') }));
eq([r.ok, r.error], [false, 'block'], 'html 이 아닌 글은 기존처럼 block(C-type)');

const login = post({ action: 'msgLogin', pin: '987654', label: '시험' }), atk = login.atk;
r = post({ action: 'galleryList', atk });
const w = r.wait.find(x => x.id === lk1.id), wh = r.wait.find(x => x.id === hh.id);
ok(w && w.type === 'link' && w.kind === 'link' && w.url === 'https://padlet.com/example/number-play' && w.bytes === 0, '관리자 목록에 type·kind·url 이 나와요');
ok(wh && wh.type === 'html' && wh.url === '', 'html 줄은 type html');
ok(!JSON.stringify(r).includes(TOK), '목록에 기기 열쇠 원문은 없어요');
r = post({ action: 'galleryGet', atk, id: lk1.id });
ok(r.ok && !r.html && r.gone === true, 'galleryGet 은 링크에 본문이 없다고(gone) 답해요(화면은 호출하지 않아요)');

gh.calls.length = 0;
r = post({ action: 'galleryApprove', atk, id: lk1.id });
ok(r.ok && r.status === '게시', '링크 승인 성공');
ok(!Object.keys(gh.files).some(p => /app\.html\.txt$/.test(p) && p.indexOf(lk1.id) >= 0), 'GitHub 에 apps/<id>/app.html.txt 를 만들지 않아요');
const idx = JSON.parse(Buffer.from(gh.files['index.json'].b64, 'base64').toString('utf8'));
const ent = idx.apps.find(a => a.id === lk1.id);
ok(ent && ent.type === 'link' && ent.kind === 'link' && ent.url === 'https://padlet.com/example/number-play' && ent.file === '' && ent.sha256 === '' && ent.status === 'published' && ent.bytes === 0, 'index.json 칸: type·kind=link, url, file 없음');
ok(ent && ent.school && ent.license && ent.title === '숫자 놀이 모음' && ent.author === '시험선생님', 'index.json 칸: 학교·라이선스·제목·작성자 그대로(옛 칸과 같은 모양)');
// 화면(gallery.js cleanApp 규칙)이 읽을 수 있는지: 종류 판별·주소 검사
ok(L.typeOf(ent) === 'link' && L.clean(ent.url) === ent.url, '화면이 서버가 내보낸 칸을 링크로 읽어요');
// html 승인도 기존대로
r = post({ action: 'galleryApprove', atk, id: hh.id });
const idx2 = JSON.parse(Buffer.from(gh.files['index.json'].b64, 'base64').toString('utf8')), ent2 = idx2.apps.find(a => a.id === hh.id);
ok(r.ok && ent2 && ent2.type === 'html' && ent2.file === 'apps/' + hh.id + '/app.html.txt' && /^[0-9a-f]{64}$/.test(ent2.sha256) && gh.files[ent2.file], 'html 승인은 기존대로(파일·해시·type html)');
// 승인 때 주소가 규칙에 막히게 바뀌었다면(규칙 문서에서 도메인을 막은 경우) 승인 거절
const rules2 = JSON.parse(JSON.stringify(rules.rules)); rules2.version = rules.version + 1; rules2.links = { blockHosts: ['padlet.com'] };
r = post({ action: 'galleryRules', atk, rules: rules2 });
ok(r.ok, '규칙 문서에 links.blockHosts 를 넣어 새 판 저장: ' + JSON.stringify(r).slice(0, 80));
r = post({ action: 'galleryApprove', atk, id: lk2.id });
eq([r.ok, r.error], [false, 'check'], '규칙이 바뀌어 막히는 주소가 된 링크는 승인 때 다시 점검해서 거절');
r = post({ action: 'galleryReject', atk, id: lk2.id, reason: '주소가 안 열려요' });
ok(r.ok && r.status === '반려', '반려는 링크도 그대로');
r = post({ action: 'galleryMine', token: TOK2 });
ok(r.ok && r.items.some(x => x.id === lk2.id && x.status === '반려'), '「내 작품」 목록에 링크 줄도 나와요');

r = post({ action: 'galleryHide', atk, id: lk1.id, hide: true });
ok(r.ok && JSON.parse(Buffer.from(gh.files['index.json'].b64, 'base64').toString('utf8')).apps.find(a => a.id === lk1.id).status === 'hidden', '비공개');
r = post({ action: 'galleryHide', atk, id: lk1.id, hide: false });
const ent3 = JSON.parse(Buffer.from(gh.files['index.json'].b64, 'base64').toString('utf8')).apps.find(a => a.id === lk1.id);
ok(r.ok && ent3.status === 'published' && ent3.type === 'link' && ent3.url, '다시 공개해도 링크 칸이 그대로');
r = post({ action: 'galleryManageEditCode', atk, id: lk1.id, html: b64(GOOD), baseSha: '' });
eq([r.ok, r.error], [false, 'link'], '관리자 코드 고치기는 링크 작품에 막혀요(파일이 새로 생기지 않게)');
ok(!gh.files['apps/' + lk1.id + '/app.html.txt'], '그래서 apps/<id>/app.html.txt 가 안 생겨요');
r = post({ action: 'galleryManageEditMeta', atk, id: lk1.id, meta: { title: '숫자 놀이(고침)', desc: '고친 설명', subjects: ['math'], grades: ['초3~4'], level: [], tags: [], authorShown: true } });
const ent4 = JSON.parse(Buffer.from(gh.files['index.json'].b64, 'base64').toString('utf8')).apps.find(a => a.id === lk1.id);
ok(r.ok && ent4.title === '숫자 놀이(고침)' && ent4.type === 'link' && ent4.url === 'https://padlet.com/example/number-play', '관리자 글 고치기(제목·설명)는 링크도 되고 주소·종류는 그대로');
r = post({ action: 'galleryDelete', atk, id: lk1.id });
ok(r.ok && !JSON.parse(Buffer.from(gh.files['index.json'].b64, 'base64').toString('utf8')).apps.some(a => a.id === lk1.id), '삭제(파일이 없어도 오류 없이)');
ok(post({ action: 'galleryBlocklist' }).ids.indexOf(lk1.id) >= 0, '삭제한 링크는 차단 목록에 올라요(화면에서 바로 사라져요)');
ok(!JSON.stringify(sheets['갤러리접수'].d).includes(TOK) && !JSON.stringify(E.mail.sent).includes('padlet.com/example'), '시트에 기기 열쇠 원문 없음 · 알림 메일에 주소를 싣지 않아요');
const lk3o = (sheets['갤러리접수'].d.find(x => x[0] === lk3.id) || []);
ok(lk3o.length > 0, '개인정보 주의가 붙은 링크도 심사 줄로 남아요');

/* 3. 옛 서버(고침 안 한 Code.gs)에서도 화면의 호환 길이 통하는지: 링크 요청은 거절되고(아무것도 저장 안 됨), 안내 카드(html)로 바꿔 올리면 접수돼요 */
section('옛 서버(고침 안 한 Code.gs) — 호환 길');
global.__PATCHED_SRC__ = SRC0;
const makeOld = new Function('require', '__dirname', head + '\nreturn makeEnv;')(require, __dirname);
const O = makeOld(); O.props.TEACHER_PIN = '123456'; O.props.ADMIN_PIN = '987654';
const orules = O.post({ action: 'galleryRules' }), omust = orules.rules.items.filter(i => i.level === 'must').map(i => i.id), omustLink = orules.rules.items.filter(i => i.level === 'must' && L.itemApplies(i, 'link')).map(i => i.id);
const olink = Object.assign(lbase(), { rulesVersion: orules.version, rulesHash: orules.hash, agreed: omustLink });
r = O.post(olink);
ok(!r.ok && r.error === 'agree' && /R-(?:send|size|media|font)\b/.test(r.message || ''), '옛 서버는 링크 요청을 「html 전용 항목 동의」 오류로 거절해요(화면이 이 글로 옛 서버를 알아봐요): ' + r.error + ' ' + (r.message || '').slice(0, 30));
ok(!O.sheets['갤러리접수'] || O.sheets['갤러리접수'].d.length <= 1, '거절됐으니 시트에는 아무것도 저장되지 않았어요');
r = O.post(Object.assign({}, olink, { agreed: omust }));
ok(!r.ok && r.error === 'bad' && /올릴 파일이 없어요/.test(r.message || ''), '동의 항목을 다 보내도 파일이 없으니 「올릴 파일이 없어요」(이것도 옛 서버 신호): ' + r.error);
const stub = L.stubHtml({ title: '숫자 놀이 모음', desc: '패들렛에 모아 둔 숫자 놀이예요.', url: 'https://padlet.com/example/number-play' });
const stubBody = { action: 'galleryUpload', name: '시험선생님', token: TOK, tok: TOK, clientV: 1, meta: { title: '숫자 놀이 모음', desc: '패들렛에 모아 둔 숫자 놀이예요.', how: '', sources: '링크(주소가 글로 적힌 카드)', subjects: ['math'], grades: ['초3~4'], level: ['기본교육과정'], tags: ['링크'], authorShown: true, thumb: null },
  html: b64(stub), bytes: Buffer.byteLength(stub), sha256: sha256(stub), rulesVersion: orules.version, rulesHash: orules.hash, agreed: omust, checks: { block: [], warn: [] } };
r = O.post(stubBody);
ok(r.ok && r.status === 'pending' && !r.checks.warn.length, '안내 카드(html)로 바꿔 올리면 옛 서버가 접수해요(자동 점검 막힘·주의 없음)');
const olog = O.post({ action: 'msgLogin', pin: '987654', label: '시험' });
r = O.post({ action: 'galleryList', atk: olog.atk });
ok(r.ok && r.wait.length === 1 && r.wait[0].tags.indexOf('링크') >= 0, '옛 서버 관리자 목록에 태그 「링크」 가 붙은 대기 줄 1건');

console.log('\n통과 ' + pass + ' · 실패 ' + fail);
process.exit(fail ? 1 : 0);
