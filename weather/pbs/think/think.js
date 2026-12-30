/* 미리 생각해요(Step2) 화면. 독립 페이지(PBS 큰 창 Step2 단추가 새 탭으로 열어요, ?from=pbs 이면 「상황판으로」 단추).
   주소 꼬리: ?level=easy|normal|hard · ?date=2026-12-08 · ?mock(고정 메뉴) · ?seed=3(같은 문제) · ?sound=off */
(function () {
  'use strict';
  var U = window.JMUtensilCore, K = window.JMThinkCore, TC = window.JMTrayCore;
  var level = 'easy', game = null, T = null, TH = null, menu = { names: [], source: '' }, photoSet = null, rounds = 0, thought = false;
  var UI = PBSUI({ key: 'jm-think', event: 'jm-think-event', pre: 'th', getLevel: function () { return level; } });
  var Q = UI.Q, $ = UI.$, el = UI.el, rec = UI.rec, sfx = UI.sfx, setGuide = UI.setGuide;
  var seedN = Q.has('seed') ? +Q.get('seed') : null, PHOTO = '../../../photos_food/';
  window.JMThink = { events: UI.LOG.events, stats: UI.LOG.stats };

  // 급식 메뉴 읽기: ?mock → 이 기기에 남은 급식(급식판 앱) → 나이스 → (없으면 연습 음식)
  function ymdNow() { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(Q.get('date') || ''); if (m) return m[1] + m[2] + m[3]; return TC.ymdOf(new Date()); }
  async function loadMenu() {
    var ymd = ymdNow();
    if (Q.has('mock')) { var c = TC.classify(TC.MOCK_DDISH); return { names: U.namesOfDay({ rice: c.rice, soup: c.soup, small: c.small }, T), source: 'mock' }; }
    try { var cache = JSON.parse(UI.lsGet('jm-tray.cache') || '{}'); if (cache[ymd]) return { names: U.namesOfDay(cache[ymd], T), source: 'cache' }; } catch (e) {}
    if (TC.isWeekend(ymd)) return { names: [], source: 'none' };
    var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 6000);
    try {
      var r = await fetch(TC.NEIS + '&MLSV_FROM_YMD=' + ymd + '&MLSV_TO_YMD=' + ymd, { signal: ctl.signal });
      if (!r.ok) throw new Error('http');
      var day = TC.parseNeis(await r.json(), ymd);
      return { names: U.namesOfDay(day, T), source: day ? 'neis' : 'none' };
    } catch (e) { return { names: [], source: 'fail' }; } finally { clearTimeout(to); }
  }
  async function loadPhotos() {
    var a = []; try { a = await fetch(PHOTO + '../photos_food.json').then(function (r) { return r.json(); }); } catch (e) {}
    if (window.JMPics) { await JMPics.ready(); a = JMPics.names('food', a); }
    var s = {}; a.forEach(function (n) { s[n] = 1; }); return s;
  }
  function picUrl(n) { var u = PHOTO + encodeURIComponent(n) + '.png'; return window.JMPics ? JMPics.url(u) : u; }   // 그림 전용 저장소(js/pic-home.js)

  function toolImg(k) { return '<img alt="" src="../utensil/img/' + k + '.webp" onerror="this.remove()">'; }
  function foodImg(n, cls) { return photoSet && photoSet[n] ? '<img class="' + cls + '" alt="" src="' + picUrl(n) + '" onerror="this.remove()">' : ''; }
  function labelOf(s, c) { return s.kind === 'meal' ? TH.mealLabels[c] : T.labels[c]; }

  function renderLevels() {
    var box = $('levels'); box.innerHTML = '';
    ['easy', 'normal', 'hard'].forEach(function (k, i) {
      var b = el('button', '', TH.levels[k].label + '<small>' + '★'.repeat(i + 1) + '</small>'); b.type = 'button'; b.dataset.lv = k; b.setAttribute('aria-pressed', k === level ? 'true' : 'false');
      b.title = TH.levels[k].note; b.addEventListener('click', function () { if (k !== level) { level = k; UI.lsSet('jm-think.level', k); rec('th_level'); start(); } }); box.appendChild(b);
    });
  }
  function renderDots() {
    var d = $('dots'); d.innerHTML = '';
    game.plan.steps.forEach(function (s, i) { d.appendChild(el('i', i < game.idx ? 'done' : i === game.idx ? 'on' : '')); });
  }

  function start() {
    rounds++;
    var seed = seedN != null ? seedN + rounds - 1 : (Date.now() ^ (rounds * 7919)) >>> 0;
    var names = menu.names, withPhoto = names.filter(function (n) { return photoSet && photoSet[n]; });
    if (level !== 'hard' && withPhoto.length >= 4) names = withPhoto;   // 쉬움·보통은 그림이 있는 음식으로
    game = K.createThink(K.buildPlan(level, names, T, TH, U.rng(seed)), TH);
    renderLevels(); $('praise').hidden = true;
    var nt = $('note');
    if (menu.source === 'none' || menu.source === 'fail') { nt.hidden = false; nt.textContent = menu.source === 'fail' ? '급식 메뉴를 못 받아서 연습 음식으로 해요.' : '오늘은 급식 메뉴가 없어서 연습 음식으로 해요.'; }
    else if (game.plan.usedSamples) { nt.hidden = false; nt.textContent = '이 단계에 맞게 연습 음식을 조금 섞었어요.'; }
    else nt.hidden = true;
    rec('th_open'); show();
  }

  function show() {
    var s = game.current(), st = $('stage'), L = TH.levels[level]; st.innerHTML = ''; thought = !L.think; renderDots();
    var top;
    if (s.kind === 'meal') {
      top = el('div', 'meal'); s.foods.forEach(function (n) { var m = el('div', 'mf', foodImg(n, '') + '<span></span>'); m.lastChild.textContent = n; top.appendChild(m); });
    } else {
      var has = photoSet && photoSet[s.name];
      top = el('div', 'fcard' + (has ? '' : ' noimg'), foodImg(s.name, 'fp') + '<span class="nm"></span>'); top.querySelector('.nm').textContent = s.name;
      if (L.think) top.appendChild(el('span', 'bubble', '&#128173; ?'));
    }
    top.id = 'topcard'; st.appendChild(top);
    var tb = el('button', 'thinkbtn', TH.thinkBtn); tb.type = 'button'; tb.id = 'thinkbtn'; tb.hidden = !L.think; st.appendChild(tb);
    var ch = el('div', 'choices'); ch.id = 'choices'; ch.hidden = !!L.think; ch.setAttribute('role', 'group'); ch.setAttribute('aria-label', '고르기');
    s.choices.forEach(function (c) {
      var b = el('button', 'choice', toolImg(c) + '<span class="lb"></span>'); b.type = 'button'; b.dataset.c = c; b.querySelector('.lb').textContent = labelOf(s, c);
      b.setAttribute('aria-label', labelOf(s, c)); b.addEventListener('click', function () { pick(c); }); ch.appendChild(b);
    });
    st.appendChild(ch);
    var nb = el('button', 'nextbtn', game.idx === game.total - 1 ? '끝' : '다음'); nb.type = 'button'; nb.id = 'nextbtn'; nb.hidden = true; st.appendChild(nb);
    nb.addEventListener('click', function () { sfx.tap(); if (game.next()) show(); else finish(); });
    var ask = s.kind === 'meal' ? TH.askMeal : TH.ask, txt = s.kind === 'meal' ? ask : s.name + '. ' + ask;
    if (L.think) {
      setGuide(txt + ' 먼저 생각해 봐요.', '', txt + ' 먼저 생각해 봐요.');
      tb.addEventListener('click', function () { sfx.tap(); rec('th_think'); tb.hidden = true; ch.hidden = false; thought = true; setGuide(ask, '', ask); });
    } else setGuide(txt, '', true);
  }

  function pick(c) {
    var s = game.current(), r = game.attempt(c); if (!r || r.ignored) return;
    var ch = $('choices'), btn = Array.prototype.find.call(ch.children, function (b) { return b.dataset.c === c; });
    Array.prototype.forEach.call(ch.children, function (b) { b.classList.remove('hint'); });
    if (r.ok) {
      sfx.ok(); rec('th_pick_ok', { kind: s.kind }); Array.prototype.forEach.call(ch.children, function (b) { b.disabled = true; b.classList.toggle('dim', b !== btn); }); btn.classList.add('right');
      var say = s.kind === 'meal' ? TH.mealSay[c] : s.name + UI.josa(s.name) + ' ' + T.say[c];
      setGuide('맞아요! ' + say, 'ok', say); $('nextbtn').hidden = false; $('nextbtn').focus();
    } else {
      sfx.no(); btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake'); rec('th_pick_wrong', { kind: s.kind });
      if (r.hint) { rec('th_hint'); Array.prototype.forEach.call(ch.children, function (b) { b.classList.toggle('hint', b.dataset.c === r.hint); }); }
      setGuide(r.hint ? '반짝이는 것을 눌러 봐요.' : '다시 한 번 생각해 봐요.', 'no', true);
    }
  }

  function finish() {
    sfx.done(); $('praiseTxt').textContent = game.total + '가지를 모두 생각해서 골랐어요. 한 번에 맞힌 것 ' + game.firstTry + '개!';
    $('next').hidden = level === 'hard'; $('praise').hidden = false; $('again').focus();
    setGuide('모두 생각했어요!', 'ok', '참 잘했어요! 모두 생각해서 골랐어요.'); rec('th_done', { wrong: game.wrongTotal, total: game.total });
  }

  async function init() {
    UI.initBack(); UI.initSound();
    try {
      T = await fetch('../utensil/utensil.json?v=' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); });
      TH = await fetch('think.json?v=' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); });
    } catch (e) { setGuide('표(utensil.json·think.json)를 못 불러왔어요.', 'no'); return; }
    var bad = U.validate(T).concat(K.validate(TH)); if (bad.length) { setGuide('표에 고칠 곳이 있어요: ' + bad.join(', '), 'no'); return; }
    var lv = Q.get('level') || UI.lsGet('jm-think.level'); level = TH.levels[lv] ? lv : 'easy';
    $('again').addEventListener('click', function () { rec('th_replay'); start(); });
    $('next').addEventListener('click', function () { level = level === 'easy' ? 'normal' : 'hard'; UI.lsSet('jm-think.level', level); rec('th_level'); start(); });
    var res = await Promise.all([loadMenu(), loadPhotos()]); menu = res[0]; photoSet = res[1];
    window.JMThink.menu = menu; start();
  }
  window.JMThink.state = function () { return { level: level, game: game, menu: menu, thought: thought, muted: UI.isMuted() }; };
  init();
})();
