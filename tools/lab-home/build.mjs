#!/usr/bin/env node
// 「지구별 LAB 통합 관리」 새 집 만들기: node tools/lab-home/build.mjs <빈 폴더>   (올리기: Actions → 상황판 창고 보내기 → 통합 관리 집 올리기)
// 원본은 hub/ 예요. 정문 상황판과 주소가 다른 jigu-lab.pages.dev 에 hub/ 를 맨 위로 옮겨 담아요. 설명: docs/hub.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOUSES } from '../store/schools.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const die = (m) => { console.error(m); process.exit(1); };
if (!process.argv[2]) die('만들 폴더를 적어 주세요.');
const OUT = path.resolve(process.argv[2]);
if (OUT === ROOT || ROOT.startsWith(OUT + path.sep)) die('저장소 폴더에는 만들 수 없어요: ' + OUT);
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length) die('빈 폴더여야 해요: ' + OUT);
const copy = (from, to) => { fs.mkdirSync(path.dirname(path.join(OUT, to)), { recursive: true }); fs.cpSync(path.join(ROOT, from), path.join(OUT, to), { recursive: true }); };
const write = (f, s) => fs.writeFileSync(path.join(OUT, f), s);

for (const f of ['index.html', 'offline.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'icons', 'img']) copy('hub/' + f, f);
fs.rmSync(path.join(OUT, 'js/entrances.js'), { force: true }); // 옛 입구(gate) 화면만 써요
// 맨 위 폴더에서 「../weather/…」 는 「/weather/…」 로 열려요. 화면이 켜질 때 꼭 필요한 셋만 같이 담아요(학교 목록·점검 자료는 상황판 주소에서 그때그때 읽어요).
for (const f of ['weather/js/config.js', 'weather/fonts/Jua-Regular.woff2', 'weather/img/mascot/mascot_idle.png']) copy(f, f);

const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
const mark = '<link rel="icon"', conn = "connect-src 'self' ";
if (!html.includes(mark) || !html.includes(conn)) die('index.html 에서 설치 정보·연결 허용 주소를 넣을 곳을 찾지 못했어요.');
// 학교 목록·점검 자료를 읽으려고 상황판 주소 하나만 더 허용해요
write('index.html', html.replace(mark, '<link rel="manifest" href="manifest.webmanifest">\n' + mark).replace(conn, conn + 'https://viceom81.github.io '));
write('pilots.json', JSON.stringify(HOUSES.filter((h) => h.practice).map((h) => ({ id: h.id, name: h.name, short: h.short, model: h.model, url: 'https://' + h.site + '.pages.dev/' }))));
// 다른 사이트가 이 화면을 창으로 띄우지 못하게, 검색에도 안 나오게
write('_headers', "/*\n  X-Robots-Tag: noindex, nofollow\n  X-Frame-Options: DENY\n  Content-Security-Policy: frame-ancestors 'none'\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  Cache-Control: no-cache\n");
write('404.html', '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="robots" content="noindex"><title>없는 화면</title><p style="font:20px sans-serif;padding:32px">없는 화면이에요. <a href="/">통합 관리로 가기</a></p></html>');
console.log('통합 관리 집을 만들었어요 → ' + OUT);
