#!/usr/bin/env node
// 모든 node 시험을 한 번에 돌려요:  node tools/run-tests.mjs  [--all] [--list] [--only 글자]
//
//  · 인터넷 없이 도는 시험만 모아요(나이스·날씨·Apps Script 에 실제로 묻지 않아요). GitHub 의 「자동 시험」(.github/workflows/tests.yml)도 이 파일 하나만 불러요.
//  · 시험 찾는 법: 저장소 안의 *.test.js · *.test.mjs 를 자동으로 찾고, 이름 규칙이 다른 것은 아래 EXTRA 에 적어요.
//    → 새 시험을 *.test.mjs 로 만들면 따로 등록하지 않아도 여기에 들어와요.
//  · 화면 시험(*.pw.py · *.pw.mjs · *.e2e.mjs)은 넣지 않아요(크롬이 필요하고 오래 걸리고 가끔 흔들려요). 바꾼 부분만 손으로 돌려요.
//  · 아래 SKIP 은 「코드가 맞아도 저장소 상태 때문에 빨간불이 되는」 시험이에요. 이유를 꼭 적어요. --all 을 붙이면 같이 돌려요.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const ALL = args.includes('--all'), LIST = args.includes('--list');
const onlyAt = args.indexOf('--only'), ONLY = onlyAt >= 0 ? String(args[onlyAt + 1] || '') : '';

// 이름이 *.test.* 가 아닌 node 시험
const EXTRA = [
  'tools/alab-deploy-test.js',
  'tools/alab-link-server-test.js',
  'tools/feedback-server-test.js',
  'tools/gallery-manage-test.js',
  'tools/gallery-server-test.js',
  'weather/test/stats-server/run.js',
  'clock/test/alab-check.js'
];

// 기본 실행에서 빼는 시험과 그 이유
const SKIP = {
  'hub/test/health.test.mjs':
    '정문 보호 파일이 「승인값」(hub/data/approved.json)과 같은지도 같이 봐요. 정문 파일을 고친 뒤 주인이 승인(node tools/hub-health/approve.mjs)하기 전에는 코드가 맞아도 실패해요. 같은 보호는 「학교별 보호 검사」가 이미 해요.',
  'hub/test/structure.test.mjs':
    '위와 같은 승인값 + 매주 봇이 새로 쓰는 hub/data/health.json 에 기대요. 승인 전에는 실패해요.'
};

const IGNORE_DIR = new Set(['node_modules', 'vendor', '.git', 'photos', 'photos_food', 'design']);
function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!IGNORE_DIR.has(e.name)) walk(path.join(dir, e.name), out); continue; }
    if (/\.test\.(js|mjs)$/.test(e.name)) out.push(path.relative(ROOT, path.join(dir, e.name)).split(path.sep).join('/'));
  }
  return out;
}

let files = walk(ROOT, []).concat(EXTRA.filter((f) => fs.existsSync(path.join(ROOT, f))));
files = Array.from(new Set(files)).sort();
if (ONLY) files = files.filter((f) => f.includes(ONLY));
const skipped = ALL ? [] : files.filter((f) => SKIP[f]);
const run = files.filter((f) => !skipped.includes(f));

if (LIST) { run.forEach((f) => console.log(f)); skipped.forEach((f) => console.log('(뺌) ' + f)); process.exit(0); }

const failed = [];
const t0 = Date.now();
for (const f of run) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  // node:test 를 쓰는 파일은 --test 로 돌려야 실패가 종료 코드로 나와요
  const cmd = /['"]node:test['"]/.test(src) ? ['--test', f] : [f];
  const s = Date.now();
  const r = spawnSync(process.execPath, cmd, { cwd: ROOT, encoding: 'utf8', timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
  const ms = Date.now() - s, okRun = r.status === 0;
  console.log((okRun ? '통과 ' : '실패 ') + f + '  (' + ms + 'ms)');
  if (!okRun) {
    failed.push(f);
    const tail = ((r.stdout || '') + '\n' + (r.stderr || '')).trim().split('\n').slice(-40).join('\n');
    console.log(tail.split('\n').map((l) => '    | ' + l).join('\n'));
    if (r.error) console.log('    | ' + String(r.error.message || r.error));
  }
}
skipped.forEach((f) => console.log('뺌   ' + f + '\n    └ ' + SKIP[f]));

console.log('\n시험 파일 ' + run.length + '개 중 통과 ' + (run.length - failed.length) + ' · 실패 ' + failed.length + ' · 뺀 것 ' + skipped.length + '  (' + Math.round((Date.now() - t0) / 1000) + '초)');
if (failed.length) { console.log('실패한 시험:\n' + failed.map((f) => '  - ' + f).join('\n')); process.exit(1); }
