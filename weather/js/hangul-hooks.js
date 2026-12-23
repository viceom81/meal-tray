/*
 * hangul-hooks.js — 「글자 짝꿍」을 상황판 곳곳에 심는 연결 한 곳 · 서울정문학교 정문학교 상황판 (B팀)
 * ------------------------------------------------------------------
 * 각 화면을 고치지 않고, 화면이 열리는 것을 보고(MutationObserver) 작은 「가+」 단추·작은 위젯을 붙여요. 화면 하나에 하나만.
 *   상황판(/weather/): 공용 창(#modal)이 열릴 때 JMBoard.modalName() 으로 어느 창인지 보고 창 제목 옆에 붙여요(표 SPOTS).
 *     달력 큰 창만 오른쪽 「고른 날」 칸에 작은 위젯(mount: 그날 요일 낱말) — 위젯이 없으면 단추로.
 *   급식판 차리기(/tray/): 위 도구 줄 「가+ 급식 글자」(늘 보임) · 다 차린 뒤 그림 카드 자리에 메뉴별 「가+」(그 메뉴부터) · 칭찬 화면(#done) 단추 줄 「가+」.
 *     낱말은 급식판이 보여 주는 날 메뉴(JMTrayApp.day, 없으면 기본 급식 낱말). 셋 다 위치 id 'tray' 하나로 켜고 꺼요.
 * 켜기·끄기: config.js 의 hangulHooks: false 면 아무것도 안 붙이고, 하루 열기 「글자 만들기」 칸 등록·기본 칸 추가도 안 해요. 시험: 주소 ?hangulhooks=off
 *   선생님 설정(관리 화면 「글자 짝꿍」 탭, js/hangul-hooks-admin.js)이 이 기기 localStorage 'jm.hangul.hooks' = { on, off:[위치 id], scope:{위치 id: 'level'|'chunks'|'all'} } 에 저장하면
 *   (scope = 위치별 만들 범위 — 없는 위치는 글자 짝꿍 기본 범위(jm.level.hangul.scope)를 따라요. 단추·위젯을 열 때 open/mount 의 scope 로 넘겨요)
 *   그 값이 config(hangulHooks · hangulHooksOff)보다 먼저예요(저장값이 없는 칸만 config 기본값). 바꾸면 새로고침 없이 바로 단추가 붙거나 떨어져요
 *   (같은 기기의 다른 탭·급식판 앱 iframe 도 storage 이벤트로 따라와요).
 * A팀 약속 API(JMHangulFlip.button·mount·이름으로 열기)가 아직 없으면 단추를 붙이지 않아요(숨김). 하루 열기 칸은 낱말 배열을 직접 넘겨 열어요.
 * 위치·까닭 표: docs/hangul-placement.md
 *
 * 공개: JMHangulHooks = { on(), spotOn(key), scopeFor(key), prefs(), setPrefs(p), resetPrefs(), mergePrefs(cfg, saved), PLACES, PREF_KEY, SCOPE_IDS,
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
    { key: 'tray', name: '급식판 앱', tip: '급식판 차리기 위 「가+ 급식 글자」·다 차린 뒤 메뉴별·「참 잘했어요!」' }
  ];
  var PREF_KEY = 'jm.hangul.hooks';
  function isKey(k) { return PLACES.some(function (p) { return p.key === k; }); }
  var SCOPE_IDS = ['level', 'chunks', 'all'];
  /** 위치별 범위 정리: 아는 위치·아는 값만 남겨요 */
  function cleanScope(o) { var out = {}; if (o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).forEach(function (k) { if (isKey(k) && SCOPE_IDS.indexOf(o[k]) >= 0) out[k] = o[k]; }); return out; }
  function cleanOff(a) { var seen = {}; return (Array.isArray(a) ? a : []).filter(function (k) { if (typeof k !== 'string' || !isKey(k) || seen[k]) return false; seen[k] = 1; return true; }); }
  /** 합치기(순수): cfg = WEATHER_CONFIG(없어도 돼요) · saved = 선생님 저장값({on?, off?} 또는 null). 저장값에 있는 칸이 먼저예요. */
  function mergePrefs(cfg, saved) {
    cfg = cfg || {}; saved = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    var hasOn = typeof saved.on === 'boolean', hasOff = Array.isArray(saved.off);
    return { on: hasOn ? saved.on : cfg.hangulHooks !== false, off: cleanOff(hasOff ? saved.off : cfg.hangulHooksOff), scope: cleanScope(saved.scope),
      from: { on: hasOn ? 'teacher' : 'config', off: hasOff ? 'teacher' : 'config' } };
  }
  function readSaved() { try { var v = JSON.parse(global.localStorage.getItem(PREF_KEY) || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (e) { return null; } }
  function prefs() { return mergePrefs(global.WEATHER_CONFIG, readSaved()); }
  function changed() { try { global.dispatchEvent(new CustomEvent('jm-hangul-hooks', { detail: prefs() })); } catch (e) {} try { if (doc && doc.body) scan(); } catch (e) {} }
  /** 선생님 저장: p = { on?, off?, scope?:{위치 id: 범위|''(기본 따름)} } — 준 칸만 바꿔요(다른 칸은 그대로, scope 는 위치별로 합쳐요) */
  function setPrefs(p) {
    p = p || {}; var cur = readSaved() || {}, o = {};
    if (typeof cur.on === 'boolean') o.on = cur.on; if (Array.isArray(cur.off)) o.off = cleanOff(cur.off);
    if (typeof p.on === 'boolean') o.on = p.on; if (Array.isArray(p.off)) o.off = cleanOff(p.off);
    var sc = cleanScope(cur.scope);
    if (p.scope && typeof p.scope === 'object') Object.keys(p.scope).forEach(function (k) { if (SCOPE_IDS.indexOf(p.scope[k]) >= 0 && isKey(k)) sc[k] = p.scope[k]; else delete sc[k]; });
    if (Object.keys(sc).length) o.scope = sc;
    try { global.localStorage.setItem(PREF_KEY, JSON.stringify(o)); } catch (e) {}
    changed(); return prefs();
  }
  function resetPrefs() { try { global.localStorage.removeItem(PREF_KEY); } catch (e) {} changed(); return prefs(); }
  function urlOff() { try { return /[?&]hangulhooks=(off|0)(&|$)/.test(global.location.search); } catch (e) { return false; } }
  function on() { return !urlOff() && prefs().on; }
  /** 이 위치의 만들 범위(정하지 않았으면 undefined → 글자 짝꿍 기본 범위) */
  function scopeFor(key) { return prefs().scope[key] || undefined; }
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
    if (ready()) { f.open(doc.body, Object.assign({ words: name, source: name, title: opt.title || title(name), startWord: opt.startWord, scope: opt.scope }, snd())); return true; }
    var d = Dm(); if (!d) { f.open(doc.body, { scope: opt.scope }); return true; }
    d.words(name).then(function (list) {
      var L = global.JMHangulLogic, ws = list.map(function (x) { return x.word; }).filter(function (w) { return !L || !L.wordOk || L.wordOk(w); });
      f.open(doc.body, ws.length ? { words: ws, scope: opt.scope } : { scope: opt.scope });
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
      // 급식판 앱: 위 도구 줄 「가+ 급식 글자」(급식판 .tool 모양 그대로, 56px 이상) · 다 차린 뒤 그림 카드 자리의 메뉴 목록
      '.hh-ga{font-style:normal;display:inline-flex;align-items:center;justify-content:center;flex:none;box-sizing:border-box;width:44px;height:44px;border-radius:50%;border:3px solid #E8CFA6;background:#fff;color:#B4452A;font-family:Jua,"Noto Sans KR","Malgun Gothic",sans-serif;font-size:21px;font-weight:400;line-height:1}' +
      '.hh-ga b{font-weight:400;font-size:.8em;color:#2A6B27;margin-left:1px}' +
      '.tools .hh-slot{margin:0;align-items:stretch}.tools .hh-slot .hh-tool{gap:8px;min-width:56px}' +
      '@media (max-height:660px){.tools .hh-slot .hh-tool{min-height:56px}.tools .hh-slot .hh-tool .hh-ga{width:38px;height:38px;font-size:18px}}' +
      '.side.hh-menus-on>.shelf{display:none}' +
      '.hh-menus{display:grid;font-size:clamp(17px,1.35vw,26px);grid-template-columns:minmax(0,1fr);grid-auto-rows:minmax(56px,auto);gap:8px;align-content:start;min-height:0;overflow:auto;padding:2px;overscroll-behavior:contain}' +
      '.hh-mh{grid-column:1/-1;margin:0;display:flex;align-items:center;gap:8px;min-height:0;font-weight:800;font-size:clamp(16px,1.2vw,22px);color:#7a6a5c}.hh-mh .hh-ga{width:34px;height:34px;font-size:16px;border-width:2px}' +
      '.hh-mb{display:flex;align-items:center;gap:10px;min-height:56px;padding:4px 8px 4px 6px;border:2px solid #e8dccb;border-radius:16px;background:#fffdf8;color:inherit;font:inherit;font-weight:800;font-size:1em;text-align:left;cursor:pointer;touch-action:manipulation}' +
      '.hh-mb:active{transform:scale(.97)}.hh-mb:focus-visible{outline:3px solid #17597F;outline-offset:2px}' +
      '.hh-mb img{width:clamp(44px,3.4vw,64px);height:clamp(44px,3.4vw,64px);object-fit:cover;border-radius:12px;flex:none}' +
      '.hh-mn{flex:1;min-width:0;line-height:1.15;word-break:keep-all;overflow-wrap:anywhere}.hh-mb .hh-ga{margin-left:auto}' +
      '@media (max-aspect-ratio:3/2){.hh-menus{grid-template-columns:repeat(auto-fill,minmax(min(100%,12.5em),1fr))}}' +
      '@media (max-height:660px){.hh-menus{font-size:15px;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(48px,auto);gap:6px}.hh-mh{display:none}.hh-mb{min-height:48px;gap:4px;padding:2px 4px 2px 8px;border-radius:12px}.hh-mn{word-break:normal}.hh-mb img{display:none}.hh-mb .hh-ga{width:32px;height:32px;font-size:15px;border-width:2px}}' +
      'html.hh-flip-open .sf-bar{visibility:hidden!important}'; // 날씨 틀(z 2147482000)이 글자 짝꿍 창(z 2147480900) 위에 뜨지 않게 — 글자 짝꿍이 열린 동안만
    (doc.head || doc.documentElement).appendChild(s);
  }
  function makeButton(host, spot) {
    var f = F(); if (!f || typeof f.button !== 'function') return false;
    try { var r = f.button(host, Object.assign({ provider: spot.p, label: title(spot.p), source: spot.p, scope: scopeFor(spot.key) }, snd())); return !!(r && r.el); } catch (e) { try { console.warn('[글자 짝꿍 연결]', e); } catch (x) {} return false; }
  }
  function slot(cls, spot) { var s = doc.createElement('span'); s.className = cls; s.setAttribute('data-hh', spot.key); s.setAttribute('data-hh-sc', scopeFor(spot.key) || ''); s.addEventListener('click', function () { usage(spot.key); }, true); return s; }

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
    var sc = scopeFor(spot.key);
    try { w = f.mount(el, { item: { id: 'day-' + word, word: word, source: 'day' }, size: 's', scope: sc, openFull: function () { openWords('day', { startWord: word, scope: sc }); } }); } catch (e) { w = null; }
    if (!w || !el.firstChild) { el.remove(); return false; }
    mounted = { el: el, w: w };
    return true;
  }

  // ───────── 급식판 차리기 앱(/tray/) ─────────
  // 세 곳(모두 위치 id 'tray' 하나로 켜고 꺼요): ① 위 도구 줄 「가+ 급식 글자」(늘 보임) ② 다 차린 뒤 오른쪽(아래) 그림 카드 자리에 메뉴별 「가+」(그 메뉴부터)
  //   ③ 칭찬 화면 단추 줄 「가+」. 낱말은 모두 공급자 'meal' = 급식판이 보여 주는 날 메뉴(JMTrayApp.day) → 이번 주 → 없으면 기본 급식 낱말.
  //   차리는 동안 그림 카드는 끌어 놓는 대상이고, 다 차린 뒤 칸을 누르면 따라 쓰기가 열려서 → 칸·카드에는 안 달고, 카드가 다 쓰인 뒤 카드 자리를 메뉴 목록으로 바꿔요.
  var TRAY = { p: 'meal', label: '급식 글자', key: 'tray' };
  var GA = '<i class="hh-ga" aria-hidden="true">가<b>+</b></i>';
  function trayWord(name) { // 메뉴 이름 → 글자 짝꿍 낱말(한글만, 16글자까지). 「요구르트/바나나」처럼 둘이면 앞의 것 — 낱말 목록(meal)도 같은 규칙으로 나눠서 다음 낱말이 뒤의 것이에요
    var d = Dm(), w = '';
    try { w = d && d.cleanMenu ? d.cleanMenu(name)[0] || '' : ''; } catch (e) {}
    if (!w) w = String(name || '').replace(/[^가-힣]/g, '');
    return w.slice(0, 16);
  }
  function trayTop() { // ① 위 도구 줄 맨 앞
    var tools = doc.querySelector('.top .tools');
    if (!tools || tools.querySelector('.hh-slot')) return;
    var s = slot('hh-slot hh-trtop', TRAY);
    s.innerHTML = '<button type="button" class="tool hh-tool" aria-label="오늘 급식으로 글자 만들기" title="오늘 급식으로 글자 만들기">' + GA + '<span>급식 글자</span></button>';
    s.firstChild.addEventListener('click', function () { openWords('meal', { title: title('meal'), scope: scopeFor('tray') }); });
    tools.insertBefore(s, tools.firstChild);
  }
  function dropMenus(side) { var l = side && side.querySelector('.hh-menus'); if (l) l.remove(); if (side) side.classList.remove('hh-menus-on'); }
  function trayMenus() { // ② 다 차린 뒤 메뉴별
    var side = doc.querySelector('#play .side'), A = global.JMTrayApp; if (!side) return;
    var menus = [];
    try { menus = A && A.allPlaced && A.allPlaced() ? A.menus() : []; } catch (e) { menus = []; }
    menus = menus.map(function (m) { return { name: m.name, photo: m.photo, word: trayWord(m.name) }; }).filter(function (m) { return m.word; });
    if (!menus.length) { dropMenus(side); return; }
    var sig = menus.map(function (m) { return m.word; }).join('|'), cur = side.querySelector('.hh-menus');
    if (cur && cur.getAttribute('data-sig') === sig) { side.classList.add('hh-menus-on'); return; }
    if (cur) cur.remove();
    var box = doc.createElement('div'); box.className = 'hh-menus'; box.setAttribute('data-hh', 'tray'); box.setAttribute('data-sig', sig);
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', '메뉴로 글자 만들기');
    box.addEventListener('click', function () { usage('tray'); }, true);
    var esc = function (v) { return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    box.innerHTML = '<p class="hh-mh">' + GA + '메뉴로 글자 만들기</p>' + menus.map(function (m) {
      return '<button type="button" class="hh-mb" data-word="' + esc(m.word) + '" aria-label="' + esc(m.name) + ' 글자 만들기">' +
        (m.photo ? '<img src="' + esc(m.photo) + '" alt="" draggable="false">' : '') + '<span class="hh-mn">' + esc(m.name) + '</span>' + GA + '</button>';
    }).join('');
    [].forEach.call(box.querySelectorAll('img'), function (im) { im.addEventListener('error', function () { im.remove(); }, { once: true }); });
    box.addEventListener('click', function (e) { var b = e.target.closest('.hh-mb'); if (b) openWords('meal', { title: title('meal'), startWord: b.getAttribute('data-word'), scope: scopeFor('tray') }); });
    var shelf = side.querySelector('.shelf'); side.insertBefore(box, shelf ? shelf.nextSibling : null);
    side.classList.add('hh-menus-on');
  }
  function trayDone() { // ③ 칭찬 화면(닫기 앞)
    var row = doc.querySelector('#done .row');
    if (!row || row.querySelector('.hh-slot')) return;
    var s = slot('hh-slot', TRAY);
    row.insertBefore(s, doc.getElementById('doneClose'));
    if (!makeButton(s, TRAY) || !s.firstChild) s.remove();
  }
  function attachTray() {
    if (!doc.querySelector('#app .tools') && !doc.querySelector('#done .row')) return; // 급식판 앱이 아니에요
    if (!spotOn('tray') || !ready()) { dropMenus(doc.querySelector('#play .side')); return; }
    trayTop(); trayMenus(); trayDone();
  }

  // 꺼진 위치(또는 전체 끔)의 단추·위젯은 바로 떼요
  function prune() {
    [].forEach.call(doc.querySelectorAll('.hh-slot[data-hh], .hh-mount[data-hh], .hh-menus[data-hh]'), function (el) {
      if (spotOn(el.getAttribute('data-hh')) && (!el.hasAttribute('data-hh-sc') || el.getAttribute('data-hh-sc') === (scopeFor(el.getAttribute('data-hh')) || ''))) return;   // 위치별 범위가 바뀐 단추는 떼고 다시 붙여요
      if (mounted && mounted.el === el) dropMount();
      if (el.classList.contains('hh-menus') && el.parentNode) el.parentNode.classList.remove('hh-menus-on');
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
    global.addEventListener('jm-tray-change', soon); // 급식판 앱: 날짜·판이 바뀌거나 음식을 놓을 때(다 차렸는지 → 메뉴별 「가+」)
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

  global.JMHangulHooks = { on: on, spotOn: spotOn, scopeFor: scopeFor, SCOPE_IDS: SCOPE_IDS, prefs: prefs, setPrefs: setPrefs, resetPrefs: resetPrefs, mergePrefs: mergePrefs, PLACES: PLACES, PREF_KEY: PREF_KEY,
    openWords: openWords, seedDaySlots: seedDaySlots, recommend: recommend, addRecommended: addRecommended, isGlyph: isGlyph, scan: scan, SPOTS: SPOTS };
  if (doc) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start(); }
})(window);
