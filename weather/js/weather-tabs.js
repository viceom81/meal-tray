/*
 * weather-tabs.js — 「지금 날씨」 창 안의 탭: 지금 · 시간별 · 이번 주 · 자세히 (서울정문학교 정문학교 상황판, 2026-12-04)
 * ------------------------------------------------------------------
 * app.js openDetail() 이 부릅니다.
 *   JMWxTabs.html(nowHtml, firstLabel, firstIcon) → 탭 줄 + 네 칸(지금 칸 = 예전 창 내용 그대로)
 *   JMWxTabs.bind(box, ctx)                       → 탭 누르기 · ←/→ 키 · 나머지 세 칸 그리기
 *     ctx = { board: S.board.board(새 자료 모양, js/api/weather-data.js buildBoard), now: Date, offDay(d) → '' | 쉬는 날 이름,
 *             esc, V, chime(), dustFace: {등급: 그림}, setSrc(text) }
 * 자료: Open-Meteo 예보(같은 호출에 7일·자외선·가시거리·풍향·돌풍·기압 추가) · 미세먼지는 기존 CAMS 값.
 * 「공부」 탭(5번째): config.sunFlow 'unified' 일 때만(js/sun-flow.js 가 학습 활동 카드를 줘요) — 그림 카드를 누르면 같은 틀에서 활동이 열려요.
 * 창을 열 때마다 「지금」부터 보여요(학생 화면이 늘 같은 데서 시작) — 마지막 탭은 기억하지 않아요.
 * 아이콘: 기상청 날씨누리 세트(img/kma/) 재사용, 나머지는 선 그림(SVG).
 */
(function (global) {
  'use strict';
  var BASE = [
    { id: 'now', label: '지금' },
    { id: 'hours', label: '시간별' },
    { id: 'week', label: '이번 주' },
    { id: 'more', label: '자세히' }
  ];
  var STUDY = { id: 'study', label: '공부' };
  var TABS = BASE;   // html()/bind() 가 부를 때마다 맞춰요(공부 탭은 sunFlow unified 일 때만)
  function SF() { var F = global.JMSunFlow; return F && typeof F.on === 'function' && F.on() && typeof F.studyItems === 'function' ? F : null; }
  function tabsNow() { return SF() ? BASE.concat([STUDY]) : BASE; }
  var CLASS_FROM = 8 * 60 + 40, CLASS_TO = 14 * 60 + 30; // 수업 시간대(8:40~14:30): 이 사이의 정시 칸에 띠
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  var SRC = {
    now: '',
    hours: '시간별 예보: Open-Meteo',
    week: '이번 주 예보: Open-Meteo',
    more: '자세히: Open-Meteo · 미세먼지: CAMS',
    study: ''
  };
  var IC = {
    now: '',
    hours: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
    week: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6"/></svg>',
    study: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5C7 4 9.5 4.2 12 6c2.5-1.8 5-2 8-.5V19c-3-1.5-5.5-1.3-8 .5-2.5-1.8-5-2-8-.5z"/><path d="M12 6v13.5"/></svg>'
  };
  var UMB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v6.5a2 2 0 0 1-4 0"/><path d="M12 3v0"/></svg>';
  var CHEV_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var CHEV_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function hm(iso) { var m = /T(\d{2}):(\d{2})/.exec(iso || ''); return m ? +m[1] + ':' + m[2] : null; }
  function md(ymd) { var p = String(ymd).split('-'); return +p[1] + '/' + +p[2]; }
  function dateOf(ymd) { var p = String(ymd).split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
  function ymdOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  // ───────── 탭 줄 + 칸 ─────────
  function html(nowHtml, firstLabel, firstIcon) {
    TABS = tabsNow();
    var tabs = TABS.map(function (t, i) {
      var on = i === 0, lab = i === 0 && firstLabel ? firstLabel : t.label;
      var ic = i === 0 ? (firstIcon ? '<img src="' + esc(firstIcon) + '" alt="">' : '') : IC[t.id];
      return '<button type="button" role="tab" class="wxt-tab' + (on ? ' on' : '') + '" id="wxtTab-' + t.id + '" data-wxt="' + t.id + '" aria-selected="' + on + '" aria-controls="wxtPan-' + t.id + '" tabindex="' + (on ? 0 : -1) + '">' + ic + '<span>' + esc(lab) + '</span></button>';
    }).join('');
    var pans = TABS.map(function (t, i) {
      return '<div class="wxt-pan' + (i === 0 ? ' on' : '') + '" role="tabpanel" id="wxtPan-' + t.id + '" aria-labelledby="wxtTab-' + t.id + '"' + (i === 0 ? '' : ' aria-hidden="true"') + ' data-pan="' + t.id + '">' + (i === 0 ? nowHtml : '') + '</div>';
    }).join('');
    return '<div class="wxt"><div class="wxt-tabs" role="tablist" aria-label="날씨 보기" style="grid-template-columns:repeat(' + TABS.length + ',minmax(0,1fr))">' + tabs + '</div><div class="wxt-pans">' + pans + '</div></div>';
  }

  function soft(title, sub) {
    return '<div class="wxt-empty" role="status"><img src="img/kma/kma_03_cloudy.png" alt=""><div><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></div></div>';
  }
  var FAIL_SUB = '인터넷이 다시 연결되면 보여요. 「지금」 탭은 볼 수 있어요.';

  // ───────── 시간별 ─────────
  function hoursHtml(B, ctx) {
    if (!B || !B.ext || !B.ext.hourly || !B.timeline) return soft('시간별 날씨를 받지 못했어요', FAIL_SUB);
    var now = ctx.now, nh = now.getHours(), today = ymdOf(now);
    var list = B.timeline.filter(function (s) { return s.date > today || (s.date === today && s.hour > nh); });
    if (list.length < 3) return soft('시간별 날씨를 받지 못했어요', FAIL_SUB);
    var c = B.current || {};
    function card(s, isNow) {
      var pop = s.precipProb, popTxt = pop == null ? '-' : pop + '%';
      var cls = 'wxt-h' + (isNow ? ' now' : '') + (s.missing ? ' missing' : '');
      return '<div class="' + cls + '" role="listitem" aria-label="' + esc((isNow ? '지금' : (s.day ? '내일 ' : '') + s.hour + '시') + ' ' + (s.missing ? '정보 없음' : s.word + ' ' + s.temp + '도, 비 올 확률 ' + popTxt)) + '">' +
        '<span class="t">' + (isNow ? '지금' : s.hour + '시') + '</span>' +
        '<span class="kma-tile wxt-ic">' + (s.iconPath ? '<img class="kma-ico" src="' + esc(ctx.V(s.iconPath)) + '" alt="">' : '') + '</span>' +
        '<span class="tp">' + (s.temp == null ? '-' : s.temp + '°') + '</span>' +
        '<span class="pp' + (pop != null && pop >= 50 ? ' hi' : pop != null && pop >= 20 ? ' mid' : '') + '">' + UMB + popTxt + '</span></div>';
    }
    var off = {}; function isOff(ymd) { if (!(ymd in off)) off[ymd] = ctx.offDay ? ctx.offDay(dateOf(ymd)) : ''; return off[ymd]; }
    function inClass(s) { var m = s.hour * 60; return m >= CLASS_FROM && m <= CLASS_TO && !isOff(s.date); }
    var out = [], grp = null, lastDay = 0;
    function flush() { if (grp) { out.push('<div class="wxt-cls" role="group" aria-label="수업 시간"><span class="wxt-clsk">수업 시간</span><div class="wxt-clsrow">' + grp.join('') + '</div></div>'); grp = null; } }
    out.push('<div class="wxt-day" aria-hidden="true"><b>오늘</b></div>');
    out.push(card({ hour: nh, temp: c.temp, word: c.word, iconPath: c.iconPath, precipProb: c.precipProb, day: 0 }, true));
    list.forEach(function (s) {
      if (s.day !== lastDay) { flush(); lastDay = s.day; out.push('<div class="wxt-day tm" aria-hidden="true"><b>내일</b></div>'); }
      if (inClass(s)) { (grp = grp || []).push(card(s, false)); } else { flush(); out.push(card(s, false)); }
    });
    flush();
    return '<div class="wxt-hwrap"><button type="button" class="wxt-scr l" data-scr="-1" aria-label="앞 시간 보기" tabindex="-1">' + CHEV_L + '</button>' +
      '<div class="wxt-hrow" role="list" aria-label="시간별 날씨">' + out.join('') + '</div>' +
      '<button type="button" class="wxt-scr r" data-scr="1" aria-label="뒤 시간 보기" tabindex="-1">' + CHEV_R + '</button></div>' +
      '<div class="wxt-note"><span class="sw cls"></span>수업 시간(8:40~14:30) <span class="sw now"></span>지금 <span class="hint">옆으로 밀면 내일까지 보여요</span></div>';
  }

  // ───────── 이번 주 ─────────
  function weekHtml(B, ctx) {
    if (!B || !B.ext || !B.ext.week || !B.week || !B.week.length) return soft('이번 주 날씨를 받지 못했어요', FAIL_SUB);
    var today = ymdOf(ctx.now), tmr = ymdOf(new Date(ctx.now.getFullYear(), ctx.now.getMonth(), ctx.now.getDate() + 1));
    var W = B.week.filter(function (d) { return d.date >= today; }).slice(0, 7);
    if (W.length < 3) return soft('이번 주 날씨를 받지 못했어요', FAIL_SUB);
    var hi = -99, lo = 99;
    W.forEach(function (d) { if (d.tempMax != null) hi = Math.max(hi, d.tempMax); if (d.tempMin != null) lo = Math.min(lo, d.tempMin); });
    if (hi < lo) { hi = 10; lo = 0; } if (hi - lo < 6) { var mid = (hi + lo) / 2; hi = mid + 3; lo = mid - 3; }
    var H = 66; // 막대 칸 높이(px)
    var cols = W.map(function (d, i) {
      var dt = dateOf(d.date), dw = dt.getDay(), off = ctx.offDay ? ctx.offDay(dt) : (dw === 0 || dw === 6 ? '주말' : '');
      var name = d.date === today ? '오늘' : d.date === tmr ? '내일' : DOW[dw];
      var hol = off && off !== '주말' ? off : '';
      var cls = 'wxt-d' + (d.date === today ? ' today' : '') + (off ? ' off' : '') + (dw === 0 || hol ? ' sun' : dw === 6 ? ' sat' : '');
      var top = d.tempMax == null ? 0 : Math.round((hi - d.tempMax) / (hi - lo) * H), bot = d.tempMin == null ? H : Math.round((hi - d.tempMin) / (hi - lo) * H);
      var bar = d.tempMax == null || d.tempMin == null ? '' : '<i class="wbar" style="top:' + top + 'px;height:' + Math.max(8, bot - top) + 'px"></i>';
      var pop = d.precipProbMax;
      return '<div class="' + cls + '" role="listitem" aria-label="' + esc(name + ' ' + md(d.date) + (hol ? ' ' + hol : '') + ', ' + d.word + ', 최고 ' + d.tempMax + '도 최저 ' + d.tempMin + '도, 비 올 확률 ' + (pop == null ? '정보 없음' : pop + '퍼센트')) + '">' +
        '<span class="dn">' + esc(name) + '</span><span class="dd">' + (name === DOW[dw] ? md(d.date) : md(d.date) + ' ' + DOW[dw]) + '</span>' +
        (hol ? '<span class="hol">' + esc(hol.length > 6 ? hol.slice(0, 6) + '…' : hol) + '</span>' : off ? '<span class="hol wk">쉬는 날</span>' : '<span class="hol none"></span>') +
        '<span class="kma-tile wxt-ic">' + (d.iconPath ? '<img class="kma-ico" src="' + esc(ctx.V(d.iconPath)) + '" alt="">' : '') + '</span>' +
        '<span class="wd">' + esc(d.word) + '</span>' +
        '<span class="rng"><b class="mx">' + (d.tempMax == null ? '-' : d.tempMax + '°') + '</b><span class="track" style="height:' + H + 'px">' + bar + '</span><b class="mn">' + (d.tempMin == null ? '-' : d.tempMin + '°') + '</b></span>' +
        '<span class="pp' + (pop != null && pop >= 50 ? ' hi' : pop != null && pop >= 20 ? ' mid' : '') + '">' + UMB + (pop == null ? '-' : pop + '%') + '</span></div>';
    }).join('');
    return '<div class="wxt-week" role="list" aria-label="이번 주 날씨" style="grid-template-columns:repeat(' + W.length + ',minmax(0,1fr))">' + cols + '</div>';
  }

  // ───────── 자세히 ─────────
  var UV_LV = [
    { max: 2, word: '낮음', color: '#2E8FD8', bg: '#EAF4FC', tip: '햇볕이 약해요' },
    { max: 5, word: '보통', color: '#1F9D5C', bg: '#E9F7EF', tip: '햇볕이 조금 세요' },
    { max: 7, word: '높음', color: '#D98A00', bg: '#FFF5DD', tip: '모자를 써요' },
    { max: 10, word: '매우 높음', color: '#E2571E', bg: '#FFEDE3', tip: '그늘에서 놀아요' },
    { max: 99, word: '위험', color: '#C62839', bg: '#FDE9EC', tip: '밖에 오래 있지 않아요' }
  ];
  function uvLevel(v) { for (var i = 0; i < UV_LV.length; i++) if (v < UV_LV[i].max + 0.5) return UV_LV[i]; return UV_LV[4]; }
  var DIR8 = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  function sunSvg(color) { return '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="10" fill="' + color + '"/><g stroke="' + color + '" stroke-width="3.4" stroke-linecap="round"><path d="M24 4v6M24 38v6M4 24h6M38 24h6M9.9 9.9l4.2 4.2M33.9 33.9l4.2 4.2M9.9 38.1l4.2-4.2M33.9 14.1l4.2-4.2"/></g></svg>'; }
  function horizonSvg(up) {
    return '<svg viewBox="0 0 48 32" aria-hidden="true"><path d="M10 24a14 14 0 0 1 28 0z" fill="' + (up ? '#FFB547' : '#FF8A5B') + '"/><path d="M3 25h42" stroke="#5B7083" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="' + (up ? 'M24 2v9M19.5 6.5L24 2l4.5 4.5' : 'M24 2v9M19.5 6.5L24 11l4.5-4.5') + '" fill="none" stroke="#5B7083" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function dropSvg(fill) { return '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5s13 14.5 13 24a13 13 0 0 1-26 0C11 19.5 24 5 24 5z" fill="' + fill + '"/><path d="M18 30a6 6 0 0 0 6 6" fill="none" stroke="#FFF" stroke-width="3" stroke-linecap="round"/></svg>'; }
  function arrowSvg(toDeg) { // 바람이 불어 가는 쪽을 가리켜요(위 = 북)
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="#EEF8F3" stroke="#A6DCCB" stroke-width="2"/><text x="24" y="9.5" text-anchor="middle" font-size="7" fill="#4C8C79">북</text>' +
      '<g transform="rotate(' + Math.round(toDeg) + ' 24 24)"><path d="M24 9l7.5 13H27v15h-6V22h-4.5z" fill="#2E8C73"/></g></svg>';
  }
  function gaugeSvg(p) {
    var a = Math.max(-80, Math.min(80, (p - 1013) / 25 * 80));
    return '<svg viewBox="0 0 48 36" aria-hidden="true"><path d="M6 30a18 18 0 0 1 36 0" fill="none" stroke="#D9E3EC" stroke-width="6" stroke-linecap="round"/><path d="M6 30a18 18 0 0 1 9-15.6" fill="none" stroke="#7CB7E6" stroke-width="6" stroke-linecap="round"/><path d="M33 14.4A18 18 0 0 1 42 30" fill="none" stroke="#F2A65A" stroke-width="6" stroke-linecap="round"/>' +
      '<g transform="rotate(' + Math.round(a) + ' 24 30)"><path d="M24 30V12" stroke="#404040" stroke-width="3" stroke-linecap="round"/></g><circle cx="24" cy="30" r="3.5" fill="#404040"/></svg>';
  }
  function eyeSvg(clear) { return '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M3 24s8-13 21-13 21 13 21 13-8 13-21 13S3 24 3 24z" fill="#FFF" stroke="#5B7083" stroke-width="3" stroke-linejoin="round"/><circle cx="24" cy="24" r="7.5" fill="' + (clear ? '#3A9AD9' : '#9AA7B3') + '"/><circle cx="26.5" cy="21.5" r="2.4" fill="#FFF"/>' + (clear ? '' : '<g stroke="#B9C4CE" stroke-width="3" stroke-linecap="round"><path d="M8 40h32M12 45h24"/></g>') + '</svg>'; }

  function card(k, pic, word, val, opt) {
    opt = opt || {};
    return '<div class="wxt-c' + (opt.na ? ' na' : '') + '"' + (opt.sf && !opt.na ? ' data-sf="' + opt.sf + '"' : '') + ' style="background:' + (opt.bg || '#F4F8FB') + '"><span class="k">' + esc(k) + '</span><span class="row"><span class="pic">' + pic + '</span><span class="col"><b' + (opt.color ? ' style="color:' + opt.color + '"' : '') + '>' + esc(word) + '</b>' + (val ? '<small>' + val + '</small>' : '') + '</span></span></div>';
  }
  function moreHtml(B, ctx) {
    if (!B || !B.ext || !B.ext.more || !B.more) return soft('자세한 날씨를 받지 못했어요', FAIL_SUB);
    var M = B.more, D = B.dust || {}, NA = '정보 없음', out = [];
    // 1. 자외선(오늘 가장 셀 때)
    if (M.uvMax != null) { var u = uvLevel(M.uvMax); out.push(card('자외선', sunSvg(u.color), u.word, '가장 셀 때 ' + Math.round(M.uvMax) + '<br>' + esc(u.tip), { bg: u.bg, color: u.color })); }
    else out.push(card('자외선', sunSvg('#B9C4CE'), NA, '', { na: true }));
    // 2. 공기(미세먼지·초미세먼지: 기존 CAMS 값 · 단계 색)
    var F = ctx.dustFace || {};
    function dust(k, g, w, v) { return '<span class="ds"><img src="' + esc(ctx.V(F[g || 0] || F[0] || '')) + '" alt=""><span><em>' + k + '</em><b style="color:' + (DCOL[g || 0]) + '">' + esc(w || NA) + '</b>' + (v == null ? '' : '<small>' + v + '㎍/㎥</small>') + '</span></span>'; }
    out.push('<div class="wxt-c air" data-sf="dust" style="background:' + DBG[Math.max(D.grade10 || 0, D.grade25 || 0)] + '"><span class="k">공기</span><span class="row two">' + dust('미세먼지', D.grade10, D.word10, D.pm10) + dust('초미세먼지', D.grade25, D.word25, D.pm25) + '</span></div>');
    // 3. 해 뜨고 지는 시각
    var sr = hm(M.sunrise), ss = hm(M.sunset);
    out.push('<div class="wxt-c sun' + (sr || ss ? '' : ' na') + '" style="background:#FFF6E6"><span class="k">해 뜨고 지는 시각</span><span class="row two">' +
      '<span class="sn">' + horizonSvg(true) + '<span><em>해 뜨는 시각</em><b>' + esc(sr || '-') + '</b></span></span>' +
      '<span class="sn">' + horizonSvg(false) + '<span><em>해 지는 시각</em><b>' + esc(ss || '-') + '</b></span></span></span></div>');
    // 4. 오늘 비·눈 양
    var p = M.precipToday;
    if (p != null) out.push(card('오늘 비·눈 양', dropSvg(p > 0 ? '#3A8FD9' : '#BFD6EA'), p < 0.1 ? '안 와요' : p < 5 ? '조금 와요' : p < 20 ? '와요' : '많이 와요', (Math.round(p * 10) / 10) + 'mm<br>' + (p < 0.1 ? '우산 없어도 돼요' : '우산을 챙겨요'), { bg: '#EAF3FB', sf: 'rain' }));
    else out.push(card('오늘 비·눈 양', dropSvg('#C9D3DC'), NA, '', { na: true }));
    // 5. 바람(방향 화살표 · 세기 · 돌풍)
    if (M.windDir != null || M.windMs != null) {
      var w = M.windMs || 0, ws = w < 4 ? '약한 바람' : w < 9 ? '조금 센 바람' : '센 바람';
      var from = M.windDir == null ? '' : DIR8[Math.round(((M.windDir % 360) + 360) % 360 / 45) % 8] + '쪽에서';
      out.push(card('바람', M.windDir == null ? '<img src="' + esc(ctx.V('img/icons/weather_06_wind.png')) + '" alt="">' : arrowSvg(M.windDir + 180), ws,
        esc((from ? from + ' ' : '') + (M.windMs == null ? '' : Math.round(w) + 'm/s')) + (M.gust != null ? '<br>돌풍 ' + Math.round(M.gust) + 'm/s' : ''), { bg: '#EEF8F3', color: w >= 9 ? '#C2410C' : null, sf: 'wind' }));
    } else out.push(card('바람', '<img src="' + esc(ctx.V('img/icons/weather_06_wind.png')) + '" alt="">', NA, '', { na: true }));
    // 습도(「지금」 탭에서 옮겨 왔어요)
    if (ctx.humidity != null && isFinite(+ctx.humidity)) { var hu = Math.round(+ctx.humidity); out.push(card('습도', dropSvg(hu >= 60 ? '#3A8FD9' : '#9CCBEE'), hu >= 70 ? '축축해요' : hu <= 40 ? '건조해요' : '알맞아요', hu + '%', { bg: '#EAF7FD' })); }
    // 6. 기압
    if (M.pressure != null) { var pr = Math.round(M.pressure); out.push(card('기압', gaugeSvg(pr), pr >= 1020 ? '높아요' : pr <= 1005 ? '낮아요' : '보통이에요', pr + 'hPa', { bg: '#F2F5FA' })); }
    else out.push(card('기압', gaugeSvg(1013), NA, '', { na: true }));
    // 7. 가시거리
    if (M.visibility != null) { var km = M.visibility / 1000; out.push(card('얼마나 멀리 보여요', eyeSvg(km >= 10), km >= 10 ? '멀리 잘 보여요' : km >= 2 ? '조금 뿌예요' : '잘 안 보여요', (km >= 10 ? Math.round(km) : Math.round(km * 10) / 10) + 'km', { bg: '#EFF6FC' })); }
    else out.push(card('얼마나 멀리 보여요', eyeSvg(true), NA, '', { na: true }));
    // 8. 구름 양(기상청 아이콘)
    if (M.cloud != null) { var cl = M.cloud, ic = cl < 30 ? 'kma_01_clear' : cl < 70 ? 'kma_02_mostly_cloudy' : 'kma_03_cloudy';
      out.push(card('구름 양', '<img src="' + esc(ctx.V('img/kma/' + ic + '.png')) + '" alt="">', cl < 30 ? '구름 조금' : cl < 70 ? '구름 많음' : '구름 가득', '<span class="cbar" aria-hidden="true"><i style="width:' + Math.round(cl) + '%"></i></span>' + Math.round(cl) + '%', { bg: '#F1F5F9' })); }
    else out.push(card('구름 양', '<img src="' + esc(ctx.V('img/kma/kma_02_mostly_cloudy.png')) + '" alt="">', NA, '', { na: true }));
    return '<div class="wxt-more">' + out.join('') + '</div>';
  }
  // ───────── 공부(sunFlow unified): 그림 카드 → 같은 틀에서 활동 ─────────
  function studyHtml() {
    var F = SF(); if (!F) return soft('공부 활동을 아직 못 불러왔어요', '잠시 뒤 다시 눌러 주세요.');
    var cards = F.studyItems().map(function (it) {
      return '<button type="button" class="sf-card" role="listitem" data-sf="' + esc(it.id) + '" aria-label="' + esc(it.name + (it.lv ? ' ' + it.lv + '단계' : '') + ' (눌러서 공부)') + '">' +
        '<img src="' + esc(it.icon) + '" alt=""><b>' + esc(it.name) + '</b>' + (it.lv ? '<small>' + it.lv + '단계</small>' : '<small>&nbsp;</small>') + '</button>';
    }).join('');
    return '<div class="sf-study" role="list" aria-label="날씨 공부">' + cards + '</div>';
  }
  var DCOL = { 0: '#636B73', 1: '#1F6FB8', 2: '#157A3A', 3: '#A85200', 4: '#C42626' };   // 대비 4.5:1 이상
  var DBG = { 0: '#F1F1F1', 1: '#EAF3FB', 2: '#E8F7EC', 3: '#FFF0E0', 4: '#FDECEC' };

  // ───────── 묶기: 누르기 · 키보드 ─────────
  function bind(box, ctx) {
    var root = box && box.querySelector('.wxt'); if (!root) return;
    TABS = tabsNow();
    ctx.esc = ctx.esc || esc; ctx.V = ctx.V || function (u) { return u; };
    var drawn = { now: true }, cur = 'now';
    var B = ctx.board;
    function draw(id) {
      if (drawn[id]) return;
      var pan = root.querySelector('[data-pan="' + id + '"]'); if (!pan) return;
      var h = '';
      try { h = id === 'hours' ? hoursHtml(B, ctx) : id === 'week' ? weekHtml(B, ctx) : id === 'study' ? studyHtml() : moreHtml(B, ctx); }
      catch (e) { console.warn('[날씨 탭]', e); h = soft('날씨 정보를 보여 주지 못했어요', FAIL_SUB); }
      pan.innerHTML = h; drawn[id] = true;
      if (id === 'hours') bindHours(pan);
      try { var F = global.JMSunFlow; if (F && F.mark) F.mark(); } catch (x) {}
    }
    function show(id, focus) {
      if (!TABS.some(function (t) { return t.id === id; })) return;
      draw(id); cur = id;
      root.querySelectorAll('.wxt-tab').forEach(function (b) {
        var on = b.dataset.wxt === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
        if (on && focus) try { b.focus({ preventScroll: true }); } catch (e) {}
      });
      root.querySelectorAll('.wxt-pan').forEach(function (p) { var on = p.dataset.pan === id; p.classList.toggle('on', on); if (on) p.removeAttribute('aria-hidden'); else p.setAttribute('aria-hidden', 'true'); });
      root.setAttribute('data-tab', id);
      var pn = root.querySelector('[data-pan="' + id + '"]');
      if (ctx.setSrc) ctx.setSrc(pn && pn.querySelector('.wxt-empty') ? '' : SRC[id] || ''); // 못 받은 칸에는 출처를 붙이지 않아요
    }
    function step(d) { var i = TABS.findIndex(function (t) { return t.id === cur; }); show(TABS[(i + d + TABS.length) % TABS.length].id, true); }
    root.querySelector('.wxt-tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.wxt-tab'); if (!b || b.dataset.wxt === cur) return;
      if (ctx.chime) ctx.chime();
      try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'btn', detail: 'wxtab_' + b.dataset.wxt } })); } catch (x) {}
      try { var F = global.JMSunFlow; if (F && F.onTab) F.onTab(b.dataset.wxt); } catch (x) {}
      show(b.dataset.wxt, false);
    });
    function key(e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
      if (!root.isConnected) { document.removeEventListener('keydown', docKey); return; }
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Home') show(TABS[0].id, true); else if (e.key === 'End') show(TABS[TABS.length - 1].id, true); else step(e.key === 'ArrowLeft' ? -1 : 1);
    }
    function docKey(e) { // 창 안이 아닌 곳(몸통)에 초점이 있을 때도 ←/→ 로 탭을 바꿔요 — 창이 닫히면 스스로 떨어져요
      if (!root.isConnected) { document.removeEventListener('keydown', docKey); return; }
      if (box.contains(e.target)) return;
      if (e.target !== document.body && e.target !== document.documentElement) return;
      if (document.querySelector('.jmwq, .vid-ov, #adm:not([hidden])')) return;
      key(e);
    }
    if (!box.classList.contains('sf-box')) TABS.forEach(function (t) { draw(t.id); }); // 창 높이가 내용에 따라 달라지는 옛 틀에서만 한꺼번에 그려요. 한 틀(sf-box)은 창 크기가 정해져 있어서 누른 탭만 그려요(더 빨리 열려요)
    if (box._wxtKey) box.removeEventListener('keydown', box._wxtKey); // 늘 같은 칸이라 앞 창의 것이 쌓이지 않게
    box._wxtKey = key; box.addEventListener('keydown', key);
    document.addEventListener('keydown', docKey);
    show('now', false); // 늘 「지금」부터
  }
  function bindHours(pan) {
    var row = pan.querySelector('.wxt-hrow'); if (!row) return;
    var L = pan.querySelector('.wxt-scr.l'), R = pan.querySelector('.wxt-scr.r');
    function upd() { if (L) L.disabled = row.scrollLeft <= 4; if (R) R.disabled = row.scrollLeft >= row.scrollWidth - row.clientWidth - 4; }
    pan.querySelectorAll('.wxt-scr').forEach(function (b) {
      b.addEventListener('click', function () { row.scrollBy({ left: +b.dataset.scr * Math.round(row.clientWidth * 0.8), behavior: 'smooth' }); });
    });
    row.addEventListener('scroll', upd, { passive: true });
    // 마우스로 끌어서 옆으로(전자칠판 터치는 기본 스크롤)
    var x0 = null, s0 = 0, k = 1;
    function mv(e) { row.scrollLeft = s0 - (e.clientX - x0) * k; }
    function up() { x0 = null; row.classList.remove('drag'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }
    row.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      var st = document.getElementById('stage'); k = st ? 1920 / (st.getBoundingClientRect().width || 1920) : 1;
      x0 = e.clientX; s0 = row.scrollLeft; row.classList.add('drag');
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    requestAnimationFrame(upd);
  }

  global.JMWxTabs = { html: html, bind: bind, TABS: TABS, _hoursHtml: hoursHtml, _weekHtml: weekHtml, _moreHtml: moreHtml };
})(window);
