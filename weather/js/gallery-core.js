/*
 * gallery-core.js — 「에이랩」 갤러리의 순수 로직(화면 없음): 주의사항 규칙 읽기 · 올리기 전 자동 점검 · 격리 창(srcdoc) 만들기 · 파일 도우미.
 *   화면은 js/gallery.js, 시험용 가짜 서버는 js/gallery-mock.js. 이 파일은 node 에서도 불러져요(시험: module.exports).
 * ------------------------------------------------------------
 * 규칙 문서(rules.json): 주의사항 문구·한도·점검 정규식은 코드가 아니라 문서에 있어요.
 *   읽는 차례: ① config.js gallery.rulesUrl(서버 판, 있으면 우선) → ② 상황판 쪽 기본본 gallery/rules.json. 둘 다 못 읽으면 올리기는 잠겨요(문구를 코드에 넣어 두지 않아요).
 * 자동 점검은 보조 장치예요. 진짜 방어는 「격리된 창」(sandbox, allow-same-origin 없음 + CSP + srcdoc)이에요(설계서 3-1).
 */
(function (global) {
  'use strict';

  /* ───── 학교급·교과(2022 개정 특수교육 기본 교육과정 편제 — 근거와 표는 docs/alab-levels.md) ─────
     이름(k)은 시간표 subjectSlug·img/subjects 그림 이름과 같아요. st: 그 교과가 있는 학교급. 「고·전공」은 고등학교와 전공과를 한 갈래로 묶은 것이에요. */
  var EL = '초', MI = '중', HI = '고·전공', ALL_G = '전학년', EVERY = [EL, MI, HI];
  var SUBJECTS = [
    { k: 'korean', n: '국어', st: EVERY }, { k: 'math', n: '수학', st: EVERY },
    { k: 'right_life', n: '바른 생활', st: [EL] }, { k: 'wise_life', n: '슬기로운 생활', st: [EL] }, { k: 'joyful_life', n: '즐거운 생활', st: [EL] },
    { k: 'social', n: '사회', st: EVERY }, { k: 'science', n: '과학', st: EVERY }, { k: 'practical_arts', n: '실과', st: [EL] }, { k: 'career', n: '진로와 직업', st: [MI, HI] },
    { k: 'pe', n: '체육', st: EVERY }, { k: 'music', n: '음악', st: EVERY }, { k: 'art', n: '미술', st: EVERY },
    { k: 'informatics', n: '정보통신활용', st: [MI, HI] }, { k: 'english', n: '생활영어', st: [MI, HI] }, { k: 'health', n: '보건', st: [MI, HI] },
    { k: 'creative_activities', n: '창의적 체험활동', st: EVERY }, { k: 'daily_living', n: '일상생활 활동', st: EVERY }, { k: 'study', n: '기타', st: EVERY }
  ];
  // 「업무」 줄의 갈래(업무 홈 「업무·수업 모음」과 같은 이름). biz_ 로 시작하는 갈래가 하나라도 있으면 그 작품은 업무 자료예요.
  var WORKS = [
    { k: 'biz_training', n: '연수·복무' }, { k: 'biz_class', n: '수업 준비' }, { k: 'biz_school', n: '학교생활' }, { k: 'biz_data', n: '자료·통계' }, { k: 'biz_docs', n: '문서·자동화' }, { k: 'biz_etc', n: '그 밖의 업무' }
  ];
  var STAGES = [{ k: EL, n: '초' }, { k: MI, n: '중' }, { k: HI, n: '고(전공)' }];
  var GRADES = STAGES.concat([{ k: ALL_G, n: '모두' }]);
  function subjName(k) { var l = SUBJECTS.concat(WORKS); for (var i = 0; i < l.length; i++) if (l[i].k === k) return l[i].n; return k || ''; }
  function isWork(a) { return !!a && (a.subjects || []).some(function (s) { return /^biz_/.test(s); }); }
  // 학교급에 있는 교과만(stages 가 비거나 전 학년이면 모두)
  function subjectsFor(stages) {
    var want = stagesOf([].concat(stages || []));
    return want.length ? SUBJECTS.filter(function (s) { return s.st.some(function (x) { return want.indexOf(x) >= 0; }); }) : SUBJECTS.slice();
  }
  // 학년 글자 → 학교급 목록. 옛 자료의 '초1~2'·'초6'·'중고'·'고2'·'전공과' 도 읽어요. 모르는 글자는 빈 목록
  function stageOf(g) {
    g = String(g == null ? '' : g).trim();
    if (g === ALL_G) return EVERY.slice();
    if (g === '중고') return [MI, HI];
    if (/^초|^[1-6]$/.test(g)) return [EL];
    if (/^중/.test(g)) return [MI];
    if (/^고|^전공/.test(g)) return [HI];
    return [];
  }
  function stagesOf(list) { var on = {}; [].concat(list || []).forEach(function (g) { stageOf(g).forEach(function (x) { on[x] = 1; }); }); return EVERY.filter(function (x) { return on[x]; }); }
  function inStage(a, st) { return !st || st === 'all' || stagesOf(a && a.grades).indexOf(st) >= 0; }
  // 카드에 보일 글: 초등은 학년군이 적혀 있으면 같이('초 1~4학년 · 중'), 세 학교급이 모두면 '초·중·고(전공)'
  function gradeText(list) {
    var st = stagesOf(list); if (!st.length) return '';
    if (st.length === 3) return '초·중·고(전공)';
    var lo = 9, hi = 0, whole = false;
    [].concat(list || []).forEach(function (g) { var m = /^초?([1-6])(?:~([1-6]))?$/.exec(String(g)); if (m) { lo = Math.min(lo, +m[1]); hi = Math.max(hi, +(m[2] || m[1])); } else if (/^초/.test(g)) whole = true; });
    return st.map(function (x) { return x === EL ? (hi && !whole && !(lo === 1 && hi === 6) ? '초 ' + (lo === hi ? lo : lo + '~' + hi) + '학년' : '초') : x === HI ? '고(전공)' : x; }).join(' · ');
  }
  // 학교급 단추를 눌렀을 때의 새 목록(올리기·관리자 고치기 공용). 끄면 그 학교급의 옛 글자(초1~2 등)도 같이 빼고, 켜면 새 글자로 더해요
  function toggleStage(list, k) {
    if (k === ALL_G) return [].concat(list || []).indexOf(ALL_G) >= 0 ? [] : [ALL_G];
    var cur = [].concat(list || []), all = cur.indexOf(ALL_G) >= 0, on = !all && stagesOf(cur).indexOf(k) >= 0, out = [];
    if (all) return [k];
    if (!on) return cur.concat([k]);
    cur.forEach(function (g) { var st = stageOf(g); if (st.indexOf(k) < 0) out.push(g); else st.forEach(function (x) { if (x !== k && out.indexOf(x) < 0) out.push(x); }); });
    return out;
  }
  function stageOn(list, k) { var all = [].concat(list || []).indexOf(ALL_G) >= 0; return k === ALL_G ? all : !all && stagesOf(list).indexOf(k) >= 0; }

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
    if (r.fontAllow != null && (typeof r.fontAllow !== 'object' || Array.isArray(r.fontAllow))) return false;
    if (r.licenses != null && (!Array.isArray(r.licenses) || r.licenses.some(function (l) { return !l || !/^[a-z][a-z0-9-]{1,23}$/.test(l.id || '') || typeof l.label !== 'string'; }))) return false;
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


  /* ───── 글꼴 점검(C-font) ─────
     font-family·font 줄임 표기·@font-face·글꼴 주소의 이름이 규칙 문서(rules.fontAllow)의 허용 목록에 없으면 경고 한 건씩.
     내장 글꼴 파일(@font-face 의 url)은 이름과 상관없이 경고(진짜 글꼴 라이선스를 알 수 없어서). 서버(Code.gs galFontHits_)와 같은 규칙이에요(같은 결과가 나오는지 tools/alab-multischool-test.js 가 맞춰 봐요). */
  function fontAllowSet(fa) {
    var set = {}; fa = fa || {};
    (fa.generic || []).forEach(function (n) { set[String(n).toLowerCase()] = 1; });
    ['system', 'free'].forEach(function (k) { ((fa[k] && fa[k].names) || []).forEach(function (n) { set[String(n).toLowerCase()] = 1; }); });
    return set;
  }
  function parseFamilies(s) {
    var out = [], i = 0, j, c, name;
    while (i < s.length) {
      while (i < s.length && /\s/.test(s.charAt(i))) i++;
      if (i >= s.length) break;
      c = s.charAt(i);
      if (c === '"' || c === "'" || c === '`') { j = s.indexOf(c, i + 1); if (j < 0) { name = s.slice(i + 1); i = s.length; } else { name = s.slice(i + 1, j); i = j + 1; } }
      else { j = i; while (j < s.length && ',;}"\'`<\n'.indexOf(s.charAt(j)) < 0) j++; name = s.slice(i, j); i = j; }
      name = name.replace(/!important/i, '').replace(/\s+/g, ' ').trim();
      if (name && !/^var\(/i.test(name) && name.length <= 60) out.push(name);
      while (i < s.length && /\s/.test(s.charAt(i))) i++;
      if (s.charAt(i) === ',') i++; else break;
    }
    return out;
  }
  var FONT_SIZE_RE = /(?:\d+(?:\.\d+)?(?:px|pt|em|rem|%|vw|vh|vmin|vmax)|xx?-small|small|medium|large|x{1,2}-large)(?:\s*\/\s*[\d.]+(?:px|pt|em|rem|%)?)?\s+([^;}{]+)$/i;
  function fontHits(text, fa) {
    var hits = [], set = fontAllowSet(fa), seen = {}, t = maskData(String(text || '')), m, re, guard;
    function add(idx, name, why) { var k = why + ':' + String(name).toLowerCase(); if (seen[k]) return; seen[k] = 1; if (hits.length < 40) hits.push({ idx: idx, name: name, why: why }); }
    function checkList(list, idx) { list.forEach(function (n) { if (!set[n.toLowerCase()]) add(idx, n, 'unknown'); }); }
    var faceNames = {};
    re = /@font-face\s*\{([^}]*)\}/gi; guard = 0;
    while ((m = re.exec(t)) && guard++ < 100) {
      var fm = /font-family\s*:\s*([^;}{<\n]{0,300})/i.exec(m[1]), nm = fm ? parseFamilies(fm[1])[0] || '' : '';
      if (nm) faceNames[nm.toLowerCase()] = 1;
      if (/url\s*\(/i.test(m[1])) add(m.index, nm || '이름 없음', 'file');
      else if (nm && !set[nm.toLowerCase()]) add(m.index, nm, 'unknown');
    }
    re = /font-family\s*:\s*([^;}{<\n]{0,300})/gi; guard = 0;
    while ((m = re.exec(t)) && guard++ < 400) checkList(parseFamilies(m[1]).filter(function (n) { return !faceNames[n.toLowerCase()]; }), m.index);
    re = /fontFamily\s*[:=]\s*(["'`])((?:(?!\1)[^\n])*)\1/g; guard = 0;
    while ((m = re.exec(t)) && guard++ < 200) checkList(parseFamilies(m[2]).filter(function (n) { return !faceNames[n.toLowerCase()]; }), m.index);
    re = /(?:^|[;{\s"'])font\s*:\s*([^;}{<\n]{0,300})/gi; guard = 0;
    while ((m = re.exec(t)) && guard++ < 200) { var sm = FONT_SIZE_RE.exec(m[1]); if (sm) checkList(parseFamilies(sm[1]).filter(function (n) { return !faceNames[n.toLowerCase()]; }), m.index); }
    re = /\.font\s*=\s*(["'`])((?:(?!\1)[^\n])*)\1/gi; guard = 0;
    while ((m = re.exec(t)) && guard++ < 100) { var cm = FONT_SIZE_RE.exec(m[2]); if (cm) checkList(parseFamilies(cm[1]).filter(function (n) { return !faceNames[n.toLowerCase()]; }), m.index); }
    re = /url\(\s*["']?\s*(?:https?:)?\/\/[^)"'\s]+\.(?:woff2?|ttf|otf|eot)(?:[?#][^)"'\s]*)?/gi; guard = 0;
    while ((m = re.exec(t)) && guard++ < 50) add(m.index, '글꼴 파일 주소', 'url');
    re = /https?:\/\/fonts\.googleapis\.com\/[^"'\s)>]*[?&]family=([^"'\s)>&]+(?:&family=[^"'\s)>&]+)*)/gi; guard = 0;
    while ((m = re.exec(t)) && guard++ < 20) {
      m[1].split(/&family=|\|/).forEach(function (f) { var n = decodeURIComponent(f.split(':')[0].replace(/\+/g, ' ')).trim(); if (n && !set[n.toLowerCase()]) add(m.index, n, 'unknown'); });
    }
    hits.sort(function (x, y) { return x.idx - y.idx; });
    return hits;
  }

  /* ───── 올리기 전 자동 점검 ─────
     text: 파일 글자, bytes: 파일 바이트 수, ctx: { sources: '출처 칸 글' }, 결과:
     { results:[{id,label,severity,ruleId,hint,hits:[{line,excerpt}],note}], blocks, warns, byRule:{R-…:[results]} } */
  function maskData(text) { // data: 주소의 긴 본문은 같은 길이의 'A' 로 덮어서 검사(줄 번호는 그대로, 속도·헛걸림 줄이기)
    return text.replace(/data:[a-z0-9.+\/-]+;base64,[A-Za-z0-9+\/=\s]{200,}/gi, function (m) { return m.replace(/[^\n]/g, 'A'); }); // 줄바꿈은 남겨서 줄 번호 유지
  }
  function lineOf(text, idx) { var n = 1; for (var i = 0; i < idx; i++) if (text.charCodeAt(i) === 10) n++; return n; }
  function excerpt(text, idx, len) { var a = Math.max(0, idx - 10), s = text.slice(a, a + (len || 60)).replace(/\s+/g, ' ').trim(); return s.length > 56 ? s.slice(0, 56) + '…' : s; }
  function mediaBytes(text) { var n = 0, re = /data:(?:image|audio|video)\/[a-z0-9.+-]+;base64,([A-Za-z0-9+\/=]+)/gi, m; while ((m = re.exec(text))) n += Math.floor(m[1].length * 3 / 4); return n; }
  var MEDIA_BAD_RE = 'data:(?:audio|video)/[a-z0-9.+-]+[;,]|data:application/(?:octet-stream|zip|pdf|ogg|mp4|x-[a-z0-9.+-]+)[;,]'; // 서버(Code.gs GAL_MEDIA_BAD_RE)와 같아야 해요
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
      if (d.kind === 'font') {
        var fh = fontHits(text || '', rules.fontAllow);
        if (fh.length) add(id, d, fh.slice(0, 5).map(function (h) { return { line: lineOf(text, h.idx), excerpt: h.why === 'file' ? '글꼴 파일이 들어 있어요(' + h.name + ')' : h.why === 'url' ? h.name : '글꼴 「' + h.name + '」' }; }), fh.length > 5 ? '외 ' + (fh.length - 5) + '곳' : '');
        return;
      }
      if (d.kind === 'media') { // 영상·소리·압축 같은 큰 파일을 data: 로 넣은 것(2026-12-08): 막기
        var mre = new RegExp(MEDIA_BAD_RE, 'gi'), mm, mg = 0, mt = text || '';
        while ((mm = mre.exec(mt)) && mg++ < 20) hits.push({ line: lineOf(mt, mm.index), excerpt: mm[0].slice(0, 40) });
        if (hits.length) add(id, d, hits.slice(0, 5), hits.length > 5 ? '외 ' + (hits.length - 5) + '곳' : '');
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
  function buildSrcdoc(html, extra) { // extra: 미리보기(촬영) 전용으로 CSP 바로 뒤에 덧붙일 <script> 글자(게시본 실행 창에는 쓰지 않아요)
    var meta = '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">' + (extra || '');
    var s = String(html == null ? '' : html), m = /^(\uFEFF?\s*<!doctype[^>]*>)/i.exec(s); // 문서 형식 선언이 있으면 그 바로 뒤(표준 모드 유지)
    return m ? m[1] + meta + s.slice(m[1].length) : meta + s;
  }
  function makeFrame(html, title, capture) { // capture 가 참이면 「화면 찍기」 미리보기 틀(촬영 리스너 포함)
    var f = document.createElement('iframe');
    f.setAttribute('sandbox', SANDBOX);   // srcdoc 보다 먼저
    f.setAttribute('referrerpolicy', 'no-referrer');
    f.setAttribute('allow', '');
    f.setAttribute('title', title || '갤러리 프로그램');
    f.srcdoc = capture ? buildCaptureSrcdoc(html) : buildSrcdoc(html);
    return f;
  }

  /* ───── 화면 찍기(미리보기 전용) ─────
     올리기 화면의 「화면으로 찍기」 미리보기 틀에만 아래 작은 리스너(capListener)를 덧붙여요. 게시본 실행 창(makeFrame 기본)에는 절대 들어가지 않아요.
     ※ html2canvas 계열은 쓰지 못해요: 화면을 복제하려고 iframe 을 새로 만들어 그 안을 읽는데, allow-same-origin 이 없는 격리 창에서는 그 iframe 이
        다른 출처로 막혀요(시험 확인). 그래서 SVG foreignObject 방식으로 직접 찍어요(바깥 파일·라이브러리 없음, 격리·CSP 그대로).
     리스너는 올린 프로그램보다 먼저 실행돼서 postMessage 등을 미리 잡아 둬요. 부모(상황판)가 {t:'jmcap', n:1회용 값} 을 보내면 그때만 찍어서
     960×576 JPEG 으로 줄여 {t:'jmcap', n, ok, data} 로 돌려줘요. 받는 쪽(gallery.js)은 source·n·형식을 검사하고 recompress 로 다시 그려 저장해요. */
  function capListener() {
    var par = window.parent, pm = par.postMessage, AE = window.addEventListener, XS = window.XMLSerializer, JP = 'jmcap';
    var doc = document, de = doc.documentElement, mk = function (t) { return doc.createElement(t); };
    function bgOf(cs) { return { c: cs.backgroundColor, i: cs.backgroundImage, r: cs.backgroundRepeat, p: cs.backgroundPosition, s: cs.backgroundSize }; }
    function snap(w, h) {
      return new Promise(function (ok, no) {
        var all = de.querySelectorAll('*'); if (all.length > 5000) { no(new Error('big')); return; }
        var root = de.cloneNode(true), src = de.querySelectorAll('*'), cl = root.querySelectorAll('*'), css = '', i, k;
        for (i = 0; i < src.length; i++) {
          var o = src[i], c = cl[i], t = o.localName;
          if (t === 'canvas') { try { var im = mk('img'); im.setAttribute('src', o.toDataURL('image/png')); ['class', 'id', 'style', 'width', 'height'].forEach(function (a) { if (o.hasAttribute(a)) im.setAttribute(a, o.getAttribute(a)); }); c.parentNode.replaceChild(im, c); } catch (e) {} }
          else if (t === 'img') { c.removeAttribute('srcset'); c.removeAttribute('loading'); if (!/^data:/i.test(o.currentSrc || o.src || '') && o.complete && o.naturalWidth) { try { var cv = mk('canvas'); cv.width = o.naturalWidth; cv.height = o.naturalHeight; cv.getContext('2d').drawImage(o, 0, 0); c.setAttribute('src', cv.toDataURL('image/png')); } catch (e) {} } else if (/^data:/i.test(o.currentSrc || '')) c.setAttribute('src', o.currentSrc); }
          else if (t === 'input') { if (o.type === 'checkbox' || o.type === 'radio') { if (o.checked) c.setAttribute('checked', ''); else c.removeAttribute('checked'); } else c.setAttribute('value', o.value); }
          else if (t === 'textarea') c.textContent = o.value;
          else if (t === 'option') { if (o.selected) c.setAttribute('selected', ''); else c.removeAttribute('selected'); }
          else if (t === 'script' || t === 'noscript' || t === 'link' || t === 'iframe' || t === 'frame' || t === 'object' || t === 'embed' || t === 'base' || t === 'style' || (t === 'meta' && o.hasAttribute('http-equiv'))) c.setAttribute('data-jm-rm', '1');
        }
        var rm = root.querySelectorAll('[data-jm-rm]'); for (i = 0; i < rm.length; i++) if (rm[i].parentNode) rm[i].parentNode.removeChild(rm[i]);
        var sheets = [].slice.call(doc.styleSheets || []).concat([].slice.call(doc.adoptedStyleSheets || []));
        sheets.forEach(function (sh) { try { for (k = 0; k < sh.cssRules.length; k++) css += sh.cssRules[k].cssText + '\n'; } catch (e) {} });
        var st = mk('style'); st.textContent = css; var hd = root.querySelector('head'); (hd || root).appendChild(st);
        var hb = bgOf(getComputedStyle(de)), bb = doc.body ? bgOf(getComputedStyle(doc.body)) : hb, use = (hb.c === 'rgba(0, 0, 0, 0)' && hb.i === 'none') ? bb : hb;
        root.setAttribute('style', 'margin:0;width:' + w + 'px;height:' + h + 'px;overflow:hidden;background-color:' + use.c + ';background-image:' + use.i + ';background-repeat:' + use.r + ';background-position:' + use.p + ';background-size:' + use.s);
        var xml = new XS().serializeToString(root);
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><foreignObject x="0" y="0" width="' + w + '" height="' + h + '">' + xml + '</foreignObject></svg>';
        var img = new Image(); img.onload = function () { ok(img); }; img.onerror = function () { no(new Error('svg')); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      });
    }
    function go(e) {
      var d = e.data; if (e.source !== par || !d || d.t !== JP || typeof d.n !== 'string' || d.n.length > 64) return;
      var n = d.n; function re(o) { o.t = JP; o.n = n; try { pm.call(par, o, '*'); } catch (x) {} }
      var w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
      snap(w, h).then(function (img) {
        var W = 960, H = 576, c = mk('canvas'); c.width = W; c.height = H; var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        var r = Math.max(W / w, H / h), dw = w * r, dh = h * r; g.imageSmoothingQuality = 'high'; g.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        re({ ok: true, data: c.toDataURL('image/jpeg', 0.85) });
      }).then(null, function () { re({ ok: false, why: 'fail' }); });
    }
    AE.call(window, 'message', go);
  }
  var CAP_SCRIPT = '<script>(' + capListener.toString().replace(/<\/(script)/gi, '<\\/$1') + ')();</' + 'script>';
  function buildCaptureSrcdoc(html) { return buildSrcdoc(html, CAP_SCRIPT); }

  /* ───── 대표 그림 다시 그리기: 어떤 입력이든 480×288 JPEG 으로 새로 만들어요(받은 바이트는 믿지 않아요) ─────
     src: File/Blob 또는 data:image/(jpeg|png|webp);base64,… 글자. opt: { maxBytes(서버 한도), goal(목표, 기본 60000), cap(상한, 기본 80000) }
     → Promise<'data:image/jpeg;base64,…'>. 용량은 품질을 낮추고, 그래도 크면 크기를 줄여 다시 만들어요. */
  var THUMB_W = 480, THUMB_H = 288, IMG_IN_MAX = 10 * 1048576, THUMB_GOAL = 60000, THUMB_CAP = 80000;
  var IMG_TYPES = /^image\/(?:jpeg|png|webp|gif|bmp)$/i, IMG_DATA = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+\/]+={0,2}$/;
  function dataBytes(d) { var i = String(d).indexOf(','), n = String(d).length - i - 1; return Math.floor(n * 3 / 4) - (/==$/.test(d) ? 2 : /=$/.test(d) ? 1 : 0); }
  function recompress(src, opt) {
    opt = opt || {};
    return new Promise(function (ok, no) {
      var url = '', blobUrl = false;
      if (typeof src === 'string') {
        if (src.length > IMG_IN_MAX * 1.4 || !IMG_DATA.test(src)) { no(new Error('그림 형식이 맞지 않아요')); return; }
        url = src;
      } else if (src && typeof src === 'object' && typeof src.size === 'number') {
        if (!IMG_TYPES.test(src.type || '')) { no(new Error('그림 파일이 아니에요(JPEG·PNG·WEBP·GIF·BMP)')); return; }
        if (src.size >= IMG_IN_MAX) { no(new Error('그림이 너무 커요(10MB 미만)')); return; }
        if (src.size < 1) { no(new Error('빈 파일이에요')); return; }
        url = URL.createObjectURL(src); blobUrl = true;
      } else { no(new Error('그림이 없어요')); return; }
      var im = new Image(), done = false, tm = setTimeout(function () { fin(new Error('그림을 여는 데 너무 오래 걸려요')); }, 15000);
      function fin(err, d) { if (done) return; done = true; clearTimeout(tm); if (blobUrl) URL.revokeObjectURL(url); im.onload = im.onerror = null; if (err) no(err); else ok(d); }
      im.onerror = function () { fin(new Error('그림을 열 수 없어요')); };
      im.onload = function () {
        try {
          var iw = im.naturalWidth, ih = im.naturalHeight;
          if (!(iw > 0 && ih > 0) || iw > 16384 || ih > 16384 || iw * ih > 80e6) { fin(new Error('그림 크기가 맞지 않아요')); return; }
          var cap = Math.min(+opt.cap > 0 ? +opt.cap : THUMB_CAP, +opt.maxBytes > 0 ? +opt.maxBytes : 1e9), goal = Math.min(+opt.goal > 0 ? +opt.goal : THUMB_GOAL, cap);
          var sizes = [[THUMB_W, THUMB_H], [400, 240], [320, 192]], qs = [0.85, 0.78, 0.7, 0.62, 0.54, 0.46, 0.38, 0.3], best = null;
          for (var s = 0; s < sizes.length && !best; s++) {
            var W = sizes[s][0], H = sizes[s][1], c = document.createElement('canvas'); c.width = W; c.height = H;
            var x = c.getContext('2d'), r = Math.max(W / iw, H / ih), w = iw * r, h = ih * r, fit = null;
            x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high'; x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
            for (var k = 0; k < qs.length; k++) {
              var d = c.toDataURL('image/jpeg', qs[k]);
              if (!/^data:image\/jpeg;base64,/.test(d)) { fin(new Error('JPEG 으로 바꾸지 못했어요')); return; }
              var b = dataBytes(d);
              if (b <= goal) { best = d; break; }
              if (b <= cap) fit = d; else if (fit) break; // 상한 안에 든 가장 좋은 것(목표엔 못 미쳐도)
            }
            if (!best && fit) best = fit;
          }
          if (!best) { fin(new Error('용량을 줄이지 못했어요')); return; }
          fin(null, best);
        } catch (e) { fin(e); }
      };
      im.src = url;
    });
  }
  function shrinkImage(file, maxBytes) { return recompress(file, { maxBytes: maxBytes }); }


  /* ───── 사용법 영상(선택 필드 videoUrl · videoTitle · videoThumb) ─────
     카드(index.json 작품·links.json 바깥 카드 모두)에 있으면 상세에 큼직한 영상 박스(16:9)가 생겨요. 서버(Code.gs galmVideoUrlOk_)와 같은 눈높이로 거르고, 틀리면 조용히 무시해요.
     주소: https 만 · 호스트는 아래 목록 · 사용자·포트·공백·따옴표·꺾쇠·역슬래시 없음 · 300자 이하. 썸네일(videoThumb)은 영상 호스트 + 유튜브 그림 서버(i.ytimg.com·img.youtube.com). */
  var VIDEO_HOSTS = ['drive.google.com', 'youtube.com', 'www.youtube.com', 'youtu.be', 'viceom81.github.io'];
  var VIDEO_THUMB_HOSTS = VIDEO_HOSTS.concat(['i.ytimg.com', 'img.youtube.com']);
  function hostOkUrl(u, hosts) {
    if (typeof u !== 'string') return '';
    u = u.trim();
    if (u.length < 12 || u.length > 300 || /[\s\u0000-\u001f\\<>"'`]/.test(u)) return '';
    var m = /^https:\/\/([^\/?#:@]+)(?:[\/?#].*)?$/.exec(u);
    if (!m || hosts.indexOf(m[1].toLowerCase()) < 0) return '';
    try { var x = new URL(u); if (x.protocol !== 'https:' || x.username || x.password || x.port) return ''; } catch (e) { return ''; }
    return u;
  }
  function cleanVideoUrl(u) { return hostOkUrl(u, VIDEO_HOSTS); }
  function cleanVideoThumb(u) { return hostOkUrl(u, VIDEO_THUMB_HOSTS); }
  function cleanVideoTitle(t) { return String(t == null ? '' : t).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); }
  function videoKind(u) { var m = /^https:\/\/([^\/?#:@]+)/.exec(String(u || '')); var h = m ? m[1].toLowerCase() : ''; return h === 'drive.google.com' ? 'drive' : (h === 'youtube.com' || h === 'www.youtube.com' || h === 'youtu.be') ? 'youtube' : h ? 'site' : ''; }
  function driveId(u) { var m = /^https:\/\/drive\.google\.com\/(?:file\/d\/|file\/u\/\d+\/d\/|open\?(?:[^#]*&)?id=|uc\?(?:[^#]*&)?id=|thumbnail\?(?:[^#]*&)?id=)([A-Za-z0-9_-]{10,80})/.exec(String(u || '')); return m ? m[1] : ''; }
  function youtubeId(u) {
    var s = String(u || ''), m = /^https:\/\/youtu\.be\/([A-Za-z0-9_-]{6,20})/.exec(s) || /^https:\/\/(?:www\.)?youtube\.com\/(?:embed\/|shorts\/|live\/)([A-Za-z0-9_-]{6,20})/.exec(s) || /^https:\/\/(?:www\.)?youtube\.com\/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{6,20})/.exec(s);
    return m ? m[1] : '';
  }
  // 박스 자리에서 재생할 수 있는 주소(드라이브 /preview · 유튜브 embed). 안 되는 주소(예: viceom81.github.io 페이지)는 ''(새 창으로만 열어요)
  function videoEmbedUrl(u) {
    u = cleanVideoUrl(u); if (!u) return '';
    var k = videoKind(u), id;
    if (k === 'drive') { id = driveId(u); return id ? 'https://drive.google.com/file/d/' + id + '/preview' : ''; }
    if (k === 'youtube') { id = youtubeId(u); return id ? 'https://www.youtube.com/embed/' + id + '?rel=0' : ''; }
    return '';
  }
  // 영상 박스 그림 후보: videoThumb → (드라이브) 드라이브 썸네일 → (유튜브) 유튜브 그림. 모두 없으면 ''(앱 대표 그림 위에 ▶)
  function videoThumbUrl(card) {
    card = card || {};
    var t = cleanVideoThumb(card.videoThumb); if (t) return t;
    var u = cleanVideoUrl(card.videoUrl), k = videoKind(u), id;
    if (k === 'drive' && (id = driveId(u))) return 'https://drive.google.com/thumbnail?id=' + id + '&sz=w800';
    if (k === 'youtube' && (id = youtubeId(u))) return 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
    return '';
  }
  // 박스 자리 재생 iframe 의 sandbox. 주소는 videoEmbedUrl 이 만든 구글 드라이브·유튜브 것뿐이라(다른 출처) allow-same-origin 을 줘도 상황판 저장소에는 닿지 않아요(그 영상 사이트가 제대로 돌아가려면 필요). 상황판과 같은 출처 주소(viceom81.github.io)는 embed 하지 않고 새 창으로만 열어요.
  var VIDEO_SANDBOX = 'allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox';
  // 입력칸 점검: 비어 있으면 '' (선택). 문제가 있으면 안내 글.
  function videoUrlProblem(u) {
    u = String(u == null ? '' : u).trim();
    if (!u) return '';
    if (u.length > 300) return '주소가 너무 길어요(300자까지).';
    if (/[\s\u0000-\u001f\\<>"'`]/.test(u)) return '주소에 띄어쓰기나 특수 글자가 있어요.';
    if (u.indexOf('https://') !== 0) return '주소는 https:// 로 시작해야 해요.';
    if (!cleanVideoUrl(u)) return '구글 드라이브·유튜브 주소만 쓸 수 있어요(drive.google.com · youtube.com · youtu.be).';
    return '';
  }
  function videoThumbProblem(u) {
    u = String(u == null ? '' : u).trim();
    if (!u) return '';
    if (/[\s\u0000-\u001f\\<>"'`]/.test(u) || u.length > 300) return '그림 주소에 띄어쓰기·특수 글자가 있거나 너무 길어요.';
    return cleanVideoThumb(u) ? '' : 'https:// 로 시작하는 구글 드라이브·유튜브·viceom81.github.io 그림 주소만 쓸 수 있어요.';
  }

  /* ───── 설명서 PDF(선택 필드 manualUrl · manualTitle) ─────
     카드(index.json 작품·links.json 바깥 카드 모두)에 있으면 상세의 영상 박스 옆(좁으면 아래)에 「📄 설명서 PDF」 단추가 생겨요. 서버(Code.gs galmManualUrlOk_)와 같은 눈높이로 거르고, 틀리면 조용히 무시해요.
     주소: https 만 · 호스트는 drive.google.com · docs.google.com · viceom81.github.io · raw.githubusercontent.com(이 호스트는 /viceom81/ 로 시작하는 경로만, '..'·%2e 없음) · 사용자·포트·공백·따옴표·꺾쇠·역슬래시 없음 · 300자 이하. */
  var MANUAL_HOSTS = ['drive.google.com', 'docs.google.com', 'viceom81.github.io', 'raw.githubusercontent.com'];
  function cleanManualUrl(u) {
    u = hostOkUrl(u, MANUAL_HOSTS); if (!u) return '';
    var m = /^https:\/\/([^\/?#:@]+)([^?#]*)/.exec(u), h = m[1].toLowerCase(), path = m[2];
    if (h === 'raw.githubusercontent.com' && (!/^\/viceom81\/[^\/]/i.test(path) || /(^|\/)\.\.?(\/|$)|%2e|%2f|%5c/i.test(path))) return '';
    return u;
  }
  function cleanManualTitle(t) { return cleanVideoTitle(t); }
  // 눌렀을 때 바로 내려받아지는 주소: 드라이브 파일 → uc?export=download · 구글 문서·슬라이드·시트 → PDF 내보내기 · 그 밖(viceom81.github.io 의 .pdf 등)은 그대로
  function manualDownloadUrl(u) {
    u = cleanManualUrl(u); if (!u) return '';
    var m = /^https:\/\/(drive|docs)\.google\.com\//.exec(u);
    if (m && m[1] === 'drive') { var id = driveId(u); return id ? 'https://drive.google.com/uc?export=download&id=' + id : u; }
    if (m) {
      var d = /^https:\/\/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]{10,80})/.exec(u);
      if (d) return d[1] === 'presentation' ? 'https://docs.google.com/presentation/d/' + d[2] + '/export/pdf' : 'https://docs.google.com/' + d[1] + '/d/' + d[2] + '/export?format=pdf';
    }
    return u;
  }
  // 미리 보기 주소 = 원래 주소(드라이브 view 등). 드라이브 uc?export=download 형태로 적었다면 view 주소로 바꿔 줘요.
  function manualPreviewUrl(u) {
    u = cleanManualUrl(u); if (!u) return '';
    if (/^https:\/\/drive\.google\.com\/uc\?/.test(u)) { var id = driveId(u); if (id) return 'https://drive.google.com/file/d/' + id + '/view'; }
    return u;
  }
  function manualUrlProblem(u) {
    u = String(u == null ? '' : u).trim();
    if (!u) return '';
    if (u.length > 300) return '주소가 너무 길어요(300자까지).';
    if (/[\s\u0000-\u001f\\<>"'`]/.test(u)) return '주소에 띄어쓰기나 특수 글자가 있어요.';
    if (u.indexOf('https://') !== 0) return '주소는 https:// 로 시작해야 해요.';
    if (!cleanManualUrl(u)) return '구글 드라이브·구글 문서·viceom81.github.io(또는 raw.githubusercontent.com/viceom81/…) 주소만 쓸 수 있어요.';
    return '';
  }

  /* ───── 바깥 프로그램 카드(links.json) ─────
     에이랩은 갤러리 서버가 쓰는 index.json(격리 창으로 열리는 작품)과, 서버가 건드리지 않는 links.json(바깥 GitHub Pages 주소로 열리는 카드)을 합쳐 보여 줘요.
     보안: url 은 아래 화이트리스트(https://viceom81.github.io/ 로 시작, 사용자·포트·공백 없음)만 허용하고, 아니면 카드를 보여 주지 않아요. 열 때는 새 창(noopener)이에요. */
  var LINK_PREFIX = 'https://viceom81.github.io/', LINK_HOST = 'viceom81.github.io';
  var LINK_RE = { id: /^[A-Za-z0-9_-]{3,64}$/, thumb: /^link-thumbs\/[A-Za-z0-9._-]{1,64}\.(?:jpe?g|png|webp)$/ };
  function isAllowedUrl(u) {
    if (typeof u !== 'string' || u.length > 300 || u.indexOf(LINK_PREFIX) !== 0 || /[\s\u0000-\u001f\\]/.test(u)) return false;
    try { var x = new URL(u); return x.protocol === 'https:' && x.hostname === LINK_HOST && !x.username && !x.password && !x.port; } catch (e) { return false; }
  }
  // 열기 방식: 'frame'(기본, 상황판 안 창) | 'window'(새 창 — 카메라·마이크·저장이 필요한 프로그램). 그 밖의 값은 frame.
  // 안 창(iframe)의 sandbox: allow-same-origin 은 주지 않아요(같은 출처 viceom81.github.io 라 격리가 뚫려요). 그래서 저장·카메라·마이크가 필요한 프로그램은 window 로 지정해요.
  var LINK_SANDBOX = 'allow-scripts allow-forms allow-popups allow-modals allow-downloads';
  function openModeOf(a) { return a && a.openMode === 'window' ? 'window' : 'frame'; }
  function cleanLink(a, opt) { // 한 줄 → 카드 모양(gallery.js 의 index 카드와 같은 필드 + url·isLink). 맞지 않으면 null. status:'hidden'(관리자가 숨김)은 opt.keepHidden(관리자 화면)일 때만 hidden:true 로 남겨요
    if (!a || typeof a !== 'object' || !LINK_RE.id.test(a.id || '') || typeof a.title !== 'string' || !a.title.trim() || !isAllowedUrl(a.url)) return null;
    var hid = a.status === 'hidden';
    if (hid && !(opt && opt.keepHidden)) return null;
    var sk = {}; SUBJECTS.concat(WORKS).forEach(function (s) { sk[s.k] = 1; });
    var subs = [].concat(a.subjects || a.subject || []).map(String).filter(function (s) { return sk[s]; }).slice(0, 4);
    var grs = [].concat(a.grades || a.grade || []).map(String).filter(function (g) { return stageOf(g).length; }).slice(0, 5);
    var th = String(a.thumb || '');
    return { id: a.id, title: String(a.title).trim().slice(0, 30), desc: String(a.desc || '').slice(0, 120), how: '', author: String(a.author || '').slice(0, 30), authorShown: a.authorShown !== false,
      subjects: subs.length ? subs : ['study'], grades: grs.length ? grs : ['전학년'], tags: [].concat(a.tags || []).map(String).slice(0, 8),
      file: '', thumb: LINK_RE.thumb.test(th) ? th : '', bytes: 0, sha256: '', version: 1, created: '', updated: '', sources: '', url: a.url, isLink: true, openMode: openModeOf(a), hidden: hid, level: [].concat(a.level || []).map(String).slice(0, 4), videoUrl: cleanVideoUrl(a.videoUrl), videoTitle: cleanVideoTitle(a.videoTitle), videoThumb: cleanVideoThumb(a.videoThumb), manualUrl: cleanManualUrl(a.manualUrl), manualTitle: cleanManualTitle(a.manualTitle) };
  }
  // lists: [links.json 의 links 배열, …](앞쪽이 우선) · takenIds: 이미 쓰는 index.json 의 id(겹치면 index 쪽이 이겨요). 중복 id 는 먼저 나온 것만 남겨요.
  function mergeLinks(lists, takenIds, opt) {
    var seen = {}, out = [];
    (takenIds || []).forEach(function (i) { seen[i] = 1; });
    (lists || []).forEach(function (l) { (Array.isArray(l) ? l : []).forEach(function (a) { var c = cleanLink(a, opt); if (!c || seen[c.id]) return; seen[c.id] = 1; out.push(c); }); });
    return out;
  }

  /* ───── 관리자 수정 도우미(순수 함수) ───── */
  // 바깥 카드의 코드는 이 앱에서 못 고쳐요 → 그 저장소의 GitHub 편집 주소를 만들어 줘요. https://viceom81.github.io/<저장소>/<경로> → github.com/viceom81/<저장소>/edit/main/<경로>
  // 경로가 비었거나 /로 끝나면 index.html. 모양이 이상하면 null.
  var GH_USER = 'viceom81';
  function githubEditUrl(u) {
    if (!isAllowedUrl(u)) return null;
    var rest = u.slice(LINK_PREFIX.length).replace(/[?#].*$/, '');
    if (/%(?:[01][0-9a-f]|2[ef]|5c)/i.test(rest)) return null; // 제어 글자·/·.·\\ 를 퍼센트로 숨긴 주소는 편집 주소를 만들지 않아요
    var segs = rest.split('/'), repo = segs.shift();
    if (!repo) return { repo: GH_USER + '.github.io', path: 'index.html', editUrl: 'https://github.com/' + GH_USER + '/' + GH_USER + '.github.io/edit/main/index.html', repoUrl: 'https://github.com/' + GH_USER + '/' + GH_USER + '.github.io' };
    var last = segs.length ? segs[segs.length - 1] : '';
    if (!segs.length || last === '') { segs = segs.filter(Boolean); segs.push('index.html'); }
    var ok = /^[A-Za-z0-9._-]{1,100}$/.test(repo) && repo !== '.' && repo !== '..' && segs.every(function (x) { return /^[A-Za-z0-9._%~-]{1,120}$/.test(x) && x !== '.' && x !== '..'; });
    if (!ok) return null;
    var path = segs.join('/');
    return { repo: repo, path: path, editUrl: 'https://github.com/' + GH_USER + '/' + repo + '/edit/main/' + path, repoUrl: 'https://github.com/' + GH_USER + '/' + repo };
  }
  // 서버(Code.gs galmUrlOk_)와 같은 눈높이로 미리 알려 줘요. 문제가 없으면 ''.
  function linkUrlProblem(u) {
    u = String(u == null ? '' : u).trim();
    if (!u) return '주소를 넣어 주세요.';
    if (u.indexOf(LINK_PREFIX) !== 0) return '주소는 ' + LINK_PREFIX + ' 로 시작하는 것만 쓸 수 있어요.';
    if (/[\s\u0000-\u001f\\<>"'`]/.test(u)) return '주소에 띄어쓰기나 특수 글자가 있어요.';
    if (u.length > 300) return '주소가 너무 길어요(300자까지).';
    if (!isAllowedUrl(u)) return '이 주소는 쓸 수 없어요.';
    return '';
  }
  // 글 고치기 입력을 서버 한도(rules.limits)로 미리 점검. 문제 글 목록(없으면 빈 배열)
  function metaProblems(m, lim) {
    lim = lim || {}; var out = [];
    var t = String(m.title || '').trim(); if (!t) out.push('제목을 적어 주세요.');
    if (t.length > (+lim.maxTitle || 30)) out.push('제목은 ' + (+lim.maxTitle || 30) + '자까지예요.');
    if (String(m.desc || '').length > (+lim.maxDesc || 120)) out.push('설명은 ' + (+lim.maxDesc || 120) + '자까지예요.');
    if (m.how != null && String(m.how).length > (+lim.maxHow || 300)) out.push('사용법은 ' + (+lim.maxHow || 300) + '자까지예요.');
    if (m.sources != null && String(m.sources).length > (+lim.maxSources || 100)) out.push('출처는 ' + (+lim.maxSources || 100) + '자까지예요.');
    if (m.videoUrl != null) { var vp = videoUrlProblem(m.videoUrl); if (vp) out.push(vp); }
    if (m.videoThumb != null) { var tp = videoThumbProblem(m.videoThumb); if (tp) out.push(tp); }
    if (m.videoTitle != null && String(m.videoTitle).length > 40) out.push('영상 이름은 40자까지예요.');
    if (m.manualUrl != null) { var mp = manualUrlProblem(m.manualUrl); if (mp) out.push(mp); }
    if (m.manualTitle != null && String(m.manualTitle).length > 40) out.push('설명서 이름은 40자까지예요.');
    return out;
  }
  function tagList(s) { var out = []; String(s == null ? '' : s).split(/[,，\n]/).forEach(function (x) { x = x.replace(/[\u0000-\u001F<>&"'`=+@]/g, '').trim(); if (x && x.length <= 12 && out.indexOf(x) < 0 && out.length < 8) out.push(x); }); return out; }
  function utf8Bytes(text) { return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(String(text == null ? '' : text)) : Uint8Array.from(unescape(encodeURIComponent(String(text))).split('').map(function (c) { return c.charCodeAt(0); })); }
  function textToBase64(text) { return toBase64(utf8Bytes(text)); }
  function base64ToText(b64) { var bin = atob(String(b64).replace(/\s+/g, '')), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder('utf-8').decode(u); }
  // 코드 편집 화면의 저장 전 점검: 글자 수(바이트)·한도·자동 점검(runChecks, 서버와 같은 규칙). → {bytes, tooBig, out(runChecks 결과), canSave}
  function codeReview(text, rules, sources) {
    var bytes = utf8Bytes(text).length, max = +(rules && rules.limits && rules.limits.maxBytes) || 512000;
    var out = runChecks(String(text == null ? '' : text), bytes, { sources: sources || '' }, rules);
    return { bytes: bytes, max: max, tooBig: bytes > max, out: out, canSave: out.blocks === 0 && bytes <= max && bytes > 0 };
  }
  // 옛 버전 파일 이름(20261205-134501-v7.html.txt)을 화면 글로
  function histInfo(name) {
    var m = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-v(\d{1,5})\.html\.txt$/.exec(String(name));
    return m ? { at: +m[2] + '월 ' + +m[3] + '일 ' + m[4] + ':' + m[5], ver: +m[7] } : null;
  }


  /* ───── 여러 학교 공유(2026-12-08): 라이선스 · 올린 학교 표시 ───── */
  var SCHOOL_RE = /^[a-z][a-z0-9-]{1,23}$/;
  function licenseList(rules) { var l = rules && Array.isArray(rules.licenses) ? rules.licenses.filter(function (x) { return x && /^[a-z][a-z0-9-]{1,23}$/.test(x.id || ''); }) : []; return l.length ? l : [{ id: 'school-free', label: '학급·학교에서 자유롭게 쓰기 허용', detail: '', 'default': true }]; }
  function defaultLicense(rules) { var l = licenseList(rules), d = l.filter(function (x) { return x['default']; })[0] || l[0]; return d.id; }
  function licenseLabel(rules, id) { var l = licenseList(rules).filter(function (x) { return x.id === id; })[0]; return l ? l.label : ''; }
  // known: [{id, short, name}] (JMSchool.list()) → 카드·상세에 보일 「올린 학교」 이름. school 이 비면 정문(옛 작품).
  function schoolLabel(id, known) {
    id = SCHOOL_RE.test(String(id || '')) ? String(id) : 'jeongmun';
    var hit = (known || []).filter(function (s) { return s && s.id === id; })[0];
    if (hit) return String(hit.short || hit.name || id).slice(0, 20);
    return id === 'jeongmun' ? '정문학교' : '다른 학교';
  }
  // 학교별 숨기기: 프로필 galleryHide(작품 id 목록)에 든 작품을 걸러요.
  function hideIdMap(list) { var o = {}; (Array.isArray(list) ? list : []).forEach(function (i) { if (typeof i === 'string' && /^[A-Za-z0-9_-]{3,64}$/.test(i)) o[i] = 1; }); return o; }


  /* ───── 에이랩 공동 전시관(2026-12-08): 저장 위치 · 링크 점검 · 분류·검색·쪽 나누기 ───── */
  var REPO_RE = /^alab-programs(?:-[0-9]{1,2})?$/, STORE_HOST = 'viceom81.github.io';
  // 항목이 이 종류(html|link)에 해당하나? it.for 가 없으면 둘 다
  function itemApplies(it, kind) { return !it || !it.for || it.for === (kind === 'link' ? 'link' : 'html'); }
  // 작품의 본문·대표 그림이 놓인 곳. a.repo 가 없으면 기본 갤러리 저장소(primaryBase), 있으면 https://viceom81.github.io/<repo>/ (모양이 맞는 저장소 이름만)
  function repoBase(a, primaryBase) {
    var r = a && a.repo ? String(a.repo) : '';
    if (!r) return primaryBase || '';
    return REPO_RE.test(r) ? 'https://' + STORE_HOST + '/' + r + '/' : '';
  }
  function hostOf(u) { try { var x = new URL(String(u)); return x.hostname.toLowerCase(); } catch (e) { return ''; } }
  function hostMatch(host, list) { host = String(host || '').toLowerCase(); return (list || []).some(function (h) { h = String(h).toLowerCase(); return host === h || host.slice(-h.length - 1) === '.' + h; }); }
  // 올리는 링크 점검(서버 Code.gs galLinkProblem_ 과 같은 규칙). 문제가 없으면 ''.
  function linkProblem(u, rules) {
    var L = (rules && rules.links) || {}, max = +L.maxLen || 300;
    u = String(u == null ? '' : u).trim();
    if (!u) return '주소를 넣어 주세요.';
    if (u.length > max) return '주소가 너무 길어요(' + max + '자까지).';
    if (/[\s\u0000-\u001f\\<>"'`]/.test(u)) return '주소에 띄어쓰기나 특수 글자가 있어요.';
    if (L.requireHttps !== false && u.indexOf('https://') !== 0) return u.indexOf('http://') === 0 ? 'http:// 주소는 안전하지 않아서 올릴 수 없어요. https:// 주소를 올려 주세요.' : '주소는 https:// 로 시작해야 해요.';
    var x; try { x = new URL(u); } catch (e) { return '주소 모양이 맞지 않아요.'; }
    if (x.protocol !== 'https:') return '주소는 https:// 로 시작해야 해요.';
    if (x.username || x.password) return '주소에 아이디·비밀번호가 들어 있어요.';
    if (x.port && x.port !== '443') return '특수한 포트 번호가 있는 주소는 올릴 수 없어요.';
    var h = x.hostname.toLowerCase();
    if (h.indexOf('.') < 0 || h === 'localhost' || /\.(?:local|internal|lan)$/.test(h)) return '인터넷에 공개된 주소만 올릴 수 있어요.';
    if (L.blockIp !== false && (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h) || h.indexOf(':') >= 0 || /^\[/.test(h))) return '숫자(IP) 주소는 올릴 수 없어요. 이름이 있는 주소를 써 주세요.';
    if (/xn--/.test(h)) return '이름이 특수 글자로 바뀐 주소는 올릴 수 없어요. 관리자에게 알려 주세요.';
    if (L.blockShorteners !== false && hostMatch(h, L.shorteners)) return '줄인 주소(bit.ly 같은 것)는 어디로 가는지 알 수 없어서 올릴 수 없어요. 원래 주소를 올려 주세요.';
    if (hostMatch(h, L.blockHosts)) return '이 사이트의 주소는 올릴 수 없어요(파일 올리기·메신저 초대 주소).';
    var tld = h.slice(h.lastIndexOf('.') + 1);
    if ((L.blockTlds || []).indexOf(tld) >= 0) return '이 주소 끝(.' + tld + ')은 위험한 사이트가 많아서 올릴 수 없어요. 관리자에게 알려 주세요.';
    if (/^(?:javascript|data|file|blob):/i.test(u)) return '이 주소는 쓸 수 없어요.';
    return '';
  }
  var LEVELS = [{ k: '1', n: '1단계 쉬움' }, { k: '2', n: '2단계 보통' }, { k: '3', n: '3단계 어려움' }];
  // 수준 값('1'|'2'|'3'|'쉬움'…|'수준1')을 1~3 글자로
  function levelKey(v) { v = String(v == null ? '' : v); var m = /([123])/.exec(v); if (m) return m[1]; if (/쉬|하/.test(v)) return '1'; if (/보통|중/.test(v)) return '2'; if (/어려|상/.test(v)) return '3'; return ''; }
  function levelKeys(list) { var o = []; [].concat(list || []).forEach(function (v) { var k = levelKey(v); if (k && o.indexOf(k) < 0) o.push(k); }); return o; }
  // 검색어 → 낱말 목록(띄어쓰기로 나눠 모두 들어 있어야 해요)
  function searchTokens(q) { return String(q || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6); }
  // f: { q, grade, subj, level, kind('all'|'file'|'link'), school('all'|id), arch(보관함 보기) } · opt.schoolName(id) → 학교 이름(검색에 써요)
  // apps: 카드 목록(cleanApp 모양 + status 'archived' 가능). 정렬: 새로 고친 날 → 제목.
  function catalogFilter(apps, f, opt) {
    f = f || {}; opt = opt || {};
    var toks = searchTokens(f.q), lv = f.level && f.level !== 'all' ? f.level : '', sn = opt.schoolName || function (i) { return i; };
    var out = (apps || []).filter(function (a) {
      if (!!f.arch !== (a.status === 'archived')) return false;
      if (f.subj && f.subj !== 'all' && (a.subjects || []).indexOf(f.subj) < 0) return false;
      if (!inStage(a, f.grade)) return false;
      if (lv && levelKeys(a.level).indexOf(lv) < 0) return false;
      if (f.kind === 'file' && a.kind === 'link') return false;
      if (f.kind === 'link' && a.kind !== 'link') return false;
      if (f.school && f.school !== 'all' && (a.school || 'jeongmun') !== f.school) return false;
      if (toks.length) {
        var hay = ((a.title || '') + ' ' + (a.desc || '') + ' ' + (a.author || '') + ' ' + (a.tags || []).join(' ') + ' ' + sn(a.school || 'jeongmun') + ' ' + (a.subjects || []).map(subjName).join(' ')).toLowerCase();
        for (var i = 0; i < toks.length; i++) if (hay.indexOf(toks[i]) < 0) return false;
      }
      return true;
    });
    out.sort(function (x, y) { return String(y.updated || '').localeCompare(String(x.updated || '')) || String(x.title || '').localeCompare(String(y.title || '')); });
    return out;
  }
  // 쪽 나누기: page 는 1부터. 「더 보기」 방식이라 1~page 쪽을 한꺼번에 보여 줘요. → { items, shown, total, more }
  function pageSlice(list, page, size) {
    size = Math.max(6, Math.min(100, +size || 24)); page = Math.max(1, +page || 1);
    var n = Math.min(list.length, size * page);
    return { items: list.slice(0, n), shown: n, total: list.length, more: n < list.length, size: size };
  }
  // 전시 상한: 목록이 상한(rules.catalog.maxPrograms)보다 길면 새로 고친 날이 오래된 것부터 자르고 몇 개 잘렸는지 알려 줘요.
  function capCatalog(apps, rules) { var max = +(rules && rules.catalog && rules.catalog.maxPrograms) || 1000; return apps.length > max ? { apps: apps.slice(0, max), cut: apps.length - max } : { apps: apps, cut: 0 }; }

  var api = {
    itemApplies: itemApplies, repoBase: repoBase, REPO_RE: REPO_RE, hostOf: hostOf, linkProblem: linkProblem, LEVELS: LEVELS, levelKey: levelKey, levelKeys: levelKeys, searchTokens: searchTokens, catalogFilter: catalogFilter, pageSlice: pageSlice, capCatalog: capCatalog,
    fontHits: fontHits, parseFamilies: parseFamilies, fontAllowSet: fontAllowSet, SCHOOL_RE: SCHOOL_RE, licenseList: licenseList, defaultLicense: defaultLicense, licenseLabel: licenseLabel, schoolLabel: schoolLabel, hideIdMap: hideIdMap,
    githubEditUrl: githubEditUrl, linkUrlProblem: linkUrlProblem, metaProblems: metaProblems, tagList: tagList, textToBase64: textToBase64, base64ToText: base64ToText, codeReview: codeReview, histInfo: histInfo, utf8Bytes: utf8Bytes,
    VIDEO_HOSTS: VIDEO_HOSTS, cleanVideoUrl: cleanVideoUrl, cleanVideoThumb: cleanVideoThumb, cleanVideoTitle: cleanVideoTitle, videoKind: videoKind, videoEmbedUrl: videoEmbedUrl, VIDEO_SANDBOX: VIDEO_SANDBOX, videoThumbUrl: videoThumbUrl, videoUrlProblem: videoUrlProblem, videoThumbProblem: videoThumbProblem, driveId: driveId, youtubeId: youtubeId,
    MANUAL_HOSTS: MANUAL_HOSTS, cleanManualUrl: cleanManualUrl, cleanManualTitle: cleanManualTitle, manualDownloadUrl: manualDownloadUrl, manualPreviewUrl: manualPreviewUrl, manualUrlProblem: manualUrlProblem,
    LINK_PREFIX: LINK_PREFIX, isAllowedUrl: isAllowedUrl, cleanLink: cleanLink, mergeLinks: mergeLinks,
    SUBJECTS: SUBJECTS, WORKS: WORKS, STAGES: STAGES, GRADES: GRADES, PRESETS: PRESETS, ART: ART, SANDBOX: SANDBOX, CSP: CSP,
    subjName: subjName, isWork: isWork, subjectsFor: subjectsFor, stagesOf: stagesOf, inStage: inStage, toggleStage: toggleStage, stageOn: stageOn, gradeText: gradeText, artSvg: artSvg, esc: esc, fmtKB: fmtKB,
    sha256Hex: sha256Hex, toBase64: toBase64, decodeUtf8: decodeUtf8,
    validateRules: validateRules, loadRules: loadRules, itemText: itemText, ruleOf: ruleOf,
    runChecks: runChecks, checkSummary: checkSummary, buildSrcdoc: buildSrcdoc, buildCaptureSrcdoc: buildCaptureSrcdoc, makeFrame: makeFrame, LINK_SANDBOX: LINK_SANDBOX, openModeOf: openModeOf, shrinkImage: shrinkImage, recompress: recompress, dataBytes: dataBytes, THUMB_GOAL: THUMB_GOAL, THUMB_CAP: THUMB_CAP, maskData: maskData
  };
  global.JMGalleryCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
