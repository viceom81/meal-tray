/*
 * flag-student.js — 통합교육실 「지금 보는 친구」 학생 창 · 캐릭터 30종 고르기 · 기본 별칭+수정 · 학생별 하루 열기
 * ------------------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-unset.js 가 학교 프로필에 specialClass 가 있을 때만 이 파일과 css/flag-student.css 를 따로 불러와요.
 *   → 정문(specialClass 없음)은 이 파일을 받지도 않아요. 학교·방 이름은 코드에 없고 프로필 값만 써요.
 * 하는 일(docs/flag-student.md)
 *   1) 화면 아래 학생 캐릭터를 누르면 그 친구가 「지금 보는 친구」가 되고 학생 창이 열려요.
 *      깃발 왼쪽에 캐릭터+별칭 칩이 떠요(칩을 누르면 창, ✕ 를 누르면 선생님 화면으로).
 *   2) 학생 창: 캐릭터·별칭·「수정」·원반 / 친구 바로 바꾸기 줄 / 원반 주간 시간표(오늘 파랑, 이 교실 오는 교시 노랑)
 *      / 단추: 이 교실 오는 시간 고르기 · 원반 정하기(바꾸기) · 하루 열기 · 선생님 화면으로 · 이 친구 비우기
 *   3) 하단 띠 「하루 열기」는 친구를 고른 동안만 그 친구 묶음으로 열려요(js/dayopen.js classKey 가 dayKey() 를 읽어요). 안 고르면 예전과 같아요.
 * 개인정보: 학생 실명·사진은 쓰지 않아요. 기본 별칭(아래 NICK)만 공개 코드에 있어요.
 *   선생님이 바꾼 별칭은 이 기기 브라우저(localStorage)에만 저장하고, 서버·사용 통계·고장 신고·음성 읽기·저장 열쇠 이름 어디에도 넣지 않아요.
 * 저장(이 기기 · js/school.js 가 학교 앞말을 붙여요):
 *   jm-weather.flag.sel   = { r: 방 이름, no: 학생 번호 }            지금 보는 친구
 *   jm-weather.flag.prof  = { 방: { 번호: { ch: 1~30, nick?: 별칭 } } } 캐릭터·바꾼 별칭(바꾸지 않으면 nick 없음)
 *   jm-weather.flag.visit = { 방: { 번호: { "1": [3,4], … } } }       요일(1=월~5=금)마다 이 교실에 오는 교시
 *   하루 열기 묶음은 'jm-weather.dayopen' 안의 'flag-<방 번호>-<학생 번호>' 반 키(별칭은 열쇠에 없어요)
 * API: window.JMFlagStudent { tap(r,no) open() select(r,no) clear() sel() isSel(r,no) label(r,no) charHtml(r,no) dayKey() drop() NICK IMG_N looksReal(s) }
 */
(function (G) {
  'use strict';
  var D = G.document;
  var F = G.JMFlag; if (!F) return;
  var K_SEL = 'jm-weather.flag.sel', K_PROF = 'jm-weather.flag.prof', K_VISIT = 'jm-weather.flag.visit', K_VISIT1 = 'jm-weather.flag.visit1';
  // 캐릭터 30종(1~15 남자아이, 16~30 여자아이)의 기본 별칭 — 실명처럼 보이지 않는 낱말만(성씨 글자로 시작하는 세 글자 이름 꼴은 피했어요)
  var NICK = ['보리', '다솜', '새싹', '꽃잎', '바람', '햇살', '솜사탕', '콩떡', '별빛', '무지개', '꿀단지', '꿀벌', '구름', '새봄', '풀잎',
    '이슬', '몽실', '뭉치', '토끼풀', '딸기', '사과', '초롱', '반디', '꼬마별', '단풍', '알콩', '달콩', '방울', '해님', '달님'];
  var IMG_N = NICK.length, NICK_MAX = 6;
  var me = D.currentScript || D.querySelector('script[src*="flag-student.js"]');
  var VQ = me ? (/\?v=[^"'&]+/.exec(me.getAttribute('src')) || [''])[0] : '';
  var IMG_BASE = new URL('../img/students/', me ? me.src : G.location.href).href;
  var X = '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var DAYS = ['월', '화', '수', '목', '금'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rd(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function wr(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function B() { return G.JMBoard || {}; }
  function chime() { try { if (B().chime) B().chime(); } catch (e) {} }
  function T() { return G.JMTT && G.JMTT.core; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function nowD() { var d; try { var t = T(); if (t && t.now) d = t.now(); } catch (e) {} if (!d) d = B().now ? B().now() : new Date(); return G.JMFlagDay ? G.JMFlagDay.apply(d) : d; } // 선생님이 바꾼 「보는 날」(js/flag-student.js JMFlagDay)

  // ───── 별칭 ─────
  // 실명처럼 보이는지(안내만 하고 저장은 막지 않아요): 한글 세 글자이고 첫 글자가 흔한 성씨
  var SURN = '김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예경봉사부가복태목형피두감음빈동온시호범좌팽승간상갈단견당';
  function looksReal(s) { s = String(s || ''); return /^[가-힣]{3}$/.test(s) && SURN.indexOf(s.charAt(0)) >= 0; }
  function cleanNick(s) { return Array.from(String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>"&]/g, '').replace(/\s+/g, ' ').trim()).slice(0, NICK_MAX).join(''); }

  // ───── 저장값 ─────
  function rooms() { return F.rooms(); }
  function rIdx(r) { return rooms().indexOf(r); }
  function prof(r, no) { var p = rd(K_PROF) || {}; return (p[r] && p[r][no]) || {}; }
  function putProf(r, no, o) {
    var p = rd(K_PROF) || {}, rs = p[r] || {};
    if (o && (o.ch || o.nick)) rs[no] = o; else delete rs[no];
    if (Object.keys(rs).length) p[r] = rs; else delete p[r];
    wr(K_PROF, Object.keys(p).length ? p : null);
  }
  function chOf(r, no) { var c = +prof(r, no).ch; return c >= 1 && c <= IMG_N ? c : ((no - 1) % IMG_N) + 1; }
  function label(r, no) { var n = prof(r, no).nick; return n ? n : NICK[chOf(r, no) - 1]; }
  function visit(r, no) { var v = rd(K_VISIT) || {}; return (v[r] && v[r][no]) || {}; }
  function putVisit(r, no, o) {
    var v = rd(K_VISIT) || {}, rs = v[r] || {}, has = o && Object.keys(o).some(function (d) { return o[d] && o[d].length; });
    if (has) rs[no] = o; else delete rs[no];
    if (Object.keys(rs).length) v[r] = rs; else delete v[r];
    wr(K_VISIT, Object.keys(v).length ? v : null);
  }
  // 오늘만 바꾼 자리(이 교실에 오는 교시): { "방|번호": { "YYYY-MM-DD": [교시…] } } — 매주 정한 것(K_VISIT)은 그대로 두고 그날만 이것을 써요. 7일 지난 것은 지워요
  function dash(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function visitOn(r, no, d) {
    var o = (rd(K_VISIT1) || {})[r + '|' + no], a = o && o[dash(d)], v = visit(r, no), w = d.getDay();
    return Array.isArray(a) ? a : (v[w] || v[String(w)] || []);
  }
  /** 그날만 바꾼 것(없으면 null) */
  function visitOne(r, no, d) { var o = (rd(K_VISIT1) || {})[r + '|' + no], a = o && o[dash(d)]; return Array.isArray(a) ? a.slice() : null; }
  function putVisitOne(r, no) { var all = rd(K_VISIT1) || {}; delete all[r + '|' + no]; wr(K_VISIT1, Object.keys(all).length ? all : null); if (G.JMFlagSlots) G.JMFlagSlots.forget(r, no); if (G.JMFlagStart) G.JMFlagStart.forget(r, no); if (G.JMFlagRoutine && G.JMFlagRoutine.forget) G.JMFlagRoutine.forget(r, no); } // 자리를 비울 때: 그날만 바꾼 자리·칸·마음 기록도 함께
  function putVisitOn(r, no, d, list) { // list 가 null 이면 매주 정한 대로 되돌려요
    var all = rd(K_VISIT1) || {}, k = r + '|' + no, o = all[k] || {}, t = nowD(), lim = dash(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 7));
    if (list) o[dash(d)] = list.slice().sort(function (a, b) { return a - b; }); else delete o[dash(d)];
    all[k] = o;
    Object.keys(all).forEach(function (q) { Object.keys(all[q]).forEach(function (y) { if (y < lim) delete all[q][y]; }); if (!Object.keys(all[q]).length) delete all[q]; });
    wr(K_VISIT1, Object.keys(all).length ? all : null);
  }
  /** 지금 보는 친구 → { r, no } | null (교실이 바뀌었거나 인원 밖이면 null) */
  function sel() {
    var s = rd(K_SEL), r = F.room();
    if (!s || !r || s.r !== r || !(s.no >= 1) || s.no > F.count(r)) return null;
    return { r: r, no: +s.no };
  }
  function isSel(r, no) { var s = sel(); return !!(s && s.r === r && s.no === no); }
  function dayKey() { var s = sel(); return s ? 'flag-' + rIdx(s.r) + '-' + s.no : ''; }
  function fire() { try { G.dispatchEvent(new CustomEvent('jm-flag-student')); } catch (e) {} }
  function select(r, no) {
    var before = dayKey();
    wr(K_SEL, r && no ? { r: r, no: no } : null);
    paint(); if (dayKey() !== before) fire();
  }
  function clear() { select(null, null); }
  /** 반에서 나가기·교실 바꾸기 때(js/flag-unset.js dropRoomData) — 학생 창 저장값을 모두 지워요 */
  function drop() {
    var had = !!rd(K_SEL);
    wr(K_SEL, null); wr(K_PROF, null); wr(K_VISIT, null);
    wr('jm-weather.flag.setup', null); wr('jm-weather.flag.start', null); wr('jm-weather.flag.off', null); wr('jm-weather.flag.routine', null); wr('jm-weather.flag.tools', null); wr('jm-weather.flag.lesson', null); wr('jm-weather.flag.day', null); wr(K_VISIT1, null); wr('jm-weather.flag.slots', null); wr('jm-weather.flag.move', null); // 설정 마무리 표시·오늘 안 와요(js/flag-setup.js · js/flag-today.js)
    try { if (G.JMDayOpen && G.JMDayOpen.dropKeys) G.JMDayOpen.dropKeys('flag-'); } catch (e) {}
    paint(); if (had) fire();
  }

  // ───── 캐릭터 그림(img/students/student_NN.webp — 그림이 아직 없는 번호는 그 자리만 그린 캐릭터로) ─────
  // 30장 중 그림이 있는 번호와 없는 번호가 섞여 있을 수 있어서, 번호마다 따로 확인해요(한 번만 확인해서 전체를 켜고 끄지 않아요)
  function imgSrc(c) { return IMG_BASE + 'student_' + pad(c) + '.webp' + VQ; }
  function charOnly(c) {
    return '<img class="fs-img" src="' + imgSrc(c) + '" alt="" draggable="false" data-ch="' + c + '" onerror="window.JMFlagStudent._imgErr(this)">';
  }
  function imgErr(el) {
    if (!el || !el.parentNode) return;
    var c = +el.getAttribute('data-ch'), tmp = D.createElement('div');
    tmp.innerHTML = F.charSvg(c); // charSvg 가 주는 <svg class="fl-char" ...> 를 img 자리에 그대로 끼워요
    var svg = tmp.firstElementChild; if (!svg) return;
    el.replaceWith(svg);
  }
  function charHtml(r, no) { return charOnly(chOf(r, no)); }
  function repaint() { try { F.renderStrip(); } catch (e) {} paint(); if (cur) render(); }

  // ───── 깃발 왼쪽 칩(지금 보는 친구) ─────
  var chip = null;
  function paint() {
    var s = sel(), layer = D.getElementById('sceneLayer');
    if (!s || !layer) { if (chip) { chip.remove(); chip = null; } return; }
    if (!chip) {
      chip = D.createElement('div'); chip.id = 'flagWho'; layer.appendChild(chip);
      chip.addEventListener('click', function (e) {
        var b = e.target.closest('[data-who]'); if (!b) return; chime();
        if (b.getAttribute('data-who') === 'x') { clear(); try { F.renderStrip(); } catch (x) {} return; }
        open();
      });
    }
    var nm = label(s.r, s.no);
    chip.innerHTML = '<button type="button" class="fw-main" data-who="open" aria-label="지금 보는 친구 ' + esc(nm) + ', 누르면 친구 창이 열려요">' + charHtml(s.r, s.no) + '<span class="fw-nm">' + esc(nm) + '</span></button>' +
      '<button type="button" class="fw-x" data-who="x" aria-label="선생님 화면으로(친구 고르기 풀기)">' + X + '</button>';
  }

  // ───── 학생 창 ─────
  var cur = null; // { r, no, mode:''|'visit'|'nick'|'char'|'empty', week:null|{monday,days}, nickDraft, warn }
  function tap(r, no) { select(r, no); try { F.renderStrip(); } catch (e) {} if (G.JMFlagHub && G.JMFlagHub.open(r, no)) { cur = null; return; } cur = { r: r, no: no, mode: '' }; render(); loadWeek(); } // 학습 화면(js/flag-hub.js)이 있으면 그 화면을 먼저 열어요
  function open() { var s = sel(); if (!s) return; tap(s.r, s.no); }
  function course() { try { var t = T(); return (t.COURSES && t.COURSES[0] && t.COURSES[0].id) || '초등'; } catch (e) { return '초등'; } }
  function loadWeek() {
    var c = cur; if (!c) return;
    var s = F.stu(c.r, c.no), t = T(); c.week = null; c.wErr = '';
    if (!s || !t || !t.getWeek) return;
    var key = c.r + '|' + c.no + '|' + s.g + '-' + s.c;
    c.wKey = key;
    t.getWeek({ course: course(), grade: s.g, classNo: s.c, nickname: '' }, nowD(), {}).then(function (w) {
      if (cur !== c || c.wKey !== key) return;
      c.week = w || { days: {} }; if (!w || w.source === 'error' || w.source === 'none') c.wErr = '원반 시간표를 확인하지 못했어요';
      render();
    }, function () { if (cur === c) { c.wErr = '원반 시간표를 확인하지 못했어요'; render(); } });
  }
  function weekCols() { // 이번 주 월~금 날짜 → [{ ymd, d(1~5), today }]
    var t = nowD(), dow = t.getDay(), mon = new Date(t.getFullYear(), t.getMonth(), t.getDate() - ((dow + 6) % 7)), out = [];
    var ty = t.getFullYear() + pad(t.getMonth() + 1) + pad(t.getDate());
    for (var i = 0; i < 5; i++) { var d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i), y = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); out.push({ ymd: y, d: i + 1, today: y === ty, md: (d.getMonth() + 1) + '/' + d.getDate(), date: d }); }
    return out;
  }
  function tableHtml(c) {
    // 모양은 special/(특수학급 시간표)의 「칸 표」(.grid/.cell/.rowh)를 그대로 가져왔어요 — 오늘은 파란 머리글, 이 교실 오는 교시는 초록 칸(특수학급 색 약속)
    var cols = weekCols(), days = (c.week && c.week.days) || {}, vis = visit(c.r, c.no), maxP = 6, edit = c.mode === 'visit', TTD = G.JMFlagDayTT; // 과목이 없는 칸은 수업 없음(js/flag-daytt.js)
    cols.forEach(function (x) { var a = days[x.ymd]; if (a && a.length > maxP) maxP = Math.min(a.length, 9); });
    var h = '<table class="fs-tt' + (edit ? ' edit' : '') + '"><thead><tr><th class="corner"></th>' + cols.map(function (x) { return '<th class="' + (x.today ? 'today' : '') + '">' + DAYS[x.d - 1] + '<small>' + x.md + '</small></th>'; }).join('') + '</tr></thead><tbody>';
    for (var p = 1; p <= maxP; p++) {
      h += '<tr><th class="rowh">' + p + '교시</th>';
      cols.forEach(function (x) {
        var sub = (days[x.ymd] || [])[p - 1] || '', off = !!TTD && TTD.none(c.r, c.no, p, x.date), on = !off && (vis[x.d] || []).indexOf(p) >= 0;
        var cls = 'fs-cell' + (x.today ? ' today' : '') + (on ? ' come' : (sub || !c.week ? '' : ' empty'));
        var inner = (on ? '<b class="fs-come">이 교실</b>' : '') + '<span>' + esc(sub || (off ? '수업 없음' : c.week ? '' : '…')) + '</span>';
        h += edit && !off ? '<td><button type="button" class="' + cls + '" data-fs="v' + x.d + '-' + p + '" aria-pressed="' + on + '" aria-label="' + DAYS[x.d - 1] + '요일 ' + p + '교시' + (sub ? ' ' + esc(sub) : '') + (on ? ', 이 교실에 와요' : '') + '">' + inner + '</button></td>' : '<td><div class="' + cls + '">' + inner + '</div></td>';
      });
      h += '</tr>';
    }
    return h + '</tbody></table>';
  }
  function render() {
    var c = cur; if (!c) return;
    if (!F.room() || F.room() !== c.r) { close(); return; }
    var s = F.stu(c.r, c.no), nm = label(c.r, c.no), p = prof(c.r, c.no), n = F.count(c.r), body;
    var head = '<div class="m-head"><span class="m-title">지금 보는 친구</span><button type="button" class="m-x" data-close aria-label="닫기">' + X + '</button></div>' +
      '<div class="fs-top"><button type="button" class="fs-face" data-fs="char" aria-label="캐릭터 바꾸기">' + charHtml(c.r, c.no) + '<span class="fs-face-tip">캐릭터 바꾸기</span></button>' +
      '<div class="fs-who"><div class="fs-name"><b>' + esc(nm) + '</b><button type="button" class="fs-edit" data-fs="nick">수정</button></div>' +
      '<span class="fs-ban">' + (s ? '원반 ' + s.g + '학년 ' + s.c + '반' : '원반을 아직 안 정했어요') + '</span></div></div>';
    var sw = '<div class="fs-sw" role="group" aria-label="친구 바로 바꾸기">';
    for (var i = 1; i <= n; i++) sw += '<button type="button" class="fs-swb' + (i === c.no ? ' on' : '') + '" data-fs="s' + i + '" aria-label="' + esc(label(c.r, i)) + '로 바꾸기"' + (i === c.no ? ' aria-current="true"' : '') + '>' + charHtml(c.r, i) + '<span>' + esc(label(c.r, i)) + '</span></button>';
    sw += '</div>';
    if (c.mode === 'nick') {
      var d = c.nickDraft == null ? nm : c.nickDraft;
      body = '<div class="fs-panel"><label class="fs-lab" for="fsNick">별칭(' + NICK_MAX + '글자까지)</label>' +
        '<input id="fsNick" class="fs-input" type="text" maxlength="' + NICK_MAX + '" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(d) + '">' +
        '<p class="fs-note">학생 실명은 쓰지 마세요. 바꾼 별칭은 <b>이 기기에만</b> 남고 인터넷으로 나가지 않아요.</p>' +
        (c.warn ? '<p class="fs-warn" role="status">실명처럼 보여요. 그래도 저장했어요. 별칭으로 바꾸기를 권해요.</p>' : '') +
        '<div class="fs-btns"><button type="button" class="fs-b" data-fs="nickdef">기본 별칭(' + esc(NICK[chOf(c.r, c.no) - 1]) + ')으로</button><button type="button" class="fs-b" data-fs="back">닫기</button><button type="button" class="fs-b main" data-fs="nicksave">저장</button></div></div>';
    } else if (c.mode === 'char') {
      var grid = '<div class="fs-grid">';
      for (var k = 1; k <= IMG_N; k++) grid += '<button type="button" class="fs-gc' + (k === chOf(c.r, c.no) ? ' on' : '') + '" data-fs="c' + k + '" aria-label="캐릭터 ' + k + ', 기본 별칭 ' + NICK[k - 1] + '">' + charOnly(k) + '<span>' + NICK[k - 1] + '</span></button>';
      body = '<div class="fs-panel"><div class="fs-lab">닮은 캐릭터를 골라요</div>' + grid + '</div><p class="fs-note">별칭을 바꾸지 않았으면 캐릭터의 기본 별칭으로 바뀌어요.</p><div class="fs-btns"><button type="button" class="fs-b" data-fs="back">닫기</button></div></div>';
    } else if (c.mode === 'empty') {
      body = '<div class="fs-panel"><b class="fs-q">' + esc(nm) + ' 칸을 비울까요?</b><p class="fs-note">이 친구의 캐릭터·별칭·원반·오는 시간·하루 열기 묶음이 이 기기에서 지워지고 처음 모습이 돼요.</p>' +
        '<div class="fs-btns"><button type="button" class="fs-b" data-fs="back" data-focus>그대로 두기</button><button type="button" class="fs-b warn" data-fs="empty2">비우기</button></div></div>';
    } else {
      var tt = !s ? '<div class="fs-empty">원반을 정하면 원반 시간표가 여기에 나와요.</div>'
        : '<div class="fs-ttwrap">' + (c.mode === 'visit' ? '<p class="fs-note">이 교실에 오는 칸을 눌러요(다시 누르면 꺼져요). 다 고르면 「다 골랐어요」.</p>' : '') + tableHtml(c) + (c.wErr ? '<p class="fs-warn">' + esc(c.wErr) + '</p>' : '') + '</div>';
      body = tt + '<div class="fs-acts">' +
        (s ? (c.mode === 'visit' ? '<button type="button" class="fs-b main" data-fs="visitdone">다 골랐어요</button>' : '<button type="button" class="fs-b" data-fs="visit">이 교실 오는 시간 고르기</button>') : '') +
        '<button type="button" class="fs-b' + (s ? '' : ' main') + '" data-fs="ban">' + (s ? '원반 바꾸기' : '원반 정하기') + '</button>' +
        '<button type="button" class="fs-b main" data-fs="day">하루 열기</button>' +
        '<button type="button" class="fs-b" data-fs="teacher">선생님 화면으로</button>' +
        '<button type="button" class="fs-b quiet" data-fs="empty">이 친구 비우기</button></div>';
    }
    var html = head + sw + body;
    var box = D.getElementById('modalBox'), isOpen = box && B().modalName && B().modalName() === 'flagstudent';
    if (isOpen) { box.innerHTML = html; box.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { if (B().closeModal) B().closeModal(); }); }); }
    else if (B().openModal) B().openModal(html, { name: 'flagstudent', cls: 'fs-box', width: 1500, label: '지금 보는 친구 ' + nm });
    box = D.getElementById('modalBox');
    if (box && !box._fs) { box._fs = 1; box.addEventListener('click', onClick); box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'fsNick') { e.preventDefault(); act('nicksave'); } }); }
    var inp = D.getElementById('fsNick'); if (inp) { try { inp.focus({ preventScroll: true }); inp.select(); } catch (e) {} inp.addEventListener('input', function () { cur.nickDraft = inp.value; }); }
    var f = box && box.querySelector('[data-focus]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  function close() { cur = null; }
  function onClick(e) {
    if (!cur || !B().modalName || B().modalName() !== 'flagstudent') return;
    var b = e.target.closest && e.target.closest('[data-fs]'); if (!b) return;
    chime(); act(b.getAttribute('data-fs'));
  }
  var reopen = null;
  function act(k) {
    var c = cur; if (!c) return; var m;
    if (k === 'back') { c.mode = ''; c.warn = false; c.nickDraft = null; render(); return; }
    if ((m = /^s(\d+)$/.exec(k))) { var no = +m[1]; if (no !== c.no) { select(c.r, no); try { F.renderStrip(); } catch (x) {} cur = { r: c.r, no: no, mode: '' }; render(); loadWeek(); } return; }
    if (k === 'nick') { c.mode = 'nick'; c.nickDraft = null; c.warn = false; render(); return; }
    if (k === 'nickdef' || k === 'nicksave') {
      var p = prof(c.r, c.no), v = k === 'nickdef' ? '' : cleanNick(c.nickDraft == null ? label(c.r, c.no) : c.nickDraft);
      if (v === NICK[chOf(c.r, c.no) - 1]) v = '';
      putProf(c.r, c.no, { ch: p.ch, nick: v || undefined });
      repaint();
      if (v && looksReal(v)) { c.warn = true; c.nickDraft = v; render(); return; }
      c.mode = ''; c.warn = false; c.nickDraft = null; render(); return;
    }
    if (k === 'char') { c.mode = 'char'; render(); return; }
    if ((m = /^c(\d+)$/.exec(k))) { var ch = +m[1], pp = prof(c.r, c.no); if (ch >= 1 && ch <= IMG_N) putProf(c.r, c.no, { ch: ch, nick: pp.nick }); c.mode = ''; repaint(); return; }
    if (k === 'visit') { c.mode = 'visit'; render(); return; }
    if (k === 'visitdone') { c.mode = ''; render(); try { F.renderStrip(); } catch (x) {} return; }
    if ((m = /^v(\d)-(\d)$/.exec(k))) {
      var d = m[1], per = +m[2], vv = visit(c.r, c.no), a = (vv[d] || []).slice(), i = a.indexOf(per);
      if (i >= 0) a.splice(i, 1); else { a.push(per); a.sort(function (x, y) { return x - y; }); }
      if (a.length) vv[d] = a; else delete vv[d];
      putVisit(c.r, c.no, vv); render(); return;
    }
    if (k === 'ban') { // 원반 정하기·바꾸기는 깃발의 기존 창(js/flag-unset.js)을 써요. 창이 닫히면 학생 창으로 돌아와요.
      reopen = { r: c.r, no: c.no }; if (B().closeModal) B().closeModal(); cur = null;
      F.openStudent(c.r, c.no, null, F.stu(c.r, c.no) ? '' : 'pick'); watchDlg(); return;
    }
    if (k === 'day') { // 이 친구를 고른 채로 하루 열기(친구 묶음)
      select(c.r, c.no); if (B().closeModal) B().closeModal(); cur = null;
      setTimeout(function () { try { if (G.JMDayOpen) G.JMDayOpen.open(); } catch (x) {} }, 60); return;
    }
    if (k === 'teacher') { clear(); try { F.renderStrip(); } catch (x) {} if (B().closeModal) B().closeModal(); cur = null; return; }
    if (k === 'empty') { c.mode = 'empty'; render(); return; }
    if (k === 'empty2') {
      putProf(c.r, c.no, null); putVisit(c.r, c.no, null); putVisitOne(c.r, c.no);
      try { var st = rd(F.KEYS.students) || {}; if (st[c.r]) { delete st[c.r][c.no]; if (!Object.keys(st[c.r]).length) delete st[c.r]; } wr(F.KEYS.students, Object.keys(st).length ? st : null); } catch (x) {}
      try { var aw = rd(F.KEYS.away) || {}; if (aw[c.r]) { delete aw[c.r][c.no]; if (!Object.keys(aw[c.r]).length) delete aw[c.r]; } wr(F.KEYS.away, Object.keys(aw).length ? aw : null); } catch (x) {}
      try { if (G.JMDayOpen && G.JMDayOpen.dropKeys) G.JMDayOpen.dropKeys('flag-' + rIdx(c.r) + '-' + c.no); } catch (x) {}
      if (isSel(c.r, c.no)) clear();
      if (B().closeModal) B().closeModal(); cur = null; repaint(); return;
    }
  }
  function watchDlg() { // 원반 창(.fl-ov)이 닫히면 학생 창 다시 열기
    var t = setInterval(function () {
      if (D.querySelector('.fl-ov')) return;
      clearInterval(t); var r = reopen; reopen = null;
      if (r && F.room() === r.r) tap(r.r, r.no);
    }, 250);
  }
  // 공용 창이 다른 것으로 바뀌면 학생 창 상태를 놓아요
  setInterval(function () { if (cur && (!B().modalName || B().modalName() !== 'flagstudent')) cur = null; }, 1000);
  G.addEventListener('jm-class-change', function () { paint(); });
  G.addEventListener('storage', function (e) { if (!e.key || e.key.indexOf('jm-weather.flag.') >= 0) paint(); });

  // ───── 보는 날 바꾸기(「오늘 우리 교실」 날짜 단추) ─────
  // jm-weather.flag.day = { at: 바꾼 진짜 날짜, to: 보는 날짜 } — 진짜 날짜가 바뀌면(다음 날) 저절로 오늘로 돌아와요.
  // 시각(교시)은 지금 시각 그대로, 날짜만 바꿔요. 특수학급 화면(flag-*)에서만 쓰고 정문·공용 시계는 건드리지 않아요.
  var K_DAY = 'jm-weather.flag.day';
  function ymdS(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function realNow() { var d; try { var t = T(); if (t && t.now) d = t.now(); } catch (e) {} return d || (B().now ? B().now() : new Date()); }
  var peek = null; // 「교시마다 공부 정하기」에서만 잠깐 보는 날(저장하지 않아요. 닫으면 보던 날로)
  function dayTo() { if (peek) return peek === ymdS(realNow()) ? '' : peek; var o = rd(K_DAY); if (!o || !o.to || o.at !== ymdS(realNow())) return ''; return /^\d{4}-\d\d-\d\d$/.test(o.to) ? o.to : ''; }
  function dayApply(d) { var to = dayTo(); if (!to) return d; var x = new Date(d.getTime()); x.setFullYear(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10)); return x; }
  function daySet(to) { var real = ymdS(realNow()); wr(K_DAY, to && to !== real ? { at: real, to: to } : null); }
  G.JMFlagDay = { peek: function (to) { peek = to || null; }, apply: dayApply, get: dayTo, set: daySet, real: realNow, ymd: ymdS };

  G.JMFlagStudent = { tap: tap, open: open, select: select, clear: clear, sel: sel, isSel: isSel, label: label, charHtml: charHtml, charOnly: charOnly, chOf: chOf, prof: prof, putProf: putProf, visit: visit, putVisit: putVisit, visitOn: visitOn, visitOne: visitOne, putVisitOn: putVisitOn, repaint: repaint, dayKey: dayKey, drop: drop, NICK: NICK.slice(), IMG_N: IMG_N, NICK_MAX: NICK_MAX, looksReal: looksReal, cleanNick: cleanNick, _imgErr: imgErr,
    KEYS: { sel: K_SEL, prof: K_PROF, visit: K_VISIT } };
  paint();
  if (dayKey()) fire(); // 새로고침 뒤에도 고른 친구 묶음으로(하루 열기가 먼저 읽었을 수 있어요)
})(window);
