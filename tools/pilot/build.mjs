#!/usr/bin/env node
// 시범판 만들기:  node tools/pilot/build.mjs <빈 출력 폴더> [--label 글자]
// 지금 저장소의 화면을 그대로 복사하고, 모든 화면 맨 앞에 문지기(guard.js)와 시범학교 설정 카드를 넣어요. 원본 파일은 고치지 않아요.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PILOTS } from './schools.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const args = process.argv.slice(2), at = args.indexOf('--label');
const label = at >= 0 ? String(args.splice(at, 2)[1] || '') : '';
const OUT = args[0] && path.resolve(args[0]);
if (!OUT) { console.error('출력 폴더를 적어 주세요.'); process.exit(1); }
if (OUT === ROOT || ROOT.startsWith(OUT + path.sep) || (fs.existsSync(OUT) && fs.readdirSync(OUT).length)) { console.error('출력 폴더는 저장소가 아닌 빈 폴더여야 해요: ' + OUT); process.exit(1); }

// 상황판이 쓰는 폴더만. 관리자 앱·허브·배봉초 자료·글자 짝꿍 단독 화면(저장 칸에 학교 구분이 없음)은 넣지 않아요.
const TAKE = ['index.html', 'photos.json', 'photos_adjust.json', 'photos_food.json', 'tray_bg.jpg', 'photos', 'photos_food', 'ws', 'vendor', 'weather', 'tray', 'calendar', 'timetable', 'special', 'hangul', 'clock', 'services'];
const DROP = [/^weather\/(admin|notices-backend|mockup|devnotes|docs|test|tools|sw\.js)(\/|$)/, /^weather\/schools\/(baebong|index\.json)/, /baebong/, /^hangul\/(index\.html|sw\.js)$/, /\/test(\/|$)/, /\.(md|py)$/];
const drop = (rel) => DROP.some((re) => re.test(rel));
let html = 0;
const guard = fs.readFileSync(path.join(HERE, 'guard.js'), 'utf8')
  .replace('/*__SCHOOLS__*/[]', () => JSON.stringify(PILOTS)).replace("/*__BUILD__*/''", () => JSON.stringify(label));

function copy(rel) {
  if (drop(rel)) return;
  const from = path.join(ROOT, rel), to = path.join(OUT, rel);
  if (fs.statSync(from).isDirectory()) { for (const n of fs.readdirSync(from).sort()) copy(rel + '/' + n); return; }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (!/\.html$/.test(rel)) { fs.copyFileSync(from, to); return; }
  let s = fs.readFileSync(from, 'utf8');
  s = s.replace(/<script src="[^"]*schools\/baebong\.js[^"]*"><\/script>/g, '');
  const tag = '<script src="' + '../'.repeat(rel.split('/').length - 1) + 'pilot.js"></script><meta name="robots" content="noindex">';
  const n = s.replace(/<head[^>]*>\s*(<meta charset[^>]*>)?/i, (m) => m + tag);
  if (n === s) throw new Error('<head> 를 찾지 못했어요: ' + rel);
  fs.writeFileSync(to, n); html++;
}
TAKE.forEach(copy);
fs.writeFileSync(path.join(OUT, 'pilot.js'), guard);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
fs.copyFileSync(path.join(HERE, 'start.html'), path.join(OUT, 'start.html'));

for (const p of PILOTS) {
  const dir = path.join(OUT, 'weather/schools', p.id); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'manifest.webmanifest'), JSON.stringify({
    id: '../../?school=' + p.id, name: p.boardName, short_name: p.short, lang: 'ko', start_url: '../../?school=' + p.id, scope: '../../../',
    display: 'standalone', background_color: p.theme.boardBg, theme_color: p.theme.accent,
    icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }]
  }, null, 2));
  fs.writeFileSync(path.join(dir, 'icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="36" fill="${p.theme.accent}"/><path d="M28 92L96 36l68 56z" fill="#fff"/><path d="M44 92h104v64H44z" fill="#ffd84d"/><path d="M82 112h28v44H82z" fill="${p.theme.accent}"/></svg>`);
}
console.log(`시범판을 만들었어요: 화면 ${html}개 → ${OUT}`);
