/* gate.js — 학교별 입구 화면. weather/schools/index.json(+각 <id>.json)을 읽어 카드를 그려요. 학교 목록을 여기에 적지 않아요.
 * 학교 한 곳의 자료가 틀려도 그 학교 카드만 줄어들어요(카드마다 따로 만들고 따로 불러와요). */
(function (g) {
  'use strict';
  var E = g.JMEntrances, BASE = '../../', $ = function (id) { return document.getElementById(id); };
  // 허브 앱 창(설치 앱) 안에서 상황판을 같은 창에 열면 허브 창이 상황판으로 바뀌어 돌아올 길이 없어요 → 앱 창에서는 새 창으로 열어요.
  var APP = (function () { try { return g.matchMedia('(display-mode: standalone)').matches || g.matchMedia('(display-mode: minimal-ui)').matches || g.navigator.standalone === true; } catch (e) { return false; } })();
  function getJson(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function draw(c) {
    var li = el('li', 'card'); li.setAttribute('data-school', c.id);
    var top = el('div', 'top');
    if (c.mascot) { var im = el('img'); im.src = BASE + 'weather/img/mascot/mascot_idle.png'; im.alt = ''; top.appendChild(im); } else top.appendChild(el('span', 'emo', '🏫'));
    var t = el('div'); t.appendChild(el('h2', '', c.name)); t.appendChild(el('span', 'id', c.id)); top.appendChild(t); li.appendChild(top);
    c.links.forEach(function (l) { var a = el('a', 'btn' + (l.main ? ' main' : ''), l.icon + ' ' + l.label); a.href = l.href; if (APP) { a.target = '_blank'; a.rel = 'noopener'; } li.appendChild(a); });
    if (c.via.length) { li.appendChild(el('p', 'via-t', '상황판 안에서 열려요')); var u = el('ul', 'via'); c.via.forEach(function (v) { u.appendChild(el('li', 'chip', v.icon + ' ' + v.label)); }); li.appendChild(u); }
    if (!c.profileOk) li.appendChild(el('p', 'via-t', '학교 정보를 못 불러와 기본 입구만 보여요.'));
    return li;
  }
  function note(t) { var n = $('note'); n.textContent = t; n.hidden = false; }
  function run() {
    var list = $('list');
    getJson(BASE + 'weather/schools/index.json').then(function (ix) { return ix; }, function () { return null; }).then(function (ix) {
      var def = (ix && ix.default) || E.DEFAULT_ID, ss = ix ? E.schools(ix) : [];
      if (!ss.length) { note('학교 목록을 못 불러왔어요. 정문 입구만 보여요.'); ss = [{ id: E.DEFAULT_ID, name: '서울정문학교', short: '정문', boardName: '정문학교 상황판', board: 'weather/?school=jeongmun' }]; def = E.DEFAULT_ID; }
      list.textContent = '';
      ss.forEach(function (s) {
        var li = null, slot = el('li', 'empty', s.name || s.id); list.appendChild(slot);   // 자리를 먼저 잡아 순서를 지켜요
        function put(p) { try { li = draw(E.card(s, p, BASE, def)); } catch (e) { li = draw(E.card({ id: s.id, name: s.name }, null, BASE, def)); } list.replaceChild(li, slot); }
        getJson(BASE + E.profilePath(s)).then(put, function () { put(null); });
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})(window);
