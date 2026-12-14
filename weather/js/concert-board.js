/*
 * concert-board.js — 음악회 안내판 · 서울정문학교 상황판 (2026-12-14)
 * ------------------------------------------------------------------
 * config.js concertBoard 의 음악회를, 정한 기간(from~until)에만 현관 좌우 조명판 자리에 안내판 2장으로 걸어요.
 *   왼쪽 판: 음악회 이름·때·곳 + 지금 단계(강당 도착까지 남은 시간 → 강당으로 가요 → 연주 중 → 강당 사용 제한 → 고마워요). 음표가 천천히 떠올라요.
 *   오른쪽 판: 「우리 반 자리 찾기」. 판을 누르면 활동 창이 열려요.
 * 활동 창(탭 3개): ① 우리 반 자리(바뀐 강당 좌석표, 이 기기의 반이 있으면 그 칸에 깃발 · 없으면 눌러서 찾기)
 *   ② 악기 친구(실제 악기 사진을 누르면 소리 · 곡 목록 · 악기 소개 영상) ③ 관람 약속(4가지를 눌러 체크 → 다 하면 축하, 이 기기에만 저장 · 관람 예절 영상)
 *   영상은 config concertBoard.videos 의 유튜브 영상 번호(11자)만 — 누르면 그 자리에서 youtube-nocookie 로 재생, 「유튜브에서 열기」는 새 탭.
 *   + 선생님 안내(배치도 변경·도착 시각·강당 사용 제한).
 * until 이 지나면 저절로 사라져요. 오늘의 특별 안내판(today-board.js)이 같은 때 걸려 있으면 그쪽이 먼저예요(이 판은 숨어요).
 * 정문 전용: 정문이 아닌 학교(?school=…)에서는 아무것도 하지 않아요(js/school.js 가 enabled 를 꺼요).
 * 소리: 설정 메뉴 소리(모두 끄기·버튼 소리·음량)를 따라요. 첫 터치 전에는 무음.
 * 점검: ?concert=demo(기간 상관없이) · ?date=2026-12-15&time=09:25 · ?concert=demo&concertopen=seat|inst|promise
 * 사용 기록: jm-usage { popup:'concert_detail' }
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.concertBoard) || {};
  var Q = new URLSearchParams(location.search);
  var SPOT = { L: { x: 651, y: 799 }, R: { x: 1100, y: 799 }, w: 170, h: 116 }; // today-board.js 와 같은 조명판 자리(무대 좌표)
  var LEFT = ['초 1-1', '초 1-2', '초 3-1', '초 3-2', '초 5-1', '초 5-2', '중 1-1', '중 1-2', '중 1-3', '중 3-1', '중 3-2', '중 3-3', '고 2-1', '고 2-2', '전공 1-1', '전공 1-2'];
  var RIGHT = ['초 2-1', '초 2-2', '초 4-1', '초 4-2', '초 6-1', '초 6-2', '중 2-1', '중 2-2', '고 1-1', '고 1-2', '고 1-3', '고 3-1', '고 3-2', '고 3-3', '전공 2-1', '전공 2-2'];
  var PROMISES = [['🕘', '9시 20분까지', '강당에 도착해요'], ['🪑', '우리 반 자리에', '바르게 앉아요'], ['🤫', '연주할 때는', '조용히 들어요'], ['👏', '곡이 끝나면', '박수를 쳐요']];
  var el = null, sig = '', timer = 0, pickCls = '';

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function now() { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); }
  function at(s) { var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : NaN; }
  function demo() { return Q.get('concert') === 'demo'; }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function reduce() { return !!(global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function T(k) { return at((C.times || {})[k]); }

  function on(d) {
    if (C.enabled === false) return false;
    if (global.JMSchool && !JMSchool.isDefault) return false;
    if (demo()) return true;
    var t = d.getTime();
    if (!(t >= at(C.from) && t < at(C.until))) return false;
    try { if (global.JMTodayBoard && JMTodayBoard.active()) return false; } catch (e) {}
    return true;
  }
  function left(ms) {
    var m = Math.max(0, Math.ceil(ms / 60000)), h = Math.floor(m / 60), mm = m % 60;
    return h ? h + '시간' + (mm ? ' ' + mm + '분' : '') : mm + '분';
  }
  // 지금 단계 → { k, badge, line, glow }
  function phase(d) {
    var t = d.getTime(), arrive = T('arrive'), start = T('start'), end = T('end'), free = T('hallFree');
    var sameDay = d.toDateString() === new Date(arrive).toDateString();
    if (t < arrive) return { k: 'before', badge: sameDay ? '오늘' : '내일', line: sameDay ? '강당 도착까지 ' + left(arrive - t) : '내일 아침 9시 20분까지 강당에' };
    if (t < start) return { k: 'go', badge: '지금', line: '4층 강당으로 가요!', glow: true };
    if (t < end) return { k: 'live', badge: '연주 중', line: '♪ 조용히 들어요' };
    if (t < free) return { k: 'after', badge: '끝났어요', line: '강당은 오후 1시까지 사용 못 해요' };
    return { k: 'thanks', badge: '고마워요', line: '박수 짝짝! 잘 들었어요' };
  }

  // ───── 소리(설정 메뉴 소리 값을 따라요) ─────
  var ctx = null;
  function prefs() { var o; try { o = JSON.parse(localStorage.getItem('jm-weather.soundPrefs') || 'null') || {}; } catch (e) { o = {}; } return global.JMCtl ? JMCtl.sound(o) : o; }
  function tone(freqs, dur) {
    var p = prefs(); if (p.master === false || p.chime === false) return;
    try { if (!ctx) ctx = new (global.AudioContext || global.webkitAudioContext)(); } catch (e) { return; }
    if (ctx.state === 'suspended') try { ctx.resume(); } catch (e) {}
    var v = p.volume == null || isNaN(+p.volume) ? 0.7 : Math.max(0, Math.min(1, +p.volume));
    freqs.forEach(function (f, i) {
      var t0 = ctx.currentTime + i * dur * 0.9, o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), vib = ctx.createOscillator(), vg = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = Math.min(3200, f * 5);
      vib.frequency.value = 5.5; vg.gain.value = f * 0.006; vib.connect(vg); vg.connect(o.frequency); // 현악기처럼 살짝 떨리게
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.09 * v, t0 + 0.08); g.gain.setValueAtTime(0.08 * v, t0 + dur * 0.7); g.gain.linearRampToValueAtTime(0, t0 + dur);
      o.connect(lp); lp.connect(g); g.connect(ctx.destination);
      o.start(t0); vib.start(t0); o.stop(t0 + dur + 0.05); vib.stop(t0 + dur + 0.05);
    });
  }

  // ───── 그림(악기) ─────
  function instSvg(kind) {
    var c = kind === 'cello' ? ['#8A4A1F', '#B8692E'] : kind === 'viola' ? ['#9A5524', '#C87A3A'] : ['#A8602A', '#D98C45'];
    return '<svg viewBox="0 0 60 120" aria-hidden="true"><defs><linearGradient id="cbg-' + kind + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[0] + '"/></linearGradient></defs>' +
      '<rect x="27" y="4" width="6" height="44" rx="2" fill="#2B2B2B"/><circle cx="30" cy="8" r="5" fill="#3A2A1C"/>' +
      '<path d="M30 40c-12 0-17 7-15 15 1 5-4 7-4 13 0 9 2 18 8 23 6 6 16 6 22 0 6-5 8-14 8-23 0-6-5-8-4-13 2-8-3-15-15-15z" fill="url(#cbg-' + kind + ')" stroke="#5A2E10" stroke-width="1.5"/>' +
      '<path d="M22 66q2 4 0 8M38 66q-2 4 0 8" fill="none" stroke="#3A1E0A" stroke-width="2" stroke-linecap="round"/>' +
      '<rect x="24" y="84" width="12" height="3" rx="1" fill="#2B2B2B"/><path d="M27 10v76M29 10v76M31 10v76M33 10v76" stroke="#EDE3CF" stroke-width=".6"/>' +
      (kind === 'cello' ? '<path d="M30 96v20" stroke="#555" stroke-width="2.5" stroke-linecap="round"/>' : '') + '</svg>';
  }

  // ───── 현관 안내판 ─────
  function boardHtml(ph) {
    return '<div class="cb-panel cb-l' + (ph.glow ? ' glow' : '') + '" role="button" tabindex="0" style="left:' + SPOT.L.x + 'px;top:' + SPOT.L.y + 'px;width:' + SPOT.w + 'px;height:' + SPOT.h + 'px" aria-label="' + esc(C.title + '. ' + C.when + ', ' + C.place + '. ' + ph.line + '. 누르면 자세한 안내') + '">' +
      '<span class="cb-notes" aria-hidden="true"><i>♪</i><i>♫</i><i>♪</i></span>' +
      '<div class="cb-face"><div class="cb-row"><span class="cb-badge ' + ph.k + '">' + esc(ph.badge) + '</span><span class="cb-sub">' + esc(C.subtitle || '') + '</span></div>' +
      '<b class="cb-title">' + esc(C.short || C.title) + '</b><span class="cb-when">' + esc(C.when) + ' · ' + esc(C.place) + '</span>' +
      '<span class="cb-line">' + esc(ph.line) + '</span></div></div>' +
      '<div class="cb-panel cb-r" role="button" tabindex="0" style="left:' + SPOT.R.x + 'px;top:' + SPOT.R.y + 'px;width:' + SPOT.w + 'px;height:' + SPOT.h + 'px" aria-label="우리 반 자리 찾기. 누르면 강당 좌석표">' +
      '<div class="cb-face"><div class="cb-row"><span class="cb-badge seat">좌석 바뀜</span></div><b class="cb-title s">우리 반 자리<br>찾기</b>' +
      '<span class="cb-mini" aria-hidden="true">' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<i class="r' + (i % 3) + '"></i>'; }).join('') + '<em></em></span><span class="cb-go">눌러 보세요 ▶</span></div></div>';
  }
  function update() {
    var d = now(), show = on(d), ph = show ? phase(d) : null;
    var s2 = show ? ph.k + '|' + ph.line : '';
    if (s2 === sig) return; sig = s2;
    var layer = $('sceneLayer'); if (!layer) return;
    if (!show) { if (el) { el.innerHTML = ''; el.hidden = true; } return; }
    if (!el) { el = document.createElement('div'); el.id = 'concertBoard'; layer.appendChild(el); }
    el.hidden = false; el.innerHTML = boardHtml(ph);
    el.querySelectorAll('.cb-panel').forEach(function (p) {
      p.addEventListener('click', function () { open('seat'); });
      p.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open('seat'); } });
    });
  }

  // ───── 활동 창 ─────
  function myCls() {
    try { var u = global.JMClassUser && JMClassUser.get(); if (u && u.cls) return JMClassUser.clsLabel(u.cls).replace(/^(초|중|고|전공)/, '$1 '); } catch (e) {}
    return '';
  }
  function seatWhere(cls) {
    var i = LEFT.indexOf(cls), side = '왼쪽';
    if (i < 0) { i = RIGHT.indexOf(cls); side = '오른쪽'; }
    return i < 0 ? '' : '무대를 보고 ' + side + ', 앞에서 ' + (i + 1) + '번째 줄이에요';
  }
  var KEY = 'jm-weather.concert';
  function promised() { try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o.id === C.id && Array.isArray(o.done) ? o.done : []; } catch (e) { return []; } }
  function savePromised(a) { try { localStorage.setItem(KEY, JSON.stringify({ id: C.id, done: a })); } catch (e) {} }

  function seatTab() {
    var mine = myCls(), target = pickCls || mine;
    var seat = function (c) {
      var k = c.charAt(0) === '초' ? 'e' : c.charAt(0) === '중' ? 'm' : c.charAt(0) === '고' ? 'h' : 'j';
      return '<button type="button" class="cbs ' + k + (c === target ? ' on' : '') + '" data-cls="' + esc(c) + '">' + (c === target ? '<span class="cbs-pin" aria-hidden="true">🚩</span>' : '') + esc(c) + '</button>';
    };
    var msg = target ? '<b>' + esc(target) + '</b> · ' + esc(seatWhere(target)) : '우리 반 칸을 눌러 보세요!';
    return '<div class="cb-seatwrap"><div class="cb-hall"><div class="cb-stage">무 대</div><div class="cb-cols"><div class="cb-col">' + LEFT.map(seat).join('') + '</div>' +
      '<div class="cb-aisle"><span>이동통로</span><i class="cb-walker" aria-hidden="true"></i></div><div class="cb-col">' + RIGHT.map(seat).join('') + '</div></div></div>' +
      '<div class="cb-side"><div class="cb-found' + (target ? ' yes' : '') + '" aria-live="polite">' + msg + '</div>' +
      (mine ? '' : '<p class="cb-hint">설정에서 우리 반을 고르면 자리에 깃발이 저절로 꽂혀요.</p>') +
      '<div class="cb-legend"><span class="e">초등</span><span class="m">중학</span><span class="h">고등</span><span class="j">전공과</span></div>' +
      '<section class="cb-teacher"><h4>선생님 안내</h4><ul>' + (C.teacher || []).map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul></section></div></div>';
  }
  // 실제 악기 사진(img/concert/*.png, 위키미디어 공용 · 출처는 img/concert/CREDITS.md). 못 불러오면 그림(instSvg)으로 바꿔요.
  function instImg(kind, name) {
    var v = global.APP_V ? '?v=' + encodeURIComponent(global.APP_V) : '';
    return '<img class="cbi-ph" src="img/concert/' + kind + '.png' + v + '" alt="' + esc(name) + ' 사진" draggable="false" data-k="' + kind + '">';
  }
  // 유튜브 영상 카드: 누르면 그 자리에서 재생(youtube-nocookie), 「유튜브에서 열기」는 새 탭
  function okVid(id) { return /^[A-Za-z0-9_-]{11}$/.test(String(id || '')); }
  function vidCards(list) {
    list = (list || []).filter(function (x) { return x && okVid(x.id); });
    if (!list.length) return '';
    return '<div class="cb-vids">' + list.map(function (x) {
      return '<div class="cbv" data-id="' + x.id + '"><button type="button" class="cbv-play" aria-label="' + esc(x.title) + ' 영상 보기">' +
        '<span class="cbv-thumb"><img src="https://i.ytimg.com/vi/' + x.id + '/hqdefault.jpg" alt="" loading="lazy" onerror="this.style.display=\'none\'"><i aria-hidden="true">▶</i></span>' +
        '<span class="cbv-txt"><b>' + esc(x.title) + '</b><em>' + esc(x.by || '') + (x.len ? ' · ' + esc(x.len) : '') + '</em></span></button>' +
        '<a class="cbv-yt" href="https://www.youtube.com/watch?v=' + x.id + '" target="_blank" rel="noopener noreferrer">유튜브에서 열기 ↗</a></div>';
    }).join('') + '</div>';
  }
  function bindVids(root) {
    root.querySelectorAll('.cbv-play').forEach(function (b) {
      b.addEventListener('click', function () {
        var card = b.closest('.cbv'), id = card && card.dataset.id; if (!okVid(id)) return;
        var f = document.createElement('iframe');
        f.className = 'cbv-frame'; f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1';
        f.title = b.getAttribute('aria-label') || '영상'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
        card.classList.add('on'); b.replaceWith(f);
        log('btn', 'concert_video');
      });
    });
    root.querySelectorAll('.cbi-ph').forEach(function (im) { im.addEventListener('error', function () { var k = im.dataset.k, d = document.createElement('span'); d.className = 'cbi-svg'; d.innerHTML = instSvg(k); im.replaceWith(d); }); });
  }
  function instTab() {
    var inst = [['violin', '바이올린', '2대 · 가장 작고 높은 소리', [784, 988, 1175]], ['viola', '비올라', '1대 · 조금 크고 부드러운 소리', [523, 659, 784]], ['cello', '첼로', '1대 · 가장 크고 낮은 소리', [196, 262, 330]]];
    var V = C.videos || {};
    return '<p class="cb-lead">악기 사진을 눌러 소리를 들어 보세요. 4명이 함께 연주하는 「현악 4중주」예요.</p>' +
      '<div class="cb-insts">' + inst.map(function (x) { return '<button type="button" class="cbi ' + x[0] + '" data-f="' + x[3].join(',') + '">' + instImg(x[0], x[1]) + '<b>' + x[1] + '</b><i>' + x[2] + '</i></button>'; }).join('') + '</div>' +
      '<div class="cb-row2"><div class="cb-prog">' + (C.program || []).map(function (g) {
        return '<section><h4>' + esc(g.theme) + '</h4><ol>' + g.songs.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></section>';
      }).join('') + '</div>' +
      (V.inst && V.inst.length ? '<div class="cb-vbox"><h4>📺 영상으로 악기 친구 만나기</h4>' + vidCards(V.inst) + '</div>' : '') + '</div>' +
      '<p class="cb-credit">사진: 위키미디어 공용 — 바이올린·비올라 Just plain Bill(퍼블릭 도메인), 첼로 Georg Feitscher(CC BY 3.0)</p>';
  }
  function promiseTab() {
    var done = promised(), all = done.length >= PROMISES.length;
    return '<p class="cb-lead">약속을 하나씩 눌러 보세요.</p><div class="cb-proms">' + PROMISES.map(function (p, i) {
      var ok = done.indexOf(i) >= 0;
      return '<button type="button" class="cbp' + (ok ? ' ok' : '') + '" data-i="' + i + '" aria-pressed="' + ok + '"><span class="cbp-ic">' + p[0] + '</span><b>' + esc(p[1]) + '</b><i>' + esc(p[2]) + '</i><span class="cbp-ck" aria-hidden="true">✓</span></button>';
    }).join('') + '</div><div class="cb-cheer' + (all ? ' on' : '') + '" aria-live="polite">' + (all ? '<span>⭐</span> 약속 완료! 멋진 관객이 될 준비가 되었어요 <span>⭐</span>' : '') + '</div>' +
      ((C.videos || {}).promise && C.videos.promise.length ? '<div class="cb-vbox wide"><h4>📺 영상으로 배우는 공연 관람 예절</h4>' + vidCards(C.videos.promise) + '</div>' : '');
  }
  var TABS = [['seat', '🪑 우리 반 자리'], ['inst', '🎻 악기 친구'], ['promise', '🤝 관람 약속']];
  function open(tab) {
    if (!global.JMBoard || !JMBoard.openModal) return;
    var ph = phase(now()), X = JMBoard.X || '✕';
    var html = '<div class="m-head"><span class="m-title">' + esc(C.title) + '</span><button type="button" class="m-x" data-close aria-label="닫기">' + X + '</button></div>' +
      '<div class="cbd' + (reduce() ? ' calm' : '') + '"><div class="cbd-hero"><span class="cbd-notes" aria-hidden="true"><i>♪</i><i>♫</i><i>♪</i><i>♬</i></span>' +
      '<div><span class="cb-badge ' + ph.k + '">' + esc(ph.badge) + '</span><h3>' + esc(C.subtitle) + ' <b>' + esc(C.short) + '</b></h3><p>' + esc(C.when) + ' · ' + esc(C.place) + '</p></div>' +
      '<div class="cbd-now">' + esc(ph.line) + '</div></div>' +
      '<div class="cbd-tabs" role="tablist">' + TABS.map(function (t) { return '<button type="button" role="tab" data-tab="' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="cbd-body"></div></div>';
    JMBoard.openModal(html, { name: 'concert', cls: 'cbd-box', label: C.title, width: 1180 });
    var box = $('modalBox'); if (!box) return;
    var body = box.querySelector('.cbd-body');
    function show(t) {
      tab = t;
      box.querySelectorAll('.cbd-tabs button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === t)); });
      body.innerHTML = t === 'inst' ? instTab() : t === 'promise' ? promiseTab() : seatTab();
      body.querySelectorAll('.cbs').forEach(function (b) { b.addEventListener('click', function () { pickCls = b.dataset.cls; tone([659, 880], 0.18); show('seat'); }); });
      body.querySelectorAll('.cbi').forEach(function (b) {
        b.addEventListener('click', function () {
          tone(b.dataset.f.split(',').map(Number), 0.38);
          b.classList.remove('play'); void b.offsetWidth; b.classList.add('play');
        });
      });
      bindVids(body);
      body.querySelectorAll('.cbp').forEach(function (b) {
        b.addEventListener('click', function () {
          var a = promised(), i = +b.dataset.i, k = a.indexOf(i);
          if (k >= 0) a.splice(k, 1); else { a.push(i); tone(a.length >= PROMISES.length ? [523, 659, 784, 1047] : [784], 0.2); }
          savePromised(a); show('promise');
        });
      });
    }
    box.querySelectorAll('.cbd-tabs button').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.tab); }); });
    show(tab || 'seat');
    log('popup', 'concert_detail');
  }

  global.JMConcertBoard = { update: function () { sig = ''; update(); }, open: open, phase: function () { return phase(now()); } };

  function start() {
    update(); clearInterval(timer); timer = setInterval(update, 15000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
    var o = Q.get('concertopen'); if (o && demo()) setTimeout(function () { open(o); }, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
