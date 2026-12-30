/*
 * msgbox-mock.js — 메시지함(예전 건의함) 시험 서버(?mockmsg 또는 ?mocknote 일 때만 불러와요). ?mocknote=old 는 재배포 전 「옛 서버」 흉내(note 동작을 몰라 pin 오류). 진짜 서버(Code.gs)와 같은 동작 이름·권한 규칙을 이 브라우저 안에서 흉내 내요.
 * 자료는 localStorage 'jm-weather.mockmsg.db' 에만 저장(실제 학교 자료와 아무 상관 없음). 시험용 관리자 PIN 은 아래 PIN(공개 값, 진짜 PIN 아님).
 * 같은 브라우저에서 사용자 열쇠를 바꿔 가며(다른 token) 여러 사용자를 시험할 수 있어요.
 */
(function (global) {
  'use strict';
  var KEY = 'jm-weather.mockmsg.db', PIN = '246810';
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }
  function db() { var d = load(); d.users = d.users || {}; d.msgs = d.msgs || []; d.sess = d.sess || {}; d.rev = d.rev || '0'; d.seq = d.seq || 0; return d; }
  function h(s) { var x = 5381; s = 'm' + s; for (var i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(16) + s.length; }
  function bump(d) { d.rev = Date.now() + '.' + (++d.seq); }
  function err(code, message) { return { ok: false, error: code, message: message }; }
  function txt(v, max) { var s = String(v == null ? '' : v).replace(/[<>]/g, '').trim(); if (!s) return null; return s.length > max ? false : s; }
  var rate = {};
  function over(k, cap) { rate[k] = (rate[k] || 0) + 1; return rate[k] > cap; }
  function admin(d, atk) { var e = d.sess[h(String(atk || ''))]; return !!(e && e > Date.now()); }
  function user(d, t) { var u = d.users[h(String(t || ''))]; return u || null; }
  function pub(m) { return { id: m.id, dir: m.dir, t: m.t, text: m.text, ack: m.ack || 0, uRead: m.uRead || 0, bc: m.bc ? 1 : 0, re: m.re || '' }; }
  function rnd() { return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); }
  var OLD = new URLSearchParams(location.search).get('mocknote') === 'old';
  var IMG_OK = /^devnotes\/img\/[A-Za-z0-9][A-Za-z0-9._-]{0,60}\.(jpg|jpeg|png|webp)$/;
  function noteClean(n) { // Code.gs noteClean_ 과 같은 규칙
    n = n || {}; var id = String(n.id == null ? '' : n.id);
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,48}$/.test(id)) return err('id', '노트 번호(id) 모양이 맞지 않아요.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(n.date || ''))) return err('date', '날짜는 2026-12-03 모양이어야 해요.');
    var title = txt(String(n.title == null ? '' : n.title).replace(/\n+/g, ' '), 40); if (!title) return err('empty', '제목을 적어 주세요.');
    var lines = []; (Array.isArray(n.lines) ? n.lines : []).forEach(function (l) { if (String(l == null ? '' : l).trim()) lines.push(txt(l, 120)); });
    if (!lines.length || lines.some(function (l) { return l === false || l === null; })) return err('empty', '본문을 적어 주세요(한 줄 120자까지).');
    if (lines.length > 8) return err('long', '본문은 8줄까지예요.');
    var imgs = Array.isArray(n.images) ? n.images.map(String) : [];
    if (imgs.length > 2 || imgs.some(function (u) { return !IMG_OK.test(u); })) return err('image', '그림 경로가 맞지 않아요(devnotes/img/…, 2장까지).');
    return { ok: true, n: { id: id, date: n.date, title: title, lines: lines, images: imgs, ver: /^\d{8}-\d{1,4}$/.test(String(n.ver || '')) ? n.ver : '' } };
  }
  /* ── 정문소식·통계(폰 관리자 앱, 2026-12-05): Code.gs adminAuth_·adminList·add/update/delete·msgAdminStats 와 같은 규칙. ?mockold 는 새 판 배포 전 「옛 서버」 흉내 ── */
  var OLD2 = new URLSearchParams(location.search).has('mockold');
  function ymdOf(dt) { return dt.getFullYear() + ('0' + (dt.getMonth() + 1)).slice(-2) + ('0' + dt.getDate()).slice(-2); }
  function seedNotices(d) {
    if (d.notices) return; var n = new Date(), D = function (k) { var x = new Date(n.getTime() + k * 86400000); return ymdOf(x); };
    d.notices = [
      { id: 'N-seed1', start: D(0), end: D(0), title: '오늘은 체육 수업이 있어요', student: '오늘은 체육 수업이 있어요. 운동화를 신어요', teacher: '', target: 'student', course: ['전체'], kind: '일일', place: '', dept: '', show: 'Y', by: '시험', at: '' },
      { id: 'N-seed2', start: D(1), end: D(2), title: '현장체험학습', student: '현장체험학습을 가요. 도시락과 물을 챙겨요', teacher: '버스 8:40 출발, 교문 앞 집합', target: 'both', course: ['전체'], kind: '월간', place: '교문 앞', dept: '교육과정부', show: 'Y', by: '시험', at: '' },
      { id: 'N-seed3', start: D(0), end: D(6), title: '교직원 회의', student: '', teacher: '수요일 협의회는 4시에 시작해요', target: 'teacher', course: ['전체'], kind: '주간', place: '', dept: '', show: 'Y', by: '시험', at: '' },
      { id: 'N-seed4', start: D(3), end: D(3), title: '독감 예방 안내', student: '손을 깨끗이 씻어요', teacher: '', target: 'student', course: ['전체'], kind: '월간', place: '', dept: '', show: 'N', by: '시험', at: '' },
      { id: 'N-seed5', start: D(-9), end: D(-8), title: '지난 행사', student: '지난 행사 안내예요', teacher: '', target: 'student', course: ['전체'], kind: '월간', place: '', dept: '', show: 'Y', by: '시험', at: '' }
    ];
  }
  function noticeRow(r) {
    r = r || {}; var s0 = String(r.start || '').replace(/-/g, ''), e0 = String(r.end || r.start || '').replace(/-/g, '');
    if (!/^\d{8}$/.test(s0)) return err('start', '시작일을 날짜로 넣어 주세요(예: 2026-12-03).');
    if (!/^\d{8}$/.test(e0)) return err('end', '종료일을 날짜로 넣어 주세요.');
    if (e0 < s0) return err('end', '종료일이 시작일보다 앞이에요.');
    var tg = /^(student|teacher|both)$/.test(r.target) ? r.target : ''; if (!tg) return err('target', '대상은 학생, 교사, 모두 중 하나예요.');
    function cl(v, max) { var x = String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); if (x.length > max) return false; return x; }
    var title = cl(r.title, 100), st = cl(r.student, 300), te = cl(r.teacher, 300);
    if (title === false || st === false || te === false) return err('text', '글이 너무 길어요(제목 100자·문구 300자까지).');
    if (!title && !st && !te) return err('title', '제목이나 문구를 하나는 적어 주세요.');
    if (!title) title = st || te; if (tg === 'student' && !st) st = title; if (tg === 'teacher' && !te) te = title; if (tg === 'teacher') st = '';
    if (tg === 'both' && !st) return err('student', '대상이 「모두」이면 학생문구를 적어 주세요.');
    return { ok: true, n: { start: s0, end: e0, title: title, student: st, teacher: te, target: tg, course: [String(Array.isArray(r.course) ? r.course[0] : r.course || '전체')], kind: String(r.kind || '월간'), place: cl(r.place, 100) || '', dept: cl(r.dept, 30) || '', show: r.show === 'N' ? 'N' : 'Y' } };
  }
  var MANY = ['초6-1:851:168', '반미설정:700:90', '초4-1:420:60', '초4-2:300:140', '초1-2:260:20', '중1-1:240:33', '고1-1:200:50', '고3-3:180:44', '전공1-1:160:70', '전공2-1:150:12', '초6-15:0:5', '초1-10:90:9', '특이이름:20:2'];
  function manyCls(k) { return MANY.map(function (t) { var a = t.split(':'); return { c: a[0], min: +a[1] * k, v: +a[2] * k, act: 1 }; }).sort(function (x, y) { return y.min - x.min; }); }
  function mockStats(days, date) {
    var n = date ? new Date(date + 'T12:00:00') : new Date(), vis = [], sum = 0, i;
    for (i = days - 1; i >= 0; i--) { var x = new Date(n.getTime() - i * 86400000), v = 6 + ((x.getDate() * 7 + 3) % 13); vis.push({ d: x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2), n: v }); sum += v; }
    var k = days === 1 ? 1 : days === 7 ? 6 : 24;
    var many = /[?&]mockmanycls\b/.test(location.search);
    return { ok: true, v: 1, days: days, date: date || undefined, first: '2026-12-02', from: vis[0].d, today: vis[vis.length - 1].d, visits: { has: true, today: vis[vis.length - 1].n, total: 1284, sum: sum, days: vis },
      cls: many ? manyCls(k) : [{ c: '초6-1', min: 95 * k, v: 4 * k, act: 3 * k }, { c: '초5-2', min: 70 * k, v: 3 * k, act: 2 * k }, { c: '초4-1', min: 52 * k, v: 3 * k, act: 1 * k }, { c: '중2-3', min: 33 * k, v: 2 * k, act: 4 * k }],
      feat: { meal: 31 * k, timetable: 24 * k, calendar: 17 * k, dust: 12 * k, outfit: 9 * k, daily: 6 * k, worksheet: 3 * k }, hasCls: true,
      tot: { min: 250 * k, v: 12 * k, act: 10 * k, dl: 2 * k }, daily: vis.map(function (o) { return { d: o.d, min: o.n * 20, v: o.n }; }),
      gal: { wait: 2, pub: 7, rej: 1, hide: 0, up: days === 1 ? 0 : days === 7 ? 3 : 9 } };
  }
  /* ── 상황판 원격 제어·메일 알림·행사 자료(2026-12-05): Code.gs ctlGet/ctlSet/ctlNotify · evtList/evtSet/evtDelete 와 같은 규칙(시험용) ── */
  var CTL_BREAK = ['recess', 'song', 'studyready', 'breaktodo', 'lunch'], CTL_SOUND = ['master', 'voice', 'volume'];
  function ctlEmpty() { return { reloadNonce: null, hardReload: null, sound: { master: null, voice: null, volume: null }, breakWins: { recess: null, song: null, studyready: null, breaktodo: null, lunch: null } }; }
  function isN(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 1 && v <= 9007199254740991; }
  function isV(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 0 && v <= 100; }
  function ctlPatch(cur, set) {
    if (!set || typeof set !== 'object' || Array.isArray(set) || !Object.keys(set).length) return err('empty', '바꿀 설정이 없어요.');
    var o = JSON.parse(JSON.stringify(cur)), ks = Object.keys(set);
    for (var i = 0; i < ks.length; i++) {
      var k = ks[i], v = set[k];
      if (k === 'reloadNonce' || k === 'hardReload') { if (v !== null && !isN(v)) return err('range', k + ' 값은 숫자(1 이상 정수)나 null 이어야 해요.'); o[k] = v; continue; }
      if (k !== 'sound' && k !== 'breakWins') return err('key', '바꿀 수 없는 설정이에요: ' + k);
      if (!v || typeof v !== 'object' || Array.isArray(v) || !Object.keys(v).length) return err('range', k + ' 는 묶음이어야 해요.');
      var al = k === 'sound' ? CTL_SOUND : CTL_BREAK, sub = Object.keys(v);
      for (var j = 0; j < sub.length; j++) {
        var x = v[sub[j]]; if (al.indexOf(sub[j]) < 0) return err('key', '바꿀 수 없는 설정이에요: ' + k + '.' + sub[j]);
        if (x !== null && (sub[j] === 'volume' ? !isV(x) : typeof x !== 'boolean')) return err('range', k + '.' + sub[j] + ' 값이 범위 밖이에요.');
        o[k][sub[j]] = x;
      }
    }
    return { ok: true, c: o };
  }
  function seedEvt(d) {
    if (d.evts) return; var n = new Date(), D = function (k) { return ymdOf(new Date(n.getTime() + k * 86400000)); };
    d.evts = [
      { id: 'E-seed1', date: D(12), title: '학예회 포스터', type: '포스터', link: 'drive:1AbCdEfGhIjKlMnOpQrStUv', from: D(0), to: D(12), aud: 'both', ref: '학예회', by: '시험', at: '' },
      { id: 'E-seed2', date: D(-3), title: '김장 체험 사진', type: '사진', link: 'drive:1ZyXwVuTsRqPoNmLkJiHgF', from: D(-3), to: D(4), aud: 'student', ref: '김장 체험', by: '시험', at: '' },
      { id: 'E-seed3', date: D(20), title: '교직원 연수 안내', type: '문서', link: 'drive:1QwErTyUiOpAsDfGhJkLzX', from: D(5), to: D(20), aud: 'teacher', ref: '', by: '시험', at: '' }
    ];
  }
  function evtLink(raw) { // Code.gs evtParseLink_ 의 큰 줄기만(시험용)
    var s = String(raw == null ? '' : raw).trim(), m;
    if (!s) return err('link', '링크를 넣어 주세요.');
    if (/\s/.test(s)) return err('link', '링크 안에 띄어쓰기가 있어요. 주소만 붙여 넣어 주세요.');
    if (/^(drive:[\w-]{10,120}|yt:[\w-]{11})$/.test(s)) return { ok: true, canon: s };
    if ((m = /^https:\/\/(?:drive|docs)\.google\.com\/.*?\/d\/([\w-]{10,120})/.exec(s))) return { ok: true, canon: 'drive:' + m[1] };
    if (/\/folders?\//.test(s)) return err('link', '폴더 링크는 쓸 수 없어요. 폴더 안 파일 하나의 공유 링크를 넣어 주세요.');
    if ((m = /^https:\/\/(?:youtu\.be\/|(?:www\.)?youtube\.com\/watch\?v=)([\w-]{11})/.exec(s))) return { ok: true, canon: 'yt:' + m[1] };
    if (/^https:\/\/[^?#]+\.(png|jpe?g|gif|webp)$/i.test(s)) return { ok: true, canon: s };
    if (/[?&](token|key|sig|signature|auth)=/i.test(s)) return err('link', '이 주소 뒤쪽에 열쇠(토큰·키) 같은 값이 들어 있어 받지 않아요.');
    return err('link', '그림 파일 주소(.png, .jpg …)나 드라이브·유튜브 링크만 쓸 수 있어요.');
  }
  function evtRow(r) {
    r = r || {}; var dt = String(r.date || '').replace(/-/g, ''); if (!/^\d{8}$/.test(dt)) return err('date', '행사 날짜를 날짜로 넣어 주세요(예: 2026-12-04).');
    var lk = evtLink(r.link); if (!lk.ok) return lk;
    if (['포스터', '사진', '영상', '문서'].indexOf(r.type) < 0) return err('type', '종류는 포스터·사진·영상·문서 중 하나예요.');
    if (!/^(student|teacher|both)$/.test(r.aud)) return err('aud', '대상은 학생, 교사, 모두 중 하나예요.');
    var fr = String(r.from || '').replace(/-/g, '') || dt, to = String(r.to || '').replace(/-/g, '') || dt; if (to < fr) return err('to', '보이는 기간의 끝이 시작보다 앞이에요.');
    var title = String(r.title || '').trim().slice(0, 100), ref = String(r.ref || '').trim().slice(0, 100); if (!title && !ref) return err('title', '제목이나 행사 이름을 하나는 적어 주세요.');
    return { ok: true, e: { date: dt, title: title, type: r.type, link: lk.canon, from: fr, to: to, aud: r.aud, ref: ref } };
  }
  var MOCK_NTF = { sent: 0 };
  function run(b) {
    var d = db(), a = b.action, t = Date.now();
    if (OLD2 && /^ctl/.test(String(a)) && b.atk) return err('action', 'action 은 add, addMany, batchAdd, update, delete, evtSet, evtDelete, adminList 중 하나예요.'); // 옛 서버: ctl 동작을 몰라요
    if (a === 'ctlGet') {
      d.ctl = d.ctl || { rev: 0, at: 0, c: ctlEmpty() };
      if (b.rev != null && b.rev !== '' && String(b.rev) === String(d.ctl.rev)) return { ok: true, same: true };
      return { ok: true, rev: d.ctl.rev, at: d.ctl.at, c: d.ctl.c };
    }
    if (a === 'ctlSet' || a === 'ctlNotify') {
      if (!admin(d, b.atk)) return err('auth', '관리자 로그인이 필요해요.');
      if (a === 'ctlSet') {
        d.ctl = d.ctl || { rev: 0, at: 0, c: ctlEmpty() };
        var pr = ctlPatch(d.ctl.c, b.set); if (!pr.ok) return pr;
        d.ctl = { rev: d.ctl.rev + 1, at: t, c: pr.c }; d.ctlLog = (d.ctlLog || []).concat([{ rev: d.ctl.rev, t: t, set: b.set }]).slice(-50); save(d);
        return { ok: true, rev: d.ctl.rev, at: t, c: d.ctl.c, by: String(b.by || '관리자 앱').slice(0, 20) + ' #mock00' };
      }
      d.ntf = d.ntf || { on: true, sentAt: 0, today: 0 };
      if (b.op === 'set') { if (typeof b.on !== 'boolean') return err('range', 'on 은 참/거짓이어야 해요.'); d.ntf.on = b.on; save(d); }
      else if (b.op === 'test') { if (d.ntf.today >= 50) return err('limit', '오늘은 메일을 너무 많이 보냈어요(하루 50통).'); d.ntf.today++; MOCK_NTF.sent++; save(d); }
      else if (b.op && b.op !== 'get') return err('op', '모르는 동작이에요.');
      return { ok: true, on: d.ntf.on, to: 'vi***@example.com', hasTo: true, own: true, pending: { gal: 0, msg: 0 }, today: d.ntf.today, cap: 50, gapMin: 10, sentAt: d.ntf.sentAt, err: '', tested: b.op === 'test' ? 'vi***@example.com' : '' };
    }
    if (a === 'evtList' || a === 'evtSet' || a === 'evtDelete') {
      if (b.atk ? (OLD2 || !admin(d, b.atk)) : String(b.pin || '') !== PIN) return b.atk && !OLD2 ? err('auth', '관리자 로그인이 필요해요.') : err('pin', '관리자 비밀번호가 맞지 않아요.');
      seedEvt(d);
      if (a === 'evtList') return { ok: true, kind: 'evt', mode: 'admin', today: ymdOf(new Date()), count: d.evts.length, items: d.evts.map(function (o) { return Object.assign({}, o); }).sort(function (x, y) { return x.date < y.date ? -1 : 1; }), types: ['포스터', '사진', '영상', '문서'] };
      if (a === 'evtDelete') { var n0 = d.evts.length; d.evts = d.evts.filter(function (o) { return o.id !== b.id; }); if (n0 === d.evts.length) return err('id', '그 행사 자료를 찾지 못했어요.'); save(d); return { ok: true, deleted: b.id }; }
      var er = evtRow(b.row); if (!er.ok) return er;
      if (b.row.id) { var ex3 = null; d.evts.forEach(function (o) { if (o.id === b.row.id) ex3 = o; }); if (!ex3) return err('id', '그 행사 자료를 찾지 못했어요(이미 지워졌을 수 있어요).'); Object.assign(ex3, er.e); save(d); return { ok: true, saved: [ex3.id] }; }
      er.e.id = 'E' + t.toString(36); er.e.by = String(b.by || '관리자 화면').slice(0, 30); er.e.at = ''; d.evts.push(er.e); save(d); return { ok: true, saved: [er.e.id] };
    }
    if (/^note/.test(String(a))) {
      if (OLD) return err('pin', '관리자 비밀번호가 맞지 않아요.'); // 재배포 전 서버: note 동작을 몰라 PIN 확인에서 막혀요
      d.notes = d.notes || []; d.nrev = d.nrev || '0';
      if (a === 'noteList') {
        if (b.rev && b.rev === d.nrev) return { ok: true, same: true, rev: d.nrev };
        return { ok: true, rev: d.nrev, notes: d.notes.slice().sort(function (x, y) { return y.t - x.t; }).slice(0, 40) };
      }
      if (a === 'noteSend') {
        if (!admin(d, b.atk)) return err('auth', '관리자 로그인이 필요해요.');
        var c = noteClean(b.note); if (!c.ok) return c;
        if (d.notes.some(function (x) { return x.id === c.n.id; })) return { ok: true, dup: true, id: c.n.id, rev: d.nrev };
        c.n.t = t; d.notes.push(c.n); d.nrev = t + '.' + (++d.seq); save(d);
        return { ok: true, id: c.n.id, rev: d.nrev };
      }
      return err('action', '모르는 동작이에요.');
    }
    if (a === 'msgHello') {
      if (!/^[A-Za-z0-9]{24,64}$/.test(b.token || '')) return err('token', '열쇠 모양이 맞지 않아요.');
      var nm = txt(b.name, 20); if (!nm) return err('name', '이름(또는 반)을 적어 주세요.');
      var k = h(b.token), u = d.users[k] || { uid: k.slice(0, 12), made: t };
      u.name = nm; u.kind = b.kind === 'class' ? 'class' : 'staff'; u.last = t; d.users[k] = u; bump(d); save(d);
      return { ok: true, name: u.name, kind: u.kind, rev: d.rev };
    }
    if (a === 'msgSend') {
      var u1 = user(d, b.token); if (!u1) return err('nouser', '먼저 이름(또는 반)을 정해 주세요.');
      var tx = txt(b.text, 500); if (tx === null) return err('empty', '글을 적어 주세요.'); if (tx === false) return err('long', '글이 너무 길어요(500자까지).');
      if (over('h' + u1.uid, 6)) return err('rate', '한 시간에 6번까지 보낼 수 있어요. 조금 뒤에 다시 보내 주세요.');
      d.msgs.push({ id: 'M' + t.toString(36) + (++d.seq), uid: u1.uid, dir: 'in', t: t, text: tx }); u1.last = t; bump(d); save(d);
      return { ok: true, id: d.msgs[d.msgs.length - 1].id, rev: d.rev };
    }
    if (a === 'msgMine') {
      if (b.rev && b.rev === d.rev) return { ok: true, same: true, rev: d.rev };
      var u2 = user(d, b.token); if (!u2) return { ok: true, rev: d.rev, registered: false, msgs: [] };
      return { ok: true, rev: d.rev, registered: true, name: u2.name, kind: u2.kind, msgs: d.msgs.filter(function (m) { return !m.del && (m.uid === u2.uid || (m.bc && m.t >= u2.made - 60000)); }).map(pub) };
    }
    if (a === 'msgRead') {
      var u3 = user(d, b.token), n = 0; if (u3) d.msgs.forEach(function (m) { if (m.uid === u3.uid && m.dir === 'out' && !m.uRead) { m.uRead = t; n++; } });
      if (n) { bump(d); save(d); } return { ok: true, n: n };
    }
    if (a === 'msgLogin') {
      if (String(b.pin || '') !== PIN) return err('pin', '비밀번호가 맞지 않아요.');
      var atk = rnd(); d.sess[h(atk)] = t + 30 * 86400000; save(d); return { ok: true, atk: atk, expires: t + 30 * 86400000, days: 30, rev: d.rev };
    }
    if (a === 'adminList' || a === 'add' || a === 'update' || a === 'delete') { // 정문소식(atk 또는 PIN)
      if (b.atk ? (OLD2 || !admin(d, b.atk)) : String(b.pin || '') !== PIN) return b.atk && !OLD2 ? err('auth', '관리자 로그인이 필요해요.') : err('pin', '관리자 비밀번호가 맞지 않아요.');
      seedNotices(d);
      if (a === 'adminList') return { ok: true, mode: 'admin', count: d.notices.length, items: d.notices.map(function (o) { return Object.assign({}, o); }), courses: ['전체', '초등', '초저', '중학', '고등', '전공'], kinds: ['월간', '주간', '일일', '공휴일'], max: { title: 100, text: 300 } };
      if (a === 'delete') { var bi = d.notices.length; d.notices = d.notices.filter(function (o) { return o.id !== b.id; }); if (d.notices.length === bi) return err('id', '그 안내를 찾지 못했어요.'); save(d); return { ok: true, deleted: b.id }; }
      var nr = noticeRow(b.row); if (!nr.ok) return nr;
      if (a === 'add') { nr.n.id = 'N' + t.toString(36); nr.n.by = String(b.by || '관리자 화면').slice(0, 30); nr.n.at = ''; d.notices.push(nr.n); save(d); return { ok: true, saved: [nr.n.id] }; }
      var ex2 = null; d.notices.forEach(function (o) { if (b.row && o.id === b.row.id) ex2 = o; }); if (!ex2) return err('id', '그 안내를 찾지 못했어요(이미 지워졌을 수 있어요).');
      Object.assign(ex2, nr.n); save(d); return { ok: true, saved: [ex2.id] };
    }
    if (a === 'msgFeedback') { // 앱 의견(2026-12-07): Code.gs msgFeedback_ 의 큰 줄기(시험용) · ?mocknote=old 는 재배포 전 서버처럼 모르는 동작
      if (OLD) return err('action', '모르는 동작이에요.');
      if (String(b.website || '').trim()) return { ok: true, id: '' };
      var ftx = txt(b.message, 1000); if (ftx === null) return err('empty', '글을 적어 주세요.'); if (ftx === false) return err('long', '글이 너무 길어요(1000자까지).');
      var fapp = txt(b.app, 30); if (!fapp) return err('app', '어느 앱에서 보낸 의견인지 몰라요.');
      d.fb = d.fb || []; var fid = 'F' + t.toString(36) + (++d.seq);
      d.fb.push({ id: fid, t: t, app: fapp, kind: /^(bug|wish|praise|etc)$/.test(b.kind) ? b.kind : 'etc', title: txt(b.title, 60) || '', text: ftx, contact: txt(b.contact, 60) || '', page: String(b.page || '').split(/[?#]/)[0].slice(0, 200), ua: String(b.ua || '').slice(0, 200), ts: +b.ts || 0, dev: h(String(b.dev || 'old')).slice(0, 10), read: 0 });
      bump(d); save(d); return { ok: true, id: fid };
    }
    if (!admin(d, b.atk)) return err('auth', '관리자 로그인이 필요해요.');
    if (a === 'msgAdminFbAct') {
      if (OLD) return err('action', '모르는 동작이에요.');
      var fw = {}; (b.ids || []).forEach(function (i) { fw[i] = 1; }); var fc = 0;
      if (['read', 'unread', 'delete'].indexOf(b.op) < 0) return err('op', '모르는 동작이에요.');
      (d.fb || []).forEach(function (f) { if (!fw[f.id] || f.del) return; if (b.op === 'read' && !f.read) { f.read = t; fc++; } else if (b.op === 'unread' && f.read) { f.read = 0; fc++; } else if (b.op === 'delete') { f.del = 1; fc++; } });
      if (fc) { bump(d); save(d); } return { ok: true, n: fc, rev: d.rev };
    }
    if (a === 'msgLogout') { delete d.sess[h(b.atk)]; save(d); return { ok: true }; }
    if (a === 'msgAdminPoll' || a === 'msgAdminList') {
      var ex = t + 30 * 86400000; d.sess[h(b.atk)] = ex; save(d); // 쓸 때마다 열쇠 기간 연장(시험)
      if (a === 'msgAdminPoll' && b.rev && b.rev === d.rev) return { ok: true, same: true, rev: d.rev, expires: ex };
      var us = {}; Object.keys(d.users).forEach(function (k) { var u = d.users[k]; us[u.uid] = { name: u.name, kind: u.kind, made: u.made, last: u.last }; });
      var ms = d.msgs.filter(function (m) { return !m.del; });
      var fbx = OLD ? null : (d.fb || []).filter(function (f) { return !f.del; }).map(function (f) { return { id: f.id, t: f.t, app: f.app, kind: f.kind, title: f.title, text: f.text, contact: f.contact, page: f.page, ua: f.ua, ts: f.ts, dev: f.dev, read: f.read || 0 }; });
      var fbo = fbx ? { fb: fbx, fbUnread: fbx.filter(function (f) { return !f.read; }).length } : {};
      return Object.assign(fbo, { ok: true, rev: d.rev, expires: ex, unread: ms.filter(function (m) { return m.dir === 'in' && !m.aRead && !m.arch; }).length, users: us, msgs: ms.map(function (m) { return { id: m.id, uid: m.uid, dir: m.dir, t: m.t, text: m.text, aRead: m.aRead || 0, ack: m.ack || 0, uRead: m.uRead || 0, arch: m.arch ? 1 : 0, re: m.re || '', bc: m.bc ? 1 : 0 }; }), now: t });
    }
    if (a === 'msgAdminStats') { if (OLD2) return err('action', '모르는 동작이에요.'); return mockStats(b.date ? 1 : +b.days >= 30 ? 30 : +b.days >= 7 ? 7 : 1, b.date); }
    if (a === 'msgAdminAct') {
      var want = {}; (b.ids || []).forEach(function (i) { want[i] = 1; }); var c = 0;
      d.msgs.forEach(function (m) {
        if (!want[m.id] || m.del) return; var op = b.op;
        if (op === 'read' && m.dir === 'in' && !m.aRead) { m.aRead = t; c++; } else if (op === 'unread' && m.dir === 'in') { m.aRead = 0; c++; }
        else if (op === 'ack' && m.dir === 'in') { m.aRead = m.aRead || t; if (!m.ack) { m.ack = t; c++; } }
        else if (op === 'archive') { m.arch = 1; c++; } else if (op === 'unarchive') { m.arch = 0; c++; } else if (op === 'delete') { m.del = 1; c++; }
      });
      if (c) { bump(d); save(d); } return { ok: true, n: c, rev: d.rev };
    }
    if (a === 'msgAdminSend') {
      var tx2 = txt(b.text, 1000); if (!tx2) return err('empty', '글을 적어 주세요.');
      var bc = b.to === '*', uu = null; Object.keys(d.users).forEach(function (k) { if (d.users[k].uid === b.to) uu = d.users[k]; });
      if (!bc && !uu) return err('to', '받는 사람을 찾지 못했어요.');
      var m2 = { id: 'M' + t.toString(36) + (++d.seq), uid: bc ? '*' : b.to, dir: 'out', t: t, text: tx2, bc: bc, re: b.re || '' };
      d.msgs.push(m2); d.msgs.forEach(function (m) { if (m.id === b.re && m.dir === 'in' && !m.aRead) m.aRead = t; }); bump(d); save(d);
      return { ok: true, id: m2.id, rev: d.rev };
    }
    return err('action', '모르는 동작이에요.');
  }
  global.JMMsgMock = { PIN: PIN, ntf: MOCK_NTF, ctlSet: function (set) { var d = db(); d.ctl = d.ctl || { rev: 0, at: 0, c: ctlEmpty() }; var pr = ctlPatch(d.ctl.c, set); if (!pr.ok) return pr; d.ctl = { rev: d.ctl.rev + 1, at: Date.now(), c: pr.c }; save(d); return { ok: true, rev: d.ctl.rev, c: d.ctl.c }; }, call: function (b) { return new Promise(function (ok) { setTimeout(function () { ok(run(b || {})); }, 30); }); }, reset: function () { localStorage.removeItem(KEY); } };
})(window);
