/*
 * app.js — 「정문 관리자」 앱 본체(홈 · 메시지함 · 설정; 전광판·통계 화면은 panels.js). 서울정문학교 상황판 관리자용 설치형 웹 앱(PWA).
 * ------------------------------------------------------------------------------------------------
 * 서버: 기존 메시지함 웹 앱(config.js suggestBox.msgApiUrl) — 동작 msgLogin · msgAdminPoll · msgAdminAct · msgAdminSend · msgLogout. 서버 코드는 바꾸지 않아요.
 * 에이랩 승인: 기존 승인 창 ../js/gallery-admin.js(JMGalleryAdmin)를 그대로 불러 써요. 올라온 프로그램 미리보기는 그 창의 격리(sandbox) 칸에서만 열려요.
 *   → 이 앱 자체에서는 올라온 HTML 을 실행·삽입하지 않아요. 다른 사이트의 스크립트도 불러오지 않아요.
 * 로그인: shim.js(JMAdminAuth). PIN 은 저장·기록하지 않아요.
 * 화면 상태: 어떤 칸이 열렸는지(보기·거르기·고른 글)는 sessionStorage 에 적고, 접고 펼칠 때는 CSS 폭 규칙만 바뀌어요(쓰던 답장도 글별로 보관).
 * 알림: 푸시 서버가 없어서 앱이 열려 있는 동안 60초마다 확인해요(탭 숫자 · 앱 아이콘 숫자(Badging API) · 알림 줄).
 * 시험: 주소 뒤에 ?mock (시험 서버, 진짜 자료 아님).
 */
(function (g) {
  'use strict';
  var A = g.JMAdminAuth;
  var Q = new URLSearchParams(location.search);
  var SS = 'jm-admin-app.';
  var POLL_MS = 60000, FOCUS_GAP = 20000;
  var $ = function (id) { return document.getElementById(id); };
  function P() { return g.JMAdminApp && g.JMAdminApp.panels; } // 전광판·통계 화면(panels.js)이 등록해요
  var S = { view: 'home', filter: 'unread', sel: null, compose: false, users: {}, msgs: [], rev: '', unread: 0, offline: false, loaded: false, lastPoll: 0, busy: false, err: '',
    seen: readSeen(), drafts: {}, gaLoaded: false, gaErr: '', pollT: 0, first: true, prevUnread: -1, prevGa: -1, installEv: null };

  /* ───── 도우미 ───── */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function when(t) {
    var d = new Date(t), n = new Date();
    if (d.toDateString() === n.toDateString()) return pad(d.getHours()) + ':' + pad(d.getMinutes());
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function full(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dayText() { var d = new Date(); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + '일월화수목금토'.charAt(d.getDay()) + ')'; }
  function lsGet(k) { try { return localStorage.getItem('jm-admin-app.' + k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem('jm-admin-app.' + k); else localStorage.setItem('jm-admin-app.' + k, v); } catch (e) {} }
  function ssGet(k) { try { return sessionStorage.getItem(SS + k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(SS + k, v); } catch (e) {} }
  function readSeen() { try { var o = JSON.parse(lsGet('seen') || '{}'); return { msgT: +o.msgT || 0, ga: Array.isArray(o.ga) ? o.ga.slice(0, 200) : [] }; } catch (e) { return { msgT: 0, ga: [] }; } }
  function saveSeen() { lsSet('seen', JSON.stringify(S.seen)); } // 어디까지 봤는지 숫자·번호만(글 내용은 저장하지 않아요)
  function saveUi() { ssSet('ui', JSON.stringify({ view: S.view, filter: S.filter, sel: S.sel })); }
  function loadUi() {
    try { var o = JSON.parse(ssGet('ui') || 'null'); if (o) { S.view = /^(home|msgs|tk|ctl|lab|st|set)$/.test(o.view) ? o.view : 'home'; S.filter = /^(unread|all|sent|arch)$/.test(o.filter) ? o.filter : 'unread'; S.sel = typeof o.sel === 'string' ? o.sel : null; } } catch (e) {}
  }
  var toastT = 0;
  function toast(t, err) { var el = $('toast'); el.textContent = t; el.className = 'toast' + (err ? ' err' : ''); el.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, err ? 4500 : 2600); }
  function ask(text, yes) {
    var d = $('dlg'); $('dlgTxt').textContent = text; d.hidden = false; $('dlgNo').focus();
    function done(ok) { d.hidden = true; $('dlgYes').onclick = $('dlgNo').onclick = null; if (ok) yes(); }
    $('dlgYes').onclick = function () { done(true); }; $('dlgNo').onclick = function () { done(false); };
  }

  /* ───── 화면 전환 ───── */
  function showLock(msg) {
    $('main').hidden = true; $('lock').hidden = false; $('pin').value = ''; $('lockMsg').textContent = msg || ''; $('lockMsg').className = 'lock-msg';
    $('rem').checked = false; $('lockGo').disabled = false;
    var mh = $('mockHint');
    if (A.mock) { mh.hidden = false; mh.textContent = '시험 모드(?mock)예요.'; A.prime().then(function () { seedMock(); mh.textContent = '시험 모드(?mock)예요. 시험용 PIN: ' + A.mockPin(); }); } else mh.hidden = true;
    setTimeout(function () { try { $('pin').focus(); } catch (e) {} }, 60);
    stopPoll(); clearBadge();
  }
  function showMain() {
    $('lock').hidden = true; $('main').hidden = false;
    setView(S.view, true); renderAll();
  }
  function setView(v, quiet) {
    S.view = v; saveUi();
    ['home', 'msgs', 'tk', 'ctl', 'lab', 'st', 'set'].forEach(function (k) { $('v-' + k).hidden = k !== v; });
    var tabs = document.querySelectorAll('.tab[data-v]');
    for (var i = 0; i < tabs.length; i++) { var on = tabs[i].getAttribute('data-v') === v; tabs[i].classList.toggle('on', on); if (on) tabs[i].setAttribute('aria-current', 'page'); else tabs[i].removeAttribute('aria-current'); }
    $('topTtl').textContent = v === 'msgs' ? '메시지함' : v === 'tk' ? '전광판' : v === 'ctl' ? '상황판 원격' : v === 'lab' ? '에이랩 관리' : v === 'st' ? '통계' : v === 'set' ? '설정' : '정문 관리자';
    if (v === 'msgs') { markMsgSeen(); renderMsgs(); }
    if (v === 'set') renderSet();
    if (v === 'home') renderHome();
    if (P() && P()[v] && P()[v].show) P()[v].show();
    if (!quiet && history.pushState && v !== 'home') { /* 안드로이드 뒤로가기: 홈으로 */ }
  }
  function renderAll() { renderHome(); renderMsgs(); renderSet(); badges(); }

  /* ───── 에이랩(기존 승인 창) ───── */
  var gaP = null;
  function loadGa() {
    if (gaP) return gaP;
    if (A.mock) { try { var u = new URL(location.href); if (!u.searchParams.has('mockgalleryadmin')) { u.searchParams.set('mockgalleryadmin', 'quiet'); history.replaceState(null, '', u.toString()); } } catch (e) {} }
    function add(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('load')); }; document.head.appendChild(s); }); }
    gaP = (A.mock ? add('../js/gallery-admin-mock.js') : Promise.resolve()).then(function () { return add('../js/gallery-admin.js'); }).then(function () {
      S.gaLoaded = true; S.gaErr = '';
      g.addEventListener('jm-gallery-admin-count', function () { onGaCount(); });
      var ov = $('gaOv'); watchGaClose();
      try { JMGalleryAdmin.peek(true); } catch (e) {}
    }, function () { gaP = null; S.gaErr = '에이랩 승인 창을 불러오지 못했어요.'; renderHome(); });
    return gaP;
  }
  function gaState() {
    if (!S.gaLoaded || !g.JMGalleryAdmin) return { st: S.gaErr ? 'err' : 'load', n: 0, needPin: false };
    var s = JMGalleryAdmin.status(), D = JMGalleryAdmin._state || {};
    return { st: s.st, n: s.n, needPin: !!D.needPin, ids: (D.wait || []).map(function (r) { return r.id; }) };
  }
  function onGaCount() {
    var s = gaState();
    if (s.needPin && !A.mock) { /* 서버가 열쇠를 거절 */ }
    if (s.st === 'ok') { if (S.prevGa >= 0 && s.n > S.prevGa) notifyNew('에이랩 승인 대기가 ' + s.n + '건이에요'); S.prevGa = s.n; }
    renderHome(); badges();
  }
  function openGa() {
    if (!S.gaLoaded) { loadGa().then(function () { if (S.gaLoaded) openGa(); }); toast('승인 창을 불러오는 중…'); return; }
    var s = gaState(); S.seen.ga = (s.ids || []).slice(0, 200); saveSeen();
    try { history.pushState({ ga: 1 }, ''); S.gaPushed = true; } catch (e) {}
    JMGalleryAdmin.open('wait'); renderHome(); badges();
  }
  function openRules() {
    if (!S.gaLoaded) { loadGa().then(function () { if (S.gaLoaded) openRules(); }); return; }
    try { history.pushState({ ga: 1 }, ''); S.gaPushed = true; } catch (e) {}
    JMGalleryAdmin.open('rules');
  }
  var gaObs = null;
  function watchGaClose() { // 승인 창이 ✕ 로 닫히면 쌓아 둔 「뒤로가기」 한 칸도 정리하고 건수를 새로 봐요
    var t = setInterval(function () {
      var ov = $('gaOv'); if (!ov) return; clearInterval(t);
      gaObs = new MutationObserver(function () { if (ov.hidden && S.gaPushed) { S.gaPushed = false; try { history.back(); } catch (e) {} setTimeout(function () { try { JMGalleryAdmin.peek(true); } catch (e) {} renderHome(); badges(); }, 120); } });
      gaObs.observe(ov, { attributes: true, attributeFilter: ['hidden'] });
    }, 300);
  }

  // 좁은 화면: 목록에서 프로그램을 누르면 미리보기·점검 결과 쪽으로 내려가 줘요
  document.addEventListener('click', function (e) {
    var q = e.target.closest ? e.target.closest('.ga-qi') : null;
    if (q && g.matchMedia && matchMedia('(max-width: 699px)').matches) setTimeout(function () { var pv = document.getElementById('gaPv'); if (pv && pv.scrollIntoView) pv.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 120); // ← 새로 그린 뒤에
  });

  /* ───── 메시지 서버 ───── */
  function newInCount() { var n = 0; S.msgs.forEach(function (m) { if (m.dir === 'in' && !m.aRead && !m.arch && m.t > S.seen.msgT) n++; }); return n; }
  function applyPoll(j) {
    S.offline = false; S.err = '';
    if (j.same) { S.rev = j.rev || S.rev; S.loaded = true; return false; }
    S.users = j.users || {}; S.msgs = j.msgs || []; S.rev = j.rev; S.unread = j.unread || 0; S.loaded = true;
    return true;
  }
  function pollMsgs(force) {
    if (!A.loggedIn()) return Promise.resolve();
    return A.api({ action: 'msgAdminPoll', rev: force ? '' : S.rev }).then(function (j) {
      var ch = applyPoll(j); S.lastPoll = Date.now();
      if (S.prevUnread >= 0 && S.unread > S.prevUnread) notifyNew('새 메시지 ' + (S.unread - S.prevUnread) + '건이 왔어요');
      S.prevUnread = S.unread;
      if (ch || force) { renderHome(); if (S.view === 'msgs') { markMsgSeenIf(); renderMsgs(); } badges(); }
      setNet();
    }, function (e) {
      if (e && e.code === 'auth') { lockOut('로그인이 풀렸어요. 비밀번호를 다시 넣어 주세요.'); return; }
      S.offline = true; S.err = A.friendly(e); setNet(); renderHome();
    });
  }
  function refreshAll(manual) {
    if (!A.loggedIn() || S.busy) return Promise.resolve();
    S.busy = true; var b = $('btnRefresh'); b.classList.add('spin');
    var gaP2 = S.gaLoaded ? Promise.resolve(JMGalleryAdmin.peek(true)).catch(function () {}) : loadGa();
    var pj = P() && P().refresh ? P().refresh(!!manual) : Promise.resolve();
    return Promise.all([pollMsgs(true), gaP2, pj]).then(function () {
      S.busy = false; b.classList.remove('spin'); S.first = false;
      if (manual && !S.offline) toast('새로 확인했어요');
      var s = gaState(); if (s.needPin) lockOut('로그인이 풀렸어요. 비밀번호를 다시 넣어 주세요.');
    });
  }
  function setNet() {
    var n = $('netBar');
    if (!navigator.onLine) { n.hidden = false; n.textContent = '인터넷이 안 돼요. 마지막으로 받은 자료를 보여 줘요.'; }
    else if (S.offline) { n.hidden = false; n.textContent = '서버에 연결하지 못했어요. ' + (S.err || '') ; }
    else n.hidden = true;
  }
  function lockOut(msg) { if (P() && P().reset) P().reset(); stopPoll(); S.msgs = []; S.users = {}; S.rev = ''; S.unread = 0; S.prevUnread = -1; S.prevGa = -1; S.loaded = false; try { if (g.JMGalleryAdmin) { JMGalleryAdmin.close(); } } catch (e) {} showLock(msg); }

  /* ───── 새로 온 것 알림(앱이 열려 있을 때) ───── */
  function notifyNew(text) { toast('🔔 ' + text); try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) {} }
  function totalBadge() { var s = gaState(); return S.unread + (s.n || 0); }
  function badges() {
    var s = gaState(), m = S.unread, ga = s.n || 0;
    var bm = $('bdgMsg'), bg = $('bdgGa');
    bm.hidden = !m; bm.textContent = m > 99 ? '99+' : m; bg.hidden = !ga; bg.textContent = ga > 99 ? '99+' : ga;
    var t = m + ga;
    document.title = (t ? '(' + t + ') ' : '') + '정문 관리자';
    try { if (t > 0 && navigator.setAppBadge) navigator.setAppBadge(t).catch(function () {}); else if (navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {}); } catch (e) {}
  }
  function clearBadge() { document.title = '정문 관리자'; try { if (navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {}); } catch (e) {} }

  /* ───── 홈 ───── */
  function renderHome() {
    var el = $('homeScroll'); if (!el || $('main').hidden) return;
    var s = gaState(), n = s.n || 0, gaNew = 0;
    (s.ids || []).forEach(function (id) { if (S.seen.ga.indexOf(id) < 0) gaNew++; });
    var gcls, gl, gn, gs;
    if (s.st === 'err') { gcls = 'err'; gl = '에이랩 승인 대기를 확인하지 못했어요'; gn = '!'; gs = (S.gaErr || '눌러서 다시 확인해요'); }
    else if (s.st === 'load' || s.st === 'idle') { gcls = 'zero'; gl = '에이랩 승인 확인 중…'; gn = '…'; gs = '잠깐만 기다려 주세요'; }
    else if (n > 0) { gcls = 'hot'; gl = '🔔 에이랩 승인 대기'; gn = n + '<small>건</small>'; gs = '눌러서 검토하고 승인해요'; }
    else { gcls = 'zero'; gl = '에이랩 승인 대기'; gn = '0<small>건</small>'; gs = '기다리는 프로그램이 없어요 · 눌러서 열기'; }
    var un = S.unread, mn = newInCount();
    var mcls = un > 0 ? '' : 'zero';
    var recent = S.msgs.filter(function (m) { return m.dir === 'in' && !m.arch; }).sort(function (a, b) { return b.t - a.t; }).slice(0, 3);
    var h = '<div class="greet">' + esc(dayText()) + ' · 안녕하세요, 선생님</div><div class="cards">' +
      '<button type="button" class="bigcard ga ' + gcls + '" data-act="ga" aria-label="에이랩 승인 대기 ' + (n || 0) + '건 열기">' + (gaNew > 0 && s.st === 'ok' ? '<i class="newpill">새로 ' + gaNew + '</i>' : '') + '<span class="bc-l">' + gl + '</span><span class="bc-n">' + gn + '</span><span class="bc-s">' + esc(gs) + '</span></button>' +
      '<button type="button" class="bigcard msg ' + mcls + '" data-act="go" data-v="msgs" aria-label="안 읽은 메시지 ' + un + '건 열기">' + (mn > 0 ? '<i class="newpill">새로 ' + mn + '</i>' : '') + '<span class="bc-l">💬 안 읽은 메시지</span><span class="bc-n">' + (S.loaded ? un : '…') + '<small>건</small></span><span class="bc-s">' + (S.offline && !S.loaded ? esc(S.err) : un > 0 ? '눌러서 읽고 답장해요' : '모두 읽었어요 · 눌러서 열기') + '</span></button></div>';
    if (P() && P().homeHtml) h += P().homeHtml();
    h += '<div class="sec">최근 메시지<button type="button" class="more" data-act="go" data-v="msgs">모두 보기 ›</button></div>';
    if (!S.loaded) h += '<div class="empty">' + (S.offline ? esc(S.err) : '불러오는 중…') + '</div>';
    else if (!recent.length) h += '<div class="empty">받은 메시지가 없어요.</div>';
    else h += recent.map(function (m) { return itemHtml(m, 'home'); }).join('');
    h += '<div class="quick">' + (!standaloneNow() && (S.installEv || !S.installed) ? '<button type="button" class="btn' + (S.installEv ? ' org' : '') + '" data-act="install">📲 앱 설치</button>' : '') + '<button type="button" class="btn" data-act="rules">📋 주의사항 고치기</button><a class="btn" href="../" style="text-decoration:none">🖥️ 상황판 열기</a></div><div class="pad-b"></div>';
    if (el._h !== h) { var top = el.scrollTop; el._h = h; el.innerHTML = h; el.scrollTop = top; }
  }

  /* ───── 메시지 ───── */
  var FILTERS = [['unread', '안 읽음'], ['all', '전체'], ['sent', '보낸 글'], ['arch', '보관']];
  function userName(uid) { if (uid === '*') return '전체 공지'; var u = S.users[uid]; return u ? u.name : '(알 수 없음)'; }
  function visible(m) {
    var f = S.filter;
    if (f === 'arch') return !!m.arch;
    if (m.arch) return false;
    if (f === 'unread') return m.dir === 'in' && !m.aRead;
    if (f === 'sent') return m.dir === 'out';
    return true;
  }
  function counts() { var c = { unread: 0, all: 0, sent: 0, arch: 0 }; S.msgs.forEach(function (m) { if (m.arch) c.arch++; else { c.all++; if (m.dir === 'in' && !m.aRead) c.unread++; if (m.dir === 'out') c.sent++; } }); return c; }
  function itemHtml(m, where) {
    var unread = m.dir === 'in' && !m.aRead, name = m.dir === 'out' ? '→ ' + userName(m.uid) : userName(m.uid);
    var tag = m.dir === 'in' ? (m.ack ? '<i class="tag">확인</i>' : '') : (m.bc ? '<i class="tag">공지</i>' : (m.uRead ? '<i class="tag">읽음</i>' : ''));
    return '<button type="button" class="mi' + (unread ? ' unread' : '') + (where === 'list' && S.sel === m.id ? ' sel' : '') + '" role="listitem" data-act="open" data-id="' + esc(m.id) + '">' + (unread ? '<i class="dot" aria-label="안 읽음"></i>' : '') +
      '<b>' + esc(name) + tag + '</b><span class="t">' + esc(when(m.t)) + '</span><span class="s">' + esc(String(m.text).replace(/\n/g, ' ').slice(0, 80)) + '</span></button>';
  }
  function msgById(id) { for (var i = 0; i < S.msgs.length; i++) if (S.msgs[i].id === id) return S.msgs[i]; return null; }
  function paneUpdate() { $('msgWrap').setAttribute('data-pane', (S.sel || S.compose) ? 'detail' : 'list'); }
  function renderMsgs() {
    if ($('main').hidden) return;
    var c = counts();
    var ch = FILTERS.map(function (f) { return '<button type="button" role="tab" class="chip' + (S.filter === f[0] ? ' on' : '') + '" aria-selected="' + (S.filter === f[0]) + '" data-act="filter" data-f="' + f[0] + '">' + f[1] + (c[f[0]] ? ' <i>' + c[f[0]] + '</i>' : '') + '</button>'; }).join('');
    var chEl = $('mChips'); if (chEl._h !== ch) { chEl._h = ch; chEl.innerHTML = ch; }
    var rows = S.msgs.filter(visible).sort(function (a, b) { return b.t - a.t; });
    var lh = !S.loaded ? '<div class="empty">' + (S.offline ? esc(S.err) : '불러오는 중…') + '</div>' : rows.length ? rows.map(function (m) { return itemHtml(m, 'list'); }).join('') : '<div class="empty">' + (S.filter === 'unread' ? '안 읽은 글이 없어요 👍' : '글이 없어요.') + '</div>';
    lh += '<div class="pad-b"></div>';
    var l = $('mList'); if (l._h !== lh) { var top = l.scrollTop; l._h = lh; l.innerHTML = lh; l.scrollTop = top; }
    renderDetail(); paneUpdate();
  }
  var detKey = '';
  function renderDetail() {
    var box = $('mDetail');
    if (S.compose) {
      if (detKey !== 'compose') { detKey = 'compose'; box.innerHTML = composeHtml(); var ta = box.querySelector('textarea'); if (ta) ta.value = S.drafts._new || ''; }
      fillTo(); return;
    }
    var m = S.sel && msgById(S.sel);
    if (!m) {
      if (S.sel && S.loaded) { S.sel = null; saveUi(); }
      if (detKey !== 'none') { detKey = 'none'; box.innerHTML = '<div class="nodetail"><img src="../img/mascot/mascot_idle.png" alt="">왼쪽에서 글을 눌러 열어 보세요.</div>'; }
      return;
    }
    if (detKey !== 'm:' + m.id) {
      detKey = 'm:' + m.id;
      box.innerHTML = '<div class="dhead" id="dHead"></div><div class="dacts" id="dActs"></div><div class="thread" id="dThread" aria-live="polite"></div>' +
        '<div class="reply"><textarea id="dReply" maxlength="1000" rows="3" placeholder="답장을 써요" aria-label="답장"></textarea><div class="row"><span class="note" id="dNote" role="status"></span><button type="button" class="btn main" data-act="reply">답장 보내기 ✉️</button></div></div>';
      var ta2 = box.querySelector('#dReply'); ta2.value = S.drafts[m.id] || '';
      box._first = true;
    }
    var u = m.uid, isIn = m.dir === 'in', who = userName(u);
    $('dHead').innerHTML = '<button type="button" class="btn sm back" data-act="back" aria-label="목록으로">‹ 목록</button><b class="dwho">' + esc(who) + (S.users[u] ? '<small>' + (S.users[u].kind === 'class' ? '우리 반' : '선생님') + '</small>' : '') + '</b><span class="dwhen">' + esc(full(m.t)) + '</span>';
    var b = '';
    if (isIn) b += '<button type="button" class="btn sm ' + (m.ack ? '' : 'main') + '" data-act="ack"' + (m.ack ? ' disabled' : '') + '>' + (m.ack ? '✅ 확인함' : '✅ 확인') + '</button><button type="button" class="btn sm" data-act="unread">안 읽음으로</button>';
    b += m.arch ? '<button type="button" class="btn sm" data-act="unarch">보관 해제</button><button type="button" class="btn sm danger" data-act="del">삭제</button>' : '<button type="button" class="btn sm" data-act="arch">📥 보관(숨김)</button>';
    $('dActs').innerHTML = b;
    var th = $('dThread'), near = th.scrollHeight - th.scrollTop - th.clientHeight < 80, first = box._first; box._first = false;
    var conv = S.msgs.filter(function (x) { return (x.uid === u && !x.arch === !m.arch) || x.id === m.id; }).sort(function (a, b2) { return a.t - b2.t; });
    var th2 = conv.map(function (x) { return '<div class="bub ' + (x.dir === 'out' ? 'me' : 'them') + (x.id === m.id ? ' cur' : '') + '">' + esc(x.text) + '<small>' + (x.bc ? '전체 공지 · ' : '') + esc(when(x.t)) + '</small></div>'; }).join('');
    if (th._h !== th2) { th._h = th2; th.innerHTML = th2; }
    if (first || near) th.scrollTop = th.scrollHeight;
  }
  function composeHtml() {
    return '<div class="dhead"><button type="button" class="btn sm back" data-act="back">‹ 목록</button><b class="dwho">새 메시지 보내기</b><button type="button" class="btn sm" data-act="cancelCompose">닫기</button></div>' +
      '<div style="flex:1;min-height:0"></div><div class="reply"><label for="dTo" style="font-family:var(--head)">받는 사람</label><select id="dTo" aria-label="받는 사람"></select>' +
      '<textarea id="dNew" maxlength="1000" rows="4" placeholder="보낼 말을 써요" aria-label="보낼 말"></textarea><div class="row"><span class="note" id="dNote" role="status"></span><button type="button" class="btn main" data-act="sendNew">보내기 ✉️</button></div></div>';
  }
  function fillTo() {
    var sel = $('dTo'); if (!sel) return;
    var cur = sel.value || S.drafts._to || '*';
    var opts = '<option value="*">전체 공지(모두에게)</option>' + Object.keys(S.users).sort(function (a, b) { return String(S.users[a].name).localeCompare(S.users[b].name, 'ko'); }).map(function (k) { return '<option value="' + esc(k) + '">' + esc(S.users[k].name) + '</option>'; }).join('');
    if (sel._h !== opts) { sel._h = opts; sel.innerHTML = opts; }
    sel.value = cur; var ta = $('dNew'); if (ta && !ta._init) { ta._init = 1; ta.value = S.drafts._new || ''; }
  }
  function note(t, kind) { var n = $('dNote'); if (n) { n.textContent = t || ''; n.className = 'note' + (kind ? ' ' + kind : ''); } }
  function markMsgSeen() { var mx = S.seen.msgT; S.msgs.forEach(function (m) { if (m.dir === 'in' && m.t > mx) mx = m.t; }); if (mx !== S.seen.msgT) { S.seen.msgT = mx; saveSeen(); } }
  function markMsgSeenIf() { if (S.view === 'msgs' && !document.hidden) markMsgSeen(); }
  function adm(op, ids) { return A.api({ action: 'msgAdminAct', op: op, ids: ids }).then(function () { return pollMsgs(true); }); }
  function fail(e) { if (e && e.code === 'auth') { lockOut('로그인이 풀렸어요. 비밀번호를 다시 넣어 주세요.'); return; } toast(A.friendly(e), true); }
  function patchLocal(id, f) { var m = msgById(id); if (m) { f(m); S.unread = S.msgs.filter(function (x) { return x.dir === 'in' && !x.aRead && !x.arch; }).length; renderMsgs(); renderHome(); badges(); } }

  var ACT = {
    go: function (el) { setView(el.getAttribute('data-v')); },
    ga: function () { openGa(); },
    rules: function () { openRules(); },
    refresh: function () { refreshAll(true); },
    lock: function () { ask('이 기기에서 로그아웃하고 잠글까요? 다음에는 PIN을 다시 넣어야 해요.', function () { A.logout(); lockOut('잠갔어요.'); }); },
    filter: function (el) { S.filter = el.getAttribute('data-f'); S.compose = false; saveUi(); renderMsgs(); },
    compose: function () { S.compose = true; S.sel = null; detKey = ''; saveUi(); pushDetail(); renderMsgs(); },
    cancelCompose: function () { S.drafts._new = ($('dNew') || {}).value || S.drafts._new || ''; S.compose = false; detKey = ''; renderMsgs(); },
    back: function () { if (S.compose) S.drafts._new = ($('dNew') || {}).value || ''; S.sel = null; S.compose = false; detKey = ''; saveUi(); renderMsgs(); },
    open: function (el) {
      var id = el.getAttribute('data-id'), m = msgById(id); if (!m) return;
      if (S.view !== 'msgs') setView('msgs');
      S.sel = id; S.compose = false; detKey = ''; saveUi(); pushDetail();
      if (m.dir === 'in' && !m.aRead) { patchLocal(id, function (x) { x.aRead = Date.now(); }); A.api({ action: 'msgAdminAct', op: 'read', ids: [id] }).then(function (j) { S.rev = j.rev || S.rev; }).catch(function () {}); }
      else renderMsgs();
    },
    ack: function () { var id = S.sel; if (!id) return; patchLocal(id, function (x) { x.ack = Date.now(); x.aRead = x.aRead || Date.now(); }); adm('ack', [id]).catch(fail); },
    unread: function () { var id = S.sel; if (!id) return; patchLocal(id, function (x) { x.aRead = 0; }); ACT.back(); adm('unread', [id]).catch(fail); },
    arch: function () { var id = S.sel; if (!id) return; patchLocal(id, function (x) { x.arch = 1; }); ACT.back(); adm('archive', [id]).catch(fail); toast('보관했어요(숨김)'); },
    unarch: function () { var id = S.sel; if (!id) return; patchLocal(id, function (x) { x.arch = 0; }); ACT.back(); adm('unarchive', [id]).catch(fail); },
    del: function () { var id = S.sel; if (!id) return; ask('이 글을 완전히 지울까요? (시트에서도 숨겨져요)', function () { S.msgs = S.msgs.filter(function (x) { return x.id !== id; }); ACT.back(); adm('delete', [id]).catch(fail); }); },
    reply: function (el) {
      var m = msgById(S.sel), ta = $('dReply'), text = (ta.value || '').trim();
      if (!m) return; if (!text) { note('답장을 써 주세요.', 'err'); ta.focus(); return; }
      el.disabled = true; note('보내는 중…');
      A.api({ action: 'msgAdminSend', to: m.uid, text: text, re: m.dir === 'in' ? m.id : '' }).then(function () { ta.value = ''; delete S.drafts[m.id]; el.disabled = false; note('보냈어요.', 'ok'); return pollMsgs(true); })
        .catch(function (e) { el.disabled = false; if (e && e.code === 'auth') return fail(e); note(A.friendly(e), 'err'); });
    },
    sendNew: function (el) {
      var to = $('dTo').value, ta = $('dNew'), text = (ta.value || '').trim();
      if (!text) { note('보낼 말을 써 주세요.', 'err'); ta.focus(); return; }
      el.disabled = true; note('보내는 중…');
      A.api({ action: 'msgAdminSend', to: to, text: text }).then(function (j) { delete S.drafts._new; S.compose = false; detKey = ''; S.filter = 'sent'; S.sel = j.id; saveUi(); return pollMsgs(true); })
        .catch(function (e) { el.disabled = false; if (e && e.code === 'auth') return fail(e); note(A.friendly(e), 'err'); });
    },
    textSize: function (el) { var big = el.getAttribute('data-s') === 'big'; document.documentElement.classList.toggle('big', big); lsSet('big', big ? '1' : null); renderSet(); },
    install: function () {
      var ev = S.installEv;
      if (!ev) { setView('set'); setTimeout(function () { var c = $('setInstall'); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 80); return; }
      ev.prompt(); ev.userChoice.then(function (r) { if (r && r.outcome === 'accepted') { S.installed = true; toast('설치했어요. 홈 화면에서 열어요 📲'); } }).finally(function () { S.installEv = null; renderSet(); renderHome(); });
    }
  };
  function pushDetail() { try { history.pushState({ d: 1 }, ''); } catch (e) {} } // 안드로이드 「뒤로」 = 목록으로

  /* ───── 설정 ───── */
  function renderSet() {
    var el = $('setScroll'); if (!el || $('main').hidden) return;
    var big = document.documentElement.classList.contains('big');
    var exp = A.expires() ? new Date(A.expires()) : null;
    var standalone = (g.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
    var h = '<div class="set-wrap">' +
      '<div class="card set-card"><h2>로그인</h2><div class="kv"><span>상태</span><b>' + (A.loggedIn() ? '로그인됨' : '잠김') + '</b></div><div class="kv"><span>이 기기에서 기억</span><b>' + (A.remembered() ? '켜짐' : '꺼짐(앱을 닫으면 잠겨요)') + '</b></div>' +
      (exp ? '<div class="kv"><span>로그인 만료</span><b>' + esc(full(exp.getTime()).slice(0, 10)) + '</b></div>' : '') +
      '<p>비밀번호(PIN)는 이 기기에 저장하지 않아요. 서버가 준 로그인 열쇠만 쓰고, 잠그면 지워요.</p><button type="button" class="btn danger" data-act="lock">🔒 잠그기(로그아웃)</button></div>' +
      '<div class="card set-card"><h2>글자 크기</h2><div class="seg" role="group" aria-label="글자 크기"><button type="button" data-act="textSize" data-s="normal" class="' + (big ? '' : 'on') + '">보통</button><button type="button" data-act="textSize" data-s="big" class="' + (big ? 'on' : '') + '">크게</button></div></div>' +
      '<div class="card set-card"><h2>서버</h2><div class="kv"><span>연결</span><b>' + (S.offline || !navigator.onLine ? '안 됨' : S.loaded ? '정상' : '확인 중') + '</b></div><div class="kv"><span>마지막 확인</span><b>' + (S.lastPoll ? esc(when(S.lastPoll)) : '-') + '</b></div>' +
      '<p>알림은 앱이 열려 있는 동안 1분마다 확인해서 숫자로 알려 줘요. (진짜 푸시 알림은 서버가 없어서 안 돼요.)</p><button type="button" class="btn" data-act="refresh">↻ 지금 새로 확인</button></div>' +
      (P() && P().setHtml ? P().setHtml() : '') +
      '<div class="card set-card" id="setInstall"><h2>📲 앱으로 설치</h2>' + installHtml(standalone) + '</div>' +
      '<div class="card set-card"><h2>정보</h2><div class="kv"><span>앱 판</span><b>' + esc(g.APP_V || '') + '</b></div><p>서울정문학교 상황판 관리자 · 정이와 무니가 함께해요 🐰🐰</p></div></div><div class="pad-b"></div>';
    if (el._h !== h) { var top = el.scrollTop; el._h = h; el.innerHTML = h; el.scrollTop = top; }
  }

  // 앱 설치: 크롬이 설치 신호(beforeinstallprompt)를 주면 단추, 이미 설치됐거나 신호가 없으면 크롬 메뉴 안내
  function installHtml(standalone) {
    if (standalone) return '<p>이미 앱으로 열려 있어요. 👍 홈 화면의 「정문 관리자」 아이콘으로 열면 돼요.</p>';
    if (S.installEv) return '<p>홈 화면에 아이콘이 생기고, 주소창 없이 앱처럼 열려요.</p><button type="button" class="btn main big" data-act="install">📲 홈 화면에 앱 설치</button>';
    return '<p>' + (S.installed ? '설치했어요. 홈 화면의 「정문 관리자」 아이콘으로 열어요.' : '이 브라우저는 설치 단추를 주지 않았어요(이미 설치했거나 크롬이 아닐 수 있어요). 이렇게 해요:') + '</p>' +
      '<ol class="steps"><li>크롬으로 이 주소를 열어요.</li><li>오른쪽 위 <b>⋮</b> 메뉴를 눌러요.</li><li><b>「홈 화면에 추가」</b>(또는 「앱 설치」)를 눌러요.</li></ol>';
  }
  function standaloneNow() { return (g.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone; }

  /* ───── 이벤트 ───── */
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null; if (!el) return;
    var fn = ACT[el.getAttribute('data-act')]; if (fn) { fn(el, e); }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'dReply' && S.sel) S.drafts[S.sel] = t.value;
    else if (t.id === 'dNew') S.drafts._new = t.value;
  });
  document.addEventListener('change', function (e) { if (e.target.id === 'dTo') S.drafts._to = e.target.value; });
  $('lockForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var pin = $('pin').value, rem = $('rem').checked, msg = $('lockMsg');
    if (!String(pin).trim()) { msg.className = 'lock-msg'; msg.textContent = '비밀번호를 넣어 주세요.'; return; }
    $('lockGo').disabled = true; msg.className = 'lock-msg ok'; msg.textContent = '확인하는 중…';
    A.login(pin, rem).then(function () {
      $('pin').value = ''; pin = ''; S.first = true; showMain(); startPoll(); refreshAll(false);
    }, function (er) { $('pin').value = ''; pin = ''; $('lockGo').disabled = false; msg.className = 'lock-msg'; msg.textContent = A.friendly(er); try { $('pin').focus(); } catch (x) {} });
  });
  // 뒤로가기(안드로이드): 승인 창 → 닫기, 메시지 상세 → 목록, 다른 화면 → 홈
  g.addEventListener('popstate', function () {
    try { if (g.JMGalleryAdmin && JMGalleryAdmin.running()) { S.gaPushed = false; JMGalleryAdmin.close(); setTimeout(function () { try { JMGalleryAdmin.peek(true); } catch (e) {} renderHome(); badges(); }, 120); return; } } catch (e) {}
    if ($('main').hidden) return;
    if (P() && P().back && P().back()) return;
    if (S.view === 'msgs' && (S.sel || S.compose)) { S.sel = null; S.compose = false; detKey = ''; saveUi(); renderMsgs(); return; }
  });
  g.addEventListener('online', function () { setNet(); refreshAll(false); });
  g.addEventListener('offline', setNet);
  g.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); S.installEv = e; renderSet(); renderHome(); });
  g.addEventListener('appinstalled', function () { S.installEv = null; S.installed = true; renderSet(); renderHome(); });
  g.addEventListener('jm-admin-auth', function (e) { if (e.detail && !e.detail.on && !$('main').hidden) { /* 서버가 열쇠를 거절했을 때 shim 이 알려 줘요 */ lockOut('로그인이 풀렸어요. 비밀번호를 다시 넣어 주세요.'); } });

  /* ───── 주기적 확인 ───── */
  function startPoll() { stopPoll(); S.pollT = setInterval(function () { if (document.hidden || !A.loggedIn()) return; pollMsgs(false); try { if (S.gaLoaded) JMGalleryAdmin.peek(false); } catch (e) {} }, POLL_MS); }
  function stopPoll() { clearInterval(S.pollT); S.pollT = 0; }
  function onVisible() { if (!document.hidden && A.loggedIn() && Date.now() - S.lastPoll > FOCUS_GAP) refreshAll(false); }
  document.addEventListener('visibilitychange', onVisible); g.addEventListener('focus', onVisible);

  /* ───── 당겨서 새로고침 ───── */
  (function ptr() {
    var startY = 0, zone = null, pulled = 0, active = false, bar = $('ptr'), txt = $('ptrTxt'), TH = 78;
    document.addEventListener('touchstart', function (e) {
      var z = e.target.closest ? e.target.closest('.ptr-zone') : null;
      if (!z || e.touches.length !== 1 || z.scrollTop > 0) { zone = null; return; }
      zone = z; startY = e.touches[0].clientY; pulled = 0; active = false;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!zone) return;
      var dy = e.touches[0].clientY - startY;
      if (dy > 10 && zone.scrollTop <= 0) { active = true; pulled = dy; bar.classList.add('pull'); txt.textContent = dy > TH ? '↑ 놓으면 새로고침' : '↓ 당겨서 새로고침'; }
      else if (dy <= 0 && active) { active = false; bar.classList.remove('pull'); }
    }, { passive: true });
    function end() {
      if (active && pulled > TH) { txt.textContent = '새로 확인하는 중…'; refreshAll(true).then(function () { bar.classList.remove('pull'); }); }
      else bar.classList.remove('pull');
      zone = null; active = false;
    }
    document.addEventListener('touchend', end, { passive: true }); document.addEventListener('touchcancel', end, { passive: true });
  })();

  /* ───── 시험 자료(?mock 일 때만, 시험 서버 안에만 들어가요) ───── */
  var seeded = false;
  function seedMock() {
    if (seeded || !g.JMMsgMock) return; seeded = true;
    try { if (localStorage.getItem('jm-weather.mockmsg.db')) return; } catch (e) {} // 이미 시험 자료가 있으면 또 넣지 않아요
    var M = JMMsgMock, tk = function (c) { return (c + 'abcdefghijklmnopqrstuvwxyz0123456789').slice(0, 30).toLowerCase().replace(/[^a-z0-9]/g, 'a'); };
    var data = [['초6-1', 'class', ['11월 체험학습 신청서는 어디서 내나요?', '그리고 제출 기한도 알려 주세요.']], ['교과 음악', 'staff', ['핸드벨 앱이 태블릿에서 소리가 안 나요. 확인 부탁드려요.']], ['초5-2', 'class', ['상황판 날씨 글씨가 너무 작아 보여요.']]];
    var p = Promise.resolve();
    data.forEach(function (d, i) { var token = tk('mock' + i + 'x' + i); p = p.then(function () { return M.call({ action: 'msgHello', token: token, name: d[0], kind: d[1] }); }).then(function () { return d[2].reduce(function (q, text) { return q.then(function () { return M.call({ action: 'msgSend', token: token, text: text }); }); }, Promise.resolve()); }); });
  }

  /* ───── 시작 ───── */
  function boot() {
    if (lsGet('big') === '1') document.documentElement.classList.add('big');
    loadUi();
    var go = Q.get('go'); if (go === 'msgs') S.view = 'msgs'; else if (/^(tk|st|ctl|lab|set)$/.test(go || '')) S.view = go; else if (go === 'ga') S.view = 'home';
    if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (reg) {
        reg.addEventListener('updatefound', function () { var w = reg.installing; if (w) w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) toast('새 판이 준비됐어요. 다음에 열 때 바뀌어요.'); }); });
        setInterval(function () { reg.update().catch(function () {}); }, 3600000);
      }, function () {});
    }
    if (A.mock) A.prime().then(seedMock);
    if (A.loggedIn()) { showMain(); startPoll(); S.first = true; refreshAll(false).then(function () { if (go === 'ga' && gaState().st !== 'err') openGa(); }); loadGa(); }
    else showLock(Q.has('expired') ? '로그인이 풀렸어요.' : '');
    setNet();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  g.JMAdminApp = { state: S, refresh: refreshAll, panels: null, ext: { $: $, esc: esc, toast: toast, ask: ask, fail: fail, ACT: ACT, setView: setView, pushDetail: pushDetail, renderHome: renderHome, renderSet: renderSet, saveUi: saveUi, A: A, gaState: gaState, pad: pad, when: when, full: full, loadGa: loadGa, openGa: openGa, openRules: openRules } };
})(window);
