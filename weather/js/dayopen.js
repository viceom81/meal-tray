/*
 * dayopen.js — 「하루 열기」 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 아침 1교시에 담임이 하는 하루 루틴(오늘 날짜 → 시간표 → 날씨 → 하루 일과 …)을 상황판의 여러 프로그램을 차례대로 이어서 열어 줘요.
 *   · 하단 바(정이·무니 메뉴) 「하루 열기」 → 창: 위에 칸 줄(1·2·3… 칸마다 고른 프로그램), 아래에 「시작」 · 「바꾸기」.
 *   · 바꾸기(PIN 없음 — 담임이 자기 교실 칠판에서 바로): 칸 수(1~10), 빈 칸(+) → 프로그램 고르기 판, 칸을 눌러 고른 뒤 앞으로/뒤로·다른 것·비우기,
 *     「처음 예시로」, 「하루 열기 시간 알림」(기본 꺼짐, 시각 설정 — 그 시각부터 15분 동안 정이·무니 위에 안내 칩).
 *   · 시작: 1번 프로그램을 열고, 무대 맨 아래에 진행 띠(「하루 열기 2/4 · 시간표」, 칸 그림, ◀ 이전 · 다음 ▶ · 끝내기)를 띄워요.
 *     프로그램 창은 진행 띠를 가리지 않게 90% 크기로 위쪽에 보여요(창 안 배치·좌표는 그대로). 창을 닫거나 「다음」을 누르면 다음 프로그램.
 *     마지막이 끝나면 정이·무니 「오늘 하루를 시작해요!」 칭찬 화면(4초, 누르면 닫혀요).
 *   · 진행 중에는 .sg-ov 표시(#doMark)를 켜 두어 쉬는 시간 안내창·엉덩이 쿵·공부 시간 준비·쉬는 시간 할 일·점심 영상 창이 끼어들지 않아요
 *     (그 창들의 blocked() 가 .sg-ov 를 봐요). 단, 「공부 시간에 해야 할 일」·「쉬는 시간에 해야 할 일」 칸에서는 그 창 자체를 미리보기로 띄워야 해서 그 칸 동안만 꺼요.
 *     새 판 자동 새로고침도 진행 중엔 기다려요(app.js vcBusy 'dayopen'). 20분 동안 아무도 안 만지면 저절로 끝나요.
 *   · 동요·양치 영상은 진행 중엔 브라우저 전체 화면 대신 창 가득으로 재생해요(진행 띠가 보이게 — song-break.js·lunch-break.js fsReq 가 JMDayOpen.noFs() 를 봐요).
 * 저장(기기별): localStorage 'jm-weather.dayopen' { v:1, slots:[프로그램 id | null], remind:{ on, time:'HH:MM' } } · 'jm-weather.dayopen.chip' = 알림 칩을 닫은/누른 날(yyyymmdd)
 * 사용 기록: popup:dayopen(창 — usage-log 가 공용 창 이름으로 자동) · btn:dayopen_start · btn:dayopen_next · btn:dayopen_prev · btn:dayopen_stop · activity:dayopen_done · popup:dayopen_meal(급식 앱 안 창)
 * 점검: ?dayopen=open(창 바로 열기) · ?dayopen=edit(바꾸기 화면) · ?dayopen=run(바로 시작) · JMDayOpen.state()
 */
(function (global) {
  'use strict';
  var LS = 'jm-weather.dayopen', CHIP = 'jm-weather.dayopen.chip';
  var MINN = 1, MAXN = 10, BAND = 108, IDLE_END = 20 * 60000;
  var DEF = ['calendar', 'timetable', 'weather', 'daily'];
  var IC = 'bar/icons/';
  var Q = new URLSearchParams(global.location ? global.location.search : '');

  function B() { return global.JMBoard || {}; }
  function V(u) { return B().V ? B().V(u) : u; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function chime() { try { if (B().chime) B().chime(); } catch (e) {} }
  function speak(t) { try { if (B().speak) B().speak(t); } catch (e) {} }
  function mascot() { try { return B().bubbleImg ? B().bubbleImg() : 'img/mascot/mascot_idle.png'; } catch (e) { return 'img/mascot/mascot_idle.png'; } }
  function nowD() { return B().now ? B().now() : new Date(); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function click(sel) { var el = document.querySelector(sel); if (el) try { el.click(); } catch (e) {} return !!el; }
  var X = '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var PLAY = '<svg viewBox="0 0 24 24" width="54" height="54" aria-hidden="true"><path d="M8 5.2v13.6c0 .8.9 1.3 1.6.9l10.6-6.8a1.05 1.05 0 0 0 0-1.8L9.6 4.3C8.9 3.9 8 4.4 8 5.2z" fill="currentColor"/></svg>';
  var L_ARR = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var R_ARR = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  var CHEV = '<svg class="do-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  // ───────── 고를 수 있는 프로그램(코드에서 실제로 열 수 있는 것만) ─────────
  // open(): 열기(못 열면 false) · 닫힘 감지: busy() — 공용 창(JMBoard.modalName)·활동 창(.jmcal .jmof .jmwq)·.sg-ov 창(급식판 차리기·급식 앱 안 창)·전체 화면 영상(#songFs #lunchFs)
  //   + card(미리보기 창: 공부 시간·쉬는 시간 할 일) · avail(): 지금 못 쓰는 까닭('' 이면 쓸 수 있음)
  function feat(id) { return function () { if (!B().feature) return false; B().feature(id); return true; }; }
  var PROGS = [
    { id: 'calendar', name: '오늘 날짜', sub: '달력', icon: 'btn_calendar.png', open: feat('calendar') },
    { id: 'timetable', name: '시간표', sub: '오늘 우리 반', icon: 'btn_timetable.png', open: function () { if (!global.JMTT) return false; JMTT.openPopup(); return true; } },
    { id: 'weather', name: '날씨', sub: '지금 날씨', icon: 'btn_weather.svg', open: function () { var a = B().act; if (!a || !a.wx) return false; a.wx('detail'); return true; } },
    { id: 'outfit', name: '옷차림', sub: '오늘 입을 옷', icon: 'btn_outfit.png', open: feat('outfit') },
    { id: 'dust', name: '미세먼지', sub: '오늘 공기', icon: 'btn_dust.png', open: feat('dust') },
    { id: 'daily', name: '하루 일과', sub: '오늘 할 일 순서', icon: 'btn_daily.png', open: feat('daily') },
    { id: 'meal', name: '오늘의 급식', sub: '급식판 학습지', icon: 'btn_meal.png', open: function () { return openMeal(); } },
    { id: 'tray', name: '급식판 차리기', sub: '식판에 놓기', icon: 'btn_tray.svg', open: function () { return !!(global.JMTray && JMTray.open()); },
      avail: function () { return global.JMTray && JMTray.enabled() ? '' : '관리 화면에서 꺼져 있어요'; } },
    { id: 'worksheet', name: '학습지 모음', sub: '영역별 학습지', icon: 'btn_worksheet.png', open: feat('worksheet') },
    { id: 'study', name: '공부 시간에 해야 할 일', short: '공부 시간 할 일', sub: '앉기·보기·책 펴기', icon: 'btn_ready.svg', card: '#readyCard', closeSel: '#readyCard .rdy-x',
      open: function () { if (!global.JMStudyReady || !JMStudyReady.preview) return false; JMStudyReady.preview(); return true; } },
    { id: 'break', name: '쉬는 시간에 해야 할 일', short: '쉬는 시간 할 일', sub: '화장실·물·놀이', icon: 'btn_break.svg', card: '#breakTodo', closeSel: '#breakTodo .btd-x',
      open: function () { if (!global.JMBreakTodo || !JMBreakTodo.preview) return false; JMBreakTodo.preview(); return true; } },
    { id: 'song', name: '엉덩이 쿵 동요', short: '엉덩이 쿵', sub: '동요 영상', icon: 'btn_song.svg', open: function () { return !!(global.JMSong && JMSong.testPlay && JMSong.testPlay()); },
      avail: function () { return global.JMSong && JMSong.source && JMSong.source() ? '' : '동요 영상이 아직 없어요'; } },
    { id: 'brush', name: '양치·청결 영상', short: '양치·청결', sub: '이어 보기', icon: 'btn_brush.svg', open: function () { return !!(global.JMLunch && JMLunch.testPlay && JMLunch.testPlay(0)); },
      avail: function () { return global.JMLunch && JMLunch.videos && JMLunch.videos().length ? '' : '영상 목록이 비어 있어요'; } }
  ];
  var BYID = {}; PROGS.forEach(function (p) { BYID[p.id] = p; });
  function availOf(p) { try { return p && p.avail ? p.avail() : ''; } catch (e) { return ''; } }
  function shortName(p) { return p.short || p.name; }

  // ───────── 저장(기기별) ─────────
  function firstClass() {
    try {
      var course = global.Notices && Notices.view ? Notices.view().course : '초등';
      var T = global.Bell ? Bell.table(course === '전체' ? '초등' : course) : [];
      var r = T.filter(function (x) { return x.kind === 'class'; })[0];
      if (r) return pad(Math.floor(r.from / 60)) + ':' + pad(r.from % 60);
    } catch (e) {}
    return '09:00';
  }
  function load() {
    var o = null; try { o = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) {}
    var st = { slots: DEF.slice(), def: true, remind: { on: false, time: '' } };
    if (o && Array.isArray(o.slots) && o.slots.length) {
      st.slots = o.slots.slice(0, MAXN).map(function (id) { return id && BYID[id] ? id : null; }); st.def = false;
    }
    if (o && o.remind) { st.remind.on = o.remind.on === true; st.remind.time = /^\d{2}:\d{2}$/.test(o.remind.time || '') ? o.remind.time : ''; }
    return st;
  }
  function save() { try { localStorage.setItem(LS, JSON.stringify({ v: 1, slots: ST.slots, remind: ST.remind })); } catch (e) {} ST.def = false; }
  var ST = load();
  function remindTime() { return ST.remind.time || firstClass(); }

  // ───────── 창(보기 · 바꾸기) ─────────
  var E = { edit: false, sel: -1, pick: -1 };
  function open(mode) {
    if (!B().openModal) return;
    if (R) return;
    ST = load(); E = { edit: mode === 'edit', sel: -1, pick: -1 };
    hideChip();
    B().openModal('<div class="do-wrap"></div>', { name: 'dayopen', cls: 'do-box', width: 1700, label: '하루 열기' });
    render();
  }
  function box() { var b = $('modalBox'); return b && b.classList.contains('do-box') && B().modalName && B().modalName() === 'dayopen' ? b : null; }
  function slotW(n, gap) { return Math.max(132, Math.min(250, Math.floor((1560 - (n - 1) * gap) / n))); }
  function slotHtml(id, i, edit) {
    var p = id ? BYID[id] : null, na = p ? availOf(p) : '';
    var cls = 'do-slot' + (p ? '' : ' empty') + (na ? ' na' : '') + (edit && E.sel === i ? ' sel' : '');
    var inner = '<i class="do-num">' + (i + 1) + '</i>' + (p ?
      '<img src="' + esc(V(IC + p.icon)) + '" alt=""><b>' + esc(shortName(p)) + '</b>' + (na ? '<small class="do-na">' + esc(na) + '</small>' : '<small>' + esc(p.sub || '') + '</small>') :
      '<span class="do-plus" aria-hidden="true">+</span><b>' + (edit ? '눌러서 고르기' : '빈 칸') + '</b><small>' + (edit ? '' : '건너뛰어요') + '</small>');
    return edit ? '<button type="button" class="' + cls + '" data-slot="' + i + '" aria-label="' + (i + 1) + '번 칸 ' + (p ? esc(p.name) : '비어 있음') + '">' + inner + '</button>'
      : '<div class="' + cls + '" role="listitem" aria-label="' + (i + 1) + '번 ' + (p ? esc(p.name) : '빈 칸') + '">' + inner + '</div>';
  }
  function slotsRow(edit) {
    var n = ST.slots.length, gap = edit ? 18 : 44, w = slotW(n, gap);
    var h = ST.slots.map(function (id, i) { return (i && !edit ? CHEV : '') + slotHtml(id, i, edit); }).join('');
    return '<div class="do-slots' + (edit ? ' edit' : '') + '" role="list" style="--sw:' + w + 'px;--gap:' + gap + 'px">' + h + '</div>';
  }
  function render() {
    var bx = box(); if (!bx) return;
    var w = bx.querySelector('.do-wrap'); if (!w) return;
    bx.classList.toggle('editing', E.edit);
    var head = '<div class="do-head"><img class="do-hic" src="' + esc(V(IC + 'btn_dayopen.svg')) + '" alt=""><span class="m-title">하루 열기</span>' +
      '<span class="do-hsub">' + (E.edit ? '· 바꾸기 <small>우리 반 아침 순서를 정해요</small>' : '차례대로 열려요') + '</span>' +
      '<button type="button" class="m-x do-x" data-do="close" aria-label="닫기">' + X + '</button></div>';
    var html;
    if (!E.edit) {
      var cnt = ST.slots.filter(function (id) { return id && !availOf(BYID[id]); }).length;
      html = head + slotsRow(false) +
        '<p class="do-hint">' + (ST.def ? '<b>처음 예시</b>예요. 「바꾸기」를 눌러 우리 반 아침 순서로 바꿔 보세요.' : (cnt ? '창을 닫거나 「다음」을 누르면 다음 칸이 열려요.' : '열 수 있는 칸이 없어요. 「바꾸기」에서 골라 주세요.')) + '</p>' +
        '<div class="do-foot"><div class="do-say"><img src="' + esc(mascot()) + '" alt="정이와 무니"><span>오늘 하루를<br>열어 볼까요?</span></div>' +
        '<button type="button" class="do-start" data-do="start"' + (cnt ? '' : ' disabled') + '>' + PLAY + '<span>시작</span></button>' +
        '<button type="button" class="do-btn do-editb" data-do="edit">바꾸기</button></div>';
    } else {
      var n = ST.slots.length, s = E.sel, sp = s >= 0 ? ST.slots[s] : null;
      var rt = remindTime();
      html = head +
        '<div class="do-cnt"><span class="do-lab">칸 수</span>' +
        '<button type="button" class="do-rnd" data-do="minus" aria-label="칸 줄이기"' + (n <= MINN ? ' disabled' : '') + '>−</button>' +
        '<b class="do-n" aria-live="polite">' + n + '</b>' +
        '<button type="button" class="do-rnd" data-do="plus" aria-label="칸 늘리기"' + (n >= MAXN ? ' disabled' : '') + '>+</button>' +
        '<small class="do-cnt-note">1~10칸</small>' +
        '<button type="button" class="do-btn soft do-reset" data-do="reset">처음 예시로</button></div>' +
        slotsRow(true) +
        '<div class="do-tools" aria-label="고른 칸 바꾸기">' + (s >= 0 ?
          '<span class="do-tsel"><b>' + (s + 1) + '번 칸</b>' + (sp ? esc(shortName(BYID[sp])) : '빈 칸') + '</span>' +
          '<button type="button" class="do-btn" data-do="left"' + (s <= 0 ? ' disabled' : '') + '>' + L_ARR + '앞으로</button>' +
          '<button type="button" class="do-btn" data-do="right"' + (s >= n - 1 ? ' disabled' : '') + '>뒤로' + R_ARR + '</button>' +
          '<button type="button" class="do-btn" data-do="pick">' + (sp ? '다른 것 고르기' : '고르기') + '</button>' +
          '<button type="button" class="do-btn warn" data-do="clear"' + (sp ? '' : ' disabled') + '>비우기</button>' :
          '<span class="do-tnote">칸을 누르면 순서를 바꾸거나 비울 수 있어요. 빈 칸(+)을 누르면 프로그램을 골라요.</span>') + '</div>' +
        '<div class="do-set"><span class="do-lab">하루 열기 시간 알림 <small>그 시각에 정이·무니 위에 「하루 열기 시간이에요」</small></span>' +
        '<button type="button" class="do-sw' + (ST.remind.on ? ' on' : '') + '" data-do="remind" role="switch" aria-checked="' + ST.remind.on + '"><i></i><span>' + (ST.remind.on ? '켜짐' : '꺼짐') + '</span></button>' +
        '<span class="do-time' + (ST.remind.on ? '' : ' off') + '"><button type="button" class="do-rnd sm" data-do="tminus" aria-label="5분 앞으로"' + (ST.remind.on ? '' : ' disabled') + '>−</button>' +
        '<b>' + esc(rt) + '</b><button type="button" class="do-rnd sm" data-do="tplus" aria-label="5분 뒤로"' + (ST.remind.on ? '' : ' disabled') + '>+</button></span></div>' +
        '<div class="do-foot edit"><span class="do-saved">바꾼 것은 이 기기에 바로 저장돼요</span><button type="button" class="do-btn main" data-do="done">다 했어요</button></div>';
    }
    w.innerHTML = html + (E.pick >= 0 ? pickHtml() : '');
    w.onclick = onClick;
  }
  function pickHtml() {
    var cur = ST.slots[E.pick];
    return '<div class="do-pick" role="dialog" aria-label="프로그램 고르기"><div class="do-phead"><b>' + (E.pick + 1) + '번 칸에 넣을 프로그램</b>' +
      '<button type="button" class="do-btn soft" data-do="pickx">닫기</button></div><div class="do-pgrid">' +
      PROGS.map(function (p) {
        var na = availOf(p);
        return '<button type="button" class="do-pc' + (cur === p.id ? ' cur' : '') + (na ? ' na' : '') + '" data-p="' + p.id + '"' + (na ? ' disabled' : '') + '>' +
          '<img src="' + esc(V(IC + p.icon)) + '" alt=""><b>' + esc(p.name) + '</b><small>' + esc(na || p.sub || '') + '</small></button>';
      }).join('') + '</div></div>';
  }
  function onClick(e) {
    var t = e.target.closest('[data-do], [data-slot], [data-p]'); if (!t || t.disabled) return;
    if (t.dataset.p) { ST.slots[E.pick] = t.dataset.p; E.sel = E.pick; E.pick = -1; save(); chime(); render(); return; }
    if (t.dataset.slot != null) {
      var i = +t.dataset.slot; chime();
      if (!ST.slots[i]) { E.sel = i; E.pick = i; } else E.sel = E.sel === i ? -1 : i;
      render(); return;
    }
    var k = t.dataset.do, n = ST.slots.length, s = E.sel;
    if (k === 'close') { B().closeModal(); return; }
    chime();
    if (k === 'start') { start(); return; }
    if (k === 'edit') { E.edit = true; E.sel = -1; log('btn', 'dayopen_edit'); }
    else if (k === 'done') { E.edit = false; E.sel = -1; E.pick = -1; }
    else if (k === 'plus' && n < MAXN) { ST.slots.push(null); save(); }
    else if (k === 'minus' && n > MINN) { ST.slots.pop(); if (E.sel >= ST.slots.length) E.sel = -1; save(); }
    else if (k === 'reset') { ST.slots = DEF.slice(); E.sel = -1; save(); }
    else if (k === 'left' && s > 0) { swap(s, s - 1); E.sel = s - 1; save(); }
    else if (k === 'right' && s >= 0 && s < n - 1) { swap(s, s + 1); E.sel = s + 1; save(); }
    else if (k === 'clear' && s >= 0) { ST.slots[s] = null; save(); }
    else if (k === 'pick' && s >= 0) { E.pick = s; }
    else if (k === 'pickx') { E.pick = -1; }
    else if (k === 'remind') { ST.remind.on = !ST.remind.on; if (ST.remind.on && !ST.remind.time) ST.remind.time = firstClass(); save(); chipCheck(); }
    else if (k === 'tminus' || k === 'tplus') {
      var m = /^(\d{2}):(\d{2})$/.exec(remindTime()), v = (+m[1] * 60 + +m[2] + (k === 'tplus' ? 5 : -5) + 1440) % 1440;
      v = Math.round(v / 5) * 5 % 1440; ST.remind.time = pad(Math.floor(v / 60)) + ':' + pad(v % 60); save();
    }
    render();
  }
  function swap(a, b) { var x = ST.slots[a]; ST.slots[a] = ST.slots[b]; ST.slots[b] = x; }

  // ───────── 급식(오늘의 급식판 학습지 앱)을 상황판 안 창으로 ─────────
  // 같은 탭으로 가면(하단 바 「급식」) 상황판을 떠나서 하루 열기가 끊겨요 → 급식판 차리기 창(js/tray-link.js)과 같은 모양의 iframe 창으로 열어요.
  // 앱 안의 「상황판으로 돌아가기」(../weather/) 를 누르거나 그쪽으로 이동하면 창을 닫아요(상황판 안에 상황판이 또 뜨지 않게).
  var mealOv = null;
  function openMeal() {
    if (document.querySelector('#lunchFs, #songFs')) return false;
    if (!mealOv) {
      mealOv = document.createElement('div'); mealOv.id = 'doMealOv'; mealOv.className = 'sg-ov tl-ov do-meal'; mealOv.hidden = true;
      mealOv.setAttribute('role', 'dialog'); mealOv.setAttribute('aria-modal', 'true'); mealOv.setAttribute('aria-label', '오늘의 급식');
      mealOv.innerHTML = '<div class="tl-back"></div><div class="tl-box"><div class="tl-head"><img class="tl-mas" alt=""><b class="tl-title">오늘의 급식</b>' +
        '<button type="button" class="tl-x" aria-label="오늘의 급식 닫기">' + X.replace(/40/g, '30') + '<span>닫기</span></button></div><div class="tl-body"><p class="tl-wait">급식판을 펴는 중이에요…</p></div></div>';
      mealOv.querySelector('.tl-x').addEventListener('click', closeMeal);
      ($('ui') || document.body).appendChild(mealOv);
    }
    if (!mealOv.hidden) return true;
    mealOv.querySelector('.tl-mas').src = mascot();
    var f = document.createElement('iframe'); f.className = 'tl-frame'; f.title = '오늘의 급식'; f.setAttribute('allow', 'autoplay; fullscreen'); f.src = '../?from=board';
    f.addEventListener('load', function () {
      try {
        var w = f.contentWindow;
        if (/\/weather\/?(index\.html)?$/.test(w.location.pathname)) { closeMeal(); return; }
        w.document.addEventListener('click', function (e) {
          var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return;
          var u = new URL(a.getAttribute('href'), w.location.href);
          if (u.origin === location.origin && /\/weather\/?(index\.html)?$/.test(u.pathname)) { e.preventDefault(); e.stopImmediatePropagation(); closeMeal(); }
        }, true);
      } catch (e) {}
    });
    mealOv.querySelector('.tl-body').appendChild(f);
    mealOv.hidden = false;
    log('popup', 'dayopen_meal');
    try { if (B().duck) B().duck(true); } catch (e) {}
    document.addEventListener('keydown', mealKey, true);
    return true;
  }
  function closeMeal() {
    if (!mealOv || mealOv.hidden) return;
    var f = mealOv.querySelector('iframe'); if (f) { f.src = 'about:blank'; f.remove(); }
    try { if (global.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    mealOv.hidden = true;
    document.removeEventListener('keydown', mealKey, true);
    try { if (B().duck) B().duck(false); } catch (e) {}
  }
  function mealKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closeMeal(); } }

  // ───────── 실행 ─────────
  var R = null, layer = null, poll = 0, lastTouch = Date.now();
  var OVSEL = '.jmof, .jmwq, .jmcal, .vid-ov, .evt-v, .ttu-wrap.fixed, #songFs, #lunchFs, .sg-ov:not([hidden]):not(#doMark)';
  function busy(p) {
    try {
      if (B().modalName && B().modalName()) return true;
      if (document.body.classList.contains('adm-open')) return true;
      if (document.querySelector(OVSEL)) return true;
      if (p && p.card) { var c = document.querySelector(p.card); if (c && !c.hidden && !c.classList.contains('out')) return true; }
    } catch (e) {}
    return false;
  }
  function closeAll(p) {
    try { if (B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
    ['.jmof [data-act="close"]', '.jmwq [data-act="close"]', '.jmcal [data-act="close"]', '#songFs .sng-fx', '#lunchFs .lnc-fx'].forEach(click);
    try { if (global.JMTray && JMTray.isOpen && JMTray.isOpen()) JMTray.close(); } catch (e) {}
    closeMeal();
    if (p && p.card) { var c = document.querySelector(p.card); if (c && !c.hidden) click(p.closeSel); }
  }
  function ensureLayer() {
    if (layer) return;
    var ui = $('ui') || document.body;
    var mk = document.createElement('div'); mk.id = 'doMark'; mk.className = 'sg-ov do-mark'; mk.hidden = true; mk.setAttribute('aria-hidden', 'true'); ui.appendChild(mk);
    var dim = document.createElement('div'); dim.id = 'doDim'; dim.className = 'do-dim'; dim.hidden = true; dim.setAttribute('aria-hidden', 'true'); ui.appendChild(dim);
    layer = document.createElement('div'); layer.id = 'doLayer'; layer.className = 'do-layer'; layer.hidden = true;
    layer.innerHTML = '<div class="do-band" role="region" aria-label="하루 열기 진행">' +
      '<img class="do-bmas" alt="">' +
      '<div class="do-btx"><small>하루 열기</small><b class="do-bnow"></b></div>' +
      '<div class="do-steps" aria-hidden="true"></div>' +
      '<p class="do-bmsg" role="status" aria-live="polite"></p>' +
      '<button type="button" class="do-bb" data-r="prev">' + L_ARR + '<span>이전</span></button>' +
      '<button type="button" class="do-bb main" data-r="next"><span>다음</span>' + R_ARR + '</button>' +
      '<button type="button" class="do-bb stop" data-r="stop"><span>끝내기</span></button></div>' +
      '<div class="do-done" hidden><div class="do-dcard"><span class="do-dsun" aria-hidden="true"></span><img class="do-dmas" alt="정이와 무니">' +
      '<div class="do-dtx"><b>오늘 하루를 시작해요!</b><span class="do-dsub"></span></div></div></div>';
    document.body.appendChild(layer);
    layer.addEventListener('click', function (e) {
      if (e.target.closest('.do-done')) { end(); return; }
      var b = e.target.closest('[data-r]'); if (!b || b.disabled || !R) return;
      var t = Date.now(); if (t - (R.lock || 0) < 600) return; R.lock = t;
      chime();
      if (b.dataset.r === 'next') { log('btn', 'dayopen_next'); next(); }
      else if (b.dataset.r === 'prev') { log('btn', 'dayopen_prev'); if (R.i > 0) go(R.i - 1); }
      else { log('btn', 'dayopen_stop'); closeAll(R.list[R.i]); end(); }
    });
    addEventListener('resize', place);
    document.addEventListener('pointerdown', function () { lastTouch = Date.now(); }, { capture: true, passive: true });
  }
  function place() {
    if (!layer || layer.hidden) return;
    var st = $('stage'); if (!st) return;
    var r = st.getBoundingClientRect(), s = r.width / 1920 || 1;
    layer.style.left = r.left + 'px'; layer.style.top = r.top + 'px'; layer.style.transform = 'scale(' + s + ')';
    document.documentElement.style.setProperty('--do-fs-bottom', Math.max(0, Math.round(innerHeight - r.bottom + BAND * s)) + 'px');
  }
  function setRun(on) {
    ensureLayer();
    var st = $('stage');
    if (st) st.classList.toggle('do-run', on);
    document.documentElement.classList.toggle('do-running', on);
    $('doMark').hidden = !on; $('doDim').hidden = !on; layer.hidden = !on;
    if (on) place();
  }
  function itemMode(p) { // 미리보기 창(공부 시간·쉬는 시간 할 일)은 .sg-ov 표시가 있으면 스스로 숨어서, 그 칸 동안만 꺼요
    var card = !!(p && p.card);
    $('doMark').hidden = card; $('doDim').hidden = card;
    var st = $('stage'); if (st) st.classList.toggle('do-card', card);
  }
  function runList() { return ST.slots.map(function (id) { return id ? BYID[id] : null; }).filter(function (p) { return p && !availOf(p); }); }
  function start() {
    ST = load();
    var list = runList(); if (!list.length) return;
    try { if (B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
    try { if (B().closeBar) B().closeBar(); } catch (e) {}
    hideChip(); markChip();
    R = { list: list, i: 0, phase: 'switch', t0: Date.now(), quiet: 0, lock: 0 };
    lastTouch = Date.now();
    setRun(true);
    log('btn', 'dayopen_start');
    layer.querySelector('.do-bmas').src = mascot();
    clearInterval(poll); poll = setInterval(tick, 300);
    go(0);
  }
  function go(i) {
    if (!R) return;
    var was = R.list[R.i];
    R.phase = 'switch'; closeAll(was);
    R.i = i; paint();
    clearTimeout(R.sw);
    R.sw = setTimeout(function () { // 앞 창이 사라지는 움직임(0.25초 안팎)이 끝난 뒤 열어요
      if (!R) return;
      var p = R.list[R.i], ok = false;
      itemMode(p);
      try { ok = p.open() !== false; } catch (e) { console.warn('[하루 열기]', p.id, e); }
      R.phase = ok ? 'opening' : 'fail'; R.t0 = Date.now(); R.quiet = 0; paint();
    }, 380);
  }
  function next() { if (!R) return; if (R.i >= R.list.length - 1) finish(); else go(R.i + 1); }
  function tick() {
    if (!R) return;
    place();
    if (Date.now() - lastTouch > IDLE_END && R.phase !== 'done') { closeAll(R.list[R.i]); end(); return; }
    var p = R.list[R.i];
    if (R.phase === 'opening') {
      if (busy(p)) { R.phase = 'open'; paint(); }
      else if (Date.now() - R.t0 > 8000) { R.phase = 'fail'; R.t0 = Date.now(); paint(); }
    } else if (R.phase === 'open') {
      if (!busy(p)) { if (++R.quiet >= 3) next(); } else R.quiet = 0; // 0.9초 동안 아무 창도 없으면 닫힌 것(창에서 창으로 넘어가는 순간은 건너뛰어요)
    } else if (R.phase === 'fail') {
      if (Date.now() - R.t0 > 3000) next();
    }
  }
  function paint() {
    if (!R || !layer) return;
    var n = R.list.length, p = R.list[R.i];
    layer.querySelector('.do-bnow').innerHTML = '<em>' + (R.i + 1) + '</em>/' + n + ' · ' + esc(shortName(p));
    layer.querySelector('.do-steps').innerHTML = R.list.map(function (q, i) {
      return '<i class="do-st' + (i < R.i ? ' done' : i === R.i ? ' cur' : '') + '"><img src="' + esc(V(IC + q.icon)) + '" alt=""></i>';
    }).join('<span class="do-stl' + '"></span>');
    layer.querySelector('.do-bmsg').textContent = R.phase === 'fail' ? '열지 못했어요 · 곧 다음으로 넘어가요' : (R.i < n - 1 ? '다음: ' + shortName(R.list[R.i + 1]) : '마지막이에요');
    layer.querySelector('[data-r="prev"]').disabled = R.i === 0;
    var nb = layer.querySelector('[data-r="next"] span'); nb.textContent = R.i < n - 1 ? '다음' : '다 했어요';
  }
  function finish() {
    if (!R) return;
    closeAll(R.list[R.i]);
    R.phase = 'done'; clearTimeout(R.sw);
    itemMode(null); $('doDim').hidden = true; // 칭찬 화면은 자기 바탕(양옆 채우기 그늘과 같은 진하기)만
    var d = layer.querySelector('.do-done');
    d.querySelector('.do-dmas').src = mascot();
    d.querySelector('.do-dsub').textContent = '하루 열기 ' + R.list.length + '칸을 모두 했어요';
    layer.querySelector('.do-band').hidden = true;
    d.hidden = false; void d.offsetWidth; d.classList.add('in');
    log('activity', 'dayopen_done');
    setTimeout(function () { speak('오늘 하루를 시작해요!'); }, 300);
    clearTimeout(R.endT); R.endT = setTimeout(end, 4200);
  }
  function end() {
    if (!R) return;
    clearTimeout(R.sw); clearTimeout(R.endT); clearInterval(poll); poll = 0;
    R = null;
    var d = layer.querySelector('.do-done'); d.hidden = true; d.classList.remove('in');
    layer.querySelector('.do-band').hidden = false;
    itemMode(null); setRun(false);
    var st = $('stage'); if (st) st.classList.remove('do-card');
    // 쉬는 시간 창들이 기다리던 것이 있으면 바로 다시 보게
    ['JMStudyReady', 'JMBreakTodo', 'JMSong', 'JMLunch'].forEach(function (k) { try { if (global[k] && global[k].update) global[k].update(); } catch (e) {} });
  }

  // ───────── 하루 열기 시간 알림 칩 ─────────
  var chip = null;
  function chipDone() { try { return localStorage.getItem(CHIP) === ymd(nowD()); } catch (e) { return false; } }
  function markChip() { try { localStorage.setItem(CHIP, ymd(nowD())); } catch (e) {} }
  function hideChip() { if (chip && !chip.hidden) { chip.classList.remove('on'); var c = chip; setTimeout(function () { if (!c.classList.contains('on')) c.hidden = true; }, 300); } }
  function chipCheck() {
    if (!ST.remind.on || R || chipDone()) { hideChip(); return; }
    var d = nowD(), m = /^(\d{2}):(\d{2})$/.exec(remindTime()), t = +m[1] * 60 + +m[2], cur = d.getHours() * 60 + d.getMinutes();
    var off = false; try { off = !!(B().offDay && B().offDay(d)); } catch (e) {}
    if (off || cur < t || cur >= t + 15) { hideChip(); return; }
    if (B().modalName && B().modalName()) return; // 창이 열려 있으면 닫힌 뒤에
    if (!chip) {
      chip = document.createElement('div'); chip.id = 'doChip'; chip.className = 'do-chip'; chip.hidden = true;
      chip.innerHTML = '<button type="button" class="do-cgo"><img alt=""><span><b>하루 열기 시간이에요</b><small>눌러서 시작해요</small></span></button>' +
        '<button type="button" class="do-cx" aria-label="오늘은 그만 보기">' + X.replace(/40/g, '30') + '</button><i class="do-ctail" aria-hidden="true"></i>';
      chip.querySelector('.do-cgo').addEventListener('click', function () { markChip(); hideChip(); chime(); log('btn', 'dayopen_chip'); open(); });
      chip.querySelector('.do-cx').addEventListener('click', function () { markChip(); hideChip(); });
      ($('ui') || document.body).appendChild(chip);
    }
    if (chip.hidden) { chip.querySelector('img').src = mascot(); chip.hidden = false; void chip.offsetWidth; chip.classList.add('on'); }
  }

  function init() {
    setInterval(chipCheck, 15000); setTimeout(chipCheck, 2500);
    var q = Q.get('dayopen');
    if (q === 'open' || q === 'edit' || q === 'run') setTimeout(function () { if (q === 'run') start(); else open(q); }, 1600);
    if (Q.get('dayopenchip') === '1') setTimeout(function () { ST.remind.on = true; var d = nowD(); ST.remind.time = pad(d.getHours()) + ':' + pad(Math.floor(d.getMinutes() / 5) * 5); try { localStorage.removeItem(CHIP); } catch (e) {} chipCheck(); }, 1800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  global.JMDayOpen = {
    open: open, start: start, stop: function () { if (R) { closeAll(R.list[R.i]); end(); } }, next: next,
    running: function () { return !!R; }, noFs: function () { return !!R; },
    programs: PROGS, defaults: DEF.slice(),
    state: function () { return { slots: ST.slots.slice(), def: ST.def, remind: Object.assign({}, ST.remind), run: R ? { i: R.i, n: R.list.length, phase: R.phase, id: R.list[R.i] && R.list[R.i].id } : null }; }
  };
})(window);
