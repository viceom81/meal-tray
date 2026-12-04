/*
 * event-broadcast.js — 행사 방송 입장 안내판 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 평소엔 아무것도 없어요. 선생님이 정한 시각이 되면 정문 아저씨가 걸어 들어와 현관 앞에 「안내판」(시안 A)을 세우고(망치질) 손 흔들어 인사한 뒤
 * 걸어서 나가요 — 그 뒤엔 안내판만 남고, 판의 큰 단추를 누르면 링크(줌 등)가 열려요. 끝 시각이 되면 아저씨가 다시 와서 철거하고 판을 가지고 나가요.
 * 판의 글씨(이름·안내문·단추 문구)와 그림 아이콘(방송·안전·강당·공지)은 행사마다 선생님이 정해요. 지진 같은 특정 행사에 묶여 있지 않아요.
 *
 * ※ 공개 저장소예요: 링크(줌 주소)는 여기 없어요. 관리 화면(7189) 「행사 방송」 탭에서 이 기기에만 저장돼요(기기마다 따로 입력).
 *   기본으로 들어 있는 「지진 안전교육」은 링크 없는 '예시'예요. 실제 화면에는 나오지 않고(시험할 때만 주소에 ?evsample 또는 ?mock), 선생님이 입력한 행사만 나와요.
 *
 * 단계(phase): none(없음) · arrive(설치 연출) · installed(세워짐·시작 전) · running(행사 중) · teardown(철거 연출). 모두 '지금 시각'만으로 정해져서
 *   새로 고쳐도 바로 맞는 모습이에요. 연출은 설치/철거 시각 뒤 ~19초 안에 열었을 때만 보여요(그 뒤엔 바로 완성 모습).
 * 점검: ?time=09:58&date=2026-12-04 · ?event=demo(연습 행사, 링크 https://example.com/) · ?evphase=arrive|installed|running|teardown|none&evt=초(연출 시작 뒤 몇 초) · &evfreeze=1(그 순간에 멈춘 모습) · 소리: 화면을 한 번 만진 뒤 EventBroadcast.sound('step'|'hammer'|'unhammer'|'tada'|'wave'|'pop')
 * 설정: 설정 메뉴 「행사 방송 연출」(기본 켜짐, 이 기기에만). 끄면 판은 세워진 채 보이되 캐릭터는 나오지 않아요.
 * 효과음(Web Audio 합성, 설정 메뉴의 소리 끄기·버튼 소리·음량을 따름): 걸음=step · 망치질=hammer · 철거 망치=unhammer · 안내판 세워짐=tada(짠) · 인사=wave(띠링) · 안내판 사라짐=pop
 * 사용 기록: jm-usage { btn:'event_enter' }(링크는 기록 안 함) · { popup:'event_installed' }
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.eventBroadcast) || {};
  var LS = 'jm-weather.evtcast', LS_ON = 'jm-weather.evtcast.anim';
  var Q = new URLSearchParams(location.search);
  var ARR = 19, TEAR = 17.5;
  var BOARD = C.board || { x: 800, y: 938 };
  var ICONS = {
    broadcast: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="9" fill="#2E86DE"/><rect x="9" y="14" width="16" height="12" rx="3" fill="#fff"/><path d="M25 18l7-4v12l-7-4z" fill="#fff"/><circle cx="13" cy="20" r="2" fill="#2E86DE"/></svg>',
    safety: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="9" fill="#F39C12"/><path d="M20 8l11 4v8c0 7-5 11-11 13C14 31 9 27 9 20v-8z" fill="#fff"/><path d="M14.5 20.5l4 4 7-8" fill="none" stroke="#F39C12" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    hall: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="9" fill="#8E5BD0"/><path d="M8 17l12-7 12 7z" fill="#fff"/><rect x="11" y="19" width="3.5" height="10" fill="#fff"/><rect x="18.2" y="19" width="3.5" height="10" fill="#fff"/><rect x="25.5" y="19" width="3.5" height="10" fill="#fff"/><rect x="8" y="30" width="24" height="3" rx="1" fill="#fff"/></svg>',
    notice: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="9" fill="#27AE60"/><path d="M10 17h6l10-6v18l-10-6h-6z" fill="#fff"/><rect x="12" y="23" width="4" height="8" rx="1.5" fill="#fff"/><path d="M29 15c3 3 3 7 0 10" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>'
  };
  var ICON_NAMES = { broadcast: '방송', safety: '안전', hall: '강당', notice: '공지' };
  var DEFAULT_BTN = '눌러서 들어가요';

  var el, board, guy, gi, ev = null, ph = 'none', lastKey = '', raf = 0, timer = 0, ctx = null, tapIdx = -1, doneLogged = '';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function now() { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); }
  function ymdDash(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hm(s) { var m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(s || '').trim()); return m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+(m[3] || 0)) : null; }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function okLink(s) { s = String(s || '').trim(); return /^https:\/\/[^\s]+$/i.test(s) && s.length <= 600; }

  // ───── 저장(이 기기) ─────
  function loadLocal() { try { var j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j && j.events && j.events.length) return j.events; } catch (e) {} return []; }
  function saveLocal(list) { try { if (list.length) localStorage.setItem(LS, JSON.stringify({ v: 1, events: list })); else localStorage.removeItem(LS); } catch (e) {} }
  function animOn() { var q = Q.get('evtanim'); if (q === 'off') return false; try { var v = localStorage.getItem(LS_ON); if (v != null) return v !== '0'; } catch (e) {} return C.animDefault !== false; }
  function setAnim(on) { try { localStorage.setItem(LS_ON, on ? '1' : '0'); } catch (e) {} renderRow(); update(true); }

  // ───── 어떤 행사가 오늘 이 기기에 해당하나 ─────
  function myClass() { try { var c = global.JMTT && JMTT.core && JMTT.core.getClass && JMTT.core.getClass(); return c ? (typeof c === 'string' ? c : JSON.stringify(c)) : ''; } catch (e) { return ''; } }
  function forMe(e) {
    var t = String(e.classes || 'all').replace(/\s/g, ''); if (!t || t === 'all' || t === '전체') return true;
    var mine = myClass().replace(/\s/g, ''); if (!mine) return true; // 반을 아직 안 정한 기기는 모두 보여요
    return t.split(',').some(function (x) { return x && mine.indexOf(x) >= 0; });
  }
  function demoEvent(d) {
    var s = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
    return { id: 'demo', title: '연습 안내', notice: '이름·글·그림은 행사마다 바꿔요', link: 'https://example.com/', date: ymdDash(d), install: '00:00', start: '00:01', teardown: '23:59', classes: 'all', icon: 'broadcast', _demo: 1, _s: s };
  }
  function sampleOn() { return Q.has('evsample') || Q.has('mock'); }
  function events(d) {
    if (Q.get('event') === 'demo') return [demoEvent(d)];
    var today = ymdDash(d), loc = loadLocal();
    var list = loc.length ? loc : (sampleOn() ? (C.events || []) : []); // 예시 행사는 실제 화면에 안 나와요(시험: ?mock 또는 ?evsample)
    return list.filter(function (e) { return e && e.date === today && forMe(e); });
  }
  function phaseOf(e, d) {
    var s = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000;
    var I = hm(e.install), S = hm(e.start), T = hm(e.teardown);
    if (I == null || T == null) return { p: 'none', t: 0 };
    if (S == null || S < I) S = I;
    if (T < S) T = S;
    var o = Q.get('evphase');
    if (o) { var tt = parseFloat(Q.get('evt') || '0') || 0; return { p: o, t: tt }; }
    if (s < I) return { p: 'none', t: 0 };
    if (s < I + ARR && s < S) return { p: 'arrive', t: s - I };
    if (s < S) return { p: 'installed', t: 0 };
    if (s < T) return { p: 'running', t: 0 };
    if (s < T + TEAR) return { p: 'teardown', t: s - T };
    return { p: 'none', t: 0 };
  }

  // ───── 소리(Web Audio로 직접 합성 · 외부 파일 없음 · 작고 부드럽게) ─────
  // 설정 메뉴의 소리 설정을 따라요: 「모두 끄기」이거나 「버튼 소리」를 끄면 무음. 브라우저 규칙상 화면을 한 번 만진 뒤부터 소리가 나요(그 전엔 무음).
  var SND_LOG = [];
  function prefs() { var o; try { o = JSON.parse(localStorage.getItem('jm-weather.soundPrefs') || 'null') || {}; } catch (e) { o = {}; } return global.JMCtl ? JMCtl.sound(o) : o; } // 폰 관리자 앱이 정한 소리 값을 겹쳐 써요
  function soundOk() { var j = prefs(); return j.master !== false && j.chime !== false; }
  var bus = null, noiseBuf = null;
  function audio() {
    if (!ctx) { try { ctx = new (global.AudioContext || global.webkitAudioContext)(); } catch (e) { return null; } }
    return ctx;
  }
  function unlock() { var c = audio(); if (c && c.state === 'suspended') try { c.resume(); } catch (e) {} }
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(function (n) { document.addEventListener(n, unlock, { passive: true }); });
  function out() { // 모든 소리가 지나는 곳: 부드러운 고음 깎기 + 작은 음량(설정 음량을 따름)
    var c = audio(); if (!c) return null;
    if (!bus) { bus = c.createGain(); var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; bus.connect(lp); lp.connect(c.destination); }
    var v = prefs().volume; v = (v == null || isNaN(+v)) ? 0.7 : Math.max(0, Math.min(1, +v));
    bus.gain.value = 0.55 * (0.3 + 0.7 * v);
    return bus;
  }
  function noise() {
    if (noiseBuf) return noiseBuf;
    var n = ctx.sampleRate * 0.5, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return (noiseBuf = b);
  }
  function tn(freq, dur, type, vol, when, slide) { // 음 하나(끝으로 갈수록 작아짐)
    var o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + (when || 0);
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(out()); o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function nz(dur, vol, when, f0, q, f1) { // 바람 소리 같은 잡음(필터로 색을 줘요)
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t0 = ctx.currentTime + (when || 0);
    s.buffer = noise(); f.type = 'bandpass'; f.frequency.setValueAtTime(f0, t0); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur); f.Q.value = q || 1;
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(out()); s.start(t0); s.stop(t0 + dur + 0.03);
  }
  var SND = {
    step: function () { nz(0.07, 0.5, 0, 420 + Math.random() * 120, 0.9); tn(110, 0.09, 'sine', 0.22, 0, 0.6); },                 // 발소리: 낮고 둔한 톡
    hammer: function () { nz(0.03, 0.55, 0, 1900, 1.2); tn(170, 0.1, 'sine', 0.4, 0, 0.45); tn(520, 0.12, 'triangle', 0.08, 0, 0.7); }, // 망치질: 탕
    unhammer: function () { SND.hammer(); nz(0.16, 0.22, 0.05, 2600, 2, 900); tn(300, 0.2, 'triangle', 0.07, 0.07, 0.5); },          // 철거: 탕 + 덜그럭 풀리는 소리
    tada: function () { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tn(f, 0.55, 'triangle', 0.13, i * 0.07); tn(f * 2, 0.4, 'sine', 0.04, i * 0.07); }); }, // 안내판 세워짐: 짠
    wave: function () { tn(987.8, 0.5, 'sine', 0.13, 0); tn(1318.5, 0.7, 'sine', 0.13, 0.13); tn(1318.5 * 2.76, 0.18, 'sine', 0.025, 0.13); },   // 인사: 띠링
    pop: function () { nz(0.28, 0.3, 0, 1500, 0.8, 300); tn(420, 0.22, 'sine', 0.14, 0, 0.45); tn(300, 0.3, 'triangle', 0.06, 0.12, 0.6); }  // 안내판 사라짐: 푸슉
  };
  function sfx(name) {
    SND_LOG.push(name); if (SND_LOG.length > 200) SND_LOG.shift();
    if (!soundOk()) return;
    var c = audio(); if (!c || c.state !== 'running') return; // 아직 화면을 만지기 전이면 무음(밀렸다가 한꺼번에 울리지 않게)
    try { SND[name](); } catch (e) {}
  }

  // ───── 안내판·아저씨 그림(시안 A 납작한 안내판 + 정문 아저씨) ─────
  var PH = 252, PW = 440, POLE = 68, GW = 211, GH = 268, X0 = -280;
  var SPR = ['walk', 'hammer', 'wave'];
  var SPROUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21v-8M12 13c0-4-3-6-7-6 0 4 3 6 7 6zM12 13c0-3 2-5 6-5 0 3-2 5-6 5z" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CLOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="#1C7C5E" stroke-width="2.6"/><path d="M12 7v5l3.5 2.2" fill="none" stroke="#1C7C5E" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var MINI = '<div class="ec-mini"><i></i><b></b></div>';

  function geom() {
    var p = global.Scene && Scene.art ? Scene.art(BOARD.x, BOARD.y) : { x: BOARD.x * 1.2, y: BOARD.y * 1.2 - 60 };
    return { w: PW, h: PH + POLE, left: p.x - PW / 2, top: p.y - PH - POLE, base: p.y };
  }
  function build() {
    var layer = $('sceneLayer'); if (!layer || el) return;
    el = document.createElement('div'); el.id = 'evtcast'; el.hidden = true;
    el.innerHTML = '<div class="ec-board" id="ecBoard"><div class="ec-frame"><img class="ec-pole" alt="" src="' + imgUrl('pole') + '">' +
      '<div class="ec-panel"><div class="ec-tag"><span class="ec-tagico">' + SPROUT + '</span><span class="ec-tagtx">오늘의 행사 안내</span></div>' +
      '<div class="ec-head"><span class="ec-ico"></span><b class="ec-title"></b></div><p class="ec-note"></p>' +
      '<p class="ec-time"><span class="ec-clk">' + CLOCK + '</span><span class="ec-timetx"></span></p>' +
      '<button type="button" class="ec-go"></button></div></div><i class="ec-fx"></i></div>' +
      '<div class="ec-guy" id="ecGuy"><div class="ec-gi">' + SPR.map(function (n) { return '<img class="spr spr-' + n + '" alt="" src="' + imgUrl('uncle_' + n) + '">'; }).join('') + MINI + '</div></div>';
    layer.appendChild(el);
    board = el.querySelector('.ec-board'); guy = el.querySelector('.ec-guy'); gi = guy.querySelector('.ec-gi');
    el.querySelector('.ec-go').addEventListener('click', enter);
    place();
  }
  function imgUrl(n) { var u = 'img/evtcast/' + n + '.png'; return global.APP_V ? u + '?v=' + global.APP_V : u; }
  function place() {
    if (!el) return; var g = geom();
    board.style.cssText = 'left:' + g.left + 'px;top:' + g.top + 'px;width:' + g.w + 'px;height:' + g.h + 'px;';
    guy.style.top = (g.base - GH + 4) + 'px';
  }
  function fitTitle() {
    var t = el.querySelector('.ec-title'), n = (ev.title || '').length;
    t.style.fontSize = (n <= 7 ? 54 : n <= 9 ? 46 : n <= 12 ? 38 : 31) + 'px';
  }
  function fillText() {
    var p = el.querySelector('.ec-panel');
    p.querySelector('.ec-ico').innerHTML = ICONS[ev.icon] || ICONS.broadcast;
    p.querySelector('.ec-title').textContent = ev.title || '안내';
    fitTitle();
    var nt = p.querySelector('.ec-note'); nt.textContent = ev.notice || ''; nt.hidden = !ev.notice;
    var go = p.querySelector('.ec-go'), has = okLink(ev.link);
    go.disabled = !has; go.textContent = has ? (ev.btnText || DEFAULT_BTN) : '링크가 아직 없어요(선생님 확인 중)';
    go.setAttribute('aria-label', (ev.title || '안내') + ' — ' + (has ? (ev.btnText || DEFAULT_BTN) : '링크가 아직 없어요'));
    p.querySelector('.ec-tagtx').textContent = ph === 'running' ? '지금 진행 중' : '오늘의 행사 안내';
  }
  function timeLine() {
    var a = ev.start || ev.install, b = ev.teardown;
    return a && b ? a + ' ~ ' + b : (a || '');
  }

  // ───── 연출: 시간 t(초)로 모습이 정해져요 ─────
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function lerp(a, b, x) { return a + (b - a) * x; }
  function steps(a, n, gap, t) { var k = Math.floor((t - a) / gap); return (t < a) ? 0 : Math.min(n, k + 1); } // 망치질 몇 번째까지 했나
  function stepH(a, n, gap, t) { if (t <= a) return 0; if (t >= a + n * gap) return 1; var u = (t - a) / gap, k = Math.floor(u); return (k + ease((u - k) * 2.2)) / n; } // 망치질 한 번마다 한 칸씩 부드럽게 올라가요
  function taps(a, n, gap, t) { var k = (t - a) / gap; if (k < 0 || k >= n) return 0; var f = k - Math.floor(k); return Math.sin(Math.min(1, f * 1.6) * Math.PI); }
  var A_TAP0 = 6.5, A_TAPN = 5, A_GAP = 0.9, A_DONE = 11, A_WAVE = 12, T_TAP0 = 7, T_TAPN = 4, T_GAP = 1, T_DONE = 11;
  function marksOf(kind) { // 소리가 붙는 순간들
    var m = [], i;
    if (kind === 'arrive') {
      for (i = 0; i < A_TAPN; i++) m.push({ t: A_TAP0 + i * A_GAP + 0.25, s: 'hammer' });
      m.push({ t: A_DONE, s: 'tada' }); m.push({ t: A_WAVE, s: 'wave' });
    } else {
      for (i = 0; i < T_TAPN; i++) m.push({ t: T_TAP0 + i * T_GAP + 0.25, s: 'unhammer' });
      m.push({ t: T_DONE, s: 'pop' });
    }
    return m;
  }
  function pose(kind, t) {
    var g = geom(), x1 = g.left - 230, x0 = X0, r = { gx: x0, flip: 1, walk: 0, spr: 'walk', jig: 0, boardH: 0, panel: 0, bundle: 0, vis: 1, fx: 0, shake: 0 };
    if (kind === 'arrive') {
      if (t < 5) { r.gx = lerp(x0, x1, t / 5); r.walk = 1; r.bundle = 1; }
      else {
        r.gx = x1; r.bundle = t < 6.2 ? 1 : 0;
        if (t >= 6.2) r.spr = 'hammer';
        if (t >= A_TAP0 && t < A_DONE) { r.jig = taps(A_TAP0, A_TAPN, A_GAP, t); r.boardH = stepH(A_TAP0, A_TAPN, A_GAP, t); }
        if (t >= A_DONE) { r.spr = t >= A_WAVE - 0.4 ? 'wave' : 'hammer'; r.boardH = 1; r.fx = Math.max(0, 1 - (t - A_DONE) / 1.2); }
        if (t >= A_WAVE) { r.spr = 'wave'; r.jig = Math.sin((t - A_WAVE) * 11) * 0.5; }
        if (t >= 14.5) { r.flip = -1; r.spr = 'walk'; r.jig = 0; if (t >= 15) { r.gx = lerp(x1, x0, (t - 15) / 4); r.walk = 1; } }
        if (t >= ARR) r.vis = 0;
      }
    } else { // teardown
      if (t < 5) { r.gx = lerp(x0, x1, t / 5); r.walk = 1; r.boardH = 1; r.panel = 1; }
      else {
        r.gx = x1; r.boardH = 1; r.panel = 1;
        if (t >= 6.2) r.spr = 'hammer';
        if (t >= T_TAP0 && t < T_DONE) {
          var n = steps(T_TAP0, T_TAPN, T_GAP, t); r.jig = taps(T_TAP0, T_TAPN, T_GAP, t);
          r.boardH = 1 - stepH(T_TAP0, T_TAPN, T_GAP, t); r.shake = r.jig;
        }
        if (t >= T_DONE) { r.boardH = 0; r.spr = 'walk'; r.bundle = ease((t - T_DONE) / 0.8); r.fx = Math.max(0, 1 - (t - T_DONE) / 1.0); }
        if (t >= 12.2) r.flip = -1;
        if (t >= 12.5) { r.gx = lerp(x1, x0, (t - 12.5) / 4.8); r.walk = 1; r.bundle = 1; }
        if (t >= TEAR) r.vis = 0;
      }
    }
    return r;
  }
  var lastSpr = '';
  function apply(r, t, kind) {
    var sw = r.walk ? Math.sin(t * 11) : 0;
    guy.style.display = r.vis ? '' : 'none';
    guy.style.transform = 'translateX(' + r.gx + 'px) scaleX(' + r.flip + ')';
    gi.style.transform = 'translateY(' + (r.walk ? -Math.abs(sw) * 9 : r.jig * 5) + 'px) rotate(' + (r.walk ? sw * 2.6 : r.jig * (kind === 'arrive' && r.spr === 'wave' ? 3 : -2.2)) + 'deg)';
    if (r.spr !== lastSpr) { lastSpr = r.spr; SPR.forEach(function (n) { gi.querySelector('.spr-' + n).style.display = n === r.spr ? 'block' : 'none'; }); }
    gi.querySelector('.ec-mini').style.opacity = r.bundle;
    var f = board.querySelector('.ec-frame'), p = board.querySelector('.ec-panel');
    f.style.transform = 'translate(' + (r.shake * 3) + 'px,' + ((1 - r.boardH) * (PH + POLE + 30)) + 'px)'; f.style.opacity = r.boardH > 0.005 ? 1 : 0;
    p.style.opacity = 1;
    var fx = board.querySelector('.ec-fx'); fx.style.opacity = r.fx; fx.style.transform = 'translateX(-50%) scale(' + (1.6 - r.fx * 0.8) + ')'; fx.className = 'ec-fx ' + (kind === 'arrive' ? 'sp' : 'pf');
    board.style.pointerEvents = (r.boardH >= 1 && kind !== 'teardown') ? 'auto' : 'none';
  }
  function still(kind) { // 완성 모습: 세워진 판 / 없음
    guy.style.display = 'none';
    var f = board.querySelector('.ec-frame'), p = board.querySelector('.ec-panel'), on = kind === 'on';
    f.style.transform = 'none'; f.style.opacity = on ? 1 : 0; p.style.opacity = 1;
    board.querySelector('.ec-fx').style.opacity = 0;
    board.style.pointerEvents = on ? 'auto' : 'none';
  }
  var animT0 = 0, animBase = 0, animKind = '', prevT = 0, prevStep = -1, FREEZE = Q.get('evfreeze') === '1';
  function loop() {
    var t = FREEZE ? animBase : animBase + (performance.now() - animT0) / 1000, r = pose(animKind, t);
    if (!FREEZE) {
      marksOf(animKind).forEach(function (m) { if (m.t > prevT && m.t <= t) sfx(m.s); });
      if (r.walk) { var si = Math.floor(t * 11 / Math.PI); if (si !== prevStep) { prevStep = si; sfx('step'); } } else prevStep = -1;
    }
    prevT = t;
    apply(r, t, animKind);
    if (!FREEZE && ((animKind === 'arrive' && t >= ARR) || (animKind === 'teardown' && t >= TEAR))) { raf = 0; if (animKind === 'arrive') log('popup', 'event_installed'); update(true); return; }
    raf = requestAnimationFrame(loop);
  }

  // ───── 지금 상태로 맞추기 ─────
  function update(force) {
    if (!el) return;
    var d = now(), list = events(d), best = null, bp = { p: 'none', t: 0 };
    for (var i = 0; i < list.length; i++) { var pp = phaseOf(list[i], d); if (pp.p !== 'none') { best = list[i]; bp = pp; break; } }
    var anim = animOn();
    var p = bp.p; if (!anim && (p === 'arrive' || p === 'teardown')) p = p === 'arrive' ? 'installed' : 'none';
    var key = (best ? best.id : '') + '|' + p + '|' + (best ? [best.title, best.notice, best.link, best.icon, best.btnText, best.start, best.teardown].join('~') : '');
    if (!force && key === lastKey) return;
    var wasP = ph; lastKey = key; ev = best; ph = p;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    el.hidden = p === 'none' && !animKind; // 연출 끝난 뒤엔 숨김
    if (!best || p === 'none') { still('off'); el.hidden = true; el.classList.remove('ec-on', 'ec-running'); return; }
    el.hidden = false; fillText();
    el.classList.toggle('ec-running', p === 'running'); el.classList.add('ec-on'); // 설치·철거 중에도 켜 둬요 → 쉬는 시간 안내창(recess.js)이 가운데 큰 창 대신 위쪽 작은 배너로 비켜 줘요
    board.querySelector('.ec-timetx').textContent = timeLine();
    if (p === 'arrive' || p === 'teardown') {
      animKind = p; animBase = bp.t; animT0 = performance.now(); tapIdx = -1; prevT = bp.t - 0.001; prevStep = -1; lastSpr = '';
      var reduce = global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) { still(p === 'arrive' ? 'on' : 'off'); } else raf = requestAnimationFrame(loop);
    } else still('on');
    if (wasP === 'arrive' && p === 'installed' && doneLogged !== best.id) doneLogged = best.id;
  }
  function tick() { update(false); }

  // ───── 누르면 링크 열기 ─────
  function enter() {
    if (!ev || !okLink(ev.link)) return;
    log('btn', 'event_enter');
    var url = ev.link.trim(), w = null;
    try { w = global.open(url, '_blank', 'noopener'); } catch (e) {}
    if (w) return;
    blockedBox(url);
  }
  function blockedBox(url) {
    var old = el.querySelector('.ec-blocked'); if (old) old.remove();
    var b = document.createElement('div'); b.className = 'ec-blocked'; b.setAttribute('role', 'dialog');
    b.innerHTML = '<div>새 창이 막혔어요. 이 창에서 열거나 주소를 복사해 주세요.</div><code>' + esc(url) + '</code><button type="button" data-a="go">이 창에서 열기</button><button type="button" data-a="copy">주소 복사</button><button type="button" class="g" data-a="x">닫기</button>';
    el.appendChild(b);
    b.addEventListener('click', function (e) {
      var a = e.target && e.target.getAttribute && e.target.getAttribute('data-a'); if (!a) return;
      if (a === 'go') { location.href = url; }
      else if (a === 'copy') { try { navigator.clipboard.writeText(url).then(function () { e.target.textContent = '복사했어요'; }, function () { e.target.textContent = '길게 눌러 복사'; }); } catch (x) { e.target.textContent = '위 주소를 길게 눌러 복사'; } }
      else b.remove();
    });
  }

  // ───── 설정 메뉴 줄 ─────
  var row;
  function renderRow() { if (!row) return; var on = animOn(); row.classList.toggle('on', on); row.setAttribute('aria-checked', on ? 'true' : 'false'); }

  function init() {
    build(); row = $('ecRow');
    if (row) { row.addEventListener('click', function () { setAnim(!animOn()); }); renderRow(); }
    if (C.enabled === false) return;
    update(true);
    timer = setInterval(tick, 1000);
    document.addEventListener('jm-bell', tick);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(true); });
    global.addEventListener('resize', place); document.addEventListener('jm-env', place);
    var n = 0, t = setInterval(function () { place(); if (++n > 20) clearInterval(t); }, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  global.EventBroadcast = { ICONS: ICONS, ICON_NAMES: ICON_NAMES, DEFAULT_BTN: DEFAULT_BTN, loadLocal: loadLocal, saveLocal: saveLocal, update: function () { update(true); }, okLink: okLink, sample: sampleOn() ? ((C.events || [])[0] || null) : null, setAnim: setAnim, animOn: animOn, sound: function (n) { if (SND[n]) { unlock(); sfx(n); } }, sfx: function (n) { if (SND[n]) sfx(n); }, /* 다른 연출(오늘의 특별 안내판)이 같은 소리를 써요 — 설정·첫 터치 전 무음 그대로 */ soundLog: function () { return SND_LOG.slice(); } };
})(window);
