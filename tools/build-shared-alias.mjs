#!/usr/bin/env node
/* 새 학교들이 같이 쓰는 급식 그림 표 만들기 — tray/data/shared/photo-names.json · photo-alias.json
 * 쓰는 법(저장소 뿌리에서):  node tools/build-shared-alias.mjs [--check]
 * 새 학교(주소 하나로 연결한 학교·시범학교)의 급식판은 ① tray/photos_shared 그림 ② 정문 오린 그림(photos_food) ③ 이 별칭표 순서로 찾아요(tray/js/core.js resolvePhoto).
 * 정문과 배봉초는 이 표를 읽지 않아요. 배봉초 급식 사진도 쓰지 않아요(배봉초 전용).
 * 표에 들어가는 이름
 *   ① 사람이 정한 photo-alias-manual.json
 *   ② 우리가 아는 메뉴 이름(tray/data 의 나이스 메뉴, 10개 학교 표본, seen-menus.json) 가운데 tools/menu-match.mjs 가 「같음·비슷함」으로 판정한 것(「확인 필요」는 넣지 않음)
 *   ③ ①·②와 그림 이름마다 앞에 「친환경·한우·수제…」가 붙은 이름 → 처음 보는 학교의 이름도 저절로 이어져요 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildCatalog, matchMenu } from './menu-match.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = createRequire(import.meta.url)(path.join(root, 'tray/js/core.js'));
const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const DIR = 'tray/data/shared/', han = (s) => String(s).replace(/[^가-힣]/g, '');
export const PRE = ['친환경', '무항생제', '유기농', '국내산', '한우', '한돈', '수제'];

export function buildShared() {
  const names = fs.readdirSync(path.join(root, 'tray/photos_shared')).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5).normalize('NFC')).sort();
  const own = new Set(names), food = new Set(rd('photos_food.json')), man = rd(DIR + 'photo-alias-manual.json'), not = new Set(man.not);
  const has = (n) => own.has(n) || food.has(n), aliases = {};
  const put = (n, t) => { const k = han(n); if (k && !has(k) && !not.has(k) && !aliases[k]) aliases[k] = t; };
  for (const t of Object.keys(man.aliases)) for (const n of man.aliases[t]) { if (!has(t)) continue; if (aliases[han(n)] && aliases[han(n)] !== t) throw new Error('두 그림에 적힌 이름: ' + n); put(n, t); }
  const ix = rd('tray/data/meal-photo-index.json'), menus = Object.fromEntries(Object.entries(ix.menus).filter(([n]) => food.has(n)));
  for (const n of names) menus[n] = { photos: [{ status: 'ok' }] };
  const cat = buildCatalog({ menus, aliases: ix.aliases });
  const seen = new Set(rd(DIR + 'seen-menus.json'));
  for (const s of ['jeongmun', 'baebong']) { const m = rd(`tray/data/${s}/neis-menus.json`).menus; for (const d in m) for (const x of m[d]) seen.add(C.clean(x)); }
  for (const l of fs.readFileSync(path.join(root, 'tools/data/menu-sample-10schools.txt'), 'utf8').split('\n')) if (/^\d{4} /.test(l)) for (const x of l.slice(5).split('|')) seen.add(C.clean(x));
  for (const n of [...seen].sort()) { const k = han(n); if (!k || k.startsWith('우유')) continue; const m = matchMenu(k, cat); if ((m.tier === 'exact' || m.tier === 'similar') && has(m.target)) put(k, m.target); }
  for (const [n, t] of [...names, ...food].map((n) => [n, n]).concat(Object.entries(aliases))) for (const p of PRE) put(p + n, t);
  return { names, aliases: Object.fromEntries(Object.keys(aliases).sort().map((k) => [k, aliases[k]])) };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = buildShared(), out = { 'photo-names.json': JSON.stringify(r.names) + '\n', 'photo-alias.json': JSON.stringify({ version: 1, about: 'tools/build-shared-alias.mjs 가 만들어요. 직접 고치지 마세요.', aliases: r.aliases }, null, 0) + '\n' };
  for (const [f, t] of Object.entries(out)) {
    const p = path.join(root, DIR + f);
    if (process.argv.includes('--check')) { if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== t) { console.error(f + ' 이 새로 만든 것과 달라요. node tools/build-shared-alias.mjs 를 돌리세요.'); process.exit(1); } } else fs.writeFileSync(p, t);
  }
  console.log(`그림 ${r.names.length}장, 별칭 ${Object.keys(r.aliases).length}개`);
}
