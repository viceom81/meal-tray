/*
 * dust-activity.js — 「미세먼지 고르기」 (서울정문학교 정문학교 상황판 · 공기 묶음) — 공통 단계 틀(JMLevelKit) 방식
 * ------------------------------------------------------------
 *   JMDustAct.open(host, { dust: 1~4(오늘 공기 등급, 없으면 JMDustAct.read()), base: 그림 주소 앞부분('' = 상황판 index.html 기준), speak, chime, level: 1|2|3|'easy'|'normal'|'hard' }) → { close, root }
 *   JMDustAct.read() → 상황판이 이미 가진 오늘 공기 등급(1좋음 2보통 3나쁨 4매우나쁨) 또는 null (새 외부 호출 없음: WEATHER_BOARD.dust.overall → WS_BOARD.dust.pm10/pm25.grade)
 *
 * 수준(저장 키 jm.level.dustact — 공통 틀과 같은 모양 { level, days… }):
 *   1 쉬움   좋음 / 나쁨 두 칸(얼굴 그림 2장). 「보통」(2등급)은 나쁘지 않으니 좋음 칸, 나쁨·매우나쁨(상황판 규칙 dustBadGrade 3 이상)은 나쁨 칸
 *   2 보통   네 등급 고르기(좋음·보통·나쁨·매우나쁨 얼굴 4장, 늘 같은 차례)
 *   3 어려움 오늘 공기에 맞는 행동 고르기: 마스크(써요/안 써도 돼요) · 환기(창문 열어요/닫아요) · 야외활동(밖에서 놀아요/안에서 놀아요) 문제가 차례로 나와요
 * 열면 먼저 큰 그림 단추 3개로 수준을 고르고(지난번 수준 표시) 그 수준을 기억해요 → 공통 틀(맨 위 한 줄 자극·시범·도움 사다리·다음 단계)로 이어져요.
 * 문제는 첫 번째가 오늘 실제 공기, 다음부터는 다른 날 공기 연습(오늘 공기를 모르면 모두 연습). 정답은 grade 한 값에서만 나와요 → answerOf()/judge 한 곳.
 * 그림: img/icons/dust_kma/*(서울정문학교 자체 제작 얼굴·마스크) + 인라인 선 그림. 이름은 da- / lk- 로 시작해요. 글을 못 읽는 학생 기준 그림·큰 낱말.
 */
(function (global) {
  'use strict';
  // 움직이는 보기 그림 도우미(js/anim-cards.js · css/anim-cards.css): 없으면 늦게라도 불러오고, 그 전에는 정지 그림으로 보여요
  (function () { var d = global.document; if (d && d.head && !global.JMAnimCards && !d.querySelector('script[data-ac]')) { var s = d.createElement('script'); s.src = 'js/anim-cards.js' + (global.APP_V ? '?v=' + global.APP_V : ''); s.async = true; s.setAttribute('data-ac', '1'); d.head.appendChild(s); } })();
  var BAD_GRADE = 3;   // 상황판 규칙(config.js dustBadGrade)과 같은 값: 이 등급 이상이면 「나쁨」
  var WORD = { 1: '좋음', 2: '보통', 3: '나쁨', 4: '매우나쁨' };
  var SAY = { 1: '공기가 좋아요', 2: '공기가 보통이에요', 3: '공기가 나빠요', 4: '공기가 아주 나빠요' };
  var FACE = { 1: 'img/icons/dust_kma/dust_good.png', 2: 'img/icons/dust_kma/dust_normal.png', 3: 'img/icons/dust_kma/dust_bad.png', 4: 'img/icons/dust_kma/dust_verybad.png' };
  var COLOR = { 1: '#4C9BE8', 2: '#3FB06A', 3: '#F08A3C', 4: '#E5484D' };
  var MASK = 'img/icons/dust_kma/dust_mask.png';
  var LEVELS = [
    { id: 'easy', name: '쉬움', icon: '😀', sub: '좋음 · 나쁨' },
    { id: 'normal', name: '보통', icon: '🌤', sub: '네 가지 얼굴' },
    { id: 'hard', name: '어려움', icon: '😷', sub: '마스크 · 창문 · 놀이' }
  ];
  var CATS = ['mask', 'window', 'play'];
  var CUR = { grade: null, n: 0, cat: 0, base: '', speak: null, chime: null, q: null, startLevel: 0 };

  function isBad(g) { return g >= BAD_GRADE; }
  function gradeOf(v) { v = Math.round(+v); return v >= 1 && v <= 4 ? v : null; }
  function V(u) { return (CUR.base || '') + u + (global.APP_V ? '?v=' + global.APP_V : ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function img(src) { return '<img src="' + esc(V(src)) + '" alt="">'; }

  /** 상황판이 이미 가진 오늘 공기 등급만 읽어요(새 호출 없음) */
  function read(w) {
    w = w || global;
    try { var d = w.WEATHER_BOARD && w.WEATHER_BOARD.dust; if (d) { var g = gradeOf(d.overall != null ? d.overall : Math.max(+d.grade10 || 0, +d.grade25 || 0)); if (g) return g; } } catch (e) {}
    try { var s = w.WS_BOARD && w.WS_BOARD.dust; if (s) { var g2 = gradeOf(Math.max((s.pm10 && +s.pm10.grade) || 0, (s.pm25 && +s.pm25.grade) || 0, +s.grade || 0)); if (g2) return g2; } } catch (e) {}
    return null;
  }

  // ───────── 문제(순수 함수 — 점검이 같이 써요) ─────────
  /** 행동 문제: kind 'mask'|'window'|'play' · grade → { id, prompt, say, options:[{id,label,say,art}], answer } (정답은 grade 에서만) */
  var ACT = {
    mask: { prompt: '오늘 마스크를 써요?', say: '오늘 마스크를 써요?', yes: { id: 'maskon', label: '마스크 써요', say: '마스크를 써요', art: 'mask' }, no: { id: 'maskoff', label: '안 써도 돼요', say: '마스크를 안 써도 돼요', art: 'nomask' } },
    window: { prompt: '창문은 어떻게 해요?', say: '창문은 어떻게 해요?', yes: { id: 'winshut', label: '창문 닫아요', say: '창문을 닫아요', art: 'winshut' }, no: { id: 'winopen', label: '창문 열어요', say: '창문을 열어서 환기해요', art: 'winopen' } },
    play: { prompt: '어디서 놀아요?', say: '어디서 놀아요?', yes: { id: 'inside', label: '안에서 놀아요', say: '안에서 놀아요', art: 'inside' }, no: { id: 'outside', label: '밖에서 놀아요', say: '밖에서 놀아요', art: 'outside' } }
  };
  /** yes = 공기가 나쁠 때 맞는 행동, no = 나쁘지 않을 때 맞는 행동 */
  function actionQ(kind, grade) {
    var A = ACT[kind]; if (!A || !gradeOf(grade)) return null;
    return { kind: kind, grade: grade, prompt: A.prompt, say: A.say, options: [A.yes, A.no], answer: isBad(grade) ? A.yes.id : A.no.id };
  }
  /** 수준별 한 문제: level 1|2|3, grade 1~4, cat(어려움에서 행동 종류 번호) → { answer, options:[{id,label,say,art|face}], prompt, say, kind } */
  function plan(level, grade, cat) {
    grade = gradeOf(grade); if (!grade) return null;
    if (level === 1) {
      var good = { id: 'good', label: '좋음', say: '공기가 좋아요', face: 1 }, bad = { id: 'bad', label: '나쁨', say: '공기가 나빠요', face: 3 };
      return { kind: 'face2', grade: grade, answer: isBad(grade) ? 'bad' : 'good', options: [good, bad], prompt: '좋아요? 나빠요?', say: '오늘 공기는 좋아요? 나빠요?' };
    }
    if (level === 2) {
      return { kind: 'face4', grade: grade, answer: String(grade), options: [1, 2, 3, 4].map(function (g) { return { id: String(g), label: WORD[g], say: SAY[g], face: g }; }), prompt: '얼굴을 눌러요', say: '오늘 공기는 어때요? 알맞은 얼굴을 눌러요.' };
    }
    var q = actionQ(CATS[((cat || 0) % CATS.length + CATS.length) % CATS.length], grade);
    return { kind: q.kind, grade: grade, answer: q.answer, options: q.options, prompt: q.prompt, say: q.say };
  }

  // ───────── 그림 ─────────
  // 행동 그림(창문·놀이)은 색을 채운 작은 장면이에요(120×90). 친구는 바람 그림(js/wind-art.js kid)과 같은 친구. 움직임은 css/anim-cards.css 의 ac-* 클래스
  var UID = 0;
  function pic(inner) { return '<svg viewBox="0 0 120 90" class="da-svg" aria-hidden="true">' + inner + '</svg>'; }
  function kid(a, b) { var A = global.JMWindArt; return A && A.kid ? A.kid(a, b) : ''; }
  function room(sill) { return '<path d="M0 0H120V90H0Z" fill="#FFF1D8"/><path d="M0 72H120V90H0Z" fill="#DDB483"/>' + (sill ? '<path d="M0 71H120V74H0Z" fill="#FFF"/>' : ''); }
  function win(top, bottom, view) { // 창틀과 창밖
    var id = 'daw' + (++UID);
    return '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + top + '"/><stop offset="1" stop-color="' + bottom + '"/></linearGradient></defs><path d="M30 12H90V60H30Z" fill="url(#' + id + ')"/>' + view + '<path d="M30 12H90V60H30Z" fill="none" stroke="#FFF" stroke-width="5"/>';
  }
  function hazeIn() { return '<path d="M33 60V42H43V34H55V46H65V38H77V48H87V60Z" fill="#A79C88"/><g class="ac-wd" fill="#9A7440"><circle cx="40" cy="24" r="2.4"/><circle cx="52" cy="28" r="1.8"/><circle cx="68" cy="22" r="2.6"/><circle cx="80" cy="30" r="2"/><circle cx="46" cy="40" r="2"/><circle cx="72" cy="36" r="1.8"/></g>'; }
  function hillIn() { return '<circle cx="78" cy="22" r="6" fill="#FFD45C"/><path d="M30 50C44 40 62 42 90 48V60H30Z" fill="#8FCB7C"/>'; }
  function sash(x) { return '<path d="M' + x + ' 12h4v48h-4Z" fill="#FFF"/>' + (x < 60 ? '<path d="M36 26L46 16M36 33L53 16" stroke="#FFF" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>' : ''); }
  function curtain(blow) { return '<path d="M16 7H104" stroke="#A5764B" stroke-width="3.5" stroke-linecap="round"/><g class="' + (blow ? 'ac-crown' : 'ac-still') + '">' + (blow ? '<path d="M18 8H32C32 26 40 44 34 66C28 60 22 62 14 66C17 46 18 26 18 8ZM102 8H88C88 26 96 44 92 66C98 60 104 62 110 66C104 46 102 26 102 8Z" fill="#F5A3B5"/>' : '<path d="M17 8H33C33 28 30 48 32 68H17ZM103 8H87C87 28 90 48 88 68H103Z" fill="#F5A3B5"/>') + '<path d="M' + (blow ? '24 9C25 28 28 46 23 62M96 9C96 28 102 46 101 62' : '25 9V67M95 9V67') + '" fill="none" stroke="#E27F96" stroke-width="2"/></g>'; }
  var ART = {
    nomask: function () { return '<span class="da-ic">' + img(FACE[1]) + '</span>'; },
    mask: function () { return '<span class="da-ic">' + img(MASK) + '</span>'; },
    winshut: function () { return pic(room(true) + win('#D9C6A0', '#EFE3C8', hazeIn()) + sash(56) + sash(60) + '<path d="M56 32h8v6h-8Z" fill="#8C6A48"/>' + curtain(false) + '<path d="M24 60H96V65H24Z" fill="#E9DCC6"/>'); },
    winopen: function () { return pic(room(true) + win('#6DBDF0', '#D8F0FC', hillIn()) + '<path d="M30 12L13 17V65L30 60ZM90 12L107 17V65L90 60Z" fill="#E4F5FE" stroke="#FFF" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<g class="ac-br" fill="none" stroke-linecap="round"><path d="M34 34q10-7 20 0t20 0M42 50q9-6 18 0t18 0" stroke="#4C9BE8" stroke-width="5"/><path d="M34 34q10-7 20 0t20 0M42 50q9-6 18 0t18 0" stroke="#FFF" stroke-width="2.6"/></g>' + curtain(true) + '<path d="M24 60H96V65H24Z" fill="#E9DCC6"/>'); },
    inside: function () { return pic(room(false) + '<g transform="translate(46 -3) scale(.62)">' + win('#D9C6A0', '#EFE3C8', hazeIn()) + sash(56) + '</g>' +
      '<ellipse cx="60" cy="80" rx="48" ry="8" fill="#8ED1C0"/><g class="ac-kid"><g transform="translate(36 85) scale(.86)">' + kid('#F58CAB', '#DB6C8E') + '</g></g>' +
      '<path d="M62 68H76V82H62Z" fill="#3D8FE8"/><path d="M77 68H91V82H77Z" fill="#FFC531"/><path d="M69 54H83V68H69Z" fill="#E5484D"/><path d="M68 53L76 43L84 53Z" fill="#36B37E"/>'); },
    outside: function () { return pic('<path d="M0 0H120V60H0Z" fill="#8CCBF2"/><circle class="ac-sun" style="transform-box:fill-box" cx="100" cy="16" r="10" fill="#FFD45C"/><path d="M40 24a7 7 0 0 1 4-13a11 11 0 0 1 20 1a7 7 0 0 1 3 12Z" fill="#FFF"/>' +
      '<path d="M0 58C24 44 44 46 64 54S100 46 120 52V90H0Z" fill="#A9D59A"/><path d="M0 68C40 60 80 66 120 62V90H0Z" fill="#7FC06B"/><path d="M17 76C19 62 19 54 19 46H25C25 54 26 64 28 76Z" fill="#8A6244"/>' +
      '<g class="ac-crown"><circle cx="13" cy="42" r="11" fill="#2F8F4C"/><circle cx="31" cy="42" r="11" fill="#2F8F4C"/><circle cx="22" cy="31" r="14" fill="#46AC5B"/><circle cx="18" cy="27" r="6" fill="#7CCB74"/></g>' +
      '<g class="ac-kid"><g transform="translate(62 82) scale(.82)">' + kid() + '</g><circle cx="96" cy="50" r="8" fill="#E5484D"/><path d="M88.5 48Q96 53 103.5 48" fill="none" stroke="#FFF" stroke-width="2.4"/></g>'); }
  };
  function face(g) { return '<span class="da-ic">' + img(FACE[g]) + '</span>'; }
  // 보기 카드 그림: 움직이는 그림(JMAnimCards)이 있으면 그것으로, 없으면 기존 정지 그림 그대로
  function animPic(kind, inner, o) { var A = global.JMAnimCards; return A && A.dust ? A.dust(kind, inner, o) : inner; }
  function faceA(g) { return '<span class="da-ic">' + animPic('g' + g, img(FACE[g]), { mask: V(MASK) }) + '</span>'; }
  var ANIM_ART = { mask: 1, nomask: 1, winshut: 1, winopen: 1, inside: 1, outside: 1 };
  function picOf(o) { return o.face ? faceA(o.face) : ART[o.art] ? (ANIM_ART[o.art] ? animPic(o.art, ART[o.art]()) : ART[o.art]()) : ''; }
  /** 동네 그림: 공기가 나쁠수록 하늘이 탁하고 건물이 흐려져요(색만이 아니라 해 크기·먼지 알갱이 수도 달라요) */
  function scene(grade) {
    var sky = { 1: '#BFE6FA', 2: '#D3E7EE', 3: '#DCCFB4', 4: '#C3AE8E' }[grade], haze = { 1: 0, 2: 0.12, 3: 0.42, 4: 0.68 }[grade], sun = { 1: 15, 2: 13, 3: 10, 4: 7 }[grade];
    var dots = '', n = { 1: 0, 2: 4, 3: 12, 4: 22 }[grade], i;
    for (i = 0; i < n; i++) dots += '<circle cx="' + ((i * 53 + 17) % 380 + 10) + '" cy="' + ((i * 37 + 11) % 120 + 14) + '" r="' + (3 + i % 3) + '" fill="#8B6F47" opacity=".55"/>';
    return '<svg viewBox="0 0 400 200" class="da-scene ac-on" role="img" aria-label="' + esc('오늘 동네 공기 그림: ' + WORD[grade]) + '"><rect width="400" height="200" rx="18" fill="' + sky + '"/>' +
      '<circle cx="330" cy="46" r="' + sun * 2 + '" fill="#FFD45C" opacity="' + (grade >= 4 ? 0.55 : 1) + '"/>' +
      '<g fill="#7C8FA3"><rect x="22" y="92" width="52" height="98"/><rect x="84" y="62" width="44" height="128"/><rect x="138" y="106" width="58" height="84"/><rect x="206" y="76" width="46" height="114"/><rect x="262" y="100" width="56" height="90"/><rect x="326" y="84" width="50" height="106"/></g>' +
      '<g fill="#FFF3C9"><rect x="32" y="106" width="10" height="10"/><rect x="54" y="106" width="10" height="10"/><rect x="94" y="78" width="10" height="10"/><rect x="108" y="78" width="10" height="10"/><rect x="216" y="92" width="10" height="10"/><rect x="336" y="100" width="10" height="10"/></g>' +
      '<rect y="186" width="400" height="14" fill="#6E9B6B"/><rect width="400" height="200" rx="18" fill="#A98B5E" opacity="' + haze + '"/>' + (dots ? '<g class="ac-sd">' + dots + '</g>' : '') + '</svg>';
  }
  function stageHtml(q, level) {
    var s = '<div class="da-stage">' + scene(q.grade);
    if (level === 3) s += '<div class="da-today" style="--c:' + COLOR[q.grade] + '">' + face(q.grade) + '<b>' + esc(WORD[q.grade]) + '</b></div>';
    return s + '</div>';
  }

  // ───────── 공통 틀 ─────────
  var KIT = null;
  function nextGrade() {
    var t = CUR.grade, n = CUR.n++;
    if (t && n % 2 === 0) return t;   // 첫 문제(와 그 다음 짝수 번째)는 오늘 실제 공기
    var pool = [1, 2, 3, 4].filter(function (g) { return g !== t; });
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function getKit() {
    if (KIT || !global.JMLevelKit || !global.JMLevelKit.create) return KIT;
    KIT = global.JMLevelKit.create({
      id: 'dustact', name: '미세먼지 고르기', icon: '😷',   // group 을 빼서 틀이 스스로 등록하지 않아요(등록은 activities.js 한 줄)
      levels: LEVELS.map(function (l) { return { id: l.id, name: l.name, icon: l.icon }; }),
      today: function () { var d = new Date(), p = function (x) { return (x < 10 ? '0' : '') + x; }; return { date: d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()), grade: CUR.grade }; },
      stimulus: function (level) { var q = CUR.q; return q && q.level === level ? { text: q.kind === 'face2' || q.kind === 'face4' ? '오늘 공기는 어때요?' : q.prompt, say: q.say } : { text: '미세먼지 고르기', say: '미세먼지 고르기' }; },
      buildQuestion: function (level) {
        var g = nextGrade(), q = plan(level, g, CUR.cat++); q.level = level; CUR.q = q;
        return { answer: q.answer, prompt: q.prompt, stageHtml: stageHtml(q, level), options: q.options.map(function (o) { return { id: o.id, label: o.label, say: o.say, pic: picOf(o), color: o.face ? COLOR[o.face] : undefined }; }) };
      },
      speak: function (t) { if (CUR.speak) { try { CUR.speak(t); } catch (e) {} } else ownSpeak(t); },
      chime: function () { if (CUR.chime) { try { CUR.chime(); } catch (e) {} } else ownChime(); },
      onClose: function () { if (CUR.after) { var f = CUR.after; CUR.after = null; f(); } }
    });
    return KIT;
  }
  function ownSpeak(t) { try { var s = global.speechSynthesis; if (!s || !t) return; s.cancel(); var u = new global.SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 0.9; s.speak(u); } catch (e) {} }

  function ownChime() {
    try { var AC = global.AudioContext || global.webkitAudioContext, c = new AC(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.value = 0.12; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.18); } catch (e) {}
  }

  // ───────── 수준 고르기 시작 화면 ─────────
  function levelNum(v) { if (v == null || v === '') return 0; for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === v || String(i + 1) === String(v)) return i + 1; return 0; }
  function storeLevel(n) {
    var K = global.JMLevelKit && global.JMLevelKit.logic; if (!K) return;
    try { var ls = global.localStorage, rec = K.loadRec('dustact', ls); rec.level = n; K.saveRec('dustact', rec, ls); } catch (e) {}
  }
  function savedLevel() { var K = global.JMLevelKit && global.JMLevelKit.logic; try { return K ? levelNum(K.loadRec('dustact', global.localStorage).level) : 0; } catch (e) { return 0; } }
  function pickHtml(last) {
    var sample = [[1, 3], [1, 2, 3, 4], null];
    return '<div class="da-pt"><button type="button" class="da-pback" data-a="close" aria-label="뒤로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>뒤로</button>' +
      '<button type="button" class="da-psay" data-a="say">어떤 수준으로 할까요?</button><button type="button" class="da-px" data-a="close" aria-label="닫기">✕</button></div>' +
      '<div class="da-prow">' + LEVELS.map(function (l, i) {
        var pics = sample[i] ? sample[i].map(function (g) { return '<span class="da-pf">' + img(FACE[g]) + '</span>'; }).join('') :
          '<span class="da-pf">' + img(MASK) + '</span><span class="da-pf">' + ART.winopen() + '</span><span class="da-pf">' + ART.outside() + '</span>';
        return '<button type="button" class="da-lv l' + (i + 1) + (i + 1 === last ? ' last' : '') + '" data-a="lv" data-v="' + (i + 1) + '" aria-label="' + esc(l.name + '. ' + l.sub) + '">' + (i + 1 === last ? '<i class="da-mark">지난번</i>' : '') +
          '<span class="da-pics">' + pics + '</span><span class="da-ln">' + esc(l.name) + '</span><span class="da-ls">' + esc(l.sub) + '</span></button>';
      }).join('') + '</div>';
  }

  function open(host, opts) {
    opts = opts || {}; host = host || global.document.body;
    var doc = global.document, kit = getKit(); if (!kit) return null;
    CUR.grade = gradeOf(opts.dust != null ? opts.dust : read()); CUR.n = 0; CUR.cat = 0; CUR.q = null;
    CUR.base = opts.base || ''; CUR.speak = opts.speak || null; CUR.chime = opts.chime || null;
    var inst = { root: null, close: function () { if (root.parentNode) root.parentNode.removeChild(root); } };
    var forced = levelNum(opts.level);
    if (forced) { storeLevel(forced); var k0 = kit.open(host); k0.root.classList.add('da-kit'); inst.close = k0.close; inst.root = k0.root; return inst; }
    var root = doc.createElement('div'); root.className = 'da-pick'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '미세먼지 고르기 · 수준 고르기');
    root.innerHTML = pickHtml(savedLevel() || 1); host.appendChild(root); inst.root = root;
    function say(t) { if (CUR.speak) { try { CUR.speak(t); } catch (e) {} } else ownSpeak(t); }
    function close() { try { if (global.speechSynthesis && !CUR.speak) global.speechSynthesis.cancel(); } catch (e) {} if (root.parentNode) root.parentNode.removeChild(root); doc.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape' && !doc.querySelector('.lk-root')) close(); }
    doc.addEventListener('keydown', onKey); inst.close = close;
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !root.contains(b)) return; var a = b.dataset.a;
      if (a === 'close') close();
      else if (a === 'say') say('어떤 수준으로 할까요? 쉬움 보통 어려움 중에 눌러요.');
      else if (a === 'lv') {
        var n = levelNum(b.dataset.v); if (!n) return; storeLevel(n); close();
        try { doc.dispatchEvent(new global.CustomEvent('jm-usage', { detail: { type: 'dust_act', detail: 'level-' + LEVELS[n - 1].id } })); } catch (er) {}
        kit.open(host).root.classList.add('da-kit');
      }
    });
    try { var lb = root.querySelector('.da-lv.last'); if (lb) lb.focus({ preventScroll: true }); } catch (e) {}
    try { if (global.JMBack && global.JMBack.register) global.JMBack.register({ root: root, up: function () { return null; }, close: close }); } catch (e) {}
    setTimeout(function () { if (root.parentNode) say('어떤 수준으로 할까요? 쉬움 보통 어려움 중에 눌러요.'); }, 300);
    return inst;
  }

  global.JMDustAct = { open: open, read: read, plan: plan, actionQ: actionQ, LEVELS: LEVELS, WORD: WORD, FACE: FACE, BAD_GRADE: BAD_GRADE, isBad: isBad, scene: scene, picOf: picOf, kit: getKit };
  if (typeof module === 'object' && module && module.exports) module.exports = global.JMDustAct;
})(typeof globalThis !== 'undefined' ? globalThis : window);
