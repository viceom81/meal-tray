// node weather/test/dress/rain.test.mjs — 「밖으로 나왔어요」 비 올 준비 판정(JMDressRules.rainJudge · evaluate 의 rj)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const noop = () => {};
const win = {
  localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  location: { search: '' }, addEventListener: noop, setInterval: noop, setTimeout: noop, clearInterval: noop, clearTimeout: noop,
  document: { readyState: 'loading', getElementById: () => null, addEventListener: noop, querySelector: () => null, createElement: () => ({ style: {}, appendChild: noop, setAttribute: noop }), head: { appendChild: noop } },
  CustomEvent: class {}, URLSearchParams, Date, Math, JSON, console, Intl,
};
win.window = win; win.globalThis = win;
vm.createContext(win);
const dir = new URL('../../js/', import.meta.url);
for (const f of ['config.js', 'temp-bands.js', 'mascot-outfit.js', 'outfit-kit.js', 'dress-rules.js']) vm.runInContext(readFileSync(new URL(f, dir), 'utf8'), win, { filename: f });
const R = win.JMDressRules;
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };

const pad = (x) => String(x).padStart(2, '0');
// 시간별 자료: 시작 시각부터 len칸, wet = { 'HH': {...덮어쓸 값} } (날짜가 넘어가도 이어서)
function series(startKey, len, wet = {}, drop = []) {
  const [d, hh] = startKey.split('T'); let ms = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), +hh.slice(0, 2)); const out = [];
  for (let i = 0; i < len; i++, ms += 3600000) {
    const t = new Date(ms), key = t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()) + 'T' + pad(t.getUTCHours()) + ':00';
    if (drop.includes(i)) continue;
    out.push(Object.assign({ time: key, state: 'clear', pty: 0, thunder: false, precipProb: 10, precip: 0, temp: 15 }, wet[i] || {}));
  }
  return out;
}
const dryCur = { state: 'clear', precipitating: false, pty: 0, precip: 0 };
const J = (now, tl, cur = dryCur, extra = {}) => R.rainJudge(Object.assign({ now, timeline: tl, current: cur }, extra));

// 1) 비 없음
let j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48)); ok(j.status === 'none', '비 없음 ' + JSON.stringify(j));
// 2) 지금 비(현재 날씨 · 강수량 · 하늘 상태 · 눈)
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48), { state: 'rain', precipitating: true }); ok(j.status === 'need' && j.when === 'now', '지금 비 ' + JSON.stringify(j));
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48), { state: 'clear', precip: 0.2 }); ok(j.status === 'need' && j.when === 'now', '지금 강수량 ' + JSON.stringify(j));
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48), { state: 'snow', precipitating: true }); ok(j.status === 'need', '지금 눈');
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48), dryCur, { env: { rainRate: 1 } }); ok(j.status === 'need' && j.when === 'now', 'JM_ENV 비');
// 3) 1시간 뒤 비 · 2시간 뒤(경계) · 3시간 뒤 비 아님
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48, { 11: { state: 'rain', pty: 1 } })); ok(j.status === 'need' && j.when === 'soon' && j.at === '11:00', '1시간 뒤 비 ' + JSON.stringify(j));
j = J('2026-12-06T10:30', series('2026-12-06T00:00', 48, { 12: { precipProb: 60 } })); ok(j.status === 'need' && j.when === 'soon', '10:30 에 12시 칸(2시간 안) 확률 60 ' + JSON.stringify(j));
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48, { 12: { precipProb: 60 } })); ok(j.status === 'none', '10:00 에 12시 칸은 2시간 밖 ' + JSON.stringify(j));
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48, { 13: { state: 'rain', pty: 1, precipProb: 90, precip: 3 } })); ok(j.status === 'none', '3시간 뒤 비 → 필요 없음 ' + JSON.stringify(j));
// 기준값: 확률 39 아님·40 필요, 강수량 0.1, 하늘 상태만 소나기
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48, { 11: { precipProb: 39 } })); ok(j.status === 'none', '확률 39 는 아직 아니에요');
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48, { 11: { precipProb: 40 } })); ok(j.status === 'need', '확률 40 부터');
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48, { 11: { precip: 0.1 } })); ok(j.status === 'need', '강수량 > 0');
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48, { 11: { state: 'shower' } })); ok(j.status === 'need', '하늘 상태 소나기');
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48, { 11: { precipProb: 60 } }), dryCur, {}); ok(R.rainJudge({ now: '2026-12-06T10:00', timeline: series('2026-12-06T00:00', 48, { 11: { precipProb: 60 } }), current: dryCur }, { prob: 70 }).status === 'none', 'cfg prob 70 이면 60 은 아니에요');
ok(R.rainJudge({ now: '2026-12-06T10:00', timeline: series('2026-12-06T00:00', 48, { 12: { precipProb: 60 } }), current: dryCur }, { hours: 3 }).status === 'need', 'cfg hours 3 이면 12시 칸 포함');
// 4) 자료 없음 · 연습(예시) 자료 · 일부 빠짐
j = J('2026-12-06T10:00', []); ok(j.status === 'unknown', '자료 없음 ' + JSON.stringify(j));
j = R.rainJudge({ now: '2026-12-06T10:00', timeline: series('2026-12-06T00:00', 48), current: dryCur, sample: true }); ok(j.status === 'unknown' && j.reason === 'sample', '예시 자료는 모름');
j = J('2026-12-06T10:00', series('2026-12-06T00:00', 48, {}, [11])); ok(j.status === 'unknown' && j.reason === 'partial', '11시 칸 빠짐 → 모름(필요 없음 단정 안 해요) ' + JSON.stringify(j));
j = J('2026-12-06T10:30', series('2026-12-06T00:00', 48, { 12: { state: 'rain' } }, [11])); ok(j.status === 'need', '빠진 칸이 있어도 비 신호가 있으면 필요');
j = J('2026-12-06T10:00', series('2026-12-05T00:00', 24)); ok(j.status === 'unknown', '어제 자료뿐 → 모름');
j = R.rainJudge({ now: 'xx', timeline: [] }); ok(j.status === 'unknown', '시각 이상');
// 5) 자정 넘김
j = J('2026-12-06T23:00', series('2026-12-06T00:00', 48, { 24: { state: 'rain' } })); ok(j.status === 'need' && j.when === 'soon' && j.at === '00:00', '23시 → 0시 비 ' + JSON.stringify(j));
j = J('2026-12-06T23:30', series('2026-12-06T00:00', 48)); ok(j.status === 'none', '자정 넘겨도 맑음');
j = J('2026-12-06T23:30', series('2026-12-06T00:00', 24)); ok(j.status === 'unknown', '자정 넘기는데 내일 자료가 없으면 모름 ' + JSON.stringify(j));
j = J('2026-12-31T23:00', series('2026-12-31T00:00', 48, { 24: { precipProb: 80 } })); ok(j.status === 'need' && j.at === '00:00', '연말 → 새해 ' + JSON.stringify(j));
ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(R.seoulNowKey(new Date('2026-12-06T15:30:00Z'))) && R.seoulNowKey(new Date('2026-12-06T15:30:00Z')) === '2026-12-07T00:30', '서울 시각 변환(UTC 15:30 → 다음 날 00:30)');

// 6) 화면 글(evaluate)
const P = R.mockPlan('clear'); const wear = (...ks) => { let w = ['tshirt', 'shorts']; for (const k of P.items.concat(ks)) if (!w.includes(k)) w = R.toggle(w, k).worn; return w; };
const none = { status: 'none', when: null }, need = { status: 'need', when: 'soon' }, nowN = { status: 'need', when: 'now' }, unk = { status: 'unknown' };
let e = R.evaluate(P, wear('raincoat', 'boots'), null, none); ok(!e.ok && e.say === '오늘은 비가 안 와요. 우비와 장화는 필요 없어요' && e.rainGear.join() === 'raincoat,boots' && e.off === 'raincoat', '필요 없음 + 우비·장화 ' + e.say);
e = R.evaluate(P, wear('umbrella'), null, none); ok(!e.ok && e.say === '오늘은 비가 안 와요. 우산은 필요 없어요' && e.rainGear.join() === 'umbrella', '우산 ' + e.say);
e = R.evaluate(P, wear('raincoat', 'boots', 'umbrella'), null, none); ok(e.say === '오늘은 비가 안 와요. 우비, 장화, 우산은 필요 없어요', '셋 ' + e.say);
e = R.evaluate(P, wear(), null, none); ok(e.ok, '필요 없음 · 안 입음 → 딱 좋아요');
e = R.evaluate(P, wear('raincoat', 'boots'), null, need); ok(e.ok, '곧 비 · 우비 입음 → 알맞아요(「필요 없어요」 안 나와요) ' + e.say);
e = R.evaluate(P, wear('boots'), null, need); ok(!e.ok && e.say === '곧 비가 와요. 우산이나 우비가 필요해요' && e.item === 'umbrella', '곧 비 · 장화만 → ' + e.say);
e = R.evaluate(P, wear(), null, need); ok(!e.ok && e.say === '곧 비가 와요. 우산이나 우비가 필요해요', '곧 비 · 안 입음 ' + e.say);
e = R.evaluate(P, wear(), null, nowN); ok(!e.ok && e.say === '비가 와요. 우산이나 우비가 필요해요', '지금 비 · 안 입음 ' + e.say);
e = R.evaluate(P, wear('umbrella'), null, need); ok(e.ok, '곧 비 · 우산 입음 알맞아요');
e = R.evaluate(P, wear('raincoat', 'boots'), null, unk); ok(e.ok && e.note === '예보를 못 받았어요' && !e.rainGear, '자료 없음 → 단정 안 해요(빼라고 하지 않고 안내만) ' + e.say);
e = R.evaluate(P, wear('raincoat', 'boots')); ok(!e.ok && /비가 안 와요\. 우비를 벗어 볼까요\?/.test(e.say), 'rj 없으면(연습) 예전 규칙 그대로');
// 7) 같은 낱말 규칙: 지금 비가 오는 연습 날씨는 규칙이 우비·우산을 정해요(rj 없음)
const PR = R.mockPlan('rain'); e = R.evaluate(PR, ['longsleeve', 'pants', 'cardigan']); ok(e.kind === 'wet' && /우산이 필요해요/.test(e.say), '연습 비 날씨는 그대로');

console.log(n + '개 확인, 실패 ' + fails + '개'); process.exit(fails ? 1 : 0);
