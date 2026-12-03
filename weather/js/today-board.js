/*
 * today-board.js — 오늘의 특별 안내판 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * config.js todayBoard.boards 의 하루짜리 안내를, 정해진 시각(from~until)에만 현관 좌우의 조명판 자리에 흰 천 안내판 2장으로 걸어요.
 *   글은 짧게, 그림 위주(img/quake/*.svg). 판을 누르면 자세한 안내 창, 「방송 들어가기」 단추는 링크를 새 탭으로 열어요(미트는 iframe 이 막혀요).
 *   glowL / glowR 시각에는 왼쪽·오른쪽 판이 살짝 빛나요. until 이 지나면 저절로 사라져요.
 * 전광판: 그 시간 동안 led 한 줄을 정문 소식에 넣어요(js/notices.js 가 JMTodayBoard.ledItems 를 불러요). 같은 행사(event) 줄은 이 줄로 바뀌어요.
 * 판은 #sceneLayer 안(그림 층)에 있어서 하단 바·큰 창·쉬는 시간 창 등 화면 요소(#ui)가 열리면 그 아래로 가려져요.
 * 점검: ?quake=demo(날짜·시각 상관없이 첫 안내판) · ?date=2026-12-04&time=09:10
 * 사용 기록: jm-usage { btn:'todayboard_enter' } · { popup:'todayboard_detail' }(링크는 기록 안 함)
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.todayBoard) || {};
  var Q = new URLSearchParams(location.search);
  // 그림 좌표(무대 1920×1080): 현관 안 조명판 2장(왼쪽·오른쪽 출입구)
  var SPOT = { L: { x: 651, y: 799 }, R: { x: 1100, y: 799 }, w: 170, h: 116 };
  var el = null, cur = null, sig = '', ledSig = '', timer = 0;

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
  function active(d) {
    if (C.enabled === false) return null;
    var list = C.boards || [];
    if (demo()) return list[0] || null;
    var day = ymdDash(d), m = mins(d);
    for (var i = 0; i < list.length; i++) {
      var b = list[i], a = hm(b.from), z = hm(b.until);
      if (b && b.date === day && a != null && z != null && m >= a && m < z) return b;
    }
    return null;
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
  }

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

  // ───── 시각 따라 보이기·빛나기 ─────
  function update() {
    var d = now(), b = active(d);
    var m = mins(d);
    var s = b ? b.id : '';
    if (s !== sig) {
      sig = s; cur = b;
      if (b) build(b); else if (el) { el.innerHTML = ''; }
    }
    if (el) {
      el.hidden = !b;
      if (b) {
        var gl = inWin(b.glowL, m), gr = inWin(b.glowR, m);
        var pl = el.querySelector('.tb-l'), pr = el.querySelector('.tb-r');
        if (pl) pl.classList.toggle('glow', gl);
        if (pr) pr.classList.toggle('glow', gr);
      }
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
    clearInterval(timer); timer = setInterval(update, 20000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
