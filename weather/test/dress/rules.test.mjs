// node weather/test/dress/rules.test.mjs — 「오늘 뭐 입을까?」 판단 규칙이 마스코트 규칙(config.js mascotOutfit · JMOutfit.compute)과 맞는지
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const noop = () => {};
const win = {
  localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  location: { search: '' }, addEventListener: noop, setInterval: noop, setTimeout: noop, clearInterval: noop, clearTimeout: noop,
  document: { readyState: 'loading', getElementById: () => null, addEventListener: noop, querySelector: () => null, createElement: () => ({ style: {}, appendChild: noop, setAttribute: noop }), head: { appendChild: noop } },
  CustomEvent: class {}, URLSearchParams, Date, Math, JSON, console,
};
win.window = win; win.globalThis = win;
vm.createContext(win);
const dir = new URL('../../js/', import.meta.url);
for (const f of ['config.js', 'temp-bands.js', 'mascot-outfit.js', 'outfit-kit.js', 'dress-rules.js']) vm.runInContext(readFileSync(new URL(f, dir), 'utf8'), win, { filename: f });
const R = win.JMDressRules, J = win.JMOutfit, K = win.JMOutfitKit;
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };

// 0) 기온 숫자를 새로 적지 않았는지: dress-rules.js 안에 '°' 경계·bands 숫자 비교가 없어야 해요
const src = readFileSync(new URL('dress-rules.js', dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
ok(!/feels\s*[<>]=?\s*-?\d|temp\s*[<>]=?\s*-?\d|band\w*\s*[<>]=?\s*\d/.test(src), '기온 숫자 비교가 없어요');

// 1) 6가지 시험 날씨 — 필요한 옷은 mascotOutfit 규칙과 같아요
const SIX = ['clear', 'rain', 'snow', 'heat', 'coldwave', 'dust'];
for (const id of SIX) {
  const M = R.mockOf(id), p = R.mockPlan(id), raw = J.compute(M.env, M.dust, { noSpecial: true });
  ok(p && JSON.stringify(p.items) === JSON.stringify(K.itemsFromLayers(raw.baseLayers || raw.layers)), id + ' 정답 = 규칙 결과 ' + (p && p.items));
  const c4 = R.cat4(p); ok(c4 && ['hot', 'warm', 'cool', 'cold'].includes(c4.id) && c4.word === win.JMTempBands.s4OfBand(p.band).word, id + ' 4칸 ' + (c4 && c4.id));
  console.log(id.padEnd(9), p.band.padEnd(8), c4.word.padEnd(5), R.sky(p).kind.padEnd(8), p.items.join(' '));
  // 정답대로 입으면 「딱 좋아요」
  let w = ['tshirt', 'shorts']; for (const k of p.items) if (!w.includes(k)) w = R.toggle(w, k).worn;
  const ev = R.evaluate(p, w); ok(ev.ok, id + ' 정답대로 입으면 딱 좋아요 ' + JSON.stringify(ev.say) + ' ' + w);
  // 수준 4/8: 필수가 다 보여요, 개수 맞아요
  for (const lv of [4, 8]) {
    const ch = R.choices(p, lv, 3), cls = R.classify(p);
    ok(ch.items.length === lv, id + ' 수준' + lv + ' 칸 수 ' + ch.items.length);
    const must = p.items.filter((k) => cls[k] === 'must' && !ch.start.includes(k) && k !== 'tshirt' && k !== 'shorts');
    ok(must.slice(0, lv - 1).every((k) => ch.items.includes(k)), id + ' 수준' + lv + ' 필수 보임 ' + must + ' / ' + ch.items);
    let w2 = ch.start.slice(); for (const k of p.items) if (ch.items.includes(k) && !w2.includes(k)) w2 = R.toggle(w2, k).worn;
    ok(R.evaluate(p, w2, ch.items).ok, id + ' 수준' + lv + ' 보이는 정답만 입어도 딱 좋아요 ' + R.evaluate(p, w2, ch.items).say);
  }
}
// 2) 부족한 것 하나만 — 장면 종류가 날씨와 맞아요
const base = ['tshirt', 'shorts'];
let e = R.evaluate(R.mockPlan('rain'), ['longsleeve', 'pants', 'cardigan']); ok(e.kind === 'wet' && e.item === 'umbrella' && /우산이 필요해요/.test(e.say), '비 + 우산 없음 → 젖음 · 우산이 필요해요 ' + e.say);
e = R.evaluate(R.mockPlan('snow'), base); ok(e.kind === 'wet' || e.kind === 'cold', '눈 + 반팔 → 젖음/추움 ' + e.kind);
e = R.evaluate(R.mockPlan('coldwave'), ['longsleeve', 'pants']); ok(e.kind === 'cold' && /외투/.test(e.say), '한파 + 겉옷 없음 → 추워요, 외투 ' + e.say);
e = R.evaluate(R.mockPlan('coldwave'), ['longsleeve', 'pants', 'cardigan']); ok(e.kind === 'cold' && /따뜻한 외투/.test(e.say), '한파 + 가디건 → 더 따뜻한 외투 ' + e.say);
e = R.evaluate(R.mockPlan('heat'), ['tshirt', 'shorts', 'padding']); ok(e.kind === 'hot', '폭염 + 패딩 → 더워요 ' + e.say);
e = R.evaluate(R.mockPlan('heat'), ['longsleeve', 'shorts']); ok(e.kind === 'hot' && e.item === 'longsleeve', '폭염 + 긴팔 → 반팔이 좋겠어요 ' + e.say);
e = R.evaluate(R.mockPlan('dust'), (() => { let w = base; for (const k of R.mockPlan('dust').items) if (k !== 'mask') w = R.toggle(w, k).worn; return w; })()); ok(e.kind === 'dust' && /마스크/.test(e.say), '미세먼지 + 마스크 없음 → 콜록 ' + e.say);
e = R.evaluate(R.mockPlan('thunder'), ['longsleeve', 'pants', 'umbrella']); ok(e.kind === 'thunder', '천둥 + 우산 → 우산을 접어요 ' + e.say);
e = R.evaluate(R.mockPlan('fog'), (() => { let w = base; for (const k of R.mockPlan('fog').items) if (k !== 'vest') w = R.toggle(w, k).worn; return w; })()); ok(e.kind === 'fog', '안개 + 조끼 없음 → 조끼 ' + e.say);
// 맑은 날 우산은 괜찮아요(벌점 없음, 부족한 것만)
let pc = R.mockPlan('clear'), wc = base; for (const k of pc.items) wc = R.toggle(wc, k).worn; wc = R.toggle(wc, 'umbrella').worn;
ok(R.evaluate(pc, wc).ok, '맑은 날 우산을 더 들어도 딱 좋아요');
// 3) 입기·벗기
let t = R.toggle(base, 'longsleeve'); ok(t.worn.includes('longsleeve') && !t.worn.includes('tshirt'), '긴팔 입으면 반팔 자리를 바꿔요');
t = R.toggle(t.worn, 'longsleeve'); ok(t.worn.includes('tshirt') && !t.worn.includes('longsleeve') && t.action === 'off', '긴팔을 다시 누르면 벗고 반팔로');
t = R.toggle(['tshirt', 'shorts', 'coat'], 'padding'); ok(t.worn.includes('padding') && !t.worn.includes('coat'), '겉옷은 하나만');
t = R.toggle(['tshirt', 'shorts'], 'tshirt'); ok(t.action === 'keep' && t.worn.includes('tshirt'), '반팔은 벗지 않아요(맨몸 금지)');
t = R.toggle(['tshirt', 'shorts', 'boots'], 'sandals'); ok(t.worn.includes('sandals') && !t.worn.includes('boots'), '신발은 한 켤레만(샌들 ↔ 장화)');
t = R.toggle(['tshirt', 'shorts', 'sandals'], 'winterboots'); ok(t.worn.includes('winterboots') && !t.worn.includes('sandals'), '신발은 한 켤레만(털장화 ↔ 샌들)');
// 샌들: 쌀쌀해요·추워요 칸이면 발이 추워요(기온 공용 4칸으로 판단)
{ const p = R.forChar(R.mockPlan('coldwave'), 'svg'); let w = ['tshirt', 'shorts']; for (const k of p.items) w = R.toggle(w, k).worn; w = R.toggle(w, 'sandals').worn;
  const e2 = R.evaluate(p, w); ok(e2.kind === 'cold' && /발이 추워요/.test(e2.say) && /신으면/.test(e2.say), '한파 + 샌들 → 발이 추워요 ' + e2.say); }
{ const p = R.mockPlan('heat'); let w = ['tshirt', 'shorts']; for (const k of p.items) w = R.toggle(w, k).worn; w = R.toggle(w, 'sandals').worn; ok(R.evaluate(p, w).ok, '폭염 + 샌들 → 딱 좋아요'); }
// 더울 때 소품은 「벗어도 돼요」(벗길 때 동사는 벗어요)
{ const p = R.mockPlan('heat'); let w = ['tshirt', 'shorts']; for (const k of p.items) w = R.toggle(w, k).worn; w = R.toggle(w, 'scarf').worn; const e3 = R.evaluate(p, w); ok(e3.kind === 'hot' && /벗어도 돼요/.test(e3.say), '폭염 + 목도리 → 벗어도 돼요 ' + e3.say); }
// 율이·별이 칸에는 그림이 있는 옷만(가디건 등은 얇은 겉옷 하나로) · 정이·무니 칸에는 샌들·얇은 겉옷이 없어요
ok(!R.availFor('svg').includes('cardigan') && R.availFor('svg').includes('jacket') && R.availFor('svg').includes('sandals'), '율이·별이 옷 목록');
ok(!R.availFor('mascot').includes('sandals') && !R.availFor('mascot').includes('jacket'), '정이·무니 옷 목록');
// 4) 4칸: 기온 공용 모듈(js/temp-bands.js)과 같아요
const B = win.WEATHER_CONFIG.mascotOutfit.bands, map = {};
for (const b of B) { if (b.max > 60) { map[b.key] = R.cat4(K.plan({ temp: 35, cloud: 0.5, sunAlt: 30, windSpeed: 0, humidity: 50 }, 0, true)).id; continue; } const t0 = b.max - 0.5; const p = K.plan({ temp: t0, cloud: 0.5, sunAlt: 30, windSpeed: 0, humidity: 50 }, 0, true); map[b.key] = R.cat4(p).id; }
ok(map.hot === 'hot' && map.warm === 'hot' && map.mild === 'warm' && map.brisk === 'cool' && map.cool === 'cool' && map.chilly === 'cold' && map.cold === 'cold' && map.freezing === 'cold', '4칸 묶음 ' + JSON.stringify(map));
// 5) 하늘 모습 9가지 연습 날씨
for (const M of R.MOCK) { const s = R.sky(R.mockPlan(M.id)).kind; ok(s, M.id + ' 하늘 ' + s); }
ok(R.sky(R.mockPlan('thunder')).kind === 'thunder' && R.sky(R.mockPlan('fog')).kind === 'fog' && R.sky(R.mockPlan('yellowdust')).kind === 'yellowdust' && R.sky(R.mockPlan('heat')).kind === 'heat' && R.sky(R.mockPlan('coldwave')).kind === 'coldwave', '빈 아이콘 날씨(천둥·안개·황사·폭염·한파) 하늘');
console.log(fails ? '실패 ' + fails + ' / ' + n : '모두 통과 (' + n + ')');
process.exit(fails ? 1 : 0);
