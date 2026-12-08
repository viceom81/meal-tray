// 에이랩 링크(주소) 올리기 규칙 점검: node weather/test/gallery/link-upload.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
const L = require('../../js/gallery-link.js');
const C = require('../../js/gallery-core.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const bad = (u, why, rules) => { const p = L.problem(u, rules); ok(!!p, '거절돼야 함: ' + String(u).slice(0, 60) + (why ? ' (' + why + ')' : '')); return p; };
const good = (u, rules) => ok(L.problem(u, rules) === '', '통과해야 함: ' + u + ' → ' + L.problem(u, rules));

// 1) 허용
for (const u of ['https://padlet.com/abc/xyz', 'https://docs.google.com/presentation/d/1AbC/edit?usp=sharing', 'https://www.canva.com/design/DAF1/view', 'https://viceom81.github.io/math-playground/', 'https://sites.google.com/view/abc', 'https://example.co.kr/a/b.html?x=1#top', '  https://padlet.com/abc  ', 'Https://padlet.com/abc', 'HTTPS://padlet.com/abc'])
  good(u);

// 2) 위험 방식·모양
bad('', '빈칸'); bad('   ', '공백만'); bad(null); bad(undefined);
for (const u of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'data:text/html;base64,PHNjcmlwdD4=', 'vbscript:x', 'file:///etc/passwd', 'blob:https://a.com/x', 'about:blank', 'ftp://a.com/x', 'mailto:a\u0040b.com', 'tel:0100000000', 'intent://x#Intent;end'])
  bad(u, '위험 방식');
ok(/http:\/\/ 주소는 안전/.test(bad('http://padlet.com/abc')), 'http 안내');
ok(/https:\/\/ 로 시작/.test(bad('padlet.com/abc')) && /https:\/\/ 로 시작/.test(bad('www.naver.com')), '방식 없는 주소 안내');
bad('//padlet.com/abc', '스킴 없는 //'); bad('https:padlet.com', '슬래시 없음'); bad('https://', '호스트 없음'); bad('https:///abc'); bad('https://a b.com/x', '공백'); bad('https://padlet.com/a b'); bad('https://padlet.com/"onmouseover=x'); bad("https://padlet.com/'x"); bad('https://padlet.com/<script>'); bad('https://padlet.com/`x'); bad('https://padlet.com\\\u0040evil.com'); bad('https://padlet.com/a\nb'); bad('https://padlet.com/a\tb');
bad('https://user:pw\u0040padlet.com/x', '아이디·비번'); bad('https://user\u0040padlet.com/x'); bad('https://padlet.com:8080/x', '포트'); bad('https://padlet.com:443\u0040evil.com/');
ok(L.problem('https://padlet.com:443/x') === '', '443 포트는 기본 포트라 URL 해석에서 지워져요');
// 길이
good('https://a.co/' + 'x'.repeat(280)); bad('https://a.co/' + 'x'.repeat(300), '길이');
// 3) 사설·IP·내부
for (const u of ['https://localhost/x', 'https://127.0.0.1/x', 'https://192.168.0.1/', 'https://10.0.0.5/', 'https://2130706433/', 'https://0x7f.0.0.1/', 'https://[::1]/', 'https://[2001:db8::1]/', 'https://intranet/x', 'https://printer.local/', 'https://nas.lan/', 'https://a.localhost/'])
  bad(u, '내부·IP');
// 4) 단축·파일 올리기·메신저
for (const u of ['https://bit.ly/3abc', 'https://tinyurl.com/x', 'https://t.co/x', 'https://goo.gl/x', 'https://is.gd/x', 'https://cutt.ly/x', 'https://me2.do/x', 'https://sub.bit.ly/x', 'https://BIT.LY/x'])
  ok(/줄인 주소/.test(bad(u, '단축')), '단축 안내: ' + u);
for (const u of ['https://pastebin.com/x', 'https://mega.nz/file/x', 'https://discord.gg/abc', 'https://t.me/x', 'https://open.kakao.com/o/abc', 'https://kakao.to/x'])
  bad(u, '파일 올리기·메신저');
// 5) 위험 확장자·TLD·punycode
for (const u of ['https://a.com/setup.exe', 'https://a.com/x/app.APK', 'https://a.com/x.zip', 'https://a.com/x.msi?dl=1', 'https://a.com/run.bat', 'https://a.com/x.jar', 'https://a.com/x.scr', 'https://a.com/x.7z', 'https://a.com/x.js'])
  ok(/내려받는 주소/.test(bad(u, '확장자')), '확장자 안내: ' + u);
good('https://a.com/doc.pdf'); good('https://a.com/page.html'); good('https://a.com/exe/guide'); good('https://a.com/zipcode');
bad('https://evil.xyz/x', 'tld'); bad('https://evil.zip/x'); bad('https://xn--e1afmkfd.xn--p1ai/', 'punycode'); bad('https://exa\u0000mple.com');
// 6) 비밀 같은 쿼리
bad('https://a.com/x?token=abc123'); bad('https://a.com/x?password=1'); good('https://a.com/x?token='); good('https://a.com/x?usp=sharing');
// 7) 규칙 문서 설정이 우선
const R = { links: { maxLen: 60, shorteners: ['kko.to'], blockHosts: ['bad.com'], blockTlds: ['info'] } };
bad('https://a.co/' + 'x'.repeat(60), '규칙 길이', R); bad('https://kko.to/x', '규칙 단축', R); good('https://bit.ly/x', R); bad('https://bad.com/x', 'blockHost', R); bad('https://sub.bad.com/x', 'blockHost 하위', R); bad('https://z.info/x', 'tld', R);
// 8) 정리·꼴
ok(L.normalize(' Https://a.com/X ') === 'https://a.com/X', 'normalize 첫 글자만'); ok(L.clean('javascript:alert(1)') === '' && L.clean(' https://a.com/x ') === 'https://a.com/x', 'clean');
ok(L.hostOf('https://www.Padlet.com/x') === 'padlet.com' && L.hostOf('x') === '', 'hostOf');
ok(L.sameKey('https://www.a.com/x/') === L.sameKey('https://A.com/x#top') && L.sameKey('https://a.com/x') !== L.sameKey('https://a.com/y'), 'sameKey');
ok(L.notes('https://docs.google.com/x').length === 1 && L.notes('https://a.com/x').length === 0 && L.notes('https://a.com/x.pdf').length === 1, 'notes');

// 9) 종류 칸 — 옛 자료(칸 없음)는 html
ok(L.typeOf({}) === 'html' && L.typeOf(null) === 'html' && L.typeOf({ type: 'html' }) === 'html' && L.typeOf({ type: 'zzz' }) === 'html' && L.typeOf({ type: 'link' }) === 'link' && L.typeOf({ kind: 'link' }) === 'link' && L.typeOf({ kind: 'html' }) === 'html', 'typeOf');
ok(L.isLinkCard({ type: 'link', url: 'https://a.com/x' }) && !L.isLinkCard({ type: 'link', url: 'javascript:1' }) && !L.isLinkCard({ type: 'link' }) && !L.isLinkCard({ url: 'https://a.com' }), 'isLinkCard');

// 10) 규칙 항목이 종류에 맞는지: for 가 있으면 그대로, 없으면(옛 판) html 전용 id 만 링크에서 뺌
ok(L.itemApplies({ id: 'R-link', for: 'link' }, 'link') && !L.itemApplies({ id: 'R-link', for: 'link' }, 'html') && L.itemApplies({ id: 'R-send', for: 'html' }, 'html') && !L.itemApplies({ id: 'R-send', for: 'html' }, 'link'), 'for 칸');
ok(!L.itemApplies({ id: 'R-send' }, 'link') && !L.itemApplies({ id: 'R-size' }, 'link') && L.itemApplies({ id: 'R-priv' }, 'link') && L.itemApplies({ id: 'R-send' }, 'html') && L.itemApplies({ id: 'R-priv' }, 'html'), '옛 판(for 없음)');
const rules = JSON.parse(readFileSync(new URL('../../gallery/rules.json', import.meta.url), 'utf8'));
const mustLink = rules.items.filter(i => i.level !== 'info' && L.itemApplies(i, 'link')).map(i => i.id), mustHtml = rules.items.filter(i => i.level !== 'info' && L.itemApplies(i, 'html')).map(i => i.id);
ok(mustLink.includes('R-priv') && mustLink.includes('R-review') && !mustLink.includes('R-send') && !mustLink.includes('R-size'), '링크 필수 항목: ' + mustLink);
ok(mustHtml.includes('R-send') && mustHtml.includes('R-size') && !mustHtml.includes('R-link'), 'html 필수 항목: ' + mustHtml);
good('https://padlet.com/a', rules); bad('https://bit.ly/a', '현재 규칙 문서', rules);

// 11) 반복 입력 제한
let log = []; const t0 = 1_000_000_000_000;
ok(L.repeatProblem(log, 'https://a.com/x', t0) === '', '첫 입력 통과');
log = L.logAdd(log, 'https://a.com/x', t0);
ok(/이미 올렸/.test(L.repeatProblem(log, 'https://www.a.com/x/', t0 + 1000)), '같은 주소 두 번');
for (let i = 0; i < L.DAY_LIMIT - 1; i++) log = L.logAdd(log, 'https://a.com/p' + i, t0 + 2000 + i);
ok(/까지만/.test(L.repeatProblem(log, 'https://a.com/new', t0 + 5000)), '하루 개수 제한');
ok(L.repeatProblem(log, 'https://a.com/new', t0 + 86400000 + 10000) === '' && L.pruneLog(log, t0 + 86400000 + 10000).length === 0, '하루 지나면 풀림');
ok(L.pruneLog('x').length === 0 && L.pruneLog([null, { k: 5 }]).length === 0, '이상한 기록 무시');

// 12) 개인정보 안내
// 가짜 값은 실행할 때 이어 붙여 만들어요(소스에 개인정보 모양 글자가 남지 않게)
const fakeTel = ['010', '0000', '0000'].join('-'), fakeRrn = '000000' + '-' + '1' + '000000', fakeMail = 'someone' + String.fromCharCode(64) + 'example.com';
ok(L.piiLike('연락처 ' + fakeTel) && L.piiLike(fakeMail) && L.piiLike(fakeRrn) && L.piiLike('숫자 놀이 모음') === '', 'piiLike');
ok(/학생/.test(L.PRIVACY) && /전시/.test(L.PRIVACY), '개인정보 안내 문구');

// 13) 옛 서버 호환용 안내 카드(stub): 글자뿐·스크립트/바깥 연결 없음·자동 점검 통과·악의적 제목은 이스케이프
const stub = L.stubHtml({ title: '<script>alert(1)</script>"x', desc: '설명 <img src=x onerror=alert(1)>', url: 'https://padlet.com/abc?a=1&b=2' });
ok(!/<script/i.test(stub) && !/<img/i.test(stub) && !/onerror\s*=\s*alert/.test(stub.replace(/&lt;img[^&]*/g, '')) && stub.includes('https://padlet.com/abc?a=1&amp;b=2') && !/<a\b/i.test(stub), 'stub 이스케이프·링크 없음');
const bytes = new TextEncoder().encode(stub).length, chk = C.runChecks(stub, bytes, { sources: '링크' }, rules);
ok(chk.blocks === 0, 'stub 은 현재 규칙의 막기 점검에 안 걸려요: ' + JSON.stringify(chk.results.filter(r => r.severity === 'block').map(r => r.id)));
const plain = L.stubHtml({ title: '숫자 놀이', desc: '세어 봐요', url: 'https://padlet.com/x' }); ok(C.runChecks(plain, plain.length, { sources: '링크' }, rules).blocks === 0 && C.runChecks(plain, plain.length, { sources: '링크' }, rules).warns === 0, '평범한 stub 은 경고도 없음');

// 14) 규칙 문서 R-link 항목이 읽기 규칙(validate)과 맞는지, 클라이언트가 규칙 문서 형식을 거절하지 않는지
ok(C.validateRules(rules) === true, '규칙 문서 형식(gallery-core validateRules)');
console.log('OK ' + n + ' checks');
