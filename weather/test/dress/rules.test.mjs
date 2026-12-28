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
// 더울 때 소품은 「○○을 벗어 볼까요?」 + [벗을래요]
{ const p = R.mockPlan('heat'); let w = ['tshirt', 'shorts']; for (const k of p.items) w = R.toggle(w, k).worn; w = R.toggle(w, 'scarf').worn; const e3 = R.evaluate(p, w); ok(e3.kind === 'hot' && /목도리를 벗어 볼까요\?/.test(e3.say) && e3.off === 'scarf', '폭염 + 목도리 → 목도리를 벗어 볼까요? ' + e3.say); }
// 율이·별이 칸에는 그림이 있는 옷만(잠바·트렌치코트는 바람막이로) · 정이·무니 칸에는 새 옷이 없어요
const NEWK = ['sandals', 'sweatshirt', 'hoodie', 'longpadding', 'socks', 'longsocks', 'sneakers', 'fingergloves'];
ok(['cardigan', 'windbreaker', 'coat', 'padding'].concat(NEWK).every((k) => R.availFor('svg').includes(k)) && !['jumper', 'trench', 'jacket'].some((k) => R.ALL.includes('jacket') || R.availFor('svg').includes(k)), '율이·별이 옷 목록');
ok(!NEWK.some((k) => R.availFor('mascot').includes(k)) && ['cardigan', 'windbreaker', 'jumper', 'trench', 'coat', 'padding'].every((k) => R.availFor('mascot').includes(k)), '정이·무니 옷 목록');
// 이름: 율이·별이는 짧은 패딩·손모아장갑, 정이·무니는 패딩·장갑
R.useChar('svg'); ok(R.label('padding') === '짧은 패딩' && R.label('gloves') === '손모아장갑' && R.label('raincoat') === '비옷' && R.label('tshirt') === '반소매 티셔츠', '율이·별이 옷 이름');
R.useChar('mascot'); ok(R.label('padding') === '패딩' && R.label('gloves') === '장갑', '정이·무니 옷 이름');
// 「8개」: 양말·운동화와 비슷한 옷 짝이 함께 나오고, 양말·운동화를 신은 채 시작해요. 「4개」·정이·무니는 예전 그대로
{ const p = R.forChar(R.mockPlan('snow'), 'svg'), av = R.availFor('svg'), c = R.choices(p, 8, 3, av), c4 = R.choices(p, 4, 3, av), cm = R.choices(R.mockPlan('snow'), 8, 3);
  ok(c.foot && ['socks', 'longsocks', 'sneakers', 'padding', 'longpadding', 'coat', 'gloves', 'fingergloves'].every((k) => c.items.includes(k)) && c.start.join() === 'tshirt,shorts,socks,sneakers', '눈 8개 ' + c.items);
  ok(!c4.foot && c4.items.length === 4 && c4.start.length === 2 && !c4.items.includes('socks'), '4개 그대로 ' + c4.items);
  ok(!cm.foot && cm.items.length === 8, '정이·무니 8개 ' + cm.items); }
// 같은 일을 하는 옷은 어느 쪽이든 맞아요(롱패딩 · 손가락장갑 · 후드티), 양말·장갑은 한 켤레만
for (const id of ['snow', 'coldwave']) { const p = R.forChar(R.mockPlan(id), 'svg'); let w = ['tshirt', 'shorts']; for (const k of p.items) w = R.toggle(w, k).worn;
  for (const k of ['longpadding', 'fingergloves', 'hoodie']) w = R.toggle(w, k).worn;
  ok(!w.includes('padding') && !w.includes('gloves') && !w.includes('longsleeve'), '바꿔 입기 ' + w);
  const e = R.evaluate(p, w); ok(e.ok && !(e.tip && e.tip.item === 'gloves'), id + ' 롱패딩·손가락장갑·후드티 ' + e.say); }
// 코트 날(1도): 코트가 나오고, 코트·패딩 어느 쪽을 입어도 맞아요. 아주 추운 날 코트도 괜찮아요
{ const p = R.forChar(R.mockPlan('clear', 'cold'), 'svg'); ok(p.items.includes('coat') || p.items.includes('padding'), '추운 날 겉옷 ' + p.items);
  const q = Object.assign({}, p, { band: 'chilly', items: ['pants', 'longsleeve', 'coat'] }); for (const o of ['coat', 'padding', 'longpadding']) { const e = R.evaluate(q, ['pants', 'sweatshirt', o]); ok(e.ok, '코트 날 ' + o + ' ' + e.say); }
  ok(R.choices(q, 8, 3, R.availFor('svg')).items.join().includes('coat,padding'), '코트 날에는 짧은 패딩도 나란히'); }
for (const k of ['longpadding', 'coat', 'fingergloves', 'sweatshirt', 'hoodie']) { const p = R.forChar(R.mockPlan('heat'), 'svg'); let w = ['tshirt', 'shorts']; for (const x of p.items) w = R.toggle(w, x).worn; const e = R.evaluate(p, R.toggle(w, k).worn); ok(e.kind === 'hot' && e.off === k, '폭염 + ' + k + ' ' + e.say); }
ok(R.toggle(['tshirt', 'shorts', 'socks'], 'longsocks').worn.join() === 'tshirt,shorts,longsocks', '양말은 한 켤레만');
ok(R.blockerOf(['tshirt', 'shorts', 'socks', 'sneakers'], 'socks') === 'sneakers', '신발 안의 양말 → 먼저 운동화');
// 신발을 안 신고 나가면 알려 주고, 양말만 없으면 살짝만
{ const p = Object.assign(R.forChar(R.mockPlan('clear'), 'svg'), { foot: true }); let w = ['tshirt', 'shorts']; for (const k of p.items) w = R.toggle(w, k).worn;
  let e = R.evaluate(p, w.concat('socks')); ok(!e.ok && e.kind === 'foot' && e.item === 'sneakers' && e.say === '발이 아파요. 운동화를 신으면 좋겠어요', '맨발 ' + e.say);
  e = R.evaluate(p, w.concat('sneakers')); ok(e.ok && e.tip.item === 'socks', '양말 없음 ' + JSON.stringify(e.tip));
  ok(R.evaluate(p, w.concat('longsocks', 'sneakers')).ok, '긴 양말 + 운동화'); }
// 날씨와 맞지 않는 옷: 맑은 날 우비·장화 / 더운 날 패딩 → 표시 + 「벗어 볼까요?」, 판정이 없는 옷(맑은 날 우산·마스크)은 표시 안 해요
{ const p = R.mockPlan('clear'); let w = ['tshirt', 'shorts']; for (const k of p.items) w = R.toggle(w, k).worn;
  let e4 = R.evaluate(p, R.toggle(w, 'raincoat').worn); ok(!e4.ok && e4.off === 'raincoat' && /비가 안 와요\. 비옷을 벗어 볼까요\?/.test(e4.say), '맑은 날 우비 → ' + e4.say);
  e4 = R.evaluate(p, R.toggle(w, 'boots').worn); ok(!e4.ok && e4.off === 'boots' && /장화를 벗어 볼까요\?/.test(e4.say), '맑은 날 장화 → ' + e4.say);
  e4 = R.evaluate(p, R.toggle(R.toggle(w, 'umbrella').worn, 'mask').worn); ok(e4.ok && !e4.off && !e4.unfit.length, '맑은 날 우산·마스크는 표시 안 해요'); }
{ const p = R.mockPlan('heat'); let w = ['tshirt', 'shorts']; for (const k of p.items) w = R.toggle(w, k).worn;
  const e5 = R.evaluate(p, R.toggle(w, 'padding').worn); ok(!e5.ok && e5.off === 'padding' && /패딩을 벗어 볼까요\?/.test(e5.say), '폭염 + 패딩 → ' + e5.say); }
{ const p = R.mockPlan('coldwave'); let w = ['tshirt', 'shorts']; for (const k of p.items) w = R.toggle(w, k).worn;
  const e6 = R.evaluate(p, R.toggle(w, 'fan').worn); ok(!e6.ok && e6.off === 'fan', '한파 + 부채 → ' + e6.say); }
// 율이·별이 v3: 니트·치마(옷 서랍) · 귀마개는 그대로(털모자로 바꾸지 않아요) · 머리띠(꾸미기)는 하나만 · 판정에서 빠져요
ok(R.availFor('svg').includes('knit') && R.availFor('svg').includes('skirt') && R.availFor('svg').includes('earmuffs') && !R.availFor('mascot').includes('knit') && !R.availFor('mascot').includes('skirt'), '니트·치마는 율이·별이 칸에만');
ok(R.CAT.knit === 'top' && R.CAT.skirt === 'bottom' && R.label('knit') === '니트' && R.label('skirt') === '치마', '니트 = 윗옷 · 치마 = 바지 자리');
ok(R.forChar(R.mockPlan('coldwave'), 'svg').items.includes('earmuffs'), '한파: 율이·별이도 귀마개');
ok(R.DECO.length === 3 && R.DECO.every((k) => !R.ALL.includes(k)), '머리띠 3종은 판정 목록(ALL) 밖');
{ let w = R.toggle(['tshirt', 'shorts'], 'hairband_ribbon').worn; w = R.toggle(w, 'hairband_flower_pink').worn; ok(w.includes('hairband_flower_pink') && !w.includes('hairband_ribbon'), '머리띠는 셋 중 하나만'); }
{ let w = R.toggle(['tshirt', 'shorts'], 'skirt').worn; ok(w.includes('skirt') && !w.includes('shorts'), '치마를 입으면 반바지 대신'); w = R.toggle(w, 'skirt').worn; ok(w.includes('shorts'), '치마를 벗으면 반바지로'); }
{ const p = R.forChar(R.mockPlan('snow'), 'svg'); let w = ['tshirt', 'shorts']; for (const k of p.items) w = R.toggle(w, k).worn;
  ok(R.evaluate(p, w).ok, '눈 + 정답 → 딱 좋아요');
  const e7 = R.evaluate(p, R.toggle(w, 'hairband_flower_yellow').worn); ok(e7.ok, '머리띠를 해도 판정은 같아요 ' + e7.say);
  const e8 = R.evaluate(p, R.toggle(w, 'skirt').worn); ok(!e8.ok && e8.item === 'pants' && /다리가 추워요/.test(e8.say), '눈 오는 날 치마 → 다리가 추워요 ' + e8.say);
  const e9 = R.evaluate(p, R.toggle(w, 'knit').worn); ok(e9.ok, '눈 오는 날 니트(+패딩) → 괜찮아요 ' + e9.say); }
{ const p = R.forChar(R.mockPlan('heat'), 'svg'); let w = ['tshirt', 'shorts']; for (const k of p.items) w = R.toggle(w, k).worn;
  const e10 = R.evaluate(p, R.toggle(w, 'knit').worn); ok(!e10.ok && e10.off === 'knit' && e10.say === '더워요. 니트를 벗어 볼까요?', '폭염 + 니트 → ' + e10.say);
  ok(R.evaluate(p, R.toggle(w, 'skirt').worn).ok, '폭염 + 치마 → 딱 좋아요'); }
ok(R.blockerOf(['knit', 'pants', 'padding'], 'knit') === 'padding' && R.blockerOf(['tshirt', 'skirt', 'boots'], 'skirt') === null, '패딩 안의 니트 · 치마는 장화와 상관없어요');
ok(R.blockerOf(['tshirt', 'shorts', 'hairband_ribbon', 'beanie'], 'hairband_ribbon') === 'beanie' && R.blockerOf(['tshirt', 'shorts', 'hairband_ribbon'], 'hairband_ribbon') === null, '털모자 아래 머리띠 → 먼저 털모자');
// 겹친 옷 순서: 겉옷 안의 윗옷 · 장화 안의 바지 · 조끼 안의 겉옷
ok(R.blockerOf(['longsleeve', 'pants', 'padding'], 'longsleeve') === 'padding', '패딩 안의 긴팔 → 먼저 패딩');
ok(R.blockerOf(['longsleeve', 'pants', 'boots'], 'pants') === 'boots', '장화 안의 긴바지 → 먼저 장화');
ok(R.blockerOf(['longsleeve', 'pants', 'padding', 'vest'], 'padding') === 'vest', '조끼 안의 패딩 → 먼저 조끼');
ok(R.blockerOf(['longsleeve', 'pants', 'padding'], 'scarf') === null && R.blockerOf(['longsleeve', 'pants'], 'longsleeve') === null, '막는 옷 없음');
// 4) 4칸: 기온 공용 모듈(js/temp-bands.js)과 같아요
const B = win.WEATHER_CONFIG.mascotOutfit.bands, map = {};
for (const b of B) { if (b.max > 60) { map[b.key] = R.cat4(K.plan({ temp: 35, cloud: 0.5, sunAlt: 30, windSpeed: 0, humidity: 50 }, 0, true)).id; continue; } const t0 = b.max - 0.5; const p = K.plan({ temp: t0, cloud: 0.5, sunAlt: 30, windSpeed: 0, humidity: 50 }, 0, true); map[b.key] = R.cat4(p).id; }
ok(map.hot === 'hot' && map.warm === 'hot' && map.mild === 'warm' && map.brisk === 'cool' && map.cool === 'cool' && map.chilly === 'cold' && map.cold === 'cold' && map.freezing === 'cold', '4칸 묶음 ' + JSON.stringify(map));
// 5) 하늘 모습 9가지 연습 날씨
for (const M of R.MOCK) { const s = R.sky(R.mockPlan(M.id)).kind; ok(s, M.id + ' 하늘 ' + s); }
ok(R.sky(R.mockPlan('thunder')).kind === 'thunder' && R.sky(R.mockPlan('fog')).kind === 'fog' && R.sky(R.mockPlan('yellowdust')).kind === 'yellowdust' && R.sky(R.mockPlan('heat')).kind === 'heat' && R.sky(R.mockPlan('coldwave')).kind === 'coldwave', '빈 아이콘 날씨(천둥·안개·황사·폭염·한파) 하늘');
console.log(fails ? '실패 ' + fails + ' / ' + n : '모두 통과 (' + n + ')');
process.exit(fails ? 1 : 0);
