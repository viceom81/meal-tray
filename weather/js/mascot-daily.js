/*
 * mascot-daily.js — 정이·무니 「매일 바뀌는 모습 · 특별한 날 옷 · ○○날 피켓」 (서울정문학교 상황판)
 * ------------------------------------------------------------
 * ① 오늘의 모습(버전): 하루에 하나, 서울 날짜로 정해요(그날은 새로고침해도 같아요). 9가지를 한 바퀴씩 섞어 돌아가요(어제와 같은 모습이 연달아 나오지 않아요).
 *    말풍선·메뉴 바·쉬는 시간 창·날씨 학습 모음 창의 정이·무니 그림이 오늘의 모습으로 바뀌어요.
 *    ※ 날씨 옷 층은 '따봉 맞춤' 한 가지 자세에만 그려져 있어서, 장면 속 마스코트는 그 자세 그대로 옷만 날씨·특별한 날에 맞춰 입어요.
 * ② 특별한 날 옷: 명절·기념일·학교 행사 날(앞뒤 하루 이틀)에 어울리는 옷·소품을 날씨 옷 위에 더해요(아래 SPECIAL 표).
 *    우선순위: 마스크·우산·우비·목도리·장갑(안전·날씨) > 특별한 날 옷 > 오늘의 모습.  (자세한 규칙은 dress() 주석)
 * ③ 피켓: 그날이 ○○날이면 정이·무니가 작은 팻말을 들어요(글자는 HTML 이라 학교 글꼴 주아체로 또렷해요). 평소엔 안 보여요.
 * 점검: ?date=2026-12-25 (날짜) · ?special=none (특별한 날 끄기) · ?version=walk (모습 고르기)
 * 설정: 설정 메뉴 → 「정이·무니 매일 바꾸기」(켜짐이 기본) · 「오늘의 모습 고정」 · 「특별한 날 옷·피켓」
 * 공개: window.JMDaily = { special(date), dress(L, sp, ctx), versionFor(date), poseUrl(), picket(), prefs, VERSIONS, SPECIAL }
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var DATE_OV = /^(\d{4})-(\d{2})-(\d{2})$/.exec(Q.get('date') || '');
  var LS = 'jm-weather.daily.v1';
  var DIR = 'img/mascot/versions/';
  function V(u) { return global.APP_V ? u + '?v=' + global.APP_V : u; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // ===== 오늘의 모습(9가지) =====
  var VERSIONS = [
    { id: 'jjak',    file: 'v_jjak.png',    label: '엄지 척' },
    { id: 'promise', file: 'v_promise.png', label: '새끼손가락 약속' },
    { id: 'hug',     file: 'v_hug.png',     label: '꼭 안아요' },
    { id: 'self',    file: 'v_self.png',    label: '힘내요' },
    { id: 'hi_j',    file: 'v_hi_j.png',    label: '정이 인사' },
    { id: 'hi_m',    file: 'v_hi_m.png',    label: '무니 인사' },
    { id: 'j1',      file: 'v_j1.png',      label: '정이 반가워요' },
    { id: 'm3',      file: 'v_m3.png',      label: '무니 반가워요' },
    { id: 'walk',    file: 'v_walk.png',    label: '같이 걸어요' }
  ];

  // ===== 설정(이 기기에만) =====
  var P = { daily: true, pin: '', special: true };
  try { var j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j) { if (typeof j.daily === 'boolean') P.daily = j.daily; if (typeof j.pin === 'string') P.pin = j.pin; if (typeof j.special === 'boolean') P.special = j.special; } } catch (e) {}
  function save() { try { localStorage.setItem(LS, JSON.stringify({ v: 1, daily: P.daily, pin: P.pin, special: P.special })); } catch (e) {} }

  // ===== 오늘 날짜(서울) =====
  function seoulNow() {
    if (DATE_OV) return new Date(+DATE_OV[1], +DATE_OV[2] - 1, +DATE_OV[3], 12);
    try {
      var s = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' }).split('-');
      return new Date(+s[0], +s[1] - 1, +s[2], 12);
    } catch (e) { return new Date(); }
  }
  function dayNo(d) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function fromYmd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), 12); }
  function diff(a, b) { return dayNo(a) - dayNo(b); }

  // 한 바퀴(9일)마다 순서를 새로 섞어요(고정된 씨앗이라 누가 열어도 같은 날엔 같은 모습)
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function order(cycle) {
    var a = VERSIONS.map(function (_, i) { return i; }), r = rng(cycle * 2654435761 + 12345);
    for (var i = a.length - 1; i > 0; i--) { var k = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[k]; a[k] = t; }
    return a;
  }
  function versionFor(d) {
    var n = dayNo(d || seoulNow()), N = VERSIONS.length, cyc = Math.floor(n / N), pos = n - cyc * N, o = order(cyc);
    if (pos === 0) { var prev = order(cyc - 1); if (o[0] === prev[N - 1]) { var t = o[0]; o[0] = o[1]; o[1] = t; } } // 어제와 같은 모습 연달아 나오지 않게
    return VERSIONS[o[pos]];
  }
  function currentVersion() {
    var forced = Q.get('version'), f = forced && VERSIONS.filter(function (v) { return v.id === forced; })[0];
    if (f) return f;
    if (P.pin) { var p = VERSIONS.filter(function (v) { return v.id === P.pin; })[0]; if (p) return p; }
    if (!P.daily) return VERSIONS[0];
    return versionFor(seoulNow());
  }
  // 장면 속 정이·무니: 날씨 옷 층이 한 자세에만 있어서, 오늘의 모습 번호(0~8)마다 소품 층을 더해 매일 눈에 띄게 달라져요.
  //   a = 머리 위에 떠 있는 큰 소품(별·하트·풍선·달·음표·해·꽃·무지개·깃발) / h = 머리 소품 / f = 얼굴 소품(안경)
  //   머리·얼굴 자리가 날씨 옷(챙 모자·귀마개·마스크·선글라스)이나 특별한 날 머리 옷과 겹치면 그 자리 소품만 빼요.
  var DAILY_SLOT = { 0: 'h', 1: 'h', 2: 'f', 3: 'h', 4: 'h', 5: 'f', 6: 'h', 7: 'h', 8: 'h' };
  function versionIndexFor(date) {
    var forced = Q.get('version'), i, f = forced && VERSIONS.filter(function (v) { return v.id === forced; })[0];
    if (f) return VERSIONS.indexOf(f);
    if (P.pin) { for (i = 0; i < VERSIONS.length; i++) if (VERSIONS[i].id === P.pin) return i; }
    if (!P.daily) return -1;
    var v = versionFor(seoulNow()); return VERSIONS.indexOf(v);   // 항상 서울 날짜(?date= 점검값 포함)
  }
  function dailyLayers(date, L) {
    var n = versionIndexFor(date); if (n < 0) return [];
    L = L || []; var out = ['daily_' + n + '_a'], slot = DAILY_SLOT[n];
    var headBusy = L.some(function (k) { return HEAD.indexOf(k) >= 0 || k === 'sunhat' || k === 'earmuffs'; });
    var faceBusy = L.indexOf('mask') >= 0 || L.indexOf('sunglasses') >= 0;
    if (slot === 'h' && !headBusy) out.push('daily_' + n + '_h');
    if (slot === 'f' && !faceBusy) out.push('daily_' + n + '_f');
    return out;
  }
  function poseUrl() { return V(DIR + currentVersion().file); }

  // ===== 특별한 날 =====
  // 출처: 달력 data.js 의 LUNAR(한국천문연구원 월력요람 · 음력 환산) 설날·추석 연휴 [시작, 끝] — 해마다 data.js 와 같이 확인해요.
  var LUNAR = {
    2026: [['20260216', '20260218', '설날'], ['20260924', '20260926', '추석']],
    2027: [['20270206', '20270209', '설날'], ['20270914', '20270916', '추석']],
    2028: [['20280126', '20280128', '설날'], ['20281002', '20281005', '추석']],
    2029: [['20290212', '20290214', '설날'], ['20290921', '20290924', '추석']],
    2030: [['20300202', '20300205', '설날'], ['20300911', '20300913', '추석']],
    2031: [['20310122', '20310124', '설날'], ['20310930', '20311002', '추석']],
    2032: [['20320210', '20320212', '설날'], ['20320918', '20320921', '추석']],
    2033: [['20330130', '20330202', '설날'], ['20330907', '20330909', '추석']],
    2034: [['20340218', '20340221', '설날'], ['20340926', '20340928', '추석']],
    2035: [['20350207', '20350209', '설날'], ['20350915', '20350918', '추석']]
  };
  // 달·일로 정해진 날: [월일, 이름, 피켓 글자, 옷 층, 앞 며칠, 뒤 며칠, 말]
  //   옷은 [날짜-앞, 날짜+뒤], 피켓은 그날 하루(쉬는 날과 겹치면 앞뒤 수업일에도 '내일은'은 보이지 않아요 — 글자는 짧게)
  var SPECIAL = [
    { id: 'newyear',  md: '0101', name: '새해',     picket: '새해',        layers: ['party_hat'],     pre: 1, post: 1, wear: '고깔모자를 썼어요.' },
    { id: 'samil',    md: '0301', name: '삼일절',   picket: '삼일절',      layers: ['taeguk_badge'],  pre: 1, post: 1, wear: '태극기 배지를 달았어요.' },
    { id: 'arbor',    md: '0405', name: '식목일',   picket: '식목일',      layers: ['leaf_crown'],    pre: 1, post: 1, wear: '나뭇잎 관을 썼어요.' },
    { id: 'disab',    md: '0420', name: '장애인의 날', picket: '장애인의 날', layers: [],               pre: 0, post: 0, say: '오늘은 장애인의 날이에요. 서로 다름을 존중해요.', wear: '' },
    { id: 'child',    md: '0505', name: '어린이날', picket: '어린이날',    layers: ['flower_crown'],  pre: 1, post: 1, wear: '꽃 관을 썼어요.' },
    { id: 'parents',  md: '0508', name: '어버이날', picket: '어버이날',    layers: ['carnation'],     pre: 1, post: 1, wear: '카네이션을 달았어요.' },
    { id: 'teacher',  md: '0515', name: '스승의 날', picket: '스승의 날',  layers: ['carnation'],     pre: 1, post: 1, wear: '카네이션을 달았어요.' },
    { id: 'memorial', md: '0606', name: '현충일',   picket: '현충일',      layers: ['black_ribbon'],  pre: 0, post: 0, wear: '검은 리본을 달았어요.' },
    { id: 'liber',    md: '0815', name: '광복절',   picket: '광복절',      layers: ['taeguk_badge'],  pre: 1, post: 1, wear: '태극기 배지를 달았어요.' },
    { id: 'gaecheon', md: '1003', name: '개천절',   picket: '개천절',      layers: ['taeguk_badge'],  pre: 0, post: 0, wear: '태극기 배지를 달았어요.' },
    { id: 'hangul',   md: '1009', name: '한글날',   picket: '한글날',      layers: ['hangul_badge'],  pre: 1, post: 1, wear: '한글 배지를 달았어요.' },
    { id: 'xmas',     md: '1225', name: '성탄절',   picket: '성탄절',      layers: ['santa_hat'],     pre: 2, post: 1, wear: '산타 모자를 썼어요.',
      picketOn: { '-1': '크리스마스\n이브' } }
  ];
  // 학교 행사(나이스 학사일정, js/news.js 가 받아 온 것): 그날 이름으로 알아봐요. 옷을 입는 행사 / 피켓만 하는 행사
  var EVENT_RULES = [
    { re: /종업식|졸업식|수료식/, layers: ['grad_cap'], say: '#이라 학사모를 썼어요.' },
    { re: /개학식|입학식|시업식/, layers: ['grad_cap'], say: '#이라 학사모를 썼어요.' },
    { re: /방학식/, layers: [], say: '오늘은 방학식이에요.' },
    { re: /학교\s*사랑/, layers: [], say: '오늘은 학교사랑의 날이에요.' },
    { re: /지진/, layers: [], say: '오늘은 지진 대피 훈련을 해요.' },
    { re: /안전|재난|화재|소방/, layers: [], say: '오늘은 안전교육을 해요.' }
  ];
  var schoolEvents = {};     // ymd → [이름]
  function eventNames(d) { return schoolEvents[ymd(d)] || []; }

  function shortText(t) {            // 피켓 글자: 7글자를 넘으면 줄이거나 두 줄로
    t = String(t || '').replace(/\(.*?\)|\[.*?\]/g, '').replace(/\s+/g, ' ').trim()
      .replace(/^(\d+학년도\s*)/, '').replace(/제\d+회\s*/, '').replace(/서울정문학교\s*/, '').replace(/(을|를)?\s*실시$/, '');
    if (t.replace(/\s/g, '').length <= 7) return t;
    if (t.indexOf(' ') > 0) { var w = t.split(' '); if (w.length === 2 && w[0].length <= 7 && w[1].length <= 7) return w.join('\n'); }
    return t.replace(/\s/g, '').slice(0, 7);
  }
  function lunarOf(d) {
    var y = d.getFullYear(), out = null, t = ymd(d);
    [y - 1, y, y + 1].forEach(function (yy) {
      (LUNAR[yy] || []).forEach(function (l) {
        var a = fromYmd(l[0]), b = fromYmd(l[1]), k = diff(d, a), e = diff(d, b);
        // 옷: 연휴 3일 전 ~ 연휴 끝 / 피켓: 연휴 이틀 전부터 연휴 끝까지
        if (k >= -3 && e <= 0) out = { id: l[2] === '설날' ? 'seol' : 'chuseok', name: l[2], picket: k >= -1 ? l[2] : '곧 ' + l[2], layers: ['hanbok'], wear: '한복을 입었어요.', hanbok: true, near: k < 0 ? k : 0 };
      });
    });
    return out;
  }
  // 오늘(date)의 특별한 날 → { id, name, picket, layers, say, hanbok } | null
  function special(date) {
    if (Q.get('special') === 'none' || !P.special) return null;
    var d = date ? new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12) : seoulNow();
    var l = lunarOf(d); if (l) return l;
    var y = d.getFullYear(), hit = null;
    SPECIAL.forEach(function (s) {
      [y - 1, y, y + 1].forEach(function (yy) {
        var c = new Date(yy, +s.md.slice(0, 2) - 1, +s.md.slice(2), 12), k = diff(d, c);
        if (k >= -s.pre && k <= s.post && !hit) {
          var pt = k === 0 ? s.picket : (s.picketOn && s.picketOn[k]) || '';
          hit = { id: s.id, name: s.name, picket: pt, layers: s.layers.slice(), say: s.say, wear: s.wear, near: k };
        }
      });
    });
    var ev = eventNames(d);
    if (hit && !hit.picket) { for (var q = 0; q < ev.length; q++) if (EVENT_RULES.some(function (r) { return r.re.test(ev[q]); })) { hit.picket = shortText(ev[q]); break; } }
    if (hit) return hit;
    for (var i = 0; i < ev.length; i++) for (var r = 0; r < EVENT_RULES.length; r++) {
      if (EVENT_RULES[r].re.test(ev[i])) {
        var nm = ev[i].replace(/\s+/g, ' ').trim();
        return { id: 'event', name: nm, picket: shortText(nm), layers: EVENT_RULES[r].layers.slice(), say: EVENT_RULES[r].say.replace('#', shortText(nm).replace(/\n/g, ' ')), near: 0 };
      }
    }
    return null;
  }

  // ===== 옷 겹치기 규칙 (mascot-outfit.js 의 compute() 가 부르고, 결과를 마스코트·옷차림 창·활동·학습지가 똑같이 써요) =====
  //  1) 안전·날씨가 먼저예요: 마스크·우산·우비·장화·목도리·장갑·핫팩·조끼는 그대로 둬요(특별한 날 옷은 그 위/옆에 더해요).
  //  2) 머리에 쓰는 특별한 옷(산타·고깔·학사모·꽃관·잎관)은 같은 머리 자리의 챙 모자·귀마개를 대신해요(마스크는 얼굴이라 함께 써요).
  //  3) 한복: 비·눈이 오는 날(우비)이나 추운 날(체감 4도 이하)은 겉옷을 그대로 입고 아래옷(치마·바지)만 한복으로 바꿔요.
  //             그보다 따뜻하면 윗옷·겉옷까지 한복 저고리로 바꿔요. 우산은 한복 위에 그대로 써요.
  //  4) 가슴 소품(카네이션·배지·리본)은 겉옷 위에 달아요.
  var HEAD = ['party_hat', 'santa_hat', 'grad_cap', 'flower_crown', 'leaf_crown'];
  var OUTER = ['cardigan', 'windbreaker', 'jumper', 'trench', 'coat', 'padding'];
  function dress(L, sp, ctx) {
    if (!sp || !sp.layers || !sp.layers.length) return L;
    ctx = ctx || {};
    var out = L.slice(), add = [];
    sp.layers.forEach(function (n) {
      if (n === 'hanbok') {
        var coldish = ctx.rainwear || (ctx.feels != null && ctx.feels <= 4) || ctx.band === 'freezing' || ctx.band === 'cold';
        out = out.filter(function (k) { return k !== 'pants' && k !== 'shorts'; });
        add.push('hanbok_bottom');
        if (!coldish) { out = out.filter(function (k) { return k !== 'tshirt' && k !== 'longsleeve' && OUTER.indexOf(k) < 0 && k !== 'bottle'; }); add.push('hanbok'); sp.hanbokFull = true; }
        else sp.hanbokFull = false;
      } else if (HEAD.indexOf(n) >= 0) {
        out = out.filter(function (k) { return k !== 'sunhat' && k !== 'sunhat_back' && k !== 'earmuffs' && k !== 'earmuffs_back'; });
        add.push(n);
      } else add.push(n);
    });
    return out.concat(add);
  }
  function jong(w) { var c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c % 28 !== 0; }
  function sayFor(sp) {
    if (!sp) return '';
    if (sp.say) return sp.say;                       // 행사·글자만 있는 날은 정해진 말
    var lead = sp.near === 0 || sp.near == null ? sp.name + (jong(sp.name) ? '이라' : '라') : sp.near < 0 ? '곧 ' + sp.name + (jong(sp.name) ? '이라' : '라') : sp.name + ' 기분이 남아서';
    var wear = sp.hanbok && sp.hanbokFull === false ? '한복 치마·바지를 입고 겉옷을 걸쳤어요.' : sp.wear;
    return wear ? lead + ' ' + wear : '';
  }

  // ===== 피켓(HTML/CSS) =====
  var CSS = [
    '#mascot .md-picket{position:absolute;left:50%;bottom:100%;margin-bottom:8px;transform:translateX(-50%) rotate(-2deg);transform-origin:50% 100%;pointer-events:none;z-index:6;white-space:nowrap;opacity:0;transition:opacity .5s}',
    '#mascot .md-picket.on{opacity:1;animation:mdSway 3.6s ease-in-out infinite}',
    '#mascot .md-board{display:block;min-width:56px;padding:3px 10px 4px;border:3px solid #8A5A2B;border-radius:9px;background:#FFF3D6;box-shadow:0 2px 0 #C79A5E,0 4px 6px rgba(0,0,0,.28);color:#5B3A1E;font:17px/1.15 "Jua","Malgun Gothic",sans-serif;text-align:center;letter-spacing:0}',
    '#mascot .md-board.two{font-size:14px;line-height:1.1;padding:3px 8px}',
    '#mascot .md-stick{position:absolute;left:50%;top:100%;width:5px;height:98px;margin-left:-2.5px;background:#B07A41;border:1.5px solid #6B4421;border-radius:2px;z-index:-1}',
    '@keyframes mdSway{0%,100%{transform:translateX(-50%) rotate(-2deg)}50%{transform:translateX(-50%) rotate(2deg)}}',
    '#mascot.mo-still .md-picket.on,#mascot .md-picket.still{animation:none}',
    '@media (prefers-reduced-motion: reduce){#mascot .md-picket.on{animation:none}}'
  ].join('\n');
  var pk = null, pkText = null;
  function ensurePicket() {
    if (pk) return pk;
    var m = document.getElementById('mascot'); if (!m) return null;
    if (!document.getElementById('mdStyle')) { var s = document.createElement('style'); s.id = 'mdStyle'; s.textContent = CSS; document.head.appendChild(s); }
    pk = document.createElement('span'); pk.className = 'md-picket'; pk.setAttribute('aria-hidden', 'true');
    pk.innerHTML = '<span class="md-board"></span><span class="md-stick"></span>';
    m.appendChild(pk);
    return pk;
  }
  function renderPicket(sp) {
    var text = sp && sp.picket ? sp.picket : '';
    if (text === pkText && pk) return;
    pkText = text;
    var el = ensurePicket(); if (!el) return;
    var b = el.querySelector('.md-board');
    if (!text) { el.classList.remove('on'); return; }
    var lines = text.split('\n'); b.classList.toggle('two', lines.length > 1);
    b.innerHTML = lines.map(function (x) { return '<span style="display:block">' + x.replace(/[<>&]/g, '') + '</span>'; }).join('');
    el.classList.add('on');
    if (global.Scene && global.Scene.motion === 'off') el.classList.add('still');
    el.dataset.text = text.replace(/\n/g, ' ');
  }
  function current() {
    var st = global.JMOutfit && global.JMOutfit.state && global.JMOutfit.state();
    return st && st.info ? st.info.special : special(seoulNow());
  }
  function refresh() { renderPicket(current()); try { global.dispatchEvent(new CustomEvent('jm-daily')); } catch (e) {} }

  // ===== 학교 행사(나이스) 받아 오기 — js/news.js 가 있으면 그 결과를 써요 =====
  function loadEvents() {
    if (!global.News || !News.load) return;
    try {
      News.load(seoulNow()).then(function (r) {
        var m = {};
        ((r && r.events) || []).forEach(function (e) { (m[e.ymd] = m[e.ymd] || []).push(e.name); });
        schoolEvents = m;
        if (global.JMOutfit && JMOutfit.update) { JMOutfit.update(); }
        refresh();
      }).catch(function () {});
    } catch (e) {}
  }

  // ===== 설정 메뉴(설정 창의 스위치 3개) =====
  function bindMenu() {
    function row(id, key, inv) {
      var b = document.getElementById(id); if (!b) return;
      function paint() { var on = key === 'pinOn' ? !!P.pin : P[key]; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); }
      paint();
      b.addEventListener('click', function () {
        if (key === 'pinOn') P.pin = P.pin ? '' : versionFor(seoulNow()).id; else P[key] = !P[key];
        save(); paint();
        if (global.JMOutfit && JMOutfit.update) { try { JMOutfit.update(); } catch (e) {} }
        refresh();
        try { global.dispatchEvent(new CustomEvent('jm-daily-pref')); } catch (e) {}
      });
    }
    row('mdDailyRow', 'daily'); row('mdPinRow', 'pinOn'); row('mdSpecialRow', 'special');
  }

  global.JMDaily = { dailyLayers: dailyLayers, special: special, dress: dress, sayFor: sayFor, versionFor: versionFor, currentVersion: currentVersion, poseUrl: poseUrl, refresh: refresh, prefs: P, VERSIONS: VERSIONS, SPECIAL: SPECIAL, LUNAR: LUNAR,
    _setEvents: function (m) { schoolEvents = m || {}; }, _short: shortText };

  function start() {
    bindMenu(); ensurePicket(); refresh(); loadEvents();
    global.addEventListener('jm-env', function () { setTimeout(refresh, 400); });
    setInterval(function () { if (!document.hidden) refresh(); }, 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
