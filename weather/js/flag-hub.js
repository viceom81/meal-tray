/*
 * flag-hub.js — 특수학급이 있는 학교 전용 「학생 학습 화면」(친구 캐릭터를 누르면 열려요)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js 가 같은 폴더에서 함께 불러와요(정문은 받지 않아요). js/flag-student.js 의 tap() 이 이 화면을 먼저 열어요.
 * 첫 화면: 왼쪽 무대(캐릭터 · 마음 말풍선 · 다녀올게요) · 이 시간 공부(js/flag-start.js strip) · 이 친구의 칸(js/flag-slots.js: 프로그램·인터넷 주소) · 오늘 시간표 길. 「오늘 / 이번 주」 단추로 왔다 갔다 해요.
 *   말풍선과 일주일 표정을 누르면 마음 판(js/flag-mood.js: 오늘·일주일·한 달·모아 보기). 「뒤로」는 우리 교실로.
 *   「고치기」·「선생님」은 꾹 눌러야 열려요. 고치기를 켜면 이 시간 공부·칸·시간표·친구를 그 자리에서 눌러 바꿔요. 「우리 반」·「이 교실」은 반 명패(js/flag-kit.js plate)로 보여요.
 * 저장(이 기기에만): jm-weather.flag.hub = { s:{"교실|번호":{todo:[글…], lvl:1|2|3, sub?:{kor,math}}}, done:{"YYYYMMDD|교실|번호":[번호…]} }
 *   학생 이름은 어디에도 쓰지 않아요(캐릭터·별칭은 기존 저장을 그대로 읽어요). 인터넷 요청은 새로 없어요(js/flag-daytt.js 가 기존 JMTT.core.getWeek 만).
 * 수준: 1 함께해요(칸 2) · 2 골라요(칸 4) · 3 스스로 해요(칸 6, 기본) — docs/special-level-design.md
 * 움직임: 아바타가 천천히 살랑거리는 정도만(1초에 3번 넘게 바뀌지 않아요, prefers-reduced-motion 이면 멈춰요).
 * API: window.JMFlagHub { open(room, no, 'todo'|'teacher'|'edit'?, 돌아갈 곳?) → true|false, close() }
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit; if (!KT) return;
  var D = G.document;
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var K_HUB = 'jm-weather.flag.hub';
  var PRESETS = ['인사하기', '자리에 앉기', '준비물 꺼내기', '오늘 활동하기', '정리하기', '인사하고 헤어지기'];
  var LVL = { 1: '함께해요', 2: '골라요', 3: '스스로 해요' };

  // 통일된 손그림 느낌 SVG 아이콘 세트 (이모지 대신 일관된 선과 색으로 그려요)
  var IC = {
    lock:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',

    check:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',

    cheer:
      '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" focusable="false">' +
      '<path d="M24 5l5.4 11.4 12.6 1.8-9.1 8.8 2.2 12.5L24 33.5 12.9 39.5l2.2-12.5L6 18.2l12.6-1.8z" fill="#FFD147" stroke="#D97706" stroke-width="2.8" stroke-linejoin="round"/>' +
      '<circle cx="9" cy="10" r="2.5" fill="#FF7B7B"/><circle cx="40" cy="11" r="2.5" fill="#4DA6FF"/><circle cx="41" cy="37" r="2.2" fill="#43C57E"/></svg>'
  };

  function F() { return G.JMFlag || null; }
  function FS() { return G.JMFlagStudent || null; }
  function T() { return G.JMTT && G.JMTT.core; }
  function B() { return G.JMBoard || {}; }
  function chime() { try { if (B().chime) B().chime(); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function nowD() { var d; try { var t = T(); if (t && t.now) d = t.now(); } catch (e) {} if (!d) d = B().now ? B().now() : new Date(); return G.JMFlagDay ? G.JMFlagDay.apply(d) : d; } // 선생님이 바꾼 「보는 날」(js/flag-student.js JMFlagDay)
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function rd(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function wr(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ───── 저장 ─────
  function hubData() { var h = rd(K_HUB) || {}; return { s: h.s || {}, done: h.done || {} }; }
  function putHub(h) {
    var lim = ymd(new Date(nowD().getFullYear(), nowD().getMonth(), nowD().getDate() - 14));
    Object.keys(h.done).forEach(function (k) { if (k.slice(0, 8) < lim) delete h.done[k]; });
    var empty = !Object.keys(h.s).length && !Object.keys(h.done).length;
    wr(K_HUB, empty ? null : h);
  }
  function skey(r, no) { return r + '|' + no; }
  function sset(r, no) { var o = hubData().s[skey(r, no)] || {}; return { todo: (o.todo || []).filter(function (x) { return typeof x === 'string' && x; }).slice(0, 8), lvl: o.lvl >= 1 && o.lvl <= 3 ? o.lvl : 3, sub: { kor: (o.sub || {}).kor || 0, math: (o.sub || {}).math || 0 } }; } // sub: 과목별 수준(0 = 위와 같게)
  function putSet(r, no, v) {
    var h = hubData(); var sb = v.sub || {}, o = { todo: v.todo.slice(0, 8), lvl: v.lvl };
    if (sb.kor || sb.math) o.sub = { kor: sb.kor || 0, math: sb.math || 0 };
    h.s[skey(r, no)] = o;
    if (!v.todo.length && v.lvl === 3 && !o.sub) delete h.s[skey(r, no)];
    putHub(h);
  }
  function doneList(r, no) { var d = hubData().done[ymd(nowD()) + '|' + skey(r, no)]; return Array.isArray(d) ? d : []; }
  function toggleDone(r, no, i) {
    var h = hubData(), k = ymd(nowD()) + '|' + skey(r, no), a = (h.done[k] || []).slice(), j = a.indexOf(i);
    if (j >= 0) a.splice(j, 1); else a.push(i);
    if (a.length) h.done[k] = a; else delete h.done[k];
    putHub(h);
  }

  // ───── 상태 ─────
  var root = null, onKey = null, hub = null; // hub = { r, no, view, wk, day:null|{cells,off}, week:null, tdraft }
  var lpTimer = 0;

  // ───── 화면 ─────
  function homeHtml(f, fs) {
    var r = hub.r, no = hub.no, d = nowD(), g = KT.view().guest, nm = KT.label(r, no), aw = awayOn(), lvl = sset(r, no).lvl, cur = KT.periodOf(r, no, d).cur;
    var n = f.count(r), who = '', own = g ? '친구의 칸' : esc(nm) + '의 칸', slot = !!hub.ed, wk = hub.tab === 'week', now1 = !wk && G.JMFlagStart ? G.JMFlagStart.strip(r, no, hub.ed) : ''; // 이 교실에 오는 날이면 공부가 맨 위에(지금이면 ✓, 아니면 보기와 「공부 정하기」)(js/flag-start.js)
    for (var i = 1; i <= n; i++) who += '<button type="button" class="fbd-w" data-fhb="who-' + i + '" aria-label="' + esc(KT.label(r, i)) + (i === no ? ', 지금 화면' : ' 화면으로 바꾸기') + '"' + (i === no ? ' aria-current="true"' : '') + '>' + fs.charHtml(r, i) + '</button>';
    return '<div class="fbd-hd">' + KT.backBtn('data-fhb="back"') + '<h2>' + (g ? '친구' : esc(nm)) + '의 하루<small>' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAYS[d.getDay()] + '요일</small></h2>' + (hub.ed && !g ? '<button type="button" class="fbd-hpen" data-fhb="fse-n-' + no + '" aria-label="이름 고치기">' + KT.PEN + '</button>' : '') + '<span class="fbd-sp"></span>' +
        (hub.ed ? '<div class="fbd-who" role="group" aria-label="다른 친구">' + who + '</div>' : '') + // 선생님이 고치는 동안만: 아이 화면에서는 누구인지 다시 묻지 않아요
        KT.editBtn(hub.ed, 'data-fhb') + G.JMFlagTeacher.btn(r) + KT.homeBtn('data-fhb="close"') + '</div>' +
      '<div class="fbd-g' + (wk ? ' fbd-week' : '') + (now1 ? ' fbd-has' : '') + '">' + meHtml(r, no, d, g, aw, fs) + now1 +
        (wk ? weekHtml(r, no, d) : '<section class="fbd-mine' + (slot ? ' fbd-edit' : '') + '" aria-label="' + own + '"><h3>' + own + '</h3>' + G.JMFlagSlots.html({ r: r, no: no, n: { 1: 2, 2: 4, 3: 6 }[lvl], sub: cur ? G.JMFlagDayTT.subject(r, no, cur, d) : '', ed: slot, attr: 'data-fhb' }) + '</section>' +
          '<section class="fbd-c fbd-pathc' + (hub.ed ? ' fbd-edit' : '') + '" aria-label="오늘 시간표">' + ttHead('오늘 시간표') + pathHtml(r, no, d) + '</section>') + '</div>';
  }
  function ttHead(t, mid) { // 오늘 ↔ 이번 주: 늘 같은 단추로 왔다 갔다 해요
    return '<h3>' + t + '<span class="fbd-seg" role="group" aria-label="시간표 보기">' + [['today', '오늘'], ['week', '이번 주']].map(function (x) { var on = hub.tab === x[0]; return '<button type="button" class="fbd-gb' + (on ? ' fbd-on' : '') + '" data-fhb="tab-' + x[0] + '" aria-pressed="' + on + '">' + x[1] + '</button>'; }).join('') + '</span>' + (mid || '') + '</h3>';
  }

  // ───── 왼쪽 무대: 캐릭터 · 마음 말풍선 · 다녀올게요 ─────
  var SCENE = KT.SCENE = '<svg class="fbd-scene" viewBox="0 0 520 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g class="fbd-cloud" fill="#fff" opacity=".75"><path d="M330 250a26 26 0 0 1 48-12a22 22 0 0 1 36 14a18 18 0 0 1-2 36h-78a20 20 0 0 1-4-38z"/></g><g class="fbd-cloud fbd-cl2" fill="#fff" opacity=".6"><path d="M40 330a18 18 0 0 1 34-8a16 16 0 0 1 26 10a13 13 0 0 1-2 26H44a14 14 0 0 1-4-28z"/></g><path d="M0 470q130-60 270-22t250-26v178H0z" fill="var(--g1)"/><path d="M0 520q160-44 300-14t220-20v114H0z" fill="var(--g2)"/><ellipse cx="260" cy="556" rx="120" ry="17" fill="rgba(0,0,0,.13)"/></svg>';
  function meHtml(r, no, d, g, aw, fs) {
    var RT = G.JMFlagRoutine, m = RT && !g ? RT.mood(r, no) : '', wk = '', w = d.getDay();
    if (RT && !g && w >= 1 && w <= 5) for (var i = 1; i <= 5; i++) {
      var k = i > w ? '' : RT.mood(r, no, new Date(d.getFullYear(), d.getMonth(), d.getDate() - w + i));
      wk += '<span class="' + (i === w ? 'fbd-td' : '') + '">' + (k ? '<span class="fbd-face">' + RT.face(k) + '</span>' : '<span class="fbd-face fbd-nof"></span>') + DAYS[i] + '</span>';
    }
    return '<section class="fbd-me" aria-label="나와 오늘 마음">' + SCENE +
      (RT ? '<button type="button" class="fbd-bub" data-fhb="mood-today">' + (m ? '<span class="fbd-face fbd-bob">' + RT.face(m) + '</span>' : '<span class="fbd-face fbd-nof"></span>') + '<span><b>' + (m ? RT.moodName(m) : '오늘 마음은?') + '</b><small>' + (m ? '눌러서 바꿔요' : '눌러서 골라요') + '</small></span></button>' : '') +
      '<div class="fbd-body' + (aw ? ' fbd-out' : ' fbd-bob') + '">' + fs.charHtml(r, no) + '</div>' + (hub.ed ? '<button type="button" class="fbd-pill fst-e fbd-mee" data-fhb="fse-w-' + no + '">' + KT.PEN + '<span>친구 고치기</span></button><button type="button" class="fbd-pill fst-e fbd-mee fbd-men" data-fhb="fse-n-' + no + '">' + KT.PEN + '<span>이름과 캐릭터</span></button>' : '') +
      '<button type="button" class="fbd-pill fbd-away" data-fhb="away">' + KT.plate(r, no, aw) + '<span>' + (aw ? '돌아왔어요' : '다녀올게요') + '</span></button>' +
      (RT ? '<button type="button" class="fbd-pill fbd-rt" data-fhb="routine">' + IC.cheer + '<span>교실 들어오기' + (RT.doneToday(r, no) ? ' ✓' : '') + '</span></button>' : '') +
      (wk ? '<button type="button" class="fbd-wk" data-fhb="mood-week" aria-label="마음 모아 보기: 일주일, 한 달, 통계">' + wk + '<i aria-hidden="true">›</i></button>' : '') + '</section>';
  }

  // ───── 오늘 시간표: 길을 따라 걸어요 ─────
  function dayPlan(r, no, d, ed) { // 그날 줄 [{ p, s, e, sub, sp, lunch }] 또는 안내 글
    var w = d.getDay(), s = F().stu(r, no); if (w < 1 || w > 5) return '학교 가는 날이 아니에요';
    var cells = G.JMFlagDayTT.cells(r, no, d); if (s && !cells) return '시간표를 불러오고 있어요…';
    var vis = KT.visitsOn(r, no, d), last = 0, rows = KT.rows(r, no, d).filter(function (x) { return x.period || x.kind === 'lunch'; });
    rows.forEach(function (x) { if (x.period && (ed || cells[x.period - 1] || vis.indexOf(x.period) >= 0)) last = Math.max(last, x.period); });
    if (!last) return s ? (G.JMFlagDayTT.none(r, no, 1, d) ? '수업이 없는 날이에요.' : '시간표가 비어 있어요.') : '몇 학년 몇 반인지 아직 안 정했어요.<button type="button" class="fbd-pill" data-hold="cls">' + IC.lock + '우리 반 정하기</button>';
    return rows.filter(function (x) { return x.period <= last; }).map(function (x) { return { p: x.period, s: x.s, e: x.e, lunch: !x.period, sub: x.period ? cells[x.period - 1] || '' : '', sp: vis.indexOf(x.period) >= 0, no: !!x.period && G.JMFlagDayTT.none(r, no, x.period, d) }; });
  }
  function pathHtml(r, no, d) {
    var ed = hub.ed, TT = G.JMFlagDayTT, a = dayPlan(r, no, d, ed), m = KT.mins(d);
    if (typeof a === 'string') return '<div class="fbd-none">' + a + '</div>';
    var n = a.length, pos = 0, i; // pos: 길 위의 자리(0 = 첫 칸 앞, 1 = 첫 칸 … )
    for (i = 0; i < n; i++) { if (m >= a[i].s && m < a[i].e) { pos = i + 1; break; } if (m >= a[i].e) pos = i + 1.5; }
    var pct = function (p) { return Math.max(0, Math.min(100, (p - .5) * 100 / n)); };
    return '<div class="fbd-path" style="--n:' + n + '"><i class="fbd-line"></i><i class="fbd-line fbd-went" style="width:' + pct(pos) + '%"></i>' + a.map(function (x) {
      var now = m >= x.s && m < x.e, past = m >= x.e, tag = ed && x.p ? 'button type="button" data-fhb="tt-' + x.p + '"' : 'div role="group"';
      return '<' + tag + ' class="fbd-st' + (x.lunch ? ' fbd-lun' : x.sp ? ' fbd-here' : '') + (now ? ' fbd-now' : past ? ' fbd-past' : '') + '" aria-label="' + (x.lunch ? '점심' : x.p + '교시 ' + esc(x.sub || (x.no ? '수업 없음' : '비어 있어요')) + (x.no ? '' : ', ' + (x.sp ? '이 교실' : '우리 반'))) + (now ? ', 지금' : '') + (ed && x.p ? ', 누르면 고쳐요' : '') + '"' + (now ? ' aria-current="time"' : '') + '>' +
        '<span class="fbd-dot">' + (x.lunch ? TT.icon('점심') : x.sub ? TT.icon(x.sub) : '') + (x.lunch || x.no ? '' : KT.plate(r, no, x.sp)) + '</span><b>' + (x.lunch ? '점심' : esc(x.sub || (x.no ? '수업 없음' : '비어 있어요'))) + '</b><small>' + (x.lunch ? '' : x.p + '교시 ') + KT.hm(x.s) + '</small></' + (ed && x.p ? 'button' : 'div') + '>';
    }).join('') + '<span class="fbd-walk" aria-hidden="true" style="left:' + pct(pos) + '%">' + FS().charHtml(r, no) + '</span></div>';
  }

  // ───── 이번 주 시간표 ─────
  function weekHtml(r, no, d) {
    var ed = hub.ed, wk = hub.wk || 0, mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + 7 * wk), cols = [], maxP = 5, i, p, h;
    for (i = 0; i < 5; i++) {
      var x = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i), c = G.JMFlagDayTT.cells(r, no, x), v = KT.visitsOn(r, no, x);
      cols.push({ d: x, c: c || [], v: v, wait: !c, today: KT.ymd(x) === KT.ymd(d) }); maxP = Math.max(maxP, (c || []).reduce(function (q, s, k) { return s ? k + 1 : q; }, 0), Math.max.apply(null, v.concat(0)));
    }
    if (ed) maxP = Math.max(maxP, 6);
    var cur = wk ? 0 : KT.periodOf(r, no, d).cur, nav = '<span class="fbd-wnav"><button type="button" class="fbd-ar" data-fhb="wk-prev" aria-label="앞 주">‹</button><b>' + (wk === 0 ? '이번 주' : wk === 1 ? '다음 주' : wk === -1 ? '지난주' : (mon.getMonth() + 1) + '/' + mon.getDate() + ' 주') + '</b><button type="button" class="fbd-ar" data-fhb="wk-next" aria-label="뒤 주">›</button></span>';
    h = '<div class="fbd-wt" style="--p:' + maxP + '"><span></span>' + cols.map(function (c) { return '<span class="fbd-wh' + (c.today ? ' fbd-td' : '') + '">' + DAYS[c.d.getDay()] + ' <small>' + (c.d.getMonth() + 1) + '/' + c.d.getDate() + '</small></span>'; }).join('');
    for (p = 1; p <= maxP; p++) h += '<span class="fbd-wp">' + p + '교시</span>' + cols.map(function (c, i2) {
      var s = c.c[p - 1] || '', sp = c.v.indexOf(p) >= 0, tag = ed ? 'button type="button" data-fhb="wt-' + i2 + '-' + p + '"' : 'div role="group"';
      return '<' + tag + ' class="fbd-wc' + (sp ? ' fbd-here' : '') + (c.today ? ' fbd-td' : '') + (c.today && p === cur ? ' fbd-now' : '') + (s || sp ? '' : ' fbd-emp') + '" aria-label="' + DAYS[c.d.getDay()] + '요일 ' + p + '교시 ' + esc(s || (G.JMFlagDayTT.none(r, no, p, c.d) ? '수업 없음' : '비어 있어요')) + (sp ? ', 이 교실' : '') + (ed ? ', 누르면 고쳐요' : '') + '">' + (s ? G.JMFlagDayTT.icon(s) + '<b>' + esc(s) + '</b>' : c.wait ? '…' : '') + (sp ? KT.plate(r, no, true) : '') + '</' + (ed ? 'button' : 'div') + '>';
    }).join('');
    return '<section class="fbd-c fbd-wkc' + (ed ? ' fbd-edit' : '') + '" aria-label="이번 주 시간표">' + ttHead('시간표', nav) + h + '</div></section>';
  }

  function todoView(f) {
    var set = sset(hub.r, hub.no), dn = doneList(hub.r, hub.no), all = set.todo.length && dn.length >= set.todo.length;
    var items = set.todo.map(function (t, i) {
      var on = dn.indexOf(i) >= 0;
      return '<button type="button" class="fhb-item fhb-bigitem' + (on ? ' fhb-on' : '') + '" data-fhb="td-' + i + '" aria-pressed="' + on + '"><span class="fhb-ck" aria-hidden="true">' + (on ? IC.check : '') + '</span><span class="fhb-itxt">' + esc(t) + '</span></button>';
    }).join('');
    return sub2('내 할 일', (items || '<p class="fhb-none">선생님이 할 일을 정하면 여기에 나와요.</p>') + (all ? '<div class="fhb-cheer" role="status">' + IC.cheer + '<span>모두 했어요! 정말 잘했어요</span></div>' : ''));
  }

  function teacherView(f) {
    var set = hub.tdraft || sset(hub.r, hub.no);
    var list = set.todo.map(function (t, i) { return '<div class="fhb-trow"><input class="fhb-tin" data-i="' + i + '" type="text" maxlength="24" value="' + esc(t) + '" aria-label="할 일 ' + (i + 1) + '"><button type="button" class="fhb-del" data-fhb="tdel-' + i + '" aria-label="할 일 ' + (i + 1) + ' 지우기">×</button></div>'; }).join('');
    var pre = PRESETS.map(function (t, i) { return '<button type="button" class="fhb-chip" data-fhb="tpre-' + i + '">' + esc(t) + '</button>'; }).join('');
    var lv = [1, 2, 3].map(function (n) { return '<button type="button" class="fhb-chip' + (set.lvl === n ? ' fhb-on' : '') + '" data-fhb="lvl-' + n + '" aria-pressed="' + (set.lvl === n) + '">' + n + ' ' + LVL[n] + '</button>'; }).join('');
    var subj = [['kor', '국어'], ['math', '수학']].map(function (x) {
      return '<div class="fhb-wk"><b>' + x[1] + '</b>' + [0, 1, 2, 3].map(function (n) { var on = (set.sub[x[0]] || 0) === n; return '<button type="button" class="fhb-chip' + (on ? ' fhb-on' : '') + '" data-fhb="slv-' + x[0] + '-' + n + '" aria-pressed="' + on + '">' + (n ? n + ' ' + LVL[n] : '위와 같게') + '</button>'; }).join('') + '</div>';
    }).join('');
    return sub2('선생님 설정', '<div class="fhb-tcard"><b>수준</b> <small>칸과 표정 수가 달라져요(1: 2개 · 2: 4개 · 3: 6개)</small><div class="fhb-wk">' + lv + '</div></div>' +
      '<div class="fhb-tcard"><b>과목별 수준</b> <small>「수업」의 낱말·수 활동에 쓰여요</small>' + subj + '</div>' +
      '<div class="fhb-tcard"><b>내 할 일</b> <small>(최대 8개 · 실명은 쓰지 마세요)</small>' + list +
      '<div class="fhb-trow"><input id="fhbNew" class="fhb-tin" type="text" maxlength="24" placeholder="할 일 쓰기" aria-label="새 할 일"><button type="button" class="fhb-chip fhb-on" data-fhb="tadd">더하기</button></div>' +
      '<div class="fhb-wk">' + pre + '</div></div>' +
      '<div class="fhb-tbtns"><button type="button" class="fhb-chip fhb-on" data-fhb="tsave">저장하고 돌아가기</button><button type="button" class="fhb-chip" data-fhb="tmood">마음 기록 보기</button><button type="button" class="fhb-chip" data-fhb="tsetup">캐릭터·별칭·우리 반 설정 열기</button></div>');
  }

  function sub2(title, body) {
    return '<div class="fhb-subhead">' + KT.backBtn('data-fhb="home"') + '<b>' + esc(title) + '</b>' + KT.homeBtn('data-fhb="close"') + '</div><div class="fhb-subbody">' + body + '</div>';
  }

  function render() {
    var f = F(), fs = FS(); if (!root || !hub || !f || !fs) return;
    if (!f.room() || f.room() !== hub.r) { close(); return; }
    var home = hub.view === 'home', foc = root.contains(D.activeElement) ? D.activeElement.getAttribute('data-fhb') : '';
    root.className = 'fhb-wrap' + (home ? ' fbd fbd-t' + KT.theme(hub.r, hub.no) : '');
    root.innerHTML = home ? homeHtml(f, fs) : '<div class="fhb-in">' + (hub.view === 'todo' ? todoView(f) : teacherView(f)) + '</div>';
    var ni = root.querySelector('#fhbNew'); if (ni) ni.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); act('tadd'); } });
    var first = (foc && root.querySelector('[data-fhb="' + foc + '"]')) || root.querySelector('.jmf-nback'); if (first && hub.focus !== false) try { first.focus({ preventScroll: true }); } catch (e) {}
  }

  function awayOn() {
    var a = rd(F().KEYS.away), d = nowD(), t = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    return !!(hub && a && a[hub.r] && a[hub.r][hub.no] === t);
  }
  function setAway(on) {
    var k = F().KEYS.away, a = rd(k) || {}, rs = a[hub.r] || {}, d = nowD(), t = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    if (on) rs[hub.no] = t; else delete rs[hub.no];
    if (Object.keys(rs).length) a[hub.r] = rs; else delete a[hub.r];
    wr(k, Object.keys(a).length ? a : null);
    try { F().renderStrip(); } catch (e) {}
  }
  function readDraft() {
    var set = hub.tdraft || sset(hub.r, hub.no);
    root.querySelectorAll('.fhb-tin[data-i]').forEach(function (inp) { var i = +inp.getAttribute('data-i'); if (set.todo[i] != null) set.todo[i] = inp.value.trim().slice(0, 24); });
    hub.tdraft = set; return set;
  }

  function act(k) {
    var f = F(), fs = FS(), m; if (!hub || !f) return;
    if (k === 'close') { KT.lock(); close(); return; }
    if (k.slice(0, 4) === 'fst-') { var tr = hub.r, tn = hub.no; hub.focus = false; G.JMFlagStart.act(k, { r: tr, solo: true, paint: render, leave: close, back: function () { G.JMFlagHub.open(tr, tn); } }); if (hub) hub.focus = true; return; }
    if (k.slice(0, 4) === 'fse-') { var er = hub.r, en = hub.no, ef = hub.from; hub.focus = false; G.JMFlagStart.edit(k, { r: er, solo: true, paint: render, leave: close, back: function () { G.JMFlagHub.open(er, en, 'edit', ef); } }); if (hub) hub.focus = true; return; }
    if (hub.ed) KT.unlock();
    if (k === 'home' && hub.from && hub.view === 'teacher') { var hf = hub.from; close(); hf(); return; }
    if (k === 'home') { hub.view = 'home'; hub.tdraft = null; render(); return; }
    if (k === 'v-todo') { hub.view = 'todo'; render(); return; }
    if ((m = /^tab-(today|week)$/.exec(k))) { hub.tab = m[1]; hub.wk = 0; render(); return; } // 오늘 ↔ 이번 주
    if (k === 'back') { if (hub.ed && !hub.from) { hub.ed = false; render(); return; } if (hub.from) { var fr = hub.from; close(); fr(); return; } k = 'class'; } // 고치는 중이면 고치기 끝, 아니면 우리 교실로
    if (k === 'wk-prev' || k === 'wk-next') { hub.wk = Math.max(-4, Math.min(4, (hub.wk || 0) + (k === 'wk-next' ? 1 : -1))); render(); return; }
    if ((m = /^td-(\d+)$/.exec(k))) { toggleDone(hub.r, hub.no, +m[1]); hub.focus = false; render(); hub.focus = true; return; }
    if ((m = /^who-(\d+)$/.exec(k))) { var no = +m[1]; if (no !== hub.no) { fs.select(hub.r, no); try { f.renderStrip(); } catch (e) {} hub = { r: hub.r, no: no, view: 'home', tab: hub.tab, wk: hub.wk, ed: hub.ed, from: hub.from }; render(); } return; }
    if (k === 'away') { setAway(!awayOn()); render(); return; }
    if (k === 'routine' && G.JMFlagRoutine) { var rr = hub.r, rn = hub.no; close(); G.JMFlagRoutine.open(rr, rn); return; } // 교실 들어오기(js/flag-routine.js)
    if (k === 'class') { close(); if (G.JMFlagToday) G.JMFlagToday.open(); return; }
    if ((m = /^mood-(today|week)$/.exec(k)) || k === 'tmood') { var mr = hub.r, mn = hub.no; if (k === 'tmood') { putSet(mr, mn, readDraft()); } close(); G.JMFlagMood.open({ r: mr, no: mn, tab: m ? m[1] : 'stat', back: function () { G.JMFlagHub.open(mr, mn); } }); return; } // 마음 판(js/flag-mood.js)
    if (k === 'ed-off') { if (hub.from) { act('back'); return; } hub.ed = false; render(); return; }
    if ((m = /^tt-(\d+)$/.exec(k))) { G.JMFlagDayTT.edit({ r: hub.r, no: hub.no, p: +m[1] }); return; }
    if ((m = /^wt-(\d)-(\d+)$/.exec(k))) { var wd = nowD(); G.JMFlagDayTT.edit({ r: hub.r, no: hub.no, p: +m[2], d: new Date(wd.getFullYear(), wd.getMonth(), wd.getDate() - ((wd.getDay() + 6) % 7) + 7 * (hub.wk || 0) + +m[1]) }); return; } // 저장하면 'jm-flag-tt' 로 다시 그려요
    if (hub.ed && /^slotx?-/.test(k)) { G.JMFlagSlots.tapEd({ r: hub.r, no: hub.no, done: render }, k); return; }
    if ((m = /^slot-(\d+)$/.exec(k))) {
      var sr = hub.r, sn = hub.no, o = { r: sr, no: sn, i: +m[1] };
      o.back = function () { G.JMFlagHub.open(sr, sn); }; o.todo = function () { G.JMFlagHub.open(sr, sn, 'todo'); };
      close(); G.JMFlagSlots.run(o); return;
    }
    // 선생님 설정
    if (/^(tdel-\d+|tadd|tpre-\d+|lvl-\d|slv-\w+-\d|tsave|tsetup)$/.test(k) && hub.view === 'teacher') {
      var set = readDraft();
      if ((m = /^tdel-(\d+)$/.exec(k))) { set.todo.splice(+m[1], 1); render(); return; }
      if (k === 'tadd') { var ni = root.querySelector('#fhbNew'), v = ni ? ni.value.trim() : ''; if (v && set.todo.length < 8) set.todo.push(v.slice(0, 24)); render(); return; }
      if ((m = /^tpre-(\d+)$/.exec(k))) { if (set.todo.length < 8) set.todo.push(PRESETS[+m[1]]); render(); return; }
      if ((m = /^lvl-(\d)$/.exec(k))) { set.lvl = +m[1]; render(); return; }
      if ((m = /^slv-(kor|math)-(\d)$/.exec(k))) { set.sub[m[1]] = +m[2]; render(); return; }
      if (k === 'tsave' || k === 'tsetup') {
        set.todo = set.todo.filter(Boolean); putSet(hub.r, hub.no, set); hub.tdraft = null;
        if (k === 'tsetup' && G.JMFlagSetup) { var n0 = hub.no, r0 = hub.r; close(); G.JMFlagSetup.open({ tab: 'student', no: n0, back: function () { G.JMFlagHub.open(r0, n0); } }); return; }
        act('home'); return;
      }
    }
  }

  // 꾹 눌러야 열리는 선생님 단추(0.9초). 짧게 누르면 안내만 나와요
  function hold(k) {
    if (!hub) return; KT.unlock(); chime();
    var r = hub.r, no = hub.no, back = function () { G.JMFlagHub.open(r, no); };
    if (k === 'teacher') { hub.ed = false; render(); G.JMFlagTeacher.open({ r: r, no: no, leave: close, back: back, paint: render, slots: function () { hub.tab = 'today'; hub.ed = true; render(); }, lvl: function () { hub.view = 'teacher'; hub.tdraft = null; render(); } }); return; }
    if (k === 'cls') { G.JMFlagBoard.cls({ r: r, no: no, done: render }); return; }
    if (k === 'edit') { hub.ed = true; render(); }
  }

  function close() {
    clearTimeout(lpTimer);
    if (root) { root.remove(); root = null; }
    if (onKey) { D.removeEventListener('keydown', onKey, true); onKey = null; }
    hub = null;
  }

  function open(r, no, view, from) { // from: 다른 화면에서 고치러 왔을 때 돌아갈 곳
    var f = F(), fs = FS(); if (!f || !fs || !r || !f.rooms().length) return false;
    close();
    try { if (B().closeModal && B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
    hub = { r: r, no: no, view: view === 'todo' || view === 'teacher' ? view : 'home', tab: 'today', wk: 0, tdraft: null, focus: true, ed: view === 'edit', from: typeof from === 'function' ? from : null };
    G.JMFlagDayTT.refresh();
    root = D.createElement('div'); root.className = 'fhb-wrap'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '학생 학습 화면');
    var held = false;
    root.addEventListener('click', function (e) {
      if (!hub || !e.target.closest) return;
      var hb = e.target.closest('[data-hold]'); if (hb) { if (held) held = false; else if (KT.unlocked()) hold(hb.getAttribute('data-hold')); else KT.toast('선생님 단추예요. 꾹 눌러 주세요'); return; }
      var b = e.target.closest('[data-fhb]'); if (!b) return;
      chime(); act(b.getAttribute('data-fhb'));
    });
    root.addEventListener('pointerdown', function (e) {
      var b = e.target.closest && e.target.closest('[data-hold]'); held = false; if (!b || KT.unlocked()) return;
      clearTimeout(lpTimer); held = false; b.classList.add('fbd-holding');
      lpTimer = setTimeout(function () { held = true; setTimeout(function () { held = false; }, 700); hold(b.getAttribute('data-hold')); }, 900);
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { root.addEventListener(ev, function () { clearTimeout(lpTimer); var h = root && root.querySelector('.fbd-holding'); if (h) h.classList.remove('fbd-holding'); }); });
    root.addEventListener('keydown', function (e) { var b = e.target.closest && e.target.closest('[data-hold]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); hold(b.getAttribute('data-hold')); } });
    (D.getElementById('ui') || D.body).appendChild(root);
    onKey = function (e) { if (e.key === 'Escape' && !D.querySelector('.fbd-ov')) { e.stopPropagation(); act(hub && hub.view !== 'home' ? 'home' : 'back'); } };
    D.addEventListener('keydown', onKey, true);
    render(); KT.hush();
    return true;
  }

  ['jm-flag-tt', 'jm-flag-start'].forEach(function (ev) { G.addEventListener(ev, function () { if (root && hub && hub.view === 'home') { hub.focus = false; render(); hub.focus = true; } }); });
  var lastMin = -1; // 1분마다: 지금 교시와 과목 칸 테두리를 다시 그려요
  setInterval(function () { var m = KT.mins(nowD()); if (m === lastMin) return; lastMin = m; if (hub && hub.ed && !KT.unlocked() && !D.querySelector('.fbd-ov')) hub.ed = false; if (root && hub && hub.view === 'home' && !lpTimerOn()) { hub.focus = false; render(); hub.focus = true; } }, 5000);
  function lpTimerOn() { return !!(root && root.querySelector('.fbd-holding')); }

  G.JMFlagHub = { open: open, close: close };
})(window);
