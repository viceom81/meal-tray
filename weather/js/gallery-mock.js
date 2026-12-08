/*
 * gallery-mock.js — 「에이랩」 갤러리 시험용 가짜 서버(?mockgallery). 서버·저장소 없이 이 브라우저 안에서만 움직여요.
 *   · 목록(index.json 모양) · 프로그램 파일(.html.txt 대신 글자 그대로) · 올리기(galleryUpload 흉내) · 비공개 목록
 *   · 비밀번호 없이 이름만 적으면 돼요. 이름이 「오류」로 시작하면 서버 오류, 「끊김」이면 연결 끊김을 흉내내요.
 *   · ?mockgallery=empty 목록이 비어 있음 · =slow 느린 서버 · =down 연결 안 됨(목록을 못 받음) · =oldserver 링크를 모르는 옛 서버 흉내(링크 올리기 호환 길 시험)
 * 올린 것은 이 탭 안에서만 「승인 기다림」으로 기록돼요(목록에는 나오지 않아요).
 */
(function (global) {
  'use strict';
  var MODE = (new URLSearchParams(location.search).get('mockgallery') || '').toLowerCase();
  var DAY = 86400000;
  function ymd(off) { var d = new Date(Date.now() - off * DAY); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  // 시험 프로그램 본문(자체 제작, 저작권 없음). 일부는 격리 시험용: 부모 접근·저장소·바깥 연결을 시도해 막히는지 화면에 보여 줘요.
  var DEMO_MEAL = '<!doctype html><html lang="ko"><meta charset="utf-8"><body style="margin:0;font-family:sans-serif;background:#FFF8E8;text-align:center"><h1 style="font-size:46px;margin:30px 0 10px">식판에 담아요</h1><div style="display:flex;justify-content:center;gap:20px;margin:20px"><div id="tray" style="width:520px;height:300px;background:#BFC8CC;border-radius:30px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px;padding:18px"><div style="background:#fff;border-radius:50%"></div><div style="background:#fff;border-radius:20px"></div><div style="background:#fff;border-radius:20px"></div><div id="tgt" style="background:#fff;grid-column:span 3;border-radius:20px;font-size:60px;line-height:110px"></div></div></div><div style="font-size:70px"><span class="f">🍚</span> <span class="f">🍲</span> <span class="f">🥬</span> <span class="f">🐟</span></div><button id="ok" style="font-size:36px;padding:14px 40px;border-radius:20px;border:4px solid #2E7D32;background:#E8F7EA">다 했어요</button><script>document.querySelectorAll(".f").forEach(function(e){e.style.cursor="pointer";e.onclick=function(){document.getElementById("tgt").textContent+=e.textContent}});document.getElementById("ok").onclick=function(){alert("참 잘했어요!")}</script></body></html>';
  var DEMO_COUNT = '<!doctype html><html lang="ko"><meta charset="utf-8"><body style="margin:0;font-family:sans-serif;background:#FFE9B8;text-align:center"><h1 style="font-size:50px;margin:40px 0 10px">숫자를 세어요</h1><div id="n" style="font-size:240px;line-height:1.1;color:#C95B3D">0</div><button id="b" style="font-size:60px;padding:24px 80px;border-radius:30px;border:6px solid #8F241D;background:#fff;margin-top:20px">+1</button><script>var c=0;document.getElementById("b").onclick=function(){c=c%10+1;document.getElementById("n").textContent=c}</script></body></html>';
  var DEMO_ISO = '<!doctype html><html lang="ko"><meta charset="utf-8"><body style="margin:0;font-family:sans-serif;background:#F3E8FF;padding:30px;font-size:30px;line-height:1.5"><h1 style="font-size:44px;margin:0 0 14px">격리 시험 화면</h1><p>아래는 이 창 안에서 상황판에 닿으려고 시도한 결과예요. 모두 「막힘」이어야 해요.</p><ul id="r" style="list-style:none;padding:0"></ul><script>(function(){var r=document.getElementById("r");function add(n,f){var ok;try{ok=f()}catch(e){ok="막힘"}var li=document.createElement("li");li.textContent=n+" → "+(ok===true?"뚫림!":(ok||"막힘"));li.style.color=ok===true?"#B71C1C":"#1F5E24";r.appendChild(li)}add("부모 창 읽기",function(){var d=parent.document;return d?true:"막힘"});add("저장소(localStorage)",function(){return localStorage.length>=0?true:"막힘"});add("쿠키",function(){document.cookie="a=1";return document.cookie==="a=1"?true:"막힘"});add("상황판 주소 보기",function(){return String(parent.location.href).length>0?true:"막힘"});add("글자 코드 실행(eval)",function(){return eval("1+1")===2?true:"막힘"});add("origin",function(){return location.origin==="null"||location.origin===""?"막힘(null)":true});fetch("https://example.com/").then(function(){var li=document.createElement("li");li.textContent="바깥 연결(fetch) → 뚫림!";li.style.color="#B71C1C";r.appendChild(li)},function(){var li=document.createElement("li");li.textContent="바깥 연결(fetch) → 막힘";li.style.color="#1F5E24";r.appendChild(li)})})()<\/script></body></html>';
  function app(id, k, t, author, subj, grade, th, desc, how, html, extra) {
    var a = { id: id, title: t, desc: desc, author: author, authorShown: true, subjects: [subj], grades: [grade], level: ['기본교육과정'], tags: [],
      file: 'apps/' + id + '/app.html.txt', thumb: 'preset:' + k, bytes: html.length, sha256: '', version: 1, created: ymd(5), updated: ymd(5), status: 'published', sources: '그림: 직접 그림 / 소리: 없음',
      how: how, _html: html };
    if (extra) for (var x in extra) a[x] = extra[x];
    return a;
  }
  var HOW_MEAL = '「열기」를 누르면 큰 창이 열려요.\n음식 그림을 눌러서 식판 칸에 담아요.\n다 담으면 「다 했어요」를 눌러요.';
  var APPS = [
    app('g-mock-001', 'meal', '급식판 차려요', '엄OO', 'practical_arts', '초5~6', 27, '오늘의 급식 사진을 보고, 식판 칸에 밥·국·반찬을 알맞게 옮겨 담아 보는 프로그램이에요. 손가락으로 눌러서 담아요.', HOW_MEAL, DEMO_MEAL, { created: ymd(1), updated: ymd(1) }),
    app('g-mock-002', 'num', '숫자 세기 동물원', '김OO', 'math', '초3~4', 12, '1부터 10까지 단추를 누르며 소리 내어 세어요.', '「+1」 단추를 눌러요.\n숫자를 소리 내어 읽어요.', DEMO_COUNT, { created: ymd(2), updated: ymd(2) }),
    app('g-mock-003', 'bell', '핸드벨 따라 쳐요', '이OO', 'music', '전학년', 19, '색깔 핸드벨을 순서대로 따라 쳐 보는 프로그램이에요.', '벨을 눌러요.\n불이 켜진 순서를 따라 해요.', DEMO_COUNT, { created: ymd(0), updated: ymd(0) }),
    app('g-mock-004', 'clock', '몇 시일까요?', '최OO', 'math', '초3~4', 8, '시계 그림을 보고 시각을 읽어 봐요.', '시계를 봐요.\n맞는 시각 단추를 눌러요.', DEMO_COUNT),
    app('g-mock-005', 'coin', '동전 모아 계산해요', '엄OO', 'practical_arts', '초5~6', 31, '동전을 모아 물건값만큼 만들어 봐요.', '동전을 눌러 담아요.\n물건값이 되면 「다 했어요」.', DEMO_COUNT),
    app('g-mock-006', 'plant', '식물 키우기 순서', '정OO', 'science', '초1~2', 6, '씨앗에서 열매까지 순서대로 맞춰 봐요.', '그림 카드를 눌러 순서대로 놓아요.', DEMO_COUNT),
    app('g-mock-007', 'shape', '모양 찾기 놀이', '한OO', 'math', '초1~2', 14, '동그라미·네모·세모를 찾아 눌러요.', '모양 이름을 듣고 같은 모양을 눌러요.', DEMO_COUNT, { created: ymd(0), updated: ymd(0) }),
    app('g-mock-008', 'song', '노래 가사 따라 읽기', '윤OO', 'korean', '초3~4', 9, '노래 가사를 한 줄씩 짚으며 읽어요.', '가사 줄을 눌러요.\n소리 내어 읽어요.', DEMO_COUNT),
    app('g-mock-009', '', '격리 시험 화면', '엄OO', 'study', '전학년', 0, '이 창이 상황판에 닿으려는 시도를 모두 막는지 보여 주는 시험 프로그램이에요.', '「열기」를 누르고 결과가 모두 「막힘」인지 봐요.', DEMO_ISO, { sources: '직접 만듦' })
  ];
  // 링크 작품(type:'link'): 파일 없이 주소만. 화면 시험용(주소는 열리지 않는 예시 도메인이에요)
  APPS.push({ id: 'g-mock-link-1', title: '숫자 놀이 모음(링크)', desc: '패들렛에 모아 둔 숫자 놀이 활동이에요.', how: '「바깥 사이트 열기」를 누르고\n첫 화면의 시작을 눌러요.', author: '엄OO', authorShown: true, subjects: ['math'], grades: ['초3~4'], level: ['기본교육과정'], tags: [],
    type: 'link', kind: 'link', url: 'https://padlet.com/example/number-play', file: '', thumb: 'preset:num', bytes: 0, sha256: '', version: 1, created: ymd(0), updated: ymd(0), status: 'published', sources: '' });
  var BY = {}; APPS.forEach(function (a) { BY[a.id] = a; });
  var SENT = [];

  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, MODE === 'slow' ? ms + 1800 : ms); }); }
  function err(error, message) { return { ok: false, error: error, message: message }; }

  var api = {
    mode: MODE,
    index: function () {
      if (MODE === 'down') return wait(300).then(function () { throw new Error('mock-down'); });
      var apps = MODE === 'empty' ? [] : APPS.map(function (a) { var c = {}; for (var k in a) if (k.charAt(0) !== '_') c[k] = a[k]; return c; });
      return wait(250).then(function () { return { v: 1, updated: new Date().toISOString(), rulesVersion: 1, apps: apps }; });
    },
    file: function (id) { var a = BY[id]; return wait(150).then(function () { if (!a) throw new Error('no-file'); return a._html; }); },
    blocklist: function () { return wait(60).then(function () { return { ok: true, ids: [] }; }); },
    sent: function () { return SENT.slice(); },
    reports: [],
    report: function (b) { return wait(200).then(function () { if (MODE === 'oldserver') return err('action', '모르는 동작이에요.'); api.reports.push(b.id); return { ok: true }; }); },
    // 시험용: 관리자가 승인한 것처럼 접수 건을 전시 목록(index)에 올려요. 옛 서버 흉내(oldserver)에서는 서버가 글을 한 번 다듬는 것(msgText_: & < > " ' → 전각)까지 따라 해요.
    add: function (rec) { var o = Object.assign({ id: 'g-mock-x' + APPS.length, title: '시험', desc: '', how: '', author: '시험', authorShown: true, subjects: ['study'], grades: ['전학년'], level: ['기본교육과정'], tags: [], file: 'apps/x/app.html.txt', thumb: 'preset:num', bytes: 10, sha256: '', version: 1, created: ymd(0), updated: ymd(0), status: 'published', sources: '', _html: '<!doctype html><body>x</body>' }, rec); APPS.unshift(o); BY[o.id] = o; return o.id; },
    approve: function (id) {
      var q = SENT.filter(function (x) { return x.id === id; })[0]; if (!q) return false;
      var m = q.meta || {}, o = { id: id, title: q.title, desc: m.desc || '', how: m.how || '', author: m.author || '시험선생', authorShown: true, subjects: m.subjects || ['study'], grades: m.grades || ['전학년'], level: ['기본교육과정'], tags: m.tags || [],
        file: '', thumb: 'preset:num', bytes: 0, sha256: '', version: 1, created: ymd(0), updated: ymd(0), status: 'published', sources: m.sources || '' };
      if (q.type === 'link') { o.type = 'link'; o.kind = 'link'; o.url = q.url; }
      else { o.file = 'apps/' + id + '/app.html.txt'; o.bytes = (q.html || '').length; o._html = q.html || ''; }
      APPS.unshift(o); BY[id] = o; return true;
    },
    // body: galleryUpload 본문 (설계서 §1·§9-3) — 서버가 하는 검사 일부를 흉내 내요
    upload: function (b) {
      return wait(700).then(function () {
        if (/^끊김/.test(String(b.name || ''))) throw Object.assign(new Error('network'), { code: 'timeout' });
        if (/^오류/.test(String(b.name || ''))) return err('server', '서버에서 문제가 생겼어요(시험용 오류).');
        if (!b.name || !String(b.name).trim()) return err('name', '이름을 적어 주세요.');
        var isLink = b.meta && b.meta.type === 'link';
        if (isLink && MODE === 'oldserver') return err('agree', '주의사항 「R-send」에 동의 표시를 해 주세요.'); // 링크를 모르는 옛 서버 흉내(html 전용 항목 동의 오류가 먼저 나요)
        if (isLink) { // 새 서버 흉내: 주소 규칙은 서버도 다시 검사해요(docs/alab-link-server.md)
          var LK = global.JMGalleryLink, pb = LK ? LK.problem(b.meta.url) : '';
          if (pb) return err('link', pb);
          if (b.html) return err('bad', '링크에는 파일을 같이 올릴 수 없어요.');
          var lid = 'g-mock-up-' + (SENT.length + 1);
          SENT.push({ id: lid, title: b.meta.title, meta: b.meta, type: 'link', url: b.meta.url, agreed: b.agreed, rulesVersion: b.rulesVersion, at: Date.now() });
          if (MODE === 'instant') { api.approve(lid); return { ok: true, id: lid, status: 'published', message: '바로 전시했어요.' }; } // 링크 즉시 공개 서버 흉내(사후 검토)
          return { ok: true, id: lid, status: 'pending', message: '승인을 기다려요.' };
        }
        if (!b.html || !b.meta || !b.meta.title) return err('bad', '올릴 내용이 비었어요.');
        if (!Array.isArray(b.agreed) || !b.agreed.length) return err('agree', '주의사항에 모두 확인해 주세요.');
        if (b.meta.how && String(b.meta.how).length > 300) return err('bad', '사용법은 300자까지예요.');
        if (b.checks && b.checks.block && b.checks.block.length) return err('block', '자동 점검에서 막힌 곳이 있어요: ' + b.checks.block.join(', '));
        if (SENT.length >= 5) return err('limit', '오늘은 더 올릴 수 없어요(하루 5건).');
        var id = 'g-mock-up-' + (SENT.length + 1);
        var meta = JSON.parse(JSON.stringify(b.meta)), html = '';
        try { var bin = atob(String(b.html).replace(/\s+/g, '')); html = decodeURIComponent(escape(bin)); } catch (e) { html = ''; }
        if (MODE === 'oldserver') { // 옛 서버(msgText_)는 글을 이렇게 다듬어요
          var tidy = function (v) { return String(v == null ? '' : v).replace(/&/g, '＆').replace(/</g, '＜').replace(/>/g, '＞').replace(/"/g, '“').replace(/'/g, '’'); };
          ['title', 'desc', 'how', 'sources'].forEach(function (k) { if (meta[k] != null) meta[k] = tidy(meta[k]); });
        }
        SENT.push({ id: id, title: meta.title, meta: meta, html: html, bytes: b.bytes, agreed: b.agreed, rulesVersion: b.rulesVersion, at: Date.now() });
        return { ok: true, id: id, status: 'pending', message: '승인을 기다려요.' };
      });
    }
  };
  global.JMGalleryMock = api;
})(window);
