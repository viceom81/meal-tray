#!/usr/bin/env node
/* feedback-server-test.js — Code.gs 「앱 의견」 절(msgFeedback · msgAdminFbAct · msgAdminList 의 fb 칸)을 Node 에서 시험해요.
 * tools/gallery-server-test.js 의 가짜 구글 서비스 틀(makeEnv)을 그대로 빌려 써요(그 파일은 건드리지 않아요).
 * 실행: node tools/feedback-server-test.js   (모두 통과하면 종료 코드 0)
 */
'use strict';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'gallery-server-test.js'), 'utf8').replace(/^#!.*\n/, '');
const head = src.slice(0, src.indexOf('/* ───── 시험 틀'));
const makeEnv = new Function('require', '__dirname', head + '\nreturn makeEnv;')(require, __dirname);

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  X 실패: ' + m); } };
const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); ok(A === B, m + '  (기대 ' + B + ' / 실제 ' + A + ')'); };
const section = t => console.log('\n■ ' + t);

function env() {
  const E = makeEnv();
  E.props.ADMIN_PIN = '987654';
  E.atk = E.post({ action: 'msgLogin', pin: '987654', label: '시험' }).atk;
  E.clearMinute = () => Object.keys(E.cache).forEach(k => { if (/^fb:(m|dup):/.test(k)) delete E.cache[k]; });
  return E;
}
const DEV = 'abcdefgh12345678', DEV2 = 'zyxwvuts87654321';
const base = { action: 'msgFeedback', app: '글자 짝꿍', kind: 'wish', title: '만들기 화면', message: '사진을 두 장 올리고 싶어요', contact: '', page: 'https://viceom81.github.io/meal-tray/hangul/?name=홍길동#x', ua: 'Mozilla/5.0 (시험)', ts: Date.now(), dev: DEV, website: '' };

section('보내기 → 「앱의견」 탭에 한 줄');
{
  const E = env();
  const r = E.post(base);
  ok(r.ok === true && /^F\d{12}[0-9a-z]+$/.test(r.id), '접수 ok·id 모양: ' + JSON.stringify(r));
  const sh = E.sheets['앱의견'];
  ok(!!sh && sh.d.length === 2, '탭이 생기고 제목 줄 + 1줄');
  eq(sh.d[0].slice(0, 6), ['id', '받은때', '앱', '종류', '제목', '내용'], '제목 줄');
  const row = sh.d[1];
  eq([row[2], row[3], row[4], row[5]], ['글자 짝꿍', 'wish', '만들기 화면', '사진을 두 장 올리고 싶어요'], '앱·종류·제목·내용');
  eq(row[7], 'https://viceom81.github.io/meal-tray/hangul/', '페이지 주소는 물음표·# 앞까지만(이름이 섞여도 안 남아요)');
  ok(/^[0-9a-f]{10}$/.test(row[10]) && !String(row).includes(DEV), '기기 칸은 해시 앞 10자만(기기 표시 원문은 안 남아요)');
  ok(!E.sheets['메시지'] || E.sheets['메시지'].d.length <= 1, '메시지 탭에는 쓰지 않아요');
  // 관리자 목록에 붙어요
  const L = E.post({ action: 'msgAdminList', atk: E.atk });
  ok(L.ok && Array.isArray(L.fb) && L.fb.length === 1 && L.fbUnread === 1, '관리자 목록 fb 1개·안 읽음 1');
  eq(L.fb[0].app + '|' + L.fb[0].kind + '|' + L.fb[0].text, '글자 짝꿍|wish|사진을 두 장 올리고 싶어요', '목록 내용');
  // rev 가 바뀌어 폴링이 새로 받아요
  const P0 = E.post({ action: 'msgAdminPoll', atk: E.atk, rev: L.rev });
  ok(P0.same === true, '그대로면 same');
  E.clearMinute();
  E.post({ ...base, message: '두 번째 의견', dev: DEV2 });
  const P1 = E.post({ action: 'msgAdminPoll', atk: E.atk, rev: L.rev });
  ok(!P1.same && P1.fb.length === 2 && P1.fbUnread === 2, '새 의견이 오면 폴링이 새 목록(fb 2)');
  ok(E.mail.sent.length >= 1, '메일 알림(숫자만) 시도');
  ok(!E.mail.sent.some(m => /사진을 두 장/.test(m.body + m.subject)), '메일에 의견 내용은 안 들어가요');
}

section('검사: 빈 글·1000자·종류·앱·나쁜 말·허니팟');
{
  const E = env();
  eq(E.post({ ...base, message: '   ' }).error, 'empty', '빈 글');
  eq(E.post({ ...base, message: 'ㄱ'.repeat(1001) }).error, 'long', '1001자');
  ok(E.post({ ...base, message: 'ㄱ'.repeat(1000) }).ok, '1000자 ok'); E.clearMinute();
  eq(E.post({ ...base, app: '  ' }).error, 'app', '앱 이름 없음');
  eq(E.post({ ...base, message: '이거 존나 불편해요' }).error, 'bad', '나쁜 말');
  const hp = E.post({ ...base, message: '스팸 광고', website: 'http://spam.test' });
  ok(hp.ok === true && hp.id === '', '허니팟: 성공처럼 보이지만');
  ok(!E.sheets['앱의견'].d.some(r => /스팸/.test(r[5])), '…저장하지 않아요');
  E.clearMinute();
  const r = E.post({ ...base, kind: 'hack', message: '<script>alert(1)</script> =SUM(A1)', contact: '=HYPERLINK("x") 010', app: '<b>급식판</b>', page: 'javascript:alert(1)', ts: 'x' });
  ok(r.ok, '이상한 값도 다듬어서 받아요');
  const row = E.sheets['앱의견'].d[E.sheets['앱의견'].d.length - 1];
  eq(row[3], 'etc', '모르는 종류 → etc');
  ok(!/[<>]/.test(row[5]) && !/[<>]/.test(row[2]), '꺾쇠 없음');
  ok(/^'/.test(row[6]) || !/^[=+\-@]/.test(row[6]), '연락처 수식 막기');
  eq(row[7], '', '허용 안 된 페이지 주소는 비워요');
  eq(row[9], '', '이상한 기기시각은 비워요');
  ok(E.post({ ...base, page: 'https://evil.test/meal-tray/' }).error === 'rate', '(같은 기기 1분) 다음 시험 준비');
  E.clearMinute();
  E.post({ ...base, message: '주소 시험', page: 'https://evil.test/x' });
  eq(E.sheets['앱의견'].d[E.sheets['앱의견'].d.length - 1][7], '', '다른 사이트 주소는 비워요');
}

section('막기: 같은 기기 1분 1번 · 같은 글 · 하루 한도');
{
  const E = env();
  ok(E.post(base).ok, '첫 번째');
  eq(E.post({ ...base, message: '바로 또' }).error, 'rate', '같은 기기 1분 안 두 번째는 막아요');
  ok(E.post({ ...base, message: '다른 기기', dev: DEV2 }).ok, '다른 기기는 돼요');
  E.clearMinute();
  ok(E.post({ ...base, message: '1분 뒤' }).ok, '1분 지나면 돼요');
  Object.keys(E.cache).forEach(k => { if (/^fb:m:/.test(k)) delete E.cache[k]; });
  eq(E.post({ ...base, message: '1분 뒤' }).error, 'dup', '같은 글을 10분 안에 또 보내면 dup');
  let last = null;
  for (let i = 0; i < 25; i++) { E.clearMinute(); last = E.post({ ...base, message: '하루 한도 ' + i }); if (!last.ok) break; }
  eq(last.error, 'rate', '같은 기기 하루 20번 넘으면 막아요');
}

section('관리자: 읽음·안 읽음·삭제 · 열쇠 없으면 막기');
{
  const E = env();
  E.post(base); E.clearMinute(); E.post({ ...base, message: '둘째', dev: DEV2 });
  const L = E.post({ action: 'msgAdminList', atk: E.atk }), [a, b] = L.fb.map(f => f.id);
  eq(E.post({ action: 'msgAdminFbAct', op: 'read', ids: [a] }).error, 'auth', '열쇠 없으면 auth');
  eq(E.post({ action: 'msgAdminFbAct', atk: 'x'.repeat(48), op: 'read', ids: [a] }).error, 'auth', '틀린 열쇠 auth');
  eq(E.post({ action: 'msgAdminFbAct', atk: E.atk, op: 'archive', ids: [a] }).error, 'op', '모르는 동작');
  eq(E.post({ action: 'msgAdminFbAct', atk: E.atk, op: 'read', ids: [] }).error, 'ids', '고른 것 없음');
  ok(E.post({ action: 'msgAdminFbAct', atk: E.atk, op: 'read', ids: [a] }).n === 1, '읽음');
  let L2 = E.post({ action: 'msgAdminList', atk: E.atk });
  ok(L2.fbUnread === 1 && L2.fb.find(f => f.id === a).read > 0, '읽음 반영');
  ok(E.post({ action: 'msgAdminFbAct', atk: E.atk, op: 'unread', ids: [a] }).n === 1, '안 읽음으로');
  ok(E.post({ action: 'msgAdminList', atk: E.atk }).fbUnread === 2, '안 읽음 반영');
  ok(E.post({ action: 'msgAdminFbAct', atk: E.atk, op: 'delete', ids: [b] }).n === 1, '삭제');
  L2 = E.post({ action: 'msgAdminList', atk: E.atk });
  ok(L2.fb.length === 1 && L2.fb[0].id === a, '삭제한 것은 목록에서 빠져요');
  ok(E.sheets['앱의견'].d.length === 3 && E.sheets['앱의견'].d.some(r => r[0] === b && r[12] === 'Y'), '시트 줄은 남고 삭제 칸에 Y');
  // 의견 시트가 없는 서버에서도 목록은 돼요(시트를 만들지 않아요)
  const E2 = env();
  const L3 = E2.post({ action: 'msgAdminList', atk: E2.atk });
  ok(L3.ok && L3.fb.length === 0 && L3.fbUnread === 0 && !E2.sheets['앱의견'], '의견이 없으면 빈 목록·탭 안 만듦');
}

section('다른 이름 action:"feedback" · PIN 문지기에 안 걸려요');
{
  const E = env();
  const r = E.post({ ...base, action: 'feedback' });
  ok(r.ok && /^F/.test(r.id), 'feedback 도 받아요');
  ok(!Object.keys(E.cache).some(k => /^pinfail:/.test(k)), 'PIN 틀린 횟수에 세지 않아요');
}

console.log('\n' + (fail ? '실패 ' + fail + '개, ' : '') + '통과 ' + pass + '개');
process.exit(fail ? 1 : 0);
