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
    pruneLog: pruneLog, repeatProblem: repeatProblem, logAdd: logAdd, piiLike: piiLike, stubHtml: stubHtml, hostMatch: hostMatch
  };
});
