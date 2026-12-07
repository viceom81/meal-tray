// 「PBS Step1 영상 보기」 자료·연결 시험: node weather/test/pbs/pbs-video.test.mjs
//  pbs/videos.json 구조(월·단계·id 11자·분류·교사용 구분·중복 없음) · 저장소에 영상/썸네일 파일 없음 · 정문에만 켜짐(배봉 없음, js·json 같음) · 코드 규칙(임베드 주소·noopener·자동재생 없음·교사용 숨김)
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const W = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const rd = f => readFileSync(join(W, f), 'utf8');

const j = JSON.parse(rd('pbs/videos.json')), man = JSON.parse(rd('pbs/manifest.json'));
ok(j.v === 1 && j.months && typeof j.months === 'object', 'videos.json v·months');
ok(j.cats && j.cats.tool && j.cats.manner && j.cats.teacher, 'cats 분류 이름(tool·manner·teacher)');
ok(!!j.months[man.month], `이번 달(${man.month}) 목록 있음`);
for (const [mk, m] of Object.entries(j.months)) {
  ok(/^\d{4}-(0[1-9]|1[0-2])$/.test(mk), 'month 키 모양 ' + mk);
  const st = m.step1; ok(st && Array.isArray(st.videos), mk + ' step1.videos');
  const ids = new Set();
  for (const v of st.videos) {
    const key = v.file || v.id;
    if (v.file) { ok(/^[a-z0-9][a-z0-9-]{0,40}\.mp4$/.test(v.file) && !v.id, '우리가 만든 영상 파일 이름(영문 소문자·숫자·-·.mp4) ' + v.file); ok(existsSync(join(W, 'pbs/video', v.file)), 'pbs/video/' + v.file + ' 있음'); }
    else ok(/^[\w-]{11}$/.test(v.id), 'id 11자 ' + v.id);
    ok(!ids.has(key), '중복 없음 ' + key); ids.add(key);
    ok(typeof v.title === 'string' && v.title.length > 0 && v.title.length <= 60, 'title ' + v.id);
    ok(j.cats[v.cat], 'cat 이 cats 에 있음 ' + v.id);
    ok(!('url' in v) && !('thumb' in v) && !('src' in v), '주소·썸네일 파일을 따로 두지 않음(id 만) ' + v.id);
  }
  const stu = st.videos.filter(v => !v.teacher), teach = st.videos.filter(v => v.teacher);
  ok(stu.length >= 6, mk + ' 학생용 6개 이상(' + stu.length + ')');
  ok(st.easy >= 1 && st.easy <= stu.length, 'easy(큰 카드 수) 범위');
  ok(teach.every(v => v.cat === 'teacher'), '교사용은 분류 teacher');
}
const s1 = j.months['2026-12'].step1;
ok(s1.videos.filter(v => !v.teacher).length === 9 && s1.videos.filter(v => v.teacher).length === 1, '2026-12: 학생용 9 + 교사용 1');
ok(s1.videos.slice(0, 4).map(v => v.id).join() === 'mKHSrbiPXJo,rA1c3D5IS04,OWa3U61UjrE,iQ3Ds3D_wpc' && s1.easy === 4, '쉬운 앞 4개 순서');
ok(s1.videos.find(v => v.id === 'G0lgy1oMkS0').teacher === true, 'G0lgy1oMkS0 은 교사용');

// 저장소에 영상·썸네일 복사 없음(저작권)
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const pbsFiles = walk(join(W, 'pbs'));
const mine = pbsFiles.filter(f => /\.(mp4|webm|mov|m4v)$/i.test(f)), refd = new Set(Object.values(j.months).flatMap(m => m.step1.videos.map(v => v.file).filter(Boolean)));
ok(mine.every(f => /\.mp4$/.test(f) && f.includes('/pbs/video/') && statSync(f).size <= 10 * 1048576 && refd.has(f.split('/').pop())), 'pbs/ 의 영상은 pbs/video/*.mp4(한 편 10MB 이하)만, 모두 videos.json 이 쓰는 우리 영상(' + mine.length + '개)');
ok(!pbsFiles.some(f => /(mqdefault|hqdefault|maxresdefault|ytimg)/i.test(f)), 'pbs/ 에 유튜브 썸네일 복사본 없음');

// 정문에만
const js = f => { const w = {}; vm.runInNewContext(rd(f), { window: w }); return w.JM_SCHOOLS; };
const J = js('schools/jeongmun.js').jeongmun, B = js('schools/baebong.js').baebong;
ok(J.pbsBoard && !('pbsBoard' in B), '정문 프로필에만 pbsBoard(영상 창은 이 안에서만 켜짐)');
ok(JSON.stringify(J.pbsBoard) === JSON.stringify(JSON.parse(rd('schools/jeongmun.json')).pbsBoard), '정문 js·json 같음');
ok(!('pbsBoard' in JSON.parse(rd('schools/baebong.json'))), '배봉 json 에 pbsBoard 없음');

// 코드 규칙
const code = rd('js/pbs-board.js'), css = rd('css/pbs-board.css');
ok(/youtube-nocookie\.com\/embed\//.test(code) && /\?rel=0&modestbranding=1&playsinline=1/.test(code), 'youtube-nocookie 임베드 + rel=0&modestbranding=1&playsinline=1');
ok(/data-pv\b/.test(code) && !/autoplay/.test(code.slice(0, code.indexOf('function playView'))), '자동재생은 playView(카드를 누른 뒤)에서만');
ok(/rel="noopener noreferrer"[^>]*>YouTube 에서 보기/.test(code) || /data-pv-yt[^>]*rel="noopener noreferrer"/.test(code), '「YouTube 에서 보기」 새 탭 noopener');
ok(/loading="lazy"/.test(code) && /i\.ytimg\.com\/vi\//.test(code) && /pv-fb/.test(code), '썸네일 i.ytimg.com 지연 로딩 + 글자 카드');
ok(/isTeacher\(\)/.test(code) && /JMAdminMode/.test(code) && /선생님 자료/.test(code), '교사용은 관리자 모드·「선생님 자료」 칸에서만');
ok(/JMBoard\.openModal/.test(code) && /UsageLog\.log/.test(code) && /JMBoard\.speak/.test(code) && /JMBoard\.duck/.test(code), 'JMBoard 창·소리 안내·UsageLog 규칙 재사용');
ok(/출처: YouTube/.test(code), '「출처: YouTube」 표시');
ok(!/googleapis|youtube\.com\/iframe_api/.test(code), '유튜브 스크립트(IFrame API)를 불러오지 않음');
ok(/\.pv-card \{[^}]*min-height: 1\d\dpx/.test(css), '카드 누르는 영역 크게');
// 첫 화면 용량: index.html 에 새 파일을 더하지 않음
const html = rd('index.html'); ok(!/pbs-video|videos\.json/.test(html), 'index.html 에 새 연결 없음(영상 목록은 창을 열 때만 받음)');
console.log(`pbs-video: ${pass}개 통과` + (fail ? `, ${fail}개 실패` : ''));
process.exit(fail ? 1 : 0);
