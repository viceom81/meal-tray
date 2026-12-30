#!/usr/bin/env node
// 급식 그림을 그림 전용 저장소(menu-photos)로 복사하고 목록(list.json)을 새로 만들어요.
//   node tools/menu-photos/sync.mjs <menu-photos 폴더>            없는 그림만 더하기
//   node tools/menu-photos/sync.mjs <menu-photos 폴더> --check    복사하지 않고 빠진 것만 보기(있으면 종료 코드 1)
// 규칙
//   · 옮기는 곳은 아래 DIRS 세 폴더뿐이에요. 배봉초 홈페이지에서 가져온 사진(tray/photos_baebong)은 넣지 않아요.
//   · 새 저장소에 이미 있는 그림은 덮어쓰거나 지우지 않아요(거기서 바꾼 그림이 되돌아가지 않게).
//   · menu-photos 의 「새 그림 가져오기」(.github/workflows/sync.yml)가 날마다 이 파일을 돌려요.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DIRS = [
  { from: 'photos', to: 'photos', ext: '.png' },                       // 원본(그림을 다시 오릴 때 써요. 화면은 읽지 않아요)
  { from: 'photos_food', to: 'photos_food', ext: '.png', list: 'food' },     // 음식만 오린 그림
  { from: 'tray/photos_shared', to: 'photos_shared', ext: '.webp', list: 'shared' } // 새 학교 공용 그림
];
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const files = (d, ext) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith(ext)).sort() : []);

export function sync(out, { root = ROOT, check = false } = {}) {
  const added = [], differ = [], list = {};
  for (const d of DIRS) {
    const src = path.join(root, d.from), dst = path.join(out, d.to), have = new Map(files(dst, d.ext).map((f) => [f.normalize('NFC'), f]));
    for (const f of files(src, d.ext)) {
      const name = f.normalize('NFC');
      if (!have.has(name)) { added.push(d.to + '/' + name); if (!check) { fs.mkdirSync(dst, { recursive: true }); fs.copyFileSync(path.join(src, f), path.join(dst, name)); } } 
      else if (!fs.readFileSync(path.join(src, f)).equals(fs.readFileSync(path.join(dst, have.get(name))))) differ.push(d.to + '/' + name);
    }
    if (d.list) list[d.list] = files(check ? src : dst, d.ext).map((f) => f.slice(0, -d.ext.length).normalize('NFC')).sort();
  }
  const body = JSON.stringify({ v: 1, about: '들어 있는 급식 그림 이름. food = photos_food/이름.png · shared = photos_shared/이름.webp', food: list.food, shared: list.shared }, null, 0).replace(/","/g, '",\n"') + '\n';
  const file = path.join(out, 'list.json'), stale = !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body;
  if (!check && stale) fs.writeFileSync(file, body);
  return { added, differ, list, stale };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check'), out = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!out || !fs.existsSync(out)) { console.error('menu-photos 폴더를 적어 주세요.'); process.exit(2); }
  const r = sync(path.resolve(out), { check });
  console.log((check ? '빠진 그림 ' : '더한 그림 ') + r.added.length + '장' + (r.added.length ? ': ' + r.added.slice(0, 20).join(', ') + (r.added.length > 20 ? ' …' : '') : ''));
  if (r.differ.length) console.log('두 곳이 다른 그림(그대로 둠) ' + r.differ.length + '장: ' + r.differ.slice(0, 20).join(', '));
  if (!check) console.log('목록: food ' + r.list.food.length + ' · shared ' + r.list.shared.length);
  process.exit(check && r.added.length ? 1 : 0);
}
