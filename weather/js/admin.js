/*
 * admin.js — '정문 소식' 관리자 화면 (선생님용, 숨은 입구)
 * ------------------------------------------------------------
 * 여는 법: 네온 간판(날짜·계절·시각)을 3초 동안 꾹 누르기 → 관리자 비밀번호
 * - 안내 목록 보기·거르기, 추가·고치기·지우기, 주간/일일 안내 빠른 추가, 월간 계획 붙여넣기(미리 보기 뒤 저장)
 * - 저장은 학교 구글 시트에 붙은 Apps Script 웹 앱(doPost)으로 보내요. 비밀번호는 저장하지 않아요(창을 닫으면 잊음).
 * - 구글 시트 주소는 웹 앱이 알려 줘요(저장소에 적지 않음).
 */
(function (global) {
  'use strict';
  var NV = global.Notices;
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var COURSES = ['전체', '초등', '초저', '중학', '고등', '전공'];
  var KINDS = ['월간', '주간', '일일', '공휴일'];
  var TARGETS = [['student', '학생'], ['teacher', '교사'], ['both', '모두']];
  var TNAME = { student: '학생', teacher: '교사', both: '모두' };
  var IDLE_MS = 10 * 60000; // 10분 동안 손대지 않으면 닫고 비밀번호를 잊어요

  var A = { el: null, pin: '', items: [], sheetUrl: '', edit: null, drafts: [], tab: 'form', idle: 0, onChange: null };

  function $(sel) { return A.el.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(A.el.querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function iso(s) { return s && s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8) : ''; }
  function unIso(s) { return String(s || '').replace(/-/g, ''); }
  function pd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function md(s) { if (!s) return ''; var d = pd(s); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; }
  function opts(list, sel) { return list.map(function (o) { var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
  function today() { return new Date(); }

  /* ───────── 월간 계획 붙여넣기: 날짜 + * 항목 → 초안 ───────── */
  // 예) "12월 3일(수) * 체육대회 * 학부모 상담", "12.22~12.24 * 겨울 방학식", "5 금 * 교직원 회의", 날짜 없는 줄은 바로 위 날짜에 붙어요
  //     항목 앞에 [교사]·(교) → 교사 대상, [학생]·(학) → 학생, [모두]·[공통] → 모두
  var RE_DATE = [
    { re: /^(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})\s*[.일]?/, f: function (m) { return [+m[1], +m[2], +m[3]]; } },
    { re: /^(\d{1,2})\s*월\s*(\d{1,2})\s*일?/, f: function (m) { return [0, +m[1], +m[2]]; } },
    { re: /^(\d{1,2})\s*[.\/]\s*(\d{1,2})\.?(?!\d)/, f: function (m) { return [0, +m[1], +m[2]]; } },
    { re: /^(\d{1,2})\s*일/, f: function (m) { return [0, 0, +m[1]]; } },
    { re: /^(\d{1,2})(?=[\s(\[]|$)/, f: function (m) { return [0, 0, +m[1]]; } }
  ];
  function takeDate(s) {
    for (var i = 0; i < RE_DATE.length; i++) { var m = RE_DATE[i].re.exec(s); if (m) return { v: RE_DATE[i].f(m), rest: s.slice(m[0].length) }; }
    return null;
  }
  function mkDate(v, y, mo) {
    var yy = v[0] || y, mm = v[1] || mo, dd = v[2];
    if (!v[0] && v[1] && mo - v[1] > 6) yy = y + 1;       // 12월 계획 안의 1월 → 다음 해
    if (!v[0] && v[1] && v[1] - mo > 6) yy = y - 1;
    var d = new Date(yy, mm - 1, dd);
    return d.getFullYear() === yy && d.getMonth() === mm - 1 && d.getDate() === dd ? ymd(d) : '';
  }
  function parsePlan(text, year, month, defTarget, defCourse) {
    var out = [], cur = null, curEnd = null;
    String(text || '').replace(/\r/g, '').split('\n').forEach(function (raw) {
      var line = raw.replace(/[ 　]/g, ' ').replace(/\t/g, ' ').trim();
      if (!line) return;
      var dt = takeDate(line), rest = line;
      if (dt) {
        var s = mkDate(dt.v, year, month);
        if (s) {
          cur = s; curEnd = s; rest = dt.rest;
          var r = /^\s*[~∼\-–]\s*/.exec(rest);
          if (r) {
            var e2 = takeDate(rest.slice(r[0].length));
            if (e2) { var e = mkDate([e2.v[0] || dt.v[0], e2.v[1] || dt.v[1] || 0, e2.v[2]], year, month); if (e && e >= s) { curEnd = e; rest = e2.rest; } }
          }
          rest = rest.replace(/^\s*[.)]?\s*[(\[]?\s*[월화수목금토일](요일)?\s*[)\]]?\.?/, '');
        }
      }
      if (!cur) return;
      var parts = rest.split(/\s*[*•●○◦▪■◆※]\s*/).map(function (x) { return x.trim(); }).filter(Boolean);
      parts.forEach(function (p) {
        var target = defTarget || 'teacher', m; // 기본은 교사(학생 화면에 실수로 새지 않게)
        if ((m = /^[\[(]\s*(교사|교|교직원)\s*[\])]\s*/.exec(p))) { target = 'teacher'; p = p.slice(m[0].length); }
        else if ((m = /^[\[(]\s*(학생|학)\s*[\])]\s*/.exec(p))) { target = 'student'; p = p.slice(m[0].length); }
        else if ((m = /^[\[(]\s*(모두|공통|전체)\s*[\])]\s*/.exec(p))) { target = 'both'; p = p.slice(m[0].length); }
        p = p.replace(/^[-–]\s*/, '').trim();
        if (!p || p.length < 2) return;
        var place = (/\(([^()]{2,40})\)\s*$/.exec(p) || [])[1] || '';
        out.push({ start: cur, end: curEnd, title: p.slice(0, 100), target: target, course: defCourse || '전체', kind: '월간', place: place, pick: true });
      });
    });
    return out;
  }

  /* ───────── 화면 만들기 ───────── */
  function build() {
    var d = document.createElement('div');
    d.id = 'adm'; d.className = 'adm'; d.hidden = true;
    d.innerHTML =
      '<div class="adm-back"></div>' +
      '<div class="adm-box" role="dialog" aria-modal="true" aria-label="정문 소식 관리">' +
      '<div class="adm-head"><b class="adm-title">정문 소식 관리</b><span class="adm-sub" id="admSub"></span>' +
      '<a id="admSheet" class="adm-link" target="_blank" rel="noopener" hidden>구글 시트에서 직접 편집 ↗</a>' +
      '<button type="button" id="admReload" class="adm-btn ghost" hidden>새로 고침</button>' +
      '<button type="button" id="admClose" class="adm-btn ghost" aria-label="관리자 화면 닫기">닫기 ✕</button></div>' +
      // 1) 로그인
      '<form id="admLogin" class="adm-login" autocomplete="off">' +
      '<p class="adm-note">선생님용 화면이에요. 관리자 비밀번호를 넣어 주세요. 비밀번호는 이 기기에 저장하지 않아요.</p>' +
      '<label class="adm-f wide"><span>소식 웹 앱 주소 (…/exec)</span><input id="admUrl" type="url" placeholder="https://script.google.com/macros/s/…/exec" spellcheck="false"></label>' +
      '<label class="adm-f"><span>관리자 비밀번호</span><input id="admPin" type="password" inputmode="numeric" maxlength="12" autocomplete="off"></label>' +
      '<button type="submit" class="adm-btn main">들어가기</button>' +
      '<p id="admLoginMsg" class="adm-msg" role="status"></p>' +
      '<p class="adm-note small">웹 앱 주소는 이 기기에만 저장돼요(공개 저장소에는 올라가지 않아요). 만드는 법: 시트의 「사용법」 탭 또는 DEPLOY.md</p>' +
      '</form>' +
      // 2) 관리 화면
      '<div id="admMain" class="adm-main" hidden>' +
      '<section class="adm-list">' +
      '<div class="adm-filters">' +
      '<select id="fWhen" aria-label="기간"><option value="up">다가오는 안내</option><option value="all">지난 안내 포함</option></select>' +
      '<select id="fTarget" aria-label="대상"><option value="">대상 전체</option>' + opts(TARGETS) + '</select>' +
      '<select id="fKind" aria-label="종류"><option value="">종류 전체</option>' + opts(KINDS) + '</select>' +
      '<select id="fCourse" aria-label="과정"><option value="">과정 전체</option>' + opts(COURSES) + '</select>' +
      '<input id="fText" type="search" placeholder="찾기" aria-label="찾기">' +
      '</div>' +
      '<div id="admRows" class="adm-rows" role="list"></div>' +
      '<p id="admCount" class="adm-count"></p>' +
      '</section>' +
      '<section class="adm-side">' +
      '<div class="adm-tabs" role="tablist">' +
      '<button type="button" class="adm-tab on" data-tab="form" role="tab">안내 입력</button>' +
      '<button type="button" class="adm-tab" data-tab="paste" role="tab">월간 계획 붙여넣기</button>' +
      '<button type="button" class="adm-tab" data-tab="conf" role="tab">화면 설정</button></div>' +
      // 2-1) 입력
      '<form id="admForm" class="adm-pane" data-pane="form" autocomplete="off">' +
      '<div class="adm-quick"><button type="button" id="qWeek" class="adm-btn soft">주간 안내 추가</button><button type="button" id="qDay" class="adm-btn soft">일일 안내 추가</button><button type="button" id="qNew" class="adm-btn soft">새로 쓰기</button></div>' +
      '<p id="admFormTitle" class="adm-ftitle">새 안내</p>' +
      '<div class="adm-grid">' +
      '<label class="adm-f"><span>시작일</span><input name="start" type="date" required></label>' +
      '<label class="adm-f"><span>종료일</span><input name="end" type="date"></label>' +
      '<label class="adm-f"><span>대상</span><select name="target">' + opts(TARGETS, 'student') + '</select></label>' +
      '<label class="adm-f"><span>과정</span><select name="course">' + opts(COURSES, '전체') + '</select></label>' +
      '<label class="adm-f"><span>종류</span><select name="kind">' + opts(KINDS, '월간') + '</select></label>' +
      '<label class="adm-f chk"><input name="show" type="checkbox" checked><span>전광판에 표시</span></label>' +
      '<label class="adm-f wide"><span>제목</span><input name="title" maxlength="100"></label>' +
      '<label class="adm-f wide"><span>학생문구 <i>학생 화면에 흐르는 말(쉬운 말로)</i></span><input name="student" maxlength="300"></label>' +
      '<label class="adm-f wide"><span>교사문구 <i>교사용 보기에만 나와요</i></span><input name="teacher" maxlength="300"></label>' +
      '<label class="adm-f"><span>장소·시간</span><input name="place" maxlength="100"></label>' +
      '<label class="adm-f"><span>담당부서</span><input name="dept" maxlength="30"></label>' +
      '</div>' +
      '<div class="adm-actions"><button type="submit" class="adm-btn main" id="admSave">저장</button><button type="button" class="adm-btn danger" id="admDel" hidden>지우기</button><span id="admFormMsg" class="adm-msg" role="status"></span></div>' +
      '</form>' +
      // 2-2) 붙여넣기
      '<div class="adm-pane" data-pane="paste" hidden>' +
      '<div class="adm-grid four">' +
      '<label class="adm-f"><span>연도</span><input id="pYear" type="number" min="2020" max="2100"></label>' +
      '<label class="adm-f"><span>월</span><input id="pMonth" type="number" min="1" max="12"></label>' +
      '<label class="adm-f"><span>기본 대상 <i>(학생에게 보일 것만 「학생」)</i></span><select id="pTarget">' + opts(TARGETS, 'teacher') + '</select></label>' +
      '<label class="adm-f"><span>기본 과정</span><select id="pCourse">' + opts(COURSES, '전체') + '</select></label>' +
      '</div>' +
      '<textarea id="pText" class="adm-paste" spellcheck="false" placeholder="월간 교육행사 계획을 붙여 넣으세요. 예)\n3일(수) * 중학 현장체험학습 * [교사] 교직원 회의\n12.22~12.24 * 겨울방학식 준비\n24 * 겨울방학식 (2교시, 강당)"></textarea>' +
      '<div class="adm-actions"><button type="button" id="pParse" class="adm-btn soft">줄 나누기(미리 보기)</button><button type="button" id="pSave" class="adm-btn main" disabled>고른 것 저장</button><span id="pMsg" class="adm-msg" role="status"></span></div>' +
      '<div id="pDrafts" class="adm-drafts"></div>' +
      '</div>' +
      // 2-3) 화면 설정
      '<div class="adm-pane" data-pane="conf" hidden>' +
      '<label class="adm-f wide"><span>소식 웹 앱 주소 (이 기기에 저장)</span><input id="cUrl" type="url" spellcheck="false"></label>' +
      '<label class="adm-f"><span>전광판에 보일 소식 개수(날짜 줄 빼고)</span><input id="cMax" type="number" min="1" max="12"></label>' +
      '<div class="adm-actions"><button type="button" id="cSave" class="adm-btn main">저장</button><button type="button" id="cForget" class="adm-btn danger">이 기기에서 주소 지우기</button><span id="cMsg" class="adm-msg" role="status"></span></div>' +
      '<p class="adm-note small">교실 기기의 「학생용/교사용」, 「과정」은 오른쪽 위 스피커(설정) 메뉴에서 바꿔요. 시트를 직접 고치면 5분 안에 반영되고, 전광판은 30분마다 새로 받아요.</p>' +
      '</div>' +
      '</section></div>' +
      '</div>';
    (document.getElementById('ui') || document.body).appendChild(d);
    A.el = d;
    wire();
  }

  function wire() {
    $('.adm-back').addEventListener('click', function () {});
    $('#admClose').addEventListener('click', close);
    $('#admReload').addEventListener('click', function () { refresh(); });
    A.el.addEventListener('pointerdown', poke, true);
    A.el.addEventListener('keydown', function (e) { poke(); if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    $('#admLogin').addEventListener('submit', function (e) { e.preventDefault(); login(); });
    ['#fWhen', '#fTarget', '#fKind', '#fCourse'].forEach(function (s) { $(s).addEventListener('change', renderList); });
    $('#fText').addEventListener('input', renderList);
    $$('.adm-tab').forEach(function (b) { b.addEventListener('click', function () { tab(b.dataset.tab); }); });
    $('#admForm').addEventListener('submit', function (e) { e.preventDefault(); save(); });
    $('#admDel').addEventListener('click', del);
    $('#qWeek').addEventListener('click', function () { quick('주간'); });
    $('#qDay').addEventListener('click', function () { quick('일일'); });
    $('#qNew').addEventListener('click', function () { fill(null); });
    $('#admForm').elements.target.addEventListener('change', syncTargetHints);
    $('#pParse').addEventListener('click', parseDrafts);
    $('#pSave').addEventListener('click', saveDrafts);
    $('#cSave').addEventListener('click', function () {
      var u = $('#cUrl').value.trim();
      if (u && !NV.validUrl(u)) { msg('#cMsg', '주소는 https:// 로 시작해야 해요.', 'bad'); return; }
      if (u) NV.setApiUrl(u);
      NV.setMaxItems($('#cMax').value);
      msg('#cMsg', '저장했어요.', 'ok'); changed();
    });
    $('#cForget').addEventListener('click', function () {
      if (!confirm('이 기기에 저장된 웹 앱 주소를 지울까요? (config.js 에 적힌 주소는 그대로예요)')) return;
      NV.setApiUrl(''); msg('#cMsg', '지웠어요.', 'ok'); changed(); close();
    });
  }

  function msg(sel, text, kind) { var m = $(sel); m.textContent = text || ''; m.className = 'adm-msg' + (kind ? ' ' + kind : ''); }
  function poke() { clearTimeout(A.idle); A.idle = setTimeout(close, IDLE_MS); }
  function changed() { NV.clearCache(); if (A.onChange) try { A.onChange(); } catch (e) {} }

  function open(o) {
    if (!NV) return;
    if (!A.el) build();
    A.onChange = (o && o.onChange) || A.onChange;
    A.pin = ''; A.items = [];
    A.el.hidden = false; document.body.classList.add('adm-open');
    $('#admLogin').hidden = false; $('#admMain').hidden = true; $('#admSheet').hidden = true; $('#admReload').hidden = true;
    $('#admSub').textContent = '';
    $('#admUrl').value = NV.apiUrl();
    $('#admUrl').parentNode.hidden = !!NV.apiUrl() && !(o && o.askUrl);
    $('#admPin').value = ''; msg('#admLoginMsg', NV.apiUrl() ? '' : '처음 한 번은 웹 앱 주소를 넣어 주세요.');
    poke();
    setTimeout(function () { (NV.apiUrl() ? $('#admPin') : $('#admUrl')).focus(); }, 50);
  }
  function close() {
    if (!A.el || A.el.hidden) return;
    clearTimeout(A.idle);
    A.pin = ''; A.items = []; A.drafts = []; // 비밀번호·교사용 내용을 화면과 기억에서 지워요
    $('#admRows').innerHTML = ''; $('#pDrafts').innerHTML = ''; $('#admPin').value = '';
    A.el.hidden = true; document.body.classList.remove('adm-open');
  }

  function login() {
    var url = $('#admUrl').value.trim(), pin = $('#admPin').value.trim();
    if (!url) { $('#admUrl').parentNode.hidden = false; msg('#admLoginMsg', '웹 앱 주소를 넣어 주세요.', 'bad'); return; }
    if (!NV.validUrl(url)) { msg('#admLoginMsg', '주소는 https://script.google.com/macros/s/…/exec 모양이어야 해요.', 'bad'); return; }
    if (!/^\d{4,12}$/.test(pin)) { msg('#admLoginMsg', '비밀번호는 숫자 4~12자리예요.', 'bad'); return; }
    msg('#admLoginMsg', '확인하는 중…');
    NV.get({ mode: 'admin', pin: pin }, url).then(function (j) {
      if (!j || !j.ok) { msg('#admLoginMsg', (j && j.message) || '들어가지 못했어요.', 'bad'); $('#admPin').select(); return; }
      if (url !== NV.apiUrl()) { NV.setApiUrl(url); changed(); }
      A.pin = pin; $('#admPin').value = '';
      showMain(j);
    }).catch(function (e) {
      msg('#admLoginMsg', '웹 앱에 연결하지 못했어요. 주소와 배포(액세스: 모든 사용자)를 확인해 주세요. (' + (e && e.message) + ')', 'bad');
      $('#admUrl').parentNode.hidden = false;
    });
  }

  function showMain(j) {
    $('#admLogin').hidden = true; $('#admMain').hidden = false; $('#admReload').hidden = false;
    take(j);
    var t = today();
    $('#pYear').value = t.getFullYear(); $('#pMonth').value = t.getMonth() + 1;
    $('#cUrl').value = NV.apiUrl(); $('#cMax').value = NV.maxItems();
    fill(null); tab('form');
  }
  function take(j) {
    A.items = (j.items || []).slice().sort(function (a, b) { return (a.start || '') < (b.start || '') ? -1 : (a.start || '') > (b.start || '') ? 1 : 0; });
    A.sheetUrl = /^https:\/\/docs\.google\.com\/spreadsheets\//.test(j.sheetUrl || '') ? j.sheetUrl : '';
    var a = $('#admSheet'); a.hidden = !A.sheetUrl; if (A.sheetUrl) a.href = A.sheetUrl;
    $('#admSub').textContent = '안내 ' + A.items.length + '개';
    renderList();
  }
  function refresh() {
    if (!A.pin) return Promise.resolve();
    return NV.get({ mode: 'admin', pin: A.pin }).then(function (j) { if (j && j.ok) take(j); else msg('#admFormMsg', (j && j.message) || '목록을 못 받았어요.', 'bad'); })
      .catch(function () { msg('#admFormMsg', '목록을 새로 받지 못했어요.', 'bad'); });
  }

  function renderList() {
    var t = ymd(today()), w = $('#fWhen').value, tg = $('#fTarget').value, k = $('#fKind').value, c = $('#fCourse').value, q = $('#fText').value.trim();
    var list = A.items.filter(function (it) {
      if (w === 'up' && (it.end || it.start || '') < t) return false;
      if (tg && it.target !== tg) return false;
      if (k && it.kind !== k) return false;
      if (c && (it.course || []).indexOf(c) < 0) return false;
      if (q && [it.title, it.student, it.teacher, it.place, it.dept].join(' ').indexOf(q) < 0) return false;
      return true;
    });
    $('#admRows').innerHTML = list.length ? list.map(function (it) {
      var on = A.edit && A.edit.id === it.id;
      return '<button type="button" role="listitem" class="adm-row' + (on ? ' on' : '') + (it.show === 'Y' ? '' : ' off') + '" data-id="' + esc(it.id) + '">' +
        '<span class="r-date">' + esc(md(it.start)) + (it.end && it.end !== it.start ? '<br>~' + esc(md(it.end)) : '') + '</span>' +
        '<span class="r-tags"><i class="tg ' + esc(it.target) + '">' + esc(TNAME[it.target] || it.target) + '</i><i class="tk">' + esc(it.kind) + '</i><i class="tc">' + esc((it.course || []).join(',')) + '</i></span>' +
        '<span class="r-text"><b>' + esc(it.title) + '</b>' + (it.student ? '<small class="s">학생: ' + esc(it.student) + '</small>' : '') + (it.teacher ? '<small class="t">교사: ' + esc(it.teacher) + '</small>' : '') + '</span>' +
        (it.show === 'Y' ? '' : '<span class="r-off">숨김</span>') + '</button>';
    }).join('') : '<p class="adm-empty">조건에 맞는 안내가 없어요.</p>';
    $('#admCount').textContent = list.length + '개 보임 · 전체 ' + A.items.length + '개';
    $$('.adm-row').forEach(function (b) { b.addEventListener('click', function () { var it = A.items.filter(function (x) { return x.id === b.dataset.id; })[0]; if (it) { fill(it); tab('form'); renderList(); } }); });
  }

  function tab(name) {
    A.tab = name;
    $$('.adm-tab').forEach(function (b) { var on = b.dataset.tab === name; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $$('.adm-pane').forEach(function (p) { p.hidden = p.dataset.pane !== name; });
  }

  function fill(it, preset) {
    var f = $('#admForm').elements, t = today();
    A.edit = it || null;
    var v = it || Object.assign({ start: ymd(t), end: ymd(t), target: 'student', course: ['전체'], kind: '월간', show: 'Y' }, preset || {});
    f.start.value = iso(v.start); f.end.value = iso(v.end || v.start);
    f.target.value = v.target || 'student'; f.course.value = (v.course && v.course[0]) || '전체'; f.kind.value = KINDS.indexOf(v.kind) >= 0 ? v.kind : '월간';
    f.show.checked = (v.show || 'Y') === 'Y';
    f.title.value = v.title || ''; f.student.value = v.student || ''; f.teacher.value = v.teacher || '';
    f.place.value = v.place || ''; f.dept.value = v.dept || '';
    $('#admFormTitle').textContent = it ? '안내 고치기 · ' + md(it.start) + ' ' + (it.title || '') : (preset && preset.kind === '주간' ? '새 주간 안내' : preset && preset.kind === '일일' ? '새 일일 안내' : '새 안내');
    $('#admDel').hidden = !it; $('#admSave').textContent = it ? '고친 내용 저장' : '저장';
    msg('#admFormMsg', ''); syncTargetHints();
  }
  function syncTargetHints() {
    var f = $('#admForm').elements, tg = f.target.value;
    f.student.disabled = tg === 'teacher'; f.student.parentNode.classList.toggle('dim', tg === 'teacher');
    f.teacher.parentNode.classList.toggle('dim', tg === 'student');
  }
  function quick(kind) {
    var t = today(), wd = t.getDay(), s, e;
    if (kind === '주간') { // 금·토·일에 쓰면 다음 주, 아니면 이번 주(오늘~금)
      s = wd === 5 ? addDays(t, 3) : wd === 6 ? addDays(t, 2) : wd === 0 ? addDays(t, 1) : t;
      e = addDays(s, 5 - s.getDay());
    } else { // 오후 3시 넘으면 다음 학교 날(주말 건너뜀)
      s = t; if (t.getHours() >= 15) s = addDays(t, 1);
      while (s.getDay() === 0 || s.getDay() === 6) s = addDays(s, 1);
      e = s;
    }
    fill(null, { kind: kind, start: ymd(s), end: ymd(e) });
    tab('form'); $('#admForm').elements.title.focus();
  }

  function formRow() {
    var f = $('#admForm').elements;
    return {
      start: unIso(f.start.value), end: unIso(f.end.value || f.start.value), target: f.target.value, course: f.course.value, kind: f.kind.value,
      show: f.show.checked ? 'Y' : 'N', title: f.title.value.trim(), student: f.target.value === 'teacher' ? '' : f.student.value.trim(), teacher: f.teacher.value.trim(),
      place: f.place.value.trim(), dept: f.dept.value.trim()
    };
  }
  function check(r) {
    if (!/^\d{8}$/.test(r.start)) return '시작일을 골라 주세요.';
    if (r.end < r.start) return '종료일이 시작일보다 앞이에요.';
    if (!r.title && !r.student && !r.teacher) return '제목이나 문구를 적어 주세요.';
    if (r.target === 'both' && !r.student) return '대상이 「모두」이면 학생문구를 적어 주세요.';
    return '';
  }
  function busy(on) { $$('.adm-main button').forEach(function (b) { b.disabled = !!on; }); if (!on) $('#pSave').disabled = !A.drafts.some(function (d) { return d.pick; }); }

  function send(body) { body.pin = A.pin; return NV.post(body); }
  function save() {
    var r = formRow(), bad = check(r);
    if (bad) { msg('#admFormMsg', bad, 'bad'); return; }
    if (A.edit) r.id = A.edit.id;
    msg('#admFormMsg', '저장하는 중…'); busy(true);
    send({ action: A.edit ? 'update' : 'add', row: r }).then(function (j) {
      busy(false);
      if (!j || !j.ok) { msg('#admFormMsg', (j && j.message) || '저장하지 못했어요.', 'bad'); return; }
      var id = j.saved && j.saved[0];
      return refresh().then(function () {
        var it = A.items.filter(function (x) { return x.id === id; })[0];
        fill(it || null); renderList(); msg('#admFormMsg', '저장했어요.', 'ok'); changed();
      });
    }).catch(function (e) { busy(false); msg('#admFormMsg', '보내지 못했어요: ' + (e && e.message), 'bad'); });
  }
  function del() {
    if (!A.edit) return;
    if (!confirm('「' + (A.edit.title || '') + '」 안내를 지울까요? 시트에서도 지워져요.')) return;
    msg('#admFormMsg', '지우는 중…'); busy(true);
    send({ action: 'delete', id: A.edit.id }).then(function (j) {
      busy(false);
      if (!j || !j.ok) { msg('#admFormMsg', (j && j.message) || '지우지 못했어요.', 'bad'); return; }
      return refresh().then(function () { fill(null); msg('#admFormMsg', '지웠어요.', 'ok'); changed(); });
    }).catch(function (e) { busy(false); msg('#admFormMsg', '보내지 못했어요: ' + (e && e.message), 'bad'); });
  }

  function parseDrafts() {
    var y = +$('#pYear').value || today().getFullYear(), m = +$('#pMonth').value || today().getMonth() + 1;
    A.drafts = parsePlan($('#pText').value, y, m, $('#pTarget').value, $('#pCourse').value);
    renderDrafts();
    msg('#pMsg', A.drafts.length ? A.drafts.length + '줄을 찾았어요. 살펴보고 고른 것만 저장하세요.' : '날짜가 있는 줄을 찾지 못했어요. 예) 3일(수) * 행사 이름', A.drafts.length ? '' : 'bad');
  }
  function renderDrafts() {
    var box = $('#pDrafts');
    box.innerHTML = A.drafts.map(function (d, i) {
      return '<div class="adm-draft' + (d.pick ? '' : ' off') + '" data-i="' + i + '">' +
        '<input type="checkbox" data-k="pick"' + (d.pick ? ' checked' : '') + ' aria-label="저장할지">' +
        '<input type="date" data-k="start" value="' + iso(d.start) + '"><input type="date" data-k="end" value="' + iso(d.end) + '">' +
        '<select data-k="target">' + opts(TARGETS, d.target) + '</select><select data-k="course">' + opts(COURSES, d.course) + '</select>' +
        '<input type="text" data-k="title" value="' + esc(d.title) + '" maxlength="100"></div>';
    }).join('');
    $$('.adm-draft [data-k]').forEach(function (el) {
      el.addEventListener('change', function () {
        var row = el.closest('.adm-draft'), d = A.drafts[+row.dataset.i], k = el.dataset.k;
        d[k] = k === 'pick' ? el.checked : (k === 'start' || k === 'end') ? unIso(el.value) : el.value;
        row.classList.toggle('off', !d.pick);
        $('#pSave').disabled = !A.drafts.some(function (x) { return x.pick; });
      });
    });
    $('#pSave').disabled = !A.drafts.some(function (x) { return x.pick; });
  }
  function saveDrafts() {
    var rows = A.drafts.filter(function (d) { return d.pick; }).map(function (d) {
      return { start: d.start, end: d.end || d.start, title: d.title, target: d.target, course: d.course, kind: '월간', place: d.place, show: 'Y',
        student: d.target === 'teacher' ? '' : d.title, teacher: d.target === 'student' ? '' : d.title };
    });
    for (var i = 0; i < rows.length; i++) { var bad = check(rows[i]); if (bad) { msg('#pMsg', (i + 1) + '번째 줄: ' + bad, 'bad'); return; } }
    if (!rows.length) return;
    msg('#pMsg', rows.length + '줄 저장하는 중…'); busy(true);
    send({ action: 'addMany', rows: rows }).then(function (j) {
      busy(false);
      if (!j || !j.ok) { msg('#pMsg', (j && j.message) || '저장하지 못했어요.', 'bad'); return; }
      A.drafts = []; renderDrafts(); $('#pText').value = '';
      return refresh().then(function () { msg('#pMsg', (j.saved || []).length + '줄을 저장했어요. 학생문구는 목록에서 눌러 쉬운 말로 다듬어 주세요.', 'ok'); changed(); });
    }).catch(function (e) { busy(false); msg('#pMsg', '보내지 못했어요: ' + (e && e.message), 'bad'); });
  }

  global.NoticeAdmin = { open: open, close: close, parsePlan: parsePlan, isOpen: function () { return !!(A.el && !A.el.hidden); } };
})(window);
