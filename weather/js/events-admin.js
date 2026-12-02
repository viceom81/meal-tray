/*
 * events-admin.js — 관리 화면 「일정 관리」 탭 (전광판·달력·행사 방송 한 곳에서)
 * ------------------------------------------------------------------------
 * 위: 큰 「＋ 일정 추가」 → 이름 · 날짜(달력에서 눌러 고르기, 기간 가능) · 시간 · 어디에 보일지(📺 전광판 / 📅 달력 / 🏫 행사 방송 안내판)
 * 아래: 날짜순 한 목록(나이스 자동 · 저장소 기본 · 내가 추가 · 행사 방송). 수정 · 숨기기(다시 보이기) · 삭제.
 *   - 나이스·저장소 기본 일정은 지울 수 없어서 「숨기기」(이 기기에서만 안 보임). 「수정」은 내 일정으로 복사해 고치고 원래 것은 숨겨요.
 * 저장: 모두 이 기기(localStorage + IndexedDB)에만. 서버·공개 저장소로는 아무것도 가지 않아요(줌 링크는 행사 방송 이 기기 저장소).
 *   내 일정·숨김 → js/school-events.js(JMSchoolEvents) · 안내판 → js/event-broadcast.js(EventBroadcast, id 'm_<일정id>_<날짜>')
 */
(function (global) {
  'use strict';
  var HE = global.JMSchoolEvents;
  if (!HE) return;
  var api = null, rows = [], loading = false, q = '', filt = 'up', form = null;
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var AHEAD = [[0, '당일만'], [1, '1일 전'], [2, '2일 전'], [3, '3일 전'], [5, '5일 전'], [7, '7일 전']];
  var SRC = { mine: '내가 추가', neis: '나이스 자동', repo: '저장소 기본', sheet: '선생님 안내 시트', board: '행사 방송' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function pd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function md(s) { var d = pd(s); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; }
  function mdl(s) { var d = pd(s); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + WD[d.getDay()] + ')'; }
  function dash(s) { return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8); }
  function key(s) { return String(s || '').replace(/[\s·.,!?~()\[\]'"-]/g, ''); }
  function $(sel) { return api.el.querySelector('.adm-ev ' + sel); }
  function $$(sel) { return Array.prototype.slice.call(api.el.querySelectorAll('.adm-ev ' + sel)); }
  function msg(t, kind) { var m = $('#scMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (kind ? ' ' + kind : ''); } }
  function EB() { return global.EventBroadcast; }
  function hmAdd(t, min) { var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return ''; var v = Math.max(0, Math.min(23 * 60 + 59, +m[1] * 60 + +m[2] + min)); return pad(Math.floor(v / 60)) + ':' + pad(v % 60); }
  function pre(id) { return 'm_' + id + '_'; }

  var HTML =
    '<div class="adm-ev"><div class="ev-top">' +
    '<button type="button" class="ev-add" id="scAdd">＋ 일정 추가</button>' +
    '<div class="ev-filt" id="scFilt" role="group" aria-label="보기">' +
    '<button type="button" data-f="up" class="on">앞으로</button><button type="button" data-f="past">지난 일정</button><button type="button" data-f="hid">숨긴 것</button><button type="button" data-f="all">전체</button></div>' +
    '<input id="scQ" type="search" placeholder="이름 찾기" aria-label="이름 찾기">' +
    '<span class="ev-legend">📺 전광판 · 📅 달력 · 🏫 행사 방송</span></div>' +
    '<div class="ev-rows" id="scRows" role="list"></div>' +
    '<div class="ev-foot"><span id="scCount" class="adm-count"></span><span id="scMsg" class="adm-msg" role="status"></span>' +
    '<details class="ev-more"><summary>숨김 범위 · 백업</summary><div class="ev-more-in">' +
    '<label class="ch-sw"><input type="checkbox" id="scSCal"> 숨기면 달력 칸·오른쪽 목록에서 빼기</label>' +
    '<label class="ch-sw"><input type="checkbox" id="scSLed"> 숨기면 전광판에서도 빼기</label>' +
    '<div class="ev-bk"><button type="button" class="adm-btn soft" id="scExp">백업 내려받기</button><button type="button" class="adm-btn soft" id="scImp">백업 불러오기</button><button type="button" class="adm-btn danger" id="scAll">숨김 모두 풀기</button></div>' +
    '<div class="ev-hd" id="scHidDays"></div>' +
    '<p class="adm-note small">모두 이 기기에만 저장돼요. 설치한 앱과 인터넷 창은 저장 공간이 따로라서, 옮길 때는 백업 파일을 써요(줌 링크가 들어 있으니 공개된 곳에 올리지 마세요).</p></div></details></div>' +
    '<div class="ev-form" id="scForm" hidden></div></div>';

  /* ───────── 목록 모으기 ───────── */
  function loadData() {
    if (global.JMCalData) return Promise.resolve();
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = '../calendar/js/data.js' + (global.APP_V ? '?v=' + global.APP_V : ''); s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  function boardRows() {
    var E = EB(), out = [];
    if (!E) return out;
    E.loadLocal().forEach(function (e) {
      if (!e || /^m_/.test(e.id || '') || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) return;
      var d = e.date.replace(/-/g, '');
      out.push({ start: d, end: d, name: e.title, src: 'board', led: false, cal: false, board: true, time: e.start, boardId: e.id });
    });
    return out;
  }
  function fetchRows() {
    if (loading) return; loading = true; $('#scCount').textContent = '불러오는 중…';
    var now = new Date(), mock = HE.isMock();
    loadData().then(function () {
      var months = [-2, -1, 0, 1, 2, 3, 4].map(function (n) { return ymd(new Date(now.getFullYear(), now.getMonth() + n, 1)).slice(0, 6); });
      return Promise.all([Promise.all(months.map(function (m) { return mock ? Promise.resolve(HE.mockInfo(m)) : JMCalData.month(m).catch(function () { return null; }); })), HE.schoolItemsRaw(now).catch(function () { return []; })]);
    }).then(function (r) {
      var list = [];
      function put(x) { // 같은 행사(날짜가 겹치고 이름이 같은 뜻)는 하나로: 내가 추가 > 나이스 > 저장소·시트
        for (var i = 0; i < list.length; i++) { var o = list[i]; if (o.src !== 'board' && HE.overlap(o, x) && HE.same(o.name, x.name)) { o.also = (o.also || []).concat(x.src); if (x.led) o.led = true; return; } }
        list.push(x);
      }
      HE.mineList().forEach(function (e) { put({ start: e.start, end: e.end, name: e.name, src: 'mine', led: e.show.led, cal: e.show.cal, board: e.show.board, time: e.time, id: e.id }); });
      r[0].forEach(function (info) { ((info && info.events) || []).forEach(function (e) { if (e.from === 'class') return; put({ start: e.start, end: e.end, name: e.name, src: 'neis', led: true, cal: true }); }); });
      (r[1] || []).forEach(function (x) { if (x.src === 'teacher') return; put({ start: x.start, end: x.end, name: x.name, src: x.via === 'sheet' ? 'sheet' : 'repo', led: !x.ledOff, cal: true }); });
      boardRows().forEach(function (x) { list.push(x); });
      list.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
      rows = list; loading = false; paint();
    }, function () { loading = false; rows = []; $('#scCount').textContent = '일정을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'; });
  }
  function hidOf(x) { if (x.src === 'mine' || x.src === 'board') return null; var m = HE.match(x.name, x.start, x.end, ''); return m && m.t === 'ev' ? m : null; }
  function dayHid(x) { var m = HE.match(x.name, x.start, x.end, ''); return !!m && m.t === 'day'; }

  function paint() {
    var td = ymd(new Date()), f = key(q);
    var shown = rows.filter(function (x) {
      if (f && key(x.name).indexOf(f) < 0) return false;
      var h = !!hidOf(x);
      if (filt === 'hid') return h;
      if (filt === 'up') return x.end >= td;
      if (filt === 'past') return x.end < td;
      return true;
    });
    $('#scRows').innerHTML = shown.map(function (x, i) {
      var h = hidOf(x), dh = dayHid(x), mineish = x.src === 'mine', ic = function (on, e, t) { return '<span class="ev-ic' + (on ? ' on' : '') + '" title="' + t + (on ? '에 보여요' : '에는 안 보여요') + '">' + e + '</span>'; };
      var acts = '<button type="button" class="adm-btn soft" data-a="edit" data-i="' + i + '">수정</button>' +
        (mineish || x.src === 'board' ? '' : '<button type="button" class="adm-btn ' + (h ? 'soft' : 'ghost') + '" data-a="' + (h ? 'show' : 'hide') + '" data-i="' + i + '">' + (h ? '다시 보이기' : '숨기기') + '</button>') +
        (mineish || x.src === 'board' ? '<button type="button" class="adm-btn danger" data-a="del" data-i="' + i + '">삭제</button>' : '');
      return '<div class="ev-row' + (h || dh ? ' hid' : '') + (x.end < td ? ' past' : '') + '" role="listitem" data-i="' + i + '"><span class="ev-d">' + md(x.start) + (x.end !== x.start ? '~' + md(x.end) : '') + '</span>' +
        '<span class="ev-n"><b>' + esc(x.name) + '</b>' + (x.time ? ' <em>' + esc(HE.timeText(x.time)) + '</em>' : '') + '<i class="ev-src s-' + x.src + '">' + SRC[x.src] + (x.also && x.src === 'mine' ? ' (같은 행사 하나로 합쳤어요)' : '') + (h ? ' · 숨김' : '') + (dh ? ' · 날짜 전체 숨김' : '') + '</i></span>' +
        '<span class="ev-ics">' + ic(x.led && !(h && HE.scope().led), '📺', '전광판') + ic(x.cal && !(h && HE.scope().cal), '📅', '달력') + ic(x.board, '🏫', '행사 방송') + '</span>' +
        '<span class="ev-acts">' + acts + '</span></div>';
    }).join('') || '<p class="adm-note ev-none">' + (rows.length ? '이 보기에는 일정이 없어요.' : loading ? '' : '일정이 없어요. 위의 「＋ 일정 추가」를 눌러 보세요.') + '</p>';
    shownRows = shown;
    $('#scCount').textContent = '일정 ' + shown.length + '개' + (HE.count() ? ' · 숨김 ' + HE.count() + '개' : '');
    $$('#scFilt button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-f') === filt); });
    var s = HE.scope(); $('#scSCal').checked = s.cal && s.panel; $('#scSLed').checked = s.led;
    var days = HE.list().filter(function (x) { return x.t === 'day'; });
    $('#scHidDays').innerHTML = days.length ? '<p class="adm-ftitle">날짜 통째로 숨긴 날</p>' + days.map(function (x, i) { return '<span class="ev-hdd">' + md(x.d) + ' <button type="button" class="adm-btn soft" data-day="' + x.d + '">풀기</button></span>'; }).join('') : '';
    $('#scAll').disabled = !HE.count();
  }
  var shownRows = [];

  /* ───────── 일정 추가·수정 폼 ───────── */
  function newForm(pre0) {
    var t = new Date(), s = ymd(t);
    form = Object.assign({ id: '', name: '', s: s, e: s, time: '', led: true, cal: true, board: false, ahead: 3, view: new Date(t.getFullYear(), t.getMonth(), 1), origin: null, fresh: true,
      link: '', install: '', teardown: '', classes: '', icon: 'broadcast', notice: '', btnText: '' }, pre0 || {});
    if (form.s) { var v = pd(form.s); form.view = new Date(v.getFullYear(), v.getMonth(), 1); }
    paintForm(); $('#scForm').hidden = false; var n = $('#scName'); if (n) setTimeout(function () { try { n.focus(); } catch (e) {} }, 30);
  }
  function calHtml() {
    var v = form.view, y = v.getFullYear(), m = v.getMonth(), first = new Date(y, m, 1).getDay(), last = new Date(y, m + 1, 0).getDate(), td = ymd(new Date());
    var h = '<div class="ev-cal"><div class="ev-ch"><button type="button" class="ev-nav" data-nav="-1" aria-label="이전 달">‹</button><b>' + y + '년 ' + (m + 1) + '월</b><button type="button" class="ev-nav" data-nav="1" aria-label="다음 달">›</button></div><div class="ev-cg">';
    WD.forEach(function (w, i) { h += '<span class="ev-cw' + (i === 0 ? ' su' : i === 6 ? ' sa' : '') + '">' + w + '</span>'; });
    for (var i = 0; i < first; i++) h += '<span></span>';
    for (var d = 1; d <= last; d++) {
      var k = y + pad(m + 1) + pad(d), cls = 'ev-cd' + (k >= form.s && k <= form.e ? ' in' : '') + (k === form.s ? ' ev-s' : '') + (k === form.e ? ' ev-e' : '') + (k === td ? ' today' : '') + ((first + d - 1) % 7 === 0 ? ' su' : (first + d - 1) % 7 === 6 ? ' sa' : '');
      h += '<button type="button" class="' + cls + '" data-d="' + k + '">' + d + '</button>';
    }
    return h + '</div></div>';
  }
  function previewHtml() {
    var nm = form.name.trim() || '행사 이름', td = ymd(new Date()), lines = [];
    if (form.led) {
      lines.push('<p class="ev-pv"><b>📺 전광판에 이렇게 흘러요</b><span>' + esc(HE.ledLine(form.s, nm, form.time, form.s)) + '</span>' +
        (form.ahead > 0 ? '<span class="dim">' + esc(HE.ledLine(form.s, nm, form.time, ymd(new Date(pd(form.s).getTime() - 86400000)))) + '</span>' : '') + '</p>');
    }
    if (form.cal) {
      var T = global.JMCalData ? JMCalData.classify(nm, '') : 'event';
      lines.push('<p class="ev-pv"><b>📅 달력에는 이렇게 보여요</b><span class="ev-chip">📌 ' + esc(nm) + '</span>' + (form.time ? '<span class="dim">' + esc(HE.timeText(form.time)) + '</span>' : '') + '</p>');
    }
    if (form.board) lines.push('<p class="ev-pv"><b>🏫 행사 방송 안내판</b><span>' + (form.time ? esc(HE.timeText(form.time)) + ' 시작 · ' : '') + '정문 앞에 안내판이 서요</span></p>');
    return lines.join('') || '<p class="ev-pv warn">어디에 보일지 하나 이상 골라 주세요.</p>';
  }
  function paintForm() {
    var E = EB(), icons = E ? Object.keys(E.ICON_NAMES).map(function (k) { return '<option value="' + k + '"' + (k === form.icon ? ' selected' : '') + '>' + E.ICON_NAMES[k] + '</option>'; }).join('') : '';
    var rng = form.s === form.e ? mdl(form.s) : mdl(form.s) + ' ~ ' + mdl(form.e);
    var card = function (k, ic, t, sub, on) { return '<button type="button" class="ev-card' + (on ? ' on' : '') + '" data-card="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '"><span class="ev-ck">' + (on ? '✔' : '') + '</span><span class="ev-ci">' + ic + '</span><b>' + t + '</b><small>' + sub + '</small></button>'; };
    $('#scForm').innerHTML =
      '<div class="ev-fh"><b>' + (form.id ? '일정 고치기' : form.origin ? '내 일정으로 고치기' : '새 일정') + '</b><button type="button" class="adm-btn ghost" id="scX">닫기 ✕</button></div>' +
      '<div class="ev-fb"><div class="ev-fl">' +
      '<label class="ev-lab">행사 이름<input id="scName" type="text" maxlength="40" placeholder="예: 지진 대피 훈련" value="' + esc(form.name) + '" autocomplete="off"></label>' +
      '<div class="ev-lab">날짜 <span class="ev-sel" id="scSel">' + esc(rng) + '</span><small>하루는 한 번, 여러 날은 처음과 끝을 눌러요</small></div>' + calHtml() +
      '<label class="ev-lab">시간 <small>(안 정해도 돼요)</small><span class="ev-tm"><input id="scTime" type="time" value="' + esc(form.time) + '"><button type="button" class="adm-btn ghost" id="scNoTime">시간 없음</button></span></label></div>' +
      '<div class="ev-fr"><div class="ev-lab">어디에 보일까요? <small>여러 개 골라도 돼요</small></div><div class="ev-cards">' +
      card('led', '📺', '전광판', '흐르는 글', form.led) + card('cal', '📅', '달력', '날짜 칸에 보여요', form.cal) + card('board', '🏫', '행사 방송 안내판', '줌 링크·설치/철거', form.board) + '</div>' +
      (form.led ? '<div class="ev-lab">전광판에 언제부터 흘릴까요?<span class="ev-ah" id="scAh">' + AHEAD.map(function (a) { return '<button type="button" data-ah="' + a[0] + '" class="' + (form.ahead === a[0] ? 'on' : '') + '">' + a[1] + '</button>'; }).join('') + '</span></div>' : '') +
      '<div class="ev-pvs" id="scPv">' + previewHtml() + '</div>' +
      (form.board ? '<div class="ev-bd"><p class="adm-ftitle">행사 방송 안내판 <small>링크는 이 기기에만 저장돼요</small></p>' +
        '<label class="ev-lab">줌·유튜브 링크<input id="scLink" type="text" maxlength="600" placeholder="https://…" value="' + esc(form.link) + '" autocomplete="off"></label>' +
        '<div class="ev-g3"><label class="ev-lab">설치 시각<input id="scIns" type="time" value="' + esc(form.install || hmAdd(form.time, -30)) + '"></label><label class="ev-lab">시작 <small>(위 시간)</small><input id="scSt" type="time" value="' + esc(form.time) + '" disabled></label><label class="ev-lab">철거 시각<input id="scTear" type="time" value="' + esc(form.teardown || hmAdd(form.time, 60)) + '"></label></div>' +
        '<div class="ev-g3"><label class="ev-lab">대상 반<input id="scCls" type="text" maxlength="60" placeholder="전체" value="' + esc(form.classes) + '"></label><label class="ev-lab">안내판 그림<select id="scIcon">' + icons + '</select></label><label class="ev-lab">단추 문구<input id="scBtn" type="text" maxlength="16" placeholder="눌러서 들어가요" value="' + esc(form.btnText) + '"></label></div>' +
        '<label class="ev-lab">안내문<input id="scNotice" type="text" maxlength="40" placeholder="예: 시간에 맞춰 들어가요" value="' + esc(form.notice) + '"></label></div>' : '') +
      '</div></div><div class="ev-ff"><span id="scFMsg" class="adm-msg" role="status"></span><button type="button" class="adm-btn ghost" id="scCancel">취소</button><button type="button" class="adm-btn main ev-save" id="scSave">저장</button></div>';
  }
  function readForm() { // 입력칸 → form
    var g = function (id) { var e = $('#' + id); return e ? e.value : null; };
    var v;
    if ((v = g('scName')) != null) form.name = v;
    if ((v = g('scTime')) != null) form.time = v;
    if ((v = g('scLink')) != null) form.link = v.trim();
    if ((v = g('scIns')) != null) form.install = v;
    if ((v = g('scTear')) != null) form.teardown = v;
    if ((v = g('scCls')) != null) form.classes = v.trim();
    if ((v = g('scIcon')) != null) form.icon = v;
    if ((v = g('scBtn')) != null) form.btnText = v.trim();
    if ((v = g('scNotice')) != null) form.notice = v.trim();
  }
  function fmsg(t, k) { var m = $('#scFMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (k ? ' ' + k : ''); } }
  function dayList(s, e) { var out = [], d = pd(s), n = 0; while (ymd(d) <= e && n++ < 14) { out.push(ymd(d)); d.setDate(d.getDate() + 1); } return out; }
  function writeBoards(id, f) { // 이 일정의 안내판을 이 기기 저장소에 다시 적어요
    var E = EB(); if (!E) return;
    var list = E.loadLocal().filter(function (x) { return String(x.id).indexOf(pre(id)) !== 0; });
    if (f) dayList(f.s, f.e).forEach(function (d) { list.push({ id: pre(id) + d, title: f.name.trim(), notice: f.notice, link: f.link, date: dash(d), install: f.install, start: f.time, teardown: f.teardown, classes: f.classes && f.classes !== '전체' ? f.classes : 'all', icon: f.icon || 'broadcast', btnText: f.btnText }); });
    E.saveLocal(list); E.update();
  }
  function save() {
    readForm();
    var E = EB(), nm = form.name.trim();
    if (!nm) { fmsg('행사 이름을 적어 주세요.', 'bad'); $('#scName').focus(); return; }
    if (!(form.led || form.cal || form.board)) { fmsg('어디에 보일지 하나 이상 골라 주세요.', 'bad'); return; }
    if (form.board) {
      if (!form.time) { fmsg('행사 방송은 시간을 정해 주세요.', 'bad'); return; }
      if (!(form.install <= form.time && form.time <= form.teardown)) { fmsg('시각은 설치 → 시작 → 철거 순서여야 해요.', 'bad'); return; }
      if (form.link && E && !E.okLink(form.link)) { fmsg('링크는 https:// 로 시작하고 띄어쓰기가 없어야 해요.', 'bad'); return; }
    }
    var id = form.id;
    HE.mineSave({ id: id || undefined, name: nm, start: form.s, end: form.e, time: form.time, show: { led: form.led, cal: form.cal, board: form.board }, ahead: form.ahead }).then(function (r) {
      if (!r.ok) { fmsg('저장하지 못했어요. 이 기기의 저장 공간을 확인해 주세요.', 'bad'); return; }
      writeBoards(r.id, form.board ? form : null);
      var p = form.origin ? HE.hideEvent(form.origin.name, form.origin.start) : Promise.resolve();
      return p.then(function () { $('#scForm').hidden = true; form = null; msg('저장했어요. 전광판·달력에 바로 보여요.', 'ok'); fetchRows(); });
    });
  }

  /* ───────── 이벤트 ───────── */
  function rowOf(el) { var b = el.closest('[data-i]'); return b ? shownRows[+b.getAttribute('data-i')] : null; }
  function openEdit(x) {
    if (x.src === 'board') { var t = api.el.querySelector('.adm-tab[data-tab="ebc"]'); if (t) t.click(); return; }
    if (x.src === 'mine') {
      var e = HE.mineGet(x.id); if (!e) return;
      var o = { id: e.id, name: e.name, s: e.start, e: e.end, time: e.time, led: e.show.led, cal: e.show.cal, board: e.show.board, ahead: e.ahead };
      if (e.show.board && EB()) { var b = EB().loadLocal().filter(function (z) { return String(z.id).indexOf(pre(e.id)) === 0; })[0]; if (b) Object.assign(o, { link: b.link || '', install: b.install || '', teardown: b.teardown || '', classes: b.classes === 'all' ? '' : (b.classes || ''), icon: b.icon || 'broadcast', notice: b.notice || '', btnText: b.btnText || '' }); }
      newForm(o);
    } else newForm({ name: x.name, s: x.start < ymd(new Date()) && x.end >= ymd(new Date()) ? ymd(new Date()) : x.start, e: x.end, origin: { name: x.name, start: x.start }, led: true, cal: true });
  }
  function done(p, text) { p.then(function (ok) { msg(ok === false ? '저장하지 못했어요. 이 기기의 저장 공간을 확인해 주세요.' : text, ok === false ? 'bad' : 'ok'); fetchRows(); }); }

  var ext = {
    id: 'events', label: '일정 관리', wide: true, first: true, home: true, html: HTML,
    init: function (a) {
      api = a;
      $('#scAdd').addEventListener('click', function () { newForm(); });
      $('#scQ').addEventListener('input', function () { q = this.value; paint(); });
      $('#scFilt').addEventListener('click', function (e) { var b = e.target.closest('button[data-f]'); if (b) { filt = b.getAttribute('data-f'); paint(); } });
      $('#scRows').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-a]'); if (!b) return; var x = rowOf(b), act = b.getAttribute('data-a'); if (!x) return;
        if (act === 'edit') openEdit(x);
        else if (act === 'hide') done(HE.hideEvent(x.name, x.start), '숨겼어요. 이 기기의 달력·전광판에서 안 보여요.');
        else if (act === 'show') { var m = HE.match(x.name, x.start, x.end, ''); if (m) done(HE.restore(m), '다시 보이게 했어요.'); }
        else if (act === 'del') {
          if (!confirm('「' + x.name + '」 일정을 지울까요?')) return;
          if (x.src === 'board') { var E = EB(); E.saveLocal(E.loadLocal().filter(function (z) { return z.id !== x.boardId; })); E.update(); msg('지웠어요.', 'ok'); fetchRows(); return; }
          HE.mineDelete(x.id).then(function () { writeBoards(x.id, null); msg('지웠어요.', 'ok'); fetchRows(); });
        }
      });
      $('#scForm').addEventListener('click', function (e) {
        var t = e.target;
        if (t.closest('#scX') || t.closest('#scCancel')) { $('#scForm').hidden = true; form = null; return; }
        if (t.closest('#scSave')) { save(); return; }
        if (!form) return;
        var nav = t.closest('[data-nav]'), d = t.closest('[data-d]'), c = t.closest('[data-card]'), ah = t.closest('[data-ah]');
        if (nav) { readForm(); form.view = new Date(form.view.getFullYear(), form.view.getMonth() + (+nav.getAttribute('data-nav')), 1); paintForm(); }
        else if (d) { // 처음 누름 = 하루, 이어서 뒤 날짜 = 기간, 앞 날짜나 같은 날 = 다시 시작
          readForm(); var k = d.getAttribute('data-d');
          if (!form.fresh && form.s === form.e && k > form.s) form.e = k; else { form.s = k; form.e = k; form.fresh = false; }
          paintForm();
        } else if (c) { readForm(); var n = c.getAttribute('data-card'); form[n] = !form[n]; if (n === 'board' && form.board && !form.time) form.time = '10:00'; paintForm(); }
        else if (ah) { readForm(); form.ahead = +ah.getAttribute('data-ah'); paintForm(); }
        else if (t.closest('#scNoTime')) { readForm(); form.time = ''; paintForm(); }
      });
      $('#scForm').addEventListener('input', function (e) { if (!form) return; readForm(); var pv = $('#scPv'); if (pv) pv.innerHTML = previewHtml(); if (e.target.id === 'scTime') { var st = $('#scSt'); if (st) st.value = form.time; } });
      $('#scSCal').addEventListener('change', function () { var v = this.checked; HE.setScope('cal', v).then(function () { return HE.setScope('panel', v); }).then(function () { msg('저장했어요.', 'ok'); paint(); }); });
      $('#scSLed').addEventListener('change', function () { done(HE.setScope('led', this.checked), '저장했어요.'); });
      $('#scAll').addEventListener('click', function () { if (confirm('숨긴 일정을 모두 다시 보이게 할까요?')) done(HE.restoreAll(), '모두 풀었어요.'); });
      $('#scHidDays').addEventListener('click', function (e) { var b = e.target.closest('[data-day]'); if (!b) return; var it = HE.list().filter(function (x) { return x.t === 'day' && x.d === b.getAttribute('data-day'); })[0]; if (it) done(HE.restore(it), '풀었어요.'); });
      $('#scExp').addEventListener('click', function () {
        try {
          var blob = new Blob([HE.exportAll(EB() ? EB().loadLocal() : [])], { type: 'application/json' }), a2 = document.createElement('a');
          a2.href = URL.createObjectURL(blob); a2.download = '일정백업_' + ymd(new Date()) + '.json'; document.body.appendChild(a2); a2.click();
          setTimeout(function () { URL.revokeObjectURL(a2.href); a2.remove(); }, 1500); msg('백업 파일을 내려받았어요.', 'ok');
        } catch (x) { msg('백업 파일을 만들지 못했어요.', 'bad'); }
      });
      $('#scImp').addEventListener('click', function () {
        var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json'; inp.style.display = 'none'; document.body.appendChild(inp);
        inp.addEventListener('change', function () {
          var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
          var r = new FileReader();
          r.onload = function () {
            HE.importAll(String(r.result)).then(function (res) {
              if (res.ok && res.boards && res.boards.length && EB()) { var E = EB(), have = E.loadLocal(), ids = {}; res.boards.forEach(function (b) { if (b && b.id) ids[b.id] = b; }); have = have.filter(function (b) { return !ids[b.id]; }); Object.keys(ids).forEach(function (k) { have.push(ids[k]); }); E.saveLocal(have); E.update(); }
              msg(res.ok ? '불러왔어요(내 일정 ' + res.mine + '개 · 숨김 ' + res.hidden + '개 새로).' : '이 파일은 불러올 수 없어요. 「일정 관리」 백업(.json)인지 확인해 주세요.', res.ok ? 'ok' : 'bad'); fetchRows();
            });
          };
          r.readAsText(f);
        });
        inp.click();
      });
      document.addEventListener('jm-calhide-change', function () { if (api && api.el && $('#scRows') && !form && !loading && rows.length) fetchRows(); });
    },
    show: function (a) { api = a || api; if (!rows.length) fetchRows(); else paint(); },
    sync: function () {}
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);
})(window);
