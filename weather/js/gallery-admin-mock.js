/*
 * gallery-admin-mock.js — 갤러리 관리자 승인 화면 시험 서버(주소에 ?mockgalleryadmin 일 때만 불러와요).
 * 자료는 이 브라우저 메모리에만 있어요(새로고침하면 처음으로 돌아가요). 진짜 학교 자료와 아무 상관 없어요.
 * 시험 주소 예: ?mockgalleryadmin(승인 화면) · ?mockgalleryadmin=rules(주의사항 고치기) · ?mockgalleryadmin=quiet(자동으로 안 열기, JMGalleryAdmin.open() 으로) · &mockgh=none(GitHub 토큰 없음 흉내)
 * 세 번째 프로그램은 일부러 「격리가 되는지」 시험하는 화면이에요(부모 화면·저장 자료·바깥 주소에 닿으면 빨간 글씨가 나와요).
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(location.search);
  function b64(s) { return btoa(unescape(encodeURIComponent(s))); }
  function iso(d, h, m) { return '2026-12-' + (d < 10 ? '0' : '') + d + 'T' + (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':00+09:00'; }
  var HTML1 = '<!doctype html><meta charset=utf-8><body style="margin:0;font-family:sans-serif;background:#FFF8E8;text-align:center"><h1 style="font-size:46px;margin:30px 0 10px">식판에 담아요</h1><div style="display:flex;justify-content:center;margin:20px"><div style="width:520px;height:300px;background:#BFC8CC;border-radius:30px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px;padding:18px;box-sizing:border-box"><div style="background:#fff;border-radius:50%"></div><div style="background:#fff;border-radius:20px"></div><div style="background:#fff;border-radius:20px"></div><div style="background:#fff;grid-column:span 3;border-radius:20px"></div></div></div><div style="font-size:70px">🍚 🍲 🥬 🐟</div><button id=b style="font-size:40px;padding:10px 40px;margin:20px;border-radius:20px;border:5px solid #2E7D32;background:#E8F5E9" onclick="this.textContent=\'잘했어요!\'">다 했어요</button></body>';
  var HTML2 = '<!doctype html><meta charset=utf-8><body style="margin:0;font-family:sans-serif;text-align:center;background:#EAF4FC"><h1 style="font-size:46px">동전 모아 계산해요</h1><div style="font-size:90px">🪙 🪙 🪙</div><p style="font-size:44px">500원 + 100원 + 100원 = <b id=a>?</b></p><button style="font-size:40px;padding:10px 40px" onclick="document.getElementById(\'a\').textContent=700">답 보기</button></body>';
  var HTML3 = '<!doctype html><meta charset=utf-8><body style="margin:0;font-family:sans-serif;padding:20px;background:#FFF"><h1 style="font-size:40px">소리 크기 맞추기 — 격리 시험</h1><p style="font-size:26px">아래 줄이 모두 초록(막혔어요)이어야 해요. 빨간 글씨가 나오면 격리가 새는 거예요.</p><ul id=o style="font-size:28px;line-height:1.7"></ul><script>' +
    'function T(n,f){var li=document.createElement("li");try{var r=f();li.style.color="#B71C1C";li.textContent="✗ 새요! "+n+" → "+String(r).slice(0,40);}catch(e){li.style.color="#1B6B27";li.textContent="✓ 막혔어요: "+n+" ("+(e&&e.name||"error")+")";}document.getElementById("o").appendChild(li);}' +
    'T("부모 화면 글 읽기",function(){return parent.document.title;});' +
    'T("상황판 저장 자료(localStorage)",function(){return localStorage.length;});' +
    'T("쿠키",function(){return document.cookie;});' +
    'T("맨 위 화면 주소 바꾸기",function(){top.location.href="about:blank";return "이동됨";});' +
    'T("팝업 창 열기",function(){var w=window.open("https://example.com");if(w)return "열림";throw new Error("blocked");});' +
    'var li=document.createElement("li");document.getElementById("o").appendChild(li);fetch("https://example.com/x").then(function(){li.style.color="#B71C1C";li.textContent="✗ 새요! 바깥 주소로 fetch 됨";},function(e){li.style.color="#1B6B27";li.textContent="✓ 막혔어요: 바깥 주소 fetch ("+(e&&e.name)+")";});' +
    '</script></body>';
  var R = {
  "version": 2,
  "updated": "2026-12-04",
  "reconsent": true,
  "killSwitch": false,
  "reviewerName": "에이랩 담당 선생님",
  "limits": { "maxBytes": 512000, "maxTitle": 30, "maxDesc": 120, "maxHow": 300, "maxSources": 100, "maxThumbBytes": 150000, "perDay": 5 },
  "finalCheck": "위 주의사항을 모두 읽었고, 지켰어요.",
  "items": [
    { "id": "R-priv", "ic": "🚫", "title": "개인정보", "level": "must", "human": true,
      "text": "학생 이름·사진·얼굴·개인정보를 넣지 않았어요.", "detail": "학번, 목소리, 그림 속 이름표도 안 돼요.", "checks": ["C-pii", "C-store"] },
    { "id": "R-copy", "ic": "©", "title": "저작권", "level": "must", "human": true,
      "text": "저작권이 있는 그림·캐릭터·음악을 쓰지 않았어요.", "detail": "내가 만들었거나 쓰도록 허락받은 것만 넣어요.", "checks": ["C-copy", "C-ext-res"] },
    { "id": "R-send", "ic": "📡", "title": "외부 전송 금지", "level": "must",
      "text": "외부 사이트로 정보를 보내는 코드가 없어요.", "detail": "자동 점검에서도 확인해요.", "checks": ["C-ext-script", "C-net", "C-eval", "C-form", "C-frame", "C-nav", "C-parent", "C-obf"] },
    { "id": "R-size", "ic": "📦", "title": "용량·형식", "level": "must",
      "text": "파일 크기는 {maxKB} KB 이하의 HTML 파일 하나예요.", "detail": "그림·소리는 파일 안에 넣어 주세요.", "checks": ["C-size", "C-type"] },
    { "id": "R-review", "ic": "⏳", "title": "바로 전시·점검", "level": "must",
      "text": "올리면 바로 전시되고, 문제가 있으면 전시가 멈추거나 내려갈 수 있다는 걸 알아요.", "detail": "반려되면 이유를 알려 드려요. 고쳐서 다시 올릴 수 있어요." },
    { "id": "R-edit", "ic": "✏", "title": "수정·삭제 요청", "level": "info",
      "text": "수정·삭제는 에이랩 담당 선생님께 직접 말씀해 주세요.", "detail": "고치거나 내리고 싶은 프로그램이 있으면 알려 주세요." }
  ],
  "checks": {
    "C-size": { "kind": "size", "label": "파일 크기", "severity": "block", "hint": "한도를 넘었어요. 그림·소리를 줄여 주세요." },
    "C-type": { "kind": "type", "label": "HTML 파일 하나", "severity": "block", "hint": "HTML 문서 하나만 올릴 수 있어요(압축 파일·여러 파일은 안 돼요)." },
    "C-ext-script": { "label": "바깥 스크립트", "severity": "block", "pattern": "<script\\b[^>]*\\bsrc\\s*=\\s*[\"']?\\s*(?:https?:)?//|\\bimport\\s*\\(?\\s*[\"'](?:https?:)?//|\\bimportScripts\\s*\\(", "hint": "인터넷에서 프로그램을 불러올 수 없어요. 파일 안에 넣어 주세요." },
    "C-ext-res": { "label": "바깥 그림·글꼴", "severity": "warn", "pattern": "<(?:link|img|source|audio|video|track)\\b[^>]*\\b(?:href|src)\\s*=\\s*[\"']?\\s*(?:https?:)?//|url\\(\\s*[\"']?\\s*(?:https?:)?//|@import\\s+[\"'](?:https?:)?//", "hint": "격리된 창에서는 바깥 그림·글꼴이 안 보여요. 파일 안에 넣어 주세요." },
    "C-net": { "label": "인터넷 연결 코드", "severity": "warn", "pattern": "\\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\\b", "escalate": { "severity": "block", "ifAny": "[\"'`]\\s*(?:https?:)?//(?!www\\.w3\\.org/)[A-Za-z0-9]" }, "hint": "인터넷으로 보내거나 받는 코드는 막혀요(바깥 주소가 있으면 올릴 수 없어요)." },
    "C-eval": { "label": "글자를 코드로 실행", "severity": "block", "pattern": "\\beval\\s*\\(|\\bnew\\s+Function\\s*\\(|\\bFunction\\s*\\(\\s*[\"'`]|\\bset(?:Timeout|Interval)\\s*\\(\\s*[\"'`]", "hint": "eval·new Function·글자로 된 setTimeout 은 쓸 수 없어요." },
    "C-form": { "label": "입력 내용 전송", "severity": "block", "pattern": "<form\\b[^>]*\\b(?:action\\s*=\\s*[\"']?\\s*(?:https?:)?//|method\\s*=\\s*[\"']?post)", "hint": "form 으로 보내는 기능은 쓸 수 없어요." },
    "C-frame": { "label": "창 속의 창", "severity": "block", "pattern": "<(?:iframe|frame|frameset|object|embed)\\b", "hint": "iframe·object·embed 는 쓸 수 없어요." },
    "C-nav": { "label": "화면 이동·새 창", "severity": "warn", "pattern": "<meta\\b[^>]*http-equiv\\s*=\\s*[\"']?refresh|\\bwindow\\s*\\.\\s*open\\s*\\(|(?:^|[^.\\w$])open\\s*\\(\\s*[\"'`]|\\blocation\\s*(?:\\.\\s*(?:href|assign|replace))?\\s*(?:=[^=]|\\()", "hint": "다른 곳으로 이동하거나 새 창을 여는 코드는 격리된 창에서 막혀요." },
    "C-parent": { "label": "부모 창 접근", "severity": "warn", "pattern": "(?:^|[^.\\w$])(?:window\\s*\\.\\s*)?(?:top|parent|opener)\\s*[.\\[]", "hint": "상황판(부모 창)에는 닿을 수 없어요." },
    "C-store": { "label": "저장소·쿠키", "severity": "warn", "pattern": "\\bdocument\\s*\\.\\s*cookie\\b|\\bindexedDB\\b|\\blocalStorage\\b|\\bsessionStorage\\b", "hint": "격리된 창에서는 저장 기능이 동작하지 않아요(오류가 날 수 있어요)." },
    "C-obf": { "label": "읽기 어려운 코드", "severity": "warn", "kind": "obf", "pattern": "(?:\\\\x[0-9a-fA-F]{2}){12,}|fromCharCode\\s*\\(\\s*(?:\\d+\\s*,\\s*){20,}", "longLine": 20000, "hint": "일부러 읽기 어렵게 만든 코드처럼 보여요. 관리자가 한 번 더 살펴봐요." },
    "C-pii": { "label": "개인정보 모양", "severity": "warn", "pattern": "\\d{6}\\s?-\\s?[1-4]\\d{6}|01[016789][- .]?\\d{3,4}[- .]?\\d{4}|[A-Za-z0-9._%+-]{1,40}@[A-Za-z0-9-]{1,40}\\.[A-Za-z]{2,}|(?:^|[^가-힣])[가-힣]{3}\\s?학생", "hint": "이름·전화번호·이메일처럼 보이는 글자가 있어요. 직접 확인해 주세요." },
    "C-copy": { "label": "출처 확인", "severity": "warn", "kind": "source", "minMedia": 30000, "hint": "그림·소리 자료가 큰데 출처 칸이 비어 있어요. 출처를 적어 주세요." }
  }
};
  var PASS_ALL = Object.keys(R.checks);
  function chk(warn, bytes) { var ids = warn.map(function (w) { return w.id; }); return { v: 3, bytes: bytes, block: [], warn: warn, pass: PASS_ALL.filter(function (i) { return ids.indexOf(i) < 0; }) }; }
  var db = null;
  function seed() {
    var base = function (o) { return Object.assign({ dev: 'a1b2c3', subjects: ['practical'], grades: ['초6'], level: ['기본교육과정'], tags: [], sources: '직접 만듦', showName: true, thumb: '', how: '', status: '대기', reason: '', by: '', byAt: '', commit: '', consent: { at: iso(4, 14, 20), v: 3 }, cchecks: { block: [], warn: [], v: 3 } }, o); };
    db = { rev: 1, files: {}, rules: JSON.parse(JSON.stringify(R)), rows: [
      base({ id: 'g-20261204-001', at: iso(4, 14, 20), name: '에이랩 담당 선생님', title: '급식판 차려요', desc: '식판 칸에 맞게 음식을 담아 봐요.', bytes: 43008, sha: '5f3a9c1e07b2', checks: chk([{ id: 'C-pii', n: 1, line: 1, snip: '김하늘 학생' }], 43008), cchecks: { block: [], warn: ['C-pii'], v: 3 }, thumb: 'preset:meal', how: '1. 열기를 눌러요' }),
      base({ id: 'g-20261203-002', at: iso(3, 16, 5), name: '박00', dev: 'd4e5f6', title: '동전 모아 계산해요', desc: '동전을 모아 더해 봐요.', bytes: 21504, sha: '0c9d11aa43e8', subjects: ['math'], checks: chk([], 21504), consent: { at: iso(3, 16, 5), v: 3 } }),
      base({ id: 'g-20261203-003', at: iso(3, 11, 40), name: '이00', dev: '778899', title: '소리 크기 맞추기(격리 시험)', desc: '격리가 새는지 시험하는 화면이에요.', bytes: 1900, sha: 'ab12cd34ef56', subjects: ['music'], checks: chk([{ id: 'C-store', n: 1, line: 8, snip: 'localStorage' }, { id: 'C-net', n: 1, line: 15, snip: 'fetch(' }, { id: 'C-nav', n: 2, line: 11, snip: 'window.open(' }], 1900), cchecks: null, consent: { at: iso(3, 11, 40), v: 2 } }),
      base({ id: 'g-20261205-004', at: iso(5, 9, 30), name: '시험', dev: 'aabbcc', title: '개인정보 모양 시험', desc: '가짜 이름·번호·그림이 들어 있어요(시험용).', bytes: 993, sha: '1122334455aa', checks: chk([], 993) }),
      base({ id: 'g-20261206-005', at: iso(6, 10, 15), name: '한00', dev: 'ccddee', title: '숫자 놀이 모음(링크)', desc: '패들렛에 모아 둔 숫자 놀이예요.', type: 'link', kind: 'link', url: 'https://padlet.com/example/number-play', bytes: 0, sha: '', subjects: ['math'], sources: '', checks: chk([], 0), consent: { at: iso(6, 10, 15), v: 3 } }),
      base({ id: 'g-20261202-001', at: iso(2, 9, 10), name: '최00', title: '모양 찾기 놀이', desc: '같은 모양을 찾아요.', bytes: 30000, sha: '9988aabbccdd', status: '게시', by: '관리자', byAt: iso(3, 9, 0), commit: 'c0ffee1', checks: chk([], 30000), consent: { at: iso(2, 9, 10), v: 3 } })
    ] };
    if (Q.has('mockcompat')) { // 호환 표식 링크(서버 배포 전에 옛 서버가 html 안내 카드로 저장한 링크) 시험 줄: 주소는 how 첫 줄 표식에, 출처·태그가 약속된 값. 옛 서버가 글을 다듬는 것처럼 &→＆
      db.rows.push(base({ id: 'g-20261208-901', at: iso(8, 9, 5), name: '송00', dev: 'c0ffee', title: '옛 서버로 올린 링크', desc: '호환 표식 시험', how: '[에이랩링크:v1] https://padlet.com/example/old＆x=1\n1. 열어요', bytes: 900, sha: 'cafe00112233', subjects: ['math'], tags: ['링크'], sources: '링크(주소가 글로 적힌 카드)', checks: chk([], 900), consent: { at: iso(8, 9, 5), v: 3 } }));
      db.rows.push(base({ id: 'g-20261208-902', at: iso(8, 9, 6), name: '위00', dev: 'c0ffe2', title: '표식 흉내(위조 시험)', desc: '출처가 달라서 html 로 남아요', how: '[에이랩링크:v1] https://padlet.com/example/forged', bytes: 900, sha: 'cafe00112244', subjects: ['math'], tags: ['링크'], sources: '직접 만듦', checks: chk([], 900), consent: { at: iso(8, 9, 6), v: 3 } }));
      db.rows.push(base({ id: 'g-20261208-903', at: iso(8, 9, 7), name: '즉00', dev: 'c0ffe3', title: '즉시 공개된 링크', desc: '사후 검토 시험', type: 'link', kind: 'link', url: 'https://padlet.com/example/live', bytes: 0, sha: '', subjects: ['math'], sources: '', checks: chk([], 0), status: '게시', by: '자동', byAt: iso(8, 9, 7), commit: '', reports: 2, consent: { at: iso(8, 9, 7), v: 3 } }));
      db.files['g-20261208-901'] = '<!DOCTYPE html><html><body>stub-body-should-not-show</body></html>'; db.files['g-20261208-902'] = '<!DOCTYPE html><html><body>forged-body</body></html>';
    }
    db.files['g-20261204-001'] = HTML1.replace('<div style="font-size:70px">', '<p style="font-size:24px;color:#999">김하늘 학생이 만든 그림(시험용 가짜 이름)</p><div style="font-size:70px">');
    db.files['g-20261205-004'] = "<!DOCTYPE html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"utf-8\">\n<title>시험용 개인정보 모양 (모두 가짜 값)</title>\n<style>body{font:28px sans-serif;margin:20px}img{width:80px;height:80px}</style>\n</head>\n<body>\n<h1>학급 안내 (시험용 · 가짜 값)</h1>\n<p>학생 이름: 김가짜 학생, 담임 이름: 홍시험</p>\n<p>보호자 연락처 010-0000-0000 / 이메일 sample.fake@example.com</p>\n<p>생년월일 2012-03-04, 2013.5.6 · 6학년 3반 12번 · 가짜초등학교 · 시험중학교</p>\n<p>주소 시험로 12 101동 202호</p>\n<p>주민번호 모양 000000-1000000 (가짜)</p>\n<p><img src=\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGP4v8AGK2IYWhIAlzp2weA8xjYAAAAASUVORK5CYII=\" alt=\"가짜 그림 1\"> <img src=\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGMIWPAfK2IYWhIALth7weTq1FkAAAAASUVORK5CYII=\" alt=\"가짜 그림 2\"></p>\n<script>document.title=\"시험용\";</script>\n</body>\n</html>\n"; // 개인정보 모양 시험(모두 가짜 값): 「확인할 곳」 노란 표시·그림 줄 확인용
    db.files['g-20261203-002'] = HTML2; db.files['g-20261203-003'] = HTML3;
  }
  function err(code, message) { return { ok: false, error: code, message: message }; }
  /* ───── 프로그램 고치기(galleryManage…) 시험 서버: 진짜 서버(Code.gs)와 같은 모양으로 답해요. ?mockmanage=old 면 옛 서버(모르는 동작)를 흉내 내요. ───── */
  var md = null;
  function hsh(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; var x = (h >>> 0).toString(16); return ('0000000000000000000000000000000000000000000000000000000000000000' + x).slice(-64); }
  function txt(b) { return decodeURIComponent(escape(atob(b))); }
  function mseed() {
    var app = function (id, t, d, subj, html, extra) { return Object.assign({ id: id, title: t, desc: d, how: '단추를 눌러요', author: '엄OO', authorShown: true, subjects: [subj], grades: ['초5~6'], level: ['기본교육과정'], tags: [], file: 'apps/' + id + '/app.html.txt', thumb: 'preset:meal', bytes: html.length, sha256: hsh(html), version: 1, created: '2026-12-04', updated: '2026-12-04', status: 'published', sources: '직접 만듦', checks: { warn: [], block: [] }, _html: html }, extra || {}); };
    var h1 = HTML1, h2 = HTML2;
    var L = function (id, t, d, subj, url, extra) { return Object.assign({ id: id, title: t, desc: d, author: '지구별 선생님', subjects: [subj], grades: ['전학년'], level: ['기본교육과정'], thumb: '', url: url, tags: [], status: 'published' }, extra || {}); };
    md = { hist: { 'g-mock-001': [{ name: '20261204-153000-v1.html.txt', bytes: 2100, text: h1.replace('식판에 담아요', '식판에 담아요 (옛 글)') }] }, hide: {}, apps: [
      app('g-mock-001', '급식판 차려요', '식판 칸에 맞게 음식을 담아 봐요.', 'practical_arts', h1, { thumb: 'preset:meal' }),
      app('g-mock-002', '동전 모아 계산해요', '동전을 모아 더해 봐요.', 'math', h2, { thumb: 'preset:coin', version: 2, authorShown: false, author: '' }),
      app('g-mock-003', '숨겨 둔 프로그램', '지금은 선생님 화면에 안 보여요.', 'music', h2, { thumb: 'preset:bell', status: 'hidden' })
    ], links: [
      L('l-math-playground', '수학 놀이터', '수 세기·계산·패턴 같은 수학 활동을 놀이로 해 보는 모음이에요.', 'math', 'https://viceom81.github.io/math-playground/', { tags: ['수', '놀이'] }),
      L('l-animal-sound', '동물 소리 퀴즈', '동물 소리를 듣고 어떤 동물인지 맞혀요.', 'science', 'https://viceom81.github.io/animal-sound/', { grades: ['초1~2'] }),
      L('l-map-coding', '나의 지도 코딩', '지도를 보며 코딩 놀이를 해요.', 'study', 'https://viceom81.github.io/map-self-coding-programs/grade4-A1-choose-favorite.html', { status: 'hidden' })
    ] };
    for (var n = 4; n <= 9; n++) md.apps.push(app('g-mock-00' + n, '시험 프로그램 ' + n, '갤러리 시험 목록과 같은 번호예요.', 'math', h2, { thumb: 'preset:num' }));
    md.apps.forEach(function (a) { if (a.status === 'hidden') md.hide[a.id] = 1; }); md.links.forEach(function (a) { if (a.status === 'hidden') md.hide[a.id] = 1; });
  }
  function blockOf(text) { var out = []; if (/\beval\s*\(|new\s+Function\s*\(/i.test(text)) out.push({ id: 'C-eval', n: 1 }); if (/<iframe\b/i.test(text)) out.push({ id: 'C-frame', n: 1 }); return out; }
  var VH = ['drive.google.com', 'youtube.com', 'www.youtube.com', 'youtu.be', 'viceom81.github.io'], VTH = VH.concat(['i.ytimg.com', 'img.youtube.com']);
  function vok(u, hs) { var m = /^https:\/\/([^\/?#:@]+)(?:[\/?#].*)?$/.exec(String(u || '')); return u.length <= 300 && !/[\s"'<>\\`]/.test(u) && !!m && hs.indexOf(m[1].toLowerCase()) >= 0; }
  // 영상 칸 적용(서버 galmApplyVideo_ 흉내): src 에 videoUrl/videoTitle/videoThumb 이 하나라도 있으면 처리. 틀린 주소는 {error} 를 돌려줘요
  function applyVideo(x, src, ch) {
    if (src.videoUrl === undefined && src.videoTitle === undefined && src.videoThumb === undefined) return null;
    var u = String(src.videoUrl || '').trim(), t = String(src.videoTitle || '').trim().slice(0, 40), h = String(src.videoThumb || '').trim();
    if (u && !vok(u, VH)) return err('video', '사용법 영상 주소는 구글 드라이브·유튜브 주소(https://로 시작)만 쓸 수 있어요.');
    if (u && h && !vok(h, VTH)) return err('video', '영상 대표 이미지 주소가 맞지 않아요.');
    var vals = u ? { videoUrl: u, videoTitle: t, videoThumb: h } : { videoUrl: '', videoTitle: '', videoThumb: '' };
    ['videoUrl', 'videoTitle', 'videoThumb'].forEach(function (k) { if (vals[k]) { if (x[k] !== vals[k]) { x[k] = vals[k]; ch.push(k); } } else if (x[k] !== undefined) { delete x[k]; ch.push(k); } });
    return null;
  }
  var MH = ['drive.google.com', 'docs.google.com', 'viceom81.github.io', 'raw.githubusercontent.com'];
  function mok(u) { return vok(u, MH) && (!/^https:\/\/raw\.githubusercontent\.com/i.test(u) || /^https:\/\/raw\.githubusercontent\.com\/viceom81\/[^\/]/i.test(u)); }
  // 설명서 칸 적용(서버 galmApplyManual_ 흉내)
  function applyManual(x, src, ch) {
    if (src.manualUrl === undefined && src.manualTitle === undefined) return null;
    var u = String(src.manualUrl || '').trim(), t = String(src.manualTitle || '').trim().slice(0, 40);
    if (u && !mok(u)) return err('manual', '설명서 주소는 구글 드라이브·구글 문서·viceom81.github.io 주소(https://로 시작)만 쓸 수 있어요.');
    var vals = u ? { manualUrl: u, manualTitle: t } : { manualUrl: '', manualTitle: '' };
    ['manualUrl', 'manualTitle'].forEach(function (k) { if (vals[k]) { if (x[k] !== vals[k]) { x[k] = vals[k]; ch.push(k); } } else if (x[k] !== undefined) { delete x[k]; ch.push(k); } });
    return null;
  }
  function manage(b) {
    if (Q.get('mockmanage') === 'old') return err('action', '모르는 동작이에요.');
    if (!md) mseed();
    var a = b.action, ap = function (id) { return md.apps.filter(function (x) { return x.id === id; })[0]; }, lk = function (id) { return md.links.filter(function (x) { return x.id === id; })[0]; };
    var pubA = function (x) { var o = Object.assign({}, x); delete o._html; return o; };
    if (a === 'galleryManageList') return { ok: true, apps: md.apps.map(pubA), links: md.links, limits: R.limits, repo: 'viceom81/jm-gallery', hidden: Object.keys(md.hide), v: 1 };
    var id = String(b.id || ''), x = ap(id), l = lk(id);
    if (a === 'galleryManageEditMeta') {
      if (!x) return err('none', '그 프로그램을 찾지 못했어요. 목록을 새로 불러 주세요.');
      var m = b.meta || {}; if (!String(m.title || '').trim()) return err('bad', '제목을 적어 주세요.'); if (String(m.title).length > R.limits.maxTitle) return err('bad', '제목은 ' + R.limits.maxTitle + '자까지예요.');
      var ch = []; ['title', 'desc', 'how', 'sources', 'subjects', 'grades', 'level', 'tags'].forEach(function (k) { if (JSON.stringify(x[k]) !== JSON.stringify(m[k] == null ? x[k] : m[k])) { x[k] = m[k] == null ? x[k] : m[k]; ch.push(k); } });
      if ((m.authorShown !== false) !== (x.authorShown !== false)) { x.authorShown = m.authorShown !== false; x.author = x.authorShown ? '엄OO' : ''; ch.push('authorShown'); }
      if (b.thumb !== undefined) { x.thumb = b.thumb === null ? '' : b.thumb.kind === 'preset' ? 'preset:' + b.thumb.key : 'apps/' + id + '/thumb.jpg'; ch.push('thumb'); }
      var ve = applyVideo(x, m, ch); if (ve) return ve; var me = applyManual(x, m, ch); if (me) return me;
      return { ok: true, id: id, changed: ch, commit: 'abc1234', video: 1, manual: 1 };
    }
    if (a === 'galleryManageEditLink') {
      if (!l) return err('none', '그 카드를 찾지 못했어요. 목록을 새로 불러 주세요.');
      var k = b.link || {}; if (!/^https:\/\/viceom81\.github\.io\//.test(String(k.url || '')) || /[\s"'<>\\]/.test(k.url)) return err('url', '주소는 https://viceom81.github.io/ 로 시작하는 것만 쓸 수 있어요.');
      if (!String(k.title || '').trim()) return err('bad', '제목을 적어 주세요.');
      var cl = []; ['title', 'desc', 'author', 'subjects', 'grades', 'level', 'tags', 'url'].forEach(function (f) { if (JSON.stringify(l[f]) !== JSON.stringify(k[f])) { l[f] = k[f]; cl.push(f); } });
      if (b.thumb !== undefined) { l.thumb = b.thumb === null ? '' : 'link-thumbs/' + id + '.jpg'; cl.push('thumb'); }
      var ve2 = applyVideo(l, k, cl); if (ve2) return ve2; var me2 = applyManual(l, k, cl); if (me2) return me2;
      return { ok: true, id: id, changed: cl, commit: 'abc1235', video: 1, manual: 1 };
    }
    if (a === 'galleryManageHide') { var t = x || l; if (!t) return err('none', '그 카드를 찾지 못했어요. 목록을 새로 불러 주세요.'); var hd = b.hide !== false; t.status = hd ? 'hidden' : 'published'; if (hd) md.hide[id] = 1; else delete md.hide[id]; return { ok: true, id: id, hidden: hd, commit: 'abc1236' }; }
    if (a === 'galleryManageDelete') { if (!x && !l) return err('none', '그 카드를 찾지 못했어요.'); md.apps = md.apps.filter(function (q) { return q.id !== id; }); md.links = md.links.filter(function (q) { return q.id !== id; }); return { ok: true, id: id, deleted: true }; }
    if (!x) return err('none', '그 프로그램을 찾지 못했어요. 목록을 새로 불러 주세요.');
    if (a === 'galleryManageGetCode') {
      if (b.hist != null) { var hh = (md.hist[id] || []).filter(function (q) { return q.name === b.hist; })[0]; if (!hh) return err('none', '파일을 찾지 못했어요.'); return { ok: true, id: id, html: b64(hh.text), sha: hsh(hh.text), bytes: hh.text.length }; }
      return { ok: true, id: id, html: b64(x._html), sha: hsh(x._html), bytes: x._html.length };
    }
    if (a === 'galleryManageHistory') return { ok: true, items: (md.hist[id] || []).map(function (q) { var m2 = /^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)/.exec(q.name); return { name: q.name, at: m2[1] + '-' + m2[2] + '-' + m2[3] + ' ' + m2[4] + ':' + m2[5], ver: +/-v(\d+)/.exec(q.name)[1], bytes: q.bytes }; }).sort(function (p, q2) { return p.name < q2.name ? 1 : -1; }) };
    function write(text, note) {
      var bl = blockOf(text); if (bl.length) return { ok: false, error: 'block', message: '자동 점검에서 걸린 곳이 있어요.', checks: { block: bl, warn: [], pass: [] } };
      var nm = '20261205-' + ('0' + (10 + (md.hist[id] || []).length)).slice(-2) + '0000-v' + x.version + '.html.txt';
      (md.hist[id] = md.hist[id] || []).push({ name: nm, bytes: x._html.length, text: x._html });
      x._html = text; x.bytes = text.length; x.sha256 = hsh(text); x.version++; x.updated = '2026-12-05';
      return { ok: true, id: id, version: x.version, sha: x.sha256, bytes: x.bytes, backup: nm, commit: 'abc1237', checks: { block: [], warn: [], pass: [] } };
    }
    if (a === 'galleryManageEditCode') {
      if (String(b.baseSha) !== x.sha256) return err('stale', '다른 곳에서 먼저 고쳐졌어요. 「다시 불러오기」를 한 뒤 고쳐 주세요.');
      var tx = txt(b.html); if (tx === x._html) return err('same', '지금 버전과 같아서 바뀐 곳이 없어요.');
      if (tx.length > R.limits.maxBytes) return err('size', '코드가 너무 커요.');
      return write(tx, '코드 고침');
    }
    if (a === 'galleryManageRestore') { var rh = (md.hist[id] || []).filter(function (q) { return q.name === b.name; })[0]; if (!rh) return err('none', '그 옛 버전 파일을 찾지 못했어요.'); if (rh.text === x._html) return err('same', '지금 버전과 같아요.'); return write(rh.text, '되돌림'); }
    return err('action', '모르는 동작이에요.');
  }

  function pub(r) { var o = Object.assign({}, r); return o; }
  function find(id) { return db.rows.filter(function (r) { return r.id === id; })[0]; }
  function run(b) {
    if (!db) seed();
    var a = b.action;
    if (a === 'galleryRules' && !b.atk) return { ok: true, version: db.rules.version, hash: 'mockhash' + db.rules.version, updated: db.rules.updated, rules: db.rules };
    if (!b.atk) return err('auth', '관리자 로그인이 필요해요.');
    if (/^galleryManage/.test(a)) return manage(b);
    if (a === 'galleryList') {
      if (b.rev && String(b.rev) === String(db.rev)) return { ok: true, same: true, rev: db.rev };
      var w = db.rows.filter(function (r) { return r.status === '대기'; }).sort(function (x, y) { return x.at < y.at ? -1 : 1; });
      var d = db.rows.filter(function (r) { return r.status !== '대기' && r.status !== '삭제'; }).sort(function (x, y) { return (x.byAt || x.at) < (y.byAt || y.at) ? 1 : -1; });
      return { ok: true, rev: db.rev, wait: w.map(pub), done: d.map(pub), rules: { version: db.rules.version, hash: 'mockhash' + db.rules.version }, gh: { token: Q.get('mockgh') !== 'none', repo: 'viceom81/jm-gallery' }, now: Date.now() };
    }
    if (a === 'galleryGet') { var r0 = find(b.id); if (!r0) return err('none', '그 프로그램을 찾지 못했어요.'); var f = db.files[b.id]; return { ok: true, id: b.id, html: f ? b64(f) : '', thumb: '', thumbExt: '', gone: !f, bytes: r0.bytes }; }
    if (a === 'galleryRules') {
      var E = b.rules; if (!E || !Array.isArray(E.items)) return err('rules', '저장할 주의사항이 없어요.');
      for (var i = 0; i < E.items.length; i++) if (!String(E.items[i].title || '').trim() || !String(E.items[i].text || '').trim()) return err('rules', E.items[i].id + ': 제목·문구를 적어 주세요.');
      var must0 = db.rules.items.filter(function (x) { return x.level === 'must'; });
      for (var j = 0; j < must0.length; j++) if (!E.items.some(function (x) { return x.id === must0[j].id && x.level === 'must'; })) return err('rules', '「' + must0[j].title + '」(꼭 확인) 항목은 지우거나 낮출 수 없어요.');
      E.version = db.rules.version + 1; E.updated = '2026-12-04'; E.reconsent = b.reconsent !== false; db.rules = E; db.rev++;
      return { ok: true, version: E.version, hash: 'mockhash' + E.version, rules: E, gh: Q.get('mockgh') === 'none' ? 'skip' : 'ok' };
    }
    var r = find(b.id); if (!r) return err('none', '그 프로그램을 찾지 못했어요.');
    function st(ok) { if (ok.indexOf(r.status) < 0) return err('state', '이미 처리된 프로그램이에요(지금 상태: ' + r.status + '). 목록을 새로 불러 주세요.'); return null; }
    var e;
    if (a === 'galleryApprove') { if ((e = st(['대기']))) return e; if (Q.get('mockgh') === 'none') return err('ghtoken', 'GitHub 토큰이 아직 없어요. 시트 메뉴 「정문소식 → 갤러리 GitHub 토큰 넣기」를 먼저 해 주세요.'); r.status = '게시'; r.by = '관리자'; r.byAt = iso(4, 15, 0); r.commit = 'a1b2c3d'; delete db.files[r.id]; db.rev++; return { ok: true, id: r.id, status: '게시', commit: 'a1b2c3d' }; }
    if (a === 'galleryReject') { if ((e = st(['대기']))) return e; if (!String(b.reason || '').trim()) return err('empty', '글을 적어 주세요.'); r.status = '반려'; r.reason = String(b.reason).slice(0, 100); r.by = '관리자'; r.byAt = iso(4, 15, 1); delete db.files[r.id]; db.rev++; return { ok: true, id: r.id, status: '반려' }; }
    if (a === 'galleryHide') { if ((e = st(b.hide === false ? ['비공개'] : ['게시']))) return e; r.status = b.hide === false ? '게시' : '비공개'; r.byAt = iso(4, 15, 2); db.rev++; return { ok: true, id: r.id, status: r.status }; }
    if (a === 'galleryDelete') { if ((e = st(['대기', '반려', '게시', '비공개']))) return e; r.status = '삭제'; delete db.files[r.id]; db.rev++; return { ok: true, id: r.id, status: '삭제' }; }
    return err('action', '모르는 동작이에요.');
  }
  global.JMGalleryAdminMock = { call: function (b) { return new Promise(function (ok) { setTimeout(function () { try { ok(JSON.parse(JSON.stringify(run(b)))); } catch (e) { ok(err('server', String(e && e.message || e))); } }, 150); }); }, reset: function () { db = null; } };
})(window);
