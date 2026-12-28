/*
 * dayopen.js — 「하루 열기」 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 아침 1교시에 담임이 하는 하루 루틴(오늘 날짜 → 시간표 → 날씨 → 하루 일과 …)을 상황판의 여러 프로그램을 차례대로 이어서 열어 줘요.
 *   · 하단 바(정이·무니 메뉴) 「하루 열기」 → 창: 위에 칸 줄(1·2·3… 칸마다 고른 프로그램), 아래에 「시작」 · 「바꾸기」.
 *   · 바꾸기(PIN 없음 — 담임이 자기 교실 칠판에서 바로): 칸 수(1~10), 빈 칸(+) → 프로그램 고르기 판, 칸을 눌러 고른 뒤 앞으로/뒤로·다른 것·비우기,
 *     칸을 끌어서(0.2초 누르기 또는 8px 끌기) 순서 바꾸기 · 키보드 Alt+←/→ (아래 「칸을 끌어서 순서 바꾸기」),
 *     「처음 예시로」, 「하루 열기 시간 알림」(기본 꺼짐, 시각 설정 — 그 시각부터 15분 동안 정이·무니 위에 안내 칩).
 *   · 시작: 1번 프로그램을 열고, 무대 맨 아래에 진행 띠(「하루 열기 2/4 · 시간표」, 칸 그림, ◀ 이전 · 다음 ▶ · 끝내기)를 띄워요.
 *     프로그램 창은 진행 띠를 가리지 않게 90% 크기로 위쪽에 보여요(창 안 배치·좌표는 그대로). 창을 닫거나 「다음」을 누르면 다음 프로그램.
 *     마지막이 끝나면 정이·무니 「오늘 하루를 시작해요!」 칭찬 화면(4초, 누르면 닫혀요).
 *   · 진행 중에는 .sg-ov 표시(#doMark)를 켜 두어 쉬는 시간 안내창·엉덩이 쿵·공부 시간 준비·쉬는 시간 할 일·점심 영상 창이 끼어들지 않아요
 *     (그 창들의 blocked() 가 .sg-ov 를 봐요). 단, 「공부 시간에 해야 할 일」·「쉬는 시간에 해야 할 일」 칸에서는 그 창 자체를 미리보기로 띄워야 해서 그 칸 동안만 꺼요.
 *     새 판 자동 새로고침도 진행 중엔 기다려요(app.js vcBusy 'dayopen'). 20분 동안 아무도 안 만지면 저절로 끝나요.
 *   · 동요·양치 영상은 진행 중엔 브라우저 전체 화면 대신 창 가득으로 재생해요(진행 띠가 보이게 — song-break.js·lunch-break.js fsReq 가 JMDayOpen.noFs() 를 봐요).
 *   · 인터넷 사이트: 고르기 판 「인터넷 사이트」 → 주소(http/https만)·칸 이름·열기 방식(자동 판단) → 칸에 넣기. 내 사이트 목록(최근 20개)에서 다시 고르기·지우기.
 *     실행 때는 상황판 안 창(iframe)으로 — 유튜브는 embed(nocookie)로 바꿔 재생, 막힌 사이트는 「새 탭으로 열기」(자세한 규칙은 아래 「인터넷 사이트 칸」).
 *   · 묶음: 반마다 순서를 5개까지 이름 붙여 저장(창 위쪽 묶음 줄 — ★ 기본 묶음으로 열려요, 새 묶음·이름 바꾸기·복제·지우기, 알림도 묶음마다).
 * 저장(기기별·반별): localStorage 'jm-weather.dayopen' { v:2, classes:{ 반 키:{ sets:[{ id, name, slots:[프로그램 id | { t:'site', u, n, ic? } | { t:'gal', id, n } | null], remind:{ on, time:'HH:MM' } }], current, def } } }
 *   (v1 { v:1, slots, remind } 은 첫 묶음 「아침 열기」로 옮기고 'jm-weather.dayopen.v1' 에 남겨요) · 'jm-weather.dayopen.chip' = 오늘 알림 칩을 닫은/누른 묶음 { d, ids }
 *   · 'jm-weather.dayopen.sites' = 내 사이트 목록 [{ u, n, tab }] — 주소는 이 기기에만(서버로 보내지 않아요)
 * 사용 기록: popup:dayopen(창 — usage-log 가 공용 창 이름으로 자동) · btn:dayopen_start · btn:dayopen_next · btn:dayopen_prev · btn:dayopen_stop · activity:dayopen_done · popup:dayopen_meal(급식 앱 안 창)
 *   · popup:dayopen_site(사이트 안 창) · btn:dayopen_site_tab(사이트 새 탭) — 주소·사이트 이름은 기록하지 않아요
 * 점검: ?dayopen=open(창 바로 열기) · ?dayopen=edit(바꾸기 화면) · ?dayopen=run(바로 시작) · JMDayOpen.state()
 */
(function (global) {
  'use strict';
  var LS = 'jm-weather.dayopen', CHIP = 'jm-weather.dayopen.chip';
  var MINN = 1, MAXN = 10, BAND = 108, IDLE_END = 20 * 60000;
  var DEF = ['calendar', 'timetable', 'weather', 'daily'];
  var IC = 'bar/icons/';
  var Q = new URLSearchParams(global.location ? global.location.search : '');

  function B() { return global.JMBoard || {}; }
  function V(u) { return B().V ? B().V(u) : u; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function chime() { try { if (B().chime) B().chime(); } catch (e) {} }
  function speak(t) { try { if (B().speak) B().speak(t); } catch (e) {} }
  function mascot() { try { return B().bubbleImg ? B().bubbleImg() : 'img/mascot/mascot_idle.png'; } catch (e) { return 'img/mascot/mascot_idle.png'; } }
  function nowD() { return B().now ? B().now() : new Date(); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function click(sel) { var el = document.querySelector(sel); if (el) try { el.click(); } catch (e) {} return !!el; }
  var X = '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var PLAY = '<svg viewBox="0 0 24 24" width="54" height="54" aria-hidden="true"><path d="M8 5.2v13.6c0 .8.9 1.3 1.6.9l10.6-6.8a1.05 1.05 0 0 0 0-1.8L9.6 4.3C8.9 3.9 8 4.4 8 5.2z" fill="currentColor"/></svg>';
  var L_ARR = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var R_ARR = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  var GRIP = '<svg class="do-grip" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.9"/><circle cx="15" cy="6" r="1.9"/><circle cx="9" cy="12" r="1.9"/><circle cx="15" cy="12" r="1.9"/><circle cx="9" cy="18" r="1.9"/><circle cx="15" cy="18" r="1.9"/></svg>';
  var CHEV = '<svg class="do-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  // ───────── 고를 수 있는 프로그램(코드에서 실제로 열 수 있는 것만) ─────────
  // open(): 열기(못 열면 false) · 닫힘 감지: busy() — 공용 창(JMBoard.modalName)·활동 창(.jmcal .jmof .jmwq)·.sg-ov 창(급식판 차리기·급식 앱 안 창)·전체 화면 영상(#songFs #lunchFs)
  //   + card(미리보기 창: 공부 시간·쉬는 시간 할 일) · avail(): 지금 못 쓰는 까닭('' 이면 쓸 수 있음)
  // 프로그램 목록은 js/activities.js 의 「활동 등록부」(JMActivities)를 읽어요 — 여기에 따로 적어 둔 목록은 없어요.
  //   (등록부 파일이 없을 때를 위한 아주 작은 대용품: 아무것도 못 열고, 저장된 id 만 지켜 줘요)
  var REG = global.JMActivities || (function () {
    var m = {}, a = [];
    return { register: function (d) { if (d && d.id) { m[d.id] = Object.assign({ kind: 'activity', group: '기타', needs: [], order: 1000 }, d); if (a.indexOf(d.id) < 0) a.push(d.id); } return m[d.id]; },
      get: function (id) { return m[id] || null; }, list: function (o) { o = o || {}; return a.map(function (k) { return m[k]; }).filter(function (x) { return (!o.group || x.group === o.group) && (!o.kind || x.kind === o.kind); }); },
      why: function (e) { try { return e && e.avail ? e.avail() || '' : ''; } catch (x) { return ''; } }, onChange: function () {} };
  })();
  function progList() { return REG.list(); }
  var VALID_ID = /^[A-Za-z0-9_-]{1,40}$/;
  function unknownProg(id) { return { id: id, name: '다른 활동', sub: '', icon: 'btn_site.svg', group: '', kind: 'activity', avail: function () { return '지금 쓸 수 없어요'; }, open: function () { return false; } }; }
  function regOf(id) { return REG.get(id) || (VALID_ID.test(id) && id !== 'site' && id !== 'gal' ? unknownProg(id) : null); }
  function availOf(p) { try { if (!p) return ''; if (p.avail && !p.needs) return p.avail() || ''; return REG.why ? REG.why(p) : ''; } catch (e) { return ''; } }
  // 급식 앱 안 창(openMeal)은 이 파일이 갖고 있어서 여기서 등록해요(급식 묶음)
  REG.register({ id: 'meal', name: '오늘의 급식', sub: '급식판 학습지', icon: 'btn_meal.png', group: '급식', kind: 'view', order: 70, open: function () { return openMeal(); } });
  function shortName(p) { return p.short || p.name; }

  // ───────── 인터넷 사이트 칸(선생님이 넣은 주소) ─────────
  // 칸 값: 프로그램 id(문자열) 또는 { t:'site', u:주소, n:칸 이름('' 이면 도메인) }. 같은 사이트를 여러 칸에, 10칸 모두 사이트도 돼요.
  // 내 사이트 목록: localStorage 'jm-weather.dayopen.sites' [{ u, n, tab }] 최근 것이 앞, 20개까지(이 기기에만, 서버로 보내지 않아요).
  //   tab:1 = 상황판 안에서 안 보여 「새 탭으로」를 누른 적 있음 → 다음부터 바로 새 탭 안내.
  // 열기 방식(자동 판단 — 네트워크로 미리 알아보지 않고 주소 모양만 봐요):
  //   yt   유튜브 영상·쇼츠·라이브·재생목록 주소 → youtube-nocookie embed 로 바꿔 상황판 안 창에서 재생
  //   gdoc 구글 문서·슬라이드·시트·드라이브 파일 → /preview(설문은 embedded=true), 게시한 문서는 그대로 → 안 창
  //   tab  다른 화면 안에 넣기를 막는 것으로 알려진 사이트(BLOCK) · https 상황판에서 http:// 주소 · 지난번에 안 보였던 주소 → 새 탭 단추
  //   frame 그 밖 → 안 창으로 열어 보고, 6초 안에 load 가 안 오거나(막힘·느림) 같은 출처인데 막힌 문서(contentDocument null)·빈 문서면 「새 탭으로 열기」 판.
  //         (다른 출처 사이트가 X-Frame-Options·CSP 로 막아도 브라우저는 load 를 보내고 막혔는지 알려 주지 않아요 → 머리줄의 「안 보이면 새 탭으로」가 늘 있어요)
  var SITES = 'jm-weather.dayopen.sites', MAXSITES = 20, NAMEMAX = 20, LOAD_WAIT = 6000;
  var BLOCK = ['google.com', 'google.co.kr', 'youtube.com', 'naver.com', 'naver.me', 'daum.net', 'kakao.com', 'facebook.com', 'instagram.com', 'threads.net', 'x.com', 'twitter.com',
    'tiktok.com', 'github.com', 'linkedin.com', 'reddit.com', 'amazon.com', 'coupang.com', 'netflix.com', 'chatgpt.com', 'openai.com', 'claude.ai', 'notion.so', 'office.com', 'live.com', 'microsoftonline.com'];
  var MODE_TAG = { yt: '유튜브', gdoc: '문서', frame: '안 창', tab: '새 탭' };
  function hostIn(h, list) { return list.some(function (d) { return h === d || h.slice(-d.length - 1) === '.' + d; }); }
  function cleanName(n) { return String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAMEMAX); }
  function ytSecs(t) {
    if (/^\d+s?$/.test(t)) return parseInt(t, 10);
    var m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t || ''); return m && t ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : 0;
  }
  function ytEmbed(u) {
    var h = u.hostname.replace(/^(www|m|music)\./, ''), p = u.pathname, id = '', list = u.searchParams.get('list') || '', m;
    if (h === 'youtu.be') id = p.split('/')[1] || '';
    else if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
      if (p === '/watch') id = u.searchParams.get('v') || '';
      else if ((m = /^\/(?:shorts|live|embed|v)\/([^\/?#]+)/.exec(p))) id = m[1];
      else if (p !== '/playlist') return '';
    } else return '';
    if (id === 'videoseries') id = '';
    if (id && !/^[A-Za-z0-9_-]{6,20}$/.test(id)) return '';
    if (list && !/^[A-Za-z0-9_-]{2,64}$/.test(list)) list = '';
    if (!id && !list) return '';
    var q = 'autoplay=1&rel=0&playsinline=1';
    if (!id) return 'https://www.youtube-nocookie.com/embed/videoseries?list=' + list + '&' + q;
    var s = ytSecs(u.searchParams.get('t') || u.searchParams.get('start') || '');
    return 'https://www.youtube-nocookie.com/embed/' + id + '?' + q + (list ? '&list=' + list : '') + (s ? '&start=' + s : '');
  }
  function gEmbed(u) {
    var h = u.hostname, p = u.pathname, m;
    if (h === 'docs.google.com') {
      if ((m = /^\/forms\/d\/e\/([\w-]{10,})\/viewform/.exec(p))) return 'https://docs.google.com/forms/d/e/' + m[1] + '/viewform?embedded=true';
      if ((m = /^\/presentation\/d\/e\/([\w-]{10,})\/(pub|embed)/.exec(p))) return 'https://docs.google.com/presentation/d/e/' + m[1] + '/embed';
      if (/^\/(document|spreadsheets)\/d\/e\/[\w-]{10,}\/pub/.test(p)) return u.href;
      if ((m = /^\/(document|presentation|spreadsheets)\/d\/([\w-]{10,})/.exec(p))) return 'https://docs.google.com/' + m[1] + '/d/' + m[2] + '/preview';
    }
    if (h === 'drive.google.com' && (m = /^\/file\/d\/([\w-]{10,})/.exec(p))) return 'https://drive.google.com/file/d/' + m[1] + '/preview';
    return '';
  }
  function siteMode(u) {
    var h = u.hostname, e, tab = { k: 'tab', label: '새 탭으로 열어요' };
    if (hostIn(h, ['youtube.com', 'youtu.be', 'youtube-nocookie.com'])) {
      if ((e = ytEmbed(u))) return { k: 'yt', src: e, label: '유튜브 영상 · 상황판 안에서 재생해요', why: '추적 쿠키를 덜 쓰는 재생 화면(youtube-nocookie)으로 바꿔서 열어요' };
      return Object.assign(tab, { why: '유튜브는 영상·쇼츠·재생목록 주소만 상황판 안에서 재생돼요' });
    }
    if (global.location && location.protocol === 'https:' && u.protocol === 'http:') return Object.assign(tab, { why: 'http:// 주소는 보안 때문에 상황판 안에서 열리지 않아요' });
    if ((e = gEmbed(u))) return { k: 'gdoc', src: e, label: '구글 문서 미리보기 · 상황판 안 창', why: '링크 공유(링크가 있는 모든 사용자)가 켜져 있어야 보여요' };
    if (hostIn(h, BLOCK)) return Object.assign(tab, { why: '이 사이트는 다른 화면 안에 넣는 것을 막아 두었어요' });
    var f = siteFind(u.href); if (f && f.tab) return Object.assign(tab, { learned: true, why: '지난번에 상황판 안에서 안 보였어요' });
    return { k: 'frame', src: u.href, label: '상황판 안 창으로 열어 봐요', why: '안 보이면 「새 탭으로 열기」 단추가 나와요' };
  }
  // 주소 확인: 앞뒤 빈칸·따옴표·꺾쇠를 떼고, http(s) 가 없으면 https:// 를 붙여요. javascript: data: file: 등 다른 방식은 거절.
  function parseSite(raw) {
    var s = String(raw == null ? '' : raw).trim().replace(/^[<"'“‘「『(]+|[>"'”’」』)]+$/g, '').trim(), bad = function (m) { return { ok: false, err: m }; };
    if (!s) return bad('사이트 주소를 넣어 주세요');
    if (/\s/.test(s)) { var mm = /https?:\/\/[^\s<>"']+/i.exec(s); if (!mm) return bad('주소에 띄어쓰기가 있어요. 주소창의 주소를 그대로 복사해 붙여 주세요'); s = mm[0]; }
    var hostPort = /^[a-z0-9-]+(\.[a-z0-9-]+)*:\d+([\/?#]|$)/i.test(s);
    var sc = hostPort ? null : /^([a-z][a-z0-9+.-]*):/i.exec(s);
    if (sc && !/^https?$/i.test(sc[1])) return bad('「' + sc[1].toLowerCase().slice(0, 16) + ':」 주소는 넣을 수 없어요. http:// 나 https:// 로 시작하는 주소만 돼요');
    if (!sc) {
      if (/^\/\//.test(s)) s = 'https:' + s;
      else if (hostPort || /^(localhost|[^\s\/?#:.@]+(\.[^\s\/?#:.@]+)+)([\/?#:]|$)/i.test(s)) s = 'https://' + s;
      else return bad('주소 모양이 아니에요. 주소창의 주소를 그대로 복사해 붙여 주세요');
    }
    if (s.length > 2048) return bad('주소가 너무 길어요');
    var u; try { u = new URL(s); } catch (e) { return bad('주소 모양이 아니에요. 주소창의 주소를 그대로 복사해 붙여 주세요'); }
    if (!/^https?:$/.test(u.protocol) || !u.hostname) return bad('http:// 나 https:// 로 시작하는 주소만 돼요');
    if (u.username || u.password) return bad('아이디·비밀번호가 들어간 주소는 넣을 수 없어요');
    if (global.location && u.origin === location.origin && /\/weather\/?(index\.html)?$/.test(u.pathname)) return bad('상황판 자기 자신은 칸에 넣을 수 없어요');
    return { ok: true, url: u.href, host: u.hostname.replace(/^www\./, ''), mode: siteMode(u) };
  }
  function shortUrl(s) {
    var t = s; try { var u = new URL(s); t = u.host.replace(/^www\./, '') + (u.pathname === '/' ? '' : u.pathname) + u.search; } catch (e) {}
    return t.length > 46 ? t.slice(0, 44) + '…' : t;
  }
  function okUrl(s) { try { var u = new URL(s); return /^https?:$/.test(u.protocol) && !u.username && !u.password && s.length <= 2048; } catch (e) { return false; } }
  function sitesLoad() {
    var a = null; try { a = JSON.parse(localStorage.getItem(SITES) || '[]'); } catch (e) {}
    if (!Array.isArray(a)) return [];
    var seen = {};
    return a.filter(function (x) { if (!x || typeof x.u !== 'string' || seen[x.u] || !okUrl(x.u)) return false; seen[x.u] = 1; return true; })
      .slice(0, MAXSITES).map(function (x) { return { u: x.u, n: cleanName(x.n), tab: x.tab === 1 ? 1 : 0 }; });
  }
  function sitesSave(a) { try { localStorage.setItem(SITES, JSON.stringify(a.slice(0, MAXSITES))); } catch (e) {} }
  function siteFind(u) { return sitesLoad().filter(function (x) { return x.u === u; })[0] || null; }
  function siteRemember(u, n) { // 맨 앞으로(이미 있으면 이름만 새로) — 21번째부터는 오래된 것이 빠져요
    var a = sitesLoad(), old = null;
    a = a.filter(function (x) { if (x.u === u) { old = x; return false; } return true; });
    a.unshift({ u: u, n: cleanName(n), tab: old ? old.tab : 0 }); sitesSave(a);
  }
  function siteMarkTab(u, on) { var a = sitesLoad(); a.forEach(function (x) { if (x.u === u) x.tab = on ? 1 : 0; }); sitesSave(a); }
  // 칸 그림(선택): ic = bar/icons 안 파일 이름(하루 고치기 「＋ 새 사이트」에서 고른 그림 · 에이랩 바깥 카드는 btn_gallery.svg). 없으면 사이트 기본 그림. 여는 방식과는 상관없어요.
  function siteIc(f) { return typeof f === 'string' && /^[A-Za-z0-9_.-]{1,60}$/.test(f) && !/\.\./.test(f) ? f : ''; }
  function siteProg(s) {
    var info = parseSite(s.u); if (!info.ok) return null;
    return { id: 'site', site: { u: info.url, n: s.n || '' }, info: info, name: s.n || info.host, sub: s.n ? info.host : (info.mode.k === 'yt' ? '유튜브 영상' : '인터넷 사이트'),
      icon: siteIc(s.ic) || 'btn_site.svg', open: function () { return openSite(this); } };
  }
  // 에이랩(jm-gallery) 프로그램 칸: { t:'gal', id, n } — 실행은 갤러리와 같은 격리 창(sandbox)에서, 파일은 JMGallery.loadHtml 이 갤러리와 같은 검사로 받아요
  function isGal(v) { return !!(v && typeof v === 'object' && v.t === 'gal' && typeof v.id === 'string' && /^[\w-]{1,64}$/.test(v.id)); }
  function galProg(v) {
    return { id: 'gal', gal: { id: v.id, n: cleanName(v.n) }, name: cleanName(v.n) || '에이랩 프로그램', sub: '에이랩 프로그램', icon: 'btn_gallery.svg',
      avail: function () { return global.JMGallery && JMGallery.loadHtml ? '' : '에이랩을 쓸 수 없어요'; }, open: function () { return openGal(this); } };
  }
  function isSite(v) { return !!(v && typeof v === 'object' && v.t === 'site'); }
  // 오늘만 칸(config todayBoard 의 dayopen: 그날 from~until 동안): 저장된 묶음(LS)은 건드리지 않고 기본 창 칸 줄 맨 앞·실행 순서 1번에만 임시로 끼워요.
  //   사이트 칸 규칙 그대로(구글 미트처럼 BLOCK 목록 주소는 「새 탭으로 열기」). 점검: ?date=그날&time=11:59
  function todayExtra() {
    try {
      var tb = global.WEATHER_CONFIG && WEATHER_CONFIG.todayBoard; if (!tb || tb.enabled === false) return null;
      var d = nowD(), day = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), m = d.getHours() * 60 + d.getMinutes();
      var hm = function (x) { var r = /^(\d{1,2}):(\d{2})$/.exec(x || ''); return r ? (+r[1]) * 60 + (+r[2]) : null; };
      var b = (tb.boards || []).filter(function (x) { var o = x && x.dayopen; if (!o || x.date !== day || !x.link) return false; var a = hm(o.from || '00:00'), z = hm(o.until); return a != null && z != null && m >= a && m < z; })[0];
      if (!b) return null;
      var p = siteProg({ t: 'site', u: b.link, n: b.dayopen.name || '오늘만' }); if (!p) return null;
      p.today = true; return p;
    } catch (e) { return null; }
  }
  function progOf(v) { return !v ? null : typeof v === 'string' ? regOf(v) : isSite(v) ? siteProg(v) : isGal(v) ? galProg(v) : null; }

  // ───────── 저장(기기별) ─────────
  function firstClass() {
    try {
      var course = global.Notices && Notices.view ? Notices.view().course : '초등';
      var T = global.Bell ? Bell.table(course === '전체' ? '초등' : course) : [];
      var r = T.filter(function (x) { return x.kind === 'class'; })[0];
      if (r) return pad(Math.floor(r.from / 60)) + ':' + pad(r.from % 60);
    } catch (e) {}
    return '09:00';
  }
  // 묶음(순서 세트): 반마다 5개까지 이름을 붙여 저장해 골라 써요(예: 아침 열기 · 월요일 아침 · 점심 준비 · 하루 닫기 · 체육 있는 날).
  // localStorage 'jm-weather.dayopen' = { v:2, classes: { '<반 키>': { sets:[{ id, name, slots, remind:{on,time}, ex? }], current, def } } }
  //   반 키 = 이 기기의 우리 반(jm-weather.tt.class 를 읽기만 — 시간표·반 명패와 같은 값) 'course-grade-classNo', 반을 안 정했으면 'none'.
  //   current = 지금 고른 묶음(바꾸기는 이 묶음만 고쳐요) · def = ★ 기본 묶음(하단 바로 열면 이 묶음이 골라져 있어요) · ex = 손대지 않은 「처음 예시」
  //   v1({ v:1, slots, remind }) 은 처음 읽을 때 그때의 반의 첫 묶음 「아침 열기」로 옮기고, 옛 값은 'jm-weather.dayopen.v1' 에 그대로 남겨 둬요.
  //   처음 보는 반은 '반 없음' 묶음이 있으면 그것을 복사해서 시작해요(반을 정하기 전에 만든 순서가 사라지지 않게).
  // 반이 바뀌면(jm-tt-class · jm-class-change 이벤트 · 다른 탭 storage · 창을 열 때 다시 읽기) 그 반의 묶음으로 바뀌어요.
  var MAXSETS = 10, SETNAME = 12, SUGGEST = ['아침 열기', '월요일 아침', '점심 준비', '하루 닫기', '체육 있는 날'];
  // ───────── 시간대 묶음(config dayOpenSlots:false 면 꺼져요) ─────────
  // 묶음(set)에 ts 표시('morning'·'class'·'lunch'·'dismiss')를 붙이면 그 시간대 묶음이에요. 하루 열기 첫 화면은 묶음마다 큰 카드 — 지금 시간대 카드에만 「지금」.
  // 처음 보는 반(또는 처음 시간대 묶음을 쓰는 반)은 기본 4개를 한 번만 더해요(bucket.tsInit). 이미 있는 묶음은 하나도 안 바뀌어요(이름이 같은 묶음은 그 시간대 묶음으로 삼아요).
  function slotsOn() { var c = global.WEATHER_CONFIG; return !(c && c.dayOpenSlots === false); }
  var TSL = [
    { k: 'morning', name: '아침 열기', tip: '등교·조회', slots: ['calendar', 'weather', 'timetable', 'daily'] },
    { k: 'class', name: '수업 중', tip: '1~6교시·쉬는 시간', slots: ['timetable', 'study'] },
    { k: 'lunch', name: '급식 전', tip: '점심시간 · 그 20분 전부터', slots: ['tray', 'brush', 'timetable'] },
    { k: 'dismiss', name: '하교', tip: '하교 지도·수업 끝', slots: ['timetable', 'daily'] }
  ];
  try { if (global.JMHangulHooks) global.JMHangulHooks.seedDaySlots(TSL); } catch (e) {} // 글자 짝꿍(B팀, js/hangul-hooks.js): 「급식 전」 기본 칸에 급식 글자 — 처음 만드는 묶음에만(저장된 묶음은 그대로)
  var TSBY = {}; TSL.forEach(function (t) { TSBY[t.k] = t; });
  var LUNCH_LEAD = 20;
  function curCourse() { try { var c = global.Notices && Notices.view ? Notices.view().course : '초등'; return c === '전체' ? '초등' : c; } catch (e) { return '초등'; } }
  // 지금 시간대(종 시각 = config bell 시정표). 쉬는 날·토요일은 '' (표시 없음)
  function curTs(d) {
    if (!slotsOn()) return '';
    d = d || nowD();
    try { if (B().offDay && B().offDay(d)) return ''; } catch (e) {}
    var wd = d.getDay(); if (wd === 0 || wd === 6) return '';
    var T = []; try { T = global.Bell ? Bell.table(curCourse()) : []; } catch (e) {}
    if (!T.length) return '';
    var m = d.getHours() * 60 + d.getMinutes(), last = T[T.length - 1];
    if (m < T[0].from) return 'morning';
    if (m >= last.to) return 'dismiss';
    var lunch = T.filter(function (r) { return r.kind === 'lunch'; })[0];
    if (lunch && m >= lunch.from - LUNCH_LEAD && m < lunch.to) return 'lunch';
    for (var i = 0; i < T.length; i++) if (m >= T[i].from && m < T[i].to) return T[i].kind === 'arrive' ? 'morning' : T[i].kind === 'leave' ? 'dismiss' : 'class';
    return 'class';
  }
  function dateLine(d) { d = d || nowD(); return '오늘 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + '일월화수목금토'.charAt(d.getDay()) + '요일'; }
  function cleanActs(a) { // 단계(묶음 이름)마다 { off:[끈 활동 id], order:[보이는 순서 id] } — 새로 등록된 활동은 기본으로 나와요
    var o = {}; if (!a || typeof a !== 'object') return o;
    Object.keys(a).slice(0, 14).forEach(function (g) {
      if (!/^[가-힣A-Za-z0-9]{1,8}$/.test(g) || !a[g] || typeof a[g] !== 'object') return;
      var f = function (l) { var seen = {}; return (Array.isArray(l) ? l : []).filter(function (x) { if (typeof x !== 'string' || !VALID_ID.test(x) || seen[x]) return false; seen[x] = 1; return true; }).slice(0, 24); };
      o[g] = { off: f(a[g].off), order: f(a[g].order) };
    });
    return o;
  }
  // 그 단계 묶음(group)의 활동 단추: [{ e, on }] — 순서 → 나머지(등록 순) · include 가 true 면 끈 것도 포함
  function effActs(set, group, includeOff, selfId) {
    var all = REG.list({ group: group, kind: 'activity' }).filter(function (e) { return e.id !== selfId; });
    var c = (set && set.acts && set.acts[group]) || { off: [], order: [] }, rank = function (e) { var i = c.order.indexOf(e.id); return i < 0 ? 1e6 + all.indexOf(e) : i; };
    var out = all.slice().sort(function (a, b) { return rank(a) - rank(b); }).map(function (e) { return { e: e, on: c.off.indexOf(e.id) < 0 }; });
    return includeOff ? out : out.filter(function (x) { return x.on; });
  }
  function classKey() {
    try {
      var c = JSON.parse(localStorage.getItem('jm-weather.tt.class') || 'null');
      if (c && c.course && +c.grade > 0 && +c.classNo > 0) return String(c.course).replace(/[^0-9A-Za-z가-힣]/g, '').slice(0, 8) + '-' + (+c.grade) + '-' + (+c.classNo);
    } catch (e) {}
    // 통합교육실에서 「지금 보는 친구」를 골랐으면 그 친구 묶음('flag-<교실 번호>-<학생 번호>' — 별명·이름은 열쇠에 안 들어가요). js/flag-student.js 가 없는 학교(정문)는 늘 빈 값이라 그대로예요.
    try { var fk = global.JMFlagStudent && global.JMFlagStudent.dayKey(); if (fk && /^flag-\d+-\d+$/.test(fk)) return fk; } catch (e) {}
    return 'none';
  }
  function cleanSlots(a) {
    return (Array.isArray(a) ? a : []).slice(0, MAXN).map(function (v) {
      if (typeof v === 'string') return VALID_ID.test(v) && v !== 'site' && v !== 'gal' ? v : null; // 아직 등록 안 된 활동 id 도 지우지 않아요(늦게 불러와지는 활동)
      if (isSite(v) && typeof v.u === 'string') { var pi = parseSite(v.u); if (!pi.ok) return null; var so = { t: 'site', u: pi.url, n: cleanName(v.n) }; if (siteIc(v.ic)) so.ic = v.ic; return so; }
      if (isGal(v)) return { t: 'gal', id: v.id, n: cleanName(v.n) };
      return null;
    });
  }
  function cleanRemind(r) { r = r || {}; return { on: r.on === true, time: /^\d{2}:\d{2}$/.test(r.time || '') ? r.time : '' }; }
  function setName(n) { return String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, SETNAME); }
  function newId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function exampleSet(name) { return { id: newId(), name: name || (slotsOn() ? '기본 묶음' : SUGGEST[0]), slots: DEF.slice(), remind: { on: false, time: '' }, ex: true, ts: '', acts: {} }; }
  function cleanBucket(b) {
    var seen = {}, sets = (b && Array.isArray(b.sets) ? b.sets : []).filter(function (x) { return x && typeof x === 'object'; }).slice(0, MAXSETS).map(function (x, i) {
      var id = typeof x.id === 'string' && /^[\w-]{1,24}$/.test(x.id) && !seen[x.id] ? x.id : newId(); seen[id] = 1;
      var sl = cleanSlots(x.slots); if (!sl.length) sl = [null];
      var o = { id: id, name: setName(x.name) || ('묶음 ' + (i + 1)), slots: sl, remind: cleanRemind(x.remind), ex: x.ex === true, ts: TSBY[x.ts] ? x.ts : '', acts: cleanActs(x.acts) };
      if (global.JMDaySetLogic) Object.assign(o, JMDaySetLogic.cleanMeta(x)); // 하루 세트 새 칸(icon·sub·from·to·hidden) — js/dayset-logic.js
      return o;
    });
    if (!sets.length) sets = [exampleSet()];
    var has = function (id) { return sets.some(function (x) { return x.id === id; }); };
    var def = b && has(b.def) ? b.def : sets[0].id;
    return { sets: sets, current: b && has(b.current) ? b.current : def, def: def, tsInit: !!(b && b.tsInit) };
  }
  function seedTs(b) { // 시간대 묶음 기본 4개를 한 번만 더해요(이미 있는 묶음·저장값은 그대로)
    var changed = false;
    b.sets.forEach(function (x) { if (x.ex === true && x.name === SUGGEST[0] && !x.ts) { x.name = '기본 묶음'; changed = true; } }); // 손대지 않은 예시 = 「기본 묶음」
    TSL.forEach(function (t) {
      if (b.sets.some(function (x) { return x.ts === t.k; })) return;
      var same = b.sets.filter(function (x) { return !x.ts && x.name === t.name && !x.ex; })[0];
      if (same) { same.ts = t.k; changed = true; return; } // 이름이 같은 내 묶음은 그 시간대 묶음으로 삼아요(칸은 그대로)
      if (b.sets.length >= MAXSETS) return;
      b.sets.push({ id: newId(), name: t.name, slots: t.slots.slice(), remind: { on: false, time: '' }, ex: false, ts: t.k, acts: {} }); changed = true;
    });
    b.tsInit = true; return changed || true;
  }
  function dbRead() {
    var o = null; try { o = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) {}
    if (o && o.v === 2 && o.classes && typeof o.classes === 'object') return { v: 2, classes: o.classes };
    var db = { v: 2, classes: {} };
    if (o && Array.isArray(o.slots) && o.slots.length) { // v1 → v2: 지금 반의 첫 묶음 「아침 열기」로(옛 값은 따로 남겨요)
      try { if (!localStorage.getItem(LS + '.v1')) localStorage.setItem(LS + '.v1', JSON.stringify(o)); } catch (e) {}
      var sl = cleanSlots(o.slots); if (!sl.length) sl = [null];
      var id = newId();
      db.classes[classKey()] = { sets: [{ id: id, name: SUGGEST[0], slots: sl, remind: cleanRemind(o.remind) }], current: id, def: id };
      try { localStorage.setItem(LS, JSON.stringify(db)); } catch (e) {}
    }
    return db;
  }
  var DB = null, CK = 'none', BK = null;
  function bucketFor(key) {
    var raw = DB.classes[key];
    if (!raw && key !== 'none' && DB.classes.none) { // 반을 정하기 전에 만든 묶음을 이 반의 시작 묶음으로 복사
      raw = JSON.parse(JSON.stringify(DB.classes.none)); (raw.sets || []).forEach(function (x) { x.id = newId(); }); raw.current = raw.def = null;
    }
    var b = cleanBucket(raw), fresh = !DB.classes[key]; DB.classes[key] = b;
    if (slotsOn() && !b.tsInit) { seedTs(b); fresh = true; }
    if (fresh) dbSave(); // 새로 만든 묶음은 바로 저장(id 가 다시 읽을 때마다 바뀌지 않게)
    return b;
  }
  function classWord() { // 저장 안내: 「이 기기의 초6-1 묶음에」
    var m = /^(.+)-(\d+)-(\d+)$/.exec(CK), P = { '초등': '초', '중학': '중', '고등': '고', '전공과': '전공' };
    return m ? '이 기기의 ' + (P[m[1]] || m[1]) + m[2] + '-' + m[3] + ' 묶음에' : '이 기기에';
  }
  function setById(id) { return BK.sets.filter(function (x) { return x.id === id; })[0] || null; }
  // 다시 읽기: 저장값·반을 새로 읽고, pick(묶음 id)이 있으면 그 묶음을, 'def' 이면 ★ 기본 묶음을 골라요. ST = 지금 고른 묶음(이 객체를 고치면 그 묶음이 바뀌어요)
  function load(pick) {
    DB = dbRead(); CK = classKey(); BK = bucketFor(CK);
    if (pick === 'def') BK.current = BK.def; else if (pick && setById(pick)) BK.current = pick;
    return setById(BK.current) || BK.sets[0];
  }
  function dbSave() { try { localStorage.setItem(LS, JSON.stringify({ v: 2, classes: DB.classes })); } catch (e) {} }
  function save() { if (ST) delete ST.ex; dbSave(); }
  function selectSet(id) { var x = setById(id); if (!x) return; BK.current = id; ST = x; dbSave(); }
  var ST = load('def');
  function remindTime(x) { x = x || ST; return x.remind.time || firstClass(); }

  // ───────── 창(보기 · 바꾸기) ─────────
  var E = { edit: false, sel: -1, pick: -1, site: null, panel: null, tab: 'all', mine: null, lab: null, labErr: false };
  // open(mode, setId): 하단 바·알림 칩·?dayopen= 로 열 때. setId 를 안 주면 ★ 기본 묶음이 골라진 채로 열려요.
  function open(mode, setId) {
    if (!B().openModal) return;
    if (R) return;
    ST = load(setId || 'def'); E = { edit: mode === 'edit' && !locked(), sel: -1, pick: -1, site: null, panel: null };
    hideChip();
    B().openModal('<div class="do-wrap"></div>', { name: 'dayopen', cls: 'do-box', width: 1700, label: '하루 열기' });
    render();
  }
  function box() { var b = $('modalBox'); return b && b.classList.contains('do-box') && B().modalName && B().modalName() === 'dayopen' ? b : null; }
  function slotW(n, gap) { return Math.max(132, Math.min(250, Math.floor((1560 - (n - 1) * gap) / n))); }
  function slotHtml(id, i, edit) {
    var p = id && id.today ? id : progOf(id), na = p ? availOf(p) : '';
    var cls = 'do-slot' + (p && p.today ? ' today' : '') + (p ? '' : ' empty') + (p && (p.id === 'site' || p.id === 'gal') ? ' site' + (shortName(p).length > 6 ? ' long' : '') : '') + (na ? ' na' : '') + (edit && E.sel === i ? ' sel' : '');
    var inner = '<i class="do-num">' + (i + 1) + '</i>' + (p && p.today ? '<em class="do-today">오늘만</em>' : '') + (p ?
      '<img src="' + esc(V(IC + p.icon)) + '" alt=""><b>' + esc(shortName(p)) + '</b>' + (na ? '<small class="do-na">' + esc(na) + '</small>' : '<small>' + esc(p.sub || '') + '</small>') :
      '<span class="do-plus" aria-hidden="true">+</span><b>' + (edit ? '눌러서 고르기' : '빈 칸') + '</b><small>' + (edit ? '' : '건너뛰어요') + '</small>');
    return edit ? '<button type="button" class="' + cls + '" data-slot="' + i + '" aria-label="' + (i + 1) + '번 칸 ' + (p ? esc(p.name) : '비어 있음') + '">' + inner + '</button>'
      : '<div class="' + cls + '" role="listitem" aria-label="' + (i + 1) + '번 ' + (p ? esc(p.name) : '빈 칸') + '">' + inner + '</div>';
  }
  function slotsRow(edit) {
    var ex = edit ? null : todayExtra(), arr = ex ? [ex].concat(ST.slots) : ST.slots; // 오늘만 칸은 기본 창에만(바꾸기 화면엔 없음)
    var n = arr.length, gap = edit ? 18 : n >= 10 ? 26 : 44, w = slotW(n, gap); // 10칸이면 화살표 사이를 좁혀 창 안에 들어가게
    var h = arr.map(function (id, i) { return (i && !edit ? CHEV : '') + slotHtml(id, i, edit); }).join('');
    return '<div class="do-slots' + (edit ? ' edit' : '') + '" role="list" style="--sw:' + w + 'px;--gap:' + gap + 'px">' + h + '</div>';
  }
  function render() {
    var bx = box(); if (!bx) return;
    var w = bx.querySelector('.do-wrap'); if (!w) return;
    bx.classList.toggle('editing', E.edit);
    var head = '<div class="do-head"><img class="do-hic" src="' + esc(V(IC + 'btn_dayopen.svg')) + '" alt=""><span class="m-title">하루 열기</span>' +
      '<span class="do-hsub">' + (E.edit ? '· ' + (slotsOn() ? '쉽게 고치기' : '바꾸기') + ' <small>「' + esc(ST.name) + '」 순서를 정해요</small>' : slotsOn() ? '시간대를 골라요' : '차례대로 열려요') + '</span>' +
      '<button type="button" class="m-x do-x" data-do="close" aria-label="닫기">' + X + '</button></div>';
    var html;
    if (!E.edit && slotsOn()) {
      html = head + cardsHtml();
    } else if (!E.edit) {
      var cnt = runList().length;
      html = head + setsRow() + slotsRow(false) +
        '<p class="do-hint">' + (ST.ex ? '<b>처음 예시</b>예요. 「바꾸기」를 눌러 우리 반 아침 순서로 바꿔 보세요.' : (cnt ? '창을 닫거나 「다음」을 누르면 다음 칸이 열려요.' : '열 수 있는 칸이 없어요. 「바꾸기」에서 골라 주세요.')) + '</p>' +
        '<div class="do-foot"><div class="do-say"><img src="' + esc(mascot()) + '" alt="정이와 무니"><span>오늘 하루를<br>열어 볼까요?</span></div>' +
        '<button type="button" class="do-start" data-do="start"' + (cnt ? '' : ' disabled') + '>' + PLAY + '<span>시작</span></button>' +
        '<button type="button" class="do-btn do-editb" data-do="edit"' + lockAttr() + '>바꾸기</button></div>';
    } else {
      var n = ST.slots.length, s = E.sel, sp = s >= 0 ? progOf(ST.slots[s]) : null;
      var rt = remindTime();
      var nS = BK.sets.length, isDef = BK.def === ST.id;
      html = head + setsRow() +
        '<div class="do-cnt"><span class="do-lab">칸 수</span>' +
        '<button type="button" class="do-rnd" data-do="minus" aria-label="칸 줄이기"' + (n <= MINN ? ' disabled' : '') + '>−</button>' +
        '<b class="do-n" aria-live="polite">' + n + '</b>' +
        '<button type="button" class="do-rnd" data-do="plus" aria-label="칸 늘리기"' + (n >= MAXN ? ' disabled' : '') + '>+</button>' +
        '<small class="do-cnt-note">1~10칸</small>' +
        '<span class="do-bkops" role="group" aria-label="「' + esc(ST.name) + '」 묶음">' +
          '<button type="button" class="do-btn soft do-bkstar' + (isDef ? ' on' : '') + '" data-do="setdef"' + (isDef ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + (isDef ? '★ 기본 묶음' : '☆ 기본으로') + '</button>' +
          '<button type="button" class="do-btn soft" data-do="setname">이름 바꾸기</button></span>' +
        // 자주 안 쓰는 단추(복제·지우기·처음 예시로)는 「더 보기」 안에 접어 둬요(실수로 누르지 않게)
        '<details class="do-more"><summary class="do-btn soft">더 보기</summary><span class="do-morein" role="group" aria-label="「' + esc(ST.name) + '」 묶음 더 보기">' +
          '<button type="button" class="do-btn soft" data-do="setcopy"' + (nS >= MAXSETS ? ' disabled title="묶음은 ' + MAXSETS + '개까지예요"' : '') + '>복제</button>' +
          '<button type="button" class="do-btn soft warn" data-do="setdel"' + (nS <= 1 ? ' disabled title="마지막 묶음은 지울 수 없어요"' : '') + '>지우기</button>' +
          '<button type="button" class="do-btn soft do-reset" data-do="reset">처음 예시로</button></span></details></div>' +
        slotsRow(true) + (todayExtra() ? '<p class="do-hint do-todayn">「오늘만」 칸(' + esc(shortName(todayExtra())) + ')은 기본 창에만 보이고 정해진 시각이 지나면 사라져요</p>' : '') +
        '<div class="do-tools" aria-label="고른 칸 바꾸기">' + (s >= 0 ?
          '<span class="do-tsel"><b>' + (s + 1) + '번 칸</b>' + (sp ? esc(shortName(sp)) : '빈 칸') + '</span>' +
          '<button type="button" class="do-btn" data-do="left"' + (s <= 0 ? ' disabled' : '') + '>' + L_ARR + '앞으로</button>' +
          '<button type="button" class="do-btn" data-do="right"' + (s >= n - 1 ? ' disabled' : '') + '>뒤로' + R_ARR + '</button>' +
          '<button type="button" class="do-btn" data-do="pick">' + (sp ? '다른 것 고르기' : '고르기') + '</button>' +
          (sp && sp.id === 'site' ? '<button type="button" class="do-btn" data-do="siteedit">주소 고치기</button>' : '') +
          '<button type="button" class="do-btn warn" data-do="clear"' + (sp ? '' : ' disabled') + '>비우기</button>' :
          '<span class="do-tnote">칸을 누르면 순서를 바꾸거나 비울 수 있어요. 빈 칸(+)을 누르면 프로그램을 골라요.<em class="do-tdrag">' + GRIP + '칸을 끌어서 순서를 바꿀 수 있어요</em></span>') + '</div>' +
        editExtra(sp) +
        '<span class="do-sr" role="status" aria-live="polite">' + esc(E.say || '') + '</span>' +
        '<div class="do-set"><span class="do-lab">하루 열기 시간 알림 <small>' + (nS > 1 ? '「' + esc(ST.name) + '」 묶음만 · ' : '') + '그 시각에 정이·무니 위에 「하루 열기 시간이에요」</small></span>' +
        '<button type="button" class="do-sw' + (ST.remind.on ? ' on' : '') + '" data-do="remind" role="switch" aria-checked="' + ST.remind.on + '"><i></i><span>' + (ST.remind.on ? '켜짐' : '꺼짐') + '</span></button>' +
        '<span class="do-time' + (ST.remind.on ? '' : ' off') + '"><button type="button" class="do-rnd sm" data-do="tminus" aria-label="5분 앞으로"' + (ST.remind.on ? '' : ' disabled') + '>−</button>' +
        '<b>' + esc(rt) + '</b><button type="button" class="do-rnd sm" data-do="tplus" aria-label="5분 뒤로"' + (ST.remind.on ? '' : ' disabled') + '>+</button></span></div>' +
        '<div class="do-foot edit"><span class="do-saved">바꾼 것은 ' + esc(classWord()) + ' 바로 저장돼요</span><button type="button" class="do-btn main" data-do="done">다 했어요</button></div>';
    }
    w.innerHTML = html + (E.pick >= 0 ? pickHtml() : E.panel ? panelHtml() : '');
    w.onclick = onClick; w.oninput = onInput; w.onkeydown = onKey;
    w.onpointerdown = function (e) { if (cardDown(e)) return; dragDown(e); }; w.oncontextmenu = dragMenu;
    w.onpointerup = w.onpointercancel = w.onpointerleave = cardUp;
    E.say = '';
  }

  // ───────── 첫 화면: 시간대 묶음 카드(그림 + 이름) ─────────
  // 카드를 누르면 그 묶음이 차례대로 열려요(저절로 열리지 않아요). 지금 시간대 카드에만 「지금」 — 어느 것을 열지는 선생님이 골라요.
  // 교사 전용 문(js/admin-gate.js): 선생님 기기(JMAdminMode)가 아니면 바꾸기로 들어가는 모든 길(「바꾸기」 단추·톱니·「+ 새 묶음」)을 꾹(0.7초) + 「선생님이세요?」 확인 뒤에만 열어요.
  // 문이 꺼져 있거나(config adminGate:false · ?admin=off) js/admin-gate.js 가 없으면 예전 그대로예요.
  function locked() { return !!(global.JMAdminGate && !JMAdminGate.allowed()); }
  function lockAttr() { return locked() ? ' data-lock="1" aria-label="바꾸기 (선생님은 꾹 눌러요)"' : ''; }
  function gateEdit(go) { if (locked()) JMAdminGate.ask(go, { text: '하루 열기를 바꾸면 우리 반 모두에게 적용돼요.' }); else go(); }
  // 바꾸기는 카드를 꾹(0.7초) 눌러요(톱니 꾹 누르기와 같은 규칙). 짧게 누른 톱니는 안내만.
  function cardOrder() {
    var rank = function (x) { var i = TSL.map(function (t) { return t.k; }).indexOf(x.ts); return i < 0 ? 99 : i; };
    return BK.sets.filter(function (x) { return !x.hidden; }).map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return rank(a.x) - rank(b.x) || a.i - b.i; }).map(function (o) { return o.x; });
  }
  // 「지금」 표시를 붙일 카드 id — 시각 범위를 정한 카드는 그 범위로, 아닌 시간대 카드는 시간대로(js/dayset-logic.js pickNow). 쉬는 날·토·일은 없음
  function nowCardId() {
    var d = nowD(), nk = curTs(d), L = global.JMDaySetLogic, list = cardOrder();
    if (!L) { var f = nk ? list.filter(function (x) { return x.ts === nk; })[0] : null; return f ? f.id : ''; }
    var off = false; try { off = !!(B().offDay && B().offDay(d)); } catch (e) {}
    if (!slotsOn() || off || d.getDay() === 0 || d.getDay() === 6) return '';
    return L.pickNow(list, d.getHours() * 60 + d.getMinutes(), nk);
  }
  function cardPic(x, first) { // 카드 그림: 고른 아이콘(이모지·그림 파일) → 없으면 첫 칸 그림
    var ic = global.JMDaySetLogic ? JMDaySetLogic.parseIcon(x.icon) : null;
    if (ic && ic.k === 'e') return '<span class="do-cemo" aria-hidden="true">' + esc(ic.v) + '</span>';
    if (ic) return '<img src="' + esc(V(IC + ic.v)) + '" alt="">';
    return first ? '<img src="' + esc(V(IC + first.icon)) + '" alt="">' : '<i class="do-cplus">+</i>';
  }
  function cardsHtml() {
    var nowK = curTs(), nowId = nowCardId(), dl = dateLine(), L = global.JMDaySetLogic, ui = global.JMDaySetUI;
    var order = cardOrder(), hid = BK.sets.length - order.length, full = BK.sets.length >= MAXSETS;
    var cards = order.map(function (x) {
      var progs = x.slots.map(progOf).filter(function (p) { return p && !availOf(p); }), first = progs[0];
      var mark = !!nowId && x.id === nowId;
      var ts = x.sub || (x.ts && TSBY[x.ts] ? TSBY[x.ts].tip : ''), rg = L && x.from ? L.rangeText(x.from, x.to) : '';
      return '<div class="do-cardw' + (mark ? ' now' : '') + '">' +
        '<button type="button" class="do-card' + (mark ? ' now' : '') + (progs.length ? '' : ' empty') + '" data-card="' + esc(x.id) + '"' + (progs.length ? '' : ' disabled') + ' aria-label="' + esc(x.name) + ' 열기' + (mark ? ' (지금 시간대)' : '') + '">' +
        (mark ? '<em class="do-now-tag">지금</em>' : '') +
        '<span class="do-cpic">' + cardPic(x, first) + '</span>' +
        '<b class="do-cname">' + esc(x.name) + (BK.def === x.id ? '<i class="do-cstar" aria-hidden="true">★</i>' : '') + '</b>' +
        '<small class="do-cdate">' + esc(dl) + '</small>' +
        '<span class="do-cmini" aria-hidden="true">' + progs.slice(0, 5).map(function (p) { return '<img src="' + esc(V(IC + p.icon)) + '" alt="">'; }).join('') + (progs.length > 5 ? '<i>+' + (progs.length - 5) + '</i>' : '') + '</span>' +
        '<small class="do-cts">' + (progs.length ? progs.length + '칸' + (ts ? ' · ' + esc(ts) : '') + (rg ? ' · ' + esc(rg) : '') : '빈 묶음 · 꾹 눌러 채워요') + '</small></button>' +
        '<button type="button" class="do-cgear" data-gear="' + esc(x.id) + '" aria-label="' + esc(x.name) + ' 바꾸기 (선생님은 꾹 눌러요)"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button></div>';
    }).join('');
    var nowSet = nowId ? setById(nowId) : null, tsn = nowSet ? nowSet.name : (nowK && TSBY[nowK] && !L ? TSBY[nowK].name : '');
    // 하루 세트 더하기(js/dayset-edit.js 가 있을 때): 「＋ 새 하루 만들기」 카드(10개 되면 숨기고 안내) · 숨긴 카드 다시 보이기 줄
    var addc = ui && !full ? '<div class="do-cardw"><button type="button" class="do-card do-cardnew" data-do="setnew"' + lockAttr() + ' aria-label="새 하루 만들기 (선생님은 꾹 눌러요)"><span class="do-cpic"><i class="do-cplus">+</i></span><b class="do-cname">새 하루 만들기</b><small class="do-cts">' + BK.sets.length + '/' + MAXSETS + '개</small></button></div>' : '';
    var note = ui && full ? ' <span class="do-cfull">하루는 10개까지예요</span>' : '';
    var hidRow = ui && hid ? '<p class="do-hidrow"><button type="button" class="do-btn soft" data-ds="unhide">숨긴 하루 ' + hid + '개 다시 보이기</button></p>' : '';
    return '<div class="do-cards" role="list" data-n="' + (order.length + (addc ? 1 : 0)) + '">' + cards + addc + '</div>' + hidRow +
      '<p class="do-hint do-chint">카드를 누르면 열려요. 선생님은 카드의 톱니를 <b>꾹</b> 눌러 바꿔요.' + note + '</p>' +
      '<div class="do-foot cards"><div class="do-say"><img src="' + esc(mascot()) + '" alt="정이와 무니"><span>' + (tsn ? '지금은<br>「' + esc(tsn) + '」이에요' : '어떤 하루를<br>열어 볼까요?') + '</span></div>' +
      '<span class="do-sr" role="status" aria-live="polite">' + esc(E.say || '') + '</span></div>';
  }
  var cardT = 0, cardId = null;
  function cardDown(e) {
    var t = e.target.closest && e.target.closest('[data-card], [data-gear], [data-lock]'); if (!t || !E || E.edit) return false;
    cardUp(); cardId = t.dataset.card || t.dataset.gear; var lk = t.dataset.lock != null ? t.dataset.do : null;
    cardT = setTimeout(function () {
      cardT = 0; var id = cardId; cardId = null; dragNoClick = Date.now() + 900;
      if (lk) { gateEdit(function () { E.pass = Date.now() + 3000; var b = box() && box().querySelector('[data-do="' + lk + '"]'); if (b) b.click(); }); return; } // 「바꾸기」·「+ 새 묶음」: 확인 뒤 원래 단추 동작
      if (!setById(id)) return;
      gateEdit(function () {
        if (!setById(id) || E.edit) return;
        if (global.JMDaySetUI && JMDaySetUI.open) { chime(); JMDaySetUI.open(id); return; } // 하루 세트 편집창(js/dayset-edit.js)
        chime(); selectSet(id); E.edit = true; E.sel = -1; E.pick = -1; E.site = null; E.panel = null; log('btn', 'dayopen_edit'); render();
      });
    }, 700);
    return t.dataset.gear != null || lk != null; // 톱니·잠긴 단추는 끌기 시작 안 함
  }
  function cardUp() { if (cardT) { clearTimeout(cardT); cardT = 0; } cardId = null; }
  // 묶음 줄(탭): ★ 기본 · 이름 · 칸 수, 누르면 그 묶음으로(바꾸기 중이면 그 묶음을 고쳐요). 5개보다 적으면 「+ 새 묶음」
  function setsRow() {
    var h = BK.sets.map(function (x) {
      var cur = x.id === ST.id, d = x.id === BK.def;
      return '<button type="button" class="do-bk' + (cur ? ' cur' : '') + '" role="tab" aria-selected="' + cur + '" data-set="' + esc(x.id) + '" aria-label="' + esc(x.name) + ' 묶음 ' + x.slots.length + '칸' + (d ? ' 기본' : '') + '">' +
        (d ? '<i class="do-bkst" aria-hidden="true">★</i>' : '') + '<b>' + esc(x.name) + '</b><small>' + x.slots.length + '칸</small></button>';
    }).join('');
    h += BK.sets.length < MAXSETS ? '<button type="button" class="do-bknew" data-do="setnew"' + lockAttr() + '><span aria-hidden="true">+</span> 새 묶음</button>'
      : '<small class="do-bkmax">묶음은 ' + MAXSETS + '개까지</small>';
    return '<div class="do-bks" role="tablist" aria-label="하루 열기 묶음">' + h + '</div>';
  }

  // 바꾸기 화면 추가(시간대 묶음 켜짐일 때): 시간대 고르기 · 다른 시간대에도 복사 · 고른 칸의 단계 창 활동 단추 켜기·끄기·순서
  function editExtra(sp) {
    var h = '';
    if (slotsOn()) {
      h += '<div class="do-tsrow" role="group" aria-label="이 묶음의 시간대"><span class="do-lab">시간대</span>' +
        '<button type="button" class="do-chipb' + (ST.ts ? '' : ' on') + '" data-ts="" aria-pressed="' + !ST.ts + '">없음</button>' +
        TSL.map(function (t) { return '<button type="button" class="do-chipb' + (ST.ts === t.k ? ' on' : '') + '" data-ts="' + t.k + '" aria-pressed="' + (ST.ts === t.k) + '">' + esc(t.name) + '</button>'; }).join('') +
        '<button type="button" class="do-btn soft do-tscopy" data-do="tscopy">이 묶음을 다른 시간대에도 복사</button></div>';
    }
    var g = sp && sp.group ? sp.group : '', list = g ? effActs(ST, g, true, sp.id) : [];
    if (list.length) {
      h += '<div class="do-acrow" role="group" aria-label="' + esc(g) + ' 단계 창 아래 활동 단추"><span class="do-lab">「' + esc(sp.name) + '」 창 아래 활동 단추</span>' +
        list.map(function (x, i) {
          return '<span class="do-ach' + (x.on ? ' on' : '') + '"><button type="button" class="do-ach-m" data-am="' + esc(x.e.id) + '|-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="' + esc(x.e.name) + ' 앞으로">◀</button>' +
            '<button type="button" class="do-ach-t" data-ao="' + esc(x.e.id) + '" aria-pressed="' + x.on + '"><img src="' + esc(V(IC + x.e.icon)) + '" alt=""><b>' + esc(shortName(x.e)) + '</b><i>' + (x.on ? '켜짐' : '꺼짐') + '</i></button>' +
            '<button type="button" class="do-ach-m" data-am="' + esc(x.e.id) + '|1"' + (i === list.length - 1 ? ' disabled' : '') + ' aria-label="' + esc(x.e.name) + ' 뒤로">▶</button></span>';
        }).join('') + '</div>';
    }
    return h;
  }
  function actCfg(g) { ST.acts = ST.acts || {}; return ST.acts[g] || (ST.acts[g] = { off: [], order: [] }); }
  function copyTargets() { return TSL.filter(function (t) { return ST.ts !== t.k; }); }
  function copyDo(keys) { // 이 묶음의 칸·단추 설정을 고른 시간대 묶음에 덮어 써요(없으면 새로 만들어요)
    var n = 0;
    keys.forEach(function (k) {
      var t = TSBY[k]; if (!t) return;
      var tg = BK.sets.filter(function (x) { return x.ts === k && x !== ST; })[0];
      if (!tg) { if (BK.sets.length >= MAXSETS) return; tg = { id: newId(), name: uniqName(t.name), slots: [null], remind: { on: false, time: '' }, ex: false, ts: k, acts: {} }; BK.sets.push(tg); }
      tg.slots = JSON.parse(JSON.stringify(ST.slots)); tg.acts = JSON.parse(JSON.stringify(ST.acts || {})); delete tg.ex; n++;
    });
    dbSave(); return n;
  }
  // 묶음 이름 짓기·지우기 확인 판(고르기 판과 같은 자리)
  function panelHtml() {
    var P = E.panel, x = setById(P.id);
    if (P.k === 'copy') {
      var tg = copyTargets();
      return '<div class="do-pick do-pnl" role="dialog" aria-label="다른 시간대에도 복사"><div class="do-phead"><b>「' + esc(ST.name) + '」 순서를 어느 시간대에도 쓸까요?</b></div>' +
        '<div class="do-sug do-copyt">' + tg.map(function (t) { return '<button type="button" class="do-chipb' + (P.sel.indexOf(t.k) >= 0 ? ' on' : '') + '" data-ct="' + t.k + '" aria-pressed="' + (P.sel.indexOf(t.k) >= 0) + '">' + esc(t.name) + '</button>'; }).join('') + '</div>' +
        '<p class="do-pmsg">고른 시간대 묶음의 칸이 이 묶음과 똑같아져요(그 묶음의 이름·알림은 그대로). 다른 시간대는 그대로예요.</p>' +
        '<div class="do-pbtns"><button type="button" class="do-btn soft" data-do="pnlx">그만두기</button><button type="button" class="do-btn main" data-do="copyok"' + (P.sel.length ? '' : ' disabled') + '>복사하기</button></div></div>';
    }
    if (P.k === 'del') return '<div class="do-pick do-pnl" role="dialog" aria-label="묶음 지우기"><div class="do-phead"><b>「' + esc(x ? x.name : '') + '」 묶음을 지울까요?</b></div>' +
      '<p class="do-pmsg">이 묶음의 칸 ' + (x ? x.slots.length : 0) + '개 순서가 없어져요. 다른 묶음은 그대로예요.</p>' +
      '<div class="do-pbtns"><button type="button" class="do-btn soft" data-do="pnlx">그만두기</button><button type="button" class="do-btn main warnm" data-do="delok">지우기</button></div></div>';
    var used = BK.sets.map(function (y) { return y.id === P.id ? '' : y.name; });
    return '<div class="do-pick do-pnl" role="dialog" aria-label="묶음 이름"><div class="do-phead"><b>' + (P.isNew ? '새 묶음 이름' : '묶음 이름 바꾸기') + '</b>' +
      '<button type="button" class="do-btn soft" data-do="pnlx">' + (P.isNew ? '이름은 나중에' : '닫기') + '</button></div>' +
      '<label class="do-sl" for="doSetN">묶음 이름 <small>' + SETNAME + '자까지 · 아래에서 골라도 돼요</small></label>' +
      '<div class="do-srow"><input id="doSetN" class="do-sin name do-setn" type="text" maxlength="' + SETNAME + '" autocomplete="off" enterkeyhint="done" placeholder="예: 점심 준비" value="' + esc(P.val) + '">' +
      '<button type="button" class="do-btn main" data-do="nameok">이름 정하기</button></div>' +
      '<p class="do-serr" role="alert">' + esc(P.err || '') + '</p>' +
      '<div class="do-sug">' + SUGGEST.map(function (n) { return '<button type="button" class="do-btn soft' + (used.indexOf(n) >= 0 ? ' used' : '') + '" data-sug="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div></div>';
  }
  function nameFocus() { var u = $('doSetN'); if (u) try { u.focus({ preventScroll: true }); u.select(); } catch (e) {} }
  function uniqName(base) {
    var names = BK.sets.map(function (x) { return x.name; }), n = setName(base), i = 2;
    if (names.indexOf(n) < 0) return n;
    while (names.indexOf(setName(base).slice(0, SETNAME - 2) + ' ' + i) >= 0) i++;
    return setName(base).slice(0, SETNAME - 2) + ' ' + i;
  }
  // ───────── 프로그램 고르기 판: 쪽(전체·상황판·내 프로그램·에이랩) + 찾기 + 스크롤 되는 큰 단추 ─────────
  //   상황판 = PROGS · 내 프로그램 = data/my_programs.json(선생님이 만든 다른 웹앱, 인터넷 사이트 칸으로 들어가요) · 에이랩 = JMGallery.apps()(승인된 작품 하나하나, 갤러리 격리 창으로 열려요)
  var PTABS = [['all', '전체'], ['board', '상황판'], ['mine', '내 프로그램'], ['lab', '에이랩']];
  var MINE_P = null; // data/my_programs.json 은 한 번만 받아요(옛 고르기 판 · 하루 고치기 「인터넷 사이트」 묶음이 같이 써요)
  function mineList() {
    if (MINE_P) return MINE_P;
    try {
      MINE_P = (window.JMTimeout ? window.JMTimeout(fetch(V('data/my_programs.json')), 12000) : fetch(V('data/my_programs.json'))).then(function (r) { return r.ok ? r.json() : []; }).then(function (j) {
        var a = Array.isArray(j) ? j : (j && j.programs) || [];
        return a.filter(function (x) { return x && typeof x.url === 'string' && parseSite(x.url).ok && x.name; }).slice(0, 60);
      }).catch(function () { MINE_P = null; return null; });
    } catch (x) { return Promise.resolve(null); }
    return MINE_P;
  }
  function loadMine() {
    if (E.mine) return; E.mine = [];
    mineList().then(function (a) { if (!a) return; E.mine = a; if (E.pick >= 0 && !E.site) render(); });
  }
  // 에이랩 목록(하루 고치기용): 올린 작품(index.json → 에이랩 칸 { t:'gal' }) + 바깥 카드(links.json → 주소 화이트리스트를 지난 viceom81.github.io 카드, 사이트 칸으로)
  function labLists() {
    if (!global.JMGallery || !JMGallery.apps) return Promise.resolve(null);
    return JMGallery.apps().then(function (a) {
      var st = JMGallery._state, li = st && st.links && Array.isArray(st.links.items) ? st.links.items : [];
      var blk = (st && st.block) || {};
      return { apps: (Array.isArray(a) ? a : []).slice(0, 200).map(function (x) { return { id: x.id, title: x.title }; }),
        links: li.filter(function (x) { return x && !x.hidden && !blk[x.id] && parseSite(x.url).ok; }).slice(0, 200).map(function (x) { return { id: x.id, title: x.title, url: parseSite(x.url).url }; }) };
    }, function () { return null; });
  }
  function loadLab() {
    if (E.lab || !global.JMGallery || !JMGallery.apps) return; E.lab = []; E.labErr = false;
    JMGallery.apps().then(function (a) {
      E.lab = Array.isArray(a) ? a.slice(0, 200) : []; E.labErr = !E.lab.length;
      if (E.pick >= 0 && !E.site) render();
    }, function () { E.labErr = true; });
  }
  function pcHtml(attr, key, icon, name, sub, cur, na, extra) {
    return '<button type="button" class="do-pc' + (cur ? ' cur' : '') + (na ? ' na' : '') + (extra || '') + '" ' + attr + (na ? ' disabled' : '') + ' data-k="' + esc((name + ' ' + (sub || '')).toLowerCase()) + '">' +
      '<img src="' + esc(icon) + '" alt=""><b>' + esc(name) + '</b><small>' + esc(na || sub || '') + '</small></button>';
  }
  function pickHtml() {
    var cur = ST.slots[E.pick];
    var head = '<div class="do-pick' + (E.site ? ' site' : '') + '" role="dialog" aria-label="' + (E.site ? '인터넷 사이트 넣기' : '프로그램 고르기') + '"><div class="do-phead"><b>' + (E.pick + 1) + '번 칸에 넣을 ' + (E.site ? '인터넷 사이트' : '프로그램') + '</b>' +
      (E.site ? '<button type="button" class="do-btn soft" data-do="siteback">' + L_ARR + '프로그램 고르기로</button>' : '') +
      '<button type="button" class="do-btn soft" data-do="pickx">닫기</button></div>';
    if (E.site) return head + siteFormHtml() + '</div>';
    loadMine(); loadLab();
    var nS = sitesLoad().length, tab = E.tab || 'all', all = tab === 'all', sec = function (t, n, h) { return h ? '<h3 class="do-ph">' + t + (n != null ? ' <small>' + n + '</small>' : '') + '</h3>' : ''; };
    var PL = progList(), board = PL.map(function (p) { return pcHtml('data-p="' + p.id + '"', p.id, V(IC + p.icon), p.name, p.sub, cur === p.id, availOf(p)); }).join('') +
      '<button type="button" class="do-pc do-pcsite' + (isSite(cur) ? ' cur' : '') + '" data-p="site" data-k="인터넷 사이트 주소"><img src="' + esc(V(IC + 'btn_site.svg')) + '" alt=""><b>인터넷 사이트</b><small>' + (nS ? '내 사이트 ' + nS + '개' : '주소를 넣어요') + '</small></button>';
    var mine = (E.mine || []).map(function (m, i) { return pcHtml('data-mp="' + i + '"', 'mp' + i, V(IC + 'btn_site.svg'), m.name, m.sub || '선생님이 만든 웹앱', isSite(cur) && parseSite(m.url).url === cur.u, '', ' mine'); }).join('') || '<p class="do-pe">' + (E.mine ? '아직 목록이 비어 있어요' : '불러오는 중이에요…') + '</p>';
    var lab = (E.lab || []).map(function (a, i) { return pcHtml('data-ga="' + i + '"', 'ga' + i, V(IC + 'btn_gallery.svg'), a.title, '에이랩' + (a.author && a.authorShown !== false ? ' · ' + a.author : ''), isGal(cur) && cur.id === a.id, '', ' lab'); }).join('') ||
      '<p class="do-pe">' + (!global.JMGallery ? '에이랩을 쓸 수 없어요' : E.lab && E.labErr ? '에이랩 목록을 받지 못했어요(인터넷을 확인해 주세요)' : E.lab ? '아직 올라온 프로그램이 없어요' : '불러오는 중이에요…') + '</p>';
    var curLab = isGal(cur) && !(E.lab || []).some(function (a) { return a.id === cur.id; }) ? pcHtml('data-gcur="1"', 'gcur', V(IC + 'btn_gallery.svg'), cur.n || '에이랩 프로그램', '지금 이 칸', true, '', ' lab') : '';
    return head + '<div class="do-ptabs" role="tablist">' + PTABS.map(function (t) { return '<button type="button" role="tab" class="do-pt' + (tab === t[0] ? ' on' : '') + '" aria-selected="' + (tab === t[0]) + '" data-pt="' + t[0] + '">' + t[1] + '</button>'; }).join('') +
      '<input class="do-pq" id="doPq" type="search" placeholder="이름으로 찾기" aria-label="프로그램 이름으로 찾기" autocomplete="off"></div>' +
      '<div class="do-pscroll">' +
        (all || tab === 'board' ? sec('상황판', PL.length, all) + '<div class="do-pgrid">' + board + '</div>' : '') +
        (all || tab === 'mine' ? sec('내가 만든 프로그램', null, all) + '<div class="do-pgrid">' + mine + '</div>' : '') +
        (all || tab === 'lab' ? sec('에이랩 프로그램', E.lab && E.lab.length ? E.lab.length : null, all) + '<div class="do-pgrid">' + curLab + lab + '</div>' : '') +
        '<p class="do-pe do-pnone" hidden>찾는 이름이 없어요</p></div></div>';
  }
  function pickFilter(q) {
    var w = box(); if (!w) return; q = String(q || '').trim().toLowerCase(); var any = false;
    [].forEach.call(w.querySelectorAll('.do-pscroll .do-pc'), function (b) { var on = !q || (b.dataset.k || '').indexOf(q) >= 0; b.hidden = !on; if (on) any = true; });
    [].forEach.call(w.querySelectorAll('.do-pscroll .do-pgrid'), function (g) { var v = g.querySelector('.do-pc:not([hidden])'); g.hidden = !!q && !v; if (g.previousElementSibling && g.previousElementSibling.classList.contains('do-ph')) g.previousElementSibling.hidden = g.hidden; });
    var n = w.querySelector('.do-pnone'); if (n) n.hidden = any || !q;
  }
  // 인터넷 사이트 입력 창(고르기 판 안): 주소 · 칸 이름 · 열기 방식(자동 판단) | 내 사이트 목록
  function modeHtml(info) {
    if (!info) return '<span class="do-mk none">열기 방식</span><span class="do-mt"><small>주소를 넣으면 어떻게 열지 알려 드려요</small></span>';
    if (!info.ok) return '<span class="do-mk bad">확인</span><span class="do-mt"><small>' + esc(info.err) + '</small></span>';
    return '<span class="do-mk ' + info.mode.k + '">' + MODE_TAG[info.mode.k] + '</span><span class="do-mt"><b>' + esc(info.mode.label) + '</b><small>' + esc(info.mode.why) + '</small></span>';
  }
  function siteFormHtml() {
    var S = E.site, info = S.url.trim() ? parseSite(S.url) : null, list = sitesLoad();
    var canPaste = !!(global.navigator && navigator.clipboard && navigator.clipboard.readText);
    var XS = X.replace(/40/g, '30');
    return '<div class="do-sform"><div class="do-sf">' +
      '<label class="do-sl" for="doSiteU">사이트 주소 <small>주소창의 주소를 복사해 붙여 넣어요 · http:// https:// 만</small></label>' +
      '<div class="do-srow"><input id="doSiteU" class="do-sin" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" maxlength="2048" placeholder="https://" value="' + esc(S.url) + '">' +
        (canPaste ? '<button type="button" class="do-btn" data-do="sitepaste">붙여넣기</button>' : '') +
        '<button type="button" class="do-btn soft" data-do="siteclr"' + (S.url ? '' : ' disabled') + '>지우기</button></div>' +
      '<label class="do-sl" for="doSiteN">칸에 보일 이름 <small>안 쓰면 사이트 도메인 · ' + NAMEMAX + '자까지</small></label>' +
      '<input id="doSiteN" class="do-sin name" type="text" maxlength="' + NAMEMAX + '" autocomplete="off" enterkeyhint="done" placeholder="' + esc(info && info.ok ? info.host : '예: 우리 반 노래') + '" value="' + esc(S.name) + '">' +
      '<div class="do-smode" aria-live="polite">' + modeHtml(info) + '</div>' +
      '<p class="do-serr" role="alert">' + esc(S.err || '') + '</p>' +
      '<div class="do-sbtns"><button type="button" class="do-btn main" data-do="sitesave">이 칸에 넣기</button><span class="do-snote">주소는 이 기기에만 저장돼요</span></div>' +
      '</div><div class="do-sl2"><b>내 사이트 목록</b><small>한 번 넣은 사이트 · 최근 ' + MAXSITES + '개까지 · 누르면 바로 이 칸에</small>' +
      (list.length ? '<ul class="do-slist">' + list.map(function (x, i) {
        var pi = parseSite(x.u), h = pi.ok ? pi.host : x.u, k = pi.ok ? pi.mode.k : 'tab';
        return '<li><button type="button" class="do-si" data-su="' + i + '"><span class="do-mk ' + k + '">' + MODE_TAG[k] + '</span><span class="do-sit"><b>' + esc(x.n || h) + '</b><small>' + esc(shortUrl(x.u)) + '</small></span></button>' +
          '<button type="button" class="do-sdel" data-sd="' + i + '" aria-label="' + esc(x.n || h) + ' 목록에서 지우기">' + XS + '</button></li>';
      }).join('') + '</ul>' : '<p class="do-sempty">아직 없어요.<br>주소를 넣으면 여기에 모여요.</p>') +
      '</div></div>';
  }
  function siteSync() { var u = $('doSiteU'), n = $('doSiteN'); if (E.site) { if (u) E.site.url = u.value; if (n) E.site.name = n.value; } }
  function siteFocus(force) { var u = $('doSiteU'); if (u && (force || !E.site.url)) try { u.focus({ preventScroll: true }); } catch (e) {} }
  function putSite(i, u, n) { var o = ST.slots[i]; ST.slots[i] = { t: 'site', u: u, n: cleanName(n) }; if (isSite(o) && o.u === u && siteIc(o.ic)) ST.slots[i].ic = o.ic; siteRemember(u, n); E.sel = i; E.pick = -1; E.site = null; save(); }
  function onInput(e) {
    if (e.target && e.target.id === 'doPq') { pickFilter(e.target.value); return; }
    if (E.panel && e.target && e.target.id === 'doSetN') { E.panel.val = e.target.value; E.panel.err = ''; return; }
    if (!E.site || !e.target) return;
    if (e.target.id === 'doSiteU') {
      E.site.url = e.target.value; E.site.err = '';
      var info = E.site.url.trim() ? parseSite(E.site.url) : null, w = e.currentTarget;
      var m = w.querySelector('.do-smode'); if (m) m.innerHTML = modeHtml(info);
      var er = w.querySelector('.do-serr'); if (er) er.textContent = '';
      var c = w.querySelector('[data-do="siteclr"]'); if (c) c.disabled = !E.site.url;
      var nm = $('doSiteN'); if (nm) nm.placeholder = info && info.ok ? info.host : '예: 우리 반 노래';
    } else if (e.target.id === 'doSiteN') E.site.name = e.target.value;
  }
  function onKey(e) {
    if (D && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dragEnd(false); return; }
    if (E.edit && E.pick < 0 && e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target && e.target.matches && e.target.matches('button.do-slot[data-slot]')) {
      e.preventDefault(); e.stopPropagation(); // 키보드: 칸에서 Alt+←/→ 로 한 칸씩 옮겨요(앞으로/뒤로 단추와 같아요)
      var ki = +e.target.dataset.slot, kj = ki + (e.key === 'ArrowLeft' ? -1 : 1);
      if (kj < 0 || kj >= ST.slots.length) return;
      swap(ki, kj); E.sel = kj; save(); chime(); render(); E.say = (ki + 1) + '번 칸을 ' + (kj + 1) + '번 자리로 옮겼어요'; sayNow();
      var kb = box(), ks = kb && kb.querySelector('[data-slot="' + kj + '"]'); if (ks) try { ks.focus({ preventScroll: true }); } catch (x) {}
      return;
    }
    if (E.panel && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); E.panel = null; render(); return; }
    if (E.panel && e.key === 'Enter' && e.target && e.target.id === 'doSetN') { e.preventDefault(); var nb = e.currentTarget.querySelector('[data-do="nameok"]'); if (nb) nb.click(); return; }
    if (!E.site || !e.target || !e.target.classList || !e.target.classList.contains('do-sin')) return;
    if (e.key === 'Enter') { e.preventDefault(); var b = e.currentTarget.querySelector('[data-do="sitesave"]'); if (b) b.click(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); E.site = null; render(); } // 상황판 창 닫기(Esc)보다 먼저: 입력 창만 닫아요
  }
  function onClick(e) {
    if (D || Date.now() < dragNoClick) return; // 끌어 옮긴 직후의 click 은 칸 고르기로 보지 않아요
    var t = e.target.closest('[data-do], [data-slot], [data-p], [data-su], [data-sd], [data-set], [data-sug], [data-pt], [data-mp], [data-ga], [data-gcur], [data-card], [data-gear], [data-ts], [data-ao], [data-am], [data-ct]'); if (!t || t.disabled) return;
    siteSync();
    if (t.dataset.card) { chime(); selectSet(t.dataset.card); log('btn', 'dayopen_card'); start(); return; }
    if (t.dataset.gear != null) { E.say = '선생님은 톱니를 꾹 눌러요'; sayNow(); var hn = box() && box().querySelector('.do-chint'); if (hn) { hn.classList.add('hl'); setTimeout(function () { hn.classList.remove('hl'); }, 2200); } return; }
    if (t.dataset.ts != null && E.edit) { chime(); ST.ts = t.dataset.ts; if (ST.ts) BK.sets.forEach(function (y) { if (y !== ST && y.ts === ST.ts) y.ts = ''; }); save(); render(); return; }
    if (t.dataset.ao && E.edit && E.sel >= 0) { var spg = progOf(ST.slots[E.sel]); if (spg && spg.group) { chime(); var cf = actCfg(spg.group), ix = cf.off.indexOf(t.dataset.ao); if (ix >= 0) cf.off.splice(ix, 1); else cf.off.push(t.dataset.ao); save(); render(); } return; }
    if (t.dataset.am && E.edit && E.sel >= 0) {
      var spm = progOf(ST.slots[E.sel]), pm = t.dataset.am.split('|'); if (spm && spm.group) {
        chime(); var cm = actCfg(spm.group), ord = effActs(ST, spm.group, true, spm.id).map(function (x) { return x.e.id; }), at = ord.indexOf(pm[0]), to = at + (+pm[1]);
        if (at >= 0 && to >= 0 && to < ord.length) { var tmp = ord[at]; ord[at] = ord[to]; ord[to] = tmp; cm.order = ord; save(); } render();
      } return;
    }
    if (t.dataset.ct && E.panel && E.panel.k === 'copy') { chime(); var ci = E.panel.sel.indexOf(t.dataset.ct); if (ci >= 0) E.panel.sel.splice(ci, 1); else E.panel.sel.push(t.dataset.ct); render(); return; }
    if (t.dataset.set) { // 묶음 고르기
      chime(); if (t.dataset.set !== ST.id) { selectSet(t.dataset.set); E.sel = -1; E.pick = -1; E.site = null; E.panel = null; log('btn', 'dayopen_set'); }
      render(); return;
    }
    if (t.dataset.sug && E.panel) { E.panel.val = t.dataset.sug; E.panel.err = ''; chime(); render(); nameFocus(); return; }
    if (t.dataset.pt) { E.tab = t.dataset.pt; chime(); render(); return; }
    if (t.dataset.gcur) { chime(); E.pick = -1; render(); return; }
    if (t.dataset.mp != null) { var m = (E.mine || [])[+t.dataset.mp]; if (m && E.pick >= 0) putSite(E.pick, m.url, m.name); chime(); render(); return; }
    if (t.dataset.ga != null) { var g = (E.lab || [])[+t.dataset.ga]; if (g && E.pick >= 0) { ST.slots[E.pick] = { t: 'gal', id: g.id, n: cleanName(g.title) }; E.sel = E.pick; E.pick = -1; save(); } chime(); render(); return; }
    if (t.dataset.p === 'site') { var c = ST.slots[E.pick]; E.site = { url: isSite(c) ? c.u : '', name: isSite(c) ? c.n : '', err: '' }; chime(); render(); siteFocus(); return; }
    if (t.dataset.p) { ST.slots[E.pick] = t.dataset.p; E.sel = E.pick; E.pick = -1; save(); chime(); render(); return; }
    if (t.dataset.su != null) { var x = sitesLoad()[+t.dataset.su]; if (x && E.pick >= 0) putSite(E.pick, x.u, x.n); chime(); render(); return; }
    if (t.dataset.sd != null) { var a = sitesLoad(); a.splice(+t.dataset.sd, 1); sitesSave(a); chime(); render(); return; }
    if (t.dataset.slot != null) {
      var i = +t.dataset.slot; chime();
      if (!ST.slots[i]) { E.sel = i; E.pick = i; } else E.sel = E.sel === i ? -1 : i;
      render(); return;
    }
    var k = t.dataset.do, n = ST.slots.length, s = E.sel;
    if (k === 'close') { B().closeModal(); return; }
    if ((k === 'edit' || k === 'setnew') && locked()) { // 짧게 누르면 안내만(꾹 누르면 cardDown 이 확인을 거쳐 E.pass 로 들여보내요)
      if (!(E.pass > Date.now())) { E.say = '선생님은 꾹 눌러요'; sayNow(); var lh = box() && box().querySelector('.do-hint'); if (lh) { lh.classList.add('hl'); setTimeout(function () { lh.classList.remove('hl'); }, 2200); } return; }
      E.pass = 0;
    }
    chime();
    if (k === 'start') { start(); return; }
    if (k === 'setnew' && !E.edit && global.JMDaySetUI && JMDaySetUI.open) { JMDaySetUI.open(null); return; } // 카드 줄의 「＋ 새 하루 만들기」
    if (k === 'setnew' && BK.sets.length < MAXSETS) { // 새 묶음: 처음 예시 칸으로 만들고 바꾸기 화면 + 이름 짓기
      var nx = exampleSet(uniqName('새 묶음')); BK.sets.push(nx); selectSet(nx.id);
      E.edit = true; E.sel = -1; E.pick = -1; E.site = null; E.panel = { k: 'name', id: nx.id, val: '', isNew: true }; log('btn', 'dayopen_set_new');
      render(); nameFocus(); return;
    }
    if (k === 'setcopy' && BK.sets.length < MAXSETS) {
      var cp = JSON.parse(JSON.stringify(ST)); cp.id = newId(); cp.name = uniqName(ST.name.slice(0, SETNAME - 3) + ' 복사'); cp.remind.on = false; cp.ts = ''; delete cp.ex; // 알림은 꺼서(같은 시각 칩이 겹치지 않게)
      BK.sets.splice(BK.sets.indexOf(ST) + 1, 0, cp); selectSet(cp.id); E.sel = -1;
      E.panel = { k: 'name', id: cp.id, val: cp.name }; render(); nameFocus(); return;
    }
    if (k === 'tscopy') { E.panel = { k: 'copy', id: ST.id, sel: [] }; E.sel = -1; render(); return; }
    if (k === 'copyok' && E.panel && E.panel.k === 'copy') { var cnt2 = copyDo(E.panel.sel); E.panel = null; E.say = cnt2 + '개 시간대에 복사했어요'; log('btn', 'dayopen_ts_copy'); render(); return; }
    if (k === 'setname') { E.panel = { k: 'name', id: ST.id, val: ST.name }; E.sel = -1; render(); nameFocus(); return; }
    if (k === 'nameok' && E.panel) {
      var nv = setName(E.panel.val), px = setById(E.panel.id);
      if (!nv) { if (E.panel.isNew) { E.panel = null; render(); return; } E.panel.err = '이름을 써 주세요'; render(); nameFocus(); return; }
      if (BK.sets.some(function (y) { return y.id !== E.panel.id && y.name === nv; })) { E.panel.err = '같은 이름의 묶음이 있어요'; render(); nameFocus(); return; }
      if (px) { px.name = nv; dbSave(); } E.panel = null; render(); return;
    }
    if (k === 'pnlx') { E.panel = null; render(); return; }
    if (k === 'setdel' && BK.sets.length > 1) { E.panel = { k: 'del', id: ST.id }; E.sel = -1; render(); return; }
    if (k === 'delok' && E.panel && BK.sets.length > 1) {
      var di = BK.sets.indexOf(setById(E.panel.id)); if (di < 0) { E.panel = null; render(); return; }
      var gone = BK.sets.splice(di, 1)[0];
      if (BK.def === gone.id) BK.def = BK.sets[0].id;
      selectSet(BK.sets[Math.min(di, BK.sets.length - 1)].id); E.panel = null; E.sel = -1; chipCheck(); render(); return;
    }
    if (k === 'setdef') { BK.def = ST.id; dbSave(); chipCheck(); render(); return; }
    if (k === 'edit') { E.edit = true; E.sel = -1; log('btn', 'dayopen_edit'); }
    else if (k === 'done') { E.edit = false; E.sel = -1; E.pick = -1; E.site = null; }
    else if (k === 'plus' && n < MAXN) { ST.slots.push(null); save(); }
    else if (k === 'minus' && n > MINN) { ST.slots.pop(); if (E.sel >= ST.slots.length) E.sel = -1; save(); }
    else if (k === 'reset') { ST.slots = (ST.ts && TSBY[ST.ts] ? TSBY[ST.ts].slots : DEF).slice(); E.sel = -1; save(); }
    else if (k === 'left' && s > 0) { swap(s, s - 1); E.sel = s - 1; save(); }
    else if (k === 'right' && s >= 0 && s < n - 1) { swap(s, s + 1); E.sel = s + 1; save(); }
    else if (k === 'clear' && s >= 0) { ST.slots[s] = null; save(); }
    else if (k === 'pick' && s >= 0) { E.pick = s; E.site = null; }
    else if (k === 'pickx') { E.pick = -1; E.site = null; }
    else if (k === 'siteedit' && s >= 0 && isSite(ST.slots[s])) { E.pick = s; E.site = { url: ST.slots[s].u, name: ST.slots[s].n || '', err: '' }; }
    else if (k === 'siteback') { E.site = null; }
    else if (k === 'siteclr' && E.site) { E.site.url = ''; E.site.err = ''; render(); siteFocus(true); return; }
    else if (k === 'sitesave' && E.site) {
      var pi = parseSite(E.site.url);
      if (!pi.ok) { E.site.err = pi.err; render(); siteFocus(true); return; }
      putSite(E.pick, pi.url, E.site.name);
    }
    else if (k === 'sitepaste' && E.site) {
      navigator.clipboard.readText().then(function (tx) {
        if (!E.site) return; E.site.url = String(tx || '').trim().slice(0, 2048); E.site.err = E.site.url ? '' : '복사해 둔 주소가 없어요'; render();
      }, function () { if (!E.site) return; E.site.err = '붙여넣기 단추를 쓸 수 없어요. 주소 칸을 길게 누르거나 Ctrl+V 로 붙여 넣어 주세요'; render(); siteFocus(true); });
      return;
    }
    else if (k === 'remind') { ST.remind.on = !ST.remind.on; if (ST.remind.on && !ST.remind.time) ST.remind.time = firstClass(); save(); chipCheck(); }
    else if (k === 'tminus' || k === 'tplus') {
      var m = /^(\d{2}):(\d{2})$/.exec(remindTime()), v = (+m[1] * 60 + +m[2] + (k === 'tplus' ? 5 : -5) + 1440) % 1440;
      v = Math.round(v / 5) * 5 % 1440; ST.remind.time = pad(Math.floor(v / 60)) + ':' + pad(v % 60); save();
    }
    render();
  }
  function swap(a, b) { var x = ST.slots[a]; ST.slots[a] = ST.slots[b]; ST.slots[b] = x; }
  function sayNow() { var bx = box(), sr = bx && bx.querySelector('.do-sr'); if (sr) sr.textContent = E.say || ''; E.say = ''; }

  // ───────── 바꾸기: 칸을 끌어서 순서 바꾸기(pointer events — 터치 칠판·태블릿·마우스) ─────────
  // 칸을 약 0.2초 누르고 있거나 8px 넘게 끌면 칸이 떠올라 손가락을 따라와요(살짝 커지고 그림자). 다른 칸 위로 가면 그 칸들이 한 칸씩 비켜 주고,
  // 놓으면 그 자리에 들어가며 바로 저장(앞뒤 칸은 한 칸씩 밀려요 — 서로 바꾸기가 아니라 끼워 넣기). 칸 줄 밖에서 놓거나 Esc·취소되면 원래 자리로.
  // 빈 칸(+)도 똑같이 끌어 옮겨요(실행할 때는 어차피 건너뛰어요). 짧게 누르면(끌지 않으면) 지금처럼 칸 고르기 → 아래 줄.
  // 0.2초를 넘겨 눌렀어도 움직이지 않고 제자리에서 떼면 짧게 누른 것과 같아요(느리게 누르는 손가락도 칸이 골라지게).
  // touch-action:none 은 바꾸기 화면의 칸에만(css). 보기 화면(실행 전 창)의 칸은 끌리지 않아요. 움직임 줄이기 설정이면 비켜 주기·내려앉기 움직임 없이 바로.
  var D = null, dragNoClick = 0, HOLD = 200, SLOP = 8;
  function calm() { try { return global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function dragMenu(e) { if (E.edit && e.target.closest && e.target.closest('button.do-slot')) e.preventDefault(); } // 길게 누르기 메뉴(터치) 막기
  function dragDown(e) {
    if (D || !E.edit || E.pick >= 0 || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var el = e.target.closest && e.target.closest('button.do-slot[data-slot]'); if (!el) return;
    var row = el.parentNode, els = [].slice.call(row.querySelectorAll('button.do-slot[data-slot]'));
    if (els.length < 2) return;
    D = { id: e.pointerId, el: el, row: row, els: els, o: +el.dataset.slot, t: +el.dataset.slot, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, on: false, moved: false, out: false };
    try { el.setPointerCapture(e.pointerId); } catch (x) {}
    el.addEventListener('pointermove', dragMove); el.addEventListener('pointerup', dragUp); el.addEventListener('pointercancel', dragCancel); el.addEventListener('lostpointercapture', dragCancel);
    document.addEventListener('keydown', dragKey, true);
    D.hold = setTimeout(function () { if (D && !D.on) dragLift(); }, HOLD);
  }
  function dragLift() {
    var r = D.el.getBoundingClientRect();
    D.s = r.width / (D.el.offsetWidth || r.width) || 1; // 상황판은 1920×1080 무대를 화면 크기로 줄여 보여요 → 손가락 이동(px)을 무대 좌표로
    D.rects = D.els.map(function (x) { return x.getBoundingClientRect(); });
    D.step = D.rects.length > 1 ? (D.rects[1].left - D.rects[0].left) / D.s : 0;
    var a = D.rects[0], z = D.rects[D.rects.length - 1], mx = (a.width) * .45, my = a.height * .6;
    D.zone = { l: a.left - mx, r: z.right + mx, t: a.top - my, b: a.bottom + my };
    D.c0 = (r.left + r.right) / 2;
    D.sel = D.el.classList.contains('sel');
    D.on = true; clearTimeout(D.hold);
    D.row.classList.add('dragging'); D.el.classList.add('drag');
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (x) {}
    dragPaint();
  }
  function dragMove(e) {
    if (!D || e.pointerId !== D.id) return;
    D.x = e.clientX; D.y = e.clientY;
    var far = Math.abs(D.x - D.x0) > SLOP || Math.abs(D.y - D.y0) > SLOP;
    if (far) D.moved = true;
    if (!D.on) { if (far) dragLift(); return; }
    e.preventDefault();
    var px = D.x, py = D.y, z = D.zone;
    D.out = px < z.l || px > z.r || py < z.t || py > z.b;
    if (D.out) D.t = D.o;
    else { // 끌고 있는 칸의 가운데가 지난 칸 수만큼 자리를 옮겨요
      var c = D.c0 + (px - D.x0), t = 0;
      D.rects.forEach(function (r, j) { if (j !== D.o && (r.left + r.right) / 2 < c) t++; });
      D.t = t;
    }
    dragPaint();
  }
  function dragPaint() {
    var dx = (D.x - D.x0) / D.s, dy = (D.y - D.y0) / D.s, o = D.o, t = D.t;
    D.el.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + (calm() ? 1.03 : 1.08) + ')';
    D.el.classList.toggle('out', D.out);
    D.els.forEach(function (x, j) {
      if (j === o) return;
      var sh = o < t && j > o && j <= t ? -D.step : t < o && j >= t && j < o ? D.step : 0;
      x.style.transform = sh ? 'translateX(' + sh + 'px)' + (x.classList.contains('sel') ? ' translateY(-6px)' : '') : '';
    });
  }
  function dragKey(e) { if (D && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dragEnd(false); } }
  function dragUp(e) { if (D && e.pointerId === D.id) dragEnd(true); }
  function dragCancel(e) { if (D && (!e || e.pointerId === D.id)) dragEnd(false); }
  function dragUnbind() {
    var el = D.el; clearTimeout(D.hold);
    el.removeEventListener('pointermove', dragMove); el.removeEventListener('pointerup', dragUp); el.removeEventListener('pointercancel', dragCancel); el.removeEventListener('lostpointercapture', dragCancel);
    document.removeEventListener('keydown', dragKey, true);
    try { if (el.hasPointerCapture && el.hasPointerCapture(D.id)) el.releasePointerCapture(D.id); } catch (x) {}
  }
  function dragEnd(drop) {
    if (!D) return;
    var d = D; dragUnbind(); D = null;
    if (!d.on) return; // 끌기 전에 뗌 → 보통 click(칸 고르기)
    var o = d.o, t = drop && !d.out ? d.t : o, still = !d.moved && t === o;
    if (!still) dragNoClick = Date.now() + 450; // 움직였다면 이어서 오는 click 은 무시. 제자리 길게 누르기는 click 그대로 → 칸 고르기
    if (t === o) { // 원래 자리로 내려앉기
      d.row.classList.remove('dragging');
      d.els.forEach(function (x) { if (x !== d.el) x.style.transform = ''; });
      var el = d.el;
      if (calm()) { el.classList.remove('drag', 'out'); el.style.transform = ''; return; }
      el.classList.add('back'); el.classList.remove('out'); el.style.transform = d.sel ? 'translateY(-6px)' : 'translate(0,0)';
      setTimeout(function () { el.classList.remove('drag', 'back'); el.style.transform = ''; }, 230);
      if (!still) chime();
      return;
    }
    var fr = d.el.getBoundingClientRect();
    var v = ST.slots.splice(o, 1)[0]; ST.slots.splice(t, 0, v);
    if (E.sel === o) E.sel = t; else if (E.sel > o && E.sel <= t) E.sel--; else if (E.sel >= t && E.sel < o) E.sel++;
    save(); chime(); render();
    E.say = (o + 1) + '번 칸을 ' + (t + 1) + '번 자리로 옮겼어요'; sayNow();
    var bx = box(), ne = bx && bx.querySelector('button.do-slot[data-slot="' + t + '"]');
    if (!ne || calm()) return;
    var nr = ne.getBoundingClientRect(); // 놓은 곳에서 새 자리로 살짝 내려앉기(FLIP)
    var fx = ((fr.left + fr.right) - (nr.left + nr.right)) / 2 / d.s, fy = ((fr.top + fr.bottom) - (nr.top + nr.bottom)) / 2 / d.s;
    ne.classList.add('drag'); ne.style.transform = 'translate(' + fx.toFixed(1) + 'px,' + fy.toFixed(1) + 'px) scale(1.08)';
    void ne.offsetWidth;
    ne.classList.add('back'); ne.style.transform = E.sel === t ? 'translateY(-6px)' : 'translate(0,0)';
    setTimeout(function () { ne.classList.remove('drag', 'back'); ne.style.transform = ''; }, 260);
  }

  // ───────── 급식(오늘의 급식판 학습지 앱)을 상황판 안 창으로 ─────────
  // 같은 탭으로 가면(하단 바 「급식」) 상황판을 떠나서 하루 열기가 끊겨요 → 급식판 차리기 창(js/tray-link.js)과 같은 모양의 iframe 창으로 열어요.
  // 앱 안의 「상황판으로 돌아가기」(../weather/) 를 누르거나 그쪽으로 이동하면 창을 닫아요(상황판 안에 상황판이 또 뜨지 않게).
  var mealOv = null;
  function openMeal() {
    if (global.JMMeal) return JMMeal.open(); // 한 가지 방식(js/meal-link.js: 안 창 + 「상황판으로」 + 막히면 새 창 안내). 없으면 아래 예전 창
    if (document.querySelector('#lunchFs, #songFs')) return false;
    if (!mealOv) {
      mealOv = document.createElement('div'); mealOv.id = 'doMealOv'; mealOv.className = 'sg-ov tl-ov do-meal'; mealOv.hidden = true;
      mealOv.setAttribute('role', 'dialog'); mealOv.setAttribute('aria-modal', 'true'); mealOv.setAttribute('aria-label', '오늘의 급식');
      mealOv.innerHTML = '<div class="tl-back"></div><div class="tl-box"><div class="tl-head"><img class="tl-mas" alt=""><b class="tl-title">오늘의 급식</b>' +
        '<button type="button" class="tl-x" aria-label="오늘의 급식 닫기">' + X.replace(/40/g, '30') + '<span>닫기</span></button></div><div class="tl-body"><p class="tl-wait">급식판을 펴는 중이에요…</p></div></div>';
      mealOv.querySelector('.tl-x').addEventListener('click', closeMeal);
      ($('ui') || document.body).appendChild(mealOv);
    }
    if (!mealOv.hidden) return true;
    mealOv.querySelector('.tl-mas').src = mascot();
    var f = document.createElement('iframe'); f.className = 'tl-frame'; f.title = '오늘의 급식'; f.setAttribute('allow', 'autoplay; fullscreen'); f.src = '../?from=board&view=today';
    f.addEventListener('load', function () {
      try {
        var w = f.contentWindow;
        if (/\/weather\/?(index\.html)?$/.test(w.location.pathname)) { closeMeal(); return; }
        w.document.addEventListener('click', function (e) {
          var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return;
          var u = new URL(a.getAttribute('href'), w.location.href);
          if (u.origin === location.origin && /\/weather\/?(index\.html)?$/.test(u.pathname)) { e.preventDefault(); e.stopImmediatePropagation(); closeMeal(); }
        }, true);
      } catch (e) {}
    });
    mealOv.querySelector('.tl-body').appendChild(f);
    mealOv.hidden = false;
    log('popup', 'dayopen_meal');
    try { if (B().duck) B().duck(true); } catch (e) {}
    document.addEventListener('keydown', mealKey, true);
    return true;
  }
  function closeMeal() {
    if (!mealOv || mealOv.hidden) return;
    var f = mealOv.querySelector('iframe'); if (f) { f.src = 'about:blank'; f.remove(); }
    try { if (global.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    mealOv.hidden = true;
    document.removeEventListener('keydown', mealKey, true);
    try { if (B().duck) B().duck(false); } catch (e) {}
  }
  function mealKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closeMeal(); } }

  // ───────── 인터넷 사이트 칸을 상황판 안 창으로 ─────────
  // 급식 창과 같은 .sg-ov 창(진행 중엔 90%로 위쪽에). iframe sandbox: 스크립트·같은 출처·양식·팝업만(상황판 자체를 다른 곳으로 보내지 못해요).
  // 위쪽에 사이트 이름·짧은 주소, 「안 보이면 새 탭으로」, 큰 「닫기」. 열기 방식이 tab 이거나 막힘이 의심되면 「새 탭으로 열기」 판.
  // 새 탭으로 연 뒤에는 창은 「새 탭에서 열었어요」 판으로 남아(창이 닫힌 것으로 보고 다음 칸으로 넘어가지 않게) 진행 띠에 「다 보셨으면 「다음」을 눌러 주세요」.
  // 통계는 popup:dayopen_site · btn:dayopen_site_tab 만(주소·사이트 이름은 남기지 않아요).
  var siteOv = null, siteT = 0, siteCur = null;
  function duck(on) { try { if (B().duck) B().duck(on); } catch (e) {} }
  function openSite(p) {
    if (document.querySelector('#lunchFs, #songFs')) return false;
    var info = p && p.info; if (!info || !info.ok) return false;
    if (!siteOv) {
      siteOv = document.createElement('div'); siteOv.id = 'doSiteOv'; siteOv.className = 'sg-ov tl-ov do-site'; siteOv.hidden = true;
      siteOv.setAttribute('role', 'dialog'); siteOv.setAttribute('aria-modal', 'true');
      siteOv.innerHTML = '<div class="tl-back"></div><div class="tl-box do-sbox"><div class="tl-head do-shead"><img class="do-sic" alt=""><div class="do-stt"><b class="tl-title"></b><small class="do-surl"></small></div>' +
        '<button type="button" class="do-stab" data-s="tab">안 보이면 새 탭으로</button>' +
        '<button type="button" class="tl-x" data-s="close" aria-label="사이트 닫기">' + X.replace(/40/g, '34') + '<span>닫기</span></button></div>' +
        '<div class="tl-body"><p class="tl-wait">사이트를 여는 중이에요…</p><p class="do-shint" hidden>화면이 비어 있거나 「연결을 거부했습니다」가 보이면 → 위 「안 보이면 새 탭으로」</p>' +
        '<div class="do-sblk" hidden><img class="do-sbm" alt=""><div class="do-sbt"><b></b><span></span><div class="do-sbb"></div></div></div></div></div>';
      siteOv.addEventListener('click', siteClick);
      ($('ui') || document.body).appendChild(siteOv);
    }
    closeSite();
    siteCur = { p: p, info: info, loaded: false, tab: false, blk: '' };
    siteOv.setAttribute('aria-label', p.name);
    siteOv.querySelector('.do-sic').src = V(IC + 'btn_site.svg');
    siteOv.querySelector('.tl-title').textContent = p.name;
    siteOv.querySelector('.do-surl').textContent = shortUrl(info.url);
    siteOv.querySelector('.do-stab').hidden = info.mode.k === 'tab';
    siteOv.querySelector('.tl-wait').hidden = false;
    if (info.mode.k === 'tab') siteBlock('tab');
    else {
      var f = document.createElement('iframe'); f.className = 'tl-frame do-sframe'; f.title = p.name;
      f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation');
      f.setAttribute('allow', 'autoplay; fullscreen; encrypted-media; picture-in-picture');
      f.setAttribute('allowfullscreen', '');
      f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); // 유튜브 embed 는 Referer(상황판 출처)가 있어야 재생돼요 — 주소 경로는 보내지 않아요
      f.addEventListener('load', siteLoaded);
      f.src = info.mode.src;
      siteOv.querySelector('.tl-body').insertBefore(f, siteOv.querySelector('.do-sblk'));
      siteT = setTimeout(function () { if (siteCur && !siteCur.loaded && !siteCur.tab) siteBlock('slow'); }, LOAD_WAIT);
    }
    siteOv.hidden = false;
    log('popup', 'dayopen_site');
    duck(true);
    document.addEventListener('keydown', siteKey, true);
    return true;
  }
  function siteLoaded(e) {
    var f = e.target; if (!siteCur || !f.isConnected || siteCur.tab) return;
    var blank = false, same = false;
    try { same = new URL(f.src).origin === location.origin; } catch (x) {}
    try { // 같은 출처일 때만 속을 볼 수 있어요: 막힌 문서(오류 화면)는 contentDocument 가 null, 빈 문서도 막힘으로
      var d = f.contentDocument;
      if (d) { var bd = d.body; blank = d.URL === 'about:blank' || !bd || (!bd.children.length && !bd.textContent.trim()); } else blank = same;
    } catch (x) { blank = same; }
    siteCur.loaded = true; clearTimeout(siteT);
    siteOv.querySelector('.tl-wait').hidden = true;
    if (blank) siteBlock('blank'); else if (siteCur.blk === 'slow') siteUnblock();
    if (!blank && !same && siteCur.info.mode.k === 'frame') { // 다른 출처는 막혔는지 알 수 없어서 잠깐 안내(7초)
      var h = siteOv.querySelector('.do-shint'); h.hidden = false; h.classList.remove('out');
      clearTimeout(siteCur.hintT); siteCur.hintT = setTimeout(function () { h.classList.add('out'); }, 7000);
    }
  }
  function siteBlock(why) {
    if (!siteCur) return; siteCur.blk = why;
    var bl = siteOv.querySelector('.do-sblk'), m = siteCur.info.mode, op = why === 'opened';
    bl.querySelector('.do-sbm').src = mascot();
    bl.querySelector('b').textContent = op ? '새 탭에서 열었어요' : '이 사이트는 상황판 안에서 열 수 없어요';
    bl.querySelector('span').textContent = op ? '다 보셨으면 이 화면으로 돌아와 아래 ' + nextWord() + ' 눌러 주세요' : why === 'slow' ? '사이트가 대답하지 않아요(막혀 있거나 느려요). 새 탭으로 열어 보세요.' :
      why === 'blank' ? '사이트가 상황판 안에서 열리는 것을 막아 두었어요.' : (m.why || '') + '.';
    bl.querySelector('.do-sbb').innerHTML = '<button type="button" class="do-btn main do-sgo" data-s="tab">' + (op ? '새 탭으로 다시 열기' : '새 탭으로 열기') + '</button>' +
      (why === 'slow' ? '<button type="button" class="do-btn soft" data-s="wait">조금 더 기다리기</button>' : '') +
      (why === 'tab' && m.learned ? '<button type="button" class="do-btn soft" data-s="retry">상황판 안에서 다시 해 보기</button>' : '');
    bl.classList.toggle('opened', op);
    bl.hidden = false; siteOv.querySelector('.tl-wait').hidden = true;
  }
  function nextWord() { return R && R.i >= R.list.length - 1 ? '「다 했어요」를' : '「다음」을'; } // 진행 띠 오른쪽 단추 이름과 맞춰요
  function siteUnblock() { if (siteOv) siteOv.querySelector('.do-sblk').hidden = true; if (siteCur) siteCur.blk = ''; }
  function siteClick(e) {
    var b = e.target.closest('[data-s]'); if (!b || !siteCur) return;
    var k = b.dataset.s; chime();
    if (k === 'close') closeSite();
    else if (k === 'tab') siteTab(b.classList.contains('do-stab'));
    else if (k === 'wait') { siteUnblock(); clearTimeout(siteT); siteT = setTimeout(function () { if (siteCur && !siteCur.loaded && !siteCur.tab) siteBlock('slow'); }, LOAD_WAIT * 2); }
    else if (k === 'retry') { var p = siteCur.p; siteMarkTab(siteCur.info.url, false); p.info = parseSite(p.site.u); openSite(p); }
  }
  function siteTab(fromHead) {
    var info = siteCur.info;
    try { global.open(info.url, '_blank', 'noopener,noreferrer'); } catch (x) {}
    log('btn', 'dayopen_site_tab');
    if (info.mode.k === 'frame' && (fromHead || siteCur.blk === 'slow' || siteCur.blk === 'blank')) siteMarkTab(info.url, true); // 다음부터는 바로 새 탭 안내
    var f = siteOv.querySelector('iframe'); if (f) { f.src = 'about:blank'; f.remove(); } // 안 창 소리와 겹치지 않게
    siteCur.tab = true; clearTimeout(siteT); siteOv.querySelector('.do-shint').hidden = true;
    siteOv.querySelector('.do-stab').hidden = true;
    siteBlock('opened');
    if (R) { R.tabMsg = true; paint(); }
  }
  function closeSite() {
    clearTimeout(siteT);
    if (!siteOv) return;
    var f = siteOv.querySelector('iframe'); if (f) { f.src = 'about:blank'; f.remove(); }
    siteOv.querySelector('.do-sblk').hidden = true; siteOv.querySelector('.do-shint').hidden = true;
    if (siteCur) clearTimeout(siteCur.hintT);
    var was = !siteOv.hidden;
    siteOv.hidden = true; siteCur = null;
    if (was) { document.removeEventListener('keydown', siteKey, true); duck(false); }
  }
  // ───────── 에이랩 프로그램 칸을 상황판 안 창으로(갤러리와 같은 격리 iframe) ─────────
  var galOv = null, galCur = null;
  function galKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closeGal(); } }
  function galMsg(h, p) {
    if (!galOv) return; var b = galOv.querySelector('.tl-body'), f = b.querySelector('iframe'); if (f) f.remove();
    b.innerHTML = '<div class="do-sblk opened"><img class="do-sbm" alt="" src="' + esc(mascot()) + '"><div class="do-sbt"><b>' + esc(h) + '</b><span>' + esc(p) + '</span><div class="do-sbb"><button type="button" class="do-btn main do-sgo" data-g="close">닫기</button></div></div></div>';
  }
  function openGal(p) {
    if (document.querySelector('#lunchFs, #songFs')) return false;
    if (!global.JMGallery || !JMGallery.loadHtml || !global.JMGalleryCore || !JMGalleryCore.makeFrame) return false;
    if (!galOv) {
      galOv = document.createElement('div'); galOv.id = 'doGalOv'; galOv.className = 'sg-ov tl-ov do-site do-gal'; galOv.hidden = true;
      galOv.setAttribute('role', 'dialog'); galOv.setAttribute('aria-modal', 'true');
      galOv.innerHTML = '<div class="tl-back"></div><div class="tl-box do-sbox"><div class="tl-head do-shead"><img class="do-sic" alt=""><div class="do-stt"><b class="tl-title"></b><small class="do-surl">🛡 에이랩 · 격리된 창</small></div>' +
        '<button type="button" class="tl-x" data-g="close" aria-label="프로그램 닫기">' + X.replace(/40/g, '34') + '<span>닫기</span></button></div><div class="tl-body"></div></div>';
      galOv.addEventListener('click', function (e) { var b = e.target.closest('[data-g]'); if (b) { chime(); closeGal(); } });
      ($('ui') || document.body).appendChild(galOv);
    }
    closeGal();
    var tok = galCur = { id: p.gal.id }, ov = galOv;
    ov.setAttribute('aria-label', p.name);
    ov.querySelector('.do-sic').src = V(IC + 'btn_gallery.svg');
    ov.querySelector('.tl-title').textContent = p.name;
    ov.querySelector('.tl-body').innerHTML = '<p class="tl-wait">프로그램을 여는 중이에요…</p>';
    ov.hidden = false; log('popup', 'dayopen_gal'); duck(true);
    document.addEventListener('keydown', galKey, true);
    JMGallery.apps().then(function (list) {
      if (galCur !== tok) return;
      var a = list.filter(function (x) { return x.id === p.gal.id; })[0];
      if (!a) { // 따로 떼어 독립한 프로그램(예: 시계 친구): 번호가 같은 바깥 카드(links.json)가 있으면 그 주소로 열어요
        var ls = JMGallery._state && JMGallery._state.links, ln = ((ls && ls.items) || []).filter(function (x) { return x.id === p.gal.id && !x.hidden; })[0], sp = ln && siteProg({ u: ln.url, n: ln.title, ic: 'btn_gallery.svg' });
        if (sp) { closeGal(); openSite(sp); return; }
      }
      if (!a) { galMsg('에이랩에서 찾을 수 없어요', '이 프로그램은 내려갔거나 이름이 바뀌었어요. 「바꾸기」에서 다시 골라 주세요.'); return; }
      ov.querySelector('.tl-title').textContent = a.title || p.name;
      return JMGallery.loadHtml(a).then(function (html) {
        if (galCur !== tok) return;
        var b = ov.querySelector('.tl-body'); b.innerHTML = '';
        var f = JMGalleryCore.makeFrame(html, a.title, false); f.className = 'tl-frame do-sframe'; b.appendChild(f);
      }, function (er) {
        if (galCur !== tok) return;
        var m = er && er.message;
        galMsg(m === 'blocked' ? '지금은 쓸 수 없어요' : m === 'sha' ? '파일이 달라졌어요' : '열지 못했어요', m === 'blocked' ? '관리자가 잠시 내려 둔 프로그램이에요.' : m === 'sha' ? '올릴 때의 파일과 달라서 열지 않았어요.' : '프로그램 파일을 받지 못했어요. 인터넷을 확인해 주세요.');
      });
    });
    return true;
  }
  function closeGal() {
    if (!galOv) return;
    var f = galOv.querySelector('iframe'); if (f) { f.src = 'about:blank'; f.remove(); }
    var was = !galOv.hidden; galOv.hidden = true; galCur = null;
    if (was) { document.removeEventListener('keydown', galKey, true); duck(false); }
  }
  function siteKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closeSite(); } }

  // ───────── 실행 ─────────
  var R = null, layer = null, poll = 0, lastTouch = Date.now();
  var OVSEL = '.jmof, .jmwq, .jmcal, .jmth, .jmdu, .vid-ov, .evt-v, .ttu-wrap.fixed, #songFs, #lunchFs, .sg-ov:not([hidden]):not(#doMark)';
  function busy(p) {
    try {
      if (B().modalName && B().modalName()) return true;
      if (document.body.classList.contains('adm-open')) return true;
      if (document.querySelector(OVSEL)) return true;
      if (p && p.card) { var c = document.querySelector(p.card); if (c && !c.hidden && !c.classList.contains('out')) return true; }
    } catch (e) {}
    return false;
  }
  function closeAll(p) {
    try { if (B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
    ['.jmof [data-act="close"]', '.jmwq [data-act="close"]', '.jmcal [data-act="close"]', '.jmth [data-act="close"]', '#songFs .sng-fx', '#lunchFs .lnc-fx'].forEach(click);
    try { if (global.JMTray && JMTray.isOpen && JMTray.isOpen()) JMTray.close(); } catch (e) {}
    try { if (global.JMHangulFlip && JMHangulFlip.cancel) JMHangulFlip.cancel(); } catch (e) {} // 받는 중이던 글자 짝꿍이 다음 활동 위로 뒤늦게 뜨지 않게
    closeMeal(); try { if (global.JMMeal && JMMeal.isOpen()) JMMeal.close(); } catch (e) {} closeSite(); closeGal();
    try { if (global.JMGallery && JMGallery.isOpen && JMGallery.isOpen()) JMGallery.close(); } catch (e) {}
    click('.jmdu [data-act="close"]');
    if (p && p.card) { var c = document.querySelector(p.card); if (c && !c.hidden) click(p.closeSel); }
  }
  function ensureLayer() {
    if (layer) return;
    var ui = $('ui') || document.body;
    var mk = document.createElement('div'); mk.id = 'doMark'; mk.className = 'sg-ov do-mark'; mk.hidden = true; mk.setAttribute('aria-hidden', 'true'); ui.appendChild(mk);
    var dim = document.createElement('div'); dim.id = 'doDim'; dim.className = 'do-dim'; dim.hidden = true; dim.setAttribute('aria-hidden', 'true'); ui.appendChild(dim);
    layer = document.createElement('div'); layer.id = 'doLayer'; layer.className = 'do-layer'; layer.hidden = true;
    layer.innerHTML = '<div class="do-acts" role="group" aria-label="이 단계의 활동" hidden></div>' +
      '<div class="do-band" role="region" aria-label="하루 열기 진행">' +
      '<img class="do-bmas" alt="">' +
      '<div class="do-btx"><small>하루 열기</small><b class="do-bnow"></b></div>' +
      '<div class="do-steps" aria-hidden="true"></div>' +
      '<p class="do-bmsg" role="status" aria-live="polite"></p>' +
      '<div class="do-ask" role="group" aria-label="하루 열기를 멈출까요?" hidden><b>하루 열기를 멈출까요?</b>' +
      '<button type="button" class="do-ab main" data-r="resume">계속</button><button type="button" class="do-ab" data-r="halt">멈추기</button></div>' +
      '<button type="button" class="do-bb" data-r="prev">' + L_ARR + '<span>이전</span></button>' +
      '<button type="button" class="do-bb main" data-r="next"><span>다음</span>' + R_ARR + '</button>' +
      '<button type="button" class="do-bb stop" data-r="stop"><span>끝내기</span></button></div>' +
      '<div class="do-done" hidden><div class="do-dcard"><span class="do-dsun" aria-hidden="true"></span><img class="do-dmas" alt="정이와 무니">' +
      '<div class="do-dtx"><b>오늘 하루를 시작해요!</b><span class="do-dsub"></span></div></div></div>';
    document.body.appendChild(layer);
    layer.addEventListener('click', function (e) {
      if (e.target.closest('.do-done')) { end(); return; }
      var ab = e.target.closest('[data-a]'); if (ab && R) { var t0 = Date.now(); if (t0 - (R.lock || 0) < 600) return; R.lock = t0; chime(); runAct(ab.dataset.a); return; }
      var b = e.target.closest('[data-r]'); if (!b || b.disabled || !R) return;
      var t = Date.now(); if (t - (R.lock || 0) < 600) return; R.lock = t;
      chime();
      if (b.dataset.r === 'next') { log('btn', 'dayopen_next'); next(); }
      else if (b.dataset.r === 'prev') { log('btn', 'dayopen_prev'); if (R.i > 0) go(R.i - 1); }
      else if (b.dataset.r === 'resume') { log('btn', 'dayopen_resume'); go(R.i); } // 같은 칸을 다시 열어요
      else if (b.dataset.r === 'halt') { log('btn', 'dayopen_stop'); closeAll(R.list[R.i]); end(); }
      else { log('btn', 'dayopen_stop'); closeAll(R.list[R.i]); end(); }
    });
    addEventListener('resize', place);
    document.addEventListener('pointerdown', function () { lastTouch = Date.now(); }, { capture: true, passive: true });
  }
  function place() {
    if (!layer || layer.hidden) return;
    var st = $('stage'); if (!st) return;
    // 폰 세로·폴드 펼침(가로세로 비 1.5 미만)에서는 창이 열리면 무대가 그 창에 맞춰 커져서 화면 밖으로 나가요 → 진행 띠는 무대가 아니라 화면 너비에 맞춰 화면 맨 아래에 놓아요
    var narrow = innerWidth / Math.max(1, innerHeight) < 1.5, s, left, top;
    if (narrow) { s = innerWidth / 1920; left = 0; top = innerHeight - 1080 * s; }
    else { var r = st.getBoundingClientRect(); s = r.width / 1920 || 1; left = r.left; top = r.top; }
    layer.style.left = left + 'px'; layer.style.top = top + 'px'; layer.style.transform = 'scale(' + s + ')';
    document.documentElement.style.setProperty('--do-fs-bottom', Math.max(0, Math.round(innerHeight - (top + 1080 * s) + BAND * s)) + 'px');
  }
  function setRun(on) {
    ensureLayer();
    var st = $('stage');
    if (st) st.classList.toggle('do-run', on);
    document.documentElement.classList.toggle('do-running', on);
    $('doMark').hidden = !on; $('doDim').hidden = !on; layer.hidden = !on;
    if (on) place();
    try { dispatchEvent(new Event('resize')); } catch (e) {} // 좁은 화면: 아래 자리를 비우거나 돌려주도록 무대를 다시 맞춰요(css do-running)
  }
  function itemMode(p) { // 미리보기 창(공부 시간·쉬는 시간 할 일)은 .sg-ov 표시가 있으면 스스로 숨어서, 그 칸 동안만 꺼요
    var card = !!(p && p.card);
    $('doMark').hidden = card; $('doDim').hidden = card;
    var st = $('stage'); if (st) st.classList.toggle('do-card', card);
  }
  function runList() { var ex = todayExtra(); return (ex ? [ex] : []).concat(ST.slots.map(progOf).filter(function (p) { return p && !availOf(p); })); }
  // 반이 없는데 시간표 칸이 있으면: 시작하기 전에 한 번만 물어요(반 고르기 → 저장하면 이어서 시작 · 「나중에」면 시간표 칸을 빼고 시작).
  // 예전에는 진행 띠·「시간표 활동」 단추가 반 고르기 화면의 「나중에 할게요」·저장 단추를 덮었어요(2026-12-22).
  function hasClass() {
    try {
      var T = global.JMTT; if (!T || !T.core || !T.core.getClass) return true; // 시간표 모듈이 없으면 묻지 않아요
      if (T.core.getClass()) return true;
      if (global.JMClassUser && JMClassUser.isSubject && JMClassUser.isSubject()) return true; // 교과 선생님: 「오늘 내 수업」
      if (global.JMFlag && JMFlag.room && JMFlag.room()) return true; // 교실을 고른 기기
    } catch (e) { return true; }
    return false;
  }
  function isTT(p) { return !!p && p.id === 'timetable'; }
  function start(o) {
    o = o || {};
    ST = load(ST && ST.id); // 지금 고른 묶음 그대로(다른 탭에서 바뀐 것까지 다시 읽어요)
    var list = runList(); if (!list.length) return;
    if (list.some(isTT) && !hasClass()) {
      var rooms = false; try { rooms = !!(global.JMFlag && JMFlag.rooms && JMFlag.rooms().length); } catch (e) {}
      if (!o.asked && !rooms && global.JMTT && JMTT.openSetup) { // 교실 고르기(깃발)를 쓰는 학교는 묻지 않고 시간표 칸만 건너뛰어요
        try { if (B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
        try { if (B().closeBar) B().closeBar(); } catch (e) {}
        log('btn', 'dayopen_askclass');
        var want = { ts: ST.ts || '', name: ST.name || '' }; // 반을 저장하면 그 반의 묶음으로 바뀌어요(id 가 달라요) → 같은 시간대·이름의 묶음을 다시 골라 이어가요
        var again = function () {
          ST = load();
          var m = BK.sets.filter(function (x) { return (want.ts && x.ts === want.ts) || (!want.ts && x.name === want.name); })[0];
          if (m) selectSet(m.id);
          start({ asked: true });
        };
        JMTT.openSetup({ then: again, onSkip: again });
        return;
      }
      list = list.filter(function (p) { return !isTT(p); }); if (!list.length) return;
    }
    try { if (B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
    try { if (B().closeBar) B().closeBar(); } catch (e) {}
    hideChip(); markChip(ST.id);
    R = { list: list, i: 0, phase: 'switch', t0: Date.now(), quiet: 0, lock: 0 };
    lastTouch = Date.now();
    setRun(true);
    log('btn', 'dayopen_start');
    layer.querySelector('.do-bmas').src = mascot();
    clearInterval(poll); poll = setInterval(tick, 300);
    go(0);
  }
  function go(i) {
    if (!R) return;
    var was = R.list[R.i];
    R.act = null; R.phase = 'switch'; R.tabMsg = false; closeAll(was);
    R.i = i; paint();
    clearTimeout(R.sw);
    R.sw = setTimeout(function () { // 앞 창이 사라지는 움직임(0.25초 안팎)이 끝난 뒤 열어요
      if (!R) return;
      var p = R.list[R.i], ok = false;
      itemMode(p);
      try { ok = p.open() !== false; } catch (e) { console.warn('[하루 열기]', p.id, e); }
      R.phase = ok ? 'opening' : 'fail'; R.t0 = Date.now(); R.quiet = 0; paint();
    }, 380);
  }
  // 단계 창 아래 활동 단추(예: 날씨 단계의 「온도계 공부」): 등록부의 같은 묶음 활동 · 묶음마다 켜기/끄기·순서(바꾸기 화면)
  function stepActs(p) { return p && p.group && p.id !== 'site' && p.id !== 'gal' && !p.today ? effActs(ST, p.group, false, p.id).map(function (x) { return x.e; }).filter(function (e) { return !availOf(e); }) : []; }
  function runAct(id) {
    if (!R || R.act || (R.phase !== 'open' && R.phase !== 'opening' && R.phase !== 'paused')) return;
    var e = REG.get(id); if (!e || availOf(e)) return;
    var cur = R.list[R.i]; log('btn', 'dayopen_act');
    R.act = e; R.phase = 'actopen'; R.t0 = Date.now(); R.quiet = 0; paint();
    closeAll(cur); clearTimeout(R.sw);
    R.sw = setTimeout(function () {
      if (!R || R.act !== e) return;
      var ok = false; itemMode(e); try { ok = e.open() !== false; } catch (x) { console.warn('[하루 열기]', e.id, x); }
      if (!ok) backToStep(); else R.t0 = Date.now();
    }, 380);
  }
  function backToStep() { if (!R) return; var i = R.i; R.act = null; go(i); }
  function next() { if (!R) return; if (R.i >= R.list.length - 1) finish(); else go(R.i + 1); }
  function tick() {
    if (!R) return;
    place();
    if (document.hidden) lastTouch = Date.now(); // 새 탭으로 연 사이트를 보는 동안은 「안 만짐」으로 세지 않아요
    if (Date.now() - lastTouch > IDLE_END && R.phase !== 'done') { closeAll(R.list[R.i]); end(); return; }
    var p = R.list[R.i];
    if (R.phase === 'opening') {
      if (busy(p)) { R.phase = 'open'; paint(); }
      else if (Date.now() - R.t0 > 8000) { R.phase = 'fail'; R.t0 = Date.now(); paint(); }
    } else if (R.phase === 'open') {
      // 0.9초 동안 아무 창도 없으면 닫힌 것(창에서 창으로 넘어가는 순간은 건너뛰어요).
      // 뒤로·✕·기기 뒤로 가기로 닫은 것은 「다음」이 아니라 일시정지: 진행 띠에 「하루 열기를 멈출까요? [계속][멈추기]」(다음 칸은 진행 띠의 「다음」 단추로만)
      if (!busy(p)) { if (++R.quiet >= 3) { R.phase = 'paused'; R.quiet = 0; log('btn', 'dayopen_pause'); paint(); } } else R.quiet = 0;
    } else if (R.phase === 'paused') { // 멈춰 있는 동안 창이 다시 뜨면(다른 길로 열었어요) 진행으로 돌아가요
      if (busy(p)) { R.phase = 'open'; R.quiet = 0; paint(); }
    } else if (R.phase === 'actopen') { // 활동 단추를 눌렀어요: 창이 뜨면 'act', 안 뜨면 단계 창으로 돌아가요
      if (busy(R.act)) { R.phase = 'act'; R.quiet = 0; paint(); }
      else if (Date.now() - R.t0 > 8000) backToStep();
    } else if (R.phase === 'act') { // 활동 창을 닫으면(✕·◀) 하루 열기 단계 화면으로 돌아와요
      if (!busy(R.act)) { if (++R.quiet >= 3) backToStep(); } else R.quiet = 0;
    } else if (R.phase === 'fail') {
      if (Date.now() - R.t0 > 3000) next();
    }
  }
  function paint() {
    if (!R || !layer) return;
    var n = R.list.length, p = R.list[R.i];
    layer.querySelector('.do-bnow').innerHTML = '<em>' + (R.i + 1) + '</em>/' + n + ' · ' + esc(shortName(p)) + (R.act ? ' ▸ ' + esc(shortName(R.act)) : '');
    layer.querySelector('.do-btx small').textContent = (ST && ST.name ? ST.name : '하루 열기') + ' · ' + dateLine();
    var acts = R.act || R.phase === 'done' || R.phase === 'fail' ? [] : stepActs(p), row = layer.querySelector('.do-acts');
    row.hidden = !acts.length;
    row.innerHTML = acts.map(function (e) { return '<button type="button" class="do-act" data-a="' + esc(e.id) + '"><img src="' + esc(V(IC + e.icon)) + '" alt=""><span>' + esc(shortName(e)) + '</span></button>'; }).join('');
    var stg = $('stage'); if (stg) stg.classList.toggle('do-wact', !!acts.length);
    layer.querySelector('.do-steps').innerHTML = R.list.map(function (q, i) {
      return '<i class="do-st' + (i < R.i ? ' done' : i === R.i ? ' cur' : '') + '"><img src="' + esc(V(IC + q.icon)) + '" alt=""></i>';
    }).join('<span class="do-stl' + '"></span>');
    var bm = layer.querySelector('.do-bmsg');
    bm.textContent = R.phase === 'fail' ? '열지 못했어요 · 곧 다음으로 넘어가요' : R.act ? '다 하고 닫으면 「' + shortName(p) + '」으로 돌아와요' : R.tabMsg ? '다 보셨으면 ' + nextWord() + ' 눌러 주세요' : (R.i < n - 1 ? '다음: ' + shortName(R.list[R.i + 1]) : '마지막이에요');
    bm.classList.toggle('hl', !!R.tabMsg);
    var paused = R.phase === 'paused'; bm.hidden = paused; layer.querySelector('.do-ask').hidden = !paused;
    layer.querySelector('[data-r="prev"]').disabled = R.i === 0;
    var nb = layer.querySelector('[data-r="next"] span'); nb.textContent = R.i < n - 1 ? '다음' : '다 했어요';
  }
  function finish() {
    if (!R) return;
    closeAll(R.list[R.i]);
    R.phase = 'done'; clearTimeout(R.sw);
    itemMode(null); $('doDim').hidden = true; // 칭찬 화면은 자기 바탕(양옆 채우기 그늘과 같은 진하기)만
    var d = layer.querySelector('.do-done');
    d.querySelector('.do-dmas').src = mascot();
    d.querySelector('.do-dsub').textContent = '하루 열기 ' + R.list.length + '칸을 모두 했어요';
    layer.querySelector('.do-band').hidden = true; layer.querySelector('.do-acts').hidden = true; var sg = $('stage'); if (sg) sg.classList.remove('do-wact');
    d.hidden = false; void d.offsetWidth; d.classList.add('in');
    log('activity', 'dayopen_done');
    setTimeout(function () { speak('오늘 하루를 시작해요!'); }, 300);
    clearTimeout(R.endT); R.endT = setTimeout(end, 4200);
  }
  function end() {
    if (!R) return;
    clearTimeout(R.sw); clearTimeout(R.endT); clearInterval(poll); poll = 0;
    var cc = R.clsChanged; R = null;
    if (cc) setTimeout(classChanged, 0); // 진행 중에 반이 바뀌었으면 끝난 뒤 그 반의 묶음으로
    var d = layer.querySelector('.do-done'); d.hidden = true; d.classList.remove('in');
    layer.querySelector('.do-band').hidden = false;
    itemMode(null); setRun(false);
    var st = $('stage'); if (st) st.classList.remove('do-card', 'do-wact');
    // 쉬는 시간 창들이 기다리던 것이 있으면 바로 다시 보게
    ['JMStudyReady', 'JMBreakTodo', 'JMSong', 'JMLunch'].forEach(function (k) { try { if (global[k] && global[k].update) global[k].update(); } catch (e) {} });
  }

  // ───────── 하루 열기 시간 알림 칩 ─────────
  // 묶음마다 알림을 따로 켜요. 같은 때에 둘 이상이면 ★ 기본 묶음 → 묶음 줄 순서. 닫거나 누른 것은 그날 그 묶음만 다시 안 떠요.
  // 'jm-weather.dayopen.chip' = { d:yyyymmdd, ids:[묶음 id] } (옛 값 'yyyymmdd' 문자열은 그날 모두 닫은 것으로)
  var chip = null;
  function chipRead() {
    var v = null; try { v = localStorage.getItem(CHIP); } catch (e) {}
    var today = ymd(nowD());
    if (v === today) return { d: today, ids: ['*'] };
    try { var o = JSON.parse(v || 'null'); if (o && o.d === today && Array.isArray(o.ids)) return o; } catch (e) {}
    return { d: today, ids: [] };
  }
  function chipDone(id) { var o = chipRead(); return o.ids.indexOf('*') >= 0 || o.ids.indexOf(id) >= 0; }
  function markChip(id) { var o = chipRead(); if (id && o.ids.indexOf(id) < 0) o.ids.push(id); try { localStorage.setItem(CHIP, JSON.stringify(o)); } catch (e) {} }
  function hideChip() { if (chip && !chip.hidden) { chip.classList.remove('on'); var c = chip; setTimeout(function () { if (!c.classList.contains('on')) c.hidden = true; }, 300); } }
  function chipSet() { // 지금 알릴 묶음(없으면 null)
    var d = nowD(), cur = d.getHours() * 60 + d.getMinutes();
    var off = false; try { off = !!(B().offDay && B().offDay(d)); } catch (e) {}
    if (off) return null;
    var c = BK.sets.filter(function (x) {
      if (!x.remind.on || chipDone(x.id)) return false;
      var m = /^(\d{2}):(\d{2})$/.exec(remindTime(x)), t = +m[1] * 60 + +m[2];
      return cur >= t && cur < t + 15;
    });
    return c.filter(function (x) { return x.id === BK.def; })[0] || c[0] || null;
  }
  function chipCheck() {
    if (R) { hideChip(); return; }
    if (!box()) ST = load(ST && ST.id); // 반이 바뀌었거나 다른 탭에서 고쳤을 수 있어 다시 읽어요
    var x = chipSet();
    if (!x) { hideChip(); return; }
    if (B().modalName && B().modalName()) return; // 창이 열려 있으면 닫힌 뒤에
    if (!chip) {
      chip = document.createElement('div'); chip.id = 'doChip'; chip.className = 'do-chip'; chip.hidden = true;
      chip.innerHTML = '<button type="button" class="do-cgo"><img alt=""><span><b>하루 열기 시간이에요</b><small>눌러서 시작해요</small></span></button>' +
        '<button type="button" class="do-cx" aria-label="오늘은 그만 보기">' + X.replace(/40/g, '30') + '</button><i class="do-ctail" aria-hidden="true"></i>';
      chip.querySelector('.do-cgo').addEventListener('click', function () { var id = chip.dataset.set; markChip(id); hideChip(); chime(); log('btn', 'dayopen_chip'); open(null, id); });
      chip.querySelector('.do-cx').addEventListener('click', function () { markChip(chip.dataset.set); hideChip(); });
      ($('ui') || document.body).appendChild(chip);
    }
    if (chip.dataset.set !== x.id || chip.hidden) {
      chip.dataset.set = x.id;
      chip.querySelector('small').textContent = BK.sets.length > 1 ? '「' + x.name + '」 · 눌러서 시작해요' : '눌러서 시작해요';
    }
    if (chip.hidden) { chip.querySelector('img').src = mascot(); chip.hidden = false; void chip.offsetWidth; chip.classList.add('on'); }
  }

  // 반이 바뀌면 그 반의 묶음으로(진행 중이면 끝난 뒤에). 반 설정은 읽기만 해요.
  function classChanged() {
    if (classKey() === CK) return;
    if (R) { R.clsChanged = true; return; }
    hideChip();
    var open_ = !!box();
    ST = load('def');
    if (open_) { E.sel = -1; E.pick = -1; E.site = null; E.panel = null; render(); }
    chipCheck();
  }
  function onStorage(e) {
    if (!e.key || e.key === 'jm-weather.tt.class') { classChanged(); return; }
    if (e.key === LS && !R) { var keep = ST && ST.id; ST = load(keep); if (box() && E.pick < 0 && !E.site && !E.panel && !D) render(); }
  }

  function init() {
    try { REG.onChange(function () { if (box() && !R && E.pick < 0 && !E.site && !E.panel && !D) render(); else if (R) paint(); }); } catch (e) {}
    setInterval(chipCheck, 15000); setTimeout(chipCheck, 2500);
    addEventListener('jm-tt-class', classChanged); addEventListener('jm-class-change', classChanged); document.addEventListener('jm-class-change', classChanged); addEventListener('jm-flag-student', classChanged);
    addEventListener('storage', onStorage);
    var q = Q.get('dayopen');
    if (q === 'open' || q === 'edit' || q === 'run') setTimeout(function () { if (q === 'run') start({ asked: true }); /* 주소로 바로 시작(점검·자동): 반이 없으면 묻지 않고 시간표 칸만 빼요 */ else open(q); }, 1600);
    if (Q.get('dayopenchip') === '1') setTimeout(function () { ST.remind.on = true; var d = nowD(); ST.remind.time = pad(d.getHours()) + ':' + pad(Math.floor(d.getMinutes() / 5) * 5); dbSave(); try { localStorage.removeItem(CHIP); } catch (e) {} chipCheck(); }, 1800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  global.JMDayOpen = {
    open: open, start: start, stop: function () { if (R) { closeAll(R.list[R.i]); end(); } }, next: next,
    running: function () { return !!R; }, noFs: function () { return !!R; },
    // 통합교육실 학생 묶음 지우기(js/flag-student.js — 반에서 나가거나 친구를 비울 때). pre 로 시작하는 반 키만 지워요.
    dropKeys: function (pre) { if (typeof pre !== 'string' || pre.indexOf('flag-') !== 0) return; DB = dbRead(); Object.keys(DB.classes).forEach(function (k) { if (k.indexOf(pre) === 0) delete DB.classes[k]; }); dbSave(); if (!R) { var keep = CK.indexOf(pre) === 0 ? 'def' : (ST && ST.id); ST = load(keep); } },
    // 하루 세트 편집창(js/dayset-edit.js)이 쓰는 연결 — 저장 묶음(bk)·저장·카드 다시 그리기·옛 바꾸기 화면(「쉽게 고치기」: 칸 끌기·알림)으로 가기
    //   사이트 칸: parseSite(같은 주소 검사) · sites(내 사이트 목록) · remember(목록 맨 앞에) · mine(내 프로그램 data/my_programs.json) · lab(에이랩 작품·바깥 카드)
    ds: { parseSite: parseSite, sites: sitesLoad, remember: siteRemember, mine: mineList, lab: labLists, siteIc: siteIc, bk: function () { return BK; }, save: dbSave, newId: newId, max: MAXSETS, progOf: progOf, avail: availOf, tsl: TSL, def: DEF.slice(), chime: chime, V: V, ic: IC, chip: chipCheck,
      refresh: function () { if (box() && !R && !E.edit) render(); },
      advanced: function (id) { if (!setById(id) || !box()) return false; selectSet(id); E.edit = true; E.sel = -1; E.pick = -1; E.site = null; E.panel = null; render(); return true; } },
    programs: progList, registry: REG, curTs: curTs, slotsOn: slotsOn, dateLine: dateLine, timeSlots: TSL.map(function (t) { return { k: t.k, name: t.name, slots: t.slots.slice() }; }), runAct: runAct, stepActs: function (id) { return stepActs(progOf(id)).map(function (e) { return e.id; }); }, defaults: DEF.slice(), parseSite: parseSite, sites: sitesLoad,
    state: function () { return { cls: CK, set: ST.id, name: ST.name, sets: BK.sets.map(function (x) { return { id: x.id, name: x.name, n: x.slots.length, remind: x.remind.on ? remindTime(x) : '' }; }), defSet: BK.def,
      slots: ST.slots.slice(), def: !!ST.ex, ts: ST.ts || '', nowTs: curTs(), view: E && E.edit ? 'edit' : slotsOn() ? 'cards' : 'detail', sets2: BK.sets.map(function (x) { return { id: x.id, name: x.name, ts: x.ts || '', slots: x.slots.slice() }; }), remind: Object.assign({}, ST.remind), run: R ? { i: R.i, n: R.list.length, phase: R.phase, id: R.list[R.i] && R.list[R.i].id } : null }; }
  };
})(window);
