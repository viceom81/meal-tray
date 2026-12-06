/*
 * hangul-flip.js — 「글자 짝꿍」 활동 화면 (서울정문학교 정문학교 상황판) · 바닐라 JS
 * ------------------------------------------------------------
 *   JMHangulFlip.open(host, {
 *     level   : 1쉬움 · 2보통 · 3어려움 (또는 'easy'|'normal'|'hard'). 없으면 「수준 고르기」 화면부터(선생님이 정한 수준에 표시),
 *     words   : ['아기','우유'] 처럼 낱말 직접 지정(없으면 선생님이 고른 꾸러미 → 수준별 기본 목록),
 *     speak(text), chime(), soundOn(), onClose(), tempo(1, 시험용: 작을수록 빨라요)
 *   }) → { close, root, state, openTeacher, setLevel }
 *   JMHangulFlip.sound = { say(text), ding(), praise() }   ← 소리 함수 한 곳. 녹음으로 바꾸려면 sayMap['아']='sounds/hangul/a.mp3' 만 적거나 이 세 함수를 바꿔 끼워요.
 *
 * 흐름: 수준 고르기 → 그림 누르기(낱말 통째 소리) → 「만들어요」 → [시범] → [같이 · 평가] 글자 틀 채우기 → 낱말 완성 → … → 결과(별 1~3 · 틀린 것 다시 · 다음 수준 권유)
 *   쉬움   = 시안 A: 조각을 한 번 누르면 느리게 날아가 칸에 붙고 「정해요」로 확정 (첫 낱말은 구경부터)
 *   보통   = 시안 B: 「쪼개요·붙여요」 시범 → 빈칸 하나(조각 한 번 누름 + 정해요)
 *   어려움 = A 의 받침 칸 열기(중성 확정 뒤 받침 칸이 열리고 받침 없는 글자는 「없음」 조각) + B 의 빈칸 둘
 *   「누르고 있기」 = 시안 C 에서 가져온 것: 낱말이 완성된 뒤 누르고 있는 동안 글자 소리를 천천히 이어 들려줘요(보상)
 * 규칙: 소리값 중심(그·느·아) · 학생이 고른 뒤 「정해요」로 확정(자동 고정 없음) · 틀려도 빨강·X·감점 없이 조각이 제자리로, 시간이 지나면 도움이 한 칸씩(반짝 → 손가락 → 틀린 보기 흐리게)
 * 계산(정답·문항·별·기록)은 js/hangul-logic.js, 낱말·그림은 js/hangul-words.js 한 곳. 이 파일은 그리기·눌림·소리·저장만 해요.
 * 저장(이 기기에만, 이름·사진 없음): 'jm.level.hangul' = {level, hintSec, words:{수준:[낱말]}, days:{날짜:{n,ind}}} · 'jm.hangul.log' = 최근 20회(점수·수준·틀린 자모)
 * 움직임: 느리고 번쩍임 없이. ?fx=lite · prefers-reduced-motion · html.mg-zoom 에서는 이동 없이 바로 놓여요. 이름은 hf- 로 시작해요.
 * 선생님 설정: 톱니(위쪽)를 0.7초 꾹 누르기 → 처음 수준 · 도움 기다리는 시간 · 낱말 고르기 · 최근 기록.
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
    next: '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="hf-ps" d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8l-5.8 3.3 1.4-6.4L2.7 9.3l6.5-.7z"/></svg>';
  var ROLE_NM = { c: '자음', v: '모음', f: '받침' };
  function roleCls(r) { return r === 'c' ? 'hf-cons' : r === 'v' ? 'hf-vow' : 'hf-fin'; }
  var NONE = L.NONE;

  // ═════════ 열기 ═════════
  function open(host, options) {
    options = options || {};
    var doc = global.document; host = host || doc.body;
    var tempo = +options.tempo > 0 ? +options.tempo : 1;
    var st = { phase: 'pick', lv: null, home: 1, closed: false, timers: [], sound: true, hintSec: L.HINT_BASE, cursor: 0, round: [], wi: 0, word: '', syls: [], steps: [], pi: 0, ci: 0,
      doneSyl: [], recs: [], ready: false, retry: false, orient: 'v', pk: { todo: [], pend: null, ht: [], fing: null, rec: null }, hold: null, demo: null, sum: null };
    var rec0 = loadRec();
    st.home = L.clampLevel(rec0.level) || 1; st.hintSec = L.clampHint(rec0.hintSec != null ? rec0.hintSec : L.HINT_BASE);
    var root = doc.createElement('div');
    root.className = 'hf-root' + (host === doc.body ? ' hf-fixed' : '') + (reduced() ? ' hf-still' : '');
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
    host.appendChild(root);
    var stage = root.querySelector('.hf-stage'), layer = root.querySelector('.hf-layer'), hero = root.querySelector('.hf-hero'), work = root.querySelector('.hf-work');
    function $(s, r) { return (r || root).querySelector(s); }
    function $$(s, r) { return Array.prototype.slice.call((r || root).querySelectorAll(s)); }
    function still() { return reduced(); }
    function later(fn, ms) {
      var t = setTimeout(function () { if (st.closed) return; if (!root.isConnected) { close(true); return; } fn(); }, Math.max(0, ms * tempo)); st.timers.push(t); return t;
    }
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

    // ── 낱말 꾸러미: 직접 지정 → 선생님이 고른 것 → 수준별 기본 ──
    function wordsFor(id) {
      var arr = null;
      if (options.words && options.words.length) arr = options.words.map(function (w) { return typeof w === 'string' ? w : w && w.word; });
      else { var sv = loadRec().words && loadRec().words[id]; if (Array.isArray(sv)) arr = sv; }
      if (arr) { arr = arr.filter(function (w, i) { return typeof w === 'string' && L.wordOk(w) && arr.indexOf(w) === i; }); if (arr.length) return arr; }
      return Wd.defaults(id);
    }

    // ── 레이어 위 조각: 칸·트레이에 놓기(날아가기) ──
    var PCS = [], followT = 0;
    function rectIn(el) { var A = layer.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - A.left, y: r.top - A.top, w: r.width, h: r.height }; }
    function trans(dur) { return dur && !still() ? ['left', 'top', 'width', 'height', 'font-size'].map(function (p) { return p + ' ' + (dur * tempo) + 'ms ease-in-out'; }).join(',') : 'none'; }
    function place(pc, tg, dur) {
      if (!tg || !tg.isConnected) return;
      var r = rectIn(tg), k = +(tg.dataset.k || 0.88), sz = Math.min(r.w, r.h) * k;
      if (pc._tg && pc._tg !== tg && pc._tg.classList) pc._tg.classList.remove('hf-filled');
      pc._tg = tg;
      if (tg.classList.contains('hf-slot')) {   // 글자 틀 칸: 칸을 꽉 채우는 조각
        tg.classList.add('hf-filled');
        var w = r.w * 0.9, h = r.h * 0.9; pc.classList.add('hf-inslot'); pc.style.transition = trans(dur);
        pc.style.left = (r.x + (r.w - w) / 2) + 'px'; pc.style.top = (r.y + (r.h - h) / 2) + 'px'; pc.style.width = w + 'px'; pc.style.height = h + 'px'; pc.style.fontSize = Math.min(h * 0.98, w * 0.88) + 'px'; return;
      }
      pc.classList.remove('hf-inslot'); pc.style.transition = trans(dur);
      pc.style.left = (r.x + (r.w - sz) / 2) + 'px'; pc.style.top = (r.y + (r.h - sz) / 2) + 'px'; pc.style.width = sz + 'px'; pc.style.height = sz + 'px'; pc.style.fontSize = (sz * 0.55) + 'px';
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
    function drawWrow() {
      var h = '', pg = '', building = st.phase === 'build', easy = lvId() === 'easy', wr = $('.hf-wrow'); if (!wr) return;
      st.syls.forEach(function (s, i) {
        var cls = st.ready || st.phase === 'done' ? 'hf-done' : (st.doneSyl[i] ? 'hf-done' : (easy ? 'hf-ghost' : 'hf-blank')), cur = building && i === st.ci && !st.doneSyl[i];
        h += '<button type="button" class="hf-wc ' + cls + (cur ? ' hf-cur' : '') + '" data-i="' + i + '" aria-label="' + esc(s.ch) + ' 소리 듣기">' + esc(s.ch) + '</button>';
        pg += '<i class="' + (st.doneSyl[i] || st.phase === 'done' ? 'hf-done' : (cur ? 'hf-cur' : '')) + '">' + STARI + '</i>';
      });
      wr.innerHTML = h; var pr = $('.hf-prog'); if (pr) pr.innerHTML = pg; fitHero();
    }
    function fitHero() {
      var wr = $('.hf-wrow'); if (!hero || !wr || !st.syls.length) return;
      var n = st.syls.length, pic = $('.hf-pic'), pw = pic ? pic.offsetWidth : 160, avail = Math.max(120, hero.clientWidth - 6), gapK = 0.08, wc = Math.min(pw * 0.4, avail / (n + (n - 1) * gapK));
      wc = Math.max(26, Math.floor(wc)); hero.style.setProperty('--wc', wc + 'px');
      var rowW = n * wc + (n - 1) * Math.max(4, wc * gapK), sc = st.phase === 'done' ? Math.min(1.12, avail / rowW) : 1;
      wr.style.transform = sc > 1.01 ? 'scale(' + sc.toFixed(3) + ')' : 'none'; wr.style.marginBottom = sc > 1.01 ? Math.round(wc * (sc - 1) * 0.5) + 'px' : '0';
    }
    function chipText() {
      var step = st.steps[st.pi], nm = { see: '구경', demo: '시범', seq: '순서대로', one: '빈칸 하나', two: '빈칸 둘' }[step && step.kind] || '';
      return esc(st.lv.name) + ' · ' + st.word.length + '글자 · ' + (st.wi + 1) + '/' + st.round.length + '번째' + (nm && st.phase === 'build' ? ' · ' + nm : '');
    }
    function heroHtml() {
      return '<div class="hf-hr"><button type="button" class="hf-pic" data-a="pic" aria-label="그림 누르면 낱말 소리">' + Wd.pic(st.word) + '<span class="hf-tap" aria-hidden="true">' + ICON.tap + '</span></button>' +
        '<div class="hf-wrow"></div><div class="hf-prog" aria-hidden="true"></div></div><div class="hf-chip"></div>';
    }

    // ── 글자 틀 줄(Strip): 낱말 글자 수만큼 틀을 한 번 만들고 위치·크기만 layoutFrames 로 ──
    var Strip = { fr: [], ph: null, ro: null };
    function stripEl() { return $('.hf-strip'); }
    function stripBuild() {
      work.innerHTML = '<div class="hf-col"><div class="hf-strip hf-nt"></div></div><div class="hf-side"></div>';
      var el = stripEl(); Strip.fr = [];
      if (global.ResizeObserver) { if (Strip.ro) Strip.ro.disconnect(); Strip.ro = new global.ResizeObserver(function () { stripApply(true); relayout(); }); Strip.ro.observe(el); }
      st.syls.forEach(function (sy, i) {
        var f = doc.createElement('div'); f.className = 'hf-fr hf-todo' + (lvId() === 'easy' ? ' hf-ez' : ''); f.dataset.i = i;
        f.innerHTML = '<span class="hf-ord" aria-hidden="true">' + esc(lvId() === 'easy' ? sy.ch : (i + 1)) + '</span>'; el.appendChild(f); Strip.fr.push(f);
      });
      var ph = doc.createElement('div'); ph.className = 'hf-fph'; el.appendChild(ph); Strip.ph = ph;
      stripApply(true);
      global.requestAnimationFrame(function () { global.requestAnimationFrame(function () { el.classList.remove('hf-nt'); }); });
    }
    function stripApply(quiet) {
      var el = stripEl(); if (!el || !Strip.fr.length) return;
      var W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
      var fin = st.phase === 'done';
      var Lay = L.layoutFrames(st.syls.length, W, H, st.ci, { final: fin, vw: root.clientWidth || W, vh: root.clientHeight || H });
      st.lay = Lay; el.dataset.lm = Lay.mode;
      Strip.fr.forEach(function (f, i) {
        var r = Lay.rect[i], act = !fin && st.phase === 'build' && i === st.ci, done = fin || (!!st.doneSyl[i] && !act);
        f.style.left = r.x + 'px'; f.style.top = r.y + 'px'; f.style.width = r.w + 'px'; f.style.height = r.h + 'px'; f.style.opacity = r.vis ? 1 : 0; f.style.pointerEvents = 'none';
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
    function applyLayout(fr, o, hasF) {
      var t = L.layoutOf(o, hasF);
      ['c', 'v', 'f'].forEach(function (r) { var a = t[r]; fr.style.setProperty('--' + r + 'x', a[0]); fr.style.setProperty('--' + r + 'y', a[1]); fr.style.setProperty('--' + r + 'w', a[2]); fr.style.setProperty('--' + r + 'h', a[3]); });
      fr.dataset.o = o; fr.dataset.hf = hasF ? '1' : '0'; st.orient = o;
    }
    function slotsHtml(s, roles) {
      return roles.map(function (r) { return '<div class="hf-slot hf-' + r + '" data-r="' + r + '"><i class="hf-mk hf-mk-' + r + '"></i></div>'; }).join('') + '<div class="hf-glyph" aria-hidden="true">' + esc(s.ch) + '</div>';
    }
    /** 활성 틀로 만들기: 틀 속 칸을 새로 그리고 틀 줄을 다시 계산 */
    function showSyl(i, known) {
      var s = st.syls[i], fr = Strip.fr[i], roles = L.rolesOf(s, lvId()), hasFslot = roles.indexOf('f') >= 0, fOpen = hasFslot && lvId() !== 'hard';
      st.ci = i; Strip.fr.forEach(function (f) { f.classList.remove('hf-lit'); });
      var o = known ? L.orientOf(s.v) : 'v';
      fr.className = 'hf-fr hf-act' + (hasFslot && !fOpen ? ' hf-fclosed' : '') + (lvId() === 'easy' ? ' hf-ez' : ''); fr.dataset.o0 = o; fr.innerHTML = slotsHtml(s, roles);
      applyLayout(fr, o, fOpen); drawWrow(); stripApply(); return fr;
    }
    function activeFr() { return Strip.fr[st.ci]; }
    function slotEl(r) { var fr = activeFr(); return fr ? $('.hf-slot.hf-' + r, fr) : null; }
    function setSide(html) { var sd = $('.hf-side'); if (sd) sd.innerHTML = html; return sd; }
    function setOrient(o, hasF) { var fr = activeFr(); if (!fr) return; var cur = fr.dataset.hf === '1'; if (fr.dataset.o === o && cur === !!hasF) return; applyLayout(fr, o, hasF == null ? cur : !!hasF); follow(500); }
    function openF() { var fr = activeFr(); if (!fr) return; fr.classList.remove('hf-fclosed'); setOrient(fr.dataset.o || 'v', true); }
    function closeF() { var fr = activeFr(); if (!fr) return; fr.classList.add('hf-fclosed'); setOrient(fr.dataset.o || 'v', false); }
    function lockPiece(r, j) { var sl = slotEl(r); if (!sl) return null; sl.dataset.lock = '1'; sl.classList.add('hf-on'); return mkPiece(j, r, sl, 'hf-lock'); }

    // ── 고르기 도구: 조각 한 번 누르면 날아가 붙고 「정해요」로 확정 ──
    var pk = st.pk;
    function pkRole(t) {
      var one = st.steps[st.pi] && st.steps[st.pi].kind !== 'seq';
      if (t.r === 'c') return one ? '빠진 첫 조각을 골라요' : '첫 칸에 들어갈 조각을 골라요';
      if (t.r === 'v') return one ? '빠진 모음 조각을 골라요' : '이번엔 모음 조각이에요';
      return t.j === NONE || lvId() === 'hard' ? '받침이 있으면 받침 조각, 없으면 「없음」을 골라요' : (one ? '빠진 받침 조각을 골라요' : '받침 조각이 아래로 와요');
    }
    function pkBegin(todo, onDone) { pk.todo = todo.slice(); pk.pend = null; pk.onDone = onDone; pkPool(); }
    function pkStop() { pkClearHint(); pk.pend = null; }
    function pkPool() {
      PCS.filter(function (p) { return !p.classList.contains('hf-lock'); }).forEach(rmPiece);
      var t = pk.todo[0]; if (!t) return;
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
        st.recs.push(pk.rec); usage('hf-right', lvId());
        pk.todo.shift(); pk.pend = null; pc.classList.remove('hf-att'); pc.classList.add('hf-lock'); slot.dataset.lock = '1'; slot.classList.add('hf-on'); slot.classList.remove('hf-next');
        $('.hf-ok').disabled = true;
        dingSay(L.sndOf(t.j, t.r));   // 딩 + 자모 소리
        if (r === 'v') { var o2 = L.orientOf(t.j) || 'v'; if (lvId() === 'hard') { activeFr().classList.remove('hf-fclosed'); setOrient(o2, true); } else setOrient(o2); }   // 모음이 정해지면 칸 배치 확정(어려움은 이때 받침 칸도 열려요)
        if (r === 'f' && t.j === NONE && lvId() === 'hard') later(function () { closeF(); pc.classList.add('hf-fade'); pc.style.opacity = 0; }, 800);
        PCS.filter(function (p) { return !p.classList.contains('hf-lock'); }).forEach(function (p) { p.classList.add('hf-gone'); later(function () { rmPiece(p); }, 800); });
        if (!pk.todo.length) { msg('모두 붙었어요', 'ok'); later(pk.onDone, 1100); }
        else later(function () { if (st.phase === 'build') pkPool(); }, 1000);
      } else {
        pk.rec.wrong++; usage('hf-wrong', lvId()); pkRelease(pc);   // 틀림: 소리·빨강·X 없이 조각이 부드럽게 돌아감
        msg('다시 골라 봐요. 소리를 들어 보세요', 'soft'); pkArm(true);
      }
    }
    function pkClearHint() {
      pk.ht.forEach(clearTimeout); pk.ht = [];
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
      sh.innerHTML = '<h2>어느 수준으로 할까요?</h2><div class="hf-lvs">' + L.LEVELS.map(function (l) {
        var ex = { easy: '아기', normal: '고구마', hard: '감' }[l.id];
        return '<button type="button" class="hf-lv' + (st.home === l.no ? ' hf-rec' : '') + '" data-a="lv" data-v="' + l.no + '"><span class="hf-ex" aria-hidden="true">' + esc(ex) + '</span><b>' + esc(l.name) + '</b><small>' + esc(l.desc) + '</small>' + (st.home === l.no ? '<span class="hf-tag">선생님이 정한 수준</span>' : '') + '</button>';
      }).join('') + '</div>';
      stage.appendChild(sh); hero.innerHTML = ''; work.innerHTML = '';
      msg('수준을 골라요'); say('수준을 골라요.');
    }
    function setLevel(no) {
      var l = L.level(no); if (!l) return; st.lv = l; st.cursor = 0; hide('.hf-sheet'); stage.dataset.lv = l.id; usage('hf-open', l.id); startRound();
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
      clearAll(); clearLayer(); hide('.hf-sheet'); Strip.fr = []; Strip.ph = null;
      st.word = st.round[st.wi]; st.syls = L.syllables(st.word); st.steps = L.plan(lvId(), st.syls.length, st.wi === 0 && !st.retry); st.pi = 0; st.ci = 0; st.doneSyl = []; st.ready = false; st.demo = null;
      setPhase('intro'); $('.hf-mimg').src = BASE + 'img/mascot/mascot_idle.png';
      hero.innerHTML = heroHtml(); $('.hf-chip').innerHTML = chipText(); $('.hf-pic').classList.add('hf-invite'); drawWrow();
      work.innerHTML = '<div class="hf-intro"><button type="button" class="hf-btn hf-pri hf-big hf-go" data-a="go" disabled>' + ICON.chk + ' 만들어요</button></div>';
      msg('그림을 눌러 보세요'); say('그림을 눌러 보세요');
      later(function () { if (st.phase === 'intro') { var g = $('.hf-go'); if (g && g.disabled) { g.disabled = false; g.classList.add('hf-hint'); } } }, L.hintDelays(lvId(), st.hintSec, false)[0] / 1);   // 그림을 안 눌러도 기다리면 단추가 열려요
    }
    function picTap() {
      say(st.word);
      if (st.phase === 'intro') {
        st.ready = true; $('.hf-pic').classList.remove('hf-invite'); var tp = $('.hf-tap'); if (tp) tp.style.display = 'none'; drawWrow();
        msg(esc(st.word) + '! 이제 ' + ({ easy: '조각을 모아', normal: '글자를 쪼개고 붙여', hard: '칸을 열어' })[lvId()] + ' 봐요');
        var g = $('.hf-go'); if (g) { g.disabled = false; g.classList.add('hf-hint'); }
      }
    }
    function startBuild() {
      setPhase('build'); st.pi = 0; st.doneSyl = []; st.ready = false; clearAll(); drawWrow();
      var pic = $('.hf-pic'); pic.classList.remove('hf-invite'); pic.classList.add('hf-dim'); var tp = $('.hf-tap'); if (tp) tp.style.display = 'none';
      stripBuild(); runStep();
    }
    function isLastFor(si) { for (var i = st.pi + 1; i < st.steps.length; i++) if (st.steps[i].si === si) return false; return true; }
    function fillWrow(i) { st.doneSyl[i] = true; drawWrow(); var e = $$('.hf-wrow .hf-wc')[i]; if (e) e.classList.add('hf-pop'); stripApply(); }
    function runStep() {
      clearTimers(); pkStop(); var step = st.steps[st.pi]; if (!step) { wordDone(); return; }
      $('.hf-chip').innerHTML = chipText();
      if (step.kind === 'see') runSee(step); else if (step.kind === 'demo') runDemo(step); else runFill(step);
    }
    function nextStep() { st.pi++; if (st.pi < st.steps.length) runStep(); else wordDone(); }
    function mergeSyl(onNext) {
      var s = st.syls[st.ci], fr = activeFr(), last = isLastFor(st.ci);
      later(function () {
        fr.classList.add('hf-glyphon'); PCS.forEach(function (p) { p.classList.add('hf-fade'); p.style.opacity = 0; }); say(s.ch);   // 글자 완성 = 글자 소리
        if (last) fillWrow(st.ci); msg('<b>' + esc(s.ch) + '</b> 글자가 됐어요', 'ok'); usage('hf-merge', lvId());
      }, 900);
      later(onNext || nextStep, 3000);
    }

    // ── 채우기(쉬움 순서대로 · 보통 빈칸 하나 · 어려움 순서대로/빈칸 둘) ──
    function runFill(step) {
      var s = st.syls[step.si], blanks = L.blanksOf(step, s, lvId()), locked = L.lockedOf(step, s, lvId()), known = blanks.indexOf('v') < 0;
      clearLayer(); showSyl(step.si, known); setSide(sideHtml());
      locked.forEach(function (r) { lockPiece(r, L.answerOf(s, r)); });
      if (known && lvId() === 'hard') { /* 어려움은 중성이 정해져야 받침 칸이 열려요 */ }
      pkBegin(blanks.map(function (r) { return { r: r, j: L.answerOf(s, r) }; }), function () { mergeSyl(); });
      $('.hf-ok').onclick = pkConfirm;
    }

    // ── 구경(쉬움 첫 낱말): 조각이 저절로 날아가 붙고 「정해요」가 눌리는 장면 ──
    function runSee(step) {
      var s = st.syls[step.si], roles = L.rolesOf(s, 'easy'), done = false, pcs = {};
      clearLayer(); showSyl(step.si, true);
      setSide('<div class="hf-tray" style="--tc:1"><div class="hf-tc" data-k=".9"></div></div><div class="hf-crow"><button type="button" class="hf-btn hf-big" data-a="skip">해 봐요 ' + ICON.next + '</button></div>');
      msg('구경해요. 조각이 칸으로 가요');
      var t0 = 900;
      roles.forEach(function (r, k) {
        var j = L.answerOf(s, r), start = t0 + k * 4200;
        later(function () {
          var cell = $('.hf-tc'), pc = pcs[r] = mkPiece(j, r, cell, 'hf-att'); msg(esc(ROLE_NM[r]) + ' 조각 ' + (j === 'ㅇ' ? 'ㅇ (소리 없음)' : esc(j)));
          global.requestAnimationFrame(function () { place(pc, slotEl(r), 1600); });
        }, start);
        later(function () { say(L.sndOf(j, r)); }, start + 1700);
        later(function () {
          var sl = slotEl(r), pc = pcs[r]; if (!pc) return;
          pc.classList.remove('hf-att'); pc.classList.add('hf-lock'); sl.dataset.lock = '1'; sl.classList.add('hf-on'); dingSay(L.sndOf(j, r));   // 「정해요」가 눌리는 장면: 딩 + 소리
          if (r === 'v') setOrient(L.orientOf(j) || 'v');
        }, start + 2700);
      });
      later(function () { if (!done) { done = true; mergeSyl(); } }, t0 + roles.length * 4200 - 600);
    }

    // ── 시범(보통 첫 낱말): 쪼개요 → 붙여요 ──
    function runDemo(step) {
      var s = st.syls[step.si], roles = L.rolesOf(s, lvId()), fr, pcs = [], splitDone = false;
      clearLayer(); fr = showSyl(step.si, true); fr.classList.add('hf-glyphon');
      var sb = roles.map(function (r, i) { return '<div class="hf-sc' + (r === 'c' && s.c === 'ㅇ' ? ' hf-sil' : '') + '" data-r="' + r + '"><i class="hf-n">' + (i + 1) + '</i><button type="button" class="hf-spk" aria-label="소리 듣기">' + ICON.spk + '</button></div>'; }).join('');
      setSide('<div class="hf-sbox">' + sb + '</div><div class="hf-crow"><button type="button" class="hf-btn hf-big hf-pri hf-split" data-a="split">' + ICON.split + ' 쪼개요</button><button type="button" class="hf-btn hf-big hf-pri hf-join" data-a="join" disabled>' + ICON.join + ' 붙여요</button></div>' +
        '<div class="hf-crow"><button type="button" class="hf-btn" data-a="skip">해 봐요 ' + ICON.next + '</button></div>');
      var cells = $$('.hf-sbox .hf-sc');
      pcs = roles.map(function (r) { var p = mkPiece(s[r] || NONE, r, slotEl(r), 'hf-lock hf-hid'); p.onclick = function () { if (splitDone) say(L.sndOf(p.dataset.j, r)); }; return p; });
      cells.forEach(function (c) { $('.hf-spk', c).onclick = function () { var r = c.dataset.r; if (c.classList.contains('hf-lit')) say(L.sndOf(L.answerOf(s, r), r)); }; });
      msg('「쪼개요」를 눌러요'); $('.hf-split').classList.add('hf-hint');
      st.demo = {
        split: function () {
          var b = $('.hf-split'); b.disabled = true; b.classList.remove('hf-hint'); splitDone = true; msg('소리 하나, 칸 하나로 쪼개져요'); fr.classList.remove('hf-glyphon');
          pcs.forEach(function (p) { p.classList.remove('hf-hid'); });
          pcs.forEach(function (p, i) {
            later(function () { place(p, cells[i], 1500); cells[i].classList.add('hf-hasp'); }, 900 + i * 2600);
            later(function () { var r = roles[i]; if (s[r] === 'ㅇ' && r === 'c') msg('ㅇ은 소리가 없는 칸이에요', 'soft'); else { say(L.sndOf(L.answerOf(s, r), r)); msg('소리 ' + (i + 1) + ': ' + esc(L.sndOf(L.answerOf(s, r), r)), ''); } cells[i].classList.add('hf-lit'); }, 900 + i * 2600 + 1600);
          });
          later(function () { var j = $('.hf-join'); if (!j) return; j.disabled = false; j.classList.add('hf-hint'); msg('「붙여요」를 눌러요'); }, 900 + pcs.length * 2600);
        },
        join: function () {
          var b = $('.hf-join'); b.disabled = true; b.classList.remove('hf-hint'); msg('다시 붙어요');
          pcs.forEach(function (p, i) { place(p, slotEl(roles[i]), 1500); });
          later(function () { fr.classList.add('hf-glyphon'); pcs.forEach(function (p) { p.classList.add('hf-fade'); p.style.opacity = 0; }); say(s.ch); msg('<b>' + esc(s.ch) + '</b> 글자가 됐어요', 'ok'); }, 1600);
          later(nextStep, 3600);
        }
      };
    }

    // ── 낱말 완성 ──
    function wordDone() {
      clearAll(); clearLayer(); setPhase('done');
      var pic = $('.hf-pic'); if (pic) pic.classList.remove('hf-dim'); drawWrow();
      praiseSnd(); later(function () { say(st.word); }, 700);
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
      function lit(i) { $$('.hf-wrow .hf-wc').forEach(function (w, k) { w.classList.toggle('hf-lit', k === i); }); Strip.fr.forEach(function (f, k) { f.classList.toggle('hf-lit', k === i); }); }
      (function step() {
        if (!st.hold || st.hold !== h) return;
        if (h.i >= n) { lit(-1); say(st.word); msg('<b>' + esc(st.word) + '</b>', 'ok'); return; }
        lit(h.i); say(st.syls[h.i].ch); h.i++; h.t = later(step, 1100);
      })();
    }
    function holdStop(silent) {
      var h = st.hold; if (!h) return; st.hold = null; if (h.t) clearTimeout(h.t);
      $$('.hf-wrow .hf-wc').forEach(function (w) { w.classList.remove('hf-lit'); }); Strip.fr.forEach(function (f) { f.classList.remove('hf-lit'); });
      var btn = $('.hf-hold'); if (btn) btn.classList.remove('hf-held');
      if (!silent) try { global.speechSynthesis && global.speechSynthesis.cancel(); } catch (e) {}
    }

    // ── 결과 ──
    function showResult() {
      clearAll(); clearLayer(); hide('.hf-sheet'); setPhase('result');
      var sum = st.sum = L.summarize(st.recs), no = st.lv.no, date = L.ymd();
      var rec = L.addDay(loadRec(), sum.n, sum.ind, date); rec.level = L.clampLevel(rec.level) || st.home; rec.hintSec = st.hintSec; saveJson(LSK, rec);
      saveJson(LOGK, L.addLog(loadJson(LOGK, []), { d: date, lv: no, stars: sum.stars, n: sum.n, ind: sum.ind, wrong: sum.wrong }));
      var adv = L.advice(no, sum.stars, rec.days);
      usage('hf-merge', lvId() + '-result-s' + sum.stars);
      var sh = doc.createElement('div'); sh.className = 'hf-sheet hf-result';
      sh.innerHTML = '<h2>끝까지 했어요!</h2><div class="hf-stars" role="img" aria-label="별 ' + sum.stars + '개">' + [1, 2, 3].map(function (k) { return '<span class="hf-star' + (k <= sum.stars ? ' hf-on' : '') + '">' + STAR + '</span>'; }).join('') + '</div>' +
        '<div class="hf-res-say">' + (sum.n ? sum.n + '칸 중 ' + sum.ind + '칸을 혼자 했어요' : '모두 했어요') + '</div>' +
        (sum.retry.length ? '<div class="hf-res-list" aria-label="다시 해 볼 낱말">' + sum.retry.map(function (w) { return '<span class="hf-wcard"><span class="hf-th">' + Wd.pic(w) + '</span>' + esc(w) + '</span>'; }).join('') + '</div>' : '') +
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
        var picked = wordsFor(lid), have = {}; var all = Wd.list({ level: lid }); Wd.fromProviders({ level: lid }).words.forEach(function (e) { if (L.fitsLevel(lid, e.word)) all.push(e); });
        all = all.filter(function (e) { if (have[e.word]) return false; have[e.word] = 1; return true; });
        return all.map(function (e) { var on = picked.indexOf(e.word) >= 0; return '<button type="button" class="' + (on ? 'hf-on' : '') + '" data-a="tw" data-w="' + esc(e.word) + '" aria-pressed="' + (on ? 'true' : 'false') + '"><span class="hf-th">' + Wd.pic(e.word) + '</span><span>' + esc(e.word) + '<small>' + e.word.length + '글자 · ' + (e.hasFinal ? '받침 있음' : '받침 없음') + '</small></span></button>'; }).join('');
      }
      var lid = (L.level(lid0) || st.lv || L.level(cur)).id, rows = log.slice(-7).reverse().map(function (r) { var l = L.level(r.lv); return '<span>' + esc((r.d || '').slice(5)) + ' · ' + esc(l ? l.name : '') + ' · 별 ' + (+r.stars || 0) + ' · 혼자 ' + (+r.ind || 0) + '/' + (+r.n || 0) + '</span>'; }).join('') || '<span>아직 기록이 없어요</span>';
      var wrong = {}; log.forEach(function (r) { Object.keys(r.wrong || {}).forEach(function (k) { wrong[k] = (wrong[k] || 0) + r.wrong[k]; }); });
      var top = Object.keys(wrong).sort(function (a, b) { return wrong[b] - wrong[a]; }).slice(0, 4).map(function (k) { return esc(k) + ' ' + wrong[k] + '번'; }).join(' · ');
      sec.innerHTML = '<h2>선생님 설정 <span class="hf-stat">(이 기기에만 저장 · 이름은 저장하지 않아요)</span></h2>' +
        '<div class="hf-t-sec"><h3>처음 수준</h3><div class="hf-seg">' + L.LEVELS.map(function (l) { return '<button type="button" class="' + (cur === l.no ? 'hf-on' : '') + '" data-a="tlv" data-v="' + l.no + '">' + esc(l.name) + '</button>'; }).join('') + '</div></div>' +
        '<div class="hf-t-sec"><h3>도움이 올라오기까지 기다리는 시간 <b class="hf-hv">' + st.hintSec + '</b>초</h3><input type="range" class="hf-hr-in" min="' + L.HINT_MIN + '" max="' + L.HINT_MAX + '" step="1" value="' + st.hintSec + '" aria-label="힌트 대기 시간(초)">' +
        '<div class="hf-stat hf-lad"></div><div class="hf-stat">쉬움 ×0.6 · 보통 ×1 · 어려움 ×1.5 · 틀려도 감점·빨강·X 없음</div></div>' +
        '<div class="hf-t-sec"><h3>낱말 고르기 <span class="hf-stat">(' + esc(L.level(lid).name) + ' 수준 · 꺼도 되고 1개는 남겨요)</span></h3><div class="hf-seg hf-tlvw">' + L.LEVELS.map(function (l) { return '<button type="button" class="' + (lid === l.id ? 'hf-on' : '') + '" data-a="tlw" data-v="' + l.id + '">' + esc(l.name) + '</button>'; }).join('') + '</div><div class="hf-t-words" data-lid="' + lid + '">' + words(lid) + '</div></div>' +
        '<div class="hf-t-sec"><h3>최근 기록</h3><div class="hf-t-log">' + rows + (top ? '<span>자주 놓친 조각: ' + top + '</span>' : '') + '</div></div>' +
        '<div class="hf-t-foot"><button type="button" class="hf-btn" data-a="tclear">기록 지우기</button><button type="button" class="hf-btn hf-pri" data-a="tclose">닫기</button></div>';
      sec.addEventListener('input', function (e) {
        if (e.target.classList.contains('hf-hr-in')) { st.hintSec = L.clampHint(e.target.value); $('.hf-hv', sec).textContent = st.hintSec; var r2 = loadRec(); r2.hintSec = st.hintSec; saveJson(LSK, r2); ladder(); }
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
      var hb = e.target.closest('.hf-hold'); if (hb) { try { hb.setPointerCapture(e.pointerId); } catch (x) {} holdStart(); }
    });
    function stopGear() { if (gearT) { clearTimeout(gearT); gearT = 0; } }
    root.addEventListener('pointerup', function (e) { stopGear(); if (st.hold) holdStop(); });
    root.addEventListener('pointercancel', function () { stopGear(); if (st.hold) holdStop(); });
    root.addEventListener('keydown', function (e) { var hb = e.target.closest && e.target.closest('.hf-hold'); if (hb && (e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); holdStart(); } });
    root.addEventListener('keyup', function (e) { var hb = e.target.closest && e.target.closest('.hf-hold'); if (hb && (e.key === ' ' || e.key === 'Enter')) holdStop(); });
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b || !root.contains(b)) return; var a = b.dataset.a;
      if (a === 'close') close();
      else if (a === 'back') { if (teacherOpen()) closeTeacher(); else if (st.phase === 'pick') close(); else showPicker(); }
      else if (a === 'snd') setSnd(!st.sound);
      else if (a === 'gear') { msg('선생님 설정은 톱니를 꾹 눌러요'); }
      else if (a === 'lv') setLevel(+b.dataset.v);
      else if (a === 'pic') picTap();
      else if (a === 'go') { b.classList.remove('hf-hint'); startBuild(); }
      else if (a === 'ok') pkConfirm();
      else if (a === 'skip') { clearTimers(); nextStep(); }
      else if (a === 'split') { if (st.demo) st.demo.split(); }
      else if (a === 'join') { if (st.demo) st.demo.join(); }
      else if (a === 'nextword') { if (st.wi < st.round.length - 1) { st.wi++; renderWord(); } else showResult(); }
      else if (a === 'retry') { var rw = st.sum ? st.sum.retry : []; if (rw.length) startRound(rw); }
      else if (a === 'again') startRound();
      else if (a === 'levelup') { var nl = L.level(st.lv.no + 1); if (nl) setLevel(nl.no); }
      else if (a === 'tclose') closeTeacher();
      else if (a === 'tlv') { var r1 = loadRec(); r1.level = +b.dataset.v; saveJson(LSK, r1); st.home = +b.dataset.v; openTeacher($('.hf-t-words') && $('.hf-t-words').dataset.lid); }
      else if (a === 'tlw') openTeacher(b.dataset.v);
      else if (a === 'tw') {
        var lid2 = $('.hf-t-words').dataset.lid, cur2 = wordsFor(lid2).slice(), w = b.dataset.w, i2 = cur2.indexOf(w);
        if (i2 >= 0) { if (cur2.length > 1) cur2.splice(i2, 1); } else cur2.push(w);
        var order = Wd.list({ level: lid2 }).map(function (x) { return x.word; }); cur2.sort(function (x, y) { var p = order.indexOf(x), q = order.indexOf(y); return (p < 0 ? 999 : p) - (q < 0 ? 999 : q); });
        var r3 = loadRec(); r3.words = r3.words || {}; r3.words[lid2] = cur2; saveJson(LSK, r3);
        openTeacher(lid2);
      }
      else if (a === 'tclear') { saveJson(LOGK, []); var r4 = loadRec(); r4.days = {}; saveJson(LSK, r4); openTeacher($('.hf-t-words') && $('.hf-t-words').dataset.lid); }
    });
    root.addEventListener('click', function (e) {   // 낱말 카드 누르면 글자 소리
      var w = e.target.closest('.hf-wrow .hf-wc'); if (w && (st.phase === 'done' || st.ready || st.doneSyl[+w.dataset.i])) say(st.syls[+w.dataset.i].ch);
    });
    function onKey(e) { if (e.key === 'Escape') { if (teacherOpen()) closeTeacher(); else close(); } }
    doc.addEventListener('keydown', onKey);
    function onResize() { stripApply(true); fitHero(); relayout(); }
    global.addEventListener('resize', onResize);
    var ro = global.ResizeObserver ? new global.ResizeObserver(function () { relayout(); fitHero(); stripApply(true); }) : null; if (ro) { ro.observe(work); ro.observe(hero); }

    function close(silent) {
      if (st.closed) return; st.closed = true; clearTimers(); pkStop(); try { holdStop(true); } catch (e) {} stopGear();
      try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
      doc.removeEventListener('keydown', onKey); global.removeEventListener('resize', onResize); if (ro) ro.disconnect(); if (Strip.ro) Strip.ro.disconnect();
      if (root.parentNode) root.parentNode.removeChild(root);
      if (!silent && options.onClose) { try { options.onClose(); } catch (e) {} }
    }
    try {
      if (global.JMBack && global.JMBack.register) global.JMBack.register({ root: root, up: function () { if (teacherOpen()) return root.querySelector('[data-a="tclose"]'); return st.phase === 'pick' ? null : root.querySelector('.hf-back'); }, close: function () { close(); } });
    } catch (e) {}

    var api = { close: close, root: root, state: st, openTeacher: openTeacher, setLevel: setLevel, showPicker: showPicker };
    if (global.document.fonts && global.document.fonts.ready) global.document.fonts.ready.then(function () { relayout(); fitHero(); stripApply(true); });
    setSnd(true);
    var start = L.level(options.level);
    if (start) setLevel(start.no); else showPicker();
    return api;
  }

  global.JMHangulFlip = { open: open, sound: sound, LOGK: LOGK, LSK: LSK };
})(typeof window !== 'undefined' ? window : this);
