#!/usr/bin/env node
/*
 * bump-version.mjs — 캐시 번호 한꺼번에 올리기
 *   ① 판 번호: index.html 의 window.APP_V 와, 번호를 따로 적어 둔 파일(js/api 의 import, 학습지 화면, 바깥 페이지)을 「같은 새 값」 하나로 맞춰요.
 *      판 번호는 「새 판이 나왔다」를 교실 화면이 알아채는 데 쓰여요. 서비스 워커(sw.js)는 등록할 때 APP_V 를 받아 써요.
 *   ② 내용 지문: index.html 의 <script src>·<link href> 가 가리키는 파일은 ?v= 뒤에 판 번호 대신 「그 파일 내용의 지문」(h + sha1 앞 8글자)을 적어요.
 *      → 한 줄만 고쳐 올려도 교실 기기는 「바뀐 파일만」 다시 받아요(주소가 그대로인 파일은 보관본을 그대로 써요).
 *      자기 주소에서 번호를 읽어 다른 파일을 부르는 파일(document.currentScript · import.meta.url · script[src*=…] 를 쓰는 파일)은
 *      지문을 붙이면 딸린 파일이 옛것으로 남을 수 있어서 판 번호를 그대로 붙여요.
 *   ③ 지문표: asset-map.json 에 상황판이 받는 모든 코드·그림·글꼴의 지문을 적어요. 서비스 워커가 이 표로
 *      「코드가 실행 중에 ?v=판번호 로 부르는 그림·코드」도 내용이 같으면 다시 받지 않아요. --check 는 이 표로 「고쳤는데 번호를 안 올린 파일」을 찾아요.
 *
 * 쓰는 법(weather 폴더에서):
 *   node tools/bump-version.mjs            → 오늘 날짜-다음 번호(예: 20261205-138)로 올리기 + 지문·지문표 새로 쓰기
 *   node tools/bump-version.mjs 20261206-1 → 이 값으로 맞추기
 *   node tools/bump-version.mjs --check    → 고치지 않고 보기만: 번호가 섞였는지 · 지문이 지금 파일 내용과 같은지 · 지문표가 맞는지(틀리면 종료 코드 1)
 *                                            자동 시험(weather/test/bump/bump.test.mjs → node tools/run-tests.mjs)이 이것을 돌려요.
 *   node tools/bump-version.mjs --admin    → 폰 관리자 앱(admin/index.html · admin/sw.js VER)도 함께
 *   node tools/bump-version.mjs --hub      → 「지구별 LAB 통합 관리」(../hub/ index.html ?v= · sw.js VER · js/ver.js HUB_V)만, 허브 자기 번호로(--check 도 같이)
 * 상황판 밖에서 상황판 파일을 불러 쓰는 페이지(OUTER, 예: 글자 짝꿍 단독 앱 ../hangul/index.html)는
 *   「../weather/…?v=번호」 줄만 같은 판 번호로 올리고 --check 에도 넣어요(그 페이지 자기 파일 번호 hg… 는 건드리지 않아요).
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const CHECK = args.includes('--check'), ADMIN = args.includes('--admin'), HUB = args.includes('--hub');
const given = args.find(a => /^\d{8}-\d+$/.test(a));
const bad = args.find(a => !a.startsWith('--') && a !== given);
if (bad) { console.error('번호는 20261205-138 모양이어야 해요: ' + bad); process.exit(2); }

const INDEX = 'index.html', MAP = 'asset-map.json';
const FILES = [INDEX, 'js/api/weather-data.js', 'js/api/weather-data-bridge.js', 'worksheet/worksheet.html'];
if (ADMIN) FILES.push('admin/index.html', 'admin/sw.js');
if (HUB) FILES.splice(0, FILES.length, '../hub/index.html', '../hub/sw.js', '../hub/js/ver.js');   // 허브는 상황판과 번호가 따로예요
const V_ANY = String.raw`(?:\d{8}-\d+|h[0-9a-f]{8})`;                 // 판 번호 또는 내용 지문
const RE_Q = HUB ? /\?v=\d{8}-\d+/g : new RegExp(String.raw`\?v=` + V_ANY, 'g');
const RE_REF = new RegExp(String.raw`((?:src|href)=["'])([^"'?#\s]+)\?v=(` + V_ANY + ')', 'g');   // index.html 의 파일 연결 줄
const RE_APP = /(window\.(?:APP_V|HUB_V)\s*=\s*)(['"])\d{8}-\d+\2/g;
const RE_VER = /(\bvar VER\s*=\s*)(['"])\d{8}-\d+\2/g;   // admin/sw.js
const OUTER = ['../hangul/index.html', '../special/index.html', '../tray/index.html', '../timetable/index.html', '../calendar/index.html', '../calendar/print.html'];                     // 상황판 엔진을 같이 쓰는 바깥 페이지: ../weather/ 줄만
const RE_OUT = /(\.\.\/weather\/[^"'\s?#]+\?v=)\d{8}-\d+/g;
// 지문을 붙일 수 있는 파일 종류(서비스 워커 sw.js 의 FIRST 와 같아요) · 지문표에서 빼는 폴더(화면이 받지 않는 것 · 자기 워커가 따로 있는 관리자 앱)
const HASHABLE = /\.(?:css|m?js|png|jpe?g|webp|gif|svg|ico|woff2?)$/i;
const MAP_SKIP = new Set(['test', 'tools', 'docs', 'notices-backend', 'mockup', 'admin', 'devnotes', 'node_modules']);
const SELF_URL = /document\.currentScript|\.currentScript\b|import\.meta\.url|script\[src[*^$~|]?=/;   // 자기 주소에서 번호를 읽을 수 있는 파일 → 판 번호 그대로

const sha8 = (buf) => createHash('sha1').update(buf).digest('hex').slice(0, 8);
const read = (f) => readFileSync(join(ROOT, f));
/** index.html 이 가리키는 파일에 붙일 것: 'h지문' 또는 null(판 번호를 붙여요) */
function markFor(ref) {
  if (/^(?:[a-z]+:|\/\/|\/|\.\.\/)/i.test(ref) || !HASHABLE.test(ref)) return null;
  const p = posix.normalize(ref);
  if (p.startsWith('..') || !existsSync(join(ROOT, p))) return null;
  const buf = read(p);
  if (/\.m?js$/i.test(p) && SELF_URL.test(buf.toString('utf8'))) return null;
  return 'h' + sha8(buf);
}
function walk(dir, out) {
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const rel = dir ? dir + '/' + e.name : e.name;
    if (e.isDirectory()) { if (!(dir === '' && MAP_SKIP.has(e.name)) && e.name !== 'node_modules' && !e.name.startsWith('.')) walk(rel, out); continue; }
    if (e.isFile() && HASHABLE.test(e.name) && !(dir === '' && e.name === 'sw.js')) out.push(rel);
  }
  return out;
}
function buildMap() { const files = {}; for (const f of walk('', []).sort()) files[f] = sha8(read(f)); return files; }
function mapText(v, files) {
  const keys = Object.keys(files);
  return '{\n"_": "상황판 파일 지문표 — 손으로 고치지 않아요. weather 폴더에서 node tools/bump-version.mjs 가 새로 써요(sw.js 가 읽어요).",\n"v": ' + JSON.stringify(v) + ',\n"n": ' + keys.length + ',\n"files": {\n' +
    keys.map(k => JSON.stringify(k) + ': ' + JSON.stringify(files[k])).join(',\n') + '\n}\n}\n';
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
  const list = [...seen].sort(), probs = [];
  console.log(list.length <= 1 ? '번호가 하나로 맞아요: ' + (list[0] || '(없음)') : '번호가 ' + list.length + '가지로 섞여 있어요: ' + list.join(', '));
  if (list.length > 1) probs.push('판 번호가 섞여 있어요');
  if (!HUB && texts[INDEX] != null) {
    const html = texts[INDEX], app = (/window\.APP_V\s*=\s*['"](\d{8}-\d+)['"]/.exec(html) || [])[1] || '';
    const refs = [...html.matchAll(RE_REF)], hashed = refs.filter(m => m[3][0] === 'h');
    const hasMap = existsSync(join(ROOT, MAP));
    if (!hasMap && !hashed.length) console.log('내용 지문: 아직 쓰지 않아요(node tools/bump-version.mjs 를 한 번 돌리면 index.html 에 지문이 붙고 ' + MAP + ' 이 생겨요).');
    else {
      // ㄱ. index.html 의 지문이 지금 파일 내용과 같은가
      const stale = [];
      for (const m of refs) { const want = markFor(m[2]) || app; if (m[3] !== want) stale.push(m[2] + '  (적힌 값 ' + m[3] + ' → 지금 ' + want + ')'); }
      if (stale.length) probs.push('index.html 에 적힌 번호·지문이 지금 파일과 달라요 ' + stale.length + '곳:\n    ' + [...new Set(stale)].slice(0, 12).join('\n    ') + (stale.length > 12 ? '\n    …' : ''));
      else console.log('index.html 지문이 파일 내용과 같아요: ' + hashed.length + '곳(판 번호 그대로 ' + (refs.length - hashed.length) + '곳)');
      // ㄴ. 지문표가 지금 파일과 같은가
      if (!hasMap) probs.push(MAP + ' 이 없어요');
      else {
        let j = null; try { j = JSON.parse(readFileSync(join(ROOT, MAP), 'utf8')); } catch (e) {}
        if (!j || !j.files) probs.push(MAP + ' 을 읽을 수 없어요');
        else {
          const now = buildMap(), diff = [];
          for (const k of Object.keys(now)) { if (!(k in j.files)) diff.push('새 파일 ' + k); else if (j.files[k] !== now[k]) diff.push('바뀜 ' + k); }
          for (const k of Object.keys(j.files)) if (!(k in now)) diff.push('없어짐 ' + k);
          if (j.v !== app) probs.push(MAP + ' 의 판 번호(' + j.v + ')가 APP_V(' + app + ')와 달라요');
          if (diff.length) probs.push('번호를 올린 뒤에 바뀐 파일이 ' + diff.length + '개 있어요:\n    ' + diff.slice(0, 12).join('\n    ') + (diff.length > 12 ? '\n    …' : ''));
          if (j.v === app && !diff.length) console.log('지문표가 파일과 같아요: ' + Object.keys(now).length + '개');
        }
      }
    }
  }
  if (probs.length) { console.log('\n고칠 것:\n  · ' + probs.join('\n  · ') + '\n→ weather 폴더에서  node tools/bump-version.mjs  를 돌린 뒤 같이 올려 주세요(안 올리면 교실 기기가 옛 파일을 계속 써요).'); }
  process.exit(probs.length ? 1 : 0);
}
function today() { // 한국 시간 날짜
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}
let next = given;
if (!next) {
  const cur = /window\.(?:APP_V|HUB_V)\s*=\s*['"](\d{8})-(\d+)['"]/.exec(texts[HUB ? '../hub/js/ver.js' : INDEX] || '');
  let n = 0; for (const v of seen) n = Math.max(n, +v.split('-')[1]);   // 번호는 날짜가 바뀌어도 이어 가요(옛 판과 크기 비교가 쉬워요)
  if (cur) n = Math.max(n, +cur[2]);
  next = today() + '-' + (n + 1);
}
let total = 0;
const order = Object.keys(texts).filter(f => f !== INDEX);          // 다른 파일을 먼저 고쳐 쓴 뒤(그 내용의 지문이 index.html 에 들어가요)
for (const f of order) {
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
if (!HUB && texts[INDEX] != null) {
  let c = 0, h = 0;
  const out = texts[INDEX]
    .replace(RE_REF, (m, a, ref) => { const mark = markFor(ref); if (mark) h++; else c++; return a + ref + '?v\u0000' + (mark || next); })   // 파일 연결 줄: 지문(붙일 수 없으면 판 번호)
    .replace(RE_Q, () => { c++; return '?v=' + next; })                                                                                    // 그 밖의 ?v= 는 판 번호
    .replace(/\?v\u0000/g, '?v=')
    .replace(RE_APP, (m, a, q) => { c++; return a + q + next + q; });
  if (out !== texts[INDEX]) writeFileSync(join(ROOT, INDEX), out);
  console.log(String(c + h).padStart(4) + '곳  ' + INDEX + ' (내용 지문 ' + h + '곳 · 판 번호 ' + c + '곳)');
  total += c + h;
  const files = buildMap();
  writeFileSync(join(ROOT, MAP), mapText(next, files));
  console.log(String(Object.keys(files).length).padStart(4) + '개  ' + MAP + ' (지문표)');
}
console.log('→ ' + next + ' (모두 ' + total + '곳)');
