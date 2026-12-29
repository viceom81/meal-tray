/*
 * setup-core.js — 학교 설정의 순수 함수(화면 없이 node 에서 시험): globalThis.JMSetup
 * 학교 설정 창(setup.html)과 학교 집(house.html)이 같이 써요. 설정은 이 기기에만 저장해요(학생·교사 정보 없음).
 * 설정 모양: { v:1, model:'school|class', tpl:'s1', mark:{day,night}|null, neis:{atpt,code,name}|null, name:'상황판에 쓸 이름',
 *             place:{sido,gu,lat,lon}|null, bells:[종, …]|null(1~4개),
 *             room:종 id|null(우리 교실이 따르는 종), bellAt:종을 마지막으로 고친 때(ms), rooms:['교실 이름',…]|null, done:선생님이 확인했나, at:고친 때(분) }  — 없는 칸은 학교 카드의 처음 값을 써요.
 * 종 하나: { id, grades:[1,2](없으면 특수학급 전용), arrive:등교 시각(분, 없으면 null), wait:등교 끝~1교시 사이, start:1교시 시각(분), n:교시 수, len:[교시마다 분], gap:[교시 사이 쉬는 분],
 *             after:점심이 몇 교시 뒤(0=없음), lunch:점심 분, pre·post:점심 앞뒤 쉬는 분, last:{1:월,…,5:금 마지막 교시} }
 *             옛 모양 bell:{low,high} 와 옛 주소(l=·h=)는 읽을 때 저절로 이 모양으로 바꿔요.
 * 학교 주소(link): 여러 학교가 같이 쓰는 집(card.open)은 주소 뒤 #s=… 로 어느 학교인지 알아요. 특수학교는 m=school 이 붙고 집도 달라요.
 * 학교마다 따로 있는 집(card.fixed = 그 학교의 주소 뒤 글): 그 학교로만 열려요. 다른 학교 주소가 붙어 와도 열지 않아요(docs/school-own-home.md 원칙 1).
 * 저장 소식(report): 여러 학교가 같이 쓰는 집에서 저장하면 통합 관리에 알려요. 학교·날씨 위치·건물·종 시간·교실 수·저장한 때만 가고, 교실 이름·손으로 적은 이름·마크·학생 정보는 안 가요.
 */
(function (root) {
  'use strict';
  var DAYS = [1, 2, 3, 4, 5], MARK_MAX = 200000;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function mins(v) { var m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(v || '')); return m ? +m[1] * 60 + +m[2] : -1; }
  function hhmm(t) { return pad(Math.floor(t / 60)) + ':' + pad(t % 60); }
  function int(v, a, b) { v = Number(v); return Math.floor(v) === v && v >= a && v <= b; }
  function line(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F\u200B-\u200F\u2028\u2029\uFEFF<>"`\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }

  var S = {
    KEY: function (id) { return 'jm.setup.' + id; },
    /** 특수학교 종 두 개(low·high)의 이름 */
    GROUPS: { school: { low: '초등 · 전공과', high: '중학 · 고등' } },
    /** 종 하나 만들기(모든 교시가 같은 길이) */
    bell: function (id, grades, o) {
      o = o || {}; var n = o.n || 6, len = [], gap = [], i;
      for (i = 0; i < n; i++) { len.push(o.len || 40); if (i) gap.push(o.rest == null ? 10 : o.rest); }
      return { id: id, grades: grades, arrive: o.arrive == null ? 530 : o.arrive, wait: 0, start: o.start == null ? 540 : o.start, n: n, len: len, gap: gap, after: o.after == null ? 4 : o.after, lunch: o.lunch || 50, pre: 0, post: 0, last: o.last || { 1: n, 2: n, 3: n, 4: n, 5: n } };
    },
    /** 종 시간 처음 값: 특수학급은 전 학년이 같은 종 하나, 특수학교는 점심이 3교시 뒤(low) · 4교시 뒤(high) */
    bellDefault: function (model) { return model === 'school' ? [S.bell('low', [], { after: 3 }), S.bell('high', [])] : [S.bell('all', [1, 2, 3, 4, 5, 6])]; },
    /** 옛 모양({arrive:'08:50',start,len,rest,after,lunch,last}) 하나 → 종. 틀리면 null */
    fromOld: function (id, grades, b) {
      if (!b || typeof b !== 'object' || mins(b.arrive) < 0 || mins(b.start) < 0 || !int(b.rest, 5, 40) || !int(b.after, 1, 7) || !b.last || !DAYS.every(function (d) { return int(b.last[d], 1, 8); })) return null;
      var last = {}; DAYS.forEach(function (d) { last[d] = +b.last[d]; }); var n = Math.max.apply(null, DAYS.map(function (d) { return last[d]; }));
      var o = S.bell(id, grades, { arrive: mins(b.arrive), start: mins(b.start), n: n, len: +b.len, rest: +b.rest, after: +b.after > n ? 0 : +b.after, lunch: +b.lunch, last: last }); return S.bellProblem(o) ? null : o;
    },
    /** 상황판 시정표 줄 → 종(상황판 「시정표 설정」에서 저장한 것·학교 카드의 시정표를 읽을 때). 못 읽으면 null */
    fromRows: function (id, grades, rows, last) {
      var o = { id: id, grades: grades.slice(), arrive: null, wait: 0, start: 0, n: 0, len: [], gap: [], after: 0, lunch: 50, pre: 0, post: 0, last: {} }, prev = 0, ready = null, was = '';
      for (var i = 0; i < (rows || []).length; i++) {
        var r = rows[i], a = mins(r.from), b = mins(r.to), k = r.kind || 'class';
        if (k === 'leave') continue; if (a < 0 || b <= a || a < prev) return null;
        if (k === 'arrive') { if (o.n || ready != null) return null; o.arrive = a; ready = b; }
        else if (k === 'lunch') { if (!o.n || o.after) return null; o.after = o.n; o.lunch = b - a; o.pre = a - prev; }
        else if (k === 'class') { if (!o.n) { o.start = a; if (ready != null) o.wait = a - ready; } else if (was === 'lunch') { o.post = a - prev; o.gap.push(-1); } else o.gap.push(a - prev); o.n++; o.len.push(b - a); }
        else return null;
        prev = b; was = k;
      }
      var usual = S.usual(o.gap.filter(function (g) { return g >= 0; }), 10); o.gap = o.gap.map(function (g) { return g < 0 ? usual : g; }); // 점심이 든 자리: 점심을 옮기면 되살아날 쉬는 시간
      DAYS.forEach(function (d) { o.last[d] = Math.min(o.n, +(last || {})[d] || o.n); });
      return S.bellProblem(o) ? null : o;
    },
    /** 학교 카드의 시정표 → 종 목록(못 읽으면 처음 값) */
    fromCard: function (card) {
      var B = card.bell || {}, G = B.gradeGroup || {}, out = Object.keys(B.tables || {}).map(function (k) { return S.fromRows(k, card.model === 'school' ? [] : [1, 2, 3, 4, 5, 6].filter(function (g) { return G[g] === k; }), B.tables[k], (B.dayLast || {})[k]); });
      return S.bellsProblem(out) ? S.bellDefault(card.model) : out;
    },
    /** 가장 많이 나오는 값(빠르게 맞추기 칸에 보여 줄 값) */
    usual: function (a, none) { var c = {}, top = none; a.forEach(function (x) { c[x] = (c[x] || 0) + 1; if (!(c[top] >= c[x])) top = x; }); return top; },
    /** 종 → 화면 줄(쉬는 시간 포함, 분): { k:'a|l|p0…', label, from, to } 또는 { gap:'pre|post|0…', v } */
    bellLines: function (b) {
      var o = [], t = b.start, i, L, v; if (b.arrive != null) o.push({ k: 'a', label: '등교', from: b.arrive, to: b.start - b.wait });
      for (i = 0; i < b.n; i++) {
        o.push({ k: 'p' + i, label: (i + 1) + '교시', from: t, to: t += b.len[i] }); L = b.after === i + 1;
        if (L) { if (b.pre) o.push({ gap: 'pre', v: b.pre }); t += b.pre; o.push({ k: 'l', label: '점심시간', from: t, to: t += b.lunch }); }
        if (i < b.n - 1) { v = L ? b.post : b.gap[i]; if (v || !L) o.push({ gap: L ? 'post' : String(i), v: v }); t += v; }
      }
      return o;
    },
    /** 종 → 상황판 시정표 줄 */
    bellRows: function (b) {
      return S.bellLines(b).filter(function (r) { return r.k; }).map(function (r) { var o = { from: hhmm(r.from), to: hhmm(r.to), label: r.label }; if (r.k === 'a') o.kind = 'arrive'; if (r.k === 'l') o.kind = 'lunch'; return o; });
    },
    /** 시각 하나 고치기: k 줄의 from/to 를 d 분만큼. 뒤 시간도 같이 밀려요. 시작을 앞당길 때 쉬는 시간이 모자라면 바로 앞 시간이 그만큼 짧아져요 */
    bellShift: function (b, k, f, d) {
      var o = clone(b), i = +k.slice(1), rest = function (g) { var v = g + d, over = Math.min(0, v); if (over) { if (k !== 'l' && o.after === i) o.lunch += over; else o.len[(k === 'l' ? o.after : i) - 1] += over; } return Math.max(0, v); };
      if (k === 'a') { if (f === 'from') o.arrive += d; else o.start += d; }
      else if (k === 'l') { if (f === 'to') o.lunch += d; else o.pre = rest(o.pre); }
      else if (f === 'to') o.len[i] += d; else if (!i) o.start += d; else if (o.after === i) o.post = rest(o.post); else o.gap[i - 1] = rest(o.gap[i - 1]);
      return o;
    },
    /** 쉬는 시간 하나 고치기 */
    bellGap: function (b, k, d) { var o = clone(b); if (k === 'pre' || k === 'post') o[k] = Math.max(0, o[k] + d); else o.gap[+k] = Math.max(0, o.gap[+k] + d); return o; },
    /** 빠르게 맞추기 한 칸. 하나씩 손으로 맞춘 다른 값은 그대로 남아요 */
    bellQuick: function (b, k, v) {
      var o = clone(b), was = S.bellUsual(b), swap = function (a, x) { return a.map(function (y) { return y === x ? v : y; }); };
      if (k === 'start') { if (o.arrive != null) o.arrive += v - o.start; o.start = v; }
      else if (k === 'len') o.len = swap(o.len, was.len); else if (k === 'gap') o.gap = swap(o.gap, was.gap); else if (k === 'lunch') o.lunch = v;
      else if (k === 'after') { o.after = v; o.pre = o.post = 0; }
      else if (k === 'n') {
        while (o.len.length < v) { o.len.push(was.len); o.gap.push(was.gap); }
        o.len.length = v; o.gap.length = Math.max(0, v - 1); o.n = v; if (o.after > v) o.after = v;
        DAYS.forEach(function (d) { o.last[d] = o.last[d] === b.n ? v : Math.min(v, o.last[d]); });
      }
      return o;
    },
    bellUsual: function (b) { return { n: b.n, start: b.start, len: S.usual(b.len, 40), gap: S.usual(b.gap.filter(function (g, i) { return i + 1 !== b.after; }), S.usual(b.gap, 10)), lunch: b.lunch, after: b.after }; },
    /** 맞지 않는 곳을 쉬운 말로. 괜찮으면 '' */
    bellProblem: function (b) {
      if (!b || typeof b !== 'object' || !/^[a-z][a-z0-9_]{0,15}$/.test(b.id) || !Array.isArray(b.grades) || !Array.isArray(b.len) || !Array.isArray(b.gap)) return '종 시간이 비어 있어요.';
      if (!int(b.n, 1, 8) || b.len.length !== b.n || b.gap.length !== b.n - 1) return '교시는 1교시에서 8교시까지 할 수 있어요.';
      if (!int(b.start, 1, 1439)) return '1교시 시각을 다시 봐 주세요.';
      if (!int(b.wait, 0, 600) || (b.arrive !== null && (!int(b.arrive, 0, 1439) || b.arrive >= b.start - b.wait))) return '등교는 1교시보다 빨라야 해요.';
      if (!b.len.every(function (x) { return int(x, 5, 240); })) return '수업은 5분보다 길어야 해요.';
      if (!b.gap.every(function (x) { return int(x, 0, 240); }) || !int(b.pre, 0, 240) || !int(b.post, 0, 240)) return '앞 시간과 겹쳐요. 앞 시간을 먼저 고쳐 주세요.';
      if (!int(b.lunch, 5, 240)) return '점심은 5분보다 길어야 해요.';
      if (!int(b.after, 0, b.n)) return '점심이 몇 교시 뒤인지 골라 주세요.';
      if (!DAYS.every(function (d) { return b.last && int(b.last[d], 1, b.n); })) return '요일마다 마지막 교시를 골라 주세요.';
      if (S.bellLines(b).some(function (r) { return r.to >= 1440; })) return '수업이 밤 12시를 넘어요. 시각을 다시 봐 주세요.';
      return '';
    },
    /** 종 목록 전체 확인: 1~4개, 이름·학년이 겹치지 않게 */
    bellsProblem: function (a) {
      if (!Array.isArray(a) || !a.length || a.length > 4) return '종 시간이 비어 있어요.';
      var ids = {}, gs = {}, bad = '';
      a.forEach(function (b) {
        bad = bad || S.bellProblem(b); if (bad) return; if (ids['_' + b.id]) bad = '종이 겹쳐요.'; ids['_' + b.id] = 1;
        b.grades.forEach(function (g) { if (!int(g, 1, 6) || typeof g !== 'number' || gs[g]) bad = '학년이 겹쳐요.'; gs[g] = 1; });
      });
      return bad;
    },
    /** [1,2,3] → 「1~3학년」, 없으면 「특수학급 전용」(상황판 「시정표 설정」과 같은 말) */
    gradeName: function (gs) {
      gs = gs.slice().sort(); if (!gs.length) return '특수학급 전용'; if (gs.length === 6) return '전 학년';
      return (gs.length > 1 && gs[gs.length - 1] - gs[0] === gs.length - 1 ? gs[0] + '~' + gs[gs.length - 1] : gs.join('·')) + '학년';
    },
    bellName: function (model, b) { return model === 'school' ? S.GROUPS.school[b.id] || '' : S.gradeName(b.grades); },
    /** 저장된 종 읽기(옛 모양 low·high 도). 하나라도 틀리면 null */
    cleanBells: function (set) {
      if (set.bells) return S.bellsProblem(set.bells) ? null : set.bells.map(function (b) { var l = {}; DAYS.forEach(function (d) { l[d] = b.last[d]; }); return { id: b.id, grades: b.grades.slice().sort(), arrive: b.arrive, wait: b.wait, start: b.start, n: b.n, len: b.len.slice(), gap: b.gap.slice(), after: b.after, lunch: b.lunch, pre: b.pre, post: b.post, last: l }; });
      if (!set.bell) return null; var sc = set.model === 'school', l = S.fromOld('low', sc ? [] : [1, 2, 3], set.bell.low), h = S.fromOld('high', sc ? [] : [4, 5, 6], set.bell.high); return l && h ? [l, h] : null;
    },
    /** 상황판 「시정표 설정」에서 저장한 것을 학교 설정에도 적어요(더 새것일 때만). 바뀔 것이 없으면 null */
    adopt: function (set, board, kit) {
      var s = S.clean(set, kit) || S.clean({ v: 1 }, kit); if (!board || !Array.isArray(board.groups) || !int(board.at, 1, 1e14) || board.at <= s.bellAt) return null;
      var a = board.groups.map(function (g) { return g && Array.isArray(g.grades) && Array.isArray(g.rows) ? S.fromRows(g.id, g.grades, g.rows, g.last) : null; });
      if (S.bellsProblem(a) || !a.some(function (b) { return b.id === board.room; })) return null;
      s.bells = a; s.room = board.room; s.bellAt = board.at; s.at = Math.max(s.at, Math.floor(board.at / 60000)); return s;
    },
    /** 그 학교만의 그림 틀(pics 의 only 가 학교 이름과 같은 것). 없으면 '' */
    ownPic: function (kit, name) { return Object.keys(kit.pics).filter(function (k) { return kit.pics[k].only && kit.pics[k].only === name; })[0] || ''; },
    /** 그 학교에 미리 넣어 둔 것(마크 mark · 학급명패 sign). 없으면 빈 칸 */
    ownKit: function (kit, set) { var k = set && set.neis && S.ownPic(kit, set.neis.name); return k ? kit.pics[k] : {}; },
    /** 이 학교가 고를 수 있는 그림 틀: 다른 학교만의 그림은 빼고, 그 학교만의 그림은 맨 앞에(대신하는 처음 틀은 빼요) */
    picsFor: function (kit, name) {
      var own = S.ownPic(kit, name), all = Object.keys(kit.pics).filter(function (k) { return !kit.pics[k].only && !(own && kit.pics[own].instead === k); });
      return own ? [own].concat(all) : all;
    },
    /** 저장된 설정 읽기: 틀린 칸은 버리고 맞는 칸만 남겨요. kit = { models, pics } */
    clean: function (set, kit) {
      if (!set || typeof set !== 'object' || set.v !== 1) return null;
      var out = { v: 1, model: has(kit.models, set.model) ? set.model : null, tpl: has(kit.pics, set.tpl) ? set.tpl : null, mark: null, neis: null, name: line(set.name, 14), place: null, bells: S.cleanBells(set), room: null, bellAt: int(set.bellAt, 1, 1e14) ? +set.bellAt : 0, rooms: S.roomNames(set.rooms), done: set.done === true, at: int(set.at, 0, 1e9) ? +set.at : 0 };
      var img = function (u) { return typeof u === 'string' && u.length < MARK_MAX && /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(u); };
      if (set.mark && img(set.mark.day) && img(set.mark.night)) out.mark = { day: set.mark.day, night: set.mark.night };
      var n = set.neis; if (n && /^[A-Z]\d{2}$/.test(n.atpt) && /^\d{7}$/.test(n.code) && line(n.name, 40)) out.neis = { atpt: n.atpt, code: n.code, name: line(n.name, 40) };
      if (out.neis) { // 학교만의 그림: 그 학교에서는 처음 틀 대신 저절로 나오고, 다른 학교에서는 쓰지 않아요
        var own = S.ownPic(kit, out.neis.name);
        if (own && (!out.tpl || out.tpl === kit.pics[own].instead)) out.tpl = own;
        else if (out.tpl && kit.pics[out.tpl].only && out.tpl !== own) out.tpl = null;
      }
      var p = set.place; if (p && typeof p.lat === 'number' && typeof p.lon === 'number' && p.lat > 32 && p.lat < 39.5 && p.lon > 123 && p.lon < 132.5 && line(p.gu, 20)) out.place = { sido: line(p.sido, 6), gu: line(p.gu, 20), lat: p.lat, lon: p.lon };
      if (out.bells ? out.bells.some(function (b) { return b.id === set.room; }) : set.room === 'low' || set.room === 'high') out.room = set.room;
      return out;
    },
    /** 교실 이름 1~8개(12자까지, 겹치지 않게). 하나도 없으면 null */
    roomNames: function (a) {
      var out = []; (Array.isArray(a) ? a : []).forEach(function (r) { r = Array.from(line(String(r == null ? '' : r).replace(/[&~]/g, ' '), 40)).slice(0, 12).join('').trim(); if (r && out.indexOf(r) < 0 && out.length < 8) out.push(r); });
      return out.length ? out : null;
    },
    /** 고른 학교 → 학교 id(저장 칸이 학교마다 나뉘어요) */
    idOf: function (n) { return n ? 's' + n.atpt.toLowerCase() + n.code : ''; },
    /** 설정 → 주소 뒤에 붙일 글(학교·이름·건물·날씨 위치·종 시간·교실 이름). 마크 그림은 너무 커서 안 들어가요 */
    toLink: function (set, kit) {
      var s = S.clean(set, kit); if (!s || !s.neis) return '';
      var q = ['s=' + s.neis.atpt + s.neis.code].concat(s.model === 'school' ? ['m=school'] : []), add = function (k, v) { if (v) q.push(k + '=' + encodeURIComponent(v)); };
      var few = function (a) { return a.length > 1 && a.every(function (x) { return x === a[0]; }) ? 'x' + a[0] : a.join('-'); }; // 모두 같으면 한 번만 적어요
      var bell = function (b) { return [b.id, b.grades.join(''), b.arrive == null ? '' : b.arrive, b.wait, b.start, b.n, few(b.len), few(b.gap), b.after, b.lunch, b.pre, b.post, DAYS.map(function (d) { return b.last[d]; }).join('')].join('.'); };
      add('f', s.neis.name); if (s.name && s.name !== S.shortName(s.neis.name)) add('n', s.name);
      if (s.place) add('p', s.place.sido + '.' + s.place.gu); add('t', s.tpl);
      if (s.bells) { add('g', s.bells.map(bell).join('~')); add('b', s.bellAt ? s.bellAt.toString(36) : ''); } add('c', s.room); if (s.rooms) add('r', s.rooms.join('~'));
      if (s.done) add('d', '1'); add('v', s.at ? s.at.toString(36) : '');
      return q.join('&');
    },
    /** 주소 뒤 글 → 설정(틀린 칸은 버려요). 학교를 모르면 null */
    fromLink: function (text, regions, kit) {
      var q; try { q = new URLSearchParams(String(text || '').replace(/^[#?]/, '')); } catch (e) { return null; }
      var m = /^([A-Z]\d{2})(\d{7})$/.exec(q.get('s') || ''); if (!m || !line(q.get('f'), 40)) return null;
      var old = function (v) { var b = /^(\d\d)(\d\d)\.(\d\d)(\d\d)\.(\d+)\.(\d+)\.(\d)\.(\d+)\.(\d{5})$/.exec(v || ''); return b && { arrive: b[1] + ':' + b[2], start: b[3] + ':' + b[4], len: +b[5], rest: +b[6], after: +b[7], lunch: +b[8], last: { 1: +b[9][0], 2: +b[9][1], 3: +b[9][2], 4: +b[9][3], 5: +b[9][4] } }; };
      var few = function (t, n) { var x = /^x(\d+)$/.exec(t); if (!x) return t === '' ? [] : t.split('-').map(Number); var a = []; while (a.length < n) a.push(+x[1]); return a; };
      var bell = function (t) { var b = /^([a-z]\w*)\.([1-6]*)\.(\d*)\.(\d+)\.(\d+)\.([1-8])\.([\dx-]+)\.([\dx-]*)\.(\d)\.(\d+)\.(\d+)\.(\d+)\.(\d{5})$/.exec(t); return b && { id: b[1], grades: b[2].split('').map(Number), arrive: b[3] === '' ? null : +b[3], wait: +b[4], start: +b[5], n: +b[6], len: few(b[7], +b[6]), gap: few(b[8], b[6] - 1), after: +b[9], lunch: +b[10], pre: +b[11], post: +b[12], last: { 1: +b[13][0], 2: +b[13][1], 3: +b[13][2], 4: +b[13][3], 5: +b[13][4] } }; };
      var p = (q.get('p') || '').split('.'), r = has(regions, p[0]) && regions[p[0]].filter(function (x) { return x[0] === p[1]; })[0], f = line(q.get('f'), 40);
      return S.clean({ v: 1, model: q.get('m') === 'school' ? 'school' : null, tpl: q.get('t'), neis: { atpt: m[1], code: m[2], name: f }, name: q.get('n') || S.shortName(f), place: r ? { sido: p[0], gu: r[0], lat: r[1], lon: r[2] } : null, bells: q.get('g') ? q.get('g').split('~').map(bell) : null, bell: { low: old(q.get('l')), high: old(q.get('h')) }, bellAt: parseInt(q.get('b') || '', 36) || 0,
        room: q.get('c'), rooms: (q.get('r') || '').split('~'), done: q.get('d') === '1', at: parseInt(q.get('v'), 36) || 0 }, kit);
    },
    /** 주소(#s=…)와 이 기기의 값을 합쳐 지금 학교의 설정을 정하고, 이 기기에 적어 둬요. 학교마다 칸이 따로예요.
     *  어느 학교인지 하나로 정할 수 없으면 마지막에 연 학교로 짐작하지 않고 물어봐요 → { ask: [이 기기에 있는 학교 설정…] }
     *  학교마다 따로 있는 집에 다른 학교 주소가 붙어 오면 열지 않아요 → { other: 그 학교 이름, own: 이 집 학교 이름 } */
    current: function (card, regions, kit) {
      var L = root.localStorage, read = function (id) { try { return S.clean(JSON.parse(L.getItem(S.KEY(id))), kit); } catch (e) { return null; } };
      var link = S.fromLink(root.location.hash, regions, kit), put = function (h) { try { root.history.replaceState(null, '', root.location.pathname + root.location.search + h); } catch (e) {} }, set;
      if (card.fixed) {
        var own = S.fromLink(card.fixed, regions, kit), me = own && S.idOf(own.neis); if (!own) return null;
        if (link && S.idOf(link.neis) !== me) return { other: link.neis.name, own: own.neis.name };
        set = read(me); if (!set || S.idOf(set.neis) !== me) set = own; set = S.merge(set, link); if (link && S.keep(set)) put(''); return set;
      }
      if (!link) { var here = S.here(kit); if (here.length > 1) return { ask: here }; set = here[0] || null; }
      else { set = read(S.idOf(link.neis)); set = S.merge(set && S.idOf(set.neis) === S.idOf(link.neis) ? set : null, link); if (!S.keep(set)) return set; } // 저장을 막은 브라우저면 받은 주소를 그대로 둬요
      if (set) put('#' + S.tag(set, kit)); // 주소에 늘 학교를 남겨요. 즐겨찾기를 하거나 주소를 복사해도 다른 학교로 열리지 않게
      return set;
    },
    /** 이 기기에 설정이 있는 학교들(여러 학교가 같이 쓰는 집) */
    here: function (kit) {
      var out = [], L; try { L = root.localStorage; for (var i = 0; i < L.length; i++) { var k = L.key(i), s = /^jm\.setup\.s[a-z]\d{9}$/.test(k) && S.clean(JSON.parse(L.getItem(k)), kit); if (s && s.neis && S.KEY(S.idOf(s.neis)) === k) out.push(s); } } catch (e) {}
      if (out.some(function (s) { return s.done; })) out = out.filter(function (s) { return s.done; }); // 처음 설정을 마친 학교가 있으면 그 학교들만
      return out.sort(function (a, b) { return a.neis.name < b.neis.name ? -1 : 1; });
    },
    /** 주소에 남기는 학교 이름표: 어느 학교·건물·날씨 위치인지만. 종 시간·교실 이름은 안 넣어요 */
    tag: function (set, kit) { return S.toLink({ v: 1, model: set.model, tpl: set.tpl, neis: set.neis, place: set.place }, kit); },
    /** 저장 소식 글. 사람이 읽는 첫 줄 + 통합 관리가 읽는 LABSET 줄. 아직 저장하지 않았으면 '' */
    report: function (set, kit) {
      var s = S.clean(set, kit); if (!s || !s.neis || !s.done) return '';
      var n = (s.rooms || []).length; s.rooms = null; s.name = '';
      return '학교 설정을 저장했어요. 통합 관리의 학교 카드에서 볼 수 있어요.\nLABSET ' + S.toLink(s, kit) + (n ? '&k=' + n : '');
    },
    /** 저장 소식 글 → 설정(교실 수는 roomCount). 모양이 다르면 null. 서버가 & 를 ＆ 로 바꿔 적어요 */
    readReport: function (text, regions, kit) {
      var m = /(?:^|\n)LABSET (\S+)/.exec(String(text || '').replace(/＆/g, '&')), s = m && S.fromLink(m[1], regions, kit); if (!s || !s.done) return null;
      var k = /&k=([1-8])(?:&|$)/.exec(m[1]); s.roomCount = k ? +k[1] : 0; return s;
    },
    /** 이 기기 표시(뜻 없는 글자). 같은 기기가 두 번 세어지지 않게만 써요 */
    dev: function () {
      var L = root.localStorage, d = ''; try { d = L.getItem('jm.dev') || ''; } catch (e) {}
      if (!/^[a-z0-9]{20}$/.test(d)) { d = ''; while (d.length < 20) d += Math.random().toString(36).slice(2); d = d.slice(0, 20); try { L.setItem('jm.dev', d); } catch (e) {} }
      return d;
    },
    /** 저장 소식 보내기. 같은 내용은 한 번만 보내요(예전에 저장한 기기도 상황판을 열면 한 번 보내요). 보냈거나 보낼 것이 없으면 true */
    tell: function (set, kit, url) {
      var t = S.report(set, kit), K = 'jm.told.' + S.idOf(set && set.neis), was = ''; try { was = root.localStorage.getItem(K); } catch (e) {}
      if (!t || !url || was === t || S.quiet()) return Promise.resolve(true);
      return root.fetch(url, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'msgFeedback', app: S.APP, kind: 'etc', title: '설정 저장', message: t, school: S.idOf(set.neis), dev: S.dev() }) }).then(function (r) { return r.json(); }).then(function (j) {
        if (!j || (!j.ok && j.error !== 'dup')) return false; // dup: 같은 학교의 다른 기기가 방금 똑같이 알렸어요
        try { root.localStorage.setItem(K, t); } catch (e) {} return true;
      }).catch(function () { return false; });
    },
    APP: '학교설정',
    /** 통합 관리의 「상황판 열기」(주소에 w=1): 주소에 적힌 그대로 보여 주기만 해요. 이 기기의 설정과 섞거나 저장하지 않고, 이 기기는 관리자 기기로 적어 두어 앞으로도 소식을 보내지 않아요 */
    view: function (regions, kit) {
      if (!/[#&]w=1(&|$)/.test(root.location.hash)) return null;
      try { root.localStorage.setItem('jm.quiet', '1'); } catch (e) {}
      var s = S.fromLink(root.location.hash, regions, kit); if (s) s.done = true; return s;
    },
    quiet: function () { try { return root.localStorage.getItem('jm.quiet') === '1'; } catch (e) { return false; } },
    /** 상황판을 열었다는 표시(학교 id 와 기기 표시만). 서버는 6시간만 기억해요 */
    ping: function (set, url) { if (url && set && set.neis && !S.quiet()) root.fetch(url + '?action=ctlGet&school=' + S.idOf(set.neis) + '&dev=' + S.dev(), { mode: 'no-cors', cache: 'no-store' }).catch(function () {}); },
    keep: function (set) { try { root.localStorage.setItem(S.KEY(S.idOf(set.neis)), JSON.stringify(set)); return true; } catch (e) { return false; } },
    /** 이 기기에 있던 설정 + 주소로 온 설정. 주소가 더 새것일 때만 주소에 적힌 칸을 덮고, 선생님이 정한 나머지 칸(종 시간·마크)은 그대로 둬요 */
    merge: function (saved, link) {
      if (!link) return saved; if (!saved || !saved.neis || S.idOf(saved.neis) !== S.idOf(link.neis)) return link; if (link.at <= (saved.at || 0)) return saved;
      var o = clone(saved); ['tpl', 'neis', 'name', 'place', 'bells', 'room', 'rooms', 'at'].forEach(function (k) { if (link[k]) o[k] = clone(link[k]); }); if (link.bells) { o.bellAt = Math.max(saved.bellAt || 0, link.bellAt || 0); if (!o.bells.some(function (b) { return b.id === o.room; })) o.room = null; } o.done = !!(saved.done || link.done); return o;
    },
    /** 학교 카드 + 설정 → 상황판에 줄 카드(원본 카드는 그대로) */
    apply: function (card, set, kit) {
      var c = clone(card), s = S.clean(set, kit); if (!s) return c;
      if (s.model && s.model !== c.model && !c.open) { delete c.specialClass; Object.assign(c, clone(kit.models[s.model])); }
      if (s.tpl) c.scene = clone(kit.pics[s.tpl]);
      var own = S.ownKit(kit, s), mk = s.mark || own.mark; // 선생님이 넣은 마크가 먼저, 없으면 미리 넣어 둔 학교 마크
      if (mk && c.scene.markAt) c.scene.emblem = { rect: { x: c.scene.markAt[0] - 48, y: c.scene.markAt[1] - 48, w: 96, h: 96 }, tinted: mk.day, night: mk.night };
      if (own.sign && c.scene.layout) { c.scene.layout.sign = c.scene.only ? own.sign : [1690, 193]; delete c.scene.layout.flag; } // 다른 건물에서는 명패의 처음 자리에
      if (s.name) { c.name = c.short = s.name; c.boardName = c.appShort = s.name + ' 상황판'; }
      if (c.open && s.neis) { c.id = S.idOf(s.neis); c.storagePrefix = 'jm.sch.' + c.id + ':'; c.name = s.neis.name; if (c.features && c.features.msgbox) c.msgboxSchool = c.id; }
      if (c.specialClass && s.rooms) { c.specialClass.rooms = s.rooms.slice(); c.specialClass.name = s.rooms.join(' · '); }
      if (s.neis) { c.atpt = s.neis.atpt; c.code = s.neis.code; c.realNeis = true; } // 연습용 학교도 고른 학교의 급식·시간표·학사일정을 나이스에서 받아요
      if (s.place) { c.lat = s.place.lat; c.lon = s.place.lon; c.kma = { nx: null, ny: null }; c.place = (s.place.sido + ' ' + s.place.gu).trim(); c.airStation = s.place.gu.split(' ').pop(); }
      var B = s.bells, sc = c.model === 'school'; if (B && sc && !(B.length === 2 && B[0].id === 'low' && B[1].id === 'high')) B = null; // 특수학교는 과정마다 정해진 두 종만
      if (B) {
        if (!sc) { c.bell.tables = {}; c.bell.dayLast = {}; c.bell.gradeGroup = {}; }
        B.forEach(function (b) { c.bell.tables[b.id] = S.bellRows(b); c.bell.dayLast[b.id] = clone(b.last); if (!sc) b.grades.forEach(function (g) { c.bell.gradeGroup[g] = b.id; }); });
      }
      var room = !sc && c.bell && (s.room || (B && !B.some(function (b) { return b.id === 'high'; }) ? B[0].id : ''));
      if (room) { c.bell.room = c.bell.suggest = room; ['전체', '초등', '초저'].forEach(function (k) { c.bell.courseTable[k] = room; }); }
      if (B && (s.done || s.bellAt)) { c.bell.checked = true; c.bell.checkedAt = s.bellAt || s.at * 60000; } // 선생님이 확인했으니 상황판이 「시정표 확인하기」를 또 묻지 않아요
      if (B && s.bellAt) c.bell.at = s.bellAt; // 상황판 「시정표 설정」에서 저장한 것보다 이쪽이 새것이면 이쪽을 써요(tools/store/build.mjs 의 PATCH)
      return c;
    },
    searchUrl: function (name) { return 'https://open.neis.go.kr/hub/schoolInfo?Type=json&pIndex=1&pSize=5&SCHUL_NM=' + encodeURIComponent(line(name, 30)); },
    /** 나이스 답 → [{ atpt, code, name, kind, addr }] · 못 읽으면 null */
    schools: function (j) {
      if (j && j.RESULT && j.RESULT.CODE === 'INFO-200') return [];
      var row = j && Array.isArray(j.schoolInfo) && j.schoolInfo[1] && j.schoolInfo[1].row; if (!Array.isArray(row)) return null;
      return row.map(function (r) { return { atpt: String(r.ATPT_OFCDC_SC_CODE || ''), code: String(r.SD_SCHUL_CODE || ''), name: line(r.SCHUL_NM, 40), kind: line(r.SCHUL_KND_SC_NM, 20), addr: line(r.ORG_RDNMA, 80) }; })
        .filter(function (r) { return /^[A-Z]\d{2}$/.test(r.atpt) && /^\d{7}$/.test(r.code) && r.name; });
    },
    /** 이 갈래에 맞는 학교인가: 특수학교용 = 특수학교, 특수학급용 = 초등학교(중·고등은 아직) */
    fits: function (model, kind) { return model === 'school' ? /특수/.test(kind) : /초등/.test(kind); },
    /** 「지구별초등학교」 → 「지구별초」, 「서울지구학교」 → 「지구학교」 */
    shortName: function (n) { return line(String(n).replace(/초등학교$/, '초').replace(/^(서울|부산|대구|인천|광주|대전|울산|세종)(?=..+(초|학교)$)/, ''), 14); },
    /** 도로명 주소 → 시·군·구(regions.json). 하나로 못 정하면 null */
    placeOf: function (addr, regions) {
      var t = String(addr || '').split(/\s+/), LONG = { 경상남: '경남', 경상북: '경북', 전라남: '전남', 전라북: '전북', 충청남: '충남', 충청북: '충북' }, a = t[0] || '';
      var sido = Object.keys(LONG).filter(function (k) { return a.indexOf(k) === 0; }).map(function (k) { return LONG[k]; })[0] || a.slice(0, 2);
      if (sido === '세종') { t = [a, '세종시']; }
      var find = function (keys) { var out = []; keys.forEach(function (k) { regions[k].forEach(function (r) { if (r[0] === t[1] + ' ' + t[2] || r[0] === t[1]) out.push({ sido: k, gu: r[0], lat: r[1], lon: r[2] }); }); }); return out.length === 1 ? out[0] : null; };
      return (has(regions, sido) && find([sido])) || find(Object.keys(regions));
    }
  };
  root.JMSetup = S;
})(globalThis);
