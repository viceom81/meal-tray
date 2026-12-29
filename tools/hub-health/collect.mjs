#!/usr/bin/env node
// 종합 점검 자료 만들기: node tools/hub-health/collect.mjs [--out hub/data/health.json] [--skip-tests] [--no-network]
// · 저장소 추적 파일 크기(폴더별·학교별·큰 파일), 증가 기록(history), 정문 파일 해시, 시험 결과, 단위(별도 저장소) 크기·사이트 상태
// · 키·토큰을 파일에 쓰지 않아요. GitHub Actions 가 준 GITHUB_TOKEN 은 이 실행 안에서만 쓰고(공개 API 읽기), 결과 파일에는 들어가지 않아요.
// · 저장소 파일은 읽기만 하고, 쓰는 곳은 --out 하나뿐이에요.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';
import { HOUSES } from '../store/schools.mjs';
import { deploys } from './deploys.mjs';
import { trackedFiles, under, sumBy, kstDay, readJson, protectHashFile, HASH_NORM } from './lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const OUT = path.resolve(ROOT, opt('--out', 'hub/data/health.json'));
const SKIP_TESTS = args.includes('--skip-tests'), NO_NET = args.includes('--no-network');
const cfg = readJson(path.join(ROOT, 'hub/data/health-config.json'), null);
if (!cfg) { console.error('hub/data/health-config.json 을 읽지 못했어요.'); process.exit(1); }
const unitsDoc = readJson(path.join(ROOT, 'hub/data/units.json'), { units: [] });
const prev = readJson(OUT, null);

const files = trackedFiles(ROOT);
const total = sumBy(files, () => true);
const now = new Date();

/* ── 폴더별: 직접 정한 감시 폴더 + 자동(앞 두 마디) 상위 ── */
const folders = [];
const seen = new Set();
for (const w of cfg.watch || []) { const s = sumBy(files, (p) => under(p, w.path)); folders.push({ path: w.path, label: w.label || w.path, bytes: s.bytes, files: s.files, warn: w.warn || null, limit: w.limit || null, watched: true }); seen.add(w.path); }
const auto = new Map();
for (const f of files) { const seg = f.path.split('/'); const key = seg.length > 2 ? seg[0] + '/' + seg[1] : seg.length > 1 ? seg[0] : '(저장소 바로 아래 파일)'; const a = auto.get(key) || { bytes: 0, files: 0 }; a.bytes += f.bytes; a.files++; auto.set(key, a); }
[...auto.entries()].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 14).forEach(([k, v]) => { if (!seen.has(k)) folders.push({ path: k, label: k, bytes: v.bytes, files: v.files, warn: null, limit: null, watched: false }); });

/* ── 학교별 ── */
const idx = readJson(path.join(ROOT, 'weather/schools/index.json'), { schools: [] });
const gitLast = (paths) => { try { const o = execFileSync('git', ['-C', ROOT, 'log', '-1', '--format=%cI', '--', ...paths], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); return o || null; } catch (e) { return null; } };
const schools = (idx.schools || []).map((s) => {
  const pre = [`weather/schools/${s.id}`, `weather/schools/${s.id}.js`, `weather/schools/${s.id}.json`, `${s.id}`, `tray/data/${s.id}`, `tray/photos_${s.id}`];
  const sum = sumBy(files, (p) => pre.some((x) => under(p, x)));
  const code = gitLast([`weather/schools/${s.id}.json`, `weather/schools/${s.id}.js`, `weather/schools/${s.id}`]);
  return { id: s.id, bytes: sum.bytes, files: sum.files, lastCommit: code, paths: pre.filter((x) => files.some((f) => under(f.path, x))) };
});

/* ── 큰 파일 ── */
const topFiles = files.slice().sort((a, b) => b.bytes - a.bytes).slice(0, cfg.topFiles || 15);

/* ── 정문 파일 해시 ── */
const hashes = {};
for (const rel of cfg.protect || []) { const fp = path.join(ROOT, rel); hashes[rel] = fs.existsSync(fp) ? protectHashFile(fp) : null; }

/* ── 공개 API(저장소 크기·단위 사이트) — 실패해도 null ── */
async function getJson(url) {
  const h = { 'User-Agent': 'hub-health', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN && /^https:\/\/api\.github\.com\//.test(url)) h.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 15000);
  try { const r = await fetch(url, { headers: h, signal: c.signal }); return r.ok ? await r.json() : null; } catch (e) { return null; } finally { clearTimeout(t); }
}
async function siteStatus(url) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 12000);
  try { const r = await fetch(url, { method: 'GET', headers: { 'User-Agent': 'hub-health' }, signal: c.signal, redirect: 'follow' }); return { ok: r.ok, http: r.status }; } catch (e) { return { ok: null, http: 0 }; /* 연결 자체가 안 됨 = 사이트 문제인지 모름 → 확인 못 함 */ } finally { clearTimeout(t); }
}
const repoName = process.env.GITHUB_REPOSITORY || 'viceom81/meal-tray';
let repoKB = null;
const units = [];
if (!NO_NET) {
  const j = await getJson('https://api.github.com/repos/' + repoName);
  if (j && typeof j.size === 'number') repoKB = j.size;
}
for (const u of unitsDoc.units || []) {
  const o = { id: u.id, repoSizeKB: null, siteOk: null, siteHttp: null, pathBytes: u.paths && u.paths.length ? sumBy(files, (p) => u.paths.some((x) => under(p, x))).bytes : null };
  if (!NO_NET) {
    if (u.repo && /^[\w.-]+\/[\w.-]+$/.test(u.repo)) { const j = await getJson('https://api.github.com/repos/' + u.repo); if (j && typeof j.size === 'number') o.repoSizeKB = j.size; }
    if (u.site && /^https:\/\//.test(u.site)) { const s = await siteStatus(u.site); o.siteOk = s.ok; o.siteHttp = s.http; }
  }
  units.push(o);
}

/* ── 공동 창고를 쓰는 학교 집과 창고 판(tools/store) ── */
const STORE_URL = 'https://jigu-store.pages.dev';
const houses = await Promise.all(HOUSES.map(async (h) => { const s = NO_NET ? { ok: null, http: 0 } : await siteStatus('https://' + h.site + '.pages.dev/'); return { id: h.id, siteOk: s.ok, siteHttp: s.http }; }));
let store = null;
const ver = NO_NET ? null : await getJson(STORE_URL + '/version.json');
if (ver && ['now', 'next', 'prev'].every((k) => /^[0-9a-f]{40}$/.test(ver[k]))) {
  const g = (...a) => { try { return execFileSync('git', ['-C', ROOT, ...a], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || null; } catch (e) { return null; } };
  const n = g('rev-list', '--count', '--first-parent', ver.next + '..HEAD', '--', 'weather', 'tray', 'calendar', 'timetable', 'special', 'hangul', 'services', 'tools/store');
  store = { now: ver.now, next: ver.next, prev: ver.prev, nowAt: g('log', '-1', '--format=%cI', ver.now), nextAt: g('log', '-1', '--format=%cI', ver.next), waiting: n == null ? null : +n };
}

/* ── 클라우드플레어에 이번 달 올린 횟수(열쇠가 있는 새 집 올리기에서만 새로 세고, 없으면 앞의 것) ── */
const cloud = await deploys(prev && prev.deploys, NO_NET ? {} : process.env);

/* ── 시험 ── */
const tests = [];
for (const t of cfg.tests || []) {
  if (SKIP_TESTS) { tests.push({ id: t.id, label: t.label, status: 'skipped', summary: '이번에는 돌리지 않았어요', at: null }); continue; }
  const r = spawnSync(t.cmd[0], t.cmd.slice(1), { cwd: ROOT, encoding: 'utf8', timeout: 180000, maxBuffer: 1 << 26 });
  const lines = ((r.stdout || '') + '\n' + (r.stderr || '')).split('\n').map((x) => x.trim()).filter(Boolean);
  let summary = (lines.filter((x) => /통과|실패|높음|passed|failed/.test(x)).pop() || lines.pop() || '').replace(/[<>"`\\]/g, '').slice(0, 120);
  if (t.id === 'privacy') { const hi = lines.map((x) => /높음 (\d+)/.exec(x)).filter(Boolean).map((m) => +m[1]); if (hi.length) summary = '높음 ' + hi.reduce((a, b) => a + b, 0) + ' (학교 ' + hi.length + '곳 점검)'; }
  tests.push({ id: t.id, label: t.label, status: r.status === 0 ? 'pass' : 'fail', summary, at: now.toISOString() });
}

/* ── 증가 기록(하루에 한 점, 같은 날 다시 돌리면 덮어씀) ── */
const day = kstDay(now);
const history = ((prev && Array.isArray(prev.history)) ? prev.history : []).filter((h) => h && h.t !== day);
history.push({ t: day, publish: total.bytes, repo: repoKB });
while (history.length > (cfg.historyKeep || 120)) history.shift();

let sha = '';
try { sha = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short=10', 'HEAD']).toString().trim(); } catch (e) { /* 없음 */ }
const out = {
  v: 1, generatedAt: now.toISOString(), source: { repo: repoName, sha },
  repo: { sizeKB: repoKB, publishBytes: total.bytes, trackedFiles: total.files },
  folders, schools, topFiles, history, hashNorm: HASH_NORM, hashes, tests, units, houses, store, deploys: cloud
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log(`종합 점검 자료 ${path.relative(ROOT, OUT)}: 게시 ${(total.bytes / 1e6).toFixed(1)}MB · 파일 ${total.files}개 · 시험 ${tests.map((t) => t.id + ':' + t.status).join(' ')}`);
