/* 급식판 「낱말 만들기」·「칠판 놀이」 — 순수 로직(브라우저·node 공용). 화면은 board.js, 시험은 test/word-core.test.js.
   글자는 모두 그날 급식 메뉴 이름에서 와요. 이름은 늘 전부 나오고, 「쉬움」에서만 짧은 낱말(수제야채피클 → 피클)로 해요(2026-12-29). 줄 나누기와 같은 낱말 목록(core.js segment)을 써요. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.JMTrayWord = factory(root.JMTrayCore);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  var LV = ['짧은 낱말만', '이름 전부 · 긴 이름은 나눠서', '이름 전부 · 한꺼번에'];   // 쉬움·보통·어려움
  var ACTS = {
    word: [
      { id: 'w1', name: '이름표 붙이기', sub: '그림에 이름표를 붙여요', say: '그림에 맞는 이름표를 끌어다 붙여요.' },
      { id: 'w2', name: '똑같이 놓기', sub: '연한 글자 위에 놓아요', say: '연한 글자와 똑같은 글자를 끌어다 놓아요.', levels: LV },
      { id: 'w3', name: '빠진 글자 찾기', sub: '빈칸을 채워요', say: '빈칸에 들어갈 글자를 찾아 끌어다 놓아요.', levels: ['짧은 낱말 · 빈칸 하나', '이름 전부 · 빈칸 하나', '이름 전부 · 빈칸 둘'] },
      { id: 'w4', name: '글자 모으기', sub: '흩어진 글자를 모아요', say: '글자를 차례대로 모아 낱말을 만들어요.', levels: LV },
      { id: 'w5', name: '골라서 모으기', sub: '섞인 글자에서 골라요', say: '다른 글자도 섞여 있어요. 필요한 글자만 골라 모아요.', levels: LV },
      { id: 'w6', name: '낱말 잇기', sub: '낱말과 낱말을 이어요', say: '짧은 낱말을 이어서 긴 메뉴 이름을 만들어요.' }
    ],
    play: [
      { id: 'p1', name: '문질러 보기', sub: '문질러서 음식을 찾아요', say: '문질러서 숨은 음식을 찾고, 이름을 골라요.', levels: ['이름 2개에서 고르기', '이름 3개에서 고르기', '이름 4개에서 고르기'] },
      { id: 'p2', name: '조각 맞추기', sub: '그림 조각을 제자리에 놓아요', say: '그림 조각을 제자리에 끌어다 놓아요.', levels: ['두 조각', '네 조각', '여섯 조각'] },
      { id: 'p3', name: '짝 찾기', sub: '카드를 두 장씩 뒤집어요', say: '카드를 두 장씩 뒤집어 짝을 찾아요.', levels: ['그림끼리 3쌍', '그림과 이름 4쌍', '그림과 이름 6쌍'] },
      { id: 'p4', name: '인기 투표', sub: '좋아하는 급식에 하트를 붙여요', say: '좋아하는 급식에 하트를 붙여요.' },
      { id: 'p5', name: '내 맘대로 급식판', sub: '먹고 싶은 대로 담아요', say: '먹고 싶은 음식을 골라 마음대로 담아요.' }
    ]
  };
  var ACT_KEY = 'jm-tray.act', PLAYLV_KEY = 'jm-tray.playlv', WORDLV_KEY = 'jm-tray.wordlv';
  function actOf(id) { var g = String(id || '')[0] === 'w' ? 'word' : 'play'; return ACTS[g].filter(function (a) { return a.id === id; })[0] || null; }
  function parseAct(str) {   // 마지막에 한 활동: "w4,p2"
    var o = { word: 'w1', play: 'p1' };
    String(str || '').split(',').forEach(function (id) { if (actOf(id)) o[id[0] === 'w' ? 'word' : 'play'] = id; });
    return o;
  }
  function parsePlayLv(str) { return /^[123]$/.test(String(str)) ? +str : 1; }
  function parseWordLv(str) { return /^[123]$/.test(String(str)) ? +str : 2; }   // 처음에는 보통(이름 전부)

  var len = function (s) { return Array.from(s).length; };
  function hangul(name) { return String(name == null ? '' : name).replace(/[^가-힣]/g, ''); }
  // 낱말 목록(core.js)에 없어서 한 덩어리로 남은 이름을 끝의 음식 낱말에서 한 번 더 나눠요(안동찜닭 → 안동+찜닭). 급식판 이름표 줄 나누기는 그대로예요
  var TAIL = ['찜닭', '쌀밥', '곰탕', '콩밥', '찰밥', '피자', '송편', '꿀떡', '찐빵', '소바'];
  function seg(s) {
    var out = [];
    C.segment(s).forEach(function (t) {
      var w = TAIL.filter(function (x) { return len(t) >= len(x) + 2 && t.slice(-x.length) === x; })[0];
      if (w) out.push(t.slice(0, -w.length), w); else out.push(t);
    });
    return out;
  }
  // 혼자서는 어떤 음식인지 알기 어려운 말(조리법 등): 4글자 안에서 앞 낱말과 붙여요(두부+조림 → 두부조림)
  var HOW = {}; '볶음 무침 구이 조림 장조림 찜 튀김 부침 전 국 탕 찌개 전골 밥 죽 면 떡 묵 채 장 슈 바 볼 칩 나물 생채 초무침 겉절이 말이 쌈 냉채 초회 초절임 산적 꼬치 강정 과일 소스 야채 채소'.split(' ').forEach(function (w) { HOW[w] = 1; });
  // 메뉴 이름에서 만들 낱말 하나(2~6글자). 없으면 ''(한 글자 메뉴 등)
  function coreWord(name) {
    var s = hangul(name), n = len(s);
    if (n < 2) return '';
    if (n <= 3) return s;
    var sg = seg(s), i = sg.length - 1, w = sg[i];
    if (HOW[w] || len(w) === 1) {
      var max = len(w) === 1 ? 6 : 4;   // 국·밥처럼 한 글자면 앞 낱말을 꼭 붙여요
      while (i > 0 && len(sg[i - 1] + w) <= 4 && (len(sg[i - 1]) > 1 || i === 1 || sg[i - 1] === '닭' || len(w) === 1)) w = sg[--i] + w;   // 앞이 한 글자면(애호박새우/살/볶음) 이름 맨 앞일 때만
      if (len(w) === 1 && i > 0 && len(sg[i - 1] + w) <= max) w = sg[--i] + w;
    }
    if (len(w) >= 2 && len(w) <= 6) return w;
    return n <= 6 ? s : '';
  }
  // 메뉴 이름을 이어 붙일 낱말들(2~4덩어리). 나눌 수 없으면 null
  function chunks(name) {
    var a = seg(hangul(name));
    for (var i = 0; i < a.length && a.length > 2; i++) if (len(a[i]) === 1) {   // 한 글자 조각은 이웃과 붙여요(마지막 국·밥은 그대로)
      if (i < a.length - 1) { a[i + 1] = a[i] + a[i + 1]; a.splice(i, 1); i--; }
    }
    while (a.length > 4) { a[0] = a[0] + a[1]; a.splice(1, 1); }
    return a.length >= 2 && a.every(function (x) { return len(x) <= 7; }) ? a : null;
  }
  // 이름을 한 번에 모을 만큼씩(4글자까지) 묶어요: 수제야채피클 → 수제 / 야채피클. 짧은 이름은 통째로
  function groups(name) {
    var s = hangul(name); if (len(s) <= 4) return [s];
    var out = [];
    seg(s).reverse().forEach(function (t) {   // 뒤에서부터 묶어야 음식 이름이 안 갈라져요(분모자 / 순살 / 안동찜닭)
      if (out.length && (len(t + out[0]) <= 4 || len(t) === 1 || len(out[0]) === 1)) out[0] = t + out[0]; else out.unshift(t);
    });
    return out;
  }
  // 오늘 메뉴(칸 순서) → 낱말 문제 목록. 메뉴는 하나도 빠지지 않아요(한 글자 메뉴도)
  function wordItems(slots) {
    return slots.map(function (s) {
      var full = hangul(s.name);
      return { key: s.key, name: s.name, photo: s.photo, full: full, short: coreWord(s.name) || full, groups: groups(s.name) };
    }).filter(function (x) { return x.full; });
  }
  function wordOf(item, lv) { return lv === 1 ? item.short : item.full; }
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
  // 한 문제: word(만들 낱말), parts(칸마다 정답), given(처음부터 채워진 칸), ghost(연한 글자 보이기),
  //   rounds(차례로 나오는 묶음마다 idx 칸 번호 · tiles 글자 카드). 「보통」은 긴 이름을 묶음마다 나눠서 해요
  function puzzle(step, item, others, r, lv) {
    if (step === 'w6') return { word: item.parts.join(''), parts: item.parts, given: [], ghost: false, rounds: [{ idx: item.parts.map(function (_, i) { return i; }), tiles: mix(item.parts, r) }] };
    var word = wordOf(item, lv), parts = Array.from(word), all = parts.map(function (_, i) { return i; }), given = [], rounds;
    if (step === 'w3') {
      var miss = C.shuffle(all, r).slice(0, lv === 3 && parts.length > 3 ? 2 : 1);
      given = all.filter(function (i) { return miss.indexOf(i) < 0; });
      rounds = [{ idx: all, tiles: C.shuffle(miss.map(function (i) { return parts[i]; }).concat(extraLetters(word, others, 2, r)), r) }];
    } else {
      var at = 0;
      rounds = (lv === 2 ? item.groups : [word]).map(function (g) {
        var L = Array.from(g), idx = L.map(function () { return at++; });
        return { idx: idx, tiles: mix(step === 'w5' ? L.concat(extraLetters(word, others, L.length > 4 ? 2 : 3, r)) : L, r) };
      });
    }
    return { word: word, parts: parts, given: given, ghost: step === 'w2', rounds: rounds };
  }
  // 칸 줄 나누기: 6글자까지 한 줄, 더 길면 낱말 사이에서 두 줄. 줄마다 칸 번호 목록
  function rows(word) {
    var at = 0;
    return (len(word) > 6 ? C.breakName(word, 2) : [word]).map(function (l) { return Array.from(l).map(function () { return at++; }); });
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

  return { ACTS: ACTS, ACT_KEY: ACT_KEY, PLAYLV_KEY: PLAYLV_KEY, WORDLV_KEY: WORDLV_KEY, parseWordLv: parseWordLv, groups: groups, wordOf: wordOf, rows: rows, actOf: actOf, parseAct: parseAct, parsePlayLv: parsePlayLv, hangul: hangul, coreWord: coreWord, chunks: chunks,
    wordItems: wordItems, chunkItems: chunkItems, extraLetters: extraLetters, mix: mix, puzzle: puzzle, PIECES: PIECES, CHOICES: CHOICES, memoryDeck: memoryDeck, winners: winners, josa: josa };
});
