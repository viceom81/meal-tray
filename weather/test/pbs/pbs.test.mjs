// 「정문 PBS 게시판」 자료·연결 시험: node weather/test/pbs/pbs.test.mjs
//  manifest 한 곳 · 달 폴더 파일(쪽 webp 150KB 이하·썸네일 작게·PDF 원본) · 정문 프로필에만 pbsBoard(배봉 없음, js·json 같음) · index.html 연결 · 캐시 번호
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const W = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const rd = f => readFileSync(join(W, f), 'utf8');

const man = JSON.parse(rd('pbs/manifest.json'));
ok(man.v === 1, 'manifest v');
ok(/^\d{4}-(0[1-9]|1[0-2])$/.test(man.month), 'month 모양 ' + man.month);
ok(man.label === Number(man.month.slice(5)) + '월', 'label 이 month 와 맞음');
ok(typeof man.title === 'string' && man.title.length > 0, 'title');
ok(man.dir === man.month, 'dir = month');
ok(Number.isInteger(man.pages) && man.pages >= 1 && man.pages <= 12, 'pages 1~12');
ok(/^[\w.-]+\.pdf$/i.test(man.pdf), 'pdf 파일 이름');
ok(Array.isArray(man.alts) && (man.alts.length === 0 || man.alts.length === man.pages), 'alts 는 비었거나 쪽 수와 같음');
ok(Number.isInteger(man.rev) && man.rev > 0, 'rev(캐시 표)');
const dir = join(W, 'pbs', man.dir);
ok(existsSync(dir), '달 폴더 있음');
let total = 0;
for (let i = 1; i <= man.pages; i++) {
  const f = join(dir, `p${i}.webp`);
  ok(existsSync(f), `p${i}.webp 있음`); if (!existsSync(f)) continue;
  const b = readFileSync(f), kb = b.length / 1024; total += b.length;
  ok(b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP', `p${i} 는 webp`);
  ok(kb <= 150, `p${i}.webp ${kb.toFixed(0)}KB ≤ 150KB`);
  const w = b.slice(12, 16).toString() === 'VP8 ' ? b.readUInt16LE(26) & 0x3fff : b.slice(12, 16).toString() === 'VP8L' ? ((b.readUInt32LE(21) & 0x3fff) + 1) : 0;
  ok(w === 0 || (w >= 900 && w <= 1100), `p${i} 가로 900~1100px (${w})`);
}
for (let i = 1; i <= man.pages; i++) { const t = join(dir, `t${i}.webp`); ok(existsSync(t) && statSync(t).size <= 30 * 1024, `t${i}.webp(벽 모니터용 작은 쪽) 있음·30KB 이하`); total += existsSync(t) ? statSync(t).size : 0; }
ok(typeof man.rule === 'string' && man.rule.length > 0 && man.rule.length <= 40, 'manifest.rule(이달의 학교규칙 한 줄)');
const pdf = join(dir, man.pdf); ok(existsSync(pdf) && readFileSync(pdf).slice(0, 5).toString() === '%PDF-', 'PDF 원본 있음');
ok(!existsSync(join(dir, `p${man.pages + 1}.webp`)), '쪽 수보다 많은 쪽 이미지 없음');
console.log(`쪽 이미지+썸네일 ${(total / 1024).toFixed(0)}KB · PDF ${(statSync(pdf).size / 1048576).toFixed(2)}MB`);

// 프로필: 정문에만
const js = f => { const w = {}; vm.runInNewContext(rd(f), { window: w }); return w.JM_SCHOOLS; };
const J = js('schools/jeongmun.js').jeongmun, B = js('schools/baebong.js').baebong;
const Jj = JSON.parse(rd('schools/jeongmun.json')), Bj = JSON.parse(rd('schools/baebong.json'));
ok(J.pbsBoard && J.pbsBoard.manifest === 'pbs/manifest.json' && J.pbsBoard.name === '정문 PBS 게시판', '정문 프로필 pbsBoard');
ok(JSON.stringify(J.pbsBoard) === JSON.stringify(Jj.pbsBoard), '정문 js·json 의 pbsBoard 같음');
const r = J.pbsBoard.rect; ok(r && r.x >= 0 && r.y >= 0 && r.x + r.w <= 1920 && r.y + r.h <= 1080 && r.w >= 70 && r.h >= 100 && r.h <= 160 && r.w <= 80, 'rect 가 무대 안·누르기 크기');
ok(!('pbsBoard' in B) && !('pbsBoard' in Bj), '배봉 프로필(js·json)에 pbsBoard 없음');
ok(!(J.features && 'pbsBoard' in J.features), 'features 에는 넣지 않음(다른 학교 기본 켬 방지)');
ok(existsSync(join(W, 'schools/neutral')) && !rd('schools/index.json').includes('pbs'), '학교 목록에 pbs 없음');

// 연결
const html = rd('index.html'), v = /window\.APP_V = '(\d{8}-\d+)'/.exec(html)[1];
ok(html.includes(`css/pbs-board.css?v=${v}`) && html.includes(`js/pbs-board.js?v=${v}`), 'index.html 에 css·js 연결(캐시 번호 ' + v + ')');
ok(html.indexOf('js/pbs-board.js') > html.indexOf('js/app.js') && html.indexOf('js/pbs-board.js') > html.indexOf('js/usage-log.js'), 'pbs-board.js 는 app.js·usage-log.js 뒤');
const code = rd('js/pbs-board.js');
ok(!/<embed|<object/.test(code) && (code.match(/<iframe/g) || []).length === 1 && /<iframe src="' \+ src/.test(code) && /youtube-nocookie\.com\/embed\//.test(code), 'PDF 를 iframe/embed 로 끼우지 않음(iframe 은 Step1 영상 한 곳, 유튜브 nocookie 임베드 전용)');
ok(/JMBoard\.openModal/.test(code) && /UsageLog\.log/.test(code), '기존 창 규칙(JMBoard)·사용 기록(UsageLog) 재사용');
ok(/CFG\) \|\| typeof CFG !== 'object'\) return/.test(code) || /!CFG \|\| typeof CFG/.test(code), '프로필에 pbsBoard 없으면 아무것도 안 함');
ok(!/pbs\/[^'"]*p\d/.test(rd('index.html')), '쪽 이미지를 index.html 에서 미리 부르지 않음');
console.log(`pbs: ${pass}개 통과` + (fail ? `, ${fail}개 실패` : ''));
process.exit(fail ? 1 : 0);
