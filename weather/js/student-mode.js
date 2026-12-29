/* student-mode.js — 「학생 모드」: 창마다 처음에 큰 그림 카드 3~4장만 보여 줘요 · 정문학교 상황판
 *
 * 왜: 한 화면에 누를 수 있는 것이 너무 많아요(달력 50개쯤 · 에이랩·학습지 25개쯤). 학생에게 알맞은 선택지는 2~4개예요.
 * 무엇: 달력 · 날씨 · 하루 일과 · 학습지 · 에이랩 창이 열리면 큰 카드 3~4장 + 「선생님 메뉴 더 보기」만 보여요.
 *   · 카드는 새 기능이 아니에요. 창 안에 이미 있는 단추를 대신 눌러 주거나(그림·이름도 그 단추 것), 창의 한 부분만 남겨 보여 줘요(지금 날씨 · 이번 달 달력 · 하루 보기).
 *   · 창 쪽 파일은 건드리지 않아요: 창이 그려진 것을 지켜보다가(MutationObserver, 화면에 그려지기 전) 카드 판(.sm-root)을 끼우고 나머지는 css/student-mode.css 가 숨겨요.
 *   · 보기 셋: cards(카드) → focus(한 부분만) · full(선생님 메뉴 = 지금의 전체 화면). 「◀ 뒤로」(js/back-nav.js)를 누르면 카드로, 창을 닫으면 다음에 다시 카드부터.
 *   · 학교 프로필에서 꺼진 기능(JMSchool.has)·지금 못 여는 활동의 카드는 빠지고 다음 차례 카드가 채워요(아래 *_ORDER).
 *   · 급식·시간표·미세먼지·옷차림 창은 이미 단순해서 그대로예요.
 *   · 전체 메뉴 바: 통계·앱 설치·출처·안내 멘트·관리는 「선생님 메뉴」 단추 뒤로. 거기에 「학생 모드 끄기」도 있어요.
 * 켜고 끄기: 설정 「화면」 → 「학생 모드」(기본 꺼짐, 이 기기에만 저장 jm-weather.student = '1').
 *   끄는 길 셋: 위 가운데 「학생 모드」 표시 · 바의 「선생님 메뉴」 → 「학생 모드 끄기」 · 설정. 비상용 주소: ?student=off (저장하지 않아요, ?student=on 은 미리 보기)
 *   꺼져 있으면 아무것도 지켜보지 않고, 설정 창의 한 줄 말고는 화면에 아무것도 더하지 않아요.
 * API: JMStudentMode.on() · set(true|false) · view(kind) · show(kind, 'cards'|'focus'|'full')
 */
(function (global) {
  'use strict';
  var doc = global.document; if (!doc) return;
  var KEY = 'jm-weather.student', MAX = 4;
  var row = null, tag = null, ask = null, mo = null, askT = 0, backReg = false, active = false;
  var V = {};       // 열려 있는 창의 보기 { calendar: 'cards' | 'focus' | 'full', … } — 닫히면 지워요
  var ROOT = {};    // 창마다 카드 판 요소(창이 다시 그려져도 같은 요소를 다시 끼워요)
  var CARDS = {};   // 지금 보이는 카드(누르면 run)

  function $(id) { return doc.getElementById(id); }
  function B() { return global.JMBoard || {}; }
  function A() { return B().act || {}; }
  var esc = window.JMUtil.esc;   // 공용 함수(js/util.js)
  function txt(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function src(el) { return el ? el.getAttribute('src') || '' : ''; }
  function click(el) { if (el) el.click(); }
  function has(f) { try { return !global.JMSchool || !JMSchool.has || JMSchool.has(f) !== false; } catch (e) { return true; } }
  function icon(p) { return B().V ? B().V(p) : p; }
  function forced() { try { var m = /[?&]student=(on|off)(&|$)/.exec(global.location.search); return m ? m[1] : ''; } catch (e) { return ''; } }
  function wantOn() { var f = forced(); if (f) return f === 'on'; try { return global.localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }

  // ───────── 어느 창이 열려 있나 ─────────
  function box() { return $('modalBox'); }
  function modalKind() {      // 카드로 바꿀 창이 다 그려졌을 때만 이름을 돌려줘요
    var m = $('modal'), b = box(); if (!m || !b || m.hidden) return '';
    var n = B().modalName ? B().modalName() : '';
    if (n === 'detail') return b.querySelector('.wxg-hero, .wxt') ? 'weather' : '';
    if (n === 'calendar') return b.querySelector('.cb-head') ? 'calendar' : '';
    if (n === 'dayschedule') return b.querySelector('.dsc-cards') ? 'daily' : '';
    if (n === 'bundle') return b.classList.contains('green') ? 'worksheet' : '';   // 학습지 총모음(js/bundle.js 'all')만
    return '';
  }
  function modalOpenAs(k) {   // 다시 그리는 중(불러오는 중 화면)에도 같은 창이면 보기를 잊지 않게
    var m = $('modal'), n = m && !m.hidden && B().modalName ? B().modalName() : '';
    if (k === 'weather') return n === 'detail' || sunAct();
    return n === { calendar: 'calendar', daily: 'dayschedule', worksheet: 'bundle' }[k];
  }
  function sunAct() { try { return JMSunFlow.on() && JMSunFlow.state().view === 'act'; } catch (e) { return false; } }   // 날씨 창에서 활동으로 잠깐 나간 동안
  function gal() { var g = $('galleryOv'); return g && !g.hidden ? g : null; }
  function host(k) { return k === 'gallery' ? $('glBox') : box(); }

  // ───────── 카드 고르기: 창마다 { id, img | art, t, s, run } ─────────
  var WX_ORDER = ['thermo', 'dress', 'quiz', 'dust', 'wind'];
  var WX_FEAT = { dust: 'dust' };
  var WS_ORDER = ['wx_quiz', 'of_dress', 'tray', 'cal_activity', 'tt_act', 'of_act'];
  var WS_FEAT = { wx_quiz: 'weather', of_dress: 'weather', of_act: 'weather', tray: 'tray', cal_activity: 'calendar', tt_act: 'timetable' };
  function toView(k, v) { return function () { show(k, v); }; }
  function ttAct() { return has('timetable') && global.JMTimetable && JMTimetable.openActivity ? function () { if (B().closeModal) B().closeModal(); JMTimetable.openActivity({}); } : null; }
  var MAKE = {
    weather: function (b) {
      var out = [{ id: 'now', img: src(b.querySelector('.wxg-pic img')) || icon('bar/icons/btn_weather.svg'), t: '지금 날씨', s: [txt(b.querySelector('.wxg-temp')), txt(b.querySelector('.wxg-word'))].join(' ').trim(), run: toView('weather', 'focus') }];
      var F = global.JMSunFlow, L = {};
      if (F && F.on && F.on()) F.studyItems().forEach(function (x) { L[x.id] = { id: x.id, img: x.icon, t: x.name, run: function () { F.go(x.id, { from: 'study' }); } }; });
      else if (A().wx) {
        L.quiz = { id: 'quiz', img: icon('bar/icons/btn_weather.svg'), t: '날씨 고르기', run: function () { A().wx('quiz'); } };
        L.dress = { id: 'dress', img: icon('bar/icons/btn_outfit.png'), t: '옷 입기', run: function () { A().wx('of_dress'); } };
      }
      WX_ORDER.forEach(function (id) { if (L[id] && has(WX_FEAT[id] || 'weather')) out.push(L[id]); });
      return out;
    },
    calendar: function (b) {
      var out = [], f = b.querySelector('.cb-f-activity'), d = B().now ? B().now() : new Date();
      if (f) out.push({ id: 'act', img: src(f.querySelector('img')), t: '오늘 달력 활동', run: function () { if (A().calActivity) A().calActivity(); } });
      out.push({ id: 'month', img: icon('../calendar/img/menu_week.svg'), t: '달력 보기', s: (d.getMonth() + 1) + '월', run: function () { showToday(); show('calendar', 'focus'); } });
      out.push({ id: 'say', art: '<span class="sm-leaf"><i>' + (d.getMonth() + 1) + '월</i><b>' + d.getDate() + '</b></span>', t: '오늘 듣기', s: '일월화수목금토'.charAt(d.getDay()) + '요일', say: 1,
        run: function () { showToday(); click(box().querySelector('[data-a="say"]')); } });
      return out;
    },
    daily: function (b) {
      var out = [], off = !!b.querySelector('.dsc-banner'), now = b.querySelector('.dsc-card.now'), next = off ? null : b.querySelector('.dsc-card.later');
      var num = function (c) {   // 반을 고르지 않으면 교시마다 그림이 같아요(연필) → 교시 숫자를 크게, 색은 그 칸의 「N교시」 표 색 그대로
        var m = /^(\d+)교시$/.exec(txt(c.querySelector('.dsc-nm'))), n = c.querySelector('.dsc-no');
        return m ? '<span class="sm-num" style="' + esc(n && n.getAttribute('style')) + '">' + m[1] + '</span>' : '';
      };
      var one = function (id, c, t) { return { id: id, img: src(c.querySelector('.dsc-ic')), art: num(c), t: t, s: txt(c.querySelector('.dsc-nm')), say: 1, run: function () { click(box().querySelector('.dsc-card[data-i="' + c.getAttribute('data-i') + '"]')); } }; };
      if (now) out.push(one('now', now, '지금'));
      if (next) out.push(one('next', next, '다음'));
      out.push({ id: 'day', img: icon('bar/icons/btn_daily.png'), t: '하루 보기', run: toView('daily', 'focus') });
      var act = ttAct(); if (act) out.push({ id: 'ttact', img: icon('bar/icons/btn_timetable.png'), t: '시간표 활동', run: act });
      return out;
    },
    worksheet: function (b) {
      var out = [];
      WS_ORDER.forEach(function (id) {
        var c = b.querySelector('[data-bun="' + id + '"], [data-bun-wrap="' + id + '"]'); if (!c || !has(WS_FEAT[id])) return;
        var run = id === 'cal_activity' ? function () { A().calActivity(); } : id === 'tt_act' ? ttAct() : function () { click(box().querySelector('[data-bun="' + id + '"]')); };
        if (run) out.push({ id: id, img: src(c.querySelector('img')), t: txt(c.querySelector('.bun-tx b')), run: run });
      });
      return out;
    },
    gallery: function (g) {   // 전시관 차례(최근에 올라온 것 먼저)의 앞 3개
      var out = [], l = [].slice.call(g.querySelectorAll('.gl-card')).sort(function (x, y) { return (+x.getAttribute('data-n') || 0) - (+y.getAttribute('data-n') || 0); }), i;
      for (i = 0; i < l.length && out.length < 3; i++) (function (c) {
        var art = c.querySelector('.gl-art'), id = c.getAttribute('data-id');
        out.push({ id: id, art: art ? art.outerHTML : '', t: txt(c.querySelector('b')), run: function () {
          var n = g.querySelectorAll('.gl-card'), j; for (j = 0; j < n.length; j++) if (n[j].getAttribute('data-id') === id) { n[j].click(); return; }
        } });
      })(l[i]);
      return out;
    }
  };
  function showToday() { var b = box(); if (b && !b.querySelector('.cb-dh i')) click(b.querySelector('[data-a="today"]')); }   // 다른 날을 골라 둔 채면 오늘로

  // ───────── 카드 판 그리기 ─────────
  function paint(k, h) {
    var list = MAKE[k](h).slice(0, MAX), r = ROOT[k];
    CARDS[k] = list;
    if (!r) {
      r = ROOT[k] = doc.createElement('div'); r.className = 'sm-root';
      r.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button') : null; if (!b || !r.contains(b)) return;
        e.stopPropagation(); if (B().chime) B().chime();
        if (b.hasAttribute('data-sm-more')) { show(k, 'full'); return; }
        var id = b.getAttribute('data-sm'), c = (CARDS[k] || []).filter(function (x) { return x.id === id; })[0]; if (!c) return;
        if (c.say) { b.classList.remove('said'); void b.offsetWidth; b.classList.add('said'); }
        c.run();
      });
    }
    var html = '<div class="sm-grid n' + list.length + '">' + list.map(function (c) {
      return '<button type="button" class="sm-card" data-sm="' + esc(c.id) + '"><span class="sm-pic">' + (c.art || '<img src="' + esc(c.img) + '" alt="">') + '</span><b>' + esc(c.t) + '</b>' + (c.s ? '<span class="sm-sub">' + esc(c.s) + '</span>' : '') + (c.say ? '<i class="sm-ear" aria-hidden="true">🔊</i>' : '') + '</button>';
    }).join('') + '</div><button type="button" class="sm-more" data-sm-more="1">선생님 메뉴 더 보기</button>';
    if (r._h !== html) { r._h = html; r.innerHTML = html; }
    if (r.parentNode !== h) h.appendChild(r);
  }
  function cls(el, want) { ['sm-cards', 'sm-focus', 'sm-full'].forEach(function (c) { var on = c === want; if (el.classList.contains(c) !== on) el.classList.toggle(c, on); }); }
  function clean(k) { var r = ROOT[k]; if (r && r.parentNode) r.parentNode.removeChild(r); var h = host(k); if (h) cls(h, ''); }

  function scan() {
    if (!active) return;
    var mk = modalKind(), g = gal(), k;
    for (k in V) if (k === 'gallery' ? !g : !modalOpenAs(k)) { delete V[k]; clean(k); }
    if (mk) {
      if (!V[mk]) { var w = box().querySelector('.wxt'), t = w && w.getAttribute('data-tab'); V[mk] = mk === 'weather' && ((t && t !== 'now') || sunTab() !== 'now') ? 'full' : 'cards'; }   // 다른 곳에서 「시간별」 등을 콕 집어 열었으면 그대로
      put(mk);
    }
    if (g) {
      var cards = g.querySelector('.gl-card') && !g.querySelector('.gl-detail');
      if (!V.gallery) V.gallery = 'cards';
      if (V.gallery === 'cards' && !cards) clean('gallery'); else put('gallery');      // 상세 화면·불러오는 중·준비 중 안내는 그대로
    }
    var hv = doc.documentElement, wv = !sunAct() && V.weather || ''; if ((hv.getAttribute('data-sm-wx') || '') !== wv) hv.setAttribute('data-sm-wx', wv);   // 날씨 틀의 위쪽 바(.sf-bar)는 창 밖에 있어서 html 에 표시해 둬요
    regBack(); barFix();
  }
  function sunTab() { try { return JMSunFlow.on() && JMSunFlow.state().tab || 'now'; } catch (e) { return 'now'; } }
  function put(k) {
    var h = host(k), v = V[k]; if (!h) return;
    if (v === 'cards') paint(k, h);
    cls(h, 'sm-' + v);
    if (h.getAttribute('data-sm-k') !== k) h.setAttribute('data-sm-k', k);
  }
  function show(k, v) {
    if (!active || !V[k]) return;
    V[k] = v; scan();
    var h = host(k); if (h) { h.scrollTop = 0; try { var f = v === 'cards' ? h.querySelector('.sm-card') : null; if (f) f.focus({ preventScroll: true }); } catch (e) {} }
    try { global.dispatchEvent(new Event('resize')); } catch (e) {}      // 감춰져 있던 부분의 자리(「지금」 표시 등)를 다시 재요
  }

  // ───────── 「◀ 뒤로」: 한 부분·전체 화면 → 카드 (공용 규칙 js/back-nav.js 에 알려 주기만 해요) ─────────
  function subOpen() {        // 카드로 돌아갈 수 있는 창
    var k = V.gallery ? 'gallery' : modalKind(); if (!k || !V[k] || V[k] === 'cards') return null;
    return { k: k, el: k === 'gallery' ? gal() : $('modal') };
  }
  function regBack() {
    if (backReg || !global.JMBack || !JMBack.register) return; backReg = true;
    JMBack.register({
      root: function () { var s = active && subOpen(); return s ? s.el : null; },
      up: function (el) {
        var s = subOpen(), U = JMBack._sel && JMBack._sel.UP || [], i, l, j; if (!s) return null;
        for (i = 0; i < U.length; i++) { l = el.querySelectorAll(U[i]); for (j = 0; j < l.length; j++) if (l[j].getClientRects().length) return null; }   // 창 안의 더 깊은 화면이 먼저
        if (el.querySelector('.gl-tab.on[data-t="upload"]')) return null;
        return function () { show(s.k, 'cards'); };
      }
    });
  }

  // ───────── 전체 메뉴 바: 선생님 것은 「선생님 메뉴」 뒤로 ─────────
  var TI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  function barBtn(id, svg, name, fn) {
    var b = doc.createElement('button'); b.type = 'button'; b.className = 'bar-btn sm-bar'; b.setAttribute('data-id', id); b.innerHTML = TI + svg + '</svg><span>' + name + '</span>';
    b.addEventListener('click', fn); return b;
  }
  function barFix() {
    var bb = $('barBtns'), bar = $('bar'); if (!bb || !bar) return;
    if (!bb.querySelector('.sm-bar') && bb.querySelector('.bar-btn')) {
      bb.appendChild(barBtn('btn_sm_teacher', '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"/>', '선생님 메뉴', function () { bar.classList.add('sm-teach'); }));
      bb.insertBefore(barBtn('btn_sm_back', '<path d="M15 5l-7 7 7 7"/>', '학생 메뉴', function () { bar.classList.remove('sm-teach'); }), bb.firstChild);
      bb.appendChild(barBtn('btn_sm_off', '<path d="M12 3v9"/><path d="M6.5 6.8a8 8 0 1 0 11 0"/>', '학생 모드 끄기', function () { set(false); }));
    }
    if (!bar.classList.contains('open') && bar.classList.contains('sm-teach')) bar.classList.remove('sm-teach');   // 바를 닫으면 다시 학생 메뉴
  }

  // ───────── 켜져 있다는 표시 + 끄기 물음 ─────────
  function askOpen(on) { clearTimeout(askT); ask.hidden = !on; tag.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) { askT = setTimeout(function () { askOpen(false); }, 15000); ask.querySelector('[data-v="keep"]').focus({ preventScroll: true }); } }
  function buildTag() {
    if (tag) return;
    tag = doc.createElement('button'); tag.type = 'button'; tag.id = 'smTag'; tag.className = 'sm-tag'; tag.setAttribute('data-no-shot', ''); tag.setAttribute('aria-label', '학생 모드가 켜져 있어요 — 누르면 끌 수 있어요'); tag.setAttribute('aria-expanded', 'false');
    tag.textContent = '🙂 학생 모드';
    ask = doc.createElement('div'); ask.className = 'sm-ask'; ask.hidden = true; ask.setAttribute('role', 'dialog'); ask.setAttribute('aria-label', '학생 모드 끄기'); ask.setAttribute('data-no-shot', '');
    ask.innerHTML = '<p>학생 모드를 끌까요?</p><button type="button" data-v="off">끄기</button><button type="button" data-v="keep">계속 쓰기</button>';
    tag.addEventListener('click', function () { askOpen(ask.hidden); });
    ask.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; askOpen(false); if (b.getAttribute('data-v') === 'off') set(false); });
    ask.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); askOpen(false); tag.focus({ preventScroll: true }); } });
  }

  function renderRow() { if (!row) return; var on = wantOn(); row.classList.toggle('on', on); row.setAttribute('aria-checked', on ? 'true' : 'false'); }
  function apply() {
    var on = wantOn(), ui = $('ui'); renderRow();
    if (!ui || on === active) return;
    active = on; doc.documentElement.classList.toggle('jm-student', on);
    if (on) {
      buildTag(); ui.appendChild(tag); ui.appendChild(ask);
      mo = new MutationObserver(scan);
      mo.observe(ui, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'data-tab'] });
      scan();
    } else {                   // 더한 것을 모두 치워서 켜기 전과 똑같은 화면으로
      if (mo) mo.disconnect(); mo = null;
      Object.keys(ROOT).forEach(clean); V = {};
      var l = doc.querySelectorAll('.sm-bar'), i; for (i = 0; i < l.length; i++) l[i].parentNode.removeChild(l[i]);
      if ($('bar')) $('bar').classList.remove('sm-teach');
      doc.documentElement.removeAttribute('data-sm-wx');
      [tag, ask].forEach(function (e) { if (e && e.parentNode) e.parentNode.removeChild(e); });
    }
  }
  function set(on) {
    try { global.localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
    if (forced() && (forced() === 'on') !== on) { try { global.history.replaceState(global.history.state, '', global.location.href.replace(/([?&])student=(on|off)(&|$)/, '$1').replace(/[?&]$/, '')); } catch (e) {} }   // 주소로 켠 미리 보기도 꺼지게
    apply();
  }
  function init() {
    row = $('smRow'); if (row) row.addEventListener('click', function () { set(!wantOn()); });
    apply();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();

  global.JMStudentMode = { on: wantOn, set: set, show: show, view: function (k) { return V[k] || ''; } };
})(window);
