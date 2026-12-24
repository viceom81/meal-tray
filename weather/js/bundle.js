/*
 * bundle.js — 네온 간판 '묶음 창' · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 왼쪽 날짜 간판(예: 12월 2일 수요일)   → JMBundle.open('date') : 달력·날짜 묶음
 * 오른쪽 시각·교시 간판(오전 10:55 | 3교시) → JMBundle.open('time') : 시간표·수업 묶음
 * 시간별 날씨 띠 왼쪽 「날씨 학습」 칩                 → JMBundle.open('weather') : 날씨 학습 묶음
 * 하단 바(정이·무니)의 버튼은 그대로 두고, 같은 기능을 쓰임새별로 한곳에 모아 보여 줘요(중복 OK).
 * 분류 근거: bar/bar_spec.json 의 버튼 + ../calendar · ../timetable 안의 기능(아래 DATE_CARDS / TIME_CARDS)
 *
 * 새 기능은 만들지 않고 app.js 가 열어 주는 기존 창(JMBoard.act)과 기존 페이지로 이어요.
 * 사용 기록: jm-usage { type:'popup', detail:'bundle_date|bundle_time' } · { type:'btn', detail:'bundle:<카드>' }
 * 반 설정은 시간표 모듈의 기존 저장값(jm-weather.tt.class)을 그대로 읽어요(반 명패 팀과 같은 키).
 */
(function (global) {
  'use strict';
  var BAR = 'bar/icons/', CAL = '../calendar/img/';
  // 시간표 활동(ttact)·달력 활동(calact) = 공통 수준 틀(js/level-kit.js) 3수준. 저장 키는 틀의 jm.level.<id>(여기서는 읽기만, 바꿀 때는 틀의 저장 함수)
  var LEVELS = [{ n: 1, name: '쉬움', pic: '🌱' }, { n: 2, name: '보통', pic: '🌿' }, { n: 3, name: '어려움', pic: '🌳' }];
  var LVKEY = { tt: 'ttact', cal: 'calact' };
  var kind = null, idleT = 0;

  function B() { return global.JMBoard || {}; }
  function A() { return B().act || {}; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function V(u) { return B().V ? B().V(u) : u; }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function core() { return global.JMTT && JMTT.core; }
  function cls() { try { return core() && core().getClass ? core().getClass() : null; } catch (e) { return null; } }
  function clsLabel(c) { try { return c ? core().formatClassLabel(c) : ''; } catch (e) { return ''; } }
  function clsKey(c) { try { return c ? core().classKey(c) : ''; } catch (e) { return ''; } }
  // 급식 앱은 상황판 안 창(js/meal-link.js)으로 — 같은 탭으로 가면 열어 둔 창·하루 열기가 사라져요. 안 창을 못 열면 새 창(js/meal-link.js 가 없을 때만 예전처럼 같은 탭)
  function openMeal(o) { // 기본은 학생용 「오늘 급식 한 장」, { sheet: true } 는 교사용 학습지 도구
    var sheet = !!(o && o.sheet === true), u = sheet ? '../?from=board' : '../?from=board&view=today';
    try { if (global.JMMeal) { if (!JMMeal.open(sheet ? { sheet: true } : null)) window.open(u, 'jm-meal-page'); return; } } catch (e) {}
    location.href = (window.JMSchool ? JMSchool.url('../?from=board') : '../?from=board');
  }
  function go(url) { var w = null; try { w = window.open(url, 'jm-bundle-page'); } catch (e) {} if (!w) location.href = url; }
  function ttUrl(extra) { var c = cls(); return '../timetable/?from=board' + (extra || '') + (c ? '&cls=' + encodeURIComponent(clsKey(c)) : ''); }
  function needClass(then) {
    if (window.JMFlag && JMFlag.rooms().length && window.JMFlagSetup && JMFlag.room()) { JMFlagSetup.open({ tab: 'room' }); return; }
    if (cls()) { then(); return; } if (global.JMTT) JMTT.openSetup({ then: then });
  }
  function isSubj() { try { return !!(global.JMClassUser && JMClassUser.isSubject()); } catch (e) { return false; } }
  function todayTT() { if (isSubj() && global.JMTT) { JMTT.openPopup(); return; } needClass(function () { JMTT.openPopup(); }); } // 교과 선생님은 「오늘 내 수업」

  // 카드: id · 그림 · 제목 · 설명 · 누르면 · (조건)
  // 급식판 차리기(js/tray-link.js): 상황판 안 창으로 열어요. 관리 화면에서 끄면(JMTray.enabled) 카드가 사라져요
  var TRAY_CARD = { id: 'tray', img: BAR + 'btn_tray.svg', t: '급식판 차리기', s: '급식 사진을 식판에 놓아요', tags: ['활동'], when: function () { return !!(global.JMTray && JMTray.enabled()); }, run: function () { if (global.JMTray) JMTray.open(); } };
  var DATE_CARDS = [
    { sec: '달력으로 배워요', id: 'cal_activity', img: CAL + 'menu_activity.svg', t: '오늘의 달력 활동', s: '다 같이 아침 활동', run: function () { A().calActivity(); }, cls: 'wide', levels: 'cal' },
    { id: 'cal_month', img: CAL + 'menu_month.svg', t: '달력 학습지', s: function (d) { return (d.getMonth() + 1) + '월 · 인쇄'; }, run: function () { A().calSheet('month'); } },
    { id: 'cal_week', img: CAL + 'menu_week.svg', t: '이번 주 학습지', s: '월~금 · 인쇄', run: function () { A().calSheet('week'); } },
    { id: 'cal_ppt', img: CAL + 'menu_ppt.svg', t: 'PPT 내려받기', s: '오늘 아침 활동용', run: function () { A().calPpt(null, null); }, keep: true },
    { id: 'evt', img: "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect x="14" y="22" width="100" height="80" rx="12" fill="#FFE9D6" stroke="#E8463B" stroke-width="6"/><circle cx="44" cy="52" r="9" fill="#F2B33D"/><path d="M22 94l28-28 18 18 14-14 24 24z" fill="#7CC8A8"/></svg>'), t: '행사 자료', s: function () { return evtSub(); }, run: function () { var it = global.EvtMedia && EvtMedia.visible(B().now()); if (it && it.length) { B().closeModal(); EvtMedia.open(it, 0); } }, when: function () { return evtCount() > 0; } },
    { sec: '오늘 하루', id: 'day', img: BAR + 'btn_daily.png', t: '하루 일과', s: '오늘 일과 그림표', run: function () { A().daySchedule(); } },
    { id: 'meal', img: BAR + 'btn_meal.png', t: '오늘의 급식', s: '오늘 점심은 뭘까요', run: function () { openMeal(); } },
    TRAY_CARD,
    { id: 'tt_today', img: BAR + 'btn_timetable.png', t: '오늘의 시간표', s: function () { return isSubj() ? '오늘 내 수업' : '오늘 우리 반 수업'; }, run: todayTT }
  ];
  var TIME_CARDS = [
    { sec: '오늘 시간표', id: 'tt_today', img: BAR + 'btn_timetable.png', t: '오늘의 시간표', s: function () { return isSubj() ? '오늘 내 수업' : '오늘 우리 반 수업'; }, run: todayTT },
    { id: 'day', img: BAR + 'btn_daily.png', t: '하루 일과', s: '일과를 그림으로', run: function () { A().daySchedule(); } },
    { id: 'meal', img: BAR + 'btn_meal.png', t: '오늘의 급식', s: '점심 시간 메뉴', run: function () { openMeal(); } },
    TRAY_CARD,
    { id: 'tt_week', img: BAR + 'btn_timetable.png', t: '이번 주 시간표', s: '월~금 한눈에', run: function () { needClass(function () { go(ttUrl()); }); } },
    { sec: '시간표 활동 · 학습지 · PPT', id: 'tt_act', cls: 'wide', img: BAR + 'btn_timetable.png', t: '시간표 활동', s: '지금 수업 · 순서 · 다음 수업', run: function () { startAct(); }, levels: 'tt' },
    { id: 'tt_sheet', img: BAR + 'btn_timetable.png', t: '시간표 학습지', s: '수준을 골라 인쇄해요', run: function () { needClass(function () { go(ttUrl('&hl=sheet')); }); } },
    { id: 'tt_ppt', img: BAR + 'btn_timetable.png', t: '이번 주 시간표 PPT', s: '월~금 · 내려받기', run: function () { needClass(function () { go(ttUrl('&hl=ppt')); }); } },
    { id: 'tt_cards', img: BAR + 'btn_timetable.png', t: '과목 카드 인쇄', s: '오려서 붙여요', run: function () { needClass(function () { go(ttUrl('&hl=cards')); }); } },
    { sec: '우리 반·사용자', id: 'cls', cls: 'sm', img: BAR + 'btn_timetable.png', t: function () { return cls() || isSubj() ? '우리 반·사용자 바꾸기' : '우리 반·사용자 고르기'; }, s: function () { var c = cls(), U = global.JMClassUser, l = U ? U.label() : clsLabel(c), dv = U && U.dev(); return (dv ? '개발자 · ' : '') + (l ? '지금은 ' + l : (dv ? '반은 안 정했어요' : '처음 한 번만 골라요')); }, run: function () { if (global.JMTT) JMTT.openSetup({ then: function () { open('time'); } }); } },
    { id: 'tt_edit', cls: 'sm', img: BAR + 'btn_timetable.png', t: '시간표 고치기', s: '선생님이 고쳐요', run: function () { needClass(function () { go(ttUrl('&edit=1')); }); }, teacher: true },
    { id: 'tt_set', cls: 'sm', img: BAR + 'btn_timetable.png', t: '활동 설정', s: '수준 · 옆 시간표 · 카드 수', run: function () { needClass(function () { go(ttUrl('&actset=1')); }); }, teacher: true }
  ];

  // 날씨 학습 묶음: 하단 바의 날씨·옷차림·미세먼지·학습지 안의 활동들 + 오늘 날씨 고르기(js/weather-quiz.js)
  var KMA = 'img/kma/', OFT = 'img/outfit/';
  var WX_CARDS = [
    { sec: '오늘 날씨를 알아봐요', id: 'wx_quiz', img: KMA + 'kma_01_clear.png', t: '오늘 날씨 고르기', s: '그림 중에서 찾아요', run: function () { A().wx('quiz'); } },
    { id: 'wx_detail', img: BAR + 'btn_weather.svg', t: '오늘의 날씨', s: '기온 · 바람 · 비 올 확률', run: function () { A().wx('detail'); } },
    { id: 'wx_hours', img: BAR + 'btn_weather.svg', t: '시간별 날씨', s: '하루 날씨를 띠로 봐요', run: function () { A().wx('hours'); } },
    { id: 'wx_sheet', img: BAR + 'btn_worksheet.png', t: '오늘의 날씨 학습지', s: '보고 · 그리고 · 인쇄', run: function () { A().wx('worksheet'); } },
    { sec: '날씨에 맞게 입어요', id: 'of_dress', img: OFT + 'menu_dress.svg', t: '오늘 뭐 입을까?', s: '창밖 보고 · 골라 입고 · 나가 봐요', run: function () { A().wx('of_dress'); } },
    { id: 'of_act', img: OFT + 'menu_activity.svg', t: '옷 입혀 봐요', s: '정이·무니에게 옷 입히기', when: function () { return !global.JMSchool || JMSchool.has('mascot'); }, run: function () { A().wx('of_act'); } },
    { id: 'of_sheet', img: OFT + 'menu_sheet.svg', t: '옷차림 학습지', s: '미리 보고 · 인쇄', run: function () { A().wx('of_sheet'); } },
    { id: 'of_sheets', img: OFT + 'menu_sheet.svg', t: '옷차림 학습지 모음', s: '12종 · 0~5단계 · 인쇄', run: function () { go('worksheet/outfit-sheets.html'); } },
    { id: 'of_ppt', img: OFT + 'menu_ppt.svg', t: '옷차림 PPT', s: '오늘 수업용 · 내려받기', run: function () { A().wx('of_ppt'); } },
    { id: 'of_now', img: BAR + 'btn_outfit.png', t: '오늘의 옷차림', s: '지금 정이·무니 옷', run: function () { A().wx('of_now'); } },
    { sec: '공기를 알아봐요', id: 'dust', img: BAR + 'btn_dust.png', t: '오늘 공기', s: '미세먼지 · 초미세먼지', run: function () { A().wx('dust'); } },
    { id: 'dust_ws', img: BAR + 'btn_dust.png', t: '공기 학습지', s: '내려받기 · 인쇄', run: function () { A().wx('dust_ws'); } },
    { id: 'dust_vid', img: BAR + 'btn_dust.png', t: '영상으로 배워요', s: '짧은 만화 · 노래 4편', run: function () { A().wx('dust_vid'); } },
    { sec: '선생님 메뉴', id: 'wx_snd', cls: 'sm', img: BAR + 'btn_weather.svg', t: '소리 설정', s: '날씨 소리 · 음성 · 종', run: function () { A().wx('sound'); }, teacher: true },
    { id: 'wx_cred', cls: 'sm', img: BAR + 'btn_credits.svg', t: '날씨 출처', s: '자료와 아이콘 출처', run: function () { A().wx('credits'); }, teacher: true }
  ];

  function evtCount() { try { return global.EvtMedia ? EvtMedia.visible(B().now()).length : 0; } catch (e) { return 0; } }
  function evtSub() { try { var it = EvtMedia.visible(B().now()); return it.length ? (it[0].title || it[0].ref || '오늘의 자료') + (it.length > 1 ? ' 외 ' + (it.length - 1) + '개' : '') : ''; } catch (e) { return ''; } }
  function kitLog() { return global.JMLevelKit && global.JMLevelKit.logic || null; }
  // 정문의 달력·시간표 활동은 8단계(js/cal-steps.js · js/tt-steps.js): 단추는 씨앗·새싹·풀잎·나무 네 묶음. 다른 학교는 위 3수준 그대로
  function stepsOf(kind) { if (kind === 'tt') return global.JMTimetable && JMTimetable.steps ? JMTimetable.steps() : null; return global.JMCalSteps && JMCalSteps.enabled() ? JMCalSteps : null; }
  function levelsOf(kind) { var C = stepsOf(kind); return C ? C.GROUPS.map(function (g, i) { return { n: i + 1, name: g.name, pic: g.icon, sub: g.steps.map(function (n) { return C.STEPS[n - 1].name; }) }; }) : LEVELS; }
  function curLevel(kind) { // 저장된 수준(없으면 0 = 아직 안 골랐어요)
    var C = stepsOf(kind); if (C) return Math.ceil(C.current() / 2);
    try { var s = JSON.parse(localStorage.getItem('jm.level.' + LVKEY[kind]) || 'null') || {}; var n = Math.round(+s.level); return n >= 1 && n <= 3 ? n : 0; } catch (e) { return 0; }
  }
  function setLevel(kind, n) { var K = kitLog(); if (!K) return; try { var r = K.loadRec(LVKEY[kind], localStorage); r.level = n; K.saveRec(LVKEY[kind], r, localStorage); } catch (e) {} }
  // 시간표 활동: 새 공통 수준 활동 JMTimetable.openActivity({level}) (하루 열기 등록 id ttact 와 같은 함수). 시간표 모듈이 없을 때만 예전 시간표 앱 쪽 활동 페이지
  function startAct(level) {
    if (global.JMTimetable && JMTimetable.openActivity) { if (B().closeModal) B().closeModal(); var T = stepsOf('tt'); if (T && level) T.chooseGroup(level); JMTimetable.openActivity(level && !T ? { level: level } : {}); return; }
    needClass(function () { go(ttUrl('&activity=1')); });
  }
  // 달력 활동: 수준을 저장해 두고 메인 화면 단추와 같은 A().calActivity() (달력 활동 id calact 와 같은 함수) — 열릴 때 저장된 수준으로 시작해요
  function startCalAct(level) { var C = stepsOf('cal'); if (level) { if (C) C.chooseGroup(level); else setLevel('cal', level); } A().calActivity(); }

  function tagHtml(c) { return c.tags && c.tags.length ? '<span class="bun-tags">' + c.tags.map(function (g) { return '<em class="bun-tag t-' + (g === '인쇄' ? 'print' : g === 'PPT' ? 'ppt' : g === 'PDF' ? 'pdf' : g === '활동' ? 'act' : 'etc') + '">' + esc(g) + '</em>'; }).join('') + '</span>' : ''; }
  function cardHtml(c, d) {
    var t = typeof c.t === 'function' ? c.t(d) : c.t, s = typeof c.s === 'function' ? c.s(d) : c.s;
    var h = '<button type="button" class="bun-card' + (c.cls ? ' ' + c.cls : '') + (c.teacher ? ' tch' : '') + '" data-bun="' + c.id + '"><img src="' + esc(V(c.img)) + '" alt=""><span class="bun-tx"><b>' + esc(t) + '</b><small>' + esc(s) + '</small></span>' + tagHtml(c) + '</button>';
    if (c.levels) {
      var cur = curLevel(c.levels);
      h = '<div class="bun-card wide act" data-bun-wrap="' + c.id + '"><img src="' + esc(V(c.img)) + '" alt=""><span class="bun-tx"><b>' + esc(t) + '</b><small>' + esc(s) + ' · 수준을 골라 시작해요</small></span>' + tagHtml(c) + '<span class="bun-lv' + (stepsOf(c.levels) ? ' steps' : '') + '">' +
        levelsOf(c.levels).map(function (l) { return '<button type="button" data-bun-lv="' + l.n + '" data-bun-lvk="' + c.levels + '" aria-pressed="' + (l.n === cur) + '" aria-label="' + esc(l.name) + '"><i aria-hidden="true">' + l.pic + '</i>' + esc(l.name) + (l.sub ? '<small>' + l.sub.map(esc).join('<br>') + '</small>' : '') + '</button>'; }).join('') + '</span></div>';
    }
    return h;
  }

  // 학습지 총모음: 위 세 묶음의 카드를 영역별로 다시 모아요(같은 run 함수를 그대로 써서 어긋나지 않아요)
  var ALL_CARDS = null;
  function pick(id) { var all = DATE_CARDS.concat(TIME_CARDS, WX_CARDS), r = null; all.forEach(function (c) { if (c.id === id && !r) r = c; }); return r; }
  function mk(id, sec, tags, over) { var c = pick(id); if (!c) return null; var o = {}; for (var k in c) o[k] = c[k]; o.sec = sec; o.tags = tags; o.cls = (c.cls === 'sm' || c.cls === 'wide') ? '' : c.cls; for (var k2 in (over || {})) o[k2] = over[k2]; return o; }
  function allCards() {
    if (ALL_CARDS) return ALL_CARDS;
    var a = [
      mk('wx_sheet', '날씨', ['인쇄']), mk('wx_quiz', '날씨', ['활동']),
      mk('of_dress', '옷차림', ['활동']), mk('of_act', '옷차림', ['활동']), mk('of_sheet', '옷차림', ['인쇄', 'PDF']), mk('of_ppt', '옷차림', ['PPT']),
      mk('dust_ws', '공기', ['PDF', '인쇄']), mk('dust_vid', '공기', ['영상']),
      { sec: '급식', id: 'meal_sheet', img: BAR + 'btn_meal.png', t: '급식 학습지 · PPT', s: '식판 · 선 긋기 · 따라쓰기', tags: ['인쇄', 'PPT'], run: function () { openMeal({ sheet: true }); } },
      mk('tray', '급식', ['활동']),
      mk('tt_sheet', '시간표', ['인쇄']), mk('tt_ppt', '시간표', ['PPT']), mk('tt_cards', '시간표', ['인쇄']),
      mk('tt_act', '시간표', ['활동'], { cls: 'wide', levels: 'tt' }),
      mk('tt_week', '시간표', ['보기']),
      mk('cal_month', '달력', ['인쇄']), mk('cal_week', '달력', ['인쇄']), mk('cal_ppt', '달력', ['PPT']), mk('cal_activity', '달력', ['활동'], { cls: 'wide', levels: 'cal' }),
      mk('evt', '행사', ['자료']),
      mk('day', '하루 일과', ['인쇄', 'PDF'])
    ].filter(Boolean);
    // 같은 영역은 한 줄 제목 아래에 모아요
    var last = null; a.forEach(function (c, i) { if (c.sec === last) delete c.sec; else last = c.sec; });
    return (ALL_CARDS = a);
  }
  function cardsOf(k) { return k === 'all' ? allCards() : k === 'date' ? DATE_CARDS : k === 'weather' ? WX_CARDS : TIME_CARDS; }
  var TITLES = { date: '오늘의 달력 모음', time: '시간표 모음', weather: '날씨 학습 모음', all: '학습지 총모음' }, THEMES = { date: 'red', time: 'yellow', weather: 'blue', all: 'green' };

  function teacherHidden() { return !!(global.JMAdminGate && !JMAdminGate.allowed()); }
  function build(k) {
    var d = B().now(), cards = cardsOf(k).filter(function (c) { return (!c.when || c.when()) && !(c.teacher && teacherHidden()); }); // 교사 카드는 선생님 기기에서만(js/admin-gate.js, 문 꺼짐·없음이면 예전처럼 모두)
    var c0 = cls(), h = '', sec = null, open = false;
    cards.forEach(function (c) {
      if (c.sec && c.sec !== sec) { if (open) h += '</div>'; sec = c.sec; h += '<div class="bun-sec">' + esc(sec) + '</div><div class="bun-grid">'; open = true; }
      h += cardHtml(c, d);
    });
    if (open) h += '</div>';
    var title = TITLES[k];
    var sub = k === 'all' ? '오늘은 <b>' + esc(B().dateText(d)) + '</b>' + (c0 ? ' · 우리 반 <b>' + esc(clsLabel(c0)) + '</b>' : '') : k === 'date' ? '오늘은 <b>' + esc(B().dateText(d)) + '</b>이에요' : k === 'weather' ? '<b>' + esc(A().wxNow ? A().wxNow() : '오늘 날씨') + '</b>' + (c0 ? ' · 우리 반 <b>' + esc(clsLabel(c0)) + '</b>' : '') : '<b>' + esc(B().timeText ? B().timeText(d) : '') + '</b>' + (c0 ? ' · 우리 반 <b>' + esc(clsLabel(c0)) + '</b>' : '');
    return '<div class="m-head"><span class="m-title bun-title">' + title + '</span><button type="button" class="m-x" data-close aria-label="닫기">' + B().X + '</button></div>' +
      '<div class="bun-today"><img src="' + esc(B().bubbleImg ? B().bubbleImg() : B().mascotImg()) + '" alt="정이와 무니"><span>' + sub + '</span></div>' + h;
  }

  function resetIdle() {
    clearTimeout(idleT);
    idleT = setTimeout(function () { if (B().modalName && B().modalName() === 'bundle') B().closeModal(); }, 180000); // 3분 그대로면 닫혀요
  }
  function open(k, again) {
    if (!B().openModal || !B().act) return;
    kind = k;
    if (B().closeBar) B().closeBar();
    B().openModal(build(k), { name: 'bundle', cls: 'bun-box ' + THEMES[k], width: 1560, label: TITLES[k] });
    var box = document.getElementById('modalBox');
    log('popup', 'bundle_' + k);
    var cards = cardsOf(k), byId = {};
    cards.forEach(function (c) { byId[c.id] = c; });
    if (box._bunClick) box.removeEventListener('click', box._bunClick); // #modalBox 는 늘 같은 칸: 앞서 붙인 것을 떼야 한 번 눌러 여러 번 열리지 않아요
    box.addEventListener('click', box._bunClick = function (e) {
      if (B().modalName && B().modalName() !== 'bundle') return;
      var lv = e.target.closest('[data-bun-lv]');
      if (lv) { var lk = lv.dataset.bunLvk === 'cal' ? 'cal' : 'tt'; log('btn', 'bundle:' + lk + (stepsOf(lk) ? '_act_G' : '_act_L') + lv.dataset.bunLv); if (B().chime) B().chime(); if (lk === 'cal') startCalAct(+lv.dataset.bunLv); else startAct(+lv.dataset.bunLv); return; }
      var b = e.target.closest('[data-bun]'); if (!b) return;
      var c = byId[b.dataset.bun]; if (!c) return;
      log('btn', 'bundle:' + c.id); if (B().chime) B().chime();
      if (!c.keep) { /* 새 창을 열 때 이 창은 app 쪽에서 바꿔 끼워요 */ }
      c.run();
    });
    ['pointerdown', 'keydown', 'scroll'].forEach(function (ev) { box.addEventListener(ev, resetIdle, true); });
    resetIdle();
    if (k === 'date' && !again) { if (global.EvtMedia) EvtMedia.load().then(function () { if (B().modalName() === 'bundle' && kind === 'date') refresh(); }).catch(function () {}); }
  }
  function refresh() { // 행사 자료가 늦게 오거나 반이 바뀌면 같은 창을 다시 그려요
    if (!B().modalName || B().modalName() !== 'bundle') return;
    var st = document.getElementById('modalBox'), sc = st ? st.scrollTop : 0; open(kind, true); var b = document.getElementById('modalBox'); if (b) b.scrollTop = sc;
  }
  // 반·사용자가 바뀌면 바로 다시 그려요 — 예전에는 document 에서 들어서(시간표 모듈은 window 로 보냄) 한 번도 안 불렸어요
  global.addEventListener('jm-class-change', function () { setTimeout(refresh, 200); });
  if (!global.JMClassUser) global.addEventListener('jm-tt-class', function () { setTimeout(refresh, 200); });

  global.JMBundle = { open: open, allCards: allCards, DATE_CARDS: DATE_CARDS, TIME_CARDS: TIME_CARDS, WX_CARDS: WX_CARDS };
})(window);
