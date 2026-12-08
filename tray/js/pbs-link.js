/*
 * pbs-link.js — 급식판 차리기 → 정문 PBS Step3 「숟가락·젓가락 나누기」 진입점 (기본 꺼짐)
 * ------------------------------------------------------------------------------------------------
 * 켜짐/꺼짐은 data/pbs-link.json 의 enabled 한 곳(기본 false). 꺼져 있으면 화면에 아무것도 나타나지 않아요(단추는 hidden 그대로).
 * 정문 프로필(pbsBoard 가 있는 학교)에서만 json 을 받아요 → 배봉초 등 다른 학교는 요청도 0, 단추도 없어요.
 * 미리 보기(한 기기, 저장 안 함): 주소 뒤 ?pbslink=on (정문만) · ?pbslink=off 로 끄기.
 * 단추를 누르면: ../weather/pbs/utensil/?from=tray&date=<보고 있는 날>&level=<쉬움|보통|어려움 = easy|normal|hard>
 *   (같은 창 안에서 이동. 급식판 차리기가 상황판 안 창이면 그 창 안에서 열려요.) 오늘 날짜는 date 를 붙이지 않아요.
 * 앱은 window.JMTrayApp.ymd() 와 window.__tray.S.level 만 읽어요(앱 코드는 안 고쳐요).
 */
(function (root) {
  'use strict';
  var DATA = 'data/pbs-link.json';
  var LV = { 1: 'easy', 2: 'normal', 3: 'hard', 4: 'hard' };
  function safeBase(u) { return /^\.\.\/weather\/pbs\/[a-z0-9-]+\/$/.test(String(u || '')) ? u : ''; }
  // 순수 함수(시험용): 급식판 → Step3 주소
  function buildUrl(base, ymd, today, step) {
    base = safeBase(base); if (!base) return '';
    var q = ['from=tray'];
    if (/^\d{8}$/.test(ymd || '') && ymd !== today) q.push('date=' + ymd.slice(0, 4) + '-' + ymd.slice(4, 6) + '-' + ymd.slice(6));
    if (LV[step]) q.push('level=' + LV[step]);
    return base + '?' + q.join('&');
  }
  // 켜짐 판단(순수): 정문 프로필이 있고, 주소 값이 on 이거나(off 면 끔) json enabled 가 true
  function isOn(isJeongmun, qv, jsonEnabled) { if (!isJeongmun) return false; if (qv === 'off') return false; if (qv === 'on') return true; return jsonEnabled === true; }
  var api = { buildUrl: buildUrl, isOn: isOn, safeBase: safeBase };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  var doc = root && root.document; if (!doc || !doc.getElementById) return;

  var prof = root.JMSchool && root.JMSchool.profile, isJm = !!(prof && prof.pbsBoard);
  if (!isJm) return;                                   // 정문 외 학교: 아무것도 받지도 보이지도 않아요
  var btn = doc.getElementById('pbsUtensil'); if (!btn) return;
  var qv = ''; try { qv = new URLSearchParams(root.location.search).get('pbslink') || ''; } catch (e) {}
  function href() {
    var S = root.__tray && root.__tray.S, app = root.JMTrayApp;
    var ymd = app && app.ymd ? app.ymd() : '', today = S && S.today || '';
    return buildUrl(btn.getAttribute('data-base'), ymd, today, S && S.level);
  }
  function paint() { var u = href(); if (u) btn.setAttribute('href', u); }
  function show(cfg) {
    var base = safeBase(cfg && cfg.utensil); if (!base) return;
    btn.setAttribute('data-base', base);
    var lab = String(cfg.label || '식사도구 활동').slice(0, 12);
    btn.querySelector('span').textContent = lab; btn.setAttribute('aria-label', lab + ': 숟가락 젓가락 나누기');
    paint(); btn.hidden = false;
    root.addEventListener('jm-tray-change', paint);
    btn.addEventListener('click', function (e) { var u = href(); if (!u) { e.preventDefault(); return; } btn.setAttribute('href', u); });
  }
  if (qv === 'off') return;
  var fixed = qv === 'on';
  var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, to = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} }, 4000);
  var cfgP = fetch(DATA, { cache: 'no-cache', signal: ctl ? ctl.signal : undefined }).then(function (r) { if (!r.ok) throw 0; return r.json(); });
  root.JMPbsLinkCfg = cfgP.then(function (j) { return j; }, function () { return null; });   // 같은 json 을 식사도구 표시(js/utensil-mark.js)도 같이 써요(요청 1번)
  cfgP
    .then(function (j) { if (isOn(true, qv, j && j.enabled)) show(j); }, function () { if (fixed) show({ utensil: '../weather/pbs/utensil/' }); })
    .then(function () { clearTimeout(to); });
})(typeof window !== 'undefined' ? window : this);
