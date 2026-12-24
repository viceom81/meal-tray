/* 급식판 「낱말 만들기」·「칠판 놀이」 — 순수 로직(브라우저·node 공용). 화면은 board.js, 시험은 test/word-core.test.js.
   낱말은 모두 그날 급식 메뉴 이름에서 뽑아요(수제야채피클 → 피클). 줄 나누기와 같은 낱말 목록(core.js segment)을 써요. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.JMTrayWord = factory(root.JMTrayCore);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  var ACTS = {
    word: [
      { id: 'w1', name: '이름표 붙이기', say: '그림에 맞는 이름표를 끌어다 붙여요.' },
      { id: 'w2', name: '똑같이 놓기', say: '연한 글자와 똑같은 글자를 끌어다 놓아요.' },
      { id: 'w3', name: '빠진 글자 찾기', say: '빈칸에 들어갈 글자를 찾아 끌어다 놓아요.' },
      { id: 'w4', name: '글자 모으기', say: '글자를 차례대로 모아 낱말을 만들어요.' },
      { id: 'w5', name: '골라서 모으기', say: '다른 글자도 섞여 있어요. 필요한 글자만 골라 모아요.' },
      { id: 'w6', name: '낱말 잇기', say: '짧은 낱말을 이어서 긴 메뉴 이름을 만들어요.' }
    ],
    play: [
      { id: 'p1', name: '문질러 보기', say: '문질러서 숨은 음식을 찾고, 이름을 골라요.', levels: true },
      { id: 'p2', name: '조각 맞추기', say: '그림 조각을 제자리에 끌어다 놓아요.', levels: true },
      { id: 'p3', name: '짝 찾기', say: '카드를 두 장씩 뒤집어 짝을 찾아요.', levels: true },
      { id: 'p4', name: '인기 투표', say: '좋아하는 급식에 하트를 붙여요.' },
      { id: 'p5', name: '내 맘대로 급식판', say: '먹고 싶은 음식을 골라 마음대로 담아요.' }
    ]
  };
  var ACT_KEY = 'jm-tray.act', PLAYLV_KEY = 'jm-tray.playlv';
  function actOf(id) { var g = String(id || '')[0] === 'w' ? 'word' : 'play'; return ACTS[g].filter(function (a) { return a.id === id; })[0] || null; }
  function parseAct(str) {   // 마지막에 한 활동: "w4,p2"
    var o = { word: 'w1', play: 'p1' };
    String(str || '').split(',').forEach(function (id) { if (actOf(id)) o[id[0] === 'w' ? 'word' : 'play'] = id; });
    return o;
  }
  function parsePlayLv(str) { return /^[123]$/.test(String(str)) ? +str : 1; }

  var len = function (s) { return Array.from(s).length; };
  function hangul(name) { return String(name == null ? '' : name).replace(/[^가-힣]/g, ''); }
  // 혼자서는 어떤 음식인지 알기 어려운 말(조리법 등): 4글자 안에서 앞 낱말과 붙여요(두부+조림 → 두부조림)
  var HOW = {}; '볶음 무침 구이 조림 장조림 찜 튀김 부침 전 국 탕 찌개 전골 밥 죽 면 떡 묵 채 장 슈 바 볼 칩 나물 생채 초무침 겉절이 말이 쌈 냉채 초회 초절임 산적 꼬치 강정 과일 소스 야채 채소'.split(' ').forEach(function (w) { HOW[w] = 1; });
  // 메뉴 이름에서 만들 낱말 하나(2~6글자). 없으면 ''(한 글자 메뉴 등)
  function coreWord(name) {
    var s = hangul(name), n = len(s);
    if (n < 2) return '';
    if (n <= 3) return s;
    var seg = C.segment(s), i = seg.length - 1, w = seg[i];
    if (HOW[w] || len(w) === 1) {
      var max = len(w) === 1 ? 6 : 4;   // 국·밥처럼 한 글자면 앞 낱말을 꼭 붙여요
      while (i > 0 && len(seg[i - 1] + w) <= 4 && (len(seg[i - 1]) > 1 || i === 1 || seg[i - 1] === '닭' || len(w) === 1)) w = seg[--i] + w;   // 앞이 한 글자면(애호박새우/살/볶음) 이름 맨 앞일 때만
      if (len(w) === 1 && i > 0 && len(seg[i - 1] + w) <= max) w = seg[--i] + w;
    }
    if (len(w) >= 2 && len(w) <= 6) return w;
    return n <= 6 ? s : '';
  }
  // 메뉴 이름을 이어 붙일 낱말들(2~4덩어리). 나눌 수 없으면 null
  function chunks(name) {
    var a = C.segment(hangul(name)).slice();
    for (var i = 0; i < a.length && a.length > 2; i++) if (len(a[i]) === 1) {   // 한 글자 조각은 이웃과 붙여요(마지막 국·밥은 그대로)
      if (i < a.length - 1) { a[i + 1] = a[i] + a[i + 1]; a.splice(i, 1); i--; }
    }
    while (a.length > 4) { a[0] = a[0] + a[1]; a.splice(1, 1); }
    return a.length >= 2 && a.every(function (x) { return len(x) <= 7; }) ? a : null;
  }
  // 오늘 메뉴(칸 순서) → 낱말 문제 목록. 같은 낱말은 한 번만(두 번째는 짧은 이름이면 전체 이름으로)
  function wordItems(slots) {
    var seen = {}, out = [];
    slots.forEach(function (s) {
      var full = hangul(s.name), w = coreWord(s.name);
      if (w && seen[w]) w = len(full) <= 6 && !seen[full] ? full : '';
      if (!w) return; seen[w] = 1;
      out.push({ key: s.key, name: s.name, photo: s.photo, word: w, before: full.slice(0, full.length - w.length) });
    });
    return out;
  }
  function chunkItems(slots) {
    return slots.map(function (s) { return { key: s.key, name: s.name, photo: s.photo, parts: chunks(s.name) }; }).filter(function (x) { return x.parts; });
  }
  var SPARE = Array.from('가나무바소리고두마주');
  // 섞을 다른 글자: 오늘 다른 메뉴의 글자 먼저, 모자라면 쉬운 글자. 낱말에 있는 글자는 절대 안 섞어요
  function extraLetters(word, others, count, r) {
    var ban = {}, out = []; Array.from(word).forEach(function (c) { ban[c] = 1; });
    var pool = C.shuffle(Array.from(others.join('')), r).concat(C.shuffle(SPARE, r));
    pool.forEach(function (c) { if (out.length < count && !ban[c]) { ban[c] = 1; out.push(c); } });
    return out;
  }
  // 차례가 맞지 않게 섞기(정답 순서 그대로 놓이면 순서를 생각하지 않아도 되니까요)
  function mix(arr, r) {
    var a = arr;
    for (var i = 0; i < 8; i++) { a = C.shuffle(arr, r); if (a.join('|') !== arr.join('|')) return a; }
    return arr.slice().reverse();
  }
  // 한 문제: parts(칸마다 정답), given(처음부터 채워진 칸), ghost(연한 글자 보이기), tiles(글자 카드)
  function puzzle(step, item, others, r) {
    var parts = step === 'w6' ? item.parts : Array.from(item.word), given = [], tiles;
    if (step === 'w3') {
      var miss = Math.floor(r() * parts.length);
      given = parts.map(function (_, i) { return i; }).filter(function (i) { return i !== miss; });
      tiles = C.shuffle([parts[miss]].concat(extraLetters(item.word, others, 2, r)), r);
    } else if (step === 'w5') tiles = mix(parts.concat(extraLetters(item.word, others, parts.length > 4 ? 2 : 3, r)), r);
    else tiles = mix(parts, r);
    return { parts: parts, given: given, ghost: step === 'w2', tiles: tiles };
  }
  var PIECES = { 1: [2, 1], 2: [2, 2], 3: [3, 2] };        // 조각 맞추기: 가로 × 세로
  var CHOICES = { 1: 2, 2: 3, 3: 4 };                      // 문질러 보기: 보기 수
  // 짝 찾기 카드: 쉬움 그림-그림 3쌍 · 보통 그림-이름 4쌍 · 어려움 그림-이름 6쌍(메뉴가 모자라면 있는 만큼)
  function memoryDeck(items, lv, r) {
    var want = { 1: 3, 2: 4, 3: 6 }[lv], use = C.shuffle(items, r).slice(0, want), deck = [];
    use.forEach(function (it, i) { deck.push({ pair: i, face: 'pic', item: it }, { pair: i, face: lv === 1 ? 'pic' : 'name', item: it }); });
    return C.shuffle(deck, r);
  }
  // 투표 1등(여럿이면 모두, 한 표도 없으면 빈 목록)
  function winners(votes) { var m = Math.max.apply(null, [0].concat(votes)); return m ? votes.map(function (v, i) { return v === m ? i : -1; }).filter(function (i) { return i >= 0; }) : []; }
  // 받침이 있으면 앞의 조사, 없으면 뒤의 조사(으로/로 는 ㄹ 받침도 '로')
  function josa(word, a, b) { var c = String(word).charCodeAt(String(word).length - 1) - 0xAC00, t = c >= 0 && c < 11172 ? c % 28 : 0; return word + (t && !(t === 8 && a === '으로') ? a : b); }

  return { ACTS: ACTS, ACT_KEY: ACT_KEY, PLAYLV_KEY: PLAYLV_KEY, actOf: actOf, parseAct: parseAct, parsePlayLv: parsePlayLv, hangul: hangul, coreWord: coreWord, chunks: chunks,
    wordItems: wordItems, chunkItems: chunkItems, extraLetters: extraLetters, mix: mix, puzzle: puzzle, PIECES: PIECES, CHOICES: CHOICES, memoryDeck: memoryDeck, winners: winners, josa: josa };
});
