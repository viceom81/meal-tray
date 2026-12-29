/*
 * flag-setup.js — 특수학급이 있는 학교 전용 「특수학급 · 학생별」 두 탭 설정 화면
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-unset.js 가 학교 프로필에 specialClass 가 있을 때만 css/flag-setup.css 와 함께 불러와요.
 * 저장 열쇠: 기존 열쇠(jm-weather.flag.room / counts / students / prof / visit)만 재사용해요(새 열쇠 없음).
 * 네트워크: 원반 주간 시간표 조회는 기존 JMTT.core.getWeek 만 사용해요(새 요청 없음).
 * 과목 바꾸기: 정문 시간표의 고치기 저장(JMTT.core.setOverride/clearOverride/mergeCells)을 그대로 써요(이 기기에만 저장, 새 열쇠 없음).
 * 개인정보: 학생 실명·사진 없음. 별칭은 기기(localStorage)에만 두고 저장 열쇠·통계·음성·네트워크에 넣지 않아요.
 * 설정 마무리(docs/flag-today.md): 시간표는 「저장하기」 또는 창을 나갈 때 저절로 저장해요(묻는 창 없음).
 *   친구마다 「나중에 할게요」로 건너뛸 수 있고, 위 「지금은 여기까지 · 수업 시작」이나 「설정 완료」 창에서 「오늘 우리 교실」(js/flag-today.js)로 나가요.
 *   한 번 나간 뒤에는 깃발을 누르면 「오늘 우리 교실」이 먼저 열리고, 설정은 그 화면의 「선생님」 단추를 꾹 눌러야 열려요.
 *   새 저장 열쇠 jm-weather.flag.setup = { 방: { go: 1, later: [번호…] } } (번호와 표시만 — 이름 없음)
 * API: window.JMFlagSetup { open(opts), close(), progress(r), isDone(r,no), isLater(r,no), isGo(r) }
 *   opts = { tab: 'room' | 'student', no: 학생 번호, setup: true(「오늘 우리 교실」 대신 꼭 설정 창) }
 */
(function (G) {
  'use strict';
  var D = G.document;
  // 교과서 모양 카드(flag-textbook.js/css)와 학생 학습 화면(flag-hub.js/css)도 같은 폴더에서 함께 불러와요(이 파일을 받는 학교에서만 — 정문은 받지 않아요)
  (function () {
    try {
      var me = D.currentScript; if (!me || G.JMFlagTextbook) return;
      var q = (/\?v=[^"'&]+/.exec(me.getAttribute('src') || '') || [''])[0];
      // 공용 도구·수업 활동·종이 한 장: 공용 도구(flag-kit)를 가장 먼저
      ['flag-kit', 'flag-daytt', 'flag-move', 'flag-acts', 'flag-lesson', 'flag-paper', 'flag-slots', 'flag-mood', 'flag-board', 'flag-teacher', 'flag-plan', 'flag-start', 'flag-file'].forEach(function (n) {
        if (!/daytt|move|mood|teacher|plan|acts|file/.test(n)) { var lk = D.createElement('link'); lk.rel = 'stylesheet'; lk.href = new URL('../css/' + n + '.css' + q, me.src).href; D.head.appendChild(lk); } // 시간표 고치기 창·마음 판은 flag-slots.css, 선생님 서랍·수업 순서는 flag-board.css 에 있어요
        var sk = D.createElement('script'); sk.async = false; sk.src = new URL(n + '.js' + q, me.src).href; D.head.appendChild(sk);
      });
      var l = D.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/flag-textbook.css' + q, me.src).href; D.head.appendChild(l);
      var sc = D.createElement('script'); sc.async = false; sc.src = new URL('flag-textbook.js' + q, me.src).href; D.head.appendChild(sc);
      var l2 = D.createElement('link'); l2.rel = 'stylesheet'; l2.href = new URL('../css/flag-hub.css' + q, me.src).href; D.head.appendChild(l2);
      var sc2 = D.createElement('script'); sc2.async = false; sc2.src = new URL('flag-hub.js' + q, me.src).href; D.head.appendChild(sc2);
      var l3 = D.createElement('link'); l3.rel = 'stylesheet'; l3.href = new URL('../css/flag-today.css' + q, me.src).href; D.head.appendChild(l3);
      var sc3 = D.createElement('script'); sc3.async = false; sc3.src = new URL('flag-today.js' + q, me.src).href; D.head.appendChild(sc3);
      var l4 = D.createElement('link'); l4.rel = 'stylesheet'; l4.href = new URL('../css/flag-routine.css' + q, me.src).href; D.head.appendChild(l4);
      var sc4 = D.createElement('script'); sc4.async = false; sc4.src = new URL('flag-routine.js' + q, me.src).href; D.head.appendChild(sc4);
      var l5 = D.createElement('link'); l5.rel = 'stylesheet'; l5.href = new URL('../css/flag-tools.css' + q, me.src).href; D.head.appendChild(l5);
      var sc5 = D.createElement('script'); sc5.async = false; sc5.src = new URL('flag-tools.js' + q, me.src).href; D.head.appendChild(sc5);
      var l6 = D.createElement('link'); l6.rel = 'stylesheet'; l6.href = new URL('../css/flag-look.css' + q, me.src).href; D.head.appendChild(l6); // 차분한 겉모습(색·글꼴·그림자) — 다른 flag-*.css 뒤에 와야 해요
    } catch (e) {}
  })();
  var DAYS = ['월', '화', '수', '목', '금'];
  var CAP_LIMIT = 6;
  var PEN_SVG = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 3.5l3 3L7 16l-4 1 1-4z"/></svg>';

  function F() { return G.JMFlag || null; }
  function FS() { return G.JMFlagStudent || null; }
  function B() { return G.JMBoard || {}; }
  function T() { return G.JMTT && G.JMTT.core; }
  function chime() { try { if (B().chime) B().chime(); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function nowD() { var d; try { var t = T(); if (t && t.now) d = t.now(); } catch (e) {} if (!d) d = B().now ? B().now() : new Date(); return G.JMFlagDay ? G.JMFlagDay.apply(d) : d; } // 선생님이 바꾼 「보는 날」(js/flag-student.js JMFlagDay)
  function course() { try { var t = T(); return (t.COURSES && t.COURSES[0] && t.COURSES[0].id) || '초등'; } catch (e) { return '초등'; } }

  function weekCols(off) {
    var t = nowD(), dow = t.getDay(), mon = new Date(t.getFullYear(), t.getMonth(), t.getDate() - ((dow + 6) % 7) + 7 * (off || 0)), out = [];
    t = nowD();
    var ty = t.getFullYear() + pad(t.getMonth() + 1) + pad(t.getDate());
    for (var i = 0; i < 5; i++) {
      var d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
      var y = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
      out.push({ ymd: y, d: i + 1, today: y === ty, md: (d.getMonth() + 1) + '/' + d.getDate(), date: d });
    }
    return out;
  }

  function currentPeriodNo() {
    try {
      var t = T(); if (!t || !t.bellTable || !t.currentPeriod) return 0;
      var at = nowD();
      var dow = at.getDay(); if (dow < 1 || dow > 5) return 0;
      var cur = t.currentPeriod(t.bellTable(course()), at);
      return cur && cur.kind === 'class' && cur.period ? cur.period : 0;
    } catch (e) { return 0; }
  }

  var root = null;
  var onKey = null;
  var st = null; // { tab:'room'|'student', no:1, draftG:0, nickDraft:null, nickWarn:false, nickSaved:false, week:null, wErr:'', wKey:'', confirmRoom:null, wk:0, edit:false, pick:null }

  function clampNo(r, no) {
    var f = F(); if (!f || !r) return 1;
    var n = f.count(r) || 1;
    no = Math.floor(+no || 1);
    return no < 1 ? 1 : (no > n ? n : no);
  }

  function stuLabel(r, no) {
    var fs = FS(); return fs && fs.label ? fs.label(r, no) : (no + '번 친구');
  }
  function stuChar(r, no) {
    var fs = FS(), f = F();
    if (fs && fs.charHtml) return fs.charHtml(r, no);
    return f && f.charSvg ? f.charSvg(no) : '';
  }
  function stuVisit(r, no) {
    var fs = FS(); return fs && fs.visit ? fs.visit(r, no) : {};
  }

  // ── 「다음 할 일」 안내: 친구마다 이 교실에 오는 교시(● 특수 딱지)가 하나라도 있으면 「정했어요」로 봐요(새 저장 열쇠 없음)
  function visitN(r, no) {
    var v = stuVisit(r, no), c = 0;
    for (var d = 1; d <= 5; d++) c += (v[d] || v[String(d)] || []).length;
    return c;
  }
  // 설정 마무리 기록: 「오늘 우리 교실」로 나간 적이 있는지(go)와 「나중에 할게요」로 건너뛴 친구 번호(later)
  var K_SETUP = 'jm-weather.flag.setup';
  function setupMap() { try { var v = JSON.parse(localStorage.getItem(K_SETUP) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function setupOf(r) {
    var o = (r && setupMap()[r]) || {};
    return { go: !!o.go, later: Array.isArray(o.later) ? o.later.filter(function (x) { return typeof x === 'number'; }) : [] };
  }
  function putSetup(r, o) {
    if (!r) return;
    var m = setupMap();
    if (o.go || o.later.length) m[r] = { go: o.go ? 1 : 0, later: o.later }; else delete m[r];
    try { if (Object.keys(m).length) localStorage.setItem(K_SETUP, JSON.stringify(m)); else localStorage.removeItem(K_SETUP); } catch (e) {}
  }
  function isLater(r, no) { return setupOf(r).later.indexOf(no) >= 0 && visitN(r, no) === 0; }
  function setLater(r, no, on) {
    var o = setupOf(r), i = o.later.indexOf(no);
    if (on && i < 0) o.later.push(no); else if (!on && i >= 0) o.later.splice(i, 1);
    putSetup(r, o);
  }
  function setGo(r) { var o = setupOf(r); o.go = true; putSetup(r, o); }
  // done = 오는 교시가 1칸 이상 · later = 나중에 하기로 한 친구 · todo = 아직 안 한 첫 친구(나중에 친구는 빼요)
  function progress(r) {
    var f = F(), n = (f && r) ? f.count(r) : 0, done = 0, later = 0, todo = 0;
    for (var no = 1; no <= n; no++) {
      if (visitN(r, no) > 0) done++;
      else if (isLater(r, no)) later++;
      else if (!todo) todo = no;
    }
    return { n: n, done: done, later: later, todo: todo };
  }
  // 과목이 없는 칸은 수업 없음: 「특수」 표시가 남아 있어도 오는 시간으로 세지 않아요(js/flag-kit.js visitsOn)
  function todayCount(r) {
    var f = F(), n = (f && r) ? f.count(r) : 0, d = nowD().getDay(), c = 0;
    if (d < 1 || d > 5) return 0;
    for (var no = 1; no <= n; no++) if (G.JMFlagKit.visitsOn(r, no, nowD()).length) c++;
    return c;
  }
  var ARROW = '<span class="fsu-next-arrow" aria-hidden="true">→</span>';
  // 「시정표」 단추: 학교 기본 시정표를 선생님이 확인·고치는 창(js/bell-set.js — 정문이 아닌 초등학교만)
  function renderBellBtn() {
    var bs = G.JMBellSet, s = bs ? bs.status() : ''; if (!s) return '';
    var ok = s === 'ok', txt = ok ? '✓ 시정표' : (s === 'stale' ? '시정표 다시 확인하기' : '시정표 확인하기');
    return '<button type="button" class="fsu-alt' + (ok ? '' : ' fsu-bell-no') + '" data-fsu="bell" aria-label="' + txt + ', 지금 ' + esc(bs.summary()) + '">' + txt + '</button>';
  }
  // 하루 교시 수(시정표를 따라가요, 모르면 6)
  function dayPeriods() { var bs = G.JMBellSet; return bs && bs.maxPeriod ? bs.maxPeriod() : 6; }
  function renderNextCard(r) {
    var f = F(); if (!f || !r) return '';
    var pg = progress(r);
    if (!pg.n) return '';
    var dots = '';
    for (var no = 1; no <= pg.n; no++) {
      var ok = visitN(r, no) > 0, lt = !ok && isLater(r, no);
      dots += '<button type="button" class="fsu-pdot' + (ok ? ' fsu-ok' : '') + (lt ? ' fsu-later' : '') + '" data-fsu="stu-' + no + '" aria-label="' + esc(stuLabel(r, no)) + (ok ? ', 정했어요' : (lt ? ', 나중에 하기로 했어요' : ', 아직 안 정했어요')) + ', 「학생별」 탭 열기">' +
        stuChar(r, no) + '<i aria-hidden="true">' + (ok ? '✓' : (lt ? '…' : no)) + '</i></button>';
    }
    var body = pg.todo
      ? '<p class="fsu-next-msg">친구 <b>' + pg.n + '명</b> 중 <b>' + pg.done + '명</b> 정했어요. 이제 <b>' + esc(stuLabel(r, pg.todo)) + '</b>의 오는 시간을 정해요.</p>' +
        '<button type="button" class="fsu-btn fsu-btn-main fsu-next-go" data-fsu="stu-' + pg.todo + '" aria-label="' + esc(stuLabel(r, pg.todo)) + ' 오는 시간 고르러 「학생별」 탭 열기">' +
          esc(stuLabel(r, pg.todo)) + ' 정하러 가기 ' + ARROW + '</button>'
      : '<p class="fsu-next-msg fsu-next-done">✓ ' + (pg.later ? '친구 ' + pg.n + '명 중 ' + pg.done + '명 정했어요. ' + pg.later + '명은 나중에 해요.' : '친구 ' + pg.n + '명 모두 정했어요!') + '</p>' +
        '<button type="button" class="fsu-btn fsu-btn-main fsu-next-go" data-fsu="go" aria-label="오늘 우리 교실 보러 가기">오늘 우리 교실 보기 ' + ARROW + '</button>';
    return '<section class="fsu-card fsu-card-next' + (st && st.justCnt ? ' fsu-pop' : '') + '" aria-label="다음 할 일">' +
      '<div class="fsu-step"><i class="fsu-i-next">!</i><span>다음 할 일</span></div>' +
      '<div class="fsu-pdots">' + dots + '</div>' +
      body +
    '</section>';
  }
  function renderEmptyGuide(r) {
    var pg = progress(r);
    if (!pg.n || pg.done) return '';
    return '<div class="fsu-guide" role="note" aria-label="표를 채우는 방법">' +
      '<b class="fsu-guide-t">아직 표가 비어 있어요. 친구마다 이렇게 정하면 표가 채워져요.</b>' +
      '<ol class="fsu-guide-steps">' +
        '<li><i>1</i>아래 단추로 「학생별」 탭을 열어요</li>' +
        '<li><i>2</i>친구의 <b>원반</b>(학년·반)을 골라요</li>' +
        '<li><i>3</i>이 교실에 오는 칸의 <span class="fsu-badge fsu-badge-gn"><i aria-hidden="true">■</i> 일반</span> 딱지를 눌러 <span class="fsu-badge fsu-badge-sp"><i aria-hidden="true">●</i> 특수</span>로 바꿔요</li>' +
      '</ol>' +
      '<button type="button" class="fsu-btn fsu-btn-main fsu-next-go fsu-guide-go" data-fsu="stu-' + pg.todo + '" aria-label="' + esc(stuLabel(r, pg.todo)) + '부터 오는 시간 고르러 「학생별」 탭 열기">' +
        esc(stuLabel(r, pg.todo)) + '부터 정하러 가기 ' + ARROW + '</button>' +
    '</div>';
  }
  // 학생별 탭: 지금 친구가 무엇을 해야 하는지 + 다 했으면 다음 친구로
  function renderStuNext(r, no) {
    var f = F(); if (!f || !r) return '';
    var s = f.stu(r, no), vn = visitN(r, no), pg = progress(r), nm = esc(stuLabel(r, no));
    var msg, btn = '';
    if (!vn) {
      btn = isLater(r, no)
        ? '<span class="fsu-later-tag">나중에 하기로 했어요</span>'
        : '<button type="button" class="fsu-btn fsu-btn-quiet fsu-later-btn" data-fsu="later" aria-label="' + nm + '은 나중에 정하고 다음 친구로 넘어가기">나중에 할게요</button>';
      msg = !s
        ? '<b class="fsu-todo-n">할 일 1</b> ' + nm + '의 <b>원반</b>(학년·반)을 가운데 아래 「원반」 칸에서 골라요.'
        : '<b class="fsu-todo-n">할 일 2</b> 이 교실에 오는 칸의 <span class="fsu-badge fsu-badge-gn"><i aria-hidden="true">■</i> 일반</span> 딱지를 눌러 <span class="fsu-badge fsu-badge-sp"><i aria-hidden="true">●</i> 특수</span>로 바꿔요.';
    } else {
      var nx = 0;
      nx = nextTodo(r, no);
      var wn = weekCols(st.wk).reduce(function (a, x) { return a + G.JMFlagKit.visitsOn(r, no, x.date).length; }, 0); // 이 주에 수업이 있는 칸만
      msg = '✓ ' + nm + ' 다 정했어요(' + weekLabel() + ' 오는 시간 ' + wn + '칸).' + (!s ? ' 원반도 고르면 과목 이름이 보여요.' : '');
      btn = nx
        ? '<button type="button" class="fsu-btn fsu-btn-main fsu-next-go" data-fsu="stu-' + nx + '" aria-label="다음 친구 ' + esc(stuLabel(r, nx)) + ' 정하기">다음 친구(' + esc(stuLabel(r, nx)) + ') ' + ARROW + '</button>'
        : '<button type="button" class="fsu-btn fsu-btn-main fsu-next-go" data-fsu="go" aria-label="모두 정했어요, 오늘 우리 교실 보러 가기">모두 정했어요 · 오늘 우리 교실 ' + ARROW + '</button>' +
          '<button type="button" class="fsu-btn fsu-btn-quiet" data-fsu="tab-room" aria-label="교실 종합표 보기">종합표 보기</button>';
    }
    return '<div class="fsu-stu-next' + (vn ? ' fsu-ok' : '') + '" role="status"><span class="fsu-stu-next-msg">' + msg + '</span>' + btn + '</div>';
  }

  // 지금 친구 다음으로 아직 안 한 친구(나중에 친구는 빼요). 없으면 0
  function nextTodo(r, no) {
    var n = F() && r ? F().count(r) : 0;
    for (var k = 1; k <= n; k++) { var c = ((no - 1 + k) % n) + 1; if (c !== no && visitN(r, c) === 0 && !isLater(r, c)) return c; }
    return 0;
  }

  function syncStudentDraft() {
    var f = F(); if (!st || !f) return;
    var r = f.room();
    if (!r) { st.draftG = 0; st.nickDraft = null; st.nickWarn = false; st.nickSaved = false; st.week = null; st.wErr = ''; st.wKey = ''; return; }
    st.no = clampNo(r, st.no);
    var s = f.stu(r, st.no);
    st.draftG = s ? s.g : 0;
    st.nickDraft = null;
    st.nickWarn = false;
    st.nickSaved = false;
    st.pick = null;
    loadWeek();
  }

  function loadWeek() {
    var f = F(), t = T();
    if (!st || !f) return;
    var r = f.room();
    st.week = null; st.wErr = ''; st.wKey = ''; st.wOk = false;
    if (!r) return;
    var s = f.stu(r, st.no);
    if (!s || !t || !t.getWeek) return;
    var key = r + '|' + st.no + '|' + s.g + '-' + s.c + '|' + (st.wk || 0);
    st.wKey = key;
    var cols0 = weekCols(st.wk);
    t.getWeek({ course: course(), grade: s.g, classNo: s.c, nickname: '' }, cols0[0].date, {}).then(function (w) {
      if (!st || st.wKey !== key) return;
      st.week = w || { days: {} };
      st.wOk = !!w && w.source !== 'error' && w.source !== 'none';
      if (!st.wOk) st.wErr = '원반 시간표를 확인하지 못했어요';
      render();
    }, function () {
      if (!st || st.wKey !== key) return;
      st.wErr = '원반 시간표를 확인하지 못했어요';
      render();
    });
  }

  function renderSummaryTable(r) {
    var f = F(); if (!f || !r) return '<div class="fsu-empty-box">교실을 고르면 종합표가 나와요.</div>';
    var cols = weekCols(), n = f.count(r), nowP = currentPeriodNo();
    var h = '<div class="fsu-sum-wrap"><table class="fsu-sum" aria-label="교실 종합표"><thead><tr><th class="fsu-corner">교시</th>';
    cols.forEach(function (x) {
      h += '<th scope="col" class="' + (x.today ? 'fsu-today' : '') + '">' + DAYS[x.d - 1] + '<small>' + x.md + '</small></th>';
    });
    h += '</tr></thead><tbody>';
    for (var p = 1, pN = dayPeriods(); p <= pN; p++) {
      h += '<tr><th scope="row" class="fsu-rowh">' + p + '교시</th>';
      cols.forEach(function (x) {
        var list = [];
        for (var no = 1; no <= n; no++) {
          if (G.JMFlagKit.visitsOn(r, no, x.date).indexOf(p) >= 0) list.push(no);
        }
        var over = list.length > CAP_LIMIT;
        var isNow = x.today && nowP === p;
        var cls = 'fsu-scell' + (x.today ? ' fsu-today' : '') + (isNow ? ' fsu-now' : '') + (over ? ' fsu-over' : '');
        h += '<td class="' + cls + '"><div class="fsu-shead">' +
          '<span class="fsu-scnt' + (list.length ? '' : ' fsu-zero') + '">' + list.length + '명</span>' +
          (isNow ? '<span class="fsu-now-tag">지금</span>' : '') +
          (over ? '<span class="fsu-over-tag">정원 넘음</span>' : '') +
          '</div><div class="fsu-chips">' +
          list.map(function (no) {
            var nm = stuLabel(r, no);
            return '<button type="button" class="fsu-chip" data-fsu="stu-' + no + '" aria-label="' + esc(nm) + ' 학생별 탭으로 열기">' + stuChar(r, no) + '<span>' + esc(nm) + '</span></button>';
          }).join('') +
          '</div></td>';
      });
      h += '</tr>';
    }
    return h + '</tbody></table></div>';
  }

  function renderRoomTab() {
    var f = F(), rs = f ? f.rooms() : [], r = f ? f.room() : null, mx = f ? f.maxSlots() : 0, cnt = r ? f.count(r) : 0;
    var roomBtns = rs.map(function (name, i) {
      var on = r === name;
      return '<button type="button" class="fsu-room-btn' + (on ? ' fsu-on' : '') + '" data-fsu="room-' + i + '" aria-pressed="' + on + '" aria-label="' + esc(name) + (on ? ', 지금 고른 교실' : ' 고르기') + '">' + esc(name) + '</button>';
    }).join('');
    var numBtns = '';
    for (var i = 1; i <= mx; i++) {
      var onN = !!r && cnt === i;
      numBtns += '<button type="button" class="fsu-num-btn' + (onN ? ' fsu-on' : '') + '" data-fsu="cnt-' + i + '"' + (r ? '' : ' disabled') + ' aria-pressed="' + onN + '" aria-label="친구 ' + i + '명">' + i + '</button>';
    }
    return '<div class="fsu-body fsu-room-view">' +
      '<div class="fsu-left">' +
        '<section class="fsu-card" aria-label="교실 고르기">' +
          '<div class="fsu-step"><i>1</i><span>어느 교실인가요?</span></div>' +
          '<div class="fsu-rooms">' + roomBtns + '</div>' +
          '<p class="fsu-hint">' + (r ? '지금 교실: <b>' + esc(r) + '</b>' : '교실을 고르면 이 기기가 기억해요.') + '</p>' +
        '</section>' +
        '<section class="fsu-card" aria-label="인원 고르기">' +
          '<div class="fsu-step"><i>2</i><span>친구는 몇 명인가요?</span></div>' +
          '<div class="fsu-nums">' + numBtns + '</div>' +
          '<p class="fsu-hint">' + (r ? '줄여도 가려진 친구 정보는 남아 있어서 다시 늘리면 돌아와요.' : '교실을 먼저 골라요.') + '</p>' +
        '</section>' +
        renderNextCard(r) +
      '</div>' +
      '<div class="fsu-right">' +
        '<section class="fsu-card fsu-card-grow" aria-label="교실 종합표">' +
          '<div class="fsu-sum-top"><div class="fsu-step"><i>3</i><span>교실 종합표</span></div>' +
          '<span class="fsu-sum-tip">칸 속 친구를 누르면 「학생별」 탭으로 바로 열려요 · 6명 넘으면 정원 넘음 표시</span></div>' +
          (r ? renderEmptyGuide(r) : '') +
          renderSummaryTable(r) +
        '</section>' +
      '</div>' +
    '</div>';
  }

  function clsObj(s) { return { course: course(), grade: s.g, classNo: s.c, nickname: '' }; }
  function weekLabel() {
    var w = st.wk || 0;
    return w === 0 ? '이번 주' : (w === 1 ? '다음 주' : (w === -1 ? '지난 주' : (w > 0 ? w + '주 뒤' : (-w) + '주 전')));
  }

  function renderStudentTimetable(r, no) {
    var f = F(), s = f.stu(r, no), t = T(), cols = weekCols(st.wk), days = (st.week && st.week.days) || {}, fs = FS(), maxP = dayPeriods();
    var merged = {};
    cols.forEach(function (x) {
      var base = days[x.ymd] || [];
      var m = base.map(function (q) { return q; });
      try { if (s && t && t.mergeCells) m = t.mergeCells(clsObj(s), x.date, base, 'neis'); } catch (e) {}
      merged[x.ymd] = m;
      if (m.length > maxP) maxP = Math.min(m.length, 9);
    });
    var h = '<div class="fsu-tt-wrap"><table class="fsu-tt" aria-label="원반 주간 시간표 (' + weekLabel() + ')"><thead><tr><th class="fsu-corner">교시</th>';
    cols.forEach(function (x) {
      h += '<th scope="col" class="' + (x.today ? 'fsu-today' : '') + '">' + DAYS[x.d - 1] + '<small>' + x.md + '</small></th>';
    });
    h += '</tr></thead><tbody>';
    for (var p = 1; p <= maxP; p++) {
      h += '<tr><th scope="row" class="fsu-rowh">' + p + '교시</th>';
      cols.forEach(function (x) {
        var cell = (merged[x.ymd] || [])[p - 1] || {};
        var sub = s && !cell.removed ? (typeof cell === 'string' ? cell : (cell.subject || '')) : '';
        var none = !!s && (!!cell.removed || (!!st.wOk && !sub)); // 빈칸은 일반·특수 없이 「수업 없음」
        if (none) sub = '수업 없음';
        var chg = !!(cell.source === 'weekly' || cell.source === 'date');
        var on = !none && (fs && fs.visitOn ? fs.visitOn(r, no, x.date) : []).indexOf(p) >= 0;
        var mv = s && chg && G.JMFlagMove ? G.JMFlagMove.link(r, no, x.date, p) : null;
        var cls = 'fsu-tcell ' + (none ? 'fsu-nocls' : on ? 'fsu-come' : 'fsu-gen') + (x.today ? ' fsu-today' : '') + (chg ? ' fsu-chg' : '');
        var badge = none ? '' : '<button type="button" class="fsu-badge fsu-badge-btn ' + (on ? 'fsu-badge-sp' : 'fsu-badge-gn') + '" data-fsu="v-' + x.d + '-' + p + '" aria-pressed="' + on + '" aria-label="' +
          DAYS[x.d - 1] + '요일 ' + p + '교시 ' + (on ? '특수 교실에 와요, 누르면 일반으로 바꿔요' : '일반 교실, 누르면 특수 교실로 바꿔요') + '">' +
          (on ? '<i aria-hidden="true">●</i> 특수' : '<i aria-hidden="true">■</i> 일반') + '</button>';
        var subTxt = s ? (sub || (st.week ? '' : '…')) : '';
        var mark = chg ? '<span class="fsu-chgtag">' + PEN_SVG + '<span>' + (mv ? (mv.to ? '가져옴' : '옮김') : cell.source === 'weekly' ? '매주' : '이번 주만') + '</span></span>' : '';
        var aria = DAYS[x.d - 1] + '요일 ' + p + '교시' + (sub ? ' ' + sub : '') + (mv ? ', ' + mv.text : chg ? ', 바꾼 칸' : '') + ', 누르면 과목을 바꿔요';
        var TB = G.JMFlagTextbook, cardH = (TB && sub && !none) ? TB.card(sub, s ? s.g : 0) : '';
        if (cardH) cls += ' fsu-hascard';
        h += '<td><button type="button" class="' + cls + '" data-fsu="e-' + x.d + '-' + p + '" aria-label="' + esc(aria) + '"' + (s ? '' : ' disabled') + '>' +
          (cardH
            ? '<span class="fsu-tbk">' + cardH + '</span>' + mark
            : '<span class="fsu-cell-in"><span class="fsu-sub">' + esc(subTxt) + '</span>' + mark + '</span>') +
          '</button>' + badge + '</td>';
      });
      h += '</tr>';
    }
    return h + '</tbody></table></div>';
  }

  // ── 저장하기: 시간표 고친 것은 바로 이 기기에 적용되지만, 「저장하기」를 눌러야 저장으로 확정해요.
  //    「저장하기」를 안 눌러도 다른 친구·탭·창으로 가면 저절로 저장해요(autoSave).
  var K_SAVED = 'jm-weather.flag.tt.saved';
  function savedMap() { try { var v = JSON.parse(localStorage.getItem(K_SAVED) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function savedAt(r, no) { var t = savedMap()[r + '|' + no]; return typeof t === 'number' ? t : 0; }
  function putSavedAt(r, no, t) { var m = savedMap(); m[r + '|' + no] = t; try { localStorage.setItem(K_SAVED, JSON.stringify(m)); } catch (e) {} }
  function savedText(t) {
    var d = new Date(t), h = d.getHours(), ap = h < 12 ? '오전' : '오후', h12 = h % 12 === 0 ? 12 : h % 12, mi = d.getMinutes();
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + ap + ' ' + h12 + ':' + (mi < 10 ? '0' : '') + mi + '에 저장했어요';
  }
  function beginEdit(s, t) {
    if (!st || !s || !t || !t.listOverrides) return;
    if (!st.snap) st.snap = { cls: clsObj(s), room: F().room(), no: st.no, list: t.listOverrides(clsObj(s)) };
    st.dirty = true;
  }
  function renderSaveBar() {
    var r = F() && F().room(), t = r ? savedAt(r, st.no) : 0;
    var txt = st.dirty ? '저장 안 됨' : (t ? savedText(t) : '저장한 적 없어요');
    var cl = st.dirty ? ' fsu-save-no' : (t ? ' fsu-save-ok' : '');
    return '<span class="fsu-savebar" role="group" aria-label="시간표 저장">' +
      '<span class="fsu-savestat' + cl + '" role="status" aria-live="polite">' + (st.dirty ? '●' : (t ? '✓' : '○')) + ' ' + txt + '</span>' +
      '<button type="button" class="fsu-btn' + (st.dirty ? ' fsu-btn-main' : '') + '" data-fsu="save" aria-label="시간표 저장하기">저장하기</button></span>';
  }
  // 고친 칸이 있는데 다른 곳으로 가면 묻지 않고 저절로 저장해요(수업 시작 직전처럼 바쁠 때 멈추지 않게)
  function autoSave() {
    if (!st || !st.dirty) return false;
    var sn = st.snap, r = F() && F().room();
    if (sn) putSavedAt(sn.room, sn.no, Date.now()); else if (r) putSavedAt(r, st.no, Date.now());
    st.dirty = false; st.snap = null; st.flash = '고친 시간표를 저절로 저장했어요';
    return true;
  }
  // 「설정 완료」 창: 친구를 모두 정했거나(나중에 친구 포함) 저장·건너뛰기 뒤에 한 번만 떠요
  function maybeDone(r) {
    var pg = progress(r);
    if (st && pg.n && !pg.todo && !st.doneShown) { st.doneShow = true; st.doneShown = true; }
  }
  function renderDone() {
    if (!st || !st.doneShow) return '';
    var f = F(), r = f && f.room(); if (!r) return '';
    var pg = progress(r), tc = todayCount(r), chars = '';
    for (var no = 1; no <= pg.n; no++) {
      var ok = visitN(r, no) > 0;
      chars += '<span class="fsu-done-ch' + (ok ? '' : ' fsu-later') + '" style="--i:' + no + '">' + stuChar(r, no) + '<i aria-hidden="true">' + (ok ? '✓' : '…') + '</i></span>';
    }
    return '<div class="fsu-confirm-ov" role="dialog" aria-modal="true" aria-label="설정 완료">' +
      '<div class="fsu-confirm-box fsu-done-box">' +
        '<div class="fsu-done-chars" aria-hidden="true">' + chars + '</div>' +
        '<b>설정 완료! ' + (pg.later ? '친구 ' + pg.n + '명 중 ' + pg.done + '명 정했어요' : '친구 ' + pg.n + '명 모두 정했어요') + '</b>' +
        '<p>' + (pg.later ? '나머지 ' + pg.later + '명은 나중에 「선생님」 단추로 이어서 정해요. ' : '') +
          (tc ? '오늘 이 교실에 오는 친구는 <b>' + tc + '명</b>이에요.' : '오늘은 이 교실에 오는 친구가 없어요.') + '</p>' +
        '<div class="fsu-confirm-btns">' +
          '<button type="button" class="fsu-btn fsu-btn-main fsu-next-go" data-fsu="go" data-focus aria-label="오늘 우리 교실 보러 가기">오늘 우리 교실 보기 ' + ARROW + '</button>' +
          '<button type="button" class="fsu-btn fsu-btn-quiet" data-fsu="done-sum" aria-label="종합표 한 번 더 보기">종합표 한 번 더 보기</button>' +
        '</div>' +
      '</div></div>';
  }

  function renderWeekBar(s) {
    var w = st.wk || 0;
    return '<div class="fsu-weekbar">' +
      (s ? renderSaveBar() : '') +
      '<span class="fsu-wk"><button type="button" class="fsu-btn fsu-btn-quiet" data-fsu="wk-prev" aria-label="지난 주 보기">◀</button>' +
      '<b class="fsu-wk-now' + (w === 0 ? ' fsu-on' : '') + '">' + weekLabel() + '</b>' +
      '<button type="button" class="fsu-btn fsu-btn-quiet" data-fsu="wk-next" aria-label="다음 주 보기">▶</button>' +
      (w !== 0 ? '<button type="button" class="fsu-btn fsu-btn-quiet" data-fsu="wk-this" aria-label="이번 주로 돌아오기">이번 주</button>' : '') + '</span>' +
      (s ? '<span class="fsu-base" role="group" aria-label="이 주 시간표 바탕 고르기"><span class="fsu-base-t">이 주 바탕</span>' +
        '<button type="button" class="fsu-btn fsu-btn-quiet" data-fsu="base-neis" aria-label="이 주를 나이스에 등록된 시간표로 하기">나이스 시간표</button>' +
        '<button type="button" class="fsu-btn fsu-btn-quiet" data-fsu="base-prev" aria-label="이 주를 지난 주 시간표와 똑같이 하기">전주 시간표</button></span>' : '') +
      '</div>' +
      '<p class="fsu-hint fsu-edit-hint">' + PEN_SVG + ' 고친 뒤 「저장하기」 · 「일반/특수」 딱지는 바로 저장돼요 · 빈칸은 수업 없음, 누르면 과목을 넣거나 다른 날 수업을 가져와요</p>';
  }

  // 고르는 묶음: 교과 / 창체·특색 / 특수 교과 / 학교 행사 / 내가 쓴 것(이 기기에만 저장)
  var GROUPS = [
    { id: 'subj', label: '교과', items: ['국어', '수학', '사회', '과학', '영어', '도덕', '실과', '체육', '음악', '미술', '바른생활', '슬기로운생활', '즐거운생활', '안전한 생활'] },
    { id: 'free', label: '창체·특색', items: ['자율활동', '자치활동', '동아리활동', '봉사활동', '진로활동', '주제선택활동', '예술·체육활동', '독서활동', '학급회의', '창의적 체험활동', '특색활동', '방과후', '돌봄'] },
    { id: 'sp', label: '특수 교과', items: ['의사소통', '자립생활', '진로와 직업', '일상생활활동', '여가활용', '직업준비', '재활', '치료지원', '정보통신활용', '생활영어', '보건'] },
    { id: 'event', label: '학교 행사', items: null }, // JMFlagTextbook.EVENTS
    { id: 'mine', label: '내가 쓴 것', items: null }
  ];
  var K_MINE = 'jm-weather.flag.tt.custom';
  function mine() { try { var v = JSON.parse(localStorage.getItem(K_MINE) || '[]'); return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string' && x; }).slice(0, 30) : []; } catch (e) { return []; } }
  function putMine(a) { try { if (a.length) localStorage.setItem(K_MINE, JSON.stringify(a.slice(0, 30))); else localStorage.removeItem(K_MINE); } catch (e) {} }
  function groupItems(id) {
    if (id === 'mine') return mine();
    if (id === 'event') return (G.JMFlagTextbook && G.JMFlagTextbook.EVENTS) || [];
    var g = GROUPS.filter(function (x) { return x.id === id; })[0];
    return g && g.items ? g.items : [];
  }

  // 빈칸이면 「다른 날 수업 가져오기」, 옮긴 칸이면 「되돌리기」(js/flag-move.js)
  function moveRow(pk) {
    var M = G.JMFlagMove, r = F().room(); if (!M) return '';
    var mv = M.link(r, st.no, pk.date, pk.p);
    if (mv) return '<p class="fsu-hint fmv-row">' + mv.text + ' <button type="button" class="fsu-btn" data-fsu="punmove">옮긴 수업 되돌리기</button></p>';
    return G.JMFlagDayTT.none(r, st.no, pk.p, pk.date) ? '<p class="fsu-hint fmv-row">수업이 없는 칸이에요. <button type="button" class="fsu-btn" data-fsu="pbring">다른 날 수업 가져오기</button></p>' : '';
  }
  function renderPicker() {
    if (!st || !st.pick) return '';
    var pk = st.pick, gid = pk.grp || 'subj', list = groupItems(gid);
    var tabs = GROUPS.map(function (g) {
      return '<button type="button" class="fsu-pill' + (g.id === gid ? ' fsu-on' : '') + '" data-fsu="pg-' + g.id + '" role="tab" aria-selected="' + (g.id === gid) + '">' + g.label + '</button>';
    }).join('');
    var fq = F(), rq = fq ? fq.room() : null, sq = rq ? fq.stu(rq, st.no) : null, gg = sq ? sq.g : 0;
    var btns = list.map(function (n, i) {
      var tbk = G.JMFlagTextbook;
      var b = '<button type="button" class="fsu-pbtn" data-fsu="ps-' + i + '" aria-label="' + esc(n) + '으로 바꾸기">' + (tbk ? tbk.card(n, gg) : esc(n)) + '</button>';
      return gid === 'mine'
        ? '<span class="fsu-pmine">' + b + '<button type="button" class="fsu-pdel" data-fsu="pdel-' + i + '" aria-label="' + esc(n) + ' 목록에서 지우기">×</button></span>'
        : b;
    }).join('') || '<span class="fsu-hint">' + (gid === 'mine' ? '아래에 직접 쓰면 여기에 남아서 다음에 또 고를 수 있어요.' : '') + '</span>';
    return '<div class="fsu-confirm-ov fsu-pick-ov" role="dialog" aria-modal="true" aria-label="과목 바꾸기">' +
      '<div class="fsu-pick-box">' +
        '<b>' + DAYS[pk.d - 1] + '요일 ' + pk.p + '교시, 무엇으로 바꿀까요?</b>' +
        moveRow(pk) +
        '<div class="fsu-pscope" role="radiogroup" aria-label="바꾸는 범위">' +
          '<button type="button" class="fsu-pill' + (pk.scope === 'date' ? ' fsu-on' : '') + '" data-fsu="psc-date" role="radio" aria-checked="' + (pk.scope === 'date') + '">이번 주만 (' + pk.md + ')</button>' +
          '<button type="button" class="fsu-pill' + (pk.scope === 'weekly' ? ' fsu-on' : '') + '" data-fsu="psc-weekly" role="radio" aria-checked="' + (pk.scope === 'weekly') + '">매주 ' + DAYS[pk.d - 1] + '요일</button>' +
        '</div>' +
        '<div class="fsu-pscope fsu-pgroups" role="tablist" aria-label="묶음 고르기">' + tabs + '</div>' +
        '<div class="fsu-pgrid">' + btns + '</div>' +
        '<div class="fsu-pfree"><input id="fsuSubIn" class="fsu-input" type="text" maxlength="10" autocomplete="off" placeholder="목록에 없으면 직접 쓰기 (예: 우리 학교 특색활동)" aria-label="활동 이름 직접 쓰기">' +
          '<button type="button" class="fsu-btn fsu-btn-main" data-fsu="pfree" aria-label="쓴 이름으로 바꾸기">바꾸기</button></div>' +
        '<div class="fsu-confirm-btns">' +
          '<button type="button" class="fsu-btn" data-fsu="pnone" aria-label="이 칸을 수업 없음으로 하기">수업 없음</button>' +
          '<button type="button" class="fsu-btn" data-fsu="preset" aria-label="이 칸을 나이스대로 되돌리기">나이스대로</button>' +
          '<button type="button" class="fsu-btn fsu-btn-quiet" data-fsu="pclose" data-focus aria-label="닫기">닫기</button>' +
        '</div>' +
      '</div></div>';
  }

  function renderStudentTab() {
    var f = F(), fs = FS(), r = f ? f.room() : null;
    if (!r) {
      return '<div class="fsu-body fsu-empty-wrap"><div class="fsu-card fsu-empty-card">' +
        '<p class="fsu-empty-msg">먼저 특수학급 탭에서 교실을 골라요</p>' +
        '<button type="button" class="fsu-btn fsu-btn-main" data-fsu="tab-room" aria-label="특수학급 탭으로 이동">특수학급 탭으로 가기</button>' +
      '</div></div>';
    }
    var n = f.count(r);
    st.no = clampNo(r, st.no);
    var no = st.no, s = f.stu(r, no), nm = stuLabel(r, no);
    var imgN = fs ? fs.IMG_N : 30, nickMax = (fs && fs.NICK_MAX) || 6;
    var curCh = fs && fs.chOf ? fs.chOf(r, no) : no;
    var draftNick = st.nickDraft == null ? nm : st.nickDraft;
    var defNick = (fs && fs.NICK && fs.NICK[curCh - 1]) || (no + '번 친구');

    // 왼쪽 학생 목록
    var slist = '';
    for (var i = 1; i <= n; i++) {
      var si = f.stu(r, i), ni = stuLabel(r, i), on = i === no;
      slist += '<button type="button" class="fsu-sitem' + (on ? ' fsu-on' : '') + '" data-fsu="sel-' + i + '"' + (on ? ' aria-current="true"' : '') + ' aria-label="' + esc(ni) + (si ? ', 원반 ' + si.g + '학년 ' + si.c + '반' : ', 원반 없음') + '">' +
        stuChar(r, i) + '<span class="fsu-smeta"><b>' + esc(ni) + '</b><small>' + (si ? si.g + '학년 ' + si.c + '반' : '원반 없음') + '</small></span>' +
        (visitN(r, i) > 0 ? '<i class="fsu-sbadge fsu-sb-ok" aria-hidden="true">✓ 끝</i>' : (isLater(r, i) ? '<i class="fsu-sbadge fsu-sb-later" aria-hidden="true">나중에</i>' : '')) + '</button>';
    }

    // (가) 캐릭터 30종
    var cgrid = '';
    for (var k = 1; k <= imgN; k++) {
      var onC = k === curCh;
      var kn = (fs && fs.NICK && fs.NICK[k - 1]) || (k + '번');
      var cimg = fs && fs.charOnly ? fs.charOnly(k) : (f.charSvg ? f.charSvg(k) : '');
      cgrid += '<button type="button" class="fsu-cbtn' + (onC ? ' fsu-on' : '') + '" data-fsu="ch-' + k + '" aria-pressed="' + onC + '" aria-label="캐릭터 ' + k + ' ' + esc(kn) + '">' + cimg + '<span>' + esc(kn) + '</span></button>';
    }

    // (다) 원반 고르기
    var dg = st.draftG || (s ? s.g : 0);
    var gBtns = [1, 2, 3, 4, 5, 6].map(function (g) {
      var onG = dg === g;
      return '<button type="button" class="fsu-pill' + (onG ? ' fsu-on' : '') + '" data-fsu="g-' + g + '" aria-pressed="' + onG + '" aria-label="' + g + '학년">' + g + '학년</button>';
    }).join('');
    var clist = f.classesOf ? f.classesOf(dg || 1).slice() : []; // 학년을 고르기 전에도 불러서 반 목록을 미리 받아 둬요
    if (s && s.g === dg && clist.indexOf(s.c) < 0) clist.push(s.c); // 이미 정한 반은 목록에 없어도 보여요
    var cBtns = dg
      ? clist.map(function (c) {
          var onB = !!(s && s.g === dg && s.c === c);
          return '<button type="button" class="fsu-pill' + (onB ? ' fsu-on' : '') + '" data-fsu="c-' + c + '" aria-pressed="' + onB + '" aria-label="' + dg + '학년 ' + c + '반">' + c + '반</button>';
        }).join('') + (f.classMore ? f.classMore(dg, function (k) { return 'data-fsu="c' + k + '"'; }, 'fsu-pill') : '')
      : '<span class="fsu-ban-empty">학년을 먼저 골라요</span>';

    return '<div class="fsu-body fsu-stu-view">' +
      '<aside class="fsu-card fsu-slist-card" aria-label="친구 목록">' +
        '<div class="fsu-slist-head"><b>' + esc(r) + '</b><span>' + n + '명</span></div>' +
        '<div class="fsu-slist">' + slist + '</div>' +
      '</aside>' +
      '<div class="fsu-sdetail">' +
        '<div class="fsu-scol">' +
          '<section class="fsu-card fsu-card-char" aria-label="캐릭터 고르기">' +
            '<div class="fsu-sec-head"><b>캐릭터 고르기</b><small>30종 · ' + esc(nm) + '</small></div>' +
            '<div class="fsu-cgrid">' + cgrid + '</div>' +
          '</section>' +
          '<section class="fsu-card fsu-card-nick" aria-label="별칭 입력">' +
            '<div class="fsu-sec-head"><label for="fsuNick"><b>별칭</b></label><span class="fsu-rule">실명은 쓰지 마세요</span></div>' +
            '<div class="fsu-nick-row">' +
              '<input id="fsuNick" class="fsu-input" type="text" maxlength="' + nickMax + '" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(draftNick) + '" aria-label="별칭 입력 (6글자까지, 실명은 쓰지 마세요)">' +
              '<button type="button" class="fsu-btn fsu-btn-main" data-fsu="nicksave" aria-label="별칭 저장">저장</button>' +
              '<button type="button" class="fsu-btn" data-fsu="nickdef" aria-label="기본 별칭 ' + esc(defNick) + '으로 되돌리기">기본</button>' +
            '</div>' +
            (st.nickWarn ? '<p class="fsu-warn" role="status">실명처럼 보여요. 저장은 되었지만 별칭으로 바꾸기를 권해요.</p>' : (st.nickSaved ? '<p class="fsu-ok" role="status">별칭을 저장했어요.</p>' : '')) +
          '</section>' +
          '<section class="fsu-card fsu-card-ban" aria-label="원반 고르기">' +
            '<div class="fsu-sec-head"><b>원반</b><span class="fsu-ban-now">' + (s ? s.g + '학년 ' + s.c + '반' : '아직 안 정했어요') + '</span>' +
              (s ? '<button type="button" class="fsu-mini-warn" data-fsu="bandel" aria-label="원반 지우기">원반 지우기</button>' : '') +
            '</div>' +
            '<div class="fsu-ban-row">' + gBtns + '</div>' +
            '<div class="fsu-ban-row">' + cBtns + '</div>' +
          '</section>' +
        '</div>' +
        '<section class="fsu-card fsu-card-tt" aria-label="원반 주간 시간표">' +
          '<div class="fsu-tt-top">' +
            '<div class="fsu-tt-title"><b>원반 주간 시간표</b>' +
              '<span class="fsu-leg">' +
                '<span class="fsu-badge fsu-badge-sp"><i aria-hidden="true">●</i> 특수</span>' +
                '<span class="fsu-badge fsu-badge-gn"><i aria-hidden="true">■</i> 일반</span>' +
              '</span>' +
            '</div>' +
            '<div class="fsu-tt-acts">' +
              '<button type="button" class="fsu-btn fsu-btn-sp" data-fsu="vall" aria-label="모든 교시 이 교실로 정하기">모든 교시 이 교실</button>' +
              '<button type="button" class="fsu-btn fsu-btn-quiet" data-fsu="vclear" aria-label="오는 교시 모두 지우기">모두 지우기</button>' +
            '</div>' +
          '</div>' +
          renderStuNext(r, no) +
          (st.wErr ? '<p class="fsu-warn" role="status">' + esc(st.wErr) + '</p>' : '') +
          renderWeekBar(s) +
          renderStudentTimetable(r, no) +
        '</section>' +
      '</div>' +
    '</div>';
  }

  function renderConfirm() {
    if (!st || !st.confirmRoom) return '';
    return '<div class="fsu-confirm-ov" role="alertdialog" aria-modal="true" aria-label="교실 바꾸기 확인">' +
      '<div class="fsu-confirm-box">' +
        '<b>친구 카드가 지워져요. 바꿀까요?</b>' +
        '<p>「' + esc(st.confirmRoom) + '」 교실로 바꾸면 지금 교실의 친구 설정이 지워져요.</p>' +
        '<div class="fsu-confirm-btns">' +
          '<button type="button" class="fsu-btn" data-fsu="cfm-no" data-focus aria-label="바꾸지 않고 그대로 있기">그대로 있기</button>' +
          '<button type="button" class="fsu-btn fsu-btn-warn" data-fsu="cfm-yes" aria-label="' + esc(st.confirmRoom) + '으로 교실 바꾸기">바꾸기</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function render() {
    if (!root || !st) return;
    var scChar = root.querySelector('.fsu-cgrid'), chScroll = scChar ? scChar.scrollTop : 0;
    var scList = root.querySelector('.fsu-slist'), lsScroll = scList ? scList.scrollTop : 0;
    var isRoom = st.tab !== 'student';
    root.innerHTML =
      '<div class="fsu-top">' + (F() && F().room() && F().count(F().room()) ? G.JMFlagKit.backBtn('data-fsu="back"') : '') +
        '<div class="fsu-tabs" role="tablist" aria-label="설정 화면 탭">' +
          '<button type="button" class="fsu-tab' + (isRoom ? ' fsu-on' : '') + '" role="tab" aria-selected="' + isRoom + '" data-fsu="tab-room" aria-label="특수학급 탭">특수학급</button>' +
          '<button type="button" class="fsu-tab' + (!isRoom ? ' fsu-on' : '') + '" role="tab" aria-selected="' + (!isRoom) + '" data-fsu="tab-student" aria-label="학생별 탭">학생별</button>' +
        '</div>' +
        '<div class="fsu-top-sp">' + (st.flash ? '<span class="fsu-flash" role="status">✓ ' + esc(st.flash) + '</span>' : '') + '</div>' +
        (F() && F().room() && F().count(F().room()) ? '<button type="button" class="fsu-go" data-fsu="go" aria-label="지금은 여기까지 하고 오늘 우리 교실로 가서 수업 시작하기">지금은 여기까지 · 수업 시작 ' + ARROW + '</button>' : '') +
        renderBellBtn() +
        (F() && F().room() ? '<button type="button" class="fsu-alt" data-fsu="roomwin" aria-label="친구 창 열기(친구별 하루 열기, 반에서 나가기)">친구 창</button>' : '') +
        '<button type="button" class="fsu-alt" data-fsu="cls" aria-label="학년·반으로 정하기">학년·반으로 정하기</button>' +
        G.JMFlagKit.homeBtn('data-fsu="close"') +
      '</div>' +
      (isRoom ? renderRoomTab() : renderStudentTab()) +
      renderConfirm() + renderPicker() + renderDone();
    st.flash = '';

    var scChar2 = root.querySelector('.fsu-cgrid'); if (scChar2) scChar2.scrollTop = chScroll;
    var scList2 = root.querySelector('.fsu-slist'); if (scList2) scList2.scrollTop = lsScroll;

    var inp = root.querySelector('#fsuNick');
    if (inp) {
      inp.addEventListener('input', function () { if (st) { st.nickDraft = inp.value; st.nickSaved = false; } });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); act('nicksave'); } });
    }
    var foc = root.querySelector('[data-focus]');
    if (foc) try { foc.focus({ preventScroll: true }); } catch (e) {}
  }

  function syncAfterEdit() {
    var f = F(), fs = FS();
    try { if (fs && fs.repaint) fs.repaint(); else if (f && f.renderStrip) f.renderStrip(); } catch (e) {}
  }

  function act(k) {
    var f = F(), fs = FS(); if (!st || !f) return;
    var m, r = f.room();

    if (k === 'save') {
      if (r) { putSavedAt(r, st.no, Date.now()); st.dirty = false; st.snap = null; st.flash = '저장했어요'; maybeDone(r); render(); }
      return;
    }
    if (st.dirty && (k === 'close' || k === 'back' || k === 'go' || k === 'roomwin' || k === 'cls' || k === 'tab-room' || /^(stu|sel)-\d+$/.test(k))) {
      if (!(/^sel-(\d+)$/.test(k) && clampNo(r, +/^sel-(\d+)$/.exec(k)[1]) === st.no)) autoSave();
    }
    if (k === 'go') {
      var flash = st.flash;
      if (r) setGo(r);
      close();
      if (G.JMFlagToday) G.JMFlagToday.open({ flash: flash || '' });
      return;
    }
    if (k === 'later') {
      if (!r) return;
      setLater(r, st.no, true);
      var nl = nextTodo(r, st.no);
      if (nl) { st.no = nl; syncStudentDraft(); st.flash = '다음 친구로 넘어왔어요'; }
      maybeDone(r); render(); return;
    }
    if (k === 'bell') { if (G.JMBellSet) G.JMBellSet.open(); return; }
    if (k === 'done-sum') { st.doneShow = false; st.tab = 'room'; render(); return; }
    if (k === 'close') { close(); return; }
    if (k === 'back') { var bk = st.back; close(); if (bk) bk(); else if (G.JMFlagToday) G.JMFlagToday.open(); return; } // 바로 앞 화면으로
    if (k === 'roomwin') { var rw = st.no; close(); again(rw, 'room'); if (F() && F().openRoom) F().openRoom(true); return; }
    if (k === 'cls') {
      var cn = st.no, ct = st.tab; close(); again(cn, ct);
      if (G.JMTT && G.JMTT.openSetup) G.JMTT.openSetup({ skipRoom: true });
      return;
    }
    if (k === 'tab-room') { st.tab = 'room'; st.confirmRoom = null; render(); return; }
    if (k === 'tab-student') { st.tab = 'student'; st.confirmRoom = null; syncStudentDraft(); render(); return; }

    if (k === 'cfm-no') { st.confirmRoom = null; render(); return; }
    if (k === 'cfm-yes') {
      var target = st.confirmRoom; st.confirmRoom = null;
      if (target) { f.setRoom(target); st.no = 1; syncStudentDraft(); }
      render(); return;
    }

    if ((m = /^room-(\d+)$/.exec(k))) {
      var rs = f.rooms(), name = rs[+m[1]]; if (!name) return;
      if (r && r === name) return;
      if (r && r !== name) { st.confirmRoom = name; render(); return; }
      f.setRoom(name); st.no = 1; syncStudentDraft(); render(); return;
    }

    if ((m = /^cnt-(\d+)$/.exec(k))) {
      if (!r || !f.setCount) return;
      f.setCount(r, +m[1]);
      st.no = clampNo(r, st.no);
      syncAfterEdit();
      st.justCnt = true; render(); st.justCnt = false; return;
    }

    if ((m = /^stu-(\d+)$/.exec(k))) {
      st.tab = 'student'; st.no = clampNo(r, +m[1]); syncStudentDraft(); render(); return;
    }

    if ((m = /^sel-(\d+)$/.exec(k))) {
      var nxt = clampNo(r, +m[1]);
      if (nxt !== st.no) { st.no = nxt; syncStudentDraft(); render(); }
      return;
    }

    if ((m = /^ch-(\d+)$/.exec(k))) {
      if (!r || !fs || !fs.putProf) return;
      var ch = +m[1], p = fs.prof(r, st.no);
      if (ch >= 1 && ch <= fs.IMG_N) {
        fs.putProf(r, st.no, { ch: ch, nick: p.nick });
        if (!p.nick) st.nickDraft = null;
        syncAfterEdit();
        render();
      }
      return;
    }

    if (k === 'nicksave' || k === 'nickdef') {
      if (!r || !fs || !fs.putProf) return;
      var p2 = fs.prof(r, st.no), ch2 = fs.chOf(r, st.no);
      var raw = k === 'nickdef' ? '' : (st.nickDraft == null ? stuLabel(r, st.no) : st.nickDraft);
      var cleaned = fs.cleanNick ? fs.cleanNick(raw) : String(raw || '').trim().slice(0, 6);
      if (cleaned === fs.NICK[ch2 - 1]) cleaned = '';
      fs.putProf(r, st.no, { ch: p2.ch, nick: cleaned || undefined });
      st.nickDraft = null;
      st.nickWarn = !!(cleaned && fs.looksReal && fs.looksReal(cleaned));
      st.nickSaved = !st.nickWarn;
      syncAfterEdit();
      render(); return;
    }

    if ((m = /^g-(\d)$/.exec(k))) {
      st.draftG = +m[1];
      render(); return;
    }

    if ((m = /^c-(\d+)$/.exec(k))) {
      if (!r || !f.putStu) return;
      var g = st.draftG || (f.stu(r, st.no) ? f.stu(r, st.no).g : 0);
      if (!g) return;
      f.putStu(r, st.no, { g: g, c: +m[1] });
      syncAfterEdit();
      loadWeek();
      render(); return;
    }

    if (k === 'cmore' || k === 'cless') {
      if (f.classAdd) f.classAdd(st.draftG || (f.stu(r, st.no) || {}).g || 0, k.slice(1));
      render(); return;
    }

    if (k === 'bandel') {
      if (!r || !f.putStu) return;
      f.putStu(r, st.no, null);
      st.draftG = 0; st.week = null; st.wErr = ''; st.wKey = '';
      syncAfterEdit();
      render(); return;
    }

    if (k === 'edit-toggle') { st.edit = !st.edit; st.pick = null; render(); return; }
    if (k === 'wk-prev' || k === 'wk-next' || k === 'wk-this') {
      st.wk = k === 'wk-this' ? 0 : Math.max(-4, Math.min(8, (st.wk || 0) + (k === 'wk-next' ? 1 : -1)));
      st.pick = null; loadWeek(); render(); return;
    }
    if (k === 'base-neis' || k === 'base-prev') {
      var s0 = r ? f.stu(r, st.no) : null, t0 = T();
      if (!s0 || !t0 || !t0.listOverrides) return;
      beginEdit(s0, t0);
      var ck0 = clsObj(s0), cs = weekCols(st.wk), from = cs[0].ymd, to = cs[4].ymd;
      if (G.JMFlagMove) cs.forEach(function (x) { for (var mp = 1; mp <= 9; mp++) G.JMFlagMove.undo(r, st.no, x.date, mp); }); // 옮긴 수업은 다른 주의 짝까지 함께 되돌려요
      // 먼저 이 주에만 바꾼 것을 모두 지워서 나이스 시간표로 돌려요(매주 바꾼 것은 그대로)
      t0.listOverrides(ck0).forEach(function (o) {
        if (o.scope === 'date' && o.date >= from && o.date <= to) t0.clearOverride({ classKey: ck0, scope: 'date', date: o.date, period: o.period });
      });
      if (k === 'base-neis') { loadWeek(); render(); return; }
      // 전주 시간표: 지난 주의 합친 시간표(나이스+바꾼 것)를 이 주에 「이번 주만」으로 복사해요
      var pcs = weekCols((st.wk || 0) - 1);
      Promise.all([
        t0.getWeek(ck0, pcs[0].date, {}),
        t0.getWeek(ck0, cs[0].date, {})
      ]).then(function (ws) {
        if (!st) return;
        pcs.forEach(function (px, i) {
          var pm = t0.mergeCells(ck0, px.date, ws[0].days[px.ymd] || [], 'neis');
          var cx = cs[i];
          var tm = t0.mergeCells(ck0, cx.date, ws[1].days[cx.ymd] || [], 'neis');
          var n = Math.max(pm.length, tm.length);
          for (var q = 0; q < n; q++) {
            var a = pm[q] || {}, b = tm[q] || {};
            var as = a.removed ? '' : (a.subject || ''), bs = b.removed ? '' : (b.subject || '');
            if (as === bs) continue;
            try {
              if (as) t0.setOverride({ classKey: ck0, scope: 'date', date: cx.ymd, weekday: cx.d, period: q + 1, subject: as });
              else t0.setOverride({ classKey: ck0, scope: 'date', date: cx.ymd, weekday: cx.d, period: q + 1, remove: true });
            } catch (e) { console.warn('[전주 시간표]', e); }
          }
        });
        render();
      }, function () { st.wErr = '전주 시간표를 가져오지 못했어요'; render(); });
      return;
    }
    if ((m = /^e-(\d)-(\d)$/.exec(k))) {
      var cx = weekCols(st.wk)[+m[1] - 1];
      st.pick = { d: +m[1], p: +m[2], scope: 'date', ymd: cx.ymd, md: cx.md, date: cx.date };
      render();
      var si = root && root.querySelector('#fsuSubIn');
      if (si) si.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); act('pfree'); } });
      return;
    }
    if (k === 'pbring' && st.pick) {
      var pb = st.pick, no2 = st.no; st.pick = null; render();
      G.JMFlagMove.open({ r: r, no: no2, p: pb.p, d: pb.date, done: function () { putSavedAt(r, no2, Date.now()); if (st) { st.flash = '수업을 가져왔어요'; render(); } } }); return;
    }
    if (k === 'punmove' && st.pick) { G.JMFlagMove.undo(r, st.no, st.pick.date, st.pick.p); putSavedAt(r, st.no, Date.now()); st.pick = null; st.flash = '옮긴 수업을 되돌렸어요'; render(); return; }
    if (k === 'pclose') { st.pick = null; render(); return; }
    if ((m = /^pg-(\w+)$/.exec(k))) { if (st.pick) { st.pick.grp = m[1]; render(); } return; }
    if ((m = /^pdel-(\d+)$/.exec(k))) { var ml = mine(); ml.splice(+m[1], 1); putMine(ml); render(); return; }
    if (k === 'psc-date' || k === 'psc-weekly') { if (st.pick) { st.pick.scope = k === 'psc-weekly' ? 'weekly' : 'date'; render(); } return; }
    if ((k === 'pfree' || k === 'pnone' || k === 'preset' || /^ps-\d+$/.test(k)) && st.pick) {
      var s1 = r ? f.stu(r, st.no) : null, t1 = T(), pk = st.pick;
      if (!s1 || !t1 || !t1.setOverride) { st.pick = null; render(); return; }
      var ck = clsObj(s1);
      if (!(k === 'pfree' && !(root.querySelector('#fsuSubIn') || {}).value)) beginEdit(s1, t1);
      try {
        if (k === 'preset') {
          if (!(G.JMFlagMove && G.JMFlagMove.undo(r, st.no, pk.date, pk.p))) t1.clearOverride({ classKey: ck, date: pk.ymd, weekday: pk.d, period: pk.p });
        } else {
          var o = { classKey: ck, scope: pk.scope, date: pk.ymd, weekday: pk.d, period: pk.p };
          if (k === 'pnone') o.remove = true;
          else if (k === 'pfree') { var inp = root.querySelector('#fsuSubIn'); o.subject = inp ? inp.value.trim() : ''; if (!o.subject) return; }
          else o.subject = groupItems(pk.grp || 'subj')[+k.slice(3)];
          t1.setOverride(o);
          if (k === 'pfree' && o.subject) { // 직접 쓴 이름은 다음에 또 고를 수 있게 이 기기에 남겨요(이미 목록에 있는 이름은 빼요)
            var known = GROUPS.some(function (g) { return g.id !== 'mine' && groupItems(g.id).indexOf(o.subject) >= 0; });
            var ml2 = mine(); if (!known && ml2.indexOf(o.subject) < 0) { ml2.unshift(o.subject); putMine(ml2); }
          }
        }
      } catch (e) { console.warn('[학생별 시간표]', e); }
      st.pick = null; render(); return;
    }

    if ((m = /^v-(\d)-(\d)$/.exec(k))) {
      if (!r || !fs || !fs.putVisit) return;
      var d = m[1], per = +m[2], vv = fs.visit(r, st.no);
      var copy = {};
      Object.keys(vv).forEach(function (dk) { copy[dk] = (vv[dk] || []).slice(); });
      var arr = copy[d] || [], idx = arr.indexOf(per);
      if (idx >= 0) arr.splice(idx, 1); else { arr.push(per); arr.sort(function (a, b) { return a - b; }); }
      if (arr.length) copy[d] = arr; else delete copy[d];
      // 그날만 따로 정한 자리가 있는 날은 보이는 것과 같게 그날도 바꿔요
      var vd = weekCols(st.wk)[+d - 1].date, one = fs.visitOne(r, st.no, vd);
      if (one) {
        var was = one.indexOf(per) >= 0; one = one.filter(function (x) { return x !== per; }); if (!was) one.push(per);
        fs.putVisitOn(r, st.no, vd, one);
        if (G.JMFlagMove && G.JMFlagMove.link(r, st.no, vd, per)) { syncAfterEdit(); render(); return; } // 옮긴 수업은 그날만
        if (was === (arr.indexOf(per) >= 0)) { arr = arr.filter(function (x) { return x !== per; }); if (!was) arr.push(per); arr.sort(function (a, b) { return a - b; }); if (arr.length) copy[d] = arr; else delete copy[d]; }
      }
      fs.putVisit(r, st.no, copy);
      if (Object.keys(copy).length) setLater(r, st.no, false);
      syncAfterEdit();
      render(); return;
    }

    if (k === 'vall') {
      if (!r || !fs || !fs.putVisit) return;
      var days = (st.week && st.week.days) || {}, cols = weekCols(), maxP = dayPeriods();
      cols.forEach(function (x) { var a = days[x.ymd]; if (a && a.length > maxP) maxP = Math.min(a.length, 9); });
      var all = {};
      for (var dd = 1; dd <= 5; dd++) {
        var ps = []; for (var pp = 1; pp <= maxP; pp++) ps.push(pp);
        all[String(dd)] = ps;
      }
      weekCols(st.wk).forEach(function (x) { if (fs.visitOne(r, st.no, x.date)) fs.putVisitOn(r, st.no, x.date, null); });
      fs.putVisit(r, st.no, all);
      syncAfterEdit();
      render(); return;
    }

    if (k === 'vclear') {
      if (!r || !fs || !fs.putVisit) return;
      weekCols(st.wk).forEach(function (x) { if (fs.visitOne(r, st.no, x.date)) fs.putVisitOn(r, st.no, x.date, null); });
      fs.putVisit(r, st.no, null);
      syncAfterEdit();
      render(); return;
    }
  }

  var last = { tab: 'room', no: 1 }; // 직전에 보던 탭·친구(이 화면이 열려 있는 동안만 기억, 저장하지 않아요)
  /** 다른 창(친구 창·학년·반 정하기)을 닫으면 설정으로 돌아와요. 교실이 바뀌었으면 그대로 둬요 */
  function again(no, tab) { var r = F().room(); if (G.JMFlagSlots) G.JMFlagSlots.watch(function () { if (F().room() === r) open({ setup: true, tab: tab, no: tab === 'student' ? no : 0 }); }); }

  function close() {
    if (st) last = { tab: st.tab === 'student' ? 'student' : 'room', no: st.no || 1 };
    if (root) { root.remove(); root = null; }
    if (onKey) { D.removeEventListener('keydown', onKey, true); onKey = null; }
    st = null;
  }

  function open(opts) {
    var f = F(); if (!f || !f.rooms().length) return false;
    opts = opts || {};
    // 설정을 한 번 마치고 나간 교실이면, 깃발·시간표 단추로 들어올 때 「오늘 우리 교실」이 먼저 열려요(설정은 그 화면 「선생님」 꾹)
    var r0 = f.room();
    if (!opts.setup && !opts.no && opts.tab !== 'student' && r0 && f.count(r0) && setupOf(r0).go && G.JMFlagToday) {
      close();
      if (G.JMFlagToday.open()) return true;
    }
    close();
    try { if (B().closeModal && B().modalName && B().modalName()) B().closeModal(); } catch (e) {}

    // 탭을 따로 정해 주지 않으면 직전에 보던 탭·친구로 돌아가요(이 화면을 닫았다 다시 열 때)
    var tab = opts.tab ? (opts.tab === 'student' ? 'student' : 'room') : last.tab;
    var r = f.room();
    if (!opts.no && tab === 'student') opts.no = last.no;
    st = {
      tab: tab,
      no: clampNo(r, opts.no || 1),
      draftG: 0,
      nickDraft: null,
      nickWarn: false,
      nickSaved: false,
      week: null,
      wErr: '',
      wKey: '',
      confirmRoom: null,
      wk: 0,
      edit: false,
      pick: null,
      back: typeof opts.back === 'function' ? opts.back : null
    };

    root = D.createElement('div');
    root.className = 'fsu-wrap';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', '특수학급 설정');
    root.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-fsu]');
      if (!b) return;
      chime();
      act(b.getAttribute('data-fsu'));
    });

    (D.getElementById('ui') || D.body).appendChild(root);
    onKey = function (e) {
      if (e.key === 'Escape') {
        if (D.querySelector('.fmv')) return; // 위에 열린 「다른 날 수업 가져오기」 창이 닫혀요
        e.stopPropagation();
        if (st && st.pick) { st.pick = null; render(); }
        else if (st && st.confirmRoom) { st.confirmRoom = null; render(); }
        else if (st && st.doneShow) { st.doneShow = false; render(); }
        else act('back');
      }
    };
    D.addEventListener('keydown', onKey, true);

    if (tab === 'student') syncStudentDraft();
    render();
    var first = root.querySelector('.fsu-tab.fsu-on') || root.querySelector('button');
    if (first) try { first.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }

  G.addEventListener('jm-flag-tt', function () { if (root && st && st.tab !== 'student') render(); }); // 시간표를 받으면 종합표에서 빈칸을 빼고 다시 그려요
  G.addEventListener('jm-class-list', function () { // 나이스 반 목록을 받으면 반 단추를 다시 그려요(별칭을 쓰는 중이면 그대로 두고, 다음에 그릴 때 나와요)
    if (root && st && st.tab === 'student' && !(D.activeElement && D.activeElement.id === 'fsuNick')) render();
  });
  G.addEventListener('jm-bell-set', function () { if (root && st) { st.flash = '시정표를 저장했어요'; render(); } });

  G.JMFlagSetup = {
    open: open, close: close,
    progress: progress,
    isDone: function (r, no) { return visitN(r, no) > 0; },
    isLater: isLater,
    isGo: function (r) { return setupOf(r).go; }
  };
})(window);
