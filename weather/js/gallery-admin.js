/*
 * gallery-admin.js — 「선생님 프로그램 갤러리」 관리자 승인 팝업 (관리자 모드 기기에서만 쓰여요)
 * ------------------------------------------------------------------------------------------------
 * 서버: weather/notices-backend/Code.gs 「선생님 프로그램 갤러리」 절(gallery… 동작). 주소·관리자 열쇠(atk)는 메시지함과 같아요.
 *   → 주소: config.js gallery.backend(없으면 suggestBox.msgApiUrl → 소식 웹 앱 주소). 열쇠: MsgBox.note.adminKey()/login(pin) — PIN 은 서버에 한 번 보내 열쇠를 받는 데만 쓰고 저장하지 않아요.
 * 하는 일(시안 art_src/gallery/screens/08_admin_approve):
 *   ① 승인 대기 목록 + 최근 처리  ② 격리된 sandbox iframe 미리보기(srcdoc, allow-same-origin 없음, CSP 앞에 붙임, 올린 파일은 이 화면의 주소·저장 자료에 닿지 못해요)
 *   ③ 자동 점검 결과(서버 점검 + 올린 기기 점검, 주의사항 이름별로 묶어 통과/주의/실패를 색+아이콘으로)  ④ 승인(GitHub 커밋은 서버가 해요)/반려(사유)  ⑤ 비공개·다시 공개·삭제
 *   ※ 화면 짜임(2026-12-29): 왼쪽 목록은 하나(기다려요·전시 중·내렸어요 세 칸으로 나눠 같은 작품이 두 번 나오지 않아요) · 자주 안 쓰는 단추는 「더보기」 안 · 통과한 점검은 한 줄로 접어요 ·
 *      열어 볼 파일이 없는 것(링크·이미 처리한 것)은 가운데 미리보기 칸을 없애고 넓게 보여 줘요.
 *   ⑥ 「주의사항 고치기」: 문구·한도 수정 → 서버가 형식을 검사하고 판번호를 올려 보관(막기 점검·꼭 확인 항목은 지울 수 없어요)
 * 프로그램 고치기(2026-12-05): 글·코드·숨기기·삭제 화면은 js/gallery-manage.js(JMGalleryManage) — JMGalleryAdmin.openManage(id?) 로 열려요(처음 눌렀을 때 스크립트·css/gallery-manage.css 를 불러와요).
 * 열기: JMGalleryAdmin.open()  ·  관리 화면(하단 바 「관리」) 「갤러리」 탭의 단추  ·  window.JMGallery(갤러리 창)가 있으면 「갤러리 열기」 단추가 그것을 열어요.
 * 이 파일은 입구 파일을 건드리지 않아요: 관리자 모드(JMAdminMode.on())가 켜진 기기에서 이 스크립트가 불러와졌을 때만 탭·팝업이 생겨요(불러오는 줄은 index.html 이나 msgbox.js 의 loadDevNote 옆에 한 줄).
 * 시험: 주소에 ?mockgalleryadmin → 서버 없이 이 브라우저 안의 시험 서버(js/gallery-admin-mock.js)로 팝업이 바로 떠요(시험용, 진짜 자료 아님).
 * 겹침: .sg-ov 를 써서 동요·점심 준비 창이 숨어요. JMGalleryAdmin.running() 이 true 인 동안은 「새 판 자동 새로고침」(app.js vcBusy)도 기다려야 해요(입구에서 한 줄 연결).
 */
(function (global) {
  'use strict';
  var SELF = (function () { try { var sc = document.currentScript; return sc && sc.src ? new URL(sc.src) : null; } catch (e) { return null; } })(); // 이 파일의 주소(관리자 앱처럼 다른 폴더의 페이지에서 불러와도 옆 파일을 찾으려고)
  var Q = new URLSearchParams(location.search);
  var MOCK = Q.has('mockgalleryadmin');
  var CFG = (global.WEATHER_CONFIG && WEATHER_CONFIG.gallery) || {};
  var OK_URL = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
  // 올린 프로그램을 여는 격리 설정. allow-same-origin·allow-top-navigation·allow-popups·allow-forms 는 절대 주지 않아요.
  var SANDBOX = 'allow-scripts allow-modals';
  var CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; frame-src 'none'; base-uri 'none'";
  var D = { ov: null, shown: false, tab: 'wait', wait: [], done: [], rules: null, rev: '', sel: '', body: {}, bodyBusy: '', busy: false, needPin: false, msg: '', msgKind: '', loaded: false,
    st: 'idle', stAt: 0, pii: {}, scan: {}, box: '', follow: '', menu: false, fold: {}, rejecting: false, reason: '', human: {}, gh: { token: true, repo: '' }, edit: null, reconsent: true, pollT: 0, tabApi: null, srvErr: '' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function on() { if (MOCK) return true; try { return !!(global.JMAdminMode && JMAdminMode.on()); } catch (e) { return false; } }
  function NB() { return global.MsgBox && MsgBox.note; }
  function V(u) { return global.APP_V ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + global.APP_V : u; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function md(iso) { var m = /^\d{4}-(\d{2})-(\d{2})/.exec(iso || ''); return m ? (+m[1]) + '/' + (+m[2]) : ''; }
  function hm(iso) { var m = /^\d{4}-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso || ''); return m ? (+m[1]) + '/' + (+m[2]) + ' ' + m[3] + ':' + m[4] : ''; }
  function kb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function emit() { try { global.dispatchEvent(new CustomEvent('jm-gallery-admin-count', { detail: { n: D.wait.length } })); } catch (e) {} }

  /* ───── 서버 부르기 ───── */
  var mockP = null;
  function loadMock() {
    if (global.JMGalleryAdminMock) return Promise.resolve();
    if (mockP) return mockP;
    mockP = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = V('js/gallery-admin-mock.js'); s.onload = ok; s.onerror = function () { mockP = null; no(new Error('mock')); }; document.head.appendChild(s); });
    return mockP;
  }
  function base() {
    if (MOCK) return 'mock';
    var u = String(CFG.backend || CFG.apiUrl || '').trim();
    if (OK_URL.test(u)) return u;
    var c = global.WEATHER_CONFIG && WEATHER_CONFIG.suggestBox && String(WEATHER_CONFIG.suggestBox.msgApiUrl || '').trim();
    if (OK_URL.test(c || '')) return c;
    var n = global.Notices && Notices.apiUrl && Notices.apiUrl();
    return OK_URL.test(n || '') ? n : '';
  }
  function perr(code, message) { var e = new Error(message); e.code = code; return e; }
  function call(body) {
    var b = base();
    if (!b) return Promise.reject(perr('noapi', '갤러리 서버 주소가 아직 없어요.'));
    var p = b === 'mock' ? loadMock().then(function () { return JMGalleryAdminMock.call(body); })
      : Promise.race([
        fetch(b, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(function (r) { if (!r.ok) throw perr('http', 'HTTP ' + r.status); return r.json(); }),
        new Promise(function (_, no) { setTimeout(function () { no(perr('timeout', '서버가 늦게 답해요. 잠시 뒤에 다시 해 주세요.')); }, 60000); }) // 승인은 GitHub 에 올리느라 오래 걸릴 수 있어요
      ]);
    return p.then(function (j) {
      if (!j || j.ok !== true) { var e = perr((j && j.error) || 'server', (j && j.message) || '실패했어요.'); e.data = j; throw e; }
      return j;
    });
  }
  function atk() { if (MOCK) return 'mock-admin-key'; try { return NB() && NB().adminKey ? NB().adminKey() : ''; } catch (e) { return ''; } }
  function adminCall(body) {
    var k = atk();
    if (!k) return Promise.reject(perr('auth', '관리자 로그인이 필요해요.'));
    body.atk = k;
    return call(body);
  }
  function friendly(e) {
    var c = e && e.code;
    if (c === 'noapi') return '갤러리 서버 주소가 아직 없어요(config.js 의 gallery.backend 또는 메시지함 서버 주소).';
    if (c === 'ghauth') return '토큰이 만료됐거나 권한이 없을 수 있어요. weather/gallery/TOKEN_RENEW.md 대로 새로 만들어 넣어 주세요.';
    if (c === 'timeout' || c === 'http' || (e && e.name === 'TypeError')) return '서버에 연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요.';
    if (c === 'pin' || (c === 'action' && !D.loaded)) return '서버를 새 버전으로 올려야 해요(갤러리 기능이 아직 서버에 없어요). SETUP_STEPS 3단계를 해 주세요.';
    return (e && e.message) || '실패했어요. 잠시 뒤에 다시 해 주세요.';
  }

  /* ───── 불러오기 ───── */
  function loadRules() {
    return call({ action: 'galleryRules' }).then(function (j) { D.rules = { version: j.version, hash: j.hash, rules: j.rules }; });
  }
  function refresh(force) {
    if (!on()) return Promise.resolve();
    D.srvErr = '';
    var p = (D.rules ? Promise.resolve() : loadRules()).then(ensureLink);
    return p.then(function () { return adminCall({ action: 'galleryList', rev: force ? '' : D.rev }); }).then(function (j) {
      D.needPin = false; D.loaded = true; D.st = 'ok'; D.stAt = Date.now();
      if (j.same) { paint(); emit(); return; }
      D.rev = j.rev; D.wait = normRows(j.wait); D.done = normRows(j.done); D.gh = j.gh || D.gh;
      if (j.rules && D.rules && j.rules.version !== D.rules.version) D.rules = null;
      emit();
      settle();
      paint(true); loadBody(D.sel);
      tabPaint();
    }, function (e) {
      D.loaded = true; D.st = 'err'; D.stAt = Date.now();
      if (e && e.code === 'auth') { D.needPin = true; paint(true); emit(); return; }
      D.srvErr = friendly(e); paint(true); tabPaint(); emit();
    });
  }
  /* 팝업을 열지 않고 대기 건수만 가볍게 확인해요(메시지함 관리자 화면·에이랩 창의 「승인 대기 N건」 단추용). 60초 안에는 다시 묻지 않아요. */
  function peek(force) {
    if (!on()) return Promise.resolve();
    if (D.shown) return refresh(!!force);
    if (D.st === 'loading') return Promise.resolve();
    if (!force && (D.st === 'ok' || D.st === 'err') && Date.now() - D.stAt < 60000) return Promise.resolve(); // 실패해도 60초 안에는 저절로 다시 묻지 않아요(「다시 확인」 단추는 바로)
    D.st = 'loading'; emit();
    return ensureLink().then(function () { return adminCall({ action: 'galleryList', rev: '' }); }).then(function (j) {
      D.loaded = true; D.st = 'ok'; D.stAt = Date.now(); D.srvErr = '';
      D.rev = j.rev; D.wait = normRows(j.wait); D.done = normRows(j.done); D.gh = j.gh || D.gh;
      emit(); tabPaint();
    }, function (e) {
      D.st = 'err'; D.stAt = Date.now(); D.needPin = !!(e && e.code === 'auth'); D.srvErr = D.needPin ? '' : friendly(e);
      emit();
    });
  }
  /** 「에이랩 승인 대기 N건 · 검토하기」 띠 단추의 HTML(관리자 모드가 아니면 빈 글). 누르면 data-act="gaChip" → chipClick(). */
  function chipHtml(where) {
    if (!on()) return '';
    var n = D.wait.length, st = D.st === 'loading' || D.st === 'idle' ? 'load' : D.st === 'err' ? 'err' : n > 0 ? 'hot' : 'zero';
    var t = st === 'load' ? '에이랩 승인 · 확인 중…' : st === 'err' ? '에이랩 승인 대기를 확인하지 못했어요 · <u>다시 확인</u>' : n > 0 ? '🔔 에이랩 승인 대기 <i class="ga-num">' + n + '</i>건 · <u>검토하기</u>' : '에이랩 승인 대기 없음 · <u>에이랩 열기</u>';
    return '<button type="button" class="ga-chip ' + st + (where ? ' in-' + esc(where) : '') + '" data-act="gaChip" aria-label="에이랩 승인 대기 ' + (st === 'hot' ? n + '건 검토하기' : st === 'err' ? '확인 실패, 다시 확인' : st === 'load' ? '확인 중' : '없음, 열기') + '">' + t + '</button>';
  }
  function chipClick() {
    if (D.st === 'err' && !D.needPin) { peek(true); return; }
    open('wait');
  }
  function findRow(id) { var a = D.wait.concat(D.done); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function cur() { return findRow(D.sel); }
  /* 목록 칸: 기다려요(대기) · 전시 중(게시) · 내렸어요(비공개·반려·보관). 한 작품은 한 칸에만 있어요. */
  var BOXES = [['wait', '기다려요'], ['live', '전시 중'], ['off', '내렸어요']];
  function boxOf(r) { return r.status === '대기' ? 'wait' : r.status === '게시' ? 'live' : 'off'; }
  function rowsIn(b) { return b === 'wait' ? D.wait : D.done.filter(function (r) { return boxOf(r) === b; }); }
  /** 목록을 새로 받은 뒤 어느 칸·어느 작품을 보여 줄지 정해요. 방금 처리한 작품(D.follow)은 옮겨 간 칸까지 따라가서 바로 되돌릴 수 있게 해요(대기가 남아 있으면 다음 것을 보여 줘요). */
  function settle() {
    var f = D.follow && findRow(D.follow), r = cur(); D.follow = '';
    if (f && !(D.box === 'wait' && D.wait.length)) { D.sel = f.id; D.box = boxOf(f); return; }
    if (!D.box) D.box = D.wait.length ? 'wait' : 'live';
    if (!r || boxOf(r) !== D.box) { var a = rowsIn(D.box); D.sel = a[0] ? a[0].id : ''; }
  }
  /** 가운데 미리보기 칸이 필요 없는 작품: 링크, 그리고 파일을 이미 치운(처리한) 것 */
  function noPreview(r) { if (!r || isLinkRow(r)) return true; var b = D.body[r.id]; return b ? !!b.gone : r.status !== '대기'; }
  function liveUrl(r) { // 전시 중인 작품을 여는 주소: 에이랩 단독 페이지(격리 창으로 열려요)
    if (r.status !== '게시' || !SELF) return '';
    var u = new URL(sib('../gallery/')); u.search = '?app=' + encodeURIComponent(r.id); return u.href;
  }

  /* ───── 미리보기(격리) ───── */
  function b64text(b64) {
    var bin = atob(b64), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(u);
  }
  /** 올린 HTML 을 격리 칸(srcdoc)에 넣을 글로 바꿔요: 맨 앞에 doctype + CSP 를 먼저 붙여서 그 뒤 어떤 코드보다 앞서요. 갤러리 창도 이 모양을 써요. */
  function buildSrcdoc(html) {
    html = String(html == null ? '' : html).replace(/^﻿/, '').replace(/^\s*<!doctype[^>]*>/i, '');
    return '<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="' + CSP + '">' + html;
  }
  /* 링크(주소) 작품(type 'link'): 파일이 없어요. 심사는 제목·설명·주소 글을 보고, 주소는 새 탭(noopener noreferrer)으로만 열어 봐요(이 화면 안에서는 열지 않아요). */
  function isLinkRow(r) { return !!r && (r.type === 'link' || r.kind === 'link'); }
  function linkUrlOk(u) { // https 만·공백/특수 글자/아이디·비밀번호 없음(갤러리 창과 같은 규칙이 있으면 그걸로)
    u = String(u == null ? '' : u).trim();
    if (global.JMGalleryLink) return !global.JMGalleryLink.problem(u);
    return /^https:\/\/[^\s\\<>"'`@]{3,290}$/.test(u);
  }
  /* 호환 표식 링크(서버를 새로 배포하기 전에 옛 서버가 html 안내 카드로 저장한 링크): js/gallery-link.js 의 compatOf() 로 알아보고 새 서버의 링크 줄과 같은 모양(type 'link' + url)으로 바꿔요.
     그래서 심사 화면은 주소와 「새 탭으로 열어 보기」만 보여 주고 본문(html)은 열지도 받지도 않아요. gallery-link.js 가 없으면(불러오기 실패) 그냥 html 줄로 보여요. */
  function normRows(list) {
    var Lk = global.JMGalleryLink;
    return (list || []).map(function (r) {
      if (!Lk || !Lk.compatOf || isLinkRow(r)) return r;
      var cp = Lk.compatOf(r, D.rules && D.rules.rules); if (!cp) return r;
      var o = {}; for (var k in r) o[k] = r[k];
      o.type = 'link'; o.kind = 'link'; o.url = cp.url; o.how = cp.how; o.compat = true; o.tags = (r.tags || []).filter(function (t) { return t !== Lk.COMPAT_TAG; }); o.sources = '';
      return o;
    });
  }
  var linkP = null;
  function ensureLink() { // 폰 관리자 앱처럼 gallery-link.js 가 따로 안 불러와진 곳에서도 호환 링크를 알아보게 처음 한 번 불러와요(실패해도 목록은 그대로 보여요)
    if (global.JMGalleryLink) return Promise.resolve();
    if (linkP) return linkP;
    linkP = loadAsset('script', 'gallery-link.js').then(null, function () { linkP = null; });
    return linkP;
  }
  function linkHost(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function linkText(r) { return String(r.title || '') + ' ' + String(r.desc || '') + ' ' + String(r.how || '') + ' ' + String(r.name || '') + ' ' + String(r.url || ''); }
  function loadBody(id) {
    if (!id || D.body[id] || D.bodyBusy === id) return;
    var r = findRow(id); if (!r) return;
    if (isLinkRow(r)) { D.body[id] = { link: true, url: r.url || '', compat: !!r.compat }; if (D.sel === id) { paintPreview(); paintInfo(); paintRight(); } return; }
    D.bodyBusy = id; paintPreview();
    adminCall({ action: 'galleryGet', id: id }).then(function (j) {
      D.bodyBusy = '';
      D.body[id] = j.html ? { html: b64text(j.html), thumb: j.thumb || '', ext: j.thumbExt || '' } : { gone: true };
      if (D.sel === id) { paintPreview(); paintInfo(); paintRight(); }
    }, function (e) { D.bodyBusy = ''; D.body[id] = { err: friendly(e) }; if (D.sel === id) paintPreview(); });
  }
  function paintPreview() {
    var box = D.ov && D.ov.querySelector('#gaPv'); if (!box) return;
    var r = cur(), b = r && D.body[r.id], key = r ? r.id + '|' + (b ? (b.html ? 'h' : b.link ? 'l' : b.gone ? 'g' : 'e') : D.bodyBusy === r.id ? 'w' : '-') : 'none';
    if (box._k === key) return; box._k = key;
    var bar = '<div class="ga-pvbar"><span>미리보기</span><small>학교 정보·바깥 인터넷에 닿지 않는 안전한 칸이에요</small>' + (b && b.html ? '<button type="button" class="ga-btn sm" data-ga="restart">처음부터 다시</button>' : '') + '</div>';
    if (!r) { box.innerHTML = ''; return; }
    if (!b && r.status !== '대기' && !isLinkRow(r)) { box.innerHTML = ''; return; }
    if (!b) { box.innerHTML = bar + '<div class="ga-note">불러오는 중…</div>'; return; }
    if (b.err) { box.innerHTML = bar + '<div class="ga-note">' + esc(b.err) + '</div>'; return; }
    if (b.link) { // 링크 작품: 이 안에서는 열지 않고 주소 글과 「새 탭으로 열어 보기」만
      var okU = linkUrlOk(b.url);
      box.innerHTML = '<div class="ga-open"><div><b>' + esc(linkHost(b.url) || '주소 없음') + '</b><span class="ga-url">' + esc(b.url) + '</span></div>' +
        (okU ? '<a class="ga-btn blue" href="' + esc(b.url) + '" target="_blank" rel="noopener noreferrer">새 탭으로 열어 보기 ↗</a>' : '<span class="ga-bad">주소가 규칙에 맞지 않아요. ' + (r.status === '대기' ? '반려해 주세요.' : '전시를 내려 주세요.') + '</span>') + '</div>' +
        (r.status === '대기' ? '<p class="ga-hint">바깥 사이트라서 이 화면 안에서는 열지 않아요. 열어 본 뒤 개인정보·로그인·결제를 묻지 않는지 확인해 주세요.' + (b.compat ? ' 서버가 옛 판일 때 올라온 링크예요. 안내 카드(html) 본문은 열지 않아요.' : '') + '</p>' : '');
      return;
    }
    if (b.gone) {
      var lu = liveUrl(r);
      box.innerHTML = lu ? '<div class="ga-open"><div><b>에이랩에 전시하고 있어요</b><span>에이랩 화면에서 그대로 열어 볼 수 있어요.</span></div><a class="ga-btn blue" href="' + esc(lu) + '" target="_blank" rel="noopener noreferrer">새 탭으로 열어 보기 ↗</a></div>' : r.status === '대기' ? '<div class="ga-note">올라온 파일을 찾지 못했어요.</div>' : '';
      return;
    }
    box.innerHTML = bar;
    var fr = document.createElement('iframe');
    fr.className = 'ga-fr'; fr.title = '프로그램 미리보기(격리됨)';
    fr.setAttribute('sandbox', SANDBOX); // allow-same-origin 이 없어서 이 화면의 저장 자료·부모 화면에 닿지 못해요
    fr.setAttribute('csp', CSP);         // 지원하는 브라우저에서는 iframe 자체에도 CSP 를 걸어요
    fr.setAttribute('referrerpolicy', 'no-referrer');
    fr.setAttribute('allow', '');
    fr.srcdoc = buildSrcdoc(b.html);
    box.appendChild(fr);
  }

  /* ───── 관리자용 「확인할 곳」(개인정보 의심 · 그림) — 규칙(rules.json)과 별개라 판 번호·동의 기록이 바뀌지 않아요 ───── */
  var NAME_STOP = /^(우리|모든|각|새로운|다른|여러|초등|중학|고등|특수|담임|교과|담당|친구|선생|학생|어린이|전체|오늘|이번|한|두|세|네)$/;
  var MID_STOP = /(진행|연습|사용|실행|학습|게임|공부|작업|준비|입력|로딩|선택|재생|도중|그중|집중|연주|공연|여행|운동|수업|활동|계산|측정|듣는|하는|되는|있는|없는|이미|지금|현재|한창|다시|아직|가운데|무리|대부분)$/;
  function pushHit(out, kind, m, idx) { if (m) out.push({ kind: kind, at: idx, len: m.length }); }
  function scanText(text) {
    var hits = [], re, m;
    function all(kind, rx, ok) { rx.lastIndex = 0; while ((m = rx.exec(text)) !== null) { if (!ok || ok(m)) pushHit(hits, kind, m[0], m.index); if (m[0].length === 0) rx.lastIndex++; if (hits.length > 400) break; } }
    all('주민등록번호 모양', /\d{6}\s?-\s?[1-4]\d{6}/g);
    all('전화번호 모양', /01[016789][- .]?\d{3,4}[- .]?\d{4}/g);
    all('이메일 모양', /[A-Za-z0-9._%+-]{1,40}@[A-Za-z0-9-]{1,40}\.[A-Za-z]{2,}/g);
    all('생년월일 모양', /(?:19|20)\d{2}\s?(?:[-./]|년)\s?\d{1,2}\s?(?:[-./]|월)\s?\d{1,2}\s?일?/g);
    all('이름 모양', /([가-힣]{2,4})\s?(선생님|학생|어린이|님)(?![가-힣])/g, function (x) { return !NAME_STOP.test(x[1]); });
    all('이름 모양', /(?:이름|성명|학부모|보호자|담임)\s*[:：]\s*[가-힣]{2,4}/g);
    all('학교 이름 모양', /[가-힣]{2,6}(?:초등학교|중학교|고등학교)|[가-힣]{2,6}(?:특수)?학교(?![가-힣])/g, function (x) { return !/^(우리|이|그|저|다니는|다닐|학교)/.test(x[0]) && x[0].length >= 4; });
    all('학교 이름 모양', /([가-힣]{2,4})초(?![가-힣])/g, function (x) { return !/(초등|처음|최초|시초|연초|월초|분초|매초|몇초|1초|5초)$/.test(x[1] + '초'); });
    all('학교 이름 모양', /([가-힣]{2,4})중(?![가-힣])/g, function (x) { return !MID_STOP.test(x[1] + '중') && !MID_STOP.test(x[1]); });
    all('반·번호 모양', /\d{1,2}\s?학년\s?\d{1,2}\s?반(?:\s?\d{1,2}\s?번)?|\d{1,2}\s?반\s?\d{1,2}\s?번/g);
    all('주소 모양', /[가-힣]{2,10}(?:로|길)\s?\d{1,4}(?:-\d{1,3})?(?:\s?\d{1,4}동)?(?:\s?\d{1,4}호)?|\d{1,4}\s?동\s?\d{1,4}\s?호/g);
    hits.sort(function (a, b) { return a.at - b.at || b.len - a.len; });
    var out = [], end = -1;
    hits.forEach(function (h) { if (h.at >= end) { out.push(h); end = h.at + h.len; } else if (h.at + h.len > end) { var last = out[out.length - 1]; last.len = h.at + h.len - last.at; end = h.at + h.len; } });
    return out;
  }
  function mark(text, h) {
    var a = Math.max(0, h.at - 25), z = Math.min(text.length, h.at + h.len + 25), fl = function (t) { return esc(t.replace(/\s+/g, ' ')); };
    return (a > 0 ? '…' : '') + fl(text.slice(a, h.at)) + '<mark>' + fl(text.slice(h.at, h.at + h.len)) + '</mark>' + fl(text.slice(h.at + h.len, z)) + (z < text.length ? '…' : '');
  }
  /** 올라온 HTML 을 훑어 {hits:[{kind,html}], total, imgs:[data URL…], imgTotal, ext:[바깥 주소]} 를 만들어요. 코드는 실행하지 않고 글자로만 읽어요. */
  function scanFile(html) {
    var imgs = [], seen = {}, ext = [], m;
    var rx = /data:image\/(?:png|jpe?g|gif|webp|svg\+xml|bmp);base64,[A-Za-z0-9+\/=\s]{16,}/gi;
    while ((m = rx.exec(html)) !== null) { var u = m[0].replace(/\s+/g, ''); if (!seen[u]) { seen[u] = 1; imgs.push(u); } }
    var rj = /<img\b[^>]*\bsrc\s*=\s*["']?\s*([^"'\s>]+)/gi;
    while ((m = rj.exec(html)) !== null) { if (!/^data:/i.test(m[1]) && ext.length < 20) ext.push(m[1].slice(0, 80)); }
    // 긴 data: 본문은 검사에서 빼요(헛걸림·속도). 글자 위치는 그대로 두려고 같은 길이의 공백으로 덮어요.
    var text = html.replace(/data:[A-Za-z0-9.+\/-]+;base64,[A-Za-z0-9+\/=\s]{200,}/g, function (x) { return 'data:…' + new Array(x.length - 5).join(' '); });
    var hs = scanText(text), list = hs.slice(0, 30).map(function (h) { return { kind: h.kind, html: mark(text, h) }; });
    return { hits: list, total: hs.length, imgs: imgs, imgTotal: imgs.length + ext.length, ext: ext };
  }
  function scanOf(r) { var b = D.body[r.id]; if (b && b.link) return D.scan[r.id] || (D.scan[r.id] = scanFile(linkText(r))); if (!b || !b.html) return null; return D.scan[r.id] || (D.scan[r.id] = scanFile(b.html)); }
  function piiHtml(r) {
    var sc = scanOf(r);
    if (!sc) return '';
    var sum = sc.total || sc.imgTotal ? '의심 ' + sc.total + '곳 · 그림 ' + sc.imgTotal + '장 — 직접 열어 보고 학생 이름·얼굴이 없는지 확인하세요' : '자동으로 찾은 의심 부분은 없어요(그래도 직접 열어 확인해 주세요)';
    var h = '<div class="ga-pii"><div class="ga-pii-sum ' + (sc.total || sc.imgTotal ? 'hot' : 'ok') + '">' + (sc.total || sc.imgTotal ? '⚠ ' : '✓ ') + esc(sum) + '</div>';
    if (sc.imgs.length || sc.ext.length) {
      h += '<div class="ga-thumbs">' + sc.imgs.slice(0, 12).map(function (u, i) { return '<button type="button" class="ga-th" data-ga="img" data-i="' + i + '" aria-label="그림 ' + (i + 1) + ' 크게 보기"><img src="' + esc(u) + '" alt="올라온 그림 ' + (i + 1) + '"></button>'; }).join('') +
        (sc.imgs.length > 12 ? '<span class="ga-thmore">외 ' + (sc.imgs.length - 12) + '장</span>' : '') + '</div>';
      if (sc.ext.length) h += '<div class="ga-pii-more">바깥 주소로 불러오는 그림 ' + sc.ext.length + '장(안전을 위해 여기서는 불러오지 않아요): ' + sc.ext.slice(0, 3).map(esc).join(', ') + '</div>';
    }
    if (sc.hits.length) h += '<ul class="ga-pii-list">' + sc.hits.map(function (x) { return '<li><b>' + esc(x.kind) + '</b><span>' + x.html + '</span></li>'; }).join('') + '</ul>' + (sc.total > sc.hits.length ? '<div class="ga-pii-more">외 ' + (sc.total - sc.hits.length) + '곳</div>' : '');
    h += '</div>';
    return h;
  }
  function piiOk(r) { return !!D.pii[r && r.id]; }
  function showImg(i) {
    var r = cur(), sc = r && scanOf(r); if (!sc || !sc.imgs[i]) return;
    var lb = D.ov.querySelector('.ga-lb'); if (lb) lb.remove();
    lb = document.createElement('div'); lb.className = 'ga-lb'; lb.setAttribute('data-ga', 'imgclose');
    var im = document.createElement('img'); im.src = sc.imgs[i]; im.alt = '올라온 그림 크게 보기';
    var x = document.createElement('button'); x.type = 'button'; x.className = 'ga-lbx'; x.textContent = '✕ 닫기'; x.setAttribute('data-ga', 'imgclose');
    lb.appendChild(im); lb.appendChild(x); D.ov.appendChild(lb);
  }

  /* ───── 점검 결과 → 화면 줄 ───── */
  function rowsFor(r) {
    var R = D.rules && D.rules.rules, out = [];
    if (!r) return out;
    var ck = r.checks || { block: [], warn: [], pass: [] };
    var by = {}; (ck.block || []).forEach(function (h) { by[h.id] = { sev: 'block', h: h }; }); (ck.warn || []).forEach(function (h) { by[h.id] = { sev: 'warn', h: h }; });
    var lim = R && R.limits ? R.limits : { maxBytes: 0 };
    if (isLinkRow(r)) out.push({ c: linkUrlOk(r.url) ? 'ok' : 'no', t: linkUrlOk(r.url) ? '링크(https) 주소예요' : '주소가 규칙에 맞지 않아요', s: linkHost(r.url) || '주소 없음' });
    else out.push({ c: ck.bytes > lim.maxBytes && lim.maxBytes ? 'no' : 'ok', t: '파일 하나(HTML)예요', s: kb(r.bytes) + (lim.maxBytes ? ' · 한도 ' + kb(lim.maxBytes) + ' 이하' : '') });
    if (!R) return out;
    R.items.forEach(function (it) {
      var ids = it.checks || []; if (!ids.length) return;
      var bad = [], worst = 'ok';
      ids.forEach(function (id) {
        var x = by[id], def = R.checks[id]; if (!x || !def) return;
        var h = x.h, where = (h.line ? h.line + '번째 줄 · ' : '') + (h.n > 1 ? h.n + '곳' : '1곳'), sn = h.snip ? ' 「' + h.snip + '」' : '';
        bad.push(def.label + ' — ' + (h.d ? String(h.d).trim() : where + sn));
        if (x.sev === 'block') worst = 'no'; else if (worst !== 'no') worst = 'wn';
      });
      if (!bad.length) out.push({ c: 'ok', t: '「' + it.title + '」 점검을 통과했어요', s: ids.length + '가지 모두 문제 없음' });
      else out.push({ c: worst, t: '「' + it.title + '」 ' + (worst === 'no' ? '막히는 곳이 있어요' : '주의할 곳이 있어요'), s: bad.join(' / ') + (it.human ? ' · 직접 확인해 주세요' : '') });
    });
    var cc = r.cchecks;
    if (cc) {
      var cb = (cc.block || []).length, cw = (cc.warn || []).length, sw = (ck.warn || []).map(function (h) { return h.id; }), more = sw.filter(function (id) { return (cc.warn || []).indexOf(id) < 0; });
      out.push({ c: cb ? 'no' : (cw ? 'wn' : 'ok'), t: '올린 기기의 점검: ' + (cb ? '막힘 ' + cb + '건' : cw ? '주의 ' + cw + '건' : '통과'), s: more.length ? '서버가 더 찾은 것: ' + more.join(', ') : '서버 점검과 비슷해요' });
    } else out.push({ c: 'in', t: '올린 기기의 점검 기록이 없어요', s: '서버 점검 결과를 믿고 보세요' });
    var cv = r.consent && r.consent.v, now = D.rules && D.rules.version;
    out.push({ c: cv && cv === now ? 'ok' : 'wn', t: cv ? '확인 문구에 모두 동의했어요(판 ' + cv + ')' : '동의 기록이 없어요', s: String(r.name || '') + ' 선생님 · ' + hm(r.consent && r.consent.at) + (cv && now && cv !== now ? ' · 지금은 판 ' + now + '(주의사항이 바뀌었어요)' : '') });
    return out;
  }
  function humanItems(r) { var R = D.rules && D.rules.rules, ty = isLinkRow(r) ? 'link' : 'html'; return R ? R.items.filter(function (it) { return it.human && (!it['for'] || it['for'] === ty); }) : []; } // 규칙 항목의 for(html|link)에 맞는 것만
  function humanOk(r) { var h = humanItems(r), m = D.human[r && r.id] || {}; return h.every(function (it) { return m[it.id]; }); }

  /* ───── 화면 ───── */
  function ensure() {
    if (D.ov) return D.ov;
    var o = document.createElement('div'); o.id = 'gaOv'; o.className = 'sg-ov ga-ov'; o.hidden = true;
    o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', '갤러리 관리자 승인');
    var host = document.getElementById('ui') || document.body, stg = document.getElementById('stage');
    if (!stg || !stg.contains(host)) o.classList.add('ga-fit'); // 전자칠판(1920×1080 무대) 밖(폰 앱·일반 창)에서는 화면 가득 한 화면 배치(.ga-fit)
    host.appendChild(o);
    o.addEventListener('click', onClick); o.addEventListener('input', onInput);
    o.addEventListener('toggle', function (e) { var k = e.target && e.target.getAttribute && e.target.getAttribute('data-fold'); if (k) D.fold[k] = e.target.open; }, true);
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || !D.shown || D.busy || (global.JMGalleryManage && JMGalleryManage.isOpen())) return; if (D.menu) { setMenu(false); return; } close(); });
    D.ov = o; return o;
  }
  function frame() {
    var masc = esc((global.JMBoard && JMBoard.bubbleImg && JMBoard.bubbleImg()) || V('img/mascot/mascot_idle.png'));
    return '<div class="ga-back"></div><div class="ga-panel" role="document">' +
      '<div class="ga-top"><button type="button" class="ga-btn ga-backbtn" data-ga="tab" data-t="wait" id="gaBackB">‹ 돌아가기</button><img class="ga-mas" src="' + masc + '" alt=""><span class="ga-ttl" id="gaTtl"></span><span class="ga-cnt" id="gaCnt"></span><span class="ga-sp"></span>' +
      '<div class="ga-morewrap"><button type="button" class="ga-btn" data-ga="menu" id="gaMenuB" aria-haspopup="true" aria-expanded="false">더보기</button><div class="ga-menu" id="gaMenu" hidden>' +
      '<button type="button" data-ga="manage" id="gaManage">모든 프로그램 고치기</button><button type="button" data-ga="tab" data-t="rules" id="gaTabR">주의사항 고치기</button>' +
      '<button type="button" data-ga="gallery" id="gaOpenG">에이랩 열기</button><button type="button" data-ga="reload" id="gaReload">목록 새로 받기</button></div></div>' +
      '<button type="button" class="ga-x" data-ga="close" aria-label="닫기">✕</button></div>' +
      '<div class="ga-body" id="gaBody"></div></div>';
  }
  function setMenu(v) {
    D.menu = !!v; var m = D.ov && D.ov.querySelector('#gaMenu'), b = D.ov && D.ov.querySelector('#gaMenuB');
    if (m) m.hidden = !D.menu; if (b) b.setAttribute('aria-expanded', String(D.menu));
  }
  function paint(full) {
    var o = ensure();
    if (full || !o.firstChild) { o.innerHTML = frame(); }
    var rules = D.tab === 'rules', ttl = o.querySelector('#gaTtl'), cnt = o.querySelector('#gaCnt');
    ttl.textContent = rules ? '주의사항 고치기' : '에이랩 관리';
    cnt.textContent = rules ? (D.rules ? '지금 판 ' + D.rules.version : '') : '';
    o.querySelector('#gaBackB').hidden = !rules; o.querySelector('.ga-morewrap').hidden = rules || D.needPin;
    var g = o.querySelector('#gaOpenG'); g.hidden = !(global.JMGallery && typeof JMGallery.open === 'function');
    setMenu(D.menu);
    var body = o.querySelector('#gaBody'), k = D.tab + '|' + D.needPin + '|' + (D.srvErr ? 1 : 0);
    body.classList.toggle('ga-b-wait', !D.needPin && !rules && !D.srvErr);
    if (full || body._k !== k) { body._k = k; body._sel = null; body.innerHTML = D.needPin ? pinHtml() : rules ? rulesHtml() : waitHtml(); body.querySelector('#gaPv') && (body.querySelector('#gaPv')._k = ''); }
    if (!D.needPin && !rules) { paintLists(); paintRight(); paintPreview(); }
    msg(D.msg, D.msgKind);
  }
  function pinHtml() {
    return '<div class="ga-pin"><div>관리자 로그인이 필요해요.<br>서버 비밀번호(PIN)를 넣어 주세요.</div><input id="gaPin" type="password" inputmode="numeric" autocomplete="off" spellcheck="false" maxlength="12" aria-label="서버 비밀번호"><div class="ga-msg" id="gaMsg" role="status"></div><button type="button" class="ga-btn blue" data-ga="login">들어가기</button></div>';
  }
  function waitHtml() {
    if (D.srvErr) return '<div class="ga-pin"><div>' + esc(D.srvErr) + '</div><button type="button" class="ga-btn blue" data-ga="reload">다시 불러오기</button></div>';
    return '<div class="ga-left" id="gaLeft"></div><div class="ga-pv" id="gaPv"></div><div class="ga-right" id="gaRight"></div>';
  }
  function itemHtml(r) {
    var bits = [], ck = r.checks || {}, rp = +r.reports || 0, w = boxOf(r) === 'wait';
    if (isLinkRow(r)) bits.push('<i class="ga-tag">링크</i>');
    if (w && (ck.block || []).length) bits.push('<i class="ga-tag no">막힘</i>'); else if (w && (ck.warn || []).length) bits.push('<i class="ga-tag wn">주의 ' + ck.warn.length + '</i>');
    if (r.status === '반려' || r.status === '비공개' || r.status === '보관') bits.push('<i class="ga-tag">' + esc(r.status) + '</i>');
    if (rp) bits.push('<i class="ga-tag no">신고 ' + rp + '건</i>');
    return '<button type="button" class="ga-qi' + (r.id === D.sel ? ' on' : '') + '" data-ga="pick" data-id="' + esc(r.id) + '"' + (r.id === D.sel ? ' aria-current="true"' : '') + '><b>' + esc(r.title) + '</b><small>' + esc(r.name) + ' · ' + md(w ? r.at : (r.byAt || r.at)) + '</small>' + (bits.length ? '<span class="ga-tags">' + bits.join('') + '</span>' : '') + '</button>';
  }
  var EMPTY = { wait: '기다리는 작품이 없어요.<br>새로 올라오면 여기에 나와요.', live: '전시 중인 작품이 없어요.', off: '내린 작품이 없어요.' };
  function paintLists() {
    var el = D.ov.querySelector('#gaLeft'); if (!el) return;
    var a = rowsIn(D.box);
    var h = '<div class="ga-seg" role="group" aria-label="작품 나눠 보기">' + BOXES.map(function (b) { var n = rowsIn(b[0]).length, on = D.box === b[0]; return '<button type="button" data-ga="box" data-b="' + b[0] + '" class="' + (on ? 'on' : '') + (b[0] === 'wait' && n ? ' hot' : '') + '" aria-pressed="' + on + '">' + b[1] + ' <i>' + n + '</i></button>'; }).join('') + '</div>' +
      '<div class="ga-list">' + (!D.loaded ? '<div class="ga-empty">불러오는 중…</div>' : a.length ? a.map(itemHtml).join('') : '<div class="ga-empty">' + (EMPTY[D.box] || '') + '</div>') +
      (D.box !== 'wait' && D.done.length >= 40 ? '<div class="ga-empty">최근에 처리한 40개까지 보여요. 더 오래된 작품은 「더보기 → 모든 프로그램 고치기」에 있어요.</div>' : '') + '</div>';
    if (el._h !== h) { var l0 = el.querySelector('.ga-list'), st = l0 && el._b === D.box ? l0.scrollTop : 0; el._h = h; el._b = D.box; el.innerHTML = h; el.querySelector('.ga-list').scrollTop = st; }
  }
  function gradeLine(l) { var C = global.JMGalleryCore; return C && C.gradeText ? [C.gradeText(l)].filter(Boolean) : l || []; }
  function subjText(k) { var C = global.JMGalleryCore; return C && C.subjName ? C.subjName(k) : /^[a-z_]+$/.test(k) ? '' : k; } // 과목 이름표(영어 열쇠)는 우리말로, 모르면 안 보여 줘요
  function infoHtml(r) {
    var b = D.body[r.id], th = b && b.thumb ? '<img src="data:image/' + (b.ext === 'jpg' ? 'jpeg' : esc(b.ext || 'jpeg')) + ';base64,' + esc(b.thumb) + '" alt="대표 그림">' : '';
    var tags = [].concat((r.subjects || []).map(subjText).filter(Boolean), gradeLine(r.grades), r.level || [], r.tags || []).map(esc).join(' · ');
    var w = r.status === '대기', more = [];
    function row(k, v) { more.push('<dt>' + k + '</dt><dd>' + v + '</dd>'); }
    row('출처', esc(r.sources) || '적지 않았어요');
    if (tags) row('분류', tags);
    if (r.how) row('사용법', esc(String(r.how).replace(/\n+/g, ' / ')));
    if (r.video && r.video.url) row('사용법 영상', esc((r.video.title || '') + ' ' + r.video.url));
    if (r.manual && r.manual.url) row('설명서', esc((r.manual.title || '') + ' ' + r.manual.url));
    if (/^preset:/.test(r.thumb)) row('대표 그림', '기본 그림(' + esc(r.thumb.slice(7)) + ')');
    if (!isLinkRow(r)) row('크기', kb(r.bytes));
    if (r.commit) row('GitHub 기록', esc(r.commit));
    var dl = '<dl class="ga-dl">' + more.join('') + '</dl>';
    return '<div class="ga-info">' + th + '<div><h2>' + esc(r.title) + '</h2><p>' + esc(r.desc) + '</p><small>' + esc(r.name) + (r.showName ? '' : ' (이름 숨김 요청)') + ' · ' + hm(r.at) + '에 올림</small></div></div>' + (w ? dl : fold('info', '자세한 정보', dl));
  }
  function fold(k, label, inner) { return '<details class="ga-fold" data-fold="' + k + '"' + (D.fold[k] ? ' open' : '') + '><summary>' + label + '</summary>' + inner + '</details>'; }
  function paintInfo() { var el = D.ov && D.ov.querySelector('#gaInfo'), r = cur(); if (el && r) el.innerHTML = infoHtml(r); }
  function crHtml(x) { return '<div class="ga-cr ' + x.c + '"><span class="ic" aria-hidden="true">' + (x.c === 'ok' ? '✓' : x.c === 'wn' ? '!' : x.c === 'no' ? '×' : 'i') + '</span><span>' + esc(x.t) + '<small>' + esc(x.s) + '</small></span></div>'; }
  /** 자동 점검: 살펴볼 것만 펼치고, 통과한 것은 한 줄로 접어요. 이미 처리한 작품은 모두 한 줄로. */
  function checksHtml(r) {
    var all = rowsFor(r), ok = all.filter(function (x) { return x.c === 'ok'; }), bad = all.filter(function (x) { return x.c !== 'ok'; }), join = function (a) { return '<div class="ga-res">' + a.map(crHtml).join('') + '</div>'; };
    if (r.status !== '대기') return fold('ok', bad.length ? '자동 점검 · 살펴볼 것 ' + bad.length + '가지' : '<span class="ga-okt">✓ 자동 점검 ' + ok.length + '가지 모두 통과</span>', join(bad.concat(ok)));
    return (bad.length ? join(bad) : '') + (ok.length ? fold('ok', '<span class="ga-okt">✓ 자동 점검 ' + ok.length + '가지 통과</span>', join(ok)) : '');
  }
  var PRIV = 'R-priv'; // 「개인정보」 직접 확인은 아래 「학생 이름·얼굴·연락처」 확인과 같은 뜻이라 한 칸으로 묶어요
  function boxBtn(on, attrs, t, s) { return '<button type="button" class="ga-hum' + (on ? ' on' : '') + '" ' + attrs + ' aria-pressed="' + !!on + '"><span class="bx">' + (on ? '✓' : '') + '</span><span>' + t + (s ? '<small>' + s + '</small>' : '') + '</span></button>'; }
  function paintRight() {
    var el = D.ov.querySelector('#gaRight'); if (!el) return;
    var r = cur(), h = '', off = D.busy ? ' disabled' : '', MSG = '<div class="ga-msg" id="gaMsg" role="status" aria-live="polite"></div>';
    D.ov.querySelector('#gaBody').classList.toggle('ga-nopv', noPreview(r));
    D.ov.querySelector('#gaBody').classList.toggle('ga-none', !r);
    if (!r) h = D.loaded ? '<div class="ga-blank"><b>' + (D.box === 'wait' ? '모두 확인했어요' : '고른 작품이 없어요') + '</b>' + MSG + '</div>' : '';
    else {
      var isWait = r.status === '대기', sc = isWait ? scanOf(r) : null;
      h += '<div class="ga-r-info"><div id="gaInfo">' + infoHtml(r) + '</div>' +
        (r.status === '반려' ? '<div class="ga-banner">반려한 까닭: ' + esc(r.reason) + '</div>' : '') +
        (+r.reports ? '<div class="ga-banner">신고가 ' + (+r.reports) + '건 있어요. 열어 보고 문제가 있으면 전시를 내려 주세요.</div>' : '') +
        (!D.gh.token ? '<div class="ga-banner">GitHub 토큰이 아직 서버에 없어요. 승인해도 올라가지 않아요. 시트 메뉴 「정문소식 → 갤러리 GitHub 토큰 넣기」를 먼저 해 주세요(SETUP_STEPS 2단계).</div>' : '') + '</div>';
      h += '<div class="ga-r-chk">' + (isWait ? (sc ? piiHtml(r) : '<div class="ga-pii-wait">살펴볼 곳을 찾는 중…</div>') : '') + checksHtml(r) + '</div>';
      h += '<div class="ga-r-act">';
      if (isWait && D.rejecting) {
        h += '<div class="ga-rej"><div class="ga-chips">' + ['학생 이름·얼굴이 보여요', '저작권이 걱정돼요', '화면이 안 돌아가요', '설명을 더 적어 주세요', '용량·형식을 줄여 주세요'].map(function (t) { return '<button type="button" data-ga="chip" data-t="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>' +
          '<textarea id="gaReason" maxlength="100" placeholder="돌려보내는 까닭을 적어 주세요(100자까지, 올린 선생님이 봐요)">' + esc(D.reason) + '</textarea>' + MSG +
          '<div class="ga-acts"><button type="button" class="ga-btn" data-ga="rejcancel">취소</button><button type="button" class="ga-btn red" data-ga="rejsend"' + off + '>반려하기</button></div></div>';
      } else if (isWait) {
        var ready = piiOk(r) && humanOk(r);
        h += '<div class="ga-hums">' + boxBtn(piiOk(r), 'data-ga="piiok"', '학생 이름·얼굴·연락처가 없는지 확인했어요');
        humanItems(r).forEach(function (it) { if (it.id !== PRIV) h += boxBtn((D.human[r.id] || {})[it.id], 'data-ga="human" data-i="' + esc(it.id) + '"', '「' + esc(it.title) + '」 직접 확인했어요', esc(it.text)); });
        h += '</div>' + MSG + '<div class="ga-acts"><button type="button" class="ga-btn" data-ga="reject"' + off + '>반려</button><button type="button" class="ga-btn main" data-ga="approve"' + (D.busy || !ready ? ' disabled' : '') + (ready ? '' : ' title="위 확인을 모두 눌러 주세요"') + '>승인하고 전시</button></div>';
      } else {
        var live = r.status === '게시', hid = r.status === '비공개';
        h += MSG + '<div class="ga-acts">' + (hid ? '<button type="button" class="ga-btn main" data-ga="unhide"' + off + '>다시 전시하기</button>' : '') +
          (live || hid ? '<button type="button" class="ga-btn" data-ga="edit"' + off + '>고치기</button>' : '') +
          (live ? '<button type="button" class="ga-btn" data-ga="hide"' + off + '>전시 내리기</button>' : '') +
          (live || hid || r.status === '반려' ? '<span class="ga-sp"></span><button type="button" class="ga-btn text red" data-ga="del"' + off + '>삭제</button>' : '') + '</div>';
      }
      h += '</div>';
    }
    var sig = r ? r.id + '|' + h : h;
    if (el._h !== sig) {
      var ta = el.querySelector('#gaReason'), keep = ta && document.activeElement === ta ? ta.selectionStart : -1, same = el._id === (r && r.id), c0 = el.querySelector('.ga-r-chk'), st = same && c0 ? c0.scrollTop : 0;
      el._h = sig; el._id = r && r.id; el.innerHTML = h;
      if (keep >= 0) { var t2 = el.querySelector('#gaReason'); if (t2) { t2.focus(); t2.setSelectionRange(keep, keep); } }
      if (st) el.querySelector('.ga-r-chk').scrollTop = st;
      msg(D.msg, D.msgKind);
    }
  }
  function msg(t, kind) { D.msg = t || ''; D.msgKind = kind || ''; var m = D.ov && D.ov.querySelector('#gaMsg'); if (m) { m.textContent = D.msg; m.className = 'ga-msg' + (kind ? ' ' + kind : ''); } }

  /* ───── 주의사항 고치기 ───── */
  function startEdit() { if (!D.rules) return; D.edit = JSON.parse(JSON.stringify(D.rules.rules)); D.reconsent = true; }
  function rulesHtml() {
    if (!D.rules) return '<div class="ga-pin"><div>주의사항을 불러오는 중…</div></div>';
    if (!D.edit) startEdit();
    var E = D.edit, L = E.limits, h = '<div class="ga-ed"><div class="ga-lim">' +
      '<label>파일 한도(KB)<input type="number" min="10" max="3072" data-lim="maxBytes" value="' + Math.round(L.maxBytes / 1024) + '"></label>' +
      '<label>제목(자)<input type="number" min="5" max="60" data-lim="maxTitle" value="' + L.maxTitle + '"></label>' +
      '<label>설명(자)<input type="number" min="20" max="300" data-lim="maxDesc" value="' + L.maxDesc + '"></label>' +
      '<label>사용법(자)<input type="number" min="20" max="800" data-lim="maxHow" value="' + L.maxHow + '"></label>' +
      '<label>하루 올리기(번)<input type="number" min="1" max="20" data-lim="perDay" value="' + L.perDay + '"></label>' +
      '<label style="flex:1">마지막 확인 문구<input style="width:100%;font-size:24px" data-fin="1" maxlength="100" value="' + esc(E.finalCheck || '') + '"></label></div>' +
      '<div class="ga-edlist">';
    E.items.forEach(function (it, i) {
      h += '<div class="ga-card"><h4>주의사항 ' + (i + 1) + ' <em class="' + (it.level === 'must' ? '' : 'info') + '">' + (it.level === 'must' ? '꼭 확인' : '읽어 보기') + '</em></h4>' +
        '<label>제목</label><input data-ed="title" data-i="' + i + '" maxlength="20" value="' + esc(it.title) + '">' +
        '<label>한 줄 문구(올리는 사람이 체크하는 말)</label><textarea data-ed="text" data-i="' + i + '" maxlength="300">' + esc(it.text) + '</textarea>' +
        '<label>자세한 안내(300자까지)</label><textarea data-ed="detail" data-i="' + i + '" maxlength="300" style="height:80px">' + esc(it.detail || '') + '</textarea>' +
        (it.checks && it.checks.length ? '<label>연결된 자동 점검: ' + esc(it.checks.map(function (c) { return (E.checks[c] && E.checks[c].label) || c; }).join(', ')) + '</label>' : '') + '</div>';
    });
    h += '</div><div class="ga-edbar"><label><input type="checkbox" id="gaReco" ' + (D.reconsent ? 'checked' : '') + '> 뜻이 바뀌었어요(이미 동의한 선생님께도 다시 물어요)</label><span class="ga-sp"></span><div class="ga-msg" id="gaMsg" role="status" style="flex:1"></div>' +
      '<button type="button" class="ga-btn" data-ga="edreset">고친 것 되돌리기</button><button type="button" class="ga-btn green" data-ga="edsave"' + (D.busy ? ' disabled' : '') + '>저장(판 ' + (D.rules.version + 1) + '번으로)</button></div></div>';
    return h;
  }
  function readEdit(e) {
    var t = e.target, E = D.edit; if (!E) return;
    if (t.getAttribute('data-fin')) { E.finalCheck = t.value; return; }
    if (t.getAttribute('data-lim')) { var k = t.getAttribute('data-lim'), v = Number(t.value); E.limits[k] = k === 'maxBytes' ? Math.round(v * 1024) : Math.round(v); return; }
    var f = t.getAttribute('data-ed'), i = +t.getAttribute('data-i'); if (!f || !E.items[i]) return;
    E.items[i][f] = t.value;
  }
  function saveRules() {
    if (D.busy || !D.edit) return;
    var E = JSON.parse(JSON.stringify(D.edit)); E.items.forEach(function (it) { it.title = String(it.title || '').trim(); it.text = String(it.text || '').trim(); if (!it.detail) delete it.detail; });
    D.busy = true; msg('저장하는 중…'); paint(false);
    adminCall({ action: 'galleryRules', rules: E, reconsent: D.reconsent }).then(function (j) {
      D.busy = false; D.rules = { version: j.version, hash: j.hash, rules: j.rules }; D.edit = null;
      paint(true); msg('판 ' + j.version + '번으로 저장했어요.' + (j.gh === 'ok' ? ' (저장소 rules.json 에도 올렸어요)' : j.gh === 'err' ? ' (저장소 rules.json 에는 못 올렸어요 — 토큰이 만료됐거나 권한이 없을 수 있어요. weather/gallery/TOKEN_RENEW.md 대로 새로 만들어 넣어 주세요)' : ' (GitHub 토큰이 없어서 서버에만 저장했어요)'), j.gh === 'err' ? 'err' : 'ok');
    }, function (e) { D.busy = false; if (e && e.code === 'auth') { D.needPin = true; paint(true); return; } paint(false); msg(friendly(e), 'err'); });
  }

  /* ───── 동작 ───── */
  function onInput(e) {
    if (e.target.id === 'gaReason') { D.reason = e.target.value; return; }
    if (e.target.id === 'gaReco') { D.reconsent = e.target.checked; return; }
    if (e.target.getAttribute && (e.target.getAttribute('data-ed') || e.target.getAttribute('data-lim') || e.target.getAttribute('data-fin'))) readEdit(e);
  }
  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-ga]') : null, a = el ? el.getAttribute('data-ga') : '';
    if (D.menu && a !== 'menu') setMenu(false); // 「더보기」는 어디를 눌러도 접혀요
    if (!el) return;
    if (a === 'close') close();
    else if (a === 'menu') setMenu(!D.menu);
    else if (a === 'reload') { D.rev = ''; msg(''); refresh(true); }
    else if (a === 'gallery') { close(); try { JMGallery.open(); } catch (x) {} } // 에이랩 창은 이 창 아래 층이라 먼저 닫아야 보여요
    else if (a === 'manage') openManage();
    else if (a === 'edit') openManage(D.sel);
    else if (a === 'box') { D.box = el.getAttribute('data-b'); var rb = cur(); if (!rb || boxOf(rb) !== D.box) { var fr = rowsIn(D.box)[0]; pick(fr ? fr.id : ''); } else paintLists(); }
    else if (a === 'tab') { D.tab = el.getAttribute('data-t'); D.rejecting = false; msg(''); if (D.tab === 'rules') { D.edit = null; (D.rules ? Promise.resolve() : loadRules()).then(function () { paint(true); }, function (er) { msg(friendly(er), 'err'); }); } paint(true); }
    else if (a === 'pick') pick(el.getAttribute('data-id'));
    else if (a === 'restart') { var box = D.ov.querySelector('#gaPv'); if (box) box._k = ''; paintPreview(); }
    else if (a === 'piiok') { var rp = cur(); if (!rp) return; var pv = D.pii[rp.id] = !D.pii[rp.id]; (D.human[rp.id] = D.human[rp.id] || {})[PRIV] = pv; msg(''); paintRight(); }
    else if (a === 'img') showImg(+el.getAttribute('data-i'));
    else if (a === 'imgclose') { var lb = D.ov.querySelector('.ga-lb'); if (lb) lb.remove(); }
    else if (a === 'human') { var r = cur(); if (!r) return; var m = D.human[r.id] = D.human[r.id] || {}, id = el.getAttribute('data-i'); m[id] = !m[id]; msg(''); paintRight(); }
    else if (a === 'reject') { D.rejecting = true; msg(''); paintRight(); var ta = D.ov.querySelector('#gaReason'); if (ta) ta.focus(); }
    else if (a === 'rejcancel') { D.rejecting = false; paintRight(); }
    else if (a === 'chip') { D.reason = el.getAttribute('data-t'); paintRight(); }
    else if (a === 'rejsend') act('galleryReject', { reason: (D.reason || '').trim() }, '반려했어요. 올린 선생님이 「내 프로그램」에서 이유를 봐요.', function () { return !(D.reason || '').trim() ? '반려 이유를 적어 주세요.' : ''; });
    else if (a === 'approve') act('galleryApprove', {}, '승인했어요. 에이랩에 전시돼요.', function (r) { return !piiOk(r) ? '「학생 이름·얼굴·연락처가 없는지 확인했어요」를 먼저 눌러 주세요.' : !humanOk(r) ? '「직접 확인했어요」를 모두 눌러 주세요.' : ''; });
    else if (a === 'hide') act('galleryHide', { hide: true }, '전시를 내렸어요(비공개). 「다시 전시하기」를 누르면 돌아와요.');
    else if (a === 'unhide') act('galleryHide', { hide: false }, '다시 전시했어요.');
    else if (a === 'del') { if (!global.confirm('이 프로그램을 삭제할까요?\n저장소에서 파일이 지워지고 갤러리에서도 없어져요.\n(GitHub 기록에는 남아 있어요. 개인정보가 올라간 경우는 선생님과 의논해 주세요.)')) return; act('galleryDelete', {}, '삭제했어요.'); }
    else if (a === 'login') login();
    else if (a === 'edreset') { D.edit = null; paint(true); }
    else if (a === 'edsave') saveRules();
  }
  function pick(id) { D.sel = id; D.rejecting = false; D.reason = ''; D.fold = {}; msg(''); paintLists(); paintRight(); paintPreview(); loadBody(id); }
  function act(action, extra, okMsg, pre) {
    if (D.busy) return;
    var r = cur(); if (!r) return;
    var bad = pre && pre(r); if (bad) { msg(bad, 'err'); return; }
    D.busy = true; msg(action === 'galleryApprove' ? 'GitHub 에 올리는 중… (몇 초 걸려요)' : '처리하는 중…'); paintRight();
    var body = { action: action, id: r.id }; Object.keys(extra).forEach(function (k) { body[k] = extra[k]; });
    adminCall(body).then(function () {
      D.busy = false; D.rejecting = false; D.reason = ''; D.rev = ''; D.fold = {}; D.follow = r.id;
      return refresh(true).then(function () { msg(okMsg, 'ok'); });
    }, function (e) {
      D.busy = false;
      if (e && e.code === 'auth') { D.needPin = true; paint(true); return; }
      if (e && e.code === 'state') { D.rev = ''; refresh(true).then(function () { msg(friendly(e), 'err'); }); return; }
      paintRight(); msg(friendly(e), 'err');
    });
  }
  function login() {
    var p = D.ov.querySelector('#gaPin'), pin = p ? (p.value || '').trim() : '';
    if (!pin) { msg('비밀번호를 넣어 주세요.', 'err'); return; }
    if (!NB() || !NB().login) { msg('메시지함을 아직 불러오지 못했어요.', 'err'); return; }
    msg('확인하는 중…');
    NB().login(pin).then(function () { if (p) p.value = ''; D.needPin = false; msg(''); refresh(true); }, function (e) { if (p) p.value = ''; msg(e && e.code === 'auth' || e && e.code === 'pin' ? '비밀번호가 맞지 않아요.' : friendly(e), 'err'); });
  }

/* ───── 프로그램 고치기(js/gallery-manage.js) — 처음 누를 때 불러와요(입구 파일을 건드리지 않으려고) ───── */
  function sib(rel) { // gallery-admin.js 와 같은 폴더 기준(rel: 'gallery-manage.js' · '../css/gallery-manage.css')
    if (SELF) { var u = new URL(rel, SELF.href); if (!u.search && SELF.searchParams.get('v')) u.searchParams.set('v', SELF.searchParams.get('v')); return u.href; }
    return V(rel.replace(/^\.\.\//, '').replace(/^(?!css\/)/, 'js/'));
  }
  function loadAsset(tag, rel) {
    return new Promise(function (ok, no) {
      var el = document.createElement(tag), url = sib(rel);
      if (tag === 'link') { el.rel = 'stylesheet'; el.href = url; el.id = 'gmCss'; } else el.src = url;
      el.onload = ok; el.onerror = function () { no(new Error(rel)); };
      document.head.appendChild(el);
    });
  }
  var manageP = null;
  function ensureManage() {
    if (global.JMGalleryManage) return Promise.resolve();
    if (manageP) return manageP;
    var core = global.JMGalleryCore ? Promise.resolve() : loadAsset('script', 'gallery-core.js');
    var css = document.getElementById('gmCss') ? Promise.resolve() : loadAsset('link', '../css/gallery-manage.css');
    manageP = core.then(function () { return css; }).then(function () { return loadAsset('script', 'gallery-manage.js'); }).then(null, function (e) { manageP = null; throw e; });
    return manageP;
  }
  function openManage(id) {
    if (!on()) return Promise.resolve();
    return ensureManage().then(function () { JMGalleryManage.open(id); }, function () { msg('프로그램 고치기 화면을 불러오지 못했어요. 인터넷을 확인해 주세요.', 'err'); });
  }

  /* ───── 열기·닫기 ───── */
  function open(tab) {
    if (!on()) return;
    D.tab = tab === 'rules' ? 'rules' : 'wait'; D.shown = true; D.box = ''; D.menu = false; D.msg = ''; D.rejecting = false;
    ensure().hidden = false; ensure().style.zIndex = '60'; paint(true);
    refresh(true).then(function () { if (D.tab === 'rules') paint(true); });
    clearInterval(D.pollT); D.pollT = setInterval(function () { if (D.shown && !D.busy && !document.hidden && D.tab === 'wait' && !D.needPin && !D.rejecting) refresh(false); }, 45000);
  }
  function close() { if (D.ov) D.ov.hidden = true; D.shown = false; clearInterval(D.pollT); D.pollT = 0; if (D.ov) D.ov.innerHTML = ''; D.edit = null; D.body = {}; D.scan = {}; D.bodyBusy = ''; }

  /* ───── 관리 화면(admin.js) 「갤러리」 탭 ───── */
  function tq(s) { return D.tabApi && D.tabApi.el ? D.tabApi.el.querySelector('.adm-ga ' + s) : null; }
  function tabPaint() {
    var root = tq('#gaTabRoot'); if (!root) return;
    var api = !!base(), st = !api ? 'warn' : D.srvErr ? 'warn' : D.loaded ? (D.gh.token ? 'ready' : 'warn') : 'warn';
    var label = !api ? '서버 주소 없음' : D.srvErr ? '서버 확인 필요' : !D.loaded ? '확인 안 됨(「다시 확인」)' : D.gh.token ? '서버·GitHub 토큰 준비됨' : 'GitHub 토큰이 없어요';
    var h = '<div class="gt-srv ' + st + '"><b class="gt-dot"></b><span class="gt-srvt">' + esc(label) + '</span><button type="button" class="adm-btn ghost" data-gt="recheck">다시 확인</button></div>';
    if (D.srvErr) h += '<p class="adm-note small">' + esc(D.srvErr) + '</p>';
    h += '<div class="gt-sec">승인을 기다리는 것 <i style="font-style:normal;color:#E8463B">' + D.wait.length + '건</i></div>';
    h += D.wait.length ? '<ul class="gt-list">' + D.wait.slice(0, 20).map(function (r) { return '<li><b>' + esc(r.title) + '</b><span>' + esc(r.name) + ' · ' + md(r.at) + '</span></li>'; }).join('') + '</ul>' : '<p class="gt-empty">기다리는 프로그램이 없어요.</p>';
    h += '<div class="adm-actions"><button type="button" class="adm-btn main" data-gt="open">확인하고 승인하기</button><button type="button" class="adm-btn" data-gt="manage">✏️ 프로그램 고치기</button><button type="button" class="adm-btn" data-gt="rules">주의사항 고치기</button><button type="button" class="adm-btn ghost" data-gt="gallery"' + (global.JMGallery && JMGallery.open ? '' : ' disabled title="갤러리 창이 아직 없어요"') + '>갤러리 열기</button></div>';
    if (root._h !== h) { root._h = h; root.innerHTML = h; }
  }
  var EXT = {
    id: 'gallery', label: '갤러리', adminOnly: true,
    html: '<div class="adm-ga"><p class="adm-note">선생님들이 올린 프로그램을 확인하고 승인해요. 승인 전에는 아무에게도 안 보여요.</p><div id="gaTabRoot"></div></div>',
    init: function (api) {
      D.tabApi = api;
      api.el.querySelector('.adm-ga').addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-gt]') : null; if (!b) return;
        var a = b.getAttribute('data-gt');
        if (a === 'open') open('wait'); else if (a === 'rules') open('rules'); else if (a === 'manage') openManage();
        else if (a === 'gallery') { try { JMGallery.open(); } catch (x) {} }
        else if (a === 'recheck') { D.rev = ''; refresh(true).then(tabPaint, tabPaint); }
      });
      global.addEventListener('jm-gallery-admin-count', tabPaint);
    },
    show: function () { tabPaint(); refresh(true).then(tabPaint, tabPaint); }
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(EXT);
  try { if (global.NoticeAdmin && NoticeAdmin.syncExt) NoticeAdmin.syncExt(); } catch (e) {}

  /* ───── 처음 ───── */
  function init() {
    global.addEventListener('jm-gallery-manage-closed', function () { if (D.shown && !D.busy && D.tab === 'wait') refresh(true); }); // 고치기 화면에서 바꾼 것을 목록에도
    var id = 'gaCss';
    if (!document.getElementById(id)) { var l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; l.href = V('css/gallery-admin.css'); document.head.appendChild(l); }
    global.addEventListener('jm-admin-mode', function (e) { if (!(e.detail && e.detail.on) && !MOCK) { close(); D.wait = []; D.done = []; emit(); } });
    if (MOCK && Q.get('mockgalleryadmin') !== 'quiet') setTimeout(function () { open(Q.get('mockgalleryadmin') === 'rules' ? 'rules' : 'wait'); }, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  global.JMGalleryAdmin = {
    open: function (tab) { open(tab); }, close: close, peek: peek, chipHtml: chipHtml, chipClick: chipClick, status: function () { return { st: D.st, n: D.wait.length }; }, running: function () { return D.shown; }, count: function () { return D.wait.length; }, refresh: function () { return refresh(true); },
    buildSrcdoc: buildSrcdoc, scanFile: scanFile, sandbox: SANDBOX, csp: CSP, _state: D,
    openManage: openManage, canManage: on, ensureManage: ensureManage,
    _api: { adminCall: adminCall, call: call, on: on, friendly: friendly, V: V }
  };
})(window);
