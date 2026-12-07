// Stats.gs / StatsEntry.gs 를 Apps Script 없이 시험해요: node weather/test/stats-server/run.js
// (가짜 SpreadsheetApp·CacheService 로 검증·덮어쓰기·한도·관리자 인증을 확인하고, 결과를 로그로 남겨요)
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', '..', 'notices-backend');
const log = []; const L = (s) => { log.push(s); console.log(s); };
let fail = 0; const ok = (c, m) => { if (!c) fail++; L((c ? 'PASS ' : 'FAIL ') + m); };

function sandbox(props) {
  const store = new Map(), cacheStore = new Map(); let rows = [];
  const tz = (d, _z, f) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value])); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); };
  const sheet = {
    getLastRow: () => rows.length + 1,
    getRange: (r, c, nr, nc) => ({
      getValues: () => { const out = []; for (let i = 0; i < nr; i++) { const row = rows[r - 2 + i] || []; out.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] ?? '')); } return out; },
      setValues: (v) => { v.forEach((row, i) => { if (r === 1) return; const t = rows[r - 2 + i] || (rows[r - 2 + i] = []); row.forEach((x, j) => { t[c - 1 + j] = x; }); }); return { setFontWeight() {} }; },
      setNumberFormat() {}, setFontWeight() {},
    }),
    appendRow: (v) => { rows.push(v.slice()); }, setFrozenRows() {},
  };
  const ctx = {
    console, Date, Math, JSON, Object, String, Number, Array, isFinite, parseInt, Error, RegExp,
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet, insertSheet: () => sheet }), flush() {} },
    CacheService: { getScriptCache: () => ({ get: (k) => cacheStore.get(k) ?? null, put: (k, v) => { cacheStore.set(k, v); }, remove: (k) => cacheStore.delete(k) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null }) },
    Utilities: { formatDate: tz },
    ContentService: { createTextOutput: (t) => ({ t, setMimeType() { return this; } }), MimeType: { JSON: 1, JAVASCRIPT: 2 } },
  };
  vm.createContext(ctx);
  for (const f of ['Stats.gs', 'StatsEntry.gs']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  ctx.__rows = () => rows; ctx.__cache = cacheStore;
  return ctx;
}
const call = (ctx, body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).t);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date()).replace(/-/g, '');
const H = (n) => Array.from({ length: 24 }, (_, i) => (i >= 9 && i < 9 + n ? 20 : 0));
const day = (o) => Object.assign({ d: today, min: 60, h: H(3), f: { detail: 3, outfit: 1 }, act: 1, step: 2, dl: 0, v: 1 }, o);

const ctx = sandbox({ ADMIN_PIN: '4321' });
// 1) 공개 쓰기 검증
let r = call(ctx, { action: 'classStatPush', dev: 'abcd1234', cls: '초6-1', days: [day()] });
ok(r.ok && r.saved === 1 && r.okDays[0] === today, '정상 묶음 저장');
r = call(ctx, { action: 'classStatPush', dev: 'abcd1234', cls: '초6-1', days: [day({ min: 90, f: { detail: 5 } })] });
ok(r.ok && ctx.__rows().length === 1 && ctx.__rows()[0][3] === 90, '같은 기기·날·반은 덮어씀(줄 수 1, 두 번 더해지지 않음)');
r = call(ctx, { action: 'classStatPush', dev: 'zzzz9999', cls: '초6-1', days: [day({ min: 30 })] });
ok(ctx.__rows().length === 2, '다른 기기는 새 줄');
r = call(ctx, { action: 'classStatPush', dev: 'bad', cls: '초6-1', days: [day()] });
ok(!r.ok && r.error === 'dev', '기기 번호 모양 불량 거절');
r = call(ctx, { action: 'classStatPush', dev: 'abcd1234', cls: '홍길동', days: [day()] });
ok(r.ok && r.saved === 0 && r.skipped === 1, '반 이름 모양이 아닌 글자(이름 등)는 버림');
r = call(ctx, { action: 'classStatPush', dev: 'abcd1234', cls: '초6-1', days: [day({ d: '20200101' }), day({ d: 'abc' })] });
ok(r.saved === 0 && r.skipped === 2, '범위 밖·모양 틀린 날짜 버림');
r = call(ctx, { action: 'classStatPush', dev: 'abcd1234', cls: '초6-2', days: [day({ f: { detail: 2, '김철수 질문': 9, hack: 4 }, extra: '학생 이름', note: 'hi' })] });
const row = ctx.__rows().find(x => x[1] === '초6-2');
ok(row && !/김철수|학생|hi/.test(row.join('|')), '정해진 이름 밖 기능·여분 글자는 시트에 안 남음: ' + (row && row[5]));
ok(JSON.parse(row[5]).other === 13 && JSON.parse(row[5]).detail === 2, '목록 밖 기능은 other 로 합침(숫자만)');
r = call(ctx, { action: 'classStatPush', dev: 'abcd1234', cls: '초6-3', days: [day({ min: 99999, h: Array(24).fill(9999), act: -5 })] });
const r3 = ctx.__rows().find(x => x[1] === '초6-3');
ok(r3 && r3[3] === 1440 && r3[4].split(',').every(x => +x <= 60) && r3[6] === 0, '숫자 상한(1440분·시간당 60분·음수 0)');
// 2) 읽기 권한
r = call(ctx, { action: 'classStatGet' });
ok(!r.ok && r.error === 'pin' && !r.rows, '비밀번호 없이 읽기 차단 → ' + r.error);
r = call(ctx, { action: 'classStatGet', pin: '0000' });
ok(!r.ok && r.error === 'pin' && !r.rows, '틀린 비밀번호 차단');
r = call(ctx, { action: 'classStatGet', token: 'forged' });
ok(!r.ok && !r.rows, '가짜 토큰 차단(토큰 함수가 없으면 PIN만)');
r = call(ctx, { action: 'classStatGet', pin: '4321' });
ok(r.ok && r.rows.length === 3, '맞는 비밀번호는 읽기 가능(반×날 3줄, 두 기기 합쳐짐)');
const c1 = r.rows.find(x => x.c === '초6-1');
ok(c1 && c1.m === 120 && c1.n === 2 && c1.f.detail === 5 + 3, '기기 두 대 합산: 분 120, detail 8 → ' + JSON.stringify({ m: c1.m, n: c1.n, f: c1.f }));
ok(!JSON.stringify(r).includes('abcd1234') && !JSON.stringify(r).includes('zzzz9999'), '읽기 응답에 기기 번호가 없음');
// 2-1) 접속 방식(앱판 끝 -app/-web/-both): 앱·브라우저 기기 수, 같은 기기가 앱·브라우저 둘 다 → 한 줄(덮어씀)
const cv = sandbox({ ADMIN_PIN: '1' });
call(cv, { action: 'classStatPush', dev: 'brws0001', cls: '초3-1', app: '20261207-172-web', days: [day({ min: 40 })] });
call(cv, { action: 'classStatPush', dev: 'appd0001', cls: '초3-1', app: '20261207-172-app', days: [day({ min: 20 })] });
call(cv, { action: 'classStatPush', dev: 'both0001', cls: '초3-1', app: '20261207-172-web', days: [day({ min: 10 })] });
call(cv, { action: 'classStatPush', dev: 'both0001', cls: '초3-1', app: '20261207-172-both', days: [day({ min: 15 })] });
call(cv, { action: 'classStatPush', dev: 'oldv0001', cls: '초3-1', app: '20261205-150', days: [day({ min: 5 })] });
ok(cv.__rows().length === 4 && cv.__rows().find(x => x[2] === 'both0001')[11] === '20261207-172-both', '같은 기기가 브라우저→앱으로 열어도 한 줄(앱판 칸 = -both)');
r = call(cv, { action: 'classStatGet', pin: '1' });
const v31 = r.rows.find(x => x.c === '초3-1');
ok(v31 && v31.n === 4 && v31.va === 2 && v31.vw === 2 && v31.m === 80, '접속 방식 집계: 기기 4대(옛 판 1대는 방식 없음) · 앱 2 · 브라우저 2 → ' + JSON.stringify({ n: v31 && v31.n, va: v31 && v31.va, vw: v31 && v31.vw, m: v31 && v31.m }));
// 3) 잠금
const c2 = sandbox({ ADMIN_PIN: '4321' });
let locked = '';
for (let i = 0; i < 10; i++) { const x = call(c2, { action: 'classStatGet', pin: '10' + i + '0' }); if (x.error === 'locked') { locked = i; break; } }
ok(locked === 8, '8번 틀리면 잠금(시도 ' + locked + '번째부터 locked)');
r = call(c2, { action: 'classStatGet', pin: '4321' });
ok(!r.ok && r.error === 'locked', '잠긴 동안은 맞는 비밀번호도 거절');
// 4) PIN 미설정
r = call(sandbox({}), { action: 'classStatGet', pin: '1234' });
ok(!r.ok && r.error === 'nopin', 'ADMIN_PIN 이 없으면 아무도 못 읽음');
// 5) 한도
const c3 = sandbox({ ADMIN_PIN: '1' }); let lim = 0;
for (let i = 0; i < 30; i++) { const x = call(c3, { action: 'classStatPush', dev: 'limitdev1', cls: '초6-1', days: [day()] }); if (x.limited) { lim = i; break; } }
ok(lim === 24, '한 기기 1시간 24번 넘으면 limited (' + lim + '번째)');
const c4 = sandbox({ ADMIN_PIN: '1' }); let g = 0;
for (let i = 0; i < 130; i++) { const x = call(c4, { action: 'classStatPush', dev: 'dev' + String(10000000 + i), cls: '초6-1', days: [day()] }); if (x.limited) { g = i; break; } }
ok(g === 120, '전체 1분 120번 넘으면 limited (' + g + '번째)');
// 6) 본문 크기·GET
const big = JSON.parse(ctx.doPost({ postData: { contents: 'x'.repeat(20001) } }).t);
ok(!big.ok && big.error === 'size', '본문 20KB 초과 거절');
const g1 = JSON.parse(ctx.doGet({ parameter: { action: 'statPing' } }).t);
ok(g1.ok && g1.kind === 'classStats' && !g1.rows, 'statPing 은 숫자 없이 응답');
const g2 = JSON.parse(ctx.doGet({ parameter: { action: 'classStatGet', pin: '4321' } }).t);
ok(!g2.ok && !g2.rows, 'GET 으로는 통계를 못 읽음(비밀번호가 주소에 남지 않게)');
L(fail ? '실패 ' + fail + '건' : '모두 통과');
if (process.argv[2]) fs.writeFileSync(process.argv[2], log.join('\n') + '\n');
process.exit(fail ? 1 : 0);
