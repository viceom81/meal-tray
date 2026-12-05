/*
 * event-media.js — 행사 자료(포스터·사진·영상·문서 링크)를 행사 날짜 앞뒤로 보여 주기
 * ------------------------------------------------------------
 * ※ 이 저장소는 공개예요. 실제 학교 사진·포스터·교사용 자료는 여기에 없어요.
 *   파일은 학교 구글 워크스페이스 공유 드라이브에 있고, 상황판은 '링크'만 받아서 그때그때 보여 줘요.
 * - 자료 목록: 웹 앱(Apps Script)의 evtGet. 웹 앱 주소가 없으면 이 기기(localStorage)에 둔 것만 써요.
 * - 보이는 곳: ① 전광판(작은 그림 표시) ② 오늘의 달력 창 「행사 자료」 단추 → 큰 화면 ③ 달력 활동 「다가오는 일」 카드 작은 그림
 * - 학생용 보기에서는 대상이 학생·모두인 자료만, 교사용 보기(또는 관리 화면이 열려 있을 때)에서는 교사용도 보여요.
 * - 링크가 안 열려도 판은 멈추지 않아요(「자료를 불러오지 못했어요」 칸만 보여 줘요).
 * - 쓰기: window.EvtMedia  (parseLink, load, reload, visible, forEvent, led, mark, calButton, decorateCards, open …)
 */
(function (global) {
  'use strict';
  var NV = global.Notices;
  var LS = 'jm-weather.evt.';
  var TYPES = ['포스터', '사진', '영상', '문서'];
  var AUD = { student: '학생용', teacher: '교사용', both: '모두' };
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var TTL = 10 * 60000;
  var QUERY_OK = { w: 1, h: 1, width: 1, height: 1, size: 1, sz: 1, format: 1, fit: 1, q: 1, quality: 1 };
  var S = { all: [], adminItems: null, p: null, loaded: false };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function pd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function addDays(s, n) { var d = pd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function diff(a, b) { return Math.round((pd(b) - pd(a)) / 86400000); }
  function md(s) { var d = pd(s); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function mdw(s) { var d = pd(s); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; }
  function key(s) { return String(s || '').replace(/[\s·.,!?~()\[\]'"-]/g, ''); }
  function lsGet(k, d) { try { var v = localStorage.getItem(LS + k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { if (v == null || v === '') localStorage.removeItem(LS + k); else localStorage.setItem(LS + k, v); } catch (e) {} }
  function batchim(w) {
    var s = String(w).replace(/[\s)\]'"!.?]+$/, ''), c = s.charCodeAt(s.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28 !== 0;
    return /[013678]$/.test(s);
  }
  function ieyo(w) { return w + (batchim(w) ? '이에요' : '예요'); }

  /* ───────── 링크 → 안전한 모양으로 바꾸기 (Code.gs 의 evtParseLink_ 와 같은 규칙) ─────────
   * 돌려주는 값: { ok:true, canon:'drive:ID' | 'yt:ID' | 'https://…그림', kind:'drive'|'yt'|'img' } 또는 { ok:false, msg }
   * 드라이브 링크는 파일 ID만 남기고 나머지(공유 옵션·resourcekey·계정 번호)는 버려요. 그림 주소는 열쇠 같은 값이 있으면 받지 않아요. */
  function parseLink(raw) {
    var s = String(raw == null ? '' : raw).trim(), m;
    function bad(msg) { return { ok: false, msg: msg }; }
    if (!s) return bad('링크를 넣어 주세요.');
    if (s.length > 500) return bad('링크가 너무 길어요.');
    if (/\s/.test(s)) return bad('링크 안에 띄어쓰기가 있어요. 주소만 붙여 넣어 주세요.');
    if (/^drive:([\w-]{10,120})$/.test(s)) return { ok: true, canon: s, kind: 'drive' };
    if (/^yt:([\w-]{11})$/.test(s)) return { ok: true, canon: s, kind: 'yt' };
    if (!/^https?:/i.test(s) && /^[\w-]{20,120}$/.test(s)) return { ok: true, canon: 'drive:' + s, kind: 'drive' };
    if (!/^https:\/\//i.test(s)) return bad('https:// 로 시작하는 링크나 드라이브 파일 ID를 넣어 주세요.');
    var u = /^https:\/\/([A-Za-z0-9.-]+)(?::443)?(\/[^?#]*)?(\?[^#]*)?(#.*)?$/i.exec(s);
    if (!u || u[1].indexOf('.') < 0) return bad('링크 모양이 맞지 않아요.');
    var host = u[1].toLowerCase(), path = u[2] || '/', query = u[3] || '';
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return bad('컴퓨터 번호(IP) 주소는 받지 않아요.');
    var q = {};
    query.replace(/^\?/, '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('='), k = i < 0 ? kv : kv.slice(0, i), v = i < 0 ? '' : kv.slice(i + 1);
      try { v = decodeURIComponent(v); } catch (e) {}
      q[k] = v;
    });
    if (host === 'drive.google.com' || host === 'docs.google.com' || host === 'drive.usercontent.google.com' || /^lh\d\.googleusercontent\.com$/.test(host)) {
      if (/\/folders?\//.test(path) || /\/drive\/(u\/\d+\/)?folders/.test(path)) return bad('폴더 링크는 쓸 수 없어요. 폴더 안 파일 하나의 공유 링크를 넣어 주세요.');
      if ((m = /\/(?:file|document|presentation|spreadsheets)\/d\/([\w-]{10,120})/.exec(path)) || (host !== 'docs.google.com' && (m = /^\/d\/([\w-]{10,120})/.exec(path)))) return { ok: true, canon: 'drive:' + m[1], kind: 'drive' };
      if (q.id && /^[\w-]{10,120}$/.test(q.id)) return { ok: true, canon: 'drive:' + q.id, kind: 'drive' };
      return bad('드라이브 링크에서 파일을 찾지 못했어요. 파일을 열고 「공유 → 링크 복사」로 받은 주소를 넣어 주세요.');
    }
    if (host === 'youtu.be' || host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'www.youtube-nocookie.com' || host === 'youtube-nocookie.com') {
      var id = '';
      if (host === 'youtu.be') id = path.slice(1).split('/')[0];
      else if (/^\/(embed|shorts|live|v)\//.test(path)) id = path.split('/')[2];
      else if (path === '/watch') id = q.v || '';
      if (/^[\w-]{11}$/.test(id)) return { ok: true, canon: 'yt:' + id, kind: 'yt' };
      return bad('유튜브 링크에서 영상을 찾지 못했어요. 영상 하나의 주소(https://youtu.be/…)를 넣어 주세요.');
    }
    if (!/\.(png|jpe?g|gif|webp|avif|svg)$/i.test(path)) return bad('그림 파일 주소(.png, .jpg …)나 드라이브·유튜브 링크만 쓸 수 있어요.');
    var keep = [];
    for (var k in q) {
      if (!Object.prototype.hasOwnProperty.call(q, k)) continue;
      if (!QUERY_OK[k.toLowerCase()] || !/^[\w.,-]{0,12}$/.test(q[k])) return bad('이 주소 뒤쪽에 열쇠(토큰·키) 같은 값이 들어 있어 받지 않아요. 드라이브에 올려 공유 링크를 쓰거나, 뒤쪽 「?…」을 뺀 그림 주소를 넣어 주세요.');
      keep.push(k + '=' + q[k]);
    }
    if (/@/.test(path) || /%40/.test(path)) return bad('주소에 계정 정보처럼 보이는 글자가 있어 받지 않아요.');
    return { ok: true, canon: 'https://' + host + path + (keep.length ? '?' + keep.join('&') : ''), kind: 'img' };
  }

  /* 저장된 링크 → 화면에서 쓸 주소 */
  function urlsOf(canon) {
    var m;
    if ((m = /^drive:([\w-]{10,120})$/.exec(canon || ''))) {
      var id = m[1];
      return { kind: 'drive', thumb: function (w) { return 'https://drive.google.com/thumbnail?id=' + id + '&sz=w' + (w || 1600); }, preview: 'https://drive.google.com/file/d/' + id + '/preview', open: 'https://drive.google.com/file/d/' + id + '/view' };
    }
    if ((m = /^yt:([\w-]{11})$/.exec(canon || ''))) {
      var v = m[1];
      return { kind: 'yt', thumb: function () { return 'https://i.ytimg.com/vi/' + v + '/hqdefault.jpg'; }, embed: 'https://www.youtube-nocookie.com/embed/' + v + '?rel=0&modestbranding=1&playsinline=1', open: 'https://www.youtube.com/watch?v=' + v };
    }
    if (/^https:\/\//.test(canon || '')) return { kind: 'img', thumb: function () { return canon; }, img: canon, open: canon };
    return null;
  }
  // 큰 화면에서 어떻게 보여 줄지: 그림(img) 또는 영상·문서 칸(frame)
  function showAs(item) {
    var u = urlsOf(item.link); if (!u) return null;
    if (u.kind === 'yt') return { mode: 'frame', src: u.embed, title: '영상' };
    if (u.kind === 'img') return { mode: 'img', src: u.img };
    if (item.type === '영상' || item.type === '문서') return { mode: 'frame', src: u.preview, title: item.type };
    return { mode: 'img', src: u.thumb(1600) };
  }

  /* ───────── 자료 목록 ───────── */
  function apiUrl() { return NV && NV.apiUrl ? NV.apiUrl() : ''; }
  function teacherView() {
    var m = NV && NV.view ? NV.view().mode : 'student';
    if (m === 'teacher') return true;
    try { return (+sessionStorage.getItem('jm-weather.adm.until') || 0) > Date.now(); } catch (e) { return false; } // 관리 화면이 열려 있거나 막 닫았을 때
  }
  function clean(it) {
    if (!it || !/^\d{8}$/.test(it.date || '')) return null;
    var lk = parseLink(it.link); if (!lk.ok) return null; // 틀린 링크는 아예 쓰지 않아요
    var type = TYPES.indexOf(it.type) >= 0 ? it.type : (lk.kind === 'yt' ? '영상' : '포스터');
    var aud = it.aud === 'teacher' || it.aud === 'both' || it.aud === 'student' ? it.aud : 'teacher';
    var from = /^\d{8}$/.test(it.from || '') ? it.from : addDays(it.date, -7), to = /^\d{8}$/.test(it.to || '') ? it.to : it.date;
    return { id: String(it.id || ''), date: it.date, title: String(it.title || '').slice(0, 100), type: type, link: lk.canon, from: from, to: to < from ? from : to, aud: aud, ref: String(it.ref || '').slice(0, 100) };
  }
  function localItems() { try { var a = JSON.parse(lsGet('local', '[]')); return (Array.isArray(a) ? a : []).map(clean).filter(Boolean); } catch (e) { return []; } }
  function saveLocal(list) { lsSet('local', list.length ? JSON.stringify(list) : ''); }

  function fetchItems() {
    var url = apiUrl();
    if (!url) return Promise.resolve(localItems());
    var tp = ''; try { tp = (global.Notices && Notices.teacherPin) ? Notices.teacherPin() : ''; } catch (e) {}
    var t = NV.view().mode === 'teacher' && tp;
    var ck = url + '|' + (t ? 'T' : 'S') + '|' + ymd(new Date());
    try { var c = JSON.parse(lsGet('cache', 'null')); if (c && c.key === ck && Date.now() - c.at < TTL) return Promise.resolve(c.data); } catch (e) {}
    function ask(withPin) {
      var p = { action: 'evtGet' }; if (withPin) p.pin = tp;
      return NV.get(p).then(function (j) {
        if (j && j.ok === false && j.error === 'pin' && withPin) return ask(false);
        if (!j || j.ok === false || !Array.isArray(j.items)) throw new Error((j && j.message) || '행사 자료 형식이 달라요');
        return j.items.map(clean).filter(Boolean);
      });
    }
    return ask(!!t).then(function (items) { lsSet('cache', JSON.stringify({ key: ck, at: Date.now(), data: items })); return items; }).catch(function (e) {
      console.warn('[행사 자료] 받지 못했어요(자료 없이 보여요):', e && e.message);
      try { var c = JSON.parse(lsGet('cache', 'null')); if (c && c.key === ck) return c.data; } catch (x) {}
      return [];
    });
  }
  function load(force) {
    if (S.p && !force) return S.p;
    S.p = fetchItems().then(function (items) { S.all = items; S.loaded = true; return items; }, function () { return []; });
    return S.p;
  }
  function reload() { lsSet('cache', ''); S.p = null; return load(true); }
  function pool() { return teacherView() && S.adminItems ? S.adminItems : S.all; }
  function visible(today) {
    var t = typeof today === 'string' ? today : ymd(today || new Date()), tv = teacherView();
    return pool().filter(function (it) { return it.from <= t && t <= it.to && (tv || it.aud !== 'teacher'); })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1; });
  }
  // 학사일정 한 건({start,end,name})에 붙은 자료
  function forEvent(ev, today) {
    var kn = key(ev.name), single = ev.start === ev.end;
    return visible(today).filter(function (it) {
      if (it.date < ev.start || it.date > ev.end) return false;
      var kr = key(it.ref || '');
      if (kr) return kn.indexOf(kr) >= 0 || kr.indexOf(kn) >= 0;
      var kt = key(it.title);
      return single || (kt && kn && (kt.indexOf(kn) >= 0 || kn.indexOf(kt) >= 0));
    });
  }

  /* ───────── 그림 조각 ───────── */
  var IC = {
    img: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    play: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    warn: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
    left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  function svg(name, size, extra) { return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + IC[name] + '</svg>'; }
  function iconOf(it) { return it.type === '영상' ? 'play' : it.type === '문서' ? 'doc' : 'img'; }
  // 전광판에 붙이는 아주 작은 표시(이모지 대신 SVG)
  function mark(types) { return '<svg class="led-media" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="자료 있음">' + IC[types && types.indexOf('영상') >= 0 && types.length === 1 ? 'play' : 'img'] + '</svg>'; }
  function thumbHtml(it, w) {
    var u = urlsOf(it.link); if (!u) return '';
    return '<img class="evt-th-img" loading="lazy" decoding="async" alt="" referrerpolicy="no-referrer" src="' + esc(u.thumb(w || 480)) + '">';
  }
  function hookThumbErr(root) { // 그림이 안 열리면 그림 대신 아이콘 칸
    Array.prototype.forEach.call(root.querySelectorAll('.evt-th-img'), function (im) {
      im.addEventListener('error', function () { im.replaceWith(Object.assign(document.createElement('span'), { className: 'evt-th-fail', innerHTML: svg('img', 40) })); });
    });
  }

  /* ───────── 전광판 ───────── */
  // list: Notices.merge 결과([{text, teacher}]). 자료가 있는 줄에 media 표시를 달고, 줄이 없는 자료는 줄을 하나 만들어 끼워요.
  function led(list, live, today) {
    try {
      var vis = visible(today), t = ymd(today);
      if (!vis.length) return { list: list, live: live };
      list = list.slice();
      var extra = {};
      // 줄이 그 날짜 것인지(「12월 4일 …」·「12/4(금) …」·「내일 …」·「오늘 …」)
      function onDate(text, date) {
        var d = diff(t, date), x = pd(date), m = x.getMonth() + 1, dd = x.getDate();
        if (d <= 0) return /^오늘/.test(text);
        if (d === 1 && /^내일/.test(text)) return true;
        return text.indexOf(m + '월 ' + dd + '일') === 0 || text.indexOf(m + '/' + dd + '(') === 0;
      }
      vis.forEach(function (it) {
        var names = [key(it.ref), key(it.title)].filter(function (k) { return k.length >= 2; }), idx = -1;
        list.forEach(function (ln, i) { if (i > 0 && idx < 0 && names.some(function (n) { return key(ln.text).indexOf(n) >= 0; })) idx = i; });
        if (idx < 0) list.forEach(function (ln, i) { if (i > 0 && idx < 0 && !ln.teacher === (it.aud !== 'teacher') && onDate(ln.text, it.date)) idx = i; }); // 같은 날 줄에 붙이기
        if (idx >= 0) { var ln = list[idx]; ln.media = (ln.media || []).concat([it.type]); return; }
        var g = extra[it.date + it.aud] = extra[it.date + it.aud] || { d: diff(t, it.date), date: it.date, names: [], types: [], teacher: it.aud === 'teacher' }; // 줄이 없으면 날짜마다 한 줄
        g.names.push(it.title || it.ref); g.types.push(it.type);
      });
      var more = Object.keys(extra).map(function (k) {
        var g = extra[k], name = g.names[0];
        return { d: g.d, text: (g.d <= 0 ? '오늘 ' : g.d === 1 ? '내일 ' : md(g.date) + ' ') + ieyo(name), teacher: g.teacher, media: g.types };
      }).sort(function (a, b) { return a.d - b.d; });
      return { list: list.slice(0, 1).concat(more, list.slice(1)), live: live || more.length > 0 };
    } catch (e) { console.warn('[행사 자료] 전광판', e); return { list: list, live: live }; }
  }

  /* ───────── 큰 화면 보기 ───────── */
  var V = null;
  function usage(detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'event_media', detail: detail } })); } catch (e) {} }
  function mount() { return document.getElementById('stage') || document.body; }

  function openViewer(items, start, o) {
    items = (items || []).filter(function (it) { return it && urlsOf(it.link); });
    if (!items.length) return null;
    closeViewer(true);
    o = o || {};
    var el = document.createElement('div');
    el.id = 'evtViewer'; el.className = 'evt-v'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '행사 자료');
    el.innerHTML =
      '<div class="evt-v-head"><span class="evt-v-date"></span><b class="evt-v-title"></b><span class="evt-v-aud" hidden>교사용</span><span class="evt-v-count"></span></div>' +
      '<div class="evt-v-stage" id="evtVStage"></div>' +
      '<button type="button" class="evt-v-nav prev" aria-label="앞 자료">' + svg('left', 72) + '</button>' +
      '<button type="button" class="evt-v-nav next" aria-label="다음 자료">' + svg('right', 72) + '</button>' +
      '<button type="button" class="evt-v-close" aria-label="닫기">' + svg('x', 48) + '<span>닫기</span></button>' +
      '<div class="evt-v-dots" aria-hidden="true"></div>';
    mount().appendChild(el);
    V = { el: el, items: items, i: Math.max(0, Math.min(items.length - 1, start || 0)), prevFocus: document.activeElement, onClose: o.onClose, timer: 0 };
    var stage = el.querySelector('#evtVStage');
    el.querySelector('.evt-v-close').addEventListener('click', function () { closeViewer(); });
    el.querySelector('.prev').addEventListener('click', function () { go(-1); });
    el.querySelector('.next').addEventListener('click', function () { go(1); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); closeViewer(); }
      else if (e.key === 'ArrowLeft') { e.stopPropagation(); go(-1); }
      else if (e.key === 'ArrowRight') { e.stopPropagation(); go(1); }
    });
    var sx = null;
    stage.addEventListener('pointerdown', function (e) { sx = e.clientX; });
    stage.addEventListener('pointerup', function (e) { if (sx == null) return; var dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1); });
    stage.addEventListener('pointercancel', function () { sx = null; });
    show(); usage('view');
    var c = el.querySelector('.evt-v-close'); if (c) c.focus({ preventScroll: true });
    return el;
  }
  function go(n) {
    if (!V || V.items.length < 2) return;
    V.i = (V.i + n + V.items.length) % V.items.length; show();
  }
  function show() {
    var it = V.items[V.i], el = V.el, stage = el.querySelector('#evtVStage'), as = showAs(it), n = V.items.length;
    clearTimeout(V.timer);
    el.querySelector('.evt-v-date').textContent = md(it.date) + ' ' + WD[pd(it.date).getDay()] + '요일';
    el.querySelector('.evt-v-title').textContent = it.title || it.ref || '행사 자료';
    el.querySelector('.evt-v-aud').hidden = it.aud !== 'teacher';
    el.querySelector('.evt-v-count').textContent = n > 1 ? (V.i + 1) + ' / ' + n : '';
    el.querySelector('.prev').hidden = el.querySelector('.next').hidden = n < 2;
    el.querySelector('.evt-v-dots').innerHTML = n > 1 ? V.items.map(function (_, k) { return '<i' + (k === V.i ? ' class="on"' : '') + '></i>'; }).join('') : '';
    stage.innerHTML = ''; // 앞 영상은 여기서 멈춰요(칸을 지워요)
    var bad = function () { clearTimeout(V.timer); stage.innerHTML = errHtml(); };
    if (!as) { bad(); return; }
    var load = document.createElement('div'); load.className = 'evt-v-wait'; load.textContent = '불러오는 중…'; stage.appendChild(load);
    if (as.mode === 'img') {
      var im = new Image(); im.className = 'evt-v-img'; im.alt = it.title || '행사 자료'; im.decoding = 'async'; im.referrerPolicy = 'no-referrer';
      im.onload = function () { clearTimeout(V.timer); if (load.parentNode) load.remove(); };
      im.onerror = bad;
      V.timer = setTimeout(function () { if (!im.complete || !im.naturalWidth) bad(); }, 20000);
      stage.appendChild(im); im.src = as.src;
    } else {
      var f = document.createElement('iframe'); f.className = 'evt-v-frame';
      f.title = it.title || as.title; f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.loading = 'lazy';
      f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation allow-popups');
      f.addEventListener('load', function () { clearTimeout(V.timer); if (load.parentNode) load.remove(); });
      f.addEventListener('error', bad);
      stage.appendChild(f); f.src = as.src;
      V.timer = setTimeout(function () { if (load.parentNode) load.remove(); }, 8000); // 틀 안은 알 수 없으니 기다림 표시만 걷어요
    }
  }
  function errHtml() {
    return '<div class="evt-v-err"><span class="evt-v-erric">' + svg('warn', 120) + '</span><b>자료를 불러오지 못했어요</b><small>' + (teacherView() ? '드라이브 파일의 공유가 「링크가 있는 모든 사용자 — 뷰어」인지 확인해 주세요.' : '선생님께 알려 주세요.') + '</small></div>';
  }
  function closeViewer(silent) {
    if (!V) return;
    var v = V; V = null; clearTimeout(v.timer);
    var st = v.el.querySelector('#evtVStage'); if (st) st.innerHTML = '';
    v.el.remove();
    if (!silent) { try { if (v.prevFocus && v.prevFocus.focus && document.contains(v.prevFocus)) v.prevFocus.focus({ preventScroll: true }); } catch (e) {} if (v.onClose) try { v.onClose(); } catch (e) {} }
  }

  /* ───────── 오늘의 달력 창 단추 ───────── */
  function calButton(box, today) {
    if (!box) return;
    load().then(function () {
      var items = visible(today), grid = box.querySelector('.calm-grid');
      if (!items.length || !grid || box.querySelector('.calm-evt')) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'calm-btn calm-evt';
      var first = items[0], more = items.length > 1 ? ' 외 ' + (items.length - 1) + '개' : '';
      b.innerHTML = '<span class="calm-evt-ic">' + svg(iconOf(first), 84) + '</span><span class="calm-evt-tx"><b>행사 자료</b><small>' + esc(md(first.date) + ' ' + (first.title || first.ref) + more) + '</small></span><span class="calm-evt-th">' + thumbHtml(first, 320) + '</span>';
      hookThumbErr(b);
      b.addEventListener('click', function () { openViewer(visible(today), 0); });
      grid.parentNode.insertBefore(b, grid.nextSibling);
    });
  }

  /* ───────── 달력 활동 「다가오는 일」 카드 ───────── */
  function decorateCards(main, events, today) {
    if (!main || !events) return;
    load().then(function () {
      var t = typeof today === 'string' ? today : ymd(today || new Date());
      Array.prototype.forEach.call(main.querySelectorAll('.jc-ev'), function (card) {
        var e = events[+card.dataset.i]; if (!e || card.querySelector('.jc-evmedia')) return;
        var its = forEvent({ start: e.start, end: e.end || e.start, name: e.name }, t);
        if (!its.length) return;
        var b = document.createElement('span'); b.className = 'jc-evmedia'; b.setAttribute('role', 'button'); b.tabIndex = 0;
        b.setAttribute('aria-label', (e.name || '') + ' 자료 보기');
        b.innerHTML = thumbHtml(its[0], 400) + '<span class="jc-evmedia-t">' + svg(iconOf(its[0]), 34) + '자료 보기' + (its.length > 1 ? ' ' + its.length : '') + '</span>';
        hookThumbErr(b);
        var openIt = function (ev) { ev.stopPropagation(); ev.preventDefault(); openViewer(its, 0); };
        b.addEventListener('click', openIt);
        b.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') openIt(ev); });
        card.classList.add('has-media'); card.appendChild(b);
      });
    });
  }

  global.EvtMedia = {
    TYPES: TYPES, AUD: AUD,
    parseLink: parseLink, urlsOf: urlsOf, showAs: showAs, thumbHtml: thumbHtml, hookThumbErr: hookThumbErr,
    load: load, reload: reload, visible: visible, forEvent: forEvent, teacherView: teacherView,
    localItems: localItems, saveLocal: saveLocal, clean: clean,
    setAdminItems: function (list) { S.adminItems = list ? list.map(clean).filter(Boolean) : null; },
    led: led, mark: mark, calButton: calButton, decorateCards: decorateCards,
    open: openViewer, close: closeViewer, isOpen: function () { return !!V; },
    svg: svg, md: md, mdw: mdw, ymd: ymd, addDays: addDays, key: key
  };
})(window);
