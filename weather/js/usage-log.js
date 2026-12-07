/*
 * usage-log.js — 상황판 사용 기록(통계용, 이 기기에만 저장) · 서울정문학교
 * ------------------------------------------------------------------------
 * 무엇을 모으나: 상황판이 켜져 보이던 시간(시간대마다 초), 정이·무니 메뉴 열기, 메뉴 버튼, 창(팝업) 열기,
 *   음성 안내·버튼 소리 횟수, 학습지·PPT 내려받기, 학습 활동 단계, 그날 화면 날씨(분).
 * 개인정보 없음: 이 기기의 반 이름(예: 초6-1)만 붙여요. 학생 이름·사진·입력 글은 저장하지 않아요.
 * 저장: localStorage 'jm-weather.usage.v1' — 날짜(하루) 묶음, 최근 120일만 남겨요(작게 유지).
 *
 * 다른 화면·팀에서 기록 남기기(둘 중 하나):
 *   window.UsageLog && UsageLog.log('activity', 'calendar_done');
 *   document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'activity', detail: 'calendar_step' } }));
 *   type 예: activity(학습 활동 단계·완료) · download(학습지·PPT) · video(영상 보기) · popup · btn
 *   detail 은 짧은 영문/한글 이름(40자까지). 학생 이름은 넣지 마세요.
 *
 * 점검용: 주소에 ?stats=demo → 그럴듯한 연습 자료(기기에 저장하지 않음, 실제 기록도 건드리지 않음)
 */
(function (global) {
  'use strict';
  var KEY = 'jm-weather.usage.v1';
  var KEEP_DAYS = 120, MAX_KEYS = 160;
  var Q = new URLSearchParams(location.search);
  var DEMO = Q.get('stats') === 'demo';
  var mem = null; // 연습 자료(데모)일 때만 쓰는 메모리 저장소

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function pd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function now() { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); }

  // ───────── 저장소 ─────────
  function blank() { return { v: 1, dev: '', days: {} }; }
  function load() {
    if (DEMO) { if (!mem) mem = demoData(); return mem; }
    try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.days) return j; } catch (e) {}
    return blank();
  }
  function prune(st) {
    var lim = new Date(now()); lim.setDate(lim.getDate() - KEEP_DAYS); var cut = ymd(lim);
    Object.keys(st.days).forEach(function (k) { if (k < cut) delete st.days[k]; });
  }
  function save(st) {
    if (DEMO) { mem = st; return; }
    prune(st);
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 저장소가 가득 차면 오래된 절반을 지우고 한 번 더 */
      try { var ks = Object.keys(st.days).sort(); ks.slice(0, Math.floor(ks.length / 2)).forEach(function (k) { delete st.days[k]; }); localStorage.setItem(KEY, JSON.stringify(st)); } catch (e2) {}
    }
  }
  function day(st, d) {
    var k = ymd(d || now());
    var o = st.days[k] || (st.days[k] = { s: [], c: {}, w: {} });
    if (!o.s) o.s = []; if (!o.c) o.c = {}; if (!o.w) o.w = {};
    var cl = classLabel(); if (cl) o.k = cl;
    return o;
  }
  function deviceId(st) {
    if (!st.dev) st.dev = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    return st.dev;
  }

  // 이 기기의 반 이름(예: 초6-1) — 시간표 모듈 설정(jm-weather.tt.class)에서 읽어요
  var PREFIX = { '초등': '초', '중학': '중', '고등': '고', '전공과': '전공' };
  function classLabel() {
    try { if (global.JMClassUser) return JMClassUser.statLabel() || ''; } catch (e) {} // 담임 「초6-1」 · 교과 선생님 「교과 음악(초)」(js/class-user.js)
    try {
      var core = global.JMTT && JMTT.core;
      if (core && core.getClass) { var c = core.getClass(); return c ? core.formatClassLabel(c) : ''; }
      var j = JSON.parse(localStorage.getItem('jm-weather.tt.class') || 'null');
      if (j && PREFIX[j.course] && j.grade > 0 && j.classNo > 0) return PREFIX[j.course] + (+j.grade) + '-' + (+j.classNo);
    } catch (e) {}
    return '';
  }

  // ───────── 기록 ─────────
  function clean(s, n) { return String(s == null ? '' : s).replace(/[^0-9A-Za-z가-힣_. \-]/g, '').trim().slice(0, n); }
  function keyOf(type, detail) {
    var t = clean(type, 20).toLowerCase().replace(/[^a-z_]/g, ''); if (!t) return '';
    var d = clean(detail, 40);
    return d ? t + ':' + d : t;
  }
  function log(type, detail, n) {
    var k = keyOf(type, detail); if (!k) return;
    var st = load(), o = day(st);
    if (o.c[k] == null && Object.keys(o.c).length >= MAX_KEYS) k = 'other';
    o.c[k] = (o.c[k] || 0) + (n > 0 ? Math.min(+n, 1000) : 1);
    save(st);
    emit();
  }
  var listeners = [];
  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }

  // ───────── 켜져 보이던 시간(시간대마다) ─────────
  var T = { last: 0, pend: {}, wpend: {} };
  function sceneState() { var s = global.Scene && Scene.state; return /^[a-z_]{2,20}$/.test(s || '') ? s : ''; }
  function tickTime() {
    var t = Date.now();
    if (document.visibilityState === 'visible' && T.last) {
      var dt = Math.round((t - T.last) / 1000);
      if (dt > 0 && dt <= 90) { // 잠든 사이(긴 간격)는 세지 않아요
        var d = now(), k = ymd(d) + '-' + d.getHours();
        T.pend[k] = (T.pend[k] || 0) + dt;
        var w = sceneState(); if (w) { var wk = ymd(d) + '-' + w; T.wpend[wk] = (T.wpend[wk] || 0) + dt; }
      }
    }
    T.last = document.visibilityState === 'visible' ? t : 0;
  }
  function flushTime() {
    tickTime();
    var ks = Object.keys(T.pend), ws = Object.keys(T.wpend); if (!ks.length && !ws.length) return;
    var st = load();
    ks.forEach(function (k) {
      var p = k.split('-'), o = day(st, pd(p[0])), h = +p[1];
      for (var i = o.s.length; i < 24; i++) o.s[i] = 0;
      o.s[h] = Math.min(3600, (o.s[h] || 0) + T.pend[k]);
    });
    ws.forEach(function (k) { var p = k.split('-'), o = day(st, pd(p[0])); o.w[p[1]] = (o.w[p[1]] || 0) + T.wpend[k]; });
    T.pend = {}; T.wpend = {};
    trimZeros(st);
    save(st); emit();
  }
  function trimZeros(st) { Object.keys(st.days).forEach(function (k) { var s = st.days[k].s; while (s && s.length && !s[s.length - 1]) s.pop(); }); }

  // ───────── 자동 연결(상황판 화면) — app.js 를 거의 고치지 않고 화면 변화를 지켜봐요 ─────────
  var lastBtn = { id: '', t: 0 };
  function watchAttr(el, attr, fn) { if (!el || !global.MutationObserver) return; new MutationObserver(function () { fn(el); }).observe(el, { attributes: true, attributeFilter: [attr] }); }
  function hookBoard() {
    var $ = function (id) { return document.getElementById(id); };
    log('board', 'open');
    // 정이·무니 메뉴(하단 바) 열기
    var barOpen = false;
    watchAttr($('bar'), 'class', function (el) { var o = el.classList.contains('open'); if (o && !barOpen) log('bar', 'open'); barOpen = o; });
    // 메뉴 버튼(0.8초 잠금과 같게 두 번 세지 않아요)
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('#barBtns .bar-btn'); if (!b || !b.dataset.id) return;
      var t = Date.now(); if (lastBtn.id === b.dataset.id && t - lastBtn.t < 800) return;
      lastBtn = { id: b.dataset.id, t: t }; log('btn', b.dataset.id);
    }, true);
    // 창(팝업): 상황판 공용 창의 이름(날씨 자세히·오늘 공기·달력·시간표·출처 …)
    var modalOpen = false;
    watchAttr($('modal'), 'hidden', function (el) {
      var o = !el.hidden;
      if (o && !modalOpen) log('popup', (global.JMBoard && JMBoard.modalName && JMBoard.modalName()) || 'popup');
      modalOpen = o;
    });
    var sndOpen = false; // 설정(소리) 메뉴
    watchAttr($('sndMenu'), 'hidden', function (el) { var o = !el.hidden; if (o && !sndOpen) log('popup', 'settings'); sndOpen = o; });
    var hrsOpen = false; // 시간대별 날씨 띠
    watchAttr($('hours'), 'class', function (el) { var o = el.classList.contains('open'); if (o && !hrsOpen) log('popup', 'hours'); hrsOpen = o; });
    if ($('led')) $('led').addEventListener('click', function () { log('popup', 'led'); }, true);
    // 관리 화면(선생님용)이 열린 횟수만(비밀번호·내용은 보지 않아요)
    var admOpen = false;
    if (global.MutationObserver) new MutationObserver(function () { var o = document.body.classList.contains('adm-open'); if (o && !admOpen) log('popup', 'admin'); admOpen = o; }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    // 음성 안내·버튼 소리 횟수(소리 모듈의 함수를 감싸요 — 실제 재생은 그대로)
    var WS = global.WeatherSound;
    if (WS && !WS.__usage) {
      WS.__usage = true;
      [['speak', 'voice', 'speak'], ['speakWeather', 'voice', 'weather'], ['chime', 'sound', 'chime']].forEach(function (f) {
        var orig = WS[f[0]]; if (typeof orig !== 'function') return;
        WS[f[0]] = function () { try { log(f[1], f[2]); } catch (e) {} return orig.apply(this, arguments); };
      });
    }
    // 켜져 보이던 시간
    T.last = document.visibilityState === 'visible' ? Date.now() : 0;
    setInterval(tickTime, 15000);
    addEventListener('jm-class-change', function () { if (DEMO) return; var st = load(), o = day(st), k = classLabel(); if (!k) delete o.k; save(st); }); // 반·사용자를 바꾸면 오늘 기록의 반 이름도 바로
    setInterval(flushTime, 60000);
    document.addEventListener('visibilitychange', flushTime);
    addEventListener('pagehide', flushTime);
  }
  function hookCommon() {
    // 다른 팀(달력 활동 등): document.dispatchEvent(new CustomEvent('jm-usage', {detail:{type, detail}}))
    document.addEventListener('jm-usage', function (e) { var d = e && e.detail; if (d && d.type) log(d.type, d.detail, d.n); });
    // 내려받기 링크(학습지·PPT·PDF·한글 파일) — 화면 링크와, 코드가 만든 <a download>.click() 모두
    document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href]'); if (a) dlLog(a); }, true);
    try {
      var AP = global.HTMLAnchorElement && HTMLAnchorElement.prototype, oc = AP && AP.click;
      if (oc && !AP.__usage) { AP.__usage = true; AP.click = function () { try { if (!this.isConnected) dlLog(this); } catch (e) {} return oc.apply(this, arguments); }; } // 문서에 붙은 링크는 위 click 이 세요
    } catch (e) {}
    // 학습지 페이지: 인쇄(=학습지 내려받기)
    if (!isBoard()) addEventListener('beforeprint', function () { log('download', (document.documentElement.getAttribute('data-usage-page') || pageName()) + '_print'); });
  }
  var EXT = /\.(pptx?|pdf|hwpx?|docx?|xlsx?|csv|png|jpe?g|zip)(\?|#|$)/i;
  function dlLog(a) {
    var dn = a.getAttribute('download'), h = a.getAttribute('href') || '';
    if (dn != null && /상황판_사용기록/.test(dn)) return; // 통계 CSV 내보내기는 세지 않아요
    var m = EXT.exec(dn || '') || EXT.exec(h);
    if (dn != null || (m && !/^(javascript|mailto):/i.test(h))) log('download', m ? m[1].toLowerCase().replace('jpeg', 'jpg') : 'file');
  }
  function pageName() { // /weather/worksheet/worksheet.html → worksheet · /calendar/print.html → calendar
    var p = location.pathname.replace(/\/(index\.html)?$/, '').split('/'), last = (p[p.length - 1] || '').replace(/\.html$/, '');
    if (/^(print|index)$/.test(last) && p.length > 1) last = p[p.length - 2];
    return clean(last || 'page', 20) || 'page';
  }
  function isBoard() { return !!(document.getElementById('bar') && document.getElementById('mascot') && document.getElementById('stage')); }

  // ───────── 내보내기 · 지우기 · 학교 전체로 보내기 ─────────
  var NAMES = {
    'board:open': '상황판 켜기', 'wx:fail_timeout': '날씨 못 받음: 시간초과', 'wx:fail_blocked': '날씨 못 받음: 네트워크 오류(차단 추정)', 'wx:fail_429': '날씨 못 받음: 요청 한도(429)', 'wx:fail_http': '날씨 못 받음: 서버 오류', 'wx:fail_format': '날씨 못 받음: 응답 이상', 'wx:fail_other': '날씨 못 받음: 기타', 'wx:ok_retry': '날씨 받음: 다시 시도 끝에', 'wx:ok_proxy': '날씨 받음: 서버 경유', 'wx:stale_used': '날씨: 저장된 값 사용', 'wx:sample': '날씨: 예시(못 받았어요)', 'bar:open': '정이·무니 메뉴 열기',
    'btn:btn_weather': '메뉴: 날씨', 'btn:btn_outfit': '메뉴: 옷차림', 'btn:btn_dust': '메뉴: 미세먼지', 'btn:btn_meal': '메뉴: 급식', 'btn:btn_timetable': '메뉴: 시간표',
    'btn:btn_calendar': '메뉴: 달력', 'btn:btn_daily': '메뉴: 하루 일과', 'btn:btn_worksheet': '메뉴: 학습지', 'btn:btn_credits': '메뉴: 출처', 'btn:btn_stats': '메뉴: 통계', 'btn:btn_install': '메뉴: 앱 설치', 'popup:install': '창: 앱 설치', 'btn:install_go': '앱 설치 단추', 'btn:install_file': '바로가기 파일 받기', 'install:done': '앱 설치 완료', 'btn:btn_admin': '메뉴: 관리', 'btn:btn_gallery': '메뉴: 에이랩',
    'popup:detail': '창: 날씨 자세히', 'popup:hours': '창: 시간대별 날씨', 'popup:dust': '창: 오늘 공기', 'popup:outfit': '창: 옷차림', 'popup:calendar': '창: 달력', 'popup:timetable': '창: 시간표',
    'popup:led': '정문 소식(전광판)', 'popup:settings': '창: 설정(소리)', 'popup:credits': '창: 출처', 'popup:soon': '창: 준비 중', 'popup:stats': '창: 통계', 'popup:admin': '관리 화면',
    'voice:speak': '음성 안내', 'voice:weather': '음성 안내(날씨)', 'sound:chime': '버튼 소리',
    'download:worksheet_print': '학습지 인쇄', 'download:calendar_print': '달력 학습지 인쇄', 'download:timetable_print': '시간표 인쇄', 'download:pptx': 'PPT 내려받기', 'download:ppt': 'PPT 내려받기', 'download:pdf': 'PDF 내려받기',
    'calendar:view_month': '달력: 달 보기', 'calendar:view_week': '달력: 주 보기', 'calendar:class_add': '달력: 우리 반 일정 넣음', 'calendar:class_edit': '달력: 우리 반 일정 고침', 'calendar:class_del': '달력: 우리 반 일정 지움', 'calendar:class_unlock': '달력: 고치기 열기', 'calendar:backup_export': '달력: 백업 내려받기', 'calendar:backup_import': '달력: 백업 불러오기',
    'activity:calendar_step': '달력 활동 단계', 'activity:calendar_done': '달력 활동 완료',
    'timetable_activity:level-1': '시간표 활동 1단계', 'timetable_activity:level-2': '시간표 활동 2단계', 'timetable_activity:level-3': '시간표 활동 3단계', 'timetable_activity:level-4': '시간표 활동 4단계',
    'outfit_activity:level-1': '옷 입히기 1단계(쉬움)', 'outfit_activity:level-2': '옷 입히기 2단계(보통)', 'outfit_activity:level-3': '옷 입히기 3단계(도전)', 'outfit_activity:done': '옷 입히기 완료',
    'btn:bundle:wx_quiz': '날씨 학습 모음 › 날씨 고르기', 'btn:bundle:wx_detail': '날씨 학습 모음 › 오늘의 날씨', 'btn:bundle:wx_hours': '날씨 학습 모음 › 시간별 날씨', 'btn:bundle:wx_sheet': '날씨 학습 모음 › 날씨 학습지', 'btn:bundle:of_dress': '날씨 학습 모음 › 오늘 뭐 입을까?', 'btn:bundle:of_act': '날씨 학습 모음 › 옷 입혀 봐요', 'btn:bundle:of_sheet': '날씨 학습 모음 › 옷차림 학습지', 'btn:bundle:of_ppt': '날씨 학습 모음 › 옷차림 PPT', 'btn:bundle:of_now': '날씨 학습 모음 › 오늘의 옷차림', 'btn:bundle:dust': '날씨 학습 모음 › 오늘 공기', 'btn:bundle:dust_ws': '날씨 학습 모음 › 공기 학습지', 'btn:bundle:dust_vid': '날씨 학습 모음 › 영상', 'btn:bundle:wx_snd': '날씨 학습 모음 › 소리 설정', 'btn:bundle:wx_cred': '날씨 학습 모음 › 출처', 'btn:wxbundle_strip': '날씨 학습 칩(시간 띠)', 'popup:bundle_weather': '날씨 학습 모음 창', 'btn:wxquiz_bundle': '날씨 고르기 단추(날씨 학습 모음)', 'btn:wxquiz_detail': '날씨 고르기 단추(날씨 창)', 'btn:wxquiz_strip': '날씨 고르기 단추(시간 띠)', 'weather_quiz:done': '날씨 고르기 끝까지 함',
    'btn:btn_dayopen': '메뉴: 하루 열기', 'popup:dayopen': '창: 하루 열기', 'btn:dayopen_start': '하루 열기 시작', 'btn:dayopen_next': '하루 열기 › 다음', 'btn:dayopen_prev': '하루 열기 › 이전', 'btn:dayopen_stop': '하루 열기 › 끝내기', 'btn:dayopen_edit': '하루 열기 › 바꾸기', 'btn:dayopen_chip': '하루 열기 알림 칩', 'activity:dayopen_done': '하루 열기 끝까지 함', 'popup:dayopen_meal': '하루 열기 › 오늘의 급식(안 창)', 'popup:dayopen_site': '하루 열기 › 인터넷 사이트(안 창)', 'btn:dayopen_site_tab': '하루 열기 › 인터넷 사이트 새 탭으로',
    'popup:tray': '급식판 차리기 열기', 'btn:bundle:tray': '학습 모음 › 급식판 차리기', 'popup:recess_card': '쉬는 시간 안내(큰 창)', 'popup:recess_banner': '쉬는 시간 안내(배너)', 'btn:recess_close': '쉬는 시간 안내 닫기',
    'weather_quiz:right-wx': '날씨 고르기: 날씨 맞힘', 'weather_quiz:right-tp': '날씨 고르기: 기온 맞힘', 'weather_quiz:wrong-wx': '날씨 고르기: 날씨 틀림', 'weather_quiz:wrong-tp': '날씨 고르기: 기온 틀림'
  };
  var WEATHER = { clear: '맑음', mostly_cloudy: '구름 많음', cloudy: '흐림', rain: '비', shower: '소나기', snow: '눈', dust_bad: '미세먼지 나쁨' };
  function nameOf(k) {
    if (NAMES[k]) return NAMES[k];
    var p = k.split(':'), t = p[0], d = p.slice(1).join(':');
    var T0 = { btn: '메뉴', popup: '창', download: '내려받기', activity: '학습 활동', video: '영상 보기', voice: '음성', sound: '소리', timetable_activity: '시간표 활동', calendar_activity: '달력 활동', outfit_activity: '옷 입히기', weather_quiz: '날씨 고르기' }[t];
    return T0 ? T0 + (d ? ': ' + d : '') : k;
  }
  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function csv() {
    var st = load(), WD = ['일', '월', '화', '수', '목', '금', '토'], rows = [['날짜', '요일', '반', '종류', '항목', '코드', '값']];
    Object.keys(st.days).sort().forEach(function (k) {
      var o = st.days[k], d = pd(k), ds = k.slice(0, 4) + '-' + k.slice(4, 6) + '-' + k.slice(6, 8), w = WD[d.getDay()], cl = o.k || '';
      (o.s || []).forEach(function (sec, h) { if (sec) rows.push([ds, w, cl, '사용 시간(분)', pad(h) + '시', 'min_' + pad(h), Math.round(sec / 6) / 10]); });
      Object.keys(o.c || {}).sort().forEach(function (c) { rows.push([ds, w, cl, '횟수', nameOf(c), c, o.c[c]]); });
      Object.keys(o.w || {}).forEach(function (s) { rows.push([ds, w, cl, '화면 날씨(분)', WEATHER[s] || s, 'weather_' + s, Math.round(o.w[s] / 6) / 10]); });
    });
    return '﻿' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  }
  function downloadCsv() {
    flushTime();
    var blob = new Blob([csv()], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '상황판_사용기록_' + (classLabel() || '이기기') + '_' + ymd(new Date()) + (DEMO ? '_연습자료' : '') + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return a.download;
  }
  function clear() {
    T.pend = {}; T.wpend = {};
    if (DEMO) { mem = blank(); emit(); return; }
    var st = load(), dev = st.dev; // 기기 번호(학교 전체 통계에서 같은 기기 덮어쓰기용)만 남겨요
    try { localStorage.setItem(KEY, JSON.stringify({ v: 1, dev: dev || '', days: {} })); } catch (e) {}
    emit();
  }
  // 학교 전체 통계로 보낼 하루 묶음(반 이름 + 숫자만). n일(기본 35일)
  function aggregates(n) {
    flushTime();
    var st = load(), lim = new Date(now()); lim.setDate(lim.getDate() - (n || 35)); var cut = ymd(lim), out = [];
    Object.keys(st.days).sort().forEach(function (k) {
      if (k < cut) return;
      var o = st.days[k], min = Math.round((o.s || []).reduce(function (a, b) { return a + (b || 0); }, 0) / 60);
      var w = {}; Object.keys(o.w || {}).forEach(function (s) { w[s] = Math.round(o.w[s] / 60); });
      out.push({ d: k, min: min, h: (o.s || []).map(function (s) { return Math.round((s || 0) / 60); }), c: o.c || {}, w: w });
    });
    var dev = deviceId(st); if (!DEMO) save(st);
    return { action: 'statPush', dev: dev, cls: classLabel() || '반 없음', app: global.APP_V || '', days: out };
  }
  function push() {
    if (DEMO) return Promise.reject(new Error('연습 자료는 보내지 않아요.'));
    var NV = global.Notices; if (!NV || !NV.apiUrl()) return Promise.reject(new Error('소식 웹 앱 주소가 없어요.'));
    var body = aggregates(35);
    if (!body.days.length) return Promise.reject(new Error('보낼 기록이 아직 없어요.'));
    return NV.post(body).then(function (j) {
      if (!j || !j.ok) throw new Error((j && j.message) || '웹 앱이 받지 못했어요.');
      var st = load(); st.pushed = ymd(new Date()); save(st);
      return { days: body.days.length, cls: body.cls };
    });
  }

  // ───────── 연습 자료(?stats=demo) — 기기에 저장하지 않아요 ─────────
  function demoData() {
    var seed = 20261202; function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
    var st = { v: 1, dev: 'demo', days: {} }, today = now(), states = ['clear', 'clear', 'clear', 'mostly_cloudy', 'mostly_cloudy', 'cloudy', 'rain', 'snow', 'dust_bad'];
    var feats = [['popup:detail', 3.2], ['popup:hours', 2.4], ['popup:dust', 1.6], ['popup:timetable', 2.8], ['popup:calendar', 1.4], ['popup:led', 1.1], ['popup:outfit', 1.8], ['btn:btn_meal', 1.5], ['popup:settings', 0.4], ['popup:credits', 0.15], ['btn:btn_worksheet', 0.5]];
    var btnOf = { 'popup:hours': 'btn:btn_weather', 'popup:dust': 'btn:btn_dust', 'popup:timetable': 'btn:btn_timetable', 'popup:calendar': 'btn:btn_calendar', 'popup:outfit': 'btn:btn_outfit', 'popup:credits': 'btn:btn_credits' };
    for (var i = 119; i >= 0; i--) {
      var d = new Date(today); d.setDate(d.getDate() - i);
      var wd = d.getDay(), k = ymd(d), school = wd >= 1 && wd <= 5;
      var holiday = (d.getMonth() === 9 && (d.getDate() === 3 || d.getDate() === 9)) || (d.getMonth() === 8 && d.getDate() >= 24 && d.getDate() <= 26); // 개천절·한글날·추석 무렵
      if (!school || holiday) { if (rnd() < 0.08) st.days[k] = { s: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 600 + Math.round(rnd() * 900)], c: { 'board:open': 1 }, w: { clear: 900 } }; continue; }
      var grow = 0.55 + 0.45 * (1 - i / 120), s = [], c = {}, w = {};
      for (var h = 0; h < 24; h++) {
        var base = h === 8 ? 0.35 : h === 9 ? 0.95 : h === 10 ? 0.7 : h === 11 ? 0.55 : h === 12 ? 0.85 : h === 13 ? 0.5 : h === 14 ? 0.4 : h === 15 ? 0.2 : 0;
        if (wd === 1 && h === 9) base = 1; if (wd === 3 && h >= 13) base *= 0.4; if (wd === 5 && h >= 12) base *= 0.7;
        s[h] = base ? Math.round(Math.min(3600, base * grow * (0.6 + rnd() * 0.5) * 3600)) : 0;
      }
      while (s.length && !s[s.length - 1]) s.pop();
      var st0 = states[Math.floor(rnd() * states.length)], tot = s.reduce(function (a, b) { return a + b; }, 0);
      if (d.getMonth() <= 9 && st0 === 'snow') st0 = 'rain';
      w[st0] = Math.round(tot * 0.8); if (rnd() < 0.4) w.cloudy = (w.cloudy || 0) + Math.round(tot * 0.2);
      var bars = Math.round((3 + rnd() * 6) * grow * (st0 === 'rain' || st0 === 'snow' ? 1.3 : 1)); c['bar:open'] = bars; c['board:open'] = 1 + Math.round(rnd());
      feats.forEach(function (f) {
        var n = Math.round(f[1] * grow * (0.4 + rnd() * 1.2) * (f[0] === 'popup:dust' && st0 === 'dust_bad' ? 2.5 : 1) * (f[0] === 'popup:outfit' && (st0 === 'rain' || st0 === 'snow') ? 1.8 : 1));
        if (n > 0) { c[f[0]] = n; if (btnOf[f[0]]) c[btnOf[f[0]]] = Math.max(1, n - (rnd() < 0.5 ? 1 : 0)); if (f[0] === 'btn:btn_meal' || f[0] === 'btn:btn_worksheet') c[f[0]] = n; }
      });
      c['voice:weather'] = Math.round(2 + rnd() * 4); c['voice:speak'] = Math.round(6 + rnd() * 10); c['sound:chime'] = Math.round(10 + rnd() * 14);
      if (rnd() < 0.3) c['download:worksheet_print'] = 1 + Math.round(rnd());
      if (rnd() < 0.12) c['download:pptx'] = 1;
      if (i < 24) { c['activity:calendar_step'] = Math.round(2 + rnd() * 5); if (rnd() < 0.7) c['activity:calendar_done'] = 1 + Math.round(rnd() * 1.4); }
      if (rnd() < 0.18 && i < 60) c['video:weather_song'] = 1 + Math.round(rnd());
      if (i < 10 && rnd() < 0.5) c['timetable_activity:level-' + (1 + Math.floor(rnd() * 4))] = 1;
      st.days[k] = { s: s, c: c, w: w, k: '초6-1' };
    }
    return st;
  }

  function init() {
    hookCommon();
    if (isBoard()) hookBoard();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  global.UsageLog = {
    log: log, flush: flushTime, data: function () { flushTime(); return load(); }, clear: clear, csv: csv, downloadCsv: downloadCsv,
    aggregates: aggregates, push: push, classLabel: classLabel, nameOf: nameOf, NAMES: NAMES, WEATHER: WEATHER,
    onChange: function (f) { listeners.push(f); }, ymd: ymd, parseYmd: pd, isDemo: DEMO, KEY: KEY
  };
})(window);
