/*
 * news-board.js — 학교 소식 전광판의 「뉴스 방송 화면」 모양 (서울배봉초 「배봉 소식」) · docs/baebong-news.md
 * ------------------------------------------------------------------------
 * 정문의 「학교 소식」 띠(#led)와 같은 코드·같은 자료(나이스 학사일정 + 선생님 안내 + 일정 관리 + 허브 공지)·같은 달력 창을 그대로 쓰고,
 * 학교 프로필(schools/<id>.js)에 newsBoard 가 있을 때만 「모양」과 이름·자리만 바꿔요. 정문(프로필에 newsBoard 없음)에서는 아무것도 하지 않아요.
 *   newsBoard: { name: '배봉 소식', style: 'wall', rect: {x,y,w,h}, hideNeon: true, mode: 'flow' | 'slide' }
 *   hideNeon: 정문식 네온 간판 2개 감춤. 날짜·시계·교시는 이 판 안에 보여 줘요(교시는 감춰진 네온 오른쪽 칸의 글자를 그대로 따옴).
 *   style 'wall' = 건물 옆 별관 벽에 붙은 세로 LED 광고판(rect = 무대 1920×1080 좌표, 그림 좌표 = x/1.2, (y+60)/1.2). 입구 위 캐노피 띠는 비워 둬요.
 * 하는 일
 *   - html 에 jm-newsboard 표시(css/news-board.css 가 이 표시가 있을 때만 모양을 바꿔요)
 *   - 왼쪽 이름표 글자 → name, 날짜 앞 깜빡이는 빨간 「●」(오늘 표시), 날짜·시계(달력 단추는 그대로)
 *   - 보기 두 가지(설정 메뉴 「소식 판」): 쉬움 = 한 건씩 크게 넘김(slide) · 보통 = 위로 천천히 흐름(flow, 기본)
 *   - 소식이 날짜 한 줄뿐일 때(아직 소식 없음) 안내 한 줄 더: 「달력을 누르면 학교 일정을 볼 수 있어요」 (decorate, app.js setLed 가 불러요)
 * 저장: localStorage 'jm-weather.newsboard.mode' (학교 앞말 보관함 안, 이 기기에만) · 시험용 주소 ?nb=slide|flow
 * 시험: test/school/baebong-news.pw.py · node test/school/news-board.test.mjs (순수 함수 JMNewsBoardCore)
 */
(function (root) {
  'use strict';
  var MODES = ['flow', 'slide'], MODE_KEY = 'jm-weather.newsboard.mode';
  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  /* ───────── 순수 함수(node 시험) ───────── */
  var Core = {
    MODES: MODES,
    cleanMode: function (m, fb) { return MODES.indexOf(m) >= 0 ? m : (MODES.indexOf(fb) >= 0 ? fb : 'flow'); },
    /** 12시간 시계 글자: 「오후 12:05」 */
    clockText: function (d) {
      var h = d.getHours(), m = d.getMinutes();
      return (h < 12 ? '오전 ' : '오후 ') + (h % 12 === 0 ? 12 : h % 12) + ':' + (m < 10 ? '0' : '') + m;
    },
    /** 짧은 날짜: 「12월 8일 (화)」 */
    dateText: function (d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; },
    /** 소식이 날짜 한 줄뿐이면 안내 한 줄을 더해요(소식이 있으면 그대로) */
    decorate: function (items, hint) {
      if (!Array.isArray(items) || items.length !== 1 || !hint) return items;
      var it = items[0], t = typeof it === 'string' ? it : (it && it.text) || '';
      if (!/^오늘은 /.test(t)) return items; // 날짜 줄이 아니면(소식 한 건) 건드리지 않아요
      return items.concat([{ text: hint, teacher: false }]);
    },
    /** 좁은 판: 글자 크기를 start 에서 min 까지 2px씩 줄이며 넘치지 않는 첫 크기(overflows(size) → bool) */
    fitFont: function (start, min, overflows) { var s = start; while (s > min && overflows(s)) s -= 2; return s; },
    /** 좁은 판 날짜(한 줄): 「12/8(화)」 */
    dateShort: function (d) { return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; },
    /** 좁은 판 시계(두 줄): 「오후」「12:05」 */
    clockLines: function (d) { var t = Core.clockText(d).split(' '); return [t[0], t[1]]; },
    /** 다음 칸(돌려 가며) */
    next: function (i, n) { return n > 0 ? (i + 1) % n : 0; }
  };
  if (typeof module === 'object' && module.exports) { module.exports = Core; }
  var W = root && root.document ? root : null;
  if (!W) return;
  W.JMNewsBoardCore = Core;

  var doc = W.document, S = W.JMSchool, CFG = S && S.get ? S.get('newsBoard', null) : null;
  if (!CFG || typeof CFG !== 'object') return;               // 정문 등 newsBoard 없는 학교: 아무것도 안 해요
  var NAME = String(CFG.name || '학교 소식').slice(0, 12);
  var HINT = '달력을 누르면 학교 일정을 볼 수 있어요';
  W.JMNewsBoard = { name: NAME, decorate: function (items) { return Core.decorate(items, HINT); }, mode: function () { return mode; }, setMode: setMode };
  doc.documentElement.classList.add('jm-newsboard');
  if (CFG.hideNeon) doc.documentElement.classList.add('jm-no-neon'); // 정문식 네온 간판 두 개(날짜·시각/교시)를 감춰요(css/news-board.css). 코드는 그대로 돌아서 교시 종·음성 안내는 그대로예요

  function lsGet(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { W.localStorage.setItem(k, v); } catch (e) {} }
  var q = null; try { q = new URLSearchParams(W.location.search).get('nb'); } catch (e) {}
  var mode = Core.cleanMode(q || lsGet(MODE_KEY), CFG.mode);

  // 시험용 날짜·시각 덮어쓰기(?date=2026-12-08&time=12:00) — app.js 의 now() 와 같게
  function now() {
    var d = new Date(), s = W.location.search, a = /[?&]date=(\d{4})-(\d{2})-(\d{2})/.exec(s), t = /[?&]time=(\d{1,2}):(\d{2})/.exec(s);
    if (a) d.setFullYear(+a[1], +a[2] - 1, +a[3]);
    if (t) d.setHours(+t[1], +t[2], 0, 0);
    return d;
  }

  var led, win, track, clockEl, dateEl, periodEl, slideEl, slideTxt, slideNo, items = [], idx = 0, timer = 0;

  function build() {
    led = doc.getElementById('led'); if (!led) return false;
    track = doc.getElementById('ledTrack'); win = led.querySelector('.led-win');
    if (!track || !win) return false;
    // 자리: 프로필 rect(무대 좌표)에 벽 판으로 붙여요. 같은 자리 뒤에 밤 빛 번짐 판도 둬요(css 가 시간대에 맞춰 켜요)
    var R = CFG.rect;
    if (R && R.w > 0 && R.h > 0) {
      led.style.left = R.x + 'px'; led.style.top = R.y + 'px'; led.style.width = R.w + 'px'; led.style.height = R.h + 'px';
      var sp = doc.createElement('div'); sp.id = 'nbSpill'; sp.setAttribute('aria-hidden', 'true');
      sp.style.left = (R.x - 70) + 'px'; sp.style.top = (R.y - 60) + 'px'; sp.style.width = (R.w + 140) + 'px'; sp.style.height = (R.h + 120) + 'px';
      led.parentNode.insertBefore(sp, led);
    }
    // 이름표: 아이콘은 두고 글자만 바꿔요
    var tag = led.querySelector('.led-tag');
    if (tag) {
      var tn = null; for (var i = 0; i < tag.childNodes.length; i++) if (tag.childNodes[i].nodeType === 3) tn = tag.childNodes[i];
      var nm2 = NAME.replace(/ /, '\n'); // 좁은 판: 「배봉」「소식」 두 줄
      if (tn) tn.nodeValue = nm2; else tag.appendChild(doc.createTextNode(nm2));
    }
    // 한 건씩 넘기는 칸
    slideEl = doc.createElement('span'); slideEl.className = 'nb-slide'; slideEl.setAttribute('aria-hidden', 'true');
    slideTxt = doc.createElement('span'); slideTxt.className = 'nb-slide-txt';
    slideNo = doc.createElement('span'); slideNo.className = 'nb-slide-no';
    slideEl.appendChild(slideTxt); slideEl.appendChild(slideNo); win.appendChild(slideEl);
    // 오른쪽 날짜·시계(달력 단추 앞)
    var side = doc.createElement('span'); side.className = 'nb-side'; side.setAttribute('aria-hidden', 'true');
    dateEl = doc.createElement('span'); dateEl.className = 'nb-date';
    clockEl = doc.createElement('span'); clockEl.className = 'nb-clock';
    periodEl = doc.createElement('span'); periodEl.className = 'nb-period';
    side.appendChild(dateEl); side.appendChild(clockEl); side.appendChild(periodEl);
    var hint = led.querySelector('.led-hint'); if (hint) led.insertBefore(side, hint); else led.appendChild(side);
    return true;
  }

  function tick() {
    var d = now(), c = Core.clockLines(d);
    if (dateEl) { dateEl.innerHTML = '<i class="nb-dot"></i>' + Core.dateShort(d); dateEl.title = Core.dateText(d); }
    if (periodEl) { // 지금 교시: 감춰진 네온 오른쪽 칸(app.js renderNeon)이 만든 글자 · 종류(수업·쉬는 시간·점심…)
      var pz = doc.querySelector('#neonText2 .nz-r'), pt = pz && pz.querySelector('.nz-t'), ps = pt ? pt.textContent.trim() : '';
      if (periodEl.textContent !== ps) { periodEl.textContent = ps; periodEl.style.fontSize = ''; if (ps) periodEl.style.fontSize = Core.fitFont(22, 14, function (s) { periodEl.style.fontSize = s + 'px'; return periodEl.scrollWidth > periodEl.clientWidth; }) + 'px'; }
      periodEl.setAttribute('data-kind', pz ? pz.dataset.kind || '' : ''); periodEl.hidden = !ps;
    }
    if (clockEl) { clockEl.innerHTML = '<small>' + c[0] + '</small>' + c[1]; clockEl.setAttribute('data-t', Core.clockText(d)); }
  }

  // 흐르는 줄(#ledTrack, 한 벌 = dataset.sig)에서 한 건씩 뽑아요
  function readItems() {
    var sig = track.dataset.sig || ''; if (!sig) return [];
    var box = doc.createElement('div'); box.innerHTML = sig;
    return [].map.call(box.querySelectorAll('.led-item'), function (el) {
      var t = el.classList.contains('t'), tt = el.querySelector('.led-tt'), txt = el.textContent.replace(tt ? tt.textContent : '', '').replace(/\s+/g, ' ').trim();
      return { text: txt, teacher: t };
    }).filter(function (x) { return x.text; });
  }

  function show() {
    if (!items.length) { slideTxt.textContent = ''; slideNo.textContent = ''; return; }
    if (idx >= items.length) idx = 0;
    var it = items[idx];
    slideEl.classList.add('out');
    setTimeout(function () {
      slideTxt.textContent = (it.teacher ? '[교사] ' : '') + it.text;
      slideTxt.style.fontSize = '38px';
      var maxH = Math.max(40, slideEl.clientHeight - 14);
      slideTxt.style.fontSize = Core.fitFont(38, 20, function (s) { slideTxt.style.fontSize = s + 'px'; return slideTxt.scrollHeight > maxH; }) + 'px';
      slideNo.textContent = items.length > 1 ? (idx + 1) + ' / ' + items.length : '';
      slideEl.classList.remove('out');
    }, 180);
  }
  function arm() {
    clearTimeout(timer);
    if (mode !== 'slide') return;
    timer = setTimeout(function () {
      if (!doc.hidden) { idx = Core.next(idx, items.length); show(); }
      arm();
    }, 7000);
  }
  function flowSpeed() { // 위로 흐르는 속도: 초당 약 22px (한 벌 높이 기준)
    var h = track.scrollHeight / 2; if (h > 0) track.style.animationDuration = Math.max(20, Math.round(h / 22)) + 's';
  }
  function resync() {
    items = readItems(); flowSpeed();
    if (mode === 'slide') { idx = 0; show(); arm(); }
  }
  function setMode(m, save) {
    mode = Core.cleanMode(m, CFG.mode);
    doc.documentElement.setAttribute('data-nb-mode', mode);
    if (save !== false) lsSet(MODE_KEY, mode);
    syncMenu();
    clearTimeout(timer);
    if (mode === 'slide') { items = readItems(); idx = 0; show(); arm(); }
  }

  // 설정 메뉴 「소식 판」: 쉬움(한 건씩) / 보통(흐르는 글)
  function syncMenu() {
    [].forEach.call(doc.querySelectorAll('.nb-b'), function (b) { var on = b.dataset.nb === mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
  }
  function addMenu() {
    var anchor = doc.querySelector('label.nv-course'); if (!anchor || doc.getElementById('nbMenu')) return;
    var box = doc.createElement('div'); box.id = 'nbMenu';
    box.innerHTML = '<div class="nv-sec">' + NAME.replace(/</g, '&lt;') + ' 보기</div>' +
      '<div class="nv-seg" role="radiogroup" aria-label="' + NAME.replace(/"/g, '') + ' 보기">' +
      '<button type="button" class="nb-b" role="radio" data-nb="slide">쉬움 <small>한 건씩 크게</small></button>' +
      '<button type="button" class="nb-b" role="radio" data-nb="flow">보통 <small>흐르는 한 줄</small></button></div>';
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
    [].forEach.call(box.querySelectorAll('.nb-b'), function (b) { b.addEventListener('click', function () { setMode(b.dataset.nb); }); });
    syncMenu();
  }

  function start() {
    if (!build()) return;
    tick(); setInterval(tick, 5000); doc.addEventListener('jm-bell', tick);
    new W.MutationObserver(function () { resync(); }).observe(track, { childList: true });
    addMenu();
    setMode(mode, false);
    resync();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
