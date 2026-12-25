#!/usr/bin/env node
// API 도감 시험:  node api/test/apis.test.mjs
//  1) data/apis.json 의 칸이 빠짐없이, 올바르게 적혔는지  2) 열쇠·시트·서버 주소가 섞이지 않았는지
//  3) 이 저장소 코드가 부르는 바깥 주소가 모두 도감에 있는지(새 API를 쓰고 도감에 안 적으면 여기서 걸려요)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const raw = read('api/data/apis.json');
const D = JSON.parse(raw);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

test('API마다 칸이 다 있고 값이 올바르다', () => {
  const apps = new Set(D.apps.map((a) => a.id)), groups = new Set(D.groups.map((g) => g.id)), seen = new Set();
  for (const a of D.apis) {
    const at = a.id + ': ';
    assert.ok(!seen.has(a.id), at + '같은 id 가 두 번 있어요'); seen.add(a.id);
    for (const k of ['name', 'by', 'one', 'costText', 'limit', 'keyText', 'tip']) assert.ok(a[k], at + k + ' 칸이 비었어요');
    assert.ok(groups.has(a.group), at + 'group');
    assert.ok(['free', 'limit', 'asis', 'paid'].includes(a.cost), at + 'cost');
    assert.ok(['none', 'optional', 'need'].includes(a.key), at + 'key');
    assert.ok(a.status === undefined || a.status === 'ready', at + 'status');
    assert.match(a.docs, /^https:\/\//, at + 'docs');
    assert.match(a.checked, DAY, at + 'checked');
    assert.ok(fs.existsSync(path.join(ROOT, 'api/img', a.icon + '.webp')), at + '그림이 없어요');
    assert.ok(a.steps.length && a.uses.length && Array.isArray(a.hosts), at + 'steps·uses·hosts');
    for (const u of a.uses) assert.ok(apps.has(u.app) && u.how, at + '앱 이름이 apps 에 없어요 → ' + u.app);
  }
  for (const d of D.dates) assert.ok(DAY.test(d.date) && d.text && seen.has(d.api), '날짜: ' + d.date);
  assert.ok(D.log.length && D.log.every((l) => DAY.test(l.date) && l.text));
  assert.equal(D.log[0].date, D.updated, 'updated 와 log 맨 위 날짜가 달라요. 기록 한 줄을 더했나요?');
});

test('열쇠 값·시트 주소·서버 주소가 없다', () => {
  assert.doesNotMatch(raw, /AIza[\w-]{20}|gh[pousr]_\w{20}|github_pat_|AKfy[\w-]{10}|\/exec\b|spreadsheets\/d\/|\/folders\/|[\w.]+@[\w-]+\.\w/);
});

test('코드가 부르는 바깥 주소가 모두 도감에 있다', () => {
  const known = [...D.apis, ...D.helpers].flatMap((a) => a.hosts).concat(JSON.parse(read('api/test/links.json')).hosts);
  const ok = (h) => known.some((k) => h === k || h.endsWith('.' + k));
  const files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter((f) =>
    /\.(js|mjs|html|gs|py|sh)$/.test(f) && !/(^|\/)(api|test|tests|vendor|lib|mockup|docs|privacy-audit)\//.test(f) && !/-test\.js$|\.test\.|-mock\.js$|\.pw\./.test(f) && fs.existsSync(path.join(ROOT, f)));
  const missing = {};
  for (const f of files) read(f).split('\n').forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*|#|<!--)/.test(line)) return; // 설명 줄
    for (const m of line.matchAll(/(<a\b[^<>]*href=\\?["'])?https:\/\/([a-z0-9][a-z0-9.-]*\.[a-z]{2,})/gi)) {
      const h = m[2].toLowerCase();
      if (!m[1] && !ok(h)) (missing[h] ??= f + ':' + (i + 1));
    }
  });
  assert.deepEqual(missing, {}, '도감에 없는 바깥 주소예요. 자료를 불러오면 api/data/apis.json 에, 그냥 여는 링크면 api/test/links.json 에 더해 주세요(api/README.md).');
});
