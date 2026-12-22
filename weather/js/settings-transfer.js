/*
 * settings-transfer.js — 「이 교실 설정 옮기기」: 이 기기의 상황판 설정을 파일로 내보내기 · 가져오기 · 처음 상태로 (설정 메뉴 맨 아래)
 * ------------------------------------------------------------------------------------------------------------
 * 왜: 반·과정, 소리, 하루 열기 구성, 하단 바 칸, 우리 반 별칭 같은 설정은 이 기기(브라우저 localStorage)에만 있어서
 *     전자칠판을 바꾸거나 브라우저를 초기화하면 사라져요. 파일 하나로 옮길 수 있게 해요. (QR 은 용량이 넘어 만들지 않아요.)
 *
 * ── 무엇을 담나: 「허용 목록(앞말)」에 드는 열쇠 가운데 아래 「제외 목록」에 걸리지 않는 것만 ──
 *   허용 앞말(ALLOW): 상황판이 쓰는 이름만. 같은 주소(viceom81.github.io)의 다른 앱 열쇠는 앞말이 달라 처음부터 안 들어와요.
 *   제외 ① 다른 앱·다른 학교 칸(other)      : 손대지 않아요(내보내기·가져오기·지우기 모두 안 함)
 *        급식 학습지 jm.level.tray · 달력 앱 jm-weather.cal.* · 시간표 앱 jm-weather.tt.activity / tt.sched.* · 다른 학교 보관함 jm.sch.*
 *   제외 ② 열쇠·번호(secret)                : 절대 담지 않고, 가져오지도 지우지도 않아요
 *        관리자 로그인 열쇠 notices.atk · atkAt · atkExp · 교사용 번호 tpin · 관리 번호 해시 admin.localPin · 로그인 유지 adm.until ·
 *        선생님 기기 표시 adminmode · 소식 보기 방식 notices.mode(교사용) · 서버 주소 notices.api · 메시지함 열쇠 msg.tok · 에이랩 열쇠 ·
 *        외부 인증키 kmaKey · airKey · tt.neisKey · 그 밖에 이름 끝이 atk…/tok/token/pin/pw/pass…/secret/auth/api/…Key 인 것
 *   제외 ③ 기기 식별·통계(device)           : 통계·오류·방문자·원격 제어용 기기 난수(…​.dev), 사용 기록 usage.v1, 반별 통계 cstat.v1, 방문 visit.*
 *   제외 ④ 폭주 방지 카운터(throttle)       : ctl.done · ctl.last · devnote.* · msg.lastAt · …​.thr
 *   제외 ⑤ 캐시(cache)                      : 날씨·소식·시간표 응답 보관값(cache · notices.cache · news.v1 · tt.week.* · tt.classlist · wxcheck.v1 · vidLen:* · mockmsg.db …)
 *   제외 ⑥ 오늘만 쓰는 상태(transient)      : 쉬는 시간·점심·동요 「끝남」 표시, 오늘 알림 칩, 오늘 결석 표시 등
 *   → ①②③④ 는 「처음 상태로」에서도 그대로 둬요. ⑤⑥ 은 담지 않지만 「처음 상태로」에서는 함께 지워요(설정과 짝이 맞게).
 *   큰 파일(쉬는 시간 동요 영상 등 IndexedDB)은 담기지 않아요.
 *
 * 학교 분리: 파일에 학교 id 를 적고, 다른 학교 파일은 거절해요. 배봉초 등은 학교별 앞말 보관함(js/school.js)을 그대로 써서 정문 칸과 섞이지 않아요.
 * 잠금: 선생님 기기가 아니면(html.jm-gate-lock) 줄을 꾹(0.7초) 눌러 「선생님이세요?」를 거쳐야 열리고, 「처음 상태로」는 선생님 기기에서만 보여요.
 * API: JMSettingsTransfer.open() · .core(순수 함수: classify · collect · build · parse · apply · reset — node 시험 weather/test/transfer)
 */
(function (root) {
  'use strict';

  /* ───────── 허용 목록(앞말) ───────── */
  var ALLOW = ['jm-weather.', 'jm.level.', 'jm.hangul.', 'jm.thermodiff.', 'jm.wind.', 'jm.fx', 'jm-fx',
    'jm-worksheet.opts', 'jm-outfit-sheets.opts', 'jm-wind-sheets.opts', 'jm-hangul-sheets.opts', 'jm-gallery.name', 'jm-gallery.seen'];

  /* ───────── 제외 목록 ───────── */
  // ① 다른 앱·다른 학교 칸
  var OTHER = [/^jm\.sch\./, /^jm\.level\.tray$/, /^jm-weather\.cal\./, /^jm-weather\.tt\.activity$/, /^jm-weather\.tt\.sched\./];
  // ② 열쇠·번호: 이름으로 콕 집은 것 + 이름 끝 낱말로 걸러내는 것(앞으로 새 열쇠가 생겨도 새지 않게)
  var SECRET = [/^jm-weather\.notices\.(atk|atkAt|atkExp|tpin|api|mode)$/, /^jm-weather\.tpin$/, /^jm-weather\.admin\./, /^jm-weather\.adm\./, /^jm-weather\.adminmode$/,
    /^jm-weather\.msg\.tok$/, /^jm-weather\.(kmaKey|airKey)$/, /^jm-weather\.tt\.neisKey$/];
  var SECRET_TAIL = /^(atk\w*|tok|token|t?pin|localpin|pw|pass\w*|secret|auth|api|\w*key)$/i;
  // ③ 기기 식별·통계
  var DEVICE = [/\.dev$/, /^jm-weather\.usage\.v1$/, /^jm-weather\.cstat\.v1$/, /^jm-weather\.visit\./, /^jm-weather\.statsync/];
  // ④ 폭주 방지 카운터
  var THROTTLE = [/^jm-weather\.ctl\.(done|last)$/, /^jm-weather\.devnote\./, /^jm-weather\.msg\.(lastAt|seenOut|noteRead|autoSynced)$/, /\.thr$/];
  // ⑤ 캐시(서버 응답 보관값)
  var CACHE = [/^jm-weather\.cache$/, /^jm-weather\.notices\.cache$/, /^jm-weather\.news\.v1$/, /^jm-weather\.tt\.week\./, /^jm-weather\.tt\.classlist$/,
    /^jm-weather\.wxcheck\.v1$/, /^jm-weather\.vidLen:/, /^jm-weather\.mockmsg\.db$/, /(^|[.\-])(cache|linkcache|linklog)$/];
  // ⑥ 오늘만 쓰는 상태
  var TRANSIENT = [/\.done$/, /\.state$/, /^jm-weather\.dayopen\.chip$/, /^jm-weather\.mobhint\./, /^jm-weather\.tt\.nudgeSkipped$/, /^jm-weather\.flag\.(off|day|away)$/];

  var KIND = 'jm-board-settings', VER = 1, MAX_VAL = 300 * 1024, MAX_FILE = 3 * 1024 * 1024, MAX_KEYS = 600, MAX_KEY_LEN = 120;

  function hit(list, k) { for (var i = 0; i < list.length; i++) if (list[i].test(k)) return true; return false; }
  function allowed(k) { for (var i = 0; i < ALLOW.length; i++) if (k.indexOf(ALLOW[i]) === 0) return true; return false; }
  function tail(k) { var p = String(k).split(/[.\-_:]/); return p[p.length - 1] || ''; }

  var Core = {
    KIND: KIND, VER: VER, ALLOW: ALLOW,
    /** 열쇠 하나의 갈래: 'other'(손대지 않음) · 'secret' · 'device' · 'throttle' · 'cache' · 'transient' · 'setting'(옮기는 것) */
    classify: function (k) {
      k = String(k == null ? '' : k);
      if (!k || k.length > MAX_KEY_LEN || !allowed(k) || hit(OTHER, k)) return 'other';
      if (hit(SECRET, k) || SECRET_TAIL.test(tail(k))) return 'secret';
      if (hit(DEVICE, k)) return 'device';
      if (hit(THROTTLE, k)) return 'throttle';
      if (hit(CACHE, k)) return 'cache';
      if (hit(TRANSIENT, k)) return 'transient';
      return 'setting';
    },
    keysOf: function (st) { var out = []; try { for (var i = 0; i < st.length; i++) { var k = st.key(i); if (k != null) out.push(String(k)); } } catch (e) {} return out; },
    /** 이 보관함에서 옮길 설정만 모아요 → { items:{열쇠:값}, count, skippedBig:[열쇠] } */
    collect: function (st) {
      var items = {}, big = [], n = 0;
      Core.keysOf(st).sort().forEach(function (k) {
        if (Core.classify(k) !== 'setting') return;
        var v = null; try { v = st.getItem(k); } catch (e) { v = null; }
        if (typeof v !== 'string') return;
        if (v.length > MAX_VAL) { big.push(k); return; }
        items[k] = v; n++;
      });
      return { items: items, count: n, skippedBig: big };
    },
    /** 반 이름(요약용): 담임 「초6-2」 · 없으면 '' */
    classLabelOf: function (items) {
      try {
        var j = JSON.parse((items && items['jm-weather.tt.class']) || 'null'), P = { '초등': '초', '중학': '중', '고등': '고', '전공과': '전공' };
        if (j && j.course && +j.grade > 0 && +j.classNo > 0) return (P[j.course] != null ? P[j.course] : String(j.course)) + (+j.grade) + '-' + (+j.classNo);
      } catch (e) {}
      return '';
    },
    /** 내보낼 파일 내용(문자열) */
    build: function (st, meta) {
      meta = meta || {};
      var c = Core.collect(st);
      return JSON.stringify({ app: KIND, v: VER, school: String(meta.school || ''), schoolName: String(meta.schoolName || ''), appV: String(meta.appV || ''),
        at: meta.at || new Date().toISOString(), cls: Core.classLabelOf(c.items), count: c.count,
        note: '이 파일에는 우리 반 별칭 같은 교실 설정이 들어 있어요. 다른 사람에게 보내지 마세요.', items: c.items }, null, 1);
    },
    /** 파일 읽기·검사 → { ok, why?, message?, school, schoolName, at, cls, count, items, dropped } (items 에는 「설정」 갈래만 남겨요) */
    parse: function (text, mySchool) {
      var bad = function (why, message) { return { ok: false, why: why, message: message }; };
      if (typeof text !== 'string' || !text) return bad('empty', '파일이 비어 있어요.');
      if (text.length > MAX_FILE) return bad('big', '파일이 너무 커요. 상황판 설정 파일이 맞는지 확인해 주세요.');
      var j = null; try { j = JSON.parse(text); } catch (e) { return bad('json', '상황판 설정 파일이 아니에요.'); }
      if (!j || typeof j !== 'object' || j.app !== KIND || !j.items || typeof j.items !== 'object' || Array.isArray(j.items)) return bad('kind', '상황판 설정 파일이 아니에요.');
      if (+j.v !== VER) return bad('ver', '이 파일은 지금 상황판과 판이 달라 가져올 수 없어요.');
      if (!j.school || String(j.school) !== String(mySchool || '')) return bad('school', '다른 학교의 설정 파일이에요' + (j.schoolName ? '(' + String(j.schoolName).slice(0, 20) + ')' : '') + '. 이 학교 상황판에는 가져올 수 없어요.');
      var items = {}, n = 0, dropped = 0, ks = Object.keys(j.items);
      if (ks.length > MAX_KEYS) return bad('many', '파일에 항목이 너무 많아요.');
      ks.forEach(function (k) {
        var v = j.items[k];
        if (typeof v !== 'string' || v.length > MAX_VAL || Core.classify(k) !== 'setting') { dropped++; return; }
        items[k] = v; n++;
      });
      if (!n) return bad('none', '파일에 가져올 설정이 없어요.');
      return { ok: true, school: String(j.school), schoolName: String(j.schoolName || ''), at: String(j.at || ''), cls: Core.classLabelOf(items), count: n, items: items, dropped: dropped };
    },
    /** 덮어쓰기: 지금 설정을 지우고 파일의 설정을 넣어요. 쓰다가 실패하면 원래대로 되돌려요 → { ok, written, removed } */
    apply: function (st, items) {
      var before = Core.collect(st).items, written = 0, removed = 0, k;
      try {
        for (k in before) if (Object.prototype.hasOwnProperty.call(before, k) && !Object.prototype.hasOwnProperty.call(items, k)) { st.removeItem(k); removed++; }
        for (k in items) if (Object.prototype.hasOwnProperty.call(items, k) && Core.classify(k) === 'setting') { st.setItem(k, items[k]); written++; }
        Core.clearVolatile(st);
        return { ok: true, written: written, removed: removed };
      } catch (e) {
        try { Core.collect(st).items && Object.keys(Core.collect(st).items).forEach(function (x) { st.removeItem(x); }); for (k in before) if (Object.prototype.hasOwnProperty.call(before, k)) st.setItem(k, before[k]); } catch (e2) {}
        return { ok: false, written: 0, removed: 0 };
      }
    },
    /** 캐시·오늘만 쓰는 상태 지우기(설정이 바뀌면 옛 반의 보관값이 남지 않게) */
    clearVolatile: function (st) {
      var n = 0; Core.keysOf(st).forEach(function (k) { var c = Core.classify(k); if (c === 'cache' || c === 'transient') { try { st.removeItem(k); n++; } catch (e) {} } }); return n;
    },
    /** 처음 상태로: 설정 + 캐시·오늘 상태만 지워요(열쇠·기기 식별·카운터·다른 앱 칸은 그대로) → 지운 개수 */
    reset: function (st) {
      var n = 0; Core.keysOf(st).forEach(function (k) { var c = Core.classify(k); if (c === 'setting' || c === 'cache' || c === 'transient') { try { st.removeItem(k); n++; } catch (e) {} } }); return n;
    },
    fileName: function (short, d) {
      d = d || new Date(); var p = function (n) { return (n < 10 ? '0' : '') + n; };
      return String(short || '').replace(/[\\\/:*?"<>|\s]/g, '') + '상황판-설정-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '.json';
    }
  };

  if (typeof module === 'object' && module.exports) module.exports = Core;
  var W = root && root.document ? root : null;
  if (!W) return;

  /* ───────── 화면 ───────── */
  var doc = W.document, ov = null, lastFocus = null, HOLD = 700;
  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function store() { try { return W.localStorage; } catch (e) { return null; } }
  function school() { var S = W.JMSchool || {}, p = S.profile || {}; return { id: S.id || 'jeongmun', name: p.name || '', short: p.short || (S.id ? '' : '정문') }; }
  function gateOk() { try { return !W.JMAdminGate || W.JMAdminGate.allowed(); } catch (e) { return true; } }
  function tourOn() { try { return !!(W.JMTour && W.JMTour.on); } catch (e) { return false; } }
  function usage(tag) { try { doc.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'btn', detail: 'transfer_' + tag } })); } catch (e) {} }
  function whenText(iso) { var d = new Date(iso); if (!isFinite(d.getTime())) return ''; return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }

  function close() {
    if (ov) { ov.remove(); ov = null; }
    doc.removeEventListener('keydown', onKey, true);
    try { if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); } catch (e) {}
  }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } }
  function frame(html, label) {
    if (!ov) {
      ov = doc.createElement('div'); ov.className = 'st-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
      ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
      ($('ui') || doc.body).appendChild(ov);
      doc.addEventListener('keydown', onKey, true);
    }
    ov.setAttribute('aria-label', label || '이 교실 설정 옮기기');
    ov.innerHTML = '<div class="st-box">' + html + '</div>';
    return ov.firstChild;
  }
  function focusOn(el) { try { if (el) el.focus({ preventScroll: true }); } catch (e) {} }

  // 첫 화면: 내보내기 · 가져오기 · (선생님 기기만) 처음 상태로
  function home(msg) {
    var st = store(), c = st ? Core.collect(st) : { count: 0, items: {} }, cls = Core.classLabelOf(c.items), canReset = gateOk();
    var box = frame(
      '<b class="st-title">이 교실 설정 옮기기</b>' +
      '<p class="st-lead">칠판을 바꾸거나 브라우저를 새로 깔 때, 이 교실의 설정(반·소리·하루 열기·바 칸 등)을 파일 하나로 옮겨요.</p>' +
      '<p class="st-now">지금 이 기기: <b>' + esc(cls || '반을 아직 안 정했어요') + '</b> · 설정 ' + c.count + '개</p>' +
      (msg ? '<p class="st-msg" role="status">' + esc(msg) + '</p>' : '') +
      '<div class="st-acts">' +
        '<button type="button" class="st-act" data-st="export"><i aria-hidden="true">⬇</i><span><b>내보내기</b><small>설정을 파일로 내려받아요</small></span></button>' +
        '<button type="button" class="st-act" data-st="import"><i aria-hidden="true">⬆</i><span><b>가져오기</b><small>내려받아 둔 파일로 바꿔요</small></span></button>' +
        (canReset ? '<button type="button" class="st-act st-reset" data-st="reset"><i aria-hidden="true">↺</i><span><b>처음 상태로</b><small>이 기기의 상황판 설정만 지워요</small></span></button>' : '') +
      '</div>' +
      '<p class="st-warn">내보낸 파일에는 <b>우리 반 별칭</b>이 들어 있어요. 다른 사람에게 보내지 마세요.</p>' +
      '<p class="st-fine">비밀번호·로그인 정보는 담기지 않아요. 동요 영상 같은 큰 파일도 담기지 않아요.' + (canReset ? '' : ' 「처음 상태로」는 선생님 기기에서만 보여요.') + '</p>' +
      '<input type="file" class="st-file" accept=".json,application/json" hidden>' +
      '<div class="st-btns"><button type="button" class="st-close" data-st="close">닫기</button></div>', '이 교실 설정 옮기기');
    var file = box.querySelector('.st-file');
    file.addEventListener('change', function () { var f = file.files && file.files[0]; if (f) readFile(f); });
    box.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-st]'); if (!b) return;
      var a = b.getAttribute('data-st');
      if (a === 'close') close();
      else if (a === 'export') doExport();
      else if (a === 'import') { file.value = ''; file.click(); }
      else if (a === 'reset') reset1();
    });
    focusOn(box.querySelector('.st-close'));
  }

  function doExport() {
    var st = store(), sc = school();
    if (!st) { home('이 브라우저에서는 설정을 읽을 수 없어요.'); return; }
    try {
      var text = Core.build(st, { school: sc.id, schoolName: sc.name, appV: W.APP_V || '' });
      var name = Core.fileName(sc.short || sc.name, new Date());
      var a = doc.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.href = url; a.download = name; a.style.display = 'none'; doc.body.appendChild(a); a.click();
      setTimeout(function () { try { a.remove(); URL.revokeObjectURL(url); } catch (e) {} }, 4000);
      W.__jmTransferLast = { name: name, text: text };   // 화면 시험용(내려받은 내용 확인)
      usage('export');
      home('「' + name + '」 파일로 내려받았어요. 다른 사람에게 보내지 말고, 옮길 칠판에서 「가져오기」로 고르세요.');
    } catch (e) { home('파일을 만들지 못했어요. 잠시 뒤 다시 해 주세요.'); }
  }

  function readFile(f) {
    if (f.size > MAX_FILE) { home('파일이 너무 커요. 상황판 설정 파일이 맞는지 확인해 주세요.'); return; }
    var r = new FileReader();
    r.onerror = function () { home('파일을 읽지 못했어요.'); };
    r.onload = function () { confirmImport(String(r.result || ''), f.name); };
    r.readAsText(f);
  }
  function confirmImport(text, fname) {
    var st = store(), sc = school(), p = Core.parse(text, sc.id);
    if (!p.ok) { usage('import_' + p.why); home(p.message); return; }
    var cur = st ? Core.collect(st) : { count: 0, items: {} }, curCls = Core.classLabelOf(cur.items);
    var box = frame(
      '<b class="st-title">이 파일로 바꿀까요?</b>' +
      '<table class="st-sum"><tbody>' +
        '<tr><th>파일의 반</th><td><b>' + esc(p.cls || '반 정보 없음') + '</b></td></tr>' +
        '<tr><th>설정 수</th><td>' + p.count + '개</td></tr>' +
        (whenText(p.at) ? '<tr><th>만든 날</th><td>' + esc(whenText(p.at)) + '</td></tr>' : '') +
        '<tr><th>지금 이 기기</th><td>' + esc(curCls || '반을 아직 안 정했어요') + ' · 설정 ' + cur.count + '개</td></tr>' +
      '</tbody></table>' +
      '<p class="st-warn">지금 이 기기의 상황판 설정은 <b>파일의 설정으로 바뀌어요.</b> 바꾼 뒤 화면을 새로 열어요.</p>' +
      '<div class="st-btns"><button type="button" class="st-close" data-st="back">아니요</button><button type="button" class="st-go" data-st="go">네, 바꿔요</button></div>', '설정 가져오기 확인');
    box.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-st]'); if (!b) return;
      if (b.getAttribute('data-st') === 'back') { home(); return; }
      var r = st ? Core.apply(st, p.items) : { ok: false };
      if (!r.ok) { home('설정을 넣지 못했어요(저장 공간이 모자랄 수 있어요). 원래 설정 그대로예요.'); return; }
      usage('import_ok'); done('설정을 가져왔어요. 화면을 새로 열어요…');
    });
    focusOn(box.querySelector('.st-close'));
  }

  // 처음 상태로: 2단계 확인
  function reset1() {
    var box = frame(
      '<b class="st-title st-red">처음 상태로 돌릴까요?</b>' +
      '<p class="st-lead">이 기기의 상황판 설정(반·소리·하루 열기·바 칸·우리 반 별칭 등)을 모두 지워요. 다른 칠판이나 서버의 자료는 그대로예요.</p>' +
      '<p class="st-warn">되돌리려면 <b>먼저 「내보내기」</b>로 파일을 받아 두세요.</p>' +
      '<div class="st-btns"><button type="button" class="st-close" data-st="back">아니요</button><button type="button" class="st-go st-warnbtn" data-st="next">계속</button></div>', '처음 상태로 확인 1단계');
    box.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-st]'); if (!b) return;
      if (b.getAttribute('data-st') === 'back') home(); else reset2();
    });
    focusOn(box.querySelector('.st-close'));
  }
  function reset2() {
    var st = store(), c = st ? Core.collect(st) : { count: 0, items: {} }, cls = Core.classLabelOf(c.items);
    // 두 번째 확인은 단추 자리를 바꿔요(같은 자리를 두 번 눌러 지워지지 않게)
    var box = frame(
      '<b class="st-title st-red">정말 지울까요?</b>' +
      '<p class="st-lead"><b>' + esc(cls || '이 기기') + '</b> 의 설정 ' + c.count + '개를 지워요. <b>지운 뒤에는 되돌릴 수 없어요.</b></p>' +
      '<div class="st-btns"><button type="button" class="st-go st-danger" data-st="go">네, 지워요</button><button type="button" class="st-close" data-st="back">아니요</button></div>', '처음 상태로 확인 2단계');
    box.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-st]'); if (!b) return;
      if (b.getAttribute('data-st') === 'back') { home(); return; }
      if (!gateOk()) { home('「처음 상태로」는 선생님 기기에서만 할 수 있어요.'); return; }
      var n = st ? Core.reset(st) : 0;
      usage('reset'); done('설정 ' + n + '개를 지웠어요. 화면을 새로 열어요…');
    });
    focusOn(box.querySelector('.st-close'));
  }
  // 적용 뒤 새로 열기 전까지: 열려 있던 화면 코드(하루 열기·소리 등)가 기억하고 있던 옛 값을 다시 써넣지 못하게 상황판 설정 칸 쓰기를 막아요.
  //   (이 탭에서만, 새로 열면 풀려요. 열쇠·기기 식별·카운터·다른 앱 칸 쓰기는 그대로 둬요.)
  function freeze() {
    try {
      var SP = W.Storage && W.Storage.prototype; if (!SP || SP._jmFrozen) return;
      var pre = ''; try { pre = W.JMSchool && W.JMSchool.storageKey ? String(W.JMSchool.storageKey('')) : ''; } catch (e) { pre = ''; }
      var mine = function (k) {
        k = String(k); if (pre) { if (k.indexOf(pre) !== 0) return false; k = k.slice(pre.length); }
        var c = Core.classify(k); return c === 'setting' || c === 'cache' || c === 'transient';
      };
      var set = SP.setItem, del = SP.removeItem;
      SP.setItem = function (k, v) { if (mine(k)) return; return set.call(this, k, v); };
      SP.removeItem = function (k) { if (mine(k)) return; return del.call(this, k); };
      SP._jmFrozen = true;
    } catch (e) {}
  }
  function done(msg) {
    freeze();
    frame('<b class="st-title">' + esc(msg) + '</b>', msg);
    W.__jmTransferDone = true;
    setTimeout(function () { try { W.location.reload(); } catch (e) {} }, 700);
  }

  function open() {
    if (tourOn()) return;
    lastFocus = doc.activeElement;
    try { if (W.JMBoard && W.JMBoard.closeBar) W.JMBoard.closeBar(); } catch (e) {}
    home();
  }
  // 설정 메뉴 줄: 선생님 기기면 바로, 아니면 꾹(0.7초) 눌러 「선생님이세요?」 확인을 거쳐요
  function bindRow() {
    var row = $('stRow'); if (!row || row._st) return; row._st = 1;
    if (tourOn()) { row.hidden = true; return; }
    var t = 0, fired = false, hint = row.querySelector('small'), base = hint ? hint.textContent : '';
    function cancel() { if (t) { clearTimeout(t); t = 0; } }
    function lockText() { if (hint) hint.textContent = gateOk() ? base : '(선생님은 꾹 눌러요)'; }
    row.addEventListener('pointerdown', function () {
      fired = false; cancel(); if (gateOk()) return;
      t = setTimeout(function () { t = 0; fired = true; W.JMAdminGate.ask(open, { text: '교실 설정을 옮기는 곳이에요.' }); }, HOLD);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { row.addEventListener(ev, cancel); });
    row.addEventListener('click', function () {
      if (gateOk()) { open(); return; }
      if (!fired && hint) { hint.textContent = '(선생님은 꾹 눌러요)'; row.classList.add('st-nudge'); setTimeout(function () { row.classList.remove('st-nudge'); }, 700); }
    });
    row.addEventListener('contextmenu', function (e) { if (!gateOk()) e.preventDefault(); });
    lockText(); W.addEventListener('jm-admin-mode', lockText);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', bindRow); else bindRow();

  W.JMSettingsTransfer = { open: open, core: Core };
})(typeof window !== 'undefined' ? window : globalThis);
