#!/usr/bin/env node
// 배봉초 이사 연습장 만들기: node tools/store/practice-baebong.mjs <빈 폴더> <옛 집 주소> <창고 주소> <새 집 주소> <커밋>
//  옛 집(old) = 지금 정문 주소에 있는 배봉초 상황판을 그대로 베낀 것 · 창고(store) · 새 집(house). 셋 다 연습 주소에만 올려요(send.sh 의 「배봉초 연습장 올리기」).
//  진짜 서버로 아무것도 안 보내게 서버 주소를 모두 지워요. 진짜 배봉초·정문·창고는 건드리지 않아요.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), [OUT, OLD, STORE, HOUSE, SHA] = process.argv.slice(2);
if (![OLD, STORE, HOUSE].every((u) => /^https?:\/\/[a-z0-9.-]+(:\d+)?$/.test(u || '')) || !/^[0-9a-f]{40}$/.test(SHA || '')) { console.error('주소 셋과 커밋 번호를 적어 주세요.'); process.exit(1); }
const env = { ...process.env, JM_BAEBONG: 'practice', JM_BAEBONG_URL: HOUSE, JM_BAEBONG_FROM: OLD }, build = (...a) => execFileSync(process.execPath, [path.join(ROOT, 'tools/store/build.mjs'), ...a], { env, stdio: 'inherit' });
const S = path.join(OUT, 'store'), O = path.join(OUT, 'old'), M = path.join(O, 'meal-tray');
build('program', path.join(S, 'next'), '--label', SHA.slice(0, 7)); build('front', S, '--now', SHA, '--next', SHA); build('house', 'baebong', path.join(OUT, 'house'), '--store', STORE);

const TAKE = ['index.html', 'photos.json', 'photos_adjust.json', 'photos_food.json', 'tray_bg.jpg', 'photos', 'photos_food', 'ws', 'vendor', 'weather', 'tray', 'calendar', 'timetable', 'special', 'hangul', 'services', 'baebong', 'tools/store/move.js'];
const skip = /(^|\/)(test|notices-backend|admin|devnotes|mockup|docs)(\/|$)|\.(md|py)$/;
for (const t of TAKE) if (fs.existsSync(path.join(ROOT, t))) fs.cpSync(path.join(ROOT, t), path.join(M, t), { recursive: true, filter: (f) => !skip.test(path.relative(ROOT, f)) });
let n = 0;
for (const f of fs.readdirSync(M, { recursive: true })) {
  if (!/\.(js|mjs|json|html)$/.test(f)) continue;
  const p = path.join(M, f), s = fs.readFileSync(p, 'utf8'), t = s.replace(/https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec/g, 'mock').replaceAll('abacus.jasoncameron.dev', 'abacus.invalid');
  if (t !== s) { fs.writeFileSync(p, t); n++; }
}
const H = path.join(M, 'weather/js/baebong-home.js'), h = fs.readFileSync(H, 'utf8'), h2 = h.replace("var HOME = '';", `var HOME = '${HOUSE}'; document.addEventListener('DOMContentLoaded', function () { var t = document.createElement('div'); t.textContent = '연습용 · 배봉초 옛 주소'; t.style.cssText = 'position:fixed;left:50%;top:0;transform:translateX(-50%);z-index:2147483000;background:#6b7280;color:#fff;font:700 15px/1.3 sans-serif;padding:3px 14px 5px;border-radius:0 0 10px 10px;pointer-events:none'; document.body.appendChild(t); });`);
if (h2 === h) throw new Error('baebong-home.js 의 HOME 자리를 찾지 못했어요'); fs.writeFileSync(H, h2);
fs.writeFileSync(path.join(O, '_headers'), '/*\n  X-Robots-Tag: noindex\n');
fs.writeFileSync(path.join(O, 'index.html'), '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>배봉초 이사 연습장</title><body style="font:22px/1.7 sans-serif;padding:32px"><h1 style="font-size:28px">배봉초 이사 연습장</h1><p><a href="meal-tray/weather/?school=baebong">옛 주소로 열기(연습)</a><br><a href="meal-tray/baebong/">짧은 주소로 열기(연습)</a></p></body></html>');
fs.writeFileSync(path.join(O, '404.html'), '<!doctype html><html lang="ko"><meta charset="utf-8"><title>없는 주소</title><p>없는 주소예요.</p></html>');
console.log(`연습장을 만들었어요(서버 주소를 지운 파일 ${n}개) → ${OUT}`);
