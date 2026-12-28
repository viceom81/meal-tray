/*
 * dress-order.js — 「오늘 뭐 입을까?」의 「순서대로 입어요」 (상황판 · 전자칠판 1920×1080 무대)
 * ------------------------------------------------------------
 * 옷 입는 순서를 배우는 선택 활동이에요. 「순서대로 입어요」를 누를 때만 받아요(js/dress-up.js 가 불러요).
 *   함께해요(1) 다음 옷 하나를 알려 줘요 · 골라요(2) 둘 중에서 다음 옷 고르기 · 스스로 해요(3) 남은 옷에서 순서 찾기
 *   입는 방법 보기(how): 「머리를 쏙 넣어요 → 한쪽 팔 → 다른 쪽 팔」을 한 동작씩 보여 줘요(선생님 설정에서 꺼요).
 * 순서는 하나만 정답이 아니에요. 바지를 먼저 입어도, 윗옷을 먼저 입어도 맞아요. 「먼저 있어야 하는 옷」(NEED)이 빠졌을 때만 까닭을 말해 줘요.
 * 어떤 옷이 필요한지는 늘 날씨 규칙(js/dress-rules.js)이 정해요.
 * 공개: window.JMDressOrder = { kindOf, stepsFor, missing, nextOf, choicesFor, why, HOW, howOf, render(ctx) } — 시험 test/dress/order.test.mjs
 */
(function (global) {
  'use strict';
  var KIND = { tshirt: 'top', longsleeve: 'top', sweatshirt: 'top', hoodie: 'top', knit: 'top', pants: 'bottom', shorts: 'bottom', skirt: 'bottom', socks: 'socks', longsocks: 'socks', vest: 'vest', scarf: 'neck', scarf_thin: 'neck',
    beanie: 'head', earmuffs: 'head', sunhat: 'head', mask: 'face', sunglasses: 'face', boots: 'shoes', winterboots: 'shoes', sandals: 'shoes', sneakers: 'shoes', gloves: 'gloves', fingergloves: 'gloves',
    handwarmer: 'hold', drink: 'hold', fan: 'hold', umbrella: 'umb' };
  ['cardigan', 'windbreaker', 'jumper', 'trench', 'coat', 'padding', 'longpadding', 'raincoat'].forEach(function (k) { KIND[k] = 'outer'; });
  var RANK = ['top', 'bottom', 'socks', 'outer', 'vest', 'neck', 'head', 'face', 'shoes', 'gloves', 'hold', 'umb'];
  // 이 옷을 입기 전에 먼저 있어야 하는 옷 갈래(오늘 입을 옷에 있을 때만 따져요)
  var BODY = ['top', 'bottom', 'socks', 'outer', 'vest', 'neck', 'head', 'face', 'shoes', 'gloves'];
  var NEED = { top: [], bottom: [], socks: [], outer: ['top'], vest: ['top', 'outer'], neck: ['top', 'outer'], head: ['top', 'outer'], face: ['top'], shoes: ['bottom', 'socks'], gloves: ['top', 'outer', 'shoes'], hold: BODY, umb: BODY.concat('hold') };
  var MAX = 8, SPARE = ['hold', 'head', 'face', 'neck', 'vest', 'gloves', 'umb'];   // 옷이 많은 날 덜어 내는 차례
  function kindOf(k) { return KIND[k] || 'hold'; }
  function rank(k) { return RANK.indexOf(kindOf(k)); }
  function byRank(a, b) { return rank(a) - rank(b); }

  // 오늘 입을 옷을 입는 순서로(많으면 있으면 좋은 소품부터 덜어서 8개까지). kids: 맨발에서 시작하는 율이·별이는 양말·신발도 신어요
  function stepsFor(plan, cls, kids, max) {
    var it = ((plan && plan.items) || []).filter(function (k, i, a) { return KIND[k] && a.indexOf(k) === i; });
    if (kids) {
      if (!it.some(function (k) { return kindOf(k) === 'shoes'; })) it.push('sneakers');
      if (it.indexOf('sandals') < 0) it.push('socks');
    }
    it.sort(byRank);
    var keep = function (k) { return ['top', 'bottom', 'socks', 'outer', 'shoes'].indexOf(kindOf(k)) >= 0 || (cls && cls[k] === 'must'); };
    SPARE.forEach(function (d) { for (var i = it.length - 1; i >= 0 && it.length > (max || MAX); i--) if (kindOf(it[i]) === d && !keep(it[i])) it.splice(i, 1); });
    return it;
  }
  // k 를 입기 전에 빠진 옷(없으면 null)
  function missing(k, steps, worn) {
    var N = NEED[kindOf(k)] || [];
    return steps.filter(function (x) { return x !== k && worn.indexOf(x) < 0 && N.indexOf(kindOf(x)) >= 0; })[0] || null;
  }
  function nextOf(steps, worn) { return steps.filter(function (k) { return worn.indexOf(k) < 0 && !missing(k, steps, worn); })[0] || null; }
  // 고를 칸: 1 = 다음 옷만 · 2 = 다음 옷 + 아직 이른 옷 하나 · 3 = 남은 옷 모두
  function choicesFor(level, steps, worn, rnd) {
    var left = steps.filter(function (k) { return worn.indexOf(k) < 0; }), next = nextOf(steps, worn), r = rnd || Math.random;
    if (!next) return [];
    if (level === 1) return [next];
    var out = left;
    if (level === 2) {
      var early = left.filter(function (k) { return k !== next && missing(k, steps, worn); }), other = early.length ? early : left.filter(function (k) { return k !== next; });
      out = other.length ? [next, other[Math.floor(r() * other.length)]] : [next];
    }
    out = out.slice(); for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }
    return out;
  }
  // 아직 이른 옷을 골랐을 때의 까닭(쉬운 한 문장)
  function why(k, first) {
    var a = kindOf(k), b = kindOf(first);
    if (a === 'umb') return '우산은 나갈 때 맨 마지막에 들어요.';
    if (a === 'hold') return '손에 드는 것은 다 입고 나서 들어요.';
    if (a === 'gloves') return b === 'shoes' ? '장갑을 끼면 신발을 신기 어려워요.' : '장갑을 끼면 옷을 입기 어려워요.';
    if (a === 'shoes') return b === 'socks' ? '신발은 양말 위에 신어요.' : '신발을 신으면 바지를 입기 어려워요.';
    if (a === 'outer') return '겉옷은 윗옷 위에 입어요.';
    if (a === 'vest') return '조끼는 옷 위에 입어요.';
    if (a === 'neck') return '목에 두르는 것은 옷을 입고 나서 둘러요.';
    if (a === 'head') return '머리에 쓰는 것은 옷을 입고 나서 써요.';
    return '아직 조금 일러요.';
  }

  // 입는 방법: 한 동작씩. clip = 그 동작까지 보이는 자리(옷 그림 상자 안 비율 [왼쪽, 위, 오른쪽, 아래])
  var FULL = [0, 0, 1, 1];
  var HOW = {
    top: [['머리를 쏙 넣어요', [.24, 0, .76, 1]], ['한쪽 팔을 쏙 넣어요', [0, 0, .76, 1]], ['다른 쪽 팔도 쏙 넣어요', FULL]],
    outer: [['한쪽 팔을 쏙 넣어요', [0, 0, .5, 1]], ['다른 쪽 팔도 쏙 넣어요', FULL], ['앞을 잠가요', FULL]],
    raincoat: [['한쪽 팔을 쏙 넣어요', [0, 0, .5, 1]], ['다른 쪽 팔도 쏙 넣어요', FULL], ['단추를 잠그고 모자를 써요', FULL]],
    vest: [['한쪽 팔을 쏙 넣어요', [0, 0, .5, 1]], ['다른 쪽 팔도 쏙 넣어요', FULL], ['앞을 잠가요', FULL]],
    bottom: [['한쪽 다리를 쏙 넣어요', [0, .5, .5, 1]], ['다른 쪽 다리도 쏙 넣어요', [0, .5, 1, 1]], ['허리까지 쭉 올려요', FULL]],
    skirt: [['두 다리를 넣어요', [0, .6, 1, 1]], ['허리까지 쭉 올려요', FULL]],
    socks: [['한쪽 발을 쏙 넣어요', [0, 0, .5, 1]], ['다른 쪽 발도 쏙 넣어요', FULL]],
    shoes: [['한쪽 발을 쏙 넣어요', [0, 0, .5, 1]], ['다른 쪽 발도 쏙 넣어요', FULL]],
    gloves: [['한쪽 손을 쏙 넣어요', [0, 0, .5, 1]], ['다른 쪽 손도 쏙 넣어요', FULL]],
    neck: [['목에 빙 둘러요', FULL]], head: [['머리에 꾹 써요', FULL]], earmuffs: [['두 귀를 포근하게 덮어요', FULL]],
    mask: [['코와 입을 가려요', FULL], ['끈을 귀에 걸어요', FULL]], sunglasses: [['귀에 걸어 써요', FULL]],
    hold: [['손에 꼭 들어요', FULL]], umb: [['손잡이를 꼭 잡아요', FULL], ['우산을 활짝 펴요', FULL]]
  };
  function howOf(k) { return HOW[k] || HOW[kindOf(k)]; }

  var LV = [{ v: 1, t: '함께해요', s: '다음 옷을 알려 줘요' }, { v: 2, t: '골라요', s: '둘 중에서 골라요' }, { v: 3, t: '스스로 해요', s: '순서를 찾아요' }];

  // ── 화면 ── c: dress-up.js 가 건네는 도구 묶음
  function render(c) {
    var st = c.st, set = c.set, body = c.body, kids = c.kids, esc = c.esc, R = c.R, K = c.K;
    var steps = stepsFor(st.cplan, R.classify(st.cplan), kids), O = st.order = { steps: steps, done: [], wrong: 0 };
    st.phase = 'order'; st.worn = [];
    st.choice = { items: steps.slice(), start: [] };
    c.title('순서대로 입어요', 3);
    body.innerHTML = '<section class="du-closet du-order">' + c.ART.entrance(st.sky) + '<div class="du-door-sky">' + c.ART.fx(st.sky.kind, { seed: 9, frost: st.sky.kind === 'coldwave' }) + '</div>' +
      '<div class="du-stand-wrap"><div class="du-char-slot" aria-live="polite"></div></div>' +
      '<div class="dor-panel"><ol class="dor-strip" aria-label="입는 순서"></ol><p class="dor-ask" role="status"></p><div class="dor-area"></div></div>' +
      '<div class="du-foot"><div class="dor-lv" role="group" aria-label="활동 수준">' + LV.map(function (l) { return '<button type="button" class="dor-lvb" data-olv="' + l.v + '" data-say="' + l.t + '"><b>' + l.t + '</b><small>' + l.s + '</small></button>'; }).join('') + '</div>' +
      '<button type="button" class="du-mid" data-act="again" data-say="처음부터 다시 해요">처음부터</button></div></section>';
    var strip = body.querySelector('.dor-strip'), ask = body.querySelector('.dor-ask'), area = body.querySelector('.dor-area');
    body.querySelectorAll('[data-olv]').forEach(function (b) { b.addEventListener('click', function () { set.olv = +b.dataset.olv; c.save(); O.wrong = 0; if (!st.busy) turn(); else levels(); }); });
    function levels() { body.querySelectorAll('[data-olv]').forEach(function (b) { var on = +b.dataset.olv === set.olv; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
    function wait(fn, ms) { st.timers.push(setTimeout(function () { if (!st.closed && st.order === O) fn(); }, ms)); }   // 움직임 줄이기여도 말을 들을 시간은 줘요
    function drawChar() { body.querySelector('.du-char-slot').innerHTML = c.charHtml(st.worn, '', 'big'); }
    function drawStrip(now) {
      var left = steps.filter(function (k) { return O.done.indexOf(k) < 0; });
      strip.innerHTML = O.done.concat(left).map(function (k, i) {
        var done = i < O.done.length, cur = i === O.done.length, show = done || set.olv === 1 || k === now;
        return '<li class="' + (done ? 'done' : cur ? 'cur' : '') + '"><em>' + (i + 1) + '</em>' + (show ? c.icon(k) + '<b>' + esc(R.label(k)) + '</b>' : '<span class="dor-q" aria-label="아직 몰라요">?</span>') + (done ? '<i aria-hidden="true">✓</i>' : '') + '</li>';
      }).join('');
    }
    function turn(quiet) {
      levels(); drawStrip();
      var next = nextOf(steps, O.done); if (!next) return finish();
      var list = choicesFor(set.olv, steps, O.done), one = list.length === 1, q = one ? (O.done.length ? '다음은 ' : '먼저 ') + K.eul(R.label(next)) + ' ' + c.verbOf(next, true) : (O.done.length ? '다음에는 무엇을 할까요?' : '무엇을 먼저 입을까요?');
      ask.textContent = q; ask.classList.remove('soft');
      area.innerHTML = '<div class="dor-cards n' + Math.min(list.length, 7) + '">' + list.map(function (k) { return '<button type="button" class="dor-card" data-ok="' + k + '" aria-label="' + esc(R.label(k)) + '">' + c.icon(k) + '<b>' + esc(R.label(k)) + '</b></button>'; }).join('') + '</div>';
      area.querySelectorAll('.dor-card').forEach(function (b) { b.addEventListener('click', function () { pick(b.dataset.ok, b); }); });
      c.setSay(q); if (!quiet) c.speak(q);
      c.focus('.dor-card');
    }
    function pick(k, b) {
      if (st.busy) return;
      var first = missing(k, steps, O.done);
      if (first) {   // 틀렸다고 하지 않고 까닭을 말해 줘요. 두 번이면 먼저 입을 옷이 반짝여요
        var n = nextOf(steps, O.done); O.wrong++;
        var t = why(k, first) + ' ' + K.eul(R.label(n)) + ' 먼저 ' + c.verbOf(n, true) + '.';
        ask.textContent = t; ask.classList.add('soft'); c.speak(t); c.usage('order-early');
        if (!c.still && b.animate) b.animate([{ transform: 'none' }, { transform: 'translateX(-14px)' }, { transform: 'translateX(14px)' }, { transform: 'none' }], { duration: 420 });
        if (O.wrong >= 2) { var g = area.querySelector('[data-ok="' + n + '"]'); if (g) g.classList.add('hint'); }
        return;
      }
      O.wrong = 0; st.busy = true; st.dressing = k;
      var from = c.rectOf(b.querySelector('.du-ic') || b), A = c.artOf(k), H = set.how ? howOf(k) : null;
      st.worn = st.worn.concat(k); drawChar();
      var els = body.querySelectorAll('.du-char-slot [data-k="' + k + '"]'), to = c.targetOf(k, A);
      Array.prototype.forEach.call(els, function (e) { e.style.opacity = '0'; });
      drawStrip(k);
      if (H) {
        ask.textContent = R.label(k) + ' ' + ({ shoes: '신는', socks: '신는', gloves: '끼는', neck: '두르는', head: '쓰는', face: '쓰는', hold: '드는', umb: '드는' }[kindOf(k)] || '입는') + ' 방법';
        area.innerHTML = '<div class="dor-how"><div class="dor-how-art">' + A.html + '</div><ol>' + H.map(function (h, i) { return '<li><em>' + (i + 1) + '</em>' + esc(h[0]) + '</li>'; }).join('') + '</ol></div>';
      } else { area.querySelectorAll('.dor-card').forEach(function (x) { if (x !== b) x.classList.add('off'); }); b.style.visibility = 'hidden'; }
      c.fly(A.html, from, to).then(function () {
        if (st.closed || st.order !== O) return;
        Array.prototype.forEach.call(els, function (e) { e.style.opacity = ''; });
        if (H) act(0); else { c.reveal(els, k, A); wait(worn, c.still ? 200 : 620); }
      });
      function act(i) {
        if (i >= H.length) return worn();
        area.querySelectorAll('.dor-how li').forEach(function (li, x) { li.className = x < i ? 'done' : x === i ? 'on' : ''; });
        clip(els, A, H[i][1], i === 0); c.speak(H[i][0]);
        wait(function () { act(i + 1); }, 1750);
      }
      function worn() {
        Array.prototype.forEach.call(els, function (e) { e.style.clipPath = ''; e.style.transition = ''; });
        st.busy = false; st.dressing = null; O.done.push(k);
        var t = K.eul(R.label(k)) + ' ' + c.pastOf(k, true) + '!';
        c.done(t); c.speak(t); c.sparkle(to); c.chime();
        wait(turn, 1500);
        drawStrip();
      }
    }
    // 옷 그림에서 지금 동작까지만 보이게(정이·무니는 한 장 그림이라 통째로 보여 줘요)
    function clip(els, A, r, now) {
      if (!kids || !A.box || !A.sheet) { if (now) c.reveal(els, st.dressing, A); return; }
      var x = A.box, S = A.sheet, p = function (n) { return Math.max(0, n * 100).toFixed(2) + '%'; }, full = r === FULL;
      var ins = full ? 'inset(0% 0% 0% 0%)' : 'inset(' + p((x[1] + x[3] * r[1]) / S[1]) + ' ' + p(1 - (x[0] + x[2] * r[2]) / S[0]) + ' ' + p(1 - (x[1] + x[3] * r[3]) / S[1]) + ' ' + p((x[0] + x[2] * r[0]) / S[0]) + ')';
      Array.prototype.forEach.call(els, function (e) { e.style.transition = now || c.still ? '' : 'clip-path .5s ease'; e.style.clipPath = ins; });
    }
    function finish() {
      O.over = true; c.usage('order-done-' + set.olv); drawStrip();
      var t = '순서대로 다 입었어요!'; ask.textContent = t; ask.classList.remove('soft');
      area.innerHTML = '<div class="dor-end"><ol>' + O.done.map(function (k, i) { return '<li>' + (i ? '<span aria-hidden="true">→</span>' : '') + esc(R.label(k)) + '</li>'; }).join('') + '</ol><button type="button" class="du-big du-out" data-act="out" data-say="밖으로 나가요">밖으로 나가요 ' + c.ARROW + '</button></div>';
      c.setSay(t + ' ' + O.done.map(function (k) { return R.label(k); }).join(', ') + '.'); c.speak(t + ' 이제 밖으로 나가요.'); c.chime();
      c.focus('.du-out');
    }
    drawChar(); turn();
  }

  global.JMDressOrder = { KIND: KIND, RANK: RANK, NEED: NEED, LV: LV, HOW: HOW, howOf: howOf, kindOf: kindOf, stepsFor: stepsFor, missing: missing, nextOf: nextOf, choicesFor: choicesFor, why: why, render: render };
})(window);
