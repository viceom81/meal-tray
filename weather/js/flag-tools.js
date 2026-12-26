/*
 * flag-tools.js — 특수학급이 있는 학교 전용 수업 도구 3가지(docs/flag-tools.md)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js 가 같은 폴더에서 css/flag-tools.css 와 함께 불러와요(정문은 받지 않아요).
 * 여는 곳: 학습 화면(js/flag-hub.js) 아래 도구 줄, 「오늘 우리 교실」(js/flag-today.js) 위 「수업 도구」 단추.
 *   1) 고르기판(choice): 「말해요」(화장실·도와주세요·쉬고 싶어요…)와 「하고 싶어요」(놀이·음악…) 그림 카드.
 *      수준 1·2·3에 따라 2·4·6장. 누르면 크게 보여 주고 낱말로 소리 내요(별칭은 소리에 넣지 않아요).
 *   2) 먼저-다음(ft): 「먼저 ○○ → 다음 ○○」 두 카드와 줄어드는 그림 시계(1·3·5·10분).
 *      시계는 1초마다 조금씩 줄기만 해요(깜빡임 없음). 끝나면 종소리 한 번과 「다 됐어요! 이제 ○○」.
 *   3) 순서 그림 카드(steps): 할 일을 작은 그림 단계로(손 씻기·수업 준비·정리하기·화장실·급식 준비 + 선생님이 만든 것).
 *      한 번에 한 단계만 크게 보여 주고 「했어요」를 누르면 다음 단계. 위에 단계 점이 보여요.
 * 저장(이 기기에만): jm-weather.flag.tools = { mine: [ { t: 이름, s: [단계…] } ] } — 선생님이 만든 순서 그림 카드만(이름 없음).
 * 인터넷 요청 없음. 움직임은 지금 카드가 천천히 커졌다 작아지는 정도(3초에 한 번) · prefers-reduced-motion 이면 멈춰요.
 * API: window.JMFlagTools { open(kind, r, no, {back}) → true, close() } — back 은 닫을 때 부를 함수(오늘 우리 교실로 돌아가기)   kind = 'choice' | 'ft' | 'steps' | 'menu'
 */
(function (G) {
  'use strict';
  var D = G.document;
  var K = 'jm-weather.flag.tools', K_HUB = 'jm-weather.flag.hub';

  function F() { return G.JMFlag || null; }
  function FS() { return G.JMFlagStudent || null; }
  function B() { return G.JMBoard || {}; }
  function chime() { try { if (B().chime) B().chime(); } catch (e) {} }
  function say(t) { try { if (B().speak && B().sayOn && B().sayOn()) B().speak(t); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rd(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function wr(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function level(r, no) { if (!r || !no) return 3; var h = rd(K_HUB) || {}, s = (h.s || {})[r + '|' + no] || {}; return s.lvl >= 1 && s.lvl <= 3 ? s.lvl : 3; }
  function mine() { var o = rd(K) || {}; return (o.mine || []).filter(function (x) { return x && typeof x.t === 'string' && Array.isArray(x.s); }).slice(0, 10); }
  function putMine(a) { wr(K, a.length ? { mine: a.slice(0, 10) } : null); }

  // 고르기판 — 먼저 나오는 것이 수준 1(2장)에서도 보여요
  var SAY = [
    ['🚻', '화장실', '화장실 가고 싶어요'], ['🙋', '도와주세요', '도와주세요'], ['🛋️', '쉬고 싶어요', '쉬고 싶어요'],
    ['🥤', '물 마실래요', '물 마시고 싶어요'], ['➕', '더 할래요', '더 하고 싶어요'], ['✋', '그만할래요', '그만하고 싶어요']
  ];
  var WANT = [
    ['🧸', '놀이', '놀이하고 싶어요'], ['🎵', '음악 듣기', '음악 듣고 싶어요'], ['🖍️', '그림 그리기', '그림 그리고 싶어요'],
    ['📖', '책 보기', '책 보고 싶어요'], ['🧱', '블록', '블록 놀이하고 싶어요'], ['🚶', '산책', '산책하고 싶어요']
  ];
  // 먼저-다음 카드 목록(먼저 = 해야 할 것, 다음 = 좋아하는 것)
  var FIRST = [['✏️', '공부'], ['📘', '국어'], ['🔢', '수학'], ['🧹', '정리'], ['🍽️', '급식'], ['🧼', '손 씻기'], ['🏫', '우리 반 수업'], ['📝', '할 일']];
  var THEN = WANT.concat([['🍪', '간식'], ['💻', '컴퓨터'], ['⭐', '칭찬 별']]);
  var MINS = [1, 3, 5, 10];
  // 순서 그림 카드 기본 묶음(새로 쓴 낱말과 그림 문자)
  var TASKS = [
    { ic: '🧼', t: '손 씻기', s: [['🚰', '물을 틀어요'], ['🧴', '비누를 묻혀요'], ['👐', '손을 문질러요'], ['💧', '물로 헹궈요'], ['🧻', '손을 닦아요']] },
    { ic: '🎒', t: '수업 준비', s: [['📘', '책을 꺼내요'], ['✏️', '필통을 꺼내요'], ['🪑', '자리에 앉아요'], ['👀', '선생님을 봐요']] },
    { ic: '🧹', t: '정리하기', s: [['📚', '책을 넣어요'], ['✏️', '필통을 넣어요'], ['🪑', '의자를 넣어요'], ['🗑️', '쓰레기를 버려요']] },
    { ic: '🚻', t: '화장실 다녀오기', s: [['🙋', '선생님께 말해요'], ['🚶', '화장실에 가요'], ['🧼', '손을 씻어요'], ['🏫', '교실로 돌아와요']] },
    { ic: '🍽️', t: '급식 준비', s: [['🧼', '손을 씻어요'], ['🚶', '줄을 서요'], ['🍱', '식판을 받아요'], ['🙏', '잘 먹겠습니다']] }
  ];

  var root = null, onKey = null, ts = null, tick = 0;

  function head(title) {
    var who = ts.r && ts.no ? '<span class="ftl-who">' + (FS() && FS().charHtml ? FS().charHtml(ts.r, ts.no) : '') + '<b>' + esc(FS() ? FS().label(ts.r, ts.no) : '') + '</b></span>' : '';
    return '<div class="ftl-top">' + G.JMFlagKit.backBtn('data-ftl="close"') + who +
      (ts.kind !== 'menu' ? '<button type="button" class="ftl-back" data-ftl="menu" aria-label="다른 도구 고르기">다른 도구</button>' : '') +
      '<b class="ftl-title">' + esc(title) + '</b><span class="ftl-sp"></span>' +
      G.JMFlagKit.homeBtn('data-ftl="board"') + '</div>';
  }
  function vMenu() {
    return head('수업 도구') + '<div class="ftl-body"><div class="ftl-grid ftl-n3">' +
      '<button type="button" class="ftl-card" data-ftl="k-choice"><span class="ftl-ic">🗂️</span><span class="ftl-t">고르기판</span><small>말하고 싶은 것·하고 싶은 것</small></button>' +
      '<button type="button" class="ftl-card" data-ftl="k-ft"><span class="ftl-ic">⏳</span><span class="ftl-t">먼저-다음</span><small>그림 시계로 남은 시간</small></button>' +
      '<button type="button" class="ftl-card" data-ftl="k-steps"><span class="ftl-ic">🪜</span><span class="ftl-t">순서 그림 카드</span><small>한 단계씩 따라 해요</small></button>' +
      '</div></div>';
  }
  function vChoice() {
    var set = ts.tab === 'want' ? WANT : SAY, n = ts.lvl === 1 ? 2 : (ts.lvl === 2 ? 4 : 6), list = set.slice(0, n);
    if (ts.pick != null) {
      var it = set[ts.pick];
      return head('고르기판') + '<div class="ftl-body ftl-big"><button type="button" class="ftl-bigcard" data-ftl="unpick" aria-label="' + esc(it[2]) + ', 누르면 돌아가요"><span class="ftl-bigic">' + it[0] + '</span><span class="ftl-bigt">' + esc(it[2]) + '</span></button>' +
        '<p class="ftl-hint">선생님께 보여 줘요 · 카드를 누르면 돌아가요</p></div>';
    }
    return head('고르기판') + '<div class="ftl-body"><div class="ftl-tabs" role="tablist">' +
      '<button type="button" class="ftl-tab' + (ts.tab !== 'want' ? ' ftl-on' : '') + '" data-ftl="tab-say" role="tab" aria-selected="' + (ts.tab !== 'want') + '">말해요</button>' +
      '<button type="button" class="ftl-tab' + (ts.tab === 'want' ? ' ftl-on' : '') + '" data-ftl="tab-want" role="tab" aria-selected="' + (ts.tab === 'want') + '">하고 싶어요</button></div>' +
      '<div class="ftl-grid ftl-n' + list.length + '">' + list.map(function (x, i) {
        return '<button type="button" class="ftl-card ftl-cc" data-ftl="pick-' + i + '" aria-label="' + esc(x[2]) + '"><span class="ftl-ic">' + x[0] + '</span><span class="ftl-t">' + esc(x[1]) + '</span></button>';
      }).join('') + '</div></div>';
  }
  function pie(frac) {
    var a = Math.max(0, Math.min(1, frac)) * Math.PI * 2, x = 100 + 86 * Math.sin(a), y = 100 - 86 * Math.cos(a), big = a > Math.PI ? 1 : 0;
    var path = frac >= 0.9999 ? '<circle cx="100" cy="100" r="86" fill="#FF8A5C"/>' : (frac <= 0 ? '' : '<path d="M100 100L100 14A86 86 0 ' + big + ' 1 ' + x.toFixed(1) + ' ' + y.toFixed(1) + 'z" fill="#FF8A5C"/>');
    return '<svg viewBox="0 0 200 200" class="ftl-pie" aria-hidden="true"><circle cx="100" cy="100" r="92" fill="#fff" stroke="#1C3554" stroke-width="6"/>' + path + '<circle cx="100" cy="100" r="8" fill="#1C3554"/></svg>';
  }
  function left() { return ts.end ? Math.max(0, ts.end - Date.now()) : (ts.mins || 3) * 60000; }
  function mmss(ms) { var s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function vFt() {
    var f = FIRST[ts.f || 0], t = THEN[ts.t == null ? 0 : ts.t], total = (ts.mins || 3) * 60000, lf = left(), done = ts.end && lf <= 0;
    if (ts.pickSlot) {
      var src = ts.pickSlot === 'f' ? FIRST : THEN;
      return head(ts.pickSlot === 'f' ? '먼저 할 것 고르기' : '다음에 할 것 고르기') + '<div class="ftl-body"><div class="ftl-grid ftl-n6">' + src.map(function (x, i) {
        return '<button type="button" class="ftl-card ftl-cc" data-ftl="sl-' + i + '"><span class="ftl-ic">' + x[0] + '</span><span class="ftl-t">' + esc(x[1]) + '</span></button>';
      }).join('') + '</div></div>';
    }
    return head('먼저-다음') + '<div class="ftl-body ftl-big"><div class="ftl-ft">' +
      '<button type="button" class="ftl-ftc ftl-first' + (done ? ' ftl-dim' : ' ftl-now') + '" data-ftl="slot-f" aria-label="먼저 ' + esc(f[1]) + ', 누르면 바꿔요"><span class="ftl-ftag">먼저</span><span class="ftl-ic">' + f[0] + '</span><span class="ftl-t">' + esc(f[1]) + '</span></button>' +
      '<div class="ftl-clock">' + pie(lf / total) + '<b class="ftl-left" aria-live="off">' + (done ? '끝!' : mmss(lf)) + '</b></div>' +
      '<button type="button" class="ftl-ftc ftl-then' + (done ? ' ftl-now' : '') + '" data-ftl="slot-t" aria-label="다음 ' + esc(t[1]) + ', 누르면 바꿔요"><span class="ftl-ftag">다음</span><span class="ftl-ic">' + t[0] + '</span><span class="ftl-t">' + esc(t[1]) + '</span></button></div>' +
      (done ? '<p class="ftl-done" role="status">다 됐어요! 이제 ' + esc(t[1]) + '</p>' : '') +
      '<div class="ftl-row">' + MINS.map(function (m) { return '<button type="button" class="ftl-chip' + ((ts.mins || 3) === m ? ' ftl-on' : '') + '" data-ftl="min-' + m + '">' + m + '분</button>'; }).join('') +
      '<button type="button" class="ftl-go" data-ftl="' + (ts.end && !done ? 'stop' : 'start') + '">' + (ts.end && !done ? '멈추기' : '시작') + '</button></div></div>';
  }
  function allTasks() { return TASKS.concat(mine().map(function (m) { return { ic: '⭐', t: m.t, s: m.s.map(function (x) { return ['✔️', x]; }), mine: true }; })); }
  function vSteps() {
    var all = allTasks();
    if (ts.task == null) {
      return head('순서 그림 카드') + '<div class="ftl-body"><div class="ftl-grid ftl-n6">' + all.map(function (x, i) {
        return '<button type="button" class="ftl-card ftl-cc" data-ftl="task-' + i + '"><span class="ftl-ic">' + x.ic + '</span><span class="ftl-t">' + esc(x.t) + '</span><small>' + x.s.length + '단계</small></button>';
      }).join('') + '</div>' +
      (ts.make ? mkForm() : '<button type="button" class="ftl-chip ftl-make" data-hold="make">선생님: 새 순서 그림 카드 만들기 <small>꾹</small><i class="ftl-fill" aria-hidden="true"></i></button>') + '</div>';
    }
    var tk = all[ts.task], i = ts.si || 0, fin = i >= tk.s.length;
    var dots = tk.s.map(function (_, k) { return '<i class="ftl-dot' + (k < i ? ' ftl-ok' : (k === i ? ' ftl-cur' : '')) + '" aria-hidden="true">' + (k < i ? '✓' : k + 1) + '</i>'; }).join('');
    var body = fin
      ? '<div class="ftl-bigcard ftl-fin"><span class="ftl-bigic">🎉</span><span class="ftl-bigt">' + esc(tk.t) + ' 다 했어요!</span></div>'
      : '<div class="ftl-bigcard ftl-step"><span class="ftl-sn">' + (i + 1) + ' / ' + tk.s.length + '</span><span class="ftl-bigic">' + tk.s[i][0] + '</span><span class="ftl-bigt">' + esc(tk.s[i][1]) + '</span></div>' +
        (i + 1 < tk.s.length ? '<p class="ftl-hint">다음: ' + esc(tk.s[i + 1][1]) + '</p>' : '');
    return head(tk.t) + '<div class="ftl-body ftl-big"><div class="ftl-dots" aria-label="' + tk.s.length + '단계 중 ' + Math.min(i + 1, tk.s.length) + '단계">' + dots + '</div>' + body +
      '<div class="ftl-row">' + (i > 0 && !fin ? '<button type="button" class="ftl-chip" data-ftl="sback">← 앞 단계</button>' : '') +
      (fin ? '<button type="button" class="ftl-go" data-ftl="tasks">다른 카드</button><button type="button" class="ftl-chip" data-ftl="again">처음부터</button>'
           : '<button type="button" class="ftl-go" data-ftl="snext" data-focus>했어요 ✓</button>') +
      (tk.mine && fin ? '<button type="button" class="ftl-chip ftl-del" data-ftl="mdel">이 카드 지우기</button>' : '') + '</div></div>';
  }
  function mkForm() {
    var rows = ''; for (var i = 0; i < 6; i++) rows += '<input class="ftl-in" data-si="' + i + '" type="text" maxlength="14" placeholder="' + (i + 1) + '단계' + (i < 2 ? '' : ' (빈칸이면 빼요)') + '" aria-label="' + (i + 1) + '단계">';
    return '<div class="ftl-mk" role="group" aria-label="새 순서 그림 카드 만들기"><b>새 순서 그림 카드 · 실명은 쓰지 마세요</b><input class="ftl-in ftl-mkt" id="ftlMkT" type="text" maxlength="10" placeholder="이름(예: 양치하기)" aria-label="카드 이름">' +
      '<div class="ftl-mkrows">' + rows + '</div><div class="ftl-row"><button type="button" class="ftl-go" data-ftl="msave">저장</button><button type="button" class="ftl-chip" data-ftl="mcancel">닫기</button></div></div>';
  }

  function render() {
    if (!root || !ts) return;
    var body = ts.kind === 'choice' ? vChoice() : ts.kind === 'ft' ? vFt() : ts.kind === 'steps' ? vSteps() : vMenu();
    root.innerHTML = '<div class="ftl-in-wrap">' + body + (ts.msg ? '<p class="ftl-msg" role="status">' + esc(ts.msg) + '</p>' : '') + '</div>';
    ts.msg = '';
    var foc = root.querySelector('[data-focus]'); if (foc) try { foc.focus({ preventScroll: true }); } catch (e) {}
  }
  function startTick() {
    clearInterval(tick);
    tick = setInterval(function () {
      if (!ts || !ts.end) { clearInterval(tick); return; }
      var lf = left(), el = root && root.querySelector('.ftl-clock');
      if (lf <= 0) { clearInterval(tick); chime(); say('다 됐어요'); render(); return; }
      if (el) { var total = (ts.mins || 3) * 60000; el.innerHTML = pie(lf / total) + '<b class="ftl-left" aria-live="off">' + mmss(lf) + '</b>'; }
    }, 1000);
  }

  function act(k) {
    var m; if (!ts) return;
    if (k === 'close') { close(); return; } // 뒤로: 부른 화면(없으면 그 친구 화면·오늘 우리 교실)으로
    if (k === 'board') { ts.back = null; close(); return; }
    if (k === 'menu') { clearInterval(tick); ts = { kind: 'menu', r: ts.r, no: ts.no, lvl: ts.lvl, back: ts.back }; render(); return; }
    if ((m = /^k-(\w+)$/.exec(k))) { ts.kind = m[1]; render(); return; }
    // 고르기판
    if (k === 'tab-say' || k === 'tab-want') { ts.tab = k === 'tab-want' ? 'want' : 'say'; ts.pick = null; render(); return; }
    if ((m = /^pick-(\d)$/.exec(k))) { ts.pick = +m[1]; var it = (ts.tab === 'want' ? WANT : SAY)[ts.pick]; say(it[2]); render(); return; }
    if (k === 'unpick') { ts.pick = null; render(); return; }
    // 먼저-다음
    if (k === 'slot-f' || k === 'slot-t') { if (ts.end && left() > 0) return; ts.pickSlot = k.slice(-1); render(); return; }
    if ((m = /^sl-(\d+)$/.exec(k))) { if (ts.pickSlot === 'f') ts.f = +m[1]; else ts.t = +m[1]; ts.pickSlot = null; ts.end = 0; render(); return; }
    if ((m = /^min-(\d+)$/.exec(k))) { ts.mins = +m[1]; ts.end = 0; clearInterval(tick); render(); return; }
    if (k === 'start') { ts.end = Date.now() + (ts.mins || 3) * 60000; say('먼저 ' + FIRST[ts.f || 0][1]); render(); startTick(); return; }
    if (k === 'stop') { ts.end = 0; clearInterval(tick); render(); return; }
    // 순서 그림 카드
    if ((m = /^task-(\d+)$/.exec(k))) { ts.task = +m[1]; ts.si = 0; var t0 = allTasks()[ts.task]; if (t0) say(t0.s[0][1]); render(); return; }
    if (k === 'snext') { ts.si = (ts.si || 0) + 1; var tk = allTasks()[ts.task]; if (tk && ts.si < tk.s.length) say(tk.s[ts.si][1]); else say('다 했어요'); render(); return; }
    if (k === 'sback') { ts.si = Math.max(0, (ts.si || 0) - 1); render(); return; }
    if (k === 'again') { ts.si = 0; render(); return; }
    if (k === 'tasks') { ts.task = null; render(); return; }
    if (k === 'mcancel') { ts.make = false; render(); return; }
    if (k === 'msave') {
      var t = ((root.querySelector('#ftlMkT') || {}).value || '').trim().slice(0, 10), ss = [];
      root.querySelectorAll('.ftl-in[data-si]').forEach(function (inp) { var v = inp.value.trim().slice(0, 14); if (v) ss.push(v); });
      if (!t || ss.length < 2) { ts.msg = '이름과 2단계 이상을 써 주세요'; render(); return; }
      var a = mine(); a.push({ t: t, s: ss }); putMine(a); ts.make = false; ts.msg = '「' + t + '」 카드를 만들었어요'; render(); return;
    }
    if (k === 'mdel') { var mi = ts.task - TASKS.length, a2 = mine(); if (mi >= 0) { a2.splice(mi, 1); putMine(a2); } ts.task = null; render(); return; }
  }

  var holdT = 0, held = false;
  function close() {
    var back = ts && ts.back; clearInterval(tick); clearTimeout(holdT);
    if (root) { root.remove(); root = null; }
    if (onKey) { D.removeEventListener('keydown', onKey, true); onKey = null; }
    ts = null;
    if (back) try { back(); } catch (e) {}
  }
  function open(kind, r, no, o) {
    if (ts) { ts.back = null; close(); }
    try { if (B().closeModal && B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
    ts = { kind: kind || 'menu', r: r || null, no: no || 0, lvl: level(r, no), tab: 'say', pick: null, f: 0, t: 0, mins: 3, end: 0, back: o && typeof o.back === 'function' ? o.back : function () { if (r && no && G.JMFlagHub) G.JMFlagHub.open(r, no); else if (G.JMFlagToday) G.JMFlagToday.open(); } };
    root = D.createElement('div'); root.className = 'ftl-wrap'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '수업 도구');
    root.addEventListener('click', function (e) {
      if (!ts) return;
      var h = e.target.closest && e.target.closest('[data-hold]');
      if (h) { if (held) { held = false; return; } ts.msg = '선생님 단추는 꾹 눌러야 열려요'; render(); return; }
      var b = e.target.closest && e.target.closest('[data-ftl]'); if (!b) return;
      chime(); act(b.getAttribute('data-ftl'));
    });
    root.addEventListener('pointerdown', function (e) {
      var b = e.target.closest && e.target.closest('[data-hold]'); if (!b) return;
      clearTimeout(holdT); held = false; b.classList.add('ftl-holding');
      holdT = setTimeout(function () { held = true; if (ts) { ts.make = true; render(); } }, 1200);
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { root.addEventListener(ev, function () { clearTimeout(holdT); var h = root && root.querySelector('.ftl-holding'); if (h) h.classList.remove('ftl-holding'); }); });
    root.addEventListener('keydown', function (e) { var b = e.target.closest && e.target.closest('[data-hold]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (ts) { ts.make = true; render(); } } });
    (D.getElementById('ui') || D.body).appendChild(root);
    onKey = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    D.addEventListener('keydown', onKey, true);
    render();
    return true;
  }

  G.JMFlagTools = { open: open, close: close };
})(window);
