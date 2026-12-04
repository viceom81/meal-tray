/*
 * study-ready.js — 「공부 시간 준비」 창 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 쉬는 시간이 끝나고 수업이 시작되기 전에 「공부 시간에 해야 할 일」 세 가지(자리에 앉아요 · 선생님을 보세요 · 책을 펴요)를 카드로 보여 주고,
 * 학생이 카드를 눌러 파란 O 를 찍으며 준비 자세를 갖추게 해요. 「엉덩이 쿵」 동요 창(js/song-break.js)과 함께 써요.
 *   · 엉덩이 쿵 창: 쉬는 시간 끝나기 2분 전부터(왼쪽 아래 x28~514, y776~926).  이 창: 끝나기 1분 전부터(기본) — 그래서 1분 전부터는 두 창이 함께 보여요.
 *   · 이 창은 쿵 창 바로 위, 같은 왼쪽 가장자리에 떠요(x28~1000, y292~668). 쉬는 시간 안내창(가운데 아래 x530~1390, y736~998)·「정문 소식」 띠(y680~728)와 겹치지 않아요.
 *     두 창은 서로 따로예요: 한쪽을 닫아도 다른 쪽은 그대로예요(이 창의 닫기·완료는 이 쉬는 시간 이 창만, 쿵 창의 닫기·재생은 쿵 창만).
 *   · 카드를 누르면 파란 O 가 스탬프처럼 찍혀요(다시 누르면 지워져요). O 자리는 카드 아래 글씨 줄 왼쪽의 번호 동그라미(점선)예요 — 영상·그림 위를 덮지 않아요(카드 어디를 눌러도 체크돼요). 셋 다 찍으면 정이·무니가 「준비 완료!」 하고 칭찬한 뒤 창이 부드럽게 접혀요. 다음 쉬는 시간에 다시 떠요.
 *   · 닫기(×, 큼직하게 84px)를 누르면 그 쉬는 시간엔 이 창이 다시 안 떠요.
 *   · 보이는 구간 = [쉬는 시간 끝 − lead분, 쉬는 시간 끝 + after분). 기본 lead 1분 · after 5분. 아무도 안 눌러도 수업 시작 after 분 뒤엔 저절로 사라져요(학생 화면엔 이 안내를 쓰지 않아요 — 교사용 관리 화면에만).
 *   · 시각 계산은 쉬는 시간 안내창(js/recess.js)과 같은 시정표·쉬는 날 판단(JMRecess.breaksOf)을 그대로 써요. 수업→수업 사이만 떠요: 점심 앞뒤·등교·하교·쉬는 날(주말·휴업일)에는 안 떠요(엉덩이 쿵과 같은 규칙).
 * 그림·영상(카드마다): img/ready/{seat,look,book}.mp4 를 소리 없이 반복 재생해요(muted loop playsinline). 재생 전에는 같은 그림체의 포스터 img/ready/{seat,look,book}.jpg 를
 *   바로 보여 주고(영상이 읽히면 그 위로 부드럽게 겹쳐져요 — 그림체가 바뀌는 깜빡임 없음), 포스터를 못 읽을 때만 img/ready/still_{seat,look,book}.png 정지 그림에
 *   가벼운 움직임(들썩·끄덕·책 들기, 「움직임 줄이기」 설정이면 정지)을 줘요. 「움직임 줄이기」면 영상 없이 포스터만 보여요.
 *   관리 화면에서 카드마다 다른 영상(.mp4 · .webm) 주소나 그림 주소를 넣을 수 있어요(https 또는 이 사이트 안 경로).
 * 소리(Web Audio, 이 창이 직접 짧은 음을 만들어요): 첫 터치 전엔 소리가 없어요. 상황판 설정의 「모두 끄기(master)」가 꺼짐이면 소리도 없어요. 상황판 음량은 따르되 0 이면 기본 크기(0.8)로 들려요
 *   (소리를 끄는 길은 「모두 끄기」 하나예요 — 학생이 직접 하는 창이라 효과음이 안 나는 일이 없게). 동요 전체 화면(#songFs)이 열려 있는 동안엔 안 내요.
 * 겹칠 때 우선순위: 다른 창(학습·설정·관리·영상·건의함·점심 영상)이 열려 있거나 행사 방송이 진행 중이면 잠깐 숨어요(시간은 그대로 흘러요). 닫히면 남은 시간 안에서 다시 떠요.
 * 점검: ?ready=demo&readyphase=ready|late|expired(쉬는 시간이 아니어도 그 단계 모습: 준비 · 수업 시작 뒤 · 사라짐) · ?ready=off(끄기)
 *       · ?time=09:49&date=2026-12-02(시각 흉내: 09:48 엉덩이 쿵만 · 09:49 둘 다 · 09:54 수업 시작 4분 뒤 둘 다 · 09:55 사라짐)
 * 저장(기기별): localStorage 'jm-weather.studyready' { v:1, on, lead, after, cards:[{title, src}×3] } — 빈 칸은 config.js studyReady 값을 덮어쓰지 않아요.
 *   이번 쉬는 시간의 체크·닫음·완료: sessionStorage 'jm-weather.studyready.state' { id: 날짜:교시, c:[0|1×3], x:닫음, d:완료 } — 쉬는 시간이 바뀌면 새로 시작해요.
 * 사용 기록: jm-usage { popup:'study_ready' }(뜰 때 1번) · { btn:'study_ready_close' } · { activity:'study_ready_done' }(「준비 완료」 횟수 — 반별 통계에서는 「활동 완료」에 합쳐 세요).
 *   점검·미리보기(?ready=demo, 관리 화면 「지금 미리보기」)는 기록하지 않아요.
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.studyReady) || {};
  var LS = 'jm-weather.studyready', SS = 'jm-weather.studyready.state';
  var Q = global.location ? new URLSearchParams(global.location.search) : new URLSearchParams('');
  var browser = typeof document !== 'undefined' && !!document.documentElement;
  var BASE = [{ id: 'seat', title: '자리에 앉아요', src: '' }, { id: 'look', title: '선생님을 보세요', src: '' }, { id: 'book', title: '책을 펴요', src: '' }];
  var HEAD = '공부 시간에 해야 할 일';

  // ───────── 설정(기기별) ─────────
  function clampInt(v, lo, hi, def) { v = Math.round(+v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; }
  function cleanTitle(s, def) { s = String(s == null ? '' : s).replace(/[<>]/g, '').trim().slice(0, 14); return s || def; }
  function cfgCards() {
    return BASE.map(function (b, i) {
      var c = (C.cards && C.cards[i]) || {};
      return { id: b.id, title: cleanTitle(c.title, b.title), src: checkSrc(c.src).ok ? String(c.src || '').trim() : '' };
    });
  }
  function defaults() {
    return { on: C.enabled !== false, lead: clampInt(C.leadMin, 0, 10, 1), after: clampInt(C.afterMin, 0, 30, 5), cards: cfgCards() };
  }
  function load() {
    var d = defaults();
    try {
      var j = JSON.parse(localStorage.getItem(LS) || 'null');
      if (j) {
        if (typeof j.on === 'boolean') d.on = j.on;
        if (j.lead != null) d.lead = clampInt(j.lead, 0, 10, d.lead);
        if (j.after != null) d.after = clampInt(j.after, 0, 30, d.after);
        if (j.cards && j.cards.length) d.cards.forEach(function (c, i) {
          var s = j.cards[i]; if (!s) return;
          if (typeof s.title === 'string' && s.title.trim()) c.title = cleanTitle(s.title, c.title); // 빈 칸은 config 값을 덮어쓰지 않아요
          if (typeof s.src === 'string' && s.src.trim() && checkSrc(s.src).ok) c.src = s.src.trim();
        });
      }
    } catch (e) {}
    if (Q.get('ready') === 'off') d.on = false;
    return d;
  }
  var P = load();
  function save() {
    var cfg = cfgCards();
    try {
      localStorage.setItem(LS, JSON.stringify({ v: 1, on: P.on, lead: P.lead, after: P.after, cards: P.cards.map(function (c, i) {
        return { title: c.title === cfg[i].title ? '' : c.title, src: c.src === cfg[i].src ? '' : c.src }; // config 와 같으면 따로 저장하지 않아 config 를 바꾸면 따라가요
      }) }));
    } catch (e) {}
  }

  // ───────── 그림·영상 주소 ─────────
  function directOk(u) { // https 또는 이 사이트 안의 상대 경로만(javascript:·data: 등은 받지 않아요)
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
  function checkSrc(u) { // 관리 화면 입력 점검 → { ok, kind:'video'|'image'|'', msg }
    u = String(u == null ? '' : u).trim();
    if (!u) return { ok: true, kind: '', msg: '' };
    if (/youtu\.?be/i.test(u)) return { ok: false, kind: '', msg: '유튜브 주소는 안 돼요. 영상 파일(.mp4 · .webm) 주소나 그림 주소를 넣어 주세요.' };
    if (!directOk(u)) return { ok: false, kind: '', msg: '주소는 https:// 로 시작하거나 이 사이트 안의 경로여야 해요.' };
    var k = kindOf(u);
    return { ok: true, kind: k || 'image', msg: k === 'video' ? '영상 파일로 반복 재생해요(소리 없이).' : '그림으로 보여 줘요.' };
  }
  function V(u) { return global.APP_V && !/^https?:/i.test(u) ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + global.APP_V : u; }
  function media(c) { // 카드 하나의 그림·영상 → { video, poster, still, custom }
    var s = String(c.src || '').trim(), still = 'img/ready/still_' + c.id + '.png';
    if (s && checkSrc(s).ok) {
      if (kindOf(s) === 'video') return { video: V(s), poster: '', still: V(still), custom: true };
      return { video: '', poster: '', still: V(s), custom: true };
    }
    return { video: V('img/ready/' + c.id + '.mp4'), poster: V('img/ready/' + c.id + '.jpg'), still: V(still), custom: false };
  }

  // ───────── 시각 계산(화면과 무관한 순수 함수) ─────────
  function usable(list) { // 수업→수업 사이 쉬는 시간만(점심·등교·하교 앞뒤는 제외) — 엉덩이 쿵과 같은 규칙
    return (list || []).filter(function (b) { return b.prev && b.next && b.prev.kind === 'class' && b.next.kind === 'class'; });
  }
  // mins: 하루 중 분(소수 가능). 보이는 구간 = [쉬는 시간 끝 − lead, 쉬는 시간 끝 + after) (쉬는 시간 시작보다 앞서진 않아요)
  // → null(안 뜸) 또는 { brk, phase:'ready'(수업 시작 전)|'late'(수업 시작 뒤), toStart(초), left(초: 사라질 때까지), total(초) }
  function phaseAt(mins, list, lead, after) {
    var hit = null;
    usable(list).forEach(function (b) {
      var a = Math.max(b.from, b.to - lead), z = b.to + after;
      if (mins >= a && mins < z && (!hit || b.from > hit.brk.from)) {
        hit = { brk: b, phase: mins < b.to ? 'ready' : 'late', toStart: Math.max(0, Math.round((b.to - mins) * 60)), left: Math.max(0, Math.round((z - mins) * 60)), total: Math.round((z - a) * 60) };
      }
    });
    return hit;
  }
  function minutesOf(d) { return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // ───────── 도우미 ─────────
  function $(id) { return document.getElementById(id); }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function log(type, detail) { if (testMode()) return; try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function now() { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); }
  function reduced() { try { return !!(global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }

  // ───────── 지금 보여 줄 단계 ─────────
  var FORCE = (function () {
    var f = Q.get('readyphase');
    if (f === 'ready' || f === 'late' || f === 'expired') return f;
    return Q.get('ready') === 'demo' ? 'ready' : '';
  })();
  var previewOn = false;
  function testMode() { return !!FORCE || previewOn; }
  function current() {
    var d = now();
    if (previewOn) return { brk: { id: 'preview', from: 0, to: 0 }, phase: 'ready', toStart: 45, left: 300, total: 360, test: true };
    if (FORCE === 'expired') return null;
    if (FORCE) return { brk: { id: 'test:' + ymd(d), from: 0, to: 0 }, phase: FORCE, toStart: FORCE === 'ready' ? 45 : 0, left: 300, total: 360, test: true };
    if (!global.JMRecess || !JMRecess.breaksOf) return null;
    return phaseAt(minutesOf(d), JMRecess.breaksOf(d), P.lead, P.after);
  }
  function blocked() { // 다른 큰 창이 열려 있으면 잠깐 숨어요(시간은 그대로 흘러요)
    try {
      if (document.body.classList.contains('adm-open')) return true;
      if (global.JMBoard && JMBoard.modalName && JMBoard.modalName()) return true;
      if (document.querySelector('.jmof, .jmwq, .evt-v, .vid-ov, .sg-ov:not([hidden]), #lunchVid:not([hidden]), #evtcast.ec-on.ec-running')) return true;
      var s = $('sndMenu'); if (s && !s.hidden) return true;
    } catch (e) {}
    return false;
  }

  // ───────── 이번 쉬는 시간의 상태(체크·닫음·완료) ─────────
  var ST = null;
  function stLoad(id) {
    if (ST && ST.id === id) return ST;
    var s = null;
    try { var j = JSON.parse(sessionStorage.getItem(SS) || 'null'); if (j && j.id === id && j.c && j.c.length === 3) s = j; } catch (e) {}
    ST = s || { id: id, c: [0, 0, 0], x: 0, d: 0, l: 0 };
    return ST;
  }
  function stSave() { try { sessionStorage.setItem(SS, JSON.stringify(ST)); } catch (e) {} }

  // ───────── 소리(Web Audio, 첫 터치 전에는 소리 없음) ─────────
  function prefs() { var o; try { o = JSON.parse(localStorage.getItem('jm-weather.soundPrefs') || 'null') || {}; } catch (e) { o = {}; } return global.JMCtl ? JMCtl.sound(o) : o; } // 폰 관리자 앱이 정한 소리 값을 겹쳐 써요
  function soundOk() { return prefs().master !== false && !$('songFs') && !document.hidden; }
  function volume() { var v = +prefs().volume; return (isNaN(v) || v <= 0) ? 0.8 : Math.min(1, v); }
  var actx = null, gestured = false, DBG = { count: 0, last: '', peak: 0, err: '' };
  function unlock() {
    gestured = true;
    if (!actx) {
      try { actx = new (global.AudioContext || global.webkitAudioContext)(); } catch (e) { DBG.err = String(e); }
      if (actx) try { var b = actx.createBuffer(1, 1, 22050), src = actx.createBufferSource(); src.buffer = b; src.connect(actx.destination); src.start(0); } catch (e) {} // iOS 깨우기용 무음
    }
    if (actx && actx.state !== 'running') try { actx.resume(); } catch (e) {}
  }
  if (browser) ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function (n) { document.addEventListener(n, unlock, { passive: true, capture: true }); });
  function tone(freq, t0, dur, vol, type) {
    var o = actx.createOscillator(), g = actx.createGain(), lp = actx.createBiquadFilter();
    o.type = type || 'sine'; o.frequency.value = freq; lp.type = 'lowpass'; lp.frequency.value = 3400;
    var peak = Math.min(0.9, vol * volume()), t = actx.currentTime + t0;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.05);
    DBG.peak = Math.max(DBG.peak, peak);
  }
  function thump(t0, vol) { // 「쿵」: 낮은 음이 뚝 떨어져요
    var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + t0, peak = Math.min(0.95, vol * volume());
    o.type = 'sine'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.16);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.3);
    DBG.peak = Math.max(DBG.peak, peak);
  }
  function playKind(kind) {
    if (kind === 'stamp') { thump(0, 0.6); tone(784, 0.07, 0.34, 0.34); tone(1175, 0.13, 0.4, 0.3); }
    else if (kind === 'undo') { tone(520, 0, 0.16, 0.2, 'triangle'); tone(392, 0.08, 0.22, 0.18, 'triangle'); }
    else if (kind === 'done') { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.12, 0.6, 0.3); }); tone(1568, 0.62, 0.7, 0.18, 'triangle'); }
    DBG.count++; DBG.last = kind;
  }
  function sfx(kind) {
    if (!gestured || !actx || !soundOk()) return;
    try {
      if (actx.state === 'running') playKind(kind);
      else actx.resume().then(function () { if (actx.state === 'running') playKind(kind); }, function (e) { DBG.err = String(e); });
    } catch (e) { DBG.err = String(e); }
  }

  // ───────── 창 ─────────
  var card = null, listEl = null, tickT = 0, slowT = 0, cur = null, praising = false, praiseT = [], vidBad = {};
  var CLOSE = '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  // 파란 O(글씨 줄 왼쪽 번호 동그라미 위): 점선 자리 → 누르면 흰 동그라미 배지 + 굵은 파란 O 가 쿵 찍혀요(번호는 O 안에 비쳐 보여요)
  var O_SVG = '<svg class="rdy-o" viewBox="0 0 100 100" aria-hidden="true"><circle class="rdy-slot" cx="50" cy="50" r="44"/>' +
    '<g class="rdy-stamp"><circle class="rdy-o-halo" cx="50" cy="50" r="49"/><ellipse class="rdy-o-ring" cx="50" cy="50" rx="39" ry="36" transform="rotate(-14 50 50)"/><ellipse class="rdy-o-hi" cx="50" cy="50" rx="29" ry="26" transform="rotate(-14 50 50)"/></g>' +
    '<circle class="rdy-ripple" cx="50" cy="50" r="44"/></svg>';
  function mascot() { return global.JMBoard && JMBoard.bubbleImg ? JMBoard.bubbleImg() : V('img/mascot/mascot_idle.png'); }
  function cheer() { return V('img/mascot/mascot_hover.png'); }

  function ensureCard() {
    if (card) return card;
    var host = $('ui') || document.body;
    card = document.createElement('div'); card.id = 'readyCard'; card.className = 'rdy-card'; card.hidden = true;
    card.setAttribute('role', 'group'); card.setAttribute('aria-label', HEAD);
    card.innerHTML =
      '<div class="rdy-head"><img class="rdy-mas" alt=""><h2 class="rdy-h"></h2><span class="rdy-dots" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '<button type="button" class="rdy-x" aria-label="공부 시간 준비 창 닫기">' + CLOSE + '</button></div>' +
      '<div class="rdy-list"></div>' +
      '<div class="rdy-praise" hidden aria-live="polite"><span class="rdy-conf" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
      '<img class="rdy-pmas" alt=""><div class="rdy-pt"><b>준비 완료!</b><span>잘했어요</span></div></div>';
    card.querySelector('.rdy-h').textContent = HEAD;
    card.querySelector('.rdy-x').addEventListener('click', function (e) { e.stopPropagation(); dismiss(); });
    listEl = card.querySelector('.rdy-list');
    listEl.addEventListener('click', function (e) { var b = e.target.closest('.rdy-item'); if (b) toggle(+b.dataset.i, b); });
    host.appendChild(card);
    return card;
  }

  function killVideos() {
    if (!listEl) return;
    listEl.querySelectorAll('video').forEach(function (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} });
  }
  function setupVideo(v, pic, m) {
    if (!m.video || vidBad[m.video] || reduced()) return;
    v.muted = true; v.defaultMuted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
    if (m.poster && pic.classList.contains('pst')) v.poster = m.poster; // 아래 <img> 와 같은 포스터(이미 읽혀 있어 바로 보여요)
    v.addEventListener('playing', function () { pic.classList.add('vid'); });
    v.addEventListener('error', function () { vidBad[m.video] = 1; pic.classList.remove('vid'); try { v.remove(); } catch (e) {} });
    pic.appendChild(v);
    v.src = m.video;
    var p = v.play(); if (p && p.catch) p.catch(function () { /* 자동 재생이 막히면 정지 그림 그대로 둬요 */ });
  }
  function renderItems() {
    killVideos();
    listEl.innerHTML = '';
    P.cards.forEach(function (c, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'rdy-item rdy-m-' + c.id; b.dataset.i = i;
      b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', 'false');
      b.innerHTML = '<span class="rdy-pic"><img class="rdy-still" alt=""></span><span class="rdy-lab"><span class="rdy-ck"><i class="rdy-n"></i>' + O_SVG + '</span><b></b></span>';
      b.querySelector('.rdy-n').textContent = String(i + 1);
      b.querySelector('b').textContent = c.title;
      b.setAttribute('aria-label', c.title);
      var m = media(c), pic = b.querySelector('.rdy-pic'), im = b.querySelector('.rdy-still');
      // 먼저 보일 그림: 포스터 JPG(영상과 같은 그림체) → 못 읽으면 정지 그림(움직임) → 그것도 못 읽으면 기본 정지 그림
      var seq = [m.poster, m.still, media({ id: c.id, src: '' }).still].filter(function (u, k, a) { return u && a.indexOf(u) === k; }), at = 0;
      var setPic = function () { im.src = seq[at]; pic.classList.toggle('pst', !!m.poster && seq[at] === m.poster); };
      im.addEventListener('error', function () { if (at < seq.length - 1) { at++; setPic(); } });
      setPic();
      if (ST.c[i]) { b.classList.add('on'); b.setAttribute('aria-checked', 'true'); }
      listEl.appendChild(b);
      setupVideo(document.createElement('video'), pic, m); // 영상이 있으면 정지 그림 위에 겹쳐 재생(없으면 정지 그림)
    });
    paintDots();
  }
  function paintDots() {
    var n = 0; ST.c.forEach(function (x) { n += x ? 1 : 0; });
    card.querySelectorAll('.rdy-dots i').forEach(function (d, i) { d.classList.toggle('on', i < n); });
    card.dataset.n = String(n);
  }

  function toggle(i, btn) {
    if (!ST || praising || !btn) return;
    if (ST.c[i]) { // 한 번 더 누르면 지워져요(잘못 눌렀을 때)
      ST.c[i] = 0; btn.classList.remove('on', 'pop'); btn.setAttribute('aria-checked', 'false'); sfx('undo');
    } else {
      ST.c[i] = 1; btn.setAttribute('aria-checked', 'true'); btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('on', 'pop'); sfx('stamp');
    }
    stSave(); paintDots();
    if (ST.c[0] && ST.c[1] && ST.c[2]) complete();
  }

  function later(fn, ms) { var t = setTimeout(fn, ms); praiseT.push(t); return t; }
  function complete() {
    praising = true; ST.d = 1; stSave();
    var testing = cur && cur.test;
    if (!testing) log('activity', 'study_ready_done');
    var pr = card.querySelector('.rdy-praise');
    later(function () {
      pr.querySelector('.rdy-pmas').src = cheer();
      pr.hidden = false; void pr.offsetWidth; pr.classList.add('in'); card.classList.add('praise');
      sfx('done');
    }, 650);
    later(function () { card.classList.add('fold'); }, 650 + 2900);
    later(function () { endPraise(); }, 650 + 2900 + 560);
  }
  function endPraise() {
    praiseT.forEach(clearTimeout); praiseT = []; praising = false;
    if (previewOn) previewOn = false;
    if (card) { card.classList.remove('fold', 'praise', 'in', 'out'); var pr = card.querySelector('.rdy-praise'); pr.hidden = true; pr.classList.remove('in'); card.hidden = true; }
    killVideos();
    if (tickT) { clearInterval(tickT); tickT = 0; }
  }

  function show(info) {
    ensureCard(); cur = info; stLoad(info.brk.id);
    if (card.hidden) {
      P = loadKeep();
      renderItems();
      card.querySelector('.rdy-mas').src = mascot();
      card.hidden = false; void card.offsetWidth; card.classList.remove('out', 'fold', 'praise'); card.classList.add('in');
      if (!ST.l && !info.test) { ST.l = 1; stSave(); log('popup', 'study_ready'); }
    }
    if (!tickT) tickT = setInterval(update, 1000);
  }
  function loadKeep() { return load(); } // 관리 화면에서 바꾼 값을 뜰 때마다 다시 읽어요(다른 탭에서 저장해도 따라가요)
  function hide() {
    if (tickT) { clearInterval(tickT); tickT = 0; }
    if (!card || card.hidden || praising) return;
    var e = card; e.classList.remove('in'); e.classList.add('out');
    killVideos();
    setTimeout(function () { if (e.classList.contains('out')) { e.hidden = true; e.classList.remove('out'); } }, 320);
  }
  function dismiss() { // 큰 닫기(×): 이 쉬는 시간엔 이 창이 다시 안 떠요
    if (ST) { ST.x = 1; stSave(); }
    log('btn', 'study_ready_close');
    previewOn = false;
    hide();
  }
  function update() {
    if (!browser || document.hidden || praising) return;
    var info = (global.JMCtl ? JMCtl.on('studyready', P.on) : P.on) || previewOn || FORCE ? current() : null; // 점검(?ready=demo · ?readyphase=)은 이 기기 설정이 꺼져 있어도 떠요
    if (!info) { cur = null; hide(); return; }
    stLoad(info.brk.id);
    if (ST.x || ST.d) { cur = info; hide(); return; }
    if (blocked()) { cur = info; hide(); return; }
    show(info);
  }

  // 관리 화면의 「지금 미리보기」: 쉬는 시간이 아니어도 한 번 보여 줘요(기록·통계 없음, 완료/닫기로 끝나요)
  function preview() {
    previewOn = true; ST = { id: 'preview', c: [0, 0, 0], x: 0, d: 0, l: 1 };
    if (card && !card.hidden) { card.hidden = true; }
    update();
  }

  function init() {
    global.addEventListener('jm-ctl-change', function () { try { update(); } catch (e) {} }); // 폰 관리자 앱이 켜기/끄기를 바꾸면 바로(js/remote-ctl.js)
    if (!browser) return;
    if (FORCE) { try { sessionStorage.removeItem(SS); } catch (e) {} } // 점검 모드는 늘 처음 모습부터
    document.addEventListener('jm-bell', update);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
    global.addEventListener('focus', update);
    slowT = setInterval(function () { if (!tickT) update(); }, 10000);
    setTimeout(update, 1400);
  }
  if (browser) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }

  global.JMStudyReady = {
    phaseAt: phaseAt, usable: usable, checkSrc: checkSrc, media: media, update: update, preview: preview,
    prefs: function () { return { on: P.on, lead: P.lead, after: P.after, cards: P.cards.map(function (c) { return { id: c.id, title: c.title, src: c.src }; }) }; },
    setPrefs: function (o) {
      o = o || {};
      if (typeof o.on === 'boolean') P.on = o.on;
      if (o.lead != null) P.lead = clampInt(o.lead, 0, 10, P.lead);
      if (o.after != null) P.after = clampInt(o.after, 0, 30, P.after);
      if (o.cards) o.cards.forEach(function (c, i) {
        if (!P.cards[i] || !c) return;
        if (typeof c.title === 'string') P.cards[i].title = cleanTitle(c.title, cfgCards()[i].title);
        if (typeof c.src === 'string') P.cards[i].src = checkSrc(c.src).ok ? c.src.trim() : P.cards[i].src;
      });
      save(); update();
    },
    defaults: defaults, state: function () { return ST ? JSON.parse(JSON.stringify(ST)) : null; }, audio: DBG,
    reset: function () { ST = null; try { sessionStorage.removeItem(SS); } catch (e) {} update(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
