#!/usr/bin/env node
// 공공데이터 점검 자료 만들기: node tools/hub-health/datacheck.mjs [--out hub/data/datacheck.json] [--no-network] [--max-schools N]
// · 학교마다 나이스(학교기본정보·급식·시간표·학사일정)와 날씨·미세먼지 공개 주소를 「키 없이」 불러, 응답한 학교 이름이 설정과 같은지·자료가 비어 있지 않은지·좌표가 같은 곳으로 되돌아오는지 확인해요.
// · 급식 사진 폴더는 저장소 파일을 읽어 확인해요. 인터넷이 막히거나 시간이 지나면 그 칸은 「확인 못 함」(고장으로 단정하지 않아요).
// · 키·토큰·비밀값을 읽지도 쓰지도 않아요(GITHUB_TOKEN 도 쓰지 않아요). 쓰는 곳은 --out 하나뿐이고, 결과에는 학교별 상태·점검 시각·공개 이름/좌표만 들어가요.
// · 도구 함수와 시험: tools/hub-health/datacheck-lib.mjs · node hub/test/datacheck.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { runAll } from './datacheck-lib.mjs';
import { readJson } from './lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const OUT = path.resolve(ROOT, opt('--out', 'hub/data/datacheck.json'));
const noNetwork = args.includes('--no-network'), maxSchools = parseInt(opt('--max-schools', '0'), 10) || 0;

const idx = readJson(path.join(ROOT, 'weather/schools/index.json'), { schools: [] });
const entries = (idx.schools || []).filter((s) => s && /^[a-z0-9-]+$/.test(s.id)).map((s) => {
  const rel = String(s.profile || `weather/schools/${s.id}.json`).replace(/^\/+/, '');
  const fp = path.resolve(ROOT, rel);
  return { id: s.id, name: s.name, p: fp.startsWith(path.join(ROOT, 'weather', 'schools') + path.sep) ? readJson(fp, null) : null };
});
let sha = ''; try { sha = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short=10', 'HEAD']).toString().trim(); } catch (e) { /* 없음 */ }
const doc = await runAll({ entries, root: ROOT, noNetwork, maxSchools, prev: readJson(OUT, null), sha, repo: process.env.GITHUB_REPOSITORY || 'viceom81/meal-tray' });
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(doc, null, 1) + '\n');
const c = { ok: 0, warn: 0, bad: 0, unknown: 0 };
Object.values(doc.schools).forEach((s) => Object.values(s).forEach((r) => { c[r.state] = (c[r.state] || 0) + 1; }));
console.log(`공공데이터 점검 자료 ${path.relative(ROOT, OUT)}: 학교 ${Object.keys(doc.schools).length}곳 · ${doc.mode === 'offline' ? '인터넷 없이' : '인터넷 점검'} · 정상 ${c.ok} · 주의 ${c.warn} · 이상 ${c.bad} · 확인 못 함 ${c.unknown}`);
