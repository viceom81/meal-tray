#!/usr/bin/env node
// 정문 파일 승인값을 저절로 맞추기: node tools/hub-health/auto-approve.mjs --out <approved.json 자리>
// 주인이 PR 을 직접 합친 변경만 「확인한 변경」으로 봐요. 마지막 승인 뒤 그 파일을 바꾼 커밋이 하나라도 PR 없이 main 에 바로 올라왔거나
// 확인할 수 없으면 옛 승인값을 그대로 둬서 화면에 「고장」으로 남아요(그때는 사람이 보고 approve.mjs 를 돌려요). 저장소 파일은 고치지 않아요.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { protectHashFile, readJson } from './lib.mjs';

/** o = { approved, protect, hashOf(파일), commitsOf(파일), mergedBy(커밋) → {pr, by}|null, owner, today } → { doc, held:[{file, sha}] } */
export function decide(o) {
  const files = { ...o.approved.files }, prs = new Set(), held = [];
  for (const f of o.protect) {
    const h = o.hashOf(f);
    if (h === files[f]) continue;
    const list = o.commitsOf(f), who = list.map(o.mergedBy), bad = who.findIndex((m) => !m || m.by !== o.owner);
    if (!list.length || bad >= 0) { held.push({ file: f, sha: list[bad] || '' }); continue; }
    who.forEach((m) => prs.add(m.pr));
    files[f] = h;
  }
  const doc = { ...o.approved, files };
  if (prs.size) Object.assign(doc, { approvedAt: o.today, note: '선생님이 합친 PR ' + [...prs].sort((a, b) => a - b).map((n) => '#' + n).join(', ') + ' 을 확인으로 봤어요' });
  return { doc, held };
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..'), i = process.argv.indexOf('--out');
  if (i < 0 || !process.argv[i + 1]) { console.error('--out 에 저장할 자리를 적어 주세요.'); process.exit(1); }
  const repo = process.env.GITHUB_REPOSITORY || 'viceom81/meal-tray', cache = new Map();
  const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }).trim();
  const api = (p) => JSON.parse(execFileSync('gh', ['api', 'repos/' + repo + '/' + p], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  const approved = readJson(path.join(ROOT, 'hub/data/approved.json'), null), cfg = readJson(path.join(ROOT, 'hub/data/health-config.json'), null);
  if (!approved || !/^[0-9a-f]{40}$/.test(approved.sha || '') || !cfg) { console.error('approved.json 의 sha 나 health-config.json 을 읽지 못했어요.'); process.exit(1); }
  const { doc, held } = decide({
    approved, protect: cfg.protect, owner: repo.split('/')[0], today: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10),
    hashOf: (f) => protectHashFile(path.join(ROOT, f)),
    commitsOf: (f) => { try { return git('log', '--first-parent', '--format=%H', approved.sha + '..HEAD', '--', f).split('\n').filter(Boolean); } catch (e) { return []; } },
    mergedBy: (c) => {
      if (!cache.has(c)) {
        let v = null;
        try { const p = api('commits/' + c + '/pulls').find((x) => x.merged_at && x.base.ref === 'main' && x.merge_commit_sha === c); if (p) v = { pr: p.number, by: api('pulls/' + p.number).merged_by.login }; } catch (e) { /* 확인 못 함 → 승인 안 함 */ }
        cache.set(c, v);
      }
      return cache.get(c);
    }
  });
  fs.writeFileSync(path.resolve(process.argv[i + 1]), JSON.stringify(doc, null, 2) + '\n');
  console.log('정문 승인값: ' + doc.note + (held.length ? ' · 사람이 봐야 할 파일: ' + held.map((h) => h.file + (h.sha ? '(' + h.sha.slice(0, 7) + ')' : '')).join(', ') : ' · 모두 확인된 변경'));
}
