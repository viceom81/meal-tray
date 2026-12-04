/*
 * song-admin.js — 관리 화면 「쉬는 시간 동요」 탭 · 서울정문학교 상황판
 * ------------------------------------------------------------
 * js/song-break.js(쉬는 시간 동요 준비 창)의 설정을 한 곳에서 바꿔요. 관리 화면 비밀번호를 넣은 뒤에만 보여요(admin.js 의 NoticeAdminExt 방식).
 *   ① 켜기/끄기  ② 쉬는 시간 끝나기 몇 분 전부터 띄울지(기본 2분)  ③ 수업 시작 후 몇 분까지 떠 있을지(기본 5분)
 *   ④ 이름(창에 보이는 글씨, 기본 「엉덩이 쿵」)  ⑤ 영상 주소(유튜브 등) 또는 이 기기에 영상 파일 넣기  ⑥ 지금 재생해 보기
 * 저장: 이 기기(localStorage jm-weather.song · 영상 파일은 IndexedDB)에만. 공개 저장소에는 아무 영상도 올라가지 않아요(저작권).
 */
(function (global) {
  'use strict';
  var api = null;
  function S() { return global.JMSong; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(s) { return api.el.querySelector('.adm-sg ' + s); }
  function msg(t, k) { var m = $('#sgMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (k ? ' ' + k : ''); } }
  function size(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }

  var HTML = '<div class="adm-sg">' +
    '<p class="adm-note">동요는 쉬는 시간이 끝나고 수업을 시작하기 전에 불러요. 수업 사이 <b>쉬는 시간이 끝나기 조금 전</b>에 왼쪽 아래에 동요 창이 떠요. 누르면 전체 화면으로 재생되고, 끝나거나 닫으면 그 쉬는 시간엔 다시 안 떠요. 아무도 안 눌러도 <b>수업이 시작되고 정해 둔 시간</b>이 지나면 저절로 사라져요. 점심시간·하교·쉬는 날에는 안 떠요. 이 기기에만 저장돼요.</p>' +
    '<div class="sg-row"><b>동요 창 쓰기</b><label class="sg-sw"><input type="checkbox" id="sgOn"> <span id="sgOnT"></span></label></div>' +
    '<div class="sg-row"><b>동요 창이 뜨는 때</b><span>쉬는 시간 끝나기</span><input type="number" id="sgLead" min="0" max="10" step="1" aria-label="쉬는 시간 끝나기 몇 분 전"> <span>분 전부터 (0~10, 기본 2)</span></div>' +
    '<div class="sg-row"><b>사라지는 때</b><span>수업 시작 후</span><input type="number" id="sgAfter" min="0" max="30" step="1" aria-label="수업 시작 후 몇 분까지"> <span>분까지 (0~30, 기본 5)</span></div>' +
    '<p class="sg-hint">끝나기 0분 전이면 수업 시작 순간부터 떠요. 수업 시작 후 0분이면 수업이 시작되는 순간 사라져요. 쉬는 시간보다 길게 정하면 쉬는 시간이 시작될 때부터 떠요.</p>' +
    '<div class="sg-row"><b>창에 보일 이름</b><input type="text" id="sgTitle" maxlength="20" placeholder="엉덩이 쿵" aria-label="동요 이름"></div>' +
    '<div class="sg-row"><b>영상 주소</b><input type="url" id="sgUrl" placeholder="https://www.youtube.com/watch?v=…  또는  https://…/동요.mp4" autocomplete="off" aria-label="영상 주소"></div>' +
    '<p class="sg-hint" id="sgUrlHint">유튜브 영상 한 개의 주소 또는 .mp4/.webm 파일 주소를 넣어요. 저작권이 있는 영상은 공개 저장소에 올리지 않고 주소만 이 기기에 저장해요.</p>' +
    '<div class="sg-row"><b>영상 파일 (이 기기)</b><input type="file" id="sgFile" accept="video/*,audio/*" aria-label="영상 파일"> <button type="button" class="adm-btn ghost" id="sgFileDel" hidden>파일 지우기</button></div>' +
    '<p class="sg-hint">파일은 이 기기 브라우저 안에만 저장돼요(서버·저장소로 안 나가요). 파일을 넣으면 주소보다 파일이 먼저 재생돼요. 용량은 20~100MB 이내를 권해요.</p>' +
    '<p class="sg-file" id="sgFileInfo"></p>' +
    '<div class="adm-actions"><button type="button" class="adm-btn main" id="sgSave">저장</button><button type="button" class="adm-btn soft" id="sgTest">지금 재생해 보기</button><button type="button" class="adm-btn ghost" id="sgReset">처음 설정으로</button><span id="sgMsg" class="adm-msg" role="status"></span></div>' +
    '<div class="sg-state" id="sgState" role="status"></div>' +
    '</div>';

  function render() {
    var J = S(); if (!J || !api) return;
    var P = J.prefs(), has = !!J.source();
    $('#sgOn').checked = P.on; $('#sgOnT').textContent = P.on ? '켜짐' : '꺼짐'; if (global.JMCtl) JMCtl.mark($('#sgOn'), 'song', $('#sgOnT')); // 폰 관리자 앱이 정했으면 「관리자가 정함」
    $('#sgLead').value = P.lead; $('#sgAfter').value = P.after; $('#sgTitle').value = P.title;
    if (document.activeElement !== $('#sgUrl')) $('#sgUrl').value = P.url;
    $('#sgFileDel').hidden = !P.file;
    $('#sgFileInfo').textContent = P.file ? '넣어 둔 파일: ' + P.file.name + (P.file.size ? ' (' + size(P.file.size) + ')' : '') : '넣어 둔 파일이 없어요.';
    var st = $('#sgState');
    st.className = 'sg-state' + (has && P.on ? ' ok' : '');
    st.textContent = !has ? '영상 주소가 필요해요. 위에 유튜브 주소를 넣거나 영상 파일을 넣으면 쉬는 시간마다 동요 창이 떠요. (지금은 아무것도 안 떠요)'
      : !P.on ? '꺼져 있어요. 켜면 쉬는 시간이 끝나기 ' + P.lead + '분 전부터 동요 창이 떠요.'
      : '준비됐어요. 쉬는 시간이 끝나기 ' + P.lead + '분 전부터 수업 시작 후 ' + P.after + '분까지 동요 창이 떠요.';
  }
  function save(quiet) {
    var J = S(), u = $('#sgUrl').value.trim(), c = J.checkUrl(u);
    if (!c.ok) { msg(c.msg, 'bad'); return false; }
    J.setPrefs({ on: $('#sgOn').disabled ? J.prefs().on : $('#sgOn').checked, lead: $('#sgLead').value, after: $('#sgAfter').value, title: $('#sgTitle').value, url: u });
    render(); if (!quiet) msg('저장했어요.' + (c.msg ? ' ' + c.msg : ''), 'ok');
    return true;
  }

  var ext = {
    id: 'song', label: '쉬는 시간 동요', wide: true, html: HTML,
    init: function (a) {
      api = a;
      var root = api.el.querySelector('.adm-sg');
      root.addEventListener('click', function (ev) {
        var J = S();
        if (ev.target.closest('#sgSave')) return void save();
        if (ev.target.closest('#sgTest')) {
          if (!save(true)) return;
          if (!J.testPlay()) msg('먼저 영상 주소를 넣거나 영상 파일을 넣어 주세요.', 'bad'); else msg('');
          return;
        }
        if (ev.target.closest('#sgFileDel')) { J.clearFile().then(function () { render(); msg('넣어 둔 파일을 지웠어요.', 'ok'); }); return; }
        if (ev.target.closest('#sgReset')) {
          if (!confirm('이 기기의 동요 설정(주소·켜기·시간)을 처음으로 돌릴까요? 넣어 둔 영상 파일은 그대로예요.')) return;
          var d = J.defaults(); J.setPrefs({ on: d.on, lead: d.lead, after: d.after, url: d.url, title: d.title }); render(); msg('처음 설정으로 돌렸어요.', 'ok');
        }
      });
      $('#sgOn').addEventListener('change', function () { $('#sgOnT').textContent = this.checked ? '켜짐' : '꺼짐'; });
      $('#sgUrl').addEventListener('input', function () { var c = S().checkUrl(this.value); var h = $('#sgUrlHint'); h.textContent = c.msg || h.dataset.def; h.style.color = c.ok ? '' : '#B3261E'; });
      $('#sgUrlHint').dataset.def = $('#sgUrlHint').textContent;
      $('#sgFile').addEventListener('change', function () {
        var f = this.files && this.files[0]; this.value = ''; if (!f) return;
        if (!/^(video|audio)\//.test(f.type) && !/\.(mp4|webm|m4v|mov|mp3|m4a|ogg|wav)$/i.test(f.name)) { msg('영상(.mp4 · .webm) 또는 소리(.mp3) 파일을 골라 주세요.', 'bad'); return; }
        if (f.size > 400 * 1048576) { msg('파일이 너무 커요(400MB 이하로 줄여 주세요).', 'bad'); return; }
        msg('이 기기에 저장하는 중…');
        S().putFile(f, f.name).then(function () { render(); msg('이 기기에 넣었어요. 「지금 재생해 보기」로 확인해 보세요.', 'ok'); }, function () { msg('이 기기(브라우저)에 저장하지 못했어요. 시크릿 창이거나 저장 공간이 부족할 수 있어요. 영상 주소로 넣어 주세요.', 'bad'); });
      });
    },
    show: function () { msg(''); render(); },
    sync: function () {}
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);
})(window);
