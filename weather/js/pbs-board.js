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
      '<span class="pb-dots" aria-hidden="true"></span><span class="pb-chip" aria-hidden="true">눌러서 보기</span></span></span></button>';
    host.appendChild(root);
    var hit = root.querySelector('.hit');
    hit.addEventListener('click', function () { log('btn', 'pbs_open'); open(); });
  }
  var tick = 0, cur = 0, front = 0;
  function tUrl(i) { return dirUrl('t' + (i + 1) + '.webp'); }
  function show() {
    if (!root || !man) return;
    var hit = root.querySelector('.hit'), im = root.querySelectorAll('.pb-s'), n = man.pages, d = '';
    root.querySelector('.pb-head i').textContent = '정문 PBS · ' + (man.label || '');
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
  function box() { return doc.getElementById('modalBox'); }
  function inPbs() { return global.JMBoard && JMBoard.modalName && JMBoard.modalName() === 'pbs'; }
  function open() {
    if (!man || !global.JMBoard || !JMBoard.openModal) return;
    var n = man.pages, dots = '';
    for (var i = 0; i < n; i++) dots += '<button type="button" class="pbs-dot" data-pbs-go="' + i + '" aria-label="' + (i + 1) + '쪽' + (altOf(i) ? ', ' + esc(altOf(i)) : '') + '">' + (i + 1) + '</button>';
    var pdf = dirUrl(man.pdf), nm = esc(man.pdfName || man.pdf);
    var html = '<div class="m-head"><span class="m-title">' + esc(NAME) + '</span><span class="pbs-sub">' + esc(man.title || '') + '</span>' +
      '<button type="button" class="m-x" data-close aria-label="닫기">' + (JMBoard.X || '✕') + '</button></div>' +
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
  }
  function bindBox() {
    var b = box(); if (!b) return;
    b.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-pbs],[data-pbs-go],[data-pbs-pdf]') : null; if (!t) return;
      if (t.hasAttribute('data-pbs-pdf')) { log('btn', 'pbs_pdf_' + t.getAttribute('data-pbs-pdf')); return; }
      if (t.hasAttribute('data-pbs-go')) { go(+t.getAttribute('data-pbs-go')); return; }
      var d = t.getAttribute('data-pbs');
      if (d === 'prev') go(page - 1); else if (d === 'next') go(page + 1 >= man.pages ? 0 : page + 1);
    });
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

  global.JMPbs = { open: open, info: function () { return man; }, page: function () { return page; } };
  later(fetchMan);
})(window);
