/*
 * gallery-manage.js — 「에이랩」 관리자 수정 화면(프로그램 고치기) · 관리자 모드 기기에서만 (gallery-admin.js 가 처음 눌렀을 때 불러와요)
 * ------------------------------------------------------------------------------------------------
 * 하는 일(요청 2026-12-05):
 *   ① 모든 카드 목록(올린 프로그램 index.json + 바깥 프로그램 links.json). 숨긴 카드는 흐리게 남아 있고, 큰 단추 하나로 「나타내기」.
 *   ② 정보 고치기: 제목·설명·사용법·출처·교과·학년·수준·태그·대표 그림·작성자 이름 표시 · 숨기기/나타내기 · 삭제.
 *      바깥 카드는 주소(url)도(https://viceom81.github.io/ 로 시작하는 것만).
 *   ③ 코드 고치기(올린 프로그램만): 큰 글자 편집 칸 · 저장 전 자동 점검(서버와 같은 규칙)·500KB 한도 · 격리 미리보기(sandbox) ·
 *      이전 버전 목록·되돌리기(백업은 jm-gallery 의 apps/<id>/history/). 바깥 카드는 「다른 저장소라 여기서 못 고쳐요」 + [GitHub에서 고치기].
 * 보안: 이 파일에는 GitHub 토큰도 PIN 도 없어요. 저장은 전부 서버(Apps Script galleryManage…)가 관리자 열쇠(atk)를 확인한 뒤 해요.
 *       미리보기는 갤러리와 같은 격리 창(sandbox allow-scripts allow-modals, allow-same-origin 없음 + CSP, srcdoc).
 * 서버가 아직 새 판이 아니면(galleryManage… 를 모르면) 「서버 업데이트가 필요해요」 안내만 하고, 목록은 공개 파일로 읽기만 보여 줘요.
 *   올린 프로그램의 숨기기·삭제는 예전 동작(galleryHide·galleryDelete)으로 계속 돼요.
 * 열기: JMGalleryManage.open(id?)  ·  카드 상세(관리자일 때만) [✏️ 수정]/[숨기기]  ·  관리 화면 「갤러리」 탭 [프로그램 고치기]
 * 시험: 주소에 ?mockgalleryadmin(&mockmanage=old 로 옛 서버 흉내) — js/gallery-admin-mock.js 의 가짜 서버
 */
(function (global) {
  'use strict';
  var C = global.JMGalleryCore;
  var Q = new URLSearchParams(location.search);
  var CFG = (global.WEATHER_CONFIG && WEATHER_CONFIG.gallery) || {};
  var LEVELS = ['기본교육과정', '공통교육과정'];
  var M = { ov: null, shown: false, apps: [], links: [], hidden: {}, limits: {}, rules: null, loaded: false, loading: false, old: false, err: '', filter: 'all', q: '', sel: '', edit: false, tab: 'info',
    form: null, busy: false, msg: '', msgKind: '', code: null, lastFocus: null };

  function A() { return global.JMGalleryAdmin && JMGalleryAdmin._api; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s) { return M.ov && M.ov.querySelector(s); }
  function galBase() { var b = String(CFG.base || '').trim(); return b && /^https:\/\//.test(b) ? (b.slice(-1) === '/' ? b : b + '/') : ''; }
  function find(id) { var i, a = M.apps.concat(M.links); for (i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function cur() { return find(M.sel); }
  function isHidden(x) { return x.status === 'hidden' || !!M.hidden[x.id] && x.status !== 'published'; }
  function kb(n) { return C.fmtKB(+n || 0); }

  /* ───── 서버 ───── */
  function explain(e) {
    var c = e && e.code;
    if (c === 'action') return '서버 업데이트가 필요해요(DEPLOY.md 「에이랩 관리자 수정」).';
    if (c === 'stale') return '다른 곳에서 먼저 고쳐졌어요. 「다시 불러오기」를 한 뒤 고쳐 주세요.';
    if (c === 'ghauth' || c === 'ghtoken' || c === 'ghrepo' || c === 'ghconflict' || c === 'github') return (e && e.message) || 'GitHub 에 저장하지 못했어요.';
    if (c === 'timeout' || c === 'http' || (e && e.name === 'TypeError')) return '서버에 연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요.';
    return (e && e.message) || '실패했어요. 잠시 뒤에 다시 해 주세요.';
  }
  function req(action, body) {
    var a = A(); if (!a) return Promise.reject(Object.assign(new Error('관리자 화면을 아직 못 불러왔어요.'), { code: 'noadmin' }));
    var b = { action: action }; Object.keys(body || {}).forEach(function (k) { b[k] = body[k]; });
    return a.adminCall(b);
  }
  function setMsg(t, kind) { M.msg = t || ''; M.msgKind = kind || ''; var el = $('#gmMsg'); if (el) { el.textContent = M.msg; el.className = 'gm-msg ' + M.msgKind; } }
  function norm(x, kind) { x = Object.assign({}, x); x.ulink = kind === 'app' && (x.type === 'link' || x.kind === 'link'); /* 선생님이 올린 링크 작품(파일 없음) */ x.kind = kind; x.subjects = [].concat(x.subjects || x.subject || []); x.grades = [].concat(x.grades || x.grade || []); x.level = [].concat(x.level || []); x.tags = [].concat(x.tags || []); return x; }
  function fetchPublic(name) { var b = galBase(); if (!b) return Promise.resolve(null); return fetch(b + name + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }, function () { return null; }); }
  function ensureRules() {
    if (M.rules) return Promise.resolve();
    return A().call({ action: 'galleryRules' }).then(function (j) { M.rules = j.rules; if (!M.limits.maxBytes && j.rules && j.rules.limits) M.limits = j.rules.limits; }, function () {});
  }
  function load(keepSel) {
    if (M.loading) return Promise.resolve();
    M.loading = true; M.err = ''; paintList();
    return req('galleryManageList', {}).then(function (j) {
      M.old = false; M.loaded = true; M.limits = j.limits || M.limits; M.hidden = {}; (j.hidden || []).forEach(function (i) { M.hidden[i] = 1; });
      M.apps = (j.apps || []).map(function (x) { return norm(x, 'app'); }); M.links = (j.links || []).map(function (x) { return norm(x, 'link'); });
    }, function (e) {
      if (e && e.code === 'auth') { M.err = '관리자 로그인이 필요해요. 승인 화면에서 로그인한 뒤 다시 열어 주세요.'; return; }
      if (e && e.code === 'action') { // 옛 서버: 공개 파일로 읽기만
        M.old = true;
        return Promise.all([fetchPublic('index.json'), fetchPublic('links.json')]).then(function (r) {
          M.loaded = true; M.apps = ((r[0] && r[0].apps) || []).map(function (x) { return norm(x, 'app'); }); M.links = ((r[1] && r[1].links) || []).map(function (x) { return norm(x, 'link'); });
        });
      }
      M.err = explain(e);
    }).then(function () { M.loading = false; if (!find(M.sel) && !keepSel) { M.sel = ''; M.edit = false; } return ensureRules(); }).then(function () { paint(); });
  }

  /* ───── 틀 ───── */
  function ensure() {
    if (M.ov) return M.ov;
    var o = document.createElement('div'); o.id = 'gmOv'; o.className = 'sg-ov gm-ov'; o.hidden = true;
    o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', '에이랩 프로그램 고치기');
    var host = document.getElementById('ui') || document.body, stg = document.getElementById('stage');
    if (stg && stg.contains(host)) o.classList.add('gm-stage');
    host.appendChild(o);
    o.addEventListener('click', onClick); o.addEventListener('input', onInput); o.addEventListener('change', onChange);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && M.shown && !M.busy) { var lb = $('.gm-prevov:not([hidden])'); if (lb) { closePrev(); return; } back(); } });
    M.ov = o; return o;
  }
  function open(id) {
    if (!A() || !A().on()) return false;
    ensure(); M.lastFocus = document.activeElement; M.shown = true; M.ov.hidden = false; M.msg = '';
    if (id) { M.sel = id; M.edit = true; M.tab = 'info'; M.form = null; M.code = null; }
    paint(); load(!!id).then(function () { if (id && find(id)) { startEdit(id); } else if (id) setMsg('이 번호의 카드를 목록에서 찾지 못했어요.', 'err'); });
    return true;
  }
  function close() {
    if (!M.ov) return;
    if (dirty() && !global.confirm('저장하지 않은 고침이 있어요. 닫을까요?')) return;
    M.shown = false; M.ov.hidden = true; M.ov.innerHTML = ''; M.form = null; M.code = null; M.edit = false;
    try { if (M.lastFocus && M.lastFocus.focus) M.lastFocus.focus({ preventScroll: true }); } catch (e) {}
    try { global.dispatchEvent(new CustomEvent('jm-gallery-manage-closed')); } catch (e) {}
  }
  function back() { if (M.edit && !(global.innerWidth >= 760)) { if (dirty() && !global.confirm('저장하지 않은 고침이 있어요. 목록으로 돌아갈까요?')) return; M.edit = false; M.form = null; M.code = null; paint(); } else close(); }
  function dirty() {
    if (M.busy) return true;
    if (M.code && M.code.loaded && M.code.text !== M.code.orig) return true;
    if (M.form && M.form.touched) return true;
    return false;
  }

  /* ───── 그리기 ───── */
  function paint() {
    if (!M.ov || !M.shown) return;
    var o = M.ov;
    if (!o.firstChild) o.innerHTML = '<div class="gm-back"></div><div class="gm-panel" role="document"><div class="gm-top"><span class="gm-ttl">프로그램 고치기</span><span class="gm-cnt" id="gmCnt"></span><span class="gm-sp"></span><button type="button" class="gm-btn sm" data-gm="reload" id="gmReload">↻ 새로고침</button><button type="button" class="gm-x" data-gm="close" aria-label="닫기">✕</button></div><div class="gm-banner" id="gmBan" hidden></div><div class="gm-body" id="gmBody"><div class="gm-left" id="gmLeft"></div><div class="gm-right" id="gmRight"></div></div></div>';
    o.querySelector('.gm-body').classList.toggle('edit', !!M.edit);
    paintBanner(); paintList(); paintRight();
  }
  function paintBanner() {
    var b = $('#gmBan'); if (!b) return;
    if (M.old) { b.hidden = false; b.innerHTML = '⚠ <b>서버 업데이트가 필요해요.</b> 지금은 목록 보기와(올린 프로그램의) 숨기기·삭제만 돼요. 글·코드 고치기는 서버에 새 판을 올린 뒤에 쓸 수 있어요. <small>순서는 weather/notices-backend/DEPLOY.md 의 「에이랩 관리자 수정」 칸에 있어요.</small>'; }
    else if (M.err) { b.hidden = false; b.textContent = M.err; } else b.hidden = true;
  }
  function counts() { var all = M.apps.concat(M.links), h = all.filter(isHidden).length; return { all: all.length, hid: h, shown: all.length - h }; }
  function thumbHtml(x) {
    var t = String(x.thumb || '');
    if (/^preset:/.test(t) && C.ART[t.slice(7)]) return C.artSvg(t.slice(7));
    var b = galBase();
    if (t && b && !Q.has('mockgalleryadmin')) return '<img src="' + esc(b + t) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">';
    return '<span class="gm-th-def">' + esc(C.subjName((x.subjects || [])[0] || 'study').slice(0, 2)) + '</span>';
  }
  function rowHtml(x) {
    var h = isHidden(x), sel = x.id === M.sel;
    var hideBtn = h ? '<button type="button" class="gm-btn big green" data-gm="toggle" data-id="' + esc(x.id) + '" data-hide="0">👁 나타내기</button>' : '<button type="button" class="gm-btn big" data-gm="toggle" data-id="' + esc(x.id) + '" data-hide="1">🙈 숨기기</button>';
    var needSrv = M.old && x.kind === 'link';
    return '<div class="gm-row' + (h ? ' hid' : '') + (sel ? ' on' : '') + '"><div class="gm-th">' + thumbHtml(x) + '</div><div class="gm-rt"><b>' + esc(x.title) + '</b><span class="gm-tags"><i class="gm-k ' + x.kind + '">' + (x.kind === 'link' ? '바깥 프로그램' : '올린 프로그램') + '</i>' + (h ? '<i class="gm-k hide">🙈 숨김 — 선생님 화면에 안 보여요</i>' : '') + '</span></div>' +
      '<div class="gm-ra"><button type="button" class="gm-btn big blue" data-gm="edit" data-id="' + esc(x.id) + '"' + (M.old ? ' disabled' : '') + '>✏️ 수정</button>' + (needSrv ? '<button type="button" class="gm-btn big" disabled>서버 업데이트가 필요해요</button>' : hideBtn) + '</div></div>';
  }
  function paintList() {
    var el = $('#gmLeft'); if (!el) return;
    var n = counts(), cnt = $('#gmCnt'); if (cnt) cnt.textContent = M.loaded ? '전체 ' + n.all + ' · 보이는 ' + n.shown + ' · 숨김 ' + n.hid : '';
    var all = M.apps.concat(M.links), q = M.q.trim().toLowerCase();
    var list = all.filter(function (x) { var h = isHidden(x); if (M.filter === 'shown' && h) return false; if (M.filter === 'hidden' && !h) return false; if (q && (x.title + ' ' + x.desc + ' ' + (x.tags || []).join(' ')).toLowerCase().indexOf(q) < 0) return false; return true; });
    var chips = [['all', '전체 ' + n.all], ['shown', '보이는 것 ' + n.shown], ['hidden', '숨긴 것 ' + n.hid]].map(function (c) { return '<button type="button" class="gm-chip' + (M.filter === c[0] ? ' on' : '') + '" data-gm="filter" data-v="' + c[0] + '" aria-pressed="' + (M.filter === c[0]) + '">' + esc(c[1]) + '</button>'; }).join('');
    var h = '<div class="gm-filters">' + chips + '<label class="gm-search">🔍<input id="gmQ" type="search" value="' + esc(M.q) + '" placeholder="이름 찾기" maxlength="30" autocomplete="off" aria-label="프로그램 이름 찾기"></label></div><div class="gm-list" id="gmList">' +
      (M.loading && !M.loaded ? '<div class="gm-empty">불러오는 중…</div>' : !list.length ? '<div class="gm-empty">' + (M.loaded ? '맞는 카드가 없어요.' : M.err ? '' : '') + '</div>' : list.map(rowHtml).join('')) + '</div>';
    if (el._h === h) return;
    var q0 = document.activeElement && document.activeElement.id === 'gmQ', st = el.querySelector('#gmList') ? el.querySelector('#gmList').scrollTop : 0;
    el._h = h; el.innerHTML = h; var l = el.querySelector('#gmList'); if (l) l.scrollTop = st;
    if (q0) { var i = el.querySelector('#gmQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  }
  function paintRight() {
    var el = $('#gmRight'); if (!el) return;
    var x = cur();
    if (!M.edit || !x) { el.innerHTML = '<div class="gm-hello"><b>왼쪽에서 카드를 골라 [✏️ 수정]을 눌러 주세요.</b><span>글·그림·교과·학년을 고치고, 올린 프로그램은 코드(HTML)도 고칠 수 있어요. [🙈 숨기기]로 선생님 화면에서 잠시 내릴 수 있고, 숨긴 카드는 여기에 흐리게 남아 있어서 [👁 나타내기]로 되돌려요.</span></div>'; return; }
    var isApp = x.kind === 'app', hid = isHidden(x);
    var head = '<div class="gm-edhead"><button type="button" class="gm-btn sm gm-backbtn" data-gm="back">← 목록</button><b class="gm-edt">' + esc(x.title) + '</b><span class="gm-k ' + x.kind + '">' + (isApp ? '올린 프로그램' : '바깥 프로그램') + '</span>' + (hid ? '<span class="gm-k hide">🙈 숨김</span>' : '') + '</div>' +
      '<div class="gm-tabs"><button type="button" class="gm-tab' + (M.tab === 'info' ? ' on' : '') + '" data-gm="tab" data-t="info">📝 정보 고치기</button><button type="button" class="gm-tab' + (M.tab === 'code' ? ' on' : '') + '" data-gm="tab" data-t="code">&lt;/&gt; ' + (isApp ? '코드 수정' : '코드는 어디서?') + '</button></div>';
    var body = M.tab === 'code' ? (x.ulink ? '<div class="gm-linkcode"><div class="gm-big">🔗 선생님이 올린 <b>링크</b> 작품이에요. 고칠 코드가 없어요.</div><p>주소: ' + esc(x.url || '') + '</p><p>주소를 바꾸려면 삭제하고 선생님께 다시 올려 달라고 해 주세요.</p></div>' : isApp ? codeHtml(x) : linkCodeHtml(x)) : infoHtml(x);
    var acts = '<div class="gm-acts">' + (M.tab === 'info' ? '<button type="button" class="gm-btn big green" data-gm="saveinfo"' + (M.busy ? ' disabled' : '') + '>💾 저장</button>' : '') +
      (hid ? '<button type="button" class="gm-btn big green" data-gm="toggle" data-id="' + esc(x.id) + '" data-hide="0">👁 나타내기</button>' : '<button type="button" class="gm-btn big" data-gm="toggle" data-id="' + esc(x.id) + '" data-hide="1">🙈 숨기기</button>') +
      '<button type="button" class="gm-btn big red" data-gm="del" data-id="' + esc(x.id) + '">🗑 삭제</button></div>';
    var sc = el.querySelector('.gm-edbody'), top = sc ? sc.scrollTop : 0;
    el.innerHTML = head + '<div class="gm-edbody">' + body + '</div><div class="gm-msg ' + esc(M.msgKind) + '" id="gmMsg" role="status">' + esc(M.msg) + '</div>' + acts;
    sc = el.querySelector('.gm-edbody'); if (sc && top) sc.scrollTop = top;
    if (M.tab === 'code' && isApp && !x.ulink) syncCodeUi();
  }

  /* ───── 정보 고치기 ───── */
  function startEdit(id) {
    var x = find(id); if (!x) return;
    if (dirty() && M.sel !== id && !global.confirm('저장하지 않은 고침이 있어요. 다른 카드를 열까요?')) return;
    M.sel = id; M.edit = true; M.tab = 'info'; M.code = null; M.msg = ''; M.msgKind = '';
    var lv = x.level.length ? x.level.slice() : [];
    M.form = { id: id, kind: x.kind, title: x.title, desc: x.desc || '', how: x.how || '', sources: x.sources || '', author: x.author || '', url: x.url || '', videoUrl: x.videoUrl || '', videoTitle: x.videoTitle || '', videoThumb: x.videoThumb || '', manualUrl: x.manualUrl || '', manualTitle: x.manualTitle || '', tags: (x.tags || []).join(', '), subjects: x.subjects.slice(), grades: x.grades.slice(), level: lv,
      authorShown: x.authorShown !== false, thumb: undefined, thumbMsg: '', touched: false };
    paint();
  }
  function chipRow(arr, cur, key) { return arr.map(function (o) { return '<button type="button" class="gm-chip' + (cur.indexOf(o.k) >= 0 ? ' on' : '') + '" data-gm="chip" data-key="' + key + '" data-v="' + esc(o.k) + '" aria-pressed="' + (cur.indexOf(o.k) >= 0) + '">' + esc(o.n) + '</button>'; }).join(''); }
  function infoHtml(x) {
    var F = M.form; if (!F || F.id !== x.id) return '';
    var L = M.limits || {}, isApp = x.kind === 'app', lvOpts = LEVELS.concat(F.level.filter(function (l) { return LEVELS.indexOf(l) < 0; })).map(function (l) { return { k: l, n: l }; });
    var url = F.kind === 'link' ? '<div class="gm-f"><label for="gmUrl">열리는 주소(url)</label><input id="gmUrl" data-f="url" type="url" value="' + esc(F.url) + '" maxlength="300" inputmode="url" autocomplete="off" spellcheck="false"><small id="gmUrlMsg" class="' + (C.linkUrlProblem(F.url) ? 'bad' : 'good') + '">' + esc(C.linkUrlProblem(F.url) || '✓ 쓸 수 있는 주소예요') + '</small></div>' : '';
    var curTh = F.thumb === undefined ? x.thumb : (F.thumb === null ? '' : F.thumb.kind === 'preset' ? 'preset:' + F.thumb.key : '');
    var thumbPrev = F.thumb && F.thumb.kind === 'image' ? '<img src="' + esc(F.thumb.data) + '" alt="새 대표 그림">' : thumbHtml({ thumb: curTh, subjects: F.subjects });
    var presets = isApp ? '<div class="gm-presets">' + C.PRESETS.map(function (k) { var on = F.thumb && F.thumb.kind === 'preset' && F.thumb.key === k || (F.thumb === undefined && x.thumb === 'preset:' + k); return '<button type="button" class="gm-preset' + (on ? ' on' : '') + '" data-gm="preset" data-k="' + k + '" aria-label="기본 그림 ' + k + '" aria-pressed="' + !!on + '">' + C.artSvg(k) + '</button>'; }).join('') + '</div>' : '';
    return '<div class="gm-form">' +
      '<div class="gm-f"><label for="gmTitle">제목 <small>(' + (+L.maxTitle || 30) + '자까지)</small></label><input id="gmTitle" data-f="title" value="' + esc(F.title) + '" maxlength="' + (+L.maxTitle || 30) + '" autocomplete="off"></div>' +
      '<div class="gm-f"><label for="gmDesc">설명 <small>(' + (+L.maxDesc || 120) + '자까지)</small></label><textarea id="gmDesc" data-f="desc" rows="2" maxlength="' + (+L.maxDesc || 120) + '">' + esc(F.desc) + '</textarea></div>' +
      (isApp ? '<div class="gm-f"><label for="gmHow">사용법 <small>(한 줄에 한 단계 · ' + (+L.maxHow || 300) + '자까지)</small></label><textarea id="gmHow" data-f="how" rows="4" maxlength="' + (+L.maxHow || 300) + '">' + esc(F.how) + '</textarea></div><div class="gm-f"><label for="gmSrc">출처 <small>(그림·소리를 어디서 가져왔는지)</small></label><input id="gmSrc" data-f="sources" value="' + esc(F.sources) + '" maxlength="' + (+L.maxSources || 100) + '" autocomplete="off"></div>' : '') +
      url +
      videoHtml(F) +
      manualHtml(F) +
      '<div class="gm-f"><label>학교급</label><div class="gm-chips">' + chipRow(C.GRADES, C.GRADES.map(function (g) { return g.k; }).filter(function (k) { return C.stageOn(F.grades, k); }), 'grades') + '</div></div>' +
      '<div class="gm-f"><label>교과 <small>(3개까지)</small></label><div class="gm-chips">' + chipRow(C.subjectsFor(F.grades).concat(C.SUBJECTS.filter(function (s) { return F.subjects.indexOf(s.k) >= 0 && C.subjectsFor(F.grades).indexOf(s) < 0; })), F.subjects, 'subjects') + '</div></div>' +
      '<div class="gm-f"><label>업무 자료라면 <small>(고르면 교과 대신 업무 줄에 걸리고, 정문에서는 업무 홈에만 나와요)</small></label><div class="gm-chips">' + chipRow(C.WORKS, F.subjects, 'subjects') + '</div></div>' +
      '<div class="gm-f"><label>수준</label><div class="gm-chips">' + chipRow(lvOpts, F.level, 'level') + '</div></div>' +
      '<div class="gm-f"><label for="gmTags">태그 <small>(쉼표로 나눠요 · 8개까지)</small></label><input id="gmTags" data-f="tags" value="' + esc(F.tags) + '" autocomplete="off"></div>' +
      (isApp ? '<div class="gm-f"><label>작성자 이름</label><button type="button" class="gm-toggle' + (F.authorShown ? ' on' : '') + '" data-gm="author" aria-pressed="' + F.authorShown + '"><i>' + (F.authorShown ? '✓' : '') + '</i> 카드에 선생님 이름을 ' + (F.authorShown ? '보여 줘요' : '숨겨요(「선생님」으로만 나와요)') + '</button></div>'
        : '<div class="gm-f"><label for="gmAuth">만든 사람 표시</label><input id="gmAuth" data-f="author" value="' + esc(F.author) + '" maxlength="30" autocomplete="off"></div>') +
      '<div class="gm-f"><label>대표 그림</label><div class="gm-thumbrow"><div class="gm-thumbprev">' + thumbPrev + '</div><div class="gm-thumbbtns"><label class="gm-btn sm blue gm-file">그림 파일 고르기<input type="file" id="gmThumbFile" accept="image/jpeg,image/png,image/webp,image/gif" hidden></label><button type="button" class="gm-btn sm" data-gm="thumbnone">그림 없애기</button>' + (F.thumb !== undefined ? '<button type="button" class="gm-btn sm" data-gm="thumbkeep">원래대로</button>' : '') + '</div></div>' + presets + (F.thumbMsg ? '<small class="gm-hint">' + esc(F.thumbMsg) + '</small>' : '<small class="gm-hint">' + (isApp ? '기본 그림을 고르거나 그림 파일을 올려요(작게 줄여 줘요).' : '그림 파일을 올리면 갤러리 저장소에 저장돼요.') + '</small>') + '</div>' +
      '</div>';
  }
  function videoMsg(F) { var p = C.videoUrlProblem(F.videoUrl); return p || (String(F.videoUrl || '').trim() ? '✓ 쓸 수 있는 주소예요' : '비워 두면 영상 칸이 없어져요(선택).'); }
  function videoHtml(F) {
    var p = C.videoUrlProblem(F.videoUrl), tp = C.videoThumbProblem(F.videoThumb);
    return '<div class="gm-f gm-vidbox"><b>🎬 사용법 영상 링크 <small>(선택)</small></b>' +
      '<div class="gm-vidrow"><input id="gmVideo" data-f="videoUrl" type="url" value="' + esc(F.videoUrl) + '" maxlength="300" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://drive.google.com/file/d/…/view?usp=sharing" aria-label="사용법 영상 링크"><button type="button" class="gm-btn sm blue" data-gm="vpaste">📋 드라이브 링크 붙여넣기</button><button type="button" class="gm-btn sm" data-gm="vpreview">↗ 미리 열기</button></div>' +
      '<small id="gmVideoMsg" class="' + (p ? 'bad' : String(F.videoUrl || '').trim() ? 'good' : '') + '">' + esc(videoMsg(F)) + '</small>' +
      '<small class="gm-hint">드라이브에서 영상 파일의 공유를 <b>「링크가 있는 모든 사용자」</b>로 바꾼 뒤 링크를 복사해 붙여넣어요. (유튜브 주소도 돼요)</small>' +
      '<label for="gmVideoTitle">영상 이름 <small>(40자까지 · 비우면 「사용법 영상」)</small></label><input id="gmVideoTitle" data-f="videoTitle" value="' + esc(F.videoTitle) + '" maxlength="40" autocomplete="off">' +
      '<label for="gmVideoThumb">영상 대표 이미지 주소 <small>(선택 · 비우면 드라이브 썸네일 → 카드 대표 그림)</small></label><input id="gmVideoThumb" data-f="videoThumb" type="url" value="' + esc(F.videoThumb) + '" maxlength="300" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://drive.google.com/thumbnail?id=…&sz=w800"><small id="gmVideoThumbMsg" class="' + (tp ? 'bad' : '') + '">' + esc(tp) + '</small></div>';
  }
  function manualMsg(F) { var p = C.manualUrlProblem(F.manualUrl); return p || (String(F.manualUrl || '').trim() ? '✓ 쓸 수 있는 주소예요' : '비워 두면 설명서 단추가 없어져요(선택).'); }
  function manualHtml(F) {
    var p = C.manualUrlProblem(F.manualUrl);
    return '<div class="gm-f gm-vidbox gm-manbox"><b>📄 설명서(PDF) 링크 <small>(선택)</small></b>' +
      '<div class="gm-vidrow"><input id="gmManual" data-f="manualUrl" type="url" value="' + esc(F.manualUrl) + '" maxlength="300" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://drive.google.com/file/d/…/view?usp=sharing" aria-label="설명서 PDF 링크"><button type="button" class="gm-btn sm blue" data-gm="mpaste">📋 드라이브 링크 붙여넣기</button><button type="button" class="gm-btn sm" data-gm="mpreview">↗ 미리 열기</button></div>' +
      '<small id="gmManualMsg" class="' + (p ? 'bad' : String(F.manualUrl || '').trim() ? 'good' : '') + '">' + esc(manualMsg(F)) + '</small>' +
      '<small class="gm-hint">드라이브에서 PDF 파일의 공유를 <b>「링크가 있는 모든 사용자」</b>로 바꾼 뒤 링크를 복사해 붙여넣어요.</small>' +
      '<label for="gmManualTitle">설명서 이름 <small>(40자까지 · 비워도 돼요)</small></label><input id="gmManualTitle" data-f="manualTitle" value="' + esc(F.manualTitle) + '" maxlength="40" autocomplete="off"></div>';
  }
  function readForm() {
    var F = M.form; if (!F) return;
    var get = function (id) { var e = $(id); return e ? e.value : null; };
    var t = get('#gmTitle'); if (t !== null) F.title = t; var d = get('#gmDesc'); if (d !== null) F.desc = d; var h = get('#gmHow'); if (h !== null) F.how = h; var s = get('#gmSrc'); if (s !== null) F.sources = s;
    var u = get('#gmUrl'); if (u !== null) F.url = u; var tg = get('#gmTags'); if (tg !== null) F.tags = tg; var au = get('#gmAuth'); if (au !== null) F.author = au;
    var mu = get('#gmManual'); if (mu !== null) F.manualUrl = mu; var mt = get('#gmManualTitle'); if (mt !== null) F.manualTitle = mt;
    var vu = get('#gmVideo'); if (vu !== null) F.videoUrl = vu; var vt = get('#gmVideoTitle'); if (vt !== null) F.videoTitle = vt; var vh = get('#gmVideoThumb'); if (vh !== null) F.videoThumb = vh;
  }
  function saveInfo() {
    if (M.busy) return; readForm();
    var F = M.form, x = cur(); if (!F || !x) return;
    var lim = M.limits || {}, probs = C.metaProblems({ title: F.title, desc: F.desc, how: F.kind === 'app' ? F.how : null, sources: F.kind === 'app' ? F.sources : null }, lim);
    if (F.kind === 'link') { var up = C.linkUrlProblem(F.url); if (up) probs.push(up); }
    { var vp = C.videoUrlProblem(F.videoUrl) || C.videoThumbProblem(F.videoThumb); if (vp) probs.push(vp); if (String(F.videoTitle || '').length > 40) probs.push('영상 이름은 40자까지예요.'); var mpb = C.manualUrlProblem(F.manualUrl); if (mpb) probs.push(mpb); if (String(F.manualTitle || '').length > 40) probs.push('설명서 이름은 40자까지예요.'); }
    if (!F.subjects.length) probs.push('교과를 하나 이상 골라 주세요.'); if (!F.grades.length) probs.push('학교급을 하나 이상 골라 주세요.');
    if (probs.length) { setMsg(probs[0], 'err'); return; }
    var tags = C.tagList(F.tags), body = { id: F.id };
    if (F.kind === 'app') body.meta = { title: F.title.trim(), desc: F.desc.trim(), how: F.how, sources: F.sources.trim(), subjects: F.subjects, grades: F.grades, level: F.level, tags: tags, authorShown: F.authorShown, videoUrl: F.videoUrl.trim(), videoTitle: F.videoTitle.trim(), videoThumb: F.videoThumb.trim(), manualUrl: F.manualUrl.trim(), manualTitle: F.manualTitle.trim() };
    else body.link = { title: F.title.trim(), desc: F.desc.trim(), author: F.author.trim(), subjects: F.subjects, grades: F.grades, level: F.level, tags: tags, url: F.url.trim(), videoUrl: F.videoUrl.trim(), videoTitle: F.videoTitle.trim(), videoThumb: F.videoThumb.trim(), manualUrl: F.manualUrl.trim(), manualTitle: F.manualTitle.trim() };
    if (F.thumb !== undefined) body.thumb = F.thumb;
    busy(true, '저장하는 중… (GitHub 에 올려요, 몇 초 걸려요)');
    req(F.kind === 'app' ? 'galleryManageEditMeta' : 'galleryManageEditLink', body).then(function (r) {
      busy(false); var id = F.id, vWas = (x.videoUrl || '') + '|' + (x.videoTitle || '') + '|' + (x.videoThumb || ''), vNow = F.videoUrl.trim() + '|' + F.videoTitle.trim() + '|' + F.videoThumb.trim(), mWas = (x.manualUrl || '') + '|' + (x.manualTitle || ''), mNow = F.manualUrl.trim() + '|' + F.manualTitle.trim(), vOld = (vWas !== vNow && !r.video) || (mWas !== mNow && !r.manual); // 옛 서버는 영상 칸을 모르고 그냥 지나가요
      if (vOld) { M.old = true; paintBanner(); }
      return load(true).then(function () { M.form = null; startEdit(id); M.form.touched = false; if (vOld) { setMsg('다른 글은 저장했지만 사용법 영상·설명서는 저장되지 않았어요. 서버 업데이트가 필요해요(DEPLOY.md 「에이랩 관리자 수정」).', 'err'); return; } setMsg('저장했어요.' + (r.changed && r.changed.length ? ' (바뀐 곳: ' + r.changed.map(fieldName).join(', ') + ')' : ' (바뀐 곳은 없었어요)') + ' 갤러리에는 잠시 뒤에 반영돼요.', 'ok'); });
    }, function (e) { busy(false); setMsg(explain(e), 'err'); if (e && e.code === 'action') { M.old = true; paintBanner(); } });
  }
  function fieldName(k) { return ({ title: '제목', desc: '설명', how: '사용법', sources: '출처', subjects: '교과', grades: '학교급', level: '수준', tags: '태그', author: '작성자', authorShown: '이름 표시', thumb: '대표 그림', url: '주소', videoUrl: '사용법 영상', videoTitle: '영상 이름', videoThumb: '영상 이미지', manualUrl: '설명서 PDF', manualTitle: '설명서 이름', subject: '교과', grade: '학교급', status: '상태' })[k] || k; }
  function busy(on, t) { M.busy = !!on; if (t) setMsg(t, ''); M.ov && M.ov.classList.toggle('gm-busy', !!on); var bs = M.ov ? M.ov.querySelectorAll('.gm-acts .gm-btn, [data-gm=codesave]') : []; for (var i = 0; i < bs.length; i++) bs[i].disabled = !!on; }

  /* ───── 코드 고치기 ───── */
  function linkCodeHtml(x) {
    var g = C.githubEditUrl(x.url);
    return '<div class="gm-linkcode"><div class="gm-big">ℹ️ 이 프로그램의 코드는 <b>다른 저장소</b>(' + esc(g ? g.repo : '바깥') + ')에 있어서, 이 화면에서는 고칠 수 없어요.</div><p>이 카드는 바깥 인터넷 페이지로 열려요. 코드를 고치려면 그 저장소의 GitHub 에서 직접 고쳐 주세요. 고친 뒤 잠시 기다리면(1~2분) 카드를 열 때 바뀐 내용이 보여요.</p>' +
      (g ? '<div class="gm-gh"><a class="gm-btn big green" href="' + esc(g.editUrl) + '" target="_blank" rel="noopener noreferrer">✏️ GitHub에서 고치기</a><a class="gm-btn big" href="' + esc(g.repoUrl) + '" target="_blank" rel="noopener noreferrer">저장소 보기</a></div><small class="gm-hint">열리는 파일: ' + esc(g.repo + '/' + g.path) + ' (다른 파일이면 저장소에서 골라 주세요. 기본 가지(branch)가 main 이 아니면 「저장소 보기」로 들어가세요.)</small>' : '<small class="gm-hint">이 주소로는 편집 주소를 만들 수 없어요. 「저장소 보기」 대신 GitHub 에서 저장소를 직접 찾아 주세요.</small>') +
      '<div class="gm-gh"><a class="gm-btn big blue" href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">▶ 열어서 확인하기</a></div></div>';
  }
  function codeHtml(x) {
    var K = M.code;
    if (!K || K.id !== x.id) return '<div class="gm-empty">코드를 불러오는 중…</div>';
    if (K.err) return '<div class="gm-codeerr">' + esc(K.err) + '</div><button type="button" class="gm-btn big blue" data-gm="codereload">다시 불러오기</button>';
    if (!K.loaded) return '<div class="gm-empty">코드를 불러오는 중…</div>';
    return '<div class="gm-code"><div class="gm-codebar"><span id="gmBytes"></span><span class="gm-sp"></span><button type="button" class="gm-btn sm" data-gm="codereset">↩ 불러온 그대로</button><button type="button" class="gm-btn sm" data-gm="codereload">↻ 다시 불러오기</button></div>' +
      '<textarea id="gmCode" class="gm-ta" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="프로그램 코드(HTML)">' + esc(K.text) + '</textarea>' +
      '<div id="gmChecks" class="gm-checks"></div>' +
      '<div class="gm-codeacts"><button type="button" class="gm-btn big blue" data-gm="codeprev">▶ 미리보기 실행</button><button type="button" class="gm-btn big green" data-gm="codesave" id="gmCodeSave">💾 코드 저장</button></div>' +
      '<div class="gm-hist"><b>🕘 이전 버전</b> <small>(고칠 때마다 apps/' + esc(x.id) + '/history/ 에 백업돼요 · 최근 30개)</small><div id="gmHist"></div></div></div>';
  }
  function openCode(id) {
    M.code = { id: id, loaded: false, err: '', text: '', orig: '', sha: '', hist: null, histBusy: false, rev: 0 };
    paintRight();
    req('galleryManageGetCode', { id: id }).then(function (j) {
      if (!M.code || M.code.id !== id) return;
      M.code.text = M.code.orig = C.base64ToText(j.html); M.code.sha = j.sha; M.code.loaded = true; paintRight(); loadHist();
    }, function (e) { if (M.code && M.code.id === id) { M.code.err = explain(e); paintRight(); } });
  }
  function loadHist() {
    var K = M.code; if (!K) return; K.histBusy = true; syncHist();
    req('galleryManageHistory', { id: K.id }).then(function (j) { if (M.code === K) { K.hist = j.items || []; K.histBusy = false; syncHist(); } }, function (e) { if (M.code === K) { K.hist = []; K.histBusy = false; K.histErr = explain(e); syncHist(); } });
  }
  function syncHist() {
    var el = $('#gmHist'), K = M.code; if (!el || !K) return;
    if (K.histBusy) { el.innerHTML = '<div class="gm-empty">불러오는 중…</div>'; return; }
    if (K.histErr) { el.innerHTML = '<div class="gm-empty">' + esc(K.histErr) + '</div>'; return; }
    if (!K.hist || !K.hist.length) { el.innerHTML = '<div class="gm-empty">아직 이전 버전이 없어요. 코드를 저장하면 그 전 모습이 여기에 남아요.</div>'; return; }
    el.innerHTML = K.hist.map(function (h) { var i = C.histInfo(h.name) || { at: h.at, ver: h.ver }; return '<div class="gm-hrow"><span><b>' + esc(i.at) + '</b> · 버전 ' + (+h.ver) + ' · ' + kb(h.bytes) + '</span><button type="button" class="gm-btn sm" data-gm="histprev" data-n="' + esc(h.name) + '">👁 미리보기</button><button type="button" class="gm-btn sm" data-gm="histload" data-n="' + esc(h.name) + '">편집칸에 넣기</button><button type="button" class="gm-btn sm red" data-gm="histrestore" data-n="' + esc(h.name) + '">↩ 이 버전으로 되돌리기</button></div>'; }).join('');
  }
  function syncCodeUi() {
    var K = M.code, x = cur(); if (!K || !K.loaded || !x) return;
    var rep = C.codeReview(K.text, M.rules || { limits: M.limits, checks: {}, items: [] }, x.sources || '');
    K.rep = rep;
    var by = $('#gmBytes'); if (by) by.innerHTML = '<b>' + kb(rep.bytes) + '</b> / 한도 ' + kb(rep.max) + (rep.tooBig ? ' <em class="bad">한도를 넘었어요</em>' : '') + (K.text !== K.orig ? ' · <em class="chg">고친 곳이 있어요(저장 전)</em>' : ' · 바뀐 곳 없음');
    var ck = $('#gmChecks');
    if (ck) {
      var rs = rep.out.results.slice().sort(function (a, b) { return (a.severity === 'block' ? 0 : 1) - (b.severity === 'block' ? 0 : 1); });
      ck.innerHTML = !M.rules ? '<div class="gm-cr in">점검 규칙을 아직 못 불러왔어요. 저장할 때 서버가 다시 점검해요.</div>' : !rs.length ? '<div class="gm-cr ok"><i>✓</i><span>자동 점검을 통과했어요</span></div>' : rs.map(function (r) { return '<div class="gm-cr ' + (r.severity === 'block' ? 'no' : 'wn') + '"><i>' + (r.severity === 'block' ? '✕' : '!') + '</i><span><b>' + esc(r.label) + '</b> — ' + (r.severity === 'block' ? '이대로는 저장할 수 없어요' : '주의') + '<small>' + esc(r.hint) + (r.hits.length ? ' · ' + r.hits.slice(0, 3).map(function (h) { return h.line + '번째 줄 「' + esc(h.excerpt) + '」'; }).join(' / ') : '') + (r.note ? ' · ' + esc(r.note) : '') + '</small></span></div>'; }).join('');
    }
    var sv = $('#gmCodeSave'); if (sv) { sv.disabled = M.busy || !rep.canSave || K.text === K.orig; sv.title = !rep.canSave ? '자동 점검에서 막히는 곳을 먼저 고쳐 주세요' : K.text === K.orig ? '바뀐 곳이 없어요' : ''; }
    syncHist();
  }
  function saveCode() {
    var K = M.code, x = cur(); if (!K || !K.loaded || !x || M.busy) return;
    syncCodeUi(); if (!K.rep.canSave || K.text === K.orig) return;
    if (!global.confirm('이 코드로 저장할까요?\n고치기 전 파일은 「이전 버전」에 백업돼요. 갤러리에는 잠시 뒤에 반영돼요.' + (K.rep.out.warns ? '\n(주의 ' + K.rep.out.warns + '건이 있어요)' : ''))) return;
    busy(true, '저장하는 중… (GitHub 에 올려요, 몇 초 걸려요)');
    req('galleryManageEditCode', { id: x.id, html: C.textToBase64(K.text), baseSha: K.sha }).then(function (r) {
      busy(false); K.orig = K.text; K.sha = r.sha; x.sha256 = r.sha; x.version = r.version; x.bytes = r.bytes; loadHist(); paintRight(); setMsg('저장했어요! 버전 ' + r.version + ' · 이전 파일은 백업했어요(' + (C.histInfo(r.backup) ? C.histInfo(r.backup).at : r.backup) + ').', 'ok');
    }, function (e) {
      busy(false);
      if (e && e.code === 'block' && e.data && e.data.checks) { setMsg('서버 점검에서 막혔어요: ' + e.data.checks.block.map(function (h) { return h.id; }).join(', '), 'err'); return; }
      setMsg(explain(e), 'err'); paintRight();
    });
  }
  function restore(name) {
    var K = M.code, x = cur(); if (!K || !x || M.busy) return;
    var i = C.histInfo(name);
    if (K.text !== K.orig && !global.confirm('편집 칸에 저장하지 않은 고침이 있어요. 되돌리면 사라져요. 계속할까요?')) return;
    if (!global.confirm((i ? i.at + ' 의 버전(' + i.ver + ')' : '이 버전') + '으로 되돌릴까요?\n지금 파일도 「이전 버전」에 백업돼요.')) return;
    busy(true, '되돌리는 중…');
    req('galleryManageRestore', { id: x.id, name: name }).then(function (r) {
      busy(false); return load(true).then(function () { openCode(x.id); setMsg('되돌렸어요. 새 버전 ' + r.version + ' 이 됐어요.', 'ok'); });
    }, function (e) { busy(false); setMsg(e && e.code === 'block' ? '지금 주의사항으로는 막히는 코드라서 되돌릴 수 없어요.' : explain(e), 'err'); });
  }
  function previewHtml(html, title) {
    var ov = $('.gm-prevov'); if (ov) ov.remove();
    ov = document.createElement('div'); ov.className = 'gm-prevov';
    ov.innerHTML = '<div class="gm-prevbar"><b>' + esc(title || '미리보기') + '</b><i>격리됨 sandbox · 학교 정보 접근 없음 · 바깥 연결 없음</i><span class="gm-sp"></span><button type="button" class="gm-btn sm" data-gm="prevrestart">처음부터 다시</button><button type="button" class="gm-btn sm blue" data-gm="prevclose">✕ 닫기</button></div><div class="gm-prevfr"></div>';
    M.ov.appendChild(ov); ov._html = html; startPrev(ov);
  }
  function startPrev(ov) { var box = ov.querySelector('.gm-prevfr'); box.innerHTML = ''; var f = C.makeFrame(ov._html, '코드 미리보기'); f.className = 'gm-fr'; box.appendChild(f); }
  function closePrev() { var ov = $('.gm-prevov'); if (ov) ov.remove(); }

  /* ───── 숨기기·삭제 ───── */
  function toggle(id, hide) {
    var x = find(id); if (!x || M.busy) return;
    busy(true, hide ? '숨기는 중…' : '나타내는 중…');
    var p;
    if (M.old) { if (x.kind === 'link') { busy(false); setMsg('바깥 카드는 서버 업데이트가 필요해요.', 'err'); return; } p = req('galleryHide', { id: id, hide: hide }); }
    else p = req('galleryManageHide', { id: id, hide: hide });
    return p.then(function () { busy(false); return load(true).then(function () { paint(); setMsg(hide ? '숨겼어요. 선생님 화면에는 안 보이고, 여기에는 흐리게 남아 있어요.' : '다시 나타냈어요.', 'ok'); notify(id, hide); }); }, function (e) {
      busy(false); if (e && e.code === 'action') { M.old = true; paintBanner(); } setMsg(explain(e), 'err'); paint();
    });
  }
  function notify(id, hide) { try { global.dispatchEvent(new CustomEvent('jm-gallery-manage-changed', { detail: { id: id, hidden: !!hide } })); } catch (e) {} }
  function del(id) {
    var x = find(id); if (!x || M.busy) return;
    if (!global.confirm('「' + x.title + '」를 삭제할까요?\n' + (x.kind === 'app' ? '프로그램 파일·그림·이전 버전 백업이 저장소에서 지워지고 갤러리에서도 없어져요.' : '이 카드가 목록에서 지워져요(바깥 페이지 자체는 그대로예요).') + '\n(GitHub 기록에는 남아 있어요. 잠깐 숨기는 것이면 「숨기기」를 쓰세요.)')) return;
    busy(true, '삭제하는 중…');
    var p = M.old ? (x.kind === 'app' ? req('galleryDelete', { id: id }) : Promise.reject(Object.assign(new Error('바깥 카드 삭제는 서버 업데이트가 필요해요.'), { code: 'action' }))) : req('galleryManageDelete', { id: id });
    p.then(function () { busy(false); M.sel = ''; M.edit = false; M.form = null; M.code = null; return load(false).then(function () { paint(); setMsg('삭제했어요.', 'ok'); notify(id, true); }); }, function (e) { busy(false); setMsg(explain(e), 'err'); });
  }

  /* ───── 이벤트 ───── */
  function pasteVideo() {
    var vi = $('#gmVideo'); if (!vi) return;
    function put(t) { vi.value = String(t || '').trim(); if (M.form) M.form.touched = true; vi.dispatchEvent(new Event('input', { bubbles: true })); vi.focus(); }
    var cb = global.navigator && navigator.clipboard;
    if (!cb || !cb.readText) { vi.focus(); setMsg('이 칸을 누르고 붙여넣기(길게 누르기 → 붙여넣기)를 해 주세요.', ''); return; }
    cb.readText().then(function (t) { if (!String(t || '').trim()) { setMsg('복사해 둔 링크가 없어요. 드라이브에서 「링크 복사」를 먼저 해 주세요.', 'err'); return; } put(t); setMsg(C.videoUrlProblem(t) || '붙여넣었어요. [↗ 미리 열기]로 확인한 뒤 [💾 저장]을 눌러요.', C.videoUrlProblem(t) ? 'err' : 'ok'); }, function () { vi.focus(); setMsg('붙여넣기를 허용하지 않았어요. 이 칸을 누르고 직접 붙여넣어 주세요.', ''); });
  }
  function pasteManual() {
    var mi = $('#gmManual'); if (!mi) return;
    function put(t) { mi.value = String(t || '').trim(); if (M.form) M.form.touched = true; mi.dispatchEvent(new Event('input', { bubbles: true })); mi.focus(); }
    var cb = global.navigator && navigator.clipboard;
    if (!cb || !cb.readText) { mi.focus(); setMsg('이 칸을 누르고 붙여넣기(길게 누르기 → 붙여넣기)를 해 주세요.', ''); return; }
    cb.readText().then(function (t) { if (!String(t || '').trim()) { setMsg('복사해 둔 링크가 없어요. 드라이브에서 「링크 복사」를 먼저 해 주세요.', 'err'); return; } put(t); setMsg(C.manualUrlProblem(t) || '붙여넣었어요. [↗ 미리 열기]로 확인한 뒤 [💾 저장]을 눌러요.', C.manualUrlProblem(t) ? 'err' : 'ok'); }, function () { mi.focus(); setMsg('붙여넣기를 허용하지 않았어요. 이 칸을 누르고 직접 붙여넣어 주세요.', ''); });
  }
  function onClick(e) {
    var t = e.target.closest && e.target.closest('[data-gm]'); if (!t || !M.ov.contains(t) || t.disabled) return;
    var a = t.getAttribute('data-gm'), F = M.form;
    switch (a) {
      case 'vpaste': pasteVideo(); break;
      case 'mpaste': pasteManual(); break;
      case 'mpreview': { var mi2 = $('#gmManual'), mu2 = mi2 ? mi2.value.trim() : '', mpb2 = C.manualUrlProblem(mu2); if (!mu2) { setMsg('먼저 설명서 링크를 붙여넣어 주세요.', 'err'); break; } if (mpb2) { setMsg(mpb2, 'err'); break; } var mw = null; try { mw = global.open(C.manualPreviewUrl(mu2), '_blank'); if (mw) mw.opener = null; } catch (er2) {} if (!mw) setMsg('새 창이 막혔어요. 브라우저의 팝업 허용을 확인해 주세요.', 'err'); else setMsg('새 창에서 설명서가 열려요. 안 보이면 드라이브 공유를 「링크가 있는 모든 사용자」로 바꿔 주세요.', ''); break; }
      case 'vpreview': { var vi = $('#gmVideo'), vu2 = vi ? vi.value.trim() : '', vpb = C.videoUrlProblem(vu2); if (!vu2) { setMsg('먼저 영상 링크를 붙여넣어 주세요.', 'err'); break; } if (vpb) { setMsg(vpb, 'err'); break; } var vw = null; try { vw = global.open(C.cleanVideoUrl(vu2), '_blank'); if (vw) vw.opener = null; } catch (er) {} if (!vw) setMsg('새 창이 막혔어요. 브라우저의 팝업 허용을 확인해 주세요.', 'err'); else setMsg('새 창에서 영상이 열려요. 안 보이면 드라이브 공유를 「링크가 있는 모든 사용자」로 바꿔 주세요.', ''); break; }
      case 'close': close(); break;
      case 'back': back(); break;
      case 'reload': if (!dirty() || global.confirm('저장하지 않은 고침이 있어요. 새로 불러오면 사라져요. 계속할까요?')) { M.form = null; M.code = null; load(true).then(function () { if (M.edit && cur()) startEdit(M.sel); }); } break;
      case 'filter': M.filter = t.getAttribute('data-v'); paintList(); break;
      case 'edit': startEdit(t.getAttribute('data-id')); break;
      case 'toggle': toggle(t.getAttribute('data-id'), t.getAttribute('data-hide') === '1'); break;
      case 'del': del(t.getAttribute('data-id')); break;
      case 'tab': var tb = t.getAttribute('data-t'); if (tb === M.tab) break; if (M.tab === 'info') readForm(); M.tab = tb; setMsg(''); if (tb === 'code' && cur() && cur().kind === 'app' && !cur().ulink && (!M.code || M.code.id !== M.sel)) openCode(M.sel); else paintRight(); break;
      case 'chip': readForm(); var key = t.getAttribute('data-key'), v = t.getAttribute('data-v'), arr = F[key], ix = arr.indexOf(v), mx = key === 'subjects' ? 3 : 4;
        if (key === 'grades') F.grades = C.toggleStage(arr, v); // 건드리지 않은 학교급의 옛 글자(초1~2 등)는 그대로 남아요
        else if (ix >= 0) arr.splice(ix, 1); else {
          if (key === 'subjects' && arr.length && /^biz_/.test(v) !== /^biz_/.test(arr[0])) arr.length = 0; // 한 작품은 수업이거나 업무예요
          if (arr.length < mx) arr.push(v);
        }
        F.touched = true; paintRight(); break;
      case 'author': readForm(); F.authorShown = !F.authorShown; F.touched = true; paintRight(); break;
      case 'preset': readForm(); F.thumb = { kind: 'preset', key: t.getAttribute('data-k') }; F.thumbMsg = ''; F.touched = true; paintRight(); break;
      case 'thumbnone': readForm(); F.thumb = null; F.thumbMsg = '그림을 없애면 교과 그림으로 대신 보여 줘요.'; F.touched = true; paintRight(); break;
      case 'thumbkeep': readForm(); F.thumb = undefined; F.thumbMsg = ''; paintRight(); break;
      case 'saveinfo': saveInfo(); break;
      case 'codereset': if (M.code && (M.code.text === M.code.orig || global.confirm('고친 곳이 모두 사라져요. 불러온 그대로 되돌릴까요?'))) { M.code.text = M.code.orig; paintRight(); } break;
      case 'codereload': if (!M.code || M.code.text === M.code.orig || global.confirm('고친 곳이 사라져요. 저장소에서 다시 불러올까요?')) openCode(M.sel); break;
      case 'codesave': saveCode(); break;
      case 'codeprev': if (M.code) previewHtml(M.code.text, '내가 고친 코드 미리보기'); break;
      case 'histprev': getHist(t.getAttribute('data-n'), function (txt, n) { previewHtml(txt, '이전 버전 미리보기 · ' + ((C.histInfo(n) || {}).at || n)); }); break;
      case 'histload': getHist(t.getAttribute('data-n'), function (txt) { if (M.code.text !== M.code.orig && !global.confirm('편집 칸의 고친 곳이 사라져요. 계속할까요?')) return; M.code.text = txt; paintRight(); setMsg('이전 버전을 편집 칸에 넣었어요. 「코드 저장」을 눌러야 적용돼요.', ''); }); break;
      case 'histrestore': restore(t.getAttribute('data-n')); break;
      case 'prevclose': closePrev(); break;
      case 'prevrestart': var ov = $('.gm-prevov'); if (ov) startPrev(ov); break;
    }
  }
  function getHist(name, cb) {
    var K = M.code; if (!K) return; setMsg('이전 버전을 불러오는 중…');
    req('galleryManageGetCode', { id: K.id, hist: name }).then(function (j) { setMsg(''); cb(C.base64ToText(j.html), name); }, function (e) { setMsg(explain(e), 'err'); });
  }
  var codeT = 0;
  function onInput(e) {
    var t = e.target;
    if (t.id === 'gmQ') { M.q = t.value; paintList(); return; }
    if (t.id === 'gmCode' && M.code) { M.code.text = t.value; clearTimeout(codeT); codeT = setTimeout(syncCodeUi, 250); return; }
    if (t.getAttribute && t.getAttribute('data-f') && M.form) {
      M.form.touched = true;
      if (t.id === 'gmVideo' || t.id === 'gmVideoThumb') { var vf = { videoUrl: $('#gmVideo') ? $('#gmVideo').value : '', videoThumb: $('#gmVideoThumb') ? $('#gmVideoThumb').value : '' }, vm = $('#gmVideoMsg'), tm = $('#gmVideoThumbMsg'); if (vm) { var vpp = C.videoUrlProblem(vf.videoUrl); vm.textContent = videoMsg(vf); vm.className = vpp ? 'bad' : vf.videoUrl.trim() ? 'good' : ''; } if (tm) { var tpp = C.videoThumbProblem(vf.videoThumb); tm.textContent = tpp; tm.className = tpp ? 'bad' : ''; } }
      if (t.id === 'gmManual') { var mf = { manualUrl: t.value }, mm = $('#gmManualMsg'); if (mm) { var mpp = C.manualUrlProblem(mf.manualUrl); mm.textContent = manualMsg(mf); mm.className = mpp ? 'bad' : mf.manualUrl.trim() ? 'good' : ''; } }
      if (t.id === 'gmUrl') { var p = C.linkUrlProblem(t.value), m = $('#gmUrlMsg'); if (m) { m.textContent = p || '✓ 쓸 수 있는 주소예요'; m.className = p ? 'bad' : 'good'; } }
    }
  }
  function onChange(e) {
    var t = e.target;
    if (t.id === 'gmThumbFile' && t.files && t.files[0] && M.form) {
      readForm(); var F = M.form; F.thumbMsg = '그림을 줄이는 중…'; paintRight();
      C.recompress(t.files[0], { maxBytes: +M.limits.maxThumbBytes || 150000 }).then(function (d) { F.thumb = { kind: 'image', data: d }; F.thumbMsg = '새 그림을 골랐어요(' + kb(C.dataBytes(d)) + '). 「저장」을 눌러야 적용돼요.'; F.touched = true; paintRight(); }, function (er) { F.thumbMsg = '그림을 쓸 수 없어요: ' + (er && er.message || ''); paintRight(); });
    }
  }
  // 코드 편집 칸에서 Tab 키는 들여쓰기(칸 이동 대신)
  document.addEventListener('keydown', function (e) {
    var t = e.target; if (!t || t.id !== 'gmCode' || e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.altKey) return;
    e.preventDefault(); var s = t.selectionStart, en = t.selectionEnd; t.value = t.value.slice(0, s) + '  ' + t.value.slice(en); t.selectionStart = t.selectionEnd = s + 2; t.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);

  /* ───── 카드 상세용 작은 띠(gallery.js 가 관리자일 때만 붙여요) ───── */
  function detailBar(a) {
    if (!(A() && A().on())) return '';
    var hid = !!M.hidden[a.id];
    return '<div class="gm-dbar" role="group" aria-label="관리자 전용"><span class="gm-dtag">🔧 관리자</span><button type="button" class="gm-btn big blue" data-act="gmEdit" data-id="' + esc(a.id) + '">✏️ 수정</button><button type="button" class="gm-btn big" data-act="gmHide" data-id="' + esc(a.id) + '">🙈 숨기기</button></div>' + (hid ? '' : '');
  }
  function quickHide(id, hide) { // 갤러리 카드 상세에서 바로 숨기기(관리자) → Promise
    var a = A(); if (!a || !a.on()) return Promise.reject(new Error('관리자만 할 수 있어요.'));
    var old = M.old;
    return req('galleryManageHide', { id: id, hide: hide }).catch(function (e) { if (e && e.code === 'action') return req('galleryHide', { id: id, hide: hide }); throw e; }).then(function (r) { M.hidden[id] = hide ? 1 : 0; if (!hide) delete M.hidden[id]; notify(id, hide); return r; });
  }

  global.JMGalleryManage = { open: open, close: close, detailBar: detailBar, quickHide: quickHide, explain: explain, isOpen: function () { return M.shown; }, _state: M };
  try { global.dispatchEvent(new CustomEvent('jm-gallery-manage-ready')); } catch (e) {}
})(window);
