/*
 * recess.js — 쉬는 시간 안내창 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 시정표(config.js bell · js/bell.js)에서 '수업과 수업 사이 빈 시간'이 시작되면 상황판 위에 안내창이 저절로 떠요.
 *   「쉬는 시간」 + 「2교시 전」 + 수업 시작까지 남은 시간(분:초) + 진행 막대 + 정이·무니 말풍선
 *   · 점심시간·수업 중·등교 전·하교 뒤·쉬는 날에는 나오지 않아요(점심은 시정표에 '점심시간'으로 이미 있어요).
 *   · 누르면 닫혀요(그 쉬는 시간 동안은 다시 안 떠요). 다음 수업이 시작되면 저절로 닫혀요.
 *   · 다른 창(학습 창·설정·영상·관리 화면)이 열려 있거나 하단 바가 올라와 있으면 방해하지 않게 위쪽 작은 배너로만 보여 줘요.
 *   · 배너 자리: 창이 열려 있으면 창의 글·그림·단추를 가리지 않는 빈자리를 찾아 옮겨요(아래 「닫기」 옆 → 아래 → 네 모서리 → 위, 자리가 좁으면 시계와 남은 시간만). 빈자리가 없으면
 *     창이 열려 있는 동안 잠깐 숨고, 창을 닫으면 원래 자리(위 가운데)로 돌아와요.
 *   · 정각 감지: app.js 의 네온 간판(시정표에 맞춰 1초마다 확인)이 보내는 'jm-bell' 신호 + 10초마다 한 번 더 확인.
 *   · 소리: 쉬는 시간이 시작될 때의 딩동·'쉬는 시간이에요' 음성은 네온 간판 쪽(설정의 수업 종·음성 안내)이 이미 해요 — 여기서는 소리를 더 내지 않아요.
 *   · 점검: 주소 뒤에 ?time=09:42&date=2026-12-02 (지금 시각 흉내) · ?recess=card|banner|off (이번에만 모양/끄기) · ?recess_subject=1 (다음 과목 보이기)
 * 설정(설정 메뉴 · 이 기기에만): 쉬는 시간 안내창 켜기/끄기(기본 켜짐) · 큰 창/작은 배너 · 다음 과목 보이기(기본 끔)
 * 사용 기록: jm-usage { type:'popup', detail:'recess_card|recess_banner' } · { type:'btn', detail:'recess_close' }
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.recess) || {};
  var LS = 'jm-weather.recess', DONE = 'jm-weather.recess.done';
  var Q = new URLSearchParams(location.search);
  var PHRASES = C.phrases || ['물을 마셔요', '화장실에 다녀와요', '기지개를 쭉 펴요', '다음 수업을 준비해요'];

  var el = null, mode = '', curId = '', shownLogged = '', tickT = 0, slowT = 0, lastInfo = null;

  // ----- 설정(기기별) -----
  function load() {
    var d = { on: C.enabled !== false, style: C.style === 'banner' ? 'banner' : 'card', subject: !!C.showSubject };
    try { var j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j) { if (typeof j.on === 'boolean') d.on = j.on; if (j.style === 'card' || j.style === 'banner') d.style = j.style; if (typeof j.subject === 'boolean') d.subject = j.subject; } } catch (e) {}
    var q = Q.get('recess');
    if (q === 'off') d.on = false; else if (q === 'card' || q === 'banner') { d.on = true; d.style = q; }
    if (Q.get('recess_subject') === '1') d.subject = true;
    return d;
  }
  var P = load();
  function save() { try { localStorage.setItem(LS, JSON.stringify({ v: 1, on: P.on, style: P.style, subject: P.subject })); } catch (e) {} }

  // ----- 도우미 -----
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function now() { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); }
  function course() { try { return global.Notices ? Notices.view().course : ((global.WEATHER_CONFIG.notices || {}).course || '초등'); } catch (e) { return '초등'; } }
  function doneGet() { try { return localStorage.getItem(DONE) || ''; } catch (e) { return ''; } }
  function doneSet(id) { try { localStorage.setItem(DONE, id); } catch (e) {} }

  // ----- 지금이 '쉬는 시간'인가? (수업 사이 빈 시간만) -----
  //   → { id, from, to, prev, next, frac, left(초) } 또는 null
  function breakAt(d) {
    if (!global.Bell || !Bell.table) return null;
    try { if (global.JMBoard && JMBoard.offDay && JMBoard.offDay(d)) return null; } catch (e) {}
    var T = Bell.table(course()), m = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    for (var i = 0; i + 1 < T.length; i++) {
      var a = T[i], b = T[i + 1];
      if (b.from > a.to && m >= a.to && m < b.from) {
        return { id: ymd(d) + ':' + a.to + '-' + b.from, from: a.to, to: b.from, prev: a, next: b, frac: (m - a.to) / (b.from - a.to), left: Math.max(0, Math.round((b.from - m) * 60)) };
      }
    }
    return null;
  }
  // 오늘의 '수업 사이 빈 시간' 목록(쉬는 날은 빈 목록) — 동요 준비 창(js/song-break.js)이 같은 시정표를 그대로 써요
  //   → [{ id, from, to, prev, next }] (분 단위, from=앞 수업 끝 · to=다음 수업 시작)
  function breaksOf(d) {
    var out = [];
    if (!global.Bell || !Bell.table) return out;
    try { if (global.JMBoard && JMBoard.offDay && JMBoard.offDay(d)) return out; } catch (e) {}
    var T = Bell.table(course());
    for (var i = 0; i + 1 < T.length; i++) {
      var a = T[i], b = T[i + 1];
      if (b.from > a.to) out.push({ id: ymd(d) + ':' + a.to + '-' + b.from, from: a.to, to: b.from, prev: a, next: b });
    }
    return out;
  }
  function nextText(n) { // 「2교시 전」
    if (!n) return '';
    if (n.kind === 'lunch') return '점심시간 전';
    if (n.kind === 'leave') return '하교 전';
    if (n.kind === 'arrive') return '조회 전';
    return n.label + ' 전';
  }
  function subjectOf(info, d) { // 다음 수업 과목(시간표를 받아 둔 반만) — 없으면 ''
    if (!P.subject || !info.next || info.next.kind !== 'class') return '';
    try {
      var d2 = new Date(d.getTime()); d2.setHours(Math.floor(info.next.from / 60), info.next.from % 60 + 1, 0, 0);
      var r = global.JMTT && JMTT.nowRow ? JMTT.nowRow(d2) : null;
      return r && r.row && r.row.kind === 'class' && r.row.subject ? r.row.subject : '';
    } catch (e) { return ''; }
  }
  function mmss(sec) { var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + pad(s); }

  // ----- 다른 창이 열려 있나? (열려 있으면 배너만) -----
  function busy() {
    try {
      if (document.body.classList.contains('adm-open')) return true;
      if (global.JMBoard && JMBoard.modalName && JMBoard.modalName()) return true;
      if (document.querySelector('.jmof, .jmwq, .evt-v, .vid-ov, .sg-ov:not([hidden]), #evtcast.ec-on .ec-blocked')) return true;
      if (document.querySelector('#evtcast.ec-on')) return true; // 행사 안내판이 세워져 있으면 쉬는 시간 안내는 작은 배너로
      var s = $('sndMenu'); if (s && !s.hidden) return true;
      var b = $('bar'); if (b && b.classList.contains('open')) return true;
      var h = $('hours'); if (h && h.classList.contains('open')) return true;
    } catch (e) {}
    return false;
  }

  // ----- 그리기 -----
  var CLOCK = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 8.5V13l3 2"/><path d="M5 4.5 3 6.5M19 4.5l2 2"/></svg>';
  function mascot() { return global.JMBoard && JMBoard.mascotImg ? (JMBoard.bubbleImg ? JMBoard.bubbleImg() : JMBoard.mascotImg()) : 'img/mascot/mascot_idle.png'; }
  function ensure() {
    if (el) return el;
    var host = $('ui') || document.body;
    el = document.createElement('button'); el.type = 'button'; el.id = 'recess'; el.hidden = true;
    el.setAttribute('aria-live', 'off');
    el.addEventListener('click', function () { dismiss(true); });
    host.appendChild(el);
    return el;
  }
  function phrase(info) { return PHRASES[Math.floor(Date.now() / 10000) % PHRASES.length]; }
  function build(info, d, m) {
    var nx = nextText(info.next), sub = subjectOf(info, d);
    el.className = 'rc-' + m;
    el.setAttribute('aria-label', '쉬는 시간. ' + nx + '. 누르면 닫혀요');
    if (m === 'banner') {
      el.innerHTML = '<span class="rc-ic">' + CLOCK + '</span><b class="rc-t">쉬는 시간</b><span class="rc-n">' + esc(nx) + '</span><span class="rc-cd" data-cd></span><i class="rc-pg"><u data-pg></u></i>';
    } else {
      el.innerHTML =
        '<span class="rc-mas"><span class="rc-bub" data-bub></span><img class="rc-img" src="' + esc(mascot()) + '" alt=""></span>' +
        '<span class="rc-main">' +
        '<span class="rc-head"><b class="rc-t">쉬는 시간</b><span class="rc-n">' + esc(nx) + '</span></span>' +
        '<span class="rc-row"><small>수업 시작까지</small><b class="rc-cd" data-cd></b></span>' +
        '<i class="rc-pg"><u data-pg></u></i>' +
        (sub ? '<span class="rc-sub">다음: <b>' + esc(sub) + '</b></span>' : '') +
        '</span><span class="rc-x">누르면 닫혀요</span>';
    }
    el.dataset.sub = sub;
  }
  function paint(info) {
    var cd = el.querySelector('[data-cd]'), pg = el.querySelector('[data-pg]'), bub = el.querySelector('[data-bub]');
    if (cd) cd.textContent = mmss(info.left);
    if (pg) pg.style.width = Math.max(2, Math.min(100, Math.round(info.frac * 100))) + '%';
    if (bub) { var t = phrase(info); if (bub.textContent !== t) bub.textContent = t; }
  }

  function show(info) {
    var d = now(), want = (P.style === 'banner' || busy()) ? 'banner' : 'card';
    ensure();
    var newBreak = curId !== info.id, subNow = P.subject ? subjectOf(info, d) : '';
    if (el.hidden || mode !== want || newBreak || (el.dataset.sub || '') !== subNow) {
      build(info, d, want); mode = want; curId = info.id;
      if (el.hidden) { el.hidden = false; void el.offsetWidth; el.classList.add('in'); } else el.classList.add('in');
      var key = info.id + ':' + want;
      if (shownLogged !== key) { shownLogged = key; log('popup', 'recess_' + want); }
    }
    paint(info);
    if (want === 'card') { slotNow = ''; setPos('', ''); } else place();
    if (!tickT) tickT = setInterval(function () { update(); }, 1000);
  }
  function hide() {
    if (tickT) { clearInterval(tickT); tickT = 0; }
    if (!el || el.hidden) { mode = ''; curId = ''; return; }
    var e = el; mode = ''; curId = '';
    e.classList.remove('in'); e.classList.add('out');
    setTimeout(function () { if (!mode) { e.hidden = true; e.classList.remove('out'); } }, 320);
  }
  function dismiss(user) {
    if (user && lastInfo) doneSet(lastInfo.id);
    if (user) log('btn', 'recess_close');
    hide();
  }

  // ----- 배너 자리 -----
  var COVER = 'button, a, input, select, textarea, label, img, svg, canvas, video, iframe, [role="button"], [role="tab"], .wxg', slotNow = '';
  function winOpen() {   // 화면을 덮는 창(js/fx-lite.js 가 창이 열리면 html 에 bg-rest 를 붙여요)
    try { var c = document.documentElement.classList; return c.contains('bg-rest') || c.contains('sf-on') || !!(global.JMBoard && JMBoard.modalName && JMBoard.modalName()); } catch (e) { return false; }
  }
  // .wxg = 날씨 창의 그림 장면(누름을 받지 않는 그림이라 img·svg 로는 안 잡혀요)
  function covers(e) {   // 이 자리에 창의 내용(글·그림·단추)이 있나
    if (!e || e === document.body || e === document.documentElement) return false;
    if (e.closest(COVER)) return true;
    for (var n = e.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    return false;
  }
  function freeAt(x, y, w, h) {   // 화면 px. 촘촘히 짚어 봐요(8px 여유)
    var nx = Math.max(6, Math.ceil(w / 24)), ny = Math.max(3, Math.ceil(h / 14)), i, j;
    for (i = 0; i <= nx; i++) for (j = 0; j <= ny; j++) {
      var l = document.elementsFromPoint(Math.max(1, Math.min(innerWidth - 2, x - 6 + (w + 12) * i / nx)), Math.max(1, Math.min(innerHeight - 2, y - 6 + (h + 12) * j / ny)));
      if (covers(l[0] === el || el.contains(l[0]) ? l.filter(function (e) { return e !== el && !el.contains(e); })[0] : l[0])) return false;
    }
    return true;
  }
  function setPos(l, t) { el.style.left = l; el.style.top = t; }
  function place() {
    if (!el || el.hidden || mode !== 'banner') return;
    if (!winOpen()) { if (slotNow) { slotNow = ''; setPos('', ''); el.classList.remove('rc-mini', 'rc-tuck'); } return; }
    var host = el.offsetParent; if (!host) return;
    var H = host.getBoundingClientRect(), k = H.width / host.offsetWidth; if (!(k > 0)) return;
    var L = Math.max(0, H.left), T = Math.max(0, H.top), R = Math.min(innerWidth, H.right), B = Math.min(innerHeight, H.bottom), g = 12 * k;
    var NAMES = ['nr', 'nl', 'bottom', 'bl', 'br', 'tl', 'tr', 'top'];   // nr·nl = 아래 가운데 「닫기」(js/modal-safe.js, 폭 260) 오른쪽·왼쪽
    for (var m = 0; m < 2; m++) {
      el.classList.toggle('rc-mini', m === 1);
      var w = el.offsetWidth * k, h = el.offsetHeight * k; if (w + 2 * g > R - L) continue;
      var cx = (L + R) / 2 - w / 2, lx = L + g, rx = R - g - w, ty = T + g, by = B - g - h;
      var P2 = { nr: [Math.min(rx, (L + R) / 2 + 160 * k), by], nl: [Math.max(lx, (L + R) / 2 - 160 * k - w), by], top: [cx, ty], bottom: [cx, by], tl: [lx, ty], tr: [rx, ty], bl: [lx, by], br: [rx, by] };
      var order = slotNow && slotNow.split(':')[1] === String(m) ? [slotNow.split(':')[0]].concat(NAMES) : NAMES;   // 있던 자리가 비어 있으면 그대로(이리저리 옮겨 다니지 않게)
      for (var i = 0; i < order.length; i++) { var p = P2[order[i]]; if (!freeAt(p[0], p[1], w, h)) continue;
        slotNow = order[i] + ':' + m; el.classList.remove('rc-tuck'); setPos(((p[0] + w / 2 - H.left) / k) + 'px', ((p[1] - H.top) / k) + 'px'); return; }
    }
    slotNow = 'none:2'; el.classList.add('rc-tuck');
  }
  var placeT = 0;
  function placeSoon() {   // 창이 열리거나 닫히거나 속이 바뀌면 곧바로, 그리고 열리는 움직임이 끝난 뒤 한 번 더
    if (!el || el.hidden) return;
    if (mode && (mode === 'card') === (P.style !== 'banner' && busy())) update(); else place();
    clearTimeout(placeT); placeT = setTimeout(place, 420);
  }
  function watchWin() {
    if (!global.MutationObserver) return;
    var q = 0, soon = function () { if (!q) q = requestAnimationFrame(function () { q = 0; placeSoon(); }); }, mo = new MutationObserver(soon), m = $('modal'), b = $('modalBox');
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    if (m) mo.observe(m, { attributes: true, attributeFilter: ['hidden'] });
    if (b) mo.observe(b, { childList: true, subtree: true });
    global.addEventListener('resize', soon);
  }

  // ----- 판단 -----
  function isOn() { return global.JMCtl ? JMCtl.on('recess', P.on) : P.on; } // 폰 관리자 앱이 정했으면 그 값(js/remote-ctl.js), 아니면 이 기기 설정
  function update() {
    if (document.hidden) return;
    var info = isOn() ? breakAt(now()) : null; lastInfo = info;
    if (!info || doneGet() === info.id) { hide(); return; }
    show(info);
  }

  // ----- 설정 메뉴 -----
  function bindMenu() {
    var on = $('rcRow'), subj = $('rcSubRow'), seg = $('rcStyle');
    function paintMenu() {
      if (on) { on.classList.toggle('on', P.on); on.setAttribute('aria-checked', P.on ? 'true' : 'false'); if (global.JMCtl) JMCtl.mark(on, 'recess'); }
      if (subj) { subj.classList.toggle('on', P.subject); subj.setAttribute('aria-checked', P.subject ? 'true' : 'false'); }
      if (seg) [].forEach.call(seg.querySelectorAll('[data-rc]'), function (b) { var a = b.dataset.rc === P.style; b.setAttribute('aria-checked', a ? 'true' : 'false'); b.classList.toggle('on', a); });
    }
    if (on) on.addEventListener('click', function () { if (on.disabled) return; P.on = !P.on; save(); paintMenu(); if (!P.on) { dismiss(false); } else { mode = ''; update(); } });
    if (subj) subj.addEventListener('click', function () { P.subject = !P.subject; save(); paintMenu(); update(); });
    if (seg) seg.addEventListener('click', function (e) { var b = e.target.closest('[data-rc]'); if (!b) return; P.style = b.dataset.rc === 'banner' ? 'banner' : 'card'; save(); paintMenu(); mode = ''; update(); });
    paintMenu(); paintMenu2 = paintMenu;
  }
  var paintMenu2 = function () {};

  function init() {
    bindMenu(); watchWin();
    document.addEventListener('jm-bell', function () { update(); });         // 네온 간판이 시정표에 맞춰 바뀔 때(정각)
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
    global.addEventListener('focus', update);
    global.addEventListener('jm-ctl-change', function () { paintMenu2(); mode = ''; update(); }); // 폰 관리자 앱이 켜기/끄기를 바꾸면 바로
    slowT = setInterval(function () { if (!tickT) update(); }, 10000);      // 빠뜨린 신호 보충(가벼움)
    setTimeout(update, 1200);                                              // 쉬는 시간 한가운데에 켜져도 바로
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  global.JMRecess = {
    update: update, dismiss: function () { dismiss(true); }, breakAt: breakAt, breaksOf: breaksOf,
    reset: function () { try { localStorage.removeItem(DONE); } catch (e) {} mode = ''; curId = ''; update(); },
    prefs: function () { return { on: P.on, style: P.style, subject: P.subject }; }
  };
})(window);
