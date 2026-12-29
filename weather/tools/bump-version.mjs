#!/usr/bin/env node
/*
 * bump-version.mjs — 캐시 번호 한꺼번에 올리기
 *   index.html 의 window.APP_V 와 모든 ?v= , 그리고 번호를 따로 적어 둔 파일(js/api 의 import, 학습지 화면)을
 *   「같은 새 값」 하나로 맞춰요. 서비스 워커(sw.js)는 등록할 때 APP_V 를 받아 쓰므로 따로 고칠 것이 없어요.
 *   + 지문표(asset-map.json): 상황판이 받는 모든 코드·그림·글꼴의 「내용 지문」(sha1 앞 8글자)을 새로 적어요. ?v= 모양은 예전 그대로예요.
 *     서비스 워커(sw.js)가 이 표를 보고, 판이 올라가도 「내용이 같은 파일」은 보관본을 쓰고 「바뀐 파일」만 새로 받아요. 지문이 다른 파일은 보관하지 않아요.
 *     → 번호를 올릴 때 asset-map.json 도 꼭 같이 commit 해요(표가 없거나 판이 다르면 워커는 늘 인터넷에서 받아요 — 느릴 뿐 틀리지는 않아요).
 *
 * 쓰는 법(weather 폴더에서):
 *   node tools/bump-version.mjs            → 오늘 날짜-다음 번호(예: 20261205-138)로 올리기
 *   node tools/bump-version.mjs 20261206-1 → 이 값으로 맞추기
 *   node tools/bump-version.mjs --check    → 고치지 않고, 번호가 섞였는지 · 지문표가 지금 파일과 같은지(번호를 안 올리고 고친 파일 찾기) 보기(틀리면 종료 코드 1)
 *   node tools/bump-version.mjs --admin    → 폰 관리자 앱(admin/index.html · admin/sw.js VER)도 함께
 *   node tools/bump-version.mjs --hub      → 「지구별 LAB 통합 관리」(../hub/ index.html · alab/index.html ?v= · sw.js VER · js/ver.js HUB_V)만, 허브 자기 번호로(--check 도 같이)
 * 상황판 밖에서 상황판 파일을 불러 쓰는 페이지(OUTER, 예: 글자 짝꿍 단독 앱 ../hangul/index.html)는
 *   「../weather/…?v=번호」 줄만 같은 값으로 올리고 --check 에도 넣어요(그 페이지 자기 파일 번호 hg… 는 건드리지 않아요).
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
if (HUB) FILES.splice(0, FILES.length, '../hub/index.html', '../hub/alab/index.html', '../hub/sw.js', '../hub/js/ver.js');   // 허브는 상황판과 번호가 따로예요
const RE_Q = /\?v=\d{8}-\d+/g;
const RE_APP = /(window\.(?:APP_V|HUB_V)\s*=\s*)(['"])\d{8}-\d+\2/g;
const RE_VER = /(\bvar VER\s*=\s*)(['"])\d{8}-\d+\2/g;   // admin/sw.js
const OUTER = ['../hangul/index.html', '../hangul/check/index.html', '../special/index.html', '../tray/index.html', '../timetable/index.html', '../calendar/index.html', '../calendar/print.html'];                     // 상황판 엔진을 같이 쓰는 바깥 페이지: ../weather/ 줄만
const RE_OUT = /(\.\.\/weather\/[^"'\s?#]+\?v=)\d{8}-\d+/g;
// 지문표에 넣는 것: 서비스 워커(sw.js)의 FIRST 와 같은 종류. 빼는 폴더: 화면이 받지 않는 것 · 자기 워커가 따로 있는 관리자 앱 · 번호 없이도 바뀔 수 있는 자료 그림(pbs)
const MAP = 'asset-map.json', HASHABLE = /\.(?:css|m?js|png|jpe?g|webp|gif|svg|ico|woff2?)$/i;
const MAP_SKIP = new Set(['test', 'tools', 'docs', 'notices-backend', 'mockup', 'admin', 'devnotes', 'pbs', 'node_modules']);
// 상황판 안에서 늦게 받는 글자 짝꿍 파일(js/hangul-flip.js 가 불러요 · sw.js 의 isHangul 과 같은 목록). 고치고 번호를 안 올리면 --check 가 알려 줘요
const HANGUL = ['css/embed.css', 'js/curriculum-words.js', 'js/hangul-embed.js', 'js/hangul-engine.js', 'js/help.js', 'js/store.js', 'js/word-pics.js'].map(f => '../hangul/' + f).filter(f => existsSync(join(ROOT, f)));
function buildMap() {
  const files = {}, list = [];
  (function walk(dir) {
    for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
      const rel = dir ? dir + '/' + e.name : e.name;
      if (e.name.startsWith('.')) continue;
      if (e.isDirectory()) { if (dir || !MAP_SKIP.has(e.name)) walk(rel); } else if (HASHABLE.test(e.name) && rel !== 'sw.js') list.push(rel);
    }
  })('');
  for (const f of HANGUL.concat(list).sort()) files[f] = createHash('sha1').update(readFileSync(join(ROOT, f))).digest('hex').slice(0, 8);
  return files;
}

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
  let bad = list.length > 1;
  if (!HUB && existsSync(join(ROOT, MAP))) {
    const app = (/window\.APP_V\s*=\s*['"](\d{8}-\d+)['"]/.exec(texts['index.html'] || '') || [])[1] || '';
    let j = null; try { j = JSON.parse(readFileSync(join(ROOT, MAP), 'utf8')); } catch (e) {}
    if (!j || !j.files) { console.log(MAP + ' 을 읽을 수 없어요'); bad = true; }
    else if (j.v === '0') console.log('지문표: 아직 비어 있어요(번호를 한 번 올리면 채워져요).');
    else {
      const now = buildMap(), diff = [];
      for (const k of Object.keys(now)) if (j.files[k] !== now[k]) diff.push((k in j.files ? '바뀜 ' : '새 파일 ') + k);
      for (const k of Object.keys(j.files)) if (!(k in now)) diff.push('없어짐 ' + k);
      if (j.v !== app) { bad = true; console.log('지문표의 판(' + j.v + ')이 APP_V(' + app + ')와 달라요'); }
      if (diff.length) { bad = true; console.log('번호를 올린 뒤에 바뀐 파일이 ' + diff.length + '개 있어요:\n  ' + diff.slice(0, 12).join('\n  ') + (diff.length > 12 ? '\n  …' : '')); }
      if (j.v === app && !diff.length) console.log('지문표가 파일과 같아요: ' + Object.keys(now).length + '개');
    }
    if (bad) console.log('→ weather 폴더에서 node tools/bump-version.mjs 를 돌려 같이 올려 주세요(안 올리면 교실 기기가 옛 파일을 계속 써요).');
  }
  process.exit(bad ? 1 : 0);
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
if (!HUB) { // 다른 파일을 모두 고쳐 쓴 뒤에 지문을 재요
  const files = buildMap();
  writeFileSync(join(ROOT, MAP), '{\n"_": "상황판 파일 지문표 — 손으로 고치지 않아요(tools/bump-version.mjs 가 새로 쓰고 sw.js 가 읽어요)",\n"v": "' + next + '",\n"files": {\n' + Object.keys(files).map(k => JSON.stringify(k) + ':"' + files[k] + '"').join(',\n') + '\n}\n}\n');
  console.log(String(Object.keys(files).length).padStart(4) + '개  ' + MAP + ' (지문표)');
}
console.log('→ ' + next + ' (모두 ' + total + '곳)');
