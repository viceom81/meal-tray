/*
 * devnote-admin.js — 「업데이트 노트 초안」 승인 팝업(관리자 모드 기기에서만 불러와요: msgbox.js 가 JMAdminMode.on() 일 때 이 파일을 불러와요)
 * ------------------------------------------------------------------------------------------------------------------
 * 흐름: Claude(비서)가 업데이트마다 초안을 저장소 weather/devnotes/pending/<id>.json 에 올려요(tools/devnote.py, 규칙: devnotes/README.md).
 *   → 선생님 기기(관리자 모드)에서 상황판을 열면 이 팝업이 「업데이트 노트 초안 N건」으로 떠요 → 미리보기(사용자에게 보일 모습 그대로) 확인
 *   → 제목·본문 간단 수정 → 「보내기」: 서버(Code.gs noteSend, 관리자 열쇠 atk)에 저장 → 모든 기기의 메시지함 「개발자 노트」에 나타나요.
 * 승인 전에는 아무 곳에도 보내지 않아요. 일반 기기·학생 화면은 이 파일도 초안 목록도 받지 않아요(초안 파일은 공개 저장소에 있지만 화면에는 이 팝업으로만 나와요).
 * 같은 id 가 이미 서버에 있으면(발송됨) 목록에서 빠져요. 서버는 같은 id 를 한 번만 받아요(멱등).
 * 「나중에」 = 이번에 열린 동안만 접어 두기(다음에 열면 또 떠요) · 「버리기」 = 이 기기에서 이 초안을 숨겨요(저장소 파일은 Claude 에게 말하면 지워요).
 * 관리자 열쇠가 없거나 만료면 서버 PIN 을 물어요. PIN 은 서버로 한 번 보내 열쇠를 받는 데만 쓰고 어디에도 저장·기록하지 않아요.
 * 겹침 규칙: 다른 큰 창(학습·설정·관리·영상·메시지함·행사 방송 진행·쉬는 시간 동요 전체 화면·점심시간 영상 전체 화면)이 있으면 뜨지 않고 기다려요.
 *   떠 있는 동안 그런 것이 시작되면 잠깐 접었다가(초안은 그대로) 끝나면 다시 떠요. .sg-ov 를 함께 써서 동요·점심 준비 창은 이 팝업이 떠 있는 동안 숨어요.
 * 시험: ?mocknote(시험 서버) 또는 ?mocknote=old(재배포 전 서버 흉내).  JMDevNote.open() 으로 수동 열기, JMDevNote.count() 는 보낼 초안 수.
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var KEY_DROP = 'jm-weather.devnote.dropped', SS_LATER = 'jm-weather.devnote.later';
  var DIR = 'devnotes/pending/';
  var ID_OK = /^[A-Za-z0-9][A-Za-z0-9_-]{2,48}$/;
  var IMG_OK = /^devnotes\/img\/[A-Za-z0-9][A-Za-z0-9._-]{0,60}\.(jpg|jpeg|png|webp)$/;
  var MAX_TITLE = 40, MAX_LINE = 120, MAX_LINES = 8;
  var D = { manual: false, list: [], sel: 0, ov: null, shown: false, held: false, loaded: false, busy: false, needPin: false, msg: '', msgKind: '', checking: false, idleT: 0 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) { return []; } }
  function lsAdd(k, id) { try { var a = lsGet(k); if (a.indexOf(id) < 0) a.push(id); localStorage.setItem(k, JSON.stringify(a.slice(-200))); } catch (e) {} }
  function laterGet() { try { return JSON.parse(sessionStorage.getItem(SS_LATER) || '[]') || []; } catch (e) { return []; } }
  function laterAdd(ids) { try { var a = laterGet(); ids.forEach(function (i) { if (a.indexOf(i) < 0) a.push(i); }); sessionStorage.setItem(SS_LATER, JSON.stringify(a)); } catch (e) {} }
  function on() { try { return !!(global.JMAdminMode && JMAdminMode.on()); } catch (e) { return false; } }
  function NB() { return global.MsgBox && MsgBox.note; }
  function emit() { try { global.dispatchEvent(new CustomEvent('jm-devnote-count', { detail: { n: D.list.length } })); } catch (e) {} } // 메시지함 칩·관리 탭이 숫자를 다시 그려요
  function V(u) { return global.APP_V ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + global.APP_V : u; }

  /* ───── 초안 읽기(관리자 모드일 때만) ───── */
  function fetchJson(u) { return fetch(u + (u.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  function cleanDraft(j, id) {
    if (!j || typeof j !== 'object' || String(j.id) !== id || !ID_OK.test(id)) return null;
    var lines = (Array.isArray(j.lines) ? j.lines : []).map(String).filter(function (x) { return x.trim(); });
    var imgs = (Array.isArray(j.images) ? j.images : []).map(function (x) { return typeof x === 'string' ? x : (x && x.src); }).map(String).filter(function (u) { return IMG_OK.test(u); });
    if (!j.title || !lines.length) return null;
    return { id: id, date: String(j.date || ''), title: String(j.title), lines: lines, images: imgs.slice(0, 2), ver: String(j.ver || j.version || ''), skip: {} };
  }
  function load() {
    if (!on()) return Promise.resolve([]);
    var pre = NB() && !NB().old() ? NB().refresh().catch(function () {}) : Promise.resolve();
    return Promise.all([pre, fetchJson(DIR + 'index.json')]).then(function (r) {
      var ids = (r[1] && Array.isArray(r[1].ids) ? r[1].ids : []).map(String).filter(function (i) { return ID_OK.test(i); }).slice(0, 12);
      var sent = {}; (NB() ? NB().list() : []).forEach(function (n) { sent[n.id] = 1; });
      var dropped = lsGet(KEY_DROP);
      ids = ids.filter(function (i) { return !sent[i] && dropped.indexOf(i) < 0; });
      return Promise.all(ids.map(function (i) { return fetchJson(DIR + i + '.json').then(function (j) { return cleanDraft(j, i); }, function () { return null; }); }));
    }).then(function (arr) {
      var old = {}; D.list.forEach(function (d) { old[d.id] = d; });
      D.list = arr.filter(Boolean).map(function (d) { return old[d.id] || d; });
      D.loaded = true; if (D.sel >= D.list.length) D.sel = 0; emit();
      return D.list;
    }, function () { D.loaded = true; emit(); return D.list; }); // 초안 폴더가 없으면(아직 한 번도 안 올림) 조용히 없는 것으로
  }

  /* ───── 겹침 규칙 ───── */
  function busy() {
    try {
      if (!D.manual) { // 선생님이 관리 화면·메시지함에서 직접 연 팝업은 그 위에 떠요(자동 팝업만 기다려요)
        if (document.body.classList.contains('adm-open')) return true;
        if (global.JMBoard && JMBoard.modalName && JMBoard.modalName()) return true;
      }
      if (document.querySelector('.jmof, .jmwq, .evt-v, .vid-ov, .sg-ov:not([hidden]):not(#dnOv)' + (D.manual ? ':not(#sgOv)' : '') + ', .sng-fs, .lnc-fs, #evtcast.ec-on.ec-running')) return true;
      var s = document.getElementById('sndMenu'); if (s && !s.hidden) return true;
    } catch (e) {}
    return false;
  }

  /* ───── 화면 ───── */
  function cur() { return D.list[D.sel] || null; }
  function note(d) { return { id: d.id, date: d.date, title: d.title, lines: d.lines, images: d.images.filter(function (u) { return !d.skip[u]; }), ver: d.ver }; }
  function ensure() {
    if (D.ov) return D.ov;
    var o = document.createElement('div'); o.id = 'dnOv'; o.className = 'sg-ov dn-ov'; o.hidden = true; // sg-ov: 동요·점심 준비 창이 이걸 보고 잠깐 숨어요
    o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', '업데이트 노트 초안');
    (document.getElementById('ui') || document.body).appendChild(o);
    o.addEventListener('click', onClick); o.addEventListener('input', onInput);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && D.shown && !D.busy) later(); });
    D.ov = o; return o;
  }
  function frame() {
    var n = D.list.length;
    var tabs = D.list.map(function (d, i) { return '<button type="button" class="dn-tab' + (i === D.sel ? ' on' : '') + '" data-dn="tab" data-i="' + i + '"><i>' + (i + 1) + '</i><span class="dn-tt">' + esc(d.title) + '</span></button>'; }).join('');
    return '<div class="dn-back"></div><div class="dn-panel" role="document">' +
      '<div class="dn-top"><img class="dn-mas" src="' + esc((global.JMBoard && JMBoard.bubbleImg && JMBoard.bubbleImg()) || 'img/mascot/mascot_idle.png') + '" alt="">' +
      '<div class="dn-ttl"><b>업데이트 노트 초안 ' + n + '건</b><span>선생님이 승인하면 모든 기기의 메시지함 「개발자 노트」로 보내요. 보내기 전에는 아무에게도 안 보여요.</span></div>' +
      '<button type="button" class="dn-btn ghost" data-dn="later">나중에</button></div>' +
      '<div class="dn-tabs" role="tablist">' + tabs + '</div>' +
      '<div class="dn-cols"><div class="dn-edit" id="dnEdit"></div><div class="dn-prev"><div class="dn-prevlab">미리보기 — 사용자에게 이렇게 보여요</div><div class="dn-prevbox" id="dnPrev"></div></div></div></div>';
  }
  function editHtml(d) {
    var imgs = d.images.map(function (u) { return '<button type="button" class="dn-img' + (d.skip[u] ? ' off' : '') + '" data-dn="img" data-u="' + esc(u) + '" aria-pressed="' + (!d.skip[u]) + '" title="누르면 그림을 빼거나 다시 넣어요"><img src="' + esc(u) + '" alt=""><span>' + (d.skip[u] ? '뺌' : '넣음') + '</span></button>'; }).join('');
    var h = '<label class="dn-lab" for="dnTitle">제목 <small>(' + MAX_TITLE + '자까지)</small></label><input id="dnTitle" class="dn-in" maxlength="' + MAX_TITLE + '" value="' + esc(d.title) + '" autocomplete="off">' +
      '<label class="dn-lab" for="dnBody">본문 <small>(한 줄에 한 가지 · ' + MAX_LINES + '줄까지)</small></label><textarea id="dnBody" class="dn-ta" rows="6">' + esc(d.lines.join('\n')) + '</textarea>' +
      (imgs ? '<div class="dn-lab">그림 <small>(눌러서 빼기)</small></div><div class="dn-imgs">' + imgs + '</div>' : '') +
      '<div id="dnMsg" class="dn-msg" role="status" aria-live="polite"></div>';
    if (D.needPin) h += '<div class="dn-pin"><label class="dn-lab" for="dnPin">서버 비밀번호(PIN)</label><input id="dnPin" class="dn-in pin" type="password" inputmode="numeric" autocomplete="off" spellcheck="false" maxlength="12" aria-label="관리자 PIN"><button type="button" class="dn-btn main" data-dn="pin">확인하고 보내기</button></div>';
    h += '<div class="dn-btns"><button type="button" class="dn-btn main xl" data-dn="send">보내기 ✉️</button><button type="button" class="dn-btn ghost" data-dn="later">나중에</button><button type="button" class="dn-btn danger" data-dn="drop">버리기</button></div>';
    return h;
  }
  function paint(full) {
    var o = ensure(), d = cur();
    if (!d) { close(); return; }
    if (full || !o.firstChild) o.innerHTML = frame();
    var ed = o.querySelector('#dnEdit');
    if (full || ed._k !== d.id + '|' + D.needPin) { ed._k = d.id + '|' + D.needPin; ed.innerHTML = editHtml(d); }
    msg(D.msg, D.msgKind);
    preview();
    var b = o.querySelector('[data-dn="send"]'); if (b) b.disabled = D.busy;
  }
  function preview() {
    var d = cur(), box = D.ov && D.ov.querySelector('#dnPrev'); if (!d || !box) return;
    if (NB() && NB().view) NB().view(box, note(d)); // 사용자 화면과 같은 그리기 함수
  }
  function msg(t, kind) { D.msg = t || ''; D.msgKind = kind || ''; var m = D.ov && D.ov.querySelector('#dnMsg'); if (m) { m.textContent = D.msg; m.className = 'dn-msg' + (kind ? ' ' + kind : ''); } }
  function readEdits() {
    var d = cur(), o = D.ov; if (!d || !o) return;
    var t = o.querySelector('#dnTitle'), b = o.querySelector('#dnBody');
    if (t) d.title = t.value.replace(/\s+/g, ' ').trim();
    if (b) d.lines = b.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function repaintEdit() { readEdits(); var ed = D.ov && D.ov.querySelector('#dnEdit'); if (ed) ed._k = ''; paint(false); }
  function onInput(e) { if (e.target.id === 'dnTitle' || e.target.id === 'dnBody') { readEdits(); preview(); var tt = D.ov.querySelectorAll('.dn-tt'); if (tt[D.sel]) tt[D.sel].textContent = cur().title; } }
  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-dn]') : null; if (!el) return;
    var a = el.getAttribute('data-dn');
    if (a === 'tab') { readEdits(); D.sel = +el.getAttribute('data-i') || 0; D.needPin = false; msg(''); paint(true); }
    else if (a === 'img') { var d = cur(), u = el.getAttribute('data-u'); readEdits(); d.skip[u] = !d.skip[u]; repaintEdit(); }
    else if (a === 'later') later();
    else if (a === 'drop') drop();
    else if (a === 'send') send();
    else if (a === 'pin') sendWithPin();
  }

  /* ───── 열기·닫기 ───── */
  function open(force, manual) {
    if (!on()) return;
    var go = function () { if (!D.list.length) { if (force) { ensure(); } return; } D.manual = !!manual; ensure().style.zIndex = manual ? '60' : ''; D.shown = true; D.held = false; ensure().hidden = false; D.needPin = false; msg(''); paint(true); startWatch(); var b = D.ov.querySelector('#dnTitle'); if (b) try { b.blur(); } catch (e) {} };
    if (force) load().then(go); else go();
  }
  function hide() { if (D.ov) D.ov.hidden = true; D.shown = false; }
  function close() { hide(); D.held = false; D.manual = false; clearInterval(D.idleT); D.idleT = 0; }
  function later() { readEdits(); laterAdd(D.list.map(function (d) { return d.id; })); close(); }
  function drop() {
    var d = cur(); if (!d) return;
    if (!global.confirm('이 초안을 버릴까요?\n(이 기기에서 숨겨요. 저장소의 파일은 Claude 에게 말하면 지워 줘요.)')) return;
    lsAdd(KEY_DROP, d.id); D.list.splice(D.sel, 1); if (D.sel >= D.list.length) D.sel = 0; D.needPin = false; msg(''); emit();
    if (!D.list.length) close(); else paint(true);
  }
  function startWatch() { // 떠 있는 동안 다른 큰 창·행사 방송이 시작되면 잠깐 접고, 끝나면 다시 띄워요
    clearInterval(D.idleT);
    D.idleT = setInterval(function () {
      if (!D.list.length) { close(); return; }
      var b = busy();
      if (D.shown && b && !D.busy) { hide(); D.held = true; }
      else if (!D.shown && D.held && !b) { D.held = false; D.shown = true; ensure().hidden = false; paint(false); }
    }, 1500);
  }

  /* ───── 보내기 ───── */
  function check(d) {
    if (!d.title) return '제목을 적어 주세요.';
    if (d.title.length > MAX_TITLE) return '제목은 ' + MAX_TITLE + '자까지예요.';
    if (!d.lines.length) return '본문을 적어 주세요.';
    if (d.lines.length > MAX_LINES) return '본문은 ' + MAX_LINES + '줄까지예요.';
    for (var i = 0; i < d.lines.length; i++) if (d.lines[i].length > MAX_LINE) return (i + 1) + '번째 줄이 너무 길어요(' + MAX_LINE + '자까지).';
    return '';
  }
  function after(j, d) {
    D.busy = false; D.needPin = false;
    var idx = D.list.indexOf(d); if (idx >= 0) D.list.splice(idx, 1);
    if (D.sel >= D.list.length) D.sel = 0; emit();
    if (!D.list.length) {
      var o = ensure(); o.querySelector('#dnEdit') && (o.querySelector('#dnEdit').innerHTML = '<div class="dn-done"><b>보냈어요! 🎉</b><span>' + (j && j.dup ? '이미 보낸 노트였어요.' : '모든 기기의 메시지함 「개발자 노트」에 나타나요.') + '</span></div>');
      setTimeout(close, 1800); return;
    }
    msg('보냈어요! 다음 초안을 확인해 주세요.', 'ok'); paint(true);
  }
  function fail(e) {
    D.busy = false;
    if (e && e.code === 'auth') { D.needPin = true; repaintEdit(); msg('관리자 로그인이 필요해요. 서버 비밀번호(PIN)를 넣어 주세요.', 'err'); var p = D.ov.querySelector('#dnPin'); if (p) p.focus(); return; }
    msg((e && e.message) || '보내지 못했어요. 잠시 뒤에 다시 해 주세요.', 'err'); paint(false);
  }
  function send() {
    if (D.busy) return;
    readEdits(); var d = cur(); if (!d) return;
    var bad = check(d); if (bad) { msg(bad, 'err'); return; }
    if (!NB()) { msg('메시지함을 아직 불러오지 못했어요.', 'err'); return; }
    D.busy = true; msg('보내는 중…'); paint(false);
    if (!NB().adminKey()) { fail({ code: 'auth' }); return; } // 열쇠가 없거나 만료 → PIN 먼저
    NB().send(note(d)).then(function (j) { after(j, d); }, fail);
  }
  function sendWithPin() {
    var p = D.ov.querySelector('#dnPin'), pin = p ? (p.value || '').trim() : '';
    if (!pin) { msg('비밀번호를 넣어 주세요.', 'err'); return; }
    D.busy = true; msg('확인하는 중…'); paint(false);
    NB().login(pin).then(function () { if (p) p.value = ''; D.needPin = false; D.busy = false; repaintEdit(); send(); }, function (e) { if (p) { p.value = ''; } fail(e && e.code === 'auth' ? { message: '비밀번호가 맞지 않아요.' } : e); if (D.needPin) { var q = D.ov.querySelector('#dnPin'); if (q) q.focus(); } });
  }


  /* ───── 관리 화면 「업데이트 노트」 탭(admin.js 의 adminOnly 탭: 관리자 모드 기기에서만 만들어져요) ─────
   * 보낼 초안 목록 + 「확인하고 보내기」(위의 승인 팝업 그대로) + 이미 보낸 노트 + 서버 상태.
   * 서버 상태는 noteList 결과로만 판단해요(옛 서버는 pin 오류) — 비밀값은 쓰지도 보여 주지도 않아요. */
  var TA = { api: null };
  function tq(s) { return TA.api && TA.api.el ? TA.api.el.querySelector('.adm-dn ' + s) : null; }
  function srvState() {
    var nb = NB();
    if (!nb || !global.MsgBox || !MsgBox.available()) return 'unknown';
    if (nb.old()) return 'old';
    return nb.loaded() ? 'ready' : 'unknown';
  }
  function fmtDate(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? (+m[2]) + '월 ' + (+m[3]) + '일' : ''; }
  function tabPaint() {
    var root = tq('#dnTabRoot'); if (!root) return;
    var st = srvState(), n = D.list.length, sent = NB() ? NB().list() : [];
    var label = { ready: '서버 준비됨', old: '서버 업데이트 필요', unknown: '확인 안 됨' }[st];
    var h = '<div class="dt-srv ' + st + '"><b class="dt-dot"></b><span class="dt-srvt">' + label + '</span><button type="button" class="adm-btn ghost" data-dt="recheck">다시 확인</button></div>';
    if (st === 'old') h += '<div class="dt-help"><b>서버를 한 번만 새 버전으로 올려 주세요(주소는 그대로예요).</b><ol><li>구글 시트 → 확장 프로그램 → Apps Script를 열고, 새 Code.gs 전체를 붙여 넣어 저장해요.</li><li>배포 → 배포 관리 → 연필 → 버전: 새 버전 → 배포(「새 배포」는 만들지 마세요).</li><li>여기로 돌아와 「다시 확인」을 눌러요. 자세한 단계는 DEPLOY.md 「개발자 노트」 절이에요.</li></ol><span>그 전에는 보내도 서버가 받지 못하고, 초안은 그대로 남아요.</span></div>';
    else if (st === 'unknown') h += '<p class="adm-note small">서버 연결을 아직 확인하지 못했어요. 인터넷과 소식 웹 앱 주소(맨 위 칸)를 확인한 뒤 「다시 확인」을 눌러 보세요.</p>';
    h += '<div class="dt-sec">보낼 초안 <i>' + n + '건</i></div>';
    if (!D.loaded) h += '<p class="adm-note">초안을 불러오는 중…</p>';
    else if (!n) h += '<p class="dt-empty">보낼 초안이 없어요. 새 업데이트가 생기면 Claude가 초안을 올려요.</p>';
    else h += '<ul class="dt-list">' + D.list.map(function (d) { return '<li><b>' + esc(d.title) + '</b><span>' + esc(fmtDate(d.date)) + '</span></li>'; }).join('') + '</ul>';
    h += '<div class="adm-actions"><button type="button" class="adm-btn main" data-dt="open"' + (n ? '' : ' disabled') + '>확인하고 보내기 ✉️</button><span class="adm-msg" id="dtMsg" role="status"></span></div>';
    h += '<div class="dt-sec">이미 보낸 노트 <i>' + sent.length + '건</i></div>';
    h += sent.length ? '<ul class="dt-list sent">' + sent.slice(0, 20).map(function (x) { return '<li><b>' + esc(x.title) + '</b><span>' + esc(fmtDate(x.date)) + '</span></li>'; }).join('') + '</ul>' : '<p class="dt-empty">' + (st === 'old' ? '서버를 새로 올린 뒤부터 보여요.' : st === 'unknown' ? '서버를 확인하지 못해 보낸 노트를 알 수 없어요.' : '아직 보낸 노트가 없어요.') + '</p>';
    if (root._h !== h) { root._h = h; root.innerHTML = h; }
  }
  function tabRefresh() {
    tabPaint();
    var pre = NB() ? NB().refresh().catch(function () {}) : Promise.resolve();
    Promise.all([pre, load()]).then(tabPaint, tabPaint);
  }
  var EXT = {
    id: 'devnote', label: '업데이트 노트', adminOnly: true,
    html: '<div class="adm-dn"><p class="adm-note">Claude가 쓴 업데이트 노트 초안을 확인하고, 선생님이 승인하면 모든 기기의 메시지함 「개발자 노트」로 보내요. 승인 전에는 아무에게도 안 보여요.</p><div id="dnTabRoot"></div></div>',
    init: function (api) {
      TA.api = api;
      api.el.querySelector('.adm-dn').addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-dt]') : null; if (!b) return;
        if (b.getAttribute('data-dt') === 'open') { if (JMDevNote) { open(true, true); } }
        else if (b.getAttribute('data-dt') === 'recheck') { var nb = NB(); if (nb && nb.recheck) { b.disabled = true; nb.recheck().then(function () { return load(); }).then(tabPaint, tabPaint); } else tabRefresh(); }
      });
      global.addEventListener('jm-devnote-count', tabPaint);
    },
    show: function () { tabRefresh(); }
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(EXT);
  try { if (global.NoticeAdmin && NoticeAdmin.syncExt) NoticeAdmin.syncExt(); } catch (e) {} // 관리 화면이 이미 만들어져 있으면 탭을 바로 붙여요

  /* ───── 처음 ───── */
  function check1() {
    if (!on() || D.checking) return; D.checking = true;
    load().then(function () {
      D.checking = false;
      var later = laterGet(), fresh = D.list.filter(function (d) { return later.indexOf(d.id) < 0; });
      if (!fresh.length || D.shown) return;
      var t = setInterval(function () { // 다른 큰 창이 없을 때까지 기다렸다가(최대 하루 종일) 떠요
        if (!on() || !D.list.length) { clearInterval(t); return; }
        if (D.shown) { clearInterval(t); return; }
        if (!busy()) { clearInterval(t); open(); }
      }, 3000);
    }, function () { D.checking = false; });
  }
  function init() {
    var cssId = 'dnCss';
    if (!document.getElementById(cssId)) { var l = document.createElement('link'); l.id = cssId; l.rel = 'stylesheet'; l.href = V('css/devnote.css'); document.head.appendChild(l); }
    setTimeout(check1, 8000);
    (function loop() { // 30분마다(밤·주말·방학 60분, 숨어 있으면 멈춤 — js/poll-plan.js)
      clearTimeout(D.loopT); D.loopT = 0;
      var ms = global.JMPollPlan ? JMPollPlan.next('devnote', 30 * 60 * 1000) : 30 * 60 * 1000;
      if (ms != null) D.loopT = setTimeout(function () { if (on() && !D.shown && !document.hidden) check1(); loop(); }, Math.max(1000, ms));
      if (global.JMPollPlan && !D.loopW) { D.loopW = 1; JMPollPlan.onWake('devnote', function () { loop(); }); }
    })();
    global.addEventListener('jm-admin-mode', function (e) { if (e.detail && e.detail.on) setTimeout(check1, 1500); else { D.list = []; close(); emit(); } });
  }
  init();
  global.JMDevNote = { open: function () { open(true, true); }, drafts: function () { return D.list.map(function (d) { return { id: d.id, date: d.date, title: d.title }; }); }, loaded: function () { return D.loaded; }, count: function () { return D.list.length; }, reload: function () { return load(); }, _state: D };
})(window);
