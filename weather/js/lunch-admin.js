/*
 * lunch-admin.js — 관리 화면 「점심시간 영상」 탭 · 서울정문학교 상황판
 * ------------------------------------------------------------
 * js/lunch-break.js(점심시간 남은 시간 + 후반 양치·청결 영상 창)의 설정을 한 곳에서 바꿔요. 관리 화면 비밀번호를 넣은 뒤에만 보여요(admin.js 의 NoticeAdminExt 방식).
 *   ① 영상 창 켜기/끄기  ② 남은 시간 표시 켜기/끄기  ③ 후반 길이(점심이 끝나기 몇 분 전부터 영상 창을 띄울지, 기본 20분)  ④ 이어 보기 기본값
 *   ⑤ 영상 목록: 주소 붙여넣기로 추가 · 삭제 · 위/아래 순서(최대 12개)  ⑥ 지금 재생해 보기
 * 저장: 이 기기(localStorage jm-weather.lunch)에만. 목록을 비우거나 config.js 목록과 같게 두면 저장하지 않고 config 공통 목록을 따라가요(빈 값이 config 를 덮어쓰지 않아요).
 */
(function (global) {
  'use strict';
  var api = null, list = [];
  function L() { return global.JMLunch; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(s) { return api.el.querySelector('.adm-lv ' + s); }
  function msg(t, k) { var m = $('#lvMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (k ? ' ' + k : ''); } }
  function dur(sec) { return sec ? Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2) : ''; }

  var HTML = '<div class="adm-sg adm-lv">' +
    '<p class="adm-note">점심시간(시정표의 「점심시간」) 동안 화면 위쪽에 <b>「점심시간 N분 남았어요」</b>가 떠요. 점심이 끝나기 정해 둔 시간 전부터(후반) 왼쪽 아래에 <b>양치·청결 영상 창</b>이 더 떠요. 카드를 누르면 전체 화면으로 재생되고, 끝나면 다음 영상이 이어져요. 아무도 안 눌러도 점심시간이 끝나면 저절로 사라져요. 쉬는 날에는 안 떠요. 이 기기에만 저장돼요.</p>' +
    '<div class="sg-row"><b>영상 창 쓰기</b><label class="sg-sw"><input type="checkbox" id="lvOn"> <span id="lvOnT"></span></label></div>' +
    '<div class="sg-row"><b>남은 시간 표시</b><label class="sg-sw"><input type="checkbox" id="lvClock"> <span id="lvClockT"></span></label></div>' +
    '<div class="sg-row"><b>후반 길이</b><span>점심이 끝나기</span><input type="number" id="lvLast" min="5" max="45" step="1" aria-label="후반 길이(분)"> <span>분 전부터 영상 창 (5~45, 기본 20)</span></div>' +
    '<p class="sg-hint" id="lvLastHint"></p>' +
    '<div class="sg-row"><b>이어 보기</b><label class="sg-sw"><input type="checkbox" id="lvNext"> <span id="lvNextT"></span></label><span>영상이 끝나면 다음 영상을 이어서 틀어요(전체 화면에서도 바꿀 수 있어요).</span></div>' +
    '<div class="sg-row"><b>영상 목록</b><span id="lvCount"></span></div>' +
    '<ul class="lv-list" id="lvList"></ul>' +
    '<div class="sg-row lv-add"><b>영상 추가</b><input type="url" id="lvUrl" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off" aria-label="영상 주소"></div>' +
    '<div class="sg-row lv-add"><b></b><input type="text" id="lvTitle" maxlength="24" placeholder="창에 보일 이름(예: 손씻기송)" aria-label="영상 이름"> <select id="lvCat" aria-label="분류"></select> <button type="button" class="adm-btn soft" id="lvAdd">추가</button></div>' +
    '<p class="sg-hint" id="lvUrlHint">유튜브 영상 한 개의 주소를 붙여 넣어요(재생목록 주소는 안 돼요). 영상 파일은 저장소에 올라가지 않고 주소만 이 기기에 저장돼요. 퍼가기가 막힌 영상은 재생되지 않을 수 있어요(「지금 재생해 보기」로 확인).</p>' +
    '<div class="adm-actions"><button type="button" class="adm-btn main" id="lvSave">저장</button><button type="button" class="adm-btn soft" id="lvTest">첫 영상 재생해 보기</button><button type="button" class="adm-btn ghost" id="lvReset">처음 목록·설정으로</button><span id="lvMsg" class="adm-msg" role="status"></span></div>' +
    '<div class="sg-state" id="lvState" role="status"></div>' +
    '</div>';

  function renderList() {
    var ul = $('#lvList');
    ul.innerHTML = list.length ? list.map(function (v, i) {
      return '<li data-i="' + i + '"><span class="lv-n">' + (i + 1) + '</span><span class="lv-t">' + esc(v.title) + '<small>' + esc(v.id) + (v.sec ? ' · ' + dur(v.sec) : '') + '</small></span><span class="lv-c">' + esc(L().cats[v.cat]) + '</span>' +
        '<button type="button" class="lv-b" data-a="up" aria-label="위로"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="lv-b" data-a="dn" aria-label="아래로"' + (i < list.length - 1 ? '' : ' disabled') + '>↓</button><button type="button" class="lv-b" data-a="del" aria-label="삭제">삭제</button></li>';
    }).join('') : '<li class="lv-empty">목록이 비어 있어요. 저장하면 처음(config.js) 목록을 써요.</li>';
    $('#lvCount').textContent = list.length + '개 (최대 12개)';
  }
  function render() {
    var J = L(); if (!J || !api) return;
    var P = J.prefs(); list = P.videos.slice();
    $('#lvOn').checked = P.on; $('#lvOnT').textContent = P.on ? '켜짐' : '꺼짐'; if (global.JMCtl) JMCtl.mark($('#lvOn'), 'lunch', $('#lvOnT')); // 폰 관리자 앱이 정했으면 「관리자가 정함」
    $('#lvClock').checked = P.clock; $('#lvClockT').textContent = P.clock ? '켜짐' : '꺼짐';
    $('#lvNext').checked = P.next; $('#lvNextT').textContent = P.next ? '켜짐' : '꺼짐';
    $('#lvLast').value = P.last;
    renderList(); state();
  }
  function state() {
    var J = L(), on = $('#lvOn').checked, last = +$('#lvLast').value || 20;
    $('#lvLastHint').textContent = '점심시간 50분(초등 11:20~12:10)이면 앞 ' + Math.max(0, 50 - last) + '분은 밥 먹는 시간, 뒤 ' + Math.min(50, last) + '분에 영상 창이 떠요.';
    var st = $('#lvState'); st.className = 'sg-state' + (on && list.length ? ' ok' : '');
    st.textContent = !list.length ? '영상이 없어서 영상 창은 안 떠요(남은 시간만 표시돼요).'
      : !on ? '영상 창은 꺼져 있어요(남은 시간 표시는 따로 켜고 끌 수 있어요).'
      : '준비됐어요. 점심이 끝나기 ' + last + '분 전부터 영상 ' + list.length + '개가 창에 떠요.';
  }
  function collect() { return { on: $('#lvOn').disabled ? L().prefs().on : $('#lvOn').checked, clock: $('#lvClock').checked, last: $('#lvLast').value, next: $('#lvNext').checked, videos: list }; }
  function save(quiet) { L().setPrefs(collect()); render(); if (!quiet) msg('저장했어요.', 'ok'); return true; }

  var ext = {
    id: 'lunch', label: '점심시간 영상', wide: true, html: HTML,
    init: function (a) {
      api = a;
      var cat = $('#lvCat'); Object.keys(L().cats).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = L().cats[k]; cat.appendChild(o); });
      var root = api.el.querySelector('.adm-lv');
      root.addEventListener('click', function (ev) {
        var J = L(), b = ev.target.closest('.lv-b');
        if (b) {
          var i = +b.closest('li').dataset.i, k = b.dataset.a;
          if (k === 'del') list.splice(i, 1);
          else if (k === 'up' && i > 0) { var t = list[i]; list[i] = list[i - 1]; list[i - 1] = t; }
          else if (k === 'dn' && i < list.length - 1) { var u = list[i]; list[i] = list[i + 1]; list[i + 1] = u; }
          renderList(); state(); msg('고친 뒤 「저장」을 눌러 주세요.'); return;
        }
        if (ev.target.closest('#lvAdd')) {
          var c = J.checkUrl($('#lvUrl').value);
          if (!c.ok) { msg(c.msg, 'bad'); return; }
          if (list.length >= 12) { msg('영상은 12개까지 넣을 수 있어요.', 'bad'); return; }
          if (list.some(function (v) { return v.id === c.id; })) { msg('이미 목록에 있는 영상이에요.', 'bad'); return; }
          list.push({ id: c.id, title: $('#lvTitle').value.trim() || '영상', cat: $('#lvCat').value, sec: 0 });
          $('#lvUrl').value = ''; $('#lvTitle').value = ''; renderList(); state(); msg('목록에 넣었어요. 「저장」을 눌러 주세요.', 'ok'); return;
        }
        if (ev.target.closest('#lvSave')) return void save();
        if (ev.target.closest('#lvTest')) { save(true); if (!J.testPlay(0)) msg('먼저 영상을 넣어 주세요.', 'bad'); else msg(''); return; }
        if (ev.target.closest('#lvReset')) {
          if (!confirm('이 기기의 점심시간 영상 설정(목록·켜기·시간)을 처음(config.js)으로 돌릴까요?')) return;
          var d = J.defaults(); J.setPrefs({ on: d.on, clock: d.clock, last: d.last, next: d.next, videos: [] }); render(); msg('처음 설정으로 돌렸어요.', 'ok');
        }
      });
      [['#lvOn', '#lvOnT'], ['#lvClock', '#lvClockT'], ['#lvNext', '#lvNextT']].forEach(function (p) { $(p[0]).addEventListener('change', function () { $(p[1]).textContent = this.checked ? '켜짐' : '꺼짐'; state(); }); });
      $('#lvLast').addEventListener('input', state);
      $('#lvUrl').addEventListener('input', function () { var h = $('#lvUrlHint'); if (!h.dataset.def) h.dataset.def = h.textContent; var v = this.value.trim(), c = L().checkUrl(v); h.textContent = !v ? h.dataset.def : c.msg; h.style.color = !v || c.ok ? '' : '#B3261E'; });
    },
    show: function () { msg(''); render(); },
    sync: function () {}
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);
})(window);
