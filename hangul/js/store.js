/*
 * store.js — 「글자 짝꿍」 단독 앱의 낱말·꾸러미 규칙 한 곳 (서울정문학교) · 바닐라 JS · UMD(node 시험 가능)
 * ------------------------------------------------------------
 *   JMHangulStore.checkWord(글, {have:[이미 있는 낱말]}) → {ok, word, say, msg, fixed}
 *       한글 완성 글자만 · 1~15글자 · 괄호·숫자·기호·영어는 지우고(normalizeMenu 같은 정리) 띄어쓰기는 뺀 낱말 · 「ㅅㅏ」 같은 낱자는 고쳐 달라고 해요
 *   JMHangulStore.empty() / load(문자열) / dump(목록)      꾸러미 목록(localStorage 'jm-hangul-app.packs' 의 내용) — 깨진 값도 안전하게 정리
 *   JMHangulStore.addPack(목록, 이름) / renamePack / movePack / removePack / addWord / updateWord / removeWord / moveWord
 *   JMHangulStore.exportDoc(목록, [꾸러미 id], photoOf(낱말 id) → dataURL|null) → 내보내기 문서(객체, JSON.stringify 해서 .json 파일로)
 *   JMHangulStore.importDoc(문서|문자열, 목록) → {list, added:[{pack, photos:[{id, dataUrl}]}], skipped:[{word, why}], error?}
 *   JMHangulStore.sizeOf(문자열) · FORMAT · MAX_LEN · MAX_PHOTO_BYTES · WARN_BYTES
 * 사진 Blob 은 이 파일이 다루지 않아요(브라우저 IndexedDB 는 js/app.js). 여기서는 낱말 항목의 photo:true 표시만.
 * 사진·이름은 이 기기에만 저장해요(서버로 보내지 않아요).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.JMHangulStore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var FORMAT = 'jm-hangul-pack', VERSION = 1, MAX_LEN = 15, MAX_NAME = 20, MAX_PACKS = 60, MAX_WORDS = 80;
  var MAX_PHOTO_BYTES = 1.5 * 1024 * 1024;   // 가져올 때 사진 하나(dataURL 글자 수) 한도
  var WARN_BYTES = 8 * 1024 * 1024;           // 내보내기 파일이 이보다 크면 경고

  function now() { return Date.now(); }
  var seq = 0;
  function uid(p) { seq = (seq + 1) % 1e6; return (p || 'x') + '-' + now().toString(36) + '-' + seq.toString(36) + Math.floor(Math.random() * 1296).toString(36); }

  /* ───── 낱말 검증 ───── */
  /** 괄호 안 글 지우기(겹괄호 포함) — 「사과(국내산)」 → 「사과」 */
  function dropBrackets(s) {
    for (var g = 0; g < 4; g++) s = s.replace(/[(（\[［{〔〈<《【][^()（）\[\]［］{}〔〕〈〉<>《》【】]*[)）\]］}〕〉>》】]/g, ' ');
    return s.replace(/[(（\[［{〔〈《【].*$/g, ' ');
  }
  function checkWord(raw, o) {
    o = o || {};
    var s = String(raw == null ? '' : raw); if (s.normalize) s = s.normalize('NFC');   // 맥·아이폰에서 붙여 넣은 풀어 쓴 한글(NFD)도 완성 글자로
    var t = s.trim();
    if (!t) return { ok: false, word: '', say: '', msg: '낱말(이름)을 써 주세요', fixed: false };
    if (/[ㄱ-ㆎ]/.test(t)) return { ok: false, word: '', say: '', msg: '「ㄱ」「ㅏ」 같은 낱자가 있어요. 다 완성된 글자로 써 주세요', fixed: false };
    var noBr = dropBrackets(t);
    var say = noBr.replace(/[^가-힣\s]/g, ' ').replace(/\s+/g, ' ').trim();
    var word = say.replace(/\s+/g, '');
    if (!word) return { ok: false, word: '', say: '', msg: '한글 글자만 쓸 수 있어요', fixed: false };
    if (word.length > MAX_LEN) return { ok: false, word: word, say: say, msg: MAX_LEN + '글자까지 쓸 수 있어요(지금 ' + word.length + '글자)', fixed: false };
    var have = (o.have || []).filter(function (w) { return w !== o.self; });
    if (have.indexOf(word) >= 0) return { ok: false, word: word, say: say, msg: '「' + word + '」는 이 꾸러미에 벌써 있어요', fixed: false };
    var fixed = word !== t;
    return { ok: true, word: word, say: say === word ? word : say, msg: fixed ? '한글만 남겨 「' + word + '」(으)로 저장해요' : '', fixed: fixed };
  }
  function cleanName(n, def) {
    var s = String(n == null ? '' : n).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
    return s || def || '내 꾸러미';
  }

  /* ───── 꾸러미 목록 ───── */
  function empty() { return { v: VERSION, packs: [] }; }
  function cleanWord(w) {
    if (!w || typeof w !== 'object') return null;
    var c = checkWord(w.word); if (!c.ok) return null;
    return { id: typeof w.id === 'string' && w.id ? w.id.slice(0, 60) : uid('w'), word: c.word, say: typeof w.say === 'string' && checkWord(w.say).word === c.word ? w.say.trim() : c.say, photo: !!w.photo, t: +w.t || now() };
  }
  function cleanPack(p) {
    if (!p || typeof p !== 'object') return null;
    var seen = {}, words = [];
    (Array.isArray(p.words) ? p.words : []).forEach(function (w) { var c = cleanWord(w); if (c && !seen[c.word] && words.length < MAX_WORDS) { seen[c.word] = 1; words.push(c); } });
    return { id: typeof p.id === 'string' && p.id ? p.id.slice(0, 60) : uid('p'), name: cleanName(p.name), words: words, t: +p.t || now() };
  }
  /** 저장된 글(JSON) → 목록. 깨졌으면 빈 목록 */
  function load(text) {
    var d; try { d = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { d = null; }
    var out = empty(); if (!d || typeof d !== 'object' || !Array.isArray(d.packs)) return out;
    var ids = {};
    d.packs.forEach(function (p) { var c = cleanPack(p); if (c && !ids[c.id] && out.packs.length < MAX_PACKS) { ids[c.id] = 1; out.packs.push(c); } });
    return out;
  }
  function dump(list) { return JSON.stringify(list || empty()); }
  function findPack(list, id) { for (var i = 0; i < list.packs.length; i++) if (list.packs[i].id === id) return list.packs[i]; return null; }
  function uniqueName(list, name, selfId) {
    var base = cleanName(name), n = base, k = 2;
    function taken(x) { return list.packs.some(function (p) { return p.name === x && p.id !== selfId; }); }
    while (taken(n)) n = base.slice(0, MAX_NAME - 4) + ' (' + (k++) + ')';
    return n;
  }
  function addPack(list, name) {
    if (list.packs.length >= MAX_PACKS) return null;
    var p = { id: uid('p'), name: uniqueName(list, name || '내 꾸러미'), words: [], t: now() };
    list.packs.push(p); return p;
  }
  function renamePack(list, id, name) { var p = findPack(list, id); if (!p) return null; p.name = uniqueName(list, name, id); p.t = now(); return p; }
  function movePack(list, id, d) {
    var i = list.packs.findIndex(function (p) { return p.id === id; }), j = i + d;
    if (i < 0 || j < 0 || j >= list.packs.length) return false;
    var t = list.packs[i]; list.packs[i] = list.packs[j]; list.packs[j] = t; return true;
  }
  /** 꾸러미 지우기 → 지운 꾸러미의 사진 낱말 id 목록(IndexedDB 에서 함께 지울 것) */
  function removePack(list, id) {
    var i = list.packs.findIndex(function (p) { return p.id === id; }); if (i < 0) return [];
    var p = list.packs.splice(i, 1)[0];
    return p.words.filter(function (w) { return w.photo; }).map(function (w) { return w.id; });
  }
  function addWord(list, packId, raw, o) {
    o = o || {};
    var p = findPack(list, packId); if (!p) return { ok: false, msg: '꾸러미가 없어요' };
    if (p.words.length >= MAX_WORDS) return { ok: false, msg: '한 꾸러미에는 낱말을 ' + MAX_WORDS + '개까지 넣어요' };
    var c = checkWord(raw, { have: p.words.map(function (w) { return w.word; }) }); if (!c.ok) return c;
    var w = { id: o.id || uid('w'), word: c.word, say: c.say, photo: !!o.photo, t: now() };
    p.words.push(w); p.t = now(); return { ok: true, word: w, msg: c.msg };
  }
  function updateWord(list, packId, wordId, raw, o) {
    o = o || {};
    var p = findPack(list, packId); if (!p) return { ok: false, msg: '꾸러미가 없어요' };
    var w = p.words.filter(function (x) { return x.id === wordId; })[0]; if (!w) return { ok: false, msg: '낱말이 없어요' };
    var c = checkWord(raw, { have: p.words.map(function (x) { return x.word; }), self: w.word }); if (!c.ok) return c;
    w.word = c.word; w.say = c.say; if (o.photo != null) w.photo = !!o.photo; w.t = now(); p.t = now();
    return { ok: true, word: w, msg: c.msg };
  }
  function removeWord(list, packId, wordId) {
    var p = findPack(list, packId); if (!p) return false;
    var i = p.words.findIndex(function (w) { return w.id === wordId; }); if (i < 0) return false;
    p.words.splice(i, 1); p.t = now(); return true;
  }
  function moveWord(list, packId, wordId, d) {
    var p = findPack(list, packId); if (!p) return false;
    var i = p.words.findIndex(function (w) { return w.id === wordId; }), j = i + d;
    if (i < 0 || j < 0 || j >= p.words.length) return false;
    var t = p.words[i]; p.words[i] = p.words[j]; p.words[j] = t; return true;
  }

  /* ───── 내보내기·가져오기(사진은 dataURL 로 같은 파일 안에) ───── */
  function sizeOf(s) { return typeof s === 'string' ? s.length : 0; }
  function exportDoc(list, ids, photoOf) {
    var packs = (ids && ids.length ? ids.map(function (id) { return findPack(list, id); }) : list.packs).filter(Boolean);
    return {
      format: FORMAT, v: VERSION, app: '글자 짝꿍', school: '서울정문학교', exported: new Date().toISOString(),
      note: '글자 짝꿍(https://viceom81.github.io/meal-tray/hangul/)의 「꾸러미 가져오기」로 여는 파일이에요. 사진이 들어 있으니 나눌 때 조심해 주세요.',
      packs: packs.map(function (p) {
        return { name: p.name, words: p.words.map(function (w) { var d = w.photo && photoOf ? photoOf(w.id) : null; var o = { word: w.word }; if (w.say && w.say !== w.word) o.say = w.say; if (d) o.photo = d; return o; }) };
      })
    };
  }
  var DATA_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  function importDoc(doc, list) {
    var d = doc; if (typeof doc === 'string') { try { d = JSON.parse(doc); } catch (e) { return { list: list, added: [], skipped: [], error: '파일을 읽지 못했어요(JSON 이 아니에요)' }; } }
    if (!d || typeof d !== 'object' || d.format !== FORMAT || !Array.isArray(d.packs)) return { list: list, added: [], skipped: [], error: '글자 짝꿍 꾸러미 파일이 아니에요' };
    if (+d.v > VERSION) return { list: list, added: [], skipped: [], error: '더 새 판에서 만든 파일이에요. 앱을 새로고침한 뒤 다시 해 주세요' };
    var added = [], skipped = [];
    d.packs.forEach(function (sp) {
      if (!sp || typeof sp !== 'object') return;
      var p = addPack(list, cleanName(sp.name, '가져온 꾸러미')); if (!p) { skipped.push({ word: String(sp.name || ''), why: '꾸러미가 너무 많아요' }); return; }
      var photos = [];
      (Array.isArray(sp.words) ? sp.words : []).forEach(function (sw) {
        var raw = sw && typeof sw === 'object' ? sw.word : sw;
        var ph = sw && typeof sw.photo === 'string' ? sw.photo : '';
        var okPhoto = ph && DATA_RE.test(ph) && ph.length <= MAX_PHOTO_BYTES * 1.37;
        if (ph && !okPhoto) skipped.push({ word: String(raw || ''), why: '사진이 맞지 않아 낱말만 가져왔어요' });
        var r = addWord(list, p.id, raw, { photo: !!okPhoto });
        if (!r.ok) { skipped.push({ word: String(raw == null ? '' : raw).slice(0, 20), why: r.msg }); return; }
        if (sw && typeof sw.say === 'string' && checkWord(sw.say).word === r.word.word) r.word.say = sw.say.trim().slice(0, 40);
        if (okPhoto) photos.push({ id: r.word.id, dataUrl: ph });
      });
      added.push({ pack: p, photos: photos });
    });
    return { list: list, added: added, skipped: skipped };
  }

  return { FORMAT: FORMAT, VERSION: VERSION, MAX_LEN: MAX_LEN, MAX_WORDS: MAX_WORDS, MAX_PACKS: MAX_PACKS, MAX_PHOTO_BYTES: MAX_PHOTO_BYTES, WARN_BYTES: WARN_BYTES,
    checkWord: checkWord, cleanName: cleanName, empty: empty, load: load, dump: dump, findPack: findPack, addPack: addPack, renamePack: renamePack, movePack: movePack, removePack: removePack,
    addWord: addWord, updateWord: updateWord, removeWord: removeWord, moveWord: moveWord, exportDoc: exportDoc, importDoc: importDoc, sizeOf: sizeOf, uid: uid };
});
