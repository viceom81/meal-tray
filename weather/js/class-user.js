/*
 * class-user.js — 이 기기의 '사용자'(담임 · 교과 선생님 · 개발자) 한 곳 · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------
 * 사용자 종류
 *   - 담임(우리 반): 반은 예전 그대로 시간표 저장값 'jm-weather.tt.class'({course, grade, classNo, nickname})에 있어요(호환).
 *   - 교과 선생님: 'jm-weather.user.v1' 의 subj = { course, subject, grades:[5,6], nickname }.
 *       교과로 저장하면 담임 반(tt.class)은 이 기록의 homeroom 에 옮겨 두고(다시 담임으로 바꿀 때 기본값) tt.class 는 비워요.
 *       → 시간표·달력·학습지 등 '우리 반'을 쓰는 곳은 반이 없는 것으로 보고, 시간표 창은 「오늘 내 수업」을 보여 줘요.
 *   - 개발자: 관리자 모드(js/admin-mode.js, 'jm-weather.adminmode')가 켜진 기기. 담임/교과와 함께 쓸 수 있어요
 *       (깃발은 「관리자 · 개발자」, 시간표·하루 열기는 정해 둔 담임 반·교과를 써요).
 * 바뀌면 window 에 'jm-class-change' 이벤트 하나만 보내요({detail: JMClassUser.get()}).
 *   시간표 모듈의 'jm-tt-class'(반 저장) · 'jm-admin-mode'(개발자 켜고 끄기) · 다른 탭의 저장(storage)도 모두 이 이벤트로 모아요.
 *   깃발·시간표 설정 줄·네온 묶음 창·메시지함 이름·사용 기록(통계 반 이름)은 이 이벤트 하나로 바로 바뀌어요.
 * 반별 통계 이름: 서버(Stats.gs statClsOk_)는 「초6-1」 모양만 받아요. 교과 선생님은 서버를 바꾸지 않고 받을 수 있는 자리
 *   (쓰지 않는 반 번호 10~15반)에 교과 번호를 실어 보내고, 통계 화면에서 「교과 음악」으로 되돌려 보여 줘요(STAT_SUBJ 표, 뒤에만 덧붙이기).
 *   맨 끝 자리 초6-15 는 「외부인 둘러보기」(js/tour.js, 둘러보기 모드 방문 수) 몫이에요(TOUR_CLS).
 */
(function (global) {
  'use strict';
  var KEY = 'jm-weather.user.v1', CLS = 'jm-weather.tt.class', SHARED = 'jm-weather.notices.course', ADM = 'jm-weather.adminmode';
  var PFX = { '초등': '초', '중학': '중', '고등': '고', '전공과': '전공' };
  var SHARED_OF = { '초등': '초등', '중학': '중학', '고등': '고등', '전공과': '전공' };
  var COURSE_OF_PFX = { '초': '초등', '중': '중학', '고': '고등', '전공': '전공과' };
  var GRADES = { '초등': [1, 2, 3, 4, 5, 6], '중학': [1, 2, 3], '고등': [1, 2, 3], '전공과': [1, 2] };
  // 교과 고르기 기본 목록(나이스 시간표에서 모은 과목이 없을 때 · 있으면 앞에 그 과목들이 먼저 나와요)
  var DEFAULT_SUBJECTS = ['국어', '수학', '사회', '과학', '실과', '체육', '음악', '미술', '영어', '정보', '진로와 직업', '생활영어', '자립생활', '의사소통', '보건', '정보통신활용', '여가활용'];
  // 통계 교과 번호표 — 순서를 바꾸지 말고 뒤에만 덧붙여요(이미 보낸 통계가 다른 교과로 보이게 돼요).
  //   번호 n → 학년 floor(n/6)+1 · 반 10+(n%6). 중·고·전공과는 3학년까지만 받으므로 0~17번(17 = 기타)만, 초등은 35번까지.
  var STAT_SUBJ = ['국어', '수학', '사회', '과학', '실과', '체육', '음악', '미술', '영어', '정보', '진로와 직업', '생활영어', '자립생활', '의사소통', '보건', '정보통신활용', '여가활용', '기타',
    '바른생활', '슬기로운생활', '즐거운생활', '직업준비', '재활', '창의적 체험활동', '도덕', '안전한 생활', '일상생활활동', '건강'];
  var OTHER = 17;
  // 외부인 둘러보기(js/tour.js) 자리: 초6-15(= 번호 35, 초등 교과 번호의 맨 끝). 교과 번호는 34번까지만 써요(35 → 기타).
  //   서버(Stats.gs)를 고치지 않고 받을 수 있는 「초6-1」 모양이고, 통계 화면에는 「외부인 둘러보기」로 보여요.
  var TOUR_CLS = '초6-15', TOUR_NAME = '외부인 둘러보기', TOUR_IDX = 35;

  function lsJson(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function lsPut(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function norm(s) { return String(s == null ? '' : s).replace(/^\s*(\[[^\]]*\]\s*)+/, '').replace(/\s+/g, ' ').trim(); }
  function nkey(s) { return norm(s).replace(/\s/g, ''); }
  function rec() { var r = lsJson(KEY); return r && typeof r === 'object' ? r : { v: 1 }; }
  function okSubj(s) {
    if (!s || !GRADES[s.course] || !norm(s.subject)) return null;
    var gs = (s.grades || []).map(Number).filter(function (g, i, a) { return GRADES[s.course].indexOf(g) >= 0 && a.indexOf(g) === i; }).sort(function (a, b) { return a - b; });
    if (!gs.length) return null;
    return { course: s.course, subject: norm(s.subject).slice(0, 12), grades: gs, nickname: norm(s.nickname).slice(0, 12) };
  }
  function rawClass() {
    var c = lsJson(CLS);
    return c && PFX[c.course] && +c.grade > 0 && +c.classNo > 0 ? { course: c.course, grade: +c.grade, classNo: +c.classNo, nickname: c.nickname || '' } : null;
  }
  // 담임 반: 시간표 모듈이 있으면 그 판단(상황판 '과정'과 맞는지)까지 따라요
  function homeroom() {
    try { var core = global.JMTT && JMTT.core; if (core && core.getClass) return core.getClass(); } catch (e) {}
    return rawClass();
  }
  function subject() { var r = rec(); return r.type === 'subject' ? okSubj(r.subj) : null; }
  function type() { if (subject()) return 'subject'; return homeroom() ? 'homeroom' : ''; }
  function dev() { try { return !!(global.JMAdminMode && JMAdminMode.on()); } catch (e) { return false; } }
  function devName() { try { return global.JMAdminMode && JMAdminMode.name() || ''; } catch (e) { return ''; } }

  function clsLabel(c) { return c ? (PFX[c.course] || '') + c.grade + '-' + c.classNo : ''; }
  function shortSubj(name, n) { name = norm(name); n = n || 6; return name.length > n ? name.slice(0, n - 1) + '…' : name; }
  /** 학년 묶음 글: 초5·6 · 초1~6 · 중1·3 */
  function gradesText(s) {
    if (!s || !s.grades || !s.grades.length) return '';
    var g = s.grades, run = g.length >= 3 && g[g.length - 1] - g[0] === g.length - 1;
    return (PFX[s.course] || '') + (run ? g[0] + '~' + g[g.length - 1] : g.join('·'));
  }
  function subjLabel(s, n) { return s ? shortSubj(s.subject, n) + ' · ' + gradesText(s) : ''; }
  /** 깃발·화면에 쓰는 짧은 이름 */
  function label() { var s = subject(); if (s) return subjLabel(s); return clsLabel(homeroom()); }
  /** 사용 기록·통계에 쓰는 사람이 읽는 이름(교과: 「교과 음악(초)」) — 서버로 보낼 때는 serverCls 로 바꿔요 */
  function statLabel() { var s = subject(); if (s) return '교과 ' + s.subject + '(' + PFX[s.course] + ')'; return clsLabel(homeroom()); }
  /** 메시지함 이름(서버 이름 20자까지) */
  function msgName() { var s = subject(); if (s) return ('교과 ' + s.subject).slice(0, 20); return clsLabel(homeroom()); }
  function msgKind() { return subject() ? 'staff' : 'class'; }
  function spoken() {
    var s = subject(); if (s) return s.subject + ' 교과 선생님';
    var c = homeroom(); return c ? (c.course === '전공과' ? '전공과 ' : c.course + ' ') + c.grade + '학년 ' + c.classNo + '반' : '';
  }

  // ───── 통계 반 이름 ↔ 서버 모양 ─────
  function statIndex(name) {
    var k = nkey(name), i;
    for (i = 0; i < STAT_SUBJ.length; i++) if (nkey(STAT_SUBJ[i]) === k) return i;
    return OTHER;
  }
  /** '교과 음악(초)' → '초2-10'(서버가 받는 모양). 담임 반 이름은 그대로 */
  function serverCls(lab) {
    var m = /^교과 (.+)\((초|중|고|전공)\)$/.exec(String(lab || ''));
    if (!m) return lab;
    var n = statIndex(m[1]); if ((m[2] !== '초' && n > OTHER) || n >= TOUR_IDX) n = OTHER;
    return m[2] + (Math.floor(n / 6) + 1) + '-' + (10 + n % 6);
  }
  /** 서버 반 이름 → 화면 이름('초2-10' → '교과 음악', 중·고·전공과는 '교과 음악·중') */
  function displayCls(c) {
    if (String(c || '') === TOUR_CLS) return TOUR_NAME;
    var m = /^(초|중|고|전공)([1-6])-(1[0-5])$/.exec(String(c || ''));
    if (!m) return c;
    var n = (+m[2] - 1) * 6 + (+m[3] - 10), nm = STAT_SUBJ[n];
    if (!nm) return c;
    return '교과 ' + nm + (m[1] === '초' ? '' : '·' + m[1]);
  }

  // ───── 저장 ─────
  function emitSoon() {
    if (emitSoon.t) return;
    emitSoon.t = setTimeout(function () { emitSoon.t = 0; try { global.dispatchEvent(new CustomEvent('jm-class-change', { detail: get() })); } catch (e) {} }, 0);
  }
  function setShared(course) {
    var v = SHARED_OF[course]; if (!v) return;
    var cur = null; try { cur = localStorage.getItem(SHARED); } catch (e) {}
    var same = cur === v || (cur === '초저' && v === '초등');
    if (same) return;
    if (global.Notices && Notices.setCourse) Notices.setCourse(v); else try { localStorage.setItem(SHARED, v); } catch (e) {}
  }
  /** 교과 선생님으로 저장: { course, subject, grades:[…], nickname } */
  function saveSubject(s) {
    var v = okSubj(s); if (!v) throw new Error('과정·교과·학년을 골라 주세요');
    var r = rec(), c = rawClass();
    if (c) r.homeroom = c;                // 담임 반은 기억해 두고(다시 담임으로 바꿀 때 기본값)
    r.v = 1; r.type = 'subject'; r.subj = v; r.at = Date.now();
    lsPut(KEY, r);
    if (c) lsPut(CLS, null);              // '우리 반'을 쓰는 곳(시간표·달력·학습지)은 반이 없는 것으로
    setShared(v.course);
    try { global.dispatchEvent(new CustomEvent('jm-tt-class', { detail: null })); } catch (e) {} // 시간표 모듈 쪽 듣는 곳(설정 줄·네온)도 같이
    emitSoon();
    return v;
  }
  /** 담임으로 저장했음을 적어요(반 저장은 시간표 모듈 saveClass 가 해요 — 그쪽도 이 칸을 고쳐요) */
  function markHomeroom() { var r = rec(); r.v = 1; r.type = 'homeroom'; r.at = Date.now(); lsPut(KEY, r); emitSoon(); }
  function savedSubject() { return okSubj(rec().subj); }   // 담임으로 바꿔도 남아 있는 교과 설정(다시 고를 때 기본값)
  function savedHomeroom() { return rawClass() || rec().homeroom || null; }

  function get() {
    var s = subject(), c = s ? null : homeroom();
    return { type: s ? 'subject' : (c ? 'homeroom' : ''), cls: c, subj: s, dev: dev(), devName: devName(), label: s ? subjLabel(s) : clsLabel(c) };
  }

  // ───── 한 이벤트로 모으기 ─────
  global.addEventListener('jm-tt-class', emitSoon);
  global.addEventListener('jm-admin-mode', emitSoon);
  global.addEventListener('storage', function (e) { if (!e.key || e.key === KEY || e.key === CLS || e.key === SHARED || e.key === ADM) emitSoon(); });

  global.JMClassUser = {
    get: get, type: type, dev: dev, homeroom: homeroom, subject: subject, isSubject: function () { return !!subject(); },
    label: label, subjLabel: subjLabel, gradesText: gradesText, clsLabel: clsLabel, statLabel: statLabel, msgName: msgName, msgKind: msgKind, spoken: spoken,
    serverCls: serverCls, displayCls: displayCls, TOUR_CLS: TOUR_CLS, TOUR_NAME: TOUR_NAME,
    saveSubject: saveSubject, markHomeroom: markHomeroom, savedSubject: savedSubject, savedHomeroom: savedHomeroom,
    DEFAULT_SUBJECTS: DEFAULT_SUBJECTS.slice(), GRADES: GRADES, PFX: PFX, COURSE_OF_PFX: COURSE_OF_PFX, KEY: KEY, EVENT: 'jm-class-change'
  };
})(window);
