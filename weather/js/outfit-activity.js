/*
 * outfit-activity.js — 「옷 입혀 봐요」 (서울정문학교 정문학교 상황판 · 전자칠판 16:9)
 * ------------------------------------------------------------
 *   JMOutfitActivity.open(container, {
 *     slot:  { word, icon },        // 상황판 오늘 칸(날씨 낱말·그림) — 없으면 규칙으로 정해요
 *     speak: function (text) {},    // 상황판 음성(소리·음성 설정을 따라요). 없으면 브라우저 음성
 *     chime: function () {},        // 칭찬 소리
 *     onClose, onPpt
 *   }) → { close, restart, state }
 * 수준: 1 쉬움(3장 중 고르기·그림자 힌트) · 2 보통(모든 옷 중에서 골라 '다 입었어요!') · 3 도전(+ '오늘 날씨에 필요 없는 것은?')
 * 규칙·그림: js/outfit-kit.js (= 마스코트와 같은 JMOutfit 규칙, 같은 옷 층 그림). 선생님: 왼쪽 위 그림 = 설정
 *   (수준 · 정이/무니 · 연습 날씨 · 정답 보기). 설정은 이 기기에만 저장돼요.
 */
(function (global) {
  'use strict';
  var K = global.JMOutfitKit;
  var LSK = 'jm-weather.outfitAct';
  var PRAISE = ['잘했어요!', '맞았어요!', '최고예요!', '멋져요!'];
  var CONF = ['#FFD45C', '#FF8FA3', '#00B0F0', '#8ED1C0', '#C9B6E4'];
  var NAME = { j: '정이', m: '무니' };
  var LV_NAME = { 1: '쉬움', 2: '보통', 3: '도전' };
  var DUSTIMG = { 1: 'dust_good', 2: 'dust_normal', 3: 'dust_bad', 4: 'dust_verybad' };
  var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var SAY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  var V = function (u) { return global.APP_V ? u + '?v=' + global.APP_V : u; };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function loadSet() { try { var o = JSON.parse(localStorage.getItem(LSK) || '{}'); return { level: [1, 2, 3].indexOf(o.level) >= 0 ? o.level : 1, who: o.who === 'm' ? 'm' : 'j', wx: 'real' }; } catch (e) { return { level: 1, who: 'j', wx: 'real' }; } }
  function saveSet(s) { try { localStorage.setItem(LSK, JSON.stringify({ level: s.level, who: s.who })); /* 연습 날씨는 저장하지 않아요: 다시 열면 늘 오늘 날씨 */ } catch (e) {} }

  var AC = null;
  function ownChime() {
    try {
      AC = AC || new (global.AudioContext || global.webkitAudioContext)(); var t = AC.currentTime;
      [[784, 0], [1047, 0.13], [1319, 0.26]].forEach(function (n) { var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t + n[1]); g.gain.exponentialRampToValueAtTime(0.22, t + n[1] + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + n[1] + 0.5); o.connect(g); g.connect(AC.destination); o.start(t + n[1]); o.stop(t + n[1] + 0.55); });
    } catch (e) {}
  }
  function ownSpeak(text) {
    try { var sy = global.speechSynthesis; if (!sy) return; sy.cancel(); var u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.9;
      var J = global.JMVoice && global.JMVoice.chosen && global.JMVoice.chosen(); var v = J && J.voice ? J.voice : (sy.getVoices() || []).filter(function (x) { return /^ko/i.test(x.lang); })[0]; if (v) u.voice = v;
      setTimeout(function () { sy.speak(u); }, 60); } catch (e) {}
  }

  function open(container, options) {
    options = options || {};
    var set = loadSet();
    var st = { plan: null, chosen: [], phase: 'dress', stepI: 0, oddI: 0, ans: false, closed: false, timers: [], steps: [], trio: null, wrong: 0, solvedDress: false, layerEls: {}, ghosts: [] };

    var root = document.createElement('div');
    root.className = 'jmof'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '옷 입혀 봐요');
    root.innerHTML =
      '<div class="of-stage">' +
      '<header class="of-head">' +
      '<button type="button" class="of-gear" data-act="settings" aria-label="교사 설정"><img src="' + V('img/outfit/menu_activity.svg') + '" alt=""></button>' +
      '<div class="of-title"><span class="of-q" aria-live="polite"></span><span class="of-dots"></span></div>' +
      '<button type="button" class="of-small of-wxbtn" data-act="settings"><img src="' + V('img/kma/kma_02_mostly_cloudy.png') + '" alt="">날씨 바꾸기</button>' +
      '<button type="button" class="of-round" data-act="say" aria-label="다시 듣기">' + SAY_SVG + '</button>' +
      '<button type="button" class="of-round" data-act="close" aria-label="닫기">' + X_SVG + '</button>' +
      '</header>' +
      '<div class="of-tag" hidden></div>' +
      '<div class="of-wx"></div>' +
      '<main class="of-main">' +
      '<div class="of-left"><div class="of-char"></div><div class="of-who"></div></div>' +
      '<div class="of-right"></div>' +
      '</main>' +
      '<footer class="of-foot">' +
      '<button type="button" class="of-small" data-act="answer">정답 보기</button>' +
      '<button type="button" class="of-small" data-act="again">다시 하기</button>' +
      '<span class="of-grow"></span>' +
      '<button type="button" class="of-big" data-act="check" hidden>다 입었어요!</button>' +
      '<button type="button" class="of-small" data-act="ppt"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>PPT</button>' +
      '</footer>' +
      '<div class="of-praise" hidden></div><div class="of-panel" hidden></div>' +
      '</div>';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(root);
    var stage = root.querySelector('.of-stage');
    var $ = function (sel) { return root.querySelector(sel); };
    var charBox = $('.of-char'), right = $('.of-right');

    function fit() { var w = root.clientWidth, h = root.clientHeight; if (!w || !h) return; var s = Math.min(w / 1920, h / 1080); stage.style.transform = 'translate(' + ((w - 1920 * s) / 2) + 'px,' + ((h - 1080 * s) / 2) + 'px) scale(' + s + ')'; st.scale = s; }
    var ro = global.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(root); else global.addEventListener('resize', fit); fit();

    function speak(t) { if (!t) return; if (options.speak) { try { options.speak(t); } catch (e) {} } else ownSpeak(t); }
    function chime() { if (options.chime) { try { options.chime(); } catch (e) {} } else if (!options.speak) ownChime(); }
    function later(fn, ms) { var t = setTimeout(function () { if (!st.closed) fn(); }, ms); st.timers.push(t); return t; }
    function clearTimers() { st.timers.forEach(clearTimeout); st.timers = []; }

    // ── 시작 ──
    function restart(keepWx) {
      clearTimers(); hidePraise();
      st.plan = K.planFor(set.wx); st.chosen = []; st.stepI = 0; st.oddI = 0; st.ans = false; st.solvedDress = false; st.wrong = 0; st.trio = null;
      st.phase = set.level === 1 ? 'steps' : 'dress';
      st.steps = st.plan.items.slice();
      st.odd = [];
      if (!st.steps.length) st.steps = ['longsleeve'];
      buildChar();
      render();
      try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'outfit_activity', detail: 'level-' + set.level } })); } catch (e) {}
      later(introSay, 350);
    }
    function wxSentence() {
      var p = st.plan, t = K.temp(p), s = [];
      if (t != null) s.push('오늘은 ' + t + '도예요.');
      if (p.info.snow) s.push('눈이 와요.'); else if (p.info.rain) s.push('비가 와요.');
      if (p.info.mask) s.push('미세먼지가 나빠요.');
      return s.join(' ') + ' ' + (p.feel ? p.feel.replace(/요$/, '요.') : '');
    }
    function introSay() { speak(wxSentence() + ' ' + NAME[set.who] + '에게 무엇을 입혀 줄까요?'); }

    // ── 위쪽: 날씨 띠 ──
    function renderWx() {
      var p = st.plan, w = K.wxOf(p, set.wx === 'real' ? options.slot : null), i = p.info, t = K.temp(p), f = K.feelsT(p);
      var preWord = i.snow ? '눈이 와요' : i.heavy ? '비가 많이 와요' : i.rain ? '비가 와요' : '비·눈 안 와요';
      var dg = +i.dust || 0, dWord = dg ? K.DUSTW[dg] : '정보 없음';
      var umb = '<svg viewBox="0 0 24 24" fill="none" stroke="#3A5FA8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 18 0z" fill="#CFE0FA"/><path d="M12 12v6a2 2 0 0 0 4 0"/></svg>';
      var th = '<svg viewBox="0 0 24 24" fill="none" stroke="#E5484D" stroke-width="2.2" stroke-linecap="round"><path d="M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0z" fill="#fff"/><path d="M12 9v7" stroke-width="2.6"/></svg>';
      $('.of-wx').innerHTML =
        '<div class="of-chip sky"><img src="' + esc(w.icon) + '" alt=""><span>' + esc(w.word) + '</span></div>' +
        (t == null ? '' : '<div class="of-chip tmp">' + th + '<span><b>' + t + '°</b>' + (f != null && f !== t ? '<small>체감 ' + f + '°</small>' : '') + '</span></div>') +
        '<div class="of-chip pre' + (i.rain || i.snow ? '' : ' no') + '">' + umb + '<span>' + preWord + '</span></div>' +
        '<div class="of-chip dst' + (i.mask ? ' bad' : '') + '">' + (dg ? '<img src="' + V('img/icons/dust_kma/' + DUSTIMG[dg] + '.png') + '" alt="">' : '') + '<span>미세먼지<small>' + dWord + '</small></span></div>' +
        '<div class="of-chip wnd"><img src="' + V('img/icons/weather_06_wind.png') + '" alt=""><span>바람<small>' + K.windWord(p) + '</small></span></div>';
      var tag = $('.of-tag'); tag.hidden = set.wx === 'real'; tag.textContent = '연습 날씨 · ' + K.PRACTICE.filter(function (x) { return x.id === set.wx; })[0].label;
    }

    // ── 왼쪽: 정이·무니(층 겹치기) ──
    function buildChar() {
      charBox.innerHTML = K.figureHtml([], { side: set.who, view: 'both' });
      st.inner = charBox.querySelector('.of-in'); st.layerEls = {}; st.ghosts = [];
      var base = st.inner.querySelector('.of-base'); base.style.zIndex = 2;
      renderWho();
    }
    function renderWho() {
      $('.of-who').innerHTML = ['j', 'm'].map(function (w) { return '<button type="button" class="of-pill' + (set.who === w ? ' on' : '') + '" data-who="' + w + '">' + NAME[w] + (set.who === w ? '<small>입혀 줘요</small>' : '') + '</button>'; }).join('');
    }
    var ORDERL = K.BACK.concat(K.FRONT);
    function wornLayers() { return st.solvedDress ? st.plan.layers : K.layersForItems(st.chosen, st.plan); }
    function setView(tall) {
      var fig = charBox.querySelector('.of-fig'), c = tall ? K.CROP.tall : K.CROP.both; if (!fig) return;
      fig.style.aspectRatio = c[2] + '/' + c[3]; fig.style.width = tall ? Math.round(charBox.clientHeight * c[2] / c[3]) + 'px' : '100%'; st.inner.setAttribute('style', K.innerStyle(c));
    }
    function renderChar() {
      var want = wornLayers(), have = st.layerEls, both = st.solvedDress;
      setView(K.cropFor(want) === K.CROP.tall);
      Object.keys(have).forEach(function (n) { if (want.indexOf(n) < 0) { have[n].remove(); delete have[n]; } });
      want.forEach(function (n) {
        var im = have[n];
        if (!im) {
          im = document.createElement('img'); im.className = 'of-l land'; im.alt = ''; im.src = V('img/mascot/outfits/' + n + '.png'); im.dataset.layer = n;
          st.inner.appendChild(im); have[n] = im; setTimeout(function () { im.classList.remove('land'); }, 700);
        }
        var back = K.BACK.indexOf(n) >= 0; im.style.zIndex = back ? 1 : 3 + ORDERL.indexOf(n);
        var um = /^umbrella/.test(n); im.classList.toggle('only-j', !both && !um && set.who === 'j'); im.classList.toggle('only-m', !both && !um && set.who === 'm');
      });
      // 그림자 힌트(쉬움)
      st.ghosts.forEach(function (g) { g.remove(); }); st.ghosts = [];
      if (st.phase === 'steps' && !st.ans) {
        var target = st.steps[st.stepI];
        if (target) K.layersOf(target, st.plan).forEach(function (n) {
          var g = document.createElement('img'); g.className = 'of-l ghost'; g.alt = ''; g.src = V('img/mascot/outfits/' + n + '.png');
          var um = /^umbrella/.test(n); g.classList.add(um ? 'x' : (set.who === 'j' ? 'only-j' : 'only-m')); g.style.zIndex = 40;
          st.inner.appendChild(g); st.ghosts.push(g);
        });
      }
    }
    function hop() { charBox.classList.remove('hop'); void charBox.offsetWidth; charBox.classList.add('hop'); }

    // ── 오른쪽: 카드 ──
    function cardHtml(k, extra) { return '<button type="button" class="of-card' + (extra || '') + '" data-k="' + k + '" aria-label="' + esc(K.labelOf(k)) + '"><img src="' + esc(K.iconUrl(k, set.who)) + '" alt=""><span>' + esc(K.labelOf(k)) + '</span></button>'; }
    function trioFor(target) {
      var cat = K.ITEMS[target].cat, need = st.plan.items;
      var same = K.CATS.filter(function (c) { return c.id === cat; })[0].items.filter(function (k) { return k !== target && need.indexOf(k) < 0; });
      var others = K.ORDER.filter(function (k) { return k !== target && need.indexOf(k) < 0 && same.indexOf(k) < 0; });
      var pool = shuffle(same).concat(shuffle(others)).slice(0, 2);
      return shuffle(pool.concat([target]));
    }
    function renderTray() {
      var h = '';
      if (st.ans) { right.innerHTML = answerHtml(); return; }
      if (st.phase === 'steps') {
        var target = st.steps[st.stepI];
        if (!st.trio || st.trio.t !== target) st.trio = { t: target, list: trioFor(target) };
        right.innerHTML = '<div class="of-hint">' + (st.stepI === 0 ? '그림자와 같은 옷을 골라요' : '또 무엇이 필요할까요?') + '</div><div class="of-trio">' + st.trio.list.map(function (k) { return cardHtml(k); }).join('') + '</div>';
      } else if (st.phase === 'dress') {
        var row = function (cls, ids) { return '<div class="of-row ' + cls + '">' + ids.map(function (c) { var cat = K.CATS.filter(function (x) { return x.id === c; })[0]; return '<div class="of-rlab">' + cat.name + '</div>' + cat.items.map(function (k) { return cardHtml(k, st.chosen.indexOf(k) >= 0 ? ' on' : (st.showAns && st.plan.items.indexOf(k) >= 0 ? ' ans' : '')); }).join(''); }).join('') + '</div>'; };
        var rr = function (id, cls) { return row(cls || '', [id]); };
        right.innerHTML = '<div class="of-hint">' + (set.level === 3 ? '날씨에 맞는 옷을 골라 입혀요' : '날씨에 맞는 옷을 모두 골라요') + '</div><div class="of-all">' +
          '<div class="of-split">' + rr('top') + rr('bottom') + '</div>' + rr('outer') + rr('acc') + rr('wx', 'wx') + '</div>';
      } else if (st.phase === 'odd') {
        right.innerHTML = '<div class="of-hint">' + (st.oddI + 1) + '번째 문제</div><div class="of-odd">' + st.odd[st.oddI].list.map(function (k) { return cardHtml(k); }).join('') + '</div>';
      } else if (st.phase === 'done') {
        right.innerHTML = answerHtml(true);
      }
      var chk = $('[data-act=check]'); chk.hidden = st.phase !== 'dress' || st.ans; chk.classList.toggle('glow', st.phase === 'dress' && st.chosen.length >= 2);
    }
    function answerHtml(done) {
      var p = st.plan, rows = p.items.map(function (k) { return '<div class="of-sum-row"><img src="' + esc(K.iconUrl(k, set.who)) + '" alt=""><span>' + esc(K.reasonFor(k, p)) + '</span></div>'; }).join('');
      return '<div class="of-big-say">' + (done ? '오늘은 ' + esc(p.names.join(', ') || p.items.map(K.labelOf).join(', ')) + '<br>입어요!' : '오늘의 옷차림이에요') + '</div><div class="of-sum' + (p.items.length > 6 ? ' tight' : '') + '">' + rows + '</div>' +
        (done ? '<div class="of-set" style="justify-content:center;margin-top:6px"><button type="button" class="of-small" data-act="again">다시 하기</button><button type="button" class="of-small" data-act="nextwx">다른 날씨로 해 봐요</button></div>' : '');
    }
    function setQ(t) { $('.of-q').textContent = t; }
    function dots() {
      var ids = st.phase === 'steps' || (set.level === 1) ? st.steps.map(function (k, i) { return i; }) : set.level === 2 ? [0] : [0, 1, 2];
      var cur = set.level === 1 ? st.stepI : set.level === 2 ? 0 : (st.phase === 'dress' ? 0 : st.phase === 'odd' ? 1 + st.oddI : 3);
      var doneAll = st.phase === 'done';
      $('.of-dots').innerHTML = ids.map(function (i) { return '<span class="of-dot' + (doneAll || i < cur ? ' done' : i === cur ? ' on' : '') + '"></span>'; }).join('');
    }
    function render() {
      renderWx(); renderChar(); renderTray(); dots();
      setQ(st.ans ? '오늘의 옷차림' : st.phase === 'done' ? '잘했어요!' : st.phase === 'odd' ? '오늘 날씨에 필요 없는 것은?' : '무엇을 입을까요?');
      $('[data-act=answer]').style.visibility = st.phase === 'done' ? 'hidden' : 'visible';
      $('[data-act=answer]').textContent = st.ans ? '해 보기' : '정답 보기';
    }

    // ── 칭찬 / 부드러운 안내 ──
    function hidePraise() { var p = $('.of-praise'); p.hidden = true; p.innerHTML = ''; }
    function praise(msg, speakText, confetti) {
      var p = $('.of-praise'); p.hidden = false;
      var html = '<div class="of-bubble" style="left:' + (set.who === 'j' ? 70 : 330) + 'px;top:' + 300 + 'px"><small>' + NAME[set.who] + '</small>' + esc(msg) + '</div>';
      if (confetti) for (var i = 0; i < 46; i++) html += '<i style="left:' + Math.round(Math.random() * 1900) + 'px;background:' + CONF[i % CONF.length] + ';animation-delay:' + (Math.random() * 0.7).toFixed(2) + 's;transform:rotate(' + Math.round(Math.random() * 90) + 'deg)"></i>';
      p.innerHTML = html;
      chime(); speak(speakText || msg);
      later(hidePraise, confetti ? 2600 : 1700);
    }
    function soft(text, el) {
      var p = $('.of-praise'); p.hidden = false;
      p.innerHTML = '<div class="of-bubble soft" style="left:' + (set.who === 'j' ? 40 : 300) + 'px;top:300px"><small>' + NAME[set.who] + '</small>' + esc(text.replace(/요$/, '요')) + '</div>';
      speak(text);
      if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      later(hidePraise, 3600);
    }

    // ── 고르기 ──
    function pick(k, el) {
      if (st.ans) return;
      var P = st.plan, ok = P.items.indexOf(k) >= 0;
      if (st.phase === 'steps') {
        var target = st.steps[st.stepI];
        if (k === target) {
          st.chosen.push(k); st.stepI++; st.wrong = 0; hop();
          var last = st.stepI >= st.steps.length, msg = PRAISE[(st.stepI - 1) % PRAISE.length];
          if (last) { st.solvedDress = true; renderChar(); finish(); }
          else { render(); praise(msg, K.reasonFor(k, P) + '. ' + msg, false); later(function () { speak('또 무엇이 필요할까요?'); }, 2900); }
        } else {
          st.wrong++; soft(K.whyNot(k, P), el);
        }
      } else if (st.phase === 'dress') {
        var i = st.chosen.indexOf(k);
        if (i >= 0) st.chosen.splice(i, 1);
        else {
          var cat = K.ITEMS[k].cat;
          if (K.ONE_OF[cat]) st.chosen = st.chosen.filter(function (x) { return K.ITEMS[x].cat !== cat; });
          st.chosen.push(k); speak(K.labelOf(k));
        }
        hidePraise(); renderChar(); renderTray();
      } else if (st.phase === 'odd') {
        if (!ok) { praise('맞아요!', '맞아요! ' + K.whyNot(k, P), false); later(nextOdd, 3400); }
        else soft(K.labelOf(k) + '은 오늘 필요해요. ' + K.reasonFor(k, P), el);
      }
    }
    function check() {
      var P = st.plan, need = P.items, miss = need.filter(function (k) { return st.chosen.indexOf(k) < 0; }), extra = st.chosen.filter(function (k) { return need.indexOf(k) < 0; });
      if (!miss.length && !extra.length) { st.solvedDress = true; renderChar(); hop(); if (set.level === 3) startOdd(); else finish(); return; }
      if (extra.length) {
        var k = extra[0], el = right.querySelector('[data-k=' + k + ']');
        right.querySelectorAll('[data-k]').forEach(function (b) { if (extra.indexOf(b.dataset.k) >= 0) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); } });
        soft(K.whyNot(k, P) + (extra.length > 1 ? '. 다른 것도 다시 봐요' : ''), null);
      } else {
        soft('아직 더 필요해요. ' + K.reasonFor(miss[0], P), null);
      }
    }
    function startOdd() {
      var P = st.plan, need = P.items.filter(function (k) { return ['top', 'bottom'].indexOf(K.ITEMS[k].cat) < 0; });
      if (need.length < 2) need = P.items;
      var notNeed = shuffle(K.ORDER.filter(function (k) { return P.items.indexOf(k) < 0 && ['top', 'bottom'].indexOf(K.ITEMS[k].cat) < 0; }));
      st.odd = [0, 1].map(function (r) { var good = shuffle(need).slice(0, 2); var bad = notNeed[r % notNeed.length]; return { list: shuffle(good.concat([bad])), bad: bad }; });
      st.phase = 'odd'; st.oddI = 0; render(); later(function () { speak('오늘 날씨에 필요 없는 것은 무엇일까요?'); }, 700);
    }
    function nextOdd() {
      if (st.oddI + 1 < st.odd.length) { st.oddI++; hidePraise(); render(); later(function () { speak('오늘 날씨에 필요 없는 것은 무엇일까요?'); }, 400); }
      else finish();
    }
    function finish() {
      try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'outfit_activity', detail: 'done' } })); } catch (e) {}
      st.phase = 'done'; st.solvedDress = true; st.chosen = st.plan.items.slice(); renderChar(); render(); hop();
      var P = st.plan, line = '오늘은 ' + (P.names.join(', ') || P.items.map(K.labelOf).join(', ')) + ' 입어요.';
      praise('정말 잘했어요!', '정말 잘했어요! ' + line + ' ' + NAME.j + '와 ' + NAME.m + '도 같이 입었어요.', true);
    }
    function toggleAnswer() {
      if (st.ans) { st.ans = false; st.chosen = st.phase === 'dress' ? [] : st.chosen; if (st.phase === 'steps') st.chosen = st.steps.slice(0, st.stepI); st.solvedDress = false; render(); return; }
      st.ans = true; st.keep = st.chosen.slice(); st.chosen = st.plan.items.slice(); st.solvedDress = true; render();
      speak('오늘은 ' + (st.plan.names.join(', ') || st.plan.items.map(K.labelOf).join(', ')) + ' 입어요.');
    }

    // ── 끌어다 놓기 ──
    var drag = null;
    root.addEventListener('pointerdown', function (e) {
      var c = e.target.closest && e.target.closest('.of-card'); if (!c || st.ans || st.phase === 'done' || c.classList.contains('off')) return;
      drag = { c: c, k: c.dataset.k, x: e.clientX, y: e.clientY, on: false, id: e.pointerId };
    });
    root.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 16) {
        drag.on = true; var im = document.createElement('img'); im.className = 'of-fly'; im.src = K.iconUrl(drag.k, set.who); document.body.appendChild(im); drag.im = im;
        try { drag.c.setPointerCapture(e.pointerId); } catch (x) {}
      }
      if (drag.on) { drag.im.style.left = e.clientX + 'px'; drag.im.style.top = e.clientY + 'px'; var r = charBox.getBoundingClientRect(); charBox.classList.toggle('drop', e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom); }
    });
    function endDrag(e, cancel) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      var d = drag; drag = null;
      if (!d.on) return;
      d.im.remove(); charBox.classList.remove('drop'); d.c.dataset.dragged = '1'; setTimeout(function () { delete d.c.dataset.dragged; }, 50);
      if (cancel) return;
      var r = charBox.getBoundingClientRect();
      if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) pick(d.k, d.c);
    }
    root.addEventListener('pointerup', function (e) { endDrag(e, false); });
    root.addEventListener('pointercancel', function (e) { endDrag(e, true); });

    // ── 교사 설정 ──
    function openSettings() {
      var p = $('.of-panel'); p.hidden = false;
      var pills = function (list, cur, attr) { return list.map(function (x) { return '<button type="button" class="of-pill' + (String(cur) === String(x[0]) ? ' on' : '') + '" data-' + attr + '="' + x[0] + '">' + x[1] + '</button>'; }).join(''); };
      p.innerHTML = '<div class="of-box"><h2>옷 입혀 봐요 · 선생님 설정<button type="button" class="of-round" data-act="panelclose" aria-label="닫기">' + X_SVG + '</button></h2>' +
        '<div class="of-set"><h3>수준</h3>' + pills([[1, '쉬움'], [2, '보통'], [3, '도전']], set.level, 'lv') + '</div>' +
        '<p class="of-note">쉬움: 그림자를 보고 3장 중에서 고르기 · 보통: 모든 옷에서 골라 \'다 입었어요\' · 도전: 보통 + \'오늘 날씨에 필요 없는 것은?\'</p>' +
        '<div class="of-set"><h3>입혀 줄 친구</h3>' + pills([['j', '정이'], ['m', '무니']], set.who, 'wh') + '</div>' +
        '<div class="of-set"><h3>날씨</h3>' + pills(K.PRACTICE.map(function (x) { return [x.id, x.label]; }), set.wx, 'wx') + '</div>' +
        '<p class="of-note">\'오늘 날씨\'는 상황판이 받은 실제 날씨예요. 나머지는 연습용 날씨로, 그 날씨에 맞는 옷이 정답이에요.</p>' +
        '<div class="of-set"><h3>도움</h3><button type="button" class="of-small" data-act="answer2">정답 보기</button><button type="button" class="of-small" data-act="again2">처음부터 다시</button></div></div>';
    }
    function applySet() { saveSet(set); buildChar(); restart(); }

    // ── 눌렀을 때 ──
    root.addEventListener('click', function (e) {
      var t = e.target, b = t.closest && t.closest('button'); if (!b || !root.contains(b)) return;
      if (b.classList.contains('of-card')) { if (b.dataset.dragged) return; pick(b.dataset.k, b); return; }
      if (b.dataset.who) { set.who = b.dataset.who; saveSet(set); buildChar(); restart(); return; }
      if (b.dataset.lv) { set.level = +b.dataset.lv; applySet(); openSettings(); return; }
      if (b.dataset.wh) { set.who = b.dataset.wh; applySet(); openSettings(); return; }
      if (b.dataset.wx) { set.wx = b.dataset.wx; applySet(); openSettings(); return; }
      var a = b.dataset.act;
      if (a === 'close') close();
      else if (a === 'say') { var q = st.phase === 'odd' ? '오늘 날씨에 필요 없는 것은 무엇일까요?' : st.phase === 'done' ? '오늘은 ' + st.plan.names.join(', ') + ' 입어요.' : wxSentence() + ' 무엇을 입을까요?'; speak(q); }
      else if (a === 'settings') openSettings();
      else if (a === 'panelclose') $('.of-panel').hidden = true;
      else if (a === 'answer') toggleAnswer();
      else if (a === 'answer2') { $('.of-panel').hidden = true; if (!st.ans) toggleAnswer(); }
      else if (a === 'again' || a === 'again2') { $('.of-panel').hidden = true; restart(); }
      else if (a === 'nextwx') { var ids = K.PRACTICE.map(function (x) { return x.id; }); set.wx = ids[(ids.indexOf(set.wx) + 1) % ids.length]; applySet(); }
      else if (a === 'check') check();
      else if (a === 'ppt') { if (options.onPpt) { var c = close; close(); options.onPpt({ button: b }); } }
    });
    function onKey(e) { if (e.key === 'Escape') { var p = $('.of-panel'); if (!p.hidden) p.hidden = true; else close(); } }
    document.addEventListener('keydown', onKey);

    function close() {
      if (st.closed) return; st.closed = true; clearTimers();
      try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
      document.removeEventListener('keydown', onKey); if (ro) ro.disconnect(); else global.removeEventListener('resize', fit);
      root.remove(); if (options.onClose) options.onClose();
    }

    buildChar(); restart();
    return { close: close, restart: restart, state: function () { return { set: set, plan: st.plan, chosen: st.chosen, phase: st.phase }; }, root: root };
  }

  global.JMOutfitActivity = { open: open };
})(window);
