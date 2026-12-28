/* 급식판 차리기 — 순수 로직(브라우저·node 공용). 화면 코드는 app.js.
   메뉴 분류(clean/classify)·칸 구성(SLOTS)은 루트 index.html 의 규칙을 그대로 옮긴 것이다(test/core.test.js 가 같은지 확인한다). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JMTrayCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var W = 10.833, H = 7.5;
  // 루트 앱과 같은 칸 구성: p=사진 자리, l=이름표 자리(인치, 10.833x7.5 식판 그림 기준)
  var SLOTS = {
    s1: { p: [0.58, 1.19, 2.6, 2.27], l: [0.67, 3.21, 2.51, 0.65], base: 32 },
    s2: { p: [3.19, 1.23, 2.46, 2.28], l: [3.27, 3.21, 2.16, 0.65], base: 32 },
    s3: { p: [5.65, 1.19, 2.08, 2.07], l: [5.49, 3.09, 2.56, 0.76], base: 32 },
    s4: { p: [8.14, 1.47, 2.15, 1.72], l: [8.09, 3.08, 2.28, 0.76], base: 32 },
    rice: { p: [1.13, 3.9, 4.59, 3.06], l: [1.27, 6.3, 3.84, 0.79], base: 40 },
    soup: { p: [6.32, 3.82, 3.94, 2.94], l: [6.86, 6.43, 3.12, 0.79], base: 40 }
  };
  // 놓는 칸(터치 영역): 식판 그림의 실제 칸에 맞춘, 서로 겹치지 않는 사각형 [x,y,w,h]
  var ZONES = {
    s1: [0.60, 1.15, 2.55, 2.75], s2: [3.20, 1.15, 2.30, 2.75], s3: [5.52, 1.15, 2.28, 2.75], s4: [7.85, 1.15, 2.55, 2.75],
    rice: [0.62, 3.76, 5.48, 3.34], soup: [6.18, 3.74, 4.37, 3.36]
  };
  var CROP_Y = 0.98;            // 위쪽 '오늘의 급식'·'선생님 확인' 띠는 잘라 낸다
  var STAGE_H = H - CROP_Y;     // 보이는 높이(인치)
  var SLOT_ORDER = ['s1', 's2', 's3', 's4', 'rice', 'soup'];
  var KIM = ['김치', '깍두기', '섞박지', '겉절이', '단무지', '피클', '무생채', '소박이'];
  var FRU = ['감', '배', '사과', '귤', '키위', '메론', '멜론', '수박', '참외', '포도', '파인애플', '바나나', '오렌지', '딸기', '자두', '복숭아', '한라봉', '천혜향', '레드향', '망고', '블루베리', '체리', '방울토마토', '요구르트'];
  var SOUP = ['국', '찌개', '탕', '개장', '전골', '수제비', '스프', '짬뽕', '우동'];
  // 여러 학교(../weather/js/school.js): 상황판과 같은 학교의 급식(없으면 정문 B10/7010457)
  var SCP = (typeof window !== 'undefined' && window.JMSchool && window.JMSchool.profile) || {};
  // 닫힌 실패(2026-12-08): 정문이 아닌 학교는 학교 코드가 없으면 정문 코드로 돌아가지 않아요 → NEIS = ''(나이스를 부르지 않음 · 화면은 「확인 못 함」). 정문은 지금과 같아요.
  var SCI = (typeof window !== 'undefined' && window.JMSchool && window.JMSchool.ident) ? window.JMSchool.ident('meal') : null;
  var NEIS = (SCI && !SCI.ok) ? '' : 'https://open.neis.go.kr/hub/mealServiceDietInfo?Type=json&pSize=100&ATPT_OFCDC_SC_CODE=' + encodeURIComponent(SCI ? SCI.atpt : (SCP.atpt || 'B10')) + '&SD_SCHUL_CODE=' + encodeURIComponent(SCI ? SCI.code : (SCP.code || '7010457'));

  var FIX = (typeof window !== 'undefined' && window.JMMealFix) || null;   // 급식실 안내로 바뀐 메뉴(meal-fix.js)

  function clean(s) {
    s = s.replace(/<[^>]+>/g, '').trim().replace(/^[@n*#]+/, '').replace(/\([^)]*\)/g, '').replace(/\s*&.*$/, '').replace(/(.)\*.*$/, '$1').split('/')[0];
    return s.replace(/[\\:?"<>|*]/g, '').trim();
  }
  function classify(items) {
    var n = items.map(clean).filter(Boolean).filter(function (x) { return !x.startsWith('우유'); });
    var rice = n.find(function (x) { return x.endsWith('밥'); }) || null;
    var soup = n.find(function (x) { return x !== rice && SOUP.some(function (k) { return x.includes(k); }); }) || null;
    var rest = n.filter(function (x) { return x !== rice && x !== soup; });
    var isF = function (x) { return FRU.some(function (f) { return x === f || x.endsWith(f); }); };
    var main = rest.filter(function (x) { return !KIM.some(function (k) { return x.includes(k); }) && !isF(x); });
    var r2 = rice, s2 = soup;
    if (!r2 && main.length) r2 = main.shift();
    if (!s2 && main.length) s2 = main.shift();
    var kim = rest.filter(function (x) { return KIM.some(function (k) { return x.includes(k); }); });
    var fru = rest.filter(function (x) { return !main.includes(x) && !kim.includes(x) && x !== r2 && x !== s2; });
    var small = main.concat(kim, fru);
    while (small.length > 4) { var e = small.find(function (x) { return x.includes('요플레') || x.includes('요거트'); }) || small[small.length - 1]; small.splice(small.indexOf(e), 1); }
    return { rice: r2, soup: s2, small: small };
  }
  function slotsOf(day) {
    var a = {};
    if (day.rice) a.rice = day.rice;
    if (day.soup) a.soup = day.soup;
    (day.small || []).slice(0, 4).forEach(function (n, i) { a['s' + (i + 1)] = n; });
    return a;
  }
  // NEIS 응답 → 그날 {ymd, rice, soup, small} 또는 null(그날 중식 없음)
  function parseNeis(json, ymd) {
    var rows = (json && json.mealServiceDietInfo && json.mealServiceDietInfo[1] && json.mealServiceDietInfo[1].row || [])
      .filter(function (r) { return r.MMEAL_SC_NM === '중식' && r.MLSV_YMD === ymd; });
    if (!rows.length) return null;
    var c = classify((FIX ? FIX.dish(rows[0]) : rows[0].DDISH_NM).split('<br/>'));
    var day = { ymd: ymd, rice: c.rice, soup: c.soup, small: c.small };
    return Object.keys(slotsOf(day)).length ? day : null;
  }
  // 사진 주소 찾기(순서): ① 그 학교 사진 schoolPhotos[한글이름] ② 공용(정문) 그림 이름이 그대로 같음 foodCut[이름] ③ 학교 별칭표 schoolAlias[한글이름]=정문 그림 이름(비슷한 메뉴). 없으면 null. 글자는 늘 그 학교 메뉴 이름.
  function resolvePhoto(n, foodCut, schoolPhotos, schoolAlias) {
    var k = String(n).replace(/[^가-힣]/g, '');
    if (schoolPhotos && schoolPhotos[k]) return schoolPhotos[k];
    if (foodCut && foodCut[n]) return photoPath(n);
    var t = schoolAlias && schoolAlias[k];
    if (t && foodCut && foodCut[t]) return photoPath(t);
    return t && schoolPhotos && schoolPhotos[t] ? schoolPhotos[t] : null;   // 별칭 그림이 그 학교 사진일 때(사람이 정한 별칭, 2026-12-12)
  }
  function photoPath(name, base) { return (base == null ? '../photos_food/' : base) + encodeURIComponent(name) + '.png'; }
  function pad(n) { return String(n).padStart(2, '0'); }
  function ymdOf(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function toDate(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function addDays(s, n) { var d = toDate(s); d.setDate(d.getDate() + n); return ymdOf(d); }
  function isWeekend(s) { var g = toDate(s).getDay(); return g === 0 || g === 6; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function shuffle(arr, r) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // 단계(2026-12 개편): 1 같은 그림(컬러 견본) / 2 흑백 견본 / 3 이름 보고 / 4 골라서
  var LEVELS = {
    1: { id: 1, name: '같은 그림 찾기', sample: 'color', labels: true, distract: false },
    2: { id: 2, name: '흑백 그림 보고 찾기', sample: 'bw', labels: false, distract: false },
    3: { id: 3, name: '이름 보고 놓기', sample: null, labels: true, distract: false },
    4: { id: 4, name: '골라서 차리기', sample: null, labels: true, distract: true }
  };
  function similar(a, b) { return a === b || a.includes(b) || b.includes(a); }

  // 4단계 헷갈리는 그림: 오늘 메뉴가 아닌, 사진이 있는 다른 날 메뉴
  function pickDistractors(todayNames, allNames, hasPhoto, r, count) {
    var pool = allNames.filter(function (n) { return hasPhoto(n) && !todayNames.some(function (t) { return similar(t, n); }); });
    pool = shuffle(pool, r);
    var out = [];
    var want = [function (n) { return n.endsWith('밥'); }, function (n) { return SOUP.some(function (k) { return n.includes(k); }); }];
    want.forEach(function (f) { if (out.length < count) { var x = pool.find(function (n) { return f(n) && out.indexOf(n) < 0; }); if (x) out.push(x); } });
    pool.forEach(function (n) { if (out.length < count && out.indexOf(n) < 0) out.push(n); });
    return out;
  }

  // 한 판 만들기. foodCut: {메뉴이름:true}(photos_food.json), allNames: photos_food.json 이름 목록
  function buildRound(o) {
    var lv = LEVELS[o.level] || LEVELS[1];
    var names = slotsOf(o.day), has = o.photoOf ? function (n) { return !!o.photoOf(n); } : function (n) { return !!o.foodCut[n]; };   // photoOf(이름)→사진 주소|null: 학교 전용 사진 목록(배봉초)
    var urlOf = o.photoOf || function (n) { return photoPath(n, o.photoBase); };
    var slots = SLOT_ORDER.filter(function (k) { return names[k]; }).map(function (k) {
      var n = names[k];
      var ph = has(n) ? urlOf(n) : null;
      // sample: 칸에 보이는 견본(정답 사진과 같은 원본). 2단계는 흑백(bw)으로 보여 주고, 사진이 없는 메뉴는 견본 대신 이름표를 보인다
      return { key: k, name: n, photo: ph, sample: lv.sample && ph ? { src: ph, mode: lv.sample } : null,
        forceLabel: lv.sample === 'bw' && !ph, p: SLOTS[k].p, l: SLOTS[k].l, base: SLOTS[k].base, zone: ZONES[k] };
    });
    var r = rng(hash(o.day.ymd + '|' + lv.id + '|' + (o.attempt || 0)));
    var cards = slots.map(function (s, i) { return { id: 't' + i, name: s.name, photo: s.photo, today: true }; });
    if (lv.distract) {
      pickDistractors(slots.map(function (s) { return s.name; }), o.allNames || [], has, r, Math.min(4, 10 - cards.length)).forEach(function (n, i) {
        cards.push({ id: 'd' + i, name: n, photo: urlOf(n), today: false });
      });
    }
    return { level: lv.id, ymd: o.day.ymd, slots: slots, cards: shuffle(cards, r), cfg: lv };
  }

  // 검증: 문제 목록(빈 배열이면 통과). 오늘 메뉴와 사진·이름이 반드시 일치해야 한다.
  function validateRound(round, foodCut, photoBase, photoOf) {
    var p = [];
    var seen = {}, names = [];
    round.slots.forEach(function (s) {
      if (!s.name) p.push('빈 이름 칸 ' + s.key);
      if (seen[s.key]) p.push('칸 중복 ' + s.key); seen[s.key] = 1; names.push(s.name);
    });
    var todayCards = round.cards.filter(function (c) { return c.today; });
    if (todayCards.length !== round.slots.length) p.push('오늘 카드 수(' + todayCards.length + ')와 칸 수(' + round.slots.length + ')가 다름');
    var a = todayCards.map(function (c) { return c.name; }).sort().join('|'), b = names.slice().sort().join('|');
    if (a !== b) p.push('오늘 카드 이름과 칸 이름이 다름');
    var ids = {};
    round.cards.forEach(function (c) {
      if (ids[c.id]) p.push('카드 id 중복 ' + c.id); ids[c.id] = 1;
      if (c.photo) {
        if (!(photoOf ? photoOf(c.name) : foodCut[c.name])) p.push('사진 목록에 없는 이름에 사진 연결: ' + c.name);
        if (c.photo !== (photoOf ? photoOf(c.name) : photoPath(c.name, photoBase))) p.push('사진 경로가 이름과 다름: ' + c.name);
      } else if (!c.today) p.push('사진 없는 헷갈리는 카드: ' + c.name);
      if (!c.today && names.some(function (n) { return similar(n, c.name); })) p.push('헷갈리는 카드가 오늘 메뉴와 같거나 비슷함: ' + c.name);
    });
    round.slots.forEach(function (s) {
      var c = todayCards.find(function (x) { return x.name === s.name; });
      if (!c) p.push('칸에 맞는 카드가 없음: ' + s.name);
      else if (c.photo !== s.photo) p.push('칸 정답 사진과 카드 사진이 다름: ' + s.name);
      var want = round.cfg.sample;
      if (want && s.photo) {
        if (!s.sample) p.push('견본이 없음: ' + s.name);
        else if (!c || s.sample.src !== c.photo) p.push('견본 사진이 정답 사진과 다름: ' + s.name);
        else if (s.sample.mode !== want) p.push('견본 종류(컬러/흑백)가 단계와 다름: ' + s.name);
      }
      if (!want && s.sample) p.push('견본이 없어야 하는 단계에 견본이 있음: ' + s.name);
      if (want === 'bw' && !s.photo && !s.forceLabel) p.push('사진 없는 메뉴인데 흑백 견본도 이름표도 없음: ' + s.name);
      if (round.cfg.labels === false && !s.photo && !s.forceLabel) p.push('이름표 없는 단계에서 사진 없는 칸에 안내가 없음: ' + s.name);
    });
    return p;
  }

  // 가짜 데이터(?mock): 샌드박스·시연용. kind: '', 'nophoto', 'none'
  var MOCK_DDISH = ['흑미밥', '콩비지찌개', '임연수카레구이', '삼색나물무침', '배추김치', '메론'];
  function mockDay(ymd, kind) {
    if (kind === 'none' || isWeekend(ymd)) return null;
    var items = MOCK_DDISH.slice();
    if (kind === 'nophoto') items[3] = '새로나온쌈장무침';
    var c = classify(items);
    return { ymd: ymd, rice: c.rice, soup: c.soup, small: c.small };
  }

  // ---------- 따라 쓰기(2026-12) ----------
  // 설정: localStorage 'jm-tray.trace' = {"1":false,"2":false,"3":true,"4":false} (단계별 켬/끔, 기본은 3단계만 켬)
  var TRACE_KEY = 'jm-tray.trace';
  var TRACE_DEFAULT = { 1: false, 2: false, 3: true, 4: false };
  function parseTrace(str) {
    var o = { 1: TRACE_DEFAULT[1], 2: TRACE_DEFAULT[2], 3: TRACE_DEFAULT[3], 4: TRACE_DEFAULT[4] }, j = null;
    try { j = JSON.parse(str); } catch (e) { j = null; }
    if (j && typeof j === 'object' && !Array.isArray(j)) [1, 2, 3, 4].forEach(function (k) { if (typeof j[k] === 'boolean') o[k] = j[k]; });
    return o;
  }
  function setTrace(map, level, on) {
    var o = parseTrace(JSON.stringify(map || {}));
    if (o.hasOwnProperty(level)) o[level] = !!on;
    return o;
  }
  // ---------- 이름 줄 나누기(낱말 묶음 단위, 2026-12) ----------
  // 두 줄 이상으로 보여 줄 때 낱말 가운데서 끊기지 않도록(임연수카/레구이 ✗ → 임연수/카레구이 ✓) 낱말 묶음(음식 종류·재료·꾸밈말 목록)과
  // 띄어쓰기 자리에서만 끊는다. 목록에 없는 글자는 이어 붙여 한 덩어리(모르는 낱말도 안 쪼갬). 6글자 넘는 한 덩어리만 글자 수로 나눔.
  var WORDS = ('밥 죽 국 탕 찌개 전골 볶음밥 덮밥 비빔밥 볶음 무침 나물 생채 겉절이 김치 깍두기 섞박지 조림 장조림 찜 구이 튀김 부침 전 샐러드 스튜 카레 카레라이스 하이라이스 스프 수프 우동 국수 소면 면 파스타 스파게티 라멘 막국수 떡볶이 떡볶음 탕수육 돈까스 돈가스 까스 스테이크 함박스테이크 햄버거 버거 샌드위치 토스트 김밥 주먹밥 초밥 유부초밥 만두 순대 장아찌 쌈 쌈장 과일 주스 쥬스 요구르트 요거트 케이크 케익 빵 말이 계란말이 산적 꼬치 강정 냉채 초무침 초회 초절임 피클 젤리 아이스크림 도넛 너겟 맛탕 불고기 주물럭 갈비 떡갈비 닭갈비 샤브샤브 수제비 칼국수 찹스테이크 오믈렛 스크램블에그 에그 육전 화채 라떼 슈 칩 바 볼 프라이 튀김 후라이드 커틀릿 ' +
   '돼지 돼지고기 돈육 쇠고기 소고기 고기 닭 닭고기 닭다리 닭다리살 닭봉 닭살 가슴살 등심 안심 목살 삼겹살 오리 훈제 생선 고등어 자반 갈치 꽁치 임연수 가자미 동태 명태 삼치 연어 코다리 낙지 오징어 갑오징어 새우 건새우 멸치 잔멸치 꽃게 홍합 바지락 해물 어묵 맛살 꽃맛살 게맛살 두부 순두부 계란 달걀 메추리알 감자 고구마 호박 애호박 가지 버섯 느타리 새송이 표고 양송이 팽이 콩나물 숙주 시금치 아욱 냉이 미역 미역줄기 다시마 김 배추 양배추 무 무말랭이 당근 양파 대파 마늘 마늘쫑 고추 풋고추 브로콜리 브로컬리 오이 토마토 옥수수 콩 팥 보리 현미 흑미 찹쌀 잡곡 수수 귀리 기장 우엉 연근 도라지 더덕 고사리 취나물 깻잎 상추 부추 쑥갓 미나리 파채 무청 시래기 묵 도토리묵 청포묵 당면 떡 곤약 소시지 비엔나 햄 스팸 베이컨 치즈 모짜렐라 크림 버터 마요 간장 고추장 된장 청국장 들깨 참깨 들기름 참기름 깨 매콤 달콤 바삭 얼큰 담백 새콤 시원 얼려 떠먹는 짜먹는 수제 한우 우리밀 일본식 중국식 경상도식 전주식 홍콩식 충무식 직화 통 불 순살 양념 소스 케첩 카레 짜장 짬뽕 치킨 치즈 사과 배 귤 감귤 한라봉 바나나 딸기 포도 수박 참외 메론 멜론 망고 키위 파인애플 오렌지 레몬 요플레 우유 두유 묵은지 총각 단무지 오이지 매실 유자 청 깻 들 참 김가루 미니 모듬 삼색 오색 야채 채소 과일 열대 한입 매운 하얀 흑임자 보리 깨 현미 쑥 봄동 순 부 곡물 통곡물 마요 소보로 후리카케 날치알 명란 명엽채 실곤약 와사비 바게트 베리 블루베리 토마토소스 미트볼 스크램블 회오리감자 양상추 도시락 참치 곤약면 골뱅이 새우젓 얼려먹는 우엉채 실채 츄러스 바베큐 핫타코 쿠스쿠스 삼각 무국 소고기무국 순대 사골 만둣국 비지 콩비지 막걸리 주먹 오징어채 채 젓').split(/\s+/).filter(Boolean);
  var LEX = {}; WORDS.forEach(function (w) { LEX[w] = 1; });
  var MAXW = Math.max.apply(null, WORDS.map(function (w) { return w.length; }));
  function segment(s) {
    var ch = Array.from(s), n = ch.length, best = new Array(n + 1), prev = new Array(n + 1);
    best[0] = 0;
    for (var i = 1; i <= n; i++) {
      best[i] = best[i - 1]; prev[i] = [i - 1, 0];   // 모르는 글자 하나
      for (var l = 1; l <= Math.min(MAXW, i); l++) {
        var w = ch.slice(i - l, i).join('');
        if (LEX[w]) { var sc = best[i - l] + l * l + (l > 1 ? 1 : 0); if (sc > best[i]) { best[i] = sc; prev[i] = [i - l, 1]; } }
      }
    }
    var toks = [], i2 = n;
    while (i2 > 0) { var p = prev[i2]; toks.unshift({ t: ch.slice(p[0], i2).join(''), k: p[1] }); i2 = p[0]; }
    // 모르는 글자는 이어 붙여 한 덩어리, 낱글자 낱말(무·김·파…)은 모르는 덩어리 옆이면 그 덩어리에 붙임
    var out = [];
    toks.forEach(function (x) { out.push({ t: x.t, k: x.k && x.t.length > 1 ? 1 : (x.k ? 2 : 0) }); });
    var merged = [];
    out.forEach(function (x, idx) {
      var last = merged[merged.length - 1];
      if (x.k === 0 && last && last.k === 0) { last.t += x.t; return; }
      merged.push({ t: x.t, k: x.k });
    });
    for (var pass = 0; pass < 4; pass++) {
      var m2 = [];
      merged.forEach(function (x) {
        var last = m2[m2.length - 1];
        if (last && ((x.k === 2 && last.k === 0) || (last.k === 2 && x.k === 0) || (x.k === 0 && last.k === 0))) { last.t += x.t; last.k = 0; return; }
        m2.push({ t: x.t, k: x.k });
      });
      merged = m2;
    }
    return merged.map(function (x) { return x.t; });
  }
  function breakName(name, parts) {
    var s = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
    if (!s) return [''];
    var units = [];
    s.split(' ').forEach(function (w, wi) {
      segment(w).forEach(function (t, ti) {
        var n = Array.from(t).length;
        if (n > 6) {   // 아주 긴 한 덩어리(모르는 낱말)만 글자 수로 고르게 쪼갬
          var k = Math.ceil(n / 6), per = Math.ceil(n / k), cc = Array.from(t);
          for (var q = 0; q < n; q += per) units.push({ t: cc.slice(q, q + per).join(''), sp: wi > 0 && ti === 0 && q === 0, free: q > 0 });
        } else units.push({ t: t, sp: wi > 0 && ti === 0 });
      });
    });
    var m = units.length, len = units.map(function (u) { return Array.from(u.t).length; });
    parts = Math.max(1, Math.min(parts || 2, m));
    // 줄 수 parts 로 나누는 모든 방법 중: 가장 긴 줄이 짧고 → 줄 길이 차가 작고 → 띄어쓰기에서 끊는 쪽
    var bestCut = null;
    (function rec(start, left, cuts) {
      if (left === 1) {
        var all = cuts.concat([m]), ls = [], a = 0;
        all.forEach(function (c) { var t = 0; for (var q = a; q < c; q++) t += len[q]; ls.push(t); a = c; });
        var mx = Math.max.apply(null, ls), mn = Math.min.apply(null, ls), sp = cuts.filter(function (c) { return units[c].sp; }).length, fr = cuts.filter(function (c) { return units[c].free; }).length;
        var k = [mx + fr * 2, mx - mn, -sp];
        if (!bestCut || k[0] < bestCut.k[0] || (k[0] === bestCut.k[0] && (k[1] < bestCut.k[1] || (k[1] === bestCut.k[1] && k[2] < bestCut.k[2])))) bestCut = { k: k, cuts: all };
        return;
      }
      for (var c = start + 1; c <= m - left + 1; c++) rec(c, left - 1, cuts.concat([c]));
    })(0, parts, []);
    var res = [], a2 = 0;
    bestCut.cuts.forEach(function (c) {
      var line = ''; for (var q = a2; q < c; q++) line += (q > a2 && units[q].sp ? ' ' : '') + units[q].t;
      res.push(line); a2 = c;
    });
    return res;
  }
  // 이름을 줄로 나눈다: 6글자까지 한 줄, 12글자까지 두 줄, 그보다 길면 세 줄 — 낱말 묶음·띄어쓰기에서만 끊음(breakName)
  function traceLines(name) {
    var s = String(name == null ? '' : name).replace(/\s+/g, ' ').trim(), n = Array.from(s.replace(/ /g, '')).length;
    if (n <= 6) return [s];
    return breakName(s, n <= 12 ? 2 : 3);
  }
  // 따라 쓰기 판·칸 이름표가 같이 쓰는 배치(가상 단위, 글자 크기 fs=100). 판과 이름표가 같은 viewBox 를 써서, 아이가 쓴 획이 이름표 위에서도 그 자리에 맞는다.
  function traceLayout(name) {
    var fs = 100, cell = fs * 1.12, lineH = fs * 1.3, pad = fs * 0.2;
    var lines = traceLines(name), maxLen = Math.max(1, Math.max.apply(null, lines.map(function (l) { return Array.from(l).length; })));
    var vbW = Math.round(maxLen * cell + pad * 2), vbH = Math.round(lines.length * lineH + pad * 2), cells = [];
    lines.forEach(function (l, i) {
      var ch = Array.from(l), x0 = (vbW - ch.length * cell) / 2, cy = pad + (i + 0.5) * lineH;
      ch.forEach(function (c, j) { cells.push({ ch: c, x: +(x0 + (j + 0.5) * cell).toFixed(1), y: +cy.toFixed(1), w: cell, h: lineH, line: i }); });
    });
    return { name: String(name), lines: lines, fs: fs, vbW: vbW, vbH: vbH, cells: cells, pen: Math.round(fs * 0.12), dash: [fs * 0.07, fs * 0.05], stroke: fs * 0.034 };
  }
  // 펜 굵기 4단계(0 아주 굵게=기본 · 1 굵게 · 2 보통 · 3 가늘게): 글자 칸(가상 단위)에 비례하므로 판 크기가 바뀌어도 비율이 같다.
  // 마지막 선택은 localStorage 'jm-tray.penw'(0~3)에 기억한다.
  var PENW_KEY = 'jm-tray.penw';
  var PEN_WIDTHS = [{ k: 1, n: '아주 굵게' }, { k: 0.72, n: '굵게' }, { k: 0.5, n: '보통' }, { k: 0.3, n: '가늘게' }];
  function parsePenW(str) { var v = parseInt(str, 10); return (String(v) === String(str).trim() && v >= 0 && v < PEN_WIDTHS.length) ? v : 0; }
  function penWidth(L, idx) { var w = PEN_WIDTHS[idx] || PEN_WIDTHS[0]; return +(L.pen * w.k).toFixed(2); }
  // 점선 글씨·칸 안내선 굵기 3단계(0 굵게=예전 굵기 · 1 보통=기본 · 2 가늘게). 마지막 선택은 localStorage 'jm-tray.dotw'(0~2)에 기억한다.
  var DOTW_KEY = 'jm-tray.dotw', DOTW_DEFAULT = 1;
  var DOT_WIDTHS = [{ k: 1, n: '굵게' }, { k: 0.6, n: '보통' }, { k: 0.35, n: '가늘게' }];
  function parseDotW(str) { var v = parseInt(str, 10); return (String(v) === String(str).trim() && v >= 0 && v < DOT_WIDTHS.length) ? v : DOTW_DEFAULT; }
  // 글자 테두리 모양(0 점선=기본 · 1 실선). 굵기 3단계와 따로 기억한다: localStorage 'jm-tray.line'(id)
  var LINE_KEY = 'jm-tray.line', LINES = [{ id: 'dash', n: '점선' }, { id: 'solid', n: '실선' }];
  function parseLine(str) { return str === 'solid' ? 1 : 0; }
  // 점선 글씨 글자체 4가지(0 바른펜=기본). f 는 tray.css 의 @font-face 이름. 마지막 선택은 localStorage 'jm-tray.font'(id)에 기억한다.
  var FONT_KEY = 'jm-tray.font';
  var FONTS = [{ id: 'pen', n: '바른펜', f: 'JM Trace Pen' }, { id: 'gothic', n: '고딕', f: 'JM Trace Gothic' }, { id: 'batang', n: '바탕', f: 'JM Trace Batang' }, { id: 'round', n: '둥근', f: 'Jua' }];
  function parseFont(str) { for (var i = 0; i < FONTS.length; i++) if (FONTS[i].id === str) return i; return 0; }
  // 획 하나 되돌리기: 마지막 획만 뺀 새 목록. 지우개로 나뉜 조각(같은 번호 g)은 한 획이므로 같이 뺀다.
  function undoStroke(strokes) {
    var a = (strokes || []).slice(), last = a.pop();
    while (last && last.g != null && a.length && a[a.length - 1].g === last.g) a.pop();
    return a;
  }
  // 지우개: 반지름 ERASER_R(가상 단위, 글자 크기 100)로 a→b 를 문지른 자리에 닿은 획 부분만 지우고, 남은 부분은 조각으로 나눈 새 목록을 돌려준다.
  // 닿은 획이 없으면 받은 목록을 그대로 돌려준다(다시 그릴 필요가 없다는 뜻). 원본 획은 바꾸지 않는다.
  var ERASER_R = 13;
  function segDist(p, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    var t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  function densePts(pts) {   // 빨리 그은 획은 점 사이가 멀어서, 3단위보다 촘촘하게 채운 뒤 자른다
    var out = [pts[0]];
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
      for (var k = 1; k < n; k++) out.push([+(a[0] + (b[0] - a[0]) * k / n).toFixed(1), +(a[1] + (b[1] - a[1]) * k / n).toFixed(1)]);
      out.push(b);
    }
    return out;
  }
  function eraseStrokes(strokes, a, b, r) {
    var out = [], changed = false;
    (strokes || []).forEach(function (s) {
      var reach = r + s.w / 2, pts = densePts(s.p);
      if (!pts.some(function (p) { return segDist(p, a, b) < reach; })) { out.push(s); return; }
      changed = true;
      var run = [], flush = function () { if (run.length > 1) out.push({ c: s.c, w: s.w, g: s.g, p: run }); run = []; };
      pts.forEach(function (p) { if (segDist(p, a, b) < reach) flush(); else run.push(p); });
      flush();
    });
    return changed ? out : strokes;
  }
  // 따라 쓰기 차례: 칸 순서대로, 놓았고 아직 안 쓴 칸
  function traceQueue(slotKeys, placed, traced) {
    return slotKeys.filter(function (k) { return placed && placed[k] != null && !(traced && traced[k]); });
  }
  // 획(가상 단위 점 목록) → SVG path. 점 하나는 아주 짧은 선(둥근 끝)으로 점을 찍는다.
  function strokePath(pts) {
    if (!pts || !pts.length) return '';
    var f = function (v) { return (Math.round(v * 10) / 10).toString(); };
    var d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    if (pts.length === 1) return d + 'l0.1 0';
    for (var i = 1; i < pts.length; i++) d += 'L' + f(pts[i][0]) + ' ' + f(pts[i][1]);
    return d;
  }


  // 공통 수준(쉬움·보통·어려움) ↔ 급식판 단계. 쉬움=1(같은 그림), 보통=2(흑백 견본), 어려움=3(이름 보고)→4단계는 어려움 안에서 이어서.
  // 저장: jm.level.tray = { level: 1|2|3, … } (상황판 level-kit 와 같은 모양, 이 앱 안의 독립 구현) · 기존 jm-tray.level(1~4)도 그대로 맞춰 둔다.
  var KIT_KEY = 'jm.level.tray';
  var SIMPLE = [
    { id: 'easy', name: '쉬움', sub: '같은 그림 찾기', step: 1 },
    { id: 'normal', name: '보통', sub: '흑백 그림 보고', step: 2 },
    { id: 'hard', name: '어려움', sub: '이름 보고 놓기', step: 3 }
  ];
  function simpleNum(v) { if (v == null || v === '') return 0; for (var i = 0; i < SIMPLE.length; i++) if (SIMPLE[i].id === v || String(i + 1) === String(v)) return i + 1; return 0; }
  function stepOfSimple(n) { n = simpleNum(n); return n ? SIMPLE[n - 1].step : 0; }
  function simpleOfStep(step) { step = Math.round(+step); return step >= 1 && step <= 3 ? step : step === 4 ? 3 : 0; }
  function readKit(raw) { try { var v = JSON.parse(raw || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function writeKit(raw, n) { var r = readKit(raw); r.level = n; return JSON.stringify(r); }   // days 등 다른 칸은 그대로 둔다

  return { KIT_KEY: KIT_KEY, SIMPLE: SIMPLE, simpleNum: simpleNum, stepOfSimple: stepOfSimple, simpleOfStep: simpleOfStep, readKit: readKit, writeKit: writeKit, W: W, H: H, SLOTS: SLOTS, ZONES: ZONES, CROP_Y: CROP_Y, STAGE_H: STAGE_H, SLOT_ORDER: SLOT_ORDER, LEVELS: LEVELS, NEIS: NEIS,
    TRACE_KEY: TRACE_KEY, TRACE_DEFAULT: TRACE_DEFAULT, parseTrace: parseTrace, setTrace: setTrace, traceLines: traceLines, breakName: breakName, segment: segment, traceLayout: traceLayout, traceQueue: traceQueue, strokePath: strokePath,
    PENW_KEY: PENW_KEY, PEN_WIDTHS: PEN_WIDTHS, parsePenW: parsePenW, penWidth: penWidth,
    DOTW_KEY: DOTW_KEY, DOT_WIDTHS: DOT_WIDTHS, parseDotW: parseDotW, LINE_KEY: LINE_KEY, LINES: LINES, parseLine: parseLine, FONT_KEY: FONT_KEY, FONTS: FONTS, parseFont: parseFont, undoStroke: undoStroke, ERASER_R: ERASER_R, eraseStrokes: eraseStrokes,
    clean: clean, classify: classify, slotsOf: slotsOf, parseNeis: parseNeis, photoPath: photoPath, resolvePhoto: resolvePhoto, ymdOf: ymdOf, toDate: toDate, addDays: addDays,
    isWeekend: isWeekend, rng: rng, hash: hash, shuffle: shuffle, buildRound: buildRound, validateRound: validateRound, mockDay: mockDay, similar: similar, MOCK_DDISH: MOCK_DDISH };
});
