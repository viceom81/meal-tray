/*
 * flag-kit.js — 특수학급이 있는 학교 전용 공용 도구(학년별 종·저장·소리·한 화면 틀)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js 가 가장 먼저, css/flag-kit.css 와 함께 불러와요(정문은 받지 않아요).
 * 왜 있나요: 특수학급에는 학년이 다른 친구가 함께 있어서, 종(시정표)도 친구마다 달라요.
 *   예) 배봉초 1~3학년 4교시는 12:10, 4~6학년 4교시는 11:30. 그래서 「지금·곧」은 교실이 아니라 친구마다 따로 정해요.
 * 핵심(순수 함수, node 시험 weather/test/flag/flag-kit.test.mjs): JMFlagKit.core
 *   rowsFor(bell, grade, date)  그 학년의 그날 종 시간표   [{ kind, period, s, e }] (분)
 *   stays(rows, periods)        이 교실에 있는 시간 묶음     [{ s, e, ps:[교시] }] (이어진 교시는 하나로, 사이에 점심이 있으면 나눠요)
 *   state(stays, m, soon)       지금 상태                    { k:'here'|'go'|'soon'|'later'|'done'|'none', stay, left }
 * 저장(이 기기에만): jm-weather.flag.lesson = { view:{ guest, calm }, words:[[낱말,뜻]…], split:{…}, goal:{ "방|번호": { d, g, r } } } — 번호만, 이름 없음
 */
(function (G) {
  'use strict';
  var SOON = 5; // 분: 「곧 와요 · 곧 가요」로 바뀌는 때

  // ───── 순수 함수 ─────
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toMin(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; }
  function hm(m) { return Math.floor(m / 60) + ':' + pad(m % 60); }
  function rowsFor(bell, grade, date) {
    var tables = (bell && bell.tables) || {}, id = (bell && bell.gradeGroup || {})[grade] || (bell && bell.room) || (bell && bell.courseTable || {})['초등'];
    var src = tables[id] || tables[Object.keys(tables)[0]] || [];
    var out = src.map(function (r) {
      var m = /^(\d+)교시$/.exec(r.label || '');
      return { kind: r.kind || 'class', period: m ? +m[1] : 0, s: toMin(r.from), e: toMin(r.to) };
    }).filter(function (r) { return r.s != null && r.e > r.s; }).sort(function (a, b) { return a.s - b.s; });
    if (!date) return out;
    var sp = (bell.special || {})[date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate())];
    var last = sp && sp.last ? sp.last : ((bell.dayLast || {})[id] || {})[date.getDay()] || 0;
    return last ? out.filter(function (r) { return r.kind !== 'class' || r.period <= last; }) : out;
  }
  function stays(rows, periods) {
    var out = [], cur = null;
    rows.forEach(function (r) {
      if (r.kind === 'arrive') return;
      if (r.kind === 'class' && r.period && (periods || []).indexOf(r.period) >= 0) {
        if (cur) { cur.e = r.e; cur.ps.push(r.period); } else { cur = { s: r.s, e: r.e, ps: [r.period] }; out.push(cur); }
      } else cur = null;
    });
    return out;
  }
  function state(list, m, soon) {
    var n = soon == null ? SOON : soon, i, s;
    if (!list.length) return { k: 'none', stay: null, left: 0 };
    for (i = 0; i < list.length; i++) {
      s = list[i];
      if (m >= s.s && m < s.e) return { k: s.e - m <= n ? 'go' : 'here', stay: s, left: s.e - m };
      if (m < s.s) return { k: s.s - m <= n ? 'soon' : 'later', stay: s, left: s.s - m };
    }
    return { k: 'done', stay: list[list.length - 1], left: 0 };
  }
  var core = { SOON: SOON, toMin: toMin, hm: hm, rowsFor: rowsFor, stays: stays, state: state };
  if (typeof module === 'object' && module.exports) { module.exports = core; return; }

  // ───── 화면 쪽 ─────
  var D = G.document, K = 'jm-weather.flag.lesson';
  function F() { return G.JMFlag || null; }
  function FS() { return G.JMFlagStudent || null; }
  function B() { return G.JMBoard || {}; }
  function T() { return G.JMTT && G.JMTT.core; }
  function rd(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function wr(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var esc = G.JMUtil.esc;
  function realNow() { var d; try { var t = T(); if (t && t.now) d = t.now(); } catch (e) {} return d || (B().now ? B().now() : new Date()); }
  function now() { var d = realNow(); return G.JMFlagDay ? G.JMFlagDay.apply(d) : d; } // 선생님이 바꾼 「보는 날」(js/flag-student.js JMFlagDay)
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function mins(d) { return d.getHours() * 60 + d.getMinutes(); }

  function data() { var o = rd(K); return o && typeof o === 'object' ? o : {}; }
  function put(fn) { var o = data(); fn(o); wr(K, Object.keys(o).length ? o : null); }
  function view() { var v = data().view || {}; return { guest: !!v.guest, calm: !!v.calm }; }
  function setView(k, on) {
    put(function (o) { var v = o.view || {}; if (on) v[k] = 1; else delete v[k]; if (Object.keys(v).length) o.view = v; else delete o.view; });
    paintView();
  }
  function paintView() { var v = view(), c = D.documentElement.classList; c.toggle('jmf-guest', v.guest && !!room()); c.toggle('jmf-calm', v.calm && !!room()); }

  function room() { var f = F(); return f ? f.room() : null; }
  function count(r) { var f = F(); return f && r ? f.count(r) : 0; }
  /** 화면에 보일 이름. 손님 화면이면 별칭 대신 「친구」 */
  function label(r, no) { if (view().guest) return '친구'; var fs = FS(); return fs && fs.label ? fs.label(r, no) : no + '번 친구'; }
  function charH(r, no) { var fs = FS(), f = F(); return fs && fs.charHtml ? fs.charHtml(r, no) : (f && f.charSvg ? f.charSvg(no) : ''); }
  function grade(r, no) { var f = F(), s = f && f.stu ? f.stu(r, no) : null; return s ? s.g : 0; }
  function visits(r, no, dow) { var fs = FS(), v = fs && fs.visit ? fs.visit(r, no) || {} : {}; return v[dow] || v[String(dow)] || []; }
  function bell() { return (G.WEATHER_CONFIG && G.WEATHER_CONFIG.bell) || {}; }
  function rows(r, no, d) { return rowsFor(bell(), grade(r, no), d || now()); }
  function staysOf(r, no, d) { d = d || now(); var w = d.getDay(); return w < 1 || w > 5 ? [] : stays(rows(r, no, d), visits(r, no, w)); }
  function stateOf(r, no, d) { d = d || now(); return state(staysOf(r, no, d), mins(d)); }
  /** 이 친구의 종으로 본 지금 교시·다음 교시·점심 */
  function periodOf(r, no, d) {
    d = d || now(); var w = d.getDay(), m = mins(d), out = { cur: 0, next: 0, lunch: false };
    if (w < 1 || w > 5) return out;
    rows(r, no, d).forEach(function (x) {
      if (m >= x.s && m < x.e) { if (x.kind === 'lunch') out.lunch = true; else out.cur = x.period; }
      if (!out.next && x.period && x.s > m) out.next = x.period;
    });
    return out;
  }
  /** 수준: 과목(kor·math)마다 따로 정한 것이 있으면 그것, 없으면 친구 수준(js/flag-hub.js 선생님 설정) */
  function level(r, no, sub) {
    if (!no) return 2;
    var h = rd('jm-weather.flag.hub') || {}, s = (h.s || {})[r + '|' + no] || {}, v = sub && s.sub ? s.sub[sub] : 0;
    return v >= 1 && v <= 3 ? v : (s.lvl >= 1 && s.lvl <= 3 ? s.lvl : 3);
  }
  function away(r, no) { var f = F(), a = f && f.KEYS ? rd(f.KEYS.away) : null; return !!(a && a[r] && a[r][no] === ymd(now())); }
  function setAway(r, no, on) {
    var f = F(); if (!f || !f.KEYS) return;
    var a = rd(f.KEYS.away) || {}, rs = a[r] || {};
    if (on) rs[no] = ymd(now()); else delete rs[no];
    if (Object.keys(rs).length) a[r] = rs; else delete a[r];
    wr(f.KEYS.away, Object.keys(a).length ? a : null);
    try { f.renderStrip(); } catch (e) {}
  }
  function off(r, no) { var o = rd('jm-weather.flag.off'); return !!(o && o[r] && o[r][no] === ymd(now())); }

  function chime() { if (view().calm) return; try { if (B().chime) B().chime(); } catch (e) {} }
  function say(t) { try { if (B().speak && B().sayOn && B().sayOn()) B().speak(t); } catch (e) {} } // 낱말·문장만 — 별칭은 소리로 말하지 않아요

  /** 이 친구의 주간 시간표 [월~금][교시] 과목 이름(나이스 + 선생님이 바꾼 것) */
  function week(r, no, anchor) {
    var f = F(), t = T(), s = f && f.stu ? f.stu(r, no) : null, base = anchor || now();
    if (!s || !t || !t.getWeek || !t.mergeCells) return Promise.resolve(null);
    var cs = { course: (t.COURSES && t.COURSES[0] && t.COURSES[0].id) || '초등', grade: s.g, classNo: s.c, nickname: '' };
    var mon = new Date(base.getFullYear(), base.getMonth(), base.getDate() - ((base.getDay() + 6) % 7));
    return t.getWeek(cs, mon, {}).then(function (w) {
      var days = (w && w.days) || {}, out = [];
      for (var i = 0; i < 5; i++) {
        var d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
        out.push(t.mergeCells(cs, d, days[ymd(d).replace(/-/g, '')] || [], 'neis').map(function (c) { return !c || c.removed ? '' : (typeof c === 'string' ? c : c.subject || ''); }));
      }
      return out;
    }, function () { return null; });
  }

  // ───── 한 화면 틀 ─────
  // 크기 단위 --u: 1920×1080 칠판에서 1px. 칸(따로 또 같이)·폰에서는 그 칸 크기에 맞게 줄어요.
  function fit(el, w, h) {
    function m() { var a = el.offsetWidth, b = el.offsetHeight; if (a && b) { var tall = a < b * .95; el.classList.toggle('jmf-tall', tall); el.style.setProperty('--u', Math.max(.34, Math.min(a / (tall ? w * .55 : w), b / h, 1.6)).toFixed(3) + 'px'); } }
    m(); var ro = null;
    if (G.ResizeObserver) { ro = new G.ResizeObserver(m); ro.observe(el); }
    return function () { if (ro) ro.disconnect(); };
  }
  var X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  /**
   * 화면 하나 열기 → { el, body, title(t), close() }
   *   o = { title, name(읽어 주는 이름), cls, tools(오른쪽 단추 html), back(뒤로 갈 때), onAct(key, el), onClose }
   *   단추: data-k="…" 는 누르면, data-hold="…" 는 꾹(1.2초) 눌러야 onAct 로 와요. 키보드는 Enter 로 바로 돼요.
   */
  function screen(o) {
    try { if (B().closeModal && B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
    var el = D.createElement('div'), prev = D.activeElement, holdT = 0, held = false, dead = false;
    el.className = 'jmf ' + (o.cls || ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', o.name || o.title);
    el.innerHTML = '<header class="jmf-top">' + (o.back ? '<button type="button" class="jmf-pill jmf-back" data-k="__back" aria-label="뒤로"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>뒤로</span></button>' : '') +
      '<h2 class="jmf-title"></h2><div class="jmf-tools">' + (o.tools || '') + '</div><button type="button" class="jmf-x" data-k="__close" aria-label="닫기">' + X + '</button></header><main class="jmf-body"></main>';
    var S = { el: el, body: el.lastElementChild, title: function (t) { el.querySelector('.jmf-title').textContent = t; }, tools: function (h) { el.querySelector('.jmf-tools').innerHTML = h; }, close: close };
    S.title(o.title);
    function cancel() { clearTimeout(holdT); var h = el.querySelector('.jmf-holding'); if (h) h.classList.remove('jmf-holding'); }
    function close() {
      if (dead) return; dead = true; cancel(); unfit(); D.removeEventListener('keydown', onKey, true); el.remove();
      if (o.onClose) o.onClose();
      try { if (prev && prev.isConnected) prev.focus({ preventScroll: true }); } catch (e) {}
    }
    function run(k, b) {
      if (k === '__close') { close(); return; }
      if (k === '__back') { var bk = o.back; close(); bk(); return; }
      if (o.onAct) o.onAct(k, b);
    }
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); run(o.back ? '__back' : '__close'); } }
    el.addEventListener('click', function (e) {
      var h = e.target.closest('[data-hold]');
      if (h) { if (held) held = false; else toast('선생님 단추예요. 꾹 눌러 주세요'); return; }
      var b = e.target.closest('[data-k]'); if (!b || b.disabled) return;
      chime(); run(b.getAttribute('data-k'), b);
    });
    el.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('[data-hold]'); if (!b) return;
      cancel(); held = false; b.classList.add('jmf-holding');
      holdT = setTimeout(function () { held = true; cancel(); chime(); run(b.getAttribute('data-hold'), b); }, 1200);
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { el.addEventListener(ev, cancel); });
    el.addEventListener('keydown', function (e) { var b = e.target.closest && e.target.closest('[data-hold]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); run(b.getAttribute('data-hold'), b); } });
    (D.getElementById('ui') || D.body).appendChild(el);
    var unfit = fit(el, 1920, 1080);
    D.addEventListener('keydown', onKey, true);
    return S;
  }
  var toastT = 0;
  function toast(t, onTap) {
    var o = D.querySelector('.jmf-toast'); if (o) o.remove(); clearTimeout(toastT);
    var el = D.createElement('button'); el.type = 'button'; el.className = 'jmf-toast'; el.setAttribute('role', 'status'); el.innerHTML = '<span>' + t + '</span>';
    el.addEventListener('click', function () { el.remove(); if (onTap) onTap(); });
    (D.getElementById('ui') || D.body).appendChild(el);
    toastT = setTimeout(function () { el.remove(); }, onTap ? 12000 : 2600);
  }

  G.JMFlagKit = {
    core: core, F: F, FS: FS, rd: rd, wr: wr, esc: esc, now: now, realNow: realNow, ymd: ymd, mins: mins, hm: hm,
    data: data, put: put, view: view, setView: setView, paintView: paintView,
    room: room, count: count, label: label, charH: charH, grade: grade, visits: visits, rows: rows, staysOf: staysOf, stateOf: stateOf, periodOf: periodOf,
    level: level, away: away, setAway: setAway, off: off, week: week, chime: chime, say: say, fit: fit, screen: screen, toast: toast
  };
  paintView();
  G.addEventListener('jm-class-change', paintView);
})(typeof window === 'object' ? window : globalThis);
