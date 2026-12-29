/*
 * alab.js — 통합 관리 「에이랩」 화면: 기다리는 작품·전시 중인 작품을 보여 주고 관리 창(alab/)을 열어요: window.JMHubAlab
 * 서버: 메시지함과 같은 웹 앱의 galleryList(관리자 열쇠). 올라온 글은 모두 esc 로 글자로만 보여 줘요.
 */
(function (g) {
  'use strict';
  var S = { wait: [], done: [], at: 0, busy: false, err: '', gh: true };
  function reset() { S.wait = []; S.done = []; S.at = 0; S.busy = false; S.err = ''; S.gh = true; }
  /** 1분 안에 받은 것이 있으면 다시 묻지 않아요. force: 새로고침 */
  function ensure(d, force) {
    if (S.busy || (!force && Date.now() - S.at < 60000)) return;
    S.busy = true; S.at = Date.now();
    d.call({ action: 'galleryList', rev: '' }).then(function (j) {
      S.busy = false; S.err = ''; S.wait = j.wait || []; S.done = j.done || []; S.gh = !j.gh || j.gh.token !== false; d.done();
    }, function (e) { S.busy = false; if (e && e.code === 'auth') { reset(); d.fail(e); return; } S.err = d.friendly(e); d.done(); });
  }
  function day(iso) { var m = /^\d{4}-(\d{2})-(\d{2})/.exec(iso || ''); return m ? +m[1] + '/' + +m[2] : ''; }
  function list(d, rows, date) {
    return '<ul class="al-list">' + rows.map(function (r) { return '<li><b>' + d.esc(r.title) + '</b><small>' + d.esc([r.name, day(date(r))].filter(Boolean).join(' · ')) + '</small>' + (+r.reports ? '<span class="tag warn">신고 ' + (+r.reports) + '건</span>' : '') + '</li>'; }).join('') + '</ul>';
  }
  function html(d) {
    var to = function (go) { return 'alab/' + (d.mock ? '?mock&mockgalleryadmin=quiet' + (go ? '&go=' + go : '') : go ? '?go=' + go : ''); };
    var foot = '<div class="card-acts al-more"><a class="btn" href="' + to('manage') + '">모든 작품 고치기</a><a class="btn" href="' + to('rules') + '">주의사항 고치기</a></div>';
    if (S.err) return '<div class="banner bad" role="status">' + d.esc(S.err) + ' <button type="button" class="btn sm" data-act="alabReload">다시 시도</button></div>' + foot;
    if (!S.at || (S.busy && !S.wait.length && !S.done.length)) return '<div class="empty"><span class="spin" aria-hidden="true"></span> 에이랩 작품을 불러오는 중…</div>';
    var live = S.done.filter(function (r) { return r.status === '게시'; }), off = S.done.length - live.length, date = function (r) { return r.byAt || r.at; };
    return (S.gh ? '' : '<div class="banner warn" role="status">서버에 GitHub 토큰이 없어서 승인해도 전시되지 않아요.</div>') +
      '<div class="grid2"><section class="panel"><h3>승인을 기다려요 ' + (S.wait.length ? '<b class="bdg">' + S.wait.length + '</b>' : '') + '</h3>' +
      (S.wait.length ? list(d, S.wait, function (r) { return r.at; }) : '<p>기다리는 작품이 없어요.</p>') +
      '<a class="btn main big" href="' + to('') + '">' + (S.wait.length ? '확인하고 승인하기' : '에이랩 관리 열기') + '</a></section>' +
      '<section class="panel"><h3>전시 중이에요</h3>' + (live.length ? list(d, live, date) : '<p>전시 중인 작품이 없어요.</p>') +
      '<p class="sub">' + (S.done.length >= 40 ? '최근에 처리한 40개 안에서 보여요. ' : '') + (off ? '내렸거나 돌려보낸 작품 ' + off + '개는 관리 창에 있어요.' : '') + '</p></section></div>' + foot;
  }
  g.JMHubAlab = { ensure: ensure, html: html, reset: reset, count: function () { return S.wait.length; } };
})(window);
