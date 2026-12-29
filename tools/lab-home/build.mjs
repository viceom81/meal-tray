#!/usr/bin/env node
// 「지구별 LAB 통합 관리」 새 집 만들기: node tools/lab-home/build.mjs <빈 폴더>   (올리기: Actions → 상황판 창고 보내기 → 통합 관리 집 올리기)
// 원본은 hub/ 예요. 정문 상황판과 주소가 다른 jigu-lab.pages.dev 에 hub/ 를 맨 위로 옮겨 담아요. 설명: docs/hub.md
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEMPLATES } from '../store/scenes/draw.mjs';
import { HOUSES, RINGS } from '../store/schools.mjs';

const GA = ['js/gallery-core.js', 'js/gallery-link.js', 'js/gallery-admin.js', 'js/gallery-manage.js', 'css/gallery-admin.css', 'css/gallery-manage.css'].map((f) => 'weather/' + f);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const die = (m) => { console.error(m); process.exit(1); };
if (!process.argv[2]) die('만들 폴더를 적어 주세요.');
const OUT = path.resolve(process.argv[2]);
if (OUT === ROOT || ROOT.startsWith(OUT + path.sep)) die('저장소 폴더에는 만들 수 없어요: ' + OUT);
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length) die('빈 폴더여야 해요: ' + OUT);
const copy = (from, to) => { fs.mkdirSync(path.dirname(path.join(OUT, to)), { recursive: true }); fs.cpSync(path.join(ROOT, from), path.join(OUT, to), { recursive: true }); };
const write = (f, s) => fs.writeFileSync(path.join(OUT, f), s);

for (const f of ['index.html', 'offline.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'icons', 'img', 'data', 'alab']) copy('hub/' + f, f); // data 는 올릴 때 fresh.sh 가 지금 것으로 바꿔요
fs.rmSync(path.join(OUT, 'js/entrances.js'), { force: true }); // 옛 입구(gate) 화면만 써요
// 맨 위 폴더에서 「../weather/…」 는 「/weather/…」 로 열려요. 화면이 켜질 때 꼭 필요한 것만 같이 담아요(지금 자리에서 쓰는 학교 목록은 상황판 주소에서 그때그때 읽어요).
for (const f of ['weather/js/config.js', 'weather/fonts/Jua-Regular.woff2', 'weather/img/mascot/mascot_idle.png', 'tools/store/setup-core.js',
  // 에이랩 관리 창(alab/): 상황판의 것을 그대로 담아요
  ...GA, 'weather/fonts/pretendard']) copy(f, f);
// 에이랩 관리 창을 고치면 통합 관리 판 번호를 안 올려도 새것이 열리게, 파일 내용으로 번호를 붙여요(옆 파일도 이 번호를 이어 써요)
const gaV = crypto.createHash('sha256').update(GA.map((f) => fs.readFileSync(path.join(ROOT, f))).join('')).digest('hex').slice(0, 12);
write('alab/index.html', fs.readFileSync(path.join(OUT, 'alab/index.html'), 'utf8').replace(/(weather\/(?:js|css)\/gallery-[a-z]+\.(?:js|css)\?v=)[\w-]+/g, '$1' + gaV));

const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
const mark = '<link rel="icon"', conn = "connect-src 'self' ";
if (!html.includes(mark) || !html.includes(conn)) die('index.html 에서 설치 정보·연결 허용 주소를 넣을 곳을 찾지 못했어요.');
// 학교 목록·점검 자료를 읽으려고 상황판 주소 하나만 더 허용해요
write('index.html', html.replace(mark, '<link rel="manifest" href="manifest.webmanifest">\n' + mark).replace(conn, conn + 'https://viceom81.github.io '));
// 공동 창고를 쓰는 학교 명단. tools/store/schools.mjs 에 학교를 더하면 첫 화면·구조도·연결표에 저절로 나와요
// homes: 여러 학교가 같이 쓰는 집(class 특수학급 · school 특수학교). 「학교 더하기」가 여기에 #s=… 를 붙여 학교 주소를 만들어요
write('data/houses.json', JSON.stringify({ v: 1, homes: Object.fromEntries(HOUSES.filter((h) => h.open && !h.fixed).map((h) => [h.model, 'https://' + h.site + '.pages.dev/'])), pics: Object.fromEntries(Object.entries(TEMPLATES).map(([k, t]) => [k, { name: t.name, ...(t.only ? { only: t.only, instead: t.instead } : {}) }])), regions: JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/store/regions.json'), 'utf8')),
  houses: HOUSES.filter((h) => !h.open && !h.as).map((h) => ({ id: h.id, name: h.name, short: h.short, model: h.model, modelLabel: h.modelLabel, practice: !!h.practice, url: 'https://' + h.site + '.pages.dev/', ring: RINGS[h.id] || 'now', moves: h.moves || '',
  pic: fs.existsSync(path.join(OUT, 'img', h.scene.tpl + '.svg')) ? h.scene.tpl : '', p: Object.fromEntries(['id', 'name', 'short', 'boardName', 'level', 'model', 'features', 'servers', 'storagePrefix', 'check'].map((k) => [k, h[k]])) })) }));
// 다른 사이트가 이 화면을 창으로 띄우지 못하게, 검색에도 안 나오게 + 정적 자산은 캐시 활용(HTML·data JSON 은 항상 최신 확인)
write('_headers', [
  '/*',
  '  X-Robots-Tag: noindex, nofollow',
  '  X-Frame-Options: DENY',
  "  Content-Security-Policy: frame-ancestors 'none'",
  '  Referrer-Policy: no-referrer',
  '  X-Content-Type-Options: nosniff',
  '  Cache-Control: no-cache',
  '',
  '/js/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '',
  '/css/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '',
  '/weather/fonts/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '',
  '/weather/js/*',
  '  Cache-Control: public, max-age=3600, stale-while-revalidate=86400',
  '',
  '/img/*',
  '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
  '',
  '/icons/*',
  '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
  '',
  '/weather/img/*',
  '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
  '',
  '/data/*',
  '  Cache-Control: no-cache',
  ''
].join('\n'));
write('404.html', '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="robots" content="noindex"><title>없는 화면</title><p style="font:20px sans-serif;padding:32px">없는 화면이에요. <a href="/">통합 관리로 가기</a></p></html>');
console.log('통합 관리 집을 만들었어요 → ' + OUT);
