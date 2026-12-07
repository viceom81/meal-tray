#!/usr/bin/env node
/* rename-by-order.mjs — 제미나이가 준 `Gemini_Generated_Image_*.png` 를 받은 시각 순서대로 메뉴 이름으로 바꿔요.
 *
 * 쓰는 법(기본은 시험 실행 = 아무것도 안 바꿔요):
 *   node tools/rename-by-order.mjs --bundle 3                 # 시험 실행: 어떻게 바뀔지 표로만 보여줘요
 *   node tools/rename-by-order.mjs --bundle 3 --apply         # 실제로 이름 바꾸기 + 변경 기록 JSON 남기기
 * 옵션: --dir <그림 폴더>  --csv <메뉴_목록.csv>  --log <기록 JSON 경로>
 *
 * 안전장치
 *  - Gemini_Generated_Image_*.png 가 아닌 파일(이미 이름 붙은 그림 등)은 건드리지 않아요.
 *  - 그림 장수가 그 묶음의 「대기」 메뉴 수와 다르면 아무것도 바꾸지 않고 멈춰요(종료 코드 2).
 *  - 바꿀 이름이 폴더에 이미 있으면(또는 계획 안에서 겹치면) 아무것도 바꾸지 않고 멈춰요(종료 코드 3). 덮어쓰지 않아요.
 *  - 메뉴 이름은 한글만(기존 파일명 규칙: 띄어쓰기·숫자·기호 없음)이어야 해요. 아니면 멈춰요(종료 코드 4).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_DIR = 'H:\\내 드라이브\\10. 정문상황판\\급식 사진\\새로_넣기';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_CSV = path.join(HERE, '..', 'docs', 'menu-prompts', '메뉴_목록.csv');
const SRC = /^Gemini_Generated_Image_.+\.png$/i;
const NAME_OK = /^[가-힣]+$/;

export class RenameError extends Error {
  constructor(code, msg) { super(msg); this.code = code; }
}

export function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(x => x !== '')) rows.push(row); row = []; }
    else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); if (row.some(x => x !== '')) rows.push(row); }
  const head = rows.shift() || [];
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

/** 묶음의 「대기」 메뉴를 번호 순서로 */
export function bundleMenus(csvRows, bundle) {
  return csvRows.filter(r => r['묶음 번호'] === String(bundle) && r['상태'] === '대기')
    .sort((a, b) => Number(a['번호']) - Number(b['번호'])).map(r => r['메뉴 이름']);
}

/** 계획을 세워요. 문제가 있으면 RenameError. 아무것도 바꾸지 않아요. */
export function plan({ dir, csvRows, bundle }) {
  const menus = bundleMenus(csvRows, bundle);
  if (!menus.length) throw new RenameError(2, `묶음 ${bundle} 에 대기 중인 메뉴가 없어요(번호를 확인하세요).`);
  const bad = menus.filter(m => !NAME_OK.test(m));
  if (bad.length) throw new RenameError(4, `한글만이 아닌 메뉴 이름이 있어요: ${bad.join(', ')}`);
  const all = fs.readdirSync(dir);
  const files = all.filter(f => SRC.test(f)).map(f => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
    .sort((a, b) => a.t - b.t || (a.f < b.f ? -1 : 1));
  if (files.length !== menus.length) {
    throw new RenameError(2, `장수가 달라요: Gemini_Generated_Image_*.png ${files.length}장, 묶음 ${bundle} 메뉴 ${menus.length}개. 아무것도 바꾸지 않았어요.`);
  }
  const lower = new Set(all.map(f => f.toLowerCase()));
  const seen = new Set(); const conflicts = [];
  const items = files.map((x, i) => {
    const to = menus[i] + '.png';
    if (lower.has(to.toLowerCase()) || seen.has(to.toLowerCase())) conflicts.push(to);
    seen.add(to.toLowerCase());
    return { order: i + 1, from: x.f, to, mtime: new Date(x.t).toISOString() };
  });
  if (conflicts.length) throw new RenameError(3, `이미 있는 이름이라 덮어쓰지 않고 멈췄어요: ${conflicts.join(', ')}`);
  return { bundle: Number(bundle), items };
}

/** 실제 이름 바꾸기. 바꾸기 직전에 한 번 더 존재 확인. 기록 객체를 돌려줘요. */
export function apply({ dir, p, logPath, now = new Date() }) {
  const done = [];
  try {
    for (const it of p.items) {
      const dest = path.join(dir, it.to);
      if (fs.existsSync(dest)) throw new RenameError(3, `바꾸기 직전에 ${it.to} 가 생겨서 멈췄어요.`);
      fs.renameSync(path.join(dir, it.from), dest);
      done.push(it);
    }
  } finally {
    const log = { appliedAt: now.toISOString(), dir, bundle: p.bundle, count: done.length, planned: p.items.length, items: done };
    if (logPath) fs.writeFileSync(logPath, JSON.stringify(log, null, 2), 'utf8');
  }
  return done;
}

function parseArgs(argv) {
  const o = { apply: false, dir: DEFAULT_DIR, csv: DEFAULT_CSV, bundle: null, log: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--apply') o.apply = true;
    else if (a === '--dry-run') o.apply = false;
    else if (a === '--bundle') o.bundle = argv[++i];
    else if (a === '--dir') o.dir = argv[++i];
    else if (a === '--csv') o.csv = argv[++i];
    else if (a === '--log') o.log = argv[++i];
    else throw new RenameError(1, `모르는 옵션: ${a}`);
  }
  if (!o.bundle || !/^\d+$/.test(o.bundle)) throw new RenameError(1, '--bundle 묶음번호 를 적어 주세요(예: --bundle 3).');
  return o;
}

function main() {
  try {
    const o = parseArgs(process.argv.slice(2));
    const p = plan({ dir: o.dir, csvRows: parseCsv(fs.readFileSync(o.csv, 'utf8')), bundle: o.bundle });
    console.log(`${o.apply ? '[실제 변경]' : '[시험 실행 — 바뀐 것 없음]'} 묶음 ${p.bundle}, ${p.items.length}장, 받은 시각 순서`);
    for (const it of p.items) console.log(`  ${String(it.order).padStart(2)}. ${it.from}  →  ${it.to}   (${it.mtime})`);
    if (!o.apply) { console.log('\n맞으면 같은 명령 뒤에 --apply 를 붙여요.'); return; }
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    const logPath = o.log || path.resolve(`rename-log-bundle${p.bundle}-${ts}.json`);
    const done = apply({ dir: o.dir, p, logPath });
    console.log(`\n${done.length}장 이름을 바꿨어요. 기록: ${logPath}`);
  } catch (e) {
    if (e instanceof RenameError) { console.error('중단: ' + e.message); process.exit(e.code); }
    throw e;
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
