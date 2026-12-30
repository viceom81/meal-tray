/*
 * panels.js — 「정문 관리자」 앱의 「전광판」 · 「통계」 화면과 홈의 요약 카드.
 * ------------------------------------------------------------------------------------------------
 * 서버: 기존 메시지함 웹 앱(Code.gs) 하나. 로그인 열쇠(atk)는 shim.js(JMAdminAuth.api)가 본문에만 실어 보내요. PIN 은 여기서 다루지 않아요.
 *   전광판 소식(보드가 읽는 「안내」 시트): adminList(전체 목록) · add · update · delete — 필드·길이는 서버(validate_)와 같아요(문구 300자, 제목 100자).
 *     보드는 학생 화면에 「표시=Y 이고 기간 안인 줄의 학생문구」를 흘려요. 이 앱의 「문구」 한 칸이 학생문구(대상이 교사면 교사문구)예요.
 *   통계(읽기 전용, 숫자 합계만): msgAdminStats {days:1|7|30, date?:'2026-12-24'(그날 하루)}. 이름·반·번호 단위 기록은 서버가 내보내지 않아요(반 이름은 반별 합계로만).
 * 이 화면은 서버 글을 HTML 로 넣을 때 모두 esc() 를 거쳐요. 올라온 프로그램 같은 것은 실행하지 않아요.
 * 새 서버로 올리기 전(옛 서버)에는 두 동작을 몰라요 → 「서버를 새 판으로 올리면 쓸 수 있어요」 안내만 보여요(자동으로 다시 묻지 않아요: 옛 서버는 열쇠 없는 요청을 PIN 오답으로 세요).
 */
(function (g) {
  'use strict';
  var X = g.JMAdminApp; if (!X) return;
  var E = X.ext, A = E.A, $ = E.$, esc = E.esc, S = X.state;
  var MAXT = 300, MAXTITLE = 100;
  var WD = '일월화수목금토';
  var FEAT = { detail: '날씨 자세히', hours: '시간대별', outfit: '옷차림', dust: '미세먼지', meal: '급식', timetable: '시간표', calendar: '달력', daily: '하루 일과', worksheet: '학습지', stats: '통계 보기', classplate: '반 이름표', settings: '설정', credits: '크레딧', bar: '아래 메뉴', other: '그 밖' };
  var OLD_MSG = '서버를 새 판으로 올리면 쓸 수 있어요. (선생님이 서버 배포를 해야 해요)';

  /* ───── 날짜 도우미(YYYYMMDD 문자열) ───── */
  function pd(y) { return new Date(+y.slice(0, 4), +y.slice(4, 6) - 1, +y.slice(6, 8)); }
  function ymd(d) { return d.getFullYear() + E.pad(d.getMonth() + 1) + E.pad(d.getDate()); }
  function dash(y) { return /^\d{8}$/.test(y || '') ? y.slice(0, 4) + '-' + y.slice(4, 6) + '-' + y.slice(6, 8) : ''; }
  function undash(v) { return String(v || '').replace(/-/g, ''); }
  function md(y) { var d = pd(y); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function today() { return ymd(new Date()); }
  function plus(y, n) { var d = pd(y); d.setDate(d.getDate() + n); return ymd(d); }
  function diff(a, b) { return Math.round((pd(b) - pd(a)) / 86400000); }
  function codeOld(e) { var c = e && e.code; return c === 'pin' || c === 'nopin' || c === 'action'; }

  /* ───── 전광판 미리보기(보드 .led 의 색·글자 느낌, 가볍게) ───── */
  function ledLine(text, start) { // 보드 notices.js studentLine 과 같은 말투(오늘 · 내일 · 며칠 뒤)
    var d = /^\d{8}$/.test(start || '') ? diff(today(), start) : 0;
    if (d <= 0 || /^(오늘|이번 ?주)/.test(text)) return text;
    if (d === 1) return /^내일/.test(text) ? text : '내일 ' + text;
    var m = pd(start);
    return (m.getMonth() + 1) + '월 ' + m.getDate() + '일 ' + WD.charAt(m.getDay()) + '요일 ' + text;
  }
  var pvSig = '';
  function setPreview(entries, label, emptyText) {
    var lab = $('tkPvLab'); if (lab && lab.textContent !== label) lab.textContent = label;
    var tr = $('tkPvTrack'), win = $('tkPvWin'); if (!tr) return;
    var sig = JSON.stringify([entries, emptyText]); if (sig === pvSig) return; pvSig = sig;
    if (!entries.length) { tr.style.animation = 'none'; tr.innerHTML = '<span class="tkpv-item dim">' + esc(emptyText) + '</span>'; win.setAttribute('aria-label', emptyText); return; }
    var one = entries.map(function (it) { return '<span class="tkpv-item' + (it.teacher ? ' t' : '') + '">' + (it.teacher ? '<b class="tkpv-tt">교사</b>' : '') + esc(it.text) + '</span><span class="tkpv-dot"></span>'; }).join('');
    var chars = entries.reduce(function (n, it) { return n + it.text.length + 6; }, 0), rep = Math.max(1, Math.ceil(36 / chars)), half = new Array(rep + 1).join(one);
    tr.innerHTML = half + half; // 두 번 이어 붙여 끊김 없이 흘러요(보드와 같은 방식)
    tr.style.animation = ''; tr.style.animationDuration = Math.max(14, Math.round(chars * rep * 0.3)) + 's';
    win.setAttribute('aria-label', '전광판 미리보기: ' + entries.map(function (it) { return (it.teacher ? '교사 ' : '') + it.text; }).join(', '));
  }

  /* ═══════════════ 전광판(정문소식) ═══════════════ */
  var T = { items: [], loaded: false, loading: false, err: '', old: false, tried: false, at: 0, filter: 'show', sel: null, orig: null, f: null, busy: false, key: '', max: { title: MAXTITLE, text: MAXT } };

  function norm(o) {
    return { id: String(o.id), start: String(o.start || ''), end: String(o.end || o.start || ''), title: String(o.title || ''), student: String(o.student || ''), teacher: String(o.teacher || ''),
      target: /^(student|teacher|both)$/.test(o.target) ? o.target : 'student', course: Array.isArray(o.course) ? (o.course[0] || '전체') : String(o.course || '전체'), kind: String(o.kind || '월간'),
      place: String(o.place || ''), dept: String(o.dept || ''), show: o.show === 'N' ? 'N' : 'Y' };
  }
  function itText(it) { return it.target === 'teacher' ? (it.teacher || it.title) : (it.student || it.title || it.teacher); }
  function isLive(it) { return it.show === 'Y' && it.end >= today(); }
  function isPast(it) { return it.end < today(); }
  function visibleItems() { return T.items.filter(function (it) { return it.show === 'Y' && it.end >= today() && it.start <= plus(today(), 40); }).sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : (a.end < b.end ? -1 : 1); }); }
  function tkLoad(manual) {
    if (!A.loggedIn() || T.loading) return Promise.resolve();
    T.loading = true; T.tried = true; if (!T.loaded) paintTk();
    return A.api({ action: 'adminList' }).then(function (j) {
      T.items = (j.items || []).map(norm); T.loaded = true; T.err = ''; T.old = false; T.at = Date.now(); if (j.max) T.max = { title: +j.max.title || MAXTITLE, text: +j.max.text || MAXT };
    }, function (e) {
      if (e && e.code === 'auth') { E.fail(e); return; }
      T.old = codeOld(e); T.err = T.old ? OLD_MSG : A.friendly(e);
    }).then(function () { T.loading = false; paintTk(); E.renderHome(); });
  }
  var FILT = [['show', '보이는 것'], ['hide', '숨김'], ['past', '지난 것'], ['all', '전체']];
  function inFilter(it, f) { return f === 'all' ? true : f === 'hide' ? it.show === 'N' : f === 'past' ? it.show === 'Y' && isPast(it) : isLive(it); }
  function paintTk() {
    if ($('v-tk').hidden && !T.loading && S.view !== 'tk') { /* 숨은 화면도 상태는 맞춰 둬요 */ }
    var cnt = {}; FILT.forEach(function (f) { cnt[f[0]] = T.items.filter(function (it) { return inFilter(it, f[0]); }).length; });
    var ch = FILT.map(function (f) { return '<button type="button" role="tab" class="chip' + (T.filter === f[0] ? ' on' : '') + '" aria-selected="' + (T.filter === f[0]) + '" data-act="tkFilter" data-f="' + f[0] + '">' + f[1] + (cnt[f[0]] ? ' <i>' + cnt[f[0]] + '</i>' : '') + '</button>'; }).join('');
    var chEl = $('tkChips'); if (chEl._h !== ch) { chEl._h = ch; chEl.innerHTML = ch; }
    var rows = T.items.filter(function (it) { return inFilter(it, T.filter); });
    rows.sort(function (a, b) { return T.filter === 'past' ? (a.end < b.end ? 1 : -1) : (a.start < b.start ? -1 : a.start > b.start ? 1 : (a.end < b.end ? -1 : 1)); });
    var h;
    if (!T.loaded) h = '<div class="empty">' + (T.err ? esc(T.err) + (T.old ? '<br><button type="button" class="btn sm" data-act="tkRetry" style="margin-top:10px">다시 확인</button>' : '<br><button type="button" class="btn sm" data-act="tkRetry" style="margin-top:10px">다시 불러오기</button>') : '불러오는 중…') + '</div>';
    else if (!rows.length) h = '<div class="empty">' + (T.filter === 'show' ? '지금 전광판에 흐르는 소식이 없어요.<br>「새 소식」으로 하나 써 볼까요?' : '여기에는 소식이 없어요.') + '</div>';
    else h = rows.map(itemHtml).join('');
    h += '<div class="pad-b"></div>';
    var l = $('tkList'); if (l._h !== h) { var top = l.scrollTop; l._h = h; l.innerHTML = h; l.scrollTop = top; }
    paintEdit(); $('tkWrap').setAttribute('data-pane', T.sel ? 'detail' : 'list'); paintPv();
  }
  var TGN = { student: '학생', both: '모두', teacher: '교사' };
  function itemHtml(it) {
    var tags = '<i class="tag">' + TGN[it.target] + '</i>' + (it.show === 'N' ? '<i class="tag off">숨김</i>' : '') + (isPast(it) ? '<i class="tag off">지난 소식</i>' : '') + (it.start > today() ? '<i class="tag">곧 시작</i>' : '');
    return '<button type="button" class="mi tk-i' + (it.show === 'N' || isPast(it) ? ' off' : '') + (T.sel === it.id ? ' sel' : '') + '" role="listitem" data-act="tkOpen" data-id="' + esc(it.id) + '"><b>' + esc(itText(it)) + '</b><span class="t">' + esc(md(it.start) + (it.end !== it.start ? '~' + md(it.end) : '')) + '</span><span class="s">' + tags + '</span></button>';
  }
  function paintPv() {
    var f = T.f;
    if (T.sel && f && f.text.trim()) {
      setPreview([{ text: ledLine(f.text.trim(), undash(f.start)), teacher: f.target === 'teacher' }], '저장 전 미리보기 · 이렇게 흘러요', '');
    } else {
      var v = visibleItems(), ent = v.map(function (it) { return { text: ledLine(itText(it), it.start), teacher: it.target === 'teacher' }; });
      setPreview(ent, T.loaded ? '지금 전광판에 흐르는 소식 ' + ent.length + '개 (노란 글: 학생 · 하늘색: 교사용)' : '전광판 미리보기', T.loaded ? '흐를 소식이 없어요' : (T.err ? '소식을 불러오지 못했어요' : '불러오는 중…'));
    }
  }

  /* ── 편집 칸 ── */
  function newForm() { var t = today(); return { text: '', start: dash(t), end: dash(t), target: 'student', show: true }; }
  function formFrom(it) { return { text: itText(it), start: dash(it.start), end: dash(it.end), target: it.target, show: it.show === 'Y' }; }
  function editHtml() {
    var f = T.f, ex = !!T.orig, n = f.text.length;
    return '<div class="dhead"><button type="button" class="btn sm back" data-act="tkBack" aria-label="목록으로">‹ 목록</button><b class="dwho">' + (ex ? '소식 고치기' : '새 소식 쓰기') + '</b></div>' +
      '<div class="tkbody">' +
      '<label class="fl" for="tkText">전광판에 흐를 문구 <small id="tkCnt" class="' + (n > T.max.text ? 'over' : '') + '">' + n + ' / ' + T.max.text + '</small></label>' +
      '<textarea id="tkText" rows="3" maxlength="' + T.max.text + '" placeholder="예: 내일은 현장체험학습을 가요. 도시락을 챙겨요" aria-describedby="tkHint"></textarea>' +
      '<p class="tk-hint" id="tkHint">쉬운 말로 한두 문장이 좋아요. 위 띠에서 흐르는 모습을 미리 봐요.</p>' +
      '<div class="fl" id="tkWho">누구에게 보일까요?</div><div class="seg" role="group" aria-labelledby="tkWho">' + [['student', '학생'], ['both', '모두'], ['teacher', '교사']].map(function (o) { return '<button type="button" data-act="tkSeg" data-t="' + o[0] + '" class="' + (f.target === o[0] ? 'on' : '') + '" aria-pressed="' + (f.target === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
      '<p class="tk-hint">' + (f.target === 'teacher' ? '교사용 보기에서만 보여요. 학생 화면에는 나오지 않아요.' : '학생 화면 전광판에 흘러요.') + '</p>' +
      '<div class="tk-dates"><label class="fl" for="tkS">시작하는 날<input type="date" id="tkS" value="' + esc(f.start) + '"></label><label class="fl" for="tkE">끝나는 날<input type="date" id="tkE" value="' + esc(f.end) + '"></label></div>' +
      '<div class="chips tk-quick" role="group" aria-label="기간 빠르게 고르기"><button type="button" class="chip" data-act="tkRange" data-n="0">오늘만</button><button type="button" class="chip" data-act="tkRange" data-n="2">3일</button><button type="button" class="chip" data-act="tkRange" data-n="6">1주일</button></div>' +
      '<button type="button" class="tk-sw' + (f.show ? ' on' : '') + '" role="switch" aria-checked="' + f.show + '" data-act="tkSw"><span class="bx" aria-hidden="true"></span><span>전광판에 보이기<small>' + (f.show ? '켜져 있어요. 끄면 지우지 않고 숨겨요.' : '꺼져 있어요(숨김). 보드에는 나오지 않아요.') + '</small></span></button>' +
      '</div>' +
      '<div class="tkdock"><div class="note" id="tkNote" role="status" aria-live="polite"></div><div class="tkacts">' + (ex ? '<button type="button" class="btn danger" data-act="tkDel">🗑 지우기</button>' : '') + '<button type="button" class="btn" data-act="tkBack">취소</button><button type="button" class="btn main" data-act="tkSave">저장하기</button></div></div>';
  }
  function paintEdit() {
    var box = $('tkEdit'); if (!box) return;
    if (!T.sel) {
      if (T.key !== 'none') { T.key = 'none'; box.innerHTML = '<div class="nodetail"><img src="../img/mascot/mascot_idle.png" alt="">왼쪽에서 소식을 고르거나<br>「새 소식」을 눌러요.</div>'; }
      return;
    }
    var k = T.key;
    if (k !== 'edit:' + T.sel + ':' + T.rv) { // 누른 항목이 바뀌었거나 칸을 다시 그려야 할 때만 새로 그려요(쓰던 글은 T.f 에 있어요)
      T.key = 'edit:' + T.sel + ':' + T.rv; box.innerHTML = editHtml(); var ta = $('tkText'); if (ta) ta.value = T.f.text;
    }
  }
  function redrawEdit() { T.rv = (T.rv || 0) + 1; paintEdit(); }
  function note(t, kind) { var n = $('tkNote'); if (n) { n.textContent = t || ''; n.className = 'note' + (kind ? ' ' + kind : ''); } }
  function openEdit(id, it) {
    T.sel = id; T.orig = it || null; T.f = it ? formFrom(it) : newForm(); T.key = ''; T.rv = 0; E.pushDetail(); T.opened = true; paintTk();
    if (!it) setTimeout(function () { var ta = $('tkText'); if (ta && !$('v-tk').hidden && matchMedia('(min-width: 700px)').matches) ta.focus(); }, 60);
  }
  function closeEdit() { T.sel = null; T.orig = null; T.f = null; T.key = ''; T.opened = false; paintTk(); }
  function check() { // 서버와 같은 규칙을 먼저 확인해요
    var f = T.f, text = f.text.trim();
    if (!text) return '문구를 써 주세요.';
    if (text.length > T.max.text) return '글이 너무 길어요(' + T.max.text + '자까지, 지금 ' + text.length + '자).';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.start)) return '시작하는 날을 골라 주세요.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.end)) return '끝나는 날을 골라 주세요.';
    if (f.end < f.start) return '끝나는 날이 시작하는 날보다 앞이에요.';
    return '';
  }
  function save(el) {
    if (T.busy) return; var bad = check(); if (bad) { note(bad, 'err'); return; }
    var f = T.f, o = T.orig, text = f.text.trim(), tg = f.target, row;
    var autoTitle = text.slice(0, /^[=+@]/.test(text) ? MAXTITLE - 1 : MAXTITLE);
    var title = autoTitle;
    if (o && o.title && o.title !== itText(o) && o.title !== o.student && o.title !== o.teacher) title = o.title; // 직접 지은 제목은 그대로
    row = { start: undash(f.start), end: undash(f.end), title: title, student: tg === 'teacher' ? '' : text, teacher: tg === 'teacher' ? text : (o ? o.teacher : ''), target: tg,
      course: o ? o.course : '전체', kind: o ? o.kind : '월간', place: o ? o.place : '', dept: o ? o.dept : '', show: f.show ? 'Y' : 'N' };
    if (o) row.id = o.id;
    T.busy = true; el.disabled = true; note('저장하는 중…');
    A.api({ action: o ? 'update' : 'add', row: row, by: '관리자 앱' }).then(function () { return tkLoad(true); }).then(function () {
      T.busy = false; closeEdit(); E.toast(o ? '고쳤어요' : '전광판에 올렸어요'); try { history.back(); } catch (e) {}
    }, function (e) {
      T.busy = false; if (el) el.disabled = false;
      if (e && e.code === 'auth') { E.fail(e); return; }
      note(codeOld(e) ? OLD_MSG : '저장하지 못했어요. ' + A.friendly(e), 'err');
    });
  }
  function del() {
    var o = T.orig; if (!o || T.busy) return;
    E.ask('「' + itText(o).slice(0, 30) + (itText(o).length > 30 ? '…' : '') + '」 소식을 지울까요? 시트에서도 지워져요. (잠깐 안 보이게만 하려면 「전광판에 보이기」를 꺼요)', function () {
      T.busy = true; note('지우는 중…');
      A.api({ action: 'delete', id: o.id }).then(function () { return tkLoad(true); }).then(function () { T.busy = false; closeEdit(); E.toast('지웠어요'); try { history.back(); } catch (e) {} },
        function (e) { T.busy = false; if (e && e.code === 'auth') { E.fail(e); return; } note(codeOld(e) ? OLD_MSG : '지우지 못했어요. ' + A.friendly(e), 'err'); });
    });
  }

  var ACT = E.ACT;
  ACT.tkFilter = function (el) { T.filter = el.getAttribute('data-f'); paintTk(); };
  ACT.tkNew = function () { openEdit('__new', null); };
  ACT.tkOpen = function (el) { var id = el.getAttribute('data-id'), it = T.items.filter(function (x) { return x.id === id; })[0]; if (it) openEdit(id, it); };
  ACT.tkBack = function () { if (T.sel) { var had = T.opened; closeEdit(); if (had) { try { history.back(); } catch (e) {} } } };
  ACT.tkSave = function (el) { save(el); };
  ACT.tkDel = function () { del(); };
  ACT.tkRetry = function () { T.old = false; tkLoad(true); };
  ACT.tkSeg = function (el) { if (!T.f) return; T.f.target = el.getAttribute('data-t'); redrawEdit(); paintPv(); };
  ACT.tkSw = function () { if (!T.f) return; T.f.show = !T.f.show; redrawEdit(); };
  ACT.tkRange = function (el) { if (!T.f || !T.f.start) return; var n = +el.getAttribute('data-n'); T.f.end = dash(plus(undash(T.f.start), n)); redrawEdit(); paintPv(); };
  document.addEventListener('input', function (e) {
    if (e.target.id !== 'tkText' || !T.f) return;
    T.f.text = e.target.value; var c = $('tkCnt'); if (c) { c.textContent = T.f.text.length + ' / ' + T.max.text; c.className = T.f.text.length > T.max.text ? 'over' : ''; }
    var n = $('tkNote'); if (n && n.className.indexOf('err') >= 0) note(''); paintPv();
  });
  document.addEventListener('change', function (e) {
    if (!T.f) return; var id = e.target.id;
    if (id === 'tkS') { T.f.start = e.target.value; if (T.f.end && T.f.end < T.f.start) T.f.end = T.f.start; redrawEdit(); paintPv(); }
    else if (id === 'tkE') { T.f.end = e.target.value; paintPv(); }
  });

  /* ═══════════════ 통계(읽기 전용) ═══════════════ */
  // ST.days = 1 | 7 | 30 | '2026-12-24'(하루 고르기, 2026-12-30)
  var ST = { days: 7, first: '', data: {}, at: {}, loading: {}, err: '', old: false, sort: 'time' };
  function isDay(v) { return /^20\d\d-\d\d-\d\d$/.test(String(v)); }
  function dayLab(v) { var y = undash(v), d = pd(y); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  /** 고른 날짜 다듬기: 오늘이면 1(「오늘」과 같게), 뒷날이거나 날짜가 아니면 0 */
  function asDays(v, now) { now = now || dash(today()); return !isDay(v) || v > now ? 0 : v === now ? 1 : v; }
  function dayBar() {
    var now = dash(today()), d = isDay(ST.days) ? ST.days : ST.days === 1 ? now : '';
    function arrow(n, off, t, label) { return '<button type="button" class="st-da" data-act="stDay" data-d="' + dash(plus(undash(d), n)) + '" aria-label="' + label + '"' + (off ? ' disabled' : '') + '>' + t + '</button>'; }
    return (d ? arrow(-1, ST.first && d <= ST.first, '‹', '하루 앞으로') : '') +
      '<label class="st-dp' + (isDay(ST.days) ? ' on' : '') + '"><span aria-hidden="true">📅 ' + (d ? dayLab(d) + ' (' + WD.charAt(pd(undash(d)).getDay()) + ')' : '하루 골라 보기') + '</span><input type="date" id="stDate" value="' + d + '" max="' + now + '"' + (ST.first ? ' min="' + ST.first + '"' : '') + ' aria-label="볼 날짜 고르기"></label>' +
      (d ? arrow(1, d >= now, '›', '하루 뒤로') : '');
  }
  function stGo(v) { v = asDays(v); if (!v || v === ST.days) return; ST.days = v; $('stScroll').scrollTop = 0; paintSt(); stLoad(v, false); }
  function stLoad(days, force) {
    if (!A.loggedIn()) return Promise.resolve();
    if (!force && ST.data[days] && Date.now() - (ST.at[days] || 0) < 60000) return Promise.resolve();
    if (ST.old && !force) return Promise.resolve();
    if (ST.loading[days]) return ST.loading[days];
    ST.loading[days] = A.api(isDay(days) ? { action: 'msgAdminStats', days: 1, date: days } : { action: 'msgAdminStats', days: days }).then(function (j) {
      if (isDay(days) && j.date !== days) j = { needNew: true }; // 옛 서버는 날짜를 모르고 오늘 것을 줘요 → 틀린 숫자를 보여 주지 않아요
      if (isDay(j.first)) ST.first = j.first;
      ST.data[days] = j; ST.at[days] = Date.now(); ST.err = ''; ST.old = false; }, function (e) {
      if (e && e.code === 'auth') { E.fail(e); return; }
      ST.old = codeOld(e); ST.err = ST.old ? OLD_MSG : A.friendly(e);
    }).then(function () { delete ST.loading[days]; paintSt(); E.renderHome(); });
    paintSt(); return ST.loading[days];
  }
  function fmtMin(m) { m = Math.round(+m || 0); return m >= 60 ? Math.floor(m / 60) + '시간 ' + (m % 60 ? (m % 60) + '분' : '') : m + '분'; }
  function num(n) { return String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function msgCounts(days, date) { // 메시지 건수(이미 받아 둔 목록에서 숫자만 셈). date 가 있으면 그날 하루만
    var from = new Date(), to = Infinity; from.setHours(0, 0, 0, 0); from = from.getTime() - (days - 1) * 86400000;
    if (date) { from = pd(undash(date)).getTime(); to = pd(plus(undash(date), 1)).getTime(); }
    var c = { inn: 0, out: 0, unread: S.unread || 0, ack: 0 };
    (S.msgs || []).forEach(function (m) { if (m.t < from || m.t >= to) return; if (m.dir === 'in') { c.inn++; if (m.ack) c.ack++; } else c.out++; });
    return c;
  }
  function tile(label, val, sub, cls) { return '<div class="st-tile ' + (cls || '') + '"><span class="l">' + esc(label) + '</span><b>' + val + '</b>' + (sub ? '<span class="s">' + esc(sub) + '</span>' : '') + '</div>'; }
  /* ───── 반별 사용 정렬(2026-12-08): 숫자는 그대로, 줄 순서만 바꿔요 · 고른 방식은 이 기기에 기억 ───── */
  var SORTS = [['time', '시간순', '사용 시간 많은 순'], ['visit', '방문순', '방문 많은 순'], ['grade', '학년·반', '학년·반 순 (초→중→고→전공과)'], ['name', '이름순', '이름순']];
  var SORT_KEY = 'jm-admin-app.clssort', COLL = (function () { try { return new Intl.Collator('ko', { numeric: true }); } catch (e) { return null; } })();
  // 학교급 앞말: 초·중·고·전공(과)·전. 「전공1-1」이 이 앱이 쓰는 이름(js/class-user.js PFX)이고, 「전1-1」도 같은 전공과로 받아요.
  var LV = { '초': 0, '중': 1, '고': 2, '전공': 3, '전': 3 };
  function clsKey(c) { // [학교급, 학년, 반] · 반미설정은 맨 끝(99) · 알 수 없는 모양은 그 앞(90)
    var t = String(c == null ? '' : c).trim();
    if (t === '반미설정') return [99, 0, 0];
    var m = /^(초|중|고|전공|전)(\d+)-(\d+)$/.exec(t);
    return m ? [LV[m[1]], +m[2], +m[3]] : [90, 0, 0];
  }
  function nameCmp(a, b) { a = String(a); b = String(b); return COLL ? COLL.compare(a, b) : (a < b ? -1 : a > b ? 1 : 0); }
  /** 새 배열을 돌려줘요(원본·숫자는 그대로). 같은 값은 받은 순서를 지켜요(안정 정렬). 모르는 방식은 시간순. */
  function sortCls(rows, mode) {
    var a = rows.map(function (r, i) { return { r: r, i: i }; });
    a.sort(function (x, y) {
      var d = 0;
      if (mode === 'visit') d = (+y.r.w || 0) - (+x.r.w || 0);
      else if (mode === 'name') d = nameCmp(x.r.n, y.r.n);
      else if (mode === 'grade') {
        var p = clsKey(x.r.n), q = clsKey(y.r.n);
        for (var k = 0; k < 3 && !d; k++) d = p[k] - q[k];
        if (!d && p[0] === 90) d = nameCmp(x.r.n, y.r.n);
      } else d = (+y.r.v || 0) - (+x.r.v || 0);
      return d || x.i - y.i;
    });
    return a.map(function (o) { return o.r; });
  }
  function sortOk(m) { return SORTS.some(function (o) { return o[0] === m; }); }
  function loadSort() { try { var m = localStorage.getItem(SORT_KEY); return sortOk(m) ? m : 'time'; } catch (e) { return 'time'; } }
  ST.sort = loadSort();
  function sortBar() {
    var cur = SORTS.filter(function (o) { return o[0] === ST.sort; })[0] || SORTS[0];
    return '<div class="st-sort" role="radiogroup" aria-label="반 정렬 방법">' + SORTS.map(function (o) {
      return '<button type="button" role="radio" class="st-sb' + (o[0] === ST.sort ? ' on' : '') + '" aria-checked="' + (o[0] === ST.sort) + '" aria-label="' + esc(o[2]) + '" data-act="stSort" data-s="' + o[0] + '">' + esc(o[1]) + '</button>'; }).join('') +
      '</div><p class="st-sorthint">' + esc(cur[2].replace(/ \(.*\)/, '')) + ' · 막대는 사용 시간 기준</p>';
  }
  function hbars(rows, unitFn) {
    var mx = rows.reduce(function (m, r) { return Math.max(m, r.v); }, 0) || 1;
    return '<div class="st-hb">' + rows.map(function (r) { return '<div class="st-hr"><span class="n">' + esc(r.n) + '</span><span class="bar" aria-hidden="true"><i style="width:' + Math.max(3, Math.round(r.v / mx * 100)) + '%"></i></span><span class="v">' + esc(unitFn ? unitFn(r) : num(r.v)) + '</span></div>'; }).join('') + '</div>';
  }
  function vbars(days) {
    var mx = days.reduce(function (m, r) { return Math.max(m, r.n); }, 0) || 1, last = days.length - 1;
    return '<div class="st-vb" role="img" aria-label="날짜별 방문 기기 수: ' + days.map(function (d) { return d.d.slice(5).replace('-', '/') + ' ' + d.n; }).join(', ') + '">' + days.map(function (d, i) {
      return '<span class="c' + (i === last ? ' now' : '') + '" title="' + esc(d.d.slice(5).replace('-', '/') + ' · ' + d.n + '대') + '"><i style="height:' + Math.max(3, Math.round(d.n / mx * 100)) + '%"></i></span>'; }).join('') +
      '</div><div class="st-ax"><span>' + esc(days[0].d.slice(5).replace('-', '/')) + '</span><span>가장 많은 날 ' + num(mx) + '대</span><span>' + esc(days[last].d.slice(5).replace('-', '/')) + '</span></div>';
  }
  function paintSt() {
    var chEl = $('stChips'); if (!chEl) return;
    var ch = [[1, '오늘'], [7, '7일'], [30, '30일']].map(function (o) { return '<button type="button" role="tab" class="chip' + (ST.days === o[0] ? ' on' : '') + '" aria-selected="' + (ST.days === o[0]) + '" data-act="stDays" data-d="' + o[0] + '">' + o[1] + '</button>'; }).join('');
    if (chEl._h !== ch) { chEl._h = ch; chEl.innerHTML = ch; }
    var dEl = $('stDay'), dh = dayBar(); if (dEl && dEl._h !== dh) { dEl._h = dh; dEl.innerHTML = dh; }
    var el = $('stScroll'), d = ST.data[ST.days], h = '';
    if (!d) h = '<div class="empty">' + (ST.err ? esc(ST.err) + '<br><button type="button" class="btn sm" data-act="stRetry" style="margin-top:10px">다시 확인</button>' : '불러오는 중…') + '</div>';
    else if (d.needNew) h = '<div class="empty">서버를 새 판으로 올리면 지난날도 하루씩 볼 수 있어요.<br><button type="button" class="btn sm" data-act="stRetry" style="margin-top:10px">다시 확인</button></div>';
    else {
      var one = d.date || '', per = one ? dayLab(one) : d.days === 1 ? '오늘' : d.days + '일';
      var v = d.visits || {}, hasV = !!v.has, g2 = d.gal || {}, mc = msgCounts(d.days, one), tot = d.tot || {};
      var gSum = (g2.wait || 0) + (g2.pub || 0) + (g2.rej || 0) + (g2.hide || 0), mSum = mc.inn + mc.out;
      var any = hasV || d.hasCls || gSum > 0 || mSum > 0;
      h += '<p class="st-per">' + (d.from ? esc(d.from) + (d.days > 1 ? ' ~ ' + esc(d.today) : '') + ' · ' : '') + '서버가 모은 숫자 합계만 보여요(이름·번호 없음)</p>';
      if (!any) h += '<div class="empty">아직 모인 통계가 없어요.</div>';
      else {
        if (one && !v.sum && !d.hasCls) h += '<div class="empty">이날은 상황판을 연 기록이 없어요.</div>';
        else h += '<div class="st-tiles">' +
          (hasV ? tile(per + ' 방문', num(v.sum) + '<small>대</small>', '기기 수 기준') + (d.days > 1 ? tile('오늘 방문', num(v.today) + '<small>대</small>') : '') + tile('지금까지', num(v.total) + '<small>대</small>', '누적 방문') : tile('방문', '-', '아직 모인 숫자가 없어요', 'dim')) +
          (d.hasCls ? tile('교실 사용', fmtMin(tot.min), '반 합계') + tile('활동 완료', num(tot.act) + '<small>번</small>') : '') + '</div>';
        if (hasV && v.days && v.days.length > 1) h += '<div class="st-card"><h3>날짜별 방문</h3>' + vbars(v.days) + '</div>';
        if (d.hasCls && d.cls && d.cls.length) h += '<div class="st-card"><h3>반별 사용</h3>' + sortBar() + hbars(sortCls(d.cls.map(function (c) { return { n: c.c, v: c.min, w: c.v }; }), ST.sort), function (r) { return fmtMin(r.v) + (r.w ? ' · 방문 ' + num(r.w) : ''); }) + '</div>';
        var fk = Object.keys(d.feat || {}).filter(function (k) { return d.feat[k] > 0; }).sort(function (a, b) { return d.feat[b] - d.feat[a]; });
        if (fk.length) h += '<div class="st-card"><h3>기능별 열어 본 횟수</h3>' + hbars(fk.map(function (k) { return { n: FEAT[k] || k, v: d.feat[k] }; }), function (r) { return num(r.v) + '번'; }) + '</div>';
        else if (d.hasCls) h += '<div class="st-card"><h3>기능별 열어 본 횟수</h3><p class="st-none">기록된 횟수가 없어요.</p></div>';
        h += '<div class="st-card"><h3>에이랩</h3><div class="st-chips">' + [['대기', g2.wait, 'hot'], ['전시 중', g2.pub], ['돌려보냄', g2.rej], ['비공개', g2.hide], [per + ' 올림', g2.up]].map(function (o) { return '<span class="st-pill ' + (o[2] || '') + '">' + esc(o[0]) + ' <b>' + num(o[1]) + '</b></span>'; }).join('') + '</div><p class="st-none">대기·전시·돌려보냄·비공개는 지금까지 합계예요.</p></div>';
        h += '<div class="st-card"><h3>메시지</h3><div class="st-chips">' + [['받은 글', mc.inn], ['보낸 글', mc.out], ['확인함', mc.ack], ['안 읽음(지금)', mc.unread, mc.unread ? 'hot' : '']].map(function (o) { return '<span class="st-pill ' + (o[2] || '') + '">' + esc(o[0]) + ' <b>' + num(o[1]) + '</b></span>'; }).join('') + '</div></div>';
      }
    }
    h += '<div class="pad-b"></div>';
    if (el._h !== h) { var top = el.scrollTop; el._h = h; el.innerHTML = h; el.scrollTop = top; }
  }
  ACT.stDays = function (el) { ST.days = +el.getAttribute('data-d') || 7; paintSt(); stLoad(ST.days, false); };
  ACT.stDay = function (el) { stGo(el.getAttribute('data-d')); };
  document.addEventListener('change', function (e) { if (e.target.id === 'stDate') stGo(e.target.value); });
  document.addEventListener('click', function (e) { if (e.target.id === 'stDate' && e.target.showPicker) try { e.target.showPicker(); } catch (x) {} }); // 컴퓨터: 글자 아무 데나 눌러도 달력이 열려요
  ACT.stSort = function (el) { var m = el.getAttribute('data-s'); if (!sortOk(m)) return; ST.sort = m; try { localStorage.setItem(SORT_KEY, m); } catch (e) {} paintSt(); };
  ACT.stRetry = function () { ST.old = false; stLoad(ST.days, true); };

  /* ═══════════════ 홈 요약 ═══════════════ */
  function homeHtml() {
    var d = ST.data[7], ga = E.gaState(), v = d && d.visits, g2 = d && d.gal;
    var waitN = ga.st === 'ok' ? ga.n : (g2 ? g2.wait : null);
    var h = '<div class="sec">한눈에 보기<button type="button" class="more" data-act="go" data-v="st">통계 ›</button></div>';
    if (!d) h += '<div class="empty st-home-e">' + (ST.err ? esc(ST.err) : '통계 불러오는 중…') + '</div>';
    else if (!(v && v.has) && !g2) h += '<div class="empty st-home-e">아직 모인 통계가 없어요.</div>';
    else h += '<div class="mini4">' + [['오늘 방문', v && v.has ? num(v.today) : '-', '대'], ['이번 주 방문', v && v.has ? num(v.sum) : '-', '대'], ['에이랩 대기', waitN == null ? '-' : num(waitN), '건'], ['에이랩 전시', g2 ? num(g2.pub) : '-', '건']].map(function (o) { return '<button type="button" class="mini" data-act="go" data-v="st"><span class="l">' + o[0] + '</span><b>' + o[1] + (o[1] === '-' ? '' : '<small>' + o[2] + '</small>') + '</b></button>'; }).join('') + '</div>';
    var n = T.loaded ? visibleItems().length : null;
    h += '<button type="button" class="bigcard tkcard' + (T.old ? ' err' : '') + '" data-act="go" data-v="tk" aria-label="전광판 소식 관리 열기"><span class="bc-l">📺 전광판</span><span class="bc-n">' + (n == null ? '…' : n) + '<small>개</small></span><span class="bc-s">' + (T.old ? esc(OLD_MSG) : n == null ? (T.err ? esc(T.err) : '눌러서 소식을 보고 고쳐요') : '지금 흐르는 소식 · 눌러서 쓰고 고쳐요') + '</span></button>';
    return h;
  }

  /* ───── 등록 ───── */
  X.asDays = asDays; X.sortCls = sortCls; X.clsKey = clsKey;
  X.panels = {
    homeHtml: homeHtml,
    tk: { show: function () { paintTk(); if (!T.loaded || (!T.old && Date.now() - T.at > 60000)) { if (!(T.old && T.tried)) tkLoad(false); } } },
    st: { show: function () { paintSt(); stLoad(ST.days, false); } },
    refresh: function (manual) {
      var ps = [stLoad(7, !!manual)];
      if (ST.days !== 7 && S.view === 'st') ps.push(stLoad(ST.days, !!manual));
      if (manual ? (T.loaded || S.view === 'tk') : !T.tried) { T.old = manual ? false : T.old; ps.push(tkLoad(!!manual)); }
      return Promise.all(ps).then(function () {});
    },
    back: function () { if (S.view === 'tk' && T.sel) { var had = T.opened; T.opened = false; closeEdit(); return true; } return false; },
    reset: function () { T.items = []; T.loaded = false; T.err = ''; T.old = false; T.tried = false; T.sel = null; T.f = null; T.key = ''; ST.data = {}; ST.at = {}; ST.first = ''; ST.err = ''; ST.old = false; pvSig = ''; }
  };
})(window);
