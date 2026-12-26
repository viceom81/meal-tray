/*
 * flag-slots.js — 특수학급이 있는 학교 전용 「칸」(친구마다 · 우리 교실: 프로그램이나 인터넷 주소를 넣어 두고 눌러서 열어요)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요). 쓰는 곳: js/flag-hub.js(학생 화면) · js/flag-today.js(우리 교실, 번호 0).
 * 저장(이 기기에만): jm-weather.flag.slots = { s: { "방|번호": [칸 6개] }, ok: { "YYYYMMDD|방|번호": [✓ 붙은 칸 번호] } } — 별칭은 쓰지 않아요
 *   칸 = { p: 프로그램 id, sub } | { t: 'site', u, n, sub } | { t: 'gal', id, n, sub } | null   (sub: 그 과목 시간이면 초록 테두리)
 *   프로그램 id: 아래 OWN(특수학급 활동) 또는 등록부(js/activities.js JMActivities)
 * 인터넷 주소: 하루 열기와 같은 검사(JMDayOpen.parseSite)·같은 안전한 창(ds.progOf). 주소에 학생 정보를 붙이지 않아요.
 * ✓: 「다 했어요」를 누르면 붙어요(그날만).
 * API: window.JMFlagSlots { html({ r, no, n, sub, ed, attr }), run({ r, no, i, back, todo }), pick({ r, no, i, done }), tapEd({ r, no, done }, 열쇠), watch(back), forget(r, no) }
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit, A = G.JMFlagActs; if (!KT || !A) return;
  var D = G.document, esc = KT.esc, K = 'jm-weather.flag.slots', N = 6;
  var LINK = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="38" fill="#C9DAF0"/><path d="M12 50h76M50 12c-26 24-26 52 0 76M50 12c26 24 26 52 0 76" fill="none" stroke="#3B6FB6" stroke-width="5"/></svg>';
  var OK = '<span class="fbd-ok" role="img" aria-label="했어요"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
  var STAR = '<svg viewBox="0 0 100 100"><path d="M50 6l13 26 29 4-21 20 5 29-26-14-26 14 5-29L8 36l29-4z" fill="#FFC93C" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M35 52l11 11 20-22" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SUBS = ['국어', '수학', '사회', '과학', '영어', '도덕', '음악', '미술', '체육', '실과', '즐거운생활', '창의적 체험활동'];
  function DO() { return G.JMDayOpen || null; }
  function B() { return G.JMBoard || {}; }
  function T() { return G.JMTT && G.JMTT.core; }

  // ───── 넣을 수 있는 특수학급 활동 ─────
  function act(id) { return function (o, back) { return G.JMFlagLesson.act(id, { no: o.no, back: back }); }; }
  function tool(id) { return function (o, back) { return G.JMFlagTools.open(id, o.no ? o.r : null, o.no, { back: back }); }; }
  var OWN = {
    todo: { n: '내 할 일', ic: 'todo', solo: 1, f: function (o) { o.todo(); return true; } },
    study: { n: '공부 정하기', ic: 'steps', all: 1, fix: 1, f: function (o, back) { return G.JMFlagStart.setup({ back: back }); } }, // 한 번 누르면 바로 열려요. 우리 교실 첫 칸에 늘 있어요(뺄 수 없어요)
    plan: { n: '활동 이어 하기', ic: 'steps', all: 1, f: function (o, back) { return G.JMFlagPlan.open({ back: back }); } },
    lesson: { n: '활동 모음', ic: 'split', f: function (o, back) { return G.JMFlagLesson.open({ no: o.no, back: back }); } },
    words: { n: '배울 말', ic: 'words', sub: '국어', f: act('words') }, count: { n: '수 놀이', ic: 'count', sub: '수학', f: act('count') },
    story: { n: '상황 이야기', ic: 'story', f: act('story') }, talk: { n: '말 연습', ic: 'talk', f: act('talk') },
    ready: { n: '우리 반 갈 준비', ic: 'ready', f: act('ready') }, pair: { n: '둘이 함께', ic: 'pair', f: act('pair') },
    split: { n: '따로 또 같이', ic: 'split', f: function (o, back) { return G.JMFlagLesson.split({ no: o.no, back: back }); } },
    move: { n: '몸 풀기', ic: 'move', f: act('move') }, calm: { n: '쉬어 가기', ic: 'calm', f: act('calm') }, voice: { n: '목소리 크기', ic: 'voice', f: act('voice') },
    choice: { n: '고르기판', ic: 'choice', f: tool('choice') }, ft: { n: '먼저-다음', ic: 'ft', f: tool('ft') }, steps: { n: '순서 그림 카드', ic: 'steps', f: tool('steps') },
    meal: { n: '급식', img: 'btn_meal.png', out: 1, f: function () { return G.JMMeal ? G.JMMeal.open() !== false : false; } },
    dayopen: { n: '하루 열기', img: 'btn_dayopen.svg', out: 1, f: function (o) { if (!DO()) return false; if (o.no && KT.FS()) KT.FS().select(o.r, o.no); DO().open(); return true; } }
  };
  // 공부를 다 하고 하는 것(js/flag-start.js 보상 칸에만 보여요) — 화면 밖에서 하는 활동이라 그림만 있어요
  [['rmusic', '음악 듣기'], ['rdraw', '그림 그리기'], ['rblock', '블록 놀이'], ['rwalk', '산책하기'], ['rrest', '쉬기'], ['rtoy', '좋아하는 놀이']].forEach(function (x) { OWN[x[0]] = { n: x[1], ic: x[0], rw: 1, f: function () { return false; } }; });
  var DEF = { R: ['rmusic', 'rdraw', 'rblock', 'rwalk', 'rrest', 'rtoy'], me: ['todo', 'meal', 'dayopen', 'lesson', 'ready', 'choice'], all: ['study', 'dayopen', 'meal', 'calendar', 'weather'], P1: ['move', 'words', 'talk', 'pair', 'calm'], P2: ['move', 'count', 'pair', 'choice', 'calm'], P3: ['voice', 'story', 'talk', 'move'] }; // P1~P3: 활동 이어 하기(js/flag-plan.js)
  function reg() { return G.JMActivities ? G.JMActivities.list().filter(function (e) { return !OWN[e.id] && !G.JMActivities.why(e); }) : []; }
  function regIcon(f) { var ds = DO() && DO().ds; return ds ? '<img src="' + esc(ds.V(ds.ic + f)) + '" alt="" draggable="false">' : LINK; }
  /** 칸 → { n, ic, sub, open(o, back) } | null(지금 쓸 수 없는 칸) */
  function info(v) {
    if (!v) return null;
    if (v.t) {
      var p = DO() ? DO().ds.progOf(v) : null; if (!p) return null;
      return { n: v.n || p.name, ic: v.t === 'gal' ? regIcon('btn_gallery.svg') : LINK, sub: v.sub || '', net: 1, open: function () { return p.open() !== false; } };
    }
    var w = OWN[v.p], sub = v.sub == null ? (w && w.sub) || '' : v.sub;
    if (w) return { n: w.n, ic: w.img ? regIcon(w.img) : A.icon(w.ic), sub: sub, own: !w.out, rw: w.rw, fix: w.fix, todo: v.p === 'todo', open: w.f };
    var e = G.JMActivities && G.JMActivities.get(v.p); if (!e || G.JMActivities.why(e)) return null;
    return { n: e.short || e.name, ic: regIcon(e.icon), sub: sub, card: e.card, closeSel: e.closeSel, open: function () { return e.open() !== false; } };
  }

  // ───── 저장 ─────
  function data() { var o = KT.rd(K) || {}; return { s: o.s || {}, ok: o.ok || {} }; }
  function put(o) {
    var today = day(); Object.keys(o.ok).forEach(function (k) { if (k.slice(0, 8) < today || !o.ok[k].length) delete o.ok[k]; });
    KT.wr(K, Object.keys(o.s).length || Object.keys(o.ok).length ? o : null);
  }
  function day() { return KT.ymd(KT.realNow()).replace(/-/g, ''); }
  function slots(r, no) {
    var a = data().s[r + '|' + no]; if (!Array.isArray(a)) a = (DEF[no] || (no ? DEF.me : DEF.all)).map(function (p) { return { p: p }; });
    if (!no) a = withStudy(a);
    a = a.slice(0, N); while (a.length < N) a.push(null); return a;
  }
  /** 우리 교실 칸: 「공부 정하기」는 늘 첫 칸이에요. 예전에 넣어 둔 「활동 이어 하기」 자리도 이것이 대신해요(활동 이어 하기는 활동 모음과 「선생님」 서랍에 있어요) */
  function withStudy(a) {
    var had = 0; a = a.slice(0, N).filter(function (v) { var y = v && (v.p === 'study' || v.p === 'plan'); if (y) had++; return !y; });
    if (!had && a.length >= N) { var e = a.indexOf(null); a.splice(e < 0 ? N - 1 : e, 1); } // 여섯 칸이 다 찼으면 빈칸부터, 없으면 마지막 칸이 자리를 내줘요
    return [{ p: 'study' }].concat(a);
  }
  function setSlot(r, no, i, v) {
    if (!no && !i) return; // 「공부 정하기」 자리는 바꾸지 않아요
    var o = data(), a = slots(r, no); a[i] = v; o.s[r + '|' + no] = a;
    var k = day() + '|' + r + '|' + no; if (o.ok[k]) o.ok[k] = o.ok[k].filter(function (x) { return x !== i; });
    put(o);
  }
  function keyOf(o) { return o.key || o.no; } // 활동 이어 하기는 key 로, 칸은 친구 번호로 저장해요
  function usable(r, no) { var a = []; slots(r, no).forEach(function (v, i) { if (info(v)) a.push(i); }); return a; }
  function resetDone(r, no) { var o = data(); delete o.ok[day() + '|' + r + '|' + no]; put(o); }
  function done(r, no) { return data().ok[day() + '|' + r + '|' + no] || []; }
  function setDone(r, no, i) { var o = data(), k = day() + '|' + r + '|' + no, a = o.ok[k] || []; if (a.indexOf(i) < 0) a.push(i); o.ok[k] = a; put(o); }
  function forget(r, no) { var o = data(), e = r + '|' + no; delete o.s[e]; Object.keys(o.ok).forEach(function (k) { if (k.slice(9) === e) delete o.ok[k]; }); put(o); }

  // ───── 칸 그리기 ─────
  function match(a, b) { var t = T(); return !!(a && b && (a === b || (t && t.subjectMatch && t.subjectMatch(a, b)))); }
  function html(o) { // o = { r, no, n:칸 수, sub:지금 과목, ed:바꾸는 중, del:「빼기」 단추도(slotx-번호), attr:'data-fhb' }
    var a = slots(o.r, keyOf(o)), ok = o.ed || (KT.view().guest && !o.key) ? [] : done(o.r, keyOf(o)), h = '', nth = 0;
    for (var i = 0; i < o.n; i++) {
      var x = info(a[i]);
      if (!x) { if (o.ed) h += '<button type="button" class="fbd-s fbd-add" ' + o.attr + '="slot-' + i + '">' + (o.num ? (i + 1) + '번 채우기' : '칸 채우기') + '</button>'; continue; } // 빈 칸은 학생에게 보이지 않아요
      nth++; var at = h.length, fix = x.fix && !o.key, hot = o.num ? o.next === i : !o.ed && match(x.sub, o.sub), tag = o.num ? (hot ? '지금 할 것' : '') : hot ? '지금 ' + o.sub + ' 시간' : x.sub, on = ok.indexOf(i) >= 0;
      h += '<button type="button" class="fbd-s' + ' fbd-k' + i + (hot ? ' fbd-hot' : '') + '" ' + o.attr + '="slot-' + i + '"' + ' aria-label="' + esc(x.n) + (hot ? ', ' + esc(tag) : '') + (on ? ', 했어요' : '') + (!o.ed ? '' : fix ? ', 늘 있는 칸이에요' : ', 누르면 바꿔요') + '" style="--i:' + i + '"><span class="fbd-stx">' + (o.num ? '<i class="fbd-num">' + (o.ed ? i + 1 : nth) + '</i>' : '') + '<b>' + esc(x.n) + '</b>' + (fix && o.ed ? '<small>늘 있어요</small>' : '') + (tag ? '<small>' + esc(tag) + '</small>' : '') + '</span>' +
        '<span class="fbd-ic">' + x.ic + '</span>' + (hot && o.no ? '<span class="fbd-peek" aria-hidden="true">' + KT.charH(o.r, o.no) + '</span>' : '') + (on ? '<span class="fbd-stamp" aria-hidden="true">' + STAR + '</span>' : '') + (o.ed && !fix ? '<i class="fbd-chg">' + KT.PEN + '</i>' : '') + '</button>';
      if (o.ed && o.del) h = h.slice(0, at) + '<div class="fbd-sw">' + h.slice(at) + (fix ? '' : '<button type="button" class="fbd-del" ' + o.attr + '="slotx-' + i + '" aria-label="' + esc(x.n) + ' 빼기">빼기</button>') + '</div>';
    }
    return '<div class="fbd-sl fbd-n' + o.n + '">' + (h || '<p class="fbd-none">선생님이 칸을 채우면 여기에 나와요.</p>') + '</div>';
  }

  // ───── 열기 · 「다 했어요」 · 돌아오기 ─────
  // 열린 창 표시와 닫기 단추는 하루 열기(js/dayopen.js OVSEL · closeAll)와 같은 자리를 봐요
  var OPEN = '.jmof, .jmwq, .jmcal, .jmth, .jmdu, .vid-ov, .evt-v, .ttu-wrap.fixed, #songFs, #lunchFs, .sg-ov:not([hidden]):not(#doMark), .jmf, .ftl-wrap, .frt-wrap';
  var bar = null, timer = 0;
  function busy(x) {
    try {
      if ((B().modalName && B().modalName()) || (DO() && DO().running())) return true;
      if (D.querySelector(OPEN)) return true;
      var c = x.card && D.querySelector(x.card); return !!(c && !c.hidden && !c.classList.contains('out'));
    } catch (e) { return false; }
  }
  function shut(x) {
    function click(s) { var b = D.querySelector(s); if (b) try { b.click(); } catch (e) {} }
    try { if (B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
    ['.jmof [data-act="close"]', '.jmwq [data-act="close"]', '.jmcal [data-act="close"]', '.jmth [data-act="close"]', '.jmdu [data-act="close"]', '#songFs .sng-fx', '#lunchFs .lnc-fx', '.sg-ov:not([hidden]) .tl-x'].forEach(click);
    ['JMTray', 'JMMeal', 'JMGallery'].forEach(function (k) { try { var g = G[k]; if (g && g.isOpen && g.isOpen()) g.close(); } catch (e) {} });
    if (x.closeSel) { var c = x.card && D.querySelector(x.card); if (c && !c.hidden) click(x.closeSel); }
  }
  function stop() { clearInterval(timer); timer = 0; if (bar) { bar.remove(); bar = null; } }
  function run(o) { // o = { r, no, i, back(돌아올 화면 열기), todo(할 일 화면) } — 부르는 쪽이 자기 화면을 먼저 닫아요
    var x = info(slots(o.r, keyOf(o))[o.i]); if (!x) { o.back(); return; }
    if (x.todo) { o.todo(); return; }
    stop();
    var opened = false, quiet = 0, ended = false, plan = (slots(o.r, keyOf(o))[o.i] || {}).p === 'study'; // 공부 정하기에는 「다 했어요」가 필요 없어요
    function end(ok) {
      if (ended) return; ended = true; stop(); var un = KT.unlocked();
      if (ok) { setDone(o.r, keyOf(o), o.i); KT.chime(); }
      shut(x);
      if (G.JMFlagTools && D.querySelector('.ftl-wrap')) G.JMFlagTools.close(); // 도구를 닫으면 「수업」 화면이 다시 열릴 수 있어서 도구부터
      D.querySelectorAll('.jmf').forEach(function (e) { var b = e.querySelector('[data-k="__close"]'); if (b) b.click(); });
      if (un) KT.unlock(); // 활동을 닫을 때 선생님 단추까지 잠기지 않게
      o.back();
    }
    setTimeout(function () {
      var ok = false; try { ok = x.open(o, function () { end(false); }) !== false; } catch (e) { console.warn('[칸]', e); }
      if (!ok) { ended = true; o.back(); KT.toast('지금은 열 수 없어요'); return; }
      bar = D.createElement('button'); bar.type = 'button'; bar.className = 'fbd-donebar'; bar.innerHTML = OK + '<span>다 했어요</span>'; bar.hidden = plan;
      bar.addEventListener('click', function () { end(true); });
      (D.getElementById('ui') || D.body).appendChild(bar);
      timer = setInterval(function () {
        if (D.querySelector('.fhb-wrap, .ftd-wrap, .fsu-wrap')) { ended = true; stop(); return; } // 다른 길로 우리 화면이 열렸어요
        bar.hidden = plan || !!(DO() && DO().running()); // 하루 열기는 자기 진행 띠가 있어요
        if (busy(x)) { opened = true; quiet = 0; } else if (opened && ++quiet >= 3) end(false); // 창을 닫으면 저절로 돌아와요
      }, 300);
    }, 60);
  }

  /** 우리 화면 밖의 창을 연 뒤, 그 창이 닫히면 back() — 닫을 때마다 상황판 첫 화면으로 떨어지지 않게 */
  function watch(back) {
    var opened = false, quiet = 0, n = 0, t = setInterval(function () {
      if (D.querySelector('.fhb-wrap, .ftd-wrap, .fsu-wrap') || (!opened && ++n > 25)) { clearInterval(t); return; }
      if (busy({}) || D.querySelector('.fl-ov, .ttu-wrap')) { opened = true; quiet = 0; } else if (opened && ++quiet >= 2) { clearInterval(t); back(); }
    }, 200);
  }

  // ───── 칸 채우기(선생님) ─────
  var ov = null, onKey = null;
  function closePick() { if (!ov) return; ov.remove(); ov = null; D.removeEventListener('keydown', onKey, true); }
  function tapEd(o, k) { // 고치는 동안 칸을 눌렀을 때: slot-번호 = 바꾸기, slotx-번호 = 바로 빼기
    var m = /^slot(x?)-(\d+)$/.exec(k); if (!m) return false; o.i = +m[2];
    if (!o.no && !o.i) KT.toast('공부 정하기는 늘 있는 칸이에요'); else if (m[1]) { setSlot(o.r, o.no, o.i, null); o.done(); } else pick(o);
    return true;
  }
  function pick(o) {
    closePick();
    var cur = slots(o.r, keyOf(o))[o.i], x = info(cur), sub = x ? x.sub : null, tab = cur && cur.t === 'site' ? 'net' : 'our', lab = null, err = '';
    ov = D.createElement('div'); ov.className = 'fbd fbd-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '칸 채우기');
    (D.getElementById('ui') || D.body).appendChild(ov);
    function save(v) { if (v && sub != null) v.sub = sub; setSlot(o.r, keyOf(o), o.i, v); closePick(); o.done(); }
    function tile(k, ic, n, on) { return '<button type="button" class="fbd-pk' + (on ? ' fbd-on' : '') + '" data-p="' + esc(k) + '"><span class="fbd-ic">' + ic + '</span><span>' + esc(n) + '</span></button>'; }
    function paint() {
      var h;
      if (tab === 'our') {
        h = '<h4>특수학급 활동</h4><div class="fbd-pks">' + Object.keys(OWN).filter(function (k) { return k !== 'plan' && !OWN[k].fix && (o.no || !OWN[k].solo) && !(OWN[k].all && (o.no || o.key)) && (!OWN[k].rw || o.key === 'R'); }).sort(function (a, b) { return (OWN[b].rw || 0) - (OWN[a].rw || 0); }).map(function (k) { return tile('p:' + k, info({ p: k }).ic, OWN[k].n, cur && cur.p === k); }).join('') + '</div>' +
          '<h4>상황판 프로그램</h4><div class="fbd-pks">' + reg().map(function (e) { return tile('p:' + e.id, regIcon(e.icon), e.short || e.name, cur && cur.p === e.id); }).join('') + '</div>';
      } else if (tab === 'lab') {
        h = !lab ? '<p>불러오는 중이에요…</p>' : lab.length ? '<div class="fbd-pks">' + lab.map(function (e, i) { return tile('l:' + i, e.v.t === 'gal' ? regIcon('btn_gallery.svg') : LINK, e.n); }).join('') + '</div>' : '<p>지금은 에이랩 목록을 받을 수 없어요.</p>';
      } else {
        h = '<form class="fbd-net"><label>칸 이름<input name="n" maxlength="10" autocomplete="off" placeholder="예: 동요 영상" value="' + (cur && cur.t === 'site' ? esc(cur.n || '') : '') + '"></label><label>인터넷 주소<input name="u" autocomplete="off" inputmode="url" placeholder="https://" value="' + (cur && cur.t === 'site' ? esc(cur.u) : '') + '"></label>' +
          '<button type="submit" class="fbd-pill fbd-on">주소 넣기</button></form><p>주소에 학생 이름이나 정보가 들어 있지 않은지 확인해 주세요. 네이버처럼 막아 둔 곳은 새 탭으로 열려요.</p>' + (err ? '<p class="fbd-err" role="alert">' + esc(err) + '</p>' : '');
      }
      ov.innerHTML = '<div class="fbd-dl"><header><h3>' + (o.name ? esc(o.name) : o.no ? esc(KT.label(o.r, o.no)) + '의 ' : '우리 교실 ') + (o.i + 1) + '번 칸</h3><span class="fbd-sp"></span>' + (cur ? '<button type="button" class="fbd-pill" data-p="clr">비우기</button>' : '') + '<button type="button" class="fbd-pill" data-back data-p="x">닫기</button></header>' +
        '<div class="fbd-bar"><div class="fbd-seg" role="group" aria-label="무엇을 넣을까요">' + [['our', '우리 프로그램'], ['lab', '에이랩'], ['net', '인터넷 주소']].map(function (t) { return '<button type="button" class="fbd-gb' + (tab === t[0] ? ' fbd-on' : '') + '" data-p="t:' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
        '<label class="fbd-when">언제 쓰나요 <select><option value="">언제나</option>' + SUBS.map(function (s) { return '<option' + (sub === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label></div><div class="fbd-scroll">' + h + '</div>' + KT.footClose('data-p="x"') + '</div>';
    }
    function loadLab() {
      if (lab || !DO()) { lab = lab || []; return; }
      DO().ds.lab().then(function (a) {
        lab = !a ? [] : a.apps.map(function (e) { return { n: e.title, v: { t: 'gal', id: e.id, n: e.title } }; }).concat(a.links.map(function (e) { return { n: e.title, v: { t: 'site', u: e.url, n: String(e.title || '').slice(0, 12) } }; }));
        if (ov && tab === 'lab') paint();
      });
    }
    ov.addEventListener('change', function (e) { if (e.target.tagName === 'SELECT') { sub = e.target.value; if (cur && tab !== 'net') { cur.sub = sub; setSlot(o.r, keyOf(o), o.i, cur); } } }); // 이미 찬 칸은 과목만 바꿔도 저장돼요
    ov.addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, i = DO() ? DO().parseSite(f.u.value) : { ok: false, err: '지금은 주소를 넣을 수 없어요' }, nm = f.n.value.replace(/[<>]/g, '').trim();
      if (!i.ok) { var u = f.u.value; err = i.err; paint(); ov.querySelector('[name="u"]').value = u; ov.querySelector('[name="n"]').value = nm; return; }
      save({ t: 'site', u: i.url, n: nm });
    });
    ov.addEventListener('click', function (e) {
      if (e.target === ov) { closePick(); o.done(); return; }
      var b = e.target.closest('[data-p]'); if (!b) return; var k = b.getAttribute('data-p'); KT.chime();
      if (k === 'x') { closePick(); o.done(); } else if (k === 'clr') save(null);
      else if (k.slice(0, 2) === 't:') { tab = k.slice(2); err = ''; if (tab === 'lab') loadLab(); paint(); }
      else if (k.slice(0, 2) === 'l:') save(lab[+k.slice(2)].v);
      else { if (cur && cur.p !== k.slice(2) && sub === (x && x.sub)) sub = null; save({ p: k.slice(2) }); } // 과목을 따로 고르지 않았으면 그 활동의 기본 과목
    });
    onKey = function (e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); closePick(); o.done(); } };
    D.addEventListener('keydown', onKey, true);
    paint(); var f = ov.querySelector('[data-p="x"]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }

  G.JMFlagSlots = { N: N, info: function (r, key, i) { return info(slots(r, key)[i]); }, html: html, run: run, pick: pick, tapEd: tapEd, watch: watch, usable: usable, done: done, resetDone: resetDone, forget: forget };
})(window);
