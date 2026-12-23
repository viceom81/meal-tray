/*
 * activities.js — 「활동 등록부」 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 상황판에서 열 수 있는 모든 화면·활동을 한 곳에 적어 둬요. 하루 열기(js/dayopen.js)의 「바꾸기」 고르기 판·시간대 묶음·단계 창의 활동 단추가
 * 이 목록을 읽어요(따로 베낀 목록 없음). 새 활동을 만들면 여기에 register 한 줄만 넣으면 하루 열기에서도 열려요.
 *
 *   JMActivities.register({ id, name, icon, group, open, kind?, short?, sub?, levelKey?, needs?, avail?, order?, card?, closeSel? })
 *     id        영어·숫자·_-(40자까지) — 하루 열기 묶음에 이 id 가 저장돼요(한번 정하면 바꾸지 않아요)
 *     name      단추에 쓰는 이름(「온도계 공부」) · short(좁은 칸용) · sub(작은 설명)
 *     icon      bar/icons/ 안 파일 이름(또는 ../../ 로 시작하는 상대 경로)
 *     group     '날씨' | '공기' | '달력' | '시간표' | '급식' | '옷' | '일과' | '학습지' | '영상' | '에이랩' … 같은 묶음끼리 하루 열기 같은 단계 창 아래에 활동 단추로 떠요
 *     kind      'view' = 그 묶음의 기본 창(하루 열기 한 단계) · 'activity'(기본) = 단계 창 아래 단추로도 나오는 활동
 *     open()    열기 — 메인 화면 단추가 쓰는 함수를 그대로 불러요(복제 구현 금지). 못 열면 false
 *     levelKey  수준(단계)을 저장하는 localStorage 키(있으면 하루 열기 단추에 「n단계」 작은 글씨 — 읽기만 해요)
 *     needs     있어야 하는 전역 이름들(예: ['JMTray']) — 없으면 「불러오는 중이에요」로 막아요
 *     avail()   지금 못 쓰는 까닭('' 이면 쓸 수 있음) · order 숫자(작을수록 앞) · card/closeSel = 미리보기 창 선택자
 *   JMActivities.list({group, kind}) · get(id) · groups() · open(id) · unregister(id) · onChange(fn)  ('jm-activities-change' 이벤트도 나가요)
 * 활동 파일이 늦게 불러와져도(누를 때만 불러오는 것들) 괜찮아요: open() 안에서 불러오고, 저장된 id 는 등록되기 전에도 지워지지 않아요.
 */
(function (global) {
  'use strict';
  var items = [], seq = 0, subs = [];
  function B() { return global.JMBoard || {}; }
  function ok(v) { return /^[A-Za-z0-9_-]{1,40}$/.test(v || ''); }
  function changed() { subs.slice().forEach(function (f) { try { f(); } catch (e) {} }); try { document.dispatchEvent(new CustomEvent('jm-activities-change')); } catch (e) {} }
  function register(d) {
    if (!d || !ok(d.id) || typeof d.open !== 'function' || !d.name) { try { console.warn('[활동 등록부] 등록 못 함', d && d.id); } catch (e) {} return null; }
    var e = { id: d.id, name: String(d.name), short: d.short || '', sub: d.sub || '', icon: d.icon || 'btn_site.svg', group: d.group || '기타', kind: d.kind === 'view' ? 'view' : 'activity',
      open: d.open, levelKey: d.levelKey || '', needs: Array.isArray(d.needs) ? d.needs.slice() : [], avail: typeof d.avail === 'function' ? d.avail : null,
      card: d.card || '', closeSel: d.closeSel || '', order: typeof d.order === 'number' ? d.order : 1000, seq: ++seq };
    for (var i = 0; i < items.length; i++) if (items[i].id === e.id) { e.seq = items[i].seq; items[i] = e; changed(); return e; }
    items.push(e); changed(); return e;
  }
  function unregister(id) { var n = items.length; items = items.filter(function (x) { return x.id !== id; }); if (items.length !== n) changed(); }
  function sorted() { return items.slice().sort(function (a, b) { return a.order - b.order || a.seq - b.seq; }); }
  function get(id) { for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
  function list(o) { o = o || {}; return sorted().filter(function (x) { return (!o.group || x.group === o.group) && (!o.kind || x.kind === o.kind); }); }
  function groups() { var g = []; sorted().forEach(function (x) { if (g.indexOf(x.group) < 0) g.push(x.group); }); return g; }
  function why(e) { // 지금 못 쓰는 까닭('' = 쓸 수 있음)
    if (!e) return '지금 쓸 수 없어요';
    try {
      for (var i = 0; i < e.needs.length; i++) if (!global[e.needs[i]]) return '불러오는 중이에요';
      return e.avail ? (e.avail() || '') : '';
    } catch (x) { return ''; }
  }
  function open(id) { var e = get(id); if (!e || why(e)) return false; try { return e.open() !== false; } catch (x) { try { console.warn('[활동 등록부]', id, x); } catch (y) {} return false; } }
  global.JMActivities = { register: register, unregister: unregister, get: get, list: list, groups: groups, open: open, why: why, onChange: function (f) { if (typeof f === 'function') subs.push(f); }, count: function () { return items.length; } };

  // ───────── 지금 있는 것들(열기 = 메인 화면 단추와 같은 함수) ─────────
  var R = register;
  function feat(id) { return function () { if (!B().feature) return false; B().feature(id); return true; }; }
  function act(name) { return function (a) { var o = B().act; if (!o || !o[name]) return false; o[name](a); return true; }; }
  // 기본 창(kind view)
  R({ id: 'calendar', name: '오늘 날짜', sub: '달력', icon: 'btn_calendar.png', group: '달력', kind: 'view', order: 10, open: feat('calendar') });
  R({ id: 'timetable', name: '시간표', sub: '오늘 우리 반', icon: 'btn_timetable.png', group: '시간표', kind: 'view', order: 20, needs: ['JMTT'], open: function () { global.JMTT.openPopup(); return true; } });
  R({ id: 'weather', name: '날씨', sub: '지금 날씨', icon: 'btn_weather.svg', group: '날씨', kind: 'view', order: 30, open: function () { var a = B().act; if (!a || !a.wx) return false; a.wx('detail'); return true; } });
  R({ id: 'outfit', name: '옷차림', sub: '오늘 입을 옷', icon: 'btn_outfit.png', group: '옷', kind: 'view', order: 40, open: feat('outfit') });
  R({ id: 'dust', name: '미세먼지', sub: '오늘 공기', icon: 'btn_dust.png', group: '공기', kind: 'view', order: 50, open: feat('dust') });
  R({ id: 'daily', name: '하루 일과', sub: '오늘 할 일 순서', icon: 'btn_daily.png', group: '일과', kind: 'view', order: 60, open: feat('daily') });
  // 활동
  R({ id: 'thermo', name: '온도계 공부', sub: '온도계 눈금 읽기', icon: 'btn_thermo.svg', group: '날씨', order: 31, levelKey: 'jm.level.temp',
    avail: function () { var c = global.WEATHER_CONFIG && WEATHER_CONFIG.thermoAct; return c && c.enabled === false ? '관리 화면에서 꺼져 있어요' : ''; },
    open: function () { return typeof global.openThermoActivity === 'function' ? global.openThermoActivity('dayopen') !== false : false; } });
  R({ id: 'wquiz', name: '오늘 날씨 고르기', short: '날씨 고르기', sub: '날씨 낱말 퀴즈', icon: 'btn_weather.svg', group: '날씨', order: 32, open: function () { var a = B().act; if (!a || !a.wx) return false; a.wx('quiz'); return true; } });
  if (!global.JMSchool || JMSchool.has('mascot')) R({ id: 'ofact', name: '옷 입혀 봐요', sub: '옷차림 활동', icon: 'btn_outfit.png', group: '옷', order: 41, open: function () { var a = B().act; if (!a || !a.wx) return false; a.wx('of_act'); return true; } });
  R({ id: 'dress', name: '오늘 뭐 입을까?', sub: '창밖 보고 골라 입기', icon: '../../img/outfit/menu_dress.svg', group: '옷', order: 42, open: feat('dress') });
  R({ id: 'ofsheet', name: '옷차림 학습지', short: '옷 학습지', sub: '인쇄·풀기', icon: 'btn_worksheet.png', group: '옷', order: 43, open: function () { var a = B().act; if (!a || !a.wx) return false; a.wx('of_sheet'); return true; } });
  R({ id: 'ofsheets', name: '옷차림 학습지 모음', short: '옷 학습지 모음', sub: '12종 · 0~5단계', icon: 'btn_worksheet.png', group: '옷', order: 44, open: function () { var w = null; try { w = window.open('worksheet/outfit-sheets.html', 'jm-worksheet'); } catch (e) {} if (!w) location.href = 'worksheet/outfit-sheets.html'; return true; } });
  R({ id: 'windact', name: '바람 공부', sub: '바람 보기·시험·학습지', icon: 'btn_weather.svg', group: '날씨', order: 33, levelKey: 'jm.level.wind', needs: ['JMWindAct'], open: function () { JMWindAct.open(document.body, { wind: JMWindAct.read() }); return true; } });
  R({ id: 'windsheets', name: '바람 학습지 모음', short: '바람 학습지', sub: '9종 · 0~5단계', icon: 'btn_worksheet.png', group: '날씨', order: 34, open: function () { var w = null; try { w = window.open('worksheet/wind-sheets.html', 'jm-worksheet'); } catch (e) {} if (!w) location.href = 'worksheet/wind-sheets.html'; return true; } });
  R({ id: 'hangul', name: '글자 짝꿍', short: '글자 만들기', sub: '자음·모음 글자 만들기', icon: 'btn_site.svg', group: '한글', order: 96, levelKey: 'jm.level.hangul', needs: ['JMHangulFlip'], card: '.hf-root', closeSel: '.hf-root .hf-x', open: function () { JMHangulFlip.open(document.body, {}); return true; } });
  R({ id: 'hangulsheets', name: '글자 짝꿍 학습지', short: '글자 학습지', sub: '7종 · 0~5단계', icon: 'btn_worksheet.png', group: '한글', order: 97, open: function () { var w = null; try { w = window.open('worksheet/hangul-sheets.html', 'jm-worksheet'); } catch (e) {} if (!w) location.href = 'worksheet/hangul-sheets.html'; return true; } });
  // 글자 짝꿍 곳곳에(B팀): 출처별 낱말로 여는 칸 — 하루 열기 「바꾸기」 판(한글 묶음)에서 고르고, 「급식 전」 기본 묶음에는 hangul-meal 이 들어가요. config hangulHooks:false 면 등록 안 함
  if (!(global.WEATHER_CONFIG && global.WEATHER_CONFIG.hangulHooks === false)) {
    R({ id: 'hangul-meal', name: '급식 글자 만들기', short: '급식 글자', sub: '오늘 급식 이름으로', icon: 'btn_meal.png', group: '한글', order: 98, needs: ['JMHangulFlip', 'JMHangulHooks'], card: '.hf-root', closeSel: '.hf-root [data-a="close"]', open: function () { return global.JMHangulHooks.openWords('meal'); } });
    R({ id: 'hangul-weather', name: '날씨 글자 만들기', short: '날씨 글자', sub: '오늘 날씨 낱말로', icon: 'btn_weather.svg', group: '한글', order: 99, needs: ['JMHangulFlip', 'JMHangulHooks'], card: '.hf-root', closeSel: '.hf-root [data-a="close"]', open: function () { return global.JMHangulHooks.openWords('weather'); } });
    R({ id: 'hangul-day', name: '요일 글자 만들기', short: '요일 글자', sub: '요일·날짜 낱말로', icon: 'btn_calendar.png', group: '한글', order: 100, needs: ['JMHangulFlip', 'JMHangulHooks'], card: '.hf-root', closeSel: '.hf-root [data-a="close"]', open: function () { return global.JMHangulHooks.openWords('day'); } });
    R({ id: 'hangul-subject', name: '과목 글자 만들기', short: '과목 글자', sub: '오늘 시간표 과목으로', icon: 'btn_timetable.png', group: '한글', order: 101, needs: ['JMHangulFlip', 'JMHangulHooks'], card: '.hf-root', closeSel: '.hf-root [data-a="close"]', open: function () { return global.JMHangulHooks.openWords('subject'); } });
  }
  R({ id: 'dustact', name: '미세먼지 고르기', short: '공기 고르기', sub: '좋음·나쁨·행동 고르기', icon: 'btn_dust.png', group: '공기', order: 52, levelKey: 'jm.level.dustact', needs: ['JMDustAct'], open: function () { JMDustAct.open(document.body, { dust: JMDustAct.read() }); return true; } });
  R({ id: 'dustws', name: '공기 학습지', sub: '오늘의 공기', icon: 'btn_worksheet.png', group: '공기', order: 51, open: function () { var a = B().act; if (!a || !a.wx) return false; a.wx('dust_ws'); return true; } });
  R({ id: 'calact', name: '달력 활동', sub: '몇 월 며칠 무슨 요일', icon: 'btn_calendar.png', group: '달력', order: 11, open: function () { var a = B().act; if (!a || !a.calActivity) return false; a.calActivity(); return true; } });
  R({ id: 'ttact', name: '시간표 활동', sub: '요일·순서 카드 놓기', icon: 'btn_timetable.png', group: '시간표', order: 21, avail: function () { return '시간표 앱에서만 열려요'; }, open: function () { return false; } });
  R({ id: 'tray', name: '급식판 차리기', sub: '식판에 놓기', icon: 'btn_tray.svg', group: '급식', order: 71, needs: ['JMTray'], open: function () { return !!global.JMTray.open(); },
    avail: function () { return global.JMTray && JMTray.enabled() ? '' : '관리 화면에서 꺼져 있어요'; } });
  R({ id: 'worksheet', name: '학습지 모음', sub: '영역별 학습지', icon: 'btn_worksheet.png', group: '학습지', kind: 'view', order: 80, open: feat('worksheet') });
  R({ id: 'study', name: '공부 시간에 해야 할 일', short: '공부 시간 할 일', sub: '앉기·보기·책 펴기', icon: 'btn_ready.svg', group: '일과', order: 61, card: '#readyCard', closeSel: '#readyCard .rdy-x', needs: ['JMStudyReady'],
    open: function () { if (!JMStudyReady.preview) return false; JMStudyReady.preview(); return true; } });
  R({ id: 'break', name: '쉬는 시간에 해야 할 일', short: '쉬는 시간 할 일', sub: '화장실·물·놀이', icon: 'btn_break.svg', group: '일과', order: 62, card: '#breakTodo', closeSel: '#breakTodo .btd-x', needs: ['JMBreakTodo'],
    open: function () { if (!JMBreakTodo.preview) return false; JMBreakTodo.preview(); return true; } });
  R({ id: 'song', name: '엉덩이 쿵 동요', short: '엉덩이 쿵', sub: '동요 영상', icon: 'btn_song.svg', group: '영상', order: 90, needs: ['JMSong'], open: function () { return !!(JMSong.testPlay && JMSong.testPlay()); },
    avail: function () { return global.JMSong && JMSong.source && JMSong.source() ? '' : '동요 영상이 아직 없어요'; } });
  R({ id: 'brush', name: '양치·청결 영상', short: '양치·청결', sub: '이어 보기', icon: 'btn_brush.svg', group: '영상', order: 91, needs: ['JMLunch'], open: function () { return !!(JMLunch.testPlay && JMLunch.testPlay(0)); },
    avail: function () { return global.JMLunch && JMLunch.videos && JMLunch.videos().length ? '' : '영상 목록이 비어 있어요'; } });
  R({ id: 'gallery', name: '에이랩 갤러리', short: '에이랩', sub: '선생님들 프로그램', icon: 'btn_gallery.svg', group: '에이랩', order: 95, needs: ['JMGallery'], open: function () { return !!(JMGallery.open && JMGallery.open()); },
    avail: function () { return global.JMGallery ? '' : '에이랩을 쓸 수 없어요'; } });
})(window);
