// 종합 점검 도구 공용 함수(node 만, 의존성 없음). 저장소 파일을 읽기만 해요.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

import { createRequire } from 'node:module';
const H = createRequire(import.meta.url)('../../hub/js/health.js');
/** 정문 보호 파일 해시(캐시 번호 ?v=·APP_V 는 빼고) — 허브 화면과 같은 함수(hub/js/health.js protectHash) */
export function protectHashFile(fp) { return H.protectHash(fs.readFileSync(fp, 'utf8')); }
export const HASH_NORM = H.HASH_NORM;
export function sha256File(fp) { return crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex'); }

/** git 이 추적하는 파일 목록 + 크기(바이트). 없는 파일은 건너뜀. */
export function trackedFiles(root) {
  const out = execFileSync('git', ['-C', root, 'ls-files', '-z'], { maxBuffer: 1 << 28 }).toString('utf8');
  const list = [];
  for (const rel of out.split('\0')) {
    if (!rel) continue;
    try { const st = fs.statSync(path.join(root, rel)); if (st.isFile()) list.push({ path: rel, bytes: st.size }); } catch (e) { /* 지워진 파일 */ }
  }
  return list;
}

export function under(file, prefix) { return file === prefix || file.startsWith(prefix.replace(/\/+$/, '') + '/'); }
export function sumBy(files, pred) { let bytes = 0, n = 0; for (const f of files) if (pred(f.path)) { bytes += f.bytes; n++; } return { bytes, files: n }; }

/** 날짜(한국시간) YYYY-MM-DD */
export function kstDay(d) { return new Date((d || new Date()).getTime() + 9 * 3600000).toISOString().slice(0, 10); }

export function readJson(fp, fallback) { try { return JSON.parse(fs.readFileSync(fp, 'utf8')); } catch (e) { return fallback; } }
