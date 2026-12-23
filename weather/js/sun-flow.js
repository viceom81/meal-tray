/*
 * sun-flow.js — 해(·달)·바 「날씨」 → 날씨 자세히 ↔ 학습 활동이 한 틀로 이어지는 흐름 (서울정문학교 정문학교 상황판, 2026-12-06)
 * ------------------------------------------------------------------
 * 설계·대안·와이어플로: docs/sun-flow.md   ·   끄기: config.js sunFlow: 'classic'  (또는 주소 ?sunflow=classic)
 *
 * 한 줄 요약: 해를 누르면 「틀」이 열려요. 틀 = 위쪽 바 하나(제목 · ◀ 뒤로 · ☼ 날씨 · 소리 · ✕) + 그 아래 같은 크기·같은 모서리의 칸.
 *   날씨 자세히(탭: 지금·시간별·이번 주·자세히·공부)도, 온도계·바람·날씨 고르기·미세먼지·옷 입기 활동도 모두 그 칸 안에 떠요.
 *   · 날씨 자세히의 칸(기온·체감·최고/최저 → 온도계 · 바람 → 바람 · 미세먼지·공기 → 미세먼지 고르기 · 비 → 비 안내 → 옷 입기 · 옷차림 → 옷 입기)과
 *     「공부」 탭의 그림 카드를 누르면 같은 틀 안에서 짧게 옆으로 밀려 활동이 열려요.
 *   · ◀ 한 번 = 한 단계(활동 안의 작은 화면 → 활동 → 날씨 자세히 → 닫기) · ✕ 한 번 = 전체 닫기 · 기기 뒤로 가기 키도 같은 순서(js/back-nav.js 가 활동·창을 그대로 닫아요).
 *   · 활동 쪽 바에서도 ☼(날씨 보기)와 작은 공부 단추들(온도계·바람·날씨 고르기·미세먼지·옷 입기)로 바로 오갈 수 있어요.
 *
 * 다른 팀 파일(온도계·바람·날씨 고르기·미세먼지·옷 입기)은 건드리지 않아요: 그 창들이 이미 가진 열기 함수(JMThermoAct·JMWindAct·JMDustAct …)를 그대로 부르고,
 *   모양(크기·모서리·머리 단추 숨김)만 css/sun-flow.css 가 「틀 안에서만」 덮어써요. 활동 창은 열 때 날씨 창을 잠깐 접어 두고, 돌아오면 다시 펴요(다시 읽어 주지 않아요).
 *
 * 공개: JMSunFlow = { on, attach, detailOpened, quiet, expect, go, back, close, state, studyItems, onTab, step, initial, _test }
 *   step(state, event) → { state, fx }  ← 눌림 → 다음 상태 계산(DOM 없이 시험해요: test/sunflow/sunflow.test.mjs)
 */
(function (root) {
  'use strict';
  var doc = root.document;

  // ───────── 1) 흐름 상태 기계(순수 함수) ─────────
  // view: 'closed' | 'weather' | 'act'   ·  tab: 날씨 창의 탭  ·  act: 활동 이름  ·  ret: 활동에서 돌아갈 탭  ·  from: 'cell'|'study'|'dock'|'sun'|'direct'
  // 이벤트: open{tab} · tab{tab} · go{kind,from} · adopt{kind} · back · weather · actEnded · modalEnded · close
  // fx: reopenWeather{tab} · closeAct · openAct{kind} · closeAll
  function initial() { return { view: 'closed', tab: 'now', act: null, ret: 'now', from: null }; }
  function copy(s) { return { view: s.view, tab: s.tab, act: s.act, ret: s.ret, from: s.from }; }
  function step(s, ev) {
    var n = copy(s), fx = [], t = ev && ev.type;
    if (t === 'open') {                                   // 해·바 「날씨」 → 날씨 자세히가 열렸어요(app.js openDetail)
      if (s.view === 'act') fx.push({ do: 'closeAct' });
      n.view = 'weather'; n.tab = ev.tab || 'now'; n.act = null; n.ret = n.tab; n.from = 'sun';
    } else if (t === 'tab') {
      if (s.view === 'weather') n.tab = ev.tab || 'now';
    } else if (t === 'go') {                              // 칸·공부 카드·공부 단추 → 활동
      if (s.view === 'closed') return { state: n, fx: fx };
      if (s.view === 'weather') n.ret = s.tab;            // 돌아올 때 보던 탭으로
      if (s.view === 'act') fx.push({ do: 'closeAct' });
      n.view = 'act'; n.act = ev.kind; n.from = ev.from || 'cell';
      fx.push({ do: 'openAct', kind: ev.kind });
    } else if (t === 'adopt') {                           // 날씨 창 없이 활동이 먼저 열렸어요(알약 온도계 등): 같은 틀을 입혀요
      n.view = 'act'; n.act = ev.kind || null; n.from = 'direct'; n.ret = 'now';
    } else if (t === 'weather') {                         // ☼ 날씨 보기
      if (s.view === 'closed') return { state: n, fx: fx };
      if (s.view === 'act') fx.push({ do: 'closeAct' });
      n.view = 'weather'; n.tab = s.view === 'act' && s.from !== 'direct' ? s.ret : 'now'; n.act = null; n.from = 'sun';
      fx.push({ do: 'reopenWeather', tab: n.tab });
    } else if (t === 'back') {                            // ◀ 한 단계
      if (s.view === 'act') {
        if (s.from === 'direct') { fx.push({ do: 'closeAct' }, { do: 'closeAll' }); n = initial(); }
        else { fx.push({ do: 'closeAct' }); n.view = 'weather'; n.tab = s.ret; n.act = null; n.from = 'sun'; fx.push({ do: 'reopenWeather', tab: n.tab }); }
      } else if (s.view === 'weather') { fx.push({ do: 'closeAll' }); n = initial(); }
    } else if (t === 'actEnded') {                        // 활동이 스스로 닫혔어요(활동 안의 ✕·끝)
      if (s.view === 'act') {
        if (s.from === 'direct') n = initial();
        else { n.view = 'weather'; n.tab = s.ret; n.act = null; n.from = 'sun'; fx.push({ do: 'reopenWeather', tab: n.tab }); }
      }
    } else if (t === 'modalEnded') {                      // 날씨 창이 다른 길로 닫혔어요
      if (s.view === 'weather') n = initial();
    } else if (t === 'close') {                           // ✕ 전체 닫기
      if (s.view !== 'closed') { if (s.view === 'act') fx.push({ do: 'closeAct' }); fx.push({ do: 'closeAll' }); }
      n = initial();
    }
    return { state: n, fx: fx };
  }

  // ───────── 2) 공부 활동 목록 ─────────
  var ITEMS = [
    { id: 'quiz', name: '날씨 고르기', icon: 'bar/icons/btn_weather.svg', lv: 'jm.level.wquiz' },
    { id: 'thermo', name: '온도계', icon: 'bar/icons/btn_thermo.svg', lv: 'jm.level.temp' },
    { id: 'wind', name: '바람', icon: 'img/icons/weather_06_wind.png', lv: 'jm.level.wind' },
    { id: 'dust', name: '미세먼지', icon: 'bar/icons/btn_dust.png', lv: 'jm.level.dustact' },
    { id: 'dress', name: '옷 입기', icon: 'bar/icons/btn_outfit.png', lv: '' }
  ];
  var TITLES = { quiz: '날씨 고르기', thermo: '온도계', wind: '바람', dust: '미세먼지', dress: '옷 입기', rain: '비 알아보기' };
  var ACT_SEL = '.jmth,.jmwq,.wa-root,.lk-root,.da-pick,.jmdu,.jmof,.sf-rain';
  var CLOSE_SEL = '[data-act="close"],[data-a="close"],[data-close],.th-round[data-act="close"],.wq-round[data-act="close"]';
  var SAY_SEL = '[data-act="say"],[data-a="say"],.lk-say';
  function kindOf(el) {
    var c = el.className || '';
    return /jmth/.test(c) ? 'thermo' : /jmwq/.test(c) ? 'quiz' : /wa-root/.test(c) ? 'wind' : /(lk-root|da-pick)/.test(c) ? 'dust' : /(jmdu|jmof)/.test(c) ? 'dress' : /sf-rain/.test(c) ? 'rain' : null;
  }

  // ───────── 3) 설정 ─────────
  function on() {
    try {
      if (/[?&]sunflow=classic(&|$)/.test(root.location.search)) return false;
      var c = (root.WEATHER_CONFIG || {}).sunFlow;
      return c !== 'classic';
    } catch (e) { return true; }
  }

  if (!doc) { root.JMSunFlow = { step: step, initial: initial, on: function () { return true; }, ITEMS: ITEMS }; return; }

  // ───────── 4) 화면 쪽(DOM) ─────────
  var F = { s: initial(), H: null, bar: null, probe: null, actRoot: null, info: null, expectKind: null, expectUntil: 0, reopening: false, returning: false, closing: 0, waitT: 0, settleT: 0, mo: null, rainBack: false };
  function $(id) { return doc.getElementById(id); }
  function B() { return root.JMBoard || {}; }
  function ver(u) { return root.APP_V ? u + '?v=' + root.APP_V : u; }
  function say(t) { try { if (t && B().speak) B().speak(t); } catch (e) {} }
  function chime() { try { if (B().chime) B().chime(); } catch (e) {} }
  function usage(d) { try { doc.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'btn', detail: d } })); } catch (e) {} }
  function lvOf(key) { if (!key) return ''; try { var n = parseInt(root.localStorage.getItem(key), 10); return n >= 1 && n <= 9 ? n : ''; } catch (e) { return ''; } }
  function avail(kind) {
    if (kind === 'thermo') { var c = (root.WEATHER_CONFIG || {}).thermoAct; return !(c && c.enabled === false) && !!(F.H && F.H.thermo); }
    if (kind === 'wind') return !!(root.JMWindAct && root.JMWindAct.open);
    if (kind === 'dust') return !!(root.JMDustAct && root.JMDustAct.open);
    if (kind === 'quiz') return !!(F.H && F.H.quiz);
    if (kind === 'dress') return !!(F.H && F.H.dress);
    return kind === 'rain';
  }
  function studyItems() {
    return ITEMS.filter(function (it) { return avail(it.id); }).map(function (it) { return { id: it.id, name: it.name, icon: ver(it.icon), lv: lvOf(it.lv) }; });
  }

  // ── 위쪽 바 ──
  var X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>';
  var SAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  var SUN_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="9" fill="#FFB400"/><g stroke="#FFB400" stroke-width="3.6" stroke-linecap="round"><path d="M24 5v6M24 37v6M5 24h6M37 24h6M10.6 10.6l4.2 4.2M33.2 33.2l4.2 4.2M10.6 37.4l4.2-4.2M33.2 14.8l4.2-4.2"/></g></svg>';
  function ensureBar() {
    if (F.bar) return F.bar;
    var b = doc.createElement('div'); b.className = 'sf-bar'; b.id = 'sfBar'; b.hidden = true; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', '날씨 틀'); b.setAttribute('data-no-shot', '');
    b.innerHTML =
      '<button type="button" class="bn-back sf-back" data-sf-bar="back" aria-label="뒤로 — 날씨로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>뒤로</span></button>' +
      '<span class="sf-ic" aria-hidden="true"></span><span class="sf-title" role="heading" aria-level="1"></span>' +
      '<button type="button" class="sf-chip sf-sun" data-sf-bar="sun" aria-label="날씨 보기">' + SUN_SVG + '<span>날씨</span></button>' +
      '<span class="sf-dock" role="group" aria-label="공부 바로 가기"></span>' +
      '<button type="button" class="sf-round sf-say" data-sf-bar="say" aria-label="다시 듣기">' + SAY_SVG + '</button>' +
      '<button type="button" class="sf-round sf-x" data-sf-bar="close" aria-label="모두 닫기">' + X_SVG + '</button>';
    (doc.body || doc.documentElement).appendChild(b); F.bar = b;
    b.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-sf-bar],[data-sf-go]'); if (!t) return;
      e.preventDefault(); e.stopPropagation();
      var k = t.getAttribute('data-sf-bar');
      if (k === 'back') back(); else if (k === 'close') close(); else if (k === 'sun') { chime(); send({ type: 'weather' }); } else if (k === 'say') barSay();
      else if (t.getAttribute('data-sf-go')) { chime(); go(t.getAttribute('data-sf-go'), { from: 'dock' }); }
    });
    return b;
  }
  function barSay() {
    if (F.s.view === 'weather') { say((F.info && F.info.say) || (F.info && F.info.title) || ''); return; }
    var r = F.actRoot, b = r && r.isConnected && r.querySelector(SAY_SEL);
    if (b) { try { b.click(); return; } catch (e) {} }
    say(r && r.getAttribute && r.getAttribute('data-say') || TITLES[F.s.act] || '');
  }
  function paint() {
    var v = F.s.view, isOn = v !== 'closed' && on(), bar = ensureBar();
    doc.documentElement.classList.toggle('sf-on', isOn);
    doc.documentElement.setAttribute('data-sf-view', isOn ? v : '');
    bar.hidden = !isOn; if (!isOn) return;
    bar.setAttribute('data-view', v);
    var ic = bar.querySelector('.sf-ic'), ti = bar.querySelector('.sf-title');
    if (v === 'weather') {
      var i = F.info || {}; ti.textContent = i.title || '날씨 자세히'; ic.innerHTML = i.icon ? '<img src="' + String(i.icon).replace(/"/g, '&quot;') + '" alt="">' : SUN_SVG;
      bar.querySelector('.sf-dock').innerHTML = '';
    } else {
      var it = ITEMS.filter(function (x) { return x.id === F.s.act; })[0];
      ti.textContent = TITLES[F.s.act] || '공부'; ic.innerHTML = it ? '<img src="' + ver(it.icon) + '" alt="">' : (F.s.act === 'rain' ? '<img src="' + ver('img/icons/item_umbrella.png') + '" alt="">' : '');
      bar.querySelector('.sf-dock').innerHTML = studyItems().map(function (x) {
        return '<button type="button" class="sf-chip dock' + (x.id === F.s.act ? ' on' : '') + '" data-sf-go="' + x.id + '" aria-label="' + x.name + ' 공부" aria-pressed="' + (x.id === F.s.act) + '"><img src="' + x.icon + '" alt=""></button>';
      }).join('');
    }
    fit();
  }

  // ── 틀 자리: 바 아래 같은 칸(무대 좌표 --sf-a*, 화면 좌표 --sf-v*) ──
  function ensureProbe() {
    if (F.probe) return F.probe;
    var p = doc.createElement('div'); p.className = 'sf-probe'; p.setAttribute('aria-hidden', 'true'); (doc.body || doc.documentElement).appendChild(p); F.probe = p; return p;
  }
  function fit() {
    var bar = F.bar, st = $('stage'); if (!bar || bar.hidden || !st) return;
    var sr = st.getBoundingClientRect(), S = sr.width / (st.offsetWidth || 1920) || 1, br = bar.getBoundingClientRect();
    var vh = root.innerHeight || doc.documentElement.clientHeight, short = vh < 560;
    var sb = 0; try { sb = parseFloat(root.getComputedStyle(ensureProbe()).paddingBottom) || 0; } catch (e) {}
    var L = br.left, R = br.right, T = br.bottom + (short ? 4 : 10), Bt = vh - sb - (short ? 6 : 16);
    if (doc.documentElement.classList.contains('ms-big')) Bt = Math.min(Bt, sr.bottom - 88 * S);   // 큰 화면: 아래 가운데 「닫기」(js/modal-safe.js) 자리 88px(무대 기준)는 비워 둬요
    var h = $('mobHint'); if (h && !h.hidden && h.getClientRects().length) { var hr = h.getBoundingClientRect(); if (hr.height && hr.top > T + 160) Bt = Math.min(Bt, hr.top - 8); }
    var W = Math.max(120, R - L), Hh = Math.max(120, Bt - T), d = doc.documentElement.style;
    d.setProperty('--sf-vx', Math.round(L) + 'px'); d.setProperty('--sf-vy', Math.round(T) + 'px'); d.setProperty('--sf-vw', Math.round(W) + 'px'); d.setProperty('--sf-vh', Math.round(Hh) + 'px');
    d.setProperty('--sf-ax', ((L - sr.left) / S).toFixed(2) + 'px'); d.setProperty('--sf-ay', ((T - sr.top) / S).toFixed(2) + 'px');
    d.setProperty('--sf-aw', (W / S).toFixed(2) + 'px'); d.setProperty('--sf-ah', (Hh / S).toFixed(2) + 'px');
    d.setProperty('--sf-s', S.toFixed(4));
    // 날씨 자세히 글자 크기: 칸 안 내용을 폭 1500(세로 화면은 900) 무대 칸으로 그려 칸 폭에 맞게 키워요(전자칠판·폰 세로 모두 읽히게). 높이에 안 들어가면 높이에 맞춰요.
    var aw = W / S, ah = Hh / S, por = aw / ah < 0.8, z = (aw - 52) / (por ? 900 : 1500);
    if (!por) z = Math.min(z, (ah - 36) / 700);
    d.setProperty('--sf-z', Math.max(0.7, Math.min(2.2, z)).toFixed(3));
  }
  var fitRaf = 0, selfResize = false;   // fitSoon 이 쏜 resize 는 우리 쪽 resize 듣기에서 걸러요(무한 반복 방지)
  root.addEventListener('resize', function () { if (selfResize) return; if (F.s.view !== 'closed') (root.requestAnimationFrame || root.setTimeout)(function () { fit(); }, 30); });
  root.addEventListener('orientationchange', function () { setTimeout(function () { if (F.s.view !== 'closed') fit(); }, 250); });
  function fitSoon() { if (fitRaf) return; fitRaf = (root.requestAnimationFrame || root.setTimeout)(function () { fitRaf = 0; if (F.s.view !== 'closed') { fit(); selfResize = true; try { root.dispatchEvent(new Event('resize')); } catch (e) {} selfResize = false; } }, 30); }

  // ── 상태 보내기 ──
  function send(ev) {
    var r = step(F.s, ev); F.s = r.state;
    r.fx.forEach(runFx);
    paint();
    return r;
  }
  function runFx(f) {
    if (f.do === 'closeAct') closeActivity();
    else if (f.do === 'openAct') openActivity(f.kind);
    else if (f.do === 'reopenWeather') reopenWeather(f.tab);
    else if (f.do === 'closeAll') closeAll();
  }
  function closeActivity() {
    var r = F.actRoot; F.actRoot = null; clearTimeout(F.waitT); clearTimeout(F.settleT);
    if (r && r.isConnected) {
      if (r.classList.contains('sf-rain')) { r.parentNode.removeChild(r); return; }
      var c = r.querySelector(CLOSE_SEL);
      try { if (c) c.click(); else { r.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } } catch (e) {}
      if (r.isConnected) { setTimeout(function () { if (r.isConnected && r !== F.actRoot) { try { r.parentNode.removeChild(r); } catch (e) {} } }, 400); }
    }
    // 활동 사이를 오갈 때 새 활동이 열리는 동안 stale 한 남은 뿌리(da-pick → lk-root 등)가 없게
  }
  function closeAll() {
    F.closing = Date.now() + 500; clearTimeout(F.waitT); clearTimeout(F.settleT);
    var r = F.actRoot; F.actRoot = null;
    if (r && r.isConnected) closeActivityNode(r);
    var m = $('modal'); try { if (m && !m.hidden && B().closeModal) B().closeModal(); } catch (e) {}
  }
  function closeActivityNode(r) {
    if (r.classList.contains('sf-rain')) { r.parentNode.removeChild(r); return; }
    var c = r.querySelector(CLOSE_SEL); try { if (c) c.click(); } catch (e) {}
    if (r.isConnected) try { r.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } catch (e) {}
  }
  function reopenWeather(tab) {
    if (!F.H || !F.H.detail) return;
    F.reopening = true; F.returning = true;
    try { F.H.detail(tab || 'now'); } catch (e) { console.warn('[해 흐름]', e); }
    F.reopening = false;
    if (!($('modal') && !$('modal').hidden)) { F.s = initial(); paint(); }   // 날씨를 못 다시 열면 틀을 닫아요
  }

  // 뒤로 가기(js/back-nav.js): 바람·미세먼지·단계 틀은 창 이름을 요소로 넘겨서(back-nav 는 함수·선택자만 읽어요) 뒤로 가기가 못 찾아요 → 지금 활동 창을 여기서 한 번 알려 줘요.
  //   LAYER 에 이미 있는 창(온도계·날씨 고르기·옷 입기 …)은 back-nav 가 직접 다뤄요. 작은 화면(활동 안 창 한 장)이 열려 있으면 그것만 먼저 닫고, 아니면 ◀ 와 같은 한 단계(날씨로).
  var backReg = false, SUB_UP = '[data-a="paneclose"],[data-a="sheetclose"]';
  function ensureBack() {
    if (backReg || !root.JMBack || !root.JMBack.register) return; backReg = true;
    var mine = function () { var r = F.actRoot; if (!r || !r.isConnected || !on()) return null; var L = root.JMBack._sel && root.JMBack._sel.LAYER; try { if (L && r.matches(L)) return null; } catch (e) {} return r; };
    root.JMBack.register({
      root: mine,
      up: function (r) { var l = r.querySelectorAll(SUB_UP), i; for (i = 0; i < l.length; i++) if (l[i].getClientRects().length && !l[i].disabled) return l[i]; return null; },
      close: function () { back(); return true; }
    });
  }

  // ── 활동 열기(다른 팀 파일의 열기 함수를 그대로 불러요) ──
  function fail() { if (F.s.view === 'act' && !F.actRoot) send({ type: 'actEnded' }); }
  function openActivity(kind) {
    var H = F.H || {}, bd = B(), speak = function (t) { say(t); }, ch = function () { chime(); };
    try { if (bd.modalName && bd.modalName() && bd.closeModal) bd.closeModal(); } catch (e) {}   // 날씨 창은 잠깐 접어 둬요(◀ 하면 다시 펴요)
    usage('sunflow_' + kind); ensureBack();
    F.waitT = setTimeout(fail, 8000);   // 불러오지 못하면 날씨로 돌아와요
    try {
      if (kind === 'thermo') { if (!H.thermo || H.thermo('sunflow') === false) fail(); }
      else if (kind === 'quiz') { if (!H.quiz) fail(); else H.quiz('sunflow'); }
      else if (kind === 'dress') { if (!H.dress) fail(); else H.dress(fail); }
      else if (kind === 'wind') { var W = root.JMWindAct; if (!W) fail(); else W.open(doc.body, { wind: W.read(), speak: speak, chime: ch }); }
      else if (kind === 'dust') { var D = root.JMDustAct; if (!D) fail(); else D.open(doc.body, { dust: D.read(), speak: speak, chime: ch }); }
      else if (kind === 'rain') showRain();
      else fail();
    } catch (e) { console.warn('[해 흐름]', kind, e); fail(); }
  }

  // ── 비 안내(우리 틀 안의 작은 화면): 우산 그림 + 낱말 + 「옷 입기」로 이어요 ──
  var rainReg = false;
  function rainText(info) {
    var r = info && info.rain, pop = info && info.pop;
    if (r && r.status === 'need') return { on: true, word: r.when === 'now' ? '지금 비가 와요' : '곧 비가 와요', sub: '우산을 챙겨요' + (r.at && r.when !== 'now' ? ' · ' + r.at + '쯤' : ''), say: (r.when === 'now' ? '지금 비가 와요. ' : '곧 비가 와요. ') + '우산을 챙겨요.' };
    if (r && r.status === 'none') return { on: false, word: '비가 안 와요', sub: '우산 없어도 돼요', say: '비가 안 와요. 우산 없어도 돼요.' };
    if (typeof pop === 'number') return pop >= 40 ? { on: true, word: '비가 올 수 있어요', sub: '우산을 챙겨요 · 확률 ' + pop + '%', say: '비가 올 수 있어요. 우산을 챙겨요.' } : { on: false, word: '비가 안 와요', sub: '확률 ' + pop + '%', say: '비가 안 와요.' };
    return { on: false, word: '비 소식을 몰라요', sub: '인터넷이 되면 알려 줘요', say: '비 소식을 아직 몰라요.' };
  }
  function showRain() {
    var st = $('stage'); if (!st) return fail();
    var t = rainText(F.info && F.info.info), p = doc.createElement('div');
    p.className = 'sf-rain' + (t.on ? ' on' : ''); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', '비 안내'); p.setAttribute('data-say', t.say);
    p.innerHTML = '<div class="sf-rain-in"><img src="' + ver('img/icons/item_umbrella.png') + '" alt=""><div class="sf-rain-tx"><b>' + t.word + '</b><span>' + t.sub + '</span></div></div>' +
      (avail('dress') ? '<button type="button" class="sf-rain-go" data-sf="dress"><img src="' + ver('bar/icons/btn_outfit.png') + '" alt=""><span>옷 입기</span><i aria-hidden="true">▶</i></button>' : '');
    st.appendChild(p); F.actRoot = p;
    if (!rainReg && root.JMBack && root.JMBack.register) { rainReg = true; root.JMBack.register({ root: function () { var e = doc.querySelector('.sf-rain'); return e && e.isConnected ? e : null; }, close: function (r) { r.parentNode.removeChild(r); return true; } }); }
    setTimeout(function () { say(t.say); }, 300);
  }

  // ───────── 5) 날씨 창 쪽 표식 ─────────
  function labelOf(cell) { var k = cell.querySelector('.k'); return k ? String(k.textContent || '').replace(/\s+/g, '') : ''; }
  var GO = '<span class="wxg-go" aria-hidden="true"><i>▶</i><small>눌러요</small></span>';
  function markBox() {
    var box = $('modalBox'); if (!box || !box.classList.contains('sf-box')) return;
    box.querySelectorAll('.cell').forEach(function (c) { if (labelOf(c) === '바람' && !c.getAttribute('data-sf')) { c.setAttribute('data-sf', 'wind'); c.setAttribute('data-wx-cell', 'wind'); } });
    var orow = box.querySelector('.outfit-row[data-of]'); if (orow) orow.setAttribute('data-sf', 'dress');
    box.querySelectorAll('[data-sf]').forEach(function (el) {
      var kind = el.getAttribute('data-sf');
      if (!avail(kind)) { el.removeAttribute('data-sf'); return; }
      el.classList.add('sf-press');
      if (el.tagName !== 'BUTTON') { el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); }
      if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', String(el.textContent || '').replace(/\s+/g, ' ').trim() + ' (눌러서 ' + (TITLES[kind] || '공부') + ')');
      if (!el.classList.contains('sf-card') && !el.querySelector(':scope > .wxg-go')) el.insertAdjacentHTML('beforeend', GO);
    });
  }

  // ── 눌림(캡처 단계에서 가로채요: 예전 「읽어 주기」·「옷차림 창」 대신 같은 틀의 활동으로) ──
  function target(e) {
    if (F.s.view === 'closed' || !on() || !e.target || !e.target.closest) return null;
    var el = e.target.closest('[data-sf]'); if (!el) return null;
    var box = $('modalBox'), rain = doc.querySelector('.sf-rain');
    return (box && box.contains(el)) || (rain && rain.contains(el)) ? el : null;
  }
  doc.addEventListener('click', function (e) {
    var el = target(e); if (!el) return;
    e.preventDefault(); e.stopPropagation();
    chime(); go(el.getAttribute('data-sf'), { from: el.classList.contains('sf-card') ? 'study' : 'cell' });
  }, true);
  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var el = target(e); if (!el || el.tagName === 'BUTTON') return;
    e.preventDefault(); e.stopPropagation(); chime(); go(el.getAttribute('data-sf'), { from: 'cell' });
  }, true);

  // ───────── 6) 열림·닫힘 지켜보기 ─────────
  function adopt(el) {
    var kind = kindOf(el);
    if (F.s.view === 'act') { F.actRoot = el; clearTimeout(F.waitT); fitSoon(); if (kind && kind !== F.s.act && F.s.act !== 'rain') { F.s.act = kind; } paint(); return; }   // 늦게 뜨는 활동 · 활동 속에서 이어 열리는 다음 화면(da-pick → lk-root)
    ensureBack();
    if (F.s.view === 'closed' && F.expectKind && Date.now() < F.expectUntil && on()) { F.expectKind = null; F.actRoot = el; send({ type: 'adopt', kind: kind }); }
  }
  function settle() {
    if (F.s.view !== 'act' || F.actRoot) return;
    var next = doc.querySelector(ACT_SEL);
    if (next && next.isConnected) { adopt(next); return; }
    if (Date.now() < F.closing) return;
    send({ type: 'actEnded' });
  }
  function onMut(muts) {
    if (!on()) return;
    muts.forEach(function (m) {
      Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n.matches && n.matches(ACT_SEL)) adopt(n); });
      Array.prototype.forEach.call(m.removedNodes, function (n) {
        if (n === F.actRoot) { F.actRoot = null; clearTimeout(F.settleT); F.settleT = setTimeout(settle, 90); }
      });
    });
  }
  function onModal() {
    if (F.s.view !== 'weather') return;
    var m = $('modal'); if (!m) return;
    var name = B().modalName ? B().modalName() : 'detail';
    if (m.hidden || (name && name !== 'detail')) send({ type: 'modalEnded' });
  }
  function watch() {
    if (F.mo) return;
    try {
      F.mo = new MutationObserver(onMut);
      var st = $('stage'); if (st) F.mo.observe(st, { childList: true });
      F.mo.observe(doc.body, { childList: true });
      var m = $('modal'); if (m) { var mo2 = new MutationObserver(onModal); mo2.observe(m, { attributes: true, attributeFilter: ['hidden'] }); var bx = $('modalBox'); if (bx) mo2.observe(bx, { childList: true }); }
    } catch (e) {}
  }

  // ───────── 7) 공개 ─────────
  function go(kind, o) {
    o = o || {};
    if (F.s.view === 'closed' || !on() || !kind) return false;
    if (!avail(kind)) return false;
    if (F.s.view === 'weather') { var w = $('modalBox') && $('modalBox').querySelector('.wxt'); if (w && w.getAttribute('data-tab')) F.s.tab = w.getAttribute('data-tab'); }
    send({ type: 'go', kind: kind, from: o.from || 'cell' });
    return true;
  }
  function back() {
    if (F.s.view === 'closed') return false;
    stopVoice();
    send({ type: 'back' }); return true;
  }
  function close() { if (F.s.view === 'closed') return false; stopVoice(); send({ type: 'close' }); return true; }
  function stopVoice() { try { if (root.speechSynthesis) root.speechSynthesis.cancel(); } catch (e) {} }

  var API = {
    on: on, step: step, initial: initial, ITEMS: ITEMS,
    attach: function (h) { F.H = h || null; watch(); ensureBar(); },
    // app.js openDetail() 이 날씨 자세히를 연 뒤 부르는 곳
    detailOpened: function (p) {
      p = p || {}; if (!on()) return;
      F.info = p; watch();
      if (F.s.view !== 'weather') send({ type: 'open', tab: p.tab || 'now' }); else { F.s.tab = p.tab || F.s.tab; paint(); }
      markBox(); paint();
      var box = $('modalBox');
      if (F.returning && box) { box.classList.add('sf-slide-l'); setTimeout(function () { box.classList.remove('sf-slide-l'); }, 320); }
      F.returning = false; fitSoon();
    },
    onTab: function (id) { if (F.s.view === 'weather') F.s.tab = id; },
    quiet: function () { return !!F.reopening; },
    expect: function (kind) { F.expectKind = kind || null; F.expectUntil = Date.now() + 9000; },
    go: go, back: back, close: close,
    state: function () { return { view: F.s.view, tab: F.s.tab, act: F.s.act, ret: F.s.ret, from: F.s.from }; },
    studyItems: studyItems,
    mark: markBox,   // 탭을 눌러 새로 그린 칸에도 「눌러요」 표시를 붙여요(js/weather-tabs.js)
    _test: { send: send, fit: fit, markBox: markBox, rainText: rainText }
  };
  root.JMSunFlow = API;
})(typeof window !== 'undefined' ? window : globalThis);
