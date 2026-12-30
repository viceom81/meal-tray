/*
 * mock.js — 통합 관리 허브 시험 서버(주소 ?mock 일 때만 불러와요): window.JMHubMock
 * 진짜 서버(Code.gs 「통합 관리 허브」 절 · msgLogin · msgAdminList · msgAdminStats …)와 같은 동작 이름·권한 규칙을 이 브라우저 안에서 흉내 내요.
 * 자료는 localStorage 'jm-hub.mock.db' 에만(시험용 가짜 자료, 실제 학교 자료와 상관 없음). 시험용 PIN 은 아래 PIN(공개 값, 진짜 PIN 아님).
 * ?mock=old → 「Apps Script 새 버전 배포 전」 서버 흉내: hub… 동작을 몰라 {error:'action'}.
 */
(function (g) {
  'use strict';
  var KEY = 'jm-hub.mock.db', PIN = '246810', C = g.JMHubCore;
  var OLD = new URLSearchParams(location.search).get('mock') === 'old';
  var PUBLIC = ['features', 'bell', 'offDays', 'notice'];
  function now() { return Date.now(); }
  function err(code, message) { return { ok: false, error: code, message: message }; }
  function iso0(t) { return new Date(t + 9 * 3600000).toISOString().slice(0, 10); }
  function rnd() { var s = ''; while (s.length < 48) s += Math.random().toString(36).slice(2); return s.slice(0, 48); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }
  function seed() {
    var t = now(), M = 60000;
    return {
      sess: {}, rev: 1, set: { baebong: { features: { msgbox: true, remote: true }, notice: { text: '12월 24일은 겨울방학식이에요', until: '2026-12-24' }, stable: { ver: '20261207-172', note: '배봉 시범판(1단계)' } } },
      pub: { baebong: { srev: 2, at: t - 50 * M } }, ctl: { jeongmun: { rev: 3, at: t - 3 * 3600000 }, baebong: { rev: 1, at: t - 90 * M } },
      seen: { jeongmun: { last: t - 2 * M, n1h: 7, n24: 11 }, baebong: { last: t - 9 * M, n1h: 1, n24: 2 } },
      users: { u1: { name: '초6-1', kind: 'class', school: 'jeongmun' }, u2: { name: '교과 음악', kind: 'staff', school: 'jeongmun' }, u3: { name: '배봉 특수학급', kind: 'class', school: 'baebong' } },
      msgs: [
        { id: 'M1', uid: 'u1', dir: 'in', t: t - 26 * M, text: '오늘 급식 사진이 안 나와요.', aRead: 0, school: 'jeongmun' },
        { id: 'M2', uid: 'u2', dir: 'in', t: t - 5 * 3600000, text: '음악실 상황판 소리가 너무 커요.', aRead: t - 4 * 3600000, school: 'jeongmun' },
        { id: 'M3', uid: 'u3', dir: 'in', t: t - 12 * M, text: '시정표 4교시 시작이 11시 30분이 맞아요.', aRead: 0, school: 'baebong' },
        { id: 'M4', uid: '*', dir: 'out', t: t - 2 * 86400000, text: '상황판이 새 판으로 바뀌었어요.', bc: 1, school: 'jeongmun' }
      ],
      fb: [
        { id: 'F1', t: t - 40 * M, app: '상황판', kind: 'wish', title: '', text: '하교 시간 음성이 조금 더 천천히 나오면 좋겠어요.', contact: '', page: 'https://viceom81.github.io/meal-tray/weather/', read: 0, school: 'baebong' },
        { id: 'F2', t: t - 3 * 86400000, app: '글자 짝꿍', kind: 'praise', title: '', text: '아이들이 정말 좋아해요!', contact: '', page: 'https://viceom81.github.io/meal-tray/hangul/', read: t - 2 * 86400000, school: 'jeongmun' }
      ]
    };
  }
  function db() { var d = load(); if (!d || !d.set) { d = seed(); save(d); } return d; }
  function admin(d, atk) { var e = d.sess[String(atk || '')]; return !!(e && e > now()); }
  function cleanKey(k, v) { // Code.gs hubClean_ 을 짧게(화면 검사기 재사용)
    if (v === null) return { v: null };
    if (k === 'features') { var f = {}; Object.keys(v || {}).forEach(function (x) { if (typeof v[x] === 'boolean') f[x] = v[x]; }); return { v: Object.keys(f).length ? f : null }; }
    if (k === 'bell') { var e = C.checkBell(v); return e.length ? { e: e[0] } : { v: C.cleanBell(v) }; }
    if (k === 'offDays') { var e2 = C.checkOffDays(v); return e2.length ? { e: e2[0] } : { v: C.cleanOffDays(v) }; }
    if (k === 'notice') { var e3 = C.checkNotice(v); return e3.length ? { e: e3[0] } : { v: { text: C.line(v.text, 120), until: v.until || '' } }; }
    if (k === 'stable') return /^(\d{8}-\d{1,4})?$/.test(String(v.ver || '')) ? { v: { ver: String(v.ver || ''), note: C.line(v.note, 200) } } : { e: '배포 번호는 20261207-171 모양이에요.' };
    if (k === 'memo') return { v: C.line(v, 300) || null };
    return { e: '바꿀 수 없는 설정이에요: ' + k };
  }
  function one(d, sc) {
    var set = d.set[sc] || {}, pub = d.pub[sc] || { srev: 0, at: 0 }, ctl = d.ctl[sc] || { rev: 0, at: 0 };
    return { ok: true, v: 1, school: sc, srev: pub.srev, at: pub.at, set: JSON.parse(JSON.stringify(set)), upd: {}, ctl: { rev: ctl.rev, at: ctl.at, c: ctl.c || null }, seen: d.seen[sc] || { last: 0, n1h: 0, n24: 0 }, now: now() };
  }
  function bumpPub(d, sc) { var p = d.pub[sc] || { srev: 0 }; d.pub[sc] = { srev: p.srev + 1, at: now() }; }
  function write(d, sc, clean) {
    var s = d.set[sc] || (d.set[sc] = {}), pubCh = false;
    Object.keys(clean).forEach(function (k) { if (clean[k] === null) delete s[k]; else s[k] = clean[k]; if (PUBLIC.indexOf(k) >= 0) pubCh = true; });
    if (pubCh) bumpPub(d, sc);
  }
  function call(b) {
    var d = db(), a = String(b.action || '');
    return new Promise(function (ok) { setTimeout(function () { ok(route(d, a, b)); save(d); }, 120); });
  }
  function route(d, a, b) {
    if (a === 'msgLogin') { if (String(b.pin) !== PIN) return err('pin', '비밀번호가 맞지 않아요.'); var k = rnd(); d.sess[k] = now() + 30 * 86400000; return { ok: true, atk: k, expires: d.sess[k], days: 30 }; }
    if (a === 'msgLogout') { delete d.sess[String(b.atk)]; return { ok: true }; }
    if (a === 'ctlGet') { var c0 = d.ctl.jeongmun || { rev: 0, at: 0 }; return { ok: true, rev: c0.rev, at: c0.at, c: c0.c || { reloadNonce: null, hardReload: null, sound: { master: null, voice: null, volume: null }, breakWins: {} } }; }
    if (a === 'msgFeedback') { d.fb.push({ id: 'F' + now() + d.fb.length, t: now(), app: String(b.app), kind: 'etc', title: String(b.title || ''), text: String(b.message).replace(/&/g, '＆'), read: 0, dev: String(b.dev || ''), school: b.school || 'jeongmun' }); d.rev++; return { ok: true, id: 'F' }; }
    if (!admin(d, b.atk)) return err('auth', '관리자 로그인이 필요해요.');
    var only = b.school || '';
    if (a === 'msgAdminList' || a === 'msgAdminPoll') {
      var ms = d.msgs.filter(function (m) { return !only || m.school === only; }), fb = d.fb.filter(function (f) { return !f.del && (!only || f.school === only); });
      if (OLD) { ms.forEach(function (m) { delete m.school; }); }
      return { ok: true, rev: String(d.rev), unread: ms.filter(function (m) { return m.dir === 'in' && !m.aRead; }).length, users: d.users, msgs: ms, fb: fb, fbUnread: fb.filter(function (f) { return !f.read; }).length, now: now() };
    }
    if (a === 'msgAdminAct') { d.msgs.forEach(function (m) { if ((b.ids || []).indexOf(m.id) >= 0 && b.op === 'read') m.aRead = now(); }); d.rev++; return { ok: true, n: 1 }; }
    if (a === 'msgAdminFbAct') { d.fb.forEach(function (f) { if ((b.ids || []).indexOf(f.id) >= 0) { if (b.op === 'read') f.read = now(); if (b.op === 'delete') f.del = 1; } }); d.rev++; return { ok: true, n: 1 }; }
    if (a === 'msgAdminSend') {
      var to = String(b.to || ''), text = C.line(b.text, 1000); if (!text) return err('empty', '글을 적어 주세요.');
      var sc = to === '*' ? (b.school || 'jeongmun') : ((d.users[to] || {}).school || 'jeongmun');
      if (to !== '*' && !d.users[to]) return err('to', '받는 사람을 찾지 못했어요.');
      d.msgs.push({ id: 'M' + now(), uid: to, dir: 'out', t: now(), text: text, bc: to === '*' ? 1 : 0, re: b.re || '', school: sc });
      if (b.re) d.msgs.forEach(function (m) { if (m.id === b.re) m.aRead = now(); });
      d.rev++; return { ok: true, id: 'M' + now() };
    }
    if (a === 'msgAdminStats') {
      var days = +b.days >= 30 ? 30 : +b.days >= 7 ? 7 : 1, dl = [];
      for (var i = days - 1; i >= 0; i--) { var dt = new Date(now() - i * 86400000); dl.push({ d: dt.toISOString().slice(0, 10), min: 180 + ((i * 37) % 90), v: 9 + (i % 4) }); }
      if (b.date) dl = [{ d: b.date, min: 150, v: 8 }];
      return { ok: true, v: 1, days: b.date ? 1 : days, date: b.date, first: '2026-12-02', visits: { has: true, today: 12, total: 4321, sum: b.date ? 8 : 12 * days, days: dl.map(function (x) { return { d: x.d, n: x.v }; }) },
        cls: [{ c: '초6-1', min: 410, v: 3, act: 22 }, { c: '중1-2', min: 260, v: 2, act: 9 }, { c: '고2-1', min: 120, v: 1, act: 4 }, { c: '초3-1', min: 95, v: 2, act: 6 }],
        feat: { detail: 40, outfit: 22, thermo: 15, hangul: 31 }, tot: { min: 885, v: 8, act: 41, dl: 3 }, hasCls: true, daily: dl, gal: { wait: 1, pub: 12, rej: 0, hide: 1, up: 2 } };
    }
    if (a === 'hubVisits' && !OLD) { // 연습용 숫자(진짜 자료 아님)
      var back = b.date ? Math.round((Date.parse(iso0(now())) - Date.parse(b.date)) / 86400000) : 0, vd = b.date ? 1 : +b.days >= 30 ? 30 : +b.days >= 7 ? 7 : 1, K = 9 * 3600000, iso = function (t) { return new Date(t + K).toISOString().slice(0, 10); }, z = function (n) { var r = []; while (r.length < n) r.push(0); return r; };
      var mk = function (id, base, cls, old) {
        var o = { id: id, since: old ? '2026-12-02' : iso(now() - 12 * 86400000), last: now(), tot: { v: 0, n: Math.ceil(base / 3), min: 0, act: 0 }, daily: [], h: z(24), hm: z(24), wd: z(7), cls: [], feat: {} };
        for (var i = back + vd - 1; i >= back; i--) { var t = now() - i * 86400000, w = new Date(t + K).getUTCDay(), v = w === 0 || w === 6 || (!old && i > 12) ? 0 : base + (i * 5 + w * 3) % 6; if (v) o.daily.push({ d: iso(t), v: v, n: Math.ceil(v / 3) }); o.tot.v += v; o.wd[w] += v; }
        [0, 5, 3, 2, 2, 3, 2, 1].forEach(function (x, k) { (old ? o.hm : o.h)[8 + k] = Math.round(o.tot.v * x / 18 * (old ? 9 : 1)); });
        o.tot.min = o.tot.v * 34; o.tot.act = Math.round(o.tot.v / 3);
        cls.forEach(function (c, k) { var s = cls.length * (cls.length + 1) / 2, cv = Math.round(o.tot.v * (cls.length - k) / s); o.cls.push({ c: c, v: cv, min: cv * 30, act: 1, n: 1 }); });
        [['meal', 9], ['timetable', 7], ['calendar', 6], ['detail', 5], ['dust', 3], ['worksheet', 2]].forEach(function (f) { o.feat[f[0]] = Math.round(o.tot.v * f[1] / 12); });
        if (old) o.old = true; return o;
      };
      var ln = Object.keys(d.set).filter(function (k) { return /^s[a-z]\d{9}$/.test(k); });
      return { ok: true, v: 1, days: vd, date: b.date, today: iso(now()), from: b.date || iso(now() - (vd - 1) * 86400000), now: now(), schools: [mk('jeongmun', 38, ['초6-1', '초3-1', '중1-2', '고2-1', '초6-2', '전공1-1'], true), mk('baebong', 7, [])].concat(ln.map(function (id, k) { return mk(id, 4 + k * 3, []); })) };
    }
    if (a === 'galleryList') return { ok: true, rev: '1', wait: [{ id: 'g-20261229-901', title: '연습 작품: 색깔 찾기', name: '연습 선생님', at: '2026-12-29T09:00:00', status: '대기' }], done: [{ id: 'g-20261228-901', title: '연습 작품: 숫자 세기', name: '연습 선생님', at: '2026-12-28T09:00:00', byAt: '2026-12-28T10:00:00', status: '게시' }], gh: { token: true } };
    if (/^hub/.test(a) && OLD) return err('action', 'action 은 add, addMany, batchAdd, update, delete, evtSet, evtDelete, adminList, evtList 중 하나예요.');
    if (a === 'hubList') {
      var ids = ['jeongmun']; (b.schools || []).concat(Object.keys(d.set)).forEach(function (s) { if (C.SCHOOL_RE.test(s) && ids.indexOf(s) < 0) ids.push(s); });
      return { ok: true, v: 1, now: now(), schools: ids.map(function (sc) {
        var o = one(d, sc), mm = { total: 0, unread: 0 }, ff = { total: 0, unread: 0 };
        d.msgs.forEach(function (m) { if (m.school === sc && m.dir === 'in') { mm.total++; if (!m.aRead) mm.unread++; } });
        d.fb.forEach(function (f) { if (f.school === sc && !f.del) { ff.total++; if (!f.read) ff.unread++; } });
        return { id: sc, srev: o.srev, at: o.at, keys: Object.keys(o.set), notice: o.set.notice || null, stable: o.set.stable || null, memo: o.set.memo || '', seen: o.seen, ctl: { rev: o.ctl.rev, at: o.ctl.at }, msg: mm, fb: ff };
      }) };
    }
    if (a === 'hubGet') { if (!C.SCHOOL_RE.test(String(b.school))) return err('school', '학교 표시가 맞지 않아요.'); return one(d, b.school); }
    if (a === 'hubSet') {
      if (!C.SCHOOL_RE.test(String(b.school))) return err('school', '학교 표시가 맞지 않아요.');
      var keys = Object.keys(b.set || {}), clean = {};
      if (!keys.length) return err('empty', '바꿀 설정이 없어요.');
      for (var j = 0; j < keys.length; j++) { var r = cleanKey(keys[j], b.set[keys[j]]); if (r.e) return err('range', r.e); clean[keys[j]] = r.v; }
      write(d, b.school, clean); return one(d, b.school);
    }
    if (a === 'hubSend') {
      var list = (b.schools || []).filter(function (s) { return C.SCHOOL_RE.test(s); });
      if (!list.length) return err('school', '받을 학교를 골라 주세요.');
      var hasN = Object.prototype.hasOwnProperty.call(b, 'notice'), nn = null;
      if (hasN && b.notice) { var e4 = C.checkNotice(b.notice); if (e4.length) return err('empty', e4[0]); nn = { text: C.line(b.notice.text, 120), until: b.notice.until || '' }; }
      if (!b.ctl && !hasN && !b.msg) return err('empty', '보낼 것이 없어요.');
      var sent = list.map(function (sc) {
        var r2 = { school: sc };
        if (b.ctl) { var c = d.ctl[sc] || { rev: 0 }; d.ctl[sc] = { rev: c.rev + 1, at: now(), c: b.ctl }; r2.rev = c.rev + 1; }
        if (hasN) { write(d, sc, { notice: nn }); r2.srev = d.pub[sc].srev; }
        if (b.msg) { d.msgs.push({ id: 'M' + now() + sc, uid: '*', dir: 'out', t: now(), text: C.line(b.msg, 1000), bc: 1, school: sc }); r2.msgId = 'M' + now(); }
        return r2;
      });
      d.rev++; return { ok: true, v: 1, sent: sent, by: (b.by || '통합 관리') + ' #mock', now: now() };
    }
    return err('action', '모르는 동작이에요.');
  }
  g.JMHubMock = { call: call, PIN: PIN, reset: function () { localStorage.removeItem(KEY); } };
})(window);
