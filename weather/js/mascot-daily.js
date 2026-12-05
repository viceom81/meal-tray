/*
 * mascot-daily.js — 정이·무니 「매일 바뀌는 모습 · 특별한 날 옷 · ○○날 피켓」 (서울정문학교 상황판)
 * ------------------------------------------------------------
 * ① 오늘의 모습(버전): 하루에 하나, 서울 날짜로 정해요(그날은 새로고침해도 같아요). 고를 수 있는 모습을 한 바퀴씩 섞어 돌아가요(어제와 같은 모습이 연달아 나오지 않아요).
 *    말풍선·메뉴 바·쉬는 시간 창·날씨 학습 모음 창의 정이·무니 그림이 오늘의 모습으로 바뀌어요.
 *    ※ 날씨 옷 층은 '따봉 맞춤' 한 가지 자세에만 그려져 있어서, 둘 다 나올 때 장면 속 마스코트는 그 자세 그대로 옷만 날씨·특별한 날에 맞춰 입어요.
 *    ※ 관리 화면 「캐릭터」 탭(js/char-admin.js)에서 ① 자동(매일 교체) / 직접 선택(고정) ② 누구를: 둘 다·정이만·무니만 ③ 자동 순환에 넣을 모습(제외 가능)을 정해요.
 *       정이만/무니만이면 우하단 장면에도 그 친구 한 명(날씨 옷차림 그림, img/people)만 나와요. 소품을 덧붙이지 않고, 자세·표정·통째로 다른 그림으로만 바뀌어요.
 *       설정은 이 기기(localStorage jm-weather.daily.v1)에만 저장돼요.
 * ② 특별한 날 옷: 명절·기념일·학교 행사 날(앞뒤 하루 이틀)에 어울리는 옷·소품을 날씨 옷 위에 더해요(아래 SPECIAL 표).
 *    우선순위: 마스크·우산·우비·목도리·장갑(안전·날씨) > 특별한 날 옷 > 오늘의 모습.  (자세한 규칙은 dress() 주석)
 * ③ 피켓: 그날이 ○○날이면 정이·무니가 작은 팻말을 들어요(글자는 HTML 이라 학교 글꼴 주아체로 또렷해요). 평소엔 안 보여요.
 * 점검: ?date=2026-12-25 (날짜) · ?special=none (특별한 날 끄기) · ?version=walk (모습 고르기)
 * 설정: 관리 화면 「캐릭터」 탭(위) · 설정 메뉴 → 「특별한 날 옷·피켓」
 * 공개: window.JMDaily = { special(date), dress(L, sp, ctx), versionFor(date), poseUrl(), cast(), pool(), setPrefs(o), picket(), prefs, VERSIONS, SPECIAL }
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var DATE_OV = /^(\d{4})-(\d{2})-(\d{2})$/.exec(Q.get('date') || '');
  var LS = 'jm-weather.daily.v1';
  var DIR = 'img/mascot/versions/';
  function V(u) { return global.APP_V ? u + '?v=' + global.APP_V : u; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // ===== 오늘의 모습 =====
  //  who: both(둘이 함께) | j(정이만) | m(무니만).  wx: 오늘 날씨에 맞는 옷차림 그림(img/people/person_*.png, 날씨가 바뀌면 같이 바뀌어요)
  var VERSIONS = [
    { id: 'jjak',    file: 'v_jjak.png',    label: '엄지 척',          who: 'both' },
    { id: 'promise', file: 'v_promise.png', label: '새끼손가락 약속',  who: 'both' },
    { id: 'hug',     file: 'v_hug.png',     label: '꼭 안아요',        who: 'both' },
    { id: 'self',    file: 'v_self.png',    label: '힘내요',           who: 'both' },
    { id: 'walk',    file: 'v_walk.png',    label: '같이 걸어요',      who: 'both' },
    { id: 'hi_j',    file: 'v_hi_j.png',    label: '정이 인사',        who: 'j' },
    { id: 'j1',      file: 'v_j1.png',      label: '정이 반가워요',    who: 'j' },
    { id: 'wx_j',    file: '',              label: '정이 날씨 옷차림', who: 'j', wx: true },
    { id: 'hi_m',    file: 'v_hi_m.png',    label: '무니 인사',        who: 'm' },
    { id: 'm3',      file: 'v_m3.png',      label: '무니 반가워요',    who: 'm' },
    { id: 'wx_m',    file: '',              label: '무니 날씨 옷차림', who: 'm', wx: true }
  ];
  var WHO = { both: '정이·무니 둘 다', j: '정이만', m: '무니만' };

  // ===== 설정(이 기기에만) =====
  //  mode: 'auto'(매일 바꾸기) | 'fixed'(직접 고른 모습 pin 고정) · who: 누구를 · excl: 자동 순환에서 뺀 모습 id 목록
  //  (옛 설정 daily/pin 도 같이 적어 둬요 — 예전 판으로 돌아가도 같은 뜻이에요)
  var P = { mode: 'auto', who: 'both', pin: '', excl: [], special: true };
  function idOk(id) { return VERSIONS.some(function (v) { return v.id === id; }); }
  function cleanPrefs(j) {
    var o = { mode: P.mode, who: P.who, pin: P.pin, excl: P.excl.slice(), special: P.special };
    if (!j || typeof j !== 'object') return o;
    if (j.v >= 2) {
      if (j.mode === 'auto' || j.mode === 'fixed') o.mode = j.mode;
      if (WHO[j.who]) o.who = j.who;
    } else {                                         // 옛 설정: daily(매일 바꾸기) · pin(오늘의 모습 고정)
      if (typeof j.pin === 'string' && j.pin && idOk(j.pin)) { o.mode = 'fixed'; o.who = VERSIONS.filter(function (v) { return v.id === j.pin; })[0].who; }
      else if (j.daily === false) { o.mode = 'fixed'; o.pin = 'jjak'; }
    }
    if (typeof j.pin === 'string' && (idOk(j.pin) || j.pin === '')) { if (j.pin) o.pin = j.pin; }
    if (Array.isArray(j.excl)) o.excl = j.excl.filter(function (x, i, a) { return idOk(x) && a.indexOf(x) === i; });
    if (typeof j.special === 'boolean') o.special = j.special;
    return o;
  }
  function fit(o) {                                   // 앞뒤가 맞게: 고정 모습은 고른 '누구' 안에서, 자동에 넣을 모습은 하나 이상
    var list = VERSIONS.filter(function (v) { return v.who === o.who; });
    var pv = VERSIONS.filter(function (v) { return v.id === o.pin; })[0];
    if (!pv || pv.who !== o.who) o.pin = list[0].id;
    o.excl = o.excl.filter(function (id) { return list.some(function (v) { return v.id === id; }); });
    if (list.length && o.excl.length >= list.length) o.excl = [];
    return o;
  }
  function apply(o) { P.mode = o.mode; P.who = o.who; P.pin = o.pin; P.excl = o.excl; P.special = o.special; }
  try { apply(fit(cleanPrefs(JSON.parse(localStorage.getItem(LS) || 'null')))); } catch (e) {}
  function save() { try { localStorage.setItem(LS, JSON.stringify({ v: 2, mode: P.mode, who: P.who, pin: P.pin, excl: P.excl, special: P.special, daily: P.mode === 'auto', pinOn: P.mode === 'fixed' })); } catch (e) {} }
  function changed() {
    save();
    if (global.JMOutfit && JMOutfit.update) { try { JMOutfit.update(); } catch (e) {} }
    refresh();
    try { global.dispatchEvent(new CustomEvent('jm-daily-pref')); } catch (e) {}
  }
  // 관리 화면·가져오기가 부르는 곳: 바꿀 값만 넘겨요
  function setPrefs(part) {
    var j = { v: 2, mode: P.mode, who: P.who, pin: P.pin, excl: P.excl, special: P.special };
    Object.keys(part || {}).forEach(function (k) { j[k] = part[k]; });
    apply(fit(cleanPrefs(j))); changed();
  }
  function dumpPrefs() { return { mode: P.mode, who: P.who, pin: P.pin, excl: P.excl.slice(), special: P.special }; }
  function cast() { var q = Q.get('cast'); return q && WHO[q] ? q : P.who; }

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

  // 자동 순환에 들어가는 모습: 고른 '누구'의 것 중 제외하지 않은 것(전부 제외했으면 전부)
  function whoList(who) { return VERSIONS.filter(function (v) { return v.who === who; }); }
  function pool(who) {
    var all = whoList(who || cast()), a = all.filter(function (v) { return P.excl.indexOf(v.id) < 0; });
    return a.length ? a : all;
  }
  // 한 바퀴(모습 수만큼의 날)마다 순서를 새로 섞어요(고정된 씨앗이라 누가 열어도 같은 날엔 같은 모습)
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function order(cycle, N) {
    var a = []; for (var q = 0; q < N; q++) a.push(q);
    var r = rng(cycle * 2654435761 + 12345 + N);
    for (var i = a.length - 1; i > 0; i--) { var k = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[k]; a[k] = t; }
    return a;
  }
  function versionFor(d) {
    var L = pool(), N = L.length;
    if (N < 2) return L[0];
    var n = dayNo(d || seoulNow()), cyc = Math.floor(n / N), pos = n - cyc * N, o = order(cyc, N);
    if (pos === 0) { var prev = order(cyc - 1, N); if (o[0] === prev[N - 1]) { var t = o[0]; o[0] = o[1]; o[1] = t; } } // 어제와 같은 모습 연달아 나오지 않게
    return L[o[pos]];
  }
  function currentVersion() {
    var forced = Q.get('version'), f = forced && VERSIONS.filter(function (v) { return v.id === forced; })[0];
    if (f) return f;
    if (P.mode === 'fixed') { var p = VERSIONS.filter(function (v) { return v.id === P.pin && v.who === cast(); })[0]; return p || whoList(cast())[0]; }
    return versionFor(seoulNow());
  }
  function personFallback(side) { return V('img/people/person_mild' + (side === 'm' ? '_muni' : '') + '.png'); }
  function urlOf(v) {      // 모습 하나의 그림 주소(날씨 옷차림은 오늘 날씨에 맞는 그림)
    if (v.wx) { var side = v.who === 'm' ? 'm' : 'j'; return global.JMBoard && JMBoard.personUrl ? JMBoard.personUrl(side) : personFallback(side); }
    return V(DIR + v.file);
  }
  function poseUrl() { return urlOf(currentVersion()); }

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
        var coldish = ctx.rainwear || ctx.band === 'freezing' || ctx.band === 'cold';   // 체감 4° 이하(js/temp-bands.js 의 cold·freezing 구간)면 한복 위에 겉옷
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
    var solo = cast() !== 'both';                    // 한 명만 나올 땐 옷·소품을 입은 모습이 아니라서 옷 이야기는 빼요
    if (solo && sp.layers && sp.layers.length) return sp.near != null && sp.near > 0 ? '' : (sp.near < 0 ? '곧 ' : '') + sp.name + (jong(sp.name) ? '이에요.' : '예요.');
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
  function refresh() { applyScene(); renderPicket(current()); try { global.dispatchEvent(new CustomEvent('jm-daily')); } catch (e) {} }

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

  // ===== 우하단 장면: 정이만/무니만이면 그 친구 한 명(날씨 옷차림 그림)만 보여요 =====
  //  둘 다면 mascot-outfit.js 의 옷 층 그림 그대로예요(여기서는 손대지 않아요).
  var soloImg = null;
  function applyScene() {
    var m = document.getElementById('mascot'); if (!m) return;
    var w = cast();
    if (w === 'both') { m.classList.remove('mc-solo'); if (soloImg) soloImg.hidden = true; return; }
    if (!soloImg) { soloImg = document.createElement('img'); soloImg.className = 'm-solo'; soloImg.alt = ''; soloImg.decoding = 'async'; m.insertBefore(soloImg, m.firstChild); }
    var u = urlOf({ who: w, wx: true });
    if (soloImg.getAttribute('src') !== u) soloImg.src = u;
    soloImg.hidden = false; soloImg.dataset.who = w;
    m.classList.add('mc-solo'); m.dataset.cast = w;
  }

  // ===== 설정 메뉴(설정 창의 스위치) — 매일 바꾸기·모습 고정·누구는 관리 화면 「캐릭터」 탭으로 옮겼어요 =====
  function bindMenu() {
    var b = document.getElementById('mdSpecialRow'); if (!b) return;
    function paint() { b.classList.toggle('on', P.special); b.setAttribute('aria-checked', P.special ? 'true' : 'false'); }
    paint();
    b.addEventListener('click', function () { P.special = !P.special; changed(); paint(); });
    global.addEventListener('jm-daily-pref', paint);
  }

  global.JMDaily = { special: special, dress: dress, sayFor: sayFor, versionFor: versionFor, currentVersion: currentVersion, poseUrl: poseUrl, urlOf: urlOf, cast: cast, pool: pool, whoList: whoList, setPrefs: setPrefs, dumpPrefs: dumpPrefs, WHO: WHO, refresh: refresh, prefs: P, VERSIONS: VERSIONS, SPECIAL: SPECIAL, LUNAR: LUNAR,
    today: seoulNow,
    _setEvents: function (m) { schoolEvents = m || {}; }, _short: shortText };

  function start() {
    bindMenu(); ensurePicket(); refresh(); loadEvents();
    global.addEventListener('jm-env', function () { setTimeout(refresh, 400); });
    setTimeout(refresh, 3000); setTimeout(refresh, 12000);   // 날씨 그림(옷차림)이 늦게 준비돼도 한 명만 나오는 장면이 맞게
    setInterval(function () { if (!document.hidden) refresh(); }, 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
