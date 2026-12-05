/*
 * wind-logic.js — 「바람 공부」 순수 계산 (서울정문학교 정문학교 상황판) · 화면·DOM 없이 node 로 시험해요
 * ------------------------------------------------------------
 * 바람 낱말 단계의 경계(풍속 m/s)와 퀴즈 문항·학습지 정답은 이 파일 한 곳에서만 정해요.
 *   - 화면: js/wind-activity.js (활동·퀴즈) · 그림: js/wind-art.js · 학습지: worksheet/wind-sheets.*
 *   - 경계 근거: docs/wind-activity.md (기상청 풍속 구간 + 체감 설명)
 *
 * 공개: window.JMWindLogic = { BANDS, SEVERE_MIN, RANGE_MAX, bandOf, info, fmtMs, readWind, make, buildQuiz, judge, starsFor,
 *   SHEET_LEVELS, SHEETS, scenarioFromWind, scenarioFixed, buildSheet, guideFor, ACTIONS, okFor, rng, shuffle, TIERS, STUDY }
 */
(function (root) {
  'use strict';

  // ───────── 경계 상수(여기 한 곳) ─────────
  // min = 이 풍속(m/s) 이상이면 이 단계. 기상청: 약한 바람(4 미만) · 약간 강한 바람 4~9 미만 · 강한 바람 9~14 미만 · 14 이상 강풍주의보 기준.
  // 4 미만을 둘로 나눈 1 m/s 는 공부용으로 정한 값(바람 없어요 / 살랑살랑) — docs/wind-activity.md
  var BANDS = [
    { id: 'none',   stage: 0, min: 0, word: '바람 없어요', core: '없어요',   say: '바람이 없어요',     meaning: '나뭇잎이 가만히 있어요',          range: '1 미만',  rep: 0, color: '#6F8499', bg: '#EEF2F6' },
    { id: 'soft',   stage: 1, min: 1, word: '살랑살랑',     core: '살랑살랑', say: '살랑살랑 바람이에요', meaning: '나뭇잎이 살랑살랑 흔들려요',      range: '1~3',     rep: 2, color: '#2E9E57', bg: '#EAF8EF' },
    { id: 'strong', stage: 2, min: 4, word: '씽씽',         core: '씽씽',     say: '씽씽 바람이에요',     meaning: '깃발이 펄럭이고 모자가 날려요',    range: '4~8',     rep: 6, color: '#D9701F', bg: '#FFF1E2' },
    { id: 'gale',   stage: 3, min: 9, word: '휙휙 위험',    core: '휙휙',     say: '휙휙 위험한 바람이에요', meaning: '우산이 뒤집히고 걷기 힘들어요',   range: '9 이상',  rep: 11, color: '#D6343A', bg: '#FDECEC' }
  ];
  var SEVERE_MIN = 14;   // 이 이상은 「아주 위험」: 밖에 나가지 않아요(강풍주의보 기준)
  var RANGE_MAX = 16;    // 풍속 막대 눈금 끝(m/s)
  var INT_RANGE = [[0, 0], [1, 3], [4, 8], [9, 13]];   // 학습지·퀴즈에서 고르는 정수 풍속(단계별)

  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function clampStage(s) { s = Math.round(+s); return s >= 0 && s <= 3 ? s : -1; }

  /** 풍속(m/s) → 단계 객체(BANDS 원소) · 값이 없거나 음수면 null */
  function bandOf(ms) {
    if (ms == null || ms === '' || typeof ms === 'boolean') return null;
    var v = +ms; if (!isNum(v) || v < 0) return null;
    for (var i = BANDS.length - 1; i >= 0; i--) if (v >= BANDS[i].min) return BANDS[i];
    return BANDS[0];
  }
  function fmtMs(ms) { var v = +ms; if (!isNum(v)) return ''; return String(Math.round(v) === v ? v : Math.round(v * 10) / 10); }
  /** 오늘 풍속 한 줄 정보: {ms, stage, band, severe, text} · 값 없으면 null */
  function info(ms) {
    var b = bandOf(ms); if (!b) return null; var v = +ms;
    return { ms: v, stage: b.stage, band: b, severe: v >= SEVERE_MIN, text: fmtMs(v) + ' m/s' };
  }

  /** 상황판이 이미 가진 풍속만 읽어요(새 외부 호출 없음). 날씨 자세히 「바람」 칸과 같은 값(detail.today.wsd) 먼저, 없으면 지금 값(current.windMs). 없으면 null */
  function readWind(w) {
    w = w || root;
    try {
      var S = w.WS_BOARD; if (S && typeof S === 'object' && S.detail && S.detail.today && isNum(+S.detail.today.wsd) && S.detail.today.wsd !== null && S.detail.today.wsd !== '') return +S.detail.today.wsd;
    } catch (e) {}
    try {
      var B = w.WEATHER_BOARD; if (B && B.current && isNum(B.current.windMs)) return B.current.windMs;
    } catch (e) {}
    return null;
  }

  // ───────── 무작위(시험하려고 씨앗을 받아요) ─────────
  function rng(seed) {
    var a = (seed == null ? Math.floor(Math.random() * 4294967296) : seed) >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffle(a, r) { a = a.slice(); r = r || Math.random; for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a, r) { return a[Math.floor((r || Math.random)() * a.length)]; }
  function intIn(stage, r) { var g = INT_RANGE[stage]; return g[0] + Math.floor((r || Math.random)() * (g[1] - g[0] + 1)); }
  function others(stage) { return [0, 1, 2, 3].filter(function (s) { return s !== stage; }); }

  // ───────── 행동·물건 ─────────
  // okFor(행동, 단계): 그 단계에서 맞는 행동이면 true (○×·안전 낱말·이유 쓰기가 모두 이 한 표만 봐요)
  var ACTIONS = {
    play:      { id: 'play',      label: '밖에서 놀아요',   art: 'play' },
    inside:    { id: 'inside',    label: '집 안에 있어요',   art: 'house' },
    hat:       { id: 'hat',       label: '모자를 꽉 잡아요', art: 'hat' },
    treeunder: { id: 'treeunder', label: '나무 밑에 서요',   art: 'treeunder' },
    umbopen:   { id: 'umbopen',   label: '우산 펴고 걸어요', art: 'umbopen' }
  };
  function okFor(action, stage) {
    switch (action) {
      case 'play': return stage <= 2;
      case 'inside': return stage === 3;
      case 'hat': return stage >= 2;
      case 'treeunder': return stage <= 1;
      case 'umbopen': return stage <= 1;
    }
    return false;
  }
  // 단계마다 ○× 줄 순서(앞의 3개만 써도 ○와 ×가 모두 있어요)
  var BAG_ROWS = { 0: ['play', 'inside', 'hat'], 1: ['play', 'inside', 'hat'], 2: ['play', 'hat', 'inside', 'treeunder'], 3: ['inside', 'play', 'umbopen', 'treeunder'] };
  // 이유 쓰기 문장: 「(바람 낱말) 바람이 불어요. (행동).」 · 행동은 단계마다 하나
  var ACT_OF = { 0: 'play', 1: 'play', 2: 'hat', 3: 'inside' };
  // 날아가는 물건(가벼움) 과 안 날아가는 물건
  var LIGHT = [{ id: 'hat', label: '모자', art: 'hat' }, { id: 'paper', label: '종이', art: 'paper' }, { id: 'balloon', label: '풍선', art: 'balloon' }];
  var HEAVY = [{ id: 'rock', label: '돌', art: 'rock' }, { id: 'bench', label: '긴 의자', art: 'bench' }, { id: 'house', label: '집', art: 'house' }];

  // ───────── 문항 만들기(공부 단계와 시험이 같은 함수를 써요) ─────────
  // 공부 단계(수준별 설계): 쉬움 = 보기 2장 · 보통 = 3장 · 어려움 = 4장
  var TIERS = [{ id: 'easy', name: '쉬움', n: 2, stars: 1 }, { id: 'normal', name: '보통', n: 3, stars: 2 }, { id: 'hard', name: '어려움', n: 4, stars: 3 }];
  var STUDY = [
    { id: 'see',  name: '보기',        icon: '👀', tier: 0, type: 'see' },
    { id: 'pic',  name: '그림 고르기', icon: '🚩', tier: 0, type: 'pic' },
    { id: 'next', name: '약한→센',     icon: '📶', tier: 1, type: 'next' },
    { id: 'fly',  name: '날아가요',    icon: '🎩', tier: 1, type: 'fly' },
    { id: 'safe', name: '안전 낱말',   icon: '🏠', tier: 2, type: 'safe' }
  ];

  function bandOpt(s) { var b = BANDS[s]; return { id: b.id, label: b.word, say: b.say, art: { kind: 'lines', stage: s }, stage: s }; }
  function picOpt(s, kind) { var b = BANDS[s]; return { id: b.id, label: '', say: b.core, art: { kind: kind || 'flag', stage: s }, stage: s }; }
  // 정답 + 틀린 보기로 n 개 (쉬움 n=2 는 가능하면 두 칸 이상 떨어진 단계)
  function pickStages(stage, n, r) {
    var o = shuffle(others(stage), r);
    if (n === 2) { var far = o.filter(function (x) { return Math.abs(x - stage) >= 2; }); if (far.length) o = [far[0]]; }
    return shuffle([stage].concat(o.slice(0, n - 1)), r);
  }
  function judge(q, id) { return !!q && String(id) === String(q.answer); }

  /**
   * make(type, stage, n, r) → 문항
   *  { type, stage, ms, title(맨 위 한 줄), say(읽어 줄 말), prompt(위 안내), stem:{kind, stage, ...}, options:[{id,label,say,art,stage?}], answer }
   *  type: see(그림 보고 낱말) · flag(깃발 보고 낱말) · pic(낱말 듣고 그림) · next(다음 센 바람) · extreme(가장 센/약한) · fly(날아가는 것) · safe(휙휙일 때 행동)
   */
  function make(type, stage, n, r) {
    r = r || Math.random; n = Math.max(2, Math.min(4, n || 2));
    stage = clampStage(stage); if (stage < 0) stage = 1;
    var b = BANDS[stage], ms = intIn(stage, r), q;
    if (type === 'see' || type === 'flag') {
      var st = pickStages(stage, n, r);
      q = { type: type, stage: stage, ms: ms, title: '어떤 바람이에요?', say: '어떤 바람이에요? ' + b.say, prompt: '어떤 바람이에요?',
        stem: { kind: type === 'see' ? 'scene' : 'flag', stage: stage, ms: ms }, options: st.map(bandOpt), answer: b.id };
    } else if (type === 'pic') {
      var st2 = pickStages(stage, n, r);
      q = { type: type, stage: stage, ms: ms, title: b.word, say: b.core + ' 바람은 어느 그림이에요?', prompt: '맞는 그림을 눌러요',
        stem: { kind: 'word', stage: stage }, options: st2.map(function (s) { return picOpt(s, 'flag'); }), answer: b.id };
    } else if (type === 'next') {
      var base = Math.min(stage, 2), nx = base + 1;                       // 마지막 단계(3)는 다음이 없으니 그 앞에서 시작
      var pool = shuffle([0, 1, 2, 3].filter(function (s) { return s !== nx; }), r);
      var optS = shuffle([nx].concat(pool.slice(0, n - 1)), r);
      q = { type: type, stage: base, ms: intIn(base, r), title: '더 센 바람은?', say: BANDS[base].core + ' 다음에 더 센 바람은 어느 그림이에요?', prompt: '더 센 바람을 눌러요',
        stem: { kind: 'order', stage: base }, options: optS.map(function (s) { return picOpt(s, 'scene'); }), answer: BANDS[nx].id };
    } else if (type === 'extreme') {
      var want = r() < 0.5 ? 'max' : 'min', set = shuffle([0, 1, 2, 3], r).slice(0, Math.max(3, n)).slice(0, n);
      var ans = set.reduce(function (a, c) { return want === 'max' ? (c > a ? c : a) : (c < a ? c : a); }, want === 'max' ? -1 : 9);
      q = { type: type, stage: ans, ms: intIn(ans, r), title: want === 'max' ? '가장 센 바람은?' : '가장 약한 바람은?', say: want === 'max' ? '가장 센 바람은 어느 그림이에요?' : '가장 약한 바람은 어느 그림이에요?',
        prompt: want === 'max' ? '가장 센 바람을 눌러요' : '가장 약한 바람을 눌러요', stem: { kind: 'none' }, extreme: want, options: set.map(function (s) { return picOpt(s, 'scene'); }), answer: BANDS[ans].id };
    } else if (type === 'fly') {
      var fs = stage >= 2 ? stage : 2, fb = BANDS[fs], light = pick(LIGHT, r), hv = shuffle(HEAVY, r);
      var opts = shuffle([light].concat(hv).slice(0, n), r);
      if (opts.indexOf(light) < 0) opts[0] = light;
      q = { type: type, stage: fs, ms: intIn(fs, r), title: fb.word + ' 바람이에요', say: fb.say + ' 날아가는 것은 어느 그림이에요?', prompt: '날아가는 것을 눌러요', stem: { kind: 'scene', stage: fs },
        options: opts.map(function (o) { return { id: o.id, label: o.label, say: o.label, art: { kind: o.art } }; }), answer: light.id };
    } else if (type === 'safe') {
      var g = BANDS[3], acts = shuffle(['treeunder', 'umbopen', 'play'], r).slice(0, n - 1), ids = shuffle(['inside'].concat(acts), r);
      q = { type: type, stage: 3, ms: intIn(3, r), title: '휙휙 위험!', say: '휙휙 위험한 바람이에요. 어떻게 해요?', prompt: '안전한 것을 눌러요', stem: { kind: 'scene', stage: 3 },
        options: ids.map(function (a) { var A = ACTIONS[a]; return { id: a, label: A.label, say: A.label, art: { kind: A.art } }; }), answer: 'inside' };
    } else throw new Error('모르는 문항 종류 ' + type);
    return q;
  }

  /** 시험: 수준(1쉬움·2보통·3어려움 또는 easy/normal/hard)별 5문항. 같은 단계가 이어서 나오지 않아요 */
  function tierOf(level) {
    if (typeof level === 'string') { for (var i = 0; i < TIERS.length; i++) if (TIERS[i].id === level) return TIERS[i]; }
    var k = Math.round(+level); return TIERS[(k >= 1 && k <= 3 ? k : 2) - 1];
  }
  var QUIZ_TYPES = { easy: ['see', 'pic', 'flag', 'fly', 'safe'], normal: ['flag', 'pic', 'next', 'fly', 'safe'], hard: ['flag', 'pic', 'next', 'extreme', 'safe'] };
  function buildQuiz(level, r, today) {
    r = r || Math.random; var T = tierOf(level), types = QUIZ_TYPES[T.id], out = [], prev = -1;
    types.forEach(function (t, i) {
      var s = (i === 0 && today != null && clampStage(today) >= 0) ? clampStage(today) : pick(others(prev < 0 ? -1 : prev), r);
      if (t === 'safe') s = 3; if (t === 'fly' && s < 2) s = 2 + Math.floor(r() * 2);
      out.push(make(t, s, T.n, r)); prev = s;
    });
    return { level: T.id, n: T.n, tier: T, questions: out };
  }
  /** 별: 처음에 다 맞히면 3 · 4개면 2 · 그 밖은 1(끝까지 하면 늘 별 하나) */
  function starsFor(firstTryCorrect, total) { total = total || 5; return firstTryCorrect >= total ? 3 : firstTryCorrect >= total - 1 ? 2 : 1; }

  // ───────── 학습지 ─────────
  var SHEET_LEVELS = [{ n: 0, name: '보기' }, { n: 1, name: '짝 찾기' }, { n: 2, name: '나누기·순서' }, { n: 3, name: '읽고 고르기' }, { n: 4, name: '어떻게 해요' }, { n: 5, name: '쓰기' }];
  var SHEETS = [
    { id: 'same',   level: 0, name: '같은 그림 찾기',      type: '동그라미' },
    { id: 'line',   level: 1, name: '바람 세기 선 잇기',   type: '선 긋기' },
    { id: 'order',  level: 2, name: '센 순서 번호 쓰기',   type: '번호 쓰기' },
    { id: 'sort2',  level: 2, name: '살랑살랑·휙휙 나누기', type: '오려 붙이기' },
    { id: 'flag',   level: 3, name: '깃발 보고 고르기',    type: '동그라미' },
    { id: 'scale',  level: 3, name: '풍속 막대 읽기',      type: '동그라미' },
    { id: 'bag',    level: 4, name: '바람 부는 날 ○×',     type: '○ ×' },
    { id: 'reason', level: 5, name: '바람 이유 쓰기',      type: '따라 쓰기·쓰기' },
    { id: 'diary',  level: 5, name: '바람 일기',           type: '쓰기' }
  ];
  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  /** 오늘 풍속으로 학습지 상황 만들기 · 값이 없으면 null */
  function scenarioFromWind(ms, date) {
    var i = info(ms); if (!i) return null;
    var d = date instanceof Date ? date : new Date();
    return { mode: 'today', ms: i.ms, msInt: Math.round(i.ms), stage: i.stage, band: i.band, severe: i.severe,
      date: { m: d.getMonth() + 1, d: d.getDate(), wdWord: WD[d.getDay()] } };
  }
  /** 고른 단계로 학습지 상황 만들기(연습) */
  function scenarioFixed(stage, date) {
    var s = clampStage(stage); if (s < 0) s = 1; var d = date instanceof Date ? date : new Date();
    return { mode: 'fixed', ms: BANDS[s].rep === 0 ? 0 : BANDS[s].rep, msInt: BANDS[s].rep, stage: s, band: BANDS[s], severe: false,
      date: { m: d.getMonth() + 1, d: d.getDate(), wdWord: WD[d.getDay()] } };
  }
  // 줄마다 다른 단계: 첫 줄은 오늘(고른) 단계, 나머지는 섞어서
  function rowStages(sc, n, r) { return [sc.stage].concat(shuffle(others(sc.stage), r)).slice(0, n); }
  function notSorted(arr, key, r) { for (var k = 0; k < 12; k++) { var s = shuffle(arr, r); if (s.some(function (x, i) { return key(x) !== key(arr[i]); })) return s; } return arr.slice().reverse(); }
  function wordChoices(stage, n, r) { return shuffle([stage].concat(shuffle(others(stage), r).slice(0, n - 1)), r).map(function (s) { return { stage: s, id: BANDS[s].id, word: BANDS[s].word, ok: s === stage }; }); }

  /**
   * buildSheet(id, sc, {choices:'few'|'many', seed}) → 모델(그림은 화면 쪽에서) — 정답은 모두 ok / rank / link / zone 에 들어 있어요
   */
  function buildSheet(id, sc, o) {
    o = o || {}; var many = o.choices === 'many', r = rng(o.seed == null ? 1 : o.seed), spec = SHEETS.filter(function (s) { return s.id === id; })[0];
    if (!spec) throw new Error('모르는 학습지 ' + id);
    var m = { id: id, sc: sc, spec: spec, level: SHEET_LEVELS[spec.level], many: many };
    if (id === 'same') {
      m.rows = rowStages(sc, 3, r).map(function (s) {
        var chs = many ? shuffle([0, 1, 2, 3], r) : shuffle([s, pick(others(s), r)], r);
        return { target: s, kind: 'flag', choices: chs.map(function (c) { return { stage: c, ok: c === s }; }) };
      });
    } else if (id === 'line') {
      var n = many ? 4 : 3, st = rowStages(sc, n, r), left = notSorted(st, function (x) { return x; }, r), right = notSorted(st, function (x) { return x; }, r);
      m.left = left.map(function (s) { return { stage: s }; });
      m.right = right.map(function (s) { return { stage: s, word: BANDS[s].word }; });
      m.links = left.map(function (s, i) { return { from: i, to: right.indexOf(s) }; });
    } else if (id === 'order') {
      var n2 = many ? 4 : 3, set = shuffle([sc.stage].concat(shuffle(others(sc.stage), r).slice(0, n2 - 1)), r), asc = set.slice().sort(function (a, b) { return a - b; });
      var show = notSorted(set, function (x) { return x; }, r);
      if (show.every(function (x, i) { return x === asc[i]; })) show.reverse();
      m.items = show.map(function (s) { return { stage: s, rank: asc.indexOf(s) + 1 }; });
      m.note = '약한 바람이 1, 센 바람이 ' + n2;
    } else if (id === 'sort2') {
      var per = many ? 3 : 2, kinds = ['flag', 'tree', 'laundry'];
      var weak = [], strong = [];
      for (var i = 0; i < per; i++) { weak.push({ kind: kinds[i % 3], stage: 1, zone: 1 }); strong.push({ kind: kinds[(i + 1) % 3], stage: 3, zone: 3 }); }
      m.zones = [{ stage: 1, word: BANDS[1].word, items: weak }, { stage: 3, word: BANDS[3].word, items: strong }];
      m.cards = shuffle(weak.concat(strong), r);
    } else if (id === 'flag') {
      m.rows = rowStages(sc, many ? 3 : 2, r).map(function (s) { return { stage: s, choices: wordChoices(s, many ? 4 : 3, r) }; });
    } else if (id === 'scale') {
      m.rows = rowStages(sc, many ? 3 : 2, r).map(function (s, i) {
        var ms = i === 0 ? sc.msInt : intIn(s, r);
        return { stage: bandOf(ms).stage, ms: ms, choices: wordChoices(bandOf(ms).stage, many ? 4 : 3, r) };
      });
    } else if (id === 'bag') {
      m.rows = BAG_ROWS[sc.stage].slice(0, many ? 4 : 3).map(function (a) { return { action: a, label: ACTIONS[a].label, art: ACTIONS[a].art, ok: okFor(a, sc.stage) }; });
    } else if (id === 'reason') {
      var a = ACT_OF[sc.stage], A = ACTIONS[a];
      var wrongActs = shuffle(Object.keys(ACTIONS).filter(function (k) { return !okFor(k, sc.stage); }), r).slice(0, 2);
      m.feel = wordChoices(sc.stage, many ? 4 : 3, r);
      m.act = shuffle([a].concat(wrongActs), r).map(function (k) { return { id: k, label: ACTIONS[k].label, art: ACTIONS[k].art, ok: k === a }; });
      m.sentence = { wind: sc.stage === 0 ? '바람이 없어요' : BANDS[sc.stage].core + ' 바람이 불어요', act: A.label };
      m.trace = !many;   // 보기 적게 = 따라 쓰기, 많이 = 혼자 쓰기
    } else if (id === 'diary') {
      m.choices = wordChoices(sc.stage, 4, r).sort(function (x, y) { return x.stage - y.stage; });
      m.msBox = sc.mode === 'today' ? String(sc.msInt) : '';
      m.act = ACTIONS[ACT_OF[sc.stage]].label;
    }
    return m;
  }

  /** 선생님 안내 쪽: 한 장마다 {goal, tip, motor, answer} — 정답 글은 모델에서 그대로 만들어요 */
  function guideFor(id, m) {
    var w = function (s) { return BANDS[s].word; };
    switch (id) {
      case 'same': return { motor: '동그라미', goal: '같은 깃발 그림 찾기', tip: '깃발이 얼마나 펄럭이는지 손으로 따라 해 보세요', answer: m.rows.map(function (r, i) { return (i + 1) + '번 ' + w(r.target) + ' 깃발'; }).join(' · ') };
      case 'line': return { motor: '선 긋기', goal: '그림과 바람 낱말 잇기', tip: '그림을 먼저 가리키고 소리 내어 읽어 주세요', answer: m.left.map(function (l, i) { return (i + 1) + '번 → ' + m.right[m.links[i].to].word; }).join(' · ') };
      case 'order': return { motor: '숫자 쓰기', goal: '약한 바람부터 센 바람까지 순서', tip: '살랑살랑은 1, 센 바람일수록 큰 수예요', answer: m.items.map(function (x, i) { return (i + 1) + '번 그림 ' + x.rank; }).join(' · ') };
      case 'sort2': return { motor: '오려 붙이기', goal: '살랑살랑 / 휙휙 위험 나누기', tip: '나무가 많이 흔들리면 휙휙 칸이에요', answer: '살랑살랑 ' + m.zones[0].items.length + '장 · 휙휙 위험 ' + m.zones[1].items.length + '장(깃발·나무·빨래가 많이 흔들리는 그림)' };
      case 'flag': return { motor: '동그라미', goal: '깃발 모양 보고 바람 낱말 고르기', tip: '깃발이 아래로 처지면 바람이 약해요', answer: m.rows.map(function (r, i) { return (i + 1) + '번 ' + w(r.stage); }).join(' · ') };
      case 'scale': return { motor: '동그라미', goal: '풍속 숫자 막대 읽고 낱말 고르기', tip: '막대의 ▼ 가 가리키는 색을 보세요(회색 없음·초록 살랑·주황 씽씽·빨강 휙휙)', answer: m.rows.map(function (r, i) { return (i + 1) + '번 ' + r.ms + ' m/s → ' + w(r.stage); }).join(' · ') };
      case 'bag': return { motor: '○ ×', goal: '바람 부는 날 어떻게 하는지 ○ ×', tip: '그림을 보고 직접 해 보는 흉내를 내도 좋아요', answer: m.rows.map(function (r, i) { return (i + 1) + '번 ' + r.label + ' ' + (r.ok ? '○' : '×'); }).join(' · ') };
      case 'reason': return { motor: '따라 쓰기·쓰기', goal: '바람 낱말과 해야 할 일을 문장으로', tip: '소리 내어 읽고 쓰게 해 주세요', answer: m.sentence.wind + '. ' + m.sentence.act + '.' };
      case 'diary': return { motor: '쓰기', goal: '날짜·바람 낱말·풍속 쓰기', tip: m.msBox ? '풍속 칸은 오늘 상황판 숫자예요' : '연습 학습지라 풍속 칸은 비어 있어요', answer: w(m.sc.stage) + (m.msBox ? ' · ' + m.msBox + ' m/s' : '') };
    }
    return { motor: '', goal: '', tip: '', answer: '' };
  }

  var API = { BANDS: BANDS, SEVERE_MIN: SEVERE_MIN, RANGE_MAX: RANGE_MAX, INT_RANGE: INT_RANGE, bandOf: bandOf, info: info, fmtMs: fmtMs, readWind: readWind,
    ACTIONS: ACTIONS, okFor: okFor, BAG_ROWS: BAG_ROWS, ACT_OF: ACT_OF, LIGHT: LIGHT, HEAVY: HEAVY, TIERS: TIERS, STUDY: STUDY, make: make, buildQuiz: buildQuiz, tierOf: tierOf, judge: judge, starsFor: starsFor,
    SHEET_LEVELS: SHEET_LEVELS, SHEETS: SHEETS, scenarioFromWind: scenarioFromWind, scenarioFixed: scenarioFixed, buildSheet: buildSheet, guideFor: guideFor,
    rng: rng, shuffle: shuffle, pick: pick, intIn: intIn };
  root.JMWindLogic = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
