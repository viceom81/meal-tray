// 학년도 값 한 곳(학교 프로필 schoolYear) 시험: node weather/test/school/school-year.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
const HERE = path.dirname(new URL(import.meta.url).pathname), W = path.resolve(HERE, '..', '..'), ROOT = path.resolve(W, '..');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('  X 실패: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (기대 ' + JSON.stringify(b) + ' / 실제 ' + JSON.stringify(a) + ')');
const rj = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// 프로필: 정문에 학기·급식 끝 날짜가 있고 .js 사본과 같음
const jm = rj('weather/schools/jeongmun.json'), sy = jm.schoolYear;
ok(sy && /^\d{8}$/.test(sy.term.from) && /^\d{8}$/.test(sy.term.to) && sy.term.from < sy.term.to && /^\d{8}$/.test(sy.mealUntil), '정문 프로필 schoolYear 모양');
const g = { window: {} }; vm.runInNewContext(read('weather/schools/jeongmun.js'), g);
eq(g.window.JM_SCHOOLS.jeongmun.schoolYear, sy, 'jeongmun.js 와 jeongmun.json 의 schoolYear 가 같음');
eq(sy.mealUntil, '20270108', '급식 사진 끝 날짜는 주인이 정한 값 그대로(종업식)');

// 코드에 학기 날짜를 다시 박지 않았는지
ok(!/['"]2026\d{4}['"]|['"]2027\d{4}['"]/.test(read('weather/js/class-stats-view.js')), 'class-stats-view.js 에 날짜 글자값 없음');
{ const m = /UNTIL:\s*"?(\d{8})/.exec(read('.github/workflows/photos.yml')); ok(!m || m[1] === sy.mealUntil, 'photos.yml 에 끝 날짜가 없거나(프로필에서 읽음) 있으면 프로필 값과 같음'); }
ok(/schoolYear\.mealUntil/.test(read('index.html')) && /mealUntil/.test(read('tools/gen_photos.py')), '급식 학습지·사진 생성기가 프로필 값을 읽음');

// 학기 범위 고르기(class-stats-view.js termOf)
const win = { JMSchool: { get: (p, fb) => (p === 'schoolYear.term' ? sy.term : fb) }, document: { addEventListener() {}, readyState: 'loading' }, addEventListener() {} };
let T = null;
try { vm.runInNewContext(read('weather/js/class-stats-view.js'), { window: win, document: win.document, console, setTimeout, clearTimeout, Date, JSON, Math }); T = win.JMClassStats; } catch (e) { console.log('  (불러오기 오류: ' + e.message + ')'); }
ok(T && typeof T._termOf === 'function', 'termOf 를 꺼낼 수 있음');
if (T) {
  const f = T._termOf, t = sy.term;
  eq(f('20261222', t), { from: t.from, to: t.to, src: 'profile' }, '학기 중: 프로필 값');
  eq(f('20270120', t), { from: t.from, to: t.to, src: 'profile' }, '방학 직후(45일 안): 아직 프로필 값');
  eq(f('20270405', t), { from: '20270301', to: '20270815', src: 'guess' }, '새 학기인데 프로필을 안 고쳤을 때: 날짜로 어림(1학기)');
  eq(f('20270910', t), { from: '20270816', to: '20280229', src: 'guess' }, '다음 해 2학기 어림(윤년 2월 29일)');
  eq(f('20270110', null), { from: '20260816', to: '20270228', src: 'guess' }, '프로필에 값이 없는 학교(1~2월은 전년도 2학기)');
  eq(f('20261222', { from: '2026-08-20', to: 'x' }).src, 'guess', '모양이 틀린 값은 안 씀');
  eq([T._term.from <= T._term.to, /^(profile|guess)$/.test(T._term.src)], [true, true], '지금 쓰는 학기 값');
}

// 사진 생성기: 환경 변수가 없으면 프로필 값, 있으면 그 값
const py = (env) => execFileSync('python3', ['-I', '-c', 'import sys,types\nsys.path.insert(0, sys.argv[1])\nfor m in ("classify","meal_photo_lib"):\n    sys.modules[m]=types.ModuleType(m)\nsys.modules["classify"].classify=lambda *a,**k:None\nimport gen_photos\nprint(gen_photos.UNTIL)', path.join(ROOT, 'tools')], { encoding: 'utf8', env: Object.assign({ PATH: process.env.PATH, PYTHONDONTWRITEBYTECODE: '1' }, env) }).trim();
let pyOk = true; try { execFileSync('python3', ['--version']); } catch (e) { pyOk = false; }
if (pyOk) { eq(py({}), sy.mealUntil, 'gen_photos.py: 프로필에서 끝 날짜'); eq(py({ UNTIL: '20261231' }), '20261231', 'gen_photos.py: 환경 변수가 먼저'); }

console.log(fail ? `실패 ${fail} / ${n}` : `모두 통과 ${n}개`);
process.exit(fail ? 1 : 0);
