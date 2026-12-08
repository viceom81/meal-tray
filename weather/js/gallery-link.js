/*
 * gallery-link.js — 「에이랩」 링크(주소) 올리기의 순수 로직(화면 없음, 브라우저·node 겸용). 2026-12-08
 *
 * 선생님이 html 파일 말고 「인터넷 주소(링크)」로도 작품을 올릴 수 있어요. 규칙은 한 곳(여기)에 모아 두고,
 *   · 올리기 화면(gallery.js) · 목록 카드 그리기 · 관리자 심사 화면(gallery-admin.js) · 시험이 같은 함수를 써요.
 *   · 서버(Code.gs)가 쓸 같은 규칙은 docs/alab-link-server.md 의 galLinkProblem_ 에 그대로 적어 두었어요(서버는 사용자가 배포).
 * 안전 원칙
 *   · https:// 만. javascript: · data: · http: · ftp: · file: · blob: 모두 거절.  주소 모양(URL 해석)·길이(300자)·공백/특수문자 검사.
 *   · 아이디·비밀번호가 든 주소, 포트 번호, localhost·사설/숫자(IP) 주소, 특수 글자(punycode) 주소, 단축 주소(bit.ly 등),
 *     파일 올리기·메신저 초대 사이트, 위험 확장자(.exe .zip .apk …)로 끝나는 주소 → 거절(이유를 쉬운 말로).
 *   · 열 때는 늘 「새 탭」 + rel="noopener noreferrer". 상황판 안 iframe 으로는 절대 넣지 않아요(미리보기·허용 목록 방식 없음).
 *   · 규칙 문서(gallery/rules.json)에 links 칸이 있으면 그 목록이 우선이에요(없으면 아래 기본값). 옛 규칙 문서에서도 그대로 돌아가요.
 * 종류 칸: type 'html' | 'link'. 칸이 없으면(옛 자료) html. 서버가 옛 판이라 type 을 모르면 「호환 길」(stub)로 올려요.
 * 호환 표식(2026-12-08, 서버를 배포하지 않아도 눌러서 열리는 링크 카드가 되게): 호환 길로 올린 안내 카드(html)의 「이렇게 써요(how)」 첫 줄에
 *   `[에이랩링크:v1] https://주소` 를 넣고(COMPAT_PREFIX), 출처(sources)는 COMPAT_SRC, 태그에 「링크」. 목록·상세·관리자 화면은 compatOf() 로 이 표식을 알아보고
 *   새 서버의 type:'link' 카드와 같은 화면(🔗 링크 · 바깥 사이트 새 탭 · 본문(html) 안 열기)으로 보여 줘요. 표식 형식·위조 방지는 docs/alab-link-server.md 「서버 배포 없이 동작하는 방식」.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JMGalleryLink = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DEF = {
    maxLen: 300,
    shorteners: ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'cutt.ly', 'ow.ly', 'buff.ly', 'rebrand.ly', 'shorturl.at', 'vo.la', 'me2.do', 'han.gl', 'url.kr', 'bitly.com', 'rb.gy', 'tiny.cc', 'lnkd.in', 'zrr.kr', 'vvd.bz'],
    blockHosts: ['pastebin.com', 'paste.ee', 'hastebin.com', 'transfer.sh', 'anonfiles.com', 'mega.nz', 'mediafire.com', 'discord.gg', 't.me', 'wa.me', 'kakao.to', 'open.kakao.com', 'line.me', 'invite.kakao.com'],
    blockTlds: ['zip', 'mov', 'xyz', 'top', 'click', 'work', 'gq', 'tk', 'ml', 'cf', 'ga'],
    // 파일 하나를 바로 내려받게 하는 주소(실행 파일·압축·설치 파일 …)는 막아요
    badExt: ['exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'lnk', 'vbs', 'vbe', 'wsf', 'ps1', 'sh', 'bash', 'jar', 'apk', 'ipa', 'dmg', 'pkg', 'deb', 'rpm', 'iso', 'img', 'dll', 'sys', 'reg', 'hta', 'cpl', 'zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'cab', 'alz', 'egg', 'js', 'mjs', 'swf'],
    askKeys: ['password', 'passwd', 'pwd', 'token', 'secret', 'apikey', 'api_key', 'access_token', 'auth', 'session', 'sid', 'key']
  };
  var PRIVACY = '선생님 이름·전화번호·이메일·학급·학생 정보(이름·사진)는 제목이나 설명에 쓰지 마세요. 이 링크는 모든 학교에 전시돼요.';
  var HTTPS_HINT = 'https:// 로 시작하는 공개 페이지만 올릴 수 있어요. 줄인 주소·파일 올리기 사이트·메신저 초대 주소는 안 돼요.';
  var LEAVE_TEXT = '바깥 사이트로 이동해요';
  var LEAVE_DETAIL = '새 탭에서 열려요. 상황판 안에서는 열지 않아요. 돌아오려면 그 탭을 닫으세요.';
  // 규칙 문서에 for 칸이 없는 옛 판일 때, 링크에는 해당하지 않는 항목(html 파일 전용)
  var HTML_ONLY_IDS = ['R-send', 'R-size', 'R-media', 'R-font'];
  // 호환 표식(옛 서버용). 형식을 바꾸면 이미 올라간 카드를 못 알아봐요 — 바꿀 때는 v2 를 새로 만들고 v1 도 계속 읽으세요.
  var COMPAT_PREFIX = '[에이랩링크:v1] ';
  var COMPAT_SRC = '링크(주소가 글로 적힌 카드)';
  var COMPAT_TAG = '링크';
  var DAY_LIMIT = 5; // 이 기기에서 하루에 올릴 수 있는 링크(반복 입력 제한). 서버 한도와 별개로 화면에서 먼저 막아요.
  var KEEP_MS = 86400000;

  function links(rules) { return (rules && rules.links && typeof rules.links === 'object') ? rules.links : {}; }
  function listOf(rules, k) { var l = links(rules)[k]; return Array.isArray(l) ? l : DEF[k]; }
  function hostMatch(host, list) {
    host = String(host || '').toLowerCase().replace(/\.$/, '');
    return (list || []).some(function (h) { h = String(h).toLowerCase(); return host === h || host.slice(-h.length - 1) === '.' + h; });
  }
  function maxLen(rules) { var n = +links(rules).maxLen; return n >= 50 && n <= 1000 ? n : DEF.maxLen; }

  // 앞뒤 공백과 보이지 않는 글자를 지우고, 「Https://」처럼 대문자로 시작한 첫 글자만 소문자로 맞춰요(그 밖은 그대로).
  function normalize(u) {
    u = String(u == null ? '' : u).replace(/[​-‍⁠﻿]/g, '').trim();
    return u.replace(/^https:\/\//i, 'https://');
  }
  // 문제가 있으면 쉬운 말 한 줄, 없으면 ''.
  function problem(u, rules) {
    var raw = String(u == null ? '' : u);
    u = normalize(raw);
    var max = maxLen(rules);
    if (!u) return '주소를 넣어 주세요.';
    if (u.length > max) return '주소가 너무 길어요(' + max + '자까지).';
    if (/^(?:javascript|data|vbscript|file|blob|about|ftp|intent|mailto|tel|sms):/i.test(u)) return '이 주소는 쓸 수 없어요. https:// 로 시작하는 인터넷 페이지 주소만 넣어 주세요.';
    if (/[\s\u0000-\u001f\u007f\\<>"'`{}|^]/.test(u)) return '주소에 띄어쓰기나 특수 글자가 있어요.';
    if (/^http:\/\//i.test(u)) return 'http:// 주소는 안전하지 않아서 올릴 수 없어요. https:// 주소를 올려 주세요.';
    if (u.indexOf('https://') !== 0) return '주소는 https:// 로 시작해야 해요.';
    var x; try { x = new URL(u); } catch (e) { return '주소 모양이 맞지 않아요.'; }
    if (x.protocol !== 'https:') return '주소는 https:// 로 시작해야 해요.';
    if (x.username || x.password) return '주소에 아이디·비밀번호가 들어 있어요.';
    if (x.port && x.port !== '443') return '특수한 포트 번호가 있는 주소는 올릴 수 없어요.';
    var h = x.hostname.toLowerCase().replace(/\.$/, '');
    if (h.indexOf('.') < 0 || h === 'localhost' || /\.(?:local|localhost|internal|lan|home|corp|intranet)$/.test(h)) return '인터넷에 공개된 주소만 올릴 수 있어요.';
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h) || h.indexOf(':') >= 0 || /^\[/.test(h)) return '숫자(IP) 주소는 올릴 수 없어요. 이름이 있는 주소를 써 주세요.';
    if (/(?:^|\.)xn--/.test(h)) return '이름이 특수 글자로 바뀐 주소는 올릴 수 없어요. 관리자에게 알려 주세요.';
    if (links(rules).blockShorteners !== false && hostMatch(h, listOf(rules, 'shorteners'))) return '줄인 주소(bit.ly 같은 것)는 어디로 가는지 알 수 없어서 올릴 수 없어요. 원래 주소를 올려 주세요.';
    if (hostMatch(h, listOf(rules, 'blockHosts'))) return '이 사이트의 주소는 올릴 수 없어요(파일 올리기·메신저 초대 주소).';
    var tld = h.slice(h.lastIndexOf('.') + 1);
    if (listOf(rules, 'blockTlds').indexOf(tld) >= 0) return '이 주소 끝(.' + tld + ')은 위험한 사이트가 많아서 올릴 수 없어요. 관리자에게 알려 주세요.';
    var pm = /\.([A-Za-z0-9]{1,5})$/.exec(x.pathname.replace(/\/+$/, ''));
    if (pm && DEF.badExt.indexOf(pm[1].toLowerCase()) >= 0) return '파일을 바로 내려받는 주소(.' + pm[1].toLowerCase() + ')는 올릴 수 없어요. 그 파일이 있는 설명 페이지 주소를 올려 주세요.';
    var q = x.search ? x.search.slice(1).split('&') : [];
    for (var i = 0; i < q.length; i++) { var k = decodeURIComponent((q[i].split('=')[0] || '').replace(/\+/g, ' ')).toLowerCase(); if (k && DEF.askKeys.indexOf(k) >= 0 && (q[i].split('=')[1] || '')) return '주소 뒤쪽에 비밀번호·열쇠처럼 보이는 부분(' + k + '=)이 있어요. 그 부분을 지운 주소를 올려 주세요.'; }
    return '';
  }
  // 막지는 않지만 알려 줄 것(글 목록). 주소가 problem 이 없을 때 호출해요.
  function notes(u) {
    var out = [], x; u = normalize(u);
    try { x = new URL(u); } catch (e) { return out; }
    var h = x.hostname.toLowerCase();
    if (/^(?:docs|drive|sites|forms|classroom)\.google\.com$/.test(h) || h === 'padlet.com' || /\.padlet\.com$/.test(h) || /(?:^|\.)canva\.com$/.test(h) || /(?:^|\.)notion\.so$/.test(h) || /(?:^|\.)notion\.site$/.test(h))
      out.push('공유 설정을 「링크가 있는 모든 사용자」로 해야 다른 선생님이 열 수 있어요.');
    if (/\.pdf$/i.test(x.pathname)) out.push('PDF 파일 주소예요. 열면 파일이 바로 보이거나 내려받아져요.');
    if (x.hash && x.hash.length > 1 && /(?:token|key|pass)/i.test(x.hash)) out.push('주소 뒤쪽(#)에 열쇠처럼 보이는 글자가 있어요. 확인해 주세요.');
    return out;
  }
  function hostOf(u) { try { return new URL(normalize(u)).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return ''; } }
  // 올려도 되는 주소(바로 href 에 쓸 수 있는 글). 문제가 있으면 ''.
  function clean(u, rules) { u = normalize(u); return problem(u, rules) ? '' : u; }
  // 같은 주소를 겹쳐 올리는지 보려고 꼴을 맞춘 열쇠(소문자 호스트·끝 / 한 개·#뒤 제외)
  function sameKey(u) { try { var x = new URL(normalize(u)); return (x.hostname.toLowerCase().replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + x.search).slice(0, 300); } catch (e) { return ''; } }

  // 종류: 칸이 없거나 이상하면 html (옛 자료 호환). 서버가 kind 칸(index.json)으로 내보내도 읽어요.
  function typeOf(card) { return card && (card.type === 'link' || card.kind === 'link') ? 'link' : 'html'; }
  function isLinkCard(card, rules) { return typeOf(card) === 'link' && !!clean(card && card.url, rules); }
  // 규칙 항목이 이 종류(html|link)에 해당하나? it.for 가 있으면 그것, 없으면 (옛 판) 링크에 안 맞는 id 만 뺌.
  function itemApplies(it, type) {
    if (!it) return false;
    if (it['for']) return it['for'] === (type === 'link' ? 'link' : 'html');
    return type === 'link' ? HTML_ONLY_IDS.indexOf(it.id) < 0 : true;
  }

  /* ── 호환 표식 ── 옛 서버는 글을 한 번 다듬어서 저장해요(&→＆ · < > " ' 도 전각 글자로). 주소에는 < > " ' 가 없으니(problem 이 거절) & 만 되돌리면 돼요. */
  // 표식이 들어간 「이렇게 써요」 글(옛 서버의 how 한도 max 안에서). 주소가 너무 길어 못 넣으면 ''. rest 는 선생님이 적은 사용법(남는 자리만큼만).
  function compatMaxUrl(maxHow) { return (+maxHow || 300) - COMPAT_PREFIX.length; }
  function compatCarries(url, maxHow) { url = normalize(url); return !!url && url.length <= compatMaxUrl(maxHow) && !/[＆＜＞“”‘’]/.test(url); }
  function compatHow(url, rest, maxHow) {
    var max = +maxHow || 300; url = normalize(url);
    if (!compatCarries(url, max)) return '';
    var head = COMPAT_PREFIX + url, room = max - head.length - 1, r = neutralize(rest).trim();
    if (r && room > 0) { r = r.slice(0, room); return head + '\n' + r; }
    return head;
  }
  // 선생님이 쓴 글(설명·사용법)에 표식 글자가 우연히(또는 일부러) 들어 있으면 「에이랩 링크」 로 띄어 써서 표식이 되지 않게 해요.
  function neutralize(t) { return String(t == null ? '' : t).replace(/\[\s*에이랩\s*링크\s*:/g, '[에이랩 링크 -'); }
  // 목록 카드/관리자 줄(rec: {type,kind,url,tags,sources,how})이 호환 표식 링크 카드인가. 맞으면 { url, how(표식 줄을 뺀 사용법) }, 아니면 null.
  // 모두 맞아야 해요: ① 종류가 html(새 서버가 직접 type:'link' 로 준 카드는 대상이 아님) ② 태그에 「링크」 ③ 출처가 COMPAT_SRC 그대로
  //   ④ how 의 맨 첫 줄이 정확히 COMPAT_PREFIX + https 주소 한 덩어리 ⑤ 그 주소가 problem() 규칙(https·단축주소·위험 확장자 …)을 통과. 하나라도 틀리면 그냥 html 카드예요.
  function compatOf(rec, rules) {
    if (!rec || typeof rec !== 'object' || typeOf(rec) !== 'html' || rec.url) return null;
    if (!Array.isArray(rec.tags)) return null;
    var tags = rec.tags.map(String);
    if (tags.indexOf(COMPAT_TAG) < 0) return null;
    if (String(rec.sources == null ? '' : rec.sources).trim() !== COMPAT_SRC) return null;
    var how = String(rec.how == null ? '' : rec.how).replace(/\r/g, ''), nl = how.indexOf('\n'), first = nl < 0 ? how : how.slice(0, nl);
    if (first.indexOf(COMPAT_PREFIX) !== 0) return null;
    var u = first.slice(COMPAT_PREFIX.length).replace(/＆/g, '&');
    if (!u || /\s/.test(u) || u !== normalize(u) || u.indexOf('https://') !== 0 || problem(u, rules)) return null;
    return { url: u, how: nl < 0 ? '' : how.slice(nl + 1).replace(/^\n+/, '') };
  }

  // 반복 입력 제한(이 기기, 하루): 기록은 [{k, t}] — 같은 주소 두 번·하루 DAY_LIMIT 개 넘기기 막음
  function pruneLog(log, now) { now = now || Date.now(); return (Array.isArray(log) ? log : []).filter(function (e) { return e && typeof e.k === 'string' && now - (+e.t || 0) < KEEP_MS; }).slice(-30); }
  function repeatProblem(log, u, now) {
    var l = pruneLog(log, now), k = sameKey(u);
    if (k && l.some(function (e) { return e.k === k; })) return '같은 주소를 오늘 이미 올렸어요.';
    if (l.length >= DAY_LIMIT) return '오늘은 링크를 ' + DAY_LIMIT + '개까지만 올릴 수 있어요. 내일 다시 올려 주세요.';
    return '';
  }
  function logAdd(log, u, now) { var l = pruneLog(log, now); l.push({ k: sameKey(u), t: now || Date.now() }); return l.slice(-30); }

  // 제목·설명에 개인정보처럼 보이는 것(전화·이메일·주민번호 모양)이 있나(막지 않고 안내만 해요)
  function piiLike(text) {
    text = String(text == null ? '' : text);
    if (/\d{6}\s?-\s?[1-4]\d{6}/.test(text)) return '주민등록번호처럼 보이는 숫자가 있어요.';
    if (/01[016789][- .]?\d{3,4}[- .]?\d{4}/.test(text)) return '전화번호처럼 보이는 숫자가 있어요.';
    if (/[A-Za-z0-9._%+-]{1,40}@[A-Za-z0-9-]{1,40}\.[A-Za-z]{2,}/.test(text)) return '이메일 주소처럼 보이는 글자가 있어요.';
    return '';
  }

  function escHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* 옛 서버(링크 종류를 모르는 판)용 호환 길: 서버는 html 파일 하나만 받으므로, 이름·설명·주소가 글자로만 적힌 작은 안내 페이지를 만들어 올려요.
     스크립트·바깥 연결·클릭 이동이 없는 글자뿐인 페이지라 격리 창에서 열려도 안전해요(주소는 눌러서 가지 않고 읽고 따라 적게만 해요). 서버의 자동 점검에 걸릴 말(바깥 주소를 불러오는 태그)도 없어요. */
  function stubHtml(meta) {
    meta = meta || {};
    return '<!DOCTYPE html>\n<html lang="ko"><head><meta charset="utf-8"><title>' + escHtml(meta.title) + '</title></head>' +
      '<body style="font-family:sans-serif;margin:40px;font-size:30px;line-height:1.6;background:#E8F4FD;color:#222">' +
      '<h1 style="font-size:44px;margin:0 0 12px">' + escHtml(meta.title) + '</h1>' +
      '<p>' + escHtml(meta.desc) + '</p>' +
      '<p style="background:#fff;border:4px solid #8CC4EA;border-radius:20px;padding:18px 24px"><b>링크(인터넷 주소)</b><br>' + escHtml(meta.url) + '</p>' +
      '<p style="font-size:24px;color:#555">이 작품은 링크예요. 위 주소를 크롬 같은 인터넷 창의 주소칸에 적어서 열어 보세요.</p></body></html>';
  }

  return {
    DEF: DEF, PRIVACY: PRIVACY, HTTPS_HINT: HTTPS_HINT, LEAVE_TEXT: LEAVE_TEXT, LEAVE_DETAIL: LEAVE_DETAIL, DAY_LIMIT: DAY_LIMIT, HTML_ONLY_IDS: HTML_ONLY_IDS,
    normalize: normalize, problem: problem, notes: notes, hostOf: hostOf, clean: clean, sameKey: sameKey, typeOf: typeOf, isLinkCard: isLinkCard, itemApplies: itemApplies,
    COMPAT_PREFIX: COMPAT_PREFIX, COMPAT_SRC: COMPAT_SRC, COMPAT_TAG: COMPAT_TAG, compatHow: compatHow, compatCarries: compatCarries, compatMaxUrl: compatMaxUrl, compatOf: compatOf, neutralize: neutralize,
    pruneLog: pruneLog, repeatProblem: repeatProblem, logAdd: logAdd, piiLike: piiLike, stubHtml: stubHtml, hostMatch: hostMatch
  };
});
