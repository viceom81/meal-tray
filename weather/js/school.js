/*
 * school.js — 여러 학교 상황판: 학교 고르기 · 학교 프로필 · 기능 켜기(features) · 학교별 저장 앞말
 * ------------------------------------------------------------------------------------------
 * 약속 문서: docs/multischool-api.md (B팀 허브·C팀 그림이 읽어요)
 * 불러오는 차례(각 페이지 <head>): tour-guard.js → schools/jeongmun.js → schools/baebong.js → js/school.js → (상황판) config.js …
 *
 * 학교 정하기(2026-12-08 개정, docs/school-isolation.md): 주소 ?school=<id> > 상황판 안의 창이면 부모 창의 학교 > 이 탭에서 이어 온 값(sessionStorage 'jm.school.tab',
 *   같은 출처 안에서 넘어온 이동일 때만) > 기본 jeongmun. 기기에 기억하는 값(localStorage 'jm.school')은 더 이상 쓰지 않고 접속할 때 지워요(옛 오염 복구).
 *   → 학교 지정이 없는 새 접속(주소 직접 입력·북마크·설치 앱·새 탭)은 항상 정문이에요.
 *   ※ 주소에 ?school= 값이 있는데 모르는 학교면(오타 등) 정문으로 열지 않고 「학교를 찾을 수 없어요」 안내만 보여요(원칙 3, docs/school-protection.md). ?school= 가 없을 때는 위 차례 그대로.
 * 전역: window.JMSchool { id, profile, isDefault, has(name), get(path, fb), storageKey(k), applyRemote(obj), list(), select(id)=주소 이동, url(href)=학교 값 이어 붙인 주소, patchConfig(cfg),
 *        service(id)={on,ver}=서비스 스위치(docs/school-services.md: 모르는 서비스·프로필에 없는 서비스는 꺼짐) }
 * 저장: 정문(기본)은 아무것도 바꾸지 않아요. 다른 학교면 이 탭의 localStorage·sessionStorage 를 「앞말 붙인 보관함」으로 바꿔 끼워요
 *       (둘러보기 tour-guard.js 와 같은 방식) → 모든 기존 코드가 그대로 학교별 저장을 써요. 공용 칸: 'jm.school' 만.
 * 시험: node test/school/school.test.mjs (이 파일의 순수 함수 JMSchoolCore 를 씀)
 */
(function (root) {
  'use strict';
  var DEFAULT_ID = 'jeongmun';
  var REMEMBER = 'jm.school';            // 옛 「기기에 기억한 학교」 칸 — 더는 쓰지 않아요(접속할 때 지움)
  var TAB = 'jm.school.tab';             // 이 탭(sessionStorage)에서 이어 온 학교 — 새 탭·새 창·앱 재실행에는 안 이어져요
  var REMOTE = 'jm.school.remote';       // 원격 덮어쓰기 보관(학교 앞말 안)
  var SHARED = { 'jm.school': 1 };
  // 정문 전용 기능: 정문 캐릭터 학교가 아니면 프로필에 없을 때 끔
  var JM_ONLY = { jmNews: 1, eventBroadcast: 1, suggest: 1, mascot: 1, busPhrase: 1, devnote: 1 };
  // 서비스 스위치 표(코드에 내장한 최소 정보 — 네트워크로 카탈로그를 불러오지 않아요). services/catalog.json 과 같아야 해요(시험·검사 도구가 확인).
  // scope: all(모든 학교)·selected(고른 학교)·school-only(owner 학교만) / status: planned 는 아직 코드가 없어 항상 꺼짐
  var SERVICES = {
    'traffic-light': { scope: 'all', status: 'planned' },
    'meal-photos': { scope: 'selected', status: 'active' }
  };

  /* ───────── 순수 함수(node 시험) ───────── */
  var Core = {
    DEFAULT_ID: DEFAULT_ID, JM_ONLY: JM_ONLY, SERVICES: SERVICES,
    /** o = { query: '?school=..', parentId, tabId(이 탭에서 이어 온 값 — 같은 출처 이동일 때만 넘겨요), known: {id:1}, def } → { id, from: 'query'|'parent'|'tab'|'default' } (모르는 ?school= 값이면 { id: null, from: 'invalid' })
     *  ※ o.stored(기기에 기억한 값)는 일부러 무시해요: 같은 출처의 주소 없는 접속까지 학교가 바뀌던 사고(2026-12-08)의 원인. */
    resolveId: function (o) {
      o = o || {};
      var known = o.known || {}, def = o.def || DEFAULT_ID, q = null;
      try { q = new URLSearchParams(o.query || '').get('school'); } catch (e) { q = null; }
      q = q ? String(q).trim().toLowerCase() : '';
      // 원칙 3(닫힌 실패): ?school= 가 적혀 있는데 모르는 학교면 다른 학교(정문)로 열지 않아요 → id 없음, 안내 화면만
      if (q && !Object.prototype.hasOwnProperty.call(known, q)) return { id: null, from: 'invalid' };
      if (q && known[q]) return { id: q, from: 'query' };
      if (o.parentId && known[o.parentId]) return { id: o.parentId, from: 'parent' };
      if (o.tabId && known[o.tabId]) return { id: o.tabId, from: 'tab' };
      return { id: known[def] ? def : (Object.keys(known)[0] || def), from: 'default' };
    },
    /** 이동해 온 곳(document.referrer)이 같은 출처의 우리 페이지인가(주소 직접 입력·북마크·설치 앱 시작은 referrer 가 비어 false) */
    refSameOrigin: function (ref, origin) { return !!(ref && origin && String(ref).indexOf(String(origin) + '/') === 0); },
    /** 옛 기억 칸 지우기: 지웠으면 true */
    migrateLegacy: function (store) { try { if (store && store.getItem(REMEMBER) != null) { store.removeItem(REMEMBER); return true; } } catch (e) {} return false; },
    /** 학교(id)가 정문이 아니면 같은 사이트 안 주소에 ?school=<id> 를 이어 붙여요. 정문·다른 사이트·이미 school 이 있는 주소·mailto 등은 그대로. */
    withSchool: function (href, id, baseHref, siteBase) {
      try {
        if (!id || id === DEFAULT_ID || href == null || href === '') return href;
        var h = String(href); if (h.charAt(0) === '#') return href;
        var b = new URL(baseHref), x = new URL(h, b);
        if (x.origin !== b.origin || (siteBase && x.pathname.indexOf(siteBase) !== 0)) return href;
        if (x.searchParams.has('school')) return href;
        x.searchParams.set('school', id); return x.href;
      } catch (e) { return href; }
    },
    /** 학교 바꾸기 주소: 지금 주소에서 school 값만 바꿔요 */
    switchUrl: function (baseHref, nid) { var u = new URL(baseHref); u.searchParams.set('school', nid); return u.href; },
    storageKey: function (profile, k) { var p = (profile && profile.storagePrefix) || ''; k = String(k); return (!p || SHARED[k]) ? k : p + k; },
    /** 주소 시험값 ?feat=이름:off,이름:on → { 이름: bool } */
    parseFeat: function (query) {
      var out = {}, v = null;
      try { v = new URLSearchParams(query || '').get('feat'); } catch (e) { v = null; }
      String(v || '').split(',').forEach(function (s) {
        var m = /^\s*([A-Za-z][\w-]*)\s*:\s*(on|off|1|0|true|false)\s*$/.exec(s);
        if (m) out[m[1]] = /^(on|1|true)$/.test(m[2]);
      });
      return out;
    },
    /** 원격 덮어쓰기 정리: true/false 값만 */
    cleanFeatures: function (f) {
      var out = {};
      if (!f || typeof f !== 'object') return out;
      Object.keys(f).forEach(function (k) { if (/^[A-Za-z][\w-]*$/.test(k) && typeof f[k] === 'boolean') out[k] = f[k]; });
      return out;
    },
    /** 허브가 준 bell·offDays·notice 모양 확인(틀리면 null = 프로필 값) */
    cleanExtra: function (k, v) {
      if (v == null || typeof v !== 'object') return null;
      var HM = /^\d{1,2}:\d{2}$/, YMD = /^\d{4}-\d{2}-\d{2}$/;
      if (k === 'bell') {
        if (!v.tables || typeof v.tables !== 'object') return null;
        var okT = Object.keys(v.tables).every(function (t) { return Array.isArray(v.tables[t]) && v.tables[t].every(function (r) { return r && HM.test(r.from) && HM.test(r.to) && typeof r.label === 'string'; }); });
        return okT ? JSON.parse(JSON.stringify(v)) : null;
      }
      if (k === 'offDays') return Array.isArray(v) && v.every(function (r) { return Array.isArray(r) && r.length === 2 && YMD.test(r[0]) && YMD.test(r[1]); }) ? v.map(function (r) { return [r[0], r[1]]; }) : null;
      if (k === 'notice') return typeof v.text === 'string' && v.text.trim() ? { text: v.text.trim().slice(0, 120), until: typeof v.until === 'string' || typeof v.until === 'number' ? v.until : '' } : null;
      return null;
    },
    /** 한 줄 공지가 지금 보일 때인지(until: 'YYYY-MM-DD'·'YYYYMMDD'·ms, 없으면 계속) */
    noticeOn: function (n, now) {
      if (!n || !n.text) return false; if (n.until === '' || n.until == null) return true;
      var d = now || new Date(), u = n.until;
      if (typeof u === 'number') return d.getTime() <= u;
      var m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(String(u)); if (!m) return true;
      return d.getTime() < new Date(+m[1], +m[2] - 1, +m[3] + 1).getTime();
    },
    /** 프로필 < 원격 < 주소 */
    mergeFeatures: function (profileF, remoteF, urlF) { return Object.assign({}, profileF || {}, Core.cleanFeatures(remoteF), Core.cleanFeatures(urlF)); },
    /** 서비스 스위치: 프로필 services[id] = { on, ver } 를 봐요. 표(table, 기본 SERVICES)에 없거나 프로필에 없거나 on 이 true 가 아니면 꺼짐(닫힌 기본값).
     *  school-only 는 owner 학교에서만, planned(코드 없음)는 항상 꺼짐. → { on, ver, why } (why: 꺼진 까닭 — 'unknown'|'unset'|'planned'|'not-owner') */
    service: function (profile, id, table) {
      var own = Object.prototype.hasOwnProperty, tb = table || SERVICES, off = function (why) { return { on: false, ver: '', why: why }; };
      if (typeof id !== 'string' || !own.call(tb, id)) return off('unknown');
      var def = tb[id], sv = profile && profile.services && typeof profile.services === 'object' && own.call(profile.services, id) ? profile.services[id] : null;
      if (!sv || sv.on !== true) return off('unset');
      if (def.status === 'planned') return off('planned');
      if (def.scope === 'school-only' && (!def.owner || !profile || profile.id !== def.owner)) return off('not-owner');
      return { on: true, ver: typeof sv.ver === 'string' ? sv.ver : '', why: '' };
    },
    has: function (profile, merged, name) {
      if (merged && Object.prototype.hasOwnProperty.call(merged, name)) return !!merged[name];
      if (JM_ONLY[name] && profile && profile.character !== 'jeongmun') return false;
      return true;
    },
    get: function (obj, path, fb) {
      var cur = obj, parts = String(path || '').split('.');
      for (var i = 0; i < parts.length; i++) { if (cur == null || typeof cur !== 'object' || !(parts[i] in cur)) return fb; cur = cur[parts[i]]; }
      return cur === undefined ? fb : cur;
    },
    /** 원격 덮어쓰기 병합: prev = 보관값({rev, features, at}) · obj = 서버가 준 것 · id = 지금 학교 → { next, changed: [이름…], skip } */
    remoteMerge: function (prev, obj, id) {
      prev = prev && typeof prev === 'object' ? prev : { features: {} };
      if (!obj || typeof obj !== 'object') return { next: prev, changed: [], skip: 'bad' };
      if (obj.id && obj.id !== id) return { next: prev, changed: [], skip: 'other-school' };
      if (obj.rev != null && obj.rev !== '' && prev.rev === obj.rev) return { next: prev, changed: [], skip: 'same-rev' };
      var clearF = obj.features === null, rep = !!obj.replace || clearF; // features: null = 원격 기능 값 지우기(프로필 값으로)
      var nf = Core.cleanFeatures(obj.features), of = prev.features || {}, changed = [];
      Object.keys(nf).forEach(function (k) { if (of[k] !== nf[k]) changed.push(k); });
      if (rep) Object.keys(of).forEach(function (k) { if (!(k in nf)) changed.push(k); });
      var merged = rep ? nf : Object.assign({}, of, nf);
      var next = { features: merged, rev: obj.rev == null ? (prev.rev || '') : obj.rev, at: obj.at || Date.now() };
      // 허브 학교 설정(docs/hub.md 4장): 시정표(bell)·방학(offDays)·한 줄 공지(notice) — replace 면 없는(null) 칸은 프로필 값으로
      ['bell', 'offDays', 'notice'].forEach(function (k) {
        var v = Core.cleanExtra(k, obj[k]), had = prev[k] != null ? prev[k] : null;
        var val = (obj.replace || k in obj) ? v : had;
        if (val != null) next[k] = val;
        if (JSON.stringify(val) !== JSON.stringify(had)) changed.push(k);
      });
      return { next: next, changed: changed, skip: changed.length ? '' : 'same' };
    },
    /** 상황판 설정(WEATHER_CONFIG)에 학교 프로필을 덮어써요. 정문 프로필이면 결과가 지금 config.js 와 똑같아야 해요(시험). */
    patchConfig: function (cfg, p, has) {
      if (!cfg || !p) return cfg;
      has = has || function () { return true; };
      var S = p.servers || {};
      function set(o, k, v) { if (o && v !== undefined) o[k] = v; }
      set(cfg, 'school', p.name);
      if (cfg.kma) { set(cfg.kma, 'lat', p.lat); set(cfg.kma, 'lon', p.lon); if (p.kma) { set(cfg.kma, 'nx', p.kma.nx); set(cfg.kma, 'ny', p.kma.ny); } }
      if (cfg.air) set(cfg.air, 'stationName', p.airStation);
      if (cfg.news) { set(cfg.news, 'atpt', p.atpt); set(cfg.news, 'school', p.code); if (p.level && p.level !== 'sps') cfg.news.course = ''; }
      cfg.visitApiUrl = has('visitors') ? (S.visitorsUrl || '') : '';
      cfg.statApiUrl = has('stats') ? (S.statsUrl || '') : '';
      if (cfg.notices) {
        if (!has('jmNews')) cfg.notices.staticItems = [];
        if (p.courses && p.courses.length && p.courses.indexOf(cfg.notices.course) < 0 && cfg.notices.course !== '전체') cfg.notices.course = p.courses[0] === '전공과' ? '전공' : p.courses[0];
      }
      if (cfg.eventBroadcast && !has('eventBroadcast')) { cfg.eventBroadcast.enabled = false; cfg.eventBroadcast.events = []; }
      if (cfg.todayBoard && !has('eventBroadcast')) { cfg.todayBoard.enabled = false; cfg.todayBoard.boards = []; }
      if (cfg.suggestBox) {
        cfg.suggestBox.msgApiUrl = has('msgbox') ? (S.msgApiUrl || '') : '';
        if (!has('suggest')) { cfg.suggestBox.url = ''; cfg.suggestBox.embed = ''; }
        if (!has('msgbox') && !has('suggest')) cfg.suggestBox.enabled = false;
        if (p.msgboxSchool) cfg.suggestBox.school = p.msgboxSchool;
      }
      if (cfg.feedback && p.openchatUrl) cfg.feedback.openchatUrl = p.openchatUrl;
      var LY = p.scene && p.scene.layout;
      if (LY && LY.suggestBox && cfg.suggestBox) { if (LY.suggestBox.x != null) cfg.suggestBox.x = LY.suggestBox.x; if (LY.suggestBox.y != null) cfg.suggestBox.y = LY.suggestBox.y; }
      if (cfg.control) { if (!has('remote')) cfg.control.enabled = false; set(cfg.control, 'apiUrl', S.controlUrl); }
      if (cfg.gallery) { set(cfg.gallery, 'base', S.galleryBase); if (S.galleryBase) cfg.gallery.rulesUrl = S.galleryBase + 'rules.json'; cfg.gallery.backend = has('galleryUpload') ? (S.galleryBackend || '') : ''; if (!has('gallery')) cfg.gallery.base = ''; }
      if (cfg.pollPlan && Array.isArray(p.offDays)) cfg.pollPlan.offDays = p.offDays.map(function (r) { return r.slice(); });
      if (p.bell && p.bell.tables && cfg.bell) {
        // 시정표 표·과정 연결·요일별 마지막 교시(dayLast)·하교(leave)·특별일(special)·학년군(gradeGroup) 모두 프로필 값으로(bell.js 가 읽어요)
        Object.keys(p.bell).forEach(function (k) { if (k !== 'source' && p.bell[k] != null) cfg.bell[k] = JSON.parse(JSON.stringify(p.bell[k])); });
      }
      if (cfg.bell && cfg.bell.tables && !has('busPhrase')) {
        Object.keys(cfg.bell.tables).forEach(function (t) { (cfg.bell.tables[t] || []).forEach(function (r) { if (r && r.say && /버스/.test(r.say)) r.say = '오늘 수업이 끝났어요. 집에 갈 준비를 해요'; }); });
      }
      if (!has('mascot')) {
        if (cfg.mascotOutfit) cfg.mascotOutfit.enabled = false;
        if (cfg.studyReady) cfg.studyReady.mascot = false;
      }
      if (p.character && p.character !== 'jeongmun') cfg.ledItems = ['{today}이에요'];
      return cfg;
    },
    /** 앞말 붙인 보관함(진짜 Storage 를 감싸요) */
    makePrefixedStorage: function (real, P) {
      function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
      function rk(k) { k = String(k); return SHARED[k] ? k : P + k; }
      function keys() { var out = []; try { for (var i = 0; i < real.length; i++) { var k = real.key(i); if (k && k.indexOf(P) === 0) out.push(k.slice(P.length)); } } catch (e) {} return out; }
      var api = {
        getItem: function (k) { return real.getItem(rk(k)); },
        setItem: function (k, v) { real.setItem(rk(k), String(v)); },
        removeItem: function (k) { real.removeItem(rk(k)); },
        clear: function () { keys().forEach(function (k) { real.removeItem(P + k); }); },
        key: function (i) { var ks = keys(); i = Math.floor(+i); return i >= 0 && i < ks.length ? ks[i] : null; }
      };
      Object.defineProperty(api, 'length', { get: function () { return keys().length; }, configurable: true });
      if (typeof Proxy !== 'function') return api;
      return new Proxy(api, {
        get: function (t, k) { if (k in t) return t[k]; if (typeof k === 'string') { var v = real.getItem(rk(k)); return v == null ? undefined : v; } return undefined; },
        set: function (t, k, v) { if (k in t) return true; t.setItem(k, v); return true; },
        deleteProperty: function (t, k) { t.removeItem(k); return true; },
        has: function (t, k) { return (k in t) || (typeof k === 'string' && real.getItem(rk(k)) != null); },
        ownKeys: function () { return keys(); },
        getOwnPropertyDescriptor: function (t, k) { if (typeof k === 'string' && !(k in t)) { var v = real.getItem(rk(k)); if (v != null) return { value: v, writable: true, enumerable: true, configurable: true }; } return undefined; }
      });
    }
  };

  if (typeof module === 'object' && module.exports) { module.exports = Core; }
  var W = root && root.document ? root : null;
  if (!W) return;
  W.JMSchoolCore = Core;

  /* ───────── 브라우저: 학교 정하기 ───────── */
  var REG = W.JM_SCHOOLS || {};
  var known = {}; Object.keys(REG).forEach(function (k) { known[k] = 1; });
  if (!known[DEFAULT_ID]) { REG[DEFAULT_ID] = { id: DEFAULT_ID, name: '서울정문학교', short: '정문', boardName: '정문학교 상황판', character: 'jeongmun', features: {}, storagePrefix: '' }; known[DEFAULT_ID] = 1; }
  var RL = null, RS = null;
  try { RL = W.localStorage; } catch (e) {}
  try { RS = W.sessionStorage; } catch (e) {}
  var tourOn = !!(W.JMTour && W.JMTour.on);
  var parentId = null;
  try { if (W.parent && W.parent !== W && W.parent.JMSchool) parentId = W.parent.JMSchool.id; } catch (e) {}
  // 옛 「기기에 기억한 학교」 칸은 읽지 않고 지워요(이 기기가 이미 오염됐어도 정문 주소로 열면 바로 정문). 둘러보기(tour)에서는 가짜 보관함이라 건드리지 않아요.
  if (!tourOn) Core.migrateLegacy(RL);
  var tabId = null;
  if (!tourOn && RS && Core.refSameOrigin(W.document.referrer, W.location.origin)) { try { tabId = RS.getItem(TAB); } catch (e) {} }
  var pick = Core.resolveId({ query: W.location.search, parentId: parentId, tabId: tabId, known: known });
  if (pick.from === 'invalid') {
    // 원칙 3: 모르는 학교 주소 → 정문 등 다른 학교로 열지 않고 안내만(학교 이름·그림·저장소 값 없음). 나머지 스크립트는 멈추고, 혹시 실행돼도 아무것도 안 하는 JMSchool·메모리 보관함만 봐요.
    var memS = function () { var m = {}; return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; }, clear: function () { m = {}; }, key: function () { return null; }, length: 0 }; };
    var defI = function (name, val) { try { Object.defineProperty(W, name, { configurable: true, enumerable: true, get: function () { return val; }, set: function () {} }); } catch (e) {} };
    defI('localStorage', memS()); defI('sessionStorage', memS());
    W.JMSchool = { id: '', from: 'invalid', invalid: true, isDefault: false, profile: {}, has: function () { return false; }, get: function (p, fb) { return fb; }, storageKey: function (k) { return k; }, list: function () { return []; }, select: function () { return false; }, url: function (h) { return h; },
      applyRemote: function () { return { changed: [], skip: 'invalid' }; }, patchConfig: function (c) { return c; }, noticeText: function () { return ''; }, title: function (t) { return t; }, service: function () { return { on: false, ver: '' }; } };
    try {
      var dn = W.document, hn = dn.documentElement;
      dn.title = '학교를 찾을 수 없어요';
      [].forEach.call(dn.querySelectorAll('link[rel~="icon"],link[rel="manifest"],link[rel="apple-touch-icon"],meta[name="description"]'), function (e) { if (e.parentNode) e.parentNode.removeChild(e); });
      var cssN = dn.createElement('style'); cssN.id = 'jmSchoolNotFoundCss'; cssN.textContent = 'html>body{display:none!important}html,body{background:#f4f4f2!important}#jmSchoolNotFound{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;background:#f4f4f2;color:#222;font:700 36px/1.7 sans-serif;text-align:center}';
      hn.appendChild(cssN);
      var boxN = dn.createElement('div'); boxN.id = 'jmSchoolNotFound'; boxN.setAttribute('role', 'alert');
      boxN.appendChild(dn.createTextNode('이 주소의 학교를 찾을 수 없어요.')); boxN.appendChild(dn.createElement('br')); boxN.appendChild(dn.createTextNode('주소를 확인해 주세요.'));
      hn.appendChild(boxN);
    } catch (e) {}
    // 나머지 HTML(뒤따르는 스크립트·본문)을 읽지 않게 막기: 닫히지 않는 plaintext 를 써 넣으면 파서가 나머지를 모두 글자로 삼켜요(본문은 숨겨 둬요)(window.stop() 은 화면이 안 그려져서 안 써요). 파서가 끝난 뒤라면 stop 만.
    try { if (W.document.readyState === 'loading') W.document.write('<plaintext>'); else if (typeof W.stop === 'function') W.stop(); } catch (e) {}
    return;
  }
  // 이 탭에 이어 두기(다른 페이지로 넘어가도 유지): 정문이면 지워요
  if (!tourOn && RS) { try { if (pick.id === DEFAULT_ID) RS.removeItem(TAB); else RS.setItem(TAB, pick.id); } catch (e) {} }
  var id = pick.id, base = REG[id];
  var isDefault = id === DEFAULT_ID;

  /* 학교별 저장: 다른 학교면 이 탭의 저장소를 앞말 보관함으로 */
  var P = base.storagePrefix || (isDefault ? '' : 'jm.sch.' + id + ':');
  if (P && !tourOn && RL) {
    var LS = Core.makePrefixedStorage(RL, P), SS = RS ? Core.makePrefixedStorage(RS, P) : null;
    var def = function (name, val) { try { Object.defineProperty(W, name, { configurable: true, enumerable: true, get: function () { return val; }, set: function () {} }); } catch (e) {} };
    def('localStorage', LS); if (SS) def('sessionStorage', SS);
    // 다른 창에서 온 storage 이벤트: 우리 학교 칸이면 앞말을 뗀 이름으로 다시 보내고, 다른 학교 칸이면 감춰요
    W.addEventListener('storage', function (e) {
      if (e.__jmSchool) return;
      var k = e.key;
      if (k == null || SHARED[k]) return;
      e.stopImmediatePropagation();
      if (k.indexOf(P) !== 0) return;
      try { var ev = new StorageEvent('storage', { key: k.slice(P.length), oldValue: e.oldValue, newValue: e.newValue, url: e.url }); ev.__jmSchool = true; W.dispatchEvent(ev); } catch (er) {}
    }, true);
  }
  function ls() { try { return W.localStorage; } catch (e) { return null; } }

  var SITE = '/';
  try { var cs = W.document.currentScript; if (cs && cs.src) SITE = new URL('../../', cs.src).pathname; else { var mm = /^(.*?\/)(?:weather|tray|calendar|timetable|special|hangul|hub|baebong)\//.exec(W.location.pathname); SITE = mm ? mm[1] : W.location.pathname.replace(/[^\/]*$/, ''); } } catch (e) {}
  var urlF = Core.parseFeat(W.location.search);
  var remote = null; try { remote = JSON.parse((ls() && ls().getItem(REMOTE)) || 'null'); } catch (e) { remote = null; }
  var profile = JSON.parse(JSON.stringify(base));
  function recompute() {
    profile.features = Core.mergeFeatures(base.features, remote && remote.features, urlF);
    ['bell', 'offDays', 'notice'].forEach(function (k) { var v = remote && remote[k] != null ? remote[k] : base[k]; profile[k] = v == null ? null : JSON.parse(JSON.stringify(v)); });
    if (!profile.notice) delete profile.notice;
  }
  recompute();

  var svcWarned = {};
  var base0 = { bell: null }; // config.js 의 처음 시정표(허브 시정표를 지우면 이것 + 프로필로 돌아가요)
  var api = {
    id: id, from: pick.from, isDefault: isDefault, profile: profile,
    has: function (name) { return Core.has(profile, profile.features, name); },
    get: function (path, fb) { return Core.get(profile, path, fb); },
    storageKey: function (k) { return Core.storageKey({ storagePrefix: P }, k); },
    list: function () { return Object.keys(REG).map(function (k) { return { id: k, name: REG[k].name, short: REG[k].short }; }); },
    // 학교 바꾸기 = 그 학교 주소로 이동(저장하지 않아요): 정문도 ?school=jeongmun 으로 가서 이 탭의 이어짐을 풀어요
    select: function (nid) { if (!known[nid]) return false; try { W.location.assign(Core.switchUrl(W.location.href, nid)); } catch (e) { return false; } return true; },
    // 같은 사이트 안 주소에 이 학교 값(?school=)을 이어 붙인 주소(정문이면 그대로)
    url: function (href) { return Core.withSchool(href, id, W.location.href, SITE); },
    applyRemote: function (obj) {
      var r = Core.remoteMerge(remote, obj, id);
      if (r.skip) return { changed: [], skip: r.skip };
      remote = r.next;
      try { var s = ls(); if (s) { if (Object.keys(remote.features || {}).length || remote.rev) s.setItem(REMOTE, JSON.stringify(remote)); else s.removeItem(REMOTE); } } catch (e) {}
      recompute();
      try {
        var C = W.WEATHER_CONFIG;
        if (C && (r.changed.indexOf('bell') >= 0 || r.changed.indexOf('offDays') >= 0)) {
          var tmp = Core.patchConfig(JSON.parse(JSON.stringify({ bell: base0.bell, pollPlan: { offDays: [] } })), profile, api.has);
          if (C.bell && tmp.bell) { Object.keys(C.bell).forEach(function (k) { delete C.bell[k]; }); Object.assign(C.bell, tmp.bell); }
          if (C.pollPlan && tmp.pollPlan) C.pollPlan.offDays = tmp.pollPlan.offDays;
        }
      } catch (e) {}
      try { W.dispatchEvent(new CustomEvent('jm-school-change', { detail: { features: profile.features, changed: r.changed } })); } catch (e) {}
      return { changed: r.changed, skip: '' };
    },
    // 서비스 스위치(docs/school-services.md): 모르는 서비스·프로필에 없는 서비스는 꺼짐, school-only 는 owner 학교 밖에서 켜져 있어도 꺼짐(콘솔 경고는 서비스 id 만, 1회)
    service: function (sid) {
      var r = Core.service(base, sid);
      if (r.why === 'not-owner' && !svcWarned[sid]) { svcWarned[sid] = 1; try { if (W.console && W.console.warn) W.console.warn('[JMSchool] 서비스 ' + sid + ': 이 학교에서는 켤 수 없는 서비스예요(소유 학교 전용). 꺼진 것으로 처리해요.'); } catch (e) {} }
      return { on: r.on, ver: r.ver };
    },
    patchConfig: function (cfg) { try { base0.bell = cfg && cfg.bell ? JSON.parse(JSON.stringify(cfg.bell)) : null; } catch (e) {} return Core.patchConfig(cfg, profile, api.has); },
    noticeText: function (now) { return Core.noticeOn(profile.notice, now) ? profile.notice.text : ''; },
    // 제목 글자 바꾸기: 「정문학교 상황판」·「서울정문학교」 → 이 학교 이름(정문이면 그대로)
    title: function (s) {
      s = String(s == null ? '' : s); if (isDefault || s.indexOf('정문') < 0) return s;
      var bn = profile.boardName || (profile.short + ' 상황판');
      return s.replace(/서울정문학교 상황판/g, bn).replace(/정문학교 상황판/g, bn).replace(/서울정문학교/g, profile.name).replace(/정문 상황판/g, profile.appShort || bn)
        .replace(/정문 소식/g, '학교 소식').replace(/정문 관리자/g, '관리자').replace(/정문학교/g, profile.short || profile.name);
    }
  };
  W.JMSchool = api;

  // 문서 표시: 학교 id·캐릭터(정이·무니 숨김 CSS 가 봐요)
  try {
    var h = W.document.documentElement;
    h.setAttribute('data-school', id);
    if (!api.has('mascot')) h.classList.add('jm-no-mascot');
    if (!isDefault) {
      // 끈 기능마다 jm-off-<이름> 표시 + 그 표시로 숨기는 작은 규칙(정문은 아무것도 붙지 않아요)
      Object.keys(Core.mergeFeatures(base.features, null, null)).concat(Object.keys(JM_ONLY)).forEach(function (k) { if (!api.has(k)) h.classList.add('jm-off-' + k); });
      var CO = profile.bell && profile.bell.courseOptions;
      if (profile.courses && profile.courses.length === 1 && !(CO && CO.length > 1)) h.classList.add('jm-one-course');
      var css = [
        // 정이·무니 그림(장면·말풍선·창 도우미·옷차림 사람 그림)
        'html.jm-no-mascot img[src*="img/mascot/"],html.jm-no-mascot img[src*="img/people/"],html.jm-no-mascot img[src*="jeongmuni"],html.jm-no-mascot #mascot .m-acc,html.jm-no-mascot #mascot .md-picket{display:none!important}',
        'html.jm-school-other img[src*="img/plates/"],html.jm-school-other img[src*="img/plates_tod/"],html.jm-school-other img[src*="img/season/"],html.jm-school-other img[src*="img/scene/emblem"]{display:none!important}',
        // 학교 그림(engine/wide_* · tall_*): 정문 /wide/ · /tall/ 규칙과 같은 자리(css/style.css)
        '.art img[src*="/engine/wide_"],#envPlates img[src*="/engine/wide_"]{left:-480px;width:2880px}',
        '.art img[src*="/engine/tall_"],#envPlates img[src*="/engine/tall_"]{top:-756px;height:2592px}',
        // 메시지함 우체통: 정문 개발자 각인·서명은 정문 화면에만(다른 학교는 「메시지함」 글자만)
        'html.jm-school-other .sg-engrave,html.jm-school-other .sg-dev{display:none!important}',
        'html.jm-off-visitors #visPill,html.jm-off-visitors #visRow{display:none!important}',
        'html.jm-off-eventBroadcast #ecRow,html.jm-off-eventBroadcast #mdSpecialRow{display:none!important}',
        'html.jm-off-jmNews .nv-sec,html.jm-off-jmNews .nv-seg[aria-label="정문 소식 보기"],html.jm-off-jmNews #nvPin,html.jm-off-jmNews #nvMsg{display:none!important}',
        'html.jm-one-course .nv-course{display:none!important}',
        '.jm-school-badge{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:4px 6px 8px;padding:6px 10px;border-radius:12px;background:#EEF6EA;color:#2d4a2b;font:600 20px/1.3 sans-serif}',
        '.jm-school-badge b{font-weight:800}',
        '.jm-school-badge button{flex:none;min-height:40px;padding:0 12px;border:2px solid #9CB896;border-radius:10px;background:#fff;color:#2d4a2b;font:600 18px sans-serif;cursor:pointer}',
        'html.jm-no-mascot #mascot.neutral .m-body{filter:drop-shadow(0 4px 6px rgba(0,0,0,.25))}',
        // 중립 배경(학교 그림이 아직 없을 때): CSS 하늘·땅 — 정문 앞모습·계절 나무·창 불빛은 안 보여요
        'html.jm-scene-neutral #bgLayer img,html.jm-scene-neutral #seasonLayer img,html.jm-scene-neutral #envPlates .env-g,html.jm-scene-neutral #nightLights,html.jm-scene-neutral .bg-emblem,html.jm-scene-school #seasonLayer img{display:none!important}',
        'html.jm-scene-neutral #bgLayer{background:linear-gradient(180deg,#7fbbe6 0%,#bfe0f5 52%,#e4f2fb 63%,#a5d07a 63.2%,#86bd5a 80%,#6ea547 100%)}',
        'html.jm-scene-neutral body.tod-dawn #bgLayer{background:linear-gradient(180deg,#8fa6d6 0%,#f3c6b4 55%,#fbe3cf 63%,#93b46e 63.2%,#6f9a4c 100%)}',
        'html.jm-scene-neutral body.tod-sunset #bgLayer{background:linear-gradient(180deg,#5d74b8 0%,#f39a6b 52%,#fbd09b 63%,#86a35c 63.2%,#5d7f3c 100%)}',
        'html.jm-scene-neutral body.tod-night #bgLayer{background:linear-gradient(180deg,#0b1736 0%,#1f3466 55%,#2c4677 63%,#26402a 63.2%,#1a2e1d 100%)}'
      ].join('\n');
      var LY = profile.scene && profile.scene.layout;
      if (LY) {
        if (LY.led) css += '\nhtml.jm-scene-school #led{' + (LY.led.left != null ? 'left:' + (+LY.led.left) + 'px;' : '') + (LY.led.top != null ? 'top:' + (+LY.led.top) + 'px;' : '') + (LY.led.width != null ? 'width:' + (+LY.led.width) + 'px;' : '') + '}';
        if (LY.hideGalleryDoor) css += '\nhtml.jm-school-other #geEntry{display:none!important}'; // 「에이랩」 문 글씨는 정문 그림 전용(에이랩은 메뉴 단추로)
      }
      var st = W.document.createElement('style'); st.id = 'jmSchoolCss'; st.textContent = css;
      (W.document.head || W.document.documentElement).appendChild(st);
    }
    if (!isDefault) {
      h.classList.add('jm-school-other');
      // 배봉초 전용 반 명패(깃발 자리): 상황판(weather/) 화면에서만, 배봉일 때만 따로 불러와요 — 정문은 이 파일을 받지도 않아요(css/baebong-plate.css · js/baebong-plate.js)
      try {
        var bcs = W.document.currentScript;
        if (id === 'baebong' && bcs && bcs.src && /\/weather\/(?:index\.html)?$/.test(W.location.pathname)) {
          var bl = W.document.createElement('link'); bl.rel = 'stylesheet'; bl.href = new URL('../css/baebong-plate.css?v=20261208-bb1', bcs.src).href;
          (W.document.head || W.document.documentElement).appendChild(bl);
          var bs = W.document.createElement('script'); bs.src = new URL('baebong-plate.js?v=20261208-bb1', bcs.src).href; bs.async = false;
          (W.document.head || W.document.documentElement).appendChild(bs);
        }
      } catch (e) {}
      // 학교 값 이어 붙이기(정문은 아무것도 안 해요): 같은 사이트 안 링크·window.open 에 ?school=<id> 를 붙여서, 새 탭·가운데 클릭·주소 복사로 가도 이 학교가 유지돼요
      try {
        var carryEl = function (ev) {
          var t = ev.target, a = t && t.closest ? t.closest('a[href]') : null;
          if (!a || a.hasAttribute('download')) return;
          var raw = a.getAttribute('href'), nu = Core.withSchool(raw, id, W.location.href, SITE);
          if (nu !== raw) a.setAttribute('href', nu);
        };
        ['mousedown', 'touchstart', 'click', 'auxclick', 'contextmenu', 'focusin', 'keydown'].forEach(function (t) { W.document.addEventListener(t, carryEl, true); });
        var ow = W.open;
        if (typeof ow === 'function') W.open = function (u) { var a = [].slice.call(arguments); if (typeof a[0] === 'string' && a[0]) a[0] = Core.withSchool(a[0], id, W.location.href, SITE); return ow.apply(W, a); };
      } catch (e) {}
      // 설정 메뉴: 지금 학교 이름 + 정문으로 돌아가기(정문 화면에는 나오지 않아요)
      var badge = function () {
        try {
          var menu = W.document.getElementById('sndMenu');
          if (!menu || menu.querySelector('#jmSchoolBadge')) return;
          var d = W.document.createElement('div'); d.id = 'jmSchoolBadge'; d.className = 'jm-school-badge';
          var sp = W.document.createElement('span'); sp.appendChild(W.document.createTextNode('지금 화면: ')); var bb = W.document.createElement('b'); bb.textContent = profile.name; sp.appendChild(bb);
          var bt = W.document.createElement('button'); bt.type = 'button'; bt.id = 'jmSchoolBack'; bt.textContent = '정문 화면으로';
          bt.addEventListener('click', function () { api.select(DEFAULT_ID); });
          d.appendChild(sp); d.appendChild(bt);
          var hd = menu.querySelector('.snd-head'); if (hd && hd.nextSibling) menu.insertBefore(d, hd.nextSibling); else menu.appendChild(d);
        } catch (e) {}
      };
      if (W.document.readyState === 'loading') W.document.addEventListener('DOMContentLoaded', badge); else badge();
      var fix = function () {
        try {
          if (W.document.title) W.document.title = api.title(W.document.title);
          var md = W.document.querySelector('meta[name="description"]'); if (md) md.setAttribute('content', api.title(md.getAttribute('content')));
          // 화면 글자: 「정문 소식」→「학교 소식」, 「정문학교 상황판」·「서울정문학교」→ 이 학교 이름 — 처음 HTML + 나중에 그려지는 창(MutationObserver)
          if (W.document.body && W.document.createTreeWalker) {
            var fixText = function (rootN) {
              if (!rootN) return;
              if (rootN.nodeType === 3) { if (rootN.nodeValue && rootN.nodeValue.indexOf('정문') >= 0) { var nv = api.title(rootN.nodeValue); if (nv !== rootN.nodeValue) rootN.nodeValue = nv; } return; }
              if (rootN.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(rootN.nodeName)) return;
              var tw = W.document.createTreeWalker(rootN, 4), nd;
              while ((nd = tw.nextNode())) { var v = nd.nodeValue; if (v && v.indexOf('정문') >= 0) { var v2 = api.title(v); if (v2 !== v) nd.nodeValue = v2; } }
              var els = rootN.querySelectorAll ? [rootN].concat([].slice.call(rootN.querySelectorAll('[aria-label*="정문"],[title*="정문"],[alt*="정문"],[data-jm-feedback*="정문"]'))) : [];
              els.forEach(function (e) { ['aria-label', 'title', 'alt', 'data-jm-feedback'].forEach(function (a) { var v = e.getAttribute && e.getAttribute(a); if (v && v.indexOf('정문') >= 0) e.setAttribute(a, api.title(v)); }); });
            };
            fixText(W.document.body);
            if (W.MutationObserver) new W.MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === 'characterData') fixText(m.target); else [].forEach.call(m.addedNodes, fixText); }); })
              .observe(W.document.body, { childList: true, subtree: true, characterData: true });
          }
          var sel = W.document.getElementById('nvCourse'); // 설정 메뉴 「과정」 → 이 학교의 학년군(예: 배봉초 1~3학년 · 4~6학년)
          if (sel && CO && CO.length) {
            sel.innerHTML = CO.map(function (o) { return '<option value="' + String(o.v).replace(/"/g, '') + '">' + String(o.t).replace(/</g, '&lt;') + '</option>'; }).join('');
            var lab = sel.parentNode && sel.parentNode.querySelector('span'); if (lab) lab.innerHTML = '학년군 <small>시정표</small>';
          }
          var mf = W.document.querySelector('link[rel="manifest"]');
          if (mf && profile.manifest && mf.getAttribute('href') === 'manifest.webmanifest') {
            mf.setAttribute('href', profile.manifest);
            [].forEach.call(W.document.querySelectorAll('link[rel="icon"]'), function (l) { if (profile.icon) l.setAttribute('href', profile.icon); });
            var ap = W.document.querySelector('link[rel="apple-touch-icon"]'); if (ap && profile.appleIcon) ap.setAttribute('href', profile.appleIcon);
            var tc = W.document.querySelector('meta[name="theme-color"]'); if (tc && profile.theme && profile.theme.accent) tc.setAttribute('content', profile.theme.accent);
            var at = W.document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (at) at.setAttribute('content', profile.boardName);
          }
        } catch (e) {}
      };
      if (W.document.readyState === 'loading') W.document.addEventListener('DOMContentLoaded', fix); else fix();
    }
  } catch (e) {}
})(typeof window !== 'undefined' ? window : this);
