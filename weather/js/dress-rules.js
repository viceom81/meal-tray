/*
 * dress-rules.js — 「오늘 뭐 입을까?」 판단 규칙 (서울정문학교 정문학교 상황판)
 * ------------------------------------------------------------
 * 기온 숫자를 여기에 새로 적지 않아요. 옷이 필요한지는 늘 마스코트 규칙(js/mascot-outfit.js 의 JMOutfit.compute,
 * 설정은 config.js mascotOutfit)을 JMOutfitKit.plan 으로 불러 정해요. 아래는 그 결과를 「필수 · 권장 · 필요 없음」으로 나누고,
 * 학생이 고른 옷과 비교해 부족한 것 하나만 부드럽게 알려 주는 일만 해요.
 *  - 학생 표시 4칸(더워요 · 따뜻해요 · 쌀쌀해요 · 추워요): 기온 공용 모듈 js/temp-bands.js(JMTempBands.s4OfBand)를 그대로 써요.
 *  - 겉옷이 「너무 얇은지 · 너무 두꺼운지」도 숫자가 아니라 config.js wear 표에서 그 겉옷이 나오는 구간으로 정해요.
 * 공개: window.JMDressRules = { MOCK, mockPlan, S4, cat4, sky, classify, choices, toggle, evaluate, startWorn, ZONES }
 * node 시험: weather/test/dress/rules.test.mjs
 */
(function (global) {
  'use strict';
  function K() { return global.JMOutfitKit; }
  function OCFG() { return (global.JMOutfit && global.JMOutfit.config) || (global.WEATHER_CONFIG && global.WEATHER_CONFIG.mascotOutfit) || {}; }

  // ── 시험·연습 날씨(입력 자료만 — 어떤 옷이 필요한지는 규칙이 정해요) ──
  //   ?mockweather=clear|rain|snow|heat|coldwave|dust (+ thunder · fog · yellowdust 는 선생님 연습용)
  var MOCK = [
    { id: 'clear', label: '맑음', env: { temp: 20, cloud: 0.1, sunAlt: 40, plate: 'clear', windSpeed: 1.5, humidity: 45, visibility: 20000 }, dust: 1 },
    { id: 'rain', label: '비', env: { temp: 13, cloud: 0.95, sunAlt: 30, plate: 'rain', rainRate: 2, wmo: 61, windSpeed: 2, humidity: 88, visibility: 8000 }, dust: 1 },
    { id: 'snow', label: '눈', env: { temp: -2, cloud: 0.95, sunAlt: 25, plate: 'snow', snowRate: 0.6, wmo: 73, windSpeed: 1, humidity: 80, visibility: 4000 }, dust: 1 },
    { id: 'heat', label: '폭염', env: { temp: 34, cloud: 0.05, sunAlt: 60, plate: 'clear', windSpeed: 1, humidity: 60, radiation: 880, visibility: 20000 }, dust: 2 },
    { id: 'coldwave', label: '한파', env: { temp: -13, cloud: 0.2, sunAlt: 20, plate: 'clear', windSpeed: 3, humidity: 40, visibility: 20000 }, dust: 1 },
    { id: 'dust', label: '미세먼지', env: { temp: 14, cloud: 0.5, sunAlt: 30, plate: 'dust_bad', windSpeed: 1, humidity: 45, visibility: 6000 }, dust: 3 },
    { id: 'thunder', label: '천둥번개', env: { temp: 24, cloud: 1, sunAlt: 30, plate: 'thunder', rainRate: 9, wmo: 95, windSpeed: 6, gust: 11, humidity: 92, visibility: 5000 }, dust: 1 },
    { id: 'fog', label: '안개', env: { temp: 9, cloud: 0.8, sunAlt: 12, plate: 'fog', windSpeed: 0.5, humidity: 97, visibility: 300 }, dust: 2 },
    { id: 'yellowdust', label: '황사', env: { temp: 16, cloud: 0.4, sunAlt: 35, plate: 'dust_bad', windSpeed: 4, humidity: 30, visibility: 3000 }, dust: 4, yellow: true },
    { id: 'wind', label: '바람', env: { temp: 9, cloud: 0.5, sunAlt: 30, plate: 'clear', windSpeed: 11, windDir: 270, gust: 14, humidity: 40, visibility: 20000 }, dust: 1 }
  ];
  // 연습 날씨의 기온(선생님이 골라요 — 학생 4칸과 같은 이름). 그 날씨에 어울리지 않는 기온(눈 + 더워요)은 고를 수 없어요.
  var MOCK_T = [{ id: 'hot', label: '더워요', temp: 30 }, { id: 'warm', label: '따뜻해요', temp: 21 }, { id: 'cool', label: '쌀쌀해요', temp: 12 }, { id: 'cold', label: '추워요', temp: -1 }];
  var MOCK_T_OK = { snow: ['cold'], heat: ['hot'], coldwave: ['cold'], fog: ['warm', 'cool', 'cold'], yellowdust: ['warm', 'cool', 'cold'], thunder: ['hot', 'warm', 'cool'] };
  function mockTemps(id) { var ok = MOCK_T_OK[id]; return MOCK_T.filter(function (t) { return !ok || ok.indexOf(t.id) >= 0; }); }
  function mockOf(id) { for (var i = 0; i < MOCK.length; i++) if (MOCK[i].id === id) return MOCK[i]; return null; }
  function mockPlan(id, tid) {
    var M = mockOf(id); if (!M || !K()) return null;
    var T = tid && mockTemps(id).length > 1 && mockTemps(id).filter(function (t) { return t.id === tid; })[0];
    if (T) M = Object.assign({}, M, { env: Object.assign({}, M.env, { temp: T.temp }) });
    var p = K().plan(M.env, M.dust, true); p.practice = M.id; p.mock = M; p.env = M.env; return p;
  }

  // ── 학생 표시 4칸 ── 기온 공용 모듈(js/temp-bands.js · JMTempBands)의 4칸을 그대로 써요(경계·낱말·색 모두 그쪽)
  var FALLBACK4 = [{ id: 'hot', word: '더워요', color: '#E5484D', bands: ['warm', 'hot'] }, { id: 'warm', word: '따뜻해요', color: '#F08A3C', bands: ['mild'] },
    { id: 'cool', word: '쌀쌀해요', color: '#4FA6DE', bands: ['brisk', 'cool'] }, { id: 'cold', word: '추워요', color: '#2A5FC4', bands: ['chilly', 'cold', 'freezing'] }];
  function S4() { var T = global.JMTempBands; return T && T.S4 && T.S4.length ? T.S4 : FALLBACK4; }
  function cat4(plan) {
    var T = global.JMTempBands, list = S4(), s = null;
    if (plan && T) s = (plan.band && T.s4OfBand(plan.band)) || (plan.info && T.simple4(plan.info.feels, plan.info.season));
    if (!s && plan) s = list.filter(function (c) { return c.bands && c.bands.indexOf(plan.band) >= 0; })[0];
    s = s || list[1];
    var idx = 0; list.forEach(function (c, i) { if (c.id === s.id) idx = i; });
    return Object.assign({}, s, { idx: idx, say: s.word });
  }

  // ── 창밖 하늘 모습 ──
  function sky(plan) {
    var i = (plan && plan.info) || {}, env = (plan && plan.env) || global.JM_ENV || {}, M = plan && plan.mock;
    var night = env.sunAlt != null && env.sunAlt < -3;
    var k;
    if (i.thunder) k = 'thunder';
    else if (i.snow) k = 'snow';
    else if (i.heavy) k = 'heavy';
    else if (i.rain) k = 'rain';
    else if (i.fog) k = 'fog';
    else if ((+i.dust || 0) >= 3) k = (M && M.yellow) ? 'yellowdust' : 'dust';
    else if (i.heatwave) k = 'heat';
    else if (i.coldwave) k = 'coldwave';
    else { var c = env.cloud; k = c == null || c < 0.3 ? 'clear' : c < 0.7 ? 'cloudy' : 'overcast'; }
    if (M && M.id === 'wind') return { kind: 'wind', word: '바람', sentence: '바람이 세게 불어요', night: night, wind: true, dust: +i.dust || 0 };
    var word = { thunder: '천둥 번개', snow: '눈', heavy: '비가 많이 와요', rain: '비', fog: '안개', dust: '미세먼지', yellowdust: '황사', heat: '폭염', coldwave: '한파', clear: '맑음', cloudy: '구름 많음', overcast: '흐림' }[k];
    var sent = { thunder: '천둥 번개가 쳐요', snow: '눈이 와요', heavy: '비가 많이 와요', rain: '비가 와요', fog: '안개가 꼈어요', dust: '미세먼지가 나빠요', yellowdust: '황사가 왔어요', heat: '아주 더운 폭염이에요', coldwave: '아주 추운 한파예요', clear: '하늘이 맑아요', cloudy: '구름이 많아요', overcast: '하늘이 흐려요' }[k];
    return { kind: k, word: word, sentence: sent, night: night, wind: !!i.windy, dust: +i.dust || 0 };
  }

  // ── 옷 묶음과 현관 자리 ──
  //   drawer(옷 서랍) 윗옷·바지 · rack(옷걸이) 겉옷 · basket(소품 바구니) · shoes(신발장) · stand(우산꽂이)
  var ZONES = [
    { id: 'rack', name: '옷걸이', items: ['cardigan', 'windbreaker', 'jumper', 'trench', 'coat', 'padding', 'longpadding', 'raincoat'] },
    { id: 'drawer', name: '옷 서랍', items: ['tshirt', 'longsleeve', 'sweatshirt', 'hoodie', 'knit', 'pants', 'shorts', 'skirt', 'socks', 'longsocks'] },
    { id: 'shoes', name: '신발장', items: ['sneakers', 'boots', 'winterboots', 'sandals'] },
    { id: 'stand', name: '우산꽂이', items: ['umbrella'] },
    { id: 'basket', name: '소품 바구니', items: ['mask', 'scarf', 'scarf_thin', 'gloves', 'fingergloves', 'earmuffs', 'beanie', 'sunhat', 'sunglasses', 'fan', 'drink', 'handwarmer', 'vest'] }
  ];
  var ALL = []; ZONES.forEach(function (z) { ALL = ALL.concat(z.items); });
  var CAT = { tshirt: 'top', longsleeve: 'top', sweatshirt: 'top', hoodie: 'top', knit: 'top', pants: 'bottom', shorts: 'bottom', skirt: 'bottom' };
  ZONES[0].items.forEach(function (k) { CAT[k] = 'outer'; });
  var BASE = { top: 'tshirt', bottom: 'shorts' };       // 집에서 입고 있는 옷(늘 입고 있어요 — 바꾸면 그 자리에 들어가요)
  var MUST_KINDS = ['top', 'bottom', 'outer'];
  var MUST_ITEMS = ['umbrella', 'raincoat', 'mask', 'vest'];
  var WARM_GEAR = { scarf: ['scarf'], scarf_thin: ['scarf_thin'], gloves: ['gloves'], fingergloves: ['gloves'], earmuffs: ['earmuffs'], beanie: ['earmuffs'] };
  // 율이·별이 그림(레이어 SVG)에 있는 옷으로 바꿔 읽기: 잠바·트렌치코트는 바람막이로, 스카프는 목도리로 읽어요. 목도리가 스카프를 대신해요(v3 그림에는 귀마개가 있어요)
  var SUB = { jumper: 'windbreaker', trench: 'windbreaker', scarf_thin: 'scarf' };
  // 같은 일을 하는 옷: 하나를 입었으면 다른 하나도 된 것으로 봐요
  var ALT = { gloves: ['fingergloves'], padding: ['longpadding'], coat: ['padding', 'longpadding'], longsleeve: ['sweatshirt', 'hoodie', 'knit'], socks: ['longsocks'] };
  var SPAN_OF = { longpadding: ['padding'], beanie: ['earmuffs'] };
  var SPAN_KID = { windbreaker: ['windbreaker', 'jumper', 'trench'], padding: ['padding', 'coat'], longpadding: ['padding', 'coat'] };   // 율이·별이는 옷 한 벌이 여러 겉옷을 대신해요(SUB)
  // EXTRA: 율이·별이 그림에만 있는 옷(정이·무니 칸에는 안 나와요)
  var EXTRA = { sweatshirt: { label: '맨투맨', icon: 'img/outfit/icon_longsleeve_{w}.png' }, hoodie: { label: '후드티', icon: 'img/outfit/icon_longsleeve_{w}.png' }, longpadding: { label: '롱패딩', icon: 'img/icons/item_padding.png' }, longsocks: { label: '긴 양말', icon: 'img/outfit/icon_winterboots_{w}.png' }, fingergloves: { label: '손가락장갑', icon: 'img/icons/item_gloves.png' },
    beanie: { label: '털모자', icon: 'img/outfit/icon_earmuffs_{w}.png' }, sandals: { label: '샌들', icon: 'img/outfit/icon_sunhat_{w}.png' },
    socks: { label: '짧은 양말', icon: 'img/outfit/icon_winterboots_{w}.png' }, sneakers: { label: '운동화', icon: 'img/outfit/icon_winterboots_{w}.png' },
    knit: { label: '니트', icon: 'img/outfit/icon_longsleeve_{w}.png' }, skirt: { label: '치마', icon: 'img/outfit/icon_shorts.png' },
    hairband_flower_pink: { label: '분홍 꽃 머리띠', icon: 'img/outfit/icon_earmuffs_{w}.png' }, hairband_flower_yellow: { label: '노랑 꽃 머리띠', icon: 'img/outfit/icon_earmuffs_{w}.png' }, hairband_ribbon: { label: '리본 머리띠', icon: 'img/outfit/icon_earmuffs_{w}.png' } };
  // 꾸미기(별이 머리띠 3종): 날씨와 상관없는 소품 — 소품 바구니의 「꾸미기」 칸에 늘 있고, 셋 중 하나만, 밖에 나갔을 때 판정에서 빠져요(ALL 에 없어요)
  var DECO = ['hairband_flower_pink', 'hairband_flower_yellow', 'hairband_ribbon'];
  var SHOES = ['sneakers', 'boots', 'winterboots', 'sandals'];
  var SOCKS = ['socks', 'longsocks'], GLOVES = ['gloves', 'fingergloves'], FOOT = ['socks', 'sneakers'];   // FOOT: 율이·별이가 집에서 신고 있는 것
  // 함께 보여 줄 비슷한 옷(「8개」에서 종류를 견주어 고르게)
  var KIN = { coat: ['padding'], padding: ['longpadding', 'coat'], longpadding: ['padding', 'coat'], gloves: ['fingergloves'], cardigan: ['windbreaker'], windbreaker: ['cardigan'], longsleeve: ['sweatshirt', 'hoodie'] };
  var AVAIL = { svg: null, mascot: null };
  function availFor(kind) {
    if (kind === 'svg') return ALL.filter(function (k) { return !SUB[k]; });
    return ALL.filter(function (k) { return !EXTRA[k]; });
  }
  function forChar(plan, kind) {
    if (!plan || kind !== 'svg') return plan;
    var p = Object.assign({}, plan), seen = [];
    p.items = (plan.items || []).map(function (k) { return SUB[k] || k; }).filter(function (k) { if (seen.indexOf(k) >= 0) return false; seen.push(k); return true; });
    p.forChar = kind; return p;
  }
  // 옷 이름: 이 활동에서 부르는 이름(그 밖은 옷 도구의 이름). 짧은/긴, 손모아/손가락처럼 두 가지가 있는 율이·별이는 더 자세히 불러요
  var NAME = { tshirt: '반소매 티셔츠', longsleeve: '긴소매 티셔츠', cardigan: '카디건', raincoat: '비옷', winterboots: '털부츠', sunhat: '햇빛 모자' };
  var NAME_KID = { padding: '짧은 패딩', gloves: '손모아장갑' }, KIND = 'mascot';
  function useChar(kind) { KIND = kind; }
  function label(k) { return (KIND === 'svg' && NAME_KID[k]) || NAME[k] || (EXTRA[k] ? EXTRA[k].label : K() ? K().labelOf(k) : k); }

  // config.js wear 표에서: 옷 → 나오는 구간 번호들(0 = 가장 추운 구간)
  function bandList() { var b = OCFG().bands; return (b && b.length ? b : [{ key: 'freezing' }, { key: 'cold' }, { key: 'chilly' }, { key: 'cool' }, { key: 'brisk' }, { key: 'mild' }, { key: 'warm' }, { key: 'hot' }]).map(function (x) { return x.key; }); }
  function wearSpan(layers, kid) {
    layers = [].concat.apply([], layers.map(function (l) { return (kid && SPAN_KID[l]) || SPAN_OF[l] || [l]; }));
    var W = OCFG().wear || {}, B = bandList(), lo = null, hi = null;
    B.forEach(function (bk, bi) {
      var row = W[bk]; if (!row) return;
      Object.keys(row).forEach(function (se) {
        var ls = String(row[se]).split(/\s+/);
        if (layers.some(function (l) { return ls.indexOf(l) >= 0; })) { if (lo == null || bi < lo) lo = bi; if (hi == null || bi > hi) hi = bi; }
      });
    });
    return lo == null ? null : { lo: lo, hi: hi };
  }
  function bandIdx(plan) { var i = bandList().indexOf(plan && plan.band); return i < 0 ? null : i; }

  // ── 필수 · 권장 · 필요 없음 ──
  function classify(plan) {
    var need = (plan && plan.items) || [], out = {};
    ALL.forEach(function (k) {
      if (need.indexOf(k) < 0) out[k] = 'none';
      else out[k] = MUST_KINDS.indexOf(CAT[k]) >= 0 || MUST_ITEMS.indexOf(k) >= 0 ? 'must' : 'rec';
    });
    // 비옷 날(뇌우·폭우)에 우산 대신 비옷이 필수예요(규칙이 우산을 빼면 우산은 '필요 없음')
    return out;
  }
  function needOf(plan, cat) { return ((plan && plan.items) || []).filter(function (k) { return CAT[k] === cat; })[0] || null; }

  // ── 한 번에 보일 고르기 칸 ──
  //   level 4 | 8 | 'all'. 반환: { items: [...], start: [...] } — start = 처음부터 입고 있는 옷
  var CONTRAST = { // 오늘 날씨와 반대인 물건(헷갈리게 하되 너무 많지 않게)
    hotish: ['padding', 'gloves', 'earmuffs', 'scarf', 'winterboots', 'handwarmer', 'coat', 'knit'],
    coldish: ['fan', 'sunglasses', 'shorts', 'drink', 'sunhat', 'tshirt', 'skirt'],
    dry: ['umbrella', 'boots', 'raincoat'],
    wet: ['sunglasses', 'fan', 'sunhat'],
    clean: ['mask']
  };
  function seeded(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function startWorn(plan, level) {
    if (level !== 4) return [BASE.top, BASE.bottom];
    var top = needOf(plan, 'top') || BASE.top, bot = needOf(plan, 'bottom') || BASE.bottom;
    var rest = ((plan && plan.items) || []).filter(function (k) { return CAT[k] !== 'top' && CAT[k] !== 'bottom'; });
    return rest.length >= 1 ? [top, bot] : [BASE.top, BASE.bottom];
  }
  function choices(plan, level, seed, avail) {
    var cls = classify(plan), need = (plan && plan.items) || [], start = startWorn(plan, level), AV = avail || ALL;
    var foot = !!avail && level !== 4 && AV.indexOf('sneakers') >= 0 && AV.indexOf('socks') >= 0;   // 율이·별이: 양말·신발도 스스로 신고 벗어요(「4개」는 늘 신고 있어요)
    if (level === 'all' || !(level === 4 || level === 8)) return { items: AV.slice(), start: [BASE.top, BASE.bottom].concat(foot ? FOOT : []), foot: foot };
    AV = AV.filter(function (k) { return k !== 'sneakers' && SOCKS.indexOf(k) < 0; });
    var n = level, rnd = seeded(seed || 7);
    var wanted = need.filter(function (k) { return start.indexOf(k) < 0 || CAT[k] === 'outer'; });
    // 집에서 입은 옷(반팔·반바지)은 칸에 안 넣어요(벗기만 하면 돼요) — 대신 바꿔 입을 옷은 넣어요
    wanted = wanted.filter(function (k) { return k !== BASE.top && k !== BASE.bottom; });
    wanted.sort(function (a, b) { return (cls[a] === 'must' ? 0 : 1) - (cls[b] === 'must' ? 0 : 1) || ALL.indexOf(a) - ALL.indexOf(b); });
    var pick = wanted.slice(0, Math.max(1, n - 1)); // 적어도 한 칸은 헷갈리는 물건
    var i = plan.info || {}, bi = bandIdx(plan), B = bandList();
    var pool = [];
    var hotSide = bi != null && bi >= B.indexOf('mild');
    pool = pool.concat(hotSide ? CONTRAST.hotish : CONTRAST.coldish);
    pool = pool.concat(i.rain || i.snow ? CONTRAST.wet : CONTRAST.dry);
    if (!i.mask) pool = pool.concat(CONTRAST.clean);
    if (!hotSide) pool = pool.concat(['cardigan']);
    else pool = pool.concat(['beanie']);
    pool = pool.map(function (k) { return AV.indexOf(k) < 0 && SUB[k] && AV.indexOf(SUB[k]) >= 0 ? SUB[k] : k; });
    pool = pool.filter(function (k, x) { return AV.indexOf(k) >= 0 && pool.indexOf(k) === x && need.indexOf(k) < 0 && pick.indexOf(k) < 0 && start.indexOf(k) < 0; });
    for (var a = pool.length - 1; a > 0; a--) { var b = Math.floor(rnd() * (a + 1)); var t = pool[a]; pool[a] = pool[b]; pool[b] = t; }
    var items = pick.concat(pool).slice(0, n);
    if (items.length < n) AV.forEach(function (k) { if (items.length < n && items.indexOf(k) < 0 && start.indexOf(k) < 0) items.push(k); });
    if (foot) {   // 비슷한 옷 짝과 양말·운동화를 더해요
      items.slice().forEach(function (k) { (KIN[k] || []).forEach(function (x) { if (AV.indexOf(x) >= 0 && items.indexOf(x) < 0) items.push(x); }); });
      items = items.concat('socks', 'longsocks', 'sneakers'); start = start.concat(FOOT);
    }
    items.sort(function (a, b) { return ALL.indexOf(a) - ALL.indexOf(b); });
    return { items: items, start: start, foot: foot };
  }

  // ── 입기·벗기 ── 윗옷·바지·겉옷은 한 묶음에 하나. 윗옷·바지를 벗으면 집에서 입은 반팔·반바지로 돌아가요.
  function toggle(worn, k) {
    var w = (worn || []).slice(), c = CAT[k], on = w.indexOf(k) >= 0;
    if (on) {
      w.splice(w.indexOf(k), 1);
      if (c === 'top' || c === 'bottom') { if (k === BASE[c]) { w.push(k); return { worn: w, action: 'keep' }; } w.push(BASE[c]); }
      return { worn: w, action: 'off' };
    }
    if (c === 'top' || c === 'bottom' || c === 'outer') w = w.filter(function (x) { return CAT[x] !== c; });
    if (SHOES.indexOf(k) >= 0) w = w.filter(function (x) { return SHOES.indexOf(x) < 0; });   // 신발은 한 켤레만
    [SOCKS, GLOVES].forEach(function (g) { if (g.indexOf(k) >= 0) w = w.filter(function (x) { return g.indexOf(x) < 0; }); });   // 양말·장갑도 한 켤레만
    if (DECO.indexOf(k) >= 0) w = w.filter(function (x) { return DECO.indexOf(x) < 0; });      // 머리띠는 하나만
    w.push(k);
    return { worn: w, action: 'on' };
  }

  // ── 날씨와 맞지 않는 옷 ── 규칙 결과가 「필요 없음」인 옷 가운데, 오늘 날씨와 반대인 묶음만(판정이 없는 옷 · 우산 · 마스크 등은 표시하지 않아요)
  //   비옷 묶음(비옷·장화): 비·눈이 안 올 때 · 따뜻한 옷 묶음: 학생 4칸이 더워요·따뜻해요일 때 · 시원한 옷 묶음(부채·샌들): 추워요일 때
  var UNFIT = { rain: ['raincoat', 'boots'], warm: ['padding', 'longpadding', 'coat', 'knit', 'scarf', 'gloves', 'fingergloves', 'earmuffs', 'beanie', 'winterboots', 'handwarmer'], cool: ['fan', 'sandals'] };
  var UNFIT_WHY = { rain: '오늘은 비가 안 와요.', warm: '더워요.', cool: '추워요.' };
  function unfitGroup(k) { for (var g in UNFIT) if (UNFIT[g].indexOf(k) >= 0) return g; return null; }
  function unfitOf(plan, worn, cls, rj) {   // rj: rainJudge 결과 — 있으면 비옷(비옷·장화·우산)은 지금+앞으로 몇 시간 판정을 따라요(없음일 때만 · 모름은 표시 안 함)
    cls = cls || classify(plan); var i = (plan && plan.info) || {}, c = cat4(plan).id;
    return (worn || []).filter(function (k) {
      if (cls[k] !== 'none') return false;
      var g = unfitGroup(k);
      if (rj && RAIN_GEAR.indexOf(k) >= 0) return rj.status === 'none';
      if (g === 'rain' && rj) return false;
      return (g === 'rain' && !i.rain && !i.snow) || (g === 'warm' && (c === 'hot' || c === 'warm')) || (g === 'cool' && c === 'cold');
    });
  }
  // ── 겹쳐 입은 옷의 순서 ── 안쪽 옷을 벗으려면 바깥 옷을 먼저(윗옷 ← 겉옷·조끼 · 긴바지 ← 장화·털장화 · 겉옷 ← 조끼)
  function blockerOf(worn, k) {
    var c = CAT[k], w = worn || [];
    if (c === 'top') return w.filter(function (x) { return CAT[x] === 'outer' || x === 'vest'; }).pop() || null;
    if (k === 'pants') return w.filter(function (x) { return x === 'boots' || x === 'winterboots'; }).pop() || null;   // 장화 안에 넣은 긴바지만(반바지·치마는 바로 벗어요)
    if (c === 'bottom') return null;
    if (SOCKS.indexOf(k) >= 0) return w.filter(function (x) { return SHOES.indexOf(x) >= 0; })[0] || null;   // 양말을 벗으려면 신발 먼저
    if (c === 'outer') return w.indexOf('vest') >= 0 ? 'vest' : null;
    if (DECO.indexOf(k) >= 0) return w.filter(function (x) { return x === 'beanie' || x === 'sunhat' || x === 'raincoat'; }).pop() || null;   // 모자·털모자·비옷 후드가 머리띠를 덮어요
    return null;
  }


  // ── 비 올 준비가 필요한가 ── 판정은 여기 한 곳에서만(밖에 나왔을 때 안내 · 시험 모두 이 함수를 써요)
  //   자료: 상황판이 받은 Open-Meteo 시간별 예보(WEATHER_BOARD · WS_BOARD 의 timeline · current — js/api/weather-data.js buildBoard) 와 지금 날씨(JM_ENV 비·눈).
  //   기준(config.js dressRain): hours 지금부터 몇 시간(기본 2) · prob 강수확률 이상(기본 40) · precipMm 강수량이 이보다 크면(기본 0).
  //   하늘 상태가 비·소나기·눈·뇌우(기상청 PTY·번개)여도 「필요」. 자료가 모자라면 「없다」고 하지 않고 'unknown'.
  //   반환: { status: 'need'|'none'|'unknown', when: 'now'|'soon'|null, at: 'HH:00'|null, reason }
  var RAIN_DEF = { hours: 2, prob: 40, precipMm: 0 };
  function rainCfg() { var c = (global.WEATHER_CONFIG && global.WEATHER_CONFIG.dressRain) || {}; return { hours: c.hours > 0 ? +c.hours : RAIN_DEF.hours, prob: c.prob != null && !isNaN(+c.prob) ? +c.prob : RAIN_DEF.prob, precipMm: c.precipMm != null && !isNaN(+c.precipMm) ? +c.precipMm : RAIN_DEF.precipMm }; }
  var WET_STATE = { rain: 1, shower: 1, snow: 1, thunder: 1, sleet: 1 };
  function keyMs(k) { var m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(k || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null; }
  function keyOf(ms) { var d = new Date(ms), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + 'T' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()); }
  function seoulNowKey(d) {   // 학교 시계(Asia/Seoul) 「YYYY-MM-DDTHH:MM」
    try {
      var P = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d || new Date()).forEach(function (x) { P[x.type] = x.value; });
      return P.year + '-' + P.month + '-' + P.day + 'T' + P.hour + ':' + P.minute;
    } catch (e) { return keyOf((d || new Date()).getTime() + 9 * 3600000); }
  }
  function slotWet(h, c) {   // 한 시간 칸이 비·눈 올 칸인지(근거 하나라도) — 근거 낱말: 'state' 하늘 상태 · 'precip' 강수량 · 'prob' 강수확률
    if (!h) return null;
    if (h.thunder || (+h.pty || 0) > 0 || WET_STATE[h.state]) return 'state';
    if (h.precip != null && +h.precip > c.precipMm) return 'precip';
    if (h.precipProb != null && +h.precipProb >= c.prob) return 'prob';
    return null;
  }
  function rainJudge(input, cfg) {
    var c = Object.assign(rainCfg(), cfg || {}), I = input || {};
    var nowMs = keyMs(I.now || seoulNowKey()), unk = function (why) { return { status: 'unknown', when: null, at: null, reason: why }; };
    if (nowMs == null) return unk('time');
    if (I.sample) return unk('sample');                       // 예시(연습) 자료는 실제 날씨가 아니에요
    var tl = (I.timeline || []).filter(function (h) { return h && h.time; }), by = {};
    tl.forEach(function (h) { if (!h.missing) by[String(h.time).slice(0, 13)] = h; });
    // ① 지금 오는 비·눈
    var cur = I.current || null, nowWet = false;
    if (cur) {
      if (cur.precipitating || cur.thunder || (+cur.pty || 0) > 0 || WET_STATE[cur.state] || (cur.precip != null && +cur.precip > c.precipMm)) nowWet = true;
    }
    if (I.env && (+I.env.rainRate > 0 || +I.env.snowRate > 0 || +I.env.precipRate > c.precipMm)) nowWet = true;
    if (nowWet) return { status: 'need', when: 'now', at: null, reason: 'now' };
    // ② 지금부터 hours 시간(자정을 넘어도 날짜째로 이어 봐요)
    var endMs = nowMs + c.hours * 3600000, t0 = Math.floor(nowMs / 3600000) * 3600000, missing = 0, n = 0;
    for (var t = t0; t < endMs; t += 3600000) {
      n++;
      var h = by[keyOf(t).slice(0, 13)];
      if (!h) { missing++; continue; }
      var why = slotWet(h, c);
      if (why) return { status: 'need', when: t <= nowMs ? 'now' : 'soon', at: keyOf(t).slice(11, 16), reason: why };
    }
    if (missing) return unk(missing === n ? 'nodata' : 'partial');   // 비 신호는 없지만 빠진 시간이 있어서 「필요 없음」이라고 못 해요
    var curKnown = !!cur || !!(I.env && (I.env.rainRate != null || I.env.precipRate != null));
    return { status: 'none', when: null, at: null, reason: curKnown ? 'dry' : 'dry-forecast' };
  }
  function rainInput(opts) {   // 상황판 자료 → rainJudge 입력(연습 날씨면 null — 연습은 규칙의 지금 날씨만 써요)
    opts = opts || {}; var B = opts.board || global.WEATHER_BOARD || global.WS_BOARD;
    if (!B) return { now: opts.now, timeline: [], current: null, env: opts.env || global.JM_ENV || null };
    return { now: opts.now, sample: !!B.isSample, timeline: B.timeline || [], current: B.current || null, env: opts.env || global.JM_ENV || null };
  }
  var RAIN_GEAR = ['raincoat', 'boots', 'umbrella'];
  function joinWords(ks) {   // 「비옷과 장화」「비옷, 장화, 우산」 + 은/는
    var w = ks.map(function (k) { return label(k); }), j = function (x) { var ch = x.charCodeAt(x.length - 1); return ch >= 0xAC00 && ch <= 0xD7A3 && (ch - 0xAC00) % 28 > 0; };
    var s = w.length === 1 ? w[0] : w.length === 2 ? w[0] + (j(w[0]) ? '과 ' : '와 ') + w[1] : w.slice(0, -1).join(', ') + ', ' + w[w.length - 1];
    return s + (j(w[w.length - 1]) ? '은' : '는');
  }

  // ── 밖에 나갔을 때 ── 부족한 것 하나만(순서: 비·눈 → 추위 → 먼지 → 안개 → 더위), 다 맞으면 「딱 좋아요!」
  var K_ = function (k) { return label(k); };
  function eul(w) { return K() ? K().eul(w) : w + '를'; }
  function ga(w) { return K() ? K().ga(w) : w + '가'; }
  function evaluate(plan, worn, scope, rj) {
    var cls = classify(plan), i = (plan && plan.info) || {}, has = function (k) { return worn.indexOf(k) >= 0; }, got = function (k) { return has(k) || (ALT[k] || []).some(has); }, kid = !!plan && plan.forChar === 'svg';
    var inScope = function (k) { return !scope || scope.indexOf(k) >= 0 || has(k); };
    var bi = bandIdx(plan), res = { ok: false, kind: null, item: null, say: '', mood: 'happy', tip: null, cls: cls, off: null, unfit: [] };
    function issue(kind, item, say, mood) { res.kind = kind; res.item = item; res.say = say; res.mood = mood || kind; if (item && has(item)) res.off = item; return res; }   // off: 입고 있는 옷을 벗으면 되는 경우(피드백의 [벗을래요])
    var needOuter = needOf(plan, 'outer'), outer = worn.filter(function (k) { return CAT[k] === 'outer'; })[0] || null;
    // 1) 비·눈
    if (i.thunder && has('umbrella')) return issue('thunder', 'umbrella', '천둥 번개가 칠 때는 우산을 접어요. 비옷을 입으면 좋겠어요', 'wet');
    if (cls.raincoat === 'must' && !has('raincoat') && inScope('raincoat')) return issue('wet', 'raincoat', i.thunder ? '비에 젖었어요. 비옷이 필요해요' : '비가 많이 와서 젖었어요. 비옷이 필요해요', 'wet');
    if (cls.umbrella === 'must' && !has('umbrella') && inScope('umbrella')) return issue('wet', 'umbrella', i.snow ? '눈을 맞았어요. 우산이 필요해요' : '비에 젖었어요. 우산이 필요해요', 'wet');
    // 1-2) 앞으로 곧 비 · 눈이 올 예정이면(규칙의 지금 날씨는 맑아도) 우산이나 비옷이 필요해요
    if (rj && rj.status === 'need' && !has('umbrella') && !has('raincoat') && (inScope('umbrella') || inScope('raincoat'))) {
      res.rain = rj; return issue('wet', 'umbrella', rj.when === 'soon' ? '곧 비가 와요. 우산이나 비옷이 필요해요' : '비가 와요. 우산이나 비옷이 필요해요', 'wet');
    }
    // 1-3) 비 올 준비가 필요 없는 날 비옷·장화·우산을 입었어요: 쉬운 한 줄 + 「빼요」 표시(감점 없음 · 다시 입어 보기). 비옷이 겉옷 자리를 차지해 추위 말이 먼저 나오지 않게 추위보다 앞에 둬요
    var uf0 = rj ? unfitOf(plan, worn, cls, rj).filter(function (k) { return RAIN_GEAR.indexOf(k) >= 0; }) : [];
    if (uf0.length) {
      issue('hot', uf0[0], '오늘은 비가 안 와요. ' + joinWords(uf0) + ' 필요 없어요', 'hot'); res.unfit = uf0; res.rainGear = uf0; res.rain = rj; return res;
    }
    // 1-4) 신발을 안 신었어요(율이·별이가 신발도 스스로 신을 때만)
    if (plan && plan.foot && !SHOES.some(has)) { var sh0 = ((plan.items) || []).filter(function (k) { return SHOES.indexOf(k) >= 0 && inScope(k); })[0] || 'sneakers'; return issue('foot', sh0, '발이 아파요. ' + eul(K_(sh0)) + ' 신으면 좋겠어요', 'foot'); }
    // 2) 추위 — 겉옷
    if (needOuter && needOuter !== 'raincoat') {
      if (!outer || outer === 'raincoat') { if (inScope(needOuter) || ALL.some(function (k) { return CAT[k] === 'outer' && inScope(k); })) return issue('cold', needOuter, '추워요, 외투가 있으면 좋겠어요', 'cold'); }
    }
    if (outer && outer !== 'raincoat' && bi != null) {
      var sp = wearSpan([outer], kid);
      if (sp && bi < sp.lo - 1) return issue('cold', needOuter || outer, '추워요, 더 따뜻한 외투가 있으면 좋겠어요', 'cold');
      if (sp && bi > sp.hi + 1) return issue('hot', outer, '더워요. ' + eul(K_(outer)) + ' 벗어 볼까요?', 'hot');
    } else if (outer && outer !== 'raincoat' && !needOuter) { /* 구간을 모르면 넘어가요 */ }
    // 윗옷·바지
    var nTop = needOf(plan, 'top'), nBot = needOf(plan, 'bottom');
    if (nTop === 'longsleeve' && has('tshirt') && !outer && inScope('longsleeve')) return issue('cold', 'longsleeve', '팔이 추워요, 긴소매 옷이 있으면 좋겠어요', 'cold');
    if (nBot === 'pants' && (has('shorts') || has('skirt')) && inScope('pants')) return issue('cold', 'pants', '다리가 추워요, 긴바지가 있으면 좋겠어요', 'cold');
    // 눈·한파: 장갑은 필수만큼 중요해요
    if ((i.snow || i.coldwave) && cls.gloves !== 'none' && !got('gloves') && inScope('gloves')) return issue('cold', 'gloves', '손이 시려요, 장갑이 있으면 좋겠어요', 'cold');
    // 샌들: 쌀쌀해요·추워요 칸(기온 공용 모듈 4칸)이면 발이 추워요
    var c4id = cat4(plan).id;
    if (has('sandals') && (c4id === 'cold' || c4id === 'cool')) { var shoe = (plan.items || []).filter(function (k) { return SHOES.indexOf(k) >= 0; })[0]; return issue('cold', shoe || 'sandals', shoe ? '발이 추워요, ' + eul(K_(shoe)) + ' 신으면 좋겠어요' : '발이 추워요, 운동화를 신으면 좋겠어요', 'cold'); }
    // 3) 미세먼지 · 4) 안개
    if (cls.mask === 'must' && !has('mask') && inScope('mask')) return issue('dust', 'mask', '콜록콜록, 마스크가 필요해요', 'dust');
    if (cls.vest === 'must' && !has('vest') && inScope('vest')) return issue('fog', 'vest', '안개 때문에 잘 안 보여요. 눈에 잘 띄는 조끼가 있으면 좋겠어요', 'fog');
    // 5) 더위 — 긴소매·목도리·장갑·귀마개
    if (nTop === 'tshirt' && has('knit')) return issue('hot', 'knit', '더워요. 니트를 벗어 볼까요?', 'hot');   // 니트는 긴소매 티셔츠보다 더 따뜻해요
    if (nTop === 'tshirt' && has('sweatshirt')) return issue('hot', 'sweatshirt', '더워요. 맨투맨을 벗어 볼까요?', 'hot');
    if (nTop === 'tshirt' && has('hoodie')) return issue('hot', 'hoodie', '더워요. 후드티를 벗어 볼까요?', 'hot');
    if (nTop === 'tshirt' && has('longsleeve') && bi != null) { var sl = wearSpan(['longsleeve']); if (sl && bi > sl.hi + 1) return issue('hot', 'longsleeve', '더워요. ' + eul(K_('longsleeve')) + ' 벗어 볼까요?', 'hot'); }
    if (bi != null) {
      var hotGear = Object.keys(WARM_GEAR).filter(function (g) { if (!has(g)) return false; var s = wearSpan(WARM_GEAR[g]); return s && bi > s.hi + 2; })[0];
      if (hotGear) return issue('hot', hotGear, '더워요. ' + eul(K_(hotGear)) + ' 벗어 볼까요?', 'hot');
      if (!needOuter && (has('padding') || has('longpadding'))) return issue('hot', outer, '더워요. ' + eul(K_(outer)) + ' 벗어 볼까요?', 'hot');
    }
    // 6) 날씨와 맞지 않는 옷(규칙에서 「필요 없음」이고 오늘 날씨와 반대인 것만) — 표시하고 「○○을 벗어 볼까요?」
    var uf = unfitOf(plan, worn, cls, rj);
    if (uf.length) { var u = uf[0], why = UNFIT_WHY[unfitGroup(u)]; issue(unfitGroup(u) === 'cool' ? 'cold' : 'hot', u, why + ' ' + eul(K_(u)) + ' 벗어 볼까요?', unfitGroup(u) === 'cool' ? 'cold' : 'hot'); res.unfit = uf; return res; }
    // 다 맞았어요 — 있으면 더 좋은 것 하나만 살짝
    res.ok = true; res.kind = 'good'; res.mood = 'happy'; res.say = '딱 좋아요!';
    if (rj) { res.rain = rj; if (rj.status === 'unknown' && RAIN_GEAR.some(has)) res.note = '예보를 못 받았어요'; }
    var rec = ALL.filter(function (k) { return cls[k] === 'rec' && !got(k) && inScope(k); });
    if (plan && plan.foot && !got('socks') && !has('sandals')) rec.unshift('socks');
    if (rec.length) res.tip = { item: rec[0], say: ga(K_(rec[0])) + ' 있으면 더 좋아요' };
    return res;
  }

  global.JMDressRules = { MOCK: MOCK, mockOf: mockOf, mockPlan: mockPlan, MOCK_T: MOCK_T, mockTemps: mockTemps, S4: S4, cat4: cat4, sky: sky, ZONES: ZONES, ALL: ALL, CAT: CAT, BASE: BASE, SHOES: SHOES, SOCKS: SOCKS, FOOT: FOOT, KIN: KIN, useChar: useChar,
    classify: classify, choices: choices, DECO: DECO, forChar: forChar, availFor: availFor, label: label, EXTRA: EXTRA, SUB: SUB, startWorn: startWorn, toggle: toggle, evaluate: evaluate, unfitOf: unfitOf, rainJudge: rainJudge, rainInput: rainInput, rainCfg: rainCfg, seoulNowKey: seoulNowKey, RAIN_GEAR: RAIN_GEAR, unfitGroup: unfitGroup, blockerOf: blockerOf, UNFIT: UNFIT, wearSpan: wearSpan, bandIdx: bandIdx };
})(typeof window !== 'undefined' ? window : globalThis);
