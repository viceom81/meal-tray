/*
 * visitors.js — 왼쪽 아래 작은 '방문자 수'(오늘 · 전체)
 * ------------------------------------------------------------
 * 세는 규칙(README 참고): 한 기기(무작위 기기 번호)가 하루(한국 시간)에 상황판을 연 것 = 1방문.
 *   · 같은 기기가 새로고침·자동 새 버전 불러오기·30분/종 확인을 해도 그날은 늘지 않아요(기기에 '오늘 셌음' 표시).
 *   · 오늘 = 오늘 온 기기 수, 전체 = 세기 시작한 뒤 (기기×날) 합계.
 *   · 연습·점검 주소(?stats=demo ?date= ?time= ?envmock= ?state= ?phase= ?env=), 자동 점검 도구(navigator.webdriver),
 *     관리 화면이 열려 있을 때는 세지 않아요(숫자는 그대로 보여 줘요).
 * 저장: 소식 웹 앱 주소(Notices.apiUrl — 관리 화면에서 그 기기에만 넣은 값)로 visitHit / visitGet(비밀번호 없음)을 불러요.
 *   주소가 없거나 웹 앱이 이 기능을 모르면 이 기기에서만 센 숫자를 「이 기기」로 분명히 달라 보여 줘요(학교 전체인 척 안 해요).
 * 보내는 것: 기기 번호(무작위 글자)뿐. 이름·IP·쿠키·제3자 추적 없음. 사용 기록(UsageLog)에는 아무것도 남기지 않아요.
 * 느리거나 실패해도 상황판은 기다리지 않아요(시작 3초 뒤 따로 불러요).
 */
(function (global) {
  'use strict';
  var P = 'jm-weather.visit.';
  var Q = new URLSearchParams(location.search);
  var pill, txt, row, timer = null;
  var S = { mode: 'school', today: null, total: null }; // mode: school(학교 전체) | local(이 기기)

  function lsGet(k) { try { return localStorage.getItem(P + k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(P + k, v); } catch (e) {} }

  function seoulYmd() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  }
  function okId(s) { return /^[a-z0-9]{8,24}$/.test(String(s || '')) ? String(s) : ''; }
  // 기기 번호: 사용 기록이 쓰는 기기 번호가 있으면 그걸 이어 쓰고, 없으면 새로 만들어요(무작위, 이름 아님)
  function deviceId() {
    var id = okId(lsGet('dev'));
    if (id) return id;
    try { var u = JSON.parse(localStorage.getItem('jm-weather.usage.v1') || 'null'); id = okId(u && u.dev); } catch (e) { id = ''; }
    if (!id) id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    id = okId(id) || ('d' + Math.random().toString(36).slice(2, 12));
    lsSet('dev', id);
    return id;
  }

  // 세지 않는 경우
  function skipCount() {
    if (Q.get('stats') === 'demo' || (global.UsageLog && UsageLog.isDemo)) return true;
    var keys = ['date', 'time', 'envmock', 'state', 'phase', 'env', 'admin', 'day'];
    for (var i = 0; i < keys.length; i++) if (Q.has(keys[i])) return true;
    if (navigator.webdriver) return true;
    if (document.body.classList.contains('adm-open')) return true;
    return false;
  }

  // ── 보이기 ──
  function showOn() { return lsGet('show') !== '0'; }
  function fmt(n) { return typeof n === 'number' && isFinite(n) ? n.toLocaleString('ko-KR') : '–'; }
  function render() {
    if (!pill) return;
    pill.hidden = !showOn();
    var local = S.mode === 'local';
    pill.classList.toggle('vis-local', local);
    txt.textContent = (local ? '이 기기 ' : '') + '오늘 ' + fmt(S.today) + ' · 전체 ' + fmt(S.total);
    pill.setAttribute('data-vis', local ? 'local' : 'school');
  }
  function setShow(on) { lsSet('show', on ? '1' : '0'); renderRow(); render(); }
  function renderRow() { if (!row) return; var on = showOn(); row.classList.toggle('on', on); row.setAttribute('aria-checked', on ? 'true' : 'false'); }

  // ── 이 기기에서만 세는 숫자(주소가 없을 때) ──
  function localLoad() { try { var j = JSON.parse(lsGet('local') || 'null'); if (j && j.days) return j; } catch (e) {} return { days: {} }; }
  function localNumbers(count) {
    var st = localLoad(), t = seoulYmd();
    if (count && !st.days[t]) {
      st.days[t] = 1;
      var ks = Object.keys(st.days).sort(); if (ks.length > 400) ks.slice(0, ks.length - 400).forEach(function (k) { delete st.days[k]; });
      lsSet('local', JSON.stringify(st));
    }
    S.mode = 'local'; S.today = st.days[t] ? 1 : 0; S.total = Object.keys(st.days).length; render();
  }

  // ── 웹 앱 ──
  function valid(j) { return j && j.ok === true && j.v === 1 && typeof j.today === 'number' && typeof j.total === 'number'; }
  function apply(j) { S.mode = 'school'; S.today = j.today; S.total = j.total; render(); }
  function call(params) {
    var NV = global.Notices;
    return new Promise(function (ok, no) {
      if (!NV || !NV.apiUrl()) return no(Object.assign(new Error('noapi'), { code: 'noapi' }));
      var done = false, t = setTimeout(function () { if (!done) { done = true; no(new Error('timeout')); } }, 12000);
      NV.get(params).then(function (j) { if (!done) { done = true; clearTimeout(t); ok(j); } }, function (e) { if (!done) { done = true; clearTimeout(t); no(e); } });
    });
  }
  function unsupported(e) { return e && e.code === 'noapi'; }

  // 숫자 새로 받기(읽기만, 세지 않음)
  function refresh() {
    if (!global.Notices || !Notices.apiUrl()) { localNumbers(false); return; }
    call({ action: 'visitGet' }).then(function (j) { if (valid(j)) apply(j); else localNumbers(false); }, function (e) { if (unsupported(e)) localNumbers(false); /* 연결이 안 되면 있던 숫자를 그대로 */ });
  }

  // 오늘 이 기기를 한 번 세기
  function count() {
    var counted = !skipCount(), day = seoulYmd();
    if (!global.Notices || !Notices.apiUrl()) { localNumbers(counted); return; }
    if (!counted || lsGet('last') === day) { refresh(); return; } // 세지 않는 주소이거나 오늘 이미 셌으면 숫자만
    call({ action: 'visitHit', dev: deviceId() }).then(function (j) {
      if (valid(j)) { lsSet('last', day); apply(j); } else localNumbers(true); // 예전 웹 앱(이 기능을 모름) → 이 기기 숫자
    }, function (e) { if (unsupported(e)) localNumbers(true); }); // 연결 실패: 오늘 표시를 남기지 않아 다음에 다시 시도
  }

  function init() {
    pill = document.getElementById('visPill'); if (!pill) return;
    txt = document.getElementById('visTxt'); row = document.getElementById('visRow');
    if (row) { row.addEventListener('click', function () { setShow(!showOn()); }); renderRow(); }
    render();
    // 상황판 그리기가 끝난 뒤(3초 후) 따로 부르고, 이후 10분마다 숫자만 새로 받아요
    setTimeout(function () { try { count(); } catch (e) {} timer = setInterval(function () { try { refresh(); } catch (e) {} }, 600000); }, 3000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  global.Visitors = { refresh: refresh, count: count, state: function () { return { mode: S.mode, today: S.today, total: S.total }; }, setShow: setShow };
})(window);
