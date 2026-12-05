/*
 * dress-up.js — 「오늘 뭐 입을까?」 (서울정문학교 정문학교 상황판 · 전자칠판 1920×1080 무대)
 * ------------------------------------------------------------
 *   ① 창밖 보기   오늘 실제 날씨(상황판이 받은 Open-Meteo 값 → JM_ENV · 미세먼지)를 창문 장면으로 + 학생 4칸 온도계 + 짧은 문장·음성
 *   ② 누가 나갈까요  정이 · 무니 (+ 남학생 율이 · 여학생 별이: config.js dressUp.kids) (선생님 설정에서 이 단계를 건너뛸 수 있어요)
 *   ③ 현관에서 고르기  옷걸이 · 옷 서랍 · 신발장 · 우산꽂이 · 소품 바구니에서 눌러(또는 끌어) 입혀요. 다시 누르면 벗어요.
 *   ④ 밖으로 나가요  벌점·X 없이 장면으로: 추우면 덜덜, 비에 젖으면 물방울, 알맞으면 웃으며 「딱 좋아요!」 + 칭찬 소리
 *   선생님(왼쪽 위 톱니): 한 번에 보일 옷 4개 / 8개 / 전체 · 연습 날씨(비·눈·폭염·한파·미세먼지·천둥번개·안개·황사) · 고르기 단계 · 정답 보기
 * 정답은 늘 마스코트 규칙(JMOutfitKit.plan → JMOutfit.compute, config.js mascotOutfit) — 판단은 js/dress-rules.js.
 * 결과는 저장하지 않아요(개인정보 없음). 설정(수준·연습 날씨·캐릭터)만 이 기기에 저장해요.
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
  var KIDS_ON = Q.get('dresskids') ? Q.get('dresskids') !== '0' : DCFG.kids === true;
  var CHARS = ALL_CHARS.filter(function (c) { return KIDS_ON || c.kind !== 'svg'; });
  var LEVELS = [{ v: 4, t: '4개' }, { v: 8, t: '8개' }, { v: 'all', t: '전체' }];
  var WXICON = {
    clear: 'img/kma/kma_01_clear.png', cloudy: 'img/kma/kma_02_mostly_cloudy.png', overcast: 'img/kma/kma_03_cloudy.png', rain: 'img/kma/kma_04_rain.png', heavy: 'img/kma/kma_08_shower.png',
    snow: 'img/kma/kma_07_snow.png', thunder: 'img/dressup/wx_thunder.svg', fog: 'img/dressup/wx_fog.svg', dust: 'img/dressup/wx_finedust.svg', yellowdust: 'img/dressup/wx_yellowdust.svg',
    heat: 'img/dressup/wx_heatwave.svg', coldwave: 'img/dressup/wx_coldwave.svg'
  };
  var MOCKICON = { clear: 'clear', rain: 'rain', snow: 'snow', heat: 'heat', coldwave: 'coldwave', dust: 'dust', thunder: 'thunder', fog: 'fog', yellowdust: 'yellowdust' };
  // 말: 옷마다 다른 입는 동사(국어 3~4 나 14단원) — 옷은 입어요, 신발·양말·장화·샌들은 신어요, 모자·털모자·우산·마스크·선글라스는 써요,
  //   장갑은 껴요, 목도리·스카프는 둘러요. 벗길 때는 모두 「벗어요」(장갑·모자도), 우산만 「접어요」. 부채·음료수·핫팩은 들어요/내려놓아요.
  var VERB = { wear: ['입어요', '벗어요'], shoe: ['신어요', '벗어요'], hat: ['써요', '벗어요'], umb: ['써요', '접어요'], glove: ['껴요', '벗어요'], wrap: ['둘러요', '벗어요'], put: ['해요', '벗어요'], hold: ['들어요', '내려놓아요'] };
  var VKIND = { boots: 'shoe', winterboots: 'shoe', sandals: 'shoe', socks: 'shoe', gloves: 'glove', sunhat: 'hat', beanie: 'hat', mask: 'hat', sunglasses: 'hat', umbrella: 'umb', scarf: 'wrap', scarf_thin: 'wrap', earmuffs: 'put', fan: 'hold', drink: 'hold', handwarmer: 'hold' };
  // 이름 + 조사: 율이가/율이는/율이를, 별이가/별이는/별이를, 정이가, 무니가 (받침 있는 이름이면 「이」를 붙여 불러요)
  function jong(w) { var c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0; }
  function callName(n) { return jong(n) ? n + '이' : n; }
  function nameGa(n) { return callName(n) + '가'; }
  function nameNeun(n) { return callName(n) + '는'; }
  function nameReul(n) { return callName(n) + '를'; }
  function verbOf(k, on) { return VERB[VKIND[k] || 'wear'][on ? 0 : 1]; }
  // 다 입은 뒤 말: 「패딩을 입었어요!」「장화를 신었어요!」「우산을 접었어요」
  var PAST = { wear: ['입었어요', '벗었어요'], shoe: ['신었어요', '벗었어요'], hat: ['썼어요', '벗었어요'], umb: ['썼어요', '접었어요'], glove: ['꼈어요', '벗었어요'], wrap: ['둘렀어요', '벗었어요'], put: ['했어요', '벗었어요'], hold: ['들었어요', '내려놓았어요'] };
  function pastOf(k, on) { return PAST[VKIND[k] || 'wear'][on ? 0 : 1]; }
  // 옷 크게 보기 카드: 한 줄 설명(날씨 단서 + 입는 동사). 「패딩이에요. 아주 추운 날 입어요.」
  var CLUE = { tshirt: '더운 날', longsleeve: '선선한 날', pants: '쌀쌀하거나 추운 날', shorts: '더운 날', skirt: '따뜻한 날', knit: '추운 날',
    jacket: '조금 쌀쌀한 날', cardigan: '조금 쌀쌀한 날 가볍게', windbreaker: '바람이 부는 쌀쌀한 날', jumper: '쌀쌀한 날', trench: '쌀쌀한 봄과 가을에', coat: '추운 날', padding: '아주 추운 날',
    raincoat: '비가 많이 오는 날', vest: '안개 낀 날 눈에 잘 띄게', boots: '비가 많이 오는 날', winterboots: '눈 오는 추운 날', sandals: '아주 더운 날',
    umbrella: '비나 눈이 오는 날', mask: '미세먼지가 나쁜 날', scarf: '추운 날 목에', scarf_thin: '조금 쌀쌀한 날 목에', gloves: '추운 날 손에', earmuffs: '추운 날 귀에',
    beanie: '추운 날 머리에', sunhat: '햇빛이 강한 날', sunglasses: '햇빛이 눈부신 날', fan: '더운 날 손에', drink: '더운 날 손에', handwarmer: '추운 날 손에' };
  function descOf(k) { return (CLUE[k] ? CLUE[k] + ' ' : '') + verbOf(k, true) + '.'; }
  // 비슷해서 헷갈리는 옷: 「다른 점」 한 줄 + 나란히 보기(그 캐릭터가 입을 수 있는 짝만)
  var PAIRS = [
    ['longsleeve', 'knit', '니트는 털실로 짜서 긴팔보다 더 따뜻해요.'],
    ['longsleeve', 'tshirt', '긴팔은 팔이 길어서 덜 추워요. 반팔은 팔이 짧아서 시원해요.'],
    ['pants', 'shorts', '긴바지는 다리를 다 덮어 줘요. 반바지는 무릎이 보여서 시원해요.'],
    ['jacket', 'padding', '패딩은 솜이 빵빵하게 들어 있어 얇은 겉옷보다 훨씬 따뜻해요.'],
    ['cardigan', 'padding', '패딩은 솜이 빵빵하게 들어 있어 가디건보다 훨씬 따뜻해요.'],
    ['jumper', 'padding', '패딩은 솜이 빵빵하게 들어 있어 잠바보다 훨씬 따뜻해요.'],
    ['coat', 'padding', '패딩은 솜이 들어 있어 코트보다 더 따뜻해요.'],
    ['trench', 'coat', '코트는 두꺼워서 추운 날, 트렌치코트는 얇아서 쌀쌀한 날 입어요.'],
    ['windbreaker', 'raincoat', '바람막이는 바람을 막고, 우비는 비를 막아 줘요.'],
    ['boots', 'winterboots', '털장화는 안에 털이 있어 따뜻해요. 장화는 비를 막아 줘요.'],
    ['sandals', 'boots', '샌들은 발가락이 보여서 시원해요. 장화는 발을 다 덮어 비를 막아요.'],
    ['sunhat', 'beanie', '햇빛 모자는 챙이 넓어 햇빛을 가려요. 털모자는 털실로 짜서 따뜻해요.'],
    ['sunhat', 'earmuffs', '햇빛 모자는 햇빛을 가리고, 귀마개는 추운 날 귀를 따뜻하게 해요.'],
    ['scarf', 'scarf_thin', '목도리는 두꺼워서 따뜻해요. 스카프는 얇고 가벼워요.'],
    ['umbrella', 'raincoat', '우산은 손에 들고 쓰고, 우비는 몸에 입어요.'],
    ['gloves', 'handwarmer', '장갑은 손에 끼고, 핫팩은 손에 쥐어요.']
  ];
  // 입히는 동작: 윗옷·겉옷은 위에서 아래로, 바지는 아래에서 위로, 신발은 발밑에서, 모자는 위에서, 장갑은 손에, 목도리는 감기고, 우산은 손에 쥐어요
  var MOTION = { tshirt: 'top', longsleeve: 'top', knit: 'top', jacket: 'top', cardigan: 'top', windbreaker: 'top', jumper: 'top', trench: 'top', coat: 'top', padding: 'top', raincoat: 'top', vest: 'top',
    pants: 'bottom', shorts: 'bottom', skirt: 'bottom', boots: 'feet', winterboots: 'feet', sandals: 'feet', socks: 'feet',
    sunhat: 'hat', beanie: 'hat', earmuffs: 'hat', mask: 'face', sunglasses: 'face', gloves: 'hand', fan: 'hand', drink: 'hand', handwarmer: 'hand', scarf: 'wrap', scarf_thin: 'wrap', umbrella: 'umb' };
  var SMALL_ICON = ['gloves', 'sunglasses', 'fan', 'drink', 'handwarmer', 'earmuffs', 'sunhat'];   // 손에 드는 것·작은 소품은 그림 아이콘이 더 잘 보여요
  function iyeyo(w) { return w + (jong(w) ? '이에요' : '예요'); }
  // 정이·무니 크게 보기 그림(img/dressup/cards/{옷}_{j|m}.webp — 원본 해상도 옷 층 + 원본 정이·무니, 옷 둘레 밖은 흐리게)
  var CARD_DIR = 'img/dressup/cards/', CARDS = null, CARDS_P = null;
  function loadCards() {
    if (CARDS_P) return CARDS_P;
    if (!global.fetch) return (CARDS_P = Promise.resolve((CARDS = {})));
    CARDS_P = fetch(V(CARD_DIR + 'cards.json')).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { CARDS = (j && j.items) || {}; return CARDS; }).catch(function () { CARDS = {}; return CARDS; });
    return CARDS_P;
  }
  var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var SAY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  var GEAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function loadSet() {
    var d = { level: 8, wx: 'real', who: CHARS[0].id, pick: true, card: true };
    try { var o = JSON.parse(localStorage.getItem(LSK) || '{}'); if ([4, 8, 'all'].indexOf(o.level) >= 0) d.level = o.level; if (o.wx === 'real' || R.mockOf(o.wx)) d.wx = o.wx; if (CHARS.some(function (c) { return c.id === o.who; })) d.who = o.who; if (o.pick === false) d.pick = false; if (o.card === false) d.card = false; } catch (e) {}
    var mw = Q.get('mockweather'); if (mw && R.mockOf(mw)) { d.wx = mw; d.mockQ = true; }
    var dc = Q.get('dresschar'); if (dc && CHARS.some(function (c) { return c.id === dc; })) d.who = dc;
    var dl = Q.get('dresslevel'); if (dl) d.level = dl === 'all' ? 'all' : +dl === 4 ? 4 : 8;
    return d;
  }
  function saveSet(s) { try { localStorage.setItem(LSK, JSON.stringify({ level: s.level, wx: s.mockQ ? 'real' : s.wx, who: s.who, pick: s.pick, card: s.card })); } catch (e) {} }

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
      res[id] = o;
    });
    return res;
  }
  function loadManifest() {
    if (MAN_P) return MAN_P;
    if (!KIDS_ON) return (MAN_P = Promise.resolve(null));   // 율이·별이를 꺼 두면 그림을 안 불러요
    var ph = function () { MAN = normManifest(ART.PLACEHOLDER, ''); MAN.placeholder = true; return MAN; };
    if (!global.fetch) return (MAN_P = Promise.resolve(ph()));
    MAN_P = fetch(V(CHAR_DIR + 'manifest.json'), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (m) { var n = normManifest(m, CHAR_DIR); if (!n.boy || !n.girl || !n.boy.base) throw new Error('empty'); MAN = n; return n; })
      .catch(function () { return ph(); });
    return MAN_P;
  }

  var LAYER_OF = { boots: 'rainboots', winterboots: 'furboots' };   // 옷 이름 → 율이·별이 그림 층 이름
  var HATS = ['beanie', 'sunhat'];   // 우비 후드는 모자 위에 그려요(모자를 쓴 채 우비를 입으면 우비 층을 모자 바로 위로)
  // 그리는 순서(마스코트 옷 층 순서와 같아요)
  function orderIdx(k) { var o = K.FRONT; var map = { umbrella: 'umbrella_front', scarf: 'scarf' }; var i = o.indexOf(map[k] || k); return i < 0 ? 900 : i; }
  // 정이(왼쪽)·무니(오른쪽) 한 장(472×448)에서 한 명만: 보이는 범위 · 소품 기준점
  var MCROP = { j: [30, 30, 216, 418], m: [226, 30, 216, 418] };
  var MANCH = {
    j: { head: [156, 252], top: [156, 196], eyes: [160, 274], mouth: [166, 300], neck: [162, 334], handL: [104, 372], handR: [222, 322], feet: 440, chest: [160, 380], umb: [150, 120, 108] },
    m: { head: [316, 252], top: [316, 196], eyes: [312, 274], mouth: [306, 300], neck: [310, 334], handL: [250, 322], handR: [368, 372], feet: 440, chest: [312, 380], umb: [322, 120, 108] }
  };

  function whoName(who) { var c = CHARS.filter(function (x) { return x.id === (who || (CUR && CUR.who)); })[0]; return c ? c.name : ''; }
  var CUR = null;
  function kindOf(who) { var c = CHARS.filter(function (x) { return x.id === who; })[0]; return c ? c.kind : 'svg'; }
  function open(container, options) {
    options = options || {};
    var set = loadSet(); CUR = set;
    var st = { phase: 'window', plan: null, sky: null, worn: [], choice: null, timers: [], said: [], closed: false, showAns: false, drag: null, scale: 1, ev: null };
    var root = document.createElement('div');
    root.className = 'jmdu'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '오늘 뭐 입을까?');
    var still = (global.Scene && global.Scene.motion === 'off') || (global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (still) root.classList.add('still');
    root.innerHTML = '<div class="du-stage">' +
      '<header class="du-head">' +
      '<button type="button" class="du-round du-gear" data-act="settings" data-say="선생님 설정" aria-label="선생님 설정">' + GEAR_SVG + '</button>' +
      '<div class="du-title"><b class="du-ttl" aria-live="polite"></b><span class="du-steps" aria-hidden="true"></span></div>' +
      '<span class="du-badge" role="status"></span>' +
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
      var p = set.wx === 'real' ? K.plan(global.JM_ENV, null, true) : R.mockPlan(set.wx);
      if (set.wx === 'real') p.env = global.JM_ENV || p.env || {};
      st.plan = p; st.sky = R.sky(p); st.cat = R.cat4(p);
      st.season = (p.info && p.info.season) || 'winter';
      return p;
    }
    function badge() {
      var b = $('.du-badge'), M = R.mockOf(set.wx);
      b.className = 'du-badge ' + (M ? 'practice' : 'today');
      b.innerHTML = M ? '<img src="' + V(WXICON[MOCKICON[M.id]]) + '" alt="">연습 날씨 · ' + esc(M.label) : '<img src="' + V(WXICON[st.sky.kind] || WXICON.clear) + '" alt="">오늘 날씨';
    }
    function title(t, n) {
      $('.du-ttl').textContent = t;
      $('.du-steps').innerHTML = [1, 2, 3, 4].filter(function (i) { return set.pick || i !== 2; }).map(function (i) { return '<i class="' + (i < n ? 'done' : i === n ? 'on' : '') + '"></i>'; }).join('');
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
      if (shoes) ['socks', 'sneakers'].forEach(function (l) { if (M.layer[l]) list.push({ z: M.layer[l].z, s: M.layer[l].src, k: l }); });   // 기본: 양말 + 운동화
      var hatZ = -1; items.forEach(function (k) { if (HATS.indexOf(k) >= 0 && M.layer[k]) hatZ = Math.max(hatZ, M.layer[k].z); });
      items.forEach(function (k) {
        var L = M.layer[LAYER_OF[k] || k];
        if (L) list.push({ z: k === 'raincoat' && hatZ >= L.z ? hatZ + 0.5 : L.z, s: L.src, k: k });
        else if (k !== R.BASE.top && k !== R.BASE.bottom) props.push(k);
      });
      list.sort(function (a, b) { return a.z - b.z; });
      var keepA = Object.assign({}, ART.anchors); if (M.anchors) ART.setAnchors(M.anchors);
      var html = '<div class="du-char ' + (cls || '') + '" data-who="' + who + '" data-mood="' + (mood || '') + '" style="aspect-ratio:' + vb[2] + '/' + vb[3] + '"><div class="du-ci">' +
        list.map(function (f) { return '<img' + (f.cls ? ' class="' + f.cls + '"' : '') + (f.k ? ' data-k="' + f.k + '"' : '') + ' src="' + f.s + '" alt="">'; }).join('') +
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
        '<button type="button" class="du-big du-go" data-act="next" data-say="옷 입으러 가요">옷 입으러 가요 ' + ARROW + '</button>' +
        '</aside></section>';
      var line = S.sentence + '. 오늘은 ' + c4.say + '.';
      $('[data-act="say"]').dataset.say = line;
      later(function () { speak('창밖을 봐요. ' + line); }, 400);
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
        b.addEventListener('click', function () { set.who = b.dataset.who; saveSet(set); chime(); speak(nameGa(b.dataset.say) + ' 나가요. 현관으로 가요.'); later(function () { startCloset(true); }, 700); });
      });
      focusFirst('.du-pc.sel');
    }

    // ── ③ 현관에서 고르기 ──
    function icon(k) {
      var whoIc = set.who === 'm' || set.who === 'boy' ? 'm' : 'j', M = kindOf(set.who) === 'svg' && MAN && !MAN.placeholder && MAN[set.who];
      var L = M && M.layer[LAYER_OF[k] || k];
      if (L && L.bbox) { var b = L.bbox, pad = 12, vb = M.vb.split(/[\s,]+/).map(Number), side = Math.max(b[2], b[3]) + pad * 2, x = b[0] + b[2] / 2 - side / 2, y = b[1] + b[3] / 2 - side / 2;
        return '<svg class="du-ic" viewBox="' + x.toFixed(0) + ' ' + y.toFixed(0) + ' ' + side.toFixed(0) + ' ' + side.toFixed(0) + '" aria-hidden="true"><image href="' + L.src + '" x="0" y="0" width="' + vb[2] + '" height="' + vb[3] + '"/></svg>'; }
      // 정이·무니: 옷 칸 그림도 그 친구가 실제로 입는 옷(크게 보기 그림)으로 — 색·모양이 입혔을 때와 같아요(장갑처럼 작은 것은 그림 아이콘)
      if (kindOf(set.who) === 'mascot' && k === 'umbrella') return artOf('umbrella').html.replace('class="du-art-svg"', 'class="du-ic"');   // 정이·무니가 쓰는 우산과 같은 색
      if (kindOf(set.who) === 'mascot' && CARDS && CARDS[k] && CARDS[k][set.who] && SMALL_ICON.indexOf(k) < 0) return '<img class="du-ic du-ic-card" src="' + V(CARD_DIR + k + '_' + set.who + '.webp') + '" alt="" draggable="false">';
      var E = R.EXTRA[k]; return '<img class="du-ic" src="' + (E ? V(E.icon.replace('{w}', whoIc)) : K.iconUrl(k, whoIc)) + '" alt="" draggable="false">';
    }
    function startCloset(fresh) {
      st.cplan = R.forChar(st.plan, kindOf(set.who));
      if (fresh || !st.choice) { st.choice = R.choices(st.cplan, set.level, (Date.now() / 86400000) | 0, R.availFor(kindOf(set.who))); st.worn = st.choice.start.slice(); }
      renderCloset();
    }
    function renderCloset() {
      st.phase = 'closet'; title('현관에서 옷을 골라요', 3);
      var p = st.cplan || st.plan, ch = st.choice, cls = R.classify(p);
      var zones = R.ZONES.map(function (z) {
        var its = z.items.filter(function (k) { return ch.items.indexOf(k) >= 0; });
        return '<div class="du-zone z-' + z.id + (its.length ? '' : ' empty') + '" data-zone="' + z.id + '"><span class="du-furn">' + ART.FURN[z.id] + '</span><span class="du-zname">' + z.name + '</span><div class="du-its">' +
          its.map(function (k) {
            var on = st.worn.indexOf(k) >= 0, ans = st.showAns && cls[k] !== 'none';
            return '<button type="button" class="du-item' + (on ? ' on' : '') + (ans ? ' ans ' + cls[k] : '') + '" data-k="' + k + '" aria-pressed="' + on + '" aria-label="' + esc(R.label(k)) + (on ? ' (입었어요)' : '') + '">' +
              (z.id === 'rack' ? ART.HANGER : '') + icon(k) + '<b>' + esc(R.label(k)) + '</b><i class="du-chk" aria-hidden="true">✓</i></button>';
          }).join('') + '</div></div>';
      }).join('');
      body.innerHTML = '<section class="du-closet">' + ART.entrance(st.sky) +
        '<div class="du-door-sky">' + ART.fx(st.sky.kind, { seed: 9, frost: st.sky.kind === 'coldwave' }) + '</div>' +
        '<div class="du-stand-wrap"><div class="du-char-slot" aria-live="polite">' + charHtml(set.who, st.worn, '', 'big') + '</div></div>' +
        '<div class="du-zones' + (ch.items.length > 12 ? ' many' : '') + '">' + zones + '</div>' +
        '<div class="du-foot"><button type="button" class="du-mid" data-act="swap" data-say="캐릭터 바꾸기">캐릭터 바꾸기</button>' +
        '<button type="button" class="du-big du-out" data-act="out" data-say="밖으로 나가요">밖으로 나가요 ' + ARROW + '</button></div>' +
        '</section>';
      $('[data-act="say"]').dataset.say = '오늘은 ' + st.cat.say + '. ' + (st.sky.kind !== 'clear' && st.sky.kind !== 'cloudy' && st.sky.kind !== 'overcast' ? st.sky.sentence + '. ' : '') + '무엇을 입을까요? 옷을 눌러서 입혀요.';
      st.promptT = later(function () { speak(nameNeun(whoName()) + ' 무엇을 입을까요? 옷을 눌러서 입혀요.'); }, 300);
      body.querySelectorAll('.du-item').forEach(bindItem);
      focusFirst('.du-item');
    }
    function updateChar(mood) {
      var slot = body.querySelector('.du-char-slot'); if (slot) slot.innerHTML = charHtml(set.who, st.worn, mood || '', 'big');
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
        var M = MAN && MAN[who], L = M && M.layer[LAYER_OF[k] || k];
        if (L && L.bbox) { var b = L.bbox, vb = M.vb.split(/[\s,]+/).map(Number), side = Math.max(b[2], b[3]) * 1.15 + 24, x = b[0] + b[2] / 2 - side / 2, y = b[1] + b[3] / 2 - side / 2, crop = [x, y, side, side];
          return { html: '<svg class="du-art-svg" viewBox="' + crop.map(function (n) { return n.toFixed(0); }).join(' ') + '" aria-hidden="true"><image href="' + L.src + '" x="0" y="0" width="' + vb[2] + '" height="' + vb[3] + '"/></svg>', crop: crop, box: b, sheet: [vb[2], vb[3]] }; }
      }
      return { html: icon(k).replace('class="du-ic"', 'class="du-art-img"'), crop: null, sheet: null };
    }
    function pairOf(k) {
      var av = R.availFor(kindOf(set.who));
      for (var i = 0; i < PAIRS.length; i++) { var P = PAIRS[i], o = P[0] === k ? P[1] : P[1] === k ? P[0] : null; if (o && av.indexOf(o) >= 0) return { other: o, diff: P[2], order: P[0] === k ? [k, o] : [o, k] }; }
      return null;
    }
    function openCard(k) {
      closeCard(true);
      var A = artOf(k), name = R.label(k), pr = pairOf(k), rack = R.ZONES[0].items.indexOf(k) >= 0, shown = st.choice ? st.choice.items.concat(st.choice.start) : [];
      var wrap = document.createElement('div'); wrap.className = 'du-cardwrap';
      wrap.innerHTML = '<div class="du-card" role="dialog" aria-modal="true" aria-label="' + esc(name) + ' 크게 보기" data-k="' + k + '">' +
        '<div class="du-card-art' + (rack ? ' rack' : ' floor') + '">' + (rack ? ART.HANGER.replace('du-hanger', 'du-card-hanger') : '') + '<div class="du-art">' + A.html + '</div></div>' +
        '<div class="du-card-txt"><h2 class="du-card-name">' + esc(name) + '</h2><p class="du-card-desc">' + esc(descOf(k)) + '</p>' +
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
          var t = K.eul(R.label(k)) + ' ' + pastOf(k, true) + '!';   // 「패딩을 입었어요!」
          doneNote(t); speak(t); sparkle(to); chime();
        }, still ? 220 : 560);
      });
    }
    function offAnim(k) {
      if (st.busy) return;
      var r0 = R.toggle(st.worn, k);
      if (r0.action === 'keep') { speak(K.eul(R.label(k)) + ' 입고 있어요'); return; }
      st.busy = true;
      var A = artOf(k), from = targetOf(k, A), btn = body.querySelector('.du-item[data-k="' + k + '"]'), to = btn ? rectOf(btn.querySelector('.du-ic') || btn) : null;
      st.worn = r0.worn; updateChar();
      fly(A.html, from, to, true).then(function () {
        if (st.closed) return; st.busy = false;
        var t = K.eul(R.label(k)) + ' ' + pastOf(k, false);   // 「패딩을 벗었어요」「우산을 접었어요」
        doneNote(t); speak(t);
        if (btn && btn.animate && !still) btn.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 260 });
      });
    }

    // ── ④ 밖으로 나가요 ──
    function renderOutside() {
      closeCard(true); st.busy = false;
      st.phase = 'outside'; title('밖으로 나왔어요', 4);
      var scope = set.level === 'all' ? null : st.choice.items.concat(st.choice.start);
      var ev = R.evaluate(st.cplan || st.plan, st.worn, scope); st.ev = ev;
      usage(ev.ok ? 'good' : 'issue-' + ev.kind);
      body.innerHTML = '<section class="du-out" data-sky="' + st.sky.kind + '" data-result="' + (ev.ok ? 'good' : ev.kind) + '">' + ART.outside(st.sky, st.season) +
        '<div class="du-fx">' + ART.fx(st.sky.kind, { seed: 3, flurry: false }) + '</div>' +
        '<div class="du-walker">' + charHtml(set.who, st.worn, '', 'out') + '</div>' +
        '<div class="du-bubble" hidden><p class="du-say"></p>' + (!ev.ok && ev.item ? '<span class="du-need">' + icon(ev.item) + '<b>' + esc(R.label(ev.item)) + '</b></span>' : '') +
        (ev.ok && ev.tip ? '<span class="du-tip">' + icon(ev.tip.item) + esc(ev.tip.say) + '</span>' : '') + '</div>' +
        '<div class="du-foot out">' +
        (ev.ok ? '<button type="button" class="du-mid" data-act="again" data-say="처음부터 다시 해요">처음부터</button><button type="button" class="du-mid" data-act="wxpick" data-say="다른 날씨로 해 봐요">다른 날씨로 해 봐요</button>' :
          '<button type="button" class="du-big du-retry" data-act="retry" data-say="다시 입어 볼래요">다시 입어 볼래요</button><button type="button" class="du-mid" data-act="again" data-say="처음부터 다시 해요">처음부터</button>') +
        '</div></section>';
      $('[data-act="say"]').dataset.say = ev.ok ? ev.say + (ev.tip ? ' ' + ev.tip.say + '.' : '') : ev.say;
      var w = body.querySelector('.du-walker');
      speak(nameGa(whoName()) + ' 밖으로 나가요.');
      later(function () {
        w.classList.add('arrived');
        var c = w.querySelector('.du-char'); if (c) c.outerHTML = charHtml(set.who, st.worn, ev.mood, 'out');
        var bb = body.querySelector('.du-bubble'); bb.hidden = false; bb.querySelector('.du-say').textContent = ev.ok ? ev.say : ev.say + '.';
        if (ev.ok) { chime(); confetti(); }
        speak(ev.ok ? ev.say + ' ' + nameGa(whoName()) + ' 날씨에 맞게 입었어요.' + (ev.tip ? ' ' + ev.tip.say + '.' : '') : ev.say + '.');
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
    function openPanel(focusWx) {
      var lv = LEVELS.map(function (l) { return '<button type="button" class="du-opt' + (set.level === l.v ? ' on' : '') + '" data-lv="' + l.v + '" data-say="옷 ' + l.t + '" aria-pressed="' + (set.level === l.v) + '">' + l.t + '</button>'; }).join('');
      var wx = '<button type="button" class="du-opt wx' + (set.wx === 'real' ? ' on' : '') + '" data-wx="real" data-say="오늘 날씨" aria-pressed="' + (set.wx === 'real') + '"><img src="' + V(WXICON.clear) + '" alt="">오늘 날씨</button>' +
        R.MOCK.map(function (M) { return '<button type="button" class="du-opt wx' + (set.wx === M.id ? ' on' : '') + '" data-wx="' + M.id + '" data-say="' + M.label + '" aria-pressed="' + (set.wx === M.id) + '"><img src="' + V(WXICON[MOCKICON[M.id]]) + '" alt="">' + M.label + '</button>'; }).join('');
      panel.innerHTML = '<div class="du-pbox" role="dialog" aria-label="선생님 설정"><div class="du-ph"><b>선생님 설정</b><button type="button" class="du-round" data-act="pclose" data-say="설정 닫기" aria-label="설정 닫기">' + X_SVG + '</button></div>' +
        '<h3>한 번에 보일 옷</h3><div class="du-opts">' + lv + '</div>' +
        '<h3>날씨 <small>연습 날씨는 「연습」 표시가 붙어요</small></h3><div class="du-opts wxs">' + wx + '</div>' +
        '<h3>「누가 나갈까요?」 단계</h3><div class="du-opts"><button type="button" class="du-opt' + (set.pick ? ' on' : '') + '" data-pick="1" data-say="보여요" aria-pressed="' + set.pick + '">보여요</button><button type="button" class="du-opt' + (!set.pick ? ' on' : '') + '" data-pick="0" data-say="건너뛰어요" aria-pressed="' + !set.pick + '">건너뛰어요</button></div>' +
        '<h3>옷 크게 보여 주기 <small>누르면 먼저 크게 보고 「입혀 줄래요」</small></h3><div class="du-opts"><button type="button" class="du-opt' + (set.card ? ' on' : '') + '" data-card="1" data-say="크게 보여 주기" aria-pressed="' + set.card + '">크게 보여 주기</button><button type="button" class="du-opt' + (!set.card ? ' on' : '') + '" data-card="0" data-say="크게 보여 주기 끄기, 바로 입히기" aria-pressed="' + !set.card + '">끄기(바로 입히기)</button></div>' +
        '<h3>정답 보기 <small>현관에서 필요한 옷에 테두리</small></h3><div class="du-opts"><button type="button" class="du-opt' + (st.showAns ? ' on' : '') + '" data-ans="1" data-say="정답 보기" aria-pressed="' + st.showAns + '">' + (st.showAns ? '정답 숨기기' : '정답 보기') + '</button></div>' +
        '<p class="du-pnote">결과는 저장하지 않아요. 설정만 이 기기에 남아요.</p></div>';
      panel.hidden = false;
      panel.querySelectorAll('[data-lv]').forEach(function (b) { b.addEventListener('click', function () { set.level = b.dataset.lv === 'all' ? 'all' : +b.dataset.lv; saveSet(set); st.choice = null; openPanel(); }); });
      panel.querySelectorAll('[data-wx]').forEach(function (b) { b.addEventListener('click', function () { set.wx = b.dataset.wx; set.mockQ = false; saveSet(set); st.choice = null; panel.hidden = true; usage('wx-' + set.wx); restart(); }); });
      panel.querySelectorAll('[data-pick]').forEach(function (b) { b.addEventListener('click', function () { set.pick = b.dataset.pick === '1'; saveSet(set); openPanel(); }); });
      panel.querySelectorAll('[data-card]').forEach(function (b) { b.addEventListener('click', function () { set.card = b.dataset.card === '1'; saveSet(set); openPanel(); }); });
      panel.querySelectorAll('[data-ans]').forEach(function (b) { b.addEventListener('click', function () { st.showAns = !st.showAns; openPanel(); if (st.phase === 'closet') renderCloset(); }); });
      var f = panel.querySelector(focusWx ? '.du-opt.wx.on' : '.du-opt.on') || panel.querySelector('button'); if (f) f.focus({ preventScroll: true });
    }
    function closePanel() { panel.hidden = true; if (st.phase === 'closet' && st.choice && st.choice.level !== set.level) { /* 수준이 바뀌면 현관을 새로 */ } if (st.phase === 'closet' && !st.choice) startCloset(true); }

    // ── 공통 ──
    function focusFirst(sel) { later(function () { var e = root.querySelector(sel); if (e) try { e.focus({ preventScroll: true }); } catch (x) {} }, 60); }
    function restart() { clearTimers(); closeCard(true); st.busy = false; st.choice = null; st.worn = []; st.ev = null; renderWindow(); }
    function next() { if (set.pick) renderPick(); else startCloset(true); }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
      var a = b.dataset.act;
      if (b.dataset.say && a !== 'say' && !b.classList.contains('du-item') && !b.classList.contains('du-pc') && ['next', 'out', 'retry'].indexOf(a) < 0) speak(b.dataset.say);
      if (a === 'close') close();
      else if (a === 'say') speak(b.dataset.say || st.lastSay);
      else if (a === 'settings') openPanel();
      else if (a === 'pclose') closePanel();
      else if (a === 'next') { chime(); next(); }
      else if (a === 'swap') renderPick();
      else if (a === 'out') { chime(); renderOutside(); }
      else if (a === 'retry') { clearTimers(); renderCloset(); speak('다시 입어 봐요. ' + (st.ev && st.ev.item ? K.ga(R.label(st.ev.item)) + ' 어디 있을까요?' : '')); }
      else if (a === 'again') restart();
      else if (a === 'wxpick') openPanel(true);
    });
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); if (st.card) closeCard(); else if (!panel.hidden) closePanel(); else close(); }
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
      go: function (ph) { if (ph === 'window') renderWindow(); else if (ph === 'pick') renderPick(); else if (ph === 'closet') startCloset(!st.choice); else if (ph === 'outside') renderOutside(); },
      wear: function (k) { wearNow(k); }, openCard: function (k) { openCard(k); }, busy: function () { return !!st.busy; }, card: function () { return st.card ? st.card.k : null; }
    };
    global.JMDressUp.current = api;   // 점검용(헤드리스 시험): 지금 열린 활동
    return api;
  }

  global.JMDressUp = { open: open, loadManifest: loadManifest, normManifest: normManifest, CHARS: CHARS, VERB: VERB, VKIND: VKIND, verbOf: verbOf, pastOf: pastOf, descOf: descOf, PAIRS: PAIRS, MOTION: MOTION, CLUE: CLUE, iyeyo: iyeyo, nameGa: nameGa, nameNeun: nameNeun, nameReul: nameReul, ALL_CHARS: ALL_CHARS, KIDS_ON: KIDS_ON };
})(window);
