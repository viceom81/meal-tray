/* 급식판 「낱말 만들기」·「칠판 놀이」 화면. 규칙(낱말·섞기·카드)은 word-core.js, 소리·칭찬·급식 불러오기는 app.js 가 빌려줘요(init).
   전자칠판에서 둘이 같이 할 수 있게, 끌기·문지르기는 손가락마다 따로 움직여요(pointerId 별). 끌기가 어려우면 「누르고 → 놓을 곳 누르기」도 돼요. */
(function () {
  'use strict';
  var K = null, C, W, $, root = null, esc;
  var gen = 0;            // 화면을 새로 그릴 때마다 커져요: 앞 활동의 늦은 애니메이션이 새 화면을 건드리지 않게
  var cur = null;         // { id, ymd } 지금 보이는 활동
  var D = null;           // 끌기 규칙 { item, zone, judge(item,zone), commit(item,zone), miss(item,zone) }
  var G = {};             // 활동마다 쓰는 값
  var turn = 0, lv = 1, wlv = 2;   // lv 칠판 놀이 수준 · wlv 낱말 만들기 수준(1 짧은 낱말 · 2 이름 전부, 나눠서 · 3 이름 전부, 한꺼번에)

  // ---------- 틀 ----------
  function init(kit) {
    K = kit; C = K.C; W = K.W; $ = K.$; esc = K.esc; root = $('#board'); lv = W.parsePlayLv(K.lsGet(W.PLAYLV_KEY)); wlv = W.parseWordLv(K.lsGet(W.WORDLV_KEY));
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
      var a = b.dataset.do;
      if (a === 'lvopen') { var open = $('#lvPanel').hidden; if (open) paintLv(); lvPanel(open); K.sfx('pick'); }
      else if (a === 'lv') setLv(+b.dataset.n);
      else if (G[a]) G[a](b);
    });
    document.addEventListener('pointerdown', function (e) { if (!e.target.closest || !e.target.closest('.lvwrap')) lvPanel(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') lvPanel(false); });
    bindDrag();   // 위 단추 처리 다음에 붙여요: 하트를 골라 두고 음식을 누르면 한 표만
  }
  function stop() { gen++; cur = null; D = null; G = {}; clearFlies(); if (root) { root.hidden = true; root.innerHTML = ''; } }
  function show(id) {
    if (cur && cur.id === id && cur.ymd === K.S.ymd) { root.hidden = false; return; }
    stop(); cur = { id: id, ymd: K.S.ymd }; root.hidden = false; draw();
  }
  function restart() { if (!cur) return; var id = cur.id; turn++; stop(); show(id); }
  function rnd() { return C.rng(C.hash(K.S.ymd + '|' + cur.id + '|' + turn + '|' + (G.i || 0))); }
  function slots() { return K.S.round.slots; }
  function draw() { RUN[cur.id](); }
  function later(ms, f) { var g = gen; setTimeout(function () { if (g === gen) f(); }, ms); }
  function say(text, kind) { var m = $('#bdMsg'); if (m) { m.textContent = text; m.className = 'bdmsg' + (kind ? ' ' + kind : ''); } }
  function frame(body, o) {   // 위 한 줄: 안내 말 · 몇 번째 · 수준 · 도움 / 아래: 활동. 「처음부터」는 위 「더 보기」에 있어요
    o = o || {}; var a = W.actOf(cur.id);
    root.innerHTML = '<div class="bdhead"><p class="bdmsg" id="bdMsg" role="status" aria-live="polite">' + esc(o.say || a.say) + '</p>' + (o.dots || '') +
      (a.levels ? '<div class="lvwrap"><button type="button" class="bdbtn" data-do="lvopen" aria-haspopup="true" aria-expanded="false" aria-controls="lvPanel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20v-5M12 20V10M19 20V4"/></svg>' + LVN[(isWord() ? wlv : lv) - 1] + '</button><div class="lvpanel" id="lvPanel" role="radiogroup" aria-label="수준 고르기" hidden></div></div>' : '') +
      (o.help ? '<button type="button" class="bdbtn help" data-do="help"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"/></svg>도움</button>' : '') +
      '</div><div class="bdbody ' + cur.id + '" id="bdBody">' + body + '</div>';
    K.wireImages();
  }
  // ---------- 수준(쉬움·보통·어려움): 단추 하나로 모아 두고, 누르면 무엇이 달라지는지 보기와 함께 골라요 ----------
  var LVN = ['쉬움', '보통', '어려움'];
  function isWord() { return cur.id[0] === 'w'; }
  function lvPanel(on) { var p = $('#lvPanel'); if (!p) return; p.hidden = !on; p.previousElementSibling.setAttribute('aria-expanded', String(on)); }
  function paintLv() {
    var a = W.actOf(cur.id), now = isWord() ? wlv : lv, it = isWord() && G.items && G.items[G.i], ex = it ? [it.short, (cur.id === 'w3' ? [it.full] : it.groups).join(' + '), it.full] : [];
    $('#lvPanel').innerHTML = LVN.map(function (n, i) {
      return '<button type="button" class="lvo" role="radio" aria-checked="' + (now === i + 1) + '" data-do="lv" data-n="' + (i + 1) + '"><b>' + n + '</b><span>' + a.levels[i] + (ex[i] ? '<em>' + esc(ex[i]) + '</em>' : '') + '</span></button>';
    }).join('');
  }
  function setLv(n) {   // 낱말 만들기는 하던 메뉴 그대로 수준만 바꿔요(처음으로 돌아가지 않아요)
    K.sfx('pick');
    if (isWord()) { wlv = n; K.lsSet(W.WORDLV_KEY, String(n)); turn++; wordOne(); }
    else { lv = n; K.lsSet(W.PLAYLV_KEY, String(n)); restart(); }
  }
  function empty(text) { frame('<div class="bdempty"><p>' + esc(text) + '</p></div>'); }
  function pic(it) { return it.photo ? '<img src="' + esc(it.photo) + '" alt="" draggable="false" data-fallback="' + esc(it.name) + '">' : '<span class="nopic">' + esc(it.name) + '</span>'; }
  function lines(name) { var n = Array.from(name).length; return (n > 5 ? C.breakName(name, 2) : [name]).map(esc).join('<br>'); }
  function longest(name) { return Math.max.apply(null, (Array.from(name).length > 5 ? C.breakName(name, 2) : [name]).map(function (l) { return Array.from(l).length; })); }
  function dots(n, i) { return '<div class="dotsrow" aria-label="' + n + '개 가운데 ' + (i + 1) + '번째">' + Array.from({ length: n }, function (_, k) { return '<i class="' + (k < i ? 'did' : k === i ? 'on' : '') + '"></i>'; }).join('') + '</div>'; }
  function glow(els) { els.forEach(function (el) { if (!el) return; el.classList.add('glow'); setTimeout(function () { el.classList.remove('glow'); }, 2600); }); }
  function shake(el) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); setTimeout(function () { el.classList.remove('no'); }, 700); }
  // 사진이 있는 오늘 메뉴. 모자라면(want) 다른 날 급식 그림으로 채워요
  function foods(want, r) {
    var a = slots().filter(function (s) { return s.photo; }).map(function (s) { return { name: s.name, photo: s.photo, key: s.key }; });
    return want > a.length ? a.concat(others(want - a.length, r)) : a;
  }
  function others(count, r) {
    var today = slots().map(function (s) { return s.name; });
    return C.shuffle(K.allNames().filter(function (n) { return K.photoOf(n) && !today.some(function (t) { return C.similar(t, n); }); }), r).slice(0, count).map(function (n) { return { name: n, photo: K.photoOf(n) }; });
  }

  // ---------- 끌어다 놓기(손가락마다 따로) ----------
  var drags = {}, flies = [];
  function clearFlies() { flies.forEach(function (f) { f.remove(); }); flies = []; drags = {}; }
  function rect(el) { return el.getBoundingClientRect(); }
  function makeFly(el) {
    var r = rect(el), f = el.cloneNode(true); f.classList.add('fly'); f.classList.remove('sel', 'glow', 'held'); f.removeAttribute('id');
    var cs = getComputedStyle(el); f.style.cssText += ';left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;font-size:' + cs.fontSize + ';border-radius:' + cs.borderRadius;
    document.body.appendChild(f); flies.push(f); return f;
  }
  function dropFly(f) { f.remove(); flies = flies.filter(function (x) { return x !== f; }); }
  function glide(f, to, ms) {   // 지금 자리에서 to 가운데로
    var a = rect(f), m = new DOMMatrix(getComputedStyle(f).transform), x = m.e + to.left + to.width / 2 - a.left - a.width / 2, y = m.f + to.top + to.height / 2 - a.top - a.height / 2;
    var an = f.animate([{ transform: 'translate(' + m.e + 'px,' + m.f + 'px) scale(' + m.a + ')' }, { transform: 'translate(' + x + 'px,' + y + 'px) scale(1)' }], { duration: K.reduceMotion ? 1 : ms, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' });
    return an.finished.catch(function () {});
  }
  function zones() { return Array.from(root.querySelectorAll(D.zone)).filter(function (z) { return !z.dataset.lock; }); }
  function zoneAt(x, y) {   // 칸 가까이만 가도 붙어요(손 떨림·전자칠판 오차): 가장 가까운 칸
    var best = null, bd = 1e9;
    zones().forEach(function (z) {
      var r = rect(z), pad = Math.min(56, r.height * 0.4);
      if (x < r.left - pad || x > r.right + pad || y < r.top - pad || y > r.bottom + pad) return;
      var d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2); if (d < bd) { bd = d; best = z; }
    });
    return best;
  }
  function selected() { return root.querySelector('.sel'); }
  function select(el) { var s = selected(); if (s) { s.classList.remove('sel'); s.setAttribute('aria-pressed', 'false'); } if (el && el !== s) { el.classList.add('sel'); el.setAttribute('aria-pressed', 'true'); K.sfx('pick'); } root.classList.toggle('picking', !!selected()); }
  function finishDrop(item, zone, fly) {
    var g = gen, right = D.judge(item, zone); item.dataset.busy = '1';
    if (right) zone.dataset.lock = '1';
    glide(fly, rect(right ? zone : item), right ? 170 : 380).then(function () {
      dropFly(fly); if (g !== gen) return;
      delete item.dataset.busy; item.classList.remove('held');
      if (right) { D.commit(item, zone); }
    });
    if (!right) { K.sfx('soft'); shake(zone); D.miss(item, zone); }
  }
  function bindDrag() {
    root.addEventListener('pointerdown', function (e) {
      if (!D || e.button > 0) return; var el = e.target.closest(D.item);
      if (!el || el.dataset.busy || el.classList.contains('used')) return;
      el.dataset.busy = '1'; try { el.setPointerCapture(e.pointerId); } catch (x) {}
      drags[e.pointerId] = { el: el, x0: e.clientX, y0: e.clientY, fly: null, over: null };
    });
    root.addEventListener('pointermove', function (e) {
      var d = drags[e.pointerId]; if (!d || !D) return;
      if (!d.fly) {
        if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 9) return;
        if (selected()) select(null);
        d.fly = makeFly(d.el); d.el.classList.add('held'); K.sfx('pick');
      }
      d.fly.style.transform = 'translate(' + (e.clientX - d.x0) + 'px,' + (e.clientY - d.y0) + 'px) scale(1.08)';
      var z = zoneAt(e.clientX, e.clientY);
      if (z !== d.over) { if (d.over) d.over.classList.remove('over'); if (z) z.classList.add('over'); d.over = z; }
    });
    function end(e, cancel) {
      var d = drags[e.pointerId]; if (!d) return; delete drags[e.pointerId]; delete d.el.dataset.busy;
      if (d.over) d.over.classList.remove('over');
      if (!D) return;
      if (!d.fly) { if (!cancel) { if (D.tap && D.tap(d.el)) return; select(d.el); } return; }
      var z = cancel ? null : zoneAt(e.clientX, e.clientY);
      if (z) { finishDrop(d.el, z, d.fly); return; }
      var f = d.fly, el = d.el; el.dataset.busy = '1'; glide(f, rect(el), 300).then(function () { dropFly(f); delete el.dataset.busy; el.classList.remove('held'); });
    }
    root.addEventListener('pointerup', function (e) { end(e, false); });
    root.addEventListener('pointercancel', function (e) { end(e, true); });
    root.addEventListener('click', function (e) {
      if (!D) return;
      var el = e.target.closest(D.item);
      if (el) { if (e.detail === 0 && !el.classList.contains('used') && !el.dataset.busy && !(D.tap && D.tap(el))) select(el); return; }   // 키보드(Enter)로 고르기
      var z = e.target.closest(D.zone), s = selected();
      if (!z || z.dataset.lock || !s) return;
      select(null); var f = makeFly(s); s.classList.add('held'); finishDrop(s, z, f);
    });
    root.addEventListener('contextmenu', function (e) { if (cur) e.preventDefault(); });   // 전자칠판에서 길게 누르면 나오는 메뉴 막기
  }

  // ---------- 낱말 만들기 ----------
  // w1: 그림마다 이름표 붙이기
  function nameCards() {
    var its = slots(), r = rnd(), left = its.length, miss = 0;
    frame('<div class="ncards" style="--n:' + its.length + '">' + its.map(function (s, i) {
      return '<div class="ncard"><div class="npic">' + pic(s.photo ? s : { name: '사진 준비 중' }) + '</div><button type="button" class="nzone" data-i="' + i + '" aria-label="' + (i + 1) + '번 그림의 이름 자리"></button></div>';
    }).join('') + '</div><div class="nbank">' + W.mix(its.map(function (_, i) { return i; }), r).map(function (i) {
      return '<button type="button" class="ntag" data-i="' + i + '" style="--len:' + longest(its[i].name) + '" aria-pressed="false">' + lines(its[i].name) + '</button>';
    }).join('') + '</div>', { help: true });
    var tag = function (i) { return root.querySelector('.ntag[data-i="' + i + '"]'); }, zone = function (i) { return root.querySelector('.nzone[data-i="' + i + '"]'); };
    G.help = function () { var t = root.querySelector('.ntag:not(.used)'); if (t) { glow([t, zone(t.dataset.i)]); K.speak(its[t.dataset.i].name); } };
    D = { item: '.ntag', zone: '.nzone',
      judge: function (a, z) { return its[a.dataset.i].name === its[z.dataset.i].name; },
      commit: function (a, z) {
        var it = its[a.dataset.i]; a.classList.add('used'); z.innerHTML = lines(it.name); z.style.setProperty('--len', longest(it.name)); z.classList.add('full'); z.closest('.ncard').classList.add('good'); miss = 0;
        K.sfx('ok'); K.speak(it.name); say('맞아요! ' + it.name, 'good');
        if (!--left) later(1100, function () { K.praise(cur.id, '음식마다 알맞은 이름표를 붙였어요!'); });
      },
      miss: function (a) { say('다른 그림에 붙여 볼까요?', 'gentle'); if (++miss >= 2) { miss = 0; glow([a, zone(a.dataset.i)]); } } };
  }
  // w2~w6: 글자(낱말) 모으기. 한 화면에 메뉴 하나씩
  function wordRun() {
    var step = cur.id, items = step === 'w6' ? W.chunkItems(slots()) : W.wordItems(slots());
    if (!items.length) return empty('오늘 급식에는 이 활동을 할 낱말이 없어요. 다른 활동을 골라 보세요.');
    G.items = items; G.i = 0; wordOne();
  }
  function tileHTML(t, i) { return '<button type="button" class="wtile" data-t="' + t + '" style="--w:' + Array.from(t).length + ';--d:' + i + '" aria-pressed="false">' + t + '</button>'; }
  function bankVars(tiles) { var rows = cur.id !== 'w6' && tiles.length > 7 ? 2 : 1; return '--m:' + Math.ceil(tiles.length / rows) + ';--r:' + rows + ';--tc:' + Array.from(tiles.join('')).length; }
  function wordOne() {
    gen++; clearFlies(); root.classList.remove('picking');
    var step = cur.id, items = G.items, it = items[G.i], r = rnd(), miss = 0;
    var others = items.filter(function (x) { return x !== it; }).map(function (x) { return x.full || ''; });
    var P = W.puzzle(step, it, others, r, wlv), word = P.word, round = 0, left = 0;
    var lay = step === 'w6' ? [P.parts.map(function (_, i) { return i; })] : W.rows(word), wide = Math.max.apply(null, lay.map(function (l) { return l.length; }));
    var given = function (i) { return P.given.indexOf(i) >= 0; }, now = function (i) { return P.rounds[round].idx.indexOf(i) >= 0; };
    function slotHTML(i) {
      var t = P.parts[i], g = given(i), wait = !g && !now(i);   // wait: 아직 차례가 아닌 묶음(이름은 처음부터 전부 보여요)
      return '<button type="button" class="wslot' + (g ? ' full given' : '') + (wait ? ' wait' : '') + '" data-i="' + i + '"' + (g || wait ? ' data-lock="1"' : '') + ' style="--w:' + Array.from(t).length + '" aria-label="' + (i + 1) + '번째 칸' + (g ? ' ' + t : '') + '">' + (g ? t : P.ghost ? '<span class="ghost">' + t + '</span>' : '') + '</button>';
    }
    frame('<div class="wpic"><button type="button" class="wphoto" data-do="hear" aria-label="이름 듣기">' + pic(it.photo ? it : { name: '사진 준비 중' }) + '<span class="hear" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 010 7"/></svg></span></button></div>' +
      '<div class="wside" style="--n:' + wide + ';--c:' + Array.from(word).length + ';--l:' + lay.length + '">' +
      '<p class="wname">' + (P.ghost ? '<b>' + esc(word) + '</b>' : step === 'w6' ? '차례대로 이어 보세요' : '무슨 음식일까요?') + '</p>' +
      '<div class="wslots" id="wSlots">' + lay.map(function (l) { return '<div class="wline">' + l.map(slotHTML).join('') + '</div>'; }).join('') + '</div>' +
      '<div class="wbank" id="wBank" style="' + bankVars(P.rounds[0].tiles) + '">' + P.rounds[0].tiles.map(tileHTML).join('') + '</div></div>',
      { help: true, dots: dots(items.length, G.i) });
    var slot = function (i) { return root.querySelector('.wslot[data-i="' + i + '"]'); };
    function count() { left = P.rounds[round].idx.filter(function (i) { return !given(i); }).length; }
    count();
    function hint() {   // 다음 빈칸과 거기 들어갈 글자를 함께 반짝
      var z = root.querySelector('.wslot:not([data-lock])'); if (!z) return; var t = P.parts[z.dataset.i];
      glow([z, Array.from(root.querySelectorAll('.wtile:not(.used)')).filter(function (x) { return x.dataset.t === t; })[0]]); K.speak(t);
    }
    G.help = hint;
    G.hear = function () { K.speak(it.name); };
    G.next = function () { if (G.i + 1 < items.length) { G.i++; wordOne(); } else K.praise(step, '오늘 급식 이름 ' + items.length + '개를 만들었어요!'); };
    G.write = function () { K.trace(it.key); };
    function nextRound() {   // 다음 묶음의 칸이 열리고 글자 카드가 새로 나와요
      var done = P.rounds[round].idx.map(function (i) { return P.parts[i]; }).join('');
      round++; count(); K.speak(done); say(done + '! 이제 이어서 놓아요.', 'good');
      later(500, function () {
        var q = P.rounds[round], bank = $('#wBank');
        q.idx.forEach(function (i) { var z = slot(i); delete z.dataset.lock; z.classList.remove('wait'); });
        bank.style.cssText = bankVars(q.tiles); bank.innerHTML = q.tiles.map(tileHTML).join('');
      });
    }
    function finish() {   // 글자 칸이 모여 한 낱말이 돼요
      D = null;
      later(420, function () {
        root.querySelector('#wSlots').classList.add('joined'); root.querySelector('.wphoto').classList.add('yay');
        root.querySelector('.wname').innerHTML = '<b>' + esc(it.name) + '</b>';
        say(W.josa(word, '이', '가') + ' 되었어요!', 'good'); K.sfx('done');
        K.speak(P.parts.join(', ') + '. ' + word + '!');
        var bank = $('#wBank'); bank.classList.add('fin');
        bank.innerHTML = '<button type="button" class="big ghost" data-do="write">따라 써 보기</button><button type="button" class="big" data-do="next">' + (G.i + 1 < items.length ? '다음 메뉴' : '다 했어요') + '</button>';
        root.querySelector('[data-do=next]').focus({ preventScroll: true });
      });
    }
    D = { item: '.wtile', zone: '.wslot', tap: function (a) { K.speak(a.dataset.t); return false; },
      judge: function (a, z) { return P.parts[z.dataset.i] === a.dataset.t; },
      commit: function (a, z) {
        a.classList.add('used'); z.textContent = a.dataset.t; z.classList.add('full', 'in'); miss = 0; K.sfx('ok');
        if (--left) { K.speak(a.dataset.t); say('좋아요! 다음 글자도 놓아요.', 'good'); }
        else if (round + 1 < P.rounds.length) nextRound(); else finish();
      },
      miss: function (a) {
        say(P.parts.indexOf(a.dataset.t) < 0 ? '이 글자는 필요 없어요. 다른 글자를 찾아봐요.' : '자리가 달라요. 다른 칸에 놓아 볼까요?', 'gentle');
        if (++miss >= 2) { miss = 0; later(700, hint); }
      } };
  }

  // ---------- 칠판 놀이 ----------
  // p1: 문질러 보기(가린 막을 문질러 음식 찾기 → 이름 고르기)
  function scratchRun() { var r = rnd(); G.items = C.shuffle(foods(1, r), r); G.i = 0; if (!G.items.length) return empty('사진이 있는 메뉴가 없어요.'); scratchOne(); }
  function scratchOne() {
    gen++; clearFlies(); D = null;
    var it = G.items[G.i], r = rnd(), pool = G.items.filter(function (x) { return x !== it && !C.similar(x.name, it.name); });
    var opts = C.shuffle([it].concat(C.shuffle(pool, r).concat(others(3, r)).slice(0, W.CHOICES[lv] - 1)), r), solved = false;
    frame('<div class="scr"><div class="scrpic">' + pic(it) + '</div><canvas id="scrCv" role="img" aria-label="문지르면 음식이 보여요"></canvas></div><div class="scropts">' + opts.map(function (o) {
      return '<button type="button" class="opt" data-do="pick" data-n="' + esc(o.name) + '" style="--len:' + longest(o.name) + '">' + lines(o.name) + '</button>';
    }).join('') + '<div class="scrnext" id="scrNext"></div></div>', { help: lv > 1, dots: dots(G.items.length, G.i) });
    var cv = $('#scrCv'), cx = cv.getContext('2d'), GX = 24, GY = 18, hit = {}, hits = 0, on = {};
    function cover() {
      var b = rect(cv), q = Math.min(2, window.devicePixelRatio || 1); if (!b.width) return;
      cv.width = b.width * q; cv.height = b.height * q; cx.setTransform(q, 0, 0, q, 0, 0); hit = {}; hits = 0;
      var g = cx.createLinearGradient(0, 0, b.width, b.height); g.addColorStop(0, '#5ac8fa'); g.addColorStop(.5, '#5e8bff'); g.addColorStop(1, '#af7bf0');
      cx.globalCompositeOperation = 'source-over'; cx.fillStyle = g; cx.fillRect(0, 0, b.width, b.height);
      cx.fillStyle = '#ffffffe6'; cx.font = '800 ' + Math.round(b.height * .42) + 'px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('?', b.width / 2, b.height / 2);
    }
    cover();
    if (window.ResizeObserver) { var g0 = gen, first = true, ro = new ResizeObserver(function () { if (g0 !== gen) { ro.disconnect(); return; } if (first) { first = false; return; } if (!solved) cover(); }); ro.observe(cv); }
    function rub(p, x, y) {
      var b = rect(cv), w = Math.max(56, b.height * .17), nx = x - b.left, ny = y - b.top;
      cx.globalCompositeOperation = 'destination-out'; cx.lineCap = 'round'; cx.lineWidth = w; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(nx + .1, ny); cx.stroke();
      var n = Math.max(1, Math.ceil(Math.hypot(nx - p[0], ny - p[1]) / 12));
      for (var k = 0; k <= n; k++) {
        var px = p[0] + (nx - p[0]) * k / n, py = p[1] + (ny - p[1]) * k / n;
        for (var gx = 0; gx < GX; gx++) for (var gy = 0; gy < GY; gy++) { var id = gx * 100 + gy; if (!hit[id] && Math.hypot((gx + .5) * b.width / GX - px, (gy + .5) * b.height / GY - py) < w / 2) { hit[id] = 1; hits++; } }
      }
      if (hits > GX * GY * .6) reveal();
      return [nx, ny];
    }
    function reveal() { cv.classList.add('gone'); }
    cv.addEventListener('pointerdown', function (e) { if (e.button > 0) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} var b = rect(cv); on[e.pointerId] = rub([e.clientX - b.left, e.clientY - b.top], e.clientX, e.clientY); });
    cv.addEventListener('pointermove', function (e) { if (on[e.pointerId]) on[e.pointerId] = rub(on[e.pointerId], e.clientX, e.clientY); });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function (e) { delete on[e.pointerId]; }); });
    function drop1() { var o = Array.from(root.querySelectorAll('.opt:not(.off)')).filter(function (x) { return x.dataset.n !== it.name; }); if (o.length > 1) o[0].classList.add('off'); else glow([root.querySelector('.opt[data-n="' + CSS.escape(it.name) + '"]')]); }
    G.help = function () { if (!solved) drop1(); };
    G.pick = function (b) {
      if (solved || b.classList.contains('off')) return;
      if (b.dataset.n !== it.name) { K.sfx('soft'); shake(b); b.classList.add('off'); say('음, 더 문질러서 자세히 볼까요?', 'gentle'); K.speak(b.dataset.n); return; }
      solved = true; reveal(); b.classList.add('ok'); root.querySelectorAll('.opt:not(.ok)').forEach(function (x) { x.classList.add('off'); });
      root.querySelector('.scr').classList.add('yay'); K.sfx('done'); K.speak('맞아요! ' + it.name); say('맞아요! ' + it.name, 'good');
      $('#scrNext').innerHTML = '<button type="button" class="big" data-do="next">' + (G.i + 1 < G.items.length ? '다음 음식' : '다 했어요') + '</button>';
    };
    G.next = function () { if (G.i + 1 < G.items.length) { G.i++; scratchOne(); } else K.praise('p1', '숨은 음식 ' + G.items.length + '가지를 모두 찾았어요!'); };
  }
  // p2: 조각 맞추기
  function pieceRun() { var r = rnd(); G.items = C.shuffle(foods(1, r), r); G.i = 0; if (!G.items.length) return empty('사진이 있는 메뉴가 없어요.'); pieceOne(); }
  function pieceOne() {
    gen++; clearFlies();
    var it = G.items[G.i], sz = W.PIECES[lv], cols = sz[0], rows = sz[1], n = cols * rows, r = rnd(), left = n, miss = 0, ids = Array.from({ length: n }, function (_, i) { return i; });
    var at = function (i) { return '--cols:' + cols + ';--rows:' + rows + ';--x:' + (cols > 1 ? (i % cols) / (cols - 1) * 100 : 0) + '%;--y:' + (rows > 1 ? Math.floor(i / cols) / (rows - 1) * 100 : 0) + '%'; };
    var bg = "--img:url('" + new URL(it.photo, location.href).href.replace(/'/g, '%27') + "')";
    frame('<div class="jig' + (lv === 3 ? ' noghost' : '') + '" id="jig" style="' + esc(bg) + ';--cols:' + cols + ';--rows:' + rows + '">' + ids.map(function (i) { return '<button type="button" class="jz" data-i="' + i + '" style="' + at(i) + '" aria-label="' + (i + 1) + '번 자리"></button>'; }).join('') + '</div>' +
      '<div class="jbank" id="jBank" style="' + esc(bg) + '">' + W.mix(ids, r).map(function (i) { return '<button type="button" class="jp" data-i="' + i + '" style="' + at(i) + ';' + esc(bg) + '" aria-label="조각" aria-pressed="false"></button>'; }).join('') + '</div>', { help: true, dots: dots(G.items.length, G.i) });
    var zone = function (i) { return root.querySelector('.jz[data-i="' + i + '"]'); };
    G.help = function () { var p = root.querySelector('.jp:not(.used)'); if (p) glow([p, zone(p.dataset.i)]); };
    G.next = function () { if (G.i + 1 < G.items.length) { G.i++; pieceOne(); } else K.praise('p2', '그림 ' + G.items.length + '장을 모두 맞추었어요!'); };
    D = { item: '.jp', zone: '.jz', judge: function (a, z) { return a.dataset.i === z.dataset.i; },
      commit: function (a, z) {
        a.classList.add('used'); z.classList.add('full'); miss = 0; K.sfx('ok');
        if (--left) return;
        D = null; $('#jig').classList.add('whole'); K.sfx('done'); K.speak(it.name + '!'); say(W.josa(it.name, '이에요', '예요') + '! 다 맞추었어요.', 'good');
        $('#jBank').innerHTML = '<p class="jname">' + lines(it.name) + '</p><button type="button" class="big" data-do="next">' + (G.i + 1 < G.items.length ? '다음 그림' : '다 했어요') + '</button>';
      },
      miss: function (a) { say('자리가 달라요. 그림을 잘 살펴봐요.', 'gentle'); if (++miss >= 2) { miss = 0; glow([a, zone(a.dataset.i)]); } } };
  }
  // p3: 짝 찾기(뒤집기). 카드 뒤의 번호는 「3번!」 하고 말로 고를 때 써요
  function memoryRun() {
    D = null; var r = rnd(), deck = W.memoryDeck(foods([0, 3, 4, 6][lv], r), lv, r), open = [], left = deck.length / 2, lock = false;
    if (left < 2) return empty('사진이 있는 메뉴가 모자라요.');
    frame('<div class="mem" style="--cols:' + (deck.length <= 6 ? 3 : deck.length <= 8 ? 4 : deck.length <= 10 ? 5 : 6) + '">' + deck.map(function (c, i) {
      return '<button type="button" class="mc" data-do="flip" data-i="' + i + '" aria-label="' + (i + 1) + '번 카드"><span class="mi"><span class="mb">' + (i + 1) + '</span><span class="mf' + (c.face === 'name' ? ' nm' : '') + '"' + (c.face === 'name' ? ' style="--len:' + longest(c.item.name) + '"' : '') + '>' + (c.face === 'name' ? lines(c.item.name) : pic(c.item)) + '</span></span></button>';
    }).join('') + '</div>', { help: true });
    var el = function (i) { return root.querySelector('.mc[data-i="' + i + '"]'); };
    G.help = function () { if (lock || open.length) return; lock = true; root.querySelectorAll('.mc').forEach(function (x) { x.classList.add('peek'); }); later(1800, function () { root.querySelectorAll('.mc').forEach(function (x) { x.classList.remove('peek'); }); lock = false; }); };
    G.flip = function (b) {
      var i = +b.dataset.i; if (lock || b.classList.contains('up')) return;
      b.classList.add('up'); K.sfx('pick'); K.speak(deck[i].item.name); open.push(i); if (open.length < 2) return;
      var p = open; open = [];
      if (deck[p[0]].pair === deck[p[1]].pair) {
        later(350, function () { p.forEach(function (x) { el(x).classList.add('ok'); }); K.sfx('ok'); say('짝을 찾았어요! ' + deck[i].item.name, 'good'); });
        if (!--left) later(1500, function () { K.praise('p3', '모든 짝을 찾았어요!'); });
      } else { lock = true; say('다른 카드예요. 어디에 있는지 기억해 둬요.', 'gentle'); later(1500, function () { p.forEach(function (x) { el(x).classList.remove('up'); }); lock = false; }); }
    };
  }
  // p4: 인기 투표(하트 붙이기 → 세어 보기). 저장하지 않아요
  var MAXV = 20;
  function voteRun() {
    var its = slots(), votes = its.map(function () { return 0; }), log = [];
    frame('<div class="votes" style="--n:' + its.length + '">' + its.map(function (s, i) {
      return '<button type="button" class="vote" data-i="' + i + '" data-do="add" aria-label="' + esc(s.name) + '에 하트 붙이기"><span class="vnum">0</span><span class="vhearts"></span><span class="vpic">' + pic(s.photo ? s : { name: '사진 준비 중' }) + '</span><span class="vname" style="--len:' + longest(s.name) + '">' + lines(s.name) + '</span></button>';
    }).join('') + '</div><div class="vfoot"><button type="button" class="big ghost" data-do="undo" disabled>하나 떼기</button><span class="vsrc"><button type="button" class="heart" aria-label="하트" aria-pressed="false">' + HEART + '</button><button type="button" class="heart" aria-label="하트" aria-pressed="false">' + HEART + '</button></span><button type="button" class="big" data-do="result" disabled>결과 보기</button></div>');
    function paint(i) {
      var v = root.querySelector('.vote[data-i="' + i + '"]'); v.querySelector('.vnum').textContent = votes[i];
      var h = v.querySelector('.vhearts'); while (h.children.length < votes[i]) h.insertAdjacentHTML('beforeend', '<i>' + HEART + '</i>'); while (h.children.length > votes[i]) h.lastChild.remove();
      root.querySelector('[data-do=undo]').disabled = root.querySelector('[data-do=result]').disabled = !log.length;
      root.querySelectorAll('.vote').forEach(function (x) { x.classList.remove('win'); });
    }
    function add(i) { if (votes[i] >= MAXV) { say('하트가 가득 찼어요!', 'gentle'); return; } votes[i]++; log.push(i); paint(i); K.sfx('ok'); K.speak(String(votes[i])); say(its[i].name + ' ' + votes[i] + '표'); }
    G.add = function (b) { if (!selected()) add(+b.dataset.i); };   // 음식을 바로 눌러도 한 표(하트를 골라 둔 때는 끌기 쪽에서 붙여요)
    G.undo = function () { var i = log.pop(); if (i == null) return; votes[i]--; paint(i); K.sfx('pick'); say('하트를 하나 뗐어요.'); };
    G.result = function () {
      var w = W.winners(votes), names = w.map(function (i) { return its[i].name; }).join(', ');
      w.forEach(function (i) { root.querySelector('.vote[data-i="' + i + '"]').classList.add('win'); }); K.sfx('done');
      var t = '오늘의 인기 급식은 ' + W.josa(names, '이에요', '예요') + '! ' + votes[w[0]] + '표'; say(t, 'good'); K.speak(t);
    };
    D = { item: '.heart', zone: '.vote', judge: function () { return true; }, commit: function (a, z) { delete z.dataset.lock; add(+z.dataset.i); }, miss: function () {} };
  }
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.3 3.5 9.2A4.7 4.7 0 0112 6.5a4.7 4.7 0 018.5 2.7c0 6.1-8.5 11.3-8.5 11.3z"/></svg>';
  // p5: 내 맘대로 급식판(정답 없음)
  function freeRun() {
    var r = rnd(), page = 0, all = foods(0, r).concat(others(30, r)), put = {}, PER = 8;
    if (!all.length) return empty('음식 그림 목록을 받지 못했어요.');
    var pct = function (v, o, t) { return ((v - o) / t * 100).toFixed(2) + '%'; };
    frame('<div class="fstage"><div class="stage free" id="fStage">' + C.SLOT_ORDER.map(function (k, i) { var z = C.ZONES[k]; return '<button type="button" class="slot fz" data-do="take" data-k="' + k + '" aria-label="빈 칸 ' + (i + 1) + '" style="left:' + pct(z[0], 0, C.W) + ';top:' + pct(z[1], C.CROP_Y, C.STAGE_H) + ';width:' + (z[2] / C.W * 100).toFixed(2) + '%;height:' + (z[3] / C.STAGE_H * 100).toFixed(2) + '%"></button>'; }).join('') + '</div></div>' +
      '<div class="fside"><div class="fbank" id="fBank"></div><div class="frow"><button type="button" class="big ghost" data-do="more">다른 음식</button><button type="button" class="big" data-do="tell" disabled>소개하기</button></div></div>');
    function bank() { var from = page * PER % all.length, a = all.slice(from, from + PER); $('#fBank').innerHTML = a.map(function (f) { return '<button type="button" class="fd" data-a="' + all.indexOf(f) + '" aria-label="' + esc(f.name) + '" aria-pressed="false">' + pic(f) + '</button>'; }).join(''); K.wireImages(); }
    bank();
    var tellBtn = function () { root.querySelector('[data-do=tell]').disabled = !Object.keys(put).length; };
    G.more = function () { page++; if (page * PER >= all.length) page = 0; K.sfx('pick'); bank(); };
    G.take = function (b) { if (selected() || !put[b.dataset.k]) return; delete put[b.dataset.k]; b.innerHTML = ''; b.classList.remove('filled'); K.sfx('pick'); say('음식을 덜어 냈어요. 다른 음식을 담아요.'); tellBtn(); };
    G.tell = function () { var n = C.SLOT_ORDER.map(function (k) { return put[k]; }).filter(Boolean), t = '내가 차린 급식은 ' + W.josa(n.join(', '), '이에요', '예요') + '!'; K.praise('p5', t); K.speak(t + ' 참 잘했어요!'); };
    D = { item: '.fd', zone: '.fz', judge: function () { return true; }, miss: function () {},
      commit: function (a, z) {
        var f = all[a.dataset.a], s = C.SLOTS[z.dataset.k], Z = C.ZONES[z.dataset.k]; delete z.dataset.lock; put[z.dataset.k] = f.name;
        z.innerHTML = '<img class="food" alt="" src="' + esc(f.photo) + '" style="left:' + pct(s.p[0], Z[0], Z[2]) + ';top:' + pct(s.p[1], Z[1], Z[3]) + ';width:' + (s.p[2] / Z[2] * 100).toFixed(2) + '%;height:' + (s.p[3] / Z[3] * 100).toFixed(2) + '%"><span class="flab" style="--len:' + Array.from(f.name).length + '">' + esc(f.name) + '</span>';
        z.classList.add('filled', 'pop'); setTimeout(function () { z.classList.remove('pop'); }, 500); K.sfx('ok'); K.speak(f.name); say(W.josa(f.name, '을', '를') + ' 담았어요. 누르면 덜어 낼 수 있어요.', 'good'); tellBtn();
      } };
  }

  var RUN = { w1: nameCards, w2: wordRun, w3: wordRun, w4: wordRun, w5: wordRun, w6: wordRun, p1: scratchRun, p2: pieceRun, p3: memoryRun, p4: voteRun, p5: freeRun };
  window.JMTrayBoard = { init: init, show: show, stop: stop, restart: restart };
})();
