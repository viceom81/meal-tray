// node weather/test/dress/order.test.mjs — 「순서대로 입어요」: 어떤 날씨든 입는 순서가 끝까지 이어지고, 이른 옷에는 까닭을 말해요
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const noop = () => {};
const win = { localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, location: { search: '' }, addEventListener: noop, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop,
  document: { readyState: 'loading', getElementById: () => null, addEventListener: noop, querySelector: () => null, createElement: () => ({ style: {}, appendChild: noop, setAttribute: noop }), head: { appendChild: noop } },
  CustomEvent: class {}, URLSearchParams, Date, Math, JSON, console, encodeURIComponent };
win.window = win; win.globalThis = win; vm.createContext(win);
for (const f of ['config.js', 'temp-bands.js', 'mascot-outfit.js', 'outfit-kit.js', 'dress-rules.js', 'dress-order.js']) vm.runInContext(readFileSync(new URL('../../js/' + f, import.meta.url), 'utf8'), win, { filename: f });
const R = win.JMDressRules, O = win.JMDressOrder;
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };

// 1) 모든 연습 날씨 × 기온 × 친구: 끝까지 입을 수 있고, 꼭 필요한 옷이 빠지지 않아요
let plans = 0;
for (const m of R.MOCK) for (const t of ["", ...R.mockTemps(m.id).map((x) => x.id)]) for (const kids of [true, false]) {
  const plan = R.mockPlan(m.id, t || undefined), cls = R.classify(plan), s = O.stepsFor(plan, cls, kids), tag = `${m.id}/${t || '기본'}/${kids ? '율이' : '정이'}`; plans++;
  ok(s.length > 0 && s.length <= 8, `${tag} 1~8개 ${s}`);
  ok(new Set(s).size === s.length, `${tag} 겹침 없음 ${s}`);
  for (const k of plan.items) if (cls[k] === 'must' && O.KIND[k]) ok(s.includes(k), `${tag} 꼭 필요한 ${k} 있음 ${s}`);
  if (kids) ok(s.some((k) => O.kindOf(k) === 'shoes'), `${tag} 신발 있음`);
  const worn = []; let guard = 0;
  while (worn.length < s.length && guard++ < 20) {
    const k = O.nextOf(s, worn); if (!k) break;
    for (const lv of [1, 2, 3]) { const c = O.choicesFor(lv, s, worn); ok(c.includes(k), `${tag} 수준 ${lv} 고를 칸에 다음 옷 ${k}`); ok(new Set(c).size === c.length && c.every((x) => !worn.includes(x)), `${tag} 수준 ${lv} 칸 겹침 없음`); }
    worn.push(k);
  }
  ok(worn.length === s.length, `${tag} 끝까지 입어요 ${worn} / ${s}`);
  for (const k of s) { const h = O.howOf(k); ok(h && h.length >= 1 && h.every((x) => /요$/.test(x[0])), `${tag} ${k} 입는 방법`); }
}
ok(plans >= 40, '모든 날씨를 봤어요 ' + plans);

// 2) 순서는 하나만 정답이 아니에요: 윗옷·바지·양말은 아무거나 먼저 돼요
const S = ['longsleeve', 'pants', 'socks', 'padding', 'gloves', 'winterboots', 'umbrella'];
for (const k of ['longsleeve', 'pants', 'socks']) ok(O.missing(k, S, []) === null, k + ' 먼저 돼요');
// 3) 이른 옷은 까닭을 말해요
ok(O.missing('padding', S, []) === 'longsleeve' && O.why('padding', 'longsleeve') === '겉옷은 윗옷 위에 입어요.', '겉옷');
ok(O.missing('winterboots', S, ['pants']) === 'socks' && O.why('winterboots', 'socks') === '신발은 양말 위에 신어요.', '신발');
ok(O.missing('umbrella', S, S.slice(0, 5)) === 'winterboots', '우산은 맨 마지막');
ok(O.missing('gloves', S, ['longsleeve', 'pants', 'socks', 'padding']) === 'winterboots', '장갑은 신발 다음');
// 4) 눈 오는 날은 장갑이 빠지지 않아요
ok(O.stepsFor(R.mockPlan('snow'), R.classify(R.mockPlan('snow')), true).includes('gloves'), '눈: 장갑');

console.log(fails ? `실패 ${fails}/${n}` : `통과 ${n}`); process.exit(fails ? 1 : 0);
