/*
 * flag-today.js — 특수학급이 있는 학교 전용 「오늘 우리 교실」 화면 (설정을 마친 뒤 첫 화면)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js 가 같은 폴더에서 css/flag-today.css 와 함께 불러와요(정문은 받지 않아요).
 * 하는 일(docs/flag-today.md)
 *   - 탭 두 개(학교 가는 날이면 수업 전·끝난 뒤·다른 날도 같은 모양)
 *     「지금 교시」: 그 교시에 오는 친구 모두의 할 일·✓·보상(js/flag-start.js). 위쪽 띠에서 교시와 「친구마다 따로 / 다 같이」를 골라요.
 *     「1~6교시 모두」: 교시마다 오는 친구와 과목, 몇 단계 했는지. 교시를 누르면 그 교시로. 우리 교실 마음: 오늘 고른 표정만(누구 것인지 안 써요).
 *   - 우리 교실 칸(수업에 쓰는 단추 6칸, js/flag-slots.js)은 두 탭의 오른쪽 같은 자리에 늘 있어요.
 *   - 상황판 첫 화면을 보고 있어도 5분 전에 위쪽에 작은 알림이 떠요(방학·주말·날짜를 바꿔 볼 때는 안 떠요).
 *   - 「선생님」(꾹) 서랍(js/flag-teacher.js): 시간표 고치기(js/flag-board.js) · 칭찬 별 · 친구 뽑기 · 활동 이어 하기 · 오늘 안 오는 친구 · 담임 선생님께 드리는 한 장(js/flag-paper.js) · 우리 교실 마음 보이기 · 손님 화면 · 차분한 화면
 *   - 친구를 누르면 그 친구 화면(js/flag-hub.js)이 열려요. 「교실 들어오기」를 다 한 친구는 ★가 보여요.
 *   - 「우리 반 다녀올게요」를 누른 친구는 흐리게 보여요(기존 저장 jm-weather.flag.away 를 읽기만 해요).
 *   - 설정이 덜 된 친구와 시정표 확인은 「선생님」 단추에 「할 일 n」으로 보이고, 서랍에서 바로 열어요.
 *   - 「오늘 안 오는 친구」: 행사·결석 날 오늘만 빼요. 주간 시간표는 그대로예요.
 * 저장(이 기기에만): jm-weather.flag.off = { 방: { 번호: 'YYYY-MM-DD' } } — 오늘 날짜가 아니면 무시해요(번호만, 이름 없음).
 * 인터넷 요청: 새 요청은 없어요(과목 그림은 기존 시간표 받기 JMTT.core.getWeek). 학생 실명: 없어요(캐릭터·별칭은 js/flag-student.js 가 기기에서 읽어 줘요).
 * 움직임: 지금 교시 친구만 천천히 살랑(3초에 한 번) · prefers-reduced-motion 이면 멈춰요.
 * API: window.JMFlagToday { open(opts) → true|false, close() }   opts = { flash: '알림 글' }
 */
(function (G) {
  'use strict';
  var D = G.document;
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var K_OFF = 'jm-weather.flag.off';
  var HOLD = 1000;

  function F() { return G.JMFlag || null; }
  function FS() { return G.JMFlagStudent || null; }
  function B() { return G.JMBoard || {}; }
  function T() { return G.JMTT && G.JMTT.core; }
  function chime() { try { if (B().chime) B().chime(); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function rd(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function wr(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function nowD() { var d; try { var t = T(); if (t && t.now) d = t.now(); } catch (e) {} if (!d) d = B().now ? B().now() : new Date(); return G.JMFlagDay ? G.JMFlagDay.apply(d) : d; } // 선생님이 바꾼 「보는 날」(js/flag-student.js JMFlagDay)
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function KT() { return G.JMFlagKit; }

  // ───── 보는 날 바꾸기(수업 중에 다른 날 시간표로 쓰기) — js/flag-student.js JMFlagDay ─────
  function moved() { return !!(G.JMFlagDay && G.JMFlagDay.get()); }
  function dateBar(at, dateTxt, r) {
    if (!G.JMFlagDay) return '<span>' + esc(dateTxt) + ' · ' + esc(r) + '</span>';
    var mv = moved(), real = G.JMFlagDay.real();
    return '<span class="ftd-date' + (mv ? ' ftd-moved' : '') + '" role="group" aria-label="보는 날 바꾸기">' +
      '<button type="button" class="ftd-darr" data-ftd="day-prev" aria-label="앞 날(학교 가는 날)">◀</button>' +
      '<label class="ftd-dtxt"><span>' + esc(dateTxt) + '</span><input type="date" class="ftd-dpick" value="' + ymd(at) + '" aria-label="날짜 고르기"></label>' +
      '<button type="button" class="ftd-darr" data-ftd="day-next" aria-label="다음 날(학교 가는 날)">▶</button>' +
      (mv ? '<button type="button" class="ftd-dtoday" data-ftd="day-today" aria-label="진짜 오늘로 돌아가기">오늘로</button>' : '') +
      '<span class="ftd-droom">' + esc(r) + '</span></span>' +
      (mv ? '<em class="ftd-dnote">오늘은 ' + (real.getMonth() + 1) + '/' + real.getDate() + '</em>' : '');
  }
  function stepDay(n) { // 학교 가는 날(월~금)만 건너뛰어요
    var d = nowD(), x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    do { x.setDate(x.getDate() + n); } while (x.getDay() === 0 || x.getDay() === 6);
    return x;
  }
  function goDay(x) { if (!G.JMFlagDay) return; G.JMFlagDay.set(x ? ymd(x) : ''); st.offEdit = false; render(); }

  function label(r, no) { return KT().label(r, no); } // 손님 화면이면 「친구」
  function charH(r, no) { var fs = FS(), f = F(); return fs && fs.charHtml ? fs.charHtml(r, no) : (f && f.charSvg ? f.charSvg(no) : ''); }
  function isAway(r, no) { var f = F(), a = f && f.KEYS ? rd(f.KEYS.away) : null; return !!(a && a[r] && a[r][no] === ymd(nowD())); }
  function isOff(r, no) { var o = rd(K_OFF); return !!(o && o[r] && o[r][no] === ymd(nowD())); }
  function setOff(r, no, on) {
    var o = rd(K_OFF) || {}, rs = o[r] || {}, today = ymd(nowD());
    Object.keys(rs).forEach(function (k) { if (rs[k] !== today) delete rs[k]; }); // 지난 날짜는 정리해요
    if (on) rs[no] = today; else delete rs[no];
    if (Object.keys(rs).length) o[r] = rs; else delete o[r];
    wr(K_OFF, Object.keys(o).length ? o : null);
  }
  function guest() { return KT().view().guest; }

  var root = null, onKey = null, st = null, holdT = 0, mode = 'now'; // mode: 지금 교시(js/flag-start.js) | 1~6교시 모두 — 마지막에 본 것을 기억해요(새로 열면 이 시간부터)

  function RT() { return G.JMFlagRoutine || null; }
  function chip(r, no, p, opt) {
    var aw = isAway(r, no), nm = label(r, no), sub = G.JMFlagDayTT.subject(r, no, p);
    if (st.ed) return '<button type="button" class="ftd-chip fst-e" data-ftd="stu-' + no + '-' + p + '" aria-label="' + esc(nm) + ' ' + p + '교시 ' + esc(sub || '과목 없음') + ', 누르면 고쳐요"><span class="ftd-ch">' + charH(r, no) + '</span>' + (guest() ? '' : '<span class="ftd-nm">' + esc(nm) + '</span>') + (sub ? G.JMFlagDayTT.icon(sub) : '') + '</button>';
    return '<button type="button" class="ftd-chip' + (aw && opt.now ? ' ftd-away' : '') + (opt.now && !aw ? ' ftd-bob' : '') + '" data-ftd="stu-' + no + '-' + p + '" style="--i:' + no + '" aria-label="' +
      esc(nm) + (sub ? ', ' + esc(sub) : '') + (aw && opt.now ? ', 지금 우리 반에 있어요' : '') + ', 누르면 화면이 열려요">' +
      '<span class="ftd-ch">' + charH(r, no) + '</span>' + (guest() ? '' : '<span class="ftd-nm">' + esc(nm) + '</span>') + (sub ? G.JMFlagDayTT.icon(sub) : '') + progH(r, no, p) + '</button>';
  }
  function progH(r, no, p) { // 그 교시 공부를 몇 단계 했나: 동그라미가 하나씩 차고, 다 하면 별
    var q = G.JMFlagStart.prog(r, no, p), h = ''; if (q.c >= q.n) return '<span class="ftd-pg ftd-full" role="img" aria-label="공부를 다 했어요">★</span>';
    for (var i = 0; i < q.n; i++) h += '<i' + (i < q.c ? ' class="ftd-on"' : '') + '></i>'; return '<span class="ftd-pg" role="img" aria-label="' + q.n + '개 중 ' + q.c + '개 했어요">' + h + '</span>';
  }

  // ───── 우리 교실 마음 ─────
  function moodsHtml(r, n, offs) { // 표정만(누구 것인지 쓰지 않고, 늘 같은 차례로 섞어 놓아요)
    var rt = RT(); if (!rt || guest() || KT().view().nomood) return '';
    var l = [], left = 0;
    for (var no = 1; no <= n; no++) { if (offs.indexOf(no) >= 0) continue; var m = rt.mood(r, no); if (m) l.push(m); else left++; }
    var h = l.sort().map(function (m) { return '<span class="fbd-face" role="img" aria-label="' + rt.moodName(m) + '">' + rt.face(m) + '</span>'; }).join('');
    for (var i = 0; i < left; i++) h += '<span class="fbd-face fbd-nof"></span>';
    return '<button type="button" class="ftd-moods" data-ftd="moods" aria-label="우리 교실 마음 모아 보기"><b>우리 교실 마음</b><span>' + h + '</span><i aria-hidden="true">›</i></button>';
  }
  function all(n, offs) { var a = []; for (var i = 1; i <= n; i++) if (offs.indexOf(i) < 0) a.push(i); return a; }

  function render() {
    if (!root || !st) return;
    var f = F(), r = f && f.room(); if (!r) { close(); return; }
    var n = f.count(r), at = nowD(), dow = at.getDay(), school = dow >= 1 && dow <= 5, pr = {};
    var rowsH = '', anyToday = 0, offs = [];
    for (var no = 1; no <= n; no++) {
      if (school && isOff(r, no)) offs.push(no);
      pr[no] = KT().periodOf(r, no, at); // 학년마다 종이 달라서 친구마다 따로
    }
    for (var p = 1, pN = G.JMBellSet && G.JMBellSet.maxPeriod ? G.JMBellSet.maxPeriod() : 6; p <= pN; p++) {
      var list = [];
      if (school) for (var k = 1; k <= n; k++) { if (offs.indexOf(k) >= 0) continue; if (KT().visitsOn(r, k, at).indexOf(p) >= 0) list.push(k); }
      anyToday += list.length;
      var who = list.length ? list : [0]; if (!list.length) pr[0] = KT().periodOf(r, 0, at); // 오는 친구가 없는 줄은 교실 종으로
      var isNow = who.some(function (x) { return pr[x].cur === p; }), isNext = !isNow && who.some(function (x) { return pr[x].next === p; });
      rowsH += '<div class="ftd-row' + (isNow ? ' ftd-now' : '') + (isNext ? ' ftd-next' : '') + (list.length ? '' : ' ftd-empty') + '" role="group" aria-label="' + p + '교시' + (isNow ? ', 지금' : (isNext ? ', 다음' : '')) + ', 오는 친구 ' + list.length + '명">' +
        '<div class="ftd-ph">' + (st.ed && school ? '<button type="button" class="ftd-phe" data-ftd="fse-c-' + p + '" aria-label="' + p + '교시에 오는 친구 고치기"><b>' + p + '교시</b>' + KT().PEN + '</button>' : '<button type="button" class="ftd-pgo" data-ftd="go-' + p + '" aria-label="' + p + '교시 공부 보기"><b>' + p + '교시</b><i aria-hidden="true">›</i></button>') + (isNow ? '<i class="ftd-ptag">지금</i>' : (isNext ? '<i class="ftd-ptag ftd-ptag-next">다음</i>' : '')) + '</div>' + (list.length && G.JMFlagStart.prog(r, list[0], p).h ? '<span class="ftd-tgh">' + esc(G.JMFlagStart.prog(r, list[0], p).h) + '</span>' : '') +
        '<div class="ftd-chips' + (list.length > 2 ? ' ftd-c2' : '') + (list.length > 6 ? ' ftd-c3' : '') + '">' + (list.length ? list.map(function (x) { return chip(r, x, p, { now: pr[x].cur === p }); }).join('') : '<span class="ftd-none">오는 친구 없어요</span>') + '</div></div>';
    }
    var dateTxt = (at.getMonth() + 1) + '월 ' + at.getDate() + '일 ' + DAYS[dow] + '요일';
    var body;
    var whoH = '<span class="ftd-who fbd" role="group" aria-label="친구 화면 열기">' + all(n, []).map(function (x) { return '<button type="button" class="fbd-w" data-ftd="stu-' + x + '" aria-label="' + esc(label(r, x)) + ' 화면 열기">' + charH(r, x) + '</button>'; }).join('') + '</span>';
    var slotsH = '<section class="fbd-mine ftd-slots fbd' + (st.ed ? ' fbd-edit' : '') + '" aria-label="우리 교실 칸"><h3>우리 교실 칸' + (st.ed ? '<small>누르면 바꿔요</small>' : '') + '</h3>' + G.JMFlagSlots.html({ r: r, no: 0, n: G.JMFlagSlots.N, sub: '', ed: st.ed, del: 1, attr: 'data-ftd' }) + '</section>';
    var vw = school && !st.offEdit ? G.JMFlagStart.view(r) : null, now1 = vw && mode === 'now'; // 탭 두 개: 지금 교시(고른 교시 하나) | 1~6교시 모두
    if (now1) body = G.JMFlagStart.html(r, vw, st.ed, slotsH);
    else if (st.offEdit) {
      var eh = '';
      for (var q = 1; q <= n; q++) {
        var off = isOff(r, q);
        eh += '<button type="button" class="ftd-offbtn' + (off ? ' ftd-on' : '') + '" data-ftd="off-' + q + '" aria-pressed="' + off + '" aria-label="' + esc(label(r, q)) + (off ? ', 오늘 안 와요. 누르면 와요로 바꿔요' : ', 와요. 누르면 오늘 안 와요로 바꿔요') + '">' +
          '<span class="ftd-ch">' + charH(r, q) + '</span><span class="ftd-nm">' + esc(label(r, q)) + '</span><span class="ftd-offstate">' + (off ? '오늘 안 와요' : '와요') + '</span></button>';
      }
      body = '<section class="ftd-card ftd-offcard" aria-label="오늘 안 오는 친구 정하기"><b class="ftd-sec">오늘 안 오는 친구를 눌러요</b>' +
        '<p class="ftd-hint">행사나 결석으로 오늘만 빠지는 친구예요. 내일이 되면 저절로 돌아와요. 주간 시간표는 그대로예요.</p>' +
        '<div class="ftd-offgrid">' + eh + '</div>' +
        '<div class="ftd-btns"><button type="button" class="ftd-btn ftd-btn-main" data-ftd="off-done" data-focus>다 했어요</button></div></section>';
    } else if (!school) {
      body = '<div class="ftd-nowgrid ftd-restgrid"><section class="ftd-card ftd-rest"><b>' + (moved() ? '이날은' : '오늘은') + ' 쉬는 날이에요</b><p>친구를 누르면 그 친구 화면이 열려요.</p>' + whoH +
        (G.JMFlagDay ? '<div class="ftd-btns"><button type="button" class="ftd-btn ftd-btn-main" data-ftd="day-mon" data-focus>' + (dow === 6 ? '다음 월요일' : '내일 월요일') + ' 시간표로 보기</button>' +
          (dow === 0 || dow === 6 ? '<button type="button" class="ftd-btn" data-ftd="day-fri">지난 금요일 보기</button>' : '') + '</div>' : '') + '</section>' + slotsH + '</div>';
    } else {
      body = '<div class="ftd-two"><section class="ftd-card ftd-rows" aria-label="오늘 교시별로 오는 친구"><h3>' + (moved() ? '이날' : '오늘') + ' 누가 와요' + whoH + '</h3><div class="ftd-path">' + rowsH + '</div>' + moodsHtml(r, n, offs) + '</section>' + slotsH + '</div>';
    }
    var offH = !st.offEdit && school && offs.length && !guest()
      ? '<p class="ftd-offline">' + (moved() ? '이날' : '오늘') + ' 안 와요: ' + offs.map(function (x) { return esc(label(r, x)); }).join(', ') + '</p>' : '';

    root.innerHTML =
      '<div class="ftd-top">' + KT().backBtn('data-ftd="back"') +
        '<div class="ftd-title"><b>오늘 우리 교실</b>' + dateBar(at, dateTxt, r) + '</div>' +
        '<div class="ftd-sp fbd">' + (vw ? '<div class="fbd-seg ftd-seg" role="group" aria-label="무엇을 볼까요">' + [['now', !vw.live ? '교시마다' : vw.l[0].soon ? '다음 시간' : '지금 교시'], ['day', '1~' + pN + '교시 모두']].map(function (x) { return '<button type="button" class="fbd-gb' + ((now1 ? 'now' : 'day') === x[0] ? ' fbd-on' : '') + '" data-ftd="view-' + x[0] + '" aria-pressed="' + ((now1 ? 'now' : 'day') === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' : '') + (st.flash ? '<span class="ftd-flash" role="status">✓ ' + esc(st.flash) + '</span>' : '') + '</div>' +
        (!st.offEdit && !st.ed && G.JMFlagLesson ? '<button type="button" class="ftd-alt ftd-main" data-ftd="lesson" aria-label="활동 모음 열기">활동 모음</button>' : '') +
        '<span class="fbd">' + (st.offEdit ? '' : KT().editBtn(st.ed, 'data-ftd')) + G.JMFlagTeacher.btn(r) + '</span>' +
        KT().homeBtn('data-ftd="close"') +
      '</div>' +
      body + offH;
    st.flash = '';
    var foc = root.querySelector('[data-focus]');
    if (foc) try { foc.focus({ preventScroll: true }); } catch (e) {}
  }

  function act(k) {
    var f = F(), r = f && f.room(), m;
    if (!st || !r) return;
    if (k === 'back') { if (st.offEdit && st.back) { var bk = st.back; close(); bk(); } else if (st.offEdit || st.ed) { st.offEdit = st.ed = false; render(); } else { KT().lock(); close(); } return; } // 고치는 중이면 고치기만 끝, 아니면 상황판으로
    if (k === 'close') { KT().lock(); close(); return; }
    if (k === 'view-now' || k === 'view-day') { mode = k.slice(5); render(); return; }
    if ((m = /^(per|go)-(\d+)$/.exec(k))) { G.JMFlagStart.pick(r, +m[2]); mode = 'now'; render(); return; }
    if ((m = /^grp-(\d+)-(\d)$/.exec(k))) { G.JMFlagStart.setGroup(r, +m[1], m[2] === '1'); render(); return; } // 친구마다 따로 / 다 같이
    if (k.slice(0, 4) === 'fst-') { G.JMFlagStart.act(k, { r: r, paint: render, leave: close, back: reopen }); return; }
    if (k.slice(0, 4) === 'fse-') { G.JMFlagStart.edit(k, { r: r, paint: render, leave: close, back: reEdit }); return; } // 보이는 자리에서 바로 고치기
    if (k === 'moods') { close(); G.JMFlagMood.open({ r: r, no: 0, back: reopen }); return; } // 우리 교실 마음 판(js/flag-mood.js)
    if (k === 'ed-off') { st.ed = false; render(); return; }
    if (st.ed && /^slotx?-/.test(k)) { KT().unlock(); G.JMFlagSlots.tapEd({ r: r, no: 0, done: render }, k); return; }
    if ((m = /^slot-(\d+)$/.exec(k))) {
      close(); G.JMFlagSlots.run({ r: r, no: 0, i: +m[1], back: reopen }); return;
    }
    if (k === 'lesson' && G.JMFlagLesson) { close(); G.JMFlagLesson.open({ back: reopen }); return; } // 활동 모음(js/flag-lesson.js), 닫으면 이 화면으로
    if (k === 'day-prev') { goDay(stepDay(-1)); return; }
    if (k === 'day-next' || k === 'day-mon') { goDay(stepDay(1)); return; }
    if (k === 'day-fri') { goDay(stepDay(-1)); return; }
    if (k === 'day-today') { goDay(null); return; }
    if (k === 'off-done') { act('back'); return; }
    if ((m = /^off-(\d+)$/.exec(k))) { var no0 = +m[1]; setOff(r, no0, !isOff(r, no0)); render(); return; }
    if ((m = /^stu-(\d+)(?:-(\d+))?$/.exec(k))) { // 교시 칸의 친구를 누르면 그 교시 공부가 맨 위에 보여요
      var no = +m[1], ed = st.ed; close(); G.JMFlagStart.focus(r, no, +m[2] || 0);
      if (ed) { G.JMFlagHub.open(r, no, 'edit', reEdit); return; }
      if (FS() && FS().tap) FS().tap(r, no);
      return;
    }
  }
  function holdDone(k) { // 「선생님」(js/flag-teacher.js 서랍)
    var r = F().room(); if (k.slice(0, 4) === 'fst-') { G.JMFlagStart.act(k, { r: r, paint: render, leave: close, back: reopen, held: true }); return; } // 함께 쓰는 판을 덮는 보상은 선생님이 열어 줘요
    KT().unlock(); st.ed = k === 'edit';
    render();
    if (k === 'teacher') G.JMFlagTeacher.open({ r: r, no: 0, leave: close, back: reopen, paint: render, slots: function () { st.ed = true; render(); } });
  }

  // 꾹 누르기: 누르는 동안 단추 안이 차오르고(1초), 다 차면 열려요. 짧게 누르면 안내 글만 보여요
  var holdEl = null, held = false;
  function cancelHold() { if (holdT) { clearTimeout(holdT); holdT = 0; } if (holdEl) holdEl.classList.remove('ftd-holding'); holdEl = null; }
  function onDown(e) {
    var b = e.target.closest && e.target.closest('[data-hold]'); held = false; if (!b || KT().unlocked()) return;
    cancelHold(); held = false; holdEl = b; b.classList.add('ftd-holding');
    var k = b.getAttribute('data-hold');
    holdT = setTimeout(function () { holdT = 0; held = true; if (holdEl) holdEl.classList.remove('ftd-holding'); holdEl = null; chime(); holdDone(k); }, HOLD);
  }

  function reopen() { if (G.JMFlagToday) G.JMFlagToday.open(); }
  function reEdit() { if (G.JMFlagToday) G.JMFlagToday.open({ ed: KT().unlocked() }); } // 고치다가 다른 화면에 다녀오면 이어서 고쳐요

  function close() {
    cancelHold();
    if (root) { root.remove(); root = null; }
    if (onKey) { D.removeEventListener('keydown', onKey, true); onKey = null; }
    st = null;
  }

  function open(opts) {
    var f = F(), r = f && f.room();
    if (!f || !r || !f.count(r)) return false;
    opts = opts || {};
    close();
    try { if (B().closeModal && B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
    if (opts.view) mode = opts.view;
    st = { offEdit: !!opts.off, back: opts.off && typeof opts.back === 'function' ? opts.back : null, ed: !!opts.ed, flash: opts.flash || '' };
    G.JMFlagDayTT.refresh();
    root = D.createElement('div');
    root.className = 'ftd-wrap';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', '오늘 우리 교실');
    root.addEventListener('click', function (e) {
      if (!st) return;
      var h = e.target.closest && e.target.closest('[data-hold]');
      if (h) {
        if (held) { held = false; return; }
        if (KT().unlocked()) { chime(); holdDone(h.getAttribute('data-hold')); } else KT().toast(h.getAttribute('data-msg') || '선생님 단추예요. 꾹(1초 넘게) 눌러야 열려요');
        return;
      }
      var dl = e.target.closest && e.target.closest('.ftd-dtxt');
      if (dl) { var di = dl.querySelector('.ftd-dpick'); if (di && di.showPicker && e.target !== di) { e.preventDefault(); try { di.showPicker(); } catch (x) {} } return; }
      var b = e.target.closest && e.target.closest('[data-ftd]');
      if (!b) return;
      chime(); act(b.getAttribute('data-ftd'));
    });
    root.addEventListener('change', function (e) { // 날짜 고르기(달력)
      var di = e.target.closest && e.target.closest('.ftd-dpick'); if (!di || !st) return;
      var v = di.value; if (!/^\d{4}-\d\d-\d\d$/.test(v)) return;
      goDay(new Date(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10)));
    });
    root.addEventListener('pointerdown', onDown);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { root.addEventListener(ev, function (e) { if (ev !== 'pointerleave' || e.target === root) cancelHold(); }); });
    root.addEventListener('keydown', function (e) { // 키보드: 꾹 단추는 Enter 를 길게 대신 두 번 누르지 않고 바로 열어요
      var b = e.target.closest && e.target.closest('[data-hold]');
      if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); holdDone(b.getAttribute('data-hold')); }
    });
    (D.getElementById('ui') || D.body).appendChild(root);
    onKey = function (e) { if (e.key === 'Escape' && !D.querySelector('.fbd-ov')) { e.stopPropagation(); act('back'); } };
    D.addEventListener('keydown', onKey, true);
    render(); KT().hush();
    var first = root.querySelector('.fst-turn, .ftd-chip') || root.querySelector('[data-ftd="lesson"]') || root.querySelector('button');
    if (first) try { first.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }

  G.addEventListener('jm-bell-set', function () { if (root && st) { st.flash = '시정표를 저장했어요'; render(); } });

  ['jm-flag-tt', 'jm-flag-start'].forEach(function (ev) { G.addEventListener(ev, function () { if (root && st && !st.offEdit && !holdT) render(); }); });

  // ───── 시간이 흐르면: 1분마다 다시 그리고, 5분 전에 한 번 알려요 ─────
  var lastMin = '', told = {};
  function vacation(d) {
    var y = ymd(d), l = (G.WEATHER_CONFIG && G.WEATHER_CONFIG.pollPlan && G.WEATHER_CONFIG.pollPlan.offDays) || [];
    return l.some(function (x) { return y >= x[0] && y <= x[1]; });
  }
  function tick() {
    var f = F(), r = f && f.room(); if (!r || !KT()) return;
    var d = KT().realNow(), key = ymd(d) + ' ' + d.getHours() + ':' + d.getMinutes();
    if (key === lastMin) return; lastMin = key;
    if (root && st && st.ed && !KT().unlocked() && !D.querySelector('.fbd-ov')) st.ed = false; // 3분 동안 안 고치면 저절로 끝나요
    if (root && st && !st.offEdit && !holdT) render();
    if (moved() || d.getDay() < 1 || d.getDay() > 5 || vacation(d)) return;
    var go = 0, come = 0;
    for (var no = 1; no <= f.count(r); no++) {
      if (isOff(r, no)) continue;
      var s = KT().stateOf(r, no, d); if (s.k !== 'go' && s.k !== 'soon') continue;
      var id = ymd(d) + no + s.k + s.stay.s; if (told[id]) continue; told[id] = 1;
      if (s.k === 'go') go++; else come++;
    }
    if (!go && !come) return;
    KT().chime(); if (go && !KT().view().calm) KT().say('곧 우리 반으로 갈 시간이에요');
    if (!root) KT().toast((go ? '곧 가요 <b>' + go + '명</b>' : '') + (go && come ? ' · ' : '') + (come ? '곧 와요 <b>' + come + '명</b>' : ''), function () { G.JMFlagToday.open(); });
  }
  setInterval(tick, 5000);

  G.JMFlagToday = { open: open, close: close, setOff: setOff };
})(window);
