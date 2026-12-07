// 실행: node --test tools/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseCsv, bundleMenus, plan, apply, RenameError } from '../rename-by-order.mjs';

const CSV = '\uFEFF번호,메뉴 이름,묶음 번호,템플릿 종류,우선순위,상태\n1,오렌지,,기본형,T0,이미 있음\n2,수박,1,기본형,T0,대기\n3,딸기,1,기본형,T0,대기\n4,마라탕,1,덩어리형,W1,대기\n5,연시,2,기본형,T0,대기\n';
const rows = parseCsv(CSV);
const mk = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rbo-'));
function put(dir, name, sec) { const f = path.join(dir, name); fs.writeFileSync(f, 'x'); fs.utimesSync(f, sec, sec); }
const code = fn => { try { fn(); } catch (e) { return e instanceof RenameError ? e.code : 'other'; } return 0; };

test('CSV 를 읽고(BOM 제거) 묶음 메뉴만 번호 순서로 골라요', () => {
  assert.equal(rows.length, 5);
  assert.deepEqual(bundleMenus(rows, 1), ['수박', '딸기', '마라탕']);
  assert.deepEqual(bundleMenus(rows, 99), []);
  assert.deepEqual(bundleMenus(rows, ''), []); // 이미 있음(묶음 없음)은 안 잡혀요
});

test('파일 수정 시각 순서대로 메뉴 이름에 짝지어요(이름 순서와 무관)', () => {
  const d = mk();
  put(d, 'Gemini_Generated_Image_zzz.png', 100);
  put(d, 'Gemini_Generated_Image_aaa.png', 300);
  put(d, 'Gemini_Generated_Image_mmm.png', 200);
  const p = plan({ dir: d, csvRows: rows, bundle: 1 });
  assert.deepEqual(p.items.map(i => [i.from, i.to]), [
    ['Gemini_Generated_Image_zzz.png', '수박.png'], ['Gemini_Generated_Image_mmm.png', '딸기.png'], ['Gemini_Generated_Image_aaa.png', '마라탕.png']]);
});

test('시험 실행(plan)은 파일을 바꾸지 않아요', () => {
  const d = mk(); put(d, 'Gemini_Generated_Image_a.png', 1);
  plan({ dir: d, csvRows: rows, bundle: 2 });
  assert.deepEqual(fs.readdirSync(d), ['Gemini_Generated_Image_a.png']);
});

test('장수가 다르면 중단(종료 코드 2)하고 아무것도 안 바꿔요', () => {
  const d = mk(); put(d, 'Gemini_Generated_Image_a.png', 1); put(d, 'Gemini_Generated_Image_b.png', 2);
  assert.equal(code(() => plan({ dir: d, csvRows: rows, bundle: 1 })), 2);
  assert.equal(code(() => plan({ dir: d, csvRows: rows, bundle: 99 })), 2);
  assert.equal(fs.readdirSync(d).length, 2);
});

test('이미 있는 이름이면 덮어쓰지 않고 중단(종료 코드 3)', () => {
  const d = mk(); put(d, 'Gemini_Generated_Image_a.png', 1); put(d, '연시.png', 5);
  assert.equal(code(() => plan({ dir: d, csvRows: rows, bundle: 2 })), 3);
  assert.equal(fs.readFileSync(path.join(d, '연시.png'), 'utf8'), 'x');
});

test('Gemini_Generated_Image 가 아닌 파일은 세지도 건드리지도 않아요', () => {
  const d = mk(); put(d, 'Gemini_Generated_Image_a.png', 1); put(d, '오렌지.png', 1); put(d, 'memo.txt', 1);
  const p = plan({ dir: d, csvRows: rows, bundle: 2 });
  apply({ dir: d, p });
  assert.deepEqual(fs.readdirSync(d).sort(), ['memo.txt', '연시.png', '오렌지.png'].sort());
});

test('한글이 아닌 메뉴 이름이면 중단(종료 코드 4)', () => {
  const bad = parseCsv('번호,메뉴 이름,묶음 번호,템플릿 종류,우선순위,상태\n1,A 메뉴 2,7,기본형,T0,대기\n');
  const d = mk(); put(d, 'Gemini_Generated_Image_a.png', 1);
  assert.equal(code(() => plan({ dir: d, csvRows: bad, bundle: 7 })), 4);
});

test('apply 는 이름을 바꾸고 변경 기록 JSON 을 남겨요', () => {
  const d = mk(); const out = mk();
  put(d, 'Gemini_Generated_Image_b.png', 20); put(d, 'Gemini_Generated_Image_a.png', 10); put(d, 'Gemini_Generated_Image_c.png', 30);
  const p = plan({ dir: d, csvRows: rows, bundle: 1 });
  const logPath = path.join(out, 'log.json');
  apply({ dir: d, p, logPath, now: new Date('2026-12-08T00:00:00Z') });
  assert.deepEqual(fs.readdirSync(d).sort(), ['딸기.png', '마라탕.png', '수박.png'].sort());
  const log = JSON.parse(fs.readFileSync(logPath, 'utf8'));
  assert.equal(log.count, 3); assert.equal(log.bundle, 1);
  assert.deepEqual(log.items[0], { order: 1, from: 'Gemini_Generated_Image_a.png', to: '수박.png', mtime: log.items[0].mtime });
});

test('바꾸기 직전에 같은 이름이 생기면 덮어쓰지 않고 멈춰요(이미 바꾼 것만 기록)', () => {
  const d = mk(); const out = mk();
  put(d, 'Gemini_Generated_Image_a.png', 10); put(d, 'Gemini_Generated_Image_b.png', 20); put(d, 'Gemini_Generated_Image_c.png', 30);
  const p = plan({ dir: d, csvRows: rows, bundle: 1 });
  fs.writeFileSync(path.join(d, '딸기.png'), 'other'); // 계획 뒤에 생김
  const logPath = path.join(out, 'log.json');
  assert.equal(code(() => apply({ dir: d, p, logPath })), 3);
  assert.equal(fs.readFileSync(path.join(d, '딸기.png'), 'utf8'), 'other');
  assert.equal(JSON.parse(fs.readFileSync(logPath, 'utf8')).count, 1);
});

test('실제 메뉴_목록.csv: 묶음마다 대기 메뉴가 10개 이하이고 이름이 한글뿐', () => {
  const real = parseCsv(fs.readFileSync(new URL('../../docs/menu-prompts/메뉴_목록.csv', import.meta.url), 'utf8'));
  const by = new Map();
  for (const r of real) if (r['상태'] === '대기') by.set(r['묶음 번호'], (by.get(r['묶음 번호']) || 0) + 1);
  for (const [b, n] of by) assert.ok(n <= 10 && n >= 1, `묶음 ${b}: ${n}`);
  for (const r of real) assert.match(r['메뉴 이름'], /^[가-힣]+$/);
  assert.equal(new Set(real.map(r => r['메뉴 이름'])).size, real.length);
});
