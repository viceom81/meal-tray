/*
 * dayset-logic.js — 「하루 열기」 하루 세트(시간대 카드) 순수 함수 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 화면(DOM)도 저장소(localStorage)도 모르는 계산만 모아 두었어요. node 로 시험해요: test/dayset/dayset.test.mjs
 * 세트 = js/dayopen.js 의 묶음(set): { id, name, slots:[활동 id | {t:'site'..} | {t:'gal'..} | null], ts, remind, acts, ex,
 *   (새로) icon:'e:🌞'|'i:btn_x.svg'|'' , sub:'부제(16자)', from:'HH:MM', to:'HH:MM', hidden:true|없음 }
 *   새 칸(icon·sub·from·to·hidden)은 없어도 돼요 → 예전 저장값은 그대로 읽혀요(cleanMeta 가 빈 값으로 채움 = 마이그레이션).
 * 쓰는 곳: js/dayopen.js(저장 읽기·카드 그리기) · js/dayset-edit.js(편집창 — 사이트·에이랩 칸 넣기 도우미 siteSlot·addExtra·checkNewSite·siteChoices 포함)
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.JMDaySetLogic = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var MAX_SETS = 10, MAX_SLOTS = 10, NAME_MAX = 8, NAME_HARD = 12, SUB_MAX = 16;
  var VALID_ID = /^[A-Za-z0-9_-]{1,40}$/;
  var KIND = 'jm-dayset';

  function str(v) { return typeof v === 'string' ? v : ''; }
  function cleanText(s, max) { return str(s).replace(/\s+/g, ' ').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max); }
  function cleanName(s, max) { return cleanText(s, max || NAME_HARD); }
  function cleanSub(s) { return cleanText(s, SUB_MAX); }

  // ── 시각 ──
  function parseHM(s) { var m = /^(\d{1,2}):(\d{2})$/.exec(str(s).trim()); if (!m) return null; var h = +m[1], n = +m[2]; return h < 24 && n < 60 ? h * 60 + n : null; }
  function fmtHM(min) { min = ((min % 1440) + 1440) % 1440; var h = Math.floor(min / 60), n = min % 60; return (h < 10 ? '0' : '') + h + ':' + (n < 10 ? '0' : '') + n; }
  function cleanHM(s) { var m = parseHM(s); return m == null ? '' : fmtHM(m); }
  // 시작·끝이 둘 다 있고 서로 달라야 범위. 아니면 둘 다 비움(수동).
  function cleanRange(from, to) { var a = cleanHM(from), b = cleanHM(to); return a && b && a !== b ? { from: a, to: b } : { from: '', to: '' }; }
  // 지금(분)이 [from, to) 안인가 — 자정을 넘는 범위(22:00~06:00)도 돼요
  function inRange(from, to, min) {
    var a = parseHM(from), b = parseHM(to); if (a == null || b == null || a === b) return false;
    return a < b ? min >= a && min < b : min >= a || min < b;
  }
  function rangeText(from, to) { return cleanRange(from, to).from ? from + '~' + to : ''; }

  // ── 아이콘: 'e:🌞'(이모지 1~2개) · 'i:btn_meal.png'(bar/icons 안 파일) ──
  function cleanIcon(v) {
    v = str(v);
    var m = /^i:([A-Za-z0-9_.-]{1,60})$/.exec(v);
    if (m) return /\.\./.test(m[1]) ? '' : v;
    m = /^e:(.{1,8})$/u.exec(v);
    if (!m) return '';
    var chars = Array.from(m[1]);
    if (chars.length > 2) return '';
    for (var i = 0; i < chars.length; i++) if (chars[i].charCodeAt(0) < 0x2190 || /[<>&"'`]/.test(chars[i])) return '';
    return v;
  }
  function parseIcon(v) { v = cleanIcon(v); return v ? { k: v.charAt(0), v: v.slice(2) } : null; }

  // ── 새 칸 정리(마이그레이션): 없는 값은 빈 값 ──
  function cleanMeta(x) {
    x = x || {}; var r = cleanRange(x.from, x.to);
    var o = { icon: cleanIcon(x.icon), sub: cleanSub(x.sub), from: r.from, to: r.to };
    if (x.hidden === true) o.hidden = true;
    return o;
  }

  // ── 칸(활동) 목록 ──
  // 문자열 id 만 검사해요(사이트·에이랩 칸 객체는 그대로 · 빈 칸 null 은 지워요). known(id)가 없으면 모양만 봐요.
  function normalizeSlots(slots, known, maxN) {
    var seen = {}, out = [];
    (Array.isArray(slots) ? slots : []).forEach(function (v) {
      if (out.length >= (maxN || MAX_SLOTS)) return;
      if (typeof v === 'string') {
        if (!VALID_ID.test(v) || v === 'site' || v === 'gal' || seen[v]) return;
        if (known && !known(v)) return;
        seen[v] = 1; out.push(v);
      } else if (v && typeof v === 'object' && (v.t === 'site' || v.t === 'gal')) out.push(v);
    });
    return out;
  }
  function slotKey(v) { return typeof v === 'string' ? v : v && typeof v === 'object' ? '@' + v.t + ':' + (v.u || v.id || '') : ''; }
  function hasSlot(slots, id) { return (slots || []).some(function (v) { return v === id; }); }
  function addSlot(slots, id, known, maxN) {
    var a = (slots || []).slice();
    if (a.length >= (maxN || MAX_SLOTS) || typeof id !== 'string' || hasSlot(a, id)) return a;
    if (!VALID_ID.test(id) || (known && !known(id))) return a;
    a.push(id); return a;
  }
  function removeAt(arr, i) { var a = (arr || []).slice(); if (i >= 0 && i < a.length) a.splice(i, 1); return a; }
  // 순서 이동: dir -1(앞으로) · +1(뒤로). 끝이면 그대로.
  function move(arr, i, dir) {
    var a = (arr || []).slice(), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || i >= a.length || j < 0 || j >= a.length) return a;
    var t = a[i]; a[i] = a[j]; a[j] = t; return a;
  }

  // ── 사이트·에이랩 칸(하루 고치기 「인터넷 사이트」·「에이랩」 묶음) ──
  // 칸 모양은 js/dayopen.js 그대로: { t:'site', u:주소, n:이름, ic?:그림 파일 } · { t:'gal', id, n }. 주소 검사는 dayopen 의 parseSite 를 넘겨받아 써요(같은 규칙).
  // 같은 사이트(주소)·같은 에이랩 작품은 한 하루에 한 칸만(slotKey 로 비교) · 10칸까지.
  var SITE_NAME_MAX = 8;
  function cleanFile(f) { return typeof f === 'string' && /^[A-Za-z0-9_.-]{1,60}$/.test(f) && !/\.\./.test(f) ? f : ''; }
  function siteSlot(u, n, ic) { var o = { t: 'site', u: str(u), n: cleanText(n, 20) }; if (cleanFile(ic)) o.ic = ic; return o; }
  function galSlot(id, n) { return { t: 'gal', id: str(id), n: cleanText(n, 20) }; }
  function hasExtra(slots, slot) { var k = slotKey(slot); return !!k && (slots || []).some(function (v) { return typeof v !== 'string' && slotKey(v) === k; }); }
  // → { slots, why:''|'dup'|'full'|'bad' } (원본은 안 바뀌어요)
  function addExtra(slots, slot, maxN) {
    var a = (slots || []).slice();
    if (!slot || typeof slot !== 'object' || !(slot.t === 'site' ? slot.u : slot.t === 'gal' ? slot.id : '')) return { slots: a, why: 'bad' };
    if (hasExtra(a, slot)) return { slots: a, why: 'dup' };
    if (a.length >= (maxN || MAX_SLOTS)) return { slots: a, why: 'full' };
    a.push(slot); return { slots: a, why: '' };
  }
  function removeExtra(slots, slot) { var k = slotKey(slot); return (slots || []).filter(function (v) { return typeof v === 'string' || slotKey(v) !== k; }); }
  // 「＋ 새 사이트」 검사: parse = JMDayOpen.parseSite(같은 규칙 — 주소 모양·아이디/비밀번호·상황판 자신 거절, 주소만 쓰면 https:// 를 붙여요) + 여기서는 https:// 만.
  //   → { ok, url, host, name(8자), err }
  function checkNewSite(raw, name, parse) {
    var t = str(raw).trim(), nm = cleanText(name, SITE_NAME_MAX), bad = function (m) { return { ok: false, url: '', host: '', name: nm, err: m }; };
    if (!t) return bad('사이트 주소를 넣어 주세요');
    if (/^http:\/\//i.test(t)) return bad('https:// 로 시작하는 주소만 넣을 수 있어요 (http:// 는 안 돼요)');
    if (typeof parse !== 'function') return bad('지금은 사이트를 넣을 수 없어요');
    var r = parse(t) || {};
    if (!r.ok) return bad(str(r.err).replace(/http:\/\/ 나 https:\/\/ 로 시작하는 주소만 돼요/, 'https:// 로 시작하는 주소만 돼요') || '주소를 다시 확인해 주세요');
    if (!/^https:\/\//i.test(str(r.url))) return bad('https:// 로 시작하는 주소만 넣을 수 있어요 (http:// 는 안 돼요)');
    return { ok: true, url: r.url, host: str(r.host), name: nm, err: '' };
  }
  // 고를 사이트 목록: 지금 칸(draft) → 다른 하루의 사이트 칸 → 내 사이트 목록(이 기기) 순서로, 같은 주소는 하나만(이름·그림은 먼저 나온 것, 비면 뒤에서 채워요).
  //   lists: [[{ u|t:'site', n, ic? }…], …] · norm(u) → 정리된 주소 | ''(못 쓰는 주소는 빼요)
  function siteChoices(lists, norm, maxN) {
    var by = {}, out = [];
    (lists || []).forEach(function (l) {
      (Array.isArray(l) ? l : []).forEach(function (v) {
        if (!v || typeof v !== 'object' || (v.t && v.t !== 'site') || typeof v.u !== 'string') return;
        var u = norm ? norm(v.u) : v.u; if (!u) return;
        var o = by[u]; if (!o) { if (out.length >= (maxN || 40)) return; o = by[u] = { u: u, n: '', ic: '' }; out.push(o); }
        if (!o.n && v.n) o.n = cleanText(v.n, 20); if (!o.ic && cleanFile(v.ic)) o.ic = v.ic;
      });
    });
    return out;
  }
  function hostOf(u) { var m = /^https?:\/\/([^\/?#:]+)/i.exec(str(u)); return m ? m[1].toLowerCase().replace(/^www\./, '') : ''; }

  // ── 세트 개수 ──
  function canAdd(count) { return count < MAX_SETS; }
  function visible(sets) { return (sets || []).filter(function (x) { return x && !x.hidden; }); }
  function canHide(sets, id) { var v = visible(sets); return v.some(function (x) { return x.id === id; }) && v.length > 1; }
  function uniqName(base, names, max) {
    var b = cleanName(base, max || NAME_MAX) || '새 하루', n = 2, out = b;
    names = names || [];
    while (names.indexOf(out) >= 0 && n < 100) { var suf = ' ' + n++; out = b.slice(0, Math.max(1, (max || NAME_MAX) - suf.length)) + suf; }
    return out;
  }

  // ── 복제 · 처음 상태 ──
  function duplicate(set, newId, names) {
    var cp = JSON.parse(JSON.stringify(set));
    cp.id = newId; cp.name = uniqName(cleanName(set.name, NAME_MAX - 3) + ' 복사', names, NAME_MAX);
    cp.ts = ''; cp.hidden = false; delete cp.hidden; delete cp.ex;
    cp.remind = { on: false, time: (cp.remind && cp.remind.time) || '' };
    return cp;
  }
  // 기본 시간대 세트(defs: [{k,name,tip,slots}])는 이름·칸·부제·시각을 처음 값으로, 내가 만든 세트는 처음 예시 칸으로
  function restore(set, defs, fallbackSlots) {
    var d = null; (defs || []).forEach(function (t) { if (t.k === set.ts) d = t; });
    var r = JSON.parse(JSON.stringify(set));
    r.name = d ? d.name : r.name; r.slots = (d ? d.slots : fallbackSlots || []).slice();
    r.icon = ''; r.sub = ''; r.from = ''; r.to = ''; delete r.hidden; r.acts = {};
    return r;
  }

  // ── 지금 표시(★ 별) 규칙 ──
  // 시각 범위를 정한 세트는 범위로, 안 정한 시간대 세트는 시간대(tsKey, 종 시각 기준)로. 카드 순서대로 처음 맞는 것 하나.
  function pickNow(sets, min, tsKey) {
    var list = visible(sets);
    for (var i = 0; i < list.length; i++) {
      var x = list[i], hasR = !!(x.from && x.to && cleanRange(x.from, x.to).from);
      if (hasR ? inRange(x.from, x.to, min) : !!(tsKey && x.ts === tsKey)) return x.id;
    }
    return '';
  }
  function nowRule(x, tsTip) { // 편집창 미리보기 문장
    var r = cleanRange(x.from, x.to);
    if (r.from) return '「' + r.from + '~' + r.to + '」에 「지금」 표시가 붙어요' + (parseHM(r.from) > parseHM(r.to) ? ' (밤을 넘겨요)' : '');
    if (x.ts && tsTip) return '시간대 자동(' + tsTip + ')에 「지금」 표시가 붙어요';
    return '시각을 정하지 않았어요 — 「지금」 표시 없이 눌러서만 열려요';
  }

  // ── 마이그레이션: 어떤 저장값이든 새 형식 세트로 ──
  function migrate(x, newId, i) {
    x = x && typeof x === 'object' ? x : {};
    var o = { id: typeof x.id === 'string' && /^[\w-]{1,24}$/.test(x.id) ? x.id : newId,
      name: cleanName(x.name) || '하루 ' + ((i || 0) + 1), slots: normalizeSlots(x.slots, null), ts: str(x.ts) };
    var m = cleanMeta(x); for (var k in m) o[k] = m[k];
    if (x.remind && typeof x.remind === 'object') o.remind = { on: x.remind.on === true, time: /^\d{2}:\d{2}$/.test(str(x.remind.time)) ? x.remind.time : '' };
    if (x.acts && typeof x.acts === 'object') o.acts = x.acts;
    if (x.ex === true) o.ex = true;
    return o;
  }
  function migrateAll(sets, makeId) {
    var seen = {}, out = [];
    (Array.isArray(sets) ? sets : []).slice(0, MAX_SETS).forEach(function (x, i) {
      var o = migrate(x, makeId(), i); if (seen[o.id]) o.id = makeId(); seen[o.id] = 1; out.push(o);
    });
    return out;
  }

  // ── 내보내기 / 가져오기 ──
  // 내보내기: 사이트·에이랩 칸은 주소·기기 정보라 빼요(활동 id 만). 숨김·기본 세트 표시(ts)는 포함.
  function exportSets(sets) {
    return JSON.stringify({ kind: KIND, v: 1, sets: (sets || []).slice(0, MAX_SETS).map(function (x) {
      var m = cleanMeta(x);
      return { name: cleanName(x.name), icon: m.icon, sub: m.sub, from: m.from, to: m.to, ts: str(x.ts), hidden: m.hidden === true,
        slots: normalizeSlots(x.slots, null).filter(function (v) { return typeof v === 'string'; }) };
    }) }, null, 1);
  }
  // 가져오기 검사: { ok, sets:[…깨끗한 세트], notes:[알림 문장], error } — 잘못된 세트는 건너뛰고 알려요.
  // opts: known(id)(없는 활동 id 거르기) · tsKeys(허용 시간대 키)
  function parseImport(text, opts) {
    opts = opts || {}; var notes = [], data;
    var t = str(text).trim();
    if (!t) return { ok: false, sets: [], notes: notes, error: '붙여넣은 글이 없어요' };
    if (t.length > 60000) return { ok: false, sets: [], notes: notes, error: '글이 너무 길어요' };
    try { data = JSON.parse(t); } catch (e) { return { ok: false, sets: [], notes: notes, error: '하루 세트 글이 아니에요 (복사한 글을 처음부터 끝까지 붙여 넣어 주세요)' }; }
    if (!data || data.kind !== KIND || !Array.isArray(data.sets)) return { ok: false, sets: [], notes: notes, error: '하루 세트 글이 아니에요' };
    var out = [], tsOk = opts.tsKeys || ['morning', 'class', 'lunch', 'dismiss'];
    data.sets.forEach(function (x, i) {
      var who = '「' + (cleanName(x && x.name) || (i + 1) + '번째') + '」';
      if (out.length >= MAX_SETS) { if (out.length === MAX_SETS && !notes.some(function (n) { return /10개/.test(n); })) notes.push('하루는 10개까지라서 뒤의 것은 넣지 않았어요'); return; }
      if (!x || typeof x !== 'object') { notes.push((i + 1) + '번째는 모양이 달라서 건너뛰었어요'); return; }
      var rawName = str(x.name).replace(/[\u0000-\u001f\u007f]/g, '').trim();
      if (!rawName) { notes.push((i + 1) + '번째는 이름이 없어서 건너뛰었어요'); return; }
      if (Array.from(rawName).length > NAME_HARD) { notes.push(who + ' 이름이 ' + NAME_HARD + '자보다 길어서 건너뛰었어요'); return; }
      var rawSlots = Array.isArray(x.slots) ? x.slots : [], slots = normalizeSlots(rawSlots, opts.known);
      var dropped = rawSlots.filter(function (v) { return typeof v === 'string'; }).length - slots.length;
      if (dropped > 0) notes.push(who + ': 없는 활동·겹친 활동 ' + dropped + '개는 뺐어요');
      if (rawSlots.length > MAX_SLOTS) notes.push(who + ': 칸이 ' + MAX_SLOTS + '개를 넘어서 뒤는 뺐어요');
      var m = cleanMeta(x);
      if ((str(x.from) || str(x.to)) && !m.from) notes.push(who + ': 시각이 맞지 않아 시각 설정은 뺐어요');
      var o = { name: cleanName(rawName), slots: slots, ts: tsOk.indexOf(x.ts) >= 0 ? x.ts : '', icon: m.icon, sub: m.sub, from: m.from, to: m.to };
      if (x.hidden === true) o.hidden = true;
      out.push(o);
    });
    if (!out.length) return { ok: false, sets: [], notes: notes, error: '가져올 수 있는 하루가 없어요' };
    return { ok: true, sets: out, notes: notes, error: '' };
  }
  // 가져온 세트를 지금 목록에 적용: mode 'add'(덧붙임, 10개까지) | 'replace'(모두 바꿈). makeId() 로 id 를 새로.
  function applyImport(current, imported, mode, makeId) {
    var base = mode === 'replace' ? [] : (current || []).slice(), added = 0, ignored = 0, names = base.map(function (x) { return x.name; });
    imported.forEach(function (x) {
      if (base.length >= MAX_SETS) { ignored++; return; }
      var o = JSON.parse(JSON.stringify(x)); o.id = makeId(); o.name = uniqName(o.name, names, NAME_HARD); names.push(o.name);
      o.remind = { on: false, time: '' }; o.acts = {}; if (!o.slots.length) o.slots = [];
      base.push(o); added++;
    });
    if (!visible(base).length && base.length) delete base[0].hidden;
    return { sets: base, added: added, ignored: ignored };
  }

  return { MAX_SETS: MAX_SETS, MAX_SLOTS: MAX_SLOTS, NAME_MAX: NAME_MAX, NAME_HARD: NAME_HARD, SUB_MAX: SUB_MAX, KIND: KIND,
    cleanName: cleanName, cleanSub: cleanSub, parseHM: parseHM, fmtHM: fmtHM, cleanHM: cleanHM, cleanRange: cleanRange, inRange: inRange, rangeText: rangeText,
    cleanIcon: cleanIcon, parseIcon: parseIcon, cleanMeta: cleanMeta, normalizeSlots: normalizeSlots, slotKey: slotKey, hasSlot: hasSlot, addSlot: addSlot, removeAt: removeAt, move: move,
    canAdd: canAdd, visible: visible, canHide: canHide, uniqName: uniqName, duplicate: duplicate, restore: restore, pickNow: pickNow, nowRule: nowRule,
    migrate: migrate, migrateAll: migrateAll, exportSets: exportSets, parseImport: parseImport, applyImport: applyImport,
    SITE_NAME_MAX: SITE_NAME_MAX, cleanFile: cleanFile, siteSlot: siteSlot, galSlot: galSlot, hasExtra: hasExtra, addExtra: addExtra, removeExtra: removeExtra, checkNewSite: checkNewSite, siteChoices: siteChoices, hostOf: hostOf };
});
