/* API 도감 화면. 자료는 data/apis.json 하나예요(적는 법: README.md). 바깥 주소는 부르지 않고 링크만 열어요. */
(function () {
  'use strict';
  var COST = { free: '무료', asis: '무료로 쓰는 중', limit: '무료 · 한도 있음', paid: '돈이 들어요' };
  var KEY = { none: '열쇠 필요 없음', optional: '열쇠 없어도 됨', need: '열쇠 필요' };
  var D = null, st = { view: 'api', group: '', q: '', nokey: false };
  var $ = function (id) { return document.getElementById(id); };
  var esc = JMUtil.esc;
  var app = function (id) { return D.apps.filter(function (a) { return a.id === id; })[0] || { name: id }; };
  var api = function (id) { return D.apis.filter(function (a) { return a.id === id; })[0]; };
  var ready = function (a) { return a.status === 'ready'; };
  var day = function (s) { var p = s.split('-'); return +p[0] + '년 ' + +p[1] + '월 ' + +p[2] + '일'; };
  var ext = function (url, text, cls) { return '<a' + (cls ? ' class="' + cls + '"' : '') + ' href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(text) + '</a>'; };
  var badge = function (a) { return ready(a) ? '<span class="badge ready">준비만 해 둠</span>' : '<span class="badge ' + a.cost + '">' + COST[a.cost] + '</span>'; };

  function match(a) {
    if (st.nokey && a.key === 'need') return false;
    if (!st.q) return true;
    var hay = [a.name, a.by, a.one].concat(a.uses.map(function (u) { return app(u.app).name + ' ' + u.how; })).join(' ').toLowerCase();
    return st.q.toLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function drawGroups() {
    var pool = D.apis.filter(match);
    $('groups').innerHTML = [{ id: '', name: '전체' }].concat(D.groups).map(function (g) {
      var n = pool.filter(function (a) { return !g.id || a.group === g.id; }).length;
      return '<button type="button" data-g="' + g.id + '" aria-pressed="' + (st.group === g.id) + '">' + esc(g.name) + ' <small>' + n + '</small></button>';
    }).join('');
  }
  function viewApi() {
    var list = D.apis.filter(function (a) { return match(a) && (!st.group || a.group === st.group); });
    if (!list.length) return '<div class="empty"><p>찾는 API가 없어요.</p><button type="button" id="reset">모두 다시 보기</button></div>';
    return '<ul class="grid">' + list.map(function (a) {
      var foot = ready(a) ? '지금은 쓰지 않아요' : esc(app(a.uses[0].app).name) + (a.uses.length > 1 ? ' 외 ' + (a.uses.length - 1) + '곳에서 써요' : '에서 써요');
      return '<li><button type="button" class="card" data-api="' + a.id + '"><span class="hd"><img src="img/' + a.icon + '.webp" alt="" width="60" height="60" loading="lazy">' + badge(a) + '</span>' +
        '<strong>' + esc(a.name) + '</strong><span class="one">' + esc(a.one) + '</span><span class="ft">' + foot + '<br>' + KEY[a.key] + '</span></button></li>';
    }).join('') + '</ul>';
  }
  function viewApp() {
    return '<ul class="rows">' + D.apps.map(function (p) {
      var us = [];
      D.apis.forEach(function (a) { if (!ready(a)) a.uses.forEach(function (u) { if (u.app === p.id) us.push([a, u]); }); });
      if (!us.length) return '';
      return '<li><h3>' + (p.url ? ext(p.url, p.name) : esc(p.name)) + '</h3><ul class="uses">' + us.map(function (x) {
        return '<li><button type="button" class="link" data-api="' + x[0].id + '">' + esc(x[0].name) + '</button><span>' + esc(x[1].how) + '</span></li>';
      }).join('') + '</ul></li>';
    }).join('') + '</ul>';
  }
  function viewLog() {
    var now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    var dates = D.dates.map(function (x) { return { x: x, n: Math.round((Date.parse(x.date) - today) / 864e5) }; }).filter(function (d) { return d.n >= 0; }).sort(function (a, b) { return a.n - b.n; });
    return '<h2>챙길 날짜</h2>' + (dates.length ? '<ul class="rows dates">' + dates.map(function (d) {
      return '<li><time datetime="' + d.x.date + '">' + day(d.x.date) + '<span class="left">' + (d.n ? d.n + '일 남음' : '오늘') + '</span></time><span>' + esc(d.x.text) + '<br><button type="button" class="link" data-api="' + d.x.api + '">' + esc(api(d.x.api).name) + ' 보기</button></span></li>';
    }).join('') + '</ul>' : '<p class="lead">다가오는 날짜가 없어요.</p>') +
      '<h2>더하고 고친 기록</h2><ul class="rows log">' + D.log.map(function (l) { return '<li><time datetime="' + l.date + '">' + day(l.date) + '</time><span>' + esc(l.text) + '</span></li>'; }).join('') + '</ul>' +
      '<h2>API는 아니지만 함께 쓰는 곳</h2><ul class="rows help">' + D.helpers.map(function (h) { return '<li>' + ext(h.docs, h.name) + '<span>' + esc(h.what) + '</span><span class="badge ready">' + esc(h.cost) + '</span></li>'; }).join('') + '</ul>';
  }
  function draw() {
    ['api', 'app', 'log'].forEach(function (v) { var t = $('t-' + v), on = v === st.view; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
    $('view').setAttribute('aria-labelledby', 't-' + st.view);
    $('tools').hidden = st.view !== 'api';
    if (st.view === 'api') drawGroups();
    $('view').innerHTML = st.view === 'api' ? viewApi() : st.view === 'app' ? viewApp() : viewLog();
  }
  function open(id) {
    var a = api(id); if (!a) return;
    $('dlg').innerHTML = '<div class="d-hd"><img src="img/' + a.icon + '.webp" alt=""><div><h2 id="dTtl">' + esc(a.name) + '</h2><p>' + esc(a.by) + '</p></div><button type="button" class="x" data-close aria-label="닫기">✕</button></div>' +
      '<div class="d-bd"><p>' + esc(a.one) + '</p><dl><dt>비용</dt><dd>' + badge(a) + '<br>' + esc(a.costText) + '</dd><dt>한도</dt><dd>' + esc(a.limit) + '</dd><dt>열쇠</dt><dd>' + esc(a.keyText) + '</dd></dl>' +
      '<h3>이렇게 썼어요</h3><ul class="uses">' + a.uses.map(function (u) { var p = app(u.app); return '<li><b>' + (p.url ? ext(p.url, p.name) : esc(p.name)) + '</b><span>' + esc(u.how) + '</span></li>'; }).join('') + '</ul>' +
      '<h3>쓰는 차례</h3><ol>' + a.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
      '<h3>알아 둘 점</h3><p class="tip">' + esc(a.tip) + '</p>' +
      '<div class="d-ft">' + ext(a.docs, '공식 안내 열기', 'btn') + (a.sample ? ext(a.sample, '받아 오는 자료 직접 보기', 'btn') : '') + '<small>' + day(a.checked) + '에 확인했어요.</small></div></div>';
    if (!$('dlg').open) $('dlg').showModal();
    $('dlg').scrollTop = 0;
    hash('#' + a.id);
  }
  function hash(h) { try { history.replaceState(null, '', h); } catch (e) { /* 미리 보기 틀 안에서는 막힐 수 있어요 */ } }
  function setView(v) { st.view = v; draw(); }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-api],[data-g],[data-view],[data-close],#reset');
    if (e.target === $('dlg') || (t && t.hasAttribute('data-close'))) return $('dlg').close();
    if (!t || !D) return;
    if (t.dataset.api) return open(t.dataset.api);
    if (t.dataset.view) return setView(t.dataset.view);
    if (t.id === 'reset') { st.group = st.q = ''; st.nokey = false; $('q').value = ''; $('nokey').checked = false; return draw(); }
    st.group = t.dataset.g; draw();
    var b = $('groups').querySelector('[data-g="' + st.group + '"]'); if (b) b.focus();
  });
  document.querySelector('.tabs').addEventListener('keydown', function (e) {
    var vs = ['api', 'app', 'log'], i = vs.indexOf(st.view), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? 2 : 0;
    if (!d || !D) return;
    setView(vs[(i + d) % 3]); $('t-' + st.view).focus();
  });
  $('q').addEventListener('input', function () { st.q = this.value.trim(); if (D) draw(); });
  $('nokey').addEventListener('change', function () { st.nokey = this.checked; if (D) draw(); });
  $('dlg').addEventListener('close', function () { hash(location.pathname + location.search); });

  fetch('data/apis.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    D = d;
    var on = d.apis.filter(function (a) { return !ready(a); }), paid = on.filter(function (a) { return a.cost === 'paid'; });
    $('sum').innerHTML = '지금 쓰는 API <b>' + on.length + '가지</b> 가운데 <b>' + (on.length - paid.length) + '가지</b>는 돈을 내지 않고 써요. ' + (paid.length ? '<b class="pay">' + esc(paid.map(function (a) { return a.name; }).join(', ')) + '</b>만 돈이 들어요.' : '');
    draw();
    if (location.hash.length > 1) open(decodeURIComponent(location.hash.slice(1)));
  }).catch(function () { $('sum').textContent = '자료를 불러오지 못했어요. 인터넷 연결을 보고 새로 고침해 주세요.'; });
})();
