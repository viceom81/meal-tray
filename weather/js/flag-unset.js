/*
 * flag-unset.js — 깃발(반 명패)에서 바로 「반에서 나가기」(미설정으로 돌아가기) + 통합교육실 고르기 + 통합교육실 학생 캐릭터·원반 · 공용 한 곳
 * ------------------------------------------------------------------------------------------------------------
 * 쓰는 곳: js/class-plate.js(정문 반 명패) · 배봉초 명판(js/baebong-plate.js 는 #classPlate 를 그대로 쓰니 같은 동작이에요).
 * 1단계 — 나가기(모든 학교)
 *   · 깃발을 꾹(0.8초) 누르거나, 깃발 창의 「반에서 나가기」를 누르면 「반에서 나갈까요?」 확인이 나와요. 확인에서 한 번 더 눌러야 지워져요.
 *     (하루 열기 「바꾸기」도 꾹 누르기 + 확인을 써요 — js/admin-gate.js 와 같은 조작 관례)
 *   · 지우는 것: 우리 반(jm-weather.tt.class) · 사용자 기록(jm-weather.user.v1: 교과·담임 기본값) · 통합교육실 설정(아래). 그 뒤 깃발은 「우리 반을 입력해요」, 다른 화면도 반 없을 때와 같아요.
 *   · 안 지우는 것: 반 이름 없이 학교 전체에 쓰는 값(과정 notices.course, 소리, 관리자 모드), 반 이름표가 붙은 시간표 보관(tt.week.<반> 등 — 다시 같은 반을 고르면 이어 써요).
 * 2단계 — 통합교육실(학교 프로필에 specialClass 가 있고 모양이 맞는 학교만 — 정문은 프로필에 없어서 아무것도 안 나타나요. 학교·방 이름·인원은 코드에 없고 프로필 값만 읽어요)
 *   · 깃발을 아직 안 정했을 때 누르면 「어느 교실인가요?」: 통합교육실1·2 와 「학년·반으로 정하기」(기존 화면). 교실을 고르면 바로 「우리 교실」 창이 열려요.
 *   · 통합교육실을 깃발로 정한 뒤 깃발을 누르면 「우리 교실」 창(온도계·달력과 같은 모달 창 하나)이 열리고, 그 창 **안에** 학생 캐릭터가 나와요(화면·운동장에 따로 떠 있지 않아요).
 *     슬롯은 방마다 최대 specialClass.slots.max(기본 8)명, 처음엔 slots.default(기본 6)명. 선생님이 1~최대로 줄이고 늘려요(이 기기에 저장). 줄여도 가려진 친구의 원반은 남겨 둬요(실수 방지).
 *   · 학생마다 「원반」(원래 소속 일반 학급, 예: 3-2)을 정하고·바꾸고·지울 수 있어요. 캐릭터를 눌러요. 학생 이름은 쓰지 않고 번호·색·모양만 써요.
 *   · 「지금 원반 수업 가는 중」을 누르면 그 캐릭터가 흐려지고 「→ 3-2」가 보여요(그날 하루만, 다음 날 자동으로 풀려요).
 * 저장(이 기기 · 학교별 앞말이 자동으로 붙어요 — localStorage 를 학교 앞말 보관함으로 바꿔 끼운 js/school.js 덕분): 서버·공개 파일로 올라가지 않아요.
 *   jm-weather.flag.room = "통합교육실1" · jm-weather.flag.counts = {방:인원} · jm-weather.flag.students = {방:{번호:{g,c}}} · jm-weather.flag.away = {방:{번호:"YYYY-MM-DD"}}
 * API: window.JMFlag { rooms() room() count(room) maxSlots() cleanProfile(sp) setRoom(name) leave() confirmLeave() pickRoom(setup) openRoom() plateHtml(room) students() }
 * 바뀌면 window 에 'jm-class-change' 를 보내요(깃발·시간표 줄·메시지함이 그 한 이벤트로 따라가요).
 */
(function (G) {
  'use strict';
  var D = G.document;
  var K_ROOM = 'jm-weather.flag.room', K_CNT = 'jm-weather.flag.counts', K_STU = 'jm-weather.flag.students', K_AWAY = 'jm-weather.flag.away';
  var K_CLS = 'jm-weather.tt.class', K_USER = 'jm-weather.user.v1';
  var HOLD = 800;
  var X = '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function SC() { return G.JMSchool || null; }
  function TT() { return G.JMTT && G.JMTT.core; }
  function B() { return G.JMBoard || {}; }
  function rd(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function wr(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  // ───── 학교 프로필의 특수학급 방(프로필에 specialClass 가 없거나 모양이 틀리면 기능 전체가 꺼져요 — 정문·새 학교 기본) ─────
  //   specialClass: { rooms: ["방 이름", …] (1~8개, 겹치지 않게, 이름 12자까지),
  //                   slots: { default: 6, max: 8, byRoom: { "방 이름": 5 } }  ← 모두 생략 가능(기본 6 · 최대 8). 값이 범위 밖이면 기능을 꺼요(fail-closed).
  var SLOT_DEFAULT = 6, SLOT_MAX = 8, SLOT_ABS = 12, ROOMS_MAX = 8; // 코드가 아는 기본값·절대 한도(학교 이름·방 이름은 코드에 없어요)
  function int(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v ? v : null; }
  /** 프로필의 specialClass 를 검사해요 → { rooms, def, max, byRoom } 또는 null(끄기) · test/flag/flag-profile.test.mjs 가 같은 함수를 써요 */
  function cleanProfile(sp) {
    if (!sp || typeof sp !== 'object' || !Array.isArray(sp.rooms) || !sp.rooms.length || sp.rooms.length > ROOMS_MAX) return null;
    var seen = {}, rs = [];
    for (var i = 0; i < sp.rooms.length; i++) {
      var r = sp.rooms[i];
      if (typeof r !== 'string' || !r.trim() || r !== r.trim() || Array.from(r).length > 12 || /[<>"&\u0000-\u001f]/.test(r) || seen[r]) return null;
      seen[r] = 1; rs.push(r);
    }
    var sl = sp.slots == null ? {} : sp.slots; if (typeof sl !== 'object' || Array.isArray(sl)) return null;
    var max = sl.max == null ? SLOT_MAX : int(sl.max), def = sl.default == null ? Math.min(SLOT_DEFAULT, max || SLOT_DEFAULT) : int(sl.default);
    if (max == null || def == null || max < 1 || max > SLOT_ABS || def < 1 || def > max) return null;
    var by = {};
    if (sl.byRoom != null) {
      if (typeof sl.byRoom !== 'object' || Array.isArray(sl.byRoom)) return null;
      var ks = Object.keys(sl.byRoom);
      for (var j = 0; j < ks.length; j++) { var v = int(sl.byRoom[ks[j]]); if (!seen[ks[j]] || v == null || v < 1 || v > max) return null; by[ks[j]] = v; }
    }
    return { rooms: rs, def: def, max: max, byRoom: by };
  }
  var CFG = undefined;
  function cfg() {
    if (CFG !== undefined) return CFG;
    var S = SC(); if (!S) return null; // 학교 정보가 아직 없으면 다음에 다시(저장하지 않아요)
    try { CFG = cleanProfile(S.get('specialClass', null)); } catch (e) { CFG = null; }
    return CFG;
  }
  function rooms() { var c = cfg(); return c ? c.rooms.slice() : []; }
  function maxSlots() { var c = cfg(); return c ? c.max : 0; }
  function defSlots(room) { var c = cfg(); return c ? (c.byRoom[room] || c.def) : 0; }
  /** 보일 학생 수: 이 기기에서 고른 값(1~최대)이 있으면 그것, 없으면 프로필 기본값 */
  function count(room) {
    var c = cfg(); if (!c || c.rooms.indexOf(room) < 0) return 0;
    var d = rd(K_CNT), n = d && int(+d[room]);
    return n >= 1 && n <= c.max ? n : defSlots(room);
  }
  function setCount(room, n) {
    var c = cfg(); n = int(+n);
    if (!c || c.rooms.indexOf(room) < 0 || n == null || n < 1 || n > c.max) return false;
    var d = rd(K_CNT) || {}; d[room] = n; wr(K_CNT, d);
    renderStrip(); return true;
  }

  function hasClassOrSubj() {
    try { var t = TT(); if (t && t.getClass && t.getClass()) return true; } catch (e) {}
    try { if (G.JMClassUser && G.JMClassUser.subject()) return true; } catch (e) {}
    return !!rd(K_CLS);
  }
  /** 지금 깃발로 정한 통합교육실(없으면 null). 학급·교과 설정이 있으면 그쪽이 우선이라 null */
  function room() {
    var n = rd(K_ROOM);
    if (typeof n !== 'string' || rooms().indexOf(n) < 0) return null;
    return hasClassOrSubj() ? null : n;
  }

  function fire() {
    try { G.dispatchEvent(new CustomEvent('jm-tt-class', { detail: null })); } catch (e) {}
    try { G.dispatchEvent(new CustomEvent('jm-class-change', { detail: G.JMClassUser ? G.JMClassUser.get() : null })); } catch (e) {}
  }
  function dropStudentExtra() { try { if (G.JMFlagStudent) G.JMFlagStudent.drop(); } catch (e) {} } // 학생 창(별명·캐릭터·오는 시간·학생별 하루 열기) — js/flag-student.js
  function dropRoomData() { wr(K_ROOM, null); wr(K_CNT, null); wr(K_STU, null); wr(K_AWAY, null); dropStudentExtra(); }

  /** 통합교육실을 깃발로 정해요(학급·교과 설정은 비워요) */
  function setRoom(name) {
    if (rooms().indexOf(name) < 0) return false;
    if (rd(K_ROOM) !== name) { wr(K_STU, null); wr(K_AWAY, null); wr(K_CNT, null); dropStudentExtra(); } // 다른 교실로 바꾸면 이전 교실의 학생 설정은 지워요
    try { var t = TT(); if (t && t.clearClass) t.clearClass(); } catch (e) {}
    wr(K_CLS, null); wr(K_USER, null);
    wr(K_ROOM, name);
    fire(); return true;
  }
  /** 반에서 나가기: 이 기기의 반·사용자·통합교육실 설정을 모두 지우고 미설정으로 */
  function leave() {
    try { var t = TT(); if (t && t.clearClass) t.clearClass(); } catch (e) {}
    wr(K_CLS, null); wr(K_USER, null); dropRoomData();
    try { if (G.MsgBox && G.MsgBox.forgetAuto) G.MsgBox.forgetAuto(); } catch (e) {} // 메시지함에 반에서 자동으로 정해진 이름이 있으면 같이 지워요
    try { if (B().closeModal) B().closeModal(); var mb = D.getElementById('modalBox'); if (mb) mb.innerHTML = ''; } catch (e) {} // 닫은 창 안의 반 이름도 지워요
    closeDlg();
    fire(); renderStrip();
    try { if (G.JMClassPlate) G.JMClassPlate.render(); } catch (e) {}
  }
  // 반을 새로 정하면(담임·교과) 통합교육실 설정은 같이 비워요
  G.addEventListener('jm-class-change', function () { if (rd(K_ROOM) && hasClassOrSubj()) dropRoomData(); renderStrip(); });
  G.addEventListener('storage', function (e) { if (!e.key || e.key.indexOf('jm-weather.flag.') >= 0) renderStrip(); });

  // ───── 창(확인·고르기) ─────
  var ov = null, onKey = null;
  function closeDlg() { if (ov) { ov.remove(); ov = null; } if (onKey) { D.removeEventListener('keydown', onKey, true); onKey = null; } }
  function dlg(html, onClick, o) {
    closeDlg(); o = o || {};
    ov = D.createElement('div'); ov.className = 'ag-ov fl-ov' + (o.cls ? ' ' + o.cls : ''); ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', o.label || '확인');
    ov.innerHTML = '<div class="ag-box fl-box">' + html + '</div>';
    ov.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-fl]');
      if (!b) { if (e.target === ov && !o.stay) closeDlg(); return; }
      if (B().chime) { try { B().chime(); } catch (x) {} }
      onClick(b.getAttribute('data-fl'), b);
    });
    (D.getElementById('ui') || D.body).appendChild(ov);
    onKey = function (e) { if (e.key === 'Escape') { e.stopPropagation(); closeDlg(); } };
    D.addEventListener('keydown', onKey, true);
    var f = ov.querySelector('[data-focus]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    return ov;
  }
  function curLabel() {
    var r = room(); if (r) return r;
    try { var T = TT(), c = T && T.getClass && T.getClass(); if (c) return T.formatClassLabel(c); } catch (e) {}
    try { var s = G.JMClassUser && G.JMClassUser.subject(); if (s) return G.JMClassUser.subjLabel(s, 10) + ' 교과'; } catch (e) {}
    return '';
  }
  function hasSetting() { return !!(room() || hasClassOrSubj()); }
  /** 「반에서 나갈까요?」 — 여기서 「나가기」를 한 번 더 눌러야 지워져요 */
  function confirmLeave() {
    if (!hasSetting()) return;
    var lab = curLabel(), r = room();
    dlg('<b>' + (lab ? esc(lab) + '에서 나갈까요?' : '반에서 나갈까요?') + '</b><span>이 기기에 정해 둔 ' + (r ? '교실과 학생 원반' : '반') + ' 설정이 지워지고,<br>처음처럼 「우리 반을 입력해요」가 돼요.</span>' +
      '<div class="ag-btns"><button type="button" class="ag-no" data-fl="no" data-focus>그대로 있기</button><button type="button" class="ag-yes" data-fl="yes">나가기</button></div>',
      function (k) { if (k === 'yes') leave(); else closeDlg(); }, { label: '반에서 나가기 확인' });
  }

  // ───── 깃발을 꾹 누르면 나가기 확인(관리자·둘러보기 깃발은 제외 — 그 깃발은 이름이 보이는 다른 깃발이에요) ─────
  var holdT = 0, held = false, sx = 0, sy = 0, hb = null;
  function plateOf(e) { return e.target && e.target.closest ? e.target.closest('#classPlate') : null; }
  function canHold(b) { return b && b.classList.contains('set') && !b.classList.contains('admin') && hasSetting(); }
  function cancelHold() { if (holdT) { clearTimeout(holdT); holdT = 0; } if (hb) { hb.classList.remove('fl-holding'); hb = null; } }
  D.addEventListener('pointerdown', function (e) {
    var b = plateOf(e); if (!b || !canHold(b) || (e.pointerType === 'mouse' && e.button !== 0)) return;
    held = false; cancelHold(); sx = e.clientX; sy = e.clientY; hb = b; b.classList.add('fl-holding');
    holdT = setTimeout(function () { holdT = 0; held = true; if (hb) hb.classList.remove('fl-holding'); hb = null; confirmLeave(); }, HOLD);
  }, true);
  D.addEventListener('pointermove', function (e) { if (holdT && (Math.abs(e.clientX - sx) > 14 || Math.abs(e.clientY - sy) > 14)) cancelHold(); }, true);
  ['pointerup', 'pointercancel'].forEach(function (ev) { D.addEventListener(ev, cancelHold, true); });
  D.addEventListener('contextmenu', function (e) { if (plateOf(e) && canHold(plateOf(e))) e.preventDefault(); }, true);
  D.addEventListener('click', function (e) { // 꾹 누른 뒤 손을 뗄 때 생기는 click 은 삼켜요(반 창이 같이 열리지 않게)
    if (held && plateOf(e)) { held = false; e.stopPropagation(); e.preventDefault(); } else if (held) held = false;
  }, true);

  // ───── 깃발 모양(통합교육실 이름 명패 — 정문 명패·배봉 명판이 이 글을 읽어 같은 모양으로 그려요) ─────
  function plateHtml(r) { return '<span class="cp-board"><span class="np np--fluid" data-len="' + [].concat(Array.from(r)).length + '"><span class="np__label fl-room-label">' + esc(r) + '</span></span></span>'; }

  // ───── 깃발을 아직 안 정했을 때: 어느 교실인가요? ─────
  /** 통합교육실이 있는 학교면 고르기를 보여 주고 true. 없으면 false(기존 화면 그대로). setup = 「학년·반으로 정하기」 때 열 기존 화면 */
  function pickRoom(setup) {
    var rs = rooms(); if (!rs.length) return false;
    if (window.JMFlag && JMFlag.rooms().length && window.JMFlagSetup) { JMFlagSetup.open(); return true; }
    dlg('<b>어느 교실인가요?</b><span>한 번 고르면 이 기기가 기억해요.<br>나중에 깃발을 꾹 눌러 나갈 수 있어요.</span>' +
      '<div class="fl-rooms">' + rs.map(function (r, i) { return '<button type="button" class="fl-room" data-fl="r' + i + '">' + esc(r) + '</button>'; }).join('') + '</div>' +
      '<div class="ag-btns"><button type="button" class="ag-no" data-fl="cls">학년·반으로 정하기</button><button type="button" class="ag-no" data-fl="no" data-focus>닫기</button></div>',
      function (k) {
        if (k === 'no') { closeDlg(); return; }
        if (k === 'cls') { closeDlg(); if (setup) setup(); return; }
        var m = /^r(\d+)$/.exec(k), r = m && rs[+m[1]]; if (!r) return;
        closeDlg(); setRoom(r); openRoom();
      }, { label: '교실 고르기', cls: 'fl-pick' });
    return true;
  }

  // ───── 통합교육실 깃발 창(깃발을 누르면) — 온도계·달력처럼 창(모달) 하나로, 학생 캐릭터도 이 창 안에 있어요(화면 바깥 운동장에 두지 않아요) ─────
  function roomHtml(r) {
    var n = count(r), BP = G.JMBaebongPlate;
    var tag = BP ? '<span class="cpm-plate">' + BP.svg(r) + '</span>' : '<span class="np-tag cpm-tag">' + esc(r) + '</span>';
    return '<div class="m-head"><span class="m-title">' + tag + ' 우리 교실</span><button type="button" class="m-x" data-close aria-label="닫기">' + X + '</button></div>' +
      '<p class="cpm-sub">아래 캐릭터를 누르면 그 친구의 창이 열려요</p>' +
      rosterHtml(r) +
      '<div class="cpm-foot">' + '<button type="button" class="cpm-change" data-go="count">학생 수 바꾸기 (' + n + '명)</button>' +
      '<button type="button" class="cpm-change" data-go="change">다른 교실·반으로 바꾸기</button>' +
      '<button type="button" class="cpm-leave" data-go="leave">반에서 나가기</button></div>';
  }
  function wireRoomBox(box, r) {
    if (!box) return;
    box.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.go; if (B().chime) B().chime();
        if (k === 'leave') { confirmLeave(); return; }
        if (k === 'count') { if (B().closeModal) B().closeModal(); askCount(r); return; }
        if (k === 'change') { if (B().closeModal) B().closeModal(); pickRoom(function () { if (G.JMTT) G.JMTT.openSetup({}); }); return; }
      });
    });
    box.querySelectorAll('[data-no]').forEach(function (b) {
      b.addEventListener('click', function () {
        var no = +b.getAttribute('data-no'); if (B().chime) B().chime();
        if (G.JMFlagStudent) G.JMFlagStudent.tap(r, no); else openStudent(r, no);
      });
    });
  }
  // force 가 아니면(= 깃발을 눌러 들어올 때) 직전에 보던 두 탭 화면(js/flag-setup.js)으로 돌아가요. 「친구 창」 단추·학생 수 바꾸기는 force 로 이 창을 열어요
  function openRoom(force) {
    var r = room(); if (!r) return;
    var box = D.getElementById('modalBox'), isOpen = box && B().modalName && B().modalName() === 'classplate';
    if (!force && !isOpen && G.JMFlagSetup) { G.JMFlagSetup.open(); return; }
    if (isOpen) {
      box.innerHTML = roomHtml(r);
      box.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { if (B().closeModal) B().closeModal(); }); });
      wireRoomBox(box, r); return;
    }
    B().openModal(roomHtml(r), { name: 'classplate', cls: 'cpm-box', width: 1400, label: '우리 교실' });
    wireRoomBox(D.getElementById('modalBox'), r);
  }
  function askCount(r) {
    var ns = [], mx = maxSlots(); for (var i = 1; i <= mx; i++) ns.push(i);
    dlg('<b>' + esc(r) + ' 학생은 몇 명인가요?</b><span>번호 캐릭터가 그 수만큼 나와요(1~' + mx + '명).<br>줄여도 가려진 친구의 원반은 남아 있어서, 다시 늘리면 그대로 돌아와요.</span>' +
      '<div class="fl-nums">' + ns.map(function (n) { return '<button type="button" class="fl-num' + (count(r) === n ? ' on' : '') + '" data-fl="n' + n + '">' + n + '</button>'; }).join('') + '</div>' +
      '<div class="ag-btns"><button type="button" class="ag-no" data-fl="no" data-focus>닫기</button></div>',
      function (k) {
        if (k === 'no') { closeDlg(); return; }
        var m = /^n(\d+)$/.exec(k); if (!m) return; var n = +m[1];
        var c = rd(K_CNT) || {}; c[r] = n; wr(K_CNT, c);
        closeDlg(); openRoom(true);
      }, { label: '학생 수 고르기', cls: 'fl-pick', stay: true });
  }

  // ───── 학생 캐릭터(번호·색·머리 모양으로 구분 · 이름 없음) ─────
  var SHIRT = ['#E4572E', '#2E86DE', '#F2B01E', '#2FA866', '#8E5BC8', '#F2709C', '#14A3A3', '#8D6E63', '#5C6BC0', '#9CCC33', '#FF8F3F', '#607D8B'];
  var HAIRC = ['#3B2A20', '#1F1F1F', '#6B4423', '#2B2B3B'];
  var HAIRS = ['short', 'bob', 'buns', 'cap', 'spiky', 'curly'];
  function charSvg(no) {
    var i = no - 1, sh = SHIRT[i % SHIRT.length], hc = HAIRC[i % HAIRC.length], hs = HAIRS[i % HAIRS.length], hair = '';
    if (hs === 'short') hair = '<path d="M26 40a24 24 0 0 1 48 0v2c-8-9-40-9-48 0z" fill="' + hc + '"/>';
    else if (hs === 'bob') hair = '<path d="M24 56V40a26 26 0 0 1 52 0v16h-8V44c-12-4-24-4-36 0v12z" fill="' + hc + '"/>';
    else if (hs === 'buns') hair = '<circle cx="28" cy="22" r="9" fill="' + hc + '"/><circle cx="72" cy="22" r="9" fill="' + hc + '"/><path d="M26 42a24 24 0 0 1 48 0v1c-8-8-40-8-48 0z" fill="' + hc + '"/>';
    else if (hs === 'cap') hair = '<path d="M25 42a25 25 0 0 1 50 0z" fill="' + sh + '"/><rect x="48" y="38" width="34" height="7" rx="3.5" fill="' + sh + '"/>';
    else if (hs === 'spiky') hair = '<path d="M26 44l2-16 9 9 7-15 7 15 9-9 2 16c-9-6-27-6-36 0z" fill="' + hc + '"/>';
    else hair = '<circle cx="30" cy="30" r="9" fill="' + hc + '"/><circle cx="50" cy="22" r="10" fill="' + hc + '"/><circle cx="70" cy="30" r="9" fill="' + hc + '"/><circle cx="38" cy="22" r="8" fill="' + hc + '"/><circle cx="62" cy="22" r="8" fill="' + hc + '"/>';
    return '<svg class="fl-char" viewBox="0 0 100 130" aria-hidden="true" focusable="false">' +
      '<rect x="22" y="76" width="56" height="48" rx="18" fill="' + sh + '"/>' +
      '<circle cx="50" cy="46" r="26" fill="#FFD9B3"/>' + hair +
      '<circle cx="41" cy="48" r="3.4" fill="#2B2B2B"/><circle cx="59" cy="48" r="3.4" fill="#2B2B2B"/>' +
      '<path d="M42 58q8 7 16 0" fill="none" stroke="#C0563B" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="34" cy="55" r="4" fill="#FFB5A0" opacity=".7"/><circle cx="66" cy="55" r="4" fill="#FFB5A0" opacity=".7"/>' +
      '<circle cx="50" cy="102" r="14" fill="#fff"/><text x="50" y="109" text-anchor="middle" font-size="20" font-weight="700" fill="' + sh + '" font-family="sans-serif">' + no + '</text></svg>';
  }
  function students() { var r = room(); return r ? ((rd(K_STU) || {})[r]) || {} : {}; }
  function away(r, no) { var a = rd(K_AWAY); return !!(a && a[r] && a[r][no] === today()); }
  function stu(r, no) { var o = ((rd(K_STU) || {})[r] || {})[no]; return o && +o.g > 0 && +o.c > 0 ? { g: +o.g, c: +o.c } : null; }
  function putStu(r, no, v) {
    var st = rd(K_STU) || {}, rs = st[r] || {};
    if (v) rs[no] = { g: v.g, c: v.c }; else delete rs[no];
    if (Object.keys(rs).length) st[r] = rs; else delete st[r];
    wr(K_STU, Object.keys(st).length ? st : null);
    if (!v) putAway(r, no, false);
  }
  function putAway(r, no, on) {
    var a = rd(K_AWAY) || {}, rs = a[r] || {};
    if (on) rs[no] = today(); else delete rs[no];
    if (Object.keys(rs).length) a[r] = rs; else delete a[r];
    wr(K_AWAY, Object.keys(a).length ? a : null);
  }
  /** 학생 캐릭터 그림(글 전용) — 「우리 교실」 창(온도계·달력과 같은 모달) 안에만 넣어요. 화면(운동장)에 따로 두지 않아요 */
  function rosterHtml(r) {
    var n = r ? count(r) : 0, h = '';
    for (var no = 1; no <= n; no++) {
      var s = stu(r, no), aw = s && away(r, no);
      var FS = G.JMFlagStudent, who = FS ? FS.label(r, no) : no + '번 친구', sel = FS && FS.isSel(r, no);
      h += '<button type="button" class="fl-st' + (aw ? ' away' : '') + (sel ? ' sel' : '') + '" data-no="' + no + '" aria-label="' + esc(who) + ', ' + (s ? '원반 ' + s.g + '학년 ' + s.c + '반' + (aw ? ', 지금 원반 수업 중' : '') : '원반을 안 정했어요') + (FS ? ', 누르면 이 친구 창이 열려요' : ', 누르면 원반을 정해요') + '">' + (FS ? FS.charHtml(r, no) + '<span class="fl-nick">' + esc(who) + '</span>' : charSvg(no)) +
        '<span class="fl-tag' + (s ? '' : ' none') + '">' + (s ? (aw ? '→ ' : '원반 ') + s.g + '-' + s.c : '＋원반') + '</span></button>';
    }
    return '<div class="fl-roster" data-n="' + n + '">' + h + '</div>';
  }
  /** 「우리 교실」 창이 지금 열려 있으면 다시 그려요(학생 상태가 바뀐 뒤) — 창이 닫혀 있으면 아무 것도 안 해요 */
  function renderStrip() {
    var r = room(); if (!r) return;
    if (B().modalName && B().modalName() === 'classplate') openRoom();
  }

  // ───── 학생 한 명의 원반 정하기·바꾸기·지우기 ─────
  // 반 번호는 그 학교 나이스 반 목록에서 받아요(js/timetable-core.js getClassList, 7일 보관). 학교 설정의 classFallback 은 못 받았을 때만 써요.
  var clsSt = '', clsAt = 0; // '' 아직 · 'wait' 받는 중 · 'ok' · 'fail'
  function TC() { return G.JMTT && G.JMTT.core; }
  function loadClasses() {
    var t = TC(); if (!t || !t.getClassList || clsSt === 'wait' || clsSt === 'ok' || Date.now() - clsAt < 30000) return;
    clsSt = 'wait'; clsAt = Date.now();
    var done = function (s) { clsSt = s; try { G.dispatchEvent(new CustomEvent('jm-class-list')); } catch (e) {} };
    t.getClassList().then(function (l) { done(l.source === 'fallback' ? 'fail' : 'ok'); }, function () { done('fail'); });
  }
  /** 「＋ 8반 더하기」 단추: 나이스에 없거나 못 받은 반을 선생님이 직접 더해요. at(열쇠) = 창마다 쓰는 단추 속성 */
  function classMore(g, at, cls) {
    var t = TC(); if (!g || !t || !t.addClassNo) return '';
    var L = classesOf(g), n = (L[L.length - 1] || 0) + 1, b = function (k, x) { return '<button type="button" class="' + cls + ' fl-cmore" ' + at(k) + '>' + x + '</button>'; };
    return (n <= 40 ? b('more', '＋ ' + n + '반 더하기') : '') + (t.classExtraLast('초등', g) ? b('less', '더한 ' + t.classExtraLast('초등', g) + '반 빼기') : '') +
      (clsSt === 'wait' ? '<em class="fl-cnote" role="status">반 목록을 받고 있어요…</em>' : clsSt === 'fail' ? '<em class="fl-cnote" role="status">반 목록을 못 받았어요. 없는 반은 ＋로 더해요.</em>' : '');
  }
  function classAdd(g, k) { var t = TC(); if (t && t.addClassNo && g) t.addClassNo('초등', g, k === 'less'); }
  function classesOf(g) {
    var a = null, t = TC(); loadClasses();
    try { a = t && t.classNumbersNow ? t.classNumbersNow('초등', g) : null; } catch (e) {}
    if (Array.isArray(a) && a.length) return a;
    try { var S = SC(); a = S && S.get('classFallback.초등.' + g, null); } catch (e) {}
    return Array.isArray(a) && a.length ? a : [1, 2, 3, 4];
  }
  function openStudent(r, no, draft, mode) {
    loadClasses();
    var s = stu(r, no), aw = s && away(r, no), d = draft || { g: s ? s.g : 0, c: s ? s.c : 0 };
    var head = '<div class="fl-stu-h">' + charSvg(no) + '<div><b>' + no + '번 친구</b><span>' + (s ? '원반 ' + s.g + '학년 ' + s.c + '반' : '원반을 아직 안 정했어요') + '</span></div></div>';
    var html;
    if (mode === 'del') {
      html = head + '<span>원반 ' + s.g + '-' + s.c + ' 을(를) 지울까요?</span><div class="ag-btns"><button type="button" class="ag-no" data-fl="back" data-focus>그대로 두기</button><button type="button" class="ag-yes" data-fl="del2">지우기</button></div>';
    } else if (mode === 'pick') {
      html = head + '<div class="fl-lab">몇 학년인가요?</div><div class="fl-nums">' + [1, 2, 3, 4, 5, 6].map(function (g) { return '<button type="button" class="fl-num' + (d.g === g ? ' on' : '') + '" data-fl="g' + g + '" aria-label="' + g + '학년">' + g + '</button>'; }).join('') + '</div>' +
        '<div class="fl-lab">몇 반인가요?</div><div class="fl-nums">' + (d.g ? classesOf(d.g).map(function (c) { return '<button type="button" class="fl-num' + (d.c === c ? ' on' : '') + '" data-fl="c' + c + '" aria-label="' + c + '반">' + c + '</button>'; }).join('') + classMore(d.g, function (k) { return 'data-fl="' + k + '"'; }, 'fl-num') : '<em>학년을 먼저 골라요</em>') + '</div>' +
        '<div class="ag-btns"><button type="button" class="ag-no" data-fl="back">뒤로</button><button type="button" class="ag-yes" data-fl="save"' + (d.g && d.c ? '' : ' disabled') + '>' + (d.g && d.c ? d.g + '학년 ' + d.c + '반으로 정하기' : '정하기') + '</button></div>';
    } else {
      html = head + '<div class="fl-act">' +
        '<button type="button" class="fl-big" data-fl="pick">' + (s ? '원반 바꾸기' : '원반 정하기') + '</button>' +
        (s ? '<button type="button" class="fl-big' + (aw ? ' on' : '') + '" data-fl="away">' + (aw ? '원반 수업 끝났어요(돌아와요)' : '지금 원반 수업 가는 중') + '</button><button type="button" class="fl-big warn" data-fl="del">원반 지우기</button>' : '') +
        '</div><div class="ag-btns"><button type="button" class="ag-no" data-fl="no" data-focus>닫기</button></div>';
    }
    dlg(html, function (k) {
      var m;
      if (k === 'no') { closeDlg(); return; }
      if (k === 'back') { openStudent(r, no); return; }
      if (k === 'pick') { openStudent(r, no, null, 'pick'); return; }
      if ((m = /^g(\d)$/.exec(k))) { var g = +m[1]; openStudent(r, no, { g: g, c: classesOf(g).indexOf(d.c) >= 0 && d.g === g ? d.c : 0 }, 'pick'); return; }
      if ((m = /^c(\d+)$/.exec(k))) { openStudent(r, no, { g: d.g, c: +m[1] }, 'pick'); return; }
      if (k === 'more' || k === 'less') { classAdd(d.g, k); openStudent(r, no, { g: d.g, c: classesOf(d.g).indexOf(d.c) >= 0 ? d.c : 0 }, 'pick'); return; }
      if (k === 'save') { if (d.g && d.c) { putStu(r, no, d); renderStrip(); closeDlg(); } return; }
      if (k === 'away') { putAway(r, no, !aw); renderStrip(); closeDlg(); return; }
      if (k === 'del') { openStudent(r, no, null, 'del'); return; }
      if (k === 'del2') { putStu(r, no, null); renderStrip(); closeDlg(); }
    }, { label: no + '번 친구 원반', cls: 'fl-stu', stay: true });
  }

  // 학생 창(js/flag-student.js · css/flag-student.css)은 통합교육실이 있는 학교에서만 따로 불러와요 — 정문(specialClass 없음)은 이 파일을 받지도 않아요.
  var fsLoaded = false;
  function loadStudent() {
    if (fsLoaded || G.JMFlagStudent || !cfg()) return; fsLoaded = true;
    var me = D.querySelector('script[src*="flag-unset.js"]'), q = me ? (/\?v=[^"'&]+/.exec(me.getAttribute('src')) || [''])[0] : '';
    var base = me ? me.src : G.location.href;
    var l = D.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/flag-student.css' + q, base).href; D.head.appendChild(l);
    var sc = D.createElement('script'); sc.async = false; sc.src = new URL('flag-student.js' + q, base).href; sc.onload = renderStrip; D.head.appendChild(sc);
    var l2 = D.createElement('link'); l2.rel = 'stylesheet'; l2.href = new URL('../css/flag-setup.css' + q, base).href; D.head.appendChild(l2);
    var sc2 = D.createElement('script'); sc2.async = false; sc2.src = new URL('flag-setup.js' + q, base).href; D.head.appendChild(sc2);
  }
  function init() { loadStudent(); renderStrip(); setTimeout(function () { loadStudent(); renderStrip(); }, 600); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();

  G.JMFlag = { charSvg: charSvg, stu: stu, putStu: putStu, classesOf: classesOf, classMore: classMore, classAdd: classAdd, openStudent: openStudent, renderStrip: renderStrip, cfg: cfg, rooms: rooms, room: room, count: count, setCount: setCount, setRoom: setRoom, leave: leave, confirmLeave: confirmLeave, pickRoom: pickRoom, openRoom: openRoom, plateHtml: plateHtml, students: students, hasSetting: hasSetting, cleanProfile: cleanProfile, maxSlots: maxSlots, KEYS: { room: K_ROOM, counts: K_CNT, students: K_STU, away: K_AWAY } };
})(window);
