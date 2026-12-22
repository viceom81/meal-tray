// 코드 오류 자동 수집 시험: node weather/test/errreport/errreport.test.mjs
// 순수 함수(고르기·다듬기·한도) · 가짜 창에서 실제 흐름(보내는 본문·횟수) · 서버(Code.gs errReport_ — 가짜 구글 서비스)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const HERE = path.dirname(new URL(import.meta.url).pathname), W = path.resolve(HERE, '..', '..'), ROOT = path.resolve(W, '..');
const C = require('../../js/error-report.js');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('  X 실패: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (기대 ' + JSON.stringify(b) + ' / 실제 ' + JSON.stringify(a) + ')');
const O = 'https://viceom81.github.io';

// ── 고르기
eq(C.pick({ type: 'error', message: 'Script error.', filename: '' }, O), null, '다른 출처 Script error. 는 버림');
eq(C.pick({ type: 'error', message: 'x is not defined', filename: 'chrome-extension://abc/content.js', lineno: 3 }, O), null, '확장 프로그램은 버림');
eq(C.pick({ type: 'error', message: 'x is not defined', filename: 'https://evil.example/a.js', lineno: 3 }, O), null, '바깥 사이트 파일은 버림');
eq(C.pick({ type: 'error', message: 'TypeError: Failed to fetch', filename: O + '/meal-tray/weather/js/news.js', lineno: 9 }, O), null, '인터넷 끊김류는 버림');
eq(C.pick({ type: 'error', message: 'Uncaught TypeError: a.b is not a function', filename: O + '/meal-tray/weather/js/app.js?v=20261222-39&class=3-2', lineno: 120, colno: 4 }, O), { msg: 'Uncaught TypeError: a.b is not a function', file: '/meal-tray/weather/js/app.js', line: 120 }, '우리 파일 오류: 파일은 물음표 앞까지만');
eq(C.pick({ type: 'unhandledrejection', reason: 'just a string' }, O), null, '위치 모르는 약속 실패는 버림');
const st = 'TypeError: boom\n    at f (chrome-extension://x/y.js:1:1)\n    at g (' + O + '/meal-tray/weather/js/news.js?v=1:77:13)';
eq(C.pick({ type: 'unhandledrejection', reason: { name: 'TypeError', message: 'boom', stack: st } }, O), { msg: 'TypeError: boom', file: '/meal-tray/weather/js/news.js', line: 77 }, '약속 실패: stack 에서 우리 파일 첫 위치');
// ── 다듬기(개인정보)
eq(C.cleanMsg('못 읽음 https://x.test/a/b?class=3-2&name=가나#q 끝'), '못 읽음 https://x.test/a/b 끝', '글 속 주소의 물음표 뒤 값 지움');
eq(C.cleanMsg('3학년 2반 시간표 없음'), '(반) 시간표 없음', '반 표시 가림');
ok(C.cleanMsg('가'.repeat(500)).length === 160, '160자까지');
// ── 한도
{
  let thr = null, r, sentN = 0;
  r = C.allow(thr, 'a', '2026-12-22'); ok(r.ok, '처음은 보냄'); thr = r.thr;
  r = C.allow(thr, 'a', '2026-12-22'); eq([r.ok, r.why], [false, 'same'], '같은 오류는 하루 1번');
  for (let i = 0; i < 20; i++) { r = C.allow(thr, 'k' + i, '2026-12-22'); thr = r.thr; if (r.ok) sentN++; }
  eq(sentN, C.DAY_CAP - 1, '기기당 하루 10건까지'); eq(r.why, 'day-cap', '넘으면 day-cap');
  r = C.allow(thr, 'a', '2026-12-23'); ok(r.ok && r.thr.n === 1, '날이 바뀌면 다시');
}
// ── 보내지 않는 까닭
const Q = (s) => new URLSearchParams(s);
eq(C.skipFor({ api: 'u', query: Q('') }), '', '보통은 보냄');
eq(C.skipFor({ api: 'u', statsOff: true, query: Q('') }), 'off', '통계 보내기 끔 → 오류도 안 보냄');
eq(C.skipFor({ api: '', query: Q('') }), 'noapi', '서버 주소 없음');
eq(C.skipFor({ api: 'u', tour: true }), 'tour', '둘러보기');
eq(C.skipFor({ api: 'u', query: Q('date=2026-12-24') }), 'test', '점검용 주소');
eq(C.skipFor({ api: 'u', webdriver: true, query: Q('') }), 'webdriver', '자동 조작 브라우저');
// ── 본문: 지금 서버(msgFeedback)가 받는 칸 그대로 + 개인정보 없음
{
  const b = C.body({ msg: 'boom', file: '/meal-tray/weather/js/app.js', line: 5, ver: '20261222-39', school: 'baebong', w: 1920, h: 1080, ua: 'Mozilla/5.0 (X11; Linux x86_64)', page: O + '/meal-tray/weather/?class=3-2', now: 1798000000000, dev: 'abcdefgh12345678' });
  eq(Object.keys(b).sort(), ['action', 'app', 'contact', 'dev', 'err', 'kind', 'message', 'page', 'school', 'title', 'ts', 'ua', 'website'], '본문 칸');
  eq([b.action, b.app, b.kind, b.school, b.ua, b.page], ['msgFeedback', '오류수집', 'bug', 'baebong', 'pc', O + '/meal-tray/weather/'], '접수 경로·학교·기기 종류·페이지(물음표 앞)');
  ok(/판: 20261222-39/.test(b.message) && /화면: 1920x1080/.test(b.message) && /위치: \/meal-tray\/weather\/js\/app\.js:5/.test(b.message), '글에 판·화면·위치');
  ok(!/Mozilla|class=|3-2/.test(JSON.stringify(b)), '브라우저 원문·주소 값 없음');
  ok(b.message.length < 1000 && b.title.length <= 60, '서버 길이 제한 안');
}

// ── 가짜 창에서 실제 흐름
function fakeWin(opt) {
  opt = opt || {};
  const ls = Object.assign({}, opt.ls), posts = [], hs = {};
  const win = {
    location: { origin: O, pathname: '/meal-tray/weather/', search: opt.search || '' }, innerWidth: 1920, innerHeight: 1080, APP_V: '20261222-39',
    navigator: { userAgent: 'Mozilla/5.0 (X11)', onLine: true, webdriver: false },
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); } },
    JMSchool: { id: opt.school || 'jeongmun', get: (p, fb) => (p === 'servers.msgApiUrl' ? (opt.api === undefined ? 'https://script.google.com/macros/s/AKfycbTEST_test-123/exec' : opt.api) : fb) },
    addEventListener: (t, f) => { hs[t] = f; },
    fetch: (u, o) => { posts.push({ u, body: JSON.parse(o.body) }); return opt.fetchFail ? Promise.reject(new Error('x')) : Promise.resolve({ ok: true }); },
    crypto: { getRandomValues: (a) => { for (let i = 0; i < a.length; i++) a[i] = i * 7; return a; } },
    setTimeout: () => 0, clearTimeout: () => {}, URLSearchParams, Date, JSON, Math, Uint8Array
  };
  const src = fs.readFileSync(path.join(W, 'js/error-report.js'), 'utf8');
  vm.runInNewContext('(function(window, setTimeout, clearTimeout, module){' + src + '\n})(win, win.setTimeout, win.clearTimeout, undefined)', { win, URLSearchParams, Promise });
  return { win, ls, posts, hs };
}
const ev = (i, file) => ({ type: 'error', message: 'Uncaught Error: e' + i, filename: O + '/meal-tray/weather/js/' + (file || 'app.js') + '?v=1', lineno: 10 + i });
{
  const F = fakeWin();
  ok(typeof F.hs.error === 'function' && typeof F.hs.unhandledrejection === 'function', 'error · unhandledrejection 을 듣고 있음');
  F.hs.error(ev(1));
  eq(F.posts.length, 1, '첫 오류는 바로 보냄');
  eq([F.posts[0].body.app, F.posts[0].body.err.f, F.posts[0].body.err.l, F.posts[0].body.err.v, F.posts[0].body.err.s], ['오류수집', '/meal-tray/weather/js/app.js', 11, '20261222-39', '1920x1080'], '보낸 본문');
  ok(/^[a-z0-9]{24}$/.test(F.posts[0].body.dev) && F.ls['jm.fail.dev'] === F.posts[0].body.dev, '기기 표시는 고장 신고와 같은 칸(난수)');
  eq(F.win.JMErrorReport._handle(ev(1)), 'same', '같은 오류 다시 → 안 보냄');
  for (let i = 2; i < 12; i++) F.win.JMErrorReport._handle(ev(i));
  eq(F.win.JMErrorReport._handle(ev(50)), 'session-cap', '한 화면에서 5건까지');
  eq(JSON.parse(F.ls['jm.err.thr']).n, 5, '기기 기록 5건');
  eq(F.posts.length, 1, '나머지는 61초 간격으로 줄 서요(서버 1분 1번 규칙)');
}
eq(fakeWin({ ls: { 'jm-weather.cstat.v1': '{"off":1}' } }).win.JMErrorReport._handle(ev(1)), 'off', '통계 보내기 꺼짐 → 안 보냄');
eq(fakeWin({ search: '?state=rain' }).win.JMErrorReport._handle(ev(1)), 'test', '점검용 주소 → 안 보냄');
eq(fakeWin({ api: '' }).win.JMErrorReport._handle(ev(1)), 'noapi', '서버 주소 없음 → 안 보냄');
{ const F = fakeWin({ fetchFail: true }); eq(F.win.JMErrorReport._handle(ev(1)), '', '서버가 실패해도 예외 없이 조용히'); }
{ // 하루 10건: 화면을 다시 열어도(세션 새로) 기기 기록으로 막아요
  let ls = {}, total = 0;
  for (let s = 0; s < 4; s++) { const F = fakeWin({ ls }); for (let i = 0; i < 5; i++) if (F.win.JMErrorReport._handle(ev(s * 10 + i)) === '') total++; ls = F.ls; }
  eq(total, 10, '화면을 4번 다시 열어도 하루 10건');
}

// ── 서버: 새 서버는 「오류수집」 탭에 따로 · 옛 경로(앱의견)는 그대로
{
  const src = fs.readFileSync(path.join(ROOT, 'tools/gallery-server-test.js'), 'utf8').replace(/^#!.*\n/, '');
  const makeEnv = new Function('require', '__dirname', src.slice(0, src.indexOf('/* ───── 시험 틀')) + '\nreturn makeEnv;')(require, path.join(ROOT, 'tools'));
  const E = makeEnv();
  const b = C.body({ msg: 'Uncaught TypeError: a.b is not a function', file: '/meal-tray/weather/js/app.js', line: 5, ver: '20261222-39', school: 'baebong', w: 1920, h: 1080, ua: 'Mozilla/5.0 (X11)', page: O + '/meal-tray/weather/', now: Date.now(), dev: 'abcdefgh12345678' });
  const mail0 = E.mail.sent.length;
  let r = E.post(b); ok(r.ok === true && /^E\d{8}$/.test(r.id), '새 서버 접수: ' + JSON.stringify(r));
  const sh = E.sheets['오류수집']; ok(!!sh && sh.d.length === 2, '「오류수집」 탭에 한 줄');
  eq(sh.d[1].slice(1, 7), ['baebong', '20261222-39', '/meal-tray/weather/js/app.js:5', 'Uncaught TypeError: a.b is not a function', '1920x1080', 'pc'], '학교·판·위치·오류·화면·기기종류');
  ok(!JSON.stringify(sh.d).includes('abcdefgh12345678'), '기기 표시 원문은 안 남김(해시만)');
  ok(!E.sheets['앱의견'] || E.sheets['앱의견'].d.length <= 1, '앱의견 탭에는 안 씀'); eq(E.mail.sent.length, mail0, '메일 알림 없음');
  r = E.post(b); ok(r.ok && r.dup === true && sh.d.length === 2, '같은 기기 같은 오류는 한 번만');
  for (let i = 0; i < 15; i++) E.post(Object.assign({}, b, { err: Object.assign({}, b.err, { l: 100 + i }) }));
  eq(sh.d.length - 1, 10, '서버도 기기당 하루 10건');
  eq(E.post(Object.assign({}, b, { dev: 'zyxwvuts87654321', err: { m: 'x', f: 'https://evil.test/a.js', l: 1 } })).error, 'shape', '모양이 다른 기록은 거절');
  // 옛 서버 흉내: err 묶음 없이 app 만 다른 이름이면 기존 앱 의견으로(기존 경로가 이 본문을 받는지)
  const E2 = makeEnv(); const old = Object.assign({}, b, { app: '오류수집(옛)' }); delete old.err;
  r = E2.post(old); ok(r.ok && E2.sheets['앱의견'].d.length === 2, '같은 본문을 기존 앱 의견 경로도 받음(옛 서버에서도 동작)');
}

console.log(fail ? `실패 ${fail} / ${n}` : `모두 통과 ${n}개`);
process.exit(fail ? 1 : 0);
