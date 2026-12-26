/*
 * flag-mood.js — 특수학급이 있는 학교 전용 「마음 판」(오늘 · 일주일 · 한 달 · 모아 보기)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요). 여는 곳: 학생 화면의 말풍선·일주일 표정, 오늘 우리 교실의 「우리 교실 마음」(번호 0).
 * 저장: 새 열쇠 없음 — js/flag-routine.js 의 마음 기록(이 기기에만, 한 학기)을 읽고, 「오늘」에서 고르면 같은 곳에 적어요.
 * 우리 교실(번호 0): 표정과 수만 보여요. 누구 것인지는 쓰지 않아요.
 * 좋다·나쁘다로 점수를 매기지 않아요 — 고른 횟수만 세요.
 * API: window.JMFlagMood { open({ r, no, tab:'today'|'week'|'month'|'stat', back }) }
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit; if (!KT) return;
  var esc = KT.esc, DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  function RT() { return G.JMFlagRoutine; }
  function y8(d) { return KT.ymd(d).replace(/-/g, ''); }
  function add(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function face(k, big) { return k ? '<span class="fbd-face" role="img" aria-label="' + RT().moodName(k) + '">' + RT().face(k) + '</span>' : '<span class="fbd-face fbd-nof"' + (big ? '' : ' aria-hidden="true"') + '></span>'; }

  function open(o) {
    var r = o.r, no = o.no || 0, tab = o.tab || (no ? 'today' : 'week'), wk = 0, mo = 0, span = 'month', logs, today = KT.now(), guest = KT.view().guest; // 손님 화면: 고르기만(기록·지금 고른 것은 안 보여요)
    var TABS = [['today', '오늘'], ['week', '일주일'], ['month', '한 달'], ['stat', '모아 보기']].filter(function (t) { return t[0] === 'today' ? no : !guest; });
    if (guest) { if (!no) return false; tab = 'today'; }
    function load() { logs = []; for (var i = no || 1; i <= (no || KT.count(r)); i++) logs.push(RT().moodLog(r, i)); }
    function on(d) { var k = y8(d); return logs.map(function (l) { return l[k]; }).filter(Boolean).map(function (x) { return x.m; }).sort(); }
    load();
    var S = KT.screen({ title: no ? KT.label(r, no) + '의 마음' : '우리 교실 마음', back: o.back, cls: 'fbd fbd-moodb fbd-t' + KT.theme(r, no), onAct: function (k) {
      var m;
      if ((m = /^t-(\w+)$/.exec(k))) tab = m[1];
      else if (k === 'w-' || k === 'w+') wk += k === 'w+' ? 1 : -1;
      else if (k === 'm-' || k === 'm+') mo += k === 'm+' ? 1 : -1;
      else if ((m = /^s-(\w+)$/.exec(k))) span = m[1];
      else if ((m = /^pick-(\w+)$/.exec(k))) { RT().setMood(r, no, m[1]); load(); if (guest) KT.toast('골랐어요'); }
      else if ((m = /^why-(\d)$/.exec(k))) RT().setWhy(r, no, +m[1]);
      paint(k);
    } });
    function nav(k, t, last) { return '<div class="fbd-wnav"><button type="button" class="fbd-ar" data-k="' + k + '-" aria-label="지난 것 보기">‹</button><b>' + t + '</b><button type="button" class="fbd-ar" data-k="' + k + '+" aria-label="다음 것 보기"' + (last ? ' disabled' : '') + '>›</button></div>'; }

    function vToday() {
      var cur = guest ? '' : RT().mood(r, no), l = RT().moodSet(r, no), y = RT().why(r, no); if (cur && l.indexOf(cur) < 0) l = l.concat(cur);
      return '<h3 class="fbd-ask">지금 마음이 어때요?</h3><div class="fbd-fs fbd-f' + l.length + '">' + l.map(function (k) { var c = k === cur; return '<button type="button" data-k="pick-' + k + '" class="' + (c ? 'fbd-on' : '') + '" aria-pressed="' + c + '">' + face(k) + RT().moodName(k) + '</button>'; }).join('') + '</div>' +
        (cur && l.length > 2 ? '<div class="fbd-why"><b>왜 그래요?</b>' + RT().WHY.map(function (w, i) { return '<button type="button" class="fbd-pill' + (y === i ? ' fbd-on' : '') + '" data-k="why-' + i + '" aria-pressed="' + (y === i) + '">' + w + '</button>'; }).join('') + '</div>' : '');
    }
    function vWeek() {
      var mon = add(today, -((today.getDay() + 6) % 7) + 7 * wk), h = '';
      for (var i = 0; i < 5; i++) {
        var d = add(mon, i), l = on(d), td = y8(d) === y8(today);
        h += '<div class="fbd-dcol' + (td ? ' fbd-td' : '') + '"><b>' + DAYS[d.getDay()] + '</b><small>' + (d.getMonth() + 1) + '/' + d.getDate() + '</small><div class="fbd-dfs">' + (l.length ? l.map(function (k) { return face(k); }).join('') : face('')) + '</div>' + (no ? '<span>' + (l[0] ? RT().moodName(l[0]) : '') + '</span>' : '') + '</div>';
      }
      return nav('w', wk === 0 ? '이번 주' : wk === -1 ? '지난주' : (mon.getMonth() + 1) + '월 ' + mon.getDate() + '일 주', wk >= 0) + '<div class="fbd-days' + (no ? '' : ' fbd-many') + '">' + h + '</div>';
    }
    function vMonth() {
      var a = new Date(today.getFullYear(), today.getMonth() + mo, 1), n = new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate(), h = '', first = true;
      for (var i = 1; i <= n; i++) {
        var d = new Date(a.getFullYear(), a.getMonth(), i), w = d.getDay(); if (w < 1 || w > 5) continue;
        if (first) { for (var b = 1; b < w; b++) h += '<span></span>'; first = false; }
        var l = on(d); h += '<div class="fbd-mc' + (y8(d) === y8(today) ? ' fbd-td' : '') + '"><small>' + i + '</small>' + (l.length ? l.slice(0, 6).map(function (k) { return face(k); }).join('') : '') + '</div>';
      }
      return nav('m', a.getFullYear() + '년 ' + (a.getMonth() + 1) + '월', mo >= 0) + '<div class="fbd-cal' + (no ? '' : ' fbd-many') + '">' + [1, 2, 3, 4, 5].map(function (i) { return '<b>' + DAYS[i] + '</b>'; }).join('') + h + '</div>';
    }
    function vStat() {
      var from = span === 'month' ? y8(new Date(today.getFullYear(), today.getMonth(), 1)) : '0', cnt = {}, wd = {}, why = {}, days = {}, all = 0;
      logs.forEach(function (l) { Object.keys(l).forEach(function (k) {
        if (k < from || k > y8(today)) return; var x = l[k], w = new Date(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6)).getDay();
        cnt[x.m] = (cnt[x.m] || 0) + 1; all++; days[k] = 1; (wd[w] = wd[w] || {})[x.m] = (wd[w][x.m] || 0) + 1; if (x.y != null) why[x.y] = (why[x.y] || 0) + 1;
      }); });
      function top(c) { return RT().MOODS.filter(function (k) { return c && c[k]; }).sort(function (a, b) { return c[b] - c[a]; }); }
      var seg = '<div class="fbd-seg" role="group" aria-label="모으는 기간">' + [['month', '이번 달'], ['term', '이번 학기']].map(function (x) { return '<button type="button" class="fbd-gb' + (span === x[0] ? ' fbd-on' : '') + '" data-k="s-' + x[0] + '" aria-pressed="' + (span === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
      if (!all) return seg + '<p class="fbd-none">아직 고른 마음이 없어요.</p>';
      var best = top(cnt), mx = cnt[best[0]], ties = best.filter(function (k) { return cnt[k] === mx; });
      return seg + '<div class="fbd-stat"><section class="fbd-c fbd-hero"><h4>가장 많이 고른 마음</h4><div>' + ties.slice(0, 3).map(function (k) { return face(k); }).join('') + '</div><b>' + ties.slice(0, 3).map(function (k) { return RT().moodName(k); }).join(', ') + '</b><small>' + Object.keys(days).length + '일 동안 ' + all + '번 골랐어요</small></section>' +
        '<section class="fbd-c"><h4>마음마다 몇 번</h4><div class="fbd-bars">' + RT().MOODS.filter(function (k) { return cnt[k]; }).map(function (k) { return '<div role="img" aria-label="' + RT().moodName(k) + ' ' + cnt[k] + '번">' + face(k) + '<span>' + RT().moodName(k) + '</span><i><u style="width:' + (cnt[k] * 100 / mx).toFixed(1) + '%"></u></i><b>' + cnt[k] + '번</b></div>'; }).join('') + '</div></section>' +
        '<section class="fbd-c"><h4>요일마다 많이 고른 마음</h4><div class="fbd-wds">' + [1, 2, 3, 4, 5].map(function (w) { var t = top(wd[w]); return '<div>' + face(t[0] || '') + '<b>' + DAYS[w] + '</b><small>' + (t[0] ? wd[w][t[0]] + '번' : '') + '</small></div>'; }).join('') + '</div></section>' +
        (no && Object.keys(why).length ? '<section class="fbd-c"><h4>까닭</h4><p class="fbd-ys">' + Object.keys(why).sort(function (a, b) { return why[b] - why[a]; }).map(function (i) { return '<span>' + esc(RT().WHY[i]) + ' <b>' + why[i] + '번</b></span>'; }).join('') + '</p></section>' : '') + '</div>';
    }
    function paint(focus) {
      S.tools('<div class="fbd-seg fbd-tabs" role="group" aria-label="마음 보기">' + TABS.map(function (t) { return '<button type="button" class="fbd-gb' + (tab === t[0] ? ' fbd-on' : '') + '" data-k="t-' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>');
      S.body.innerHTML = '<div class="fbd-mb fbd-mb-' + tab + '">' + (tab === 'today' ? vToday() : tab === 'week' ? vWeek() : tab === 'month' ? vMonth() : vStat()) + '</div>';
      var f = focus && S.el.querySelector('[data-k="' + focus + '"]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    }
    paint(); return true;
  }
  G.JMFlagMood = { open: open };
})(window);
