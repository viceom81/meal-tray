/*
 * gallery-core.js — 「만듦터」 갤러리의 순수 로직(화면 없음): 주의사항 규칙 읽기 · 올리기 전 자동 점검 · 격리 창(srcdoc) 만들기 · 파일 도우미.
 *   화면은 js/gallery.js, 시험용 가짜 서버는 js/gallery-mock.js. 이 파일은 node 에서도 불러져요(시험: module.exports).
 * ------------------------------------------------------------
 * 규칙 문서(rules.json): 주의사항 문구·한도·점검 정규식은 코드가 아니라 문서에 있어요.
 *   읽는 차례: ① config.js gallery.rulesUrl(서버 판, 있으면 우선) → ② 상황판 쪽 기본본 gallery/rules.json. 둘 다 못 읽으면 올리기는 잠겨요(문구를 코드에 넣어 두지 않아요).
 * 자동 점검은 보조 장치예요. 진짜 방어는 「격리된 창」(sandbox, allow-same-origin 없음 + CSP + srcdoc)이에요(설계서 3-1).
 */
(function (global) {
  'use strict';

  /* ───── 교과·학년(시간표 subjectSlug 와 같은 이름) ───── */
  var SUBJECTS = [
    { k: 'korean', n: '국어' }, { k: 'math', n: '수학' }, { k: 'social', n: '사회' }, { k: 'science', n: '과학' },
    { k: 'practical_arts', n: '실과' }, { k: 'music', n: '음악' }, { k: 'art', n: '미술' }, { k: 'pe', n: '체육' },
    { k: 'daily_living', n: '일상생활' }, { k: 'study', n: '기타' }
  ];
  var GRADES = [{ k: '초1~2', n: '1~2' }, { k: '초3~4', n: '3~4' }, { k: '초5~6', n: '5~6' }, { k: '중고', n: '중·고' }, { k: '전학년', n: '전 학년' }];
  function subjName(k) { for (var i = 0; i < SUBJECTS.length; i++) if (SUBJECTS[i].k === k) return SUBJECTS[i].n; return k || ''; }
  // 'g' 하나('초6')도 띠로 바꿔서 거르기에 써요
  function gradeBand(g) {
    g = String(g || '');
    var m = /^초?([1-6])$/.exec(g);
    if (m) { var n = +m[1]; return n <= 2 ? '초1~2' : n <= 4 ? '초3~4' : '초5~6'; }
    if (/^중|^고/.test(g)) return '중고';
    return g;
  }
  function gradeText(list) {
    var out = [];
    (list || []).forEach(function (g) { var b = gradeBand(g); if (b === '전학년') out.push('전 학년'); else { var f = GRADES.filter(function (x) { return x.k === b; })[0]; var t = f ? f.n + '학년' : String(g); if (f && f.k === '중고') t = '중·고'; if (out.indexOf(t) < 0) out.push(t); } });
    return out.join(' · ');
  }

  /* ───── 대표 그림(저작권 없는 자체 도형) ───── */
  var ART = {
    num: '<rect width="300" height="180" fill="#FFE9B8"/><circle cx="70" cy="95" r="44" fill="#F2B33D"/><circle cx="150" cy="95" r="44" fill="#F0805F"/><circle cx="230" cy="95" r="44" fill="#5DBB85"/><g font-size="46" fill="#fff" text-anchor="middle" font-family="sans-serif"><text x="70" y="112">1</text><text x="150" y="112">2</text><text x="230" y="112">3</text></g>',
    meal: '<rect width="300" height="180" fill="#E3F5F1"/><rect x="40" y="40" width="220" height="110" rx="20" fill="#BFC8CC"/><circle cx="90" cy="95" r="30" fill="#FFF"/><rect x="135" y="62" width="50" height="50" rx="10" fill="#F0805F"/><rect x="200" y="62" width="40" height="50" rx="10" fill="#5DBB85"/>',
    bell: '<rect width="300" height="180" fill="#F3E8FF"/><g fill="#9B59D0"><rect x="40" y="70" width="34" height="70" rx="10"/><rect x="84" y="55" width="34" height="85" rx="10" fill="#4FA8E8"/><rect x="128" y="40" width="34" height="100" rx="10" fill="#5DBB85"/><rect x="172" y="55" width="34" height="85" rx="10" fill="#F2B33D"/><rect x="216" y="70" width="34" height="70" rx="10" fill="#F0805F"/></g>',
    clock: '<rect width="300" height="180" fill="#E8F4FD"/><circle cx="150" cy="92" r="66" fill="#fff" stroke="#2F86C6" stroke-width="10"/><path d="M150 92V50M150 92l34 20" stroke="#333" stroke-width="10" stroke-linecap="round"/><circle cx="150" cy="92" r="8" fill="#C9382E"/>',
    coin: '<rect width="300" height="180" fill="#FFF3D6"/><circle cx="105" cy="95" r="52" fill="#F2B33D" stroke="#C98A00" stroke-width="8"/><circle cx="195" cy="95" r="40" fill="#CFD6DA" stroke="#8D989E" stroke-width="8"/><text x="105" y="112" font-family="sans-serif" font-size="40" fill="#7A4300" text-anchor="middle">500</text><text x="195" y="108" font-family="sans-serif" font-size="30" fill="#4B555A" text-anchor="middle">100</text>',
    plant: '<rect width="300" height="180" fill="#E6F6EA"/><rect x="105" y="115" width="90" height="50" rx="10" fill="#C98A5B"/><path d="M150 115V70" stroke="#2E7D32" stroke-width="10"/><ellipse cx="120" cy="68" rx="32" ry="16" transform="rotate(-25 120 68)" fill="#5DBB85"/><ellipse cx="182" cy="62" rx="32" ry="16" transform="rotate(25 182 62)" fill="#3FA56B"/>',
    shape: '<rect width="300" height="180" fill="#FDE3EA"/><circle cx="80" cy="95" r="42" fill="#E8463B"/><rect x="125" y="55" width="80" height="80" rx="6" fill="#2F86C6"/><path d="M250 55l40 80h-80z" fill="#F2B33D" transform="translate(-12 0)"/>',
    song: '<rect width="300" height="180" fill="#FFE9E0"/><path d="M110 125V45l100-18v85" fill="none" stroke="#C95B3D" stroke-width="10"/><ellipse cx="92" cy="128" rx="28" ry="20" fill="#F0805F"/><ellipse cx="192" cy="116" rx="28" ry="20" fill="#F0805F"/>'
  };
  var PRESETS = ['num', 'meal', 'bell', 'clock', 'coin', 'plant', 'shape', 'song'];
  function artSvg(k) { return ART[k] ? '<svg viewBox="0 0 300 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + ART[k] + '</svg>' : ''; }

  /* ───── 문자열·바이트 도우미 ───── */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toHex(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16); return s; }
  function sha256Hex(data) { // data: ArrayBuffer | string. 안전한 연결(https)이 아니면 null(점검 생략)
    try {
      if (!global.crypto || !crypto.subtle) return Promise.resolve(null);
      var buf = typeof data === 'string' ? new TextEncoder().encode(data) : data;
      return crypto.subtle.digest('SHA-256', buf).then(toHex, function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  function toBase64(buf) {
    var a = buf instanceof Uint8Array ? buf : new Uint8Array(buf), s = '', CH = 0x8000;
    for (var i = 0; i < a.length; i += CH) s += String.fromCharCode.apply(null, a.subarray(i, i + CH));
    return btoa(s);
  }
  function decodeUtf8(buf) { // 글자가 아니면(압축·그림 파일 등) null
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return null; }
  }
  function fmtKB(n) { return n < 1024 ? n + ' B' : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }

  /* ───── 규칙 문서 ───── */
  function validateRules(r) {
    if (!r || typeof r !== 'object') return false;
    if (!(r.version >= 0) || !Array.isArray(r.items) || !r.items.length) return false;
    if (!r.limits || !(+r.limits.maxBytes > 0)) return false;
    if (typeof r.finalCheck !== 'string' || !r.finalCheck) return false;
    var ids = {};
    for (var i = 0; i < r.items.length; i++) { var it = r.items[i]; if (!it || !/^R-[\w-]+$/.test(it.id || '') || typeof it.text !== 'string' || ids[it.id]) return false; ids[it.id] = 1; }
    if (!r.checks || typeof r.checks !== 'object') return false;
    for (var k in r.checks) { var c = r.checks[k]; if (!c || (c.severity !== 'block' && c.severity !== 'warn')) return false; if (c.pattern) { try { new RegExp(c.pattern, 'gm'); } catch (e) { return false; } } }
    return true;
  }
  function fetchText(url, ms) {
    var ctl = global.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, ms || 12000) : 0;
    var sep = url.indexOf('?') < 0 ? '?' : '&';
    return fetch(url + sep + 't=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined }).then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }, function (e) { clearTimeout(t); throw e; });
  }
  function tryRules(url) {
    return fetchText(url).then(function (raw) {
      var j = JSON.parse(raw);
      if (!validateRules(j)) throw new Error('rules');
      return sha256Hex(raw).then(function (h) { return { rules: j, hash: h || '', raw: raw }; });
    });
  }
  // cfg: { rulesUrl, localUrl } → { rules, hash, source:'server'|'local' }
  function loadRules(cfg) {
    cfg = cfg || {};
    var first = cfg.rulesUrl ? tryRules(cfg.rulesUrl).then(function (x) { x.source = 'server'; return x; }, function () { return null; }) : Promise.resolve(null);
    return first.then(function (x) {
      if (x) return x;
      return tryRules(cfg.localUrl || 'gallery/rules.json').then(function (y) { y.source = 'local'; return y; });
    });
  }
  function itemText(rules, it) { return String(it.text || '').replace('{maxKB}', Math.round(+rules.limits.maxBytes / 1024)); }

  /* ───── 올리기 전 자동 점검 ─────
     text: 파일 글자, bytes: 파일 바이트 수, ctx: { sources: '출처 칸 글' }, 결과:
     { results:[{id,label,severity,ruleId,hint,hits:[{line,excerpt}],note}], blocks, warns, byRule:{R-…:[results]} } */
  function maskData(text) { // data: 주소의 긴 본문은 같은 길이의 'A' 로 덮어서 검사(줄 번호는 그대로, 속도·헛걸림 줄이기)
    return text.replace(/data:[a-z0-9.+\/-]+;base64,[A-Za-z0-9+\/=\s]{200,}/gi, function (m) { return m.replace(/[^\n]/g, 'A'); }); // 줄바꿈은 남겨서 줄 번호 유지
  }
  function lineOf(text, idx) { var n = 1; for (var i = 0; i < idx; i++) if (text.charCodeAt(i) === 10) n++; return n; }
  function excerpt(text, idx, len) { var a = Math.max(0, idx - 10), s = text.slice(a, a + (len || 60)).replace(/\s+/g, ' ').trim(); return s.length > 56 ? s.slice(0, 56) + '…' : s; }
  function mediaBytes(text) { var n = 0, re = /data:(?:image|audio|video)\/[a-z0-9.+-]+;base64,([A-Za-z0-9+\/=]+)/gi, m; while ((m = re.exec(text))) n += Math.floor(m[1].length * 3 / 4); return n; }
  function runChecks(text, bytes, ctx, rules) {
    ctx = ctx || {};
    var res = [], defs = rules.checks || {}, masked = null, lim = rules.limits || {};
    function add(id, d, hits, note) { res.push({ id: id, label: d.label || id, severity: d.severity, ruleId: ruleOf(rules, id), hint: d.hint || '', hits: hits || [], note: note || '' }); }
    function mk() { if (masked == null) masked = maskData(text || ''); return masked; }
    Object.keys(defs).forEach(function (id) {
      var d = defs[id], hits = [];
      if (d.kind === 'size') { if (bytes > +lim.maxBytes) add(id, d, [], fmtKB(bytes) + ' · 한도 ' + fmtKB(+lim.maxBytes)); return; }
      if (d.kind === 'type') {
        var head = (text || '').slice(0, 4);
        if (text == null) add(id, d, [], '글자 파일이 아니에요');
        else if (head === 'PK\u0003\u0004' || /\u0000/.test((text || '').slice(0, 4096))) add(id, d, [], '압축·바이너리 파일 같아요');
        else if (!/<\s*(?:!doctype\s+html|html|head|body|script)\b/i.test(text)) add(id, d, [], 'HTML 문서가 아니에요');
        return;
      }
      if (d.kind === 'source') {
        var mb = mediaBytes(text || ''), min = +d.minMedia || 30000;
        if (mb >= min && !String(ctx.sources || '').replace(/\s/g, '').length) add(id, d, [], '그림·소리 자료 약 ' + fmtKB(mb));
        return;
      }
      if (d.pattern) {
        var re = new RegExp(d.pattern, 'gmi'), m, t = mk(), guard = 0; // i: 대소문자 구분 없이(서버 점검 Code.gs 와 같게)
        while ((m = re.exec(t)) && guard++ < 200) { if (m[0] === '') { re.lastIndex++; continue; } hits.push({ line: lineOf(text, m.index), excerpt: excerpt(text, m.index) }); }
      }
      if (d.kind === 'obf' && d.longLine) {
        var lines = (text || '').replace(/data:[a-z0-9.+\/-]+;base64,[A-Za-z0-9+\/=\s]{200,}/gi, function (m) { return 'data:' + m.replace(/[^\n]/g, '').slice(0); }).split('\n'); // 그림 데이터는 길이에서 빼요
        for (var i = 0; i < lines.length; i++) if (lines[i].length > d.longLine) { hits.push({ line: i + 1, excerpt: '아주 긴 한 줄(' + lines[i].length + '자)' }); break; }
      }
      if (!hits.length) return;
      var dd = d;
      if (d.escalate && d.escalate.ifAny) {
        var er = null; try { er = new RegExp(d.escalate.ifAny); } catch (e) {}
        if (er && er.test(mk())) dd = { label: d.label, severity: d.escalate.severity || 'block', hint: d.hint };
      }
      add(id, dd, hits.slice(0, 5), hits.length > 5 ? '외 ' + (hits.length - 5) + '곳' : '');
    });
    var out = { results: res, blocks: 0, warns: 0, byRule: {} };
    res.forEach(function (r) { if (r.severity === 'block') out.blocks++; else out.warns++; (out.byRule[r.ruleId || '_'] = out.byRule[r.ruleId || '_'] || []).push(r); });
    return out;
  }
  function ruleOf(rules, checkId) { var its = rules.items || []; for (var i = 0; i < its.length; i++) if ((its[i].checks || []).indexOf(checkId) >= 0) return its[i].id; return ''; }
  // 서버에 함께 보내는 짧은 점검 기록
  function checkSummary(out) {
    return { block: out.results.filter(function (r) { return r.severity === 'block'; }).map(function (r) { return r.id; }), warn: out.results.filter(function (r) { return r.severity === 'warn'; }).map(function (r) { return r.id; }),
      detail: out.results.map(function (r) { return { id: r.id, severity: r.severity, rule: r.ruleId, n: r.hits.length, lines: r.hits.map(function (h) { return h.line; }) }; }) };
  }

  /* ───── 격리된 창(sandbox) ─────
     allow-same-origin 은 절대 주지 않아요(상황판 저장소·열쇠에 닿지 못하게). allow-modals 는 alert 같은 안내창용. 새 창·이동·양식·부모 이동은 없어요.
     srcdoc 맨 앞의 CSP: 바깥 연결·폼·창 속의 창·바깥 스크립트 모두 브라우저 차원에서 막아요. */
  var SANDBOX = 'allow-scripts allow-modals';
  var CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; frame-src 'none'; base-uri 'none'";
  function buildSrcdoc(html) {
    var meta = '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">';
    var s = String(html == null ? '' : html), m = /^(﻿?\s*<!doctype[^>]*>)/i.exec(s); // 문서 형식 선언이 있으면 그 바로 뒤(표준 모드 유지)
    return m ? m[1] + meta + s.slice(m[1].length) : meta + s;
  }
  function makeFrame(html, title) {
    var f = document.createElement('iframe');
    f.setAttribute('sandbox', SANDBOX);   // srcdoc 보다 먼저
    f.setAttribute('referrerpolicy', 'no-referrer');
    f.setAttribute('allow', '');
    f.setAttribute('title', title || '갤러리 프로그램');
    f.srcdoc = buildSrcdoc(html);
    return f;
  }

  /* ───── 사진 줄이기(내 그림 올리기): 480×288 안으로, JPEG ───── */
  function shrinkImage(file, maxBytes) {
    return new Promise(function (ok, no) {
      if (!file || !/^image\//.test(file.type || '')) { no(new Error('그림 파일이 아니에요')); return; }
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        try {
          var W = 480, H = 288, c = document.createElement('canvas'); c.width = W; c.height = H;
          var x = c.getContext('2d'), r = Math.max(W / im.width, H / im.height), w = im.width * r, h = im.height * r;
          x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
          var q = 0.85, d = c.toDataURL('image/jpeg', q);
          while (d.length * 0.75 > (maxBytes || 150000) && q > 0.3) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
          URL.revokeObjectURL(url); ok(d);
        } catch (e) { URL.revokeObjectURL(url); no(e); }
      };
      im.onerror = function () { URL.revokeObjectURL(url); no(new Error('그림을 열 수 없어요')); };
      im.src = url;
    });
  }

  var api = {
    SUBJECTS: SUBJECTS, GRADES: GRADES, PRESETS: PRESETS, ART: ART, SANDBOX: SANDBOX, CSP: CSP,
    subjName: subjName, gradeBand: gradeBand, gradeText: gradeText, artSvg: artSvg, esc: esc, fmtKB: fmtKB,
    sha256Hex: sha256Hex, toBase64: toBase64, decodeUtf8: decodeUtf8,
    validateRules: validateRules, loadRules: loadRules, itemText: itemText, ruleOf: ruleOf,
    runChecks: runChecks, checkSummary: checkSummary, buildSrcdoc: buildSrcdoc, makeFrame: makeFrame, shrinkImage: shrinkImage, maskData: maskData
  };
  global.JMGalleryCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
