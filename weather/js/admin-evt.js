/*
 * admin-evt.js — 관리 화면 「행사 자료」 탭 (포스터·사진·영상·문서 링크 등록)
 * ------------------------------------------------------------
 * admin.js 의 NoticeAdminExt 자리에 끼워 넣는 탭이에요(비밀번호를 넣고 들어온 뒤에만 보여요).
 * - 파일은 학교 구글 워크스페이스 공유 드라이브에 두고, 여기서는 '링크'만 적어요. 사진·포스터 자체는 이 저장소에 없어요.
 * - 웹 앱 주소가 있으면 시트 「행사자료」에 저장(evtSet/evtDelete, 관리자 비밀번호 확인). 없으면 이 기기(localStorage)에만 저장해서 이 상황판 한 대에서는 그대로 써요.
 * - 링크 바꾸기·확인은 js/event-media.js 의 EvtMedia.parseLink (드라이브는 파일 ID만, 유튜브는 youtube-nocookie, 열쇠가 든 주소는 거절).
 */
(function (global) {
  'use strict';
  var EM = global.EvtMedia, NV = global.Notices;
  if (!EM || !NV) return;
  var X = null, api = null;
  var ST = { items: [], edit: null, events: [], evLoaded: false, evLoading: false, touched: { window: false, type: false }, link: null, busy: false, listErr: '' };
  var AUDS = [['student', '학생용'], ['teacher', '교사용'], ['both', '모두']];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel) { return api.el.querySelector('.adm-evt ' + sel); }
  function iso(s) { return s && s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8) : ''; }
  function unIso(s) { return String(s || '').replace(/-/g, ''); }
  function msg(sel, text, kind) { var m = $(sel); if (!m) return; m.textContent = text || ''; m.className = 'adm-msg' + (kind ? ' ' + kind : ''); }
  function mode() { // 'local' = 이 기기에만, 'server' = 시트, 'locked' = 주소는 있는데 연결 안 됨, 'wait'
    if (!api.url()) return 'local';
    if (api.conn() === 'wait') return 'wait';
    return api.offline() ? 'locked' : 'server';
  }

  var HTML =
    '<div class="adm-evt">' +
    '<section class="adm-evt-list">' +
    '<p class="adm-note mode" id="evMode"></p>' +
    '<div class="adm-filters"><select id="evWhen" aria-label="기간"><option value="up">지금 보이는 것·앞으로</option><option value="all">지난 것 포함</option></select><input id="evQ" type="search" placeholder="찾기" aria-label="찾기"></div>' +
    '<div class="evt-rows" id="evRows" role="list"></div><p class="adm-count" id="evCount"></p>' +
    '</section>' +
    '<form class="adm-evt-form" id="evForm" autocomplete="off">' +
    '<p class="adm-ftitle" id="evFTitle">새 행사 자료</p>' +
    '<p class="evt-warn"><b>드라이브 파일은 공유를 「링크가 있는 모든 사용자 — 뷰어」로 해 두어야 상황판에 보여요.</b> 공유 드라이브의 파일은 드라이브에서 파일을 열고 「공유 → 일반 액세스」를 바꿔 주세요(학교 관리자가 막아 둔 경우엔 관리자에게 물어보세요). 열쇠(토큰·키)가 들어 있는 주소는 받지 않아요.</p>' +
    '<label class="adm-f"><span>행사 고르기 <i>학교 일정(나이스)에서 골라요. 없으면 「직접 날짜」</i></span><select name="pick" id="evPick"><option value="">직접 날짜 고르기</option></select></label>' +
    '<div class="adm-grid two">' +
    '<label class="adm-f"><span>행사 날짜</span><input name="date" type="date" required></label>' +
    '<label class="adm-f"><span>제목 <i>비워 두면 행사 이름</i></span><input name="title" type="text" maxlength="100"></label>' +
    '<label class="adm-f"><span>종류</span><select name="type">' + EM.TYPES.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></label>' +
    '<label class="adm-f"><span>누구에게 보일까요</span><select name="aud">' + AUDS.map(function (a) { return '<option value="' + a[0] + '">' + a[1] + '</option>'; }).join('') + '</select></label>' +
    '</div>' +
    '<label class="adm-f"><span>링크 <i>드라이브 공유 링크 · 파일 ID · 그림 주소 · 유튜브 링크</i></span><input name="link" type="text" maxlength="500" spellcheck="false" placeholder="https://drive.google.com/file/d/…/view"></label>' +
    '<p id="evLinkMsg" class="adm-msg" role="status"></p>' +
    '<div class="evt-pre" id="evPre">링크를 넣으면 여기에 미리 보여 줘요</div>' +
    '<div class="adm-grid two">' +
    '<label class="adm-f"><span>보이기 시작 <i>기본: 행사 7일 전</i></span><input name="from" type="date" required></label>' +
    '<label class="adm-f"><span>보이기 끝 <i>기본: 행사 당일</i></span><input name="to" type="date" required></label>' +
    '</div>' +
    '<div class="adm-actions"><button type="submit" class="adm-btn main" id="evSave">저장</button>' +
    '<button type="button" class="adm-btn soft" id="evBig">큰 화면으로 미리 보기</button>' +
    '<button type="button" class="adm-btn soft" id="evNew">새로 쓰기</button>' +
    '<button type="button" class="adm-btn danger" id="evDel" hidden>지우기</button></div>' +
    '<p id="evMsg" class="adm-msg" role="status"></p>' +
    '</form></div>';

  function f() { return $('#evForm').elements; }

  function init(a) {
    api = a;
    $('#evForm').addEventListener('submit', function (e) { e.preventDefault(); save(); });
    $('#evWhen').addEventListener('change', renderList);
    $('#evQ').addEventListener('input', renderList);
    $('#evPick').addEventListener('change', pickEvent);
    $('#evNew').addEventListener('click', function () { fill(null); });
    $('#evDel').addEventListener('click', del);
    $('#evBig').addEventListener('click', bigPreview);
    var el = f(), t = 0;
    el.date.addEventListener('change', function () { el.pick.value = ''; autoWindow(); });
    el.from.addEventListener('change', function () { ST.touched.window = true; });
    el.to.addEventListener('change', function () { ST.touched.window = true; });
    el.type.addEventListener('change', function () { ST.touched.type = true; checkLink(); });
    el.link.addEventListener('input', function () { clearTimeout(t); t = setTimeout(checkLink, 250); });
    el.link.addEventListener('change', checkLink);
    fill(null);
  }
  function ensureCal() {
    if (global.JMCalData) return Promise.resolve();
    var v = global.APP_V ? '?v=' + global.APP_V : '';
    function js(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src + v; s.onload = ok; s.onerror = function () { no(new Error(src)); }; document.head.appendChild(s); }); }
    return js('../calendar/js/art.js').then(function () { return js('../calendar/js/data.js'); });
  }
  function loadEvents() {
    if (ST.evLoaded || ST.evLoading) return;
    ST.evLoading = true;
    ensureCal().then(function () { return global.JMCalData.load(api.today()); }).then(function (info) {
      var t0 = EM.ymd(api.today()), from = EM.addDays(t0, -14), seen = {};
      ST.events = (info.events || []).filter(function (e) {
        if (e.end < from) return false;
        var k = e.start + e.name; if (seen[k]) return false; seen[k] = 1; return true;
      }).sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
      ST.evLoaded = true;
      var cur = f().pick.value;
      f().pick.innerHTML = '<option value="">직접 날짜 고르기</option>' + ST.events.map(function (e, i) {
        return '<option value="' + i + '">' + esc(EM.mdw(e.start) + (e.end !== e.start ? '~' + EM.mdw(e.end) : '') + '  ' + e.name) + '</option>';
      }).join('');
      f().pick.value = cur;
      if (ST.edit && ST.edit.ref) syncPickFromItem(ST.edit);
    }).catch(function (e) {
      console.warn('[행사 자료] 학교 일정을 못 받았어요:', e && e.message);
      f().pick.innerHTML = '<option value="">직접 날짜 고르기 (학교 일정을 못 받았어요)</option>';
    }).then(function () { ST.evLoading = false; });
  }
  function syncPickFromItem(it) {
    var i = -1;
    ST.events.forEach(function (e, k) { if (i < 0 && e.name === it.ref && it.date >= e.start && it.date <= e.end) i = k; });
    f().pick.value = i < 0 ? '' : String(i);
  }
  function pickEvent() {
    var i = f().pick.value, e = ST.events[+i];
    if (i === '' || !e) return;
    var el = f(), t0 = EM.ymd(api.today());
    el.date.value = iso(e.start); el.title.placeholder = e.name;
    autoWindow();
    msg('#evMsg', '');
  }
  function autoWindow() {
    var el = f(), d = unIso(el.date.value);
    if (!/^\d{8}$/.test(d) || ST.touched.window) return;
    el.from.value = iso(EM.addDays(d, -7)); el.to.value = iso(d);
  }

  /* 링크 확인 + 미리 보기 */
  function checkLink() {
    var el = f(), raw = el.link.value.trim(), pre = $('#evPre');
    ST.link = null;
    if (!raw) { msg('#evLinkMsg', ''); pre.className = 'evt-pre'; pre.textContent = '링크를 넣으면 여기에 미리 보여 줘요'; return; }
    var r = EM.parseLink(raw);
    if (!r.ok) { msg('#evLinkMsg', r.msg, 'bad'); pre.className = 'evt-pre bad'; pre.textContent = '이 링크는 쓸 수 없어요'; return; }
    ST.link = r;
    if (!ST.touched.type) { var want = r.kind === 'yt' ? '영상' : null; if (want && el.type.value !== want) el.type.value = want; }
    msg('#evLinkMsg', r.kind === 'drive' ? '드라이브 파일로 읽었어요(파일 번호만 저장해요). 공유가 「링크가 있는 모든 사용자」인지 꼭 확인해 주세요.' : r.kind === 'yt' ? '유튜브 영상으로 읽었어요(youtube-nocookie 로 보여 줘요).' : '그림 주소로 읽었어요.', 'ok');
    var as = EM.showAs({ link: r.canon, type: el.type.value });
    pre.className = 'evt-pre'; pre.innerHTML = '';
    if (!as) return;
    var fail = function () { pre.className = 'evt-pre bad'; pre.innerHTML = '자료를 불러오지 못했어요.<br>드라이브라면 공유 설정(링크가 있는 모든 사용자 — 뷰어)을 확인해 주세요.'; };
    if (as.mode === 'img') { var im = new Image(); im.alt = '미리 보기'; im.referrerPolicy = 'no-referrer'; im.onerror = fail; pre.appendChild(im); im.src = as.src; }
    else { var fr = document.createElement('iframe'); fr.title = '미리 보기'; fr.loading = 'lazy'; fr.allow = 'encrypted-media; fullscreen'; fr.src = as.src; pre.appendChild(fr); }
  }

  /* 입력칸 ↔ 한 줄 */
  function fill(it) {
    var el = f(), t0 = EM.ymd(api.today());
    ST.edit = it || null; ST.touched = { window: !!it, type: !!it };
    var d = it ? it.date : t0;
    el.date.value = iso(d); el.title.value = it ? it.title : ''; el.title.placeholder = it && it.ref ? it.ref : '';
    el.type.value = it ? it.type : EM.TYPES[0]; el.aud.value = it ? it.aud : 'student';
    el.link.value = it ? it.link : '';
    el.from.value = iso(it ? it.from : EM.addDays(d, -7)); el.to.value = iso(it ? it.to : d);
    el.pick.value = '';
    if (it && ST.evLoaded) syncPickFromItem(it);
    $('#evFTitle').textContent = it ? '고치기 · ' + EM.mdw(it.date) + ' ' + (it.title || it.ref || '') : '새 행사 자료';
    $('#evDel').hidden = !it; $('#evSave').textContent = it ? '고친 내용 저장' : '저장';
    msg('#evMsg', ''); checkLink(); renderList();
  }
  function formRow() {
    var el = f(), r = ST.link, pickIdx = el.pick.value, ev = pickIdx === '' ? null : ST.events[+pickIdx];
    var row = { date: unIso(el.date.value), title: el.title.value.trim(), type: el.type.value, link: r && r.ok ? r.canon : '', from: unIso(el.from.value), to: unIso(el.to.value), aud: el.aud.value, ref: ev ? ev.name : (ST.edit && !pickIdx && ST.edit.date === unIso(el.date.value) ? ST.edit.ref : '') };
    if (ST.edit) row.id = ST.edit.id;
    return row;
  }
  function check(r) {
    if (!/^\d{8}$/.test(r.date)) return '행사 날짜를 골라 주세요.';
    if (!r.title && !r.ref) return '제목을 적거나 위에서 행사를 골라 주세요.';
    if (!r.link) return ST.link === null && f().link.value.trim() ? '링크를 쓸 수 없어요. 위 안내를 확인해 주세요.' : '링크를 넣어 주세요.';
    if (!/^\d{8}$/.test(r.from) || !/^\d{8}$/.test(r.to)) return '보이는 기간을 골라 주세요.';
    if (r.to < r.from) return '보이는 기간의 끝이 시작보다 앞이에요.';
    return '';
  }

  /* 목록 */
  function refresh() {
    var m = mode();
    if (m === 'local') { ST.items = EM.localItems(); ST.listErr = ''; EM.setAdminItems(null); renderList(); return Promise.resolve(); }
    if (m !== 'server') { ST.items = []; renderList(); return Promise.resolve(); }
    return NV.get({ action: 'evtGet', mode: 'admin', pin: api.pin() }).then(function (j) {
      if (!j || j.ok === false) { ST.listErr = (j && j.message) || '목록을 못 받았어요.'; return; }
      if (j.kind !== 'evt') { ST.listErr = '웹 앱이 아직 예전 버전이에요. Code.gs 를 새 내용으로 바꿔 붙여 넣고 다시 배포해 주세요(DEPLOY.md 「행사 자료」).'; return; }
      ST.listErr = '';
      ST.items = j.items.map(EM.clean).filter(Boolean).map(function (it, i) { var o = j.items[i]; it.by = o && o.by; return it; });
      EM.setAdminItems(ST.items);
    }).catch(function (e) { ST.listErr = '목록을 받지 못했어요: ' + (e && e.message); }).then(renderList);
  }
  function renderList() {
    var m = mode(), t = EM.ymd(api.today()), w = $('#evWhen').value, q = $('#evQ').value.trim();
    var texts = {
      local: '웹 앱 주소가 없어서 <b>이 기기에만</b> 저장돼요(이 상황판 한 대에서만 보여요). 모든 교실에 보이려면 맨 위 「소식 웹 앱 주소」를 넣어 주세요.',
      server: '시트 <b>「행사자료」</b> 탭에 <b>링크만</b> 저장돼요. 파일은 학교 공유 드라이브에 두세요.',
      wait: '웹 앱에 연결하는 중…',
      locked: '웹 앱에 연결되지 않아 저장이 잠겨 있어요(맨 위 안내를 확인하고 「새로 고침」을 눌러 주세요).'
    };
    $('#evMode').innerHTML = texts[m];
    var list = ST.items.filter(function (it) {
      if (w === 'up' && it.to < t) return false;
      if (q && [it.title, it.ref, it.type].join(' ').indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    $('#evRows').innerHTML = ST.listErr ? '<p class="adm-empty bad">' + esc(ST.listErr) + '</p>' : list.length ? list.map(function (it) {
      var now = it.from <= t && t <= it.to, on = ST.edit && ST.edit.id === it.id;
      return '<button type="button" role="listitem" class="evt-row' + (on ? ' on' : '') + (it.to < t ? ' gone' : '') + '" data-id="' + esc(it.id) + '">' +
        '<span class="th">' + EM.thumbHtml(it, 240) + '</span>' +
        '<span class="d"><b>' + esc(EM.mdw(it.date)) + '</b><small>' + esc(EM.mdw(it.from) + '~' + EM.mdw(it.to)) + '</small></span>' +
        '<span class="tx"><b>' + esc(it.title || it.ref) + '</b>' + (it.ref && it.title ? '<small>' + esc(it.ref) + '</small>' : '') + '</span>' +
        '<span class="tg"><i>' + esc(it.type) + '</i><i class="' + esc(it.aud) + '">' + esc(EM.AUD[it.aud]) + '</i>' + (now ? '<i class="both">지금 보임</i>' : '') + '</span></button>';
    }).join('') : '<p class="adm-empty">등록한 행사 자료가 없어요.</p>';
    $('#evCount').textContent = list.length + '개 보임 · 전체 ' + ST.items.length + '개';
    EM.hookThumbErr($('#evRows'));
    Array.prototype.forEach.call(api.el.querySelectorAll('.evt-row'), function (b) {
      b.addEventListener('click', function () { var it = ST.items.filter(function (x) { return x.id === b.dataset.id; })[0]; if (it) fill(it); });
    });
    var lockedM = m === 'locked' || m === 'wait';
    $('#evSave').disabled = lockedM || ST.busy; $('#evDel').disabled = lockedM || ST.busy;
  }

  /* 저장 · 지우기 */
  function done(note, kind) {
    return EM.reload().then(function () { api.changed(); return refresh(); }).then(function () { msg('#evMsg', note, kind || 'ok'); });
  }
  function save() {
    var r = formRow(), bad = check(r), m = mode();
    if (bad) { msg('#evMsg', bad, 'bad'); return; }
    if (m === 'locked' || m === 'wait') { msg('#evMsg', '웹 앱에 연결되지 않아 지금은 저장할 수 없어요.', 'bad'); return; }
    ST.busy = true; msg('#evMsg', '저장하는 중…');
    if (m === 'local') {
      var list = EM.localItems(); r.id = r.id || ('L' + Date.now().toString(36));
      var k = -1; list.forEach(function (x, i) { if (x.id === r.id) k = i; });
      if (k < 0) list.push(r); else list[k] = r;
      EM.saveLocal(list); ST.busy = false; ST.edit = r;
      done('이 기기에 저장했어요. 상황판 전광판·달력에 곧바로 보여요.').then(function () { fill(EM.localItems().filter(function (x) { return x.id === r.id; })[0] || null); msg('#evMsg', '이 기기에 저장했어요. 상황판 전광판·달력에 곧바로 보여요.', 'ok'); });
      return;
    }
    NV.post({ action: 'evtSet', pin: api.pin(), row: r }).then(function (j) {
      ST.busy = false;
      if (!j || !j.ok) { msg('#evMsg', j && j.error === 'action' ? '웹 앱이 아직 예전 버전이에요. Code.gs 를 새로 붙여 넣고 다시 배포해 주세요.' : (j && j.message) || '저장하지 못했어요.', 'bad'); return; }
      var id = j.saved && j.saved[0];
      return done('저장했어요. 시트 「행사자료」에 링크가 적혔어요.').then(function () { var it = ST.items.filter(function (x) { return x.id === id; })[0]; if (it) { fill(it); msg('#evMsg', '저장했어요. 시트 「행사자료」에 링크가 적혔어요.', 'ok'); } });
    }).catch(function (e) { ST.busy = false; renderList(); msg('#evMsg', '보내지 못했어요: ' + (e && e.message), 'bad'); });
  }
  function del() {
    if (!ST.edit) return;
    if (!confirm('「' + (ST.edit.title || ST.edit.ref || '') + '」 자료를 지울까요?' + (mode() === 'server' ? ' 시트에서도 지워져요.' : ''))) return;
    var m = mode();
    if (m === 'local') { EM.saveLocal(EM.localItems().filter(function (x) { return x.id !== ST.edit.id; })); done('지웠어요.').then(function () { fill(null); msg('#evMsg', '지웠어요.', 'ok'); }); return; }
    ST.busy = true; msg('#evMsg', '지우는 중…');
    NV.post({ action: 'evtDelete', pin: api.pin(), id: ST.edit.id }).then(function (j) {
      ST.busy = false;
      if (!j || !j.ok) { msg('#evMsg', (j && j.message) || '지우지 못했어요.', 'bad'); return; }
      return done('지웠어요.').then(function () { fill(null); msg('#evMsg', '지웠어요.', 'ok'); });
    }).catch(function (e) { ST.busy = false; msg('#evMsg', '보내지 못했어요: ' + (e && e.message), 'bad'); });
  }
  function bigPreview() {
    var r = formRow();
    if (!r.link) { msg('#evMsg', '먼저 쓸 수 있는 링크를 넣어 주세요.', 'bad'); return; }
    if (!EM.open([{ id: 'preview', date: r.date || EM.ymd(api.today()), title: r.title || r.ref || '미리 보기', type: r.type, link: r.link, from: r.from, to: r.to, aud: r.aud, ref: r.ref }], 0)) msg('#evMsg', '미리 볼 수 없는 링크예요.', 'bad');
  }

  var ext = {
    id: 'evt', label: '행사 자료', wide: true, html: HTML,
    init: init,
    show: function (a) { api = a; loadEvents(); refresh(); },
    sync: function (a) { if (!api) return; api = a || api; if (api.el && !api.el.querySelector('.adm-pane[data-pane="evt"]').hidden) refresh(); else renderList(); }
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);
})(window);
