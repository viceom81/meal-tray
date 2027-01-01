// 작년 계획서 고치기 시험:  node --test plan-fix/test/core.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
new Function('window', readFileSync(new URL('../../weather/js/util.js', import.meta.url), 'utf8'))(globalThis);
const need = createRequire(import.meta.url), S = need('../core.js'), SAMPLE = need('../sample.js');
const ab = u => u.buffer.slice(u.byteOffset, u.byteOffset + u.length);
const buf = () => ab(Buffer.from(SAMPLE, 'base64'));
// 글줄만으로 만든 가짜 문서
const fake = (...t) => ({ lines: t.map((text, id) => ({ id, sec: 0, text, pos: [], segs: [], up: -1 })) });
const turn = (t, more = []) => { const d = fake(t), p = S.plan(d, 2026, 2027); more.forEach(i => { p.more[i] = true; }); const b = S.build(d, p); return b.get(0)?.text ?? t; };

test('2027년 공휴일이 월력요항과 같아요', () => {
  assert.equal(Object.keys(S.holidays(2027)).sort().map(x => x.slice(5)).join(' '), '01-01 02-06 02-07 02-08 02-09 03-01 05-01 05-03 05-05 05-13 06-06 07-17 07-19 08-15 08-16 09-14 09-15 09-16 10-03 10-04 10-09 10-11 12-25 12-27');
  assert.equal(S.holidays(2025)['2025-07-17'], undefined);
  assert.ok(S.holidays(2025)['2025-05-06'] && S.holidays(2025)['2025-10-08']); // 어린이날과 부처님오신날이 겹친 해, 추석 연휴가 일요일과 겹친 해
});

test('날짜는 쓰던 모양 그대로, 요일을 맞춰 바꿔요', () => {
  for (const [a, z] of [
    ['일시: 2026. 5. 15.(금) 09:00 ~ 14:30', '일시: 2027. 5. 14.(금) 09:00 ~ 14:30'],
    ['2026년 11월 13일(금)까지', '2027년 11월 12일(금)까지'],
    ['2026.05.15(금요일)', '2027.05.14(금요일)'],
    ["'26. 5. 15.(금)", "'27. 5. 14.(금)"],
    ['5/15(금) 모임', '5/14(금) 모임'],
    ['5. 11.(월) ~ 15.(금)', '5. 10.(월) ~ 14.(금)'],
    ['2026. 5. 11.(월) ~ 5. 15.(금)', '2027. 5. 10.(월) ~ 5. 14.(금)'],
    ['2026. 6. 1.(월) ~ 5.(금)', '2027. 5. 31.(월) ~ 6. 4.(금)'],
    ['기간: 2026. 3. ~ 2027. 2.', '기간: 2027. 3. ~ 2028. 2.'],
    ['26학년도 1학기', '27학년도 1학기'],
    ['2026학년도 겨울 방학 1월 8일(금)', '2027학년도 겨울 방학 1월 7일(금)'],
    ['2026. 5. 12.까지 제출', '2027. 5. 12.까지 제출'], // 요일이 없으면 같은 날짜
    ['2026. 5. 15.까지 제출', '2027. 5. 14.까지 제출'], // 그 날짜가 토요일이 되면 같은 요일
  ]) assert.equal(turn(a), z);
});

test('바꾸면 안 되는 것은 그대로 둬요', () => {
  for (const s of ['학교안전법(2015. 1. 20. 일부개정)', '조례 제5832호, 2015.4.2.', '한글2020', '버전 1.2.3', '09:40 ~ 10:00', '2,026원', 'https://example.com/2026-05-15', '2025학년도 결과', '02-2026-1234', '학생 2026명', '초등 1학년 1,2반'])
    assert.equal(turn(s), s);
  assert.equal(turn('2025학년도 결과', [0]), '2026학년도 결과');
  assert.equal(turn('제12회 잔치', [0]), '제13회 잔치');
  assert.equal(turn('5. 12.까지 제출'), '5. 12.까지 제출'); // 물어만 봐요
  const d = fake('5. 12.까지 제출'), p = S.plan(d, 2026, 2027);
  assert.deepEqual(S.leftovers(d, p, S.build(d, p)).map(o => o.why), ['loose']);
});

test('연습 문서: 바뀐 글자만 다르고 나머지는 똑같아요', async () => {
  const d = await S.open(buf()), p = S.plan(d, S.baseYear(d), 2027);
  assert.equal(p.base, 2026);
  assert.deepEqual(p.dates.map(g => [g.old, g.next]), [['2026-04-28', '2027-04-27'], ['2026-05-08', '2027-05-07'], ['2026-05-15', '2027-05-14']]);
  const id = s => d.lines.find(l => l.text.includes(s)).id, num = (s, old, now) => { p.nums[p.marks.findIndex(m => m.line === id(s) && m.old === old && m.kind === 'num')] = now; };
  num('5개 반', '5', '4'); num('5개 반', '118', '96');
  p.hand[id('가람')] = '나래 <생태>숲 & 공원';
  const b = S.build(d, p), why = S.leftovers(d, p, b).map(o => o.why);
  for (const w of ['law', 'other', 'url', 'nth', 'ask']) assert.ok(why.includes(w), w);
  const e = await S.open(ab(await S.save(d, b))), raw = (x, n) => Buffer.from(x.files.find(f => f.name === n).raw), same = n => raw(e, n).equals(raw(d, n));
  assert.deepEqual(e.files.map(f => f.name), d.files.map(f => f.name));
  assert.ok(same('Contents/header.xml') && same('mimetype') && !same('Contents/content.hpf'));
  const t = e.lines.map(l => l.text);
  for (const s of ['2027학년도 3학년 현장체험학습 운영 계획', '2027. 5. 14.(금) 09:00 ~ 14:30', '3학년 4개 반 96명', '5. 7.(금)까지 담임교사에게 제출', '나래 <생태>숲 & 공원', '1. 학교안전사고 예방 및 보상에 관한 법률(2024. 3. 19. 일부개정)']) assert.ok(t.includes(s), s);
  const tags = x => x.replace(/>[^<]*</g, '><');
  assert.equal(tags(e.secs[0].xml), tags(d.secs[0].xml));
  assert.deepEqual(d.lines.filter((l, i) => l.text !== t[i]).map(l => l.id), [...b.keys()]);
});

test('줄 자리 정보는 바뀐 문단과 그 바깥 문단에서만 지워요', async () => {
  const d = await S.open(buf()), seg = '<hp:linesegarray><hp:lineseg textpos="0"/></hp:linesegarray>', files = [];
  for (const f of d.files) files.push(f.name === 'Contents/section0.xml' ? await S.writeText(f, d.secs[0].xml.replaceAll('</hp:p>', seg + '</hp:p>')) : f);
  const e = await S.open(ab(S.makeZip(files))), b = S.build(e, S.plan(e, 2026, 2027)), g = await S.open(ab(await S.save(e, b)));
  const hit = new Set(); for (const id of b.keys()) for (let q = e.lines[id]; q; q = e.lines[q.up]) hit.add(q.id);
  assert.deepEqual(g.lines.filter(l => !l.segs.length).map(l => l.id), [...hit].sort((x, y) => x - y));
});

test('옛 한글 파일이나 다른 파일이면 알려 줘요, 새 파일 이름', async () => {
  await assert.rejects(S.open(new Uint8Array([0xD0, 0xCF, 0x11, 0xE0, 0, 0, 0, 0, 0, 0]).buffer), e => e.code === 'hwp');
  await assert.rejects(S.open(new Uint8Array(30).buffer), e => e.code === 'not-hwpx');
  assert.equal(S.newName('2026학년도 체험 계획.hwpx', 2026, 2027), '2027학년도 체험 계획.hwpx');
  assert.equal(S.newName('체험 계획.hwpx', 2026, 2027), '체험 계획_2027.hwpx');
});
