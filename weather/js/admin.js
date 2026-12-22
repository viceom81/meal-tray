/*
 * admin.js — '정문 소식' 관리자 화면 (선생님용, 숨은 입구)
 * ------------------------------------------------------------
 * 여는 법: 하단 바 '관리' 버튼 또는 네온 간판 3초 꾹 → 관리자 비밀번호를 넣어요(숫자, 또는 숫자+영어 글자).
 *   새로 정하거나 바꾸는 번호는 8자리 이상만 돼요. 예전에 정한 짧은 번호로도 들어갈 수는 있고, 들어간 뒤 「번호가 짧아요」 안내가 한 번 떠요(2026-12-22).
 * - 비밀번호 확인: 이 파일에는 비밀번호도, 비밀번호의 해시도 없어요(공개 저장소라서, 2026-12-05).
 *   넣은 숫자를 웹 앱(Apps Script)에 보내 스크립트 속성 ADMIN_PIN 과 맞는지 서버가 확인해요.
 *   확인 주소 = 이 기기에 넣은 「소식 웹 앱 주소」, 없으면 config.js suggestBox.msgApiUrl(같은 Code.gs 웹 앱).
 * - 인터넷이 없을 때: 비밀번호를 확인할 수 없어서 들어갈 수 없어요. 「이 기기를 내 관리자 기기로 저장」해 둔 기기는
 *   비밀번호 화면 없이 열려서 PDF → CSV 는 그대로 쓸 수 있어요(시트로 저장은 원래 인터넷이 있어야 해요).
 * - 비밀번호를 바꾸려면: 시트 메뉴 [정문소식 → 비밀번호(PIN) 설정]에서만 바꿔요(8자리 이상). 이 파일은 고칠 것이 없어요.
 * - 비밀번호는 주소(GET)가 아니라 본문(POST)으로 보내요. 서버가 아직 옛 판이면 예전처럼 주소로 보내요(js/notices.js pinGet).
 * - 맞으면 sessionStorage 에 '열림' 표시(시각)만 남겨요. 비밀번호와 해시 결과는 localStorage·sessionStorage 어디에도 저장하지 않아요.
 *   10분 동안 손대지 않으면 닫고 잠가요. 「닫기」로 닫으면 3분 안에 다시 열 때만 안 물어요.
 * - 웹 앱 주소(…/exec)는 관리 화면 안 「소식 웹 앱 주소」에서 넣어요(이 기기 localStorage 에만 저장).
 *   주소가 없어도 들어가서 PDF → 나누기 → 확인 → CSV 는 쓸 수 있고, 시트로 저장만 잠겨요.
 * - 시트로 저장할 때는 들어올 때 넣은 숫자를 PIN 으로 보내요(이 탭의 기억에만, 창을 잠그면 잊음).
 * - 안내 목록 보기·거르기, 추가·고치기·지우기, 주간/일일 안내 빠른 추가, 월간 계획 붙여넣기(미리 보기 뒤 저장)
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
  var REOPEN_MS = 3 * 60000; // 「닫기」 뒤 3분 안에 다시 열면 비밀번호를 묻지 않아요
  var PIN_MIN = 4, PIN_MAX = 32; // 들어갈 때 받는 길이(예전에 정한 짧은 번호도 들어갈 수 있게 4부터)
  var PIN_NEW_MIN = 8;           // 새로 정하거나 바꾸는 번호는 8자리 이상(서버 Code.gs 의 PIN_NEW_MIN 과 같아요)
  function pinClean(t) { return String(t == null ? '' : t).replace(/[^A-Za-z0-9]/g, '').slice(0, PIN_MAX); } // 숫자·영어 글자만
  var SS_OPEN = 'jm-weather.adm.until'; // sessionStorage: '열림' 표시가 끝나는 시각(숫자)만

  var A = { el: null, pin: '', items: [], sheetUrl: '', edit: null, drafts: [], tab: 'form', idle: 0, onChange: null, fails: 0, waitUntil: 0, checking: false, offline: true, conn: '' };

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
      '<div class="adm-box" role="dialog" aria-modal="true" aria-label="정문 소식 관리" tabindex="-1">' +
      '<div class="adm-head"><b class="adm-title">정문 소식 관리</b><span class="adm-sub" id="admSub"></span>' +
      '<a id="admSheet" class="adm-link" target="_blank" rel="noopener" hidden>구글 시트에서 직접 편집 ↗</a>' +
      '<button type="button" id="admReload" class="adm-btn ghost" hidden>새로 고침</button>' +
      '<button type="button" id="admModeOff" class="adm-btn ghost" hidden>관리자 모드 끄기</button>' +
      '<button type="button" id="admSignOut" class="adm-btn ghost" hidden title="이 기기에 남은 관리자 로그인(열쇠)과 관리자 모드를 모두 지워요">이 기기에서 로그아웃</button>' +
      '<button type="button" id="admClose" class="adm-btn ghost" aria-label="관리자 화면 닫기">닫기 ✕</button></div>' +
      // 0) 번호가 짧을 때 안내(들어온 뒤 한 번, 「알겠어요」를 누르면 사라져요). 번호나 길이는 화면·저장소·서버 어디에도 남기지 않아요.
      '<div id="admWeak" role="alert" hidden style="flex:none;display:none;align-items:center;gap:14px;padding:12px 18px;border:3px solid #B3261E;border-radius:14px;background:#FFF1EF;color:#7A1A14;font-size:21px;line-height:1.4">' +
      '<b style="flex:none;font-size:24px">⚠ 번호가 짧아요</b><span id="admWeakText" style="flex:1;min-width:0"></span>' +
      '<button type="button" id="admWeakChange" class="adm-btn main" hidden>지금 바꾸기</button><button type="button" id="admWeakOk" class="adm-btn soft">알겠어요</button></div>' +
      // 1) 들어가기: 관리자 비밀번호(서버가 확인)
      '<form id="admLogin" class="adm-login gate" autocomplete="off">' +
      '<p class="gate-note">선생님만 들어갈 수 있어요.<br>관리자 비밀번호를 넣고 「들어가기」를 눌러 주세요.</p>' +
      '<input id="admPin" class="gate-pin" type="password" maxlength="' + PIN_MAX + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="관리자 비밀번호">' +
      '<div class="gate-pad" role="group" aria-label="숫자 누르기">' +
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map(function (k) {
        return k === 'del' ? '<button type="button" class="gate-key soft" data-k="del" aria-label="한 자리 지우기">⌫</button>' :
          k === 'ok' ? '<button type="submit" class="gate-key main" data-k="ok">들어가기</button>' :
          '<button type="button" class="gate-key" data-k="' + k + '">' + k + '</button>';
      }).join('') + '</div>' +
      '<label class="gate-keep" id="admKeepRow"><input type="checkbox" id="admKeep" checked> 이 기기를 내 관리자 기기로 저장<small>다음부터 이 화면 비밀번호 없이 열려요. 끄기: 관리 화면 위쪽 「관리자 모드 끄기」</small></label>' +
      '<p id="admLoginMsg" class="adm-msg gate-msg" role="status" aria-live="polite"></p>' +
      '</form>' +
      // 2) 관리 화면
      '<div id="admMain" class="adm-main" hidden>' +
      '<div class="adm-urlbar" id="admUrlBar">' +
      '<label for="admUrl">소식 웹 앱 주소</label>' +
      '<input id="admUrl" type="url" placeholder="https://script.google.com/macros/s/…/exec" spellcheck="false" autocomplete="off">' +
      '<button type="button" id="admUrlSave" class="adm-btn soft">저장</button>' +
      '<button type="button" id="admUrlForget" class="adm-btn ghost" hidden>지우기</button>' +
      '<button type="button" id="admNeedPin" class="adm-btn soft" hidden>시트 연결 비밀번호 넣기</button>' +
      '<span id="admUrlMsg" class="adm-msg" role="status"></span></div>' +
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
      '<button type="button" class="adm-tab" data-tab="pdf" role="tab">PDF로 가져오기</button>' +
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
      // 2-2b) PDF 가져오기(넓은 화면)
      '<div class="adm-pane pdf-pane" data-pane="pdf" hidden>' +
      '<div class="pdf-bar"><label class="adm-btn main pdf-file">PDF 고르기<input id="xFile" type="file" accept="application/pdf,.pdf"></label>' +
      '<label class="adm-f inl"><span>문서 종류</span><select id="xType"><option value="auto">자동</option><option value="monthly">월간 교육행사 계획</option><option value="weekly">주간 안내</option><option value="daily">일일 안내</option></select></label>' +
      '<label class="adm-f inl"><span>연도</span><input id="xYear" type="number" min="2020" max="2100"></label>' +
      '<label class="adm-f inl"><span>월</span><input id="xMonth" type="number" min="1" max="12"></label>' +
      '<button type="button" id="xRe" class="adm-btn soft" disabled>다시 나누기</button><span id="xMsg" class="adm-msg" role="status"></span></div>' +
      '<div class="pdf-filters" id="xFilters" hidden>' +
      '<label class="chk"><input type="checkbox" id="xAll" checked> 보이는 것 모두 고르기</label>' +
      '<span class="pdf-f" role="group" aria-label="거르기">' + [['', '전체'], ['student', '학생'], ['teacher', '교사'], ['both', '모두'], ['warn', '⚠ 확인 필요'], ['dup', '이미 있음']].map(function (f, i) { return '<button type="button" class="pdf-fb' + (i ? '' : ' on') + '" data-f="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</span>' +
      '<span id="xSum" class="pdf-sum"></span></div>' +
      '<div class="pdf-table" id="xTable"><p class="adm-note">월간 교육행사 계획·주간 안내·일일 안내 PDF(한글에서 PDF로 저장한 것)를 고르면 줄을 나눠 보여 줘요.<br>PDF는 이 기기 안에서만 읽고, 담당 교사 이름은 버려요. 선생님이 확인하고 고른 줄만 시트로 가요.</p></div>' +
      '<div class="adm-actions pdf-actions"><button type="button" id="xSave" class="adm-btn main" disabled>선택한 항목 시트로 저장</button><button type="button" id="xCsv" class="adm-btn soft" disabled>CSV로 내려받기</button><span id="xSaveMsg" class="adm-msg" role="status"></span></div>' +
      '</div>' +
      // 2-3) 화면 설정
      '<div class="adm-pane" data-pane="conf" hidden>' +
      '<label class="adm-f"><span>전광판에 보일 소식 개수(날짜 줄 빼고)</span><input id="cMax" type="number" min="1" max="12"></label>' +
      '<div class="adm-actions"><button type="button" id="cSave" class="adm-btn main">저장</button><span id="cMsg" class="adm-msg" role="status"></span></div>' +
      // 앱 아이콘 숫자(js/app-badge.js): 작업 표시줄 배지 시험 — 진단은 주소 ?badgedebug
      '<div class="adm-actions"><b>앱 아이콘 숫자</b><button type="button" class="adm-btn soft" data-badge-act="test">배지 시험(3 표시)</button><button type="button" class="adm-btn ghost" data-badge-act="clear">배지 지우기</button><span id="cBadgeMsg" class="adm-msg" role="status"></span></div>' +
      '<p class="adm-note small">설치한 앱 창(작업 표시줄)에만 숫자가 떠요. 안 보이면 Windows 설정 → 개인 설정 → 작업 표시줄 → 작업 표시줄 동작 → 「작업 표시줄 앱에 배지 표시」를 켜 주세요. 자세한 상태는 주소 끝에 ?badgedebug 를 붙여 열면 보여요.</p>' +
      '<div id="cPoll" class="adm-poll"></div>' + // 서버 확인 간격(js/poll-plan.js JMPollPlan.adminUi)
      '<p class="adm-note small">소식 웹 앱 주소는 맨 위 「소식 웹 앱 주소」 칸에서 넣거나 지워요(이 기기에만 저장, 공개 저장소에는 올라가지 않아요). 만드는 법: DEPLOY.md<br>교실 기기의 「학생용/교사용」, 「과정」은 오른쪽 위 스피커(설정) 메뉴에서 바꿔요. 시트를 직접 고치면 5분 안에 반영되고, 전광판은 30분마다 새로 받아요.</p>' +
      '</div>' +
      '</section></div>' +
      '</div>';
    (document.getElementById('ui') || document.body).appendChild(d);
    A.el = d;
    mountExt();
    wire();
  }

  /* 다른 파일에서 붙이는 탭(예: 행사 자료, admin-evt.js). window.NoticeAdminExt 에 { id, label, wide, first?, home?, html, init(api), show(), sync() } 를 넣어 두면 돼요. first: 맨 앞에 · home: 들어오면 처음 보여요 */
  function extList() { return global.NoticeAdminExt || []; }
  function extApi() {
    return {
      el: A.el, pin: function () { return A.pin; }, url: function () { return NV.apiUrl(); }, offline: function () { return A.offline; }, conn: function () { return A.conn; },
      changed: changed, poke: poke, today: today, close: close
    };
  }
  function mountOne(x) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'adm-tab'; b.dataset.tab = x.id; b.setAttribute('role', 'tab'); b.textContent = x.label;
    if (x.first) $('.adm-tabs').insertBefore(b, $('.adm-tabs').firstChild); else $('.adm-tabs').appendChild(b); // first: 맨 앞 탭(예: 일정 관리)
    if (A.wired) b.addEventListener('click', function () { tab(x.id); }); // 처음 만들 때 붙인 탭은 wire() 가 한꺼번에 이어 줘요
    var p = document.createElement('div'); p.className = 'adm-pane' + (x.wide ? ' pdf-pane' : ''); p.dataset.pane = x.id; p.hidden = true; p.innerHTML = x.html;
    $('.adm-side').appendChild(p);
    x._mounted = true;
    try { x.init(extApi()); } catch (e) { console.warn('[관리 화면] ' + x.id + ' 탭을 못 만들었어요', e); }
  }
  function mountExt() {
    extList().forEach(function (x) { if (x.adminOnly && !amode()) return; mountOne(x); }); // adminOnly: 관리자 모드 기기에서만 탭을 만들어요(일반 기기는 DOM 에도 없어요)
  }
  /* adminOnly 탭: 관리자 모드가 켜졌으면 붙이고 꺼졌으면 떼요(관리 화면을 열 때·관리자 모드가 바뀔 때) */
  function syncAdminExt() {
    if (!A.el) return;
    var on = amode();
    extList().forEach(function (x) {
      if (!x.adminOnly) return;
      if (on && !x._mounted) mountOne(x);
      else if (!on && x._mounted) {
        var b = $('.adm-tab[data-tab="' + x.id + '"]'), p = $('.adm-pane[data-pane="' + x.id + '"]');
        if (b) b.remove(); if (p) p.remove(); x._mounted = false;
        if (A.tab === x.id) tab(NV && NV.apiUrl() ? 'form' : 'pdf');
      }
    });
  }
  function extCall(name, id) { extList().forEach(function (x) { if ((!id || x.id === id) && typeof x[name] === 'function') { try { x[name](extApi()); } catch (e) { console.warn('[관리 화면] ' + x.id, e); } } }); }

  function wire() {
    $('.adm-back').addEventListener('click', function () {});
    $('#admClose').addEventListener('click', close);
    $('#admModeOff').addEventListener('click', function () { if (global.JMAdminMode) JMAdminMode.off(); close(true); }); // 관리자 모드 끄기: 이 기기 표시를 지우고 잠가요
    $('#admSignOut').addEventListener('click', signOut);
    $('#admWeakOk').addEventListener('click', function () { weak(false); });
    $('#admWeakChange').addEventListener('click', function () { weak(false); A.lpinChange = true; A.newPin = ''; lock(); showGate('새 관리 번호(' + PIN_NEW_MIN + '자리 이상)를 정해 주세요.'); });
    global.addEventListener('jm-msg-admin', modeUi);
    $('#admNeedPin').addEventListener('click', function () { var u = A.askUrl; lock(); showGate('시트로 저장하려면 관리자 비밀번호를 넣어 주세요.'); A.askUrl = u; });
    global.addEventListener('jm-admin-mode', modeUi); modeUi();
    $('#admReload').addEventListener('click', function () { if (A.offline) connect(); else refresh(); });
    A.el.addEventListener('pointerdown', poke, true);
    A.el.addEventListener('keydown', function (e) { poke(); if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    $('#admLogin').addEventListener('submit', function (e) { e.preventDefault(); login(); });
    $('#admPin').addEventListener('input', function () {
      var v = pinClean(this.value);
      if (v !== this.value) this.value = v; // 길이가 정해져 있지 않아서 저절로 들어가지 않아요 → 「들어가기」
    });
    $$('.gate-key').forEach(function (b) {
      if (b.dataset.k === 'ok') return; // 들어가기 = submit
      b.addEventListener('click', function () {
        var inp = $('#admPin'); if (inp.disabled) return;
        if (b.dataset.k === 'del') inp.value = inp.value.slice(0, -1);
        else if (inp.value.length < PIN_MAX) inp.value += b.dataset.k;
      });
    });
    $('#admUrlSave').addEventListener('click', saveUrl);
    $('#admUrl').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveUrl(); } });
    $('#admUrlForget').addEventListener('click', function () {
      if (!confirm('이 기기에 저장된 웹 앱 주소를 지울까요? (config.js 에 적힌 주소는 그대로예요)')) return;
      NV.setApiUrl(''); changed(); $('#admUrl').value = NV.apiUrl(); connect();
    });
    ['#fWhen', '#fTarget', '#fKind', '#fCourse'].forEach(function (s) { $(s).addEventListener('change', renderList); });
    $('#fText').addEventListener('input', renderList);
    $$('.adm-tab').forEach(function (b) { b.addEventListener('click', function () { tab(b.dataset.tab); }); }); A.wired = true;
    $('#admForm').addEventListener('submit', function (e) { e.preventDefault(); save(); });
    $('#admDel').addEventListener('click', del);
    $('#qWeek').addEventListener('click', function () { quick('주간'); });
    $('#qDay').addEventListener('click', function () { quick('일일'); });
    $('#qNew').addEventListener('click', function () { fill(null); });
    $('#admForm').elements.target.addEventListener('change', syncTargetHints);
    $('#pParse').addEventListener('click', parseDrafts);
    $('#xFile').addEventListener('change', function () { var f = this.files && this.files[0]; if (f) readPdf(f); this.value = ''; });
    $('#xRe').addEventListener('click', function () { runAnalyze(true); });
    $('#xType').addEventListener('change', function () { if (A.pdfDoc) runAnalyze(true); });
    $$('.pdf-fb').forEach(function (b) { b.addEventListener('click', function () { A.pdfFilter = b.dataset.f; $$('.pdf-fb').forEach(function (x) { x.classList.toggle('on', x === b); }); renderPdf(); }); });
    $('#xAll').addEventListener('change', function () { var on = this.checked; visiblePdf().forEach(function (r) { r.pick = on; }); renderPdf(); });
    $('#xSave').addEventListener('click', savePdf);
    $('#xCsv').addEventListener('click', csvPdf);
    $('#pSave').addEventListener('click', saveDrafts);
    $('#cSave').addEventListener('click', function () {
      NV.setMaxItems($('#cMax').value);
      msg('#cMsg', '저장했어요.', 'ok'); changed();
    });
  }

  function msg(sel, text, kind) { var m = $(sel); m.textContent = text || ''; m.className = 'adm-msg' + (kind ? ' ' + kind : ''); }
  function poke() {
    clearTimeout(A.idle); A.idle = setTimeout(function () { close(true); }, IDLE_MS);
    if (A.inside && A.el && !A.el.hidden) markOpen(Date.now() + IDLE_MS); // 들어와 있을 때만 열림 표시를 늘려요
  }
  function changed() { NV.clearCache(); if (A.onChange) try { A.onChange(); } catch (e) {} }

  /* ───────── 들어가기: 비밀번호 → 서버(웹 앱)가 확인 ───────── */
  function ssOpen() { try { return +sessionStorage.getItem(SS_OPEN) || 0; } catch (e) { return 0; } }
  function markOpen(until) { try { if (until) sessionStorage.setItem(SS_OPEN, String(until)); else sessionStorage.removeItem(SS_OPEN); } catch (e) {} }
  // 열림 표시가 살아 있고, (웹 앱 주소가 없거나 이 탭이 비밀번호를 기억하고 있을 때) 다시 묻지 않아요
  function amode() { return !!(global.JMAdminMode && JMAdminMode.on()); }
  // 관리자 모드(이 기기가 선생님 기기)이면 화면 잠금 키패드는 건너뛰어요. 서버(시트) 비밀번호는 따로 서버가 확인해요.
  function unlocked() { return amode() || (ssOpen() > Date.now() && (!!A.pin || !NV.apiUrl())); }
  function lock() { A.pin = ''; markOpen(0); clearTimeout(A.relock); weak(false); }
  /* 「번호가 짧아요」 안내: 방금 넣은 번호가 8자리보다 짧을 때만, 들어온 직후 한 번. 이 탭의 기억(A.weak)에만 두고 저장하지 않아요. */
  function weak(on) {
    A.weak = !!on; if (!A.el) return;
    var w = $('#admWeak'); if (!w) return;
    w.hidden = !A.weak; w.style.display = A.weak ? 'flex' : 'none';
    if (!A.weak) return;
    $('#admWeakChange').hidden = !LOCAL_PIN;
    $('#admWeakText').textContent = LOCAL_PIN
      ? '지금 쓰는 관리 번호가 ' + PIN_NEW_MIN + '자리보다 짧아요. 「지금 바꾸기」를 눌러 ' + PIN_NEW_MIN + '자리 이상으로 바꿔 주세요.'
      : '지금 쓰는 관리자 번호가 ' + PIN_NEW_MIN + '자리보다 짧아요. ' + PIN_NEW_MIN + '자리 이상으로 바꿔 주세요(숫자만 써도 되고 영어 글자를 섞어도 돼요). 바꾸는 곳: 구글 시트 메뉴 [정문소식 → 비밀번호(PIN) 설정]';
  }
  /* 이 기기에서 로그아웃: 메시지함 관리자 열쇠(서버에서도 지움) + 관리자 모드 표시 + 이 탭이 기억하던 번호를 모두 지우고 잠가요. */
  function signOut() {
    if (!confirm('이 기기에서 관리자 로그아웃을 할까요?\n관리자 로그인(열쇠)과 관리자 모드를 지워요. 다시 쓰려면 번호를 넣어야 해요.')) return;
    try { if (global.MsgBox && MsgBox.signOut) MsgBox.signOut(); } catch (e) {}
    try { if (global.JMAdminMode) JMAdminMode.off(); } catch (e) {}
    close(true);
  }

  // 비밀번호를 확인할 웹 앱 주소: 이 기기의 소식 웹 앱 주소 → 없으면 메시지함 웹 앱(같은 Code.gs, ADMIN_PIN 을 같이 써요)
  function verifyUrl() {
    var u = NV.apiUrl(); if (u) return u;
    var c = global.WEATHER_CONFIG && WEATHER_CONFIG.suggestBox;
    return NV.validUrl(c && c.msgApiUrl) || '';
  }

  function open(o) {
    if (global.JMTour && JMTour.on) { if (JMTour.deny) JMTour.deny('관리 화면'); return; } // 둘러보기: 관리 화면(비밀번호·서버 저장) 없음
    if (!NV) return;
    if (!A.el) build();
    A.onChange = (o && o.onChange) || A.onChange;
    A.askUrl = !!(o && o.askUrl);
    A.wantTab = (o && o.tab) || '';
    A.el.hidden = false; document.body.classList.add('adm-open'); modeUi();
    clearTimeout(A.relock);
    var ok = unlocked(); // 열림 표시는 poke() 전에 확인해요(poke 가 늘려 주면 안 되니까)
    A.inside = false; poke();
    if (ok) enter('');
    else { lock(); showGate(''); }
  }
  // lockNow: 10분 동안 손대지 않아 닫힐 때(true) → 바로 잠금. 「닫기」·Esc → 3분 뒤 잠금.
  function close(lockNow) {
    if (!A.el || A.el.hidden) return;
    clearTimeout(A.idle); clearTimeout(A.waitT);
    A.items = []; A.drafts = []; A.pdfDoc = null; A.pdf = null; A.seq = (A.seq || 0) + 1; // 교사용 내용·PDF 를 화면과 기억에서 지워요
    $('#xTable').innerHTML = ''; $('#xFilters').hidden = true; $('#xRe').disabled = true; msg('#xMsg', ''); msg('#xSaveMsg', '');
    $('#admRows').innerHTML = ''; $('#pDrafts').innerHTML = ''; $('#admPin').value = '';
    var inside = A.inside; A.inside = false; A.lpinChange = false; A.newPin = '';
    A.el.hidden = true; document.body.classList.remove('adm-open');
    if (lockNow === true || !inside) lock();
    else { markOpen(Date.now() + REOPEN_MS); clearTimeout(A.relock); A.relock = setTimeout(lock, REOPEN_MS); }
  }

  function modeUi() {
    if (!A.el) return; syncAdminExt(); var on = amode(); $('#admModeOff').hidden = !on; var r = $('#admKeepRow'); if (r) r.hidden = on;
    var key = false; try { key = !!(global.MsgBox && MsgBox.isAdmin && MsgBox.isAdmin()); } catch (e) {}
    $('#admSignOut').hidden = !(on || key); // 관리자 모드이거나 메시지함 관리자 열쇠가 남아 있을 때만 보여요
  }
  function showGate(text, kind) {
    A.inside = false; modeUi();
    $('#admLogin').hidden = false; $('#admMain').hidden = true; $('#admSheet').hidden = true; $('#admReload').hidden = true;
    $('#admSub').textContent = '';
    $('#admPin').value = '';
    msg('#admLoginMsg', text, kind); lpinNote();
    if (A.waitUntil > Date.now()) gateWait();
    else setTimeout(function () { if (A.el && !A.el.hidden && !$('#admLogin').hidden) $('#admPin').focus(); }, 50);
  }
  /* 정문이 아닌 학교(js/school.js): 정문 서버 비밀번호를 쓰지 않고, 이 기기에서 처음 들어갈 때 관리 번호를 정해요(기본 번호 없음 · 공개 코드에 번호 없음).
     번호는 SHA-256(무작위 소금 + 번호)만 이 기기(학교 앞말 저장소)에 둬요. 잊으면 이 기기 저장값을 지우고 다시 정해요. */
  var LOCAL_PIN = !!(global.JMSchool && !JMSchool.isDefault), K_LPIN = 'jm-weather.admin.localPin';
  function lpinGet() { try { var j = JSON.parse(localStorage.getItem(K_LPIN) || 'null'); return j && j.s && j.h ? j : null; } catch (e) { return null; } }
  function sha(t) {
    if (!(global.crypto && crypto.subtle && global.TextEncoder)) return Promise.reject(new Error('nocrypto'));
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join(''); });
  }
  function lpinNote() { if (!LOCAL_PIN || !A.el) return; var n = A.el.querySelector('.gate-note'); if (n) n.innerHTML = lpinGet() && !A.lpinChange ? '선생님만 들어갈 수 있어요.<br>이 기기의 관리 번호를 넣고 「들어가기」를 눌러 주세요.' : (A.newPin ? '확인을 위해 같은 번호를 한 번 더 넣어 주세요.' : (A.lpinChange ? '관리 번호 바꾸기예요.' : '처음 설정이에요.') + '<br>이 기기에서 쓸 관리 번호를 정해 주세요.<br>' + PIN_NEW_MIN + '자리 이상(숫자, 영어 글자도 돼요)'); }
  function localLogin(v) {
    var inp = $('#admPin'), cur = A.lpinChange ? null : lpinGet(); // lpinChange: 들어온 뒤 「지금 바꾸기」를 눌렀을 때(예전 번호는 새 번호를 두 번 맞게 넣은 뒤에만 덮어써요)
    var ok = function () { A.fails = 0; A.newPin = ''; A.lpinChange = false; inp.value = ''; msg('#admLoginMsg', ''); var kp = $('#admKeep'); if (kp && kp.checked && !amode() && global.JMAdminMode) JMAdminMode.set(true, 'pin'); enter(''); weak(short); };
    var short = !!cur && v.length < PIN_NEW_MIN; // 예전에 정한 짧은 번호로 들어왔어요 → 들어간 뒤 안내
    if (!cur && v.length < PIN_NEW_MIN) { A.newPin = ''; inp.value = ''; lpinNote(); msg('#admLoginMsg', '새 번호는 ' + PIN_NEW_MIN + '자리 이상으로 정해 주세요.', 'bad'); inp.focus(); return Promise.resolve(); }
    A.checking = true;
    var done = function () { A.checking = false; };
    if (cur) return sha(cur.s + ':' + v).then(function (h) { done(); if (h === cur.h) ok(); else wrong(); }, function () { done(); msg('#admLoginMsg', '이 브라우저에서는 관리 번호를 확인할 수 없어요.', 'bad'); });
    if (!A.newPin) { done(); A.newPin = v; inp.value = ''; lpinNote(); msg('#admLoginMsg', '한 번 더 넣어 주세요.'); inp.focus(); return Promise.resolve(); }
    if (A.newPin !== v) { done(); A.newPin = ''; inp.value = ''; lpinNote(); msg('#admLoginMsg', '두 번 넣은 번호가 달라요. 처음부터 다시 정해 주세요.', 'bad'); return Promise.resolve(); }
    var salt = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(12)), function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join('');
    return sha(salt + ':' + v).then(function (h) { done(); try { localStorage.setItem(K_LPIN, JSON.stringify({ s: salt, h: h, at: Date.now() })); } catch (e) {} msg('#admLoginMsg', '관리 번호를 정했어요.', 'ok'); ok(); }, function () { done(); msg('#admLoginMsg', '이 브라우저에서는 관리 번호를 정할 수 없어요.', 'bad'); });
  }
  function login() {
    var inp = $('#admPin'), v = pinClean(inp.value);
    if (A.checking || inp.disabled) return;
    if (A.waitUntil > Date.now()) { inp.value = ''; gateWait(); return; }
    if (v.length < PIN_MIN || v.length > PIN_MAX) { msg('#admLoginMsg', '번호를 ' + PIN_MIN + '자리 이상 넣어 주세요.', 'bad'); inp.focus(); return; }
    if (LOCAL_PIN) { localLogin(v); return; }
    var url = verifyUrl();
    if (!url) { inp.value = ''; msg('#admLoginMsg', '비밀번호를 확인할 웹 앱 주소가 없어요. 담당 선생님께 알려 주세요.', 'bad'); return; }
    if (global.navigator && navigator.onLine === false) { inp.value = ''; msg('#admLoginMsg', '인터넷이 끊겨 있어 비밀번호를 확인할 수 없어요. 연결한 뒤 다시 넣어 주세요.', 'bad'); return; }
    A.checking = true; msg('#admLoginMsg', '비밀번호를 확인하는 중…');
    NV.get({ mode: 'admin', pin: v }, url).then(function (j) {
      A.checking = false;
      if (!A.el || A.el.hidden || $('#admLogin').hidden) return; // 기다리는 사이 창을 닫았어요
      if (j && j.ok) { A.fails = 0; inp.value = ''; msg('#admLoginMsg', ''); var kp = $('#admKeep'); if (kp && kp.checked && !amode() && global.JMAdminMode) JMAdminMode.set(true, 'pin'); enter(v); weak(v.length < PIN_NEW_MIN); }
      else if (j && j.error === 'pin') wrong();
      else { inp.value = ''; msg('#admLoginMsg', (j && j.message) || '웹 앱이 비밀번호를 확인해 주지 않았어요. 잠시 뒤에 다시 해 주세요.', 'bad'); }
    }).catch(function () {
      A.checking = false; if (!A.el || A.el.hidden) return;
      inp.value = ''; msg('#admLoginMsg', '웹 앱에 연결하지 못해 비밀번호를 확인할 수 없어요. 인터넷을 확인한 뒤 다시 넣어 주세요.', 'bad');
    });
  }
  function wrong() {
    var inp = $('#admPin'); inp.value = ''; A.fails++;
    var sec = A.fails >= 3 ? Math.min(30, 2 * (A.fails - 2)) : 0; // 세 번째부터 2초, 4초, … 최대 30초 쉬어요
    if (!sec) { msg('#admLoginMsg', '비밀번호가 달라요. 다시 넣어 주세요.', 'bad'); inp.focus(); return; }
    A.waitUntil = Date.now() + sec * 1000; gateWait();
  }
  function gateWait() {
    var inp = $('#admPin'), left = Math.ceil((A.waitUntil - Date.now()) / 1000), on = left > 0;
    inp.disabled = on; $$('.gate-key').forEach(function (b) { b.disabled = on; });
    clearTimeout(A.waitT);
    if (on) { msg('#admLoginMsg', '비밀번호가 여러 번 달랐어요. ' + left + '초 뒤에 다시 넣어 주세요.', 'bad'); A.waitT = setTimeout(gateWait, 500); }
    else { msg('#admLoginMsg', '이제 다시 넣어 주세요.'); if (A.el && !A.el.hidden) inp.focus(); }
  }

  function enter(pin) {
    if (pin) A.pin = pin; // 시트로 저장할 때 보낼 PIN(이 탭의 기억에만)
    A.inside = true;
    markOpen(Date.now() + IDLE_MS);
    showMain();
    connect();
    setTimeout(function () { (A.askUrl ? $('#admUrl') : $('.adm-box')).focus(); }, 50); // Esc 로 닫을 수 있게 포커스를 창 안에
  }
  function showMain() {
    $('#admLogin').hidden = true; $('#admMain').hidden = false;
    var t = today();
    $('#pYear').value = t.getFullYear(); $('#pMonth').value = t.getMonth() + 1;
    $('#admUrl').value = NV.apiUrl(); $('#cMax').value = NV.maxItems();
    A.items = []; A.sheetUrl = ''; renderList();
    fill(null); var home = extList().filter(function (x) { return x.home; })[0]; // home: 들어오면 처음 보이는 탭(예: 일정 관리)
    tab(home ? home.id : NV.apiUrl() ? 'form' : 'pdf');
    if (A.wantTab && extList().some(function (x) { return x.id === A.wantTab; })) tab(A.wantTab); // 다른 화면(달력)에서 특정 탭으로 바로 열기
    A.wantTab = '';
  }

  /* ───────── 소식 웹 앱 연결(주소는 관리 화면 안에서) ───────── */
  function saveUrl() {
    var u = $('#admUrl').value.trim();
    if (!u) { msg('#admUrlMsg', '주소를 넣어 주세요. https://script.google.com/macros/s/…/exec 모양이에요.', 'bad'); return; }
    if (!NV.validUrl(u)) { msg('#admUrlMsg', '주소는 https://script.google.com/macros/s/…/exec 모양이어야 해요.', 'bad'); return; }
    if (u !== NV.apiUrl()) { NV.setApiUrl(u); changed(); }
    $('#admUrl').value = NV.apiUrl();
    connect();
  }
  function connect() {
    var url = NV.apiUrl(), seq = A.seq = (A.seq || 0) + 1;
    A.offline = true; A.sheetUrl = ''; A.connMsg = '';
    if (!url) { A.conn = 'none'; A.items = []; renderList(); syncServer(); return Promise.resolve(); }
    if (!A.pin) {
      if (amode()) { A.conn = 'needpin'; A.items = []; renderList(); syncServer(); return Promise.resolve(); } // 관리자 모드: 키패드 없이 들어오고, 시트 연결만 서버 비밀번호를 한 번 물어요
      lock(); showGate('시트로 저장하려면 비밀번호를 한 번 더 넣어 주세요.'); return Promise.resolve();
    }
    A.conn = 'wait'; syncServer();
    return NV.get({ mode: 'admin', pin: A.pin }).then(function (j) {
      if (seq !== A.seq) return;
      if (j && j.ok) { A.offline = false; A.conn = 'ok'; take(j); }
      else { A.conn = (j && j.error) || 'fail'; A.connMsg = (j && j.message) || ''; }
      syncServer();
    }).catch(function (e) {
      if (seq !== A.seq) return;
      A.conn = 'net'; A.connMsg = (e && e.message) || ''; syncServer();
    });
  }
  function syncServer() {
    var off = !!A.offline, wait = A.conn === 'wait', m, k = '';
    switch (A.conn) {
      case 'none': m = '아직 주소가 없어요. PDF → CSV는 그대로 쓸 수 있고, 시트로 저장하려면 주소를 먼저 넣어 주세요.'; break;
      case 'wait': m = '웹 앱에 연결하는 중…'; break;
      case 'needpin': m = '시트로 저장·목록 보기는 서버 보호 때문에 관리자 비밀번호를 한 번 넣어야 해요. 다른 탭은 그대로 써요.'; break;
      case 'ok': m = '연결됐어요. 시트로 저장할 수 있어요.'; k = 'ok'; break;
      case 'pin': m = '웹 앱이 이 비밀번호를 받지 않았어요. 시트 메뉴 [정문소식 → 비밀번호(PIN) 설정]에서 관리자 비밀번호를 확인해 주세요.'; k = 'bad'; break;
      case 'net': m = '웹 앱에 연결하지 못했어요. 주소(…/exec)와 배포(액세스: 모든 사용자)를 확인하고 「새로 고침」을 눌러 주세요.'; k = 'bad'; break;
      default: m = A.connMsg || '웹 앱이 저장을 받지 않았어요.'; k = 'bad';
    }
    msg('#admUrlMsg', m, k);
    $('#admUrlBar').classList.toggle('need', A.conn === 'none');
    $('#admUrlForget').hidden = !NV.apiUrl();
    $('#admNeedPin').hidden = A.conn !== 'needpin';
    $('#admReload').hidden = !NV.apiUrl();
    $('#admSheet').hidden = off || !A.sheetUrl;
    var lockTabs = off && !wait;
    $$('.adm-tab').forEach(function (b) { b.disabled = lockTabs && (b.dataset.tab === 'form' || b.dataset.tab === 'paste'); });
    if (lockTabs && (A.tab === 'form' || A.tab === 'paste')) tab('pdf');
    $('#admSub').textContent = wait ? '' : off ? '시트로 저장은 잠겨 있어요 — PDF → CSV로 내려받아 시트에 붙여 넣을 수 있어요' : '안내 ' + A.items.length + '개';
    pdfSaveState();
    extCall('sync');
  }
  function pdfSaveState() {
    var pick = (A.pdf ? A.pdf.rows : []).filter(function (r) { return r.pick && !r.saved; }).length;
    $('#xSave').disabled = !pick || !!A.offline;
    $('#xCsv').disabled = !pick;
    if (A.offline) msg('#xSaveMsg', NV.apiUrl() ? '웹 앱에 연결되지 않아 「시트로 저장」은 잠겨 있어요(맨 위 안내를 보세요). 「CSV로 내려받기」는 쓸 수 있어요.' : '「시트로 저장」은 맨 위 「소식 웹 앱 주소」를 먼저 넣어야 쓸 수 있어요. 지금은 「CSV로 내려받기」로 받아 시트 「안내」 탭 아래에 붙여 넣으면 돼요.');
    else if (/잠겨 있어요|먼저 넣어야/.test($('#xSaveMsg').textContent)) msg('#xSaveMsg', '');
  }

  function take(j) {
    A.items = (j.items || []).slice().sort(function (a, b) { return (a.start || '') < (b.start || '') ? -1 : (a.start || '') > (b.start || '') ? 1 : 0; });
    A.sheetUrl = /^https:\/\/docs\.google\.com\/spreadsheets\//.test(j.sheetUrl || '') ? j.sheetUrl : '';
    var a = $('#admSheet'); a.hidden = !A.sheetUrl; if (A.sheetUrl) a.href = A.sheetUrl;
    if (!A.offline) $('#admSub').textContent = '안내 ' + A.items.length + '개';
    renderList();
  }
  function refresh() {
    if (!A.pin || A.offline) return Promise.resolve();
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
    $('#admMain').classList.toggle('wide', name === 'pdf' || extList().some(function (x) { return x.id === name && x.wide; }));
    if (name === 'pdf') ensurePdfNotice();
    if (name === 'conf' && global.JMPollPlan && JMPollPlan.adminUi) JMPollPlan.adminUi($('#cPoll'));
    extCall('show', name);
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
  function busy(on) { $$('.adm-main button').forEach(function (b) { b.disabled = !!on; }); if (!on) { $('#pSave').disabled = !A.drafts.some(function (d) { return d.pick; }); pdfSaveState(); } }

  function send(body) {
    if (!A.pin || A.offline) return Promise.reject(new Error('웹 앱에 연결되지 않았어요(맨 위 「소식 웹 앱 주소」를 확인해 주세요)'));
    body.pin = A.pin; return NV.post(body);
  }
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

  /* ───────── PDF로 가져오기: 고르기 → 나누기 → 확인 → 저장(또는 CSV) ───────── */
  var pdfLibP = null;
  function ensurePdfNotice() {
    if (global.PdfNotice) return Promise.resolve(global.PdfNotice);
    if (!pdfLibP) pdfLibP = new Promise(function (ok, no) {
      var sc = document.createElement('script');
      sc.src = 'js/pdf-notice.js' + (global.APP_V ? '?v=' + global.APP_V : '');
      sc.onload = function () { ok(global.PdfNotice); }; sc.onerror = function () { pdfLibP = null; no(new Error('pdf-notice.js')); };
      document.head.appendChild(sc);
    });
    return pdfLibP;
  }
  function readPdf(file) {
    if (file.size > 30 * 1024 * 1024) { msg('#xMsg', 'PDF가 너무 커요(30MB까지).', 'bad'); return; }
    msg('#xMsg', '「' + file.name + '」 읽는 중…');
    A.pdfName = file.name.replace(/\.pdf$/i, '');
    var fr = new FileReader();
    fr.onload = function () {
      ensurePdfNotice().then(function (PN) { return PN.extract(fr.result); }).then(function (doc) {
        A.pdfDoc = doc; $('#xYear').value = ''; $('#xMonth').value = ''; $('#xType').value = 'auto';
        runAnalyze(false);
      }).catch(function (e) { msg('#xMsg', 'PDF를 읽지 못했어요: ' + (e && e.message), 'bad'); });
    };
    fr.onerror = function () { msg('#xMsg', '파일을 열지 못했어요.', 'bad'); };
    fr.readAsArrayBuffer(file);
  }
  function runAnalyze(useInputs) {
    if (!A.pdfDoc || !global.PdfNotice) return;
    var o = { type: $('#xType').value };
    if (useInputs) { o.year = $('#xYear').value; o.month = $('#xMonth').value; }
    var r = PdfNotice.analyze(A.pdfDoc, o);
    PdfNotice.markDuplicates(r.rows, A.items);
    A.pdf = r; A.pdfFilter = ''; $$('.pdf-fb').forEach(function (x, i) { x.classList.toggle('on', i === 0); });
    $('#xYear').value = r.year; $('#xMonth').value = r.month;
    if (!useInputs && $('#xType').value === 'auto' && !r.typeSure) $('#xType').value = r.type;
    $('#xRe').disabled = false;
    var TN = { monthly: '월간 교육행사 계획', weekly: '주간 안내', daily: '일일 안내' };
    msg('#xMsg', TN[r.type] + (r.typeSure ? '' : '(종류가 확실하지 않아요 — 위에서 골라 주세요)') + ' · ' + r.year + '년 ' + r.month + '월 · ' + r.rows.length + '줄 찾음' + (r.warnings.length ? ' · ' + r.warnings.join(' ') : ''), r.typeSure && !r.warnings.length ? 'ok' : 'bad');
    renderPdf();
  }
  function visiblePdf() {
    var f = A.pdfFilter || '';
    return (A.pdf ? A.pdf.rows : []).filter(function (r) {
      return !f || (f === 'warn' ? r.flags.length > 0 : f === 'dup' ? r.dup : r.target === f);
    });
  }
  function renderPdf() {
    var rows = A.pdf ? A.pdf.rows : [];
    $('#xFilters').hidden = !A.pdf;
    var c = { student: 0, teacher: 0, both: 0 }, warn = 0, dup = 0, pick = 0;
    rows.forEach(function (r) { c[r.target] = (c[r.target] || 0) + 1; if (r.flags.length) warn++; if (r.dup) dup++; if (r.pick) pick++; });
    $('#xSum').textContent = '모두 ' + rows.length + '줄 · 학생 ' + c.student + ' · 교사 ' + c.teacher + ' · 모두 ' + c.both + ' · ⚠ ' + warn + ' · 이미 있음 ' + dup + ' · 고름 ' + pick;
    var vis = visiblePdf();
    $('#xAll').checked = vis.length > 0 && vis.every(function (r) { return r.pick; });
    $('#xTable').innerHTML = !A.pdf ? '' : !vis.length ? '<p class="adm-empty">보일 줄이 없어요.</p>' :
      '<table class="pdf-t"><thead><tr><th></th><th>확인</th><th>시작</th><th>끝</th><th>제목</th><th>학생문구</th><th>교사문구</th><th>대상</th><th>과정</th><th>종류</th></tr></thead><tbody>' +
      vis.map(function (r) {
        var i = rows.indexOf(r);
        return '<tr data-i="' + i + '" class="' + (r.pick ? '' : 'off ') + (r.target) + (r.saved ? ' saved' : '') + '" title="' + esc('원문: ' + r.src + (r.dept ? ' · 부서: ' + r.dept : '')) + '">' +
          '<td><input type="checkbox" data-k="pick"' + (r.pick ? ' checked' : '') + (r.saved ? ' disabled' : '') + ' aria-label="고르기"></td>' +
          '<td class="st">' + (r.saved ? '<i class="ok">저장됨</i>' : '') + (r.dup ? '<i class="dup">이미 있음</i>' : '') + (r.flags.length ? '<i class="warn" title="' + esc(r.flags.join(' / ')) + '">⚠</i>' : '') + '</td>' +
          '<td><input type="date" data-k="start" value="' + iso(r.start) + '"></td><td><input type="date" data-k="end" value="' + iso(r.end) + '"></td>' +
          '<td><input data-k="title" value="' + esc(r.title) + '" maxlength="100"></td>' +
          '<td><input data-k="student" value="' + esc(r.student) + '" maxlength="300"' + (r.target === 'teacher' ? ' disabled placeholder="(교사 대상)"' : '') + '></td>' +
          '<td><input data-k="teacher" value="' + esc(r.teacher) + '" maxlength="300"></td>' +
          '<td><select data-k="target">' + opts(TARGETS, r.target) + '</select></td><td><select data-k="course">' + opts(COURSES, r.course) + '</select></td><td><select data-k="kind">' + opts(KINDS, r.kind) + '</select></td></tr>';
      }).join('') + '</tbody></table>';
    $$('.pdf-t [data-k]').forEach(function (el) {
      el.addEventListener('change', function () {
        var r = rows[+el.closest('tr').dataset.i], k = el.dataset.k;
        if (k === 'pick') r.pick = el.checked;
        else if (k === 'start' || k === 'end') { r[k] = unIso(el.value); if (k === 'start' && (!r.end || r.end < r.start)) r.end = r.start; }
        else r[k] = el.value;
        if (k === 'target') { if (r.target !== 'teacher' && !r.student) r.student = r.title; if (r.target === 'teacher') r.student = ''; }
        if (k === 'start' && r.start) r.flags = r.flags.filter(function (f) { return !/날짜/.test(f); });
        renderPdf();
      });
    });
    pdfSaveState();
  }
  function pickedRows() {
    return (A.pdf ? A.pdf.rows : []).filter(function (r) { return r.pick && !r.saved; }).map(function (r) {
      return { start: r.start, end: r.end || r.start, title: r.title, student: r.target === 'teacher' ? '' : r.student, teacher: r.teacher, target: r.target, course: r.course, kind: r.kind, place: r.place, dept: r.dept, show: 'Y' };
    });
  }
  function savePdf() {
    var rows = pickedRows();
    for (var i = 0; i < rows.length; i++) { var bad = check(rows[i]); if (bad) { msg('#xSaveMsg', '「' + rows[i].title + '」: ' + bad, 'bad'); return; } }
    if (!rows.length || !A.pin || A.offline) return;
    msg('#xSaveMsg', rows.length + '줄 저장하는 중…'); busy(true);
    var mark = function (j, note) {
      busy(false);
      if (!j || !j.ok) { msg('#xSaveMsg', (j && j.message) || '저장하지 못했어요.', 'bad'); return; }
      var skipped = (j.skipped || []).map(function (s) { return s.index; });
      var picked = A.pdf.rows.filter(function (r) { return r.pick && !r.saved; });
      picked.forEach(function (r, k) { if (skipped.indexOf(k) >= 0) { r.dup = true; r.pick = false; } else { r.saved = true; r.pick = false; } });
      return refresh().then(function () { renderPdf(); msg('#xSaveMsg', (j.saved || []).length + '줄 저장했어요' + (skipped.length ? ', 이미 있는 ' + skipped.length + '줄은 건너뛰었어요' : '') + '.' + (note || ''), 'ok'); changed(); });
    };
    send({ action: 'batchAdd', rows: rows }).then(function (j) {
      if (j && !j.ok && j.error === 'action') { // 예전 웹 앱(batchAdd 없음) → addMany 로
        return send({ action: 'addMany', rows: rows }).then(function (j2) { mark(j2, ' (웹 앱을 새 버전으로 다시 배포하면 겹침 확인도 시트에서 해요)'); });
      }
      return mark(j);
    }).catch(function (e) { busy(false); msg('#xSaveMsg', '보내지 못했어요: ' + (e && e.message), 'bad'); });
  }
  function csvPdf() {
    var rows = pickedRows(); if (!rows.length || !global.PdfNotice) return;
    var blob = new Blob([PdfNotice.toCsv(rows)], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = '정문소식_가져오기_' + (A.pdf ? A.pdf.year + pad(A.pdf.month) : '') + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    msg('#xSaveMsg', rows.length + '줄을 CSV로 내려받았어요. 시트 「안내」 탭 마지막 줄 아래에 붙여 넣으면 돼요(첫 줄 제목은 빼고).', 'ok');
  }

  global.addEventListener('jm-admin-mode', function () { syncAdminExt(); });
  global.NoticeAdmin = { syncExt: syncAdminExt, open: open, close: close, parsePlan: parsePlan, isOpen: function () { return !!(A.el && !A.el.hidden); } };
})(window);
