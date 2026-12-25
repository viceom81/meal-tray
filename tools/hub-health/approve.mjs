#!/usr/bin/env node
// 정문 파일 해시 「승인」 갱신: hub/data/approved.json 을 지금 작업 폴더 파일 값으로 다시 써요.
// 손으로 하는 일이에요(허브 화면에는 쓰기 단추가 없어요). 사용자가 허브(PIN 로그인)의 「종합 점검」에서
// 바뀐 파일을 확인하고 승인하겠다고 한 뒤에만 돌리세요.   사용법: node tools/hub-health/approve.mjs [--note "이유"]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { protectHashFile, HASH_NORM, readJson } from './lib.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const cfg = readJson(path.join(ROOT, 'hub/data/health-config.json'), null);
if (!cfg || !Array.isArray(cfg.protect)) { console.error('health-config.json 을 읽지 못했어요.'); process.exit(1); }
const i = process.argv.indexOf('--note');
const note = i > 0 ? String(process.argv[i + 1] || '').slice(0, 120) : '';
const files = {};
for (const rel of cfg.protect) {
  const fp = path.join(ROOT, rel);
  if (!fs.existsSync(fp)) { console.error('없는 파일: ' + rel); process.exit(1); }
  files[rel] = protectHashFile(fp); // 캐시 번호는 빼고(허브 화면과 같은 방식)
}
// sha = 여기까지는 사람이 확인했어요(그 뒤 변경은 auto-approve.mjs 가 이어서 봐요)
const sha = execFileSync('git', ['-C', ROOT, 'merge-base', 'HEAD', 'origin/main'], { encoding: 'utf8' }).trim();
const out = { v: 1, norm: HASH_NORM, sha, approvedAt: new Date().toISOString().slice(0, 10), note, files };
fs.writeFileSync(path.join(ROOT, 'hub/data/approved.json'), JSON.stringify(out, null, 2) + '\n');
console.log('승인값을 갱신했어요(' + Object.keys(files).length + '개 파일): hub/data/approved.json');
