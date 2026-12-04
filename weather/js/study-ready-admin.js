/*
 * study-ready-admin.js — 관리 화면 「공부 시간 준비」 탭 · 서울정문학교 상황판
 * ------------------------------------------------------------
 * js/study-ready.js(「공부 시간에 해야 할 일」 카드 창)의 설정을 한 곳에서 바꿔요. 관리 화면 비밀번호를 넣은 뒤에만 보여요(admin.js 의 NoticeAdminExt 방식).
 *   ① 켜기/끄기  ② 쉬는 시간 끝나기 몇 분 전부터(기본 1분)  ③ 수업 시작 후 몇 분까지(기본 5분, 아무도 안 눌러도 이때 저절로 사라져요)
 *   ④ 카드 3장의 글씨와 그림/영상 주소(비우면 기본)  ⑤ 지금 미리보기  ⑥ 처음 설정으로
 * 저장: 이 기기(localStorage jm-weather.studyready)에만. 비워 둔 칸은 config.js studyReady 값(기본)을 덮어쓰지 않아요.
 * 조작이 없으면 저절로 닫힌다는 안내는 학생 화면에는 쓰지 않고 이 교사용 화면에만 써요.
 */
(function (global) {
  'use strict';
  var api = null;
  function S() { return global.JMStudyReady; }
  function $(s) { return api.el.querySelector('.adm-sr ' + s); }
  function msg(t, k) { var m = $('#srMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (k ? ' ' + k : ''); } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var CARD = function (i) {
    return '<div class="sr-card" data-i="' + i + '"><span class="sr-no">' + (i + 1) + '</span><img alt="" class="sr-img">' +
      '<input type="text" class="sr-t" maxlength="14" aria-label="카드 ' + (i + 1) + ' 글씨">' +
      '<input type="url" class="sr-u" placeholder="비우면 기본  ·  https://…/영상.mp4  또는  그림 주소" autocomplete="off" aria-label="카드 ' + (i + 1) + ' 그림·영상 주소">' +
      '<p class="sr-msg"></p></div>';
  };
  var HTML = '<div class="adm-sr">' +
    '<p class="adm-note">쉬는 시간이 끝나기 조금 전에 왼쪽(엉덩이 쿵 창 바로 위)에 <b>「공부 시간에 해야 할 일」</b> 카드 3장이 떠요. 학생이 카드를 누르면 파란 O 가 찍히고, 셋 다 찍으면 정이·무니가 「준비 완료!」 하고 칭찬한 뒤 창이 접혀요. 엉덩이 쿵 창과는 따로라서 한쪽을 닫아도 다른 쪽은 그대로예요. 점심시간 앞뒤·등교·하교·쉬는 날에는 안 떠요. 이 기기에만 저장돼요.</p>' +
    '<div class="sr-row"><b>공부 시간 준비 창 쓰기</b><label class="sr-sw"><input type="checkbox" id="srOn"> <span id="srOnT"></span></label></div>' +
    '<div class="sr-row"><b>창이 뜨는 때</b><span>쉬는 시간 끝나기</span><input type="number" id="srLead" min="0" max="10" step="1" aria-label="쉬는 시간 끝나기 몇 분 전"> <span>분 전부터 (0~10, 기본 1)</span></div>' +
    '<div class="sr-row"><b>사라지는 때</b><span>수업 시작 후</span><input type="number" id="srAfter" min="0" max="30" step="1" aria-label="수업 시작 후 몇 분까지"> <span>분까지 (0~30, 기본 5)</span></div>' +
    '<p class="sr-hint">아무도 끄지 않으면 <b>수업이 시작되고 정해 둔 시간</b>이 지나서 저절로 사라져요(매번). 학생 화면에는 이 안내가 나오지 않아요. 닫기(×)나 「준비 완료」로 끝내면 그 쉬는 시간엔 다시 안 떠요.</p>' +
    CARD(0) + CARD(1) + CARD(2) +
    '<p class="sr-hint">그림·영상 주소를 비우면 기본을 써요: <code>img/ready/seat · look · book .mp4</code> 영상이 있으면 소리 없이 반복 재생하고, 없으면 정지 그림에 가벼운 움직임을 줘요. 주소는 https:// 또는 이 사이트 안의 경로이고, 영상은 .mp4 · .webm 파일이에요(유튜브 주소는 안 돼요).</p>' +
    '<div class="adm-actions"><button type="button" class="adm-btn main" id="srSave">저장</button><button type="button" class="adm-btn soft" id="srTest">지금 미리보기</button><button type="button" class="adm-btn ghost" id="srReset">처음 설정으로</button><span id="srMsg" class="adm-msg" role="status"></span></div>' +
    '<div class="sr-state" id="srState" role="status"></div>' +
    '</div>';

  function songLead() { try { var s = global.JMSong && JMSong.prefs(); return s ? { on: s.on, lead: s.lead } : null; } catch (e) { return null; } }
  function render() {
    var J = S(); if (!J || !api) return;
    var P = J.prefs();
    $('#srOn').checked = P.on; $('#srOnT').textContent = P.on ? '켜짐' : '꺼짐'; if (global.JMCtl) JMCtl.mark($('#srOn'), 'studyready', $('#srOnT')); // 폰 관리자 앱이 정했으면 「관리자가 정함」
    $('#srLead').value = P.lead; $('#srAfter').value = P.after;
    P.cards.forEach(function (c, i) {
      var el = api.el.querySelector('.adm-sr .sr-card[data-i="' + i + '"]'), m = J.media(c);
      var t = el.querySelector('.sr-t'), u = el.querySelector('.sr-u'), im = el.querySelector('.sr-img');
      if (document.activeElement !== t) t.value = c.title;
      if (document.activeElement !== u) u.value = c.src || '';
      if (im.getAttribute('src') !== m.still) im.setAttribute('src', m.still);
    });
    var st = $('#srState'), sg = songLead();
    st.className = 'sr-state' + (P.on ? ' ok' : '');
    var tail = sg && sg.on ? ' 엉덩이 쿵 창은 ' + sg.lead + '분 전부터라서, ' + (P.lead < sg.lead ? sg.lead - P.lead + '분 뒤부터 두 창이 함께 보여요.' : P.lead === sg.lead ? '두 창이 같이 떠요.' : '이 창이 쿵 창보다 먼저 떠요(보통은 쿵 창이 먼저예요).') : '';
    st.textContent = !P.on ? '꺼져 있어요. 켜면 쉬는 시간이 끝나기 ' + P.lead + '분 전부터 카드 창이 떠요.'
      : '준비됐어요. 쉬는 시간이 끝나기 ' + P.lead + '분 전부터 수업 시작 후 ' + P.after + '분까지 떠요.' + tail;
  }
  function collect() {
    var cards = [], bad = '';
    for (var i = 0; i < 3; i++) {
      var el = api.el.querySelector('.adm-sr .sr-card[data-i="' + i + '"]');
      var u = el.querySelector('.sr-u').value.trim(), c = S().checkSrc(u);
      if (!c.ok && !bad) bad = '카드 ' + (i + 1) + ': ' + c.msg;
      cards.push({ title: el.querySelector('.sr-t').value, src: c.ok ? u : null });
    }
    return { cards: cards, bad: bad };
  }
  function save(quiet) {
    var J = S(), k = collect();
    if (k.bad) { msg(k.bad, 'bad'); return false; }
    J.setPrefs({ on: $('#srOn').disabled ? J.prefs().on : $('#srOn').checked, lead: $('#srLead').value, after: $('#srAfter').value, cards: k.cards.map(function (c) { return { title: c.title, src: c.src == null ? '' : c.src }; }) });
    render(); if (!quiet) msg('저장했어요.', 'ok');
    return true;
  }

  var ext = {
    id: 'studyready', label: '공부 시간 준비', wide: true, html: HTML,
    init: function (a) {
      api = a;
      var root = api.el.querySelector('.adm-sr');
      root.addEventListener('click', function (ev) {
        var J = S();
        if (ev.target.closest('#srSave')) return void save();
        if (ev.target.closest('#srTest')) {
          if (!save(true)) return;
          try { api.close(); } catch (e) {}
          setTimeout(function () { J.preview(); }, 260);
          return;
        }
        if (ev.target.closest('#srReset')) {
          if (!confirm('이 기기의 공부 시간 준비 설정(켜기·시간·카드 글씨·그림 주소)을 처음으로 돌릴까요?')) return;
          var d = J.defaults();
          J.setPrefs({ on: d.on, lead: d.lead, after: d.after, cards: d.cards.map(function (c) { return { title: c.title, src: c.src }; }) });
          try { localStorage.removeItem('jm-weather.studyready'); } catch (e) {}
          render(); msg('처음 설정으로 돌렸어요.', 'ok');
        }
      });
      $('#srOn').addEventListener('change', function () { $('#srOnT').textContent = this.checked ? '켜짐' : '꺼짐'; });
      root.addEventListener('input', function (ev) {
        var u = ev.target.closest('.sr-u'); if (!u) return;
        var c = S().checkSrc(u.value), m = u.closest('.sr-card').querySelector('.sr-msg');
        m.textContent = c.msg; m.style.color = c.ok ? '' : '#B3261E';
      });
    },
    show: function () { msg(''); render(); },
    sync: function () {}
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);
})(window);
