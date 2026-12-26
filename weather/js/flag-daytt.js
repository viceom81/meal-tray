/*
 * flag-daytt.js — 특수학급이 있는 학교 전용 「그날 시간표」 읽기와 바로 고치기(학생 화면 · 오늘 우리 교실)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요).
 * 과목: 기존 시간표 고치기 저장(JMTT.core.setOverride · clearOverride)을 그대로 써요. 반마다 저장하므로 같은 반 친구는 함께 바뀌어요(창에 알려 줘요).
 * 자리(이 교실 · 우리 반): 친구마다. 「매주」는 js/flag-student.js putVisit, 「오늘만」은 putVisitOn(jm-weather.flag.visit1).
 * 저장하면 'jm-flag-tt' 를 알려서 열려 있는 화면이 바로 다시 그려요. 설정 창·이번 주 시간표·담임께 한 장도 같은 저장값을 읽어요.
 * 인터넷: 새 요청 없음(기존 JMTT.core.getWeek 만, 반마다 한 번).
 * 빈칸 = 수업 없음: 과목이 없는 칸은 「특수(이 교실)」 표시가 남아 있어도 수업 없음으로 봐요. 저장한 표시는 지우지 않아서 과목을 넣으면 되살아나요.
 *   단, 반을 안 정했거나 시간표를 아직 못 받았으면(인터넷 끊김) 비어 있는지 알 수 없어서 표시를 그대로 믿어요.
 * API: window.JMFlagDayTT { keep(r,no,d,[교시…]) → 수업이 있는 교시만, none(r,no,p,d) → 수업 없는 칸인가, ready(r,no,d) → 받은 뒤 Promise, cells(r,no,d) → [과목…]|null(받는 중), subject(r,no,p,d), icon(과목), edit({ r, no, p, d(날짜, 없으면 보는 날), done }), refresh() }
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit; if (!KT) return;
  var D = G.document, esc = KT.esc, DAYS = ['일', '월', '화', '수', '목', '금', '토'], K_MINE = 'jm-weather.flag.tt.custom';
  var SUBJ = ['국어', '수학', '사회', '과학', '영어', '도덕', '실과', '체육', '음악', '미술', '바른생활', '슬기로운생활', '즐거운생활', '창의적 체험활동', '동아리활동', '의사소통', '자립생활', '치료지원'];
  function T() { return G.JMTT && G.JMTT.core; }
  function fire() { try { G.dispatchEvent(new CustomEvent('jm-flag-tt')); } catch (e) {} }
  function cls(r, no) { var f = KT.F(), t = T(), s = f && f.stu ? f.stu(r, no) : null; return s && t ? { course: (t.COURSES && t.COURSES[0] && t.COURSES[0].id) || '초등', grade: s.g, classNo: s.c, nickname: '' } : null; }
  function ymd8(d) { return KT.ymd(d).replace(/-/g, ''); }

  // ───── 그날 과목(나이스 + 선생님이 바꾼 것) ─────
  var base = {}, got = {}, wait = {}; // 반|월요일 → 나이스 주간(받는 중이면 0) · 제대로 받았나 · 받는 중인 약속
  function merged(r, no, d) { // 그날 칸 { c: 칸 배열(받는 중이면 null), ok: 제대로 받았나 }
    d = d || KT.now(); var c = cls(r, no), t = T(); if (!c || !t || !t.getWeek || !t.mergeCells) return { c: [], ok: false };
    if (d.getDay() < 1 || d.getDay() > 5) return { c: [], ok: false };
    var mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay() + 1), k = c.grade + '-' + c.classNo + '|' + ymd8(mon);
    if (base[k] == null) {
      base[k] = 0;
      wait[k] = t.getWeek(c, mon, {}).then(function (w) { base[k] = (w && w.days) || {}; got[k] = !!w && w.source !== 'error' && w.source !== 'none'; fire(); }, function () { base[k] = {}; got[k] = false; fire(); });
    }
    if (!base[k]) return { c: null, ok: false, wait: wait[k] };
    return { c: t.mergeCells(c, d, base[k][ymd8(d)] || [], 'neis'), ok: got[k] };
  }
  function cells(r, no, d) {
    var a = merged(r, no, d).c;
    return a && a.map(function (x) { return !x || x.removed ? '' : (typeof x === 'string' ? x : x.subject || ''); });
  }
  /** 교시 목록에서 수업 없는 칸을 빼요(모르는 칸은 그대로 둬요) */
  function keep(r, no, d, list) {
    if (!list.length) return list;
    var m = merged(r, no, d); if (!m.c) return list;
    return list.filter(function (p) { var x = m.c[p - 1]; return !(x && x.removed) && (!m.ok || !!(x && x.subject)); });
  }
  /** 그날만 넣은 과목의 마지막 교시(없으면 0): 다른 날 수업을 가져온 날은 여느 날보다 늦게 끝나요 */
  function added(r, no, d) { var n = 0; (merged(r, no, d).c || []).forEach(function (x, i) { if (x && x.source === 'date' && x.subject) n = i + 1; }); return n; }
  function none(r, no, p, d) { return !keep(r, no, d, [p]).length; }
  function ready(r, no, d) { return Promise.resolve(merged(r, no, d).wait); }
  function subject(r, no, p, d) { var a = cells(r, no, d); return (a && a[p - 1]) || ''; }
  function icon(name) {
    var t = T(), i = t && t.subjectIcon ? t.subjectIcon(name) : null;
    return i ? '<img src="' + esc(i.src) + '" alt="" draggable="false">' : '';
  }

  // ───── 저장(고치기 창과 시간표 판이 함께 써요) ─────
  /** 한 칸 저장 → 되돌리는 함수. o = { r, no, p, d, wk(매주), sp?(이 교실에 오나), sub?(과목, ''이면 수업 없음), reset?(처음 시간표로) } */
  function apply(o) {
    var fs = KT.FS(), t = T(), c = cls(o.r, o.no), dow = o.d.getDay(), y = ymd8(o.d), back = [];
    if (c && (o.reset || o.sub != null)) {
      var old = t.listOverrides(c).filter(function (x) { return x.period === o.p && (x.scope === 'weekly' ? x.weekday === dow : x.date === y); });
      back.push(function () { t.clearOverride({ classKey: c, date: y, weekday: dow, period: o.p }); old.forEach(function (x) { t.setOverride(Object.assign({ classKey: c }, x)); }); });
      var re = o.reset && G.JMFlagMove && G.JMFlagMove.undo(o.r, o.no, o.d, o.p); // 옮긴 수업이면 두 칸을 함께 되돌려요
      if (re) back = [re]; else if (o.reset) t.clearOverride({ classKey: c, date: y, weekday: dow, period: o.p }); // 이날만·매주 둘 다 지우고 나이스대로
      else {
        if (o.wk) t.clearOverride({ classKey: c, scope: 'date', date: y, period: o.p }); // 매주로 정하면 이날만 바꾼 것은 지워요
        var w = { classKey: c, scope: o.wk ? 'weekly' : 'date', date: y, weekday: dow, period: o.p }; if (o.sub) w.subject = o.sub; else w.remove = true;
        t.setOverride(w);
      }
    }
    if (o.sp != null) {
      var v0 = fs.visit(o.r, o.no), one = fs.visitOne(o.r, o.no, o.d), put = function (a) { a = (a || []).filter(function (x) { return x !== o.p; }); if (o.sp) a.push(o.p); return a.sort(function (x, z) { return x - z; }); };
      back.push(function () { fs.putVisit(o.r, o.no, v0); fs.putVisitOn(o.r, o.no, o.d, one); });
      if (o.wk) { var n = {}; Object.keys(v0).forEach(function (k) { n[k] = v0[k].slice(); }); n[dow] = put(n[dow]); fs.putVisit(o.r, o.no, n); if (one) fs.putVisitOn(o.r, o.no, o.d, put(one)); }
      else fs.putVisitOn(o.r, o.no, o.d, put(fs.visitOn(o.r, o.no, o.d)));
      try { KT.F().renderStrip(); } catch (e) {}
    }
    return function () { back.forEach(function (f) { f(); }); try { KT.F().renderStrip(); } catch (e) {} };
  }
  function addMine(n) { if (SUBJ.indexOf(n) < 0 && mine().indexOf(n) < 0) KT.wr(K_MINE, [n].concat(mine()).slice(0, 30)); }

  // ───── 고치기 창(선생님) ─────
  var ov = null, onKey = null, prev = null;
  function mine() { var v = KT.rd(K_MINE); return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string' && x; }).slice(0, 30) : []; }
  function close() { if (!ov) return; ov.remove(); ov = null; D.removeEventListener('keydown', onKey, true); try { if (prev && prev.isConnected) prev.focus({ preventScroll: true }); } catch (e) {} }
  function edit(o) {
    var r = o.r, no = o.no, p = o.p, d = o.d || KT.now(), dow = d.getDay(), c = cls(r, no);
    if (!KT.FS() || dow < 1 || dow > 5) return false;
    close();
    var cur = subject(r, no, p, d), st = { sub: cur, sp: KT.FS().visitOn(r, no, d).indexOf(p) >= 0, wk: false, reset: false, none: none(r, no, p, d) }, sp0 = st.sp;
    var same = []; // 같은 반 친구: 과목은 반마다 저장하니 함께 바뀌어요
    if (c) for (var i = 1; i <= KT.count(r); i++) { var q = cls(r, i); if (i !== no && q && q.grade === c.grade && q.classNo === c.classNo) same.push(KT.label(r, i)); }
    var none0 = st.none, mv = G.JMFlagMove && G.JMFlagMove.link(r, no, d, p);
    prev = D.activeElement;
    ov = D.createElement('div'); ov.className = 'fbd fbd-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '시간표 고치기');
    (D.getElementById('ui') || D.body).appendChild(ov);
    function b(k, on, h, c2, off) { return '<button type="button"' + (off ? ' disabled' : '') + ' class="' + (c2 || 'fbd-pill') + (on ? ' fbd-on' : '') + '" data-t="' + k + '" aria-pressed="' + !!on + '">' + h + '</button>'; }
    function list() { var a = SUBJ.concat(mine()); if (st.sub && a.indexOf(st.sub) < 0) a.unshift(st.sub); return a; }
    function paint(focus) {
      var typed = ov.querySelector('input'), val = typed ? typed.value : '', L = list();
      ov.innerHTML = '<div class="fbd-dl"><header><h3>' + esc(KT.label(r, no)) + ' · ' + p + '교시</h3><small>' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAYS[dow] + '요일</small><span class="fbd-sp"></span><button type="button" class="fbd-pill" data-back data-t="x">닫기</button>' + '</header>' +
        '<h4>어디에서 해요?</h4><div class="fbd-where">' + b('gn', !st.none && !st.sp, KT.plate(r, no, false) + '<span>우리 반</span>', 'fbd-wb', st.none) + b('sp', !st.none && st.sp, KT.plate(r, no, true) + '<span>이 교실</span>', 'fbd-wb', st.none) + '</div>' + (mv ? '<p class="fmv-row">' + mv.text + ' <button type="button" class="fbd-pill" data-t="unmove">옮긴 수업 되돌리기</button></p>' : st.none ? '<p class="fmv-row">수업이 없는 칸이에요. 과목을 고르거나 다른 날 수업을 가져와요.' + (c && none0 && G.JMFlagMove ? ' <button type="button" class="fbd-pill" data-t="bring">다른 날 수업 가져오기</button>' : '') + '</p>' : '') +
        '<h4>무엇을 해요?</h4>' + (c ? '<div class="fbd-subj">' + L.map(function (s, i2) { return b('s' + i2, st.sub === s && !st.reset, icon(s) + '<span>' + esc(s) + '</span>', 'fbd-sb'); }).join('') + b('none', !st.sub && !st.reset, '<span>수업 없음</span>', 'fbd-sb') + '</div>' +
          '<form class="fbd-url"><input maxlength="10" autocomplete="off" placeholder="목록에 없으면 직접 써요" aria-label="활동 이름 직접 쓰기"><button type="submit" class="fbd-pill">쓴 이름으로</button>' + b('reset', st.reset, '처음 시간표로') + '</form>' +
          (same.length ? '<p>같은 반 친구 ' + same.map(esc).join(', ') + '의 과목도 함께 바뀌어요.</p>' : '') : '<p>아직 우리 반을 정하지 않아서 과목은 바꿀 수 없어요. 「선생님」 설정에서 반을 정해 주세요.</p>') +
        '<footer><div class="fbd-seg" role="group" aria-label="언제까지 바꿀까요">' + b('day', !st.wk, (KT.ymd(d) === KT.ymd(KT.realNow()) ? '오늘만' : '이날만'), 'fbd-gb') + b('week', st.wk, '매주 ' + DAYS[dow] + '요일', 'fbd-gb') + '</div><span class="fbd-sp"></span><button type="button" class="fbd-pill" data-t="x">닫기</button>' + b('save', true, '저장하기') + '</footer></div>';
      if (val) ov.querySelector('input').value = val;
      var f = ov.querySelector(focus ? '[data-t="' + focus + '"]' : '[data-t="save"]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    }
    function save() {
      var x = { r: r, no: no, p: p, d: d, wk: st.wk };
      if (st.sp !== sp0 || st.wk) x.sp = st.sp;
      if (c && st.reset) x.reset = true; else if (c && (st.sub !== cur || (st.wk && st.sub))) x.sub = st.sub;
      try { apply(x); if (st.typed && st.typed === st.sub) addMine(st.sub); }
      catch (e) { console.warn('[시간표 고치기]', e); KT.toast('저장하지 못했어요'); return; }
      close(); KT.toast('시간표를 바꿨어요'); fire(); if (o.done) o.done();
    }
    ov.addEventListener('submit', function (e) { e.preventDefault(); var v = ov.querySelector('input').value.replace(/[<>]/g, '').trim().slice(0, 10); if (!v) return; st.sub = st.typed = v; st.reset = st.none = false; ov.querySelector('input').value = ''; paint(); });
    ov.addEventListener('click', function (e) {
      if (e.target === ov) { close(); return; }
      var x = e.target.closest('[data-t]'); if (!x) return; var k = x.getAttribute('data-t'); KT.chime();
      if (k === 'x') close(); else if (k === 'save') save();
      else if (k === 'bring') { close(); G.JMFlagMove.open({ r: r, no: no, p: p, d: d, done: o.done }); }
      else if (k === 'unmove') { close(); G.JMFlagMove.undo(r, no, d, p); fire(); KT.toast('옮긴 수업을 되돌렸어요'); if (o.done) o.done(); }
      else {
        if (k === 'gn' || k === 'sp') st.sp = k === 'sp'; else if (k === 'day' || k === 'week') st.wk = k === 'week';
        else if (k === 'none') { st.sub = ''; st.reset = false; st.none = true; } else if (k === 'reset') { st.reset = !st.reset; st.none = !st.reset && !st.sub && none(r, no, p, d); }
        else { st.sub = list()[+k.slice(1)]; st.reset = st.none = false; }
        paint(k);
      }
    });
    onKey = function (e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } };
    D.addEventListener('keydown', onKey, true);
    paint('x'); return true;
  }

  G.addEventListener('jm-timetable-changed', function (e) { if (e.detail && e.detail.overrides) fire(); }); // 설정 창에서 고친 것도 바로 보이게
  G.JMFlagDayTT = { cls: cls, apply: apply, fire: fire, addMine: addMine, list: function () { return SUBJ.concat(mine()); }, keep: keep, added: added, none: none, ready: ready, cells: cells, subject: subject, icon: icon, edit: edit, close: close, refresh: function () { Object.keys(base).forEach(function (k) { if (base[k] && !Object.keys(base[k]).length) delete base[k]; }); } }; // refresh: 못 받은 주는 화면을 열 때 다시 물어요
})(window);
