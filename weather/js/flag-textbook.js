/*
 * flag-textbook.js — 특수학급이 있는 학교 전용 「교과서 모양 카드」
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js 가 자기 자신과 같은 폴더에서 이 파일과 css/flag-textbook.css 를 함께 불러와요(정문은 받지 않아요).
 * 그림: 실제 교과서 표지 사진이 아니에요. 우리가 새로 그린 「교과서 모양」(세로 책 한 권이 가로 칸 안에 살짝 기울어져 있고,
 *        과목 그림 + 큰 글자 + 학년 동그라미)이에요. 교과서가 없는 시간(자율·자치·동아리 …)은 공책 모양이에요.
 * 저장·네트워크: 없음(그림은 코드로 그려요). 나중에 그림 파일(webp)로 바꿀 때는 IMG_DIR 에 slug.webp 를 두고 HAVE 목록에 slug 를 적어요.
 * API: window.JMFlagTextbook { card(name, grade, opts), isBook(name), isEvent(name), slug(name), EVENTS }  opts = { size: 'sm'|'lg', noGrade: true }
 */
(function (G) {
  'use strict';
  var IMG_DIR = '../img/textbooks/';          // PR 4(그림 파일로 바꾸기)에서 쓸 자리 — 지금은 비어 있어요
  var HAVE = {};                                // { slug: true } 그림 파일이 생긴 과목

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function core() { return G.JMTT && G.JMTT.core; }
  function slugOf(name) {
    try { var c = core(); if (c && c.subjectSlug) return c.subjectSlug(name); } catch (e) {}
    return 'study';
  }

  // 책 속 그림(48×70 안에 그려요). 표지 위쪽 55px 정도를 써요(아래는 책 이름 띠)
  var ART = {
    korean: '<text x="6" y="30" font-size="22" font-weight="900" fill="#E0453A">가</text><text x="23" y="48" font-size="19" font-weight="900" fill="#F0A020">나</text><path d="M34 6l8 8-16 16-9 2 2-9z" fill="#3D7BE8"/>',
    math: '<text x="4" y="27" font-size="19" font-weight="900" fill="#2A64D8">1+2</text><circle cx="15" cy="44" r="8" fill="#FFC94D"/><rect x="26" y="36" width="14" height="14" rx="2" fill="#FF7A7A"/>',
    social: '<circle cx="24" cy="30" r="16" fill="#4AA8FF"/><path d="M13 26c5-7 11 0 17-5 4 3 4 8 2 11-6-3-8 4-13 3-4-1-5-6-6-9z" fill="#3BBF7A"/><path d="M8 52h32" stroke="#C97A2B" stroke-width="3"/>',
    science: '<path d="M16 10h16l-3 10v12a10 10 0 11-10 0V20z" fill="#9BE0FF" stroke="#2A8A74" stroke-width="2.5"/><circle cx="22" cy="38" r="3" fill="#fff"/><path d="M24 56c0-8 4-10 9-10-1 7-4 9-9 10z" fill="#3BBF7A"/>',
    english: '<text x="3" y="28" font-size="22" font-weight="900" fill="#E0453A">A</text><text x="17" y="40" font-size="22" font-weight="900" fill="#2A64D8">B</text><text x="29" y="52" font-size="22" font-weight="900" fill="#2A9D3F">C</text>',
    music: '<path d="M17 40V16l19-5v22" stroke="#7A4BD8" stroke-width="3.5" fill="none"/><circle cx="13" cy="42" r="6.5" fill="#7A4BD8"/><circle cx="33" cy="36" r="6.5" fill="#7A4BD8"/>',
    art: '<ellipse cx="24" cy="30" rx="19" ry="15" fill="#FFD28A"/><circle cx="13" cy="28" r="3.5" fill="#E0453A"/><circle cx="24" cy="20" r="3.5" fill="#3D7BE8"/><circle cx="35" cy="28" r="3.5" fill="#3BBF7A"/><path d="M30 44l10 12" stroke="#A55A2A" stroke-width="4" stroke-linecap="round"/>',
    pe: '<circle cx="24" cy="30" r="16" fill="#FF9F43"/><path d="M8 30h32M24 14v32M13 19c6 5 16 5 22 0M13 41c6-5 16-5 22 0" stroke="#fff" stroke-width="2.2" fill="none"/>',
    moral: '<path d="M24 46C8 34 10 18 20 18c3 0 4 2 4 4 0-2 1-4 4-4 10 0 12 16-4 28z" fill="#FF6F91"/><path d="M8 54c6-4 10-4 16-1 6-3 10-3 16 1" stroke="#F0A020" stroke-width="3" fill="none"/>',
    practical_arts: '<path d="M14 40h20l-3 14H17z" fill="#C97A2B"/><path d="M24 40V24M24 30c-8 0-10-6-10-10 8 0 10 4 10 10zM24 26c6 0 10-4 10-9-7 0-10 3-10 9z" stroke="#2A9D3F" stroke-width="2" fill="#5ED08A"/>',
    right_life: '<circle cx="24" cy="28" r="17" fill="#FFD84D"/><circle cx="18" cy="24" r="2.6" fill="#7A4A00"/><circle cx="30" cy="24" r="2.6" fill="#7A4A00"/><path d="M15 32c5 8 13 8 18 0" stroke="#7A4A00" stroke-width="3" fill="none" stroke-linecap="round"/>',
    wise_life: '<circle cx="21" cy="26" r="13" fill="#DFF3FF" stroke="#2A64D8" stroke-width="4"/><path d="M31 36l10 12" stroke="#2A64D8" stroke-width="5" stroke-linecap="round"/><path d="M15 28c3-6 8-6 12-2" stroke="#3BBF7A" stroke-width="3" fill="none"/>',
    joyful_life: '<path d="M24 8l14 18-14 12L10 26z" fill="#FF7EB6"/><path d="M24 8v30" stroke="#fff" stroke-width="2"/><path d="M24 38c-2 6 4 8 0 14" stroke="#7A4BD8" stroke-width="2.5" fill="none"/>',
    safety: '<path d="M24 8l16 6v14c0 10-8 17-16 20C16 45 8 38 8 28V14z" fill="#FFB02E"/><path d="M16 28l6 6 11-12" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>',
    informatics: '<rect x="7" y="12" width="34" height="24" rx="3" fill="#BFE3FF" stroke="#2A64D8" stroke-width="3"/><path d="M17 44h14M24 36v8" stroke="#2A64D8" stroke-width="3"/><path d="M15 24h8M15 29h14" stroke="#2A64D8" stroke-width="2.4"/>'
  };
  // 책 색(커버 바탕) · 칸 바탕(두 색 그라데이션) — 색만으로 구분하지 않고 그림·글자도 함께 써요
  var PAL = {
    korean: ['#FFF4E0', '#FF9A8B', '#FF6A88'], math: ['#E8F3FF', '#7FC8FF', '#4A8DF0'], social: ['#FFF7E0', '#FFD36E', '#FF9F43'],
    science: ['#EAFFEE', '#9BE58F', '#3BBF7A'], english: ['#FFF0F0', '#FFB4A0', '#F0645A'], music: ['#F5EAFF', '#D7B6FF', '#9B6CF0'],
    art: ['#FFF0F7', '#FFC2E0', '#FF7EB6'], pe: ['#FFF3E6', '#FFC58A', '#FF8A3D'], moral: ['#FFEAF1', '#FFB3C8', '#F0648C'],
    practical_arts: ['#F0FFE8', '#B7E87A', '#6DBE45'], right_life: ['#FFFBE0', '#FFE56E', '#F5B800'], wise_life: ['#E6F6FF', '#8FD3FF', '#3FA0E8'],
    joyful_life: ['#FFEFF8', '#FFB8DD', '#E85CA8'], safety: ['#FFF4DC', '#FFD27A', '#F59E0B'], informatics: ['#E6F0FF', '#9DB8FF', '#5A7BE8']
  };
  var NOGRADE = { right_life: 1, wise_life: 1, joyful_life: 1, safety: 1 };

  // 학교 행사(교과서가 없는 날) — 깃발 줄 모양 카드. 이름은 선생님이 고르는 묶음(「학교 행사」)에 있는 것과 같아요
  var EVENTS = ['현장체험학습', '소풍', '운동회', '학예회', '발표회', '수업공개', '학부모 상담', '시험·평가', '입학식', '시업식', '종업식', '졸업식', '개학식', '방학식',
    '독서 행사', '안전교육', '보건교육', '성교육', '장애이해교육', '학교폭력예방교육', '환경교육', '생일 잔치', '영화 관람', '체험 부스', '나눔 행사', '재량휴업', '대체수업', '학급 행사'];
  function isEvent(name) { return EVENTS.indexOf(String(name || '').trim()) >= 0; }

  function eventCard(name, opts) {
    var sz = (opts && opts.size) === 'lg' ? ' ftb-lg' : '', len = String(name).replace(/\s/g, '').length;
    return '<span class="ftb ftb-event' + sz + '" role="img" aria-label="' + esc(name) + ', 학교 행사">' +
      '<svg class="ftb-flags" viewBox="0 0 120 30" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 4C30 16 90 16 120 4" stroke="#7A4A1F" stroke-width="2" fill="none"/>' +
      '<path d="M6 8l10 2-5 14z" fill="#FF6F61"/><path d="M26 11l10 2-5 14z" fill="#FFC94D"/><path d="M46 13l10 1-5 14z" fill="#4AA8FF"/><path d="M66 13l10-1-5 14z" fill="#5ED08A"/><path d="M86 11l10-2-5 14z" fill="#B58CFF"/><path d="M106 8l10-3-5 14z" fill="#FF8AB8"/></svg>' +
      '<b class="ftb-nm ftb-nm-event' + (len > 4 ? ' ftb-nm-long' : '') + '">' + esc(name) + '</b><span class="ftb-evtag" aria-hidden="true">행사</span></span>';
  }

  function isBook(name) { return !!ART[slugOf(name)]; }

  function bookSvg(slug) { return '<svg viewBox="0 0 48 70" aria-hidden="true" focusable="false">' + ART[slug] + '</svg>'; }

  function notebook(name, opts) {
    var sz = (opts && opts.size) === 'lg' ? ' ftb-lg' : '';
    var len = String(name || '').length;
    return '<span class="ftb ftb-free' + sz + '" role="img" aria-label="' + esc(name) + ', 교과서가 없는 시간">' +
      '<span class="ftb-note" aria-hidden="true"><svg viewBox="0 0 48 70" focusable="false"><rect x="4" y="4" width="40" height="62" rx="5" fill="#FFF9D9" stroke="#C9B24A" stroke-width="2"/>' +
      '<g fill="#8A7420"><circle cx="9" cy="14" r="2.4"/><circle cx="9" cy="26" r="2.4"/><circle cx="9" cy="38" r="2.4"/><circle cx="9" cy="50" r="2.4"/></g>' +
      '<path d="M17 20h22M17 30h22M17 40h16" stroke="#E2D690" stroke-width="2.4"/><path d="M30 50l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z" fill="#FFB02E" transform="translate(-4 -6) scale(.8)"/></svg></span>' +
      '<b class="ftb-nm ftb-nm-free' + (len > 4 ? ' ftb-nm-long' : '') + '">' + esc(name) + '</b></span>';
  }

  function card(name, grade, opts) {
    opts = opts || {};
    name = String(name == null ? '' : name).trim();
    if (!name) return '';
    if (isEvent(name)) return eventCard(name, opts);
    var slug = slugOf(name);
    if (!ART[slug]) return notebook(name, opts);
    var pal = PAL[slug] || PAL.korean, len = name.replace(/\s/g, '').length;
    var showG = !opts.noGrade && grade && !NOGRADE[slug];
    var sz = opts.size === 'lg' ? ' ftb-lg' : '';
    var cover = HAVE[slug] ? '<img src="' + IMG_DIR + slug + '.webp" alt="" aria-hidden="true">' : bookSvg(slug);
    return '<span class="ftb ftb-' + slug + sz + '" style="--cv:' + pal[0] + ';--a:' + pal[1] + ';--b:' + pal[2] + '" role="img" aria-label="' + esc(name) + (showG ? ' ' + grade + '학년 교과서' : ' 교과서') + '">' +
      '<span class="ftb-book" aria-hidden="true">' + cover + '<i>' + esc(name.slice(0, 5)) + '</i></span>' +
      '<b class="ftb-nm' + (len > 3 ? ' ftb-nm-long' : '') + '">' + esc(name) + '</b>' +
      (showG ? '<span class="ftb-gr" aria-hidden="true">' + grade + '</span>' : '') + '</span>';
  }

  G.JMFlagTextbook = { card: card, isBook: isBook, isEvent: isEvent, slug: slugOf, EVENTS: EVENTS.slice() };
})(window);
