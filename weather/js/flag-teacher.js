/*
 * flag-teacher.js — 특수학급이 있는 학교 전용 「선생님」 서랍 · 칭찬 별 주기 · 친구 뽑기
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요). 여는 곳: 「오늘 우리 교실」·학생 화면의 「선생님」 단추(꾹).
 * 한 번 꾹 누르면 3분 동안 열려 있어서(js/flag-kit.js unlock) 그동안은 그냥 눌러도 돼요. 「잠그기」나 「상황판」을 누르면 바로 잠겨요.
 * 저장: 칭찬 별은 js/flag-routine.js 와 같은 자리(이 기기에만). 친구 뽑기는 저장하지 않아요. 인터넷 요청 없음.
 * API: window.JMFlagTeacher { btn(attr), jobs(r) → 할 일 수, open({ r, no, leave(), back(), slots(), lvl() }), stars({ back }), pick({ back }) }
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit; if (!KT) return;
  var D = G.document, esc = KT.esc, A = G.JMFlagActs;
  function RT() { return G.JMFlagRoutine; }
  function need(r) { var su = G.JMFlagSetup, a = []; if (su && su.isDone) for (var i = 1; i <= KT.count(r); i++) if (!su.isDone(r, i)) a.push(i); return a; }
  function bell() { var s = G.JMBellSet ? G.JMBellSet.status() : ''; return s === 'none' || s === 'stale' ? s : ''; }
  function jobs(r) { return KT.view().guest ? 0 : need(r).length + (bell() ? 1 : 0); }
  var LOCK = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path class="fbd-shk" d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  function btn(r) { var n = jobs(r), u = KT.unlocked(); return '<button type="button" class="fbd-pill fbd-lock' + (u ? ' fbd-un' : '') + '" data-hold="teacher" aria-label="선생님' + (u ? '' : ', 꾹 눌러서 열어요') + (n ? ', 할 일 ' + n + '개' : '') + '">' + LOCK + '<span>선생님</span>' + (n ? '<em>할 일 ' + n + '</em>' : '') + '</button>'; }

  function open(o) {
    var r = o.r, ov = D.createElement('div'); ov.className = 'fbd fbd-ov fbd-draw'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '선생님');
    function end() { ov.remove(); D.removeEventListener('keydown', key, true); }
    function key(e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); end(); } }
    function b(k, t, s) { return '<button type="button" class="fbd-di" data-d="' + k + '"><b>' + t + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</button>'; }
    function top(k, ic, t, s) { return '<button type="button" class="fbd-dt" data-d="' + k + '"><span>' + A.icon(ic) + '</span><b>' + t + '</b><small>' + s + '</small></button>'; }
    function sw(k, t, s, on) { return '<button type="button" class="fbd-di" data-d="v-' + k + '" role="switch" aria-checked="' + on + '"><b>' + t + '</b><small>' + s + '</small><i class="ftd-sw' + (on ? ' ftd-on' : '') + '" aria-hidden="true"></i></button>'; }
    function sec(t, h) { return '<h4>' + t + '</h4><div class="fbd-dg">' + h + '</div>'; }
    function paint() { // 위: 지금 쓸 것 세 가지를 크게 · 아래: 가끔 쓰는 것
      var v = KT.view(), nd = need(r), bl = bell(), nm = o.no ? esc(KT.label(r, o.no)) : '';
      ov.innerHTML = '<div class="fbd-dr' + (o.no ? ' fbd-dmini' : '') + '"><header><h3>선생님</h3><span class="fbd-sp"></span><button type="button" class="fbd-pill" data-d="lock">' + LOCK + '잠그기</button><button type="button" class="fbd-pill" data-back data-d="x">닫기</button></header><div class="fbd-scroll">' +
        (nd.length || bl ? '<h4>아직 안 한 일</h4><div class="fbd-dj">' + nd.map(function (i) { return '<button type="button" data-d="need-' + i + '"><span>' + KT.charH(r, i) + '</span>' + esc(KT.label(r, i)) + ' 정하기</button>'; }).join('') + (bl ? '<button type="button" data-d="bell">' + (bl === 'none' ? '시정표 확인하기' : '바뀐 시정표 확인하기') + '</button>' : '') + '</div>' : '') +
        '<h4>지금 쓸 것</h4><div class="fbd-dts">' + top('start', 'steps', '교시마다 공부 정하기', '다른 교시도 미리') + top('stars', 'star', '칭찬 별 주기', '누르면 별 하나') + top('off', 'home', '오늘 안 오는 친구', '결석, 행사') + '</div>' +
        (o.no ? sec(nm, b('lvl', '수준과 내 할 일') + b('slots', '칸 바꾸기') + b('mood', '마음 기록') + b('stu', '캐릭터와 반')).replace('fbd-dg', 'fbd-dg fbd-d4') : '') +
        sec('수업', b('plan', '활동 이어 하기', '차례대로 하나씩') + b('pick', '친구 뽑기', '모두 한 번씩') + b('board', '시간표 고치기', '바로 바뀌어요') + (o.no ? '' : b('slots', '우리 교실 칸', '프로그램, 주소')) + b('note', '알림장', '인쇄해서 나눠요') + b('paper', '담임께 한 장', '시간표, 카드')) +
        sec('화면', sw('nomood', '마음 보이기', '첫 화면에 기분', !v.nomood) + sw('guest', '손님 화면', '별칭을 가려요', v.guest) + sw('calm', '차분한 화면', '움직임과 소리', v.calm) + b('room', '교실 설정', '교실, 친구 수') + b('file', '설정 파일', '보관하기, 불러오기')) +
        '</div>' + KT.footClose('data-d="x"') + '</div>';
    }
    function out(fn) { end(); o.leave(); fn(); }
    ov.addEventListener('click', function (e) {
      if (e.target === ov) { end(); return; }
      var x = e.target.closest('[data-d]'); if (!x) return; var k = x.getAttribute('data-d'), m; KT.chime(); KT.unlock();
      if (k === 'x') end();
      else if (k === 'lock') { KT.lock(); end(); o.paint(); }
      else if ((m = /^v-(\w+)$/.exec(k))) { KT.setView(m[1], !KT.view()[m[1]]); paint(); o.paint(); }
      else if ((m = /^need-(\d+)$/.exec(k))) out(function () { G.JMFlagSetup.open({ setup: true, tab: 'student', no: +m[1], back: o.back }); });
      else if (k === 'stu') out(function () { G.JMFlagSetup.open({ setup: true, tab: 'student', no: o.no, back: o.back }); });
      else if (k === 'room') out(function () { G.JMFlagSetup.open({ setup: true, tab: 'room', back: o.back }); });
      else if (k === 'bell') { end(); G.JMBellSet.open(); }
      else if (k === 'slots') { end(); o.slots(); }
      else if (k === 'lvl') { end(); o.lvl(); }
      else if (k === 'mood') out(function () { G.JMFlagMood.open({ r: r, no: o.no, tab: 'stat', back: o.back }); });
      else if (k === 'board') out(function () { G.JMFlagBoard.open({ back: o.back }); });
      else if (k === 'off') out(function () { G.JMFlagToday.open({ off: true, back: o.back }); });
      else if (k === 'stars') out(function () { stars({ back: o.back }); });
      else if (k === 'pick') out(function () { pick({ back: o.back }); });
      else if (k === 'start') out(function () { G.JMFlagStart.setup({ back: o.back }); });
      else if (k === 'file') { end(); G.JMFlagFile.open(); }
      else if (k === 'plan') out(function () { G.JMFlagPlan.open({ back: o.back }); });
      else if (k === 'paper') out(function () { G.JMFlagPaper.open({ back: o.back }); });
      else if (k === 'note') out(function () { G.JMFlagPaper.note({ back: o.back, no: 0 }); });
    });
    D.addEventListener('keydown', key, true); (D.getElementById('ui') || D.body).appendChild(ov); paint();
    var f = ov.querySelector('[data-d="x"]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }

  function people(r) { var a = []; for (var i = 1; i <= KT.count(r); i++) if (!KT.off(r, i)) a.push(i); return a; }
  function nameH(r, i) { return KT.view().guest ? '' : '<b>' + esc(KT.label(r, i)) + '</b>'; }

  // ───── 칭찬 별 주기 ─────
  function stars(o) {
    var r = KT.room(), hot = 0, party = 0;
    var S = KT.screen({ title: '칭찬 별', back: o.back, cls: 'fbd fbd-ppl', onAct: function (k) {
      var no = +k.slice(1), full = RT().addStar(r, no, k[0] === 's' ? 1 : -1); hot = k[0] === 's' ? no : 0; party = full ? no : 0; paint(k);
      if (full) KT.say('별 다섯 개를 모았어요!');
    } });
    function paint(focus) {
      S.body.innerHTML = '<div class="fbd-pg fbd-pg' + people(r).length + '">' + people(r).map(function (i) {
        var n = party === i ? 5 : RT().stars(r, i), s = ''; for (var q = 0; q < 5; q++) s += '<i class="' + (q < n ? 'fbd-got' : '') + (hot === i && q === n - 1 ? ' fbd-pop' : '') + '">★</i>';
        return '<div class="fbd-pc' + (party === i ? ' fbd-party' : '') + '"><button type="button" class="fbd-pb" data-k="s' + i + '" aria-label="' + esc(KT.label(r, i)) + ', 별 ' + n + '개. 누르면 하나 더"><span class="fbd-pch">' + KT.charH(r, i) + '</span>' + nameH(r, i) + '<span class="fbd-stars">' + s + '</span>' + (party === i ? '<em>별 5개! 보상을 골라요</em>' : '') + '</button>' + (n && party !== i ? '<button type="button" class="fbd-min" data-k="m' + i + '" aria-label="' + esc(KT.label(r, i)) + ' 별 하나 빼기">−</button>' : '') + '</div>';
      }).join('') + '</div>';
      var f = focus && S.el.querySelector('[data-k="' + focus + '"]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    }
    paint(); return true;
  }

  // ───── 친구 뽑기: 한 바퀴를 다 돌 때까지 뽑힌 친구는 다시 안 나와요 ─────
  function pick(o) {
    var r = KT.room(), t = 0, on = 0, win = 0, gone = [], skip = {}, first = people(r).filter(function (i) { var s = KT.stateOf(r, i); return s.k === 'here' || s.k === 'go'; });
    if (first.length > 1) people(r).forEach(function (i) { if (first.indexOf(i) < 0) skip[i] = 1; }); // 지금 여기 있는 친구만 미리 골라 둬요
    var S = KT.screen({ title: '친구 뽑기', back: o.back, cls: 'fbd fbd-ppl fbd-pick', onClose: function () { clearTimeout(t); }, onAct: function (k) {
      if (k === 'go') go(); else if (k === 'again') { gone = []; win = 0; paint(); } else if (k[0] === 't' && !t) { var i = +k.slice(1); if (skip[i]) delete skip[i]; else skip[i] = 1; win = 0; paint(); }
    } });
    function pool() { return people(r).filter(function (i) { return !skip[i] && gone.indexOf(i) < 0; }); }
    function go() {
      if (t) return; var a = pool(); if (!a.length) { gone = []; a = pool(); } if (!a.length) return;
      var end = a[Math.floor(Math.random() * a.length)], left = a.length > 1 ? 6 : 0; win = 0;
      (function step() { if (!left--) { t = 0; on = 0; win = end; gone.push(end); KT.chime(); paint(); return; } var b = a.filter(function (i) { return i !== on; }); on = b[Math.floor(Math.random() * b.length)]; paint(); t = setTimeout(step, 360); })(); // 1초에 3번보다 느리게
    }
    function paint() {
      var a = people(r);
      S.body.innerHTML = '<div class="fbd-pg fbd-pg' + a.length + '">' + a.map(function (i) {
        var g = gone.indexOf(i) >= 0 && win !== i;
        return '<div class="fbd-pc' + (on === i ? ' fbd-lit' : '') + (win === i ? ' fbd-party' : '') + (skip[i] || g ? ' fbd-dim' : '') + '"><button type="button" class="fbd-pb" data-k="t' + i + '" aria-pressed="' + !skip[i] + '" aria-label="' + esc(KT.label(r, i)) + (skip[i] ? ', 빠졌어요' : g ? ', 뽑혔어요' : '') + '"><span class="fbd-pch">' + KT.charH(r, i) + '</span>' + nameH(r, i) + '<small>' + (skip[i] ? '이번엔 쉬어요' : g ? '벌써 했어요' : '') + '</small></button></div>';
      }).join('') + '</div><footer class="fbd-pf">' + (gone.length ? '<button type="button" class="jmf-pill" data-k="again">처음부터</button>' : '') + '<button type="button" class="jmf-pill jmf-main fbd-big" data-k="go"' + (t || on ? ' disabled' : '') + '>뽑기</button></footer>';
    }
    paint(); return true;
  }
  G.JMFlagTeacher = { btn: btn, jobs: jobs, open: open, stars: stars, pick: pick, LOCK: LOCK };
})(window);
