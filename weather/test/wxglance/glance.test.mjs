// node weather/test/wxglance/glance.test.mjs — 「날씨 자세히」 오늘 한눈에(js/wx-glance.js) 시험
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const G = globalThis; G.window = G;
const run = (f) => vm.runInThisContext(readFileSync(new URL('../../js/' + f, import.meta.url), 'utf8'), { filename: f });
run('temp-bands.js'); run('wx-glance.js');
const W = G.JMWxGlance, TB = G.JMTempBands;
let n = 0; const fails = [];
const ok = (c, m) => { n++; if (!c) { fails.push(m); console.log('FAIL', m); } };

// 낱말은 temp-bands 4칸과 같아요(체감 우선)
for (let t = -15; t <= 38; t++) { const w = W.wordOf(t, null); ok(w && w.word === TB.simple4(t).word, 'word ' + t); }
ok(W.wordOf(null, 20).word === TB.simple4(20).word, '기온만 있어도 낱말');
ok(W.wordOf(3, 25).word === TB.simple4(3).word, '체감이 우선');
ok(W.wordOf(null, null) === null, '값 없으면 null');
// 비: 시간별 단순 판정
const now = new Date(2026, 11, 6, 9, 20);
const tl = (arr) => arr.map(([h, p, st]) => ({ date: '2026-12-06', hour: h, precipProb: p, state: st || 'clear' }));
ok(W.rainFromTimeline(tl([[9, 10], [10, 10]]), now).status === 'none', '비 없음');
const r1 = W.rainFromTimeline(tl([[9, 10], [10, 70]]), now); ok(r1.status === 'need' && r1.when === 'soon' && r1.at === '10:00', '곧 비');
ok(W.rainFromTimeline(tl([[9, 10, 'rain']]), now).when === 'now', '지금 비');
ok(W.rainFromTimeline(tl([[9, 10]]), now).status === 'unknown', '빠진 시간은 모름');
ok(W.rainFromTimeline([], now).status === 'unknown', '자료 없음');
// html: 값 없는 칸 숨김 · 큰 낱말
const full = W.html({ temp: 7, feels: 5, hi: 9, lo: 1, pop: 10, icon: 'x.png', isNow: true, rain: { status: 'none' }, dust: { grade: 3, word: '나쁨', face: 'f.png' }, sunrise: '7:30', sunset: '17:20' });
ok(/쌀쌀해요|추워요/.test(full) && full.includes('wxg-hero'), '큰 낱말');
ok(full.includes('비가 안 와요') && full.includes('나쁨') && full.includes('7:30') && full.includes('17:20') && full.includes('체감'), '칸 모두');
const bare = W.html({ temp: 7, isNow: true });
ok(!bare.includes('wxg-tiles') && !bare.includes('미세먼지') && !bare.includes('해 뜸'), '없는 값은 숨김');
const tomo = W.html({ temp: 7, hi: 9, lo: 1, pop: 60, isNow: false, dayLabel: '내일', dust: { grade: 3, word: '나쁨' }, sunrise: '7:30' });
ok(!tomo.includes('미세먼지') && !tomo.includes('해 뜸') && tomo.includes('최고'), '내일은 먼지·해 숨김');
ok(W.sayOf({ temp: 7, isNow: true, rain: { status: 'need', when: 'now' }, dust: { word: '나쁨' } }).includes('비가 와요'), '읽기 문장');
console.log(fails.length ? 'FAIL ' + fails.length + '/' + n : 'OK ' + n);
process.exit(fails.length ? 1 : 0);
