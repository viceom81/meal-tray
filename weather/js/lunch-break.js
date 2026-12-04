/*
 * lunch-break.js — 점심시간 「남은 시간」 표시 + 후반 「양치·청결 영상」 창 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 점심시간(시정표 config.js bell 의 kind:'lunch' 줄 — 초등 11:20~12:10 · 중고등 12:10~13:00, 코드 기준 50분)이 되면
 *   ① 화면 위쪽 가운데에 「점심시간 N분 남았어요」가 점심이 끝날 때까지 떠 있어요(마지막 5분은 「4분 32초」처럼 초까지). 전반·후반 모두.
 *   ② 점심이 끝나기 lastMin 분 전부터(후반, 기본 20분 · 초등 11:50~12:10) 왼쪽 아래에 「양치·청결 영상」 창이 더 떠요(영상 6개 안팎 카드: 양치질·손 씻기·입 헹구기·화장실).
 *      전반(밥 먹는 시간)에는 영상 창이 없어요. lastMin 이 점심 길이 이상이면 처음부터 떠요.
 *   · 카드를 누르면 전체 화면으로 재생돼요(브라우저는 손으로 누르기 전엔 소리를 막아서, 재생은 반드시 '누르는 순간'에 시작해요).
 *   · 영상이 끝나면 다음 영상이 이어서 재생돼요(전체 화면 위쪽 「이어 보기」 단추로 끌 수 있어요). 마지막 영상이 끝나거나 닫기(×)·Esc·전체 화면 해제를 하면 창으로 돌아와요.
 *   · 아무도 안 눌러도 점심시간이 끝나면 영상 창·남은 시간이 저절로 사라져요(재생 중이면 그 영상만 끝까지 보고 닫혀요, 다음 영상은 이어 틀지 않아요).
 *   · 쉬는 날(주말·휴업일), 점심이 아닌 때에는 아무것도 안 떠요. 시각은 상황판 시계(JMBoard.now)·시정표(Bell.table)·쉬는 날 판단(JMBoard.offDay)을 그대로 써요.
 * 영상 출처: 영상 파일은 저장소에 없어요. config.js lunch.videos 의 유튜브 영상 ID 만 써요(모든 기기 공통). 관리 「점심시간 영상」 탭에서 이 기기만 따로 바꿀 수 있어요.
 *   기기에서 목록을 따로 안 바꿨거나 비워 두면 config 목록을 써요(빈 값이 config 를 덮어쓰지 않아요).
 * 다시 열기: 영상 창을 ×로 닫아도(또는 후반이 아니어도) 위쪽 「점심시간 N분」 칩(전반 「이따가 양치·청결 영상 · 11:50」, 후반 「양치·청결 영상 열기」)을 누르면 닫음 상태를 풀고 영상 창이 열려요.
 *   전반에도 열 수 있게 한 까닭: 선생님이 밥을 일찍 먹은 반에 영상을 먼저 보여 주고 싶을 수 있어서예요(눌러야만 열리고 저절로 뜨지는 않아요). 점심이 끝나면 칩·창이 함께 사라지고 미리 열기 상태도 지워져요.
 *   전체 화면 재생을 닫으면(Esc·닫기·끝) 영상 창이 바로 돌아와요(닫음 상태가 아니니까) — 창의 ×만 「이번 점심은 닫기」예요. 남은 시간 표시를 끄면 칩도 없으니 다시 열 길은 없어요.
 * 겹칠 때 우선순위(위가 먼저):
 *   1) 전체 화면 영상 재생 중 — 맨 위(상황판 소리·음성 안내는 잠시 꺼요). 동요 창 전체 화면(#songFs)이 열려 있으면 점심 영상은 안 열려요.
 *   2) 다른 창(학습·설정·관리·영상·건의함)이 열려 있거나, 행사 방송이 진행 중(running)이거나, 쉬는 시간 동요 창(#songCard)이 떠 있으면 「영상 창」은 잠깐 숨어요(시간은 그대로 흘러요). 닫히면 남은 시간 안에서 다시 떠요. 남은 시간 표시는 작아서 그대로 남아요.
 *   3) 쉬는 시간 동요 창(왼쪽 아래)은 수업→수업 쉬는 시간용이라 점심 구간과 겹치지 않아요(JMSong.usable). 쉬는 시간 안내창(가운데 아래)도 점심에는 안 떠요. 남은 시간 표시는 위쪽 가운데(정이·무니·미세먼지 간판·전광판·날씨 칩과 겹치지 않는 하늘 칸).
 * 점검: ?lunch=demo(켜기 · 연습) · ?lunch=off(영상 창·남은 시간 모두 끄기) · ?lunchphase=first|second|expired(그 단계 모습) · ?time=11:44&date=2026-12-02(시각 흉내)
 * 저장(기기별): localStorage 'jm-weather.lunch' { on, clock, last, next, videos[] } · 'jm-weather.lunch.done'(이번 점심은 창을 껐음)
 * 사용 기록: jm-usage { popup:'lunch_video' } · { btn:'lunch_play' } · { btn:'lunch_close' } · { video:'lunch_end' } (영상 주소는 기록 안 함)
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.lunch) || {};
  var LS = 'jm-weather.lunch', DONE = 'jm-weather.lunch.done';
  var Q = global.location ? new URLSearchParams(global.location.search) : new URLSearchParams('');
  var browser = typeof document !== 'undefined' && !!document.documentElement;
  var CATS = { brush: '양치질', hands: '손 씻기', rinse: '입 헹구기·물', toilet: '화장실' };

  // ───────── 영상 목록 · 주소 ─────────
  function ytId(u) {
    u = String(u || '').trim();
    if (/^[\w-]{11}$/.test(u)) return u;
    var m = /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/.exec(u);
    return m ? m[1] : '';
  }
  function checkUrl(u) { // 관리 화면 입력 점검 → { ok, id, msg }
    u = String(u || '').trim();
    if (!u) return { ok: false, id: '', msg: '유튜브 영상 주소를 붙여 넣어 주세요.' };
    var id = ytId(u);
    if (id) return { ok: true, id: id, msg: '유튜브 영상으로 재생해요.' };
    if (/youtu\.?be/i.test(u)) return { ok: false, id: '', msg: '유튜브 영상 한 개의 주소(watch?v=… 또는 youtu.be/…)를 넣어 주세요. 재생목록 주소는 안 돼요.' };
    return { ok: false, id: '', msg: '유튜브 영상 주소(https://www.youtube.com/watch?v=…)만 넣을 수 있어요.' };
  }
  function cleanVideo(v) {
    if (!v) return null;
    var id = ytId(v.id || v.url); if (!id) return null;
    var cat = CATS[v.cat] ? v.cat : 'brush';
    var sec = Math.round(+v.sec); if (!isFinite(sec) || sec < 0 || sec > 36000) sec = 0;
    return { id: id, title: String(v.title || '').trim().slice(0, 24) || '영상', cat: cat, sec: sec };
  }
  function cleanList(a) { var seen = {}, out = []; (a || []).forEach(function (v) { var c = cleanVideo(v); if (c && !seen[c.id]) { seen[c.id] = 1; out.push(c); } }); return out.slice(0, 12); }
  function clampInt(v, lo, hi, def) { v = Math.round(+v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; }

  // ───────── 설정(기기별) ─────────
  function defaults() {
    return { on: C.enabled !== false, clock: C.clock !== false, last: clampInt(C.lastMin, 5, 45, 20), next: C.autoNext !== false, videos: cleanList(C.videos) };
  }
  function defaults0() { return { last: clampInt(C.lastMin, 5, 45, 20) }; } // 후반 길이가 config 기본값과 같으면 저장하지 않아 config 를 바꾸면 따라가요
  function load() {
    var d = defaults();
    try {
      var j = JSON.parse(localStorage.getItem(LS) || 'null');
      if (j) {
        if (typeof j.on === 'boolean') d.on = j.on;
        if (typeof j.clock === 'boolean') d.clock = j.clock;
        if (j.last != null) d.last = clampInt(j.last, 5, 45, d.last);
        if (typeof j.next === 'boolean') d.next = j.next;
        var l = Array.isArray(j.videos) ? cleanList(j.videos) : [];
        if (l.length) d.videos = l; // 빈 목록·깨진 값은 「따로 안 바꿈」 → config 공통 목록을 써요
      }
    } catch (e) {}
    return d;
  }
  var P = load();
  // 주소 점검 값(?lunch=off|demo)은 이번에만 — 저장값(P)을 바꾸지 않아서 관리 화면에서 저장해도 꺼짐이 남지 않아요
  var QV = Q.get('lunch');
  function isOn() { return QV === 'off' ? false : QV === 'demo' ? true : (global.JMCtl ? JMCtl.on('lunch', P.on) : P.on); } // 폰 관리자 앱이 정했으면 그 값
  function isClock() { return QV === 'off' ? false : QV === 'demo' ? true : P.clock; }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function save() {
    try {
      var cv = cleanList(C.videos);
      localStorage.setItem(LS, JSON.stringify({ v: 1, on: P.on, clock: P.clock, last: (P.last === defaults0().last ? null : P.last), next: P.next, videos: (!P.videos.length || same(P.videos, cv)) ? [] : P.videos }));
    } catch (e) {}
  }

  // ───────── 시각 계산(화면과 무관한 순수 함수) ─────────
  // 점심 구간 목록: Bell 표의 kind:'lunch' 줄 → [{ id, from, to }] (분). 쉬는 날은 빈 목록
  function lunchOf(d, course) {
    var out = [];
    if (!global.Bell || !Bell.table) return out;
    try { if (global.JMBoard && JMBoard.offDay && JMBoard.offDay(d)) return out; } catch (e) {}
    Bell.table(course).forEach(function (r) { if (r.kind === 'lunch') out.push({ id: ymd(d) + ':' + r.from + '-' + r.to, from: r.from, to: r.to }); });
    return out;
  }
  // mins: 하루 중 분(소수 가능). → null(점심 아님) 또는 { lunch, phase:'first'|'second', left(초: 점심 끝까지), total(초), toSecond(초: 후반 시작까지), secondFrom(분), frac(0~1 지난 비율) }
  function phaseAt(mins, list, last) {
    var hit = null;
    (list || []).forEach(function (b) {
      if (mins >= b.from && mins < b.to) {
        var sf = Math.max(b.from, b.to - last);
        hit = { lunch: b, phase: mins >= sf ? 'second' : 'first', left: Math.max(0, Math.round((b.to - mins) * 60)), total: Math.round((b.to - b.from) * 60), toSecond: Math.max(0, Math.round((sf - mins) * 60)), secondFrom: sf, frac: (mins - b.from) / (b.to - b.from) };
      }
    });
    return hit;
  }
  // 남은 시간 글자: 5분 넘게 남으면 「24분」(올림), 5분 이하는 「4분 32초」
  function leftText(sec) {
    sec = Math.max(0, Math.round(sec));
    if (sec > 300) return Math.ceil(sec / 60) + '분';
    var m = Math.floor(sec / 60), s = sec % 60;
    return m ? m + '분 ' + s + '초' : s + '초';
  }
  function minutesOf(d) { return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(m) { return pad(Math.floor(m / 60)) + ':' + pad(Math.round(m % 60)); }
  function dur(sec) { return sec ? Math.floor(sec / 60) + ':' + pad(sec % 60) : ''; }

  // ───────── 도우미 ─────────
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function now() { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); }
  function course() { try { return global.Notices ? Notices.view().course : ((global.WEATHER_CONFIG.notices || {}).course || '초등'); } catch (e) { return '초등'; } }
  function doneGet() { try { return localStorage.getItem(DONE) || ''; } catch (e) { return ''; } }
  function doneSet(id) { try { localStorage.setItem(DONE, id); } catch (e) {} }
  function mascot() { return global.JMBoard && JMBoard.bubbleImg ? JMBoard.bubbleImg() : 'img/mascot/mascot_idle.png'; }

  // ───────── 지금 보여 줄 단계 ─────────
  var FORCE = (function () { var f = Q.get('lunchphase'); return f === 'first' || f === 'second' || f === 'expired' ? f : ''; })();
  function current() {
    var d = now();
    if (FORCE === 'expired') return null;
    if (FORCE) { // 점검용: 11:20~12:10 중 11:30(전반) 또는 11:55(후반)
      var m = FORCE === 'first' ? 11 * 60 + 30 : 11 * 60 + 55;
      return phaseAt(m, [{ id: 'test:' + ymd(d), from: 680, to: 730 }], P.last);
    }
    return phaseAt(minutesOf(d), lunchOf(d, course()), P.last);
  }
  function blocked() { // 다른 큰 창이 열려 있으면 영상 창은 잠깐 숨어요(시간은 그대로 흘러요)
    try {
      if (document.body.classList.contains('adm-open')) return true;
      if (global.JMBoard && JMBoard.modalName && JMBoard.modalName()) return true;
      if (document.querySelector('.jmof, .jmwq, .evt-v, .vid-ov, .sg-ov:not([hidden]), #evtcast.ec-on.ec-running')) return true;
      var sc = $('songCard'); if (sc && !sc.hidden) return true; // 쉬는 시간 동요 창이 떠 있으면 같은 자리라 양보
      var s = $('sndMenu'); if (s && !s.hidden) return true;
    } catch (e) {}
    return false;
  }

  // ───────── 남은 시간 + 영상 창 ─────────
  var CLOCK = '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 8.5V13l3 2"/><path d="M5 4.5 3 6.5M19 4.5l2 2"/></svg>';
  var PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8.5 5.6v12.8c0 .8.9 1.3 1.6.9l10-6.4a1.05 1.05 0 0 0 0-1.8l-10-6.4c-.7-.4-1.6.1-1.6.9z" fill="currentColor"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var winOn = false, openEarly = '', clk = null, win = null, tickT = 0, slowT = 0, cur = null, playing = false, loggedWin = '', winKey = '';

  function ensureClock() {
    if (clk) return clk;
    clk = document.createElement('div'); clk.id = 'lunchClock'; clk.className = 'lnc-clock'; clk.hidden = true;
    clk.setAttribute('role', 'timer'); clk.setAttribute('aria-live', 'off');
    clk.innerHTML = '<span class="lnc-ic">' + CLOCK + '</span><b class="lnc-t">점심시간</b><span class="lnc-cd" data-cd></span><span class="lnc-s">남았어요</span><button type="button" class="lnc-note" data-note></button><i class="lnc-pg"><u data-pg></u></i>';
    clk.querySelector('[data-note]').addEventListener('click', chipOpen);
    ($('ui') || document.body).appendChild(clk);
    return clk;
  }
  // 영상 창을 띄울지(순수 함수): 후반이거나 칩으로 미리 열었으면(early) 띄우고, 닫기(done)·재생 중·다른 창에 가려짐이면 숨겨요
  function winWanted(o) { return !!(o.on && o.hasVideos && (o.phase === 'second' || o.early) && !o.done && !o.playing && !o.blocked); }
  // 칩 글자: 전반은 「이따가 …」(눌러서 미리 열기), 후반은 열기(닫힌 상태)/시간(열린 상태)
  function chipText(info, open) { return info.phase === 'first' && !open ? '이따가 양치·청결 영상 · ' + hhmm(info.secondFrom) : open ? '양치·청결 영상 보는 중' : '양치·청결 영상 열기'; }
  function paintClock(info) {
    var cd = clk.querySelector('[data-cd]'), nt = clk.querySelector('[data-note]'), pg = clk.querySelector('[data-pg]');
    var t = leftText(info.left); if (cd.textContent !== t) cd.textContent = t;
    clk.classList.toggle('lnc-last', info.left <= 300);
    clk.classList.toggle('lnc-second', info.phase === 'second');
    var open = winOn, n = !hasVideos() || !isOn() ? '' : chipText(info, open);
    if (nt.textContent !== n) nt.textContent = n; nt.hidden = !n;
    nt.setAttribute('aria-label', n ? (open ? '양치·청결 영상 창이 열려 있어요' : '양치·청결 영상 창 열기') : ''); nt.classList.toggle('lnc-open', open); nt.setAttribute('aria-pressed', open ? 'true' : 'false');
    pg.style.width = Math.max(2, Math.min(100, Math.round(info.frac * 100))) + '%';
    clk.setAttribute('aria-label', '점심시간 ' + leftText(info.left) + ' 남았어요');
  }
  function showClock(info) {
    ensureClock();
    if (clk.hidden) { clk.hidden = false; void clk.offsetWidth; clk.classList.remove('out'); clk.classList.add('in'); }
    paintClock(info);
  }
  function hideClock() {
    if (!clk || clk.hidden) return;
    var e = clk; e.classList.remove('in'); e.classList.add('out');
    setTimeout(function () { if (e.classList.contains('out')) { e.hidden = true; e.classList.remove('out'); } }, 320);
  }

  function hasVideos() { return P.videos.length > 0; }
  function cardHtml(v, i) {
    return '<button type="button" class="lnc-card" data-i="' + i + '" data-cat="' + v.cat + '" aria-label="' + esc(v.title) + ' ' + esc(CATS[v.cat]) + (v.sec ? ' ' + dur(v.sec) : '') + '. 누르면 전체 화면으로 재생돼요">' +
      '<span class="lnc-th"><img src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg" alt="" loading="lazy" onerror="this.remove()"><i class="lnc-pl">' + PLAY + '</i>' + (v.sec ? '<em class="lnc-len">' + dur(v.sec) + '</em>' : '') + '</span>' +
      '<span class="lnc-cat">' + esc(CATS[v.cat]) + '</span><b class="lnc-name">' + esc(v.title) + '</b></button>';
  }
  function ensureWin() {
    if (win) return win;
    win = document.createElement('div'); win.id = 'lunchVid'; win.className = 'lnc-win'; win.hidden = true;
    win.setAttribute('role', 'group'); win.setAttribute('aria-label', '양치·청결 영상');
    win.addEventListener('click', function (e) {
      var x = e.target.closest('.lnc-x'); if (x) { dismiss(true); return; }
      var c = e.target.closest('.lnc-card'); if (c) openPlayer(+c.dataset.i);
    });
    ($('ui') || document.body).appendChild(win);
    return win;
  }
  function buildWin() {
    var key = JSON.stringify(P.videos);
    if (key === winKey) return; winKey = key;
    win.innerHTML = '<div class="lnc-head"><img class="lnc-mas" alt="" src="' + esc(mascot()) + '"><b class="lnc-wt">양치·청결 영상</b><span class="lnc-wh">밥을 먹은 뒤에 보아요 · 누르면 크게 보여요</span>' +
      '<button type="button" class="lnc-x" aria-label="영상 창 닫기">' + CLOSE + '</button></div><div class="lnc-row">' + P.videos.map(cardHtml).join('') + '</div>';
  }
  function showWin() {
    winOn = true; ensureWin(); buildWin();
    if (win.hidden) {
      win.hidden = false; void win.offsetWidth; win.classList.remove('out'); win.classList.add('in');
      var id = cur && cur.lunch.id; if (loggedWin !== id) { loggedWin = id; log('popup', 'lunch_video'); }
    }
    var im = win.querySelector('.lnc-mas'), s = mascot(); if (im && im.getAttribute('src') !== s) im.setAttribute('src', s);
  }
  function hideWin() {
    winOn = false;
    if (!win || win.hidden) return;
    var e = win; e.classList.remove('in'); e.classList.add('out');
    setTimeout(function () { if (e.classList.contains('out')) { e.hidden = true; e.classList.remove('out'); } }, 320);
  }
  function dismiss(user) { if (cur && user) { doneSet(cur.lunch.id); openEarly = ''; log('btn', 'lunch_close'); } hideWin(); if (clk && cur) paintClock(cur); }
  // 위쪽 칩을 누르면: 닫아 둔 상태를 풀고 영상 창을 다시(전반이면 미리) 열어요. 이미 열려 있으면 창이 잠깐 통통 튀어 알려 줘요.
  function chipOpen() {
    if (!cur || !isOn() || !hasVideos()) return;
    log('btn', 'lunch_chip');
    try { if (doneGet() === cur.lunch.id) localStorage.removeItem(DONE); } catch (e) {}
    openEarly = cur.lunch.id;
    var was = winOn;
    update();
    if (was && win) { win.classList.remove('lnc-pulse'); void win.offsetWidth; win.classList.add('lnc-pulse'); }
  }

  function update() {
    if (!browser || document.hidden) return;
    var info = (isOn() || isClock()) ? current() : null;
    cur = info;
    if (!info) { openEarly = ''; if (!playing) { hideClock(); hideWin(); } stop(); return; }
    if (openEarly && openEarly !== info.lunch.id) openEarly = '';
    var wantWin = winWanted({ on: isOn(), hasVideos: hasVideos(), phase: info.phase, early: openEarly === info.lunch.id, done: doneGet() === info.lunch.id, playing: playing, blocked: blocked() });
    if (wantWin) showWin(); else hideWin();
    if (isClock()) showClock(info); else hideClock();
    if (!tickT) tickT = setInterval(update, 1000);
  }
  function stop() { if (tickT) { clearInterval(tickT); tickT = 0; } }

  // ───────── 전체 화면 재생(유튜브 IFrame API) ─────────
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
  var testing = false, ov = null, ytPlayer = null, fsOk = false, hideT = 0, idx = 0, genId = 0;

  function fail(msg) { if (!ov) return; var f = ov.querySelector('.lnc-fail'); if (f) { f.querySelector('p').textContent = msg; f.hidden = false; } }
  function openPlayer(i) {
    if (playing || document.getElementById('songFs')) return;
    if (!P.videos[i]) return;
    playing = true; idx = i;
    log('btn', 'lunch_play');
    hideWin();
    ov = document.createElement('div'); ov.id = 'lunchFs'; ov.className = 'lnc-fs'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '양치·청결 영상');
    ov.innerHTML = '<div class="lnc-stage"></div>' +
      '<div class="lnc-bar"><button type="button" class="lnc-nx" aria-pressed="' + (P.next ? 'true' : 'false') + '"><i></i><span>이어 보기</span></button>' +
      '<button type="button" class="lnc-fx" aria-label="닫기">' + CLOSE + '<span>닫기</span></button></div>' +
      '<div class="lnc-fail" hidden><img alt="" src="' + esc(mascot()) + '"><p></p><button type="button" class="lnc-fb">닫기</button></div>';
    document.body.appendChild(ov);
    ov.querySelector('.lnc-fx').addEventListener('click', function () { closePlayer('close'); });
    ov.querySelector('.lnc-fb').addEventListener('click', function () { closePlayer('close'); });
    ov.querySelector('.lnc-nx').addEventListener('click', function () { P.next = !P.next; this.setAttribute('aria-pressed', P.next ? 'true' : 'false'); save(); wakeX(); });
    ov.addEventListener('pointermove', wakeX, { passive: true }); ov.addEventListener('pointerdown', wakeX, { passive: true });
    document.addEventListener('keydown', onKey, true);
    wakeX();
    try { if (global.JMBoard && JMBoard.duck) JMBoard.duck(true); } catch (e) {}
    fsReq(ov).then(function (ok) { fsOk = ok; }); // 전체 화면은 '누른 그 순간'에 요청해야 허락돼요
    document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
    playAt(i);
  }
  function playAt(i) {
    idx = i; var v = P.videos[i], my = ++genId;
    var stage = ov.querySelector('.lnc-stage');
    try { if (ytPlayer && ytPlayer.destroy) ytPlayer.destroy(); } catch (e) {} ytPlayer = null;
    stage.innerHTML = '<div id="lunchYt"></div>';
    ov.setAttribute('aria-label', v.title);
    function plain() { var el = $('lunchYt'); if (el) el.outerHTML = '<iframe id="lunchYt" src="https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&playsinline=1&modestbranding=1" title="' + esc(v.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>'; }
    loadYt().then(function (ok) {
      if (!playing || my !== genId) return;
      if (!ok) { plain(); return; }
      try {
        ytPlayer = new YT.Player('lunchYt', {
          host: 'https://www.youtube-nocookie.com', videoId: v.id, width: '100%', height: '100%',
          playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1, origin: location.origin },
          events: {
            onReady: function (e) { try { e.target.playVideo(); } catch (x) {} },
            onStateChange: function (e) { if (e.data === 0 && my === genId) onEnded(); },
            onError: function () { if (my === genId) onBad(); }
          }
        });
      } catch (e) { plain(); }
    });
  }
  function nextIndex() { return idx + 1 < P.videos.length ? idx + 1 : -1; }
  function expired() { return !testing && !current(); }
  function onEnded() {
    log('video', 'lunch_end');
    var n = nextIndex();
    if (P.next && n >= 0 && !expired()) playAt(n); else closePlayer('end'); // 점심이 끝났으면 이어 틀지 않아요
  }
  function onBad() { // 재생 못 하는 영상: 이어 보기면 다음으로 넘기고, 아니면 안내
    var n = nextIndex();
    if (P.next && n >= 0 && !expired()) playAt(n); else fail('이 영상은 상황판 안에서 재생할 수 없어요. 관리 화면 「점심시간 영상」에서 다른 영상으로 바꿔 주세요.');
  }
  function wakeX() { if (!ov) return; ov.classList.add('lnc-ctl'); clearTimeout(hideT); hideT = setTimeout(function () { if (ov) ov.classList.remove('lnc-ctl'); }, 3000); }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closePlayer('close'); } }
  function onFs() { if (playing && fsOk && !fsEl()) closePlayer('close'); }
  function closePlayer(why) {
    if (!playing) return;
    playing = false; testing = false; genId++;
    clearTimeout(hideT);
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('webkitfullscreenchange', onFs);
    try { if (ytPlayer && ytPlayer.destroy) ytPlayer.destroy(); } catch (e) {} ytPlayer = null;
    if (ov) { ov.remove(); ov = null; }
    fsExit(); fsOk = false;
    try { if (global.JMBoard && JMBoard.duck) JMBoard.duck(false); } catch (e) {}
    if (why === 'close') log('btn', 'lunch_close');
    update(); // 점심이 남았으면 영상 창으로 돌아와요(끝났으면 알아서 사라져요)
  }
  function testPlay(i) { if (!P.videos.length) return false; testing = true; openPlayer(i || 0); return true; } // 관리 화면 「지금 재생해 보기」: 점심이 아니어도 이어 보기까지 시험

  function init() {
    global.addEventListener('jm-ctl-change', function () { try { update(); } catch (e) {} }); // 폰 관리자 앱이 켜기/끄기를 바꾸면 바로(js/remote-ctl.js)
    if (!browser) return;
    document.addEventListener('jm-bell', update);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
    global.addEventListener('focus', update);
    slowT = setInterval(function () { if (!tickT && !playing) update(); }, 10000);
    if (FORCE || QV === 'demo') { try { localStorage.removeItem(DONE); } catch (e) {} }
    setTimeout(update, 1400);
  }
  if (browser) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }

  global.JMLunch = {
    winWanted: winWanted, chipText: chipText, chipOpen: chipOpen, phaseAt: phaseAt, lunchOf: lunchOf, leftText: leftText, checkUrl: checkUrl, ytId: ytId, cleanList: cleanList, update: update, cats: CATS,
    videos: function () { return P.videos.slice(); },
    prefs: function () { return { on: P.on, clock: P.clock, last: P.last, next: P.next, videos: P.videos.slice() }; },
    setPrefs: function (o) {
      o = o || {};
      if (typeof o.on === 'boolean') P.on = o.on;
      if (typeof o.clock === 'boolean') P.clock = o.clock;
      if (o.last != null) P.last = clampInt(o.last, 5, 45, P.last);
      if (typeof o.next === 'boolean') P.next = o.next;
      if (Array.isArray(o.videos)) { var l = cleanList(o.videos); P.videos = l.length ? l : defaults().videos; } // 빈 목록은 config 공통 목록으로
      save(); winKey = ''; update();
    },
    testPlay: testPlay, reset: function () { try { localStorage.removeItem(DONE); } catch (e) {} update(); }, defaults: defaults
  };
})(typeof window !== 'undefined' ? window : globalThis);
