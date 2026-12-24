/*
 * cal-steps.js — 정문학교 「달력 활동」 8단계 (씨앗 · 새싹 · 풀잎 · 나무) · window.JMCalSteps
 * ------------------------------------------------------------------------------------------
 *   JMCalSteps.enabled()  정문(JMSchool.isDefault)에서만 true. 다른 학교와 학교 정보가 없는 화면은 예전 3수준(js/cal-level.js) 그대로예요.
 *   JMCalSteps.open(container, { level:1~8, date, speak, chime, onClose })  — cal-level.js 의 open 이 정문이면 이쪽으로 넘겨요.
 * 틀(뒤로 · 단계 바꾸기 · 앞/다음 단계 · 선생님 설정)은 공통 틀 js/level-kit.js, 가운데 놀이만 이 파일이 그려요. 계산은 js/cal-steps-logic.js.
 * 보기 수(이 기기에 기억): 1장 = 처음부터 반짝 · 2장 = 5초 기다렸다 반짝 · 3장 = 다시 눌러야 할 때만 반짝. 점수나 틀림 표시는 없어요.
 * 일정은 상황판이 이미 받는 달력 자료(JMCalData)만 써요. 새 인터넷 요청은 없어요.
 */
(function (global) {
  'use strict';
  var Q = global.JMCalLevelLogic, L = global.JMCalStepsLogic, D = Q.DAYS, HELP_MS = 5000, INFO_MS = 1500;
  var S = null, KIT = null, INST = null, RUN = null;

  function B() { return global.JMBoard || {}; }
  function V(u) { return B().V ? B().V(u) : u; }
  function art() { return global.JMCalArt || {}; }
  function esc(s) { return global.JMUtil.esc(s); }
  function calm() { try { return global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function enabled() { return !!(global.JMSchool && global.JMSchool.isDefault && global.JMLevelKit); }

  // ───────── 저장(jm.level.calact) ─────────
  function kl() { return global.JMLevelKit.logic; }
  function load() { return L.migrate(kl().loadRec(L.KIT_ID, global.localStorage)); }
  function save(patch) { var r = load(); for (var k in patch) r[k] = patch[k]; kl().saveRec(L.KIT_ID, r, global.localStorage); return r; }
  function current() { return L.clampStep(load().level); }

  // ───────── 그림 ─────────
  var BED = '<svg class="cst-pic" viewBox="0 0 100 80" aria-hidden="true"><path d="M8 12v60M92 44v28" stroke="#7A4E2A" stroke-width="8" stroke-linecap="round"/><rect x="8" y="42" width="84" height="20" rx="8" fill="#5B8DEF"/><rect x="14" y="30" width="26" height="16" rx="8" fill="#FFF" stroke="#C9D3E6" stroke-width="3"/><circle cx="32" cy="29" r="10" fill="#FFD9B8"/><path d="M62 12h14l-14 14h14" fill="none" stroke="#7A5BB0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function img(path) { return '<img class="cst-pic" src="' + esc(V('img/' + path + '.png')) + '" alt="">'; }
  function wdPic(i) { return art().wdPic ? '<span class="cst-pic" aria-hidden="true">' + art().wdPic(i, 100) + '</span>' : ''; }
  function eventPic(t) {
    if (t.type === 'sat') return img('subjects/home'); if (t.type === 'mon') return img('subjects/study');
    var I = art().ICONS; return I ? '<span class="cst-pic" aria-hidden="true">' + (I[t.type] || I.event) + '</span>' : img('places/outing');
  }
  var STAR = '<svg class="cst-pic" viewBox="0 0 100 80" aria-hidden="true"><rect x="4" y="4" width="92" height="72" rx="14" fill="#33427F"/><path d="m50 12 8 17 19 2-14 13 4 19-17-9-17 9 4-19-14-13 19-2Z" fill="#FFE27A"/><circle cx="18" cy="22" r="3" fill="#FFF"/><circle cx="84" cy="60" r="3" fill="#FFF"/></svg>';
  // 낮과 밤에 하는 일: [그림(img 폴더 안 이름이나 svg), 말, 밤이면 1]
  var DAYNIGHT = [['subjects/after', '학교에 가요'], ['subjects/pe', '운동해요'], ['subjects/lunch', '급식을 먹어요'], [BED, '잠을 자요', 1], [STAR, '별을 봐요', 1]];
  var PLAN = [['places/gym', '체육'], ['subjects/art', '그림'], ['places/music_room', '음악'], ['places/outing', '나들이']];
  var WEEK_BG = ['#FBD0CC', '#FFF0A8', '#FFD2BD', '#C9ECFA', '#CFEEC5', '#FFE39A', '#CFE2FB'];
  var SKY = [
    ['아침', '#FFE0B0', '#2B2A33', '<circle cx="50" cy="92" r="26" fill="#FF9F43"/><path d="M0 100Q50 74 100 100V150H0Z" fill="#8FCE74"/>'],
    ['점심', '#AEE4FB', '#2B2A33', '<circle cx="50" cy="56" r="18" fill="#FFC93C"/><path d="M0 100Q50 84 100 100V150H0Z" fill="#6CC05A"/>'],
    ['밤', '#33427F', '#FFFFFF', '<path d="M54 36a19 19 0 1 0 16 29 16 16 0 0 1-16-29Z" fill="#FFE27A"/><path d="M0 100Q50 84 100 100V150H0Z" fill="#23325F"/><circle cx="24" cy="48" r="2" fill="#FFF"/><circle cx="84" cy="44" r="2" fill="#FFF"/>']
  ];

  // ───────── 한 번 하기(run): 단계를 옮기거나 닫으면 dead 가 되고, 기다리던 일은 다시 이어지지 않아요 ─────────
  // cx = { id, steps, load, save, goTo, again, day } 활동마다 다른 것(시간표 활동 js/tt-steps.js 도 이 틀을 같이 써요)
  var CX = { id: L.KIT_ID, steps: L.STEPS, load: load, save: save, goTo: function (n) { if (INST) INST.goTo(n); }, again: function () { S.round++; }, day: function () { return Q.ymd(S.today).replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'); } };
  function Run(host, step, cx) {
    var r = this; r.cx = cx || CX; r.dead = false; r.step = step; r.miss = 0; r.helped = false; r.n = L.clampCards(r.cx.load().cards); r.timers = [];
    host.innerHTML = '<div class="cst"><div class="cst-top"><img class="cst-face" src="' + esc(V('img/mascot/mascot_idle.png')) + '" alt=""><p class="cst-ask" aria-live="polite"></p>' +
      (r.cx.steps[step - 1].free ? '' : '<div class="cst-n" role="group" aria-label="보기 수"><span>보기</span>' + [1, 2, 3].map(function (n) { return '<button type="button" data-n="' + n + '" aria-pressed="' + (n === r.n) + '" aria-label="보기 ' + n + '장">' + n + '</button>'; }).join('') + '</div>') +
      '</div><div class="cst-area"></div><div class="cst-tray"></div><div class="cst-night" aria-hidden="true">잘 자요</div></div>';
    r.root = host.firstChild; r.area = r.$('.cst-area'); r.tray = r.$('.cst-tray');
    r.all('.cst-n button').forEach(function (b) { b.onclick = function () { r.cx.save({ cards: +b.dataset.n }); r.cx.goTo(step); }; });
  }
  Run.prototype = {
    $: function (s) { return this.root.querySelector(s); },
    all: function (s) { return Array.prototype.slice.call(this.root.querySelectorAll(s)); },
    live: function (p) { var r = this; return new Promise(function (ok) { p.then(function (v) { if (!r.dead) ok(v); }); }); },
    after: function (ms, fn) { var r = this; r.timers.push(setTimeout(function () { if (!r.dead) fn(); }, ms)); },
    wait: function (ms) { var r = this; return new Promise(function (ok) { r.after(calm() ? 60 : ms, ok); }); },
    stop: function () { this.dead = true; this.timers.forEach(clearTimeout); },
    ask: function (text, say) { this.$('.cst-ask').textContent = text; speak(say || text); },
    tap: function (el) { var r = this; return r.live(new Promise(function (ok) { el.addEventListener('click', ok, { once: true }); })); },
    anim: function (el, frames, opt) { return calm() || !el.animate ? Promise.resolve() : this.live(el.animate(frames, opt).finished.catch(function () {})); },
    nope: function (el) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); },
    glow: function (el) { this.helped = true; el.classList.add('hint'); },
    /** 보기 수에 맞춘 반짝 도움: 1장은 바로, 2장은 5초 뒤 */
    help: function (fn) { var r = this; if (r.n === 1) { r.helped = true; fn(); } else if (r.n === 2) r.after(HELP_MS, function () { r.helped = true; fn(); }); },
    /** 카드가 자리로 날아가요 */
    fly: function (from, to) {
      if (calm() || !from.animate) return Promise.resolve();
      var a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), c = from.cloneNode(true), st = c.style; c.classList.remove('hint');
      c.removeAttribute('data-id'); c.setAttribute('aria-hidden', 'true');
      st.position = 'fixed'; st.left = a.left + 'px'; st.top = a.top + 'px'; st.width = a.width + 'px'; st.height = a.height + 'px'; st.zIndex = 9; st.margin = 0; st.pointerEvents = 'none';
      this.root.appendChild(c); from.style.visibility = 'hidden';
      var x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
      return this.anim(c, [{ transform: 'none' }, { transform: 'translate(' + x / 2 + 'px,' + (y / 2 - 50) + 'px) scale(1.08)' }, { transform: 'translate(' + x + 'px,' + y + 'px) scale(.8)' }], { duration: 520, easing: 'ease-in-out' }).then(function () { c.remove(); });
    },
    /** 보기 카드 가운데 고르기. pool = [{id, html}], to() = 맞는 카드가 날아갈 자리 */
    pick: function (pool, ans, to) {
      var r = this, over = false;
      r.tray.innerHTML = L.choose(pool, ans, r.n).map(function (o) { return '<button type="button" class="cst-card" data-id="' + o.id + '">' + o.html + '</button>'; }).join('');
      var good = r.$('.cst-tray [data-id="' + ans + '"]');
      r.help(function () { if (!over && good.isConnected) good.classList.add('hint'); });
      return new Promise(function (ok) {
        r.all('.cst-tray .cst-card').forEach(function (b) {
          b.onclick = function () {
            if (over) return;
            if (b === good) { over = true; chime(); r.fly(b, to()).then(ok); return; }
            r.miss++; r.nope(b); r.glow(good); speak('다시 볼까요');
          };
        });
      });
    },
    /** 한 판 끝: 칭찬하고 「한 번 더 · 다음 단계」 */
    done: function (text) {
      var r = this, cx = r.cx, free = cx.steps[r.step - 1].free; r.ask(text); r.$('.cst-face').classList.add('pop');
      var ind = !r.miss && !r.helped;
      if (!free) cx.save({ days: kl().addResult(cx.load(), ind, cx.day()).days });
      usage(ind || free ? 'lk-right' : 'lk-assist', cx.id + '-L' + r.step);
      if (free) chime();
      r.tray.innerHTML = '<button type="button" class="cst-big" data-go="again">한 번 더</button>' + (r.step < cx.steps.length ? '<button type="button" class="cst-big next" data-go="next">다음 단계</button>' : '');
      r.all('[data-go]').forEach(function (b) { b.onclick = function () { if (b.dataset.go === 'again') cx.again(); cx.goTo(r.step + (b.dataset.go === 'next' ? 1 : 0)); }; });
    }
  };
  function speak(t) { if (!t || !t.trim()) return; try { if (S && S.opts.speak) S.opts.speak(t); else if (B().speak) B().speak(t); } catch (e) {} }
  function chime() { try { if (S && S.opts.chime) S.opts.chime(); else if (B().chime) B().chime(); } catch (e) {} }
  function usage(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }

  function bigNum(n, unit) { return '<span class="cst-num"><b>' + n + '</b>' + unit + '</span>'; }
  function wdCards() { return D.map(function (d, i) { return { id: i, html: '<b>' + d + '</b>요일' }; }); }

  // ───────── 8단계 ─────────
  var PLAY = {
    // 1 낮과 밤: 낮에 하는 일을 고르고, 해를 눌러 밤을 만들고, 달을 눌러 새 아침을 맞아요
    daynight: async function (r) {
      r.area.innerHTML = '<div class="cst-dn"><svg class="stars" viewBox="0 0 300 100" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><g fill="#FFF"><circle cx="24" cy="20" r="1.6"/><circle cx="68" cy="42" r="1.2"/><circle cx="104" cy="14" r="1.8"/><circle cx="196" cy="24" r="1.4"/><circle cx="238" cy="46" r="1.8"/><circle cx="280" cy="16" r="1.4"/></g></svg>' +
        '<button type="button" class="orb sun" aria-label="해" disabled><svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="#FFB020" stroke-width="7" stroke-linecap="round"><path d="M50 4v10M50 86v10M4 50h10M86 50h10M18 18l7 7M75 75l7 7M82 18l-7 7M25 75l-7 7"/></g><circle cx="50" cy="50" r="28" fill="#FFC93C"/></svg></button>' +
        '<button type="button" class="orb moon" aria-label="달" disabled><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M58 10a40 40 0 1 0 32 58 34 34 0 0 1-32-58Z" fill="#FFE27A"/></svg></button>' +
        '<svg class="hill" viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22Q80 0 160 18T300 12V60H0Z"/></svg><div class="did"></div></div>';
      var dn = r.$('.cst-dn'), did = r.$('.did'), face = function (d) { return (d[0].charAt(0) === '<' ? d[0] : img(d[0])) + d[1]; };
      var turn = async function (sel, ask) {
        var b = r.$(sel); r.tray.innerHTML = ''; r.ask(ask); b.disabled = false; b.classList.add('hint'); await r.tap(b); b.disabled = true; b.classList.remove('hint');
        did.innerHTML = ''; dn.classList.toggle('night'); await r.wait(2000);
      };
      var quiz = async function (night) {
        var same = DAYNIGHT.filter(function (d) { return !!d[2] === night; }), a = L.shuffle(same)[0], pool = [a].concat(DAYNIGHT.filter(function (d) { return !!d[2] !== night; })).map(function (d, i) { return { id: i, html: face(d) }; });
        r.ask((night ? '깜깜한 밤' : '환한 낮') + '이에요. ' + (night ? '밤' : '낮') + '에는 무엇을 할까요?');
        await r.pick(pool, 0, function () { return did; }); did.innerHTML = '<div class="cst-card pop">' + face(a) + '</div>'; r.tray.innerHTML = '';
        r.ask((night ? '밤' : '낮') + '에는 ' + a[1]); await r.wait(1600);
      };
      await quiz(false); await turn('.sun', '해를 눌러요. 해가 져요'); await quiz(true); await turn('.moon', '달을 눌러요. 아침이 와요');
      r.done('낮이 가고 밤이 가고, 새날이 왔어요');
    },
    // 2 아침 · 점심 · 밤: 하는 일을 알맞은 하늘에 놓아요
    daytime: async function (r) {
      var items = [[img('subjects/after'), '학교에 가요'], [img('subjects/lunch'), '급식을 먹어요'], [BED, '잠을 자요']];
      r.area.innerHTML = SKY.map(function (s) { return '<button type="button" class="cst-sky" style="background:' + s[1] + ';color:' + s[2] + '"><svg viewBox="0 0 100 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + s[3] + '</svg><span>' + s[0] + '</span></button>'; }).join('');
      var sky = r.all('.cst-sky');
      var place = function (i) {
        var over = false, open = L.choose([{ id: 0 }, { id: 1 }, { id: 2 }], i, r.n).map(function (o) { return o.id; });
        sky.forEach(function (b, x) { b.disabled = open.indexOf(x) < 0; b.classList.remove('hint'); });
        r.help(function () { if (!over) sky[i].classList.add('hint'); });
        return new Promise(function (ok) {
          sky.forEach(function (b, x) {
            b.onclick = function () {
              if (over) return;
              if (x !== i) { r.miss++; r.nope(b); r.glow(sky[i]); speak('다시 볼까요'); return; }
              over = true; chime(); b.classList.remove('hint'); r.fly(r.$('.cst-tray .cst-card'), b).then(function () { b.insertAdjacentHTML('beforeend', items[i][0]); r.tray.innerHTML = ''; ok(); });
            };
          });
        });
      };
      for (var i = 0; i < 3; i++) {
        r.tray.innerHTML = '<div class="cst-card">' + items[i][0] + items[i][1] + '</div>'; r.ask(items[i][1] + '. 언제일까요?');
        await place(i); await r.wait(500);
      }
      sky.forEach(function (b) { b.disabled = false; b.onclick = null; }); r.done('아침, 점심, 밤. 하루가 지나갔어요');
    },
    // 3 오늘은 며칠: 어제 종이를 뜯고 오늘 날짜와 요일을 붙여요
    today: async function (r) {
      var t = S.today, y = Q.addDays(t, -1), sheet = function (d, a, b) { return '<i>' + (d.getMonth() + 1) + '월</i><b>' + a + '</b><u>' + b + '</u>'; }, ask = '<span class="cst-q">?</span>';
      r.area.innerHTML = '<div class="cst-pad"><div class="cst-sheet now">' + sheet(t, ask, ask + '요일') + '</div><button type="button" class="cst-sheet old hint">' + sheet(y, y.getDate(), D[y.getDay()] + '요일') + '</button></div>';
      r.ask('어제 달력이에요. 눌러서 뜯어요');
      var old = r.$('.old'); await r.tap(old); old.classList.remove('hint');
      await r.anim(old, [{ transform: 'none' }, { transform: 'rotate(9deg) translateY(12px)' }, { transform: 'rotate(34deg) translate(190px,420px)', opacity: 0 }], { duration: 900, easing: 'ease-in' }); old.remove();
      r.ask('새날이 왔어요. 오늘은 며칠일까요?');
      await r.pick(L.dayPool(t).map(function (n) { return { id: n, html: bigNum(n, '일') }; }), t.getDate(), function () { return r.$('.now b'); });
      r.$('.now b').textContent = t.getDate(); r.$('.now b').classList.add('pop');
      r.ask('무슨 요일일까요?');
      await r.pick(wdCards(), t.getDay(), function () { return r.$('.now u'); });
      r.$('.now u').textContent = D[t.getDay()] + '요일'; r.done('오늘은 ' + Q.iy(Q.mdw(t)));
    },
    // 4 어제 · 오늘 · 내일: 기차 세 칸을 채우고, 하룻밤 자면 오늘이 어제가 돼요
    train3: async function (r) {
      var W = ['어제', '오늘', '내일'], C = ['#E4DCF1', '#FFD45C', '#C9ECFA'], on = [0, 0, 0], day = function (k) { return Q.addDays(S.today, k); };
      var draw = function (slept) {
        r.area.innerHTML = '<div class="cst-rail">' + W.map(function (w, i) { var d = day(i - 1 + slept); return '<div class="cst-car' + (i === 1 ? ' now' : '') + '" style="--c:' + C[i] + '">' + w + (on[i] ? '<b>' + d.getDate() + '일</b>' + D[d.getDay()] + '요일' + wdPic(d.getDay()) : '<b class="cst-q">?</b>') + '</div>'; }).join('') + '</div>';
      };
      var pool = [0, 1, 2].map(function (i) { var d = day(i - 1); return { id: i, html: bigNum(d.getDate(), '일') + '<small>' + D[d.getDay()] + '요일</small>' }; }), order = [1, 0, 2];
      for (var x = 0; x < 3; x++) {
        var i = order[x]; draw(0); r.ask(Q.eun(W[i]) + ' 어느 날일까요?');
        await r.pick(pool, i, function () { return r.all('.cst-car')[i]; }); on[i] = 1;
      }
      draw(0); r.ask('이제 하룻밤 자 볼까요?');
      r.tray.innerHTML = '<button type="button" class="cst-big night hint">하룻밤 자요</button>'; await r.tap(r.$('.cst-big')); r.tray.innerHTML = '';
      var night = r.anim(r.$('.cst-night'), [{ opacity: 0 }, { opacity: .96, offset: .35 }, { opacity: .96, offset: .65 }, { opacity: 0 }], { duration: 2600 });
      await r.wait(1300); draw(1); await night;
      r.done('자고 일어나니 ' + S.today.getDate() + '일이 어제가 됐어요');
    },
    // 5 일주일 기차: 빠진 요일 칸을 채워 일곱 칸을 이어요
    week: async function (r) {
      var days = L.weekDays(S.today), miss = L.missing(r.n), today = S.today.getDay();
      var draw = function () { r.area.innerHTML = '<div class="cst-rail wk">' + days.map(function (d, i) { return '<div class="cst-car' + (i === today ? ' now' : '') + '" style="--c:' + WEEK_BG[i] + '"><b' + (miss.indexOf(i) >= 0 ? ' class="cst-q">?' : '>' + D[i]) + '</b>' + d.getDate() + '일</div>'; }).join('') + '</div>'; };
      while (miss.length) {
        var i = miss[0]; draw(); r.ask(D[i - 1] + '요일 다음은 무슨 요일일까요?');
        await r.pick(wdCards(), i, function () { return r.all('.cst-car')[i]; }); miss.shift();
      }
      draw(); r.tray.innerHTML = ''; r.ask('일주일을 읽어요', D.map(function (d) { return d + '요일'; }).join(', '));
      for (var c = 0; c < 7; c++) { r.all('.cst-car')[c].classList.add('pop'); await r.wait(650); }
      r.done('일주일은 7일. 토요일 다음은 다시 일요일이에요');
    },
    // 6 한 달 달력: 진짜 달력에서 날짜를 찾아요. 헤매면 그 주가 파랗게 보여요
    month: async function (r) {
      var mi = L.monthInfo(S.today), t = L.monthTarget(S.today), h = '', i, over = false;
      for (i = 0; i < mi.first; i++) h += '<span></span>';
      for (i = 1; i <= mi.last; i++) { var w = (mi.first + i - 1) % 7; h += '<button type="button" data-d="' + i + '" class="w' + w + (i === S.today.getDate() ? ' today' : '') + '">' + i + '</button>'; }
      r.area.innerHTML = '<div class="cst-month"><h2>' + mi.month + '월</h2><div class="hd">' + D.map(function (d, x) { return '<span class="w' + x + '">' + d + '</span>'; }).join('') + '</div><div class="bd">' + h + '</div></div>';
      r.ask(mi.month + '월 ' + t + '일을 찾아 눌러요');
      var bs = r.all('.bd button'), row = function () { if (!over) bs.forEach(function (b) { b.classList.toggle('row', L.rowOf(mi, +b.dataset.d) === L.rowOf(mi, t)); }); };
      r.help(function () { row(); if (r.n === 1) bs[t - 1].classList.add('hint'); });
      await new Promise(function (ok) {
        bs.forEach(function (b) {
          b.onclick = function () {
            if (over) return;
            if (+b.dataset.d === t) { over = true; chime(); b.classList.remove('hint'); b.classList.add('hit', 'pop'); ok(); return; }
            r.miss++; r.helped = true; row(); r.nope(b); r.ask('여기는 ' + b.dataset.d + '일이에요. 파란 줄에서 ' + t + '일을 찾아요');
          };
        });
      });
      await r.wait(500); r.done(mi.month + '월 ' + t + '일은 ' + D[(mi.first + t - 1) % 7] + '요일이에요');
    },
    // 7 며칠 남았을까: 다가오는 학교 일정까지 한 칸씩 뛰며 세요
    count: async function (r) {
      await r.live(S.ready);   // 학사일정을 잠깐(최대 1.5초) 기다려요
      var g = L.countTarget(S.info, S.today, S.round), h = '', i;
      for (i = 0; i <= g.k; i++) { var d = Q.addDays(S.today, i); h += '<button type="button">' + (i ? D[d.getDay()] + '요일' : '오늘') + '<b>' + d.getDate() + '</b>' + (i === g.k ? eventPic(g) : '') + '</button>'; }
      r.area.innerHTML = '<div class="cst-hop">' + h + '<img class="cst-mu" src="' + esc(V('img/mascot/mascot_idle.png')) + '" alt=""></div>';
      var bs = r.all('.cst-hop button'), mu = r.$('.cst-mu');
      var to = function (n) { var b = bs[n]; mu.style.left = b.offsetLeft + b.offsetWidth / 2 + 'px'; mu.style.top = b.offsetTop + 'px'; b.classList.add('on'); };
      to(0); r.ask(g.name + '까지 몇 밤 남았을까요? 한 칸씩 뛰어요');
      for (i = 1; i <= g.k; i++) { bs[i].classList.add('hint'); await r.tap(bs[i]); bs[i].classList.remove('hint'); to(i); r.ask(i + '밤'); }
      await r.wait(700); r.ask(Q.eun(g.name) + ' 며칠 뒤일까요?');
      await r.pick(L.countPool(g.k).map(function (n) { return { id: n, html: bigNum(n, '일 뒤') }; }), g.k, function () { return bs[g.k]; });
      r.done(Q.eun(g.name) + ' ' + g.k + '일 뒤, ' + D[Q.parse(g.date).getDay()] + '요일이에요');
    },
    // 8 내가 세우는 계획: 다음 주에 하고 싶은 일을 요일에 붙여요(정답이 없어요)
    plan: async function (r) {
      await r.live(S.ready);
      var week = L.planWeek(S.info, S.today), put = {}, sel = 0, need = Math.min(2, week.filter(function (d) { return !d.off; }).length);
      var draw = function () {
        r.area.innerHTML = '<div class="cst-plan">' + week.map(function (d, i) { var p = put[i]; return '<button type="button" data-i="' + i + '"' + (d.off ? ' disabled' : '') + (p != null ? ' class="has"' : '') + '>' + D[d.wd] + '요일<span>' + d.date.getDate() + '일</span>' + (d.off ? '<small>' + esc(d.off) + '</small>' : p != null ? img(PLAN[p][0]) + PLAN[p][1] : '') + '</button>'; }).join('') + '</div>';
        r.tray.innerHTML = PLAN.map(function (p, i) { return '<button type="button" class="cst-card' + (i === sel ? ' sel' : '') + '" data-o="' + i + '" aria-pressed="' + (i === sel) + '">' + img(p[0]) + p[1] + '</button>'; }).join('') + (Object.keys(put).length >= need ? '<button type="button" class="cst-big" data-read>내 계획 읽기</button>' : '');
        var busy = false;
        r.all('.cst-plan button').forEach(function (b) {
          b.onclick = function () {
            var i = +b.dataset.i; if (busy) return; if (put[i] === sel) { delete put[i]; draw(); return; }
            busy = true; r.fly(r.$('[data-o="' + sel + '"]'), b).then(function () { put[i] = sel; draw(); r.ask(D[week[i].wd] + '요일에 ' + PLAN[sel][1] + '. 또 골라요'); });
          };
        });
        r.all('[data-o]').forEach(function (b) { b.onclick = function () { if (!busy) { sel = +b.dataset.o; draw(); speak(PLAN[sel][1]); } }; });
        var read = r.$('[data-read]'); if (read) read.onclick = function () { if (!busy) { r.all('.cst-plan button').forEach(function (b) { b.onclick = null; }); r.done('다음 주에 ' + Object.keys(put).map(function (i) { return Q.eun(D[week[i].wd] + '요일') + ' ' + PLAN[put[i]][1]; }).join(', ')); } };
      };
      draw(); r.ask('하고 싶은 일을 고르고 요일을 눌러요');
    }
  };

  // ───────── 공통 틀에 얹기 ─────────
  function start(host, step) { if (RUN) RUN.stop(); RUN = new Run(host, step); PLAY[L.STEPS[step - 1].id](RUN).catch(function (e) { console.warn('[달력 활동]', e); }); }
  function spec() {
    return {
      id: L.KIT_ID, name: '달력 활동', rememberPick: true, pickLabel: '단계 바꾸기', demo: false,   // 시범 대신 놀이 안에서 반짝 도움을 줘요
      levels: L.STEPS.map(function (s) { return { id: s.id, name: s.name, icon: L.groupOf(s.n).icon }; }),
      today: function () { return { date: kl().ymd(S.today), dateText: '오늘 ' + Q.mdw(S.today) }; },
      stimulus: function (step) { return step === 3 ? { text: '오늘은 며칠', say: '오늘은 며칠일까요?' } : { text: '오늘 ' + Q.mdw(S.today), say: '오늘은 ' + Q.iy(Q.mdw(S.today)) }; },   // 3단계는 답이 위에 보이지 않게
      buildQuestion: function () { return { options: [], prompt: ' ' }; },   // 문제 말은 놀이가 직접 해요
      onStage: function (el, q, st) { start(el, st.level); },
      speak: speak, chime: chime,
      onClose: function () { if (RUN) RUN.stop(); RUN = null; var f = S && S.opts.onClose; if (f) { try { f(); } catch (e) {} } }
    };
  }
  function open(container, options) {
    options = options || {}; if (!global.JMLevelKit) return null;
    var d = options.date || new Date(), today = new Date(d.getFullYear(), d.getMonth(), d.getDate()), want = L.clampStep(options.level);
    var rec = save(want ? { level: want } : {}), first = !L.clampStep(rec.level);
    if (INST && INST.root && INST.root.parentNode) INST.close();
    var mine = S = { today: today, info: null, opts: options, round: 0, ready: null }, C = global.JMCalData;
    var got = Promise.resolve().then(function () { return C && C.load ? C.load(today) : null; }).then(function (info) { mine.info = info; }, function () {});
    mine.ready = Promise.race([got, new Promise(function (ok) { setTimeout(ok, INFO_MS); })]);
    if (!KIT) KIT = global.JMLevelKit.create(spec());
    INST = KIT.open(null, {}); INST.root.classList.add('cst-root');
    if (first) { var p = INST.root.querySelector('[data-a="pick"]'); if (p) p.click(); }   // 처음에는 큰 단추로 단계부터 골라요
    return INST;
  }

  global.JMCalSteps = { enabled: enabled, open: open, Run: Run, GROUPS: L.GROUPS, STEPS: L.STEPS, current: current,
    /** 묶음 단추(달력 창): 시작할 단계를 기억해 두어요 */
    chooseGroup: function (g) { var n = L.stepForGroup(g, current()); if (n) save({ level: n }); return n; } };
})(window);
