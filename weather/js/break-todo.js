/*
 * break-todo.js — 「쉬는 시간 할 일」 창 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 수업 사이 쉬는 시간이 시작되면 바로 「쉬는 시간에 해야 할 일」 세 가지(화장실에 가요 · 물 마셔요 · 놀아요)를 카드로 보여 줘요.
 * 카드를 누르면 그 카드의 짧은 움직임(영상이 있으면 처음부터 1번)과 함께 한국어로 말해 줘요. 누를 때마다 다시 해요. 체크 표시는 없어요(고르는 활동).
 *   · 보이는 구간 = [쉬는 시간 시작, 쉬는 시간 끝 − endLead분). 기본 2분 → 끝 2분 전에 저절로 사라지고, 그때부터 「엉덩이 쿵」 창(js/song-break.js, 2분 전)이 떠요.
 *     흐름: 시작 → 이 창 · 끝 2분 전 → 엉덩이 쿵 · 끝 1분 전 → 공부 시간 준비(js/study-ready.js) · 수업 5분 뒤 → 정리. 기본값에선 이 창과 쿵 창이 겹치는 시간이 0이에요.
 *   · 자리: 공부 시간 준비 창과 같은 왼쪽 위(x28~1000, y292~668). 두 창은 시간대가 달라 같이 뜨지 않아요(설정을 바꿔 겹치면 이 창이 양보해요).
 *     쉬는 시간 안내창(가운데 아래 x530~1390, y736~998)·「정문 소식」 띠(y680~728)와 겹치지 않아요.
 *   · 닫기(×, 84px)를 누르면 그 쉬는 시간엔 이 창이 다시 안 떠요.
 *   · 시각 계산은 쉬는 시간 안내창(js/recess.js)과 같은 시정표·쉬는 날 판단(JMRecess.breaksOf)을 그대로 써요. 수업→수업 사이만 떠요: 점심 앞뒤·등교·하교·쉬는 날에는 안 떠요.
 * 그림·영상(카드마다): 평소엔 포스터 img/break/{toilet,water,play}.jpg(영상의 한 장면)가 멈춰 보이고, 누르면 img/break/{toilet,water,play}.mp4 를 처음부터 1번 재생해요
 *   (소리 없이 — 말은 이 창이 해요. 끝나면 다시 포스터). 포스터를 못 읽으면 still_{toilet,water,play}.png(슬라이드에서 자른 그림), 영상을 못 읽으면 누를 때 그림에 짧은 움직임을 줘요.
 *   관리 화면에서 카드마다 다른 영상·그림 주소를 넣을 수 있어요.
 * 말하기(Web Speech API, ko-KR): 상황판 설정(jm-weather.soundPrefs)의 「모두 끄기(master)」나 「음성 안내(voice)」가 꺼져 있으면 말하지 않고 말풍선만 보여요.
 *   목소리·빠르기는 설정 메뉴의 목소리 고르기(JMVoice)를 따라요. 기기에 한국어 목소리가 없으면 말풍선만. 누를 때만 말하므로 첫 터치 전엔 소리가 없어요.
 * 겹칠 때: 다른 큰 창(학습·설정·관리·영상·건의함·메시지함·급식판 차리기·점심 영상)이 열려 있거나 행사 방송이 진행 중이면 잠깐 숨어요(시간은 그대로 흘러요).
 * 점검: ?btodo=demo(쉬는 시간이 아니어도·수업이 끝난 뒤에도·이 기기 설정이 꺼져 있어도 보여요, 기록 안 함 — 큰 창이 열려 있을 때만 잠깐 숨어요) · JMBreakTodo.why()(안 보이는 까닭) · ?btodo=off · ?time=09:40&date=2026-12-02(시작) · ?time=09:48&date=2026-12-02(사라짐 → 엉덩이 쿵)
 * 저장(기기별): localStorage 'jm-weather.breaktodo' { v:1, on, end, cards:[{title, say, src}×3] } — 빈 칸은 config.js breakTodo 값을 덮어쓰지 않아요.
 *   이번 쉬는 시간의 닫음·기록: sessionStorage 'jm-weather.breaktodo.state' { id: 날짜:시각, x:닫음, l:뜸 기록, a:[카드별 기록×3] }
 * 사용 기록: jm-usage { popup:'break_todo' }(뜰 때 1번) · { activity:'break_todo_<toilet|water|play>' }(쉬는 시간마다 카드별 처음 누를 때 1번) · { btn:'break_todo_close' }.
 *   점검·미리보기는 기록하지 않아요.
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.breakTodo) || {};
  var LS = 'jm-weather.breaktodo', SS = 'jm-weather.breaktodo.state';
  var Q = global.location ? new URLSearchParams(global.location.search) : new URLSearchParams('');
  var browser = typeof document !== 'undefined' && !!document.documentElement;
  var BASE = [{ id: 'toilet', title: '화장실에 가요' }, { id: 'water', title: '물 마셔요' }, { id: 'play', title: '놀아요' }];
  var HEAD = '쉬는 시간에 해야 할 일';

  // ───────── 설정(기기별) ─────────
  function clampInt(v, lo, hi, def) { v = Math.round(+v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; }
  function cleanTitle(s, def) { s = String(s == null ? '' : s).replace(/[<>]/g, '').trim().slice(0, 14); return s || def; }
  function cleanSay(s) { return String(s == null ? '' : s).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60); }
  function cfgCards() {
    return BASE.map(function (b, i) {
      var c = (C.cards && C.cards[i]) || {};
      return { id: b.id, title: cleanTitle(c.title, b.title), say: cleanSay(c.say), src: checkSrc(c.src).ok ? String(c.src || '').trim() : '' };
    });
  }
  function defaults() { return { on: C.enabled !== false, end: clampInt(C.endLeadMin, 0, 10, 2), cards: cfgCards() }; }
  function load() {
    var d = defaults();
    try {
      var j = JSON.parse(localStorage.getItem(LS) || 'null');
      if (j) {
        if (typeof j.on === 'boolean') d.on = j.on;
        if (j.end != null && j.end !== '') d.end = clampInt(j.end, 0, 10, d.end);
        if (j.cards && j.cards.length) d.cards.forEach(function (c, i) {
          var s = j.cards[i]; if (!s) return;
          if (typeof s.title === 'string' && s.title.trim()) c.title = cleanTitle(s.title, c.title); // 빈 칸은 config 값을 덮어쓰지 않아요
          if (typeof s.say === 'string' && s.say.trim()) c.say = cleanSay(s.say);
          if (typeof s.src === 'string' && s.src.trim() && checkSrc(s.src).ok) c.src = s.src.trim();
        });
      }
    } catch (e) {}
    if (Q.get('btodo') === 'off') d.on = false;
    return d;
  }
  var P = load();
  function save() {
    var cfg = cfgCards();
    try {
      localStorage.setItem(LS, JSON.stringify({ v: 1, on: P.on, end: P.end, cards: P.cards.map(function (c, i) {
        return { title: c.title === cfg[i].title ? '' : c.title, say: c.say === cfg[i].say ? '' : c.say, src: c.src === cfg[i].src ? '' : c.src }; // config 와 같으면 따로 저장하지 않아요
      }) }));
    } catch (e) {}
  }
  function sayText(c) { return c.say || c.title; } // 말할 문장: 비우면 카드 글씨 그대로

  // ───────── 그림·영상 주소(공부 시간 준비 창과 같은 규칙) ─────────
  function directOk(u) {
    u = String(u || '').trim(); if (!u) return false;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u) && !/^https:/i.test(u)) return false;
    if (/^\/\//.test(u) || /[\s"'<>]/.test(u)) return false;
    return true;
  }
  function kindOf(u) {
    if (/\.(mp4|webm|m4v|mov)(\?|#|$)/i.test(u)) return 'video';
    if (/\.(png|jpe?g|gif|webp|svg|avif)(\?|#|$)/i.test(u)) return 'image';
    return '';
  }
  function checkSrc(u) {
    u = String(u == null ? '' : u).trim();
    if (!u) return { ok: true, kind: '', msg: '' };
    if (/youtu\.?be/i.test(u)) return { ok: false, kind: '', msg: '유튜브 주소는 안 돼요. 영상 파일(.mp4 · .webm) 주소나 그림 주소를 넣어 주세요.' };
    if (!directOk(u)) return { ok: false, kind: '', msg: '주소는 https:// 로 시작하거나 이 사이트 안의 경로여야 해요.' };
    var k = kindOf(u);
    return { ok: true, kind: k || 'image', msg: k === 'video' ? '누르면 영상을 처음부터 1번 재생해요(소리 없이).' : '그림으로 보여 줘요.' };
  }
  function V(u) { return global.APP_V && !/^https?:/i.test(u) ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + global.APP_V : u; }
  function media(c) { // → { video, poster, still, custom }
    var s = String(c.src || '').trim(), still = 'img/break/still_' + c.id + '.png';
    if (s && checkSrc(s).ok) {
      if (kindOf(s) === 'video') return { video: V(s), poster: '', still: V(still), custom: true };
      return { video: '', poster: '', still: V(s), custom: true };
    }
    return { video: V('img/break/' + c.id + '.mp4'), poster: V('img/break/' + c.id + '.jpg'), still: V(still), custom: false };
  }

  // ───────── 시각 계산(화면과 무관한 순수 함수) ─────────
  function usable(list) { // 수업→수업 사이 쉬는 시간만(엉덩이 쿵·공부 시간 준비와 같은 규칙)
    return (list || []).filter(function (b) { return b.prev && b.next && b.prev.kind === 'class' && b.next.kind === 'class'; });
  }
  // 보이는 구간 = [쉬는 시간 시작, 쉬는 시간 끝 − end) → null 또는 { brk, left(초: 사라질 때까지), total(초) }
  function phaseAt(mins, list, end) {
    var hit = null;
    usable(list).forEach(function (b) {
      var z = b.to - end;
      if (z > b.from && mins >= b.from && mins < z && (!hit || b.from > hit.brk.from)) {
        hit = { brk: b, left: Math.max(0, Math.round((z - mins) * 60)), total: Math.round((z - b.from) * 60) };
      }
    });
    return hit;
  }
  function minutesOf(d) { return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // ───────── 도우미 ─────────
  function $(id) { return document.getElementById(id); }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function now() { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); }
  var DEMO = Q.get('btodo') === 'demo', previewOn = false, previewT = 0;
  function testMode() { return DEMO || previewOn; }
  function log(type, detail) { if (testMode()) return; try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function current() {
    var d = now();
    if (previewOn) return { brk: { id: 'preview', from: 0, to: 0 }, left: 300, total: 480, test: true };
    if (DEMO) return { brk: { id: 'test:' + ymd(d), from: 0, to: 0 }, left: 300, total: 480, test: true };
    if (!global.JMRecess || !JMRecess.breaksOf) return null;
    return phaseAt(minutesOf(d), JMRecess.breaksOf(d), P.end);
  }
  function shown(id) { var e = $(id); return !!(e && !e.hidden); }
  function blocker() { // 다른 큰 창이 열려 있으면 잠깐 숨어요(시간은 그대로 흘러요) → 가린 것 이름 또는 ''
    try {
      if (document.body.classList.contains('adm-open')) return 'admin';
      if (global.JMBoard && JMBoard.modalName && JMBoard.modalName()) return 'modal:' + JMBoard.modalName();
      var o = document.querySelector('.jmof, .jmwq, .evt-v, .vid-ov, .sg-ov:not([hidden]), #lunchVid:not([hidden]), #evtcast.ec-on.ec-running');
      if (o) return 'overlay:' + (o.id || o.className);
      if ($('songFs')) return 'songFs';
      if (shown('sndMenu')) return 'sndMenu';
      if (shown('readyCard')) return 'readyCard'; // 같은 자리의 공부 시간 준비 창이 떠 있으면 양보(기본 설정에선 시간대가 안 겹쳐요)
    } catch (e) {}
    return '';
  }
  function blocked() { return !!blocker(); }

  // ───────── 이번 쉬는 시간의 상태(닫음·기록) ─────────
  var ST = null;
  function stLoad(id) {
    if (ST && ST.id === id) return ST;
    var s = null;
    try { var j = JSON.parse(sessionStorage.getItem(SS) || 'null'); if (j && j.id === id && j.a && j.a.length === 3) s = j; } catch (e) {}
    ST = s || { id: id, x: 0, l: 0, a: [0, 0, 0] };
    return ST;
  }
  function stSave() { try { sessionStorage.setItem(SS, JSON.stringify(ST)); } catch (e) {} }

  // ───────── 말하기(Web Speech API) ─────────
  var synth = (typeof global.speechSynthesis !== 'undefined') ? global.speechSynthesis : null;
  var Utter = global.SpeechSynthesisUtterance || null;
  var DBG = { calls: 0, spoken: 0, bubbleOnly: 0, last: '', why: '', voice: '', err: '' }, myUtter = null;
  function prefs() { var o; try { o = JSON.parse(localStorage.getItem('jm-weather.soundPrefs') || 'null') || {}; } catch (e) { o = {}; } return global.JMCtl ? JMCtl.sound(o) : o; } // 폰 관리자 앱이 정한 소리 값을 겹쳐 써요
  function voiceAllowed() { var p = prefs(); return p.master !== false && p.voice !== false; }
  function isKo(v) { return /^ko([-_]|$)/i.test(String(v && v.lang || '')) || /korean|한국/i.test(String(v && v.name || '')); }
  function pickVoice() { // → { ok, voice, rate, pitch, why }
    if (!synth || !Utter) return { ok: false, why: 'no-speech' };
    var vs = null; try { vs = global.JMVoice && JMVoice.settings ? JMVoice.settings() : null; } catch (e) {}
    var voice = vs && vs.voice && isKo(vs.voice) ? vs.voice : null;
    if (!voice) {
      var all = []; try { all = synth.getVoices() || []; } catch (e) {}
      for (var i = 0; i < all.length && !voice; i++) if (isKo(all[i])) voice = all[i];
      if (!voice && all.length) return { ok: false, why: 'no-korean-voice' }; // 목소리 목록은 있는데 한국어가 없어요 → 말풍선만
    }
    return { ok: true, voice: voice, rate: vs ? vs.rate : 0.9, pitch: vs ? vs.pitch : 1, why: '' };
  }
  function volume() { var v = +prefs().volume; return (isNaN(v) || v <= 0) ? 0.9 : Math.min(1, v * 1.4); }
  function speak(text) { // → true(말함) | false(말풍선만)
    DBG.calls++; DBG.last = text;
    if (!voiceAllowed()) { DBG.why = 'sound-off'; DBG.bubbleOnly++; return false; }
    if ($('songFs') || document.hidden) { DBG.why = 'busy'; DBG.bubbleOnly++; return false; }
    var pv = pickVoice();
    if (!pv.ok) { DBG.why = pv.why; DBG.bubbleOnly++; return false; }
    try {
      var u = new Utter(text);
      u.lang = (pv.voice && pv.voice.lang) || 'ko-KR';
      if (pv.voice) u.voice = pv.voice;
      u.rate = pv.rate || 0.9; u.pitch = pv.pitch || 1; u.volume = volume();
      u.onend = u.onerror = function () { if (myUtter === u) myUtter = null; };
      var busy = false; try { busy = synth.speaking || synth.pending; } catch (e) {}
      myUtter = u; DBG.voice = pv.voice ? String(pv.voice.name || '') : 'ko-KR'; DBG.why = ''; DBG.spoken++;
      if (busy) { synth.cancel(); setTimeout(function () { if (myUtter === u) try { synth.speak(u); } catch (e) { DBG.err = String(e); } }, 80); } // cancel 바로 뒤 speak 가 무시되는 크롬 버그 피하기
      else { try { synth.resume(); } catch (e) {} synth.speak(u); } // 처음 누를 때는 터치 안에서 바로 말해요(iOS)
      return true;
    } catch (e) { DBG.err = String(e); DBG.bubbleOnly++; return false; }
  }
  function hush() { if (myUtter && synth) { myUtter = null; try { synth.cancel(); } catch (e) {} } }

  // ───────── 창 ─────────
  var card = null, listEl = null, tickT = 0, cur = null, vidBad = {}, actT = [0, 0, 0], talkT = [0, 0, 0], bubT = 0;
  var CLOSE = '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var SPK = '<svg class="btd-spk" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" fill="currentColor"/><path class="btd-w1" d="M15.2 9.2a4 4 0 0 1 0 5.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path class="btd-w2" d="M17.8 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  function mascot() { return global.JMBoard && JMBoard.bubbleImg ? JMBoard.bubbleImg() : V('img/mascot/mascot_idle.png'); }

  function ensureCard() {
    if (card) return card;
    var host = $('ui') || document.body;
    card = document.createElement('div'); card.id = 'breakTodo'; card.className = 'btd-card'; card.hidden = true;
    card.setAttribute('role', 'group'); card.setAttribute('aria-label', HEAD);
    card.innerHTML =
      '<div class="btd-head"><img class="btd-mas" alt=""><h2 class="btd-h"></h2><p class="btd-bub" aria-live="polite"><span></span></p>' +
      '<button type="button" class="btd-x" aria-label="쉬는 시간 할 일 창 닫기">' + CLOSE + '</button></div>' +
      '<div class="btd-list"></div>';
    card.querySelector('.btd-h').textContent = HEAD;
    card.querySelector('.btd-x').addEventListener('click', function (e) { e.stopPropagation(); dismiss(); });
    listEl = card.querySelector('.btd-list');
    listEl.addEventListener('click', function (e) { var b = e.target.closest('.btd-item'); if (b) play(+b.dataset.i, b); });
    host.appendChild(card);
    return card;
  }

  function killVideos() {
    if (!listEl) return;
    listEl.querySelectorAll('video').forEach(function (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} });
  }
  function setupVideo(v, pic, m) { // 영상이 있으면 평소엔 멈춘 첫 화면, 누르면 처음부터 1번(소리 없이)
    if (!m.video || vidBad[m.video]) return;
    v.muted = true; v.defaultMuted = true; v.loop = false; v.autoplay = false; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
    v.addEventListener('loadeddata', function () { pic.classList.add('hasvid'); }); // 영상은 재생하는 동안만 보이고, 평소엔 아래 포스터 그림이 보여요
    v.addEventListener('ended', function () { pic.classList.remove('playing'); try { v.pause(); v.currentTime = 0; } catch (e) {} });
    v.addEventListener('error', function () { vidBad[m.video] = 1; pic.classList.remove('hasvid', 'playing'); try { v.remove(); } catch (e) {} });
    pic.appendChild(v);
    v.src = m.video;
  }
  function renderItems() {
    killVideos();
    listEl.innerHTML = '';
    P.cards.forEach(function (c, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btd-item btd-m-' + c.id; b.dataset.i = i;
      b.innerHTML = '<span class="btd-pic"><img class="btd-still" alt=""></span><span class="btd-lab">' + SPK + '<b></b></span>';
      b.querySelector('b').textContent = c.title;
      b.setAttribute('aria-label', c.title + ' (누르면 말해 줘요)');
      var m = media(c), pic = b.querySelector('.btd-pic'), im = b.querySelector('.btd-still');
      // 평소 보이는 그림: 포스터 JPG(영상의 한 장면 — 영상과 같은 그림체) → 못 읽으면 정지 그림 → 그것도 못 읽으면 기본 정지 그림
      var seq = [m.poster, m.still, media({ id: c.id, src: '' }).still].filter(function (u, k, a) { return u && a.indexOf(u) === k; }), at = 0;
      im.addEventListener('error', function () { if (at < seq.length - 1) im.src = seq[++at]; });
      im.src = seq[0];
      listEl.appendChild(b);
      setupVideo(document.createElement('video'), pic, m);
    });
  }

  function play(i, btn) {
    var c = P.cards[i]; if (!c || !btn) return;
    var pic = btn.querySelector('.btd-pic'), v = pic.querySelector('video'), text = sayText(c);
    // 다른 카드의 영상은 멈추고 처음으로
    listEl.querySelectorAll('.btd-pic.playing').forEach(function (p) {
      if (p === pic) return; p.classList.remove('playing'); var o = p.querySelector('video'); if (o) try { o.pause(); o.currentTime = 0; } catch (e) {}
    });
    listEl.querySelectorAll('.btd-item.talk').forEach(function (o) { if (o !== btn) o.classList.remove('talk'); });
    // (1) 움직임: 영상이 읽혔으면 처음부터 1번, 아니면 정지 그림에 짧은 움직임
    var usedVideo = false;
    if (v && pic.classList.contains('hasvid')) {
      try {
        v.currentTime = 0; pic.classList.add('playing'); usedVideo = true;
        var pr = v.play(); if (pr && pr.catch) pr.catch(function () { pic.classList.remove('playing'); still(btn, i); });
      } catch (e) { usedVideo = false; pic.classList.remove('playing'); }
    }
    if (!usedVideo) still(btn, i);
    btn.classList.remove('tap'); void btn.offsetWidth; btn.classList.add('tap');
    // (2) 말하기 + 말풍선(정이·무니가 제목 자리에서 말해요 — 그림을 가리지 않아요. 말하지 못해도 말풍선은 늘 보여요)
    var bub = card.querySelector('.btd-bub');
    bub.firstChild.textContent = text;
    bub.classList.toggle('long', text.length > 13);
    bub.classList.remove('show'); void bub.offsetWidth; bub.classList.add('show'); card.classList.add('saying');
    btn.classList.add('talk');
    clearTimeout(bubT); clearTimeout(talkT[i]);
    bubT = setTimeout(function () { bub.classList.remove('show'); card.classList.remove('saying'); }, Math.max(2600, text.length * 260 + 1400));
    talkT[i] = setTimeout(function () { btn.classList.remove('talk'); }, Math.max(2600, text.length * 260 + 1400));
    btn.dataset.spoke = speak(text) ? '1' : '0';
    // (3) 기록: 쉬는 시간마다 카드별 처음 누를 때 1번
    if (ST && !ST.a[i] && !(cur && cur.test)) { ST.a[i] = 1; stSave(); log('activity', 'break_todo_' + c.id); }
  }
  function still(btn, i) {
    btn.classList.remove('act'); void btn.offsetWidth; btn.classList.add('act');
    clearTimeout(actT[i]); actT[i] = setTimeout(function () { btn.classList.remove('act'); }, 1900);
  }

  function show(info) {
    ensureCard(); cur = info; stLoad(info.brk.id);
    if (card.hidden) {
      P = load(); // 관리 화면에서 바꾼 값을 뜰 때마다 다시 읽어요
      renderItems();
      card.querySelector('.btd-mas').src = mascot();
      card.hidden = false; void card.offsetWidth; card.classList.remove('out'); card.classList.add('in');
      if (!ST.l && !info.test) { ST.l = 1; stSave(); log('popup', 'break_todo'); }
    }
    if (!tickT) tickT = setInterval(update, 1000);
  }
  function hide() {
    if (tickT) { clearInterval(tickT); tickT = 0; }
    if (!card || card.hidden) return;
    var e = card; e.classList.remove('in'); e.classList.add('out');
    killVideos(); hush(); clearTimeout(bubT); e.classList.remove('saying'); var bb = e.querySelector('.btd-bub'); if (bb) bb.classList.remove('show');
    setTimeout(function () { if (e.classList.contains('out')) { e.hidden = true; e.classList.remove('out'); } }, 320);
  }
  function dismiss() { // 큰 닫기(×): 이 쉬는 시간엔 이 창이 다시 안 떠요
    if (ST) { ST.x = 1; stSave(); }
    if (!(cur && cur.test)) log('btn', 'break_todo_close');
    if (previewOn) { previewOn = false; clearTimeout(previewT); }
    hide();
  }
  function update() {
    if (!browser || document.hidden) return;
    var info = (global.JMCtl ? JMCtl.on('breaktodo', P.on) : P.on) || previewOn || DEMO ? current() : null; // 점검(?btodo=demo)은 이 기기 설정이 꺼져 있어도·시각과 관계없이 떠요
    if (!info) { cur = null; hide(); return; }
    stLoad(info.brk.id);
    if (ST.x) { cur = info; hide(); return; }
    if (blocked()) { cur = info; hide(); if (!tickT) tickT = setInterval(update, 1000); return; } // 큰 창이 닫히면 1초 안에 다시 떠요
    show(info);
  }

  // 관리 화면의 「지금 미리보기」: 쉬는 시간이 아니어도 보여 줘요(기록 없음, 닫기나 5분 뒤 끝나요)
  function preview() {
    previewOn = true; ST = { id: 'preview', x: 0, l: 1, a: [1, 1, 1] };
    if (card && !card.hidden) card.hidden = true;
    clearTimeout(previewT); previewT = setTimeout(function () { previewOn = false; update(); }, 5 * 60000);
    update();
  }

  function init() {
    global.addEventListener('jm-ctl-change', function () { try { update(); } catch (e) {} }); // 폰 관리자 앱이 켜기/끄기를 바꾸면 바로(js/remote-ctl.js)
    if (!browser) return;
    if (DEMO) { try { sessionStorage.removeItem(SS); } catch (e) {} }
    document.addEventListener('jm-bell', update); // 쉬는 시간 시작 정각에 바로
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
    global.addEventListener('focus', update);
    setInterval(function () { if (!tickT) update(); }, 5000);
    setTimeout(update, 1400);
  }
  if (browser) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }

  global.JMBreakTodo = {
    phaseAt: phaseAt, usable: usable, checkSrc: checkSrc, media: media, update: update, preview: preview, sayText: sayText,
    prefs: function () { return { on: P.on, end: P.end, cards: P.cards.map(function (c) { return { id: c.id, title: c.title, say: c.say, src: c.src }; }) }; },
    setPrefs: function (o) {
      o = o || {};
      if (typeof o.on === 'boolean') P.on = o.on;
      if (o.end != null && o.end !== '') P.end = clampInt(o.end, 0, 10, P.end);
      if (o.cards) o.cards.forEach(function (c, i) {
        if (!P.cards[i] || !c) return;
        var cfg = cfgCards()[i];
        if (typeof c.title === 'string') P.cards[i].title = cleanTitle(c.title, cfg.title);
        if (typeof c.say === 'string') P.cards[i].say = cleanSay(c.say) || cfg.say;
        if (typeof c.src === 'string') P.cards[i].src = checkSrc(c.src).ok ? (c.src.trim() || cfg.src) : P.cards[i].src;
      });
      save();
      if (card && !card.hidden) { card.hidden = true; } // 바뀐 글씨·그림으로 다시 그려요
      update();
    },
    // 왜 안 보이는지(점검용): JMBreakTodo.why() → 'shown' | 'off'(이 기기 설정 꺼짐) | 'not-break'(쉬는 시간 아님) | 'closed'(× 누름) | 'blocked:<가린 것>' | 'hidden-tab'
    why: function () {
      if (document.hidden) return 'hidden-tab';
      if (card && !card.hidden) return 'shown';
      if (!((global.JMCtl ? JMCtl.on('breaktodo', P.on) : P.on) || previewOn || DEMO)) return 'off';
      var info = current(); if (!info) return 'not-break';
      if (stLoad(info.brk.id).x) return 'closed';
      var b = blocker(); return b ? 'blocked:' + b : 'waiting';
    },
    defaults: defaults, state: function () { return ST ? JSON.parse(JSON.stringify(ST)) : null; }, speech: DBG,
    say: function (t) { t = cleanSay(t); return t ? speak(t) : false; }, // 관리 화면 「들어 보기」
    reset: function () { ST = null; try { sessionStorage.removeItem(SS); } catch (e) {} update(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
