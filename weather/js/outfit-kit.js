/*
 * outfit-kit.js — 「오늘의 옷차림」 공통 도구 (서울정문학교 상황판)
 * ------------------------------------------------------------
 * 오늘 옷차림 창 · 옷 입혀 봐요(활동) · 학습지 · PPT 가 모두 같은 규칙·같은 그림을 쓰도록 모아 둔 작은 파일이에요.
 *  - 규칙(어떤 옷이 필요한가)은 따로 만들지 않아요. js/mascot-outfit.js 의 JMOutfit.compute() 를 그대로 불러 써요
 *    → 정이·무니 마스코트, 옷차림 창, 활동, 학습지 정답, PPT 가 늘 같은 답이에요.
 *    기온 구간·비·바람·미세먼지 기준은 config.js 의 mascotOutfit 한 곳에서만 바꿔요.
 *  - 옷 그림: img/mascot/outfits/*.png(정이·무니 입는 옷 층) + 카드용 그림 img/outfit/icon_*.png, img/icons/item_*.png
 *
 * 기온 구간 이름·말(4칸: 더워요·따뜻해요·쌀쌀해요·추워요)은 js/temp-bands.js 하나에서 가져와요.
 * 공개: window.JMOutfitKit = { plan(env, dust), today(), practiceList, labelOf, iconUrl, figureHtml, ... }
 */
(function (global) {
  'use strict';
  var V = function (u) { return global.APP_V ? u + '?v=' + global.APP_V : u; };
  var DIR = 'img/mascot/outfits/';

  // ── 옷 목록: 보여 줄 순서·묶음·이름·카드 그림 ──
  var ITEMS = {
    tshirt:     { cat: 'top',    label: '반팔',   icon: 'img/icons/item_tshirt.png' },
    longsleeve: { cat: 'top',    label: '긴팔',   icon: 'img/outfit/icon_longsleeve_{w}.png' },
    pants:      { cat: 'bottom', label: '긴바지', icon: 'img/outfit/icon_pants.png' },
    shorts:     { cat: 'bottom', label: '반바지', icon: 'img/outfit/icon_shorts.png' },
    cardigan:   { cat: 'outer',  label: '가디건', icon: 'img/outfit/icon_cardigan_{w}.png' },
    windbreaker:{ cat: 'outer',  label: '바람막이', icon: 'img/outfit/icon_windbreaker_{w}.png' },
    jumper:     { cat: 'outer',  label: '잠바',   icon: 'img/outfit/icon_jumper_{w}.png' },
    trench:     { cat: 'outer',  label: '트렌치코트', icon: 'img/outfit/icon_trench_{w}.png' },
    coat:       { cat: 'outer',  label: '코트',   icon: 'img/outfit/icon_coat_{w}.png' },
    padding:    { cat: 'outer',  label: '패딩',   icon: 'img/icons/item_padding.png' },
    raincoat:   { cat: 'outer',  label: '우비',   icon: 'img/outfit/icon_raincoat_{w}.png' },
    scarf:      { cat: 'acc',    label: '목도리', icon: 'img/icons/item_scarf.png' },
    scarf_thin: { cat: 'acc',    label: '스카프', icon: 'img/outfit/icon_scarf_thin_{w}.png' },   // 가을 얇은 스카프(목도리와 따로)
    gloves:     { cat: 'acc',    label: '장갑',   icon: 'img/icons/item_gloves.png' },
    earmuffs:   { cat: 'acc',    label: '귀마개', icon: 'img/outfit/icon_earmuffs_{w}.png' },
    sunhat:     { cat: 'acc',    label: '모자',   icon: 'img/icons/item_sunhat.png' },
    sunglasses: { cat: 'acc',    label: '선글라스', icon: 'img/outfit/icon_sunglasses_{w}.png' },
    fan:        { cat: 'acc',    label: '부채',   icon: 'img/outfit/icon_fan_{w}.png' },
    boots:      { cat: 'wx',     label: '장화',   icon: 'img/icons/item_rainboots.png' },
    winterboots:{ cat: 'wx',     label: '털장화', icon: 'img/outfit/icon_winterboots_{w}.png' },
    umbrella:   { cat: 'wx',     label: '우산',   icon: 'img/icons/item_umbrella.png' },
    mask:       { cat: 'wx',     label: '마스크', icon: 'img/icons/item_mask.png' },
    vest:       { cat: 'wx',     label: '안전조끼', icon: 'img/outfit/icon_vest_{w}.png' },
    drink:      { cat: 'wx',     label: '음료수', icon: 'img/outfit/icon_drink_{w}.png' },
    handwarmer: { cat: 'wx',     label: '핫팩',   icon: 'img/outfit/icon_handwarmer_{w}.png' }
  };
  var ORDER = ['tshirt', 'longsleeve', 'pants', 'shorts', 'cardigan', 'windbreaker', 'jumper', 'trench', 'coat', 'padding', 'raincoat',
    'scarf', 'scarf_thin', 'gloves', 'earmuffs', 'sunhat', 'sunglasses', 'fan', 'boots', 'winterboots', 'umbrella', 'mask', 'vest', 'drink', 'handwarmer'];
  var CATS = [
    { id: 'top', name: '윗옷', items: ['tshirt', 'longsleeve'] },
    { id: 'bottom', name: '바지', items: ['pants', 'shorts'] },
    { id: 'outer', name: '겉옷', items: ['cardigan', 'windbreaker', 'jumper', 'trench', 'coat', 'padding', 'raincoat'] },
    { id: 'acc', name: '몸에 해요', items: ['scarf', 'scarf_thin', 'gloves', 'earmuffs', 'sunhat', 'sunglasses', 'fan'] },
    { id: 'wx', name: '날씨 물건', items: ['boots', 'winterboots', 'umbrella', 'mask', 'vest', 'drink', 'handwarmer'] }
  ];
  var ONE_OF = { top: 1, bottom: 1, outer: 1 };     // 이 묶음에서는 하나만 입어요
  // 그림 층 순서(js/mascot-outfit.js 와 같아요)
  var BACK = ['umbrella_back', 'umbrella_snow_back', 'umbrella_jeongi_back', 'umbrella_jeongi_snow_back', 'umbrella_muni_back', 'umbrella_muni_snow_back', 'umbrella_clear_back', 'sunhat_back', 'earmuffs_back'];
  var FRONT = ['shorts', 'pants', 'hanbok_bottom', 'tshirt', 'longsleeve', 'hanbok', 'cardigan', 'windbreaker', 'jumper', 'trench', 'coat', 'padding', 'raincoat', 'vest',
    'carnation', 'taeguk_badge', 'hangul_badge', 'black_ribbon',
    'boots', 'winterboots', 'jacket_arm', 'drink', 'handwarmer', 'fan', 'bottle', 'gloves', 'umbrella_front',
    'scarf_thin', 'scarf', 'scarf_wind_l', 'scarf_wind_r', 'earmuffs', 'mask', 'worry', 'sweat', 'shiver', 'sunglasses', 'sunhat',
    'flower_crown', 'leaf_crown', 'party_hat', 'santa_hat', 'grad_cap'];   // 특별한 날 옷(js/mascot-daily.js)
  // 층 이름 → 옷 이름(표정·팔에 건 겉옷은 옷 카드가 아니에요)
  function itemOfLayer(l) {
    if (/^umbrella/.test(l)) return 'umbrella';
    if (l === 'scarf_thin') return 'scarf_thin';      // 얇은 스카프는 스카프 카드(목도리 아님)
    if (/^scarf/.test(l)) return 'scarf';            // 목도리 · 바람에 날리는 목도리
    if (l === 'earmuffs_back') return 'earmuffs';
    if (l === 'sunhat_back') return 'sunhat';
    if (l === 'bottle') return 'drink';
    return ITEMS[l] ? l : null;
  }

  function jong(w) { var c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c % 28 !== 0; }
  function eun(w) { return w + (jong(w) ? '은' : '는'); }
  function eul(w) { return w + (jong(w) ? '을' : '를'); }
  function ga(w) { return w + (jong(w) ? '이' : '가'); }
  function labelOf(k) { return ITEMS[k] ? ITEMS[k].label : k; }
  function iconUrl(k, who) { var it = ITEMS[k]; return it ? V(it.icon.replace('{w}', who === 'm' ? 'm' : 'j')) : ''; }

  function itemsFromLayers(layers) {
    var out = [];
    (layers || []).forEach(function (l) { var k = itemOfLayer(l); if (k && out.indexOf(k) < 0) out.push(k); });
    return out.sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); });
  }
  // 옷 이름 → 그려 줄 층(오늘 답과 같은 모양으로: 오늘 규칙이 고른 층 이름을 그대로 써요)
  function layersOf(k, plan) {
    var mine = ((plan && plan.layers) || []).filter(function (l) { return itemOfLayer(l) === k; });
    if (mine.length) return mine;
    if (k === 'umbrella') return ['umbrella_back', 'umbrella_front'];
    if (k === 'earmuffs') return ['earmuffs_back', 'earmuffs'];
    if (k === 'sunhat') return ['sunhat_back', 'sunhat'];
    if (k === 'drink') return ['drink'];
    return [k];
  }
  function sortLayers(ls) { var o = BACK.concat(FRONT); return ls.filter(function (l, i) { return ls.indexOf(l) === i; }).sort(function (a, b) { return o.indexOf(a) - o.indexOf(b); }); }
  function layersForItems(keys, plan) {
    var all = []; keys.forEach(function (k) { all = all.concat(layersOf(k, plan)); }); return sortLayers(all);
  }

  // ── 오늘 규칙(=마스코트 규칙) ── 구간 이름·말은 js/temp-bands.js 하나(4칸: 더워요·따뜻해요·쌀쌀해요·추워요)
  var TB = global.JMTempBands || { s4OfBand: function () { return null; }, WORDS: {} };
  function S4(b) { return TB.s4OfBand(b) || null; }
  var SAY = {}, FEEL = {}, BEC = {};
  Object.keys(TB.WORDS).forEach(function (b) { var s = S4(b); SAY[b] = s ? s.say : ''; FEEL[b] = TB.WORDS[b].feel; BEC[b] = TB.WORDS[b].because; });
  var DUSTW = ['', '좋음', '보통', '나쁨', '매우 나쁨'];
  function compute(env, dust, opt) {
    var J = global.JMOutfit;
    return J && J.compute ? J.compute(env, dust, opt) : { layers: ['pants', 'longsleeve'], band: 'mild', info: {} };
  }
  // 정답(필요한 옷 카드)은 날씨 옷(baseLayers)만으로 정해요. 그림(layers)에는 마스코트와 똑같이 특별한 날 옷이 더해져요.
  function plan(env, dust, noSpecial) {
    var p = compute(env, dust, noSpecial ? { noSpecial: true } : null), info = p.info || {}, items = itemsFromLayers(p.baseLayers || p.layers);
    var say = SAY[p.band] || '알맞게 입어요';
    if (info.rainwear || info.heavy) say = '우비를 입고 장화를 신어요' + (info.umbrella ? ', 우산도 써요' : '');
    else if (info.rain || info.snow) say += ', 우산도 써요';
    if (info.mask) say += ', 마스크도 써요';
    if (info.heatwave) say += ', 물을 자주 마셔요';
    if (info.coldwave) say += ', 핫팩을 들어요';
    var hasOuter = items.some(function (k) { return ITEMS[k].cat === 'outer'; });
    var shown = items.filter(function (k) { var c = ITEMS[k].cat; return c !== 'bottom' && !(c === 'top' && hasOuter); });
    var s4 = S4(p.band);
    return { layers: p.layers, special: info.special || null, band: p.band, s4: s4 ? s4.id : null, s4word: s4 ? s4.word : '', info: info, items: items, shown: shown, say: say, names: shown.map(labelOf), feel: FEEL[p.band] || '', env: env || null };
  }
  function today() { return plan(global.JM_ENV, null); }

  // 연습용 날씨(선생님이 고르면 그 날씨 규칙으로 계산해요)
  var PRACTICE = [
    { id: 'real', label: '오늘 날씨', word: '오늘' },
    { id: 'clear', label: '맑음', env: { temp: 20, cloud: 0.1, sunAlt: 40, plate: 'clear', windSpeed: 1, humidity: 45 }, dust: 0 },
    { id: 'rain', label: '비', env: { temp: 13, cloud: 0.9, sunAlt: 30, plate: 'rain', rainRate: 2, wmo: 61, windSpeed: 2, humidity: 85 }, dust: 0 },
    { id: 'snow', label: '눈', env: { temp: -2, cloud: 0.9, sunAlt: 30, plate: 'snow', snowRate: 0.6, wmo: 73, windSpeed: 1, humidity: 80 }, dust: 0 },
    { id: 'dust', label: '미세먼지', env: { temp: 14, cloud: 0.5, sunAlt: 30, plate: 'dust_bad', windSpeed: 1, humidity: 40 }, dust: 3 },
    { id: 'hot', label: '더움', env: { temp: 31, cloud: 0.1, sunAlt: 45, plate: 'clear', windSpeed: 1, humidity: 50 }, dust: 0 },
    { id: 'cold', label: '추움', env: { temp: -4, cloud: 0.4, sunAlt: 20, plate: 'clear', windSpeed: 2, humidity: 40 }, dust: 0 },
    { id: 'wind', label: '바람', env: { temp: 8, cloud: 0.4, sunAlt: 30, plate: 'clear', windSpeed: 11, windDir: 270, gust: 14, humidity: 40 }, dust: 0 }
  ];
  function planFor(id) {
    var P = PRACTICE.filter(function (x) { return x.id === id; })[0];
    if (!P || P.id === 'real') return today();
    var p = plan(P.env, P.dust, true); p.practice = P.id; return p;
  }

  // 날씨 그림·말(상황판의 오늘 칸이 있으면 그대로, 연습 날씨는 규칙으로)
  var KMA = 'img/kma/';
  function wxOf(p, slot) {
    var i = p.info || {}, env = p.env || global.JM_ENV || {};
    if (!p.practice && slot && slot.icon && slot.word && !/[?&]outfit=/.test(location.search)) return { word: slot.word, icon: slot.icon };
    if (i.snow) return { word: '눈', icon: V(KMA + 'kma_07_snow.png') };
    if (i.heavy) return { word: '소나기', icon: V(KMA + 'kma_08_shower.png') };
    if (i.rain) return { word: '비', icon: V(KMA + 'kma_04_rain.png') };
    var c = env.cloud;
    if (c == null || c < 0.3) return { word: '맑음', icon: V(KMA + 'kma_01_clear.png') };
    if (c < 0.7) return { word: '구름많음', icon: V(KMA + 'kma_02_mostly_cloudy.png') };
    return { word: '흐림', icon: V(KMA + 'kma_03_cloudy.png') };
  }
  function windWord(p) { var w = ((p.env || global.JM_ENV || {}).windSpeed) || 0; return p.info && p.info.windy ? '세요' : w >= 6 ? '조금 세요' : w >= 3 ? '보통이에요' : '약해요'; }
  function temp(p) { var t = p.info && p.info.temp; return t == null || isNaN(t) ? null : Math.round(t); }
  function feelsT(p) { var f = p.info && p.info.feels; return f == null || isNaN(f) ? null : Math.round(f); }

  // 왜 이 옷일까요 — 낱말 하나씩(칩) + 옷마다 이유
  function whyChips(p) {
    var i = p.info || {}, o = [], t = temp(p);
    if (t != null) o.push({ k: 'temp', text: '기온 ' + t + '도 · ' + p.feel });
    if (i.snow) o.push({ k: 'snow', text: '눈이 와요' }); else if (i.heavy) o.push({ k: 'rain', text: '비가 많이 와요' }); else if (i.rain) o.push({ k: 'rain', text: '비가 와요' });
    if (i.sleet) o.push({ k: 'snow', text: '진눈깨비가 와요' });
    if (i.mask) o.push({ k: 'dust', text: '미세먼지 ' + (DUSTW[i.dust] || '나쁨') });
    if (i.heatwave) o.push({ k: 'sun', text: '폭염이에요' });
    if (i.coldwave) o.push({ k: 'snow', text: '한파예요' });
    if (i.fog) o.push({ k: 'wind', text: '안개가 꼈어요' });
    if (i.windy) o.push({ k: 'wind', text: '바람이 세요' });
    if (i.hat && !i.rain && !i.snow) o.push({ k: 'sun', text: '햇볕이 따가워요' });
    return o;
  }
  function reasonFor(k, p) {
    var i = p.info || {}, b = p.band, s4 = S4(b), cold = !!s4 && s4.id === 'cold', L = labelOf(k);
    var bec = BEC[b] || '오늘은', outer = (p.items || []).some(function (x) { return ITEMS[x] && ITEMS[x].cat === 'outer'; });
    switch (k) {
      case 'umbrella': return i.snow ? '눈이 오니까 우산이 필요해요' : '비가 오니까 우산이 필요해요';
      case 'boots': return '비가 많이 오니까 장화를 신어요';
      case 'raincoat': return '비가 많이 오니까 우비를 입어요';
      case 'mask': return '미세먼지가 나쁘니까 마스크를 써요';
      case 'scarf': return i.windy ? '바람이 세니까 목도리를 해요' : bec + ' 목도리를 해요';
      case 'scarf_thin': return bec + ' 얇은 스카프를 해요';
      case 'gloves': return i.snow ? '눈이 오니까 장갑을 껴요' : bec + ' 장갑을 껴요';
      case 'earmuffs': return bec + ' 귀마개를 해요';
      case 'sunhat': return '햇볕이 따가우니까 모자를 써요';
      case 'fan': return i.tropicalNight ? '밤에도 더우니까 부채가 필요해요' : bec + ' 부채가 필요해요';
      case 'sunglasses': return '햇볕이 강하니까 선글라스를 써요';
      case 'vest': return '안개가 껴서 안전 조끼를 입어요';
      case 'winterboots': return '눈길이 미끄럽고 추우니까 털장화를 신어요';
      case 'drink': return i.heatwave ? '아주 더우니까 시원한 물을 자주 마셔요' : bec + ' 물을 자주 마셔요';
      case 'handwarmer': return '아주 추우니까 핫팩을 들어요';
      case 'padding': case 'coat': case 'trench': case 'windbreaker': case 'jumper': return bec + ' ' + eul(L) + ' 입어요';
      case 'cardigan': return bec + ' 얇은 겉옷(가디건)을 입어요';
      case 'longsleeve': return outer ? (cold ? bec + ' 긴팔을 안에 입어요' : '겉옷 안에 긴팔을 입어요') : '오늘은 긴팔을 입어요';
      case 'tshirt': return bec + ' 반팔을 입어요';
      case 'pants': return '오늘은 긴바지를 입어요';
      case 'shorts': return bec + ' 반바지를 입어요';
    }
    return L + ' 필요해요';
  }
  // 틀린 옷을 골랐을 때: 왜 안 되는지 부드럽게
  function whyNot(k, p) {
    var i = p.info || {}, b = p.band, need = p.items, t = temp(p), c = ITEMS[k].cat;
    if (k === 'umbrella') return '오늘은 비도 눈도 안 와요. 우산은 안 써도 돼요';
    if (k === 'mask') return '오늘은 미세먼지가 나쁘지 않아요. 마스크는 안 써도 돼요';
    if (k === 'winterboots') return '오늘은 눈길도 한파도 아니에요';
    if (k === 'vest') return '오늘은 안개가 끼지 않았어요';
    if (k === 'drink' || k === 'handwarmer') return '오늘은 그렇게 심하게 덥거나 춥지 않아요';
    if (k === 'sunglasses') return '오늘은 햇볕이 그렇게 강하지 않아요';
    if (k === 'boots' || k === 'raincoat') return i.rain || i.snow ? '비가 많이 오지는 않아요. 우산이면 돼요' : '오늘은 비가 안 와요';
    if (k === 'scarf' && need.indexOf('scarf_thin') >= 0) return '오늘은 두꺼운 목도리 말고 얇은 스카프면 돼요';
    if (k === 'scarf_thin' && need.indexOf('scarf') >= 0) return '오늘은 얇은 스카프보다 따뜻한 목도리를 해요';
    if (k === 'scarf' || k === 'scarf_thin' || k === 'gloves' || k === 'earmuffs') return '오늘은 그렇게 춥지 않아요';
    if (k === 'sunhat') return i.rain || i.snow ? '비나 눈이 오는 날이에요. 모자보다 우산이에요' : '오늘은 햇볕이 세지 않아요';
    if (k === 'fan') return '오늘은 부채가 필요할 만큼 덥지 않아요';
    if (c === 'top' || c === 'bottom' || c === 'outer') {
      var right = need.filter(function (x) { return ITEMS[x].cat === c; })[0];
      var why = (t != null ? '오늘은 ' + t + '도로 ' : '오늘은 ') + (FEEL[b] || '');
      if (right) return why + '. ' + eul(labelOf(right)) + ' 입어요';
      return why + '. ' + eun(labelOf(k)) + ' 필요 없어요';
    }
    return eun(labelOf(k)) + ' 오늘은 필요 없어요';
  }

  // ── 정이·무니 그림(층 겹치기) ──
  // 마스코트 한 장(472×448) 안에서 보여 줄 부분: 둘 다 / 정이 / 무니
  var CROP = { both: [56, 112, 360, 336], tall: [34, 24, 404, 424] };   // tall: 우산이 있을 때(우산 윗부분까지 보여요)
  function cropFor(layers) { return (layers || []).some(function (l) { return /^umbrella/.test(l); }) ? CROP.tall : CROP.both; }
  function innerStyle(c) { return 'width:' + (472 / c[2] * 100).toFixed(3) + '%;height:' + (448 / c[3] * 100).toFixed(3) + '%;left:' + (-c[0] / c[2] * 100).toFixed(3) + '%;top:' + (-c[1] / c[3] * 100).toFixed(3) + '%'; }
  function layerImgs(layers, side) {
    var back = [], front = [];
    layers.forEach(function (n) {
      var um = /^umbrella/.test(n), cls = 'of-l' + (side && !um ? ' only-' + side : '');
      var h = '<img class="' + cls + '" data-layer="' + n + '" src="' + V(DIR + n + '.png') + '" alt="">';
      (BACK.indexOf(n) >= 0 ? back : front).push(h);
    });
    return { back: back.join(''), front: front.join('') };
  }
  // side: 옷을 입는 쪽('j'|'m'), 없으면 둘 다 입어요 / view: 보여 줄 범위
  function figureHtml(layers, o) {
    o = o || {};
    var c = o.view ? CROP[o.view] : cropFor(layers), L = layerImgs(layers, o.side), inner = innerStyle(c);
    return '<span class="of-fig' + (o.cls ? ' ' + o.cls : '') + '" style="aspect-ratio:' + c[2] + '/' + c[3] + '"><span class="of-in" style="' + inner + '">' + L.back +
      '<img class="of-base" src="' + V(DIR + 'base.png') + '" alt="">' + L.front + '</span></span>';
  }

  global.JMOutfitKit = {
    cropFor: cropFor, innerStyle: innerStyle, ITEMS: ITEMS, ORDER: ORDER, CATS: CATS, ONE_OF: ONE_OF, BACK: BACK, FRONT: FRONT, CROP: CROP, PRACTICE: PRACTICE, DUSTW: DUSTW,
    labelOf: labelOf, iconUrl: iconUrl, eun: eun, eul: eul, ga: ga,
    itemsFromLayers: itemsFromLayers, layersOf: layersOf, layersForItems: layersForItems, sortLayers: sortLayers,
    plan: plan, today: today, planFor: planFor, wxOf: wxOf, windWord: windWord, temp: temp, feelsT: feelsT,
    whyChips: whyChips, reasonFor: reasonFor, whyNot: whyNot, figureHtml: figureHtml, layerImgs: layerImgs
  };
})(window);
