/*
 * char-admin.js — 관리 화면 「캐릭터」 탭: 정이·무니를 어떻게 내보낼지 정해요 (서울정문학교 상황판)
 * ------------------------------------------------------------
 * ① 표시 방식: 자동(매일 바꾸기) | 직접 선택(고정)
 * ② 누구를: 정이·무니 둘 다 | 정이만 | 무니만
 * ③ 모습 목록(그림으로 보며 고르기): 직접 선택이면 하나 고르기 / 자동이면 순환에 넣을 모습 체크(빼도 돼요, 하나는 남아야 해요)
 * ④ 설정 파일로 내보내기·가져오기(.json, 이 기기의 설정만) · 처음 설정으로
 * 저장: 이 기기(localStorage jm-weather.daily.v1)에만 — js/mascot-daily.js 가 저장·적용해요. 공개 저장소에는 아무 설정도 없어요.
 * 적용: 우하단 장면 · 말풍선 · 메뉴 · 쉬는 시간 창 · 옷차림 창 등 정이·무니가 나오는 곳 모두(범위는 mascot-daily.js 머리말).
 * 관리 화면 비밀번호를 넣은 뒤에만 보여요(admin.js 의 NoticeAdminExt 방식).
 */
(function (global) {
  'use strict';
  var D = function () { return global.JMDaily; };
  var api = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(s) { return api.el.querySelector('.adm-cc ' + s); }
  function msg(t, k) { var m = $('#ccMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (k ? ' ' + k : ''); } }
  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  var HTML = '<div class="adm-cc">' +
    '<section class="cc-main">' +
    '<p class="adm-note">정이·무니를 어떻게 내보낼지 정해요. 정한 대로 <b>오른쪽 아래 장면 · 말풍선 · 메뉴 · 쉬는 시간 창 · 오늘 옷차림 창</b>에 똑같이 나와요. 이 기기에만 저장돼요.</p>' +
    '<div class="cc-sec">① 표시 방식</div>' +
    '<div class="cc-seg" id="ccMode" role="radiogroup" aria-label="표시 방식">' +
    '<button type="button" class="cc-b" role="radio" data-mode="auto">자동 <small>(매일 바꾸기)</small></button>' +
    '<button type="button" class="cc-b" role="radio" data-mode="fixed">직접 선택 <small>(고정)</small></button></div>' +
    '<div class="cc-sec">② 누구를 내보낼까요</div>' +
    '<div class="cc-seg" id="ccWho" role="radiogroup" aria-label="내보낼 캐릭터">' +
    '<button type="button" class="cc-b" role="radio" data-who="both">정이·무니 둘 다</button>' +
    '<button type="button" class="cc-b" role="radio" data-who="j">정이만</button>' +
    '<button type="button" class="cc-b" role="radio" data-who="m">무니만</button></div>' +
    '<div class="cc-sec" id="ccListT"></div>' +
    '<div class="cc-grid" id="ccGrid"></div>' +
    '<p class="adm-note small" id="ccHint"></p>' +
    '<p id="ccMsg" class="adm-msg" role="status"></p>' +
    '</section>' +
    '<aside class="cc-side">' +
    '<div class="cc-sec">지금 나오는 모습</div>' +
    '<div class="cc-now"><img id="ccNowImg" alt=""><b id="ccNowName"></b></div>' +
    '<div class="cc-sec" id="ccNextT">앞으로 5일</div><ol class="cc-next" id="ccNext"></ol>' +
    '<div class="cc-sec">설정 파일</div>' +
    '<div class="cc-acts"><button type="button" class="adm-btn soft" id="ccExp">내보내기</button><button type="button" class="adm-btn soft" id="ccImp">가져오기</button><button type="button" class="adm-btn ghost" id="ccReset">처음 설정으로</button></div>' +
    '<p class="adm-note small">파일에는 이 화면의 선택(표시 방식·누구·고정 모습·제외한 모습)만 들어 있어요. 다른 교실 기기에서 「가져오기」하면 같은 설정이 돼요.</p>' +
    '</aside></div>';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function render() {
    var J = D(); if (!J || !api) return;
    var P = J.prefs, w = P.who, auto = P.mode === 'auto', all = J.whoList(w), cur = J.currentVersion();
    Array.prototype.forEach.call(api.el.querySelectorAll('#ccMode .cc-b'), function (b) { var on = b.dataset.mode === P.mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    Array.prototype.forEach.call(api.el.querySelectorAll('#ccWho .cc-b'), function (b) { var on = b.dataset.who === w; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    $('#ccListT').textContent = auto ? '③ 매일 바꿀 때 돌아가는 모습 (누르면 넣고 빼요)' : '③ 내보낼 모습 고르기';
    var g = $('#ccGrid'); g.setAttribute('role', auto ? 'group' : 'radiogroup');
    g.innerHTML = all.map(function (v) {
      var on = auto ? P.excl.indexOf(v.id) < 0 : P.pin === v.id, isNow = cur && cur.id === v.id;
      return '<button type="button" class="cc-card' + (on ? ' on' : '') + (auto && !on ? ' off' : '') + '" data-id="' + v.id + '" role="' + (auto ? 'checkbox' : 'radio') + '" aria-checked="' + on + '">' +
        '<span class="cc-th"><img src="' + esc(J.urlOf(v)) + '" alt=""></span><span class="cc-nm">' + esc(v.label) + '</span>' +
        (v.wx ? '<small>날씨에 맞는 옷</small>' : '') + (isNow ? '<i class="cc-today">오늘</i>' : '') + '<i class="cc-mk" aria-hidden="true">' + (on ? '✓' : '') + '</i></button>';
    }).join('');
    $('#ccHint').textContent = auto
      ? (J.pool().length < 2 ? '지금은 한 가지만 들어 있어서 매일 같은 모습이에요. 두 가지 이상 넣으면 하루에 하나씩 바뀌어요.' : '체크한 ' + J.pool().length + '가지가 하루에 하나씩 순서를 섞어 돌아가요. 자정이 지나면 바뀌어요.')
      : '고른 모습이 날마다 그대로 나와요. 「자동」으로 바꾸면 다시 매일 바뀌어요.';
    $('#ccNowImg').src = J.poseUrl(); $('#ccNowName').textContent = (J.WHO[w] || '') + ' · ' + (cur ? cur.label : '');
    var nx = $('#ccNext'), t0 = J.today(), h = '';
    $('#ccNextT').textContent = auto ? '앞으로 5일' : '고정이라 날마다 같아요';
    for (var i = 0; i < 5; i++) {
      var d = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + i, 12), v = auto ? J.versionFor(d) : cur;
      h += '<li><span>' + (i === 0 ? '오늘' : (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')') + '</span><b>' + esc(v ? v.label : '') + '</b></li>';
    }
    nx.innerHTML = h;
  }

  function download() {
    var J = D(), t = J.today(), data = { app: 'jm-char', v: 1, at: new Date().toISOString(), prefs: J.dumpPrefs() };
    try {
      var blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = '정이무니_캐릭터설정_' + t.getFullYear() + pad(t.getMonth() + 1) + pad(t.getDate()) + '.json';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      msg('설정 파일을 내려받았어요.', 'ok');
    } catch (e) { msg('설정 파일을 만들지 못했어요.', 'bad'); }
  }
  function loadFile() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json'; inp.style.display = 'none'; document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var j = JSON.parse(String(r.result)); if (!j || j.app !== 'jm-char' || !j.prefs) throw new Error('bad');
          var p = j.prefs; D().setPrefs({ mode: p.mode, who: p.who, pin: p.pin, excl: p.excl, special: p.special });
          render(); msg('설정을 불러왔어요.', 'ok');
        } catch (e) { msg('이 파일은 불러올 수 없어요. 「내보내기」로 만든 캐릭터 설정 파일(.json)인지 확인해 주세요.', 'bad'); }
      };
      r.onerror = function () { msg('파일을 읽지 못했어요.', 'bad'); };
      r.readAsText(f);
    });
    inp.click();
  }

  var ext = {
    id: 'cc', label: '캐릭터', wide: true, html: HTML,
    init: function (a) {
      api = a;
      var root = api.el.querySelector('.adm-cc');
      root.addEventListener('click', function (ev) {
        var J = D(), P = J.prefs, b;
        if ((b = ev.target.closest('#ccMode [data-mode]'))) { J.setPrefs({ mode: b.dataset.mode }); msg(''); render(); return; }
        if ((b = ev.target.closest('#ccWho [data-who]'))) { J.setPrefs({ who: b.dataset.who }); msg(''); render(); return; }
        if ((b = ev.target.closest('.cc-card'))) {
          var id = b.dataset.id;
          if (P.mode === 'fixed') { J.setPrefs({ pin: id }); msg(''); }
          else {
            var ex = P.excl.slice(), i = ex.indexOf(id);
            if (i >= 0) ex.splice(i, 1);
            else { if (J.whoList(P.who).length - ex.length <= 1) { msg('하나는 남겨 두어야 해요.', 'bad'); return; } ex.push(id); }
            J.setPrefs({ excl: ex }); msg('');
          }
          render(); return;
        }
        if (ev.target.closest('#ccExp')) return download();
        if (ev.target.closest('#ccImp')) return loadFile();
        if (ev.target.closest('#ccReset')) { J.setPrefs({ mode: 'auto', who: 'both', pin: '', excl: [] }); render(); msg('처음 설정(자동·둘 다)으로 돌렸어요.', 'ok'); }
      });
    },
    show: function () { msg(''); render(); },
    sync: function () {}
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);
  global.JMCharAdmin = { render: render };
})(window);
