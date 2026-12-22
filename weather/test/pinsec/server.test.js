#!/usr/bin/env node
/* server.test.js — Code.gs 의 관리자 번호·로그인 열쇠 보안 고침(2026-12-22)을 Node 에서 시험해요.
 *  · 새로 정하는 번호는 8자리 이상(pinNewOk_·setup·msgSetup) / 예전 짧은 번호로 들어오는 것은 그대로
 *  · 비밀번호가 들어가는 읽기를 본문으로: POST {action:'read', q} 가 GET 과 같은 답 · msgCaps
 *  · 전체 한도(15분 200번)에 닿으면 알림 메일 하루 한 통 · 로그인 열쇠 수명 7일
 * tools/gallery-server-test.js 의 가짜 구글 서비스 틀(makeEnv)을 빌려 써요(그 파일은 건드리지 않아요). 시험 번호는 모두 지어낸 값이에요.
 * 실행: node weather/test/pinsec/server.test.js   (모두 통과하면 종료 코드 0)
 */
'use strict';
const fs = require('fs'), path = require('path');
const TOOLS = path.join(__dirname, '..', '..', '..', 'tools');
const src = fs.readFileSync(path.join(TOOLS, 'gallery-server-test.js'), 'utf8').replace(/^#!.*\n/, '');
const makeEnv = new Function('require', '__dirname', src.slice(0, src.indexOf('/* ───── 시험 틀')) + '\nreturn makeEnv;')(require, TOOLS);

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  X 실패: ' + m); } };
const eq = (a, b, m) => { const A = JSON.stringify(a), B = JSON.stringify(b); ok(A === B, m + '  (기대 ' + B + ' / 실제 ' + A + ')'); };
const section = t => console.log('\n■ ' + t);
const DEV = 'abcdefgh12345678';
const SHORT = '2468', LONG = 'ab12cd34ef', TEACH = '135790';
function env(adminPin) {
  const E = makeEnv();
  E.props.ADMIN_PIN = adminPin || SHORT; E.props.TEACHER_PIN = TEACH;
  E.get = p => JSON.parse(E.ctx.doGet({ parameter: p }).getContent());
  return E;
}
const strip = j => { const o = Object.assign({}, j); delete o.updated; return o; };

section('예전에 정한 짧은 번호로 들어가기(그대로 돼야 해요)');
{
  const E = env(SHORT);
  ok(E.get({ mode: 'admin', pin: SHORT, dev: DEV }).ok === true, 'GET 주소 방식: 4자리 번호로 들어가요');
  ok(E.post({ action: 'read', q: { mode: 'admin', pin: SHORT }, dev: DEV }).ok === true, 'POST 본문 방식: 4자리 번호로 들어가요');
  ok(E.post({ action: 'msgLogin', pin: SHORT, label: '시험', dev: DEV }).ok === true, '메시지함 로그인: 4자리 번호로 들어가요');
  ok(E.post({ action: 'adminList', pin: SHORT, dev: DEV }).ok === true, '시트 저장용 본문 PIN 도 그대로');
}

section('새로 정하는 번호는 8자리 이상(숫자·영어 글자)');
{
  const E = env(), f = E.ctx.pinNewOk_;
  eq([f('1234567'), f('12345678'), f('abcd1234'), f('Ab3dEf9hJk'), f('1234 5678'), f('12345678!'), f(''), f('a'.repeat(32)), f('a'.repeat(33))],
    [false, true, true, true, false, false, false, true, false], 'pinNewOk_');
  // 시트 메뉴 흉내: 짧은 번호를 넣으면 다시 묻고, 8자리 이상을 넣어야 저장돼요
  const alerts = []; let answers = [];
  const ui = { ButtonSet: { OK_CANCEL: 1 }, Button: { OK: 'ok' }, alert: m => alerts.push(String(m)), prompt: () => { const v = answers.shift(); return { getSelectedButton: () => (v === undefined ? 'cancel' : 'ok'), getResponseText: () => v }; } };
  E.ctx.SpreadsheetApp.getUi = () => ui;
  answers = [TEACH, '1234', '1234567', LONG];
  E.ctx.setup();
  eq(E.props.ADMIN_PIN, LONG, 'setup: 4자리·7자리는 거절, 10자리(글자 섞음)는 저장');
  ok(alerts.filter(a => /8~32자리/.test(a)).length === 2, 'setup: 거절할 때마다 안내(2번)');
  ok(E.get({ mode: 'admin', pin: LONG, dev: DEV }).ok === true, '글자가 섞인 새 번호로 들어가요');
  ok(E.get({ mode: 'admin', pin: SHORT, dev: DEV }).error === 'pin', '바꾼 뒤에는 옛 번호가 안 돼요');
  answers = ['123456']; alerts.length = 0; E.ctx.msgSetup();
  ok(!E.props.MSG_PIN && /8~32자리/.test(alerts[0] || ''), 'msgSetup: 6자리는 이제 거절');
  answers = ['86420975']; E.ctx.msgSetup();
  eq(E.props.MSG_PIN, '86420975', 'msgSetup: 8자리 저장');
}

section('본문 읽기(read) = 주소 읽기(GET)');
{
  const E = env(LONG);
  E.post({ action: 'add', pin: LONG, row: { start: '20991201', end: '20991201', title: '시험 안내', student: '시험이에요', target: 'both', course: '전체', kind: '월간', show: 'Y' } });
  eq(strip(E.post({ action: 'read', q: { mode: 'admin', pin: LONG }, dev: DEV })), strip(E.get({ mode: 'admin', pin: LONG, dev: DEV })), 'admin 목록이 같아요');
  eq(strip(E.post({ action: 'read', q: { mode: 'teacher', pin: TEACH, days: 1 }, dev: DEV })).ok, true, '교사 번호 확인');
  eq(E.post({ action: 'read', q: { action: 'evtGet', mode: 'admin', pin: LONG }, dev: DEV }).kind, 'evt', '행사 자료 목록');
  eq(E.post({ action: 'read', q: { action: 'ttGet', cls: '초등-6-1', pin: TEACH }, dev: DEV }).ok, true, '시간표 받기');
  eq(E.post({ action: 'read', q: { mode: 'admin', pin: 'nope0000' }, dev: DEV }).error, 'pin', '틀린 번호는 pin 오류');
  eq(E.cache['pinfail:' + DEV], '1', '틀린 횟수는 한 번만 세요');
  eq(E.post({ action: 'read', q: { mode: 'student' } }).ok, true, '번호 없는 읽기도 돼요');
  eq(E.post({ action: 'read' }).ok, true, 'q 가 없으면 학생용 목록(오류 없음)');
  const c = E.post({ action: 'msgCaps' });
  ok(c.ok === true && c.caps.read === 1 && c.caps.pinMin === 8 && c.caps.sessDays === 7, 'msgCaps: read·pinMin 8·sessDays 7');
  ok(!E.cache['pinfail:old'] && !E.cache['msgfail:old'], 'msgCaps 는 틀린 횟수를 세지 않아요');
  ok(!/callback|nope0000/.test(JSON.stringify(E.post({ action: 'read', q: { mode: 'admin', pin: 'nope0000', callback: 'x' }, dev: 'zyxwvuts87654321' }))), '답에 넣은 번호·callback 이 되돌아오지 않아요');
}

section('전체 한도(15분 200번) → 알림 메일 하루 한 통');
{
  const E = env(LONG); E.mail.email = 'owner@school.test';
  for (let i = 0; i < 199; i++) E.get({ mode: 'admin', pin: 'bad' + i, dev: 'dev' + String(i).padStart(4, '0') + 'aaaaaaaaaaaa' });
  eq(E.mail.sent.length, 0, '199번까지는 메일 없음');
  E.get({ mode: 'admin', pin: 'bad', dev: 'devlast0aaaaaaaaaaaa' });
  eq(E.mail.sent.length, 1, '200번째에 메일 한 통');
  const m = E.mail.sent[0];
  eq(m.to, 'owner@school.test', '받는 주소: 속성이 없으면 배포한 계정');
  ok(!/bad\d|devlast|dev0\d/.test(m.subject + m.body), '메일에 넣은 번호·기기 표시가 없어요');
  eq(E.get({ mode: 'admin', pin: LONG, dev: 'newdevice0aaaaaaaaaa' }).error, 'locked', '한도 뒤 새 기기는 잠깐 막혀요');
  for (let i = 0; i < 5; i++) E.get({ mode: 'admin', pin: 'x', dev: 'another' + i + 'aaaaaaaaaaaa' });
  eq(E.mail.sent.length, 1, '같은 날에는 더 보내지 않아요');
  Object.keys(E.cache).forEach(k => delete E.cache[k]); // 15분 뒤(캐시가 비어도) 같은 날이면 속성 FAIL_ALERT_DAY 가 막아요
  for (let i = 0; i < 200; i++) E.get({ mode: 'admin', pin: 'bad' + i, dev: 'dex' + String(i).padStart(4, '0') + 'aaaaaaaaaaaa' });
  eq(E.mail.sent.length, 1, '캐시가 비워져도 하루 한 통');
  E.props.FAIL_ALERT_DAY = '20000101'; Object.keys(E.cache).forEach(k => delete E.cache[k]); E.props.NOTIFY_EMAIL = 'other@school.test';
  for (let i = 0; i < 200; i++) E.get({ mode: 'admin', pin: 'bad' + i, dev: 'dey' + String(i).padStart(4, '0') + 'aaaaaaaaaaaa' });
  eq(E.mail.sent.length, 2, '다음 날에는 다시 한 통');
  eq(E.mail.sent[1].to, 'other@school.test', '받는 주소: 스크립트 속성 NOTIFY_EMAIL 이 먼저');
  // 메일이 실패해도 비밀번호 확인은 그대로
  const F = env(LONG); F.mail.fail = true;
  for (let i = 0; i < 200; i++) F.get({ mode: 'admin', pin: 'bad' + i, dev: 'dez' + String(i).padStart(4, '0') + 'aaaaaaaaaaaa' });
  Object.keys(F.cache).forEach(k => delete F.cache[k]);
  ok(F.get({ mode: 'admin', pin: LONG, dev: DEV }).ok === true, '메일이 실패해도 로그인은 돼요');
  ok(!/ADMIN_PIN|ab12cd34ef/.test(fs.readFileSync(path.join(__dirname, '..', '..', 'notices-backend', 'Code.gs'), 'utf8').match(/function failAlert_[\s\S]*?\n}\n/)[0].replace(/PIN\) 설정/g, '')), '알림 코드에 번호·주소가 적혀 있지 않아요');
}

section('로그인 열쇠 수명 7일');
{
  const E = env(LONG), t0 = Date.now();
  const j = E.post({ action: 'msgLogin', pin: LONG, label: '시험', dev: DEV });
  ok(j.ok && j.days === 7, 'days 7');
  ok(Math.abs(j.expires - (t0 + 7 * 86400000)) < 60000, '만료 시각이 7일 뒤');
  ok(E.post({ action: 'msgAdminPoll', atk: j.atk }).ok === true, '열쇠로 목록 받기');
  const sh = E.sheets['메시지세션']; sh.d[1][2] = new Date(Date.now() - 1000); Object.keys(E.cache).forEach(k => delete E.cache[k]);
  eq(E.post({ action: 'msgAdminPoll', atk: j.atk }).error, 'auth', '만료된 열쇠는 거절');
}

console.log('\n' + (fail ? '실패 ' + fail + '건 · ' : '') + '통과 ' + pass + '건');
process.exit(fail ? 1 : 0);
