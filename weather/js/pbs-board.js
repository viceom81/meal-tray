/*
 * pbs-board.js — 「정문 PBS 게시판」(긍정적행동지원 카드뉴스) · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------------
 *  · 학교 프로필(schools/<id>.js)에 pbsBoard 가 있을 때만 나와요. 정문 프로필에만 있고, 배봉 등 다른 학교에는 없어요(아무것도 안 해요).
 *      pbsBoard: { name: '정문 PBS 게시판', manifest: 'pbs/manifest.json', rect: {x,y,w,h} }   ← rect 는 무대(1920×1080) 좌표
 *  · 이번 달 자료는 pbs/manifest.json 한 곳(달·제목·PDF·쪽 수). 새 달은 tools/pbs-build.py 가 만들어요(docs/pbs-board.md).
 *  · 첫 화면이 느려지지 않게: 화면이 다 뜬 뒤 한가할 때 manifest(작은 json)와 표지 작은 쪽 그림 t1~tN(240px, 쪽당 약 10KB)만 받아요.
 *    큰 쪽 이미지(webp)는 창을 열 때 1쪽만 받고, 보는 쪽의 다음 쪽만 미리 받아요.
 *  · 누르면(썸네일 하나) 바로 큰 창: 쪽 이미지 크게 + 이전/다음 단추·쪽 번호·밀어 넘기기(스와이프)·방향키 + 「PDF 원본 열기」(새 탭)·「PDF 받기」.
 *    iframe 으로 PDF 를 끼우지 않아요(안드로이드 크롬·전자칠판에서 안 뜰 수 있어서) — 쪽 이미지가 기본이고 PDF 는 링크예요.
 *  · 창 열기·닫기는 JMBoard(app.js)의 기존 창 규칙을 그대로 써요. 사용 기록: UsageLog btn pbs_open · popup pbs_board · btn pbs_pdf_open / pbs_pdf_save
 *  · 큰 창 위쪽 「Step1 영상 보기」 → 영상 모음 창(JMBoard 창 이름 pbsvideo): pbs/videos.json(월·단계별 유튜브 id 목록, 교사용 구분)을 받아 와요.
 *    쉬움 앞 4개(큰 카드) → 「더 보기」로 나머지. 카드를 누르면 youtube-nocookie 임베드로 창 안에서 재생(열릴 때 자동재생 없음, 누르는 순간 시작).
 *    임베드가 막히면 「YouTube 에서 보기」 새 탭 링크(noopener). 영상 파일·썸네일은 저장소에 없어요(i.ytimg.com 썸네일 지연 로딩, 실패하면 글자 카드).
 *    교사용(teacher:true)은 관리자 모드(JMAdminMode) 기기의 「선생님 자료」 접힘 칸에서만 보여요.
 *    사용 기록: btn pbs_step1_video · popup pbs_video · btn pbs_video_play / pbs_video_more / pbs_video_yt / pbs_video_back (영상 주소는 기록 안 함)
 *  · 큰 창 머리 아래 한 줄 「Step1~4」 단추: 목록은 pbs/steps.json 한 곳(이름·주소·enabled), 못 받으면 코드 안 기본값. Step1=영상 창, 나머지는 새 탭(noopener) 링크,
 *    enabled:false·주소 이상·영상 목록 못 받음 → 흐린 「준비 중」 단추(누르면 쉬운 안내 한 줄). 사용 기록: btn pbs_step1_video / pbs_step2~4 / pbs_stepN_prep (단추 종류만)
 *  · 점검: ?pbsrect=x,y,w,h (자리 바꿔 보기, 저장 안 함)
 */
(function (global) {
  'use strict';
  var doc = global.document; if (!doc) return;
  var S = global.JMSchool, CFG = S && S.get ? S.get('pbsBoard', null) : null;
  if (!CFG || typeof CFG !== 'object') return;                // 정문 외 학교(프로필에 pbsBoard 없음): 아무것도 안 해요
  var NAME = String(CFG.name || '정문 PBS 게시판');
  var MANIFEST = String(CFG.manifest || 'pbs/manifest.json');
  var RECT = (function () {
    var r = CFG.rect || {}, o = { x: +r.x || 456, y: +r.y || 752, w: +r.w || 76, h: +r.h || 152 };
    try { var m = /^(-?\d+),(-?\d+),(\d+),(\d+)$/.exec(new URLSearchParams(global.location.search).get('pbsrect') || ''); if (m) o = { x: +m[1], y: +m[2], w: +m[3], h: +m[4] }; } catch (e) {}
    return o;
  })();
  var SLIDE_MS = 5000, man = null, root = null, page = 0, retry = 0, alive = false;

  function V(u) { return global.APP_V && !/^https?:/.test(u) ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + global.APP_V : u; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function log(t, d) { try { global.UsageLog && UsageLog.log(t, d); } catch (e) {} }
  function base() { return MANIFEST.replace(/[^\/]*$/, ''); }
  function dirUrl(f) { return base() + man.dir + '/' + f + (man.rev ? '?v=' + man.rev : ''); }   // 달 폴더 안 파일(다시 만들면 rev 가 바뀌어 새로 받아요)
  function altOf(i) { return (man.alts && man.alts[i]) || ''; }
  function validMan(m) {
    return m && typeof m === 'object' && /^[\w.-]+$/.test(m.dir || '') && /^[\w.-]+\.pdf$/i.test(m.pdf || '') && m.pages >= 1 && m.pages <= 12 && m.pages === Math.floor(m.pages);
  }

  // ───── 게시판(그림 층) ─────
  function build() {
    var host = doc.getElementById('sceneLayer'); if (!host || doc.getElementById('pbsBoard')) return;
    root = doc.createElement('div'); root.id = 'pbsBoard'; root.className = 'pbsb'; root.hidden = true;
    root.innerHTML = '<button type="button" class="hit" style="left:' + RECT.x + 'px;top:' + RECT.y + 'px;width:' + RECT.w + 'px;height:' + RECT.h + 'px">' +
      '<span class="pb-bezel"><i class="pb-screw a" aria-hidden="true"></i><i class="pb-screw b" aria-hidden="true"></i>' +
      '<span class="pb-screen"><span class="pb-slides"><img class="pb-s on" alt="" decoding="async" draggable="false"><img class="pb-s" alt="" decoding="async" draggable="false"></span>' +
      '<span class="pb-head" aria-hidden="true"><i></i></span><span class="pb-rule" aria-hidden="true"></span>' +
      '<span class="pb-dots" aria-hidden="true"></span></span></span><span class="pb-chip" aria-hidden="true">눌러요</span></button>';   // 「▶ 눌러요」는 화면 밖(아래)에 걸쳐요 — 글자 22px(css/tap-hint.css)
    host.appendChild(root);
    var hit = root.querySelector('.hit');
    hit.addEventListener('click', function () { log('btn', 'pbs_open'); open(); });
  }
  var tick = 0, cur = 0, front = 0;
  function tUrl(i) { return dirUrl('t' + (i + 1) + '.webp'); }
  function show() {
    if (!root || !man) return;
    var hit = root.querySelector('.hit'), im = root.querySelectorAll('.pb-s'), n = man.pages, d = '';
    root.querySelector('.pb-head i').textContent = 'PBS';   // 작은 화면에는 큰 글자 「PBS」만(예전 「정문 PBS · 12월」 9px 는 읽을 수 없었어요) — 달·약속 글은 누르면 큰 창에서
    root.querySelector('.pb-rule').textContent = man.rule || man.title || '';
    for (var k = 0; k < n; k++) d += '<b' + (k ? '' : ' class="on"') + '></b>';
    root.querySelector('.pb-dots').innerHTML = d;
    hit.setAttribute('aria-label', NAME + (man.rule ? ', 이달의 학교규칙: ' + man.rule : '') + '. 눌러서 크게 봐요');
    im[0].onload = function () { root.hidden = false; };           // 표지가 온 뒤에 보여서 빈 판이 깜빡이지 않아요
    im[0].onerror = function () { root.hidden = true; };
    cur = 0; front = 0; im[0].src = tUrl(0);
    if (n > 1) { clearInterval(tick); tick = setInterval(step, SLIDE_MS); }
  }
  function step() {   // 몇 초마다 부드럽게 다음 쪽(보이지 않거나 창이 열려 있으면 쉬어요, 움직임 줄이기 설정이면 안 넘겨요)
    if (!man || doc.hidden || (global.JMBoard && JMBoard.modalName && JMBoard.modalName()) || (global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var im = root.querySelectorAll('.pb-s'), nx = (cur + 1) % man.pages, back = 1 - front;
    im[back].onload = function () { im[back].classList.add('on'); im[front].classList.remove('on'); front = back; cur = nx; root.querySelectorAll('.pb-dots b').forEach(function (e, k) { e.classList.toggle('on', k === nx); }); };
    im[back].src = tUrl(nx);
  }
  function fetchMan() {
    fetch(V(MANIFEST), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).then(function (m) {
      if (!validMan(m)) throw new Error('bad manifest');
      man = m; build(); show();
    }).catch(function () { if (retry++ < 2) setTimeout(fetchMan, 60000 * retry); });   // 못 받으면 게시판을 안 보여요(다른 화면은 그대로) · 1~2분 뒤 다시
  }
  function later(fn) {   // 화면이 다 뜬 뒤 한가할 때
    var go = function () { if (global.requestIdleCallback) requestIdleCallback(fn, { timeout: 4000 }); else setTimeout(fn, 1500); };
    if (doc.readyState === 'complete') setTimeout(go, 1200); else global.addEventListener('load', function () { setTimeout(go, 1200); });
  }

  // ───── 큰 창 ─────
  var CHEV_L = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M30 6 12 24l18 18" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEV_R = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 6l18 18-18 18" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var AGAIN = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M38 24a14 14 0 1 1-5-10.7M36 5v10H26" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var TRAY_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="9" width="38" height="30" rx="6" fill="none" stroke="currentColor" stroke-width="5"/><path d="M5 22h38M21 22v17" fill="none" stroke="currentColor" stroke-width="5"/></svg>';
  var PLAY_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 8v32l26-16z" fill="currentColor"/></svg>';
  function box() { return doc.getElementById('modalBox'); }
  function inPbs() { return global.JMBoard && JMBoard.modalName && JMBoard.modalName() === 'pbs'; }
  function open() {
    if (!man || !global.JMBoard || !JMBoard.openModal) return;
    var n = man.pages, dots = '';
    for (var i = 0; i < n; i++) dots += '<button type="button" class="pbs-dot" data-pbs-go="' + i + '" aria-label="' + (i + 1) + '쪽' + (altOf(i) ? ', ' + esc(altOf(i)) : '') + '">' + (i + 1) + '</button>';
    var pdf = dirUrl(man.pdf), nm = esc(man.pdfName || man.pdf);
    var html = '<div class="m-head"><span class="m-title">' + esc(NAME) + '</span><span class="pbs-sub">' + esc(man.title || '') + '</span>' +
      '<button type="button" class="pbs-v1 alt pbs-tray" data-pbs-tray hidden aria-label="오늘의 식판 차리기">' + TRAY_SVG + '<span>오늘의 식판</span></button>' +
      '<button type="button" class="m-x" data-close aria-label="닫기">' + (JMBoard.X || '✕') + '</button></div>' +
      '<nav class="pbs-steps" aria-label="Step 고르기"></nav><p class="pbs-stepnote" role="status" aria-live="polite"></p>' +
      '<div class="pbs-stage">' +
        '<button type="button" class="pbs-nav prev" data-pbs="prev" aria-label="이전 쪽">' + CHEV_L + '<span>이전</span></button>' +
        '<div class="pbs-page" role="group" aria-label="카드뉴스 쪽"><img class="pbs-img" alt="" decoding="async" draggable="false"><p class="pbs-err" hidden>그림이 안 떠요. 아래 「PDF 원본 열기」를 눌러 보세요.</p></div>' +
        '<button type="button" class="pbs-nav next" data-pbs="next" aria-label="다음 쪽">' + CHEV_R + '<span>다음</span></button>' +
      '</div>' +
      '<div class="pbs-foot"><span class="pbs-count" aria-live="polite"></span><div class="pbs-dots" role="group" aria-label="쪽 고르기">' + dots + '</div>' +
        '<a class="pbs-btn" data-pbs-pdf="open" href="' + esc(pdf) + '" target="_blank" rel="noopener noreferrer">PDF 원본 열기</a>' +
        '<a class="pbs-btn alt" data-pbs-pdf="save" href="' + esc(pdf) + '" download="' + nm + '">PDF 받기</a></div>';
    page = 0;
    JMBoard.openModal(html, { name: 'pbs', cls: 'pbs-box', label: NAME, width: 1010 });
    bindBox(); go(0, true);
    log('popup', 'pbs_board');
    loadSteps().then(function (st) {
      if (!box() || !inPbs()) return;
      renderSteps(st);
      loadVideos().then(function (d) { var bt = box() && inPbs() && box().querySelector('[data-pbs-video]'); if (bt && !(d && d.list.length)) markPrep(bt); });   // 영상 목록을 못 받으면 Step1 은 흐린 「준비 중」
    });
    trayOn().then(function (on) { var bt = on && box() && inPbs() && box().querySelector('[data-pbs-tray]'); if (bt) bt.hidden = false; });
  }
  // 「오늘의 식판」 단추: 켜짐/꺼짐은 ../tray/data/pbs-link.json 의 enabled 한 곳(기본 꺼짐) — 급식판 쪽 「식사도구 활동」 단추와 같은 스위치.
  //   주소 뒤 ?pbslink=on(이 기기만 미리 보기)·?pbslink=off. 큰 창을 열 때 한 번만 받아요(첫 화면 요청 0). 급식판 차리기를 관리에서 껐으면(JMTray.enabled) 숨어요.
  var trayP = null;
  function trayOn() {
    if (trayP) return trayP;
    var q = ''; try { q = new URLSearchParams(global.location.search).get('pbslink') || ''; } catch (e) {}
    var tray = global.JMTray && JMTray.open && (!JMTray.enabled || JMTray.enabled());
    if (q === 'off' || !tray) return (trayP = Promise.resolve(false));
    if (q === 'on') return (trayP = Promise.resolve(true));
    trayP = fetch(V('../tray/data/pbs-link.json'), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).then(function (j) { return !!j && j.enabled === true; }).catch(function () { return false; });
    return trayP;
  }
  // ───── Step1~4 단추 (목록은 pbs/steps.json 한 곳, 못 받으면 아래 기본값) ─────
  var ICONS = {
    play: PLAY_SVG,
    think: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5a14 14 0 0 0-8 25.5V36h16v-5.5A14 14 0 0 0 24 5zM18 41h12" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    spoon: '<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="16" cy="15" rx="8" ry="10" fill="none" stroke="currentColor" stroke-width="4.5"/><path d="M16 25v18M34 5v38M30 5v12a4 4 0 0 0 8 0V5" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/></svg>',
    home: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 23L24 7l19 16M10 20v21h28V20M20 41V29h8v12" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bin: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 12h32M18 12V7h12v5M12 12l2 30h20l2-30M20 20v16M28 20v16" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  var STEPS_DEFAULT = { prepText: '준비 중이에요. 선생님이 곧 열어 줄 거예요.', backText: '새 탭에서 열렸어요. 다 하면 그 탭을 닫고 여기로 돌아와요.', steps: [
    { n: 1, kind: 'video', name: '영상 보기', card: '이야기 나눠요', icon: 'play', enabled: true },
    { n: 2, kind: 'link', name: '미리 생각해요', card: '생각해봐요', icon: 'think', url: 'think/?from=pbs', enabled: true },
    { n: 3, kind: 'link', name: '숟가락·젓가락', card: '실천해요', icon: 'spoon', url: 'utensil/?from=pbs', enabled: true },
    { n: 4, kind: 'link', name: '집에서도', card: '집에서도', icon: 'home', url: 'home/?from=pbs', enabled: true }] };
  var stepsP = null;
  function okUrl(u) { return /^https:\/\/[\w.-]+\.[a-z]{2,}(\/[^\s"'<>]*)?$/i.test(u) || (/^[\w][\w\/.-]*\/(\?[\w=&.-]*)?$/.test(u) && u.indexOf('..') < 0); }
  function cleanSteps(j) {
    var out = [], seen = {};
    (j && Array.isArray(j.steps) ? j.steps : []).forEach(function (s) {
      if (!s || !(s.n >= 1 && s.n <= 4) || seen[s.n]) return; seen[s.n] = 1;
      var kind = s.kind === 'video' ? 'video' : 'link', on = s.enabled !== false && (kind === 'video' || okUrl(String(s.url || '')));
      out.push({ n: s.n | 0, kind: kind, name: String(s.name || '').slice(0, 10), card: String(s.card || '').slice(0, 12), icon: ICONS[s.icon] ? s.icon : 'play', url: kind === 'link' ? String(s.url || '') : '', on: on });
    });
    out.sort(function (a, b) { return a.n - b.n; });
    return { prep: String((j && j.prepText) || STEPS_DEFAULT.prepText).slice(0, 60), back: String((j && j.backText) || STEPS_DEFAULT.backText).slice(0, 70), list: out.length ? out : cleanSteps(STEPS_DEFAULT).list };
  }
  function loadSteps() {   // 큰 창을 열 때 작은 json 한 번(첫 화면 요청 0). 못 받으면 기본값
    if (stepsP) return stepsP;
    stepsP = fetch(V(base() + 'steps.json'), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).then(cleanSteps).catch(function () { stepsP = null; return cleanSteps(STEPS_DEFAULT); });
    return stepsP;
  }
  var stepsCfg = null;
  function renderSteps(st) {
    var nav = box() && box().querySelector('.pbs-steps'); if (!nav) return; stepsCfg = st;
    nav.innerHTML = st.list.map(function (s) {
      var lab = 'Step' + s.n + (s.card ? ' ' + s.card : '') + ', ' + s.name + (s.on ? '' : ' (준비 중)'), inner = '<i class="ps-ic">' + ICONS[s.icon] + '</i><span class="ps-tx"><small>Step' + s.n + '</small> <b>' + esc(s.name) + '</b></span>', cls = 'pbs-step s' + s.n + (s.on ? '' : ' prep');
      if (s.on && s.kind === 'link') return '<a class="' + cls + '" data-pbs-step="' + s.n + '" href="' + esc(/^https:/.test(s.url) ? s.url : V(base() + s.url)) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(lab + '. 새 탭에서 열려요') + '">' + inner + '</a>';
      return '<button type="button" class="' + cls + '" data-pbs-step="' + s.n + '"' + (s.kind === 'video' ? ' data-pbs-video' : '') + (s.on ? '' : ' aria-disabled="true"') + ' aria-label="' + esc(lab) + '">' + inner + '</button>';
    }).join('');
  }
  function markPrep(bt) { bt.classList.add('prep'); bt.setAttribute('aria-disabled', 'true'); }
  function stepNote(t) { var n = box() && box().querySelector('.pbs-stepnote'); if (n) n.textContent = t || ''; }
  function bindBox() {
    var b = box(); if (!b) return;
    if (!b.__pbsBound) { b.__pbsBound = true; b.addEventListener('click', function (e) {   // #modalBox 는 늘 같은 칸이라 한 번만 붙여요(열 때마다 붙이면 한 번 눌러도 여러 쪽 넘어가요)
      if (!inPbs()) return;
      var t = e.target.closest ? e.target.closest('[data-pbs],[data-pbs-go],[data-pbs-pdf],[data-pbs-step],[data-pbs-tray]') : null; if (!t) return;
      if (t.hasAttribute('data-pbs-tray')) { log('btn', 'pbs_tray'); try { global.JMTray && JMTray.open(); } catch (x) {} return; }   // 상황판 안 창(iframe)으로 열어요(상황판을 떠나지 않아요)
      if (t.hasAttribute('data-pbs-step')) {
        var n = +t.getAttribute('data-pbs-step');
        if (t.classList.contains('prep')) { log('btn', 'pbs_step' + n + '_prep'); stepNote(stepsCfg ? stepsCfg.prep : STEPS_DEFAULT.prepText); e.preventDefault(); return; }
        if (t.hasAttribute('data-pbs-video')) { log('btn', 'pbs_step1_video'); stepNote(''); openVideo(); return; }
        log('btn', 'pbs_step' + n); stepNote(stepsCfg ? stepsCfg.back : STEPS_DEFAULT.backText); return;   // 새 탭(noopener 링크)은 그대로 열려요
      }
      if (t.hasAttribute('data-pbs-pdf')) { log('btn', 'pbs_pdf_' + t.getAttribute('data-pbs-pdf')); return; }
      if (t.hasAttribute('data-pbs-go')) { go(+t.getAttribute('data-pbs-go')); return; }
      var d = t.getAttribute('data-pbs');
      if (d === 'prev') go(page - 1); else if (d === 'next') go(page + 1 >= man.pages ? 0 : page + 1);
    }); }
    var pg = b.querySelector('.pbs-page'), x0 = 0, y0 = 0, id = null;   // 밀어 넘기기: 왼쪽으로 밀면 다음, 오른쪽으로 밀면 이전
    pg.addEventListener('pointerdown', function (e) { id = e.pointerId; x0 = e.clientX; y0 = e.clientY; });
    pg.addEventListener('pointerup', function (e) {
      if (id !== e.pointerId) return; id = null;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) { if (dx < 0) go(page + 1 >= man.pages ? 0 : page + 1); else go(page - 1); }
    });
    pg.addEventListener('pointercancel', function () { id = null; });
  }
  function go(i, first) {
    var b = box(); if (!b || !man) return;
    i = Math.max(0, Math.min(man.pages - 1, i)); page = i;
    var im = b.querySelector('.pbs-img'), err = b.querySelector('.pbs-err'), pg = b.querySelector('.pbs-page');
    if (!im) return;
    err.hidden = true; pg.classList.add('loading');
    // 1쪽을 열 때는 이미 받아 둔 표지 썸네일을 먼저 깔아서 빈 칸이 안 보여요
    pg.style.backgroundImage = i === 0 ? 'url("' + dirUrl('t1.webp') + '")' : 'none';
    im.onload = function () { if (page === i) { pg.classList.remove('loading'); preload(i + 1); } };
    im.onerror = function () { if (page === i) { pg.classList.remove('loading'); err.hidden = false; im.removeAttribute('src'); } };
    im.alt = (i + 1) + '쪽' + (altOf(i) ? ', ' + altOf(i) : '');
    im.src = dirUrl('p' + (i + 1) + '.webp');
    b.querySelector('.pbs-count').textContent = (i + 1) + ' / ' + man.pages;
    b.querySelector('.pbs-nav.prev').disabled = i === 0;
    var nx = b.querySelector('.pbs-nav.next'), last = i === man.pages - 1;
    nx.innerHTML = (last ? AGAIN : CHEV_R) + '<span>' + (last ? '처음' : '다음') + '</span>';
    nx.setAttribute('aria-label', last ? '처음 쪽으로' : '다음 쪽');
    b.querySelectorAll('.pbs-dot').forEach(function (d, k) { d.classList.toggle('on', k === i); if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
  }
  function preload(i) { if (man && i >= 0 && i < man.pages) { var m = new Image(); m.src = dirUrl('p' + (i + 1) + '.webp'); } }
  doc.addEventListener('keydown', function (e) {
    if (!inPbs() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') { go(page + 1 >= man.pages ? 0 : page + 1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { go(page - 1); e.preventDefault(); }
  });

  // ───── Step1 영상 모음 창 ─────
  var vids = null, vidP = null, vplay = -1, vobs = null, YT_EMB = 'https://www.youtube-nocookie.com/embed/';
  function cleanVid(v, cats) {
    var file = /^[a-z0-9][a-z0-9-]{0,40}\.mp4$/.test(String(v && v.file || '')) ? v.file : '';   // 우리가 만든 영상(pbs/video/<file>) — 유튜브 id 대신
    if (!v || (!file && !/^[\w-]{11}$/.test(String(v.id || '')))) return null;
    return { id: file ? '' : v.id, file: file, title: String(v.title || '영상').slice(0, 60), channel: String(v.channel || '').slice(0, 40), note: String(v.note || '').slice(0, 30), cat: cats[v.cat] ? v.cat : 'manner', teacher: !!v.teacher };
  }
  function loadVideos() {   // pbs/videos.json 한 곳. 이번 달(manifest.month)이 없으면 가장 가까운 지난 달 목록을 써요
    if (vidP) return vidP;
    vidP = fetch(V(base() + 'videos.json'), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).then(function (j) {
      var cats = j.cats || {}, ms = j.months || {}, keys = Object.keys(ms).sort(), k = ms[man.month] ? man.month : keys.filter(function (x) { return x <= man.month; }).pop() || keys[keys.length - 1];
      var st = k && ms[k] && ms[k].step1; if (!st || !Array.isArray(st.videos)) throw new Error('no step1');
      var seen = {}, list = [];
      st.videos.forEach(function (v) { var c = cleanVid(v, cats), k = c && (c.id || c.file); if (c && !seen[k]) { seen[k] = 1; list.push(c); } });
      var stu = list.filter(function (v) { return !v.teacher; }), easy = Math.max(1, Math.min(stu.length, +st.easy || 4));
      vids = { title: st.title || 'Step1', cats: cats, stu: stu, easy: easy, teacher: list.filter(function (v) { return v.teacher; }), list: list, month: k };
      return vids;
    }).catch(function () { vidP = null; return null; });
    return vidP;
  }
  function isTeacher() { try { return !!(global.JMAdminMode && JMAdminMode.on()); } catch (e) { return false; } }
  function vcard(v, i, big) {
    var meta = (v.channel ? v.channel : '') + (v.channel && v.note ? ' · ' : '') + (v.note || '');
    return '<button type="button" class="pv-card' + (big ? ' big' : '') + '" data-pv="' + i + '" data-cat="' + esc(v.cat) + '" aria-label="' + esc(v.title) + ', ' + esc(vids.cats[v.cat] || '') + '. 누르면 영상이 나와요">' +
      '<span class="pv-th' + (v.file ? ' noimg' : '') + '"><span class="pv-fb" aria-hidden="true">' + esc(v.title) + '</span>' + (v.file ? '' : '<img src="https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">') + '<i class="pv-pl">' + PLAY_SVG + '</i></span>' +
      '<span class="pv-chip">' + esc(vids.cats[v.cat] || '') + '</span><b class="pv-name">' + esc(v.title) + '</b>' + (meta ? '<span class="pv-meta">' + esc(meta) + '</span>' : '') + '</button>';
  }
  function vhead() {
    return '<div class="m-head"><span class="m-title">Step1 영상 보기</span><span class="pbs-sub">이야기 나눠요 · 보고 싶은 영상을 눌러요</span>' +
      '<button type="button" class="pbs-v1 alt" data-pv-back aria-label="카드뉴스로 돌아가기">' + CHEV_L + '<span>카드뉴스</span></button>' +
      '<button type="button" class="m-x" data-close aria-label="닫기">' + (JMBoard.X || '✕') + '</button></div>';
  }
  function openVideo() {
    if (!global.JMBoard || !JMBoard.openModal) return;
    loadVideos().then(function (d) {
      if (!d) return;
      vplay = -1;
      JMBoard.openModal(vhead() + '<div class="pv-body"></div>', { name: 'pbsvideo', cls: 'pbsv-box', label: 'Step1 영상 보기', width: 1500 });
      listView(); watchVideo();
      log('popup', 'pbs_video');
      setTimeout(function () { if (inVideo() && JMBoard.sayOn && JMBoard.sayOn()) JMBoard.speak('Step1 영상이에요. 보고 싶은 영상을 눌러 봐요.'); }, 700);
    });
  }
  function inVideo() { return global.JMBoard && JMBoard.modalName && JMBoard.modalName() === 'pbsvideo'; }
  function listView() {
    var b = box(), body = b && b.querySelector('.pv-body'); if (!body || !vids) return;
    stopVideo();
    var d = vids, easy = d.stu.slice(0, d.easy), more = d.stu.slice(d.easy), h = '<div class="pv-list">';
    h += '<div class="pv-grid easy">' + easy.map(function (v, i) { return vcard(v, i, true); }).join('') + '</div>';
    if (more.length) {
      h += '<button type="button" class="pv-more" data-pv-more aria-expanded="false"><span>더 보기 (' + more.length + '개)</span></button>' +
        '<div class="pv-grid rest" hidden>' + more.map(function (v, i) { return vcard(v, d.easy + i, false); }).join('') + '</div>';
    }
    if (d.teacher.length && isTeacher()) {
      h += '<details class="pv-teach"><summary>선생님 자료 (학생에게는 안 보여요)</summary><div class="pv-grid rest">' + d.teacher.map(function (v, i) { return vcard(v, 1000 + i, false); }).join('') + '</div></details>';
    }
    h += '<p class="pv-src">' + (d.stu.some(function (v) { return v.id; }) ? '출처: YouTube · 영상은 YouTube 에서 가져와 보여 줘요' : '정문학교에서 만든 영상이에요') + '</p></div>';
    body.innerHTML = h;
    body.querySelectorAll('.pv-th img').forEach(function (im) { im.addEventListener('error', function () { im.parentNode.classList.add('noimg'); im.remove(); }); });
  }
  function vOf(i) { return i >= 1000 ? vids.teacher[i - 1000] : vids.stu[i]; }
  function playView(i) {
    var b = box(), body = b && b.querySelector('.pv-body'), v = vids && vOf(i); if (!body || !v) return;
    vplay = i;
    var src = YT_EMB + v.id + '?rel=0&modestbranding=1&playsinline=1&autoplay=1', yt = 'https://www.youtube.com/watch?v=' + v.id;
    var nxt = i < 1000 && i + 1 < vids.stu.length;
    body.innerHTML = '<div class="pv-play"><div class="pv-frame">' + (v.file
      ? '<video src="' + esc(V(base() + 'video/' + v.file)) + '" title="' + esc(v.title) + '" controls autoplay playsinline preload="auto"></video>'
      : '<iframe src="' + src + '" title="' + esc(v.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>') + '</div>' +
      '<div class="pv-cap"><span class="pv-chip" data-cat="' + esc(v.cat) + '">' + esc(vids.cats[v.cat] || '') + '</span><b class="pv-ptitle">' + esc(v.title) + '</b>' + (v.channel ? '<span class="pv-meta">' + esc(v.channel) + '</span>' : '') + '</div>' +
      '<div class="pv-acts"><button type="button" class="pbs-btn alt pv-act" data-pv-list>목록으로</button>' +
        (nxt ? '<button type="button" class="pbs-btn alt pv-act" data-pv-next>다음 영상</button>' : '') +
        (v.file ? '' : '<a class="pbs-btn pv-act" data-pv-yt href="' + esc(yt) + '" target="_blank" rel="noopener noreferrer">YouTube 에서 보기</a>') + '</div>' +
      '<p class="pv-src">' + (v.file ? '정문학교에서 만든 영상이에요' : '영상이 안 나오면 「YouTube 에서 보기」를 눌러요 · 출처: YouTube') + '</p></div>';
    try { if (JMBoard.duck) JMBoard.duck(true); } catch (e) {}      // 영상 소리가 잘 들리게 배경 소리·음성 안내를 잠시 꺼요
  }
  function stopVideo() {   // 창이 닫히거나 목록으로 돌아가면 영상을 끄고(소리가 계속 나지 않게) 배경 소리를 되돌려요
    var b = box(), f = b && b.querySelector('.pv-frame iframe, .pv-frame video'), was = vplay >= 0;
    if (f) { try { if (f.pause) f.pause(); } catch (e) {} f.src = 'about:blank'; f.remove(); }
    vplay = -1;
    if (was) { try { if (JMBoard.duck) JMBoard.duck(false); } catch (e) {} }
  }
  function watchVideo() {
    if (vobs || !global.MutationObserver) return;
    var m = doc.getElementById('modal'); if (!m) return;
    vobs = new MutationObserver(function () { if (!inVideo() && vplay >= 0) stopVideo(); });
    vobs.observe(m, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true });   // 같은 칸에 observe 를 두 번 부르면 앞 설정이 덮여서 한 번에
  }
  doc.addEventListener('click', function (e) {
    if (!inVideo() || !e.target.closest) return;
    var t = e.target.closest('[data-pv],[data-pv-more],[data-pv-list],[data-pv-next],[data-pv-yt],[data-pv-back]'); if (!t) return;
    if (t.hasAttribute('data-pv')) { try { JMBoard.chime && JMBoard.chime(); } catch (x) {} log('btn', 'pbs_video_play'); playView(+t.getAttribute('data-pv')); }
    else if (t.hasAttribute('data-pv-more')) {
      var r = box().querySelector('.pv-list > .pv-grid.rest'), was = r && !r.hidden;
      if (r) { r.hidden = !!was; t.setAttribute('aria-expanded', was ? 'false' : 'true'); t.querySelector('span').textContent = was ? '더 보기 (' + (vids.stu.length - vids.easy) + '개)' : '접기'; if (!was) { log('btn', 'pbs_video_more'); r.scrollIntoView({ block: 'nearest' }); } }
    }
    else if (t.hasAttribute('data-pv-list')) { log('btn', 'pbs_video_back'); listView(); }
    else if (t.hasAttribute('data-pv-next')) { log('btn', 'pbs_video_play'); var n = vplay + 1; stopVideo(); playView(n); }
    else if (t.hasAttribute('data-pv-yt')) log('btn', 'pbs_video_yt');
    else if (t.hasAttribute('data-pv-back')) { log('btn', 'pbs_video_back'); stopVideo(); open(); }
  });

  global.JMPbs = { open: open, openVideo: openVideo, info: function () { return man; }, page: function () { return page; }, videos: function () { return vids; } };
  later(fetchMan);
})(window);
