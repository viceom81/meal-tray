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

  // 멜로디 맛보기(저작권이 끝난 곡만). [MIDI 음, 박] — 0 은 쉼표
  var MEL = {
    twinkle: { q: 0.42, n: [[60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2], [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2]] },
    eine: { q: 0.4, n: [[67, 1], [0, .5], [62, .5], [67, 1], [0, .5], [62, .5], [67, .5], [62, .5], [67, .5], [71, .5], [74, 2], [72, 1], [0, .5], [69, .5], [72, 1], [0, .5], [69, .5], [72, .5], [69, .5], [66, .5], [69, .5], [62, 2]] },
    jingle: { q: 0.34, n: [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, .5], [64, 4]] }
  };
  var melTimers = [];
  function soundOn() { var p = prefs(); return !(p.master === false || p.chime === false); }
  function stopMel() { melTimers.forEach(clearTimeout); melTimers = []; }
  function playMel(key, onNote, onEnd) {
    var m = MEL[key]; stopMel(); if (!m) return 0;
    var t = 0;
    m.n.forEach(function (x, i) {
      var d = x[1] * m.q;
      if (x[0]) melTimers.push(setTimeout(function () { tone([440 * Math.pow(2, (x[0] - 69) / 12)], Math.max(0.16, d * 0.95)); if (onNote) onNote(i, x[0]); }, t * 1000));
      t += d;
    });
    melTimers.push(setTimeout(function () { if (onEnd) onEnd(); }, t * 1000 + 200));
    return t;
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
      var to = function () { return p.classList.contains('cb-l') && phase(now()).k === 'before' ? 'show' : 'seat'; };
      p.addEventListener('click', function () { open(to()); });
      p.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(to()); } });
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
  // ───── 음악회 소개(학교 안내 PPT를 그림으로) ─────
  var slideAt = 0, slideAuto = 0;
  function vq() { return global.APP_V ? '?v=' + encodeURIComponent(global.APP_V) : ''; }
  function slideHtml(x) {
    if (x.players) return '<div class="cbsl-pl"><h4>오늘의 연주자를 소개해요</h4><div class="cbsl-pls">' + (C.players || []).map(function (p) {
      return '<div class="cbsl-p ' + p[0] + '">' + instImg(p[0], p[1]) + '<span class="cb-badge seat">' + esc(p[1]) + '</span><b>' + esc(p[2]) + '</b></div>';
    }).join('') + '</div><p>바이올린 2명, 비올라 1명, 첼로 1명이 함께 연주해요.</p></div>';
    return '<img src="img/concert/slides/' + (+x.img) + '.webp' + vq() + '" alt="' + esc(x.alt || '') + '" draggable="false">';
  }
  function showTab() {
    var L = C.slides || [];
    if (slideAt >= L.length) slideAt = 0;
    return '<div class="cbsl"><button type="button" class="cbsl-nav prev" aria-label="앞 장">◀</button>' +
      '<div class="cbsl-stage" aria-live="polite">' + L.map(function (x, i) { return '<div class="cbsl-pg' + (i === slideAt ? ' on' : '') + '" aria-hidden="' + (i !== slideAt) + '">' + slideHtml(x) + '</div>'; }).join('') + '</div>' +
      '<button type="button" class="cbsl-nav next" aria-label="다음 장">▶</button></div>' +
      '<div class="cbsl-bar"><div class="cbsl-dots">' + L.map(function (x, i) { return '<button type="button" data-i="' + i + '" aria-label="' + (i + 1) + '번째 장"' + (i === slideAt ? ' aria-current="true"' : '') + '></button>'; }).join('') + '</div>' +
      '<span class="cbsl-n">' + (slideAt + 1) + ' / ' + L.length + '</span>' +
      '<button type="button" class="cbsl-auto" aria-pressed="' + !!slideAuto + '">' + (slideAuto ? '⏸ 멈추기' : '▶ 저절로 넘기기') + '</button>' +
      '<button type="button" class="cb-gosongs">🎵 연주곡 놀이 하러 가기</button></div>';
  }

  // ───── 연주곡 놀이(연주 차례대로 듣고·따라 하고·느낌 고르기) ─────
  var SKEY = 'jm-weather.concert.songs', songAt = 0, songView = 'song', quiz = null;
  var FEEL = [['😄', '신나요'], ['🥰', '포근해요'], ['💪', '씩씩해요'], ['🤩', '신기해요']];
  var THEME = ['호두까기 인형과 함께', '지브리 이야기와 함께', '크리스마스와 함께'];
  function songs() { return C.songs || []; }
  function feels() { try { var o = JSON.parse(localStorage.getItem(SKEY) || '{}'); return o.id === C.id && o.f ? o.f : {}; } catch (e) { return {}; } }
  function saveFeel(no, i) { var f = feels(); if (f[no] === i) delete f[no]; else f[no] = i; try { localStorage.setItem(SKEY, JSON.stringify({ id: C.id, f: f })); } catch (e) {} }
  function songImg(no, cls) { return '<img class="' + (cls || 'cbz-ic') + '" src="img/concert/songs/' + (+no) + '.png' + vq() + '" alt="" draggable="false">'; }
  function train() {
    var f = feels();
    return '<div class="cbz-train" role="list" aria-label="연주 차례">' + songs().map(function (x, i) {
      return (i && x.t !== songs()[i - 1].t ? '<i class="cbz-gap" aria-hidden="true"></i>' : '') +
        '<button type="button" role="listitem" class="cbz-car t' + x.t + (i === songAt && songView === 'song' ? ' on' : '') + '" data-i="' + i + '" aria-label="' + x.no + '번 ' + esc(x.name) + '">' +
        songImg(x.no) + '<span class="cbz-no">' + (x.no === 11 ? '앵콜' : x.no) + '</span>' + (f[x.no] != null ? '<span class="cbz-st" aria-hidden="true">' + FEEL[f[x.no]][0] + '</span>' : '') + '</button>';
    }).join('') + '<button type="button" class="cbz-car quiz' + (songView === 'quiz' ? ' on' : '') + '" data-quiz="1" aria-label="소리 맞히기 놀이"><span class="cbz-qi">🎧</span><span class="cbz-no">놀이</span></button></div>';
  }
  function songCard() {
    var x = songs()[songAt]; if (!x) return '';
    var f = feels(), y = x.yt || {}, nf = Object.keys(f).length, has = okVid(y.id);
    return '<div class="cbz-main t' + x.t + '">' +
      '<div class="cbz-card"><div class="cbz-big">' + songImg(x.no, 'cbz-bigic') + '<span class="cbz-num">' + (x.no === 11 ? '앵콜' : x.no + '번째 곡') + '</span></div>' +
      '<span class="cbz-theme">' + esc(THEME[x.t] || '') + '</span><h3>' + esc(x.name) + '</h3><p class="cbz-by">' + esc(x.by) + (x.no === 11 ? '' : ' 작곡') + '</p><p class="cbz-desc">' + esc(x.desc) + '</p>' +
      (x.mel ? '<button type="button" class="cbz-mel" data-mel="' + esc(x.mel) + '">🎹 멜로디 맛보기</button>' : '') + '</div>' +
      '<div class="cbz-right"><div class="cbz-listen">' + (has ? '<div class="cbz-vid" data-id="' + y.id + '"><button type="button" class="cbz-play" aria-label="' + esc(x.name) + ' 조금 들어 보기">' +
        '<span class="cbz-thumb"><img src="https://i.ytimg.com/vi/' + y.id + '/hqdefault.jpg" alt="" loading="lazy" onerror="this.style.display=\'none\'"><i aria-hidden="true">▶</i></span>' +
        '<span class="cbz-ptxt">▶ 조금 들어 보기<em>진짜 연주 · 약 ' + Math.max(10, (y.e || 45) - (y.s || 0)) + '초</em></span></button></div>' +
        '<p class="cbz-src">연주: ' + esc(y.by || '') + ' · <a href="https://www.youtube.com/watch?v=' + y.id + (y.s ? '&t=' + (+y.s) : '') + '" target="_blank" rel="noopener noreferrer">유튜브에서 끝까지 듣기 ↗</a></p>' : '<p class="cbz-src">이 곡은 내일 강당에서 처음 만나요!</p>') + '</div>' +
      '<div class="cbz-move"><span class="cbz-mv" aria-hidden="true">' + esc((x.move || [])[0] || '🎵') + '</span><div><b>몸으로 따라 해요</b><p>' + esc((x.move || [])[1] || '') + '</p></div></div>' +
      '<div class="cbz-feel"><b>이 음악은 어떤 느낌이에요?</b><div>' + FEEL.map(function (q, i) { return '<button type="button" class="cbz-f' + (f[x.no] === i ? ' on' : '') + '" data-f="' + i + '" aria-pressed="' + (f[x.no] === i) + '"><span>' + q[0] + '</span>' + q[1] + '</button>'; }).join('') + '</div></div></div></div>' +
      '<div class="cbz-foot"><button type="button" class="cbz-step" data-d="-1"' + (songAt ? '' : ' disabled') + '>◀ 앞 곡</button>' +
      '<span class="cbz-count' + (nf >= songs().length ? ' all' : '') + '" aria-live="polite">' + (nf >= songs().length ? '⭐ 모든 곡에 느낌 스티커를 붙였어요! 내일 진짜 연주를 기대해요 ⭐' : '느낌 스티커 ' + nf + ' / ' + songs().length) + '</span>' +
      '<button type="button" class="cbz-step" data-d="1">' + (songAt < songs().length - 1 ? '다음 곡 ▶' : '🎧 소리 맞히기 ▶') + '</button></div>';
  }
  function quizPool() { return songs().filter(function (x) { return x.mel && MEL[x.mel]; }); }
  function newQuiz(keepScore) {
    var pool = quizPool(), last = quiz && quiz.ans;
    var c = pool.filter(function (x) { return x.no !== last; }); if (!c.length) c = pool;
    quiz = { ans: c[Math.floor(Math.random() * c.length)].no, score: keepScore && quiz ? quiz.score : 0, tried: [], done: false };
  }
  function quizCard() {
    if (!quiz) newQuiz();
    var pool = quizPool();
    return '<div class="cbz-quiz"><h3>🎧 소리 맞히기 놀이</h3><p class="cbz-qlead">멜로디를 잘 듣고, 어떤 곡인지 그림을 눌러 보세요!</p>' +
      '<button type="button" class="cbz-qplay">🔊 멜로디 듣기</button><div class="cbz-qnotes" aria-hidden="true">' + '♪♫♪♬♪♫'.split('').map(function (c) { return '<i>' + c + '</i>'; }).join('') + '</div>' +
      '<div class="cbz-qopts">' + pool.map(function (x) {
        var st = quiz.done && x.no === quiz.ans ? ' ok' : quiz.tried.indexOf(x.no) >= 0 ? ' no' : '';
        return '<button type="button" class="cbz-qo' + st + '" data-no="' + x.no + '"' + (quiz.done ? ' disabled' : '') + '>' + songImg(x.no, 'cbz-qic') + '<b>' + esc(x.name) + '</b></button>';
      }).join('') + '</div>' +
      '<div class="cbz-qmsg" aria-live="polite">' + (quiz.done ? '<span class="cbz-yay">🎉 딩동댕! 정답이에요</span> <button type="button" class="cbz-qnext">다음 문제 ▶</button>' : quiz.tried.length ? '다시 들어 볼까요? 🙂' : '') + '</div>' +
      '<p class="cbz-qscore">⭐ ' + quiz.score + '개</p>' + (soundOn() ? '' : '<p class="cbz-mute">설정에서 소리가 꺼져 있어요. 소리를 켜야 들을 수 있어요.</p>') + '</div>';
  }
  function songsTab() { return train() + (songView === 'quiz' ? quizCard() : songCard()); }

  var TABS = [['show', '📽 음악회 소개'], ['songs', '🎵 연주곡 놀이'], ['seat', '🪑 우리 반 자리'], ['inst', '🎻 악기 친구'], ['promise', '🤝 관람 약속']];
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
      stopMel(); clearInterval(slideAuto); if (t !== 'show') slideAuto = 0;
      body.innerHTML = t === 'inst' ? instTab() : t === 'promise' ? promiseTab() : t === 'show' ? showTab() : t === 'songs' ? songsTab() : seatTab();
      bindShow(); bindSongs();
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
    function bindShow() {
      var st = body.querySelector('.cbsl-stage'); if (!st) return;
      var n = (C.slides || []).length;
      var go = function (i) { slideAt = (i + n) % n; tone([784], 0.12); show('show'); };
      body.querySelector('.cbsl-nav.prev').addEventListener('click', function () { go(slideAt - 1); });
      body.querySelector('.cbsl-nav.next').addEventListener('click', function () { go(slideAt + 1); });
      body.querySelectorAll('.cbsl-dots button').forEach(function (b) { b.addEventListener('click', function () { go(+b.dataset.i); }); });
      st.addEventListener('click', function (e) { var r = st.getBoundingClientRect(); go(e.clientX < r.left + r.width / 3 ? slideAt - 1 : slideAt + 1); });
      body.querySelector('.cbsl-auto').addEventListener('click', function () { clearInterval(slideAuto); slideAuto = slideAuto ? 0 : 1; show('show'); });
      body.querySelector('.cb-gosongs').addEventListener('click', function () { songView = 'song'; selectTab('songs'); });
      if (slideAuto) slideAuto = setInterval(function () { if (!document.body.contains(st)) { clearInterval(slideAuto); slideAuto = 0; return; } slideAt = (slideAt + 1) % n; show('show'); }, 8000);
      body.querySelectorAll('.cbsl-p .cbi-ph').forEach(function (im) { im.addEventListener('error', function () { var d = document.createElement('span'); d.className = 'cbi-svg'; d.innerHTML = instSvg(im.dataset.k); im.replaceWith(d); }); });
      if (!slideAuto) log('btn', 'concert_slide_' + (slideAt + 1));
    }
    function bindSongs() {
      if (!body.querySelector('.cbz-train')) return;
      body.querySelectorAll('.cbz-car').forEach(function (b) { b.addEventListener('click', function () {
        if (b.dataset.quiz) { songView = 'quiz'; newQuiz(true); } else { songView = 'song'; songAt = +b.dataset.i; }
        tone([659], 0.12); show('songs');
      }); });
      var on = body.querySelector('.cbz-car.on'); if (on && on.scrollIntoView) try { on.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}
      body.querySelectorAll('.cbz-step').forEach(function (b) { b.addEventListener('click', function () {
        var i = songAt + +b.dataset.d;
        if (i >= songs().length) { songView = 'quiz'; newQuiz(true); } else songAt = Math.max(0, i);
        show('songs');
      }); });
      body.querySelectorAll('.cbz-f').forEach(function (b) { b.addEventListener('click', function () {
        var x = songs()[songAt]; saveFeel(x.no, +b.dataset.f);
        var all = Object.keys(feels()).length >= songs().length;
        tone(all ? [523, 659, 784, 1047] : [784, 988], 0.16); show('songs'); log('btn', 'concert_feel');
      }); });
      var mb = body.querySelector('.cbz-mel');
      if (mb) mb.addEventListener('click', function () {
        if (!soundOn()) { mb.textContent = '🔇 설정에서 소리를 켜 주세요'; return; }
        var big = body.querySelector('.cbz-big');
        mb.disabled = true; mb.textContent = '🎹 듣는 중…';
        playMel(mb.dataset.mel, function () { if (big && !reduce()) { big.classList.remove('hop'); void big.offsetWidth; big.classList.add('hop'); } },
          function () { mb.disabled = false; mb.textContent = '🎹 다시 듣기'; });
        log('btn', 'concert_melody');
      });
      var pv = body.querySelector('.cbz-play');
      if (pv) pv.addEventListener('click', function () {
        var card = pv.closest('.cbz-vid'), x = songs()[songAt], y = x.yt || {}; if (!okVid(y.id)) return;
        stopMel();
        var f = document.createElement('iframe');
        f.className = 'cbz-frame'; f.src = 'https://www.youtube-nocookie.com/embed/' + y.id + '?autoplay=1&rel=0&playsinline=1&start=' + (+y.s || 0) + (y.e ? '&end=' + (+y.e) : '');
        f.title = x.name + ' 연주 듣기'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
        card.classList.add('on'); pv.replaceWith(f);
        var mv = body.querySelector('.cbz-move'); if (mv) mv.classList.add('go');
        log('btn', 'concert_song_listen');
      });
      var qp = body.querySelector('.cbz-qplay');
      if (qp) {
        var qn = body.querySelector('.cbz-qnotes');
        qp.addEventListener('click', function () {
          if (!soundOn()) return;
          var a = songs().filter(function (x) { return x.no === quiz.ans; })[0]; if (!a) return;
          qp.disabled = true; qp.textContent = '🔊 듣는 중…'; if (qn) qn.classList.add('on');
          playMel(a.mel, null, function () { qp.disabled = false; qp.textContent = '🔊 한 번 더 듣기'; if (qn) qn.classList.remove('on'); });
        });
        body.querySelectorAll('.cbz-qo').forEach(function (b) { b.addEventListener('click', function () {
          var no = +b.dataset.no; stopMel();
          if (no === quiz.ans) { quiz.done = true; quiz.score += quiz.tried.length ? 1 : 2; tone([523, 659, 784, 1047], 0.15); }
          else { if (quiz.tried.indexOf(no) < 0) quiz.tried.push(no); tone([330, 262], 0.2); }
          show('songs'); log('btn', 'concert_quiz');
        }); });
        var nx = body.querySelector('.cbz-qnext'); if (nx) nx.addEventListener('click', function () { newQuiz(true); show('songs'); });
      }
    }
    function selectTab(t) { show(t); }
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
