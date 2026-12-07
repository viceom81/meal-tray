#!/usr/bin/env node
/* 「새로 그려야 할 메뉴」 작업 목록 만들기 — tray/data/menu-draw-worklist.json + docs/menu-draw-worklist.md 의 목록 부분
 * 쓰는 법(저장소 뿌리에서):  node tools/build-draw-worklist.mjs [--from 20260101] [--to 20261207] [--check]
 * 자료: 정문 tray/data/jeongmun/neis-menus.json(2025-12-01~2026-12-07, 나이스 중식 메뉴 이름) + 배봉 tray/data/baebong/neis-menus.json
 *       정문 그림 창고 tray/data/meal-photo-index.json(103종, 별칭 포함)
 * 규칙: 두 학교 메뉴를 합침(배봉 이름이 정문 이름과 「정확히 같음/비슷함」이면 정문 이름 하나로 셈) → 창고 그림과 tools/menu-match.mjs 규칙으로 맞춤
 *       정확·비슷 = 이미 그림 있음(목록에서 뺌) / 새로 그려야 함(tier new, 확실) / 확인 필요(tier check, 사람이 보고 같다고 하면 그리지 않음)
 * 순서: 새로 그릴 것(new)만 등장 횟수 많은 순(같으면 음식 종류 순서·이름 순) → 상위 100/200/300 선 → 묶음(음식 종류별 8~10개, 8개 미만 꼬리는 이웃 종류와 「혼합」 묶음).
 *       시험 묶음 T0 = 후식·과일 상위 10개(과일 10장 먼저 시험). 학생·교사 개인정보와 무관한 공개 급식 메뉴 이름만 씀. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalog, matchMenu, normalizeMenu, keyOf, categoryOf, CATEGORIES } from './menu-match.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const FROM = arg('--from', '20260101'), TO = arg('--to', '20261207');
const CUTS = [100, 200, 300];
const DROP = new Set(['우유']);

function tally(menus) {
  const f = new Map(); let days = 0;
  Object.keys(menus).sort().forEach(d => { if (d < FROM || d > TO) return; days++;
    menus[d].forEach(raw => normalizeMenu(raw).forEach(n => { const k = keyOf(n); if (k && !DROP.has(k)) f.set(k, (f.get(k) || 0) + 1); })); });
  return { f, days, total: [...f.values()].reduce((a, b) => a + b, 0) };
}
const mk = names => buildCatalog({ menus: Object.fromEntries(names.map(n => [n, { photos: [{ status: 'ok' }] }])) });
const KOR = CATEGORIES.reduce((o, c, i) => (o[c] = i, o), {});
const SHORT = { '국·찌개': '국찌개', '밥': '밥', '면': '면', '튀김·전': '튀김전', '구이·고기': '구이고기', '반찬(볶음·조림·무침 등)': '반찬', '샐러드': '샐러드', '김치·나물': '김치나물', '소스·양념': '소스양념', '후식·과일': '과일후식', '음료·간식': '음료간식', '빵·샌드위치': '빵' };

export function build() {
  const J = rd('tray/data/jeongmun/neis-menus.json').menus, B = rd('tray/data/baebong/neis-menus.json').menus;
  const photoCat = buildCatalog(rd('tray/data/meal-photo-index.json'));
  const a = tally(J), b = tally(B);
  const ba = new Map(); const catJ = mk([...a.f.keys()]);
  for (const [n, c] of b.f) ba.set(n, { c, ...matchMenu(n, catJ) });
  const rec = new Map();   // 합친 이름 → {jm, bb, check같은후보}
  for (const [n, c] of a.f) rec.set(n, { jm: c, bb: 0, near: null });
  for (const [n, v] of ba) {
    if (v.tier === 'exact' || v.tier === 'similar') rec.get(v.target).bb += v.c;
    else rec.set(n, { jm: 0, bb: v.c, near: v.tier === 'check' ? v.target : null });
  }
  const total = [...rec.values()].reduce((s, r) => s + r.jm + r.bb, 0);
  const rows = [...rec.entries()].map(([name, r]) => ({ name, ...r, count: r.jm + r.bb, category: categoryOf(name), ...matchMenu(name, photoCat) }));
  const covered = rows.filter(r => r.tier === 'exact' || r.tier === 'similar');
  const sortFn = (x, y) => y.count - x.count || KOR[x.category] - KOR[y.category] || (x.name < y.name ? -1 : 1);
  const fresh = rows.filter(r => r.tier === 'new').sort(sortFn), check = rows.filter(r => r.tier === 'check').sort(sortFn);
  const coveredCount = covered.reduce((s, r) => s + r.count, 0);
  fresh.forEach((r, i) => { r.rank = i + 1; r.wave = r.rank <= 100 ? 1 : r.rank <= 200 ? 2 : r.rank <= 300 ? 3 : 4; });
  // 묶음: 시험 T0(과일 상위 10) → 파도(1~4)마다 음식 종류별로 8~10개(남는 꼬리는 균등 분배, 10 넘지 않음)
  const batches = [];
  const test = fresh.filter(r => r.category === '후식·과일').slice(0, 10);
  test.forEach(r => { r.wave = 0; });
  batches.push({ id: 'T0', wave: 0, category: '후식·과일', note: '시험: 과일 10장 먼저', names: test.map(r => r.name) });
  const chunkBalanced = (l, push) => { const k = Math.ceil(l.length / 10), base = Math.floor(l.length / k), extra = l.length % k; let at = 0;
    for (let i = 0; i < k; i++) { const sz = base + (i < extra ? 1 : 0); push(l.slice(at, at + sz)); at += sz; } };
  for (let w = 1; w <= 4; w++) {
    const inW = fresh.filter(r => r.wave === w);
    let seq = 0; const pool = [];
    const add = (c, part) => batches.push({ id: 'W' + w + '-' + String(++seq).padStart(2, '0'), wave: w, category: c, names: part.map(r => r.name) });
    CATEGORIES.forEach(c => {   // 음식 종류별: 10개씩 끊고, 8개 미만 꼬리는 「혼합」 풀로(종류 순서 그대로 이어 붙임)
      const l = inW.filter(r => r.category === c); let at = 0;
      while (l.length - at >= 8) { const sz = Math.min(10, l.length - at); add(c, l.slice(at, at + sz)); at += sz; }
      pool.push(...l.slice(at));
    });
    if (pool.length) chunkBalanced(pool, part => { const cs = [...new Set(part.map(r => r.category))]; add(cs.length === 1 ? cs[0] : '혼합(' + cs.map(x => SHORT[x]).join('·') + ')', part); });
  }
  const bOf = {}; batches.forEach(bt => bt.names.forEach(n => { bOf[n] = bt.id; }));
  const item = (r, tier) => ({ rank: tier === 'new' ? r.rank : null, name: r.name, category: r.category, count: r.count, jeongmun: r.jm, baebong: r.bb,
    schools: r.jm && r.bb ? '정문+배봉' : r.jm ? '정문' : '배봉', tier, batch: tier === 'new' ? bOf[r.name] : null, wave: tier === 'new' ? r.wave : null,
    candidate: tier === 'check' ? r.target : null, rule: tier === 'check' ? r.rule : null, nearJeongmun: r.near || null, status: 'todo', file: r.name + '.webp' });
  const items = fresh.map(r => item(r, 'new')).concat(check.map(r => item(r, 'check')));
  const cum = N => fresh.slice(0, N).reduce((s, r) => s + r.count, 0);
  const stats = {
    period: { from: FROM, to: TO }, jeongmunDays: a.days, baebongDays: b.days, unionMenus: rec.size, unionAppearances: total,
    alreadyHave: { menus: covered.length, appearances: coveredCount, share: +(coveredCount / total).toFixed(3) },
    new: { menus: fresh.length, appearances: fresh.reduce((s, r) => s + r.count, 0) }, check: { menus: check.length, appearances: check.reduce((s, r) => s + r.count, 0) },
    cuts: CUTS.map(N => ({ top: N, newAppearances: cum(N), shareOfNew: +(cum(N) / fresh.reduce((s, r) => s + r.count, 0)).toFixed(3), shareOfAllWithStock: +((coveredCount + cum(N)) / total).toFixed(3) }))
  };
  const json = { version: 1, about: '새로 그려야 할 급식 메뉴 작업 목록(정문+배봉 합집합). 도구 tools/build-draw-worklist.mjs 로 만든 것 — status 는 그림을 만들면 todo→drawn→checked→added 로 바꿔요(도구를 다시 돌리면 status 가 todo 로 돌아가니, 그리기를 시작한 뒤에는 도구 대신 직접 고치세요). tier new=확실히 새 그림 / check=창고 그림과 같은지 사람이 판단(같다면 그리지 않음).',
    stats, batches, items };
  return { json, fresh, check, batches, stats };
}

function mdList({ fresh, check, batches, stats }) {
  const o = [];
  const S = stats, pc = x => (100 * x).toFixed(1) + '%';
  o.push(`### 규모(2026-01-01~12-07 정문+배봉 합집합)`, '',
    `- 합집합 메뉴 ${S.unionMenus}종, 등장 ${S.unionAppearances}번 (정문 ${S.jeongmunDays}일 · 배봉 ${S.baebongDays}일)`,
    `- 창고에 그림이 이미 있음(정확+비슷): ${S.alreadyHave.menus}종 · 등장의 ${pc(S.alreadyHave.share)}`,
    `- **새로 그릴 것(확실) ${S.new.menus}종** · 등장 ${S.new.appearances}번 / 확인 필요 ${S.check.menus}종(등장 ${S.check.appearances}번, 아래 따로 — 같다고 판단되면 그리지 않음)`, '',
    '| 상위 N종까지 그리면 | 「새로 그릴 것」 등장의 | 창고+새 그림이 덮는 전체 등장 |', '|---|---|---|');
  S.cuts.forEach(c => o.push(`| ${c.top}종 | ${pc(c.shareOfNew)} | ${pc(c.shareOfAllWithStock)} |`));
  o.push('', '선 표시: 파도 1 = 1~100위, 파도 2 = 101~200위, 파도 3 = 201~300위, 파도 4 = 301위~끝. 시험 묶음 T0 는 파도와 별개로 「후식·과일」 중 많이 나오는 10종(그 가운데 일부는 전체 순위가 낮을 수 있음).', '');
  o.push('### 묶음 한눈에', '', '| 묶음 | 음식 종류 | 개수 | 순위 범위 |', '|---|---|---|---|');
  const rk = {}; fresh.forEach(r => { rk[r.name] = r.rank; });
  batches.forEach(bt => { const rs = bt.names.map(n => rk[n]); o.push(`| ${bt.id} | ${bt.category} | ${bt.names.length} | ${Math.min(...rs)}~${Math.max(...rs)}위 |`); });
  o.push('', '### 묶음별 메뉴(등장 횟수 · 학교)', '');
  const by = {}; fresh.forEach(r => { by[r.name] = r; });
  let wave = null;
  batches.forEach(bt => {
    if (bt.wave !== wave) { wave = bt.wave; o.push(bt.wave === 0 ? '## 시험' : `## 파도 ${bt.wave} (${[ '', '1~100위', '101~200위', '201~300위', '301위~' ][bt.wave]})`, ''); }
    o.push(`**${bt.id} · ${bt.category}** ${bt.note ? '— ' + bt.note : ''}`, '');
    bt.names.forEach(n => { const r = by[n]; o.push(`- [ ] ${r.rank}. ${n} (${r.count}회 · ${r.jm && r.bb ? '정문 ' + r.jm + ' 배봉 ' + r.bb : r.jm ? '정문 ' + r.jm : '배봉 ' + r.bb})`); });
    o.push('');
  });
  o.push('## 확인 필요(그리기 전에 사람이 판단)', '', '창고 그림이 있는 비슷한 메뉴예요. 같은 그림을 써도 되면 별칭표에 넣고 그리지 않아요(`tray/data/meal-photo-index.json` aliases / 배봉 `photo-alias.json`).', '',
    '| 메뉴 | 횟수 | 후보 그림 | 규칙 |', '|---|---|---|---|');
  check.forEach(r => o.push(`| ${r.name} | ${r.count} | ${r.target} | ${r.rule} |`));
  o.push('');
  return o.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const res = build();
  const jf = path.join(root, 'tray/data/menu-draw-worklist.json'), mf = path.join(root, 'docs/menu-draw-worklist.md');
  const jtext = JSON.stringify(res.json, null, 1) + '\n';
  const B0 = '<!-- LIST:BEGIN (tools/build-draw-worklist.mjs 가 만든 부분 — 직접 고치지 마세요) -->', E0 = '<!-- LIST:END -->';
  const md = fs.existsSync(mf) ? fs.readFileSync(mf, 'utf8') : '';
  let mtext;
  if (md.includes(B0) && md.includes(E0)) mtext = md.slice(0, md.indexOf(B0)) + B0 + '\n' + mdList(res) + E0 + md.slice(md.indexOf(E0) + E0.length);
  else mtext = md + '\n' + B0 + '\n' + mdList(res) + E0 + '\n';
  if (process.argv.includes('--check')) {
    const ok = fs.existsSync(jf) && fs.readFileSync(jf, 'utf8') === jtext && md === mtext;
    console.log(ok ? '같음' : '다름'); process.exit(ok ? 0 : 1);
  }
  fs.writeFileSync(jf, jtext); fs.writeFileSync(mf, mtext);
  console.log(JSON.stringify(res.stats, null, 1));
  console.log('묶음 ' + res.batches.length + '개, 상위 10:', res.fresh.slice(0, 10).map(r => r.name + ' ' + r.count).join(', '));
}
