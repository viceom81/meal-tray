/*
 * health.js — 「종합 점검」 순수 함수(화면·서버 없이 node 에서 시험): window.JMHubHealth
 * ------------------------------------------------------------------------------------------------
 * 용량 단계·증가 추세 · 정문 파일 해시 비교 · 학교 프로필/섞임 검사 · 서버 공유/전용 · 점검표 만들기 · 단위 목록.
 * 읽기만 해요(쓰기·반영 없음). 모든 입력은 「없을 수 있다」고 보고, 못 읽은 값은 'unknown'(= 확인 못 함)으로 둬요.
 * 시험: node hub/test/health.test.mjs
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.JMHubHealth = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var ORDER = { bad: 4, warn: 3, unknown: 2, ok: 1, manual: 0 };
  var LABEL = { ok: '정상', warn: '주의', bad: '문제', unknown: '확인 못 함', manual: '사람 확인' };
  var DAY = 86400000;

  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function str(v) { return v == null ? '' : String(v); }
  function worst(list) { var w = 'ok', seen = false; (list || []).forEach(function (s) { if (s === 'manual') return; seen = true; if ((ORDER[s] || 0) > (ORDER[w] || 0)) w = s; }); return seen ? w : 'unknown'; }

  /* ───── 크기 ───── */
  function fmtBytes(n) {
    n = num(n); if (n == null) return '확인 못 함';
    if (n < 1000) return n + 'B';
    if (n < 1e6) return (n / 1e3).toFixed(n < 1e4 ? 1 : 0) + 'KB';
    if (n < 1e9) return (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + 'MB';
    return (n / 1e9).toFixed(2) + 'GB';
  }
  /** 경고선(warn)·한도(limit)와 견줘 ok · warn · bad(한도 넘음) · unknown */
  function level(bytes, warn, limit) {
    bytes = num(bytes); if (bytes == null) return 'unknown';
    if (num(limit) != null && bytes >= limit) return 'bad';
    if (num(warn) != null && bytes >= warn) return 'warn';
    return 'ok';
  }
  function pct(bytes, limit) { bytes = num(bytes); limit = num(limit); if (bytes == null || !limit) return 0; return Math.max(0, Math.min(100, Math.round(bytes / limit * 1000) / 10)); }

  /** 증가 추세: history = [{t:'YYYY-MM-DD', publish, repo}] → 최근 30일 기준 하루 평균·경고선/한도까지 남은 날 */
  function trend(history, key, warn, limit) {
    var pts = (history || []).filter(function (h) { return h && /^\d{4}-\d{2}-\d{2}$/.test(str(h.t)) && num(h[key]) != null; })
      .map(function (h) { return { t: Date.parse(h.t + 'T00:00:00Z'), v: h[key], d: h.t }; }).sort(function (a, b) { return a.t - b.t; });
    if (pts.length < 2) return { state: 'few', points: pts.length, series: pts.map(function (p) { return p.v; }) };
    var last = pts[pts.length - 1], from = pts.filter(function (p) { return last.t - p.t <= 30 * DAY; })[0] || pts[0];
    if (from === last) from = pts[pts.length - 2];
    var days = Math.max(1, Math.round((last.t - from.t) / DAY)), perDay = (last.v - from.v) / days;
    var out = { state: 'ok', points: pts.length, perDay: perDay, days: days, last: last.v, series: pts.map(function (p) { return p.v; }), warnDays: null, limitDays: null };
    if (perDay > 0) {
      if (num(warn) != null && last.v < warn) out.warnDays = Math.ceil((warn - last.v) / perDay);
      if (num(limit) != null && last.v < limit) out.limitDays = Math.ceil((limit - last.v) / perDay);
    }
    return out;
  }
  function trendText(t) {
    if (!t || t.state === 'few') return '증가 기록을 쌓는 중이에요(점검이 두 번 이상 돌면 보여요).';
    var rate = (t.perDay >= 0 ? '+' : '−') + fmtBytes(Math.abs(Math.round(t.perDay))) + '/일';
    var s = '최근 ' + t.days + '일 하루 평균 ' + rate;
    if (t.warnDays != null) s += ' · 이 속도면 경고선까지 약 ' + t.warnDays + '일';
    else if (t.limitDays != null) s += ' · 경고선을 넘었고 한도까지 약 ' + t.limitDays + '일';
    else if (t.perDay > 0) s += ' · 한도를 넘었어요';
    else s += ' · 늘지 않아요';
    return s;
  }
  function ageDays(iso, now) { var t = Date.parse(iso || ''); if (!isFinite(t)) return null; return Math.max(0, Math.floor(((now || Date.now()) - t) / DAY)); }

  /** 용량 요약: 점검 자료(snap)·설정(cfg) → 화면용 값 */
  function capacity(snap, cfg) {
    if (!snap || !snap.repo) return { known: false, status: 'unknown', publish: null, repo: null, folders: [], top: [], trends: {} };
    var lim = (cfg && cfg.limits) || {}, pubL = lim.publish || {}, repoL = lim.repo || {};
    var pub = { bytes: num(snap.repo.publishBytes), warn: num(pubL.warn), limit: num(pubL.limit), label: pubL.label || '게시 파일' };
    pub.level = level(pub.bytes, pub.warn, pub.limit); pub.pct = pct(pub.bytes, pub.limit);
    var kb = num(snap.repo.sizeKB), rp = { bytes: kb == null ? null : kb * 1000, warn: num(repoL.warn), limit: num(repoL.limit), label: repoL.label || '저장소 크기' };
    rp.level = level(rp.bytes, rp.warn, rp.limit); rp.pct = pct(rp.bytes, rp.limit);
    var folders = (snap.folders || []).map(function (f) { var o = { path: str(f.path), label: str(f.label || f.path), bytes: num(f.bytes), files: num(f.files), warn: num(f.warn), limit: num(f.limit), watched: !!f.watched }; o.level = o.warn || o.limit ? level(o.bytes, o.warn, o.limit) : 'ok'; o.pct = o.limit ? pct(o.bytes, o.limit) : pct(o.bytes, pub.bytes); return o; });
    var trends = { publish: trend(snap.history, 'publish', pub.warn, pub.limit), repo: trend(snap.history, 'repo', null, null) };
    // 저장소 크기(KB 기록)는 바이트로 바꿔 같은 모양으로
    if (trends.repo.state === 'ok') trends.repo = trend((snap.history || []).map(function (h) { return { t: h.t, repo: num(h.repo) == null ? null : h.repo * 1000 }; }), 'repo', rp.warn, rp.limit);
    return { known: true, status: worst([pub.level].concat(rp.level === 'unknown' ? [] : [rp.level]).concat(folders.map(function (f) { return f.level; }))), publish: pub, repo: rp, folders: folders, top: (snap.topFiles || []).map(function (f) { return { path: str(f.path), bytes: num(f.bytes) }; }), trends: trends };
  }

  /** 이번 달 클라우드플레어에 올린 횟수(점검 자료 deploys). 한도는 「빌드」에만 있어요: 다 만든 파일을 올리는 것은 빌드가 아니에요 */
  function deploys(snap, cfg, now) {
    var d = snap && snap.deploys, lim = ((cfg && cfg.limits) || {}).builds || {}, t = new Date((now || Date.now()) + 9 * 3600000), month = t.toISOString().slice(0, 7);
    if (!d || !/^\d{4}-\d{2}$/.test(str(d.month)) || !d.days) return { known: false, status: 'unknown' };
    var days = Object.keys(d.days).sort().map(function (k) { return { d: k, n: num(d.days[k].n) || 0, b: num(d.days[k].b) || 0 }; }), n = 0, b = 0;
    days.forEach(function (x) { n += x.n; b += x.b; });
    var limit = num(lim.limit) || 500, warn = num(lim.warn) || 400, sites = Object.keys(d.sites || {}).map(function (k) { return { id: k, n: num(d.sites[k]) || 0 }; }).sort(function (x, y) { return y.n - x.n; });
    return { known: true, month: d.month, old: d.month !== month, at: str(d.at), n: n, builds: b, limit: limit, warn: warn, left: Math.max(0, limit - b), status: level(b, warn, limit), days: days, sites: sites };
  }

  /* ───── sha256(순수 자바스크립트: http 주소처럼 crypto.subtle 이 없는 곳에서도 되게) ───── */
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(bytes) {
    var l = bytes.length, h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var padLen = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(padLen); m.set(bytes); m[l] = 0x80;
    var bits = l * 8, dv = new DataView(m.buffer); dv.setUint32(padLen - 8, Math.floor(bits / 4294967296)); dv.setUint32(padLen - 4, bits >>> 0);
    var w = new Uint32Array(64);
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var o = 0; o < padLen; o += 64) {
      var i, a, b, c, d, e, f, g, hh, t1, t2;
      for (i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
      for (i = 16; i < 64; i++) { var s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0; }
      a = h[0]; b = h[1]; c = h[2]; d = h[3]; e = h[4]; f = h[5]; g = h[6]; hh = h[7];
      for (i = 0; i < 64; i++) {
        t1 = (hh + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
        t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0; h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }
    return h.map(function (x) { return ('00000000' + x.toString(16)).slice(-8); }).join('');
  }

  /* ───── 정문 파일 해시: 승인값(approved) · 지금 게시된 값(live) · 점검 자료의 저장소 값(snap) ───── */
  /** 캐시 번호만 바뀐 것은 「정문 파일 바뀜」으로 세지 않아요(2026-12-10): 배포마다 APP_V·?v= 가 올라가서 정문 파일이 늘 「고장」으로 보였어요.
   *  ?v=20261210-11 → ?v=#, APP_V/MEAL_V = '20261210-11' → '#', 줄바꿈 CRLF → LF. 나머지 글자는 한 글자라도 다르면 「바뀜」이에요.
   *  허브 화면(지금 게시본)·tools/hub-health/approve.mjs·collect.mjs 가 모두 이 함수로 같은 값을 만들어요(HASH_NORM 1). */
  var HASH_NORM = 1;
  function normText(t) {
    return str(t).replace(/\r\n/g, '\n').replace(/([?&]v=)\d{8}-\d{1,4}/g, '$1#').replace(/\b((?:APP|MEAL)_V\s*=\s*['"])\d{8}-\d{1,4}(['"])/g, '$1#$2');
  }
  function utf8(t) { if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(t); var b = unescape(encodeURIComponent(t)), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  /** 정문 보호 파일 해시(캐시 번호 무시): 글자(text) → 64자리 16진수 */
  function protectHash(text) { return sha256(utf8(normText(text))); }
  var HEX = /^[0-9a-f]{64}$/;
  function hx(v) { return HEX.test(str(v)) ? v : null; }
  /** 파일마다 same(승인값과 같음) · changed(다름) · unknown(비교할 값이 없음). live 가 없으면 snap 으로 대신(source 에 적어요). */
  function compareHashes(paths, approved, live, snap) {
    var rows = (paths || []).map(function (p) {
      var a = hx(approved && approved.files && approved.files[p]), l = hx(live && live[p]), s = hx(snap && snap[p]);
      var cur = l || s, src = l ? 'live' : s ? 'snap' : '';
      var state = !a ? 'unknown' : !cur ? 'unknown' : cur === a ? 'same' : 'changed';
      // 둘 다 있고 서로 다르면(게시본 ≠ 저장소 사본) 아직 배포 전이거나 되돌린 것: 승인값과 다른 쪽이 하나라도 있으면 changed
      if (a && l && s && l === a && s !== a) state = 'changed', src = 'snap';
      return { path: p, approved: a, live: l, snap: s, state: state, source: src, why: !a ? '승인값이 없어요' : !cur ? '지금 값을 읽지 못했어요' : '' };
    });
    var changed = rows.filter(function (r) { return r.state === 'changed'; }).length, unk = rows.filter(function (r) { return r.state === 'unknown'; }).length;
    return { rows: rows, changed: changed, unknown: unk, same: rows.length - changed - unk, status: changed ? 'bad' : unk ? 'unknown' : rows.length ? 'ok' : 'unknown' };
  }

  /* ───── 학교 프로필 ───── */
  var LEVELS = ['els', 'mis', 'his', 'sps'];
  function tail(url) { var m = /\/s\/([A-Za-z0-9_-]+)\/exec$/.exec(str(url)); return m ? '…' + m[1].slice(-6) : url ? '(주소 모양 다름)' : ''; }
  /** entry = { id, p, err } (err: 'net' 못 불러옴 · 'http' 파일 없음 · 'json' 읽기 실패) → { status, problems:[], notes:[] } */
  function profileHealth(entry, defaultId) {
    var id = entry.id, p = entry.p, pr = [], nt = [];
    if (!p) return { status: entry.err === 'net' ? 'unknown' : 'bad', problems: [entry.err === 'net' ? '프로필을 불러오지 못했어요(인터넷·서버 확인)' : entry.err === 'json' ? '프로필 JSON 을 읽지 못했어요' : '프로필 파일이 없어요'], notes: [] };
    var isDef = id === defaultId;
    if (p.id !== id) pr.push('프로필 id(' + str(p.id) + ')가 학교 목록 id 와 달라요');
    ['name', 'short', 'boardName'].forEach(function (k) { if (!str(p[k]).trim()) pr.push(k + ' 가 비었어요'); });
    if (LEVELS.indexOf(p.level) < 0) pr.push('학교급(level)이 이상해요');
    if (!p.features || typeof p.features !== 'object') pr.push('features 가 없어요');
    var sp = str(p.storagePrefix), ms = str(p.msgboxSchool);
    if (isDef) { if (sp) pr.push('정문은 저장 접두어가 비어 있어야 해요'); if (ms) pr.push('정문은 msgboxSchool 이 비어 있어야 해요(기존 동작 유지)'); }
    else {
      if (sp !== 'jm.sch.' + id + ':') pr.push('저장 접두어가 jm.sch.' + id + ': 이 아니에요');
      if (ms !== id) pr.push('msgboxSchool 이 학교 id 와 달라요');
      if (!str(p.manifest)) pr.push('학교별 manifest 가 없어요');
    }
    var ck = Array.isArray(p.check) ? p.check : [];
    if (ck.length) nt.push('확인 필요 ' + ck.length + '가지(' + ck.slice(0, 4).join(', ') + (ck.length > 4 ? ' …' : '') + ')');
    return { status: pr.length ? 'bad' : ck.length ? 'warn' : 'ok', problems: pr, notes: nt };
  }

  /** 서버(메시지함) 연결 방식: shared(다른 학교와 같은 주소) · own(전용) · none(없음) */
  function serverModes(entries, defaultId, fallbackUrl) {
    var url = {}, out = {};
    entries.forEach(function (e) { var u = e.p && e.p.servers ? str(e.p.servers.msgApiUrl) : ''; if (!u && e.id === defaultId) u = str(fallbackUrl); url[e.id] = e.p ? u : null; });
    entries.forEach(function (e) {
      var u = url[e.id];
      if (u == null) { out[e.id] = { mode: 'unknown', with: [], tail: '' }; return; }
      if (!u) { out[e.id] = { mode: 'none', with: [], tail: '' }; return; }
      var w = entries.filter(function (o) { return o.id !== e.id && url[o.id] === u; }).map(function (o) { return o.id; });
      out[e.id] = { mode: w.length ? 'shared' : 'own', with: w, tail: tail(u) };
    });
    return out;
  }
  var SERVER_LABEL = { shared: '공유', own: '전용', none: '없음', unknown: '확인 못 함' };

  /** 학교끼리 섞일 수 있는 설정(저장 접두어·메시지함 값·manifest 중복, 정문 서버 주소 빌려 쓰기, 정문 전용 기능이 켜짐) */
  function mixRisks(entries, defaultId, effFn, jmFeatureIds) {
    var risks = [], ok = entries.filter(function (e) { return e.p; }), def = ok.filter(function (e) { return e.id === defaultId; })[0];
    function dup(key, label, get, skipEmpty) {
      var m = {};
      ok.forEach(function (e) { var v = str(get(e.p)); if (skipEmpty && !v) return; (m[v] = m[v] || []).push(e.id); });
      Object.keys(m).forEach(function (v) { if (m[v].length > 1) risks.push({ level: 'bad', kind: key, ids: m[v].slice(), text: label + ' 이(가) ' + m[v].join('·') + ' 에서 같아요' + (v ? '(' + v + ')' : '(비어 있음)') }); });
    }
    dup('prefix', '저장 접두어', function (p) { return p.storagePrefix; }, false);
    dup('msgbox', '메시지함 학교 값', function (p) { return p.msgboxSchool; }, false);
    dup('manifest', '설치 앱 manifest 경로', function (p) { return p.manifest; }, true);
    if (def && def.p && def.p.servers) {
      ['statsUrl', 'visitorsUrl', 'controlUrl', 'galleryBackend'].forEach(function (k) {
        var du = str(def.p.servers[k]); if (!du) return;
        ok.forEach(function (e) { if (e.id !== defaultId && e.p.servers && str(e.p.servers[k]) === du) risks.push({ level: 'bad', kind: 'borrow', ids: [e.id], text: e.id + ' 이(가) 정문의 ' + k + ' 를 같이 써요(정문 자료와 섞임)' }); });
      });
    }
    if (typeof effFn === 'function') {
      ok.forEach(function (e) {
        if (e.id === defaultId) return;
        var eff = effFn(e.p, null), on = (jmFeatureIds || []).filter(function (k) { return eff[k]; });
        if (on.length) risks.push({ level: 'bad', kind: 'features', ids: [e.id], text: e.id + ' 에서 정문 전용 기능이 켜져 있어요: ' + on.join(', ') });
      });
    }
    return risks;
  }

  /* ───── 점검표 ───── */
  function testState(snap, id) {
    var t = ((snap && snap.tests) || []).filter(function (x) { return x && x.id === id; })[0];
    if (!t) return { status: 'unknown', text: '시험 결과가 없어요', t: null };
    var st = t.status === 'pass' ? 'ok' : t.status === 'fail' ? 'bad' : 'unknown';
    return { status: st, text: (t.status === 'pass' ? '통과' : t.status === 'fail' ? '실패' : '돌리지 않음') + (t.summary ? ' · ' + t.summary : ''), t: t };
  }
  function manifestHealth(id, m) {
    if (!m || m.state === 'unknown') return { status: 'unknown', text: '확인 못 함' };
    if (m.state === 'missing') return { status: 'bad', text: 'manifest 파일이 없어요' };
    var bad = [];
    if (str(m.start_url).indexOf('?school=' + id) < 0) bad.push('start_url 에 ?school=' + id + ' 없음');
    if (str(m.id).indexOf('?school=' + id) < 0) bad.push('id 에 ?school=' + id + ' 없음');
    return bad.length ? { status: 'bad', text: bad.join(', ') } : { status: 'ok', text: '정상' };
  }

  /**
   * ctx = { entries:[{id,p,err}], defaultId, snap, approved, live, cfg, manifests:{id:{state,start_url,id}}, effFn, jmIds, now, sharedUrl }
   * → { items:[{id,title,status,detail,how,auto,list?}], hash, mix, servers, profiles:{id:health} }
   */
  function buildChecklist(ctx) {
    var entries = ctx.entries || [], def = ctx.defaultId || 'jeongmun', snap = ctx.snap, age = snap ? ageDays(snap.generatedAt, ctx.now) : null;
    var ageTxt = age != null && age > 0 ? ' (' + age + '일 전 결과)' : '';
    var prof = {}; entries.forEach(function (e) { prof[e.id] = profileHealth(e, def); });
    var bad = entries.filter(function (e) { return prof[e.id].status === 'bad'; }), unk = entries.filter(function (e) { return prof[e.id].status === 'unknown'; });
    var servers = serverModes(entries, def, ctx.sharedUrl), mix = mixRisks(entries, def, ctx.effFn, ctx.jmIds);
    // 승인값·점검 자료가 옛 방식(캐시 번호까지 센 해시)이면 비교에 쓰지 않아요 → 승인값이 옛 방식이면 「승인 기록 없음」, 점검 자료가 옛 방식이면 지금 게시본만 봐요
    var apr = ctx.approved && ctx.approved.norm === HASH_NORM ? ctx.approved : null;
    var hash = compareHashes((ctx.cfg && ctx.cfg.protect) || [], apr, ctx.live, snap && snap.hashNorm === HASH_NORM ? snap.hashes : null);
    var items = [];
    function add(o) { o.auto = o.auto !== false; items.push(o); }

    add({ id: 'profiles', title: '학교 프로필 불러오기', status: !entries.length ? 'unknown' : bad.length ? 'bad' : unk.length ? 'unknown' : worst(entries.map(function (e) { return prof[e.id].status === 'warn' ? 'ok' : prof[e.id].status; })),
      detail: !entries.length ? '학교 목록(schools/index.json)을 읽지 못했어요' : (entries.length - bad.length - unk.length) + '/' + entries.length + '개 정상' + (bad.length ? ' · 문제: ' + bad.map(function (e) { return e.id; }).join(', ') : '') + (unk.length ? ' · 확인 못 함: ' + unk.map(function (e) { return e.id; }).join(', ') : ''),
      how: '화면이 weather/schools/<id>.json 을 직접 읽어 검사(id·이름·학교급·저장 접두어 규칙)' });

    var ts = testState(snap, 'school');
    add({ id: 'rule', title: '학교 지정 규칙(주소 → 부모 창 → 이 탭 → 정문, 기기 기억값은 읽지 않음)', status: ts.status, detail: ts.text + ageTxt, how: 'node weather/test/school/school.test.mjs (브라우저 시험: python3 weather/test/school/school-isolation.pw.py)' });

    add({ id: 'hash', title: '정문 파일이 승인값과 같음', status: hash.status,
      detail: hash.changed ? hash.changed + '개 파일이 승인값과 달라요 — 의도한 변경인지 확인' : hash.unknown ? hash.unknown + '개는 비교할 값이 없어요(확인 못 함)' : hash.rows.length ? hash.same + '/' + hash.rows.length + '개 같음' : '검사할 파일 목록이 없어요',
      how: '화면이 지금 게시된 파일의 SHA-256 을 읽어 hub/data/approved.json 과 비교(선생님이 합친 PR 은 저절로 승인, PR 없이 바뀐 것은 손으로: node tools/hub-health/approve.mjs)' });

    var pfx = entries.filter(function (e) { return e.p && e.id !== def; });
    var pfxBad = pfx.filter(function (e) { return str(e.p.storagePrefix) !== 'jm.sch.' + e.id + ':'; });
    var dupPfx = mix.filter(function (r) { return /저장 접두어/.test(r.text); });
    var allUnk = !entries.length || unk.length === entries.length;
    add({ id: 'prefix', title: '저장 접두어(jm.sch.<학교>:)가 학교마다 다름', status: allUnk ? 'unknown' : !pfx.length ? 'ok' : (pfxBad.length || dupPfx.length) ? 'bad' : unk.length ? 'unknown' : 'ok',
      detail: !pfx.length ? '정문 외 학교가 없어요' : pfxBad.length ? pfxBad.map(function (e) { return e.id; }).join(', ') + ' 접두어가 규칙과 달라요' : dupPfx.length ? dupPfx[0].text : pfx.map(function (e) { return e.id + ' → ' + e.p.storagePrefix; }).join(' · '), how: '프로필 storagePrefix (docs/school-isolation.md 2장 「저장소」)' });

    var dupMsg = mix.filter(function (r) { return /메시지함 학교 값/.test(r.text); });
    var msgBad = pfx.filter(function (e) { return str(e.p.msgboxSchool) !== e.id; });
    add({ id: 'msgbox', title: '메시지함 학교 값(msgboxSchool)이 학교마다 다름', status: allUnk ? 'unknown' : (msgBad.length || dupMsg.length) ? 'bad' : unk.length ? 'unknown' : 'ok',
      detail: msgBad.length ? msgBad.map(function (e) { return e.id; }).join(', ') + ' 값이 학교 id 와 달라요' : dupMsg.length ? dupMsg[0].text : '같은 서버를 써도 글이 학교 값으로 나뉘어요', how: '프로필 msgboxSchool + 서버 「학교」 칸' });

    var shared = entries.filter(function (e) { return servers[e.id] && servers[e.id].mode === 'shared'; });
    var srvRisks = mix.filter(function (r) { return /정문의 /.test(r.text); });
    var anyUnk = entries.some(function (e) { return servers[e.id].mode === 'unknown'; });
    add({ id: 'server', title: '서버 공유·전용 표시(통계·방문자·갤러리 서버를 정문과 같이 쓰지 않음)', status: srvRisks.length ? 'bad' : anyUnk ? 'unknown' : !entries.length ? 'unknown' : (shared.length && (dupMsg.length || msgBad.length)) ? 'warn' : 'ok',
      detail: srvRisks.length ? srvRisks[0].text : entries.map(function (e) { var s = servers[e.id]; return e.id + ' ' + SERVER_LABEL[s.mode] + (s.with.length ? '(' + s.with.join('·') + ' 와 같이)' : ''); }).join(' · '), how: '프로필 servers.* 주소 비교(주소는 끝 6자만 보여요)' });

    add({ id: 'features', title: '정문 전용 기능이 다른 학교에서 꺼져 있음(config 항목 분류)', status: !entries.length ? 'unknown' : unk.length === entries.length ? 'unknown' : mix.some(function (r) { return /정문 전용 기능/.test(r.text); }) ? 'bad' : 'ok',
      detail: mix.filter(function (r) { return /정문 전용 기능/.test(r.text); }).map(function (r) { return r.text; })[0] || '프로필 features 와 기본 규칙(docs/multischool-api.md 4장)으로 계산한 실제 켜짐 기준', how: '허브 core.js effectiveFeatures (정문 전용 목록 ' + ((ctx.jmIds || []).join(', ') || '—') + ')' });

    var mf = entries.filter(function (e) { return e.id !== def; }).map(function (e) { return { id: e.id, h: manifestHealth(e.id, (ctx.manifests || {})[e.id]) }; });
    add({ id: 'manifest', title: '학교별 설치 앱(manifest의 id·start_url에 ?school=<학교>)', status: !mf.length ? 'ok' : worst(mf.map(function (x) { return x.h.status; })), detail: !mf.length ? '정문 외 학교가 없어요(정문 manifest 는 해시로 지켜요)' : mf.map(function (x) { return x.id + ' ' + x.h.text; }).join(' · '), how: 'weather/schools/<id>/manifest.webmanifest 를 화면이 읽어 확인' });

    var pv = testState(snap, 'privacy');
    add({ id: 'privacy', title: '개인정보 점검(높음 0)', status: pv.status, detail: pv.text + ageTxt, how: 'node tools/privacy-audit/audit.mjs --school all --fail-on 높음' });

    var hs = ['hubcore', 'hubserver', 'health'].map(function (k) { return testState(snap, k); });
    add({ id: 'hubtests', title: '허브 시험(순수 함수·서버·종합 점검) 통과', status: worst(hs.map(function (x) { return x.status; })), detail: ['허브 함수', '서버', '종합 점검'].map(function (n, i) { return n + ' ' + hs[i].text.split(' · ')[0]; }).join(' · ') + ageTxt, how: 'node hub/test/*.test.mjs' });

    add({ id: 'idb', title: 'IndexedDB·캐시·BroadcastChannel 이름에 학교 접미사', status: 'manual', auto: false, detail: '새 저장 이름을 만들 때만 사람이 확인해요(정문 이름은 그대로, 다른 학교는 -<id>).', how: 'docs/school-isolation.md 3장 3번 · 시험 school.test.mjs 가 일부 확인' });
    add({ id: 'residual', title: '남은 위험(사용자 결정 필요)', status: 'manual', auto: false, detail: '아직 섞일 수 있는 곳이 문서에 남아 있어요.', how: 'docs/school-isolation.md 4장',
      list: ['글자 짝꿍 단독 앱 hangul/: 학교 구분 없음(같은 브라우저에서 두 학교가 쓰면 섞임)', '폰 관리자 앱 weather/admin/: 모든 학교를 한꺼번에 봄(관리자 본인 도구)', '에이랩 갤러리: 승인 작품은 모든 학교 한 목록(의도된 공유)', '설치 앱 scope: 정문·배봉이 같은 범위(앱 id 만 달라요)', '메시지함·원격 제어 서버: 정문과 배봉이 같은 주소(서버 새 코드 배포 여부에 달림)'] });
    return { items: items, hash: hash, mix: mix, servers: servers, profiles: prof };
  }

  /* ───── 학교·단위 ───── */
  function schoolRows(entries, defaultId, checklist, snap) {
    var sm = {}; ((snap && snap.schools) || []).forEach(function (s) { sm[s.id] = s; });
    return entries.map(function (e) {
      var ph = checklist.profiles[e.id], s = sm[e.id], sv = checklist.servers[e.id];
      return { id: e.id, name: (e.p && e.p.name) || e.name || e.id, short: (e.p && e.p.short) || e.short || e.id, isDefault: e.id === defaultId, profile: ph, lastCommit: s ? s.lastCommit : null, bytes: s ? num(s.bytes) : null, server: sv, hasSnap: !!s };
    });
  }
  var UNIT_STATUS = { live: '운영 중' }; // 실제로 있는 곳(live)만 보여 줘요. 계획(planned)이나 다른 곳 안에 든 것(shared)은 칸으로 만들지 않아요
  /** liveSite = { 창고 id: true|false } — 허브 화면이 지금 직접 열어 본 사이트 응답(같은 사이트 주소만). 있으면 점검 자료보다 먼저 써요. */
  function unitRows(unitsDoc, snap, liveSite) {
    var sm = {}; ((snap && snap.units) || []).forEach(function (u) { sm[u.id] = u; });
    return ((unitsDoc && unitsDoc.units) || []).filter(function (u) { return u && u.status === 'live' && (u.repo || u.site); }).map(function (u) {
      var s = sm[u.id], size = null, sizeNote = '', lv = liveSite && typeof liveSite[u.id] === 'boolean' ? liveSite[u.id] : null;
      if (lv != null) s = Object.assign({}, s || {}, { siteOk: lv });
      if (s && num(s.repoSizeKB) != null) { size = s.repoSizeKB * 1000; sizeNote = '저장소 전체'; }
      else if (snap && snap.source && snap.repo && u.repo && u.repo === snap.source.repo && num(snap.repo.sizeKB) != null) { size = snap.repo.sizeKB * 1000; sizeNote = '저장소 전체'; } // 점검 자료를 만든 바로 그 저장소
      else if (s && num(s.pathBytes) != null) { size = s.pathBytes; sizeNote = '이 저장소 안 폴더(' + (u.paths || []).join(', ') + ')'; }
      var site = !u.site ? 'none' : !s || s.siteOk == null ? 'unknown' : s.siteOk ? 'ok' : 'fail';
      if (u.pathsName && s && num(s.pathBytes) != null) sizeNote += (sizeNote ? ' · ' : '') + str(u.pathsName) + ' ' + fmtBytes(s.pathBytes) + ' 포함';
      var st = site === 'fail' ? 'warn' : site === 'unknown' || (size == null && !u.program) ? 'unknown' : 'ok';
      return { id: str(u.id), name: str(u.name || u.id), repo: str(u.repo), site: str(u.site), statusKey: str(u.status), statusLabel: UNIT_STATUS[u.status] || str(u.status), size: size, sizeNote: sizeNote, siteState: site, status: st, note: str(u.note) };
    });
  }

  return {
    ORDER: ORDER, LABEL: LABEL, SERVER_LABEL: SERVER_LABEL, UNIT_STATUS: UNIT_STATUS,
    worst: worst, fmtBytes: fmtBytes, level: level, pct: pct, trend: trend, trendText: trendText, ageDays: ageDays, capacity: capacity, deploys: deploys,
    sha256: sha256, HASH_NORM: HASH_NORM, normText: normText, protectHash: protectHash, compareHashes: compareHashes, tail: tail, profileHealth: profileHealth, serverModes: serverModes, mixRisks: mixRisks,
    testState: testState, manifestHealth: manifestHealth, buildChecklist: buildChecklist, schoolRows: schoolRows, unitRows: unitRows
  };
});
