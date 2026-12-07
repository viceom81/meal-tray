/*
 * wx-net.js — 날씨 받기의 「버티는 힘」 공용 도우미 (정문·배봉 같은 코드, 의존성 없음)
 * ------------------------------------------------------------------------------------
 * 쓰는 곳: js/api/weather-data.js(시간 띠·날씨 창·먼지) · js/env-engine.js(알약 기온·배경)
 *   NET.getJSON(url, { fetch, kind, lat, lon, timeoutMs, proxyUrl, delays, delays429, budgetMs, sleep, storage })
 *     1) 직접 호출(api.open-meteo.com)  2) 실패하면 서버 대체 경로(proxyUrl 이 있을 때만, 구글 서버)
 *     3) 둘 다 실패하면 잠깐 쉬었다가(기본 1.5초·6초 뒤, 429 면 5초·20초 뒤) 다시 — 최대 2번 더
 *   직접 호출이 「차단 추정」으로 막혔던 기기는 다음부터 대체 경로를 먼저 써요(proxyUrl 이 있을 때만, 10분 동안).
 *   실패하면 Error(.cls = timeout | blocked | 429 | http | format | other) 를 던져요.
 *
 *   NET.note(storage, feed, rec) / NET.status(storage) / NET.summary(storage) — 「날씨 점검」 한 줄(설정 메뉴)
 *   NET.usage(tag) — 사용 기록(UsageLog) 에 익명 한 줄(wx:fail_blocked 등). 같은 이유는 30분에 한 번만.
 * 개인정보 없음: 오류 종류·시각만 남겨요(주소·학생 정보·IP 없음). 저장 키는 학교별 앞말 보관함을 그대로 써요.
 * proxyUrl 은 config 의 weatherProxyUrl(비어 있으면 대체 경로 안 씀) — 서버 쪽은 docs/weather-proxy.md
 */
(function (g) {
  'use strict';
  if (g.JMWxNet && g.JMWxNet.getJSON) return;   // 이미 불러왔어요(classic + module 두 번 읽어도 하나만)
  var KEY = 'jm-weather.wxcheck.v1';
  var NET = {};
  var FEED_NAME = { weather: '날씨', dust: '먼지', env: '기온' };
  var CLS_WORD = { timeout: '시간초과', blocked: '네트워크 오류(차단 추정)', '429': '요청 한도(429)', http: '서버 오류', format: '응답 이상', other: '기타' };
  NET.CLS_WORD = CLS_WORD;

  function sleepDefault(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  function mkErr(msg, cls, status, retryAfter) { var e = new Error(msg); e.cls = cls; if (status) e.status = status; if (retryAfter) e.retryAfter = retryAfter; return e; }

  /** 오류 → 종류. 이미 .cls 가 있으면 그대로 */
  NET.classify = function (e) {
    if (!e) return 'other';
    if (e.cls) return e.cls;
    var n = e.name || '', m = String(e.message || '');
    if (n === 'AbortError' || /abort|timed? ?out/i.test(m)) return 'timeout';
    if (n === 'SyntaxError') return 'blocked';                  // 200 인데 JSON 이 아님 = 차단 안내 페이지 추정
    if (n === 'TypeError' || /failed to fetch|networkerror|load failed|network request/i.test(m)) return 'blocked';
    var h = /HTTP (\d{3})/.exec(m);
    if (h) { var s = +h[1]; return s === 429 ? '429' : (s === 403 || s === 407 || s === 451) ? 'blocked' : s >= 500 ? 'http' : 'other'; }
    return 'other';
  };

  function one(url, o) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, o.timeoutMs || 10000) : null;
    return Promise.resolve().then(function () {
      return o.fetch(url, { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
    }).then(function (r) {
      if (!r.ok) {
        var ra = r.headers && r.headers.get ? +r.headers.get('retry-after') : 0;
        var cls = r.status === 429 ? '429' : (r.status === 403 || r.status === 407 || r.status === 451) ? 'blocked' : r.status >= 500 ? 'http' : 'other';
        throw mkErr('HTTP ' + r.status + ' ' + String(url).split('?')[0], cls, r.status, ra > 0 ? ra : 0);
      }
      return r.json();
    }).then(function (j) { if (timer) clearTimeout(timer); return j; },
      function (e) { if (timer) clearTimeout(timer); if (!e.cls) e.cls = NET.classify(e); throw e; });
  }

  function proxyUrlFor(base, kind, lat, lon) {
    return base + (base.indexOf('?') < 0 ? '?' : '&') + 'action=weatherGet&kind=' + encodeURIComponent(kind) + '&lat=' + lat + '&lon=' + lon;
  }

  function preferProxy(storage, base) {
    if (!base) return false;
    try { var s = JSON.parse(storage && storage.getItem(KEY) || 'null'); return !!(s && s.directBlockedAt && Date.now() - s.directBlockedAt < 10 * 60000); } catch (e) { return false; }
  }

  /** 직접 → 대체 경로 → 쉬었다 다시. 결과: json (o.onInfo 로 { via, tries, cls } 알림) */
  NET.getJSON = function (url, o) {
    o = o || {};
    var sleep = o.sleep || sleepDefault;
    var delays = o.delays || [1500, 6000], delays429 = o.delays429 || [5000, 20000];
    var budget = o.budgetMs || 30000, t0 = Date.now();
    var proxy = o.proxyUrl && o.kind && o.lat != null ? proxyUrlFor(o.proxyUrl, o.kind, o.lat, o.lon) : '';
    var first = preferProxy(o.storage, proxy) ? 'proxy' : 'direct';
    var info = { via: '', tries: 0, cls: '', proxyTried: false };
    var i = 0, lastErr = null;
    function attemptRoute(route) {
      info.tries++;
      var p = route === 'proxy' ? one(proxy, o).then(function (j) {
        if (j && (j.error === true || j.ok === false)) throw mkErr('proxy: ' + (j.message || '실패'), 'other');
        return j;
      }) : one(url, o);
      if (route === 'proxy') info.proxyTried = true;
      return p.then(function (j) { info.via = route; return j; });
    }
    function round() {
      var routes = proxy ? (first === 'proxy' ? ['proxy', 'direct'] : ['direct', 'proxy']) : ['direct'];
      var k = 0;
      function next() {
        return attemptRoute(routes[k]).catch(function (e) {
          lastErr = e; if (routes[k] === 'direct') info.directCls = e.cls;
          if (++k < routes.length) return next();
          throw e;
        });
      }
      return next();
    }
    function loop() {
      return round().then(function (j) { if (o.onInfo) o.onInfo(info); return j; }, function (e) {
        lastErr = e; info.cls = e.cls || NET.classify(e);
        if (i >= delays.length) { if (o.onInfo) o.onInfo(info); e.info = info; throw e; }
        var wait = info.cls === '429' ? delays429[Math.min(i, delays429.length - 1)] : delays[i];
        if (e.retryAfter) wait = Math.max(wait, Math.min(e.retryAfter, 30) * 1000);
        i++;
        if (Date.now() - t0 + wait > budget && i > 1) { if (o.onInfo) o.onInfo(info); e.info = info; throw e; }
        return sleep(wait).then(loop);
      });
    }
    return loop();
  };

  // ───────── 점검 기록(이 기기, 학교별 앞말 보관함) ─────────
  function rd(st) { try { var s = JSON.parse(st && st.getItem(KEY) || 'null'); if (s && typeof s === 'object') return s; } catch (e) {} return { feeds: {} }; }
  function wr(st, s) { try { st && st.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  /** rec = { ok:true, via:'direct'|'proxy', tries } | { ok:false, cls, stale?:true } */
  NET.note = function (st, feed, rec) {
    var s = rd(st); s.feeds = s.feeds || {};
    var f = s.feeds[feed] = s.feeds[feed] || {}, t = Date.now();
    if (rec.ok) { f.okAt = t; f.via = rec.via || 'direct'; f.tries = rec.tries || 1; f.cls = ''; f.failN = 0; if (rec.via === 'direct') delete s.directBlockedAt; }
    else { f.failAt = t; f.cls = rec.cls || 'other'; f.failN = (f.failN || 0) + 1; }
    if (rec.directCls === 'blocked') s.directBlockedAt = t;
    wr(st, s);
  };
  NET.status = function (st) { return rd(st); };
  function clock(ms) {
    var d = new Date(ms), n = new Date(), h = d.getHours(), m = d.getMinutes();
    var same = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
    return (same ? '' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ') + (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m;
  }
  NET.clock = clock;
  /** 설정 메뉴 한 줄: 「날씨 점검 · 최근 성공 오전 7:30(직접) · 마지막 실패 8:12 네트워크 오류(차단 추정)」 */
  NET.summary = function (st) {
    var s = rd(st), fs = s.feeds || {}, okAt = 0, via = '', failAt = 0, cls = '', feed = '';
    ['weather', 'env', 'dust'].forEach(function (k) {
      var f = fs[k]; if (!f) return;
      if (f.okAt && f.okAt > okAt) { okAt = f.okAt; via = f.via; }
      if (f.failAt && (f.failAt > failAt || (k !== 'dust' && feed === 'dust' && f.failAt >= failAt - 60000))) { failAt = f.failAt; cls = f.cls; feed = k; }   // 같은 때면 날씨·기온 실패를 먼저 보여요
    });
    if (!okAt && !failAt) return '날씨 점검 · 아직 기록이 없어요';
    var out = '날씨 점검 · ' + (okAt ? '최근 성공 ' + clock(okAt) + (via === 'proxy' ? '(서버 경유)' : '') : '아직 성공한 적 없어요');
    if (failAt && failAt >= okAt) out += ' · 실패 이유: ' + (CLS_WORD[cls] || '기타') + (FEED_NAME[feed] && feed !== 'weather' ? '(' + FEED_NAME[feed] + ')' : '');
    else if (failAt) out += ' · 앞서 실패: ' + (CLS_WORD[cls] || '기타') + ' ' + clock(failAt);
    return out;
  };

  // ───────── 사용 기록(익명) ─────────
  var lastUse = {};
  NET.usage = function (tag) {
    try {
      var t = Date.now(); if (lastUse[tag] && t - lastUse[tag] < 30 * 60000) return; lastUse[tag] = t;
      if (g.UsageLog && g.UsageLog.log) g.UsageLog.log('wx', tag);
    } catch (e) {}
  };
  NET._resetUsage = function () { lastUse = {}; };   // 시험용
  NET.usageNames = { 'wx:fail_timeout': '날씨 못 받음: 시간초과', 'wx:fail_blocked': '날씨 못 받음: 네트워크 오류(차단 추정)', 'wx:fail_429': '날씨 못 받음: 요청 한도(429)', 'wx:fail_http': '날씨 못 받음: 서버 오류', 'wx:fail_format': '날씨 못 받음: 응답 이상', 'wx:fail_other': '날씨 못 받음: 기타', 'wx:ok_retry': '날씨 받음: 다시 시도 끝에', 'wx:ok_proxy': '날씨 받음: 서버 경유', 'wx:stale_used': '날씨: 저장된 값 사용', 'wx:sample': '날씨: 예시(못 받았어요)' };

  /** 설정 메뉴 줄 그리기(있으면) */
  NET.paint = function (st) {
    try { var el = g.document && g.document.getElementById('wxCheck'); if (el) el.textContent = NET.summary(st); } catch (e) {}
  };

  g.JMWxNet = NET;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
