/* 공용 급식 사진 창고 — 메뉴 이름으로 사진 찾기(학교 구분 없음). 브라우저·node 공용, 바깥 호출 없음.
   목록: tray/data/meal-photo-index.json (드라이브 「10. 정문상황판/급식 사진」 index.json 과 같은 내용)
   설계: docs/meal-photo-library.md

   쓰는 법(브라우저)
     JMPhotoLib.load('../tray/data/meal-photo-index.json').then(function (lib) {
       lib.find('포기김치(9)')     // → { name:'배추김치', via:'alias', food:'photos_food/배추김치.png', orig:'photos/배추김치.png', photo:{…} }
       lib.url('포기김치', '../')  // → '../photos_food/%EB%B0%B0…png' (없으면 null)
       lib.has('김치')             // → true
     });
   기존 앱(급식판 core.js·상황판 hangul-domains.js·루트 index.html)은 아직 photos_food.json 을 그대로 씁니다.
   이 파일은 「공용 목록을 읽는 함수」만 더한 것이고, 앱에 붙이는 지점은 문서 4장에 있습니다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.JMPhotoLib = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  // 이름 앞에 붙어도 같은 음식인 꾸밈말(지우고 찾음). 「수제」는 메뉴 이름 일부(수제등심돈까스)라서 넣지 않음
  var PREFIX = ['친환경', '유기농', '무농약', '국내산', '국산', '우리밀', '한우', '한돈'];

  /* 메뉴 이름 정리 — weather/js/hangul-logic.js 의 normalizeMenu 와 같은 규칙(그 파일이 있으면 그것을 씀).
     「돼지고기김치볶음밥1.5.6.」「*친환경현미밥」「배추김치(완)9.」 → 괄호 안 글·알레르기 번호·기호·영문·띄어쓰기 제거, 한글만.
     「/」「,」「&」「+」「·」·줄바꿈은 여러 항목. 결과는 늘 배열. */
  function splitMenu(str) {
    var L = root && root.JMHangulLogic;
    if (!L && typeof require === 'function') { try { L = require('../../weather/js/hangul-logic.js'); } catch (e) { L = null; } }
    if (L && typeof L.normalizeMenu === 'function') return L.normalizeMenu(str);
    return fallbackNormalize(str);
  }
  function fallbackNormalize(str) {   // hangul-logic.js 를 못 읽을 때만(같은 규칙의 복사본 — 시험이 같은지 확인)
    if (str == null) return [];
    if (Array.isArray(str)) { var all = []; str.forEach(function (x) { fallbackNormalize(x).forEach(function (w) { if (all.indexOf(w) < 0) all.push(w); }); }); return all; }
    var s = String(str).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;|&gt;|&quot;|&#39;|&nbsp;/g, ' ');
    for (var g = 0; g < 4; g++) s = s.replace(/[(（\[［{〔〈<《【][^()（）\[\]［］{}〔〕〈〉<>《》【】]*[)）\]］}〕〉>》】]/g, ' ');
    s = s.replace(/[(（\[［{〔〈《【].*$/gm, ' ');
    var out = [];
    s.split(/[\n\r\/,，、&＆+＋·・|;]+/).forEach(function (part) { var w = part.replace(/[^가-힣]/g, ''); if (w && out.indexOf(w) < 0) out.push(w); });
    return out;
  }
  /** 창고 열쇠: 정리한 첫 항목 + 앞 꾸밈말 제거. 「*친환경현미밥」 → 「현미밥」 */
  function keyOf(str) {
    var w = splitMenu(str)[0] || '';
    for (var guard = 0; guard < 3; guard++) {
      var hit = PREFIX.find(function (p) { return w.length > p.length && w.indexOf(p) === 0; });
      if (!hit) break; w = w.slice(hit.length);
    }
    return w;
  }

  /** 목록(JSON) → 찾기 도구 */
  function create(index) {
    index = index || {};
    var menus = index.menus || {}, aliasMap = {};
    // 별칭: 위쪽 표(aliases: {별칭: 대표이름}) + 메뉴마다 적은 aliases 배열
    Object.keys(index.aliases || {}).forEach(function (a) { aliasMap[keyOf(a)] = keyOf(index.aliases[a]); });
    Object.keys(menus).forEach(function (n) { (menus[n].aliases || []).forEach(function (a) { aliasMap[keyOf(a)] = n; }); });

    function mainPhoto(name) {
      var m = menus[name]; if (!m || !m.photos || !m.photos.length) return null;
      var ok = m.photos.filter(function (p) { return (p.status || 'ok') === 'ok'; });
      return ok.find(function (p) { return p.main; }) || ok[0] || null;   // 후보(candidate)·검토 필요(needs_review)는 대표로 안 씀
    }
    /** 메뉴 이름(나이스 원문도 됨) → {name, via:'exact'|'alias', photo, food, orig} 또는 null */
    function find(raw) {
      var k = keyOf(raw); if (!k) return null;
      var name = null, via = null;
      if (menus[k] && mainPhoto(k)) { name = k; via = 'exact'; }
      else if (aliasMap[k] && menus[aliasMap[k]] && mainPhoto(aliasMap[k])) { name = aliasMap[k]; via = 'alias'; }
      if (!name) return null;
      var p = mainPhoto(name), repo = p.repo || {};
      return { name: name, key: k, via: via, photo: p, food: repo.food || null, orig: repo.orig || null };
    }
    /** 화면에 쓸 주소(음식만 오린 사진 우선, 없으면 원본). base = 저장소 뿌리까지의 상대 경로(예: '../') */
    function url(raw, base) {
      var f = find(raw); if (!f) return null;
      var p = f.food || f.orig; if (!p) return null;
      var i = p.lastIndexOf('/');
      return (base == null ? '' : base) + p.slice(0, i + 1) + encodeURIComponent(p.slice(i + 1).replace(/\.[^.]+$/, '')) + p.slice(p.lastIndexOf('.'));
    }
    function has(raw) { return !!find(raw); }
    /** 기존 앱 형식 {메뉴이름:true} — 별칭도 열쇠로 넣어 줌(사진 파일 이름은 find(...).name) */
    function nameSet() {
      var s = {};
      Object.keys(menus).forEach(function (n) { if (mainPhoto(n)) s[n] = true; });
      Object.keys(aliasMap).forEach(function (a) { if (s[aliasMap[a]]) s[a] = true; });
      return s;
    }
    function names() { return Object.keys(menus).filter(function (n) { return !!mainPhoto(n); }).sort(); }
    return { find: find, url: url, has: has, nameSet: nameSet, names: names, mainPhoto: mainPhoto, keyOf: keyOf, index: index };
  }

  /** 목록 형식 점검 — 문제 목록(빈 배열이면 통과) */
  function validate(index) {
    var p = [];
    if (!index || typeof index !== 'object') return ['목록이 객체가 아님'];
    if (index.version !== 1) p.push('version 은 1');
    if (!index.menus || typeof index.menus !== 'object') return p.concat('menus 없음');
    var srcs = index.sources || {};
    Object.keys(index.menus).forEach(function (n) {
      var m = index.menus[n];
      if (keyOf(n) !== n) p.push('메뉴 이름이 정리 규칙과 다름: ' + n + ' → ' + keyOf(n));
      if (!Array.isArray(m.photos) || !m.photos.length) { p.push('사진 없음: ' + n); return; }
      var mains = m.photos.filter(function (x) { return x.main; });
      if (mains.length !== 1) p.push('대표 사진은 1장이어야 함: ' + n + ' (' + mains.length + ')');
      m.photos.forEach(function (x) {
        if (!srcs[x.source]) p.push('모르는 출처: ' + n + ' ' + x.source);
        if (['ok', 'candidate', 'needs_review'].indexOf(x.status || 'ok') < 0) p.push('status 값: ' + n);
        if (x.main && (x.status || 'ok') !== 'ok') p.push('후보·검토 사진은 대표가 될 수 없음: ' + n);
        if (['ai', 'photo'].indexOf(x.generated) < 0) p.push('generated 는 ai|photo: ' + n);
        if (!x.drive && !(x.repo && x.repo.orig)) p.push('드라이브·저장소 어디에도 없음: ' + n);
      });
    });
    Object.keys(index.aliases || {}).forEach(function (a) {
      var t = index.aliases[a];
      if (!index.menus[t]) p.push('별칭이 없는 메뉴를 가리킴: ' + a + ' → ' + t);
      if (index.menus[keyOf(a)]) p.push('별칭이 진짜 메뉴 이름과 겹침: ' + a);
    });
    return p;
  }

  function load(src) {
    var f = root && root.fetch;
    if (!f) return Promise.resolve(create({}));
    return f(src, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(create);
  }

  return { create: create, load: load, validate: validate, keyOf: keyOf, splitMenu: splitMenu, fallbackNormalize: fallbackNormalize, PREFIX: PREFIX };
});
