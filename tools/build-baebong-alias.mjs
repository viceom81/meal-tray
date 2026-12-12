#!/usr/bin/env node
/* 배봉초 식판 「정문 그림 별칭표」 만들기 — tray/data/baebong/photo-alias.json
 * 쓰는 법(저장소 뿌리에서):  node tools/build-baebong-alias.mjs [--check]
 *   --check : 파일을 쓰지 않고, 지금 파일이 새로 만든 것과 같은지만 확인(다르면 종료 코드 1)
 * 규칙: 배봉 메뉴 이름(식판이 읽는 이름, tray/js/core.js clean) 중
 *   ① 배봉 사진(tray/data/baebong/photo-names.json)이 없고  ② 정문 그림 이름(photos_food.json)과 글자가 그대로 같지도 않으며
 *   ③ tools/menu-match.mjs 의 자동 규칙이 「정확히 같음」「비슷함」 으로 판정한 것만 → {배봉 메뉴 이름: 정문 그림 이름}
 *   「확인 필요」는 넣지 않음(사람이 판단). 글자는 늘 그 학교 메뉴 이름, 그림만 정문 것.
 *   ④ 사람이 보고 정한 별칭 tray/data/baebong/photo-alias-manual.json 을 덧붙임(그림은 정문 오린 그림 또는 배봉 사진).
 * 새 달 급식이 나이스에서 들어오면 neis-menus.json 을 갱신한 뒤 이 도구를 다시 돌리세요. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildCatalog, matchMenu } from './menu-match.mjs';
const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const C = require(path.join(root, 'tray/js/core.js'));

export function buildAlias() {
  const menus = rd('tray/data/baebong/neis-menus.json').menus;
  const own = new Set(rd('tray/data/baebong/photo-names.json'));
  const food = new Set(rd('photos_food.json'));
  const cat = buildCatalog(rd('tray/data/meal-photo-index.json'));
  const names = new Map();   // 식판이 읽는 이름 → 등장 횟수
  Object.keys(menus).forEach(d => menus[d].forEach(raw => { const n = C.clean(raw); if (n && !n.startsWith('우유')) names.set(n, (names.get(n) || 0) + 1); }));
  const aliases = {}, rule = {};
  [...names.keys()].sort((a, b) => (names.get(b) - names.get(a)) || (a < b ? -1 : 1)).forEach(n => {
    const k = n.replace(/[^가-힣]/g, '');
    if (!k || own.has(k) || food.has(n)) return;
    const m = matchMenu(k, cat);
    if ((m.tier === 'exact' || m.tier === 'similar') && food.has(m.target)) { aliases[k] = m.target; rule[k] = m.rule; }
  });
  // 사람이 보고 정한 별칭(photo-alias-manual.json) — 자동 판정보다 우선. 그림이 정문 오린 그림이나 배봉 사진에 실제로 있어야 넣어요.
  const manFile = path.join(root, 'tray/data/baebong/photo-alias-manual.json');
  const man = fs.existsSync(manFile) ? (JSON.parse(fs.readFileSync(manFile, 'utf8')).aliases || {}) : {};
  Object.keys(man).sort().forEach(k0 => {
    const k = k0.replace(/[^가-힣]/g, ''), t = man[k0];
    if (!k || own.has(k)) return;
    if (!food.has(t) && !own.has(t)) throw new Error('photo-alias-manual.json: 그림이 없어요 → ' + k0 + ' : ' + t);
    aliases[k] = t; rule[k] = 'manual';
  });
  return {
    version: 1,
    about: '배봉초 식판: 배봉 사진이 없는 메뉴를 정문 그림으로 보여 주는 별칭표(글자는 배봉 메뉴 이름 그대로 · 사람이 정한 별칭 photo-alias-manual.json 포함). 만든 도구 tools/build-baebong-alias.mjs — 직접 고치지 말고 도구로 다시 만드세요. 「확인 필요」는 넣지 않음.',
    aliases, rule
  };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = path.join(root, 'tray/data/baebong/photo-alias.json');
  const text = JSON.stringify(buildAlias(), null, 1) + '\n';
  if (process.argv.includes('--check')) { const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : ''; if (cur !== text) { console.error('photo-alias.json 이 새로 만든 것과 다름'); process.exit(1); } console.log('같음'); }
  else { fs.writeFileSync(out, text); const a = JSON.parse(text).aliases; console.log('별칭 ' + Object.keys(a).length + '개'); }
}
