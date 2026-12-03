/*
 * today-board.js — 오늘의 특별 안내판 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * config.js todayBoard.boards 의 하루짜리 안내를, 정해진 시각(from~until)에만 현관 좌우의 조명판 자리에 흰 천 안내판 2장으로 걸어요.
 *   글은 짧게, 그림 위주(img/quake/*.svg). 판을 누르면 자세한 안내 창, 「방송 들어가기」 단추는 링크를 새 탭으로 열어요(미트는 iframe 이 막혀요).
 *   glowL / glowR 시각에는 왼쪽·오른쪽 판이 살짝 빛나요. until 이 지나면 저절로 사라져요.
 * 전광판: 그 시간 동안 led 한 줄을 정문 소식에 넣어요(js/notices.js 가 JMTodayBoard.ledItems 를 불러요). 같은 행사(event) 줄은 이 줄로 바뀌어요.
 * 판은 #sceneLayer 안(그림 층)에 있어서 하단 바·큰 창·쉬는 시간 창 등 화면 요소(#ui)가 열리면 그 아래로 가려져요.
 * 설치·철거 연출: from 시각에 정문 아저씨(행사 방송과 같은 그림·소리)가 걸어와 두 판을 차례로 걸고, until 시각에 다시 와서 떼어 들고 나가요(각 약 18초).
 *   지금 시각만으로 단계가 정해져요(arrive·installed·teardown·none) → 이미 켜져 있던 칠판·새로 고친 칠판은 연출 없이 완성 모습. 설정 「행사 방송 연출」을 끄면 연출 없이 바로.
 *   행사 방송 판(event-broadcast.js)이 같은 때 연출 중이면 그쪽이 끝난 뒤 이어서 해요(아저씨가 둘이 되지 않게). 소리는 EventBroadcast.sfx(설정·첫 터치 전 무음).
 * 점검: ?quake=demo(날짜·시각 상관없이 첫 안내판) · ?date=2026-12-04&time=09:10 · ?quake=demo&quakephase=arrive|teardown&quaket=초 · &quakefreeze=1
 * 사용 기록: jm-usage { btn:'todayboard_enter' } · { popup:'todayboard_detail' }(링크는 기록 안 함)
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.todayBoard) || {};
  var Q = new URLSearchParams(location.search);
  // 그림 좌표(무대 1920×1080): 현관 안 조명판 2장(왼쪽·오른쪽 출입구)
  var SPOT = { L: { x: 651, y: 799 }, R: { x: 1100, y: 799 }, w: 170, h: 116 };
  var el = null, cur = null, sig = '', ledSig = '', timer = 0;
  var ARR = 18.5, TEAR = 18.5, GW = 211, GH = 268, X0 = -280, XOUT = 2160;
  var guy = null, gi = null, raf = 0, animKind = '', animBase = 0, animT0 = 0, prevT = 0, prevStep = -1, lastSpr = '', FREEZE = Q.get('quakefreeze') === '1';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function now() { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); }
  function ymdDash(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hm(s) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim()); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function mins(d) { return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; }
  function okLink(s) { return /^https:\/\/[^\s"'<>]+$/i.test(String(s || '')); }
  function img(n) { return 'img/quake/' + n + '.svg' + (global.APP_V ? '?v=' + encodeURIComponent(global.APP_V) : ''); }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function inWin(w, m) { if (!w || w.length < 2) return false; var a = hm(w[0]), b = hm(w[1]); return a != null && b != null && m >= a && m < b; }

  function demo() { return Q.get('quake') === 'demo'; }
  function active(d) { var r = phaseNow(d); return r.b && (r.p === 'installed' || r.p === 'arrive') ? r.b : null; } // 판이 걸려 있는 동안(전광판 줄 기준)
  // 지금 단계: { b, p:'none'|'arrive'|'installed'|'teardown', t: 연출 시작 뒤 초 }
  function phaseNow(d) {
    if (C.enabled === false) return { b: null, p: 'none', t: 0 };
    var list = C.boards || [];
    var op = Q.get('quakephase'), ot = parseFloat(Q.get('quaket') || '0') || 0;
    if (demo()) return list[0] ? { b: list[0], p: op || 'installed', t: op ? ot : 0 } : { b: null, p: 'none', t: 0 };
    var day = ymdDash(d), s = mins(d) * 60;
    for (var i = 0; i < list.length; i++) {
      var b = list[i], a = hm(b && b.from), z = hm(b && b.until);
      if (!b || b.date !== day || a == null || z == null) continue;
      a *= 60; z *= 60;
      if (op && s >= a && s < z + TEAR) return { b: b, p: op, t: ot };
      if (s >= a && s < a + ARR && s < z) return { b: b, p: 'arrive', t: s - a };
      if (s >= a && s < z) return { b: b, p: 'installed', t: 0 };
      if (s >= z && s < z + TEAR) return { b: b, p: 'teardown', t: s - z };
    }
    return { b: null, p: 'none', t: 0 };
  }

  // ───── 판 그리기 ─────
  function leftHtml(b) {
    var L = b.left || {}, st = L.steps || [];
    var link = okLink(b.link) ? b.link : '';
    var icons = ['step-login', 'step-join', 'step-watch'];
    var steps = icons.map(function (n, i) {
      return '<span class="tb-st"><img src="' + img(n) + '" alt=""><i>' + esc(st[i] || '') + '</i></span>' + (i < 2 ? '<b class="tb-ar" aria-hidden="true">›</b>' : '');
    }).join('');
    return '<div class="tb-cloth">' +
      '<div class="tb-top"><span class="tb-badge o">' + esc(L.badge || '') + '</span><img class="tb-lap" src="' + img('meet-laptop') + '" alt=""><span class="tb-lab">' + esc(L.label || '') + '</span></div>' +
      (link ? '<a class="tb-go" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + esc(b.btnText || '▶ 들어가기') + '</a>' : '') +
      '<div class="tb-steps">' + steps + '</div></div>';
  }
  function rightHtml(b) {
    var R = b.right || {}, cs = R.cells || [], pics = ['duck-desk', 'hall-route'];
    return '<div class="tb-cloth">' +
      '<div class="tb-top"><span class="tb-badge g">' + esc(R.badge || '') + '</span><span class="tb-lab r">' + esc(R.label || '') + '</span></div>' +
      '<div class="tb-cells">' + pics.map(function (p, i) {
        var c = cs[i] || {};
        return '<span class="tb-cell"><b>' + esc(c.k || '') + '</b><img src="' + img(p) + '" alt=""><i>' + esc(c.t || '') + '</i></span>';
      }).join('') + '</div></div>';
  }
  function clips() { return '<span class="tb-clip a" aria-hidden="true"></span><span class="tb-clip b" aria-hidden="true"></span>'; }

  function build(b) {
    var layer = $('sceneLayer'); if (!layer) return;
    if (!el) { el = document.createElement('div'); el.id = 'todayBoard'; layer.appendChild(el); }
    var L = b.left || {}, R = b.right || {};
    el.innerHTML =
      '<div class="tb-panel tb-l" role="button" tabindex="0" style="left:' + SPOT.L.x + 'px;top:' + SPOT.L.y + 'px;width:' + SPOT.w + 'px;height:' + SPOT.h + 'px" aria-label="' + esc((b.title || '') + ' — ' + (L.badge || '') + ' ' + (L.label || '') + '. 누르면 자세한 안내') + '">' + clips() + leftHtml(b) + '</div>' +
      '<div class="tb-panel tb-r" role="button" tabindex="0" style="left:' + SPOT.R.x + 'px;top:' + SPOT.R.y + 'px;width:' + SPOT.w + 'px;height:' + SPOT.h + 'px" aria-label="' + esc((R.badge || '') + ' ' + (R.label || '') + '. 누르면 자세한 안내') + '">' + clips() + rightHtml(b) + '</div>';
    el.querySelectorAll('.tb-panel').forEach(function (p) {
      p.addEventListener('click', function (e) { if (e.target.closest('.tb-go')) return; openDetail(b); });
      p.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.tb-go')) { e.preventDefault(); openDetail(b); } });
    });
    el.querySelectorAll('.tb-go').forEach(function (a) { a.addEventListener('click', function (e) { e.stopPropagation(); log('btn', 'todayboard_enter'); }); });
    var gd = document.createElement('div'); gd.className = 'ec-guy tb-guy'; gd.style.display = 'none';
    gd.innerHTML = '<div class="ec-gi">' + [['walk', 'img/evtcast/uncle_walk.png'], ['hammer', 'img/evtcast/uncle_hammer.png'], ['wave', 'img/evtcast/uncle_wave.png']].map(function (n) { return '<img class="spr spr-' + n[0] + '" alt="" src="' + n[1] + (global.APP_V ? '?v=' + encodeURIComponent(global.APP_V) : '') + '">'; }).join('') + '<div class="ec-mini"><i></i><b></b></div></div>';
    el.appendChild(gd); guy = gd; gi = gd.querySelector('.ec-gi'); lastSpr = '';
    placeGuy();
  }
  function placeGuy() { if (!guy) return; var base = global.Scene && Scene.art ? Scene.art(800, 938).y : 1065; guy.style.top = (base - GH + 4) + 'px'; }

  // ───── 설치·철거 연출(행사 방송 아저씨 그림·소리 재사용) ─────
  function sfx(n) { try { if (global.EventBroadcast && EventBroadcast.sfx) EventBroadcast.sfx(n); } catch (e) {} }
  function animOn() { try { return !(global.EventBroadcast && EventBroadcast.animOn) || EventBroadcast.animOn(); } catch (e) { return true; } }
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function lerp(a, b, x) { return a + (b - a) * Math.max(0, Math.min(1, x)); }
  function taps(a, n, gap, t) { var k = (t - a) / gap; if (k < 0 || k >= n) return 0; var f = k - Math.floor(k); return Math.sin(Math.min(1, f * 1.6) * Math.PI); }
  function stepU(a, n, gap, t) { if (t <= a) return 0; if (t >= a + n * gap) return 1; var u = (t - a) / gap, k = Math.floor(u); return (k + ease((u - k) * 2.2)) / n; }
  var XL = SPOT.L.x - 175, XR = SPOT.R.x - 175, TAPN = 3, GAP = 0.8;
  // 왼쪽 판: 4.6초부터 망치 3번 · 7~9.5초 오른쪽으로 걸어가기 · 오른쪽 판: 10.1초부터 3번 · 12.5초 짠/푸슉 · 13~14.4 인사(설치) · 14.5초부터 오른쪽으로 걸어 나가기
  function marks(kind) {
    var m = [], i, h = kind === 'arrive' ? 'hammer' : 'unhammer';
    for (i = 0; i < TAPN; i++) { m.push({ t: 4.6 + i * GAP + 0.25, s: h }); m.push({ t: 10.1 + i * GAP + 0.25, s: h }); }
    m.push({ t: 12.5, s: kind === 'arrive' ? 'tada' : 'pop' }); if (kind === 'arrive') m.push({ t: 13, s: 'wave' });
    return m;
  }
  function pose(kind, t) {
    var r = { gx: X0, flip: 1, walk: 0, spr: 'walk', jig: 0, uL: 0, uR: 0, bundle: 0, vis: 1 }, on = kind === 'arrive';
    var uL = on ? stepU(4.6, TAPN, GAP, t) : 1 - stepU(4.6, TAPN, GAP, t), uR = on ? stepU(10.1, TAPN, GAP, t) : 1 - stepU(10.1, TAPN, GAP, t);
    r.uL = uL; r.uR = uR;
    if (t < 4) { r.gx = lerp(X0, XL, t / 4); r.walk = 1; r.bundle = on ? 1 : 0; }
    else if (t < 7) { r.gx = XL; r.spr = 'hammer'; r.jig = taps(4.6, TAPN, GAP, t); r.bundle = on ? (t < 4.6 ? 1 : 0) : 0; }
    else if (t < 9.5) { r.gx = lerp(XL, XR, (t - 7) / 2.5); r.walk = 1; r.bundle = on ? 0 : ease((t - 7) / 0.6); }
    else if (t < 12.5) { r.gx = XR; r.spr = 'hammer'; r.jig = taps(10.1, TAPN, GAP, t); r.bundle = on ? 0 : 1; }
    else if (t < 14.5) { r.gx = XR; r.bundle = on ? 0 : 1; if (on && t >= 13) { r.spr = 'wave'; r.jig = Math.sin((t - 13) * 11) * 0.5; } else r.spr = on ? 'hammer' : 'walk'; }
    else { r.gx = lerp(XR, XOUT, (t - 14.5) / 4); r.walk = 1; r.bundle = on ? 0 : 1; }
    if (t >= (on ? ARR : TEAR)) r.vis = 0;
    return r;
  }
  function paintU(uL, uR) {
    if (!el) return;
    [['.tb-l', uL], ['.tb-r', uR]].forEach(function (x) {
      var p = el.querySelector(x[0]); if (!p) return; var u = Math.max(0, Math.min(1, x[1]));
      p.style.visibility = u > 0.005 ? '' : 'hidden';
      var c = p.querySelector('.tb-cloth'); if (c) c.style.clipPath = u >= 1 ? '' : 'inset(0 0 ' + ((1 - u) * 100).toFixed(1) + '% 0 round 9px)'; // 천이 위에서 아래로 펼쳐져요(철거는 말려 올라가요)
      p.style.pointerEvents = u >= 1 ? '' : 'none';
    });
  }
  function applyPose(r, t) {
    if (!guy) return;
    var sw = r.walk ? Math.sin(t * 11) : 0;
    guy.style.display = r.vis ? '' : 'none';
    guy.style.transform = 'translateX(' + r.gx + 'px) scaleX(' + r.flip + ')';
    gi.style.transform = 'translateY(' + (r.walk ? -Math.abs(sw) * 9 : r.jig * 5) + 'px) rotate(' + (r.walk ? sw * 2.6 : r.jig * (r.spr === 'wave' ? 3 : -2.2)) + 'deg)';
    if (r.spr !== lastSpr) { lastSpr = r.spr; ['walk', 'hammer', 'wave'].forEach(function (n) { var im = gi.querySelector('.spr-' + n); if (im) im.style.display = n === r.spr ? 'block' : 'none'; }); }
    var mi = gi.querySelector('.ec-mini'); if (mi) mi.style.opacity = r.bundle;
    paintU(r.uL, r.uR);
  }
  function loop() {
    var t = FREEZE ? animBase : animBase + (performance.now() - animT0) / 1000, r = pose(animKind, t);
    if (!FREEZE) {
      marks(animKind).forEach(function (m) { if (m.t > prevT && m.t <= t) sfx(m.s); });
      if (r.walk) { var si = Math.floor(t * 11 / Math.PI); if (si !== prevStep) { prevStep = si; sfx('step'); } } else prevStep = -1;
    }
    prevT = t; applyPose(r, t);
    if (!FREEZE && t >= (animKind === 'arrive' ? ARR : TEAR)) { raf = 0; animKind = ''; update(); return; }
    raf = requestAnimationFrame(loop);
  }
  function evBusy() { var e = document.getElementById('evtcast'), g = e && e.querySelector('.ec-guy'); return !!(e && !e.hidden && g && g.style.display !== 'none' && g.style.transform); } // 행사 방송 아저씨가 지금 연출 중

  function openDetail(b) {
    if (!global.JMBoard || !JMBoard.openModal) return;
    var link = okLink(b.link) ? b.link : '';
    var X = JMBoard.X || '✕';
    var html = '<div class="m-head"><span class="m-title">' + esc(b.title || '오늘의 안내') + '</span><button type="button" class="m-x" data-close aria-label="닫기">' + X + '</button></div>' +
      '<div class="tbd">' +
      (link ? '<a class="tb-go big" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + esc(b.btnText || '▶ 들어가기') + '</a>' : '') +
      (b.detail || []).map(function (s) {
        return '<section class="tbd-sec"><h3>' + esc(s.h) + '</h3><ul>' + (s.lines || []).map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul></section>';
      }).join('') + '</div>';
    JMBoard.openModal(html, { name: 'todayboard', cls: 'tbd-box', label: b.title || '오늘의 안내', width: 900 });
    var box = $('modalBox');
    if (box) box.querySelectorAll('.tb-go').forEach(function (a) { a.addEventListener('click', function () { log('btn', 'todayboard_enter'); }); });
    log('popup', 'todayboard_detail');
  }

  // ───── 시각 따라 보이기·빛나기·설치/철거 ─────
  var phKey = '', waitEv = 0;
  function update() {
    var d = now(), m = mins(d), r = phaseNow(d), b = r.b, p = r.p;
    var reduce = global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if ((p === 'arrive' || p === 'teardown') && (!animOn() || reduce)) p = p === 'arrive' ? 'installed' : 'none';
    var s2 = b && p !== 'none' ? b.id : '';
    if (s2 !== sig) { sig = s2; cur = b; if (raf) { cancelAnimationFrame(raf); raf = 0; animKind = ''; } if (s2) build(b); else if (el) { el.innerHTML = ''; guy = gi = null; } }
    if (el) el.hidden = !s2;
    if (s2) {
      var key = b.id + '|' + p;
      if (p === 'arrive' || p === 'teardown') {
        if (key !== phKey && !raf) {
          if (evBusy() && waitEv < 40) { waitEv++; paintU(p === 'arrive' ? 0 : 1, p === 'arrive' ? 0 : 1); } // 행사 방송 연출이 끝날 때까지 잠깐 기다려요(최대 40초)
          else {
            phKey = key; waitEv = 0; animKind = p; animBase = r.t; animT0 = performance.now(); prevT = r.t - 0.001; prevStep = -1; lastSpr = '';
            raf = requestAnimationFrame(loop);
          }
        }
      } else {
        phKey = key; if (!raf) { if (guy) guy.style.display = 'none'; paintU(1, 1); }
      }
      var gl = inWin(b.glowL, m), gr = inWin(b.glowR, m);
      var pl = el.querySelector('.tb-l'), pr = el.querySelector('.tb-r');
      if (pl) pl.classList.toggle('glow', gl && p === 'installed');
      if (pr) pr.classList.toggle('glow', gr && p === 'installed');
    }
    var ls = ledItems(d).map(function (x) { return x.text; }).join('|');
    if (ls !== ledSig) { var first = ledSig === '' && !ls; ledSig = ls; if (!first) { try { document.dispatchEvent(new CustomEvent('jm-calhide-change')); } catch (e) {} } } // 전광판 다시 만들기
  }

  // 전광판 줄: 안내판이 보이는 동안만. { start, end, title, text } — notices.js 가 맨 앞에 넣어요
  function ledItems(d) {
    d = d || now();
    var b = active(d); if (!b || !b.led) return [];
    var t = ymdDash(d).replace(/-/g, '');
    return [{ start: t, end: t, title: b.event || b.title || '', text: b.led, todayBoard: true }];
  }

  // 하루 일과 1교시 카드 등 「오늘만」 붙임(board.routine: { period, badge, from, until }) → { badge, link, btnText } | null
  function routine(period) {
    if (C.enabled === false) return null;
    var d = now(), day = ymdDash(d), m = mins(d);
    var b = (C.boards || []).filter(function (x) {
      var r = x && x.routine; if (!r || !okLink(x.link) || +r.period !== +period) return false;
      if (demo()) return true;
      var a = hm(r.from || '00:00'), z = hm(r.until); return x.date === day && a != null && z != null && m >= a && m < z;
    })[0];
    return b ? { badge: b.routine.badge || b.title || '', link: b.link, btnText: b.btnText || '▶ 들어가기' } : null;
  }

  global.JMTodayBoard = { ledItems: ledItems, update: update, routine: routine, active: function () { return active(now()); } };

  function start() {
    ledSig = ''; update();
    clearInterval(timer); timer = setInterval(update, 1000);
    global.addEventListener('resize', placeGuy); document.addEventListener('jm-env', placeGuy);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
