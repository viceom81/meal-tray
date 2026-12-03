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
  function run(b) {
    var d = db(), a = b.action, t = Date.now();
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
    if (!admin(d, b.atk)) return err('auth', '관리자 로그인이 필요해요.');
    if (a === 'msgLogout') { delete d.sess[h(b.atk)]; save(d); return { ok: true }; }
    if (a === 'msgAdminPoll' || a === 'msgAdminList') {
      var ex = t + 30 * 86400000; d.sess[h(b.atk)] = ex; save(d); // 쓸 때마다 열쇠 기간 연장(시험)
      if (a === 'msgAdminPoll' && b.rev && b.rev === d.rev) return { ok: true, same: true, rev: d.rev, expires: ex };
      var us = {}; Object.keys(d.users).forEach(function (k) { var u = d.users[k]; us[u.uid] = { name: u.name, kind: u.kind, made: u.made, last: u.last }; });
      var ms = d.msgs.filter(function (m) { return !m.del; });
      return { ok: true, rev: d.rev, expires: ex, unread: ms.filter(function (m) { return m.dir === 'in' && !m.aRead && !m.arch; }).length, users: us, msgs: ms.map(function (m) { return { id: m.id, uid: m.uid, dir: m.dir, t: m.t, text: m.text, aRead: m.aRead || 0, ack: m.ack || 0, uRead: m.uRead || 0, arch: m.arch ? 1 : 0, re: m.re || '', bc: m.bc ? 1 : 0 }; }), now: t };
    }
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
  global.JMMsgMock = { PIN: PIN, call: function (b) { return new Promise(function (ok) { setTimeout(function () { ok(run(b || {})); }, 30); }); }, reset: function () { localStorage.removeItem(KEY); } };
})(window);
