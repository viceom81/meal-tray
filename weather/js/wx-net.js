/*
 * wx-net.js — 날씨 받기의 「버티는 힘」 공용 도우미 (정문·배봉 같은 코드, 의존성 없음)
 * ------------------------------------------------------------------------------------
 * 쓰는 곳: js/api/weather-data.js(시간 띠·날씨 창·먼지) · js/env-engine.js(알약 기온·배경)
 *   NET.getJSON(url, { fetch, kind, lat, lon, timeoutMs, proxyUrl, delays, delays429, budgetMs, sleep, storage })
 *     1) 직접 호출(api.open-meteo.com)  2) 실패하면 서버 대체 경로(proxyUrl 이 있을 때만, 구글 서버)
 *     3) 둘 다 실패하면 잠깐 쉬었다가(기본 1.5초·6초 뒤, 429 면 5초·20초 뒤) 다시 — 최대 2번 더
 *   직접 호출이 「차단 추정」으로 막혔던 기기는 다음부터 대체 경로를 먼저 써요(proxyUrl 이 있을 때만, 10분 동안).
 *   날씨 예보 두 호출(시간 띠·날씨 창 / 알약·배경)은 「직접 호출」 때 한 번으로 합쳐 받아 각자 달라던 모양 그대로 나눠 줘요(NET.shared, 2026-12-24).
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

  // ───────── 예보 한 번만 받기 ─────────
  // 두 화면(weather-data.js · env-engine.js)이 달라는 값을 모두 담은 주소 하나로 받고, 각자 부탁한 주소의 항목·날짜만 잘라 돌려줘요.
  // 그래서 받는 쪽 코드는 예전 응답과 똑같은 모양을 봐요. 이 목록에 없는 항목이나 모르는 조건(models 등)을 부탁하면 합치지 않고 그 주소로 바로 받아요.
  var ALL = {
    hourly: ('temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,rain,showers,snowfall,weather_code,' +
      'cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,uv_index,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,' +
      'shortwave_radiation,direct_radiation,diffuse_radiation,is_day').split(','),
    current: ('temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,precipitation,snowfall,' +
      'wind_direction_10m,wind_gusts_10m,pressure_msl,is_day').split(','),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum,precipitation_probability_max,uv_index_max,wind_gusts_10m_max'.split(','),
    past: 1, days: 7
  };
  var KNOWN = { latitude: 1, longitude: 1, hourly: 1, current: 1, daily: 1, timezone: 1, past_days: 1, forecast_days: 1, wind_speed_unit: 1 };
  var SHARE_MS = 7 * 60000;   // 배경(12분마다)이 방금 받은 것을 시간 띠(30분마다)가 이어 써요: 30분째에는 6분 전(24분째) 것이 있어요
  var pool = {};              // 주소 → { at, used, p }

  /** 부탁한 주소 → { url: 합친 주소, want } · 합칠 수 없으면 null */
  function plan(url) {
    var m = /^(https:\/\/api\.open-meteo\.com\/v1\/forecast)\?(.*)$/.exec(url), q = {}, ok = true;
    if (!m) return null;
    m[2].split('&').forEach(function (kv) { var i = kv.indexOf('='); q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
    Object.keys(q).forEach(function (k) { if (!KNOWN[k]) ok = false; });
    var want = { past: +(q.past_days || 0), days: +(q.forecast_days || 7) };
    ['hourly', 'current', 'daily'].forEach(function (g1) {
      want[g1] = q[g1] ? q[g1].split(',') : null;
      if (want[g1] && want[g1].some(function (k) { return ALL[g1].indexOf(k) < 0; })) ok = false;
    });
    if (!ok || !want.hourly || q.timezone !== 'Asia/Seoul' || q.wind_speed_unit !== 'ms' || !(want.past >= 0 && want.past <= ALL.past) || !(want.days >= 1 && want.days <= ALL.days)) return null;
    return { want: want, url: m[1] + '?latitude=' + q.latitude + '&longitude=' + q.longitude + '&hourly=' + ALL.hourly.join(',') + '&current=' + ALL.current.join(',') + '&daily=' + ALL.daily.join(',') +
      '&timezone=Asia%2FSeoul&past_days=' + ALL.past + '&forecast_days=' + ALL.days + '&wind_speed_unit=ms' };
  }
  /** 합친 응답에서 부탁한 항목·날짜만(원래 응답과 같은 모양). 모양이 다르면 오류 */
  function cut(j, want) {
    var H = j && j.hourly, D = j && j.daily, all = ALL.past + ALL.days, off = ALL.past - want.past, n = want.past + want.days;
    if (!H || !H.time || H.time.length !== all * 24) throw mkErr('예보: 응답 형식이 달라요', 'format');
    var out = {};
    Object.keys(j).forEach(function (k) { if (!/^(hourly|current|daily)(_units)?$/.test(k)) out[k] = j[k]; });
    function pick(name, src, keys, fn) {
      if (!src || !keys) return;
      var o = out[name] = {};
      ['time', 'interval'].concat(keys).forEach(function (k) { if (src[k] !== undefined) o[k] = fn(src[k]); });
    }
    function same(v) { return v; }
    pick('hourly', H, want.hourly, function (a) { return a.slice(off * 24, (off + n) * 24); });
    pick('daily', D, want.daily, function (a) { return a.slice(off, off + n); });
    pick('current', j.current, want.current, same);
    ['hourly', 'current', 'daily'].forEach(function (k) { pick(k + '_units', j[k + '_units'], want[k], same); });
    return out;
  }
  /** 직접 호출. 같은 부탁자는 늘 새로 받고(새로 고침이 진짜 새로 고침이 되게), 다른 부탁자가 7분 안에 받은 것은 이어 써요 */
  function direct(url, o) {
    var P = o.kind ? plan(url) : null;
    if (!P) return one(url, o);
    var e = pool[P.url];
    if (!e || e.used[o.kind] || Date.now() - e.at > SHARE_MS || e.at > Date.now()) {
      e = pool[P.url] = { at: Date.now(), used: {}, p: one(P.url, o) };
      e.p.catch(function () { if (pool[P.url] === e) delete pool[P.url]; });   // 실패한 것은 남기지 않아요(다음 시도는 새로)
    }
    e.used[o.kind] = 1;
    return e.p.then(function (j) { return cut(j, P.want); }).catch(function (x) {
      if (x.cls === 'format' || x.status === 400) return one(url, o);   // 합친 부탁만 안 통하면 예전처럼 따로 받아요
      throw x;
    });
  }
  NET.shared = { plan: plan, cut: cut, reset: function () { pool = {}; } };   // 시험용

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
      }) : direct(url, o);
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
