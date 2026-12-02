/*
 * sheets.js — 달력 학습지 · 이번 주 학습지 (A4 세로 인쇄, 쉬움/보통, 정답지)
 * ------------------------------------------------------------
 * JMCalSheets.month(info, { today, ref, level, answer }) → HTML(한 쪽)
 * JMCalSheets.week(info,  { today, monday, level, answer }) → HTML(한 쪽)
 *   쉬움: 흐린 글자를 따라 쓰고, 그림에 동그라미 / 보통: 빈칸에 직접 써요 / 정답지: 빨간 글씨
 * 날씨 그림은 상황판 날씨 학습지의 자체 제작 그림(../weather/worksheet/img/icons)을 같이 써요.
 */
(function (global) {
  'use strict';
  var A = global.JMCalArt, D = global.JMCalData;
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var WIMG = '../weather/worksheet/img/icons/';
  var WEATHER = [['weather_01_sunny.png', '맑음'], ['weather_03_cloudy.png', '흐림'], ['weather_04_rain.png', '비'], ['weather_05_snow.png', '눈']];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(type) { return A.ICONS[type] || A.ICONS.event; }
  var PENCIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/></svg>';
  var RING = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><ellipse cx="12" cy="12" rx="9" ry="7"/></svg>';
  var FACES = [
    ['좋아요', '#FFD45C', 'M8,14.5 Q12,18.5 16,14.5'],
    ['그냥 그래요', '#BFE3F5', 'M8.5,15.5 L15.5,15.5'],
    ['속상해요', '#C9B6E4', 'M8,17 Q12,13.5 16,17']
  ];
  function face(f) {
    return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="' + f[1] + '" stroke="#404040" stroke-width="1.3"/><circle cx="8.6" cy="10" r="1.3" fill="#404040"/><circle cx="15.4" cy="10" r="1.3" fill="#404040"/><path d="' + f[2] + '" stroke="#404040" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>';
  }

  // 칸 하나: 쉬움 = 흐린 글자(따라 쓰기), 보통 = 빈칸, 정답지 = 빨간 글자. give=true 면 보통에서도 보여 줘요
  function box(val, o, cls, give) {
    var t = o.answer ? '<span class="ans">' + esc(val) + '</span>' : (o.level === 'easy' ? '<span class="trace">' + esc(val) + '</span>' : (give ? '<span class="given">' + esc(val) + '</span>' : ''));
    return '<span class="wbox ' + (cls || '') + '">' + t + '</span>';
  }
  function head(title, iconSvg, o) {
    var ci = (D.classInfo && D.classInfo()) || {}; // 이 기기에서 고른 우리 반(학년·반만 미리 채워요, 이름은 비워 둬요)
    return '<header class="ws-head"><div class="ws-title"><span class="ti">' + iconSvg + '</span>' + esc(title) + (o.answer ? '<span class="ws-stamp">정답</span>' : '') + '</div>' +
      '<div class="ws-who"><span class="f"><i class="sm">' + (ci.grade > 0 ? ci.grade : '') + '</i>학년</span><span class="f"><i class="sm">' + (ci.classNo > 0 ? ci.classNo : '') + '</i>반</span><span class="f">이름<i class="lg"></i></span></div>' + '</header>';
  }
  function sec(n, title, how, cls, body) {
    return '<section class="ws-sec ' + cls + '"><h2 class="ws-h"><b>' + n + '</b><span class="t">' + title + '</span>' + (how ? '<span class="how">' + how + '</span>' : '') + '</h2>' + body + '</section>';
  }
  function how(o, easyWord, normalWord) { return o.level === 'easy' ? '<span class="hi">' + PENCIL + '</span>' + easyWord : '<span class="hi">' + PENCIL + '</span>' + normalWord; }
  function foot(info, extra) {
    var src = !info || info.source === 'none' ? '학교 일정을 받지 못해 공휴일만 넣었어요' : '학교 일정: 나이스 교육정보 개방 포털';
    return '<footer class="ws-foot">서울정문학교 · 오늘의 달력' + (extra ? ' · ' + esc(extra) : '') + ' · ' + src + '</footer>';
  }
  function dateLine(d, o, lead, giveAll) {
    var w = d.getDay();
    return '<div class="ws-dateline"><span class="lead">' + lead + '</span>' + box(d.getMonth() + 1, o, '', giveAll) + '<span class="u">월</span>' + box(d.getDate(), o, '', giveAll) + '<span class="u">일</span>' +
      box(DAYS[w], o, 'wd' + w, giveAll) + '<span class="u">요일</span></div>';
  }

  // ===================== 달력 학습지 =====================
  function month(info, o) {
    var today = o.today, ref = o.ref || today;
    var y = ref.getFullYear(), mo = ref.getMonth(), m = mo + 1;
    var first = new Date(y, mo, 1).getDay(), last = new Date(y, mo + 1, 0).getDate(), rows = Math.ceil((first + last) / 7);
    var inMonth = today.getFullYear() === y && today.getMonth() === mo;
    var dayRef = inMonth ? today : new Date(y, mo, 1);
    var h = '<div class="ws month ' + o.level + (o.answer ? ' answer' : '') + '">';
    h += head(m + '월 달력', A.ICONS.calendar, o);

    // 1. 오늘은?
    h += sec(1, inMonth ? '오늘은 며칠일까요?' : m + '월 1일은 무슨 요일일까요?', how(o, '따라 써요', '빈칸에 써요'), 's-date', dateLine(dayRef, o, inMonth ? '오늘은' : ''));

    // 2. 달력
    var cal = '<div class="ws-cal r' + rows + '">';
    DAYS.forEach(function (d, i) { cal += '<span class="cw w' + i + '">' + d + '</span>'; });
    var legend = [], seen = {};
    for (var c = 0; c < rows * 7; c++) {
      var day = c - first + 1, w = c % 7;
      if (day < 1 || day > last) { cal += '<span class="cd blank"></span>'; continue; }
      var dt = new Date(y, mo, day), e = D.eventsOn(info, dt)[0], off = info && info.off[D.ymd(dt)];
      if (e && !seen[e.name]) { seen[e.name] = 1; legend.push({ e: e, day: day }); }
      var isT = inMonth && day === today.getDate();
      var num = o.answer ? '<span class="ans">' + day + '</span>' : (o.level === 'easy' ? '<span class="trace">' + day + '</span>' : (day === 1 ? '<span class="given">1</span>' : ''));
      cal += '<span class="cd w' + w + (off ? ' off' : '') + (isT && o.answer ? ' today' : '') + '"><span class="n">' + num + '</span>' +
        (e ? '<span class="ev"><span class="i">' + ic(e.type) + '</span><span class="t">' + esc(short(e.name)) + '</span></span>' : '') +
        (isT && o.answer ? '<span class="ring"></span>' : '') + '</span>';
    }
    cal += '</div>';
    h += sec(2, '달력에 날짜를 써요', (o.level === 'easy' ? '<span class="hi">' + PENCIL + '</span>따라 써요' : '<span class="hi">' + PENCIL + '</span>1일부터 써요') + (inMonth ? ' · <span class="hi">' + RING + '</span>오늘' : ''), 's-cal', cal);

    // 3. 어제·오늘·내일 (이번 달일 때) / 아니면 이 달 첫날·마지막 날
    var trio = inMonth ? [['어제', D.addDays(today, -1), 'y'], ['오늘', today, 't'], ['내일', D.addDays(today, 1), 'm']]
      : [['첫날', new Date(y, mo, 1), 'y'], ['15일', new Date(y, mo, 15), 't'], ['마지막 날', new Date(y, mo, last), 'm']];
    var tri = '<div class="ws-trio">' + trio.map(function (t) {
      var d = t[1], w = d.getDay(), give = false;
      return '<div class="tc ' + t[2] + '"><span class="tl">' + t[0] + '</span><div class="tline">' + box(d.getMonth() + 1, o, 'xs', give) + '<span class="u">월</span>' + box(d.getDate(), o, 'xs', give) + '<span class="u">일</span>' +
        box(DAYS[w], o, 'xs wd' + w, give) + '<span class="u">요일</span></div></div>';
    }).join('<span class="tarrow">→</span>') + '</div>';
    h += sec(3, inMonth ? '어제 · 오늘 · 내일' : '이 달의 날짜', how(o, '따라 써요', '빈칸에 써요'), 's-trio', tri);

    // 4. 학교 일정
    var evs = legend.slice(0, 4), body;
    if (!evs.length) body = '<div class="ws-noev"><span>이번 달 학교 일정이 없어요. 우리 반 일을 그려 보세요.</span><span class="draw"></span></div>';
    else body = '<div class="ws-evs n' + evs.length + '">' + evs.map(function (L) {
      var d = D.parseYmd(L.e.start), w = d.getDay();
      return '<div class="ec' + (L.e.off ? ' off' : '') + '"><span class="ei">' + ic(L.e.type) + '</span><div class="et"><span class="en">' + esc(L.e.name) + '</span>' +
        '<div class="tline">' + box(d.getDate(), o, 'xs') + '<span class="u">일</span>' + box(DAYS[w], o, 'xs wd' + w) + '<span class="u">요일</span></div>' +
        (L.e.off ? '<span class="tag">쉬는 날</span>' : '') + '</div></div>';
    }).join('') + '</div>';
    h += sec(4, m + '월 학교 일정', how(o, '따라 써요', '날짜를 찾아 써요'), 's-evs', body);
    h += foot(info, y + '년 ' + m + '월');
    return h + '</div>';
  }
  function short(n) { n = String(n).replace(/\s+/g, ''); return n.length > 5 ? n.slice(0, 4) + '…' : n; }

  // ===================== 이번 주 학습지 =====================
  function week(info, o) {
    var mon = o.monday, days = [0, 1, 2, 3, 4].map(function (i) { return D.addDays(mon, i); }), fri = days[4];
    var h = '<div class="ws week ' + o.level + (o.answer ? ' answer' : '') + '">';
    h += head('이번 주 학습지', svgWeek(), o);
    // 1. 이번 주는
    var line = '<div class="ws-dateline wk"><span class="lead">이번 주는</span>' + box(mon.getMonth() + 1, o, 'sm') + '<span class="u">월</span>' + box(mon.getDate(), o, 'sm') + '<span class="u">일</span>' +
      '<span class="u til">~</span>' + box(fri.getMonth() + 1, o, 'sm') + '<span class="u">월</span>' + box(fri.getDate(), o, 'sm') + '<span class="u">일</span></div>';
    h += sec(1, '이번 주는 언제일까요?', how(o, '따라 써요', '빈칸에 써요'), 's-date', line);

    // 2. 한 주 표
    var tdy = D.ymd(o.today);
    var t = '<div class="ws-week ' + o.level + '"><span class="wl"></span>';
    days.forEach(function (d) { var w = d.getDay(); t += '<span class="wh w' + w + (D.ymd(d) === tdy ? ' istoday' : '') + '" style="background:' + A.WD[w].bg + ';color:' + A.WD[w].c + '"><span class="wp">' + A.wdPic(w, 40) + '</span>' + DAYS[w] + '요일</span>'; });
    t += '<span class="wl">날짜</span>';
    days.forEach(function (d) { t += '<span class="wc wdate' + offC(d) + '">' + box(d.getDate(), o, 'sm') + '<span class="u">일</span></span>'; });
    t += '<span class="wl">학교 일정</span>';
    days.forEach(function (d) {
      var e = D.eventsOn(info, d)[0], off = D.offName(info, d);
      t += '<span class="wc wev' + offC(d) + '">' + (e ? '<span class="i">' + ic(e.type) + '</span><span class="t">' + esc(e.name) + '</span>' : '<span class="none">학교 가는 날</span>') + (off ? '<span class="tag">쉬는 날</span>' : '') + '</span>';
    });
    t += '<span class="wl">날씨</span>';
    days.forEach(function (d) {
      t += '<span class="wc wwx' + offC(d) + '">' + (o.level === 'easy'
        ? '<span class="wxs">' + WEATHER.map(function (x) { return '<span class="wx"><img src="' + WIMG + x[0] + '" alt=""><span>' + x[1] + '</span></span>'; }).join('') + '</span>'
        : '<span class="draw"></span><span class="wline"></span>') + '</span>';
    });
    t += '<span class="wl">' + (o.level === 'easy' ? '기분' : '한 일') + '</span>';
    days.forEach(function (d) {
      t += '<span class="wc wfeel' + offC(d) + '">' + (o.level === 'easy'
        ? FACES.map(function (f) { return '<span class="fc">' + face(f) + '</span>'; }).join('')
        : '<span class="wline"></span><span class="wline"></span><span class="wline"></span>') + '</span>';
    });
    t += '</div>';
    h += sec(2, '한 주를 알아봐요', o.level === 'easy' ? '<span class="hi">' + PENCIL + '</span>날짜 쓰기 · <span class="hi">' + RING + '</span>날씨·기분' : '<span class="hi">' + PENCIL + '</span>날짜·날씨·한 일 쓰기', 's-week', t);

    // 3. 요일 순서
    var order = [1, 2, 3, 4, 5, 6, 0], hide = { 2: 1, 4: 1, 6: 1 };
    var seq = '<div class="ws-seq">' + order.map(function (w, i) {
      var give = o.level !== 'easy' && !hide[w];
      return (i ? '<span class="sa">→</span>' : '') + '<span class="sq">' + box(DAYS[w], o, 'sm wd' + w, give) + '</span>';
    }).join('') + '</div>';
    h += sec(3, '요일을 순서대로 써요', how(o, '따라 써요', '빈칸에 알맞은 요일을 써요'), 's-seq', seq);
    h += foot(info, D.md(mon) + ' ~ ' + D.md(fri));
    return h + '</div>';

    function offC(d) { var n = D.offName(info, d); return n && n !== '주말' ? ' off' : ''; }
  }
  function svgWeek() {
    return '<svg viewBox="0 0 64 64"><rect x="4" y="10" width="56" height="46" rx="8" fill="#FFF" stroke="#404040" stroke-width="3"/><rect x="4" y="10" width="56" height="12" rx="6" fill="#8ED1C0" stroke="#404040" stroke-width="3"/>' +
      [0, 1, 2, 3, 4].map(function (i) { return '<rect x="' + (9 + i * 10) + '" y="28" width="7" height="22" rx="2" fill="' + ['#FFF4C2', '#FFE3D6', '#DDF3FB', '#E3F5DD', '#FFF0C9'][i] + '" stroke="#404040" stroke-width="1.5"/>'; }).join('') + '</svg>';
  }

  global.JMCalSheets = { month: month, week: week };
})(window);
