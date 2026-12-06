/*
 * hangul-words.js — 「글자 짝꿍」 낱말 데이터 한 곳 + 공급자 인터페이스 (서울정문학교 정문학교 상황판)
 * ------------------------------------------------------------
 * 낱말 = { id, word, n(글자 수), pic(SVG 글 | null), img(그림 파일 경로 | null), tag, levels:['easy'|'normal'|'hard'…] }
 *   · 그림은 정이·무니 결의 둥근 단순 SVG(독자 제작). 그림이 없는 낱말은 글자 하나가 들어간 동그라미 그림으로 대신해요.
 *   · 낱말은 단모음 10개·기본 자음 14개·단순 받침(ㄱㄴㄹㅁㅂㅇ)만. 규칙에 어긋나는 낱말은 목록·공급자에서 자동으로 빠져요(JMHangulLogic.wordProblems).
 *   · 수준별 기본 목록(LISTS)은 여기 한 곳. 쉬움 = 2글자, 보통 = 2~3글자, 어려움 = 받침 낱말(감·곰 1글자 입문) → 3~6글자.
 *
 * 공개 API
 *   JMHangulWords.get(word)            낱말 하나(표에 없어도 규칙에 맞으면 그림 없는 낱말로 돌려줘요, 안 맞으면 null)
 *   JMHangulWords.list({level, tag})   목록(수준 id 'easy'|'normal'|'hard', 없으면 전부)
 *   JMHangulWords.defaults(level)      그 수준의 기본 순서 낱말 글 목록
 *   JMHangulWords.pic(word)            그림 HTML(SVG 글 또는 <img> 또는 글자 동그라미)
 *   JMHangulWords.provider(name, fn)   다른 화면(날씨·급식·시간표)이 자기 낱말을 공급: fn(ctx) → [{word, pic?, img?, tag?}]
 *   JMHangulWords.fromProviders(ctx)   공급자들의 낱말을 모아 {words:[...], rejected:[{word, why}]}
 *   (교사가 낱말을 직접 더하는 화면은 아직 없어요 — 이 인터페이스(provider)만 열어 둬요)
 */
(function (root, factory) {
  var L = typeof module === 'object' && module.exports ? require('./hangul-logic.js') : root.JMHangulLogic;
  var api = factory(L);
  if (typeof module === 'object' && module.exports) module.exports = api; else root.JMHangulWords = api;
})(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';
  /* ===== 그림(목업 그림 재사용, 120×120 SVG) ===== */
  var S='stroke="#5B4636" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
  function sv(l,b){return '<svg viewBox="0 0 120 120" role="img" aria-label="'+l+'">'+b+'</svg>';}
  var PICS={
'아기':sv('아기','<ellipse cx="60" cy="102" rx="27" ry="13" fill="#BFE3F7" '+S+'/><circle cx="32" cy="62" r="7" fill="#FFD9B0" '+S+'/><circle cx="88" cy="62" r="7" fill="#FFD9B0" '+S+'/><circle cx="60" cy="62" r="30" fill="#FFD9B0" '+S+'/><path d="M52 34c2-9 14-9 16 0" fill="none" '+S+'/><circle cx="50" cy="63" r="3.2" fill="#5B4636"/><circle cx="70" cy="63" r="3.2" fill="#5B4636"/><circle cx="43" cy="73" r="5" fill="#FFB3A3"/><circle cx="77" cy="73" r="5" fill="#FFB3A3"/><path d="M54 76q6 6 12 0" fill="none" '+S+'/>'),
'우유':sv('우유','<path d="M38 46L48 26h24l10 20z" fill="#DDF1FC" '+S+'/><rect x="38" y="46" width="44" height="58" rx="6" fill="#fff" '+S+'/><rect x="41" y="62" width="38" height="24" fill="#DDF1FC"/><circle cx="52" cy="73" r="2.8" fill="#5B4636"/><circle cx="68" cy="73" r="2.8" fill="#5B4636"/><path d="M55 79q5 5 10 0" fill="none" '+S+'/><path d="M60 26V14" fill="none" '+S+'/>'),
'오이':sv('오이','<g transform="rotate(-28 60 62)"><rect x="14" y="44" width="92" height="36" rx="18" fill="#5DB35A" '+S+'/><circle cx="38" cy="56" r="2.6" fill="#A9DDA2"/><circle cx="60" cy="68" r="2.6" fill="#A9DDA2"/><circle cx="80" cy="55" r="2.6" fill="#A9DDA2"/><circle cx="94" cy="68" r="2.6" fill="#A9DDA2"/><path d="M106 60q8-2 9-9" fill="none" '+S+'/></g>'),
'나무':sv('나무','<rect x="52" y="70" width="16" height="36" rx="5" fill="#B07A4F" '+S+'/><circle cx="60" cy="42" r="26" fill="#6CC067" '+S+'/><circle cx="36" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="84" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="60" cy="42" r="23.5" fill="#6CC067"/><circle cx="36" cy="62" r="17.5" fill="#6CC067"/><circle cx="84" cy="62" r="17.5" fill="#6CC067"/><rect x="40" y="52" width="40" height="22" fill="#6CC067"/><circle cx="52" cy="38" r="4" fill="#F0805F"/><circle cx="72" cy="58" r="4" fill="#F0805F"/><circle cx="38" cy="64" r="4" fill="#F0805F"/>'),
'감':sv('감','<ellipse cx="60" cy="68" rx="36" ry="31" fill="#F7933A" '+S+'/><path d="M60 40L46 50l14-4 14 4zM30 52l16-2-8 10zM90 52l-16-2 8 10z" fill="#5DB35A" '+S+'/><path d="M60 38V24" fill="none" stroke="#7A5A3A" stroke-width="6"/><circle cx="48" cy="70" r="3" fill="#5B4636"/><circle cx="72" cy="70" r="3" fill="#5B4636"/><path d="M54 78q6 5 12 0" fill="none" '+S+'/><circle cx="41" cy="77" r="4.5" fill="#FFB3A3"/><circle cx="79" cy="77" r="4.5" fill="#FFB3A3"/>'),
'곰':sv('곰','<circle cx="33" cy="36" r="13" fill="#C99A6B" '+S+'/><circle cx="87" cy="36" r="13" fill="#C99A6B" '+S+'/><circle cx="33" cy="36" r="6" fill="#F2CDA6"/><circle cx="87" cy="36" r="6" fill="#F2CDA6"/><circle cx="60" cy="66" r="34" fill="#C99A6B" '+S+'/><ellipse cx="60" cy="79" rx="16" ry="12" fill="#F2CDA6" '+S+'/><ellipse cx="60" cy="73" rx="5.5" ry="4" fill="#5B4636"/><circle cx="46" cy="60" r="3.2" fill="#5B4636"/><circle cx="74" cy="60" r="3.2" fill="#5B4636"/><path d="M54 84q6 5 12 0" fill="none" '+S+'/>'),
'맑음':sv('맑음','<g stroke="#E39A00" stroke-width="6" stroke-linecap="round"><path d="M60 8v12M60 100v12M8 60h12M100 60h12M23 23l9 9M88 88l9 9M97 23l-9 9M32 88l-9 9"/></g><circle cx="60" cy="60" r="28" fill="#FFC83D" '+S+'/><circle cx="50" cy="56" r="3.2" fill="#5B4636"/><circle cx="70" cy="56" r="3.2" fill="#5B4636"/><path d="M52 68q8 7 16 0" fill="none" '+S+'/>'),
'비':sv('비','<path d="M34 70a18 18 0 010-36 24 24 0 0146-6 20 20 0 0112 42z" fill="#E4EEF6" '+S+'/><g fill="#4FA8E0" stroke="#21709E" stroke-width="3" stroke-linejoin="round"><path d="M38 82q-6 10 0 14 6-4 0-14z"/><path d="M60 86q-6 10 0 14 6-4 0-14z"/><path d="M82 82q-6 10 0 14 6-4 0-14z"/></g>'),
'바나나':sv('바나나','<path d="M28 30C24 74 54 102 96 92c8-2 10-10 3-12-26 0-44-20-46-50z" fill="#FFD84A" '+S+'/><rect x="26" y="20" width="22" height="14" rx="5" fill="#8A6A3A" '+S+'/>'),
'하마':sv('하마','<circle cx="34" cy="38" r="9" fill="#9FB4D6" '+S+'/><circle cx="86" cy="38" r="9" fill="#9FB4D6" '+S+'/><ellipse cx="60" cy="62" rx="42" ry="34" fill="#9FB4D6" '+S+'/><ellipse cx="60" cy="80" rx="32" ry="20" fill="#C9D8EE" '+S+'/><circle cx="48" cy="78" r="3.6" fill="#5B4636"/><circle cx="72" cy="78" r="3.6" fill="#5B4636"/><circle cx="44" cy="52" r="3.4" fill="#5B4636"/><circle cx="76" cy="52" r="3.4" fill="#5B4636"/><path d="M54 90q6 5 12 0" fill="none" '+S+'/>'),
'고구마':sv('고구마','<g transform="rotate(-22 60 62)"><path d="M12 64C12 44 38 40 62 44c28 4 46 6 44 20-2 14-30 22-56 18C30 78 12 78 12 64z" fill="#B5527A" '+S+'/><path d="M30 56q10-4 20 0M62 54q10-3 20 2M44 70q8 3 18 0" fill="none" stroke="#E8A0BE" stroke-width="3" stroke-linecap="round"/><path d="M106 64q8 0 10 6" fill="none" '+S+'/></g>'),
'오이지':sv('오이지','<rect x="34" y="18" width="52" height="14" rx="6" fill="#B4452A" '+S+'/><path d="M30 38h60v52q0 16-16 16H46q-16 0-16-16z" fill="#E4F2F7" '+S+'/><circle cx="50" cy="60" r="12" fill="#7CC878" '+S+'/><circle cx="50" cy="60" r="5" fill="#C9ECC4"/><circle cx="72" cy="72" r="12" fill="#7CC878" '+S+'/><circle cx="72" cy="72" r="5" fill="#C9ECC4"/><circle cx="52" cy="88" r="9" fill="#7CC878" '+S+'/><circle cx="52" cy="88" r="3.5" fill="#C9ECC4"/>'),
'자전거':sv('자전거','<circle cx="28" cy="82" r="22" fill="#fff" '+S+'/><circle cx="92" cy="82" r="22" fill="#fff" '+S+'/><path d="M28 82L52 50h28L92 82M52 50l14 32H28M80 50l-4-14" fill="none" stroke="#F0805F" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M44 44h16M70 34h16" fill="none" '+S+'/><circle cx="66" cy="82" r="4" fill="#5B4636"/>'),
'토마토':sv('토마토','<circle cx="60" cy="68" r="38" fill="#EE5B4B" '+S+'/><path d="M60 34L48 42l12-2 12 2zM38 42l14 2-8 8zM82 42l-14 2 8 8z" fill="#5DB35A" '+S+'/><path d="M60 34V22" fill="none" stroke="#7A5A3A" stroke-width="6" stroke-linecap="round"/><path d="M44 66q-2 8 3 14" fill="none" stroke="#FFB0A5" stroke-width="5" stroke-linecap="round"/>'),
'아버지':sv('아버지','<path d="M24 112c0-18 16-26 36-26s36 8 36 26z" fill="#6D8FB8" '+S+'/><path d="M52 88l8 16 8-16z" fill="#fff" '+S+'/><path d="M60 92l-3 10 3 6 3-6z" fill="#F0805F"/><circle cx="60" cy="52" r="28" fill="#FFD9B0" '+S+'/><path d="M32 50c-2-22 14-30 28-30s30 8 28 30c-6-10-16-14-28-14s-22 4-28 14z" fill="#5B4636" '+S+'/><circle cx="50" cy="56" r="3" fill="#5B4636"/><circle cx="70" cy="56" r="3" fill="#5B4636"/><path d="M52 68q8 7 16 0" fill="none" '+S+'/>'),
'도라지':sv('도라지','<path d="M60 70V108" fill="none" stroke="#5DB35A" stroke-width="6" stroke-linecap="round"/><path d="M60 94q22-4 30-18" fill="none" stroke="#5DB35A" stroke-width="5" stroke-linecap="round"/><path d="M60 14l14 20 24 2-16 18 6 24-28-10-28 10 6-24L22 36l24-2z" fill="#9A7BD6" '+S+'/><circle cx="60" cy="52" r="9" fill="#FFE27A" '+S+'/>'),
'호루라기':sv('호루라기','<rect x="12" y="52" width="48" height="24" rx="8" fill="#FFB800" '+S+'/><circle cx="76" cy="68" r="30" fill="#FFD84A" '+S+'/><circle cx="76" cy="68" r="10" fill="#fff" '+S+'/><circle cx="76" cy="26" r="9" fill="none" '+S+'/><path d="M76 35v7" fill="none" '+S+'/><path d="M26 58h20" fill="none" stroke="#8A5A00" stroke-width="3" stroke-linecap="round"/>'),
'하모니카':sv('하모니카','<rect x="10" y="38" width="100" height="46" rx="10" fill="#C9D2DC" '+S+'/><rect x="10" y="38" width="100" height="14" rx="8" fill="#F0805F" '+S+'/><g fill="#fff" stroke="#5B4636" stroke-width="2.6"><rect x="20" y="62" width="10" height="14" rx="3"/><rect x="34" y="62" width="10" height="14" rx="3"/><rect x="48" y="62" width="10" height="14" rx="3"/><rect x="62" y="62" width="10" height="14" rx="3"/><rect x="76" y="62" width="10" height="14" rx="3"/><rect x="90" y="62" width="10" height="14" rx="3"/></g>'),
'아이스크림':sv('아이스크림','<path d="M36 64h48L60 112z" fill="#E9B872" '+S+'/><path d="M46 78l14 18M60 70l8 18M74 78L60 96" fill="none" stroke="#B98A4A" stroke-width="2.4" stroke-linecap="round"/><circle cx="60" cy="52" r="26" fill="#FFC3D5" '+S+'/><circle cx="60" cy="30" r="18" fill="#BFEBD2" '+S+'/><circle cx="60" cy="14" r="6" fill="#EE5B4B" '+S+'/>'),
'도토리나무':sv('도토리나무','<rect x="52" y="70" width="16" height="36" rx="5" fill="#B07A4F" '+S+'/><circle cx="60" cy="42" r="26" fill="#6CC067" '+S+'/><circle cx="36" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="84" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="60" cy="42" r="23.5" fill="#6CC067"/><circle cx="36" cy="62" r="17.5" fill="#6CC067"/><circle cx="84" cy="62" r="17.5" fill="#6CC067"/><rect x="40" y="52" width="40" height="22" fill="#6CC067"/><g fill="#B07A4F" stroke="#5B4636" stroke-width="2.4"><ellipse cx="50" cy="40" rx="5.5" ry="7"/><ellipse cx="73" cy="58" rx="5.5" ry="7"/><ellipse cx="36" cy="64" rx="5.5" ry="7"/></g><g fill="#7A5A3A"><rect x="44.5" y="32" width="11" height="5" rx="2.5"/><rect x="67.5" y="50" width="11" height="5" rx="2.5"/><rect x="30.5" y="56" width="11" height="5" rx="2.5"/></g>'),
'자동차':sv('자동차','<path d="M14 80V66q0-8 8-10l14-4 12-16h28l14 16 14 4q8 2 8 10v14z" fill="#4FA8E0" '+S+'/><path d="M46 38h14v14H40zM66 38h8l10 14H66z" fill="#DDF1FC" '+S+'/><circle cx="36" cy="84" r="14" fill="#5B4636" '+S+'/><circle cx="36" cy="84" r="5" fill="#C9D2DC"/><circle cx="86" cy="84" r="14" fill="#5B4636" '+S+'/><circle cx="86" cy="84" r="5" fill="#C9D2DC"/>')
  };

  PICS['아이스크림콘']=PICS['아이스크림'].replace('aria-label="아이스크림"','aria-label="아이스크림콘"');

  /* ===== 수준별 기본 목록(순서가 곧 차례) ===== */
  var LISTS = {
    easy: ['아기', '우유', '오이', '나무', '하마'],
    normal: ['아기', '우유', '나무', '고구마', '오이지', '토마토', '바나나', '도라지', '아버지'],
    hard: ['감', '곰', '자전거', '자동차', '호루라기', '아이스크림', '하모니카', '도토리나무', '아이스크림콘']
  };
  var TAGS = { '아기': '사람', '아버지': '사람', '우유': '먹을 것', '오이': '먹을 것', '오이지': '먹을 것', '고구마': '먹을 것', '토마토': '먹을 것', '바나나': '먹을 것', '감': '먹을 것', '도라지': '먹을 것',
    '아이스크림': '먹을 것', '아이스크림콘': '먹을 것', '나무': '자연', '도토리나무': '자연', '하마': '동물', '곰': '동물', '자전거': '탈것', '자동차': '탈것', '호루라기': '물건', '하모니카': '물건' };
  var extra = {};   // provider 로 들어온 낱말(이름 → 낱말)
  var providers = {};

  function levelsOf(w) { return ['easy', 'normal', 'hard'].filter(function (id) { return LISTS[id].indexOf(w) >= 0 || L.fitsLevel(id, w) && !PICS[w]; }); }
  function make(w, o) {
    o = o || {};
    return { id: 'w-' + w, word: w, n: w.length, pic: o.pic || PICS[w] || null, img: o.img || null, tag: o.tag || TAGS[w] || '', levels: levelsOf(w).filter(function (id) { return L.fitsLevel(id, w); }), hasFinal: L.hasFinal(w) };
  }
  var TABLE = {};
  Object.keys(PICS).forEach(function (w) { if (L.wordOk(w)) TABLE[w] = make(w); });
  Object.keys(LISTS).forEach(function (id) { LISTS[id].forEach(function (w) { if (L.wordOk(w) && !TABLE[w]) TABLE[w] = make(w); }); });
  // 기본 목록에 있는 낱말은 그 수준에 반드시 속해요(감·곰 입문 포함)
  Object.keys(TABLE).forEach(function (w) { Object.keys(LISTS).forEach(function (id) { if (LISTS[id].indexOf(w) >= 0 && TABLE[w].levels.indexOf(id) < 0) TABLE[w].levels.push(id); }); });

  function get(w) {
    if (extra[w]) return extra[w];
    if (TABLE[w]) return TABLE[w];
    return L.wordOk(w) ? make(w) : null;
  }
  function list(o) {
    o = o || {}; var out = [], seen = {};
    function add(e) { if (!e || seen[e.word]) return; if (o.level && e.levels.indexOf(o.level) < 0) return; if (o.tag && e.tag !== o.tag) return; seen[e.word] = 1; out.push(e); }
    if (o.level && LISTS[o.level]) LISTS[o.level].forEach(function (w) { add(get(w)); });
    Object.keys(TABLE).forEach(function (w) { add(TABLE[w]); });
    Object.keys(extra).forEach(function (w) { add(extra[w]); });
    return out;
  }
  function defaults(levelId) { return (LISTS[levelId] || []).filter(L.wordOk); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pic(w) {
    var e = get(w);
    if (e && e.pic) return e.pic;
    if (e && e.img) return '<img src="' + esc(e.img) + '" alt="' + esc(w) + '">';
    return sv(w, '<circle cx="60" cy="60" r="40" fill="#FFE9B8" ' + S + '/><text x="60" y="76" font-size="44" text-anchor="middle" fill="#5B4636">' + esc(String(w).charAt(0)) + '</text>');
  }
  /** 공급자 등록: name 하나에 fn 하나(같은 이름은 바꿔 끼움) */
  function provider(name, fn) { if (typeof name === 'string' && name && typeof fn === 'function') providers[name] = fn; else if (typeof name === 'string' && fn == null) delete providers[name]; }
  function fromProviders(ctx) {
    var words = [], rejected = [], seen = {};
    Object.keys(providers).forEach(function (name) {
      var arr; try { arr = providers[name](ctx || {}) || []; } catch (e) { rejected.push({ word: '(' + name + ')', why: '공급자 오류' }); return; }
      arr.forEach(function (it) {
        var w = typeof it === 'string' ? it : it && it.word, why = L.wordProblems(w);
        if (why.length) { rejected.push({ word: w, why: why[0] }); return; }
        if (seen[w]) return; seen[w] = 1;
        var e = make(w, typeof it === 'object' ? it : {}); e.provider = name; if (typeof it === 'object' && (it.pic || it.img || it.tag)) extra[w] = e;
        words.push(e);
      });
    });
    return { words: words, rejected: rejected };
  }
  return { LISTS: LISTS, PICS: PICS, get: get, list: list, defaults: defaults, pic: pic, provider: provider, fromProviders: fromProviders, providers: function () { return Object.keys(providers); } };
});
