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

F._reset();
console.log('feedback.test ok', n);
process.exit(0);
