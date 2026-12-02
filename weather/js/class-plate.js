/*
 * class-plate.js — 학교 정면 그림의 '반 명패'(깃발 자리) · 서울정문학교
 * ----------------------------------------------------------------------------
 * - 명패는 그림(img/classplate/*.png, 복도 반 표지판 모양: 흰 판 + 초록 띠)으로 보여 주고, 그림이 없으면 css/nameplate.css 글씨 명패로 대신해요.
 * - 반을 아직 안 정했으면: "우리 반을 입력해요" 안내 명패 → 누르면 '우리 반 고르기'(시간표 설정과 같은 화면)
 * - 반을 정했으면: 「전공1-1」 같은 반 명패 → 누르면 그 반의 학습지·활동 묶음 창(바로가기 + 반 바꾸기)
 * - 반 저장은 시간표/달력/학습지와 같은 기기 설정(localStorage 'jm-weather.tt.class')을 그대로 써요. 따로 저장하지 않아요.
 * - 쓰는 것: window.JMTT(timetable-board.js, 반 이름·고르기 화면) · window.JMBoard(창·소리·바로가기) · UsageLog(사용 기록, 창 열기는 자동)
 * - 관리자 모드(js/admin-mode.js, 이 기기가 선생님 기기)일 때만 깃발에 「엄지현」(크게)·반·「관리자」를 그려요. 꺼진 기기·학생 화면에는 이름도 표시도 없어요(DOM 에도 안 넣어요).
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

  var CODE = { '초등': 'e', '중학': 'm', '고등': 'h', '전공과': 'j' };
  function plateId(c) { return CODE[c.course] ? CODE[c.course] + c.grade + '-' + c.classNo : ''; }
  function plateFile(c, big) { var id = plateId(c); return id ? 'img/classplate/' + (big ? 'big/' : '') + id + '.png' : ''; }
  var HAND = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10"/><path d="M12 9.5a1.5 1.5 0 0 1 3 0V11"/><path d="M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-4.8-2.4L3.6 15a1.5 1.5 0 0 1 2.3-1.9L9 15.5"/></svg>';
  // 그림이 없거나 못 불러올 때 쓰는 글씨 명패(같은 모양: 흰 판 + 초록 띠, css/nameplate.css 의 .np)
  function htmlSet(c, lab) { return '<span class="cp-board"><span class="np np--fluid" data-len="' + lab.length + '"><span class="np__label">' + esc(lab) + '</span></span>' + (c.nickname ? '<span class="cp-nick">' + esc(c.nickname) + '</span>' : '') + '</span>'; }
  function htmlUnset() { return '<span class="cp-board"><span class="np np--fluid"><span class="cp-ask">우리 반을<br>입력해요</span><span class="cp-tap">' + HAND + '눌러요</span></span></span>'; }
  // 그림 명패(PNG)가 있으면 그림으로, 없거나 못 불러오면 글씨 명패로(폴백)
  function useImage(src, fallbackHtml, nick) {
    var key = src + '|' + (nick || '');
    if (btn.getAttribute('data-key') === key) return; // 같은 모양이면 다시 안 그려요(깜빡임 방지)
    btn.setAttribute('data-key', key);
    btn.innerHTML = '<span class="cp-board"><img class="cp-img" alt="" draggable="false" src="' + esc(src) + '">' + (nick ? '<span class="cp-nick">' + esc(nick) + '</span>' : '') + '</span>';
    var im = btn.querySelector('.cp-img');
    im.addEventListener('error', function () { btn.setAttribute('data-key', 'html'); btn.innerHTML = fallbackHtml; });
  }

  function render() {
    if (!btn || !TT()) return;
    var c = cls();
    btn.hidden = false;
    if (AM()) { renderAdmin(c); return; }
    if (btn.classList.contains('admin')) btn.setAttribute('data-key', ''); // 관리자 모드가 꺼졌을 때: 이름 그림을 지우고 처음 모양으로
    btn.className = 'cplate ' + (c ? 'set' : 'unset');
    if (c) {
      var lab = TT().formatClassLabel(c), f = plateFile(c);
      if (f) useImage(f, htmlSet(c, lab), c.nickname); else { btn.setAttribute('data-key', 'html'); btn.innerHTML = htmlSet(c, lab); }
      btn.setAttribute('aria-label', '우리 반 ' + TT().classSpoken(c) + ', 누르면 우리 반 학습지와 활동이 나와요');
    } else {
      useImage('img/classplate/unset.png', htmlUnset(), '');
      btn.setAttribute('aria-label', '우리 반을 입력해요, 누르면 반을 고르는 화면이 나와요');
    }
  }

  // ───── 관리자 모드 깃발: 같은 흰 판 + 초록 띠 글씨 명패(.np)에 이름을 크게, 반·관리자는 작게 ─────
  function AM() { return global.JMAdminMode && JMAdminMode.on() ? JMAdminMode : null; }
  function htmlAdmin(c, lab) {
    var nm = AM().name();
    return '<span class="cp-board"><span class="np np--fluid cp-adm" data-len="' + nm.length + '"><span class="cp-adm-name">' + esc(nm) + '</span>' +
      '<span class="cp-adm-sub">' + (lab ? '<span class="cp-adm-cls">' + esc(lab) + '</span>' : '') + '<span class="cp-adm-chip">관리자</span></span></span></span>';
  }
  function renderAdmin(c) {
    var lab = c ? TT().formatClassLabel(c) : '', key = 'admin|' + AM().name() + '|' + lab;
    btn.className = 'cplate set admin';
    if (btn.getAttribute('data-key') !== key) { btn.setAttribute('data-key', key); btn.innerHTML = htmlAdmin(c, lab); } // 값이 바뀔 때만 다시 그려요(깜빡임 방지)
    btn.setAttribute('aria-label', AM().name() + ' · 관리자' + (c ? ', 우리 반 ' + TT().classSpoken(c) : '') + ', 누르면 반 설정과 관리 화면이 나와요');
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
    var c = cls(), T = TT(), am = AM(); if ((!c && !am) || !T) return;
    var ck = c ? encodeURIComponent(T.classKey(c)) : '';
    var admTag = am ? '<span class="cpm-adm"><b>' + esc(am.name()) + '</b> · 관리자</span>' : '';
    var html = '<div class="m-head"><span class="m-title">' + (c ? '<span class="np-tag cpm-tag">' + esc(T.formatClassLabel(c)) + '</span> 우리 반 학습·활동' + (c.nickname ? ' <small class="cpm-nick">' + esc(c.nickname) + '</small>' : '') : '반 설정') + admTag + '</span><button type="button" class="m-x" data-close aria-label="닫기">' + X + '</button></div>' +
      (c ? '<p class="cpm-sub">누르면 우리 반에 맞게 열려요</p><div class="cpm-grid">' +
      GO.map(function (g) { return '<button type="button" class="cpm-btn cpm-' + g[0] + '" data-go="' + g[0] + '"><img src="' + esc(g[3]) + '" alt=""><span><b>' + g[1] + '</b><small>' + g[2] + '</small></span></button>'; }).join('') +
      '</div>' : '<p class="cpm-sub">아직 우리 반을 정하지 않았어요</p>') + '<div class="cpm-foot"><button type="button" class="cpm-change" data-go="change">' + (c ? '우리 반 바꾸기' : '우리 반 고르기') + '</button>' + (c && plateFile(c) ? '<a class="cpm-save" data-go="save" href="' + esc(plateFile(c, true)) + '" download="명패_' + esc(T.formatClassLabel(c)) + '.png">명패 이미지 저장</a>' : '') + (am ? '<div class="cpm-admrow"><button type="button" class="cpm-admopen" data-go="admin">관리 화면 열기</button><button type="button" class="cpm-admoff" data-go="admoff">관리자 모드 끄기</button><p class="cpm-admnote">이 기기에만 저장돼요 · 관리 화면은 비밀번호 없이 열려요</p></div>' : '') + '</div>';
    B().openModal(html, { name: 'classplate', cls: 'cpm-box', width: 1240, label: '우리 반 학습과 활동' });
    var box = document.getElementById('modalBox');
    box.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.go; log('cp_' + k); if (B().chime) B().chime();
        if (k === 'save') return; // 링크 자체가 내려받아요
        if (k === 'admin') { if (B().closeModal) B().closeModal(); if (global.NoticeAdmin) NoticeAdmin.open({}); return; }
        if (k === 'admoff') { if (global.JMAdminMode) JMAdminMode.off(); if (B().closeModal) B().closeModal(); box.innerHTML = ''; render(); return; } // 닫은 창 안의 이름도 지워요
        if (k === 'change') { global.JMTT.openSetup({ then: openClass }); return; }
        if (k === 'ttact') { location.href = '../timetable/?from=board&activity=1&cls=' + ck; return; }
        B().feature(k);
      });
    });
    if (B().sayOn && B().sayOn() && B().speak) setTimeout(function () { B().speak(T.classSpoken(c) + ' 학습과 활동이에요.'); }, 500);
  }

  function onTap() {
    log('class_plate');
    if (B().chime) B().chime();
    if (!cls() && !AM()) { if (global.JMTT) global.JMTT.openSetup({ then: openClass }); return; }
    openClass();
  }

  function build() {
    if (built) return; built = true;
    var layer = document.getElementById('sceneLayer'); if (!layer) return;
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'classPlate'; btn.hidden = true;
    layer.appendChild(btn);
    btn.addEventListener('click', onTap);
    global.addEventListener('jm-tt-class', function () { render(); });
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
