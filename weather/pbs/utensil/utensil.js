/* 숟가락/젓가락 나누기 화면. 독립 페이지(정문 PBS 큰 창 Step3 단추가 새 탭으로 열어요, ?from=pbs 이면 「상황판으로」 단추).
   주소 꼬리: ?level=easy|normal|hard · ?date=2026-12-08 · ?mock(고정 메뉴) · ?seed=3(같은 문제) · ?sound=off */
(function () {
  'use strict';
  var C = window.JMUtensilCore, TC = window.JMTrayCore;
  var Q = new URLSearchParams(location.search);
  var LS_LEVEL = 'jm-utensil.level', LS_MUTE = 'jm-utensil.muted', LS_STATS = 'jm-utensil.stats';
  var $ = function (id) { return document.getElementById(id); };
  var T = null, menu = { names: [], source: '' }, photoSet = null, level = 'easy', game = null, sel = null, muted = false, seedN = Q.has('seed') ? +Q.get('seed') : null, rounds = 0;
  var PHOTO = '../../../photos_food/';

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  // ── 사용 기록(익명): 이 기기에 세기만 하고 서버로 보내지 않아요. 이름·음식·사진은 기록하지 않아요. ──
  var LOG = window.JMUtensil = { events: [], stats: function () { try { return JSON.parse(lsGet(LS_STATS) || '{}'); } catch (e) { return {}; } } };
  function rec(type, extra) {
    var e = Object.assign({ type: type, level: level, t: Date.now() }, extra || {});
    LOG.events.push(e); if (LOG.events.length > 300) LOG.events.shift();
    var s = LOG.stats(); s.v = 1; var k = (s.levels = s.levels || {}); var l = (k[level] = k[level] || {});
    l[type] = (l[type] || 0) + 1; s.updated = new Date().toISOString().slice(0, 10);
    lsSet(LS_STATS, JSON.stringify(s));
    try { window.dispatchEvent(new CustomEvent('jm-utensil-event', { detail: e })); } catch (x) {}
  }

  // ── 소리·말 ──
  var AC = null;
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
  function tone(freqs, dur, vol, type) {
    if (muted) return; var a = ac(); if (!a) return; var t0 = a.currentTime;
    freqs.forEach(function (f, i) {
      var o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + i * dur); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + i * dur + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (i + 1) * dur);
      o.connect(g); g.connect(a.destination); o.start(t0 + i * dur); o.stop(t0 + (i + 1) * dur + 0.02);
    });
  }
  var sfx = { ok: function () { tone([659, 880, 1175], 0.12, 0.22); }, no: function () { tone([330, 262], 0.18, 0.14, 'triangle'); }, tap: function () { tone([784], 0.06, 0.1); }, done: function () { tone([523, 659, 784, 1047, 784, 1047], 0.14, 0.22); } };
  function speak(txt) {
    if (muted || !window.speechSynthesis) return;
    try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(txt); u.lang = 'ko-KR'; u.rate = 0.85; speechSynthesis.speak(u); } catch (e) {}
  }
  function josa(name) { var c = name.charCodeAt(name.length - 1); return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0) ? '은' : '는'; }
  function sayOf(it) { return it.name + josa(it.name) + ' ' + T.say[it.tool]; }

  function setGuide(txt, cls, talk) { var g = $('guide'); g.textContent = txt; g.className = 'guide' + (cls ? ' ' + cls : ''); if (talk) speak(talk === true ? txt : talk); }

  // ── 아이콘 ──
  var SPOON = '<ellipse cx="60" cy="32" rx="21" ry="27" fill="#dfe6ee" stroke="#5a6773" stroke-width="5"/><rect x="53" y="56" width="14" height="58" rx="7" fill="#dfe6ee" stroke="#5a6773" stroke-width="5"/>';
  var CHOP = '<g transform="rotate(-9 60 60)"><rect x="42" y="6" width="10" height="108" rx="5" fill="#e8b06a" stroke="#8a5a24" stroke-width="4"/></g><g transform="rotate(9 60 60)"><rect x="68" y="6" width="10" height="108" rx="5" fill="#e8b06a" stroke="#8a5a24" stroke-width="4"/></g>';
  var SVG = { spoon: '<svg viewBox="0 0 120 120" aria-hidden="true">' + SPOON + '</svg>', chopsticks: '<svg viewBox="0 0 120 120" aria-hidden="true">' + CHOP + '</svg>',
    both: '<svg viewBox="0 0 240 120" aria-hidden="true"><g>' + SPOON + '</g><g transform="translate(120 0)">' + CHOP + '</g></svg>' };
  // 사진(img/*.webp)이 있으면 사진, 없거나 못 불러오면 위의 그림으로 대체
  var ICON = {};
  ['spoon', 'chopsticks', 'both'].forEach(function (k) {
    ICON[k] = '<img class="uphoto" alt="" src="img/' + k + '.webp" onerror="this.outerHTML=window.__UT_SVG[\'' + k + '\']">';
  });
  window.__UT_SVG = SVG;

  // ── 급식 메뉴 읽기: ?mock → 이 기기에 남은 급식(급식판 앱) → 나이스 → (없으면 연습 음식) ──
  function ymdNow() { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(Q.get('date') || ''); if (m) return m[1] + m[2] + m[3]; return TC.ymdOf(new Date()); }
  async function loadMenu() {
    var ymd = ymdNow();
    if (Q.has('mock')) { var c = TC.classify(TC.MOCK_DDISH); return { names: C.namesOfDay({ rice: c.rice, soup: c.soup, small: c.small }, T), source: 'mock' }; }
    try { var cache = JSON.parse(lsGet('jm-tray.cache') || '{}'); if (cache[ymd]) return { names: C.namesOfDay(cache[ymd], T), source: 'cache' }; } catch (e) {}
    if (TC.isWeekend(ymd)) return { names: [], source: 'none' };
    var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 6000);
    try {
      var r = await fetch(TC.NEIS + '&MLSV_FROM_YMD=' + ymd + '&MLSV_TO_YMD=' + ymd, { signal: ctl.signal });
      if (!r.ok) throw new Error('http');
      var day = TC.parseNeis(await r.json(), ymd);
      return { names: C.namesOfDay(day, T), source: day ? 'neis' : 'none' };
    } catch (e) { return { names: [], source: 'fail' }; } finally { clearTimeout(to); }
  }
  async function loadPhotos() {
    var a = []; try { a = await fetch(PHOTO + '../photos_food.json').then(function (r) { return r.json(); }); } catch (e) {}
    if (window.JMPics) { await JMPics.ready(); a = JMPics.names('food', a); }
    var s = {}; a.forEach(function (n) { s[n] = 1; }); return s;
  }
  function picUrl(n) { var u = PHOTO + encodeURIComponent(n) + '.png'; return window.JMPics ? JMPics.url(u) : u; }   // 그림 전용 저장소(js/pic-home.js)

  // ── 그리기 ──
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function renderLevels() {
    var box = $('levels'); box.innerHTML = '';
    ['easy', 'normal', 'hard'].forEach(function (k, i) {
      var b = el('button', '', T.levels[k].label + '<small>' + '★'.repeat(i + 1) + '</small>'); b.type = 'button'; b.dataset.lv = k; b.setAttribute('aria-pressed', k === level ? 'true' : 'false');
      b.title = T.levels[k].note; b.addEventListener('click', function () { if (k !== level) { level = k; lsSet(LS_LEVEL, k); rec('ut_level'); start(); } }); box.appendChild(b);
    });
  }
  function start() {
    rounds++;
    var seed = seedN != null ? seedN + rounds - 1 : (Date.now() ^ (rounds * 7919)) >>> 0;
    var round = C.buildRound(level, menu.names, T, C.rng(seed)); game = C.createGame(round, T); sel = null;
    renderLevels(); $('praise').hidden = true;
    var nt = $('note');
    if (menu.source === 'none' || menu.source === 'fail') { nt.hidden = false; nt.textContent = menu.source === 'fail' ? '급식 메뉴를 못 받아서 연습 음식으로 해요.' : '오늘은 급식 메뉴가 없어서 연습 음식으로 해요.'; }
    else if (round.usedSamples) { nt.hidden = false; nt.textContent = '이 단계에 맞게 연습 음식을 조금 섞었어요.'; }
    else nt.hidden = true;
    var foods = $('foods'), bins = $('bins'); foods.innerHTML = ''; bins.innerHTML = ''; foods.classList.toggle('few', round.items.length <= 3);
    round.bins.forEach(function (b) {
      var d = el('button', 'bin', ICON[b] + '<span class="lb">' + T.labels[b] + '</span><span class="got"></span>'); d.type = 'button'; d.dataset.b = b;
      d.setAttribute('aria-label', T.labels[b] + ' 칸'); d.addEventListener('click', function () { onBin(b, 'tap'); }); bins.appendChild(d);
    });
    round.items.forEach(function (it) {
      var has = photoSet && photoSet[it.name];
      var f = el('button', 'food' + (has ? '' : ' noimg'), (has ? '<img alt="" src="' + picUrl(it.name) + '">' : '') + '<span class="nm"></span>');
      f.type = 'button'; f.dataset.n = it.name; f.querySelector('.nm').textContent = it.name; f.setAttribute('aria-label', it.name);
      var im = f.querySelector('img'); if (im) im.addEventListener('error', function () { im.remove(); f.classList.add('noimg'); });
      f.addEventListener('click', function () { if (suppress) return; select(it.name, 'tap'); });
      dragify(f, it.name); foods.appendChild(f);
    });
    rec('ut_open');
    if (level === 'easy') { select(round.items[0].name, 'auto', true); setGuide('음식을 보고 숟가락인지 젓가락인지 골라요.', '', true); }
    else setGuide('음식을 누르고, 숟가락·젓가락 칸을 눌러요.', '', true);
  }
  function foodEl(n) { return Array.prototype.find.call($('foods').children, function (e) { return e.dataset.n === n; }); }
  function itemOf(n) { return game.round.items.find(function (x) { return x.name === n; }); }
  function clearHint() { Array.prototype.forEach.call($('bins').children, function (b) { b.classList.remove('hint', 'over'); }); }
  function updateHint() {
    clearHint(); var n = sel; if (!n || !game) return;
    var h = game.hintFor(n); Array.prototype.forEach.call($('bins').children, function (b) { b.classList.toggle('ready', true); if (h && b.dataset.b === h) b.classList.add('hint'); });
  }
  function select(n, how, quiet) {
    if (!game || game.placed[n]) return;
    sel = n; Array.prototype.forEach.call($('foods').children, function (f) { f.classList.toggle('sel', f.dataset.n === n); });
    updateHint(); if (!quiet) { sfx.tap(); rec('ut_select', { how: how }); }
    if (how !== 'auto' && how !== 'drag') setGuide(n + '… 어느 칸일까요?', '', n);
  }
  function onBin(b, how) {
    if (!game) return;
    if (!sel) { setGuide('먼저 음식을 눌러요.', '', true); return; }
    var n = sel, it = itemOf(n), r = game.attempt(n, b); if (r.ignored) return;
    var f = foodEl(n);
    if (r.ok) {
      f.classList.add('gone'); f.classList.remove('sel'); sel = null;
      var chip = el('span', 'chip', (f.querySelector('img') ? '<img alt="" src="' + f.querySelector('img').getAttribute('src') + '">' : '') + '<span></span>'); chip.lastChild.textContent = n;
      var bin = Array.prototype.find.call($('bins').children, function (x) { return x.dataset.b === b; }); bin.querySelector('.got').appendChild(chip);
      rec('ut_place_ok', { how: how });
      clearHint();
      if (r.done) { finish(); } else {
        sfx.ok(); setGuide('맞아요! ' + sayOf(it), 'ok', sayOf(it));
        var nx = game.round.items.find(function (x) { return !game.placed[x.name]; }); if (nx && level === 'easy') select(nx.name, 'auto', true);
      }
    } else {
      sfx.no(); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
      rec('ut_place_wrong', { how: how }); if (r.hint) rec('ut_hint');
      setGuide(r.hint ? '반짝이는 칸을 눌러 봐요.' : '다시 한 번 생각해 봐요.', 'no', true); updateHint();
    }
  }
  function finish() {
    sfx.done(); var first = game.total - Object.keys(game.wrong).length;
    $('praiseTxt').textContent = '음식 ' + game.total + '개를 모두 나눴어요. 한 번에 맞힌 것 ' + first + '개!';
    $('next').hidden = level === 'hard'; $('praise').hidden = false; $('again').focus();
    setGuide('모두 나눴어요!', 'ok', '참 잘했어요! 모두 나눴어요.'); rec('ut_done', { wrong: game.wrongTotal, total: game.total });
  }

  // ── 끌어놓기(누르기가 기본, 끌기는 덤) ──
  var suppress = false;
  function binAt(x, y) { var e = document.elementFromPoint(x, y); return e && e.closest ? e.closest('.bin') : null; }
  function dragify(f, name) {
    var st = null, ghost = null;
    f.addEventListener('pointerdown', function (e) { if (game.placed[name] || (e.pointerType === 'mouse' && e.button !== 0)) return; st = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false }; try { f.setPointerCapture(e.pointerId); } catch (x) {} });
    f.addEventListener('pointermove', function (e) {
      if (!st || e.pointerId !== st.id) return;
      if (!st.drag && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 14) { st.drag = true; select(name, 'drag'); ghost = f.cloneNode(true); ghost.classList.add('ghost'); ghost.classList.remove('sel'); document.body.appendChild(ghost); f.style.opacity = '.35'; }
      if (st.drag) { ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px'; var b = binAt(e.clientX, e.clientY); Array.prototype.forEach.call($('bins').children, function (x) { x.classList.toggle('over', x === b); }); }
    });
    function end(e, cancel) {
      if (!st || e.pointerId !== st.id) return; var was = st; st = null;
      if (ghost) { ghost.remove(); ghost = null; } f.style.opacity = '';
      if (was.drag) { suppress = true; setTimeout(function () { suppress = false; }, 60); var b = cancel ? null : binAt(e.clientX, e.clientY); Array.prototype.forEach.call($('bins').children, function (x) { x.classList.remove('over'); }); if (b) onBin(b.dataset.b, 'drag'); else { updateHint(); setGuide('칸 안에 놓아요. 누르기로 해도 돼요.', '', false); } }
    }
    f.addEventListener('pointerup', function (e) { end(e, false); }); f.addEventListener('pointercancel', function (e) { end(e, true); });
  }

  function setMuted(m) {
    muted = m; lsSet(LS_MUTE, m ? '1' : '0'); var b = $('sound'); b.setAttribute('aria-pressed', m ? 'false' : 'true');
    b.querySelector('.tx').textContent = m ? '소리 꺼짐' : '소리 켜짐'; b.querySelector('.ic').innerHTML = m ? '&#128263;' : '&#128266;'; if (m && window.speechSynthesis) try { speechSynthesis.cancel(); } catch (e) {}
  }

  async function init() {
    if (Q.get('from') === 'pbs') {   // PBS 큰 창에서 새 탭으로 왔어요: 돌아올 길(탭 닫기, 안 닫히면 상황판으로 이동)
      var bk = $('back'); bk.hidden = false;
      bk.addEventListener('click', function (e) { e.preventDefault(); try { window.close(); } catch (x) {} setTimeout(function () { location.href = bk.getAttribute('href'); }, 300); });
    }
    try { T = await fetch('utensil.json?v=' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); }); } catch (e) { setGuide('도구 표(utensil.json)를 못 불러왔어요.', 'no'); return; }
    var bad = C.validate(T); if (bad.length) { setGuide('도구 표에 고칠 곳이 있어요: ' + bad.join(', '), 'no'); return; }
    var lv = Q.get('level') || lsGet(LS_LEVEL); level = T.levels[lv] ? lv : 'easy';
    setMuted(Q.get('sound') === 'off' || lsGet(LS_MUTE) === '1');
    $('sound').addEventListener('click', function () { setMuted(!muted); if (!muted) { sfx.tap(); } rec('ut_sound'); });
    $('again').addEventListener('click', function () { rec('ut_replay'); start(); });
    $('next').addEventListener('click', function () { level = level === 'easy' ? 'normal' : 'hard'; lsSet(LS_LEVEL, level); rec('ut_level'); start(); });
    var res = await Promise.all([loadMenu(), loadPhotos()]); menu = res[0]; photoSet = res[1];
    window.JMUtensil.menu = menu; start();
  }
  window.JMUtensil.state = function () { return { level: level, sel: sel, game: game, menu: menu, muted: muted }; };
  init();
})();
