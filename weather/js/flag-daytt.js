/*
 * flag-daytt.js — 특수학급이 있는 학교 전용 「그날 시간표」 읽기와 바로 고치기(학생 화면 · 오늘 우리 교실)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요).
 * 과목: 기존 시간표 고치기 저장(JMTT.core.setOverride · clearOverride)을 그대로 써요. 반마다 저장하므로 같은 반 친구는 함께 바뀌어요(창에 알려 줘요).
 * 자리(이 교실 · 우리 반): 친구마다. 「매주」는 js/flag-student.js putVisit, 「오늘만」은 putVisitOn(jm-weather.flag.visit1).
 * 저장하면 'jm-flag-tt' 를 알려서 열려 있는 화면이 바로 다시 그려요. 설정 창·이번 주 시간표·담임께 한 장도 같은 저장값을 읽어요.
 * 인터넷: 새 요청 없음(기존 JMTT.core.getWeek 만, 반마다 한 번).
 * API: window.JMFlagDayTT { cells(r,no,d) → [과목…]|null(받는 중), subject(r,no,p,d), icon(과목), edit({ r, no, p, d(날짜, 없으면 보는 날), done }), refresh() }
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
  var base = {}; // 반|월요일 → 나이스 주간(받는 중이면 0)
  function cells(r, no, d) {
    d = d || KT.now(); var c = cls(r, no), t = T(); if (!c || !t || !t.getWeek || !t.mergeCells) return [];
    if (d.getDay() < 1 || d.getDay() > 5) return [];
    var mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay() + 1), k = c.grade + '-' + c.classNo + '|' + ymd8(mon);
    if (base[k] == null) {
      base[k] = 0;
      t.getWeek(c, mon, {}).then(function (w) { base[k] = (w && w.days) || {}; fire(); }, function () { base[k] = {}; fire(); });
    }
    if (!base[k]) return null;
    return t.mergeCells(c, d, base[k][ymd8(d)] || [], 'neis').map(function (x) { return !x || x.removed ? '' : (typeof x === 'string' ? x : x.subject || ''); });
  }
  function subject(r, no, p, d) { var a = cells(r, no, d); return (a && a[p - 1]) || ''; }
  function icon(name) {
    var t = T(), i = t && t.subjectIcon ? t.subjectIcon(name) : null;
    return i ? '<img src="' + esc(i.src) + '" alt="" draggable="false">' : '';
  }

  // ───── 고치기 창(선생님) ─────
  var ov = null, onKey = null, prev = null;
  function mine() { var v = KT.rd(K_MINE); return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string' && x; }).slice(0, 30) : []; }
  function close() { if (!ov) return; ov.remove(); ov = null; D.removeEventListener('keydown', onKey, true); try { if (prev && prev.isConnected) prev.focus({ preventScroll: true }); } catch (e) {} }
  function edit(o) {
    var r = o.r, no = o.no, p = o.p, d = o.d || KT.now(), dow = d.getDay(), c = cls(r, no), t = T(), fs = KT.FS();
    if (!fs || dow < 1 || dow > 5) return false;
    close();
    var cur = subject(r, no, p, d), st = { sub: cur, sp: KT.visitsOn(r, no, d).indexOf(p) >= 0, wk: false, reset: false }, sp0 = st.sp;
    var same = []; // 같은 반 친구: 과목은 반마다 저장하니 함께 바뀌어요
    if (c) for (var i = 1; i <= KT.count(r); i++) { var q = cls(r, i); if (i !== no && q && q.grade === c.grade && q.classNo === c.classNo) same.push(KT.label(r, i)); }
    prev = D.activeElement;
    ov = D.createElement('div'); ov.className = 'fbd fbd-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '시간표 고치기');
    (D.getElementById('ui') || D.body).appendChild(ov);
    function b(k, on, h, c2) { return '<button type="button" class="' + (c2 || 'fbd-pill') + (on ? ' fbd-on' : '') + '" data-t="' + k + '" aria-pressed="' + !!on + '">' + h + '</button>'; }
    function list() { var a = SUBJ.concat(mine()); if (st.sub && a.indexOf(st.sub) < 0) a.unshift(st.sub); return a; }
    function paint(focus) {
      var typed = ov.querySelector('input'), val = typed ? typed.value : '', L = list();
      ov.innerHTML = '<div class="fbd-dl"><header><h3>' + esc(KT.label(r, no)) + ' · ' + p + '교시</h3><small>' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAYS[dow] + '요일</small><span class="fbd-sp"></span><button type="button" class="fbd-pill" data-back data-t="x">닫기</button>' + '</header>' +
        '<h4>어디에서 해요?</h4><div class="fbd-where">' + b('gn', !st.sp, KT.plate(r, no, false) + '<span>우리 반</span>', 'fbd-wb') + b('sp', st.sp, KT.plate(r, no, true) + '<span>이 교실</span>', 'fbd-wb') + '</div>' +
        '<h4>무엇을 해요?</h4>' + (c ? '<div class="fbd-subj">' + L.map(function (s, i2) { return b('s' + i2, st.sub === s && !st.reset, icon(s) + '<span>' + esc(s) + '</span>', 'fbd-sb'); }).join('') + b('none', !st.sub && !st.reset, '<span>수업 없음</span>', 'fbd-sb') + '</div>' +
          '<form class="fbd-url"><input maxlength="10" autocomplete="off" placeholder="목록에 없으면 직접 써요" aria-label="활동 이름 직접 쓰기"><button type="submit" class="fbd-pill">쓴 이름으로</button>' + b('reset', st.reset, '처음 시간표로') + '</form>' +
          (same.length ? '<p>같은 반 친구 ' + same.map(esc).join(', ') + '의 과목도 함께 바뀌어요.</p>' : '') : '<p>아직 우리 반을 정하지 않아서 과목은 바꿀 수 없어요. 「선생님」 설정에서 반을 정해 주세요.</p>') +
        '<footer><div class="fbd-seg" role="group" aria-label="언제까지 바꿀까요">' + b('day', !st.wk, (KT.ymd(d) === KT.ymd(KT.realNow()) ? '오늘만' : '이날만'), 'fbd-gb') + b('week', st.wk, '매주 ' + DAYS[dow] + '요일', 'fbd-gb') + '</div>' + b('save', true, '저장하기') + '</footer></div>';
      if (val) ov.querySelector('input').value = val;
      var f = ov.querySelector(focus ? '[data-t="' + focus + '"]' : '[data-t="save"]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    }
    function save() {
      try {
        if (c && (st.reset || st.sub !== cur || (st.wk && st.sub))) {
          if (st.reset) t.clearOverride({ classKey: c, date: ymd8(d), weekday: dow, period: p }); // 이날만·매주 둘 다 지우고 나이스대로
          else {
            var w = { classKey: c, scope: st.wk ? 'weekly' : 'date', date: ymd8(d), weekday: dow, period: p };
            if (st.sub) w.subject = st.sub; else w.remove = true;
            if (st.wk) t.clearOverride({ classKey: c, scope: 'date', date: ymd8(d), period: p }); // 매주로 정하면 이날만 바꾼 것은 지워요
            t.setOverride(w);
            if (st.sub && SUBJ.indexOf(st.sub) < 0 && mine().indexOf(st.sub) < 0 && st.typed === st.sub) KT.wr(K_MINE, [st.sub].concat(mine()).slice(0, 30));
          }
        }
        var put = function (a) { a = a.filter(function (x) { return x !== p; }); if (st.sp) a.push(p); return a.sort(function (x, y) { return x - y; }); };
        if (st.wk) {
          var v = fs.visit(r, no), n = {}; Object.keys(v).forEach(function (k) { n[k] = v[k].slice(); }); n[dow] = put(n[dow] || []); fs.putVisit(r, no, n);
          if (st.sp !== sp0 || fs.visitOn(r, no, d).indexOf(p) >= 0 !== st.sp) fs.putVisitOn(r, no, d, null);
        } else if (st.sp !== sp0) fs.putVisitOn(r, no, d, put(KT.visitsOn(r, no, d)));
        try { KT.F().renderStrip(); } catch (e) {}
      } catch (e) { console.warn('[시간표 고치기]', e); KT.toast('저장하지 못했어요'); return; }
      close(); KT.toast('시간표를 바꿨어요'); fire(); if (o.done) o.done();
    }
    ov.addEventListener('submit', function (e) { e.preventDefault(); var v = ov.querySelector('input').value.replace(/[<>]/g, '').trim().slice(0, 10); if (!v) return; st.sub = st.typed = v; st.reset = false; ov.querySelector('input').value = ''; paint(); });
    ov.addEventListener('click', function (e) {
      if (e.target === ov) { close(); return; }
      var x = e.target.closest('[data-t]'); if (!x) return; var k = x.getAttribute('data-t'); KT.chime();
      if (k === 'x') close(); else if (k === 'save') save();
      else {
        if (k === 'gn' || k === 'sp') st.sp = k === 'sp'; else if (k === 'day' || k === 'week') st.wk = k === 'week';
        else if (k === 'none') { st.sub = ''; st.reset = false; } else if (k === 'reset') st.reset = !st.reset;
        else { st.sub = list()[+k.slice(1)]; st.reset = false; }
        paint(k);
      }
    });
    onKey = function (e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } };
    D.addEventListener('keydown', onKey, true);
    paint('x'); return true;
  }

  G.addEventListener('jm-timetable-changed', function (e) { if (e.detail && e.detail.overrides) fire(); }); // 설정 창에서 고친 것도 바로 보이게
  G.JMFlagDayTT = { cells: cells, subject: subject, icon: icon, edit: edit, close: close, refresh: function () { Object.keys(base).forEach(function (k) { if (base[k] && !Object.keys(base[k]).length) delete base[k]; }); } }; // refresh: 못 받은 주는 화면을 열 때 다시 물어요
})(window);
