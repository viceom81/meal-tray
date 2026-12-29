/*
 * flag-board.js — 특수학급이 있는 학교 전용 「시간표 판」: 모든 친구의 하루를 한눈에 보고, 누르면 그 자리에서 바로 바뀌어요(선생님)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요). 여는 곳: 「선생님」 → 시간표 고치기.
 * 쓰는 법: 오른쪽에서 할 것(오고 가기 · 과목)을 고르고 칸을 눌러요. 교시 이름을 누르면 모든 친구, 「되돌리기」로 하나씩 되돌려요.
 *   「이날만 / 매주」는 위에서 골라요. 과목은 반마다 저장돼서 같은 반 친구 칸도 함께 바뀌어요.
 * 저장: 새 열쇠 없음 — 저장은 js/flag-daytt.js apply() 한 곳에서 해요. 인터넷 요청: 기존 시간표 받기만.
 * API: window.JMFlagBoard { open({ back, d }), cls({ r, no, done }) }   cls = 「몇 학년 몇 반?」 작은 창
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit, TT = G.JMFlagDayTT; if (!KT || !TT) return;
  var D = G.document, esc = KT.esc, DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  function add(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function maxP() { return G.JMBellSet && G.JMBellSet.maxPeriod ? G.JMBellSet.maxPeriod() : 6; }

  function open(o) {
    o = o || {}; var r = KT.room(), n = KT.count(r); if (!r || !n) return false;
    var d = o.d || KT.now(), wk = false, brush = 'go', undo = [], last = '';
    if (d.getDay() === 6) d = add(d, 2); else if (d.getDay() === 0) d = add(d, 1); // 주말이면 다음 월요일부터
    var S = KT.screen({ title: '시간표 고치기', back: o.back, cls: 'fbd fbd-tb', onClose: function () { G.removeEventListener('jm-flag-tt', later); }, onAct: act });
    function later() { if (S.el.isConnected) paint(); }
    G.addEventListener('jm-flag-tt', later);
    function has(no, p) { return KT.visitsOn(r, no, d).indexOf(p) >= 0; }
    function run(list) { // list = [{ no, p, … }] 한꺼번에 저장하고 되돌리기 한 번으로 묶어요
      try { undo.push(list.map(function (x) { return TT.apply(Object.assign({ r: r, d: d, wk: wk }, x)); }).reverse()); if (undo.length > 30) undo.shift(); }
      catch (e) { console.warn('[시간표 판]', e); KT.toast('저장하지 못했어요'); }
      TT.fire();
    }
    function change(nos, p) {
      if (brush === 'go') {
        nos = nos.filter(function (x) { return !TT.none(r, x, p, d); }); if (!nos.length) { KT.toast('수업이 없는 칸이에요. 과목을 먼저 넣어 주세요'); return; }
        var on = !nos.every(function (x) { return has(x, p); }); run(nos.map(function (x) { return { no: x, p: p, sp: on }; })); return;
      }
      var ok = nos.filter(function (x) { return TT.cls(r, x); });
      if (!ok.length) { KT.toast('과목을 바꾸려면 먼저 몇 학년 몇 반인지 정해 주세요'); return; }
      var seen = {}; ok = ok.filter(function (x) { var c = TT.cls(r, x), k = c.grade + '-' + c.classNo; if (seen[k]) return false; seen[k] = 1; return true; }); // 같은 반은 한 번만
      run(ok.map(function (x) { return brush === 'reset' ? { no: x, p: p, reset: true } : { no: x, p: p, sub: brush === 'none' ? '' : brush.slice(2) }; }));
    }
    function act(k) {
      var m;
      if ((m = /^c-(\d+)-(\d+)$/.exec(k))) { last = k; change([+m[1]], +m[2]); return; }
      if ((m = /^p-(\d+)$/.exec(k))) { last = k; var a = []; for (var i = 1; i <= n; i++) a.push(i); change(a, +m[1]); return; }
      if ((m = /^cls-(\d+)$/.exec(k))) { cls({ r: r, no: +m[1], done: paint }); return; }
      if (k === 'undo') { var u = undo.pop(); if (u) { u.forEach(function (f) { f(); }); TT.fire(); } return; }
      if (k === 'day' || k === 'week') wk = k === 'week';
      else if (k === 'w-' || k === 'w+') d = add(d, k === 'w+' ? 7 : -7);
      else if ((m = /^d-(\d)$/.exec(k))) d = add(d, +m[1] - d.getDay());
      else if (k.slice(0, 2) === 'b-') brush = k.slice(2);
      last = k; paint();
    }
    function b(k, on, h, c) { return '<button type="button" class="' + c + (on ? ' fbd-on' : '') + '" data-k="' + esc(k) + '" aria-pressed="' + !!on + '">' + h + '</button>'; }
    function paint() {
      var P = maxP(), dow = d.getDay(), same = KT.ymd(d) === KT.ymd(KT.realNow()), h, i, p, typed = S.el.querySelector('.fbd-own input'), val = typed ? typed.value : '', sc = S.el.querySelector('.fbd-subj'), top = sc ? sc.scrollTop : 0;
      S.tools('<div class="fbd-seg" role="group" aria-label="언제까지 바꿀까요">' + b('day', !wk, same ? '오늘만' : '이날만', 'fbd-gb') + b('week', wk, '매주 ' + DAYS[dow] + '요일', 'fbd-gb') + '</div><button type="button" class="jmf-pill" data-k="undo"' + (undo.length ? '' : ' disabled') + '>되돌리기</button>');
      h = '<div class="fbd-tbl"><div class="fbd-tdays"><button type="button" class="fbd-ar" data-k="w-" aria-label="앞 주">‹</button>';
      for (i = 1; i <= 5; i++) { var x = add(d, i - dow); h += b('d-' + i, i === dow, DAYS[i] + ' <small>' + (x.getMonth() + 1) + '/' + x.getDate() + '</small>', 'fbd-tday'); }
      h += '<button type="button" class="fbd-ar" data-k="w+" aria-label="뒤 주">›</button></div><div class="fbd-tgrid" style="--p:' + P + ';--n:' + n + '"><span class="fbd-th0">교시를 누르면 모두</span>';
      for (p = 1; p <= P; p++) h += '<button type="button" class="fbd-th" data-k="p-' + p + '" aria-label="' + p + '교시, 모든 친구 한꺼번에">' + p + '교시</button>';
      for (i = 1; i <= n; i++) {
        var cs = TT.cells(r, i, d), c = TT.cls(r, i), nm = esc(KT.label(r, i));
        h += '<div class="fbd-tn"><span class="fbd-tch">' + KT.charH(r, i) + '</span><span><b>' + nm + '</b><button type="button" class="' + (c ? 'fbd-tc' : 'fbd-tc fbd-tno') + '" data-k="cls-' + i + '">' + (c ? c.grade + '학년 ' + c.classNo + '반' : '반 정하기') + '</button></span></div>';
        for (p = 1; p <= P; p++) {
          var sp = has(i, p), no0 = TT.none(r, i, p, d), s = (cs && cs[p - 1]) || '';
          h += '<button type="button" class="fbd-tcell' + (sp ? ' fbd-here' : '') + '" data-k="c-' + i + '-' + p + '" aria-label="' + nm + ' ' + p + '교시 ' + esc(s || (no0 ? '수업 없음' : '과목 없음')) + (no0 ? '' : ', ' + (sp ? '이 교실' : '우리 반')) + '">' + (s ? TT.icon(s) + '<b>' + esc(s) + '</b>' : cs === null ? '…' : no0 ? '<small class="fbd-nocls">수업 없음</small>' : '') + (sp ? '<i>이 교실</i>' : '') + '</button>';
        }
      }
      h += '</div></div><aside class="fbd-tb-side"><h3>무엇을 바꿀까요?</h3>' + b('b-go', brush === 'go', '<span class="fbd-swap" aria-hidden="true"><i></i><i></i></span><span>이 교실에 와요 / 안 와요</span>', 'fbd-brush') +
        '<h3>과목</h3><div class="fbd-subj">' + TT.list().map(function (s) { return b('b-s:' + s, brush === 's:' + s, TT.icon(s) + '<span>' + esc(s) + '</span>', 'fbd-sb'); }).join('') + '</div>' +
        '<form class="fbd-own"><input maxlength="10" autocomplete="off" placeholder="직접 쓰기" aria-label="과목이나 활동 이름 직접 쓰기"><button type="submit" class="fbd-pill">쓰기</button></form>' +
        '<div class="fbd-tb2">' + b('b-none', brush === 'none', '수업 없음', 'fbd-pill') + b('b-reset', brush === 'reset', '처음대로', 'fbd-pill') + '</div>' +
        '<p>' + (brush === 'go' ? '친구 칸을 누르면 바로 바뀌어요. 초록이 이 교실에 오는 시간이에요.' : '칸을 누르면 과목이 바뀌어요. 같은 반 친구도 함께 바뀌어요.') + '</p></aside>';
      S.body.innerHTML = '<div class="fbd-tb-in">' + h + '</div>';
      S.el.querySelector('.fbd-subj').scrollTop = top; if (val) S.el.querySelector('.fbd-own input').value = val;
      var f = last && S.el.querySelector('[data-k="' + (G.CSS && CSS.escape ? CSS.escape(last) : last) + '"]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    }
    S.el.addEventListener('submit', function (e) {
      e.preventDefault(); var t = S.el.querySelector('.fbd-own input'), v = t.value.replace(/[<>]/g, '').trim().slice(0, 10); if (!v) return;
      t.value = ''; TT.addMine(v); brush = 's:' + v; paint();
    });
    paint(); return true;
  }

  // ───── 몇 학년 몇 반? ─────
  function cls(o) {
    var f = KT.F(), s = f.stu(o.r, o.no), g = s ? s.g : 0, c = s ? s.c : 0, ov = D.createElement('div');
    ov.className = 'fbd fbd-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '몇 학년 몇 반');
    function b(k, on, t) { return '<button type="button" class="fbd-pill' + (on ? ' fbd-on' : '') + '" data-c="' + k + '" aria-pressed="' + on + '">' + t + '</button>'; }
    function paint() {
      var L = f.classesOf(g || 1).slice(), h = ''; if (s && s.g === g && L.indexOf(c) < 0) L.push(c);
      for (var i = 1; i <= 6; i++) h += b('g' + i, g === i, i + '학년');
      h = '<div class="fbd-dl fbd-cls"><header><h3>' + esc(KT.label(o.r, o.no)) + '의 우리 반</h3><span class="fbd-sp"></span><button type="button" class="fbd-pill" data-back data-c="x">닫기</button></header><div class="fbd-cr">' + h + '</div>';
      if (g) { h += '<div class="fbd-cr">'; L.forEach(function (x) { h += b('c' + x, !!s && s.g === g && c === x, x + '반'); }); h += (f.classMore ? f.classMore(g, function (k) { return 'data-c="' + k + '"'; }, 'fbd-pill') : '') + '</div>'; } else h += '<p>학년을 먼저 골라요.</p>';
      ov.innerHTML = h + KT.footClose('data-c="x"') + '</div>';
    }
    function end() { ov.remove(); D.removeEventListener('keydown', key, true); G.removeEventListener('jm-class-list', paint); }
    function key(e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); end(); } }
    G.addEventListener('jm-class-list', paint);
    ov.addEventListener('click', function (e) {
      if (e.target === ov) { end(); return; }
      var x = e.target.closest('[data-c]'); if (!x) return; var k = x.getAttribute('data-c'), v = +k.slice(1); KT.chime();
      if (k === 'x') end(); else if (k === 'more' || k === 'less') { f.classAdd(g, k); paint(); } else if (k[0] === 'g') { g = v; paint(); }
      else { f.putStu(o.r, o.no, { g: g, c: v }); try { f.renderStrip(); } catch (er) {} end(); TT.fire(); if (o.done) o.done(); }
    });
    D.addEventListener('keydown', key, true); (D.getElementById('ui') || D.body).appendChild(ov); paint();
  }
  G.JMFlagBoard = { open: open, cls: cls };
})(window);
