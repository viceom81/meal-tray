// 급식 메뉴 바뀜(tray/js/meal-fix.js): 그 학교 그날 중식의 그 메뉴만 바뀌는지
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const F = createRequire(import.meta.url)('../js/meal-fix.js');
const L = [{ code: '7010457', date: '20261229', from: '메론', to: '사과' }];
const row = (o) => ({ SD_SCHUL_CODE: '7010457', MLSV_YMD: '20261229', MMEAL_SC_NM: '중식', DDISH_NM: '@차조밥 <br/>@배추김치 (9)<br/>@메론 <br/>@우유(급식) (2)', ...o });
test('그날 메론만 사과로, 다른 메뉴와 알레르기 번호는 그대로', () => {
  assert.equal(F.dish(row(), L), '@차조밥 <br/>@배추김치 (9)<br/>사과<br/>@우유(급식) (2)');
});
test('다른 학교·다른 날·석식·이름이 다른 메뉴는 그대로', () => {
  for (const o of [{ SD_SCHUL_CODE: '7021095' }, { MLSV_YMD: '20261230' }, { MMEAL_SC_NM: '석식' }, { DDISH_NM: '메론빵 (1.2)<br/>메론주스' }]) assert.equal(F.dish(row(o), L), row(o).DDISH_NM);
});
test('목록은 업무 홈이 읽을 수 있는 JSON 이고 칸이 모두 있어요', () => {
  const m = fs.readFileSync(new URL('../js/meal-fix.js', import.meta.url), 'utf8').match(/\/\*LIST\*\/(\[[\s\S]*?\])\/\*END\*\//);
  assert.deepEqual(JSON.parse(m[1]), F.LIST);
  for (const f of F.LIST) assert.ok(/^\d{7}$/.test(f.code) && /^\d{8}$/.test(f.date) && f.from && f.to);
});
