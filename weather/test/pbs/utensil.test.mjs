// 「숟가락/젓가락 나누기」(Step3 시안) 자료·로직 시험: node weather/test/pbs/utensil.test.mjs
//  utensil.json 형식 · 도구 정하기 · 단계별 개수/칸 · 정답 로직 · 힌트 규칙 · 그림 파일 있음 · 정문 상황판·배봉에 연결 없음(시안)
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const W = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), R = join(W, '..');
const req = createRequire(import.meta.url);
const C = req(join(W, 'pbs/utensil/utensil-core.js'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const T = JSON.parse(readFileSync(join(W, 'pbs/utensil/utensil.json'), 'utf8'));
const photos = new Set(JSON.parse(readFileSync(join(R, 'photos_food.json'), 'utf8')));

ok(C.validate(T).length === 0, 'utensil.json 형식 이상 없음: ' + C.validate(T).join());
const bad = JSON.parse(JSON.stringify(T)); bad.rules[0].tool = 'fork'; delete bad.labels.both; bad.levels.easy.hint = 'x';
ok(C.validate(bad).length >= 3, '고장 난 표는 문제를 알려 줌');
ok(C.validate(null).length > 0, 'null 표');

// 연습 음식: 그림 있음 + 표에서도 그 칸
for (const k of C.TOOLS) for (const n of T.samples[k]) { ok(photos.has(n) && existsSync(join(R, 'photos_food', n + '.png')), `연습 음식 그림 있음 ${n}`); ok(C.toolOf(n, T) === k, `연습 음식 ${n} 은 ${k}`); }

// 도구 정하기(실제 급식 이름 전부 훑어 보고 눈에 띄는 것 확인)
const exp = { 흑미밥: 'spoon', 현미밥: 'spoon', 돌솥날치알밥: 'spoon', 나물비빔밥: 'spoon', 계란국: 'spoon', 콩비지찌개: 'spoon', 미나리곰탕: 'spoon', 육개장: 'spoon', 사골감자수제비만둣국: 'spoon', 일본식하이라이스: 'spoon', 요플레: 'spoon',
  배추김치: 'chopsticks', 깍두기: 'chopsticks', 임연수카레구이: 'chopsticks', 삼색나물무침: 'chopsticks', 야채계란말이: 'chopsticks', 수제등심돈까스: 'chopsticks', 녹두전: 'chopsticks', 돈육야채볶음: 'chopsticks', 탕평채: 'chopsticks', 목살묵은지김치찜: 'chopsticks', 메론: 'chopsticks',
  잔치국수: 'both', 투움바파스타: 'both', 순살닭볶음탕: 'both', 안동찜닭: 'both' };
for (const [n, t] of Object.entries(exp)) ok(C.toolOf(n, T) === t, `${n} → ${t} (실제 ${C.toolOf(n, T)})`);
const cnt = { spoon: 0, chopsticks: 0, both: 0 }; for (const n of photos) cnt[C.toolOf(n, T)]++;
ok(cnt.spoon > 10 && cnt.chopsticks > 30 && cnt.both >= 3, '전체 그림 이름 분포 ' + JSON.stringify(cnt));

// 하루 메뉴 → 이름
const day = { rice: '흑미밥', soup: '콩비지찌개', small: ['임연수카레구이', '삼색나물무침', '배추김치', '메론'] };
const names = C.namesOfDay(day, T);
ok(names.length === 6, '하루 메뉴 6개');
ok(C.namesOfDay({ rice: '흰밥', soup: null, small: ['우유', '흰밥', '배추김치'] }, T).join() === '흰밥,배추김치', '우유 제외·중복 제거');
ok(C.namesOfDay(null, T).length === 0, '메뉴 없음 → 빈 목록');

// 단계별 개수·칸·정답 있음 (씨앗 여러 개로)
for (let seed = 1; seed <= 60; seed++) {
  const e = C.buildRound('easy', names, T, C.rng(seed)), n = C.buildRound('normal', names, T, C.rng(seed)), h = C.buildRound('hard', names, T, C.rng(seed));
  ok(e.items.length === 3 && e.bins.join() === 'spoon,chopsticks', '쉬움: 3개·두 칸 seed' + seed);
  ok(new Set(e.items.map(x => x.tool)).size === 2 && e.items.every(x => e.bins.includes(x.tool)), '쉬움: 숟가락·젓가락 둘 다 나옴, 둘 다 칸 음식 없음 seed' + seed);
  ok(n.items.length === 6 && n.bins.length === 3, '보통: 6개·세 칸 seed' + seed);
  ok(h.items.length === 6 && h.items.every(x => !x.sample), '어려움: 오늘 메뉴 전체(6개, 연습 음식 없음) seed' + seed);
  for (const r of [e, n, h]) ok(new Set(r.items.map(x => x.name)).size === r.items.length, '중복 없음 ' + r.level + seed);
}
// 메뉴가 없을 때 연습 음식으로 채움(요일 없음/불러오기 실패)
for (const lv of ['easy', 'normal', 'hard']) {
  const r = C.buildRound(lv, [], T, C.rng(5));
  ok(r.items.length === (lv === 'easy' ? 3 : 6) && r.usedSamples && r.items.every(x => x.sample && r.bins.includes(x.tool)), `메뉴 없음 ${lv}: 연습 음식 ${r.items.length}개`);
}
// 쉬움에서 숟가락 음식이 메뉴에 없으면 연습 음식으로 채움
const noSpoon = C.buildRound('easy', ['배추김치', '메론', '삼색나물무침'], T, C.rng(2));
ok(noSpoon.items.length === 3 && noSpoon.items.some(x => x.tool === 'spoon' && x.sample), '쉬움: 숟가락 음식 모자라면 연습 음식 보충');
// 어려움은 최대 8개
const big = Array.from({ length: 12 }, (_, i) => '반찬' + i + '볶음');
ok(C.buildRound('hard', big, T, C.rng(1)).items.length === 8, '어려움 최대 8개');
// 어려움: 메뉴가 4개 미만이면 6개까지 연습 음식 보충
ok(C.buildRound('hard', ['흑미밥', '배추김치'], T, C.rng(1)).items.length === 6, '어려움: 메뉴 2개면 6개로 보충');
// 같은 씨앗 → 같은 문제
ok(JSON.stringify(C.buildRound('normal', names, T, C.rng(9))) === JSON.stringify(C.buildRound('normal', names, T, C.rng(9))), '같은 씨앗 같은 문제');

// 정답 로직·힌트
{
  const r = C.buildRound('easy', names, T, C.rng(4)), g = C.createGame(r, T), it = r.items[0], wrong = r.bins.find(b => b !== it.tool);
  ok(g.hintFor(it.name) === it.tool, '쉬움: 처음부터 정답 칸 힌트');
  const a = g.attempt(it.name, wrong); ok(!a.ok && a.wrong === 1 && g.doneCount === 0 && !g.placed[it.name], '틀리면 안 놓임');
  ok(g.attempt(it.name, 'both').ignored, '이 단계에 없는 칸은 무시');
  const b = g.attempt(it.name, it.tool); ok(b.ok && g.placed[it.name] === it.tool && g.doneCount === 1, '맞으면 놓임');
  ok(g.attempt(it.name, it.tool).ignored, '이미 놓은 것은 무시');
  let last; for (const x of r.items.slice(1)) last = g.attempt(x.name, x.tool);
  ok(last.done && g.doneCount === 3, '다 놓으면 done');
}
{
  const r = C.buildRound('normal', names, T, C.rng(4)), g = C.createGame(r, T), it = r.items[0], wrong = r.bins.find(b => b !== it.tool);
  ok(g.hintFor(it.name) === null, '보통: 처음엔 힌트 없음');
  g.attempt(it.name, wrong); ok(g.hintFor(it.name) === null, '보통: 한 번 틀려도 힌트 없음');
  const a = g.attempt(it.name, wrong); ok(a.hint === it.tool && g.hints === 1, '보통: 두 번 틀리면 정답 칸 반짝');
  const r2 = C.buildRound('hard', names, T, C.rng(4)), g2 = C.createGame(r2, T), i2 = r2.items[0], w2 = r2.bins.find(b => b !== i2.tool);
  g2.attempt(i2.name, w2); g2.attempt(i2.name, w2); ok(g2.hintFor(i2.name) === null, '어려움: 두 번 틀려도 힌트 없음');
  g2.attempt(i2.name, w2); ok(g2.hintFor(i2.name) === i2.tool, '어려움: 세 번 틀리면 힌트');
}

// 시안: 정문 상황판·배봉·sw 에 연결 없음
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const mine = new Set(walk(join(W, 'pbs/utensil')).map(f => f.replace(/\\/g, '/')));
let linked = [];
for (const f of ['index.html', 'css/pbs-board.css', 'schools/jeongmun.js', 'schools/jeongmun.json', 'schools/baebong.js', 'schools/baebong.json', 'sw.js', 'pbs/manifest.json', 'pbs/videos.json'])
  if (existsSync(join(W, f)) && /utensil/i.test(readFileSync(join(W, f), 'utf8'))) linked.push(f);
ok(linked.length === 0, '첫 화면(index.html)·학교 프로필·sw 에 utensil 직접 연결 없음(연결은 pbs/steps.json 한 곳, 큰 창 Step3 단추): ' + linked.join());
const IMGS = ['spoon', 'chopsticks', 'both', 'fork'];
ok([...mine].every(f => !/\.(mp4|mp3|wav|png|jpe?g)$/i.test(f) && (!/\.webp$/i.test(f) || IMGS.some(n => f.endsWith('/img/' + n + '.webp')))), '시안 폴더에 소리·png 없음, webp 는 img/{spoon,chopsticks,both,fork} 만');
for (const n of IMGS) {  // 실제 사진(제미나이 → 흰 배경 제거): 있음 · 60KB 이하 · webp 머리글 · 투명 배경(알파) 포함
  const f = join(W, 'pbs/utensil/img', n + '.webp'); ok(existsSync(f), `사진 있음 ${n}.webp`); if (!existsSync(f)) continue;
  const b = readFileSync(f); ok(statSync(f).size <= 60000 && statSync(f).size > 1000, `${n}.webp 60KB 이하 (${statSync(f).size})`);
  ok(b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP', `${n}.webp 형식`);
  ok(b.slice(12, 16).toString() === 'VP8X' && (b[20] & 0x10) !== 0, `${n}.webp 투명 배경(알파) 있음`);
}
const js = readFileSync(join(W, 'pbs/utensil/utensil.js'), 'utf8'), html = readFileSync(join(W, 'pbs/utensil/index.html'), 'utf8');
ok(!/localStorage[^;]*\b(name|이름|class|학급)/i.test(js), '이름·학급 저장 없음');
ok(!/(sendBeacon|XMLHttpRequest|apps\.script|googleapis)/i.test(js) && (js.match(/fetch\(/g) || []).length === 3, "서버 전송 없음(fetch 는 도구표·급식 사진 목록·나이스 급식, 3곳)");
ok(!/youtube|gstatic|googletagmanager|<script[^>]+src="https?:/i.test(html + js), '바깥 스크립트·유튜브 없음');
console.log(`utensil: ${pass} ok, ${fail} fail`); process.exit(fail ? 1 : 0);
