/*
 * flag-lesson.js — 특수학급이 있는 학교 전용 「수업」(활동 고르기 · 한 화면 활동 · 따로 또 같이)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요). 여는 곳: 「오늘 우리 교실」의 「활동 모음」, 학습 화면의 「활동 모음」.
 * 따로 또 같이: 화면을 2~3칸으로 나눠 친구마다 다른 활동·다른 시간을 써요. 활동 조각은 js/flag-acts.js.
 * 수준: 낱말은 국어, 수 놀이는 수학 수준(학습 화면 선생님 설정의 「과목별 수준」). 화면 위 1·2·3은 지금만 바꿔요(저장 안 해요).
 * 저장(이 기기에만): jm-weather.flag.lesson 의 words(선생님이 적은 배울 말) · split(마지막 칸 모양: 친구 번호·활동·분)
 * API: window.JMFlagLesson { open({ back, no }), act(id, { no, back }), split({ back }) }
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit, A = G.JMFlagActs; if (!KT || !A) return;
  var esc = KT.esc;
  // 활동 고르기: 큰 그림 하나 + 이름
  var HOME = [
    ['같이 배워요', [['split', '따로 또 같이'], ['words', '배울 말'], ['count', '수 놀이'], ['pair', '둘이 함께']]],
    ['우리 반에서', [['ready', '우리 반 갈 준비'], ['story', '상황 이야기'], ['talk', '말 연습'], ['voice', '목소리 크기']]],
    ['몸과 마음', [['move', '몸 풀기'], ['calm', '쉬어 가기']]],
    ['도구', [['choice', '고르기판'], ['ft', '먼저-다음'], ['steps', '순서 그림 카드'], ['note', '알림장']]]
  ];
  var MIN = [5, 10, 15, 20, 30];
  function people(r) { var a = []; for (var i = 1; i <= KT.count(r); i++) a.push(i); return a; }
  function whoBar(r, no, key) {
    return '<div class="jml-who" role="group" aria-label="누구와 할까요"><button type="button" class="jml-wb' + (no ? '' : ' jmf-on') + '" data-k="' + key + '0" aria-pressed="' + !no + '">모두</button>' + people(r).map(function (i) {
      return '<button type="button" class="jml-wb jml-wc' + (i === no ? ' jmf-on' : '') + '" data-k="' + key + i + '" aria-pressed="' + (i === no) + '" aria-label="' + esc(KT.label(r, i)) + '">' + KT.charH(r, i) + (KT.view().guest ? '' : '<span>' + esc(KT.label(r, i)) + '</span>') + '</button>';
    }).join('') + '</div>';
  }

  function open(o) {
    o = o || {}; var r = KT.room(); if (!r) return false;
    var no = o.no || 0, mine = no && !o.ask; // 친구 화면에서 열면 그 친구로 바로 해요(누구인지 다시 묻지 않아요)
    function again() { open({ back: o.back, no: no, ask: !mine }); }
    var S = KT.screen({ title: mine && !KT.view().guest ? KT.label(r, no) + '의 활동 모음' : '활동 모음', back: o.back, cls: 'jml-home', onAct: function (k) {
      if (k[0] === 'w') { no = +k.slice(1); paint(); return; }
      if (k === 'plan') { S.close(); G.JMFlagPlan.open({ back: again }); return; }
      var id = k.slice(2);
      S.close();
      if (id === 'split') split({ back: again }); else if (id === 'note') G.JMFlagPaper.note({ back: again, no: no });
      else if (id === 'choice' || id === 'ft' || id === 'steps') G.JMFlagTools.open(id, no ? r : null, no, { back: again });
      else act(id, { no: no, back: again });
    } });
    if (!mine) S.tools('<button type="button" class="jmf-pill jmf-main" data-k="plan">활동 이어 하기</button>');
    function paint() {
      S.body.innerHTML = (mine ? '' : whoBar(r, no, 'w')) + '<div class="jml-groups">' + HOME.map(function (g) {
        return '<section class="jml-g jml-g' + g[1].length + '"><h3>' + g[0] + '</h3><div>' + g[1].filter(function (x) { return !mine || x[0] !== 'split'; }).map(function (x) { return '<button type="button" class="jmf-card jml-tile" data-k="a-' + x[0] + '">' + A.icon(x[0]) + '<span>' + x[1] + '</span></button>'; }).join('') + '</div></section>';
      }).join('') + '</div>';
    }
    paint(); return true;
  }

  // ───── 한 화면 활동 ─────
  function act(id, o) {
    o = o || {}; var r = KT.room(), d = A.get(id); if (!r || !d) return false;
    var no = o.no || 0, lvl = KT.level(r, no, d.sub), end = null, edit = false;
    var S = KT.screen({ title: d.t, name: d.t, back: o.back, cls: 'jml-act', onAct: function (k) {
      if (/^l\d$/.test(k)) { lvl = +k[1]; go(); }
      else if (/^w\d+$/.test(k)) { no = +k.slice(1); lvl = KT.level(r, no, d.sub); go(); }
      else if (k === 'edit') { edit = true; editor(); }
      else if (k === 'esave') { save(); edit = false; go(); }
      else if (k === 'ereset') { KT.put(function (x) { delete x.words; }); edit = false; go(); }
      else if (k === 'ecancel') { edit = false; go(); }
    }, onClose: function () { if (end) end(); end = null; } });
    function tools() {
      S.tools((id === 'words' ? '<button type="button" class="jmf-pill" data-hold="edit" aria-label="배울 말 바꾸기, 선생님이 꾹 눌러요"><span>말 바꾸기</span><small>꾹</small></button>' : '') +
        (d.flat ? '' : '<div class="jml-seg" role="group" aria-label="수준">' + ['함께해요', '골라요', '스스로 해요'].map(function (t, i) { return '<button type="button" data-k="l' + (i + 1) + '" class="' + (lvl === i + 1 ? 'jmf-on' : '') + '" aria-pressed="' + (lvl === i + 1) + '">' + t + '</button>'; }).join('') + '</div>'));
    }
    function go() {
      if (end) end(); tools();
      S.body.innerHTML = (id === 'ready' && !o.no ? whoBar(r, no, 'w') : '') + '<div class="jmf-card jml-stage"></div>';
      end = A.mount(id, S.body.lastElementChild, { r: r, no: no, lvl: lvl });
    }
    function editor() {
      if (end) end(); end = null; S.tools('');
      var l = KT.data().words || [], h = '';
      for (var i = 0; i < 6; i++) h += '<div><input data-w="' + i + '" maxlength="12" value="' + esc((l[i] || [])[0] || '') + '" placeholder="' + (i ? '배울 말' : '예: 광합성') + '" aria-label="배울 말 ' + (i + 1) + '"><input data-m="' + i + '" maxlength="40" value="' + esc((l[i] || [])[1] || '') + '" placeholder="' + (i ? '쉬운 뜻' : '예: 잎이 햇빛으로 먹을 것을 만드는 일') + '" aria-label="쉬운 뜻 ' + (i + 1) + '"></div>';
      S.body.innerHTML = '<div class="jmf-card jml-edit"><p>우리 반 수업에서 나올 말을 미리 적어 두면, 카드와 문제로 연습해요. 이 기기에만 남아요.</p>' + h + '<footer><button type="button" class="jmf-pill" data-k="ereset">처음 말로</button><button type="button" class="jmf-pill" data-k="ecancel">그만두기</button><button type="button" class="jmf-pill jmf-main" data-k="esave">저장</button></footer></div>';
    }
    function save() {
      var a = []; S.body.querySelectorAll('[data-w]').forEach(function (w) { var t = w.value.trim(), m = S.body.querySelector('[data-m="' + w.getAttribute('data-w') + '"]').value.trim(); if (t) a.push([t.slice(0, 12), m.slice(0, 40)]); });
      KT.put(function (x) { if (a.length) x.words = a; else delete x.words; });
    }
    go(); return true;
  }

  // ───── 따로 또 같이 ─────
  var SPLIT_ACTS = ['teach', 'words', 'count', 'todo', 'story', 'talk', 'pair', 'move', 'calm'];
  function split(o) {
    o = o || {}; var r = KT.room(); if (!r) return false;
    var sv = KT.data().split || {}, n = sv.n === 3 ? 3 : 2, p = [], live = [], timer = 0, on = false, S;
    // 지금 여기 있는 친구부터 칸에 앉혀요
    var here = people(r).filter(function (i) { var k = KT.stateOf(r, i).k; return (k === 'here' || k === 'go') && !KT.off(r, i) && !KT.away(r, i); });
    if (o.no) here = [o.no].concat(here.filter(function (i) { return i !== o.no; })); // 친구 화면에서 열면 첫 칸은 그 친구
    for (var i = 0; i < 3; i++) {
      var q = (sv.p || [])[i] || {};
      p.push({ no: here[i] || (q.no <= KT.count(r) && !(i && q.no === o.no) ? q.no : 0) || 0, a: SPLIT_ACTS.indexOf(q.a) >= 0 ? q.a : ['teach', 'words', 'count'][i], m: MIN.indexOf(q.m) >= 0 ? q.m : 10 });
    }
    S = KT.screen({ title: '따로 또 같이', back: o.back, cls: 'jml-split', onAct: onAct, onClose: stop });
    function stop() { clearInterval(timer); live.forEach(function (x) { if (x.end) x.end(); }); live = []; on = false; }
    function onAct(k) {
      var m;
      if ((m = /^n([23])$/.exec(k))) { n = +m[1]; setup(); }
      else if ((m = /^p(\d)w(\d+)$/.exec(k))) { p[+m[1]].no = +m[2]; setup(); }
      else if ((m = /^p(\d)a(\w+)$/.exec(k))) { p[+m[1]].a = m[2]; setup(); }
      else if ((m = /^p(\d)m(\d+)$/.exec(k))) { p[+m[1]].m = +m[2]; setup(); }
      else if (k === 'go') { KT.put(function (x) { x.split = { n: n, p: p.slice(0, n) }; }); start(); }
      else if (k === 'set') { stop(); setup(); }
      else if ((m = /^plus(\d)$/.exec(k))) { var l = live[+m[1]]; l.t0 += 60000 * (l.over ? 0 : 1); if (l.over) { l.over = false; l.t0 = Date.now(); l.total = 60000; } else l.total += 60000; if (l.t0 > Date.now()) l.t0 = Date.now(); clock(l); }
      else if ((m = /^rest(\d)$/.exec(k))) { var x = live[+m[1]]; put(x, 'calm'); }
    }
    function setup() {
      S.tools('<div class="jml-seg" role="group" aria-label="칸 수">' + [2, 3].map(function (x) { return '<button type="button" data-k="n' + x + '" class="' + (n === x ? 'jmf-on' : '') + '" aria-pressed="' + (n === x) + '">' + x + '칸</button>'; }).join('') + '</div><button type="button" class="jmf-pill jmf-main" data-k="go">시작</button>');
      S.body.innerHTML = '<div class="jml-panes jml-n' + n + '">' + p.slice(0, n).map(function (x, i) {
        return '<section class="jmf-card jml-set" aria-label="' + (i + 1) + '번째 칸"><h3>누가</h3><div class="jml-sw">' + [0].concat(people(r)).map(function (w) { return '<button type="button" data-k="p' + i + 'w' + w + '" class="' + (x.no === w ? 'jmf-on' : '') + '" aria-pressed="' + (x.no === w) + '" aria-label="' + (w ? esc(KT.label(r, w)) : '모두') + '">' + (w ? KT.charH(r, w) : '모두') + '</button>'; }).join('') + '</div>' +
          '<h3>무엇을</h3><div class="jml-sa">' + SPLIT_ACTS.map(function (a) { return '<button type="button" data-k="p' + i + 'a' + a + '" class="' + (x.a === a ? 'jmf-on' : '') + '" aria-pressed="' + (x.a === a) + '">' + A.icon(a) + '<span>' + A.get(a).t + '</span></button>'; }).join('') + '</div>' +
          '<h3>몇 분</h3><div class="jml-sm">' + MIN.map(function (m) { return '<button type="button" data-k="p' + i + 'm' + m + '" class="' + (x.m === m ? 'jmf-on' : '') + '" aria-pressed="' + (x.m === m) + '">' + m + '</button>'; }).join('') + '</div></section>';
      }).join('') + '</div>';
    }
    function put(l, id) {
      if (l.end) l.end(); l.end = null; l.el.classList.remove('jml-doneP');
      l.el.querySelector('.jml-pt span').textContent = A.get(id).t;
      l.end = A.mount(id, l.el.querySelector('.jml-pb'), { r: r, no: l.p.no, lvl: KT.level(r, l.p.no, A.get(id).sub), done: function () { l.el.classList.add('jml-doneP'); } });
    }
    function clock(l) {
      var left = Math.max(0, l.total - (Date.now() - l.t0)), c = 2 * Math.PI * 26, m = Math.ceil(left / 60000);
      if (left <= 0 && !l.over) { l.over = true; KT.chime(); KT.say('시간이 다 됐어요'); }
      l.el.classList.toggle('jml-over', !!l.over);
      l.ring.setAttribute('stroke-dasharray', (c * left / l.total).toFixed(1) + ' ' + c.toFixed(1)); l.num.textContent = l.over ? '끝' : m;
    }
    function start() {
      stop(); on = true; S.tools('<button type="button" class="jmf-pill" data-k="set">칸 바꾸기</button>');
      S.body.innerHTML = '<div class="jml-panes jml-n' + n + '">' + p.slice(0, n).map(function (x, i) {
        return '<section class="jmf-card jml-pane"><header>' + (x.no ? '<span class="jml-pc">' + KT.charH(r, x.no) + '</span>' : '') + '<div class="jml-pt"><b>' + (x.no ? esc(KT.label(r, x.no)) : '모두') + '</b><span></span></div>' +
          '<button type="button" class="jml-rest" data-k="rest' + i + '">쉬어 가기</button><button type="button" class="jml-ring" data-k="plus' + i + '" aria-label="1분 더">' + '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26"/><circle cx="32" cy="32" r="26" transform="rotate(-90 32 32)"/></svg><b></b></button></header><div class="jml-pb"></div></section>';
      }).join('') + '</div>';
      live = [].map.call(S.body.querySelectorAll('.jml-pane'), function (el, i) { return { el: el, p: p[i], total: p[i].m * 60000, t0: Date.now(), ring: el.querySelectorAll('.jml-ring circle')[1], num: el.querySelector('.jml-ring b') }; });
      live.forEach(function (l) { put(l, l.p.a); clock(l); });
      timer = setInterval(function () { live.forEach(clock); }, 1000);
    }
    setup(); return true;
  }

  G.JMFlagLesson = { open: open, act: act, split: split };
})(window);
