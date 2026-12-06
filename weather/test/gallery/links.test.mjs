// 에이랩 바깥 프로그램 카드(links.json) 점검: node weather/test/gallery/links.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const C = require('../../js/gallery-core.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const P = 'https://viceom81.github.io/';

// 화이트리스트: viceom81.github.io 로 시작하는 https 만
ok(C.isAllowedUrl(P + 'math-playground/'), 'allowed');
ok(C.isAllowedUrl(P + 'map-self-coding-programs/grade4-A1-choose-favorite.html'), 'allowed file');
for (const bad of ['http://viceom81.github.io/x/', 'https://viceom81.github.io', 'https://viceom81.github.io.evil.com/x', 'https://viceom81.github.io@evil.com/x', 'https://viceom81.github.io:8080/x/',
  'https://evil.com/https://viceom81.github.io/', 'javascript:alert(1)', 'data:text/html,x', 'https://other.github.io/x/', 'https://viceom81.github.io/a b', 'https://viceom81.github.io/\\evil', '', null, undefined, 5, P + 'x'.repeat(400)])
  ok(!C.isAllowedUrl(bad), 'rejected: ' + String(bad).slice(0, 40));

// 한 줄 정리
const good = { id: 'l-a1', title: '수학 놀이터', desc: '설명', author: '지구별 선생님', subject: 'math', grade: '초3~4', thumb: 'link-thumbs/a.jpg', url: P + 'a/', tags: ['수'] };
const c = C.cleanLink(good);
ok(c && c.isLink && c.subjects[0] === 'math' && c.grades[0] === '초3~4' && c.thumb === 'link-thumbs/a.jpg' && c.url === good.url, 'clean ok');
ok(C.cleanLink({ ...good, subject: '엉뚱', grade: 'x', thumb: '../../etc/passwd' }).subjects[0] === 'study', 'unknown subject -> study');
const c2 = C.cleanLink({ ...good, subject: '엉뚱', grade: 'x', thumb: 'https://evil.com/x.jpg' });
ok(c2.grades[0] === '전학년' && c2.thumb === '', 'unknown grade -> 전학년, bad thumb dropped');
ok(C.cleanLink({ ...good, url: 'https://evil.com/' }) === null, 'bad url hides card');
ok(C.cleanLink({ ...good, id: 'a' }) === null && C.cleanLink({ ...good, title: ' ' }) === null && C.cleanLink(null) === null, 'bad id/title/null');
ok(C.cleanLink({ ...good, title: 'ㄱ'.repeat(50) }).title.length === 30 && C.cleanLink({ ...good, desc: 'ㄱ'.repeat(300) }).desc.length === 120, 'length caps');

// 병합: 중복 id 는 먼저 나온 것, index.json 의 id 와 겹치면 index 가 이김, 나쁜 줄은 빠짐
const A = [good, { ...good, id: 'l-a2', title: '둘' }, { ...good, id: 'l-bad', url: 'https://evil.com/' }];
const B = [{ ...good, title: '로컬 중복' }, { ...good, id: 'l-a3', title: '셋' }, { ...good, id: 'g-20261205-001', title: '충돌' }];
const m = C.mergeLinks([A, B], ['g-20261205-001']);
ok(m.map(x => x.id).join() === 'l-a1,l-a2,l-a3', 'merge order/dedupe: ' + m.map(x => x.id));
ok(m[0].title === '수학 놀이터', 'first wins');
ok(C.mergeLinks([null, undefined, 'x', {}], []).length === 0, 'junk lists');

// 실제 데이터 파일(저장소 links.json 이 곁에 있으면, 또는 상황판 쪽 폴백)
for (const f of ['../../data/gallery_links.json', '../../../jm-gallery/links.json', '../../../../jm-gallery/links.json']) {
  const u = new URL(f, import.meta.url);
  if (!existsSync(u)) continue;
  const j = JSON.parse(readFileSync(u, 'utf8')), mm = C.mergeLinks([j.links], []);
  ok(mm.length === j.links.length, f + ': all entries valid (' + mm.length + '/' + j.links.length + ')');
  ok(new Set(j.links.map(x => x.id)).size === j.links.length, f + ': unique ids');
  ok(j.links.every(x => x.author === '지구별 선생님' && x.title.length <= 30 && x.desc.length <= 120), f + ': author/lengths');
}
console.log('gallery links ok', n);

// ───── 사용법 영상(videoUrl · videoTitle · videoThumb) ─────
{
  const V = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing', ID1 = '1AbCdEfGhIjKlMnOp';
  const good2 = { id: 'l-v1', title: '영상', url: P + 'a/' };
  // 허용 호스트
  for (const u of [V, 'https://youtu.be/dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/watch?v=dQw4w9WgXcQ', P + 'v/'])
    ok(C.cleanVideoUrl(u) === u, 'video allowed: ' + u);
  // 차단: javascript:, data:, http, 다른 호스트, 호스트 흉내, 포트·사용자, 공백·따옴표, 너무 김, 빈 값
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'http://drive.google.com/file/d/' + ID1 + '/view', 'https://evil.com/x', 'https://drive.google.com.evil.com/x', 'https://drive.google.com@evil.com/x',
    'https://drive.google.com:8080/x', 'https://evil.com/https://drive.google.com/', 'https://drive.google.com/a b', 'https://drive.google.com/a"b', 'https://drive.google.com/\\x', 'https://m.youtube.com/watch?v=abc', 'https://drive.google.com/' + 'x'.repeat(300), '', '   ', null, undefined, 5, {}])
    ok(C.cleanVideoUrl(bad) === '', 'video blocked: ' + String(bad).slice(0, 40));
  ok(C.videoUrlProblem('') === '' && C.videoUrlProblem(V) === '' && C.videoUrlProblem('javascript:alert(1)') !== '' && C.videoUrlProblem('https://evil.com/x') !== '' && C.videoUrlProblem('http://drive.google.com/x') !== '', 'videoUrlProblem');
  ok(C.videoThumbProblem('') === '' && C.videoThumbProblem('https://i.ytimg.com/vi/abc/hq.jpg') === '' && C.videoThumbProblem('https://evil.com/a.jpg') !== '', 'videoThumbProblem');
  // 카드(cleanLink)에 실리는 모습: 나쁜 값은 빈 글자로, 카드는 그대로 살아요
  let c = C.cleanLink({ ...good2, videoUrl: V, videoTitle: '  사용법  영상 ', videoThumb: 'https://drive.google.com/thumbnail?id=' + ID1 + '&sz=w800' });
  ok(c.videoUrl === V && c.videoTitle === '사용법 영상' && c.videoThumb.startsWith('https://drive.google.com/thumbnail'), 'cleanLink keeps video fields');
  c = C.cleanLink({ ...good2, videoUrl: 'javascript:alert(1)', videoThumb: 'https://evil.com/x.jpg', videoTitle: 'ㄱ'.repeat(60) });
  ok(c && c.videoUrl === '' && c.videoThumb === '' && c.videoTitle.length === 40, 'bad video ignored, card survives');
  ok(C.cleanLink(good2).videoUrl === '' && C.cleanLink(good2).videoTitle === '', 'no video -> empty');
  // 박스 자리 재생 주소·썸네일
  ok(C.videoEmbedUrl(V) === 'https://drive.google.com/file/d/' + ID1 + '/preview', 'drive embed /preview');
  ok(C.videoEmbedUrl('https://drive.google.com/open?id=' + ID1) === 'https://drive.google.com/file/d/' + ID1 + '/preview', 'drive open?id');
  ok(C.videoEmbedUrl('https://youtu.be/dQw4w9WgXcQ').startsWith('https://www.youtube.com/embed/dQw4w9WgXcQ') && C.videoEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5').includes('/embed/dQw4w9WgXcQ'), 'youtube embed');
  ok(C.videoEmbedUrl(P + 'v/') === '' && C.videoEmbedUrl('https://evil.com/x') === '' && C.videoEmbedUrl('https://drive.google.com/drive/folders/abc') === '', 'no embed for site/evil/folder -> new window only');
  ok(C.videoThumbUrl({ videoUrl: V }) === 'https://drive.google.com/thumbnail?id=' + ID1 + '&sz=w800', 'drive thumbnail default');
  ok(C.videoThumbUrl({ videoUrl: V, videoThumb: 'https://i.ytimg.com/vi/a/b.jpg' }) === 'https://i.ytimg.com/vi/a/b.jpg' && C.videoThumbUrl({ videoUrl: V, videoThumb: 'https://evil.com/a.jpg' }).startsWith('https://drive.google.com/thumbnail'), 'videoThumb wins, evil thumb falls back');
  ok(C.videoThumbUrl({ videoUrl: P + 'v/' }) === '' && C.videoThumbUrl({}) === '', 'no thumb -> app art with ▶');
  // 화면: 박스는 videoUrl 이 있을 때만(나쁜 주소·빈 값이면 숨김). gallery.js 를 가짜 document 위에서 불러와 _videoBox 로 확인
  const noop = () => {}, el = () => ({ style: {}, setAttribute: noop, appendChild: noop, addEventListener: noop, classList: { add: noop, remove: noop, contains: () => false } });
  Object.assign(globalThis, { document: { readyState: 'complete', addEventListener: noop, getElementById: () => null, createElement: el, head: el(), body: el() }, location: { search: '' }, localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, setInterval: noop, addEventListener: noop, dispatchEvent: noop });
  require('../../js/gallery.js');
  const box = globalThis.JMGallery._videoBox, app = { id: 'g-20261205-009', title: 'T', subjects: ['math'], thumb: 'preset:bell' };
  ok(box({ ...app, videoUrl: '' }) === '' && box({ ...app }) === '' && box(null) === '', 'no videoUrl -> box hidden');
  const h = box({ ...app, videoUrl: V, videoTitle: '핸드벨 사용법' });
  ok(/class="gl-video"/.test(h) && /data-act="vplay"/.test(h) && /gl-vplay/.test(h) && /핸드벨 사용법/.test(h) && h.includes('gl-vimg') && /target="_blank" rel="noopener noreferrer"/.test(h), 'box shows: play mark, title, thumbnail, new-window link');
  ok(!/gl-vimg/.test(box({ ...app, videoUrl: P + 'v/' })) && /사용법 영상/.test(box({ ...app, videoUrl: P + 'v/' })), 'no thumbnail -> only app art + default title');
  ok(!/<script|onerror|javascript:/i.test(box({ ...app, videoUrl: V, videoTitle: '<script>alert(1)</script>' })), 'title escaped');
  const gjs = readFileSync(new URL('../../js/gallery.js', import.meta.url), 'utf8');
  ok(/gl-vidmark/.test(gjs) && /a\.videoUrl \?/.test(gjs), 'list card has 🎬 mark only with videoUrl');
  ok(/global\.open\(a\.videoUrl, '_blank'\)/.test(gjs) && /w\.opener = null/.test(gjs) && /같은 창에서 열기/.test(gjs), 'new window with opener cut, same-window link when blocked');
  ok(/sandbox="' \+ esc\(C\.VIDEO_SANDBOX\)/.test(gjs) && C.VIDEO_SANDBOX.includes('allow-scripts') && !/top-navigation/.test(C.VIDEO_SANDBOX), 'embed iframe sandbox set (cross-origin google/youtube only)');
  ok(C.videoEmbedUrl(P + 'v/') === '', 'same-origin site never embedded');
}
console.log('gallery video ok', n);

// ───── 설명서 PDF(manualUrl · manualTitle) ─────
{
  const MD = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing', ID1 = '1AbCdEfGhIjKlMnOp';
  const RAW = 'https://raw.githubusercontent.com/viceom81/jm-gallery/main/manual/a.pdf';
  for (const u of [MD, RAW, P + 'm/a.pdf', 'https://docs.google.com/document/d/' + ID1 + '/edit', 'https://DRIVE.google.com/file/d/' + ID1 + '/view'])
    ok(C.cleanManualUrl(u) === u, 'manual allowed: ' + u);
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:application/pdf;base64,AAAA', 'http://drive.google.com/file/d/' + ID1 + '/view', 'https://evil.com/a.pdf', 'https://drive.google.com.evil.com/a', 'https://drive.google.com@evil.com/a',
    'https://drive.google.com:8080/a', 'https://raw.githubusercontent.com/evil/x/main/a.pdf', 'https://raw.githubusercontent.com/viceom81evil/x/a.pdf', 'https://raw.githubusercontent.com/viceom81/../evil/a.pdf', 'https://raw.githubusercontent.com/viceom81/%2e%2e/evil/a.pdf', 'https://raw.githubusercontent.com/',
    'https://youtube.com/watch?v=abc', 'https://drive.google.com/a b', 'https://drive.google.com/a"b', 'https://drive.google.com/' + 'x'.repeat(300), '', null, undefined, 5, {}])
    ok(C.cleanManualUrl(bad) === '', 'manual blocked: ' + String(bad).slice(0, 40));
  ok(C.manualUrlProblem('') === '' && C.manualUrlProblem(MD) === '' && C.manualUrlProblem(RAW) === '' && C.manualUrlProblem('javascript:alert(1)') !== '' && C.manualUrlProblem('https://evil.com/a.pdf') !== '' && C.manualUrlProblem('http://drive.google.com/x') !== '', 'manualUrlProblem');
  // 다운로드·미리 보기 주소
  ok(C.manualDownloadUrl(MD) === 'https://drive.google.com/uc?export=download&id=' + ID1, 'drive view -> uc?export=download');
  ok(C.manualDownloadUrl('https://drive.google.com/open?id=' + ID1) === 'https://drive.google.com/uc?export=download&id=' + ID1, 'drive open?id -> download');
  ok(C.manualDownloadUrl(RAW) === RAW && C.manualDownloadUrl(P + 'm/a.pdf') === P + 'm/a.pdf', 'other hosts: as is');
  ok(C.manualDownloadUrl('https://docs.google.com/document/d/' + ID1 + '/edit') === 'https://docs.google.com/document/d/' + ID1 + '/export?format=pdf', 'google doc -> pdf export');
  ok(C.manualDownloadUrl('https://evil.com/a.pdf') === '' && C.manualDownloadUrl('javascript:alert(1)') === '', 'download url blocked for bad');
  ok(C.manualPreviewUrl(MD) === MD && C.manualPreviewUrl('https://drive.google.com/uc?export=download&id=' + ID1) === 'https://drive.google.com/file/d/' + ID1 + '/view', 'preview url = view');
  // 카드에 실리는 모습
  const g2 = { id: 'l-m1', title: '설명서', url: P + 'a/' };
  let c = C.cleanLink({ ...g2, manualUrl: MD, manualTitle: '  사용법  설명서 ' });
  ok(c.manualUrl === MD && c.manualTitle === '사용법 설명서', 'cleanLink keeps manual fields');
  c = C.cleanLink({ ...g2, manualUrl: 'javascript:alert(1)', manualTitle: 'ㄱ'.repeat(60) });
  ok(c && c.manualUrl === '' && c.manualTitle.length === 40, 'bad manual ignored, card survives');
  ok(C.cleanLink(g2).manualUrl === '' && C.cleanLink(g2).manualTitle === '', 'no manual -> empty');
  ok(C.metaProblems({ title: 'a', manualUrl: MD }, {}).length === 0 && C.metaProblems({ title: 'a', manualUrl: '' }, {}).length === 0 && C.metaProblems({ title: 'a', manualUrl: 'javascript:alert(1)' }, {}).length === 1 && C.metaProblems({ title: 'a', manualUrl: MD, manualTitle: 'x'.repeat(41) }, {}).length === 1, 'metaProblems manual');
  // 화면: 단추는 manualUrl 이 있을 때만
  const noop = () => {}, el = () => ({ style: {}, setAttribute: noop, appendChild: noop, addEventListener: noop, classList: { add: noop, remove: noop, contains: () => false } });
  Object.assign(globalThis, { document: { readyState: 'complete', addEventListener: noop, getElementById: () => null, createElement: el, head: el(), body: el() }, location: { search: '' }, localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, setInterval: noop, addEventListener: noop, dispatchEvent: noop });
  require('../../js/gallery.js');
  const J = globalThis.JMGallery, app = { id: 'g-20261205-009', title: 'T', subjects: ['math'], thumb: 'preset:bell' };
  ok(J._manualBox({ ...app, manualUrl: '' }) === '' && J._manualBox({ ...app }) === '' && J._manualBox(null) === '' && J._media({ ...app }) === '', 'no manualUrl -> button hidden');
  const h = J._manualBox({ ...app, manualUrl: MD, manualTitle: '핸드벨 설명서' });
  ok(/data-act="mopen"/.test(h) && h.includes('href="https://drive.google.com/uc?export=download&amp;id=' + ID1 + '"') && /target="_blank" rel="noopener noreferrer"/.test(h) && /📄 설명서 PDF/.test(h) && /핸드벨 설명서/.test(h) && /data-act="mprev"[^>]*>미리 보기/.test(h) && h.includes('href="' + MD + '"'), 'button: download href, new window noopener, preview link');
  ok(!/<script|onerror|javascript:/i.test(J._manualBox({ ...app, manualUrl: MD, manualTitle: '<script>alert(1)</script>' })) && J._manualBox({ ...app, manualUrl: 'javascript:alert(1)' }) === '', 'title escaped / bad url hidden');
  ok(/gl-media both/.test(J._media({ ...app, videoUrl: MD, manualUrl: MD })) && /gl-media"/.test(J._media({ ...app, manualUrl: MD })) && !/glManual/.test(J._media({ ...app, videoUrl: MD })), 'media row: video + manual side by side, either alone');
  const gjs = readFileSync(new URL('../../js/gallery.js', import.meta.url), 'utf8');
  ok(/gl-manmark/.test(gjs) && /a\.manualUrl \?/.test(gjs), 'list card has 📄 mark only with manualUrl');
  ok(/global\.open\(dl, '_blank'\)/.test(gjs) && /w\.opener = null/.test(gjs) && /새 창이 막혔어요\. <a href=/.test(gjs), 'manual: new window, opener cut, same-window link when blocked');
  const css = readFileSync(new URL('../../css/gallery.css', import.meta.url), 'utf8');
  ok(/\.gl-mbtn \{[^}]*min-height: (8\d|9\d|\d{3})px/.test(css), 'manual button >= 56px tall');
}
console.log('gallery manual ok', n);
