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
  "reviewerName": "엄지현",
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
    { "id": "R-review", "ic": "⏳", "title": "승인·반려", "level": "must",
      "text": "승인 뒤에 전시관에 등록되고, 반려될 수 있다는 걸 알아요.", "detail": "반려되면 이유를 알려 드려요. 고쳐서 다시 올릴 수 있어요." },
    { "id": "R-edit", "ic": "✏", "title": "수정·삭제 요청", "level": "info",
      "text": "수정·삭제는 엄지현 선생님께 직접 말씀해 주세요.", "detail": "고치거나 내리고 싶은 프로그램이 있으면 알려 주세요." }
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
      base({ id: 'g-20261204-001', at: iso(4, 14, 20), name: '엄지현', title: '급식판 차려요', desc: '식판 칸에 맞게 음식을 담아 봐요.', bytes: 43008, sha: '5f3a9c1e07b2', checks: chk([{ id: 'C-pii', n: 1, line: 1, snip: '김하늘 학생' }], 43008), cchecks: { block: [], warn: ['C-pii'], v: 3 }, thumb: 'preset:meal', how: '1. 열기를 눌러요' }),
      base({ id: 'g-20261203-002', at: iso(3, 16, 5), name: '박00', dev: 'd4e5f6', title: '동전 모아 계산해요', desc: '동전을 모아 더해 봐요.', bytes: 21504, sha: '0c9d11aa43e8', subjects: ['math'], checks: chk([], 21504), consent: { at: iso(3, 16, 5), v: 3 } }),
      base({ id: 'g-20261203-003', at: iso(3, 11, 40), name: '이00', dev: '778899', title: '소리 크기 맞추기(격리 시험)', desc: '격리가 새는지 시험하는 화면이에요.', bytes: 1900, sha: 'ab12cd34ef56', subjects: ['music'], checks: chk([{ id: 'C-store', n: 1, line: 8, snip: 'localStorage' }, { id: 'C-net', n: 1, line: 15, snip: 'fetch(' }, { id: 'C-nav', n: 2, line: 11, snip: 'window.open(' }], 1900), cchecks: null, consent: { at: iso(3, 11, 40), v: 2 } }),
      base({ id: 'g-20261205-004', at: iso(5, 9, 30), name: '시험', dev: 'aabbcc', title: '개인정보 모양 시험', desc: '가짜 이름·번호·그림이 들어 있어요(시험용).', bytes: 993, sha: '1122334455aa', checks: chk([], 993) }),
      base({ id: 'g-20261202-001', at: iso(2, 9, 10), name: '최00', title: '모양 찾기 놀이', desc: '같은 모양을 찾아요.', bytes: 30000, sha: '9988aabbccdd', status: '게시', by: '관리자', byAt: iso(3, 9, 0), commit: 'c0ffee1', checks: chk([], 30000), consent: { at: iso(2, 9, 10), v: 3 } })
    ] };
    db.files['g-20261204-001'] = HTML1.replace('<div style="font-size:70px">', '<p style="font-size:24px;color:#999">김하늘 학생이 만든 그림(시험용 가짜 이름)</p><div style="font-size:70px">');
    db.files['g-20261205-004'] = "<!DOCTYPE html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"utf-8\">\n<title>시험용 개인정보 모양 (모두 가짜 값)</title>\n<style>body{font:28px sans-serif;margin:20px}img{width:80px;height:80px}</style>\n</head>\n<body>\n<h1>학급 안내 (시험용 · 가짜 값)</h1>\n<p>학생 이름: 김가짜 학생, 담임 이름: 홍시험</p>\n<p>보호자 연락처 010-0000-0000 / 이메일 sample.fake@example.com</p>\n<p>생년월일 2012-03-04, 2013.5.6 · 6학년 3반 12번 · 가짜초등학교 · 시험중학교</p>\n<p>주소 시험로 12 101동 202호</p>\n<p>주민번호 모양 000000-1000000 (가짜)</p>\n<p><img src=\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGP4v8AGK2IYWhIAlzp2weA8xjYAAAAASUVORK5CYII=\" alt=\"가짜 그림 1\"> <img src=\"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGMIWPAfK2IYWhIALth7weTq1FkAAAAASUVORK5CYII=\" alt=\"가짜 그림 2\"></p>\n<script>document.title=\"시험용\";</script>\n</body>\n</html>\n"; // 개인정보 모양 시험(모두 가짜 값): 「확인할 곳」 노란 표시·그림 줄 확인용
    db.files['g-20261203-002'] = HTML2; db.files['g-20261203-003'] = HTML3;
  }
  function err(code, message) { return { ok: false, error: code, message: message }; }
  function pub(r) { var o = Object.assign({}, r); return o; }
  function find(id) { return db.rows.filter(function (r) { return r.id === id; })[0]; }
  function run(b) {
    if (!db) seed();
    var a = b.action;
    if (a === 'galleryRules' && !b.atk) return { ok: true, version: db.rules.version, hash: 'mockhash' + db.rules.version, updated: db.rules.updated, rules: db.rules };
    if (!b.atk) return err('auth', '관리자 로그인이 필요해요.');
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
