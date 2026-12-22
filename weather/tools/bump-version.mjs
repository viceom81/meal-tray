#!/usr/bin/env node
/*
 * bump-version.mjs — 캐시 번호 한꺼번에 올리기
 *   index.html 의 window.APP_V 와 모든 ?v= , 그리고 번호를 따로 적어 둔 파일(js/api 의 import, 학습지 화면)을
 *   「같은 새 값」 하나로 맞춰요. 서비스 워커(sw.js)는 등록할 때 APP_V 를 받아 쓰므로 따로 고칠 것이 없어요.
 *
 * 쓰는 법(weather 폴더에서):
 *   node tools/bump-version.mjs            → 오늘 날짜-다음 번호(예: 20261205-138)로 올리기
 *   node tools/bump-version.mjs 20261206-1 → 이 값으로 맞추기
 *   node tools/bump-version.mjs --check    → 고치지 않고, 번호가 섞여 있는지만 보기(섞였으면 종료 코드 1)
 *   node tools/bump-version.mjs --admin    → 폰 관리자 앱(admin/index.html · admin/sw.js VER)도 함께
 *   node tools/bump-version.mjs --hub      → 「지구별 LAB 통합 관리」(../hub/ index.html ?v= · sw.js VER · js/ver.js HUB_V)만, 허브 자기 번호로(--check 도 같이)
 * 상황판 밖에서 상황판 파일을 불러 쓰는 페이지(OUTER, 예: 글자 짝꿍 단독 앱 ../hangul/index.html)는
 *   「../weather/…?v=번호」 줄만 같은 값으로 올리고 --check 에도 넣어요(그 페이지 자기 파일 번호 hg… 는 건드리지 않아요).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const CHECK = args.includes('--check'), ADMIN = args.includes('--admin'), HUB = args.includes('--hub');
const given = args.find(a => /^\d{8}-\d+$/.test(a));
const bad = args.find(a => !a.startsWith('--') && a !== given);
if (bad) { console.error('번호는 20261205-138 모양이어야 해요: ' + bad); process.exit(2); }

const FILES = ['index.html', 'gallery/index.html', 'js/api/weather-data.js', 'js/api/weather-data-bridge.js', 'worksheet/worksheet.html'];
if (ADMIN) FILES.push('admin/index.html', 'admin/sw.js');
if (HUB) FILES.splice(0, FILES.length, '../hub/index.html', '../hub/sw.js', '../hub/js/ver.js');   // 허브는 상황판과 번호가 따로예요
const RE_Q = /\?v=\d{8}-\d+/g;
const RE_APP = /(window\.(?:APP_V|HUB_V)\s*=\s*)(['"])\d{8}-\d+\2/g;
const RE_VER = /(\bvar VER\s*=\s*)(['"])\d{8}-\d+\2/g;   // admin/sw.js
const OUTER = ['../hangul/index.html', '../special/index.html', '../tray/index.html', '../timetable/index.html', '../calendar/index.html', '../calendar/print.html'];                     // 상황판 엔진을 같이 쓰는 바깥 페이지: ../weather/ 줄만
const RE_OUT = /(\.\.\/weather\/[^"'\s?#]+\?v=)\d{8}-\d+/g;

const texts = {}, seen = new Set();
for (const f of FILES) {
  const p = join(ROOT, f);
  if (!existsSync(p)) continue;
  const t = texts[f] = readFileSync(p, 'utf8');
  for (const m of t.matchAll(/\d{8}-\d+/g)) if (new RegExp('(\\?v=|(?:APP_V|HUB_V)\\s*=\\s*[\'"]|VER\\s*=\\s*[\'"])' + m[0]).test(t)) seen.add(m[0]);
}
const outs = {};
for (const f of HUB ? [] : OUTER) {
  const p = join(ROOT, f);
  if (!existsSync(p)) continue;
  const t = outs[f] = readFileSync(p, 'utf8');
  for (const m of t.matchAll(RE_OUT)) seen.add(m[0].slice(m[1].length));
}
if (CHECK) {
  const list = [...seen].sort();
  console.log(list.length <= 1 ? '번호가 하나로 맞아요: ' + (list[0] || '(없음)') : '번호가 ' + list.length + '가지로 섞여 있어요: ' + list.join(', '));
  process.exit(list.length <= 1 ? 0 : 1);
}
function today() { // 한국 시간 날짜
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}
let next = given;
if (!next) {
  const cur = /window\.(?:APP_V|HUB_V)\s*=\s*['"](\d{8})-(\d+)['"]/.exec(texts[HUB ? '../hub/js/ver.js' : 'index.html'] || '');
  let n = 0; for (const v of seen) n = Math.max(n, +v.split('-')[1]);   // 번호는 날짜가 바뀌어도 이어 가요(옛 판과 크기 비교가 쉬워요)
  if (cur) n = Math.max(n, +cur[2]);
  next = today() + '-' + (n + 1);
}
let total = 0;
for (const f of Object.keys(texts)) {
  let c = 0;
  const out = texts[f]
    .replace(RE_Q, () => { c++; return '?v=' + next; })
    .replace(RE_APP, (m, a, q) => { c++; return a + q + next + q; })
    .replace(RE_VER, (m, a, q) => { c++; return a + q + next + q; });
  if (out !== texts[f]) writeFileSync(join(ROOT, f), out);
  console.log(String(c).padStart(4) + '곳  ' + f);
  total += c;
}
for (const f of Object.keys(outs)) {
  let c = 0;
  const out = outs[f].replace(RE_OUT, (m, a) => { c++; return a + next; });
  if (out !== outs[f]) writeFileSync(join(ROOT, f), out);
  console.log(String(c).padStart(4) + '곳  ' + f + ' (../weather/ 줄만)');
  total += c;
}
console.log('→ ' + next + ' (모두 ' + total + '곳)');
