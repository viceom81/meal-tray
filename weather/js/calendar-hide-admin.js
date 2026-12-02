/*
 * calendar-hide-admin.js — 관리 화면 「달력 숨김」 탭 (학교 일정 숨기기·복원 · 적용 범위 · 백업)
 * ------------------------------------------------------------
 * admin.js 의 NoticeAdminExt 자리에 끼우는 탭이에요. 관리자 비밀번호(키패드)를 넣고 들어온 뒤에만 보여요.
 * 숨김 목록은 js/school-events.js(JMSchoolEvents)가 이 기기(localStorage + IndexedDB)에만 저장해요. 서버·공개 저장소로는 아무것도 가지 않아요.
 * 왼쪽: 앞으로의 학교 일정(나이스 + 저장소 행사 + 선생님 안내) — 숨기기/다시 보이기 · 오른쪽: 적용 범위 · 숨긴 목록(복원) · 내보내기/가져오기
 */
(function (global) {
  'use strict';
  var HE = global.JMSchoolEvents;
  if (!HE) return;
  var api = null, rows = [], loading = false, q = '';
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function pd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function md(s) { var d = pd(s); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; }
  function $(sel) { return api.el.querySelector('.adm-ch ' + sel); }
  function msg(t, kind) { var m = $('#chMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (kind ? ' ' + kind : ''); } }
  function key(s) { return String(s || '').replace(/[\s·.,!?~()\[\]'"-]/g, ''); }

  var HTML =
    '<div class="adm-ch">' +
    '<section class="adm-ch-list"><p class="adm-note mode">달력·오른쪽 목록·전광판에서 <b>숨길 학교 일정</b>을 골라요. 숨겨도 지워지지 않고, 언제든 다시 보이게 할 수 있어요. 이 기기에만 적히고 앱을 다시 켜도 남아요.</p>' +
    '<div class="adm-filters"><input id="chQ" type="search" placeholder="일정 이름 찾기" aria-label="찾기"><button type="button" class="adm-btn soft" id="chRe">다시 불러오기</button></div>' +
    '<div class="ch-rows" id="chRows" role="list"></div><p class="adm-count" id="chCount"></p></section>' +
    '<section class="adm-ch-side">' +
    '<p class="adm-ftitle">어디에서 숨길까요?</p>' +
    '<label class="ch-sw"><input type="checkbox" id="chCal"> 달력 칸(월·주 보기)</label><label class="ch-sw"><input type="checkbox" id="chPanel"> 달력 오른쪽 목록</label><label class="ch-sw"><input type="checkbox" id="chLed"> 상황판 흐르는 소식(전광판)</label>' +
    '<p class="adm-ftitle" id="chHT">숨긴 일정</p><div class="ch-hid" id="chHid"></div>' +
    '<div class="adm-actions"><button type="button" class="adm-btn soft" id="chExp">백업 내려받기</button><button type="button" class="adm-btn soft" id="chImp">백업 불러오기</button><button type="button" class="adm-btn danger" id="chAll">모두 복원</button></div>' +
    '<p id="chMsg" class="adm-msg" role="status"></p>' +
    '<p class="adm-note small">우리 반 일정(생일 등)은 숨기기와 상관없이 각 반 기기에만 저장돼 있어요. 설치한 앱과 인터넷 창은 저장 공간이 따로라서, 옮길 때는 이 백업 파일을 쓰면 돼요.</p>' +
    '</section></div>';

  function loadData() {
    if (global.JMCalData) return Promise.resolve();
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = '../calendar/js/data.js' + (global.APP_V ? '?v=' + global.APP_V : ''); s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  function fetchRows() {
    if (loading) return; loading = true; $('#chCount').textContent = '불러오는 중…';
    var now = new Date(), ym = ymd(now).slice(0, 6), mock = HE.isMock();
    loadData().then(function () {
      var months = [0, 1, 2, 3].map(function (n) { var d = new Date(now.getFullYear(), now.getMonth() + n, 1); return ymd(d).slice(0, 6); });
      return Promise.all([Promise.all(months.map(function (m) { return mock ? Promise.resolve(HE.mockInfo(m)) : JMCalData.month(m).catch(function () { return null; }); })), HE.schoolItems(now).catch(function () { return []; })]);
    }).then(function (r) {
      var list = [], seen = {}, from = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
      function put(x) { var k = x.start + '|' + key(x.name); if (seen[k] || x.end < from) return; seen[k] = 1; list.push(x); }
      r[0].forEach(function (info) { ((info && info.events) || []).forEach(function (e) { if (e.from === 'class') return; put({ start: e.start, end: e.end, name: e.name, src: 'neis' }); }); });
      (r[1] || []).forEach(function (x) { put({ start: x.start, end: x.end, name: x.name, src: x.src }); });
      list.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
      rows = list; loading = false; paintRows();
    }, function () { loading = false; rows = []; $('#chCount').textContent = '학교 일정을 불러오지 못했어요. 인터넷 연결을 확인하고 「다시 불러오기」를 눌러 주세요.'; });
  }
  function paintRows() {
    var f = key(q), shown = rows.filter(function (x) { return !f || key(x.name).indexOf(f) >= 0; });
    $('#chRows').innerHTML = shown.map(function (x) {
      var m = HE.match(x.name, x.start, x.end, ''), hid = !!m && m.t === 'ev', dayHid = !!m && m.t === 'day';
      return '<div class="ch-row' + (hid || dayHid ? ' hid' : '') + '" role="listitem"><span class="ch-d">' + md(x.start) + (x.end !== x.start ? '~' + md(x.end) : '') + '</span><span class="ch-n">' + esc(x.name) + '<i>' + (x.src === 'neis' ? '나이스' : x.src === 'teacher' ? '교사 안내' : '학교') + (dayHid ? ' · 날짜 전체 숨김' : '') + '</i></span>' +
        (dayHid ? '' : '<button type="button" class="adm-btn ' + (hid ? 'soft' : 'danger') + '" data-n="' + esc(x.name) + '" data-d="' + x.start + '" data-a="' + (hid ? 'show' : 'hide') + '">' + (hid ? '다시 보이기' : '숨기기') + '</button>') + '</div>';
    }).join('') || '<p class="adm-note">' + (rows.length ? '찾는 일정이 없어요.' : '앞으로의 학교 일정이 없어요.') + '</p>';
    $('#chCount').textContent = '학교 일정 ' + shown.length + '개' + (HE.count() ? ' · 숨김 ' + HE.count() + '개' : '');
  }
  function paintHid() {
    var l = HE.list(), s = HE.scope();
    $('#chHT').textContent = '숨긴 일정 ' + l.length + '개';
    $('#chHid').innerHTML = l.length ? l.map(function (x, i) { return '<div class="ch-h"><span>' + md(x.d) + ' ' + (x.t === 'day' ? '<b>(이 날 학교 일정 전부)</b>' : '<b>' + esc(x.n) + '</b>') + '</span><button type="button" class="adm-btn soft" data-i="' + i + '">복원</button></div>'; }).join('') : '<p class="adm-note small">숨긴 일정이 없어요.</p>';
    $('#chCal').checked = s.cal; $('#chPanel').checked = s.panel; $('#chLed').checked = s.led;
    $('#chAll').disabled = !l.length;
  }
  function sync() { paintRows(); paintHid(); }
  function done(p, text) { p.then(function (ok) { msg(ok ? text : '저장하지 못했어요. 이 기기의 저장 공간을 확인해 주세요.', ok ? 'ok' : 'bad'); sync(); }); }

  var ext = {
    id: 'calhide', label: '달력 숨김', wide: true, html: HTML,
    init: function (a) {
      api = a;
      $('#chQ').addEventListener('input', function () { q = this.value; paintRows(); });
      $('#chRe').addEventListener('click', function () { loading = false; fetchRows(); });
      $('#chRows').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-a]'); if (!b) return;
        var n = b.getAttribute('data-n'), d = b.getAttribute('data-d');
        if (b.getAttribute('data-a') === 'hide') done(HE.hideEvent(n, d), '숨겼어요.');
        else { var m = HE.match(n, d, d, ''); if (m) done(HE.restore(m), '다시 보이게 했어요.'); }
      });
      $('#chHid').addEventListener('click', function (e) { var b = e.target.closest('button[data-i]'); if (!b) return; var it = HE.list()[+b.getAttribute('data-i')]; if (it) done(HE.restore(it), '복원했어요.'); });
      ['Cal:cal', 'Panel:panel', 'Led:led'].forEach(function (p) { var id = p.split(':')[0], k = p.split(':')[1]; $('#ch' + id).addEventListener('change', function () { done(HE.setScope(k, this.checked), '적용 범위를 저장했어요.'); }); });
      $('#chAll').addEventListener('click', function () { if (confirm('숨긴 일정을 모두 다시 보이게 할까요?')) done(HE.restoreAll(), '모두 복원했어요.'); });
      $('#chExp').addEventListener('click', function () {
        try {
          var blob = new Blob([HE.exportJson()], { type: 'application/json' }), a2 = document.createElement('a'), t = new Date();
          a2.href = URL.createObjectURL(blob); a2.download = '달력숨김백업_' + ymd(t) + '.json'; document.body.appendChild(a2); a2.click();
          setTimeout(function () { URL.revokeObjectURL(a2.href); a2.remove(); }, 1500); msg('백업 파일을 내려받았어요.', 'ok');
        } catch (x) { msg('백업 파일을 만들지 못했어요.', 'bad'); }
      });
      $('#chImp').addEventListener('click', function () {
        var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json'; inp.style.display = 'none'; document.body.appendChild(inp);
        inp.addEventListener('change', function () {
          var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
          var r = new FileReader();
          r.onload = function () { HE.importJson(String(r.result)).then(function (res) { msg(res.ok ? res.added + '개를 불러왔어요.' : '이 파일은 불러올 수 없어요. 「달력 숨김」에서 만든 백업(.json)인지 확인해 주세요.', res.ok ? 'ok' : 'bad'); sync(); }); };
          r.readAsText(f);
        });
        inp.click();
      });
      document.addEventListener('jm-calhide-change', function () { if (api && api.el && $('#chRows')) sync(); });
      paintHid();
    },
    show: function (a) { api = a || api; paintHid(); if (!rows.length) fetchRows(); else paintRows(); },
    sync: function () {}
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);
})(window);
