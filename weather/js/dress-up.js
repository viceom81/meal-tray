/*
 * dress-up.js — 「오늘 뭐 입을까?」 (서울정문학교 정문학교 상황판 · 전자칠판 1920×1080 무대)
 * ------------------------------------------------------------
 *   ① 창밖 보기   오늘 실제 날씨(상황판이 받은 Open-Meteo 값 → JM_ENV · 미세먼지)를 창문 장면으로 + 학생 4칸 온도계 + 짧은 문장·음성
 *   ② 누가 나갈까요  정이 · 무니 (+ 남학생 율이 · 여학생 별이: config.js dressUp.kids) (선생님 설정에서 이 단계를 건너뛸 수 있어요)
 *   ③ 현관에서 고르기  옷걸이 · 옷 서랍 · 신발장 · 우산꽂이 · 소품 바구니에서 눌러(또는 끌어) 입혀요. 다시 누르면 벗어요.
 *   ④ 밖으로 나가요  벌점·X 없이 장면으로: 추우면 덜덜, 비에 젖으면 물방울, 알맞으면 웃으며 「딱 좋아요!」 + 칭찬 소리
 *   ③-2 순서대로 입어요(선택)  창밖 보기에서 「순서대로 입어요」를 누르면 옷 입는 순서를 배워요 — js/dress-order.js(누를 때만 받아요)
 *   날씨 바꾸기(오른쪽 위 날씨 이름표 · 창밖 보기 단추): 날씨와 기온을 골라 연습해요. 연습 날씨는 저장하지 않아요 — 다시 열면 늘 오늘 날씨예요.
 *   선생님(왼쪽 위 톱니): 한 번에 보일 옷 4개 / 8개 / 전체 · 연습 날씨(비·눈·폭염·한파·미세먼지·천둥번개·안개·황사·바람) · 고르기 단계 · 정답 보기
 * 정답은 늘 마스코트 규칙(JMOutfitKit.plan → JMOutfit.compute, config.js mascotOutfit) — 판단은 js/dress-rules.js.
 * 결과는 저장하지 않아요(개인정보 없음). 설정(수준·캐릭터·순서 활동)만 이 기기에 저장해요.
 * 점검: ?dressup=1(바로 열기) · ?mockweather=clear|rain|snow|heat|coldwave|dust|thunder|fog|yellowdust · ?dresschar=boy|girl|j|m · ?dresslevel=4|8|all
 *
 *   JMDressUp.open(container, { speak(text), chime(), onClose }) → { close, state, go(phase) }
 */
(function (global) {
  'use strict';
  var K = global.JMOutfitKit, R = global.JMDressRules, ART = global.JMDressArt;
  var LSK = 'jm-weather.dressUp';
  var V = function (u) { return global.APP_V ? u + '?v=' + global.APP_V : u; };
  var Q = new URLSearchParams(location.search);
  // 캐릭터: 남학생 율이 · 여학생 별이(레이어 SVG, manifest) · 정이 · 무니(마스코트 옷 층).
  //   율이·별이는 config.js dressUp.kids 가 true 일 때만 보여요(새 그림이 오면 켜요 · 점검 ?dresskids=1). 꺼져 있으면 manifest 도 안 불러요.
  var ALL_CHARS = [
    { id: 'boy', name: '율이', kind: 'svg' }, { id: 'girl', name: '별이', kind: 'svg' },
    { id: 'j', name: '정이', kind: 'mascot' }, { id: 'm', name: '무니', kind: 'mascot' }
  ];
  var DCFG = (global.WEATHER_CONFIG && global.WEATHER_CONFIG.dressUp) || {};
  var NO_MASCOT = !!(global.JMSchool && !global.JMSchool.has('mascot'));   // 정이·무니가 없는 학교(학교 프로필 character 'neutral'): 율이·별이만
  var KIDS_ON = NO_MASCOT || (Q.get('dresskids') ? Q.get('dresskids') !== '0' : DCFG.kids === true);
  var CHARS = ALL_CHARS.filter(function (c) { return NO_MASCOT ? c.kind === 'svg' : (KIDS_ON || c.kind !== 'svg'); });
  var LEVELS = [{ v: 4, t: '4개' }, { v: 8, t: '8개' }, { v: 'all', t: '전체' }];
  var WXICON = {
    clear: 'img/kma/kma_01_clear.png', cloudy: 'img/kma/kma_02_mostly_cloudy.png', overcast: 'img/kma/kma_03_cloudy.png', rain: 'img/kma/kma_04_rain.png', heavy: 'img/kma/kma_08_shower.png',
    snow: 'img/kma/kma_07_snow.png', thunder: 'img/dressup/wx_thunder.svg', fog: 'img/dressup/wx_fog.svg', dust: 'img/dressup/wx_finedust.svg', yellowdust: 'img/dressup/wx_yellowdust.svg',
    heat: 'img/dressup/wx_heatwave.svg', coldwave: 'img/dressup/wx_coldwave.svg', wind: 'img/icons/weather_06_wind.png'
  };
  var MOCKICON = { clear: 'clear', rain: 'rain', snow: 'snow', heat: 'heat', coldwave: 'coldwave', dust: 'dust', thunder: 'thunder', fog: 'fog', yellowdust: 'yellowdust', wind: 'wind' };
  // 말: 옷마다 다른 입는 동사(국어 3~4 나 14단원) — 옷은 입어요, 신발·양말·장화·샌들은 신어요, 모자·털모자·우산·마스크·선글라스는 써요,
  //   장갑은 껴요, 목도리·스카프는 둘러요. 벗길 때는 모두 「벗어요」(장갑·모자도), 우산만 「접어요」. 부채·음료수·핫팩은 들어요/내려놓아요.
  var VERB = { wear: ['입어요', '벗어요'], shoe: ['신어요', '벗어요'], hat: ['써요', '벗어요'], umb: ['써요', '접어요'], glove: ['껴요', '벗어요'], wrap: ['둘러요', '벗어요'], put: ['해요', '벗어요'], hold: ['들어요', '내려놓아요'] };
  var VKIND = { boots: 'shoe', winterboots: 'shoe', sandals: 'shoe', socks: 'shoe', longsocks: 'shoe', sneakers: 'shoe', gloves: 'glove', fingergloves: 'glove', sunhat: 'hat', beanie: 'hat', mask: 'hat', sunglasses: 'hat', umbrella: 'umb', scarf: 'wrap', scarf_thin: 'wrap', earmuffs: 'put', fan: 'hold', drink: 'hold', handwarmer: 'hold',
    hairband_flower_pink: 'put', hairband_flower_yellow: 'put', hairband_ribbon: 'put' };   // 머리띠는 해요 · 벗어요
  // 이름 + 조사: 율이가/율이는/율이를, 별이가/별이는/별이를, 정이가, 무니가 (받침 있는 이름이면 「이」를 붙여 불러요)
  function jong(w) { var c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0; }
  function callName(n) { return jong(n) ? n + '이' : n; }
  function nameGa(n) { return callName(n) + '가'; }
  function nameNeun(n) { return callName(n) + '는'; }
  function nameReul(n) { return callName(n) + '를'; }
  function verbOf(k, on) { return VERB[VKIND[k] || 'wear'][on ? 0 : 1]; }
  // 다 입은 뒤 말: 「패딩을 입었어요!」「장화를 신었어요!」「우산을 접었어요」
  var PAST = { wear: ['입었어요', '벗었어요'], shoe: ['신었어요', '벗었어요'], hat: ['썼어요', '벗었어요'], umb: ['썼어요', '접었어요'], glove: ['꼈어요', '벗었어요'], wrap: ['둘렀어요', '벗었어요'], put: ['했어요', '벗었어요'], hold: ['들었어요', '내려놓았어요'] };
  var ASK = { umb: '접을까요', hold: '내려놓을까요' };   // 「패딩을 벗을까요?」「우산을 접을까요?」
  function askOf(k) { return ASK[VKIND[k]] || '벗을까요'; }
  var OFFBTN = { umb: '접을래요', hold: '내려놓을래요' };
  function offBtnOf(k) { return OFFBTN[VKIND[k]] || '벗을래요'; }
  function endDot(t) { return /[?!.]$/.test(t) ? t : t + '.'; }
  function pastOf(k, on) { return PAST[VKIND[k] || 'wear'][on ? 0 : 1]; }
  // 옷 크게 보기 카드: 한 줄 설명(날씨 단서 + 입는 동사). 「패딩이에요. 아주 추운 날 입어요.」
  var CLUE = { tshirt: '더운 날', longsleeve: '선선한 날', pants: '쌀쌀하거나 추운 날', shorts: '더운 날', skirt: '따뜻한 날', sweatshirt: '쌀쌀한 날', hoodie: '쌀쌀한 날', knit: '추운 날', socks: '신발을 신기 전에', longsocks: '추운 날 종아리까지', sneakers: '밖에 나갈 때',
    cardigan: '조금 쌀쌀한 날 가볍게', windbreaker: '바람이 부는 쌀쌀한 날', jumper: '쌀쌀한 날', trench: '쌀쌀한 봄과 가을에', coat: '추운 날', padding: '아주 추운 날', longpadding: '아주 추운 날 다리까지 따뜻하게',
    raincoat: '비가 많이 오는 날', vest: '안개 낀 날 눈에 잘 띄게', boots: '비가 많이 오는 날', winterboots: '눈 오는 추운 날', sandals: '아주 더운 날',
    umbrella: '비나 눈이 오는 날', mask: '미세먼지가 나쁜 날', scarf: '추운 날 목에', scarf_thin: '조금 쌀쌀한 날 목에', gloves: '추운 날 손에', fingergloves: '추운 날 손에', earmuffs: '추운 날 귀에',
    beanie: '추운 날 머리에', sunhat: '햇빛이 강한 날', sunglasses: '햇빛이 눈부신 날', fan: '더운 날 손에', drink: '더운 날 손에', handwarmer: '추운 날 손에',
    hairband_flower_pink: '예쁘게 꾸미고 싶을 때 머리에', hairband_flower_yellow: '예쁘게 꾸미고 싶을 때 머리에', hairband_ribbon: '예쁘게 꾸미고 싶을 때 머리에' };
  function descOf(k) { return (CLUE[k] ? CLUE[k] + ' ' : '') + verbOf(k, true) + '.'; }
  // 비슷해서 헷갈리는 옷: 「다른 점」 한 줄 + 나란히 보기(그 캐릭터가 입을 수 있는 짝만)
  var PAIRS = [
    ['padding', 'longpadding', '롱패딩은 무릎 아래까지 내려와 다리도 따뜻해요. 짧은 패딩은 움직이기 편해요.'],
    ['cardigan', 'windbreaker', '카디건은 털실로 짜서 포근해요. 바람막이는 얇지만 바람을 막아 줘요.'],
    ['gloves', 'fingergloves', '손모아장갑은 손가락이 함께 모여 더 따뜻해요. 손가락장갑은 물건을 잡기 쉬워요.'],
    ['socks', 'longsocks', '짧은 양말은 발목까지 와요. 긴 양말은 종아리까지 와서 더 따뜻해요.'],
    ['sweatshirt', 'hoodie', '후드티는 모자가 달려 있어요. 맨투맨은 모자가 없고 목이 둥글어요.'],
    ['longsleeve', 'sweatshirt', '맨투맨은 긴소매 티셔츠보다 두껍고, 소매와 밑단이 꼭 조여요.'],
    ['hoodie', 'longsleeve', '후드티는 모자가 달려 있고 더 두꺼워요.'],
    ['longsleeve', 'knit', '니트는 털실로 짜서 긴소매 티셔츠보다 더 따뜻해요.'],
    ['longsleeve', 'tshirt', '긴소매는 팔을 다 덮어서 덜 추워요. 반소매는 팔이 보여서 시원해요.'],
    ['pants', 'shorts', '긴바지는 다리를 다 덮어 줘요. 반바지는 무릎이 보여서 시원해요.'],
    ['pants', 'skirt', '긴바지는 다리를 다 덮어 줘요. 치마는 다리가 보여서 시원해요.'],
    ['cardigan', 'padding', '패딩은 솜이 빵빵하게 들어 있어 카디건보다 훨씬 따뜻해요.'],
    ['jumper', 'padding', '패딩은 솜이 빵빵하게 들어 있어 잠바보다 훨씬 따뜻해요.'],
    ['coat', 'padding', '패딩은 솜이 들어 있어 코트보다 더 따뜻해요.'],
    ['trench', 'coat', '코트는 두꺼워서 추운 날, 트렌치코트는 얇아서 쌀쌀한 날 입어요.'],
    ['windbreaker', 'raincoat', '바람막이는 바람을 막고, 비옷은 비를 막아 줘요.'],
    ['boots', 'winterboots', '털부츠는 안에 털이 있어 따뜻해요. 장화는 비를 막아 줘요.'],
    ['sneakers', 'boots', '운동화는 걷고 뛰기 편해요. 장화는 비를 막아 줘요.'],
    ['sandals', 'boots', '샌들은 발가락이 보여서 시원해요. 장화는 발을 다 덮어 비를 막아요.'],
    ['sunhat', 'beanie', '햇빛 모자는 챙이 넓어 햇빛을 가려요. 털모자는 털실로 짜서 따뜻해요.'],
    ['sunhat', 'earmuffs', '햇빛 모자는 햇빛을 가리고, 귀마개는 추운 날 귀를 따뜻하게 해요.'],
    ['scarf', 'scarf_thin', '목도리는 두꺼워서 따뜻해요. 스카프는 얇고 가벼워요.'],
    ['umbrella', 'raincoat', '우산은 손에 들고 쓰고, 비옷은 몸에 입어요.'],
    ['gloves', 'handwarmer', '장갑은 손에 끼고, 핫팩은 손에 쥐어요.']
  ];
  // 입히는 동작: 윗옷·겉옷은 위에서 아래로, 바지는 아래에서 위로, 신발은 발밑에서, 모자는 위에서, 장갑은 손에, 목도리는 감기고, 우산은 손에 쥐어요
  var MOTION = { tshirt: 'top', longsleeve: 'top', sweatshirt: 'top', hoodie: 'top', knit: 'top', cardigan: 'top', windbreaker: 'top', jumper: 'top', trench: 'top', coat: 'top', padding: 'top', longpadding: 'top', raincoat: 'top', vest: 'top',
    pants: 'bottom', shorts: 'bottom', skirt: 'bottom', boots: 'feet', winterboots: 'feet', sandals: 'feet', socks: 'feet', longsocks: 'feet', sneakers: 'feet',
    sunhat: 'hat', beanie: 'hat', earmuffs: 'hat', hairband_flower_pink: 'hat', hairband_flower_yellow: 'hat', hairband_ribbon: 'hat', mask: 'face', sunglasses: 'face', gloves: 'hand', fingergloves: 'hand', fan: 'hand', drink: 'hand', handwarmer: 'hand', scarf: 'wrap', scarf_thin: 'wrap', umbrella: 'umb' };
  var PAIR_ART = ['gloves', 'fingergloves', 'socks', 'sneakers'];   // 양손·양발에 떨어져 있는 옷: 두 짝을 가까이 모아 보여 줘요
  var CLOSED_OUTER = ['windbreaker', 'padding', 'longpadding', 'raincoat'];   // 앞을 잠근 겉옷 안의 후드티는 모자가 비어져 나오지 않게 가려요
  var LONG_OUTER = ['coat', 'longpadding'];   // 긴 겉옷 안의 치마는 옆으로 비어져 나오지 않게 가려요
  // 옷 색 고르기(율이·별이): [꾸미는 말, 색 이름, 색]. 그림의 밝고 어두운 자리는 그대로 두고 색만 바꿔요
  //   앞의 4가지·8가지는 선생님 설정에서 줄여 보일 때 나오는 색이에요. 보이는 차례는 비슷한 색끼리(HUE)
  var COLORS = [['빨간', '빨간색', '#E0423D'], ['노란', '노란색', '#F6C931'], ['파란', '파란색', '#3B76D6'], ['초록색', '초록색', '#3FA45B'], ['주황색', '주황색', '#F08A35'],
    ['분홍색', '분홍색', '#F08BB0'], ['보라색', '보라색', '#8A63C9'], ['하늘색', '하늘색', '#7CC4EC'], ['하얀', '하얀색', '#F4F4F2'], ['까만', '까만색', '#35363C'], ['회색', '회색', '#9A9CA2'],
    ['갈색', '갈색', '#8E5B3A'], ['연두색', '연두색', '#A4D04E'], ['남색', '남색', '#2C3E78'], ['베이지색', '베이지색', '#E3CDA6'], ['청록색', '청록색', '#2B9C9A']];
  var HUE = ['빨간색', '주황색', '노란색', '연두색', '초록색', '청록색', '하늘색', '파란색', '남색', '보라색', '분홍색', '갈색', '베이지색', '하얀색', '회색', '까만색'];
  // 무늬: [id, 이름]. 색과 따로 골라요(신발·모자처럼 작은 것은 색만)
  var PATTERNS = [['', '민무늬'], ['stripe', '줄무늬'], ['dot', '물방울무늬'], ['check', '체크무늬']];
  var NO_PATTERN = ['sneakers', 'boots', 'winterboots', 'sandals', 'sunhat', 'fingergloves'];
  var DYE = ['tshirt', 'longsleeve', 'sweatshirt', 'hoodie', 'knit', 'cardigan', 'windbreaker', 'coat', 'padding', 'longpadding', 'raincoat', 'pants', 'shorts', 'skirt', 'socks', 'longsocks', 'sneakers', 'boots', 'winterboots', 'sandals', 'gloves', 'fingergloves', 'beanie', 'sunhat', 'scarf'];
  var DYED = {};   // 「그림 주소|색」 → 물들인 그림(한 번 만든 것은 다시 써요)
  function dyePixels(q, hex) {
    var h = new Uint32Array(256), n = 0, s = 0, m = 0, i, j, v = [1, 3, 5].map(function (x) { return parseInt(hex.slice(x, x + 2), 16); });
    var lum = function (x) { return 0.3 * q[x] + 0.59 * q[x + 1] + 0.11 * q[x + 2]; };
    for (i = 0; i < q.length; i += 4) if (q[i + 3] > 200) { h[Math.round(lum(i))]++; n++; }
    while (m < 255 && (s += h[m]) <= n / 2) m++;   // 그 옷의 가운데 밝기 = 고른 색
    m = Math.max(1, m);
    for (i = 0; i < q.length; i += 4) {
      if (!q[i + 3]) continue;
      var t = lum(i) / m;
      for (j = 0; j < 3; j++) q[i + j] = t <= 1 ? v[j] * t : v[j] + (255 - v[j]) * Math.min(1, (t - 1) * m / Math.max(1, 255 - m));
    }
  }
  // 무늬 얹기: 옷이 있는 자리에만. 그림자는 그대로 두고, 진한 옷에는 하얗게 · 연한 옷에는 진하게(w: 그림 폭, 1칸 = 2픽셀)
  function patternPixels(q, w, pat) {
    var i, n = 0, sum = [0, 0, 0];
    for (i = 0; i < q.length; i += 4) if (q[i + 3] > 200) { n++; sum[0] += q[i]; sum[1] += q[i + 1]; sum[2] += q[i + 2]; }
    if (!n) return;
    var a = sum.map(function (v) { return v / n; }), light = 0.3 * a[0] + 0.59 * a[1] + 0.11 * a[2] > 192, gray = Math.max.apply(null, a) - Math.min.apply(null, a) < 30;
    var mul = gray ? [0.58, 0.7, 0.92] : [0.9, 0.68, 0.6], top = Math.max.apply(null, a);
    for (i = 0; i < q.length; i += 4) {
      if (!q[i + 3]) continue;
      var x = i / 4 % w, y = i / 4 / w | 0, k = 0;
      if (pat === 'stripe') k = y % 56 < 24 ? 1 : 0;
      else if (pat === 'dot') { var r = y / 44 | 0, dx = (x + (r % 2) * 26) % 52 - 26, dy = y % 44 - 22; k = Math.max(0, Math.min(1, 12.5 - Math.sqrt(dx * dx + dy * dy))); }
      else if (pat === 'check') k = ((x % 64 < 28) + (y % 64 < 28)) * 0.5;
      if (!k || (!gray && Math.min(q[i], q[i + 1], q[i + 2]) > 232)) continue;   // 하얀 별 같은 그림은 그대로
      var sh = Math.min(1, Math.max(q[i], q[i + 1], q[i + 2]) / top);   // 그림자 정도
      for (var j = 0; j < 3; j++) { var to = light ? q[i + j] * mul[j] : q[i + j] * 0.18 + 252 * sh * 0.82; q[i + j] += (to - q[i + j]) * k; }
    }
  }
  // 옷 그림을 물들여 같은 자리의 그림으로. look: 「색|무늬」(색이 비면 원래 색) · vb: 그림 판 [x,y,w,h] · box: 옷이 있는 자리(여기만 계산해요). 못 만들면 실패로 알려요(원래 색 그대로)
  function dye(src, look, vb, box) {
    var hex = look.split('|')[0], pat = look.split('|')[1];
    var key = src + '|' + look; if (DYED[key]) return Promise.resolve(DYED[key]);
    return TMO(new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { no(new Error('image')); }; im.src = src; })).then(function (im) {
      var S = 2, c = document.createElement('canvas'); c.width = Math.ceil(box[2] * S); c.height = Math.ceil(box[3] * S);
      var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, (vb[0] - box[0]) * S, (vb[1] - box[1]) * S, vb[2] * S, vb[3] * S);
      var d = x.getImageData(0, 0, c.width, c.height); if (hex) dyePixels(d.data, hex); if (pat) patternPixels(d.data, c.width, pat); x.putImageData(d, 0, 0);
      var t = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb.join(' ') + '" width="' + vb[2] + '" height="' + vb[3] + '"><image x="' + box[0] + '" y="' + box[1] + '" width="' + c.width / S + '" height="' + c.height / S + '" href="' + c.toDataURL('image/webp', 0.88) + '"/></svg>';
      return (DYED[key] = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' })));
    });
  }
  var ON_BODY = ['sandals'];     // 끈만 있는 옷(샌들)은 맨발 위에 얹어 보여 줘요(기본 몸 그림을 함께 잘라서)
  function cardSvg(M, k, Cd, crop, cls) {
    var v = Cd.vb, vb = M.vb.split(/[\s,]+/).map(Number);
    return '<svg class="' + cls + '" viewBox="' + crop.map(function (n) { return (+n).toFixed(1); }).join(' ') + '" aria-hidden="true">' +
      (Cd.sheet ? '<image href="' + Cd.src + '" x="0" y="0" width="' + vb[2] + '" height="' + vb[3] + '"/></svg>' :   // 입는 그림을 그대로 쓰는 카드(다시 받지 않아요)
      (ON_BODY.indexOf(k) >= 0 && M.base ? '<image href="' + M.base + '" x="0" y="0" width="' + vb[2] + '" height="' + vb[3] + '"/>' : '') +
      '<image href="' + Cd.src + '" x="' + v[0] + '" y="' + v[1] + '" width="' + v[2] + '" height="' + v[3] + '"/></svg>');
  }
  // 장갑·양말·운동화: 왼쪽·오른쪽 그림을 나란히 크게
  function pairSvg(M, Cd, cls) {
    var v = Cd.vb, vb = M.vb.split(/[\s,]+/).map(Number), h = v[3], w = h * 0.9;
    return '<svg class="' + cls + '" viewBox="0 0 ' + (w * 2 + 6).toFixed(1) + ' ' + h.toFixed(1) + '" aria-hidden="true">' + [v[0], v[0] + v[2] - w].map(function (x, i) {
      return '<svg x="' + (i * (w + 6)).toFixed(1) + '" y="0" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" viewBox="' + [x, v[1], w, h].map(function (n) { return n.toFixed(1); }).join(' ') + '">' +
        (Cd.sheet ? '<image href="' + Cd.src + '" x="0" y="0" width="' + vb[2] + '" height="' + vb[3] + '"/>' : '<image href="' + Cd.src + '" x="' + v[0] + '" y="' + v[1] + '" width="' + v[2] + '" height="' + v[3] + '"/>') + '</svg>'; }).join('') + '</svg>';
  }
  var SMALL_ICON = ['gloves', 'sunglasses', 'fan', 'drink', 'handwarmer', 'earmuffs', 'sunhat'];   // 손에 드는 것·작은 소품은 그림 아이콘이 더 잘 보여요
  function iyeyo(w) { return w + (jong(w) ? '이에요' : '예요'); }
  // 정이·무니 크게 보기 그림(img/dressup/cards/{옷}_{j|m}.webp — 원본 해상도 옷 층 + 원본 정이·무니, 옷 둘레 밖은 흐리게)
  function TMO(p) { return global.JMTimeout ? global.JMTimeout(p, 12000) : p; } // 답이 없으면 12초 뒤 실패로(js/news.js)
  var CARD_DIR = 'img/dressup/cards/', CARDS = null, CARDS_P = null;
  function loadCards() {
    if (CARDS_P) return CARDS_P;
    if (!global.fetch) return (CARDS_P = Promise.resolve((CARDS = {})));
    CARDS_P = TMO(fetch(V(CARD_DIR + 'cards.json'))).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { CARDS = (j && j.items) || {}; return CARDS; }).catch(function () { CARDS = {}; return CARDS; });
    return CARDS_P;
  }
  var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var SAY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  var GEAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function loadSet() {
    var d = { level: 8, wx: 'real', who: CHARS[0].id, pick: true, card: true, order: true, wt: '', olv: 1, how: true, color: 16 };
    try { var o = JSON.parse(localStorage.getItem(LSK) || '{}'); if ([4, 8, 'all'].indexOf(o.level) >= 0) d.level = o.level; if (CHARS.some(function (c) { return c.id === o.who; })) d.who = o.who; if (o.pick === false) d.pick = false; if (o.card === false) d.card = false; if (o.order === false) d.order = false; if ([1, 2, 3].indexOf(o.olv) >= 0) d.olv = o.olv; if (o.how === false) d.how = false; if ([0, 4, 8, 16].indexOf(o.colors) >= 0) d.color = o.colors; else if (o.color === 0) d.color = 0; } catch (e) {}
    var mw = Q.get('mockweather'); if (mw && R.mockOf(mw)) { d.wx = mw; d.mockQ = true; }
    var dc = Q.get('dresschar'); if (dc && CHARS.some(function (c) { return c.id === dc; })) d.who = dc;
    var dl = Q.get('dresslevel'); if (dl) d.level = dl === 'all' ? 'all' : +dl === 4 ? 4 : 8;
    return d;
  }
  function saveSet(s) { try { localStorage.setItem(LSK, JSON.stringify({ level: s.level, who: s.who, pick: s.pick, card: s.card, order: s.order, olv: s.olv, how: s.how, colors: s.color })); } catch (e) {} }

  // ── 캐릭터 그림(manifest) ──
  //   img/dressup/chars/manifest.json (율이·별이 레이어 SVG). 못 읽으면 임시 실루엣(ART.PLACEHOLDER).
  var CHAR_DIR = (global.WEATHER_CONFIG && global.WEATHER_CONFIG.dressUp && global.WEATHER_CONFIG.dressUp.charDir) || 'img/dressup/chars/';
  var MAN = null, MAN_P = null;
  // manifest 모양(그림 담당 하위 클로드와 같은 형식):
  //   { viewBox, characters: { boy: { name, viewBox, base, faces: { smile, cold, hot } }, girl: {…} },
  //     layers: [ { id, name, z, files: { boy, girl }, bbox?: { boy: [x,y,w,h] } } ], anchors? }
  //   모든 SVG 는 같은 viewBox·좌표 — base(z 0) 위에 z 오름차순으로 겹쳐요. 얼굴은 faces 중 하나(faceZ).
  function srcOf(v, base) { if (!v) return null; if (/^(data:|https?:|\/)/.test(v)) return v; return V(base + v); }
  function normManifest(m, base) {
    var res = { anchors: m.anchors || null, placeholder: !!m.placeholder };
    var C = m.characters || {};
    var KEYS = { boy: ['boy', 'yul'], girl: ['girl', 'byeol'] };   // v3 그림은 characters 키가 yul(율이) · byeol(별이)
    ['boy', 'girl'].forEach(function (id) {
      var key = KEYS[id].filter(function (k) { return C[k]; })[0], c = key && C[key]; if (!c) return;
      var o = { name: c.name || '', vb: c.viewBox || m.viewBox || '0 0 580 960', base: srcOf(c.base, base), baseZ: c.baseZ || 0, faceZ: c.faceZ != null ? c.faceZ : 2, faces: {}, layer: {}, anchors: c.anchors || m.anchors || null };
      Object.keys(c.faces || {}).forEach(function (k) { o.faces[k] = srcOf(c.faces[k], base); });
      (m.layers || []).forEach(function (L) {
        var f = L && L.files && (L.files[key] || L.files[id]); if (!f || L.id === 'face') return;
        o.layer[L.id] = { src: srcOf(f, base), z: +L.z || 0, bbox: L.bbox && (L.bbox[key] || L.bbox[id]) || null, name: L.name || '' };
      });
      // 늘 함께 겹치는 층(별이 앞머리 hair_front z47 — 겉옷 위로 머리카락이 내려와요)
      o.over = (c.overlays || []).filter(function (v) { return v && v.file && v.always !== false; }).map(function (v) { return { id: v.id, src: srcOf(v.file, base), z: +v.z || 0 }; });
      // 크게 보기 카드(몸 없이 옷만 · 몸과 같은 좌표의 viewBox): manifest.cards.{yul|byeol}.{옷} = { file, vb }
      var CK = m.cards && (m.cards[key] || m.cards[c.aliasOf] || m.cards[KEYS[id][1]]); o.cards = {};
      if (CK) Object.keys(CK).forEach(function (k) { var e = CK[k]; if (e && e.file && e.vb && e.vb.length === 4) o.cards[k] = { src: srcOf(e.file, base), vb: e.vb.map(Number), sheet: !!e.sheet }; });
      res[id] = o;
    });
    return res;
  }
  // 기본 몸 base.svg(webp 내장, 한 명에 약 210KB)는 활동을 열자마자(창밖 보기 동안) 미리 받아 둬요.
  //   다 받기 전에 캐릭터가 나오면 .du-char.loading(흐린 실루엣 + 「불러오는 중」)으로 자리를 잡아 둬요.
  var BASE_OK = {};
  function preloadBases(man) {
    if (!man || man.placeholder || typeof Image === 'undefined') return;
    ['boy', 'girl'].forEach(function (id) {
      var M = man[id]; if (!M || !M.base || BASE_OK[M.base]) return;
      var im = new Image();
      im.onload = im.onerror = function () {
        BASE_OK[M.base] = true;
        if (typeof document !== 'undefined') Array.prototype.forEach.call(document.querySelectorAll('.du-char.loading[data-who="' + id + '"]'), function (e) { e.classList.remove('loading'); });
      };
      im.src = M.base;
      [M.faces.cold, M.faces.hot].concat((M.over || []).map(function (o) { return o.src; })).forEach(function (u) { if (u) { var i2 = new Image(); i2.src = u; } });
    });
  }
  function loadManifest() {
    if (MAN_P) return MAN_P;
    if (!KIDS_ON) return (MAN_P = Promise.resolve(null));   // 율이·별이를 꺼 두면 그림을 안 불러요
    var ph = function () { MAN = normManifest(ART.PLACEHOLDER, ''); MAN.placeholder = true; return MAN; };
    if (!global.fetch) return (MAN_P = Promise.resolve(ph()));
    MAN_P = TMO(fetch(V(CHAR_DIR + 'manifest.json'), { cache: 'no-cache' })).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (m) { var n = normManifest(m, CHAR_DIR); if (!n.boy || !n.girl || !n.boy.base) throw new Error('empty'); MAN = n; preloadBases(n); return n; })
      .catch(function () { return ph(); });
    return MAN_P;
  }

  var LAYER_OF = { boots: 'rainboots', winterboots: 'furboots' };   // 옷 이름 → 율이·별이 그림 층 이름
  var HATS = ['beanie', 'sunhat'];
  var COVER_HAIR = ['beanie', 'sunhat', 'raincoat'];   // 비옷 후드는 모자 위에 그려요(모자를 쓴 채 비옷을 입으면 비옷 층을 모자 바로 위로)
  // 그리는 순서(마스코트 옷 층 순서와 같아요)
  function orderIdx(k) { var o = K.FRONT; var map = { umbrella: 'umbrella_front', scarf: 'scarf' }; var i = o.indexOf(map[k] || k); return i < 0 ? 900 : i; }
  // 정이(왼쪽)·무니(오른쪽) 한 장(472×448)에서 한 명만: 보이는 범위 · 소품 기준점
  var MCROP = { j: [30, 30, 216, 418], m: [226, 30, 216, 418] };
  var MANCH = {
    j: { head: [156, 252], top: [156, 196], eyes: [160, 274], mouth: [166, 300], neck: [162, 334], handL: [104, 372], handR: [222, 322], feet: 440, chest: [160, 380], umb: [150, 120, 108] },
    m: { head: [316, 252], top: [316, 196], eyes: [312, 274], mouth: [306, 300], neck: [310, 334], handL: [250, 322], handR: [368, 372], feet: 440, chest: [312, 380], umb: [322, 120, 108] }
  };

  // 율이·별이: 그림 층이 있는 옷만(치마·머리띠는 별이만) + 손에 드는 소품(부채·음료수·핫팩 — dress-art 그림)
  var PROPS_SVG = ['fan', 'drink', 'handwarmer'];
  function hasArt(who, k) { var M = MAN && MAN[who]; if (!M) return true; if (MAN.placeholder) return !!M.layer[LAYER_OF[k] || k] || (!R.EXTRA[k] && !R.KIN[k]); return !!M.layer[LAYER_OF[k] || k] || PROPS_SVG.indexOf(k) >= 0; }
  function availOf(who) { var kind = kindOf(who), av = R.availFor(kind); return kind === 'svg' ? av.filter(function (k) { return hasArt(who, k); }) : av; }
  function decoOf(who) { var M = MAN && !MAN.placeholder && MAN[who]; return kindOf(who) === 'svg' && M ? R.DECO.filter(function (k) { return !!M.layer[k]; }) : []; }
  function whoName(who) { var c = CHARS.filter(function (x) { return x.id === (who || (CUR && CUR.who)); })[0]; return c ? c.name : ''; }
  var CUR = null;
  function kindOf(who) { var c = CHARS.filter(function (x) { return x.id === who; })[0]; return c ? c.kind : 'svg'; }
  function open(container, options) {
    options = options || {};
    var set = loadSet(); CUR = set;
    var st = { phase: 'window', plan: null, sky: null, worn: [], choice: null, timers: [], said: [], col: {}, foot: false, closed: false, showAns: false, drag: null, scale: 1, ev: null };
    var root = document.createElement('div');
    root.className = 'jmdu'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '오늘 뭐 입을까?');
    var still = (global.Scene && global.Scene.motion === 'off') || (global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (still) root.classList.add('still');
    root.innerHTML = '<div class="du-stage">' +
      '<header class="du-head">' +
      '<button type="button" class="du-round du-gear" data-act="settings" data-say="선생님 설정" aria-label="선생님 설정">' + GEAR_SVG + '</button>' +
      '<div class="du-title"><b class="du-ttl" aria-live="polite"></b><span class="du-steps" aria-hidden="true"></span></div>' +
      '<button type="button" class="du-badge" data-act="wxpick"></button>' +
      '<button type="button" class="du-round" data-act="say" data-say="" aria-label="다시 듣기">' + SAY_SVG + '</button>' +
      '<button type="button" class="du-round du-x" data-act="close" data-say="닫기" aria-label="닫기">' + X_SVG + '</button>' +
      '</header><main class="du-body"></main><div class="du-panel" hidden></div></div>';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(root);
    var stage = root.querySelector('.du-stage'), body = root.querySelector('.du-body'), panel = root.querySelector('.du-panel');
    var $ = function (s) { return root.querySelector(s); };
    function fit() { var w = root.clientWidth, h = root.clientHeight; if (!w || !h) return; var s = Math.min(w / 1920, h / 1080); st.scale = s; stage.style.transform = 'translate(' + ((w - 1920 * s) / 2) + 'px,' + ((h - 1080 * s) / 2) + 'px) scale(' + s + ')'; }
    var ro = global.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(root); else global.addEventListener('resize', fit); fit();

    function speak(t) { if (!t) return; st.lastSay = t; st.said.push(t); if (st.said.length > 30) st.said.shift(); if (options.speak) { try { options.speak(t); } catch (e) {} } else ownSpeak(t); }
    function chime() { if (options.chime) { try { options.chime(); } catch (e) {} } }
    function later(fn, ms) { var t = setTimeout(function () { if (!st.closed) fn(); }, still ? Math.min(ms, 120) : ms); st.timers.push(t); return t; }
    function clearTimers() { st.timers.forEach(clearTimeout); st.timers = []; }
    function usage(d) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'dress_up', detail: d } })); } catch (e) {} }

    // ── 오늘 날씨(또는 연습 날씨) ──
    function computePlan() {
      var p = set.wx === 'real' ? K.plan(global.JM_ENV, null, true) : R.mockPlan(set.wx, set.wt);
      if (set.wx === 'real') p.env = global.JM_ENV || p.env || {};
      st.plan = p; st.sky = R.sky(p); st.cat = R.cat4(p);
      st.season = (p.info && p.info.season) || 'winter';
      return p;
    }
    function badge() {
      var b = $('.du-badge'), M = R.mockOf(set.wx);
      b.className = 'du-badge ' + (M ? 'practice' : 'today');
      b.innerHTML = M ? '<img src="' + V(WXICON[MOCKICON[M.id]]) + '" alt=""><span>연습 날씨 · ' + esc(M.label) + '</span><em>바꾸기</em>' : '<img src="' + V(WXICON[st.sky.kind] || WXICON.clear) + '" alt=""><span>오늘 날씨</span><em>바꾸기</em>';
      b.dataset.say = '날씨 바꾸기'; b.setAttribute('aria-label', (M ? '연습 날씨 ' + M.label : '오늘 날씨') + ' · 날씨 바꾸기');
    }
    function title(t, n) {
      $('.du-ttl').textContent = t;
      $('.du-steps').innerHTML = [1, 2, 3, 4].filter(function (i) { return set.pick || i !== 2; }).map(function (i) { return '<i class="' + (i < n ? 'done' : i === n ? 'on' : '') + '"></i>'; }).join('');
    }

    // ── 옷 색 ── 고른 색은 이 활동을 다시 시작할 때까지만 기억해요
    function shade(k, o) { var h = o && st.col[k], u = h && DYED[o.src + '|' + h]; return u ? Object.assign({}, o, { src: u }) : o; }
    function layerOf(M, k) { return M && shade(k, M.layer[LAYER_OF[k] || k]); }
    function cardOf(M, k) { return M && M.cards && shade(k, M.cards[LAYER_OF[k] || k]); }
    function canDye(k) { return set.color > 0 && kindOf(set.who) === 'svg' && !!MAN && !MAN.placeholder && DYE.indexOf(k) >= 0 && !!layerOf(MAN[set.who], k); }
    function patsOf(k) { return set.color === 16 && NO_PATTERN.indexOf(k) < 0 ? PATTERNS : []; }
    function lookOf(k) { return (st.col[k] || '|').split('|'); }   // [색, 무늬]
    function colorOf(k) { var h = lookOf(k)[0]; return (h && kindOf(set.who) === 'svg' && COLORS.filter(function (c) { return c[2] === h; })[0]) || null; }
    function fullName(k) { var c = colorOf(k), p = kindOf(set.who) === 'svg' && lookOf(k)[1]; return (c ? c[0] + ' ' : '') + (p ? PATTERNS.filter(function (x) { return x[0] === p; })[0][1] + ' ' : '') + R.label(k); }   // 「파란 줄무늬 롱패딩」
    function paint(k, look, live) {   // live(): 그사이 다른 색을 누르지 않았는지
      if (look === '|') look = '';
      var M = MAN[set.who], key = LAYER_OF[k] || k, L = M.layer[key], C = M.cards && M.cards[key], vb = M.vb.split(/[\s,]+/).map(Number), bx = L.bbox ? [L.bbox[0] - 6, L.bbox[1] - 6, L.bbox[2] + 12, L.bbox[3] + 12] : vb, S = [[L.src, vb, bx]];
      if (C && C.src !== L.src) S.push([C.src, C.vb, C.vb]);
      return Promise.all(look ? S.map(function (s) { return dye(s[0], look, s[1], s[2]); }) : []).then(function () { if (!live()) return; if (look) st.col[k] = look; else delete st.col[k]; });
    }

    // ── 캐릭터 그리기 ──
    function charHtml(who, worn, mood, cls) {
      var C = CHARS.filter(function (c) { return c.id === who; })[0] || CHARS[0];
      var items = worn.slice().sort(function (a, b) { return orderIdx(a) - orderIdx(b); });
      if (C.kind === 'mascot') return mascotHtml(who, items, mood, cls);
      var M = (MAN && MAN[who]) || normManifest(ART.PLACEHOLDER, '')[who];
      var vb = M.vb.split(/[\s,]+/).map(Number), list = [{ z: M.baseZ, s: M.base, cls: 'du-base' }], props = [];
      var face = mood === 'cold' || mood === 'wet' || mood === 'dust' || mood === 'fog' ? 'cold' : mood === 'hot' ? 'hot' : 'smile';
      if (M.faces[face] || M.faces.smile) list.push({ z: M.faceZ, s: M.faces[face] || M.faces.smile, cls: 'du-face' });
      var shoes = !items.some(function (k) { return R.SHOES.indexOf(k) >= 0; });
      if (shoes && !(st.foot && (st.phase === 'closet' || st.phase === 'outside')) && st.phase !== 'order' && worn.indexOf('sneakers') < 0) ['socks', 'sneakers'].forEach(function (l) { if (M.layer[l]) list.push({ z: M.layer[l].z, s: M.layer[l].src, k: l }); });   // 기본: 양말 + 운동화
      var v3 = !!(M.over && M.over.length) || !!(M.cards && Object.keys(M.cards).length);   // v3 그림: 모자·털모자는 비옷 후드 위에(z 순서 그대로)
      var hatZ = -1; if (!v3) items.forEach(function (k) { if (HATS.indexOf(k) >= 0 && M.layer[k]) hatZ = Math.max(hatZ, M.layer[k].z); });
      var covered = items.some(function (k) { return COVER_HAIR.indexOf(k) >= 0; });   // 모자·털모자·비옷 후드가 머리띠를 덮어요
      items.forEach(function (k) {
        if (covered && R.DECO.indexOf(k) >= 0) return;
        var L = who === set.who ? layerOf(M, k) : M.layer[LAYER_OF[k] || k];
        if (L) list.push({ z: k === 'raincoat' && hatZ >= L.z ? hatZ + 0.5 : L.z, s: L.src, k: k, hide: items.some(function (x) { return (k === 'hoodie' ? CLOSED_OUTER : k === 'skirt' ? LONG_OUTER : []).indexOf(x) >= 0; }) });
        else if (k !== R.BASE.top && k !== R.BASE.bottom && R.DECO.indexOf(k) < 0) props.push(k);
      });
      if (worn.indexOf('raincoat') < 0) (M.over || []).forEach(function (o) { list.push({ z: o.z, s: o.src, cls: 'du-over' }); });
      list.sort(function (a, b) { return a.z - b.z; });
      var keepA = Object.assign({}, ART.anchors); if (M.anchors) ART.setAnchors(M.anchors);
      var loading = M.base && !BASE_OK[M.base] && !(MAN && MAN.placeholder);   // 기본 몸(약 210KB)을 다 받기 전에는 자리 표시
      var html = '<div class="du-char ' + (cls || '') + (loading ? ' loading' : '') + '" data-who="' + who + '" data-mood="' + (mood || '') + '" style="aspect-ratio:' + vb[2] + '/' + vb[3] + '"><div class="du-ci">' +
        list.map(function (f) { return '<img' + (f.cls ? ' class="' + f.cls + '"' : '') + (f.k ? ' data-k="' + f.k + '"' : '') + (f.hide ? ' style="visibility:hidden"' : '') + ' src="' + f.s + '" alt="">'; }).join('') +
        props.map(function (k) { return ART.propSvg([k], who, M.vb).replace('<svg ', '<svg data-k="' + k + '" '); }).join('') + (mood ? ART.mood(mood, M.vb) : '') + '</div></div>';
      ART.setAnchors(keepA);
      return html;
    }
    function mascotHtml(who, items, mood, cls) {
      var c = MCROP[who], plan = st.plan, L = [], KOF = {};
      items.forEach(function (k) { if (k === 'umbrella') return; K.layersOf(k, plan).filter(function (l) { return !/^umbrella/.test(l); }).forEach(function (l) { L.push(l); KOF[l] = k; }); });
      if (mood === 'cold') L.push('shiver'); else if (mood === 'hot') L.push('sweat'); else if (mood === 'dust') L.push('worry');
      L = K.sortLayers(L);
      var side = who === 'j' ? 'only-j' : 'only-m';
      var imgs = function (arr) { return arr.map(function (n) { return '<img class="' + side + '" data-layer="' + n + '"' + (KOF[n] ? ' data-k="' + KOF[n] + '"' : '') + ' src="' + V('img/mascot/outfits/' + n + '.png') + '" alt="">'; }).join(''); };
      var back = L.filter(function (l) { return K.BACK.indexOf(l) >= 0; }), front = L.filter(function (l) { return K.BACK.indexOf(l) < 0; });
      var keepA = Object.assign({}, ART.anchors), A2 = MANCH[who];
      ART.setAnchors(A2);
      var umbSvg = items.indexOf('umbrella') >= 0 ? umbrellaMascot(who, A2) : '';
      var moodSvg = mood ? ART.mood(mood, '0 0 472 448') : '';
      if (mood === 'cold' || mood === 'wet') moodSvg += coldMouth(A2);   // 추우면 · 젖으면 웃는 입 대신 덜덜 떠는 입
      ART.setAnchors(keepA);
      return '<div class="du-char du-masc ' + (cls || '') + '" data-who="' + who + '" data-mood="' + (mood || '') + '" style="aspect-ratio:' + c[2] + '/' + c[3] + '"><div class="du-ci" style="' + K.innerStyle(c) + '">' +
        imgs(back) + '<img class="du-base ' + side + '" src="' + V('img/mascot/outfits/base.png') + '" alt="">' + imgs(front) + umbSvg + moodSvg + '</div></div>';
    }
    function coldMouth(A2) {
      var x = A2.mouth[0], y = A2.mouth[1];
      return '<svg class="du-prop du-cold-mouth" viewBox="0 0 472 448" aria-hidden="true"><ellipse cx="' + x + '" cy="' + (y + 2) + '" rx="27" ry="21" fill="#FFFFFF"/>' +
        '<path d="M' + (x - 16) + ',' + (y + 4) + ' l5,-5 l5,5 l5,-5 l5,5 l5,-5 l5,5" stroke="#3B2A22" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    function umbrellaMascot(who, A2, vbx) {
      var u = A2.umb, x = u[0], y = u[1], r = u[2], h = A2.handR, col = who === 'm' ? '#2F5D9E' : '#F07C6C';
      var hand = who === 'm' ? A2.handL : A2.handR;
      return '<svg class="du-prop" data-k="umbrella" viewBox="' + (vbx || '0 0 472 448') + '" aria-hidden="true"><path d="M' + x + ',' + (y - 6) + ' L' + hand[0] + ',' + hand[1] + '" stroke="#5A4636" stroke-width="5"/>' +
        '<path d="M' + (x - r) + ',' + y + ' C' + (x - r * .9) + ',' + (y - r * .95) + ' ' + (x + r * .9) + ',' + (y - r * .95) + ' ' + (x + r) + ',' + y + ' C' + (x + r * .7) + ',' + (y - 12) + ' ' + (x + r * .4) + ',' + (y - 12) + ' ' + (x + r / 3) + ',' + y + ' C' + (x + r * .1) + ',' + (y - 12) + ' ' + (x - r * .1) + ',' + (y - 12) + ' ' + (x - r / 3) + ',' + y + ' C' + (x - r * .4) + ',' + (y - 12) + ' ' + (x - r * .7) + ',' + (y - 12) + ' ' + (x - r) + ',' + y + 'Z" fill="' + col + '" stroke="#43291D" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M' + x + ',' + (y - r * .72) + ' v-14" stroke="#43291D" stroke-width="4" stroke-linecap="round"/>' +
        (st.sky && st.sky.kind === 'snow' ? '<path d="M' + (x - r * .8) + ',' + (y - r * .5) + ' C' + (x - r * .4) + ',' + (y - r * .9) + ' ' + (x + r * .4) + ',' + (y - r * .9) + ' ' + (x + r * .8) + ',' + (y - r * .5) + ' C' + (x + r * .4) + ',' + (y - r * .62) + ' ' + (x - r * .4) + ',' + (y - r * .62) + ' ' + (x - r * .8) + ',' + (y - r * .5) + 'Z" fill="#FFF"/>' : '') + '</svg>';
    }

    // ── 화면: ① 창밖 보기 ──
    function renderWindow() {
      st.phase = 'window'; computePlan(); badge(); title('창밖을 봐요', 1);
      var p = st.plan, S = st.sky, c4 = st.cat, t = K.temp(p), f = K.feelsT(p), dg = S.dust;
      var thermo = R.S4().map(function (c, i) { return '<li class="' + (c.id === c4.id ? 'on' : '') + '" style="--c:' + c.color + '"><span class="seg"></span><b>' + c.word + '</b>' + (c.id === c4.id ? '<em aria-hidden="true">◀ 오늘</em>' : '') + '</li>'; }).join('');
      var chips = [];
      if (t != null) chips.push('<span class="du-chip">기온 <b>' + t + '°</b></span>');
      if (f != null) chips.push('<span class="du-chip">체감 <b>' + f + '°</b></span>');
      chips.push('<span class="du-chip">바람 <b>' + esc(K.windWord(p)) + '</b></span>');
      chips.push('<span class="du-chip">미세먼지 <b>' + esc(dg ? K.DUSTW[dg] : '정보 없음') + '</b></span>');
      body.innerHTML = '<section class="du-win" data-sky="' + S.kind + '">' +
        '<div class="du-room"><div class="du-frame" role="img" aria-label="창밖: ' + esc(S.sentence) + '">' +
        '<div class="du-view-wrap">' + ART.windowView(S, st.season) + '<div class="du-fx">' + ART.fx(S.kind, { glass: true, frost: S.kind === 'coldwave', seed: 5 }) + '</div></div>' +
        '<div class="du-mull v"></div><div class="du-mull h"></div>' +
        '<div class="du-curtain l"></div><div class="du-curtain r"></div></div>' +
        '<div class="du-sill"><span class="du-pot"></span></div></div>' +
        '<aside class="du-side">' +
        '<div class="du-now"><img src="' + V(WXICON[S.kind] || WXICON.clear) + '" alt=""><b>' + esc(S.word) + '</b></div>' +
        '<p class="du-sent">오늘은 <b style="color:' + c4.color + '">' + c4.word + '</b></p>' +
        '<ol class="du-thermo" aria-label="오늘 기온: ' + c4.word + '">' + thermo + '</ol>' +
        '<div class="du-chips">' + chips.join('') + '</div>' +
        '<div class="du-goes"><button type="button" class="du-big du-go" data-act="next" data-say="옷 입으러 가요">옷 입으러 가요 ' + ARROW + '</button>' +
        '<button type="button" class="du-big du-goord" data-act="nextorder" data-say="순서대로 입어요"><i aria-hidden="true">1·2·3</i>순서대로 입어요</button></div>' +
        '</aside></section>';
      var line = S.sentence + '. 오늘은 ' + c4.say + '.';
      $('[data-act="say"]').dataset.say = line;
      later(function () { speak('창밖을 봐요. ' + line); }, 400);
      var th = body.querySelector('.du-thermo');
      if (th && options.onThermo) { th.classList.add('du-tap'); th.setAttribute('role', 'button'); th.setAttribute('tabindex', '0'); th.setAttribute('aria-label', '온도계 활동 열기'); th.addEventListener('click', function () { options.onThermo(); }); th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); options.onThermo(); } }); }
      focusFirst('.du-go');
    }

    // ── ② 누가 나갈까요 ──
    function renderPick() {
      st.phase = 'pick'; title('누가 밖에 나갈까요?', 2);
      body.innerHTML = '<section class="du-pick"><div class="du-pick-row">' + CHARS.map(function (c) {
        return '<button type="button" class="du-pc' + (c.id === set.who ? ' sel' : '') + '" data-who="' + c.id + '" data-say="' + c.name + '" aria-pressed="' + (c.id === set.who) + '">' +
          '<span class="du-pc-fig">' + charHtml(c.id, [R.BASE.top, R.BASE.bottom], '', 'small') + '</span><b>' + c.name + '</b></button>';
      }).join('') + '</div></section>';
      $('[data-act="say"]').dataset.say = '누가 밖에 나갈까요? ' + CHARS.map(function (c) { return c.name; }).join(', ') + ' 중에서 골라요.';
      later(function () { speak('누가 밖에 나갈까요?'); }, 300);
      body.querySelectorAll('.du-pc').forEach(function (b) {
        b.addEventListener('click', function () { set.who = b.dataset.who; saveSet(set); chime(); speak(nameGa(b.dataset.say) + ' 나가요. 현관으로 가요.'); later(function () { startDress(true); }, 700); });
      });
      focusFirst('.du-pc.sel');
    }

    // ── ③ 현관에서 고르기 ──
    function icon(k) {
      var whoIc = set.who === 'm' || set.who === 'boy' ? 'm' : 'j', M = kindOf(set.who) === 'svg' && MAN && !MAN.placeholder && MAN[set.who];
      var L = layerOf(M, k), Cd = cardOf(M, k);
      if (Cd) {   // v3 카드 그림(몸 없이 옷만)
        if (PAIR_ART.indexOf(k) >= 0) return pairSvg(M, Cd, 'du-ic');
        var bx = Cd.vb, sd = Math.max(bx[2], bx[3]) * 1.08 + 8, cx = bx[0] + bx[2] / 2 - sd / 2, cy = bx[1] + bx[3] / 2 - sd / 2;
        return cardSvg(M, k, Cd, [cx, cy, sd, sd], 'du-ic');
      }
      if (L && L.bbox) { var b = L.bbox, pad = 12, vb = M.vb.split(/[\s,]+/).map(Number), side = Math.max(b[2], b[3]) + pad * 2, x = b[0] + b[2] / 2 - side / 2, y = b[1] + b[3] / 2 - side / 2;
        return '<svg class="du-ic" viewBox="' + x.toFixed(0) + ' ' + y.toFixed(0) + ' ' + side.toFixed(0) + ' ' + side.toFixed(0) + '" aria-hidden="true"><image href="' + L.src + '" x="0" y="0" width="' + vb[2] + '" height="' + vb[3] + '"/></svg>'; }
      // 정이·무니: 옷 칸 그림도 그 친구가 실제로 입는 옷(크게 보기 그림)으로 — 색·모양이 입혔을 때와 같아요(장갑처럼 작은 것은 그림 아이콘)
      if (kindOf(set.who) === 'mascot' && k === 'umbrella') return artOf('umbrella').html.replace('class="du-art-svg"', 'class="du-ic"');   // 정이·무니가 쓰는 우산과 같은 색
      if (kindOf(set.who) === 'mascot' && CARDS && CARDS[k] && CARDS[k][set.who] && SMALL_ICON.indexOf(k) < 0) return '<img class="du-ic du-ic-card" src="' + V(CARD_DIR + k + '_' + set.who + '.webp') + '" alt="" draggable="false">';
      var E = R.EXTRA[k]; return '<img class="du-ic" src="' + (E ? V(E.icon.replace('{w}', whoIc)) : K.iconUrl(k, whoIc)) + '" alt="" draggable="false">';
    }
    function startDress(fresh) { if (st.mode === 'order') startOrder(); else startCloset(fresh); }
    // 「순서대로 입어요」(js/dress-order.js): 누를 때만 받아요. 못 받으면 골라 입기로 이어 가요
    var ORD_P = null;
    function loadOrder() {
      if (global.JMDressOrder) return Promise.resolve();
      return ORD_P || (ORD_P = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = V('js/dress-order.js'); s.onload = ok; s.onerror = function () { ORD_P = null; s.remove(); no(new Error('dress-order')); }; document.head.appendChild(s); }));
    }
    function startOrder() {
      loadOrder().then(function () {
        if (st.closed) return;
        R.useChar(kindOf(set.who)); st.cplan = R.forChar(st.plan, kindOf(set.who));
        global.JMDressOrder.render({ st: st, set: set, body: body, R: R, K: K, ART: ART, ARROW: ARROW, still: still, kids: kindOf(set.who) === 'svg', esc: esc, title: title, save: function () { saveSet(set); },
          charHtml: function (w, m, cls) { return charHtml(set.who, w, m, cls); }, icon: icon, artOf: artOf, rectOf: rectOf, targetOf: targetOf, fly: fly, reveal: reveal, sparkle: sparkle, done: doneNote,
          speak: speak, chime: chime, usage: usage, verbOf: verbOf, pastOf: pastOf, focus: focusFirst, setSay: function (t) { $('[data-act="say"]').dataset.say = t; } });
      }, function () { if (!st.closed) { st.mode = 'free'; startCloset(true); } });
    }
    function startCloset(fresh) {
      R.useChar(kindOf(set.who)); st.cplan = R.forChar(st.plan, kindOf(set.who));
      if (fresh || !st.choice) { st.choice = R.choices(st.cplan, set.level, (Date.now() / 86400000) | 0, availOf(set.who)); st.worn = st.choice.start.slice(); }
      st.foot = !!st.choice.foot; st.cplan.foot = st.foot;   // 양말·신발도 스스로 신어요(신발을 안 신고 나가면 알려 줘요)
      renderCloset();
    }
    function renderCloset() {
      st.phase = 'closet'; title('현관에서 옷을 골라요', 3);
      var p = st.cplan || st.plan, ch = st.choice, cls = R.classify(p);
      var deco = decoOf(set.who), cnt = {};
      var itemBtn = function (k, z, extra) {
        var on = st.worn.indexOf(k) >= 0, ans = st.showAns && cls[k] && cls[k] !== 'none';
        return '<button type="button" class="du-item' + (extra || '') + (on ? ' on' : '') + (ans ? ' ans ' + cls[k] : '') + '" data-k="' + k + '" aria-pressed="' + on + '" aria-label="' + esc(R.label(k)) + (on ? ' (입었어요)' : '') + '">' +
          (z === 'rack' ? ART.HANGER : '') + icon(k) + '<b>' + esc(R.label(k)).replace(/(손모아|손가락)장갑/, '$1<wbr>장갑') + '</b><i class="du-chk" aria-hidden="true">✓</i></button>';
      };
      var zones = R.ZONES.map(function (z) {
        var its = z.items.filter(function (k) { return ch.items.indexOf(k) >= 0; }); cnt[z.id] = its.length;
        var dk = z.id === 'basket' && deco.length ? '<div class="du-deco" role="group" aria-label="꾸미기"><span class="du-deco-h">꾸미기</span><div class="du-deco-its">' + deco.map(function (k) { return itemBtn(k, z.id, ' deco'); }).join('') + '</div></div>' : '';
        return '<div class="du-zone z-' + z.id + (its.length || dk ? '' : ' empty') + '" data-zone="' + z.id + '"><span class="du-furn">' + ART.FURN[z.id] + '</span><span class="du-zname">' + z.name + '</span><div class="du-its">' +
          its.map(function (k) { return itemBtn(k, z.id); }).join('') + dk + '</div></div>';
      }).join('');
      var kidsLay = kindOf(set.who) === 'svg' && (cnt.drawer > 4 || cnt.shoes > 2 || cnt.rack > 5);   // 율이·별이 「전체」: 옷 서랍 6칸 · 신발장 3칸 자리
      var many = ch.items.length > 12 || kidsLay;
      body.innerHTML = '<section class="du-closet">' + ART.entrance(st.sky) +
        '<div class="du-door-sky">' + ART.fx(st.sky.kind, { seed: 9, frost: st.sky.kind === 'coldwave' }) + '</div>' +
        '<div class="du-stand-wrap"><div class="du-char-slot" aria-live="polite" title="입은 옷을 누르면 벗을 수 있어요">' + charHtml(set.who, st.worn, '', 'big') + '</div></div>' +
        '<aside class="du-worn" aria-label="지금 입은 옷"><b class="du-worn-h">입은 옷</b><div class="du-worn-list"></div></aside>' +
        '<div class="du-zones' + (many ? ' many' : '') + (kidsLay ? ' kids' : '') + (deco.length ? ' hasdeco' : '') + '">' + zones + '</div>' +
        '<div class="du-foot"><button type="button" class="du-mid" data-act="swap" data-say="캐릭터 바꾸기">캐릭터 바꾸기</button>' +
        '<button type="button" class="du-mid du-alloff" data-act="alloff">모두 벗기</button>' +
        '<button type="button" class="du-big du-out" data-act="out" data-say="밖으로 나가요">밖으로 나가요 ' + ARROW + '</button></div>' +
        '</section>';
      $('[data-act="say"]').dataset.say = '오늘은 ' + st.cat.say + '. ' + (st.sky.kind !== 'clear' && st.sky.kind !== 'cloudy' && st.sky.kind !== 'overcast' ? st.sky.sentence + '. ' : '') + '무엇을 입을까요? 옷을 눌러서 입혀요.';
      if (!st.pendingOff) st.promptT = later(function () { speak(nameNeun(whoName()) + ' 무엇을 입을까요? 옷을 눌러서 입혀요.'); }, 300);
      body.querySelectorAll('.du-item').forEach(bindItem);
      body.querySelector('.du-char-slot').addEventListener('click', bodyClick);
      renderStrip();
      focusFirst('.du-item');
      if (st.pendingOff) { var po = st.pendingOff; st.pendingOff = null; later(function () { offAnim(po, true); }, still ? 60 : 450); }   // 피드백의 [벗을래요] → 현관에서 그 옷만 벗어요
    }
    function updateChar(mood) {
      closeAsk();
      var slot = body.querySelector('.du-char-slot'); if (slot) slot.innerHTML = charHtml(set.who, st.worn, mood || '', 'big');
      renderStrip();
      body.querySelectorAll('.du-item').forEach(function (b) { var on = st.worn.indexOf(b.dataset.k) >= 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', R.label(b.dataset.k) + (on ? ' (입었어요)' : '')); });
    }
    function wearNow(k, viaDrop) {
      var r = R.toggle(st.worn, k), lab = R.label(k);
      if (st.promptT) { clearTimeout(st.promptT); st.promptT = null; }   // 먼저 고르면 안내 말은 건너뛰어요
      if (viaDrop && r.action === 'off') return; // 끌어다 놓기는 입기만
      st.worn = r.worn;
      updateChar();
      var slot = body.querySelector('.du-char');
      if (slot && !still) { slot.classList.remove('hop'); void slot.offsetWidth; slot.classList.add('hop'); }
      if (r.action === 'keep') speak(K.eul(lab) + ' 입고 있어요');
      else speak(K.eul(lab) + ' ' + verbOf(k, r.action === 'on'));   // 「장갑을 껴요」「모자를 써요」「목도리를 둘러요」「우산을 접어요」
    }
    function bindItem(b) {
      var k = b.dataset.k;
      b.addEventListener('click', function (e) { if (st.dragJust) { st.dragJust = false; e.preventDefault(); return; } pickItem(k, b); });
      b.addEventListener('pointerdown', function (e) {
        if (e.button && e.button !== 0) return;
        if (st.busy || st.card) return;
        st.drag = { k: k, x: e.clientX, y: e.clientY, on: false, el: null, b: b, id: e.pointerId };
      });
    }
    root.addEventListener('pointermove', function (e) {
      var d = st.drag; if (!d || d.id !== e.pointerId) return;
      if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 16) {
        d.on = true; d.el = d.b.querySelector('.du-ic').cloneNode(true); d.el.setAttribute('class', 'du-ghost'); stage.appendChild(d.el);
        try { d.b.setPointerCapture(e.pointerId); } catch (x) {}
      }
      if (d.on) { var r = stage.getBoundingClientRect(); d.el.style.left = ((e.clientX - r.left) / st.scale - 70) + 'px'; d.el.style.top = ((e.clientY - r.top) / st.scale - 70) + 'px'; var c = body.querySelector('.du-char-slot'); if (c) { var cr = c.getBoundingClientRect(); c.classList.toggle('drop', e.clientX > cr.left && e.clientX < cr.right && e.clientY > cr.top && e.clientY < cr.bottom); } }
    });
    function endDrag(e) {
      var d = st.drag; if (!d || (e && d.id !== e.pointerId)) return; st.drag = null;
      if (!d.on) return;
      st.dragJust = true; setTimeout(function () { st.dragJust = false; }, 60);
      if (d.el && d.el.parentNode) d.el.parentNode.removeChild(d.el);
      var c = body.querySelector('.du-char-slot'); if (!c) return; c.classList.remove('drop');
      var cr = c.getBoundingClientRect();
      if (e && e.clientX > cr.left && e.clientX < cr.right && e.clientY > cr.top && e.clientY < cr.bottom && !st.busy && st.worn.indexOf(d.k) < 0) {
        var gr = { x: (e.clientX - stage.getBoundingClientRect().left) / st.scale - 90, y: (e.clientY - stage.getBoundingClientRect().top) / st.scale - 90, w: 180, h: 180 };
        wearAnim(d.k, gr);   // 끌어다 놓아도 입히는 모습을 보여 줘요
      }
    }
    root.addEventListener('pointerup', endDrag); root.addEventListener('pointercancel', endDrag);

    // ── 옷 크게 보기 카드 · 입히는 모습 ──
    function pickItem(k, b) {
      if (st.busy) return;
      if (st.worn.indexOf(k) >= 0) return offAnim(k);        // 다시 누르면 벗어요(옷걸이로 돌아가요)
      if (set.card) return openCard(k);                       // 먼저 크게 보여 줘요
      wearAnim(k, rectOf(b.querySelector('.du-ic') || b));     // 선생님 설정: 바로 입히기
    }
    function rectOf(el) { var r = stage.getBoundingClientRect(), e = el.getBoundingClientRect(); return { x: (e.left - r.left) / st.scale, y: (e.top - r.top) / st.scale, w: e.width / st.scale, h: e.height / st.scale }; }
    // 옷 그림(크게 보기 · 날아가는 그림): { html, crop(판 좌표 [x,y,w,h]), sheet([W,H]) }
    function artOf(k, who) {
      who = who || set.who;
      if (kindOf(who) === 'mascot') {
        if (k === 'umbrella') { var A2 = MANCH[who], u = A2.umb, hd = who === 'm' ? A2.handL : A2.handR, top = u[1] - u[2] - 24, cr = [u[0] - u[2] - 24, top, u[2] * 2 + 48, Math.max(hd[1] + 20 - top, u[2] * 2 + 48)];
          cr = [cr[0] - (cr[3] - cr[2]) / 2 * (cr[3] > cr[2] ? 1 : 0), cr[1], Math.max(cr[2], cr[3]), cr[3]];
          return { html: umbrellaMascot(who, A2, cr.join(' ')).replace('class="du-prop"', 'class="du-art-svg"'), crop: cr, sheet: [472, 448] }; }
        var c = CARDS && CARDS[k] && CARDS[k][who];
        if (c) return { html: '<img class="du-art-img" src="' + V(CARD_DIR + k + '_' + who + '.webp') + '" alt="" draggable="false">', crop: c.crop, box: c.box, sheet: [472, 448] };
      } else {
        var M = MAN && MAN[who], L = layerOf(M, k), Cd = cardOf(M, k);
        if (Cd) {   // v3 카드 그림(cards/yul · cards/byeol): viewBox 가 몸과 같은 좌표라 입힌 자리와 꼭 맞아요
          var cv = Cd.vb, vb0 = M.vb.split(/[\s,]+/).map(Number), sd = Math.max(cv[2], cv[3]) * 1.15 + 24, cr = [cv[0] + cv[2] / 2 - sd / 2, cv[1] + cv[3] / 2 - sd / 2, sd, sd];
          return { html: PAIR_ART.indexOf(k) >= 0 ? pairSvg(M, Cd, 'du-art-svg') : cardSvg(M, k, Cd, cr, 'du-art-svg'), crop: cr, box: cv, sheet: [vb0[2], vb0[3]] };
        }
        if (L && L.bbox) { var b = L.bbox, vb = M.vb.split(/[\s,]+/).map(Number), side = Math.max(b[2], b[3]) * 1.15 + 24, x = b[0] + b[2] / 2 - side / 2, y = b[1] + b[3] / 2 - side / 2, crop = [x, y, side, side];
          return { html: '<svg class="du-art-svg" viewBox="' + crop.map(function (n) { return n.toFixed(0); }).join(' ') + '" aria-hidden="true"><image href="' + L.src + '" x="0" y="0" width="' + vb[2] + '" height="' + vb[3] + '"/></svg>', crop: crop, box: b, sheet: [vb[2], vb[3]] }; }
      }
      return { html: icon(k).replace('class="du-ic"', 'class="du-art-img"'), crop: null, sheet: null };
    }
    function pairOf(k) {
      var av = availOf(set.who);
      for (var i = 0; i < PAIRS.length; i++) { var P = PAIRS[i], o = P[0] === k ? P[1] : P[1] === k ? P[0] : null; if (o && av.indexOf(o) >= 0) return { other: o, diff: P[2], order: P[0] === k ? [k, o] : [o, k] }; }
      return null;
    }
    function openCard(k) {
      closeCard(true);
      var A = artOf(k), name = R.label(k), pr = pairOf(k), rack = R.ZONES[0].items.indexOf(k) >= 0, shown = st.choice ? st.choice.items.concat(st.choice.start) : [];
      var wrap = document.createElement('div'); wrap.className = 'du-cardwrap';
      var dyes = canDye(k) ? COLORS.slice(0, set.color).sort(function (a, b) { return set.color < 8 ? 0 : HUE.indexOf(a[1]) - HUE.indexOf(b[1]); }) : [], pats = dyes.length ? patsOf(k) : [], look = lookOf(k);
      wrap.innerHTML = '<div class="du-card' + (dyes.length ? ' dye' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(name) + ' 크게 보기" data-k="' + k + '">' +
        '<div class="du-card-art' + (rack ? ' rack' : ' floor') + '">' + (rack ? ART.HANGER.replace('du-hanger', 'du-card-hanger') : '') + '<div class="du-art">' + A.html + '</div></div>' +
        '<div class="du-card-txt"><h2 class="du-card-name">' + esc(name) + '</h2><p class="du-card-desc">' + esc(descOf(k)) + '</p>' +
        (dyes.length ? '<div class="du-cols n' + dyes.length + '" role="group" aria-label="옷 색 고르기">' + (dyes.length > 8 ? '' : '<b>무슨 색이 좋아요?</b>') + '<div>' + dyes.map(function (c) { return '<button type="button" class="du-col" data-col="' + c[2] + '" style="--c:' + c[2] + '" aria-label="' + c[1] + '" aria-pressed="' + (look[0] === c[2]) + '"></button>'; }).join('') + '</div></div>' : '') +
        (pats.length ? '<div class="du-pats" role="group" aria-label="옷 무늬 고르기">' + pats.map(function (p) { return '<button type="button" class="du-pat" data-pat="' + p[0] + '" aria-label="' + p[1] + '" aria-pressed="' + (look[1] === p[0]) + '"><i class="p-' + (p[0] || 'plain') + '"></i>' + p[1].replace('방울무늬', '방울').replace('크무늬', '크') + '</button>'; }).join('') + '</div>' : '') +
        (pr ? '<div class="du-cmp"><p class="du-diff"><b>다른 점</b> ' + esc(pr.diff) + '</p><div class="du-cmp-row">' + pr.order.map(function (x, i) {
          var can = x === k || shown.indexOf(x) >= 0;
          return (i ? '<span class="du-vs" aria-hidden="true">와</span>' : '') + '<button type="button" class="du-cmp-it' + (x === k ? ' on' : '') + '" data-cmp="' + x + '"' + (can ? '' : ' disabled') + ' aria-label="' + esc(R.label(x)) + (x === k ? ' (지금 보는 옷)' : '') + '"><span class="du-cmp-art">' + artOf(x).html + '</span><b>' + esc(R.label(x)) + '</b></button>';
        }).join('') + '</div></div>' : '') +
        '<div class="du-card-btns"><button type="button" class="du-big du-wearit" data-act="wearit">' + esc(name.length > 4 ? '입혀 줄래요' : '입혀 줄래요') + '</button><button type="button" class="du-mid du-other" data-act="cardclose">다른 옷 볼래요</button></div></div></div>';
      stage.appendChild(wrap); st.card = { k: k, el: wrap };
      if (!still && wrap.animate) wrap.querySelector('.du-card').animate([{ transform: 'scale(.86)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
      var line = iyeyo(name) + '. ' + descOf(k) + (pr ? ' ' + pr.diff : '');
      speak(line); usage('card-' + k);
      wrap.querySelectorAll('[data-cmp]').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.cmp !== k) openCard(b.dataset.cmp); }); });
      function repaint() {
        var want = look.join('|'), live = function () { return want === look.join('|') && !st.closed && !!st.card && st.card.el === wrap; };
        paint(k, want, live).then(function () {
          if (!live()) return;
          A = artOf(k); wrap.querySelector('.du-art').innerHTML = A.html;
          var c2 = wrap.querySelector('.du-cmp-it.on .du-cmp-art'); if (c2) c2.innerHTML = A.html;
          var it = body.querySelector('.du-item[data-k="' + k + '"] .du-ic'); if (it) it.outerHTML = icon(k);
        }, function () {});   // 못 바꾸면 원래 색 그대로 입어요
        wrap.querySelectorAll('[data-col]').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.col === look[0]); });
        wrap.querySelectorAll('[data-pat]').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.pat === look[1]); });
      }
      wrap.querySelectorAll('[data-col]').forEach(function (b) { b.addEventListener('click', function () {   // 색을 누르면 옷 그림이 그 색으로(한 번 더 누르면 처음 색)
        look[0] = b.dataset.col === look[0] ? '' : b.dataset.col; speak(look[0] ? b.getAttribute('aria-label') : '처음 색'); repaint();
      }); });
      wrap.querySelectorAll('[data-pat]').forEach(function (b) { b.addEventListener('click', function () { look[1] = b.dataset.pat; speak(b.getAttribute('aria-label')); repaint(); }); });
      wrap.querySelector('[data-act="wearit"]').addEventListener('click', function () {
        var from = rectOf(wrap.querySelector('.du-art')); closeCard(true); wearAnim(k, from);
      });
      wrap.querySelector('[data-act="cardclose"]').addEventListener('click', function () { closeCard(); });
      wrap.addEventListener('click', function (e) { if (e.target === wrap) closeCard(); });
      focusFirst('.du-wearit');
    }
    function closeCard(silent) {
      var c = st.card; if (!c) return; st.card = null;
      if (c.el.parentNode) c.el.parentNode.removeChild(c.el);
      if (!silent) { var b = body.querySelector('.du-item[data-k="' + c.k + '"]'); if (b) try { b.focus({ preventScroll: true }); } catch (x) {} }
    }
    // 캐릭터 그림에서 그 옷이 놓이는 자리(무대 좌표)
    function targetOf(k, A) {
      var slot = body.querySelector('.du-char-slot'); if (!slot) return null;
      var els = slot.querySelectorAll('[data-k="' + k + '"]'); if (!els.length) { var c = slot.querySelector('.du-char'); return c ? rectOf(c) : null; }
      var el = els[0];
      if (A && A.crop && A.sheet) { var R0 = rectOf(el); return { x: R0.x + A.crop[0] / A.sheet[0] * R0.w, y: R0.y + A.crop[1] / A.sheet[1] * R0.h, w: A.crop[2] / A.sheet[0] * R0.w, h: A.crop[3] / A.sheet[1] * R0.h }; }
      var u = null; Array.prototype.forEach.call(el.tagName.toLowerCase() === 'svg' ? el.children : [el], function (ch) { var r = rectOf(ch); if (!r.w) return; u = u ? { x: Math.min(u.x, r.x), y: Math.min(u.y, r.y), x2: Math.max(u.x2, r.x + r.w), y2: Math.max(u.y2, r.y + r.h) } : { x: r.x, y: r.y, x2: r.x + r.w, y2: r.y + r.h }; });
      return u ? { x: u.x, y: u.y, w: u.x2 - u.x, h: u.y2 - u.y } : rectOf(el);
    }
    // 옷 그림이 a 에서 b 로 날아가요(약 0.75초, 살짝 포물선)
    function fly(html, a, b, back) {
      return new Promise(function (done) {
        if (still || !a || !b || !stage.animate) return done();
        var g = document.createElement('div'); g.className = 'du-fly'; g.innerHTML = html;
        g.style.left = a.x + 'px'; g.style.top = a.y + 'px'; g.style.width = a.w + 'px'; g.style.height = a.h + 'px';
        stage.appendChild(g); st.flyEl = g;
        var sx = b.w / a.w, sy = b.h / a.h, dx = b.x - a.x, dy = b.y - a.y;
        var mid = 'translate(' + (dx * 0.5) + 'px,' + (dy * 0.5 - 120) + 'px) scale(' + ((1 + sx) / 2) + ',' + ((1 + sy) / 2) + ') rotate(' + (back ? 6 : -6) + 'deg)';
        var an = g.animate([{ transform: 'none', opacity: 1 }, { transform: mid, opacity: 1, offset: 0.55 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')', opacity: back ? 0 : 1 }],
          { duration: 780, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
        var fin = function () { if (g.parentNode) g.parentNode.removeChild(g); st.flyEl = null; done(); };
        an.onfinish = fin; an.oncancel = fin;
        st.timers.push(setTimeout(fin, 1600));
      });
    }
    // 옷 종류에 맞는 입히는 모습
    function reveal(els, k, A) {
      var type = MOTION[k] || 'top', bx = A && A.box && A.sheet ? A.box : A && A.crop ? A.crop : null, S = A && A.sheet;
      var f = bx && S ? { x: bx[0] / S[0] * 100, y: bx[1] / S[1] * 100, w: bx[2] / S[0] * 100, h: bx[3] / S[1] * 100 } : { x: 25, y: 25, w: 50, h: 50 };
      var org = (f.x + f.w / 2).toFixed(1) + '% ' + (f.y + f.h / 2).toFixed(1) + '%', K0;
      if (still) K0 = [{ opacity: 0 }, { opacity: 1 }];
      else if (type === 'top') K0 = [{ clipPath: 'inset(' + f.y + '% 0% ' + (100 - f.y) + '% 0%)', transform: 'translateY(-' + (f.h * 0.2).toFixed(1) + '%)' }, { clipPath: 'inset(0% 0% 0% 0%)', transform: 'none' }];
      else if (type === 'bottom') K0 = [{ clipPath: 'inset(' + (f.y + f.h) + '% 0% ' + (100 - f.y - f.h) + '% 0%)', transform: 'translateY(' + (f.h * 0.2).toFixed(1) + '%)' }, { clipPath: 'inset(0% 0% 0% 0%)', transform: 'none' }];
      else if (type === 'feet') K0 = [{ transform: 'translateY(' + Math.max(4, f.h * 0.6).toFixed(1) + '%)', opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }];
      else if (type === 'hat') K0 = [{ transform: 'translateY(-' + Math.max(6, f.h).toFixed(1) + '%) scale(1.08)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }];
      else if (type === 'face') K0 = [{ transform: 'scale(1.35)', opacity: 0 }, { transform: 'none', opacity: 1 }];
      else if (type === 'hand') K0 = [{ transform: 'scale(.35)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }];
      else if (type === 'wrap') K0 = [{ clipPath: 'inset(0% ' + (100 - f.x) + '% 0% ' + f.x + '%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }];
      else K0 = [{ transform: 'translateY(4%) rotate(-14deg)', opacity: 0 }, { transform: 'none', opacity: 1 }];   // 우산: 손에 쥐어요
      Array.prototype.forEach.call(els, function (el) {
        // 정이·무니 한 장 그림은 한쪽만 보이게(only-j/only-m 의 clip-path)를 지켜요
        var sideR = el.classList && el.classList.contains('only-j') ? 50 : 0, sideL = el.classList && el.classList.contains('only-m') ? 50 : 0;
        var KK = (sideR || sideL) ? K0.map(function (fr) {
          var o = Object.assign({}, fr), m = o.clipPath && /inset\(([-\d.]+)%? ([-\d.]+)%? ([-\d.]+)%? ([-\d.]+)%?\)/.exec(o.clipPath);
          if (m) o.clipPath = 'inset(' + m[1] + '% ' + Math.max(+m[2], sideR) + '% ' + m[3] + '% ' + Math.max(+m[4], sideL) + '%)';
          else o.clipPath = 'inset(0% ' + sideR + '% 0% ' + sideL + '%)';
          return o;
        }) : K0;
        el.style.transformOrigin = type === 'umb' ? (f.x + f.w / 2).toFixed(1) + '% ' + (f.y + f.h).toFixed(1) + '%' : org;
        if (el.animate) el.animate(KK, { duration: still ? 200 : 540, easing: 'cubic-bezier(.2,.8,.3,1)' });
      });
    }
    function sparkle(r) {
      if (still || !r) return;
      var sp = document.createElement('div'); sp.className = 'du-spark'; sp.style.left = (r.x + r.w / 2) + 'px'; sp.style.top = (r.y + r.h / 2) + 'px';
      sp.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i>'; stage.appendChild(sp); later(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 1100);
    }
    function doneNote(t) {
      var slot = body.querySelector('.du-stand-wrap'); if (!slot) return;
      var o = slot.querySelector('.du-done'); if (o) o.parentNode.removeChild(o);
      o = document.createElement('p'); o.className = 'du-done'; o.setAttribute('role', 'status'); o.textContent = t; slot.appendChild(o);
      later(function () { if (o.parentNode) o.parentNode.removeChild(o); }, 2200);
    }
    function wearAnim(k, from) {
      if (st.busy) return; st.busy = true;
      if (st.promptT) { clearTimeout(st.promptT); st.promptT = null; }
      var A = artOf(k), r = R.toggle(st.worn, k);
      st.worn = r.worn; updateChar();
      var slot = body.querySelector('.du-char-slot'), els = slot ? slot.querySelectorAll('[data-k="' + k + '"]') : [];
      Array.prototype.forEach.call(els, function (e) { e.style.opacity = '0'; });
      var to = targetOf(k, A);
      st.dressing = k;
      fly(A.html, from, to).then(function () {
        if (st.closed) return;
        Array.prototype.forEach.call(els, function (e) { e.style.opacity = ''; });
        reveal(els, k, A);
        var c = body.querySelector('.du-char-slot .du-char'); if (c && !still) { c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); }
        later(function () {
          st.busy = false; st.dressing = null;
          var t = K.eul(fullName(k)) + ' ' + pastOf(k, true) + '!';   // 「패딩을 입었어요!」「파란 롱패딩을 입었어요!」
          doneNote(t); speak(t); sparkle(to); chime();
        }, still ? 220 : 560);
      });
    }
    function offAnim(k, force) {
      if (st.busy) return;
      closeAsk();
      if (st.promptT) { clearTimeout(st.promptT); st.promptT = null; }
      var r0 = R.toggle(st.worn, k);
      if (r0.action === 'keep') { speak(K.eul(R.label(k)) + ' 입고 있어요'); return; }
      var bl = !force && set.order ? R.blockerOf(st.worn, k) : null;
      if (bl) {   // 겹친 옷 순서 지키기: 바깥 옷을 억지로 벗기지 않고 알려 줘요
        var t0 = '먼저 ' + K.eul(R.label(bl)) + ' 벗어야 해요'; doneNote(t0); speak(t0); flash(bl); st.lastBlock = { k: k, by: bl }; return;
      }
      st.busy = true;
      var A = artOf(k), from = targetOf(k, A), btn = body.querySelector('.du-item[data-k="' + k + '"]'), to = btn ? rectOf(btn.querySelector('.du-ic') || btn) : null;
      st.worn = r0.worn; updateChar();
      var t = K.eul(R.label(k)) + ' ' + verbOf(k, false);   // 「패딩을 벗어요」「우산을 접어요」
      fly(A.html, from, to, true).then(function () {
        if (st.closed) return; st.busy = false;
        doneNote(t); speak(t);
        if (btn && btn.animate && !still) btn.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 260 });
      });
    }

    // ── 벗기: 몸에서 바로 · 입은 옷 줄 · 모두 벗기 ──
    function removable() { return st.worn.filter(function (k) { return k !== R.BASE.top && k !== R.BASE.bottom; }); }
    function renderStrip() {
      var list = body.querySelector('.du-worn-list'); if (!list) return;
      var ws = removable();
      list.parentNode.classList.toggle('many', ws.length > 6);
      list.innerHTML = ws.length ? ws.map(function (k) {
        return '<div class="du-wi" data-k="' + k + '"><span class="du-wi-ic">' + icon(k) + '</span><b' + (R.label(k).length > 5 ? ' class="long"' : '') + '>' + esc(R.label(k)) + '</b>' +
          '<button type="button" class="du-wx" data-off="' + k + '" aria-label="' + esc(R.label(k)) + ' ' + esc(verbOf(k, false).replace(/요$/, '기')) + '">' + X_SVG + '</button></div>';
      }).join('') : '<p class="du-worn-none">기본 옷만<br>입었어요</p>';
      list.querySelectorAll('[data-off]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); if (!st.busy) offAnim(b.dataset.off); }); });
    }
    // 그 옷이 캐릭터 그림에서 차지하는 자리(무대 좌표): 정이·무니는 cards.json 의 옷 상자, 율이·별이는 레이어 bbox, 소품은 그림 범위
    function hitRect(k) {
      var slot = body.querySelector('.du-char-slot'); if (!slot) return null;
      var el = slot.querySelector('[data-k="' + k + '"]'); if (!el) return null;
      var A = artOf(k);
      if (A.box && A.sheet && el.tagName.toLowerCase() === 'img') { var R0 = rectOf(el); return { x: R0.x + A.box[0] / A.sheet[0] * R0.w, y: R0.y + A.box[1] / A.sheet[1] * R0.h, w: A.box[2] / A.sheet[0] * R0.w, h: A.box[3] / A.sheet[1] * R0.h }; }
      return targetOf(k, null);
    }
    function bodyClick(e) {
      if (st.busy || st.card) return;
      var sr = stage.getBoundingClientRect(), x = (e.clientX - sr.left) / st.scale, y = (e.clientY - sr.top) / st.scale;
      var slot = body.querySelector('.du-char-slot'), order = [];
      Array.prototype.forEach.call(slot.querySelectorAll('[data-k]'), function (el) { var k = el.getAttribute('data-k'); var i = order.indexOf(k); if (i >= 0) order.splice(i, 1); order.push(k); });
      order = order.reverse().filter(function (k) { return st.worn.indexOf(k) >= 0 && k !== R.BASE.top && k !== R.BASE.bottom; });   // 위에 그린 옷부터
      // ① 그림 픽셀로(가장 위 레이어부터) ② 못 찾으면 옷 상자(bbox·cards.json)로
      var inBox = order.filter(function (k) { var r = hitRect(k); return r && x >= r.x - 12 && x <= r.x + r.w + 12 && y >= r.y - 12 && y <= r.y + r.h + 12; });
      for (var i = 0; i < inBox.length; i++) if (pixelHit(inBox[i], e.clientX, e.clientY)) return openAsk(inBox[i], hitRect(inBox[i]));
      if (inBox.length) return openAsk(inBox[0], hitRect(inBox[0]));
    }
    var PIX = {};   // 옷 그림 알파(눌렀는지 판정) — 같은 출처 그림만
    function alphaAt(img, px, py) {
      var src = img.currentSrc || img.src, c = PIX[src];
      try {
        if (!c) { var W = img.naturalWidth || 472, H = img.naturalHeight || 448; c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(img, 0, 0, W, H); c = PIX[src] = { ctx: c.getContext('2d'), W: W, H: H }; }
        var X0 = Math.round(px * c.W), Y0 = Math.round(py * c.H), d = c.ctx.getImageData(Math.max(0, X0 - 4), Math.max(0, Y0 - 4), 9, 9).data;
        for (var i = 3; i < d.length; i += 4) if (d[i] > 40) return true;
        return false;
      } catch (er) { return true; }
    }
    function pixelHit(k, cx, cy) {
      var els = body.querySelectorAll('.du-char-slot [data-k="' + k + '"]');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el.tagName.toLowerCase() === 'img') {
          var r = el.getBoundingClientRect(); if (!r.width) continue;
          var px = (cx - r.left) / r.width, py = (cy - r.top) / r.height;
          if (px < 0 || py < 0 || px > 1 || py > 1) continue;
          if (el.classList.contains('only-j') && px > 0.5) continue;
          if (el.classList.contains('only-m') && px < 0.5) continue;
          if (alphaAt(el, px, py)) return true;
        } else {
          var shapes = el.querySelectorAll('path,rect,circle,ellipse,polygon,line');
          for (var j = 0; j < shapes.length; j++) {
            var sh = shapes[j]; if (!sh.getScreenCTM || !sh.isPointInFill) continue;
            var pt = el.createSVGPoint(); pt.x = cx; pt.y = cy; var lp = pt.matrixTransform(sh.getScreenCTM().inverse());
            try { if (sh.isPointInFill(lp) || sh.isPointInStroke(lp)) return true; } catch (er2) {}
          }
        }
      }
      return false;
    }
    function flash(k, keep) {
      var els = body.querySelectorAll('.du-char-slot [data-k="' + k + '"], .du-walker [data-k="' + k + '"]');
      Array.prototype.forEach.call(els, function (el) { el.classList.add('du-hl'); });
      if (!keep) later(function () { Array.prototype.forEach.call(els, function (el) { el.classList.remove('du-hl'); }); }, 1600);
      var wi = body.querySelector('.du-wi[data-k="' + k + '"]'); if (wi && wi.animate && !still) wi.animate([{ transform: 'scale(1.15)' }, { transform: 'none' }], { duration: 400 });
    }
    function openAsk(k, r) {
      closeAsk(); flash(k, true);
      var dn = body.querySelector('.du-done'); if (dn) dn.parentNode.removeChild(dn);   // 앞의 안내 말은 치워요(말풍선과 겹치지 않게)
      var q = K.eul(R.label(k)) + ' ' + askOf(k) + '?';   // 「패딩을 벗을까요?」
      var a = document.createElement('div'); a.className = 'du-ask'; a.setAttribute('role', 'dialog'); a.setAttribute('aria-label', q);
      a.style.left = Math.min(Math.max(r.x + r.w * 0.55, 60), 760) + 'px'; a.style.top = Math.max(r.y + r.h * 0.2 - 40, 130) + 'px';
      a.innerHTML = '<p>' + esc(q) + '</p><div class="du-ask-btns"><button type="button" class="du-big du-askoff" data-act="askoff">' + offBtnOf(k) + '</button>' +
        '<button type="button" class="du-round du-askx" data-act="askx" aria-label="그대로 둘래요">' + X_SVG + '</button></div>';
      stage.appendChild(a); st.ask = { k: k, el: a };
      a.querySelector('.du-askoff').addEventListener('click', function (e) { e.stopPropagation(); var kk = k; closeAsk(); offAnim(kk); });
      a.querySelector('.du-askx').addEventListener('click', function (e) { e.stopPropagation(); closeAsk(); });
      speak(q); focusFirst('.du-askoff');
    }
    function closeAsk() {
      var a = st.ask; if (!a) return; st.ask = null;
      if (a.el.parentNode) a.el.parentNode.removeChild(a.el);
      Array.prototype.forEach.call(body.querySelectorAll('.du-hl'), function (el) { el.classList.remove('du-hl'); });
    }
    function allOff() {
      if (st.busy) return;
      var ws0 = [R.BASE.top, R.BASE.bottom].concat(st.foot ? R.FOOT : []), ws = removable().filter(function (k) { return ws0.indexOf(k) < 0; }); closeAsk();
      if (!ws.length && st.worn.length === ws0.length) { speak('벗을 옷이 없어요'); return; }
      var froms = ws.map(function (k) { return { k: k, A: artOf(k), from: targetOf(k, artOf(k)), btn: body.querySelector('.du-item[data-k="' + k + '"]') }; });
      st.busy = true; st.worn = ws0; updateChar();
      Promise.all(froms.map(function (f) { return fly(f.A.html, f.from, f.btn ? rectOf(f.btn.querySelector('.du-ic') || f.btn) : null, true); })).then(function () {
        if (st.closed) return; st.busy = false; doneNote('모두 벗어요'); speak('모두 벗어요. 처음 옷으로 돌아왔어요.');
      });
    }

    // ── ④ 밖으로 나가요 ──
    function renderOutside() {
      closeCard(true); closeAsk(); st.busy = false;
      st.phase = 'outside'; title('밖으로 나왔어요', 4);
      var scope = set.level === 'all' ? null : st.choice.items.concat(st.choice.start);
      var rj = set.wx === 'real' && R.rainJudge ? R.rainJudge(R.rainInput()) : null;   // 비 올 준비 판정(연습 날씨면 건너뜀)
      var ev = R.evaluate(st.cplan || st.plan, st.worn, scope, rj); st.ev = ev;
      usage(ev.ok ? 'good' : 'issue-' + ev.kind);
      body.innerHTML = '<section class="du-out" data-sky="' + st.sky.kind + '" data-result="' + (ev.ok ? 'good' : ev.kind) + '">' + ART.outside(st.sky, st.season) +
        '<div class="du-fx">' + ART.fx(st.sky.kind, { seed: 3, flurry: false }) + '</div>' +
        '<div class="du-walker">' + charHtml(set.who, st.worn, '', 'out') + '</div>' +
        '<div class="du-bubble" hidden><p class="du-say"></p>' + (!ev.ok && ev.rainGear ? ev.rainGear.map(function (k) { return '<span class="du-need off" data-rain-off="' + k + '">' + icon(k) + '<b>' + esc(R.label(k)) + '</b><em class="du-need-tag">빼요</em><i class="du-need-x" aria-hidden="true">' + X_SVG + '</i></span>'; }).join('') :
          !ev.ok && ev.item ? '<span class="du-need' + (ev.off ? ' off' : '') + '">' + icon(ev.item) + '<b>' + esc(R.label(ev.item)) + '</b>' + (ev.off ? '<i class="du-need-x" aria-hidden="true">' + X_SVG + '</i>' : '') + '</span>' : '') +
        (ev.ok && ev.note ? '<span class="du-tip du-rain-note">' + esc(ev.note) + '</span>' : '') +
        (ev.ok && ev.tip ? '<span class="du-tip">' + icon(ev.tip.item) + esc(ev.tip.say) + '</span>' : '') + '</div>' +
        '<div class="du-foot out">' +
        (ev.ok ? '<button type="button" class="du-mid" data-act="again" data-say="처음부터 다시 해요">처음부터</button><button type="button" class="du-mid" data-act="wxpick" data-say="다른 날씨로 해 봐요">다른 날씨로 해 봐요</button>' :
          (ev.off ? '<button type="button" class="du-big du-retry du-offnow" data-act="offnow">' + offBtnOf(ev.off) + '</button><button type="button" class="du-mid" data-act="retry" data-say="다시 입어 볼래요">다시 입어 볼래요</button>' :
          '<button type="button" class="du-big du-retry" data-act="retry" data-say="다시 입어 볼래요">다시 입어 볼래요</button>') + '<button type="button" class="du-mid" data-act="again" data-say="처음부터 다시 해요">처음부터</button>') +
        '</div></section>';
      $('[data-act="say"]').dataset.say = ev.ok ? ev.say + (ev.tip ? ' ' + ev.tip.say + '.' : '') : ev.say;
      var w = body.querySelector('.du-walker');
      speak(nameGa(whoName()) + ' 밖으로 나가요.');
      later(function () {
        w.classList.add('arrived');
        var c = w.querySelector('.du-char'); if (c) c.outerHTML = charHtml(set.who, st.worn, ev.mood, 'out');
        var bb = body.querySelector('.du-bubble'); bb.hidden = false; bb.querySelector('.du-say').textContent = endDot(ev.say);
        if (ev.off) flash(ev.off, true);   // 알맞지 않은 옷에 표시
        if (ev.rainGear) ev.rainGear.forEach(function (k) { if (k !== ev.off) flash(k, true); });
        if (ev.ok) { chime(); confetti(); }
        speak(ev.ok ? ev.say + ' ' + nameGa(whoName()) + ' 날씨에 맞게 입었어요.' + (ev.tip ? ' ' + ev.tip.say + '.' : '') : endDot(ev.say));
        focusFirst(ev.ok ? '[data-act="again"]' : '.du-retry');
      }, 1500);
    }
    function confetti() {
      if (still) return;
      var box = document.createElement('div'); box.className = 'du-conf'; var C = ['#FFD45C', '#FF8FA3', '#00B0F0', '#8ED1C0', '#C9B6E4'];
      for (var i = 0; i < 46; i++) { var e = document.createElement('i'); e.style.left = (Math.random() * 100) + '%'; e.style.background = C[i % C.length]; e.style.animationDelay = (Math.random() * .6) + 's'; e.style.transform = 'rotate(' + (Math.random() * 360) + 'deg)'; box.appendChild(e); }
      body.appendChild(box); later(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 3200);
    }

    // ── 선생님 설정 ──
    // ── 날씨 바꾸기 ── 날씨와 기온을 골라요. 이 창을 닫으면 잊어요(다음에 열면 늘 오늘 날씨 — 예전 연습 날씨가 남아 있지 않게)
    function openWx(sel) {
      if (st.busy) return;
      closeCard(true); closeAsk();
      sel = sel || { wx: set.wx, wt: set.wt };
      var temps = sel.wx === 'real' ? [] : R.mockTemps(sel.wx), M = R.mockOf(sel.wx), natural = M ? R.cat4(R.mockPlan(sel.wx)).id : '', cur = temps.some(function (t) { return t.id === sel.wt; }) ? sel.wt : natural, S4 = {};
      R.S4().forEach(function (s) { S4[s.id] = s; });
      var cell = function (id, ic, lab) { var on = sel.wx === id; return '<button type="button" class="du-wxc' + (on ? ' on' : '') + (id === 'real' ? ' real' : '') + '" data-wx="' + id + '" data-say="' + lab + '" aria-pressed="' + on + '"><img src="' + V(ic) + '" alt=""><b>' + lab + '</b></button>'; };
      var realK = set.wx === 'real' && st.sky ? st.sky.kind : R.sky(Object.assign({}, K.plan(global.JM_ENV, null, true), { env: global.JM_ENV || {} })).kind;
      panel.innerHTML = '<div class="du-pbox du-wxbox" role="dialog" aria-label="날씨 바꾸기"><div class="du-ph"><b>어떤 날씨로 할까요?</b><button type="button" class="du-round" data-act="pclose" data-say="닫기" aria-label="날씨 바꾸기 닫기">' + X_SVG + '</button></div>' +
        '<div class="du-wxs">' + cell('real', WXICON[realK] || WXICON.clear, '오늘 날씨') + R.MOCK.map(function (m) { return cell(m.id, WXICON[MOCKICON[m.id]], m.label); }).join('') + '</div>' +
        '<div class="du-wxt">' + (temps.length > 1 ? '<span>얼마나 추울까요?</span>' + temps.map(function (t) { var on = t.id === cur; return '<button type="button" class="du-opt' + (on ? ' on' : '') + '" data-wt="' + t.id + '" data-say="' + S4[t.id].word + '" aria-pressed="' + on + '" style="--c:' + S4[t.id].color + '"><i></i>' + S4[t.id].word + '</button>'; }).join('') : '<span class="off">' + (sel.wx === 'real' ? '상황판이 받은 진짜 날씨예요' : esc(M.label) + '일 때는 늘 「' + S4[natural].word + '」예요') + '</span>') + '</div>' +
        '<div class="du-wxf"><p>연습 날씨는 이 창을 닫으면 오늘 날씨로 돌아와요.</p><button type="button" class="du-big" data-act="wxgo" data-say="이 날씨로 해요">이 날씨로 해요 ' + ARROW + '</button></div></div>';
      panel.hidden = false;
      panel.querySelectorAll('[data-wx]').forEach(function (b) { b.addEventListener('click', function () { var m = R.mockOf(b.dataset.wx); openWx({ wx: b.dataset.wx, wt: '' }); speak(m ? m.label : '오늘 날씨'); }); });
      panel.querySelectorAll('[data-wt]').forEach(function (b) { b.addEventListener('click', function () { var w = b.dataset.wt; openWx({ wx: sel.wx, wt: w === natural ? '' : w }); speak(S4[w].word); }); });
      panel.querySelector('[data-act="wxgo"]').addEventListener('click', function () { set.wx = sel.wx; set.wt = sel.wt || ''; set.mockQ = false; st.choice = null; panel.hidden = true; usage('wx-' + set.wx + (set.wt ? '-' + set.wt : '')); restart(); });
      var f = panel.querySelector('.du-wxc.on'); if (f) f.focus({ preventScroll: true });
    }
    function openPanel() {
      var lv = LEVELS.map(function (l) { return '<button type="button" class="du-opt' + (set.level === l.v ? ' on' : '') + '" data-lv="' + l.v + '" data-say="옷 ' + l.t + '" aria-pressed="' + (set.level === l.v) + '">' + l.t + '</button>'; }).join('');
      panel.innerHTML = '<div class="du-pbox" role="dialog" aria-label="선생님 설정"><div class="du-ph"><b>선생님 설정</b><button type="button" class="du-round" data-act="pclose" data-say="설정 닫기" aria-label="설정 닫기">' + X_SVG + '</button></div>' +
        '<h3>한 번에 보일 옷 <small>8개: 율이·별이는 양말·운동화와 비슷한 옷이 더 나와요</small></h3><div class="du-opts">' + lv + '</div>' +
        '<h3>옷 색 고르기 <small>율이·별이 옷을 크게 볼 때 색과 무늬를 골라요</small></h3><div class="du-opts">' + [[0, '안 골라요'], [4, '4가지'], [8, '8가지'], [16, '16가지와 무늬']].map(function (c) { return '<button type="button" class="du-opt' + (set.color === c[0] ? ' on' : '') + '" data-color="' + c[0] + '" data-say="옷 색 ' + c[1] + '" aria-pressed="' + (set.color === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>' +
        '<h3>날씨</h3><div class="du-opts"><button type="button" class="du-opt" data-act="wxpick" data-say="날씨 바꾸기"><img src="' + V(WXICON[MOCKICON[set.wx]] || WXICON.clear) + '" alt="">날씨 바꾸기</button></div>' +
        '<h3>순서대로 입어요: 입는 방법 보여 주기 <small>「머리를 쏙 → 한쪽 팔 → 다른 쪽 팔」을 한 동작씩</small></h3><div class="du-opts"><button type="button" class="du-opt' + (set.how ? ' on' : '') + '" data-how="1" data-say="보여 줘요" aria-pressed="' + set.how + '">보여 줘요</button><button type="button" class="du-opt' + (!set.how ? ' on' : '') + '" data-how="0" data-say="바로 입어요" aria-pressed="' + !set.how + '">바로 입어요</button></div>' +
        '<h3>「누가 나갈까요?」 단계</h3><div class="du-opts"><button type="button" class="du-opt' + (set.pick ? ' on' : '') + '" data-pick="1" data-say="보여요" aria-pressed="' + set.pick + '">보여요</button><button type="button" class="du-opt' + (!set.pick ? ' on' : '') + '" data-pick="0" data-say="건너뛰어요" aria-pressed="' + !set.pick + '">건너뛰어요</button></div>' +
        '<h3>옷 크게 보여 주기 <small>누르면 먼저 크게 보고 「입혀 줄래요」</small></h3><div class="du-opts"><button type="button" class="du-opt' + (set.card ? ' on' : '') + '" data-card="1" data-say="크게 보여 주기" aria-pressed="' + set.card + '">크게 보여 주기</button><button type="button" class="du-opt' + (!set.card ? ' on' : '') + '" data-card="0" data-say="크게 보여 주기 끄기, 바로 입히기" aria-pressed="' + !set.card + '">끄기(바로 입히기)</button></div>' +
        '<h3>겹친 옷 순서 지키기 <small>안쪽 옷은 바깥 옷을 먼저 벗어야 해요</small></h3><div class="du-opts"><button type="button" class="du-opt' + (set.order ? ' on' : '') + '" data-order="1" data-say="겹친 옷 순서 지키기" aria-pressed="' + set.order + '">지켜요</button><button type="button" class="du-opt' + (!set.order ? ' on' : '') + '" data-order="0" data-say="안쪽 옷도 바로 벗어요" aria-pressed="' + !set.order + '">안쪽 옷도 바로 벗기</button></div>' +
        '<h3>정답 보기 <small>현관에서 필요한 옷에 테두리</small></h3><div class="du-opts"><button type="button" class="du-opt' + (st.showAns ? ' on' : '') + '" data-ans="1" data-say="정답 보기" aria-pressed="' + st.showAns + '">' + (st.showAns ? '정답 숨기기' : '정답 보기') + '</button></div>' +
        '<p class="du-pnote">결과는 저장하지 않아요. 설정만 이 기기에 남아요.</p></div>';
      panel.hidden = false;
      panel.querySelectorAll('[data-lv]').forEach(function (b) { b.addEventListener('click', function () { set.level = b.dataset.lv === 'all' ? 'all' : +b.dataset.lv; saveSet(set); st.choice = null; openPanel(); }); });
      panel.querySelectorAll('[data-color]').forEach(function (b) { b.addEventListener('click', function () { set.color = +b.dataset.color; st.col = {}; saveSet(set); openPanel(); if (st.phase === 'closet' && st.choice) renderCloset(); }); });
      panel.querySelectorAll('[data-how]').forEach(function (b) { b.addEventListener('click', function () { set.how = b.dataset.how === '1'; saveSet(set); openPanel(); }); });
      panel.querySelectorAll('[data-pick]').forEach(function (b) { b.addEventListener('click', function () { set.pick = b.dataset.pick === '1'; saveSet(set); openPanel(); }); });
      panel.querySelectorAll('[data-order]').forEach(function (b) { b.addEventListener('click', function () { set.order = b.dataset.order === '1'; saveSet(set); openPanel(); }); });
      panel.querySelectorAll('[data-card]').forEach(function (b) { b.addEventListener('click', function () { set.card = b.dataset.card === '1'; saveSet(set); openPanel(); }); });
      panel.querySelectorAll('[data-ans]').forEach(function (b) { b.addEventListener('click', function () { st.showAns = !st.showAns; openPanel(); if (st.phase === 'closet') renderCloset(); }); });
      var f = panel.querySelector('.du-opt.on') || panel.querySelector('button'); if (f) f.focus({ preventScroll: true });
    }
    function closePanel() { panel.hidden = true; if (st.phase === 'closet' && st.choice && st.choice.level !== set.level) { /* 수준이 바뀌면 현관을 새로 */ } if (st.phase === 'closet' && !st.choice) startCloset(true); }

    // ── 공통 ──
    function focusFirst(sel) { later(function () { var e = root.querySelector(sel); if (e) try { e.focus({ preventScroll: true }); } catch (x) {} }, 60); }
    function restart() { clearTimers(); closeCard(true); closeAsk(); st.busy = false; st.choice = null; st.order = null; st.worn = []; st.col = {}; st.foot = false; st.ev = null; renderWindow(); }
    function next() { if (set.pick) renderPick(); else startDress(true); }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
      var a = b.dataset.act;
      if (b.dataset.say && a !== 'say' && !b.classList.contains('du-item') && !b.classList.contains('du-pc') && ['next', 'nextorder', 'out', 'retry'].indexOf(a) < 0) speak(b.dataset.say);
      if (a === 'close') close();
      else if (a === 'say') speak(b.dataset.say || st.lastSay);
      else if (a === 'settings') openPanel();
      else if (a === 'pclose') closePanel();
      else if (a === 'next' || a === 'nextorder') { st.mode = a === 'nextorder' ? 'order' : 'free'; if (st.mode === 'order') loadOrder().catch(function () {}); chime(); next(); }
      else if (a === 'swap') renderPick();
      else if (a === 'out') { chime(); renderOutside(); }
      else if (a === 'retry' && st.mode === 'order') { clearTimers(); startOrder(); }
      else if (a === 'retry') { clearTimers(); renderCloset(); speak(nameReul(whoName()) + ' 도와줘요. 다시 입어 봐요. ' + (st.ev && st.ev.off ? '입은 옷을 누르면 벗을 수 있어요.' : st.ev && st.ev.item ? K.ga(R.label(st.ev.item)) + ' 어디 있을까요?' : '')); }   // 「율이를 도와줘요.」
      else if (a === 'again') restart();
      else if (a === 'alloff') allOff();
      else if (a === 'offnow' && st.mode === 'order') { clearTimers(); startOrder(); }
      else if (a === 'offnow') { var ko = st.ev && st.ev.off; clearTimers(); if (ko) st.pendingOff = ko; renderCloset(); }
      else if (a === 'wxpick') openWx();
    });
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); if (st.ask) closeAsk(); else if (st.card) closeCard(); else if (!panel.hidden) closePanel(); else close(); }
      else if (e.key === 'Tab' && st.card) {   // 카드가 열려 있으면 카드 안에서만 움직여요
        var f = Array.prototype.filter.call(st.card.el.querySelectorAll('button:not([disabled])'), function (x) { return x.offsetParent !== null; });
        if (f.length) { var i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
      }
    }
    document.addEventListener('keydown', onKey, true);
    function close() {
      if (st.closed) return; st.closed = true; clearTimers();
      document.removeEventListener('keydown', onKey, true);
      if (ro) ro.disconnect(); else global.removeEventListener('resize', fit);
      try { if (global.speechSynthesis && !options.speak) global.speechSynthesis.cancel(); } catch (e) {}
      if (root.parentNode) root.parentNode.removeChild(root);
      if (global.JMDressUp && global.JMDressUp.current === api) global.JMDressUp.current = null;
      if (options.onClose) try { options.onClose(); } catch (e) {}
    }
    function ownSpeak(text) { try { var sy = global.speechSynthesis; if (!sy) return; sy.cancel(); var u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.9; sy.speak(u); } catch (e) {} }

    usage('open');
    Promise.all([loadManifest(), loadCards()]).then(function () { if (!st.closed) restart(); });
    body.innerHTML = '<p class="du-loading">준비하고 있어요…</p>';
    var api = {
      close: close, state: function () { return { phase: st.phase, worn: st.worn.slice(), plan: st.plan, cplan: st.cplan, sky: st.sky, cat: st.cat, ev: st.ev, set: Object.assign({}, set), choice: st.choice, said: st.said.slice(), placeholder: !!(MAN && MAN.placeholder), card: st.card ? st.card.k : null, busy: !!st.busy }; },
      go: function (ph) { if (ph === 'window') renderWindow(); else if (ph === 'pick') renderPick(); else if (ph === 'closet') startCloset(!st.choice); else if (ph === 'order') { st.mode = 'order'; computePlan(); badge(); startOrder(); } else if (ph === 'outside') renderOutside(); },
      wear: function (k) { wearNow(k); }, openCard: function (k) { openCard(k); }, busy: function () { return !!st.busy; }, card: function () { return st.card ? st.card.k : null; }, ask: function () { return st.ask ? st.ask.k : null; }, hitRect: function (k) { return hitRect(k); }
    };
    global.JMDressUp.current = api;   // 점검용(헤드리스 시험): 지금 열린 활동
    return api;
  }

  global.JMDressUp = { open: open, loadManifest: loadManifest, normManifest: normManifest, CHARS: CHARS, VERB: VERB, VKIND: VKIND, verbOf: verbOf, pastOf: pastOf, askOf: askOf, offBtnOf: offBtnOf, descOf: descOf, PAIRS: PAIRS, COLORS: COLORS, HUE: HUE, PATTERNS: PATTERNS, patternPixels: patternPixels, DYE: DYE, dyePixels: dyePixels, MOTION: MOTION, CLUE: CLUE, iyeyo: iyeyo, nameGa: nameGa, nameNeun: nameNeun, nameReul: nameReul, ALL_CHARS: ALL_CHARS, KIDS_ON: KIDS_ON, availOf: availOf, decoOf: decoOf, BASE_OK: BASE_OK };
})(window);
