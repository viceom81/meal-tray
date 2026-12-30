/*
 * hangul-domains.js — 「글자 짝꿍」 낱말 공급자(상황판 곳곳의 낱말) · 서울정문학교 정문학교 상황판 (B팀)
 * ------------------------------------------------------------------
 * 상황판이 이미 가진 자료만 읽어서(새 외부 호출 없음) 글자 짝꿍에 낱말 목록을 넘겨요.
 *   JMHangulWords.provider(name, fn) 로 등록 → JMHangulFlip.open(host, { words: 'meal' }) 처럼 이름으로 불러요.
 *   항목 = { id, word, pic?(그림 주소), img?(같은 주소 — 예전 낱말 표 호환), say?, source, today?, tag? }
 *   긴 낱말(「돼지고기김치볶음밥」 같은 급식 이름)도 자르지 않고 그대로 넘겨요 — 긴 낱말을 덩어리로 나누는 일은 A팀(hangul-logic) 몫.
 *
 * 공급자(이름 → 자료 출처)
 *   weather  오늘 날씨 낱말(지금 하늘: WEATHER_BOARD.current.state) + 온도 낱말(JMTempBands 4칸: 더워요·따뜻해요·쌀쌀해요·추워요) + 기본 날씨 낱말
 *   outfit   오늘 옷 이름(JMOutfitKit.today().names: 패딩·목도리·장갑 …) + 오늘 온도 낱말
 *   dust     미세먼지 등급 낱말(좋음·보통·나쁨·매우나쁨, 오늘 것 먼저) + 마스크·공기·창문·환기
 *   day      요일(오늘 먼저)·오늘·어제·내일·이번 달 이름·학교 행사 이름(config notices.staticItems, 앞으로 30일)
 *   subject  오늘 우리 반 시간표 과목(이 기기에 받아 둔 시간표만) + 기본 과목 + 등교·하교·점심
 *   meal     오늘 급식 → 이번 주 급식(급식판 차리기 앱이 이 기기에 남긴 'jm-tray.cache') · 없으면 기본 급식 낱말. 사진은 그림 전용 저장소(js/pic-home.js), 없으면 ../photos_food/
 *   school   정이·무니·서울정문학교·선생님·친구·학교·교실
 *   season   지금 계절 + 계절 낱말 + 가까운 기념일(정이·무니 특별한 날 JMDaily.special)
 *
 * 순수 함수(node 시험: test/hangul-hooks/hangul-domains.test.mjs): cleanMenu · menuWords · mealWords · weekYmds · dayWords · subjectWords · weatherWords · dustWords · seasonWords · eventWords
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.JMHangulDomains = api;
  if (root.document) api.install();
})(typeof window !== 'undefined' ? window : globalThis, function (global) {
  'use strict';
  var BASE = (function () { try { var s = global.document && global.document.currentScript && global.document.currentScript.src; return s ? s.replace(/js\/hangul-domains\.js[^\/]*$/, '') : ''; } catch (e) { return ''; } })();
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  var MONTH = ['일월', '이월', '삼월', '사월', '오월', '유월', '칠월', '팔월', '구월', '시월', '십일월', '십이월'];
  var HANGUL = /[가-힣]/;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); x.setDate(x.getDate() + n); return x; }
  function L() { return global.JMHangulLogic || null; }
  function item(word, source, o) {
    o = o || {};
    var it = { id: source + '-' + word, word: word, source: source };
    if (o.pic) { it.pic = o.pic; it.img = o.pic; }
    if (o.say) it.say = o.say;
    if (o.today) it.today = true;
    if (o.tag) it.tag = o.tag;
    if (o.emoji) it.emoji = o.emoji;
    return it;
  }
  /** 같은 낱말은 한 번만(앞의 것이 남아요 — 오늘 것을 먼저 넣으면 오늘 것이 남아요) · 한글 없는 것은 빼요 */
  function uniq(list) {
    var seen = {}, out = [];
    list.forEach(function (it) { if (!it || !it.word || !HANGUL.test(it.word) || seen[it.word]) return; seen[it.word] = 1; out.push(it); });
    return out;
  }

  // ───────── 급식 ─────────
  /** 급식 메뉴 한 줄 → 깨끗한 한글 낱말들(배열). A팀 JMHangulLogic.normalizeMenu 가 있으면 그것을 써요(문자열이든 배열이든 받아요). */
  function cleanMenu(s) {
    s = String(s == null ? '' : s);
    var lg = L();
    if (lg && typeof lg.normalizeMenu === 'function') {
      try { var r = lg.normalizeMenu(s); if (Array.isArray(r)) return r.filter(function (w) { return typeof w === 'string' && HANGUL.test(w); }); if (typeof r === 'string') return r.split(/\s+/).filter(function (w) { return HANGUL.test(w); }); } catch (e) {}
    }
    // 우리 쪽 간단 정리(A팀 것이 없을 때): 태그·괄호(알레르기 번호)·기호 지우고, / 앞만, 한글만
    s = s.replace(/<[^>]+>/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ').split('/')[0];
    return s.split(/\s+/).map(function (w) { return w.replace(/[^가-힣]/g, ''); }).filter(function (w) { return w.length > 0; });
  }
  /** 하루 급식 {rice, soup, small:[]} (급식판 차리기 앱 저장 모양) → 메뉴 이름 배열(밥·국·반찬 순) */
  function dayMenus(day) {
    if (!day || typeof day !== 'object') return [];
    var a = []; if (day.rice) a.push(day.rice); if (day.soup) a.push(day.soup);
    (Array.isArray(day.small) ? day.small : []).forEach(function (x) { a.push(x); });
    if (Array.isArray(day.menus)) day.menus.forEach(function (x) { a.push(x); });
    return a;
  }
  /** 메뉴 이름들 → 낱말 항목(사진이 있는 이름은 pic). photoSet: {이름:1} 또는 null(모르면 사진 없음) */
  function menuWords(names, o) {
    o = o || {}; var out = [];
    (names || []).forEach(function (raw) {
      cleanMenu(raw).forEach(function (w) {
        var has = o.photoSet && (o.photoSet[raw] || o.photoSet[w]);
        out.push(item(w, 'meal', { pic: has ? (o.photoBase == null ? '../photos_food/' : o.photoBase) + encodeURIComponent(o.photoSet[raw] ? raw : w) + '.png' : null, today: !!o.today, tag: '급식' }));
      });
    });
    return out;
  }
  /** 그 주 월~금 ymd 목록 */
  function weekYmds(d) { var wd = d.getDay(), mon = addDays(d, wd === 0 ? -6 : 1 - wd), out = []; for (var i = 0; i < 5; i++) out.push(ymd(addDays(mon, i))); return out; }
  var MEAL_BASIC = ['밥', '국', '김치', '반찬', '우유', '수저', '식판', '급식'];
  /** 오늘 → 이번 주 다른 날 → (아무것도 없으면) 기본 급식 낱말. cache = { 'YYYYMMDD': day } */
  function mealWords(cache, d, o) {
    o = o || {}; cache = cache && typeof cache === 'object' ? cache : {};
    var today = ymd(d), out = menuWords(dayMenus(o.todayDay || cache[today]), { photoSet: o.photoSet, photoBase: o.photoBase, today: true });
    weekYmds(d).forEach(function (k) { if (k !== today) out = out.concat(menuWords(dayMenus(cache[k]), { photoSet: o.photoSet, photoBase: o.photoBase })); });
    out = uniq(out);
    if (!out.length) out = MEAL_BASIC.map(function (w) { return item(w, 'meal', { pic: o.photoSet && o.photoSet[w] ? (o.photoBase == null ? '../photos_food/' : o.photoBase) + encodeURIComponent(w) + '.png' : null, tag: '급식' }); });
    return out;
  }

  // ───────── 요일·날짜·행사 ─────────
  function eventWords(names) { // 행사 이름 → 낱말 하나(띄어쓰기는 그대로, 한글·띄어쓰기만 남기고 16글자까지 — 글자 짝꿍 약속: 한글 1~16글자)
    var out = [];
    (names || []).forEach(function (n) {
      var w = String(n || '').replace(/\([^)]*\)/g, ' ').replace(/[^가-힣\s]/g, ' ').replace(/\s+/g, ' ').trim();
      if (w.replace(/\s/g, '').length >= 2 && w.replace(/\s/g, '').length <= 16) out.push(item(w, 'event', { tag: '행사' }));
    });
    return out;
  }
  function dayWords(d, o) {
    o = o || {}; var out = [], t = d.getDay();
    out.push(item(DOW[t] + '요일', 'day', { today: true, tag: '요일' }));
    out.push(item('오늘', 'day', { tag: '날짜' }), item('어제', 'day', { tag: '날짜' }), item('내일', 'day', { tag: '날짜' }));
    for (var i = 1; i <= 6; i++) out.push(item(DOW[(t + i) % 7] + '요일', 'day', { tag: '요일' }));
    out.push(item(MONTH[d.getMonth()], 'day', { say: (d.getMonth() + 1) + '월', tag: '달' }), item('달력', 'day', { pic: BASE + 'bar/icons/btn_calendar.png', tag: '날짜' }));
    out = out.concat(eventWords(o.events));
    return uniq(out);
  }

  // ───────── 과목 ─────────
  var SUBJ_SLUG = { '국어': 'korean', '수학': 'math', '실과': 'practical_arts', '음악': 'music', '체육': 'pe', '미술': 'art', '의사소통': 'communication', '사회': 'social', '과학': 'science', '등교': 'morning', '하교': 'home', '점심': 'lunch', '공부': 'study', '보건': 'health', '안전': 'safety', '도덕': 'moral', '영어': 'english', '창체': 'creative_activities', '동아리': 'club' };
  var SUBJ_BASIC = ['국어', '수학', '실과', '음악', '체육', '미술', '의사소통', '등교', '점심', '하교'];
  function subjectWords(todayNames, o) {
    o = o || {}; var out = [];
    function pic(n) { var slug = (o.slugOf && o.slugOf(n)) || SUBJ_SLUG[n]; return slug ? (o.iconBase == null ? BASE + 'img/subjects/' : o.iconBase) + slug + '.png' : null; }
    (todayNames || []).forEach(function (raw) {
      var n = String(raw || '').replace(/^\s*(\[[^\]]*\]\s*)+/, '').replace(/\s+/g, ''); // [기] 같은 앞머리 떼고 붙여 써요(진로와 직업 → 진로와직업)
      n = n.replace(/[^가-힣]/g, ''); if (!n) return;
      out.push(item(n, 'subject', { pic: pic(raw) || pic(n), today: true, tag: '과목' }));
    });
    SUBJ_BASIC.forEach(function (n) { out.push(item(n, 'subject', { pic: pic(n), tag: '과목' })); });
    return uniq(out);
  }

  // ───────── 날씨·옷·공기 ─────────
  var SKY = { clear: '맑음', mostly_cloudy: '구름', cloudy: '흐림', rain: '비', shower: '소나기', snow: '눈', thunder: '천둥', fog: '안개' };
  var SKY_ICON = { '맑음': 'kma_01_clear.png', '구름': 'kma_02_mostly_cloudy.png', '흐림': 'kma_03_cloudy.png', '비': 'kma_04_rain.png', '눈': 'kma_07_snow.png', '소나기': 'kma_08_shower.png' };
  var WX_BASIC = ['맑음', '흐림', '비', '눈', '구름', '바람', '안개'];
  var S4_PEOPLE = { '더워요': 'person_hot.png', '따뜻해요': 'person_mild.png', '쌀쌀해요': 'person_cool.png', '추워요': 'person_cold.png' };
  function wxPic(w) { return SKY_ICON[w] ? BASE + 'img/kma/' + SKY_ICON[w] : S4_PEOPLE[w] ? BASE + 'img/people/' + S4_PEOPLE[w] : null; }
  /** o = { state:'cloudy', tempWord:'추워요', windy:bool, s4words:['더워요',…], clothes:[{word,pic}] } */
  function weatherWords(o) {
    o = o || {}; var out = [], sky = SKY[o.state];
    if (sky) out.push(item(sky, 'weather', { pic: wxPic(sky), today: true, tag: '하늘' }));
    if (o.tempWord) out.push(item(o.tempWord, 'weather', { pic: wxPic(o.tempWord), today: true, tag: '온도' }));
    if (o.windy) out.push(item('바람', 'weather', { today: true, tag: '바람' }));
    WX_BASIC.forEach(function (w) { out.push(item(w, 'weather', { pic: wxPic(w), tag: '하늘' })); });
    (o.s4words || []).forEach(function (w) { out.push(item(w, 'weather', { pic: wxPic(w), tag: '온도' })); });
    (o.clothes || []).forEach(function (c) { out.push(item(c.word, 'weather', { pic: c.pic, today: true, tag: '옷' })); });
    return uniq(out);
  }
  var DUST = ['좋음', '보통', '나쁨', '매우나쁨'];
  function dustWords(grade) {
    var out = [], g = +grade;
    if (g >= 1 && g <= 4) out.push(item(DUST[g - 1], 'dust', { today: true, tag: '공기' }));
    out.push(item('미세먼지', 'dust', { pic: BASE + 'bar/icons/btn_dust.png', tag: '공기' }));
    DUST.forEach(function (w) { out.push(item(w, 'dust', { tag: '공기' })); });
    ['마스크', '공기', '창문', '환기'].forEach(function (w) { out.push(item(w, 'dust', { pic: w === '마스크' ? BASE + 'img/icons/item_mask.png' : null, tag: '공기' })); });
    return uniq(out);
  }

  // ───────── 학교·계절 ─────────
  function schoolWords() {
    return [item('정이', 'school', { pic: BASE + 'img/mascot/versions/v_hi_j.png', tag: '학교' }), item('무니', 'school', { pic: BASE + 'img/mascot/versions/v_hi_m.png', tag: '학교' }),
      item('선생님', 'school', { tag: '학교' }), item('친구', 'school', { tag: '학교' }), item('학교', 'school', { tag: '학교' }), item('교실', 'school', { tag: '학교' }),
      item('서울정문학교', 'school', { pic: BASE + 'img/mascot/versions/v_jjak.png', tag: '학교' })];
  }
  var SEASON = [ // 3~5 봄 · 6~8 여름 · 9~11 가을 · 12~2 겨울
    { k: 'spring', w: '봄', words: ['꽃', '나비', '새싹', '개나리'] }, { k: 'summer', w: '여름', words: ['수박', '바다', '부채', '수영'] },
    { k: 'autumn', w: '가을', words: ['단풍', '낙엽', '도토리', '감'] }, { k: 'winter', w: '겨울', words: ['눈사람', '장갑', '목도리', '썰매'] }];
  function seasonOf(d) { var m = d.getMonth() + 1; return SEASON[m >= 3 && m <= 5 ? 0 : m >= 6 && m <= 8 ? 1 : m >= 9 && m <= 11 ? 2 : 3]; }
  function seasonWords(d, o) {
    o = o || {}; var s = seasonOf(d), out = [];
    if (o.special) eventWords([o.special]).forEach(function (it) { it.source = 'season'; it.today = true; it.tag = '기념일'; it.id = 'season-' + it.word; out.push(it); });
    out.push(item(s.w, 'season', { pic: BASE + 'img/season/' + s.k + '.png', today: true, tag: '계절' }));
    s.words.forEach(function (w) { out.push(item(w, 'season', { tag: '계절' })); });
    SEASON.forEach(function (x) { if (x !== s) out.push(item(x.w, 'season', { pic: BASE + 'img/season/' + x.k + '.png', tag: '계절' })); });
    return uniq(out);
  }

  // ═════════ 브라우저: 상황판이 가진 자료 읽기 ═════════
  function now() {
    try { if (global.JMBoard && typeof global.JMBoard.now === 'function') { var t = global.JMBoard.now(); if (t instanceof Date && !isNaN(t)) return t; } } catch (e) {}
    try { var q = new URLSearchParams(global.location.search).get('date'); if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) { var p = q.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); } } catch (e) {}
    return new Date();
  }
  function lsJson(k) { try { return JSON.parse(global.localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  var photoSet = null, photoP = null;
  function picHome() { // 급식 그림 전용 저장소(js/pic-home.js) — 급식 낱말을 처음 쓸 때만 받아요. 못 받으면 예전 그림 그대로
    if (global.JMPics) return global.JMPics.ready();
    if (!global.document || !BASE) return Promise.resolve();
    return new Promise(function (ok) {
      var s = global.document.createElement('script'), end = function () { global.clearTimeout(t); if (global.JMPics) global.JMPics.ready().then(ok); else ok(); }, t = global.setTimeout(ok, 5000);
      s.src = BASE + 'js/pic-home.js?v=' + (global.APP_V || 'ph1'); s.onload = s.onerror = end; global.document.head.appendChild(s);
    });
  }
  function homePics(list) { // 새 저장소에 있는 그림이면 그 주소로
    if (global.JMPics) list.forEach(function (it) { if (it.pic) it.pic = it.img = global.JMPics.url(it.pic); });
    return list;
  }
  function loadPhotos() { // 급식 사진 이름 목록(../photos_food.json — 급식판 차리기 앱과 같은 파일) + 그림 전용 저장소의 이름
    if (photoSet) return Promise.resolve(photoSet);
    if (!photoP) photoP = (global.fetch ? global.fetch(BASE + '../photos_food.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }) : Promise.resolve([])).then(function (a) { return picHome().then(function () { return a; }); }).then(function (a) {
      a = Array.isArray(a) ? a : []; if (global.JMPics) a = global.JMPics.names('food', a);
      photoSet = {}; a.forEach(function (n) { if (typeof n === 'string') photoSet[n] = 1; }); return photoSet;
    }).catch(function () { photoSet = {}; return photoSet; });
    return photoP;
  }
  function trayToday(d) { // 급식판 차리기 앱(tray) 안: 그 앱이 지금 보여 주는 날 급식(JMTrayApp.day) → 없으면 ?mock 시험 메뉴(JMTrayCore.mockDay)
    try { var A = global.JMTrayApp, x = A && typeof A.day === 'function' ? A.day() : null; if (x) return x; } catch (e) {}
    try {
      var q = new URLSearchParams(global.location.search);
      if (global.JMTrayCore && q.has('mock') && JMTrayCore.mockDay) return JMTrayCore.mockDay(ymd(d), q.get('mock'));
    } catch (e) {}
    return null;
  }
  function readMeal() { // 사진 목록을 이미 받았으면 바로(배열), 아직이면 Promise
    var d = now(), go = function (ps) { return homePics(mealWords(lsJson('jm-tray.cache'), d, { photoSet: ps, photoBase: BASE + '../photos_food/', todayDay: trayToday(d) })); };
    return photoSet ? go(photoSet) : loadPhotos().then(go);
  }
  function readWeather(withClothes) {
    var B = global.WEATHER_BOARD || null, LB = global.WS_BOARD || null, T = global.JMTempBands, st = null, feels = null, wind = null;
    try { if (B && B.current) { st = B.current.state || null; feels = B.current.feels != null ? B.current.feels : B.current.temp; wind = B.current.windMs; } } catch (e) {}
    try { if (!st && LB && LB.today && LB.today[0]) st = LB.today[0].state; if (feels == null && LB && LB.detail && LB.detail.today) feels = LB.detail.today.feels; if (wind == null && LB && LB.detail && LB.detail.today) wind = LB.detail.today.wsd; } catch (e) {}
    var tw = '', s4 = [];
    try { if (T) { var s = T.simple4(feels); tw = s ? s.word : ''; s4 = (T.S4 || []).map(function (x) { return x.word; }); } } catch (e) {}
    var clothes = [];
    if (withClothes) try { var K = global.JMOutfitKit, p = K && K.today(); if (p) { (p.shown || []).forEach(function (k) { clothes.push({ word: K.labelOf(k), pic: BASE + K.iconUrl(k) }); }); if (!tw && p.s4word) tw = p.s4word; } } catch (e) {}
    var o = { state: st === 'dust_bad' ? 'cloudy' : st, tempWord: tw, windy: +wind >= 4, s4words: s4, clothes: clothes };
    var list = weatherWords(o);
    if (withClothes) { var cw = {}; clothes.forEach(function (c) { cw[c.word] = 1; }); list.sort(function (a, b) { return (cw[b.word] ? 1 : 0) - (cw[a.word] ? 1 : 0); }); }
    return list;
  }
  function readDust() {
    var g = null;
    try { if (global.JMDustAct && JMDustAct.read) { var r = JMDustAct.read(); g = r && typeof r === 'object' ? r.grade : r; } } catch (e) {}
    try { if (g == null) { var dd = global.WEATHER_BOARD && WEATHER_BOARD.dust; if (dd) g = dd.overall != null ? dd.overall : Math.max(+dd.grade10 || 0, +dd.grade25 || 0); } } catch (e) {}
    if (typeof g === 'string') g = { good: 1, normal: 2, bad: 3, verybad: 4 }[g] || +g;
    return dustWords(g);
  }
  function readDay() {
    var d = now(), names = [];
    try {
      var E = global.JMSchoolEvents; if (E && E.staticItems) {
        var from = ymd(d), to = ymd(addDays(d, 30));
        E.staticItems(d).forEach(function (e) { if (e && e.end >= from && e.start <= to) names.push(e.name); });
      }
    } catch (e) {}
    return dayWords(d, { events: names });
  }
  function readSubjects() {
    var d = now(), names = [], slugOf = null;
    try {
      var T = global.JMTT && JMTT.core;
      if (T) {
        slugOf = function (n) { try { return T.subjectSlug(n); } catch (e) { return null; } };
        var cls = T.getClass && T.getClass();
        if (cls) {
          var info = T.courseInfo && T.courseInfo(cls.course), a = null;
          if (info && info.manual) { var m = T.getManual(cls); a = m && m.days && m.days[d.getDay()]; }
          else { var c = lsJson('jm-weather.tt.week.' + T.classKey(cls) + '.' + ymd(T.mondayOf(d))); a = c && c.days && c.days[ymd(d)]; }
          (a || []).forEach(function (s) { if (s && names.indexOf(s) < 0) names.push(s); });
        }
      }
    } catch (e) {}
    return subjectWords(names, { slugOf: slugOf ? function (n) { var s = slugOf(n); return s && s !== 'study' ? s : (SUBJ_SLUG[n] || (s === 'study' ? s : null)); } : null });
  }
  function readSeason() {
    var d = now(), sp = null;
    try { var s = global.JMDaily && JMDaily.special && JMDaily.special(d); if (s && s.name) sp = s.name; } catch (e) {}
    return seasonWords(d, { special: sp });
  }

  var PROVIDERS = { weather: function () { return readWeather(false); }, outfit: function () { return readWeather(true); }, dust: readDust, day: readDay, subject: readSubjects, meal: readMeal, school: schoolWords, season: readSeason };
  var TITLES = { weather: '오늘 날씨로 글자 만들기', outfit: '오늘 옷으로 글자 만들기', dust: '공기 낱말로 글자 만들기', day: '요일·날짜로 글자 만들기', subject: '오늘 과목으로 글자 만들기', meal: '오늘 급식으로 글자 만들기', school: '우리 학교 낱말로 글자 만들기', season: '계절 낱말로 글자 만들기' };

  /** 공급자 하나 부르기 → 늘 Promise<배열>(오류는 빈 배열) */
  function words(name) {
    var fn = PROVIDERS[name]; if (!fn) return Promise.resolve([]);
    try { return Promise.resolve(fn()).then(function (a) { return Array.isArray(a) ? a : []; }, function () { return []; }); } catch (e) { return Promise.resolve([]); }
  }
  /** A팀 「약속 API」(JMHangulFlip.button · 공급자 이름으로 열기 · Promise 공급자)가 들어왔는지 — 들어오기 전에는 공급자를 등록하지 않아요
   *  (예전 JMHangulWords.fromProviders 는 공급자를 모두 동기로 불러 선생님 낱말 고르기 화면에 섞기 때문) */
  function apiReady() { var F = global.JMHangulFlip, W = global.JMHangulWords; return !!(F && typeof F.open === 'function' && typeof F.button === 'function' && W && typeof W.provider === 'function'); }
  var installed = false;
  function install() {
    if (installed) return true;
    if (!apiReady()) return false;
    installed = true; loadPhotos();
    Object.keys(PROVIDERS).forEach(function (n) { try { global.JMHangulWords.provider(n, PROVIDERS[n]); } catch (e) {} });
    return true;
  }

  return {
    install: install, apiReady: apiReady, installed: function () { return installed; }, words: words, PROVIDERS: PROVIDERS, TITLES: TITLES, names: function () { return Object.keys(PROVIDERS); },
    cleanMenu: cleanMenu, dayMenus: dayMenus, menuWords: menuWords, mealWords: mealWords, weekYmds: weekYmds, dayWords: dayWords, eventWords: eventWords,
    subjectWords: subjectWords, weatherWords: weatherWords, dustWords: dustWords, schoolWords: schoolWords, seasonWords: seasonWords, seasonOf: seasonOf, ymd: ymd, MEAL_BASIC: MEAL_BASIC
  };
});
