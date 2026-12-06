// 에이랩 관리자 수정 화면의 순수 로직 점검: node weather/test/gallery/manage.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const C = require('../../js/gallery-core.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const P = 'https://viceom81.github.io/';

// GitHub 편집 주소(바깥 프로그램 코드는 그 저장소에서 고쳐요)
const g = C.githubEditUrl(P + 'map-self-coding-programs/grade4-A1-choose-favorite.html?x=1#y');
ok(g.repo === 'map-self-coding-programs' && g.editUrl === 'https://github.com/viceom81/map-self-coding-programs/edit/main/grade4-A1-choose-favorite.html' && g.repoUrl === 'https://github.com/viceom81/map-self-coding-programs', 'edit url for file');
ok(C.githubEditUrl(P + 'math-playground/').editUrl.endsWith('/math-playground/edit/main/index.html'), 'dir -> index.html');
ok(C.githubEditUrl(P + 'meal-tray/weather/').path === 'weather/index.html', 'subfolder');
ok(C.githubEditUrl(P).repo === 'viceom81.github.io', 'user site');
for (const bad of ['https://evil.com/x', P + '../x/', P + 'a/%00', P + 'a b/', null, 'http://viceom81.github.io/x/']) ok(C.githubEditUrl(bad) === null, 'no edit url: ' + bad);
ok(!C.githubEditUrl(P + 'x/').editUrl.includes('//edit'), 'clean');

// 주소 입력 점검(서버 galmUrlOk_ 와 같은 눈높이)
ok(C.linkUrlProblem(P + 'a/') === '' && C.linkUrlProblem('') !== '' && C.linkUrlProblem('https://evil.com/') !== '' && C.linkUrlProblem(P + 'a"b') !== '' && C.linkUrlProblem(P + 'a b') !== '' && C.linkUrlProblem(P + 'x'.repeat(300)) !== '' && C.linkUrlProblem(P + '@evil.com') === C.linkUrlProblem(P + '@evil.com'), 'url problems');
ok(C.linkUrlProblem('https://viceom81.github.io:8080/x') !== '' && C.linkUrlProblem('https://viceom81.github.io@evil.com/x') !== '', 'port/userinfo');

// 숨긴 카드: 일반 화면에는 안 보이고 관리자 목록에는 남아요
const L = { id: 'l-abc', title: '카드', url: P + 'a/', status: 'hidden' };
ok(C.cleanLink(L) === null, 'hidden link not shown to teachers');
ok(C.cleanLink(L, { keepHidden: true }).hidden === true && C.cleanLink({ ...L, status: 'published' }).hidden === false, 'keepHidden for admin');
ok(C.mergeLinks([[L, { ...L, id: 'l-def', status: 'published' }]], []).length === 1 && C.mergeLinks([[L]], [], { keepHidden: true }).length === 1, 'merge hidden');

// 글 점검·태그·코드
ok(C.metaProblems({ title: '' }, {}).length === 1 && C.metaProblems({ title: 'a'.repeat(31) }, { maxTitle: 30 }).length === 1 && C.metaProblems({ title: 'a', desc: 'a'.repeat(121) }, { maxDesc: 120 }).length === 1 && C.metaProblems({ title: 'ok', desc: 'x', how: 'y' }, {}).length === 0, 'metaProblems');
ok(C.tagList(' 수, 놀이,수,<b>x</b>,' + 'a'.repeat(13) + ',1,2,3,4,5,6,7').length === 8 && C.tagList('수, 놀이').join() === '수,놀이', 'tagList');
const t = '한글 <b>😀</b> ' + 'x'.repeat(10);
ok(C.base64ToText(C.textToBase64(t)) === t, 'utf8 base64 round trip');
const rules = JSON.parse(readFileSync(new URL('../../gallery/rules.json', import.meta.url), 'utf8'));
const GOOD = '<!DOCTYPE html><html><body><button>x</button><script>var n=0;</script></body></html>';
let r = C.codeReview(GOOD, rules, '');
ok(r.canSave && r.out.blocks === 0 && r.bytes === GOOD.length, 'good code can save');
r = C.codeReview(GOOD.replace('var n=0;', 'eval("1")'), rules, '');
ok(!r.canSave && r.out.results.some(x => x.id === 'C-eval' && x.severity === 'block'), 'eval blocks save');
r = C.codeReview(GOOD + '<!--' + 'x'.repeat(rules.limits.maxBytes) + '-->', rules, '');
ok(!r.canSave && r.tooBig, 'too big blocks save');
ok(!C.codeReview('', rules, '').canSave, 'empty cannot save');
const hi = C.histInfo('20261205-134501-v7.html.txt');
ok(hi.ver === 7 && hi.at === '12월 5일 13:45' && C.histInfo('../x') === null, 'histInfo');

// 서버 파일에서 새 동작 이름이 클라이언트와 맞는지(오타 방지)
const gs = readFileSync(new URL('../../notices-backend/Code.gs', import.meta.url), 'utf8');
const man = readFileSync(new URL('../../js/gallery-manage.js', import.meta.url), 'utf8');
for (const a of [...new Set([...man.matchAll(/'(galleryManage\w+)'/g)].map(m => m[1]))]) ok(gs.includes("a === '" + a + "'"), 'server handles ' + a);
// 토큰·PIN 이 클라이언트에 없어요
for (const f of ['../../js/gallery-manage.js', '../../js/gallery-core.js', '../../js/gallery-admin.js']) { const s = readFileSync(new URL(f, import.meta.url), 'utf8'); ok(!/github_pat_|ghp_[A-Za-z0-9]{10}|GH_TOKEN\s*[:=]\s*['"]/.test(s), 'no token in ' + f); }
console.log('gallery manage ok', n);

// ───── 사용법 영상 입력칸(관리자 수정 · 올리기) ─────
{
  const mj = readFileSync(new URL('../../js/gallery-manage.js', import.meta.url), 'utf8');
  const V = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing';
  ok(C.metaProblems({ title: 'a', videoUrl: V }, {}).length === 0 && C.metaProblems({ title: 'a', videoUrl: '' }, {}).length === 0 && C.metaProblems({ title: 'a' }, {}).length === 0, 'metaProblems: video ok/empty');
  ok(C.metaProblems({ title: 'a', videoUrl: 'javascript:alert(1)' }, {}).length === 1 && C.metaProblems({ title: 'a', videoUrl: 'https://evil.com/x' }, {}).length === 1 && C.metaProblems({ title: 'a', videoUrl: V, videoThumb: 'https://evil.com/x.jpg' }, {}).length === 1 && C.metaProblems({ title: 'a', videoUrl: V, videoTitle: 'x'.repeat(41) }, {}).length === 1, 'metaProblems: video blocked');
  // 입력칸·단추·안내·검사·저장 본문이 화면 코드에 있어요
  ok(/id="gmVideo"/.test(mj) && /data-gm="vpaste">📋 드라이브 링크 붙여넣기/.test(mj) && /data-gm="vpreview">↗ 미리 열기/.test(mj) && /링크가 있는 모든 사용자/.test(mj), 'manage form: input, paste, preview, share hint');
  ok(/videoUrl: F\.videoUrl\.trim\(\)/.test(mj) && (mj.match(/videoUrl: F\.videoUrl\.trim\(\)/g) || []).length === 2, 'both EditMeta and EditLink bodies carry video');
  ok(/C\.videoUrlProblem\(F\.videoUrl\)/.test(mj) && /서버 업데이트가 필요해요/.test(mj) && /!r\.video/.test(mj), 'format check + old-server notice reuse');
  ok(/global\.open\(C\.cleanVideoUrl\(vu2\), '_blank'\)/.test(mj) && /vw\.opener = null/.test(mj), 'preview opens cleaned url in new window');
  const gj = readFileSync(new URL('../../js/gallery.js', import.meta.url), 'utf8');
  ok(/id="fVideo"/.test(gj) && /사용법 영상 링크\(있으면\)/.test(gj) && /videoUrl: C\.cleanVideoUrl\(m\.videoUrl\)/.test(gj), 'upload form field + submit body');
  const ga = readFileSync(new URL('../../js/gallery-admin.js', import.meta.url), 'utf8');
  ok(/r\.video && r\.video\.url/.test(ga), 'approval screen shows the submitted video');
  // 시험 서버(목)가 저장·검증해요: 영상 칸 저장, 허용 밖 주소 거절, 지우기, 옛 서버 신호(video:1)
  globalThis.window = globalThis; globalThis.location = { search: '?mockgalleryadmin=quiet' };
  const noop = () => {}; Object.assign(globalThis, { document: { readyState: 'complete', addEventListener: noop, getElementById: () => null, createElement: () => ({ style: {} }), body: {}, head: {} }, localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, setInterval: noop, addEventListener: noop, dispatchEvent: noop });
  const mk = readFileSync(new URL('../../js/gallery-admin-mock.js', import.meta.url), 'utf8');
  ok(/video: 1/.test(mk) && /applyVideo\(x, m, ch\)/.test(mk) && /applyVideo\(l, k, cl\)/.test(mk), 'mock server saves video for apps and cards');
}
console.log('manage video ok', n);

// ───── 설명서(PDF) 입력칸(관리자 수정 · 올리기) ─────
{
  const mj = readFileSync(new URL('../../js/gallery-manage.js', import.meta.url), 'utf8');
  ok(/id="gmManual"/.test(mj) && /id="gmManualTitle"/.test(mj) && /data-gm="mpaste">📋 드라이브 링크 붙여넣기/.test(mj) && /data-gm="mpreview">↗ 미리 열기/.test(mj) && /링크가 있는 모든 사용자/.test(mj), 'manage form: manual input, title, paste, preview, share hint');
  ok((mj.match(/manualUrl: F\.manualUrl\.trim\(\)/g) || []).length === 2, 'both EditMeta and EditLink bodies carry manual');
  ok(/C\.manualUrlProblem\(F\.manualUrl\)/.test(mj) && /!r\.manual/.test(mj) && /서버 업데이트가 필요해요/.test(mj), 'format check + old-server notice reuse');
  ok(/global\.open\(C\.manualPreviewUrl\(mu2\), '_blank'\)/.test(mj) && /mw\.opener = null/.test(mj), 'preview opens url in new window');
  const gj = readFileSync(new URL('../../js/gallery.js', import.meta.url), 'utf8');
  ok(/id="fManual"/.test(gj) && /id="fManualTitle"/.test(gj) && /manualUrl: C\.cleanManualUrl\(m\.manualUrl\)/.test(gj), 'upload form fields + submit body');
  ok(/r\.manual && r\.manual\.url/.test(readFileSync(new URL('../../js/gallery-admin.js', import.meta.url), 'utf8')), 'approval screen shows the submitted manual');
  ok(/applyManual\(x, m, ch\)/.test(readFileSync(new URL('../../js/gallery-admin-mock.js', import.meta.url), 'utf8')), 'mock server saves manual');
}
console.log('manage manual ok', n);
