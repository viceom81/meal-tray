#!/usr/bin/env node
/*
 * set-video-link.mjs — 에이랩 카드에 「사용법 영상」 링크를 한 줄로 넣기/바꾸기/지우기 (로컬 jm-gallery 파일만 고쳐요. 커밋·push 는 하지 않아요)
 *
 * 쓰는 법(weather 폴더에서):
 *   node tools/set-video-link.mjs <앱id 또는 링크id> <영상 주소> [영상 제목] [--thumb <이미지 주소>] [--repo <jm-gallery 폴더>]
 *   node tools/set-video-link.mjs <id> --clear            영상 칸 지우기
 *   node tools/set-video-link.mjs <id> --manual <PDF 주소> [--manual-title 제목]   설명서(PDF) 칸 넣기/바꾸기(영상 칸은 그대로. 영상과 한 번에 쓸 수도 있어요)
 *   node tools/set-video-link.mjs <id> --clear-manual     설명서 칸 지우기
 *   node tools/set-video-link.mjs --check                 지금 파일의 영상 칸이 모두 올바른지만 보기
 *   예) node tools/set-video-link.mjs l-handbell "https://drive.google.com/file/d/1AbC…/view?usp=sharing" "핸드벨 사용법"
 *
 * - <id> 가 g-… 이면 index.json(올린 프로그램), 그 밖이면 links.json(바깥 카드)에서 찾아요(둘 다 뒤져요).
 * - 허용 주소: https 이고 drive.google.com · youtube.com · www.youtube.com · youtu.be · viceom81.github.io 만(상황판·서버와 같은 규칙: js/gallery-core.js).
 * - 설명서 허용 주소: https 이고 drive.google.com · docs.google.com · viceom81.github.io · raw.githubusercontent.com/viceom81/… 만. 드라이브 PDF 는 상세에서 바로 내려받아져요.
 * - 드라이브 파일의 공유는 「링크가 있는 모든 사용자」여야 박스에서 재생돼요.
 * - jm-gallery 폴더 찾기: --repo > 환경변수 JM_GALLERY > ../../jm-gallery(weather 폴더 기준). 고친 뒤 jm-gallery 에서 git diff 로 보고 커밋·push 하세요.
 *   index.json 은 서버(Apps Script)가 자동으로 고쳐 쓰는 파일이라, 서버가 쓴 직후(git pull 뒤)에 바로 넣고 push 하는 편이 안전해요.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const C = require(join(here, '..', 'js', 'gallery-core.js'));

const args = process.argv.slice(2), pos = [], opt = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--thumb' || a === '--repo' || a === '--manual' || a === '--manual-title') opt[a.slice(2)] = args[++i];
  else if (a === '--clear' || a === '--check' || a === '--clear-manual') opt[a.slice(2)] = true;
  else pos.push(a);
}
const die = m => { console.error('✗ ' + m); process.exit(1); };
const repo = resolve(opt.repo || process.env.JM_GALLERY || join(here, '..', '..', '..', 'jm-gallery'));
if (!existsSync(join(repo, 'index.json')) || !existsSync(join(repo, 'links.json'))) die('jm-gallery 폴더를 못 찾았어요: ' + repo + ' (--repo 로 알려 주세요)');
const files = { index: join(repo, 'index.json'), links: join(repo, 'links.json') };
const read = f => { const t = readFileSync(f, 'utf8'); return { raw: t, json: JSON.parse(t) }; };
const idx = read(files.index), lk = read(files.links);
const rows = () => [...(idx.json.apps || []).map(e => ({ e, file: 'index' })), ...(lk.json.links || []).map(e => ({ e, file: 'links' }))];

function problems(e) {
  const out = [];
  if (e.videoUrl !== undefined && (typeof e.videoUrl !== 'string' || C.cleanVideoUrl(e.videoUrl) !== e.videoUrl)) out.push('videoUrl 가 허용 주소가 아니에요');
  if (e.videoThumb !== undefined && (typeof e.videoThumb !== 'string' || C.cleanVideoThumb(e.videoThumb) !== e.videoThumb)) out.push('videoThumb 가 허용 주소가 아니에요');
  if (e.videoTitle !== undefined && (typeof e.videoTitle !== 'string' || C.cleanVideoTitle(e.videoTitle) !== e.videoTitle)) out.push('videoTitle 이 40자를 넘거나 특수 글자가 있어요');
  if ((e.videoTitle !== undefined || e.videoThumb !== undefined) && !e.videoUrl) out.push('videoUrl 없이 제목·이미지만 있어요');
  if (e.manualUrl !== undefined && (typeof e.manualUrl !== 'string' || C.cleanManualUrl(e.manualUrl) !== e.manualUrl)) out.push('manualUrl 이 허용 주소가 아니에요');
  if (e.manualTitle !== undefined && (typeof e.manualTitle !== 'string' || C.cleanManualTitle(e.manualTitle) !== e.manualTitle)) out.push('manualTitle 이 40자를 넘거나 특수 글자가 있어요');
  if (e.manualTitle !== undefined && !e.manualUrl) out.push('manualUrl 없이 설명서 이름만 있어요');
  return out;
}
const hasMan = e => e.manualUrl !== undefined || e.manualTitle !== undefined;
if (opt.check) {
  let n = 0, bad = 0;
  rows().forEach(({ e }) => { if (e.videoUrl !== undefined || e.videoTitle !== undefined || e.videoThumb !== undefined || hasMan(e)) { n++; const p = problems(e); if (p.length) { bad++; console.log('✗ ' + e.id + ': ' + p.join(', ')); } } });
  console.log(`영상·설명서 칸이 있는 카드 ${n}장 · 문제 ${bad}장`); process.exit(bad ? 1 : 0);
}

const [id, url, title] = pos;
const manOnly = !url && !opt.clear && (opt.manual !== undefined || opt['clear-manual']);
if (!id) die('쓰는 법: node tools/set-video-link.mjs <앱id 또는 링크id> <영상 주소> [제목] [--thumb 이미지주소]   (지우기: <id> --clear)');
const hits = rows().filter(r => r.e.id === id);
if (!hits.length) die('그 번호의 카드를 찾지 못했어요: ' + id + '\n  (있는 번호: ' + rows().map(r => r.e.id).join(', ') + ')');
if (hits.length > 1) console.log('! 같은 번호가 둘 이상이에요 — 모두 고쳐요: ' + hits.map(h => h.file).join(', '));

let before = '', after = '';
for (const { e, file } of hits) {
  before = JSON.stringify({ videoUrl: e.videoUrl, videoTitle: e.videoTitle, videoThumb: e.videoThumb, manualUrl: e.manualUrl, manualTitle: e.manualTitle });
  if (opt['clear-manual']) { delete e.manualUrl; delete e.manualTitle; }
  if (opt.manual !== undefined) {
    const mu = String(opt.manual).trim(), mp = C.manualUrlProblem(mu);
    if (!mu || mp || !C.cleanManualUrl(mu)) die('설명서 주소를 쓸 수 없어요: ' + (mp || '주소를 적어 주세요'));
    const mt = opt['manual-title'] == null ? '' : String(opt['manual-title']);
    if (mt.length > 40) die('설명서 이름은 40자까지예요.');
    e.manualUrl = mu; if (mt.trim()) e.manualTitle = C.cleanManualTitle(mt); else delete e.manualTitle;
  }
  if (manOnly) { /* 영상 칸은 건드리지 않아요 */ }
  else if (opt.clear) { delete e.videoUrl; delete e.videoTitle; delete e.videoThumb; }
  else {
    if (!url) die('영상 주소를 적어 주세요.');
    const u = String(url).trim(), pr = C.videoUrlProblem(u);
    if (pr || !C.cleanVideoUrl(u)) die('영상 주소를 쓸 수 없어요: ' + (pr || '허용 주소가 아니에요'));
    const t = title == null ? '' : String(title);
    if (t.length > 40) die('영상 제목은 40자까지예요.');
    if (opt.thumb) { const tp = C.videoThumbProblem(opt.thumb); if (tp) die(tp); }
    e.videoUrl = u;
    if (t.trim()) e.videoTitle = C.cleanVideoTitle(t); else delete e.videoTitle;
    if (opt.thumb) e.videoThumb = String(opt.thumb).trim(); else delete e.videoThumb;
  }
  const p = problems(e); if (p.length) die('검증 실패: ' + p.join(', '));
  after = JSON.stringify({ videoUrl: e.videoUrl, videoTitle: e.videoTitle, videoThumb: e.videoThumb, manualUrl: e.manualUrl, manualTitle: e.manualTitle });
  if (file === 'links') { const c = C.cleanLink(e, { keepHidden: true }); if (!c) die('이 카드가 상황판 규칙에 맞지 않아요(id·제목·주소 확인): ' + id); if (!manOnly && !opt.clear && c.videoUrl !== e.videoUrl) die('상황판이 영상 주소를 받아들이지 않았어요'); if (opt.manual !== undefined && c.manualUrl !== e.manualUrl) die('상황판이 설명서 주소를 받아들이지 않았어요'); }
}
// 같은 모양(들여쓰기 2칸 + 끝 줄바꿈)이면 그대로 쓰고, 아니면 파일 모양을 건드리지 않도록 멈춰요
for (const [name, f] of [['index.json', idx], ['links.json', lk]]) {
  if (f.raw !== JSON.stringify(JSON.parse(f.raw), null, 2) + '\n' && hits.some(h => h.file === (name === 'index.json' ? 'index' : 'links'))) die(name + ' 의 모양이 평소와 달라서 자동으로 못 고쳐요(손으로 고쳐 주세요).');
}
const touched = new Set(hits.map(h => h.file));
if (touched.has('index')) writeFileSync(files.index, JSON.stringify(idx.json, null, 2) + '\n');
if (touched.has('links')) writeFileSync(files.links, JSON.stringify(lk.json, null, 2) + '\n');
// 다시 읽어서 확인
const re = rows().filter(r => r.e.id === id).every(r => problems(r.e).length === 0);
if (!re) die('저장 뒤 확인에서 문제가 났어요.');
console.log(`✓ ${id}: ${manOnly ? (opt['clear-manual'] && opt.manual === undefined ? '설명서 칸을 지웠어요' : '설명서 칸을 넣었어요') : (opt.clear ? '영상 칸을 지웠어요' : '영상 칸을 넣었어요') + (opt.manual !== undefined ? ' · 설명서 칸도 넣었어요' : '')}\n  전: ${before}\n  후: ${after}\n  고친 파일: ${[...touched].map(x => x + '.json').join(', ')} (${repo})\n  → jm-gallery 에서 git diff 로 확인한 뒤 커밋·push 하세요. (이 도구는 커밋하지 않아요)`);
