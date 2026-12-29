/*
 * gallery.js — 「에이랩」 갤러리 창(선생님들이 만든 프로그램 모음). 상황판 안 창(.sg-ov)이에요 — 별도 페이지가 아니에요.
 *   설계서: art_src/gallery/design/gallery-design.md · 화면 시안: art_src/gallery/screens/gallery_mockup.html
 * ------------------------------------------------------------
 * 공개 API(입구 js/gallery-entry.js 가 불러요):
 *   JMGallery.open(tab?)     창 열기. tab = 'shelf'(전시관, 기본) | 'upload'(올리기)
 *   JMGallery.newCount()     마지막으로 전시관을 연 뒤 새로 등록된 작품 수(기기별 localStorage 'jm-gallery.seen')
 *   JMGallery.refresh()      목록(index.json) 다시 받기 → Promise<{count,newCount}>
 *   JMGallery.onChange(cb)   목록·새 작품 수가 바뀔 때 cb({count,newCount}) (해제 함수를 돌려줘요)
 *   링크(주소) 올리기(2026-12-08): 올리기 첫 화면 「무엇을 올릴까요? ① html 파일 ② 링크(주소)」 선택창. 링크는 js/gallery-link.js 규칙(https 만·위험 주소 거절·반복 제한)으로 type:'link' + meta.url 만 보내고(서버 안내 docs/alab-link-server.md), 옛 서버면 주소가 적힌 안내 카드(html)로 호환 올리기. 카드(index.json type/kind 'link')는 「🔗 링크」 표시 + 상세에서 새 탭(noopener noreferrer)으로만 열어요(iframe·격리 창 없음). 칸이 없으면 html(옛 자료 호환).
 *   설명서 PDF: 카드에 선택 칸 manualUrl(허용 호스트만)·manualTitle 이 있으면 상세 영상 박스 옆(좁으면 아래)에 「📄 설명서 PDF」 단추(드라이브면 바로 내려받기)·「미리 보기」, 목록 카드에 📄. 올리기 meta.manualUrl·manualTitle(선택).
 *   사용법 영상: 카드(index.json 작품·links.json 바깥 카드)에 선택 칸 videoUrl(허용 호스트만)·videoTitle·videoThumb 이 있으면 상세에 16:9 영상 박스, 목록 카드에 🎬. 올리기 meta.videoUrl(선택).
 *   그 밖: close() · isOpen() · busy()(새 판 자동 새로고침을 미룰 때: 창이 열려 있으면 true) · mode()('live'|'mock'|'sample'|'none')
 *
 * 데이터(config.js gallery): base = 갤러리 저장소 주소(끝에 /, index.json·apps/… 가 있어요) · rulesUrl = 서버 판 rules.json(있으면 우선) · backend = Apps Script 웹 앱(…/exec).
 *   base 가 비면 「준비 중」 안내(교실)예요. 시험: ?mockgallery (가짜 목록·가짜 올리기, 비밀번호 없이 이름만) — 둘러보기(?tour=1)에서 base 가 비면 예시 작품을 보여 줘요.
 *
 * 보안: 갤러리 프로그램은 반드시 「격리된 창」(sandbox iframe, allow-same-origin 없음 + CSP, srcdoc)으로만 열어요 → gallery-core.js.
 *   업로드 파일은 서버가 .html.txt 로 저장해서, 여기서 글자로 받아(fetch) srcdoc 에 넣어요. dayopen.js 사이트 칸 iframe 설정은 쓰지 않아요.
 *
 * 올리기 → 서버(backend)로 POST text/plain JSON (msgbox 와 같은 방식). 비밀번호(PIN)는 받지 않아요(이름만 적어요). 「내 작품」은 이 기기의 열쇠로만 찾으므로 이름이 같아도 본인 확인은 되지 않아요.
 *   { action:'galleryUpload', name, token, tok, clientV:1,
 *     meta:{ title, desc, how, sources, subjects:[slug], grades:['초5~6'], level:['기본교육과정'], tags:[], authorShown:bool,
 *            thumb: null | {kind:'preset',key} | {kind:'image',data:'data:image/jpeg;base64,…'} },
 *     html:'<파일 바이트 base64>', bytes, sha256,
 *     rulesVersion, rulesHash(받은 rules.json 원문의 sha256), agreed:['R-priv',…], checks:{block:[],warn:[],detail:[…]} }
 *   ← { ok:true, id, status:'pending', message? } | { ok:false, error:'name|agree|rules|block|size|limit|bad|server…', message }
 *   목록 숨김 확인: { action:'galleryBlocklist' } ← { ok:true, ids:[…], likes:{id:수} } (없거나 실패해도 조용히 넘어가요. likes = 업무 홈의 「유용해요」 수, 정문에서만 보여요)
 * 둘러보기(?tour=1): 올리기는 막고 구경(열람)만 돼요.
 * 단독 페이지(gallery/index.html, js/gallery-page.js): window.JMGalleryPage 가 있으면 창을 닫지 않아요(뒤에 상황판이 없어요). 올리기가 끝나면 'jm-gallery-uploaded' 이벤트(detail.status 만)를 내요.
 */
(function (global) {
  'use strict';
  var C = global.JMGalleryCore;
  if (!C) return;
  var CFG = (global.WEATHER_CONFIG && WEATHER_CONFIG.gallery) || {};
  var Q = new URLSearchParams(location.search);
  var MOCK = Q.has('mockgallery');
  var PAGE = global.JMGalleryPage || null; // 에이랩만 여는 단독 페이지(상황판에서는 없음)
  var OK_URL = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
  var ACT = { upload: 'galleryUpload', blocklist: 'galleryBlocklist' };
  var K = { seen: 'jm-gallery.seen', cache: 'jm-gallery.cache', linkcache: 'jm-gallery.linkcache', name: 'jm-gallery.name', tok: 'jm-gallery.tok', mine: 'jm-gallery.mine', linklog: 'jm-gallery.linklog' };
  var DAY = 86400000, IDLE_MS = 20 * 60 * 1000, RUN_MAX_MS = 45 * 60 * 1000, POLL_MS = 15 * 60 * 1000;
  var APP_RE = { id: /^[A-Za-z0-9_-]{3,64}$/, file: /^apps\/[A-Za-z0-9_-]{3,64}\/[A-Za-z0-9._-]{1,64}$/, thumb: /^apps\/[A-Za-z0-9_-]{3,64}\/[A-Za-z0-9._-]{1,64}\.(?:jpe?g|png|webp)$/ };
  var esc = C.esc, L = global.JMGalleryLink || null; // L: 링크 올리기 규칙(js/gallery-link.js). 없으면(옛 화면) 링크 선택창 없이 html 올리기만 보여요

  var S = {
    root: null, open: false, tab: 'shelf', view: 'list', sel: null, line: 'class', f: { subj: 'all', grade: 'all', q: '' }, grp: 'theme', cat: {}, catP: null,
    idx: { apps: [], loaded: false, updated: '' }, links: { items: [], loaded: false }, err: '', loading: null, block: {}, likes: {}, newIds: {}, stale: false,
    rules: null, rulesHash: '', rulesSrc: '', rulesErr: '', rulesLoading: null,
    U: null, run: null, cap: null, capT: 0, lastFocus: null, idleT: 0, runT: 0, listeners: [], mockP: null, sampleOn: false
  };

  /* ───── 보조 ───── */
  function tour() { return !!(global.JMTour && JMTour.on); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null || v === '') localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function jget(k) { try { return JSON.parse(lsGet(k) || 'null'); } catch (e) { return null; } }
  function $(sel, r) { return (r || S.root || document).querySelector(sel); }
  function log(t, d) { try { global.UsageLog && UsageLog.log(t, d); } catch (e) {} }
  function B() { return global.JMBoard || {}; }
  function V(u) { try { return B().V ? B().V(u) : u; } catch (e) { return u; } }
  function mascot() { try { return B().bubbleImg ? B().bubbleImg() : V('img/mascot/mascot_idle.png'); } catch (e) { return V('img/mascot/mascot_idle.png'); } }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function rnd(n) { var a = new Uint8Array(n), s = '', cs = 'abcdefghijklmnopqrstuvwxyz0123456789'; (global.crypto && crypto.getRandomValues) ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.floor(Math.random() * 256); }); for (var i = 0; i < n; i++) s += cs[a[i] % cs.length]; return s; }
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(Object.assign(new Error('timeout'), { code: 'timeout' })); }, ms); })]); }

  /* ───── 주소·모드 ───── */
  function base() {
    var b = String(CFG.base || '').trim();
    if (!b) return '';
    if (!/^https:\/\//.test(b) && /^[a-z]+:/i.test(b)) return ''; // 그 밖의 주소(javascript: 등)는 거부
    return b.charAt(b.length - 1) === '/' ? b : b + '/';
  }
  function backendUrl() { if (MOCK) return 'mock'; var u = String(CFG.backend || '').trim(); return OK_URL.test(u) ? u : ''; }
  function mode() { return MOCK ? 'mock' : base() ? 'live' : tour() ? 'sample' : 'none'; }
  function loadMockScript() {
    if (global.JMGalleryMock) return Promise.resolve();
    if (S.mockP) return S.mockP;
    S.mockP = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'js/gallery-mock.js' + (global.APP_V ? '?v=' + global.APP_V : ''); s.onload = ok; s.onerror = function () { no(new Error('mock')); }; document.head.appendChild(s); });
    return S.mockP;
  }
  function mockCall(name, a) { return loadMockScript().then(function () { return JMGalleryMock[name](a); }); }
  function fetchJson(url, ms) { return C_fetchText(url, ms).then(function (t) { return JSON.parse(t); }); }
  function C_fetchText(url, ms) {
    var ctl = global.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, ms || 15000) : 0;
    return fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { clearTimeout(t); if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { code: 'http' }); return r.text(); }, function (e) { clearTimeout(t); throw e; });
  }
  function post(body, ms) {
    var u = backendUrl();
    if (!u) return Promise.reject(Object.assign(new Error('서버 없음'), { code: 'noapi' }));
    if (u === 'mock') return mockCall(body.action === ACT.upload ? 'upload' : body.action === 'galleryReport' ? 'report' : 'blocklist', body);
    return withTimeout(fetch(u, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }), ms || 60000)
      .then(function (r) { if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { code: 'http' }); return r.json(); });
  }

  /* ───── 목록(index.json) ───── */
  function cleanApp(a) {
    if (!a || typeof a !== 'object' || !APP_RE.id.test(a.id || '') || typeof a.title !== 'string' || !a.title) return null;
    if (a.status && a.status !== 'published') return null;
    var o = { id: a.id, title: String(a.title).slice(0, 60), desc: String(a.desc || '').slice(0, 400), how: String(a.how || '').slice(0, 800), author: String(a.author || '').slice(0, 30), authorShown: a.authorShown !== false,
      subjects: [].concat(a.subjects || []).map(String).slice(0, 4), grades: [].concat(a.grades || []).map(String).slice(0, 6), tags: [].concat(a.tags || []).map(String).slice(0, 8),
      file: APP_RE.file.test(a.file || '') ? a.file : '', thumb: '', bytes: +a.bytes || 0, sha256: /^[0-9a-f]{64}$/i.test(a.sha256 || '') ? String(a.sha256).toLowerCase() : '', version: +a.version || 1,
      created: String(a.created || '').slice(0, 10), updated: String(a.updated || a.created || '').slice(0, 10), sources: String(a.sources || '').slice(0, 200), videoUrl: C.cleanVideoUrl(a.videoUrl), videoTitle: C.cleanVideoTitle(a.videoTitle), videoThumb: C.cleanVideoThumb(a.videoThumb), manualUrl: C.cleanManualUrl(a.manualUrl), manualTitle: C.cleanManualTitle(a.manualTitle) };
    var th = String(a.thumb || '');
    if (/^preset:[a-z]+$/.test(th) && C.ART[th.slice(7)]) o.thumb = th; else if (APP_RE.thumb.test(th)) o.thumb = th;
    // 종류: type(또는 서버가 내보내는 kind)가 'link' 이면 링크 작품, 칸이 없거나 이상하면 html(옛 자료). 링크는 주소가 https 규칙을 통과해야만 카드가 돼요(아니면 카드 자체를 숨겨요).
    o.type = L ? L.typeOf(a) : 'html'; o.kind = o.type; o.url = '';
    if (o.type === 'link') { o.url = L.clean(a.url, S.rules); if (!o.url) return null; o.file = ''; o.bytes = 0; o.sha256 = ''; }
    // 호환 표식(서버를 새로 배포하기 전에 올라온 링크): 옛 서버가 html 안내 카드로 저장한 것을 표식(how 첫 줄 + 출처 + 태그)으로 알아보고 새 서버의 링크 카드와 같은 화면으로 보여 줘요. 본문(html)은 열지 않아요.
    else if (L && L.compatOf) {
      var cp = L.compatOf(a, S.rules);
      if (cp) { o.type = 'link'; o.kind = 'link'; o.url = cp.url; o.compat = true; o.how = cp.how.slice(0, 800); o.file = ''; o.bytes = 0; o.sha256 = ''; o.sources = ''; o.tags = o.tags.filter(function (t) { return t !== L.COMPAT_TAG; }); }
    }
    return o;
  }
  /* 사후 검토 안전장치: 링크 작품 상세의 「문제가 있어요(신고)」. 익명(이름 없이 기기 열쇠만 보내 같은 기기 중복을 막아요). 서버가 신고를 모르는 판이면 「받았어요」라고 거짓말하지 않고 솔직히 안내해요. */
  function reportedIds() { var l = jget('jm-gallery.reported'); return Array.isArray(l) ? l : []; }
  function reportHtml(a) {
    var done = reportedIds().indexOf(a.id) >= 0, m = S.rep && S.rep.id === a.id ? S.rep.t : '';
    return '<button type="button" class="gl-btn xl gl-report" data-act="linkreport" data-id="' + esc(a.id) + '"' + (done || (S.rep && S.rep.busy) ? ' disabled' : '') + '>⚑ ' + (done ? '알려 주셨어요' : '문제가 있어요 (신고)') + '</button>' + (m ? '<span class="gl-hint" role="status" style="align-self:center">' + esc(m) + '</span>' : '');
  }
  function sendReport(id) {
    if (S.rep && S.rep.busy) return; if (reportedIds().indexOf(id) >= 0) return;
    S.rep = { id: id, t: '보내는 중…', busy: true }; render();
    post({ action: 'galleryReport', id: id, token: token(), tok: token(), reason: 'problem' }, 30000).then(function (j) {
      if (j && j.ok) { var l = reportedIds(); l.push(id); lsSet('jm-gallery.reported', JSON.stringify(l.slice(-50))); S.rep = { id: id, t: '관리자에게 알렸어요. 고마워요.' }; }
      else S.rep = { id: id, t: '지금은 신고를 받지 못해요(서버가 아직 준비되지 않았어요). 관리자 선생님께 직접 알려 주세요.' };
      render();
    }, function () { S.rep = { id: id, t: '연결이 안 돼서 보내지 못했어요. 잠시 뒤에 다시 눌러 주세요.' }; render(); });
  }
  function isUserLink(a) { return !!a && a.type === 'link' && !!a.url; } // 선생님이 올린 링크 작품(바깥 사이트 새 탭). links.json 의 isLink(상황판 안 창 가능)와는 달라요
  function cacheRead() { var c = jget(K.cache); return c && Array.isArray(c.apps) ? c : null; }
  /* 두 줄: 「수업」(학교급·교과)과 「업무」(업무 갈래). 정문은 업무 자료를 업무 홈에서 보기 때문에 에이랩에는 수업만 보여요. 학교 정보가 없는 화면은 정문으로 봐요. */
  var SCH = global.JMSchool, WORK_ON = !!SCH && SCH.isDefault === false;
  function schoolTag() { return WORK_ON && SCH.get ? String(SCH.get('msgboxSchool', '') || '') || undefined : undefined; } // 올린 학교(정문은 비워요 — 서버가 정문으로 봐요)
  function openable() { return S.idx.apps.concat(S.links.items).filter(function (a) { return !S.block[a.id]; }); } // 주소로 바로 여는 것(업무 홈 → ?app=)은 줄과 상관없이 열려요
  function visibleApps() { // 새 작품 수·하루 열기에 쓰는 수업 작품. 업무 자료는 넣지 않아요
    var apps = S.idx.apps.filter(function (a) { return !S.block[a.id] && !C.isWork(a); });
    apps.sort(function (x, y) { return (y.updated || '').localeCompare(x.updated || '') || x.title.localeCompare(y.title); });
    return apps;
  }
  function setIndex(j, stale) {
    var apps = [];
    (j.apps || []).forEach(function (a) { var c = cleanApp(a); if (c) apps.push(c); });
    S.idx = { apps: apps, loaded: true, updated: j.updated || '' }; S.stale = !!stale;
  }
  function loadIndex() {
    if (S.loading) return S.loading;
    var m = mode(), p;
    if (m === 'none') { S.err = 'noapi'; return Promise.resolve(); }
    p = (m === 'mock' || m === 'sample') ? mockCall('index') : fetchJson(base() + 'index.json');
    S.loading = p.then(function (j) {
      if (!j || !Array.isArray(j.apps)) throw new Error('bad index');
      setIndex(j, false); S.err = '';
      if (m === 'live') lsSet(K.cache, JSON.stringify({ t: Date.now(), updated: j.updated || '', apps: j.apps.slice(0, 300) }));
    }).catch(function () {
      var c = m === 'live' ? cacheRead() : null; // 못 받으면 마지막으로 받아 둔 목록
      if (c) { setIndex(c, true); S.err = ''; } else if (!S.idx.loaded) S.err = 'net'; else S.stale = true;
    }).then(function () { return loadLinks(); }).then(function () { return loadBlock(); }).then(function () { S.loading = null; changed(); return state(); }, function () { S.loading = null; });
    return S.loading;
  }
  var LIKES_ON = !global.JMSchool || global.JMSchool.isDefault === true; // 정문 업무 홈의 숫자라 다른 학교에는 보이지 않아요
  function likeN(a) { var n = Object.prototype.hasOwnProperty.call(S.likes, a.id) ? Math.floor(Number(S.likes[a.id])) : 0; return n > 0 && n < 10000 ? n : 0; }
  function likeHtml(a) { var n = likeN(a); return n ? '<span class="gl-like"><span aria-hidden="true">💡</span> 유용해요 ' + n + '</span>' : ''; }
  function loadBlock() {
    if (!backendUrl() || mode() === 'sample' || WORK_ON && !S.open) return Promise.resolve(); // 다른 학교는 에이랩을 열었을 때만 서버에 물어요(서버 한도)
    return post({ action: ACT.blocklist }, 12000).then(function (j) { if (j && j.ok && Array.isArray(j.ids)) { var b = {}; j.ids.forEach(function (i) { b[String(i)] = 1; }); S.block = b; if (LIKES_ON && j.likes && typeof j.likes === 'object') S.likes = j.likes; } }, function () {});
  }
  /* 바깥 프로그램 카드: 갤러리 저장소의 links.json(서버가 쓰지 않는 파일)을 읽고, 못 받으면 저장해 둔 링크 캐시를 써요.
     카드는 index.json 의 작품과 따로 모아 둬요(S.links) — 새 작품 수·JMGallery.apps()(하루 열기)에는 섞이지 않아요. url 화이트리스트 등은 gallery-core.js. */
  function linkList(j) { return j && Array.isArray(j.links) ? j.links : null; }
  function loadLinks() {
    var live = mode() === 'live';
    var remote = live ? fetchJson(base() + 'links.json').then(function (j) { var l = linkList(j); if (l) lsSet(K.linkcache, JSON.stringify({ t: Date.now(), links: l.slice(0, 200) })); return l; }, function () { var c = jget(K.linkcache); return c && Array.isArray(c.links) ? c.links : null; }) : Promise.resolve(null);
    return remote.then(function (l) {
      S.links = { items: C.mergeLinks([l], S.idx.apps.map(function (a) { return a.id; })), loaded: true };
    }, function () {});
  }
  /* 표지 그림·자세한 소개·주제(갤러리 저장소 covers/catalog.json — 정문 업무 홈 「업무·수업 모음」과 같은 자료). 창을 열 때 한 번만 받고, 못 받아도 카드는 그대로 나와요(교과 그림 표지). */
  function loadCatalog() {
    if (S.catP || mode() !== 'live') return S.catP || Promise.resolve();
    S.catP = fetchJson(base() + 'covers/catalog.json').then(function (j) {
      var o = {}, src = j && j.items || {}; Object.keys(src).slice(0, 400).forEach(function (id) {
        var c = src[id] || {}; if (!APP_RE.id.test(id) || typeof c !== 'object') return;
        o[id] = { theme: String(c.theme || ''), cover: /^covers\/[a-z0-9-]{1,60}\.webp$/.test(c.cover || '') ? c.cover : '', desc: String(c.desc || '').slice(0, 400), use: String(c.use || '').slice(0, 120), points: [].concat(c.points || []).map(String).slice(0, 5) };
      });
      S.cat = o; if (S.open) renderIfList();
    }, function () { S.catP = null; });
    return S.catP;
  }
  function more(a) { return Object.prototype.hasOwnProperty.call(S.cat, a.id) ? S.cat[a.id] : {}; }
  function descOf(a) { return more(a).desc || a.desc; }
  function shelfApps() { // 지금 줄에 보이는 것 전부(작품 + 바깥 프로그램)
    if (S.line === 'work' && WORK_ON) return openable().filter(C.isWork).sort(function (x, y) { return (y.updated || '').localeCompare(x.updated || '') || x.title.localeCompare(y.title); });
    return visibleApps().concat(S.links.items.filter(function (a) { return !S.block[a.id] && !C.isWork(a); }));
  }
  function state() { var v = visibleApps(); return { count: v.length, newCount: newCount() }; }

  /* ───── 새 작품 수(기기별 「마지막으로 연 뒤」) ───── */
  function newIdsNow() {
    var apps = visibleApps(), seen = jget(K.seen), out = [];
    if (!apps.length) return out;
    if (!seen || !Array.isArray(seen.ids)) { var cut = Date.now() - 14 * DAY; apps.forEach(function (a) { var t = Date.parse(a.created); if (t >= cut) out.push(a.id); }); return out; } // 처음 쓰는 기기: 최근 2주 것만 새것
    var ids = {}; seen.ids.forEach(function (i) { ids[i] = 1; });
    apps.forEach(function (a) { if (!ids[a.id]) out.push(a.id); });
    return out;
  }
  function newCount() { return newIdsNow().length; }
  function markSeen() {
    if (!S.idx.loaded || S.stale && !S.idx.apps.length) return;
    lsSet(K.seen, JSON.stringify({ t: Date.now(), ids: visibleApps().map(function (a) { return a.id; }) }));
    changed();
  }
  global.addEventListener('jm-gallery-manage-changed', function (e) { var d = e.detail || {}; if (d.id) { if (d.hidden) S.block[d.id] = 1; else delete S.block[d.id]; } if (S.open) { if (S.view === 'detail' && S.block[S.sel]) S.view = 'list'; render(); } });
  var lastNote = '';
  function changed() {
    var st = state(), key = st.count + ':' + st.newCount;
    if (key === lastNote) return; lastNote = key;
    S.listeners.slice().forEach(function (cb) { try { cb(st); } catch (e) {} });
    try { global.dispatchEvent(new CustomEvent('jm-gallery-new', { detail: st })); } catch (e) {} // 입구 문패(js/gallery-entry.js)의 새 작품 배지가 바로 고쳐 그려져요
  }

  /* ───── 규칙 문서 ───── */
  function ensureRules(force) {
    if (S.rules && !force) return Promise.resolve();
    if (S.rulesLoading) return S.rulesLoading;
    S.rulesErr = '';
    S.rulesLoading = C.loadRules({ rulesUrl: String(CFG.rulesUrl || '').trim(), localUrl: V('gallery/rules.json') }).then(function (x) {
      var changedVer = S.rules && S.rules.version !== x.rules.version;
      S.rules = x.rules; S.rulesHash = x.hash; S.rulesSrc = x.source;
      if (changedVer && S.U) { S.U.agreed = {}; S.U.finalOk = false; }
    }).catch(function () { S.rulesErr = 'load'; }).then(function () { S.rulesLoading = null; if (S.open && S.tab === 'upload') render(); });
    return S.rulesLoading;
  }
  function lim(k, d) { return S.rules && S.rules.limits && +S.rules.limits[k] > 0 ? +S.rules.limits[k] : d; }
  // 꼭 확인(must) 항목. 링크 올리기 중이면 링크에 해당하는 것만(html 파일 전용 항목은 빼요), all=true 이면 전부(옛 서버 호환 길).
  function mustItems(all) { var ty = !all && L ? (S.U && S.U.type === 'link' ? 'link' : 'html') : ''; return (S.rules ? S.rules.items : []).filter(function (it) { return it.level !== 'info' && (!ty || L.itemApplies(it, ty)); }); }

  /* ───── 그림 조각 ───── */
  function subjIcon(a) { var s = (a.subjects && a.subjects[0]) || 'study'; if (/^biz_/.test(s)) s = 'office'; return V('img/subjects/' + (/^[a-z_]+$/.test(s) ? s : 'study') + '.png'); }
  // 표지가 없는 작품의 바탕색(업무 홈 모음 판의 자동 표지와 같은 색)
  var PASTEL = [['#9cc9ff', '#3f7fe0'], ['#a6e3c4', '#2f9f78'], ['#ffd28a', '#ee9130'], ['#d5bdff', '#8259d6'], ['#ffb9a8', '#e5674d'], ['#a9e2ee', '#2f97b8'], ['#ffc4dc', '#dc6293'], ['#c4ccff', '#5a66d6']].map(function (c) { return 'radial-gradient(75% 72% at 50% 38%,rgba(255,255,255,.62),rgba(255,255,255,0)),linear-gradient(180deg,' + c[0] + ' 30%,' + c[1] + ')'; });
  function pastel(a) { var h = 0, s = a.id || ''; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return PASTEL[Math.abs(h) % PASTEL.length]; }
  var WORK_IC = { biz_training: '1f393', biz_class: '1f4da', biz_school: '1f3eb', biz_data: '1f4ca', biz_docs: '1f4dd', biz_etc: '1f4c1' };
  function artInner(a) { // 카드·상세의 대표 그림 속
    var cv = more(a).cover; if (cv && base() && !S.sampleOn) return { cls: '', html: '<img class="gl-th" src="' + esc(base() + cv) + '" alt="" loading="lazy" data-fb="' + esc(subjIcon(a)) + '" data-bg="' + pastel(a) + '">' };
    if (a.thumb && a.thumb.indexOf('preset:') === 0) return { cls: '', html: C.artSvg(a.thumb.slice(7)) };
    if (a.isLink && a.thumb) { // 바깥 프로그램: 갤러리 저장소 그림 → (없으면) 상황판 쪽 그림 → 교과 그림
      var loc = V('data/program-thumbs/' + a.thumb.split('/').pop()), rem = base() && !S.sampleOn;
      return { cls: '', html: '<img class="gl-th" src="' + esc(rem ? base() + a.thumb : loc) + '" alt="" loading="lazy"' + (rem ? ' data-alt="' + esc(loc) + '"' : '') + ' data-fb="' + esc(subjIcon(a)) + '" data-bg="' + pastel(a) + '">' };
    }
    if (a.thumb && base() && !S.sampleOn) return { cls: '', html: '<img class="gl-th" src="' + esc(base() + a.thumb) + '" alt="" loading="lazy" data-fb="' + esc(subjIcon(a)) + '" data-bg="' + pastel(a) + '">' };
    var wi = C.isWork(a) && mode() === 'live' && !S.sampleOn && WORK_IC[a.subjects[0]]; // 업무는 갈래마다 다른 그림(업무 홈과 같은 그림 묶음)
    return { cls: ' def', html: wi ? '<img src="' + esc(base() + 'covers/emoji/' + wi + '.webp') + '" alt="" data-fb="' + esc(subjIcon(a)) + '">' : '<img src="' + esc(subjIcon(a)) + '" alt="">', bg: pastel(a) };
  }
  function artBox(a, cls) {
    var x = artInner(a);
    return '<div class="' + cls + x.cls + '"' + (x.bg ? ' style="background:' + x.bg + '"' : '') + '>' + x.html + '</div>';
  }
  function byLine(a) { return a.authorShown && a.author ? esc(a.author) + (/선생님$/.test(a.author) ? '' : ' 선생님') : '선생님'; }
  function gradeCap(a) { return C.isWork(a) ? '' : C.stagesOf(a.grades).length === 3 ? '전 학년' : C.gradeText(a.grades); }
  function capText(a) { return (a.subjects || []).map(C.subjName).filter(Boolean).slice(0, 2).concat(gradeCap(a) || []).join(' · '); } // 「국어 · 전 학년」

  /* ───── 창 틀 ───── */
  function ensureRoot() {
    if (S.root) return;
    var r = document.createElement('div');
    r.id = 'galleryOv'; r.className = 'sg-ov gl-ov'; r.hidden = true;
    r.setAttribute('role', 'dialog'); r.setAttribute('aria-modal', 'true'); r.setAttribute('aria-label', '에이랩 갤러리');
    r.innerHTML = '<div class="gl-back"></div><div class="gl-box" id="glBox"></div>';
    r.addEventListener('click', onClick);
    r.addEventListener('input', onInput);
    r.addEventListener('change', onChange);
    r.addEventListener('dragover', function (e) { var d = e.target.closest && e.target.closest('.gl-drop, .gl-throw'); if (d) { e.preventDefault(); d.classList.add('over'); } });
    r.addEventListener('dragleave', function (e) { var d = e.target.closest && e.target.closest('.gl-drop, .gl-throw'); if (d) d.classList.remove('over'); });
    r.addEventListener('drop', function (e) { var th = e.target.closest && e.target.closest('.gl-throw'); if (th) { e.preventDefault(); th.classList.remove('over'); var tf = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (tf && S.U && !S.U.thumbBusy && !S.U.busy) setThumb(tf, '끌어놓은 그림으로 대표 그림을 만들었어요.'); return; } var d = e.target.closest && e.target.closest('.gl-drop'); if (!d) return; e.preventDefault(); d.classList.remove('over'); var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) pickFile(f); });
    r.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('gl-vimg')) { t.style.visibility = 'hidden'; return; } if (t && t.tagName === 'IMG' && t.closest && t.closest('.def')) { var f0 = t.getAttribute('data-fb'); if (f0) { t.removeAttribute('data-fb'); t.src = f0; return; } t.style.visibility = 'hidden'; return; } if (t && t.tagName === 'IMG' && t.classList.contains('gl-th') && t.getAttribute('data-alt')) { var al = t.getAttribute('data-alt'); t.removeAttribute('data-alt'); t.src = al; return; } if (t && t.tagName === 'IMG' && t.classList.contains('gl-th')) { var p = t.parentNode; t.outerHTML = '<img src="' + esc(t.getAttribute('data-fb')) + '" alt="">'; p.classList.add('def'); p.style.background = t.getAttribute('data-bg') || ''; } }, true);
    ['pointerdown', 'keydown'].forEach(function (ev) { r.addEventListener(ev, bump, true); });
    (document.getElementById('ui') || document.getElementById('stage') || document.body).appendChild(r);
    S.root = r;
  }
  function bump() { if (!S.open) return; clearTimeout(S.idleT); S.idleT = setTimeout(idleClose, IDLE_MS); }
  function idleClose() { if (S.open && !(S.U && S.U.busy) && !S.run) close(); else bump(); }
  function mayFocus() { return !(PAGE && PAGE.embed && global.navigator.userActivation && !navigator.userActivation.hasBeenActive); } // 다른 사이트 iframe 안에서는 누르기 전에 커서를 가져오지 않아요
  function normTab(t) { t = String(t || '').toLowerCase(); return /^(upload|up|submit|올리기)$/.test(t) ? 'upload' : 'shelf'; }

  function open(tab) {
    ensureRoot();
    tab = normTab(tab);
    if (!S.open) { S.lastFocus = document.activeElement; S.newIds = {}; }
    S.open = true; S.tab = tab; S.view = 'list'; S.sel = null;
    S.root.hidden = false; document.addEventListener('keydown', onKey, true); bump();
    if (tab === 'upload') ensureRules();
    S.snapDone = false; if (S.idx.loaded) snap();
    render(); loadCatalog(); log('popup', 'gallery');
    try { if (global.JMGalleryAdmin && JMGalleryAdmin.peek) JMGalleryAdmin.peek(false); } catch (e) {} // 관리자 모드면 「승인 대기 N건」 단추의 건수를 가볍게 확인
    loadIndex().then(function () { if (S.open) { if (!S.snapDone && S.idx.loaded) snap(); if (S.tab === 'shelf') markSeen(); renderIfList(); } });
    if (S.idx.loaded && tab === 'shelf') markSeen();
    var x = $('.gl-x'); if (x && mayFocus()) try { x.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }
  function snap() { S.newIds = {}; newIdsNow().forEach(function (i) { S.newIds[i] = 1; }); S.snapDone = true; } // 「새로 왔어요」 표시는 이번에 연 순간 기준
  function close() {
    if (!S.open) return;
    if (PAGE) { closeRun(); return; } // 단독 페이지: 실행 창만 닫고 갤러리는 그대로
    closeRun(); S.open = false; S.root.hidden = true; clearTimeout(S.idleT);
    document.removeEventListener('keydown', onKey, true);
    try { if (S.lastFocus && S.lastFocus.focus) S.lastFocus.focus({ preventScroll: true }); } catch (e) {}
    changed();
  }
  function onKey(e) {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (S.run) { closeRun(); return; }
    if (S.U && S.U.busy) return;
    if (S.tab === 'shelf' && S.view === 'detail') { S.view = 'list'; render(); return; }
    close();
  }

  /* ───── 그리기 ───── */
  var LENS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  function headHtml() {
    return '<div class="gl-head"><h1>에이랩</h1><button type="button" class="gl-x" data-act="close" aria-label="닫기">×</button></div>';
  }
  function linesHtml(cur, act, dis, names) { return '<div class="gl-lines gl-seg" role="group" aria-label="수업과 업무">' + [['class', names[0]], ['work', names[1]]].map(function (x) { var on = x[0] === cur; return '<button type="button" class="gl-line' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + x[0] + '" aria-pressed="' + on + '"' + (dis ? ' disabled' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>'; }
  /* 위쪽 한 줄: 전시관이면 [수업|업무](정문이 아닌 학교) · 찾기 · 올리기, 올리기면 ‹ 전시관 · 올리기 */
  function tabsHtml() {
    var n = newCount(), up = S.tab === 'upload', list = !up && S.view !== 'detail' && S.idx.loaded;
    return '<div class="gl-tabs">' +
      (up ? '<button type="button" class="gl-tab" data-act="tab" data-t="shelf" aria-pressed="false">‹ 전시관' + (n ? '<i>새것 ' + n + '</i>' : '') + '</button><button type="button" class="gl-tab on" data-act="tab" data-t="upload" aria-pressed="true">올리기</button>' : '') +
      (list && WORK_ON ? linesHtml(S.line === 'work' ? 'work' : 'class', 'line', false, ['수업', '업무']) : '') +
      (list ? '<label class="gl-search">' + LENS + '<input id="glQ" type="search" placeholder="제목, ' + (S.line === 'work' && WORK_ON ? '갈래' : '교과') + ', 선생님으로 찾기" value="' + esc(S.f.q) + '" maxlength="30" autocomplete="off" aria-label="프로그램 이름이나 선생님 찾기"></label>' : '') + '<span class="sp"></span>' +
      (tour() ? '<span class="gl-tour">둘러보기 · 구경만 할 수 있어요</span>' : '') + (S.sampleOn ? '<span class="gl-tour">예시 작품이에요</span>' : '') +
      (global.JMGalleryAdmin && JMGalleryAdmin.chipHtml ? '<span class="gl-admchip">' + JMGalleryAdmin.chipHtml('gl') + '</span>' : '') + (isAdmin() ? '<button type="button" class="gl-admbtn" data-act="gmManage">프로그램 고치기</button>' : '') +
      (up ? '' : '<button type="button" class="gl-tab gl-add" data-act="tab" data-t="upload" aria-pressed="false">+ 올리기</button>') + '</div>';
  }
  function render() {
    if (!S.root) return;
    S.sampleOn = mode() === 'sample';
    var box = $('#glBox'), keepScroll = 0, sh = $('#glShelf'); if (sh) keepScroll = sh.scrollTop;
    var body = S.tab === 'upload' ? uploadHtml() : shelfHtml();
    box.innerHTML = headHtml() + tabsHtml() + '<div class="gl-body" id="glBody">' + body + '</div>';
    sh = $('#glShelf'); if (sh && keepScroll) sh.scrollTop = keepScroll;
    if (S.tab === 'upload' && S.U && !S.U.done) syncOne();
  }
  function stateHtml(img, h, p, cls, extra) {
    return '<div class="gl-state' + (cls ? ' ' + cls : '') + '"><img src="' + esc(img || mascot()) + '" alt=""><h2>' + h + '</h2><p>' + p + '</p>' + (extra || '') + '</div>';
  }
  function maintHtml() { return stateHtml('', '점검 중이에요', esc((S.rules && S.rules.notice) || '지금은 갤러리를 잠시 쉬고 있어요. 조금 뒤에 다시 와 주세요.')); }

  /* ── 전시관 ── */
  function filterApps() {
    var f = S.f, q = f.q.trim().toLowerCase();
    return shelfApps().filter(function (a) {
      if (f.subj !== 'all' && a.subjects.indexOf(f.subj) < 0) return false;
      if (S.line !== 'work' && !C.inStage(a, f.grade)) return false;
      if (q) { var hay = (a.title + ' ' + a.desc + ' ' + descOf(a) + ' ' + a.author + ' ' + a.subjects.map(C.subjName).join(' ') + ' ' + a.tags.join(' ')).toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    });
  }
  /* 주제(업무 홈 모음 판과 같은 이름·차례) */
  var THEMES = [['talk', '말과 글', '읽고, 쓰고, 내 생각을 말해요'], ['think', '수와 생각', '세고, 견주고, 차근차근 풀어요'], ['heart', '마음과 관계', '내 마음을 알고 친구와 나눠요'], ['life', '생활과 안전', '학교와 동네에서 스스로 해 봐요'], ['body', '소리와 몸', '듣고, 연주하고, 움직여요'], ['etc', '그 밖의 자료', '새로 올라온 자료예요']];
  var SUBJ_THEME = { korean: 'talk', english: 'talk', math: 'think', science: 'think', informatics: 'think', creative_activities: 'heart', social: 'life', practical_arts: 'life', career: 'life', daily_living: 'life', right_life: 'life', wise_life: 'life', health: 'life', music: 'body', art: 'body', pe: 'body', joyful_life: 'body' };
  function themeOf(a) { var t = more(a).theme; return THEMES.some(function (x) { return x[0] === t; }) ? t : SUBJ_THEME[a.subjects[0]] || 'etc'; }
  function openBtn(a, cls, t, card) { // 카드와 소개 화면이 같이 쓰는 「열기」. 다른 선생님이 올린 링크는 떠난다는 안내를 먼저 보여 줘야 해서 카드에서는 소개로 가요
    var c = ' class="' + cls + '"', al = card ? ' aria-label="' + esc(a.title) + ' ' : '', id = ' data-id="' + esc(a.id) + '"', win = ' href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer"';
    if (isUserLink(a)) return card ? '<button type="button"' + c + ' data-act="detail"' + id + al + '보기">보기</button>' : '<a' + c + ' data-act="linkopen"' + win + '>↗ 바깥 사이트 열기 (새 탭)</a>';
    if (a.isLink && C.isAllowedUrl(a.url)) return a.openMode === 'window' ? '<a' + c + ' data-act="linkopen"' + win + (card ? al + '새 창에서 열기"' : '') + '>' + (card ? t : '열기 (새 창)') + '</a>' : '<button type="button"' + c + ' data-act="linkframe"' + id + (card ? al + '열기"' : '') + '>' + t + '</button>';
    return '<button type="button"' + c + ' data-act="run"' + id + (card ? al + '열기"' : '') + '>' + t + '</button>';
  }
  function cardHtml(a, n) {
    var work = C.isWork(a), id = esc(a.id);
    var mk = (isUserLink(a) ? '<span class="gl-ext gl-lnk">🔗 링크</span>' : '') + (S.newIds[a.id] ? '<span class="gl-new">새로 왔어요</span>' : '') + (a.videoUrl ? '<span class="gl-vidmark" title="사용법 영상이 있어요" role="img" aria-label="사용법 영상 있음">🎬</span>' : '') + (a.manualUrl ? '<span class="gl-vidmark gl-manmark" title="설명서(PDF)가 있어요" role="img" aria-label="설명서 PDF 있음">📄</span>' : '');
    return '<div class="gl-card' + (work ? ' is-work' : '') + '" data-act="detail" data-id="' + id + '" data-n="' + n + '"><button type="button" class="gl-hit" data-act="detail" data-id="' + id + '" aria-label="' + esc(a.title) + ' 소개 보기"></button><div class="gl-pic">' + artBox(a, 'gl-art') + '<div class="gl-marks">' + mk + '</div></div>' +
      '<div class="gl-tx"><small class="gl-meta">' + esc(capText(a)) + '</small><b>' + esc(a.title) + '</b><p>' + esc(descOf(a)) + '</p></div>' +
      '<div class="gl-ft"><span class="gl-by">' + byLine(a) + '</span>' + likeHtml(a) + openBtn(a, 'gl-go', '열기', true) + '</div></div>';
  }
  function heroHtml(list) { // 오늘의 추천: 표지가 있는 수업 작품을 날마다 하나씩(업무 홈과 같은 셈)
    var pool = list.filter(function (a) { return more(a).cover; }); if (pool.length < 5) return '';
    var a = pool[Math.floor((Date.now() + 324e5) / 864e5) * 7 % pool.length], m = more(a);
    return '<section class="gl-hero" aria-label="오늘의 추천"><button type="button" class="gl-hit" data-act="detail" data-id="' + esc(a.id) + '" aria-label="' + esc(a.title) + ' 소개 보기"></button>' + artBox(a, 'gl-hart') +
      '<div class="gl-tx"><small>오늘의 추천</small><b>' + esc(a.title) + '</b><p>' + esc(descOf(a)) + '</p>' + (m.use ? '<p class="gl-use">' + esc(m.use) + ' 써 보세요.</p>' : '') + openBtn(a, 'gl-go big', '열기', true) + '</div></section>';
  }
  function shelfInner() {
    var list = filterApps(), f = S.f, work = S.line === 'work' && WORK_ON, any = shelfApps().length;
    if (!list.length) return '<div class="gl-state"><img src="' + esc(mascot()) + '" alt=""><h2>' + (any ? '맞는 프로그램이 없어요' : '아직 전시된 프로그램이 없어요') + '</h2><p>' + (any ? (work ? '갈래를' : '학교급·교과를') + ' 「전체」로 바꾸거나 다른 말로 찾아 보세요.' : work ? '업무에 쓰는 프로그램이나 링크를 올리면 여기에 걸려요.' : '선생님이 만든 프로그램이 승인되면 여기에 걸려요.') + '</p>' + (any ? '<button type="button" class="gl-btn green" data-act="fltclear">모두 보기</button>' : '') + '</div>';
    var no = {}; list.forEach(function (a, i) { no[a.id] = i; }); // 원래 차례(최근 것 먼저)
    var one = work || f.subj !== 'all' || !!f.q.trim(), bySubj = S.grp === 'subj', key = function (a) { return bySubj ? a.subjects[0] : themeOf(a); };
    var groups = one ? [['', f.q.trim() ? '찾은 프로그램' : f.subj === 'all' ? '모든 업무 자료' : C.subjName(f.subj), '']] : bySubj ? C.SUBJECTS.map(function (s) { return [s.k, s.n, '']; }) : THEMES;
    var html = groups.map(function (g) {
      var l = one ? list : list.filter(function (a) { return key(a) === g[0]; }); if (!l.length) return '';
      return '<section class="gl-sec"><div class="gl-sh"><h2>' + esc(g[1]) + ' <span>' + l.length + '</span></h2>' + (g[2] ? '<p>' + esc(g[2]) + '</p>' : '') + '</div><div class="gl-grid' + (work ? ' is-work' : '') + '">' + l.map(function (a) { return cardHtml(a, no[a.id]); }).join('') + '</div></section>';
    }).join('');
    return '<div class="gl-shelf" id="glShelf">' + (!work && !one && f.grade === 'all' ? heroHtml(list) : '') + html + '</div>';
  }
  function shelfHtml() {
    if (S.rules && S.rules.killSwitch) return maintHtml();
    var m = mode();
    if (m === 'none') return stateHtml('', '갤러리를 준비하고 있어요', '선생님들이 만든 프로그램을 모아 보는 곳이에요.<br>조금만 기다려 주세요.');
    if (!S.idx.loaded) {
      if (S.err === 'net') return stateHtml('', '목록을 받지 못했어요', '인터넷이 느리거나 끊겼을 수 있어요.', 'err', '<button type="button" class="gl-btn green xl" data-act="retry">다시 해 보기</button>');
      return stateHtml('', '불러오는 중이에요…', '잠시만 기다려 주세요.');
    }
    if (S.view === 'detail') return detailHtml();
    var f = S.f, work = S.line === 'work' && WORK_ON, apps = shelfApps(), inG = apps.filter(function (a) { return work || C.inStage(a, f.grade); }), num = {};
    inG.forEach(function (a) { a.subjects.forEach(function (s) { num[s] = (num[s] || 0) + 1; }); });
    var chips = function (arr, cur, key) { return arr.map(function (x) { return '<button type="button" class="gl-chip' + (cur === x.k ? ' on' : '') + (x.none ? ' none' : '') + '" data-act="flt" data-key="' + key + '" data-v="' + esc(x.k) + '" aria-pressed="' + (cur === x.k) + '"' + (x.none ? ' disabled title="아직 작품이 없어요"' : '') + '>' + esc(x.n) + (x.c ? ' <span>' + x.c + '</span>' : '') + '</button>'; }).join(''); };
    // 학교급을 고르면 그 학교급의 교육과정 교과를 모두 보여 주고(작품이 아직 없는 교과는 흐리게), 「전체」면 작품이 있는 교과만 보여요
    var mark = function (s) { return { k: s.k, n: s.n, c: num[s.k], none: !num[s.k] }; }, has = function (s) { return num[s.k]; };
    var subjs = work ? C.WORKS.map(mark) : f.grade === 'all' ? C.SUBJECTS.filter(has).map(mark) : C.subjectsFor(f.grade).filter(function (s) { return s.k !== 'study' || num.study; }).map(mark);
    var stages = [{ k: 'all', n: '전체', c: apps.length }].concat(C.STAGES.map(function (s) { return { k: s.k, n: s.n, c: apps.filter(function (a) { return C.inStage(a, s.k); }).length }; }));
    var grp = f.subj !== 'all' || f.q.trim() ? '' : '<div class="gl-seg gl-grp" role="group" aria-label="묶는 방법">' + [['theme', '주제별'], ['subj', '교과별']].map(function (x) { return '<button type="button" class="' + (S.grp === x[0] ? 'on' : '') + '" data-act="grp" data-v="' + x[0] + '" aria-pressed="' + (S.grp === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    return (work ? '' : '<div class="gl-filters gl-stage" role="group" aria-label="학교급">' + chips(stages, f.grade, 'grade') + '<span class="sp"></span>' + grp + '</div>') +
      '<div class="gl-filters ' + (work ? 'gl-stage' : 'gl-subj') + '" role="group" aria-label="' + (work ? '갈래' : '교과') + '">' + chips([{ k: 'all', n: work ? '전체' : '모든 교과', c: work ? apps.length : 0 }].concat(subjs), f.subj, 'subj') + '</div>' +
      (S.stale ? '<div class="gl-hint">⚠ 새 목록을 받지 못해서 전에 받아 둔 목록을 보여 줘요.</div>' : '') +
      (S.adminNote && isAdmin() ? '<div class="gl-hint gl-admnote' + (S.adminNote.err ? ' err' : '') + '" role="status">' + esc(S.adminNote.t) + (S.adminNote.undo ? ' <button type="button" class="gl-btn blue" data-act="gmUnhide" data-id="' + esc(S.adminNote.id) + '">↩ 되돌리기(나타내기)</button>' : '') + '</div>' : '') +
      '<div id="glShelfWrap">' + shelfInner() + '</div>';
  }
  function renderShelf() { var w = $('#glShelfWrap'); if (w) w.innerHTML = shelfInner(); }
  function renderIfList() { if (S.tab === 'shelf' && S.open && S.view !== 'detail' && !(document.activeElement && document.activeElement.id === 'glQ')) render(); else if (S.open && S.tab !== 'shelf') { var t = $('.gl-tabs'); if (t) t.outerHTML = tabsHtml(); } }

  function detailHtml() {
    var a = null; S.idx.apps.concat(S.links.items).forEach(function (x) { if (x.id === S.sel) a = x; });
    if (!a || S.block[a.id]) { S.view = 'list'; return shelfHtml(); }
    var m = more(a), steps = a.how ? a.how.split(/\n+/).map(function (s) { return s.replace(/^\s*\d+[.)]\s*/, '').trim(); }).filter(Boolean).slice(0, 8) : [];
    var date = a.updated || a.created, md = /^\d{4}-(\d\d)-(\d\d)$/.exec(date || ''), rows = function (l) { return '<ol>' + l.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>'; };
    var real = m.cover && a.thumb && a.thumb.indexOf('preset:') !== 0 ? artBox({ id: a.id + '~', thumb: a.thumb, isLink: a.isLink, subjects: a.subjects }, 'gl-real gl-art') : ''; // 표지가 그림이면 진짜 화면도 보여 줘요
    var note = isUserLink(a) ? '<div class="gl-safe gl-extsafe gl-leave" role="note"><span aria-hidden="true">↗</span><span><b>' + esc(L.LEAVE_TEXT) + '</b> · ' + esc(L.hostOf(a.url)) + '<small>' + esc(L.LEAVE_DETAIL) + '</small></span></div>'
      : a.isLink ? '<div class="gl-safe gl-extsafe">' + (a.openMode === 'window' ? '↗ 카메라·마이크·저장이 필요한 프로그램이라 새 창에서 열려요. 닫으면 상황판으로 돌아와요.' : '↗ 선생님의 바깥 인터넷 페이지가 상황판 안 창에서 열려요. 위쪽 「◀ 상황판으로」로 돌아와요.') + '</div>' : '<div class="gl-safe">🛡 격리된 창에서 열려요. 학교 정보에는 닿지 않아요.</div>';
    return '<div class="gl-detail"><div class="gl-dleft">' + artBox(a, 'gl-dart') +
      '<div class="gl-maker">' + real + '<div><b>' + byLine(a) + '</b><small>' + (a.isLink ? '바깥 프로그램' : (md ? '올린 날 ' + (+md[1]) + '월 ' + (+md[2]) + '일 · ' : '') + '전시 중') + '</small>' + likeHtml(a) + '</div></div>' + note + '</div>' +
      '<div class="gl-dtext"><div class="gl-dbody"><div class="gl-meta">' + esc(capText(a)) + '</div><h2>' + esc(a.title) + '</h2><p class="gl-lead">' + esc(descOf(a)) + '</p>' + mediaHtml(a) +
      (m.points && m.points.length ? '<div class="gl-how"><h3>이런 걸 할 수 있어요</h3>' + rows(m.points) + '</div>' : '') +
      (m.use ? '<div class="gl-how"><h3>이럴 때 좋아요</h3><p>' + esc(m.use) + '</p></div>' : '') +
      (steps.length ? '<div class="gl-how"><h3>이렇게 써요</h3>' + rows(steps) + '</div>' : '') +
      (a.sources ? '<p class="gl-src">출처 · ' + esc(a.sources) + '</p>' : '') +
      '</div><div class="gl-actions">' + openBtn(a, 'gl-btn main xl', '열기') + (a.isLink && a.openMode !== 'window' && C.isAllowedUrl(a.url) ? '<a class="gl-btn xl" data-act="linkopen" href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">↗ 새 창에서 열기</a>' : '') + '<button type="button" class="gl-btn xl" data-act="back">‹ 목록으로</button>' + (!a.isLink || isUserLink(a) ? reportHtml(a) : '') + '</div>' + adminBar(a) + '</div></div>';
  }

  /* ───── 사용법 영상 박스(카드에 videoUrl 이 있을 때만) ─────
     16:9 고정 큰 박스(그림 + 가운데 ▶ + 아래 한 줄 제목). 누르면 박스 자리에서 재생해요: 드라이브 /preview · 유튜브 embed 를 iframe 으로.
     embed 가 안 되는 주소(예: viceom81.github.io 페이지)나 안 열리면 새 창(noopener)으로 열고, 새 창이 막히면 같은 창으로 가는 링크를 보여 줘요. */
  var VID_WAIT_MS = 9000;
  function videoBoxHtml(a) {
    if (!a || !a.videoUrl) return '';
    var title = a.videoTitle || '사용법 영상', th = C.videoThumbUrl(a), x = artInner(a);
    var art = '<div class="gl-vart' + (x.cls || '') + '"' + (x.bg ? ' style="background:' + x.bg + '"' : '') + '>' + x.html + '</div>';
    var img = th ? '<img class="gl-vimg" src="' + esc(th) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '';
    return '<div class="gl-video" id="glVideo" data-id="' + esc(a.id) + '"><button type="button" class="gl-vbox" data-act="vplay" data-id="' + esc(a.id) + '" aria-label="' + esc(title) + ' 재생">' + art + img + '<span class="gl-vplay" aria-hidden="true">▶</span></button>' +
      '<div class="gl-vcap"><span class="gl-vt">🎬 ' + esc(title) + '</span><a class="gl-vnew" data-act="vopen" data-id="' + esc(a.id) + '" href="' + esc(a.videoUrl) + '" target="_blank" rel="noopener noreferrer">↗ 새 창</a></div></div>';
  }
  /* ───── 설명서 PDF 단추(카드에 manualUrl 이 있을 때만) ─────
     영상 박스 옆(폭이 좁으면 아래)에 큰 터치 단추. 드라이브 file/d/<id>/view 면 다운로드 주소(uc?export=download)를 새 창(noopener)으로 열어 내려받게 하고, 옆에 작은 「미리 보기」(원래 주소) 링크. 새 창이 막히면 같은 창 링크. */
  function manualBoxHtml(a) {
    if (!a || !a.manualUrl) return '';
    var dl = C.manualDownloadUrl(a.manualUrl), pv = C.manualPreviewUrl(a.manualUrl); if (!dl || !pv) return '';
    return '<div class="gl-manual" id="glManual" data-id="' + esc(a.id) + '"><a class="gl-mbtn" data-act="mopen" data-id="' + esc(a.id) + '" href="' + esc(dl) + '" target="_blank" rel="noopener noreferrer">📄 설명서 PDF</a>' +
      '<div class="gl-mcap"><span class="gl-mt">' + esc(a.manualTitle || '내려받아 볼 수 있어요') + '</span><a class="gl-mprev" data-act="mprev" href="' + esc(pv) + '" target="_blank" rel="noopener noreferrer">미리 보기</a></div></div>';
  }
  function mediaHtml(a) { var v = videoBoxHtml(a), m = manualBoxHtml(a); return v || m ? '<div class="gl-media' + (v && m ? ' both' : '') + '">' + v + m + '</div>' : ''; }
  function openManual(a, box) {
    var dl = C.manualDownloadUrl(a.manualUrl), w = null; if (!dl) return false;
    try { w = global.open(dl, '_blank'); if (w) w.opener = null; } catch (e) {}
    log('btn', 'gallery_manual');
    if (!w && box) { var n = box.querySelector('.gl-vnote'); if (!n) { n = document.createElement('div'); n.className = 'gl-vnote'; n.setAttribute('role', 'status'); box.appendChild(n); } n.innerHTML = '새 창이 막혔어요. <a href="' + esc(dl) + '" rel="noopener noreferrer">같은 창에서 열기</a>'; }
    return !!w;
  }
  function findCard(id) { var r = null; S.idx.apps.concat(S.links.items).forEach(function (x) { if (x.id === id) r = x; }); return r; }
  function videoNote(box, a, msg) { // 새 창이 막혔을 때: 같은 창 링크
    var n = box.querySelector('.gl-vnote'); if (!n) { n = document.createElement('div'); n.className = 'gl-vnote'; n.setAttribute('role', 'status'); box.appendChild(n); }
    n.innerHTML = esc(msg) + ' <a href="' + esc(a.videoUrl) + '" rel="noopener noreferrer">같은 창에서 열기</a>';
  }
  function openVideoWindow(a, box) {
    var w = null; try { w = global.open(a.videoUrl, '_blank'); if (w) w.opener = null; } catch (e) {} // noopener 를 주면 성공해도 null 이라 막힘을 알 수 없어요 → 열고 나서 opener 를 끊어요
    log('btn', 'gallery_video');
    if (!w && box) videoNote(box, a, '새 창이 막혔어요.');
    return !!w;
  }
  function playVideo(id) {
    var a = findCard(id), box = $('#glVideo'); if (!a || !a.videoUrl || !box) return;
    var emb = C.videoEmbedUrl(a.videoUrl);
    if (!emb) { openVideoWindow(a, box); return; }
    var vb = box.querySelector('.gl-vbox'); if (!vb) return;
    log('btn', 'gallery_video');
    vb.outerHTML = '<div class="gl-vbox playing" id="glVPlay"><iframe src="' + esc(emb) + '" title="' + esc(a.videoTitle || '사용법 영상') + '" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" sandbox="' + esc(C.VIDEO_SANDBOX) + '"></iframe><div class="gl-vwait" id="glVWait">불러오는 중이에요…</div></div>';
    var f = box.querySelector('iframe'), wait = box.querySelector('#glVWait'), done = false;
    f.addEventListener('load', function () { done = true; if (wait && wait.parentNode) wait.parentNode.removeChild(wait); var n = box.querySelector('.gl-vnote'); if (n && n.parentNode) n.parentNode.removeChild(n); });
    S.vidT = setTimeout(function () { if (!done && box.isConnected) videoNote(box, a, '영상이 잘 안 열려요. 새 창에서 열어 보세요.'); }, VID_WAIT_MS);
    var cap = box.querySelector('.gl-vcap'); if (cap && !cap.querySelector('[data-act="vstop"]')) { var b = document.createElement('button'); b.type = 'button'; b.className = 'gl-btn sm'; b.setAttribute('data-act', 'vstop'); b.textContent = '✕ 영상 닫기'; cap.appendChild(b); }
  }
  function stopVideo() { clearTimeout(S.vidT); if (S.view === 'detail') render(); }
  /* 관리자 전용(관리자 모드 기기에서만): 카드 상세의 [✏️ 수정] [🙈 숨기기]. 저장·숨김은 서버가 관리자 열쇠를 확인하고 해요(js/gallery-manage.js). */
  function isAdmin() { try { return !!(global.JMGalleryAdmin && JMGalleryAdmin.canManage && JMGalleryAdmin.canManage()); } catch (e) { return false; } }
  function adminBar(a) {
    if (!isAdmin()) return '';
    return '<div class="gl-admbar" role="group" aria-label="관리자 전용"><span class="gl-admtag">🔧 관리자</span><button type="button" class="gl-btn xl blue" data-act="gmEdit" data-id="' + esc(a.id) + '">✏️ 수정</button><button type="button" class="gl-btn xl" data-act="gmHide" data-id="' + esc(a.id) + '">🙈 숨기기</button></div>';
  }
  function adminHide(id, hide) {
    var a = null; S.idx.apps.concat(S.links.items).forEach(function (x) { if (x.id === id) a = x; });
    S.adminNote = { id: id, t: '처리하는 중…', busy: true }; if (S.view === 'detail') { S.view = 'list'; } render();
    JMGalleryAdmin.ensureManage().then(function () { return JMGalleryManage.quickHide(id, hide); }).then(function () {
      if (hide) S.block[id] = 1; else delete S.block[id];
      S.adminNote = hide ? { id: id, t: '「' + (a ? a.title : id) + '」을 숨겼어요. 선생님 화면에는 안 보여요.', undo: true } : { id: id, t: '다시 나타냈어요. (인터넷 사정에 따라 몇 분 걸릴 수 있어요)' };
      changed(); render();
    }, function (e) { S.adminNote = { id: id, t: '실패했어요: ' + ((global.JMGalleryManage && JMGalleryManage.explain && JMGalleryManage.explain(e)) || (e && e.message) || ''), err: true }; render(); });
  }

  /* ───── 올리기 ───── */
  function freshU() {
    var nm = lsGet(K.name) || lsGet('jm-weather.msg.name') || '';
    return { type: L ? null : 'html', line: S.line, file: null, chk: null, reading: false, meta: { linkUrl: '', title: '', desc: '', how: '', sources: '', videoUrl: '', manualUrl: '', manualTitle: '', subjects: [], grades: [], thumb: null, authorShown: true }, agreed: {}, finalOk: false, name: nm, busy: false, err: '', msg: '', done: null, thumbBusy: false, thumbMsg: '' };
  }
  function uploadHtml() {
    if (S.rules && S.rules.killSwitch) return maintHtml();
    if (tour()) return stateHtml('', '둘러보기에서는 올릴 수 없어요', '구경만 할 수 있어요. 전시관에서 프로그램을 열어 보세요.', '', '<button type="button" class="gl-btn green xl" data-act="tab" data-t="shelf">전시관 보기</button>');
    if (mode() === 'none' || !backendUrl()) return stateHtml('', '올리기를 준비하고 있어요', '곧 선생님들이 만든 프로그램을 올릴 수 있어요.<br>조금만 기다려 주세요.');
    if (S.rulesErr) return stateHtml('', '주의사항을 불러오지 못했어요', '주의사항을 읽어야 올릴 수 있어요. 인터넷을 확인하고 다시 해 보세요.', 'err', '<button type="button" class="gl-btn green xl" data-act="retryrules">다시 해 보기</button>');
    if (!S.rules) return stateHtml('', '불러오는 중이에요…', '올리기 전 주의사항을 가져오고 있어요.');
    if (!S.U) S.U = freshU();
    var U = S.U;
    if (U.done) return doneHtml();
    if (!U.type) return chooseHtml();
    return '<div class="gl-uphead">' + typeBarHtml() + lineBarHtml() + '</div>' + (U.type === 'link' ? linkFormHtml() : oneHtml());
  }
  /* ───── 무엇을 올릴까요? (2026-12-08): ① html 파일 올리기 ② 링크(주소) 넣기 ───── */
  function chooseHtml() {
    return '<div class="gl-choose" role="group" aria-labelledby="glChooseH"><h2 id="glChooseH">무엇을 올릴까요?</h2>' +
      '<div class="gl-choices">' +
      '<button type="button" class="gl-choice" data-act="utype" data-t="html"><span class="ic" aria-hidden="true">📄</span><b>① html 파일 올리기</b><small>내가 만든 프로그램 파일(.html)을 올려요</small></button>' +
      '<button type="button" class="gl-choice link" data-act="utype" data-t="link"><span class="ic" aria-hidden="true">🔗</span><b>② 링크(주소) 넣기</b><small>인터넷 페이지의 주소를 넣어요</small></button>' +
      '</div><p class="gl-hint">올리면 자동 점검을 거쳐 바로 전시관에 걸려요. 사진이나 개인정보가 보이면 관리자가 먼저 살펴봐요.</p></div>';
  }
  function typeBarHtml() {
    if (!L) return '';
    var lk = S.U.type === 'link';
    return '<div class="gl-typebar"><span class="gl-typenow">' + (lk ? '🔗 링크(주소) 넣기' : '📄 html 파일 올리기') + '</span><button type="button" class="gl-btn sm" data-act="utype" data-t="" ' + (S.U.busy ? 'disabled' : '') + '>← 종류 다시 고르기</button></div>';
  }
  function lineBarHtml() { // 정문이 아닌 학교: 수업 줄과 업무 줄 가운데 어디에 걸지
    if (!WORK_ON) return '';
    return '<div class="gl-typebar gl-upline"><span class="gl-lab2">어느 줄에 걸까요?</span>' + linesHtml(upWork() ? 'work' : 'class', 'uline', S.U.busy, ['수업 자료', '업무 자료']) + (upWork() ? '<span class="gl-hint">학생 정보는 올리지 마세요.</span>' : '') + '</div>';
  }
  function linkHintText(u) { // 주소 칸 아래 한 줄: [문제 글(빨강)] 또는 [✓ + 알림]
    var v = String(u || '').trim();
    if (!v) return { t: L.HTTPS_HINT, bad: false };
    var pb = L.problem(v, S.rules);
    if (pb) return { t: pb, bad: true };
    var nt = L.notes(v);
    return { t: '✓ 쓸 수 있는 주소예요 · ' + L.hostOf(v) + (nt.length ? ' · ' + nt[0] : ''), bad: false };
  }
  function linkFormHtml() {
    var U = S.U, m = U.meta, rules = S.rules, n = mustItems().length, lh = linkHintText(m.linkUrl);
    var ver = ' (판 ' + esc(rules.version) + (rules.updated ? ', ' + esc(rules.updated) : '') + ')';
    var rl = U.showRules ? '<div class="gl-rl">' + rules.items.filter(function (it) { return L.itemApplies(it, 'link'); }).map(function (it) { return '<div class="gl-rli"><span class="ic">' + esc(it.ic || '•') + '</span><span>' + esc(C.itemText(rules, it)) + (it.detail ? '<small>' + esc(it.detail) + '</small>' : '') + '</span></div>'; }).join('') + '</div>' : '';
    var more = U.more ? '<div class="gl-more">' +
      groupHtml() +
      '<div class="gl-lab2">이렇게 써요 (줄마다 한 가지) <small id="cHow"></small></div><textarea class="gl-field" id="fHow" data-f="how" maxlength="' + lim('maxHow', 300) + '" rows="2" placeholder="예) 주소를 열고 첫 화면의 시작 단추를 눌러요">' + esc(m.how) + '</textarea></div>' : '';
    return '<div class="gl-up gl-one gl-linkup"><div class="gl-pane">' +
      '<div class="gl-lab2">링크(인터넷 주소) <small>https:// 로 시작해요</small></div>' +
      '<input class="gl-field" id="fLinkUrl" data-f="linkUrl" type="text" inputmode="url" maxlength="' + L.DEF.maxLen + '" value="' + esc(m.linkUrl) + '" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://padlet.com/…" aria-describedby="cLink">' +
      '<small class="gl-vhint gl-linkhint' + (lh.bad ? ' bad' : '') + '" id="cLink" role="status">' + esc(lh.t) + '</small>' +
      '<div class="gl-safe gl-extsafe gl-leave" role="note"><span aria-hidden="true">↗</span><span><b>' + esc(L.LEAVE_TEXT) + '</b><small>' + esc(L.LEAVE_DETAIL) + '</small></span></div>' +
      '<div class="gl-privacy" role="note"><span aria-hidden="true">🔒</span><span>' + esc(L.PRIVACY) + '</span></div>' +
      '</div><div class="gl-pane">' +
      '<div class="gl-lab2">제목 <small id="cTitle"></small></div><input class="gl-field" id="fTitle" data-f="title" maxlength="' + lim('maxTitle', 30) + '" value="' + esc(m.title) + '" autocomplete="off" placeholder="예) 숫자 놀이 모음">' +
      '<div class="gl-lab2">설명 <small id="cDesc"></small></div><input class="gl-field" id="fDesc" data-f="desc" maxlength="' + descMax() + '" value="' + esc(m.desc) + '" autocomplete="off" placeholder="예) 1부터 10까지 세어 봐요">' +
      '<div class="gl-lab2">만든 선생님 <small>한 번 적으면 이 기기에 기억해요</small></div><input class="gl-field" id="fName" data-f="name" maxlength="20" placeholder="선생님 이름" value="' + esc(U.name) + '" autocomplete="off" aria-label="만든 선생님 이름">' +
      '<button type="button" class="gl-chip' + (m.authorShown ? '' : ' on') + '" data-act="hide" aria-pressed="' + !m.authorShown + '" style="align-self:flex-start">' + (m.authorShown ? '☐' : '☑') + ' 이름 숨기기 (관리자는 기록을 볼 수 있어요)</button>' +
      '<button type="button" class="gl-chk' + (U.finalOk ? ' on' : '') + '" data-act="final" role="checkbox" aria-checked="' + U.finalOk + '"><span class="bx">' + (U.finalOk ? '✓' : '') + '</span><span>링크 올리기 주의사항을 읽었고 지킬게요<small style="display:block;font-size:23px;color:#555">주의사항 ' + n + '개' + ver + '</small></span></button>' +
      '<button type="button" class="gl-link" data-act="rules" aria-expanded="' + !!U.showRules + '">' + (U.showRules ? '▲ 주의사항 접기' : '▼ 주의사항 보기') + '</button>' + rl +
      '<button type="button" class="gl-link" data-act="more" aria-expanded="' + !!U.more + '">' + (U.more ? '▲ 더 적기(선택) 접기' : '▼ 더 적기(선택) — ' + (upWork() ? '업무 갈래' : '학교급·교과') + '·사용법') + '</button>' + more +
      '</div></div>' +
      '<div class="gl-foot"><span class="msg" id="glMsg" role="status">' + (U.err ? esc(U.err) : '') + '</span><span class="sp"></span><button type="button" class="gl-btn main xl" id="glNext" data-act="send" disabled>⬆ 올리기</button></div>';
  }
  /* 올리기는 한 화면이에요(2026-12-05): ① 파일 ② 프로그램 이름 ③ 한 줄 설명 ④ 올리는 선생님 이름(이 기기에 기억) ⑤ 동의 한 칸(+「주의사항 보기」 펼침) ⑥ 올리기.
     학교급·교과·사용법·출처는 「더 적기(선택)」에 접어 두고, 비워 두면 교과 「기타」·학년 「전 학년」으로 보내요. 대표 그림은 기본 그림(thumb: null)이고, 「화면으로 찍기」(격리 미리보기 창에서 한 장 찍기) · Ctrl+V 붙여넣기 · 이미지 끌어놓기/고르기로 바꿀 수 있어요.
     어느 길이든 C.recompress 로 480×288 JPEG(목표 60KB·상한 80KB·서버 maxThumbBytes 이하)로 다시 그려서 U.meta.thumb = { kind:'image', data } 에 넣어요. 실패하면 기본 그림(thumb: null)으로 돌아가고 올리기는 막지 않아요. */
  var DESC_MAX = 60;
  function descMax() { return Math.min(DESC_MAX, lim('maxDesc', 120)); }
  function readyInfo() { // 올리기에 모자란 것 목록(비면 올릴 수 있어요)
    var U = S.U, m = U.meta, miss = [];
    if (U.type === 'link') { if (!m.linkUrl.trim() || L.problem(m.linkUrl, S.rules)) miss.push('올바른 주소'); }
    else if (!U.file) miss.push('파일'); else if (!U.chk || U.chk.blocks) miss.push('점검 통과');
    if (!m.title.trim()) miss.push(U.type === 'link' ? '제목' : '프로그램 이름');
    if (!m.desc.trim()) miss.push(U.type === 'link' ? '설명' : '한 줄 설명');
    if (!U.name.trim()) miss.push('선생님 이름');
    if (!U.finalOk) miss.push('동의');
    return miss;
  }
  function fileSideHtml() {
    var U = S.U, f = U.file, left;
    if (U.reading) return '<div class="gl-drop"><div>파일을 읽는 중이에요…</div></div>';
    if (!f) return '<div class="gl-drop" id="glDrop"><span style="font-size:70px">📄</span><div>HTML 파일 하나를 여기에 끌어다 놓거나<br>아래 단추를 눌러 고르세요</div><button type="button" class="gl-btn green xl" data-act="pickfile">파일 고르기</button><small>HTML 파일 하나 · ' + C.fmtKB(lim('maxBytes', 512000)) + ' 이하</small>' + (U.fileErr ? '<div class="gl-hint" style="color:#A31515">' + esc(U.fileErr) + '</div>' : '') + '</div>';
    var bl = U.chk && U.chk.blocks;
    var line;
    if (!U.chk) line = '';
    else if (bl) line = '<div class="gl-one-chk no">× 자동 점검에서 걸렸어요<ul>' + U.chk.results.filter(function (r) { return r.severity === 'block'; }).map(function (r) { return '<li><b>' + esc(r.label) + '</b>' + (r.hits.length ? ' ' + r.hits.length + '곳 (' + r.hits.map(function (h) { return h.line + '번째 줄'; }).slice(0, 3).join(', ') + ')' : '') + (r.hint ? ' — ' + esc(r.hint) : '') + '</li>'; }).join('') + '</ul>고친 파일로 다시 골라 주세요.</div>';
    else line = '<div class="gl-one-chk ok">✓ 자동 점검 통과' + (U.chk.warns ? '<small> (살펴볼 곳 ' + U.chk.warns + '곳)</small>' : '') + '</div>';
    return '<div class="gl-file' + (bl ? ' bad' : '') + '"><span style="font-size:44px">📄</span><div>' + esc(f.name) + '<small>' + C.fmtKB(f.size) + '</small></div><button type="button" class="gl-btn sm" style="margin-left:auto" data-act="pickfile">바꾸기</button></div>' + line +
      (bl ? '' : '<div><button type="button" class="gl-btn green" data-act="preview"' + (f.text == null ? ' disabled' : '') + '>▶ 먼저 열어 보기</button></div>') + (U.fileErr ? '<div class="gl-hint" style="color:#A31515">' + esc(U.fileErr) + '</div>' : '');
  }
  function thumbRowHtml() { // 대표 그림 칸(작게 한 줄): 미리보기 + 단추 둘 + 안내
    var U = S.U, m = U.meta, t = m.thumb && m.thumb.kind === 'image' ? m.thumb : null, can = !!(U.file && U.file.text != null && !(U.chk && U.chk.blocks));
    var pv = t ? '<div class="gl-thbox"><img src="' + esc(t.data) + '" alt="내 대표 그림"></div>' : artBox({ id: m.title || 'x', subjects: m.subjects }, 'gl-thbox gl-art');
    var kb = t ? ' · ' + C.fmtKB(C.dataBytes(t.data)) : '';
    return '<div class="gl-lab2">대표 그림 <small>' + (t ? '내가 정한 그림' + kb : '안 정하면 기본 그림이에요') + '</small></div>' +
      '<div class="gl-throw" id="glThumbDrop">' + pv + '<div class="gl-thside"><div class="gl-thbtns">' +
      '<button type="button" class="gl-btn sm green" data-act="capture"' + (can && !U.thumbBusy ? '' : ' disabled') + ' title="' + (can ? '프로그램을 열어 한 장 찍어요' : '먼저 파일을 골라 주세요') + '">📸 화면으로 찍기</button>' +
      '<button type="button" class="gl-btn sm" data-act="thumbfile"' + (U.thumbBusy ? ' disabled' : '') + '>🖼 그림 고르기</button>' +
      (t ? '<button type="button" class="gl-btn sm" data-act="thumbdef">기본으로</button>' : '') + '</div>' +
      '<small class="gl-thhint" id="glThumbMsg" role="status">' + (U.thumbBusy ? '만드는 중이에요…' : U.thumbMsg ? esc(U.thumbMsg) : 'Ctrl+V 로 붙여넣거나 그림 파일을 여기에 끌어놓아도 돼요') + '</small></div>' +
      '<input type="file" id="glThumbFile" accept="image/jpeg,image/png,image/webp,image/gif,image/bmp" hidden></div>';
  }
  function oneHtml() {
    var U = S.U, m = U.meta, rules = S.rules, n = mustItems().length;
    var ver = ' (판 ' + esc(rules.version) + (rules.updated ? ', ' + esc(rules.updated) : '') + ')';
    var rl = U.showRules ? '<div class="gl-rl">' + rules.items.filter(function (it) { return !L || L.itemApplies(it, 'html'); }).map(function (it) { return '<div class="gl-rli"><span class="ic">' + esc(it.ic || '•') + '</span><span>' + esc(C.itemText(rules, it)) + (it.detail ? '<small>' + esc(it.detail) + '</small>' : '') + '</span></div>'; }).join('') + '</div>' : '';
    var vprob = C.videoUrlProblem(m.videoUrl), vid = '<div class="gl-lab2">사용법 영상 링크(있으면) <small>구글 드라이브·유튜브 주소</small></div><input class="gl-field" id="fVideo" data-f="videoUrl" type="url" inputmode="url" maxlength="300" value="' + esc(m.videoUrl) + '" autocomplete="off" spellcheck="false" placeholder="https://drive.google.com/file/d/…/view?usp=sharing"><small class="gl-vhint' + (vprob ? ' bad' : '') + '" id="cVideo">' + esc(vprob || (m.videoUrl.trim() ? '✓ 쓸 수 있는 주소예요' : '드라이브 파일의 공유를 「링크가 있는 모든 사용자」로 해야 영상이 보여요.')) + '</small>';
    var mprob = C.manualUrlProblem(m.manualUrl), man = '<div class="gl-lab2">설명서(PDF) 링크(있으면) <small>구글 드라이브 PDF 주소</small></div><input class="gl-field" id="fManual" data-f="manualUrl" type="url" inputmode="url" maxlength="300" value="' + esc(m.manualUrl) + '" autocomplete="off" spellcheck="false" placeholder="https://drive.google.com/file/d/…/view?usp=sharing"><small class="gl-vhint' + (mprob ? ' bad' : '') + '" id="cManual">' + esc(mprob || (m.manualUrl.trim() ? '✓ 쓸 수 있는 주소예요' : '드라이브 파일의 공유를 「링크가 있는 모든 사용자」로 해야 내려받아져요.')) + '</small>' +
      '<div class="gl-lab2">설명서 이름 <small>40자까지 · 없어도 돼요</small></div><input class="gl-field" id="fManualTitle" data-f="manualTitle" maxlength="40" value="' + esc(m.manualTitle) + '" autocomplete="off">';
    var more = U.more ? '<div class="gl-more">' +
      groupHtml() +
      '<div class="gl-lab2">이렇게 써요 (줄마다 한 가지) <small id="cHow"></small></div><textarea class="gl-field" id="fHow" data-f="how" maxlength="' + lim('maxHow', 300) + '" rows="2" placeholder="예) 열기를 눌러요">' + esc(m.how) + '</textarea>' +
      '<div class="gl-lab2">그림·소리 출처 <small>없으면 「직접 만듦」</small></div><input class="gl-field" id="fSrc" data-f="sources" maxlength="' + lim('maxSources', 100) + '" value="' + esc(m.sources) + '" autocomplete="off">' + vid + man + '</div>' : '';
    return '<div class="gl-up gl-one"><div class="gl-pane">' + fileSideHtml() + thumbRowHtml() + '<input type="file" id="glFile" accept=".html,.htm,text/html" hidden></div>' +
      '<div class="gl-pane">' +
      '<div class="gl-lab2">프로그램 이름 <small id="cTitle"></small></div><input class="gl-field" id="fTitle" data-f="title" maxlength="' + lim('maxTitle', 30) + '" value="' + esc(m.title) + '" autocomplete="off" placeholder="예) 동전 모아 계산해요">' +
      '<div class="gl-lab2">한 줄 설명 <small id="cDesc"></small></div><input class="gl-field" id="fDesc" data-f="desc" maxlength="' + descMax() + '" value="' + esc(m.desc) + '" autocomplete="off" placeholder="예) 1부터 10까지 세어 봐요">' +
      '<div class="gl-lab2">올리는 선생님 이름 <small>한 번 적으면 이 기기에 기억해요</small></div><input class="gl-field" id="fName" data-f="name" maxlength="20" placeholder="선생님 이름" value="' + esc(U.name) + '" autocomplete="off" aria-label="선생님 이름">' +
      '<button type="button" class="gl-chip' + (m.authorShown ? '' : ' on') + '" data-act="hide" aria-pressed="' + !m.authorShown + '" style="align-self:flex-start">' + (m.authorShown ? '☐' : '☑') + ' 이름 숨기기 (관리자는 기록을 볼 수 있어요)</button>' +
      '<button type="button" class="gl-chk' + (U.finalOk ? ' on' : '') + '" data-act="final" role="checkbox" aria-checked="' + U.finalOk + '"><span class="bx">' + (U.finalOk ? '✓' : '') + '</span><span>올리기 전 주의사항을 읽었고 지킬게요<small style="display:block;font-size:23px;color:#555">주의사항 ' + n + '개' + ver + '</small></span></button>' +
      '<button type="button" class="gl-link" data-act="rules" aria-expanded="' + !!U.showRules + '">' + (U.showRules ? '▲ 주의사항 접기' : '▼ 주의사항 보기') + '</button>' + rl +
      '<button type="button" class="gl-link" data-act="more" aria-expanded="' + !!U.more + '">' + (U.more ? '▲ 더 적기(선택) 접기' : '▼ 더 적기(선택) — ' + (upWork() ? '업무 갈래' : '학교급·교과') + '·사용법·출처·영상·설명서') + '</button>' + more +
      '</div></div>' +
      '<div class="gl-foot"><span class="msg" id="glMsg" role="status">' + (U.err ? esc(U.err) : '') + '</span><span class="sp"></span><button type="button" class="gl-btn main xl" id="glNext" data-act="send" disabled>⬆ 올리기</button></div>';
  }
  function syncOne() { // 입력할 때마다 글자 수와 「올리기」 단추 상태만 고쳐요(화면을 다시 그리지 않아요)
    var U = S.U; if (!U || U.done) return;
    var m = U.meta, set = function (id, txt) { var e = $('#' + id); if (e) e.textContent = txt; };
    set('cTitle', m.title.length + ' / ' + lim('maxTitle', 30)); set('cDesc', m.desc.length + ' / ' + descMax()); set('cHow', m.how.length + ' / ' + lim('maxHow', 300));
    var lkh = $('#cLink'); if (lkh) { var lt = linkHintText(m.linkUrl); lkh.textContent = lt.t; lkh.className = 'gl-vhint gl-linkhint' + (lt.bad ? ' bad' : ''); }
    var vh = $('#cVideo'); if (vh) { var vp = C.videoUrlProblem(m.videoUrl); vh.textContent = vp || (m.videoUrl.trim() ? '✓ 쓸 수 있는 주소예요' : '드라이브 파일의 공유를 「링크가 있는 모든 사용자」로 해야 영상이 보여요.'); vh.className = 'gl-vhint' + (vp ? ' bad' : ''); }
    var mh = $('#cManual'); if (mh) { var mp = C.manualUrlProblem(m.manualUrl); mh.textContent = mp || (m.manualUrl.trim() ? '✓ 쓸 수 있는 주소예요' : '드라이브 파일의 공유를 「링크가 있는 모든 사용자」로 해야 내려받아져요.'); mh.className = 'gl-vhint' + (mp ? ' bad' : ''); }
    var miss = readyInfo(), n = $('#glNext');
    if (n) { n.disabled = !!miss.length || U.busy; n.textContent = U.busy ? '올리는 중…' : '⬆ 올리기'; }
    var g = $('#glMsg'); if (g && !U.err) g.textContent = miss.length && !U.busy ? '남은 것: ' + miss.join(' · ') : '';
  }
  function groupHtml() { // 「더 적기」의 분류 칸. 업무 줄이면 갈래만, 수업 줄이면 학교급 → 그 학교급의 교과
    var m = S.U.meta;
    if (upWork()) return '<div class="gl-lab2">업무 갈래 <small>고르지 않으면 「그 밖의 업무」</small></div><div class="gl-filters">' + chipsMulti(C.WORKS, m.subjects, 'subjects') + '</div>';
    return '<div class="gl-lab2">학교급 <small>고르지 않으면 「모두」</small></div><div class="gl-filters">' + C.GRADES.map(function (x) { var on = C.stageOn(m.grades, x.k); return '<button type="button" class="gl-chip' + (on ? ' on' : '') + '" data-act="mchip" data-key="grades" data-v="' + esc(x.k) + '" aria-pressed="' + on + '">' + esc(x.n) + '</button>'; }).join('') + '</div>' +
      '<div class="gl-lab2">교과 <small>3개까지 · 고르지 않으면 「기타」</small></div><div class="gl-filters">' + chipsMulti(C.subjectsFor(m.grades), m.subjects, 'subjects') + '</div>';
  }
  function upWork() { return WORK_ON && !!S.U && S.U.line === 'work'; }
  function groupOf(m) { var w = upWork(); return { subjects: m.subjects.length ? m.subjects : [w ? 'biz_etc' : 'study'], grades: w || !m.grades.length ? ['전학년'] : m.grades }; } // 서버에 보낼 분류
  function chipsMulti(arr, sel, key) { return arr.map(function (x) { var on = sel.indexOf(x.k) >= 0; return '<button type="button" class="gl-chip' + (on ? ' on' : '') + '" data-act="mchip" data-key="' + key + '" data-v="' + esc(x.k) + '" aria-pressed="' + on + '">' + esc(x.n) + '</button>'; }).join(''); }
  function doneHtml() {
    var U = S.U, d = U.done;
    if (d.published) // 서버가 즉시 공개로 받은 경우만(응답 status 가 published/live). 관리자는 나중에 확인해서 내려요(사후 검토).
      return '<div class="gl-wait" style="flex:1"><img src="' + esc(mascot()) + '" alt=""><h2>올렸어요! 전시관에 걸렸어요</h2><p>1~2분 뒤면 모든 학교 에이랩에 보여요. 관리자 선생님이 나중에 살펴보고,<br>문제가 있으면 내려요.</p><div class="gl-track"><span class="dn">① 올렸어요</span>→<span class="dn">② 전시 중</span>→<span class="on">③ 나중에 확인</span></div>' +
        '<p style="font-size:24px;color:#6B5A52">' + (d.type === 'link' ? '🔗 링크로 올렸어요 · ' : '') + '접수 번호 ' + esc(d.id || '') + '</p><div style="display:flex;gap:16px;margin-top:10px"><button type="button" class="gl-btn xl" data-act="again">다른 프로그램 올리기</button><button type="button" class="gl-btn green xl" data-act="tab" data-t="shelf">전시관 보기</button></div></div>';
    return '<div class="gl-wait" style="flex:1"><img src="' + esc(mascot()) + '" alt=""><h2>올렸어요! 승인을 기다려요</h2><p>' + esc((S.rules && S.rules.reviewerName || '관리자') + ' 선생님이 살펴본 뒤에 전시관에 걸려요.') + '<br>보통 하루에서 사흘쯤 걸려요.</p>' + (d.type === 'link' ? '<p class="gl-hint">지금은 링크도 관리자가 확인한 뒤에 전시돼요. 아직 전시관에는 보이지 않아요.</p>' : '') + '<div class="gl-track"><span class="dn">① 올렸어요</span>→<span class="on">② 살펴보는 중</span>→<span>③ 전시돼요</span></div>' +
      '<p style="font-size:24px;color:#6B5A52">' + (d.type === 'link' ? '🔗 링크로 올렸어요 · ' : '') + '접수 번호 ' + esc(d.id || '') + (d.message ? ' · ' + esc(d.message) : '') + '</p>' + (d.compat ? '<p class="gl-hint">승인되면 「🔗 링크」 카드로 나와요. 누르면 바깥 사이트가 새 탭으로 열려요.' + (d.cut ? ' (사용법이 길어서 앞부분만 실렸어요.)' : '') + '</p>' : '') +
      '<div style="display:flex;gap:16px;margin-top:10px"><button type="button" class="gl-btn xl" data-act="again">다른 프로그램 올리기</button><button type="button" class="gl-btn green xl" data-act="tab" data-t="shelf">전시관 보기</button></div></div>';
  }

  /* ───── 올리기 동작 ───── */
  function recheck() {
    var U = S.U; if (!U.file) { U.chk = null; return; }
    var lenient = U.file.text == null;
    U.chk = C.runChecks(U.file.text, U.file.size, { sources: U.meta.sources }, S.rules);
    if (lenient) U.chk.blocks = Math.max(U.chk.blocks, 1);
  }
  function pickFile(f) {
    var U = S.U; if (!U || !S.rules) return;
    var max = lim('maxBytes', 512000);
    U.reading = true; U.err = ''; U.fileErr = ''; render();
    var blob = f.size > max * 4 ? f.slice(0, 200000) : f;
    var rd = blob.arrayBuffer ? blob.arrayBuffer() : new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsArrayBuffer(blob); });
    rd.then(function (buf) {
      var over = f.size > max * 4, text = over ? new TextDecoder('utf-8').decode(buf) : C.decodeUtf8(buf);
      return C.sha256Hex(over ? new ArrayBuffer(0) : buf).then(function (h) {
        U.file = { name: String(f.name || 'app.html').slice(0, 80), size: f.size, buf: over ? null : buf, text: text, sha: h || '' };
        var at = String(f.name || '').replace(/\.html?$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, lim('maxTitle', 30)); if (!U.meta.title || U.meta.title === U.autoTitle) { U.meta.title = at; U.autoTitle = at; } // 이름 칸은 파일 이름으로 채워 주되, 직접 고친 건 그대로 둬요
        U.agreed = {}; U.finalOk = false;
        recheck();
      });
    }).catch(function () { U.file = null; U.chk = null; U.fileErr = '파일을 읽지 못했어요. 다시 골라 주세요.'; }).then(function () { U.reading = false; render(); });
  }
  function agreedIds() { return mustItems().filter(function (it) { return S.U.agreed[it.id]; }).map(function (it) { return it.id; }); }
  function token() { var t = lsGet('jm-weather.msg.tok'); if (/^[a-z0-9]{24,64}$/.test(t || '')) return t; t = lsGet(K.tok); if (!/^[a-z0-9]{24,64}$/.test(t || '')) { t = S.tok || rnd(32); S.tok = t; lsSet(K.tok, t); } return t; } // S.tok: 저장이 막힌 창에서도 열려 있는 동안은 같은 열쇠
  function sendUpload() {
    var U = S.U, m = U.meta;
    if (U.busy) return;
    U.err = '';
    if (tour()) { U.err = '둘러보기에서는 올릴 수 없어요.'; return render(); }
    var name = U.name.trim();
    if (U.type === 'link') return sendLink();
    if (!U.finalOk) { U.err = '마지막 확인 칸을 눌러 주세요.'; return render(); }
    if (!m.title.trim()) { U.err = '프로그램 이름을 적어 주세요.'; render(); var tt = $('#fTitle'); if (tt) tt.focus(); return; }
    if (!m.desc.trim()) { U.err = '한 줄 설명을 적어 주세요.'; render(); var dd = $('#fDesc'); if (dd) dd.focus(); return; }
    var vpb = C.videoUrlProblem(m.videoUrl); if (vpb) { U.err = vpb; U.more = true; render(); var vv = $('#fVideo'); if (vv) vv.focus(); return; }
    var mpb = C.manualUrlProblem(m.manualUrl); if (mpb) { U.err = mpb; U.more = true; render(); var mm = $('#fManual'); if (mm) mm.focus(); return; }
    if (!name) { U.err = '선생님 이름을 적어 주세요.'; render(); var n = $('#fName'); if (n) n.focus(); return; }
    if (!U.file || !U.file.buf || (U.chk && U.chk.blocks)) { U.err = '파일을 다시 확인해 주세요.'; return render(); }
    lsSet(K.name, name);
    var tok = token();
    var body = { action: ACT.upload, name: name, school: schoolTag(), token: tok, tok: tok, clientV: 1,
      meta: { title: m.title.trim(), desc: m.desc.trim(), how: (L ? L.neutralize(m.how) : m.how).trim(), sources: m.sources.trim(), subjects: groupOf(m).subjects, grades: groupOf(m).grades, level: ['기본교육과정'], tags: [], authorShown: m.authorShown, videoUrl: C.cleanVideoUrl(m.videoUrl), manualUrl: C.cleanManualUrl(m.manualUrl), manualTitle: C.cleanManualTitle(m.manualTitle),
        thumb: m.thumb && m.thumb.kind === 'image' && C.dataBytes(m.thumb.data) > thumbCap() ? null : m.thumb ? (m.thumb.kind === 'preset' ? { kind: 'preset', key: m.thumb.key } : { kind: 'image', data: m.thumb.data }) : null },
      html: C.toBase64(U.file.buf), bytes: U.file.size, sha256: U.file.sha, rulesVersion: S.rules.version, rulesHash: S.rulesHash, agreed: agreedIds(), checks: C.checkSummary(U.chk) };
    U.busy = true; render();
    log('btn', 'gallery_upload');
    post(body, 90000).then(function (j) {
      U.busy = false;
      if (j && j.ok) { U.done = { id: String(j.id || ''), message: String(j.message || ''), published: /^(published|live)$/.test(j.status || '') }; rememberMine(m.title.trim(), U.done.id); tellUploaded(j); U.file = null; U.chk = null; }
      else U.err = friendly(j && j.error, j && j.message);
      if (j && !j.ok && j.error === 'rules') { ensureRules(true).then(function () { if (S.U) { S.U.agreed = {}; S.U.finalOk = false; } render(); }); }
      render();
    }, function (e) { U.busy = false; U.err = friendly(e && e.code || 'net'); render(); });
  }
  /* ───── 링크(주소) 올리기 ─────
     새 서버: galleryUpload 본문에 type:'link' + meta.url (html 없음) → 서버가 같은 규칙(docs/alab-link-server.md)으로 다시 검사해 같은 접수 줄·심사·승인 흐름에 저장해요.
     옛 서버(링크를 모르는 판): 「올릴 파일이 없어요」 또는 html 전용 항목 동의 오류가 오면(그 경우 아무것도 저장되지 않았어요) 주소가 글자로만 적힌 안내 카드(html, tags ['링크'])로 바꿔 한 번 더 올려요. */
  function sendLink() {
    var U = S.U, m = U.meta, name = U.name.trim();
    function stop(msg, sel) { U.err = msg; render(); var e = sel && $(sel); if (e) e.focus(); }
    if (!U.finalOk) return stop('마지막 확인 칸을 눌러 주세요.');
    var pb = L.problem(m.linkUrl, S.rules); if (pb) return stop(pb, '#fLinkUrl');
    var url = L.clean(m.linkUrl, S.rules), title = m.title.trim(), desc = m.desc.trim();
    if (!title) return stop('제목을 적어 주세요.', '#fTitle');
    if (!desc) return stop('설명을 적어 주세요.', '#fDesc');
    if (!name) return stop('만든 선생님 이름을 적어 주세요.', '#fName');
    var pii = L.piiLike(title + ' ' + desc); if (pii) return stop('제목·설명에 ' + pii + ' 개인정보는 쓰지 마세요.', '#fDesc');
    var rp = L.repeatProblem(jget(K.linklog), url); if (rp) return stop(rp);
    lsSet(K.name, name);
    var tok = token(), cm = { title: title, desc: desc, how: L.neutralize(m.how).trim(), sources: '', subjects: groupOf(m).subjects, grades: groupOf(m).grades, level: ['기본교육과정'], tags: [], authorShown: m.authorShown };
    var body = { action: ACT.upload, name: name, school: schoolTag(), token: tok, tok: tok, clientV: 1, type: 'link', meta: Object.assign({ type: 'link', url: url, thumb: null }, cm), bytes: 0, rulesVersion: S.rules.version, rulesHash: S.rulesHash, agreed: agreedIds(), checks: { block: [], warn: [] } };
    U.busy = true; render();
    log('btn', 'gallery_upload_link');
    function fin(j, compat, cut) { U.busy = false; U.done = { id: String(j.id || ''), message: String(j.message || ''), type: 'link', compat: !!compat, cut: !!cut, published: /^(?:published|live)$/.test(String(j.status || "")) }; rememberMine(title, U.done.id); tellUploaded(j); lsSet(K.linklog, JSON.stringify(L.logAdd(jget(K.linklog), url))); U.file = null; U.chk = null; render(); }
    function fail(j) { U.busy = false; U.err = friendly(j && j.error, j && j.message); if (j && j.error === 'rules') { ensureRules(true).then(function () { if (S.U) { S.U.agreed = {}; S.U.finalOk = false; } render(); }); } render(); }
    function oldServer(j) { return !!j && !j.ok && ((j.error === 'bad' && /올릴 파일이 없어요/.test(j.message || '')) || (j.error === 'agree' && /R-(?:send|size|media|font)\b/.test(j.message || ''))); }
    function compat() {
      // 옛 서버: 주소를 「이렇게 써요」 첫 줄 표식에 실어서(L.compatHow) 화면이 눌러서 열리는 링크 카드로 알아봐요(docs/alab-link-server.md). 서버의 사용법 한도 안에 못 들어가는 긴 주소는 거절해요.
      if (!L.compatCarries(url, lim('maxHow', 300))) { U.busy = false; U.err = '지금 서버에서는 주소가 ' + L.compatMaxUrl(lim('maxHow', 300)) + '자까지만 올릴 수 있어요. 더 짧은 주소(공유 주소 같은 것)를 써 주세요.'; render(); var fu = $('#fLinkUrl'); if (fu) fu.focus(); return; }
      var cut = L.neutralize(m.how).trim().length > lim('maxHow', 300) - L.COMPAT_PREFIX.length - url.length - 1;
      cm = Object.assign({}, cm, { how: L.compatHow(url, m.how, lim('maxHow', 300)) });
      var stub = L.stubHtml({ title: title, desc: desc, url: url }), buf = new TextEncoder().encode(stub).buffer, src = L.COMPAT_SRC;
      var chk = C.runChecks(stub, buf.byteLength, { sources: src }, S.rules);
      if (chk.blocks) { U.busy = false; U.err = '지금은 링크를 올릴 수 없어요. 관리자에게 알려 주세요.'; return render(); }
      return C.sha256Hex(buf).then(function (h) {
        var b2 = { action: ACT.upload, name: name, school: schoolTag(), token: tok, tok: tok, clientV: 1, meta: Object.assign({ sources: src, thumb: null }, cm, { tags: [L.COMPAT_TAG], sources: src }), html: C.toBase64(buf), bytes: buf.byteLength, sha256: h || '', rulesVersion: S.rules.version, rulesHash: S.rulesHash, agreed: mustItems(true).map(function (it) { return it.id; }), checks: C.checkSummary(chk) };
        return post(b2, 90000).then(function (j2) { if (j2 && j2.ok) fin(j2, true, cut); else fail(j2); });
      });
    }
    post(body, 90000).then(function (j) {
      if (j && j.ok) return fin(j, false);
      if (oldServer(j)) return compat();
      fail(j);
    }).catch(function (e) { U.busy = false; U.err = friendly(e && e.code || 'net'); render(); });
  }
  function tellUploaded(j) { try { global.dispatchEvent(new CustomEvent('jm-gallery-uploaded', { detail: { status: /^(?:published|live)$/.test(String(j && j.status || '')) ? 'published' : 'pending' } })); } catch (e) {} } // 제목·이름·번호는 싣지 않아요
  function rememberMine(title, id) { var l = jget(K.mine) || []; if (!Array.isArray(l)) l = []; l.unshift({ id: id, t: title.slice(0, 40), at: Date.now() }); lsSet(K.mine, JSON.stringify(l.slice(0, 10))); }
  function friendly(code, msg) {
    var M = { rules: '주의사항이 새로 바뀌었어요. 다시 확인해 주세요.', noapi: '갤러리 서버가 아직 준비되지 않았어요.',
      timeout: '지금은 연결이 안 돼요. 잠시 뒤에 다시 해 주세요.', http: '지금은 연결이 안 돼요. 잠시 뒤에 다시 해 주세요.', net: '지금은 연결이 안 돼요. 잠시 뒤에 다시 해 주세요.' };
    if (code === 'rules' || code === 'noapi' || code === 'timeout' || code === 'http' || code === 'net') return M[code];
    return msg || '잘 안 됐어요. 잠시 뒤에 다시 해 주세요.';
  }

  /* ───── 격리된 창으로 열기 ───── */
  function closeRun() {
    if (!S.run) return;
    clearTimeout(S.runT); clearTimeout(S.capT); S.cap = null;
    if (S.run.el && S.run.el.parentNode) S.run.el.parentNode.removeChild(S.run.el); // iframe 도 같이 사라져요
    S.run = null; bump();
    var f = $('.gl-x'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  function fetchAppHtml(a) { // 하루 열기 등 바깥에서 쓰는 「프로그램 파일 받기」: openRun 과 같은 검사(내림·크기·sha256)를 거쳐 html 글을 돌려줘요
    return loadBlock().then(function () {
      if (S.block[a.id]) throw new Error('blocked');
      var m = mode();
      var p = (m === 'mock' || m === 'sample') ? mockCall('file', a.id) : (a.file ? C_fetchText(base() + a.file, 30000) : Promise.reject(new Error('nofile')));
      return p.then(function (html) {
        if (typeof html !== 'string' || !html) throw new Error('empty');
        if (html.length > 4 * 1048576) throw new Error('big');
        if (m === 'live' && a.sha256) return C.sha256Hex(html).then(function (h) { if (h && h !== a.sha256) throw new Error('sha'); return html; });
        return html;
      });
    });
  }

  /* ───── 바깥 프로그램(links.json)을 상황판 안 창(iframe)으로 열기 ─────
     위쪽 큰 단추: 「◀ 상황판으로」(에이랩까지 모두 닫기) · 「✕ 닫기」(프로그램만 닫고 카드로). 기기 뒤로 가기는 back-nav 가 「✕ 닫기」(data-act=runclose)를 눌러 줘요.
     sandbox 에 allow-same-origin 이 없어서 저장·카메라·마이크는 안 될 수 있어요 → 그런 카드는 links.json 에 openMode:'window' (새 창).
     다른 출처 페이지는 안을 읽을 수 없어서 「비어 있음」은 못 알아내요. 8초 안에 load 가 안 오면 「새 창에서 열기」 안내를 띄워요(불러온 뒤에도 바의 「↗ 새 창」은 늘 있어요). */
  var LINK_WAIT_MS = 8000;
  function findLink(id) { var r = null; S.links.items.forEach(function (x) { if (x.id === id) r = x; }); return r; }
  function openLinkFrame(a) {
    if (!a || !a.isLink || !C.isAllowedUrl(a.url)) return false;
    closeRun();
    var el = document.createElement('div'); el.className = 'gl-run gl-lf'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', a.title + ' 실행 창');
    el.innerHTML = '<div class="gl-runbar gl-lfbar"><img src="' + esc(mascot()) + '" alt=""><div class="gl-lftitle"><b>' + esc(a.title) + '</b></div><span class="sp"></span>' +
      '<a class="gl-btn gl-lfnew" data-act="linkopen" href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">↗ 새 창</a><button type="button" class="gl-btn blue gl-lfhome" data-act="lfhome">◀ 상황판으로</button><button type="button" class="gl-btn main gl-lfx" data-act="runclose">✕ 닫기</button></div>' +
      '<div class="gl-runbody"><div class="gl-state gl-lfwait"><img src="' + esc(mascot()) + '" alt=""><h2>여는 중이에요…</h2><p>잠시만 기다려 주세요.</p></div></div>';
    S.root.appendChild(el);
    var run = S.run = { el: el, a: a, link: true }; log('btn', 'gallery_linkframe');
    S.runT = setTimeout(closeRun, RUN_MAX_MS);
    var body = el.querySelector('.gl-runbody'), wait = el.querySelector('.gl-lfwait'), done = false;
    var f = document.createElement('iframe');
    f.setAttribute('sandbox', C.LINK_SANDBOX); f.setAttribute('referrerpolicy', 'no-referrer'); f.setAttribute('allow', ''); f.setAttribute('title', a.title);
    f.addEventListener('load', function () { if (S.run !== run) return; try { if (f.contentWindow.location.href === 'about:blank') return; } catch (e) {} /* 다른 출처면 읽을 수 없어 던져요 = 진짜 불러온 것 */ done = true; clearTimeout(run.wt); if (wait.parentNode) wait.parentNode.removeChild(wait); var n = el.querySelector('.gl-lfslow'); if (n) n.hidden = true; });
    f.src = a.url; body.appendChild(f); // 주소를 먼저 달아야 빈 창(about:blank)의 load 가 먼저 오지 않아요
    run.wt = setTimeout(function () {
      if (S.run !== run || done) return;
      var n = document.createElement('div'); n.className = 'gl-state gl-lfslow'; n.setAttribute('role', 'status');
      n.innerHTML = '<img src="' + esc(mascot()) + '" alt=""><h2>잘 안 열려요</h2><p>이 프로그램은 안 창에서 열리지 않을 수 있어요. 새 창에서 열어 보세요.</p><a class="gl-btn main xl" data-act="linkopen" href="' + esc(a.url) + '" target="_blank" rel="noopener noreferrer">↗ 새 창에서 열기</a>';
      body.appendChild(n);
    }, LINK_WAIT_MS);
    var fc = el.querySelector('[data-act="runclose"]'); if (fc && mayFocus()) try { fc.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }
  // 하루 열기 등 바깥에서 쓰는 한 줄 열기: JMGallery.openLink(id) → Promise<'frame'|'window'|'detail'|false>
  function openLinkById(id) {
    id = String(id == null ? '' : id);
    function go() {
      var a = findLink(id); if (!a || S.block[a.id]) return false;
      if (a.openMode === 'window') { // 새 창은 눌러서 여는 것만 막히지 않아요 → 바로 열어 보고, 막히면 카드(상세)로
        var w = null; try { w = global.open(a.url, '_blank'); if (w) w.opener = null; } catch (e) {} // noopener 를 주면 성공해도 null 이라 막힘을 알 수 없어요
        if (w) { log('btn', 'gallery_link'); return 'window'; }
        open('shelf'); S.sel = a.id; S.view = 'detail'; render(); return 'detail';
      }
      open('shelf'); S.sel = a.id; S.view = 'detail'; render();
      return openLinkFrame(a) ? 'frame' : false;
    }
    if (S.links.loaded) return Promise.resolve(go());
    return loadIndex().then(function () { return go(); }, function () { return false; });
  }
  // 단독 페이지 ?app=<작품 id>: 눌러서 여는 것과 같은 길로 바로 열어요 → Promise<'run'|'frame'|'detail'|false>. 새 탭으로만 여는 링크는 상세 화면까지만(눌러야 새 탭이 막히지 않아요)
  function openAppById(id) {
    id = String(id == null ? '' : id);
    if (!APP_RE.id.test(id)) return Promise.resolve(false);
    if (!S.open) open('shelf');
    return loadIndex().then(function () {
      var a = null; openable().forEach(function (x) { if (x.id === id) a = x; });
      if (!a) return false;
      S.line = C.isWork(a) && WORK_ON ? 'work' : 'class'; S.tab = 'shelf'; S.sel = id; S.view = 'detail'; render();
      if (a.isLink) return a.openMode !== 'window' && openLinkFrame(a) ? 'frame' : 'detail';
      if (isUserLink(a)) return 'detail';
      openRun(a); return 'run';
    });
  }
  function openRun(a) { // a: 목록의 작품 | { local:true, title, html }
    closeRun();
    var el = document.createElement('div'); el.className = 'gl-run'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', a.title + ' 실행 창');
    el.innerHTML = '<div class="gl-runbar"><img src="' + esc(mascot()) + '" alt=""><div><b>' + esc(a.title) + '</b><br><small>' + (a.capture ? '찍고 싶은 화면을 띄운 뒤 「이 화면 찍기」를 눌러요 · 학생 얼굴·이름이 보이지 않게 해 주세요' : a.local ? '내 파일을 먼저 열어 보는 중이에요 · 아직 올리지 않았어요' : byLine(a) + '이 만들었어요') + '</small></div><span class="gl-iso" title="상황판의 저장소·열쇠에 닿지 못하는 창이에요">🛡 격리된 창 · 학교 정보와 분리</span><span class="sp"></span>' + (a.capture ? '<span class="gl-capmsg" id="glCapMsg" role="status"></span><button type="button" class="gl-btn green" style="min-height:64px" data-act="capnow" id="glCapNow" disabled>📸 이 화면 찍기</button>' : '') +
      '<button type="button" class="gl-btn" style="min-height:64px" data-act="runfs" aria-pressed="false">⛶ 꽉 차게</button><button type="button" class="gl-btn main" style="min-height:64px" data-act="runclose">닫기 ×</button></div>' +
      '<div class="gl-runbody"><div class="gl-state"><img src="' + esc(mascot()) + '" alt=""><h2>여는 중이에요…</h2><p>잠시만 기다려 주세요.</p></div></div>' +
      '<div class="gl-runfoot">💡 이 창은 프로그램만 보여 줘요. 닫으면 갤러리로 돌아와요.<span class="r">sandbox · 쿠키·저장소·부모 창·바깥 연결 없음</span></div>';
    S.root.appendChild(el);
    var run = S.run = { el: el, a: a }; log('btn', 'gallery_run');
    S.runT = setTimeout(closeRun, RUN_MAX_MS);
    var focus = el.querySelector('[data-act="runclose"]'); if (focus && mayFocus()) try { focus.focus({ preventScroll: true }); } catch (e) {}
    function fail(h, p) { if (S.run !== run) return; var b = el.querySelector('.gl-runbody'); b.innerHTML = '<div class="gl-state err"><img src="' + esc(mascot()) + '" alt=""><h2>' + h + '</h2><p>' + p + '</p><button type="button" class="gl-btn xl" data-act="runclose">닫기</button></div>'; }
    function show(html) {
      if (S.run !== run) return;
      var b = el.querySelector('.gl-runbody'); b.innerHTML = '';
      b.appendChild(C.makeFrame(html, a.title, !!a.capture));
      if (a.capture) { var cn = el.querySelector('#glCapNow'); if (cn) cn.disabled = false; }
    }
    if (a.local) { show(a.html); return; }
    loadBlock().then(function () {
      if (S.run !== run) return;
      if (S.block[a.id]) { fail('지금은 쓸 수 없어요', '이 프로그램은 관리자가 잠시 내려 두었어요.'); changed(); return; }
      var m = mode();
      var p = (m === 'mock' || m === 'sample') ? mockCall('file', a.id) : (a.file ? C_fetchText(base() + a.file, 30000) : Promise.reject(new Error('nofile')));
      return p.then(function (html) {
        if (typeof html !== 'string' || !html) throw new Error('empty');
        var cap = 4 * 1048576; if (html.length > cap) throw new Error('big');
        if (m === 'live' && a.sha256) return C.sha256Hex(html).then(function (h) { if (h && h !== a.sha256) { fail('파일이 달라졌어요', '올릴 때의 파일과 달라서 열지 않았어요. 관리자에게 알려 주세요.'); return; } show(html); });
        show(html);
      }).catch(function () { fail('열지 못했어요', '프로그램 파일을 받지 못했어요. 인터넷을 확인하고 다시 해 보세요.'); });
    });
  }

  global.addEventListener('jm-gallery-admin-count', function () { try { var c = S.root && S.open && S.root.querySelector('.gl-admchip'); if (c && global.JMGalleryAdmin) c.innerHTML = JMGalleryAdmin.chipHtml('gl'); } catch (e) {} });

  /* ───── 대표 그림 만들기(화면 찍기 · 붙여넣기 · 파일) ───── */
  function thumbCap() { return Math.min(C.THUMB_CAP, lim('maxThumbBytes', 150000)); }
  function setThumb(src, okMsg) { // 어떤 길이든 같은 재압축을 거쳐요. 실패하면 기본 그림으로 돌아가요(올리기는 막지 않아요)
    var U = S.U; if (!U) return Promise.resolve();
    U.thumbBusy = true; U.thumbMsg = ''; keepFields(); render();
    return C.recompress(src, { maxBytes: lim('maxThumbBytes', 150000), goal: C.THUMB_GOAL, cap: C.THUMB_CAP }).then(function (d) {
      if (C.dataBytes(d) > thumbCap()) throw new Error('size');
      U.meta.thumb = { kind: 'image', data: d }; U.thumbMsg = okMsg || '대표 그림을 만들었어요.';
    }, function (e) { U.meta.thumb = null; U.thumbMsg = '그림을 쓰지 못했어요(' + String(e && e.message || '오류').slice(0, 40) + '). 기본 그림으로 올라가요.'; })
      .then(function () { U.thumbBusy = false; if (S.U === U && S.open && S.tab === 'upload' && !U.done) { keepFields(); render(); } });
  }
  function capFrame() { return S.run && S.run.el ? S.run.el.querySelector('iframe') : null; }
  function capStatus(txt, bad) { var m = S.run && S.run.el.querySelector('#glCapMsg'); if (m) { m.textContent = txt || ''; m.className = 'gl-capmsg' + (bad ? ' bad' : ''); } }
  function capNow() { // 「이 화면 찍기」: 1회용 값을 보내고, 10초 안에 답이 없으면 안내만 하고 창은 그대로 둬요
    var fr = capFrame(); if (!S.run || !S.run.a.capture || !fr || !fr.contentWindow) return;
    var b = S.run.el.querySelector('#glCapNow'); if (S.cap && !S.cap.used) return;
    var cap = S.cap = { nonce: rnd(32), used: false, run: S.run }; clearTimeout(S.capT);
    if (b) b.disabled = true; capStatus('찍는 중이에요…');
    S.capT = setTimeout(function () {
      if (S.cap !== cap || cap.used) return; cap.used = true;
      capStatus('이 프로그램은 화면을 못 찍었어요. 닫고 그림을 고르거나 붙여넣어 주세요(기본 그림이 그대로예요).', true); var nb = S.run && S.run.el.querySelector('#glCapNow'); if (nb) nb.disabled = false;
    }, 10000);
    try { fr.contentWindow.postMessage({ t: 'jmcap', n: cap.nonce }, '*'); } catch (e) { cap.used = true; clearTimeout(S.capT); capStatus('찍지 못했어요. 기본 그림이 그대로예요.', true); if (b) b.disabled = false; }
  }
  var CAP_MAX_CHARS = 700000, CAP_DATA = /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+\/]+={0,2}$/;
  function onCapMsg(e) { // 촬영 틀이 보낸 답: 보낸 창·1회용 값·형식을 모두 확인해요(하나라도 틀리면 조용히 무시)
    var cap = S.cap, fr = capFrame(), d = e.data;
    if (!cap || cap.used || !fr || e.source !== fr.contentWindow || e.origin !== 'null') return;
    if (!d || typeof d !== 'object' || d.t !== 'jmcap' || typeof d.n !== 'string' || d.n !== cap.nonce) return;
    cap.used = true; clearTimeout(S.capT);
    var run = cap.run, U = S.U, fail = function (why) { capStatus(why || '이 프로그램은 화면을 못 찍었어요. 닫고 그림을 고르거나 붙여넣어 주세요(기본 그림이 그대로예요).', true); var nb = S.run && S.run.el.querySelector('#glCapNow'); if (nb) nb.disabled = false; };
    if (d.ok !== true || typeof d.data !== 'string' || d.data.length > CAP_MAX_CHARS || !CAP_DATA.test(d.data)) return fail();
    C.recompress(d.data, { maxBytes: lim('maxThumbBytes', 150000), goal: C.THUMB_GOAL, cap: C.THUMB_CAP }).then(function (out) {
      if (S.run !== run || !S.U || S.U !== U) return;
      if (C.dataBytes(out) > thumbCap()) throw new Error('size');
      U.meta.thumb = { kind: 'image', data: out }; U.thumbMsg = '화면을 찍어서 대표 그림을 만들었어요.'; closeRun(); keepFields(); render();
    }).catch(function () { if (S.run === run) fail('찍은 그림을 쓸 수 없었어요. 다시 찍거나 닫아 주세요(기본 그림이 그대로예요).'); });
  }
  global.addEventListener('message', onCapMsg);
  document.addEventListener('paste', function (e) { // Ctrl+V 로 붙여넣은 이미지(OS 화면 캡처 등)
    var U = S.U; if (!S.open || S.tab !== 'upload' || !U || U.done || U.busy || U.thumbBusy || S.run || (S.rules && S.rules.killSwitch) || tour()) return;
    var cd = e.clipboardData, f = null, i; if (!cd) return;
    var tg = e.target, isText = tg && /^(?:INPUT|TEXTAREA)$/.test(tg.tagName) && tg.type !== 'file';
    if (isText && cd.types && [].indexOf.call(cd.types, 'text/plain') >= 0) return; // 글자 칸에는 글자 붙여넣기가 우선
    var its = cd.items || []; for (i = 0; i < its.length; i++) if (its[i].kind === 'file' && /^image\//i.test(its[i].type)) { f = its[i].getAsFile(); break; }
    if (!f) return; e.preventDefault(); setThumb(f, '붙여넣은 그림으로 대표 그림을 만들었어요.');
  });

  /* ───── 이벤트 ───── */
  function onClick(e) {
    var t = e.target.closest && e.target.closest('[data-act]'); if (!t || !S.root.contains(t) || t.disabled) return;
    var act = t.getAttribute('data-act'), U = S.U;
    switch (act) {
      case 'close': close(); break;
      case 'gaChip': try { JMGalleryAdmin.chipClick(); } catch (x) {} break;
      case 'tab': S.tab = t.getAttribute('data-t') === 'upload' ? 'upload' : 'shelf'; S.view = 'list'; if (S.tab === 'upload') ensureRules(); else { S.newIds = S.newIds || {}; } render(); if (S.tab === 'shelf') markSeen(); break;
      case 'fltclear': S.f = { subj: 'all', grade: 'all', q: '' }; render(); break;
      case 'flt': S.f[t.getAttribute('data-key')] = t.getAttribute('data-v');
        if (t.getAttribute('data-key') === 'grade' && S.f.subj !== 'all' && (!filterApps().length || S.f.grade !== 'all' && !C.subjectsFor(S.f.grade).some(function (x) { return x.k === S.f.subj; }))) S.f.subj = 'all'; // 새 학교급에 없는 교과면 「전체」로
        render(); break;
      case 'grp': S.grp = t.getAttribute('data-v') === 'subj' ? 'subj' : 'theme'; render(); break;
      case 'line': S.line = t.getAttribute('data-v') === 'work' && WORK_ON ? 'work' : 'class'; S.f = { subj: 'all', grade: 'all', q: '' }; render(); break;
      case 'uline': if (U && !U.busy) { keepFields(); U.line = t.getAttribute('data-v') === 'work' ? 'work' : 'class'; U.meta.subjects = []; U.meta.grades = []; render(); } break;
      case 'detail': S.sel = t.getAttribute('data-id'); S.view = 'detail'; render(); break;
      case 'back': clearTimeout(S.vidT); S.view = 'list'; render(); break;
      case 'gmEdit': if (isAdmin()) JMGalleryAdmin.openManage(t.getAttribute('data-id')); break;
      case 'gmManage': if (isAdmin()) JMGalleryAdmin.openManage(); break;
      case 'gmHide': if (isAdmin()) adminHide(t.getAttribute('data-id'), true); break;
      case 'gmUnhide': if (isAdmin()) adminHide(t.getAttribute('data-id'), false); break;
      case 'retry': S.err = ''; render(); loadIndex().then(function () { if (S.open) render(); }); break;
      case 'retryrules': S.rulesErr = ''; ensureRules(true); render(); break;
      case 'run': var id = t.getAttribute('data-id'); S.idx.apps.forEach(function (a) { if (a.id === id) openRun(a); }); break;
      case 'linkframe': openLinkFrame(findLink(t.getAttribute('data-id'))); break;
      case 'lfhome': close(); break;
      case 'mopen': { var ma = findCard(t.getAttribute('data-id')); if (ma && ma.manualUrl) { e.preventDefault(); openManual(ma, $('#glManual')); } break; }
      case 'mprev': log('btn', 'gallery_manual'); break; // <a target=_blank rel=noopener> 가 열어요
      case 'vplay': playVideo(t.getAttribute('data-id')); break;
      case 'vstop': stopVideo(); break;
      case 'vopen': log('btn', 'gallery_video'); break; // <a target=_blank rel=noopener> 가 열어요
      case 'linkreport': sendReport(t.getAttribute('data-id')); break;
      case 'linkopen': log('btn', 'gallery_link'); break; // 주소 이동은 <a target=_blank rel=noopener> 가 해요(여기서 막지 않아요)
      case 'runclose': closeRun(); break;
      case 'runfs': if (S.run) { var fs = S.run.el.classList.toggle('fs'); t.setAttribute('aria-pressed', fs); t.textContent = fs ? '⛶ 작게' : '⛶ 꽉 차게'; } break;
      // 올리기
      case 'pickfile': var inp = $('#glFile') || (function () { render(); return $('#glFile'); })(); if (inp) { inp.value = ''; inp.click(); } break;
      case 'preview': if (U && U.file && U.file.text != null) openRun({ local: true, title: U.meta.title || U.file.name, html: U.file.text }); break;
      case 'mchip': var key = t.getAttribute('data-key'), v = t.getAttribute('data-v'), arr = U.meta[key], ix = arr.indexOf(v);
        if (key === 'grades') { U.meta.grades = C.toggleStage(arr, v); var can = C.subjectsFor(U.meta.grades).map(function (s) { return s.k; }); U.meta.subjects = U.meta.subjects.filter(function (s) { return can.indexOf(s) >= 0; }); } // 고른 학교급에 없는 교과는 빼요
        else if (ix >= 0) arr.splice(ix, 1); else if (arr.length < 3) arr.push(v);
        var fl = t.parentNode; render(); break;
      case 'thumb': var k = t.getAttribute('data-k'); U.meta.thumb = k ? { kind: 'preset', key: k } : null; render(); break;
      case 'thumbfile': var ti = $('#glThumbFile'); if (ti) { ti.value = ''; ti.click(); } break;
      case 'thumbdef': U.meta.thumb = null; U.thumbMsg = ''; keepFields(); render(); break;
      case 'capture': if (U && U.file && U.file.text != null && !(U.chk && U.chk.blocks) && !U.thumbBusy) openRun({ local: true, capture: true, title: U.meta.title || U.file.name, html: U.file.text }); break;
      case 'capnow': capNow(); break;
      case 'agree': var iid = t.getAttribute('data-id'), it = S.rules.items.filter(function (x) { return x.id === iid; })[0];
        if (it && it.level !== 'info' && t.getAttribute('aria-disabled') !== 'true') { U.agreed[iid] = !U.agreed[iid]; U.finalOk = false; render(); } break;
      case 'final': U.finalOk = !U.finalOk; U.agreed = {}; if (U.finalOk) mustItems().forEach(function (it) { U.agreed[it.id] = true; }); /* 동의 한 칸 = 꼭 확인(must) 항목 전부에 동의(서버 동의 기록은 그대로 항목별로 남아요) */ U.err = ''; keepFields(); render(); break;
      case 'hide': U.meta.authorShown = !U.meta.authorShown; keepFields(); render(); break;
      case 'rules': U.showRules = !U.showRules; keepFields(); render(); break;
      case 'more': U.more = !U.more; keepFields(); render(); break;
      case 'utype': if (U && !U.busy && L) { keepFields(); var ut = t.getAttribute('data-t'); U.type = ut === 'link' ? 'link' : ut === 'html' ? 'html' : null; U.err = ''; U.finalOk = false; U.agreed = {}; render(); var fe = $(U.type === 'link' ? '#fLinkUrl' : '#glDrop button, #fTitle'); if (fe && fe.focus) try { fe.focus({ preventScroll: true }); } catch (x) {} } break;
      case 'send': sendUpload(); break;
      case 'again': S.U = freshU(); render(); break;
    }
  }
  function keepFields() { var U = S.U; if (!U) return; var n = $('#fName'); if (n) U.name = n.value; }
  function onInput(e) {
    var t = e.target, U = S.U;
    if (t.id === 'glQ') { S.f.q = t.value; renderShelf(); return; }
    var f = t.getAttribute && t.getAttribute('data-f'); if (!f || !U) return;
    if (f === 'name') U.name = t.value; else if (f === 'linkUrl') U.meta.linkUrl = t.value.slice(0, 600); else U.meta[f] = t.value; syncOne();
  }
  function onChange(e) {
    var t = e.target, U = S.U;
    if (t.id === 'glFile' && t.files && t.files[0]) pickFile(t.files[0]);
    else if (t.id === 'glThumbFile' && t.files && t.files[0] && U) setThumb(t.files[0], '고른 그림으로 대표 그림을 만들었어요.');
  }

  /* ───── 시작 ───── */
  function refresh() { return loadIndex().then(function () { return state(); }); }
  function boot() {
    if (mode() !== 'none' && !PAGE) {
      var bootT = setTimeout(function () { if (!S.idx.loaded) loadIndex(); }, 15000);
      if (bootT && bootT.unref) bootT.unref();
    }
    // 목록 다시 받기: 서버 확인 시각표(js/poll-plan.js)가 있으면 열 때 + 수업일 아침·점심·하교(config pollPlan.galleryTimes), 없으면 예전처럼 15분마다
    var pollT = 0;
    function loop() {
      clearTimeout(pollT); pollT = 0;
      var ms = global.JMPollPlan ? JMPollPlan.next('gallery', POLL_MS) : POLL_MS;
      if (ms == null) return; // 숨어 있음 등: 다시 보일 때(onWake) 이어서
      pollT = setTimeout(function () { if (!document.hidden && mode() !== 'none') loadIndex(); loop(); }, Math.max(1000, ms));
      if (pollT && pollT.unref) pollT.unref(); // node 시험(test/gallery)에서 이 타이머가 프로그램을 붙잡지 않게(브라우저에는 없음)
    }
    loop();
    if (global.JMPollPlan) JMPollPlan.onWake('gallery', function () { loop(); });
    ensureRulesSoon();
  }
  function ensureRulesSoon() { /* 규칙은 올리기 탭을 열 때 받아요(평소 네트워크 요청 없음) */ }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  global.JMGallery = {
    open: open, close: close, isOpen: function () { return S.open; }, busy: function () { return S.open; }, mode: mode,
    newCount: newCount, refresh: refresh,
    apps: function () { return loadIndex().then(function () { return visibleApps().filter(function (a) { return !isUserLink(a); }).map(function (a) { return { id: a.id, title: a.title, desc: a.desc, author: a.author, authorShown: a.authorShown, file: a.file, sha256: a.sha256 }; }); }, function () { return []; }); },
    loadHtml: fetchAppHtml, openLink: openLinkById, openApp: openAppById,
    onChange: function (cb) { if (typeof cb !== 'function') return function () {}; S.listeners.push(cb); return function () { var i = S.listeners.indexOf(cb); if (i >= 0) S.listeners.splice(i, 1); }; },
    _state: S, _videoBox: videoBoxHtml, _manualBox: manualBoxHtml, _media: mediaHtml
  };
})(window);
