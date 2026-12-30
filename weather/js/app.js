/*
 * app.js — 정문학교 상황판 화면 동작 (서울정문학교)
 * 그림·버튼 목록은 파일로 바꿀 수 있어요(코드 수정 없이 교체):
 *   img/mascot/mascot_rect.json  마스코트 자리·움직임 그림·날씨 소품
 *   img/people/people.json       옷차림 사람 그림(정이만/무니만) — 고르는 기준은 js/temp-bands.js(4칸)
 *   bar/bar_spec.json            숨은 하단 바 버튼
 */
(function () {
  'use strict';
  var CFG = window.WEATHER_CONFIG || {};
  var WS = window.WeatherSound || null;
  var $ = function (id) { return document.getElementById(id); };
  var LS = 'jm-weather.';
  var Q = new URLSearchParams(location.search);
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var SEASON_WORD = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
  var SEASON_SVG = {
    winter: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#2F8FD0" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 3.8L12 6l2.5-2.2M9.5 20.2L12 18l2.5 2.2M3.9 10.2l3.1-.9-.6-3.2M20.1 13.8l-3.1.9.6 3.2M3.9 13.8l3.1.9-.6 3.2M20.1 10.2l-3.1-.9.6-3.2"/></svg>',
    spring: '<svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"><g fill="#F59AB8" stroke="#E0688F" stroke-width="1"><circle cx="12" cy="6.5" r="3.6"/><circle cx="17.2" cy="10.3" r="3.6"/><circle cx="15.2" cy="16.4" r="3.6"/><circle cx="8.8" cy="16.4" r="3.6"/><circle cx="6.8" cy="10.3" r="3.6"/></g><circle cx="12" cy="12" r="2.6" fill="#FFD45C"/></svg>',
    summer: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#F29A00" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="#FFC93C"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
    autumn: '<svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l1.8 4.2 3.6-1.6-.9 4 4.3.6-3 3 2.2 2.2-4.2.6.4 4.1L12 17l-4.2 2.1.4-4.1-4.2-.6 2.2-2.2-3-3 4.3-.6-.9-4 3.6 1.6z" fill="#F07B2C" stroke="#C4561A" stroke-width="1" stroke-linejoin="round"/><path d="M12 17v5" stroke="#8A4A1C" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  var X_SVG = '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  // 미세먼지 얼굴: 서울정문학교 자체 제작(기상청 아이콘 풍) — 기상청·에어코리아 그림은 쓰지 않아요
  var DUST_FACE = { 0: 'img/icons/dust_kma/dust_normal.png', 1: 'img/icons/dust_kma/dust_good.png', 2: 'img/icons/dust_kma/dust_normal.png', 3: 'img/icons/dust_kma/dust_bad.png', 4: 'img/icons/dust_kma/dust_verybad.png' };
  var DUST_BG = { 0: '#F1F1F1', 1: '#EAF3FB', 2: '#E8F7EC', 3: '#FFF0E0', 4: '#FDECEC' };

  var NEON_SEASON = { // 네온 간판용 선 그림(그림 문자 대신)
    // 겨울: 털모자(눈·비처럼 날씨로 읽히지 않게) / 여름: 수박 조각(해 그림 대신)
    winter: '<svg viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.8 15.5a7.2 7.2 0 0 1 14.4 0"/><path d="M3.8 15.5h16.4v4.6H3.8z"/><circle cx="12" cy="6" r="1.9"/><path d="M9.5 15.5v4.6M14.5 15.5v4.6" stroke-width="1.2"/></svg>',
    spring: '<svg viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8"><circle cx="12" cy="6.5" r="3.4"/><circle cx="17.2" cy="10.3" r="3.4"/><circle cx="15.2" cy="16.4" r="3.4"/><circle cx="8.8" cy="16.4" r="3.4"/><circle cx="6.8" cy="10.3" r="3.4"/><circle cx="12" cy="12" r="1.8"/></svg>',
    summer: '<svg viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 9h18.4a9.2 9.2 0 0 1-18.4 0z"/><path d="M5.6 9a6.4 6.4 0 0 0 12.8 0" stroke-width="1.3"/><path d="M9 12.2v.1M12 14.2v.1M15 12.2v.1" stroke-width="2.4"/></svg>',
    autumn: '<svg viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M12 2l1.8 4.2 3.6-1.6-.9 4 4.3.6-3 3 2.2 2.2-4.2.6.4 4.1L12 17l-4.2 2.1.4-4.1-4.2-.6 2.2-2.2-3-3 4.3-.6-.9-4 3.6 1.6z"/><path d="M12 17v5"/></svg>'
  };
  var SEASON_NEON = { winter: '#7FD8FF', spring: '#FF8FD0', summer: '#FFD24A', autumn: '#FF9A4A' };
  var DUST_LAMP = { 1: '#3E8EF0', 2: '#22C55E', 3: '#FF9A1F', 4: '#F03A2E' };
  var DUST_WORDS = { 1: '좋음', 2: '보통', 3: '나쁨', 4: '매우나쁨' };

  var S = { chipsFirst: true, stripOpen: false, sceneArt: {}, neonI: 0, news: null, board: null, day: 'today', sel: 0, season: 'winter', soundOn: false, mascot: null, people: null, bar: null, barOpen: false, barOpenedAt: 0, barTimer: 0, modal: null, lock: 0 };

  function V(u) { return window.APP_V && u && !/^https?:/.test(u) ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + window.APP_V : u; } // 캐시 새로고침
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // 답이 없는 요청은 제한 시간 뒤 실패로(js/news.js JMTimeout) — 느린 무선에서 끝없이 기다리지 않게
  function TMO(p, ms) { return window.JMTimeout ? window.JMTimeout(p, ms) : p; }
  function getJSON(url, fallback) {
    return TMO(fetch(V(url), { cache: 'no-cache' }), 12000).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return fallback; });
  }

  // 점검용: ?time=22:30 이면 그 시각인 것처럼 보여 줘요(시계·시간대·오늘/내일)
  var TIME_OV = /^\d{1,2}:\d{2}$/.test(Q.get('time') || '') ? Q.get('time').split(':').map(Number) : null;
  var DATE_OV = /^(\d{4})-(\d{2})-(\d{2})$/.exec(Q.get('date') || ''); // 점검용: ?date=2026-12-05
  function now() { var d = new Date(); if (DATE_OV) d.setFullYear(+DATE_OV[1], +DATE_OV[2] - 1, +DATE_OV[3]); if (TIME_OV) d.setHours(TIME_OV[0], TIME_OV[1], 0, 0); return d; }

  // ===== 해 뜨고 지는 시각 → 새벽·낮·노을·밤 =====
  function solarTimes(d) { // 자료가 없을 때 쓰는 간단 계산(학교 위치, 오차 몇 분)
    var KC = (CFG && CFG.kma) || {}, NOLL = !!(window.JMSchool && JMSchool.strict) && !(typeof KC.lat === 'number' && typeof KC.lon === 'number'); // 닫힌 실패(2026-12-08): 정문이 아닌 학교의 좌표가 없으면 정문 좌표 대신 나라 가운데(36.5, 127.8)로 어림 계산
    var lat = (typeof KC.lat === 'number' ? KC.lat : NOLL ? 36.5 : 37.4616) * Math.PI / 180, lon = typeof KC.lon === 'number' ? KC.lon : NOLL ? 127.8 : 126.9164, tz = 9; // 학교 프로필 좌표
    var start = new Date(d.getFullYear(), 0, 0), N = Math.floor((d - start) / 86400000);
    var g = 2 * Math.PI / 365 * (N - 1);
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var ha = Math.acos(Math.cos(90.833 * Math.PI / 180) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl)) * 180 / Math.PI;
    var noon = 720 - 4 * lon - eq + tz * 60;
    return { rise: noon - 4 * ha, set: noon + 4 * ha }; // 하루 중 몇 분째
  }
  function minutesOf(iso) { var m = /T(\d{2}):(\d{2})/.exec(iso || ''); return m ? +m[1] * 60 + +m[2] : null; }
  function sunMinutes(d) {
    var sun = S.board && S.board.board && S.board.board.sun, calc = solarTimes(d);
    var r = sun ? minutesOf(sun.sunrise) : null, st = sun ? minutesOf(sun.sunset) : null;
    return { rise: r != null ? r : calc.rise, set: st != null ? st : calc.set };
  }
  function phaseAt(d) {
    if (window.JMEnv) return JMEnv.phaseAt(d); // 실시간 환경 엔진(js/env-engine.js): 해 고도로 경계를 정해요
    var m = d.getHours() * 60 + d.getMinutes(), s = sunMinutes(d), w = 40;
    if (Math.abs(m - s.rise) <= w) return 'dawn';
    if (Math.abs(m - s.set) <= w) return 'sunset';
    return m > s.rise && m < s.set ? 'day' : 'night';
  }
  function phaseOfSlot(slot) {
    if (Q.get('phase')) return Q.get('phase');
    if (!slot || slot.hour == null) return phaseAt(now());
    var d = now(); d.setHours(slot.hour, 0, 0, 0); return phaseAt(d); // 9~15시 칩은 낮
  }
  function moonPhase(d) { var lp = 2551443, ref = Date.UTC(1970, 0, 7, 20, 35, 0), ph = ((d.getTime() - ref) / 1000) % lp; return (ph < 0 ? ph + lp : ph) / lp; } // 0 새달 · 0.5 보름

  // ===== 무대 맞추기(레터박스) =====
  function fit() {
    var I = window.JMMobile ? JMMobile.insets() : { t: 0, r: 0, b: 0, l: 0 }; // 폰 노치·둥근 모서리 안쪽에 맞춤(칠판·PC는 0)
    var w = innerWidth - I.l - I.r, h = innerHeight - I.t - I.b, s = Math.min(w / 1920, h / 1080);
    // 폰 세로·폴드 펼침에서 창이 열려 있으면 그 창 상자에 맞춰 무대를 키워요(js/mobile.js zoomBox · 전자칠판·PC는 늘 null 이라 그대로)
    var z = window.JMMobile && JMMobile.zoomBox ? JMMobile.zoomBox() : null, zs = z ? Math.min(w / (z.w + 24), h / (z.h + 24)) : 0;
    if (z && zs > s * 1.04) $('stage').style.transform = 'translate(' + (I.l + w / 2 - z.cx * zs) + 'px,' + (I.t + h / 2 - z.cy * zs) + 'px) scale(' + zs + ')';
    else
    $('stage').style.transform = 'translate(' + (I.l + (w - 1920 * s) / 2) + 'px,' + (I.t + (h - 1080 * s) / 2) + 'px) scale(' + s + ')';
    if (window.JMFill) JMFill.fit(innerWidth, innerHeight, s); // 남는 옆·위아래를 장면 그림으로 이어 채워요(js/scene-fill.js, 무대 좌표는 그대로)
    Scene.resize(s);
  }

  // ===== 오늘/내일 자동 전환: 16시부터 내일 9~15시, 그 전에는 오늘 =====
  function autoDay(d) { return (d || now()).getHours() >= (CFG.tomorrowFromHour || 21) ? 'tomorrow' : 'today'; }
  function checkAutoDay() {
    var hr = now().getHours(); // 한 시간이 지나면 지난 칸을 빼요
    if (S.board && hr !== S.lastHour) { var first = S.lastHour == null; S.lastHour = hr; if (!first) { S.sel = Math.min(S.sel, slots().length - 1); renderChips(); } }
    var a = autoDay(); if (a === S.lastAuto) return;
    S.lastAuto = a;
    if (S.board && S.day !== a) { S.day = a; S.sel = 0; renderChips(); renderSky(); applyScene(); }
  }

  // ===== 날짜·계절 =====
  function seasonOf(d) { var m = d.getMonth() + 1; return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; }
  function dateText(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAYS[d.getDay()] + '요일'; }
  function timeText(d) { var h = d.getHours(), m = d.getMinutes(); return (h < 12 ? '오전 ' : '오후 ') + ((h % 12) || 12) + ':' + (m < 10 ? '0' : '') + m; }
  function tick() {
    var d = now();
    checkAutoDay();
    var se = SEASON_WORD[Q.get('season')] ? Q.get('season') : seasonOf(d);
    if (se !== S.season || !S.tickedOnce) {
      S.season = se; S.tickedOnce = true;
      applySoundPrefs();
    }
    if (S.board) { applyScene(); renderSkyTemp(); } // 시간대(새벽·낮·노을·밤)가 바뀌면 부드럽게 · 「오전 9시 기준」 표시도 다시
    renderNeon(false);
  }
  // ===== 네온 간판: 왼쪽 = 시각(10초마다 잠깐 날짜) | 오른쪽 = 지금 몇 교시(config.js 시정표 · 설정 메뉴 과정) =====
  var NEON = CFG.neon || {};
  var NEON_KIND_COLOR = { class: '#7CFFB2', break: '#5CE1FF', lunch: '#FFB45C', arrive: '#FFE45C', leave: '#FF9AD5', before: '#B8C4D6', after: '#B8C4D6', off: '#C9A8FF' };
  function shortDate(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAYS[d.getDay()]; }
  function viewCourse() { return window.Notices ? Notices.view().course : ((CFG.notices && CFG.notices.course) || '초등'); }
  function offDay(d) {
    if (!window.Bell) return '';
    var ev = S.news && S.news.live ? S.news.events : [], it = S.notices ? S.notices.items : [];
    return Bell.isOffDay(d, ev, it);
  }
  function bellNow() { var d = now(); return window.Bell ? Bell.status(d, viewCourse(), offDay(d)) : { key: '', label: '', dim: true, say: '', kind: 'after' }; }
  function neonSay() { // 오른쪽 간판: 시각 + 교시(+ 우리 반 과목)
    var d = now(), b = bellNow(), sub = b.kind === 'class' && !b.dim ? neonSubject(d) : '';
    return '지금은 ' + timeText(d) + (b.label && !b.dim ? ', ' + b.label + (sub ? ' ' + sub + ' 시간' : '') + (b.kind === 'off' ? '이에요' : '') : '') + '이에요';
  }
  function dateSay() { var d = now(); return '오늘은 ' + dateText(d) + ', ' + SEASON_WORD[S.season] + '이에요'; } // 왼쪽 간판
  // 우리 반 지금 과목(js/timetable-board.js · 캐시만) — 반을 안 골랐거나 자료가 없으면 ''
  function neonSubject(d) { var r = window.JMTT && JMTT.nowRow ? JMTT.nowRow(d) : null; return r && r.row && r.row.kind === 'class' && r.row.subject ? r.row.subject : ''; }
  function fitText(el) { // 칸보다 길면 글자를 줄여요
    el.style.fontSize = ''; var box = el.parentNode;
    var w = el.scrollWidth, max = box.clientWidth - 2;
    if (w > max && w > 0) el.style.fontSize = Math.max(10, Math.floor(parseFloat(getComputedStyle(el).fontSize) * max / w)) + 'px';
  }
  // 네온 간판 두 개(2026-12-02 선생님 요청): 왼쪽 = 날짜(계절 그림) · 오른쪽(학교 마크 건너편) = 시각 | 교시
  function neonZones() {
    var el = $('neonText'), el2 = $('neonText2');
    if (!el.querySelector('.nz-d')) el.innerHTML = '<span class="nz nz-d"><span class="nz-ic" aria-hidden="true"></span><span class="nz-t"></span></span>';
    if (el2 && !el2.querySelector('.nz-l')) el2.innerHTML = '<span class="nz nz-l"><span class="nz-t"></span></span><i class="nz-div" aria-hidden="true"></i><span class="nz nz-r"><span class="nz-t"></span></span>';
    return { d: el.querySelector('.nz-d .nz-t'), ic: el.querySelector('.nz-ic'), l: el2 ? el2.querySelector('.nz-l .nz-t') : null, r: el2 ? el2.querySelector('.nz-r .nz-t') : null, rz: el2 ? el2.querySelector('.nz-r') : null };
  }
  function putZone(t, text, color, fade) {
    if (t.dataset.v === text && t.dataset.c === color) return;
    var go = function () { t.textContent = text; t.style.setProperty('--nc', color); t.dataset.v = text; t.dataset.c = color; fitText(t); t.classList.remove('fade'); };
    if (t.dataset.v && Scene.motion !== 'off') { t.classList.add('fade'); setTimeout(go, 300); } else go(); // 글자가 바뀔 때는 늘 서서히(시각·날짜·교시)
  }
  S.neonSec = 0;
  // 오른쪽 칸: 교시만 보여 줘요(선생님 요청 2026-12-02: 과목 이름은 간판에서 빼요 — 시간표 팝업·음성 안내에는 그대로)
  //   이 교실의 반을 골랐으면 과정 이름도 빼고 '1교시', 아니면 시정표 그대로 '초등 1교시'
  function chosenClass() { try { return !!(window.JMTT && JMTT.core && JMTT.core.getClass && JMTT.core.getClass()); } catch (e) { return false; } }
  function neonRightText(label, hasClass) {
    return hasClass ? String(label || '').replace(/^(초등|초저|중학|고등|전공과)\s+/, '') : String(label || '');
  }
  function putRight(t, text, color) {
    if (t.dataset.full === text && t.dataset.c === color) return;
    t.dataset.full = text;
    putZone(t, text, color, false);
  }
  function renderNeon(advance) {
    var d = now(), z = neonZones();
    if (advance) S.neonSec++;
    if (z.ic && z.ic.dataset.s !== S.season) { z.ic.innerHTML = NEON_SEASON[S.season] || ''; z.ic.dataset.s = S.season; z.ic.style.setProperty('--nc', SEASON_NEON[S.season] || '#5CE1FF'); }
    putZone(z.d, dateText(d), '#5CE1FF', advance);
    var b = bellNow(), rText = neonRightText(b.label, b.kind === 'class' && !b.dim && (!!neonSubject(d) || chosenClass()));
    if (z.l) {
      putZone(z.l, timeText(d), '#FFE45C', advance);
      putRight(z.r, rText, NEON_KIND_COLOR[b.kind] || '#FFFFFF');
      z.rz.classList.toggle('dim', !!b.dim); z.rz.dataset.kind = b.kind;
    }
    // 시간이 바뀌면 딩동 + 짧은 음성(첫 화면에서는 조용히)
    // 설정 메뉴 '수업 종(딩동)'이 꺼져 있으면 딩동도 음성도 없어요(음성은 '음성 안내'도 켜져 있어야)
    if (S.bellKey && b.key !== S.bellKey && (CFG.bell || {}).announce !== false && b.say && !b.dim && bellOn()) {
      bellChime(); if (b.say) setTimeout(function () { if (bellOn()) speak(VL('bell', b, voiceSubject(d)) || b.say); }, 500);
    }
    S.bellKey = b.key;
    if (S.bellEmit !== b.key) { S.bellEmit = b.key; try { document.dispatchEvent(new CustomEvent('jm-bell', { detail: { key: b.key, kind: b.kind } })); } catch (e) {} } // 쉬는 시간 안내창(js/recess.js) 등이 정각에 맞춰 바로 알도록
    $('neon').setAttribute('aria-label', '네온 간판(날짜): ' + dateText(d) + '. 누르면 읽어 줘요');
    if ($('neon2')) $('neon2').setAttribute('aria-label', '네온 간판(시각·교시): ' + timeText(d) + (rText ? ', ' + rText : '') + '. 누르면 오늘 시간표가 열려요');
  }

  // ===== 소리 =====
  // ===== 소리 설정(스피커 버튼 → 작은 메뉴): 배경 소리·날씨 효과음·음성 안내·버튼 소리·수업 종(딩동)·음량 =====
  // 갈래(2026-12-02 고침 — '다 꺼도 배경에 소리가 나'):
  //   ambient 배경 소리 = 날씨 반복음 + 계절 반복음(바람·새·귀뚜라미) — 예전엔 '날씨 효과음'·'계절 소리'로 나뉘어
  //           날씨만 끄면 계절 배경음이 오히려 100%로 커져 계속 났어요
  //   effect 날씨 효과음(날씨가 바뀔 때 한 번) · voice 음성 안내 · chime 버튼 소리 · bell 수업 종(교시가 바뀔 때 딩동+안내)
  // 저장: localStorage 'jm-weather.soundPrefs'(자동 새로고침 뒤에도 그대로). 실제 막기는 WeatherSound.configure 가 시작하는 곳마다 해요
  var SP_KEY = LS + 'soundPrefs', SP_KINDS = ['ambient', 'effect', 'voice', 'chime', 'bell'];
  function loadPrefs() {
    var d = { v: 2, master: CFG.soundDefaultOn !== false, ambient: true, effect: true, voice: true, chime: true, bell: true, volume: 0.7 };
    try {
      var j = JSON.parse(localStorage.getItem(SP_KEY) || 'null');
      if (j && j.v !== 2) { // 예전 설정(날씨 효과음·계절 소리) 이어받기: 둘 중 하나라도 껐으면 배경 소리 끔
        j.ambient = j.weather !== false && j.season !== false;
        j.effect = j.weather !== false;
        j.bell = j.chime !== false;           // 예전엔 수업 종 딩동이 버튼 소리를 따랐어요
        delete j.weather; delete j.season; j.v = 2;
      }
      if (j) { Object.assign(d, j); SP_KINDS.concat('master').forEach(function (k) { d[k] = d[k] !== false; }); d.volume = Math.max(0, Math.min(1, +d.volume || 0)); return d; }
      var old = localStorage.getItem(LS + 'sound'); if (old) d.master = old === 'on'; // 더 예전 켜기/끄기 값
    } catch (e) {}
    return d;
  }
  var P = loadPrefs();
  function savePrefs() { try { localStorage.setItem(SP_KEY, JSON.stringify(P)); } catch (e) {} }
  // 실제로 쓰는 값 = 이 기기 설정(P) 위에 폰 관리자 앱이 정한 전체 소리·음성·볼륨(js/remote-ctl.js, 서버 값이 null 이면 기기 설정 그대로). P 자체(저장값)는 바꾸지 않아요.
  function EP() { return window.JMCtl ? JMCtl.sound(P) : P; }
  function ctlFixed(k) { return !!(window.JMCtl && JMCtl.fixed('sound.' + k)); }
  function wsPrefs() { var e = EP(); return { master: e.master, ambient: e.ambient, effect: e.effect, voice: e.voice, chime: e.chime, bell: e.bell, volume: e.volume }; }
  function ready() { return WS && WS.isReady(); }
  // 지금 날씨는 늘 알려 주고(기억), 소리를 낼지는 WeatherSound 가 설정을 보고 정해요
  function sndWeather(state) { if (ready()) try { WS.setWeather(state); } catch (e) {} }
  function applySoundPrefs() {
    if (!WS) return;
    try {
      WS.configure(wsPrefs());               // 꺼진 갈래는 지금 나는 소리까지 바로 멈춤
      if (ready()) WS.setVolume(EP().volume);
      if (ready()) {
        WS.setSeason(Q.get('season') ? S.season : 'auto');
        if (S.board) sndWeather(soundStateOf(curSlot()));
      }
    } catch (e) {}
    renderSpk();
  }
  function initSound() {
    if (!WS || ready()) return;
    try { WS.init({ manifest: V('sounds/manifest.json'), volume: EP().volume, prefs: wsPrefs() }); } catch (e) { console.warn('[날씨] 소리 준비 실패', e); }
    applySoundPrefs();
  }
  function soundLevel() { // 'on' | 'partial' | 'off'
    var E = EP();
    if (!E.master) return 'off';
    var n = SP_KINDS.filter(function (k) { return E[k]; }).length;
    return n === 0 ? 'off' : n === SP_KINDS.length ? 'on' : 'partial';
  }
  var SND_ON_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  var SND_OFF_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  function renderSpk() {
    var lv = soundLevel(), b = $('spk');
    b.classList.remove('on', 'off', 'partial'); b.classList.add(lv);
    $('spkText').textContent = '설정'; // 창 제목 「설정」과 같은 이름으로(소리 말고도 화면·우리 반 설정이 있어요)
    b.setAttribute('aria-label', '설정 · 소리 (' + (lv === 'on' ? '모두 켜짐' : lv === 'off' ? '꺼짐' : '일부 켜짐') + ')');
    var m = $('sndMenu'); if (!m || m.hidden) return;
    var E = EP();
    // 「소리 모두 끄기」 중에는 스위치도 꺼진 모습으로(실제로 소리가 안 나니까) — 저장값(P[k])은 그대로 두어 「다시 켜기」를 누르면 끄기 전 모습으로 돌아와요
    m.querySelectorAll('[data-k]').forEach(function (el) { var k = el.dataset.k, on = !!(E.master && E[k]); el.setAttribute('aria-checked', on ? 'true' : 'false'); el.classList.toggle('on', on); el.disabled = !E.master || ctlFixed(k); });
    var all = $('sndAll'), allTxt = E.master ? '소리 모두 끄기' : '소리 다시 켜기';
    if (all.dataset.t !== allTxt) { all.dataset.t = allTxt; all.innerHTML = (E.master ? SND_OFF_IC : SND_ON_IC) + '<span>' + allTxt + '</span>'; }
    all.classList.toggle('off', !E.master); all.setAttribute('aria-pressed', E.master ? 'false' : 'true'); all.disabled = ctlFixed('master');
    $('sndVol').value = Math.round(E.volume * 100); $('sndVolTxt').textContent = Math.round(E.volume * 100); $('sndVol').disabled = ctlFixed('volume');
    // 폰 관리자 앱이 정한 항목 알림 한 줄(js/remote-ctl.js)
    var fx = [['master', '전체 소리'], ['voice', '음성 안내'], ['volume', '음량']].filter(function (x) { return ctlFixed(x[0]); }).map(function (x) { return x[1]; });
    var note = $('sndCtl');
    if (fx.length && !note) { note = document.createElement('p'); note.id = 'sndCtl'; note.className = 'ctl-note'; all.parentNode.insertBefore(note, all.nextSibling); }
    if (note) { note.hidden = !fx.length; note.textContent = fx.length ? '🔒 관리자가 정함: ' + fx.join(' · ') + ' (폰 관리자 앱)' : ''; }
  }
  function sayOn() { var E = EP(); return ready() && E.master && E.voice; }
  function chime() { var E = EP(); if (ready() && E.master && E.chime) try { WS.chime(); } catch (e) {} }
  function bellOn() { var E = EP(); return E.master && E.bell; }
  function bellChime() { if (ready() && bellOn()) try { WS.chime({ kind: 'bell' }); } catch (e) {} }
  function sayWeather(slot) {
    if (sayOn()) try { WS.speakWeather(weatherSpeech(slot), { chime: P.chime }); } catch (e) {}
    else chime();
  }
  var sndTimer = 0;
  function openSndMenu(open) {
    var m = $('sndMenu'); m.hidden = !open; $('spk').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && window.JMWxNet) { try { JMWxNet.paint(window.localStorage); } catch (e) {} }   // 「날씨 점검」 한 줄(최근 성공 시각·실패 이유)
    clearTimeout(sndTimer);
    if (open) { S.sndOpenedAt = Date.now(); renderSpk(); armSnd(); if ($('nvPin')) { $('nvPin').hidden = true; renderNoticeView(''); } }
    else vcSoon();
  }
  function armSnd() { clearTimeout(sndTimer); sndTimer = setTimeout(function () { openSndMenu(false); }, 10000); }
  function speak(text) { if (sayOn()) try { WS.speak(text, { chime: false }); } catch (e) {} }
  // 자연스러운 안내 문장(js/voice.js): VL('bell', b) → {text, key} — 없으면 null(예전 문장 사용)
  function VL(kind) { var J = window.JMVoice; if (!J || !J.line[kind]) return null; try { var r = J.line[kind].apply(null, [].slice.call(arguments, 1)); return r && r.text ? r : null; } catch (e) { return null; } }
  function voiceSubject(d) { return window.JMVoice && JMVoice.subjectAt ? JMVoice.subjectAt(d || now()) : ''; }

  // ===== 자료·선택 =====
  // 오늘: '지금' + 지금보다 뒤의 시각(~24시), 내일: '지금' + 9~24시
  function slots() {
    if (!S.board) return [];
    if (S.day === 'tomorrow') return [S.board.today[0]].concat(S.board.tomorrow);
    var h = now().getHours(), T = S.board.today;
    return [T[0]].concat(T.slice(1).filter(function (s) { return s.hour != null && s.hour > h; }));
  }
  function curSlot() { return slots()[S.sel] || slots()[0]; }
  function isNow() { return S.sel === 0; }
  function sceneStateOf(slot) { return slot ? WeatherData.sceneState(slot, S.board.dust, slot === S.board.today[0]) : 'clear'; }
  function soundStateOf(slot) { var sc = sceneStateOf(slot); return sc === 'dust_bad' ? 'dust_bad' : (slot && slot.soundState) || sc; } // 바람·천둥 소리까지
  function slotTitle(slot) { return slot && slot.label === '지금' ? '지금' : (S.day === 'tomorrow' ? '내일 ' : '') + slot.label; }

  function applyScene() {
    var slot = curSlot(); if (!slot) return;
    var st = sceneStateOf(slot), ph = phaseOfSlot(slot);
    Scene.set(st, S.season, ph);
    if (window.JMEnv) JMEnv.focus(isNow() ? null : { day: S.day, hour: slot.hour }); // 고른 시간 칸의 예보·해 위치로 빛·색
    mascotAcc(st, slot.temp);
    if (ph !== S.lastPhase || st !== S.lastState) { S.lastPhase = ph; S.lastState = st; renderSky(); if (S.board) renderSignal(); }
  }

  // ===== 해·달(오른쪽 위 하늘): 누르면 날씨 창 =====
  function moonSVG(p) {
    var R = 46, k = Math.cos(2 * Math.PI * p), rx = Math.abs(k) * R, path;
    if (p < 0.5) path = 'M0,-' + R + ' A' + R + ',' + R + ' 0 0,1 0,' + R + ' A' + rx + ',' + R + ' 0 0,' + (p < 0.25 ? 0 : 1) + ' 0,-' + R + ' Z';
    else path = 'M0,-' + R + ' A' + R + ',' + R + ' 0 0,0 0,' + R + ' A' + rx + ',' + R + ' 0 0,' + (p < 0.75 ? 0 : 1) + ' 0,-' + R + ' Z';
    return '<svg viewBox="-75 -75 150 150"><defs><radialGradient id="mg" r="0.5"><stop offset="0.55" stop-color="#DDE8FF" stop-opacity="0.35"/><stop offset="1" stop-color="#DDE8FF" stop-opacity="0"/></radialGradient></defs>' +
      '<circle r="74" fill="url(#mg)"/><circle r="56" fill="#1B2550"/><circle r="' + R + '" fill="#3A4570"/>' +
      '<path d="' + path + '" fill="#FFF6C8" stroke="#FFE98A" stroke-width="1.5"/></svg>';
  }
  function sunSVG(low) {
    var c1 = low ? '#FFB060' : '#FFE15A', c2 = low ? '#F06A2A' : '#FFB21E', glow = low ? '#FFB27A' : '#FFF1A0';
    return '<svg viewBox="-75 -75 150 150"><defs><radialGradient id="sg" r="0.5"><stop offset="0.5" stop-color="' + glow + '" stop-opacity="0.55"/><stop offset="1" stop-color="' + glow + '" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="sd" cx="0.4" cy="0.38" r="0.65"><stop offset="0" stop-color="#FFFBE0"/><stop offset="0.35" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></radialGradient></defs>' +
      '<circle r="74" fill="url(#sg)"/><circle r="56" fill="url(#sd)"/></svg>';
  }
  // 그림이 바뀔 때 옛 그림이 사라졌다 새 그림이 생기는 공백 없이 겹쳐 바꿔요(같은 내용이면 아무것도 안 해요, 그림은 미리 풀어 둔 뒤 보여 줘요)
  function xfade(el, html) {
    if (el._xh === html) return;
    var first = el._xh == null, tok = el._xt = (el._xt || 0) + 1; el._xh = html;
    var reduce = Scene.motion === 'off';
    if (first || reduce) { el.innerHTML = '<span class="jm-xf">' + html + '</span>'; return; }
    var nw = document.createElement('span'); nw.className = 'jm-xf in'; nw.innerHTML = html; el.appendChild(nw);
    var waits = [].map.call(nw.querySelectorAll('img'), function (im) { return im.decode ? im.decode().catch(function () {}) : Promise.resolve(); });
    Promise.all(waits).then(function () {
      if (el._xt !== tok) { if (nw.parentNode) nw.parentNode.removeChild(nw); return; } // 그 사이 더 새 것이 왔어요
      var olds = [].filter.call(el.children, function (c) { return c !== nw; });
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        olds.forEach(function (o) { o.classList.add('in'); }); nw.classList.remove('in');
        setTimeout(function () { olds.forEach(function (o) { if (o.parentNode) o.parentNode.removeChild(o); }); }, 520);
      }); });
    });
  }
  function renderSky() {
    var slot = curSlot(); if (!slot && S.board) return;   // 날씨가 아직 없으면(첫 화면) 해·달만 지금 시각으로 그려요
    var ph = phaseOfSlot(slot), st = slot ? sceneStateOf(slot) : 'clear', SA = S.sceneArt.sunmoon, art = $('skyArt'), key = ph + (ph === 'night' ? Math.round(moonPhase(now()) * 16) : '');
    var mp = moonPhase(now()), spr = null, flip = false;
    if (SA) {
      if (ph === 'night' && SA.moon) {
        var dn = Math.min(mp, 1 - mp); // 새달에서 얼마나 떨어졌나(0~0.5)
        spr = SA.moon[dn < 0.19 ? 'crescent' : dn < 0.31 ? 'half' : dn < 0.44 ? 'gibbous' : 'full'];
        flip = mp > 0.5 && (SA.moonLitSide || 'right') === 'right'; // 그믐 쪽은 왼쪽이 밝아요
      } else if (ph !== 'night') spr = SA[ph === 'day' ? 'sun' : 'sun_low'];
    }
    if (art.dataset.key !== key) {
      art.dataset.key = key;
      xfade(art, spr ? '<img src="' + esc(V(spr)) + '" alt=""' + (flip ? ' style="transform:scaleX(-1)"' : '') + '>' : (ph === 'night' ? moonSVG(mp) : sunSVG(ph !== 'day')));
    }
    if (!slot) { $('skyObj').classList.remove('veiled'); renderSkyTemp(); return; }
    $('skyObj').classList.toggle('veiled', !(st === 'clear' || st === 'mostly_cloudy' || st === 'dust_bad'));
    $('skyObj').setAttribute('aria-label', (ph === 'night' ? '달' : '해') + ' — ' + slotTitle(slot) + ' ' + slot.word + ' ' + (slot.temp == null ? '' : slot.temp + '도') + ', 누르면 날씨를 자세히 보여 줘요');
    renderSkyTemp();
  }
  // 해·달 아래 현재 기온(실시간 JM_ENV.temp, 없으면 '지금' 칸 기온) — 정수 도, 마이너스는 − 로
  function curTemp() {
    var E = window.JM_ENV, t = E && typeof E.temp === 'number' && isFinite(E.temp) ? E.temp : null;
    if (t == null && S.board && S.board.today && S.board.today[0] && typeof S.board.today[0].temp === 'number') t = S.board.today[0].temp;
    return t == null ? null : Math.round(t) + 0;
  }
  // 해·달 아래 기온 알약 색 = 지금 체감온도의 4칸(hot 더워요 · warm 따뜻해요 · cool 쌀쌀해요 · cold 추워요)
  function skyBand() {
    var TB = window.JMTempBands, E = window.JM_ENV, P = null; if (!TB) return '';
    try { P = window.JMOutfitKit && window.JMOutfit ? window.JMOutfitKit.today() : null; } catch (e) { P = null; }
    var t = curTemp(), s = TB.simple4(t);   // 알약 숫자와 같은 기준(실제 기온) — 체감은 옷차림 전용
    return s ? s.id : '';
  }
  // 온도계 학습활동 단계(이 기기 localStorage jm.level.temp · 이름 없음) — 낮은 단계에서는 알약에 숫자 대신 낱말
  function thermoLevelNow() { try { var j = JSON.parse(localStorage.getItem('jm.level.temp') || '{}'), l = Math.round(+j.level); if (l >= 1 && l <= 6) return { level: l, mode: j.mode === '1-ga' ? '1-ga' : (TCFG().firstMode === '1-ga' ? '1-ga' : '1-na') }; } catch (e) {} var c = Math.round(+TCFG().level); return { level: c >= 1 && c <= 6 ? c : 2, mode: TCFG().firstMode === '1-ga' ? '1-ga' : '1-na' }; }
  function TCFG() { return (window.WEATHER_CONFIG && window.WEATHER_CONFIG.thermoAct) || {}; }
  function pillWord(t) {
    var TB = window.JMTempBands, C = TCFG(), E = window.JM_ENV; if (!TB || C.enabled === false || t == null) return null;
    var L = thermoLevelNow(); if (L.level >= (C.pillNumberFromLevel || 5)) return null;
    var f = t;   // 보이는 숫자와 같은 기준
    if (L.level === 1) return TB.simpleWord(f, L.mode);
    return TB.simple4(f);
  }
  // ===== 온도계 학습활동(js/thermo-activity.js): 알약 온도계·창밖 보기 온도계를 누르면 · 누를 때만 불러와요 =====
  var THL = null;
  function thLoad() {
    if (THL) return THL;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = V('css/thermo-activity.css'); document.head.appendChild(l);
    THL = window.JMThermoAct ? Promise.resolve() : loadJs('js/thermo-activity.js');
    THL.catch(function () { THL = null; if (l.parentNode) l.parentNode.removeChild(l); });
    return THL;
  }
  function openThermo(from) {
    if (TCFG().enabled === false) return false;
    try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'btn', detail: 'thermo_' + (from || 'go') } })); } catch (e) {}
    thLoad().then(function () {
      var E = window.JM_ENV, t = curTemp(), TB = window.JMTempBands, feels = t;
      try { if (TB && E && typeof E.temp === 'number') { var f = TB.feelsLike(E.temp, E.windSpeed, E.humidity); if (typeof f === 'number' && isFinite(f)) feels = Math.round(f); } } catch (e) {}
      var yest = null; try { yest = window.JMEnv && window.JMEnv.yesterdayTemp ? window.JMEnv.yesterdayTemp() : null; } catch (e) {}
      if (S.modal) closeModal(); if (S.barOpen) toggleBar(false);
      var A = window.JMThermoAct.open($('stage'), { temp: t, feels: feels, yesterday: yest, sample: wxSample(), speak: function (x) { speak(x); }, chime: function () { chime(); }, soundOn: function () { var E = EP(); return !!(ready() && E.master && E.chime); },
        glance: function () { var sl = curSlot(); if (!sl) return null; var DD = (S.board && S.board.detail && S.board.detail.today) || {}; return glanceInfo(sl, DD, sl.pop != null ? sl.pop : DD.pop); },
        onClose: function () { renderSkyTemp(); }, onDress: function () { openDressUp(); } });
      window.__thermoAct = A;
    }, function () {});
    return true;
  }
  window.openThermoActivity = openThermo;
  // ── 지금 기온이 「진짜 자료」인가 ──
  // 예시(연습용): 날씨를 못 받았고 보관해 둔 값도 없을 때의 지어낸 값 → 알약에 숫자를 진짜처럼 쓰지 않아요(「못 받았어요」)
  function envReal() { var E = window.JM_ENV; return !!(E && typeof E.temp === 'number' && isFinite(E.temp) && (E.source === 'live' || E.source === 'cache' || E.source === 'mock')); }
  function wxSample() { return !!S.board && S.board.source !== 'live' && !envReal(); }
  // 받은 지 오래된 자료(인터넷이 끊겨 앞서 받은 값을 계속 쓰는 중): 2시간이 넘으면 { text:'오전 9시 기준', old:다른 날 }
  function wxAge() {
    if (!S.board || wxSample()) return null;
    var at = null;
    if (envReal()) { at = window.JMEnv && window.JMEnv.dataAt; if (window.JM_ENV.source === 'mock') return null; }
    else { var u = S.board.updated; at = u instanceof Date ? u.getTime() : (u ? new Date(u).getTime() : null); }
    if (!at || !isFinite(at)) return null;
    var real = Date.now(), age = real - at;
    // 새로 못 받아서 보관해 둔 값을 쓰는 중이면(보관 날씨 · 환경 엔진 보관) 나이와 상관없이 시각을 솔직하게: 「저장된 날씨 · 오전 7:30 기준」
    var saved = envReal() ? window.JM_ENV.source === 'cache' : !!S.board.stale;
    if (saved && age < 30 * 60000 && envReal() && window.JMEnv && window.JMEnv.pending) return null;   // 첫 화면에 먼저 그린 30분 안의 보관 값(새 값을 받는 중)은 딱지 없이
    if (saved) {
      var sd = new Date(at), sh = sd.getHours(), sm = sd.getMinutes(), nn = new Date(real);
      var sameDay = sd.getFullYear() === nn.getFullYear() && sd.getMonth() === nn.getMonth() && sd.getDate() === nn.getDate();
      var ydd = new Date(nn.getFullYear(), nn.getMonth(), nn.getDate() - 1), isYd = sd.getFullYear() === ydd.getFullYear() && sd.getMonth() === ydd.getMonth() && sd.getDate() === ydd.getDate();
      return { text: '저장된 날씨 · ' + (sameDay ? '' : isYd ? '어제 ' : (sd.getMonth() + 1) + '월 ' + sd.getDate() + '일 ') + (sh < 12 ? '오전 ' : '오후 ') + (sh % 12 || 12) + ':' + (sm < 10 ? '0' : '') + sm + ' 기준', old: age >= 2 * 3600000 || !sameDay };
    }
    if (age < 2 * 3600000) return null;
    var d = new Date(at), n = new Date(real), same = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
    var h = d.getHours(), hm = (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + '시';
    if (same) return { text: hm + ' 기준', old: false };
    var yd = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1), isY = d.getFullYear() === yd.getFullYear() && d.getMonth() === yd.getMonth() && d.getDate() === yd.getDate();
    return { text: (isY ? '어제 ' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ') + hm + ' 자료', old: true };
  }
  function renderSkyTemp() {
    var el = $('skyTemp'), pill = el && el.parentNode, btn = $('skyObj'); if (!el) return;
    var smp = wxSample(), hideNum = smp && !sampleOk();   // 둘러보기(?tour)·시험(?mock)에서는 예시 숫자를 그대로 보여요(딱지는 붙어요)
    document.body.classList.toggle('wx-sample', smp);   // 온도계 활동·옷 입기 창에 큰 「연습」 딱지(css/style.css)
    var ag = $('skyAge'); if (!ag) { ag = document.createElement('span'); ag.id = 'skyAge'; ag.className = 'sky-age'; ag.hidden = true; pill.appendChild(ag); }
    if (hideNum) {
      el.textContent = '못 받았어요'; el.classList.add('word'); el.setAttribute('data-num', '');
      if (window.JMTempBands && window.JMTempBands.setThermo) window.JMTempBands.setThermo($('skyTh'), null);
      pill.removeAttribute('data-empty'); pill.setAttribute('data-band', ''); pill.setAttribute('data-sample', ''); ag.hidden = true;
      btn.setAttribute('aria-label', '날씨를 못 받았어요. 누르면 예시 날씨(연습용)가 열려요');
      return;
    }
    pill.removeAttribute('data-sample');
    if (!S.board && !envReal()) {   // 날씨를 아직 못 받았어요(첫 화면): 숫자 대신 「받는 중」 — 신호등의 회색 「받는 중」과 같은 말
      el.textContent = '받는 중'; el.classList.add('word'); el.setAttribute('data-num', '');
      if (window.JMTempBands && window.JMTempBands.setThermo) window.JMTempBands.setThermo($('skyTh'), null);
      pill.setAttribute('data-empty', ''); pill.setAttribute('data-band', ''); pill.setAttribute('data-wait', ''); ag.hidden = true;
      btn.setAttribute('aria-label', '날씨를 받는 중이에요. 조금만 기다려요');
      return;
    }
    pill.removeAttribute('data-wait');
    var A = wxAge(); ag.hidden = !A; if (A) { if (ag.textContent !== A.text) ag.textContent = A.text; ag.classList.toggle('old', A.old); }
    var t = curTemp();
    var num = t == null ? '–°' : (t < 0 ? '\u2212' + Math.abs(t) : String(t)) + '°', wd = pillWord(t);
    el.textContent = wd ? wd.word : num;   // 1~4단계: 낱말 + 기둥(기둥 높이 = 실제 기온) · 5단계부터 숫자(config thermoAct.pillNumberFromLevel)
    el.classList.toggle('word', !!wd); el.setAttribute('data-num', num);
    if (window.JMTempBands && window.JMTempBands.setThermo) window.JMTempBands.setThermo($('skyTh'), t);   // 빨간 기둥 = 화면에 보이는 그 숫자(7°면 눈금 7°까지)
    if (t == null) pill.setAttribute('data-empty', ''); else pill.removeAttribute('data-empty');
    pill.setAttribute('data-band', t == null ? '' : skyBand());   // 색: 체감온도 4칸(js/temp-bands.js — 옷차림과 같은 기준)
    btn.setAttribute('aria-label', t == null ? '날씨. 누르면 날씨가 열려요' : '지금 기온 ' + (t < 0 ? '영하 ' + Math.abs(t) : t) + '도. 누르면 날씨가 열려요');
  }
  // ===== 미세먼지 신호등 =====
  // 자료가 아직 없으면(받는 중) · 못 받아 예시뿐이면: 불을 켜지 않고 회색 딱지 「받는 중」·「못 받았어요」
  function renderSignal() {
    var wait = !wxReady(), fake = !wait && dustFake(), off = wait || fake, offWord = wait ? '받는 중' : '못 받았어요';
    var d = off ? { pm10: {}, pm25: {} } : S.board.dust, g = off ? 0 : Math.max(d.pm10.grade || 0, d.pm25.grade || 0), A = S.sceneArt.dustlight, el = $('dustSigArt');
    if (A && A.base) {
      var night = S.lastPhase === 'night', H = A.housing && A.rect ? (A.housing.y + A.housing.h - A.rect.y) * 1.2 : 210;
      var sigHtml = '<img src="' + esc(V(night && A.baseNight ? A.baseNight : A.base)) + '" alt="" style="left:0;top:0;width:100%;height:100%">' +
        (g && A.lamps && A.lamps[g] ? '<img src="' + esc(V(A.lamps[g])) + '" alt="" style="left:0;top:0;width:100%;height:100%">' : '') +
        // 그림에 박힌 작은 글자(머리판·등 이름)는 덮고, 또렷한 글자로 다시 써요(2026-12-02)
        '<span class="ds-patch" style="left:46.5%;top:14.6%;width:38.5%;height:47.5%"></span>' +
        '<span class="ds-labs">' + [1, 2, 3, 4].map(function (k, i) {
          return '<span class="ds-lab' + (k === g ? ' on g' + k : '') + (k === 4 ? ' two' : '') + '" style="top:' + [19.8, 32.0, 44.3, 56.6][i] + '%;--lc:' + DUST_LAMP[k] + '">' + (k === 4 ? '매우<br>나쁨' : DUST_WORDS[k]) + '</span>';
        }).join('') + '</span>' +
        (A.headerPct ? '<span class="ds-head" style="left:14%;top:5%;width:72%;height:9%"><b>미세먼지</b></span>' : '') +
        '<span class="ds-word g' + g + (off ? ' wait' : '') + '" style="top:' + (H + 2) + 'px"><span>' + esc(off ? offWord : g ? DUST_WORDS[g] : '정보 없음') + '</span></span>';
      xfade(el, sigHtml); el.dataset.night = night ? '1' : '';
    } else {
      var lamps = [1, 2, 3, 4].map(function (k) { return '<i class="lamp' + (k === g ? ' on' : '') + '" style="--lc:' + DUST_LAMP[k] + '"></i>'; }).join('');
      xfade(el, '<span class="ds-css"><span class="box">' + lamps + '</span><span class="pole"></span><span class="base"></span>' +
        '<span class="tag g' + g + (off ? ' wait' : '') + '"><span>' + esc(off ? offWord : g ? DUST_WORDS[g] : '정보 없음') + '</span></span></span>');
    }
    $('dustSig').classList.toggle('wait', off);
    $('dustSig').setAttribute('aria-label', wait ? '미세먼지 신호등: 날씨를 받는 중이에요. 조금만 기다려요' : fake ? '미세먼지 신호등: 미세먼지를 못 받았어요. 누르면 예시(연습용)가 열려요' : '미세먼지 신호등: 미세먼지 ' + d.pm10.word + ', 초미세먼지 ' + d.pm25.word + '. 누르면 자세히 보여 줘요');
  }
  function chipKey(s) { return [s.label, s.icon, s.temp, s.pop != null && s.pop >= 30 ? s.pop : '', s.missing ? 1 : 0, s.word, s.hour].join('|'); }
  function renderChips() {
    // 값이 달라진 칸만 다시 만들고(그 칸만 서서히 나타나요), 같으면 아무것도 건드리지 않아요 — 선택 표시(.on)만 바꿔요
    var box = $('chips'), list = slots();
    box.classList.toggle('dense', list.length > 17);
    list.forEach(function (s, i) {
      var b = box.children[i], key = chipKey(s);
      if (!b || b.dataset.k !== key) {
        var nb = document.createElement('button');
        nb.type = 'button'; nb.dataset.k = key; nb.className = 'chip' + (s.missing ? ' missing' : '') + (b && !S.chipsFirst ? ' jm-fadein' : '');
        nb.setAttribute('aria-label', slotTitle(s) + ' ' + (s.missing ? '정보 없음' : s.word + ' ' + s.temp + '도') + (s.pop != null && s.pop >= 30 ? ', 비 올 확률 ' + s.pop + '퍼센트' : ''));
        nb.innerHTML = '<span class="c-label">' + esc(s.label) + '</span><span class="c-row"><span class="kma-tile xs"><img class="kma-ico" src="' + esc(s.icon) + '" alt=""></span><span class="c-temp">' + (s.temp == null ? '-' : s.temp + '°') + '</span></span>' +
          (s.pop != null && s.pop >= 30 ? '<span class="c-pop" aria-hidden="true">' + s.pop + '%</span>' : '');
        nb.addEventListener('click', function () { pick(+nb.dataset.i); });
        if (b) box.replaceChild(nb, b); else box.appendChild(nb);
        b = nb;
      }
      b.dataset.i = i;
      var on = i === S.sel;
      if (b.classList.contains('on') !== on) b.classList.toggle('on', on);
      var ap = on ? 'true' : 'false'; if (b.getAttribute('aria-pressed') !== ap) b.setAttribute('aria-pressed', ap);
    });
    while (box.children.length > list.length) box.removeChild(box.lastChild);
    S.chipsFirst = false;
    document.querySelectorAll('.seg').forEach(function (b) { var on = b.dataset.day === S.day; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function renderAll() {
    renderChips(); renderSky(); renderSignal(); applyScene();
    if ($('sampleTag').hidden !== (S.board.source === 'live')) $('sampleTag').hidden = S.board.source === 'live';
    var at = (S.board.attribution || []).filter(function (a) { return a && a.text; });
    var credHtml = at.map(function (a) {
      var t = String(a.text).replace('Air quality: Copernicus Atmosphere Monitoring Service (CAMS) via Open-Meteo.com', 'Air quality: CAMS via Open-Meteo'); // 화면 한 줄은 짧게(전체 문구는 출처 창)
      return a.url ? '<a href="' + esc(a.url) + '" target="_blank" rel="noopener">' + esc(t) + '</a>' : esc(t);
    }).join(' · ') + (at.length ? ' · ' : '');
    if (S.credHtml !== credHtml) { S.credHtml = credHtml; $('dataCredit').innerHTML = credHtml; } // 같으면 건드리지 않아요
    var stxt = S.board.source === 'live' ? '' : S.board.source === 'partial' ? '일부 예시 자료' : (sampleOk() ? '예시 날씨(연습용)' : '날씨를 못 받았어요 · 지금 보이는 날씨는 예시(연습용)예요');
    if ($('sampleTag').textContent !== stxt) $('sampleTag').textContent = stxt;
  }
  function updatedText() {
    var u = S.board.updated instanceof Date ? S.board.updated : new Date(S.board.updated || Date.now());
    return '업데이트 ' + (u.getHours() < 10 ? '0' : '') + u.getHours() + ':' + (u.getMinutes() < 10 ? '0' : '') + u.getMinutes() + (S.board.stale ? ' · 조금 전 자료' : '') + (S.board.source === 'live' ? '' : ' · 예시 자료(연습용)');
  }

  function weatherSpeech(slot) {
    var info = { stateWord: slot.word, temp: slot.temp };
    if (!isNow()) info.hourLabel = slotTitle(slot);
    if (isNow()) info.dust = S.board.dust.pm10.word;
    var o = outfitFor(slot); if (o) { info.tip = o.say + '.'; if (o.band) info.band = o.band; }   // 느낌말도 옷차림과 같은 구간으로
    return info;
  }
  function pick(i) {
    S.sel = i; renderChips(); renderSky(); applyScene();
    var slot = curSlot();
    if (WS && WS.isReady()) {
      sndWeather(soundStateOf(slot));
      sayWeather(slot);
    }
  }

  // ===== 옷차림(정이만/무니만 사람 그림 img/people 6장) =====
  //  옷·문구·카드는 옷차림 창과 같은 계산(JMOutfitKit = 정이·무니 규칙)을 그대로 쓰고, 그림만 4칸으로 골라요(js/temp-bands.js peopleKeyOf).
  //  비 → rain · 미세먼지 나쁨 + 쌀쌀해요 → dust · 나머지 더워요 hot · 따뜻해요 mild · 쌀쌀해요 cool · 추워요 cold (눈은 비옷이 아니라 4칸 그림)
  function outfitFor(slot) {
    var P = S.people, TB = window.JMTempBands, K = window.JMOutfitKit; if (!P || !slot || slot.temp == null || !TB) return null;
    var R = P.rules || {}, OP = outfitPlan(slot), plan = OP;
    if (!plan) { // 옷 계산 파일이 없을 때만: 칸 기온·날씨로 4칸 그림
      var dustBad = slot === S.board.today[0] && Math.max(S.board.dust.pm10.grade || 0, S.board.dust.pm25.grade || 0) >= (R.dustBadGrade || 3);
      plan = { band: TB.bandOf(slot.temp), info: { rain: slot.state === 'rain' || slot.state === 'shower', snow: slot.state === 'snow', mask: dustBad } };
    }
    var key = TB.peopleKeyOf(plan) || 'mild', p = P.people[key] || P.people.mild, s4 = TB.s4OfBand(plan.band), mask = !!plan.info.mask;
    var say = OP ? OP.say : (key === 'rain' ? p.say : (s4 ? s4.say : p.say) + (mask && key !== 'dust' ? ', 마스크도 써요' : ''));
    var sub = OP ? OP.names.join(', ') : p.sub;
    var items = OP && K ? OP.shown.slice(0, 3).map(function (k) { return K.iconUrl(k, 'j'); }) : (P.items[key] || []).slice(0, 3);
    var feels = OP && OP.info && OP.info.feels != null ? OP.info.feels : null, band = plan.band || null;
    S.altFlip = !S.altFlip;
    return { cat: key, key: key, s4: s4 ? s4.id : null, band: band, feels: feels, src: V(p.src), srcAlt: p.srcAlt ? V(p.srcAlt) : null, pick: V(p.srcAlt && S.altFlip ? p.srcAlt : p.src), say: say, sub: sub, items: items, mask: mask };
  }

  // ===== 팝업 =====
  function openModal(html, opts) {
    opts = opts || {};
    var box = $('modalBox');
    box.className = 'modal-box ' + (opts.cls || '');
    box.setAttribute('aria-label', opts.label || '');
    box.style.width = opts.width ? opts.width + 'px' : '';
    box.innerHTML = html;
    $('modal').hidden = false; S.modal = opts.name || 'popup';
    box.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeModal); });
    var f = box.querySelector('[data-close]'); if (f) f.focus({ preventScroll: true });
    clearTimeout(S.modalTimer);
    if (opts.autoClose) S.modalTimer = setTimeout(closeModal, opts.autoClose);
    pauseBarTimer();
  }
  function closeModal() { closeDustVideo(); $('modal').hidden = true; S.modal = null; S.wxPending = null; clearTimeout(S.modalTimer); if (S.barOpen) armBarTimer(); vcSoon(); }
  // ===== 날씨를 아직 못 받았을 때(첫 응답이 늦거나 끊김): 누른 단추가 조용히 멈추지 않게 쉬운 말 안내 창 → 자료가 오면 누른 창이 저절로 열려요 =====
  function wxReady() { return !!(S.board && S.board.today && S.board.today[0] && S.board.dust); }
  function wxWait(then) {
    if (wxReady()) return false;
    S.wxPending = typeof then === 'function' ? then : null;
    if (S.modal !== 'wxwait') {
      openModal(head('날씨') + '<div class="wx-wait" role="status" aria-live="polite"><img src="' + esc(bubbleImg()) + '" alt=""><span class="ww-tx"><b>날씨를 받는 중이에요</b><span>조금만 기다려요</span></span><span class="ww-dots" aria-hidden="true"><i></i><i></i><i></i></span></div>',
        { name: 'wxwait', cls: 'wxwait-box', width: 980, label: '날씨를 받는 중이에요. 조금만 기다려요' });
      speak('날씨를 받는 중이에요. 조금만 기다려요.');
    }
    return true;
  }
  function wxArrived() { // 첫 자료가 왔을 때: 안내 창이 아직 떠 있으면 닫고, 기다리던 창을 열어요
    var f = S.wxPending; S.wxPending = null;
    if (S.modal !== 'wxwait') return;
    closeModal();
    if (f && wxReady()) { try { f(); } catch (e) { console.warn('[상황판] 기다리던 날씨 창을 열지 못했어요:', e && e.message); } }
  }
  // 미세먼지 값이 진짜가 아닐 때(날씨·공기를 못 받아 지어낸 예시뿐) — 신호등 불을 진짜처럼 켜지 않아요. 둘러보기(?tour)·시험(?mock)은 예시 그대로.
  function dustFake() {
    if (!S.board || sampleOk()) return false;
    var B = S.board.board;
    return B ? B.dustSource === 'mock' : (S.board.source !== 'live' && S.board.source !== 'partial');
  }
  function head(title, extra) { return '<div class="m-head">' + (extra || '') + '<span class="m-title">' + title + '</span><button type="button" class="m-x" data-close aria-label="닫기">' + X_SVG + '</button></div>'; }
  function v(x, unit) { return x == null ? '<span class="v">-</span>' : '<span class="v">' + esc(x) + (unit || '') + '</span>'; }

  // 날씨 자세히 창(해·달 / 하단 바 「날씨」 / 하루 열기 날씨 단계). tab: 'now'(기본)|'hours'|'week'|'more' — 문자열일 때만(해·달 눌림의 이벤트는 무시)
  var GW = window.JMWxGlance;
  var WIND_OV = /^\d{1,2}(\.\d)?$/.test(Q.get('wind') || '') ? +Q.get('wind') : null;   // 점검용: ?wind=10 (날씨 창에서만 그 풍속으로 보여요)
  function glanceInfo(slot, D, pop) {
    var B = S.board.board || null, dust = S.board.dust, g = dust ? Math.max((dust.pm10 && dust.pm10.grade) || 0, (dust.pm25 && dust.pm25.grade) || 0) : 0;
    var dp = dust && g >= 1 ? (((dust.pm10 && dust.pm10.grade || 0) >= ((dust.pm25 && dust.pm25.grade) || 0)) ? dust.pm10 : dust.pm25) : null;
    var hm = function (iso) { var m = /T(\d{2}):(\d{2})/.exec(iso || ''); return m ? +m[1] + ':' + m[2] : null; };
    var more = B && B.more || {}, sun = (B && B.sun) || {};
    return { sky: slot.word, temp: slot.temp, feels: isNow() ? (D.feels != null ? D.feels : null) : null, hi: D.tmx, lo: D.tmn, pop: pop, icon: slot.icon, state: slot.state, isNow: isNow(), dayLabel: slotTitle(slot),
      rain: isNow() && GW ? GW.rainOf(B, now(), B && B.timeline) : null,
      wind: !isNow() ? null : WIND_OV != null ? WIND_OV : D.wsd != null && isFinite(+D.wsd) ? +D.wsd : null,
      dust: isNow() && dp ? { grade: g, word: dp.word, face: V(DUST_FACE[g]) } : null,
      sunrise: isNow() ? hm(more.sunrise || sun.sunrise) : null, sunset: isNow() ? hm(more.sunset || sun.sunset) : null };
  }
  // 큰 날씨 장면(js/wx-scene.js·css/wx-scene.css): 첫 화면에서는 받지 않고, 날씨 창을 처음 열 때 한 번만 받아요. 못 받으면 글자 칸만으로도 창은 그대로 쓸 수 있어요.
  var sceneP = null;
  function sceneLoad() {
    if (sceneP) return sceneP;
    var css = new Promise(function (ok) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = V('css/wx-scene.css'); l.onload = l.onerror = ok; document.head.appendChild(l); });
    sceneP = Promise.all([css, loadJs('js/wx-scene.js')]); sceneP.catch(function () { sceneP = null; });
    return sceneP;
  }
  window.JMWxSceneLoad = function () { return sceneLoad().then(function () { return S.season; }); };   // 바람 공부(js/wind-activity.js)도 같은 장면을 써요
  function wxScene(slot, GI) {
    var mark = $('modalBox').querySelector('.wxg'); if (!mark) return;
    var ph = phaseOfSlot(slot), spec = { season: S.season, state: slot.state, ms: GI.wind, temp: GI.temp, night: ph === 'night', dusty: !!(GI.dust && GI.dust.grade >= 3) };
    sceneLoad().then(function () { if (mark.isConnected && S.modal === 'detail') JMWxScene.mount($('modalBox'), spec); }).catch(function (e) { console.warn('[날씨 장면]', e); });
  }
  function openDetail(tab) {
    tab = typeof tab === 'string' ? tab : 'now';
    if (wxWait(function () { openDetail(tab); })) return;
    var slot = curSlot(); if (!slot) return;
    var D = S.board.detail[isNow() ? 'today' : S.day] || {};
    var pop = slot.pop != null ? slot.pop : D.pop;
    var o = outfitFor(slot), OP = outfitPlan(slot);
    var GI = GW ? glanceInfo(slot, D, pop) : null;
    var ofHtml = (OP ? '<div class="outfit-row wxg-t" data-of="1"><span class="col"><span class="k">옷차림</span><span class="v">' + esc(OP.say) + '</span></span><span class="items"><span class="ofp">' + JMOutfitKit.figureHtml(OP.layers, {}) + '</span>' +
        OP.shown.slice(0, 3).map(function (k) { return '<span class="circ"><img src="' + esc(JMOutfitKit.iconUrl(k, 'j')) + '" alt=""></span>'; }).join('') + '</span></div>' :
      o ? '<div class="outfit-row wxg-t"><span class="col"><span class="k">옷차림</span><span class="v">' + esc(o.say) + '</span></span><span class="items"><span class="circ person"><img src="' + esc(o.pick) + '" alt=""></span>' +
        o.items.map(function (s) { return '<span class="circ"><img src="' + esc(s) + '" alt=""></span>'; }).join('') + '</span></div>' : '');
    var nowHtml = GW ? GW.html(GI, ofHtml) : '<div class="grid3">' +
      '<div class="cell" style="background:#FDEEEE"><svg viewBox="0 0 24 24" fill="none" stroke="#E0342B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="M6 11l6-6 6 6"/></svg><span class="col"><span class="k">' + (!isNow() && S.day === 'tomorrow' ? '내일 ' : '') + '최고</span>' + v(D.tmx, '°') + '</span></div>' +
      '<div class="cell" style="background:#EAF7FD"><svg viewBox="0 0 24 24" fill="none" stroke="#0A7FB0" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M6 13l6 6 6-6"/></svg><span class="col"><span class="k">' + (!isNow() && S.day === 'tomorrow' ? '내일 ' : '') + '최저</span>' + v(D.tmn, '°') + '</span></div>' +
      '<div class="cell" style="background:#FFF4E3"><svg viewBox="0 0 24 24" fill="none" stroke="#F05E5E" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0z"/><path d="M12 9v7"/></svg><span class="col"><span class="k">체감온도</span>' + v(isNow() ? D.feels : null, '°') + '</span></div>' +
      '<div class="cell" style="background:#EAF7FD"><svg viewBox="0 0 24 24" fill="none" stroke="#00B0F0" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5"/></svg><span class="col"><span class="k">습도</span>' + v(D.reh, '%') + '</span></div>' +
      '<div class="cell" style="background:#EEF8F3"><img src="img/icons/weather_06_wind.png" alt=""><span class="col"><span class="k">바람</span>' + (D.wsd == null ? v(null) : '<span class="v">' + esc(D.wsd) + '<span class="u">m/s</span>' + '</span>') + '</span></div>' +
      '<div class="cell" style="background:#FDEFF4"><img src="img/icons/item_umbrella.png" alt=""><span class="col"><span class="k">비 올 확률</span>' + v(pop, '%') + '</span></div>' +
      '</div>' + ofHtml;
    // 탭(js/weather-tabs.js, 2026-12-04): 지금 · 시간별 · 이번 주 · 자세히 — 열 때마다 「지금」부터
    var TB = window.JMWxTabs;
    var html = head(esc(slotTitle(slot) + ' ' + slot.word + ' ' + (slot.temp == null ? '' : slot.temp + '°')), '<span class="kma-tile mid"><img class="kma-ico" src="' + esc(slot.icon) + '" alt=""></span>') +
      (TB ? TB.html(nowHtml, slotTitle(slot), slot.icon) : nowHtml) +
      (isNow() ? '<div class="wx-golist"><button type="button" class="wq-go" data-wq="detail"><img src="' + esc(slot.icon) + '" alt=""><span><b>오늘 날씨 고르기</b><small>그림 중에서 오늘 날씨를 찾아요</small></span></button>' +
        '<button type="button" class="wq-go" data-wxstudy="1"><img src="' + esc(V('bar/icons/btn_thermo.svg')) + '" alt=""><span><b>날씨 학습</b><small>온도계 공부 · 날씨 고르기</small></span></button></div>' : '') +
      '<div class="pop-foot">' + esc(updatedText()) + ' · ' + $('dataCredit').innerHTML + '날씨 아이콘: 기상청 날씨누리(<a href="https://www.weather.go.kr" target="_blank" rel="noopener">www.weather.go.kr</a>, 공공누리 제4유형)<span class="wxt-src"></span></div>';
    var SF = window.JMSunFlow && JMSunFlow.on();   // 해 → 날씨 자세히·학습 활동이 한 틀(js/sun-flow.js · config.sunFlow)
    openModal(html, { name: 'detail', cls: (TB ? 'wxt-box' : '') + (SF ? ' sf-box' : ''), width: 1400, label: slotTitle(slot) + ' 날씨 자세히' });
    if (TB) try {
      TB.bind($('modalBox'), { board: S.board.board || null, now: now(), offDay: offDay, V: V, esc: esc, chime: chime, dustFace: DUST_FACE, humidity: D.reh,
        setSrc: function (t) { var e = $('modalBox').querySelector('.wxt-src'); if (e) e.textContent = t ? ' · ' + t : ''; } });
    } catch (e) { console.warn('[날씨 탭]', e); }
    var orow = $('modalBox').querySelector('.outfit-row[data-of]'); if (orow && isNow()) { orow.style.cursor = 'pointer'; orow.addEventListener('click', function () { openOutfit(); }); }
    var wqb = $('modalBox').querySelector('[data-wq]'); if (wqb) wqb.addEventListener('click', function () { chime(); openWxQuiz('detail'); });
    var wsb = $('modalBox').querySelector('[data-wxstudy]'); if (wsb) wsb.addEventListener('click', function () { chime(); try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'btn', detail: 'wxbundle_detail' } })); } catch (e) {} if (window.JMBundle) JMBundle.open('weather'); else openWxQuiz('detail'); }); // 날씨 학습 모음(온도계 공부·날씨 고르기) — 학습 칩과 같은 곳
    if (GW) { GW.markWind(); wxScene(slot, GI); }
    var gh = $('modalBox').querySelector('.wxg-hero'); if (gh) gh.addEventListener('click', function () { chime(); speak(gh.getAttribute('data-say') || ''); }); // 큰 그림을 누르면 읽어 줘요
    if (tab !== 'now') { var tb = $('modalBox').querySelector('.wxt-tab[data-wxt="' + tab + '"]'); if (tb) tb.click(); }
    if (SF) JMSunFlow.detailOpened({ tab: tab, title: slotTitle(slot) + ' ' + slot.word + (slot.temp == null ? '' : ' ' + slot.temp + '°'), icon: slot.icon, say: GW && GI ? GW.sayOf(GI) : '', info: GI });
    if (!(SF && JMSunFlow.quiet())) sayWeather(slot);   // 활동에서 날씨 창으로 돌아올 때는 다시 읽지 않아요
  }

  function openDust(fromBar) {
    if (wxWait(function () { openDust(fromBar); })) return;
    var d = S.board.dust, g1 = d.pm10.grade || 0, g2 = d.pm25.grade || 0, bad = Math.max(g1, g2) >= ((S.people && S.people.rules.dustBadGrade) || 3);
    function card(k, x, g) { return '<div class="dust-card" style="background:' + DUST_BG[g] + '"><span class="k">' + k + '</span><img src="' + DUST_FACE[g] + '" alt=""><span class="grade g' + g + '">' + esc(x.word) + '</span></div>'; }
    var DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7 10.5l5 5 5-5"/><path d="M5 20h14"/></svg>';
    var PR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/></svg>';
    var html = head('미세먼지 · 오늘 공기') + '<div class="dust2">' + card('미세먼지', d.pm10, g1) + card('초미세먼지', d.pm25, g2) + '</div>' +
      (dustFake() ? '<div class="dust-fake" role="note">연습 · 진짜 오늘 공기가 아니에요 (미세먼지를 못 받았어요)</div>' : '') +
      '<div class="tip-row">' + (bad ? '<img src="' + V('img/icons/dust_kma/dust_mask.png') + '" alt="">' : '') + (bad ? '마스크를 써요. 바깥 놀이는 줄여요.' : '바깥 활동을 해도 좋아요.') + '</div>' +
      '<div class="dws-row" id="dwsRow" data-mode="dl"><span class="dws-k"><b class="m-dl">학습지</b><b class="m-pr">인쇄할 것</b></span>' +
      '<button type="button" class="dws-b easy" data-lv="easy">' + DL + PR + '<span><span class="m-dl">학습지 내려받기</span><span class="m-pr">학습지 인쇄</span> <em>(쉬움)</em></span></button>' +
      '<button type="button" class="dws-b normal" data-lv="normal">' + DL + PR + '<span><span class="m-dl">학습지 내려받기</span><span class="m-pr">학습지 인쇄</span> <em>(보통)</em></span></button>' +
      '<button type="button" class="dws-b ans" data-lv="answer">' + DL + PR + '<span>정답지</span></button>' +
      '<button type="button" class="dws-p" id="dwsPrint"><span class="m-dl">' + PR + '바로 인쇄</span><span class="m-pr">← 내려받기</span></button></div>' +
      '<div class="dvid"><div class="dvid-k">영상으로 배워요 <small>짧은 만화·노래 · 누르면 크게 나와요</small></div><div class="dvid-row" id="dvidRow"><span class="dvid-wait">영상 목록을 불러오는 중…</span></div></div>';
    openModal(html, { name: 'dust', cls: 'dust-box', width: 1500, label: '미세먼지 자세히' });
    var row = $('dwsRow');
    row.querySelectorAll('.dws-b').forEach(function (b) { b.addEventListener('click', function () { dustWorksheet(b, b.dataset.lv, row.dataset.mode === 'pr'); }); });
    $('dwsPrint').addEventListener('click', function () { row.dataset.mode = row.dataset.mode === 'pr' ? 'dl' : 'pr'; chime(); });
    loadDustVideos().then(renderDustVideos);
    if (sayOn()) setTimeout(function () { speak(VL('dust', d.pm10.word, d.pm25.word) || ('오늘 미세먼지는 ' + d.pm10.word + ', 초미세먼지는 ' + d.pm25.word + '이에요. ' + (bad ? '마스크를 써요.' : ''))); }, fromBar ? 900 : 0);
    if (!fromBar) chime();
  }

  // ── 오늘의 공기 학습지(js/dust-worksheet.js): 버튼을 누르면 PDF 파일을 바로 내려받아요 ──
  function dustWsData() {
    var d = S.board.dust, at = (S.board.attribution || []).filter(function (a) { return a && a.text && /air|CAMS|에어코리아|미세/i.test(a.text); });
    var credit = at.length ? String(at[0].text).replace('Air quality: Copernicus Atmosphere Monitoring Service (CAMS) via Open-Meteo.com', 'CAMS via Open-Meteo') + (at[0].licence ? ' (' + at[0].licence + ')' : '') : '';
    return { date: now(), pm10: { grade: d.pm10.grade || 0, word: d.pm10.word }, pm25: { grade: d.pm25.grade || 0, word: d.pm25.word }, credit: credit, sample: S.board.source !== 'live' };
  }
  function dustWorksheet(btn, level, printMode) {
    if (!window.DustWorksheet || btn.classList.contains('busy')) return;
    var lab = btn.querySelector('span'), keep = lab.innerHTML;
    btn.classList.add('busy'); lab.textContent = '만드는 중…'; chime();
    var job = printMode ? DustWorksheet.print({ level: level, data: dustWsData() }) : DustWorksheet.download({ level: level, data: dustWsData() });
    job.then(function () {
      lab.textContent = printMode ? '인쇄 창을 열었어요' : '내려받았어요!';
      if (!printMode) speak('학습지를 내려받았어요.');
    }, function (e) { console.warn('[학습지]', e); lab.textContent = '다시 눌러 주세요'; })
      .then(function () { setTimeout(function () { btn.classList.remove('busy'); lab.innerHTML = keep; }, 1800); });
  }

  // ── 영상으로 배워요(data/dust_videos.json): 유튜브 개인정보 보호 모드로 상황판 안에서 틀어요 ──
  var VLEN = LS + 'vidLen:';
  function loadDustVideos() {
    if (S.dustVids) return Promise.resolve(S.dustVids);
    return TMO(fetch(V('data/dust_videos.json')), 12000).then(function (r) { return r.json(); }).then(function (j) { S.dustVids = (j.videos || []).filter(function (v) { return v && /^[\w-]{11}$/.test(v.id); }).slice(0, 6); return S.dustVids; })
      .catch(function () { return []; });
  }
  function fmtLen(sec) { sec = Math.round(sec); return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2); }
  function vidLen(v) { var l = v.length; if (!l) try { l = localStorage.getItem(VLEN + v.id) || ''; } catch (e) {} return l; }
  function renderDustVideos(list) {
    var row = $('dvidRow'); if (!row || S.modal !== 'dust') return;
    if (!list.length) { row.innerHTML = '<span class="dvid-wait">영상 목록을 불러오지 못했어요.</span>'; return; }
    row.style.gridTemplateColumns = 'repeat(' + Math.max(list.length, 3) + ', minmax(0, 1fr))';
    row.innerHTML = list.map(function (v, i) {
      var len = vidLen(v);
      return '<button type="button" class="dvid-card" data-i="' + i + '" aria-label="영상: ' + esc(v.title) + ' (' + esc(v.channel) + ')">' +
        '<span class="th"><img src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility=\'hidden\'"><i class="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="#fff"/></svg></i>' +
        (len ? '<span class="len">' + esc(len) + '</span>' : '') + (v.tag ? '<span class="tag">' + esc(v.tag) + '</span>' : '') + '</span>' +
        '<span class="tt">' + esc(v.short || v.title) + '</span><span class="ch">' + esc(v.channel) + '</span></button>';
    }).join('');
    row.querySelectorAll('.dvid-card').forEach(function (b) { b.addEventListener('click', function () { playDustVideo(list[+b.dataset.i]); }); });
  }
  var ytApiP = null;
  function loadYtApi() {
    if (window.YT && YT.Player) return Promise.resolve(true);
    if (ytApiP) return ytApiP;
    ytApiP = new Promise(function (res) {
      var prev = window.onYouTubeIframeAPIReady, t = setTimeout(function () { res(false); }, 4000);
      window.onYouTubeIframeAPIReady = function () { clearTimeout(t); if (prev) try { prev(); } catch (e) {} res(true); };
      var sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; sc.async = true; sc.onerror = function () { clearTimeout(t); ytApiP = null; res(false); };
      document.head.appendChild(sc);
    });
    return ytApiP;
  }
  function watchUrl(v) { return 'https://www.youtube.com/watch?v=' + encodeURIComponent(v.id); }
  function playDustVideo(v) {
    if (!v) return;
    if (v.embed === false) { window.open(watchUrl(v), '_blank', 'noopener'); return; }
    closeDustVideo();
    var ov = document.createElement('div'); ov.id = 'vidOv'; ov.className = 'vid-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '영상: ' + v.title);
    ov.innerHTML = '<div class="vid-back"></div><div class="vid-box"><div class="vid-head"><span class="vid-title">' + esc(v.title) + '</span><span class="vid-ch">' + esc(v.channel) + '</span>' +
      '<button type="button" class="vid-x" aria-label="영상 닫기">' + X_SVG + '<span>닫기</span></button></div>' +
      '<div class="vid-frame"><div id="vidPlayer"></div><div class="vid-fail" hidden><p>이 영상은 상황판 안에서 볼 수 없어요.</p><a class="vid-yt" href="' + esc(watchUrl(v)) + '" target="_blank" rel="noopener">유튜브에서 보기</a></div></div>' +
      '<div class="vid-foot">유튜브 개인정보 보호 모드(youtube-nocookie.com)로 재생 · 영상 저작권은 만든 곳에 있어요 · <a href="' + esc(watchUrl(v)) + '" target="_blank" rel="noopener">유튜브에서 열기</a></div></div>';
    $('ui').appendChild(ov); S.vid = { v: v, player: null };
    ov.querySelector('.vid-x').addEventListener('click', closeDustVideo);
    ov.querySelector('.vid-back').addEventListener('click', closeDustVideo);
    ov.querySelector('.vid-x').focus({ preventScroll: true });
    try { if (ready()) WS.mute(true); if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    clearTimeout(S.modalTimer); pauseBarTimer();
    function fail() { var f = ov.querySelector('.vid-fail'); if (f) { f.hidden = false; var p = $('vidPlayer'); if (p) p.style.visibility = 'hidden'; } }
    function plain() {
      var el = $('vidPlayer'); if (!el) return;
      el.outerHTML = '<iframe id="vidPlayer" src="https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0&playsinline=1&modestbranding=1" title="' + esc(v.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    }
    loadYtApi().then(function (ok) {
      if (!S.vid || S.vid.v !== v) return;
      if (!ok) { plain(); return; }
      try {
        S.vid.player = new YT.Player('vidPlayer', {
          host: 'https://www.youtube-nocookie.com', videoId: v.id, width: '100%', height: '100%',
          playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1, origin: location.origin },
          events: {
            onReady: function (e) { try { var sec = e.target.getDuration(); if (sec > 0) localStorage.setItem(VLEN + v.id, fmtLen(sec)); e.target.playVideo(); } catch (x) {} },
            onError: function (e) { if (e.data === 100 || e.data === 101 || e.data === 150 || e.data === 153) fail(); }
          }
        });
      } catch (e) { plain(); }
    });
  }
  function closeDustVideo() {
    var ov = $('vidOv'); if (!ov) return;
    try { if (S.vid && S.vid.player && S.vid.player.destroy) S.vid.player.destroy(); } catch (e) {}
    ov.remove(); S.vid = null;
    applySoundPrefs();
    if (S.modal === 'dust') { loadDustVideos().then(renderDustVideos); var b = document.querySelector('#modalBox .m-x'); if (b) b.focus({ preventScroll: true }); }
  }

  function openOutfit() {
    if (wxWait(openOutfit)) return;
    var slot = S.board.today[0], keepDay = S.day, keepSel = S.sel;
    S.day = 'today'; S.sel = 0; var o = outfitFor(slot); S.day = keepDay; S.sel = keepSel;
    var P = outfitPlan(slot); if (P) return openOutfitPlan(slot, P, o);
    if (!o) { openSoon({ label: '옷차림', icon: 'bar/icons/btn_outfit.png' }); return; }
    var cw = castWho();   // 관리 「캐릭터」: both | j | m
    var html = head('오늘 옷차림') + '<div class="outfit-big"><div class="persons">' + (cw !== 'm' ? '<figure><img class="person" src="' + esc(o.src) + '" alt="정이: ' + esc(o.sub) + '"><figcaption>정이</figcaption></figure>' : '') +
      (o.srcAlt && cw !== 'j' ? '<figure><img class="person" src="' + esc(o.srcAlt) + '" alt="무니: ' + esc(o.sub) + '"><figcaption>무니</figcaption></figure>' : '') + '</div>' +
      '<div><div class="say">' + esc(o.say) + '</div><div class="sub">지금 ' + esc(slot.word) + ' ' + slot.temp + '° · ' + esc(o.sub) + '</div>' +
      '<div class="extra">' + o.items.map(function (s) { return '<span class="circ"><img src="' + esc(s) + '" alt=""></span>'; }).join('') + '</div></div></div>';
    openModal(html, { name: 'outfit', width: 1500, label: '오늘 옷차림' });
    setTimeout(function () { speak(VL('outfit', o.say, o.feels != null ? o.feels : slot.temp, o.band) || ('오늘은 ' + o.say + '.')); }, 900);
  }

  // ===== 오늘 날씨 고르기(js/weather-quiz.js): 정답은 상황판 '지금' 날씨 · 누를 때만 불러와요 =====
  var WQL = null;
  function wqLoad() {
    if (WQL) return WQL;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = V('css/weather-quiz.css'); document.head.appendChild(l);
    WQL = window.JMWeatherQuiz ? Promise.resolve() : loadJs('js/weather-quiz.js');
    WQL.catch(function () { WQL = null; if (l.parentNode) l.parentNode.removeChild(l); });
    return WQL;
  }
  function openWxQuiz(from) {
    if (wxWait(function () { openWxQuiz(from); })) return;
    try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'btn', detail: 'wxquiz_' + (from || 'go') } })); } catch (e) {}
    wqLoad().then(function () {
      var slot = S.board.today[0], det = (S.board.detail && S.board.detail.today) || {}, OP = outfitPlan(slot);
      // 기온 문제의 정답 = 옷차림 창과 같은 체감온도(JMOutfitKit) → 같은 4칸(js/temp-bands.js)
      var fl = OP && OP.info && OP.info.feels != null ? Math.round(OP.info.feels) : det.feels == null ? null : det.feels;
      if (S.modal) closeModal(); if (S.barOpen) toggleBar(false);
      JMWeatherQuiz.open($('stage'), { slot: slot, feels: fl, tp: OP && OP.s4 ? OP.s4 : null, dustBad: Math.max((S.board.dust.pm10 || {}).grade || 0, (S.board.dust.pm25 || {}).grade || 0) >= ((S.people && S.people.rules.dustBadGrade) || 3), speak: function (t) { speak(t); }, chime: function () { chime(); } });
    }, function () { var m = $('ofMsg'); if (m) m.textContent = '활동을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'; });
  }

  // ===== 오늘 옷차림 창 이어 붙임: 규칙 = JMOutfit(config.js mascotOutfit, 마스코트와 같은 것) · 그림 = 마스코트와 같은 옷 층 =====
  function outfitPlan(slot) {
    var K = window.JMOutfitKit; if (!K || !window.JMOutfit || !slot || slot.temp == null) return null;
    if (slot === S.board.today[0]) return K.today();
    var st = slot.state, snow = st === 'snow', rain = st === 'rain' || st === 'shower';
    return K.plan({ temp: slot.temp, cloud: st === 'clear' ? 0.1 : st === 'mostly_cloudy' ? 0.5 : 0.9, sunAlt: 30, plate: st, rainRate: rain ? (st === 'shower' ? 4 : 1) : 0, snowRate: snow ? 0.5 : 0, wmo: snow ? 73 : rain ? (st === 'shower' ? 81 : 61) : 0, windSpeed: 0 }, 0, true);
  }
  var OFL = {}; // 활동·학습지·PPT 코드는 누를 때만 불러와요
  function ofLoad(kind) {
    if (OFL[kind]) return OFL[kind];
    var files = { act: [['js/outfit-activity.js', 'JMOutfitActivity']], dress: [['js/dress-rules.js', 'JMDressRules'], ['js/dress-art.js', 'JMDressArt'], ['js/dress-up.js', 'JMDressUp']], sheet: [['js/outfit-sheet.js', 'JMOutfitSheet']], ppt: [['js/outfit-sheet.js', 'JMOutfitSheet'], ['js/outfit-ppt.js', 'JMOutfitPpt']] }[kind];
    if (kind === 'act' || kind === 'dress') { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = V(kind === 'act' ? 'css/outfit-activity.css' : 'css/dress-up.css'); document.head.appendChild(l); }
    OFL[kind] = files.reduce(function (p, f) { return p.then(function () { return window[f[1]] ? 0 : loadJs(f[0]); }); }, Promise.resolve());
    OFL[kind].catch(function () { OFL[kind] = null; });
    return OFL[kind];
  }
  function ofMsg(t) { var m = $('ofMsg'); if (m) m.textContent = t || ''; }
  // 「오늘 뭐 입을까?」(js/dress-up.js): 창밖 보기 → 캐릭터 → 현관에서 골라 입기 → 밖으로. 누를 때만 불러와요
  function openDressUp(onFail) {
    ofLoad('dress').then(function () {
      if (S.modal) closeModal(); if (S.barOpen) toggleBar(false);
      JMDressUp.open($('stage'), { speak: function (t) { speak(t); }, chime: function () { chime(); }, onThermo: function () { openThermo('dressup'); } });
    }, function () { if (onFail) onFail(); });
  }
  function ofData(slot, P) { return { plan: P, date: now(), slot: slot && slot.word ? { word: slot.word, icon: V(slot.icon) } : null, sample: S.board.source !== 'live' }; }
  // 「정이만」「무니만」이면 날씨에 맞는 그 친구 한 명의 그림(img/people)을 보여 줘요. 둘 다면 옷 층 그림(정이·무니 한 쌍).
  function planFigure(K, P, o) {
    if (window.JMSchool && !JMSchool.has('mascot')) return ''; // 정이·무니가 없는 학교: 빈 그림 칸을 두지 않아요
    var cw = castWho();
    if (cw !== 'both' && o) {
      var src = cw === 'm' ? (o.srcAlt || o.src) : o.src;
      return '<figure class="of-solo"><img class="person" src="' + esc(src) + '" alt="' + (cw === 'm' ? '무니' : '정이') + ': ' + esc(o.sub) + '"><figcaption>' + (cw === 'm' ? '무니' : '정이') + '</figcaption></figure>';
    }
    return K.figureHtml(P.layers, {}) + '<div class="names"><span>정이</span><span>무니</span></div>';
  }
  // 날씨에 맞는 사람 그림(정이 'j' | 무니 'm') — 우하단 장면·「날씨 옷차림」 모습이 써요
  function personUrl(side) {
    var slot = S.board && S.board.today && S.board.today[0], keep = S.altFlip, o = null;
    try { o = slot && outfitFor(slot); } catch (e) {}
    S.altFlip = keep;
    if (o) return side === 'm' ? (o.srcAlt || o.src) : o.src;
    return V('img/people/person_mild' + (side === 'm' ? '_muni' : '') + '.png');
  }
  function castWho() { var w = window.JMDaily && JMDaily.cast ? JMDaily.cast() : 'both'; return w === 'j' || w === 'm' ? w : 'both'; }
  function openOutfitPlan(slot, P, o) {
    var K = window.JMOutfitKit;
    var DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7 10.5l5 5 5-5"/><path d="M5 20h14"/></svg>';
    var PR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/></svg>';
    var B = function (k, img, t, sub) { return '<button type="button" class="ofm-btn ofm-' + k + '" data-of="' + k + '"><img src="' + V('img/outfit/' + img) + '" alt=""><span><b>' + t + '</b><small>' + sub + '</small></span></button>'; };
    var figs = planFigure(K, P, o);
    var html = head('오늘 옷차림') + '<div class="outfit-big">' + (figs ? '<div class="persons">' + figs + '</div>' : '') +
      '<div class="ot"><div class="say">' + esc(P.say) + '</div><div class="sub">지금 ' + esc(K.wxOf(P, slot).word) + ' ' + (K.temp(P) == null ? slot.temp : K.temp(P)) + '° · ' + esc(P.names.join(', ')) + '</div>' +
      (figs && P.special && window.JMDaily && JMDaily.sayFor(P.special) ? '<div class="sub md-sp">' + esc(JMDaily.sayFor(P.special)) + '</div>' : '') +
      '<div class="extra">' + P.shown.map(function (k) { return '<span class="circ"><img src="' + esc(K.iconUrl(k, 'j')) + '" alt="' + esc(K.labelOf(k)) + '"></span>'; }).join('') + '</div>' +
      '<div class="why">' + K.whyChips(P).map(function (c) { return '<span class="' + c.k + '">' + esc(c.text) + '</span>'; }).join('') + '</div></div></div>' +
      '<div class="ofm-grid">' + B('dress', 'menu_dress.svg', '오늘 뭐 입을까?', '창밖 보고 · 골라 입고 · 나가 봐요') + (figs ? B('act', 'menu_activity.svg', '옷 입혀 봐요', '정이·무니에게 옷 입히기') : '') + B('sheet', 'menu_sheet.svg', '옷차림 학습지', '미리 보고 · 인쇄') + B('ppt', 'menu_ppt.svg', '옷차림 PPT', '오늘 수업용 · 내려받기') + '</div>' +
      '<div class="dws-row" id="owsRow" data-mode="dl"><span class="dws-k"><b class="m-dl">학습지</b><b class="m-pr">인쇄할 것</b></span>' +
      '<button type="button" class="dws-b easy" data-lv="easy">' + DL + PR + '<span><span class="m-dl">학습지 내려받기</span><span class="m-pr">학습지 인쇄</span> <em>(쉬움)</em></span></button>' +
      '<button type="button" class="dws-b normal" data-lv="normal">' + DL + PR + '<span><span class="m-dl">학습지 내려받기</span><span class="m-pr">학습지 인쇄</span> <em>(보통)</em></span></button>' +
      '<button type="button" class="dws-b ans" data-lv="answer">' + DL + PR + '<span>정답지</span></button>' +
      '<button type="button" class="dws-p" id="owsPrint"><span class="m-dl">' + PR + '바로 인쇄</span><span class="m-pr">← 내려받기</span></button></div>' +
      '<p class="calm-msg" id="ofMsg" role="status" aria-live="polite"></p>';
    openModal(html, { name: 'outfit', cls: 'outfit-box', width: 1500, label: '오늘 옷차림' });
    var box = $('modalBox'), row = $('owsRow'), D = function () { return ofData(slot, P); };
    box.querySelectorAll('[data-of]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.of; chime();
        if (k === 'dress') { ofMsg('불러오는 중…'); openDressUp(function () { ofMsg('활동을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'); }); }
        else if (k === 'act') {
          ofMsg('불러오는 중…');
          ofLoad('act').then(function () {
            closeModal(); if (S.barOpen) toggleBar(false);
            JMOutfitActivity.open($('stage'), { slot: D().slot, date: now(), speak: function (t) { speak(t); }, chime: function () { chime(); }, onPpt: function () { openOutfit(); setTimeout(function () { var p = box.querySelector('.ofm-ppt'); if (p) p.click(); }, 400); } });
          }, function () { ofMsg('활동을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'); });
        } else if (k === 'ppt') {
          b.disabled = true; ofMsg('PPT를 만들고 있어요…');
          ofLoad('ppt').then(function () { return JMOutfitPpt.make(D()); }).then(function (r) { ofMsg('내려받았어요: ' + r.fileName); }, function (e) { ofMsg('PPT를 만들지 못했어요. 인터넷 연결을 확인해 주세요.'); console.warn('[옷차림 PPT]', e); })
            .then(function () { b.disabled = false; });
        } else if (k === 'sheet') {
          ofMsg('학습지를 그리는 중…');
          ofLoad('sheet').then(function () { ofMsg(''); return JMOutfitSheet.preview(box, D()); }, function () { ofMsg('학습지를 불러오지 못했어요.'); });
        }
      });
    });
    row.querySelectorAll('.dws-b').forEach(function (b) { b.addEventListener('click', function () { ofSheet(b, b.dataset.lv, row.dataset.mode === 'pr', D()); }); });
    $('owsPrint').addEventListener('click', function () { row.dataset.mode = row.dataset.mode === 'pr' ? 'dl' : 'pr'; chime(); });
    ofLoad('sheet'); // 미리 불러 두기
    setTimeout(function () { speak(VL('outfit', P.say, P.info && P.info.feels != null ? P.info.feels : slot.temp, P.band) || ('오늘은 ' + P.say + '.')); }, 900);
  }
  function ofSheet(btn, level, printMode, data) {
    if (btn.classList.contains('busy')) return;
    var lab = btn.querySelector('span'), keep = lab.innerHTML;
    btn.classList.add('busy'); lab.textContent = '만드는 중…'; chime();
    ofLoad('sheet').then(function () { return printMode ? JMOutfitSheet.print({ level: level, data: data }) : JMOutfitSheet.download({ level: level, data: data }); }).then(function () {
      lab.textContent = printMode ? '인쇄 창을 열었어요' : '내려받았어요!';
      if (!printMode) speak('학습지를 내려받았어요.');
    }, function (e) { console.warn('[옷차림 학습지]', e); lab.textContent = '다시 눌러 주세요'; })
      .then(function () { setTimeout(function () { btn.classList.remove('busy'); lab.innerHTML = keep; }, 1800); });
  }

  // 학습지(새 창: 인쇄할 때 상황판 화면이 섞이지 않게). 상황판이 받은 자료를 넘겨요.
  function openWorksheet() { // 하단 바 「학습지」: 영역별 총모음(js/bundle.js). 못 열면 날씨 학습지로
    if (window.JMBundle) JMBundle.open('all'); else openWxWorksheet();
  }
  function openWxWorksheet() {
    if (!window.WEATHER_BOARD && S.board) window.WS_BOARD = S.board;
    if (window.JMSheetFrame && JMSheetFrame.open()) return; // 새 탭 대신 상황판 안 창(js/meal-link.js) + 큰 「인쇄」·닫기. 못 열면 아래 예전처럼 새 탭
    var w = null; try { w = window.open('worksheet/worksheet.html', 'jm-worksheet'); } catch (e) {}
    if (!w) location.href = (window.JMSchool ? JMSchool.url('worksheet/worksheet.html') : 'worksheet/worksheet.html');
  }

  // 하루 일과(js/day-schedule.js): 버튼을 누를 때만 불러와요
  function openDaySchedule(b, icon) {
    var done = window.JMDay ? Promise.resolve() : import(new URL(V('js/day-schedule.js'), document.baseURI).href);
    done.then(function () { return window.JMDay.open(); }).catch(function (e) { console.warn('[하루 일과]', e); openSoon({ label: b.label, icon: icon }); });
  }
  // 정이·무니가 없는 학교(학교 프로필 character 'neutral', js/school.js): 장면 속 마스코트 자리에 학교 무관 「메뉴」 표지판
  var NO_MASCOT = !!(window.JMSchool && !JMSchool.has('mascot'));
  function schoolMenuArt() { var sc = window.JMSchool && JMSchool.profile && JMSchool.profile.scene; return sc && sc.menuImg ? sc : null; }   // 학교 프로필 scene.menuImg(그 학교 마스코트+메뉴 표지판), 없으면 학교 무관 표지판
  function mascotImg() { if (NO_MASCOT) return V(schoolMenuArt() ? schoolMenuArt().menuImg : 'schools/neutral/menu.svg'); return V('img/mascot/' + (S.mascot && S.mascot.frames ? S.mascot.frames[0] : 'mascot_idle.png')); }
  // 말풍선·메뉴 바·학습 모음 창에 보이는 정이·무니: 오늘의 모습(js/mascot-daily.js). 장면 속 마스코트(옷 층)는 mascotImg 그대로예요.
  function bubbleImg() { return window.JMDaily && JMDaily.poseUrl ? JMDaily.poseUrl() : mascotImg(); }
  function openSoon(b) {
    var cs = (S.bar && S.bar.coming_soon_popup) || { title: '준비 중이에요', body: '곧 만나요!', button: '알겠어요', auto_close_sec: 4, speak: '{label}, 준비 중이에요. 곧 만나요!' };
    var html = '<div class="pics"><img class="icon" src="' + esc(b.icon) + '" alt=""><img class="masc" src="' + bubbleImg() + '" alt=""></div>' +
      '<div class="t1">' + esc(cs.title) + '</div><div class="t2">' + esc(b.label) + ' · ' + esc(cs.body) + '</div>' +
      '<button type="button" class="ok-btn" data-close>' + esc(cs.button) + '</button>';
    openModal(html, { name: 'soon', cls: 'soon', width: 900, label: b.label + ' 준비 중', autoClose: (cs.auto_close_sec || 4) * 1000 });
    setTimeout(function () { speak(VL('soon', b.label) || String(cs.speak || '').replace('{label}', b.label)); }, 700);
  }

  // ===== 오늘의 달력: 고르기 창(활동 · 달력 학습지 · 이번 주 학습지 · PPT). 활동·PPT 코드는 ../calendar/ 에서 누를 때만 불러와요 =====
  var CAL = '../calendar/', calLoaded = null;
  function loadJs(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = V(src); s.onload = res; s.onerror = function () { rej(new Error(src)); }; document.head.appendChild(s); }); }
  function calLoad() {
    if (calLoaded) return calLoaded;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = V(CAL + 'css/activity.css'); document.head.appendChild(l);
    calLoaded = ['js/art.js', 'js/data.js', 'js/activity.js', 'js/ppt.js'].reduce(function (p, f) { return p.then(function () { return loadJs(CAL + f); }); }, Promise.resolve());
    calLoaded.catch(function () { calLoaded = null; });
    return calLoaded;
  }
  function calMsg(t) { var m = document.querySelector('#modalBox .calm-msg, #modalBox .cb-msg'); if (m) m.textContent = t || ''; }
  function calPpt(ctx, btn) {
    if (btn) btn.disabled = true;
    calMsg('PPT를 만들고 있어요…');
    return calLoad().then(function () { return ctx && ctx.info ? ctx.info : JMCalData.load(now()); }).then(function (info) {
      return JMCalPpt.make({ today: ctx && ctx.today || now(), info: info });
    }).then(function (r) { calMsg('내려받았어요: ' + r.fileName); }, function (e) { calMsg('PPT를 만들지 못했어요. 인터넷 연결을 확인해 주세요.'); console.warn('[달력 PPT]', e); })
      .then(function () { if (btn) btn.disabled = false; });
  }
  function calActivity() {
    calMsg('불러오는 중…');
    calLoad().then(function () {
      closeModal();
      if (S.barOpen) toggleBar(false);
      JMCalActivity.open($('stage'), {
        date: now(), speak: function (t) { speak(t); }, chime: function () { chime(); },
        onPpt: function (ctx) { calPpt(ctx, ctx.button); }
      });
    }, function () { calMsg('활동을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'); });
  }
  function calSheet(kind) {
    var q = 'print.html?from=board&sheet=' + kind + (DATE_OV ? '&date=' + DATE_OV[1] + '-' + DATE_OV[2] + '-' + DATE_OV[3] : '');
    var w = null; try { w = window.open(CAL + q, 'jm-calendar-sheet'); } catch (e) {}
    if (!w) location.href = (window.JMSchool ? JMSchool.url(CAL + q) : CAL + q);
  }
  function openCalendar(fromBar) {
    if (window.JMCalBoard) { // 큰 달력 창(달·주 보기 · 우리 반 일정) — js/calendar-board.js
      var d0 = now();
      JMCalBoard.open({
        now: now, V: V, openModal: openModal, closeModal: closeModal, load: calLoad,
        activity: function () { calActivity(); }, ppt: function (btn) { calPpt(null, btn); }, sheet: calSheet,
        speak: function (t) { speak(t); }
      });
      if (!fromBar) chime();
      setTimeout(function () { speak(VL('calendar', dateText(d0)) || ('오늘은 ' + dateText(d0) + '이에요. 오늘의 달력 활동을 해 볼까요?')); }, fromBar ? 900 : 0);
      calLoad();
      return;
    }
    openCalendarSimple(fromBar);
  }
  function openCalendarSimple(fromBar) { // 큰 달력 창을 못 불러왔을 때의 예전 고르기 창
    var d = now();
    var B = function (k, img, t, sub) { return '<button type="button" class="calm-btn calm-' + k + '" data-cal="' + k + '"><img src="' + V(CAL + 'img/' + img) + '" alt=""><b>' + t + '</b><small>' + sub + '</small></button>'; };
    var html = '<div class="m-head"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#E8463B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg><span class="m-title" style="font-size:64px">오늘의 달력</span><button type="button" class="m-x" data-close aria-label="닫기">' + X_SVG + '</button></div>' +
      '<div class="calm-today"><img src="' + bubbleImg() + '" alt="정이와 무니"><span>오늘은 <b>' + esc(dateText(d)) + '</b>이에요</span></div>' +
      '<div class="calm-grid">' + B('activity', 'menu_activity.svg', '오늘의 달력 활동', '다 같이 아침 활동') + B('month', 'menu_month.svg', '달력 학습지', (d.getMonth() + 1) + '월 · 인쇄') +
      B('week', 'menu_week.svg', '이번 주 학습지', '월~금 · 인쇄') + B('ppt', 'menu_ppt.svg', 'PPT 내려받기', '오늘 아침 활동용') + '</div>' +
      '<p class="calm-msg" role="status" aria-live="polite"></p>';
    openModal(html, { name: 'calendar', cls: 'cal-box red', width: 1560, label: '오늘의 달력' });
    if (window.EvtMedia) EvtMedia.calButton($('modalBox'), d); // 지금 보이는 행사 자료가 있을 때만 「행사 자료」 단추
    $('modalBox').querySelectorAll('[data-cal]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.cal;
        if (k === 'activity') calActivity(); else if (k === 'ppt') calPpt(null, b); else calSheet(k);
      });
    });
    if (!fromBar) chime();
    setTimeout(function () { speak(VL('calendar', dateText(d)) || ('오늘은 ' + dateText(d) + '이에요. 오늘의 달력 활동을 해 볼까요?')); }, fromBar ? 900 : 0);
    calLoad(); // 미리 불러 두기(창을 연 동안)
  }

  function dataCreditsHtml() {
    var at = (S.board && S.board.attribution || []).filter(function (a) { return a && a.text; });
    if (!at.length) return '<h3>날씨 자료</h3><ul><li>지금은 예시 자료(연습용)를 보여 주고 있어요.</li></ul>';
    return '<h3>날씨·미세먼지 자료</h3><ul>' + at.map(function (a) {
      return '<li>' + (a.url ? '<a href="' + esc(a.url) + '" target="_blank" rel="noopener">' + esc(a.text) + '</a>' : esc(a.text)) + (a.licence ? ' (' + esc(a.licence) + ')' : '') + '</li>';
    }).join('') + '</ul>';
  }
  function openCredits() {
    var html = '<div class="m-head"><h2>출처</h2><button type="button" class="m-x" data-close aria-label="닫기">' + X_SVG.replace('56', '44').replace('56', '44') + '</button></div>' +
      dataCreditsHtml() +
      '<h3>날씨 아이콘</h3><ul><li>기상청 날씨누리(<a href="https://www.weather.go.kr" target="_blank" rel="noopener">www.weather.go.kr</a>) 날씨 아이콘, <a href="https://www.weather.go.kr/kma/guide/copyright.jsp" target="_blank" rel="noopener">공공누리 제4유형</a>(출처표시·상업적이용금지·변경금지) — 원본 그대로 표시</li></ul>' +
      '<h3>소리 (CC BY — 저작자 표시)</h3><ul>' +
      '<li>빗소리·소나기: <a href="https://freesound.org/people/alex36917/sounds/524605/" target="_blank" rel="noopener">"Rain"</a> by alex36917 (freesound), CC BY — 길이 줄임·반복 연결·음량 조정</li>' +
      '<li>천둥: <a href="https://freesound.org/people/digifishmusic/sounds/41739/" target="_blank" rel="noopener">"Storm"</a> by Digifish music (freesound), CC BY — 길이 줄임·반복 연결·음량 조정</li>' +
      '<li>미세먼지 배경: <a href="https://freesound.org/people/gezortenplotz/sounds/44796/" target="_blank" rel="noopener">"City"</a> by gezortenplotz (freesound), CC BY — 길이 줄임·반복 연결·음량 조정·저역 통과</li></ul>' +
      '<h3>소리 (CC0·퍼블릭 도메인)</h3><ul><li>새소리 kvgarlic · 바람 felix.blume · 시냇물 gluckose (freesound, CC0 1.0) · 귀뚜라미 Lisa Redfern (SoundBible, Public Domain) · 편집 모음: <a href="https://github.com/rafaelmardojai/blanket" target="_blank" rel="noopener">Blanket</a> (편집 Porrumentzio) · 딩동 소리는 직접 만듦 · 자세한 표: <a href="sounds/CREDITS.md" target="_blank" rel="noopener">sounds/CREDITS.md</a></li></ul>' +
      '<h3>그림·글꼴</h3><ul><li>마스코트·옷차림: 서울정문학교 캐릭터 정이·무니 · 학교 앞모습·계절 그림, 옷 그림, 메뉴 아이콘: 서울정문학교 자체 제작</li><li>미세먼지 아이콘: 서울정문학교 자체 제작(기상청 아이콘 풍)</li><li>오늘의 공기 학습지 그림(손 씻기·바깥 놀이·창문·물컵·신호등): 서울정문학교 상황판에서 직접 그림</li><li>‘영상으로 배워요’: 유튜브 각 채널의 영상을 개인정보 보호 모드(youtube-nocookie.com)로 퍼가기 — 저작권은 만든 곳(행정안전부 안전한TV·기후에너지환경부·세이프키즈코리아·전북특별자치도교육청 유아교육진흥원)에 있음, 목록: data/dust_videos.json</li><li>글꼴: 배달의민족 주아체(BM JUA), SIL Open Font License 1.1</li></ul>' +
      '<h3>만든 사람</h3><ul class="cred-maker"><li>제작: Eom. J. H (서울정문학교)</li></ul>';
    openModal(html, { name: 'credits', cls: 'cred-box', label: '출처' });
  }

  // ===== 마스코트(파일로 교체 가능) =====
  function placeMascot() {
    var M = S.mascot, el = $('mascot');
    if (!M) return;
    var p = Scene.art(M.x, M.y);
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    el.style.width = (M.w * 1.2) + 'px'; el.style.height = (M.h * 1.2) + 'px';
    el.querySelector('.m-body').src = mascotImg();
    // 오른쪽 끝 칩 줄이 마스코트를 가리지 않게
    var sig = $('dustSig').getBoundingClientRect().width ? parseFloat($('dustSig').style.left || '1390') : 1920;
    var free = 1920 - Math.min(p.x, sig) + 8;
    $('bar').style.right = free + 'px'; // 신호등·정이무니를 가리지 않게
    var freeM = 1920 - p.x + 8; // 시간 띠는 지금~24시(17칸 안팎)라 정이·무니 앞까지 넓게(열려 있는 동안만 신호등 아래쪽을 덮어요)
    $('hours').style.right = freeM + 'px'; $('credLine').style.maxWidth = (1920 - 24 - freeM) + 'px'; // 출처 줄은 글자 길이만큼
  }
  var mTimer = 0, mBusy = false, mPreload = {};
  function preloadMascotFrames(list, maxMs) {
    var ps = (list || []).map(function (name) {
      var u = V('img/mascot/' + name);
      if (mPreload[u]) return mPreload[u];
      var im = new Image();
      var p = new Promise(function (ok) {
        var settled = false;
        var fin = function () { if (settled) return; settled = true; ok(); };
        var onReady = function () { if (im.decode) im.decode().then(fin, fin); else fin(); };
        im.onload = onReady;
        im.onerror = fin;
        im.src = u;
        if (im.complete && im.naturalWidth) onReady();
      });
      mPreload[u] = p;
      return p;
    });
    if (!ps.length) return Promise.resolve();
    return Promise.race([Promise.all(ps), new Promise(function (ok) { setTimeout(ok, maxMs || 1500); })]);
  }
  function mascotFrames(list, ms, done) { // ms: 숫자 하나 또는 그림마다 시간 목록
    if (NO_MASCOT) { if (done) done(); return; } // 메뉴 표지판은 움직이지 않아요
    var img = $('mascot').querySelector('.m-body'), i = 0; mBusy = true;
    function play() {
      (function step() {
        if (i >= list.length) { mBusy = false; img.src = mascotImg(); if (done) done(); return; }
        var d = Array.isArray(ms) ? (ms[i] || 200) : ms; img.src = V('img/mascot/' + list[i++]); setTimeout(step, d);
      })();
    }
    preloadMascotFrames(list, 1500).then(play, play);
  }
  function mascotLoop() {
    clearTimeout(mTimer);
    if (Scene.motion === 'off' || !S.mascot || !S.mascot.frames || S.mascot.frames.length < 2) return;
    var F = S.mascot.frames, M = S.mascot;
    mTimer = setTimeout(function () {
      if (!document.hidden && !mBusy) {
        if (M.frame_ms) mascotFrames(F, M.frame_ms);                 // mascot_rect.json 의 순서·시간 그대로(정이·무니)
        else if (Scene.motion !== 'calm' && F.length >= 4 && Math.random() < 0.3) mascotFrames([F[2], F[3], F[2], F[3]], 260);
        else mascotFrames([F[1]], 160);
      }
      mascotLoop();
    }, (Scene.motion === 'calm' ? 7000 : 4000) + Math.random() * 3500);
  }
  function mascotAcc(state, temp) {
    var A = (S.mascot && S.mascot.accessories) || {}, key = null;
    if (state === 'rain' || state === 'shower') key = 'rain';
    else if (state === 'dust_bad') key = 'dust_bad';
    else {   // 옛 소품(mascot_rect.json accessories, 지금은 비어 있음) — 기온은 js/temp-bands.js 4칸: 추워요 → 겨울 소품, 맑고 따뜻해요·더워요 → 햇볕 소품
      var s4 = window.JMTempBands && temp != null ? window.JMTempBands.simple4(temp) : null;
      if (state === 'snow' || (s4 && s4.id === 'cold')) key = 'winter';
      else if (state === 'clear' && s4 && (s4.id === 'warm' || s4.id === 'hot')) key = 'sunny';
    }
    var el = $('mascot').querySelector('.m-acc');
    if (key && A[key]) { // 소품은 갑자기 나타나거나 사라지지 않고 서서히
      var u = 'img/mascot/' + A[key]; if (el.getAttribute('src') !== u) el.src = u;
      if (el.hidden) { el.classList.add('jm-off'); el.hidden = false; void el.offsetWidth; }
      el.classList.remove('jm-off');
    } else if (!el.hidden && !el.classList.contains('jm-off')) { el.classList.add('jm-off'); }
  }
  function tapMascot() {
    var el = $('mascot');
    el.classList.remove('hop'); void el.offsetWidth; if (Scene.motion !== 'off') el.classList.add('hop');
    if (S.mascot && S.mascot.hover !== false) { var img = el.querySelector('.m-body'); img.src = V('img/mascot/' + (typeof S.mascot.hover === 'string' && /\.png$/.test(S.mascot.hover) ? S.mascot.hover : 'mascot_hover.png')); setTimeout(function () { if (!mBusy) img.src = mascotImg(); }, 320); }
    toggleBar(!S.barOpen);
  }

  // ===== 숨은 하단 바 =====
  function buildBar() {
    var box = $('barBtns'); box.innerHTML = '';
    var base = S.bar.icon_base || 'bar/icons/';
    (S.bar.buttons || []).forEach(function (b) {
      if (b.id === 'btn_more') return; // 선생님 결정(2026-12-01): 더보기 없음
      var feat = { btn_weather: 'weather', btn_dust: 'dust', btn_meal: 'meal', btn_timetable: 'timetable', btn_calendar: 'calendar', btn_daily: 'daily', btn_dayopen: 'dayopen', btn_worksheet: 'worksheets', btn_gallery: 'gallery', btn_stats: 'stats' }[b.id];
      if (feat && window.JMSchool && !JMSchool.has(feat)) return; // 학교 프로필에서 끈 기능(js/school.js features)
      var el = document.createElement('button');
      var soon = b.action && b.action.type === 'coming_soon' && b.id !== 'btn_timetable';
      el.type = 'button'; el.className = 'bar-btn'; el.dataset.id = b.id; el.setAttribute('aria-label', b.label + (soon ? ' (준비 중)' : ''));
      el.innerHTML = '<img src="' + esc(V(base + b.icon)) + '" alt=""><span>' + esc(b.label) + '</span>' + (soon && S.bar.bar.show_coming_soon !== false ? '<i class="soon-dot" aria-hidden="true"></i>' : '');
      el.addEventListener('click', function () { barPress(el, b, base); });
      box.appendChild(el);
    });
    // 선생님용 '관리' (맨 오른쪽, 작고 흐리게 — 관리자 비밀번호를 물어요. 네온 간판 3초 꾹도 그대로)
    var adm = document.createElement('button');
    adm.type = 'button'; adm.className = 'bar-btn bar-admin'; adm.dataset.id = 'btn_admin'; adm.setAttribute('aria-label', '관리 (선생님용, 비밀번호 필요)');
    adm.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>관리</span>';
    adm.addEventListener('click', function () { var t = Date.now(); if (t - S.lock < 300) return; S.lock = t; openAdmin(false); });
    box.appendChild(adm);
  }
  function barPress(el, b, base) {
    var now = Date.now(); if (now - S.lock < 300) return; S.lock = now; // 0.3초 잠금(두 번 눌려 창이 두 번 열리는 것만 막아요)
    el.classList.add('press'); setTimeout(function () { el.classList.remove('press'); }, 140);
    armBarTimer();
    // 메뉴 이름 읽기: 선생님 결정(2026-12-15) 기본 끔 → 누르면 바로 열려요. bar_spec.json speak_label_on_tap: true 면 예전처럼 읽고 0.6초 뒤 열어요.
    var sayLabel = S.bar.bar.speak_label_on_tap === true;
    if (sayLabel) speak(VL('bar', b) || b.speak || b.label);
    var a = b.action || {}, icon = base + b.icon;
    setTimeout(function () {
      if (a.type === 'strip') { if (weatherBarOpens() === 'detail') { toggleStrip(false); if (S.board && S.board.today) { if (S.sel !== 0) { S.sel = 0; renderChips(); renderSky(); applyScene(); } } openDetail(); return; } if (!S.stripOpen && wxWait(function () { toggleStrip(true); })) return; toggleStrip(!S.stripOpen); return; }  // 바 「날씨」 = 해·달과 같은 「날씨 자세히」(config.weatherBarOpens: 'detail' 기본 | 'strip' 옛 시간별 띠)
      if (a.type === 'credits') { openCredits(); return; }
      if (a.type === 'install') { if (window.JMInstall) JMInstall.open(); else openSoon({ label: b.label, icon: icon }); return; } // 앱 설치(js/app-install.js)
      if (a.type === 'dayopen') { if (window.JMDayOpen) JMDayOpen.open(); else openSoon({ label: b.label, icon: icon }); return; } // 하루 열기(js/dayopen.js): 고른 프로그램을 차례대로
      if (a.type === 'gallery') { if (window.JMGallery && JMGallery.open) JMGallery.open(); else openSoon({ label: b.label, icon: icon }); return; } // 에이랩(js/gallery.js · 입구는 js/gallery-entry.js)
      if (a.type === 'stats') { if (window.JMStats) JMStats.open(); else openSoon({ label: b.label, icon: icon }); return; } // 통계(js/stats-view.js)
      if (a.type === 'link' && a.url) { // 급식(../?from=board)은 상황판 안 창으로(js/meal-link.js) — 같은 탭으로 가면 열어 둔 창·하루 열기가 사라져요
        if (window.JMMeal && /^\.\.\/\?from=board/.test(a.url)) { if (!JMMeal.open()) { try { window.open(a.url, 'jm-meal-page'); } catch (e) {} } return; }
        location.href = (window.JMSchool ? JMSchool.url(a.url) : a.url); return;
      }
      if (b.id === 'btn_daily' || a.target === 'popup_day_schedule') { openDaySchedule(b, icon); return; }
      if (a.type === 'popup') { if (a.target === 'popup_outfit') openOutfit(); else if (a.target === 'popup_dust') openDust(true); else if (a.target === 'popup_worksheet_print') openWorksheet(); else if (a.target === 'popup_timetable') { if (window.JMTT) JMTT.openPopup(); else openSoon({ label: b.label, icon: icon }); } else if (a.target === 'popup_calendar') openCalendar(true); else openSoon({ label: b.label, icon: icon }); return; } // popup_calendar 를 빠뜨려 「달력」이 '준비 중'만 뜨던 문제 고침(tools/linkcheck.py 가 바 단추↔핸들러 짝을 점검)
      if (b.id === 'btn_calendar') { openCalendar(true); return; }
      if (b.id === 'btn_timetable' || a.target === 'popup_timetable') { if (window.JMTT) JMTT.openPopup(); else openSoon({ label: b.label, icon: icon }); return; }
      openSoon({ label: b.label, icon: icon });
    }, sayLabel ? 600 : 0);
  }
  function weatherBarOpens() { var c = (window.WEATHER_CONFIG || {}).weatherBarOpens; return c === 'strip' ? 'strip' : 'detail'; }
  function toggleBar(open) {
    S.barOpen = open; S.barOpenedAt = Date.now();
    var bar = $('bar'); bar.classList.toggle('open', open); bar.setAttribute('aria-hidden', open ? 'false' : 'true');
    $('mascot').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { chime(); armBarTimer(); } else { clearTimeout(S.barTimer); toggleStrip(false); vcSoon(); }
  }
  // 시간별 날씨 띠(바 위): 닫으면 다시 '지금' 날씨로
  function toggleStrip(open) {
    if (S.stripOpen === open) return;
    S.stripOpen = open;
    ['hours', 'credLine'].forEach(function (id) { $(id).classList.toggle('open', open); $(id).setAttribute('aria-hidden', open ? 'false' : 'true'); });
    document.querySelectorAll('.bar-btn[data-id="btn_weather"]').forEach(function (b) { b.classList.toggle('active', open); b.setAttribute('aria-pressed', open ? 'true' : 'false'); });
    if (!open && S.board && S.sel !== 0) { S.sel = 0; renderChips(); renderSky(); applyScene(); sndWeather(soundStateOf(curSlot())); }
  }
  function armBarTimer() { clearTimeout(S.barTimer); if (!S.barOpen || S.modal) return; S.barTimer = setTimeout(function () { toggleBar(false); }, ((S.bar && S.bar.bar.auto_hide_sec) || 30) * 1000); }
  function pauseBarTimer() { clearTimeout(S.barTimer); }

  // ===== 전광판: 나이스 학사일정(js/news.js) + 선생님 안내(js/notices.js) → 못 받으면 예시 문구 =====
  // items: 문장 또는 { text, teacher } — 교사용 줄은 '교사' 꼬리표와 다른 색
  var LED = { pend: null, timer: 0, bound: false };
  function ledApply(one) { var tr = $('ledTrack'); tr.innerHTML = one + one; tr.dataset.sig = one; LED.pend = null; clearTimeout(LED.timer); } // 두 번 이어 붙여 끊김 없이 흐르게
  // placeholder: 소식을 받기 전 임시 줄(날짜 한 줄·예시) — 다음에 오는 진짜 소식은 한 바퀴를 기다리지 않고 바로 바꿔요
  function setLed(items, live, teacherMode, placeholder) {
    if (window.JMNewsBoard && JMNewsBoard.decorate) items = JMNewsBoard.decorate(items); // 「배봉 소식」: 소식이 날짜 한 줄뿐이면 안내 한 줄 더(js/news-board.js)
    items = items.map(function (x) { return typeof x === 'string' ? { text: x, teacher: false } : x; });
    var one = items.map(function (it) {
      return '<span class="led-item' + (it.teacher ? ' t' : '') + '">' + (it.teacher ? '<b class="led-tt">교사</b>' : '') + esc(it.text) + (it.media && window.EvtMedia ? EvtMedia.mark(it.media) : '') + '</span><span class="led-dot"></span>';
    }).join('');
    var tr = $('ledTrack'), cur = tr.dataset.sig;
    if (!LED.bound) { LED.bound = true; tr.addEventListener('animationiteration', function () { if (LED.pend != null) ledApply(LED.pend); }); }
    // 같은 내용이면 건드리지 않고(흐름이 처음부터 다시 시작하지 않게), 달라졌으면 흐름을 끊지 않고 '한 바퀴 돈 자리'(앞뒤 그림이 같은 순간)에서 바꿔요
    var running = cur != null && !document.hidden && Scene.motion !== 'off' && getComputedStyle(tr).animationName !== 'none';
    var wasHolder = LED.holder; LED.holder = !!placeholder;
    if (cur === one) LED.pend = null;
    else if (cur == null || !running || wasHolder) ledApply(one);
    else { LED.pend = one; clearTimeout(LED.timer); LED.timer = setTimeout(function () { if (LED.pend != null) ledApply(LED.pend); }, 100000); }
    var ex = !!live; if ($('ledEx').hidden !== ex) $('ledEx').hidden = ex;
    if ($('ledMode').hidden !== !teacherMode) $('ledMode').hidden = !teacherMode;
    var lab = (window.JMSchool && !JMSchool.isDefault ? (JMSchool.get('newsBoard.name', '학교 소식') + ' 전광판') : '정문 소식 전광판') + (live ? '' : '(예시)') + (teacherMode ? '(교사용)' : '') + ': ' + items.map(function (it) { return (it.teacher ? '교사 안내 ' : '') + it.text + (it.media ? '(자료 있음)' : ''); }).join(', ') + '. 누르면 오늘의 달력이 열려요';
    if ($('led').getAttribute('aria-label') !== lab) $('led').setAttribute('aria-label', lab);
  }
  // 예시 문구(config.js ledItems: 「내일은 즐거운 체육대회가 있어요」 등)는 시험(?mock)·둘러보기(?tour=1)에서만 보여요.
  // 교실(일반 화면)에서 학사일정·안내를 못 받으면 '오늘 날짜' 한 줄만 — 없는 행사를 진짜처럼 흘리지 않아요(2026-12-04 금 제보).
  function sampleOk() { return /[?&]mock(=|&|$)/.test(location.search) || !!(window.JMTour && JMTour.on); }
  function sampleLed() { var today = '오늘은 ' + dateText(now()); return (CFG.ledItems || []).map(function (t) { return t.replace('{today}', today); }); }
  function fallbackLed(placeholder) {
    if (sampleOk()) setLed(sampleLed(), false, false, placeholder);
    else setLed(['오늘은 ' + dateText(now()) + '이에요'], true, false, placeholder);
  }
  function buildLed() {
    if (!S.news) fallbackLed(true);
    if (!window.News) return;
    var NV = window.Notices, v = NV ? NV.view() : null;
    var nc = v ? NV.NEIS_COURSE[v.course] : null;
    Promise.all([
      News.load(now(), nc == null ? undefined : { course: nc }),
      NV ? NV.load(now()) : Promise.resolve({ items: [] }),
      window.EvtMedia ? EvtMedia.load().catch(function () {}) : null // 행사 자료(실패해도 전광판은 그대로)
    ]).then(function (r) {
      var n = r[0] || {}, t = r[1] || { items: [] };
      S.news = n; S.notices = t; S.bellKey = null; renderNeon(false); vcPlan(); // 쉬는 날을 알게 되면 시정표 확인 시각도 다시
      var HE = window.JMSchoolEvents; // 선생님이 숨긴 일정은 전광판에서도 빼고, 「일정 관리」에서 넣은 일정을 더해요(js/school-events.js, 이 기기에만)
      var mineLed = HE ? HE.ledNotices(now()) : [];
      var none0 = !n.live && !(t.items || []).length && !mineLed.length; // 숨기기 전에 소식이 하나도 없었는지(숨겼다고 예시 문구로 돌아가면 안 돼요)
      if (HE) { n = Object.assign({}, n, { events: HE.filterNews(n.events || []) }); t = Object.assign({}, t, { items: HE.filterNotices(t.items || []) }); }
      var items = HE ? HE.mergeNotices(t.items || [], mineLed) : (t.items || []); // 같은 행사는 한 줄만
      var em = window.EvtMedia ? EvtMedia.visible(now()).length : 0;
      var hubNote = window.JMSchool && JMSchool.noticeText ? JMSchool.noticeText(now()) : ''; // 통합 관리(허브)의 학교 한 줄 공지(정문은 없음)
      if (none0 && !em && !hubNote) { fallbackLed(false); return; }
      var list = NV ? NV.merge(n.live ? n.events : [], items, now(), { mode: t.mode }) : n.items;
      if (hubNote) list = [{ text: hubNote, teacher: false }].concat(list || []);
      var ev = em ? EvtMedia.led(list, true, now()) : null; if (ev) list = ev.list; // 행사 자료가 있는 줄에 작은 표시
      setLed(list, true, t.mode === 'teacher');
      if (t.pinReset) renderNoticeView('교사 비밀번호가 바뀌어서 학생용으로 돌아왔어요.');
    }).catch(function (e) { console.warn('[정문 소식]', e); });
  }

  document.addEventListener('jm-calhide-change', function () { if (S.news || S.notices) buildLed(); });
  window.addEventListener('jm-school-change', function (e) { var c = (e.detail && e.detail.changed) || []; if (c.indexOf('notice') >= 0) buildLed(); if (c.indexOf('bell') >= 0) { S.bellKey = null; try { renderNeon(false); } catch (er) {} } }); // 허브 공지·시정표가 바뀌면 바로 // 일정 숨김·복원 → 전광판 다시 만들기

  // ===== 설정 메뉴 '소식 보기': 학생용(기본)/교사용(비밀번호 한 번, 그 기기에 기억) · 과정 =====
  function renderNoticeView(note) {
    var NV = window.Notices; if (!NV) return;
    var v = NV.view();
    document.querySelectorAll('.nv-b').forEach(function (b) { var on = b.dataset.nv === v.mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    $('nvCourse').value = v.course;
    if (note != null) { $('nvMsg').textContent = note; $('nvMsg').hidden = !note; }
  }
  function bindNoticeView() {
    var NV = window.Notices; if (!NV) return;
    document.querySelectorAll('.nv-b').forEach(function (b) {
      b.addEventListener('click', function () {
        armSnd();
        if (b.dataset.nv === 'student') { $('nvPin').hidden = true; if (NV.view().mode !== 'student') { NV.setStudent(); buildLed(); } renderNoticeView('학생용 소식을 보여 줘요.'); chime(); return; }
        if (window.JMTour && JMTour.on) { renderNoticeView('둘러보기에서는 교사용 소식을 볼 수 없어요.'); if (JMTour.deny) JMTour.deny('교사용 소식'); return; } // 둘러보기: 교사 비밀번호 없음
        if (NV.view().mode === 'teacher') { renderNoticeView('지금 교사용이에요.'); return; }
        if (!NV.apiUrl()) { renderNoticeView('소식 웹 앱 주소가 아직 없어요. 관리자 화면에서 먼저 넣어 주세요.'); return; }
        $('nvPin').hidden = false; $('nvPinIn').value = ''; renderNoticeView('교사 비밀번호를 넣어 주세요.');
        setTimeout(function () { $('nvPinIn').focus(); }, 30);
      });
    });
    $('nvPinIn').addEventListener('input', armSnd);
    $('nvPin').addEventListener('submit', function (e) {
      e.preventDefault(); armSnd();
      if (window.JMTour && JMTour.on) { $('nvPinIn').value = ''; $('nvPin').hidden = true; renderNoticeView('둘러보기에서는 교사용 소식을 볼 수 없어요.'); return; }
      var pin = $('nvPinIn').value.trim();
      if (!/^\d{4,12}$/.test(pin)) { renderNoticeView('숫자 4~12자리로 넣어 주세요.'); return; }
      renderNoticeView('확인하는 중…');
      NV.verifyTeacher(pin).then(function (r) {
        $('nvPinIn').value = '';
        if (r.ok) { $('nvPin').hidden = true; renderNoticeView('교사용으로 바꿨어요(이 기기에 기억).'); chime(); buildLed(); }
        else renderNoticeView(r.message || '비밀번호가 맞지 않아요.');
      }).catch(function () { renderNoticeView('웹 앱에 연결하지 못했어요.'); });
    });
    $('nvCourse').addEventListener('change', function () { armSnd(); NV.setCourse($('nvCourse').value); S.bellKey = null; renderNeon(false); vcPlan(); var cv = $('nvCourse').value; renderNoticeView('과정: ' + (cv === '전체' || !window.Bell ? cv : Bell.courseName(cv))); buildLed(); });
    renderNoticeView();
  }
  function openAdmin(askUrl) { if (!window.NoticeAdmin && window.JMLate && !JMLate.done) { JMLate.need(function () { openAdmin(askUrl); }); return; } /* 관리 코드는 첫 화면 뒤에 와요(js/late-load.js) */ if (window.NoticeAdmin) { openSndMenu(false); if (S.barOpen) toggleBar(false); NoticeAdmin.open({ onChange: buildLed, askUrl: askUrl }); } }

  // ===== 시작 =====
  function showBoard(b) {
      var keepDay = S.day, keepSel = S.sel, first = !S.board;
      S.board = b;
      if (first) { var rs = window.JMSmooth && JMSmooth.restored(); S.day = Q.get('day') === 'today' || Q.get('day') === 'tomorrow' ? Q.get('day') : (rs && (rs.day === 'today' || rs.day === 'tomorrow') ? rs.day : autoDay()); S.lastAuto = autoDay(); S.sel = 0; } else { S.day = keepDay; S.sel = Math.min(keepSel, b[keepDay].length - 1); }
      renderAll();
      if (!first) renderSkyTemp();   // 「저장된 날씨 · … 기준」 딱지는 새 값이 오면 바로 지워요
      if (first) wxArrived();
      if (first && Q.get('dressup')) setTimeout(function () { openDressUp(); }, 600); // 점검·바로가기: ?dressup=1(&mockweather=rain)
  }
  // 첫 화면을 날씨 응답에 묶지 않아요: 보관해 둔 날씨가 있으면 그것으로 먼저 그리고(알약 옆 「저장된 날씨 · … 기준」), 새 값은 뒤에서 받아 조용히 바꿔요.
  // 보관 값이 없으면 start() 가 건물·간판을 먼저 보여 주고(showEarly) 날씨 자리는 「받는 중」으로 둬요.
  function load() {
    var q = null;
    if (!S.board && WeatherData.quick) { try { q = WeatherData.quick(); } catch (e) { q = null; } }
    if (q) {
      try { showBoard(q); } catch (e) { S.board = null; q = null; console.warn('[상황판] 보관 날씨로 먼저 그리지 못했어요:', e && e.message); }
    }
    var p = WeatherData.load().then(function (b) { showBoard(b); wxRetryPlan(b); });
    if (!q) return p;
    p.catch(function (e) { console.warn('[상황판] 새 날씨를 못 받았어요(보관 날씨로 계속):', e && e.message); });
    return Promise.resolve();
  }
  // 날씨를 못 받아 「예시」로 그렸으면 30분을 기다리지 않고 1분 → 3분 → 10분(그 뒤로 10분마다) 뒤에 다시 받아요. 인터넷이 돌아오면 바로(2026-12-30).
  // 다시 받아도 예시면 화면은 건드리지 않아요. 받으려다 실패한 때만이에요(?mock=1 · 학교 좌표가 없는 때는 안 해요).
  var WXR = { t: 0, n: 0, busy: false };
  function wxFailed(b) { var x = b && b.board; return !!(x && x.isSample && x.net && x.net.weather && x.net.weather.cls); }
  function wxRetryPlan(b) {
    clearTimeout(WXR.t); WXR.t = 0;
    if (!wxFailed(b)) { WXR.n = 0; return; }
    WXR.t = setTimeout(wxRetry, [60000, 180000, 600000][Math.min(WXR.n++, 2)]);
  }
  function wxRetry() {
    if (WXR.busy) return;
    clearTimeout(WXR.t); WXR.t = 0; WXR.busy = true;
    WeatherData.load().then(function (b) { WXR.busy = false; if (!wxFailed(b)) showBoard(b); wxRetryPlan(b); }, function () { WXR.busy = false; });
  }
  window.addEventListener('online', function () { if (WXR.t) wxRetry(); });
  // 날씨가 아직 없을 때의 첫 화면: 날씨와 상관없는 것(건물·나무·시계 간판·전광판)은 먼저, 하늘은 지금 시각의 밤낮으로, 날씨 자리(알약·신호등)는 「받는 중」
  function showEarly() {
    if (S.board) return;
    try { Scene.set('clear', S.season, phaseAt(now())); } catch (e) {}
    S.lastPhase = phaseAt(now());
    try { renderSignal(); renderSky(); } catch (e) {}
  }

  function bind() {
    // 첫 터치: 소리 준비(브라우저 자동재생 규칙). 소리 버튼을 눌렀다면 버튼에서 처리
    document.addEventListener('pointerdown', function (e) {
      if (WS && !WS.isReady()) initSound();
      var m = $('sndMenu'); if (m && !m.hidden && !e.target.closest('#sndMenu, #spk')) openSndMenu(false);
      // 바 바깥을 누르면 닫기(열린 뒤 0.5초 동안은 무시)
      if (S.barOpen && !S.modal && Date.now() - S.barOpenedAt > 500 && !e.target.closest('#bar, #mascot, #modal, #hours, #credLine, #adm')) toggleBar(false);
      if (S.barOpen) armBarTimer();
    }, true);
    $('spk').addEventListener('click', function () {
      if (!WS) return;
      if (!WS.isReady()) initSound();
      openSndMenu($('sndMenu').hidden);
    });
    $('skyObj').addEventListener('click', function (e) {
      if (TCFG().enabled !== false && e.target && e.target.closest && e.target.closest('#skyTh, #skyTemp')) { e.stopPropagation(); if (window.JMSunFlow) JMSunFlow.expect('thermo'); openThermo('pill'); return; }   // 알약 온도계·숫자(낱말) = 온도계 활동
      openDetail(e);
    });
    window.addEventListener('jm-env', renderSkyTemp);
    // '눌러 보세요' 안내는 켠 뒤 처음 20초(손대기 전)에만 — 기온은 계속 보여요
    document.body.classList.add('sky-hint-on');
    var hintOff = function () { document.body.classList.remove('sky-hint-on'); };
    setTimeout(hintOff, 20000); window.addEventListener('pointerdown', hintOff, { once: true });
    renderSkyTemp();
    $('dustSig').addEventListener('click', function () { openDust(false); });
    $('neon').addEventListener('click', function () { if (S.neonLP) { S.neonLP = false; return; } chime(); speak(dateSay()); if (window.JMBundle) JMBundle.open('date'); }); // 날짜 간판 → 달력 묶음
    // 오른쪽 간판: 이 기기의 과정·반 고르기(첫 설정과 같은 화면) — 바뀌면 교시 간판·시간표·정문 소식에 바로 반영
    if ($('neon2')) $('neon2').addEventListener('click', function () { chime(); var nd = now(), b = bellNow(); speak(VL('neon', nd, b, SEASON_WORD[S.season], (b.kind === 'class' && neonSubject(nd)) || voiceSubject(nd)) || neonSay()); if (window.JMTT && JMTT.openNeon) JMTT.openNeon(); else if (window.JMBundle) JMBundle.open('time'); else if (window.JMTT) JMTT.openSetup(); }); // 시각·교시 간판 → 바로 오늘 시간표(창 안에 「시간표 모음」 단추 · 반이 없으면 고르기부터, js/timetable-board.js openNeon)
    // 숨은 관리자 입구: 네온 간판을 3초 동안 꾹 누르기
    var lpT = 0, lpEnd = function () { clearTimeout(lpT); };
    $('neon').addEventListener('pointerdown', function () { S.neonLP = false; clearTimeout(lpT); lpT = setTimeout(function () { S.neonLP = true; openAdmin(false); }, 3000); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { $('neon').addEventListener(ev, lpEnd); });
    $('neon').addEventListener('contextmenu', function (e) { e.preventDefault(); });
    $('led').addEventListener('click', function () { openCalendar(false); });
    $('credBtn').addEventListener('click', openCredits);
    $('wqBtn').addEventListener('click', function () { chime(); try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'btn', detail: 'wxbundle_strip' } })); } catch (e) {} if (window.JMBundle) JMBundle.open('weather'); else openWxQuiz('strip'); }); // 날씨 학습 모음(없으면 날씨 고르기)
    $('mascot').addEventListener('click', tapMascot);
    $('barHandle').addEventListener('click', function () { toggleBar(false); });
    document.querySelectorAll('.seg').forEach(function (b) {
      b.addEventListener('click', function () {
        if (S.day === b.dataset.day) return;
        S.day = b.dataset.day; S.sel = 0; renderChips(); renderSky(); applyScene();
        var slot = curSlot();
        sndWeather(soundStateOf(slot));
        chime(); speak(VL('day', S.day) || (S.day === 'today' ? '오늘 날씨예요.' : '내일 날씨예요.'));
      });
    });
    document.querySelector('.modal-back').addEventListener('click', closeModal);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !document.body.classList.contains('adm-open')) { if ($('vidOv')) closeDustVideo(); else if (S.modal) closeModal(); else if ($('sndMenu') && !$('sndMenu').hidden) { openSndMenu(false); try { $('spk').focus({ preventScroll: true }); } catch (x) {} } else if (S.barOpen) toggleBar(false); } });   // 설정 창도 ESC 로 닫혀요
    // 바를 아래로 밀어 닫기
    var y0 = null;
    $('bar').addEventListener('pointerdown', function (e) { y0 = e.clientY; });
    $('bar').addEventListener('pointerup', function (e) { if (y0 != null && e.clientY - y0 > 40) toggleBar(false); y0 = null; });
    addEventListener('resize', fit);
    $('stage').addEventListener('scroll', function () { var st = $('stage'); if (st.scrollTop || st.scrollLeft) { st.scrollTop = 0; st.scrollLeft = 0; } }); // 무대는 스크롤하지 않아요(아래 메뉴 단추 포커스로 60px 밀리던 것 방지)
  }

  // 시간표 모듈(js/timetable-board.js)이 쓰는 상황판 기능
  // ===== 날씨 학습 묶음(js/bundle.js 'weather'): 안의 카드가 열어 주는 기능 =====
  function wxNow() { var sl = S.board && S.board.today && S.board.today[0]; return sl ? '지금 ' + sl.word + (sl.temp == null ? '' : ' ' + sl.temp + '°') : '오늘 날씨'; }
  function wxGo(id) {
    if (id === 'sound') { closeModal(); openSndMenu(true); return; } if (id === 'credits') { openCredits(); return; }   // 날씨 자료가 없어도 되는 것
    if (id !== 'worksheet' && id !== 'of_dress' && wxWait(function () { wxGo(id); })) return;
    if (!S.board || !S.board.today) return;
    if (S.sel !== 0) { S.sel = 0; renderChips(); renderSky(); applyScene(); } // 늘 '지금' 날씨 기준
    var ofClick = function (k) { openOutfit(); setTimeout(function () { var b = $('modalBox') && $('modalBox').querySelector('[data-of="' + k + '"]'); if (b) b.click(); }, 500); };
    var dustGo = function (sel) { openDust(true); setTimeout(function () { var e = $(sel); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 400); };
    if (id === 'quiz') openWxQuiz('bundle');
    else if (id === 'detail') openDetail();
    else if (id === 'hours') { if (weatherBarOpens() === 'detail') openDetail('hours'); else { closeModal(); toggleBar(true); setTimeout(function () { toggleStrip(true); }, 250); } }
    else if (id === 'worksheet') openWxWorksheet();
    else if (id === 'of_now') openOutfit();
    else if (id === 'of_dress') openDressUp();
    else if (id === 'of_act' || id === 'of_sheet' || id === 'of_ppt') ofClick(id.slice(3));
    else if (id === 'dust') openDust(true);
    else if (id === 'dust_ws') dustGo('dwsRow');
    else if (id === 'dust_vid') dustGo('dvidRow');
    else if (id === 'sound') { closeModal(); openSndMenu(true); }
    else if (id === 'credits') openCredits();
  }

  if (window.JMSunFlow) JMSunFlow.attach({ detail: openDetail, thermo: openThermo, quiz: openWxQuiz, dress: openDressUp });   // 해 → 날씨 자세히·활동 한 틀(js/sun-flow.js)
  window.JMBoard = {
    now: now, openModal: function (h, o) { openModal(h, o); }, closeModal: function () { closeModal(); }, checkVersion: function () { VC.last = 0; checkNewVersion('mixed'); }, busy: function () { return vcBusy(); }, idle: function () { return Date.now() - VC.touch; }, modalName: function () { return S.modal; },
    speak: function (t) { speak(t); }, sayOn: function () { return sayOn(); }, chime: function () { chime(); },
    voicePref: function (on) { if (on != null) { if (on && !P.master) { P.master = true; SP_KINDS.forEach(function (k) { P[k] = k === 'voice'; }); } P.voice = !!on; savePrefs(); applySoundPrefs(); renderSpk(); } var E = EP(); return !!(E.master && E.voice); },
    ctlReload: function (kind, n) { ctlReload(kind, n); }, // 폰 관리자 앱의 새로고침·강제 재시작 신호(js/remote-ctl.js) // 안내 멘트 켜기·끄기(js/mascot-voice-toggle.js 하단 바 스위치) — 모두 꺼져 있었으면 멘트만 켜요
    offDay: function (d) { return offDay(d); },
    soundAll: function () { if (WS && !WS.isReady()) initSound(); return toggleAllSound(true); }, soundState: function () { return { level: soundLevel(), fixed: !!ctlFixed('master') }; }, // 아래 메뉴(js/dock.js)의 소리 단추
    duck: function (on) { try { if (on) { if (ready()) WS.mute(true); if (window.speechSynthesis) speechSynthesis.cancel(); } else applySoundPrefs(); } catch (e) {} }, // 전체 화면 동요 재생 중 배경 소리·음성 안내를 잠시 끄고(true) 끝나면 되돌려요(false)
    refreshNeon: function () { S.bellKey = null; renderNeon(false); },
    feature: function (id) { // 반 명패 창(js/class-plate.js)의 바로가기: 하단 바 버튼과 같은 창을 열어요
      if (id === 'calendar') openCalendar(true); else if (id === 'dust') openDust(true); else if (id === 'outfit') openOutfit(); else if (id === 'dress') openDressUp();
      else if (id === 'daily') openDaySchedule({ label: '하루 일과' }, 'bar/icons/btn_daily.png'); else if (id === 'worksheet') openWorksheet();
      else if (id === 'timetable' && window.JMTT) JMTT.openPopup();
    },
    // 네온 간판 묶음 창(js/bundle.js)이 쓰는 기능
    V: V, X: X_SVG, mascotImg: mascotImg, bubbleImg: bubbleImg, personUrl: personUrl, dateText: dateText, timeText: timeText, closeBar: function () { if (S.barOpen) toggleBar(false); },
    act: { calActivity: calActivity, calSheet: calSheet, calPpt: calPpt, daySchedule: function () { openDaySchedule({ label: '하루 일과' }, 'bar/icons/btn_daily.png'); }, wx: wxGo, wxNow: wxNow },
    courseChanged: function () { renderNoticeView(); S.bellKey = null; renderNeon(false); buildLed(); vcPlan(); }
  };
  function ledLoop() {
    clearTimeout(S.ledT); S.ledT = 0; if (!S.ledAt) S.ledAt = Date.now();
    var ms = window.JMPollPlan ? JMPollPlan.next('notices', 30 * 60000) : 30 * 60000;
    if (ms != null) S.ledT = setTimeout(function () { if (!document.hidden) { S.ledAt = Date.now(); buildLed(); } ledLoop(); }, Math.max(1000, ms));
  }
  // 가림 풀기(js/smooth.js): 첫 그림이 자리 잡은 뒤 부드럽게 보여 줘요. 한 번만.
  function reveal() {
    if (S.revealed) return; S.revealed = true;
    document.body.classList.add('ready');
    if (window.JMSmooth) { JMSmooth.clearRestored(); setTimeout(JMSmooth.ready, 150); }
  }
  function start() {
    Scene.init(); fit(); tick(); buildLed(); bind();
    renderSpk(); bindSndMenu(); bindNoticeView();
    setInterval(tick, 15000);
    setTimeout(function () { renderNeon(true); setInterval(function () { if (!document.hidden) renderNeon(true); }, 1000); }, 1020 - Date.now() % 1000); // 시각·교시(초 경계에 맞춰 1초마다 확인, 바뀔 때만 다시 그림)
    ledLoop(); // 선생님 안내 30분(밤·주말·방학 60분, 숨어 있으면 멈춤 — js/poll-plan.js), 학사일정은 6시간 보관
    if (window.JMPollPlan) JMPollPlan.onWake('notices', function (why) { if (why === 'visible' && Date.now() - S.ledAt > 30 * 60000) buildLed(); ledLoop(); });
    if (Q.get('admin') === '1') setTimeout(function () { openAdmin(Q.get('url') === '1'); }, 500); // 관리자 화면 바로 열기(비밀번호는 따로 물어요)
    loadSceneArt().then(applySceneArt);
    if (window.JMVoice) JMVoice.loadClips(V('sounds/voice/clips.json')); // 사람 목소리 녹음(있을 때만)
    vcStart(); // 늘 켜 둔 전자칠판도 새 배포를 저절로 받게: 30분마다 + 시정표 시작 2분 전·정각(창이 열려 있으면 닫은 뒤)
    Promise.all([
      getJSON('img/mascot/mascot_rect.json', { x: 1466, y: 752, w: 104, h: 148, frames: ['mascot_idle.png'], accessories: {} }),
      getJSON('img/people/people.json', null),
      getJSON('bar/bar_spec.json', { icon_base: 'bar/icons/', bar: { auto_hide_sec: 30, show_coming_soon: true, speak_label_on_tap: false }, buttons: [] })
    ]).then(function (r) {
      S.mascot = r[0]; S.people = r[1]; S.bar = r[2]; S.bar.bar = S.bar.bar || {};
      if (NO_MASCOT) { var ma = schoolMenuArt(), ms = ma && +ma.menuScale > 1 ? +ma.menuScale : 1, mw = S.mascot.w * ms, mh = S.mascot.h * ms; S.mascot = { x: S.mascot.x - (mw - S.mascot.w), y: S.mascot.y - 6 - (mh - S.mascot.h), w: mw, h: mh, frames: ['menu.svg'], accessories: {} }; S.people = null; var mb = $('mascot'); mb.setAttribute('aria-label', '메뉴 — 누르면 아래 메뉴가 열려요'); mb.classList.add('neutral'); }
      placeMascot(); mascotLoop(); buildBar();
      var lp = load();
      if (!S.board) { showEarly(); reveal(); return lp.catch(function (e) { console.warn('[상황판] 첫 날씨를 못 받았어요(잠시 뒤 다시 받아요):', e && e.message); if (!S.board) setTimeout(function () { load().catch(function () {}); }, 20000); }); }   // 날씨가 늦어도 화면은 먼저 보여요
      return lp;
    }).catch(function (e) { console.warn('[상황판] 첫 자료를 못 받았어요(잠시 뒤 다시 받아요):', e && e.message); if (!S.board) setTimeout(function () { load().catch(function () {}); }, 20000); })
    .then(function () {   // 첫 받기가 실패해도 준비 표시·주기적 다시 받기는 시작해요
      setInterval(function () { load().catch(function (e) { console.warn('[상황판] 날씨 다시 받기 실패:', e && e.message); }); }, Math.max(5, CFG.refreshMinutes || 10) * 60000);
      reveal();
    });
    if (Q.get('bar') === 'open') setTimeout(function () { toggleBar(true); if (Q.get('strip') === 'open') setTimeout(function () { toggleStrip(true); }, 200); }, 300); // 점검용
  }

  // 「소리 모두 끄기 / 다시 켜기」 한 곳: 설정 창의 큰 단추(#sndAll)와 아래 메뉴(js/dock.js)의 소리 단추가 같이 써요.
  // byLevel = true(아래 메뉴): 지금 아무 소리도 안 나는 상태면 한 번에 켜요(전체는 켜져 있는데 종류가 모두 꺼진 때도).
  function toggleAllSound(byLevel) {
    if (ctlFixed('master')) { renderSpk(); return false; } // 폰 관리자 앱이 정한 동안은 이 기기에서 못 바꿔요
    if (byLevel) P.master = soundLevel() === 'off'; else P.master = !P.master;
    if (P.master && soundLevel() === 'off') SP_KINDS.forEach(function (k) { P[k] = true; }); // 하나도 안 켜져 있으면 모두 켜기
    savePrefs(); applySoundPrefs();
    if (P.master) { chime(); speak(VL('soundOn') || '소리를 켰어요'); }
    return true;
  }
  function bindSndMenu() {
    var m = $('sndMenu');
    m.addEventListener('pointerdown', armSnd);
    m.addEventListener('scroll', armSnd, { passive: true }); // 긴 메뉴를 밀어 보는 동안 닫히지 않게
    m.querySelectorAll('[data-k]').forEach(function (el) {
      el.addEventListener('click', function () {
        var k = el.dataset.k; if (ctlFixed(k)) { renderSpk(); return; } P[k] = !P[k]; savePrefs(); applySoundPrefs();
        if (k === 'chime' && P.chime) chime();
        if (k === 'bell' && P.bell) bellChime();
        if (k === 'effect' && P.effect && ready()) try { WS.playSignature(); } catch (e) {}
        if (k === 'voice' && P.voice) speak(VL('voiceOn') || '음성 안내를 켰어요');
      });
    });
    $('sndAll').addEventListener('click', function () { toggleAllSound(); });
    var vol = $('sndVol');
    vol.addEventListener('input', function () { if (ctlFixed('volume')) { renderSpk(); return; } P.volume = Math.max(0, Math.min(1, vol.value / 100)); $('sndVolTxt').textContent = vol.value; if (ready()) WS.setVolume(EP().volume); armSnd(); });
    vol.addEventListener('change', function () { savePrefs(); chime(); });
    $('sndClose').addEventListener('click', function () { openSndMenu(false); });
    // 목소리 고르기(js/voice.js): 목록·들어 보기·빠르기·높이 — 기기마다 저장
    if (window.JMVoice && $('vcBox')) JMVoice.mount($('vcBox'), {
      preview: function (text, item) { if (!WS) return; if (!WS.isReady()) initSound(); try { WS.speak(text, { voice: item, force: true }); } catch (e) {} armSnd(); }
    });
    if (Q.get('snd') === 'open') setTimeout(function () { openSndMenu(true); }, 400); // 점검용
  }

  // ===== 새 판(배포) 받기 =====
  // index.html 을 캐시 없이 받아 APP_V 가 바뀌었으면 새로고침.
  // 언제: 30분마다 + 시정표의 시작 시각마다(2분 전·정각 — 종이 울리기 전에 새 판을 받아 두게) + 화면이 다시 보일 때·창에 돌아올 때·인터넷이 다시 될 때.
  // 팝업·메뉴 바·설정 창·관리자 화면이 열려 있거나 음성 안내 중이면 '기다림'으로 기억했다가 닫히는 대로(손을 3분 안 대면 그때) 새로고침.
  var NV_KEY = 'jm_board_reload_to', VC = { QUIET: 20000, preOk: null, preAt: 0, pre: null, pending: null, timer: 0, wait: 0, plan: 0, fails: 0, last: 0, busyFetch: false, touch: Date.now(), speak: 0, ev: [] };
  function videoOn() {
    if (document.querySelector('#lunchFs, #songFs, .vid-ov, .xp-root')) return true;
    return [].some.call(document.querySelectorAll('iframe[src*="youtube"], .evt-v, .sg-ov:not([hidden]):not(.dn-ov):not(#doMark)'), function (e) { return e.getClientRects().length > 0; });
  }
  function vcBusy() { // 지금 새로고침하면 안 되는 까닭(없으면 '')
    if (document.body.classList.contains('adm-open')) return 'admin';
    // 영상(점심 양치·쉬는 시간 동요·크리스마스 등)이 나오는 중: 보기만 하면 손을 안 대서 「한가함」으로 보여요 → 새 판이 올라오면 영상이 도중에 끊겼어요
    if (videoOn()) return 'video';
    if (S.modal) return 'modal';
    if (S.barOpen) return 'bar';
    if ($('sndMenu') && !$('sndMenu').hidden) return 'snd';
    if (document.querySelector('.jmcal')) return 'activity';
    if (window.JMDayOpen && JMDayOpen.running && JMDayOpen.running()) return 'dayopen'; // 하루 열기 진행 중(창과 창 사이에 새로고침되지 않게) // 오늘의 달력 활동(js/calendar) 중
    if ((window.JMGallery && JMGallery.busy && JMGallery.busy()) || (window.JMGalleryAdmin && JMGalleryAdmin.running && JMGalleryAdmin.running())) return 'gallery'; // 에이랩 창·올리기·격리 실행 중, 관리자 승인 팝업 중에는 새 판 자동 새로고침을 미뤄요
    try { if (window.speechSynthesis && speechSynthesis.speaking) return 'speak'; } catch (e) {}
    return '';
  }
  function vcNum(v) { var m = /^(\d{8})-(\d+)$/.exec(v || ''); return m ? +m[1] * 1000 + +m[2] : 0; } // '20261202-14' → 비교용 숫자
  function vcReload(v) {
    var rec = {}; try { rec = JSON.parse(sessionStorage.getItem(NV_KEY) || '{}') || {}; } catch (e) {}
    var n = rec.v === v ? (rec.n || 0) + 1 : 1;
    if (n > 3) return; // 같은 새 판으로 세 번 새로고침해도 옛 판이면 멈춤(새로고침 되풀이 막기) — 다음 배포나 F5 에서 다시
    try { sessionStorage.setItem(NV_KEY, JSON.stringify({ v: v, n: n, t: Date.now() })); } catch (e) {}
    // 주소에 판 번호(_v)를 붙여 옛 index.html 캐시를 건너뛰고, js/smooth.js 가 옛 화면을 붙잡아 둔 채 새 화면이 준비되면 0.3초 겹쳐 바꿔요
    // (예전엔 location.reload() 라 한순간 흰 화면이 보였어요). 열린 창은 없을 때만 오고, 고른 날짜·칸은 아래 state 로 이어 줘요.
    var q = new URLSearchParams(location.search); q.set('_v', v);
    var url = location.pathname + '?' + q.toString() + location.hash;
    if (window.JMSmooth) JMSmooth.go(url, { day: S.day, sel: S.sel, strip: S.stripOpen ? 1 : 0 }); else location.replace(url);
  }
  function vcTryApply() {
    if (!VC.pending || document.hidden) return; // 숨어 있으면 다시 보일 때
    var why = vcBusy();
    if (why === 'speak') { VC.speak = VC.speak || Date.now(); if (Date.now() - VC.speak > 60000) why = ''; } else VC.speak = 0; // 음성 안내는 끝날 때까지(멈춘 듯 1분 넘으면 그만 기다림)
    // 조용한 순간에만 바꿔요: 손댄 지 20초가 지났고(수업 중 아무도 안 만질 때), 새 판 파일을 미리 받아 둔 뒤(최대 40초만 기다림)
    var idle = Date.now() - VC.touch, preOk = VC.preOk === VC.pending || Date.now() - (VC.preAt || 0) > 40000;
    if (!why && idle > VC.QUIET && preOk) { vcReload(VC.pending); return; }
    if (why && why !== 'admin' && why !== 'speak' && why !== 'dayopen' && idle > 3 * 60000 && preOk) { vcReload(VC.pending); return; } // 관리자 화면은 스스로 닫힐 때까지(쓰던 글 보호)
    clearTimeout(VC.wait); VC.wait = setTimeout(vcTryApply, 2000); // 닫히는 길을 모두 걸지 못해도 2초마다 살펴봐요(받아 오기 없이 가벼움)
  }
  function vcSoon() { if (VC.pending) { clearTimeout(VC.wait); VC.wait = setTimeout(vcTryApply, 400); } } // 창을 닫은 바로 뒤
  function checkNewVersion(why) {
    if (!window.APP_V || document.hidden || VC.busyFetch) return;
    var gap = Date.now() - VC.last;
    if (why !== 'periodic') { // 30분마다는 늘, 시정표 시각은 실패 뒤 쉬는 동안만 건너뜀
      if (why.indexOf('bell') && gap < 10000) return; // 잇따른 focus·visible 은 10초에 한 번만
      if (VC.fails && gap < Math.min(10, Math.pow(2, VC.fails - 1)) * 60000) return; // 받기에 실패했으면 1·2·4·8·10분 쉬었다가
    }
    VC.last = Date.now(); VC.busyFetch = true;
    window.__vcLog && window.__vcLog.push({ why: why, t: Date.now() }); // 점검용(평소엔 없음)
    fetch(location.pathname + '?vc=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(function (t) {
      VC.busyFetch = false; VC.fails = 0;
      var m = /window\.APP_V\s*=\s*(['"])([^'"]+)\1/.exec(t || ''); // 작은·큰따옴표 모두(2026-12-03: 큰따옴표로 바뀐 뒤 새 판을 못 알아본 적 있음)
      if (!m) return; m[1] = m[2];
      if (m[1] === window.APP_V) { VC.pending = null; try { sessionStorage.removeItem(NV_KEY); } catch (e) {} return; } // 지금 판이 최신(방금 새로고침한 판 포함)
      if (vcNum(m[1]) && vcNum(window.APP_V) && vcNum(m[1]) < vcNum(window.APP_V)) return; // 받아 온 쪽이 더 옛 판이면(중간 캐시) 그대로
      if (VC.pending !== m[1]) { VC.pending = m[1]; VC.preOk = null; VC.preAt = Date.now(); }
      if (window.JMSmooth && VC.pre !== m[1]) { // 새 판의 js·css 를 백그라운드로 먼저 받아 둬요(전환 순간에 빈 화면이 없게)
        VC.pre = m[1]; var pv = m[1];
        JMSmooth.preload(t, pv).then(function () { VC.preOk = pv; vcSoon(); }, function () { VC.preOk = pv; });
      } else if (!window.JMSmooth) VC.preOk = m[1];
      vcTryApply();
    }).catch(function () { VC.busyFetch = false; VC.fails = Math.min(VC.fails + 1, 5); });
  }
  // 오늘 시정표의 시작 시각마다: 2분 전·정각에 새 판 확인, 시작·끝 시각 정각에 네온 간판 다시 그리기
  function vcPlan() {
    clearTimeout(VC.plan);
    var d = new Date(), day0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), ev = [];
    var T = window.Bell ? Bell.table(viewCourse()) : [], off = offDay(d);
    T.forEach(function (r) {
      if (!off) { ev.push({ t: day0 + (r.from - 2) * 60000, check: 'bell-2' }); ev.push({ t: day0 + r.from * 60000, check: 'bell' }); }
      ev.push({ t: day0 + r.from * 60000, neon: 1 }); ev.push({ t: day0 + r.to * 60000, neon: 1 });
    });
    ev.push({ t: day0 + 86400000 + 60000, replan: 1 }); // 내일 00:01 에 다시 짜기(쉬는 날·과정)
    VC.ev = ev.filter(function (e) { return e.t > Date.now(); }).sort(function (a, b) { return a.t - b.t; });
    vcNext();
  }
  function vcNext() {
    clearTimeout(VC.plan);
    var e = VC.ev[0]; if (!e) return;
    VC.plan = setTimeout(function () { // 다음 일 하나만 기다려요(잠들었다 깨면 지난 일을 한꺼번에 처리)
      var t = Date.now(), check = '', neon = false, replan = false;
      while (VC.ev.length && VC.ev[0].t <= t + 50) {
        var x = VC.ev.shift();
        if (t - x.t < 90000) { if (x.check) check = x.check; if (x.neon) neon = true; } // 1분 반 넘게 늦은 일은 건너뜀
        if (x.replan) replan = true;
      }
      if (neon) renderNeon(false); // 교시가 정각에 바로 바뀌게
      if (check) checkNewVersion(check);
      if (replan) vcPlan(); else vcNext();
    }, Math.max(0, Math.min(e.t - Date.now(), 6 * 3600000)) + 30); // 정각 조금 뒤(+30ms)
  }
  function vcLoop() { // 30분마다
    clearTimeout(VC.timer);
    VC.timer = setTimeout(function () { checkNewVersion('periodic'); vcLoop(); }, 30 * 60000);
  }
  function vcStart() {
    vcLoop(); vcPlan();
    var now0 = function (why) { return function () { if (!document.hidden) { if (VC.pending) vcTryApply(); checkNewVersion(why); } }; };
    document.addEventListener('visibilitychange', function () { if (!document.hidden) vcPlan(); now0('visible')(); }); // 숨어 있던 동안 밀린 시각도 다시
    addEventListener('focus', now0('focus'));
    addEventListener('online', function () { VC.fails = 0; checkNewVersion('online'); });
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (k) { document.addEventListener(k, function () { VC.touch = Date.now(); }, { capture: true, passive: true }); });
    // 관리자 화면(js/admin.js)이 닫힐 때도 바로
    try { new MutationObserver(function () { if (!document.body.classList.contains('adm-open')) vcSoon(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) {}
    setTimeout(function () { checkNewVersion('start'); }, 10000); // 켜진 뒤 한 번(옛 index.html 을 캐시에서 열었을 때)
  }

  // ===== 폰 관리자 앱의 새로고침 신호(js/remote-ctl.js) =====
  // soft: 새 판 받기와 같은 규칙 — 학습 창·설정·관리 화면·하루 열기·에이랩 창이 열려 있거나 음성 안내 중이면(vcBusy) 닫힐 때까지 기다렸다가, 손댄 지 8초 지난 조용한 순간에.
  // hard(강제 재시작): 같은 규칙으로 최대 3분까지만 기다려요(관리자 화면은 쓰던 글 보호로 끝까지 기다림). 화면 파일(js·css)을 캐시 없이 다시 받아 둔 뒤 새 주소로 다시 열어요.
  var CR = { kind: '', n: 0, since: 0, t: 0 };
  function ctlReload(kind, n) {
    if (kind === 'hard' || !CR.kind) CR.kind = kind === 'hard' ? 'hard' : 'soft';
    CR.n = n || Date.now(); CR.since = CR.since || Date.now(); ctlTry();
  }
  function ctlTry() {
    clearTimeout(CR.t); if (!CR.kind) return;
    if (document.hidden) { CR.t = setTimeout(ctlTry, 5000); return; }
    var why = vcBusy(), waited = Date.now() - CR.since, idle = Date.now() - VC.touch;
    if (why === 'speak' && waited > 60000) why = '';
    var go = !why && idle > 8000;
    if (!go && CR.kind === 'hard' && why !== 'admin' && waited > 180000) go = true;
    window.__ctlLog && window.__ctlLog.push({ kind: CR.kind, why: why, idle: idle, go: go, t: Date.now() }); // 점검용(평소엔 없음)
    if (go) { ctlGo(); return; }
    CR.t = setTimeout(ctlTry, 2000);
  }
  function ctlGo() {
    var kind = CR.kind; CR.kind = ''; CR.since = 0;
    var q = new URLSearchParams(location.search); q.set('_r', String(CR.n));
    if (kind === 'hard') q.set('_h', String(Date.now()).slice(-6));
    var url = location.pathname + '?' + q.toString() + location.hash;
    try { sessionStorage.setItem('jm_ctl_reload', JSON.stringify({ kind: kind, n: CR.n, t: Date.now() })); } catch (e) {}
    if (kind !== 'hard') { if (window.JMSmooth) JMSmooth.go(url, { day: S.day, sel: S.sel, strip: S.stripOpen ? 1 : 0 }); else location.replace(url); return; }
    // 강제: 이 화면이 쓰는 같은 사이트 js·css 를 캐시 없이 다시 받아 HTTP 캐시를 새것으로 바꾼 뒤(최대 8초) 다시 열어요
    var urls = [];
    document.querySelectorAll('script[src],link[rel="stylesheet"][href]').forEach(function (el) { var u = el.src || el.href; if (u && u.indexOf(location.origin) === 0) urls.push(u); });
    var all = Promise.all(urls.map(function (u) { return fetch(u, { cache: 'reload' }).catch(function () {}); }));
    var cs = window.caches && caches.keys ? caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return !/^jm-admin-/.test(k); }).map(function (k) { return caches.delete(k); })); }).catch(function () {}) : Promise.resolve();
    Promise.race([Promise.all([all, cs]), new Promise(function (ok) { setTimeout(ok, 8000); })]).then(function () { location.replace(url); });
  }
  window.addEventListener('jm-ctl-change', function () { applySoundPrefs(); });

  // 그림 팀 파일(img/scene/scene.json 에 적힌 것만 불러요 → 없는 파일로 404 가 나지 않게)
  // 학교 그림(학교 프로필 scene.json, C팀): 정문은 예전과 똑같이 img/scene/scene.json 하나. 다른 학교는 정문 물건 자리(해·신호등·간판) 위에
  //   그 학교 scene.json 을 겹쳐 쓰고(정문 앞모습·창 불빛·교표는 빼요), 그 학교 그림이 없으면 중립 배경(CSS 하늘·땅).
  function loadSceneArt() {
    var SC = window.JMSchool && !JMSchool.isDefault ? JMSchool.get('scene', {}) || {} : null;
    if (!SC) return getJSON('img/scene/scene.json', {});
    return Promise.all([getJSON('img/scene/scene.json', {}), SC.json ? getJSON(SC.json, null) : Promise.resolve(null)]).then(function (r) {
      var A = Object.assign({}, r[0] || {}); delete A.todPlates; delete A.emblem; A.nightLights = null;
      var own = r[1], img = SC.img || {};
      if (own && typeof own === 'object') {
        var dir = SC.json.replace(/[^/]*$/, ''); // scene.json 안의 경로가 그 폴더 기준(「img/…」·「schools/…」로 시작하지 않으면)일 때 앞에 붙여요
        var fix = function (u) { return typeof u === 'string' && u && !/^(https?:|\/|img\/|schools\/)/.test(u) ? dir + u : u; };
        Object.keys(own).forEach(function (k) { if (k.charAt(0) === '_') return; var v = own[k]; A[k] = (v && typeof v === 'object' && !Array.isArray(v) && A[k] && typeof A[k] === 'object') ? Object.assign({}, A[k], v) : v; });
        if (A.todPlates) Object.keys(A.todPlates).forEach(function (k) { A.todPlates[k] = fix(A.todPlates[k]); });
        if (A.nightLights) A.nightLights = fix(A.nightLights);
      } else if (img.day) {
        A.todPlates = { dawn: img.dawn || img.day, day: img.day, sunset: img.sunset || img.dusk || img.day, night: img.night || img.day };
      }
      if (!A.todPlates) { A.neutral = true; document.documentElement.classList.add('jm-scene-neutral'); }
      else document.documentElement.classList.add('jm-scene-school');
      A.noSeason = true;
      return A;
    });
  }
  function applySceneArt(A) {
    A = A || {}; S.sceneArt = A;
    function place(el, r) { if (!r) return; var p = Scene.art(r.x, r.y); el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.width = r.w * 1.2 + 'px'; el.style.height = r.h * 1.2 + 'px'; }
    if (A.sunmoon && A.sunmoon.rect) place($('skyObj'), A.sunmoon.rect);
    if (A.dustlight && A.dustlight.rect) place($('dustSig'), A.dustlight.rect);
    if (A.neon && A.neon.pngBox) {
      // 선생님 요청(2026-12-02): 간판을 같은 자리 가운데 기준으로 줄여요(config.js neon.scale)
      var ns = NEON.scale || 1, b0 = A.neon.pngBox, ncx = b0.x + b0.w / 2, ncy = b0.y + b0.h / 2;
      var sc = function (r) { return r ? { x: ncx + (r.x - ncx) * ns, y: ncy + (r.y - ncy) * ns, w: r.w * ns, h: r.h * ns } : null; };
      var box = sc(b0); place($('neon'), box);
      var nb = $('neonBoard'); nb.classList.add('art');
      nb.innerHTML = (A.neon.board ? '<img src="' + esc(V(A.neon.board)) + '" alt="">' : '') + (A.neon.glow ? '<img class="glow" src="' + esc(V(A.neon.glow)) + '" alt="">' : '');
      var r = sc(A.neon.textRect);
      var setText = function (t) { if (!r || !t) return; t.classList.add('art'); t.style.inset = 'auto'; t.style.left = (r.x - box.x) * 1.2 + 'px'; t.style.top = (r.y - box.y) * 1.2 + 'px'; t.style.width = r.w * 1.2 + 'px'; t.style.height = r.h * 1.2 + 'px'; t.style.fontSize = Math.round(r.h * 1.2 * 0.9) + 'px'; };
      setText($('neonText'));
      // 오른쪽 간판: 학교 마크(그림 좌표 cx 800) 기준으로 왼쪽 간판과 좌우 대칭 자리, 같은 그림을 거울로 뒤집어 써요(글자는 그대로)
      if ($('neon2')) {
        var ecx = A.neon.emblemCx || 800, dx = 2 * (ecx - (b0.x + b0.w / 2));
        place($('neon2'), { x: box.x + dx, y: box.y, w: box.w, h: box.h });
        var nb2 = $('neonBoard2'); nb2.classList.add('art', 'mirror'); nb2.innerHTML = nb.innerHTML;
        setText($('neonText2'));
      }
      S.neonSec = 0; $('neonText').innerHTML = ''; if ($('neonText2')) $('neonText2').innerHTML = ''; renderNeon(false);
    }
    window.__JM_SCENE_ART = A; // 환경 엔진이 교표 그림 경로를 알 수 있게
    Scene.configure({
      emblem: A.emblem || null, nightLights: A.nightLights || null, stars: A.stars || null, sunCenter: A.sunmoon && A.sunmoon.center || null, neutral: !!A.neutral, noSeason: !!A.noSeason,
      todPlate: A.todPlates ? function (plate, phase) { var m = A.todPlates[phase]; return m ? m.replace('{plate}', (A.plateMap && A.plateMap[plate]) || plate) : null; } : null // plateMap: 학교 그림이 판 몇 장뿐일 때 날씨 이름 → 판 이름
    });
    placeMascot();
    if (window.JMEnv && JMEnv.update) { try { JMEnv.update(); } catch (e) {} } // 교표 그림 경로가 늦게 와도 반영
    $('skyArt').dataset.key = ''; if (S.board) { S.lastPhase = null; applyScene(); renderSky(); renderSignal(); } else renderSignal();   // 날씨가 아직 없으면 신호등은 회색 「받는 중」
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
