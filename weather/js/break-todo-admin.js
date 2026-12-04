/*
 * break-todo-admin.js — 관리 화면 「쉬는 시간 할 일」 탭 · 서울정문학교 상황판
 * ------------------------------------------------------------
 * js/break-todo.js(「쉬는 시간에 해야 할 일」 카드 창)의 설정을 한 곳에서 바꿔요. 관리 화면 비밀번호를 넣은 뒤에만 보여요(admin.js 의 NoticeAdminExt 방식).
 *   ① 켜기/끄기  ② 쉬는 시간 끝나기 몇 분 전에 끌지(기본 2분 — 그때부터 엉덩이 쿵 창)
 *   ③ 카드 3장의 글씨 · 말할 문장(비우면 카드 글씨 그대로) · 그림/영상 주소(비우면 기본)  ④ 지금 미리보기  ⑤ 처음 설정으로
 * 저장: 이 기기(localStorage jm-weather.breaktodo)에만. 비워 둔 칸은 config.js breakTodo 값(기본)을 덮어쓰지 않아요.
 * 저절로 꺼진다는 안내는 학생 화면에는 쓰지 않고 이 교사용 화면에만 써요.
 */
(function (global) {
  'use strict';
  var api = null;
  function B() { return global.JMBreakTodo; }
  function $(s) { return api.el.querySelector('.adm-bt ' + s); }
  function msg(t, k) { var m = $('#btMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (k ? ' ' + k : ''); } }

  var CARD = function (i) {
    return '<div class="bt-card" data-i="' + i + '"><span class="bt-no">' + (i + 1) + '</span><img alt="" class="bt-img">' +
      '<input type="text" class="bt-t" maxlength="14" aria-label="카드 ' + (i + 1) + ' 글씨">' +
      '<input type="text" class="bt-s" maxlength="60" placeholder="말할 문장 (비우면 카드 글씨 그대로)" aria-label="카드 ' + (i + 1) + ' 말할 문장">' +
      '<button type="button" class="bt-say">들어 보기</button>' +
      '<input type="url" class="bt-u" placeholder="그림·영상 주소 (비우면 기본  ·  https://…/영상.mp4  또는  그림 주소)" autocomplete="off" aria-label="카드 ' + (i + 1) + ' 그림·영상 주소">' +
      '<p class="bt-msg"></p></div>';
  };
  var HTML = '<div class="adm-bt">' +
    '<p class="adm-note">수업 사이 쉬는 시간이 시작되면 바로 왼쪽 위에 <b>「쉬는 시간에 해야 할 일」</b> 카드 3장이 떠요. 학생이 카드를 누르면 짧은 움직임(영상이 있으면 영상)과 함께 한국어로 말해 줘요(누를 때마다). 체크 표시는 없어요. 점심시간 앞뒤·등교·하교·쉬는 날에는 안 떠요. 이 기기에만 저장돼요.</p>' +
    '<div class="bt-row"><b>쉬는 시간 할 일 창 쓰기</b><label class="bt-sw"><input type="checkbox" id="btOn"> <span id="btOnT"></span></label></div>' +
    '<div class="bt-row"><b>사라지는 때</b><span>쉬는 시간 끝나기</span><input type="number" id="btEnd" min="0" max="10" step="1" aria-label="쉬는 시간 끝나기 몇 분 전에 끌지"> <span>분 전 (0~10, 기본 2)</span></div>' +
    '<p class="bt-hint">쉬는 시간이 시작되면 바로 뜨고, 정해 둔 때에 저절로 사라져요(학생 화면에는 이 안내가 나오지 않아요). 기본 2분이면 이어서 엉덩이 쿵 창(2분 전)과 공부 시간 준비 창(1분 전)이 떠요. 닫기(×)를 누르면 그 쉬는 시간엔 다시 안 떠요.</p>' +
    CARD(0) + CARD(1) + CARD(2) +
    '<p class="bt-hint">말할 문장 예: 「쉬는 시간이에요. 화장실에 가요.」 상황판 소리 설정에서 「모두 끄기」나 「음성 안내」가 꺼져 있으면 말하지 않고 말풍선만 보여요. 그림·영상 주소를 비우면 기본을 써요: <code>img/break/toilet · water · play .mp4</code> 영상이 있으면 누를 때 1번 재생하고, 없으면 정지 그림이 짧게 움직여요(유튜브 주소는 안 돼요).</p>' +
    '<div class="adm-actions"><button type="button" class="adm-btn main" id="btSave">저장</button><button type="button" class="adm-btn soft" id="btTest">지금 미리보기</button><button type="button" class="adm-btn ghost" id="btReset">처음 설정으로</button><span id="btMsg" class="adm-msg" role="status"></span></div>' +
    '<div class="bt-state" id="btState" role="status"></div>' +
    '</div>';

  function song() { try { var s = global.JMSong && JMSong.prefs(); return s ? { on: s.on, lead: s.lead } : null; } catch (e) { return null; } }
  function cardEl(i) { return api.el.querySelector('.adm-bt .bt-card[data-i="' + i + '"]'); }
  function render() {
    var J = B(); if (!J || !api) return;
    var P = J.prefs();
    $('#btOn').checked = P.on; $('#btOnT').textContent = P.on ? '켜짐' : '꺼짐'; if (global.JMCtl) JMCtl.mark($('#btOn'), 'breaktodo', $('#btOnT')); // 폰 관리자 앱이 정했으면 「관리자가 정함」
    $('#btEnd').value = P.end;
    P.cards.forEach(function (c, i) {
      var el = cardEl(i), m = J.media(c);
      var t = el.querySelector('.bt-t'), s = el.querySelector('.bt-s'), u = el.querySelector('.bt-u'), im = el.querySelector('.bt-img');
      if (document.activeElement !== t) t.value = c.title;
      if (document.activeElement !== s) s.value = c.say || '';
      if (document.activeElement !== u) u.value = c.src || '';
      s.placeholder = '말할 문장 (비우면 「' + c.title + '」)';
      if (im.getAttribute('src') !== m.still) im.setAttribute('src', m.still);
    });
    var st = $('#btState'), sg = song();
    st.className = 'bt-state' + (P.on ? ' ok' : '');
    var tail = '';
    if (sg && sg.on) tail = P.end > sg.lead ? ' 엉덩이 쿵 창(' + sg.lead + '분 전)보다 ' + (P.end - sg.lead) + '분 먼저 사라져요.'
      : P.end === sg.lead ? ' 사라지면 바로 엉덩이 쿵 창이 떠요(겹치는 시간 없음).'
      : ' 엉덩이 쿵 창(' + sg.lead + '분 전)과 ' + (sg.lead - P.end) + '분 함께 보여요.';
    st.textContent = !P.on ? '꺼져 있어요. 켜면 쉬는 시간이 시작될 때 카드 창이 떠요.'
      : '준비됐어요. 쉬는 시간이 시작되면 바로 뜨고, 끝나기 ' + P.end + '분 전에 사라져요.' + tail;
  }
  function collect() {
    var cards = [], bad = '';
    for (var i = 0; i < 3; i++) {
      var el = cardEl(i), u = el.querySelector('.bt-u').value.trim(), c = B().checkSrc(u);
      if (!c.ok && !bad) bad = '카드 ' + (i + 1) + ': ' + c.msg;
      cards.push({ title: el.querySelector('.bt-t').value, say: el.querySelector('.bt-s').value, src: c.ok ? u : '' });
    }
    return { cards: cards, bad: bad };
  }
  function save(quiet) {
    var k = collect();
    if (k.bad) { msg(k.bad, 'bad'); return false; }
    B().setPrefs({ on: $('#btOn').disabled ? B().prefs().on : $('#btOn').checked, end: $('#btEnd').value, cards: k.cards });
    render(); if (!quiet) msg('저장했어요.', 'ok');
    return true;
  }
  function listen(i) {
    var el = cardEl(i), t = el.querySelector('.bt-s').value.trim() || el.querySelector('.bt-t').value.trim();
    if (!t) return;
    var ok = B().say(t), why = B().speech.why;
    msg(ok ? '「' + t + '」' : why === 'sound-off' ? '상황판 소리 설정에서 「모두 끄기」나 「음성 안내」가 꺼져 있어서 말하지 않아요(학생 화면엔 말풍선만).'
      : why === 'no-korean-voice' || why === 'no-speech' ? '이 기기에는 한국어 목소리가 없어서 말풍선만 보여요.' : '지금은 말할 수 없어요.', ok ? 'ok' : 'bad');
  }

  var ext = {
    id: 'breaktodo', label: '쉬는 시간 할 일', wide: true, html: HTML,
    init: function (a) {
      api = a;
      var root = api.el.querySelector('.adm-bt');
      root.addEventListener('click', function (ev) {
        var J = B();
        var sb = ev.target.closest('.bt-say'); if (sb) return void listen(+sb.closest('.bt-card').dataset.i);
        if (ev.target.closest('#btSave')) return void save();
        if (ev.target.closest('#btTest')) {
          if (!save(true)) return;
          try { api.close(); } catch (e) {}
          setTimeout(function () { J.preview(); }, 260);
          return;
        }
        if (ev.target.closest('#btReset')) {
          if (!confirm('이 기기의 쉬는 시간 할 일 설정(켜기·시간·카드 글씨·말할 문장·그림 주소)을 처음으로 돌릴까요?')) return;
          var d = J.defaults();
          J.setPrefs({ on: d.on, end: d.end, cards: d.cards.map(function (c) { return { title: c.title, say: c.say, src: c.src }; }) });
          try { localStorage.removeItem('jm-weather.breaktodo'); } catch (e) {}
          render(); msg('처음 설정으로 돌렸어요.', 'ok');
        }
      });
      $('#btOn').addEventListener('change', function () { $('#btOnT').textContent = this.checked ? '켜짐' : '꺼짐'; });
      root.addEventListener('input', function (ev) {
        var u = ev.target.closest('.bt-u'); if (!u) return;
        var c = B().checkSrc(u.value), m = u.closest('.bt-card').querySelector('.bt-msg');
        m.textContent = c.msg; m.style.color = c.ok ? '' : '#B3261E';
      });
    },
    show: function () { msg(''); render(); },
    sync: function () {}
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);
})(window);
