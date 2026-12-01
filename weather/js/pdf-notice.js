/*
 * pdf-notice.js — 교육 행사 계획(월간)·주간 안내·일일 안내 PDF → 안내 줄 초안 (관리자 화면에서만 씀)
 * ------------------------------------------------------------
 * - PDF 는 브라우저 안에서만 읽어요(pdf.js, Apache-2.0, lib/pdfjs/ 에 함께 둠 — CDN 안 씀).
 *   밖으로 보내는 것은 선생님이 확인하고 고른 줄뿐이에요(Apps Script 로).
 * - 담당 교사 이름 칸은 읽자마자 버려요(이름은 어디에도 남기지 않음).
 * - 규칙으로 나눠요: 글자 위치(x·y)로 표의 줄을 다시 짓고, 날짜·요일 칸, '*' 항목, 기간(11. 30.~12. 9.),
 *   괄호 안 시각·장소, 과정 낱말, 부서 칸을 찾아요. 대상(학생·교사·모두)은 낱말 규칙으로 정해요.
 * PdfNotice.extract(ArrayBuffer) → Promise<doc>,  PdfNotice.analyze(doc, { type, year, month }) → result
 */
(function (global) {
  'use strict';
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var LIB = 'lib/pdfjs/';
  var pdfjsP = null;

  /* ───────── pdf.js 불러오기 · 글자 꺼내기 ───────── */
  function abs(u) { return new URL(u, global.location ? global.location.href : 'file:///').href; }
  function loadPdfjs() {
    if (!pdfjsP) pdfjsP = import(abs(LIB + 'pdf.min.mjs')).then(function (m) { m.GlobalWorkerOptions.workerSrc = abs(LIB + 'pdf.worker.min.mjs'); return m; });
    return pdfjsP;
  }
  // doc = { pages:[{ w, h, items:[{ s, x, y, w, h }] }] }  (y 는 아래에서 위로, PDF 좌표)
  function extract(buf, pdfjsLib) {
    var lib = pdfjsLib ? Promise.resolve(pdfjsLib) : loadPdfjs();
    return lib.then(function (pdfjs) {
      var opts = { data: new Uint8Array(buf), cMapUrl: pdfjsLib ? undefined : abs(LIB + 'cmaps/'), cMapPacked: true, isEvalSupported: false };
      if (pdfjsLib && pdfjsLib.__cMapUrl) opts.cMapUrl = pdfjsLib.__cMapUrl;
      return pdfjs.getDocument(opts).promise;
    }).then(function (pdf) {
      var pages = [], n = Math.min(pdf.numPages, 20);
      function next(i) {
        if (i > n) return Promise.resolve({ pages: pages, numPages: pdf.numPages });
        return pdf.getPage(i).then(function (page) {
          var vp = page.getViewport({ scale: 1 });
          return page.getTextContent().then(function (tc) {
            pages.push({ w: vp.width, h: vp.height, items: tc.items.filter(function (it) { return it.str && it.str.trim(); }).map(function (it) {
              return { s: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: Math.abs(it.transform[3]) || it.height || 9 };
            }) });
            return next(i + 1);
          });
        });
      }
      return next(1);
    });
  }

  /* ───────── 줄 짓기: 같은 높이 글자 → 한 줄, 큰 틈 → 칸(segment) ───────── */
  function buildLines(page) {
    var its = page.items.slice().sort(function (a, b) { return b.y - a.y || a.x - b.x; });
    var lines = [];
    its.forEach(function (it) {
      var L = lines.length ? lines[lines.length - 1] : null;
      if (L && Math.abs(L.y - it.y) <= Math.max(2, it.h * 0.3)) L.items.push(it); else lines.push({ y: it.y, items: [it] });
    });
    lines.forEach(function (L) {
      L.items.sort(function (a, b) { return a.x - b.x; });
      var segs = [], cur = null, lh = 0;
      L.items.forEach(function (it) {
        lh = Math.max(lh, it.h);
        var gap = cur ? it.x - cur.x2 : 0;
        if (!cur || gap > Math.max(10, it.h * 1.3)) { cur = { x: it.x, x2: it.x + it.w, t: it.s }; segs.push(cur); }
        else { cur.t += (gap > it.h * 0.18 ? ' ' : '') + it.s; cur.x2 = it.x + it.w; }
      });
      segs.forEach(function (s) { s.t = s.t.replace(/\s+/g, ' ').replace(/(\d)\s+(교시|층|월|일|주|차|학년|시|분|반)/g, '$1$2').trim(); });
      L.segs = segs.filter(function (s) { return s.t; }); L.h = lh || 9;
      L.text = L.segs.map(function (s) { return s.t; }).join(' ');
    });
    return lines;
  }

  /* ───────── 낱말 규칙 ───────── */
  var TYPO = [[/원크숍/g, '워크숍'], [/웍샵|워크샵/g, '워크숍']];
  var HOLIDAYS = /^(신정|설날|설 연휴|삼일절|3\.1절|어린이날|부처님 ?오신 ?날|석가탄신일|현충일|광복절|추석|추석 연휴|개천절|한글날|성탄절|크리스마스|대체 ?공휴일|임시 ?공휴일|.*선거일?|.*공휴일)$/;
  var T_KW = /회의|워크숍|위원회|평가|연수|교직원|등록|협의회|컨설팅|점검|제출|마감|업무|전형|감사|출장|부장|교원|학부모 ?상담|합격자 ?발표|발표(?!회)|성적|생활기록|나이스|NEIS|결재|공문|예산|정산/;
  var B_KW = /(지진|안전|재난|화재|대피|성|보건|흡연|약물|교통|생명존중|자살예방|학교폭력|정보통신윤리)\s*교육|훈련|대피|건강검진/;
  var S_KW = /체험학습|아침마당|음악회|교육|대회|타자왕|학교사랑|방과후|종강|개강|공휴일|방학|축제|운동회|체육대회|졸업|입학식|소풍|공연|발표회|전시|캠프|수련|급식|생일|행사|놀이|만들기|영화|견학|입는 ?날|지참|준비물|체육복|도시락/;
  var NAME_SEG = /^[가-힣]{2,4}(\s*[,·]\s*[가-힣]{2,4})*$/;
  var DEPT_SEG = /(과정|기획|지원|안전|체험|정보|돌봄|교육|행정|보건|상담|교무|연구|학생|진로|부)$/;
  function fix(s) { TYPO.forEach(function (t) { s = s.replace(t[0], t[1]); }); return s; }
  function batchim(w) { var c = String(w).trim().slice(-1).charCodeAt(0); if (c < 0xAC00 || c > 0xD7A3) return /[136780lmnr]$/i.test(w); return (c - 0xAC00) % 28 !== 0; }
  function iga(w) { return w + (batchim(w) ? '이' : '가'); }
  function ieyo(w) { return w + (batchim(w) ? '이에요' : '예요'); }
  function eul(w) { return w + (batchim(w) ? '을' : '를'); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(y, m, d) { var x = new Date(y, m - 1, d); return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d ? y + pad(m) + pad(d) : ''; }
  function yearFor(m, ctx) { return ctx.month - m > 6 ? ctx.year + 1 : m - ctx.month > 6 ? ctx.year - 1 : ctx.year; }
  function dotDate(s) { return +s.slice(4, 6) + '.' + +s.slice(6, 8) + '.'; }
  function humanTime(s) {
    return s.replace(/(\d{1,2}):(\d{2})/g, function (_, h, m) { h = +h; return h + '시' + (+m ? ' ' + +m + '분' : ''); }).replace(/~\s*$/, '부터');
  }
  function stripNames(s) {
    return s.replace(/[(\[]?\s*담당(?:교사|자)?\s*[:：]?\s*[가-힣]{2,4}(?:\s*[,·]\s*[가-힣]{2,4})*\s*[)\]]?/g, '').replace(/\s{2,}/g, ' ').trim();
  }

  // 괄호 안 기간: "11. 30.~12. 9." "12월 8일 ~ 12월 10일" "-12. 21." "~12. 21."
  var R_RANGE = /^(\d{1,2})\s*[.월\/]\s*(\d{1,2})\s*[.일]?\s*[~∼\-–]\s*(?:(\d{1,2})\s*[.월\/]\s*)?(\d{1,2})\s*[.일]?$/;
  var R_UNTIL = /^[~∼\-–]\s*(\d{1,2})\s*[.월\/]\s*(\d{1,2})\s*[.일]?$/;

  /** 항목 한 줄 → { title, places[], start, end, rangeText } */
  function parseItem(raw, baseYmd, ctx) {
    var t = fix(stripNames(String(raw).replace(/^\s*[*＊]\s*/, '').trim()));
    var places = [], start = baseYmd, end = baseYmd, rangeText = '', m;
    if ((m = /^\(([^()]{1,20})\)\s*/.exec(t)) && !/^\d+$/.test(m[1])) { places.push(m[1].trim()); t = t.slice(m[0].length); }
    t = t.replace(/\(([^()]*)\)/g, function (all, inner) {
      if (/^\d{1,2}$/.test(inner.trim())) return all; // (1) 같은 차례 번호는 제목에 남겨요
      inner.split(/,\s+|，\s*/).forEach(function (p) {
        p = p.trim(); if (!p) return;
        var r;
        if ((r = R_RANGE.exec(p))) {
          var m1 = +r[1], d1 = +r[2], m2 = r[3] ? +r[3] : m1, d2 = +r[4];
          var s1 = ymd(yearFor(m1, ctx), m1, d1), s2 = ymd(yearFor(m2, ctx), m2, d2);
          if (s1 && s2 && s2 >= s1) { start = s1; end = s2; rangeText = dotDate(s1) + '~' + dotDate(s2); return; }
        }
        if ((r = R_UNTIL.exec(p))) {
          var s3 = ymd(yearFor(+r[1], ctx), +r[1], +r[2]);
          if (s3 && (!baseYmd || s3 >= baseYmd)) { end = s3; rangeText = '~' + dotDate(s3); return; }
        }
        places.push(p);
      });
      return ' ';
    }).replace(/\s+/g, ' ').trim();
    return { title: t, places: places, start: start, end: end, rangeText: rangeText };
  }

  function courseOf(title) {
    if (/전공/.test(title)) return '전공';
    if (/초저/.test(title)) return '초저';
    if (/초등/.test(title)) return '초등';
    if (/중학/.test(title)) return '중학';
    if (/고등/.test(title)) return '고등';
    return '전체';
  }
  function targetOf(title, holiday) {
    if (holiday) return { t: 'both', sure: true };
    if (T_KW.test(title)) return { t: 'teacher', sure: true };
    if (B_KW.test(title)) return { t: 'both', sure: true };
    if (S_KW.test(title)) return { t: 'student', sure: true };
    return { t: 'teacher', sure: false }; // 모르면 교사(학생 화면에 새지 않게)
  }

  function studentLine(it) {
    var title = it.title.replace(/^전체\s+/, ''), C = it.course;
    var places = it.places.map(function (p) { return humanTime(p.replace(/각반 교실/, '우리 반 교실').replace(/(\d),(\d)교시/, '$1·$2교시')); });
    var tail = places.length ? ' (' + places.join(', ') + ')' : '';
    if (it.holiday) return ieyo(title) + (/공휴|성탄|설|추석|날$|절$/.test(title) ? '. 학교에 오지 않는 날이에요' : '');
    if (/현장체험학습/.test(title)) {
      var who = C === '전공' ? '전공과' : C !== '전체' ? C + '과정' : '우리';
      return who + ' 친구들이 현장체험학습을 가요' + tail;
    }
    if (/지진/.test(title) && /교육/.test(title)) return '지진이 나면 어떻게 할까요? 지진 안전교육이 있어요' + tail;
    if (/\s*지참$/.test(title)) return eul(title.replace(/\s*지참$/, '')) + ' 가져와요' + tail;
    if (/종강$/.test(title)) return title.replace(/\s*종강$/, '') + ' 마지막 날이에요' + tail;
    if (/개강$/.test(title)) return title.replace(/\s*개강$/, '') + '을 시작해요' + tail;
    if (/의\s?날$|날$/.test(title)) return ieyo(title.replace(/의날$/, '의 날')) + tail;
    if (/(음악회|축제|대회|공연|발표회|전시회|운동회)$/.test(title)) return iga(title) + ' 열려요' + tail;
    if (/타자왕$/.test(title)) return title + ' 대회가 열려요' + tail;
    if (/방학$/.test(title)) return ieyo(title) + tail;
    return iga(title) + ' 있어요' + tail;
  }
  function teacherLine(it) {
    var parts = (it.rangeText ? [it.rangeText] : []).concat(it.places);
    return it.title + (parts.length ? ' (' + parts.join(', ') + ')' : '');
  }

  function finish(it, kindDefault) {
    var tg = targetOf(it.title, it.holiday);
    var row = {
      start: it.start || '', end: it.end || it.start || '', title: it.title, target: tg.t, course: courseOf(it.title),
      kind: it.holiday && HOLIDAYS.test(it.title) ? '공휴일' : kindDefault, place: it.places.join(', '), dept: it.dept || '',
      flags: (it.flags || []).slice(), pick: true, src: it.src || ''
    };
    if (!tg.sure) row.flags.push('대상을 정하지 못했어요(교사로 둠)');
    if (!row.start) row.flags.push('날짜를 찾지 못했어요');
    it.course = row.course;
    row.student = row.target === 'teacher' ? '' : studentLine(it);
    row.teacher = teacherLine(it);
    return row;
  }

  /* ───────── 제목에서 연·월·종류 ───────── */
  function detectHead(allLines) {
    var top = allLines.slice(0, 8).map(function (l) { return l.text; }).join(' ');
    var y = null, m = null, schoolYear = false, r;
    if ((r = /(\d{4})\s*학년도\s*(\d{1,2})\s*월/.exec(top))) { y = +r[1]; m = +r[2]; schoolYear = true; }
    else if ((r = /(\d{4})\s*년\s*(\d{1,2})\s*월/.exec(top))) { y = +r[1]; m = +r[2]; }
    else if ((r = /(\d{4})\s*[.\-]\s*(\d{1,2})\s*[.\-]\s*(\d{1,2})/.exec(top))) { y = +r[1]; m = +r[2]; }
    else if ((r = /(\d{1,2})\s*월/.exec(top))) { m = +r[1]; }
    if (y && m && schoolYear && m <= 2) y += 1; // 학년도 1·2월은 다음 해
    var type = /주간/.test(top) ? 'weekly' : /일일|오늘의 안내|하루 안내/.test(top) ? 'daily' : /행사\s*계획|월중|월간|교육\s*계획/.test(top) ? 'monthly' : '';
    var title = (allLines[0] && allLines[0].text) || '';
    return { year: y, month: m, type: type, title: title };
  }

  /* ───────── 월간 표 ───────── */
  function parseMonthly(pages, ctx) {
    var rows = [], warn = [];
    pages.forEach(function (pg, pi) {
      var lines = pg.lines;
      // 머리줄 찾기: '부 서', '담당/교사', '내 용'
      var deptX = null, namesX = null, headY = null, starX = Infinity;
      lines.forEach(function (L) {
        L.items.forEach(function (it, i) {
          var nx = L.items[i + 1];
          if (it.s === '부' && nx && nx.s === '서' && deptX == null) { deptX = it.x; headY = L.y; }
          if (/^부\s*서$/.test(it.s) && deptX == null) { deptX = it.x; headY = L.y; }
          if (/^(교사|담당|담당자|담당교사)$/.test(it.s.trim()) && namesX == null && (deptX == null || it.x > deptX)) { namesX = it.x; headY = headY == null ? L.y : Math.max(headY, L.y); }
        });
        L.segs.forEach(function (s) { if (/^[*＊]/.test(s.t)) starX = Math.min(starX, s.x); });
      });
      if (starX === Infinity) starX = pg.w * 0.2;
      var contentX = starX - 4;
      // 날짜 칸: 왼쪽 숫자 1~31 (+요일)
      var labels = [];
      lines.forEach(function (L) {
        if (headY != null && L.y >= headY - 1) return;
        var s0 = L.segs[0]; if (!s0 || s0.x > contentX) return;
        var m = /^(\d{1,2})(?:\s*([월화수목금토일]))?$/.exec(s0.t), wd = m && m[2];
        if (!m) return;
        if (!wd && L.segs[1] && /^[월화수목금토일]$/.test(L.segs[1].t) && L.segs[1].x < contentX) wd = L.segs[1].t;
        var d = +m[1]; if (d < 1 || d > 31) return;
        labels.push({ d: d, wd: wd || '', y: L.y });
      });
      if (!labels.length) return;
      var gaps = []; for (var i = 1; i < labels.length; i++) gaps.push(labels[i - 1].y - labels[i].y);
      gaps.sort(function (a, b) { return a - b; });
      var pitch = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 20;
      // 요일 확인(연·월이 맞는지)
      var bad = labels.filter(function (l) { return l.wd && ctx.year && ctx.month && WD[new Date(ctx.year, ctx.month - 1, l.d).getDay()] !== l.wd; }).length;
      if (bad > 2) warn.push('요일이 ' + bad + '곳에서 날짜와 맞지 않아요. 연도·월을 확인해 주세요.');
      // 항목 모으기(첫 날짜 칸보다 위쪽 머리줄은 빼요)
      var topY = Math.min(headY != null ? headY - 1 : Infinity, labels[0].y + pitch * 0.75);
      var items = [], deptAt = [];
      lines.forEach(function (L) {
        if (L.y >= topY) return;
        var content = [], hol = [];
        L.segs.forEach(function (s, si) {
          if (s.x < contentX) {
            if (/^\d{1,2}$/.test(s.t) || /^[월화수목금토일]$/.test(s.t) || /^\d{1,2}\s*[월화수목금토일]$/.test(s.t)) return;
            hol.push(s.t); return;           // 국가·사회 행사(절기) 칸
          }
          if (namesX != null && s.x >= namesX - 12) return;           // 담당 교사 이름: 버려요
          if (deptX != null && s.x >= deptX - 20) { deptAt.push({ y: L.y, t: s.t }); return; }
          if (deptX == null) {
            var last = si === L.segs.length - 1;
            if (last && NAME_SEG.test(s.t) && content.length) return;   // 이름처럼 보이는 끝 칸
            if (content.length && s.t.length <= 7 && DEPT_SEG.test(s.t) && !/^[*＊]/.test(s.t)) { deptAt.push({ y: L.y, t: s.t }); return; }
          }
          content.push(s.t);
        });
        hol.forEach(function (t) { items.push({ text: t, y: L.y, holiday: true, src: t }); });
        if (!content.length) return;
        var txt = content.join(' ');
        var parts = txt.split(/[*＊]/);
        var lead = parts.shift().trim();
        if (lead) {
          var prev = items.length ? items[items.length - 1] : null;
          if (HOLIDAYS.test(lead)) items.push({ text: lead, y: L.y, holiday: true, src: lead });
          else if (prev && !prev.holiday && prev.y - L.y <= L.h * 1.6) { prev.text += ' ' + lead; prev.src += ' ' + lead; }
          else items.push({ text: lead, y: L.y, flags: ['* 표시가 없는 줄이에요'], src: lead });
        }
        parts.forEach(function (p) { p = p.trim(); if (p) items.push({ text: p, y: L.y, src: '*' + p }); });
      });
      items.forEach(function (it) {
        var best = null, bd = Infinity;
        labels.forEach(function (l) { var dd = Math.abs(l.y - it.y); if (dd < bd) { bd = dd; best = l; } });
        it.flags = it.flags || [];
        if (!best || bd > pitch * 0.75) it.flags.push('어느 날짜인지 확실하지 않아요');
        var base = best && ctx.year && ctx.month ? ymd(ctx.year, ctx.month, best.d) : '';
        var dp = null, dd2 = Infinity;
        deptAt.forEach(function (x) { var k = Math.abs(x.y - it.y); if (k < dd2) { dd2 = k; dp = x; } });
        var p = parseItem(it.text, base, ctx);
        p.holiday = !!it.holiday; p.flags = it.flags; p.src = (best ? best.d + '일 ' : '') + it.src; p.dept = dp && dd2 <= 3 ? dp.t : '';
        if (p.title) rows.push(finish(p, '월간'));
      });
    });
    return { rows: rows, warn: warn };
  }

  /* ───────── 주간·일일: 날짜 머리줄 + 글머리 줄 ───────── */
  var R_DHEAD = [
    /^(?:[■□◆◇●○▶►※\-]\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(?:\(?\s*([월화수목금토일])(?:요일)?\s*\)?)?/,
    /^(?:[■□◆◇●○▶►※\-]\s*)?(\d{1,2})\s*[.\/]\s*(\d{1,2})\s*\.?\s*(?:\(\s*([월화수목금토일])\s*\))/,
    /^(?:[■□◆◇●○▶►※\-]\s*)?(\d{1,2})\s*일\s*\(\s*([월화수목금토일])\s*\)/
  ];
  var R_BULLET = /^\s*(?:[*＊\-–•○◦ㅇ·▪■□◆◇※●▶►]|\d{1,2}[.)]|[가-하][.)])\s*/;
  var SKIP = /^(구분|내용|비고|일시|날짜|요일|담당|담당자|장소|시간|대상|번호|순|비\s*고)(\s+(구분|내용|비고|일시|날짜|요일|담당|장소|시간|대상))*$/;
  function parseSimple(pages, ctx, type) {
    var rows = [], warn = [], cur = null, curWd = '';
    var title = ctx.titleText || '';
    // 일일 안내: 제목의 날짜를 쓰고, 없으면 첫 날짜 머리줄
    var r;
    if (type === 'daily' && (r = /(\d{1,2})\s*월\s*(\d{1,2})\s*일|(\d{4})\s*[.\-]\s*(\d{1,2})\s*[.\-]\s*(\d{1,2})|(\d{1,2})\s*\.\s*(\d{1,2})\s*\.\s*\(/.exec(title))) {
      var mm = +(r[1] || r[4] || r[6]), dd = +(r[2] || r[5] || r[7]);
      cur = ymd(r[3] ? +r[3] : yearFor(mm, ctx), mm, dd);
    }
    pages.forEach(function (pg) {
      pg.lines.forEach(function (L, li) {
        if (pg === pages[0] && li === 0) return; // 제목 줄
        var segs = L.segs.slice();
        // 끝 칸이 이름이면 버려요
        if (segs.length > 1 && NAME_SEG.test(segs[segs.length - 1].t) && segs[segs.length - 1].x > pg.w * 0.6) segs.pop();
        var text = stripNames(segs.map(function (s) { return s.t; }).join(' ')).trim();
        if (!text || SKIP.test(text)) return;
        var head = null;
        for (var i = 0; i < R_DHEAD.length && !head; i++) {
          var m = R_DHEAD[i].exec(text);
          if (m) {
            var mo = i === 2 ? ctx.month : +m[1], da = i === 2 ? +m[1] : +m[2], wd = i === 2 ? m[2] : m[3];
            var s = mo && ymd(yearFor(mo, ctx), mo, da);
            if (s) head = { s: s, wd: wd || '', rest: text.slice(m[0].length).replace(/^[\s:：\-–)]+/, '') };
          }
        }
        if (head) {
          cur = head.s; curWd = head.wd;
          if (curWd && WD[new Date(+cur.slice(0, 4), +cur.slice(4, 6) - 1, +cur.slice(6, 8)).getDay()] !== curWd) warn.push(cur.slice(4, 6) + '/' + cur.slice(6) + ' 요일이 맞지 않아요.');
          text = head.rest; if (!text) return;
        }
        if (!cur) return; // 날짜가 나오기 전 머리말
        var parts = text.split(/\s*[*＊•○◦▪]\s*/).map(function (x) { return x.replace(R_BULLET, '').trim(); }).filter(function (x) { return x.length >= 2; });
        parts.forEach(function (p) {
          if (/^(주간|일일)\s*안내|학년도|^서울정문학교$/.test(p)) return;
          var it = parseItem(p, cur, ctx);
          it.flags = []; it.src = p;
          if (!R_BULLET.test(text) && !head && !/[*＊•]/.test(L.text)) it.flags.push('글머리표가 없는 줄이에요');
          if (it.title) rows.push(finish(it, type === 'daily' ? '일일' : '주간'));
        });
      });
    });
    if (!rows.length) warn.push('날짜와 항목을 찾지 못했어요. 문서 종류를 바꿔 보거나 직접 입력해 주세요.');
    return { rows: rows, warn: warn };
  }

  /* ───────── 분석 ───────── */
  function analyze(doc, opts) {
    opts = opts || {};
    var pages = doc.pages.map(function (p) { return { w: p.w, h: p.h, lines: buildLines(p) }; });
    var all = [].concat.apply([], pages.map(function (p) { return p.lines; }));
    var head = detectHead(all);
    var now = new Date();
    var ctx = { year: +opts.year || head.year || now.getFullYear(), month: +opts.month || head.month || now.getMonth() + 1, titleText: head.title };
    var dayRows = all.filter(function (L) { return L.segs[0] && /^\d{1,2}(\s*[월화수목금토일])?$/.test(L.segs[0].t) && L.segs[0].x < (pages[0].w * 0.2); }).length;
    var auto = head.type || (dayRows >= 8 ? 'monthly' : 'weekly');
    var type = opts.type && opts.type !== 'auto' ? opts.type : auto;
    var sure = !!head.type || dayRows >= 8;
    var res = type === 'monthly' ? parseMonthly(pages, ctx) : parseSimple(pages, ctx, type);
    // 같은 날 같은 제목은 하나만
    var seen = {};
    res.rows = res.rows.filter(function (r) { var k = r.start + '|' + r.title.replace(/\s/g, ''); if (seen[k]) return false; seen[k] = true; return true; });
    if (!head.year || !head.month) res.warn.unshift('제목에서 연도·월을 찾지 못했어요. 위에서 고쳐 주세요.');
    return { type: type, autoType: auto, typeSure: sure, year: ctx.year, month: ctx.month, title: head.title, rows: res.rows, warnings: res.warn, lines: all.length };
  }

  /* ───────── 이미 있는 안내와 겹침 ───────── */
  function norm(s) { return fix(String(s || '')).replace(/\([^)]*\)/g, '').replace(/[\s·.,!?~'"\-]/g, ''); }
  function markDuplicates(rows, existing) {
    rows.forEach(function (r) {
      var k = norm(r.title);
      r.dup = (existing || []).some(function (e) {
        if (!e || !e.start) return false;
        var overlap = e.start <= (r.end || r.start) && (e.end || e.start) >= r.start;
        if (!overlap) return false;
        var ke = norm(e.title);
        return !!(k && ke && (k === ke || (k.length >= 3 && ke.indexOf(k) >= 0) || (ke.length >= 3 && k.indexOf(ke) >= 0)));
      });
      if (r.dup) r.pick = false;
    });
    return rows;
  }

  /* ───────── CSV(시트와 같은 칸) ───────── */
  var CSV_HEAD = ['id', '시작일', '종료일', '제목', '학생문구', '교사문구', '대상', '과정', '종류', '장소·시간', '담당부서', '표시', '입력자', '입력일시'];
  function iso(s) { return s ? s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8) : ''; }
  function toCsv(rows) {
    var q = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var at = new Date(), stamp = at.getFullYear() + '-' + pad(at.getMonth() + 1) + '-' + pad(at.getDate()) + ' ' + pad(at.getHours()) + ':' + pad(at.getMinutes());
    return '﻿' + [CSV_HEAD.join(',')].concat(rows.map(function (r, i) {
      return [ 'P' + (r.start || '').slice(2) + '-' + pad(i + 1), iso(r.start), iso(r.end || r.start), r.title, r.student, r.teacher, r.target, r.course, r.kind, r.place, r.dept, 'Y', 'PDF 가져오기', stamp ].map(q).join(',');
    })).join('\r\n');
  }

  global.PdfNotice = { extract: extract, analyze: analyze, markDuplicates: markDuplicates, toCsv: toCsv, loadPdfjs: loadPdfjs, _parseItem: parseItem, _buildLines: buildLines };
})(typeof window !== 'undefined' ? window : globalThis);
