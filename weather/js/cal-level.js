/*
 * cal-level.js — 「달력 활동」을 공통 단계 틀(js/level-kit.js)로 여는 화면 연결 · window.JMCalLevel
 *   JMCalLevel.open(container, { level:1~3, date:Date, speak, chime, onClose }) — 쉬움 · 보통 · 어려움 (저장 jm.level.calact, 이 기기에만)
 *   예전 「오늘의 달력 활동」 창(calendar/js/activity.js)의 open() 맨 앞에서 이 파일이 있으면 이쪽으로 넘겨요 → 달력판·묶음 창·하루 열기·메인 단추가 모두 같은 수준 활동을 열어요.
 *   예전 6단계 창은 JMCalLevel.openLegacy(container, options) (= JMCalActivity.open(…, {legacy:true})).
 *   문항·정답은 js/cal-level-logic.js 한 곳. 달력 자료(달력판 data.js 의 load)·그림(art.js)은 이미 있는 것만 써요(새 외부 호출 없음).
 *   첫 사용(저장된 수준이 없을 때)에만 큰 그림 단추로 수준 고르는 창이 먼저 떠요. 거기서 고른 수준은 이 기기에 기억돼서(jm.level.calact) 다음부터는 바로 그 수준으로 시작해요.
 *   바꾸고 싶으면 활동 화면 아래 줄 가운데 「단계 바꾸기」 단추.
 */
(function (global) {
  'use strict';
  var Q = global.JMCalLevelLogic || (typeof require === 'function' ? require('./cal-level-logic.js') : null);
  var S = null, KIT = null, INST = null;
  function B() { return global.JMBoard || {}; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function KL() { return global.JMLevelKit && global.JMLevelKit.logic || null; }
  function steps() { return !!(global.JMCalSteps && global.JMCalSteps.enabled()); }
  function art() { return global.JMCalArt || null; }

  function ensureCss() {
    var d = global.document; if (!d || d.querySelector('link[href*="level-acts.css"]')) return;
    var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/level-acts.css' + (global.APP_V ? '?v=' + global.APP_V : ''); d.head.appendChild(l);
  }

  // ───────── 그림 ─────────
  function wdPic(i, size) { var A = art(); return A && A.wdPic ? A.wdPic(i, size || 120) : '<span class="lka-emo" aria-hidden="true">' + Q.DAYS[i] + '</span>'; }
  function wdColor(i) { var A = art(); return A && A.WD && A.WD[i] ? A.WD[i].c : '#5A5A5A'; }
  function wdBg(i) { var A = art(); return A && A.WD && A.WD[i] ? A.WD[i].bg : '#F2F2F2'; }
  function seasonPic(m) { var A = art(); return A && A.SEASON_PIC ? '<span class="lka-season" style="background:' + A.SEASON_BG[A.seasonOf(m)] + '">' + A.SEASON_PIC[A.seasonOf(m)] + '</span>' : '<span class="lka-emo" aria-hidden="true">' + m + '</span>'; }
  function optionsFor(q) {
    return q.options.map(function (o) {
      if (o.kind === 'wd') return { id: o.id, label: o.label, say: o.say, color: wdColor(o.wd), pic: '<span class="lka-wd" style="background:' + wdBg(o.wd) + '">' + wdPic(o.wd, 120) + '</span>' };
      if (o.kind === 'month') return { id: o.id, label: o.label, say: o.say, pic: seasonPic(o.num) };
      if (o.kind === 'date' && o.wd == null) return { id: o.id, label: o.label, say: o.say, pic: '<span class="lka-daynum">' + o.num + '<small>일</small></span>' };
      return { id: o.id, label: o.label, say: o.say, color: wdColor(o.wd), pic: '<span class="lka-daycard"><b>' + o.num + '<small>일</small></b><span class="lka-wdmini" style="background:' + wdBg(o.wd) + ';color:' + wdColor(o.wd) + '">' + Q.DAYS[o.wd] + '</span></span>' };
    });
  }
  function stageFor(q) {
    var t = S.today, h = '';
    if (q.level === 1) {
      var m = '<b>' + (t.getMonth() + 1) + '월</b>', qq = '<span class="lka-q">?</span>';
      // 한 가지만 물어봐요: 며칠 → 「12월 ?일」 · 요일 → 「? 요일」 · 월 → 「?월」
      h = '<div class="lka-sheet" aria-label="오늘 달력">' + (q.mark === 'month' ? qq + '<b>월</b>' : q.mark === 'date' ? m + qq + '<b>일</b>' : qq + '<b>요일</b>') + '</div>';
    } else if (q.level === 2) {
      h = '<div class="lka-slots" aria-label="어제 오늘 내일">' + q.slots.map(function (s) {
        return '<span class="lka-slot' + (s.done ? ' on' : s.now ? ' next' : '') + '"><i>' + s.word + '</i>' + (s.done ? '<span class="lka-mini"><b>' + esc(s.text) + '</b></span>' : '<span class="lka-q">?</span>') + '</span>';
      }).join('<span class="lka-arrow" aria-hidden="true">▶</span>') + '</div>';
    } else if (q.kind === 'week') {
      h = '<div class="lka-week" aria-label="이번 주">' + Q.weekOf(S.today).map(function (d) { return '<span class="lka-wk" style="background:' + wdBg(d.getDay()) + ';color:' + wdColor(d.getDay()) + '"><b>' + Q.DAYS[d.getDay()] + '</b><small>' + d.getDate() + '</small></span>'; }).join('') + '</div><div class="lka-ev">' + eventIcon(q.event) + '<b>' + esc(q.event.name) + '</b></div>';
    } else if (q.kind === 'trip' || q.kind === 'holiday') {
      h = '<div class="lka-ev big">' + eventIcon(q.event) + '<b>' + esc(q.event.name) + '</b><span class="lka-q">?</span></div>';
    } else {
      h = '<div class="lka-calc"><span class="lka-chip">오늘 ' + Q.md(S.today) + '</span><span class="lka-arrow" aria-hidden="true">▶</span><span class="lka-chip plus">+ ' + q.n + '일</span><span class="lka-arrow" aria-hidden="true">▶</span><span class="lka-q">?</span></div>';
    }
    return '<div class="lka-stage"><div class="lka-body">' + h + '</div></div>';
  }
  function eventIcon(e) { var A = art(); return A && A.ICONS && e ? '<span class="lka-evic">' + (A.ICONS[e.type] || A.ICONS.event || '') + '</span>' : ''; }

  // ───────── 틀 ─────────
  function spec() {
    return {
      id: Q.KIT_ID, name: '달력 활동', rememberPick: true, pickLabel: '단계 바꾸기',   // 고른 단계를 기억해 다음부터 바로 시작(바꾸기는 아래 줄 가운데 단추) · group 을 빼서 틀이 스스로 등록하지 않아요(등록은 이 파일의 register 한 곳)
      levels: Q.LEVELS.map(function (l) { return { id: l.id, name: l.name, icon: l.icon }; }),
      today: function () { var d = S.today; return { date: KL() ? KL().ymd(d) : Q.ymd(d), dateText: '오늘 ' + Q.md(d) + ' ' + Q.DAYS[d.getDay()] + '요일' }; },
      stimulus: function () { var d = S.today, t = '오늘 ' + Q.md(d) + ' ' + Q.DAYS[d.getDay()] + '요일'; return { text: t, say: '오늘은 ' + Q.iy(Q.md(d) + ' ' + Q.DAYS[d.getDay()] + '요일') + '.' }; },
      buildQuestion: function (level) {
        if (S.lastLevel !== level) { S.st = { pos: 0, k: 0 }; S.lastLevel = level; }
        var q = Q.buildQuestion(level, { today: S.today, info: S.info }, S.st); S.q = q; S.level = level;
        return { answer: q.answer, prompt: q.prompt, options: optionsFor(q), stageHtml: stageFor(q) };
      },
      speak: function (t) { if (S && S.opts.speak) { try { S.opts.speak(t); return; } catch (e) {} } var b = B(); if (b.speak) b.speak(t); else { try { var s = global.speechSynthesis; if (!s) return; s.cancel(); var u = new global.SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 0.9; s.speak(u); } catch (e) {} } },
      chime: function () { if (S && S.opts.chime) { try { S.opts.chime(); return; } catch (e) {} } var b = B(); if (b.chime) b.chime(); },
      onClose: function () { var f = S && S.opts.onClose; if (f) { try { f(); } catch (e) {} } }
    };
  }
  // 맞히면(틀 → jm-usage lk-right·lk-assist) 보통은 한 칸 앞으로, 쉬움·어려움은 다음 종류 문제로
  if (global.document) global.document.addEventListener('jm-usage', function (e) {
    var d = e && e.detail; if (!S || !d || (d.type !== 'lk-right' && d.type !== 'lk-assist') || String(d.detail).indexOf(Q.KIT_ID + '-L') !== 0) return;
    Q.advance(S.st, +String(d.detail).slice(-1));
  });

  /** options: { level:1~3, date:Date, speak, chime, onClose } — 반환: 틀의 { close, goTo, state, root } */
  function open(container, options) {
    options = options || {};
    if (steps()) return global.JMCalSteps.open(container, options);   // 정문은 8단계(js/cal-steps.js), 다른 학교는 아래 3수준 그대로
    var K = global.JMLevelKit; if (!K || !K.create) return null;
    ensureCss();
    var today = options.date ? new Date(options.date.getFullYear(), options.date.getMonth(), options.date.getDate()) : new Date(); today.setHours(0, 0, 0, 0);
    var rec = K.logic.loadRec(Q.KIT_ID, global.localStorage), want = Q.clampLevel(options.level);
    if (want) { rec.level = want; K.logic.saveRec(Q.KIT_ID, rec, global.localStorage); }
    var first = !want && !K.logic.clampLevel(rec.level, 3);
    S = { today: today, info: null, st: { pos: 0, k: 0 }, lastLevel: 0, q: null, level: 1, opts: options };
    var D = global.JMCalData, mine = S;   // 학교 일정은 이미 있는 달력 자료(나이스 + 공휴일)로 — 늦게 와도 다음 문제부터 써요
    if (D && D.load) { try { D.load(today).then(function (info) { if (S === mine) S.info = info; }, function () {}); } catch (e) {} }
    if (!KIT) KIT = K.create(spec());
    if (INST && INST.root && INST.root.parentNode) INST.close();
    INST = KIT.open(null, {});
    INST.root.classList.add('lka-root');   // 이 활동에서만 크게 보이는 모양(css/level-acts.css)
    if (first) { var p = INST.root.querySelector('[data-a="pick"]'); if (p) p.click(); }   // 처음에는 큰 그림 단추로 수준부터 골라요
    return INST;
  }
  function openLegacy(container, options) { return global.JMCalActivity && global.JMCalActivity.open ? global.JMCalActivity.open(container, Object.assign({}, options, { legacy: true })) : null; }

  // 하루 열기 등록부: 「달력 활동」을 수준 기록(jm.level.calact)이 보이는 항목으로 바꿔요. 열기 = 메인 화면 단추(JMBoard.act.calActivity)와 같은 함수.
  var regDone = false;
  function register() {
    var R = global.JMActivities; if (regDone || !R || typeof R.register !== 'function') return;
    try { R.register({ id: 'calact', name: '달력 활동', sub: steps() ? '씨앗 · 새싹 · 풀잎 · 나무 8단계' : '오늘 날짜 · 어제 오늘 내일 · 이번 주', icon: 'btn_calendar.png', group: '달력', order: 11, levelKey: 'jm.level.calact',
      open: function () { var a = B().act; if (!a || !a.calActivity) return false; a.calActivity(); return true; } }); regDone = true; } catch (e) {}
  }
  if (global.document) { global.document.addEventListener('jm-activities-ready', register); global.addEventListener('load', register); }
  register();

  var API = { open: open, openLegacy: openLegacy, register: register, logic: Q, _state: function () { return S ? { level: S.level, q: S.q, st: S.st, hasInfo: !!S.info } : null; } };
  global.JMCalLevel = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
