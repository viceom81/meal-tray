/*
 * dress-up.js — 「오늘 뭐 입을까?」 (서울정문학교 정문학교 상황판 · 전자칠판 1920×1080 무대)
 * ------------------------------------------------------------
 *   ① 창밖 보기   오늘 실제 날씨(상황판이 받은 Open-Meteo 값 → JM_ENV · 미세먼지)를 창문 장면으로 + 학생 4칸 온도계 + 짧은 문장·음성
 *   ② 누가 나갈까요  남학생 · 여학생 · 정이 · 무니 (선생님 설정에서 이 단계를 건너뛸 수 있어요)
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
  var CHARS = [
    { id: 'boy', name: '남학생', kind: 'svg' }, { id: 'girl', name: '여학생', kind: 'svg' },
    { id: 'j', name: '정이', kind: 'mascot' }, { id: 'm', name: '무니', kind: 'mascot' }
  ];
  var LEVELS = [{ v: 4, t: '4개' }, { v: 8, t: '8개' }, { v: 'all', t: '전체' }];
  var WXICON = {
    clear: 'img/kma/kma_01_clear.png', cloudy: 'img/kma/kma_02_mostly_cloudy.png', overcast: 'img/kma/kma_03_cloudy.png', rain: 'img/kma/kma_04_rain.png', heavy: 'img/kma/kma_08_shower.png',
    snow: 'img/kma/kma_07_snow.png', thunder: 'img/dressup/wx_thunder.svg', fog: 'img/dressup/wx_fog.svg', dust: 'img/dressup/wx_finedust.svg', yellowdust: 'img/dressup/wx_yellowdust.svg',
    heat: 'img/dressup/wx_heatwave.svg', coldwave: 'img/dressup/wx_coldwave.svg'
  };
  var MOCKICON = { clear: 'clear', rain: 'rain', snow: 'snow', heat: 'heat', coldwave: 'coldwave', dust: 'dust', thunder: 'thunder', fog: 'fog', yellowdust: 'yellowdust' };
  // 말: 입어요/벗어요 묶음
  var VERB = { wear: ['입었어요', '벗었어요'], shoe: ['신었어요', '벗었어요'], glove: ['꼈어요', '뺐어요'], hat: ['썼어요', '벗었어요'], put: ['했어요', '풀었어요'], hold: ['들었어요', '내려놓았어요'] };
  var VKIND = { boots: 'shoe', winterboots: 'shoe', gloves: 'glove', sunhat: 'hat', mask: 'hat', sunglasses: 'hat', scarf: 'put', earmuffs: 'put', fan: 'hold', drink: 'hold', handwarmer: 'hold', umbrella: 'hold' };
  var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var SAY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  var GEAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function loadSet() {
    var d = { level: 8, wx: 'real', who: 'boy', pick: true };
    try { var o = JSON.parse(localStorage.getItem(LSK) || '{}'); if ([4, 8, 'all'].indexOf(o.level) >= 0) d.level = o.level; if (o.wx === 'real' || R.mockOf(o.wx)) d.wx = o.wx; if (CHARS.some(function (c) { return c.id === o.who; })) d.who = o.who; if (o.pick === false) d.pick = false; } catch (e) {}
    var mw = Q.get('mockweather'); if (mw && R.mockOf(mw)) { d.wx = mw; d.mockQ = true; }
    var dc = Q.get('dresschar'); if (dc && CHARS.some(function (c) { return c.id === dc; })) d.who = dc;
    var dl = Q.get('dresslevel'); if (dl) d.level = dl === 'all' ? 'all' : +dl === 4 ? 4 : 8;
    return d;
  }
  function saveSet(s) { try { localStorage.setItem(LSK, JSON.stringify({ level: s.level, wx: s.mockQ ? 'real' : s.wx, who: s.who, pick: s.pick })); } catch (e) {} }

  // ── 캐릭터 그림(manifest) ──
  //   img/dressup/chars/manifest.json (남학생·여학생 레이어 SVG). 못 읽으면 임시 실루엣(ART.PLACEHOLDER).
  var CHAR_DIR = 'img/dressup/chars/';
  var MAN = null, MAN_P = null;
  var ALIAS = { long_sleeve: 'longsleeve', longsleeves: 'longsleeve', long: 'longsleeve', tee: 'tshirt', t_shirt: 'tshirt', short_sleeve: 'tshirt', shortsleeve: 'tshirt', trousers: 'pants', long_pants: 'pants',
    short_pants: 'shorts', rainboots: 'boots', rain_boots: 'boots', winter_boots: 'winterboots', snowboots: 'winterboots', snow_boots: 'winterboots', hat: 'sunhat', sun_hat: 'sunhat', cap: 'sunhat',
    padded: 'padding', puffer: 'padding', parka: 'padding', rain_coat: 'raincoat', wind_breaker: 'windbreaker', jacket: 'jumper', muffler: 'scarf', mittens: 'gloves', glove: 'gloves',
    ear_muffs: 'earmuffs', dust_mask: 'mask', safety_vest: 'vest', hand_warmer: 'handwarmer', hotpack: 'handwarmer', water: 'drink', bottle: 'drink', glasses: 'sunglasses' };
  function itemKey(n) { n = String(n || '').toLowerCase().replace(/[-\s]/g, '_').replace(/\.svg$/, ''); n = n.replace(/^(boy|girl|m|f)_/, ''); return ALIAS[n] || n; }
  function srcOf(v, base) {
    if (!v) return null; if (typeof v === 'object') v = v.src || v.file || v.path || v.href || v.url;
    if (!v) return null; if (/^(data:|https?:|\/)/.test(v)) return v; return V(base + v);
  }
  function normChar(c, base, vb) {
    var out = { name: c.name || c.label || '', vb: c.viewBox || vb || '0 0 580 920', base: [], back: {}, front: {}, moods: {}, z: {}, anchors: c.anchors || null };
    var b = c.base || c.body || c.bases; (Array.isArray(b) ? b : [b]).forEach(function (x) { var s = srcOf(x, base); if (s) out.base.push(s); });
    var L = c.layers || c.items || c.clothes || {};
    var list = Array.isArray(L) ? L : Object.keys(L).map(function (k) { var v = L[k]; return Array.isArray(v) ? v.map(function (x) { return { k: k, v: x }; }) : [{ k: k, v: v }]; }).reduce(function (a, b2) { return a.concat(b2); }, []);
    list.forEach(function (e) {
      var v = e.v !== undefined ? e.v : e, k = itemKey(e.k || v.item || v.id || v.key || v.name || v.layer);
      var s = srcOf(v, base); if (!s || !k) return;
      var isBack = typeof v === 'object' && (v.back === true || v.slot === 'back' || (typeof v.z === 'number' && v.z < 0) || /_back$/.test(String(e.k || v.id || '')));
      k = k.replace(/_back$/, '').replace(/_front$/, '');
      k = ALIAS[k] || k;
      (isBack ? out.back : out.front)[k] = (isBack ? out.back : out.front)[k] || [];
      (isBack ? out.back : out.front)[k].push(s);
      if (typeof v === 'object' && typeof (v.z != null ? v.z : v.order) === 'number') out.z[k] = v.z != null ? v.z : v.order;
    });
    var M = c.moods || c.expressions || c.faces || {};
    Object.keys(M).forEach(function (k) { var s = srcOf(M[k], base); var kk = { shiver: 'cold', cold: 'cold', freezing: 'cold', sweat: 'hot', hot: 'hot', wet: 'wet', happy: 'happy', smile: 'happy', worry: 'dust', cough: 'dust', sad: 'wet' }[k] || k; if (s) out.moods[kk] = s; });
    return out;
  }
  function normManifest(m, base) {
    var res = {}, vb = m.viewBox || (m.width && m.height ? '0 0 ' + m.width + ' ' + m.height : null);
    var C = m.characters || m.chars || m;
    var arr = Array.isArray(C) ? C : Object.keys(C).map(function (k) { var v = C[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { v = Object.assign({ id: v.id || k }, v); return v; } return null; }).filter(Boolean);
    arr.forEach(function (c) {
      var id = String(c.id || c.key || c.name || '').toLowerCase();
      var key = /boy|male|^m$|남/.test(id) ? 'boy' : /girl|female|^f$|여/.test(id) ? 'girl' : null;
      if (key && !res[key]) res[key] = normChar(c, base + (c.dir ? c.dir.replace(/\/?$/, '/') : ''), c.viewBox || vb);
    });
    res.anchors = m.anchors || null;
    return res;
  }
  function loadManifest() {
    if (MAN_P) return MAN_P;
    var ph = function () { MAN = normManifest(ART.PLACEHOLDER, ''); MAN.placeholder = true; return MAN; };
    if (!global.fetch) return (MAN_P = Promise.resolve(ph()));
    MAN_P = fetch(V(CHAR_DIR + 'manifest.json'), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (m) { var n = normManifest(m, CHAR_DIR); if (!n.boy && !n.girl) throw new Error('empty'); var P = normManifest(ART.PLACEHOLDER, ''); n.boy = n.boy || P.boy; n.girl = n.girl || P.girl; MAN = n; return n; })
      .catch(function () { return ph(); });
    return MAN_P;
  }

  // 그리는 순서(마스코트 옷 층 순서와 같아요)
  function orderIdx(k) { var o = K.FRONT; var map = { umbrella: 'umbrella_front', scarf: 'scarf' }; var i = o.indexOf(map[k] || k); return i < 0 ? 900 : i; }
  // 정이(왼쪽)·무니(오른쪽) 한 장(472×448)에서 한 명만: 보이는 범위 · 소품 기준점
  var MCROP = { j: [30, 30, 216, 418], m: [226, 30, 216, 418] };
  var MANCH = {
    j: { head: [156, 252], top: [156, 196], eyes: [160, 274], mouth: [166, 300], neck: [162, 334], handL: [104, 372], handR: [222, 322], feet: 440, chest: [160, 380], umb: [150, 120, 108] },
    m: { head: [316, 252], top: [316, 196], eyes: [312, 274], mouth: [306, 300], neck: [310, 334], handL: [250, 322], handR: [368, 372], feet: 440, chest: [312, 380], umb: [322, 120, 108] }
  };

  function open(container, options) {
    options = options || {};
    var set = loadSet();
    var st = { phase: 'window', plan: null, sky: null, worn: [], choice: null, timers: [], closed: false, showAns: false, drag: null, scale: 1, ev: null };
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

    function speak(t) { if (!t) return; st.lastSay = t; if (options.speak) { try { options.speak(t); } catch (e) {} } else ownSpeak(t); }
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
      var vb = M.vb.split(/[\s,]+/).map(Number), back = [], front = [], props = [];
      items.forEach(function (k) {
        if (M.back[k]) M.back[k].forEach(function (s) { back.push(s); });
        if (M.front[k]) M.front[k].forEach(function (s) { front.push({ k: k, s: s }); });
        if (!M.front[k] && !M.back[k] && k !== R.BASE.top && k !== R.BASE.bottom) props.push(k);
      });
      if (Object.keys(M.z).length) front.sort(function (a, b) { return (M.z[a.k] != null ? M.z[a.k] : orderIdx(a.k)) - (M.z[b.k] != null ? M.z[b.k] : orderIdx(b.k)); });
      var keepA = Object.assign({}, ART.anchors); if (M.anchors || (MAN && MAN.anchors)) ART.setAnchors(M.anchors || MAN.anchors);
      var umb = props.indexOf('umbrella') >= 0, pr = props.filter(function (k) { return k !== 'umbrella'; });
      var html = '<div class="du-char ' + (cls || '') + '" data-who="' + who + '" data-mood="' + (mood || '') + '" style="aspect-ratio:' + vb[2] + '/' + vb[3] + '"><div class="du-ci">' +
        back.map(function (s) { return '<img src="' + s + '" alt="">'; }).join('') +
        M.base.map(function (s) { return '<img class="du-base" src="' + s + '" alt="">'; }).join('') +
        (mood && M.moods[mood] ? '<img src="' + M.moods[mood] + '" alt="">' : '') +
        front.map(function (f) { return '<img data-k="' + f.k + '" src="' + f.s + '" alt="">'; }).join('') +
        ART.propSvg(pr, who, M.vb) + (umb ? ART.propSvg(['umbrella'], who, M.vb) : '') + (mood ? ART.mood(mood, M.vb) : '') +
        '</div></div>';
      ART.setAnchors(keepA);
      return html;
    }
    function mascotHtml(who, items, mood, cls) {
      var c = MCROP[who], plan = st.plan, L = [];
      items.forEach(function (k) { if (k === 'umbrella') return; L = L.concat(K.layersOf(k, plan).filter(function (l) { return !/^umbrella/.test(l); })); });
      if (mood === 'cold') L.push('shiver'); else if (mood === 'hot') L.push('sweat'); else if (mood === 'dust') L.push('worry');
      L = K.sortLayers(L);
      var side = who === 'j' ? 'only-j' : 'only-m';
      var imgs = function (arr) { return arr.map(function (n) { return '<img class="' + side + '" data-layer="' + n + '" src="' + V('img/mascot/outfits/' + n + '.png') + '" alt="">'; }).join(''); };
      var back = L.filter(function (l) { return K.BACK.indexOf(l) >= 0; }), front = L.filter(function (l) { return K.BACK.indexOf(l) < 0; });
      var keepA = Object.assign({}, ART.anchors), A2 = MANCH[who];
      ART.setAnchors(A2);
      var umbSvg = items.indexOf('umbrella') >= 0 ? umbrellaMascot(who, A2) : '';
      var moodSvg = mood ? ART.mood(mood, '0 0 472 448') : '';
      ART.setAnchors(keepA);
      return '<div class="du-char du-masc ' + (cls || '') + '" data-who="' + who + '" data-mood="' + (mood || '') + '" style="aspect-ratio:' + c[2] + '/' + c[3] + '"><div class="du-ci" style="' + K.innerStyle(c) + '">' +
        imgs(back) + '<img class="du-base ' + side + '" src="' + V('img/mascot/outfits/base.png') + '" alt="">' + imgs(front) + umbSvg + moodSvg + '</div></div>';
    }
    function umbrellaMascot(who, A2) {
      var u = A2.umb, x = u[0], y = u[1], r = u[2], h = A2.handR, col = who === 'm' ? '#2F5D9E' : '#F07C6C';
      var hand = who === 'm' ? A2.handL : A2.handR;
      return '<svg class="du-prop" viewBox="0 0 472 448" aria-hidden="true"><path d="M' + x + ',' + (y - 6) + ' L' + hand[0] + ',' + hand[1] + '" stroke="#5A4636" stroke-width="5"/>' +
        '<path d="M' + (x - r) + ',' + y + ' C' + (x - r * .9) + ',' + (y - r * .95) + ' ' + (x + r * .9) + ',' + (y - r * .95) + ' ' + (x + r) + ',' + y + ' C' + (x + r * .7) + ',' + (y - 12) + ' ' + (x + r * .4) + ',' + (y - 12) + ' ' + (x + r / 3) + ',' + y + ' C' + (x + r * .1) + ',' + (y - 12) + ' ' + (x - r * .1) + ',' + (y - 12) + ' ' + (x - r / 3) + ',' + y + ' C' + (x - r * .4) + ',' + (y - 12) + ' ' + (x - r * .7) + ',' + (y - 12) + ' ' + (x - r) + ',' + y + 'Z" fill="' + col + '" stroke="#43291D" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M' + x + ',' + (y - r * .72) + ' v-14" stroke="#43291D" stroke-width="4" stroke-linecap="round"/>' +
        (st.sky && st.sky.kind === 'snow' ? '<path d="M' + (x - r * .8) + ',' + (y - r * .5) + ' C' + (x - r * .4) + ',' + (y - r * .9) + ' ' + (x + r * .4) + ',' + (y - r * .9) + ' ' + (x + r * .8) + ',' + (y - r * .5) + ' C' + (x + r * .4) + ',' + (y - r * .62) + ' ' + (x - r * .4) + ',' + (y - r * .62) + ' ' + (x - r * .8) + ',' + (y - r * .5) + 'Z" fill="#FFF"/>' : '') + '</svg>';
    }

    // ── 화면: ① 창밖 보기 ──
    function renderWindow() {
      st.phase = 'window'; computePlan(); badge(); title('창밖을 봐요', 1);
      var p = st.plan, S = st.sky, c4 = st.cat, t = K.temp(p), f = K.feelsT(p), dg = S.dust;
      var thermo = R.CAT4.map(function (c, i) { return '<li class="' + (c.id === c4.id ? 'on' : '') + '" style="--c:' + c.color + '"><span class="seg"></span><b>' + c.word + '</b>' + (c.id === c4.id ? '<em aria-hidden="true">◀ 오늘</em>' : '') + '</li>'; }).join('');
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
      $('[data-act="say"]').dataset.say = '누가 밖에 나갈까요? 남학생, 여학생, 정이, 무니 중에서 골라요.';
      later(function () { speak('누가 밖에 나갈까요?'); }, 300);
      body.querySelectorAll('.du-pc').forEach(function (b) {
        b.addEventListener('click', function () { set.who = b.dataset.who; saveSet(set); chime(); speak(b.dataset.say + '예요. 현관으로 가요.'); later(function () { startCloset(true); }, 700); });
      });
      focusFirst('.du-pc.sel');
    }

    // ── ③ 현관에서 고르기 ──
    function startCloset(fresh) {
      if (fresh || !st.choice) { st.choice = R.choices(st.plan, set.level, (Date.now() / 86400000) | 0); st.worn = st.choice.start.slice(); }
      renderCloset();
    }
    function renderCloset() {
      st.phase = 'closet'; title('현관에서 옷을 골라요', 3);
      var p = st.plan, ch = st.choice, cls = R.classify(p), whoIc = set.who === 'm' || set.who === 'boy' ? 'm' : 'j';
      var zones = R.ZONES.map(function (z) {
        var its = z.items.filter(function (k) { return ch.items.indexOf(k) >= 0; });
        return '<div class="du-zone z-' + z.id + (its.length ? '' : ' empty') + '" data-zone="' + z.id + '"><span class="du-furn">' + ART.FURN[z.id] + '</span><span class="du-zname">' + z.name + '</span><div class="du-its">' +
          its.map(function (k) {
            var on = st.worn.indexOf(k) >= 0, ans = st.showAns && cls[k] !== 'none';
            return '<button type="button" class="du-item' + (on ? ' on' : '') + (ans ? ' ans ' + cls[k] : '') + '" data-k="' + k + '" aria-pressed="' + on + '" aria-label="' + esc(K.labelOf(k)) + (on ? ' (입었어요)' : '') + '">' +
              (z.id === 'rack' ? ART.HANGER : '') + '<img src="' + K.iconUrl(k, whoIc) + '" alt="" draggable="false"><b>' + esc(K.labelOf(k)) + '</b><i class="du-chk" aria-hidden="true">✓</i></button>';
          }).join('') + '</div></div>';
      }).join('');
      body.innerHTML = '<section class="du-closet">' + ART.entrance(st.sky) +
        '<div class="du-door-sky">' + ART.fx(st.sky.kind, { seed: 9, frost: st.sky.kind === 'coldwave' }) + '</div>' +
        '<div class="du-stand-wrap"><div class="du-char-slot" aria-live="polite">' + charHtml(set.who, st.worn, '', 'big') + '</div></div>' +
        '<div class="du-zones">' + zones + '</div>' +
        '<div class="du-foot"><button type="button" class="du-mid" data-act="swap" data-say="캐릭터 바꾸기">캐릭터 바꾸기</button>' +
        '<button type="button" class="du-big du-out" data-act="out" data-say="밖으로 나가요">밖으로 나가요 ' + ARROW + '</button></div>' +
        '</section>';
      $('[data-act="say"]').dataset.say = '오늘은 ' + st.cat.say + '. ' + (st.sky.kind !== 'clear' && st.sky.kind !== 'cloudy' && st.sky.kind !== 'overcast' ? st.sky.sentence + '. ' : '') + '무엇을 입을까요? 옷을 눌러서 입혀요.';
      later(function () { speak('무엇을 입을까요? 옷을 눌러서 입혀요.'); }, 300);
      body.querySelectorAll('.du-item').forEach(bindItem);
      focusFirst('.du-item');
    }
    function updateChar(mood) {
      var slot = body.querySelector('.du-char-slot'); if (slot) slot.innerHTML = charHtml(set.who, st.worn, mood || '', 'big');
      body.querySelectorAll('.du-item').forEach(function (b) { var on = st.worn.indexOf(b.dataset.k) >= 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', K.labelOf(b.dataset.k) + (on ? ' (입었어요)' : '')); });
    }
    function wear(k, viaDrop) {
      var r = R.toggle(st.worn, k), lab = K.labelOf(k), vk = VERB[VKIND[k] || 'wear'];
      if (viaDrop && r.action === 'off') return; // 끌어다 놓기는 입기만
      st.worn = r.worn;
      updateChar();
      var slot = body.querySelector('.du-char');
      if (slot && !still) { slot.classList.remove('hop'); void slot.offsetWidth; slot.classList.add('hop'); }
      if (r.action === 'keep') speak(K.eul(lab) + ' 입고 있어요');
      else speak(K.eul(lab) + ' ' + vk[r.action === 'on' ? 0 : 1]);
    }
    function bindItem(b) {
      var k = b.dataset.k;
      b.addEventListener('click', function (e) { if (st.dragJust) { st.dragJust = false; e.preventDefault(); return; } wear(k); });
      b.addEventListener('pointerdown', function (e) {
        if (e.button && e.button !== 0) return;
        st.drag = { k: k, x: e.clientX, y: e.clientY, on: false, el: null, b: b, id: e.pointerId };
      });
    }
    root.addEventListener('pointermove', function (e) {
      var d = st.drag; if (!d || d.id !== e.pointerId) return;
      if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 16) {
        d.on = true; d.el = document.createElement('img'); d.el.className = 'du-ghost'; d.el.src = d.b.querySelector('img').src; d.el.alt = ''; stage.appendChild(d.el);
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
      if (e && e.clientX > cr.left && e.clientX < cr.right && e.clientY > cr.top && e.clientY < cr.bottom) wear(d.k, true);
    }
    root.addEventListener('pointerup', endDrag); root.addEventListener('pointercancel', endDrag);

    // ── ④ 밖으로 나가요 ──
    function renderOutside() {
      st.phase = 'outside'; title('밖으로 나왔어요', 4);
      var scope = set.level === 'all' ? null : st.choice.items.concat(st.choice.start);
      var ev = R.evaluate(st.plan, st.worn, scope); st.ev = ev;
      usage(ev.ok ? 'good' : 'issue-' + ev.kind);
      var whoIc = set.who === 'm' || set.who === 'boy' ? 'm' : 'j';
      body.innerHTML = '<section class="du-out" data-sky="' + st.sky.kind + '" data-result="' + (ev.ok ? 'good' : ev.kind) + '">' + ART.outside(st.sky, st.season) +
        '<div class="du-fx">' + ART.fx(st.sky.kind, { seed: 3, flurry: false }) + '</div>' +
        '<div class="du-walker">' + charHtml(set.who, st.worn, '', 'out') + '</div>' +
        '<div class="du-bubble" hidden><p class="du-say"></p>' + (!ev.ok && ev.item ? '<span class="du-need"><img src="' + K.iconUrl(ev.item, whoIc) + '" alt=""><b>' + esc(K.labelOf(ev.item)) + '</b></span>' : '') +
        (ev.ok && ev.tip ? '<span class="du-tip"><img src="' + K.iconUrl(ev.tip.item, whoIc) + '" alt="">' + esc(ev.tip.say) + '</span>' : '') + '</div>' +
        '<div class="du-foot out">' +
        (ev.ok ? '<button type="button" class="du-mid" data-act="again" data-say="처음부터 다시 해요">처음부터</button><button type="button" class="du-mid" data-act="wxpick" data-say="다른 날씨로 해 봐요">다른 날씨로 해 봐요</button>' :
          '<button type="button" class="du-big du-retry" data-act="retry" data-say="다시 입어 볼래요">다시 입어 볼래요</button><button type="button" class="du-mid" data-act="again" data-say="처음부터 다시 해요">처음부터</button>') +
        '</div></section>';
      $('[data-act="say"]').dataset.say = ev.ok ? ev.say + (ev.tip ? ' ' + ev.tip.say + '.' : '') : ev.say;
      var w = body.querySelector('.du-walker');
      speak('밖으로 나가요.');
      later(function () {
        w.classList.add('arrived');
        var c = w.querySelector('.du-char'); if (c) c.outerHTML = charHtml(set.who, st.worn, ev.mood, 'out');
        var bb = body.querySelector('.du-bubble'); bb.hidden = false; bb.querySelector('.du-say').textContent = ev.ok ? ev.say : ev.say + '.';
        if (ev.ok) { chime(); confetti(); }
        speak(ev.ok ? ev.say + (ev.tip ? ' ' + ev.tip.say + '.' : '') : ev.say + '.');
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
        '<h3>정답 보기 <small>현관에서 필요한 옷에 테두리</small></h3><div class="du-opts"><button type="button" class="du-opt' + (st.showAns ? ' on' : '') + '" data-ans="1" data-say="정답 보기" aria-pressed="' + st.showAns + '">' + (st.showAns ? '정답 숨기기' : '정답 보기') + '</button></div>' +
        '<p class="du-pnote">결과는 저장하지 않아요. 설정만 이 기기에 남아요.</p></div>';
      panel.hidden = false;
      panel.querySelectorAll('[data-lv]').forEach(function (b) { b.addEventListener('click', function () { set.level = b.dataset.lv === 'all' ? 'all' : +b.dataset.lv; saveSet(set); st.choice = null; openPanel(); }); });
      panel.querySelectorAll('[data-wx]').forEach(function (b) { b.addEventListener('click', function () { set.wx = b.dataset.wx; set.mockQ = false; saveSet(set); st.choice = null; panel.hidden = true; usage('wx-' + set.wx); restart(); }); });
      panel.querySelectorAll('[data-pick]').forEach(function (b) { b.addEventListener('click', function () { set.pick = b.dataset.pick === '1'; saveSet(set); openPanel(); }); });
      panel.querySelectorAll('[data-ans]').forEach(function (b) { b.addEventListener('click', function () { st.showAns = !st.showAns; openPanel(); if (st.phase === 'closet') renderCloset(); }); });
      var f = panel.querySelector(focusWx ? '.du-opt.wx.on' : '.du-opt.on') || panel.querySelector('button'); if (f) f.focus({ preventScroll: true });
    }
    function closePanel() { panel.hidden = true; if (st.phase === 'closet' && st.choice && st.choice.level !== set.level) { /* 수준이 바뀌면 현관을 새로 */ } if (st.phase === 'closet' && !st.choice) startCloset(true); }

    // ── 공통 ──
    function focusFirst(sel) { later(function () { var e = root.querySelector(sel); if (e) try { e.focus({ preventScroll: true }); } catch (x) {} }, 60); }
    function restart() { clearTimers(); st.choice = null; st.worn = []; st.ev = null; renderWindow(); }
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
      else if (a === 'retry') { clearTimers(); renderCloset(); speak('다시 입어 봐요. ' + (st.ev && st.ev.item ? K.ga(K.labelOf(st.ev.item)) + ' 어디 있을까요?' : '')); }
      else if (a === 'again') restart();
      else if (a === 'wxpick') openPanel(true);
    });
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); if (!panel.hidden) closePanel(); else close(); }
    }
    document.addEventListener('keydown', onKey, true);
    function close() {
      if (st.closed) return; st.closed = true; clearTimers();
      document.removeEventListener('keydown', onKey, true);
      if (ro) ro.disconnect(); else global.removeEventListener('resize', fit);
      try { if (global.speechSynthesis && !options.speak) global.speechSynthesis.cancel(); } catch (e) {}
      if (root.parentNode) root.parentNode.removeChild(root);
      if (options.onClose) try { options.onClose(); } catch (e) {}
    }
    function ownSpeak(text) { try { var sy = global.speechSynthesis; if (!sy) return; sy.cancel(); var u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.9; sy.speak(u); } catch (e) {} }

    usage('open');
    loadManifest().then(function () { if (!st.closed) restart(); });
    body.innerHTML = '<p class="du-loading">준비하고 있어요…</p>';
    return {
      close: close, state: function () { return { phase: st.phase, worn: st.worn.slice(), plan: st.plan, sky: st.sky, cat: st.cat, ev: st.ev, set: Object.assign({}, set), choice: st.choice, placeholder: !!(MAN && MAN.placeholder) }; },
      go: function (ph) { if (ph === 'window') renderWindow(); else if (ph === 'pick') renderPick(); else if (ph === 'closet') startCloset(!st.choice); else if (ph === 'outside') renderOutside(); },
      wear: function (k) { wear(k); }
    };
  }

  global.JMDressUp = { open: open, loadManifest: loadManifest, normManifest: normManifest };
})(window);
