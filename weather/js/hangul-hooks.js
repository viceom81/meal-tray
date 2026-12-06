/*
 * hangul-hooks.js — 「글자 짝꿍」을 상황판 곳곳에 심는 연결 한 곳 · 서울정문학교 정문학교 상황판 (B팀)
 * ------------------------------------------------------------------
 * 각 화면을 고치지 않고, 화면이 열리는 것을 보고(MutationObserver) 작은 「가+」 단추·작은 위젯을 붙여요. 화면 하나에 하나만.
 *   상황판(/weather/): 공용 창(#modal)이 열릴 때 JMBoard.modalName() 으로 어느 창인지 보고 창 제목 옆에 붙여요(표 SPOTS).
 *     달력 큰 창만 오른쪽 「고른 날」 칸에 작은 위젯(mount: 그날 요일 낱말) — 위젯이 없으면 단추로.
 *   급식판 차리기(/tray/): 다 차린 뒤 칭찬 화면(#done) 단추 줄에 「가+」 하나(오늘 급식 낱말).
 * 켜기·끄기: config.js 의 hangulHooks: false 면 아무것도 안 붙이고, 하루 열기 「글자 만들기」 칸 등록·기본 칸 추가도 안 해요. 시험: 주소 ?hangulhooks=off
 *   선생님 설정(관리 화면 「글자 짝꿍」 탭, js/hangul-hooks-admin.js)이 이 기기 localStorage 'jm.hangul.hooks' = { on, off:[위치 id] } 에 저장하면
 *   그 값이 config(hangulHooks · hangulHooksOff)보다 먼저예요(저장값이 없는 칸만 config 기본값). 바꾸면 새로고침 없이 바로 단추가 붙거나 떨어져요
 *   (같은 기기의 다른 탭·급식판 앱 iframe 도 storage 이벤트로 따라와요).
 * A팀 약속 API(JMHangulFlip.button·mount·이름으로 열기)가 아직 없으면 단추를 붙이지 않아요(숨김). 하루 열기 칸은 낱말 배열을 직접 넘겨 열어요.
 * 위치·까닭 표: docs/hangul-placement.md
 *
 * 공개: JMHangulHooks = { on(), spotOn(key), prefs(), setPrefs(p), resetPrefs(), mergePrefs(cfg, saved), PLACES, PREF_KEY,
 *        openWords(name, opt), seedDaySlots(TSL), recommend(slots, ts), addRecommended(slots, ts, max), scan(), SPOTS }
 */
(function (global) {
  'use strict';
  var doc = global.document;
  var Dm = function () { return global.JMHangulDomains || null; };
  var F = function () { return global.JMHangulFlip || null; };

  // ───────── 켜기·끄기(선생님 저장값 > config 기본값) ─────────
  // 위치 id 와 선생님 화면 이름(설정 탭 목록 순서). key 는 SPOTS[].key · 급식판 앱은 'tray'
  var PLACES = [
    { key: 'weather', name: '날씨 자세히', tip: '날씨 틀 제목 옆' }, { key: 'calendar', name: '달력', tip: '고른 날 칸 위젯' },
    { key: 'timetable', name: '시간표', tip: '오늘 우리 반 시간표 창' }, { key: 'daily', name: '하루 일과', tip: '하루 일과 창' },
    { key: 'outfit', name: '옷차림', tip: '오늘 옷차림 창' }, { key: 'dust', name: '미세먼지', tip: '오늘 공기 창' },
    { key: 'classplate', name: '반 명패', tip: '우리 반 학습·활동 창' }, { key: 'todayboard', name: '특별 안내판', tip: '특별한 날 안내 창' },
    { key: 'tray', name: '급식판 앱 칭찬 화면', tip: '급식판 차리기 「참 잘했어요!」' }
  ];
  var PREF_KEY = 'jm.hangul.hooks';
  function isKey(k) { return PLACES.some(function (p) { return p.key === k; }); }
  function cleanOff(a) { var seen = {}; return (Array.isArray(a) ? a : []).filter(function (k) { if (typeof k !== 'string' || !isKey(k) || seen[k]) return false; seen[k] = 1; return true; }); }
  /** 합치기(순수): cfg = WEATHER_CONFIG(없어도 돼요) · saved = 선생님 저장값({on?, off?} 또는 null). 저장값에 있는 칸이 먼저예요. */
  function mergePrefs(cfg, saved) {
    cfg = cfg || {}; saved = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    var hasOn = typeof saved.on === 'boolean', hasOff = Array.isArray(saved.off);
    return { on: hasOn ? saved.on : cfg.hangulHooks !== false, off: cleanOff(hasOff ? saved.off : cfg.hangulHooksOff),
      from: { on: hasOn ? 'teacher' : 'config', off: hasOff ? 'teacher' : 'config' } };
  }
  function readSaved() { try { var v = JSON.parse(global.localStorage.getItem(PREF_KEY) || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (e) { return null; } }
  function prefs() { return mergePrefs(global.WEATHER_CONFIG, readSaved()); }
  function changed() { try { global.dispatchEvent(new CustomEvent('jm-hangul-hooks', { detail: prefs() })); } catch (e) {} try { if (doc && doc.body) scan(); } catch (e) {} }
  /** 선생님 저장: p = { on?, off? } — 준 칸만 바꿔요(다른 칸은 그대로) */
  function setPrefs(p) {
    p = p || {}; var cur = readSaved() || {}, o = {};
    if (typeof cur.on === 'boolean') o.on = cur.on; if (Array.isArray(cur.off)) o.off = cleanOff(cur.off);
    if (typeof p.on === 'boolean') o.on = p.on; if (Array.isArray(p.off)) o.off = cleanOff(p.off);
    try { global.localStorage.setItem(PREF_KEY, JSON.stringify(o)); } catch (e) {}
    changed(); return prefs();
  }
  function resetPrefs() { try { global.localStorage.removeItem(PREF_KEY); } catch (e) {} changed(); return prefs(); }
  function urlOff() { try { return /[?&]hangulhooks=(off|0)(&|$)/.test(global.location.search); } catch (e) { return false; } }
  function on() { return !urlOff() && prefs().on; }
  function spotOn(key) { var p = prefs(); return !urlOff() && p.on && p.off.indexOf(key) < 0; }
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

  // ───────── 하루 열기: 기본 묶음에 글자 칸 ─────────
  // 시간대별 추천 글자 칸 하나와 그 앞 칸(있으면 바로 뒤, 없으면 끝에). 아침은 달력 뒤 요일 글자 하나만(까닭: docs/hangul-placement.md).
  var REC = {
    morning: { id: 'hangul-day', after: 'calendar' }, lunch: { id: 'hangul-meal', after: 'tray' },
    'class': { id: 'hangul-subject', after: 'timetable' }, dismiss: { id: 'hangul-subject', after: 'timetable' }
  };
  var SEED_TS = ['morning', 'lunch']; // 처음 보는 반의 기본 묶음에 넣는 시간대(수업 중·하교는 그대로)
  function isGlyph(v) { return typeof v === 'string' && (v === 'hangul' || v.indexOf('hangul-') === 0) && v !== 'hangulsheets'; }
  /** 추천(순수): 시간대(ts)가 있으면 그 표, 없으면 칸 안의 급식판→달력→시간표 순으로 보고 정해요 → { id, after } */
  function recommend(slots, ts) {
    if (REC[ts]) return REC[ts];
    var a = Array.isArray(slots) ? slots : [];
    if (a.indexOf('tray') >= 0) return REC.lunch;
    if (a.indexOf('calendar') >= 0) return REC.morning;
    if (a.indexOf('timetable') >= 0) return REC['class'];
    return REC.morning;
  }
  /** 「글자 칸 넣기」(순수): 이미 글자 칸(글자 짝꿍·○○ 글자)이 있으면 그대로 · 칸이 가득(max)이면 그대로 → { slots(새 배열), added: id|'', why } */
  function addRecommended(slots, ts, max) {
    var a = (Array.isArray(slots) ? slots : []).slice(), r = recommend(a, ts), have = a.filter(isGlyph)[0];
    if (have) return { slots: a, added: '', why: 'have', has: have };
    if (a.length >= (max || 10)) return { slots: a, added: '', why: 'full' };
    var i = a.indexOf(r.after); a.splice(i >= 0 ? i + 1 : a.length, 0, r.id);
    return { slots: a, added: r.id, why: '' };
  }
  // dayopen.js 의 시간대 기본 묶음(TSL)을 받아 고쳐요. 기본 묶음은 처음 보는 반에만 한 번 만들어지므로(seedTs), 이미 저장된 묶음은 하나도 안 바뀌어요.
  //   급식 전: 급식판 차리기 → 급식 글자 · 아침 열기: 달력 → 요일 글자
  function seedDaySlots(TSL) {
    if (!on() || !Array.isArray(TSL)) return;
    TSL.forEach(function (t) {
      if (!t || SEED_TS.indexOf(t.k) < 0 || !Array.isArray(t.slots)) return;
      t.slots = addRecommended(t.slots, t.k, 10).slots;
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
    var usable = spot && spotOn(spot.key) && ready();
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
    if (!row || row.querySelector('.hh-slot') || !spotOn('tray') || !ready()) return;
    var spot = { p: 'meal', label: '급식 글자', key: 'tray' }, s = slot('hh-slot', spot);
    row.insertBefore(s, doc.getElementById('doneClose'));
    if (!makeButton(s, spot) || !s.firstChild) s.remove();
  }

  // 꺼진 위치(또는 전체 끔)의 단추·위젯은 바로 떼요
  function prune() {
    [].forEach.call(doc.querySelectorAll('.hh-slot[data-hh], .hh-mount[data-hh]'), function (el) {
      if (spotOn(el.getAttribute('data-hh'))) return;
      if (mounted && mounted.el === el) dropMount();
      if (el.parentNode) el.parentNode.removeChild(el);
    });
  }
  var tick = 0;
  function scan() { tick = 0; prune(); if (!on()) return; style(); attachModal(); attachTray(); }
  function soon() { if (!tick) tick = (global.requestAnimationFrame || setTimeout)(scan); }
  function start() {
    if (urlOff()) return; // 선생님 설정으로 끈 것은 나중에 다시 켤 수 있게 지켜봐요(주소 ?hangulhooks=off 만 완전히 꺼요)
    // 다른 탭(관리 화면)·급식판 앱 iframe 에서 바꿔도 바로 따라가요
    global.addEventListener('storage', function (e) { if (e.key === PREF_KEY || e.key === null) soon(); });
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

  global.JMHangulHooks = { on: on, spotOn: spotOn, prefs: prefs, setPrefs: setPrefs, resetPrefs: resetPrefs, mergePrefs: mergePrefs, PLACES: PLACES, PREF_KEY: PREF_KEY,
    openWords: openWords, seedDaySlots: seedDaySlots, recommend: recommend, addRecommended: addRecommended, isGlyph: isGlyph, scan: scan, SPOTS: SPOTS };
  if (doc) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start(); }
})(window);
