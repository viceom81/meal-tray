/*
 * activity.js — 「오늘의 달력 활동」 (서울정문학교 정문학교 상황판 · 전자칠판 16:9)
 * ------------------------------------------------------------
 *   JMCalActivity.open(container, {   // (상황판에 JMCalLevel 이 있으면 공통 수준 틀 활동으로 넘겨요 · legacy:true 면 이 창)
 *     date:  Date,                     // 오늘(상황판의 ?date= 점검값을 넘겨요)
 *     speak: function (text) {},       // 상황판 음성(소리·음성 설정을 따라요). 없으면 브라우저 음성
 *     chime: function () {},           // 칭찬 소리
 *     onClose: function () {},
 *     onPpt: function (ctx) {}         // 'PPT 내려받기' 단추
 *   }) → { close, go, state, info }
 * 순서: 몇 월 → 며칠 → 무슨 요일 → 어제·오늘·내일 → 이번 달 달력 → 다가오는 일 → 정리
 * 선생님: 아래 점·앞으로/다음으로 건너뛰기, '정답 보기', 왼쪽 위 달력 그림 = 교사 설정(단계·난이도·우리 반 일정).
 * 그림은 모두 직접 그린 SVG(art.js)와 학교 캐릭터 정이·무니(weather/img/mascot)예요.
 */
(function (global) {
  'use strict';
  var ROOT = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/js\/[^\/]*$/, '') : ''; })();
  var A = global.JMCalArt, D = global.JMCalData;
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var STEP_IDS = ['month', 'date', 'weekday', 'yttm', 'cal', 'events'];
  var STEP_NAME = { month: '몇 월', date: '며칠', weekday: '무슨 요일', yttm: '어제·오늘·내일', cal: '이번 달 달력', events: '다가오는 일', final: '정리' };
  var PRAISE = ['잘했어요!', '맞았어요!', '최고예요!', '멋져요!'];
  var CONF = ['#FFD45C', '#FF8FA3', '#00B0F0', '#8ED1C0', '#C9B6E4'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(correct, pool, n) { var o = shuffle(pool.filter(function (x) { return x !== correct; })).slice(0, n - 1); return o.concat([correct]).sort(function (a, b) { return pool.indexOf(a) - pool.indexOf(b); }); }
  function svgI(name) { return (A.ICONS[name] || A.ICONS.event); }
  var X_SVG = '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var SAY_SVG = '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  function arrow(dir) { return '<svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="' + (dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7') + '"/></svg>'; }

  var AC = null;
  function ownChime() {
    try {
      AC = AC || new (global.AudioContext || global.webkitAudioContext)();
      var t = AC.currentTime;
      [[784, 0], [1047, 0.13], [1319, 0.26]].forEach(function (n) {
        var o = AC.createOscillator(), g = AC.createGain();
        o.type = 'sine'; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t + n[1]); g.gain.exponentialRampToValueAtTime(0.22, t + n[1] + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + n[1] + 0.5);
        o.connect(g); g.connect(AC.destination); o.start(t + n[1]); o.stop(t + n[1] + 0.55);
      });
    } catch (e) {}
  }
  function ownSpeak(text) {
    try {
      var sy = global.speechSynthesis; if (!sy) return; sy.cancel();
      var u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.9;
      var J = global.JMVoice && global.JMVoice.chosen && global.JMVoice.chosen();
      var v = J && J.voice ? J.voice : (sy.getVoices() || []).filter(function (x) { return /^ko/i.test(x.lang); })[0]; if (v) u.voice = v;
      setTimeout(function () { sy.speak(u); }, 60);
    } catch (e) {}
  }

  function open(container, options) {
    options = options || {};
    // 상황판(weather/index.html)에 공통 수준 틀 달력 활동(JMCalLevel · 쉬움·보통·어려움)이 올라와 있으면 그쪽으로 — {legacy:true} 면 이 예전 6단계 창
    if (!options.legacy && global.JMCalLevel && typeof global.JMCalLevel.open === 'function') { var lv = global.JMCalLevel.open(container, options); if (lv) return lv; }
    var today = options.date ? new Date(options.date.getFullYear(), options.date.getMonth(), options.date.getDate()) : new Date();
    today.setHours(0, 0, 0, 0);
    var yest = D.addDays(today, -1), tomo = D.addDays(today, 1);
    var set = D.settings();
    var st = { i: 0, solved: {}, info: null, timers: [], closed: false, answer: null, logged: {} };
    // 상황판 통계(이 기기에만·짧은 이름표만): activity:calendar_start|step|done
    function usage(d) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'activity', detail: d } })); } catch (e) {} }
    usage('calendar_start');
    var MASCOT = ROOT + '../weather/img/mascot/';

    var root = document.createElement('div');
    root.className = 'jmcal';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '오늘의 달력 활동');
    root.innerHTML =
      '<div class="jc-stage">' +
      '<header class="jc-head">' +
      '<button type="button" class="jc-logo" data-act="settings" aria-label="교사 설정">' + A.ICONS.calendar + '</button>' +
      '<div class="jc-title"><span class="jc-q" aria-live="polite"></span><span class="jc-dots"></span></div>' +
      '<button type="button" class="jc-round" data-act="say" aria-label="다시 듣기">' + SAY_SVG + '</button>' +
      '<button type="button" class="jc-round" data-act="close" aria-label="닫기">' + X_SVG + '</button>' +
      '</header>' +
      '<div class="jc-line" hidden></div>' +
      '<main class="jc-main"></main>' +
      '<footer class="jc-foot">' +
      '<button type="button" class="jc-nav jc-prev" data-act="prev">' + arrow(-1) + '이전</button>' +
      '<span class="jc-tag" hidden></span>' +
      '<span class="jc-grow"></span>' +
      '<button type="button" class="jc-small-btn" data-act="answer">정답 보기</button>' +
      '<button type="button" class="jc-small-btn" data-act="ppt"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>PPT</button>' +
      '<button type="button" class="jc-nav jc-next" data-act="next">다음' + arrow(1) + '</button>' +
      '</footer>' +
      '<div class="jc-praise" hidden></div>' +
      '<div class="jc-panel" hidden></div>' +
      '</div>';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(root);
    var stage = root.querySelector('.jc-stage'), main = root.querySelector('.jc-main');
    var $ = function (sel) { return root.querySelector(sel); };

    function fit() {
      var w = root.clientWidth, h = root.clientHeight; if (!w || !h) return;
      var s = Math.min(w / 1920, h / 1080);
      stage.style.transform = 'translate(' + ((w - 1920 * s) / 2) + 'px,' + ((h - 1080 * s) / 2) + 'px) scale(' + s + ')';
    }
    var ro = global.ResizeObserver ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(root); else global.addEventListener('resize', fit);
    fit();

    function speak(text) { if (!text) return; if (options.speak) { try { options.speak(text); } catch (e) {} } else ownSpeak(text); }
    function chime() { if (options.chime) { try { options.chime(); } catch (e) {} } else if (!options.speak) ownChime(); }
    function later(fn, ms) { var t = setTimeout(function () { if (!st.closed) fn(); }, ms); st.timers.push(t); return t; }

    function loadInfo(force) {
      return D.load(today, { force: force }).then(function (info) {
        st.info = info;
        if (!st.closed && /cal|events|final/.test(cur())) render();
        return info;
      });
    }
    loadInfo(false);

    function steps() { var l = STEP_IDS.filter(function (k) { return set.steps[k] !== false; }); l.push('final'); return l; }
    function cur() { return steps()[st.i]; }
    function upcoming() { return st.info ? D.upcoming(st.info, today, 4, 60) : []; }

    function setQ(t) { $('.jc-q').textContent = t; }
    function setTag(t) { var g = $('.jc-tag'); g.hidden = !t; g.textContent = t || ''; }
    function dots() {
      Object.keys(st.solved).forEach(function (k) { if (st.solved[k] && k !== 'final' && !st.logged[k]) { st.logged[k] = 1; usage('calendar_step'); } });
      $('.jc-dots').innerHTML = steps().map(function (k, i) {
        return '<button type="button" class="jc-dot' + (i === st.i ? ' on' : '') + (st.solved[k] ? ' done' : '') + '" data-go="' + i + '" aria-label="' + STEP_NAME[k] + '" title="' + STEP_NAME[k] + '"></button>';
      }).join('');
    }
    function srcTag() {
      var s = st.info && st.info.source;
      if (s === 'none') setTag('학교 일정을 받지 못했어요 · 공휴일만 보여요');
      else if (s === 'stale') setTag('지난번에 받은 학교 일정');
      else if (st.info && st.info.cls && st.info.cls.label && set.gradeOnly && st.info.cls.grade) setTag(st.info.cls.label + ' · 우리 학년 일정');
    }
    function render() {
      var k = cur();
      st.answer = null;
      main.className = 'jc-main jc-s-' + k;
      setLine(k);
      $('.jc-prev').style.visibility = st.i === 0 ? 'hidden' : 'visible';
      $('.jc-next').style.visibility = k === 'final' ? 'hidden' : 'visible';
      $('[data-act=answer]').style.visibility = /month|date|weekday|yttm|cal/.test(k) ? 'visible' : 'hidden';
      $('.jc-next').classList.remove('glow');
      setTag('');
      dots();
      VIEWS[k]();
    }
    // ===== 맨 위 「오늘 12월 5일 토요일」 한 줄(정리 화면 빼고 모든 질문 화면에 고정) =====
    var DL = D.dateLine(today);
    var EM = { month: ['m'], date: ['d'], weekday: ['w'], yttm: ['d', 'w'], cal: ['d'], events: [] };
    function lineOn(k) { return k !== 'final'; }
    function setLine(k) {
      var L = $('.jc-line'), on = lineOn(k);
      L.hidden = !on; stage.classList.toggle('has-line', on);
      if (!on) { L.innerHTML = ''; return; }
      var mode = set.lineMode || 'always', first = steps()[0] === k;
      var em = mode === 'off' ? [] : (mode === 'first' && !first ? [] : EM[k] || []);
      L.setAttribute('aria-label', DL.text);
      L.innerHTML = '<span class="jl-t">오늘</span> ' + [['m', DL.m], ['d', DL.d], ['w', DL.w]].map(function (p) {
        return '<b class="jl-' + p[0] + (em.indexOf(p[0]) >= 0 ? ' em' : '') + '">' + p[1] + '</b>';
      }).join(' ');
    }
    // 첫 오답: 맞는 부분을 더 크게 반짝여서 가리켜요(설정이 '안 보이게'여도)
    function pointLine(k) {
      var L = $('.jc-line'); if (!L || L.hidden) return;
      (EM[k] || []).forEach(function (p) { var b = L.querySelector('.jl-' + p); if (b) { b.classList.add('em', 'point'); } });
    }
    function sayNow() { var k = cur(), f = SAY[k]; var s = f && f(); if (s) speak((lineOn(k) ? DL.say + ' ' : '') + s); }
    function go(i) {
      var l = steps(); i = Math.max(0, Math.min(l.length - 1, i));
      st.timers.forEach(clearTimeout); st.timers = [];
      hidePraise();
      st.i = i; render();
      later(sayNow, 300);
    }

    function praise(stepKey, extraSay) {
      st.solved[stepKey] = true; dots();
      var w = PRAISE[Math.floor(Math.random() * PRAISE.length)];
      var p = $('.jc-praise'), conf = '';
      for (var i = 0; i < 18; i++) conf += '<i style="left:' + (5 + Math.random() * 90).toFixed(1) + '%;animation-delay:' + (Math.random() * .3).toFixed(2) + 's;background:' + CONF[i % 5] + '"></i>';
      p.innerHTML = '<div class="jc-pr-box"><img class="jc-pr-masc" src="' + MASCOT + 'mascot_hover.png" alt="정이와 무니"><span class="jc-pr-word">' + w + '</span></div>' + conf;
      p.hidden = false;
      chime();
      later(function () { speak(w + (extraSay ? ' ' + extraSay : '')); }, 350);
      later(hidePraise, 1900);
      $('.jc-next').classList.add('glow');
      if (set.autoNext && stepKey !== 'final') later(function () { if (cur() === stepKey) go(st.i + 1); }, 3600);
    }
    function hidePraise() { var p = $('.jc-praise'); if (p) p.hidden = true; }
    function wrong(btn, correctSel, again) {
      btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake', 'nope');
      later(function () { btn.classList.remove('nope'); }, 900);
      var c = main.querySelector(correctSel); if (c) c.classList.add('hint');
      pointLine(cur());
      speak(again || '다시 찾아볼까요?');
    }
    function bindChoices(sel, attr, correct, stepKey, okSay, noSay) {
      main.querySelectorAll(sel).forEach(function (b) {
        b.addEventListener('click', function () {
          if (String(b.getAttribute(attr)) === String(correct)) { b.classList.add('right'); praise(stepKey, okSay); }
          else wrong(b, '[' + attr + '="' + correct + '"]', noSay(b.getAttribute(attr)));
        });
      });
      st.answer = function () { var c = main.querySelector('[' + attr + '="' + correct + '"]'); if (c) { c.classList.add('right'); praise(stepKey, okSay); } };
    }

    var m = today.getMonth() + 1, dnum = today.getDate(), wd = today.getDay();
    var SAY = {
      month: function () { return '오늘은 몇 월이에요?'; },
      date: function () { return '오늘은 며칠이에요?'; },
      weekday: function () { return '오늘은 무슨 요일이에요?'; },
      yttm: function () { return '어제, 오늘, 내일을 알아봐요. 오늘을 눌러 보세요.'; },
      cal: function () { return m + '월 달력이에요. 오늘을 찾아 눌러 보세요.'; },
      events: function () { var u = upcoming(); return u.length ? '다가오는 일을 알아봐요. ' + u.map(function (e) { return e.say; }).join(' ') : '앞으로 두 달 동안 학교 일정이 없어요.'; },
      final: function () { return summary(); }
    };
    function summary() {
      var s = '오늘은 ' + D.ieyo(m + '월 ' + dnum + '일 ' + DAYS[wd] + '요일') + '.';
      var u = set.steps.events !== false ? upcoming()[0] : null;
      if (u) s += ' ' + u.say;
      return s;
    }

    var VIEWS = {
      month: function () {
        setQ('오늘은 몇 월이에요?');
        var all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], list = set.level === 'easy' ? pick(m, all, 3) : all;
        main.innerHTML = '<div class="jc-grid jc-months n' + list.length + '">' + list.map(function (x) {
          var se = A.seasonOf(x);
          return '<button type="button" class="jc-card jc-mcard" data-m="' + x + '" style="background:' + A.SEASON_BG[se] + '"><span class="jc-pic">' + A.SEASON_PIC[se] + '</span><span class="jc-big">' + x + '<small>월</small></span></button>';
        }).join('') + '</div>';
        bindChoices('.jc-mcard', 'data-m', m, 'month', '오늘은 ' + m + '월이에요.', function () { return '다시 생각해 볼까요?'; });
      },
      date: function () {
        setQ('오늘은 며칠이에요?');
        var last = new Date(today.getFullYear(), m, 0).getDate(), pool = [], n = set.level === 'easy' ? 3 : 5;
        for (var x = Math.max(1, dnum - 6); x <= Math.min(last, dnum + 6); x++) pool.push(x);
        var list = pick(dnum, pool, n);
        main.innerHTML = '<div class="jc-datebox"><div class="jc-tear"><span class="jc-tear-m">' + m + '월</span><span class="jc-tear-q">?</span><span class="jc-tear-d">일</span></div>' +
          '<div class="jc-grid jc-dates n' + list.length + '">' + list.map(function (x) {
            return '<button type="button" class="jc-card jc-dcard" data-d="' + x + '"><span class="jc-big">' + x + '<small>일</small></span></button>';
          }).join('') + '</div></div>';
        bindChoices('.jc-dcard', 'data-d', dnum, 'date', '오늘은 ' + dnum + '일이에요.', function (v) { return v + '일이 아니에요. 다시 골라 볼까요?'; });
      },
      weekday: function () {
        setQ('오늘은 무슨 요일이에요?');
        var all = [0, 1, 2, 3, 4, 5, 6], list = set.level === 'easy' ? pick(wd, all, 3) : all;
        main.innerHTML = '<div class="jc-grid jc-wds n' + list.length + '">' + list.map(function (i) {
          return '<button type="button" class="jc-card jc-wcard" data-w="' + i + '" style="background:' + A.WD[i].bg + '"><span class="jc-pic">' + A.wdPic(i) + '</span><span class="jc-big" style="color:' + A.WD[i].c + '">' + DAYS[i] + '</span><span class="jc-sub" style="color:' + A.WD[i].c + '">요일</span></button>';
        }).join('') + '</div>';
        bindChoices('.jc-wcard', 'data-w', wd, 'weekday', '오늘은 ' + DAYS[wd] + '요일이에요.', function (v) { return DAYS[+v] + '요일이 아니에요. 다시 골라 볼까요?'; });
      },
      yttm: function () {
        setQ('어제 · 오늘 · 내일');
        function card(cls, label, d, word) {
          var i = d.getDay(), off = st.info ? D.offName(st.info, d) : '';
          return '<button type="button" class="jc-card jc-ycard ' + cls + '" data-y="' + cls + '"><span class="jc-ylabel">' + label + '</span>' +
            '<span class="jc-ydate">' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일</span>' +
            '<span class="jc-yw" style="color:' + A.WD[i].c + ';background:' + A.WD[i].bg + '">' + A.wdPic(i, 64) + DAYS[i] + '요일</span>' +
            (off && off !== '주말' ? '<span class="jc-yoff">' + esc(off) + '</span>' : '') +
            '<span class="jc-say-s" hidden>' + esc(word) + '</span></button>';
        }
        main.innerHTML = '<div class="jc-ytt">' +
          card('y', '어제', yest, '어제는 ' + D.mdw(yest) + '이었어요.') + '<span class="jc-arrow">' + arrowR() + '</span>' +
          card('t', '오늘', today, '오늘은 ' + D.ieyo(D.mdw(today)) + '.') + '<span class="jc-arrow">' + arrowR() + '</span>' +
          card('m', '내일', tomo, '내일은 ' + D.ieyo(D.mdw(tomo)) + '.') + '</div>';
        main.querySelectorAll('.jc-ycard').forEach(function (b) {
          b.addEventListener('click', function () {
            var s = b.querySelector('.jc-say-s').textContent;
            if (b.dataset.y === 't') { b.classList.add('right'); praise('yttm', s); }
            else { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); speak(s); }
          });
        });
        st.answer = function () { speak('어제는 ' + D.mdw(yest) + '이었어요. 오늘은 ' + D.ieyo(D.mdw(today)) + '. 내일은 ' + D.ieyo(D.mdw(tomo)) + '.'); var t = main.querySelector('.jc-ycard.t'); if (t) t.classList.add('right'); st.solved.yttm = true; dots(); $('.jc-next').classList.add('glow'); };
      },
      cal: function () {
        setQ(m + '월 달력 · 오늘을 찾아요');
        if (!st.info) { main.innerHTML = '<div class="jc-wait">학교 일정을 불러오고 있어요…</div>'; }
        else srcTag();
        var y = today.getFullYear(), mo = today.getMonth();
        var first = new Date(y, mo, 1).getDay(), last = new Date(y, mo + 1, 0).getDate(), rows = Math.ceil((first + last) / 7);
        var h = '<div class="jc-mcal r' + rows + '"><div class="jc-cal-grid">';
        DAYS.forEach(function (d, i) { h += '<span class="jc-wd w' + i + '">' + d + '</span>'; });
        var legend = [], seenL = {};
        for (var c = 0; c < rows * 7; c++) {
          var day = c - first + 1, w = c % 7;
          if (day < 1 || day > last) { h += '<span class="jc-blank"></span>'; continue; }
          var dt = new Date(y, mo, day), evs = st.info ? D.eventsOn(st.info, dt) : [], e = evs[0];
          var off = st.info && st.info.off[D.ymd(dt)];
          if (e && !seenL[e.name]) { seenL[e.name] = 1; legend.push({ e: e, day: day }); }
          h += '<button type="button" class="jc-day w' + w + (off ? ' off' : '') + (day === dnum ? ' today' : '') + (D.ymd(dt) < D.ymd(today) ? ' past' : '') + '" data-day="' + day + '">' +
            '<span class="jc-dn">' + day + '</span>' +
            (e ? '<span class="jc-dev"><span class="jc-evic">' + svgI(e.type) + '</span><span class="jc-evt">' + esc(shortName(e.name)) + '</span></span>' : '') +
            (day === dnum ? '<span class="jc-today-tag">오늘</span>' : '') + '</button>';
        }
        h += '</div><aside class="jc-legend"><h3>' + (mo + 1) + '월 학교 일정</h3>' +
          (legend.length ? '<ul>' + legend.slice(0, 7).map(function (L) {
            return '<li class="' + (L.e.off ? 'off' : '') + (L.day < dnum && L.e.end < D.ymd(today) ? ' past' : '') + '"><span class="jc-li-ic">' + svgI(L.e.type) + '</span><b>' + L.day + '일</b><span>' + esc(L.e.name) + '</span></li>';
          }).join('') + '</ul>' : '<p class="jc-none">' + (st.info ? '이번 달 학교 일정이 없어요' : '…') + '</p>') + '</aside></div>';
        main.innerHTML = h;
        main.querySelectorAll('.jc-day').forEach(function (b) {
          b.addEventListener('click', function () {
            var dd = +b.dataset.day, dt = new Date(y, mo, dd);
            if (dd === dnum) { b.classList.add('right'); praise('cal', '오늘은 여기예요. ' + (st.info ? D.dayLine(st.info, dt) : '')); }
            else { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); speak(st.info ? D.dayLine(st.info, dt) : D.ieyo(D.mdw(dt)) + '.'); }
          });
        });
        st.answer = function () { var t = main.querySelector('.jc-day.today'); if (t) { t.classList.add('right'); praise('cal', '오늘은 여기예요. ' + (st.info ? D.dayLine(st.info, today) : '')); } };
      },
      events: function () {
        setQ('다가오는 일');
        if (!st.info) { main.innerHTML = '<div class="jc-wait">학교 일정을 불러오고 있어요…</div>'; return; }
        srcTag();
        var u = upcoming();
        if (!u.length) { main.innerHTML = '<div class="jc-wait">앞으로 두 달 동안 학교 일정이 없어요</div>'; return; }
        main.innerHTML = '<div class="jc-evs n' + u.length + '">' + u.map(function (e, i) {
          var d = D.parseYmd(e.start), isDate = !e.ongoing && e.dday > 1;
          return '<button type="button" class="jc-card jc-ev t-' + e.type + '" data-i="' + i + '">' +
            '<span class="jc-badge' + (e.dday <= 1 ? ' soon' : '') + '">' + esc(e.badge) + '</span>' +
            '<span class="jc-evpic">' + svgI(e.type) + '</span>' +
            '<span class="jc-evname">' + esc(e.name) + '</span>' +
            '<span class="jc-evdate">' + (e.ongoing ? '~ ' + D.md(D.parseYmd(e.end)) + '까지' : isDate ? ['일','월','화','수','목','금','토'][d.getDay()] + '요일' : D.mdw(d)) + '</span>' +
            (e.from === 'class' ? '<span class="jc-mine">우리 반</span>' : '') + '</button>';
        }).join('') + '</div>';
        main.querySelectorAll('.jc-ev').forEach(function (b) {
          b.addEventListener('click', function () {
            var e = u[+b.dataset.i]; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
            if (!st.solved.events) praise('events', e.say); else speak(e.say);
          });
        });
        if (global.EvtMedia) global.EvtMedia.decorateCards(main, u, today); // 행사 자료가 있으면 카드에 작은 그림(누르면 큰 화면)
      },
      final: function () {
        setQ('오늘의 달력 끝!');
        st.solved.final = true; dots();
        if (!st.logged.final) { st.logged.final = 1; usage('calendar_done'); }
        var u = set.steps.events !== false ? upcoming()[0] : null;
        main.innerHTML = '<div class="jc-final">' +
          '<img class="jc-final-masc" src="' + MASCOT + 'mascot_hover.png" alt="정이와 무니">' +
          '<div class="jc-card jc-sum"><span class="jc-sum-l1">오늘은</span>' +
          '<span class="jc-sum-date"><b>' + m + '</b>월 <b>' + dnum + '</b>일 <b class="wd" style="color:' + A.WD[wd].c + ';background:' + A.WD[wd].bg + '">' + DAYS[wd] + '요일</b></span>' +
          (u ? '<span class="jc-sum-e"><span class="jc-mini">' + svgI(u.type) + '</span>' + esc(u.short) + '</span>' : '') +
          '</div>' +
          '<div class="jc-fbtns"><button type="button" class="jc-fbtn" data-act="say">다시 듣기</button>' +
          '<button type="button" class="jc-fbtn" data-act="restart">처음부터</button>' +
          '<button type="button" class="jc-fbtn blue" data-act="close">끝내기</button></div></div>';
        var p = $('.jc-praise'), conf = '';
        for (var k = 0; k < 26; k++) conf += '<i style="left:' + (3 + Math.random() * 94).toFixed(1) + '%;animation-delay:' + (Math.random() * .6).toFixed(2) + 's;background:' + CONF[k % 5] + '"></i>';
        p.innerHTML = conf; p.hidden = false; later(hidePraise, 2200);
        chime();
      }
    };
    function shortName(n) { n = String(n).replace(/\s+/g, ''); return n.length > 6 ? n.slice(0, 5) + '…' : n; }
    function arrowR() { return '<svg width="70" height="70" viewBox="0 0 24 24" fill="none" stroke="#00B0F0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>'; }

    // ===== 교사 설정 =====
    var TYPE_OPT = [['birthday', '생일'], ['fieldtrip', '체험학습'], ['show', '공연'], ['event', '행사'], ['closure', '쉬는 날']];
    function openSettings() {
      var p = $('.jc-panel'), info = st.info;
      var rows = (set.classEvents || []).map(function (x, i) {
        return '<li><span>' + esc(x.date) + '</span><span class="nm">' + esc(x.name) + '</span><span class="ty">' + esc(A.EVENT_WORD[x.type] || '') + (x.yearly ? ' · 해마다' : '') + '</span><button type="button" data-del="' + i + '">지우기</button></li>';
      }).join('') || '<li class="empty">아직 없어요</li>';
      var srcWord = !info ? '불러오는 중' : { live: '나이스에서 방금 받았어요', cache: '오늘 받아 둔 자료예요', stale: '일부는 지난번 자료예요(나이스 연결 실패)', none: '나이스에 연결하지 못했어요 — 공휴일만 보여요' }[info.source];
      var cls = D.classInfo();
      p.innerHTML = '<div class="jc-pbox"><div class="jc-phead"><b>교사 설정</b><button type="button" class="jc-round" data-pclose aria-label="설정 닫기">' + X_SVG + '</button></div>' +
        '<div class="jc-pcols"><div>' +
        '<h4>단계 고르기</h4><div class="jc-checks">' + STEP_IDS.map(function (k) { return '<label><input type="checkbox" data-step="' + k + '"' + (set.steps[k] !== false ? ' checked' : '') + '>' + STEP_NAME[k] + '</label>'; }).join('') + '</div>' +
        '<h4>난이도</h4><div class="jc-checks"><label><input type="radio" name="jclv" value="easy"' + (set.level === 'easy' ? ' checked' : '') + '>쉬움 (3개 중 고르기)</label><label><input type="radio" name="jclv" value="normal"' + (set.level !== 'easy' ? ' checked' : '') + '>보통 (더 많이 보기)</label></div>' +
        '<h4>맨 위 날짜 줄 강조</h4><div class="jc-checks">' + [['always', '문제마다 맞는 부분 강조'], ['first', '첫 단계만 강조'], ['off', '강조 없음(오답 때만)']].map(function (o) { return '<label><input type="radio" name="jcln" value="' + o[0] + '"' + ((set.lineMode || 'always') === o[0] ? ' checked' : '') + '>' + o[1] + '</label>'; }).join('') + '</div>' +
        '<h4>넘기기</h4><div class="jc-checks"><label><input type="checkbox" data-opt="autoNext"' + (set.autoNext ? ' checked' : '') + '>맞히면 저절로 다음</label></div>' +
        '<h4>학교 일정 (나이스 학사일정)</h4>' +
        '<p class="jc-small">우리 반: <b>' + esc(cls.label || '아직 안 정했어요(상황판 시간표에서 정해요)') + '</b> · ' + esc(cls.neis || '학교 전체') + ' 일정</p>' +
        '<div class="jc-checks"><label><input type="checkbox" data-opt="gradeOnly"' + (set.gradeOnly ? ' checked' : '') + '>우리 학년 행사만 보기</label><button type="button" data-reload>새로 받기</button></div>' +
        '<p class="jc-small">지금: ' + esc(srcWord) + '</p>' +
        '</div><div>' +
        '<h4>우리 반 일정 (이 컴퓨터에만 저장)</h4><ul class="jc-mylist">' + rows + '</ul>' +
        '<div class="jc-add"><input type="date" data-new="date" value="' + D.ymd(today).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3') + '"><input type="text" data-new="name" placeholder="예: 친구 생일 잔치" maxlength="20">' +
        '<select data-new="type">' + TYPE_OPT.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select>' +
        '<label><input type="checkbox" data-new="yearly">해마다</label><button type="button" data-add>넣기</button></div>' +
        '<p class="jc-small">학생 이름 대신 \'친구 생일\'처럼 적어 주세요. 이 목록은 이 브라우저에만 저장되고 인터넷에 올라가지 않아요.</p>' +
        '</div></div></div>';
      p.hidden = false;
      p.querySelector('[data-pclose]').onclick = function () { p.hidden = true; st.i = Math.min(st.i, steps().length - 1); render(); };
      p.querySelectorAll('[data-step]').forEach(function (c) { c.onchange = function () { set.steps[c.dataset.step] = c.checked; D.saveSettings(set); }; });
      p.querySelectorAll('[name=jclv]').forEach(function (c) { c.onchange = function () { set.level = c.value; D.saveSettings(set); }; });
      p.querySelectorAll('[name=jcln]').forEach(function (c) { c.onchange = function () { set.lineMode = c.value; D.saveSettings(set); }; });
      p.querySelectorAll('[data-opt]').forEach(function (c) {
        c.onchange = function () { set[c.dataset.opt] = c.checked; D.saveSettings(set); if (c.dataset.opt === 'gradeOnly') loadInfo(false).then(openSettings); };
      });
      p.querySelector('[data-reload]').onclick = function () { st.info = null; openSettings(); loadInfo(true).then(openSettings); };
      p.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { set.classEvents.splice(+b.dataset.del, 1); D.saveSettings(set); loadInfo(false).then(openSettings); }; });
      p.querySelector('[data-add]').onclick = function () {
        var g = function (k) { return p.querySelector('[data-new="' + k + '"]'); };
        var name = g('name').value.trim(), date = g('date').value;
        if (!name || !date) { g('name').focus(); return; }
        set.classEvents.push({ date: date, name: name, type: g('type').value, yearly: g('yearly').checked });
        D.saveSettings(set); loadInfo(false).then(openSettings);
      };
    }

    root.addEventListener('click', function (e) {
      var a = e.target.closest('[data-act],[data-go]'); if (!a || !root.contains(a)) return;
      if (a.dataset.go != null) { go(+a.dataset.go); return; }
      var act = a.dataset.act;
      if (act === 'next') go(st.i + 1);
      else if (act === 'prev') go(st.i - 1);
      else if (act === 'say') sayNow();
      else if (act === 'close') close();
      else if (act === 'restart') { st.solved = {}; st.logged = {}; usage('calendar_start'); go(0); }
      else if (act === 'settings') openSettings();
      else if (act === 'answer') { if (st.answer) st.answer(); }
      else if (act === 'ppt') { if (options.onPpt) options.onPpt({ today: today, info: st.info, button: a }); }
    });
    function onKey(e) {
      if (!$('.jc-panel').hidden) return;
      if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') go(st.i + 1); else if (e.key === 'ArrowLeft') go(st.i - 1);
    }
    document.addEventListener('keydown', onKey);

    function close() {
      if (st.closed) return; st.closed = true;
      st.timers.forEach(clearTimeout);
      if (!options.speak) try { global.speechSynthesis && global.speechSynthesis.cancel(); } catch (e) {}
      document.removeEventListener('keydown', onKey);
      if (ro) ro.disconnect(); else global.removeEventListener('resize', fit);
      root.classList.add('out');
      setTimeout(function () { if (root.parentNode) root.parentNode.removeChild(root); }, 220);
      if (options.onClose) try { options.onClose(); } catch (e) {}
    }

    go(0);
    return { root: root, close: close, go: go, summary: summary, get step() { return cur(); }, get state() { return st; }, get info() { return st.info; } };
  }

  global.JMCalActivity = { open: open };
})(window);
