/*
 * event-broadcast.js — 행사 방송 입장 안내판 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 평소엔 아무것도 없어요(원래 투박한 안내판만). 선생님이 정한 시각이 되면 캐릭터(안전 지킴이 아저씨)가 걸어 나와
 * 현관 앞에 「안내판」을 세우고, 판의 큰 단추를 누르면 링크(줌 등)가 열려요. 정한 시각이 지나면 다시 와서 철거하고 가져가요.
 * 판의 글씨(이름·안내문·단추 문구)와 그림 아이콘(방송·안전·강당·공지)은 행사마다 선생님이 정해요. 지진 같은 특정 행사에 묶여 있지 않아요.
 *
 * ※ 공개 저장소예요: 링크(줌 주소)는 여기 없어요. 관리 화면(7189) 「행사 방송」 탭에서 이 기기에만 저장돼요(기기마다 따로 입력).
 *   기본으로 들어 있는 「지진 안전교육」은 링크 없는 '예시'예요. 같은 날짜에 선생님이 입력한 행사가 있으면 예시는 쓰지 않아요.
 *
 * 단계(phase): none(없음) · arrive(설치 연출) · installed(세워짐·시작 전) · running(행사 중) · teardown(철거 연출). 모두 '지금 시각'만으로 정해져서
 *   새로 고쳐도 바로 맞는 모습이에요. 연출은 설치/철거 시각 뒤 ~19초 안에 열었을 때만 보여요(그 뒤엔 바로 완성 모습).
 * 점검: ?time=09:58&date=2026-12-04 · ?event=demo(연습 행사, 링크 https://example.com/) · ?evphase=arrive|installed|running|teardown|none&evt=초(연출 시작 뒤 몇 초)
 * 설정: 설정 메뉴 「행사 방송 연출」(기본 켜짐, 이 기기에만). 끄면 판은 세워진 채 보이되 캐릭터는 나오지 않아요.
 * 사용 기록: jm-usage { btn:'event_enter' }(링크는 기록 안 함) · { popup:'event_installed' }
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.eventBroadcast) || {};
  var LS = 'jm-weather.evtcast', LS_ON = 'jm-weather.evtcast.anim';
  var Q = new URLSearchParams(location.search);
  var ARR = 19, TEAR = 17.5;
  var BOARD = C.board || { x: 800, y: 933, w: 230, h: 170 };
  var ICONS = {
    broadcast: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="9" fill="#2E86DE"/><rect x="9" y="14" width="16" height="12" rx="3" fill="#fff"/><path d="M25 18l7-4v12l-7-4z" fill="#fff"/><circle cx="13" cy="20" r="2" fill="#2E86DE"/></svg>',
    safety: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="9" fill="#F39C12"/><path d="M20 8l11 4v8c0 7-5 11-11 13C14 31 9 27 9 20v-8z" fill="#fff"/><path d="M14.5 20.5l4 4 7-8" fill="none" stroke="#F39C12" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    hall: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="9" fill="#8E5BD0"/><path d="M8 17l12-7 12 7z" fill="#fff"/><rect x="11" y="19" width="3.5" height="10" fill="#fff"/><rect x="18.2" y="19" width="3.5" height="10" fill="#fff"/><rect x="25.5" y="19" width="3.5" height="10" fill="#fff"/><rect x="8" y="30" width="24" height="3" rx="1" fill="#fff"/></svg>',
    notice: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="9" fill="#27AE60"/><path d="M10 17h6l10-6v18l-10-6h-6z" fill="#fff"/><rect x="12" y="23" width="4" height="8" rx="1.5" fill="#fff"/><path d="M29 15c3 3 3 7 0 10" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>'
  };
  var ICON_NAMES = { broadcast: '방송', safety: '안전', hall: '강당', notice: '공지' };
  var DEFAULT_BTN = '눌러서 들어가요';

  var el, board, guy, stage, ev = null, ph = 'none', lastKey = '', raf = 0, timer = 0, ctx = null, tapIdx = -1, doneLogged = '', leg1, leg2, arm, bundle, bob, dir;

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
  function events(d) {
    if (Q.get('event') === 'demo') return [demoEvent(d)];
    var today = ymdDash(d), loc = loadLocal();
    var list = loc.length ? loc : (C.events || []);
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

  // ───── 소리(설정의 버튼 소리를 따라요) ─────
  function soundOk() { try { var j = JSON.parse(localStorage.getItem('jm-weather.soundPrefs') || 'null'); if (j) return j.master !== false && j.chime !== false; } catch (e) {} return true; }
  function tone(freq, dur, type, vol, when) {
    if (!soundOk()) return;
    try {
      ctx = ctx || new (global.AudioContext || global.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume();
      var o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + (when || 0);
      o.type = type || 'triangle'; o.frequency.setValueAtTime(freq, t0); o.frequency.exponentialRampToValueAtTime(freq * 0.55, t0 + dur);
      g.gain.setValueAtTime(vol || 0.18, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }
  function tok() { tone(210, 0.12, 'square', 0.12); tone(95, 0.16, 'triangle', 0.2); }
  function ding() { tone(660, 0.35, 'sine', 0.16); tone(880, 0.5, 'sine', 0.14, 0.16); }

  // ───── 캐릭터 그림(새로 그림: 안전모 쓴 지킴이 아저씨) ─────
  var GUY = '<div class="ec-sh"></div><svg viewBox="0 0 110 190" aria-hidden="true">' +
    '<g class="g-bob">' +
    '<g class="g-bundle"><rect x="-6" y="62" width="30" height="78" rx="4" transform="rotate(-10 10 100)" fill="#B9824B" stroke="#6B3F1B" stroke-width="3"/><rect x="2" y="70" width="14" height="62" rx="3" transform="rotate(-10 10 100)" fill="#fff" stroke="#8A5527" stroke-width="2"/></g>' +
    '<g class="g-leg1" transform="rotate(0 45 118)"><rect x="38" y="116" width="15" height="58" rx="7" fill="#3A5A85"/><ellipse cx="47" cy="177" rx="14" ry="7" fill="#4B3426"/></g>' +
    '<g class="g-leg2" transform="rotate(0 66 118)"><rect x="58" y="116" width="15" height="58" rx="7" fill="#3A5A85"/><ellipse cx="68" cy="177" rx="14" ry="7" fill="#4B3426"/></g>' +
    '<rect x="30" y="68" width="52" height="62" rx="18" fill="#F58A1F"/><rect x="30" y="92" width="52" height="7" fill="#FFE15A"/><rect x="52" y="68" width="8" height="62" fill="#E07410"/>' +
    '<g class="g-arm" transform="rotate(0 72 80)"><rect x="66" y="74" width="14" height="46" rx="7" fill="#F58A1F"/><circle cx="73" cy="123" r="8" fill="#F7D3B0"/><g class="g-ham"><rect x="71" y="96" width="5" height="46" rx="2" fill="#8A5527"/><rect x="62" y="136" width="24" height="14" rx="3" fill="#6E7A86"/></g></g>' +
    '<circle cx="56" cy="40" r="26" fill="#F7D3B0"/><circle cx="46" cy="42" r="3.4" fill="#2F3B46"/><circle cx="66" cy="42" r="3.4" fill="#2F3B46"/><path d="M48 52q8 7 16 0" fill="none" stroke="#2F3B46" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="50" r="4" fill="#F4A9A0" opacity=".7"/><circle cx="72" cy="50" r="4" fill="#F4A9A0" opacity=".7"/>' +
    '<path d="M28 34q2-24 28-24t28 24z" fill="#FFD21F" stroke="#D9A800" stroke-width="2"/><rect x="24" y="31" width="64" height="8" rx="4" fill="#FFD21F" stroke="#D9A800" stroke-width="2"/><rect x="50" y="12" width="12" height="14" rx="3" fill="#F5B800"/>' +
    '</g></svg>';

  // ───── 화면 만들기 ─────
  function geom() {
    var p = global.Scene && Scene.art ? Scene.art(BOARD.x, BOARD.y) : { x: BOARD.x * 1.2, y: BOARD.y * 1.2 - 60 };
    var w = BOARD.w * 1.2, h = BOARD.h * 1.2;
    return { w: w, h: h, left: p.x - w / 2, top: p.y - h, base: p.y };
  }
  function build() {
    var layer = $('sceneLayer'); if (!layer || el) return;
    el = document.createElement('div'); el.id = 'evtcast'; el.hidden = true;
    el.innerHTML = '<div class="ec-board" id="ecBoard"><div class="ec-frame"><i class="ec-post l"></i><i class="ec-post r"></i>' +
      '<div class="ec-panel"><div class="ec-head"><span class="ec-ico"></span><b class="ec-title"></b></div><p class="ec-note"></p><p class="ec-time"></p>' +
      '<button type="button" class="ec-go"></button></div></div></div><div class="ec-guy" id="ecGuy">' + GUY + '</div>';
    layer.appendChild(el);
    board = el.querySelector('.ec-board'); guy = el.querySelector('.ec-guy');
    bob = guy.querySelector('.g-bob'); leg1 = guy.querySelector('.g-leg1'); leg2 = guy.querySelector('.g-leg2'); arm = guy.querySelector('.g-arm'); bundle = guy.querySelector('.g-bundle');
    el.querySelector('.ec-go').addEventListener('click', enter);
    place();
  }
  function place() {
    if (!el) return; var g = geom();
    board.style.cssText = 'left:' + g.left + 'px;top:' + g.top + 'px;width:' + g.w + 'px;height:' + g.h + 'px;';
    guy.style.top = (g.base - 190) + 'px';
  }
  function fillText() {
    var p = el.querySelector('.ec-panel');
    p.querySelector('.ec-ico').innerHTML = ICONS[ev.icon] || ICONS.broadcast;
    p.querySelector('.ec-title').textContent = ev.title || '안내';
    p.querySelector('.ec-note').textContent = ev.notice || '';
    var go = p.querySelector('.ec-go'), has = okLink(ev.link);
    go.disabled = !has; go.textContent = has ? (ev.btnText || DEFAULT_BTN) : '링크가 아직 없어요(선생님 확인 중)';
    go.setAttribute('aria-label', (ev.title || '안내') + ' — ' + (has ? (ev.btnText || DEFAULT_BTN) : '링크가 아직 없어요'));
  }
  function timeLine() {
    var S = ev.start || ev.install;
    return ph === 'running' ? '지금 시작했어요 · ' + (ev.start || '') + ' ~ ' + (ev.teardown || '') : (S ? S + ' 시작' : '');
  }

  // ───── 연출: 시간 t(초)로 모습이 정해져요 ─────
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function lerp(a, b, x) { return a + (b - a) * x; }
  function pose(kind, t) {
    var g = geom(), x1 = g.left - 112, x0 = -130, r = { gx: x0, flip: 1, walk: 0, arm: 0, ham: 0, boardH: 0, panel: 0, bundle: 0, vis: 1, tap: 0 };
    function taps(a, n, gap) { var k = (t - a) / gap; if (k < 0 || k >= n) return 0; var f = k - Math.floor(k); return Math.sin(f * Math.PI) ; }
    if (kind === 'arrive') {
      if (t < 5) { r.gx = lerp(x0, x1, t / 5); r.walk = 1; r.bundle = 1; }
      else {
        r.gx = x1; r.bundle = t < 6.2 ? 1 : 0;
        if (t >= 6.5 && t < 11) { r.arm = taps(6.5, 5, 0.9) * 70; r.boardH = ease((t - 6.5) / 4.5); r.tap = Math.floor((t - 6.5) / 0.9); }
        if (t >= 11) r.boardH = 1;
        if (t >= 11) r.panel = ease((t - 11) / 1);
        if (t >= 12 && t < 14.5) r.arm = 150 + Math.sin((t - 12) * 9) * 18;
        if (t >= 14.5) { r.flip = -1; if (t >= 15) { r.gx = lerp(x1, x0, (t - 15) / 4); r.walk = 1; } }
        if (t >= ARR) r.vis = 0;
      }
    } else { // teardown
      if (t < 5) { r.gx = lerp(x0, x1, t / 5); r.walk = 1; r.boardH = 1; r.panel = 1; }
      else {
        r.gx = x1; r.boardH = 1; r.panel = 1 - ease((t - 6) / 1);
        if (t >= 7 && t < 11) { r.arm = taps(7, 4, 1) * 70; r.boardH = 1 - ease((t - 7) / 4); r.tap = Math.floor(t - 7); }
        if (t >= 11) { r.boardH = 0; r.panel = 0; r.bundle = ease((t - 11) / 0.8); }
        if (t >= 12.2) { r.flip = -1; }
        if (t >= 12.5) { r.gx = lerp(x1, x0, (t - 12.5) / 4.8); r.walk = 1; r.bundle = 1; }
        if (t >= TEAR) r.vis = 0;
      }
    }
    return r;
  }
  function apply(r, t) {
    var sw = r.walk ? Math.sin(t * 13) : 0;
    guy.style.display = r.vis ? '' : 'none';
    guy.style.transform = 'translateX(' + r.gx + 'px) scaleX(' + r.flip + ')';
    bob.setAttribute('transform', 'translate(0,' + (r.walk ? -Math.abs(sw) * 4 : 0) + ')');
    leg1.setAttribute('transform', 'rotate(' + (sw * 24) + ' 45 118)'); leg2.setAttribute('transform', 'rotate(' + (-sw * 24) + ' 66 118)');
    arm.setAttribute('transform', 'rotate(' + (r.walk ? -sw * 22 : -r.arm) + ' 72 80)');
    bundle.style.opacity = r.bundle;
    var f = board.querySelector('.ec-frame'), p = board.querySelector('.ec-panel');
    f.style.transform = 'scaleY(' + Math.max(0.02, r.boardH) + ')'; f.style.opacity = r.boardH > 0.02 ? 1 : 0;
    p.style.opacity = r.panel;
    board.style.pointerEvents = (r.boardH >= 1 && r.panel >= 1) ? 'auto' : 'none';
  }
  function still(kind) { // 완성 모습: 세워진 판 / 없음
    guy.style.display = 'none';
    var f = board.querySelector('.ec-frame'), p = board.querySelector('.ec-panel'), on = kind === 'on';
    f.style.transform = 'scaleY(1)'; f.style.opacity = on ? 1 : 0; p.style.opacity = on ? 1 : 0;
    board.style.pointerEvents = on ? 'auto' : 'none';
  }
  var animT0 = 0, animBase = 0, animKind = '';
  function loop() {
    var t = animBase + (performance.now() - animT0) / 1000, r = pose(animKind, t);
    if (r.tap !== tapIdx && ((animKind === 'arrive' && t >= 6.5 && t < 11) || (animKind === 'teardown' && t >= 7 && t < 11))) { tapIdx = r.tap; tok(); }
    apply(r, t);
    if ((animKind === 'arrive' && t >= ARR) || (animKind === 'teardown' && t >= TEAR)) { raf = 0; if (animKind === 'arrive') { ding(); log('popup', 'event_installed'); } else ding(); update(true); return; }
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
    el.classList.toggle('ec-running', p === 'running'); el.classList.toggle('ec-on', p === 'installed' || p === 'running');
    board.querySelector('.ec-time').textContent = timeLine();
    if (p === 'arrive' || p === 'teardown') {
      animKind = p; animBase = bp.t; animT0 = performance.now(); tapIdx = -1;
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
  global.EventBroadcast = { ICONS: ICONS, ICON_NAMES: ICON_NAMES, DEFAULT_BTN: DEFAULT_BTN, loadLocal: loadLocal, saveLocal: saveLocal, update: function () { update(true); }, okLink: okLink, sample: (C.events || [])[0] || null, setAnim: setAnim, animOn: animOn };
})(window);
