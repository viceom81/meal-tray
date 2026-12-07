/*
 * visitors.js — 왼쪽 아래 작은 '방문자 수'(오늘 · 전체)
 * ------------------------------------------------------------
 * 세는 규칙(README 참고): 상황판에 '입장'한 것 1번 = 1방문(2026-12-02 바꿈: 예전엔 기기당 하루 1번).
 *   · 새 탭·새 창·브라우저를 새로 연 것(새 세션)이 입장이에요.
 *   · 같은 탭에서 새로고침(F5)·자동 새 버전 불러오기·30분/종 확인을 해도 늘지 않아요(탭에 '이미 셌음' 표시).
 *   · 같은 기기에서 30분 안에 다시 열어도 늘지 않아요(부풀지 않게). 켜 둔 채 밤을 넘긴 판은 다음 날 새로고침 때 세요.
 *   · 오늘 = 오늘 입장 수, 전체 = 세기 시작한 뒤 입장 합계.
 *   · 연습·점검 주소(?stats=demo ?date= ?time= ?envmock= ?state= ?phase= ?env=), 자동 점검 도구(navigator.webdriver),
 *     관리 화면이 열려 있을 때, 둘러보기 모드(?tour=1)일 때는 세지 않아요(숫자는 그대로 보여 줘요).
 * 저장: 방문자 수 '전용' 웹 앱 주소(config.js 의 visitApiUrl — 공개돼도 되는 주소, 숫자 읽기·1 늘리기만 해요)로
 *   visitHit / visitGet 을 불러요. 그래서 링크로만 들어온 기기(주소를 따로 안 넣은 기기)에서도 세어지고 숫자가 보여요.
 *   visitApiUrl 이 비어 있으면 예전처럼 그 기기에 넣은 소식 웹 앱 주소(Notices.apiUrl)를 쓰고, 그것도 없으면
 *   이 기기에서만 센 숫자를 「이 기기」로 분명히 달라 보여 줘요(학교 전체인 척 안 해요).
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
  function ssGet(k) { try { return sessionStorage.getItem(P + k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(P + k, v); } catch (e) {} }
  var GAP_MS = 30 * 60 * 1000; // 같은 기기 재입장으로 보지 않는 시간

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
    if (global.JMTour && JMTour.on) return true; // 둘러보기: 방문자 수에 더하지 않아요(외부인 방문은 js/tour.js 가 반별 통계 「외부인 둘러보기」로)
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
  // 방문자 수 전용 주소(공개) → 없으면 그 기기에 넣은 소식 웹 앱 주소
  function baseUrl() {
    var c = global.WEATHER_CONFIG && WEATHER_CONFIG.visitApiUrl, u = String(c || '').trim();
    if (/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u)) return u;
    return (global.Notices && Notices.apiUrl && Notices.apiUrl()) || '';
  }
  function jsonp(url, ms) {
    return new Promise(function (ok, no) {
      var name = '__jmVisit' + Date.now() + Math.floor(Math.random() * 1000), s = document.createElement('script'), t;
      function done() { clearTimeout(t); try { delete global[name]; } catch (e) { global[name] = undefined; } if (s.parentNode) s.parentNode.removeChild(s); }
      global[name] = function (j) { done(); ok(j); };
      s.onerror = function () { done(); no(new Error('jsonp')); };
      t = setTimeout(function () { done(); no(new Error('timeout')); }, ms || 12000);
      s.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'callback=' + name;
      document.head.appendChild(s);
    });
  }
  function call(params) {
    var base = baseUrl();
    return new Promise(function (ok, no) {
      if (!base) return no(Object.assign(new Error('noapi'), { code: 'noapi' }));
      var q = Object.keys(params).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
      var url = base + '?' + q, done = false;
      var t = setTimeout(function () { if (!done) { done = true; no(new Error('timeout')); } }, 12000);
      function fin(j) { if (!done) { done = true; clearTimeout(t); ok(j); } }
      function fail(e) { if (!done) { done = true; clearTimeout(t); no(e); } }
      fetch(url, { cache: 'no-store', redirect: 'follow' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(fin, function () { jsonp(url, 12000).then(fin, fail); });
    });
  }
  function unsupported(e) { return e && e.code === 'noapi'; }

  // 숫자 새로 받기(읽기만, 세지 않음)
  function refresh() {
    if (!baseUrl()) { localNumbers(false); return; }
    call({ action: 'visitGet' }).then(function (j) { if (valid(j)) apply(j); else localNumbers(false); }, function (e) { if (unsupported(e)) localNumbers(false); /* 연결이 안 되면 있던 숫자를 그대로 */ });
  }

  // 입장 1번 세기(같은 탭 새로고침·30분 안 재입장은 제외)
  function count() {
    var counted = !skipCount(), day = seoulYmd(), now = Date.now();
    if (!baseUrl()) { localNumbers(counted); return; }
    var lastAt = Number(lsGet('lastAt')) || 0;
    var again = ssGet('day') === day || (lastAt && now - lastAt >= 0 && now - lastAt < GAP_MS);
    if (!counted || again) { refresh(); return; } // 세지 않는 주소이거나 이미 센 입장이면 숫자만
    call({ action: 'visitHit', dev: deviceId() }).then(function (j) {
      if (valid(j)) { ssSet('day', day); lsSet('lastAt', String(Date.now())); apply(j); } else localNumbers(true); // 예전 웹 앱(이 기능을 모름) → 이 기기 숫자
    }, function (e) { if (unsupported(e)) localNumbers(true); }); // 연결 실패: 표시를 남기지 않아 다음에 다시 시도
  }

  function init() {
    pill = document.getElementById('visPill'); if (!pill) return;
    txt = document.getElementById('visTxt'); row = document.getElementById('visRow');
    if (row) { row.addEventListener('click', function () { setShow(!showOn()); }); renderRow(); }
    render();
    // 상황판 그리기가 끝난 뒤(3초 후) 따로 부르고, 이후 10분마다 숫자만 새로 받아요
    // 서버 확인 시각표(js/poll-plan.js)가 있으면 수업 시간대 10분 · 밤·주말·방학 60분 · 숨어 있으면 멈춤(다시 보이면 이어서)
    function loop() {
      clearTimeout(timer); timer = 0;
      var ms = global.JMPollPlan ? JMPollPlan.next('visit', 600000) : 600000;
      if (ms != null) timer = setTimeout(function () { try { refresh(); } catch (e) {} loop(); }, Math.max(1000, ms));
    }
    setTimeout(function () { try { count(); } catch (e) {} loop(); }, 3000);
    if (global.JMPollPlan) JMPollPlan.onWake('visit', function (why) { if (timer || why === 'config' || why === 'visible') loop(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  global.Visitors = { refresh: refresh, count: count, state: function () { return { mode: S.mode, today: S.today, total: S.total }; }, setShow: setShow };
})(window);
