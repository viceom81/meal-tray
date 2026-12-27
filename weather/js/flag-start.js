/*
 * flag-start.js — 특수학급이 있는 학교 전용 「이 시간 공부」: 교실에 오면 처음 보는 판
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요). 그리는 곳: 「오늘 우리 교실」(js/flag-today.js)의 첫 탭.
 * 위쪽 띠에서 교시를 고르고(가만히 두면 지금 교시), 친구마다 따로/다 같이를 바로 바꿔요. 끝난 교시와 다른 날도 똑같이 ✓ 하고 보상을 받아요.
 * 친구마다 한 줄(1~3명은 큰 카드): 누가 왔나 → 오늘 기분과 이유 → 이 시간 공부(단계) → 끝나면 하고 싶은 것.
 *   지금 할 단계를 누르면 ✓ 하나, ✓ 를 누르면 하나 취소. 뒤 단계를 먼저 누르면 지금 할 단계가 흔들려서 알려 줘요.
 *   같은 자리를 잇달아 눌러도 한 번만 세요(js/flag-kit.js hush). 네 명부터는 누른 친구 줄이 커져요.
 * 모두 ✓ 면 고른 보상: 여럿이 쓰는 중이면 그 친구 줄 안에서 남은 시간 그림이 줄어들고, 혼자이거나 다 같이면 크게 보여요.
 *   판을 덮는 프로그램·주소 보상은 다른 친구가 있으면 선생님이 꾹 눌러 열어요. 노는 시간은 남은 수업 시간을 넘지 않아요.
 *   끝나는 때를 저장해서 새로고침해도 이어져요. 하던 공부가 남은 친구 줄은 쉬는 시간까지 남아요.
 * 고치기(꾹): 「오늘 우리 교실」과 친구 화면의 「고치기」를 켜면 보이는 것마다 연필이 붙고, 누른 그것만 작은 창에서 바로 바꿔요(과목·단계·보상·노는 시간·친구·따로/다 같이·오는 친구).
 * 선생님(꾹): 「교시마다 공부 정하기」에서 교시마다 친구별 단계 수(1~8)·단계 이름·보상 6칸·보상 시간을 정해요. 안 정하면 과목에 맞는 그림 단계 3개예요.
 *   날짜와 교시를 골라 다른 날 것도 고쳐요(여기서만 잠깐 보는 날 JMFlagDay.peek, 닫으면 보던 날로). 이 교실에 없는 친구는 흐린 얼굴과 이름, 있는 곳이 나오고 「고치기」로 자리·과목을 바꿔요.
 *   교시마다 「친구마다 따로 / 다 같이」를 골라요. 「다 같이」는 주제 하나와 단계 한 벌을 함께 쓰고, 보상은 같이 하나 또는 각자 골라요.
 * 「다 같이」 순서 안의 「친구마다 따로」 단계: 누르면 친구마다 자기 공부를 하는 판으로 바뀌고, 「다 같이 이어 하기」를 누르면 그 단계가 ✓ 되고 다음 단계로 돌아가요(다 하기 전에는 선생님이 꾹).
 * 저장(이 기기에만): jm-weather.flag.start = { m: 보상 분, s: { "방|번호|과목": { n: 단계 수, t: [단계 이름] },
 *     "방|0|요일-교시": { on: 다 같이 1, h: 주제, n, t, own: 보상 각자 1 } }, (친구 번호 0 = 다 같이)
 *   d: { "YYYYMMDD|방|번호|교시": { c: ✓ 수, z: 보상 칸, e: 노는 시간이 끝나는 때, a: 노는 시간(밀리초), got: 1, w: 친구마다 따로 하는 중인 단계 } } } — d 는 그날만. 별칭은 저장하지 않아요. 보상 칸은 jm-weather.flag.slots 의 「방|R」.
 *   마음·이유는 js/flag-routine.js 와 같은 자리. 인터넷 요청은 새로 없어요.
 * 소리: 물음과 단계 이름만 읽어요(소리를 끄면 안 읽어요). 별칭은 말하지 않아요. 고른 기분 이름은 전처럼 js/flag-routine.js 가 읽어요.
 * API: window.JMFlagStart { people(r), view(r) 보는 교시와 친구들, pick(r, 교시), setGroup(r, 교시, 다 같이?), prog(r, no, 교시) 몇 단계 했나, html(r, view, 고치는 중, 오른쪽 칸), strip(r, no, 고치는 중) 친구 화면용 한 줄, focus(r, no, 교시), act(열쇠, ctx), edit(열쇠 fse-…, ctx), setup({ back }), forget(r, no), sheet(…) }
 *   이벤트 'jm-flag-start': 노는 시간이 시작되거나 끝나서 다시 그려야 할 때
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit, A = G.JMFlagActs, SL = G.JMFlagSlots; if (!KT || !A || !SL) return;
  var D = G.document, esc = KT.esc, K = 'jm-weather.flag.start', MAX = 8, DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  function RT() { return G.JMFlagRoutine; }
  var NAMES = [['듣기', 'listen'], ['읽기', 'story'], ['쓰기', 'write'], ['말하기', 'talk'], ['세기', 'count'], ['문제 풀기', 'math'], ['만들기', 'rblock'], ['그리기', 'rdraw'], ['몸으로 하기', 'move'], ['같이 하기', 'pair'], ['놀이', 'rtoy'], ['정리하기', 'tidy']];
  var SOLO = '친구마다 따로'; // 다 같이 순서에만 넣는 단계
  var DEFS = [[/국어|한글/, ['듣기', '읽기', '쓰기']], [/수학/, ['듣기', '세기', '문제 풀기']], [/영어/, ['듣기', '말하기', '같이 하기']], [/미술/, ['듣기', '그리기', '정리하기']], [/체육|건강|안전/, ['듣기', '몸으로 하기', '정리하기']], [/음악/, ['듣기', '말하기', '같이 하기']], [/실과|창의|창체|동아리/, ['듣기', '만들기', '정리하기']], [/생활/, ['듣기', '같이 하기', '정리하기']], [/사회|과학|도덕/, ['듣기', '읽기', '같이 하기']]]; // 선생님이 아직 안 정한 과목의 단계
  function defs(sub) { var x = DEFS.filter(function (q) { return q[0].test(sub || ''); })[0]; return (x ? x[1] : ['듣기', '같이 하기', '정리하기']).slice(); }
  var TOPICS = ['만들기', '요리', '주제 공부', '놀이', '몸 놀이', '생일잔치'];
  var WHY_IC = ['pair', 'story', 'body', 'home', 'dots'];
  var CK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var GIFT = '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="16" y="44" width="68" height="44" rx="8" fill="#F28BA6"/><rect x="10" y="30" width="80" height="20" rx="7" fill="#EC6C8D"/><path d="M50 30v58" stroke="#FFD34D" stroke-width="11"/><path d="M50 30c-8-22-30-20-26-6 2 7 14 7 26 6zM50 30c8-22 30-20 26-6-2 7-14 7-26 6z" fill="none" stroke="#FFC230" stroke-width="7" stroke-linejoin="round"/></svg>';

  // ───── 저장 ─────
  var seen = ''; // 공부 정하기에서 다른 날을 보는 동안 지우면 안 되는, 보던 날의 기록
  function y8(d) { return KT.ymd(d).replace(/-/g, ''); }
  function data() { var o = KT.rd(K) || {}; return { s: o.s || {}, d: o.d || {}, m: [3, 5, 10].indexOf(o.m) >= 0 ? o.m : 5 }; }
  function put(o) {
    var t = y8(KT.realNow()), v = y8(KT.now()); Object.keys(o.d).forEach(function (k) { var y = k.slice(0, 8); if (y !== t && y !== v && y !== seen) delete o.d[k]; });
    KT.wr(K, Object.keys(o.s).length || Object.keys(o.d).length || o.m !== 5 ? o : null);
  }
  function plan(r, no, sub) { var v = data().s[r + '|' + no + '|' + (sub || '')] || {}, n = v.n >= 1 && v.n <= MAX ? v.n : 3; return { n: n, t: (v.t || (v.n ? [] : defs(no ? sub : ''))).slice(0, n) }; }
  function putPlan(r, no, sub, v) { var o = data(); o.s[r + '|' + no + '|' + (sub || '')] = v; put(o); }
  function rkey(r, no, p) { return y8(KT.now()) + '|' + r + '|' + no + '|' + p; }
  function rec(r, no, p) { return data().d[rkey(r, no, p)] || {}; }
  function putRec(r, no, p, fn) { var o = data(), k = rkey(r, no, p), v = o.d[k] || {}; fn(v); o.d[k] = v; put(o); }
  function forget(r, no) { var o = data(), a = r + '|' + no + '|'; Object.keys(o.s).forEach(function (k) { if (k.indexOf(a) === 0) delete o.s[k]; }); Object.keys(o.d).forEach(function (k) { if (k.slice(9).indexOf(a) === 0) delete o.d[k]; }); put(o); }
  function gkey(p) { return KT.now().getDay() + '-' + p; }
  function group(r, p) { var k = gkey(p), v = data().s[r + '|0|' + k] || {}, q = plan(r, 0, k); return { on: !!v.on, h: v.h || '', own: !!v.own, n: q.n, t: q.t }; } // 다 같이 하는 수업
  function hasSolo(g) { return g.on && g.t.indexOf(SOLO) >= 0; }
  var peek = null; // 고치는 동안만: { k: 방|교시, on: 친구마다 할 공부를 보나요(아니면 다 같이 순서) }
  /** 다 같이 하다가 지금 친구마다 따로 공부하는 중인가요 */
  function split(r, p) {
    var g = group(r, p), q; if (!hasSolo(g)) return false;
    if (peek && peek.k === r + '|' + p) return peek.on;
    q = rec(r, 0, p); return !!q.w && q.w === (q.c || 0) + 1 && g.t[q.w - 1] === SOLO;
  }
  function srcOf(r, no, p) { return group(r, p).on && !split(r, p) ? 0 : no; } // ✓ 를 함께 세면 0, 저마다 세면 친구 번호
  function full(r, no, p) { return (rec(r, no, p).c || 0) >= plan(r, no, subj(r, no, p)).n; }
  function busy(r, p) { return who0(r, p).filter(function (no) { return !KT.away(r, no); }); } // 우리 반에 간 친구는 기다리지 않아요
  function allDone(r, p) { return busy(r, p).every(function (no) { return full(r, no, p); }); }
  function planAt(r, no, p) { return no ? plan(r, no, subj(r, no, p)) : group(r, p); }
  function sk(r, no, p) { return no ? subj(r, no, p) : gkey(p); }
  function save(r, no, p, fn) { var o = data(), q = planAt(r, no, p), k = r + '|' + no + '|' + sk(r, no, p), v = o.s[k] || {}; if (!v.n) { v.n = q.n; v.t = q.t; } fn(v); o.s[k] = v; put(o); }
  function same(r, no, p) { var v = planAt(r, no, p); who0(r, p).forEach(function (x) { putPlan(r, x, subj(r, x, p), { n: v.n, t: v.t.slice() }); }); KT.toast('모두 똑같이 맞췄어요'); }
  function who0(r, p) { var a = []; for (var i = 1; i <= KT.count(r); i++) if (!KT.off(r, i) && KT.visitsOn(r, i, KT.now()).indexOf(p) >= 0) a.push(i); return a; }
  /** 그 교시에 이 교실에 없는 친구가 있는 곳 { t: 글, pl: 반 명패를 보일까, off: 오늘 안 와요 } */
  function place(r, no, p) {
    var d = KT.now(), w = d.getDay(), s;
    if (w < 1 || w > 5) return { t: '쉬는 날이에요' };
    if (KT.off(r, no)) return { t: '이날 안 와요', off: true };
    if (!KT.rows(r, no, d).some(function (x) { return x.period === p; })) return { t: '수업이 끝났어요' };
    if (G.JMFlagDayTT.none(r, no, p, d)) return { t: '수업이 없어요' };
    s = subj(r, no, p); return { t: KT.plateName(r, no, false) + (s ? ' · ' + s : ''), pl: true };
  }
  /** 친구 한 명 칸. here: 이 교실에 와요(아니면 흐린 얼굴) · btn: 오른쪽 단추 */
  function spotH(r, no, p, here, btn) {
    var q = here ? { t: subj(r, no, p) || '과목 없음' } : place(r, no, p);
    return '<div class="fst-sp' + (here ? '' : ' fst-gone') + '"><span class="fst-rc">' + KT.charH(r, no) + '</span><div class="fst-spn"><b>' + esc(KT.label(r, no)) + '</b><small>' + esc(q.t) + '</small></div>' + (q.pl ? KT.plate(r, no, false) : '') + (btn ? btn(no, q) : '') + '</div>';
  }
  function goneOf(r, p) { var l = who0(r, p), a = []; for (var i = 1; i <= KT.count(r); i++) if (l.indexOf(i) < 0) a.push(i); return a; }
  function chars(r, no, p) { return no ? KT.charH(r, no) : '<span class="fst-all">' + who0(r, p).slice(0, 6).map(function (i) { return '<span>' + KT.charH(r, i) + '</span>'; }).join('') + '</span>'; }
  function subj(r, no, p) { return G.JMFlagDayTT.subject(r, no, p); }

  /** 하던 공부나 노는 시간이 남았나요(쉬는 시간에도 줄을 남길지) */
  function unfinished(r, no, p) {
    var g = group(r, p), c = rec(r, g.on ? 0 : no, p).c || 0, q = rec(r, g.on && !g.own ? 0 : no, p);
    return (c > 0 || split(r, p) || q.z != null || !!q.e) && !(c >= planAt(r, g.on ? 0 : no, p).n && q.got);
  }
  /** 지금 이 교실에 있는 친구, 없으면 바로 다음에 오는 친구 [{ no, p, s, soon, over }] · 오늘 올 친구가 없으면 []. over: 쉬는 시간인데 하던 것이 남은 친구 */
  function people(r) {
    var at = KT.now(), now = KT.mins(at), here = [], come = [];
    for (var no = 1; no <= KT.count(r); no++) {
      if (KT.off(r, no)) continue;
      var s = KT.stateOf(r, no, at), v = KT.visitsOn(r, no, at), all = KT.rows(r, no, at), mine = all.filter(function (x) { return x.period && v.indexOf(x.period) >= 0; });
      var last = mine.filter(function (x) { return x.e <= now; }).pop();
      if (s.k !== 'none' && last && now < KT.core.span(all, last.period).n && unfinished(r, no, last.period)) { here.push({ no: no, p: last.period, s: s, over: true }); continue; }
      if (['here', 'go', 'soon', 'later'].indexOf(s.k) < 0) continue;
      var row = mine.filter(function (x) { return x.e > now; })[0]; if (!row) continue;
      (s.k === 'here' || s.k === 'go' ? here : come).push({ no: no, p: row.period, s: s, soon: !(s.k === 'here' || s.k === 'go') });
    }
    if (here.length) return here;
    var first = Math.min.apply(null, come.map(function (x) { return x.s.stay.s; }));
    return come.filter(function (x) { return x.s.stay.s === first; });
  }

  // ───── 보는 교시: 가만히 두면 지금 교시를 따라가고, 위의 교시를 누르면 그 교시에 머물러요(다음 교시가 되면 저절로 돌아와요) ─────
  var pk = null; // { k: 날짜·교실·지금 교시, p }
  function pkey(r) { var d = KT.now(), a = [r, KT.ymd(d)]; for (var i = 1; i <= KT.count(r); i++) { var q = KT.periodOf(r, i, d); a.push(q.cur + '/' + q.next); } return a.join('|'); }
  function maxP() { return G.JMBellSet && G.JMBellSet.maxPeriod ? G.JMBellSet.maxPeriod() : 6; }
  function periodsOf(l) { var a = []; l.forEach(function (x) { if (a.indexOf(x.p) < 0) a.push(x.p); }); return a.sort(); }
  /** { p: 교시(학년마다 달라 섞였으면 0), l: 보여 줄 친구들, live: 지금(또는 바로 다음) 교시인가, any: 이날 오는 친구가 있나 } */
  function view(r) {
    var auto = people(r), ps = periodsOf(auto), all = [], p;
    for (var i = 1; i <= maxP(); i++) if (who0(r, i).length) all.push(i);
    if (pk && pk.k !== pkey(r)) pk = null;
    if (pk) p = pk.p; else if (auto.length) return { p: ps.length < 2 ? ps[0] : 0, l: auto, live: true, any: true };
    else p = !all.length ? 1 : G.JMFlagDay && G.JMFlagDay.get() ? all[0] : all[all.length - 1]; // 다른 날은 첫 시간부터, 오늘 수업이 끝났으면 마지막 시간
    return { p: p, any: !!all.length, live: false, l: who0(r, p).map(function (no) { return auto.filter(function (x) { return x.no === no && x.p === p; })[0] || { no: no, p: p, s: KT.stateOf(r, no), look: true }; }) };
  }
  function pick(r, p) { var ps = periodsOf(people(r)); pk = ps.length === 1 && ps[0] === p ? null : { k: pkey(r), p: p }; }
  function setGroup(r, p, on) { // 따로 하는 중에 「다 같이」를 누르면 ✓ 없이 순서로 돌아가요
    if (on && split(r, p)) putRec(r, 0, p, function (v) { delete v.w; });
    save(r, 0, p, function (w) { if (on) w.on = 1; else delete w.on; });
  }
  /** 「오늘 1~6교시」 칸에 보일 것: 몇 단계 가운데 몇 개 했나 */
  function prog(r, no, p) { var g = group(r, p), src = g.on ? 0 : no, n = planAt(r, src, p).n; return { n: n, c: Math.min(rec(r, src, p).c || 0, n), h: g.on ? '다 같이' + (g.h ? ' · ' + g.h : '') : '' }; }

  // ───── 노는 시간(끝나는 때를 저장해서 새로고침해도 이어져요) ─────
  function playing(q) { return !!q.e && !q.got && Date.now() < q.e; }
  function pie(f) { var a = 2 * Math.PI * Math.max(.0001, Math.min(.9999, f)), x = 50 + 44 * Math.sin(a), y = 50 - 44 * Math.cos(a); return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#fff" stroke="#E3E6EC" stroke-width="4"/><path d="M50 50V6A44 44 0 ' + (f > .5 ? 1 : 0) + ' 1 ' + x.toFixed(2) + ' ' + y.toFixed(2) + 'z" fill="#FF8FA8"/></svg>'; }
  function pieH(q) { var left = Math.max(0, q.e - Date.now()); return pie(left / q.a) + '<b>' + (left > 60000 ? Math.ceil(left / 60000) + '분' : Math.ceil(left / 1000) + '초') + '</b>'; }
  /** 놀 수 있는 시간(밀리초): 남은 수업 시간까지, 쉬는 시간이면 쉬는 시간이 끝날 때까지. 끝난 교시나 다른 날 것을 열어 놓고 할 때는 정한 시간 그대로 */
  function room(r, no, p) {
    var d = KT.now(), t = KT.mins(d) * 60 + d.getSeconds(), l = no ? [no] : who0(r, p), out = Infinity;
    l.forEach(function (x) { var sp = KT.core.span(KT.rows(r, x), p); if (sp && t >= sp.s * 60 && t < sp.n * 60) out = Math.min(out, (t < sp.e * 60 ? sp.e : sp.n) * 60 - t); });
    return out * 1000;
  }
  function start(r, no, p) {
    var want = data().m * 60000, all = Math.min(want, room(r, no, p));
    if (all < 60000) { KT.toast('이제 갈 시간이에요. 다음 시간에 놀아요'); return false; }
    putRec(r, no, p, function (v) { v.e = Date.now() + all; v.a = all; delete v.got; });
    if (all < want) KT.toast('수업이 끝날 때까지 ' + Math.floor(all / 60000) + '분 놀아요');
    beat(); redraw(); return true;
  }
  function finish(r, no, p) { putRec(r, no, p, function (v) { v.got = 1; delete v.e; delete v.a; }); }
  function redraw() { try { G.dispatchEvent(new Event('jm-flag-start')); } catch (e) {} }
  var tick = 0, big = null; // big: 크게 열어 둔 보상 창
  function beat() { if (!tick) tick = setInterval(second, 1000); }
  function second() {
    var o = data(), n = 0, end = [], hit = false;
    Object.keys(o.d).forEach(function (k) { var v = o.d[k]; if (!v.e || v.got) return; if (Date.now() < v.e) { n++; return; } if (Date.now() - v.e < 60000) end.push(k); v.got = 1; delete v.e; delete v.a; hit = true; });
    if (hit) { put(o); if (big) big.end(); redraw(); }
    if (end.length) { KT.chime(); KT.say('시간이 다 됐어요'); KT.toast(end.map(function (k) { var no = +k.split('|').slice(-2)[0]; return no ? esc(KT.label(KT.room(), no)) : '우리 교실'; }).join(', ') + ' · 노는 시간이 끝났어요'); }
    D.querySelectorAll('[data-pie]').forEach(function (el) { var v = o.d[el.getAttribute('data-pie')]; if (v && v.e) el.innerHTML = pieH(v); });
    if (!n) { clearInterval(tick); tick = 0; }
  }

  // ───── 판 그리기 ─────
  var ED = false, PEN = KT.PEN; // ED: 고치는 중(그리는 동안만 켜요)
  function ek(k) { return 'data-ftd="fse-' + k + '"'; }
  var hot = '', wig = { id: '', t: 0 }, yay = {}; // hot: 마지막에 누른 친구 줄 · wig: 지금 할 단계 흔들기 · yay: 방금 다 한 친구
  function face(k) { return '<span class="fbd-face">' + RT().face(k) + '</span>'; }
  function stepIc(t) { if (t === SOLO) return A.icon('split'); var x = NAMES.filter(function (q) { return q[0] === t; })[0]; return x ? A.icon(x[1]) : ''; }
  function stepsH(nm, id, pl, c, on1) {
    if (ED) { // 고치는 중: 단계를 누르면 그 단계만, + 를 누르면 하나 더
      var h = '', add = pl.n < MAX;
      for (var j = 0; j < pl.n; j++) h += '<button type="button" class="fst-s fst-e" ' + ek('s-' + id + '-' + j) + ' aria-label="' + (j + 1) + '단계 ' + esc(pl.t[j] || '') + ', 누르면 고쳐요"><span class="fst-c">' + ((pl.t[j] && stepIc(pl.t[j])) || '<b>' + (j + 1) + '</b>') + PEN + '</span><small>' + esc(pl.t[j] || '이름 넣기') + '</small></button>';
      return '<div class="fst-steps" style="--n:' + (pl.n + (add ? 1 : 0)) + '">' + h + (add ? '<button type="button" class="fst-s fst-plus" ' + ek('a-' + id) + ' aria-label="단계 하나 더 넣기"><span class="fst-c"><b>+</b></span><small>단계 넣기</small></button>' : '') + '</div>';
    }
    var st = '', w = wig.id === id && Date.now() - wig.t < 900;
    for (var i = 0; i < pl.n; i++) {
      var on = i < c, t = pl.t[i] || '', ic = t ? stepIc(t) : '';
      st += '<button type="button" class="fst-s' + (on ? ' fst-ok' : '') + (i === c && on1 ? ' fst-nx' : '') + (i === c && w ? ' fst-wig' : '') + '" data-ftd="fst-s-' + id + '-' + i + '" aria-pressed="' + on + '" aria-label="' + esc(nm) + ' ' + (i + 1) + '단계' + (t ? ' ' + esc(t) : '') + (on ? ', 했어요' : '') + '"><span class="fst-c">' + (ic || '<b>' + (i + 1) + '</b>') + (on ? '<i>' + CK + '</i>' : '') + '</span>' + (t ? '<small>' + esc(t) + '</small>' : '') + '</button>';
    }
    return '<div class="fst-steps" style="--n:' + pl.n + '">' + st + '</div>';
  }
  function workH(p, title, ic, pl, c, steps, no, more) {
    if (ED) return '<div class="fst-work"><em>' + p + '교시 공부</em><div class="fst-et"><button type="button" class="fst-e fst-ej" ' + ek('j-' + no + '-' + p) + ' aria-label="' + esc(title) + (no ? ', 누르면 과목을 바꿔요' : ', 누르면 주제를 바꿔요') + '">' + ic + '<span>' + esc(title) + '</span>' + PEN + '</button>' + (no && who0(KT.room(), p).length > 1 ? '<button type="button" class="fst-esame" ' + ek('e-' + no + '-' + p) + '>모두 이렇게</button>' : !no && hasSolo(group(KT.room(), p)) ? '<button type="button" class="fst-esame" ' + ek('v-0-' + p) + '>친구마다 할 공부 고치기</button>' : '') + '</div>' + steps + '</div>';
    return '<div class="fst-work"><em>' + p + '교시 공부</em><h3>' + ic + '<span>' + esc(title) + '</span><small>' + (c >= pl.n ? '모두 했어요!' : pl.n + '개 중 ' + c + '개 했어요') + '</small>' + (more || '') + '</h3>' + steps + '</div>';
  }
  /** 끝나는 때: 줄어드는 동그라미. 곧 갈 때는 가는 반 명패도 */
  function endH(r, x) {
    if (x.look) { var w = KT.rows(r, x.no).filter(function (q) { return q.period === x.p; })[0]; return w ? '<small>' + KT.hm(w.s) + '~' + KT.hm(w.e) + '</small>' : ''; }
    if (x.soon) return '<small>' + KT.hm(x.s.stay.s) + '에 와요</small>';
    if (x.over) return '<small>쉬는 시간</small>';
    var sp = KT.core.span(KT.rows(r, x.no), x.p), m = KT.mins(KT.now()); if (!sp || m < sp.s) return '<small>쉬는 시간</small>';
    return '<small class="fst-end">' + KT.ring(sp.e - m, sp.e - sp.s) + (x.s.k === 'go' ? KT.plate(r, x.no, false) : '<i>' + KT.hm(sp.e) + '까지</i>') + '</small>';
  }
  function whoH(r, x) {
    var nm = KT.label(r, x.no), aw = !ED && !x.look && !x.soon && KT.away(r, x.no), go = !aw && !x.look && !x.over && x.s.k === 'go';
    return '<button type="button" class="fst-who' + (ED ? ' fst-e' : aw ? ' fst-aw' : go ? ' fst-leave' : '') + '" ' + (ED ? ek('w-' + x.no) : 'data-ftd="stu-' + x.no + '"') + ' aria-label="' + esc(nm) + (ED ? ', 누르면 고쳐요' : (aw ? ', 지금 우리 반에 있어요' : go ? ', 곧 우리 반에 가요' : '') + ', 화면 열기') + '">' + (ED ? PEN : '') + '<span class="fst-ch">' + KT.charH(r, x.no) + '</span><span class="fst-nm">' + (KT.view().guest ? '' : '<b>' + esc(nm) + (!ED && RT().doneToday(r, x.no) ? '<span class="ftd-done" aria-hidden="true">★</span>' : '') + '</b>') + (ED ? '' : aw ? '<small class="fst-end">' + KT.plate(r, x.no, false) + '에 갔어요</small>' : endH(r, x)) + '</span></button>';
  }
  function moodH(r, x) {
    var no = x.no, v = KT.view(), hide = v.guest || v.nomood, m = RT().mood(r, no); // 이유는 판에 보이지 않아요(고를 때와 마음 기록에서만)
    return '<button type="button" class="fst-mood' + (m || ED ? '' : ' fst-turn') + '" data-ftd="fst-m-' + no + '-' + x.p + '" aria-label="' + esc(KT.label(r, no)) + ' 오늘 기분' + (m && !hide ? ', ' + RT().moodName(m) : m ? ', 골랐어요' : ', 눌러서 골라요') + '"><em>오늘 기분</em>' +
      (!m ? '<span class="fbd-face fbd-nof"></span><b>눌러서 골라요</b>' : hide ? '<span class="fst-hid">' + CK + '</span><b>골랐어요</b>' : face(m) + '<b>' + RT().moodName(m) + '</b>') + '</button>';
  }
  /** 끝나면 할 것. ready: 마음을 골랐으면 보상 고를 차례 · alone: 이 화면을 혼자 쓰는 중(프로그램도 바로 열어요) */
  function prizeH(r, no, p, full, ready, alone) {
    if (ED) {
      var l = []; for (var i = 0; i < SL.N; i++) { var y = SL.info(r, 'R', i); if (y) l.push(y); }
      return '<button type="button" class="fst-prize fst-e" ' + ek('z-' + no + '-' + p) + ' aria-label="끝나면 할 수 있는 것과 노는 시간, 누르면 고쳐요"><em>끝나면</em>' + PEN + '<span class="fst-zs">' + l.slice(0, 4).map(function (y) { return '<i>' + y.ic + '</i>'; }).join('') + '</span><b>' + l.length + '가지<small>' + data().m + '분 놀아요</small></b></button>';
    }
    var q = rec(r, no, p), x = q.z == null ? null : SL.info(r, 'R', q.z), on = playing(q), key = 'fst-z-' + no + '-' + p, lock = full && x && !x.rw && !q.got && !alone && !KT.unlocked();
    return '<button type="button" class="fst-prize' + ((!x && ready) || (full && !q.got && !on) ? ' fst-turn' : '') + (full && x ? ' fst-open' : '') + (on ? ' fst-on' : '') + '" ' + (lock ? 'data-hold="' + key + '" data-msg="친구들이 함께 쓰고 있어요. 선생님이 꾹 눌러 열어 줘요"' : 'data-ftd="' + key + '"') + ' aria-label="' + (no ? esc(KT.label(r, no)) + ' ' : '다 같이 ') + '끝나면 ' + (x ? esc(x.n) : '하고 싶은 것 고르기') + (on ? ', 노는 중' : '') + '"><em>끝나면</em>' +
      (on ? '<span class="fst-pie" data-pie="' + esc(rkey(r, no, p)) + '">' + pieH(q) + '</span>' : '') + '<span class="fst-zi">' + (x ? x.ic : GIFT) + '</span><b><span class="fst-zn">' + (x ? esc(x.n) : '무엇을 할까요?') + '</span>' + (x && full ? '<small' + (on || q.got ? '' : ' class="fst-st"') + '>' + (on ? '노는 중' : q.got ? '다 했어요 ★' : lock ? G.JMFlagTeacher.LOCK + '선생님께' : '시작하기') + '</small>' : '') + '</b></button>';
  }
  function parts(r, x, alone, more) { // 한 친구의 단계와 보상(다 같이 하는 시간이면 ✓ 는 함께 세요)
    var no = x.no, g = group(r, x.p), sp = split(r, x.p), src = srcOf(r, no, x.p), sub = !src ? '' : subj(r, no, x.p), pl = planAt(r, src, x.p), q = rec(r, src, x.p), c = Math.min(q.c || 0, pl.n), m = !!RT().mood(r, no), z = g.on && !g.own ? 0 : no;
    return workH(x.p, !src ? g.h || '다 같이 공부' : sub || (ED ? '과목 정하기' : '공부'), sub ? G.JMFlagDayTT.icon(sub) : '', pl, c, stepsH(KT.label(r, no), no + '-' + x.p, pl, c, alone || sp || (m && rec(r, z, x.p).z != null)), src, more) + (sp ? nextH(g, c >= pl.n) : prizeH(r, z, x.p, c >= pl.n, m, alone));
  }
  /** 친구마다 따로 하는 동안 보상 자리: 다 하면 다 같이 무엇을 이어 하는지 */
  function nextH(g, done) {
    var t = g.t.indexOf(SOLO) + 1, nm = t < g.n ? g.t[t] || (t + 1) + '단계' : '보상';
    return '<div class="fst-prize fst-next' + (done ? ' fst-open' : '') + '"><em>끝나면</em><span class="fst-zi">' + (t < g.n ? stepIc(nm) || A.icon('pair') : GIFT) + '</span><b><span class="fst-zn">' + (done ? '다 했어요 ★' : '다 같이') + '</span><small>' + (done ? '친구를 기다려요' : esc(nm)) + '</small></b></div>';
  }
  /** 친구마다 따로 하는 동안 위에 남는 다 같이 순서와 「다 같이 이어 하기」 */
  function viaH(r, p) {
    var g = group(r, p), at = g.t.indexOf(SOLO), l = busy(r, p), n = l.filter(function (no) { return full(r, no, p); }).length, ok = n >= l.length, key = 'fst-b-0-' + p, h = '';
    for (var i = 0; i < g.n; i++) { var t = g.t[i] || (i + 1) + '단계'; h += '<span class="fst-v' + (i < at ? ' fst-vok' : i === at ? ' fst-vnow' : '') + '"' + (i === at ? ' aria-current="step"' : '') + '><i>' + (i < at ? CK : stepIc(t) || i + 1) + '</i>' + (i === at || g.n < 5 ? '<b>' + esc(t) + '</b>' : '') + '</span>'; }
    return '<section class="fst-via" aria-label="다 같이 공부 순서"><strong>' + esc(g.h || '다 같이 공부') + '</strong><div class="fst-vs">' + h + '</div>' +
      (ED ? '<button type="button" class="fbd-pill fst-vgo" ' + ek('v-0-' + p) + '>다 같이 순서 고치기</button>' :
        '<small>' + l.length + '명 중 ' + n + '명 다 했어요</small><button type="button" class="fbd-pill fst-vgo' + (ok ? ' fbd-on fst-turn' : '') + '" ' + (ok || KT.unlocked() ? 'data-ftd="' + key + '"' : 'data-hold="' + key + '" data-msg="아직 공부하는 친구가 있어요. 선생님이 꾹 누르면 이어 해요"') + '>' + (ok || KT.unlocked() ? '' : G.JMFlagTeacher.LOCK) + '다 같이 이어 하기</button>') + '</section>';
  }
  function lane(r, x, alone) {
    var no = x.no, id = r + '|' + no, y = yay[id] > Date.now();
    return '<section class="fst-ln fbd-t' + KT.theme(r, no) + (hot === id ? ' fst-hot' : '') + (y ? ' fst-yay' : '') + '" aria-label="' + esc(KT.label(r, no)) + '">' + whoH(r, x) + moodH(r, x) + parts(r, x, alone) + (y ? fallH() : '') + '</section>';
  }
  function fallH() { var st = ''; for (var i = 0; i < 9; i++) st += '<i style="left:' + (4 + i * 11.5) + '%;animation-delay:' + (i * .37 % 2).toFixed(2) + 's">★</i>'; return '<div class="fst-fall" aria-hidden="true">' + st + '</div>'; }
  function together(r, l, g) { // 다 같이: 위에 주제와 단계 한 벌, 아래에 친구마다 마음(과 보상)
    var p = l[0].p, q = rec(r, 0, p), c = Math.min(q.c || 0, g.n), full = c >= g.n, moods = l.every(function (x) { return RT().mood(r, x.no); });
    return '<div class="fbd fst fst-tg fst-t' + Math.min(l.length, 8) + (g.own ? ' fst-own' : '') + '" style="--l:' + l.length + '"><section class="fst-top">' + workH(p, g.h || '다 같이 공부', '', g, c, stepsH('다 같이', '0-' + p, g, c, true), 0) + (g.own ? '' : prizeH(r, 0, p, full, moods, true)) + '</section>' +
      '<div class="fst-kids">' + l.map(function (x) { return '<section class="fst-kid fbd-t' + KT.theme(r, x.no) + '" aria-label="' + esc(KT.label(r, x.no)) + '">' + whoH(r, x) + moodH(r, x) + (g.own ? prizeH(r, x.no, p, full, !!RT().mood(r, x.no), l.length < 2) : '') + '</section>'; }).join('') + '</div></div>';
  }
  /** 판 위의 띠: 몇 교시인지 · 교시마다 누가 오는지(누르면 그 교시로) · 친구마다 따로/다 같이. 고치는 중에는 「오는 친구」도 */
  function band(r, v) {
    var d = KT.now(), m = KT.mins(d), l = v.l, ps = v.p ? [v.p] : periodsOf(l), live = periodsOf(people(r).filter(function (x) { return !x.soon && !x.over; })), tag = '', h = '';
    var sp = l[0] && KT.core.span(KT.rows(r, l[0].no), l[0].p), md = G.JMFlagDay && G.JMFlagDay.get();
    if (l[0] && l[0].soon) tag = '다음 시간'; else if (sp && m >= sp.s && m < sp.e) tag = '지금'; else if (sp && m >= sp.e && m < sp.n) tag = '쉬는 시간'; else if (sp && !md && m >= sp.n) tag = '끝났어요';
    for (var p = 1; p <= maxP(); p++) {
      var w = who0(r, p), on = ps.indexOf(p) >= 0, nw = live.indexOf(p) >= 0;
      h += '<button type="button" class="fst-per' + (on ? ' fbd-on' : '') + (nw ? ' fst-live' : '') + (w.length ? '' : ' fst-emp') + '" data-ftd="per-' + p + '" aria-pressed="' + on + '" aria-label="' + p + '교시' + (nw ? ', 지금' : '') + ', 오는 친구 ' + w.length + '명"><b>' + p + '</b>' + w.slice(0, w.length > 4 ? 3 : 4).map(function (no) { return '<i>' + KT.charH(r, no) + '</i>'; }).join('') + (w.length > 4 ? '<em>+' + (w.length - 3) + '</em>' : '') + '</button>';
    }
    var one = ps.length === 1 && l.length, g = one ? group(r, ps[0]) : null;
    return '<div class="fbd fst-band' + (ED ? ' fst-bar' : '') + '">' + (ED ? KT.PEN + '<b class="fst-bt">고칠 것을 눌러요</b>' : '<span class="fst-bt"><b>' + ps.join('·') + '교시</b>' + (tag ? '<small' + (tag === '지금' ? ' class="fst-lv"' : '') + '>' + tag + '</small>' : '') + '</span>') +
      '<div class="fst-pers" role="group" aria-label="교시 고르기">' + h + '</div>' + (ED && ps.length === 1 ? '<button type="button" class="fbd-pill" ' + ek('c-' + ps[0]) + '>오는 친구</button>' : '') +
      (one ? '<div class="fbd-seg" role="group" aria-label="' + ps[0] + '교시를 어떻게 할까요">' + [['0', '친구마다 따로', !g.on], ['1', '다 같이', g.on]].map(function (x) { return '<button type="button" class="fbd-gb' + (x[2] ? ' fbd-on' : '') + '" data-ftd="grp-' + ps[0] + '-' + x[0] + '" aria-pressed="' + x[2] + '">' + x[1] + '</button>'; }).join('') + '</div>' : '') + '</div>';
  }
  /** 「지금 교시」 화면. side: 오른쪽에 늘 있는 우리 교실 칸 */
  function html(r, v, ed, side) {
    ED = !!ed; if (!ED) peek = null;
    try { return band(r, v) + '<div class="ftd-two">' + (v.l.length ? board(r, v.l) : '<section class="ftd-card ftd-rest"><b>' + (v.any ? v.p + '교시에는 오는 친구가 없어요' : '이날은 이 교실에 오는 친구가 없어요') + '</b><p>' + (v.any ? '위에서 다른 교시를 눌러요.' : '「고치기」를 켜고 「오는 친구」를 눌러 넣을 수 있어요.') + '</p><div class="fbd fst-sps">' + goneOf(r, v.p).map(function (no) { return spotH(r, no, v.p); }).join('') + '</div></section>') + side + '</div>'; } finally { ED = false; }
  }
  function board(r, l) {
    var g = group(r, l[0].p), one = l.every(function (x) { return x.p === l[0].p; }); if (g.on && one && !split(r, l[0].p)) return together(r, l, g);
    var via = periodsOf(l).filter(function (p) { return split(r, p); }).map(function (p) { return viaH(r, p); }).join('');
    var rows = l.length > 3, lit = rows && l.some(function (x) { return hot === r + '|' + x.no; });
    return (via ? '<div class="fbd fst-split">' + via : '') + '<div class="fbd fst fst-n' + Math.min(l.length, 8) + (rows ? ' fst-rows' : l.length > 1 ? ' fst-cols' : '') + '" style="--l:' + l.length + (lit ? ';grid-template-rows:' + l.map(function (x) { return 'minmax(0,' + (hot === r + '|' + x.no ? '1.7' : '1') + 'fr)'; }).join(' ') : '') + '">' + l.map(function (x) { return lane(r, x, l.length < 2); }).join('') + '</div>' + (via ? '</div>' : '');
  }
  /** 친구 화면(js/flag-hub.js) 맨 위에 넣는 공부 한 줄. 지금이 아닌 교시(수업 전·끝난 뒤·다른 날)도 교시를 골라 똑같이 ✓ 하고 보상을 받아요. 그날 이 교실에 안 오면 '' */
  var foc = {}; // 친구 화면에서 보거나 고칠 교시(없으면 지금, 지금이 아니면 다음에 오는 교시)
  function focus(r, no, p) { foc = { k: r + '|' + no + '|' + KT.ymd(KT.now()), p: p }; }
  var SET1 = '<button type="button" class="fbd-pill fst-set1" data-hold="edit" aria-label="공부 정하기, 꾹 눌러서 열어요">' + PEN + '<span>공부 정하기</span></button>';
  function strip(r, no, ed) { ED = !!ed; try { return stripH(r, no); } finally { ED = false; } }
  function stripH(r, no) {
    var x = people(r).filter(function (q) { return q.no === no && (!q.soon || q.s.k === 'soon'); })[0];
    if (ED || !x) {
      var at = KT.now(), vs = KT.visitsOn(r, no, at).slice().sort(function (a, b) { return a - b; }), p = foc.k === r + '|' + no + '|' + KT.ymd(at) && vs.indexOf(foc.p) >= 0 ? foc.p : x ? x.p : 0;
      if (!vs.length || at.getDay() < 1 || at.getDay() > 5) return '';
      if (!p) { var nx = KT.rows(r, no, at).filter(function (q) { return vs.indexOf(q.period) >= 0 && q.e > KT.mins(at); })[0]; p = nx ? nx.period : vs[0]; }
      return '<section class="fbd-c fst fst-mine fst-look" aria-label="' + p + '교시 공부">' + (yay[r + '|' + no] > Date.now() ? fallH() : '') + '<span class="fst-ps" role="group" aria-label="몇 교시">' + vs.map(function (q) { return '<button type="button" class="fbd-pill' + (q === p ? ' fbd-on' : '') + '" data-fhb="fse-p-' + no + '-' + q + '" aria-pressed="' + (q === p) + '">' + q + '교시</button>'; }).join('') + '</span>' + parts(r, { no: no, p: p }, true, ED ? '' : SET1).replace(/data-ftd=/g, 'data-fhb=') + '</section>';
    }
    var y = yay[r + '|' + no] > Date.now();
    return '<section class="fbd-c fst fst-mine' + (y ? ' fst-yay' : '') + '" aria-label="이 시간 공부"><span class="fst-tm">' + endH(r, x) + '</span>' + parts(r, x, true, SET1).replace(/data-ftd=/g, 'data-fhb=') + (y ? fallH() : '') + '</section>';
  }

  // ───── 작은 창 ─────
  function sheet(cls, name, draw, act) {
    var ov = D.createElement('div'); ov.className = 'fbd fbd-ov fst-ov ' + cls; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', name);
    var S = { el: ov, end: function () { if (!ov.isConnected) return; ov.remove(); D.removeEventListener('keydown', key, true); KT.hush(); if (S.onEnd) S.onEnd(); }, paint: function () { ov.innerHTML = '<div class="fbd-dl">' + draw() + (/fst-rw/.test(cls) ? '' : KT.footClose('data-s="x"')) + '</div>'; } };
    function key(e) { var a = D.querySelectorAll('.fbd-ov'); if (e.key === 'Escape' && a[a.length - 1] === ov) { e.stopImmediatePropagation(); S.end(); } } // 위에 다른 창이 떠 있으면 그 창부터
    ov.addEventListener('click', function (e) { if (e.target === ov) { S.end(); return; } var b = e.target.closest('[data-s]'); if (!b) return; KT.chime(); var k = b.getAttribute('data-s'); if (k === 'x') S.end(); else act(k); });
    D.addEventListener('keydown', key, true); (D.getElementById('ui') || D.body).appendChild(ov); S.paint(); KT.hush();
    var f = ov.querySelector('[data-s]:not([data-back])'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    return S;
  }
  function head(r, no, t) { return '<header>' + (no ? '<span class="fst-hc">' + KT.charH(r, no) + '</span>' : '') + '<h3>' + t + '</h3><span class="fbd-sp"></span><button type="button" class="fbd-pill" data-back data-s="x">닫기</button></header>'; }
  function tile(k, on, ic, t) { return '<button type="button" class="fst-b' + (on ? ' fbd-on' : '') + '" data-s="' + k + '" aria-pressed="' + !!on + '"><span>' + ic + '</span><b>' + esc(t) + '</b></button>'; }
  function ask(t) { if (!KT.view().calm) KT.say(t); } // 글자를 못 읽어도 무엇을 고르는지 알게

  function moodSheet(r, no, paint) {
    var why = false, guest = KT.view().guest, S = sheet('fst-mo', '오늘 기분', function () {
      var cur = RT().mood(r, no), y = RT().why(r, no);
      if (why) return head(r, no, '왜 그런 기분이에요?') + '<div class="fst-pick">' + '<span class="fst-now">' + face(cur) + '<b>' + RT().moodName(cur) + '</b></span>' + RT().WHY.map(function (w, i) { return KT.level(r, no) === 1 && i % 2 ? '' : tile('y' + i, y === i, A.icon(WHY_IC[i]), w); }).join('') + '</div>';
      return head(r, no, '오늘 기분은 어때요?') + '<div class="fst-pick">' + RT().moodSet(r, no).map(function (k) { return tile('m' + k, !guest && k === cur, RT().face(k), RT().moodName(k)); }).join('') + '</div>';
    }, function (k) {
      if (k[0] === 'm') { RT().setMood(r, no, k.slice(1)); why = true; S.paint(); KT.hush(); ask('왜 그런 기분이에요?'); paint(); return; }
      var i = +k.slice(1); if (RT().why(r, no) !== i) RT().setWhy(r, no, i); S.end(); paint();
    });
    ask('오늘 기분은 어때요?');
  }
  function prizeSheet(r, no, p, paint, then) {
    var lv = no ? KT.level(r, no) : 3, l = []; for (var i = 0; i < SL.N; i++) if (SL.info(r, 'R', i)) l.push(i); l = l.slice(0, lv === 1 ? 2 : lv === 2 ? 4 : 6);
    if (!l.length) { KT.toast('「고치기」를 켜고 보상을 먼저 넣어 주세요'); return; }
    var S = sheet('fst-pz', '끝나고 하고 싶은 것', function () {
      var z = rec(r, no, p).z; return head(r, no, '공부를 다 하면 무엇을 할까요?') + '<div class="fst-pick">' + l.map(function (i) { var x = SL.info(r, 'R', i); return tile('z' + i, z === i, x.ic, x.n); }).join('') + '</div>';
    }, function (k) { putRec(r, no, p, function (v) { v.z = +k.slice(1); }); S.end(); paint(); if (then) then(); });
    ask('공부를 다 하면 무엇을 할까요?');
  }

  // ───── 다 했어요 → 보상 ─────
  function run(r, no, p, ctx) { finish(r, no, p); ctx.leave(); SL.run({ r: r, no: no, key: 'R', i: rec(r, no, p).z, back: ctx.back, todo: ctx.back }); } // 프로그램·주소
  /** 크게 보기: 혼자이거나 다 같이 할 때, 또는 노는 중인 칸을 눌렀을 때 */
  function reward(r, no, p, ctx) {
    var x = SL.info(r, 'R', rec(r, no, p).z); if (!x) { prizeSheet(r, no, p, ctx.paint, function () { reward(r, no, p, ctx); }); return; }
    var S = big = sheet('fst-rw', '보상', function () {
      var q = rec(r, no, p), w = playing(q);
      return (w ? '' : fallH()) + head(r, no, w ? esc(x.n) : '모두 했어요! 정말 잘했어요') +
        '<div class="fst-show">' + (w ? '<span class="fst-pie" data-pie="' + esc(rkey(r, no, p)) + '">' + pieH(q) + '</span>' : '<span class="fst-hop">' + chars(r, no, p) + '</span>') + '<span class="fst-gift">' + x.ic + '<b>' + esc(x.n) + '</b></span></div>' +
        '<footer class="fbd-pf"><button type="button" class="fbd-pill" data-s="other">다른 것 고르기</button>' + (w ? '<button type="button" class="fbd-pill" data-s="stop">그만할래요</button><button type="button" class="fbd-pill fbd-on fst-go" data-s="x">더 놀래요</button>' : '<button type="button" class="fbd-pill" data-s="x">닫기</button><button type="button" class="fbd-pill fbd-on fst-go" data-s="go">시작하기</button>') + '</footer>';
    }, function (k) {
      if (k === 'other') { var w = playing(rec(r, no, p)); S.end(); prizeSheet(r, no, p, ctx.paint, function () { var y = SL.info(r, 'R', rec(r, no, p).z); if (w && y && y.rw) return; if (w) putRec(r, no, p, function (v) { delete v.e; delete v.a; }); reward(r, no, p, ctx); }); return; } // 노는 중에 그림 활동끼리 바꾸면 남은 시간은 그대로
      if (k === 'stop') { finish(r, no, p); S.end(); ctx.paint(); return; }
      if (!x.rw) { S.end(); run(r, no, p, ctx); return; }
      if (start(r, no, p)) { S.paint(); KT.hush(); }
    });
    S.onEnd = function () { if (big === S) big = null; };
  }

  /** 판에서 누른 것. ctx = { r, paint(), leave(), back(), solo: 친구 화면, held: 선생님이 꾹 누름 } */
  var lastK = '', lastT = 0;
  function act(k, ctx) {
    var m = /^fst-([mszb])-(\d+)-(\d+)(?:-(\d+))?$/.exec(k); if (!m) return;
    if (k === lastK && Date.now() - lastT < KT.HUSH) return; lastK = k; lastT = Date.now(); // 두 번 눌러도 한 번만
    var r = ctx.r, no = +m[2], p = +m[3], g = group(r, p), sp = split(r, p), src = m[1] === 'b' ? 0 : srcOf(r, no, p), pl = planAt(r, src, p), n = pl.n, q = rec(r, no, p), c = Math.min(rec(r, src, p).c || 0, n); // 다 같이 하면 ✓ 는 함께 세요
    var alone = ctx.solo || !no || view(r).l.length < 2; if (no) hot = r + '|' + no;
    if (m[1] === 'm') { ctx.paint(); moodSheet(r, no, ctx.paint); return; }
    if (m[1] === 'z') {
      if (c < n || q.z == null) { ctx.paint(); prizeSheet(r, no, p, ctx.paint, c >= n && alone ? function () { reward(r, no, p, ctx); } : null); return; }
      var x = SL.info(r, 'R', q.z);
      if (playing(q) || !x || alone) { reward(r, no, p, ctx); return; }
      if (q.got && !KT.unlocked()) { KT.toast('이번 시간에는 다 놀았어요. 다음에 또 해요'); return; }
      if (x.rw) { if (!start(r, no, p)) ctx.paint(); } else if (ctx.held || KT.unlocked()) run(r, no, p, ctx);
      return;
    }
    if (m[1] === 'b') { // 친구마다 따로를 마치고 다 같이 이어 해요
      if (!sp || !(ctx.held || KT.unlocked() || allDone(r, p))) return;
      m[4] = c; putRec(r, 0, p, function (v) { delete v.w; }); KT.hush();
    }
    var i = +m[4], up = i === c, nm = pl.t[i] || (i + 1) + '단계';
    if (i > c) { wig = { id: no + '-' + p, t: Date.now() }; ctx.paint(); ask((pl.t[c] || (c + 1) + '단계') + ' 먼저 해요'); return; } // 차례가 아니면 지금 할 단계를 알려 줘요
    if (up && !src && nm === SOLO && m[1] === 's') { putRec(r, 0, p, function (v) { v.w = c + 1; }); hot = ''; ctx.paint(); KT.hush(); ask('친구마다 따로 공부해요'); return; }
    putRec(r, src, p, function (v) { v.c = c + (up ? 1 : -1); if (!up && !(g.on && g.own)) { delete v.got; delete v.e; delete v.a; } });
    if (!up || c + 1 < n) { ctx.paint(); if (m[1] === 'b') ask('다 같이 ' + (pl.t[c + 1] || (c + 2) + '단계')); else if (up) ask(nm); return; }
    var zn = g.on && !g.own ? 0 : no; yay[r + '|' + no] = Date.now() + 5000; ctx.paint();
    KT.say('모두 했어요! 정말 잘했어요');
    if (sp && src) { if (allDone(r, p)) KT.toast('모두 다 했어요! 「다 같이 이어 하기」를 눌러요'); return; } // 보상은 다 같이 순서가 끝나면
    if (g.on && g.own && !ctx.solo) KT.toast('모두 했어요! 친구마다 고른 것을 눌러요'); else if (alone) reward(r, zn, p, ctx);
  }

  // ───── 보이는 자리에서 바로 고치기(선생님) ─────
  /** 단계 하나: 이름 고르기 · 직접 쓰기 · 빼기. add: 맨 뒤에 새로 넣는 중(고르기 전에는 저장하지 않아요) */
  function stepSheet(r, no, p, i, done, add) {
    var v = planAt(r, no, p);
    function set(t) { if (t === SOLO && !no && v.t.some(function (y, q) { return y === SOLO && q !== i; })) { KT.toast('「친구마다 따로」는 한 번만 넣을 수 있어요'); return; } var a = []; for (var q = 0; q < Math.max(v.n, i + 1); q++) a.push(v.t[q] || ''); a[i] = t; save(r, no, p, function (w) { w.n = a.length; w.t = a; }); N.end(); done(); }
    var N = sheet('fst-name', '단계 이름', function () {
      return head(r, no, (i + 1) + '단계에서 무엇을 하나요?') + (no ? '' : '<button type="button" class="fst-solo' + (v.t[i] === SOLO ? ' fbd-on' : '') + '" data-s="solo" aria-pressed="' + (v.t[i] === SOLO) + '"><span>' + stepIc(SOLO) + '</span><b>' + SOLO + '<small>저마다 자기 공부를 하고, 다시 다 같이 이어 해요</small></b></button>') + '<div class="fst-pick">' + NAMES.map(function (x, q) { return tile('n' + q, v.t[i] === x[0], A.icon(x[1]), x[0]); }).join('') + '</div><form class="fbd-own"><input maxlength="10" autocomplete="off" placeholder="직접 쓰기" aria-label="단계 이름 직접 쓰기"><button type="submit" class="fbd-pill">쓰기</button><button type="button" class="fbd-pill" data-s="none">숫자만 보이기</button>' + (!add && v.n > 1 ? '<button type="button" class="fbd-pill fst-del" data-s="del">이 단계 빼기</button>' : '') + '</form>';
    }, function (k) {
      if (k === 'del') { save(r, no, p, function (w) { var a = []; for (var q = 0; q < v.n; q++) if (q !== i) a.push(v.t[q] || ''); w.n = a.length; w.t = a; }); N.end(); done(); return; }
      set(k === 'none' ? '' : k === 'solo' ? SOLO : NAMES[+k.slice(1)][0]);
    });
    N.el.addEventListener('submit', function (e) { e.preventDefault(); var t = N.el.querySelector('input').value.replace(/[<>]/g, '').trim().slice(0, 10); if (t) set(t); });
  }
  function topicSheet(r, p, done) { // 다 같이 하는 공부의 주제
    function set(t) { save(r, 0, p, function (w) { w.h = t; }); N.end(); done(); }
    var N = sheet('fst-topic', '주제', function () {
      return head(r, 0, '다 같이 무엇을 공부하나요?') + '<div class="fst-tns">' + TOPICS.map(function (t, i) { return '<button type="button" class="fbd-pill' + (group(r, p).h === t ? ' fbd-on' : '') + '" data-s="h' + i + '">' + t + '</button>'; }).join('') + '</div><form class="fbd-own"><input maxlength="14" autocomplete="off" placeholder="직접 쓰기" aria-label="주제 직접 쓰기" value="' + esc(group(r, p).h) + '"><button type="submit" class="fbd-pill fbd-on">쓰기</button></form>';
    }, function (k) { set(TOPICS[+k.slice(1)]); });
    N.el.addEventListener('submit', function (e) { e.preventDefault(); set(N.el.querySelector('input').value.replace(/[<>]/g, '').trim().slice(0, 14)); });
  }
  function segS(l, name) { return '<div class="fbd-seg" role="group" aria-label="' + name + '">' + l.map(function (x) { return '<button type="button" class="fbd-gb' + (x[2] ? ' fbd-on' : '') + '" data-s="' + x[0] + '" aria-pressed="' + !!x[2] + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
  function prizeEdit(r, p, done) { // 보상 6칸 · 노는 시간 · (다 같이면) 같이 하나/각자
    var S = sheet('fst-pe', '끝나면 할 수 있는 것', function () {
      var g = group(r, p), min = data().m;
      return head(r, 0, '끝나면 할 수 있는 것') + '<div class="fst-pr"><span class="fst-pl"><b>노는 시간</b>' + segS([3, 5, 10].map(function (x) { return ['min' + x, x + '분', min === x]; }), '노는 시간') + '</span>' + (g.on ? '<span class="fst-pl"><b>고르기</b>' + segS([['one', '같이 하나', !g.own], ['own', '각자', g.own]], '고르기') + '</span>' : '') + '</div>' +
        '<div class="fbd-mine fbd-edit">' + SL.html({ r: r, no: 0, key: 'R', n: SL.N, sub: '', ed: true, attr: 'data-s' }) + '</div>';
    }, function (k) {
      if (k.slice(0, 5) === 'slot-') { SL.pick({ r: r, no: 0, key: 'R', i: +k.slice(5), name: '보상 ', done: function () { S.paint(); done(); } }); return; }
      if (k.slice(0, 3) === 'min') { var o = data(); o.m = +k.slice(3); put(o); } else save(r, 0, p, function (w) { if (k === 'own') w.own = 1; else delete w.own; });
      S.paint(); done();
    });
  }
  function comeSheet(r, p) { // 그 교시에 이 교실에 오는 친구
    var wk = false, d = KT.now(), S = sheet('fst-cm', '오는 친구', function () {
      var h = ''; for (var i = 1; i <= KT.count(r); i++) h += tile('c' + i, KT.visitsOn(r, i, d).indexOf(p) >= 0, KT.charH(r, i), KT.label(r, i) + (G.JMFlagDayTT.none(r, i, p, d) ? ' · 수업 없음' : ''));
      return head(r, 0, p + '교시에 누가 와요?') + '<div class="fst-pr"><span class="fst-pl">' + segS([['day', '이날만', !wk], ['week', '매주 ' + DAYS[d.getDay()] + '요일', wk]], '언제까지 바꿀까요') + '</span></div><div class="fst-pick">' + h + '</div>';
    }, function (k) {
      if (k === 'day' || k === 'week') wk = k === 'week';
      else if (G.JMFlagDayTT.none(r, +k.slice(1), p, d)) KT.toast('수업이 없는 칸이에요. 과목을 먼저 넣어 주세요');
      else { var no = +k.slice(1); G.JMFlagDayTT.apply({ r: r, no: no, p: p, d: d, wk: wk, sp: KT.visitsOn(r, no, d).indexOf(p) < 0 }); G.JMFlagDayTT.fire(); }
      S.paint();
    });
  }
  /** 이름(별칭)과 캐릭터: 고르면 바로 바뀌어요. 저장은 js/flag-student.js 의 prof 하나라서 모든 화면이 같은 것을 보여 줘요. 별칭은 이 기기에만 있어요 */
  function nameSheet(r, no, ctx) {
    var fs = KT.FS(), guest = KT.view().guest, draft = null; if (!fs) return;
    function keep(ch, nick) { nick = fs.cleanNick(nick || ''); fs.putProf(r, no, { ch: ch, nick: nick && nick !== fs.NICK[(ch || fs.chOf(r, no)) - 1] ? nick : undefined }); fs.repaint(); ctx.paint(); }
    function name(t) { // 비워 두면 캐릭터의 처음 이름으로
      draft = null; keep(fs.prof(r, no).ch, t);
      if (fs.prof(r, no).nick && fs.looksReal(fs.prof(r, no).nick)) KT.toast('실명처럼 보여요. 별칭으로 바꾸기를 권해요');
    }
    var S = sheet('fst-ch30', '이름과 캐릭터 바꾸기', function () {
      var c = fs.chOf(r, no), h = '';
      for (var i = 1; i <= fs.IMG_N; i++) h += tile('c' + i, i === c, fs.charOnly(i), fs.NICK[i - 1]);
      return head(r, no, '이름과 캐릭터') + (guest ? '' : '<form class="fbd-own"><input maxlength="' + fs.NICK_MAX + '" autocomplete="off" spellcheck="false" aria-label="이름(별칭)" value="' + esc(draft == null ? fs.label(r, no) : draft) + '"><button type="submit" class="fbd-pill fbd-on">이름 바꾸기</button>' + (fs.prof(r, no).nick ? '<button type="button" class="fbd-pill" data-s="def">처음 이름(' + esc(fs.NICK[c - 1]) + ')으로</button>' : '') + '</form><p>진짜 이름 말고 별칭을 써 주세요. 이 기기에만 남아요.</p>') + '<div class="fst-pick">' + h + '</div>';
    }, function (k) {
      if (k === 'def') name(''); else keep(+k.slice(1), fs.prof(r, no).nick); // 이름을 따로 안 지었으면 캐릭터의 이름도 함께 바뀌어요
      S.paint();
    });
    S.el.addEventListener('input', function (e) { draft = e.target.value; });
    S.el.addEventListener('submit', function (e) { e.preventDefault(); name(S.el.querySelector('input').value); S.end(); });
    S.onEnd = function () { if (draft != null) name(draft); }; // 「이름 바꾸기」를 안 누르고 닫아도 쓴 이름은 남아요
  }
  function whoSheet(r, no, ctx) { // 친구에 딸린 것
    var S = sheet('fst-wh', '친구 고치기', function () {
      return head(r, no, esc(KT.label(r, no)) + ' 고치기') + '<div class="fst-pick">' + tile('cfg', 0, KT.charH(r, no), '이름과 캐릭터') + tile('cls', 0, KT.plate(r, no, false), '몇 학년 몇 반') + tile('lvl', 0, A.icon('todo'), '수준과 할 일') + (ctx.solo ? '' : tile('hub', 0, A.icon('dots'), '시간표와 칸')) + tile('mood', 0, A.icon('note'), '마음 기록') + (ctx.solo ? '' : tile('off', 0, A.icon('home'), '오늘 안 와요')) + '</div>';
    }, function (k) {
      S.end();
      if (k === 'cls') { G.JMFlagBoard.cls({ r: r, no: no, done: ctx.paint }); return; }
      if (k === 'off') { G.JMFlagToday.setOff(r, no, true); KT.toast('오늘은 안 와요. 「선생님」의 「오늘 안 오는 친구」에서 되돌려요'); ctx.paint(); return; }
      if (k === 'cfg') { nameSheet(r, no, ctx); return; }
      ctx.leave();
      if (k === 'mood') G.JMFlagMood.open({ r: r, no: no, tab: 'stat', back: ctx.back });
      else G.JMFlagHub.open(r, no, k === 'lvl' ? 'teacher' : 'edit', ctx.back);
    });
  }
  /** 고치는 중에 누른 것(열쇠 fse-…). ctx 는 act 와 같아요. back 은 고치는 중인 화면으로 돌아와요 */
  function edit(k, ctx) {
    var r = ctx.r, m; if ((m = /^fse-p-(\d+)-(\d+)$/.exec(k))) { focus(r, +m[1], +m[2]); ctx.paint(); return; }
    KT.unlock();
    if ((m = /^fse-n-(\d+)$/.exec(k))) { nameSheet(r, +m[1], ctx); return; }
    if ((m = /^fse-w-(\d+)$/.exec(k))) { whoSheet(r, +m[1], ctx); return; }
    if ((m = /^fse-c-(\d+)$/.exec(k))) { comeSheet(r, +m[1]); return; }
    if (!(m = /^fse-([jsazev])-(\d+)-(\d+)(?:-(\d+))?$/.exec(k))) return;
    var no = +m[2], p = +m[3], src = srcOf(r, no, p); // 다 같이 하는 시간이면 함께 쓰는 단계를 고쳐요
    if (m[1] === 'v') { peek = { k: r + '|' + p, on: !split(r, p) }; ctx.paint(); }
    else if (m[1] === 'j') { if (src) G.JMFlagDayTT.edit({ r: r, no: no, p: p }); else topicSheet(r, p, ctx.paint); }
    else if (m[1] === 's') stepSheet(r, src, p, +m[4], ctx.paint);
    else if (m[1] === 'a') stepSheet(r, src, p, planAt(r, src, p).n, ctx.paint, true);
    else if (m[1] === 'z') prizeEdit(r, p, ctx.paint);
    else { same(r, src, p); ctx.paint(); }
  }

  // ───── 교시마다 공부 정하기(선생님: 다른 교시까지 미리) ─────
  function setup(o) {
    var r = KT.room(), at = KT.now(), P = maxP(), v0 = view(r), p = v0.p || v0.l[0].p; // 보던 교시부터
    seen = y8(at);
    function goDay(d) { at = d; G.JMFlagDay.peek(KT.ymd(d)); }
    function step(n) { var d = new Date(at.getFullYear(), at.getMonth(), at.getDate()); do { d.setDate(d.getDate() + n); } while (d.getDay() === 0 || d.getDay() === 6); return d; }
    function late() { if (!(D.activeElement && D.activeElement.classList.contains('fst-h'))) paint(); } // 그 주 시간표를 받으면 다시 그려요
    G.addEventListener('jm-flag-tt', late);
    function who(q) { return who0(r, q); }
    function sv(no, fn) { save(r, no, p, fn); }
    var S = KT.screen({ title: '교시마다 공부 정하기', back: o.back, cls: 'fbd fst-set', onClose: function () { G.JMFlagDay.peek(''); seen = ''; G.removeEventListener('jm-flag-tt', late); }, onAct: function (k) {
      var m, no, v;
      if (k === 'd-prev' || k === 'd-next') goDay(step(k === 'd-prev' ? -1 : 1));
      else if (k === 'd-today') goDay(KT.realNow());
      else if ((m = /^f-(\d+)$/.exec(k))) { G.JMFlagDayTT.edit({ r: r, no: +m[1], p: p, d: at }); return; }
      else if ((m = /^in-(\d+)$/.exec(k))) G.JMFlagToday.setOff(r, +m[1], false);
      else if ((m = /^p-(\d+)$/.exec(k))) p = +m[1];
      else if ((m = /^min-(\d+)$/.exec(k))) { v = data(); v.m = +m[1]; put(v); }
      else if ((m = /^slot-(\d)$/.exec(k))) { SL.pick({ r: r, no: 0, key: 'R', i: +m[1], name: '보상 ', done: paint }); return; }
      else if ((m = /^([-+=])(\d+)$/.exec(k))) {
        no = +m[2]; v = planAt(r, no, p);
        if (m[1] === '=') same(r, no, p);
        else sv(no, function (w) { w.n = Math.max(1, Math.min(MAX, v.n + (m[1] === '+' ? 1 : -1))); });
      } else if (k === 'solo' || k === 'all') setGroup(r, p, k === 'all');
      else if (k === 'own' || k === 'one') sv(0, function (w) { if (k === 'own') w.own = 1; else delete w.own; });
      else if ((m = /^h-(\d)$/.exec(k))) sv(0, function (w) { w.h = TOPICS[+m[1]]; });
      else if ((m = /^t(\d+)-(\d)$/.exec(k))) { stepSheet(r, +m[1], p, +m[2], paint); return; }
      paint(k);
    } });
    function paint(focus) {
      var l = who(p), min = data().m;
      S.tools('<div class="fbd-seg" role="group" aria-label="몇 교시">' + Array.apply(null, Array(P)).map(function (_, i) { return '<button type="button" class="fbd-gb' + (p === i + 1 ? ' fbd-on' : '') + '" data-k="p-' + (i + 1) + '" aria-pressed="' + (p === i + 1) + '">' + (i + 1) + '교시</button>'; }).join('') + '</div>');
      var g = group(r, p);
      function num(no, v) { return '<div class="fst-num"><button type="button" data-k="-' + no + '" aria-label="단계 줄이기"' + (v.n <= 1 ? ' disabled' : '') + '>−</button><b>' + v.n + '</b><button type="button" data-k="+' + no + '" aria-label="단계 늘리기"' + (v.n >= MAX ? ' disabled' : '') + '>+</button></div>'; }
      function names(no, v) { var h = ''; for (var i = 0; i < v.n; i++) h += '<button type="button" class="fst-tn" data-k="t' + no + '-' + i + '" aria-label="' + (i + 1) + '단계 이름 바꾸기">' + '<b>' + (i + 1) + '</b>' + (stepIc(v.t[i]) ? '<span>' + stepIc(v.t[i]) + '</span>' : '') + (v.t[i] ? esc(v.t[i]) : '이름 넣기') + '</button>'; return '<div class="fst-tns">' + h + '</div>'; }
      function seg(l) { return '<div class="fbd-seg" role="group">' + l.map(function (x) { return '<button type="button" class="fbd-gb' + (x[2] ? ' fbd-on' : '') + '" data-k="' + x[0] + '" aria-pressed="' + !!x[2] + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
      var solo = l.map(function (no) {
        var v = planAt(r, no, p);
        return '<div class="fst-row"><button type="button" class="fst-rf" data-k="f-' + no + '" aria-label="' + esc(KT.label(r, no)) + ' ' + esc(subj(r, no, p) || '과목 없음') + ', 누르면 자리와 과목을 고쳐요"><span class="fst-rc">' + KT.charH(r, no) + '</span><span class="fst-rn"><b>' + esc(KT.label(r, no)) + '</b><small>' + esc(subj(r, no, p) || '과목 없음') + '</small></span>' + PEN + '</button>' + num(no, v) + names(no, v) + (l.length > 1 ? '<button type="button" class="fbd-pill fst-same" data-k="=' + no + '">모두 이렇게</button>' : '') + '</div>';
      }).join('');
      var all = '<div class="fst-gp"><label><b>주제</b><input class="fst-h" maxlength="14" autocomplete="off" placeholder="예: 겨울 카드 만들기" value="' + esc(g.h) + '"></label><div class="fst-tns">' + TOPICS.map(function (t, i) { return '<button type="button" class="fst-tn fst-tp" data-k="h-' + i + '">' + t + '</button>'; }).join('') + '</div>' +
        '<div class="fst-gl"><b>단계</b>' + num(0, g) + '</div>' + names(0, g) + '<div class="fst-gl"><b>끝나면 하는 것</b>' + seg([['one', '같이 하나', !g.own], ['own', '각자 고르기', g.own]]) + '</div></div>';
      var wd = at.getDay(), rest = wd < 1 || wd > 5, gone = goneOf(r, p), today = KT.ymd(at) === KT.ymd(KT.realNow()), old = S.body.querySelector('.fst-list'), top = old ? old.scrollTop : 0;
      function fix(no, q) { return rest ? '' : q.off ? '<button type="button" class="fbd-pill" data-k="in-' + no + '" aria-label="' + esc(KT.label(r, no)) + ', 다시 와요로 바꾸기">다시 와요</button>' : '<button type="button" class="fbd-pill" data-k="f-' + no + '" aria-label="' + esc(KT.label(r, no)) + ' ' + p + '교시 자리와 과목 고치기">' + PEN + '고치기</button>'; }
      function spots(t, a, here) { return a.length ? '<h4 class="fst-sh">' + t + '</h4><div class="fst-sps">' + a.map(function (no) { return spotH(r, no, p, here, fix); }).join('') + '</div>' : ''; }
      var dayH = '<div class="fst-day" role="group" aria-label="고칠 날 고르기"><button type="button" class="fst-da" data-k="d-prev" aria-label="앞 날(학교 가는 날)">◀</button><label><span>' + (at.getMonth() + 1) + '월 ' + at.getDate() + '일 ' + DAYS[wd] + '요일</span><input type="date" class="fst-dp" value="' + KT.ymd(at) + '" aria-label="날짜 고르기"></label><button type="button" class="fst-da" data-k="d-next" aria-label="다음 날(학교 가는 날)">▶</button>' + (today ? '' : '<button type="button" class="fbd-pill" data-k="d-today">오늘로</button>') + '</div>';
      S.body.innerHTML = '<div class="fst-sg"><section class="fst-list"><div class="fst-how">' + dayH + '<b>' + p + '교시</b>' + seg([['solo', '친구마다 따로', !g.on], ['all', '다 같이', g.on]]) + '</div>' + (rest ? '<p class="fst-tip fst-no">쉬는 날이에요. ▶ 를 누르면 다음 학교 가는 날을 고칠 수 있어요.</p>' : !l.length ? '<p class="fst-tip fst-no">' + p + '교시에는 이 교실에 오는 친구가 없어요. 「고치기」를 눌러 오게 할 수 있어요.</p>' : g.on ? all + (hasSolo(g) ? '<h4 class="fst-sh">「친구마다 따로」에서 할 공부</h4>' + solo : spots('이 교실에 오는 친구', l, true)) : solo) + spots(rest ? '우리 친구들' : '다른 곳에 있는 친구', gone, false) + '<p class="fst-tip">' + (rest || !l.length ? '' : g.on ? '다음 주 같은 시간에도 이대로 나와요.' : '같은 과목 시간에는 다음에도 이대로 나와요.') + '</p></section>' +
        '<section class="fbd-c fst-rwd"><h3>끝나면 할 수 있는 것</h3><div class="fbd-mine fbd-edit">' + SL.html({ r: r, no: 0, key: 'R', n: SL.N, sub: '', ed: true, attr: 'data-k' }) + '</div><div class="fst-min"><b>노는 시간<small>수업이 끝나면 함께 끝나요</small></b><div class="fbd-seg" role="group" aria-label="노는 시간">' + [3, 5, 10].map(function (x) { return '<button type="button" class="fbd-gb' + (min === x ? ' fbd-on' : '') + '" data-k="min-' + x + '" aria-pressed="' + (min === x) + '">' + x + '분</button>'; }).join('') + '</div></div></section></div>';
      S.body.querySelector('.fst-list').scrollTop = top;
      var f = focus && S.el.querySelector('[data-k="' + focus + '"]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    }
    S.el.addEventListener('click', function (e) { var i = e.target.closest('.fst-day label') && S.el.querySelector('.fst-dp'); if (i && i.showPicker && e.target !== i) { e.preventDefault(); try { i.showPicker(); } catch (x) {} } });
    S.el.addEventListener('change', function (e) { var y = e.target.classList.contains('fst-dp') && /^(\d{4})-(\d\d)-(\d\d)$/.exec(e.target.value); if (y) { goDay(new Date(+y[1], +y[2] - 1, +y[3])); paint(); return; } if (e.target.classList.contains('fst-h')) { var t = e.target.value.replace(/[<>]/g, '').trim().slice(0, 14); sv(0, function (w) { w.h = t; }); } });
    paint(); return true;
  }
  beat(); // 새로고침 전에 놀고 있었으면 이어서 세요
  G.JMFlagStart = { people: people, view: view, pick: pick, setGroup: setGroup, prog: prog, html: html, act: act, edit: edit, focus: focus, strip: strip, setup: setup, forget: forget, sheet: sheet };
})(window);
