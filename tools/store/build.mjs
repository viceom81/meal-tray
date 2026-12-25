#!/usr/bin/env node
// 창고 한 판 만들기:   node tools/store/build.mjs program <빈 폴더> [--label 글자]
// 창고 첫머리 만들기:  node tools/store/build.mjs front <폴더> --now <커밋> --next <커밋> [--prev <커밋>]
// 학교 집 만들기:      node tools/store/build.mjs house <학교 id> <빈 폴더> --store https://창고주소
// 원본 파일은 고치지 않아요.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../../weather/js/util.js';
import { TEMPLATES } from './scenes/draw.mjs';
import { sceneCard, sceneJson } from './scenes/scene.mjs';
import { HOUSES, MODELS, MODEL_PARTS, RINGS } from './schools.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? String(args.splice(i, 2)[1] || '') : ''; };
const die = (m) => { console.error(m); process.exit(1); };
const label = opt('label'), now = opt('now'), next = opt('next'), prev = opt('prev'), store = opt('store').replace(/\/+$/, '');
const mode = args.shift(), houseId = mode === 'house' ? args.shift() : '';
if (!['program', 'front', 'house'].includes(mode) || !args[0]) die('무엇을 어디에 만들지 적어 주세요(이 파일 맨 위 설명).');
const OUT = path.resolve(args[0]);
if (OUT === ROOT || ROOT.startsWith(OUT + path.sep)) die('저장소 폴더에는 만들 수 없어요: ' + OUT);
if (mode !== 'front' && fs.existsSync(OUT) && fs.readdirSync(OUT).length) die('빈 폴더여야 해요: ' + OUT);
fs.mkdirSync(OUT, { recursive: true });
const write = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
const { esc } = globalThis.JMUtil;

if (mode === 'front') {
  if (![now, next].every((v) => /^[0-9a-f]{40}$/.test(v)) || (prev && !/^[0-9a-f]{40}$/.test(prev))) die('--now 와 --next 에 커밋 번호 40자를 적어 주세요.');
  write('ring.json', JSON.stringify({ v: 1, default: 'now', schools: RINGS }));
  write('version.json', JSON.stringify({ now, next, prev: prev || now }));
  write('_headers', [
    '/*',
    '  X-Robots-Tag: noindex',
    '  X-Content-Type-Options: nosniff',
    "  Content-Security-Policy: frame-ancestors 'self' https://*.pages.dev",
    '',
    '/ring.json',
    '  Access-Control-Allow-Origin: *',
    '  Cache-Control: no-cache',
    '',
    '/version.json',
    '  Cache-Control: no-cache',
    '',
    '/now/weather/index.html',
    '  Cache-Control: no-cache',
    '',
    '/next/weather/index.html',
    '  Cache-Control: no-cache',
    '',
    '/now/weather/js/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/next/weather/js/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/now/weather/css/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/next/weather/css/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/now/weather/fonts/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/next/weather/fonts/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/now/weather/img/*',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
    '',
    '/next/weather/img/*',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
    '',
    '/now/weather/schools/tpl/*',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
    '',
    '/next/weather/schools/tpl/*',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
    '',
    '/now/photos/*',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
    '',
    '/next/photos/*',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
    '',
    '/now/photos_food/*',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
    '',
    '/next/photos_food/*',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
    ''
  ].join('\n'));
  write('index.html', '<!doctype html><html lang="ko"><meta charset="utf-8"><title>상황판 창고</title><p style="font:22px sans-serif;padding:32px">여기는 상황판 창고예요. 우리 학교 상황판 주소로 들어와 주세요.</p></html>');
  process.exit(0);
}
if (mode === 'house') {
  const c = HOUSES.find((h) => h.id === houseId);
  if (!c) die('설정 카드가 없는 학교예요: ' + houseId);
  if (!/^https?:\/\/[a-z0-9.-]+(:\d+)?$/.test(store)) die('--store 에 창고 주소를 적어 주세요.');
  const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  const kit = c.practice ? { models: MODEL_PARTS, pics: Object.fromEntries(Object.keys(TEMPLATES).map((k) => [k, sceneCard(k)])) } : null; // 연습용 학교만: 학교 설정 창
  const fill = (f) => fs.readFileSync(path.join(HERE, f), 'utf8').replaceAll('{{title}}', () => esc(c.boardName)).replaceAll('{{name}}', () => esc(c.name)).replaceAll('{{color}}', () => esc(c.theme.accent)).replaceAll('{{bg}}', () => esc(c.theme.boardBg)).replaceAll('{{store}}', () => esc(store))
    .replace('{{core}}', () => (kit ? '<script src="setup-core.js"></script>\n' : '')).replace('/*__CARD__*/null', () => js(c)).replace('/*__KIT__*/null', () => js(kit)).replace('/*__REGIONS__*/null', () => fs.readFileSync(path.join(HERE, 'regions.json'), 'utf8').trim()).replace("/*__STORE__*/''", () => js(store)).replace("/*__RING__*/''", () => js(RINGS[c.id] || 'now'));
  write('index.html', fill('house.html'));
  if (kit) { fs.mkdirSync(path.join(OUT, 'setup')); write('setup/index.html', fill('setup.html')); fs.copyFileSync(path.join(HERE, 'setup-core.js'), path.join(OUT, 'setup-core.js')); }
  write('_headers', [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: no-referrer',
    '  Cache-Control: no-cache',
    '',
    '/icon.svg',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
    '',
    '/setup-core.js',
    '  Cache-Control: public, max-age=3600, stale-while-revalidate=86400',
    ''
  ].join('\n'));
  write('manifest.webmanifest', JSON.stringify({ id: '/', name: c.boardName, short_name: c.short, lang: 'ko', start_url: '/', scope: '/', display: 'standalone', background_color: c.theme.boardBg, theme_color: c.theme.accent, icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }] }, null, 2));
  write('icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="36" fill="${c.theme.accent}"/><path d="M28 74L96 26l68 48z" fill="#fff"/><text x="96" y="146" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="64" fill="#fff">${MODELS[c.model].mark}</text></svg>`);
  console.log('학교 집을 만들었어요: ' + c.name + ' → ' + OUT);
  process.exit(0);
}

// 상황판이 쓰는 폴더만. 관리자 앱·허브·배봉초 자료·글자 짝꿍 단독 화면(저장 칸에 학교 구분이 없음)은 넣지 않아요.
const TAKE = ['index.html', 'photos.json', 'photos_adjust.json', 'photos_food.json', 'tray_bg.jpg', 'photos', 'photos_food', 'ws', 'vendor', 'weather', 'tray', 'calendar', 'timetable', 'special', 'hangul', 'clock', 'services'];
const DROP = [/^weather\/(admin|notices-backend|mockup|devnotes|docs|test|tools|install|sw\.js)(\/|$)/, /^weather\/schools\/(baebong|index\.json)/, /baebong/, /jeongmuni\.png$/, /^hangul\/(index\.html|sw\.js)$/, /\/test(\/|$)/, /\.(md|py)$/];
// 창고는 정문이 아닌 학교만 써요(guard.js 가 정문을 막아요). 정문만의 말·그림은 원본을 두고 창고로 옮길 때만 바꿔요. 원본이 달라져 못 찾으면 멈춰요.
const PATCH = {
  'weather/js/tray-link.js': [["'<span>정이·무니를 누르고", "'<span>「메뉴」를 누르고"]],
  'weather/js/hangul-domains.js': [[/item\('정이', 'school'.*?item\('무니', 'school', \{.*?\}\),/s, ''], [/,\s*item\('서울정문학교', 'school', \{.*?\}\)/s, '']],
  'weather/js/dayopen.js': [['그 시각에 정이·무니 위', '그 시각에 「메뉴」 위']],
  'timetable/js/sheets.js': [[/\$\{level === 'easy' \? `<img src="\$\{MASCOT\}"[^`]*` : ''\}/, '']],
  // 만든 사람·출처의 「서울정문학교」는 사실이라 그대로 둬요(school.js 가 이 학교 이름으로 바꾸지 못하게 안 보이는 글자를 넣어요)
  // 학교 설정에서 올린 마크(학교 카드의 scene.emblem)를 건물 동그라미에 보여 줘요. 밤에는 밤 그림을 써요
  'weather/js/env-engine.js': [["function V(u) { return global.APP_V ?", "function V(u) { return global.APP_V && !/^data:/.test(u) ?"], ["V(e.tinted.replace(", "V((ph === 'night' && e.night || e.tinted).replace("]],
  'weather/js/scene.js': [["function V(u) { return global.APP_V ?", "function V(u) { return global.APP_V && !/^data:/.test(u) ?"], ["V(e.tinted.replace(", "V((phase === 'night' && e.night || e.tinted).replace("]],
  'weather/js/app.js': [[/      A\.noSeason = true;\r?\n      return A;/, '      A.noSeason = true; if (SC.emblem) A.emblem = SC.emblem;\n      return A;'], [/'<h3>그림·글꼴<\/h3>[\s\S]*?제작: [^']*'/, (m) => m.replaceAll('서울정문학교', '서울정문\\u2060학교')]]
};
function patch(rel, s) {
  for (const [a, b] of PATCH[rel]) { const n = s.replace(a, b); if (n === s) throw new Error('창고로 옮길 때 바꿀 곳을 찾지 못했어요: ' + rel); s = n; }
  return s;
}
const drop = (rel) => DROP.some((re) => re.test(rel));
let html = 0;
const guard = fs.readFileSync(path.join(HERE, 'guard.js'), 'utf8')
  .replace("/*__BUILD__*/''", () => JSON.stringify(label));

function copy(rel) {
  if (drop(rel)) return;
  const from = path.join(ROOT, rel), to = path.join(OUT, rel);
  if (fs.statSync(from).isDirectory()) { for (const n of fs.readdirSync(from).sort()) copy(rel + '/' + n); return; }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (PATCH[rel]) { fs.writeFileSync(to, patch(rel, fs.readFileSync(from, 'utf8'))); return; }
  if (!/\.html$/.test(rel)) { fs.copyFileSync(from, to); return; }
  let s = fs.readFileSync(from, 'utf8');
  s = s.replace(/<script src="[^"]*schools\/baebong\.js[^"]*"><\/script>/g, '');
  const tag = '<script src="' + '../'.repeat(rel.split('/').length - 1) + 'store.js"></script><meta name="robots" content="noindex">';
  const n = s.replace(/<head[^>]*>\s*(<meta charset[^>]*>)?/i, (m) => m + tag);
  if (n === s) throw new Error('<head> 를 찾지 못했어요: ' + rel);
  fs.writeFileSync(to, n); html++;
}
TAKE.forEach(copy);
// 학교 그림 틀: 창고에 한 벌만 두고, 학교 카드가 어느 틀을 쓸지 골라요
for (const id of Object.keys(TEMPLATES)) {
  const dir = path.join(OUT, 'weather/schools/tpl', id); fs.mkdirSync(dir, { recursive: true });
  fs.cpSync(path.join(HERE, 'scenes/img', id), dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'scene.json'), JSON.stringify(sceneJson(id)));
}
fs.writeFileSync(path.join(OUT, 'store.js'), guard);
console.log(`창고 한 판을 만들었어요: 화면 ${html}개 → ${OUT}`);
