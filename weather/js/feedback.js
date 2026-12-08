/*
 * feedback.js — 「개발자에게 의견 보내기」 공용 창(상황판·급식판·글자 짝꿍 단독 도구 등 어디서나).
 * ------------------------------------------------------------
 * 쓰는 법: <script src="../weather/js/feedback.js?v=…"></script> 한 줄(css/feedback.css 는 스스로 불러와요).
 *   JMFeedback.open({ app: '글자 짝꿍', title: '만들기 화면' })   큰 글씨 작은 창이 열려요.
 *   또는 단추에 data-jm-feedback="앱 이름" [data-jm-feedback-title="화면 이름"] 만 달면 눌렀을 때 열려요.
 * 창: 의견 종류(고장·불편 / 바라는 기능 / 칭찬 / 기타) · 내용(1000자) · 연락받을 방법(선택, 비워도 돼요) · 「보내기」.
 * 서버: 메시지함 웹 앱(weather/notices-backend/Code.gs 의 msgFeedback). 주소는 WEATHER_CONFIG.feedback.apiUrl → suggestBox.msgApiUrl → 아래 기본값.
 *   받은 글은 메시지함 관리자 화면 「앱 의견」 칸에만 보여요(관리자 PIN 로그인한 기기). 시트 탭 「앱의견」.
 * 못 보내면(인터넷 끊김 · 서버가 아직 새 동작을 모름 · 잠깐 바쁨) 이 기기(localStorage jm-feedback.queue)에 잠시 저장했다가
 *   다음에 저절로 다시 보내요(페이지를 열 때 · 인터넷이 다시 될 때 · 다음 의견을 보낼 때, 1분에 1개씩, 14일 지나면 버려요).
 * 개인정보: 이름·학생 정보는 받지 않아요. 연락처는 선택. 페이지 주소는 물음표 앞까지만, 기기 표시는 난수예요.
 * 받는 방법(2026-12-07): WEATHER_CONFIG.feedback = { mode, openchatUrl } — 서버를 다시 올리지 않아도 카카오톡 오픈채팅방으로 받을 수 있어요.
 *   mode: 'openchat'(오픈채팅 단추만) · 'server'(여기에 바로 적기 → 서버, 못 보내면 기기 저장) · 'both'(위 오픈채팅 + 아래 바로 적기).
 *   openchatUrl 이 비었거나 https://open.kakao.com/ 주소가 아니면 저절로 'server' 로 해요.
 *   config.js 를 안 불러오는 페이지를 위해 JMFeedback.open({ app, title, mode, openchatUrl }) 로도 받고, 아래 FEEDBACK_DEFAULTS 가 마지막 기본값이에요.
 *   링크가 생기면 config.js feedback.openchatUrl 과 아래 FEEDBACK_DEFAULTS.openchatUrl 두 곳에 넣어요(docs/feedback.md).
 * 시험: 주소에 ?mockfb(늘 성공) · ?mockfb=old(서버가 새 동작을 모름) · ?mockfb=down(연결 안 됨) · ?mockfb=msg&mockmsg(상황판 메시지함 시험 서버로) — 진짜 서버로 보내지 않아요.
 *   JMFeedback._setTransport(fn) 로 보내는 길을 바꿀 수 있어요(fn(body) → Promise<응답 JSON>).
 */
(function (global) {
  'use strict';
  /* 받는 방법 기본값(config.js 가 없을 때). 오픈채팅 링크가 생기면 config.js feedback.openchatUrl 과 여기 두 곳에 넣어요. */
  var FEEDBACK_DEFAULTS = { mode: 'openchat', openchatUrl: 'https://open.kakao.com/o/sm3JMk0i' };
  var MODES = { openchat: 1, server: 1, both: 1 };
  var OPENCHAT_OK = /^https:\/\/open\.kakao\.com\/[A-Za-z0-9_\-.~%\/?=&+#]+$/;
  var DEFAULT_URL = 'https://script.google.com/macros/s/AKfycbxSC22PKJbDyqv4n3xfYZqNpHkl0BdagWn_2jxgjCWDrT4HYdqB-f6BnVQK8Hx191clNg/exec';
  var OK_URL = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
  var MAX_TEXT = 1000, MAX_CONTACT = 60, MAX_APP = 30, MAX_TITLE = 60, QUEUE_MAX = 10, QUEUE_DAYS = 14, GAP_MS = 61000;
  var KQ = 'jm-feedback.queue', KDEV = 'jm-feedback.dev', KLAST = 'jm-feedback.last';
  var KINDS = [['bug', '고장·불편', '🛠️'], ['wish', '바라는 기능', '💡'], ['praise', '칭찬', '👍'], ['etc', '기타', '💬']];
  var doc = global.document;

  /* ───── 저장소(시험에서는 바꿔 끼울 수 있어요) ───── */
  var store = (function () { try { return global.localStorage || null; } catch (e) { return null; } })();
  function sGet(k) { try { return store ? store.getItem(k) : null; } catch (e) { return null; } }
  function sSet(k, v) { try { if (store) { if (v == null) store.removeItem(k); else store.setItem(k, v); } } catch (e) {} }
  function now() { return Date.now(); }

  /* ───── 입력 다듬기·검사(서버 Code.gs fbValidate_ 와 같은 눈높이, 화면에서 먼저 알려 줘요) ───── */
  function line(v, max) {
    var s = String(v == null ? '' : v).replace(/[\x00-\x1F\x7F]/g, ' ').replace(/[<>"'`\\]/g, '').replace(/\s+/g, ' ').trim();
    return s.length > max ? s.slice(0, max) : s;
  }
  function validate(input) {
    input = input || {};
    var kind = '', i;
    for (i = 0; i < KINDS.length; i++) if (KINDS[i][0] === input.kind) kind = input.kind;
    var raw = String(input.message == null ? '' : input.message).replace(/\r/g, '');
    var text = raw.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) return { ok: false, err: 'empty', msg: '하고 싶은 말을 써 주세요.' };
    if (text.length > MAX_TEXT) return { ok: false, err: 'long', msg: '글이 너무 길어요(' + MAX_TEXT + '자까지). 지금 ' + text.length + '자예요.' };
    var app = line(input.app, MAX_APP);
    if (!app) return { ok: false, err: 'app', msg: '어느 앱인지 몰라요.' };
    var contact = String(input.contact == null ? '' : input.contact).trim();
    if (contact.length > MAX_CONTACT) return { ok: false, err: 'contact', msg: '연락받을 방법은 ' + MAX_CONTACT + '자까지예요.' };
    return { ok: true, data: { app: app, kind: kind || 'etc', title: line(input.title, MAX_TITLE), message: text, contact: line(contact, MAX_CONTACT) } };
  }
  /* 페이지 주소: 물음표·# 앞까지만(주소에 이름·열쇠가 섞여도 보내지 않아요) */
  function pageUrl() { try { return String(global.location.href || '').split(/[?#]/)[0].slice(0, 200); } catch (e) { return ''; } }
  function shortUa() { try { return String(global.navigator.userAgent || '').slice(0, 200); } catch (e) { return ''; } }
  function devId() {
    var d = sGet(KDEV);
    if (!/^[a-z0-9]{16,40}$/.test(d || '')) {
      var cs = 'abcdefghijklmnopqrstuvwxyz0123456789', a = [], n = 24, k;
      try { var u = new Uint8Array(n); global.crypto.getRandomValues(u); for (k = 0; k < n; k++) a.push(cs[u[k] % 36]); }
      catch (e) { for (k = 0; k < n; k++) a.push(cs[Math.floor(Math.random() * 36)]); }
      d = a.join(''); sSet(KDEV, d);
    }
    return d;
  }
  /* 정문이 아닌 학교에서 보낸 의견은 그 학교 표시(school)를 붙여요(안 붙이면 서버가 정문 의견으로 받아요). 정문은 지금처럼 안 붙여요. */
  function schoolTag() { try { var J = global.JMSchool; return J && J.strict && /^[a-z][a-z0-9-]{1,23}$/.test(J.id) ? J.id : undefined; } catch (e) { return undefined; } }
  function makeBody(data, extra) {
    extra = extra || {};
    return { action: 'msgFeedback', school: schoolTag(), app: data.app, kind: data.kind, title: data.title, message: data.message, contact: data.contact,
      page: extra.page != null ? extra.page : pageUrl(), ua: extra.ua != null ? extra.ua : shortUa(), ts: extra.ts || now(), dev: devId(), website: extra.website || '' };
  }

  /* ───── 받는 방법 고르기(오픈채팅 · 서버 · 둘 다) ───── */
  function okOpenchat(u) { u = String(u == null ? '' : u).trim(); return u.length <= 300 && OPENCHAT_OK.test(u) ? u : ''; }
  /* 차례: open() 옵션 → WEATHER_CONFIG.feedback → FEEDBACK_DEFAULTS. 답: { mode: 실제로 쓸 것, want: 바란 것, openchatUrl } */
  function resolveMode(opts) {
    opts = opts || {};
    var C = (global.WEATHER_CONFIG && global.WEATHER_CONFIG.feedback) || {};
    function pick(k) { return opts[k] != null ? opts[k] : C[k] != null ? C[k] : FEEDBACK_DEFAULTS[k]; }
    var want = String(pick('mode') || '').trim().toLowerCase();
    if (!MODES[want]) want = MODES[FEEDBACK_DEFAULTS.mode] ? FEEDBACK_DEFAULTS.mode : 'openchat';
    var url = okOpenchat(pick('openchatUrl'));
    var mode = want !== 'server' && !url ? 'server' : want; // 링크가 없거나 이상하면 지금처럼 서버(기기 저장 포함)
    return { mode: mode, want: want, openchatUrl: mode === 'server' ? '' : url };
  }
  /* 안내 멘트(오픈채팅 「지구별 LAB」): 앱 이름만 바꿔 써요. 받침 따라 을/를 */
  function josa(w) {
    var c = String(w || '').trim(), ch = c.charCodeAt(c.length - 1);
    if (!(ch >= 0xAC00 && ch <= 0xD7A3)) return '을(를)';
    return (ch - 0xAC00) % 28 ? '을' : '를';
  }
  function guideText(app) {
    var a = line(app, MAX_APP) || '프로그램';
    return a + josa(a) + ' 쓰다가 불편한 점, 고장, 바라는 기능, 좋았던 점을 카카오톡 1:1 오픈채팅 「지구별 LAB」으로 편하게 남겨 주세요. ' +
      '다른 분은 대화를 볼 수 없고, 익명 프로필로 들어와도 돼요. 화면 캡처를 함께 보내 주시면 더 빨리 고칠 수 있어요.';
  }
  /* 「앱 정보 복사」 문구: [앱 이름] 페이지: 화면 이름 · 주소(물음표 앞까지) — 이름·학생 정보 없음 */
  function copyText(opts) {
    opts = opts || {};
    var app = line(opts.app, MAX_APP) || '앱', title = line(opts.title, MAX_TITLE);
    var page = opts.page != null ? String(opts.page).split(/[?#]/)[0].slice(0, 200) : pageUrl();
    var where = [title, page].filter(Boolean).join(' · ');
    return '[' + app + '] 페이지: ' + (where || '-') + '\n의견: ';
  }
  /* 오픈채팅방 열기: 새 창(폰에서는 카카오톡 앱). 허용 주소가 아니면 열지 않아요. 답: 열었는지 */
  function openChat(url) {
    var u = okOpenchat(url);
    if (!u || typeof global.open !== 'function') return false;
    try { global.open(u, '_blank', 'noopener'); } catch (e) { return false; }
    return true;
  }
  function copyToClipboard(text) {
    function legacy() {
      try {
        var t = doc.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        (ui && ui.box || doc.body).appendChild(t); t.select(); var r = doc.execCommand('copy'); t.parentNode.removeChild(t); return !!r;
      } catch (e) { return false; }
    }
    try {
      if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText && global.isSecureContext !== false)
        return global.navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacy(); });
    } catch (e) {}
    return Promise.resolve(legacy());
  }

  /* ───── 기기에 잠시 저장(대기열) ───── */
  function qLoad() {
    var a; try { a = JSON.parse(sGet(KQ) || '[]'); } catch (e) { a = []; }
    if (!Array.isArray(a)) a = [];
    var lim = now() - QUEUE_DAYS * 86400000;
    return a.filter(function (x) { return x && x.body && x.body.message && +x.at > lim; });
  }
  function qSave(a) { sSet(KQ, a.length ? JSON.stringify(a.slice(-QUEUE_MAX)) : null); }
  function qAdd(body) {
    var a = qLoad();
    if (a.some(function (x) { return x.body.message === body.message && x.body.app === body.app; })) return a.length; // 같은 글은 한 번만
    a.push({ q: now().toString(36) + Math.floor(Math.random() * 1296).toString(36), at: now(), tries: 0, body: body });
    if (a.length > QUEUE_MAX) a = a.slice(-QUEUE_MAX); // 가장 오래된 것부터 버려요
    qSave(a); return a.length;
  }

  /* ───── 보내는 길 ───── */
  var Q = (function () { try { return new URLSearchParams(global.location.search); } catch (e) { return { has: function () { return false; }, get: function () { return null; } }; } })();
  var MOCK = Q.has('mockfb') ? (Q.get('mockfb') || 'ok') : '';
  var transport = null, sent = []; // sent: 시험 서버(?mockfb)가 받은 본문(진짜 서버 아님)
  function endpoint() {
    var C = global.WEATHER_CONFIG || {};
    var cands = [C.feedback && C.feedback.apiUrl, C.suggestBox && C.suggestBox.msgApiUrl, DEFAULT_URL];
    for (var i = 0; i < cands.length; i++) { var u = String(cands[i] || '').trim(); if (OK_URL.test(u)) return u; }
    return '';
  }
  function mockCall(body) {
    return new Promise(function (ok, no) {
      setTimeout(function () {
        if (MOCK === 'down') { no(Object.assign(new Error('offline'), { code: 'net' })); return; }
        if (MOCK === 'msg' && global.JMMsgMock) { ok(global.JMMsgMock.call(body)); return; } // 상황판 메시지함 시험 서버(?mockmsg)와 이어 보기
        if (MOCK === 'old') { ok({ ok: false, error: 'action', message: '모르는 동작이에요.' }); return; }
        sent.push(body); ok({ ok: true, id: 'Fmock' + sent.length });
      }, 250);
    });
  }
  function call(body) {
    if (transport) return Promise.resolve().then(function () { return transport(body); });
    if (MOCK) return mockCall(body);
    var u = endpoint();
    if (!u) return Promise.reject(Object.assign(new Error('서버 없음'), { code: 'noapi' }));
    // text/plain 이라 사전 확인(preflight) 없이 가요(메시지함과 같은 방식)
    var p = global.fetch(u, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { code: 'http' }); return r.json(); });
    return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(Object.assign(new Error('timeout'), { code: 'timeout' })); }, 20000); })]);
  }
  /* 서버 답 → 무엇을 할지: sent(보냄) · queue(기기에 저장하고 나중에) · reject(고쳐서 다시) */
  var KEEP = { action: 1, busy: 1, rate: 1, server: 1, http: 1, timeout: 1, net: 1, noapi: 1, offline: 1 };
  function classify(res, error) {
    if (error) return { what: 'queue', code: error.code || 'net' };
    if (res && res.ok === true) return { what: 'sent', id: res.id || '' };
    var code = (res && res.error) || 'server';
    if (code === 'dup') return { what: 'sent', id: '', dup: true };
    if (KEEP[code]) return { what: 'queue', code: code, msg: res && res.message };
    return { what: 'reject', code: code, msg: (res && res.message) || '보내지 못했어요.' };
  }
  function online() { try { return global.navigator.onLine !== false; } catch (e) { return true; } }
  function tourOn() { return !!(global.JMTour && global.JMTour.on); }
  /* 한 개 보내기. 답: Promise<{what, …}> */
  function sendBody(body) {
    if (!online()) return Promise.resolve({ what: 'queue', code: 'offline' });
    return call(body).then(function (j) { return classify(j); }, function (e) { return classify(null, e || {}); });
  }

  /* 대기열 다시 보내기: 맨 앞 1개만 보내고, 남으면 1분 뒤 또(서버가 같은 기기 1분 1번이라서) */
  var flushing = false, flushT = 0;
  function flush() {
    if (flushing || tourOn() || !online()) return Promise.resolve(qLoad().length);
    var a = qLoad(); if (!a.length) { qSave(a); return Promise.resolve(0); }
    var last = +sGet(KLAST) || 0;
    if (now() - last < GAP_MS) { later(GAP_MS - (now() - last) + 500); return Promise.resolve(a.length); }
    flushing = true;
    var it = a[0];
    sSet(KLAST, String(now()));
    return sendBody(it.body).then(function (r) {
      flushing = false;
      var b = qLoad();
      if (r.what === 'sent' || r.what === 'reject') b = b.filter(function (x) { return x.q !== it.q; }); // 서버가 받지 않는 글(나쁜 말 등)은 계속 들고 있지 않아요
      else b.forEach(function (x) { if (x.q === it.q) x.tries = (x.tries || 0) + 1; });
      qSave(b);
      if (b.length && r.what !== 'queue') later(GAP_MS);
      else if (b.length && r.code !== 'action') later(5 * 60000); // 연결·바쁨: 5분 뒤 다시(서버가 아직 모르면 다음 페이지 열 때)
      emit();
      return b.length;
    });
  }
  function later(ms) { clearTimeout(flushT); flushT = setTimeout(flush, Math.max(1000, ms)); }

  /* 새 의견 보내기(창의 「보내기」). 답: Promise<{what:'sent'|'queue'|'reject'|'tour', msg}> */
  function submit(input) {
    if (String((input && input.website) || '').trim()) return Promise.resolve({ what: 'sent', id: '', trap: true }); // 사람 눈에 안 보이는 칸이 차 있으면 보낸 척만
    var v = validate(input);
    if (!v.ok) return Promise.resolve({ what: 'reject', code: v.err, msg: v.msg });
    if (tourOn()) return Promise.resolve({ what: 'tour', msg: '둘러보기에서는 의견을 보낼 수 없어요.' });
    var body = makeBody(v.data, input);
    var last = +sGet(KLAST) || 0;
    if (qLoad().length || now() - last < GAP_MS) { // 앞에 기다리는 글이 있거나 방금 보냈으면: 줄 맨 뒤에 세우고 차례대로
      qAdd(body); later(Math.max(1000, GAP_MS - (now() - last) + 500)); emit();
      return Promise.resolve({ what: 'queue', code: 'wait' });
    }
    sSet(KLAST, String(now()));
    return sendBody(body).then(function (r) {
      if (r.what === 'queue') { qAdd(body); if (r.code !== 'action') later(5 * 60000); emit(); }
      else if (r.what === 'sent') later(GAP_MS); // 혹시 남은 것
      return r;
    });
  }

  var subs = [];
  function emit() { var n = qLoad().length; subs.forEach(function (f) { try { f(n); } catch (e) {} }); }

  /* ───── 창 ───── */
  var ui = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function scriptBase() {
    var s = doc && (doc.currentScript || null);
    if (!s && doc) { var all = doc.getElementsByTagName('script'); for (var i = all.length - 1; i >= 0; i--) if (/(^|\/)feedback\.js(\?|$)/.test(all[i].getAttribute('src') || '')) { s = all[i]; break; } }
    return s ? (s.getAttribute('src') || '') : '';
  }
  var SRC = scriptBase();
  function ensureCss() {
    if (!doc || doc.getElementById('jfbCss')) return;
    var links = doc.querySelectorAll('link[rel="stylesheet"]');
    for (var i = 0; i < links.length; i++) if (/(^|\/)css\/feedback\.css(\?|$)/.test(links[i].getAttribute('href') || '')) return;
    var href = SRC ? SRC.replace(/js\/feedback\.js(\?.*)?$/, 'css/feedback.css$1') : 'css/feedback.css';
    var l = doc.createElement('link'); l.id = 'jfbCss'; l.rel = 'stylesheet'; l.href = href; doc.head.appendChild(l);
  }
  function build() {
    ensureCss();
    var ov = doc.createElement('div');
    ov.className = 'jfb-ov'; ov.id = 'jfbOv'; ov.hidden = true;
    ov.innerHTML = '<div class="jfb-box" role="dialog" aria-modal="true" aria-labelledby="jfbTtl">' +
      '<div class="jfb-head"><h2 id="jfbTtl" class="jfb-ttl">개발자에게 의견 보내기</h2><button type="button" class="jfb-x" data-jfb="close" aria-label="닫기">✕</button></div>' +
      '<p class="jfb-app" id="jfbApp"></p>' +
      '<div class="jfb-oc" id="jfbOc" hidden>' +
      '<button type="button" class="jfb-oc-btn" id="jfbOcBtn" data-jfb="openchat"><span class="jfb-oc-ic" aria-hidden="true">💬</span>카카오톡 오픈채팅 「지구별 LAB」 열기</button>' +
      '<p class="jfb-oc-txt" id="jfbOcTxt"></p>' +
      '<div class="jfb-oc-copy"><span class="jfb-oc-info" id="jfbOcInfo"></span><button type="button" class="jfb-btn ghost jfb-oc-cp" data-jfb="copy">📋 앱 정보 복사</button></div>' +
      '<p class="jfb-note" id="jfbOcNote" role="status" aria-live="polite"></p>' +
      '<div class="jfb-row" id="jfbOcRow"><button type="button" class="jfb-btn ghost" data-jfb="close">닫기</button></div>' +
      '</div>' +
      '<p class="jfb-or" id="jfbOr" hidden><span>또는 여기에 바로 적기</span></p>' +
      '<form class="jfb-form" id="jfbForm" autocomplete="off" novalidate>' +
      '<div class="jfb-kinds" role="radiogroup" aria-label="의견 종류">' + KINDS.map(function (k) { return '<button type="button" class="jfb-kind" role="radio" aria-checked="false" data-jfb="kind" data-k="' + k[0] + '"><span aria-hidden="true">' + k[2] + '</span>' + k[1] + '</button>'; }).join('') + '</div>' +
      '<label class="jfb-lab" for="jfbText">하고 싶은 말</label>' +
      '<textarea id="jfbText" class="jfb-ta" rows="4" maxlength="' + MAX_TEXT + '" placeholder="무엇이 불편했는지, 무엇이 있으면 좋을지 편하게 써 주세요"></textarea>' +
      '<div class="jfb-count"><span id="jfbCount">0</span> / ' + MAX_TEXT + '</div>' +
      '<label class="jfb-lab" for="jfbContact">연락받을 방법 <small>(선택 · 비워도 돼요)</small></label>' +
      '<input id="jfbContact" class="jfb-in" maxlength="' + MAX_CONTACT + '" placeholder="예: 메시지함 이름, 학교 메신저 이름">' +
      '<p class="jfb-priv">학생 이름·전화번호 같은 개인정보는 쓰지 말아 주세요. 답이 필요 없으면 비워 두세요.</p>' +
      '<div class="jfb-hp" aria-hidden="true"><label>웹사이트<input name="website" id="jfbHp" tabindex="-1" autocomplete="off"></label></div>' +
      '<p class="jfb-note" id="jfbNote" role="status" aria-live="polite"></p>' +
      '<div class="jfb-row"><button type="button" class="jfb-btn ghost" data-jfb="close">닫기</button><button type="submit" class="jfb-btn main" id="jfbSend">보내기 ✉️</button></div>' +
      '</form>' +
      '<div class="jfb-done" id="jfbDone" hidden><p class="jfb-big" id="jfbDoneTxt"></p><button type="button" class="jfb-btn main" data-jfb="close">닫기</button></div>' +
      '</div>';
    doc.body.appendChild(ov);
    ui = { ov: ov, box: ov.querySelector('.jfb-box'), form: ov.querySelector('#jfbForm'), ta: ov.querySelector('#jfbText'), contact: ov.querySelector('#jfbContact'), hp: ov.querySelector('#jfbHp'),
      note: ov.querySelector('#jfbNote'), send: ov.querySelector('#jfbSend'), count: ov.querySelector('#jfbCount'), app: ov.querySelector('#jfbApp'), oc: ov.querySelector('#jfbOc'), ocBtn: ov.querySelector('#jfbOcBtn'), ocInfo: ov.querySelector('#jfbOcInfo'), ocTxt: ov.querySelector('#jfbOcTxt'), ocNote: ov.querySelector('#jfbOcNote'), ocRow: ov.querySelector('#jfbOcRow'), or: ov.querySelector('#jfbOr'), mode: 'server', ocUrl: '', done: ov.querySelector('#jfbDone'), doneTxt: ov.querySelector('#jfbDoneTxt'), kind: '', opts: {}, opener: null };
    ov.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-jfb]') : null;
      if (e.target === ov) { close(); return; }
      if (!t) return;
      var a = t.getAttribute('data-jfb');
      if (a === 'close') close();
      else if (a === 'kind') setKind(t.getAttribute('data-k'));
      else if (a === 'openchat') doOpenChat();
      else if (a === 'copy') doCopy();
    });
    ui.form.addEventListener('submit', function (e) { e.preventDefault(); doSend(); });
    ui.ta.addEventListener('input', function () { ui.count.textContent = String(ui.ta.value.length); if (ui.note.className.indexOf('err') >= 0) setNote(''); });
    ov.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key === 'Tab') { // 창 안에서만 돌아요
        var f = Array.prototype.filter.call(ui.box.querySelectorAll('button,textarea,input:not([tabindex="-1"])'), function (x) { return !x.disabled && x.offsetParent !== null; });
        if (!f.length) return; var first = f[0], lastEl = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); lastEl.focus(); } else if (!e.shiftKey && doc.activeElement === lastEl) { e.preventDefault(); first.focus(); }
      }
    });
  }
  function setKind(k) {
    ui.kind = k;
    Array.prototype.forEach.call(ui.ov.querySelectorAll('.jfb-kind'), function (b) { var on = b.getAttribute('data-k') === k; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
  }
  function setOcNote(t, kind) { ui.ocNote.textContent = t || ''; ui.ocNote.className = 'jfb-note' + (kind ? ' ' + kind : ''); }
  function doOpenChat() {
    if (openChat(ui.ocUrl)) setOcNote('오픈채팅방을 새 창으로 열었어요. 「앱 정보 복사」를 눌러 붙여 넣으면 어느 화면인지 알 수 있어요.');
    else setOcNote('오픈채팅방을 열지 못했어요. 잠시 뒤에 다시 해 주세요.', 'err');
  }
  function doCopy() {
    var text = copyText(ui.opts);
    copyToClipboard(text).then(function (r) {
      setOcNote(r ? '복사했어요. 오픈채팅방 글 칸에 붙여 넣어 주세요.' : '복사하지 못했어요. 위 글을 그대로 적어 주세요.', r ? '' : 'err');
    });
  }
  function setNote(t, kind) { ui.note.textContent = t || ''; ui.note.className = 'jfb-note' + (kind ? ' ' + kind : ''); }
  function open(opts) {
    if (!doc || !doc.body) return false;
    opts = opts || {};
    if (!ui) build();
    ui.opts = { app: line(opts.app || doc.title || '앱', MAX_APP) || '앱', title: line(opts.title || '', MAX_TITLE) };
    ui.opener = doc.activeElement;
    ui.app.textContent = ui.opts.app + (ui.opts.title ? ' · ' + ui.opts.title : '');
    var m = resolveMode(opts);
    ui.mode = m.mode; ui.ocUrl = m.openchatUrl;
    ui.ov.setAttribute('data-mode', m.mode);
    ui.oc.hidden = m.mode === 'server'; ui.ocRow.hidden = m.mode !== 'openchat'; ui.or.hidden = m.mode !== 'both';
    ui.ocInfo.textContent = copyText(ui.opts).replace(/\n의견: $/, ''); ui.ocTxt.textContent = guideText(ui.opts.app); setOcNote('');
    ui.form.hidden = m.mode === 'openchat'; ui.done.hidden = true; ui.send.disabled = false;
    ui.ta.value = opts.message || ''; ui.contact.value = ''; ui.hp.value = ''; ui.count.textContent = String(ui.ta.value.length); setKind(opts.kind || '');
    var n = qLoad().length;
    setNote(n ? '보내지 못한 의견 ' + n + '개가 이 기기에 저장되어 있어요. 저절로 다시 보내요.' : '');
    ui.ov.hidden = false; doc.documentElement.classList.add('jfb-open');
    setTimeout(function () { try { (m.mode === 'server' ? ui.ta : ui.ocBtn).focus({ preventScroll: true }); } catch (e) {} }, 30);
    flush();
    return true;
  }
  function close() {
    if (!ui || ui.ov.hidden) return;
    ui.ov.hidden = true; doc.documentElement.classList.remove('jfb-open');
    clearTimeout(ui.autoT);
    try { if (ui.opener && ui.opener.focus) ui.opener.focus({ preventScroll: true }); } catch (e) {}
  }
  function finish(text) {
    ui.form.hidden = true; ui.done.hidden = false; ui.doneTxt.textContent = text;
    try { ui.done.querySelector('button').focus({ preventScroll: true }); } catch (e) {}
    clearTimeout(ui.autoT); ui.autoT = setTimeout(close, 4000);
  }
  function doSend() {
    if (ui.send.disabled) return;
    var input = { app: ui.opts.app, title: ui.opts.title, kind: ui.kind, message: ui.ta.value, contact: ui.contact.value, website: ui.hp.value };
    var v = validate(input);
    if (!v.ok && !input.website) { setNote(v.msg, 'err'); if (v.err === 'empty' || v.err === 'long') ui.ta.focus(); return; }
    ui.send.disabled = true; setNote('보내는 중…');
    submit(input).then(function (r) {
      ui.send.disabled = false;
      if (r.what === 'sent') finish(r.dup ? '이미 받은 의견이에요. 고마워요! 🙏' : '고마워요! 개발자에게 잘 보냈어요. 🙏');
      else if (r.what === 'queue') finish(r.code === 'wait' ? '이 기기에 저장했어요. 앞의 의견을 보낸 뒤 1분 안에 저절로 보내요.' : '지금은 보낼 수 없어서 이 기기에 잠시 저장했어요. 다음에 저절로 다시 보내요.');
      else setNote(r.msg || '보내지 못했어요.', 'err');
    }, function () { ui.send.disabled = false; setNote('보내지 못했어요. 잠시 뒤에 다시 해 주세요.', 'err'); });
  }

  /* data-jm-feedback 단추: 누르면 열려요(어느 페이지든 줄 하나로) */
  function onDocClick(e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-jm-feedback]') : null;
    if (!t) return;
    e.preventDefault();
    open({ app: t.getAttribute('data-jm-feedback') || '', title: t.getAttribute('data-jm-feedback-title') || '' });
  }
  if (doc && doc.addEventListener) {
    doc.addEventListener('click', onDocClick);
    global.addEventListener('online', function () { setTimeout(flush, 1500); });
    var kick = function () { setTimeout(flush, 5000); };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', kick); else kick();
  }

  var API = {
    open: open, close: close, submit: submit, openChat: openChat,
    mode: function (opts) { return resolveMode(opts).mode; }, // 지금 쓰는 받는 방법(관리 화면 안내용)
    copyText: copyText, guideText: guideText, flush: flush,
    openchatUrl: function (opts) { return resolveMode(opts).openchatUrl; }, // 받는 곳이 오픈채팅이면 그 링크, 아니면 ''
    pending: function () { return qLoad().length; },
    onPending: function (f) { if (typeof f === 'function') subs.push(f); },
    isOpen: function () { return !!(ui && !ui.ov.hidden); },
    // 시험용
    _validate: validate, _resolveMode: resolveMode, _okOpenchat: okOpenchat, DEFAULTS: FEEDBACK_DEFAULTS, _classify: classify, _makeBody: makeBody, _queue: qLoad, _qAdd: qAdd, _endpoint: endpoint, _mockSent: sent,
    _setTransport: function (f) { transport = typeof f === 'function' ? f : null; },
    _setStore: function (s) { store = s; },
    _reset: function () { flushing = false; clearTimeout(flushT); sSet(KQ, null); sSet(KLAST, null); },
    KINDS: KINDS.map(function (k) { return { id: k[0], label: k[1] }; }), MAX_TEXT: MAX_TEXT
  };
  global.JMFeedback = API;
  if (typeof module === 'object' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
