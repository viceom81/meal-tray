/*
 * song-break.js — 쉬는 시간 동요 준비 창 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 「엉덩이 쿵」은 쉬는 시간이 '끝나고 수업을 시작하기 전'에 부르는 동요예요. 그래서 수업과 수업 사이 「쉬는 시간」이 끝나기 2분 전(기본)에
 * 왼쪽 아래에 작은 「엉덩이 쿵 · 쉬는 시간 동요」 창이 떠요.
 *   · 누르면 전체 화면으로 재생돼요(브라우저는 손으로 누르기 전엔 소리를 막아서, 재생은 반드시 '누르는 순간'에 시작해요).
 *   · 영상이 끝나거나, 닫기(×)·Esc·전체 화면 해제를 하면 화면에서 사라져요(그 쉬는 시간엔 다시 안 떠요).
 *   · 아무도 안 눌러도 수업이 시작되고 5분 뒤(= 쉬는 시간 종료 +5분)엔 저절로 사라져요. 끝나기 몇 분 전에 띄울지·수업 시작 몇 분 뒤에 사라질지는 관리 화면에서 바꿔요.
 *   · 보이는 구간 = [쉬는 시간 끝 − lead분, 쉬는 시간 끝 + after분). 쉬는 시간보다 lead 가 길면 쉬는 시간 시작부터 떠요.
 *   · 시각은 쉬는 시간 안내창(js/recess.js)과 같은 시정표·쉬는 날 판단을 그대로 써요(JMRecess.breaksOf). 서울 시각은 상황판 시계(JMBoard.now).
 *   · 수업→수업 사이만 떠요: 점심시간·등교·하교·쉬는 날(주말·휴업일)에는 안 떠요.
 * 영상 출처(저작권): 이 공개 저장소에는 동요 영상 파일이 없어요. 아래 둘 중 하나를 관리 화면 「쉬는 시간 동요」 탭에서 넣어요(이 기기에만 저장).
 *   ① 영상 주소 — 유튜브 주소(watch · youtu.be · embed · shorts) 또는 직접 재생되는 영상 주소(.mp4 · .webm)
 *   ② 이 기기에 영상 파일 넣기 — 브라우저 저장소(IndexedDB)에만 저장돼 서버·저장소로 올라가지 않아요.
 *   config.js 의 song.url 에 적어 두면 모든 기기가 같은 주소를 써요(기기에서 따로 넣은 것이 먼저).
 * 영상 고르는 순서(위가 먼저): ① ?song=demo(점검) → ② 이 기기에 넣은 영상 파일 → ③ 이 기기 관리 화면에서 넣은 주소(빈칸이면 건너뜀) → ④ config.js song.url(모든 기기 공통, 지금 엉덩이 쿵 유튜브).
 *   기기에서 넣은 주소·파일을 지우면 ④ 공통 주소로 돌아가요. 공통 주소와 같은 주소를 넣으면 기기엔 따로 저장하지 않아 config 를 바꾸면 따라가요.
 * 겹칠 때 우선순위(위가 먼저):
 *   1) 전체 화면 재생 중 — 맨 위(상황판 소리·음성 안내·딩동은 잠시 꺼요). 쉬는 시간 창·행사 방송 등은 뒤에 가려져요.
 *   2) 다른 창(학습·설정·관리·영상·건의함)이 열려 있거나 행사 방송이 진행 중(running)이면 준비 창은 잠깐 숨어요(시간은 그대로 흘러요). 닫히면 남은 시간 안에서 다시 떠요.
 *   3) 쉬는 시간 안내창은 가운데 아래(x 530~1390), 준비 창은 왼쪽 아래(x 28~514)라 서로 겹치지 않아요(쉬는 시간 끝 2분 전~끝까지는 둘 다 보여요). 점심 영상 창(#lunchVid, 같은 왼쪽 아래 자리)이 열려 있으면 준비 창은 숨어요. 시간표 알림·종소리는 그대로 나오고, 전체 화면 재생이 시작될 때만 잠시 비켜요.
 * 점검: ?song=demo(연습 영상 test/song/demo.webm) · ?song=off(끄기) · ?songphase=ready|playing|expired(그 단계 모습: 끝 2분 전 준비 창 · 전체 화면 · 사라짐)
 *       · ?time=09:48&date=2026-12-02(시각 흉내: 09:48 끝 2분 전 준비 창 · 09:49 쉬는 시간 끝 1분 전 · 09:54 수업 시작 4분 뒤 · 09:55 사라짐. 09:40~09:47 쉬는 시간 앞쪽엔 안 떠요)
 * 저장(기기별): localStorage 'jm-weather.song' { v:2, on, lead(끝 몇 분 전), after(수업 시작 몇 분 뒤), url, title, file:{name,size} }
 *   v:2 이전(v 없음·1)에 저장된 lead 는 「쉬는 시간 시작 몇 분 전」이라 뜻이 달라서 무시하고 새 기본(2분)을 써요. after(끝나고 몇 분 뒤)는 뜻이 같아 그대로 이어받아요.
 *   · 'jm-weather.song.done'(이번 쉬는 시간은 끝남) · 영상 파일은 IndexedDB 'jm-weather-song'
 * 사용 기록: jm-usage { popup:'song_ready' } · { btn:'song_play' } · { btn:'song_close' } · { video:'song_end' } (영상 주소·파일 이름은 기록 안 함)
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.song) || {};
  var LS = 'jm-weather.song', DONE = 'jm-weather.song.done';
  var DB = 'jm-weather-song' + ((global.JMSchool && !global.JMSchool.isDefault && /^[a-z0-9_-]{1,24}$/.test(global.JMSchool.id)) ? '-' + global.JMSchool.id : ''), STORE = 'files', FKEY = 'song';
  var DEMO_SRC = 'test/song/demo.webm';
  var Q = global.location ? new URLSearchParams(global.location.search) : new URLSearchParams('');
  var browser = typeof document !== 'undefined' && !!document.documentElement;

  // ───────── 설정(기기별) ─────────
  function clampInt(v, lo, hi, def) { v = Math.round(+v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; }
  function defaults() {
    return { on: C.enabled !== false, lead: clampInt(C.leadMin, 0, 10, 2), after: clampInt(C.afterMin, 0, 30, 5), url: String(C.url || ''), title: String(C.title || '엉덩이 쿵'), file: null };
  }
  var migrated = false;
  function load() {
    var d = defaults();
    try {
      var j = JSON.parse(localStorage.getItem(LS) || 'null');
      if (j) {
        if (typeof j.on === 'boolean') d.on = j.on;
        if (+j.v >= 2) { if (j.lead != null) d.lead = clampInt(j.lead, 0, 10, d.lead); } else migrated = true; // 옛 lead(쉬는 시간 시작 전)는 버려요
        if (j.after != null) d.after = clampInt(j.after, 0, 30, d.after);
        if (typeof j.url === 'string' && j.url.trim()) d.url = j.url.trim(); // 빈칸은 「따로 안 넣음」 → config 공통 주소를 써요
        if (typeof j.title === 'string' && j.title.trim()) d.title = j.title.trim().slice(0, 20);
        if (j.file && j.file.name) d.file = { name: String(j.file.name).slice(0, 80), size: +j.file.size || 0 };
      }
    } catch (e) {}
    if (Q.get('song') === 'off') d.on = false;
    return d;
  }
  var P = load();
  function save() { try { localStorage.setItem(LS, JSON.stringify({ v: 2, on: P.on, lead: P.lead, after: P.after, url: (String(P.url || '').trim() === String(C.url || '').trim() ? '' : P.url), title: P.title, file: P.file })); } catch (e) {} }

  // ───────── 시각 계산(화면과 무관한 순수 함수) ─────────
  if (migrated) save(); // 옛 기기 저장값을 새 뜻(v:2)으로 한 번 고쳐 써요
  // 수업→수업 사이 쉬는 시간만 골라요(점심·등교·하교 앞뒤는 제외)
  function usable(list) { return (list || []).filter(function (b) { return b.prev && b.next && b.prev.kind === 'class' && b.next.kind === 'class'; }); }
  // mins: 하루 중 분(소수 가능). 보이는 구간 = [쉬는 시간 끝 − lead, 쉬는 시간 끝 + after) (단, 쉬는 시간 시작보다 앞서진 않아요)
  // 돌려주는 값: null(안 뜸) 또는 { brk, phase:'ready'(수업 시작 전)|'late'(수업 시작 뒤), toStart(초: 수업 시작까지), left(초: 사라질 때까지), total(초) }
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

  // ───────── 영상 출처 ─────────
  function ytId(u) {
    var m = /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/.exec(String(u || '').trim());
    return m ? m[1] : '';
  }
  // 직접 재생 주소: https 또는 이 사이트 안의 상대 경로만(javascript:·data: 등은 받지 않아요)
  function directOk(u) {
    u = String(u || '').trim(); if (!u) return false;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u) && !/^https:/i.test(u)) return false;
    return true;
  }
  function checkUrl(u) { // 관리 화면 입력 점검 → { ok, kind:'yt'|'video'|'', msg }
    u = String(u || '').trim();
    if (!u) return { ok: true, kind: '', msg: '' };
    if (ytId(u)) return { ok: true, kind: 'yt', msg: '유튜브 영상으로 재생해요.' };
    if (/youtu\.?be/i.test(u)) return { ok: false, kind: '', msg: '유튜브 영상 한 개의 주소(watch?v=… 또는 youtu.be/…)를 넣어 주세요. 재생목록 주소는 안 돼요.' };
    if (!directOk(u)) return { ok: false, kind: '', msg: '주소는 https:// 로 시작해야 해요.' };
    return { ok: true, kind: 'video', msg: '영상 파일 주소로 재생해요(.mp4 · .webm).' };
  }
  function source() { // 지금 쓸 영상 → { kind:'demo'|'file'|'yt'|'video', ... } 또는 null
    if (Q.get('song') === 'demo') return { kind: 'demo', url: DEMO_SRC };
    if (P.file) return { kind: 'file', name: P.file.name };
    var u = String(P.url || '').trim(), c = checkUrl(u);
    if (!u || !c.ok) return null;
    if (c.kind === 'yt') return { kind: 'yt', id: ytId(u), url: u };
    return { kind: 'video', url: u };
  }

  // ───────── 영상 파일(이 기기 IndexedDB) ─────────
  function idb() {
    return new Promise(function (ok, no) {
      if (!global.indexedDB) return no(new Error('no-idb'));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { no(r.error || new Error('idb')); };
    });
  }
  function fileTx(mode, fn) {
    return idb().then(function (db) {
      return new Promise(function (ok, no) {
        var tx = db.transaction(STORE, mode), req = fn(tx.objectStore(STORE));
        tx.oncomplete = function () { db.close(); ok(req ? req.result : null); };
        tx.onerror = tx.onabort = function () { db.close(); no(tx.error || new Error('tx')); };
      });
    });
  }
  function putFile(blob, name) {
    return fileTx('readwrite', function (s) { return s.put(blob, FKEY); }).then(function () {
      P.file = { name: name || '동요', size: blob.size || 0 }; save(); update();
    });
  }
  function getFile() { return fileTx('readonly', function (s) { return s.get(FKEY); }); }
  function clearFile() { P.file = null; save(); update(); return fileTx('readwrite', function (s) { return s.delete(FKEY); }).catch(function () {}); }

  // ───────── 도우미 ─────────
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function now() { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); }
  function doneGet() { try { return localStorage.getItem(DONE) || ''; } catch (e) { return ''; } }
  function doneSet(id) { try { localStorage.setItem(DONE, id); } catch (e) {} }
  function mmss(sec) { return Math.floor(sec / 60) + ':' + pad(sec % 60); }

  // ───────── 지금 보여 줄 단계 ─────────
  var FORCE = (function () { var f = Q.get('songphase'); return f === 'ready' || f === 'playing' || f === 'expired' ? f : ''; })();
  function current() {
    var d = now();
    if (FORCE === 'expired') return null;
    if (FORCE) return { brk: { id: 'test:' + ymd(d), from: 0, to: 0 }, phase: 'ready', toStart: 45, left: 300, total: 360, test: true };
    if (!global.JMRecess || !JMRecess.breaksOf) return null;
    return phaseAt(minutesOf(d), JMRecess.breaksOf(d), P.lead, P.after);
  }
  function blocked() { // 다른 큰 창이 열려 있으면 준비 창은 잠깐 숨어요(시간은 그대로 흘러요)
    try {
      if (document.body.classList.contains('adm-open')) return true;
      if (global.JMBoard && JMBoard.modalName && JMBoard.modalName()) return true;
      if (document.querySelector('.jmof, .jmwq, .evt-v, .vid-ov, .sg-ov:not([hidden]), #lunchVid:not([hidden]), #evtcast.ec-on.ec-running')) return true;
      var s = $('sndMenu'); if (s && !s.hidden) return true;
    } catch (e) {}
    return false;
  }

  // ───────── 준비 창 ─────────
  var card = null, tickT = 0, slowT = 0, shown = '', cur = null, ov = null, playing = false;
  var PLAY = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M8.5 5.6v12.8c0 .8.9 1.3 1.6.9l10-6.4a1.05 1.05 0 0 0 0-1.8l-10-6.4c-.7-.4-1.6.1-1.6.9z" fill="currentColor"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function mascot() { return global.JMBoard && JMBoard.bubbleImg ? JMBoard.bubbleImg() : 'img/mascot/mascot_idle.png'; }
  function ensureCard() {
    if (card) return card;
    var host = $('ui') || document.body;
    card = document.createElement('div'); card.id = 'songCard'; card.className = 'sng-card'; card.hidden = true;
    card.setAttribute('role', 'group'); card.setAttribute('aria-label', '쉬는 시간 동요');
    card.innerHTML =
      '<button type="button" class="sng-main"><span class="sng-thumb"><img class="sng-mas" alt=""><i class="sng-play">' + PLAY + '</i></span>' +
      '<span class="sng-txt"><small class="sng-eye" data-eye></small><b class="sng-title" data-title></b><span class="sng-sub">눌러서 크게 보기</span></span></button>' +
      '<button type="button" class="sng-x" aria-label="동요 창 닫기">' + CLOSE + '</button>';
    card.querySelector('.sng-main').addEventListener('click', function () { openPlayer(); });
    card.querySelector('.sng-x').addEventListener('click', function (e) { e.stopPropagation(); dismiss(true); });
    host.appendChild(card);
    return card;
  }
  function paint(info) {
    var eye = card.querySelector('[data-eye]'), ti = card.querySelector('[data-title]'), im = card.querySelector('.sng-mas');
    var t = info.phase === 'ready' ? '수업 시작 ' + mmss(info.toStart) + ' 전' : '쉬는 시간 동요';
    if (eye.textContent !== t) eye.textContent = t;
    card.classList.toggle('sng-soon', info.phase === 'ready');
    if (ti.textContent !== P.title) ti.textContent = P.title;
    card.setAttribute('aria-label', P.title + ' 동요. 누르면 전체 화면으로 재생돼요');
    var src = mascot(); if (im.getAttribute('src') !== src) im.setAttribute('src', src);
  }
  function show(info) {
    ensureCard(); cur = info;
    if (card.hidden) {
      card.hidden = false; void card.offsetWidth; card.classList.remove('out'); card.classList.add('in');
      if (shown !== info.brk.id) { shown = info.brk.id; log('popup', 'song_ready'); }
    }
    paint(info);
    if (!tickT) tickT = setInterval(update, 1000);
  }
  function hide() {
    if (tickT) { clearInterval(tickT); tickT = 0; }
    if (!card || card.hidden) return;
    var e = card; e.classList.remove('in'); e.classList.add('out');
    setTimeout(function () { if (e.classList.contains('out')) { e.hidden = true; e.classList.remove('out'); } }, 320);
  }
  function dismiss(user) {
    if (cur && user) doneSet(cur.brk.id);
    if (user) log('btn', 'song_close');
    hide();
  }
  function update() {
    if (!browser || document.hidden || playing) return;
    var info = ((global.JMCtl ? JMCtl.on('song', P.on) : P.on) || FORCE) && source() ? current() : null; // 점검(?songphase=)은 이 기기 설정이 꺼져 있어도 떠요
    if (!info || doneGet() === info.brk.id) { cur = null; hide(); return; }
    if (blocked()) { cur = info; hide(); return; }
    show(info);
  }

  // ───────── 전체 화면 재생 ─────────
  var ytApiP = null;
  function loadYt() {
    if (global.YT && YT.Player) return Promise.resolve(true);
    if (ytApiP) return ytApiP;
    ytApiP = new Promise(function (res) {
      var prev = global.onYouTubeIframeAPIReady, t = setTimeout(function () { res(false); }, 5000);
      global.onYouTubeIframeAPIReady = function () { clearTimeout(t); if (prev) try { prev(); } catch (e) {} res(true); };
      var sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; sc.async = true;
      sc.onerror = function () { clearTimeout(t); ytApiP = null; res(false); };
      document.head.appendChild(sc);
    });
    return ytApiP;
  }
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fsReq(el) {
    if (global.JMDayOpen && JMDayOpen.noFs && JMDayOpen.noFs()) return Promise.resolve(false); // 하루 열기 진행 중엔 창 가득으로만(진행 띠가 보이게)
    try { var f = el.requestFullscreen || el.webkitRequestFullscreen; if (!f) return Promise.resolve(false); var r = f.call(el); return r && r.then ? r.then(function () { return true; }, function () { return false; }) : Promise.resolve(true); } catch (e) { return Promise.resolve(false); }
  }
  function fsExit() { try { var f = document.exitFullscreen || document.webkitExitFullscreen; if (fsEl() && f) { var r = f.call(document); if (r && r.catch) r.catch(function () {}); } } catch (e) {} }
  var objUrl = '', ytPlayer = null, fsOk = false, hideT = 0, playId = '';

  function fail(msg) {
    if (!ov) return;
    var f = ov.querySelector('.sng-fail'); if (!f) return;
    f.querySelector('p').textContent = msg; f.hidden = false;
  }
  function openPlayer() {
    if (playing) return;
    var s = source(); if (!s) return;
    playing = true; playId = cur ? cur.brk.id : ('manual:' + ymd(now()));
    log('btn', 'song_play');
    hide();
    ov = document.createElement('div'); ov.id = 'songFs'; ov.className = 'sng-fs'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', P.title + ' 동요');
    ov.innerHTML = '<div class="sng-stage"></div>' +
      '<button type="button" class="sng-fx" aria-label="닫기">' + CLOSE + '<span>닫기</span></button>' +
      '<div class="sng-fail" hidden><img alt=""><p></p><button type="button" class="sng-fb">닫기</button></div>';
    ov.querySelector('.sng-fail img').src = mascot();
    document.body.appendChild(ov);
    ov.querySelector('.sng-fx').addEventListener('click', function () { closePlayer('close'); });
    ov.querySelector('.sng-fb').addEventListener('click', function () { closePlayer('close'); });
    ov.addEventListener('pointermove', wakeX, { passive: true }); ov.addEventListener('pointerdown', wakeX, { passive: true });
    document.addEventListener('keydown', onKey, true);
    wakeX();
    try { if (global.JMBoard && JMBoard.duck) JMBoard.duck(true); } catch (e) {}
    // 전체 화면은 '누른 그 순간'에 요청해야 허락돼요(손으로 누르기 전엔 브라우저가 막아요)
    fsReq(ov).then(function (ok) { fsOk = ok; });
    document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
    var stage = ov.querySelector('.sng-stage');
    if (s.kind === 'yt') playYt(stage, s); else playVideo(stage, s);
  }
  function playVideo(stage, s) {
    var v = document.createElement('video'); v.className = 'sng-video'; v.setAttribute('playsinline', ''); v.controls = true; v.autoplay = true; v.preload = 'auto';
    v.addEventListener('ended', function () { log('video', 'song_end'); closePlayer('end'); });
    v.addEventListener('error', function () { fail('영상을 재생하지 못했어요. 영상 주소나 파일을 확인해 주세요.'); });
    stage.appendChild(v);
    function go(u) { v.src = u; var p = v.play(); if (p && p.catch) p.catch(function () { /* 소리 허락이 없으면 재생 막대의 ▶를 눌러 시작해요 */ }); }
    if (s.kind === 'file') {
      getFile().then(function (b) {
        if (!playing) return;
        if (!b) { fail('이 기기에 넣어 둔 영상 파일을 찾지 못했어요. 관리 화면에서 다시 넣어 주세요.'); return; }
        objUrl = URL.createObjectURL(b); go(objUrl);
      }).catch(function () { fail('영상 파일을 읽지 못했어요. 관리 화면에서 다시 넣어 주세요.'); });
    } else go(s.url);
  }
  function playYt(stage, s) {
    stage.innerHTML = '<div id="songYt"></div>';
    function plain() { var el = $('songYt'); if (el) el.outerHTML = '<iframe id="songYt" src="https://www.youtube-nocookie.com/embed/' + s.id + '?autoplay=1&rel=0&playsinline=1&modestbranding=1" title="동요" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>'; }
    loadYt().then(function (ok) {
      if (!playing) return;
      if (!ok) { plain(); return; }
      try {
        ytPlayer = new YT.Player('songYt', {
          host: 'https://www.youtube-nocookie.com', videoId: s.id, width: '100%', height: '100%',
          playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1, origin: location.origin },
          events: {
            onReady: function (e) { try { e.target.playVideo(); } catch (x) {} },
            onStateChange: function (e) { if (e.data === 0) { log('video', 'song_end'); closePlayer('end'); } },
            onError: function () { fail('이 영상은 상황판 안에서 재생할 수 없어요. 다른 영상 주소를 넣어 주세요.'); }
          }
        });
      } catch (e) { plain(); }
    });
  }
  function wakeX() {
    if (!ov) return; ov.classList.add('sng-ctl'); clearTimeout(hideT);
    hideT = setTimeout(function () { if (ov) ov.classList.remove('sng-ctl'); }, 3000);
  }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closePlayer('close'); } }
  function onFs() { if (playing && fsOk && !fsEl()) closePlayer('close'); } // 전체 화면이 풀리면(Esc 등) 꺼요
  function closePlayer(why) {
    if (!playing) return;
    playing = false;
    clearTimeout(hideT);
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('webkitfullscreenchange', onFs);
    try { if (ytPlayer && ytPlayer.destroy) ytPlayer.destroy(); } catch (e) {}
    ytPlayer = null;
    if (ov) { var v = ov.querySelector('video'); if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} } ov.remove(); ov = null; }
    if (objUrl) { try { URL.revokeObjectURL(objUrl); } catch (e) {} objUrl = ''; }
    fsExit(); fsOk = false;
    try { if (global.JMBoard && JMBoard.duck) JMBoard.duck(false); } catch (e) {}
    if (why !== 'test') { doneSet(playId); if (why === 'close') log('btn', 'song_close'); }
    cur = null; update(); // 이 쉬는 시간은 끝났으니 준비 창은 다시 안 떠요
  }

  // 관리 화면의 「지금 재생해 보기」: 쉬는 시간이 아니어도 한 번 재생해 봐요(끝나도 기록은 안 남겨요)
  function testPlay() {
    if (!source()) return false;
    var keep = cur; cur = null; openPlayer(); playId = 'test'; cur = keep;
    return true;
  }

  function init() {
    global.addEventListener('jm-ctl-change', function () { try { update(); } catch (e) {} }); // 폰 관리자 앱이 켜기/끄기를 바꾸면 바로(js/remote-ctl.js)
    if (!browser) return;
    document.addEventListener('jm-bell', update);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
    global.addEventListener('focus', update);
    slowT = setInterval(function () { if (!tickT && !playing) update(); }, 10000);
    if (FORCE) { try { localStorage.removeItem(DONE); } catch (e) {} } // 점검 모드는 늘 처음 모습부터
    setTimeout(function () {
      update();
      if (FORCE === 'playing' && source()) { cur = { brk: { id: 'test:' + ymd(now()) }, phase: 'ready', toStart: 45 }; openPlayer(); } // 점검용: 누르기 없이 바로(전체 화면은 막힐 수 있어 창 가득 모습)
    }, 1400);
  }
  if (browser) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }

  global.JMSong = {
    phaseAt: phaseAt, usable: usable, checkUrl: checkUrl, ytId: ytId, source: source, update: update,
    prefs: function () { return { on: P.on, lead: P.lead, after: P.after, url: P.url, title: P.title, file: P.file }; },
    setPrefs: function (o) {
      o = o || {};
      if (typeof o.on === 'boolean') P.on = o.on;
      if (o.lead != null) P.lead = clampInt(o.lead, 0, 10, P.lead);
      if (o.after != null) P.after = clampInt(o.after, 0, 30, P.after);
      if (typeof o.url === 'string') P.url = o.url.trim();
      if (typeof o.title === 'string') P.title = o.title.trim().slice(0, 20) || defaults().title;
      save(); update();
    },
    putFile: putFile, clearFile: clearFile, testPlay: testPlay, reset: function () { try { localStorage.removeItem(DONE); } catch (e) {} update(); },
    defaults: defaults
  };
})(typeof window !== 'undefined' ? window : globalThis);
