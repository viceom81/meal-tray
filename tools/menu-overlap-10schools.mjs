// 10개 학교 급식 표본 메뉴 겹침 계산 (정규화·맞춤 규칙은 tools/menu-match.mjs 와 동일)
// 사용: node tools/menu-overlap-10schools.mjs > /tmp/out.json  (입력: tools/data/menu-sample-10schools.txt)
import fs from 'node:fs';
import { buildCatalog, matchMenu, normalizeMenu, keyOf } from './menu-match.mjs';
const here = new URL('.', import.meta.url).pathname;
const IDX = JSON.parse(fs.readFileSync(here + '../tray/data/meal-photo-index.json', 'utf8'));
const photoCat = buildCatalog(IDX);
const DROP = new Set(['우유']);
const S = {}; let cur = null;
for (const line of fs.readFileSync(here + 'data/menu-sample-10schools.txt', 'utf8').split('\n')) {
  if (!line || line.startsWith('# ')) continue;
  if (line.startsWith('#')) { cur = line.slice(1).split(' ')[0]; S[cur] = {}; continue; }
  const i = line.indexOf(' '); S[cur][line.slice(0, i)] = line.slice(i + 1).split('|');
}
const names = Object.keys(S);
function tally(school) {
  const f = new Map(); let days = 0;
  for (const d of Object.keys(S[school])) { days++;
    for (const raw of S[school][d]) for (const n of normalizeMenu(raw)) { const k = keyOf(n); if (!k || DROP.has(k)) continue; f.set(k, (f.get(k) || 0) + 1); } }
  return { f, days, total: [...f.values()].reduce((a, b) => a + b, 0) };
}
const mk = list => buildCatalog({ menus: Object.fromEntries(list.map(n => [n, { photos: [{ status: 'ok' }] }])) });
const PM = new Map(); const ptier = k => { if (!PM.has(k)) PM.set(k, matchMenu(k, photoCat).tier); return PM.get(k); };
const T = Object.fromEntries(names.map(n => [n, tally(n)]));
const pct = (x, y) => y ? +(100 * x / y).toFixed(1) : 0;
function cmp(a, b) { // a 의 메뉴를 b 목록에 맞춤
  const cat = mk([...T[b].f.keys()]); const c = { exact: [0, 0], similar: [0, 0], check: [0, 0], new: [0, 0] };
  for (const [n, cnt] of T[a].f) { const r = matchMenu(n, cat); c[r.tier][0]++; c[r.tier][1] += cnt; }
  const hit = c.exact[0] + c.similar[0], hitC = c.exact[1] + c.similar[1];
  return { ...c, types: T[a].f.size, total: T[a].total, hitPct: pct(hit, T[a].f.size), hitCntPct: pct(hitC, T[a].total), hitCheckPct: pct(hit + c.check[0], T[a].f.size) };
}
const per = names.map(n => ({ school: n, days: T[n].days, types: T[n].f.size, total: T[n].total,
  toJeongmun: n === '정문' ? null : cmp(n, '정문'), fromJeongmun: n === '정문' ? null : cmp('정문', n) }));
// 합집합 증가 곡선: 학교를 순서대로 더하며 (정확·비슷이면 합치고, 확인필요·새것은 따로 센다 = 상한)
function curve(order) {
  const U = new Map(); const out = [];
  for (const n of order) {
    const cat = mk([...U.keys()]);
    for (const [k, c] of T[n].f) { if (U.size) { const r = matchMenu(k, cat); if (r.tier === 'exact' || r.tier === 'similar') { U.set(r.target, (U.get(r.target) || 0) + c); continue; } } U.set(k, (U.get(k) || 0) + c); }
    const pc = [...U.keys()].map(ptier);
    const cnt = t => pc.filter(x => x === t).length;
    const total = [...U.values()].reduce((a, b) => a + b, 0);
    let covered = 0; for (const [k, c] of U) { const t = ptier(k); if (t === 'exact' || t === 'similar') covered += c; }
    out.push({ added: n, schools: out.length + 1, union: U.size, total, photoHave: cnt('exact') + cnt('similar'), photoCheck: cnt('check'), photoNew: cnt('new'), coveredPct: pct(covered, total) });
  }
  return out;
}
const fixed = curve(['정문', '배봉초', ...names.filter(n => n !== '정문' && n !== '배봉초')]);
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const R = 6, acc = names.map(() => ({ union: 0, photoNew: 0 }));
for (let r = 0; r < R; r++) { const o = [...names].sort(() => rnd() - .5); curve(o).forEach((x, i) => { acc[i].union += x.union / R; acc[i].photoNew += x.photoNew / R; }); }
const random = acc.map((x, i) => ({ schools: i + 1, union: +x.union.toFixed(1), photoNew: +x.photoNew.toFixed(1) }));
// 학교 간 쌍 겹침(정확+비슷, 종류 기준 %)
const matrix = names.map(a => names.map(b => a === b ? 100 : cmp(a, b).hitPct));
console.log(JSON.stringify({ photoCatalogSize: photoCat.menus.length, per, fixed, random, matrix, names }, null, 1));
