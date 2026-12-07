// 「개발자에게 의견 보내기」 공용 모듈 점검: node weather/test/feedback/feedback.test.mjs
// 입력 검사 · 서버 답 나누기 · 기기 대기열(오프라인·옛 서버) · 다시 보내기 · 허니팟 · 1분 간격
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const F = require('../../js/feedback.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// 가짜 저장소
const mem = {}; const store = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
F._setStore(store);
const ago = () => { mem['jm-feedback.last'] = String(Date.now() - 120000); }; // 「1분 지남」

// ── 입력 검사 ──
ok(F._validate({ app: '급식판', message: '  ' }).err === 'empty', 'empty');
ok(F._validate({ app: '급식판', message: 'ㄱ'.repeat(1001) }).err === 'long', '1001자 long');
ok(F._validate({ app: '급식판', message: 'ㄱ'.repeat(1000) }).ok, '1000자 ok');
ok(F._validate({ app: '', message: '좋아요' }).err === 'app', 'app 없음');
ok(F._validate({ app: '급식판', message: '좋아요', contact: 'x'.repeat(61) }).err === 'contact', '연락처 61자');
let v = F._validate({ app: '<b>급식판</b>', kind: 'hack', title: '수준 "고르기"', message: '  첫 줄\n\n\n\n둘째   줄  ', contact: '  메신저 김OO ' });
ok(v.ok && v.data.kind === 'etc' && v.data.app === 'b급식판/b' && !/[<>"]/.test(v.data.title), '다듬기: 모르는 종류 etc · 꺾쇠·따옴표 빼기: ' + JSON.stringify(v.data));
ok(v.data.message === '첫 줄\n\n둘째 줄' && v.data.contact === '메신저 김OO', '줄바꿈 2줄까지·공백 정리');
ok(F._validate({ app: 'a', kind: 'praise', message: 'x' }).data.kind === 'praise', '종류 유지');
const body = F._makeBody(v.data, { page: 'https://viceom81.github.io/meal-tray/hangul/', ua: 'UA', ts: 123 });
ok(body.action === 'msgFeedback' && body.website === '' && /^[a-z0-9]{24}$/.test(body.dev) && body.ts === 123, '보낼 본문 모양: action·dev·website');
ok(F._makeBody(v.data, {}).dev === body.dev, '기기 표시는 한 번 만들면 그대로');
ok(F.KINDS.map(k => k.label).join() === '고장·불편,바라는 기능,칭찬,기타', '의견 종류 4가지');

// ── 서버 답 나누기 ──
ok(F._classify({ ok: true, id: 'F1' }).what === 'sent', 'ok → sent');
ok(F._classify({ ok: false, error: 'dup' }).what === 'sent', 'dup → sent(이미 받음)');
for (const c of ['action', 'busy', 'rate', 'server']) ok(F._classify({ ok: false, error: c }).what === 'queue', c + ' → queue');
for (const c of ['empty', 'long', 'bad', 'app']) ok(F._classify({ ok: false, error: c, message: 'm' }).what === 'reject', c + ' → reject');
ok(F._classify(null, { code: 'timeout' }).what === 'queue' && F._classify(null, {}).what === 'queue', '연결 실패 → queue');

// ── 주소: 공개 웹 앱 주소만 ──
ok(/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(F._endpoint()), '기본 주소');
globalThis.WEATHER_CONFIG = { suggestBox: { msgApiUrl: 'https://evil.test/exec' }, feedback: { apiUrl: 'https://script.google.com/macros/s/AAA_bbb-1/exec' } };
ok(F._endpoint() === 'https://script.google.com/macros/s/AAA_bbb-1/exec', 'config.feedback.apiUrl 우선');
globalThis.WEATHER_CONFIG = { suggestBox: { msgApiUrl: 'https://evil.test/exec' } };
ok(F._endpoint().startsWith('https://script.google.com/'), '이상한 주소는 건너뛰고 기본값');
delete globalThis.WEATHER_CONFIG;

// ── 보내기 흐름(가짜 서버) ──
const calls = []; let server = 'old';
F._setTransport(b => { calls.push(b); if (server === 'down') throw Object.assign(new Error('x'), { code: 'net' }); return server === 'old' ? { ok: false, error: 'action', message: '모르는 동작이에요.' } : server === 'bad' ? { ok: false, error: 'bad', message: '이 말은 보낼 수 없어요.' } : { ok: true, id: 'F' + calls.length }; });
const base = { app: '글자 짝꿍', title: '만들기', kind: 'wish', message: '사진을 두 장 올리고 싶어요', contact: '' };

F._reset(); ago();
let r = await F.submit(base);
ok(r.what === 'queue' && r.code === 'action' && F.pending() === 1, '옛 서버(모르는 동작) → 기기에 저장: ' + JSON.stringify(r));
ok(calls.length === 1 && calls[0].message === base.message, '한 번은 보내 봤어요');
r = await F.submit({ ...base, message: '두 번째 의견' });
ok(r.what === 'queue' && r.code === 'wait' && F.pending() === 2 && calls.length === 1, '앞에 기다리는 글이 있으면 줄 뒤에(바로 보내지 않음)');
await F.submit({ ...base, message: '두 번째 의견' });
ok(F.pending() === 2, '같은 글은 한 번만 저장');
// 서버가 새 버전이 되면: 1분마다 1개씩
server = 'new'; ago();
let left = await F.flush();
ok(left === 1 && calls.length === 2 && calls[1].message === base.message, '다시 보내기: 맨 앞 1개 보냄, 1개 남음');
left = await F.flush();
ok(left === 1 && calls.length === 2, '1분 안에는 또 보내지 않아요');
ago(); left = await F.flush();
ok(left === 0 && calls[2].message === '두 번째 의견' && F.pending() === 0, '1분 뒤 나머지도 보내고 대기열 비움');

// 연결 안 됨 → 저장 → 다시 되면 보내기
F._reset(); ago(); server = 'down';
r = await F.submit(base);
ok(r.what === 'queue' && F.pending() === 1, '연결 실패 → 저장');
server = 'new'; ago(); await F.flush();
ok(F.pending() === 0, '연결되면 보내요');
// 오프라인(navigator.onLine=false)이면 아예 부르지 않고 저장
F._reset(); ago();
const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
Object.defineProperty(globalThis, 'navigator', { value: { onLine: false, userAgent: 'x' }, configurable: true });
const c0 = calls.length; r = await F.submit({ ...base, message: '오프라인 글' });
ok(r.what === 'queue' && r.code === 'offline' && calls.length === c0 && F.pending() === 1, '오프라인 → 부르지 않고 저장');
if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator;
ago(); await F.flush(); ok(F.pending() === 0, '다시 온라인이면 보내요');

// 성공 · 1분 간격 · 서버가 거절하면 저장하지 않음 · 허니팟
F._reset(); ago(); server = 'new';
r = await F.submit(base); ok(r.what === 'sent' && F.pending() === 0, '성공');
r = await F.submit({ ...base, message: '바로 또' }); ok(r.what === 'queue' && r.code === 'wait', '1분 안 두 번째는 기기에서 기다렸다가');
F._reset(); ago(); server = 'bad';
r = await F.submit({ ...base, message: '나쁜 말' }); ok(r.what === 'reject' && F.pending() === 0 && /보낼 수 없어요/.test(r.msg), '서버 거절(나쁜 말) → 저장 안 함·안내');
const c1 = calls.length; F._reset(); ago(); server = 'new';
r = await F.submit({ ...base, website: 'http://spam' }); ok(r.what === 'sent' && r.trap && calls.length === c1 && F.pending() === 0, '허니팟 → 보낸 척, 실제로는 안 보냄');
r = await F.submit({ ...base, message: '' }); ok(r.what === 'reject' && r.code === 'empty', '빈 글은 화면에서 막아요');
// 둘러보기 모드
globalThis.JMTour = { on: true }; r = await F.submit(base); ok(r.what === 'tour', '둘러보기에서는 안 보내요'); delete globalThis.JMTour;

// 대기열: 10개까지 · 14일 지나면 버림
F._reset();
for (let i = 0; i < 13; i++) F._qAdd({ app: 'a', message: 'm' + i });
ok(F.pending() === 10 && F._queue()[0].body.message === 'm3', '10개까지(오래된 것부터 버림)');
const q = JSON.parse(mem['jm-feedback.queue']); q[0].at = Date.now() - 15 * 86400000; mem['jm-feedback.queue'] = JSON.stringify(q);
ok(F.pending() === 9, '14일 지난 것은 버려요');
mem['jm-feedback.queue'] = '{망가짐'; ok(F.pending() === 0, '망가진 저장값도 괜찮아요');

// ── 받는 방법(오픈채팅 · 서버 · 둘 다) ──
const OC = 'https://open.kakao.com/o/test';
ok(F.DEFAULTS.mode === 'openchat' && /^https:\/\/open\.kakao\.com\//.test(F.DEFAULTS.openchatUrl), '기본값 상수: openchat · 오픈채팅 링크 들어 있음');
delete globalThis.WEATHER_CONFIG;
let m = F._resolveMode();
ok(m.mode === 'openchat' && m.want === 'openchat' && m.openchatUrl === F.DEFAULTS.openchatUrl, '설정 없음(config.js 안 부르는 단독 도구) → 기본 링크로 openchat: ' + JSON.stringify(m));
globalThis.WEATHER_CONFIG = { feedback: { mode: 'openchat', openchatUrl: '' } };
ok(F._resolveMode().mode === 'server' && F.mode() === 'server', 'config openchat + 빈 링크 → server');
globalThis.WEATHER_CONFIG = { feedback: { mode: 'openchat', openchatUrl: OC } };
m = F._resolveMode(); ok(m.mode === 'openchat' && m.openchatUrl === OC, 'config openchat + 링크 → openchat');
globalThis.WEATHER_CONFIG = { feedback: { mode: 'both', openchatUrl: '  ' + OC + ' ' } };
m = F._resolveMode(); ok(m.mode === 'both' && m.openchatUrl === OC, 'both + 링크(앞뒤 빈칸 정리)');
globalThis.WEATHER_CONFIG = { feedback: { mode: 'server', openchatUrl: OC } };
m = F._resolveMode(); ok(m.mode === 'server' && m.openchatUrl === '', 'server 면 링크가 있어도 서버만');
globalThis.WEATHER_CONFIG = { feedback: { mode: 'BOTH', openchatUrl: OC } };
ok(F._resolveMode().mode === 'both', '대소문자 상관없음');
globalThis.WEATHER_CONFIG = { feedback: { mode: '이상한', openchatUrl: OC } };
ok(F._resolveMode().mode === 'openchat', '모르는 모드 → 기본(openchat)');
globalThis.WEATHER_CONFIG = { feedback: { mode: 'both', openchatUrl: 'https://evil.test/o/x' } };
ok(F._resolveMode().mode === 'server', '카카오 주소가 아니면 서버 방식');
// open() 옵션이 config 보다 먼저(config.js 를 안 부르는 단독 도구)
globalThis.WEATHER_CONFIG = { feedback: { mode: 'server', openchatUrl: '' } };
ok(F._resolveMode({ mode: 'both', openchatUrl: OC }).mode === 'both', '옵션 mode·openchatUrl 우선');
globalThis.WEATHER_CONFIG = { feedback: { mode: 'openchat', openchatUrl: OC } };
ok(F._resolveMode({ openchatUrl: '' }).mode === 'server', '옵션으로 빈 링크를 주면 그 값(서버)');
ok(F._resolveMode({ mode: 'server' }).mode === 'server', '옵션 mode 만 바꾸기');
delete globalThis.WEATHER_CONFIG;
ok(F._resolveMode({ openchatUrl: OC }).mode === 'openchat', 'config 없음 + 옵션 링크 → 기본 모드 openchat');
ok(F.openchatUrl() === F.DEFAULTS.openchatUrl && F.openchatUrl({ mode: 'server' }) === '', 'openchatUrl(): 오픈채팅이면 링크, 서버면 빈칸');
// ── 안내 멘트(앱 이름 + 을/를) ──
ok(F.guideText('글자 짝꿍').indexOf('글자 짝꿍을 쓰다가') === 0, '안내 멘트: 받침 있으면 을');
ok(F.guideText('하모니 연주').indexOf('하모니 연주를 쓰다가') === 0, '안내 멘트: 받침 없으면 를');
ok(F.guideText('App').indexOf('App을(를)') === 0 && F.guideText('').indexOf('프로그램을') === 0, '안내 멘트: 한글 아님·빈 이름');
ok(/「지구별 LAB」/.test(F.guideText('상황판')) && /익명 프로필/.test(F.guideText('상황판')) && /화면 캡처/.test(F.guideText('상황판')), '안내 멘트: 방 이름·익명·캡처');

// ── 허용 주소 검사 ──
for (const u of [OC, 'https://open.kakao.com/o/gAbC12dE', 'https://open.kakao.com/me/jigu', 'https://open.kakao.com/o/sAbc?code=1'])
  ok(F._okOpenchat(u) === u, '허용: ' + u);
for (const u of ['', null, 'http://open.kakao.com/o/x', 'https://open.kakao.com.evil.test/o/x', 'https://evil.test/?https://open.kakao.com/o/x', 'javascript:alert(1)//https://open.kakao.com/', 'https://open.kakao.com/o/x"onmouseover=1', 'https://open.kakao.com/o/a b', 'https://open.kakao.com/', 'https://open.kakao.com/o/' + 'a'.repeat(300), 'https://pf.kakao.com/_abc'])
  ok(F._okOpenchat(u) === '', '거절: ' + String(u).slice(0, 60));

// ── 새 창 열기(실제 이동은 안 해요: 가짜 open) ──
const opened = []; globalThis.open = (u, t, f) => { opened.push([u, t, f]); return null; };
ok(F.openChat(OC) === true && opened.length === 1 && opened[0][0] === OC && opened[0][1] === '_blank' && /noopener/.test(opened[0][2]), '허용 주소 → 새 창(_blank, noopener)');
ok(F.openChat('https://evil.test/o/x') === false && opened.length === 1, '이상한 주소는 열지 않아요');
ok(F.openChat('') === false && opened.length === 1, '빈 주소는 열지 않아요');
delete globalThis.open;
ok(F.openChat(OC) === false, 'open 이 없는 곳(node)에서는 false');

// ── 「앱 정보 복사」 문구 ──
ok(F.copyText({ app: '글자 짝꿍', title: '만들기 화면', page: 'https://viceom81.github.io/meal-tray/hangul/?name=김철수&key=abc#x' }) === '[글자 짝꿍] 페이지: 만들기 화면 · https://viceom81.github.io/meal-tray/hangul/\n의견: ', '복사 문구: [앱] 페이지: 화면 · 주소(물음표 뒤 빼기)');
ok(F.copyText({ app: '급식판 차리기', page: 'https://x.test/tray/' }) === '[급식판 차리기] 페이지: https://x.test/tray/\n의견: ', '화면 이름 없으면 주소만');
ok(F.copyText({ app: '', title: '', page: '' }) === '[앱] 페이지: -\n의견: ', '아무것도 없으면 [앱] 페이지: -');
const ct = F.copyText({ app: '<b>상황판</b>', title: '설정 "1"', page: 'https://x.test/' });
ok(!/[<>"]/.test(ct) && ct.startsWith('[b상황판/b] 페이지: 설정 1'), '꺾쇠·따옴표 빼기: ' + ct);
ok(!/dev|ua|Mozilla/.test(F.copyText({ app: 'a', title: 't', page: 'https://x.test/' })), '기기 정보·이름 없음');

F._reset();
console.log('feedback.test ok', n);
process.exit(0);
