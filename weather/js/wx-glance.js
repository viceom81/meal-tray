/*
 * wx-glance.js — 「날씨 자세히」 창 첫 화면(지금 탭)의 「오늘 한눈에」 (서울정문학교 정문학교 상황판, 2026-12-06)
 * ------------------------------------------------------------------
 * 학생은 글을 거의 못 읽어서 그림 · 큰 숫자 · 낱말 한 개로 보여요. 이미 받은 자료만 써요(새 외부 호출 없음) — 값이 없으면 그 칸은 숨겨요.
 *   큰 그림 + 기온 숫자 + 낱말(더워요·따뜻해요·쌀쌀해요·추워요 = js/temp-bands.js 4칸, 표시 기온 기준 · 체감은 작은 칸에만)
 *   칸 네 개: 바람(세기 네 칸 + 낱말 = js/wind-logic.js 단계, 누르면 바람 공부) · 비(지금·앞으로 2시간) · 미세먼지 · 옷차림
 *   오른쪽은 큰 날씨 장면(js/wx-scene.js — 창을 열 때만 받아요). 읽어 주는 문장에는 바람이 많이 부는 날(4 m/s 이상)만 바람이 들어가요.
 * 비 판정: js/dress-rules.js 의 rainJudge 가 있으면 그 결과를 읽기만 해요(옷 입히기 쪽과 같은 판정). 없으면 시간별 자료로 단순 표시.
 * 쓰는 곳: app.js openDetail() → JMWxGlance.html(info) · info.say 는 누르면 읽어 줄 문장(JMWxGlance.sayOf)
 *   info = { temp, feels, hi, lo, pop, icon, state, rain:{status,when,at}|null, dust:{grade,word,face}|null, sunrise:'HH:MM'|null, sunset:'HH:MM'|null, wind: 풍속 m/s|null, isNow, dayLabel }
 * 공개: window.JMWxGlance = { html, windOf, windy, wordOf, rainOf, rainFromTimeline, sayOf }  (node 에서도 globalThis 로 생겨요)
 */
(function (root) {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  function TBands() { return root.JMTempBands || null; }

  /** 낱말 한 개 + 색: 화면에 크게 보이는 기온(표시 기온) → temp-bands.js simple4 4칸 { word, color, bg, ink, id } (없으면 null)
   *  온도계 활동(js/thermo-activity.js)·보기와 같은 한 규칙이에요. 체감온도는 낱말·색에 쓰지 않고 작은 「체감」 칸에만 보여 줘요. */
  function wordOf(temp) {
    var TB = TBands();
    if (!TB || !isNum(temp)) return null;
    var s = TB.simple4(Math.round(temp)); return s ? { id: s.id, word: s.word, color: s.color, bg: s.bg, ink: s.ink } : null;
  }

  /** 시간별 자료만으로 단순 판정(rainJudge 가 없을 때): 지금부터 hours 시간 안에 비·눈 신호가 있나. → { status:'need'|'none'|'unknown', when, at } */
  function rainFromTimeline(timeline, now, hours, prob) {
    hours = hours || 2; prob = prob == null ? 40 : prob;
    if (!timeline || !timeline.length || !now) return { status: 'unknown', when: null, at: null };
    var nh = now.getHours(), y = now.getFullYear(), mo = now.getMonth(), d = now.getDate();
    var wet = { rain: 1, shower: 1, snow: 1, thunder: 1, sleet: 1 }, miss = 0, n = 0;
    for (var k = 0; k < hours; k++) {
      var dt = new Date(y, mo, d, nh + k), ymd = dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2), hh = dt.getHours();
      var s = null; n++;
      for (var i = 0; i < timeline.length; i++) if (timeline[i].date === ymd && timeline[i].hour === hh) { s = timeline[i]; break; }
      if (!s || s.missing) { miss++; continue; }
      if (wet[s.state] || (s.precipProb != null && s.precipProb >= prob)) return { status: 'need', when: k === 0 ? 'now' : 'soon', at: ('0' + hh).slice(-2) + ':00' };
    }
    return miss ? { status: 'unknown', when: null, at: null } : { status: 'none', when: null, at: null };
  }
  /** 옷 입히기 쪽 판정(JMDressRules.rainJudge)을 읽기만 해요. 없거나 못 구하면 시간별 자료로 단순 판정 */
  function rainOf(board, now, timeline) {
    var R = root.JMDressRules;
    if (R && typeof R.rainJudge === 'function' && typeof R.rainInput === 'function') {
      try { var r = R.rainJudge(R.rainInput({ board: board || undefined })); if (r && r.status && r.status !== 'unknown') return { status: r.status, when: r.when, at: r.at }; } catch (e) {}
    }
    return rainFromTimeline(timeline || (board && board.timeline), now);
  }

  var ICON = {
    umb: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 25a19 19 0 0 1 38 0z" fill="#3A8FD9"/><path d="M24 25v13a4.5 4.5 0 0 1-9 0" fill="none" stroke="#5B7083" stroke-width="3.4" stroke-linecap="round"/><path d="M24 4v3" stroke="#5B7083" stroke-width="3.4" stroke-linecap="round"/></svg>',
    umbNo: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 25a19 19 0 0 1 38 0z" fill="#C9D3DC"/><path d="M24 25v13a4.5 4.5 0 0 1-9 0" fill="none" stroke="#9AA8B5" stroke-width="3.4" stroke-linecap="round"/><path d="M24 4v3" stroke="#9AA8B5" stroke-width="3.4" stroke-linecap="round"/></svg>'
  };
  var DUST_COL = { 1: '#1F6FB8', 2: '#157A3A', 3: '#A85200', 4: '#C42626' };   // 옅은 칸 바탕에서 대비 4.5:1 이상

  function rainText(r, pop) {
    if (r && r.status === 'need') {
      var hh = r.at ? (+r.at.slice(0, 2)) + '시' : '';
      return r.when === 'now' ? { word: '비가 와요', sub: '', on: true } : { word: '곧 비가 와요', sub: hh ? hh + '쯤' : '', on: true };
    }
    if (r && r.status === 'none') return { word: '비가 안 와요', sub: '앞으로 2시간', on: false };
    if (isNum(pop)) return { word: pop >= 50 ? '비 올 수 있어요' : '비가 안 와요', sub: '', on: pop >= 50 };
    return null;
  }

  /** 바람 낱말 한 개 + 색(js/wind-logic.js 단계 그대로). 풍속을 모르거나 지금이 아니면 null */
  function windOf(info) { var L = root.JMWindLogic; return L && info && info.isNow !== false && isNum(info.wind) ? L.bandOf(info.wind) : null; }
  /** 바람이 많이 부는 날(씽씽·휙휙 = 4 m/s 이상)인가 */
  function windy(info) { var b = windOf(info); return !!b && b.stage >= 2; }

  /** 읽어 줄 문장(음성) */
  function sayOf(info) {
    var w = wordOf(info.temp), parts = [];
    if (isNum(info.temp)) parts.push((info.isNow === false ? (info.dayLabel || '') + ' ' : '지금 ') + info.temp + '도' + (w ? ', ' + w.word : '') + '.');
    var rt = info.isNow === false ? null : rainText(info.rain, info.pop);
    if (rt) parts.push(rt.word + '.');
    if (windy(info)) parts.push(windOf(info).say + '.');
    if (info.isNow !== false && info.dust && info.dust.word) parts.push('미세먼지는 ' + info.dust.word + '.');
    return parts.join(' ');
  }

  var SF_OF = { rain: 'rain', wind: 'wind' };   // 칸 → 눌렀을 때 이어지는 학습(js/sun-flow.js 가 있을 때만 눌려요 · 없으면 그냥 칸)
  function tile(cls, bg, pic, k, big, sub) {
    var sf = SF_OF[String(cls).split(' ')[0]];
    return '<div class="wxg-t ' + cls + '"' + (sf ? ' data-sf="' + sf + '"' : '') + (bg ? ' style="background:' + bg + '"' : '') + '><span class="pic">' + pic + '</span><span class="tx"><em>' + esc(k) + '</em><b>' + big + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></div>';
  }

  /** 바람 세기 네 칸(낮은 칸부터 켜져요) — 숫자를 몰라도 높이로 보여요 */
  function windBars(b) {
    var o = '', i; for (i = 0; i < 4; i++) o += '<i' + (i <= b.stage ? ' class="on" style="background:' + b.color + '"' : '') + '></i>';
    return '<span class="wxg-bars" aria-hidden="true">' + o + '</span>';
  }

  /** 오늘 한눈에 html — 왼쪽 큰 글자 + 칸 네 개(바람 · 비 · 미세먼지 · 옷차림), 오른쪽(.wxg-view)은 큰 날씨 장면(js/wx-scene.js) 자리.
   *  값이 없는 칸은 숨겨요. 체감·최고·최저는 큰 글자 아래 한 줄, 습도·해 뜨고 지는 시각은 「자세히」 탭에 있어요.
   *  extra: 옷차림 칸 html(app.js 가 만들어요) */
  function html(info, extra) {
    info = info || {};
    var w = wordOf(info.temp), now = info.isNow !== false, T = [], L = [];
    if (isNum(info.feels) && now) L.push('체감 ' + info.feels + '°');
    if (isNum(info.hi)) L.push('최고 ' + info.hi + '°');
    if (isNum(info.lo)) L.push('최저 ' + info.lo + '°');
    var hero = '<button type="button" class="wxg-hero" data-sf="thermo" data-say="' + esc(sayOf(info)) + '" aria-label="' + esc(sayOf(info) || '날씨') + ' (누르면 읽어 줘요)">' +
      '<span class="wxg-top">' + (info.icon ? '<span class="wxg-pic"><img class="kma-ico" src="' + esc(info.icon) + '" alt=""></span>' : '') + (info.sky ? '<span class="wxg-sky">' + esc(info.sky) + '</span>' : '') + '</span>' +
      '<span class="wxg-mid"><span class="wxg-temp">' + (isNum(info.temp) ? info.temp + '<i>°</i>' : '-') + '</span>' +
      (w ? '<span class="wxg-word" style="color:' + w.ink + ';background:' + w.bg + '">' + esc(w.word) + '</span>' : '') + '</span>' +
      (L.length ? '<span class="wxg-hl">' + L.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</span>' : '') + '</button>';
    var wb = windOf(info);
    if (wb) T.push(tile('wind s' + wb.stage, '', windBars(wb), '바람', '<span style="color:' + wb.color + '">' + esc(wb.word) + '</span>', info.wind + ' m/s'));
    var rt = rainText(now ? info.rain : null, info.pop);
    if (rt) T.push(tile('rain' + (rt.on ? ' on' : ''), '', rt.on ? ICON.umb : ICON.umbNo, '비', esc(rt.word), rt.on && rt.sub ? rt.sub : isNum(info.pop) ? '확률 ' + info.pop + '%' : ''));
    if (now && info.dust && info.dust.grade >= 1) {
      var g = info.dust.grade;
      T.push('<div class="wxg-t dust" data-sf="dust"><span class="pic">' + (info.dust.face ? '<img src="' + esc(info.dust.face) + '" alt="">' : '') + '</span><span class="tx"><em>미세먼지</em><b style="color:' + DUST_COL[g] + '">' + esc(info.dust.word || '') + '</b></span></div>');
    }
    if (extra) T.push(extra);
    return '<div class="wxg" role="group" aria-label="' + esc((info.dayLabel || '오늘') + ' 한눈에') + '">' + hero + '<div class="wxg-view" aria-hidden="true"></div>' + (T.length ? '<div class="wxg-tiles n' + T.length + '">' + T.join('') + '</div>' : '') + '</div>';
  }

  // ── 바람 칸 누르면 바람 활동(JMWindAct · 한 틀(sunFlow)이 꺼졌을 때) ──────────────────────────────────────────
  // 창을 연 뒤 app.js openDetail() 이 markWind() 를 한 번 불러요(예전처럼 화면 전체를 늘 지켜보지 않아요 → 상황판이 가벼워요). 바람 칸(.wxg-t.wind)에 속성(data-wx-cell="wind")과
  // 표시(▶ 눌러요)를 붙이고, 클릭은 document 위임으로 받아요. JMWindAct 가 아직 없으면 아무것도 붙이지 않아서 보통 칸 그대로예요.
  var CELL_CLOSE = '[data-act="close"],[data-close],[data-a="close"],.x,.wa-x,button[aria-label="닫기"]';
  function markWind(scope) {
    var W = root.JMWindAct, doc = root.document, box = scope || (doc && doc.getElementById('modalBox'));
    if (!W || typeof W.open !== 'function' || !box) return null;
    var hit = box.querySelector('.wxg-t.wind');
    if (!hit) return null;
    if (hit.getAttribute('data-wx-cell') !== 'wind') {
      hit.setAttribute('data-wx-cell', 'wind'); hit.setAttribute('role', 'button'); hit.setAttribute('tabindex', '0');
      hit.setAttribute('aria-label', '바람 ' + (hit.textContent || '').replace(/\s+/g, ' ').trim() + ' (눌러서 바람 알아보기)');
      hit.classList.add('wxg-press');
      var go = doc.createElement('span'); go.className = 'wxg-go'; go.setAttribute('aria-hidden', 'true'); go.innerHTML = '<i>\u25B6</i><small>눌러요</small>';
      hit.appendChild(go);
    }
    return hit;
  }
  function windSpeedOf(cell) { var v = cell && cell.querySelector('small'), m = v ? /-?\d+(\.\d+)?/.exec(v.textContent || '') : null; return m ? parseFloat(m[0]) : undefined; }
  var winBusy = 0;
  function openWind(cell) {
    var W = root.JMWindAct, doc = root.document, stage = doc && doc.getElementById('stage');
    if (!W || typeof W.open !== 'function' || !stage) return false;
    var SFL = root.JMSunFlow;   // 해 → 날씨 자세히 한 틀(config.sunFlow unified): 같은 틀 안에서 열고, 뒤로·닫기도 한 규칙
    if (SFL && typeof SFL.on === 'function' && SFL.on() && typeof SFL.go === 'function') return SFL.go('wind', { from: 'cell' });
    var t = Date.now(); if (t - winBusy < 700) return false; winBusy = t;
    var B = root.JMBoard || {}, before = Array.prototype.slice.call(stage.children);
    try { if (typeof B.chime === 'function') B.chime(); } catch (e) {}
    var wind = windSpeedOf(cell);
    W.open(stage, {
      wind: wind, level: undefined,
      speak: typeof B.speak === 'function' ? function (x) { B.speak(x); } : (typeof root.speak === 'function' ? function (x) { root.speak(x); } : undefined),
      onClose: function () { winBusy = 0; try { cell && cell.isConnected && cell.focus({ preventScroll: true }); } catch (e) {} }   // 날씨 창은 그대로 아래에 남아 있어요
    });
    // 뒤로가기(js/back-nav.js): 활동 겹을 맨 위 창으로 알려 줘서, 뒤로 가기는 활동만 닫아요(날씨 창은 그대로)
    var el = null, now = Array.prototype.slice.call(stage.children), i;
    for (i = now.length - 1; i >= 0; i--) if (before.indexOf(now[i]) < 0) { el = now[i]; break; }
    if (el && root.JMBack && typeof root.JMBack.register === 'function') {
      root.JMBack.register({
        root: function () { return el.isConnected ? el : null; },
        close: function (r) {
          var c = r.querySelector(CELL_CLOSE);
          if (c) { c.click(); return true; }
          if (typeof W.close === 'function') { W.close(); return true; }
          return false;
        }
      });
    }
    return true;
  }
  function bindWind() {
    var doc = root.document; if (!doc || root.__wxgWindBound) return; root.__wxgWindBound = true;
    var cellOf = function (e) { return e.target && e.target.closest ? e.target.closest('[data-wx-cell="wind"]') : null; };
    doc.addEventListener('click', function (e) { var c = cellOf(e); if (c) openWind(c); });
    doc.addEventListener('keydown', function (e) { if (e.key !== 'Enter' && e.key !== ' ') return; var c = cellOf(e); if (c) { e.preventDefault(); openWind(c); } });
  }
  if (root.document) { if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', bindWind); else bindWind(); }

  root.JMWxGlance = { html: html, windOf: windOf, windy: windy, wordOf: wordOf, rainOf: rainOf, rainFromTimeline: rainFromTimeline, sayOf: sayOf, markWind: markWind, openWind: openWind };
})(typeof window !== 'undefined' ? window : globalThis);
