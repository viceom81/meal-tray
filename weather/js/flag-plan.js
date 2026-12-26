/*
 * flag-plan.js — 특수학급이 있는 학교 전용 「활동 이어 하기」: 한 시간에 할 활동을 차례대로 놓고, 하나씩 이어서 해요
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요). 여는 곳: 「선생님」 서랍, 「활동 모음」, 우리 교실 칸.
 * 순서 3벌(국어 · 수학 · 같이), 한 벌에 6개까지. 넣는 창과 여는 법은 칸(js/flag-slots.js)과 같아요. 지금 과목에 맞는 벌이 먼저 열려요.
 * 저장(이 기기에만): 칸과 같은 자리 jm-weather.flag.slots 의 「방|P1~P3」. 인터넷 요청은 새로 없어요.
 * API: window.JMFlagPlan { open({ back, i }) }
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit, SL = G.JMFlagSlots; if (!KT || !SL) return;
  var NAMES = ['국어', '수학', '같이'];
  function guess(r) { // 지금 여기 있는 친구의 과목으로 정해요
    for (var i = 1; i <= KT.count(r); i++) { var p = KT.periodOf(r, i), q = p.cur || p.next; if (!q || KT.visitsOn(r, i, KT.now()).indexOf(q) < 0) continue; var s = G.JMFlagDayTT.subject(r, i, q); if (/국어/.test(s)) return 1; if (/수학/.test(s)) return 2; }
    return 3;
  }
  function open(o) {
    var r = KT.room(), i = o.i || guess(r), ed = false; if (!r) return false;
    var S = KT.screen({ title: '활동 이어 하기', back: o.back, cls: 'fbd fbd-plan', onAct: function (k) {
      var m;
      if ((m = /^p-(\d)$/.exec(k))) i = +m[1];
      else if (k === 'edit') ed = true; else if (k === 'ed-off') ed = false;
      else if (k === 'reset') SL.resetDone(r, 'P' + i);
      else if (k === 'go') { go(next()); return; }
      else if ((m = /^slot-(\d+)$/.exec(k))) { if (ed) SL.pick({ r: r, no: 0, key: 'P' + i, i: +m[1], name: NAMES[i - 1] + ' 순서 ', done: paint }); else go(+m[1]); return; }
      paint();
    } });
    function next() { var a = SL.usable(r, 'P' + i), d = SL.done(r, 'P' + i); return a.filter(function (x) { return d.indexOf(x) < 0; })[0]; }
    function go(x) { if (x == null) return; S.close(); SL.run({ r: r, no: 0, key: 'P' + i, i: x, back: function () { open({ back: o.back, i: i }); } }); }
    function paint() {
      var nx = next(), any = SL.usable(r, 'P' + i).length, dn = SL.done(r, 'P' + i).length;
      S.tools('<div class="fbd-seg" role="group" aria-label="어느 수업">' + NAMES.map(function (n, q) { return '<button type="button" class="fbd-gb' + (i === q + 1 ? ' fbd-on' : '') + '" data-k="p-' + (q + 1) + '" aria-pressed="' + (i === q + 1) + '">' + n + '</button>'; }).join('') + '</div>' +
        (ed ? '<button type="button" class="jmf-pill jmf-on" data-k="ed-off">다 바꿨어요</button>' : '<button type="button" class="jmf-pill" data-hold="edit">순서 바꾸기</button>'));
      S.body.innerHTML = (ed ? '<p class="fbd-ph2">번호 칸을 눌러 활동을 넣거나 비워요.</p>' : '') + '<section class="fbd-mine' + (ed ? ' fbd-edit' : '') + '">' + SL.html({ r: r, no: 0, key: 'P' + i, n: 6, sub: '', ed: ed, attr: 'data-k', num: true, next: ed ? null : nx }) + '</section>' +
        (ed || !any ? '' : '<footer class="fbd-pf">' + (dn ? '<button type="button" class="jmf-pill" data-k="reset">처음부터 다시</button>' : '') + (nx == null ? '<b class="fbd-fin">모두 했어요!</b>' : '<button type="button" class="jmf-pill jmf-main fbd-big" data-k="go">' + (dn ? '다음 활동 하기' : '시작하기') + '</button>') + '</footer>');
    }
    paint(); return true;
  }
  G.JMFlagPlan = { open: open };
})(window);
