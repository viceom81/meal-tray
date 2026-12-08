/*
 * utensil-mark.js — 급식판 차리기의 「오늘의 메뉴」 칸마다 작은 식사도구 표시(숟가락·젓가락·둘 다) · 기본 꺼짐
 * ------------------------------------------------------------------------------------------------
 * 도구 판정은 정문 PBS Step3 와 같은 표 한 곳을 같이 써요(복사 없음): ../weather/pbs/utensil/utensil.json + utensil-core.js(JMUtensilCore.toolOf).
 * 그림: ../weather/pbs/utensil/img/{spoon,chopsticks,both}.webp 실제 사진 → 없거나 못 불러오면 아래 선 그림으로 대체.
 * 쉬움(1단계)은 글자 없이 그림만, 보통·어려움은 그림 + 작은 글자(숟가락/젓가락/둘 다).
 * 켜짐/꺼짐: data/pbs-link.json 의 menuMark(기본 false). 이 기기만 미리 보기: 주소 뒤 ?utensilmark=on (정문만, 저장 안 함) · off 로 끄기.
 * 정문(프로필 pbsBoard)에서만 동작 — 배봉 등은 파일도 안 받아요. 앱은 안 고쳐요: 칸(.slot, 놓은 것만)에 표시만 덧붙여요(MutationObserver).
 */
(function (root) {
  'use strict';
  var BASE = '../weather/pbs/utensil/';
  var NAMES = { spoon: '숟가락', chopsticks: '젓가락', both: '둘 다' };
  var SVG = {
    spoon: '<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="17" rx="11" ry="14" fill="#fff" stroke="#6d4520" stroke-width="4"/><path d="M32 31v27" stroke="#6d4520" stroke-width="6" stroke-linecap="round"/></svg>',
    chopsticks: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 6l14 52M32 6l14 52" stroke="#6d4520" stroke-width="6" stroke-linecap="round" fill="none"/></svg>',
    both: '<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="20" cy="17" rx="9" ry="12" fill="#fff" stroke="#6d4520" stroke-width="4"/><path d="M20 29v29" stroke="#6d4520" stroke-width="5" stroke-linecap="round"/><path d="M40 6l8 52M50 6l8 52" stroke="#6d4520" stroke-width="5" stroke-linecap="round" fill="none"/></svg>'
  };
  function markHtml(tool, textOn) {
    return '<i class="umark" data-tool="' + tool + '" aria-hidden="true"><span class="uph"><img alt="" src="' + BASE + 'img/' + tool + '.webp" data-fb="' + tool + '"></span>' + (textOn ? '<b>' + NAMES[tool] + '</b>' : '') + '</i>';
  }
  function isOn(isJeongmun, qv, cfgOn) { if (!isJeongmun) return false; if (qv === 'off') return false; if (qv === 'on') return true; return cfgOn === true; }
  var api = { markHtml: markHtml, isOn: isOn, NAMES: NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  var doc = root && root.document; if (!doc || !doc.getElementById) return;
  var prof = root.JMSchool && root.JMSchool.profile; if (!(prof && prof.pbsBoard)) return;   // 정문만
  var qv = ''; try { qv = new URLSearchParams(root.location.search).get('utensilmark') || ''; } catch (e) {}
  if (qv === 'off') return;

  var T = null, core = null;
  function J(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function S(src) { return new Promise(function (ok, no) { var s = doc.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; doc.head.appendChild(s); }); }
  function decorate() {
    if (!T || !core) return;
    var st = doc.getElementById('stage'), app = root.JMTrayApp; if (!st || !app) return;
    var menus = app.menus(), slots = st.querySelectorAll('.slot'), lv = root.__tray && root.__tray.S.level;
    for (var i = 0; i < slots.length; i++) {
      var el = slots[i], m = menus[i], has = el.querySelector('.umark');
      if (!m || !el.classList.contains('filled')) { if (has) has.remove(); continue; }
      var tool = core.toolOf(m.name, T), text = lv !== 1;
      if (has && has.getAttribute('data-tool') === tool && !!has.querySelector('b') === text) continue;
      if (has) has.remove();
      el.insertAdjacentHTML('beforeend', markHtml(tool, text));
      var img = el.querySelector('.umark img');
      img.addEventListener('error', function (e) { var im = e.target; im.outerHTML = SVG[im.getAttribute('data-fb')]; }, { once: true });
      el.setAttribute('aria-label', (el.getAttribute('aria-label') || '') + '. 식사도구: ' + NAMES[tool]);
    }
  }
  var busy = false;
  function run() { if (busy) return; busy = true; try { decorate(); } finally { busy = false; } }
  function start() {
    var st = doc.getElementById('stage'); if (!st) return;
    new MutationObserver(function () { if (!busy) run(); }).observe(st, { childList: true });
    root.addEventListener('jm-tray-change', run); run();
  }
  var chain = qv === 'on' ? Promise.resolve(true) : (root.JMPbsLinkCfg || J('data/pbs-link.json').catch(function () { return null; })).then(function (j) { return !!j && j.menuMark === true; });
  chain.then(function (on) {
    if (!isOn(true, qv, on)) return;
    return Promise.all([J(BASE + 'utensil.json'), S(BASE + 'utensil-core.js')]).then(function (r) {
      T = r[0]; core = root.JMUtensilCore;
      if (!core || core.validate(T).length) { core = null; return; }   // 표가 이상하면 아무것도 안 해요
      start();
    });
  }).catch(function () {});
})(typeof window !== 'undefined' ? window : this);
