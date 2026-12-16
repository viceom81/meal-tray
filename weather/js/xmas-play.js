/*
 * xmas-play.js — 크리스마스 놀이터 · 서울정문학교 상황판(정문 전용)
 * ------------------------------------------------------------------------------------------------
 * 선생님 요청(2026-12-17): 상황판의 크리스마스 나무를 누르면 크리스마스 계기교육·동요·간단한 게임이 열리고,
 * 내용은 날짜가 지나면서 하나씩 늘어나요. (나무를 누르는 자리는 js/xmas-deco.js 가 만들어 JMXmasPlay.open() 을 불러요)
 *
 *   카드 목록 ACTS: { id, date:'MM-DD'(이 날부터 열려요), name, icon, sub, run(root, api) }
 *   새 활동을 더하려면 ACTS 에 한 줄 넣으면 돼요 — 날짜가 되면 저절로 열리고, 그 전에는 「n월 n일에 열려요」로 잠겨 있어요.
 *   ?xmas=all 이면 전부 열려요(점검용). ?xmas=off 면 나무 누르기 자체가 없어요.
 *
 * 규칙: 인터넷 요청 없음 · 학생 이름·사진·기록 저장 없음 · 소리는 눌렀을 때만(자동 재생 없음) ·
 *       깜빡임 없음(움직임은 천천히 커졌다 작아지는 정도, prefers-reduced-motion 이면 멈춤) · 눈·날씨 그림은 만들지 않아요.
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(global.location.search);
  var ALL = (Q.get('xmas') || '').toLowerCase() === 'all';
  var root = null, css = false, audio = null, onKey = null;

  function now() { return global.JMBoard && global.JMBoard.now ? global.JMBoard.now() : new Date(); }
  function md() { var t = now(); return ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }
  function isOpen(a) { return ALL || md() >= a.date; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function say(t) { // 눌렀을 때만 읽어 줘요
    try { if (!global.speechSynthesis) return; global.speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 0.9; global.speechSynthesis.speak(u); } catch (e) {}
  }
  function stopSay() { try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {} }
  function tone(freq, dur) { // 종소리처럼 부드럽게 울려요
    try {
      var AC = global.AudioContext || global.webkitAudioContext; if (!AC) return;
      audio = audio || new AC(); if (audio.state === 'suspended') audio.resume();
      var t = audio.currentTime, o = audio.createOscillator(), o2 = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine'; o2.type = 'sine'; o.frequency.value = freq; o2.frequency.value = freq * 2.76; // 종 느낌 배음
      var g2 = audio.createGain(); g2.gain.value = 0.18; o2.connect(g2); g2.connect(g);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 1.1));
      o.connect(g); g.connect(audio.destination); o.start(t); o2.start(t); o.stop(t + (dur || 1.1) + 0.05); o2.stop(t + (dur || 1.1) + 0.05);
    } catch (e) {}
  }

  function addCss() {
    if (css) return; css = true;
    var s = document.createElement('style');
    s.textContent =
      '.xp-root{position:fixed;inset:0;z-index:9500;background:rgba(12,30,28,.78);display:flex;align-items:center;justify-content:center;font-family:\'Jua\',\'Apple SD Gothic Neo\',\'Malgun Gothic\',\'Noto Sans KR\',sans-serif;-webkit-tap-highlight-color:transparent}' +
      '.xp-card{position:relative;width:min(1100px,94vw);height:min(720px,92vh);background:#fffaf0;border:6px solid #1f6b3c;border-radius:28px;box-shadow:0 12px 40px #0008;display:flex;flex-direction:column;overflow:hidden}' +
      '.xp-top{display:flex;align-items:center;gap:12px;padding:14px 20px;background:#1f6b3c;color:#fff}' +
      '.xp-top h2{margin:0;font-size:clamp(22px,3.2vw,34px);flex:1}' +
      '.xp-btn{font-family:inherit;font-weight:700;font-size:clamp(18px,2.4vw,26px);border:3px solid #1f6b3c;background:#fff;color:#1f6b3c;border-radius:18px;padding:10px 22px;min-height:56px;cursor:pointer}' +
      '.xp-btn:active{transform:scale(.97)}.xp-btn[disabled]{opacity:.4;cursor:default}' +
      '.xp-top .xp-btn{border-color:#fff}' +
      '.xp-body{flex:1;overflow:auto;padding:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center}' +
      '.xp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px;width:100%}' +
      '.xp-act{font-family:inherit;display:flex;flex-direction:column;align-items:center;gap:6px;padding:20px 12px;border:4px solid #c0392b;border-radius:24px;background:#fff;color:#4a2a14;cursor:pointer;min-height:200px}' +
      '.xp-act .ic{font-size:64px;line-height:1}.xp-act b{font-size:clamp(22px,2.8vw,30px)}.xp-act small{font-size:clamp(15px,1.8vw,19px);color:#6b5646}' +
      '.xp-act.lock{border-color:#bbb;background:#f1ece4;color:#999;cursor:default}' +
      '.xp-big{font-size:clamp(26px,4.2vw,46px);font-weight:800;color:#1f6b3c;margin:0}' +
      '.xp-txt{font-size:clamp(22px,3.4vw,38px);line-height:1.55;color:#3b2a1c;margin:0;max-width:880px}' +
      '.xp-emo{font-size:clamp(80px,16vw,170px);line-height:1}' +
      '.xp-row{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;align-items:center}' +
      '.xp-dots{display:flex;gap:10px}.xp-dots i{width:16px;height:16px;border-radius:50%;background:#d8cdbd}.xp-dots i.on{background:#c0392b}' +
      '.xp-mem{display:grid;gap:12px;width:min(640px,100%);grid-auto-rows:clamp(72px,13.5vh,130px)}' +
      '.xp-c{border:4px solid #1f6b3c;border-radius:20px;background:#2e8b57;color:#fff;font-size:clamp(34px,7vw,70px);display:flex;align-items:center;justify-content:center;cursor:pointer;font-family:inherit;padding:0}' +
      '.xp-c.up{background:#fff}.xp-c.ok{background:#e8f6ee;border-color:#c0992b}' +
      '.xp-bells{display:flex;gap:14px;align-items:flex-end;justify-content:center;flex-wrap:wrap}' +
      '.xp-bell{font-family:inherit;width:clamp(86px,14vw,140px);border:5px solid #b8860b;border-radius:30px 30px 60px 60px;background:#ffd23f;color:#5a3a00;font-weight:800;font-size:clamp(20px,3vw,30px);padding:10px 0 16px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px}' +
      '.xp-bell span{font-size:clamp(40px,7vw,70px);line-height:1}.xp-bell.next{outline:8px solid #c0392b;outline-offset:4px}' +
      '.xp-bell:active{transform:scale(.96)}' +
      '.xp-star{animation:xpS 3s ease-in-out infinite}@keyframes xpS{50%{transform:scale(1.08)}}' +
      '@media (prefers-reduced-motion:reduce){.xp-star{animation:none}.xp-btn:active,.xp-bell:active{transform:none}}' +
      'html.fx-lite .xp-star{animation:none}';
    document.head.appendChild(s);
  }

  // ───────── 활동 1: 계기교육 「크리스마스는 어떤 날일까요?」 ─────────
  var EDU = [
    { e: '🎄', t: '12월 25일은 크리스마스예요.', s: '크리스마스는 성탄절이라고도 해요. 우리나라에서는 학교에 오지 않고 쉬는 날(공휴일)이에요.' },
    { e: '👶', t: '아기 예수님이 태어난 것을 기뻐하는 날이에요.', s: '기독교에서 예수님이 태어난 날로 기념해요. 믿는 마음은 사람마다 달라요. 서로의 마음을 존중해요.' },
    { e: '🎄', t: '트리를 꾸미고 선물을 나눠요.', s: '초록 나무에 불빛과 공을 달아요. 가족과 친구에게 고마운 마음을 선물과 카드로 전해요.' },
    { e: '🎅', t: '산타클로스는 선물을 주는 이야기 속 할아버지예요.', s: '옛날 착한 일을 많이 한 성 니콜라우스 이야기에서 왔어요. 나눔과 친절을 떠올리게 해요.' },
    { e: '💌', t: '고마운 사람에게 인사해 볼까요?', s: '"고마워요", "메리 크리스마스" 하고 웃으며 말해 봐요. 오늘 누구에게 인사할지 생각해 봐요.' }
  ];
  function runEdu(body, api) {
    var i = 0;
    function draw() {
      var d = EDU[i];
      body.innerHTML = '<div class="xp-emo xp-star">' + d.e + '</div><p class="xp-big">' + esc(d.t) + '</p><p class="xp-txt">' + esc(d.s) + '</p>' +
        '<div class="xp-dots">' + EDU.map(function (_, k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="xp-row"><button class="xp-btn" data-a="prev"' + (i === 0 ? ' disabled' : '') + '>◀ 앞</button><button class="xp-btn" data-a="say">🔊 읽어 줘요</button>' +
        '<button class="xp-btn" data-a="next">' + (i === EDU.length - 1 ? '끝 ✔' : '다음 ▶') + '</button></div>';
      body.querySelector('[data-a="prev"]').onclick = function () { stopSay(); if (i > 0) { i--; draw(); } };
      body.querySelector('[data-a="say"]').onclick = function () { say(d.t + ' ' + d.s); };
      body.querySelector('[data-a="next"]').onclick = function () { stopSay(); if (i < EDU.length - 1) { i++; draw(); } else api.home(); };
    }
    draw();
  }

  // ───────── 활동 2: 선물 짝 맞추기 ─────────
  var FACES = ['🎁', '🔔', '⭐', '⛄', '🦌', '🎄', '🧦', '🍪'];
  function runMemory(body, api) {
    function pick() {
      body.innerHTML = '<p class="xp-big">🎁 선물 짝 맞추기</p><p class="xp-txt">같은 그림 두 장을 찾아요. 몇 장으로 할까요?</p>' +
        '<div class="xp-row"><button class="xp-btn" data-n="2">쉬워요 (4장)</button><button class="xp-btn" data-n="3">보통 (6장)</button><button class="xp-btn" data-n="6">어려워요 (12장)</button></div>';
      [].forEach.call(body.querySelectorAll('[data-n]'), function (b) { b.onclick = function () { play(+b.getAttribute('data-n')); }; });
    }
    function play(pairs) {
      var deck = FACES.slice(0, pairs).concat(FACES.slice(0, pairs)).map(function (f, k) { return { f: f, k: k }; });
      for (var j = deck.length - 1; j > 0; j--) { var r = Math.floor(Math.random() * (j + 1)), t = deck[j]; deck[j] = deck[r]; deck[r] = t; }
      var cols = deck.length <= 4 ? 2 : deck.length <= 6 ? 3 : 4, open = [], done = 0, busy = false, tries = 0;
      body.innerHTML = '<p class="xp-txt" id="xpMsg">카드를 눌러 보세요.</p><div class="xp-mem" style="grid-template-columns:repeat(' + cols + ',1fr)"></div>' +
        '<div class="xp-row"><button class="xp-btn" data-a="again">다시 하기</button><button class="xp-btn" data-a="lvl">장수 바꾸기</button></div>';
      var grid = body.querySelector('.xp-mem'), msg = body.querySelector('#xpMsg');
      deck.forEach(function (c) {
        var b = document.createElement('button'); b.className = 'xp-c'; b.setAttribute('aria-label', '카드'); b.textContent = '?'; grid.appendChild(b);
        b.onclick = function () {
          if (busy || b.classList.contains('up') || b.classList.contains('ok')) return;
          b.classList.add('up'); b.textContent = c.f; open.push({ b: b, c: c });
          if (open.length < 2) return;
          tries++; var x = open[0], y = open[1]; open = [];
          if (x.c.f === y.c.f) { x.b.className = y.b.className = 'xp-c ok'; done++; msg.textContent = '짝을 찾았어요! 👏';
            if (done === pairs) { msg.textContent = '모두 찾았어요! 잘했어요 ⭐ (' + tries + '번 만에)'; tone(659, 1.4); tone(784, 1.4); } }
          else { busy = true; msg.textContent = '아쉬워요. 다시 찾아봐요.'; setTimeout(function () { x.b.className = y.b.className = 'xp-c'; x.b.textContent = y.b.textContent = '?'; busy = false; }, 1100); }
        };
      });
      body.querySelector('[data-a="again"]').onclick = function () { play(pairs); };
      body.querySelector('[data-a="lvl"]').onclick = pick;
    }
    pick();
  }

  // ───────── 활동 3: 종 울리기 · 징글벨(옛 동요, 저작권이 끝난 곡) ─────────
  var BELLS = [{ n: '도', f: 523.25 }, { n: '레', f: 587.33 }, { n: '미', f: 659.25 }, { n: '파', f: 698.46 }, { n: '솔', f: 783.99 }];
  // 징글벨 앞부분: 미미미 미미미 미솔도레 미 / 파파파파 파미미미 미레레미 레솔
  var SONG = [2, 2, 2, 2, 2, 2, 2, 4, 0, 1, 2, 3, 3, 3, 3, 3, 2, 2, 2, 2, 1, 1, 2, 1, 4];
  function runBells(body) {
    var step = 0, guide = true;
    function draw() {
      var next = guide && step < SONG.length ? SONG[step] : -1;
      body.innerHTML = '<p class="xp-big">🔔 종을 울려요 · 징글벨</p>' +
        '<p class="xp-txt">' + (guide ? (step >= SONG.length ? '끝까지 쳤어요! 정말 잘했어요 ⭐' : '빨간 테두리 종을 차례로 눌러요. (' + step + ' / ' + SONG.length + ')') : '마음대로 종을 울려 봐요.') + '</p>' +
        '<div class="xp-bells">' + BELLS.map(function (b, k) { return '<button class="xp-bell' + (k === next ? ' next' : '') + '" data-k="' + k + '"><span>🔔</span>' + b.n + '</button>'; }).join('') + '</div>' +
        '<div class="xp-row"><button class="xp-btn" data-a="mode">' + (guide ? '마음대로 울리기' : '노래 따라 하기') + '</button><button class="xp-btn" data-a="re">처음부터</button></div>';
      [].forEach.call(body.querySelectorAll('.xp-bell'), function (el) {
        el.onclick = function () {
          var k = +el.getAttribute('data-k'); tone(BELLS[k].f);
          if (guide && step < SONG.length && k === SONG[step]) { step++; if (step >= SONG.length) { setTimeout(function () { tone(1046.5, 1.6); }, 400); } draw(); }
        };
      });
      body.querySelector('[data-a="mode"]').onclick = function () { guide = !guide; step = 0; draw(); };
      body.querySelector('[data-a="re"]').onclick = function () { step = 0; draw(); };
    }
    draw();
  }

  var ACTS = [
    { id: 'edu1', date: '12-16', name: '크리스마스는 어떤 날?', icon: '🎅', sub: '계기교육 · 그림 5장', run: runEdu },
    { id: 'mem', date: '12-17', name: '선물 짝 맞추기', icon: '🎁', sub: '게임 · 같은 그림 찾기', run: runMemory },
    { id: 'bell', date: '12-18', name: '종 울리기 · 징글벨', icon: '🔔', sub: '동요 · 종을 눌러 연주', run: runBells }
  ];

  function home() {
    var body = root.querySelector('.xp-body'), title = root.querySelector('h2');
    title.textContent = '🎄 크리스마스 놀이터';
    var back = root.querySelector('[data-a="back"]'); back.hidden = true;
    body.innerHTML = '<p class="xp-txt">하고 싶은 것을 눌러요. 날마다 하나씩 새로 열려요!</p><div class="xp-grid"></div>';
    var g = body.querySelector('.xp-grid'), nextLock = null;
    ACTS.forEach(function (a) {
      var b = document.createElement('button'), op = isOpen(a);
      b.className = 'xp-act' + (op ? '' : ' lock');
      b.innerHTML = '<span class="ic">' + (op ? a.icon : '🔒') + '</span><b>' + esc(a.name) + '</b><small>' + (op ? esc(a.sub) : esc(parseInt(a.date.slice(0, 2), 10) + '월 ' + parseInt(a.date.slice(3), 10) + '일에 열려요')) + '</small>';
      if (op) b.onclick = function () { go(a); }; else b.disabled = true;
      g.appendChild(b);
    });
  }
  function go(a) {
    stopSay();
    var body = root.querySelector('.xp-body'), back = root.querySelector('[data-a="back"]');
    root.querySelector('h2').textContent = a.icon + ' ' + a.name; back.hidden = false;
    a.run(body, { home: home });
  }

  function close() {
    stopSay();
    if (onKey) document.removeEventListener('keydown', onKey, true), onKey = null;
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null;
  }
  function open() {
    if (root) return true;
    addCss();
    root = document.createElement('div'); root.className = 'xp-root'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '크리스마스 놀이터');
    root.innerHTML = '<div class="xp-card"><div class="xp-top"><button class="xp-btn" data-a="back" hidden>◀ 목록</button><h2></h2><button class="xp-btn" data-a="x">닫기 ✕</button></div><div class="xp-body"></div></div>';
    document.body.appendChild(root);
    root.querySelector('[data-a="x"]').onclick = close;
    root.querySelector('[data-a="back"]').onclick = function () { stopSay(); home(); };
    root.addEventListener('click', function (e) { if (e.target === root) close(); });
    onKey = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    home();
    return true;
  }
  global.JMXmasPlay = { open: open, close: close, acts: function () { return ACTS.slice(); } };
})(window);
