/*
 * health-view.js — 「종합 점검」 화면(읽기 전용): window.JMHubHealthView
 * ------------------------------------------------------------------------------------------------
 * 불러오는 것(모두 공개 파일, 키·토큰 없음, 쓰기 없음):
 *   data/health.json(정기 실행하는 GitHub Actions 가 만든 점검 자료) · data/health-config.json · data/units.json · data/approved.json
 *   ../weather/schools/index.json · <id>.json · 학교별 manifest · 정문 보호 파일(SHA-256 을 이 화면에서 직접 계산)
 * 못 읽은 것은 모두 「확인 못 함」으로 보여요(오프라인·파일 없음에서도 화면이 죽지 않음).
 *   주소로 연결한 학교는 앱이 넘겨 준 목록(D.links)에서 받고, 나이스 학교기본정보로 번호·이름만 한 번 맞춰 봐요(학교마다 1번)
 * 서버(Apps Script)는 부르지 않아요 → 서버가 옛 버전이어도 이 화면은 그대로 동작해요.
 */
(function (g) {
  'use strict';
  var H = g.JMHubHealth, C = g.JMHubCore;
  var FAR = g.JMHubPlace.FAR, DATA = g.JMHubPlace.DATA, BASE = FAR + 'weather/'; // 상황판 파일이 있는 곳(js/place.js)
  var D = null; // 앱이 넘겨 주는 도우미 { esc, render, schools }
  var S = { loading: false, started: false, at: 0, snap: null, cfg: null, units: null, approved: null, datacheck: null, live: null, liveErr: false, entries: [], houses: [], manifests: {}, unitLive: {}, sharedUrl: '', net: {}, linkLive: {}, linkRev: 0 };
  var bound = false, TAB = ''; // TAB: 목록 화면에서 펼친 갈래(cap·cf·iso·sch·unit)
  function links() { var l = D && D.links ? D.links() : []; return Array.isArray(l) ? l : []; }
  /** 주소로 연결한 학교: 나이스에 그 번호의 학교가 있고 이름·종류가 같은지. 넷씩, 학교마다 한 번만 */
  function checkLinks() {
    var L = S.linkLive, todo = links().filter(function (x) { return !L[x.id] && /^[A-Z]\d{2}$/.test(x.atpt) && /^\d{7}$/.test(x.code); }); if (!todo.length) return;
    todo.forEach(function (x) { L[x.id] = { state: 'wait' }; });
    function next() {
      var x = todo.shift(); if (!x) return Promise.resolve();
      return jget(C.schoolUrl(x.atpt, x.code)).then(function (r) {
        var p = r.ok ? C.parseSchoolInfo(r.data) : { ok: false }, it = [], row, want = x.lane === 'school' ? '특수학교' : '초등학교';
        if (!p.ok) it.push({ state: 'unknown', code: 'unreachable' });
        else if (!(row = p.rows.filter(function (y) { return y.atpt === x.atpt && y.code === x.code; })[0])) it.push({ state: 'bad', code: 'code-unknown', facts: { atpt: x.atpt, code: x.code } });
        else if (row.name !== x.name) it.push({ state: 'bad', code: 'name-differs', facts: { neisName: row.name, setName: x.name } });
        else if (row.kind && row.kind !== want) it.push({ state: 'warn', code: 'level-differs', facts: { neisKind: row.kind, setKind: want } });
        L[x.id] = { state: it.length ? it[0].state : 'ok', items: it, at: new Date().toISOString() };
      }).then(next);
    }
    Promise.all([next(), next(), next(), next()]).then(function () { S.linkRev++; if (D && S.linkLive === L) D.render(); });
  }

  function esc(s) { return D && D.esc ? D.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ───── 불러오기: 실패해도 reject 하지 않고 { ok:false } ───── */
  function jget(url) {
    var done = false;
    return new Promise(function (ok) {
      var t = setTimeout(function () { if (!done) { done = true; ok({ ok: false, err: 'net' }); } }, 12000);
      try {
        fetch(url, { cache: 'no-cache' }).then(function (r) {
          if (!r.ok) return { ok: false, err: 'http' };
          return r.json().then(function (j) { return { ok: true, data: j }; }, function () { return { ok: false, err: 'json' }; });
        }, function () { return { ok: false, err: 'net' }; }).then(function (x) { if (!done) { done = true; clearTimeout(t); ok(x); } });
      } catch (e) { if (!done) { done = true; clearTimeout(t); ok({ ok: false, err: 'net' }); } }
    });
  }
  /** 창고 사이트가 상황판과 같은 사이트(github.io 같은 주인)면 지금 직접 열어 봐요 → true(열림)·false(안 열림)·null(확인 안 함: 다른 사이트·주소 없음).
   *  다른 사이트로는 요청을 보내지 않아요. 점검 자료(data/health.json)가 오래됐거나 비어 있어도 「확인 못 함」 대신 지금 상태가 보여요. */
  function siteCheck(u) {
    var url = null; try { url = u && u.site ? new URL(String(u.site)) : null; } catch (e) { url = null; }
    if (!url || url.origin !== new URL(FAR, location.href).origin) return Promise.resolve(null);
    return new Promise(function (ok) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; ok(null); } }, 10000);
      fetch(url.href, { cache: 'no-store', credentials: 'omit' }).then(function (r) { if (!done) { done = true; clearTimeout(t); ok(!!r.ok); } }, function () { if (!done) { done = true; clearTimeout(t); ok(null); } });
    });
  }
  function liveHash(rel) {
    return new Promise(function (ok) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; ok(null); } }, 12000);
      try {
        fetch(FAR + rel, { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : null; }, function () { return null; }).then(function (b) {
          if (done) return; done = true; clearTimeout(t);
          ok(b != null ? H.protectHash(b) : null); // 캐시 번호(?v=·APP_V)는 빼고 비교(health.js normText)
        }, function () { if (!done) { done = true; clearTimeout(t); ok(null); } });
      } catch (e) { if (!done) { done = true; clearTimeout(t); ok(null); } }
    });
  }
  var PROFILE_OK = /^weather\/schools\/[a-z0-9-]+\.json$/;
  var MANIFEST_OK = /^schools\/[a-z0-9-]+\/manifest\.webmanifest$/;

  function load(force) {
    if (S.loading) return Promise.resolve();
    S.loading = true; S.started = true; if (D) D.render();
    var cachedHouses = !force && D && D.houses ? D.houses() : null; if (cachedHouses && !cachedHouses.length) cachedHouses = null; if (force) S.linkLive = {};
    var cfgP = jget(DATA + 'health-config.json'), snapP = jget(DATA + 'health.json'), unitsP = jget(DATA + 'units.json'), apprP = jget(DATA + 'approved.json'), idxP = jget(BASE + 'schools/index.json'), dcP = jget(DATA + 'datacheck.json'), hsP = cachedHouses ? Promise.resolve({ ok: true, data: { houses: cachedHouses } }) : (g.JMHubPlace.own || (D && D.mock) ? jget(DATA + 'houses.json') : Promise.resolve({ ok: false }));
    return Promise.all([cfgP, snapP, unitsP, apprP, idxP, dcP, hsP]).then(function (r) {
      S.cfg = r[0].ok ? r[0].data : null; S.snap = r[1].ok && r[1].data && r[1].data.v === 1 ? r[1].data : null; S.units = r[2].ok ? r[2].data : null; S.approved = r[3].ok ? r[3].data : null;
      S.datacheck = r[5].ok && r[5].data && r[5].data.v === 1 ? r[5].data : null; // 공공데이터 점검 자료(없어도 화면은 설정 점검만으로 동작)
      S.houses = r[6].ok && r[6].data && Array.isArray(r[6].data.houses) ? r[6].data.houses.filter(function (h) { return h && C.SCHOOL_RE.test(h.id) && h.p; }) : []; // 공동 창고를 쓰는 학교
      S.net = { cfg: r[0].ok, snap: r[1].ok, units: r[2].ok, approved: r[3].ok, index: r[4].ok, datacheck: r[5].ok };
      var list = r[4].ok && r[4].data && Array.isArray(r[4].data.schools) ? r[4].data.schools.filter(function (s) { return s && C.SCHOOL_RE.test(s.id); }) : [];
      S.defaultId = (r[4].ok && r[4].data && r[4].data['default']) || 'jeongmun';
      if (!list.length && D && D.schools) list = D.schools().slice(); // 목록 파일을 못 읽으면 앱이 가진 목록(있으면)
      S.sharedUrl = (g.WEATHER_CONFIG && g.WEATHER_CONFIG.suggestBox && g.WEATHER_CONFIG.suggestBox.msgApiUrl) || '';
      var protect = (S.cfg && S.cfg.protect) || [];
      var prof = Promise.all(list.map(function (s) {
        var path = String(s.profile || '').replace(/^\/+/, '');
        if (!PROFILE_OK.test(path)) path = 'weather/schools/' + s.id + '.json';
        return jget(FAR + path).then(function (x) { return { id: s.id, name: s.name, short: s.short, p: x.ok && x.data && typeof x.data === 'object' ? x.data : null, err: x.ok ? '' : x.err }; });
      }));
      var hashes = Promise.all(protect.map(function (rel) { return liveHash(rel).then(function (h) { return [rel, h]; }); }));
      S.unitLive = {};
      var sites = Promise.all(((S.units && S.units.units) || []).map(function (u) { return siteCheck(u).then(function (v) { if (typeof v === 'boolean') S.unitLive[u.id] = v; }); }));
      return Promise.all([prof, hashes, sites]).then(function (rr) {
        S.entries = rr[0];
        S.live = {}; var got = 0; rr[1].forEach(function (x) { S.live[x[0]] = x[1]; if (x[1]) got++; }); S.liveErr = protect.length > 0 && !got;
        return Promise.all(S.entries.filter(function (e) { return e.id !== S.defaultId && e.p && MANIFEST_OK.test(String(e.p.manifest || '')); }).map(function (e) {
          return jget(BASE + e.p.manifest).then(function (x) { S.manifests[e.id] = x.ok && x.data ? { state: 'ok', start_url: x.data.start_url, id: x.data.id } : { state: x.err === 'net' ? 'unknown' : 'missing' }; });
        }));
      });
    }).then(function () { S.at = Date.now(); }, function () { /* 어떤 경우에도 화면은 살아 있어야 해요 */ }).then(function () { S.loading = false; if (D) D.render(); });
  }

  /* ───── 그리기 도우미 ───── */
  function chip(st, txt) { return '<span class="hs hs-' + esc(st) + '">' + esc(txt || H.LABEL[st] || st) + '</span>'; }
  function dotFor(st) { return '<i class="hd hd-' + esc(st) + '" aria-hidden="true"></i>'; }
  function day(iso) { var d = new Date(iso); if (!isFinite(d)) return '확인 못 함'; var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function meter(label, m, extra) {
    if (!m || m.bytes == null) return '<div class="meter-box"><div class="meter-top"><b>' + esc(label) + '</b>' + chip('unknown') + '</div><p class="sub">크기를 읽지 못했어요(확인 못 함).</p></div>';
    var w = m.limit ? H.pct(m.bytes, m.limit) : 0, wm = m.limit && m.warn ? H.pct(m.warn, m.limit) : null;
    return '<div class="meter-box"><div class="meter-top"><b>' + esc(label) + '</b>' + chip(m.level, m.level === 'ok' ? '여유' : m.level === 'warn' ? '경고선 넘음' : '한도 넘음') + '</div>' +
      '<div class="meter ' + esc(m.level) + '" role="img" aria-label="' + esc(label + ' ' + H.fmtBytes(m.bytes) + ' / 한도 ' + H.fmtBytes(m.limit)) + '"><i style="width:' + w + '%"></i>' + (wm != null ? '<span class="mk" style="left:' + wm + '%" title="경고선 ' + esc(H.fmtBytes(m.warn)) + '"></span>' : '') + '</div>' +
      '<p class="meter-n"><b>' + esc(H.fmtBytes(m.bytes)) + '</b> / 한도 ' + esc(H.fmtBytes(m.limit)) + ' <small>(경고선 ' + esc(H.fmtBytes(m.warn)) + ' · ' + w + '%)</small></p>' + (extra || '') + '</div>';
  }
  function spark(series) {
    if (!series || series.length < 2) return '';
    var mx = Math.max.apply(null, series), mn = Math.min.apply(null, series), span = Math.max(1, mx - mn);
    return '<div class="spark" role="img" aria-label="크기 증가 기록">' + series.slice(-40).map(function (v) { return '<span style="height:' + Math.max(8, Math.round((v - mn) / span * 80) + 12) + '%" title="' + esc(H.fmtBytes(v)) + '"></span>'; }).join('') + '</div>';
  }
  function sec(id, ttl, sub, st, body) { return '<section class="panel hsec" id="hs-' + id + '"><h3>' + ttl + ' ' + (st ? chip(st) : '') + (sub ? ' <small>' + sub + '</small>' : '') + '</h3>' + body + '</section>'; }

  /* ───── 화면 ───── */
  function model() {
    var cap = H.capacity(S.snap, S.cfg);
    var cl = H.buildChecklist({ entries: S.entries, defaultId: S.defaultId || 'jeongmun', snap: S.snap, approved: S.approved, live: S.live, cfg: S.cfg, manifests: S.manifests, sharedUrl: S.sharedUrl,
      effFn: C.effectiveFeatures, jmIds: C.FEATURES.filter(function (f) { return f.jm; }).map(function (f) { return f.id; }), now: Date.now() });
    var schools = H.schoolRows(S.entries, S.defaultId || 'jeongmun', cl, S.snap), units = H.unitRows(S.units, S.snap, S.unitLive);
    return { cap: cap, dep: H.deploys(S.snap, S.cfg), cl: cl, schools: schools, units: units };
  }
  function viewCap(m) {
    var c = m.cap;
    if (!c.known) return sec('cap', '📦 용량', '', 'unknown', '<div class="empty sm">점검 자료(data/health.json)를 읽지 못해서 크기를 몰라요. <small>정기 점검(GitHub Actions)이 아직 안 돌았거나 인터넷이 없을 수 있어요. 확인 못 함.</small></div>');
    var tp = c.trends.publish, tr = c.trends.repo;
    var folders = c.folders.map(function (f) {
      var w = Math.max(f.bytes ? 1 : 0, f.pct);
      return '<li class="frow"><span class="fn">' + dotFor(f.level) + '<span>' + esc(f.label) + (f.watched ? '' : ' <small>(자동)</small>') + '</span></span><span class="meter sm ' + esc(f.level) + '" aria-hidden="true"><i style="width:' + w + '%"></i></span><span class="fv"><b>' + esc(H.fmtBytes(f.bytes)) + '</b>' +
        (f.limit ? ' <small>/ ' + esc(H.fmtBytes(f.limit)) + '</small>' : '') + (f.level !== 'ok' && f.level !== 'unknown' ? ' ' + chip(f.level, f.level === 'warn' ? '경고선' : '한도') : '') + '</span></li>';
    }).join('');
    var top = c.top.map(function (f, i) { return '<li><span class="tn">' + (i + 1) + '</span><code class="tp">' + esc(f.path) + '</code><b>' + esc(H.fmtBytes(f.bytes)) + '</b></li>'; }).join('');
    var body = '<div class="grid2">' + meter(c.publish.label, c.publish, '<p class="sub">' + esc(H.trendText(tp)) + '</p>' + spark(tp.series)) +
      meter(c.repo.label, c.repo, c.repo.bytes == null ? '<p class="sub">GitHub 공개 API 값을 점검 때 못 받았어요. 게시 파일 크기는 위에서 확인해요.</p>' : '<p class="sub">' + esc(H.trendText(tr)) + '</p>' + spark(tr.series)) + '</div>' +
      '<div class="grid2"><div><h4>폴더별 크기 <small>경고선·한도는 hub/data/health-config.json 에서 정해요</small></h4><ul class="flist">' + folders + '</ul></div>' +
      '<div><h4>큰 파일 위 ' + c.top.length + '개</h4><ol class="toplist">' + (top || '<li class="empty sm">자료 없음</li>') + '</ol></div></div>';
    return sec('cap', '📦 용량', '게시 파일 · 저장소 · 폴더 · 큰 파일 · 증가 추세', c.status, body);
  }
  function viewDeploys(m) {
    var c = m.dep;
    if (!c.known) return sec('cf', '☁️ 올린 횟수', '클라우드플레어', 'unknown', '<div class="empty sm">아직 센 숫자가 없어요. 통합 관리가 다음에 저절로 올라갈 때 세어 와요.</div>');
    var mx = Math.max.apply(null, c.days.map(function (x) { return x.n; }).concat([1])), mon = +c.month.slice(5);
    var body = '<div class="grid2"><div class="meter-box"><div class="meter-top"><b>' + mon + '월에 올린 횟수</b></div><p class="big-num">' + c.n + '번</p>' +
      '<div class="vcols" role="img" aria-label="날마다 올린 횟수">' + c.days.map(function (x) { return '<span class="vc' + (x.n === mx ? ' mx' : '') + '" title="' + esc(x.d + ' ' + x.n + '번') + '"><b>' + x.n + '</b><i style="--p:' + Math.max(.04, Math.round(x.n / mx * 100) / 100) + '"></i><small>' + (+x.d.slice(8)) + '일</small></span>'; }).join('') + '</div></div>' +
      '<div class="meter-box"><div class="meter-top"><b>한도에 들어가는 횟수</b>' + chip(c.status, c.status === 'ok' ? '여유' : c.status === 'warn' ? '경고선 넘음' : '한도 넘음') + '</div><div class="meter ' + esc(c.status) + '" role="img" aria-label="' + esc(c.limit + '번 가운데 ' + c.builds + '번') + '"><i style="width:' + H.pct(c.builds, c.limit) + '%' + (c.builds ? '' : ';min-width:0') + '"></i></div>' +
      '<p class="meter-n"><b>' + c.builds + '번</b> / 한 달 ' + c.limit + '번 <small>(' + c.left + '번 남음)</small></p>' +
      '<p class="sub">무료 한도 ' + c.limit + '번은 클라우드플레어가 직접 만들어(빌드) 줄 때만 줄어요. ' + (c.builds ? '이번 달에는 직접 만든 것이 ' + c.builds + '번 있어요.' : '우리는 다 만든 파일을 올려서 줄지 않아요.') + '</p></div></div>' +
      '<h4>어디에 올렸나</h4><ul class="bars vbars">' + c.sites.map(function (s) { return '<li><span class="bl">' + esc(SITE[s.id] || s.id) + '</span><span class="bb"><i style="width:' + Math.max(2, Math.round(s.n / Math.max(1, c.sites[0].n) * 100)) + '%"></i></span><span class="bv">' + s.n + '번</span></li>'; }).join('') + '</ul>' +
      '<p class="note">' + (c.old ? '지난달 숫자예요. ' : '') + (c.at ? esc(day(c.at)) + '에 센 숫자이고, ' : '') + '이 화면을 올린 마지막 1번은 다음에 들어가요.</p>';
    return sec('cf', '☁️ 올린 횟수', '클라우드플레어', c.status, body);
  }
  var SITE = { 'jigu-lab': '통합 관리', 'jigu-store': '공동 창고', 'jigu-class-home': '특수학급 집', 'jigu-school-home': '특수학교 집', 'jigu-class-pilot': '시범 특수학급', 'jigu-school-pilot': '시범 특수학교' };
  function itemRow(it) {
    return '<li class="chk-item st-' + esc(it.status) + '"><div class="ci-top">' + chip(it.status) + '<b>' + esc(it.title) + '</b>' + (it.auto ? '' : ' <span class="tag">직접 확인</span>') + '</div><p class="ci-d">' + esc(it.detail) + '</p>' +
      (it.list ? '<ul class="ci-l">' + it.list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '<p class="ci-h"><small>확인 방법: ' + esc(it.how) + '</small></p>' + (it.status === 'bad' || it.status === 'warn' ? g.JMHubFix.button([{ title: it.title, state: H.LABEL[it.status], now: it.detail, todo: '확인 방법 ' + it.how }], '', true) : '') + '</li>';
  }
  function short(h) { return h ? h.slice(0, 10) : '—'; }
  function viewIso(m) {
    var cl = m.cl, hs = cl.hash, st = H.worst(cl.items.map(function (i) { return i.status; }));
    var hashRows = hs.rows.map(function (r) {
      return '<li class="hrow2 st-' + (r.state === 'changed' ? 'bad' : r.state === 'same' ? 'ok' : 'unknown') + '"><code>' + esc(r.path) + '</code>' + chip(r.state === 'changed' ? 'bad' : r.state === 'same' ? 'ok' : 'unknown', r.state === 'changed' ? '승인값과 다름' : r.state === 'same' ? '같음' : '확인 못 함') +
        '<small class="hh">승인 ' + esc(short(r.approved)) + ' · 지금 ' + esc(short(r.live || r.snap)) + (r.source === 'snap' ? ' (저장소 사본)' : '') + (r.why ? ' · ' + esc(r.why) : '') + '</small></li>';
    }).join('');
    var ap = S.approved ? '승인 기준일 ' + esc(S.approved.approvedAt || '?') + (S.approved.note ? ' · ' + esc(S.approved.note) : '') : '승인 파일(hub/data/approved.json)을 못 읽었어요';
    var liveJson = JSON.stringify({ v: 1, files: (function () { var o = {}; Object.keys(S.live || {}).forEach(function (k) { if (S.live[k]) o[k] = S.live[k]; }); return o; })() }, null, 1);
    var body = '<ul class="chklist">' + cl.items.map(itemRow).join('') + '</ul>' +
      '<h4>정문 파일 변동(승인값과 비교) ' + chip(hs.status) + '</h4><p class="sub">' + ap + '. 이 화면은 지금 게시된 파일의 SHA-256 을 직접 계산해 비교해요.' + (S.liveErr ? ' <b>(지금 게시된 파일을 못 읽어 저장소 사본 값으로 비교해요)</b>' : '') + '</p>' +
      '<ul class="hlist">' + (hashRows || '<li class="empty sm">검사할 파일 목록(health-config.json)을 못 읽었어요.</li>') + '</ul>' +
      '<details class="how"><summary>승인 값은 언제 바뀌나요</summary><ol class="todo"><li>선생님이 PR 을 직접 합치면 그 변경은 확인한 것으로 보고 저절로 승인돼요.</li><li>PR 없이 바로 바뀐 파일은 승인되지 않고 「승인값과 다름」으로 남아요. 일부러 바꾼 것이면 Claude 에게 「정문 승인값 갱신」을 맡겨 주세요(<code>node tools/hub-health/approve.mjs</code>).</li></ol><p class="sub">참고용 지금 게시본 값(읽기만):</p><textarea class="ta mono" readonly rows="6" aria-label="지금 게시된 정문 파일 해시(읽기 전용)">' + esc(liveJson) + '</textarea></details>';
    var mixes = cl.mix.length ? '<ul class="errs">' + cl.mix.map(function (r) { return '<li>' + esc(r.text) + '</li>'; }).join('') + '</ul>' : '<p class="note">학교끼리 섞일 설정은 찾지 못했어요(저장 접두어·메시지함 값·manifest 중복, 정문 서버 빌려 쓰기, 정문 전용 기능).</p>';
    return sec('iso', '🧱 학교별 격리 점검', '이전 점검 항목을 자동 + 직접 확인으로', st, body + '<h4>섞일 수 있는 설정 검사</h4>' + mixes);
  }
  function lastTxt(iso) { if (!iso) return '확인 못 함'; var a = H.ageDays(iso); return day(iso) + (a != null ? ' (' + (a === 0 ? '오늘' : a + '일 전') + ')' : ''); }
  /** 학교 표: 한 학교가 한 줄. 문제 있는 학교가 맨 위, 학교가 늘면 표 안에서 넘겨 봐요 */
  function schoolTable(m) {
    var sm = g.JMHubStructure && g.JMHubStructure.build(g.JMHubHealthView.ctx()); if (!sm || !sm.schools.length) return '';
    var ST = g.JMHubStructure, GN = {}, sr = S.snap && S.snap.store, bytes = {}; ST.GROUPS.forEach(function (x) { GN[x.id] = x.name; }); m.schools.forEach(function (s) { bytes[s.id] = s; });
    return '<div class="dcs" tabindex="0" aria-label="학교 표(스크롤)"><table class="dct hst"><thead><tr><th class="corner" scope="col">학교</th>' + ['상태', '갈래', '처음 설정', '쓰는 판', '서버'].map(function (t) { return '<th scope="col">' + t + '</th>'; }).join('') + '</tr></thead><tbody>' + ST.sortNodes(sm.schools).map(function (s) {
      var part = function (k) { return s.parts.filter(function (p) { return p.key === k; })[0]; }, su = part('setup'), rg = part('ring'), sv = part('server'), b = bytes[s.id], why = s.parts.filter(function (p) { return p.state === s.state; }).map(function (p) { return p.label; }).join(', ');
      return '<tr id="hs-s-' + esc(s.id) + '" class="st-' + s.state + '"><th scope="row" class="dcr"><a href="' + (s.house ? '#/new' : '#/s/' + esc(s.id)) + '"><b>' + esc(s.name) + '</b></a></th><td>' + chip(s.state) + (s.state === 'ok' ? '' : '<small>' + esc(why) + '</small>') + '</td>' +
        '<td>' + esc(GN[s.group]) + (s.practice ? '<small>연습용</small>' : '') + '</td><td>' + (su ? (su.state === 'ok' ? '저장함' : '기다리는 중') : '<small>따로 없음</small>') + '</td>' +
        '<td>' + (rg ? (/시범/.test(rg.now) ? '시범 판' : '모두 쓰는 판') + '<small>' + esc(sr && s.house ? lastTxt(/시범/.test(rg.now) ? sr.nextAt : sr.nowAt) : '') + '</small>' : '깃허브 판<small>' + esc(lastTxt(s.lastCommit)) + (b && b.bytes != null ? ' · ' + esc(H.fmtBytes(b.bytes)) : '') + '</small>') + '</td>' +
        '<td>' + ({ shared: '같이 씀', own: '전용', mock: '연습용', none: '없음' }[sv && sv.mode] || '확인 못 함') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function viewUnits(m) {
    var rows = m.units.map(function (u) {
      return '<article class="srow"><div class="sr-h">' + dotFor(u.status) + '<b>' + esc(u.name) + '</b> <code>' + esc(u.id) + '</code> ' + chip(u.status, u.status === 'ok' ? '정상' : u.status === 'warn' ? '사이트 응답 없음' : '확인 못 함') + '</div>' +
        '<dl class="sr-d"><div><dt>저장소</dt><dd>' + (u.repo ? '<code>' + esc(u.repo) + '</code>' : '<small>따로 없음</small>') + '</dd></div>' +
        '<div><dt>사이트 주소</dt><dd>' + (u.site ? esc(u.site.replace(/^https:\/\//, '')) + '<small>' + (u.siteState === 'ok' ? '응답 정상' : u.siteState === 'fail' ? '응답 없음' : '확인 못 함') + '</small>' : '<small>없음</small>') + '</dd></div>' +
        '<div><dt>크기</dt><dd>' + esc(H.fmtBytes(u.size)) + (u.sizeNote ? '<small>' + esc(u.sizeNote) + '</small>' : '') + '</dd></div>' +
        '<div><dt>상태</dt><dd>' + esc(u.statusLabel) + (u.note ? '<small>' + esc(u.note) + '</small>' : '') + '</dd></div></dl></article>';
    }).join('');
    return '<h4>지금 실제로 있는 곳 ' + m.units.length + '곳</h4><div class="srows">' + (rows || '<div class="empty sm">' + (S.net.units ? '등록된 곳이 없어요.' : '목록(data/units.json)을 읽지 못했어요(확인 못 함).') + '</div>') + '</div>' +
      '<details class="how"><summary>새로 생긴 곳을 더하는 방법</summary><p class="sub"><code>hub/data/units.json</code> 의 <code>units</code> 에 <code>{ "id", "name", "repo": "소유자/저장소", "site": "https://…", "status": "live", "paths": [이 저장소 안 폴더], "note" }</code> 한 줄을 더하고 커밋하면 이 목록과 구조도에 나와요. 저장소나 주소가 실제로 생긴 뒤에 적어요(계획은 적어도 안 나와요). 크기·사이트 응답은 정기 점검이 채워요.</p></details>';
  }
  function html() {
    var head = '<div class="page-head"><div><h2>🩺 종합 점검</h2><p class="sub">읽기 전용 · 학교·저장소가 한계에 닿거나 서로 섞이기 전에 한눈에</p></div><div class="acts">' + (g.JMHubStructureView ? g.JMHubStructureView.switcher('list') : '') + '<button type="button" class="btn" data-hact="reload"' + (S.loading ? ' disabled' : '') + '>↻ 다시 확인</button></div></div>';
    if (!S.started || (S.loading && !S.at)) return head + '<div class="empty"><span class="spin" aria-hidden="true"></span> 점검 자료를 읽는 중…</div>';
    var m = model(), snap = S.snap, age = snap ? H.ageDays(snap.generatedAt) : null, stale = S.cfg && S.cfg.staleDays || 10;
    var overall = H.worst([m.cap.status, H.worst(m.cl.items.map(function (i) { return i.status; })), H.worst(m.schools.map(function (s) { return s.profile.status === 'warn' ? 'ok' : s.profile.status; })), H.worst(m.units.map(function (u) { return u.status; }))]);
    var allUnk = !snap && !S.entries.some(function (e) { return e.p; });
    var banner = allUnk ? '<div class="banner bad" role="status"><b>점검 자료를 하나도 못 읽었어요</b> — 인터넷이 없거나 파일이 아직 없어요. 모든 칸이 「확인 못 함」으로 보여요. <button type="button" class="btn sm" data-hact="reload">다시 시도</button></div>'
      : !snap ? '<div class="banner warn" role="status"><b>정기 점검 자료(data/health.json)가 없어요</b> — 용량·시험 결과는 「확인 못 함」이에요. 학교 프로필·정문 해시는 지금 직접 읽었어요. GitHub Actions 「허브 종합 점검」을 한 번 돌려 주세요.</div>'
      : age != null && age > stale ? '<div class="banner warn" role="status"><b>점검 자료가 ' + age + '일 지났어요</b> — 정기 실행(GitHub Actions)이 멈췄을 수 있어요. 용량·시험 결과는 옛 값이에요.</div>' : '';
    var meta = snap ? '점검 자료 ' + esc(day(snap.generatedAt)) + (age ? ' (' + age + '일 전)' : ' (오늘)') + ' · 저장소 ' + esc((snap.source && snap.source.sha) || '?') : '점검 자료 없음';
    var n = m.schools.length + S.houses.length + links().length, isoSt = H.worst(m.cl.items.map(function (i) { return i.status; })), sm = g.JMHubStructure && g.JMHubStructure.build(g.JMHubHealthView.ctx()), schSt = sm && sm.schools.length ? H.worst(sm.schools.map(function (s) { return s.state; })) : 'unknown', cur = TAB || 'sch';
    var np = sm ? sm.schools.filter(function (s) { return s.practice; }).length : 0, nTxt = sm ? g.JMHubStructure.countText(sm.schools.length - np, np) : n + '곳';
    var kp = function (icon, name, st, line) { return '<button type="button" class="kpi2 st-' + esc(st) + (cur === name[1] ? ' on' : '') + '" aria-pressed="' + (cur === name[1]) + '" data-hact="goto" data-to="' + esc(name[1]) + '"><span class="ki" aria-hidden="true">' + icon + '</span><b>' + esc(name[0]) + '</b>' + chip(st) + '<small>' + esc(line) + '</small></button>'; };
    var unitsSt = H.worst(m.units.map(function (u) { return u.status; }));
    var kpis = '<nav class="kpis2" aria-label="점검 갈래 고르기">' + kp('🏫', ['학교', 'sch'], schSt, nTxt) + kp('🧱', ['격리', 'iso'], isoSt, m.cl.items.filter(function (i) { return i.auto && i.status === 'ok'; }).length + '/' + m.cl.items.filter(function (i) { return i.auto; }).length + ' 자동 점검 정상') +
      kp('📦', ['용량', 'cap'], m.cap.status, m.cap.known ? '게시 ' + H.fmtBytes(m.cap.publish.bytes) + ' / ' + H.fmtBytes(m.cap.publish.limit) : '확인 못 함') +
      kp('☁️', ['올린 횟수', 'cf'], m.dep.status, m.dep.known ? +m.dep.month.slice(5) + '월 ' + m.dep.n + '번 · 한도 ' + m.dep.builds + '/' + m.dep.limit : '아직 센 숫자가 없어요') + kp('🧩', ['저장소·창고', 'unit'], unitsSt, m.units.length + '곳') + '</nav>';
    // 고른 갈래 하나만 펼쳐요(학교가 늘어도 화면이 길어지지 않게)
    var body = cur === 'cap' ? viewCap(m) : cur === 'cf' ? viewDeploys(m) : cur === 'iso' ? viewIso(m) : cur === 'unit' ? sec('unit', '🧩 저장소·창고', '저장소 · 주소 · 크기', unitsSt, viewUnits(m)) :
      sec('sch', '🏫 학교 ' + nTxt, '학교를 더하면 저절로 늘어요', schSt, schoolTable(m) || '<div class="empty sm">학교 목록을 읽지 못했어요(확인 못 함).</div>');
    return head + banner + '<p class="foot hmeta">전체 ' + chip(overall) + ' · ' + meta + ' · 화면 확인 ' + esc(new Date(S.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })) + '</p>' + kpis + body +
      '<p class="foot">이 화면은 읽기만 해요(저장·반영 단추 없음). 자료 만드는 곳: <code>tools/hub-health/collect.mjs</code> · <code>.github/workflows/hub-health.yml</code></p>';
  }

  /* ───── 앱과 이어 붙이기 ───── */
  function bind() {
    if (bound) return; bound = true;
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-hact]');
      if (!el || el.disabled) return;
      e.preventDefault();
      var a = el.getAttribute('data-hact');
      if (a === 'reload') { S.at = 0; load(true); }
      else if (a === 'goto') { TAB = el.getAttribute('data-to'); if (D) D.render(); }
    });
  }
  g.JMHubHealthView = {
    html: function (d) { D = d || D; bind(); return html(); },
    ensure: function (d) { D = d || D; bind(); if (!S.started) load(); checkLinks(); },
    reset: function () { TAB = ''; S = { loading: false, started: false, at: 0, snap: null, cfg: null, units: null, approved: null, datacheck: null, live: null, liveErr: false, entries: [], houses: [], manifests: {}, unitLive: {}, sharedUrl: '', net: {}, linkLive: {}, linkRev: 0 }; },
    state: function () { return S; },
    /** 구조도·연결표가 같은 자료를 쓰도록 건네요(읽기만). 아직 안 읽었으면 null */
    /** 학교 목록이 바뀌면 값이 달라져요(구조도·공공데이터가 다시 셈할 때를 알려고) */
    rev: function () { return S.at + '|' + S.linkRev + '|' + links().map(function (x) { return x.id + x.at + x.checked + x.place + x.short; }).join(','); },
    ctx: function () {
      if (!S.at) return null;
      return { entries: S.entries, houses: S.houses, links: links(), linkLive: S.linkLive, defaultId: S.defaultId || 'jeongmun', snap: S.snap, approved: S.approved, live: S.live, cfg: S.cfg, manifests: S.manifests, sharedUrl: S.sharedUrl, unitsDoc: S.units, unitLive: S.unitLive, datacheck: S.datacheck, net: S.net,
        effFn: C.effectiveFeatures, jmIds: C.FEATURES.filter(function (f) { return f.jm; }).map(function (f) { return f.id; }), now: Date.now() };
    },
    reload: function () { S.at = 0; return load(true); },
    loading: function () { return S.loading || !S.started; }
  };
})(window);
