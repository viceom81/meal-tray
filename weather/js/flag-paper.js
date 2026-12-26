/*
 * flag-paper.js — 특수학급이 있는 학교 전용 종이 인쇄 세 가지(정문은 받지 않아요)
 * ------------------------------------------------------------------------------------
 *   home 담임 선생님께 드리는 한 장(A4) · card 아이가 들고 다니는 시간표 카드 · note 알림장
 * 이름: 상황판은 학생 이름을 몰라요. 종이에는 「이름」 빈 줄만 있고, 별칭도 넣지 않아요 — 인쇄한 뒤 손으로 써요.
 * 저장·보내기: 없어요. 인쇄만 해요(파일로 남기려면 인쇄 창에서 PDF 를 골라요).
 * 시간: 친구 학년의 종(js/flag-kit.js)으로 「갈 때 · 올 때」를 적어요. 과목은 나이스 시간표(못 받으면 빈칸).
 * API: window.JMFlagPaper { open({ back, no }), note({ back, no }) }
 */
(function (G) {
  'use strict';
  var D = G.document, KT = G.JMFlagKit; if (!KT) return;
  var esc = KT.esc, DAYS = ['월', '화', '수', '목', '금'];
  var CSS = '@page{size:A4;margin:0}*{box-sizing:border-box;margin:0}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:500 11pt/1.45 "JMF Pretendard","Malgun Gothic",sans-serif;color:#1d1d1f;letter-spacing:-.02em;word-break:keep-all;background:#fff}' +
    '.pg{width:210mm;height:296.5mm;padding:16mm 17mm;page-break-after:always;overflow:hidden;position:relative;display:flex;flex-direction:column}.pg:last-child{page-break-after:auto}h1{font-size:21pt;letter-spacing:-.04em;line-height:1.25}h2{font-size:12.5pt;margin:7mm 0 2.5mm}.sub{color:#5f6067;margin-top:1.5mm}' +
    '.nm{display:flex;gap:10mm;margin-top:7mm;font-size:13pt;align-items:flex-end}.nm i{display:inline-block;width:52mm;border-bottom:1px solid #1d1d1f;height:8mm}table{width:100%;border-collapse:separate;border-spacing:1.2mm;table-layout:fixed;margin:0 -1.2mm}th{font-weight:700;font-size:10.5pt;padding:1.4mm 0}td{height:12.5mm;border-radius:2.4mm;background:#f3f4f6;text-align:center;font-size:10.5pt;line-height:1.2;padding:0 1mm}td.on{background:#dcebe1;font-weight:700;box-shadow:inset 0 0 0 .5mm #3f7f5c}td.on::before{content:"● ";color:#3f7f5c}td.no{background:none}' +
    '.go{display:grid;grid-template-columns:repeat(5,1fr);gap:2.4mm}.go div{border-radius:3mm;background:#f3f4f6;padding:3mm;font-size:10pt;min-height:20mm}.go b{display:block;font-size:11.5pt;margin-bottom:1mm}.go span{display:block}.ln{border-bottom:1px solid #c9cdd4;height:9.5mm}.ft{margin-top:auto;padding-top:4mm;color:#5f6067;font-size:9pt}' +
    '.cards{display:grid;grid-template-columns:1fr 1fr;gap:0;margin:-6mm -7mm}.cd{height:88mm;padding:6mm;border:1px dashed #b4b7be;display:flex;flex-direction:column}.cd header{display:flex;align-items:center;gap:3mm;font-size:12pt;font-weight:700;margin-bottom:2mm}.cd header img,.cd header svg{height:15mm;width:12mm;object-fit:contain}.cd header i{flex:1;border-bottom:1px solid #1d1d1f;height:6mm}.cd td{height:7.6mm;font-size:8.5pt;border-radius:1.6mm;color:#5f6067}.cd td.on{color:#1d1d1f}.cd td.on::before{content:""}.cd th{font-size:9pt;padding:0}.cd th small{display:block;font-weight:500;font-size:6.6pt;color:#5f6067;line-height:1.1}.cd table{border-spacing:.7mm;margin:0}.cd th:first-child{width:14mm}.cd footer{margin-top:auto;font-size:8.5pt;display:flex;gap:4mm}.cd footer span::before{content:"";display:inline-block;width:3mm;height:3mm;border-radius:.8mm;margin-right:1mm;background:#f3f4f6;border:1px solid #c9cdd4}.cd footer .on::before{background:#dcebe1;border-color:#3f7f5c}' +
    '.nt{height:143mm;padding:4mm 0 8mm;display:flex;flex-direction:column}.nt+.nt{border-top:1px dashed #b4b7be;padding-top:12mm}.nt ul{list-style:none;padding:0;margin-top:6mm}.nt li{font-size:15pt;padding:2.6mm 0 2.6mm 9mm;border-bottom:1px solid #e3e4e8;position:relative}.nt li::before{content:"";position:absolute;left:0;top:4.2mm;width:5mm;height:5mm;border-radius:1.4mm;border:1px solid #8a8d96}.nt .bx{margin-top:auto;display:flex;gap:6mm;font-size:11pt}.nt .bx div{flex:1;border-bottom:1px solid #c9cdd4;height:10mm}';
  function wrap(html) {
    var base = D.baseURI, font = '';
    try { [].forEach.call(D.styleSheets, function (s) { if (/flag-kit\.css/.test(s.href || '')) [].forEach.call(s.cssRules, function (r) { if (r.type === 5) font += r.cssText.replace(/url\("?([^")]+)"?\)/g, function (_, u) { return 'url("' + new URL(u, s.href).href + '")'; }); }); }); } catch (e) {}
    return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>특수학급 인쇄</title><base href="' + esc(base) + '"><style>' + font + CSS + '</style></head><body>' + html + '</body></html>';
  }
  function hm(m) { return KT.hm(m); }
  function dayRows(r, no, i) { // 이번 주 i번째 날(월=0)의 날짜
    var d = KT.now(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + i);
  }
  function plan(r, no) { // 요일마다 { 이 교실 교시, 머무는 시간, 있는 교시 }
    return DAYS.map(function (_, i) {
      var d = dayRows(r, no, i), rows = KT.rows(r, no, d).filter(function (x) { return x.period; }), v = KT.visitsOn(r, no, d);
      return { on: v, stays: KT.staysOf(r, no, d), has: KT.keep(r, no, d, rows.map(function (x) { return x.period; })), rows: rows };
    });
  }
  function grid(P, wk, small) {
    var max = Math.max.apply(0, P.map(function (d) { return Math.max.apply(0, d.has.concat([1])); })), h = '<table><thead><tr><th></th>' + DAYS.map(function (d) { return '<th>' + d + '</th>'; }).join('') + '</tr></thead><tbody>';
    for (var p = 1; p <= max; p++) {
      var t = P.map(function (d) { return d.rows.filter(function (x) { return x.period === p; })[0]; }).filter(Boolean)[0];
      h += '<tr><th>' + p + (small ? '<small>' + (t ? hm(t.s) : '') + '</small>' : '교시') + '</th>' + P.map(function (d, i) {
        var on = d.on.indexOf(p) >= 0; if (d.has.indexOf(p) < 0) return '<td class="no"></td>';
        return '<td class="' + (on ? 'on' : '') + '">' + esc((wk && wk[i] && wk[i][p - 1]) || (small && on ? '●' : '')) + '</td>';
      }).join('') + '</tr>';
    }
    return h + '</tbody></table>';
  }
  function ban(r, no) { var s = KT.F().stu(r, no); return s ? s.g + '학년 ' + s.c + '반' : '____학년 ____반'; }
  function homePage(r, no, wk) {
    var P = plan(r, no), lunch = KT.rows(r, no).filter(function (x) { return x.kind === 'lunch'; })[0], ln = '<div class="ln"></div>';
    return '<section class="pg"><h1>특수학급에 가는 시간을 알려 드려요</h1><p class="sub">' + esc(r) + ' · ' + KT.now().getFullYear() + '년 ' + (KT.now().getMonth() + 1) + '월</p><div class="nm"><span>' + ban(r, no) + '</span><span>이름 <i></i></span></div>' +
      '<h2>일주일 시간표 <span style="font-weight:500;color:#3f7f5c">● 특수학급에서 공부해요</span></h2>' + grid(P, wk) +
      '<h2>갈 때 · 올 때' + (lunch ? ' <span style="font-weight:500;color:#5f6067;font-size:10pt">점심 ' + hm(lunch.s) + '~' + hm(lunch.e) + '</span>' : '') + '</h2><div class="go">' + P.map(function (d, i) { return '<div><b>' + DAYS[i] + '</b>' + (d.stays.length ? d.stays.map(function (s) { return '<span>' + hm(s.s) + ' ~ ' + hm(s.e) + '</span>'; }).join('') : '<span>없어요</span>') + '</div>'; }).join('') + '</div>' +
      '<h2>이번 주에 바뀐 시간</h2>' + ln + ln + '<h2>함께 알면 좋은 점</h2>' + ln + ln + '<p class="ft">학급 행사나 시간표가 바뀌면 알려 주세요. 연락 ________________</p></section>';
  }
  function cardPages(r, list, wks) {
    var cs = []; list.forEach(function (no) { var h = '<article class="cd"><header>' + KT.charH(r, no) + '<span>내 시간표</span><i></i></header>' + grid(plan(r, no), wks[no], true) + '<footer><span class="on">이 교실</span><span>우리 반</span></footer></article>'; cs.push(h); if (list.length === 1) cs.push(h); });
    var out = ''; for (var i = 0; i < cs.length; i += 6) out += '<section class="pg"><div class="cards">' + cs.slice(i, i + 6).join('') + '</div></section>';
    return out;
  }
  function frame(S, html) {
    var box = S.body.querySelector('.jmp-view'); box.innerHTML = '<iframe title="인쇄 미리 보기"></iframe>'; var f = box.firstChild;
    f.srcdoc = wrap(html);
    function fit() { var w = box.clientWidth; if (w) { var k = w / 794; f.style.transform = 'scale(' + k + ')'; f.style.height = box.clientHeight / k + 'px'; } }
    fit(); if (G.ResizeObserver) new G.ResizeObserver(fit).observe(box);
    return f;
  }
  function print(f) { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { KT.toast('인쇄 창을 열지 못했어요'); } }
  function side(r, list, extra) {
    return '<aside class="jmf-card jmp-side"><h3>누구</h3><div class="jmp-who">' + people(r).map(function (i) { return '<button type="button" data-k="w' + i + '" class="' + (list.indexOf(i) >= 0 ? 'jmf-on' : '') + '" aria-pressed="' + (list.indexOf(i) >= 0) + '" aria-label="' + esc(KT.label(r, i)) + '">' + KT.charH(r, i) + '<span>' + esc(KT.label(r, i)) + '</span></button>'; }).join('') + '</div>' + extra + '</aside><div class="jmp-view"></div>';
  }
  function people(r) { var a = []; for (var i = 1; i <= KT.count(r); i++) a.push(i); return a; }
  var PRINT = '<button type="button" class="jmf-pill jmf-main" data-k="print">인쇄하기</button>';

  function open(o) {
    o = o || {}; var r = KT.room(); if (!r) return false;
    var kind = 'home', wks = {}, f = null, list = o.no ? [o.no] : people(r).filter(function (i) { return KT.grade(r, i); });
    if (!list.length) list = [1];
    var S = KT.screen({ title: '인쇄', back: o.back, cls: 'jmp', onAct: function (k) {
      if (k === 'print') { print(f); return; }
      if (k === 'home' || k === 'card') kind = k;
      else if (k[0] === 'w') { var n = +k.slice(1), i = list.indexOf(n); if (i < 0) list.push(n); else if (list.length > 1) list.splice(i, 1); list.sort(function (a, b) { return a - b; }); }
      paint();
    } });
    function paint() {
      S.tools('<div class="jml-seg" role="group" aria-label="인쇄할 것">' + [['home', '담임 선생님께'], ['card', '들고 다니는 카드']].map(function (x) { return '<button type="button" data-k="' + x[0] + '" class="' + (kind === x[0] ? 'jmf-on' : '') + '" aria-pressed="' + (kind === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' + PRINT);
      S.body.innerHTML = side(r, list, '<p>종이에는 이름 대신 빈 줄이 나와요. 인쇄한 뒤 손으로 써요.</p>');
      f = frame(S, kind === 'home' ? list.map(function (n) { return homePage(r, n, wks[n]); }).join('') : cardPages(r, list, wks));
    }
    paint();
    Promise.all(people(r).map(function (n) { return Promise.all([KT.week(r, n), G.JMFlagDayTT.ready(r, n)]).then(function (w) { wks[n] = w[0]; }); })).then(function () { if (S.el.isConnected) paint(); }); // 과목 이름이 오면 다시
    return true;
  }

  // ───── 알림장(인쇄만, 저장 안 해요) ─────
  var LINES = ['오늘 이 교실에서 즐겁게 공부했어요', '내일 준비물을 챙겨 주세요', '배운 말을 집에서 한 번 더 말해 봐요', '새로운 활동을 해 봤어요', '내일 시간표가 바뀌어요', '안내장을 확인해 주세요'];
  function note(o) {
    o = o || {}; var r = KT.room(); if (!r) return false;
    var on = [0], txt = '', f = null, tm = 0;
    var S = KT.screen({ title: '알림장', back: o.back, cls: 'jmp', tools: PRINT, onClose: function () { clearTimeout(tm); }, onAct: function (k) {
      if (k === 'print') { view(); setTimeout(function () { print(f); }, 250); return; }
      var i = +k.slice(1), j = on.indexOf(i); if (j < 0) on.push(i); else on.splice(j, 1); on.sort();
      var b = S.body.querySelector('[data-k="' + k + '"]'); b.classList.toggle('jmf-on', j < 0); b.setAttribute('aria-pressed', j < 0); view();
    } });
    S.body.innerHTML = '<aside class="jmf-card jmp-side"><h3>넣을 말</h3><div class="jmp-lines">' + LINES.map(function (t, i) { return '<button type="button" data-k="l' + i + '" class="' + (on.indexOf(i) >= 0 ? 'jmf-on' : '') + '" aria-pressed="' + (on.indexOf(i) >= 0) + '">' + t + '</button>'; }).join('') + '</div><textarea rows="4" maxlength="240" placeholder="더 적을 말(한 줄에 하나씩)" aria-label="더 적을 말"></textarea><p>적은 글은 저장하지 않아요. A4 한 장에 두 명분이 나와요.</p></aside><div class="jmp-view"></div>';
    S.body.querySelector('textarea').addEventListener('input', function (e) { txt = e.target.value; clearTimeout(tm); tm = setTimeout(view, 400); });
    function view() {
      var d = KT.now(), l = on.map(function (i) { return LINES[i]; }).concat(txt.split('\n').map(function (x) { return x.trim(); }).filter(Boolean)).slice(0, 7);
      var one = '<article class="nt"><h1>알림장</h1><p class="sub">' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + '일월화수목금토'[d.getDay()] + '요일</p><div class="nm"><span>____학년 ____반</span><span>이름 <i></i></span></div><ul>' + l.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><div class="bx"><div>선생님</div><div>보호자</div></div></article>';
      f = frame(S, '<section class="pg" style="padding-top:8mm;padding-bottom:0">' + one + one + '</section>');
    }
    view(); return true;
  }

  G.JMFlagPaper = { open: open, note: note, _html: { home: homePage, wrap: wrap } };
})(window);
