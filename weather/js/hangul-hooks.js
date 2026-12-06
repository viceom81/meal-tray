/*
 * hangul-hooks.js — 「글자 짝꿍」을 상황판 곳곳에 심는 연결 한 곳 · 서울정문학교 정문학교 상황판 (B팀)
 * ------------------------------------------------------------------
 * 각 화면을 고치지 않고, 화면이 열리는 것을 보고(MutationObserver) 작은 「가+」 단추·작은 위젯을 붙여요. 화면 하나에 하나만.
 *   상황판(/weather/): 공용 창(#modal)이 열릴 때 JMBoard.modalName() 으로 어느 창인지 보고 창 제목 옆에 붙여요(표 SPOTS).
 *     달력 큰 창만 오른쪽 「고른 날」 칸에 작은 위젯(mount: 그날 요일 낱말) — 위젯이 없으면 단추로.
 *   급식판 차리기(/tray/): 다 차린 뒤 칭찬 화면(#done) 단추 줄에 「가+」 하나(오늘 급식 낱말).
 * 켜기·끄기: config.js 의 hangulHooks: false 면 아무것도 안 붙이고, 하루 열기 「글자 만들기」 칸 등록·기본 칸 추가도 안 해요. 시험: 주소 ?hangulhooks=off
 * A팀 약속 API(JMHangulFlip.button·mount·이름으로 열기)가 아직 없으면 단추를 붙이지 않아요(숨김). 하루 열기 칸은 낱말 배열을 직접 넘겨 열어요.
 * 위치·까닭 표: docs/hangul-placement.md
 *
 * 공개: JMHangulHooks = { on(), openWords(name, opt), seedDaySlots(TSL), scan(), SPOTS }
 */
(function (global) {
  'use strict';
  var doc = global.document;
  var Dm = function () { return global.JMHangulDomains || null; };
  var F = function () { return global.JMHangulFlip || null; };

  function on() {
    try { if (/[?&]hangulhooks=(off|0)(&|$)/.test(global.location.search)) return false; } catch (e) {}
    var c = global.WEATHER_CONFIG; return !(c && c.hangulHooks === false);
  }
  function ready() { var d = Dm(); return !!(d && d.install && d.install()); } // A팀 API + 공급자 등록까지
  function usage(detail) { try { doc.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'btn', detail: 'hangul_' + detail } })); } catch (e) {} }
  function snd() { // 상황판 안이면 상황판 목소리·소리 설정을 그대로(급식판 앱 안에서는 글자 짝꿍 기본 소리)
    var B = global.JMBoard, o = {};
    if (B && typeof B.speak === 'function') o.speak = function (t) { B.speak(t); };
    if (B && typeof B.chime === 'function') o.chime = function () { B.chime(); };
    return o;
  }
  function title(name) { var d = Dm(); return (d && d.TITLES && d.TITLES[name]) || '글자 만들기'; }

  /** 공급자 이름으로 글자 짝꿍 열기(하루 열기 칸·단추가 써요). 새 API 면 이름 그대로, 예전 API 면 낱말 글 배열로 넘겨요. */
  function openWords(name, opt) {
    opt = opt || {}; var f = F(); if (!f || typeof f.open !== 'function') return false;
    usage('open_' + name);
    if (ready()) { f.open(doc.body, Object.assign({ words: name, source: name, title: opt.title || title(name), startWord: opt.startWord }, snd())); return true; }
    var d = Dm(); if (!d) { f.open(doc.body, {}); return true; }
    d.words(name).then(function (list) {
      var L = global.JMHangulLogic, ws = list.map(function (x) { return x.word; }).filter(function (w) { return !L || !L.wordOk || L.wordOk(w); });
      f.open(doc.body, ws.length ? { words: ws } : {});
    });
    return true;
  }

  // ───────── 하루 열기: 「급식 전」 기본 칸에 「급식 글자 만들기」 ─────────
  // dayopen.js 의 시간대 기본 묶음(TSL)을 받아 고쳐요. 기본 묶음은 처음 보는 반에만 한 번 만들어지므로(seedTs), 이미 저장된 묶음은 하나도 안 바뀌어요.
  function seedDaySlots(TSL) {
    if (!on() || !Array.isArray(TSL)) return;
    TSL.forEach(function (t) {
      if (!t || t.k !== 'lunch' || !Array.isArray(t.slots) || t.slots.indexOf('hangul-meal') >= 0) return;
      var i = t.slots.indexOf('tray'); t.slots.splice(i >= 0 ? i + 1 : t.slots.length, 0, 'hangul-meal');
    });
  }

  // ───────── 상황판 공용 창 ─────────
  // name = JMBoard.modalName() · p = 공급자 · how = 'button' | 'mount' · label = 단추 글
  var SPOTS = {
    detail: { p: 'weather', label: '날씨 글자', key: 'weather' },
    outfit: { p: 'outfit', label: '옷 글자', key: 'outfit' },
    dust: { p: 'dust', label: '공기 글자', key: 'dust' },
    calendar: { p: 'day', label: '요일 글자', key: 'calendar', how: 'mount' },
    timetable: { p: 'subject', label: '과목 글자', key: 'timetable' },
    dayschedule: { p: 'subject', label: '과목 글자', key: 'daily' },
    classplate: { p: 'school', label: '학교 글자', key: 'classplate' },
    todayboard: { p: 'season', label: '오늘 글자', key: 'todayboard' }
  };
  function offList() { var c = global.WEATHER_CONFIG && WEATHER_CONFIG.hangulHooksOff; return Array.isArray(c) ? c : []; }
  var HEAD = '.m-head, .cb-head, .tt-head, .dsc-head', ANCHOR = '.m-title, .cb-nav, .tt-title, .dsc-title';
  var mounted = null; // { el, w } 달력 위젯

  function style() {
    if (doc.getElementById('hh-style')) return;
    var s = doc.createElement('style'); s.id = 'hh-style';
    s.textContent = '.hh-slot{display:inline-flex;align-items:center;flex:none;margin:0 4px;vertical-align:middle}.hh-slot:empty{display:none}' +
      '.hh-mount{display:block;flex:none;width:100%;max-width:460px;height:150px;margin:2px 0 4px}.hh-mount:empty{display:none}' + // 위젯은 칸 크기를 그대로 써요(A팀 권장 's' 240×140 이상)
      '#done .row .hh-slot{margin:0}' +
      // 「가+」 크기: 창 안(무대 1920 기준)은 닫기(72)보다 조금 작게 64 · 날씨 틀은 옆 단추와 같은 58 · 급식판 칭찬 화면은 큰 단추와 같은 72 · 작은 화면은 touch-min 의 --jm-need 를 따라요
      '#stage .hh-slot .hfb{width:64px;height:64px;min-width:64px;min-height:64px;font-size:28px}' +
      '@media (max-width:1100px),(max-height:620px){html:not([data-touchmin="off"]) #stage .hh-slot .hfb{min-width:max(64px,var(--jm-need,0px));min-height:max(64px,var(--jm-need,0px));font-size:max(28px,calc(var(--jm-need,0px) * .42))}}' +
      '.sf-bar .hh-slot .hfb{width:58px;height:58px;min-width:58px;min-height:58px;font-size:26px}' +
      '#done .row .hh-slot .hfb{width:72px;height:72px;min-width:72px;min-height:72px;font-size:30px}' +
      'html.hh-flip-open .sf-bar{visibility:hidden!important}'; // 날씨 틀(z 2147482000)이 글자 짝꿍 창(z 2147480900) 위에 뜨지 않게 — 글자 짝꿍이 열린 동안만
    (doc.head || doc.documentElement).appendChild(s);
  }
  function makeButton(host, spot) {
    var f = F(); if (!f || typeof f.button !== 'function') return false;
    try { var r = f.button(host, Object.assign({ provider: spot.p, label: title(spot.p), source: spot.p }, snd())); return !!(r && r.el); } catch (e) { try { console.warn('[글자 짝꿍 연결]', e); } catch (x) {} return false; }
  }
  function slot(cls, spot) { var s = doc.createElement('span'); s.className = cls; s.setAttribute('data-hh', spot.key); s.addEventListener('click', function () { usage(spot.key); }, true); return s; }

  // 날씨 자세히 창은 제목 줄이 창 밖 「날씨 틀」(#sfBar, js/sun-flow.js)이에요 — 그 틀이 날씨 보기(data-view=weather)일 때만 제목 옆에, 공부(퀴즈) 보기면 떼어요
  function sfSlot(spot) {
    var bar = doc.getElementById('sfBar'), cur = bar && bar.querySelector('.hh-slot');
    if (!(spot && bar && !bar.hidden && bar.getAttribute('data-view') === 'weather')) { if (cur) cur.remove(); return false; }
    if (cur) return true;
    var ti = bar.querySelector('.sf-title'); if (!ti) return false;
    var s = slot('hh-slot', spot); ti.parentNode.insertBefore(s, ti.nextSibling);
    if (!makeButton(s, spot) || !s.firstChild) { s.remove(); return false; }
    return true;
  }
  function visible(el) { var r = el && el.getBoundingClientRect(); return !!r && r.width > 1 && r.height > 1; }
  function attachModal() {
    var m = doc.getElementById('modal'), box = doc.getElementById('modalBox');
    var B = global.JMBoard, name = m && !m.hidden && B && B.modalName ? B.modalName() : null, spot = name && SPOTS[name];
    var usable = spot && offList().indexOf(spot.key) < 0 && ready();
    if (sfSlot(usable && name === 'detail' ? spot : null)) return;
    if (!m || !box || m.hidden) { dropMount(); return; }
    if (!usable) return;
    if (spot.how === 'mount' && mountCalendar(box, spot)) return;
    if (box.querySelector('.hh-slot')) return;
    var head = box.querySelector(HEAD); if (!head || !visible(head)) return;
    var anchor = head.querySelector(ANCHOR), s = slot('hh-slot', spot);
    var t1 = anchor && anchor.querySelector('.dsc-t1'); // 하루 일과: 「오늘 하루 일과」 바로 뒤(가운데 위 쉬는 시간 띠·오른쪽 선생님 단추와 떨어지게)
    if (t1) t1.parentNode.insertBefore(s, t1.nextSibling);
    else if (anchor && anchor.matches('.tt-title, .m-title')) anchor.appendChild(s); // 제목 글 바로 뒤(제목 칸이 넓어도 닫기 단추와 떨어지게)
    else if (anchor && anchor.parentNode === head) head.insertBefore(s, anchor.nextSibling);
    else if (anchor) anchor.appendChild(s);
    else head.insertBefore(s, head.querySelector('.m-x') || null);
    if (!makeButton(s, spot) || !s.firstChild) s.remove();
  }
  // 달력: 오른쪽 「고른 날」 칸 제목 아래에 그날 요일 낱말 작은 위젯(누르면 그 낱말 글자 만들기, 크게 열기는 요일·날짜 낱말 목록)
  function dropMount() { if (mounted) { try { mounted.w && mounted.w.destroy && mounted.w.destroy(); } catch (e) {} mounted = null; } }
  function mountCalendar(box, spot) {
    var f = F(), day = box.querySelector('.cb-day'), dh = day && day.querySelector('.cb-dh');
    if (!f || typeof f.mount !== 'function' || !dh) return false;
    var m = /([일월화수목금토])요일/.exec((dh.querySelector('b') || dh).textContent || ''), word = m ? m[1] + '요일' : '';
    if (!word) return false;
    var cur = day.querySelector('.hh-mount');
    if (cur && cur.getAttribute('data-word') === word && mounted && mounted.el === cur) return true;
    dropMount(); if (cur) cur.remove();
    var el = slot('hh-mount', spot); el.setAttribute('data-word', word);
    dh.parentNode.insertBefore(el, dh.nextSibling);
    var w = null;
    try { w = f.mount(el, { item: { id: 'day-' + word, word: word, source: 'day' }, size: 's', openFull: function () { openWords('day', { startWord: word }); } }); } catch (e) { w = null; }
    if (!w || !el.firstChild) { el.remove(); return false; }
    mounted = { el: el, w: w };
    return true;
  }

  // ───────── 급식판 차리기 앱(/tray/) 칭찬 화면 ─────────
  function attachTray() {
    var row = doc.querySelector('#done .row');
    if (!row || row.querySelector('.hh-slot') || offList().indexOf('tray') >= 0 || !ready()) return;
    var spot = { p: 'meal', label: '급식 글자', key: 'tray' }, s = slot('hh-slot', spot);
    row.insertBefore(s, doc.getElementById('doneClose'));
    if (!makeButton(s, spot) || !s.firstChild) s.remove();
  }

  var tick = 0;
  function scan() { tick = 0; if (!on()) return; style(); attachModal(); attachTray(); }
  function soon() { if (!tick) tick = (global.requestAnimationFrame || setTimeout)(scan); }
  function start() {
    if (!on()) return;
    var MO = global.MutationObserver; if (!MO) return;
    var m = doc.getElementById('modal'), box = doc.getElementById('modalBox'), done = doc.getElementById('done');
    var mine = function (n) { n = n && n.nodeType === 1 ? n : n && n.parentNode; return !!(n && n.closest && n.closest('.hh-slot, .hh-mount')); };
    var mo = new MO(function (recs) { for (var i = 0; i < recs.length; i++) if (!mine(recs[i].target) || recs[i].type === 'attributes') { soon(); return; } }); // 우리가 붙인 단추·위젯 안 바뀜은 건너뛰어요
    if (m) mo.observe(m, { attributes: true, attributeFilter: ['hidden'] });
    if (box) mo.observe(box, { childList: true, subtree: true });
    if (done) mo.observe(done, { attributes: true, attributeFilter: ['hidden'] });
    var sfT = 0, sfWatch = function () { var bar = doc.getElementById('sfBar'); if (bar) { mo.observe(bar, { attributes: true, attributeFilter: ['hidden', 'data-view'] }); return; } if (++sfT < 20) setTimeout(sfWatch, 500); }; // 날씨 틀은 처음 열 때 생겨요
    if (m) sfWatch();
    // 글자 짝꿍 창(body 바로 아래 .hf-root)이 열려 있는 동안 html 에 hh-flip-open
    var flipOn = function () { doc.documentElement.classList.toggle('hh-flip-open', !!doc.querySelector('body > .hf-root')); };
    new MO(flipOn).observe(doc.body, { childList: true });
    // A팀 파일이 늦게 바뀌어 들어와도(캐시) 한 번 더 살펴요
    setTimeout(soon, 1500);
    soon();
  }

  global.JMHangulHooks = { on: on, openWords: openWords, seedDaySlots: seedDaySlots, scan: scan, SPOTS: SPOTS };
  if (doc) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start(); }
})(window);
