# 에이랩 「링크(주소) 올리기」 서버 제안 — Code.gs 에 넣을 코드와 배포 순서

- 작성: 2026-12-08 · 요구(사용자): 「에이랩에서 링크도 선생님들이 입력할 수 있도록 선택창을 줘. 무조건 html 파일만 올리는 게 아니라」
- **이 문서의 코드는 저장소의 `weather/notices-backend/Code.gs` 에 넣지 않았어요.** Code.gs 는 사용자가 Apps Script 에 직접 배포하는 파일이라, 넣을 코드를 여기에 적어 두었어요. 배포는 사용자 몫이에요.
- 이 문서의 코드 부분은 `node tools/alab-link-server-test.js --write-doc` 로 만들었고, 같은 코드를 진짜 Code.gs 에 메모리에서 적용해 가짜 구글·GitHub 로 시험했어요(`node tools/alab-link-server-test.js` → 통과 57 · 실패 0). 설명서의 코드 = 시험한 코드예요.

## 1. 서버를 안 바꿔도 되나요? (되지만, 바꾸면 더 좋아요)

| 서버 상태 | 선생님이 「링크(주소) 넣기」로 올리면 | 목록·상세 |
|---|---|---|
| **새 서버**(이 문서의 고침을 배포한 뒤) | 파일 없이 `type:'link'` + 주소(`meta.url`)만 접수 → 같은 「갤러리접수」 시트·승인 화면 → 승인하면 `index.json` 에 `type:'link'` 칸만 올라가요(GitHub 에 파일 안 만듦) | 카드에 「🔗 링크」 표시 · 상세에서 「바깥 사이트로 이동해요」 + 새 탭 열기 |
| **옛 서버**(지금 배포된 것 포함, 링크를 모름) | 서버가 「올릴 파일이 없어요」(또는 html 전용 항목 동의 오류)로 거절 → **화면이 알아보고** 주소가 글자로만 적힌 작은 안내 카드(html)로 바꿔 한 번 더 올려요. 접수 완료 화면에 「주소가 글로 적힌 안내 카드로 올렸어요」 안내 | 승인되면 html 작품 카드(태그 「링크」)로 전시돼요. 눌러서 가지는 못하고(격리 창 안의 글) 주소를 읽고 따라 적는 방식 |

즉 **서버를 안 바꿔도 링크 올리기는 동작**해요(호환 길). 다만 호환 길은 「눌러서 가는 링크」가 아니라 「주소가 적힌 카드」라서, 진짜 링크 카드(새 탭으로 열기)를 쓰려면 아래 고침을 배포해야 해요.

## 2. 먼저 알아 둘 것

1. 아래 고침은 **「에이랩 여러 학교 공유」 작업(`docs/alab-multischool.md`, 아직 커밋·배포 전)이 들어간 Code.gs 위에서** 맞춰 시험했어요(시트 칸 `kind`·`url`, `galIndexEntry_` 의 `kind` 칸이 그쪽에 있어요). 그 작업이 안 들어간 옛 Code.gs 에는 「찾을 글」이 없어서 못 넣어요(시험 도구가 「찾을 글이 0곳」이라고 알려 줘요). 두 가지를 **같은 날 한 번에** 배포하는 것이 가장 쉬워요.
2. 여러 학교 공유 쪽 Code.gs(`galUpload_`)는 규칙 문서의 모든 「꼭 확인(must)」 항목에 동의했는지 검사해요. 그런데 규칙 문서 판 4(`gallery/rules.json`)에는 링크 전용 항목(`R-link`, `for:'link'`)이 있어서, **이 문서의 「고침 3」(종류별 동의 항목)을 같이 넣지 않으면 html 올리기가 `R-link` 동의 부족으로 거절돼요.** 화면은 종류에 맞는 항목만 보내요(html 은 `for:'link'` 항목 제외, 링크는 `for:'html'` 항목 제외).
3. 규칙 문서(`rules.json`)에 `for` 칸이 없는 옛 판이면 링크에서 `R-send·R-size·R-media·R-font` 만 빼요(화면·서버가 같은 규칙).
4. 규칙 문서에 `links` 칸(허용·차단 목록)이 있으면 그 목록을 쓰고, 없으면 코드 안 기본값을 써요(화면 `weather/js/gallery-link.js` 도 같아요).

## 3. 사용자가 할 일(배포 순서)

1. **백업**: Apps Script 편집기에서 `배포 → 배포 관리`로 지금 웹 앱 배포 번호를 적어 두고, Code.gs 전체를 복사해 메모장에 저장해 둬요(되돌릴 때 써요).
2. Code.gs 를 열고 아래 **「고침」을 1번부터 순서대로** 적용해요. 각 고침은 `Ctrl+F` 로 「이 글을 찾아서」의 첫 줄을 검색하면 딱 한 곳 나와요. 「새 함수 묶음」(고침 1)은 `/** 대표 그림: null → …` 주석 바로 위에 통째로 붙여 넣어요.
3. 저장(`Ctrl+S`) 후 오른쪽 위 **배포 → 배포 관리 → ✏ 편집 → 버전: 「새 버전」 → 배포**. 웹 앱 주소가 그대로여서 `config.js` 는 안 바꿔도 돼요.
4. 시험: 상황판 에이랩 → 올리기 → ② 링크(주소) 넣기 → 시험용 https 주소·제목·설명 입력 → 올리기 → 승인 화면(폰 관리자 앱·상황판 관리자 모드)에 「🔗 링크」 줄이 보이는지 → 「새 탭으로 열어 보기」 → 승인 → 전시관에 「🔗 링크」 카드가 생기는지. 시험이 끝나면 그 카드는 관리자 모드 「프로그램 고치기」에서 삭제해요.
5. 문제가 생기면: `배포 → 배포 관리 → 편집 → 버전`에서 **전에 적어 둔 버전**을 골라 다시 배포(되돌리기). 화면은 옛 서버에서도 호환 길로 동작해요.

## 4. 데이터 모양

- 시트 「갤러리접수」: 맨 끝 칸 `kind`(`link` | 비어 있으면 html) · `url`(링크 주소). 파일 조각(「갤러리파일」)은 링크에는 만들지 않아요.
- `index.json` 칸: `type:'link'|'html'`(새로 추가) · `kind`(이미 있음, 같은 값) · `url`(링크만) · `file:''`(링크). 옛 칸(`type`·`kind` 없음)은 화면이 html 로 읽어요(옛 데이터 호환).
- 관리자 목록(`galleryList`)의 줄: `type`·`kind`·`url`.
- 승인은 파일 해시·자동 점검 대신 「주소를 지금 규칙으로 다시 검사」해요. 규칙을 나중에 더 엄격히 고치면(예: 도메인 차단) 아직 대기 중인 링크는 승인 때 막혀요.

## 5. 서버가 다시 검사하는 것(화면을 믿지 않아요)

https 만(javascript:·data:·http:·ftp:·file:·blob: 거절) · 길이 300자(규칙 문서 `links.maxLen`) · 공백·특수 글자·아이디/비밀번호·특수 포트·localhost·숫자(IP)·특수 글자(punycode) 주소 거절 · 단축 주소(bit.ly 등)·파일 올리기/메신저 초대 사이트·위험 최상위 도메인 거절 · 위험 확장자(.exe .zip .apk …)로 끝나는 주소 거절 · 주소 뒤에 `password=`·`token=` 같은 값 거절 · 같은 주소가 이미 접수·전시 중이면 거절(`dup`) · 링크에 파일을 같이 보내면 거절 · 제목·설명에 전화·이메일·주민번호 모양이 있으면 접수는 되고 심사 화면에 「개인정보 주의」가 떠요. 화면(`gallery-link.js`)과 서버가 같은 결과를 내는지는 시험 도구가 주소 100여 가지로 맞춰 봐요.

## 6. 고침 목록

<!-- EDITS:BEGIN -->

### 고침 1 · 새 함수 묶음 — galThumb_ 설명 주석 바로 위에 붙여 넣기

아래 코드 전체를 **새로 붙여 넣어요**(이미 있는 코드는 건드리지 않아요).

```javascript
/* ── 링크(주소) 올리기 (type:'link') ───────────────────────────────────────────────
 * 화면(weather/js/gallery-link.js)의 problem() 과 같은 규칙이에요. 화면에서 걸러도 서버가 한 번 더 걸러요(화면은 믿지 않아요).
 * Apps Script 에는 URL 클래스가 없어서 주소를 손으로 풀어 봐요. 규칙 문서(rules.links)가 있으면 그 목록이 우선, 없으면 아래 기본값. */
var GAL_LINK_DEF = {
  maxLen: 300,
  shorteners: ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'cutt.ly', 'ow.ly', 'buff.ly', 'rebrand.ly', 'shorturl.at', 'vo.la', 'me2.do', 'han.gl', 'url.kr', 'bitly.com', 'rb.gy', 'tiny.cc', 'lnkd.in', 'zrr.kr', 'vvd.bz'],
  blockHosts: ['pastebin.com', 'paste.ee', 'hastebin.com', 'transfer.sh', 'anonfiles.com', 'mega.nz', 'mediafire.com', 'discord.gg', 't.me', 'wa.me', 'kakao.to', 'open.kakao.com', 'line.me', 'invite.kakao.com'],
  blockTlds: ['zip', 'mov', 'xyz', 'top', 'click', 'work', 'gq', 'tk', 'ml', 'cf', 'ga'],
  badExt: ['exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'lnk', 'vbs', 'vbe', 'wsf', 'ps1', 'sh', 'bash', 'jar', 'apk', 'ipa', 'dmg', 'pkg', 'deb', 'rpm', 'iso', 'img', 'dll', 'sys', 'reg', 'hta', 'cpl', 'zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'cab', 'alz', 'egg', 'js', 'mjs', 'swf'],
  askKeys: ['password', 'passwd', 'pwd', 'token', 'secret', 'apikey', 'api_key', 'access_token', 'auth', 'session', 'sid', 'key']
};
var GAL_HTML_ONLY_ = ['R-send', 'R-size', 'R-media', 'R-font']; // 규칙 항목에 for 칸이 없는 옛 판일 때, 링크에 해당하지 않는(html 파일 전용) 항목
/** 규칙 항목이 이 종류(html|link)에 해당하나 — 화면 JMGalleryLink.itemApplies 와 같아요. */
function galItemFor_(it, type) {
  if (!it) return false;
  if (it['for']) return it['for'] === (type === 'link' ? 'link' : 'html');
  return type === 'link' ? GAL_HTML_ONLY_.indexOf(it.id) < 0 : true;
}
function galLinkList_(rules, k) { var L = rules && rules.links; return L && Array.isArray(L[k]) ? L[k] : GAL_LINK_DEF[k]; }
function galLinkHostIn_(host, list) {
  host = String(host || '').toLowerCase().replace(/\.$/, '');
  return (list || []).some(function (h) { h = String(h).toLowerCase(); return host === h || host.slice(-h.length - 1) === '.' + h; });
}
function galLinkNorm_(u) { return String(u == null ? '' : u).replace(/[​-‍⁠﻿]/g, '').trim().replace(/^https:\/\//i, 'https://'); }
/** 문제가 있으면 쉬운 말 한 줄, 없으면 ''. */
function galLinkProblem_(u, rules) {
  var max = Number(rules && rules.links && rules.links.maxLen); if (!(max >= 50 && max <= 1000)) max = GAL_LINK_DEF.maxLen;
  u = galLinkNorm_(u);
  if (!u) return '주소를 넣어 주세요.';
  if (u.length > max) return '주소가 너무 길어요(' + max + '자까지).';
  if (/^(?:javascript|data|vbscript|file|blob|about|ftp|intent|mailto|tel|sms):/i.test(u)) return '이 주소는 쓸 수 없어요. https:// 로 시작하는 인터넷 페이지 주소만 넣어 주세요.';
  if (/[\s\u0000-\u001f\u007f\\<>"'`{}|^]/.test(u)) return '주소에 띄어쓰기나 특수 글자가 있어요.';
  if (/^http:\/\//i.test(u)) return 'http:// 주소는 안전하지 않아서 올릴 수 없어요. https:// 주소를 올려 주세요.';
  if (u.indexOf('https://') !== 0) return '주소는 https:// 로 시작해야 해요.';
  var m = /^https:\/\/([^\/?#]*)([^?#]*)(?:\?([^#]*))?(?:#.*)?$/.exec(u);
  if (!m || !m[1]) return '주소 모양이 맞지 않아요.';
  var auth = m[1], path = m[2] || '', query = m[3] || '';
  if (auth.indexOf('@') >= 0) return '주소에 아이디·비밀번호가 들어 있어요.';
  if (auth.charAt(0) === '[') return '숫자(IP) 주소는 올릴 수 없어요. 이름이 있는 주소를 써 주세요.';
  var host = auth, port = '', pm = /^(.*):(\d*)$/.exec(auth);
  if (pm) { host = pm[1]; port = pm[2]; }
  if (port && port !== '443') return '특수한 포트 번호가 있는 주소는 올릴 수 없어요.';
  host = host.toLowerCase().replace(/\.$/, '');
  if (host.indexOf(':') >= 0) return '숫자(IP) 주소는 올릴 수 없어요. 이름이 있는 주소를 써 주세요.';
  if (!/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)+$/.test(host)) return host.indexOf('.') < 0 ? '인터넷에 공개된 주소만 올릴 수 있어요.' : '주소 모양이 맞지 않아요.';
  if (host === 'localhost' || /\.(?:local|localhost|internal|lan|home|corp|intranet)$/.test(host)) return '인터넷에 공개된 주소만 올릴 수 있어요.';
  var tld = host.slice(host.lastIndexOf('.') + 1);
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || !/^[a-z]/.test(tld)) return '숫자(IP) 주소는 올릴 수 없어요. 이름이 있는 주소를 써 주세요.'; // 끝 마디가 글자로 시작하지 않으면 모두 숫자 주소(0x7f.1 · 2130706433 …)
  if (/(?:^|\.)xn--/.test(host)) return '이름이 특수 글자로 바뀐 주소는 올릴 수 없어요. 관리자에게 알려 주세요.';
  var LK = rules && rules.links;
  if ((!LK || LK.blockShorteners !== false) && galLinkHostIn_(host, galLinkList_(rules, 'shorteners'))) return '줄인 주소(bit.ly 같은 것)는 어디로 가는지 알 수 없어서 올릴 수 없어요. 원래 주소를 올려 주세요.';
  if (galLinkHostIn_(host, galLinkList_(rules, 'blockHosts'))) return '이 사이트의 주소는 올릴 수 없어요(파일 올리기·메신저 초대 주소).';
  if (galLinkList_(rules, 'blockTlds').indexOf(tld) >= 0) return '이 주소 끝(.' + tld + ')은 위험한 사이트가 많아서 올릴 수 없어요. 관리자에게 알려 주세요.';
  var em = /\.([A-Za-z0-9]{1,5})$/.exec(path.replace(/\/+$/, ''));
  if (em && GAL_LINK_DEF.badExt.indexOf(em[1].toLowerCase()) >= 0) return '파일을 바로 내려받는 주소(.' + em[1].toLowerCase() + ')는 올릴 수 없어요. 그 파일이 있는 설명 페이지 주소를 올려 주세요.';
  var q = query ? query.split('&') : [];
  for (var i = 0; i < q.length; i++) {
    var kv = q[i].split('='), k = '';
    try { k = decodeURIComponent((kv[0] || '').replace(/\+/g, ' ')).toLowerCase(); } catch (e) { k = String(kv[0] || '').toLowerCase(); }
    if (k && GAL_LINK_DEF.askKeys.indexOf(k) >= 0 && kv[1]) return '주소 뒤쪽에 비밀번호·열쇠처럼 보이는 부분(' + k + '=)이 있어요. 그 부분을 지운 주소를 올려 주세요.';
  }
  return '';
}
/** 같은 주소인지 보는 열쇠(www. 와 끝 / 와 # 뒤는 무시) */
function galLinkKey_(u) {
  var m = /^https:\/\/([^\/?#]*)([^?#]*)(\?[^#]*)?/.exec(galLinkNorm_(u));
  return m ? (m[1].toLowerCase().replace(/^www\./, '').replace(/:443$/, '') + m[2].replace(/\/+$/, '') + (m[3] || '')).slice(0, 300) : '';
}
/** 링크 접수용 「점검 결과」: 파일이 없으니 코드 점검은 없고, 제목·설명에 전화·이메일·주민번호 모양이 있으면 개인정보 주의(C-pii)만 남겨서 심사 때 보여요. */
function galLinkChecks_(meta, rules) {
  var t = String(meta.title || '') + ' ' + String(meta.desc || '') + ' ' + String(meta.how || ''), warn = [];
  if (/\d{6}\s?-\s?[1-4]\d{6}|01[016789][- .]?\d{3,4}[- .]?\d{4}|[A-Za-z0-9._%+-]{1,40}@[A-Za-z0-9-]{1,40}\.[A-Za-z]{2,}/.test(t)) warn.push({ id: 'C-pii', n: 1, d: '제목·설명에 전화번호·이메일처럼 보이는 글자가 있어요' });
  return { v: Number(rules && rules.version) || 0, bytes: 0, block: [], warn: warn, pass: [] };
}
```

### 고침 2 · galUpload_ — 종류 알아내기(license 줄 바로 아래)

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
  var license = galLicenseIn_(b.license, rules);
```

**이렇게 바꿔요**

```javascript
  var license = galLicenseIn_(b.license, rules);
  var isLink = (b.type === 'link' || !!(b.meta && b.meta.type === 'link')); // 링크(주소) 올리기: 파일 없이 주소만(meta.url)
```

### 고침 3 · galUpload_ — 동의해야 할 꼭 확인 항목은 이 종류에 해당하는 것만

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
  rules.items.forEach(function (it) { if (it.level === 'must') need.push(it.id); });
```

**이렇게 바꿔요**

```javascript
  rules.items.forEach(function (it) { if (it.level === 'must' && galItemFor_(it, isLink ? 'link' : 'html')) need.push(it.id); });
```

### 고침 4 · galUpload_ — 파일이 없어야 하는 링크는 주소 검사, html 은 기존대로

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
  if (!b64) throw userErr_('bad', '올릴 파일이 없어요.');
```

**이렇게 바꿔요**

```javascript
  var linkUrl = '';
  if (isLink) { // 링크: 파일을 같이 보낼 수 없어요. 주소는 서버가 다시 검사해요
    if (b64) throw userErr_('bad', '링크에는 파일을 같이 올릴 수 없어요.');
    var lp = galLinkProblem_(b.meta && b.meta.url, rules); if (lp) throw userErr_('link', lp);
    linkUrl = galLinkNorm_(b.meta.url);
  } else if (!b64) throw userErr_('bad', '올릴 파일이 없어요.');
```

### 고침 5 · galUpload_ — 파일 자료 모양 검사는 html 만

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
  if (!/^[A-Za-z0-9+\/]+={0,2}$/.test(b64)) throw userErr_('bad', '파일 자료 모양이 맞지 않아요.');
```

**이렇게 바꿔요**

```javascript
  if (!isLink && !/^[A-Za-z0-9+\/]+={0,2}$/.test(b64)) throw userErr_('bad', '파일 자료 모양이 맞지 않아요.');
```

### 고침 6 · galUpload_ — 자동 점검: html 은 기존 점검, 링크는 galLinkChecks_

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
  var res = galRunChecks_(text, bytes.length, rules, meta);
```

**이렇게 바꿔요**

```javascript
  var res = isLink ? galLinkChecks_(meta, rules) : galRunChecks_(text, bytes.length, rules, meta);
```

### 고침 7 · galUpload_ — 같은 링크가 이미 접수·전시 중이면 거절(samePend 줄 바로 아래)

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
    var samePend = rows.filter(function (o) { return o.status === GAL_ST.wait && (o.name === name || o.name === noteCell_(name)); }).length;
```

**이렇게 바꿔요**

```javascript
    var samePend = rows.filter(function (o) { return o.status === GAL_ST.wait && (o.name === name || o.name === noteCell_(name)); }).length;
    if (isLink && galLinkKey_(linkUrl) && rows.some(function (o) { return o.kind === 'link' && o.status !== GAL_ST.rej && o.status !== GAL_ST.del && galLinkKey_(o.url) === galLinkKey_(linkUrl); })) throw userErr_('dup', '이미 올라와 있거나 승인을 기다리는 링크예요.');
```

### 고침 8 · galUpload_ — 시트 줄 끝에 종류(kind)·주소(url) 칸, 링크는 파일 조각을 저장하지 않아요

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
agreed.filter(function (x) { return /^R-[a-z]{2,12}$/.test(x); }).join(',')];
    galSh_().appendRow(line);
    galFilePut_(id, 'html', b64);
```

**이렇게 바꿔요**

```javascript
agreed.filter(function (x) { return /^R-[a-z]{2,12}$/.test(x); }).join(',')].concat(isLink ? ['link', linkUrl] : []);
    galSh_().appendRow(line);
    if (!isLink) galFilePut_(id, 'html', b64);
```

### 고침 9 · galApprove_ — 링크는 파일·해시 점검 대신 주소를 다시 검사하고, GitHub 에 파일을 올리지 않아요(index.json 에 칸만)

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
    var b64 = galFileGet_(o.id, 'html');
    if (!b64) throw userErr_('nofile', '올라온 파일 자료를 찾지 못했어요. 올린 선생님께 다시 올려 달라고 해 주세요.');
    var bytes = Utilities.base64Decode(b64);
    if (galSha_(bytes) !== o.sha) throw userErr_('sha', '파일이 접수 때와 달라요(자료가 깨졌어요). 반려하고 다시 올려 달라고 해 주세요.');
    var text = Utilities.newBlob(bytes).getDataAsString('UTF-8');
    var again = galRunChecks_(text, bytes.length, R.rules, { sources: o.sources });
    if (again.block.length) throw userErr_('check', '지금 주의사항으로 다시 점검하니 막히는 곳이 있어요(' + again.block.map(function (x) { return x.id; }).join(', ') + '). 반려해 주세요.');
```

**이렇게 바꿔요**

```javascript
    var isLink = o.kind === 'link', b64 = '', again = { warn: [], block: [] };
    if (isLink) { // 링크: 파일이 없어요. 지금 규칙으로 주소를 다시 검사해요
      var lp = galLinkProblem_(o.url, R.rules); if (lp) throw userErr_('check', '지금 링크 규칙으로 다시 점검하니 막혀요(' + lp + '). 반려해 주세요.');
    } else {
      b64 = galFileGet_(o.id, 'html');
      if (!b64) throw userErr_('nofile', '올라온 파일 자료를 찾지 못했어요. 올린 선생님께 다시 올려 달라고 해 주세요.');
      var bytes = Utilities.base64Decode(b64);
      if (galSha_(bytes) !== o.sha) throw userErr_('sha', '파일이 접수 때와 달라요(자료가 깨졌어요). 반려하고 다시 올려 달라고 해 주세요.');
      var text = Utilities.newBlob(bytes).getDataAsString('UTF-8');
      again = galRunChecks_(text, bytes.length, R.rules, { sources: o.sources });
      if (again.block.length) throw userErr_('check', '지금 주의사항으로 다시 점검하니 막히는 곳이 있어요(' + again.block.map(function (x) { return x.id; }).join(', ') + '). 반려해 주세요.');
    }
```

### 고침 10 · galApprove_ — 링크는 apps/<id>/app.html.txt 를 만들지 않아요

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
    galGhPut_(tok, 'apps/' + o.id + '/app.html.txt', b64, '프로그램 ' + o.id + ' 추가');
```

**이렇게 바꿔요**

```javascript
    if (!isLink) galGhPut_(tok, 'apps/' + o.id + '/app.html.txt', b64, '프로그램 ' + o.id + ' 추가');
```

### 고침 11 · galIndexEntry_ — index.json 칸에 type 추가(kind 는 이미 있어요). 링크는 해시 칸을 비워요

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
    kind: row.kind === 'link' ? 'link' : 'html', repo:
```

**이렇게 바꿔요**

```javascript
    type: row.kind === 'link' ? 'link' : 'html', kind: row.kind === 'link' ? 'link' : 'html', repo:
```

### 고침 12 · galIndexEntry_ — 링크는 sha256 칸을 비워요

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
    bytes: row.bytes, sha256: row.sha, version: 1,
```

**이렇게 바꿔요**

```javascript
    bytes: row.bytes, sha256: row.kind === 'link' ? '' : row.sha, version: 1,
```

### 고침 13 · galPubRow_ — 관리자 목록(galleryList)에 종류·주소를 내보내요

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
school: o.school, license: o.license, agreed: o.agreed, consent:
```

**이렇게 바꿔요**

```javascript
school: o.school, license: o.license, agreed: o.agreed, type: o.kind === 'link' ? 'link' : 'html', kind: o.kind === 'link' ? 'link' : 'html', url: o.kind === 'link' ? o.url : '', consent:
```

### 고침 14 · galmEditCode_ — 링크 작품은 코드(파일)를 만들 수 없게 막기

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
    var res = galRunChecks_(inp.text, inp.bytes.length, R.rules, { sources: cur.sources });
    if (res.block.length) return { ok: false, error: 'block', message: '자동 점검에서 걸린 곳이 있어요. 고친 뒤 다시 저장해 주세요.', checks: res };
```

**이렇게 바꿔요**

```javascript
    if (cur.type === 'link' || cur.kind === 'link') throw userErr_('link', '링크 작품은 코드를 고칠 수 없어요.');
    var res = galRunChecks_(inp.text, inp.bytes.length, R.rules, { sources: cur.sources });
    if (res.block.length) return { ok: false, error: 'block', message: '자동 점검에서 걸린 곳이 있어요. 고친 뒤 다시 저장해 주세요.', checks: res };
```

### 고침 15 · galmRestore_ — 링크 작품은 옛 버전 되돌리기 없음

**이 글을 찾아서**(Code.gs 에 딱 한 곳 있어요)

```javascript
    var f = galmGetFile_(tok, 'apps/' + id + '/history/' + name);
    if (!f) throw userErr_('none', '그 옛 버전 파일을 찾지 못했어요.');
```

**이렇게 바꿔요**

```javascript
    if (cur.type === 'link' || cur.kind === 'link') throw userErr_('link', '링크 작품은 옛 버전이 없어요.');
    var f = galmGetFile_(tok, 'apps/' + id + '/history/' + name);
    if (!f) throw userErr_('none', '그 옛 버전 파일을 찾지 못했어요.');
```

<!-- EDITS:END -->

## 6-1. 서버 배포 없이 동작하는 방식 (호환 표식) — 2026-12-08

**어디가 막혔었나**: 옛 서버는 링크 종류를 몰라서 「호환 길」(주소가 글자로만 적힌 안내 카드, html)로 저장돼요. 그 카드는 격리 창 안의 글이라 **눌러서 가지 못했고**, 폰 관리자 앱은 링크 규칙 파일을 아예 안 불러와서 링크 줄을 알아보지도 못했어요.

**고친 방식(서버 변경 0)**: 화면이 호환 길로 올릴 때 이미 서버가 저장해 주는 칸(사용법 `how` · 출처 `sources` · 태그 `tags`)에 약속된 표식을 넣고, 목록·상세·관리자 화면이 그 표식을 알아봐서 **새 서버의 `type:'link'` 카드와 똑같은 화면**으로 보여 줘요.

| 칸 | 호환 길로 올릴 때 넣는 값 |
|---|---|
| `how`(이렇게 써요) 맨 첫 줄 | `[에이랩링크:v1] https://주소` (정확히 이 접두 + 공백 한 칸 + 주소 한 덩어리). 둘째 줄부터는 선생님이 쓴 사용법(서버 한도 300자 안에서) |
| `sources`(출처) | `링크(주소가 글로 적힌 카드)` 그대로 |
| `tags` | `["링크"]` |
| 파일 | 주소가 글로 적힌 안내 카드(html) — 화면은 열지 않아요 |

**알아보는 조건(`JMGalleryLink.compatOf`) — 모두 맞아야 링크 카드**: ① 종류가 html(이미 `type:'link'`·`url` 칸이 있으면 대상 아님) ② 태그 목록에 「링크」 ③ 출처가 위 글 그대로 ④ `how` 맨 첫 줄이 접두 + https 주소 한 덩어리(앞 공백·뒤 글·둘째 줄 표식은 무시) ⑤ 그 주소가 `problem()`(https만 · 단축 주소 · 위험 확장자 · 개인정보 쿼리 · 아이디/비번 · IP · 길이 …)을 통과. 하나라도 틀리면 **그냥 옛날 html 카드**(회귀 0).

**위조·오탐 방지**: 옛 서버는 글을 한 번 다듬어서(`& < > " '` → 전각) 저장해요. 주소에는 `< > " '` 가 있을 수 없어서(규칙이 거절) `＆`→`&` 만 되돌려요. 선생님이 사용법·설명에 우연히 표식 글자를 쓰면 올릴 때 「에이랩 링크 -」 로 띄어 써서 표식이 못 되게 하고, 표식은 `how` 첫 줄만 읽어요. API 로 직접 위조해도 얻는 건 「규칙을 통과한 https 주소로 가는 새 탭 단추」뿐이고(진짜 링크와 같은 위험), 관리자 심사 화면에도 같은 모양(주소·호스트·새 탭)으로 보여서 심사에서 걸러져요. 본문(html)은 목록·상세·관리자 어디서도 열지 않아요(하루 열기 `JMGallery.apps()` 에서도 제외).

**한계**: 호환 길 주소는 `how` 한도 때문에 **289자까지**(접두 11자 제외 · 한도는 규칙 `limits.maxHow`). 더 길면 화면이 「더 짧은 주소를 써 주세요」 안내. 사용법이 길면 남는 자리만큼만 실려요(올린 뒤 안내 문구에 알려 줘요). 폰 관리자 앱도 `gallery-link.js` 를 스스로 불러와요(`admin/sw.js` 허용 목록 포함).

## 6-2. 링크 「즉시 공개 + 사후 검토」 — 배포됨(2026-12-08, 서버 버전 10)

> **배포됨(2026-12-08, 서버 버전 10)**: 통합본 Code.gs 를 새 버전(10)으로 배포했고 `galRulesUpgrade` 로 규칙 판 4 가 서버와 jm-gallery 에 올라갔어요. 저장소 `weather/notices-backend/Code.gs`·`weather/gallery/rules.json` 은 배포본과 같아요(rules.json sha256 `dc1c407a…503555`). 아래 표의 「서버 배포 필요」 칸이 지금 동작이에요.

> **2026-12-08 갱신**: 이 절의 개념 코드는 `docs/alab-deploy/Code.gs`(통합본)에 실제 코드로 들어갔고 시험했어요(`node tools/alab-deploy-test.js`, 설계 차이: 신고는 이미 있는 `galReport_` 를 쓰고 종류 없는 신고도 받게 보정, 개인정보 모양이 있는 링크는 바로 전시하지 않고 승인으로). 변경점은 `docs/alab-deploy/변경점-요약.md`, 배포 순서는 `docs/alab-deploy/배포-안내.md`.

요구: 링크(및 호환 표식 링크)는 올리자마자 전시하고, 관리자가 나중에 확인해 내려요. html 파일은 지금처럼 승인 뒤 전시.

**지금 서버로 되는 것 / 안 되는 것**
| | 서버 배포 없이(지금) | 서버 배포 필요 |
|---|---|---|
| 올리기 | 링크가 호환 길로 접수 → **승인 대기**(즉시 공개 아님) | 올리자마자 전시 |
| 올린 선생님 안내 | 「아직 전시관에는 보이지 않아요. 관리자가 확인한 뒤에 전시돼요」(거짓 없이) | 서버가 `status:'published'` 로 답하면 「전시관에 걸렸어요」 |
| 내리기 | 관리자 화면 「🔗 최근 올라온 링크」의 「⬇ 내리기」 = 기존 `galleryHide`(비공개) — **이미 동작** | — |
| 일괄 승인 | 관리자가 대기 중인 링크를 하나씩 「승인하고 전시」 | 불필요 |
| 신고 | 단추는 있으나 옛 서버는 `galleryReport` 를 몰라서 「지금은 신고를 받지 못해요, 관리자께 직접 알려 주세요」라고 솔직히 안내 | 신고 건수 기록·관리자 화면 표시 |

**고침안(개념 코드, 같은 잠금 안에서)**
```javascript
/** galUpload_ 의 appendRow 직후(링크 줄일 때만) 부른다. 실패하면 줄은 「대기」로 그대로 남고 응답은 status:'pending' → 화면이 정확히 「관리자 확인 뒤 전시」로 안내해요(되돌릴 것 없음). */
function galAutoPublishLink_(o) {
  var R = galRules_(), tok = galToken_();
  if (galLinkProblem_(o.url, R.rules)) return false;                    // 규칙을 다시 통과해야만(화면을 믿지 않아요)
  var entry = galIndexEntry_(o, R.rules, 'published', R.hash, galThumbPath_(o));
  entry.type = 'link'; entry.kind = 'link'; entry.url = o.url; entry.file = ''; entry.approvedBy = '자동(사후 검토)';
  var commit = galIndexUpdate_(tok, function (idx) { var pos = -1; idx.apps.forEach(function (a, i) { if (a.id === o.id) pos = i; }); if (pos >= 0) idx.apps[pos] = entry; else idx.apps.push(entry); }, '링크 ' + o.id + ' 즉시 공개');
  galSet_(o, { status: GAL_ST.pub, by: '자동', byAt: galNow_(), commit: commit });
  return true;
}
// galUpload_ 끝: var pub = false; if (kind === 'link') { try { pub = galAutoPublishLink_(rowObj); } catch (e) { pub = false; } }
//   return { ok: true, id: id, status: pub ? 'published' : 'pending', message: pub ? '바로 전시했어요.' : '올렸어요. 관리자가 확인한 뒤에 갤러리에 나와요.', ... };
// 호환 표식 카드(옛 html 길)도 같은 규칙으로 자동 공개하려면 tags 에 '링크' · sources == '링크(주소가 글로 적힌 카드)' · how 첫 줄이 '[에이랩링크:v1] ' 일 때만 같은 함수를 부르되, 파일(app.html.txt)을 GitHub 에 올리는 기존 galApprove_ 과정을 그대로 써야 해요(권장: 새 서버의 type:'link' 만 즉시 공개).

/** 신고: 화면이 {action:'galleryReport', id, token} 을 보내요(이름 없음). 기기 열쇠 해시로 같은 기기 중복 제거, 건수만 시트 「갤러리신고」(시각·작품 id·기기해시)에 쌓고 galleryList 줄에 reports 건수를 실어요. */
function galReport_(b) {
  var id = String(b.id || ''), dev = msgHash_(msgTok_(b.token != null ? b.token : b.tok)).slice(0, 16);
  if (!/^[A-Za-z0-9_-]{3,64}$/.test(id)) throw userErr_('bad', '작품 번호가 맞지 않아요.');
  if (msgOver_('gal:rep:' + dev + ':' + msgBucket_('yyyyMMdd'), 20, 90000)) throw userErr_('limit', '오늘은 신고를 더 보낼 수 없어요.');
  var sh = galReportSh_(); // 새 시트 헬퍼(없으면 만들기)
  var rows = sh.getDataRange().getValues(); for (var i = 0; i < rows.length; i++) if (rows[i][1] === id && rows[i][2] === dev) return { ok: true, dup: true };
  sh.appendRow([galNow_(), id, dev]);
  // 선택: 서로 다른 기기 3곳 이상이 신고하면 자동으로 비공개(galHide_ 와 같은 index 갱신) — 되돌리기는 관리자 「다시 공개」
  return { ok: true };
}
// doPost 분기: if (a === 'galleryReport') return galReport_(b);   // 관리자 인증 없음(익명), 위 한도·중복 제거만
```
관리자 화면의 「🔗 최근 올라온 링크」는 서버가 줄마다 `reports`(숫자)를 실어 주면 「⚑ 신고 N건」을 보여 줘요(없으면 안 보여요).

## 7. 확인 못 한 것

- 진짜 Apps Script 에서의 실행(시험은 구글·GitHub 가짜). 특히 `Utilities`·`LockService` 같은 실제 서비스와의 상호작용은 배포 뒤 4번 시험으로 확인해 주세요.
- 허브(`hub/`)의 「에이랩 심사」 화면이 링크 줄을 어떻게 보이는지(허브는 상황판·관리자 앱과 다른 화면이라 이번에 손대지 않았어요. 승인·반려는 서버 동작이 같아서 동작하지만, 미리보기 자리에는 링크 안내가 없어요).
