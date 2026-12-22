/*
 * class-plate.js — 학교 정면 그림의 '반 명패'(깃발 자리) · 서울정문학교
 * ----------------------------------------------------------------------------
 * - 명패는 그림(img/classplate/*.png, 복도 반 표지판 모양: 흰 판 + 초록 띠)으로 보여 주고, 그림이 없으면 css/nameplate.css 글씨 명패로 대신해요.
 * - 반을 아직 안 정했으면: "우리 반을 입력해요" 안내 명패 → 누르면 '우리 반 고르기'(시간표 설정과 같은 화면)
 * - 반을 정했으면: 「전공1-1」 같은 반 명패 → 누르면 그 반의 학습지·활동 묶음 창(바로가기 + 반 바꾸기)
 * - 반 저장은 시간표/달력/학습지와 같은 기기 설정(localStorage 'jm-weather.tt.class')을 그대로 써요. 따로 저장하지 않아요.
 * - 쓰는 것: window.JMTT(timetable-board.js, 반 이름·고르기 화면) · window.JMBoard(창·소리·바로가기) · UsageLog(사용 기록, 창 열기는 자동)
 * - 관리자 모드(js/admin-mode.js, 이 기기가 선생님 기기)일 때만 깃발에 「관리자」(크게)·반·「개발자」를 그려요. 꺼진 기기·학생 화면에는 이름도 표시도 없어요(DOM 에도 안 넣어요).
 * - 교과 선생님(js/class-user.js)으로 저장한 기기: 같은 명패 모양에 교과(크게)·학년 칩(「음악 · 초5·6」), 아래에 교과 선생님 별명.
 * - 반·사용자가 바뀌면 'jm-class-change' 한 이벤트로 바로 다시 그려요(새로고침 필요 없음).
 * - 둘러보기 모드(?tour=1): 깃발에 「둘러보기」(크게) + 지금 고른 반 칩(처음은 「예시 초6-1」). 반을 바꿔 봐도 저장되지 않아요.
 * 점검용: ?plate=unset(안내 명패만 미리 보기) — 저장된 반은 건드리지 않아요.
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var FORCE_UNSET = Q.get('plate') === 'unset';
  var btn = null, built = false;
  var X = '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function TT() { return global.JMTT && global.JMTT.core; }
  function B() { return global.JMBoard || {}; }
  function cls() { if (FORCE_UNSET) return null; try { return TT() ? TT().getClass() : null; } catch (e) { return null; } }
  function log(d) { try { if (global.UsageLog) UsageLog.log('btn', d); } catch (e) {} }
  function CU() { return global.JMClassUser || null; }
  function subj() { if (FORCE_UNSET) return null; try { return CU() ? CU().subject() : null; } catch (e) { return null; } }
  function room() { if (FORCE_UNSET) return null; try { return global.JMFlag ? global.JMFlag.room() : null; } catch (e) { return null; } } // 통합교육실 깃발(js/flag-unset.js · 학교 프로필에 specialClass 가 있는 학교만, 없으면 늘 null)
  function leaveBtn() { return global.JMFlag && global.JMFlag.hasSetting() ? '<button type="button" class="cpm-leave" data-go="leave">반에서 나가기</button>' : ''; }
  function changeClass() { if (global.JMFlag && global.JMFlag.pickRoom(function () { global.JMTT.openSetup({ then: openClass }); })) return; global.JMTT.openSetup({ then: openClass }); }

  var CODE = { '초등': 'e', '중학': 'm', '고등': 'h', '전공과': 'j' };
  function plateId(c) { return CODE[c.course] ? CODE[c.course] + c.grade + '-' + c.classNo : ''; }
  function plateFile(c, big) { var id = plateId(c); return id ? 'img/classplate/' + (big ? 'big/' : '') + id + '.png' : ''; }
  var HAND = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10"/><path d="M12 9.5a1.5 1.5 0 0 1 3 0V11"/><path d="M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-4.8-2.4L3.6 15a1.5 1.5 0 0 1 2.3-1.9L9 15.5"/></svg>';
  // 그림이 없거나 못 불러올 때 쓰는 글씨 명패(같은 모양: 흰 판 + 초록 띠, css/nameplate.css 의 .np)
  function htmlSet(c, lab) { return '<span class="cp-board"><span class="np np--fluid" data-len="' + lab.length + '"><span class="np__label">' + esc(lab) + '</span></span>' + (c.nickname ? '<span class="cp-nick">' + esc(c.nickname) + '</span>' : '') + '</span>'; }
  function htmlUnset() { return '<span class="cp-board"><span class="np np--fluid"><span class="cp-ask">우리 반을<br>입력해요</span><span class="cp-tap">눌러요</span></span></span>'; }
  // 그림 명패(PNG)가 있으면 그림으로, 없거나 못 불러오면 글씨 명패로(폴백)
  function useImage(src, fallbackHtml, nick) {
    var key = src + '|' + (nick || '');
    if (btn.getAttribute('data-key') === key) return; // 같은 모양이면 다시 안 그려요(깜빡임 방지)
    btn.setAttribute('data-key', key);
    btn.innerHTML = '<span class="cp-board"><img class="cp-img" alt="" draggable="false" src="' + esc(src) + '">' + (nick ? '<span class="cp-nick">' + esc(nick) + '</span>' : '') +
      (/classplate\/unset\.png/.test(src) ? '<span class="cp-tap cp-tap-over" aria-hidden="true">눌러요</span>' : '') + '</span>';   // 그림에 박힌 옛 「눌러요」 위에 한 가지 모양 알약(css/tap-hint.css)을 덮어요
    var im = btn.querySelector('.cp-img');
    im.addEventListener('error', function () { btn.setAttribute('data-key', 'html'); btn.innerHTML = fallbackHtml; });
  }

  function render() {
    if (!btn || !TT()) return;
    var c = cls();
    btn.hidden = false;
    if (TOUR()) { renderTour(c); return; }
    if (AM()) { renderAdmin(c); return; }
    if (btn.classList.contains('admin')) btn.setAttribute('data-key', ''); // 관리자 모드가 꺼졌을 때: 이름 그림을 지우고 처음 모양으로
    var s = c ? null : subj(), rm = c || s ? null : room();
    btn.className = 'cplate ' + (c || s || rm ? 'set' : 'unset') + (s ? ' subj' : '');
    if (s) { renderSubj(s); return; }
    if (rm) { if (btn.getAttribute('data-key') !== 'room|' + rm) { btn.setAttribute('data-key', 'room|' + rm); btn.innerHTML = global.JMFlag.plateHtml(rm); } btn.setAttribute('aria-label', rm + ', 누르면 우리 교실 창이 나와요'); return; }
    if (c) {
      var lab = TT().formatClassLabel(c), f = plateFile(c);
      if (f) useImage(f, htmlSet(c, lab), c.nickname); else { btn.setAttribute('data-key', 'html'); btn.innerHTML = htmlSet(c, lab); }
      btn.setAttribute('aria-label', '우리 반 ' + TT().classSpoken(c) + ', 누르면 우리 반 학습지와 활동이 나와요');
    } else {
      useImage('img/classplate/unset.png', htmlUnset(), '');
      btn.setAttribute('aria-label', '우리 반을 입력해요, 누르면 반을 고르는 화면이 나와요');
    }
  }

  // ───── 교과 선생님 깃발: 흰 판 + 초록 띠 글씨 명패에 교과(크게) + 학년 칩(작게), 별명은 아래 ─────
  function renderSubj(s) {
    var nm = s.subject.length > 6 ? s.subject.slice(0, 5) + '…' : s.subject, gt = CU().gradesText(s), key = 'subj|' + nm + '|' + gt + '|' + (s.nickname || '');
    if (btn.getAttribute('data-key') !== key) {
      btn.setAttribute('data-key', key);
      btn.innerHTML = '<span class="cp-board"><span class="np np--fluid cp-adm cp-subj' + (s.nickname ? ' nick' : '') + '"><span class="cp-adm-name" data-n="' + nm.length + '">' + esc(nm) + '</span><span class="cp-adm-sub"><span class="cp-adm-chip cp-subj-chip">' + esc(gt) + '</span></span></span>' + (s.nickname ? '<span class="cp-nick">' + esc(s.nickname) + '</span>' : '') + '</span>';
    }
    btn.setAttribute('aria-label', s.subject + ' 교과 선생님 ' + gt + ', 누르면 오늘 내 수업과 활동이 나와요');
  }

  // ───── 관리자 모드 깃발: 같은 흰 판 + 초록 띠 글씨 명패(.np)에 이름을 크게, 관리자 칩은 작게(반 글씨 없음) ─────
  function AM() { return global.JMAdminMode && JMAdminMode.on() ? JMAdminMode : null; }
  function htmlAdmin(c, lab) {
    var nm = AM().name();
    return '<span class="cp-board"><span class="np np--fluid cp-adm" data-len="' + nm.length + '"><span class="cp-adm-name">' + esc(nm) + '</span>' +
      '<span class="cp-adm-sub"><span class="cp-adm-chip">개발자</span></span></span></span>'; // 관리자 깃발에는 반 글씨를 넣지 않아요(반은 반 창 안에서만)
  }
  function renderAdmin(c) {
    var lab = c ? TT().formatClassLabel(c) : '', key = 'admin|' + AM().name(); // 반은 깃발에 안 그리니 키에도 넣지 않아요
    btn.className = 'cplate set admin';
    if (btn.getAttribute('data-key') !== key) { btn.setAttribute('data-key', key); btn.innerHTML = htmlAdmin(c, lab); } // 값이 바뀔 때만 다시 그려요(깜빡임 방지)
    btn.setAttribute('aria-label', AM().name() + ' · 개발자' + (c ? ', 우리 반 ' + TT().classSpoken(c) : '') + ', 누르면 반 설정과 관리 화면이 나와요');
  }
  // ───── 둘러보기 모드(js/tour-guard.js): 깃발에 「둘러보기」(크게) + 지금 고른 반·교과 칩(처음은 「예시 초6-1」) ─────
  function TOUR() { return !!(global.JMTour && JMTour.on); }
  function renderTour(c) {
    var s = c ? null : subj(), chip = c ? '예시 ' + TT().formatClassLabel(c) : s ? CU().subjLabel(s) : '반 고르기', key = 'tour|' + chip;
    btn.className = 'cplate set admin tour' + (s ? ' subj' : '');
    if (btn.getAttribute('data-key') !== key) {
      btn.setAttribute('data-key', key);
      btn.innerHTML = '<span class="cp-board"><span class="np np--fluid cp-adm cp-tour"><span class="cp-adm-name">둘러보기</span><span class="cp-adm-sub"><span class="cp-adm-chip">' + esc(chip) + '</span></span></span></span>';
    }
    btn.setAttribute('aria-label', '둘러보기 · ' + chip + ', 누르면 ' + (c ? '반 학습지와 활동' : s ? '오늘 내 수업과 활동' : '반을 고르는 화면') + '이 나와요');
  }
  function tod() { var e = global.JM_ENV; btn && btn.setAttribute('data-tod', (e && e.tod) || 'day'); }

  var GO = [
    ['calendar', '오늘의 달력', '활동 · 달력 학습지 · PPT', 'bar/icons/btn_calendar.png'],
    ['timetable', '오늘의 시간표', '우리 반 오늘 시간표', 'bar/icons/btn_timetable.png'],
    ['ttact', '시간표 활동', '시간표 보며 해 봐요', 'bar/icons/btn_timetable.png'],
    ['dust', '오늘 공기', '미세먼지 · 학습지 · 영상', 'bar/icons/btn_dust.png'],
    ['outfit', '오늘 옷차림', '옷 입혀 보기 · 학습지', 'bar/icons/btn_outfit.png'],
    ['daily', '하루 일과', '일과표 · 학습지', 'bar/icons/btn_daily.png']
  ];
  function openClass() {
    var c = cls(), T = TT(), am = AM(), s = c ? null : subj(); if ((!c && !am && !s) || !T) return;
    if (s) { openSubj(s, am); return; }
    var ck = c ? encodeURIComponent(T.classKey(c)) : '';
    var admTag = am ? '<span class="cpm-adm"><b>' + esc(am.name()) + '</b> · 개발자</span>' : '';
    var html = '<div class="m-head"><span class="m-title">' + (c ? '<span class="np-tag cpm-tag">' + esc(T.formatClassLabel(c)) + '</span> 우리 반 학습·활동' + (c.nickname ? ' <small class="cpm-nick">' + esc(c.nickname) + '</small>' : '') : '반 설정') + admTag + '</span><button type="button" class="m-x" data-close aria-label="닫기">' + X + '</button></div>' +
      (c ? '<p class="cpm-sub">누르면 우리 반에 맞게 열려요</p><div class="cpm-grid">' +
      GO.map(function (g) { return '<button type="button" class="cpm-btn cpm-' + g[0] + '" data-go="' + g[0] + '"><img src="' + esc(g[3]) + '" alt=""><span><b>' + g[1] + '</b><small>' + g[2] + '</small></span></button>'; }).join('') +
      '</div>' : '<p class="cpm-sub">아직 우리 반을 정하지 않았어요</p>') + '<div class="cpm-foot"><button type="button" class="cpm-change" data-go="change">' + (c ? '우리 반·사용자 바꾸기' : '우리 반·사용자 고르기') + '</button>' + (c && plateFile(c) ? '<a class="cpm-save" data-go="save" href="' + esc(plateFile(c, true)) + '" download="명패_' + esc(T.formatClassLabel(c)) + '.png">명패 이미지 저장</a>' : '') + (am ? '<div class="cpm-admrow"><button type="button" class="cpm-admopen" data-go="admin">관리 화면 열기</button><button type="button" class="cpm-admoff" data-go="admoff">관리자 모드 끄기</button><p class="cpm-admnote">이 기기에만 저장돼요 · 관리 화면은 비밀번호 없이 열려요</p></div>' : '') + (c ? leaveBtn() : '') + '</div>';
    B().openModal(html, { name: 'classplate', cls: 'cpm-box', width: 1240, label: '우리 반 학습과 활동' });
    var box = document.getElementById('modalBox');
    box.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.go; log('cp_' + k); if (B().chime) B().chime();
        if (k === 'save') return; // 링크 자체가 내려받아요
        if (k === 'admin') { if (B().closeModal) B().closeModal(); if (global.NoticeAdmin) NoticeAdmin.open({}); return; }
        if (k === 'admoff') { if (global.JMAdminMode) JMAdminMode.off(); if (B().closeModal) B().closeModal(); box.innerHTML = ''; render(); return; } // 닫은 창 안의 이름도 지워요
        if (k === 'change') { changeClass(); return; }
        if (k === 'leave') { if (global.JMFlag) JMFlag.confirmLeave(); return; }
        if (k === 'mine') { if (global.JMTT && JMTT.openMyLessons) JMTT.openMyLessons(); return; }
        if (k === 'ttact') { location.href = (window.JMSchool ? JMSchool.url('../timetable/?from=board&activity=1&cls=' + ck) : '../timetable/?from=board&activity=1&cls=' + ck); return; }
        B().feature(k);
      });
    });
    if (c && B().sayOn && B().sayOn() && B().speak) setTimeout(function () { B().speak(T.classSpoken(c) + ' 학습과 활동이에요.'); }, 500);
  }
  // 교과 선생님 창: 오늘 내 수업 + 반 없이 쓰는 학습·활동 + 우리 반·사용자 바꾸기
  function openSubj(s, am) {
    var lab = CU().subjLabel(s, 10);
    var admTag = am ? '<span class="cpm-adm"><b>' + esc(am.name()) + '</b> · 개발자</span>' : '';
    var go = [['mine', '오늘 내 수업', esc(CU().gradesText(s)) + ' 반 시간표에서 ' + esc(s.subject) + ' 찾기', 'bar/icons/btn_timetable.png']].concat(GO.filter(function (g) { return g[0] !== 'timetable' && g[0] !== 'ttact'; }));
    var html = '<div class="m-head"><span class="m-title"><span class="np-tag cpm-tag">' + esc(lab) + '</span> 교과 선생님' + (s.nickname ? ' <small class="cpm-nick">' + esc(s.nickname) + '</small>' : '') + admTag + '</span><button type="button" class="m-x" data-close aria-label="닫기">' + X + '</button></div>' +
      '<p class="cpm-sub">누르면 바로 열려요</p><div class="cpm-grid">' +
      go.map(function (g) { return '<button type="button" class="cpm-btn cpm-' + g[0] + '" data-go="' + g[0] + '"><img src="' + esc(g[3]) + '" alt=""><span><b>' + g[1] + '</b><small>' + g[2] + '</small></span></button>'; }).join('') +
      '</div><div class="cpm-foot"><button type="button" class="cpm-change" data-go="change">우리 반·사용자 바꾸기</button>' + (am ? '<div class="cpm-admrow"><button type="button" class="cpm-admopen" data-go="admin">관리 화면 열기</button><button type="button" class="cpm-admoff" data-go="admoff">관리자 모드 끄기</button><p class="cpm-admnote">이 기기에만 저장돼요 · 관리 화면은 비밀번호 없이 열려요</p></div>' : '') + leaveBtn() + '</div>';
    B().openModal(html, { name: 'classplate', cls: 'cpm-box', width: 1240, label: '교과 선생님 학습과 활동' });
    var box = document.getElementById('modalBox');
    box.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.go; log('cp_' + k); if (B().chime) B().chime();
        if (k === 'admin') { if (B().closeModal) B().closeModal(); if (global.NoticeAdmin) NoticeAdmin.open({}); return; }
        if (k === 'admoff') { if (global.JMAdminMode) JMAdminMode.off(); if (B().closeModal) B().closeModal(); box.innerHTML = ''; render(); return; }
        if (k === 'change') { changeClass(); return; }
        if (k === 'leave') { if (global.JMFlag) JMFlag.confirmLeave(); return; }
        if (k === 'mine') { if (global.JMTT && JMTT.openMyLessons) JMTT.openMyLessons(); return; }
        B().feature(k);
      });
    });
    if (B().sayOn && B().sayOn() && B().speak) setTimeout(function () { B().speak(s.subject + ' 교과 선생님 화면이에요.'); }, 500);
  }

  function onTap() {
    log('class_plate');
    if (B().chime) B().chime();
    if (room()) { global.JMFlag.openRoom(); return; }
    if (!cls() && !AM() && !subj()) { if (global.JMFlag && global.JMFlag.pickRoom(function () { global.JMTT.openSetup({ then: openClass }); })) return; if (global.JMTT) global.JMTT.openSetup({ then: openClass }); return; }
    openClass();
  }

  function build() {
    if (built) return; built = true;
    var layer = document.getElementById('sceneLayer'); if (!layer) return;
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'classPlate'; btn.hidden = true;
    layer.appendChild(btn);
    btn.addEventListener('click', onTap);
    global.addEventListener('jm-tt-class', function () { render(); });
    global.addEventListener('jm-class-change', function () { render(); }); // 담임·교과·개발자 어느 쪽이 바뀌어도 한 이벤트로
    global.addEventListener('jm-admin-mode', function () {
      render();
      if (!AM()) { var mb = document.getElementById('modalBox'); if (mb && mb.querySelector('.cpm-adm')) { if (B().closeModal) B().closeModal(); mb.innerHTML = ''; } } // 꺼지면 열려 있거나 닫힌 반 창에 남은 이름도 지워요
    });
    global.addEventListener('jm-env', tod); tod();
  }
  function init() {
    build();
    var n = 0, t = setInterval(function () { if (TT() || ++n > 100) { clearInterval(t); render(); tod(); } }, 150); // 시간표 모듈이 준비되면 그려요
    setInterval(render, 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  global.JMClassPlate = { render: render, open: onTap };
})(window);
