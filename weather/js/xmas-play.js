/*
 * xmas-play.js — 크리스마스 놀이터 · 서울정문학교 상황판(정문 전용)
 * ------------------------------------------------------------------------------------------------
 * 「산타 마을 달력」: 상황판 나무 밑 이정표(js/xmas-deco.js)를 누르면 열려요(JMXmasPlay.open). 12/17~12/25 하루 문 하나씩 열리는 어드벤트 달력이에요.
 * 세테아 크리스마스 자료(어드벤트 캘린더·장식 세기·받침 없는 동요·빙고·선물상자·협동 트리)에서 생각만 빌리고 그림·글은 새로 만들었어요.
 *
 *   문 목록 ACTS: { id, date:'MM-DD'(이 날부터 열려요), name, icon, sub, run(body, api) }
 *   새 활동을 더하려면 ACTS 에 한 줄 넣으면 돼요 — 날짜가 되면 저절로 열리고, 그 전에는 「n월 n일에 열려요」로 잠겨 있어요.
 *   ?xmas=all 이면 전부 열려요(점검용). ?xmas=off 면 나무 누르기 자체가 없어요.
 *
 * 규칙: 인터넷 요청은 유튜브 영상 모음(별)을 열 때만(youtube-nocookie 퍼가기·썸네일) · 학생 이름·사진·기록 저장 없음 · 소리는 눌렀을 때만(자동 재생 없음) ·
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
      '.xp-body{flex:1;overflow:auto;padding:20px;display:flex;flex-direction:column;align-items:center;justify-content:safe center;gap:12px;text-align:center}' +
      '.xp-doors{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;width:100%}' +
      '.xp-home{background:radial-gradient(circle at 20% 15%,#fff 0 1px,transparent 2px),linear-gradient(#173a5e,#1d5a4a);color:#fff;border-radius:18px;padding:12px 14px;width:100%;box-sizing:border-box}' +
      '.xp-home p{color:#fff!important;text-shadow:0 2px 0 #0004}' +
      '.xp-door{--c:#c0392b;font-family:inherit;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:12px 8px;border:5px solid var(--c);border-radius:22px;background:linear-gradient(#fff,#fff7e6);color:#4a2a14;cursor:pointer;min-height:clamp(112px,17vh,160px);overflow:hidden}' +
      '.xp-door::before{content:"";position:absolute;left:50%;top:0;bottom:0;width:14px;margin-left:-7px;background:var(--c);opacity:.16}' +
      '.xp-door::after{content:"";position:absolute;top:50%;left:0;right:0;height:14px;margin-top:-7px;background:var(--c);opacity:.16}' +
      '.xp-door>*{position:relative;z-index:1}' +
      '.xp-door .ic{font-size:clamp(40px,6.5vh,60px);line-height:1}.xp-door b{font-size:clamp(18px,2.4vw,26px)}.xp-door small{font-size:clamp(13px,1.6vw,17px);color:#6b5646}' +
      '.xp-door .dn{position:absolute;left:8px;top:6px;font-style:normal;font-weight:800;font-size:clamp(18px,2.2vw,26px);color:#fff;background:var(--c);border-radius:50%;min-width:1.7em;height:1.7em;display:flex;align-items:center;justify-content:center;z-index:2}' +
      '.xp-door .lk{position:absolute;right:8px;top:6px;font-size:clamp(18px,2.4vw,26px);z-index:2}' +
      '.xp-door.lock{cursor:default;background:linear-gradient(#f6f1e8,#e9e1d2)}.xp-door.lock .ic{opacity:.45;filter:grayscale(.5)}.xp-door.lock b{color:#8a7a68}' +
      '.xp-door.today{box-shadow:0 0 0 5px #ffd23f,0 6px 18px #0006;animation:xpG 2.6s ease-in-out infinite}' +
      '.xp-door .tg{position:absolute;bottom:6px;right:8px;background:#ffd23f;color:#5a3a00;font-style:normal;font-weight:800;font-size:14px;border-radius:10px;padding:1px 8px;z-index:2}' +
      '@keyframes xpG{50%{box-shadow:0 0 0 9px #ffd23f88,0 6px 18px #0006}}' +
      '.xp-guide{width:min(760px,100%);text-align:left;background:#fff;border:3px solid #1f6b3c;border-radius:16px;padding:10px 18px;font-size:clamp(17px,2.2vw,24px);line-height:1.5;color:#3b2a1c}.xp-guide ol{margin:4px 0 4px 1.2em;padding:0}.xp-guide .warn{margin:6px 0 2px;color:#b03020;font-weight:700}.xp-go{text-decoration:none;display:inline-flex;align-items:center;background:#ffd23f!important;border-color:#b8860b!important;color:#5a3a00!important}.xp-share{background:#ffe0e0!important;border-color:#c0392b!important}' +
      '.xp-foot{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:center;padding:8px 12px;background:#fff3c4;border-top:3px solid #1f6b3c;font-size:clamp(14px,1.8vw,18px);color:#5a3a00}.xp-foot .xp-btn{min-height:40px;font-size:clamp(14px,1.8vw,18px);padding:4px 14px}' +
      '.xp-vrow{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin:0 0 12px}.xp-vb{border-color:#ffd23f!important;background:#fff8dc}.xp-vb.on{background:#ffd23f}' +
      '.xp-vgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;width:100%}' +
      '.xp-vc{font-family:inherit;display:flex;flex-direction:column;gap:3px;text-align:left;background:#fff;border:3px solid #1f6b3c;border-radius:16px;padding:6px;cursor:pointer;color:#3b2a1c}' +
      '.xp-vc .th{position:relative;display:block;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#2a4a3a}.xp-vc .th img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.xp-vc .pl{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px;border-radius:50%;background:#c0392bcc;color:#fff;font-style:normal;display:flex;align-items:center;justify-content:center}' +
      '.xp-vc em{position:absolute;right:6px;bottom:4px;background:#000a;color:#fff;font-style:normal;font-size:13px;border-radius:6px;padding:0 6px}' +
      '.xp-vc b{font-size:clamp(15px,1.8vw,19px);line-height:1.25}.xp-vc small{color:#6b5646;font-size:13px}' +
      '.xp-vwrap{width:min(860px,100%);aspect-ratio:16/9;max-height:56vh;background:#000;border-radius:14px;overflow:hidden}.xp-vwrap iframe{width:100%;height:100%;border:0;display:block}' +
      '.xp-vt{margin:0;font-size:clamp(16px,2vw,22px);color:#3b2a1c}.xp-vf{margin:0;font-size:12px;color:#8a7a68}' +
      '.xp-dots-l{margin:0;font-size:clamp(18px,2.4vw,26px);color:#6b5646}.xp-q{min-height:90px}' +
      '.xp-orn{font-size:clamp(34px,6vw,62px);line-height:1.4;letter-spacing:4px}.xp-grp{display:inline-block;border:4px dashed #c0392b;border-radius:18px;padding:2px 10px;margin:4px}.xp-qm{display:inline-block;background:#fff3c4;border-radius:12px;padding:0 10px}' +
      '.xp-opt{min-width:110px;font-size:clamp(24px,3.4vw,40px)}.xp-opt.good{background:#d9f3e3;border-color:#1f9d55}.xp-opt.bad{background:#f3dada;border-color:#c0392b}' +
      '.xp-box{font-size:clamp(90px,18vw,170px);line-height:1;cursor:pointer;background:none;border:0;user-select:none}.xp-box.opened{animation:none}' +
      '.xp-lyric{margin:0;font-size:clamp(28px,4.6vw,52px);font-weight:800;color:#c0392b}' +
      '.xp-bingo{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;width:min(420px,100%)}.xp-bingo .xp-c{font-size:clamp(34px,6vw,60px);background:#fff;border-color:#c0392b}.xp-bingo .xp-c.ok{background:#ffe9a6;border-color:#b8860b}' +
      '.xp-wgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;width:100%}.xp-w{font-family:inherit;display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 6px;border:4px solid #c0392b;border-radius:20px;background:#fff;cursor:pointer;color:#4a2a14}.xp-w span{font-size:clamp(40px,7vh,64px)}.xp-w b{font-size:clamp(18px,2.4vw,28px)}.xp-w.seen{background:#fff3c4}' +
      '.xp-trow{display:flex;gap:10px}.xp-d{font-size:clamp(28px,5vh,44px);width:clamp(52px,8vh,72px);height:clamp(52px,8vh,72px);border:4px solid #bbb;border-radius:50%;background:#fff;cursor:pointer;padding:0}.xp-d.sel{border-color:#c0392b;background:#ffe9e3}' +
      '.xp-tree{position:relative;height:clamp(200px,38vh,330px);aspect-ratio:300/330;cursor:crosshair}.xp-pl{position:absolute;transform:translate(-50%,-50%);font-size:clamp(20px,3.6vh,30px);pointer-events:none}' +
      '.xp-big{font-size:clamp(26px,4.2vw,46px);font-weight:800;color:#1f6b3c;margin:0}' +
      '.xp-txt{font-size:clamp(22px,3.4vw,38px);line-height:1.55;color:#3b2a1c;margin:0;max-width:880px}' +
      '.xp-emo{font-size:clamp(80px,16vw,170px);line-height:1}' +
      '.xp-root{word-break:keep-all;overflow-wrap:break-word}.xp-txt,.xp-big{text-wrap:balance}' +
      '.xp-scene{position:relative;width:min(640px,92%);height:clamp(150px,30vh,260px);border-radius:24px;overflow:hidden;border:4px solid #1f6b3c;background:linear-gradient(#1c3a6b,#3b6aa8 62%,#e8f1fa 62%,#f6fbff)}' +
      '.xp-scene .g{position:absolute;left:0;right:0;bottom:0;height:38%;background:#f6fbff}' +
      '.xp-scene .o{position:absolute;line-height:1;animation:xpF 4s ease-in-out infinite}' +
      '.xp-scene .tw{animation:xpT 2.4s ease-in-out infinite}' +
      '@keyframes xpF{0%,100%{transform:translate(-50%,-50%)}50%{transform:translate(-50%,-64%)}}@keyframes xpT{50%{opacity:.35}}' +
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
      '@media (prefers-reduced-motion:reduce){.xp-star,.xp-scene .o,.xp-door.today{animation:none}.xp-btn:active,.xp-bell:active{transform:none}}' +
      'html.fx-lite .xp-star,html.fx-lite .xp-scene .o,html.fx-lite .xp-door.today{animation:none}';
    document.head.appendChild(s);
  }

  // ───────── 도우미 ─────────
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pickN(a, n) { return shuffle(a).slice(0, n); }
  function btnRow(items) { return '<div class="xp-row">' + items.map(function (b) { return '<button class="xp-btn' + (b.c ? ' ' + b.c : '') + '" data-v="' + esc(b.v) + '"' + (b.d ? ' disabled' : '') + '>' + b.t + '</button>'; }).join('') + '</div>'; }
  function levelPick(body, title, lead, levels, start) {
    body.innerHTML = '<p class="xp-big">' + title + '</p><p class="xp-txt">' + lead + '</p>' + btnRow(levels.map(function (l, i) { return { v: String(i), t: l }; }));
    [].forEach.call(body.querySelectorAll('[data-v]'), function (b) { b.onclick = function () { start(+b.getAttribute('data-v')); }; });
  }
  // 문제 5개짜리 고르기 놀이 틀: make(level) → { q(html), opts:[html], ans:index, say }
  function quiz(body, title, levels, make, api) {
    function begin(lv) {
      var n = 0, ok = 0, locked = false;
      function ask() {
        var m = make(lv); locked = false;
        body.innerHTML = '<p class="xp-dots-l">' + (n + 1) + ' / 5</p><div class="xp-q">' + m.q + '</div>' +
          '<div class="xp-row">' + m.opts.map(function (o, i) { return '<button class="xp-btn xp-opt" data-i="' + i + '">' + o + '</button>'; }).join('') + '</div><p class="xp-txt" id="xpMsg">&nbsp;</p>' +
          '<div class="xp-row"><button class="xp-btn" data-a="say">🔊 읽어 줘요</button></div>';
        body.querySelector('[data-a="say"]').onclick = function () { say(m.say || ''); };
        [].forEach.call(body.querySelectorAll('.xp-opt'), function (b) {
          b.onclick = function () {
            if (locked) return; var i = +b.getAttribute('data-i'), msg = body.querySelector('#xpMsg');
            if (i === m.ans) { locked = true; ok++; b.classList.add('good'); msg.textContent = '맞아요! 👏'; tone(659, 0.9); setTimeout(next, 1100); }
            else { b.classList.add('bad'); b.disabled = true; msg.textContent = '아쉬워요. 다시 골라 봐요.'; }
          };
        });
      }
      function next() { n++; if (n < 5) ask(); else done(); }
      function done() {
        body.innerHTML = '<div class="xp-emo xp-star">⭐</div><p class="xp-big">모두 했어요! 잘했어요</p><p class="xp-txt">5문제 중 ' + ok + '문제를 첫 번에 맞혔어요.</p>' + btnRow([{ v: 'again', t: '다시 하기' }, { v: 'lvl', t: '단계 바꾸기' }, { v: 'home', t: '달력으로' }]);
        body.querySelector('[data-v="again"]').onclick = function () { begin(lv); };
        body.querySelector('[data-v="lvl"]').onclick = pickLv;
        body.querySelector('[data-v="home"]').onclick = api.home;
        tone(784, 1.2); setTimeout(function () { tone(1046.5, 1.4); }, 300);
      }
      ask();
    }
    function pickLv() { levelPick(body, title, '단계를 골라요.', levels, begin); }
    pickLv();
  }

  // ───────── 문 1 (12/17): 크리스마스는 어떤 날? — 그림 이야기 ─────────
  // 쪽마다 움직이는 작은 그림(이모지 조합, 깜빡임은 2.4초에 한 번 이하)
  var SCN = [
    [['🎄', 40, 38, 86, 0], ['🎁', 24, 76, 40, 1], ['🎁', 64, 78, 44, 2], ['⭐', 12, 8, 30, 0, 1], ['✨', 82, 12, 28, 1, 1], ['⛄', 80, 60, 56, 2]],
    [['⭐', 50, 6, 56, 0, 1], ['🛖', 50, 62, 80, 0], ['🐑', 24, 78, 42, 1], ['🐑', 76, 80, 40, 2], ['✨', 18, 20, 26, 1, 1], ['✨', 84, 26, 26, 2, 1]],
    [['🎁', 30, 70, 70, 0], ['💝', 52, 40, 50, 1], ['🎁', 72, 72, 64, 2], ['🤝', 50, 76, 40, 1], ['✨', 14, 18, 28, 0, 1], ['✨', 86, 22, 28, 2, 1]],
    [['🌙', 82, 14, 46, 0], ['🛷', 38, 28, 70, 0], ['🦌', 18, 32, 56, 1], ['🎅', 62, 30, 56, 2], ['🏠', 50, 74, 60, 0], ['✨', 12, 10, 24, 1, 1]],
    [['💌', 30, 52, 70, 0], ['😊', 56, 44, 66, 1], ['🔔', 78, 28, 52, 2], ['🎄', 18, 76, 48, 1], ['✨', 50, 12, 28, 0, 1], ['✨', 88, 60, 24, 2, 1]]
  ];
  function scene(i) {
    return '<div class="xp-scene" aria-hidden="true"><div class="g"></div>' + SCN[i % SCN.length].map(function (o) {
      return '<span class="o' + (o[5] ? ' tw' : '') + '" style="left:' + o[1] + '%;top:' + o[2] + '%;font-size:' + o[3] + 'px;transform:translate(-50%,-50%);animation-delay:' + (o[4] * 0.7) + 's">' + o[0] + '</span>';
    }).join('') + '</div>';
  }
  var EDU = [
    { e: '🎄', t: '12월 25일은 크리스마스예요.', s: '크리스마스는 성탄절이라고도 해요. 우리나라에서는 학교에 오지 않고 쉬는 날(공휴일)이에요.' },
    { e: '🌟', t: '아기 예수님이 태어난 것을 기뻐하는 날이에요.', s: '기독교에서 예수님이 태어난 날로 기념해요. 믿는 마음은 사람마다 달라요. 서로의 마음을 존중해요.' },
    { e: '🎁', t: '고마운 마음을 나누는 날이에요.', s: '가족과 친구에게 고마운 마음을 카드와 작은 선물로 전해요. 큰 선물이 아니어도 괜찮아요.' },
    { e: '🎅', t: '산타클로스는 선물을 주는 이야기 속 할아버지예요.', s: '옛날 착한 일을 많이 한 성 니콜라우스 이야기에서 왔어요. 나눔과 친절을 떠올리게 해요.' },
    { e: '🎬', v: true, t: '영상으로 더 알아봐요', s: '크리스마스 이야기를 그림과 노래로 더 알아봐요. 보고 싶은 영상을 눌러요.' },
    { e: '💌', t: '고마운 사람에게 인사해 볼까요?', s: '"고마워요", "메리 크리스마스" 하고 웃으며 말해 봐요. 오늘 누구에게 인사할지 생각해 봐요.' }
  ];
  function runEdu(body, api) {
    var i = 0;
    function draw() {
      var d = EDU[i];
      body.innerHTML = scene(i) + '<p class="xp-big">' + esc(d.t) + '</p><p class="xp-txt">' + esc(d.s) + '</p>' +
        (d.v ? '<div class="xp-row">' + [0, 1, 2].map(function (k) { return '<button class="xp-btn xp-vb" data-ev="' + k + '">🎬 ' + esc(VIDS.more.list[k].t) + '</button>'; }).join('') + '</div>' : '') +
        '<div class="xp-dots">' + EDU.map(function (_, k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="xp-row"><button class="xp-btn" data-a="prev"' + (i === 0 ? ' disabled' : '') + '>◀ 앞</button><button class="xp-btn" data-a="say">🔊 읽어 줘요</button>' +
        '<button class="xp-btn" data-a="next">' + (i === EDU.length - 1 ? '끝 ✔' : '다음 ▶') + '</button></div>';
      body.querySelectorAll('[data-ev]').forEach(function (b) { b.onclick = function () { stopSay(); play(VIDS.more, +b.dataset.ev, 'more'); }; });
      body.querySelector('[data-a="prev"]').onclick = function () { stopSay(); if (i > 0) { i--; draw(); } };
      body.querySelector('[data-a="say"]').onclick = function () { say(d.t + ' ' + d.s); };
      body.querySelector('[data-a="next"]').onclick = function () { stopSay(); if (i < EDU.length - 1) { i++; draw(); } else api.home(); };
    }
    draw();
  }

  // ───────── 문 2 (12/18): 트리 장식 세기 ─────────
  var ORN = ['🔴', '⭐', '🔔', '🎁', '🍬', '❄️'];
  function runCount(body, api) {
    quiz(body, '🎄 트리 장식 세기', ['쉬워요 (1~5)', '보통 (1~10)', '도전 (묶어 세기)'], function (lv) {
      var e = ORN[rnd(ORN.length)], n, q, say_;
      if (lv < 2) { n = 1 + rnd(lv === 0 ? 5 : 10); q = '<div class="xp-orn">' + Array(n + 1).join(e + ' ') + '</div><p class="xp-txt">' + e + ' 는 모두 몇 개일까요?</p>'; say_ = '장식은 모두 몇 개일까요?'; }
      else { var g = 2 + rnd(3), per = 2 + rnd(3); n = g * per; var one = Array(per + 1).join(e); q = '<div class="xp-orn">' + Array(g + 1).join('<span class="xp-grp">' + one + '</span>') + '</div><p class="xp-txt">한 상자에 ' + per + '개씩, ' + g + '상자예요. 모두 몇 개일까요?</p>'; say_ = '한 상자에 ' + per + '개씩 ' + g + '상자예요. 모두 몇 개일까요?'; }
      var set = {}; set[n] = 1; while (Object.keys(set).length < 3) { var w = Math.max(1, n + rnd(7) - 3); set[w] = 1; }
      var opts = shuffle(Object.keys(set).map(Number));
      return { q: q, opts: opts.map(String), ans: opts.indexOf(n), say: say_ };
    }, api);
  }

  // ───────── 문 3 (12/19): 선물상자 속엔 뭐가 있을까? ─────────
  var THINGS = [['🧦', '양말'], ['🔔', '종'], ['⭐', '별'], ['⛄', '눈사람'], ['🦌', '사슴'], ['🎄', '트리'], ['🍪', '쿠키'], ['🧣', '목도리'], ['🧤', '장갑'], ['🕯️', '초']];
  function runBoxes(body, api) {
    function round() {
      var items = pickN(THINGS, 3), tgt = items[rnd(3)], open = false;
      body.innerHTML = '<p class="xp-txt">선물상자를 눌러서 열어 봐요!</p><div class="xp-box" id="xpBox" role="button" tabindex="0">🎁</div><div id="xpAsk"></div>';
      var box = body.querySelector('#xpBox'), ask = body.querySelector('#xpAsk');
      function openIt() {
        if (open) return; open = true; box.textContent = tgt[0]; box.classList.add('opened'); tone(784, 0.8);
        ask.innerHTML = '<p class="xp-txt">상자 속에 무엇이 있어요?</p><div class="xp-row">' + items.map(function (t, i) { return '<button class="xp-btn xp-opt" data-i="' + i + '">' + esc(t[1]) + '</button>'; }).join('') + '</div><p class="xp-txt" id="xpMsg">&nbsp;</p><div class="xp-row"><button class="xp-btn" data-a="say">🔊 읽어 줘요</button></div>';
        ask.querySelector('[data-a="say"]').onclick = function () { say('상자 속에 무엇이 있어요? ' + items.map(function (t) { return t[1]; }).join(', ')); };
        [].forEach.call(ask.querySelectorAll('.xp-opt'), function (b) {
          b.onclick = function () {
            var i = +b.getAttribute('data-i'), m = ask.querySelector('#xpMsg');
            if (items[i] === tgt) { b.classList.add('good'); m.textContent = '맞아요! ' + tgt[1] + '이에요. 👏'; say(tgt[1]); tone(659, 0.9); setTimeout(round, 2000); }
            else { b.classList.add('bad'); b.disabled = true; m.textContent = '아쉬워요. 다시 골라 봐요.'; }
          };
        });
      }
      box.onclick = openIt; box.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') openIt(); };
    }
    round();
  }

  // ───────── 문 4 (12/20): 종 울리기 캐럴 — 받침 없는 가사(새로 지은 글) ─────────
  var BELLS = [{ n: '도', f: 523.25 }, { n: '레', f: 587.33 }, { n: '미', f: 659.25 }, { n: '파', f: 698.46 }, { n: '솔', f: 783.99 }];
  var LINES = [
    { t: '크리스마스 오세요', n: [2, 2, 2, 2, 3, 4] },
    { t: '고마워요 고마워요', n: [4, 4, 3, 2, 1] },
    { t: '트리가 예뻐요', n: [0, 1, 2, 3, 4] },
    { t: '우리 다 모여요 메리 크리스마스', n: [4, 3, 2, 1, 0, 0] }
  ];
  function runCarol(body, api) {
    var li = 0, step = 0;
    function draw() {
      var L = LINES[li], next = step < L.n.length ? L.n[step] : -1;
      body.innerHTML = '<p class="xp-big">🔔 종을 울려 노래해요</p><p class="xp-lyric">' + esc(L.t) + '</p>' +
        '<p class="xp-txt">' + (step >= L.n.length ? '잘했어요! ⭐ 다음 줄로 가 봐요.' : '빨간 테두리 종을 차례로 눌러요. (' + step + ' / ' + L.n.length + ')') + '</p>' +
        '<div class="xp-bells">' + BELLS.map(function (b, k) { return '<button class="xp-bell' + (k === next ? ' next' : '') + '" data-k="' + k + '"><span>🔔</span>' + b.n + '</button>'; }).join('') + '</div>' +
        '<div class="xp-row"><button class="xp-btn" data-a="say">🔊 가사 읽기</button><button class="xp-btn" data-a="re">다시</button>' +
        '<button class="xp-btn" data-a="nx"' + (step < L.n.length ? ' disabled' : '') + '>' + (li === LINES.length - 1 ? '끝 ✔' : '다음 줄 ▶') + '</button></div>';
      [].forEach.call(body.querySelectorAll('.xp-bell'), function (el) {
        el.onclick = function () { var k = +el.getAttribute('data-k'); tone(BELLS[k].f); if (step < L.n.length && k === L.n[step]) { step++; if (step >= L.n.length) setTimeout(function () { tone(1046.5, 1.5); }, 350); draw(); } };
      });
      body.querySelector('[data-a="say"]').onclick = function () { say(L.t); };
      body.querySelector('[data-a="re"]').onclick = function () { step = 0; draw(); };
      body.querySelector('[data-a="nx"]').onclick = function () { if (li < LINES.length - 1) { li++; step = 0; draw(); } else api.home(); };
    }
    draw();
  }

  // ───────── 문 5 (12/21): 규칙 찾기 ─────────
  var COLS = ['🔴', '🟢', '🟡', '🔵'];
  function runPattern(body, api) {
    quiz(body, '🔎 규칙 찾기', ['쉬워요 (둘씩)', '보통 (셋씩)'], function (lv) {
      var set = pickN(COLS, lv === 0 ? 2 : 3), seq = [], len = lv === 0 ? 5 : 7;
      for (var i = 0; i < len; i++) seq.push(set[i % set.length]);
      var ans = set[len % set.length], wrong = COLS.filter(function (c) { return c !== ans; }), opts = shuffle([ans].concat(pickN(wrong, 2)));
      return { q: '<div class="xp-orn">' + seq.join(' ') + ' <span class="xp-qm">❓</span></div><p class="xp-txt">다음에 올 장식은 무엇일까요?</p>', opts: opts, ans: opts.indexOf(ans), say: '다음에 올 장식은 무엇일까요?' };
    }, api);
  }

  // ───────── 문 6 (12/22): 그림 빙고 ─────────
  var BINGO = [['🧦', '양말'], ['🔔', '종'], ['⭐', '별'], ['⛄', '눈사람'], ['🦌', '사슴'], ['🎄', '트리'], ['🍪', '쿠키'], ['🧣', '목도리'], ['🎁', '선물'], ['🕯️', '초'], ['🎅', '산타'], ['🍬', '사탕']];
  function runBingo(body, api) {
    function play() {
      var board = pickN(BINGO, 9), order = shuffle(board), idx = 0, marked = [], done = false;
      function lines() { var L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]], c = 0; L.forEach(function (l) { if (l.every(function (i) { return marked[i]; })) c++; }); return c; }
      function draw(msg) {
        var cur = order[idx];
        body.innerHTML = '<p class="xp-txt">' + (idx < 9 ? '불러 주는 그림: <b style="font-size:1.6em">' + cur[0] + ' ' + esc(cur[1]) + '</b> 을(를) 찾아 눌러요.' : '모두 찾았어요! ⭐ 빙고 ' + lines() + '줄!') + '</p>' +
          '<div class="xp-bingo">' + board.map(function (t, i) { return '<button class="xp-c' + (marked[i] ? ' ok' : ' up') + '" data-i="' + i + '">' + t[0] + '</button>'; }).join('') + '</div>' +
          '<p class="xp-txt" id="xpMsg">' + (msg || '&nbsp;') + '</p><div class="xp-row"><button class="xp-btn" data-a="say">🔊 불러 줘요</button><button class="xp-btn" data-a="again">다시 하기</button></div>';
        body.querySelector('[data-a="say"]').onclick = function () { if (idx < 9) say(cur[1]); };
        body.querySelector('[data-a="again"]').onclick = play;
        [].forEach.call(body.querySelectorAll('.xp-c'), function (b) {
          b.onclick = function () {
            if (idx >= 9) return; var i = +b.getAttribute('data-i');
            if (board[i] === cur) { marked[i] = true; idx++; tone(659, 0.8); var n = lines(); draw(n ? '빙고 ' + n + '줄! 👏' : '맞아요! 👏'); if (idx >= 9) { tone(784, 1.2); setTimeout(function () { tone(1046.5, 1.4); }, 300); } else say(order[idx][1]); }
            else { body.querySelector('#xpMsg').textContent = '아쉬워요. 다른 칸을 눌러 봐요.'; }
          };
        });
      }
      draw(); say(order[0][1]);
    }
    play();
  }

  // ───────── 문 7 (12/23): 예쁜 말 카드 ─────────
  var WORDS = [['💛', '고마워요'], ['🤗', '사랑해요'], ['🤝', '도와줄까요?'], ['🎈', '같이 놀자'], ['👍', '잘했어요'], ['🙏', '미안해요']];
  function runWords(body, api) {
    var seen = {};
    function draw() {
      var n = Object.keys(seen).length;
      body.innerHTML = '<p class="xp-txt">카드를 눌러서 예쁜 말을 들어 봐요. (' + n + ' / ' + WORDS.length + ')</p><div class="xp-wgrid">' +
        WORDS.map(function (w, i) { return '<button class="xp-w' + (seen[i] ? ' seen' : '') + '" data-i="' + i + '"><span>' + w[0] + '</span><b>' + esc(w[1]) + '</b></button>'; }).join('') + '</div>' +
        '<p class="xp-txt">' + (n === WORDS.length ? '모두 들었어요! 오늘 한 친구에게 말해 봐요. ⭐' : '&nbsp;') + '</p>';
      [].forEach.call(body.querySelectorAll('.xp-w'), function (b) { b.onclick = function () { var i = +b.getAttribute('data-i'); seen[i] = 1; say(WORDS[i][1]); tone(698, 0.7); draw(); }; });
    }
    draw();
  }

  // ───────── 문 8 (12/24): 우리 반 협동 트리 ─────────
  var DECOS = ['🔴', '🟡', '🔵', '⭐', '🔔', '🎁', '🍬'];
  function runTree(body, api) {
    var cur = DECOS[0], placed = [];
    function draw() {
      body.innerHTML = '<p class="xp-txt">장식을 고르고 트리를 눌러서 달아요. 친구들과 돌아가며 해 봐요.</p>' +
        '<div class="xp-trow">' + DECOS.map(function (d) { return '<button class="xp-d' + (d === cur ? ' sel' : '') + '" data-d="' + d + '">' + d + '</button>'; }).join('') + '</div>' +
        '<div class="xp-tree" id="xpTree"><svg viewBox="0 0 300 330" width="100%" height="100%"><path d="M150 14 L58 130 L92 126 L36 214 L78 208 L14 296 L286 296 L222 208 L264 214 L208 126 L242 130 Z" fill="#2f8f4e" stroke="#1d6b36" stroke-width="5" stroke-linejoin="round"/><rect x="132" y="296" width="36" height="26" fill="#7a4a2a"/><path d="M150 -2 l8 16 18 2 -13 12 4 18 -17 -9 -17 9 4 -18 -13 -12 18 -2z" fill="#ffd23f" stroke="#d49b00" stroke-width="3"/></svg>' +
        placed.map(function (p) { return '<span class="xp-pl" style="left:' + p.x + '%;top:' + p.y + '%">' + p.d + '</span>'; }).join('') + '</div>' +
        '<div class="xp-row"><button class="xp-btn" data-a="undo"' + (placed.length ? '' : ' disabled') + '>↩ 하나 지우기</button><button class="xp-btn" data-a="clr"' + (placed.length ? '' : ' disabled') + '>다 지우기</button><span class="xp-txt" style="margin:0">달린 장식 ' + placed.length + '개</span></div>';
      [].forEach.call(body.querySelectorAll('.xp-d'), function (b) { b.onclick = function () { cur = b.getAttribute('data-d'); draw(); }; });
      body.querySelector('#xpTree').onclick = function (e) {
        var r = this.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
        if (y < 6 || y > 90) return; placed.push({ x: x, y: y, d: cur }); tone(523 + rnd(5) * 60, 0.6); draw();
      };
      body.querySelector('[data-a="undo"]').onclick = function () { placed.pop(); draw(); };
      body.querySelector('[data-a="clr"]').onclick = function () { placed = []; draw(); };
    }
    draw();
  }

  // ───────── 문 9 (12/25): 메리 크리스마스! ─────────
  var GREET = ['메리 크리스마스!', '고마워요!', '행복하세요!', '사랑해요!'];
  function runMerry(body, api) {
    body.innerHTML = '<div class="xp-emo xp-star">🎅🎄🎁</div><p class="xp-big">메리 크리스마스!</p><p class="xp-txt">인사말을 눌러서 듣고, 따라 말해 봐요.</p>' +
      '<div class="xp-row">' + GREET.map(function (g, i) { return '<button class="xp-btn" data-i="' + i + '">🔊 ' + esc(g) + '</button>'; }).join('') + '</div>';
    [].forEach.call(body.querySelectorAll('[data-i]'), function (b) { b.onclick = function () { say(GREET[+b.getAttribute('data-i')]); tone(784, 1); }; });
  }

  // 달력의 문: date 부터 열려요. 새 활동은 한 줄만 더하면 돼요(문 칸은 3개씩 줄을 이어요).
  var ACTS = [
    { id: 'edu', date: '12-17', name: '크리스마스는 어떤 날?', icon: '🎅', sub: '그림 이야기 듣기', run: runEdu },
    { id: 'count', date: '12-18', name: '트리 장식 세기', icon: '🎄', sub: '쉬움 · 보통 · 도전', run: runCount },
    { id: 'box', date: '12-19', name: '선물상자 속엔?', icon: '🎁', sub: '열어 보고 낱말 고르기', run: runBoxes },
    { id: 'carol', date: '12-20', name: '종 울리기 캐럴', icon: '🔔', sub: '받침 없는 노래', run: runCarol },
    { id: 'pat', date: '12-21', name: '규칙 찾기', icon: '🔎', sub: '다음 장식은?', run: runPattern },
    { id: 'bingo', date: '12-22', name: '크리스마스 빙고', icon: '🧩', sub: '그림 빙고 3×3', run: runBingo },
    { id: 'word', date: '12-23', name: '예쁜 말 카드', icon: '💌', sub: '듣고 따라 말하기', run: runWords },
    { id: 'tree', date: '12-24', name: '우리 반 협동 트리', icon: '🌟', sub: '함께 장식 달기', run: runTree },
    { id: 'merry', date: '12-25', name: '메리 크리스마스!', icon: '🎉', sub: '인사말 말하기', run: runMerry }
  ];

  function home() {
    clearFoot();
    var body = root.querySelector('.xp-body'), title = root.querySelector('h2');
    title.textContent = '🎅 산타 마을 달력';
    var back = root.querySelector('[data-a="back"]'); back.hidden = true;
    body.innerHTML = '<div class="xp-home"><p class="xp-txt" style="margin:0 0 10px;text-align:center">날마다 문이 하나씩 열려요. 열린 문을 눌러요! 🎁</p><div class="xp-vrow"><button class="xp-btn xp-vb" data-v="song">🎵 크리스마스 노래 영상</button><button class="xp-btn xp-vb" data-v="more">🎬 이야기·율동·만들기 영상</button><button class="xp-btn xp-vb xp-share" data-v="share">📌 수업 나눔판</button></div><div class="xp-doors"></div></div>';
    body.style.justifyContent = 'flex-start';
    body.querySelectorAll('.xp-vb').forEach(function (b) { b.onclick = function () { if (b.dataset.v === 'share') share(); else videos(b.dataset.v); }; });
    var g = body.querySelector('.xp-doors');
    var COLORS = ['#c0392b', '#1f8a4c', '#2a6fb5', '#d9822b', '#8e44ad', '#16919b', '#b5373f', '#3b7d2a', '#c79a00'];
    var openList = ACTS.filter(isOpen), last = openList.length ? openList[openList.length - 1] : null;
    ACTS.forEach(function (a, n) {
      var b = document.createElement('button'), op = isOpen(a), day = parseInt(a.date.slice(3), 10);
      b.className = 'xp-door' + (op ? '' : ' lock') + (op && a === last && !ALL ? ' today' : '');
      b.style.setProperty('--c', COLORS[n % COLORS.length]);
      b.innerHTML = '<i class="dn">' + day + '</i>' + (op ? '' : '<span class="lk">🔒</span>') + '<span class="ic">' + a.icon + '</span><b>' + esc(a.name) + '</b><small>' + (op ? esc(a.sub) : '12월 ' + day + '일에 열려요') + '</small>' + (op && a === last && !ALL ? '<i class="tg">오늘!</i>' : '');
      if (op) b.onclick = function () { go(a); }; else b.disabled = true;
      g.appendChild(b);
    });
  }
  // 유튜브 모음(유치원·초등 저학년용). 학교 PC에서 영상 페이지를 열어 재생·퍼가기 허용·가족 시청 가능을 확인한 것만 넣었어요(2026-12-17).
  // 영상 저작권은 만든 곳에 있어요. 넣고 빼려면 아래 목록 한 줄만 고치면 돼요.
  var VIDS = {
    song: { title: '🎵 크리스마스 노래', list: [
    {id:'tUoS_Lg__7I',t:'징글벨',c:'핑크퐁',l:'2:03',g:'노래'},
    {id:'od4p2QVkAyg',t:'달려라 산타와 크리스마스 사슴',c:'핑크퐁',l:'1:54',g:'노래'},
    {id:'m-LCzEpLAFI',t:'정글벨 (정글 동물과 산타)',c:'핑크퐁',l:'1:58',g:'노래'},
    {id:'E18quNLJLlM',t:'구해줘! 산타 구출 대작전',c:'핑크퐁',l:'3:27',g:'노래'},
    {id:'834S88Ix9O4',t:'울면안돼',c:'톰토미',l:'2:28',g:'노래'},
    {id:'hd1d90yCdH0',t:'루돌프사슴코',c:'톰토미',l:'2:12',g:'노래'},
    {id:'grmbM0dDBPk',t:'산타할아버지 우리 마을에',c:'꼬미꼬미',l:'1:13',g:'노래'},
    {id:'sv_cKYrt-Qc',t:'루돌프사슴코',c:'꼬미꼬미',l:'2:20',g:'노래'},
    {id:'Nse047Y9tzc',t:'고요한 밤 거룩한 밤',c:'꼬미꼬미',l:'1:52',g:'노래'},
    {id:'R_OCP6zqsT4',t:'스노우볼',c:'뽀로로',l:'3:22',g:'노래'},
    {id:'nXnixBk391U',t:'Jingle Bells (영어동요)',c:'뽀로로',l:'1:53',g:'노래'},
    {id:'2BMHuAgswHo',t:'축하해요 기쁜 크리스마스',c:'베베핀',l:'3:20',g:'노래'},
    {id:'52VfPxEwons',t:'크리스마스 아침송',c:'베베핀',l:'3:36',g:'노래'},
    {id:'eQ34DSTjsLQ',t:'Jingle Bells',c:'Super Simple Songs',l:'3:10',g:'노래'},
    {id:'VJXg2xmdG7k',t:'Jingle Jingle Little Bell',c:'Super Simple Songs',l:'2:27',g:'노래'}
    ] },
    more: { title: '🎬 이야기·율동·만들기', list: [
    {id:'ERf7VpFsH6I',t:'크리스마스 트리는 왜 만들까?',c:'주니토니',l:'4:36',g:'알아봐요'},
    {id:'Qt4zmvlK-Ds',t:'성탄절 크리스마스 알아보기',c:'초기공tv',l:'3:59',g:'알아봐요'},
    {id:'i92vj-uPUr4',t:'크리스마스가 궁금한 다은이 일기',c:'콩냥교실',l:'5:10',g:'알아봐요'},
    {id:'lYlnPUMZrPo',t:'꼬마 신선 타오 – 산타할아버지와 크리스마스',c:'EBS 키즈',l:'11:16',g:'이야기'},
    {id:'oFujTF8N-mc',t:'크리스마스 전날 밤',c:'핑크퐁',l:'4:28',g:'이야기'},
    {id:'23eOwmZB3Yg',t:'구두쇠 스크루지 할아버지',c:'핑크퐁',l:'5:33',g:'이야기'},
    {id:'S7GXZFeEe3w',t:'호두까기 인형',c:'핑크퐁',l:'5:03',g:'이야기'},
    {id:'l48JakT6ICw',t:'크리스마스 뮤지컬 동화',c:'베베핀',l:'5:31',g:'이야기'},
    {id:'nHddR9u6wCY',t:'메리 트위스트마스 체조',c:'핑크퐁',l:'1:49',g:'율동'},
    {id:'fzWFFwm1h0A',t:'S-A-N-T-A 체조',c:'핑크퐁',l:'1:55',g:'율동'},
    {id:'9NLxyJavtYw',t:'오늘은 크리스마스 체조',c:'핑크퐁',l:'2:15',g:'율동'},
    {id:'pl5rTlkCweo',t:'튼튼쌤 율동체조교실 크리스마스',c:'핑크퐁',l:'10:29',g:'율동'},
    {id:'fBi2dwq51lQ',t:'크리스마스 트리 협동작품 만들기',c:'꿈틀이',l:'2:13',g:'만들기'},
    {id:'823lljDelsU',t:'제일 쉬운 크리스마스 리스 종이접기',c:'색종이 연구소',l:'1:57',g:'만들기'},
    {id:'VYSrjkbRxYM',t:'쉬운 크리스마스 리스 종이접기',c:'색종이 연구소',l:'4:44',g:'만들기'}
    ] }
  };
  var vidFrame = null;
  function ytThumb(id) { return 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; }
  function videos(kind) {
    open();
    stopSay();
    var V = VIDS[kind] || VIDS.song, kind = VIDS[kind] ? kind : 'song', body = root.querySelector('.xp-body'), back = root.querySelector('[data-a="back"]');
    root.querySelector('h2').textContent = V.title; back.hidden = false;
    vidFrame = null;
    body.style.justifyContent = 'flex-start';
    body.innerHTML = '<div class="xp-vrow"><button class="xp-btn xp-vb' + (kind === 'song' ? ' on' : '') + '" data-v="song">🎵 노래</button><button class="xp-btn xp-vb' + (kind === 'more' ? ' on' : '') + '" data-v="more">🎬 이야기·율동·만들기</button></div><div class="xp-vgrid">' + V.list.map(function (v, i) {
      return '<button class="xp-vc" data-i="' + i + '" aria-label="영상: ' + esc(v.t) + '"><span class="th"><img src="' + ytThumb(v.id) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility=\'hidden\'"><i class="pl">▶</i><em>' + esc(v.l) + '</em></span><b>' + esc(v.t) + '</b><small>' + esc(v.c) + (v.g ? ' · ' + esc(v.g) : '') + '</small></button>';
    }).join('') + '</div>';
    body.querySelectorAll('.xp-vc').forEach(function (b) { b.onclick = function () { play(V, +b.dataset.i, kind); }; });
    body.querySelectorAll('.xp-vb').forEach(function (b) { b.onclick = function () { videos(b.dataset.v); }; });
  }
  function play(V, i, kind) {
    clearFoot();
    var v = V.list[i], body = root.querySelector('.xp-body');
    body.style.justifyContent = 'center';
    body.innerHTML = '<div class="xp-vwrap"><iframe id="xpYt" src="https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&playsinline=1&modestbranding=1&enablejsapi=1&origin=' + encodeURIComponent(global.location.origin) + '" title="' + esc(v.t) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>' +
      '<p class="xp-vt">' + esc(v.t) + ' · ' + esc(v.c) + '</p><div class="xp-row"><button class="xp-btn" data-a="vl">◀ 영상 목록</button>' + (i < V.list.length - 1 ? '<button class="xp-btn" data-a="vn">다음 영상 ▶</button>' : '') + '</div>' +
      '<p class="xp-vf">유튜브 개인정보 보호 모드(youtube-nocookie.com)로 재생 · 영상 저작권은 만든 곳에 있어요</p>';
    body.querySelector('[data-a="vl"]').onclick = function () { videos(kind); };
    var nx = body.querySelector('[data-a="vn"]'); if (nx) nx.onclick = function () { play(V, i + 1, kind); };
    var f = body.querySelector('#xpYt'); vidFrame = f;
    f.addEventListener('load', function () { try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1 }), '*'); f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'] }), '*'); } catch (e) {} });
    var h = function (e) {
      if (vidFrame !== f) { global.removeEventListener('message', h); return; }
      if (!f.contentWindow || e.source !== f.contentWindow) return;
      var d = e.data; try { if (typeof d === 'string') d = JSON.parse(d); } catch (x) { return; }
      var st = d && (d.event === 'onStateChange' ? d.info : (d.info && d.info.playerState));
      if (st === 0) { global.removeEventListener('message', h); videos(kind); } // 끝나면 유튜브 추천 화면 대신 우리 목록으로
    };
    global.addEventListener('message', h);
  }
  // 크리스마스 수업 나눔판(패들렛): 누구나 자기 수업 자료를 올리고 모두 함께 봐요. 패들렛 공유 설정(링크가 있는 사람 글쓰기)은 주인이 패들렛에서 정해요.
  var PADLET = 'https://padlet.com/newviceom1/padlet-s026gfvqqv4d9owxdoz6';
  function share() {
    stopSay(); clearFoot();
    var body = root.querySelector('.xp-body'), back = root.querySelector('[data-a="back"]');
    root.querySelector('h2').textContent = '📌 크리스마스 수업 나눔판'; back.hidden = false;
    body.style.justifyContent = 'flex-start';
    body.innerHTML = '<p class="xp-big" style="margin:0">내 크리스마스 수업을 나눠요</p>' +
      '<div class="xp-guide"><ol><li>아래 「나눔판 열기」를 눌러요. 새 창에서 패들렛이 열려요.</li><li>＋ 단추를 눌러 제목과 설명을 쓰고, 수업 자료(그림·문서·링크)를 올려요.</li><li>다른 선생님들이 올린 자료도 보고 우리 반 수업에 써 봐요.</li></ol>' +
      '<p class="warn">⚠️ 학생 얼굴이 나온 사진, 학생 이름·번호·장애 정보, 연락처는 올리지 말아요. 글과 그림은 내가 만들었거나 쓸 수 있는 것만 올려요.</p></div>' +
      '<a class="xp-btn xp-go" href="' + PADLET + '" target="_blank" rel="noopener noreferrer">📌 나눔판 열기 ↗</a>';
  }
  // 문마다 어울리는 영상(위치는 VIDS 목록 번호): 눌러서 보고 싶을 때만 열려요
  var DOORV = { count: [['song', 11]], box: [['more', 5]], carol: [['song', 0], ['song', 8], ['song', 14]], pat: [['more', 13]], bingo: [['song', 6]], word: [['more', 7]], tree: [['more', 12], ['more', 4]], merry: [['more', 8], ['more', 9], ['more', 10]] };
  function clearFoot() { var f = root && root.querySelector('.xp-foot'); if (f) f.parentNode.removeChild(f); }
  function go(a) {
    stopSay(); clearFoot();
    var body = root.querySelector('.xp-body'), back = root.querySelector('[data-a="back"]');
    root.querySelector('h2').textContent = a.icon + ' ' + a.name; back.hidden = false;
    a.run(body, { home: home });
    var dv = DOORV[a.id];
    if (dv && root) {
      var ft = document.createElement('div'); ft.className = 'xp-foot';
      ft.innerHTML = '<span>🎬 같이 보면 좋아요</span>' + dv.map(function (d, k) { var v = VIDS[d[0]].list[d[1]]; return '<button class="xp-btn xp-vb" data-k="' + k + '">' + esc(v.t) + '</button>'; }).join('');
      ft.querySelectorAll('button').forEach(function (b) { b.onclick = function () { var d = dv[+b.dataset.k]; clearFoot(); play(VIDS[d[0]], d[1], d[0]); }; });
      root.querySelector('.xp-card').appendChild(ft);
    }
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
  global.JMXmasPlay = { open: open, videos: videos, close: close, acts: function () { return ACTS.slice(); } };
})(window);
