/*
 * gallery.js — 「만듦터」 갤러리 창(선생님들이 만든 프로그램 모음). 상황판 안 창(.sg-ov)이에요 — 별도 페이지가 아니에요.
 *   설계서: art_src/gallery/design/gallery-design.md · 화면 시안: art_src/gallery/screens/gallery_mockup.html
 * ------------------------------------------------------------
 * 공개 API(입구 js/gallery-entry.js 가 불러요):
 *   JMGallery.open(tab?)     창 열기. tab = 'shelf'(전시관, 기본) | 'upload'(올리기)
 *   JMGallery.newCount()     마지막으로 전시관을 연 뒤 새로 등록된 작품 수(기기별 localStorage 'jm-gallery.seen')
 *   JMGallery.refresh()      목록(index.json) 다시 받기 → Promise<{count,newCount}>
 *   JMGallery.onChange(cb)   목록·새 작품 수가 바뀔 때 cb({count,newCount}) (해제 함수를 돌려줘요)
 *   그 밖: close() · isOpen() · busy()(새 판 자동 새로고침을 미룰 때: 창이 열려 있으면 true) · mode()('live'|'mock'|'sample'|'none')
 *
 * 데이터(config.js gallery): base = 갤러리 저장소 주소(끝에 /, index.json·apps/… 가 있어요) · rulesUrl = 서버 판 rules.json(있으면 우선) · backend = Apps Script 웹 앱(…/exec).
 *   base 가 비면 「준비 중」 안내(교실)예요. 시험: ?mockgallery (가짜 목록·가짜 올리기, 교사 비밀번호 1234) — 둘러보기(?tour=1)에서 base 가 비면 예시 작품을 보여 줘요.
 *
 * 보안: 갤러리 프로그램은 반드시 「격리된 창」(sandbox iframe, allow-same-origin 없음 + CSP, srcdoc)으로만 열어요 → gallery-core.js.
 *   업로드 파일은 서버가 .html.txt 로 저장해서, 여기서 글자로 받아(fetch) srcdoc 에 넣어요. dayopen.js 사이트 칸 iframe 설정은 쓰지 않아요.
 *
 * 올리기 → 서버(backend)로 POST text/plain JSON (msgbox 와 같은 방식). 교사 PIN 은 저장하지 않아요(보내고 바로 지움).
 *   { action:'galleryUpload', pin, name, token, tok, clientV:1,
 *     meta:{ title, desc, how, sources, subjects:[slug], grades:['초5~6'], level:['기본교육과정'], tags:[], authorShown:bool,
 *            thumb: null | {kind:'preset',key} | {kind:'image',data:'data:image/jpeg;base64,…'} },
 *     html:'<파일 바이트 base64>', bytes, sha256,
 *     rulesVersion, rulesHash(받은 rules.json 원문의 sha256), agreed:['R-priv',…], checks:{block:[],warn:[],detail:[…]} }
 *   ← { ok:true, id, status:'pending', message? } | { ok:false, error:'pin|locked|name|agree|rules|block|size|limit|bad|server…', message }
 *   목록 숨김 확인: { action:'galleryBlocklist' } ← { ok:true, ids:[…] } (없거나 실패해도 조용히 넘어가요)
 * 둘러보기(?tour=1): 올리기는 막고 구경(열람)만 돼요.
 */
(function (global) {
  'use strict';
  var C = global.JMGalleryCore;
  if (!C) return;
  var CFG = (global.WEATHER_CONFIG && WEATHER_CONFIG.gallery) || {};
  var Q = new URLSearchParams(location.search);
  var MOCK = Q.has('mockgallery');
  var OK_URL = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
  var ACT = { upload: 'galleryUpload', blocklist: 'galleryBlocklist' };
  var K = { seen: 'jm-gallery.seen', cache: 'jm-gallery.cache', name: 'jm-gallery.name', tok: 'jm-gallery.tok', mine: 'jm-gallery.mine' };
  var DAY = 86400000, IDLE_MS = 20 * 60 * 1000, RUN_MAX_MS = 45 * 60 * 1000, POLL_MS = 15 * 60 * 1000;
  var APP_RE = { id: /^[A-Za-z0-9_-]{3,64}$/, file: /^apps\/[A-Za-z0-9_-]{3,64}\/[A-Za-z0-9._-]{1,64}$/, thumb: /^apps\/[A-Za-z0-9_-]{3,64}\/[A-Za-z0-9._-]{1,64}\.(?:jpe?g|png|webp)$/ };
  var esc = C.esc;

  var S = {
    root: null, open: false, tab: 'shelf', view: 'list', sel: null, f: { subj: 'all', grade: 'all', q: '' },
    idx: { apps: [], loaded: false, updated: '' }, err: '', loading: null, block: {}, newIds: {}, stale: false,
    rules: null, rulesHash: '', rulesSrc: '', rulesErr: '', rulesLoading: null,
    U: null, run: null, lastFocus: null, idleT: 0, runT: 0, listeners: [], mockP: null, sampleOn: false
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
    if (u === 'mock') return mockCall(body.action === ACT.upload ? 'upload' : 'blocklist', body);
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
      created: String(a.created || '').slice(0, 10), updated: String(a.updated || a.created || '').slice(0, 10), sources: String(a.sources || '').slice(0, 200) };
    var th = String(a.thumb || '');
    if (/^preset:[a-z]+$/.test(th) && C.ART[th.slice(7)]) o.thumb = th; else if (APP_RE.thumb.test(th)) o.thumb = th;
    return o;
  }
  function cacheRead() { var c = jget(K.cache); return c && Array.isArray(c.apps) ? c : null; }
  function visibleApps() {
    var apps = S.idx.apps.filter(function (a) { return !S.block[a.id]; });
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
    }).then(function () { return loadBlock(); }).then(function () { S.loading = null; changed(); return state(); }, function () { S.loading = null; });
    return S.loading;
  }
  function loadBlock() {
    if (!backendUrl() || mode() === 'sample') return Promise.resolve();
    return post({ action: ACT.blocklist }, 12000).then(function (j) { if (j && j.ok && Array.isArray(j.ids)) { var b = {}; j.ids.forEach(function (i) { b[String(i)] = 1; }); S.block = b; } }, function () {});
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
  function mustItems() { return (S.rules ? S.rules.items : []).filter(function (it) { return it.level !== 'info'; }); }

  /* ───── 그림 조각 ───── */
  function subjIcon(a) { var s = (a.subjects && a.subjects[0]) || 'study'; return V('img/subjects/' + (/^[a-z_]+$/.test(s) ? s : 'study') + '.png'); }
  var PASTEL = ['#E3F5F1', '#FFF0C9', '#FDE3EA', '#E8F4FD', '#F3E8FF', '#E6F6EA', '#FFE9E0'];
  function pastel(a) { var h = 0, s = a.id || ''; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return PASTEL[Math.abs(h) % PASTEL.length]; }
  function artInner(a) { // 카드·상세의 대표 그림 속
    if (a.thumb && a.thumb.indexOf('preset:') === 0) return { cls: '', html: C.artSvg(a.thumb.slice(7)) };
    if (a.thumb && base() && !S.sampleOn) return { cls: '', html: '<img class="gl-th" src="' + esc(base() + a.thumb) + '" alt="" loading="lazy" data-fb="' + esc(subjIcon(a)) + '" data-bg="' + pastel(a) + '">' };
    return { cls: ' def', html: '<img src="' + esc(subjIcon(a)) + '" alt="">', bg: pastel(a) };
  }
  function artBox(a, cls) {
    var x = artInner(a);
    return '<div class="' + cls + x.cls + '"' + (x.bg ? ' style="background:' + x.bg + '"' : '') + '>' + x.html + '</div>';
  }
  function byLine(a) { return a.authorShown && a.author ? esc(a.author) + (/선생님$/.test(a.author) ? '' : ' 선생님') : '선생님'; }
  function tagsHtml(a, big) {
    var h = '', st = big ? ' style="font-size:26px;line-height:42px"' : '';
    (a.subjects || []).forEach(function (s) { h += '<span class="gl-tag"' + st + '>' + esc(C.subjName(s)) + '</span>'; });
    var g = C.gradeText(a.grades); if (g) h += '<span class="gl-tag y"' + st + '>' + esc(g) + '</span>';
    return h;
  }

  /* ───── 창 틀 ───── */
  function ensureRoot() {
    if (S.root) return;
    var r = document.createElement('div');
    r.id = 'galleryOv'; r.className = 'sg-ov gl-ov'; r.hidden = true;
    r.setAttribute('role', 'dialog'); r.setAttribute('aria-modal', 'true'); r.setAttribute('aria-label', '만듦터 갤러리');
    r.innerHTML = '<div class="gl-back"></div><div class="gl-box" id="glBox"></div>';
    r.addEventListener('click', onClick);
    r.addEventListener('input', onInput);
    r.addEventListener('change', onChange);
    r.addEventListener('dragover', function (e) { var d = e.target.closest && e.target.closest('.gl-drop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
    r.addEventListener('dragleave', function (e) { var d = e.target.closest && e.target.closest('.gl-drop'); if (d) d.classList.remove('over'); });
    r.addEventListener('drop', function (e) { var d = e.target.closest && e.target.closest('.gl-drop'); if (!d) return; e.preventDefault(); d.classList.remove('over'); var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) pickFile(f); });
    r.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.closest && t.closest('.def')) { t.style.visibility = 'hidden'; return; } if (t && t.tagName === 'IMG' && t.classList.contains('gl-th')) { var p = t.parentNode; t.outerHTML = '<img src="' + esc(t.getAttribute('data-fb')) + '" alt="">'; p.classList.add('def'); p.style.background = t.getAttribute('data-bg') || ''; } }, true);
    ['pointerdown', 'keydown'].forEach(function (ev) { r.addEventListener(ev, bump, true); });
    (document.getElementById('ui') || document.getElementById('stage') || document.body).appendChild(r);
    S.root = r;
  }
  function bump() { if (!S.open) return; clearTimeout(S.idleT); S.idleT = setTimeout(idleClose, IDLE_MS); }
  function idleClose() { if (S.open && !(S.U && S.U.busy) && !S.run) close(); else bump(); }
  function normTab(t) { t = String(t || '').toLowerCase(); return /^(upload|up|submit|올리기)$/.test(t) ? 'upload' : 'shelf'; }

  function open(tab) {
    ensureRoot();
    tab = normTab(tab);
    if (!S.open) { S.lastFocus = document.activeElement; S.newIds = {}; }
    S.open = true; S.tab = tab; S.view = 'list'; S.sel = null;
    S.root.hidden = false; document.addEventListener('keydown', onKey, true); bump();
    if (tab === 'upload') ensureRules();
    S.snapDone = false; if (S.idx.loaded) snap();
    render(); log('popup', 'gallery');
    loadIndex().then(function () { if (S.open) { if (!S.snapDone && S.idx.loaded) snap(); if (S.tab === 'shelf') markSeen(); renderIfList(); } });
    if (S.idx.loaded && tab === 'shelf') markSeen();
    var x = $('.gl-x'); if (x) try { x.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }
  function snap() { S.newIds = {}; newIdsNow().forEach(function (i) { S.newIds[i] = 1; }); S.snapDone = true; } // 「새로 왔어요」 표시는 이번에 연 순간 기준
  function close() {
    if (!S.open) return;
    closeRun(); S.open = false; S.root.hidden = true; clearTimeout(S.idleT);
    document.removeEventListener('keydown', onKey, true);
    if (S.U) { S.U.pin = ''; }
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
  function headHtml() {
    return '<div class="gl-head"><img class="gl-mas" src="' + esc(mascot()) + '" alt=""><h1>만듦터</h1><small>선생님들이 만든 프로그램</small><button type="button" class="gl-x" data-act="close" aria-label="닫기">×</button></div>';
  }
  function tabsHtml() {
    var n = newCount(), t = S.tab;
    return '<div class="gl-tabs"><button type="button" class="gl-tab' + (t === 'shelf' ? ' on' : '') + '" data-act="tab" data-t="shelf" aria-pressed="' + (t === 'shelf') + '">🖼 전시관' + (n && t !== 'shelf' ? '<i>새것 ' + n + '</i>' : '') + '</button>' +
      '<button type="button" class="gl-tab' + (t === 'upload' ? ' on' : '') + '" data-act="tab" data-t="upload" aria-pressed="' + (t === 'upload') + '">⬆ 올리기</button>' +
      (tour() ? '<span class="gl-tour">둘러보기 · 구경만 할 수 있어요</span>' : '') + (S.sampleOn ? '<span class="gl-tour">예시 작품이에요</span>' : '') + '</div>';
  }
  function render() {
    if (!S.root) return;
    S.sampleOn = mode() === 'sample';
    var box = $('#glBox'), keepScroll = 0, sh = $('#glShelf'); if (sh) keepScroll = sh.scrollTop;
    var body = S.tab === 'upload' ? uploadHtml() : shelfHtml();
    box.innerHTML = headHtml() + tabsHtml() + '<div class="gl-body" id="glBody">' + body + '</div>';
    sh = $('#glShelf'); if (sh && keepScroll) sh.scrollTop = keepScroll;
    if (S.tab === 'upload' && S.U && S.U.step === 2) syncCounts();
  }
  function stateHtml(img, h, p, cls, extra) {
    return '<div class="gl-state' + (cls ? ' ' + cls : '') + '"><img src="' + esc(img || mascot()) + '" alt=""><h2>' + h + '</h2><p>' + p + '</p>' + (extra || '') + '</div>';
  }
  function maintHtml() { return stateHtml('', '점검 중이에요', esc((S.rules && S.rules.notice) || '지금은 갤러리를 잠시 쉬고 있어요. 조금 뒤에 다시 와 주세요.')); }

  /* ── 전시관 ── */
  function filterApps() {
    var f = S.f, q = f.q.trim().toLowerCase();
    return visibleApps().filter(function (a) {
      if (f.subj !== 'all' && a.subjects.indexOf(f.subj) < 0) return false;
      if (f.grade !== 'all') { var ok = a.grades.some(function (g) { var b = C.gradeBand(g); return b === f.grade || b === '전학년'; }); if (!ok) return false; }
      if (q) { var hay = (a.title + ' ' + a.desc + ' ' + a.author + ' ' + a.tags.join(' ')).toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    });
  }
  function cardHtml(a) {
    return '<button type="button" class="gl-card" data-act="detail" data-id="' + esc(a.id) + '"><div style="position:relative">' + artBox(a, 'gl-art') + (S.newIds[a.id] ? '<span class="gl-new">새로 왔어요</span>' : '') + '</div>' +
      '<b>' + esc(a.title) + '</b><span class="gl-by">' + byLine(a) + '</span><div class="gl-meta">' + tagsHtml(a) + '</div></button>';
  }
  function shelfInner() {
    var list = filterApps();
    if (!list.length) return '<div class="gl-state"><img src="' + esc(mascot()) + '" alt=""><h2>' + (visibleApps().length ? '맞는 프로그램이 없어요' : '아직 전시된 프로그램이 없어요') + '</h2><p>' + (visibleApps().length ? '교과·학년을 「전체」로 바꾸거나 다른 말로 찾아 보세요.' : '선생님이 만든 프로그램이 승인되면 여기에 걸려요.') + '</p></div>';
    return '<div class="gl-shelf" id="glShelf">' + list.map(cardHtml).join('') + '</div>';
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
    var f = S.f, chips = function (arr, cur, key) { return arr.map(function (x) { return '<button type="button" class="gl-chip' + (cur === x.k ? ' on' : '') + '" data-act="flt" data-key="' + key + '" data-v="' + esc(x.k) + '" aria-pressed="' + (cur === x.k) + '">' + esc(x.n) + '</button>'; }).join(''); };
    var subjIn = {}; visibleApps().forEach(function (a) { a.subjects.forEach(function (s) { subjIn[s] = 1; }); });
    var subjs = [{ k: 'all', n: '전체' }].concat(C.SUBJECTS.filter(function (s) { return subjIn[s.k]; }));
    var grades = [{ k: 'all', n: '전체' }].concat(C.GRADES.filter(function (g) { return g.k !== '전학년'; }));
    return '<div class="gl-filters"><span class="gl-lab">교과</span>' + chips(subjs, f.subj, 'subj') + '<span class="gl-lab" style="margin-left:18px">학년</span>' + chips(grades, f.grade, 'grade') +
      '<label class="gl-search">🔍<input id="glQ" type="search" placeholder="이름·선생님 찾기" value="' + esc(f.q) + '" maxlength="30" autocomplete="off" aria-label="프로그램 이름이나 선생님 찾기"></label></div>' +
      (S.stale ? '<div class="gl-hint">⚠ 새 목록을 받지 못해서 전에 받아 둔 목록을 보여 줘요.</div>' : '') +
      '<div id="glShelfWrap" style="flex:1;min-height:0;display:flex;flex-direction:column">' + shelfInner() + '</div>';
  }
  function renderShelf() { var w = $('#glShelfWrap'); if (w) w.innerHTML = shelfInner(); }
  function renderIfList() { if (S.tab === 'shelf' && S.open && S.view !== 'detail' && !(document.activeElement && document.activeElement.id === 'glQ')) render(); else if (S.open && S.tab !== 'shelf') { var t = $('.gl-tabs'); if (t) t.outerHTML = tabsHtml(); } }

  function detailHtml() {
    var a = null; S.idx.apps.forEach(function (x) { if (x.id === S.sel) a = x; });
    if (!a || S.block[a.id]) { S.view = 'list'; return shelfHtml(); }
    var steps = a.how ? a.how.split(/\n+/).map(function (s) { return s.replace(/^\s*\d+[.)]\s*/, '').trim(); }).filter(Boolean).slice(0, 8) : [];
    var date = a.updated || a.created, md = /^\d{4}-(\d\d)-(\d\d)$/.exec(date || '');
    return '<div class="gl-detail"><div class="gl-dleft">' + artBox(a, 'gl-dart') +
      '<div class="gl-maker"><img src="' + esc(mascot()) + '" alt=""><div><b>' + byLine(a) + '</b><small>' + (md ? '올린 날 ' + (+md[1]) + '월 ' + (+md[2]) + '일 · ' : '') + '승인됨</small></div></div>' +
      '<div class="gl-safe">🛡 격리된 창에서 열려요. 학교 정보에는 닿지 않아요.</div></div>' +
      '<div class="gl-dtext"><div class="gl-meta" style="margin-bottom:10px">' + tagsHtml(a, true) + '</div><h2>' + esc(a.title) + '</h2><p>' + esc(a.desc) + '</p>' +
      (steps.length ? '<div class="gl-how"><h3>이렇게 써요</h3><ol>' + steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></div>' : '') +
      (a.sources ? '<p class="gl-src">출처 · ' + esc(a.sources) + '</p>' : '') +
      '<div class="gl-actions"><button type="button" class="gl-btn main xl" data-act="run" data-id="' + esc(a.id) + '">▶ 열기</button><button type="button" class="gl-btn xl" data-act="back">← 목록으로</button></div></div></div>';
  }

  /* ───── 올리기 ───── */
  function freshU() {
    var nm = lsGet(K.name) || lsGet('jm-weather.msg.name') || '';
    return { step: 1, file: null, chk: null, reading: false, meta: { title: '', desc: '', how: '', sources: '', subjects: [], grades: [], thumb: null, authorShown: true }, agreed: {}, finalOk: false, name: nm, pin: '', busy: false, err: '', msg: '', done: null, thumbBusy: false };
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
    var names = ['파일 고르기', '설명·그림', '주의사항', '확인하고 올리기'];
    var st = '<div class="gl-steps">' + names.map(function (t, i) { return '<div class="gl-step ' + (i + 1 === U.step ? 'on' : i + 1 < U.step ? 'done' : '') + '"><span class="n">' + (i + 1 < U.step ? '✓' : i + 1) + '</span>' + t + '</div>' + (i < 3 ? '<span class="gl-stline"></span>' : ''); }).join('') + '</div>';
    return st + [step1, step2, step3, step4][U.step - 1]();
  }
  function foot(prevOk, nextLabel, nextOk, msg) {
    return '<div class="gl-foot"><span class="msg" id="glMsg" role="status">' + (msg || '') + '</span><span class="sp"></span>' + (prevOk ? '<button type="button" class="gl-btn xl" data-act="prev">← 이전</button>' : '') +
      '<button type="button" class="gl-btn main xl" id="glNext" data-act="next"' + (nextOk ? '' : ' disabled') + '>' + nextLabel + '</button></div>';
  }
  function msgOf(U) { return U.err ? esc(U.err) : ''; }

  // 1 파일
  function checkRowsHtml(chk) {
    var rules = S.rules, out = '';
    rules.items.forEach(function (it) {
      if (!it.checks || !it.checks.length) return;
      var rs = chk ? (chk.byRule[it.id] || []) : [];
      var blocks = rs.filter(function (r) { return r.severity === 'block'; }), cls = !chk ? 'na' : blocks.length ? 'no' : rs.length ? 'wn' : 'ok';
      var ic = cls === 'ok' ? '✓' : cls === 'no' ? '×' : cls === 'wn' ? '!' : '·';
      var head = esc(it.title) + (!chk ? '' : blocks.length ? ' — 막혔어요' : rs.length ? ' — 확인해 주세요' : ' — 문제 없어요');
      var det = '';
      if (!chk) det = '<small>파일을 고르면 여기서 자동으로 점검해요</small>';
      rs.forEach(function (r) {
        det += '<small>' + (r.severity === 'block' ? '막힘 · ' : '주의 · ') + esc(r.label) + (r.hits.length ? ' ' + r.hits.length + '곳 (' + r.hits.map(function (h) { return h.line + '번째 줄'; }).slice(0, 3).join(', ') + (r.hits.length > 3 ? ' …' : '') + ')' : '') + (r.note ? ' · ' + esc(r.note) : '') + '<br>' + esc(r.hint) + (r.hits[0] && r.hits[0].excerpt ? '<br>「' + esc(r.hits[0].excerpt) + '」' : '') + '</small>';
      });
      if (chk && it.human && !rs.length) det += '<small>사람이 한 번 더 확인해요</small>';
      out += '<div class="gl-cr ' + cls + '"><span class="ic">' + ic + '</span><span>' + head + det + '</span></div>';
    });
    return out;
  }
  function step1() {
    var U = S.U, f = U.file, ok = !!(f && U.chk && U.chk.blocks === 0);
    var left;
    if (U.reading) left = '<div class="gl-drop"><div>파일을 읽는 중이에요…</div></div>';
    else if (!f) left = '<div class="gl-drop" id="glDrop"><span style="font-size:70px">📄</span><div>HTML 파일 하나를 여기에 끌어다 놓거나<br>아래 단추를 눌러 고르세요</div><button type="button" class="gl-btn green xl" data-act="pickfile">파일 고르기</button><small>HTML 파일 하나 · ' + C.fmtKB(lim('maxBytes', 512000)) + ' 이하 · 선생님만 올릴 수 있어요</small></div>';
    else left = '<div class="gl-file' + (U.chk && U.chk.blocks ? ' bad' : '') + '"><span style="font-size:44px">📄</span><div>' + esc(f.name) + '<small>' + C.fmtKB(f.size) + ' · ' + (U.chk ? (U.chk.blocks ? '점검 결과: 막힌 곳 ' + U.chk.blocks + '곳' : U.chk.warns ? '점검 끝: 확인할 곳 ' + U.chk.warns + '곳' : '점검 끝: 문제 없어요') : '') + '</small></div><button type="button" class="gl-btn sm" style="margin-left:auto" data-act="pickfile">바꾸기</button></div>' +
      '<div class="gl-hint">올리기 전에 이 파일이 격리된 창에서 잘 되는지 먼저 열어 볼 수 있어요.</div><div><button type="button" class="gl-btn green" data-act="preview"' + (f.text == null ? ' disabled' : '') + '>▶ 먼저 열어 보기</button></div>' +
      (U.fileErr ? '<div class="gl-hint" style="color:#A31515">' + esc(U.fileErr) + '</div>' : '');
    var right = '<div style="font-size:30px">자동 점검 결과</div><div class="gl-chks">' + checkRowsHtml(U.chk) + '</div><p class="gl-rule">주의사항 이름별로 모아 보여 줘요. 자동 점검은 도우미예요 — 마지막에는 선생님이 눈으로 확인해요.</p>';
    return '<div class="gl-up"><div class="gl-pane">' + left + '<input type="file" id="glFile" accept=".html,.htm,text/html" hidden></div><div class="gl-pane">' + right + '</div></div>' +
      foot(false, '다음 → 설명 쓰기', ok, !f ? '' : U.chk && U.chk.blocks ? '막힌 곳을 고친 파일로 다시 골라 주세요.' : '');
  }
  // 2 설명·그림
  function chipsMulti(arr, sel, key) { return arr.map(function (x) { var on = sel.indexOf(x.k) >= 0; return '<button type="button" class="gl-chip' + (on ? ' on' : '') + '" data-act="mchip" data-key="' + key + '" data-v="' + esc(x.k) + '" aria-pressed="' + on + '">' + esc(x.n) + '</button>'; }).join(''); }
  function step2() {
    var U = S.U, m = U.meta, th = m.thumb;
    var picks = '<button type="button" class="gl-pick own' + (!th ? ' on' : '') + '" data-act="thumb" data-k="" aria-pressed="' + (!th) + '">기본<br>그림</button>' +
      C.PRESETS.map(function (k) { var on = th && th.kind === 'preset' && th.key === k; return '<button type="button" class="gl-pick' + (on ? ' on' : '') + '" data-act="thumb" data-k="' + k + '" aria-pressed="' + !!on + '" aria-label="그림 ' + k + '">' + C.artSvg(k) + '</button>'; }).join('') +
      '<button type="button" class="gl-pick own' + (th && th.kind === 'image' ? ' on' : '') + '" data-act="thumbfile">' + (th && th.kind === 'image' ? '<img src="' + esc(th.data) + '" alt="">' : U.thumbBusy ? '줄이는 중…' : '내 그림<br>올리기') + '</button><input type="file" id="glThumbFile" accept="image/*" hidden>';
    var okN = !!(m.title.trim() && m.subjects.length && m.grades.length);
    return '<div class="gl-up"><div class="gl-pane">' +
      '<div class="gl-file"><span style="font-size:40px">📄</span><div>' + esc(U.file.name) + '<small>' + C.fmtKB(U.file.size) + '</small></div></div>' +
      '<div class="gl-lab2">프로그램 이름 <small id="cTitle"></small></div><input class="gl-field" id="fTitle" data-f="title" maxlength="' + lim('maxTitle', 30) + '" value="' + esc(m.title) + '" autocomplete="off">' +
      '<div class="gl-lab2">어떤 프로그램인가요? (두세 줄) <small id="cDesc"></small></div><textarea class="gl-field" id="fDesc" data-f="desc" maxlength="' + lim('maxDesc', 120) + '" rows="3">' + esc(m.desc) + '</textarea>' +
      '<div class="gl-lab2">이렇게 써요 (줄마다 한 가지) <small id="cHow"></small></div><textarea class="gl-field" id="fHow" data-f="how" maxlength="' + lim('maxHow', 300) + '" rows="3" placeholder="예) 열기를 눌러요">' + esc(m.how) + '</textarea>' +
      '<div class="gl-lab2">그림·소리 출처 <small>없으면 「직접 만듦」 · 모르면 넣지 말아요</small></div><input class="gl-field" id="fSrc" data-f="sources" maxlength="' + lim('maxSources', 100) + '" value="' + esc(m.sources) + '" autocomplete="off"></div>' +
      '<div class="gl-pane"><div class="gl-lab2">교과 <small>하나 이상</small></div><div class="gl-filters">' + chipsMulti(C.SUBJECTS, m.subjects, 'subjects') + '</div>' +
      '<div class="gl-lab2">학년 <small>하나 이상</small></div><div class="gl-filters">' + chipsMulti(C.GRADES, m.grades, 'grades') + '</div>' +
      '<div class="gl-lab2">대표 그림 고르기</div><div class="gl-picks">' + picks + '</div><p class="gl-hint">그림 속에 학생 얼굴·이름이 있으면 안 돼요.</p>' +
      (m.authorShown ? '' : '') + '</div></div>' + foot(true, '다음 → 주의사항', okN, msgOf(U));
  }
  function syncCounts() {
    var m = S.U.meta;
    [['cTitle', 'title', 'maxTitle', 30], ['cDesc', 'desc', 'maxDesc', 120], ['cHow', 'how', 'maxHow', 300]].forEach(function (c) { var e = $('#' + c[0]); if (e) e.textContent = m[c[1]].length + ' / ' + lim(c[2], c[3]); });
    var n = $('#glNext'); if (n) n.disabled = !(m.title.trim() && m.subjects.length && m.grades.length);
  }
  // 3 주의사항
  function step3() {
    var U = S.U, rules = S.rules, left = 0;
    var list = rules.items.map(function (it) {
      var must = it.level !== 'info', on = !!U.agreed[it.id], rs = U.chk ? (U.chk.byRule[it.id] || []) : [], bl = rs.some(function (r) { return r.severity === 'block'; });
      if (must && !on) left++;
      var auto = '';
      if (it.checks && it.checks.length && U.chk) auto = bl ? '<span class="auto gl-auto-no">× 자동 점검: 막힌 곳이 있어요</span>' : rs.length ? '<span class="auto gl-auto-wn">! 자동 점검: ' + rs.map(function (r) { return esc(r.label) + (r.hits.length ? ' ' + r.hits.length + '곳' : ''); }).join(', ') + ' — 직접 확인해 주세요</span>' : '<span class="auto gl-auto-ok">✓ 자동 점검: 문제 없어요</span>';
      else if (it.human) auto = '<span class="auto gl-auto-wn">사람이 확인하는 항목이에요</span>';
      var box = must ? '<span class="bx">' + (on ? '✓' : '') + '</span>' : '<span class="bx na">ℹ</span>';
      return '<button type="button" class="gl-chk ' + (must && on ? 'on' : bl ? 'block' : must && !on && rs.length ? 'warn' : '') + '" data-act="agree" data-id="' + esc(it.id) + '" role="checkbox" aria-checked="' + (must ? on : 'true') + '"' + (!must || bl ? ' aria-disabled="true"' : '') + '>' + box + '<span class="ic">' + esc(it.ic || '•') + '</span><span><b style="font-weight:400">' + esc(C.itemText(rules, it)) + '</b>' + (must ? '<i class="gl-must">꼭</i>' : '') + (it.detail ? '<small>' + esc(it.detail) + '</small>' : '') + auto + '</span></button>';
    }).join('');
    U.left3 = left;
    return '<div class="gl-pane" style="flex:1;padding:12px 22px;gap:8px;min-height:0"><div style="font-size:32px;color:#8A4B00">📢 올리기 전 주의사항 <span style="font-size:26px;color:#555">· 하나씩 눌러서 확인해 주세요 (판 ' + esc(rules.version) + ')</span></div><div class="gl-nl">' + list + '</div></div>' +
      foot(true, '다음 → 확인하기', left === 0 && !(U.chk && U.chk.blocks), left ? '꼭 표시가 있는 칸을 모두 눌러야 다음으로 가요 (남은 칸 ' + left + ')' : '');
  }
  // 4 확인하고 올리기
  function step4() {
    var U = S.U, m = U.meta, rules = S.rules, n = mustItems().length;
    var a = { id: 'preview', title: m.title.trim(), author: U.name.trim(), authorShown: m.authorShown, subjects: m.subjects, grades: m.grades, thumb: m.thumb && m.thumb.kind === 'preset' ? 'preset:' + m.thumb.key : '', tags: [] };
    var art = m.thumb && m.thumb.kind === 'image' ? '<div class="gl-art"><img class="gl-th" src="' + esc(m.thumb.data) + '" alt=""></div>' : artBox(a, 'gl-art');
    var ver = ' (판 ' + esc(rules.version) + (rules.updated ? ', ' + esc(rules.updated) : '') + ')';
    return '<div class="gl-up"><div class="gl-pane">' +
      '<div style="display:flex;gap:18px;align-items:center"><div class="gl-card" style="width:300px;min-height:0;box-shadow:none;flex:none">' + art + '<b>' + esc(a.title) + '</b><span class="gl-by">' + byLine(a) + '</span></div><div style="font-size:27px;line-height:1.5">' + tagsHtml(a) + '<br>파일 ' + C.fmtKB(U.file.size) + '<br><span style="color:#1F5E24">' + (U.chk && U.chk.warns ? '확인한 주의 ' + U.chk.warns + '곳' : '✓ 자동 점검 통과') + '</span></div></div>' +
      '<button type="button" class="gl-chk' + (U.finalOk ? ' on' : '') + '" data-act="final" role="checkbox" aria-checked="' + U.finalOk + '"><span class="bx">' + (U.finalOk ? '✓' : '') + '</span><span>' + esc(rules.finalCheck) + '<small style="display:block;font-size:23px;color:#555">주의사항 ' + n + '개 확인' + ver + '</small></span></button>' +
      '<div class="gl-lab2">선생님 확인 <small>비밀번호는 저장하지 않아요</small></div>' +
      '<div style="display:flex;gap:12px"><input class="gl-field" id="fName" data-f="name" maxlength="20" placeholder="선생님 이름" value="' + esc(U.name) + '" autocomplete="off" aria-label="선생님 이름"><input class="gl-field" id="fPin" data-f="pin" type="password" inputmode="numeric" maxlength="12" placeholder="교사 비밀번호" autocomplete="off" spellcheck="false" aria-label="교사 비밀번호"></div>' +
      '<button type="button" class="gl-chip' + (m.authorShown ? '' : ' on') + '" data-act="hide" aria-pressed="' + !m.authorShown + '" style="align-self:flex-start">' + (m.authorShown ? '☐' : '☑') + ' 이름 숨기기 (관리자는 기록을 볼 수 있어요)</button></div>' +
      '<div class="gl-wait"><img src="' + esc(mascot()) + '" alt=""><h2>올리면 승인을 기다려요</h2><p>' + esc((rules.reviewerName || '관리자') + ' 선생님이 살펴본 뒤에 전시관에 걸려요.') + '<br>보통 하루에서 사흘쯤 걸려요.</p><div class="gl-track"><span class="on">① 올렸어요</span>→<span>② 살펴보는 중</span>→<span>③ 전시돼요</span></div><p style="font-size:24px;color:#6B5A52">반려되면 이유도 알려 드려요. 고쳐서 다시 올릴 수 있어요.</p></div></div>' +
      '<div class="gl-foot"><span class="msg" id="glMsg" role="status">' + msgOf(U) + '</span><span class="sp"></span><button type="button" class="gl-btn xl" data-act="prev"' + (U.busy ? ' disabled' : '') + '>← 이전</button><button type="button" class="gl-btn main xl" id="glNext" data-act="send"' + (U.finalOk && !U.busy ? '' : ' disabled') + '>' + (U.busy ? '올리는 중…' : '⬆ 승인 요청하기') + '</button></div>';
  }
  function doneHtml() {
    var U = S.U, d = U.done;
    return '<div class="gl-wait" style="flex:1"><img src="' + esc(mascot()) + '" alt=""><h2>올렸어요! 승인을 기다려요</h2><p>' + esc((S.rules && S.rules.reviewerName || '관리자') + ' 선생님이 살펴본 뒤에 전시관에 걸려요.') + '<br>보통 하루에서 사흘쯤 걸려요.</p><div class="gl-track"><span class="dn">① 올렸어요</span>→<span class="on">② 살펴보는 중</span>→<span>③ 전시돼요</span></div>' +
      '<p style="font-size:24px;color:#6B5A52">접수 번호 ' + esc(d.id || '') + (d.message ? ' · ' + esc(d.message) : '') + '</p>' +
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
  function token() { var t = lsGet('jm-weather.msg.tok'); if (/^[a-z0-9]{24,64}$/.test(t || '')) return t; t = lsGet(K.tok); if (!/^[a-z0-9]{24,64}$/.test(t || '')) { t = rnd(32); lsSet(K.tok, t); } return t; }
  function sendUpload() {
    var U = S.U, m = U.meta;
    if (U.busy) return;
    U.err = '';
    if (tour()) { U.err = '둘러보기에서는 올릴 수 없어요.'; return render(); }
    var name = U.name.trim(), pin = (($('#fPin') && $('#fPin').value) || U.pin || '').trim();
    if (!U.finalOk) { U.err = '마지막 확인 칸을 눌러 주세요.'; return render(); }
    if (!name) { U.err = '선생님 이름을 적어 주세요.'; render(); var n = $('#fName'); if (n) n.focus(); return; }
    if (!pin) { U.err = '교사 비밀번호를 넣어 주세요.'; render(); var p = $('#fPin'); if (p) p.focus(); return; }
    if (!U.file || !U.file.buf || (U.chk && U.chk.blocks)) { U.err = '파일을 다시 확인해 주세요.'; return render(); }
    lsSet(K.name, name);
    var tok = token();
    var body = { action: ACT.upload, pin: pin, name: name, token: tok, tok: tok, clientV: 1,
      meta: { title: m.title.trim(), desc: m.desc.trim(), how: m.how.trim(), sources: m.sources.trim(), subjects: m.subjects, grades: m.grades, level: ['기본교육과정'], tags: [], authorShown: m.authorShown,
        thumb: m.thumb ? (m.thumb.kind === 'preset' ? { kind: 'preset', key: m.thumb.key } : { kind: 'image', data: m.thumb.data }) : null },
      html: C.toBase64(U.file.buf), bytes: U.file.size, sha256: U.file.sha, rulesVersion: S.rules.version, rulesHash: S.rulesHash, agreed: agreedIds(), checks: C.checkSummary(U.chk) };
    U.busy = true; U.pin = ''; var pi = $('#fPin'); if (pi) pi.value = ''; render();
    log('btn', 'gallery_upload');
    post(body, 90000).then(function (j) {
      U.busy = false;
      if (j && j.ok) { U.done = { id: String(j.id || ''), message: String(j.message || '') }; rememberMine(m.title.trim(), U.done.id); U.file = null; U.chk = null; }
      else U.err = friendly(j && j.error, j && j.message);
      if (j && !j.ok && j.error === 'rules') { ensureRules(true).then(function () { if (S.U) { S.U.step = 3; S.U.agreed = {}; S.U.finalOk = false; } render(); }); }
      render();
    }, function (e) { U.busy = false; U.err = friendly(e && e.code || 'net'); render(); });
  }
  function rememberMine(title, id) { var l = jget(K.mine) || []; if (!Array.isArray(l)) l = []; l.unshift({ id: id, t: title.slice(0, 40), at: Date.now() }); lsSet(K.mine, JSON.stringify(l.slice(0, 10))); }
  function friendly(code, msg) {
    var M = { pin: '비밀번호가 맞지 않아요. 다시 넣어 주세요.', locked: '틀린 횟수가 많아 잠시 잠겼어요. 조금 뒤에 다시 해 주세요.', rules: '주의사항이 새로 바뀌었어요. 다시 확인해 주세요.', noapi: '갤러리 서버가 아직 준비되지 않았어요.',
      timeout: '지금은 연결이 안 돼요. 잠시 뒤에 다시 해 주세요.', http: '지금은 연결이 안 돼요. 잠시 뒤에 다시 해 주세요.', net: '지금은 연결이 안 돼요. 잠시 뒤에 다시 해 주세요.' };
    if (code === 'pin' || code === 'locked' || code === 'rules' || code === 'noapi' || code === 'timeout' || code === 'http' || code === 'net') return M[code];
    return msg || '잘 안 됐어요. 잠시 뒤에 다시 해 주세요.';
  }

  /* ───── 격리된 창으로 열기 ───── */
  function closeRun() {
    if (!S.run) return;
    clearTimeout(S.runT);
    if (S.run.el && S.run.el.parentNode) S.run.el.parentNode.removeChild(S.run.el); // iframe 도 같이 사라져요
    S.run = null; bump();
    var f = $('.gl-x'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  function openRun(a) { // a: 목록의 작품 | { local:true, title, html }
    closeRun();
    var el = document.createElement('div'); el.className = 'gl-run'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', a.title + ' 실행 창');
    el.innerHTML = '<div class="gl-runbar"><img src="' + esc(mascot()) + '" alt=""><div><b>' + esc(a.title) + '</b><br><small>' + (a.local ? '내 파일을 먼저 열어 보는 중이에요 · 아직 올리지 않았어요' : byLine(a) + '이 만들었어요') + '</small></div><span class="gl-iso" title="상황판의 저장소·열쇠에 닿지 못하는 창이에요">🛡 격리된 창 · 학교 정보와 분리</span><span class="sp"></span>' +
      '<button type="button" class="gl-btn" style="min-height:64px" data-act="runfs" aria-pressed="false">⛶ 꽉 차게</button><button type="button" class="gl-btn main" style="min-height:64px" data-act="runclose">닫기 ×</button></div>' +
      '<div class="gl-runbody"><div class="gl-state"><img src="' + esc(mascot()) + '" alt=""><h2>여는 중이에요…</h2><p>잠시만 기다려 주세요.</p></div></div>' +
      '<div class="gl-runfoot">💡 이 창은 프로그램만 보여 줘요. 닫으면 갤러리로 돌아와요.<span class="r">sandbox · 쿠키·저장소·부모 창·바깥 연결 없음</span></div>';
    S.root.appendChild(el);
    var run = S.run = { el: el, a: a }; log('btn', 'gallery_run');
    S.runT = setTimeout(closeRun, RUN_MAX_MS);
    var focus = el.querySelector('[data-act="runclose"]'); if (focus) try { focus.focus({ preventScroll: true }); } catch (e) {}
    function fail(h, p) { if (S.run !== run) return; var b = el.querySelector('.gl-runbody'); b.innerHTML = '<div class="gl-state err"><img src="' + esc(mascot()) + '" alt=""><h2>' + h + '</h2><p>' + p + '</p><button type="button" class="gl-btn xl" data-act="runclose">닫기</button></div>'; }
    function show(html) {
      if (S.run !== run) return;
      var b = el.querySelector('.gl-runbody'); b.innerHTML = '';
      b.appendChild(C.makeFrame(html, a.title));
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

  /* ───── 이벤트 ───── */
  function onClick(e) {
    var t = e.target.closest && e.target.closest('[data-act]'); if (!t || !S.root.contains(t) || t.disabled) return;
    var act = t.getAttribute('data-act'), U = S.U;
    switch (act) {
      case 'close': close(); break;
      case 'tab': S.tab = t.getAttribute('data-t') === 'upload' ? 'upload' : 'shelf'; S.view = 'list'; if (S.tab === 'upload') ensureRules(); else { S.newIds = S.newIds || {}; } render(); if (S.tab === 'shelf') markSeen(); break;
      case 'flt': S.f[t.getAttribute('data-key')] = t.getAttribute('data-v'); render(); break;
      case 'detail': S.sel = t.getAttribute('data-id'); S.view = 'detail'; render(); break;
      case 'back': S.view = 'list'; render(); break;
      case 'retry': S.err = ''; render(); loadIndex().then(function () { if (S.open) render(); }); break;
      case 'retryrules': S.rulesErr = ''; ensureRules(true); render(); break;
      case 'run': var id = t.getAttribute('data-id'); S.idx.apps.forEach(function (a) { if (a.id === id) openRun(a); }); break;
      case 'runclose': closeRun(); break;
      case 'runfs': if (S.run) { var fs = S.run.el.classList.toggle('fs'); t.setAttribute('aria-pressed', fs); t.textContent = fs ? '⛶ 작게' : '⛶ 꽉 차게'; } break;
      // 올리기
      case 'pickfile': var inp = $('#glFile') || (function () { render(); return $('#glFile'); })(); if (inp) { inp.value = ''; inp.click(); } break;
      case 'preview': if (U && U.file && U.file.text != null) openRun({ local: true, title: U.meta.title || U.file.name, html: U.file.text }); break;
      case 'mchip': var key = t.getAttribute('data-key'), v = t.getAttribute('data-v'), arr = U.meta[key], ix = arr.indexOf(v);
        if (ix >= 0) arr.splice(ix, 1); else { if (key === 'grades' && v === '전학년') arr.length = 0; else if (key === 'grades') { var a2 = arr.indexOf('전학년'); if (a2 >= 0) arr.splice(a2, 1); } if (arr.length < (key === 'subjects' ? 3 : 4)) arr.push(v); }
        var fl = t.parentNode; render(); break;
      case 'thumb': var k = t.getAttribute('data-k'); U.meta.thumb = k ? { kind: 'preset', key: k } : null; render(); break;
      case 'thumbfile': var ti = $('#glThumbFile'); if (ti) { ti.value = ''; ti.click(); } break;
      case 'agree': var iid = t.getAttribute('data-id'), it = S.rules.items.filter(function (x) { return x.id === iid; })[0];
        if (it && it.level !== 'info' && t.getAttribute('aria-disabled') !== 'true') { U.agreed[iid] = !U.agreed[iid]; U.finalOk = false; render(); } break;
      case 'final': U.finalOk = !U.finalOk; U.err = ''; keepFields(); render(); break;
      case 'hide': U.meta.authorShown = !U.meta.authorShown; keepFields(); render(); break;
      case 'prev': if (U && U.step > 1) { keepFields(); U.step--; U.err = ''; render(); } break;
      case 'next': if (U) goNext(); break;
      case 'send': sendUpload(); break;
      case 'again': S.U = freshU(); render(); break;
    }
  }
  function keepFields() { var U = S.U; if (!U) return; var n = $('#fName'); if (n) U.name = n.value; }
  function goNext() {
    var U = S.U; U.err = '';
    if (U.step === 1) { if (!(U.file && U.chk && U.chk.blocks === 0)) return; U.step = 2; }
    else if (U.step === 2) { var m = U.meta; if (!(m.title.trim() && m.subjects.length && m.grades.length)) { U.err = '이름·교과·학년을 정해 주세요.'; return render(); } recheck(); if (U.chk && U.chk.blocks) { U.err = '점검에서 막힌 곳이 있어요.'; return render(); } U.step = 3; }
    else if (U.step === 3) { if (U.left3 || (U.chk && U.chk.blocks)) return; U.step = 4; }
    render();
  }
  function onInput(e) {
    var t = e.target, U = S.U;
    if (t.id === 'glQ') { S.f.q = t.value; renderShelf(); return; }
    var f = t.getAttribute && t.getAttribute('data-f'); if (!f || !U) return;
    if (f === 'name') U.name = t.value; else if (f === 'pin') U.pin = ''; else { U.meta[f] = t.value; if (U.step === 2) syncCounts(); }
  }
  function onChange(e) {
    var t = e.target, U = S.U;
    if (t.id === 'glFile' && t.files && t.files[0]) pickFile(t.files[0]);
    else if (t.id === 'glThumbFile' && t.files && t.files[0] && U) {
      U.thumbBusy = true; render();
      C.shrinkImage(t.files[0], lim('maxThumbBytes', 150000)).then(function (d) { U.meta.thumb = { kind: 'image', data: d }; }, function () { U.err = '그림을 열지 못했어요.'; }).then(function () { U.thumbBusy = false; render(); });
    }
  }

  /* ───── 시작 ───── */
  function refresh() { return loadIndex().then(function () { return state(); }); }
  function boot() {
    if (mode() !== 'none') setTimeout(function () { loadIndex(); }, 3000);
    setInterval(function () { if (!document.hidden && mode() !== 'none') loadIndex(); }, POLL_MS);
    ensureRulesSoon();
  }
  function ensureRulesSoon() { /* 규칙은 올리기 탭을 열 때 받아요(평소 네트워크 요청 없음) */ }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  global.JMGallery = {
    open: open, close: close, isOpen: function () { return S.open; }, busy: function () { return S.open; }, mode: mode,
    newCount: newCount, refresh: refresh,
    onChange: function (cb) { if (typeof cb !== 'function') return function () {}; S.listeners.push(cb); return function () { var i = S.listeners.indexOf(cb); if (i >= 0) S.listeners.splice(i, 1); }; },
    _state: S
  };
})(window);
