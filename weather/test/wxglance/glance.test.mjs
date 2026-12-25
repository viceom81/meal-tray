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
for (let t = -15; t <= 38; t++) { const w = W.wordOf(t); ok(w && w.word === TB.simple4(t).word, 'word ' + t); }
ok(W.wordOf(9).word === '쌀쌀해요' && W.wordOf(9).id === 'cool', '9° → 쌀쌀해요(simple4)');
ok(W.wordOf(null) === null && W.wordOf(undefined) === null, '값 없으면 null');
// 큰 낱말·색은 표시 기온만 따라요 — 체감이 달라도 불변(체감 6°는 작은 칸에만)
for (const f of [-5, 0, 6, 9, 20, 33, null]) {
  const h = W.html({ temp: 9, feels: f, isNow: true });
  ok(h.includes('쌀쌀해요') && !h.includes('추워요') && h.includes(TB.simple4(9).bg), '체감 ' + f + ' 이어도 9° 낱말·색 불변');
  ok(W.sayOf({ temp: 9, feels: f, isNow: true }).includes('쌀쌀해요'), '음성도 같은 낱말 ' + f);
}
ok(W.html({ temp: 9, feels: 6, isNow: true }).includes('체감') && W.html({ temp: 9, feels: 6, isNow: true }).includes('6°'), '체감 6°는 작은 칸에 그대로');
ok(W.html({ temp: 9, feels: 6, isNow: true }).indexOf('wxg-word') > 0, '낱말 칸');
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
ok(full.includes('비가 안 와요') && full.includes('나쁨') && full.includes('체감 5°') && full.includes('최고 9°') && full.includes('최저 1°') && full.includes('class="wxg-view"'), '칸 모두 + 장면 자리');
ok(W.html({ temp: 7, isNow: true }, '<div class="outfit-row wxg-t">옷</div>').includes('wxg-tiles n1'), '옷차림 칸은 네 칸 안에');
const bare = W.html({ temp: 7, isNow: true });
ok(!bare.includes('wxg-tiles') && !bare.includes('미세먼지') && !bare.includes('체감'), '없는 값은 숨김');
const tomo = W.html({ temp: 7, hi: 9, lo: 1, pop: 60, isNow: false, dayLabel: '내일', dust: { grade: 3, word: '나쁨' }, sunrise: '7:30' });
ok(!tomo.includes('미세먼지') && tomo.includes('최고'), '내일은 먼지 숨김');
ok(W.sayOf({ temp: 7, isNow: true, rain: { status: 'need', when: 'now' }, dust: { word: '나쁨' } }).includes('비가 와요'), '읽기 문장');
// 바람: 지금 풍속을 알면 늘 칸이 있어요(그 단계의 작은 풍경 js/wind-art.js mini + wind-logic 낱말). 읽기 문장은 많이 부는 날(4 m/s 이상)만
run('wind-logic.js'); run('wind-art.js');
const wi = (ms, now = true) => ({ temp: 7, isNow: now, wind: ms });
for (const [ms, word, stage] of [[0, '바람 없어요', 0], [2, '살랑살랑', 1], [4, '씽씽', 2], [6, '씽씽', 2], [9, '휙휙 위험', 3]]) {
  const h = W.html(wi(ms)); ok(h.includes('wxg-t wind') && h.includes(word) && h.includes('data-sf="wind"') && /wa-mini/.test(h) && h.includes('data-s="' + stage + '"'), '바람 칸 ' + ms);
  ok(W.windy(wi(ms)) === ms >= 4 && W.sayOf(wi(ms)).includes('바람') === ms >= 4, '바람 문장 ' + ms);
}
for (const i of [wi(null), wi(6, false)]) ok(!W.windy(i) && !W.html(i).includes('wxg-t wind') && !W.sayOf(i).includes('바람'), '바람 칸 없음 ' + JSON.stringify(i));
ok(W.windOf(wi(2)).word === '살랑살랑', '약한 바람 낱말');
// 바람 칸: JMWindAct 없으면 아무것도 안 붙이고, 있으면 속성·▶·클릭 훅(가짜 DOM)
function fakeCell(label, val) {
  const attrs = {}, cl = new Set(), kids = [];
  const cell = { attrs, kids, textContent: label + val, classList: { add: (c) => cl.add(c), has: (c) => cl.has(c) }, getAttribute: (k) => attrs[k] ?? null, setAttribute: (k, v) => { attrs[k] = v; }, appendChild: (n) => { kids.push(n); },
    querySelector: (s) => s === 'small' ? { textContent: val } : null, isConnected: true, focus() {} };
  return cell;
}
const wind = fakeCell('바람', '4 m/s'), hum = fakeCell('비', '확률 10%');
const box = { querySelector: (s) => s === '.wxg-t.wind' ? wind : hum };
G.document = { createElement: () => ({ setAttribute() {}, set className(v) {}, set innerHTML(v) {} }), getElementById: () => null };
delete G.JMWindAct;
ok(W.markWind(box) === null && !wind.attrs['data-wx-cell'], 'JMWindAct 없으면 보통 칸');
let called = null;
G.JMWindAct = { open: (st, o) => { called = { st, o }; } };
ok(W.markWind(box) === wind && wind.attrs['data-wx-cell'] === 'wind' && wind.attrs.role === 'button' && wind.attrs.tabindex === '0' && !hum.attrs['data-wx-cell'], '바람 칸만 표시');
ok(wind.kids.length === 1, '▶ 눌러요 표시');
const stage = { children: [] }; G.document.getElementById = (id) => id === 'stage' ? stage : null;
G.JMBack = { reg: [], register(d) { this.reg.push(d); } };
const el = { isConnected: true, querySelector: (s) => ({ click() { el.closed = true; } }) };
G.JMWindAct.open = (st, o) => { called = { st, o }; st.children.push(el); };
ok(W.openWind(wind) === true && called.st === stage && called.o.wind === 4 && called.o.level === undefined && typeof called.o.onClose === 'function', '열기: 스테이지·풍속 4');
ok(G.JMBack.reg.length === 1 && G.JMBack.reg[0].root() === el, '뒤로가기에 활동 겹 등록');
G.JMBack.reg[0].close(el); ok(el.closed === true, '뒤로가기=활동 닫기 단추');
called.o.onClose(); ok(W.openWind(wind) === true, '닫힌 뒤 다시 열기');
console.log(fails.length ? 'FAIL ' + fails.length + '/' + n : 'OK ' + n);
process.exit(fails.length ? 1 : 0);
