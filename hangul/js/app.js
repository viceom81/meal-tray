/*
 * app.js — 「글자 짝꿍」 단독 앱 화면 (서울정문학교 · https://viceom81.github.io/meal-tray/hangul/)
 * ------------------------------------------------------------
 * 화면: 첫 화면(설정 줄 · 꾸러미 목록) · 꾸러미 고치기 · 낱말 만들기(사진 → 자르기 → 이름) · 교사용 기록 · 설정
 *   주소 꼬리(#)로 화면을 나눠 폰 「뒤로」 키가 한 단계씩 돌아가요: #pack=ID · #add · #add=ID · #edit=꾸러미/낱말 · #log · #set · #learn(활동 중)
 * 엔진: 상황판 글자 짝꿍(../weather/js/hangul-*.js)을 그대로 불러 써요 — JMHangulFlip.open(document.body, {words:[{id, word, say, pic, source:'custom'}], title, level, scope, input})
 *   설정(수준·만들 범위·조작)은 엔진의 저장값 'jm.level.hangul' 을 그대로 읽고 써요(JMHangulFlip.saveRec — 다른 칸은 지우지 않고 합쳐요).
 * 저장(이 기기에만, 서버 전송 없음): 꾸러미 목록 localStorage 'jm-hangul-app.packs' · 사진 Blob IndexedDB 'jm-hangul-app'/'photos'(열쇠 = 낱말 id) · 앱 설정 'jm-hangul-app.prefs'
 * 의견 보내기: 상황판 공용 모듈 ../weather/js/feedback.js 의 JMFeedback.open({app:'글자 짝꿍', title:지금 화면 이름}) — 모듈이 없으면 단추를 숨겨요.
 *   받는 곳은 config.js feedback(지금은 카카오톡 1:1 오픈채팅 「지구별 LAB」, config 를 못 받아도 feedback.js 기본 링크). 첫 화면 아래·설정 카드에 안내 멘트(JMFeedback.guideText).
 * 시험용: ?tempo=0.4(활동 빠르게) · window.__hg(상태 보기)
 */
(function (global) {
  'use strict';
  var doc = global.document, S = global.JMHangulStore, F = global.JMHangulFlip, L = global.JMHangulLogic, Wd = global.JMHangulWords;
  var LS_PACKS = 'jm-hangul-app.packs', LS_PREFS = 'jm-hangul-app.prefs', DB = 'jm-hangul-app', OS = 'photos';
  var Q = new URLSearchParams(location.search), TEMPO = +Q.get('tempo') || 0;
  var BV = (function () { var s = doc.querySelector('script[src*="hangul-flip.js"]'); var m = s && /[?&]v=([\w-]+)/.exec(s.getAttribute('src')); return m ? m[1] : ''; })();
  var MASCOT = '../weather/img/mascot/versions/';
  var BUILTIN = [
    { id: 'b-basic', builtin: 'basic', name: '기본 낱말', desc: '수준마다 엔진 기본 낱말', thumbs: ['아기', '고구마', '자동차', '곰'] },
    { id: 'b-jm', builtin: 'jm', name: '정이·무니', desc: '우리 학교 친구들', words: [
      { word: '정이', pic: MASCOT + 'v_hi_j.png' }, { word: '무니', pic: MASCOT + 'v_hi_m.png' }, { word: '친구', pic: MASCOT + 'v_jjak.png' },
      { word: '약속', pic: MASCOT + 'v_promise.png' }, { word: '포옹', pic: MASCOT + 'v_hug.png' }, { word: '산책', pic: MASCOT + 'v_walk.png' }, { word: '응원', pic: MASCOT + 'v_self.png' }] }
  ];
  var LV_OPTS = [['1', '쉬움'], ['2', '보통'], ['3', '어려움'], ['pick', '시작할 때 고르기']];
  var IN_OPTS = [['tap', '눌러서 붙이기'], ['dial', '다이얼 돌리기']];

  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lsGet(k) { try { return global.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { global.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function prefs() { try { return JSON.parse(lsGet(LS_PREFS) || '{}') || {}; } catch (e) { return {}; } }
  function setPref(k, v) { var p = prefs(); p[k] = v; lsSet(LS_PREFS, JSON.stringify(p)); }

  /* ═════ 꾸러미 목록(localStorage) ═════ */
  var list = S.load(lsGet(LS_PACKS));
  function save() { if (!lsSet(LS_PACKS, S.dump(list))) toast('저장 공간이 모자라요. 쓰지 않는 꾸러미를 지워 주세요', true); }

  /* ═════ 사진(IndexedDB) ═════ */
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (ok, no) {
      if (!global.indexedDB) { no(new Error('no idb')); return; }
      var r = global.indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains(OS)) r.result.createObjectStore(OS); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { no(r.error); };
      r.onblocked = function () { no(new Error('blocked')); };
    });
    dbp.catch(function () { dbp = null; });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction(OS, mode), st = t.objectStore(OS), out; var r = fn(st);
        if (r) r.onsuccess = function () { out = r.result; };
        t.oncomplete = function () { ok(out); }; t.onerror = function () { no(t.error); }; t.onabort = function () { no(t.error || new Error('abort')); };
      });
    });
  }
  function photoPut(id, blob) { thumbDrop(id); return tx('readwrite', function (st) { return st.put(blob, id); }); }
  function photoGet(id) { return tx('readonly', function (st) { return st.get(id); }).catch(function () { return null; }); }
  function photoDel(ids) { (ids || []).forEach(thumbDrop); if (!ids || !ids.length) return Promise.resolve(); return tx('readwrite', function (st) { ids.forEach(function (id) { st.delete(id); }); return null; }).catch(function () {}); }
  function photoClear() { thumbs.forEach(function (u) { URL.revokeObjectURL(u); }); thumbs.clear(); return tx('readwrite', function (st) { return st.clear(); }).catch(function () {}); }
  var thumbs = new Map();   // 낱말 id → objectURL(화면에 보이는 동안 재사용)
  function thumbDrop(id) { var u = thumbs.get(id); if (u) { URL.revokeObjectURL(u); thumbs.delete(id); } }
  function thumbUrl(id) {
    if (thumbs.has(id)) return Promise.resolve(thumbs.get(id));
    return photoGet(id).then(function (b) { if (!b) return null; if (thumbs.has(id)) return thumbs.get(id); var u = URL.createObjectURL(b); thumbs.set(id, u); return u; });
  }
  function fillThumbs(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-wid]'), function (el) {
      thumbUrl(el.dataset.wid).then(function (u) { if (u && el.isConnected) { el.innerHTML = '<img src="' + esc(u) + '" alt="' + esc(el.dataset.alt || '') + '">'; el.classList.add('has'); } });
    });
  }
  function persist() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) {} }

  /* ═════ 작은 도구: 알림·묻기·소리 ═════ */
  var toastT = 0;
  function toast(t, warn) { var el = $('toast'); el.textContent = t; el.className = 'toast' + (warn ? ' warn' : ''); el.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, warn ? 5200 : 3200); }
  function ask(o) {
    return new Promise(function (done) {
      var d = $('dlg'), inp = $('dlgIn'), prev = doc.activeElement;
      $('dlgT').textContent = o.title || ''; $('dlgP').textContent = o.text || ''; $('dlgP').hidden = !o.text;
      inp.hidden = o.input == null; inp.value = o.input || ''; $('dlgOk').textContent = o.ok || '확인'; $('dlgNo').textContent = o.cancel || '취소';
      $('dlgOk').className = 'btn big ' + (o.danger ? 'warn' : 'pri'); $('dlgNo').hidden = o.cancel === false;
      d.hidden = false; (o.input != null ? inp : $('dlgOk')).focus(); if (o.input != null) inp.select();
      function end(v) { d.hidden = true; $('dlgOk').onclick = $('dlgNo').onclick = null; inp.onkeydown = null; doc.removeEventListener('keydown', key, true); try { prev && prev.focus && prev.focus(); } catch (e) {} done(v); }
      function key(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(o.input != null ? null : false); } }
      doc.addEventListener('keydown', key, true);
      $('dlgOk').onclick = function () { end(o.input != null ? inp.value : true); };
      $('dlgNo').onclick = function () { end(o.input != null ? null : false); };
      inp.onkeydown = function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); end(inp.value); } };
    });
  }
  function say(t) {
    try {
      if (!global.speechSynthesis || !t) return false;
      global.speechSynthesis.cancel(); var u = new global.SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 0.8; global.speechSynthesis.speak(u); return true;
    } catch (e) { return false; }
  }
  function ymd(d) { d = d || new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
  function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }

  /* ═════ 설정 줄(엔진 저장값 jm.level.hangul 그대로) ═════ */
  function seg(el, opts, cur, onPick) {
    el.innerHTML = opts.map(function (o) { var on = String(o[0]) === String(cur); return '<button type="button" role="radio" aria-checked="' + on + '" class="' + (on ? 'on' : '') + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>'; }).join('');
    el.onclick = function (e) { var b = e.target.closest('button[data-v]'); if (!b) return; onPick(b.dataset.v); };
  }
  function drawOpts() {
    var rec = F.loadRec(), p = prefs();
    var lv = p.lv === 'pick' ? 'pick' : String(L.clampLevel(rec.level) || 1);
    seg($('segLv'), LV_OPTS, lv, function (v) { if (v === 'pick') setPref('lv', 'pick'); else { setPref('lv', v); F.saveRec({ level: +v }); } drawOpts(); });
    seg($('segSc'), L.SCOPES.map(function (s) { return [s.id, s.name]; }), L.clampScope(rec.scope), function (v) { F.saveRec({ scope: L.clampScope(v) }); drawOpts(); });
    var hasDial = !!global.JMHangulDial; $('optIn').hidden = !hasDial;
    if (hasDial) seg($('segIn'), IN_OPTS, rec.input === 'dial' ? 'dial' : 'tap', function (v) { F.saveRec({ input: v === 'dial' ? 'dial' : 'tap' }); drawOpts(); });
  }
  function learnOpts() {
    var rec = F.loadRec(), p = prefs();
    return { level: p.lv === 'pick' ? undefined : (L.clampLevel(rec.level) || 1), scope: L.clampScope(rec.scope), input: rec.input === 'dial' ? 'dial' : 'tap' };
  }

  /* ═════ 첫 화면: 꾸러미 목록 ═════ */
  function picHtml(word, pic) { return Wd.pic(pic ? { word: word, pic: pic } : Wd.item(word) || word); }
  function thumbCell(w) { return w.photo ? '<span class="th" data-wid="' + esc(w.id) + '" data-alt="' + esc(w.word) + '">' + picHtml(w.word) + '</span>' : '<span class="th">' + picHtml(w.word) + '</span>'; }
  function drawHome() {
    drawOpts();
    var h = BUILTIN.map(function (b) {
      var th = b.thumbs ? b.thumbs.map(function (w) { return '<span class="th">' + picHtml(w) + '</span>'; }) : b.words.slice(0, 4).map(function (w) { return '<span class="th">' + picHtml(w.word, w.pic) + '</span>'; });
      var n = b.words ? b.words.length + '개' : '수준마다 5~9개';
      return '<article class="pk pk-b" data-id="' + b.id + '"><div class="pk-th">' + th.join('') + '</div><div class="pk-t"><b>' + esc(b.name) + '</b><small>' + esc(n) + ' · 기본 꾸러미</small></div>' +
        '<div class="pk-bt"><button type="button" class="btn pri" data-start="' + b.id + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>시작</button>' +
        '<button type="button" class="btn" data-sheet="' + b.id + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7"/></svg>학습지</button></div></article>';
    });
    list.packs.forEach(function (p) {
      var th = p.words.slice(0, 4).map(thumbCell); while (th.length < 4) th.push('<span class="th empty"></span>');
      h.push('<article class="pk" data-id="' + esc(p.id) + '"><div class="pk-th">' + th.join('') + '</div><div class="pk-t"><b>' + esc(p.name) + '</b><small>' + p.words.length + '개 · 내가 만든 꾸러미</small></div>' +
        '<div class="pk-bt"><button type="button" class="btn pri" data-start="' + esc(p.id) + '"' + (p.words.length ? '' : ' disabled') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>시작</button>' +
        '<button type="button" class="btn" data-edit="' + esc(p.id) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.6L15.8 4.8a2.2 2.2 0 013.1 0l.3.3a2.2 2.2 0 010 3.1L8.6 18.8z"/></svg>고치기</button></div></article>');
    });
    h.push('<button type="button" class="pk pk-new" id="btnNewPack"><span class="pk-plus" aria-hidden="true">＋</span><b>새 꾸러미 만들기</b><small>사진·그림에 이름을 붙여요</small></button>');
    var el = $('packs'); el.innerHTML = h.join(''); fillThumbs(el);
  }
  $('packs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'btnNewPack') return newPack();
    if (b.dataset.start) return startPack(b.dataset.start);
    if (b.dataset.edit) return go('pack=' + b.dataset.edit);
    if (b.dataset.sheet) return openSheet(b.dataset.sheet);
  });
  function newPack(then) {
    return ask({ title: '새 꾸러미 이름', text: '예: 우리 반 물건, 과일, 가족', input: '', ok: '만들기' }).then(function (v) {
      if (v == null) return null;
      var p = S.addPack(list, S.cleanName(v)); if (!p) { toast('꾸러미가 너무 많아요', true); return null; }
      save(); if (then) return then(p); go('pack=' + p.id); return p;
    });
  }

  /* ═════ 꾸러미 고치기 ═════ */
  var curPack = null;
  function drawPack(id) {
    var p = S.findPack(list, id); if (!p) { go(''); return; }
    curPack = p; $('packTitle').textContent = p.name;
    var i = list.packs.indexOf(p); $('btnPackUp').disabled = i <= 0; $('btnPackDown').disabled = i >= list.packs.length - 1;
    $('btnPackStart').disabled = !p.words.length; $('btnPackSheet').disabled = !p.words.length; $('btnPackExport').disabled = !p.words.length;
    $('packHint').textContent = p.words.length ? '낱말 ' + p.words.length + '개 · 활동은 한 번에 3개씩 차례로 나와요 · 그림을 누르면 읽어 줘요' : '아직 낱말이 없어요. 「낱말 넣기」로 사진과 이름을 넣어 주세요.';
    var h = p.words.map(function (w, k) {
      return '<div class="wd" data-w="' + esc(w.id) + '"><button type="button" class="wd-pic" data-say="' + esc(w.say || w.word) + '" aria-label="' + esc(w.word) + ' 읽어 주기">' + (w.photo ? '<span class="th" data-wid="' + esc(w.id) + '" data-alt="' + esc(w.word) + '">' + picHtml(w.word) + '</span>' : '<span class="th">' + picHtml(w.word) + '</span>') + '</button>' +
        '<b class="wd-t"' + (w.word.length >= 11 ? ' data-l="xl"' : w.word.length >= 7 ? ' data-l="l"' : '') + '>' + esc(w.word) + '</b><small>' + w.word.length + '글자' + (w.photo ? '' : ' · 글자 카드') + '</small><div class="wd-bt">' +
        '<button type="button" class="btn sq" data-wup="' + esc(w.id) + '" aria-label="' + esc(w.word) + ' 앞으로"' + (k ? '' : ' disabled') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
        '<button type="button" class="btn sq" data-wed="' + esc(w.id) + '" aria-label="' + esc(w.word) + ' 고치기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.6L15.8 4.8a2.2 2.2 0 013.1 0l.3.3a2.2 2.2 0 010 3.1L8.6 18.8z"/></svg></button>' +
        '<button type="button" class="btn sq warn" data-wdel="' + esc(w.id) + '" aria-label="' + esc(w.word) + ' 지우기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/></svg></button>' +
        '<button type="button" class="btn sq" data-wdn="' + esc(w.id) + '" aria-label="' + esc(w.word) + ' 뒤로"' + (k < p.words.length - 1 ? '' : ' disabled') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div></div>';
    });
    h.push('<button type="button" class="wd wd-new" id="btnWordNew"><span class="pk-plus" aria-hidden="true">＋</span><b>낱말 넣기</b></button>');
    var el = $('words'); el.innerHTML = h.join(''); fillThumbs(el);
  }
  $('words').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !curPack) return; var p = curPack;
    if (b.id === 'btnWordNew') return go('add=' + p.id);
    if (b.dataset.say) { if (!say(b.dataset.say)) toast('이 기기는 읽어 주기를 못 해요'); return; }
    if (b.dataset.wed) return go('edit=' + p.id + '/' + b.dataset.wed);
    if (b.dataset.wup || b.dataset.wdn) { S.moveWord(list, p.id, b.dataset.wup || b.dataset.wdn, b.dataset.wup ? -1 : 1); save(); drawPack(p.id); var f = doc.querySelector('[data-' + (b.dataset.wup ? 'wup' : 'wdn') + '="' + (b.dataset.wup || b.dataset.wdn) + '"]'); if (f && !f.disabled) f.focus(); return; }
    if (b.dataset.wdel) {
      var w = p.words.filter(function (x) { return x.id === b.dataset.wdel; })[0]; if (!w) return;
      ask({ title: '「' + w.word + '」 낱말을 지울까요?', text: '사진도 함께 지워져요. 되돌릴 수 없어요.', ok: '지우기', danger: true }).then(function (y) {
        if (!y) return; S.removeWord(list, p.id, w.id); save(); if (w.photo) photoDel([w.id]); drawPack(p.id); toast('「' + w.word + '」 낱말을 지웠어요');
      });
    }
  });
  $('btnPackStart').onclick = function () { if (curPack) startPack(curPack.id); };
  $('btnPackAdd').onclick = function () { if (curPack) go('add=' + curPack.id); };
  $('btnPackSheet').onclick = function () { if (curPack) openSheet(curPack.id); };
  $('btnPackExport').onclick = function () { if (curPack) exportPacks([curPack.id]); };
  $('btnPackUp').onclick = function () { if (curPack && S.movePack(list, curPack.id, -1)) { save(); drawPack(curPack.id); toast('앞으로 옮겼어요'); } };
  $('btnPackDown').onclick = function () { if (curPack && S.movePack(list, curPack.id, 1)) { save(); drawPack(curPack.id); toast('뒤로 옮겼어요'); } };
  $('btnRename').onclick = function () {
    if (!curPack) return; var p = curPack;
    ask({ title: '꾸러미 이름 바꾸기', input: p.name, ok: '바꾸기' }).then(function (v) { if (v == null || !v.trim()) return; S.renamePack(list, p.id, v); save(); drawPack(p.id); });
  };
  $('btnPackDel').onclick = function () {
    if (!curPack) return; var p = curPack;
    ask({ title: '「' + p.name + '」 꾸러미를 지울까요?', text: '낱말 ' + p.words.length + '개와 사진이 모두 지워져요. 되돌릴 수 없어요. 필요하면 먼저 「내보내기」로 파일을 남겨 두세요.', ok: '꾸러미 지우기', danger: true }).then(function (y) {
      if (!y) return; var ids = S.removePack(list, p.id); save(); photoDel(ids); toast('「' + p.name + '」 꾸러미를 지웠어요'); go('', true);
    });
  };

  /* ═════ 낱말 만들기: 사진 → 자르기 → 이름 ═════ */
  var A = { packId: null, wordId: null, step: 1, crop: null, blob: null, keepPhoto: false, noPhoto: false, url: '' };
  function addReset() { if (A.crop) { A.crop.destroy(); A.crop = null; } if (A.url) { URL.revokeObjectURL(A.url); A.url = ''; } A.blob = null; A.keepPhoto = false; A.noPhoto = false; }
  function showStep(n) {
    A.step = n; [1, 2, 3].forEach(function (k) { $('s' + k).hidden = k !== n; });
    Array.prototype.forEach.call(doc.querySelectorAll('.steps li'), function (li) { var s = +li.dataset.s; li.className = s === n ? 'on' : s < n ? 'done' : ''; if (s === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
  }
  function drawAdd(packId, wordId) {
    addReset(); A.packId = packId || null; A.wordId = wordId || null;
    var p = packId ? S.findPack(list, packId) : null, w = p && wordId ? p.words.filter(function (x) { return x.id === wordId; })[0] : null;
    if (wordId && !w) { go(packId ? 'pack=' + packId : ''); return; }
    $('addTitle').textContent = w ? '「' + w.word + '」 고치기' : p ? '「' + p.name + '」에 낱말 넣기' : '내 낱말 만들기';
    // 넣을 꾸러미 고르기(첫 화면에서 왔을 때만)
    $('addPackRow').hidden = !!p;
    if (!p) {
      var last = prefs().lastPack, opts = list.packs.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === last ? ' selected' : '') + '>' + esc(x.name) + ' (' + x.words.length + '개)</option>'; });
      opts.push('<option value="__new"' + (list.packs.length ? '' : ' selected') + '>＋ 새 꾸러미' + (list.packs.length ? ' 만들기' : ': 내 꾸러미') + '</option>');
      $('addPack').innerHTML = opts.join('');
    }
    $('inName').value = w ? (w.say || w.word) : ''; nameCheck();
    if (w) { A.keepPhoto = !!w.photo; A.noPhoto = !w.photo; setNamePic(w); showStep(3); }
    else showStep(1);
  }
  function setNamePic(w) {
    var el = $('namePic');
    if (A.url) { el.innerHTML = '<img src="' + esc(A.url) + '" alt="자른 사진">'; return; }
    if (w && w.photo) { el.innerHTML = '<span class="th" data-wid="' + esc(w.id) + '" data-alt="' + esc(w.word) + '"></span>'; fillThumbs(el); return; }
    var c = S.checkWord($('inName').value); el.innerHTML = '<span class="th">' + picHtml(c.word || '가') + '</span><small>글자 카드</small>';
  }
  function takeFile(f) {
    if (!f) return;
    if (!/^image\//.test(f.type || '') && !/\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(f.name || '')) { toast('사진·그림 파일만 쓸 수 있어요', true); return; }
    if (f.size > 40 * 1024 * 1024) { toast('파일이 너무 커요(40MB 넘음)', true); return; }
    toast('사진을 여는 중이에요…');
    global.JMCrop.load(f).then(function (img) {
      addReset(); showStep(2); $('zRange').value = 1;
      A.crop = global.JMCrop.open($('crop'), img, { onChange: function (s) { $('zRange').value = s.s; } });
      $('toast').hidden = true;
    }, function () { toast('이 사진 형식은 열 수 없어요. JPG·PNG 로 바꿔 주세요', true); });
  }
  $('inCam').onchange = function () { takeFile(this.files[0]); this.value = ''; };
  $('inFile').onchange = function () { takeFile(this.files[0]); this.value = ''; };
  $('btnPaste').onclick = function () {
    if (!navigator.clipboard || !navigator.clipboard.read) { toast('Ctrl+V(길게 눌러 붙여넣기)로 붙여 넣어 주세요'); return; }
    navigator.clipboard.read().then(function (items) {
      for (var i = 0; i < items.length; i++) { var t = items[i].types.filter(function (x) { return /^image\//.test(x); })[0]; if (t) return items[i].getType(t).then(function (b) { takeFile(new File([b], 'paste.' + t.split('/')[1], { type: t })); }); }
      toast('복사한 그림이 없어요. 그림을 복사한 뒤 다시 눌러 주세요');
    }).catch(function () { toast('붙여넣기를 허락하지 않았어요. Ctrl+V 로 붙여 넣어 주세요'); });
  };
  doc.addEventListener('paste', function (e) {
    if (curView !== 'add' || A.step === 3 && doc.activeElement === $('inName')) return;
    var it = e.clipboardData && Array.prototype.filter.call(e.clipboardData.items || [], function (x) { return x.kind === 'file' && /^image\//.test(x.type); })[0];
    if (it) { e.preventDefault(); takeFile(it.getAsFile()); }
  });
  var drop = $('vAdd');
  drop.addEventListener('dragover', function (e) { if (A.step !== 1) return; e.preventDefault(); $('drop').classList.add('over'); });
  drop.addEventListener('dragleave', function () { $('drop').classList.remove('over'); });
  drop.addEventListener('drop', function (e) { if (A.step !== 1) return; e.preventDefault(); $('drop').classList.remove('over'); var f = e.dataTransfer && e.dataTransfer.files[0]; takeFile(f); });
  $('btnNoPhoto').onclick = function () { addReset(); A.noPhoto = true; setNamePic(null); showStep(3); $('inName').focus(); };
  $('zRange').oninput = function () { if (A.crop) A.crop.zoom(+this.value); };
  $('zIn').onclick = function () { if (A.crop) A.crop.zoomBy(1.25); };
  $('zOut').onclick = function () { if (A.crop) A.crop.zoomBy(0.8); };
  $('zRot').onclick = function () { if (A.crop) A.crop.rotate(); };
  $('btnRepick').onclick = function () { addReset(); showStep(1); };
  $('btnCropOk').onclick = function () {
    if (!A.crop) return; var b = this; b.disabled = true;
    A.crop.toBlob(512).then(function (blob) {
      b.disabled = false; if (!blob) { toast('사진을 줄이지 못했어요. 다른 사진으로 해 주세요', true); return; }
      A.crop.destroy(); A.crop = null; A.blob = blob; A.noPhoto = false; A.keepPhoto = false; if (A.url) URL.revokeObjectURL(A.url); A.url = URL.createObjectURL(blob);
      setNamePic(null); showStep(3); $('nameMsg').dataset.size = kb(blob.size); nameCheck(); $('inName').focus();
    }, function () { b.disabled = false; toast('사진을 줄이지 못했어요', true); });
  };
  $('btnPhotoAgain').onclick = function () { addReset(); showStep(1); };
  function havesFor() {
    var pid = A.packId || $('addPack').value, p = S.findPack(list, pid); if (!p) return { have: [] };
    var self = A.wordId ? (p.words.filter(function (x) { return x.id === A.wordId; })[0] || {}).word : undefined;
    return { have: p.words.map(function (w) { return w.word; }), self: self };
  }
  function nameCheck() {
    var v = $('inName').value, c = S.checkWord(v, havesFor()), m = $('nameMsg');
    if (!v.trim()) { m.textContent = '한글로 1~15글자 · 띄어쓰기는 빼고 만들어요'; m.className = 'name-msg'; }
    else { m.textContent = c.ok ? (c.msg || '좋아요! 「' + c.word + '」 ' + c.word.length + '글자') : c.msg; m.className = 'name-msg ' + (c.ok ? (c.fixed ? 'fix' : 'ok') : 'bad'); }
    var sp = $('nameSplit');
    if (c.word && c.word.length >= L.LONG_MIN) sp.textContent = '긴 낱말은 덩어리로 나눠 만들어요: ' + L.splitWord(c.word).map(function (x) { return x.text; }).join(' · ');
    else sp.textContent = '';
    $('btnSave').disabled = $('btnSaveMore').disabled = !c.ok;
    if (A.noPhoto && !A.url) setNamePic(null);
    return c;
  }
  $('inName').addEventListener('input', nameCheck);
  $('inName').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (!$('btnSave').disabled) $('btnSave').click(); } });
  $('addPack').addEventListener('change', nameCheck);
  $('btnSay').onclick = function () { var c = S.checkWord($('inName').value); if (!c.word) { toast('먼저 이름을 써 주세요'); return; } if (!say(c.say || c.word)) toast('이 기기는 읽어 주기를 못 해요'); };
  function saveWord(more) {
    var c = nameCheck(); if (!c.ok) { $('inName').focus(); return; }
    var pid = A.packId || $('addPack').value;
    var ready = pid === '__new' || !S.findPack(list, pid) ? (function () {
      var nm = list.packs.length ? null : '내 꾸러미';
      if (nm) { var p0 = S.addPack(list, nm); return Promise.resolve(p0); }
      return ask({ title: '새 꾸러미 이름', text: '예: 우리 반 물건, 과일, 가족', input: '', ok: '만들기' }).then(function (v) { return v == null ? null : S.addPack(list, S.cleanName(v)); });
    })() : Promise.resolve(S.findPack(list, pid));
    $('btnSave').disabled = $('btnSaveMore').disabled = true;
    ready.then(function (p) {
      if (!p) { nameCheck(); return; }
      setPref('lastPack', p.id);
      var r, hasPhoto = !!A.blob || (A.keepPhoto && !A.noPhoto);
      if (A.wordId) r = S.updateWord(list, p.id, A.wordId, $('inName').value, { photo: hasPhoto });
      else r = S.addWord(list, p.id, $('inName').value, { photo: !!A.blob });
      if (!r.ok) { save(); toast(r.msg, true); nameCheck(); return; }
      var wid = r.word.id, job = Promise.resolve();
      if (A.blob) { persist(); job = photoPut(wid, A.blob).catch(function () { r.word.photo = false; toast('사진을 저장하지 못했어요(이 브라우저 저장 공간). 글자 카드로 저장했어요', true); }); }
      else if (A.wordId && !hasPhoto) job = photoDel([wid]);
      return job.then(function () {
        save(); toast('「' + r.word.word + '」 저장했어요 · ' + p.name);
        if (more) { A.packId = A.packId || p.id; addReset(); $('inName').value = ''; A.wordId = null; nameCheck(); $('addPackRow').hidden = true; $('addTitle').textContent = '「' + p.name + '」에 낱말 넣기'; showStep(1); }
        else if (prevHash === 'pack=' + p.id && history.state && history.state.hg) history.back(); else go('pack=' + p.id, true);
      });
    }).catch(function () { nameCheck(); toast('저장하지 못했어요', true); });
  }
  $('btnSave').onclick = function () { saveWord(false); };
  $('btnSaveMore').onclick = function () { saveWord(true); };

  /* ═════ 학습(엔진 열기) ═════ */
  var learn = null;   // {api, urls}
  function wordsOfBuiltin(b) { return b.words ? b.words.map(function (w, i) { return { id: b.id + '-' + i, word: w.word, pic: w.pic, source: 'school' }; }) : null; }
  function startPack(id) {
    if (learn) return;
    var b = BUILTIN.filter(function (x) { return x.id === id; })[0], p = b ? null : S.findPack(list, id);
    if (!b && !p) return;
    if (p && !p.words.length) { toast('낱말을 먼저 넣어 주세요'); go('pack=' + p.id); return; }
    var urls = [];
    var load = b ? Promise.resolve(wordsOfBuiltin(b)) : Promise.all(p.words.map(function (w) {
      var it = { id: w.id, word: w.word, say: w.say || w.word, source: 'custom' };
      if (!w.photo) return it;
      return photoGet(w.id).then(function (blob) { if (blob) { var u = URL.createObjectURL(blob); urls.push(u); it.pic = u; } return it; });
    }));
    load.then(function (words) {
      var o = learnOpts(), name = b ? b.name : p.name;
      var opt = { title: name, level: o.level, scope: o.scope, input: o.input, onClose: function () { endLearn(true); } };
      if (words && words.length) opt.words = words;
      if (TEMPO) opt.tempo = TEMPO;
      learn = { urls: urls, id: id };
      if (location.hash !== '#learn') history.pushState({ hg: 1, learn: 1 }, '', location.pathname + location.search + '#learn');
      learn.api = F.open(doc.body, opt);
      doc.documentElement.classList.add('learning');
    });
  }
  function endLearn(fromEngine) {
    if (!learn) return; var l = learn; learn = null;
    doc.documentElement.classList.remove('learning');
    if (!fromEngine) try { l.api.close(true); } catch (e) {}
    setTimeout(function () { l.urls.forEach(function (u) { URL.revokeObjectURL(u); }); }, 500);
    if (fromEngine) { if (location.hash === '#learn') history.back(); else route(); }
  }

  /* ═════ 학습지(상황판 학습지 세트) ═════ */
  function openSheet(id) {
    var b = BUILTIN.filter(function (x) { return x.id === id; })[0], p = b ? null : S.findPack(list, id), words;
    if (b && b.builtin === 'basic') words = null; else words = (b ? b.words : p ? p.words : []).map(function (w) { return w.word; });
    var o = learnOpts(), tier = ['easy', 'normal', 'hard'][(o.level || 1) - 1];
    var u = '../weather/worksheet/hangul-sheets.html?tier=' + tier + '&scope=' + o.scope + (words && words.length ? '&words=' + encodeURIComponent(words.slice(0, 40).join(',')) : '&src=basic');
    var w = global.open(u, '_blank'); if (!w) location.href = u;
    if (p && p.words.some(function (x) { return x.photo; })) toast('학습지에는 낱말만 넘어가요(내 사진은 학습지에 나오지 않고 글자 카드·급식 사진으로 나와요)');
  }

  /* ═════ 내보내기·가져오기 ═════ */
  function blobToData(b) { return new Promise(function (ok) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { ok(null); }; r.readAsDataURL(b); }); }
  function exportPacks(ids) {
    var packs = ids && ids.length ? ids.map(function (id) { return S.findPack(list, id); }).filter(Boolean) : list.packs;
    if (!packs.length || !packs.some(function (p) { return p.words.length; })) { toast('내보낼 낱말이 없어요'); return; }
    var map = {}, jobs = [];
    packs.forEach(function (p) { p.words.forEach(function (w) { if (w.photo) jobs.push(photoGet(w.id).then(function (b) { return b ? blobToData(b) : null; }).then(function (d) { if (d) map[w.id] = d; })); }); });
    toast('파일을 만드는 중이에요…');
    Promise.all(jobs).then(function () {
      var text = JSON.stringify(S.exportDoc(list, packs.map(function (p) { return p.id; }), function (id) { return map[id] || null; }));
      var size = text.length, name = '글자짝꿍-' + (packs.length === 1 ? packs[0].name.replace(/[\\/:*?"<>|\s]+/g, '_') : '꾸러미' + packs.length + '개') + '-' + ymd() + '.json';
      var go2 = size > S.WARN_BYTES ? ask({ title: '파일이 커요(' + kb(size) + ')', text: '사진이 많아 파일이 커요. 메신저로 보내기 어려울 수 있어요. 그래도 저장할까요?', ok: '저장' }) : Promise.resolve(true);
      return go2.then(function (y) { if (y) download(text, name, size); });
    });
  }
  function download(text, name, size) {
    var blob = new Blob([text], { type: 'application/json' }), file = null;
    try { file = new File([blob], name, { type: 'application/json' }); } catch (e) {}
    var mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (mobile && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: '글자 짝꿍 꾸러미' }).then(function () { toast('꾸러미 파일을 보냈어요(' + kb(size) + ')'); }, function (e) { if (!e || e.name !== 'AbortError') saveAs(blob, name, size); });
      return;
    }
    saveAs(blob, name, size);
  }
  function saveAs(blob, name, size) {
    var u = URL.createObjectURL(blob), a = doc.createElement('a'); a.href = u; a.download = name; doc.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000); toast('「' + name + '」 파일로 저장했어요(' + kb(size) + ')');
  }
  $('btnImport').onclick = function () { $('fileImport').click(); };
  $('fileImport').onchange = function () {
    var f = this.files[0]; this.value = ''; if (!f) return;
    if (f.size > 80 * 1024 * 1024) { toast('파일이 너무 커요(80MB 넘음)', true); return; }
    f.text().then(importText, function () { toast('파일을 읽지 못했어요', true); });
  };
  function importText(text) {
    var r = S.importDoc(text, list);
    if (r.error) { toast(r.error, true); return Promise.resolve(r); }
    var jobs = [], nw = 0;
    r.added.forEach(function (a) { nw += a.pack.words.length; a.photos.forEach(function (ph) { jobs.push(global.fetch(ph.dataUrl).then(function (res) { return res.blob(); }).then(function (b) { return photoPut(ph.id, b); }).catch(function () { var w = a.pack.words.filter(function (x) { return x.id === ph.id; })[0]; if (w) w.photo = false; })); }); });
    if (jobs.length) persist();
    return Promise.all(jobs).then(function () {
      save(); drawHome();
      toast('꾸러미 ' + r.added.length + '개(낱말 ' + nw + '개)를 가져왔어요' + (r.skipped.length ? ' · 빠진 것 ' + r.skipped.length + '개: ' + r.skipped.slice(0, 3).map(function (s) { return (s.word || '?') + '(' + s.why + ')'; }).join(', ') : ''), !!r.skipped.length);
      return r;
    });
  }

  /* ═════ 교사용 기록 ═════ */
  function drawLog() {
    var log = []; try { log = JSON.parse(lsGet(F.LOGK) || '[]') || []; } catch (e) {}
    if (!Array.isArray(log) || !log.length) { $('logBox').innerHTML = '<p class="empty-t">아직 기록이 없어요. 꾸러미로 활동을 끝까지 하면 여기에 남아요.</p>'; $('btnLogClear').disabled = true; return; }
    $('btnLogClear').disabled = false;
    var wrong = {}, sum = 0; log.forEach(function (r) { sum += +r.stars || 0; Object.keys(r.wrong || {}).forEach(function (k) { wrong[k] = (wrong[k] || 0) + (+r.wrong[k] || 0); }); });
    var top = Object.keys(wrong).sort(function (a, b) { return wrong[b] - wrong[a]; }).slice(0, 6);
    var rows = log.slice().reverse().map(function (r) {
      var l = L.level(r.lv), st = +r.stars || 0, wk = Object.keys(r.wrong || {});
      return '<tr><td>' + esc((r.d || '').replace(/^\d{4}-/, '').replace('-', '/')) + '</td><td>' + esc(l ? l.name : '-') + '</td><td class="stars" aria-label="별 ' + st + '개">' + '★★★'.slice(0, st) + '<i>' + '★★★'.slice(st) + '</i></td><td>' + (+r.ind || 0) + ' / ' + (+r.n || 0) + '</td><td>' + (wk.length ? esc(wk.slice(0, 5).join(' ')) : '-') + '</td></tr>';
    }).join('');
    $('logBox').innerHTML = '<div class="log-sum"><span><b>' + log.length + '</b>회</span><span>평균 별 <b>' + (sum / log.length).toFixed(1) + '</b></span>' + (top.length ? '<span>자주 놓친 조각 <b>' + top.map(function (k) { return esc(k) + '(' + wrong[k] + ')'; }).join(' ') + '</b></span>' : '') + '</div>' +
      '<div class="log-tw"><table><thead><tr><th>날짜</th><th>수준</th><th>별</th><th>혼자 한 칸</th><th>놓친 조각</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  $('btnLogClear').onclick = function () {
    ask({ title: '기록을 지울까요?', text: '이 기기의 글자 짝꿍 기록(상황판 글자 짝꿍 기록 포함)이 모두 지워져요.', ok: '지우기', danger: true }).then(function (y) {
      if (!y) return; lsSet(F.LOGK, '[]'); F.saveRec({ days: {} }); drawLog(); toast('기록을 지웠어요');
    });
  };

  /* ═════ 설정 ═════ */
  var instEvt = null;
  global.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); instEvt = e; drawInstall(); });
  global.addEventListener('appinstalled', function () { instEvt = null; drawInstall(); toast('앱으로 설치했어요'); });
  function standalone() { try { return global.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } }
  function drawInstall() {
    var b = $('btnInstall'), t = $('instText'), ios = /iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    b.hidden = !instEvt;
    if (standalone()) t.textContent = '이미 앱으로 열려 있어요. 인터넷이 없어도 열려요.';
    else if (instEvt) t.textContent = '「앱으로 설치」를 누르면 홈 화면·바탕화면에 「글자 짝꿍」 아이콘이 생겨요.';
    else if (ios) t.textContent = '사파리 아래쪽 공유 단추(□↑) → 「홈 화면에 추가」를 누르면 「글자 짝꿍」 아이콘이 생겨요.';
    else t.textContent = '크롬·엣지 주소 줄 오른쪽 끝 ⋮ → 「앱 설치」(또는 「홈 화면에 추가」)를 누르면 아이콘이 생겨요.';
  }
  $('btnInstall').onclick = function () { if (!instEvt) return; instEvt.prompt(); instEvt.userChoice.then(function () { instEvt = null; drawInstall(); }, function () {}); };
  function drawSet() {
    drawInstall(); $('verText').textContent = global.HG_V + ' (엔진 ' + (BV || '-') + ')';
    var nw = 0, np = 0; list.packs.forEach(function (p) { nw += p.words.length; p.words.forEach(function (w) { if (w.photo) np++; }); });
    var info = '내 꾸러미 ' + list.packs.length + '개 · 낱말 ' + nw + '개 · 사진 ' + np + '장';
    $('storeInfo').textContent = info;
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(function (e) { if (e && e.usage != null) $('storeInfo').textContent = info + ' · 이 사이트가 쓰는 공간 약 ' + kb(e.usage); }).catch(function () {});
    $('btnExportAll').disabled = !nw;
  }
  (function () {   // 설정: 「모든 내 꾸러미 내보내기」 단추(개인정보 카드 안)
    var b = doc.createElement('button'); b.type = 'button'; b.className = 'btn big'; b.id = 'btnExportAll'; b.textContent = '모든 내 꾸러미 내보내기';
    b.onclick = function () { exportPacks(null); }; $('storeInfo').parentNode.appendChild(b);
  })();
  $('btnWipe').onclick = function () {
    if (!list.packs.length) { toast('지울 꾸러미가 없어요'); return; }
    ask({ title: '내 꾸러미를 모두 지울까요?', text: '꾸러미 ' + list.packs.length + '개와 사진이 모두 지워져요. 되돌릴 수 없어요.', ok: '모두 지우기', danger: true }).then(function (y) {
      if (!y) return; list = S.empty(); save(); photoClear(); drawSet(); toast('내 꾸러미를 모두 지웠어요');
    });
  };

  /* ═════ 개발자에게 의견 보내기(상황판 공용 모듈) ═════ */
  function fbReady() { return !!(global.JMFeedback && typeof global.JMFeedback.open === 'function'); }
  function fbShow() {
    var on = fbReady(); Array.prototype.forEach.call(doc.querySelectorAll('[data-fb]'), function (b) { b.hidden = !on; }); $('fbNone').hidden = on;
    // 안내 멘트: 오픈채팅(카카오톡 1:1 「지구별 LAB」)으로 받을 때만. 서버로 받는 설정이면 첫 화면 줄은 숨기고 설정 카드는 원래 글
    var oc = ''; try { oc = on && global.JMFeedback.openchatUrl ? global.JMFeedback.openchatUrl() : ''; } catch (x) { oc = ''; }
    var g = oc && global.JMFeedback.guideText ? global.JMFeedback.guideText('글자 짝꿍') : '';
    Array.prototype.forEach.call(doc.querySelectorAll('[data-fb-guide]'), function (p) {
      if (p.classList.contains('fb-guide')) { p.textContent = g; p.hidden = !g; } else p.textContent = g || '불편한 점이나 바라는 점을 보내 주세요.';
    });
  }
  doc.addEventListener('click', function (e) { var b = e.target.closest('[data-fb]'); if (b && fbReady()) { try { global.JMFeedback.open({ app: '글자 짝꿍', title: VIEW_NM[curView] || '글자 짝꿍' }); } catch (x) { toast('의견 창을 열지 못했어요', true); } } });
  var VIEW_NM = { home: '첫 화면', pack: '꾸러미 고치기', add: '낱말 만들기', log: '교사용 기록', set: '설정' };
  function fbLoad() { fbShow(); if (!fbReady()) global.addEventListener('load', fbShow); }   // 모듈은 index.html 의 ../weather/js/feedback.js 줄이 불러요(없거나 못 받으면 단추 숨김)

  /* ═════ 화면 나누기(#) ═════ */
  var curView = 'home', curHash = '', prevHash = '';
  function show(v) {
    curView = v;
    Array.prototype.forEach.call(doc.querySelectorAll('.view'), function (s) { s.hidden = s.dataset.view !== v; });
    global.scrollTo(0, 0);
  }
  /** 화면 옮기기: 앱 안에서 넣은 기록에는 state.hg 표시 → 「뒤로」 단추가 history.back() 을 써도 앱 밖으로 나가지 않아요 */
  function go(h, replace) {
    var url = location.pathname + location.search + (h ? '#' + h : '');
    if (replace) history.replaceState(history.state, '', url); else if (decodeURIComponent(location.hash.replace(/^#/, '')) !== h) history.pushState({ hg: 1 }, '', url);
    route();
  }
  function parentOf(h) { var m = /^(?:add|edit)=([^/]+)/.exec(h); return m && S.findPack(list, m[1]) ? 'pack=' + m[1] : ''; }
  function back() { if (history.state && history.state.hg) history.back(); else go(parentOf(curHash), true); }
  function route() {
    var h = decodeURIComponent(location.hash.replace(/^#/, '')), m;
    if (learn && h !== 'learn') endLearn(false);
    if (h === 'learn') { if (!learn) go('', true); return; }
    if (h !== curHash) { prevHash = curHash; curHash = h; }
    if (A.crop && !/^(add|edit)/.test(h)) addReset();
    if ((m = /^pack=(.+)$/.exec(h))) { show('pack'); drawPack(m[1]); }
    else if ((m = /^add(?:=(.+))?$/.exec(h))) { show('add'); drawAdd(m[1] && S.findPack(list, m[1]) ? m[1] : null); }
    else if ((m = /^edit=([^/]+)\/(.+)$/.exec(h))) { show('add'); drawAdd(m[1], m[2]); }
    else if (h === 'log') { show('log'); drawLog(); }
    else if (h === 'set') { show('set'); drawSet(); }
    else { show('home'); drawHome(); }
  }
  global.addEventListener('popstate', route);   // 폰 「뒤로」 키·주소 꼬리 바꾸기(같은 문서 안 이동은 popstate 한 번)
  doc.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]'); if (g) { go(g.dataset.go); return; }
    if (e.target.closest('[data-back]')) back();
  });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !learn && $('dlg').hidden && curView !== 'home') back(); });
  // 다른 탭(같은 기기)에서 꾸러미를 고치면 이 화면도 맞춰요
  global.addEventListener('storage', function (e) { if (e.key === LS_PACKS) { list = S.load(e.newValue); if (!learn) route(); } });

  /* ═════ 서비스 워커(인터넷 없이 다시 열기) ═════ */
  function swReg() {
    if (!('serviceWorker' in navigator) || Q.get('sw') === 'off' || location.protocol === 'file:') return;
    navigator.serviceWorker.register('sw.js?v=' + encodeURIComponent(global.HG_V || '0')).then(function (reg) {
      function warm() {
        var w = reg.active || navigator.serviceWorker.controller; if (!w) return;
        var urls = [location.href.split('#')[0]].concat(performance.getEntriesByType('resource').map(function (r) { return r.name; }));
        w.postMessage({ type: 'hg-warm', urls: urls });
      }
      if (reg.active) warm(); else navigator.serviceWorker.ready.then(warm);
      global.addEventListener('load', function () { setTimeout(warm, 1500); });
    }).catch(function () {});
  }

  /* ═════ 시작 ═════ */
  if (!F || !L || !Wd || !S) { doc.body.innerHTML = '<p style="font:24px sans-serif;padding:32px">글자 짝꿍을 불러오지 못했어요. 인터넷에 연결한 뒤 새로고침해 주세요.</p>'; return; }
  if (location.hash === '#learn') history.replaceState(null, '', location.pathname + location.search);
  route(); fbLoad(); swReg();
  global.__hg = { list: function () { return list; }, learn: function () { return learn; }, store: S, importText: importText, photoGet: photoGet, view: function () { return curView; } };
})(window);
