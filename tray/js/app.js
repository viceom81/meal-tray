/* 오늘의 급식판 차리기 — 화면·소리·입력. 사용 기록은 단계별 완료 횟수만 이 기기에 저장(서버 전송 없음). */
(function () {
  'use strict';
  var C = window.JMTrayCore, W = window.JMTrayWord, $ = function (s) { return document.querySelector(s); };
  var Q = new URLSearchParams(location.search);
  var MOCK = Q.has('mock') ? (Q.get('mock') || '') : null;
  var WEEKDAY = '일월화수목금토';
  var LS_LEVEL = 'jm-tray.level', LS_MUTE = 'jm-tray.muted', LS_STATS = 'jm-tray.stats', LS_CACHE = 'jm-tray.cache';
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 날짜(한국 시간) ----------
  function kstToday() {
    var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    return p.replace(/-/g, '');
  }
  var fixed = /^\d{4}-\d{2}-\d{2}$/.test(Q.get('date') || '') ? Q.get('date').replace(/-/g, '') : null;
  var todayOf = function () { return fixed || kstToday(); };
  function dayText(s) { var d = C.toDate(s); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WEEKDAY[d.getDay()] + '요일'; }

  // ---------- 상태 ----------
  var S = { today: todayOf(), ymd: todayOf(), follow: !fixed, level: 1, status: 'loading', day: null, offline: false,
    round: null, placed: {}, selected: null, wrong: 0, attempt: 0, finished: false, token: 0, traced: {},
    group: 'tray', act: W.parseAct(lsGet(W.ACT_KEY)) };   // group: 'tray' 차리기 · 'word' 낱말 만들기 · 'play' 칠판 놀이(board.js). act: 묶음마다 마지막에 한 활동
  // 단계 개편(2026-12): 옛 1→1, 옛 2(이름 보고)→3, 옛 3(기억, 삭제)→3, 옛 4→4. 저장 형식 표시는 jm-tray.levelv=2
  (function migrate() {
    if (lsGet('jm-tray.levelv') === '2') return;
    var old = parseInt(lsGet(LS_LEVEL), 10), m = { 1: 1, 2: 3, 3: 3, 4: 4 };
    if (m[old]) lsSet(LS_LEVEL, String(m[old])); lsSet('jm-tray.levelv', '2');
  })();
  var lv = parseInt(Q.get('level') || lsGet(LS_LEVEL), 10); S.level = C.LEVELS[lv] ? lv : 1;
  var foodCut = {}, allNames = [], schoolPhotos = null, schoolAlias = null;   // schoolPhotos: {한글이름: 사진주소} 학교 전용 사진(학교 프로필 trayPhotos, 배봉초) · schoolAlias: {그 학교 메뉴 이름: 정문 그림 이름} 사진 없는 비슷한 메뉴에 정문 그림 쓰기(data/baebong/photo-alias.json)
  // 사진 주소 찾기: 그 학교 전용 사진 → 없으면 공용(정문) 사진 목록. 이름은 한글만 남겨 맞춤
  // 순서: ① 그 학교 사진 ② 공용(정문) 그림 이름이 그대로 같음 ③ 학교 별칭표(비슷한 메뉴 → 정문 그림) — core.js resolvePhoto
  function photoOf(n) { return picUrl(C.resolvePhoto(n, foodCut, schoolPhotos, schoolAlias)); }
  function picUrl(u) { return u && window.JMPics ? JMPics.url(u) : u; }   // 그림 전용 저장소에 있으면 거기 주소로(../weather/js/pic-home.js)
  // 따라 쓰기 켬/끔(단계별, 기본은 3단계만 켬): localStorage 'jm-tray.trace'
  var traceMap = C.parseTrace(lsGet(C.TRACE_KEY));
  function traceOn() { return !!traceMap[S.level]; }

  // ---------- 소리(Web Audio, 첫 터치 전에는 소리 없음) ----------
  // 효과음은 상황판의 「버튼 소리(chime)」·「음량 0」과 무관하게 이 앱이 정한다(학생이 직접 하는 앱이라 기본은 켬).
  // 상황판에서 「모두 끄기(master)」를 껐을 때만 꺼진 채 시작하고, 화면에 「소리 꺼짐(상황판 설정)」으로 보이며 눌러서 켤 수 있다.
  // 소리 끄기는 이 창을 연 동안만 유지한다(sessionStorage) — 한 번 잘못 눌러 영영 무음이 되는 일이 없도록.
  function prefs() { try { return JSON.parse(localStorage.getItem('jm-weather.soundPrefs') || 'null') || {}; } catch (e) { return {}; } }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  var muted = ssGet(LS_MUTE) === '1';
  var override = ssGet('jm-tray.override') === '1';   // 상황판이 껐어도 이 앱에서는 켜기로 누름
  var boardOff = function () { return prefs().master === false && !override; };
  var actx = null, gestured = false;
  var DBG = { last: '-', kind: '-', count: 0, peak: 0, err: '', plays: [] };
  function soundOk() { return !muted && !boardOff(); }
  function voiceOk() { return !muted && !boardOff() && prefs().voice !== false && 'speechSynthesis' in window; }
  function volume() { var v = +prefs().volume; return (isNaN(v) || v <= 0) ? 0.8 : Math.min(1, v); }   // 0·미정의는 기본값(소리 켬/끔은 master 로만)
  function unlock() {   // 터치(iOS 는 pointerup·touchend·click 에서만 풀림)·키보드 어느 쪽에서든 만들고 깨운다
    gestured = true;
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { DBG.err = String(e); }
      if (actx) try { var b = actx.createBuffer(1, 1, 22050), src = actx.createBufferSource(); src.buffer = b; src.connect(actx.destination); src.start(0); } catch (e) {}   // iOS 깨우기용 무음
    }
    if (actx && actx.state !== 'running') try { actx.resume(); } catch (e) {}
    paintDbg();
  }
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function (n) { document.addEventListener(n, unlock, { passive: true, capture: true }); });
  function tone(freq, t0, dur, vol, type) {
    var o = actx.createOscillator(), g = actx.createGain(), lp = actx.createBiquadFilter();
    o.type = type || 'sine'; o.frequency.value = freq; lp.type = 'lowpass'; lp.frequency.value = 3200;
    var peak = Math.min(0.9, vol * volume()), t = actx.currentTime + t0;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.05);
    DBG.peak = Math.max(DBG.peak, peak);
  }
  function playKind(kind) {
    if (kind === 'ok') { tone(659, 0, 0.32, 0.4); tone(880, 0.09, 0.4, 0.36); tone(1319, 0.09, 0.3, 0.08, 'triangle'); }
    else if (kind === 'soft') { tone(392, 0, 0.35, 0.2, 'triangle'); tone(330, 0.16, 0.45, 0.18, 'triangle'); }
    else if (kind === 'pick') tone(740, 0, 0.12, 0.16);
    else if (kind === 'done') [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.11, 0.55, 0.26); });
    DBG.last = new Date().toLocaleTimeString('ko-KR'); DBG.kind = kind; DBG.count++; paintDbg();
  }
  function sfx(kind) {
    if (!gestured || !actx || !soundOk()) return;
    try {
      if (actx.state === 'running') playKind(kind);
      else actx.resume().then(function () { if (actx.state === 'running') playKind(kind); paintDbg(); }, function (e) { DBG.err = String(e); paintDbg(); });   // 드롭·애니메이션 뒤(제스처 밖)에도 깨워서 재생
    } catch (e) { DBG.err = String(e); }
  }
  var koVoice = null;
  function speak(text) {
    if (!voiceOk() || !gestured) return;
    try {
      var ss = window.speechSynthesis; ss.cancel();
      var u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.85;
      var vs = ss.getVoices(); koVoice = koVoice || vs.find(function (x) { return /^ko/i.test(x.lang); });
      if (koVoice) u.voice = koVoice;
      u.volume = volume();
      ss.speak(u);
    } catch (e) {}
  }
  function paintMute() {
    var b = $('#mute'), off = muted || boardOff();
    var label = muted ? '소리 꺼짐' : boardOff() ? '소리 꺼짐(상황판 설정)' : '소리 켜짐';
    b.setAttribute('aria-pressed', String(off)); b.setAttribute('aria-label', label + (off ? ', 누르면 켜요' : ', 누르면 꺼요'));
    $('#muteText').textContent = label;
    $('#muteIcon').innerHTML = off
      ? '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'
      : '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 9a4 4 0 010 6"/>';
    paintDbg();
  }
  $('#mute').addEventListener('click', function () {
    unlock();
    if (muted || boardOff()) { muted = false; ssSet(LS_MUTE, '0'); if (boardOff()) { override = true; ssSet('jm-tray.override', '1'); } paintMute(); sfx('ok'); }
    else { muted = true; ssSet(LS_MUTE, '1'); if (window.speechSynthesis) speechSynthesis.cancel(); paintMute(); }
  });
  // ?sounddebug: 화면 한쪽에 소리 상태(컨텍스트·설정·마지막 재생)와 시험 단추를 보인다
  var dbgEl = null;
  function paintDbg() {
    if (!Q.has('sounddebug')) return;
    if (!dbgEl) {
      dbgEl = document.createElement('div'); dbgEl.id = 'sdbg';
      dbgEl.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;background:#000d;color:#fff;font:13px/1.45 monospace;padding:8px 10px;border-radius:10px;max-width:46vw;pointer-events:auto;white-space:pre-wrap';
      document.body.appendChild(dbgEl);
      dbgEl.addEventListener('click', function (e) { var k = e.target.dataset && e.target.dataset.k; if (k) { unlock(); sfx(k); } });
    }
    var p = prefs();
    dbgEl.innerHTML = 'AudioContext: ' + (actx ? actx.state : '(없음, 첫 터치 전)') + ' sr=' + (actx ? actx.sampleRate : '-') + '\n제스처 받음: ' + gestured +
      '\nsoundPrefs: master=' + p.master + ' chime=' + p.chime + ' voice=' + p.voice + ' volume=' + p.volume + '\n앱 음소거=' + muted + ' 상황판꺼짐=' + boardOff() + ' → 효과음 ' + (soundOk() ? '켜짐' : '꺼짐') + ', 읽기 ' + (voiceOk() ? '켜짐' : '꺼짐') +
      '\n실제 음량(volume())=' + volume().toFixed(2) + ' 최대 gain=' + DBG.peak.toFixed(2) + '\n마지막 재생: ' + DBG.last + ' (' + DBG.kind + ') 횟수 ' + DBG.count + (DBG.err ? '\n오류: ' + DBG.err : '') +
      '\n<button data-k="ok">맞음</button> <button data-k="soft">틀림</button> <button data-k="done">완료</button> <button data-k="pick">고름</button>';
    window.__trayAudio = { ctx: actx, DBG: DBG };
  }

  // ---------- 사용 기록(단계·완료 횟수만) ----------
  // 통계 v1(옛 단계)은 새 번호로 옮긴다: 옛1→1, 옛2→3, 옛4→4. 옛3(기억 단계)은 삭제된 단계라 legacy 에만 남긴다.
  function stats() {
    try {
      var j = JSON.parse(lsGet(LS_STATS) || 'null');
      if (j && j.done) {
        if (j.v === 2) return j;
        var o = j.done, n = { v: 2, done: {}, legacy: { oldLevel3Memory: o[3] || 0 } };
        if (o[1]) n.done[1] = o[1]; if (o[2]) n.done[3] = o[2]; if (o[4]) n.done[4] = o[4];
        lsSet(LS_STATS, JSON.stringify(n)); return n;
      }
    } catch (e) {}
    return { v: 2, done: {} };
  }
  function bumpDone(level) { var s = stats(); s.v = 2; s.done[level] = (s.done[level] || 0) + 1; lsSet(LS_STATS, JSON.stringify(s)); }

  // ---------- 급식 불러오기(+오프라인 캐시) ----------
  var memory = {};   // ymd -> day|null (이번 방문 중 확인한 것)
  function cacheGet() { try { return JSON.parse(lsGet(LS_CACHE) || '{}') || {}; } catch (e) { return {}; } }
  function cachePut(day) {
    var c = cacheGet(); c[day.ymd] = day;
    Object.keys(c).sort().slice(0, Math.max(0, Object.keys(c).length - 30)).forEach(function (k) { delete c[k]; });
    lsSet(LS_CACHE, JSON.stringify(c));
  }
  async function fetchMeals(ymd, waitMs) {   // waitMs: 저장해 둔 급식이 있으면 짧게(3초) 기다렸다가 그걸 보여 줘요
    var ac = new AbortController(), t = setTimeout(function () { ac.abort(); }, waitMs || 7000);
    try {
      var url = C.NEIS + '&MLSV_FROM_YMD=' + C.addDays(ymd, -1) + '&MLSV_TO_YMD=' + C.addDays(ymd, 6);
      var r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error('http ' + r.status);
      var j = await r.json();
      var rows = (j.mealServiceDietInfo && j.mealServiceDietInfo[1] && j.mealServiceDietInfo[1].row) || [];
      var seen = {}; rows.forEach(function (x) { seen[x.MLSV_YMD] = 1; });
      Object.keys(seen).forEach(function (d) { var day = C.parseNeis(j, d); if (day) { memory[d] = day; cachePut(day); } });
      if (!(ymd in memory)) memory[ymd] = null;
      return true;
    } finally { clearTimeout(t); }
  }
  async function loadDay(ymd) {
    var token = ++S.token; S.ymd = ymd; S.offline = false; S.day = null;
    if (MOCK !== null) {
      S.day = C.mockDay(ymd, MOCK); S.status = MOCK === 'fail' ? 'error' : S.day ? 'ok' : C.isWeekend(ymd) ? 'weekend' : 'none';
      if (MOCK === 'fail') { var cd = cacheGet()[ymd]; if (cd) { S.day = cd; S.status = 'ok'; S.offline = true; } }
      return finishLoad();
    }
    if (C.isWeekend(ymd)) { S.status = 'weekend'; return finishLoad(); }
    if (!C.NEIS) { S.status = 'error'; return finishLoad(); }   // 학교 코드가 없으면 나이스를 부르지 않아요(정문 코드로 돌아가지 않음 · 신고는 학교 설정 점검이 이미 보냈어요)
    S.status = 'loading'; render();
    var ok = true;
    if (!(ymd in memory)) {
      var had = !!cacheGet()[ymd];
      try { await fetchMeals(ymd, had ? 3000 : 0); } catch (e) { ok = false; }
      if (!ok && !had && token === S.token) {   // 저장해 둔 것이 없으면 한 번 더 받아 봐요(학교 와이파이가 잠깐 끊긴 경우)
        await new Promise(function (r) { setTimeout(r, 1200); });
        if (token === S.token) { try { await fetchMeals(ymd, 5000); ok = true; } catch (e) { ok = false; } }
      }
    }
    if (token !== S.token) return;
    if (ymd in memory) { S.day = memory[ymd]; S.status = S.day ? 'ok' : 'none'; }
    else if (!ok) {
      var c = cacheGet()[ymd];
      if (c) { S.day = c; S.status = 'ok'; S.offline = true; } else { S.status = 'error'; try { if (window.JMSchool && JMSchool.failSoft) JMSchool.failSoft('meal', 'fetch', ['meal']); } catch (e) {} }   // 급식 칸이 비었을 때만 신고(같은 고장은 1시간에 한 번)
    }
    finishLoad();
  }
  function finishLoad() { S.finished = false; newRound(); }

  // ---------- 한 판 ----------
  function newRound() {
    $('#done').hidden = true; $('#traceAsk').hidden = true; closeTrace();
    S.placed = {}; S.selected = null; S.wrong = 0; S.traced = {}; S.finished = false; clearTimeout(askTimer);
    JMTrayBoard.stop();
    if (S.status === 'ok' && S.day) {
      var r = null, att = S.attempt;
      for (var i = 0; i < 6; i++) {
        r = C.buildRound({ day: S.day, level: S.level, foodCut: foodCut, photoOf: photoOf, allNames: allNames, attempt: att + i });
        var bad = C.validateRound(r, foodCut, null, photoOf);
        if (!bad.length) break;
        console.error('[급식판] 검증 실패', bad); r = null;
      }
      if (!r) { // 헷갈리는 그림 없이 오늘 메뉴만으로 안전하게
        r = C.buildRound({ day: S.day, level: Math.min(S.level, 3), foodCut: foodCut, photoOf: photoOf, allNames: allNames, attempt: att });
        if (C.validateRound(r, foodCut, null, photoOf).length) r = null;
      }
      S.round = r;
      if (!r) { S.status = 'error'; }
    } else S.round = null;
    render();
  }

  // ---------- 그리기 ----------
  function pct(v, o, t) { return ((v - o) / t * 100).toFixed(3) + '%'; }
  function fit(name, wIn, base) {
    var ch = [].concat(Array.from(name)), n = ch.length, one = wIn * 72 / (n * 1.12);
    if (one >= 28 || n <= 4) return { lines: [name], pt: Math.min(base, one) };
    var ls = C.breakName(name, 2), mx = Math.max.apply(null, ls.map(function (l) { return Array.from(l).length; }));   // 낱말 가운데서 안 끊김(core.breakName)
    return { lines: ls, pt: Math.min(base, wIn * 72 / (mx * 1.12)) };
  }
  function stageHTML(round, o) {   // o: {filled:all, placed:{}, sample, labels, interactive}
    var h = '';
    round.slots.forEach(function (s, i) {
      var z = s.zone, filled = o.placed[s.key] != null;
      var showLab = o.labels || filled || s.forceLabel;
      var rel = function (r) { return 'left:' + pct(r[0], z[0], z[2]) + ';top:' + pct(r[1], z[1], z[3]) + ';width:' + (r[2] / z[2] * 100).toFixed(3) + '%;height:' + (r[3] / z[3] * 100).toFixed(3) + '%'; };
      var inner = '';
      if (filled) {
        inner += s.photo ? '<img class="food" alt="" src="' + esc(s.photo) + '" style="' + rel(s.p) + '" data-fallback="' + esc(s.name) + '">'
          : '<div class="ph" style="' + rel(s.p) + '">사진<br>준비 중</div>';
      } else if (o.sample && s.sample) {   // 견본: 컬러(1단계, 흐리게) 또는 흑백(2단계, 또렷하게; 만들어지는 대로 src 를 채움)
        inner += s.sample.mode === 'bw'
          ? '<img class="food sample bw" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" data-bw="' + esc(s.sample.src) + '" style="' + rel(s.p) + '" data-fallback="' + esc(s.name) + '">'
          : '<img class="food sample" alt="" src="' + esc(s.sample.src) + '" style="' + rel(s.p) + '" data-fallback="' + esc(s.name) + '">';
      }
      var labBox = function (l) {
        var bottom = z[1] + z[3] - 0.08; if (l[1] + l[3] > bottom) l[1] = bottom - l[3];
        var lx = Math.max(l[0], z[0] + 0.05), lw = Math.min(l[2], z[0] + z[2] - 0.05 - lx);
        return 'left:' + pct(lx, z[0], z[2]) + ';top:' + pct(l[1], z[1], z[3]) + ';width:' + (lw / z[2] * 100).toFixed(3) + '%;height:' + (l[3] / z[3] * 100).toFixed(3) + '%';
      };
      var tr = filled && o.trace, wrote = tr && o.traced && o.traced[s.key];
      if (showLab && tr) {   // 따라 쓰기: 놓은 칸의 이름표가 점선 글씨로 바뀌고(쓴 뒤에는 아이가 쓴 획이 그 위에 남음), 칸을 누르면 따라 쓰기 판이 열린다
        var TL = C.traceLayout(s.name), tl = s.l.slice();
        if (TL.lines.length > 1) { var tg = tl[3] * 0.75 * (TL.lines.length - 1); tl[1] -= tg; tl[3] += tg; }
        inner += '<span class="lab tr' + (wrote ? ' wrote' : '') + '" style="' + labBox(tl) + '">' + traceSVG(TL, { solid: C.parseLine(lsGet(C.LINE_KEY)) === 1, strokes: wrote ? wrote.strokes : null, font: wrote && wrote.font != null ? wrote.font : C.parseFont(lsGet(C.FONT_KEY)) }) + '</span>';
        inner += '<span class="tpill' + (wrote ? ' done' : '') + '">' + (wrote ? CHECK_SVG + '다시 쓰기' : PENCIL_SVG + '따라 쓰기') + '</span>';
      } else if (showLab) {
        var l = s.l.slice(), f = fit(s.name, l[2], s.base);
        if (f.lines.length > 1) { var g = f.pt * 1.25 / 72; l[1] -= g; l[3] += g; }
        inner += '<span class="lab" style="' + labBox(l) + ';font-size:' + (f.pt / 72 / C.W * 100).toFixed(3) + 'cqw">' + f.lines.map(esc).join('<br>') + '</span>';
      }
      var aria = filled ? '칸 ' + (i + 1) + ': ' + s.name + ', 놓았어요' + (tr ? (wrote ? '. 따라 썼어요, 누르면 다시 써요' : '. 누르면 이름을 따라 써요') : '') : o.labels ? '칸 ' + (i + 1) + ': ' + s.name + ' 놓을 자리' : '빈 칸 ' + (i + 1);
      h += '<button type="button" class="slot' + (filled ? ' filled' : '') + (tr ? ' traceable' : '') + '" data-key="' + s.key + '" aria-label="' + esc(aria) + '" style="left:' + pct(z[0], 0, C.W) + ';top:' + pct(z[1], C.CROP_Y, C.STAGE_H) + ';width:' + (z[2] / C.W * 100).toFixed(3) + '%;height:' + (z[3] / C.STAGE_H * 100).toFixed(3) + '%">' + inner + '</button>';
    });
    return h;
  }
  var PENCIL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.6L15.8 4.8a2.2 2.2 0 013.1 0l.3.3a2.2 2.2 0 010 3.1L8.6 18.8 4 20z"/><path d="M14 6.6l3.4 3.4"/></svg>';
  var CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  // 점선 글씨(윤곽선만, 회색 점선) SVG. 판과 이름표가 같은 viewBox(C.traceLayout)를 쓴다. o.guides: 칸 안내선(판에서만), o.dotk: 점선·안내선 굵기 비율(판에서만), o.solid: 점선 대신 실선, o.font: 글자체 번호(C.FONTS), o.strokes: 아이가 쓴 획
  function traceSVG(L, o) {
    o = o || {}; var k = o.dotk || 1;
    var h = '<svg style="--dotk:' + k + ';--tf:\'' + C.FONTS[o.font || 0].f + '\'" viewBox="0 0 ' + L.vbW + ' ' + L.vbH + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true">';
    if (o.guides) L.cells.forEach(function (c) {
      var x = c.x - c.w / 2 + 5, y = c.y - c.h / 2 + 6, w = c.w - 10, hh = c.h - 12;
      h += '<rect class="gcell" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="10"/>' +
        '<path class="gx" d="M' + c.x + ' ' + y.toFixed(1) + 'V' + (y + hh).toFixed(1) + 'M' + x.toFixed(1) + ' ' + c.y + 'H' + (x + w).toFixed(1) + '"/>';
    });
    h += '<g class="dots' + (o.solid ? ' solid' : '') + '" font-size="' + L.fs + '" stroke-width="' + (L.stroke * k).toFixed(1) + '"' + (o.solid ? '' : ' stroke-dasharray="' + L.dash.map(function (v) { return v.toFixed(1); }).join(' ') + '"') + '>';
    L.cells.forEach(function (c) { h += '<text x="' + c.x + '" y="' + (c.y + L.fs * 0.36).toFixed(1) + '" text-anchor="middle">' + esc(c.ch) + '</text>'; });
    h += '</g>';
    if (o.strokes && o.strokes.length) {
      h += '<g class="ink" fill="none" stroke-linecap="round" stroke-linejoin="round">';
      o.strokes.forEach(function (s) { h += '<path d="' + C.strokePath(s.p) + '" stroke="' + esc(s.c) + '" stroke-width="' + s.w + '"/>'; });
      h += '</g>';
    }
    return h + '</svg>';
  }
  var cardOf = function (id) { return S.round.cards.find(function (c) { return c.id === id; }); };
  var slotOf = function (key) { return S.round.slots.find(function (s) { return s.key === key; }); };
  var LV_ICON = {
    1: '<svg viewBox="0 0 64 48" aria-hidden="true"><rect x="3" y="8" width="24" height="32" rx="6" fill="#fff" stroke="currentColor" stroke-width="3"/><rect x="37" y="8" width="24" height="32" rx="6" fill="#fff" stroke="currentColor" stroke-width="3"/><circle cx="15" cy="24" r="6" fill="#e47a8f"/><circle cx="49" cy="24" r="6" fill="#e47a8f"/><path d="M28 24h8" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 5"/></svg>',
    2: '<svg viewBox="0 0 64 48" aria-hidden="true"><rect x="3" y="8" width="24" height="32" rx="6" fill="#f2f2f2" stroke="currentColor" stroke-width="3"/><rect x="37" y="8" width="24" height="32" rx="6" fill="#fff" stroke="currentColor" stroke-width="3"/><circle cx="15" cy="24" r="6" fill="#fff" stroke="#2a2622" stroke-width="3"/><circle cx="49" cy="24" r="6" fill="#e47a8f"/><path d="M28 24h8" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 5"/></svg>',
    3: '<svg viewBox="0 0 64 48" aria-hidden="true"><rect x="3" y="4" width="58" height="18" rx="6" fill="#fff" stroke="currentColor" stroke-width="3"/><text x="32" y="19" font-size="14" font-weight="800" text-anchor="middle" fill="#2a2622">가나다</text><path d="M32 25v8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M26 30l6 7 6-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="43" r="3" fill="#e47a8f"/></svg>',
    4: '<svg viewBox="0 0 64 48" aria-hidden="true"><rect x="3" y="5" width="18" height="18" rx="5" fill="#fff" stroke="currentColor" stroke-width="3"/><rect x="23" y="5" width="18" height="18" rx="5" fill="#fff" stroke="currentColor" stroke-width="3"/><rect x="43" y="5" width="18" height="18" rx="5" fill="#fff" stroke="currentColor" stroke-width="3"/><rect x="13" y="26" width="18" height="18" rx="5" fill="#fff" stroke="currentColor" stroke-width="3"/><rect x="33" y="26" width="18" height="18" rx="5" fill="#fff" stroke="currentColor" stroke-width="3"/><path d="M38 35l4 4 7-8" fill="none" stroke="#2f8f61" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  var LV_SUB = { 1: '컬러 견본과 같은 그림', 2: '흑백 견본을 보고', 3: '이름을 보고', 4: '오늘 것만 골라서' };
  // 활동 고르기 창: 위에서 묶음(차리기·낱말 만들기·칠판 놀이)을 고르면 아래에 그 묶음의 활동 카드가 나와요. 카드를 누르면 바로 시작해요
  var GROUPS = [
    { id: 'tray', name: '차리기', icon: '<rect x="3" y="5" width="18" height="14" rx="3.5"/><path d="M3 12h18M10 5v7M15 12v7"/>' },
    { id: 'word', name: '낱말 만들기', icon: '<rect x="3" y="8" width="8" height="8" rx="2.2"/><rect x="13" y="8" width="8" height="8" rx="2.2"/><path d="M7 4.5h10M7 19.5h10"/>' },
    { id: 'play', name: '칠판 놀이', icon: '<rect x="3" y="4" width="18" height="13" rx="2.5"/><path d="M8 21l2-4M16 21l-2-4M8 12c1.5-3 3-3 4-1s2.5 1.5 4-1.5"/>' }
  ];
  // 활동 카드 그림: 무엇을 하는지 글을 몰라도 보이게, 우리 급식 그림과 글자 카드로 그려요(모양은 board.css .mini)
  var MINI = (function () {
    var im = '<img src="../photos_food/' + encodeURIComponent('수제야채피클') + '.png" alt="" draggable="false">', t = function (x, c) { return '<i class="t' + (c ? ' ' + c : '') + '">' + x + '</i>'; };
    return {
      w1: '<span class="mv">' + im + t('피클', 'wide') + '</span>', w2: t('피') + t('클', 'gh'), w3: t('피') + t('?', 'gap'), w4: t('피') + '<i class="pl">+</i>' + t('클'), w5: t('피') + t('무', 'off') + t('클'), w6: t('야채', 'wide') + t('피클', 'wide alt'),
      p1: '<span class="ms cov">' + im + '</span>', p2: '<span class="ms jigm">' + im + '</span>', p3: '<span class="mcard">' + im + '</span><span class="mcard back">?</span>', p4: '<span class="ms">' + im + '<svg class="ht" viewBox="0 0 24 24"><path d="M12 20.5S3.5 15.3 3.5 9.2A4.7 4.7 0 0112 6.5a4.7 4.7 0 018.5 2.7c0 6.1-8.5 11.3-8.5 11.3z"/></svg></span>', p5: '<span class="mtray">' + im + '</span>'
    };
  })();
  var pickG = 'tray';   // 활동 고르기 창에서 보고 있는 묶음(고르기 전에는 하던 활동이 바뀌지 않아요)
  function groupOf(id) { return GROUPS.filter(function (g) { return g.id === id; })[0]; }
  function card(o) {
    return '<button type="button" class="lpb lv" role="radio" aria-checked="' + o.on + '" ' + o.data + ' aria-label="' + o.no + ' ' + esc(o.name + '. ' + o.sub) + (o.did ? ', 완료 ' + o.did + '번' : '') + '"><span class="lpic">' + o.pic + '</span>' +
      '<span class="lpt"><span class="lpn"><i class="no">' + o.no + '</i>' + esc(o.name) + '</span><span class="lps">' + esc(o.sub) + '</span></span>' + (o.did ? '<i class="did" aria-hidden="true">✓</i>' : '') + '</button>';
  }
  function renderLevels() {
    var done = stats().done, tray = S.group === 'tray', a = tray ? null : W.actOf(S.act[S.group]);
    $('#nowIcon').innerHTML = '<svg viewBox="0 0 24 24">' + groupOf(S.group).icon + '</svg>';
    $('#nowGroup').textContent = groupOf(S.group).name; $('#nowName').textContent = tray ? C.LEVELS[S.level].name : a.name;
    $('#lvOpen').setAttribute('aria-label', '지금 활동: ' + groupOf(S.group).name + ', ' + $('#nowName').textContent + '. 누르면 다른 활동을 골라요');
    $('#traceSw').hidden = !tray; $('#bdAgain').hidden = tray;
    $('#groups').dataset.on = pickG;
    $('#groups').innerHTML = '<i class="thumb" aria-hidden="true"></i>' + GROUPS.map(function (g) {
      return '<button type="button" class="gp" role="radio" aria-checked="' + (g.id === pickG) + '" data-group="' + g.id + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + g.icon + '</svg><span>' + g.name + '</span></button>';
    }).join('');
    $('#levels').dataset.g = pickG;
    $('#levels').innerHTML = pickG === 'tray'
      ? [1, 2, 3, 4].map(function (n) { return card({ no: n, name: C.LEVELS[n].name, sub: LV_SUB[n], did: done[n], on: n === S.level && (tray || !S.round), data: 'data-lv="' + n + '"', pic: LV_ICON[n] }); }).join('')
      : W.ACTS[pickG].map(function (x, i) { return card({ no: i + 1, name: x.name, sub: x.sub, did: done[x.id], on: S.group === pickG && x.id === S.act[pickG], data: 'data-act="' + x.id + '"', pic: '<span class="mini m-' + x.id + '">' + MINI[x.id] + '</span>' }); }).join('');
  }
  // 묶음·활동 바꾸기. 차리던 급식판은 그대로 두었다가 「차리기」로 돌아오면 이어서 해요
  function setGroup(g, act) {
    if (g !== S.group) {
      $('#done').hidden = true; $('#traceAsk').hidden = true; clearTimeout(askTimer); closeTrace(); S.selected = null;
      Object.keys(S.traced).forEach(function (k) { if (S.placed[k] == null) delete S.traced[k]; });   // 낱말 만들기에서 써 본 이름은 아직 안 차린 칸에 남기지 않아요
    }
    S.group = pickG = g; if (act) { S.act[g] = act; lsSet(W.ACT_KEY, S.act.word + ',' + S.act.play); }
    render();
  }
  var INSTR = { 1: '칸에 보이는 흐린 그림과 같은 그림을 올려요.', 2: '흑백 그림을 보고 같은 그림을 찾아 올려요.', 3: '칸에 쓰인 이름을 보고, 맞는 그림을 올려요.', 4: '오늘 급식 그림만 골라서 올려요. 다른 그림도 섞여 있어요.' };
  var INSTR_TRACE = ' 다 놓으면 이름을 따라 써요.';
  var msgTimer = 0;
  function say(text, kind, keep) {
    var m = $('#msg'); m.textContent = text; m.className = 'msg' + (kind ? ' ' + kind : '');
    clearTimeout(msgTimer); if (!keep) msgTimer = setTimeout(function () { say(baseMsg()); }, 3200);
  }
  function baseMsg() { var left = S.round ? S.round.slots.length - Object.keys(S.placed).length : 0; if (S.selected) return '이제 놓을 칸을 눌러요.'; if (!left && S.round && traceOn()) return '칸을 누르면 이름을 따라 쓸 수 있어요.'; return INSTR[S.round ? S.round.level : S.level] + (traceOn() ? INSTR_TRACE : ''); }

  function render() {
    renderLevels(); paintTraceSw();
    var d = S.ymd, isToday = d === S.today;
    $('#dateText').textContent = dayText(d);
    var diff = Math.round((C.toDate(d) - C.toDate(S.today)) / 864e5);
    $('#dateChip').textContent = diff === 0 ? '오늘' : diff === -1 ? '어제' : diff === 1 ? '내일' : diff < 0 ? (-diff) + '일 전' : diff + '일 뒤';
    $('#goToday').hidden = isToday;
    $('#readAll').hidden = !S.day;
    var banner = $('#banner');
    banner.hidden = !(S.offline || S.noList); if (S.offline) banner.textContent = '급식을 새로 받지 못해서, 저장해 둔 급식을 보여 줘요.'; else if (S.noList) banner.textContent = '음식 그림 목록을 못 받았어요. 그림이 비어 보이면 선생님과 함께 새로고침해 봐요.';
    var play = $('#play'), notice = $('#notice');
    if (S.status === 'ok' && S.round) {
      notice.hidden = true; play.hidden = S.group !== 'tray';
      if (S.group !== 'tray') JMTrayBoard.show(S.act[S.group]); else JMTrayBoard.stop();
      $('#stage').innerHTML = stageHTML(S.round, { placed: S.placed, sample: !!S.round.cfg.sample, labels: S.round.cfg.labels, trace: traceOn(), traced: S.traced });
      renderShelf(); renderProgress(); say(baseMsg(), '', true);
    } else {
      play.hidden = true; JMTrayBoard.stop(); notice.hidden = false; renderNotice();
      if (S.status !== 'loading') { var nh = notice.querySelector('h2'), np = notice.querySelector('p'); if (nh && np) speak(nh.textContent + '. ' + np.textContent); }   // 글을 못 읽는 친구도 알 수 있게(첫 터치 뒤·소리 켜짐일 때만)
    }
    wireImages(); changed();
  }
  // 글자 짝꿍(상황판 js/hangul-hooks.js)이 보는 창: 보고 있는 날 급식·메뉴(칸 순서)·다 놓았는지. 바뀔 때마다 'jm-tray-change' 이벤트
  function allPlaced() { return !!(S.status === 'ok' && S.round && S.round.slots.length && Object.keys(S.placed).length >= S.round.slots.length); }
  function changed() { try { window.dispatchEvent(new CustomEvent('jm-tray-change', { detail: { ymd: S.ymd, allPlaced: allPlaced() } })); } catch (e) {} }
  window.JMTrayApp = {
    ymd: function () { return S.ymd; },
    day: function () { return S.status === 'ok' && S.day ? S.day : null; },
    menus: function () { return S.status === 'ok' && S.round ? S.round.slots.map(function (s) { return { name: s.name, photo: s.photo || null }; }) : []; },
    allPlaced: allPlaced
  };
  function wireImages() {
    document.querySelectorAll('img[data-bw]').forEach(function (img) {
      var src = img.dataset.bw; img.removeAttribute('data-bw');
      window.JMTrayBW.bwFood(src).then(function (u) { img.src = u; }, function () { img.dispatchEvent(new Event('error')); });
    });   // 사진 파일을 못 불러오면 '사진 준비 중' 으로 대체
    document.querySelectorAll('img[data-fallback]').forEach(function (img) {
      img.addEventListener('error', function () {
        var ph = document.createElement('div'); ph.className = 'ph'; ph.style.cssText = img.style.cssText; ph.innerHTML = '사진<br>준비 중'; img.replaceWith(ph);
      }, { once: true });
    });
  }
  function cardFace(c) {
    return c.photo ? '<img src="' + esc(c.photo) + '" alt="" draggable="false" data-fallback="' + esc(c.name) + '">'
      : '<span class="ph"><span>' + esc(c.name) + '<small>사진 준비 중</small></span></span>';
  }
  function renderShelf() {
    $('#shelf').innerHTML = S.round.cards.map(function (c, i) {
      var gone = Object.keys(S.placed).some(function (k) { return S.placed[k] === c.id; });
      return '<button type="button" class="card' + (gone ? ' gone' : '') + (S.selected === c.id ? ' sel' : '') + '" data-id="' + c.id + '" aria-label="음식 그림 ' + (i + 1) + ': ' + esc(c.name) + '" aria-pressed="' + (S.selected === c.id) + '"' + (gone ? ' tabindex="-1" aria-hidden="true"' : '') + '>' + cardFace(c) + '</button>';
    }).join('');
    $('#shelf').querySelectorAll('img[data-fallback]').forEach(function (img) {
      img.addEventListener('error', function () { var c = S.round.cards.find(function (x) { return x.id === img.closest('.card').dataset.id; }); if (c) { c.photo = null; } img.closest('.card').innerHTML = cardFace({ name: img.dataset.fallback, photo: null }); }, { once: true });
    });
  }
  function renderProgress() {
    var n = Object.keys(S.placed).length, t = S.round.slots.length;
    $('#progText').textContent = n + ' / ' + t + ' 차렸어요';
  }
  function renderNotice() {
    var n = $('#notice'), img, h, p, btns = '';
    var prevBtn = '<button class="big ghost" data-act="prev" type="button">전날 급식 보기</button>';
    if (S.status === 'loading') { img = 'v_walk.png'; h = '오늘 급식을 가져오고 있어요'; p = '잠깐만 기다려요.'; }
    else if (S.status === 'weekend') { img = 'v_j1.png'; h = (S.ymd === S.today ? '오늘은' : '이 날은') + ' 쉬는 날이에요'; p = '토요일, 일요일에는 급식이 없어요. 푹 쉬고 월요일에 만나요.'; btns = prevBtn + '<button class="big" data-act="next" type="button">다음날 보기</button>'; }
    else if (S.status === 'none') { img = 'v_m3.png'; h = '이 날은 급식이 없어요'; p = '학교에 가지 않는 날이거나 급식이 없는 날이에요.'; btns = prevBtn + '<button class="big" data-act="next" type="button">다음날 보기</button>'; }
    else if (!C.NEIS) { img = 'v_self.png'; h = '급식 정보를 확인하지 못했어요'; p = (window.JMSchool && JMSchool.failNote ? JMSchool.failNote('school-code') : '선생님께 알려 주세요.'); }
    else { img = 'v_self.png'; h = '급식 정보를 아직 못 가져왔어요'; p = '인터넷이 연결되어 있는지 선생님과 함께 확인해 봐요.'; btns = '<button class="big" data-act="retry" type="button">다시 해 보기</button>' + prevBtn; }
    if (S.ymd !== S.today && (S.status === 'weekend' || S.status === 'none')) btns += '<button class="big ghost" data-act="today" type="button">오늘로 가기</button>';
    n.innerHTML = '<img src="../weather/img/mascot/versions/' + img + '" alt="">' + '<h2>' + h + '</h2><p>' + p + '</p>' + (btns ? '<div class="row">' + btns + '</div>' : '');
  }
  $('#notice').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return; var a = b.dataset.act;
    if (a === 'prev') go(-1, S.status === 'weekend'); else if (a === 'next') go(1, S.status === 'weekend'); else if (a === 'today') loadDay(S.today); else if (a === 'retry') { delete memory[S.ymd]; loadDay(S.ymd); }
  });

  // ---------- 놓기 ----------
  function select(id) {
    if (S.selected === id) { S.selected = null; } else { S.selected = id; sfx('pick'); }
    document.querySelectorAll('.card').forEach(function (el) { var on = el.dataset.id === S.selected; el.classList.toggle('sel', on); el.setAttribute('aria-pressed', String(on)); });
    document.querySelectorAll('.slot:not(.filled)').forEach(function (el) { el.classList.toggle('ready', !!S.selected); });
    say(baseMsg(), '', true);
  }
  function rectOf(el) { var r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }
  function makeFly(cardEl, r) {
    var f = document.createElement('div'); f.className = 'flycard'; f.innerHTML = cardEl.innerHTML;
    f.style.cssText = 'left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px'; document.body.appendChild(f); return f;
  }
  function moveFly(f, to, ms, scale) {
    var cur = f.getBoundingClientRect(), cx = cur.left + cur.width / 2, cy = cur.top + cur.height / 2;
    f.getAnimations().forEach(function (x) { x.cancel(); }); f.style.transform = '';
    f.style.left = (cx - f.offsetWidth / 2) + 'px'; f.style.top = (cy - f.offsetHeight / 2) + 'px'; cur = f.getBoundingClientRect();
    var a = f.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: 'translate(' + (to.x + to.w / 2 - cur.left - cur.width / 2) + 'px,' + (to.y + to.h / 2 - cur.top - cur.height / 2) + 'px) scale(' + (scale || 1) + ')' }], { duration: reduceMotion ? 1 : ms, easing: 'ease-out', fill: 'forwards' });
    return a.finished.catch(function () {});
  }
  async function attempt(cardId, slotKey, fly) {   // fly: 지금 위치에 떠 있는 카드 복사본(없으면 만든다)
    var card = cardOf(cardId), slot = slotOf(slotKey), cardEl = document.querySelector('.card[data-id="' + cardId + '"]');
    var slotEl = document.querySelector('.slot[data-key="' + slotKey + '"]');
    if (!fly) { fly = makeFly(cardEl, rectOf(cardEl)); cardEl.classList.add('lift'); await moveFly(fly, rectOf(slotEl), 220, 0.9); }
    var right = card.today && card.name === slot.name && S.placed[slotKey] == null;
    if (right) {
      await moveFly(fly, rectOf(slotEl), 110, 0.8); fly.remove();
      S.placed[slotKey] = cardId; S.selected = null; S.wrong = 0;
      var n = Object.keys(S.placed).length, total = S.round.slots.length, kbd = document.activeElement && document.activeElement.classList.contains('card');
      renderShelfPlaced(cardId); updateSlot(slotKey);
      sparkle(slotEl); sfx('ok'); renderProgress(); changed();
      say(n === total ? '모두 차렸어요!' : '맞아요! ' + slot.name, 'good');
      if (n === total) { setTimeout(function () { speak(slot.name); }, 0); clearTimeout(askTimer); askTimer = setTimeout(traceOn() ? askTrace : complete, traceOn() ? 1300 : 900); }
      else { speak(slot.name); if (kbd) { var nx = document.querySelector('.card:not(.gone)'); if (nx) nx.focus(); } }
    } else {
      S.wrong++;
      slotEl.classList.add('soft'); setTimeout(function () { slotEl.classList.remove('soft'); }, 1200);
      sfx('soft');
      var back = rectOf(cardEl); await moveFly(fly, back, 360, 1); fly.remove(); cardEl.classList.remove('lift');
      if (!card.today) say('이 그림은 오늘 급식에 없어요. 다른 그림을 찾아봐요.', 'gentle');
      else if (S.placed[slotKey] != null) say('이 칸에는 이미 놓았어요. 다른 칸을 찾아봐요.', 'gentle');
      else say('음, 여기가 아니에요. 다시 해 봐요.', 'gentle');
      if (card.today && S.wrong >= 3) { var rightKey = S.round.slots.find(function (s) { return s.name === card.name && S.placed[s.key] == null; }); if (rightKey) { var he = document.querySelector('.slot[data-key="' + rightKey.key + '"]'); he.classList.add('hint'); setTimeout(function () { he.classList.remove('hint'); }, 2600); say('여기에 놓아 볼까요?', 'gentle'); } }
    }
  }
  function renderShelfPlaced(id) { var el = document.querySelector('.card[data-id="' + id + '"]'); if (el) { el.classList.remove('sel', 'lift'); el.classList.add('gone'); el.setAttribute('aria-hidden', 'true'); el.tabIndex = -1; } document.querySelectorAll('.slot').forEach(function (s) { s.classList.remove('ready'); }); }
  function updateSlot(key, noPop) {
    var old = document.querySelector('.slot[data-key="' + key + '"]');
    var tmp = document.createElement('div');
    tmp.innerHTML = stageHTML({ slots: S.round.slots.filter(function (s) { return s.key === key; }) }, { placed: S.placed, sample: false, labels: S.round.cfg.labels, trace: traceOn(), traced: S.traced });
    var neu = tmp.firstChild; if (!noPop) neu.classList.add('pop'); old.replaceWith(neu); wireImages();
  }
  function sparkle(el) {
    if (reduceMotion) return; var st = $('#stage'), sr = st.getBoundingClientRect(), r = el.getBoundingClientRect();
    for (var i = 0; i < 9; i++) {
      var s = document.createElement('i'); s.className = 'spark'; var a = i / 9 * Math.PI * 2, d = 5 + (i % 3) * 2;
      s.style.cssText = 'left:' + ((r.left + r.width / 2 - sr.left) / sr.width * 100) + '%;top:' + ((r.top + r.height / 2 - sr.top) / sr.height * 100) + '%;--dx:' + (Math.cos(a) * d).toFixed(1) + 'cqw;--dy:' + (Math.sin(a) * d).toFixed(1) + 'cqw';
      st.appendChild(s); setTimeout(function (x) { x.remove(); }, 1000, s);
    }
  }
  function confetti() {
    if (!reduceMotion) for (var i = 0; i < 14; i++) { var s = document.createElement('i'); s.style.left = (8 + Math.random() * 84) + '%'; s.style.top = (70 + Math.random() * 25) + '%'; s.style.animationDelay = (Math.random() * .8) + 's'; var w = document.createElement('span'); w.className = 'stars'; w.appendChild(s); document.body.appendChild(w); setTimeout(function (x) { x.remove(); }, 3400, w); }
  }
  function complete() {
    if (!S.round || S.finished) return;
    S.finished = true; clearTimeout(askTimer); $('#traceAsk').hidden = true;
    bumpDone(S.round.level); renderLevels(); sfx('done');
    var friend = traceOn(), wroteAny = Object.keys(S.traced).some(function (k) { return S.traced[k].strokes.length; });
    $('#doneNext').hidden = S.round.level >= 4;
    $('#doneFriend').hidden = !friend; $('#doneAgain').hidden = friend;   // 따라 쓰기 켬: 아이가 한 명씩 돌아가며 하므로 「다음 친구」(처음부터 다시)를 크게
    $('#doneText').textContent = S.round.level + '단계 「' + S.round.cfg.name + '」를 해냈어요! ' + dayText(S.ymd) + ' 급식판이 완성됐어요.' + (wroteAny ? ' 이름도 따라 썼어요!' : '');
    $('#done').hidden = false; (friend ? $('#doneFriend') : $('#doneNext').hidden ? $('#doneAgain') : $('#doneNext')).focus();
    confetti();
    speak('참 잘했어요!');
  }

  // 끌어 놓기(pointer events) + 누르고 칸 누르기
  var drag = null;
  $('#shelf').addEventListener('pointerdown', function (e) {
    var el = e.target.closest('.card'); if (!el || el.classList.contains('gone') || e.button > 0) return;
    drag = { id: el.dataset.id, el: el, x0: e.clientX, y0: e.clientY, moving: false, fly: null, pid: e.pointerId, rect: rectOf(el), over: null };
    try { el.setPointerCapture(e.pointerId); } catch (x) {}
  });
  function slotAt(x, y) {
    var hit = null; document.querySelectorAll('.slot').forEach(function (s) { var r = s.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) hit = s; }); return hit;
  }
  $('#shelf').addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.pid) return;
    if (!drag.moving && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 10) {
      drag.moving = true; drag.fly = makeFly(drag.el, drag.rect); drag.el.classList.add('lift');
      if (S.selected !== drag.id) { S.selected = drag.id; document.querySelectorAll('.card').forEach(function (c) { c.classList.toggle('sel', c === drag.el); }); }
      document.querySelectorAll('.slot:not(.filled)').forEach(function (s) { s.classList.add('ready'); });
    }
    if (drag.moving) {
      drag.fly.style.transform = 'translate(' + (e.clientX - drag.x0) + 'px,' + (e.clientY - drag.y0) + 'px) scale(1.05)';
      var s = slotAt(e.clientX, e.clientY); if (s !== drag.over) { if (drag.over) drag.over.classList.remove('over'); if (s && !s.classList.contains('filled')) s.classList.add('over'); drag.over = s; }
    }
  });
  function endDrag(e, cancel) {
    if (!drag || e.pointerId !== drag.pid) return;
    var d = drag; drag = null; try { d.el.releasePointerCapture(d.pid); } catch (x) {}
    if (d.over) d.over.classList.remove('over');
    if (!d.moving) { if (!cancel) select(d.id); return; }
    // 끌던 복사본을 고정 위치로 바꿔 이어서 처리
    var cur = d.fly.getBoundingClientRect(); d.fly.style.transform = ''; d.fly.style.left = (cur.left + cur.width / 2 - d.rect.w / 2) + 'px'; d.fly.style.top = (cur.top + cur.height / 2 - d.rect.h / 2) + 'px';
    var s = cancel ? null : slotAt(e.clientX, e.clientY);
    document.querySelectorAll('.slot').forEach(function (x) { x.classList.remove('ready'); });
    if (s) { S.selected = null; attempt(d.id, s.dataset.key, d.fly); }
    else { moveFly(d.fly, d.rect, 300, 1).then(function () { d.fly.remove(); d.el.classList.remove('lift'); }); S.selected = null; d.el.classList.remove('sel'); say(baseMsg()); }
  }
  $('#shelf').addEventListener('pointerup', function (e) { endDrag(e, false); });
  $('#shelf').addEventListener('pointercancel', function (e) { endDrag(e, true); });
  $('#shelf').addEventListener('click', function (e) {   // 키보드(Enter/Space)로 누른 경우만. 포인터는 pointerup 에서 처리
    if (e.detail !== 0) return; var el = e.target.closest('.card'); if (el && !el.classList.contains('gone')) select(el.dataset.id);
  });
  $('#stage').addEventListener('click', function (e) {
    var el = e.target.closest('.slot'); if (!el || !S.round) return;
    var key = el.dataset.key, slot = slotOf(key);
    if (S.selected && !el.classList.contains('filled')) { attempt(S.selected, key, null); return; }
    if (el.classList.contains('filled') && traceOn()) { openTrace(key, false); return; }
    var show = el.classList.contains('filled') || S.round.cfg.labels;
    if (show) { speak(slot.name); say(slot.name, '', false); } else say('먼저 그림을 눌러요. 그다음 놓을 칸을 눌러요.', '');
  });
  // 「낱말 만들기」·「칠판 놀이」를 마쳤을 때의 칭찬 화면(차리기와 같은 창)
  function praise(actId, text) {
    bumpDone(actId); renderLevels(); sfx('done');
    var list = W.ACTS[S.group];
    $('#doneFriend').hidden = false; $('#doneAgain').hidden = true; $('#doneNext').hidden = list[list.length - 1].id === actId;
    $('#doneText').textContent = text; $('#done').hidden = false; $('#doneFriend').focus(); confetti(); speak('참 잘했어요!');
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!$('#trace').hidden) { traceClose(); return; }
    if (S.selected) select(S.selected);
  });

  // ---------- 따라 쓰기 ----------
  // 놓기(끌기)와 겹치지 않도록, 쓰기는 화면 가운데 큰 판(겹침 창)에서 한 칸씩 한다. 채점은 하지 않고 쓴 흔적(획)만 이름표에 남긴다.
  var askTimer = 0;
  var PENS = [{ c: '#2a2622', n: '검정' }, { c: '#2f62c9', n: '파랑' }, { c: '#e0485e', n: '빨강' }];
  var T = { key: null, seq: false, L: null, strokes: [], pen: 0, penw: C.parsePenW(lsGet(C.PENW_KEY)), font: C.parseFont(lsGet(C.FONT_KEY)), line: C.parseLine(lsGet(C.LINE_KEY)), dotw: C.parseDotW(lsGet(C.DOTW_KEY)), pid: null, cur: null, erase: false, rub: null, gid: 0, scale: 1, dpr: 1, warned: false };
  var cv = $('#trCanvas'), cx = cv.getContext('2d');
  function paintTraceSw() {
    var b = $('#traceSw'), on = traceOn();
    b.setAttribute('aria-checked', String(on));
    b.setAttribute('aria-label', '따라 쓰기 ' + (on ? '켜짐' : '꺼짐') + ' (' + S.level + '단계), 누르면 ' + (on ? '꺼요' : '켜요'));
    $('#traceSwText').textContent = on ? '켬' : '끔';
  }
  $('#traceSw').addEventListener('click', function () {
    var on = !traceOn(); traceMap = C.setTrace(traceMap, S.level, on); lsSet(C.TRACE_KEY, JSON.stringify(traceMap));
    sfx('pick');
    if (S.status === 'ok' && S.round) {
      render();
      say(on ? '따라 쓰기를 켰어요. ' + (Object.keys(S.placed).length ? '놓은 칸을 누르면 이름을 따라 써요.' : '음식을 다 놓으면 이름을 따라 써요.') : '따라 쓰기를 껐어요.', '', false);
    } else paintTraceSw();
  });
  function order() { return S.round ? S.round.slots.map(function (s) { return s.key; }) : []; }
  function askTrace() {
    if (!S.round || S.finished) return;
    var q = C.traceQueue(order(), S.placed, S.traced);
    if (!q.length) return complete();
    $('#traceAsk').hidden = false; $('#askStart').focus();
    speak('이제 이름을 따라 써 볼까요?');
  }
  $('#askStart').addEventListener('click', function () {
    $('#traceAsk').hidden = true; var q = C.traceQueue(order(), S.placed, S.traced);
    if (q.length) openTrace(q[0], true); else complete();
  });
  $('#askSkip').addEventListener('click', function () { $('#traceAsk').hidden = true; complete(); });
  function hint(text) { $('#trHint').textContent = text || ''; }
  function paintPens() {
    $('#trPens').innerHTML = PENS.map(function (p, i) {
      return '<button type="button" class="pen" role="radio" aria-checked="' + (!T.erase && i === T.pen) + '" aria-label="' + p.n + ' 펜" data-pen="' + i + '" style="--pc:' + p.c + '"><i></i></button>';
    }).join('');
    // 굵기 단추: 지금 펜 색으로, 그 굵기의 짧은 선 그림(글자 없이 알아보게)
    $('#trWidths').innerHTML = C.PEN_WIDTHS.map(function (w, i) {
      return '<button type="button" class="pen pw" role="radio" aria-checked="' + (!T.erase && i === T.penw) + '" aria-label="펜 굵기 ' + w.n + '" data-penw="' + i + '" style="--pc:' + PENS[T.pen].c + '">' +
        '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 30 Q24 14 36 22" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="' + (16 * w.k).toFixed(1) + '"/></svg></button>';
    }).join('');
    $('#trErase').setAttribute('aria-pressed', String(T.erase));
    $('#trBox').classList.toggle('erasing', T.erase);
    if (!T.erase) $('#trRub').hidden = true;
  }
  // 지우개: 켜면 문지른 자리만 지운다. 펜 색·굵기를 고르거나 다시 누르면 펜으로 돌아온다.
  function setErase(on) { T.erase = on; T.rub = null; T.pid = null; T.cur = null; paintPens(); }
  $('#trErase').addEventListener('click', function () { setErase(!T.erase); sfx('pick'); hint(T.erase ? '지우고 싶은 곳을 문질러요.' : ''); });
  $('#trPens').addEventListener('click', function (e) { var b = e.target.closest('.pen'); if (!b) return; T.pen = +b.dataset.pen; setErase(false); sfx('pick'); hint(''); });
  $('#trWidths').addEventListener('click', function (e) { var b = e.target.closest('.pw'); if (!b) return; T.penw = +b.dataset.penw; lsSet(C.PENW_KEY, String(T.penw)); setErase(false); sfx('pick'); hint(''); });   // 새 획부터 적용(이미 쓴 획은 그대로)
  function paintGuide() {   // 판의 테두리 글씨 + 테두리 단추
    var w = C.DOT_WIDTHS[T.dotw], ln = C.LINES[T.line].n;
    if (T.L) $('#trSvg').outerHTML = traceSVG(T.L, { guides: true, dotk: w.k, solid: T.line === 1, font: T.font }).replace('<svg ', '<svg id="trSvg" ');
    $('#trDotsText').textContent = ln + ' ' + w.n;
    $('#trDotsLine').setAttribute('stroke-width', (4.6 * w.k).toFixed(1));
    if (T.line) $('#trDotsLine').removeAttribute('stroke-dasharray'); else $('#trDotsLine').setAttribute('stroke-dasharray', '4 3.6');
    $('#trDots').setAttribute('aria-label', '글자 테두리: ' + ln + ' ' + w.n + ', 누르면 고르는 창이 나와요');
  }
  // 글자 테두리 고르기: 점선·실선 × 굵게·보통·가늘게 여섯 견본 가운데 하나를 누르면 바로 바뀐다(쓴 획은 그대로).
  function closeLines() { $('#trLines').hidden = true; $('#trDots').setAttribute('aria-expanded', 'false'); }
  $('#trDots').addEventListener('click', function () {
    if (!$('#trLines').hidden) { closeLines(); return; }
    $('#trLines').innerHTML = C.LINES.map(function (l, i) {
      return C.DOT_WIDTHS.map(function (w, j) {
        return '<button type="button" role="radio" aria-checked="' + (i === T.line && j === T.dotw) + '" data-line="' + i + '" data-dotw="' + j + '"><svg viewBox="0 0 90 40" aria-hidden="true"><rect x="8" y="8" width="74" height="24" rx="12" stroke-width="' + (6 * w.k).toFixed(1) + '"' + (i ? '' : ' stroke-dasharray="10 7"') + '/></svg><span>' + l.n + ' ' + w.n + '</span></button>';
      }).join('');
    }).join('');
    closeFonts(); $('#trLines').hidden = false; this.setAttribute('aria-expanded', 'true'); sfx('pick');
  });
  $('#trLines').addEventListener('click', function (e) {
    var b = e.target.closest('[data-line]'); if (!b) return;
    T.line = +b.dataset.line; T.dotw = +b.dataset.dotw; lsSet(C.LINE_KEY, C.LINES[T.line].id); lsSet(C.DOTW_KEY, String(T.dotw));
    closeLines(); paintGuide(); sfx('pick');
    document.querySelectorAll('.slot .lab .dots').forEach(function (g) { g.classList.toggle('solid', T.line === 1); });   // 판 뒤 식판의 이름표도 같은 모양으로
  });
  // 글자체 고르기: 단추를 누르면 네 가지 견본이 나오고, 고르면 점선 글씨만 바뀐다(쓴 획은 그대로). 견본을 열 때 비로소 다른 글꼴을 받는다.
  function closeFonts() { $('#trFonts').hidden = true; $('#trFont').setAttribute('aria-expanded', 'false'); }
  $('#trFont').addEventListener('click', function () {
    if (!$('#trFonts').hidden) { closeFonts(); return; }
    $('#trFonts').innerHTML = C.FONTS.map(function (f, i) {
      return '<button type="button" role="radio" aria-checked="' + (i === T.font) + '" data-font="' + i + '"><b style="font-family:\'' + f.f + '\'">자차</b><span>' + f.n + '</span></button>';
    }).join('');
    closeLines(); $('#trFonts').hidden = false; this.setAttribute('aria-expanded', 'true'); sfx('pick');
  });
  $('#trFonts').addEventListener('click', function (e) {
    var b = e.target.closest('[data-font]'); if (!b) return;
    T.font = +b.dataset.font; lsSet(C.FONT_KEY, C.FONTS[T.font].id); closeFonts(); paintGuide(); sfx('pick');
  });
  $('#trace').addEventListener('pointerdown', function (e) { if (!e.target.closest('#trFonts,#trFont')) closeFonts(); if (!e.target.closest('#trLines,#trDots')) closeLines(); }, true);
  function paintUndo() { var none = !T.strokes.length; $('#trUndo').disabled = none; $('#trClear').disabled = none; $('#trErase').disabled = none; }
  function openTrace(key, seq) {
    var s = slotOf(key); if (!s) return;
    var idx = S.round.slots.indexOf(s);
    T.key = key; T.seq = seq; T.L = C.traceLayout(s.name); T.warned = false; T.pid = null; T.cur = null; T.erase = false; T.rub = null; closeFonts(); closeLines();
    T.font = S.traced[key] ? S.traced[key].font : C.parseFont(lsGet(C.FONT_KEY));
    T.strokes = S.traced[key] ? S.traced[key].strokes.map(function (k) { return { c: k.c, w: k.w, g: k.g, p: k.p.slice() }; }) : [];
    var card = S.round.cards.find(function (c) { return c.today && c.name === s.name; }), ph = card && card.photo;
    $('#trThumb').innerHTML = ph ? '<img src="' + esc(ph) + '" alt="">' : '<span class="ph">사진<br>준비 중</span>';
    var im = $('#trThumb img'); if (im) im.addEventListener('error', function () { $('#trThumb').innerHTML = '<span class="ph">사진<br>준비 중</span>'; }, { once: true });
    $('#trStep').textContent = seq ? '따라 쓰기 ' + (idx + 1) + ' / ' + S.round.slots.length : '따라 쓰기';
    $('#trTitle').textContent = s.name;
    $('#trCloseText').textContent = seq ? '그만 쓰기' : '닫기';
    $('#trDone').lastChild.textContent = seq && C.traceQueue(order(), S.placed, S.traced).filter(function (k) { return k !== key; }).length ? '다 썼어요 · 다음' : '다 썼어요';
    paintGuide(); hint(''); paintPens(); paintUndo();
    $('#trace').hidden = false; layoutBoard();
    if ($('#trace').classList.contains('next')) { $('#trace').classList.remove('next'); void $('#trace').offsetWidth; }
    $('#trace').classList.add('next');
    try { $('#trDone').focus({ preventScroll: true }); } catch (e) {}
    speak(s.name);
  }
  function closeTrace() { var t = $('#trace'); if (!t || t.hidden) return; t.hidden = true; T.key = null; T.pid = null; T.cur = null; }
  function traceClose() {   // 닫기(한 칸만) / 그만 쓰기(차례대로 쓰는 중이면 칭찬 화면으로)
    var seq = T.seq; closeTrace();
    if (seq) complete(); else maybeFinish();
  }
  function maybeFinish() {
    if (!S.round || S.finished || !traceOn()) return;
    if (Object.keys(S.placed).length === S.round.slots.length && !C.traceQueue(order(), S.placed, S.traced).length) complete();
  }
  function layoutBoard() {
    if (!T.L || $('#trace').hidden) return;
    var pad = $('#trPad').getBoundingClientRect(), a = T.L.vbW / T.L.vbH;
    var w = Math.max(10, Math.min(pad.width, pad.height * a)), h = w / a;
    var box = $('#trBox'); box.style.width = w + 'px'; box.style.height = h + 'px';
    T.dpr = Math.min(3, window.devicePixelRatio || 1); T.scale = w / T.L.vbW;
    cv.width = Math.round(w * T.dpr); cv.height = Math.round(h * T.dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    redraw();
  }
  window.addEventListener('resize', layoutBoard);
  if (window.ResizeObserver) new ResizeObserver(function () { layoutBoard(); }).observe($('#trPad'));
  function setT() { cx.setTransform(T.scale * T.dpr, 0, 0, T.scale * T.dpr, 0, 0); cx.lineCap = 'round'; cx.lineJoin = 'round'; }
  function drawStroke(s) {
    var p = s.p; cx.strokeStyle = s.c; cx.lineWidth = s.w; cx.beginPath(); cx.moveTo(p[0][0], p[0][1]);
    if (p.length === 1) cx.lineTo(p[0][0] + 0.1, p[0][1]);
    else if (p.length === 2) cx.lineTo(p[1][0], p[1][1]);
    else { for (var i = 1; i < p.length - 1; i++) { var mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2; cx.quadraticCurveTo(p[i][0], p[i][1], mx, my); } cx.lineTo(p[p.length - 1][0], p[p.length - 1][1]); }
    cx.stroke();
  }
  function redraw() { cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); setT(); T.strokes.forEach(drawStroke); }
  function ptOf(e) { var r = cv.getBoundingClientRect(); return [+((e.clientX - r.left) / T.scale).toFixed(1), +((e.clientY - r.top) / T.scale).toFixed(1)]; }
  cv.addEventListener('pointerdown', function (e) {
    if (T.pid != null || !T.L) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    T.pid = e.pointerId;
    if (T.erase) { T.rub = ptOf(e); rubTo(T.rub); hint(''); return; }
    T.cur = { c: PENS[T.pen].c, w: C.penWidth(T.L, T.penw), g: ++T.gid, p: [ptOf(e)] }; T.strokes.push(T.cur); paintUndo();
    setT(); drawStroke(T.cur); hint('');
  });
  function rubTo(q) {   // 앞 자리(T.rub)에서 q 까지 문지르기 + 지우개 동그라미 옮기기
    var next = C.eraseStrokes(T.strokes, T.rub, q, C.ERASER_R), m = $('#trRub'), d = 2 * C.ERASER_R * T.scale; T.rub = q;
    m.hidden = false; m.style.width = m.style.height = d + 'px'; m.style.transform = 'translate(' + (q[0] * T.scale - d / 2) + 'px,' + (q[1] * T.scale - d / 2) + 'px)';
    if (next !== T.strokes) { T.strokes = next; redraw(); }
  }
  function rubEnd() {   // 다 지웠으면 저절로 펜으로 돌아와 바로 다시 쓸 수 있게
    T.rub = null; $('#trRub').hidden = true; paintUndo();
    if (!T.strokes.length) { setErase(false); hint('깨끗해졌어요. 다시 써 봐요.'); }
  }
  cv.addEventListener('pointermove', function (e) {
    if (e.pointerId === T.pid && T.rub) { e.preventDefault(); rubTo(ptOf(e)); return; }
    if (e.pointerId !== T.pid || !T.cur) return; e.preventDefault();
    var evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || []; if (!evs.length) evs = [e];
    setT(); cx.strokeStyle = T.cur.c; cx.lineWidth = T.cur.w;
    evs.forEach(function (ev) {
      var q = ptOf(ev), p = T.cur.p[T.cur.p.length - 1];
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.5) return;
      T.cur.p.push(q); cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.stroke();
    });
  });
  function penUp(e) { if (e.pointerId !== T.pid) return; T.pid = null; T.cur = null; if (T.rub) rubEnd(); else redraw(); }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { cv.addEventListener(n, penUp); });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  $('#trace').addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });   // 쓰는 동안 화면이 밀리거나 확대되지 않게
  $('#trUndo').addEventListener('click', function () { T.strokes = C.undoStroke(T.strokes); setErase(T.erase && !!T.strokes.length); redraw(); paintUndo(); sfx('pick'); hint(''); });   // 마지막에 쓴 획 하나만
  $('#trClear').addEventListener('click', function () { T.strokes = []; setErase(false); redraw(); paintUndo(); sfx('pick'); hint('깨끗해졌어요. 다시 써 봐요.'); });
  $('#trSay').addEventListener('click', function () { var s = slotOf(T.key); if (s) speak(s.name); });
  $('#trClose').addEventListener('click', traceClose);
  $('#trDone').addEventListener('click', function () {
    if (!T.key) return;
    if (!T.strokes.length && !T.warned) { T.warned = true; hint('점선 글씨 위를 손가락이나 펜으로 따라 써 봐요.'); return; }   // 채점은 안 함: 한 번 더 누르면 그냥 넘어가요
    var key = T.key; S.traced[key] = { font: T.font, strokes: T.strokes.map(function (k) { return { c: k.c, w: k.w, g: k.g, p: k.p }; }) };
    updateSlot(key, true); sfx('ok');
    var s = slotOf(key); say('잘 썼어요! ' + s.name, 'good');
    if (T.seq) {
      var q = C.traceQueue(order(), S.placed, S.traced);
      if (q.length) openTrace(q[0], true); else { closeTrace(); complete(); }
    } else { closeTrace(); maybeFinish(); }
  });

  // ---------- 수준 고르기(쉬움·보통·어려움) ----------
  // 저장: jm.level.tray = {level:1~3}(상황판 level-kit 과 같은 모양) + 기존 jm-tray.level(단계 1~4). 단계 줄에서 바꿔도 둘이 같이 맞춰진다.
  function saveLevel() {
    lsSet(LS_LEVEL, String(S.level));
    var n = C.simpleOfStep(S.level); if (n) lsSet(C.KIT_KEY, C.writeKit(lsGet(C.KIT_KEY), n));
  }
  var PICK_SAY = '오늘은 무엇을 할까요? 급식판 차리기, 낱말 만들기, 칠판 놀이 중에 골라요.';
  function openPick() {
    closeMore(); pickG = S.group; renderLevels(); $('#lvPick').hidden = false;
    var lb = $('#levels [aria-checked=true]') || $('#levels .lpb'); try { lb.focus({ preventScroll: true }); } catch (e) {}
  }
  function closePick() { $('#lvPick').hidden = true; }
  $('#lpSkip').addEventListener('click', closePick);
  $('#lpSay').addEventListener('click', function () { speak(PICK_SAY); });
  $('#lvOpen').addEventListener('click', openPick);
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (!$('#lvPick').hidden) closePick(); closeMore(); });
  $('#lvPick').addEventListener('click', function (e) { if (e.target === this) closePick(); });

  // 「더 보기」: 급식 글자·메뉴 읽어 주기·소리·처음부터 다시
  function closeMore() { $('#tools').classList.remove('open'); $('#moreBtn').setAttribute('aria-expanded', 'false'); }
  $('#moreBtn').addEventListener('click', function () { var on = $('#tools').classList.toggle('open'); this.setAttribute('aria-expanded', String(on)); });
  document.addEventListener('pointerdown', function (e) { if (e.target.closest && !e.target.closest('#tools,#moreBtn')) closeMore(); });
  $('#tools').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && b.id !== 'mute') closeMore(); });   // 소리는 켜졌는지 보이게 그대로 둬요
  $('#bdAgain').addEventListener('click', function () { sfx('pick'); JMTrayBoard.restart(); });

  // ---------- 위 띠 단추 ----------
  $('#levels').addEventListener('click', function (e) {
    var b = e.target.closest('.lv'); if (!b) return; closePick(); sfx('pick');
    if (b.dataset.act) { var same = S.group === pickG && S.act[pickG] === b.dataset.act; setGroup(pickG, b.dataset.act); if (!same) JMTrayBoard.restart(); return; }
    var n = +b.dataset.lv;
    if (n === S.level && S.round) { saveLevel(); setGroup('tray'); return; }   // 차리던 급식판이면 이어서 해요
    S.group = 'tray'; S.level = n; saveLevel(); S.attempt = 0; newRound();
  });
  $('#groups').addEventListener('click', function (e) { var b = e.target.closest('.gp'); if (b && b.dataset.group !== pickG) { sfx('pick'); pickG = b.dataset.group; renderLevels(); $('#groups [aria-checked=true]').focus({ preventScroll: true }); } });
  function go(n, skipWeekend) {   // skipWeekend: 쉬는 날 안내에서는 토·일을 건너뛰어 가까운 평일로
    S.follow = false; var d = C.addDays(S.ymd, n), g = 0;
    while (skipWeekend && C.isWeekend(d) && g++ < 3) d = C.addDays(d, n);
    loadDay(d);
  }
  $('#prevDay').addEventListener('click', function () { go(-1); });
  $('#nextDay').addEventListener('click', function () { go(1); });
  $('#goToday').addEventListener('click', function () { S.follow = !fixed; loadDay(S.today); });
  $('#reset').addEventListener('click', function () { S.attempt++; newRound(); });
  function menuSentence() { return '오늘 급식은 ' + C.SLOT_ORDER.map(function (k) { return C.slotsOf(S.day)[k]; }).filter(Boolean).join(', ') + ' 입니다.'; }
  $('#readAll').addEventListener('click', function () { if (S.day) { speak((S.ymd === S.today ? '' : dayText(S.ymd) + ' ') + menuSentence().replace(/^오늘 급식은/, S.ymd === S.today ? '오늘 급식은' : '급식은')); } });
  $('#doneAgain').addEventListener('click', function () { S.attempt++; newRound(); });
  $('#doneFriend').addEventListener('click', function () { if (S.group !== 'tray') { $('#done').hidden = true; JMTrayBoard.restart(); speak('다음 친구 차례예요!'); return; } S.attempt++; newRound(); say('다음 친구 차례예요! ' + baseMsg(), '', false); speak('다음 친구 차례예요!'); });
  $('#doneNext').addEventListener('click', function () {
    if (S.group !== 'tray') { var l = W.ACTS[S.group], i = l.findIndex(function (a) { return a.id === S.act[S.group]; }); $('#done').hidden = true; setGroup(S.group, l[Math.min(l.length - 1, i + 1)].id); JMTrayBoard.restart(); return; }
    S.level = Math.min(4, S.level + 1); saveLevel(); S.attempt = 0; newRound(); });
  $('#doneClose').addEventListener('click', function () { $('#done').hidden = true; });

  // ---------- 자정 자동 전환 ----------
  setInterval(function () {
    if (!S.follow) return; var t = kstToday();
    if (t !== S.today) { var viewingToday = S.ymd === S.today; S.today = t; if (viewingToday) loadDay(t); else render(); }
  }, 20000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.follow && kstToday() !== S.today) { var v = S.ymd === S.today; S.today = kstToday(); if (v) loadDay(S.today); } });

  // ---------- 낱말 만들기·칠판 놀이(board.js)에 빌려주는 것 ----------
  JMTrayBoard.init({ S: S, C: C, W: W, $: $, esc: esc, sfx: sfx, speak: speak, praise: praise, wireImages: wireImages, lsGet: lsGet, lsSet: lsSet, reduceMotion: reduceMotion,
    photoOf: photoOf, allNames: function () { return allNames; }, trace: function (key) { openTrace(key, false); } });

  // ---------- 시작 ----------
  async function init() {
    paintMute(); renderLevels();
    try { allNames = await fetch('../photos_food.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }); } catch (e) { allNames = []; S.noList = true; }
    if (window.JMPics) { await JMPics.ready(); allNames = JMPics.names('food', allNames); if (allNames.length) S.noList = false; }
    foodCut = {}; allNames.forEach(function (n) { foodCut[n] = true; });
    var tp = window.JMSchool && JMSchool.profile && JMSchool.profile.trayPhotos;   // 학교 전용 식판 사진(배봉초: photos_baebong/*.jpg + data/baebong/photo-names.json)
    if (tp && tp.base && tp.names) {
      try {
        var nm = await fetch(tp.names, { cache: 'no-cache' }).then(function (r) { return r.json(); });
        if (window.JMPics && tp.base === 'photos_shared/') nm = JMPics.names('shared', nm);
        schoolPhotos = {}; nm.forEach(function (n) { schoolPhotos[n] = tp.base + encodeURIComponent(n) + (tp.ext || '.jpg'); });
        allNames = allNames.concat(nm.filter(function (n) { return !foodCut[n]; }));   // 4단계 헷갈리는 그림 후보에도 넣음
      } catch (e) { schoolPhotos = null; }
      if (tp.alias) { try { var al = await fetch(tp.alias, { cache: 'no-cache' }).then(function (r) { return r.json(); }); schoolAlias = al && al.aliases && typeof al.aliases === 'object' ? al.aliases : null; } catch (e) { schoolAlias = null; } }
    }
    window.__tray = { S: S, C: C, T: T, W: W };
    if (W.actOf(Q.get('act'))) { S.group = Q.get('act')[0] === 'w' ? 'word' : 'play'; S.act[S.group] = Q.get('act'); }   // ?act=w4 처럼 바로 열기
    loadDay(S.today);
    if (!Q.has('act') && !Q.has('level') && Q.get('pick') !== '0') openPick();   // 시작 화면: 수준 고르기(?level= 로 열면 건너뜀, 「그대로 시작」·바깥·Esc 로도 건너뜀)
  }
  init();
})();
