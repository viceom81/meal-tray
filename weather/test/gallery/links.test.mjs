// 에이랩 바깥 프로그램 카드(links.json) 점검: node weather/test/gallery/links.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const C = require('../../js/gallery-core.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const P = 'https://viceom81.github.io/';

// 화이트리스트: viceom81.github.io 로 시작하는 https 만
ok(C.isAllowedUrl(P + 'math-playground/'), 'allowed');
ok(C.isAllowedUrl(P + 'map-self-coding-programs/grade4-A1-choose-favorite.html'), 'allowed file');
for (const bad of ['http://viceom81.github.io/x/', 'https://viceom81.github.io', 'https://viceom81.github.io.evil.com/x', 'https://viceom81.github.io@evil.com/x', 'https://viceom81.github.io:8080/x/',
  'https://evil.com/https://viceom81.github.io/', 'javascript:alert(1)', 'data:text/html,x', 'https://other.github.io/x/', 'https://viceom81.github.io/a b', 'https://viceom81.github.io/\\evil', '', null, undefined, 5, P + 'x'.repeat(400)])
  ok(!C.isAllowedUrl(bad), 'rejected: ' + String(bad).slice(0, 40));

// 한 줄 정리
const good = { id: 'l-a1', title: '수학 놀이터', desc: '설명', author: '지구별 선생님', subject: 'math', grade: '초3~4', thumb: 'link-thumbs/a.jpg', url: P + 'a/', tags: ['수'] };
const c = C.cleanLink(good);
ok(c && c.isLink && c.subjects[0] === 'math' && c.grades[0] === '초3~4' && c.thumb === 'link-thumbs/a.jpg' && c.url === good.url, 'clean ok');
ok(C.cleanLink({ ...good, subject: '엉뚱', grade: 'x', thumb: '../../etc/passwd' }).subjects[0] === 'study', 'unknown subject -> study');
const c2 = C.cleanLink({ ...good, subject: '엉뚱', grade: 'x', thumb: 'https://evil.com/x.jpg' });
ok(c2.grades[0] === '전학년' && c2.thumb === '', 'unknown grade -> 전학년, bad thumb dropped');
ok(C.cleanLink({ ...good, url: 'https://evil.com/' }) === null, 'bad url hides card');
ok(C.cleanLink({ ...good, id: 'a' }) === null && C.cleanLink({ ...good, title: ' ' }) === null && C.cleanLink(null) === null, 'bad id/title/null');
ok(C.cleanLink({ ...good, title: 'ㄱ'.repeat(50) }).title.length === 30 && C.cleanLink({ ...good, desc: 'ㄱ'.repeat(300) }).desc.length === 120, 'length caps');

// 병합: 중복 id 는 먼저 나온 것, index.json 의 id 와 겹치면 index 가 이김, 나쁜 줄은 빠짐
const A = [good, { ...good, id: 'l-a2', title: '둘' }, { ...good, id: 'l-bad', url: 'https://evil.com/' }];
const B = [{ ...good, title: '로컬 중복' }, { ...good, id: 'l-a3', title: '셋' }, { ...good, id: 'g-20261205-001', title: '충돌' }];
const m = C.mergeLinks([A, B], ['g-20261205-001']);
ok(m.map(x => x.id).join() === 'l-a1,l-a2,l-a3', 'merge order/dedupe: ' + m.map(x => x.id));
ok(m[0].title === '수학 놀이터', 'first wins');
ok(C.mergeLinks([null, undefined, 'x', {}], []).length === 0, 'junk lists');

// 실제 데이터 파일(저장소 links.json 이 곁에 있으면, 또는 상황판 쪽 폴백)
for (const f of ['../../data/gallery_links.json', '../../../jm-gallery/links.json', '../../../../jm-gallery/links.json']) {
  const u = new URL(f, import.meta.url);
  if (!existsSync(u)) continue;
  const j = JSON.parse(readFileSync(u, 'utf8')), mm = C.mergeLinks([j.links], []);
  ok(mm.length === j.links.length, f + ': all entries valid (' + mm.length + '/' + j.links.length + ')');
  ok(new Set(j.links.map(x => x.id)).size === j.links.length, f + ': unique ids');
  ok(j.links.every(x => x.author === '지구별 선생님' && x.title.length <= 30 && x.desc.length <= 120), f + ': author/lengths');
}
console.log('gallery links ok', n);
