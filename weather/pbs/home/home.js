/* 집에서도(Step4) 화면. 독립 페이지(PBS 큰 창 Step4 단추가 새 탭으로 열어요, ?from=pbs 이면 「상황판으로」 단추).
   주소 꼬리: ?level=easy|normal|hard · ?date=2026-12-08 · ?sound=off. 스티커는 이 기기 안에만 남고 서버로 가지 않아요. */
(function () {
  'use strict';
  var H = window.JMHomeCore, level = 'easy', state = null, today = '';
  var UI = PBSUI({ key: 'jm-home', event: 'jm-home-event', pre: 'hm', getLevel: function () { return level; } });
  var Q = UI.Q, $ = UI.$, el = UI.el, rec = UI.rec, sfx = UI.sfx, setGuide = UI.setGuide;
  var LV = { easy: { label: '쉬움', say: '「스스로 먹었어요」 스티커를 눌러 붙여요.' }, normal: { label: '보통', say: '밥을 스스로 먹은 끼니를 눌러 스티커를 붙여요.' }, hard: { label: '어려움', say: '이번 주에 스스로 먹은 날에 스티커를 붙여요.' } };
  var STAR = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3l6.2 13.4 14.6 1.7-10.8 10 2.9 14.5L24 35.4 11.1 42.6 14 28.1 3.2 18.1l14.6-1.7z" fill="#ffc400" stroke="#e08a00" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  var TABLE = '<svg viewBox="0 0 120 80" aria-hidden="true"><rect x="8" y="34" width="104" height="10" rx="3" fill="#b9854a"/><rect x="16" y="44" width="8" height="30" fill="#8a5a24"/><rect x="96" y="44" width="8" height="30" fill="#8a5a24"/><rect x="30" y="22" width="60" height="12" rx="5" fill="#dfe6ee" stroke="#5a6773" stroke-width="2"/></svg>';
  var CARDS = [
    { t: '학교에서 썼어요', p: '오늘 급식에서 쓴 식사도구예요.', pic: '<img class="sp" alt="" src="../utensil/img/spoon.webp" onerror="this.remove()"><img class="sp" alt="" src="../utensil/img/chopsticks.webp" onerror="this.remove()">' },
    { t: '집 밥상에 놓아요', p: '식탁 위에 숟가락·젓가락을 스스로 챙겨요.', pic: TABLE },
    { t: '스스로 먹었어요', p: '숟가락·젓가락으로 스스로 먹고 스티커를 붙여요.', pic: STAR },
    { t: '가족에게 보여 줘요', p: '먹은 자리를 정리하고 스티커를 가족에게 보여 줘요.', pic: '<img alt="" src="../../img/mascot/mascot_idle.png" onerror="this.remove()">' }
  ];

  function save() { UI.lsSet('jm-home.state', JSON.stringify(state)); }
  function renderLevels() {
    var box = $('levels'); box.innerHTML = '';
    ['easy', 'normal', 'hard'].forEach(function (k, i) {
      var b = el('button', '', LV[k].label + '<small>' + '★'.repeat(i + 1) + '</small>'); b.type = 'button'; b.dataset.lv = k; b.setAttribute('aria-pressed', k === level ? 'true' : 'false');
      b.addEventListener('click', function () { if (k !== level) { level = k; UI.lsSet('jm-home.level', k); rec('hm_level'); render(true); } }); box.appendChild(b);
    });
  }
  function renderCards() {
    var box = $('cards'); box.innerHTML = '';
    CARDS.forEach(function (c, i) {
      var b = el('button', 'card', '<span class="no">' + (i + 1) + '</span><span class="pic">' + c.pic + '</span><h2></h2><p></p>'); b.type = 'button'; b.dataset.card = i + 1;
      b.querySelector('h2').textContent = c.t; b.querySelector('p').textContent = c.p; b.setAttribute('aria-label', (i + 1) + '. ' + c.t + '. ' + c.p);
      b.addEventListener('click', function () { sfx.tap(); rec('hm_card'); UI.speak(c.t + '. ' + c.p); }); box.appendChild(b);
    });
  }
  function stamp(label, on, isToday, onclick, aria) {
    var b = el('button', 'stamp' + (on ? ' on' : '') + (isToday ? ' today' : ''), STAR + '<span class="lb"></span>'); b.type = 'button'; b.querySelector('.lb').textContent = label;
    b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.setAttribute('aria-label', aria); b.addEventListener('click', onclick); return b;
  }
  function renderStamps() {
    var box = $('stamps'); box.innerHTML = ''; box.className = 'stamps ' + (level === 'easy' ? 'one' : level === 'normal' ? 'meals' : 'week');
    if (level === 'easy') box.appendChild(stamp('스스로 먹었어요', state.one, false, function () { press(0); }, '스스로 먹었어요 스티커'));
    else if (level === 'normal') H.MEALS.forEach(function (m, i) { box.appendChild(stamp(m, state.meals[i], false, function () { press(i); }, m + ' 스스로 먹었어요 스티커')); });
    else {
      var ti = H.dayIndex(today);
      H.DAYS.forEach(function (d, i) { box.appendChild(stamp(d, state.days[i], i === ti, function () { press(i); }, d + '요일 스스로 먹었어요 스티커' + (i === ti ? ' (오늘)' : ''))); });
      box.appendChild(el('div', 'wkinfo', '오늘은 파란 테두리 칸이에요. 다시 누르면 스티커가 떨어져요.'));
    }
  }
  function renderCheer() { var done = H.complete(state, level); $('cheer').hidden = !done; var c = document.querySelectorAll('.card'); if (c[3]) c[3].classList.toggle('hl', done); }
  function render(talk) { renderLevels(); renderStamps(); renderCheer(); setGuide(LV[level].say, '', talk ? LV[level].say : false); }

  function press(i) {
    var v = H.toggle(state, level, i); if (v == null) return; save();
    if (v) { sfx.star(); rec('hm_stamp', { n: H.count(state, level) }); } else { sfx.tap(); rec('hm_unstamp'); }
    renderStamps(); renderCheer();
    if (v && H.complete(state, level)) { sfx.done(); rec('hm_done'); setGuide('참 잘했어요! 약속을 지켰어요. 가족에게 보여 줘요.', 'ok', '참 잘했어요! 약속을 지켰어요. 가족에게 보여 줘요.'); }
    else if (v) setGuide('스티커를 붙였어요! ' + H.count(state, level) + ' / ' + H.total(level), 'ok', '스티커를 붙였어요!');
    else setGuide(LV[level].say, '', false);
  }

  function init() {
    UI.initBack(); UI.initSound();
    var dq = /^\d{4}-\d{2}-\d{2}$/.test(Q.get('date') || '') ? Q.get('date') : null; today = dq || H.todayOf(new Date());
    var saved = null; try { saved = JSON.parse(UI.lsGet('jm-home.state') || 'null'); } catch (e) {}
    state = H.normalize(saved, today); save();
    var lv = Q.get('level') || UI.lsGet('jm-home.level'); level = LV[lv] ? lv : 'easy';
    renderCards();
    $('printOpen').addEventListener('click', function () { $('sheet').hidden = false; rec('hm_sheet'); $('doPrint').focus(); });
    $('sheetClose').addEventListener('click', function () { $('sheet').hidden = true; });
    $('doPrint').addEventListener('click', function () { rec('hm_print'); window.print(); });
    rec('hm_open'); render(true);
  }
  window.JMHome = { events: UI.LOG.events, stats: UI.LOG.stats, state: function () { return { level: level, state: state, today: today }; } };
  init();
})();
