/*
 * thermo-diff.js — 「어제보다 몇 도?」 안내·해 보기·시험 (서울정문학교 정문학교 상황판 · 온도계 활동 3단계 「어제」)
 * ------------------------------------------------------------
 *   JMThermoDiff.open(host, {
 *     today, yesterday : 상황판이 이미 가진 오늘·어제 기온(°C). 없으면 「연습」 값(6°→9°)으로 보여 줘요(새 외부 호출 없음),
 *     level   : 1쉬움 · 2보통 · 3어려움 (또는 'easy'|'normal'|'hard'). 없으면 이 기기에 저장된 값(선생님 설정) → 보통,
 *     speak(text), chime(), soundOn(), onClose(),
 *     onPrev(), onNext()   // 있으면 머리줄에 ◀ ▶ 가 생겨요(온도계 활동의 앞·다음 단계로 이어 줘요)
 *   }) → { close, root, state }
 *
 * 세 가지: ① 보기 = 어제·오늘 두 온도계를 나란히 두고 눈금 칸을 하나씩 세는 움직임(+1 +2 +3), 「3도 더 높아요」, 6 + 3 = 9
 *          ② 해 봐요 = 막대를 끌거나 ▲▼ 로 한 칸씩 올리고 내리며 칸 세기(틀리면 부드럽게 안내 → 칸 색 → 함께 세기)
 *          ③ 시험 = 수준별 5~6문항 → 별 1~3 · 틀린 문제 다시 보기 · 다음 수준 권유 · 교사용 기록(톱니 꾹 누르기)
 * 수준: 쉬움(차이 0~3 · 식 숨김) · 보통(차이 4~8 · 식 보임/완성) · 어려움(오늘·어제 값 찾기 · 옷차림 · 식 완성).
 * 정답·문항·식·별·기록 규칙은 js/thermo-diff-logic.js 한 곳. 낱말은 JMTempBands. 이 파일은 그리기와 눌림만 해요.
 * 저장(이 기기에만, 이름·사진 없음): 'jm.level.thermodiff' = {level} · 'jm.thermodiff.log' = 최근 20회(점수·수준·시간·틀린 유형)
 * 움직임: 느리고 번쩍임 없이. ?fx=lite · prefers-reduced-motion · html.mg-zoom 에서는 정지 그림(처음부터 완성된 그림). 이름은 jd- 로 시작해요.
 */
(function (global) {
  'use strict';
  var L = global.JMThermoDiffLogic || (typeof require === 'function' ? require('./thermo-diff-logic.js') : null);
  var LSK = 'jm.level.thermodiff', LOGK = 'jm.thermodiff.log';
  var PRAISE = ['잘했어요!', '맞아요!', '멋져요!', '최고예요!'], SOFT = ['다시 해 봐요', '괜찮아요, 다시!', '천천히 봐요'];
  var DIRCOL = { up: '#D93A40', down: '#2A5FC4', same: '#4A5A68' }, DIRBG = { up: '#FFE8D6', down: '#E4F4FF', same: '#EEF1F4' };
  var YCOL = '#8FA0B0', TCOL = '#E5484D';
  var DRESS_ICON = { more: '🧥', same: '👔', less: '👕' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
  function reduced() {
    try { var cl = global.document && global.document.documentElement.classList; if (cl && (cl.contains('fx-lite') || cl.contains('mg-zoom'))) return true; return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function usage(d) { try { global.document.dispatchEvent(new global.CustomEvent('jm-usage', { detail: { type: 'thermo_diff', detail: d } })); } catch (e) {} }
  function store() { try { return global.localStorage; } catch (e) { return null; } }
  function loadJson(k, def) { try { var s = store(), v = s && JSON.parse(s.getItem(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
  function saveJson(k, v) { try { var s = store(); if (s) s.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function savedLevel() { var r = loadJson(LSK, {}); return L.clampLevel(r && r.level) || 2; }

  // ───────── 그림 조각 ─────────
  function arrowSvg(k, col) {
    col = col || DIRCOL[k];
    var p = k === 'up' ? '<path d="M60 14 L104 72 H78 V146 H42 V72 H16 Z" fill="' + col + '"/>' : k === 'down' ? '<path d="M60 146 L104 88 H78 V14 H42 V88 H16 Z" fill="' + col + '"/>' : '<rect x="16" y="48" width="88" height="22" rx="11" fill="' + col + '"/><rect x="16" y="90" width="88" height="22" rx="11" fill="' + col + '"/>';
    return '<svg viewBox="0 0 120 160" aria-hidden="true">' + p + '</svg>';
  }
  var STAR = 'M50 6 L62 36 L94 38 L69 58 L77 90 L50 72 L23 90 L31 58 L6 38 L38 36 Z';
  function starSvg(on) { return '<svg viewBox="0 0 100 96" aria-hidden="true"><path d="' + STAR + '" fill="' + (on ? '#FFC21A' : '#E6E9ED') + '" stroke="' + (on ? '#E39A00' : '#C9CFD6') + '" stroke-width="5" stroke-linejoin="round"/></svg>'; }

  /** 두 온도계(어제 · 오늘) 한 장: 같은 눈금 창을 같이 써요. 눈금 한 칸 = 1도 */
  var W = 640, H = 740, Y0 = 150, AH = 470, CXL = 170, CXR = 470, TW = 76, BULB = 668;
  function thermoMarkup(c) {
    var win = c.win, cells = win.cells, cellH = AH / cells, v, out = [];
    function yOf(x) { return Y0 + (win.hi - x) * cellH; }
    var neg = win.lo < 0 && win.hi > 0 ? '<rect class="jd-negband" x="206" y="' + yOf(0).toFixed(1) + '" width="228" height="' + (yOf(win.lo) + cellH * 0.5 - yOf(0)).toFixed(1) + '" fill="#E4F1FB"/>' : win.hi <= 0 ? '<rect class="jd-negband" x="206" y="' + (Y0 - cellH * 0.5).toFixed(1) + '" width="228" height="' + (AH + cellH).toFixed(1) + '" fill="#E4F1FB"/>' : '';
    out.push(neg);
    out.push('<g class="jd-cells"></g>');
    var fs = Math.min(30, Math.max(14, cellH * 0.62));
    for (v = win.lo; v <= win.hi; v++) {
      var yy = yOf(v).toFixed(1), isZ = v === 0, col = v < 0 ? '#2A5FC4' : '#33414E';
      out.push('<line x1="' + (CXL + TW / 2) + '" x2="' + (CXL + TW / 2 + 22) + '" y1="' + yy + '" y2="' + yy + '" stroke="#5F6E7C" stroke-width="' + (isZ ? 6 : 3) + '" stroke-linecap="round"/>');
      out.push('<line x1="' + (CXR - TW / 2 - 22) + '" x2="' + (CXR - TW / 2) + '" y1="' + yy + '" y2="' + yy + '" stroke="#5F6E7C" stroke-width="' + (isZ ? 6 : 3) + '" stroke-linecap="round"/>');
      out.push('<text class="jd-tk' + (isZ ? ' z' : '') + '" x="' + (W / 2) + '" y="' + (yOf(v) + fs * 0.36).toFixed(1) + '" text-anchor="middle" font-size="' + (isZ ? fs * 1.15 : fs).toFixed(1) + '" fill="' + (isZ ? '#0B5FA5' : col) + '" font-weight="' + (isZ ? 700 : 400) + '">' + esc(L.fmt(v)) + '</text>');
    }
    if (win.lo < 0 && win.hi > 0) out.push('<line class="jd-zero" x1="210" x2="430" y1="' + yOf(0).toFixed(1) + '" y2="' + yOf(0).toFixed(1) + '" stroke="#0B5FA5" stroke-width="3" stroke-dasharray="10 8"/>');
    out.push('<line class="jd-yline" x1="' + (CXL + TW / 2) + '" x2="' + (CXR - TW / 2) + '" y1="0" y2="0" stroke="#F08A00" stroke-width="5" stroke-dasharray="14 10" stroke-linecap="round" visibility="hidden"/>');
    out.push('<line class="jd-target" x1="' + (CXR - TW / 2 - 26) + '" x2="' + (CXR + TW / 2 + 26) + '" y1="0" y2="0" stroke="#F08A00" stroke-width="6" stroke-dasharray="4 10" stroke-linecap="round" visibility="hidden"/>');
    [[CXL, 'L', '어제'], [CXR, 'R', '오늘']].forEach(function (s) {
      var cx = s[0], k = s[1];
      out.push('<g class="jd-tube ' + k + '"><rect x="' + (cx - TW / 2) + '" y="112" width="' + TW + '" height="' + (BULB - 112) + '" rx="' + (TW / 2) + '" fill="#FFFFFF" stroke="#5F6E7C" stroke-width="6"/>' +
        '<circle class="jd-bulb" cx="' + cx + '" cy="' + BULB + '" r="58" fill="' + (k === 'L' ? YCOL : TCOL) + '" stroke="#5F6E7C" stroke-width="6"/>' +
        '<rect class="jd-col" x="' + (cx - 22) + '" y="' + BULB + '" width="44" height="0" rx="22" fill="' + (k === 'L' ? YCOL : TCOL) + '"/></g>');
      out.push('<text class="jd-cap" x="' + cx + '" y="44" text-anchor="middle" font-size="38" fill="#33414E">' + s[2] + '</text>');
      out.push('<text class="jd-val ' + k + '" x="' + cx + '" y="104" text-anchor="middle" font-size="68" font-weight="700" fill="' + (k === 'L' ? '#4A5A68' : '#C2300A') + '"></text>');
      out.push('<g class="jd-grab ' + k + '" visibility="hidden"><circle cx="' + cx + '" cy="0" r="40" fill="#FFFFFF" stroke="#F08A00" stroke-width="8"/><path d="M' + cx + ' -22 l-14 16 h28 z M' + cx + ' 22 l-14 -16 h28 z" fill="#F08A00"/></g>');
    });
    out.push('<g class="jd-badges"></g>');
    return '<svg class="jd-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="어제와 오늘 온도계" preserveAspectRatio="xMidYMid meet">' + out.join('') + '</svg>';
  }
  function buildThermo(host, c) {
    host.innerHTML = thermoMarkup(c);
    var svg = host.querySelector('.jd-svg'), win = c.win, cellH = AH / win.cells, NS = 'http://www.w3.org/2000/svg';
    var th = { svg: svg, win: win, cellH: cellH, cur: { L: null, R: null } };
    function yOf(x) { return Y0 + (win.hi - x) * cellH; }
    th.yOf = yOf;
    function q(s) { return svg.querySelector(s); }
    th.setCol = function (side, v) {
      var col = q('.jd-tube.' + side + ' .jd-col'), g = q('.jd-grab.' + side);
      th.cur[side] = v;
      if (v == null) { col.setAttribute('y', BULB); col.setAttribute('height', 0); col.style.y = BULB + 'px'; col.style.height = '0px'; return; }
      var cv = Math.max(win.lo - 1, Math.min(win.hi + 1, v)), y = yOf(cv);
      col.setAttribute('y', y.toFixed(1)); col.setAttribute('height', (BULB - y).toFixed(1)); col.style.y = y.toFixed(1) + 'px'; col.style.height = (BULB - y).toFixed(1) + 'px';
      if (g) g.setAttribute('transform', 'translate(0 ' + y.toFixed(1) + ')');
    };
    th.setVal = function (side, text, hidden) { var t = q('.jd-val.' + side); t.textContent = text; t.setAttribute('class', 'jd-val ' + side + (hidden ? ' unk' : '')); };
    th.line = function (cls, v) { var l = q('.jd-' + cls); if (v == null) { l.setAttribute('visibility', 'hidden'); return; } var y = yOf(v).toFixed(1); l.setAttribute('y1', y); l.setAttribute('y2', y); l.setAttribute('visibility', 'visible'); };
    th.grab = function (side, on) { var g = q('.jd-grab.' + side); if (!g) return; g.setAttribute('visibility', on ? 'visible' : 'hidden'); svg.setAttribute('data-mv', on ? side : ''); };
    th.cell = function (lo, hi, dir, label, quiet, cls) {   // 눈금 한 칸 색 + 번호표(+1 +2 …)
      var g = q('.jd-cells'), b = q('.jd-badges'), top = yOf(hi), r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', 206); r.setAttribute('width', 228); r.setAttribute('y', top.toFixed(1)); r.setAttribute('height', cellH.toFixed(1)); r.setAttribute('fill', DIRCOL[dir]); r.setAttribute('class', 'jd-cell' + (cls ? ' ' + cls : '') + (quiet ? ' still' : ''));
      g.appendChild(r);
      if (label != null) {
        var m = document.createElementNS(NS, 'g'), cy = top + cellH / 2, rad = Math.min(40, Math.max(22, cellH * 0.42));
        m.setAttribute('class', 'jd-badge' + (quiet ? ' still' : '')); m.setAttribute('transform', 'translate(578 ' + cy.toFixed(1) + ')');
        m.innerHTML = '<circle r="' + rad.toFixed(1) + '" fill="' + DIRCOL[dir] + '"/><text y="' + (rad * 0.36).toFixed(1) + '" text-anchor="middle" font-size="' + (rad * 1.0).toFixed(1) + '" font-weight="700" fill="#FFF">' + esc(label) + '</text>';
        b.appendChild(m);
      }
    };
    th.clearCells = function () { q('.jd-cells').innerHTML = ''; q('.jd-badges').innerHTML = ''; };
    th.clearHint = function () { svg.querySelectorAll('.jd-cell.hintc').forEach(function (e) { e.remove(); }); };
    th.pt = function (ev) { var p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; var m = svg.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 }; };
    th.valAt = function (ev) { return Math.round(win.hi - (th.pt(ev).y - Y0) / cellH); };
    // 처음 상태
    th.setVal('L', c.L && c.L.val != null ? L.fmtDeg(c.L.val) : '?', !(c.L && c.L.val != null));
    th.setVal('R', c.R && c.R.val != null ? L.fmtDeg(c.R.val) : '?', !(c.R && c.R.val != null));
    th.setCol('L', c.L ? c.L.col : null); th.setCol('R', c.R ? c.R.col : null);
    return th;
  }

  // ───────── 열기 ─────────
  function open(host, options) {
    options = options || {}; host = host || global.document.body;
    var doc = global.document, still = reduced();
    var real = L.seeProblem(options.today, options.yesterday);
    var st = { mode: 'see', level: L.clampLevel(options.level) || savedLevel(), closed: false, timers: [], th: null, ask: null, quiz: null, p: null, seeN: 0, firstUsed: false, sound: true, padVal: '', t0: 0 };
    st.home = st.level;
    var root = doc.createElement('div');
    root.className = 'jd-root' + (still ? ' jd-still' : '') + (host === doc.body ? ' jd-fixed' : ''); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '어제보다 몇 도'); root.setAttribute('data-mode', 'see');
    root.innerHTML =
      '<header class="jd-head"><button type="button" class="jd-rb jd-gear" data-jd="gear" aria-label="선생님 설정(꾹 누르기)">⚙</button>' +
      (options.onPrev ? '<button type="button" class="jd-rb" data-jd="prev" aria-label="앞 단계">◀</button>' : '') +
      '<div class="jd-title" aria-live="polite"><span class="jd-ti" aria-hidden="true"></span><span class="jd-tt"></span></div>' +
      (options.onNext ? '<button type="button" class="jd-rb" data-jd="next" aria-label="다음 단계">▶</button>' : '') +
      '<button type="button" class="jd-rb" data-jd="say" aria-label="다시 듣기">🔊</button><button type="button" class="jd-rb" data-jd="close" aria-label="닫기">✕</button></header>' +
      '<main class="jd-main"><section class="jd-thermo"></section><section class="jd-side"><div class="jd-chips"></div><div class="jd-big"></div><div class="jd-eq"></div><div class="jd-ask"></div><div class="jd-nextrow" hidden></div></section></main>' +
      '<footer class="jd-foot" role="group" aria-label="고르기">' +
      '<button type="button" class="jd-fb jd-tab" data-jd="mode" data-v="see"><i aria-hidden="true">👀</i><span>보기</span></button>' +
      '<button type="button" class="jd-fb jd-tab" data-jd="mode" data-v="do"><i aria-hidden="true">✋</i><span>해 봐요</span></button>' +
      '<button type="button" class="jd-fb jd-tab" data-jd="mode" data-v="quiz"><i aria-hidden="true">📝</i><span>시험</span></button><span class="jd-gap"></span>' +
      L.LEVELS.map(function (l) { return '<button type="button" class="jd-fb jd-lv" data-jd="level" data-v="' + l.id + '"><i aria-hidden="true">' + l.icon + '</i><span>' + l.name + '</span></button>'; }).join('') +
      '<span class="jd-gap"></span><button type="button" class="jd-fb jd-re" data-jd="replay"><i aria-hidden="true">▶</i><span>다시</span></button></footer>' +
      '<div class="jd-praise" hidden></div><div class="jd-sheet" hidden></div>';
    host.appendChild(root);
    function $(s) { return root.querySelector(s); }
    function later(fn, ms) { var t = setTimeout(function () { if (st.closed) return; if (!root.isConnected) { close(true); return; } fn(); }, ms); st.timers.push(t); return t; }
    function clearTimers() { st.timers.forEach(clearTimeout); st.timers = []; }
    function soundOn() { return options.soundOn ? !!options.soundOn() : true; }
    function speak(t) {
      if (!t || !soundOn()) return;
      if (options.speak) { try { options.speak(t); } catch (e) {} return; }
      try { var s = global.speechSynthesis; if (!s) return; s.cancel(); var u = new global.SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 0.9; s.speak(u); } catch (e) {}
    }
    function chime() {
      if (!soundOn()) return; if (options.chime) { try { options.chime(); } catch (e) {} return; }
      if (options.speak) return;
      try { var A = global.AudioContext || global.webkitAudioContext, c = new A(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.value = 0.12; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.18); } catch (e) {}
    }
    function title(text, icon, say) { $('.jd-tt').textContent = text || ''; $('.jd-ti').textContent = icon || ''; st.say = say != null ? say : text; }
    function praise(text, soft) { var p = $('.jd-praise'); p.hidden = false; p.className = 'jd-praise' + (soft ? ' soft' : ''); p.innerHTML = '<b>' + esc(text) + '</b>'; later(function () { p.hidden = true; }, soft ? 1300 : 2200); }
    function chips(list) { $('.jd-chips').innerHTML = list.filter(Boolean).join(''); }
    function chip(text, cls, style) { return '<span class="jd-chip' + (cls ? ' ' + cls : '') + '"' + (style ? ' style="' + style + '"' : '') + '>' + esc(text) + '</span>'; }
    function clearSide() { $('.jd-big').innerHTML = ''; $('.jd-eq').innerHTML = ''; $('.jd-ask').innerHTML = ''; $('.jd-ask').className = 'jd-ask'; $('.jd-nextrow').hidden = true; $('.jd-nextrow').innerHTML = ''; $('.jd-praise').hidden = true; st.ask = null; st.padVal = ''; }
    function lvInfo() { return L.level(st.level); }
    function renderFoot() {
      root.setAttribute('data-mode', st.mode === 'result' ? 'quiz' : st.mode); root.setAttribute('data-st', st.mode); root.setAttribute('data-level', st.level);
      root.querySelectorAll('.jd-tab').forEach(function (b) { var on = b.dataset.v === (st.mode === 'result' ? 'quiz' : st.mode); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      root.querySelectorAll('.jd-lv').forEach(function (b) { var on = +b.dataset.v === st.level; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      var re = $('.jd-re'); re.querySelector('span').textContent = st.mode === 'do' ? '새 문제' : st.mode === 'quiz' || st.mode === 'result' ? '처음부터' : '다시 보기'; re.querySelector('i').textContent = st.mode === 'do' ? '↻' : '▶';
    }

    // ── 눈금 창·그림 ──
    function thermoFor(y, t, o) {
      o = o || {}; var win = L.windowOf(y, t);
      st.th = buildThermo($('.jd-thermo'), { win: win, L: o.L || { val: y, col: y }, R: o.R || { val: t, col: t } }); return st.th;
    }
    function eqHtml(parts, o) {   // parts: [a, op, b, '=', c] 또는 [a, '=', c] (null = 빈칸)
      o = o || {}; var cls = parts.length === 5 ? ['a', 'op', 'b', 'op eqs', 'c'] : ['a', 'op eqs', 'c'];
      return '<div class="jd-eqrow" aria-label="' + esc(parts.map(function (x) { return x == null ? '빈칸' : typeof x === 'number' ? L.fmt(x) : x; }).join(' ')) + '">' + parts.map(function (x, i) {
        var k = cls[i], blank = x == null, txt = blank ? '□' : typeof x === 'number' ? L.fmt(x) : x;
        return '<i class="jd-eqx ' + k + (blank ? ' blank' : '') + (o.hide && o.hide.indexOf(i) >= 0 ? ' hid' : '') + '" data-i="' + i + '">' + esc(txt) + '</i>';
      }).join('') + '</div>';
    }
    function dirBox(D) {
      var w = D.dir === 'same' ? '어제와 같아요' : '더 ' + L.DIR_WORD[D.dir];
      return '<div class="jd-dir" data-dir="' + D.dir + '" style="--dc:' + DIRCOL[D.dir] + ';--db:' + DIRBG[D.dir] + '"><span class="jd-da">' + arrowSvg(D.dir) + '</span><span class="jd-dt">' +
        (D.dir === 'same' ? '' : '<b class="jd-dn">' + D.n + '<small>도</small></b>') + '<span class="jd-dw">' + esc(w) + '</span></span></div>';
    }
    function countBox(k, dir) { return '<div class="jd-cnt" style="--dc:' + DIRCOL[dir] + '"><span class="jd-cs">' + (dir === 'down' ? '−' : '+') + '</span><b>' + k + '</b><small>칸</small></div>'; }
    function zoneChips(y, t, real0) {
      var z = L.zone(t, y), D = L.diff(y, t);
      return [real0 === false ? chip('연습이에요', 'prac') : '', z.word ? chip('오늘 ' + L.fmtDeg(t) + ' ' + z.word, 'zone', 'background:' + z.bg + ';border-color:' + z.color) : '', z.rel && D.n ? chip(z.rel, 'rel') : '', D.crosses0 ? chip('0도를 건너요', 'zero') : ''];
    }
    function cardHtml(o, q) {
      var inner;
      if (o.kind === 'dir') inner = '<span class="jd-pic">' + arrowSvg(o.id) + '</span><span class="jd-w">' + (o.id === 'same' ? '같아요' : L.DIR_WORD[o.id]) + '</span>';
      else if (o.kind === 'dress') inner = '<span class="jd-pic emoji" aria-hidden="true">' + DRESS_ICON[o.id] + '</span><span class="jd-w sm">' + esc(o.label) + '</span>';
      else inner = '<span class="jd-w num">' + esc(o.label) + '</span>';
      var st0 = o.kind === 'dir' ? ' style="--c:' + DIRCOL[o.id] + ';--bg:' + DIRBG[o.id] + '"' : '';
      return '<button type="button" class="jd-card ' + o.kind + '" data-jd="card" data-k="' + esc(o.id) + '" aria-label="' + esc(o.label || (o.id === 'same' ? '같아요' : L.DIR_WORD[o.id] || o.id)) + '"' + st0 + '>' + inner + '</button>';
    }
    function padHtml() {
      var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
      return '<div class="jd-padbox"><div class="jd-padrow"><div class="jd-padshow" aria-live="polite"><b class="jd-pv"></b><small class="jd-ph"></small></div>' +
        '<button type="button" class="jd-key ok" data-jd="key" data-v="ok" aria-label="확인">✔</button></div><div class="jd-pad">' +
        keys.map(function (k) { return '<button type="button" class="jd-key" data-jd="key" data-v="' + k + '">' + k + '</button>'; }).join('') +
        '<button type="button" class="jd-key sgn" data-jd="key" data-v="−" aria-label="영하 (마이너스)">−</button><button type="button" class="jd-key del" data-jd="key" data-v="del" aria-label="지우기">⌫</button></div></div>';
    }
    function showPad(q, onAnswer) {
      var a = $('.jd-ask'); a.className = 'jd-ask pad'; a.innerHTML = padHtml(); st.padVal = ''; st.ask = { q: q, onAnswer: onAnswer, wrong: 0 }; padSync();
    }
    function padSync() { var v = $('.jd-pv'); if (v) v.textContent = st.padVal || ''; var ok = $('.jd-key.ok'); if (ok) ok.disabled = L.parsePad(st.padVal) == null; }
    function showCards(q, onAnswer) {
      var a = $('.jd-ask'); a.className = 'jd-ask cards n' + q.options.length; a.innerHTML = q.options.map(function (o) { return cardHtml(o, q); }).join(''); st.ask = { q: q, onAnswer: onAnswer, wrong: 0 };
    }
    function showAsk(q, onAnswer) { if (q.input === 'pad') showPad(q, onAnswer); else showCards(q, onAnswer); }
    function lockAsk(on) { root.querySelectorAll('.jd-card,.jd-key').forEach(function (b) { b.disabled = !!on; }); }
    function hintAsk(q) {
      if (q.input === 'pad') { var h = $('.jd-ph'); if (h) h.textContent = '정답 ' + L.fmt(q.answer); return; }
      root.querySelectorAll('.jd-card').forEach(function (c) { if (L.check(q, c.dataset.k)) c.classList.add('hint'); });
    }
    function phraseOf(q) { return L.phrase(q.y, q.t); }

    // ═════════ ① 보기 ═════════
    function startSee() {
      clearTimers(); clearSide(); st.mode = 'see'; renderFoot();
      var y = real.y, t = real.t, D = L.diff(y, t), sh = L.seeShows(st.level), ss = L.steps(y, t), parts = L.equation(y, t).parts, EQ = L.equation(y, t, 'b');
      var th = st.th = thermoFor(y, t, { R: { val: null, col: y } });
      th.setVal('R', L.fmtDeg(y), false); th.setVal('L', L.fmtDeg(y), false);
      chips(zoneChips(y, t, real.real)); st.seeN++; usage('see-L' + st.level);
      var stepMs = still ? 0 : 1050, t0 = 700;
      title('어제 ' + L.fmtDeg(y) + '에서 시작해요', '👀', '어제는 ' + L.sayDeg(y) + '이에요');
      if (sh.eq) { $('.jd-eq').innerHTML = eqHtml(parts, { hide: D.dir === 'same' ? [] : [2, 3, 4] }); }
      function finish(fast) {
        th.setCol('R', t); th.setVal('R', L.fmtDeg(t), false); $('.jd-big').innerHTML = dirBox(D);
        title(L.phrase(y, t), D.dir === 'up' ? '⬆' : D.dir === 'down' ? '⬇' : '＝', L.sayLine(y, t));
        if (sh.eq) {
          if (sh.blank && D.dir !== 'same') {   // 어려움: 식 완성 — 차이 칸이 빈칸, 숫자 카드 3장
            $('.jd-eq').innerHTML = eqHtml(EQ.parts); var q = { input: 'choice', answer: EQ.answer, options: L.numOptions(L.rng(y * 31 + t * 7 + 3), EQ.answer, 3, false), type: 'eq', level: 3 };
            q.options.forEach(function (o) { o.kind = 'num'; }); showCards(q, function (given, ctl) {
              if (L.check(q, given)) { ctl.ok(); $('.jd-eq').innerHTML = eqHtml(parts); $('.jd-ask').innerHTML = ''; chime(); praise(rnd(PRAISE)); speak(L.sayLine(y, t)); }
              else ctl.bad();
            });
            speak(L.sayLine(y, t) + '. 빈칸에 알맞은 수를 눌러요.');
          } else { $('.jd-eq').innerHTML = eqHtml(parts); speak(L.sayLine(y, t)); }
        } else speak(L.sayLine(y, t));
        if (!fast) chime();
      }
      if (still) {   // 정지 그림: 처음부터 칸 번호까지 다 그려 둬요
        ss.forEach(function (s) { th.cell(s.lo, s.hi, D.dir, (D.dir === 'down' ? '−' : '+') + s.k, true); });
        th.line('yline', y); finish(true); return;
      }
      later(function () { th.line('yline', y); speak('어제는 ' + L.sayDeg(y) + '이에요. 한 칸씩 세어 봐요.'); }, 500);
      if (D.dir === 'same') { later(function () { th.setCol('R', t); $('.jd-big').innerHTML = dirBox(D); finish(); }, t0 + 1200); return; }
      ss.forEach(function (s) {
        later(function () {
          th.setCol('R', s.to); th.setVal('R', L.fmtDeg(s.to), false); th.cell(s.lo, s.hi, D.dir, (D.dir === 'down' ? '−' : '+') + s.k);
          $('.jd-big').innerHTML = countBox(s.k, D.dir); title(s.k + '칸', '🔢', s.k + '칸');
          if (sh.eq) { var b = $('.jd-eqx.b'); if (b) { b.classList.remove('hid'); b.textContent = String(s.k); } var op = $('.jd-eqx.op'); if (op) op.classList.remove('hid'); }
        }, t0 + s.k * stepMs);
      });
      later(finish, t0 + (ss.length + 1) * stepMs + 200);
    }

    // ═════════ ② 해 봐요 ═════════
    function startDo(nextOnly) {
      clearTimers(); clearSide(); st.mode = 'do'; renderFoot();
      var q = null;
      if (!st.firstUsed && !nextOnly) { st.firstUsed = true; q = L.realProblem(st.level, options.today, options.yesterday); if (q) q.real = true; }
      if (!q) q = L.makePractice(st.level, Math.random);
      st.p = { q: q, wrong: 0, phase: null, cur: q.start, solved: false, moveWrong: 0, auto: false };
      usage('do-L' + st.level + '-' + q.kind);
      var y = q.y, t = q.t, D = L.diff(y, t);
      chips(q.hide ? [q.real ? '' : chip('연습이에요', 'prac'), D.crosses0 ? chip('0도를 건너요', 'zero') : ''] : zoneChips(y, t, q.real ? true : false));
      if (q.kind === 'move') { thermoFor(y, t); dirPhase(); }
      else if (q.kind === 'moveEq') { moveSetup(); }
      else if (q.kind === 'findToday') { moveSetup(); }
      else if (q.kind === 'findYest') { moveSetup(); }
      else dressPhase();
    }
    function dirPhase() {
      var p = st.p, q = p.q, th = st.th; p.phase = 'dir';
      th.setCol('L', q.y); th.setCol('R', q.t);
      var qq = { type: 'dir', input: 'choice', answer: q.dir, options: L.dirOptions() };
      title('어제보다 어때요?', '👆', '어제보다 어때요? 맞는 그림을 눌러요.'); speak('어제보다 어때요? 맞는 그림을 눌러요.');
      showCards(qq, function (given, ctl) {
        if (L.check(qq, given)) { ctl.ok(); chime(); praise(rnd(PRAISE)); speak(L.phrase(q.y, q.t) + '. 이제 한 칸씩 세어 봐요.'); later(function () { moveSetup(true); }, 1300); }
        else { ctl.bad(); if (ctl.wrong >= 2) hintAsk(qq); }
      });
    }
    /** 막대 움직이기 화면: 출발 값에서 한 칸씩 올리고 내려요 */
    function moveSetup(fromDir) {
      var p = st.p, q = p.q, win = L.windowOf(q.y, q.t), hideT = q.kind === 'findToday', hideY = q.kind === 'findYest';
      clearSide(); p.phase = 'move'; p.wrong = 0; p.cur = q.start; p.cells = [];
      var o = {};
      if (hideY) { o.L = { val: null, col: q.start }; o.R = { val: q.t, col: q.t }; }
      else if (hideT) { o.L = { val: q.y, col: q.y }; o.R = { val: null, col: q.start }; }
      else { o.L = { val: q.y, col: q.y }; o.R = { val: q.t, col: q.start }; }
      var th = st.th = buildThermo($('.jd-thermo'), { win: win, L: o.L, R: o.R });
      var side = hideY ? 'L' : 'R'; p.side = side;
      th.grab(side, true);
      th.setCol(side, q.start);
      if (!hideT && !hideY) th.line('target', q.target);                // 도착 점선(오늘 값)
      th.line('yline', hideY ? q.t : q.y);                                // 출발선
      var up = q.moveDir === 'up', same = q.moveDir === 'same';
      var phrase;
      if (hideT) phrase = '어제 ' + L.fmtDeg(q.y) + ', ' + (q.dir === 'same' ? '같아요' : q.n + '도 ' + L.DIR_WORD[q.dir]) + ' → 오늘은?';
      else if (hideY) phrase = '오늘 ' + L.fmtDeg(q.t) + ', 어제보다 ' + (q.dir === 'same' ? '같아요' : q.n + '도 ' + L.DIR_WORD[q.dir]) + ' → 어제는?';
      else phrase = same ? L.fmtDeg(q.y) + ' 그대로예요' : L.fmtDeg(q.start) + '에서 ' + L.fmtDeg(q.target) + '까지 ' + (up ? '올려요' : '내려요');
      var say = hideT ? '어제는 ' + L.sayDeg(q.y) + ', ' + (q.dir === 'same' ? '같아요' : q.n + '도 ' + L.DIR_WORD[q.dir]) + '. 막대를 ' + (same ? '그대로 두어요' : q.n + '칸 ' + (up ? '올려요' : '내려요'))
        : hideY ? '오늘은 ' + L.sayDeg(q.t) + ', 어제보다 ' + (q.dir === 'same' ? '같아요' : q.n + '도 ' + L.DIR_WORD[q.dir]) + '. 막대를 ' + (same ? '그대로 두어요' : q.n + '칸 ' + (up ? '올려요' : '내려요'))
        : same ? L.sayDeg(q.y) + ' 그대로예요. 다 했으면 눌러요' : L.sayDeg(q.start) + '에서 ' + L.sayDeg(q.target) + '까지 ' + (up ? '올려요' : '내려요');
      title(phrase, same ? '＝' : up ? '⬆' : '⬇', say);
      $('.jd-big').innerHTML = countBox(0, q.moveDir === 'same' ? 'same' : q.moveDir);
      $('.jd-ask').className = 'jd-ask ctl';
      $('.jd-ask').innerHTML = '<div class="jd-ctl"><button type="button" class="jd-st dn" data-jd="step" data-v="-1" aria-label="한 칸 내려요">▼<small>내려요</small></button>' +
        '<button type="button" class="jd-st up" data-jd="step" data-v="1" aria-label="한 칸 올려요">▲<small>올려요</small></button></div>' +
        '<button type="button" class="jd-done" data-jd="done">✔ 다 했어요</button>';
      st.ask = { move: true }; speak(say); moveSync();
    }
    function moveSync() {
      var p = st.p, q = p.q, th = st.th; if (!p || p.phase !== 'move') return;
      var n = L.movedCount(q.start, p.cur), dir = p.cur > q.start ? 'up' : p.cur < q.start ? 'down' : (q.moveDir === 'same' ? 'same' : q.moveDir);
      var cb = $('.jd-big'); cb.innerHTML = countBox(n, dir);
      var ok = L.moveOk(p.cur, q.target); $('.jd-done').classList.toggle('glow', ok && (st.level <= 2 || p.wrong >= 1));
      th.setVal(p.side, q.hide ? '?' : (p.side === 'R' ? L.fmtDeg(q.t) : L.fmtDeg(q.y)), !!q.hide);
      th.clearCells();
      var s0 = p.cur >= q.start ? 1 : -1, i;   // 지나온 칸 색 + 번호
      for (i = 1; i <= n; i++) { var from = q.start + s0 * (i - 1), to = q.start + s0 * i; th.cell(Math.min(from, to), Math.max(from, to), s0 > 0 ? 'up' : 'down', (s0 > 0 ? '+' : '−') + i, true, 'now'); }
      if (p.hintCells) hintCells();
    }
    function hintCells() {   // 칸 색 힌트: 가야 할 칸을 노랗게(값은 알려 주지 않아요)
      var p = st.p, q = p.q, th = st.th, s0 = q.target >= q.start ? 1 : -1, i;
      th.clearHint();
      for (i = 1; i <= q.moveN; i++) { var from = q.start + s0 * (i - 1), to = q.start + s0 * i; th.cell(Math.min(from, to), Math.max(from, to), 'same', null, true, 'hintc'); }
    }
    function moveTo(v) {
      var p = st.p, th = st.th; if (!p || p.phase !== 'move' || p.solved) return;
      v = Math.max(th.win.lo, Math.min(th.win.hi, Math.round(v)));
      if (v === p.cur) return; p.cur = v; th.setCol(p.side, v); moveSync();
    }
    function doneMove() {
      var p = st.p, q = p.q; if (!p || p.phase !== 'move' || p.solved) return;
      if (L.moveOk(p.cur, q.target)) {
        p.solved = true; chime(); praise(rnd(PRAISE)); var th = st.th; th.grab(p.side, false); p.hintCells = false; th.clearHint();
        if (q.kind === 'move') { th.setVal('R', L.fmtDeg(q.t), false); title(L.phrase(q.y, q.t), '✔', L.sayLine(q.y, q.t)); $('.jd-big').innerHTML = dirBox(L.diff(q.y, q.t)); $('.jd-ask').innerHTML = ''; speak(L.sayLine(q.y, q.t)); later(finishProblem, 900); }
        else if (q.kind === 'moveEq') { later(eqPhase, 900); }
        else later(padPhase, 900);
        return;
      }
      p.wrong++; var n = L.movedCount(q.start, p.cur), hint = L.moveHint(p.cur, q.target);
      var word = hint === 'up' ? '올려요' : '내려요';
      if (p.wrong === 1) { praise(rnd(SOFT), true); speak('다시 한 칸씩 세어 봐요. ' + (q.moveN === 0 ? '움직이지 않아요.' : q.moveN + '칸을 ' + (q.moveDir === 'up' ? '올려요' : '내려요') + '.')); }
      else if (p.wrong === 2) { p.hintCells = true; hintCells(); praise('노란 칸을 세어 봐요', true); speak('노란 칸을 한 칸씩 세어 봐요.'); }
      else { speak('같이 세어 봐요.'); demoCount(); }
    }
    function demoCount() {   // 세 번째: 같이 세기 — 처음 자리에서 한 칸씩 올리고(내리고) 마지막에 다시 해 봐요
      var p = st.p, q = p.q, th = st.th, s0 = q.target >= q.start ? 1 : -1, i; p.cur = q.start; th.setCol(p.side, q.start); moveSync(); p.demoing = true; p.phase = 'demo';
      var ms = still ? 0 : 900;
      for (i = 1; i <= q.moveN; i++) (function (k) { later(function () { p.cur = q.start + s0 * k; th.setCol(p.side, p.cur); p.phase = 'move'; moveSync(); p.phase = 'demo'; speak(String(k)); }, 500 + k * ms); })(i);
      later(function () { p.phase = 'move'; p.demoing = false; p.cur = q.start; th.setCol(p.side, q.start); p.wrong = 1; p.hintCells = true; moveSync(); speak('이제 해 봐요'); }, 700 + (q.moveN + 1) * ms);
    }
    function eqPhase() {   // 보통: 칸을 센 뒤 식 빈칸 채우기
      var p = st.p, q = p.q; clearSide(); p.phase = 'eq'; p.wrong = 0;
      var th = st.th; th.grab(p.side, false); th.line('target', null); th.setCol('R', q.t); th.setVal('R', L.fmtDeg(q.t), false);
      var E = L.equation(q.y, q.t, q.blank || 'b'), D = L.diff(q.y, q.t);
      $('.jd-eq').innerHTML = eqHtml(E.parts); $('.jd-big').innerHTML = dirBox(D);
      title('빈칸에 알맞은 수', '🔢', '빈칸에 알맞은 수를 눌러요.'); speak('빈칸에 알맞은 수를 눌러요.');
      showCards(q, function (given, ctl) {
        if (L.check(q, given)) { ctl.ok(); chime(); $('.jd-eq').innerHTML = eqHtml(L.equation(q.y, q.t).parts); praise(rnd(PRAISE)); speak(L.sayLine(q.y, q.t)); title(L.phrase(q.y, q.t), '✔', L.sayLine(q.y, q.t)); later(finishProblem, 900); $('.jd-ask').innerHTML = ''; }
        else { ctl.bad(); if (ctl.wrong >= 2) hintAsk(q); }
      });
    }
    function padPhase() {   // 어려움: 막대로 찾은 값을 숫자 패드로
      var p = st.p, q = p.q; clearSide(); p.phase = 'pad'; p.wrong = 0;
      var th = st.th; th.grab(p.side, false); th.clearHint();
      var what = q.kind === 'findToday' ? '오늘' : '어제';
      title(what + '은 몇 도예요?', '🔢', what + '은 몇 도예요? 숫자를 눌러요.'); speak(what + '은 몇 도예요? 숫자를 눌러요.');
      showPad(q, function (given, ctl) {
        if (L.check(q, given)) {
          ctl.ok(); chime(); th.setVal(q.kind === 'findToday' ? 'R' : 'L', L.fmtDeg(q.answer), false); th.setCol(q.kind === 'findToday' ? 'R' : 'L', q.answer);
          $('.jd-eq').innerHTML = eqHtml(L.equation(q.y, q.t).parts); $('.jd-big').innerHTML = dirBox(L.diff(q.y, q.t)); $('.jd-ask').innerHTML = '';
          praise(rnd(PRAISE)); title(L.phrase(q.y, q.t), '✔', L.sayLine(q.y, q.t)); speak(L.sayLine(q.y, q.t)); later(finishProblem, 900);
        } else { ctl.bad(); if (ctl.wrong >= 2) hintAsk(q); }
      });
    }
    function dressPhase() {   // 두 날을 견주고 옷차림 고르기(차이 큰 날은 겉옷 더)
      var p = st.p, q = p.q; p.phase = 'dress'; var D = L.diff(q.y, q.t);
      thermoFor(q.y, q.t); st.th.line('yline', q.y);
      $('.jd-big').innerHTML = dirBox(D);
      title('어떻게 입어요?', '👕', '어제는 ' + L.sayDeg(q.y) + ', 오늘은 ' + L.sayDeg(q.t) + '. 어떻게 입어요?'); speak(L.sayLine(q.y, q.t) + '. 어떻게 입어요?');
      showCards(q, function (given, ctl) {
        if (L.check(q, given)) { ctl.ok(); chime(); praise(rnd(PRAISE)); var why = q.answer === 'more' ? '많이 추워졌어요. 겉옷을 더 입어요.' : q.answer === 'less' ? '많이 따뜻해졌어요. 겉옷을 덜 입어요.' : '많이 안 달라요. 어제처럼 입어요.'; title(L.DRESS_WORD[q.answer], '✔', why); speak(why); later(finishProblem, 1500); }
        else { ctl.bad(); if (ctl.wrong >= 2) hintAsk(q); }
      });
    }
    function finishProblem() {
      var n = $('.jd-nextrow'); n.hidden = false; n.innerHTML = '<button type="button" class="jd-go" data-jd="again">한 번 더 하기 ▶</button>';
      var p = st.p; if (p) p.solved = true; usage('do-ok-L' + st.level);
    }

    // ═════════ ③ 시험 ═════════
    function startQuiz() {
      clearTimers(); clearSide(); st.mode = 'quiz'; st.quiz = null; renderFoot(); var Lv = lvInfo();
      var th = st.th = thermoFor(real.y, real.t); th.setVal('R', '?', true); th.setCol('R', null);
      chips([chip(Lv.icon + ' ' + Lv.name + ' · ' + Lv.quiz + '문제', 'zone')]);
      title('시험 봐요', '📝', '시험 봐요. 시작을 눌러요.');
      $('.jd-nextrow').hidden = false; $('.jd-nextrow').innerHTML = '<button type="button" class="jd-go" data-jd="qstart">시작 ▶</button>';
      $('.jd-big').innerHTML = '<div class="jd-intro"><span aria-hidden="true">' + [1, 2, 3].map(function () { return '☆'; }).join('') + '</span><b>' + Lv.quiz + '문제</b></div>';
      speak('시험 봐요. 시작을 눌러요.');
    }
    function qStart() {
      var qs = L.makeQuiz(st.level, Math.random); st.quiz = { qs: qs, i: 0, res: [], t0: Date.now(), review: null, logged: false }; usage('quiz-start-L' + st.level); showQ();
    }
    function dots() {
      var Q = st.quiz, list = Q.review ? Q.review.list : Q.qs, cur = Q.review ? Q.review.i : Q.i;
      return '<div class="jd-dots" aria-label="' + (cur + 1) + ' / ' + list.length + '">' + list.map(function (x, i) { var r = !Q.review && Q.res[i]; return '<i class="' + (i === cur ? 'cur' : r ? (r.ok ? 'ok' : 'no') : '') + '"></i>'; }).join('') + '</div>';
    }
    function qTitle(q) {
      var t = { dir: '어제보다 어때요?', count: '몇 칸 달라요?', today: '오늘은 몇 도?', yest: '어제는 몇 도?', dress: '어떻게 입어요?' }[q.type];
      if (q.type === 'eq') t = '빈칸에 알맞은 수';
      return t;
    }
    function showQ() {
      clearTimers(); clearSide();
      var Q = st.quiz, review = !!Q.review, q = review ? Q.review.list[Q.review.i] : Q.qs[Q.i]; if (!q) { return finishQuiz(); }
      st.mode = 'quiz'; renderFoot();
      var hideT = q.hide === 't', hideY = q.hide === 'y', th = st.th = thermoFor(q.y, q.t, { L: { val: hideY ? null : q.y, col: hideY ? null : q.y }, R: { val: hideT ? null : q.t, col: hideT ? null : q.t } });
      var D = L.diff(q.y, q.t);
      chips([review ? chip('다시 봐요', 'prac') : '', D.crosses0 ? chip('0도를 건너요', 'zero') : '', dots()]);
      var say = '';
      if (q.type === 'today') { th.line('yline', q.y); title('어제 ' + L.fmtDeg(q.y) + ' · ' + L.phrase(q.y, q.t), '❓', '어제는 ' + L.sayDeg(q.y) + ', ' + (D.dir === 'same' ? '같아요' : D.n + '도 ' + L.DIR_WORD[D.dir]) + '. 오늘은 몇 도예요?'); $('.jd-big').innerHTML = dirBox(D); }
      else if (q.type === 'yest') { title('오늘 ' + L.fmtDeg(q.t) + ' · ' + L.phrase(q.y, q.t), '❓', '오늘은 ' + L.sayDeg(q.t) + ', 어제보다 ' + (D.dir === 'same' ? '같아요' : D.n + '도 ' + L.DIR_WORD[D.dir]) + '. 어제는 몇 도예요?'); $('.jd-big').innerHTML = dirBox(D); }
      else if (q.type === 'eq') { var E = L.equation(q.y, q.t, q.blank); title(qTitle(q), '🔢', '빈칸에 알맞은 수를 골라요.'); $('.jd-eq').innerHTML = eqHtml(E.parts); th.line('yline', q.y); }
      else if (q.type === 'dress') { th.line('yline', q.y); title(qTitle(q), '👕', '어제는 ' + L.sayDeg(q.y) + ', 오늘은 ' + L.sayDeg(q.t) + '. 어떻게 입어요?'); $('.jd-big').innerHTML = dirBox(D); }
      else { th.line('yline', q.y); title(qTitle(q), q.type === 'dir' ? '👆' : '🔢', q.type === 'dir' ? '어제보다 어때요? 맞는 그림을 눌러요.' : '어제와 오늘이 몇 칸 달라요?'); }
      showAsk(q, function (given, ctl) { answerQ(q, given, ctl); });
      speak(st.say);
    }
    function reveal(q) {
      var th = st.th, D = L.diff(q.y, q.t); th.setVal('L', L.fmtDeg(q.y), false); th.setVal('R', L.fmtDeg(q.t), false); th.setCol('L', q.y); th.setCol('R', q.t);
      th.line('yline', q.y); th.clearCells(); L.steps(q.y, q.t).forEach(function (s) { th.cell(s.lo, s.hi, D.dir, (D.dir === 'down' ? '−' : '+') + s.k, true); });
    }
    function answerQ(q, given, ctl) {
      var Q = st.quiz, ok = L.check(q, given);
      if (Q.review) {   // 다시 보기: 맞을 때까지(힌트와 함께), 기록하지 않아요
        if (ok) { ctl.ok(); chime(); praise(rnd(PRAISE)); reveal(q); later(function () { Q.review.i++; if (Q.review.i >= Q.review.list.length) { Q.review = null; showResult(); } else showQ(); }, 1400); }
        else { ctl.bad(); hintAsk(q); }
        return;
      }
      Q.res.push({ type: q.type, ok: ok, id: q.id }); lockAsk(true);
      if (ok) { ctl.ok(); chime(); praise(rnd(PRAISE)); speak('맞아요'); }
      else { ctl.mark(); praise('괜찮아요', true); hintAsk(q); speak('괜찮아요. 정답은 이거예요.'); }
      reveal(q);
      later(function () { Q.i++; if (Q.i >= Q.qs.length) finishQuiz(); else showQ(); }, ok ? 1400 : 2400);
    }
    function finishQuiz() {
      var Q = st.quiz; if (!Q.logged) {
        Q.logged = true; var rec = L.makeLog(st.level, Q.res, (Date.now() - Q.t0) / 1000);
        saveJson(LOGK, L.addLog(loadJson(LOGK, []), rec)); Q.rec = rec; usage('quiz-end-L' + st.level + '-s' + rec.stars);
      }
      showResult();
    }
    function showResult() {
      clearTimers(); clearSide(); var Q = st.quiz, rec = Q.rec; st.mode = 'result'; renderFoot();
      var adv = L.advice(st.level, rec.stars), wrongQs = Q.qs.filter(function (q, i) { return Q.res[i] && !Q.res[i].ok; });
      var th = st.th = thermoFor(real.y, real.t); th.setVal('R', '?', true); th.setCol('R', null); $('.jd-thermo').classList.add('dim');
      chips([chip(L.level(st.level).icon + ' ' + L.level(st.level).name, 'zone')]);
      var word = rec.stars === 3 ? '아주 잘했어요!' : rec.stars === 2 ? '잘했어요!' : '다음에 또 해요';
      title(word, '⭐', word + ' ' + rec.n + '문제 중 ' + rec.ok + '문제 맞았어요.');
      $('.jd-big').innerHTML = '<div class="jd-result"><div class="jd-stars" aria-label="별 ' + rec.stars + '개">' + [1, 2, 3].map(function (i) { return '<span class="jd-star' + (i <= rec.stars ? ' on' : '') + '" style="--i:' + i + '">' + starSvg(i <= rec.stars) + '</span>'; }).join('') + '</div><div class="jd-score"><b>' + rec.ok + '</b> / ' + rec.n + '</div></div>';
      var btn = '';
      if (adv.kind === 'up') btn += '<button type="button" class="jd-go up" data-jd="lv" data-v="' + adv.to + '">' + L.level(adv.to).icon + ' ' + L.level(adv.to).name + ' ▶</button>';
      if (adv.kind === 'done') btn += '<span class="jd-sayhi">' + esc(adv.say) + '</span>';
      if (wrongQs.length) btn += '<button type="button" class="jd-go alt" data-jd="review">↻ 틀린 것 (' + wrongQs.length + ')</button>';
      btn += '<button type="button" class="jd-go alt" data-jd="qagain">한 번 더</button>';
      if (adv.kind === 'down') btn += '<button type="button" class="jd-go soft" data-jd="lv" data-v="' + adv.to + '">' + L.level(adv.to).icon + ' ' + L.level(adv.to).name + ' 연습</button>';
      $('.jd-nextrow').hidden = false; $('.jd-nextrow').innerHTML = btn;
      if (rec.stars >= 2) chime(); speak(word + ' ' + adv.say);
      Q.wrongQs = wrongQs;
    }
    function startReview() { var Q = st.quiz; if (!Q || !Q.wrongQs || !Q.wrongQs.length) return; $('.jd-thermo').classList.remove('dim'); Q.review = { list: Q.wrongQs, i: 0 }; showQ(); }

    // ═════════ 선생님 설정(톱니 꾹) ═════════
    function openPanel() {
      var log = loadJson(LOGK, []), rows = log.slice().reverse().map(function (r) { var o = L.logLine(r); return '<tr><td>' + esc(o.when) + '</td><td>' + esc(o.level) + '</td><td>' + esc(o.score) + '</td><td class="st">' + '★'.repeat(o.stars) + '</td><td>' + esc(o.time) + '</td><td>' + esc(o.wrong || '-') + '</td></tr>'; }).join('');
      var sh = $('.jd-sheet');
      sh.innerHTML = '<div class="jd-box"><h3>선생님 설정 <small>이 기기에만 저장돼요 · 이름은 저장하지 않아요</small></h3>' +
        '<div class="jd-row"><b>처음 수준</b>' + L.LEVELS.map(function (l) { return '<button type="button" class="jd-opt' + (st.home === l.id ? ' on' : '') + '" data-jd="home" data-v="' + l.id + '">' + l.icon + ' ' + l.name + '</button>'; }).join('') + '</div>' +
        '<div class="jd-row col"><b>시험 기록 <small>(최근 ' + L.KEEP + '회까지)</small></b>' + (rows ? '<div class="jd-logwrap"><table class="jd-log"><thead><tr><th>날짜</th><th>수준</th><th>점수</th><th>별</th><th>시간</th><th>틀린 것</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<span class="jd-none">아직 시험 기록이 없어요</span>') + '</div>' +
        '<div class="jd-foot2"><button type="button" class="jd-opt" data-jd="clearlog">기록 지우기</button><button type="button" class="jd-opt on" data-jd="sheetclose">닫기</button></div></div>';
      sh.hidden = false;
    }

    // ═════════ 눌림 ═════════
    function ctlFor(btn) {
      var a = st.ask || {}; return {
        wrong: a.wrong || 0,
        ok: function () { if (btn) btn.classList.add('right'); root.querySelectorAll('.jd-card').forEach(function (c) { if (c !== btn) c.classList.add('off'); c.classList.remove('hint'); }); lockAsk(true); },
        bad: function () { a.wrong = (a.wrong || 0) + 1; this.wrong = a.wrong; if (btn) { btn.classList.add('shake'); setTimeout(function () { btn.classList.remove('shake'); }, 600); } praise(rnd(SOFT), true); speak(a.wrong === 1 ? '다시 해 봐요' : '이 칸이에요'); if (a.q && a.q.input === 'pad') { st.padVal = ''; padSync(); } },
        mark: function () { if (btn) btn.classList.add('wrongpick'); }
      };
    }
    function pressKey(v) {
      var a = st.ask; if (!a || !a.q || a.q.input !== 'pad') return;
      if (v === 'del') st.padVal = st.padVal.slice(0, -1);
      else if (v === '−') { if (st.padVal === '') st.padVal = '−'; else if (st.padVal === '−') st.padVal = ''; }
      else if (v === 'ok') { if (L.parsePad(st.padVal) == null) return; var given = st.padVal; a.onAnswer(given, ctlFor(null)); return; }
      else { var digits = st.padVal.replace('−', ''); if (digits.length < 2) { if (digits === '0') st.padVal = (st.padVal.indexOf('−') === 0 ? '−' : '') + v; else st.padVal += v; } }
      padSync();
    }
    var gearTimer = 0, gearAt = 0;
    function stopGear() { if (gearTimer) { clearTimeout(gearTimer); gearTimer = 0; } }
    root.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      if (e.target.closest('.jd-gear')) { gearTimer = setTimeout(function () { gearTimer = 0; gearAt = Date.now(); openPanel(); }, 700); return; }
      var g = e.target.closest('.jd-grab, .jd-tube'); var p = st.p;
      if (g && st.mode === 'do' && p && p.phase === 'move' && !p.solved && st.th && g.getAttribute && (g.classList.contains(p.side) )) { e.preventDefault(); drag(e); }
    });
    root.addEventListener('pointerup', function (e) { e.stopPropagation(); stopGear(); }); root.addEventListener('pointerleave', stopGear); root.addEventListener('pointercancel', stopGear);
    function drag(e) {
      var th = st.th;
      function mv(ev) { moveTo(th.valAt(ev)); }
      function up() { global.removeEventListener('pointermove', mv, true); global.removeEventListener('pointerup', up, true); global.removeEventListener('pointercancel', up, true); }
      global.addEventListener('pointermove', mv, true); global.addEventListener('pointerup', up, true); global.addEventListener('pointercancel', up, true); mv(e);
    }
    root.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('button'); if (!b || !root.contains(b) || b.disabled) return;
      var a = b.dataset.jd;
      if (a === 'card') { if (st.ask && st.ask.onAnswer) st.ask.onAnswer(b.dataset.k, ctlFor(b)); }
      else if (a === 'key') pressKey(b.dataset.v);
      else if (a === 'step') { var p = st.p; if (p && p.phase === 'move' && !p.solved) moveTo(p.cur + (+b.dataset.v)); }
      else if (a === 'done') doneMove();
      else if (a === 'close') close();
      else if (a === 'prev') { var f = options.onPrev; close(true); if (f) try { f(); } catch (er) {} }
      else if (a === 'next') { var f2 = options.onNext; close(true); if (f2) try { f2(); } catch (er) {} }
      else if (a === 'say') speak(st.say);
      else if (a === 'gear') { if (Date.now() - gearAt > 900) praise('선생님은 톱니를 꾹 눌러요', true); }
      else if (a === 'mode') { var m = b.dataset.v; if (m === 'see') startSee(); else if (m === 'do') startDo(); else startQuiz(); }
      else if (a === 'level') { st.level = L.clampLevel(b.dataset.v); restartMode(); }
      else if (a === 'lv') { st.level = L.clampLevel(b.dataset.v); startQuiz(); }
      else if (a === 'replay') restartMode();
      else if (a === 'again') startDo(true);
      else if (a === 'qstart' || a === 'qagain') { if (a === 'qagain') $('.jd-thermo').classList.remove('dim'); qStart(); }
      else if (a === 'review') startReview();
      else if (a === 'home') { st.home = L.clampLevel(b.dataset.v); saveJson(LSK, { level: st.home }); st.level = st.home; openPanel(); restartMode(true); }
      else if (a === 'clearlog') { saveJson(LOGK, []); openPanel(); }
      else if (a === 'sheetclose') $('.jd-sheet').hidden = true;
    });
    function restartMode(keepSheet) {
      $('.jd-thermo').classList.remove('dim'); if (!keepSheet) $('.jd-sheet').hidden = true;
      if (st.mode === 'do') startDo(true); else if (st.mode === 'quiz' || st.mode === 'result') startQuiz(); else startSee();
    }
    function onKey(e) { if (e.key === 'Escape') { if (!$('.jd-sheet').hidden) $('.jd-sheet').hidden = true; else close(); } }
    doc.addEventListener('keydown', onKey);
    function close(silent) {
      if (st.closed) return; st.closed = true; clearTimers(); stopGear(); doc.removeEventListener('keydown', onKey);
      try { if (global.speechSynthesis && !options.speak) global.speechSynthesis.cancel(); } catch (e) {}
      if (root.parentNode) root.parentNode.removeChild(root);
      if (!silent && options.onClose) { try { options.onClose(); } catch (e) {} }
    }
    try { if (global.JMBack && global.JMBack.register) global.JMBack.register({ root: root, up: function () { var s = $('.jd-sheet'); return s && !s.hidden ? s.querySelector('[data-jd="sheetclose"]') : null; }, close: function () { close(); } }); } catch (e) {}
    startSee();
    return { close: close, root: root, state: st, logic: L };
  }

  var API = { open: open, logic: L };
  global.JMThermoDiff = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : this);
