/*
 * event-broadcast-admin.js — 관리 화면 「행사 방송」 탭(안내판 행사 입력)
 * 이름·안내문·단추 문구·그림 아이콘·링크·시각·대상 반을 행사마다 자유롭게 입력해요.
 * 저장: 이 기기(localStorage)에만. 링크(줌 등)는 공개 저장소·시트로 나가지 않아요 → 안내판을 띄울 기기마다 한 번 입력해야 해요.
 * 입력한 날짜의 행사가 있으면 config.js 의 예시 행사는 쓰지 않아요.
 */
(function (global) {
  'use strict';
  var EB = function () { return global.EventBroadcast; };
  var api = null, edit = '';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(s) { return api.el.querySelector('.adm-ebc ' + s); }
  function msg(t, k) { var m = $('#ebMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (k ? ' ' + k : ''); } }
  function icons() { var E = EB(); return Object.keys(E.ICON_NAMES).map(function (k) { return '<option value="' + k + '">' + E.ICON_NAMES[k] + '</option>'; }).join(''); }
  var HTML = '<div class="adm-ebc"><section class="adm-evt-list"><p class="adm-note">행사 때만 캐릭터가 현관 앞에 안내판을 세우고, 끝나면 철거해요. 이 기기에만 저장돼요(링크는 공개 저장소에 올라가지 않아요). 안내판을 띄울 상황판마다 한 번씩 입력해 주세요.</p><div class="evt-rows" id="ebRows"></div></section>' +
    '<form class="adm-evt-form" id="ebForm" autocomplete="off"><p class="adm-ftitle" id="ebFTitle">안내판 행사</p>' +
    '<div class="adm-grid two">' +
    '<label class="adm-f"><span>행사 날짜</span><input name="date" type="date" required></label>' +
    '<label class="adm-f"><span>안내판 그림</span><select name="icon"></select></label>' +
    '<label class="adm-f"><span>설치 시작 시각 <i>캐릭터가 나와요</i></span><input name="install" type="time" required></label>' +
    '<label class="adm-f"><span>행사 시작 시각</span><input name="start" type="time" required></label>' +
    '<label class="adm-f"><span>철거 시작 시각 <i>행사 끝</i></span><input name="teardown" type="time" required></label>' +
    '<label class="adm-f"><span>대상 반 <i>전체 또는 반 이름(쉼표로 여러 개)</i></span><input name="classes" type="text" maxlength="60" placeholder="전체"></label></div>' +
    '<label class="adm-f"><span>이름(판 위 큰 글씨)</span><input name="title" type="text" maxlength="30" required placeholder="예: 안전 교육 방송"></label>' +
    '<label class="adm-f"><span>안내문(작은 글씨)</span><input name="notice" type="text" maxlength="40" placeholder="예: 시간에 맞춰 들어가요"></label>' +
    '<label class="adm-f"><span>단추 문구 <i>비우면 「' + '눌러서 들어가요' + '」</i></span><input name="btnText" type="text" maxlength="16"></label>' +
    '<label class="adm-f"><span>링크 <i>https:// 로 시작하는 줌·유튜브 등 주소</i></span><input name="link" type="text" maxlength="600" placeholder="https://…"></label>' +
    '<p class="adm-note">줌은 <b>대기실이나 암호</b>를 켜 두는 것을 권해요. 링크는 이 기기에만 저장돼요.</p>' +
    '<div class="adm-actions"><button type="submit" class="adm-btn main">저장</button><button type="button" class="adm-btn soft" id="ebNew">새로 쓰기</button><button type="button" class="adm-btn danger" id="ebDel" hidden>지우기</button></div>' +
    '<p id="ebMsg" class="adm-msg" role="status"></p></form></div>';
  function fill(e) {
    var el = $('#ebForm').elements, d = e || { date: '', icon: 'broadcast' };
    ['date', 'icon', 'install', 'start', 'teardown', 'classes', 'title', 'notice', 'btnText', 'link'].forEach(function (k) { el[k].value = d[k] || (k === 'classes' ? '' : ''); });
    edit = e ? e.id : ''; $('#ebFTitle').textContent = e ? '안내판 행사 고치기' : '안내판 행사'; $('#ebDel').hidden = !e; msg('');
  }
  function list() {
    var E = EB(), a = E.loadLocal().slice().sort(function (x, y) { return (x.date + x.install) < (y.date + y.install) ? -1 : 1; }), h = '';
    if (!a.length) h = '<p class="adm-note">입력한 행사가 아직 없어요.' + (E.sample ? ' (예시 「' + esc(E.sample.title) + '」 ' + esc(E.sample.date) + ' — 링크가 비어 있어요. 아래에서 같은 날짜로 입력하면 대신 써요.)' : '') + '</p>';
    a.forEach(function (e) { h += '<button type="button" class="evt-row" role="listitem" data-id="' + esc(e.id) + '"><b>' + esc(e.title) + '</b> <small>' + esc(e.date) + ' ' + esc(e.install) + '~' + esc(e.teardown) + ' · ' + esc(e.classes || '전체') + '</small></button>'; });
    $('#ebRows').innerHTML = h;
  }
  function save() {
    var el = $('#ebForm').elements, E = EB(), e = {};
    ['date', 'icon', 'install', 'start', 'teardown', 'classes', 'title', 'notice', 'btnText', 'link'].forEach(function (k) { e[k] = String(el[k].value || '').trim(); });
    if (!e.title) return msg('이름을 적어 주세요.', 'bad');
    if (!(e.install <= e.start && e.start <= e.teardown)) return msg('시각은 설치 → 시작 → 철거 순서여야 해요.', 'bad');
    if (e.link && !E.okLink(e.link)) return msg('링크는 https:// 로 시작하고 띄어쓰기가 없어야 해요.', 'bad');
    e.classes = e.classes || '전체'; if (e.classes === '전체') e.classes = 'all';
    e.id = edit || 'u' + Date.now().toString(36);
    var a = E.loadLocal().filter(function (x) { return x.id !== e.id; }); a.push(e); E.saveLocal(a); edit = e.id;
    list(); E.update(); msg(e.link ? '저장했어요. 이 기기에서 시각이 되면 안내판이 나와요.' : '저장했어요. 링크가 비어 있어 단추는 「링크가 아직 없어요」로 보여요.', 'ok'); $('#ebDel').hidden = false;
  }
  var ext = {
    id: 'ebc', label: '행사 방송', wide: true, html: HTML,
    init: function (a) {
      api = a; $('#ebForm').elements.icon.innerHTML = icons();
      $('#ebForm').addEventListener('submit', function (ev) { ev.preventDefault(); save(); });
      $('#ebNew').addEventListener('click', function () { fill(null); });
      $('#ebDel').addEventListener('click', function () { if (!edit || !confirm('이 행사를 지울까요?')) return; var E = EB(); E.saveLocal(E.loadLocal().filter(function (x) { return x.id !== edit; })); fill(null); list(); E.update(); });
      $('#ebRows').addEventListener('click', function (ev) { var b = ev.target.closest('[data-id]'); if (!b) return; var e = EB().loadLocal().filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; if (e) fill(e); });
      fill(null); list();
    },
    show: function (a) { api = a || api; list(); },
    sync: function () {}
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);
})(window);
