/*
 * hangul-flip.js — 「글자 짝꿍」 활동 화면 (서울정문학교 정문학교 상황판) · 바닐라 JS
 * ------------------------------------------------------------
 *   JMHangulFlip.open(host, {
 *     level   : 1쉬움 · 2보통 · 3어려움 (또는 'easy'|'normal'|'hard'). 없으면 「수준 고르기」 화면부터(선생님이 정한 수준에 표시),
 *     words   : ['아기','우유'] · [{word, pic?, emoji?, say?, source?}…] 낱말 직접 지정, 또는 공급자 이름 문자열('meal' → JMHangulWords.get)
 *               (없으면 선생님이 고른 꾸러미 → 수준별 기본 목록). 낱말은 한글 1~16글자(쌍자음·이중모음·겹받침 모두),
 *     source  : 출처('meal'|'weather'|'day'|'subject'|'school'…) — 수준 고르기에 「오늘의 낱말: 급식」, 그림 없는 낱말에 출처 아이콘,
 *     title   : 수준 고르기 위 제목(없으면 「오늘의 낱말: 출처」), startWord: 이 낱말부터 시작,
 *     scope   : 만들 범위 'level'(수준대로) · 'chunks'(긴 낱말 덩어리 전부) · 'all'(모든 글자) — 없으면 선생님 설정(jm.level.hangul.scope) → 'level'. JMHangulLogic.planWord 가 처리,
 *     input   : 조작 'tap'(조각 눌러서 붙이기, 기본) · 'dial'(다이얼 돌리기 — js/hangul-dial.js 가 있을 때) — 없으면 선생님 설정(jm.level.hangul.input) → 'tap',
 *     peekSec(1~6초, 기본 2.5) · peekFrame(true) · showToggle(true) · startShown(false) · peekCountsHelp(true) — 글자 보기 힌트(아래). 없으면 선생님 설정(jm.level.hangul) → 기본값,
 *     pace    : 넘어가는 빠르기 'normal'(기본) · 'slow'(천천히, 2026-12 이전 빠르기) — 없으면 선생님 설정(jm.level.hangul.pace). 도움 기다리는 시간(hintSec)은 그대로예요,
 *     speak(text), chime(), soundOn(), onClose(), tempo(1, 시험용: 작을수록 빨라요)
 *   }) → { close, root, state, openTeacher, setLevel, setInput, ready(Promise: 낱말을 다 불러오면) }
 *   JMHangulFlip.mount(el, {word|item, size:'s'|'m', level?, onDone?, openFull?:true|false|function(r)}) → {destroy()}   어디에든 끼우는 작은 위젯(아래 「위젯」)
 *   JMHangulFlip.button(el, {word|item|provider, label?}) → {el, destroy()}                          작은 「가+」 단추(누르면 open)
 *   약속 API 문서: docs/hangul-api.md
 * 긴 낱말(7글자↑, 급식 메뉴 등): 위에 전체 낱말 미리보기 줄(덩어리 경계) + 덩어리 하나씩 차례로 만들어요(핵심 덩어리 = JMHangulLogic.pickKeyChunks: 마지막 덩어리 먼저 · 쉬움 1덩어리 · 보통 2 · 어려움 전부, 나머지는 미리 채움).
 * 수준이 못 만드는 글자(isBuildable)는 「미리 채워진 글자」(연한 완성 카드, 누르면 소리)로 보여 줘요. 만들 글자가 없으면 「들어요 → 정해요」.
 *   JMHangulFlip.sound = { say(text), ding(), praise() }   ← 소리 함수 한 곳. 녹음으로 바꾸려면 sayMap['아']='sounds/hangul/a.mp3' 만 적거나 이 세 함수를 바꿔 끼워요.
 *
 * 흐름: 수준 고르기 → 그림 누르기(낱말 통째 소리) → 「만들어요」 → [시범] → [같이 · 평가] 글자 틀 채우기 → 낱말 완성 → … → 결과(별 1~3 · 틀린 것 다시 · 다음 수준 권유)
 *   쉬움   = 시안 A: 조각을 한 번 누르면 느리게 날아가 칸에 붙고 「정해요」로 확정 (첫 낱말은 구경부터)
 *   보통   = 시안 B: 「쪼개요·붙여요」 시범 → 빈칸 하나(조각 한 번 누름 + 정해요)
 *   어려움 = 받침까지 순서대로(받침 없는 글자는 「없음」 조각 — 받침 차례에 틀 아래 덧칸이 잠깐 열려요) + B 의 빈칸 둘
 * 글자 틀 배치(2026-12-07): 칸 위치·비율은 첫 화면부터 목표 글자의 정석(세로형·가로형·합성형 + 받침 칸 · JMHangulLogic.frameFor) — 학생이 고르는 조각·단계와 상관없이 바뀌지 않아요
 *   「누르고 있기」 = 시안 C 에서 가져온 것: 낱말이 완성된 뒤 누르고 있는 동안 글자 소리를 천천히 이어 들려줘요(보상)
 * 규칙: 소리값 중심(그·느·아) · 학생이 고른 뒤 「정해요」로 확정(자동 고정 없음) · 틀려도 빨강·X·감점 없이 조각이 제자리로, 시간이 지나면 도움이 한 칸씩(반짝 → 손가락 → 틀린 보기 흐리게)
 * 계산(정답·문항·별·기록)은 js/hangul-logic.js, 낱말·그림은 js/hangul-words.js 한 곳. 이 파일은 그리기·눌림·소리·저장만 해요.
 * 저장(이 기기에만, 이름·사진 없음): 'jm.level.hangul' = {level, hintSec, scope, words:{수준:[낱말]}, days:{날짜:{n,ind}}} (다른 칸은 지우지 않고 합쳐 저장 — saveRec) · 'jm.hangul.log' = 최근 20회(점수·수준·틀린 자모)
 * 움직임: 느리고 번쩍임 없이. ?fx=lite · prefers-reduced-motion · html.mg-zoom 에서는 이동 없이 바로 놓여요. 이름은 hf- 로 시작해요.
 * 선생님 설정: 톱니(위쪽)를 0.7초 꾹 누르기 → 처음 수준 · 만들 범위 · 도움 기다리는 시간 · 낱말 고르기 · 최근 기록.
 * 긴 낱말을 범위 'chunks'·'all' 로 만들 때: 덩어리가 끝날 때마다 「한 덩어리 완성!」 쉬기 + 「여기까지」(그만 만들고 결과 — 별은 만든 비율까지 반영).
 * 글자 보기 힌트(2026-12-07): 만드는 중 그림을 누르면 낱말 소리 + 그림 아래 낱말 칸(긴 낱말은 위 미리보기 줄)에 목표 낱말이 부드럽게 나타났다가 peekSec 뒤 사라져요
 *   (peekFrame 이면 지금 글자 틀에도 견본이 연하게). 「👁 글자 보기」 토글(aria-pressed)을 켜면 계속 보여요(쉬움은 켜진 채 시작). 쓰면 그 칸은 「도움 받음」(peekCountsHelp) —
 *   규칙은 JMHangulLogic.peekIsHelp/markPeek 한 곳. 도움 사다리 1단계부터 그림 테두리가 은은하게 빛나 「그림을 누르면 글자가 보여요」를 알려요.
 */
(function (global) {
  'use strict';
  var L = global.JMHangulLogic || (typeof require === 'function' ? require('./hangul-logic.js') : null);
  var Wd = global.JMHangulWords || (typeof require === 'function' ? require('./hangul-words.js') : null);
  var LSK = 'jm.level.hangul', LOGK = 'jm.hangul.log';
  var BASE = (function () { try { var s = global.document && global.document.currentScript && global.document.currentScript.src; return s ? s.replace(/js\/hangul-flip\.js[^\/]*$/, '') : ''; } catch (e) { return ''; } })();
  var PRAISE = ['잘했어요!', '맞아요!', '멋져요!', '좋아요!'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
  function usage(type, detail) { try { global.document.dispatchEvent(new global.CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function store() { try { return global.localStorage; } catch (e) { return null; } }
  function loadJson(k, def) { try { var s = store(), v = s && JSON.parse(s.getItem(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
  function saveJson(k, v) { try { var s = store(); if (s) s.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function loadRec() { var r = loadJson(LSK, {}); return r && typeof r === 'object' && !Array.isArray(r) ? r : {}; }
  /** 'jm.level.hangul' 일부 칸만 고쳐 저장(다른 칸 — input 등 — 은 그대로 두고 합쳐요) */
  function saveRec(patch) { var r = loadRec(); Object.keys(patch || {}).forEach(function (k) { r[k] = patch[k]; }); saveJson(LSK, r); return r; }
  /** 조작 방식: 'dial'(다이얼 돌리기, js/hangul-dial.js 가 있을 때만) · 그 밖은 'tap'(눌러서 붙이기) */
  function inputOf(x) { return x === 'dial' ? 'dial' : 'tap'; }
  function Dl() { return global.JMHangulDial || null; }
  /** 넘어가는 빠르기: 조각이 날아가는 시간·글자가 합쳐진 뒤 쉬는 시간에 곱해요 */
  var PACE = { normal: 0.5, slow: 1 };
  function paceOf(x) { return x === 'slow' ? 'slow' : 'normal'; }
  /** 글자 짝꿍이 화면을 다 덮는 동안 뒤 상황판은 쉬어요(hf-cover: 안 보이는 장면을 안 그림). 급식판처럼 상황판 창 속(iframe)에서 열리면 바깥 상황판의 움직임만 멈춰요(hf-behind) */
  function restBoard(on, full) {
    function put(w, cls) { try { w.document.documentElement.classList.toggle(cls, on); if (w.JMFxLite && w.JMFxLite.sync) w.JMFxLite.sync(); } catch (e) {} }
    if (full) put(global, 'hf-cover');
    try { if (global.parent && global.parent !== global) put(global.parent, 'hf-behind'); } catch (e) {}
  }
  function reduced() {
    try { var cl = global.document && global.document.documentElement.classList; if (cl && (cl.contains('fx-lite') || cl.contains('mg-zoom'))) return true; return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  /* ===== 소리 함수 한 곳: 브라우저 음성(ko-KR) + Web Audio 「딩」. 녹음으로 바꿀 때 sayMap 에 파일만 적으면 돼요 ===== */
  var sayMap = {};   // 예: sayMap['아'] = 'sounds/hangul/a.mp3'
  var AC = null;
  function ac() { try { var C = global.AudioContext || global.webkitAudioContext; if (!C) return null; AC = AC || new C(); if (AC.state === 'suspended') AC.resume(); return AC; } catch (e) { return null; } }
  function tone(freqs, gap, vol, len) {
    var c = ac(); if (!c) return; var t = c.currentTime;
    freqs.forEach(function (f, i) {
      var o = c.createOscillator(), g = c.createGain(), t0 = t + i * gap; o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t0 + len);
      o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + len + 0.05);
    });
  }
  var sound = {
    sayMap: sayMap,
    say: function (text) {
      try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
      if (!text) return;
      try {
        if (sayMap[text]) { var a = new global.Audio(sayMap[text]); a.play().catch(function () {}); return; }
        if (!global.speechSynthesis) return;
        var u = new global.SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.8; global.speechSynthesis.speak(u);
      } catch (e) {}
    },
    ding: function () { tone([784], 0, 0.07, 0.45); },
    praise: function () { tone([523, 659, 784], 0.13, 0.07, 0.5); }
  };

  /* ===== 작은 그림 ===== */
  var ICON = {
    spk: '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    mute: '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    chk: '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    tap: '<svg viewBox="0 0 48 48" aria-hidden="true" width="100%" height="100%"><circle cx="24" cy="24" r="6" fill="currentColor"/><circle cx="24" cy="24" r="13" fill="none" stroke="currentColor" stroke-width="3.5"/><circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="3" opacity=".55"/></svg>',
    arrow: '<svg viewBox="0 0 48 48" aria-hidden="true" width="100%" height="100%"><path d="M24 6v28M11 23l13 14 13-14" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="44" r="3" fill="currentColor"/></svg>',
    split: '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="8" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="14" y="6" width="8" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
    join: '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="9" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="12" y="6" width="9" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>',
    hold: '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
    redo: '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 11-3-6.2M20 3v5h-5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    back: '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    next: '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    eyeOn: '<svg class="hf-ic hf-eyei" viewBox="0 0 24 24" aria-hidden="true"><path d="M1.8 12S5.5 5 12 5s10.2 7 10.2 7S18.5 19 12 19 1.8 12 1.8 12z" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.8" fill="currentColor"/></svg>',
    eyeOff: '<svg class="hf-ic hf-eyei" viewBox="0 0 24 24" aria-hidden="true"><path d="M1.8 12S5.5 5 12 5s10.2 7 10.2 7S18.5 19 12 19 1.8 12 1.8 12z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M4 3.5l16 17" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>'
  };
  var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="hf-ps" d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8l-5.8 3.3 1.4-6.4L2.7 9.3l6.5-.7z"/></svg>';
  var ROLE_NM = { c: '자음', v: '모음', v2: '모음', f: '받침', f2: '받침' };
  function roleCls(r) { return r === 'c' ? 'hf-cons' : r === 'v' || r === 'v2' ? 'hf-vow' : 'hf-fin'; }
  var NONE = L.NONE;
  var LDESC = { easy: '쉬운 글자만 만들어요 · 긴 낱말은 한 덩어리', normal: '쌍자음·ㅐㅒㅔㅖ까지 · 긴 낱말은 두 덩어리', hard: '모든 글자 · 받침·겹받침까지' };   // 낱말 목록(급식 등)으로 열 때 수준 설명
  var LDESC_S = { chunks: { easy: '쉬운 글자만 · 긴 낱말은 덩어리 전부', normal: '쌍자음·ㅐㅒㅔㅖ까지 · 덩어리 전부' }, all: { easy: '모든 글자 · 순서대로 · 보기 2개', normal: '모든 글자 · 빈칸 하나 · 보기 3개', hard: '모든 글자 · 받침·겹받침까지' } };   // 범위별 수준 설명

  // ═════════ 열기 ═════════
  function open(host, options) {
    options = options || {};
    var doc = global.document; host = host || doc.body;
    var tempo = +options.tempo > 0 ? +options.tempo : 1;
    var st = { phase: 'pick', lv: null, home: 1, closed: false, timers: [], sound: true, hintSec: L.HINT_BASE, cursor: 0, round: [], wi: 0, word: '', syls: [], steps: [], pi: 0, ci: 0,
      doneSyl: [], recs: [], ready: false, retry: false, orient: 'v', pk: { todo: [], pend: null, ht: [], fing: null, rec: null }, hold: null, demo: null, sum: null,
      items: {}, list: null, src: options.source || '', startIdx: 0, pre: {}, long: false, chunks: [], win: { a: 0, b: 0 }, heard: false, scope: 'level', made: null };
    var rec0 = loadRec();
    st.scope = L.clampScope(options.scope || rec0.scope);   // 부르는 곳(위치별 설정)이 주면 그것, 아니면 선생님 기본 범위
    st.input = inputOf(options.input || rec0.input);       // 조작: 'tap' 눌러서 붙이기(기본) · 'dial' 다이얼 돌리기(js/hangul-dial.js, 없으면 tap)
    st.pace = paceOf(options.pace || rec0.pace);
    st.home = L.clampLevel(rec0.level) || 1; st.hintSec = L.clampHint(rec0.hintSec != null ? rec0.hintSec : L.HINT_BASE);
    st.po = L.peekOpts(rec0, options); st.show = false; st.showBase = false; st.peekT = 0;   // 글자 보기 힌트: 설정 · 고정 토글 상태 · 기본 조건(쉬움·처음부터 보이기) · 잠깐 보기 타이머
    var root = doc.createElement('div');
    root.className = 'hf-root' + (host === doc.body ? ' hf-fixed' : '') + (reduced() ? ' hf-still' : '') + (st.po.peekFrame ? ' hf-pkfr' : '');
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '글자 짝꿍'); root.setAttribute('data-ph', 'pick');
    root.innerHTML =
      '<div class="hf-in"><section class="hf-stage" data-lv="">' +
      '<div class="hf-top"><button type="button" class="hf-rb hf-back" data-a="back" aria-label="뒤로" hidden>' + ICON.back + '</button>' +
      '<div class="hf-mascot"><img class="hf-mimg" src="' + esc(BASE + 'img/mascot/mascot_idle.png') + '" alt="정이와 무니"></div>' +
      '<div class="hf-bubble" aria-live="polite"></div>' +
      '<button type="button" class="hf-rb hf-snd" data-a="snd" aria-pressed="true" aria-label="소리 켜기 끄기">' + ICON.spk + '</button>' +
      '<button type="button" class="hf-rb hf-gear" data-a="gear" aria-label="선생님 설정(꾹 누르기)">⚙</button>' +
      '<button type="button" class="hf-rb hf-x" data-a="close" aria-label="닫기">✕</button></div>' +
      '<div class="hf-hero"></div><div class="hf-work"></div></section><div class="hf-layer"></div></div>';
    root.style.setProperty('--pace', PACE[st.pace]);
    host.appendChild(root); restBoard(true, host === doc.body); global.addEventListener('pagehide', restOff);
    function restOff() { global.removeEventListener('pagehide', restOff); if (!doc.querySelector('.hf-root')) restBoard(false, true); }
    var stage = root.querySelector('.hf-stage'), layer = root.querySelector('.hf-layer'), hero = root.querySelector('.hf-hero'), work = root.querySelector('.hf-work');
    function $(s, r) { return (r || root).querySelector(s); }
    function $$(s, r) { return Array.prototype.slice.call((r || root).querySelectorAll(s)); }
    function still() { return reduced(); }
    function later(fn, ms) {
      var t = setTimeout(function () { if (st.closed) return; if (!root.isConnected) { close(true); return; } fn(); }, Math.max(0, ms * tempo)); st.timers.push(t); return t;
    }
    /** 넘어가는 빠르기를 곱한 기다림(도움 사다리처럼 학생을 기다려 주는 시간에는 later 를 그대로 써요) */
    function paced(fn, ms) { return later(fn, ms * PACE[st.pace]); }
    function clearTimers() { st.timers.forEach(clearTimeout); st.timers = []; }
    function soundOn() { return st.sound && (options.soundOn ? !!options.soundOn() : true); }
    function say(t) {
      if (!soundOn()) { return; }
      if (options.speak) { try { options.speak(t); } catch (e) {} return; }
      (sound.say)(t);
    }
    function ding() { if (!soundOn()) return; if (options.chime) { try { options.chime(); } catch (e) {} return; } sound.ding(); }
    function praiseSnd() { if (!soundOn()) return; if (options.chime && options.speak) { try { options.chime(); } catch (e) {} return; } sound.praise(); }
    function dingSay(text) { ding(); if (text) later(function () { say(text); }, 140); }
    function msg(html, cls) { var m = $('.hf-bubble'); m.className = 'hf-bubble' + (cls ? ' ' + cls : ''); m.innerHTML = html; }
    function setPhase(p) { st.phase = p; root.setAttribute('data-ph', p); $('.hf-back').hidden = p === 'pick'; }
    function lvId() { return st.lv ? st.lv.id : 'easy'; }
    function setSnd(on) { st.sound = on; var b = $('.hf-snd'); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.innerHTML = on ? ICON.spk : ICON.mute; if (!on) { try { global.speechSynthesis && global.speechSynthesis.cancel(); } catch (e) {} } }

    // ── 낱말 꾸러미: 직접 지정(목록·공급자) → 선생님이 고른 것 → 수준별 기본 ──
    function setList(arr) {
      st.list = []; st.items = {};
      (arr || []).forEach(function (x) {
        var e = Wd.item ? Wd.item(x, options.source) : (typeof x === 'string' ? { word: x } : x);
        if (!e || !e.word || st.items[e.word]) return; st.items[e.word] = e; st.list.push(e.word);
        if (!st.src && e.source && e.source !== 'basic') st.src = e.source;
      });
      if (options.startWord) {
        var sw = Wd.item ? Wd.item(options.startWord, options.source) : { word: String(options.startWord) };
        if (sw && sw.word) { var k = st.list.indexOf(sw.word); if (k < 0) { st.items[sw.word] = st.items[sw.word] || sw; st.list.unshift(sw.word); k = 0; } st.startIdx = k; }
      }
      if (!st.list.length) st.list = null;
    }
    function picHtml(w) { return Wd.pic(st.items[w] || w, { source: st.src }); }
    function sayOf(w) { var e = st.items[w]; return (e && e.say) || w; }
    function srcInfo() { return st.src && Wd.sourceInfo ? Wd.sourceInfo(st.src) : null; }
    function wordsFor(id) {
      var arr = null;
      if (st.list && st.list.length) return st.list.slice();
      var sv = loadRec().words && loadRec().words[id]; if (Array.isArray(sv)) arr = sv;
      if (arr) { arr = arr.filter(function (w, i) { return typeof w === 'string' && L.wordOk(w) && arr.indexOf(w) === i; }); if (arr.length) return arr; }
      return Wd.defaults(id);
    }

    // ── 레이어 위 조각: 칸·트레이에 놓기(날아가기) ──
    var PCS = [], followT = 0;
    function rectIn(el) { var A = layer.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - A.left, y: r.top - A.top, w: r.width, h: r.height }; }
    /** 조각이 날아가는 움직임: 자리는 바로 바꾸고 transform 만 움직여요(매 장면 배치를 다시 계산하지 않아 느린 기기에서도 부드러워요) */
    function fly(pc, from, dur) {
      if (pc._fly) { pc._fly.cancel(); pc._fly = null; }
      if (!dur || still() || !pc.animate) return;
      var to = pc.getBoundingClientRect(), k = Math.min(from.width, from.height) / Math.max(1, Math.min(to.width, to.height));
      var dx = from.left + from.width / 2 - to.left - to.width / 2, dy = from.top + from.height / 2 - to.top - to.height / 2;
      pc._fly = pc.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')' }, { transform: 'none' }], { duration: dur * PACE[st.pace] * tempo, easing: 'ease-in-out' });
    }
    function place(pc, tg, dur) {
      if (!tg || !tg.isConnected) return;
      var from = dur ? pc.getBoundingClientRect() : null;
      var r = rectIn(tg), k = +(tg.dataset.k || 0.88), sz = Math.min(r.w, r.h) * k;
      if (pc._tg && pc._tg !== tg && pc._tg.classList) pc._tg.classList.remove('hf-filled');
      pc._tg = tg;
      if (tg.classList.contains('hf-slot')) {   // 글자 틀 칸: 칸을 꽉 채우는 조각
        tg.classList.add('hf-filled');
        var w = r.w * 0.9, h = r.h * 0.9; pc.classList.add('hf-inslot');
        pc.style.left = (r.x + (r.w - w) / 2) + 'px'; pc.style.top = (r.y + (r.h - h) / 2) + 'px'; pc.style.width = w + 'px'; pc.style.height = h + 'px'; pc.style.fontSize = Math.min(h * 0.98, w * 0.88) + 'px';
      } else {
        pc.classList.remove('hf-inslot');
        pc.style.left = (r.x + (r.w - sz) / 2) + 'px'; pc.style.top = (r.y + (r.h - sz) / 2) + 'px'; pc.style.width = sz + 'px'; pc.style.height = sz + 'px'; pc.style.fontSize = (sz * 0.55) + 'px';
      }
      if (dur) fly(pc, from, dur);
    }
    function relayout() { PCS.forEach(function (p) { place(p, p._tg, 0); }); }
    function follow(ms) { var t0 = global.performance.now(); global.cancelAnimationFrame(followT); (function f(now) { relayout(); if (now - t0 < ms) followT = global.requestAnimationFrame(f); })(t0); }
    function mkPiece(j, r, tg, cls) {
      var b = doc.createElement('button'); b.type = 'button'; b.className = 'hf-pc ' + roleCls(r) + (j === NONE ? ' hf-none' : '') + (cls ? ' ' + cls : ''); b.dataset.j = j; b.dataset.r = r;
      b.setAttribute('aria-label', j === NONE ? '받침 없음' : ROLE_NM[r] + ' ' + j);
      b.innerHTML = '<i class="hf-mk hf-mk-' + r + '"></i><span class="hf-g">' + esc(j === NONE ? '없음' : j) + '</span>';
      layer.appendChild(b); PCS.push(b); place(b, tg, 0); return b;
    }
    function rmPiece(p) { var i = PCS.indexOf(p); if (i >= 0) PCS.splice(i, 1); if (p.parentNode) p.parentNode.removeChild(p); }
    function clearLayer() { PCS.slice().forEach(rmPiece); $$('.hf-fing', layer).forEach(function (x) { x.remove(); }); }
    function fingerAt(el) {
      var r = rectIn(el), f = doc.createElement('div'); f.className = 'hf-fing'; f.innerHTML = ICON.arrow; layer.appendChild(f);
      var w = f.offsetWidth; f.style.left = (r.x + r.w / 2 - w / 2) + 'px'; f.style.top = Math.max(0, r.y - w - 4) + 'px'; return f;
    }

    // ── 낱말 줄(그림 아래 글자 카드 + 별) ──
    var STARI = STAR;
    function sylCls(i) {
      var building = st.phase === 'build', pre = !!st.pre[i];
      var cls = st.ready || st.phase === 'done' ? 'hf-done' : (st.doneSyl[i] ? 'hf-done' : 'hf-blank'), cur = building && i === st.ci && !st.doneSyl[i];   // 아직 안 만든 칸의 견본 글자는 root 의 hf-showw(고정)·hf-peeking(잠깐) 이 보여 줘요(쉬움은 켜진 채 시작)
      return cls + (pre && st.phase !== 'done' ? ' hf-pre' : '') + (cur ? ' hf-cur' : '');
    }
    function drawWrow() {
      var h = '', pg = '', wr = $('.hf-wrow'); if (!wr) return;
      if (st.long && st.phase !== 'intro') {   // 긴 낱말: 만드는 동안은 그림 아래 줄 대신 작업 칸 위 미리보기 줄(drawPv), 별은 덩어리마다
        wr.innerHTML = ''; wr.hidden = true;
        st.chunks.forEach(function (c) { var all = true, cur = false; for (var i = c.a; i < c.a + c.n; i++) { if (!st.doneSyl[i] && st.phase !== 'done') all = false; if (i === st.ci && st.phase === 'build') cur = true; } pg += '<i class="' + (all ? 'hf-done' : cur ? 'hf-cur' : '') + '">' + STARI + '</i>'; });
        var pr0 = $('.hf-prog'); if (pr0) pr0.innerHTML = pg; drawPv(); return;
      }
      wr.hidden = false;
      var cb = {}; if (st.long) st.chunks.forEach(function (c) { if (c.a) cb[c.a] = 1; });
      st.syls.forEach(function (s, i) {
        var c = sylCls(i) + (cb[i] ? ' hf-cb' : '');
        h += '<button type="button" class="hf-wc ' + c + '" data-i="' + i + '" aria-label="' + esc(s.ch) + ' 소리 듣기">' + esc(s.ch) + '</button>';
        pg += '<i class="' + (st.doneSyl[i] || st.phase === 'done' ? 'hf-done' : (/hf-cur/.test(c) ? 'hf-cur' : '')) + '">' + STARI + '</i>';
      });
      wr.innerHTML = h; var pr = $('.hf-prog'); if (pr) pr.innerHTML = pg; fitHero();
    }
    /** 긴 낱말 전체 미리보기 줄: 덩어리 경계 · 지금 덩어리 강조 · 12~16글자도 한 줄 또는 두 줄(칸 ≥ 28px) */
    function drawPv() {
      var pv = $('.hf-pv'), col = $('.hf-col'); if (!pv || !col || !st.long) return;
      var W = Math.max(120, col.clientWidth - 4), H = col.clientHeight || 400, maxC = Math.max(30, Math.min(64, Math.round(H * 0.13)));
      var fp = L.fitPreview(st.chunks.map(function (c) { return c.n; }), W, { maxCell: maxC, minCell: 28 }), curC = st.phase === 'build' ? L.chunkOf(st.chunks, st.ci) : null;
      pv.style.setProperty('--pc', fp.cell + 'px'); pv.style.setProperty('--pg', fp.gap + 'px'); pv.style.setProperty('--pcg', fp.cgap + 'px');
      pv.innerHTML = fp.rows.map(function (row) {
        return '<div class="hf-pvr">' + row.map(function (ci) {
          var c = st.chunks[ci], h = '';
          for (var i = c.a; i < c.a + c.n; i++) h += '<button type="button" class="hf-pvs hf-wc ' + sylCls(i) + '" data-i="' + i + '" aria-label="' + esc(st.syls[i].ch) + ' 소리 듣기">' + esc(st.syls[i].ch) + '</button>';
          return '<span class="hf-pvc' + (curC && curC.i === ci ? ' hf-cur' : '') + '" data-c="' + ci + '">' + h + '</span>';
        }).join('') + '</div>';
      }).join('');
      var ph = pv.offsetHeight || fp.h; col.style.setProperty('--pvh', (ph + Math.max(6, Math.round(fp.cell * 0.3))) + 'px');
    }
    function fitHero() {
      var wr = $('.hf-wrow'); if (!hero || !wr || !st.syls.length || wr.hidden) return;
      var eye = $('.hf-eye'), wl = $('.hf-wline'), ew = eye ? eye.offsetWidth + 10 : 0;
      var n = st.syls.length, pic = $('.hf-pic'), pw = pic ? pic.offsetWidth : 160, avail = Math.max(120, hero.clientWidth - 6), gapK = 0.08;
      function wcFor(av) { return Math.min(pw * 0.4, av / (n + (n - 1) * gapK + (st.long ? (st.chunks.length - 1) * 0.4 : 0))); }
      var wc = wcFor(avail - ew), stack = !!eye && !st.long && wc < 34 && wcFor(avail) > wc;   // 옆에 두면 낱말 칸이 너무 작아지면(가로 폰 6글자 등) 「글자 보기」 단추를 낱말 줄 아래로(긴 낱말은 줄이 두 줄로 접혀서 그대로)
      if (wl) wl.classList.toggle('hf-wl2', stack); if (stack) { wc = wcFor(avail); avail = Math.max(120, hero.clientWidth - 6); } else avail = Math.max(90, avail - ew);
      wc = Math.max(26, Math.floor(wc)); hero.style.setProperty('--wc', wc + 'px');
      var rowW = n * wc + (n - 1) * Math.max(4, wc * gapK), sc = st.phase === 'done' ? Math.min(1.12, avail / rowW) : 1;
      wr.style.transform = sc > 1.01 ? 'scale(' + sc.toFixed(3) + ')' : 'none'; wr.style.marginBottom = sc > 1.01 ? Math.round(wc * (sc - 1) * 0.5) + 'px' : '0';
    }
    function chipText() {
      var step = st.steps[st.pi], nm = { see: '구경', demo: '시범', seq: '순서대로', one: '빈칸 하나', two: '빈칸 둘' }[step && step.kind] || '';
      var si = srcInfo(), cc = st.long && st.phase === 'build' ? L.chunkOf(st.chunks, st.ci) : null;
      return (si ? '<span aria-hidden="true">' + esc(si.icon) + '</span> ' : '') + esc(st.lv.name) + ' · ' + st.syls.length + '글자 · ' + (st.wi + 1) + '/' + st.round.length + '번째' +
        (cc ? ' · 덩어리 ' + (cc.i + 1) + '/' + st.chunks.length : '') + (nm && st.phase === 'build' ? ' · ' + nm : '');
    }
    function heroHtml() {
      return '<div class="hf-hr"><button type="button" class="hf-pic" data-a="pic" aria-label="그림 누르면 낱말 소리 · 만드는 중에는 글자가 잠깐 보여요">' + picHtml(st.word) + '<span class="hf-tap" aria-hidden="true">' + ICON.tap + '</span></button>' +
        '<div class="hf-wline"><div class="hf-wrow"></div><span class="hf-eyebox">' + eyeHtml() + '</span></div><div class="hf-prog" aria-hidden="true"></div></div><div class="hf-chip"></div>';
    }

    // ── 글자 틀 줄(Strip): 낱말 글자 수만큼 틀을 한 번 만들고 위치·크기만 layoutFrames 로 ──
    var Strip = { fr: [], ph: null, ro: null };
    function stripEl() { return $('.hf-strip'); }
    /** 틀 줄에 보일 글자 범위: 보통 낱말 전체, 긴 낱말은 그 글자가 든 덩어리 */
    function winFor(si) { var n = st.syls.length; if (!st.long || si == null || si < 0) return { a: 0, b: n }; var c = L.chunkOf(st.chunks, si) || st.chunks[0]; return { a: c.a, b: c.a + c.n }; }
    function frameOf(i) { return Strip.fr[i - st.win.a] || null; }
    function ensureWin(i) { if (!stripEl() || i < st.win.a || i >= st.win.b) stripBuild(winFor(i)); }
    function stripBuild(win) {
      win = win || winFor(-1); st.win = win;
      work.innerHTML = '<div class="hf-col' + (st.long ? ' hf-long' : '') + '">' + (st.long ? '<div class="hf-pv" aria-label="낱말 전체"></div>' : '') + '<div class="hf-strip hf-nt"></div></div><div class="hf-side"></div>';
      var el = stripEl(); Strip.fr = [];
      if (global.ResizeObserver) { if (Strip.ro) Strip.ro.disconnect(); Strip.ro = new global.ResizeObserver(function () { stripApply(true); relayout(); }); Strip.ro.observe(el); }
      if (st.long) drawPv();
      for (var i = win.a; i < win.b; i++) {
        var sy = st.syls[i], f = doc.createElement('div'); f.className = 'hf-fr hf-todo' + (lvId() === 'easy' ? ' hf-ez' : '') + (st.pre[i] ? ' hf-pre' : ''); f.dataset.i = i;
        f.innerHTML = '<span class="hf-ord" aria-hidden="true"><span class="hf-ordn">' + (i + 1) + '</span><span class="hf-ordc">' + esc(sy.ch) + '</span></span>'; el.appendChild(f); Strip.fr.push(f);   // 견본 글자(hf-ordc)는 글자 보기가 켜졌을 때만
      }
      var ph = doc.createElement('div'); ph.className = 'hf-fph'; el.appendChild(ph); Strip.ph = ph;
      stripApply(true);
      global.requestAnimationFrame(function () { global.requestAnimationFrame(function () { el.classList.remove('hf-nt'); }); });
    }
    function stripApply(quiet) {
      var el = stripEl(); if (!el || !Strip.fr.length) return;
      var W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
      var hearing = st.steps[st.pi] && st.steps[st.pi].kind === 'hear' && st.phase === 'build', fin = st.phase === 'done' || hearing;
      var Lay = L.layoutFrames(Strip.fr.length, W, H, st.ci - st.win.a, { final: fin, vw: root.clientWidth || W, vh: root.clientHeight || H });
      st.lay = Lay; el.dataset.lm = Lay.mode;
      Strip.fr.forEach(function (f, k) {
        var i = st.win.a + k, r = Lay.rect[k], act = !fin && st.phase === 'build' && i === st.ci, done = fin || (!!st.doneSyl[i] && !act), pre = !!st.pre[i] && st.phase !== 'done';
        f.style.left = r.x + 'px'; f.style.top = r.y + 'px'; f.style.width = r.w + 'px'; f.style.height = r.h + 'px'; f.style.opacity = r.vis ? 1 : 0; f.style.pointerEvents = pre && !act ? 'auto' : 'none';
        f.classList.toggle('hf-pre', pre && !act);
        f.style.borderRadius = Math.round(r.w * 0.07) + 'px';
        if (!act) f.style.borderWidth = Math.max(2, Math.round(r.w * 0.015)) + 'px'; else f.style.borderWidth = '';
        f.classList.toggle('hf-act', act); f.classList.toggle('hf-sm', !act);
        if (!act) {
          f.classList.toggle('hf-done', done); f.classList.toggle('hf-todo', !done); f.classList.toggle('hf-glyphon', done);
          if (done && !f.querySelector('.hf-glyph')) { var g = doc.createElement('div'); g.className = 'hf-glyph'; g.textContent = st.syls[i].ch; f.appendChild(g); }
        }
        f.dataset.state = act ? 'act' : done ? 'done' : 'todo';
      });
      var ph = Strip.ph; if (ph && Lay.holder) { ph.style.left = Lay.holder.x + 'px'; ph.style.top = Lay.holder.y + 'px'; ph.style.width = Lay.holder.w + 'px'; ph.style.height = Lay.holder.h + 'px'; }
      if (!quiet) follow(520);
    }
    /** 글자 틀 칸 배치 = 목표 글자(정답 음절) 하나로 처음부터 정해요(JMHangulLogic.frameFor). 학생이 어떤 조각을 고르든·어느 단계든 바뀌지 않아요 */
    function applyFrame(fr, s) {
      var t = L.frameFor(s, lvId());
      ['c', 'v', 'v2', 'f', 'f2'].forEach(function (r) { var a = t[r] || [0, 0, 0, 0]; fr.style.setProperty('--' + r + 'x', a[0]); fr.style.setProperty('--' + r + 'y', a[1]); fr.style.setProperty('--' + r + 'w', a[2]); fr.style.setProperty('--' + r + 'h', a[3]); });
      fr.dataset.o = t.o; fr.dataset.hf = t.hasF ? '1' : '0'; fr.dataset.dbl = t.f2 ? '1' : '0'; fr.dataset.gf = t.ghostF ? '1' : '0'; st.orient = t.o;
      return t;
    }
    function slotsHtml(s, roles) {
      return roles.map(function (r) { return '<div class="hf-slot hf-' + r + '" data-r="' + r + '"><i class="hf-mk hf-mk-' + r + '"></i></div>'; }).join('') + '<div class="hf-peekg" aria-hidden="true">' + esc(s.ch) + '</div><div class="hf-glyph" aria-hidden="true">' + esc(s.ch) + '</div>';
    }
    /** 활성 틀로 만들기: 틀 속 칸을 새로 그리고 틀 줄을 다시 계산 */
    function showSyl(i) {
      ensureWin(i);
      var s = st.syls[i], fr = frameOf(i), roles = L.rolesOf(s, lvId()), gf = L.frameFor(s, lvId()).ghostF;
      st.ci = i; Strip.fr.forEach(function (f) { f.classList.remove('hf-lit'); }); layer.classList.remove('hf-gfon');
      // 칸 배치는 첫 화면부터 정석(세로형·가로형·합성형 + 받침 칸) — 받침 없는 글자의 어려움 「없음」 덧칸만 그 차례에 잠깐 열려요(openF)
      fr.className = 'hf-fr hf-act' + (gf ? ' hf-fclosed' : '') + (lvId() === 'easy' ? ' hf-ez' : ''); fr.innerHTML = slotsHtml(s, roles);
      applyFrame(fr, s); drawWrow(); stripApply(); return fr;
    }
    function activeFr() { return frameOf(st.ci); }
    function slotEl(r) { var fr = activeFr(); return fr ? $('.hf-slot.hf-' + r, fr) : null; }
    function setSide(html) { var sd = $('.hf-side'); if (sd) sd.innerHTML = html; work.classList.toggle('hf-dialmode', /hf-dialbox/.test(html)); return sd; }
    /** 받침 없는 글자(어려움)의 「없음」 덧칸: 받침 차례에만 틀 아래쪽에 겹쳐 열려요(자음·모음 조각은 잠깐 흐리게). 틀 칸 배치는 그대로 */
    function openF() { var fr = activeFr(); if (!fr || !fr.classList.contains('hf-fclosed')) return; fr.classList.remove('hf-fclosed'); layer.classList.add('hf-gfon'); }
    function closeF() { var fr = activeFr(); if (!fr || fr.dataset.gf !== '1') return; fr.classList.add('hf-fclosed'); layer.classList.remove('hf-gfon'); }
    function lockPiece(r, j) { var sl = slotEl(r); if (!sl) return null; sl.dataset.lock = '1'; sl.classList.add('hf-on'); return mkPiece(j, r, sl, 'hf-lock'); }

    // ── 고르기 도구: 조각 한 번 누르면 날아가 붙고 「정해요」로 확정 ──
    var pk = st.pk;
    function pkRole(t) {
      var one = st.steps[st.pi] && st.steps[st.pi].kind !== 'seq';
      if (t.r === 'c') return one ? '빠진 첫 조각을 골라요' : '첫 칸에 들어갈 조각을 골라요';
      if (t.r === 'v') return st.syls[st.ci] && st.syls[st.ci].cmpV ? '모음의 아래(가로) 조각을 골라요' : (one ? '빠진 모음 조각을 골라요' : '이번엔 모음 조각이에요');
      if (t.r === 'v2') return '모음의 오른쪽(세로) 조각을 골라요';
      if (t.r === 'f2') return '받침 두 번째 조각을 골라요';
      if (t.r === 'f' && st.syls[st.ci] && st.syls[st.ci].dblF) return '받침 첫 번째 조각을 골라요';
      return t.j === NONE || lvId() === 'hard' ? '받침이 있으면 받침 조각, 없으면 「없음」을 골라요' : (one ? '빠진 받침 조각을 골라요' : '받침 조각이 아래로 와요');
    }
    function pkBegin(todo, onDone) { pk.todo = todo.slice(); pk.pend = null; pk.onDone = onDone; pkPool(); }
    function pkStop() { pkClearHint(); pk.pend = null; if (st.dial) { st.dial.destroy(); st.dial = null; } }
    function pkPool() {
      PCS.filter(function (p) { return !p.classList.contains('hf-lock'); }).forEach(rmPiece);
      var t = pk.todo[0]; if (!t) return;
      if (t.r === 'f') openF();   // 받침 없는 글자(어려움): 「없음」 덧칸이 이 차례에 열려요
      var list = L.poolFor(lvId(), t.r, t.j, st.pi * 5 + st.ci * 3 + pk.todo.length + st.wi), tray = $('.hf-tray'); tray.innerHTML = ''; var n = list.length;
      tray.style.setProperty('--tc', n <= 4 ? n : Math.ceil(n / 2));
      list.forEach(function (it) {
        var c = doc.createElement('div'); c.className = 'hf-tc'; c.dataset.k = '.9'; tray.appendChild(c);
        var p = mkPiece(it.j, it.r, c); p._home = c; p.onclick = function () { pkPick(p); };
      });
      var ok = $('.hf-ok'); ok.disabled = true;
      pk.rec = { w: st.word, si: st.ci, r: t.r, j: t.j, wrong: 0, help: 0 };
      $$('.hf-slot', activeFr()).forEach(function (s) { s.classList.toggle('hf-next', !s.dataset.lock && s.dataset.r === t.r); });
      msg(pkRole(t)); pkArm(false);
      global.requestAnimationFrame(relayout); setTimeout(relayout, 120);
    }
    function pkPick(pc) {
      if (st.phase !== 'build' || !pk.todo.length) return;
      pkClearHint(); say(L.sndOf(pc.dataset.j, pc.dataset.r));   // 눌림 = 소리값
      if (pk.pend === pc) { pkRelease(pc); pkArm(false); return; }
      if (pk.pend) pkRelease(pk.pend);
      var slot = slotEl(pc.dataset.r); if (!slot || slot.dataset.lock) { pkArm(false); return; }
      pk.pend = pc; pc.classList.add('hf-att'); place(pc, slot, 1100);
      $('.hf-ok').disabled = false;
      msg(pc.dataset.j === 'ㅇ' && pc.dataset.r === 'c' ? 'ㅇ은 소리가 없는 조각이에요. 「정해요」를 눌러요' : pc.dataset.j === NONE ? '받침이 없어요. 「정해요」를 눌러요' : '붙었어요. 「정해요」를 눌러요');
      pkArm(false);
    }
    function pkRelease(pc) { pc.classList.remove('hf-att'); place(pc, pc._home, 1100); if (pk.pend === pc) pk.pend = null; var ok = $('.hf-ok'); if (ok) ok.disabled = !pk.pend; }
    function pkConfirm() {
      var pc = pk.pend; if (!pc || st.phase !== 'build') return; pkClearHint();
      var t = pk.todo[0], r = pc.dataset.r, slot = slotEl(r), given = { r: r, j: pc.dataset.j };
      if (L.judge(t, given)) {
        st.recs.push(peekRec(pk.rec)); usage('hf-right', lvId());
        pk.todo.shift(); pk.pend = null; pc.classList.remove('hf-att'); pc.classList.add('hf-lock'); slot.dataset.lock = '1'; slot.classList.add('hf-on'); slot.classList.remove('hf-next');
        $('.hf-ok').disabled = true;
        dingSay(L.sndOf(t.j, t.r));   // 딩 + 자모 소리 (칸 배치는 처음부터 목표 글자 그대로 — 모음을 정해도 바뀌지 않아요)
        if (r === 'f' && t.j === NONE && lvId() === 'hard') later(function () { closeF(); pc.classList.add('hf-fade'); pc.style.opacity = 0; }, 800);
        PCS.filter(function (p) { return !p.classList.contains('hf-lock'); }).forEach(function (p) { p.classList.add('hf-gone'); paced(function () { rmPiece(p); }, 800); });
        if (!pk.todo.length) { msg('모두 붙었어요', 'ok'); paced(pk.onDone, 1100); }
        else paced(function () { if (st.phase === 'build') pkPool(); }, 1000);
      } else {
        pk.rec.wrong++; usage('hf-wrong', lvId()); pkRelease(pc);   // 틀림: 소리·빨강·X 없이 조각이 부드럽게 돌아감
        msg('다시 골라 봐요. 소리를 들어 보세요', 'soft'); pkArm(true);
      }
    }
    function pkClearHint() {
      pk.ht.forEach(clearTimeout); pk.ht = []; peekCue(false);
      $$('.hf-pc.hf-hint,.hf-pc.hf-dim,.hf-btn.hf-hint', root).forEach(function (e) { e.classList.remove('hf-hint', 'hf-dim'); });
      if (pk.fing) { pk.fing.remove(); pk.fing = null; }
    }
    function pkArm(boost) {
      pkClearHint(); if (st.phase !== 'build' || !pk.todo.length) return;
      pk.ht = L.hintDelays(lvId(), st.hintSec, boost).map(function (d, i) { return setTimeout(function () { if (!st.closed && st.phase === 'build') pkHint(i + 1); }, Math.max(0, d * tempo)); });
      pk.ht.forEach(function (t) { st.timers.push(t); });
    }
    function pkHint(l) {
      var t = pk.todo[0]; if (!t) return;
      if (pk.rec) pk.rec.help = Math.max(pk.rec.help, l);
      peekCue(true);   // 1단계부터: 그림 테두리가 은은하게(그림을 누르면 글자가 보여요)
      var tg = PCS.filter(function (p) { return !p.classList.contains('hf-lock') && L.judge(t, { r: p.dataset.r, j: p.dataset.j }); })[0];
      var okBtn = $('.hf-ok');
      if (pk.pend && L.judge(t, { r: pk.pend.dataset.r, j: pk.pend.dataset.j })) {   // 맞는 조각을 붙여 두었으면 「정해요」를 알려요
        if (okBtn && !okBtn.disabled) { okBtn.classList.add('hf-hint'); if (l >= 2 && !pk.fing) { pk.fing = fingerAt(okBtn); msg('「정해요」를 눌러요', 'soft'); } } return;
      }
      if (!tg) return;
      tg.classList.add('hf-hint');
      if (l >= 2 && !pk.fing) { pk.fing = fingerAt(tg); msg('이 조각이에요', 'soft'); }
      if (l >= 3) PCS.forEach(function (p) { if (p !== tg && !p.classList.contains('hf-lock')) p.classList.add('hf-dim'); });
    }
    function sideHtml() { return '<div class="hf-tray"></div><button type="button" class="hf-btn hf-pri hf-big hf-ok" data-a="ok" disabled>' + ICON.chk + ' 정해요</button>'; }

    // ═════════ 흐름 ═════════
    function clearAll() { clearTimers(); pkStop(); if (st.hold) holdStop(true); global.cancelAnimationFrame(followT); }
    function hide(sel) { $$(sel).forEach(function (e) { e.remove(); }); }
    function showPicker() {
      clearAll(); clearLayer(); hide('.hf-sheet'); setPhase('pick'); stage.dataset.lv = ''; $('.hf-mimg').src = BASE + 'img/mascot/mascot_idle.png';
      var sh = doc.createElement('div'); sh.className = 'hf-sheet hf-picker';
      var si = srcInfo(), title = options.title || (si ? '오늘의 낱말: ' + si.name : (st.list ? '오늘의 낱말' : '')), first = st.list ? st.list[st.startIdx] || st.list[0] : '';
      var firstShort = first ? (L.splitWord(first)[0] || { text: first }).text + (L.splitWord(first).length > 1 ? '…' : '') : '';
      sh.innerHTML = (title ? '<div class="hf-src">' + (si ? '<span class="hf-src-ic" aria-hidden="true">' + esc(si.icon) + '</span>' : '') + '<span>' + esc(title) + '</span>' + (st.list ? '<small>' + st.list.length + '개</small>' : '') + '</div>' : '') +
        '<h2>어느 수준으로 할까요?</h2><div class="hf-lvs">' + L.LEVELS.map(function (l) {
        var ex = firstShort || { easy: '아기', normal: '고구마', hard: '감' }[l.id];
        var ds = (LDESC_S[st.scope] || {})[l.id] || (st.list ? LDESC[l.id] : l.desc);
        return '<button type="button" class="hf-lv' + (st.home === l.no ? ' hf-rec' : '') + '" data-a="lv" data-v="' + l.no + '"><span class="hf-ex" aria-hidden="true">' + esc(ex) + '</span><b>' + esc(l.name) + '</b><small>' + esc(ds) + '</small>' + (st.home === l.no ? '<span class="hf-tag">선생님이 정한 수준</span>' : '') + '</button>';
      }).join('') + '</div><p class="hf-scope" data-scope="' + st.scope + '">' + esc(L.scopeInfo(st.scope).label) + '</p>' + inpHtml();
      stage.appendChild(sh); hero.innerHTML = ''; work.innerHTML = '';
      msg('수준을 골라요'); say('수준을 골라요.');
    }
    /** 수준 고르기 화면의 작은 조작 전환(교사용 — 0.7초 꾹 눌러야 바뀌어서 학생이 실수로 안 바꿔요). 다이얼 파일이 없으면 안 보여요 */
    function inpHtml() {
      if (!Dl()) return '';
      var d = st.input === 'dial';
      return '<button type="button" class="hf-inp" data-inp="1" aria-label="조작 방식: ' + (d ? '다이얼 돌리기' : '눌러서 붙이기') + ' (선생님이 꾹 누르면 바뀌어요)"><span aria-hidden="true">' + (d ? '🎚️' : '👆') + '</span><b>' + (d ? '다이얼 돌리기' : '눌러서 붙이기') + '</b><small>꾹 눌러 바꾸기</small></button>';
    }
    function setInput(v, save) {
      st.input = inputOf(v); if (save) saveRec({ input: st.input }); usage('hf-input', st.input);
      var b = $('.hf-inp'); if (b) b.outerHTML = inpHtml();
    }
    function setLevel(no) {
      var l = L.level(no); if (!l) return; st.lv = l; st.cursor = st.startIdx | 0; hide('.hf-sheet'); stage.dataset.lv = l.id; usage('hf-open', l.id);
      st.showBase = L.showBase(l.id, st.po.startShown); setShow(st.showBase); startRound();
    }
    function startRound(retryWords) {
      clearAll(); clearLayer(); hide('.hf-sheet');
      var list = wordsFor(lvId());
      st.retry = !!retryWords;
      st.round = retryWords ? retryWords.slice() : L.pickRound(lvId(), list, st.cursor);
      if (!retryWords) st.cursor += st.round.length;
      st.wi = 0; st.recs = []; renderWord();
    }
    function renderWord() {
      clearAll(); clearLayer(); hide('.hf-sheet'); Strip.fr = []; Strip.ph = null; endPeek();
      st.word = st.round[st.wi];
      var P = st.plan = L.planWord(lvId(), st.word, st.wi === 0 && !st.retry, { scope: st.scope });
      st.syls = P.syls; st.steps = P.steps; st.long = P.long; st.chunks = P.chunks; st.pre = {}; P.pre.forEach(function (i) { st.pre[i] = true; });
      st.pi = 0; st.ci = P.build.length ? P.build[0] : -1; resetDone(); st.ready = false; st.demo = null; st.heard = false; st.win = winFor(-1);
      hero.classList.toggle('hf-long', st.long);
      setPhase('intro'); $('.hf-mimg').src = BASE + 'img/mascot/mascot_idle.png';
      hero.innerHTML = heroHtml(); $('.hf-chip').innerHTML = chipText(); $('.hf-pic').classList.add('hf-invite'); drawWrow();
      work.innerHTML = '<div class="hf-intro"><button type="button" class="hf-btn hf-pri hf-big hf-go" data-a="go" disabled>' + ICON.chk + ' 만들어요</button></div>';
      msg('그림을 눌러 보세요'); say('그림을 눌러 보세요');
      later(function () { if (st.phase === 'intro') { var g = $('.hf-go'); if (g && g.disabled) { g.disabled = false; g.classList.add('hf-hint'); } } }, L.hintDelays(lvId(), st.hintSec, false)[0] / 1);   // 그림을 안 눌러도 기다리면 단추가 열려요
    }
    function resetDone() { st.doneSyl = []; Object.keys(st.pre).forEach(function (i) { st.doneSyl[+i] = true; }); }
    function picTap() {
      if (st.phase === 'build') { peek(); return; }   // 만드는 중: 낱말 소리 + 목표 낱말이 잠깐 보였다 사라져요
      say(sayOf(st.word));
      if (st.phase === 'intro') {
        st.ready = true; $('.hf-pic').classList.remove('hf-invite'); var tp = $('.hf-tap'); if (tp) tp.style.display = 'none'; drawWrow();
        msg(esc(st.word) + '! 이제 ' + ({ easy: '조각을 모아', normal: '글자를 쪼개고 붙여', hard: '칸을 채워' })[lvId()] + ' 봐요');
        var g = $('.hf-go'); if (g) { g.disabled = false; g.classList.add('hf-hint'); }
      }
    }
    // ── 글자 보기 힌트: 잠깐 보기(그림 누르기) · 「글자 보기」 고정 토글 · 도움 기록 ──
    function eyeHtml() {
      if (!st.po.showToggle) return '';
      return '<button type="button" class="hf-eye" data-a="eye" aria-pressed="' + (st.show ? 'true' : 'false') + '" aria-label="글자 보기">' + (st.show ? ICON.eyeOn : ICON.eyeOff) +
        '<span class="hf-eyel" aria-hidden="true">글자 보기</span><b class="hf-eyes" aria-hidden="true">' + (st.show ? '켬' : '끔') + '</b></button>';
    }
    function renderEye() { var bx = $('.hf-eyebox'); if (!bx) return; var had = bx.contains(doc.activeElement); bx.innerHTML = eyeHtml(); if (had && $('.hf-eye')) $('.hf-eye').focus(); fitHero(); }
    /** 고정 토글: on = 목표 낱말이 그림 아래(긴 낱말은 미리보기 줄)·작은 틀에 계속 보여요. user = 학생이 누름(기본 조건보다 더 보면 지금 칸이 「도움 받음」) */
    function setShow(on, user) {
      st.show = !!on; root.classList.toggle('hf-showw', st.show); renderEye();
      if (!user) return;
      usage('hf-show', st.show ? 'on' : 'off');
      if (st.show) { peekCue(false); var r = curRec(); if (r && L.peekIsHelp('show', st.show, st.showBase)) L.markPeek(r, 'show', st.po.peekCountsHelp); if (st.phase === 'build') say(sayOf(st.word)); }
    }
    /** 지금 고르는 칸의 기록(누르기 pk.rec · 다이얼 판 B.rec) — 없으면 null */
    function curRec() { if (st.phase !== 'build') return null; if (st.dial && st.dial.state) return st.dial.state.rec || null; return pk.todo.length ? pk.rec : null; }
    /** 칸을 맞혀 기록에 넣을 때: 글자 보기가 (기본 조건보다 더) 켜져 있었으면 표시 */
    function peekRec(rec) { if (rec && L.peekIsHelp('show', st.show, st.showBase)) L.markPeek(rec, 'show', st.po.peekCountsHelp); return rec; }
    /** 도움 사다리 1단계부터: 그림 테두리가 은은하게 빛나요(반짝임 없음). 글자가 이미 보이면 안 켜요 */
    function peekCue(on) { var p = $('.hf-pic'); if (p) p.classList.toggle('hf-peekcue', !!on && !st.show && st.phase === 'build'); }
    function endPeek() { if (st.peekT) { clearTimeout(st.peekT); st.peekT = 0; } root.classList.remove('hf-peeking'); }
    /** 잠깐 보기: 낱말 소리 + 목표 낱말이 부드럽게 나타났다가 peekSec 뒤 사라져요(다시 누르면 다시 처음부터). 움직임 줄이기·?fx=lite 는 즉시 */
    function peek() {
      say(sayOf(st.word)); peekCue(false);
      if (st.peekT) clearTimeout(st.peekT);
      root.classList.add('hf-peeking'); st.peekN = (st.peekN || 0) + 1; usage('hf-peek', lvId());
      var r = curRec(); if (r) L.markPeek(r, 'peek', st.po.peekCountsHelp);   // 잠깐 보기 = 도움 1단계(설정 「글자 보기 쓰면 도움으로 셈」)
      st.peekT = setTimeout(function () { st.peekT = 0; if (!st.closed) root.classList.remove('hf-peeking'); }, st.po.peekSec * 1000);
    }
    function startBuild() {
      setPhase('build'); st.pi = 0; resetDone(); st.ready = false; clearAll(); drawWrow();
      var pic = $('.hf-pic'); pic.classList.remove('hf-invite'); pic.classList.add('hf-dim'); var tp = $('.hf-tap'); if (tp) tp.style.display = 'none';
      stripBuild(winFor(st.steps[0] && st.steps[0].kind !== 'hear' ? st.steps[0].si : -1)); runStep();
    }
    function isLastFor(si) { for (var i = st.pi + 1; i < st.steps.length; i++) if (st.steps[i].si === si) return false; return true; }
    function fillWrow(i) { st.doneSyl[i] = true; drawWrow(); var e = st.long ? $('.hf-pv .hf-wc[data-i="' + i + '"]') : $$('.hf-wrow .hf-wc')[i]; if (e) e.classList.add('hf-pop'); stripApply(); }
    function runStep() {
      clearTimers(); pkStop(); var step = st.steps[st.pi]; if (!step) { wordDone(); return; }
      $('.hf-chip').innerHTML = chipText();
      if (step.kind === 'see') runSee(step); else if (step.kind === 'demo') runDemo(step); else if (step.kind === 'hear') runHear(step); else runFill(step);
    }
    function nextStep() {
      var a = st.steps[st.pi], b = st.steps[st.pi + 1];
      if (a && b && breakOn() && L.chunkOf(st.chunks, a.si) !== L.chunkOf(st.chunks, b.si) && a.kind !== 'see' && a.kind !== 'demo') { chunkBreak(); return; }
      st.pi++; if (st.pi < st.steps.length) runStep(); else wordDone();
    }
    /** 긴 낱말을 범위 'chunks'·'all' 로 만들 때만 덩어리 사이 쉬기(수준대로는 예전 그대로) */
    function breakOn() { return st.long && st.scope !== 'level' && st.plan && st.plan.buildChunks.length > 1; }
    function madeNow() { var n = 0; st.plan.build.forEach(function (i) { if (st.doneSyl[i] && !st.pre[i]) n++; }); return n; }
    // ── 한 덩어리 완성!(쉬기) → 「계속해요」 또는 「여기까지」 ──
    function chunkBreak() {
      clearTimers(); pkStop(); clearLayer(); var c = L.chunkOf(st.chunks, st.steps[st.pi].si), left = st.plan.buildChunks.filter(function (ci) { return ci > c.i; }).length;
      $('.hf-mimg').src = BASE + 'img/mascot/mascot_hover.png'; praiseSnd(); later(function () { say('한 덩어리 완성! ' + c.text); }, 600);
      msg('<b>한 덩어리 완성!</b> 「' + esc(c.text) + '」 · 남은 덩어리 ' + left + '개', 'ok'); usage('hf-merge', lvId() + '-chunk');
      setSide('<div class="hf-brk" role="status"><b>★ ' + esc(c.text) + '</b><small>잠깐 쉬어요</small></div><button type="button" class="hf-btn hf-pri hf-big hf-cont" data-a="cont">계속해요 ' + ICON.next + '</button>' +
        '<button type="button" class="hf-btn hf-big hf-stop" data-a="enough">여기까지</button>');
      later(function () { var k = $('.hf-cont'); if (k) k.classList.add('hf-hint'); }, 2500);
    }
    function contBreak() { $('.hf-mimg').src = BASE + 'img/mascot/mascot_idle.png'; st.pi++; if (st.pi < st.steps.length) runStep(); else wordDone(); }
    /** 「여기까지」: 만든 데까지 별(만든 비율), 남은 글자는 채워서 보여 주고 결과로 */
    function stopHere() {
      st.made = { n: madeNow(), all: st.plan.build.length, word: st.word };
      st.syls.forEach(function (_, i) { st.doneSyl[i] = true; }); usage('hf-merge', lvId() + '-enough');
      showResult();
    }
    function mergeSyl(onNext) {
      var s = st.syls[st.ci], fr = activeFr(), last = isLastFor(st.ci);
      paced(function () {
        fr.classList.add('hf-glyphon'); PCS.forEach(function (p) { p.classList.add('hf-fade'); p.style.opacity = 0; }); say(s.ch);   // 글자 완성 = 글자 소리
        if (last) fillWrow(st.ci); msg('<b>' + esc(s.ch) + '</b> 글자가 됐어요', 'ok'); usage('hf-merge', lvId());
      }, 900);
      paced(onNext || nextStep, 3000);
    }

    // ── 채우기(쉬움 순서대로 · 보통 빈칸 하나 · 어려움 순서대로/빈칸 둘) ──
    function runFill(step) {
      var s = st.syls[step.si], blanks = L.blanksOf(step, s, lvId()), locked = L.lockedOf(step, s, lvId());
      clearLayer(); showSyl(step.si);
      if (dialOn()) { dialFill(s, blanks, false); return; }   // 다이얼 조작: 트레이 대신 다이얼 판
      setSide(sideHtml());
      locked.forEach(function (r) { lockPiece(r, L.answerOf(s, r)); });
      pkBegin(blanks.map(function (r) { return { r: r, j: L.answerOf(s, r) }; }), function () { mergeSyl(); });
      $('.hf-ok').onclick = pkConfirm;
    }

    // ── 다이얼 조작(설정 input 'dial' + js/hangul-dial.js): 트레이 자리에 다이얼 판, 틀 칸에는 멈춘 후보(연하게)·정한 조각 ──
    function dialOn() { return st.input === 'dial' && !!Dl(); }
    function dialFill(s, blanks, demo) {
      var D = Dl(), lv = lvId(), roles = D.rolesFor(s, lv), todo = D.mapRoles(blanks).filter(function (r) { return roles.indexOf(r) >= 0; });
      setSide('<div class="hf-dialbox"></div>' + (demo ? '<div class="hf-crow"><button type="button" class="hf-btn hf-big" data-a="skip">해 봐요 ' + ICON.next + '</button></div>' : ''));
      st.dial = D.board($('.hf-dialbox'), { syl: s, level: lv, roles: roles, todo: todo, hintSec: st.hintSec, tempo: tempo, still: still(), demo: !!demo, word: st.word, si: st.ci,
        speak: say, ding: ding, msg: msg, onPreview: dialPreview, onWrong: function () { usage('hf-wrong', lv); }, onHint: function (l) { peekCue(l >= 1); },
        onRight: function (r, j, rec) {
          if (!demo && rec) { st.recs.push(peekRec(rec)); usage('hf-right', lv); }
          if (r === 'f' && j === NONE && lv === 'hard') later(function () { closeF(); PCS.forEach(function (p) { if (p._dr === 'f') { p.classList.add('hf-fade'); p.style.opacity = 0; } }); }, 800);
        },
        onDone: function () { mergeSyl(); } });
      stripApply();   // 판이 들어와 틀 줄 폭이 바뀌었어요(같은 프레임 안에서 바뀌면 ResizeObserver 가 못 봐요)
    }
    /** 틀 칸에 다이얼 값 보여 주기(r = 'c'|'v'|'f', state 'try' 후보 · 'lock' 정함). 합성 모음·겹받침은 틀에 v·v2 / f·f2 칸이 있으면 두 조각으로 나눠 보여 줘요 */
    function dialPreview(r, j, state) {
      PCS.filter(function (p) { return p._dr === r; }).forEach(function (p) { if (p._tg && p._tg.classList) p._tg.classList.remove('hf-filled'); rmPiece(p); });
      var fr = activeFr(); if (!fr || !j) return;
      if (r === 'f' && state === 'try') openF();   // 받침 없는 글자(어려움): 받침 다이얼 차례에 「없음」 덧칸이 열려요
      // 틀 칸 배치는 목표 글자 그대로(바뀌지 않아요). 후보가 정답과 다른 모양이어도 그 칸 안에 그려요(가로형 틀의 ㅏ 후보 → 모음 칸 안)
      var parts = [[r, j]];
      if (r === 'v' && slotEl('v2')) {
        var jm = L.jamoOf(L.compose('ㅇ', j)) || { vp: [j], o: L.orientOf(j) };
        parts = jm.vp.length > 1 ? [['v', jm.vp[0]], ['v2', jm.vp[1]]] : [[jm.o === 'h' ? 'v' : 'v2', j]];
      }
      if (r === 'f' && j !== NONE) {
        var fp = L.FPARTS[j];
        if (fp && slotEl('f2')) parts = [['f', fp[0]], ['f2', fp[1]]];   // 겹받침 글자 틀: 겹받침 후보는 두 칸에 나눠서, 홑받침 후보는 앞 칸에만
      }
      parts.forEach(function (x) {
        var sl = slotEl(x[0]); if (!sl) return;
        var p = mkPiece(x[1], x[0], sl, state === 'lock' ? 'hf-lock hf-dlock' : 'hf-try'); p._dr = r;
        if (state === 'lock') { sl.dataset.lock = '1'; sl.classList.add('hf-on'); sl.classList.remove('hf-next'); }
      });
      $$('.hf-slot', fr).forEach(function (sl) { var k = sl.dataset.r, kr = k === 'v2' ? 'v' : k === 'f2' ? 'f' : k; sl.classList.toggle('hf-next', state === 'try' && kr === r && !sl.dataset.lock); });
    }

    // ── 들어요(이 수준에서 만들 글자가 없는 낱말): 미리 채운 글자를 듣고 「정해요」 ──
    function runHear() {
      clearLayer(); st.ci = -1; st.heard = false; stripBuild(winFor(-1)); stripApply(true);
      setSide('<button type="button" class="hf-btn hf-pri hf-big hf-hear" data-a="hear">' + ICON.spk + ' 들어요</button><button type="button" class="hf-btn hf-big hf-ok" data-a="ok" disabled>' + ICON.chk + ' 정해요</button>');
      msg('이 낱말은 들어 보고 따라 말해요. 「들어요」를 눌러요');
      later(function () { var b = $('.hf-hear'); if (b && !st.heard) b.classList.add('hf-hint'); }, L.hintDelays(lvId(), st.hintSec, false)[0]);
    }
    function hearTap() {
      var b = $('.hf-hear'); if (b) b.classList.remove('hf-hint');
      st.heard = true; say(sayOf(st.word)); var k = 0;
      Strip.fr.forEach(function (f, i) { later(function () { Strip.fr.forEach(function (g) { g.classList.remove('hf-lit'); }); f.classList.add('hf-lit'); }, 300 + i * 700); k = i; });
      later(function () { Strip.fr.forEach(function (g) { g.classList.remove('hf-lit'); }); var ok = $('.hf-ok'); if (ok) { ok.disabled = false; ok.classList.add('hf-hint'); } msg('따라 말해요. 「정해요」를 눌러요'); }, 300 + (k + 1) * 700);
    }

    // ── 구경(쉬움 첫 낱말): 조각이 저절로 날아가 붙고 「정해요」가 눌리는 장면 ──
    function runSee(step) {
      var s = st.syls[step.si], roles = L.rolesOf(s, 'easy'), done = false, pcs = {};
      clearLayer(); showSyl(step.si);
      if (dialOn()) { dialFill(s, roles, true); return; }   // 다이얼 조작: 다이얼이 저절로 돌고 「정해요」가 눌리는 구경
      setSide('<div class="hf-tray" style="--tc:1"><div class="hf-tc" data-k=".9"></div></div><div class="hf-crow"><button type="button" class="hf-btn hf-big" data-a="skip">해 봐요 ' + ICON.next + '</button></div>');
      msg('구경해요. 조각이 칸으로 가요');
      var t0 = 900;
      roles.forEach(function (r, k) {
        var j = L.answerOf(s, r), start = t0 + k * 4200;
        paced(function () {
          var cell = $('.hf-tc'), pc = pcs[r] = mkPiece(j, r, cell, 'hf-att'); msg(esc(ROLE_NM[r]) + ' 조각 ' + (j === 'ㅇ' ? 'ㅇ (소리 없음)' : esc(j)));
          global.requestAnimationFrame(function () { place(pc, slotEl(r), 1600); });
        }, start);
        paced(function () { say(L.sndOf(j, r)); }, start + 1700);
        paced(function () {
          var sl = slotEl(r), pc = pcs[r]; if (!pc) return;
          pc.classList.remove('hf-att'); pc.classList.add('hf-lock'); sl.dataset.lock = '1'; sl.classList.add('hf-on'); dingSay(L.sndOf(j, r));   // 「정해요」가 눌리는 장면: 딩 + 소리
        }, start + 2700);
      });
      paced(function () { if (!done) { done = true; mergeSyl(); } }, t0 + roles.length * 4200 - 600);
    }

    // ── 시범(보통 첫 낱말): 쪼개요 → 붙여요 ──
    function runDemo(step) {
      var s = st.syls[step.si], roles = L.rolesOf(s, lvId()), fr, pcs = [], splitDone = false;
      clearLayer(); fr = showSyl(step.si); fr.classList.add('hf-glyphon');
      var sb = roles.map(function (r, i) { return '<div class="hf-sc' + (r === 'c' && s.c === 'ㅇ' ? ' hf-sil' : '') + '" data-r="' + r + '"><i class="hf-n">' + (i + 1) + '</i><button type="button" class="hf-spk" aria-label="소리 듣기">' + ICON.spk + '</button></div>'; }).join('');
      setSide('<div class="hf-sbox">' + sb + '</div><div class="hf-crow"><button type="button" class="hf-btn hf-big hf-pri hf-split" data-a="split">' + ICON.split + ' 쪼개요</button><button type="button" class="hf-btn hf-big hf-pri hf-join" data-a="join" disabled>' + ICON.join + ' 붙여요</button></div>' +
        '<div class="hf-crow"><button type="button" class="hf-btn" data-a="skip">해 봐요 ' + ICON.next + '</button></div>');
      var cells = $$('.hf-sbox .hf-sc');
      pcs = roles.map(function (r) { var p = mkPiece(L.answerOf(s, r) || NONE, r, slotEl(r), 'hf-lock hf-hid'); p.onclick = function () { if (splitDone) say(L.sndOf(p.dataset.j, r)); }; return p; });
      cells.forEach(function (c) { $('.hf-spk', c).onclick = function () { var r = c.dataset.r; if (c.classList.contains('hf-lit')) say(L.sndOf(L.answerOf(s, r), r)); }; });
      msg('「쪼개요」를 눌러요'); $('.hf-split').classList.add('hf-hint');
      st.demo = {
        split: function () {
          var b = $('.hf-split'); b.disabled = true; b.classList.remove('hf-hint'); splitDone = true; msg('소리 하나, 칸 하나로 쪼개져요'); fr.classList.remove('hf-glyphon');
          pcs.forEach(function (p) { p.classList.remove('hf-hid'); });
          pcs.forEach(function (p, i) {
            paced(function () { place(p, cells[i], 1500); cells[i].classList.add('hf-hasp'); }, 900 + i * 2600);
            paced(function () { var r = roles[i]; if (s[r] === 'ㅇ' && r === 'c') msg('ㅇ은 소리가 없는 칸이에요', 'soft'); else { say(L.sndOf(L.answerOf(s, r), r)); msg('소리 ' + (i + 1) + ': ' + esc(L.sndOf(L.answerOf(s, r), r)), ''); } cells[i].classList.add('hf-lit'); }, 900 + i * 2600 + 1600);
          });
          paced(function () { var j = $('.hf-join'); if (!j) return; j.disabled = false; j.classList.add('hf-hint'); msg('「붙여요」를 눌러요'); }, 900 + pcs.length * 2600);
        },
        join: function () {
          var b = $('.hf-join'); b.disabled = true; b.classList.remove('hf-hint'); msg('다시 붙어요');
          pcs.forEach(function (p, i) { place(p, slotEl(roles[i]), 1500); });
          paced(function () { fr.classList.add('hf-glyphon'); pcs.forEach(function (p) { p.classList.add('hf-fade'); p.style.opacity = 0; }); say(s.ch); msg('<b>' + esc(s.ch) + '</b> 글자가 됐어요', 'ok'); }, 1600);
          paced(nextStep, 3600);
        }
      };
    }

    // ── 낱말 완성 ──
    function wordDone() {
      clearAll(); clearLayer(); setPhase('done');
      if (st.long || st.win.a !== 0 || st.win.b !== st.syls.length) stripBuild(winFor(-1));   // 긴 낱말: 모든 글자 틀이 한 줄(또는 여러 줄)로 모여요
      var pic = $('.hf-pic'); if (pic) pic.classList.remove('hf-dim'); drawWrow();
      praiseSnd(); later(function () { say(sayOf(st.word)); }, 700);   // 완성 = 전체 낱말 소리
      $('.hf-mimg').src = BASE + 'img/mascot/mascot_hover.png';
      msg('<b>' + esc(st.word) + '</b>! 잘했어요', 'ok');
      var lastW = st.wi >= st.round.length - 1;
      setSide('<button type="button" class="hf-btn hf-pri hf-big hf-nx" data-a="nextword">' + (lastW ? '★ 결과 보기' : '다음 낱말 ' + ICON.next) + '</button>' +
        '<button type="button" class="hf-btn hf-big hf-hold" data-a="hold" aria-label="누르고 있기: 글자 소리를 천천히 이어 들려줘요">' + ICON.hold + ' 누르고 있기</button>');
      $$('.hf-wrow .hf-wc').forEach(function (w, i) { w.style.animationDelay = (i * 90) + 'ms'; w.classList.add('hf-pop'); });
      stripApply(); usage('hf-merge', lvId() + '-word');
    }
    // 누르고 있기(시안 C 에서 가져온 것): 누르는 동안 글자 소리가 천천히 이어져요
    function holdStart() {
      if (st.phase !== 'done' || st.hold) return;
      var n = st.syls.length, h = st.hold = { i: 0, on: true }, btn = $('.hf-hold'); if (btn) btn.classList.add('hf-held');
      function lit(i) { $$('.hf-wrow .hf-wc, .hf-pv .hf-wc').forEach(function (w) { w.classList.toggle('hf-lit', +w.dataset.i === i); }); Strip.fr.forEach(function (f, k) { f.classList.toggle('hf-lit', st.win.a + k === i); }); }
      (function step() {
        if (!st.hold || st.hold !== h) return;
        if (h.i >= n) { lit(-1); say(sayOf(st.word)); msg('<b>' + esc(st.word) + '</b>', 'ok'); return; }
        lit(h.i); say(st.syls[h.i].ch); h.i++; h.t = later(step, 1100);
      })();
    }
    function holdStop(silent) {
      var h = st.hold; if (!h) return; st.hold = null; if (h.t) clearTimeout(h.t);
      $$('.hf-wrow .hf-wc, .hf-pv .hf-wc').forEach(function (w) { w.classList.remove('hf-lit'); }); Strip.fr.forEach(function (f) { f.classList.remove('hf-lit'); });
      var btn = $('.hf-hold'); if (btn) btn.classList.remove('hf-held');
      if (!silent) try { global.speechSynthesis && global.speechSynthesis.cancel(); } catch (e) {}
    }

    // ── 결과 ──
    function showResult() {
      clearAll(); clearLayer(); hide('.hf-sheet'); setPhase('result');
      var sum = st.sum = L.summarize(st.recs), no = st.lv.no, date = L.ymd(), part = st.made; st.made = null;
      if (part && part.all) { var rt = part.n / part.all; sum.part = part; sum.stars = Math.max(part.n ? 1 : 0, Math.min(sum.stars || 1, rt >= 0.8 ? 3 : rt >= 0.5 ? 2 : 1)); }   // 「여기까지」: 별은 만든 비율까지
      var rec = L.addDay(loadRec(), sum.n, sum.ind, date); rec.level = L.clampLevel(rec.level) || st.home; rec.hintSec = st.hintSec; saveJson(LSK, rec);
      saveJson(LOGK, L.addLog(loadJson(LOGK, []), { d: date, lv: no, stars: sum.stars, n: sum.n, ind: sum.ind, wrong: sum.wrong }));
      var adv = L.advice(no, sum.stars, rec.days);
      usage('hf-merge', lvId() + '-result-s' + sum.stars);
      var sh = doc.createElement('div'); sh.className = 'hf-sheet hf-result';
      sh.innerHTML = '<h2>' + (part ? '여기까지 했어요!' : '끝까지 했어요!') + '</h2><div class="hf-stars" role="img" aria-label="별 ' + sum.stars + '개">' + [1, 2, 3].map(function (k) { return '<span class="hf-star' + (k <= sum.stars ? ' hf-on' : '') + '">' + STAR + '</span>'; }).join('') + '</div>' +
        '<div class="hf-res-say">' + (part ? esc(part.word) + ' ' + part.all + '글자 중 ' + part.n + '글자를 만들었어요' + (sum.n ? ' · ' : '') : '') + (sum.n ? sum.n + '칸 중 ' + sum.ind + '칸을 혼자 했어요' : part ? '' : '모두 했어요') + '</div>' +
        (sum.retry.length ? '<div class="hf-res-list" aria-label="다시 해 볼 낱말">' + sum.retry.map(function (w) { return '<span class="hf-wcard"><span class="hf-th">' + picHtml(w) + '</span>' + esc(w) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="hf-res-btns">' +
        (sum.retry.length ? '<button type="button" class="hf-btn hf-big" data-a="retry">' + ICON.redo + ' 틀린 것 다시</button>' : '') +
        '<button type="button" class="hf-btn hf-big' + (adv ? '' : ' hf-pri') + '" data-a="again">' + ICON.redo + ' 한 번 더</button>' +
        (adv ? '<button type="button" class="hf-btn hf-big hf-pri hf-sug" data-a="levelup">다음 수준 ' + ICON.next + '</button>' : '') +
        '<button type="button" class="hf-btn hf-big" data-a="close">그만하기</button></div>';
      stage.appendChild(sh); hero.innerHTML = ''; work.innerHTML = '';
      $('.hf-mimg').src = BASE + 'img/mascot/mascot_hover.png';
      msg('<b>별 ' + sum.stars + '개!</b> ' + (adv ? '다음 수준으로 가 볼까요?' : '잘했어요'), 'ok'); praiseSnd(); later(function () { say(adv ? '잘했어요. 다음 수준으로 가 볼까요?' : '잘했어요'); }, 700);
    }

    // ── 선생님 설정(톱니 꾹 누르기) ──
    function openTeacher(lid0) {
      hide('.hf-over'); var rec = loadRec(), cur = L.clampLevel(rec.level) || st.home, log = loadJson(LOGK, []);
      var sec = doc.createElement('div'); sec.className = 'hf-sheet hf-over hf-teacher'; sec.setAttribute('role', 'dialog'); sec.setAttribute('aria-label', '선생님 설정');
      function words(lid) {
        var picked = wordsFor(lid), have = {}; var all = Wd.list({ level: lid });   // 공급자(급식 등) 낱말은 그 화면에서 open({words}) 으로 열어요 — 여기서 공급자를 부르지 않아요
        all = all.filter(function (e) { if (have[e.word]) return false; have[e.word] = 1; return true; });
        return all.map(function (e) { var on = picked.indexOf(e.word) >= 0; return '<button type="button" class="' + (on ? 'hf-on' : '') + '" data-a="tw" data-w="' + esc(e.word) + '" aria-pressed="' + (on ? 'true' : 'false') + '"><span class="hf-th">' + Wd.pic(e.word) + '</span><span>' + esc(e.word) + '<small>' + e.word.length + '글자 · ' + (e.hasFinal ? '받침 있음' : '받침 없음') + '</small></span></button>'; }).join('');
      }
      var lid = (L.level(lid0) || st.lv || L.level(cur)).id, rows = log.slice(-7).reverse().map(function (r) { var l = L.level(r.lv); return '<span>' + esc((r.d || '').slice(5)) + ' · ' + esc(l ? l.name : '') + ' · 별 ' + (+r.stars || 0) + ' · 혼자 ' + (+r.ind || 0) + '/' + (+r.n || 0) + '</span>'; }).join('') || '<span>아직 기록이 없어요</span>';
      var wrong = {}; log.forEach(function (r) { Object.keys(r.wrong || {}).forEach(function (k) { wrong[k] = (wrong[k] || 0) + r.wrong[k]; }); });
      var top = Object.keys(wrong).sort(function (a, b) { return wrong[b] - wrong[a]; }).slice(0, 4).map(function (k) { return esc(k) + ' ' + wrong[k] + '번'; }).join(' · ');
      sec.innerHTML = '<h2>선생님 설정 <span class="hf-stat">(이 기기에만 저장 · 이름은 저장하지 않아요)</span></h2>' +
        '<div class="hf-t-sec"><h3>처음 수준</h3><div class="hf-seg">' + L.LEVELS.map(function (l) { return '<button type="button" class="' + (cur === l.no ? 'hf-on' : '') + '" data-a="tlv" data-v="' + l.no + '">' + esc(l.name) + '</button>'; }).join('') + '</div></div>' +
        '<div class="hf-t-sec"><h3>만들 범위 <span class="hf-stat">(곳곳의 「가+」 단추로 열 때도 이 값 · 관리 화면에서 위치별로 다르게 정할 수 있어요)</span></h3><div class="hf-seg hf-tsc">' + L.SCOPES.map(function (x) { return '<button type="button" class="' + (st.scope === x.id ? 'hf-on' : '') + '" data-a="tsc" data-v="' + x.id + '" aria-pressed="' + (st.scope === x.id) + '">' + esc(x.name) + '</button>'; }).join('') + '</div><div class="hf-stat">' + esc(L.scopeInfo(st.scope).desc) + '</div></div>' +
        (Dl() ? '<div class="hf-t-sec"><h3>조작 <span class="hf-stat">(조각을 눌러 붙일지, 자물쇠처럼 다이얼을 돌려 고를지 · 수준 고르기 화면 아래 단추를 꾹 눌러도 바뀌어요)</span></h3><div class="hf-seg hf-tin">' +
          [['tap', '눌러서 붙이기'], ['dial', '다이얼 돌리기']].map(function (x) { return '<button type="button" class="' + (st.input === x[0] ? 'hf-on' : '') + '" data-a="tin" data-v="' + x[0] + '" aria-pressed="' + (st.input === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></div>' : '') +
        '<div class="hf-t-sec"><h3>넘어가는 빠르기 <span class="hf-stat">(조각이 날아가고 다음 글자로 넘어가는 시간 · 학생을 기다려 주는 시간은 그대로예요)</span></h3><div class="hf-seg hf-tpace">' +
          [['normal', '보통'], ['slow', '천천히']].map(function (x) { return '<button type="button" class="' + (st.pace === x[0] ? 'hf-on' : '') + '" data-a="tpace" data-v="' + x[0] + '" aria-pressed="' + (st.pace === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
        '<div class="hf-t-sec"><h3>도움이 올라오기까지 기다리는 시간 <b class="hf-hv">' + st.hintSec + '</b>초</h3><input type="range" class="hf-hr-in" min="' + L.HINT_MIN + '" max="' + L.HINT_MAX + '" step="1" value="' + st.hintSec + '" aria-label="힌트 대기 시간(초)">' +
        '<div class="hf-stat hf-lad"></div><div class="hf-stat">쉬움 ×0.6 · 보통 ×1 · 어려움 ×1.5 · 틀려도 감점·빨강·X 없음 · ①부터 그림 테두리가 은은하게(그림을 누르면 글자가 보여요)</div></div>' +
        '<div class="hf-t-sec hf-tpk"><h3>글자 보기 힌트 <span class="hf-stat">(만드는 중 그림을 누르면 낱말이 잠깐 보였다 사라져요 · 「👁 글자 보기」를 켜면 계속 보여요)</span></h3>' +
        '<div>보여 주는 시간 <b class="hf-pkv">' + st.po.peekSec + '</b>초</div><input type="range" class="hf-pk-in" min="' + L.PEEK_MIN + '" max="' + L.PEEK_MAX + '" step="0.5" value="' + st.po.peekSec + '" aria-label="글자 보여 주는 시간(초)">' +
        [['peekFrame', '글자 틀에도 비춰 보이기', '잠깐 볼 때 만드는 글자 틀에도 견본이 연하게'], ['showToggle', '학생에게 「글자 보기」 단추 보이기', '끄면 그림 누르기(잠깐 보기)만'],
          ['startShown', '처음부터 글자 보이기', '쉬움은 원래 견본이 보여서 늘 켜진 채 시작(단추로 끌 수 있어요)'], ['peekCountsHelp', '글자 보기 쓰면 도움으로 셈', '켜면 그 칸은 「도움 받음」 → 별 계산에 반영(쉬움·처음부터 보이기로 켜진 것은 빼요)']].map(function (x) {
          var on = !!st.po[x[0]];
          return '<div class="hf-tpr"><span>' + x[1] + '<small>' + x[2] + '</small></span><div class="hf-seg" role="group" aria-label="' + x[1] + '">' +
            '<button type="button" class="' + (on ? 'hf-on' : '') + '" data-a="tpk" data-k="' + x[0] + '" data-v="1" aria-pressed="' + on + '">켬</button>' +
            '<button type="button" class="' + (!on ? 'hf-on' : '') + '" data-a="tpk" data-k="' + x[0] + '" data-v="0" aria-pressed="' + !on + '">끔</button></div></div>';
        }).join('') + '</div>' +
        '<div class="hf-t-sec"><h3>낱말 고르기 <span class="hf-stat">(' + esc(L.level(lid).name) + ' 수준 · 꺼도 되고 1개는 남겨요)</span></h3><div class="hf-seg hf-tlvw">' + L.LEVELS.map(function (l) { return '<button type="button" class="' + (lid === l.id ? 'hf-on' : '') + '" data-a="tlw" data-v="' + l.id + '">' + esc(l.name) + '</button>'; }).join('') + '</div><div class="hf-t-words" data-lid="' + lid + '">' + words(lid) + '</div></div>' +
        '<div class="hf-t-sec"><h3>최근 기록</h3><div class="hf-t-log">' + rows + (top ? '<span>자주 놓친 조각: ' + top + '</span>' : '') + '</div></div>' +
        '<div class="hf-t-foot"><button type="button" class="hf-btn" data-a="tclear">기록 지우기</button><button type="button" class="hf-btn hf-pri" data-a="tclose">닫기</button></div>';
      sec.addEventListener('input', function (e) {
        if (e.target.classList.contains('hf-hr-in')) { st.hintSec = L.clampHint(e.target.value); $('.hf-hv', sec).textContent = st.hintSec; saveRec({ hintSec: st.hintSec }); ladder(); }
        if (e.target.classList.contains('hf-pk-in')) { st.po.peekSec = L.clampPeek(e.target.value); $('.hf-pkv', sec).textContent = st.po.peekSec; saveRec({ peekSec: st.po.peekSec }); }
      });
      function ladder() { var d = L.hintDelays(lid, st.hintSec, false); $('.hf-lad', sec).textContent = '① ' + (d[0] / 1000).toFixed(1) + '초 반짝 → ② ' + (d[1] / 1000).toFixed(1) + '초 손가락 → ③ ' + (d[2] / 1000).toFixed(1) + '초 틀린 보기 흐리게 (' + L.level(lid).name + ')'; }
      $('.hf-in').appendChild(sec); ladder();
      msg('선생님 설정이에요');
    }
    function closeTeacher() { hide('.hf-over'); }
    function teacherOpen() { return !!$('.hf-over'); }

    // ── 눌림 ──
    var gearT = 0;
    root.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.hf-gear')) gearT = setTimeout(function () { gearT = 0; openTeacher(); }, 700);
      var ib = e.target.closest('.hf-inp'); if (ib) { ib.classList.add('hf-pressing'); gearT = setTimeout(function () { gearT = 0; inpLong = true; setInput(st.input === 'dial' ? 'tap' : 'dial', true); msg(st.input === 'dial' ? '다이얼로 돌려서 골라요' : '조각을 눌러서 붙여요', 'ok'); }, 700); }
      var hb = e.target.closest('.hf-hold'); if (hb) { try { hb.setPointerCapture(e.pointerId); } catch (x) {} holdStart(); }
    });
    var inpLong = false;
    function stopGear() { if (gearT) { clearTimeout(gearT); gearT = 0; } var ib = $('.hf-inp.hf-pressing'); if (ib) ib.classList.remove('hf-pressing'); }
    root.addEventListener('pointerup', function (e) { stopGear(); if (st.hold) holdStop(); });
    root.addEventListener('pointercancel', function () { stopGear(); if (st.hold) holdStop(); });
    root.addEventListener('keydown', function (e) { var hb = e.target.closest && e.target.closest('.hf-hold'); if (hb && (e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); holdStart(); } });
    root.addEventListener('keyup', function (e) { var hb = e.target.closest && e.target.closest('.hf-hold'); if (hb && (e.key === ' ' || e.key === 'Enter')) holdStop(); });
    root.addEventListener('click', function (e) {
      if (e.target.closest('.hf-inp')) { if (!inpLong) msg('조작 바꾸기는 선생님이 꾹 눌러요'); inpLong = false; return; }   // 짧게 누르면 안 바뀌어요
      var b = e.target.closest('[data-a]'); if (!b || !root.contains(b)) return; var a = b.dataset.a;
      if (a === 'close') close();
      else if (a === 'back') { if (teacherOpen()) closeTeacher(); else if (st.phase === 'pick') close(); else showPicker(); }
      else if (a === 'snd') setSnd(!st.sound);
      else if (a === 'gear') { msg('선생님 설정은 톱니를 꾹 눌러요'); }
      else if (a === 'lv') setLevel(+b.dataset.v);
      else if (a === 'pic') picTap();
      else if (a === 'eye') setShow(!st.show, true);
      else if (a === 'tpk') {   // 글자 보기 힌트 설정(다른 칸은 지우지 않고 합쳐 저장)
        var pkk = b.dataset.k, pkv = b.dataset.v === '1', pp = {}; if (!(pkk in L.PEEK_DEF)) return;
        st.po[pkk] = pkv; pp[pkk] = pkv; saveRec(pp); usage('hf-peekset', pkk + (pkv ? '-on' : '-off'));
        if (pkk === 'peekFrame') root.classList.toggle('hf-pkfr', pkv);
        if (pkk === 'showToggle') renderEye();
        if (pkk === 'startShown' && st.lv) { st.showBase = L.showBase(lvId(), pkv); setShow(st.showBase); }
        openTeacher($('.hf-t-words') && $('.hf-t-words').dataset.lid);
      }
      else if (a === 'go') { b.classList.remove('hf-hint'); startBuild(); }
      else if (a === 'ok') { if (st.steps[st.pi] && st.steps[st.pi].kind === 'hear') { if (st.heard && st.phase === 'build') { b.disabled = true; nextStep(); } } else pkConfirm(); }
      else if (a === 'hear') hearTap();
      else if (a === 'skip') { clearTimers(); nextStep(); }
      else if (a === 'split') { if (st.demo) st.demo.split(); }
      else if (a === 'join') { if (st.demo) st.demo.join(); }
      else if (a === 'nextword') { if (st.wi < st.round.length - 1) { st.wi++; renderWord(); } else showResult(); }
      else if (a === 'retry') { var rw = st.sum ? st.sum.retry : []; if (rw.length) startRound(rw); }
      else if (a === 'again') startRound();
      else if (a === 'levelup') { var nl = L.level(st.lv.no + 1); if (nl) setLevel(nl.no); }
      else if (a === 'tclose') closeTeacher();
      else if (a === 'tin') { setInput(b.dataset.v, true); openTeacher($('.hf-t-words') && $('.hf-t-words').dataset.lid); }
      else if (a === 'tpace') { st.pace = paceOf(b.dataset.v); saveRec({ pace: st.pace }); root.style.setProperty('--pace', PACE[st.pace]); openTeacher($('.hf-t-words') && $('.hf-t-words').dataset.lid); }
      else if (a === 'tsc') { st.scope = L.clampScope(b.dataset.v); saveRec({ scope: st.scope }); usage('hf-scope', st.scope); openTeacher($('.hf-t-words') && $('.hf-t-words').dataset.lid); if (st.phase === 'pick') { var pk0 = $('.hf-scope'); if (pk0) pk0.textContent = L.scopeInfo(st.scope).label; } }
      else if (a === 'cont') contBreak();
      else if (a === 'enough') stopHere();
      else if (a === 'tlv') { saveRec({ level: +b.dataset.v }); st.home = +b.dataset.v; openTeacher($('.hf-t-words') && $('.hf-t-words').dataset.lid); }
      else if (a === 'tlw') openTeacher(b.dataset.v);
      else if (a === 'tw') {
        var lid2 = $('.hf-t-words').dataset.lid, cur2 = wordsFor(lid2).slice(), w = b.dataset.w, i2 = cur2.indexOf(w);
        if (i2 >= 0) { if (cur2.length > 1) cur2.splice(i2, 1); } else cur2.push(w);
        var order = Wd.list({ level: lid2 }).map(function (x) { return x.word; }); cur2.sort(function (x, y) { var p = order.indexOf(x), q = order.indexOf(y); return (p < 0 ? 999 : p) - (q < 0 ? 999 : q); });
        var wd3 = loadRec().words || {}; wd3[lid2] = cur2; saveRec({ words: wd3 });
        openTeacher(lid2);
      }
      else if (a === 'tclear') { saveJson(LOGK, []); saveRec({ days: {} }); openTeacher($('.hf-t-words') && $('.hf-t-words').dataset.lid); }
    });
    root.addEventListener('click', function (e) {   // 낱말 카드 누르면 글자 소리
      var w = e.target.closest('.hf-wrow .hf-wc, .hf-pv .hf-wc'); if (w && (st.phase === 'done' || st.ready || st.doneSyl[+w.dataset.i])) say(st.syls[+w.dataset.i].ch);
      var pf = e.target.closest('.hf-fr.hf-pre'); if (pf && st.syls[+pf.dataset.i]) say(st.syls[+pf.dataset.i].ch);   // 미리 채운 글자 = 소리만
    });
    function onKey(e) { if (e.key === 'Escape') { if (teacherOpen()) closeTeacher(); else close(); } }
    doc.addEventListener('keydown', onKey);
    function onResize() { drawPv(); stripApply(true); fitHero(); relayout(); }
    global.addEventListener('resize', onResize);
    var ro = global.ResizeObserver ? new global.ResizeObserver(function () { drawPv(); relayout(); fitHero(); stripApply(true); }) : null; if (ro) { ro.observe(work); ro.observe(hero); }

    function close(silent) {
      if (st.closed) return; st.closed = true; clearTimers(); pkStop(); endPeek(); try { holdStop(true); } catch (e) {} stopGear();
      try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
      doc.removeEventListener('keydown', onKey); global.removeEventListener('resize', onResize); if (ro) ro.disconnect(); if (Strip.ro) Strip.ro.disconnect();
      if (root.parentNode) root.parentNode.removeChild(root);
      restOff();
      if (!silent && options.onClose) { try { options.onClose(); } catch (e) {} }
    }
    try {
      if (global.JMBack && global.JMBack.register) global.JMBack.register({ root: root, up: function () { if (teacherOpen()) return root.querySelector('[data-a="tclose"]'); return st.phase === 'pick' ? null : root.querySelector('.hf-back'); }, close: function () { close(); } });
    } catch (e) {}

    var api = { close: close, root: root, state: st, openTeacher: openTeacher, setLevel: setLevel, showPicker: showPicker, setInput: setInput, peek: peek, setShow: function (on) { setShow(on, true); }, ready: null };
    root._hf = api;   // 시험·점검용: 단추로 연 창도 document.querySelector('.hf-root')._hf 로 상태를 볼 수 있어요
    if (global.document.fonts && global.document.fonts.ready) global.document.fonts.ready.then(function () { relayout(); fitHero(); stripApply(true); });
    setSnd(true);
    function begin() { if (st.closed) return; var start = L.level(options.level); if (start) setLevel(start.no); else showPicker(); }
    if (typeof options.words === 'string' && options.words) {   // 공급자 이름: 낱말을 불러온 뒤 시작
      if (!st.src) st.src = options.words;
      msg('낱말을 가져오고 있어요');
      var pr = Wd.get ? Wd.get(options.words) : null;
      api.ready = Promise.resolve(pr && typeof pr.then === 'function' ? pr : []).then(function (arr) { setList(arr); }, function () { st.list = null; }).then(begin);
    } else {
      if (Array.isArray(options.words) && options.words.length) setList(options.words);
      else if (options.startWord) setList([options.startWord]);
      begin(); api.ready = Promise.resolve();
    }
    return api;
  }


  // ═════════ 위젯: 어디에든 끼우는 작은 「글자 만들기」 ═════════
  /* JMHangulFlip.mount(el, {word|item, size:'s'|'m', level?, scope?, input?('tap'|'dial' — 다이얼이면 축소 다이얼 1개), onDone?, openFull?:true, source?, title?, speak?, chime?,
                            peekSec?, peekFrame?, showToggle?, startShown?, peekCountsHelp?}) → {destroy(), root, state}
     · 글자 보기 힌트: 낱말 자리를 누르면 낱말 소리 + 아직 안 만든 글자가 peekSec 동안 보였다 사라져요(peekFrame 이면 틀에도 연하게). 쉬움(기본)은 처음부터 보여요.
       자리가 넉넉하면(위젯 폭 280px↑) 「👁」 고정 토글(aria-pressed), 좁으면 토글은 빼고 누르기만.
     · 낱말 1개의 축소 조립 줄: 위 = 낱말 글자 카드(만들 글자 강조, 미리 채운 글자는 연하게) + 「크게 하기」(⤢, open 같은 낱말)
                               아래 = 지금 글자 틀(자음·모음[·받침] 칸) + 조각 2개 + 「✓ 정해요」 (쉬움 방식: 조각을 누르면 칸에 붙고 「정해요」로 확정)
     · 만드는 글자 = JMHangulLogic.planWord(수준, 낱말).build (기본 쉬움 → 긴 낱말은 핵심 덩어리 하나). 만들 글자가 없으면 「들어요」 한 단추.
     · 자기 영역(el) 밖으로 넘치지 않아요. 펼친 위젯은 높이 120px 이상·단추 48px 이상, 영역이 작으면 「글자 만들기 ✋」 단추 하나로 접혀요(누르면 open). */
  function mount(el, o) {
    o = o || {};
    var doc = global.document, noop = { destroy: function () {}, root: null, state: null };
    if (!el || !doc) return noop;
    var it = Wd.item ? Wd.item(o.item || o.word, o.source) : null;
    if (!it) return noop;
    var lv = L.level(o.level) || L.LEVELS[0], size = o.size === 'm' ? 'm' : 's', openFull = o.openFull !== false;
    var P = L.planWord(lv.id, it.word, false, { scope: o.scope || loadRec().scope }), syls = P.syls, build = P.build;
    var po = L.peekOpts(loadRec(), o), showBase = L.showBase(lv.id, po.startShown);   // 글자 보기 힌트(open 과 같은 설정·규칙)
    var ws = { bi: 0, ri: 0, pend: null, done: false, timers: [], fold: false, closed: false, dial: null, ls: 0, show: showBase, peekT: 0, peekN: 0 };
    var dialW = inputOf(o.input || loadRec().input) === 'dial' && !!Dl();   // 다이얼 조작이면 조각 2개 대신 축소 다이얼 1개
    var root = doc.createElement('div');
    root.className = 'hfm hfm-' + size + (dialW ? ' hfm-dialmode' : '') + (reduced() ? ' hfm-still' : '') + (ws.show ? ' hfm-showw' : '') + (po.peekFrame ? ' hfm-pkfr' : '');
    root.setAttribute('role', 'group'); root.setAttribute('aria-label', '글자 만들기: ' + it.word);
    root.innerHTML = '<div class="hfm-in"><div class="hfm-top"><div class="hfm-word" title="누르면 글자가 잠깐 보여요"></div>' +
      (po.showToggle ? '<button type="button" class="hfm-btn hfm-eye" data-m="eye" aria-pressed="' + ws.show + '" aria-label="글자 보기" title="글자 보기"></button>' : '') +
      (openFull ? '<button type="button" class="hfm-btn hfm-big" data-m="big" aria-label="크게 하기" title="크게 하기">⤢</button>' : '') + '</div>' +
      '<div class="hfm-row"></div><div class="hfm-sr" aria-live="polite"></div></div>' +
      '<button type="button" class="hfm-btn hfm-fold" data-m="big" hidden>글자 만들기 <span aria-hidden="true">✋</span></button>';
    el.appendChild(root);
    var wordEl = root.querySelector('.hfm-word'), row = root.querySelector('.hfm-row'), sr = root.querySelector('.hfm-sr');
    wordEl.setAttribute('role', 'button'); wordEl.tabIndex = 0;
    wordEl.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); if (!ws.show && !ws.done) peekW(); else say(it.say || it.word); } });
    function q(sel) { return root.querySelector(sel); }
    function later(fn, ms) { var t = setTimeout(function () { if (!ws.closed) fn(); }, ms); ws.timers.push(t); return t; }
    function say(t) { if (!t) return; if (o.speak) { try { o.speak(t); } catch (e) {} return; } sound.say(t); }
    function ding() { if (o.chime) { try { o.chime(); } catch (e) {} return; } sound.ding(); }
    function note(t) { sr.textContent = t; }
    function rolesW(s) { return ['c', 'v'].concat(s.vp.length > 1 ? ['v2'] : [], s.f ? ['f'] : [], s.fp.length > 1 ? ['f2'] : []); }
    function rolesD(s) { return dialW ? ['c', 'v'].concat(s.f ? ['f'] : []) : rolesW(s); }   // 고르는 차례(다이얼: 합성 모음·겹받침은 한 번에)
    function kr(r) { return dialW ? (r === 'v2' ? 'v' : r === 'f2' ? 'f' : r) : r; }
    function curSi() { return build[ws.bi]; }
    function doneSet() { var d = {}; P.pre.forEach(function (i) { d[i] = 1; }); for (var k = 0; k < ws.bi; k++) d[build[k]] = 1; if (ws.done) syls.forEach(function (_, i) { d[i] = 1; }); return d; }

    function drawWord() {
      var d = doneSet(), cur = ws.done ? -1 : curSi(), n = syls.length, W = Math.max(40, wordEl.clientWidth || 160), p = parseFloat(getComputedStyle(root).getPropertyValue('--p')) || 48;
      function cwFor(a, b, dots) { var m = b - a, cbn = P.chunks.filter(function (c) { return c.a > a && c.a < b; }).length; return Math.floor(Math.min(p * 0.82, (W - 4 - (m - 1 + dots) * 2 - dots * 18) / (m + cbn * 0.35))); }   // 칸 사이 2px · 덩어리 틈 .35칸 · 「…」 18px
      var cw = cwFor(0, n, 0);
      var from = 0, to = n, lead = false, tail = false;
      if (cw < 18) {   // 너무 길면 지금 덩어리만(앞뒤 「…」)
        var c = L.chunkOf(P.chunks, cur >= 0 ? cur : 0) || P.chunks[0]; from = c.a; to = c.a + c.n; lead = from > 0; tail = to < n;
        cw = cwFor(from, to, (lead ? 1 : 0) + (tail ? 1 : 0));
      }
      cw = Math.max(16, cw); ws.cw = cw; wordEl.style.setProperty('--cw', cw + 'px');
      var cb = {}; P.chunks.forEach(function (c) { if (c.a) cb[c.a] = 1; });
      var h = lead ? '<span class="hfm-dot">…</span>' : '';
      for (var i = from; i < to; i++) h += '<span class="hfm-wc' + (d[i] ? ' hfm-done' : '') + (P.pre.indexOf(i) >= 0 ? ' hfm-pre' : '') + (i === cur ? ' hfm-cur' : '') + (cb[i] && i > from ? ' hfm-cb' : '') + '">' + esc(syls[i].ch) + '</span>';
      wordEl.innerHTML = h + (tail ? '<span class="hfm-dot">…</span>' : '');
      wordEl.setAttribute('aria-label', '낱말 자리 — 누르면 낱말 소리' + (ws.show || ws.done ? '' : '와 글자가 잠깐 보여요'));
    }
    function eyeUpd() { var b = q('.hfm-eye'); if (!b) return; b.setAttribute('aria-pressed', ws.show ? 'true' : 'false'); b.innerHTML = ws.show ? ICON.eyeOn : ICON.eyeOff; }
    function setShowW(on) { ws.show = !!on; root.classList.toggle('hfm-showw', ws.show); eyeUpd(); usage('hf-show', 'mount-' + (ws.show ? 'on' : 'off')); if (ws.show) say(it.say || it.word); note(ws.show ? '글자가 보여요' : '글자를 숨겼어요'); drawWord(); }
    /** 잠깐 보기: 낱말 소리 + 아직 안 만든 글자가 peekSec 동안 보여요(틀에도 연하게) */
    function peekW() {
      say(it.say || it.word); if (ws.peekT) clearTimeout(ws.peekT);
      root.classList.add('hfm-peeking'); ws.peekN++; usage('hf-peek', 'mount'); note('글자를 잠깐 보여 줘요: ' + it.word);
      ws.peekT = setTimeout(function () { ws.peekT = 0; root.classList.remove('hfm-peeking'); }, po.peekSec * 1000);
    }
    function slotStyle(a) { return 'left:' + a[0] + '%;top:' + a[1] + '%;width:' + a[2] + '%;height:' + a[3] + '%;--k:' + (Math.min(a[2], a[3]) / 100).toFixed(3); }
    function drawRow() {
      if (ws.dial) { ws.dial.destroy(); ws.dial = null; }
      if (ws.done) {
        row.innerHTML = '<div class="hfm-fin"><span class="hfm-star" aria-hidden="true">★</span><span class="hfm-finw">' + esc(it.word) + '</span></div>' +
          '<button type="button" class="hfm-btn hfm-again" data-m="again" aria-label="다시 하기">↺</button><button type="button" class="hfm-btn hfm-say" data-m="say" aria-label="낱말 소리">' + ICON.spk + '</button>';
        return;
      }
      if (!build.length) {   // 만들 글자가 없음: 들어요
        row.innerHTML = '<div class="hfm-fr hfm-glyphon"><span class="hfm-glyph">' + esc(syls[0] ? syls[0].ch : '') + '</span></div>' +
          '<button type="button" class="hfm-btn hfm-hear" data-m="hear">' + ICON.spk + '<span class="hfm-lbl"> 들어요</span></button>';
        return;
      }
      var s = syls[curSi()], roles = rolesW(s), t = L.layoutOf(s.o, !!s.f, s.fp.length > 1), sr = rolesD(s);
      row.innerHTML = '<div class="hfm-fr" data-o="' + (s.o || 'v') + '">' + roles.map(function (r, k) {
        var ki = dialW ? sr.indexOf(kr(r)) : k, on = ki < ws.ri;
        return '<span class="hfm-slot hfm-s-' + r + (on ? ' hfm-on' : '') + (ki === ws.ri ? ' hfm-next' : '') + '" data-r="' + r + '" data-kr="' + kr(r) + '" style="' + slotStyle(t[r]) + '">' + (on ? '<b>' + esc(L.answerOf(s, r)) + '</b>' : '') + '</span>';
      }).join('') + '<span class="hfm-peekg" aria-hidden="true">' + esc(s.ch) + '</span><span class="hfm-glyph" aria-hidden="true">' + esc(s.ch) + '</span></div>' +
        (dialW ? '<div class="hfm-dial"></div><div class="hfm-steps"><button type="button" class="hfm-btn" data-m="up" aria-label="한 칸 위로 돌리기">▲</button><button type="button" class="hfm-btn" data-m="dn" aria-label="한 칸 아래로 돌리기">▼</button></div>' : '<div class="hfm-tray"></div>') +
        '<button type="button" class="hfm-btn hfm-ok" data-m="ok" disabled aria-label="정해요">' + ICON.chk + '<span class="hfm-lbl"> 정해요</span></button>';
      drawTray();
    }
    function drawTray() {
      if (dialW) { drawDial(); return; }
      var tray = q('.hfm-tray'); if (!tray) return;
      var s = syls[curSi()], r = rolesW(s)[ws.ri], ans = L.answerOf(s, r);
      var list = L.poolFor('easy', r, ans, ws.bi * 3 + ws.ri + it.word.length);
      tray.innerHTML = list.map(function (pc) { return '<button type="button" class="hfm-btn hfm-pc ' + roleCls(r) + '" data-m="pc" data-j="' + esc(pc.j) + '" data-r="' + r + '" aria-label="' + esc(ROLE_NM[r] || '') + ' ' + esc(pc.j) + '">' + esc(pc.j) + '</button>'; }).join('');
      ws.pend = null; var ok = q('.hfm-ok'); if (ok) ok.disabled = true;
    }
    /** 위젯 다이얼(축소 1개): 지금 차례 역할의 다이얼, 멈춘 후보는 틀 칸에 연하게 */
    function drawDial() {
      var host = q('.hfm-dial'), D = Dl(); if (!host || !D) return; if (ws.dial) ws.dial.destroy();
      var s = syls[curSi()], r = rolesD(s)[ws.ri], ans = D.answerFor(s, r), lst = D.listFor(lv.id, r, ans), ai = lst.indexOf(ans);
      ws.dial = D.render(host, { list: lst, answer: ans, role: r, start: D.startFor(lv.id, lst, ai), magnet: D.magnetFor(lv.id), compact: true, showAns: lv.id === 'easy', still: reduced(),
        onPick: function (j) { dialTry(r, j); var t = Date.now(); if (t - ws.ls > 230) { ws.ls = t; say(D.passSound(j, r)); } },
        onSettle: function (j) { dialTry(r, j); }, onMove: function () { [].forEach.call(root.querySelectorAll('.hfm-hint'), function (x) { x.classList.remove('hfm-hint'); }); },
        onConfirm: function () { confirm(); } });
      dialTry(r, ws.dial.value()); var ok = q('.hfm-ok'); if (ok) ok.disabled = false;
    }
    function dialTry(r, j, lock) {
      var sl = [].slice.call(root.querySelectorAll('.hfm-slot[data-kr="' + r + '"]')); if (!sl.length) return;
      var parts = [j];
      if (r === 'v' && sl.length > 1) { var jm = L.jamoOf(L.compose('ㅇ', j)); if (jm && jm.vp.length > 1) parts = jm.vp; }
      if (r === 'f' && sl.length > 1 && L.FPARTS[j]) parts = L.FPARTS[j];
      sl.forEach(function (x, k) { var t = parts[k]; x.innerHTML = t ? '<b>' + esc(t === NONE ? '없음' : t) + '</b>' : ''; x.classList.toggle('hfm-try', !lock); if (lock) { x.classList.remove('hfm-next'); x.classList.add('hfm-on'); } });
    }
    function dialConfirm() {
      var D = Dl(), s = syls[curSi()], sr = rolesD(s), r = sr[ws.ri], d = ws.dial; if (!d || !D) return;
      var j = d.settle(), ans = D.answerFor(s, r);
      if (j === ans) {
        ding(); later(function () { say(D.passSound(j, r)); }, 140); d.lock(); dialTry(r, j, true); ws.ri++;
        if (ws.ri < sr.length) { [].forEach.call(root.querySelectorAll('.hfm-slot[data-kr="' + sr[ws.ri] + '"]'), function (x) { x.classList.add('hfm-next'); }); later(drawDial, 500); note('다음 다이얼을 돌려요'); return; }
        q('.hfm-ok').disabled = true;
        later(function () { var fr = q('.hfm-fr'); if (fr) fr.classList.add('hfm-glyphon'); say(s.ch); note(s.ch + ' 글자가 됐어요'); }, 600);
        later(function () { ws.bi++; ws.ri = 0; if (ws.bi >= build.length) finish(); else { drawWord(); drawRow(); fit(); } }, 1900);
      } else {   // 틀림: 빨강·X 없이 「다시 돌려 봐요」 + 방향 단추 반짝
        var dir = D.dirTo(d.index(), d.ans, d.n), sb = q(dir > 0 ? '[data-m="up"]' : '[data-m="dn"]'); if (sb) sb.classList.add('hfm-hint');
        note('다시 돌려 봐요 ' + (dir > 0 ? '위로' : '아래로'));
      }
    }
    function pick(b) {
      var slot = q('.hfm-slot.hfm-next'); if (!slot) return;
      say(L.sndOf(b.dataset.j, b.dataset.r));
      if (ws.pend === b) { b.classList.remove('hfm-used'); slot.innerHTML = ''; slot.classList.remove('hfm-try'); ws.pend = null; q('.hfm-ok').disabled = true; return; }
      if (ws.pend) ws.pend.classList.remove('hfm-used');
      ws.pend = b; b.classList.add('hfm-used'); slot.innerHTML = '<b>' + esc(b.dataset.j) + '</b>'; slot.classList.add('hfm-try');
      q('.hfm-ok').disabled = false; note('붙었어요. 정해요를 눌러요');
    }
    function confirm() {
      if (dialW) { dialConfirm(); return; }
      var b = ws.pend; if (!b) return;
      var s = syls[curSi()], roles = rolesW(s), r = roles[ws.ri], slot = q('.hfm-slot.hfm-next');
      if (L.judge({ r: r, j: L.answerOf(s, r) }, { r: b.dataset.r, j: b.dataset.j })) {
        ding(); later(function () { say(L.sndOf(b.dataset.j, r)); }, 140);
        slot.classList.remove('hfm-try', 'hfm-next'); slot.classList.add('hfm-on'); ws.ri++; ws.pend = null;
        if (ws.ri < roles.length) { var nx = q('.hfm-slot[data-r="' + roles[ws.ri] + '"]'); if (nx) nx.classList.add('hfm-next'); drawTray(); note('다음 조각을 골라요'); return; }
        q('.hfm-tray').innerHTML = ''; q('.hfm-ok').disabled = true;
        later(function () { var fr = q('.hfm-fr'); if (fr) fr.classList.add('hfm-glyphon'); say(s.ch); note(s.ch + ' 글자가 됐어요'); }, 600);
        later(function () { ws.bi++; ws.ri = 0; if (ws.bi >= build.length) finish(); else { drawWord(); drawRow(); fit(); } }, 1900);
      } else {   // 틀림: 빨강·X 없이 조각이 돌아가요
        b.classList.remove('hfm-used'); slot.innerHTML = ''; slot.classList.remove('hfm-try'); ws.pend = null; q('.hfm-ok').disabled = true; note('다시 골라 봐요');
      }
    }
    function finish() {
      ws.done = true; drawWord(); drawRow(); fit(); later(function () { say(it.say || it.word); }, 300);
      usage('hf-merge', 'mount');
      if (o.onDone) { try { o.onDone({ word: it.word, item: it }); } catch (e) {} }
    }
    function again() { ws.bi = 0; ws.ri = 0; ws.done = false; ws.pend = null; drawWord(); drawRow(); fit(); }
    function big() {
      usage('hf-open', 'mount');
      if (typeof o.openFull === 'function') { try { o.openFull({ word: it.word, item: it }); } catch (e) {} return; }   // 부르는 쪽이 여는 방법을 정할 수 있어요
      open(doc.body, { words: [it], startWord: it.word, level: o.level ? lv.no : undefined, scope: o.scope, input: o.input, title: o.title, source: it.source !== 'basic' ? it.source : o.source, speak: o.speak, chime: o.chime,
        peekSec: o.peekSec, peekFrame: o.peekFrame, showToggle: o.showToggle, startShown: o.startShown, peekCountsHelp: o.peekCountsHelp });
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b || !root.contains(b)) return; e.stopPropagation(); var m = b.dataset.m;
      if (m === 'big') big();
      else if (m === 'eye') setShowW(!ws.show);
      else if (m === 'pc') pick(b);
      else if (m === 'ok') confirm();
      else if (m === 'up' || m === 'dn') { b.classList.remove('hfm-hint'); if (ws.dial) ws.dial.step(m === 'up' ? 1 : -1); }
      else if (m === 'again') again();
      else if (m === 'say') say(it.say || it.word);
      else if (m === 'hear') { say(it.say || it.word); later(finish, 900); }
    });
    wordEl.addEventListener('click', function (e) {   // 낱말 자리: 글자가 숨어 있으면 잠깐 보기, 보이면 그 글자 소리
      if (!ws.show && !ws.done) { peekW(); return; }
      var c = e.target.closest('.hfm-wc'); if (c) say(c.textContent);
    });

    /** 크기 맞추기: 조각 크기 --p(48px 이상), 틀 --F. 영역이 모자라면 접어요 */
    function fit() {
      if (ws.closed) return;
      root.classList.remove('hfm-folded'); q('.hfm-fold').hidden = true; q('.hfm-in').hidden = false;
      var W = root.clientWidth, H = root.clientHeight, pad = 6, gap = 5, p = 48;
      var eb = q('.hfm-eye'); if (eb) eb.hidden = W < 280;   // 좁은 위젯은 「👁」 토글 생략(낱말 자리 누르기 = 잠깐 보기는 그대로)
      if (size === 'm') for (p = 72; p > 48; p -= 4) if (H >= pad * 2 + gap + p + 52 && W >= pad * 2 + Math.round(p * 1.3) + gap * 3 + p * 3) break;
      var F = Math.max(52, Math.min(Math.round(p * (size === 'm' ? 1.6 : 1.17)), H - pad * 2 - gap - p));
      var narrow = W < pad * 2 + F + gap * 3 + p * 2 + p * 2.6;
      root.classList.toggle('hfm-narrow', narrow);
      root.style.setProperty('--p', p + 'px'); root.style.setProperty('--F', F + 'px'); root.classList.toggle('hfm-tall', F >= 101);
      drawWord(); if (eb && !eb.hidden && ws.cw < 24) { eb.hidden = true; drawWord(); }   // 긴 낱말이라 글자 칸이 작아지면 「👁」 생략
      if (ws.dial) ws.dial.refit();
      // 상황판은 1920x1080 무대를 transform 으로 줄여요 → 실제 화면 픽셀(getBoundingClientRect)로도 봐요: 실제 높이 90px·폭 150px 미만이거나 조각이 30px 보다 작게 보이면 접어요
      var rect = root.getBoundingClientRect(), sc = root.offsetWidth ? rect.width / root.offsetWidth : 1;
      var inner = q('.hfm-in'), over = inner.scrollWidth > W + 1 || inner.scrollHeight > H + 1 || H < 119 || W < 200 || rect.height < 90 || rect.width < 150 || p * sc < 30;
      ws.scale = sc;
      if (over) { root.classList.add('hfm-folded'); q('.hfm-fold').hidden = false; inner.hidden = true; }
      ws.fold = over;
    }
    var ro = global.ResizeObserver ? new global.ResizeObserver(function () { fit(); }) : null; if (ro) { ro.observe(el); ro.observe(root); }
    function onWin() { fit(); } global.addEventListener('resize', onWin);   // transform 축소 비율은 창 크기로 바뀌어요(ResizeObserver 는 transform 을 못 봐요)
    eyeUpd(); drawRow(); fit();
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(fit);
    return {
      root: root, state: ws, item: it, plan: P, refit: fit,
      peek: peekW, setShow: setShowW,
      destroy: function () { ws.closed = true; ws.timers.forEach(clearTimeout); if (ws.peekT) clearTimeout(ws.peekT); if (ws.dial) ws.dial.destroy(); if (ro) ro.disconnect(); global.removeEventListener('resize', onWin); if (root.parentNode) root.parentNode.removeChild(root); }
    };
  }

  /* JMHangulFlip.button(el, {word|item|provider|words, label?, level?, scope?, source?}) → {el, destroy()} — 작은 「가+」 단추(48px). 누르면 open */
  function button(el, o) {
    o = o || {}; var doc = global.document; if (!el || !doc) return { el: null, destroy: function () {} };
    var b = doc.createElement('button'); b.type = 'button'; b.className = 'hfb';
    b.innerHTML = '<span aria-hidden="true">가<b>+</b></span>'; b.setAttribute('aria-label', o.label || '글자 만들기'); b.title = o.label || '글자 만들기';
    b.addEventListener('click', function (e) {
      e.stopPropagation(); e.preventDefault();
      var words = o.provider || o.words || (o.item ? [o.item] : o.word ? [o.word] : undefined);
      open(doc.body, { words: words, title: o.label, source: o.source, level: o.level, scope: o.scope, input: o.input, startWord: o.startWord || (o.item && o.item.word) || o.word, speak: o.speak, chime: o.chime,
        peekSec: o.peekSec, peekFrame: o.peekFrame, showToggle: o.showToggle, startShown: o.startShown, peekCountsHelp: o.peekCountsHelp });
    });
    el.appendChild(b);
    return { el: b, destroy: function () { if (b.parentNode) b.parentNode.removeChild(b); } };
  }

  global.JMHangulFlip = { open: open, mount: mount, button: button, sound: sound, LOGK: LOGK, LSK: LSK, loadRec: loadRec, saveRec: saveRec };
})(typeof window !== 'undefined' ? window : this);
