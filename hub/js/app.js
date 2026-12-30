/*
 * app.js — 「지구별 LAB 통합 관리」 화면(학교 · 새 기능 보내기 · 학교 상세 · 공지 보내기 · 의견·메시지 · 학교 더하기 · 점검 · 정보)
 * ------------------------------------------------------------------------------------------------
 * 같은 코드가 넓은 화면(PC·전자칠판: 왼쪽 메뉴 + 본문)과 폰(아래 탭, 설치형 앱)으로 바뀌어요(css/hub.css).
 * 로그인 전에는 학교 목록·프로필도 불러오지 않아요(잠금 화면만). 서버 자료는 저장하지 않아요(메모리에만).
 * 학교 정보: 저장소 파일 ../weather/schools/index.json · <id>.json(A팀 약속 docs/multischool-api.md) — 관리자가 바꾸는 값은 서버(hubSet).
 * 서버가 hub… 동작을 모르면(Apps Script 새 버전 배포 전) 「서버 업데이트 필요」 띠 + 읽기 전용(메시지·통계·원격 값 보기만).
 */
(function (g) {
  'use strict';
  var A = g.JMHubApi, C = g.JMHubCore;
  var $ = function (id) { return document.getElementById(id); };
  var PLACE = g.JMHubPlace, BOARD = PLACE.FAR + 'weather/', MASCOT = '../weather/img/mascot/mascot_idle.png'; // js/place.js
  var PIC = { jeongmun: 's2', baebong: 'c2' }; // 학교 그림(img/). 없으면 갈래별 기본 그림
  var FALLBACK = [{ id: 'jeongmun', name: '서울정문학교', short: '정문', boardName: '정문학교 상황판' }, { id: 'baebong', name: '서울배봉초등학교', short: '배봉초', boardName: '배봉초 상황판' }];
  var TABS = [['info', '개요'], ['feat', '기능'], ['bell', '시정표·방학'], ['send', '보내기'], ['inbox', '메시지함'], ['stats', '통계'], ['ver', '버전']];
  var S = { saved: [], checked: {},
    route: { name: 'home' }, index: null, schools: [], houses: [], housesLoaded: false, profiles: {}, list: {}, listAt: 0, old: false, srvV: 0, loading: false, err: '',
    detail: {}, inbox: {}, stats: null, appV: '', edit: {}, send: null, wiz: null, installEv: null, busy: false
  };

  /* ───── 도우미 ───── */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function when(t) { if (!t) return ''; var d = new Date(t), n = new Date(); return (d.toDateString() === n.toDateString() ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ') + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function full(t) { if (!t) return '—'; var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  var toastT = 0;
  function toast(t, bad) { var el = $('toast'); el.textContent = t; el.className = 'toast' + (bad ? ' bad' : ''); el.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, bad ? 5000 : 2600); }
  function ask(text, yes, yesLabel) {
    var d = $('dlg'); $('dlgTxt').textContent = text; $('dlgYes').textContent = yesLabel || '네'; d.hidden = false; $('dlgNo').focus();
    function done(ok) { d.hidden = true; $('dlgYes').onclick = $('dlgNo').onclick = null; if (ok) yes(); }
    $('dlgYes').onclick = function () { done(true); }; $('dlgNo').onclick = function () { done(false); };
  }
  function prof(id) { return S.profiles[id] || null; }
  /** 주소로 연결한 학교의 이름(번호가 그대로 보이지 않게). 목록에서 뺀 학교면 그렇다고 알려요 */
  function linkName(id, full) { var x = linkRow(id); return x ? (full ? x.set.neis.name : x.set.name || L().shortName(x.set.neis.name)) + (x.only ? ' (확인 전)' : '') : '목록에 없는 학교 ' + id.slice(-7); }
  function schoolName(id) { if (LINK_ID.test(id)) return linkName(id, true); var p = prof(id); if (p) return p.name; var s = S.schools.filter(function (x) { return x.id === id; })[0]; return s ? s.name : id; }
  function shortOf(id) { if (LINK_ID.test(id)) return linkName(id); var p = prof(id); if (p && p.short) return p.short; var s = S.schools.filter(function (x) { return x.id === id; })[0]; return (s && s.short) || id; }
  function ro() { return S.old; }
  function roNote() { return ro() ? '<p class="ro-note">🔒 서버 업데이트 전이라 읽기만 할 수 있어요. 「정보」의 배포 방법을 따라 Apps Script 새 버전을 배포해 주세요.</p>' : ''; }
  function getJson(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }

  /* ───── 화면 전환 ───── */
  function parseRoute() {
    var h = String(location.hash || '').replace(/^#\/?/, ''), p = h.split('/');
    if (p[0] === 's' && C.SCHOOL_RE.test(p[1] || '')) return { name: 'school', id: p[1], tab: TABS.some(function (t) { return t[0] === p[2]; }) ? p[2] : 'info' };
    if (p[0] === 'send') return { name: 'send' };
    if (p[0] === 'new') return { name: 'new' };
    if (p[0] === 'inbox') return { name: 'inbox' };
    if (p[0] === 'add') return { name: 'add' };
    if (p[0] === 'health') return { name: 'health' };
    if (p[0] === 'structure') return { name: 'structure', matrix: p[1] === 'matrix' };
    if (p[0] === 'datacheck') return { name: 'datacheck' };
    if (p[0] === 'visits') return { name: 'visits', id: C.SCHOOL_RE.test(p[1] || '') ? p[1] : '' };
    if (p[0] === 'alab') return { name: 'alab' };
    if (p[0] === 'about') return { name: 'about' };
    return { name: 'home' };
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  function showLock(msg) {
    $('main').hidden = true; $('lock').hidden = false; $('pin').value = ''; $('lockGo').disabled = false;
    $('lockMsg').textContent = msg || (A.available() ? '' : '서버 주소를 찾지 못했어요(config.js).'); $('lockMsg').className = 'lock-msg' + (msg ? ' bad' : '');
    var mh = $('mockHint');
    if (A.mock) { mh.hidden = false; A.prime().then(function () { mh.textContent = '시험 모드(?mock' + (A.mockOld ? '=old' : '') + ')예요 · 시험용 PIN ' + A.mockPin(); }); } else mh.hidden = true;
    S.list = {}; S.detail = {}; S.inbox = {}; S.stats = null; S.profiles = {}; S.schools = []; S.houses = []; S.saved = []; S.checked = {}; S.housesLoaded = false; S.index = null;
    if (g.JMHubHealthView) g.JMHubHealthView.reset();
    if (g.JMHubStructureView) g.JMHubStructureView.reset();
    if (g.JMHubDataCheckView) g.JMHubDataCheckView.reset();
    if (g.JMHubVisits) g.JMHubVisits.reset();
    g.JMHubAlab.reset();
    document.title = '지구별 LAB 통합 관리';
    setTimeout(function () { try { $('pin').focus(); } catch (e) {} }, 60);
  }
  function showMain() {
    $('lock').hidden = true; $('main').hidden = false;
    render(); loadAll();
  }

  /* ───── 자료 불러오기 ───── */
  function loadRegistry() {
    return getJson(BOARD + 'schools/index.json').then(function (ix) {
      S.index = ix; S.schools = (ix.schools || []).filter(function (s) { return s && C.SCHOOL_RE.test(s.id); });
    }, function () { S.index = null; S.schools = FALLBACK.slice(); }).then(function () {
      return Promise.all(S.schools.map(function (s) {
        var path = String(s.profile || '').replace(/^\/+/, '');
        if (!/^weather\/schools\/[a-z0-9-]+\.json$/.test(path)) path = 'weather/schools/' + s.id + '.json';
        return getJson(PLACE.FAR + path).then(function (p) { if (p && p.id === s.id) S.profiles[s.id] = p; }, function () {});
      }));
    });
  }
  function loadHouses() { // 공동 창고를 쓰는 학교. 새 집을 올릴 때마다 tools/store/schools.mjs 에서 나와요
    if (!PLACE.own && !A.mock) { S.housesLoaded = true; return Promise.resolve(); }
    return getJson(PLACE.DATA + 'houses.json').then(function (j) {
      var hs = j.homes || {}, okHome = function (m) { return new RegExp('^https://jigu-' + m + '-[a-z0-9-]+\\.pages\\.dev/$').test(hs[m] || ''); };
      if (okHome('class') && okHome('school') && j.pics && j.regions) { HOME = hs; KIT.pics = j.pics; REG = j.regions; }
      S.houses = (j && Array.isArray(j.houses) ? j.houses : []).filter(function (x) { return x && /^https:\/\/jigu-(school|class)-[a-z0-9-]+\.pages\.dev\/$/.test(x.url); });
      S.housesLoaded = true;
      if (S.listAt) enroll();
      if (!$('main').hidden && /^(new|home|add|school|health|structure|datacheck)$/.test(S.route.name)) render(); // 점검 화면도: 연결한 학교 목록은 이 자료가 와야 나와요
    }, function () {
      S.houses = []; S.housesLoaded = true;
      if (!$('main').hidden && /^(new|add)$/.test(S.route.name)) render();
    });
  }
  function loadAppV() {
    return fetch(BOARD + 'index.html', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
      var m = /APP_V\s*=\s*'([0-9]{8}-[0-9]{1,4})'/.exec(t); S.appV = m ? m[1] : '';
      if (!$('main').hidden && S.route.name === 'school' && S.route.tab === 'ver') render();
    }, function () { S.appV = ''; });
  }
  /* 주소로 연결한 학교: 메모 칸(memo)에 「LAB1 」+주소 뒤 글로 남겨요(학교 이름·코드·건물뿐). 서버를 새로 배포하지 않아도 돼요 */
  var LINK_ID = /^s[a-z]\d{9}$/, KIT = { models: { school: 1, class: 1 }, pics: {} }, REG = {}, HOME = null; // HOME: 갈래마다 여러 학교가 같이 쓰는 집 { class, school }
  function links() { return !HOME ? [] : Object.keys(S.list).filter(function (k) { return LINK_ID.test(k) && /^LAB1 /.test(S.list[k].memo || ''); }).map(function (k) { var set = L().fromLink(S.list[k].memo.slice(5), REG, KIT); return set && L().idOf(set.neis) === k ? { id: k, set: set } : null; }).filter(Boolean); }
  /** 학교가 보낸 저장 소식: 학교마다 가장 새것. 누구나 보낼 수 있는 칸이라 모양과 학교 번호가 맞는 것만 읽어요 */
  function isReport(x) { return !!x && x.app === L().APP; }
  function reports() {
    var o = {}; if (!HOME) return o;
    (S.saved || []).forEach(function (x) { var s = LINK_ID.test(x.school || '') && (!o[x.school] || o[x.school].t < x.t) && L().readReport(x.text, REG, KIT); if (s && L().idOf(s.neis) === x.school) o[x.school] = { id: x.school, set: s, t: x.t, at: s.at ? Math.min(s.at * 60000, x.t) : x.t }; });
    return o;
  }
  /** 안 읽은 메시지 수와 의견 수. 학교가 저절로 보내는 저장 소식은 의견으로 세지 않아요 */
  function unread(id) {
    var x = S.list[id] || {}, rep = LINK_ID.test(id) ? (S.saved || []).filter(function (r) { return r.school === id && !r.read; }).length : 0;
    return { msg: (x.msg || {}).unread || 0, fb: Math.max(0, ((x.fb || {}).unread || 0) - rep) };
  }
  /** 저장한 기기가 둘 이상이면 기기마다 가장 새 소식(잘못 온 것을 골라 지울 수 있게) */
  function byDevice(id) {
    var d = {}; (S.saved || []).forEach(function (x) { if (x.school === id && (!d[x.dev || ''] || d[x.dev || ''].t < x.t)) d[x.dev || ''] = x; });
    return Object.keys(d).map(function (k) { return d[k]; }).sort(function (a, b) { return b.t - a.t; });
  }
  function loadReports() { return S.old ? Promise.resolve() : A.call({ action: 'msgAdminList' }).then(function (j) { S.saved = (j.fb || []).filter(isReport); }, function () {}); }
  function refreshAll() { return Promise.all([refreshList(), loadReports()]).then(function () { enroll(); }); }
  /** 처음 설정을 마친 학교를 목록에 저절로 넣어요. 누구나 소식을 보낼 수 있으니, 나이스에 정말 있는 학교이고 번호·이름이 맞을 때만 넣어요 */
  function enroll() {
    if (S.old || !HOME) return;
    linkRows().filter(function (x) { return x.only && !S.checked[x.id]; }).slice(0, 5).forEach(function (x) {
      var n = x.set.neis; S.checked[x.id] = 'wait';
      fetch(C.schoolUrl(n.atpt, n.code), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
        var p = C.parseSchoolInfo(j); if (!p.ok) throw new Error('neis');
        var hit = p.rows.filter(function (r) { return r.atpt === n.atpt && r.code === n.code && r.name === n.name && L().fits(laneSet(x.set), r.kind); })[0];
        if (!hit) { S.checked[x.id] = 'bad'; return; }
        S.checked[x.id] = 'ok';
        var set = JSON.parse(JSON.stringify(x.set)); set.bells = set.rooms = set.room = null; set.done = false; set.bellAt = 0; // 목록에는 어느 학교인지만 적어요. 종 시간은 저장 소식에서 봐요
        return A.call({ action: 'hubSet', school: x.id, set: { memo: 'LAB1 ' + decodeURI(L().toLink(set, KIT)) } }).then(refreshList).then(function () { toast(n.name + '가 설정을 마쳐서 목록에 넣었어요'); });
      }).then(function () { if (S.route.name === 'home' || S.route.name === 'school') render(); }, function () { S.checked[x.id] = ''; });
    });
  }
  function L() { return g.JMSetup; }
  function laneSet(set) { return set.model === 'school' ? 'school' : 'class'; }
  function linkUrl(set) { return HOME[laneSet(set)] + '#' + L().toLink(set, KIT); }
  function ids() { var o = S.schools.map(function (s) { return s.id; }); Object.keys(S.list).forEach(function (k) { if (o.indexOf(k) < 0 && !LINK_ID.test(k)) o.push(k); }); if (o.indexOf('jeongmun') < 0) o.unshift('jeongmun'); return o; }
  function refreshList() {
    return A.call({ action: 'hubList', schools: S.schools.map(function (s) { return s.id; }) }).then(function (j) {
      S.old = false; S.srvV = j.v || 1; S.list = {}; (j.schools || []).forEach(function (s) { S.list[s.id] = s; }); S.listAt = Date.now(); S.err = '';
    }, function (e) {
      if (e.code === 'auth') throw e;
      if (e.code !== 'action') { S.err = A.friendly(e); return; }
      S.old = true; S.srvV = 0; // 옛 서버: 메시지함 목록으로 숫자만
      return A.call({ action: 'msgAdminList' }).then(function (m) {
        var L = {}; ids().forEach(function (id) { L[id] = { id: id, keys: [], seen: null, msg: { total: 0, unread: 0 }, fb: { total: 0, unread: 0 }, ctl: null, notice: null, stable: null }; });
        (m.msgs || []).forEach(function (x) { var sc = x.school || 'jeongmun'; if (!L[sc] || x.dir !== 'in') return; L[sc].msg.total++; if (!x.aRead && !x.arch) L[sc].msg.unread++; });
        (m.fb || []).forEach(function (x) { var sc = x.school || 'jeongmun'; if (!L[sc]) return; L[sc].fb.total++; if (!x.read) L[sc].fb.unread++; });
        S.list = L; S.listAt = Date.now(); S.err = '';
        return A.pub({ action: 'ctlGet' }).then(function (c) { if (L.jeongmun) L.jeongmun.ctl = { rev: c.rev, at: c.at, c: c.c }; }, function () {});
      });
    });
  }
  function loadAll() {
    S.loading = true; render();
    loadHouses();
    loadAppV();
    g.JMHubAlab.ensure(alabDeps(), true);
    return loadRegistry().then(refreshAll).then(function () { S.loading = false; render(); }, function (e) {
      S.loading = false;
      if (e && e.code === 'auth') { showLock(A.friendly(e)); return; }
      S.err = A.friendly(e); render();
    });
  }
  function loadDetail(id, force) {
    if (S.detail[id] && !force) return Promise.resolve(S.detail[id]);
    if (ro()) { S.detail[id] = { school: id, set: {}, upd: {}, ctl: (S.list[id] && S.list[id].ctl) || null, seen: null, old: true }; return Promise.resolve(S.detail[id]); }
    return A.call({ action: 'hubGet', school: id }).then(function (j) { S.detail[id] = j; delete S.edit[id]; return j; });
  }
  function loadInbox(id) { // id '' = 모든 학교
    var body = { action: 'msgAdminList' }; if (id && !ro()) body.school = id;
    return A.call(body).then(function (j) {
      if (id && ro()) { j.msgs = (j.msgs || []).filter(function (m) { return (m.school || 'jeongmun') === id; }); j.fb = (j.fb || []).filter(function (f) { return (f.school || 'jeongmun') === id; }); }
      S.inbox[id || '*'] = j; return j;
    });
  }

  /* ───── 그리기 ───── */
  function render() {
    if ($('main').hidden) return;
    S.route = parseRoute();
    var r = S.route;
    if (r.name === 'home' && String(location.hash || '').replace(/^#\/?/, '') && g.history && g.history.replaceState) { try { g.history.replaceState(null, '', '#/'); } catch (e) {} }
    var nav = r.name === 'school' ? 'home' : (r.name === 'structure' || r.name === 'datacheck') ? 'health' : r.name;
    var items = document.querySelectorAll('[data-nav]');
    for (var i = 0; i < items.length; i++) { var on = items[i].getAttribute('data-nav') === nav; items[i].classList.toggle('on', on); if (on) items[i].setAttribute('aria-current', 'page'); else items[i].removeAttribute('aria-current'); }
    var pill = $('srvPill');
    pill.hidden = S.loading && !S.listAt;
    pill.className = 'pill ' + (S.old ? 'warn' : S.err ? 'bad' : 'ok');
    pill.textContent = S.old ? '⚠️ 서버 업데이트 필요' : S.err ? '⚠️ 연결 안 됨' : '✅ 서버 연결' + (A.mock ? ' (시험)' : '');
    renderSide();
    var html = '';
    if (r.name === 'home') html = viewHome();
    else if (r.name === 'school') html = LINK_ID.test(r.id) ? viewLink(r.id) : viewSchool(r.id, r.tab);
    else if (r.name === 'send') html = viewSend();
    else if (r.name === 'new') html = viewNew();
    else if (r.name === 'inbox') html = viewInbox('');
    else if (r.name === 'add') html = viewAdd();
    else if (r.name === 'health') html = g.JMHubHealthView ? g.JMHubHealthView.html(healthDeps()) : '';
    else if (r.name === 'structure') html = g.JMHubStructureView ? g.JMHubStructureView.html(healthDeps()) : '';
    else if (r.name === 'datacheck') html = g.JMHubDataCheckView ? g.JMHubDataCheckView.html(healthDeps()) : '';
    else if (r.name === 'visits') html = viewVisits(r.id);
    else if (r.name === 'alab') html = head('에이랩', '선생님들이 올린 작품을 승인하고, 전시하고, 내려요', '<a class="btn" href="' + BOARD + 'gallery/" target="_blank" rel="noopener">에이랩 보기</a>') + g.JMHubAlab.html(alabDeps());
    else if (r.name === 'about') html = viewAbout();
    $('view').innerHTML = html;
    document.title = (r.name === 'school' ? (LINK_ID.test(r.id) ? (linkRow(r.id) || { set: { name: '학교' } }).set.name : shortOf(r.id)) + ' · ' : '') + '지구별 LAB 통합 관리';
    after(r);
  }
  function healthDeps() { return { mock: A.mock, esc: esc, render: render, schools: function () { return S.schools; }, houses: function () { return S.housesLoaded ? S.houses : null; }, links: healthLinks }; }
  /** 주소로 연결한 학교를 종합 점검 네 화면에 건네요. 학교가 늘면 목록·구조도·연결표·공공데이터에 저절로 나와요 */
  function healthLinks() {
    return linkRows().map(function (x) {
      var s = x.rep ? x.rep.set : x.set, p = s.place;
      return { id: x.id, name: s.neis.name, short: s.name || L().shortName(s.neis.name), lane: laneSet(s), atpt: s.neis.atpt, code: s.neis.code, place: p ? (p.sido + ' ' + p.gu).trim() : '', gu: p ? p.gu : '', lat: p ? p.lat : null, lon: p ? p.lon : null, reported: !!x.rep, at: x.rep ? x.rep.at : 0, checked: x.only ? S.checked[x.id] || 'wait' : 'ok', url: linkUrl(s) + '&w=1' };
    });
  }
  function linkSig() { return healthLinks().map(function (x) { return x.id + x.at + x.checked + x.place + x.short; }).join('|'); }
  /* 에이랩(js/alab.js). 다른 화면에서는 메뉴의 숫자만 바꿔요 */
  function alabDeps() { return { mock: A.mock, esc: esc, call: A.call, friendly: A.friendly, fail: fail, done: function () { if (S.route.name === 'alab') render(); else renderSide(); } }; }
  /* 방문 횟수(js/visits.js) */
  function visitDeps() { return { esc: esc, render: render, call: A.call, friendly: A.friendly, fail: fail, name: schoolName, known: function (id) { return LINK_ID.test(id) ? !!linkRow(id) : ids().indexOf(id) >= 0; } }; }
  function viewVisits(id) {
    if (!id) return head('방문 횟수', '학교마다 상황판을 몇 번 열었는지 봐요') + g.JMHubVisits.overview(visitDeps());
    return '<a class="back" href="#/visits">← 모든 학교</a>' + head(esc(schoolName(id)) + ' 방문 횟수', '', '<a class="btn" href="#/s/' + esc(id) + '">학교 관리</a>') + g.JMHubVisits.detail(visitDeps(), id);
  }
  var tries = {};
  function once(key, fn) { // 같은 자료를 실패할 때마다 다시 부르지 않게(30초에 한 번)
    if (tries[key] && Date.now() - tries[key] < 30000) return;
    tries[key] = Date.now();
    fn().then(function () { delete tries[key]; render(); }, fail);
  }
  function after(r) {
    if (r.name === 'school' && !LINK_ID.test(r.id)) {
      if (!S.detail[r.id]) once('d:' + r.id, function () { return loadDetail(r.id); });
      if (r.tab === 'inbox' && !S.inbox[r.id]) once('i:' + r.id, function () { return loadInbox(r.id); });
      if (r.tab === 'stats' && r.id === 'jeongmun' && !S.stats) loadStats(7);
    }
    if (r.name === 'school' && LINK_ID.test(r.id) && !S.inbox[r.id] && linkRow(r.id)) once('i:' + r.id, function () { return loadInbox(r.id); });
    if (r.name === 'health' && g.JMHubHealthView) g.JMHubHealthView.ensure(healthDeps());
    if (r.name === 'structure' && g.JMHubStructureView) { g.JMHubHealthView.ensure(healthDeps()); g.JMHubStructureView.after(healthDeps()); }
    if (r.name === 'datacheck' && g.JMHubDataCheckView) { g.JMHubHealthView.ensure(healthDeps()); g.JMHubDataCheckView.after(healthDeps()); }
    if (g.JMHubVisits && (r.name === 'visits' || (r.name === 'school' && r.tab === 'stats' && r.id !== 'jeongmun' && !LINK_ID.test(r.id)))) g.JMHubVisits.ensure(visitDeps());
    if (r.name === 'alab') g.JMHubAlab.ensure(alabDeps());
    if (r.name === 'inbox' && !S.inbox['*']) once('i:*', function () { return loadInbox(''); });
  }
  function fail(e) { if (e && e.code === 'auth') { showLock(A.friendly(e)); return; } toast(A.friendly(e), true); render(); }
  function renderSide() {
    var el = $('sideSchools'); if (!el) return;
    el.innerHTML = ids().map(function (id) {
      var L = S.list[id] || {}, un = ((L.msg || {}).unread || 0) + ((L.fb || {}).unread || 0), lv = C.seenLevel(L.seen);
      return '<a class="side-school' + (S.route.name === 'school' && S.route.id === id ? ' on' : '') + '" href="#/s/' + esc(id) + '"><i class="dot ' + lv + '" aria-hidden="true"></i><span>' + esc(shortOf(id)) + '</span>' + (un ? '<b class="bdg">' + un + '</b>' : '') + '</a>';
    }).join('') + linkRows().filter(function (x) { return !x.only; }).map(function (x) { // 주소로 연결한 학교
      var u = unread(x.id), n = u.msg + u.fb;
      return '<a class="side-school' + (S.route.name === 'school' && S.route.id === x.id ? ' on' : '') + '" href="#/s/' + esc(x.id) + '"><i class="dot ' + (x.rep ? 'ok' : 'none') + '" aria-hidden="true"></i><span>' + esc(x.set.name || x.set.neis.name) + '</span>' + (n ? '<b class="bdg">' + n + '</b>' : '') + '</a>';
    }).join('') + S.houses.map(function (h) { return '<a class="side-school" href="' + esc(h.url) + '" target="_blank" rel="noopener"><i class="dot" aria-hidden="true"></i><span>' + esc(h.short) + '</span></a>'; }).join('');
    var tot = 0; inboxIds().forEach(function (id) { var u = unread(id); tot += u.msg + u.fb; });
    var b = document.querySelectorAll('[data-bdg="inbox"]');
    for (var i = 0; i < b.length; i++) { b[i].hidden = !tot; b[i].textContent = tot > 99 ? '99+' : String(tot); }
    var aw = g.JMHubAlab.count(), ab = document.querySelectorAll('[data-bdg="alab"]');
    for (i = 0; i < ab.length; i++) { ab[i].hidden = !aw; ab[i].textContent = String(aw); }
  }
  function head(title, sub, acts) {
    return '<div class="page-head"><div><h2>' + title + '</h2>' + (sub ? '<p class="sub">' + sub + '</p>' : '') + '</div>' + (acts ? '<div class="acts">' + acts + '</div>' : '') + '</div>' +
      (S.old ? '<div class="banner warn" role="status"><b>서버 업데이트 필요</b> — Apps Script 에 새 코드가 아직 배포되지 않았어요. 지금은 <b>읽기 전용</b>이에요(메시지·통계·정문 원격 값 보기). <a href="#/about">배포 방법 보기</a></div>' : '') +
      (S.err && !S.old ? '<div class="banner bad" role="status">' + esc(S.err) + ' <button type="button" class="btn sm" data-act="reload">다시 시도</button></div>' : '');
  }
  function loadingBox(t) { return '<div class="empty"><span class="spin" aria-hidden="true"></span> ' + esc(t || '불러오는 중…') + '</div>'; }

  /* ── 학교 목록: 특수학교용 · 특수학급용 두 갈래 ── */
  var LANES = [['school', '특수학교용', '정문 상황판을 본으로 해요. 초등부터 전공과까지 있어요.', 't4'], ['class', '특수학급용', '배봉초 상황판을 본으로 해요. 초등 1~6학년에 맞춰요.', 't3']];
  function laneOf(id) { var p = prof(id); return p ? (p.level === 'sps' ? 'school' : 'class') : (id === 'jeongmun' ? 'school' : 'class'); }
  function viewHome() {
    var list = ids();
    var h = head('학교', '', (g.JMInstall ? g.JMInstall.btnHtml() : '') + '<a class="btn" href="#/visits">방문 횟수</a><a class="btn" href="#/add">학교 더하기</a>');
    if (S.loading && !S.listAt) return h + loadingBox('학교 목록을 불러오는 중…');
    return h + '<div class="lanes">' + LANES.map(function (l) {
      var cs = list.filter(function (id) { return laneOf(id) === l[0]; }).map(card).concat(linkRows().filter(function (x) { return laneSet(x.set) === l[0]; }).map(linkCard), S.houses.filter(function (x) { return x.model === l[0]; }).map(houseCard)); // 연습용은 맨 뒤
      var np = S.houses.filter(function (x) { return x.model === l[0] && x.practice; }).length;
      return '<section class="lane ' + l[0] + '"><h3>' + l[1] + ' <small>' + g.JMHubStructure.countText(cs.length - np, np) + '</small></h3><p>' + l[2] + '</p><div class="cards">' + cs.join('') + '</div></section>';
    }).join('') + '</div>' + (S.listAt ? '<p class="foot">확인 ' + when(S.listAt) + ' · <button type="button" class="link" data-act="reload">새로고침</button></p>' : '');
  }
  function pic(k) { return '<img class="pic" src="img/' + k + '.svg" alt="" width="320" height="214" loading="lazy" decoding="async">'; }
  /** 학교 한 칸(작게): 그림 · 이름 · 상태 한 줄 · 챙길 것만. 자세한 것은 「관리」 안에 있어요 */
  function tile(cls, id, img, name, state, notes, acts) {
    return '<article class="card ' + cls + '"' + (id ? ' data-school="' + esc(id) + '"' : '') + '><div class="card-top">' + pic(img) + '<div class="card-in"><h4>' + esc(name) + '</h4><p class="st1">' + state + '</p></div></div>' +
      (notes.length ? '<ul class="notes">' + notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul>' : '') + '<div class="card-acts">' + acts + '</div></article>';
  }
  function news(msg, fb) { var t = [msg ? '메시지 안 읽음 ' + msg : '', fb ? '새 의견 ' + fb : ''].filter(Boolean).join(' · '); return t ? ['<b class="hot">' + t + '</b>'] : []; }
  function dot(lv) { return '<i class="dot ' + lv + '" aria-hidden="true"></i>'; }
  function card(id) {
    var p = prof(id) || {}, L = S.list[id] || {}, checks = (p.check || []).length;
    var notes = news((L.msg || {}).unread || 0, (L.fb || {}).unread || 0);
    if (L.notice) notes.push('공지: ' + esc(L.notice.text) + (L.notice.until ? ' (~' + esc(L.notice.until) + ')' : ''));
    if (checks) notes.push('<span class="chk">확인할 설정 ' + checks + '가지</span>');
    return tile('sc', id, PIC[id] || LANES[laneOf(id) === 'school' ? 0 : 1][3], p.name || schoolName(id), dot(C.seenLevel(L.seen)) + (S.old ? '켜진 기록은 서버 업데이트 뒤에 보여요' : esc(C.seenText(L.seen))), notes,
      '<a class="btn main" href="#/s/' + esc(id) + '">관리</a><a class="btn" href="' + esc(C.boardUrl(BOARD, id)) + '" target="_blank" rel="noopener">상황판 열기</a>');
  }
  function houseCard(x) {
    return tile('pilot', '', /^[a-z][0-9]$/.test(x.pic) ? x.pic : x.model === 'school' ? 's1' : 'c1', x.name, x.practice ? '새 기능을 먼저 보는 연습용' : '공동 창고에서 받아 써요', [],
      '<a class="btn main" href="#/new">새 기능 보내기</a><a class="btn" href="' + esc(x.url) + '" target="_blank" rel="noopener">상황판 열기</a>');
  }

  /** 통합 관리에서 만든 학교 + 저장 소식만 온 학교 */
  function linkRows() {
    var r = reports(), list = links().map(function (x) { var o = r[x.id]; delete r[x.id]; return { id: x.id, set: x.set, rep: o }; });
    return list.concat(Object.keys(r).map(function (k) { return { id: k, set: r[k].set, rep: r[k], only: true }; }));
  }
  function linkCard(x) {
    var s = x.rep ? x.rep.set : x.set, seen = (S.list[x.id] || {}).seen, lv = C.seenLevel(seen), u = unread(x.id), notes = news(u.msg, u.fb);
    if (x.only) notes.push('<span class="chk">' + (S.checked[x.id] === 'bad' ? '나이스에서 찾지 못한 학교예요. 모르는 학교면 목록에서 빼 주세요.' : '나이스에 있는 학교인지 확인하고 있어요') + '</span>');
    if (!s.place) notes.push('<span class="chk">날씨 위치를 정해 주세요</span>');
    return tile('linked', x.id, s.tpl || 'c1', s.neis.name, dot(lv !== 'none' ? lv : x.rep ? 'ok' : 'none') + (lv !== 'none' ? esc(C.seenText(seen)) : x.rep ? '설정 저장함 (' + when(x.rep.at) + ')' : '아직 처음 설정 전'), notes,
      '<a class="btn main" href="#/s/' + esc(x.id) + '">관리</a>' + (x.only ? delBtn(x) : openBtn(x)));
  }
  function delBtn(x) { return '<button type="button" class="btn danger" data-act="lDel" data-id="' + esc(x.id) + '">목록에서 빼기</button>'; }
  function openBtn(x) { return '<a class="btn" href="' + esc(linkUrl(x.rep ? x.rep.set : x.set) + '&w=1') + '" target="_blank" rel="noopener">상황판 열기</a>'; }
  function linkRow(id) { return linkRows().filter(function (x) { return x.id === id; })[0]; }
  /** 주소로 연결한 학교의 관리 화면: 그 학교 선생님이 저장한 설정과 상태 */
  function viewLink(id) {
    var back = '<a class="back" href="#/">← 학교 목록</a>', x = linkRow(id);
    if (!x) return back + (S.loading || !S.housesLoaded ? loadingBox() : '<div class="empty">목록에 없는 학교예요.</div>');
    var devs = byDevice(id); if (devs.length < 2) devs = [];
    var un = unread(id), r = x.rep, s = r ? r.set : x.set, p = s.place, seen = (S.list[id] || {}).seen, row = function (a, b) { return '<tr><th>' + a + '</th><td>' + b + '</td></tr>'; };
    return back + head(esc(s.neis.name), '', (x.only ? '' : openBtn(x) + '<a class="btn" href="#/visits/' + esc(id) + '">방문 횟수</a><button type="button" class="btn main" data-act="lEdit" data-id="' + esc(id) + '">보낼 주소·건물 바꾸기</button>') + delBtn(x)) +
      '<div class="grid2"><section class="panel"><h3>지금 상태</h3><table class="kv">' +
      row('처음 설정', r ? '저장함 (' + full(r.at) + ')' : '아직 저장 소식이 없어요') +
      row('상황판을 연 기록', C.seenLevel(seen) === 'none' ? '최근 6시간에는 없어요' : esc(C.seenText(seen))) +
      row('메시지함', un.msg + un.fb ? '<b class="hot">안 읽은 글 ' + (un.msg + un.fb) + '개</b> (아래에 있어요)' : '새 글 없음') +
      row('날씨·미세먼지', p ? esc((p.sido + ' ' + p.gu).trim()) : '위치를 정해 주세요') + row('건물', esc((KIT.pics[s.tpl] || { name: '하얀 네모' }).name)) +
      (r && laneSet(s) === 'class' ? row('특수학급 교실', s.roomCount ? s.roomCount + '곳' : '이름을 따로 안 정했어요') : '') + devs.map(function (v, i) { return row(i ? '다른 기기' : '지금 보이는 것', when(v.t) + '에 저장 <button type="button" class="btn sm" data-act="lRep" data-id="' + esc(id) + '" data-v="' + esc(v.dev || '') + '">지우기</button>'); }).join('') + row('나이스', esc(s.neis.atpt + ' / ' + s.neis.code)) + '</table>' +
      '<p class="sub">교실 이름과 학생 정보는 그 학교 기기에만 있어요.</p></section>' +
      '<section class="panel"><h3>종 시간</h3>' + (r && s.bells ? s.bells.map(function (b) { return '<h4>' + esc(L().bellName(laneSet(s), b)) + (laneSet(s) === 'class' && b.id === s.room ? ' <span class="tag">우리 교실</span>' : '') + '</h4><table class="kv">' + L().bellRows(b).map(function (t) { return row(esc(t.label), t.from + ' ~ ' + t.to); }).join('') + '</table>'; }).join('') : '<p>그 학교 선생님이 저장하면 여기에 나와요.</p>') + '</section></div>' + inboxBody(id);
  }
  /* ── 만든 학교: 누르면 바로 만들어지고, 이름·건물·날씨 위치는 나중에 고쳐도 돼요 ── */
  function linkFrom(r) { // 나이스 행 → 설정
    return { v: 1, model: L().fits('school', r.kind) ? 'school' : null, neis: { atpt: r.atpt, code: r.code, name: C.line(r.name, 40) }, name: L().shortName(r.name), place: L().placeOf(r.addr, REG), tpl: L().ownPic(KIT, r.name) || 't1', at: 0 };
  }
  function linkText(set) { var cls = laneSet(set) === 'class'; return set.neis.name + (cls ? ' 특수학급' : '') + ' 상황판이에요.\n교실 전자칠판에서 아래 주소를 열어 주세요. 급식, 시간표, 학사일정, 날씨는 학교에 맞춰 두었어요. ' + (cls ? '종 시간과 교실 이름' : '종 시간') + '만 확인하고 저장하시면 돼요.\n' + linkUrl(set); }
  function linkForm(h) {
    var w = wiz(), s = w.link, p = s.place, known = links().some(function (x) { return x.id === L().idOf(s.neis); });
    var opt = function (v, on) { return '<option' + (on ? ' selected' : '') + '>' + esc(v) + '</option>'; };
    var top = w.making ? loadingBox('학교를 만드는 중…') : !w.made ? '<p>' + (p ? '바꾼 것이 있어요. 아래 「저장하기」를 누르면 새 주소가 나와요.' : '날씨 위치를 찾지 못했어요. 시·도와 시·군·구를 골라 주세요.') + '</p>' :
      '<p class="banner ok">' + (w.saved ? '학교를 만들었어요. 지금 바로 쓸 수 있어요.' : esc(w.why)) + '</p><div class="card-acts"><a class="btn main big" href="' + esc(linkUrl(((reports()[L().idOf(s.neis)] || {}).set) || s) + '&w=1') + '" target="_blank" rel="noopener">상황판 바로 열기</a><button type="button" class="btn big" data-act="lCopy">선생님께 보낼 글 복사하기</button></div>' +
      '<p>급식, 시간표, 학사일정은 나이스에서 이 학교 것을 받고, ' + (laneSet(s) === 'class' ? '종 시간과 교실 이름' : '종 시간') + '은 처음 열 때 정해요.</p><textarea class="ta" id="lText" rows="5" readonly aria-label="선생님께 보낼 글">' + esc(linkText(s)) + '</textarea>';
    return h + '<section class="panel"><h3>' + esc(s.neis.name) + '</h3>' + top + '</section><section class="panel"><h3>바꾸고 싶을 때만</h3>' +
      '<div class="form2"><label class="lab">상황판에 쓸 이름<input class="in" maxlength="14" data-bind="lname" value="' + esc(s.name) + '"></label><div class="lab">날씨·미세먼지 위치<div class="two"><select class="in" data-bind="lsido" aria-label="시·도">' + (p ? '' : '<option value="">시·도</option>') + Object.keys(REG).map(function (k) { return opt(k, (p ? p.sido : w.sido) === k); }).join('') + '</select><select class="in" data-bind="lgu" aria-label="시·군·구">' + (p ? '' : '<option value="">시·군·구</option>') + (REG[p ? p.sido : w.sido] || []).map(function (r) { return opt(r[0], p && p.gu === r[0]); }).join('') + '</select></div></div></div>' +
      '<div class="lab">건물</div><div class="tpls">' + L().picsFor(KIT, s.neis.name).map(function (k) { return '<button type="button" class="tpl" data-act="lPic" data-v="' + k + '" aria-pressed="' + (s.tpl === k) + '">' + pic(k) + esc(KIT.pics[k].name.replace(/ 학교$/, '')) + '</button>'; }).join('') + '</div>' +
      '<div class="savebar"><button type="button" class="btn" data-act="wBack">다른 학교 찾기</button>' + (known ? '<button type="button" class="btn danger" data-act="lDel">목록에서 빼기</button>' : '') +
      (w.made || w.making ? '' : '<button type="button" class="btn main" data-act="lMake"' + (p && s.name ? '' : ' disabled') + '>저장하기</button>') + '</div></section>';
  }
  function linkMake() {
    var w = wiz(), s = w.link; s.at = Math.floor(Date.now() / 60000);
    var done = function (ok, why) { w.making = false; w.made = true; w.saved = ok; w.why = why || ''; S.busy = false; render(); }, no = '목록에는 넣지 못했어요. 주소는 그대로 쓸 수 있어요.';
    if (ro()) return done(false, no);
    if (S.busy) return; S.busy = w.making = true; render();
    // 메모 칸은 300자까지라 한글을 그대로 적어요
    A.call({ action: 'hubSet', school: L().idOf(s.neis), set: { memo: 'LAB1 ' + decodeURI(L().toLink(s, KIT)) } }).then(refreshList).then(function () { done(links().some(function (x) { return x.id === L().idOf(s.neis); }), no); }, function (e) { if (e && e.code === 'auth') { S.busy = w.making = false; fail(e); return; } done(false, no); });
  }
  function linkBind(b, v) {
    var w = wiz(), s = w.link; if (!s) return false; w.made = false;
    if (b === 'lname') s.name = C.line(v, 14);
    if (b === 'lsido') { w.sido = v; var only = (REG[v] || []); s.place = only.length === 1 ? { sido: v, gu: only[0][0], lat: only[0][1], lon: only[0][2] } : null; }
    if (b === 'lgu') { var k = s.place ? s.place.sido : w.sido, r = (REG[k] || []).filter(function (x) { return x[0] === v; })[0]; s.place = r ? { sido: k, gu: r[0], lat: r[1], lon: r[2] } : null; }
    return b === 'lname' ? 'soft' : true;
  }

  /* ── 새 기능 보내기: 시범학교에서 보고 → GitHub 에서 보내요(보내는 열쇠는 GitHub 에만 있어요) ── */
  var SEND_URL = 'https://github.com/viceom81/meal-tray/actions/workflows/store.yml';
  function viewNew() {
    var how = function (t) { return '<li>아래 단추로 GitHub 를 열어요.</li><li>오른쪽 <b>Run workflow</b> 를 눌러요.</li><li>「무엇을 할까요」에서 <b>' + t + '</b>를 고르고 초록 단추를 눌러요.</li>'; };
    var btn = function (t) { return '<a class="btn main" href="' + SEND_URL + '" target="_blank" rel="noopener">GitHub 에서 ' + t + '</a>'; };
    var pilots = S.houses.filter(function (x) { return x.ring === 'next'; });
    var pilotHtml = !S.housesLoaded && PLACE.own ? '<p class="sub">시범학교 목록을 불러오는 중…</p>' : pilots.length ? '<div class="card-acts">' + pilots.map(function (x) { return '<a class="btn" href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.short) + ' 열기</a>'; }).join('') + '</div>' : '<p class="sub">연결된 시범학교가 없어요.</p>';
    return head('새 기능 보내기', '학교 마크, 건물, 종 시간, 급식, 날씨는 학교마다 따로 있어서 새 기능을 보내도 그대로예요.') +
      '<section class="panel"><h3>먼저 시범학교에서 봐요</h3>' + pilotHtml + '</section>' +
      '<div class="grid2 gap"><section class="panel"><h3>괜찮으면 공동 창고를 쓰는 학교에 보내요</h3><ol class="todo">' + how('모두에게 보내기') + '</ol>' + btn('보내기') + '</section>' +
      '<section class="panel"><h3>문제가 있으면 되돌려요</h3><ol class="todo">' + how('모두를 이전 판으로 되돌리기') + '</ol>' + btn('되돌리기') + '</section></div>' +
      '<p class="note">정문과 배봉초는 공동 창고를 쓰지 않아서 여기서 보내도 바뀌지 않아요. 두 학교는 깃허브의 한 페이지를 같이 쓰고, 공용 부분을 고치면 함께 바뀌어요.</p>';
  }

  /** 카톡 공유 주소 복사 단추(링크 미리보기에 이 학교 이름이 나오는 주소). 입구 페이지가 없는 학교는 단추 없음. */
  function shareUrlOf(id) {
    var e = S.schools.filter(function (x) { return x.id === id; })[0] || { id: id }, root = '';
    try { root = new URL(PLACE.FAR, location.href).href; } catch (er) { root = ''; }
    return C.shareUrl(e, root, (S.index && S.index['default']) || 'jeongmun');
  }
  function shareBtn(id) {
    var u = shareUrlOf(id);
    return u ? '<button type="button" class="btn" data-act="share" data-u="' + esc(u) + '" title="' + esc(u) + '">🔗 카톡 공유 주소 복사</button>' : '';
  }

  /* ── 학교 상세 ── */
  function viewSchool(id, tab) {
    var p = prof(id) || {};
    var h = head(esc(p.name || schoolName(id)), '<code>' + esc(id) + '</code> · ' + esc(p.boardName || ''), '<a class="btn" href="' + esc(C.boardUrl(BOARD, id)) + '" target="_blank" rel="noopener">🖥️ 상황판</a><a class="btn" href="' + esc(C.boardUrl(BOARD, id, true)) + '" target="_blank" rel="noopener">👀 둘러보기</a>' + shareBtn(id));
    var tabs = '<nav class="chips" aria-label="학교 관리 칸">' + TABS.map(function (t) {
      var L = S.list[id] || {}, n = t[0] === 'inbox' ? ((L.msg || {}).unread || 0) + ((L.fb || {}).unread || 0) : 0;
      return '<a class="chip' + (t[0] === tab ? ' on' : '') + '" href="#/s/' + esc(id) + '/' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : '') + '>' + t[1] + (n ? ' <b class="bdg">' + n + '</b>' : '') + '</a>';
    }).join('') + '</nav>';
    var d = S.detail[id], body;
    if (!d && tab !== 'stats' && tab !== 'inbox') body = loadingBox();
    else if (tab === 'info') body = tabInfo(id, p, d);
    else if (tab === 'feat') body = tabFeat(id, p, d);
    else if (tab === 'bell') body = tabBell(id, p, d);
    else if (tab === 'send') body = composer(id);
    else if (tab === 'inbox') body = inboxBody(id);
    else if (tab === 'stats') body = tabStats(id, p);
    else body = tabVer(id, p, d);
    return '<a class="back" href="#/">← 학교 목록</a>' + h + tabs + '<div class="tabbody">' + body + '</div>';
  }
  function chk(p, key) { return (p.check || []).indexOf(key) >= 0 ? ' <span class="tag warn">확인 필요</span>' : ''; }
  function tabInfo(id, p, d) {
    var L = S.list[id] || {}, set = (d && d.set) || {};
    var rows = [
      ['학교 표시(id)', '<code>' + esc(id) + '</code>'], ['정식 이름', esc(p.name)], ['짧은 이름 · 상황판 이름', esc(p.short) + ' · ' + esc(p.boardName)],
      ['나이스 교육청 / 학교코드', esc(p.atpt) + ' / ' + esc(p.code)], ['학교급(시간표)', esc({ els: '초등학교(elsTimetable)', mis: '중학교', his: '고등학교', sps: '특수학교(spsTimetable)' }[p.level] || p.level || '—')],
      ['과정', esc((p.courses || []).join(' · ') || '—')], ['주소', esc(p.address || '—')], ['학습지 장소 글자', esc(p.place || '—') + chk(p, 'place')],
      ['날씨 좌표', (p.lat != null ? esc(p.lat) + ', ' + esc(p.lon) : '—') + chk(p, 'lat')], ['미세먼지 측정소', esc(p.airStation || '—') + chk(p, 'airStation')],
      ['캐릭터', p.character === 'jeongmun' ? '<span class="mas-row"><img src="' + MASCOT + '" alt="" width="48" height="45" loading="lazy" decoding="async"> 정이·무니</span>' : '중립(정이·무니 숨김)'],
      ['메시지함 학교 값', p.msgboxSchool ? '<code>' + esc(p.msgboxSchool) + '</code>' : '(정문 기본 — 안 붙임)'],
      ['서버(메시지함·원격)', p.servers && p.servers.msgApiUrl ? '있음' : '<span class="tag">없음</span>'],
      ['특수학급', p.specialClass ? esc(p.specialClass.name || '—') + (p.specialClass.note ? ' <small>' + esc(p.specialClass.note) + '</small>' : '') + chk(p, 'specialClass') : '—'],
      ['프로필 파일', '<code>weather/schools/' + esc(id) + '.json</code> · <code>.js</code>']
    ];
    var memo = S.edit[id] && S.edit[id].memo != null ? S.edit[id].memo : (set.memo || '');
    return '<div class="grid2"><section class="panel"><h3>학교 프로필 <small>(저장소 파일 — 바꾸려면 파일을 고쳐요)</small></h3><table class="kv">' +
      rows.map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</table>' +
      ((p.check || []).length ? '<p class="note">⚠️ 확인 필요: ' + esc((p.check || []).join(', ')) + '</p>' : '') + '</section>' +
      '<section class="panel"><h3>지금 상태</h3><ul class="facts big">' +
      '<li>📡 ' + (S.old ? '서버 업데이트 뒤에 보여요' : esc(C.seenText(d && d.seen ? d.seen : L.seen))) + ((d && d.seen && d.seen.n1h) ? ' <small>(1시간 안 ' + d.seen.n1h + '대)</small>' : '') + '</li>' +
      '<li>📢 ' + (set.notice ? esc(set.notice.text) + (set.notice.until ? ' (~' + esc(set.notice.until) + ')' : '') : '공지 없음') + '</li>' +
      '<li>🎛️ 원격 설정 판 ' + esc(d && d.ctl ? d.ctl.rev : '—') + (d && d.ctl && d.ctl.at ? ' · ' + full(d.ctl.at) : '') + '</li>' +
      '<li>🧩 학교 설정 판 ' + esc(d && d.srev != null ? d.srev : '—') + (d && d.at ? ' · ' + full(d.at) : '') + '</li>' +
      '<li>🔧 허브에서 바꾼 것: ' + (Object.keys(set).length ? esc(Object.keys(set).join(', ')) : '없음(모두 프로필 값)') + '</li></ul>' +
      '<h3>학교 메모 <small>(관리자만 · 상황판에 안 보내요 · 학생 정보 금지)</small></h3>' +
      '<textarea id="memo" class="ta" maxlength="300" rows="4" data-bind="memo" data-school="' + esc(id) + '"' + (ro() ? ' disabled' : '') + ' placeholder="예: 특수학급 2반, 전자칠판 1대">' + esc(memo) + '</textarea>' +
      '<div class="row-end"><button type="button" class="btn main" data-act="saveMemo" data-school="' + esc(id) + '"' + (ro() ? ' disabled' : '') + '>💾 메모 저장</button></div>' + roNote() + '</section></div>';
  }
  function featState(id, d) { var e = S.edit[id] || (S.edit[id] = {}); if (!e.feat) e.feat = C.clone((d && d.set && d.set.features) || {}); return e.feat; }
  function tabFeat(id, p, d) {
    var over = featState(id, d), base = (d && d.set && d.set.features) || {}, eff = C.effectiveFeatures(p, over);
    var changed = C.featureIds(p, over).filter(function (k) { return over[k] !== base[k]; }).length;
    var rows = C.featureIds(p, over).map(function (k) {
      var m = C.featureMeta(k), def = C.featureDefault(p, k), o = over[k], st = typeof o === 'boolean' ? (o ? 'on' : 'off') : 'def';
      function seg(v, t) { return '<button type="button" class="seg' + (st === v ? ' on' : '') + '" data-act="feat" data-school="' + esc(id) + '" data-k="' + esc(k) + '" data-v="' + v + '" aria-pressed="' + (st === v) + '"' + (ro() ? ' disabled' : '') + '>' + t + '</button>'; }
      return '<li class="feat' + (eff[k] ? ' is-on' : '') + '"><span class="fi" aria-hidden="true">' + m.icon + '</span><span class="fl"><b>' + esc(m.label) + '</b> <code>' + esc(k) + '</code>' + (m.jm ? ' <span class="tag">정문 전용</span>' : '') +
        '<small>프로필: ' + (def ? '켬' : '끔') + (typeof o === 'boolean' ? ' → 허브: <b>' + (o ? '켬' : '끔') + '</b>' : '') + '</small></span>' +
        '<span class="segs" role="group" aria-label="' + esc(m.label) + '">' + seg('def', '기본') + seg('on', '켬') + seg('off', '끔') + '</span>' +
        '<span class="eff ' + (eff[k] ? 'on' : 'off') + '">' + (eff[k] ? '켜짐' : '꺼짐') + '</span></li>';
    }).join('');
    return '<section class="panel"><h3>기능 켜고 끄기 <small>「기본」 = 학교 프로필 값 · 상황판은 다음 서버 확인(수업 시간 10분 안) 때 받아요</small></h3>' +
      ((p.features && p.features.remote === false && !over.remote) ? '<p class="note">📡 이 학교는 <b>원격 제어(remote)</b>가 꺼져 있어 상황판이 서버를 확인하지 않아요. 아래 「원격 제어」를 <b>켬</b>으로 저장해도 처음 한 번은 프로필에서 켜야 해요(A팀 상황판 코드가 remote 를 보고 확인을 시작).</p>' : '') +
      '<ul class="feats">' + rows + '</ul>' +
      '<div class="savebar"><span>' + (changed ? '바뀐 것 <b>' + changed + '</b>개' : '바뀐 것 없음') + '</span>' +
      '<button type="button" class="btn" data-act="featReset" data-school="' + esc(id) + '"' + (ro() || !changed ? ' disabled' : '') + '>되돌리기</button>' +
      '<button type="button" class="btn main" data-act="featSave" data-school="' + esc(id) + '"' + (ro() || !changed ? ' disabled' : '') + '>💾 기능 저장</button></div>' + roNote() + '</section>';
  }
  function bellState(id, p, d) {
    var e = S.edit[id] || (S.edit[id] = {});
    if (!e.bell) { var eb = C.effectiveBell(p, d && d.set && d.set.bell, g.WEATHER_CONFIG && WEATHER_CONFIG.bell); e.bell = eb.bell; e.bellFrom = eb.from; }
    if (!e.off) e.off = C.clone((d && d.set && d.set.offDays) || p.offDays || []);
    return e;
  }
  function tabBell(id, p, d) {
    var e = bellState(id, p, d), dis = ro() ? ' disabled' : '';
    var from = { hub: '허브에서 바꾼 값', profile: '학교 프로필 값', config: 'config.js 기본값(정문)', none: '없음' }[e.bellFrom] || '';
    var tables = Object.keys(e.bell.tables || {}).map(function (nm) {
      var rows = e.bell.tables[nm] || [];
      return '<div class="bt"><h4>표 <code>' + esc(nm) + '</code> <small>' + rows.length + '줄</small></h4><div class="bt-head" aria-hidden="true"><span>시작</span><span>끝</span><span>이름</span><span>종류</span><span>말(선택)</span><span></span></div>' +
        rows.map(function (r, i) {
          var at = ' data-school="' + esc(id) + '" data-t="' + esc(nm) + '" data-i="' + i + '"';
          return '<div class="bt-row">' +
            '<input type="time" class="in" value="' + esc(r.from) + '" data-bind="bell" data-f="from"' + at + dis + ' aria-label="' + (i + 1) + '번째 시작">' +
            '<input type="time" class="in" value="' + esc(r.to) + '" data-bind="bell" data-f="to"' + at + dis + ' aria-label="' + (i + 1) + '번째 끝">' +
            '<input type="text" class="in" maxlength="20" value="' + esc(r.label) + '" data-bind="bell" data-f="label"' + at + dis + ' aria-label="' + (i + 1) + '번째 이름">' +
            '<select class="in" data-bind="bell" data-f="kind"' + at + dis + ' aria-label="' + (i + 1) + '번째 종류">' + C.BELL_KINDS.map(function (k) { return '<option value="' + k[0] + '"' + ((r.kind || 'class') === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select>' +
            '<input type="text" class="in" maxlength="60" value="' + esc(r.say || '') + '" data-bind="bell" data-f="say"' + at + dis + ' aria-label="' + (i + 1) + '번째 말" placeholder="(기본 말)">' +
            '<button type="button" class="btn ico" data-act="bellDel"' + at + dis + ' aria-label="' + (i + 1) + '번째 줄 지우기">✕</button></div>';
        }).join('') +
        '<button type="button" class="btn sm" data-act="bellAdd" data-school="' + esc(id) + '" data-t="' + esc(nm) + '"' + dis + '>＋ 줄 더하기</button></div>';
    }).join('');
    var be = C.checkBell(e.bell), oe = C.checkOffDays(e.off);
    var offs = e.off.map(function (o, i) {
      var at = ' data-school="' + esc(id) + '" data-i="' + i + '"';
      return '<div class="off-row"><input type="date" class="in" value="' + esc(o[0]) + '" data-bind="off" data-f="0"' + at + dis + ' aria-label="' + (i + 1) + '번째 시작 날짜"><span>~</span>' +
        '<input type="date" class="in" value="' + esc(o[1] || o[0]) + '" data-bind="off" data-f="1"' + at + dis + ' aria-label="' + (i + 1) + '번째 끝 날짜">' +
        '<input type="text" class="in" maxlength="20" value="' + esc(o[2] || '') + '" data-bind="off" data-f="2"' + at + dis + ' placeholder="이름(예: 겨울방학)" aria-label="' + (i + 1) + '번째 이름">' +
        '<button type="button" class="btn ico" data-act="offDel"' + at + dis + ' aria-label="' + (i + 1) + '번째 쉬는 날 지우기">✕</button></div>';
    }).join('');
    var hasBell = !!(d && d.set && d.set.bell), hasOff = !!(d && d.set && d.set.offDays);
    return '<div class="grid2 wide-first"><section class="panel"><h3>시정표 <small>지금 보이는 값: ' + esc(from) + '</small></h3>' + tables +
      (be.length ? '<ul class="errs">' + be.slice(0, 5).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="savebar"><button type="button" class="btn" data-act="bellRevert" data-school="' + esc(id) + '"' + (ro() || !hasBell ? ' disabled' : '') + '>프로필 값으로 되돌리기</button>' +
      '<button type="button" class="btn main" data-act="bellSave" data-school="' + esc(id) + '"' + (ro() || be.length ? ' disabled' : '') + '>💾 시정표 저장</button></div></section>' +
      '<section class="panel"><h3>방학·쉬는 날 <small>' + (hasOff ? '허브에서 바꾼 값' : '학교 프로필 값') + ' · 서버 확인 시각표(밤처럼 천천히)</small></h3>' + (offs || '<p class="empty sm">쉬는 날이 없어요.</p>') +
      '<button type="button" class="btn sm" data-act="offAdd" data-school="' + esc(id) + '"' + dis + '>＋ 쉬는 날 더하기</button>' +
      (oe.length ? '<ul class="errs">' + oe.slice(0, 5).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="savebar"><button type="button" class="btn" data-act="offRevert" data-school="' + esc(id) + '"' + (ro() || !hasOff ? ' disabled' : '') + '>프로필 값으로 되돌리기</button>' +
      '<button type="button" class="btn main" data-act="offSave" data-school="' + esc(id) + '"' + (ro() || oe.length ? ' disabled' : '') + '>💾 쉬는 날 저장</button></div>' + roNote() + '</section></div>';
  }
  function loadStats(days) {
    var V = g.JMHubVisits, day = V.isDay(days), first = S.stats && S.stats.first || ''; S.stats = { loading: true, days: days, first: first };
    A.call(day ? { action: 'msgAdminStats', days: 1, date: days } : { action: 'msgAdminStats', days: days }).then(function (j) {
      if (!S.stats || S.stats.days !== days) return; // 그사이 다른 날을 골랐어요
      if (day && j.date !== days) S.stats = { err: '서버를 새 판으로 올리면 하루씩 볼 수 있어요.', days: days, first: first }; else { S.stats = j; if (day) S.stats.days = days; }
      render();
    }, function (e) { if (S.stats && S.stats.days === days) S.stats = { err: A.friendly(e), days: days, first: first }; if (e.code === 'auth') fail(e); else render(); });
  }
  function tabStats(id, p) {
    if (id !== 'jeongmun') return g.JMHubVisits.detail(visitDeps(), id);
    var st = S.stats;
    var chips = '<div class="chips sm">' + [1, 7, 30].map(function (n) { return '<button type="button" class="chip' + (st && st.days === n ? ' on' : '') + '" data-act="stDays" data-v="' + n + '">' + (n === 1 ? '오늘' : n + '일') + '</button>'; }).join('') + '</div>' + g.JMHubVisits.dayBar(st ? st.days : 7, st && st.first, 'data-act', 'stats');
    var day = st && g.JMHubVisits.isDay(st.days);
    if (!st || st.loading) return '<section class="panel"><h3>사용 통계 <small>정문</small></h3>' + chips + loadingBox() + '</section>';
    if (st.err) return '<section class="panel"><h3>사용 통계</h3>' + chips + '<div class="banner bad">' + esc(st.err) + '</div></section>';
    var v = st.visits || {}, t = st.tot || {}, cls = st.cls || [], mx = Math.max.apply(null, cls.map(function (c) { return c.min; }).concat([1]));
    var daily = st.daily || [], dmx = Math.max.apply(null, daily.map(function (x) { return x.min; }).concat([1]));
    return '<section class="panel"><h3>사용 통계 <small>정문 · 반 이름과 기기 수만(학생 정보 없음)</small></h3>' + chips +
      '<div class="kpis"><div class="kpi"><b>' + ((day ? v.sum : v.today) || 0) + '</b><span>' + (day ? '이날' : '오늘') + ' 연 기기</span></div><div class="kpi"><b>' + (v.total || 0).toLocaleString('ko-KR') + '</b><span>전체 방문(누적)</span></div>' +
      '<div class="kpi"><b>' + Math.round((t.min || 0) / 60 * 10) / 10 + '</b><span>사용 시간(시간)</span></div><div class="kpi"><b>' + (t.act || 0) + '</b><span>학습 활동 횟수</span></div></div>' +
      (daily.length > 1 ? '<h4>날마다 사용 시간(분)</h4><div class="spark" role="img" aria-label="날마다 사용 시간">' + daily.map(function (x) { return '<span style="height:' + Math.max(4, Math.round(x.min / dmx * 100)) + '%" title="' + esc(x.d + ' · ' + x.min + '분') + '"></span>'; }).join('') + '</div>' : '') +
      '<h4>반별 사용 시간</h4>' + (cls.length ? '<ul class="bars">' + cls.map(function (c) { return '<li><span class="bl">' + esc(c.c) + '</span><span class="bb"><i style="width:' + Math.max(2, Math.round(c.min / mx * 100)) + '%"></i></span><span class="bv">' + c.min + '분 · 기기 ' + (c.v || 0) + '</span></li>'; }).join('') + '</ul>' : '<p class="empty sm">' + (day ? '이날' : '이 기간') + ' 반별 기록이 없어요.</p>') +
      '</section>';
  }
  function tabVer(id, p, d) {
    var set = (d && d.set) || {}, stb = S.edit[id] && S.edit[id].stable ? S.edit[id].stable : (set.stable || { ver: '', note: '' });
    var same = S.appV && stb.ver && S.appV === stb.ver;
    return '<div class="grid2"><section class="panel"><h3>지금 배포 번호</h3><p class="big-num">' + esc(S.appV || '—') + '</p><p class="sub">상황판(weather/index.html 의 APP_V). 모든 학교가 같은 코드를 써요 — 학교마다 다른 것은 기능 스위치로 막아요.</p>' +
      '<p class="sub">허브 판 ' + esc(g.HUB_V || '') + ' · 서버 허브 판 ' + (S.old ? '없음(업데이트 필요)' : 'v' + esc(S.srvV)) + '</p></section>' +
      '<section class="panel"><h3>이 학교 안정판 메모</h3><p class="sub">「이 번호까지는 이 학교 교실에서 문제없이 돌았다」를 적어 둬요(새 기능은 정문에서 1~2주 돈 뒤 켜기).</p>' +
      '<label class="lab">안정판 배포 번호<input class="in" id="stbVer" maxlength="14" placeholder="20261207-172" value="' + esc(stb.ver) + '" data-bind="stable" data-f="ver" data-school="' + esc(id) + '"' + (ro() ? ' disabled' : '') + '></label>' +
      '<button type="button" class="btn sm" data-act="stbNow" data-school="' + esc(id) + '"' + (ro() || !S.appV ? ' disabled' : '') + '>지금 번호 넣기</button>' +
      '<label class="lab">메모<textarea class="ta" rows="3" maxlength="200" data-bind="stable" data-f="note" data-school="' + esc(id) + '"' + (ro() ? ' disabled' : '') + ' placeholder="예: 날씨·급식·종 확인 완료">' + esc(stb.note) + '</textarea></label>' +
      '<p class="' + (same ? 'ok-line' : 'sub') + '">' + (stb.ver ? (same ? '✅ 지금 배포가 안정판과 같아요.' : 'ℹ️ 지금 배포(' + esc(S.appV || '—') + ')가 안정판(' + esc(stb.ver) + ')보다 새것일 수 있어요. 새 기능은 꺼 두고 확인해요.') : '') + '</p>' +
      '<div class="row-end"><button type="button" class="btn main" data-act="stbSave" data-school="' + esc(id) + '"' + (ro() ? ' disabled' : '') + '>💾 안정판 메모 저장</button></div>' + roNote() + '</section></div>';
  }

  /* ── 공지 보내기 ── */
  function sendState(pre) {
    if (!S.send || (pre && S.send.pre !== pre)) S.send = { pre: pre || '', schools: pre ? [pre] : [], notice: 'keep', text: '', until: '', reload: 'none', master: 'keep', voice: 'keep', volume: 'keep', wins: {}, msgOn: false, msg: '', result: null };
    return S.send;
  }
  function viewSend() {
    return head('📣 공지 보내기', '여러 학교 상황판에 공지·새로고침·소리·쉬는 시간 창 설정을 한 번에 보내요') + composer('');
  }
  function segs(name, cur, opts) {
    return '<span class="segs" role="group">' + opts.map(function (o) { return '<button type="button" class="seg' + (String(cur) === String(o[0]) ? ' on' : '') + '" data-act="sseg" data-k="' + name + '" data-v="' + o[0] + '" aria-pressed="' + (String(cur) === String(o[0])) + '"' + (ro() ? ' disabled' : '') + '>' + o[1] + '</button>'; }).join('') + '</span>';
  }
  var TRI = [['keep', '그대로'], ['follow', '기기 설정'], ['on', '켬'], ['off', '끔']];
  function composer(pre) {
    var s = sendState(pre), dis = ro() ? ' disabled' : '';
    var schools = ids().map(function (id) { var on = s.schools.indexOf(id) >= 0; return '<label class="pick' + (on ? ' on' : '') + '"><input type="checkbox" data-bind="sschool" value="' + esc(id) + '"' + (on ? ' checked' : '') + dis + '><span>' + esc(shortOf(id)) + '</span></label>'; }).join('');
    var ctl = C.buildCtl({ reload: s.reload, master: s.master, voice: s.voice, volume: s.volume === 'keep' || s.volume === 'follow' ? s.volume : +s.volume, wins: s.wins }, 1);
    var sum = C.describeCtl(ctl);
    if (s.notice === 'set' && s.text.trim()) sum.unshift('📢 공지: 「' + s.text.trim() + '」' + (s.until ? ' (~' + s.until + ')' : ''));
    if (s.notice === 'clear') sum.unshift('📢 공지 내리기');
    if (s.msgOn && s.msg.trim()) sum.push('💬 메시지함 전체 공지: 「' + s.msg.trim().slice(0, 40) + (s.msg.trim().length > 40 ? '…' : '') + '」');
    var ne = s.notice === 'set' ? C.checkNotice({ text: s.text, until: s.until }) : [];
    var can = !ro() && s.schools.length && sum.length && !ne.length;
    var msgOff = s.schools.filter(function (id) { var p = prof(id); return p && !C.effectiveFeatures(p, ((S.detail[id] || {}).set || {}).features).msgbox; });
    var res = s.result ? '<div class="banner ok" role="status">✅ 보냈어요: ' + s.result.map(function (r) { return esc(shortOf(r.school)) + (r.rev ? ' 원격 ' + r.rev : '') + (r.srev ? ' 설정 ' + r.srev : '') + (r.msgId ? ' 메시지' : ''); }).join(' · ') + ' — 상황판은 다음 서버 확인(수업 시간 10분 안, 화면을 만지면 바로) 때 받아요.</div>' : '';
    return res + '<div class="grid2 wide-first"><section class="panel compose">' +
      '<h3>1. 받는 학교</h3><div class="picks">' + schools + '<button type="button" class="btn sm" data-act="sall"' + dis + '>모두</button></div>' +
      '<h3>2. 상황판 공지 한 줄</h3>' + segs('notice', s.notice, [['keep', '그대로'], ['set', '새 공지'], ['clear', '공지 내리기']]) +
      (s.notice === 'set' ? '<div class="nrow"><input class="in grow" maxlength="120" placeholder="예: 오늘 3시에 상황판 점검이 있어요" value="' + esc(s.text) + '" data-bind="stext" aria-label="공지 글"' + dis + '><label class="lab inl">끝나는 날<input type="date" class="in" value="' + esc(s.until) + '" data-bind="suntil"' + dis + '></label></div>' + (ne.length ? '<p class="err">' + esc(ne[0]) + '</p>' : '<p class="sub">' + s.text.length + '/120자 · 비워 두면 내릴 때까지</p>') : '') +
      '<h3>3. 새로고침</h3>' + segs('reload', s.reload, [['none', '안 함'], ['soft', '새로고침(창 닫힌 뒤)'], ['hard', '강제 다시 열기']]) +
      '<h3>4. 소리</h3><div class="ctl-grid"><span>소리 전체</span>' + segs('master', s.master, TRI) + '<span>음성 안내</span>' + segs('voice', s.voice, TRI) +
      '<span>크기</span>' + segs('volume', s.volume, [['keep', '그대로'], ['follow', '기기 설정'], ['20', '20'], ['40', '40'], ['60', '60'], ['80', '80'], ['100', '100']]) + '</div>' +
      '<h3>5. 쉬는 시간 창</h3><div class="ctl-grid">' + C.BREAK.map(function (b) { return '<span>' + esc(b[1]) + '</span>' + segs('w:' + b[0], s.wins[b[0]] || 'keep', TRI); }).join('') + '</div>' +
      '<h3>6. 메시지함 전체 공지 <small>(메시지함을 쓰는 학교 기기에만)</small></h3><label class="rem"><input type="checkbox" data-bind="smsgon"' + (s.msgOn ? ' checked' : '') + dis + '><span class="bx" aria-hidden="true"></span><span>메시지함으로도 보내기</span></label>' +
      (s.msgOn ? '<textarea class="ta" rows="3" maxlength="1000" data-bind="smsg" placeholder="선생님 기기 메시지함에 보일 글"' + dis + '>' + esc(s.msg) + '</textarea>' + (msgOff.length ? '<p class="note">ℹ️ ' + esc(msgOff.map(shortOf).join(', ')) + ' 은(는) 메시지함이 꺼져 있어 받는 기기가 없어요.</p>' : '') : '') +
      '</section><section class="panel sticky"><h3>보낼 내용</h3>' +
      (s.schools.length ? '<p><b>받는 학교:</b> ' + esc(s.schools.map(shortOf).join(', ')) + '</p>' : '<p class="err">받는 학교를 골라 주세요.</p>') +
      (sum.length ? '<ul class="sum">' + sum.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p class="sub">아직 고른 것이 없어요(「그대로」는 안 보내요).</p>') +
      '<button type="button" class="btn main big" data-act="sendGo"' + (can ? '' : ' disabled') + '>📣 공지 보내기</button>' +
      '<p class="sub">학교마다 한 번에 처리돼요. 하나라도 틀리면 아무 학교에도 보내지 않아요.</p>' + roNote() + '</section></div>';
  }

  /* ── 메시지함 ── */
  function viewInbox() { return head('💬 메시지함', '학교별 받은편지함 · 앱 의견') + inboxBody(''); }
  function inboxIds() { return ids().concat(linkRows().filter(function (x) { return !x.only; }).map(function (x) { return x.id; })); }
  function inboxBody(id) {
    var j = S.inbox[id || '*'];
    if (!j) return loadingBox('메시지를 불러오는 중…');
    var f = (S.inboxFilter || '*'), users = j.users || {};
    var msgs = (j.msgs || []).filter(function (m) { return id || f === '*' || (m.school || 'jeongmun') === f; }).slice().sort(function (a, b) { return b.t - a.t; });
    var fbs = (j.fb || []).filter(function (x) { return !isReport(x) && (id || f === '*' || (x.school || 'jeongmun') === f); }).slice().sort(function (a, b) { return b.t - a.t; });
    var chips = id ? '' : '<nav class="chips sm" aria-label="학교 거르기"><button type="button" class="chip' + (f === '*' ? ' on' : '') + '" data-act="ifilter" data-v="*">모든 학교</button>' + inboxIds().map(function (x) { return '<button type="button" class="chip' + (f === x ? ' on' : '') + '" data-act="ifilter" data-v="' + esc(x) + '">' + esc(shortOf(x)) + '</button>'; }).join('') + '</nav>';
    var ml = msgs.length ? msgs.slice(0, 80).map(function (m) {
      var u = users[m.uid] || {}, sc = m.school || 'jeongmun', isIn = m.dir === 'in', un = isIn && !m.aRead && !m.arch;
      var who = m.uid === '*' ? '📢 전체 공지' : isIn ? esc(u.name || '이름 없음') : '↩️ 답장 → ' + esc(u.name || '');
      var rp = S.reply === m.id;
      return '<li class="msg' + (un ? ' un' : '') + (isIn ? '' : ' out') + '"><div class="mh"><span class="tag sc">' + esc(shortOf(sc)) + '</span><b>' + who + '</b><time>' + when(m.t) + '</time></div><p>' + esc(m.text) + '</p>' +
        (isIn ? '<div class="ma">' + (un ? '<button type="button" class="btn sm" data-act="mRead" data-id="' + esc(m.id) + '" data-school="' + esc(id) + '">읽음</button>' : '<span class="sub">읽음</span>') +
          '<button type="button" class="btn sm" data-act="mReply" data-id="' + esc(m.id) + '">↩️ 답장</button></div>' +
          (rp ? '<div class="reply"><textarea class="ta" id="replyTxt" rows="3" maxlength="1000" placeholder="답장(그 기기 메시지함에 보여요)"></textarea><div class="row-end"><button type="button" class="btn" data-act="mReply" data-id="">닫기</button><button type="button" class="btn main" data-act="mSend" data-id="' + esc(m.id) + '" data-to="' + esc(m.uid) + '" data-school="' + esc(id) + '">보내기</button></div></div>' : '') : '') + '</li>';
    }).join('') : '<li class="empty sm">메시지가 없어요.</li>';
    var KIND = { bug: '🐞 고장·불편', wish: '💡 바라는 기능', praise: '💖 칭찬', etc: '📝 기타' };
    // 고장 신고(2026-12-08 failclosed): 화면이 학교 설정·자료를 못 읽으면 보드가 스스로 보내요(app='고장신고'). 안 읽은 신고를 맨 위에 학교별로 알려요.
    var isFail = function (x) { return x && x.app === '고장신고'; };
    var failUn = (j.fb || []).filter(function (x) { return isFail(x) && !x.read && (id || f === '*' || (x.school || 'jeongmun') === f) && (!id || (x.school || 'jeongmun') === id); }), failBy = {};
    failUn.forEach(function (x) { var sc = x.school || 'jeongmun'; failBy[sc] = (failBy[sc] || 0) + 1; });
    var failBanner = failUn.length ? '<div class="banner bad" role="status"><b>🚨 고장 신고 ' + failUn.length + '건</b> (안 읽음) — ' + Object.keys(failBy).map(function (sc) { return esc(shortOf(sc)) + ' ' + failBy[sc] + '건'; }).join(' · ') + '. 아래 「앱 의견」에서 어느 칸·어떤 오류인지 보고, 확인하면 「읽음」을 눌러 주세요.</div>' : '';
    var fl = fbs.length ? fbs.slice(0, 60).map(function (x) {
      return '<li class="msg' + (x.read ? '' : ' un') + '"><div class="mh"><span class="tag sc">' + esc(shortOf(x.school || 'jeongmun')) + '</span><b>' + (isFail(x) ? '🚨 고장 신고' : esc(KIND[x.kind] || x.kind) + ' · ' + esc(x.app)) + '</b><time>' + when(x.t) + '</time></div>' + (x.title ? '<p><b>' + esc(x.title) + '</b></p>' : '') + '<p>' + esc(x.text) + '</p>' + (x.contact ? '<p class="sub">연락: ' + esc(x.contact) + '</p>' : '') +
        '<div class="ma">' + (x.read ? '<span class="sub">읽음</span>' : '<button type="button" class="btn sm" data-act="fRead" data-id="' + esc(x.id) + '" data-school="' + esc(id) + '">읽음</button>') + '<button type="button" class="btn sm" data-act="fDel" data-id="' + esc(x.id) + '" data-school="' + esc(id) + '">지우기</button></div></li>';
    }).join('') : '<li class="empty sm">앱 의견이 없어요.</li>';
    var bcBox = id ? '<div class="bc"><h4>📢 ' + esc(shortOf(id)) + ' 메시지함 전체 공지</h4>' + (LINK_ID.test(id) ? '<p class="sub">메시지함으로 글을 한 번이라도 보낸 기기에 보여요.</p>' : '') + '<textarea class="ta" id="bcTxt" rows="2" maxlength="1000" placeholder="이 학교 메시지함 기기 모두에게"' + (ro() ? ' disabled' : '') + '></textarea><div class="row-end"><button type="button" class="btn main" data-act="bcSend" data-school="' + esc(id) + '"' + (ro() ? ' disabled' : '') + '>보내기</button></div></div>' : '';
    return failBanner + chips + '<div class="grid2"><section class="panel"><h3>받은편지함 <small>' + msgs.filter(function (m) { return m.dir === 'in' && !m.aRead && !m.arch; }).length + '개 안 읽음</small></h3>' + bcBox + '<ul class="msgs">' + ml + '</ul></section>' +
      '<section class="panel"><h3>앱 의견 <small>상황판·글자 짝꿍 「개발자에게 의견 보내기」</small></h3><ul class="msgs">' + fl + '</ul></section></div>' +
      (S.old && !id ? '<p class="note">ℹ️ 서버 업데이트 전이라 학교 칸이 없어 모든 글이 정문으로 보여요.</p>' : '');
  }

  /* ── 학교 더하기: 찾아서 누르면 바로 만들어져요(docs/new-school.md) ── */
  function wiz() { if (!S.wiz) S.wiz = { q: '', atpt: 'B10', rows: null, err: '', busy: false, link: null }; return S.wiz; }
  function viewAdd() {
    var w = wiz(), res = ''; if (w.link && HOME) return linkForm(head('학교 더하기', ''));
    var h = head('학교 더하기', '학교를 찾아 누르면 바로 만들어져요.');
    if (!HOME) return h + (S.housesLoaded ? '<div class="banner bad">학교를 만드는 데 필요한 자료를 받지 못했어요. <button type="button" class="btn sm" data-act="wAgain">다시 받기</button></div>' : loadingBox());
    if (w.busy) res = loadingBox('나이스에서 찾는 중…');
    else if (w.err) res = '<div class="banner bad">' + esc(w.err) + '</div>';
    else if (w.rows) res = w.rows.length ? '<ul class="picklist">' + w.rows.map(function (r, i) { var ok = L().fits('class', r.kind) || L().fits('school', r.kind); return '<li><button type="button" class="pickrow" data-act="wPick" data-i="' + i + '"' + (ok ? '' : ' disabled') + '><b>' + esc(r.name) + '</b><span>' + esc(r.kind) + ' · ' + esc(r.atptName) + (ok ? '' : ' · 지금은 초등학교 특수학급과 특수학교만 만들 수 있어요') + '</span><small>' + esc(r.addr) + '</small></button></li>'; }).join('') + '</ul>' + (w.total > w.rows.length ? '<p class="sub">찾은 학교 ' + w.total + '곳 중 5곳만 보여요. 이름을 더 길게 적어 주세요.</p>' : '') : '<div class="empty">찾은 학교가 없어요. 이름과 시·도를 확인해 주세요.</div>';
    return h + '<section class="panel"><form class="srch" id="wForm" autocomplete="off"><label class="lab">시·도<select class="in" id="wAtpt">' + C.ATPT.map(function (a) { return '<option value="' + a[0] + '"' + (w.atpt === a[0] ? ' selected' : '') + '>' + a[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="lab grow">학교 이름<input class="in" id="wQ" maxlength="30" placeholder="예: 배봉초등학교" value="' + esc(w.q) + '" enterkeyhint="search"></label><button type="submit" class="btn main">찾기</button></form>' + res + '</section>';
  }
  function wSearch() {
    var w = wiz(); w.q = $('wQ').value.trim(); w.atpt = $('wAtpt').value;
    if (C.line(w.q).length < 2) { toast('학교 이름을 두 글자 이상 적어 주세요.', true); return; }
    w.busy = true; w.err = ''; w.rows = null; render();
    fetch(C.searchUrl(w.q, w.atpt), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (j) {
      var p = C.parseSchoolInfo(j); w.busy = false;
      if (!p.ok) { w.err = '나이스 오류: ' + p.message; } else { w.rows = p.rows; w.total = p.total; }
      render();
    }, function () { w.busy = false; w.err = '나이스에 연결하지 못했어요(학교 방화벽·인터넷 확인).'; render(); });
  }

  /* ── 정보 ── */
  function viewAbout() {
    var exp = A.expires();
    return head('⚙️ 정보', '로그인 · 앱 설치 · 서버 배포') + '<div class="grid2"><section class="panel"><h3>로그인</h3><ul class="facts big"><li>🔑 ' + (A.remembered() ? '이 기기 기억 중' : '이 창에서만(닫으면 다시 물어요)') + '</li><li>⏳ 만료 ' + full(exp) + ' <small>(쓸 때마다 늘어나요, 최대 30일)</small></li></ul>' +
      '<button type="button" class="btn danger big" data-act="logout">🔒 로그아웃(이 기기 열쇠 지우기)</button>' +
      '<h3>앱으로 설치</h3><p class="sub">폰 홈 화면에 「LAB 관리」 아이콘으로 설치하면 앱처럼 열려요. 인터넷이 없어도 화면 틀은 열려요(자료는 보관하지 않아요).</p>' +
      (g.JMInstall && g.JMInstall.standalone() ? '<p class="sub">✅ 이미 앱으로 열었어요.</p>' : '<button type="button" class="btn main" data-act="install">📲 앱으로 설치</button>' + (g.JMInstall ? g.JMInstall.noteHtml() : '') + '<p class="sub">PC는 바탕화면, 폰은 홈 화면에 「LAB 관리」 아이콘이 생겨요. 단추가 안 되면 안내가 떠요.</p>') +
      '<h3>다른 관리 화면</h3><p><a class="btn" href="' + BOARD + 'admin/" target="_blank" rel="noopener">📱 정문 관리자 앱(에이랩 승인·전광판·행사)</a></p></section>' +
      '<section class="panel"><h3>서버 <small>' + (S.old ? '⚠️ 업데이트 필요' : '✅ 허브 v' + esc(S.srvV)) + '</small></h3>' +
      '<p>허브는 기존 <b>메시지함 Apps Script 웹 앱</b>을 같이 써요(새 서버·비용 없음).' + (S.old || S.err ? '' : ' 지금 연결돼 있어요.') + '</p>' + (S.old ? '' : '<details class="how"><summary>서버 코드를 새로 올리는 방법</summary>') +
      '<p>저장소의 <code>weather/notices-backend/Code.gs</code> 를 Apps Script 에 붙여 넣고 <b>새 버전으로 배포</b>해요.</p>' +
      '<ol class="todo"><li>메시지함 시트 → 확장 프로그램 → Apps Script 열기</li><li><code>Code.gs</code> 내용을 저장소 최신 파일로 통째로 바꾸고 저장</li><li>배포 → 배포 관리 → 연필(수정) → 버전 「새 버전」 → 배포 <small>(웹 앱 주소는 그대로)</small></li><li>이 화면 새로고침 → 위에 「✅ 서버 연결」이 보이면 끝</li></ol>' +
      '<p class="sub">시트에 탭 「학교설정」이 저절로 생기고, 메시지·메시지사용자·앱의견 탭 끝에 「학교」 칸이 덧붙어요(비면 정문). 정문 상황판·폰 관리자 앱은 그대로 동작해요.</p>' + (S.old ? '' : '</details>') +
      '<p class="sub">허브 판 ' + esc(g.HUB_V || '') + (A.mock ? ' · 시험 모드' : '') + '</p></section></div>';
  }

  /* ───── 동작 ───── */
  function saveSet(id, set, okMsg) {
    if (ro()) return;
    S.busy = true;
    return A.call({ action: 'hubSet', school: id, set: set, by: '통합 관리' }).then(function (j) {
      S.busy = false; S.detail[id] = j; S.edit[id] = {}; toast(okMsg || '저장했어요');
      return refreshList().then(render, render);
    }, function (e) { S.busy = false; fail(e); });
  }
  function act(el) {
    var a = el.getAttribute('data-act'), id = el.getAttribute('data-school') || '', ed = S.edit[id] || (S.edit[id] = {});
    if (a === 'alabReload') { g.JMHubAlab.ensure(alabDeps(), true); render(); return; }
    if (a === 'reload') { S.detail = {}; S.inbox = {}; S.stats = null; tries = {}; loadAll(); return; }
    if (a === 'logout') { ask('로그아웃할까요? 이 기기에 기억한 열쇠를 지워요.', function () { A.logout().then(function () { showLock('로그아웃했어요.'); }); }, '로그아웃'); return; }
    if (a === 'install') { if (g.JMInstall) g.JMInstall.click(); return; }
    if (a === 'saveMemo') { var mv = $('memo').value; saveSet(id, { memo: mv.trim() ? mv : null }, '메모를 저장했어요'); return; }
    if (a === 'feat') {
      var f = featState(id, S.detail[id]), k = el.getAttribute('data-k'), v = el.getAttribute('data-v');
      if (v === 'def') delete f[k]; else f[k] = v === 'on';
      render(); return;
    }
    if (a === 'featReset') { delete ed.feat; render(); return; }
    if (a === 'featSave') {
      var fs = featState(id, S.detail[id]);
      ask(shortOf(id) + ' 기능 설정을 저장할까요? 상황판은 다음 서버 확인 때 바뀌어요.', function () { saveSet(id, { features: Object.keys(fs).length ? fs : null }, '기능을 저장했어요'); }, '저장');
      return;
    }
    if (a === 'bellAdd') { var t = ed.bell.tables[el.getAttribute('data-t')], last = t[t.length - 1]; var st0 = last ? last.to : '09:00', m = C.hm(st0) + 10; var hh = function (x) { return pad(Math.floor(x / 60) % 24) + ':' + pad(x % 60); }; t.push({ from: hh(m), to: hh(m + 40), label: '' }); render(); return; }
    if (a === 'bellDel') { ed.bell.tables[el.getAttribute('data-t')].splice(+el.getAttribute('data-i'), 1); render(); return; }
    if (a === 'bellSave') { var cb = C.cleanBell(ed.bell); ask('시정표를 저장할까요? 종·네온 간판·쉬는 시간 창이 이 시각으로 바뀌어요.', function () { saveSet(id, { bell: cb }, '시정표를 저장했어요'); }, '저장'); return; }
    if (a === 'bellRevert') { ask('허브에서 바꾼 시정표를 지우고 학교 프로필 값으로 돌아갈까요?', function () { saveSet(id, { bell: null }, '프로필 시정표로 돌아갔어요'); }, '되돌리기'); return; }
    if (a === 'offAdd') { var d0 = new Date(), ds = d0.getFullYear() + '-' + pad(d0.getMonth() + 1) + '-' + pad(d0.getDate()); ed.off.push([ds, ds, '']); render(); return; }
    if (a === 'offDel') { ed.off.splice(+el.getAttribute('data-i'), 1); render(); return; }
    if (a === 'offSave') { var co = C.cleanOffDays(ed.off); saveSet(id, { offDays: co.length ? co : null }, '쉬는 날을 저장했어요'); return; }
    if (a === 'offRevert') { saveSet(id, { offDays: null }, '프로필 쉬는 날로 돌아갔어요'); return; }
    if (a === 'stbNow') { ed.stable = Object.assign({ ver: '', note: '' }, ed.stable || ((S.detail[id] || {}).set || {}).stable || {}); ed.stable.ver = S.appV; render(); return; }
    if (a === 'stbSave') { var sv = ed.stable || ((S.detail[id] || {}).set || {}).stable || { ver: '', note: '' }; if (sv.ver && !/^\d{8}-\d{1,4}$/.test(sv.ver)) { toast('배포 번호는 20261207-172 모양이에요.', true); return; } saveSet(id, { stable: sv.ver || sv.note ? { ver: sv.ver, note: sv.note } : null }, '안정판 메모를 저장했어요'); return; }
    if (a === 'day') { var dv = g.JMHubVisits.asDays(el.getAttribute('data-v')); if (dv) { loadStats(dv); render(); } return; }
    if (a === 'stDays') { loadStats(+el.getAttribute('data-v')); render(); return; }
    if (a === 'sseg') { var s = sendState(S.send && S.send.pre), key = el.getAttribute('data-k'), val = el.getAttribute('data-v'); if (/^w:/.test(key)) s.wins[key.slice(2)] = val; else s[key] = val; s.result = null; render(); return; }
    if (a === 'sall') { var s2 = sendState(S.send && S.send.pre); s2.schools = s2.schools.length === ids().length ? [] : ids(); render(); return; }
    if (a === 'sendGo') { sendGo(); return; }
    if (a === 'ifilter') { S.inboxFilter = el.getAttribute('data-v'); render(); return; }
    if (a === 'mReply') { S.reply = el.getAttribute('data-id') || null; render(); if (S.reply) setTimeout(function () { var t2 = $('replyTxt'); if (t2) t2.focus(); }, 30); return; }
    if (a === 'mRead' || a === 'fRead' || a === 'fDel') {
      var go2 = function () { A.call({ action: a === 'mRead' ? 'msgAdminAct' : 'msgAdminFbAct', op: a === 'fDel' ? 'delete' : 'read', ids: [el.getAttribute('data-id')] }).then(function () { return reloadInbox(id); }).then(render, fail); };
      if (a === 'fDel') ask('이 의견을 지울까요? (시트에는 「삭제」 표시만 남아요)', go2, '지우기'); else go2();
      return;
    }
    if (a === 'mSend') {
      var tx = ($('replyTxt') || {}).value || '';
      if (!tx.trim()) { toast('답장을 적어 주세요.', true); return; }
      A.call({ action: 'msgAdminSend', to: el.getAttribute('data-to'), text: tx, re: el.getAttribute('data-id') }).then(function () { S.reply = null; toast('답장을 보냈어요'); return reloadInbox(id); }).then(render, fail);
      return;
    }
    if (a === 'bcSend') {
      var bt = ($('bcTxt') || {}).value || '';
      if (!bt.trim()) { toast('공지 글을 적어 주세요.', true); return; }
      ask(shortOf(id) + ' 메시지함 기기 모두에게 보낼까요?', function () { A.call({ action: 'msgAdminSend', to: '*', school: id, text: bt }).then(function () { toast('공지를 보냈어요'); return reloadInbox(id); }).then(render, fail); }, '보내기');
      return;
    }
    // 학교 더하기
    var w = wiz();
    if (a === 'wAgain') { S.housesLoaded = false; render(); loadHouses(); return; }
    if (a === 'wPick') { // 누르면 바로 만들어요. 이미 만든 학교면 그대로 열고, 날씨 위치를 못 찾았을 때만 골라 달라고 해요
      var lr = linkFrom(w.rows[+el.getAttribute('data-i')]), old = links().filter(function (x) { return x.id === L().idOf(lr.neis); })[0];
      w.link = old ? old.set : lr; w.made = w.saved = !!old; w.sido = '';
      if (!old && lr.place) linkMake(); else render();
      g.scrollTo(0, 0); return;
    }
    if (a === 'lEdit') { var lx = links().filter(function (x) { return x.id === el.getAttribute('data-id'); })[0]; if (lx) { w.link = lx.set; w.made = w.saved = true; location.hash = '#/add'; } return; }
    if (a === 'lPic') { w.link.tpl = el.getAttribute('data-v'); w.made = false; render(); return; }
    if (a === 'lMake') { linkMake(); return; }
    if (a === 'lRep') {
      var rs = (S.saved || []).filter(function (x) { return x.school === el.getAttribute('data-id') && (x.dev || '') === el.getAttribute('data-v'); }).map(function (x) { return x.id; }).slice(0, 50);
      ask('이 기기가 보낸 저장 소식을 지울까요? 남은 기기의 설정이 보여요. 그 기기의 상황판은 그대로예요.', function () { A.call({ action: 'msgAdminFbAct', op: 'delete', ids: rs }).then(refreshAll).then(render, fail); }, '지우기'); return;
    }
    if (a === 'lDel') { // 받은 저장 소식도 같이 지워요(안 지우면 바로 다시 등록돼요)
      var did = el.getAttribute('data-id') || L().idOf(w.link.neis), dx = linkRow(did);
      ask((dx ? dx.set.neis.name : '이 학교') + '를 목록에서 뺄까요? 그 학교 상황판은 그대로 열리고, 그 학교에서 설정을 다시 저장하면 다시 등록돼요.', function () {
        var fids = (S.saved || []).filter(function (x) { return x.school === did; }).map(function (x) { return x.id; }).slice(0, 50), known = links().some(function (x) { return x.id === did; });
        (fids.length ? A.call({ action: 'msgAdminFbAct', op: 'delete', ids: fids }) : Promise.resolve()).then(function () { return known ? A.call({ action: 'hubSet', school: did, set: { memo: null } }) : null; }).then(refreshAll).then(function () { delete S.checked[did]; S.wiz = null; location.hash = '#/'; render(); }, fail);
      }, '빼기'); return;
    }
    if (a === 'lCopy') { a = 'share'; el.setAttribute('data-u', linkText(w.link)); }
    if (a === 'wBack') { w.link = null; render(); return; }
    if (a === 'share') {
      var su = el.getAttribute('data-u') || '', sdone = function () { toast(el.getAttribute('data-act') === 'lCopy' ? '복사했어요. 선생님께 붙여 넣어 보내 주세요.' : '복사했어요. 카톡에 붙여 넣으면 이 학교 이름과 그림으로 미리보기가 나와요.'); };
      (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(su) : Promise.reject()).then(sdone, function () {
        try { var t3 = document.createElement('textarea'); t3.value = su; t3.style.cssText = 'position:fixed;left:-999px'; document.body.appendChild(t3); t3.select(); var ok3 = document.execCommand('copy'); t3.remove(); if (ok3) sdone(); else toast('복사가 안 돼요. 이 주소를 직접 써 주세요: ' + su, true); } catch (e3) { toast('복사가 안 돼요. 이 주소를 직접 써 주세요: ' + su, true); }
      });
      return;
    }
  }
  function reloadInbox(id) { delete S.inbox[id || '*']; delete S.inbox['*']; return loadInbox(id).then(function () { return refreshList(); }); }
  function sendGo() {
    var s = S.send; if (!s || ro()) return;
    var body = { action: 'hubSend', schools: s.schools.slice(), by: '통합 관리' };
    var ctl = C.buildCtl({ reload: s.reload, master: s.master, voice: s.voice, volume: s.volume === 'keep' || s.volume === 'follow' ? s.volume : +s.volume, wins: s.wins });
    if (ctl) body.ctl = ctl;
    if (s.notice === 'set') body.notice = { text: s.text.trim(), until: s.until || '' };
    if (s.notice === 'clear') body.notice = null;
    if (s.msgOn && s.msg.trim()) body.msg = s.msg.trim();
    ask(s.schools.map(shortOf).join(', ') + ' 에 보낼까요?', function () {
      A.call(body).then(function (j) {
        s.result = j.sent || []; s.notice = 'keep'; s.text = ''; s.until = ''; s.reload = 'none'; s.msgOn = false; s.msg = '';
        S.detail = {}; toast('보냈어요'); return refreshList();
      }).then(render, fail);
    }, '보내기');
  }
  function bind(el) {
    var b = el.getAttribute('data-bind'), id = el.getAttribute('data-school') || '', ed = S.edit[id] || (S.edit[id] = {}), v = el.value;
    if (b === 'memo') { ed.memo = v; return false; }
    if (b === 'bell') { var row = ed.bell.tables[el.getAttribute('data-t')][+el.getAttribute('data-i')], f = el.getAttribute('data-f'); row[f] = v; if (f === 'kind' && v === 'class') delete row.kind; return 'soft'; }
    if (b === 'off') { ed.off[+el.getAttribute('data-i')][+el.getAttribute('data-f')] = v; return 'soft'; }
    if (b === 'stable') { ed.stable = Object.assign({ ver: '', note: '' }, ed.stable || ((S.detail[id] || {}).set || {}).stable || {}); ed.stable[el.getAttribute('data-f')] = v.trim ? (el.getAttribute('data-f') === 'ver' ? v.trim() : v) : v; return false; }
    var s = S.send;
    if (b === 'sschool' && s) { var i = s.schools.indexOf(v); if (el.checked && i < 0) s.schools.push(v); if (!el.checked && i >= 0) s.schools.splice(i, 1); s.result = null; return true; }
    if (b === 'stext' && s) { s.text = v; return 'soft'; }
    if (b === 'suntil' && s) { s.until = v; return true; }
    if (b === 'smsgon' && s) { s.msgOn = el.checked; return true; }
    if (b === 'smsg' && s) { s.msg = v; return 'soft'; }
    if (/^l(name|sido|gu)$/.test(b)) return linkBind(b, v);
    return false;
  }

  /* ───── 시작 ───── */
  function showMoved() { // 옛 집(정문과 같은 주소): 이사 안내만. 옛 화면 보관함도 지워요
    $('main').hidden = true; $('lock').hidden = false; $('lockForm').hidden = true;
    document.querySelector('.lock-sub').textContent = '정문 상황판과 섞이지 않게 새 주소로 이사했어요.';
    var a = document.createElement('a'); a.className = 'btn main big'; a.href = PLACE.HOME; a.target = '_blank'; a.rel = 'noopener'; a.textContent = '새 주소로 가기';
    var p = document.createElement('p'); p.className = 'sub'; p.textContent = '예전에 설치한 「LAB 관리」 앱은 지우고, 새 주소에서 다시 설치해 주세요.';
    $('lockForm').after(a, p);
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (x) { if (/\/hub\/$/.test(x.scope)) x.unregister(); }); }, function () {});
  }
  function start() {
    if (PLACE.moved) { showMoved(); return; }
    $('lockForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var pin = $('pin').value; $('pin').value = '';
      $('lockGo').disabled = true; $('lockMsg').textContent = '확인하는 중…'; $('lockMsg').className = 'lock-msg';
      A.login(pin, $('rem').checked).then(function () { pin = ''; showMain(); }, function (err) { pin = ''; $('lockGo').disabled = false; $('lockMsg').textContent = A.friendly(err); $('lockMsg').className = 'lock-msg bad'; });
    });
    document.addEventListener('click', function (e) { var el = e.target.closest && e.target.closest('[data-act]'); if (el && !el.disabled && !$('main').hidden) { e.preventDefault(); act(el); } });
    var softT = 0;
    function onBind(e) {
      var el = e.target; if (!el.getAttribute || !el.getAttribute('data-bind')) return;
      var r = bind(el);
      if (r === true) render();
      else if (r === 'soft') { clearTimeout(softT); softT = setTimeout(function () { var ae = document.activeElement, sel = ae && ae.getAttribute ? { b: ae.getAttribute('data-bind'), f: ae.getAttribute('data-f'), i: ae.getAttribute('data-i'), t: ae.getAttribute('data-t'), p: ae.selectionStart } : null; if (e.type === 'change' || !sel) { render(); return; } render(); restoreFocus(sel); }, e.type === 'change' ? 0 : 450); }
    }
    document.addEventListener('input', function (e) { if (e.target && e.target.id === 'wQ') wiz().q = e.target.value; onBind(e); }); /* 목록이 늦게 와서 화면을 다시 그려도 적던 학교 이름이 남게 */ document.addEventListener('change', onBind);
    g.JMHubVisits.bindPicker(); document.addEventListener('change', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-day') === 'stats') { var dv = g.JMHubVisits.asDays(e.target.value); if (dv) { loadStats(dv); render(); } } });
    document.addEventListener('submit', function (e) { if (e.target && e.target.id === 'wForm') { e.preventDefault(); wSearch(); } });
    g.addEventListener('hashchange', function () { S.reply = null; render(); g.scrollTo(0, 0); });
    g.addEventListener('jm-hub-auth', function (e) { if (!e.detail.on && !$('main').hidden) showLock('로그인이 풀렸어요. 다시 넣어 주세요.'); });
    if (g.JMInstall) g.JMInstall.onChange(function (st) { if (st === 'installed' || st === 'accepted') toast('✅ 설치했어요. 바탕화면·홈 화면의 「LAB 관리」를 열어요'); else if (st === 'dismissed') toast('설치를 취소했어요', true); if (!$('main').hidden && (S.route.name === 'home' || S.route.name === 'about')) render(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && A.loggedIn() && !$('main').hidden && Date.now() - S.listAt > 60000) refreshAll().then(render, function () {}); });
    setInterval(function () { if (!document.hidden && A.loggedIn() && !$('main').hidden && /^(home|health|structure|datacheck)$/.test(S.route.name) && !S.loading && HOME) { var was = linkSig(); refreshAll().then(function () { if (S.route.name === 'home' || (/^(health|structure|datacheck)$/.test(S.route.name) && linkSig() !== was)) render(); }, function () {}); } }, 60000); // 점검 화면은 학교가 바뀌었을 때만 다시 그려요 · // 학교가 저장하면 켜 둔 화면에도 1분 안에 나와요
    if (A.loggedIn()) showMain(); else showLock();
    if ('serviceWorker' in navigator && location.protocol === 'https:' && !A.mock) navigator.serviceWorker.register('sw.js?v=' + (g.HUB_V || '0')).catch(function () {});
  }
  function restoreFocus(sel) {
    if (!sel || !sel.b) return;
    var q = '[data-bind="' + sel.b + '"]' + (sel.f != null ? '[data-f="' + sel.f + '"]' : '') + (sel.i != null ? '[data-i="' + sel.i + '"]' : '') + (sel.t != null ? '[data-t="' + sel.t + '"]' : '');
    var el = document.querySelector(q); if (!el) return;
    el.focus(); try { if (sel.p != null && el.setSelectionRange) el.setSelectionRange(sel.p, sel.p); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  g.JMHub = { state: function () { return S; }, render: render };
})(window);
