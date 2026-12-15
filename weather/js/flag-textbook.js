/*
 * flag-textbook.js — 특수학급이 있는 학교 전용 「교과서 모양 카드」
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js 가 자기 자신과 같은 폴더에서 이 파일과 css/flag-textbook.css 를 함께 불러와요(정문은 받지 않아요).
 * 그림: 실제 교과서 표지 사진이 아니에요. 우리가 새로 그린 「교과서 모양」(세로 책 한 권이 가로 칸 안에 살짝 기울어져 있고,
 *        과목 일러스트 표지 + 큰 글자 + 학년 동그라미)이에요. 교과서가 없는 시간(자율·자치·동아리 …)은 공책 모양이에요.
 * 저장·네트워크: 없음(그림은 코드로 그려요). 나중에 그림 파일(webp)로 바꿀 때는 IMG_DIR 에 slug.webp 를 두고 HAVE 목록에 slug 를 적어요.
 * API: window.JMFlagTextbook { card(name, grade, opts), isBook(name), isEvent(name), slug(name), EVENTS }  opts = { size: 'sm'|'lg', noGrade: true }
 */
(function (G) {
  'use strict';
  var IMG_DIR = '../img/textbooks/';          // 그림 파일로 바꿀 때 쓸 자리 — 지금은 코드 일러스트를 써요
  var HAVE = {};                              // { slug: true } 그림 파일이 생긴 과목

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function core() { return G.JMTT && G.JMTT.core; }
  function slugOf(name) {
    try { var c = core(); if (c && c.subjectSlug) return c.subjectSlug(name); } catch (e) {}
    return 'study';
  }

  // 책 표지 일러스트(64×92 캔버스, 위쪽 74px 영역에 그림을 배치하고 아래쪽 18px 은 책 이름 띠로 비워 둬요)
  var ART = {
    korean:
      '<rect width="64" height="92" fill="#FFF7EB"/>' +
      '<circle cx="52" cy="14" r="14" fill="#FFE0CC" opacity=".75"/>' +
      '<circle cx="14" cy="64" r="12" fill="#FFE8B6" opacity=".6"/>' +
      '<path d="M10 56c8-4 15-4 22 0v14c-7-4-14-4-22 0z" fill="#fff" stroke="#E88B6B" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M32 56c7-4 14-4 22 0v14c-8-4-15-4-22 0z" fill="#FFFBF2" stroke="#E88B6B" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M14 61h12M14 65h10M37 61h12M37 65h9" stroke="#F0B89E" stroke-width="1.8" stroke-linecap="round"/>' +
      '<text x="11" y="34" font-family="Jua, sans-serif" font-size="25" fill="#E44D42">가</text>' +
      '<text x="33" y="48" font-family="Jua, sans-serif" font-size="22" fill="#F2991F">나</text>' +
      '<g transform="translate(38 10) rotate(28)"><rect x="0" y="0" width="8" height="22" rx="2" fill="#3B82F6"/><rect x="0" y="0" width="8" height="5" rx="1.5" fill="#FF8FAB"/><polygon points="0,22 8,22 4,29" fill="#FCD9A4"/><polygon points="2.5,26.5 5.5,26.5 4,29" fill="#334155"/></g>' +
      '<path d="M12 12l1.4 3 3 1.4-3 1.4-1.4 3-1.4-3-3-1.4 3-1.4z" fill="#FBBF24"/>',

    math:
      '<rect width="64" height="92" fill="#EFF7FF"/>' +
      '<path d="M0 18h64M0 36h64M0 54h64M20 0v74M44 0v74" stroke="#D5E8FA" stroke-width="1.2"/>' +
      '<rect x="7" y="9" width="50" height="22" rx="8" fill="#2563EB"/>' +
      '<text x="32" y="26" text-anchor="middle" font-family="Jua, sans-serif" font-size="18" fill="#fff">1 + 2 = 3</text>' +
      '<polygon points="20,40 31,61 9,61" fill="#FF7B7B" stroke="#E04E4E" stroke-width="2" stroke-linejoin="round"/>' +
      '<circle cx="43" cy="49" r="10.5" fill="#FFD147" stroke="#E09F1F" stroke-width="2"/>' +
      '<rect x="27" y="55" width="15" height="15" rx="3.5" fill="#4ADE80" stroke="#1F9D55" stroke-width="2"/>' +
      '<circle cx="13" cy="37" r="2.2" fill="#60A5FA"/><circle cx="54" cy="64" r="2.6" fill="#93C5FD"/>',

    social:
      '<rect width="64" height="92" fill="#FFF9E6"/>' +
      '<circle cx="32" cy="30" r="19" fill="#56B4FF" stroke="#2679C9" stroke-width="2"/>' +
      '<path d="M18 25c4-7 11-9 16-6 3 2 2 7 6 8 4 1 7-2 9 2 1 5-3 11-9 12-5 1-7-4-12-4-6 0-10-4-10-12z" fill="#43C57E"/>' +
      '<path d="M19 42c6 4 20 4 26 0" fill="none" stroke="#BAE6FD" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M23 50h18M32 49v6" stroke="#B77028" stroke-width="2.8" stroke-linecap="round"/>' +
      '<path d="M6 68c16-6 36-6 52 0v6H6z" fill="#9DE296"/>' +
      '<rect x="11" y="57" width="12" height="10" rx="1.5" fill="#fff" stroke="#D97706" stroke-width="1.6"/>' +
      '<polygon points="9,58 17,51 25,58" fill="#F97316"/>' +
      '<circle cx="51" cy="58" r="6" fill="#2FA85A"/><rect x="49.5" y="62" width="3" height="6" fill="#9A5B25"/>',

    science:
      '<rect width="64" height="92" fill="#ECFFF3"/>' +
      '<circle cx="14" cy="18" r="10" fill="#CCF7DB" opacity=".8"/>' +
      '<path d="M23 12h18v5h-3v14l11 19a8 8 0 0 1-7 12H22a8 8 0 0 1-7-12l11-19V17h-3z" fill="#DFF5FF" stroke="#1E826A" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M19 47h26l4 7a5 5 0 0 1-4.5 7h-25A5 5 0 0 1 15 54z" fill="#5ED3C6"/>' +
      '<circle cx="28" cy="53" r="3" fill="#fff" opacity=".85"/><circle cx="37" cy="56" r="2.2" fill="#fff" opacity=".85"/><circle cx="32" cy="41" r="2.5" fill="#7DE2D1"/>' +
      '<circle cx="34" cy="24" r="2.5" fill="#56B4FF"/><circle cx="29" cy="19" r="1.8" fill="#34D399"/>' +
      '<path d="M47 30c6-7 12-5 11 2-5 5-10 3-11-2z" fill="#34C769" stroke="#1E824C" stroke-width="1.4"/>' +
      '<path d="M12 32l1.6 3.2 3.2 1.6-3.2 1.6-1.6 3.2-1.6-3.2-3.2-1.6 3.2-1.6z" fill="#FBBF24"/>',

    english:
      '<rect width="64" height="92" fill="#FFF3F2"/>' +
      '<path d="M10 12h36a7 7 0 0 1 7 7v15a7 7 0 0 1-7 7H25l-9 7v-7h-6a7 7 0 0 1-7-7V19a7 7 0 0 1 7-7z" fill="#fff" stroke="#F4726A" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<text x="14" y="34" font-family="Jua, sans-serif" font-size="22" fill="#E84A43">A</text>' +
      '<text x="29" y="35" font-family="Jua, sans-serif" font-size="22" fill="#2563EB">B</text>' +
      '<text x="43" y="34" font-family="Jua, sans-serif" font-size="22" fill="#1FA356">C</text>' +
      '<rect x="10" y="51" width="16" height="16" rx="4" fill="#FFD166" stroke="#E09F1F" stroke-width="1.8"/>' +
      '<text x="18" y="63" text-anchor="middle" font-family="Jua, sans-serif" font-size="13" fill="#7A4A00">Hi!</text>' +
      '<path d="M31 61c8 2 14-2 20-8" fill="none" stroke="#93C5FD" stroke-width="2" stroke-dasharray="3 3" stroke-linecap="round"/>' +
      '<polygon points="46,48 58,45 52,57 50,52" fill="#3B82F6"/>',

    music:
      '<rect width="64" height="92" fill="#F6EEFF"/>' +
      '<path d="M0 30c18-10 42 10 64-2M0 38c18-10 42 10 64-2M0 46c18-10 42 10 64-2" fill="none" stroke="#D8BFFC" stroke-width="1.8"/>' +
      '<path d="M23 48V18l24-6v28" fill="none" stroke="#7C3AED" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M23 24l24-6" stroke="#A78BFA" stroke-width="3.5"/>' +
      '<ellipse cx="18" cy="49" rx="7" ry="5.5" transform="rotate(-18 18 49)" fill="#7C3AED"/>' +
      '<ellipse cx="42" cy="42" rx="7" ry="5.5" transform="rotate(-18 42 42)" fill="#EC4899"/>' +
      '<rect x="8" y="59" width="48" height="12" rx="3" fill="#fff" stroke="#B794F4" stroke-width="1.8"/>' +
      '<rect x="15" y="59" width="4" height="7" rx="1" fill="#4C1D95"/><rect x="24" y="59" width="4" height="7" rx="1" fill="#4C1D95"/><rect x="37" y="59" width="4" height="7" rx="1" fill="#4C1D95"/><rect x="46" y="59" width="4" height="7" rx="1" fill="#4C1D95"/>' +
      '<path d="M12 16l1.3 2.8 2.8 1.3-2.8 1.3-1.3 2.8-1.3-2.8-2.8-1.3 2.8-1.3z" fill="#FBBF24"/>',

    art:
      '<rect width="64" height="92" fill="#FFF2F8"/>' +
      '<path d="M6 26a26 26 0 0 1 52 0" fill="none" stroke="#FF8FAB" stroke-width="4" opacity=".45"/>' +
      '<path d="M11 26a21 21 0 0 1 42 0" fill="none" stroke="#FDE047" stroke-width="4" opacity=".55"/>' +
      '<path d="M16 26a16 16 0 0 1 32 0" fill="none" stroke="#60A5FA" stroke-width="4" opacity=".45"/>' +
      '<path d="M32 20c14 0 24 9 24 20 0 9-7 15-15 15-4 0-6-3-9-3s-4 5-10 5c-9 0-15-7-15-16 0-12 11-21 25-21z" fill="#FFE0A3" stroke="#D99B4E" stroke-width="2"/>' +
      '<circle cx="19" cy="36" r="4.2" fill="#EF4444"/><circle cx="29" cy="28" r="4.2" fill="#3B82F6"/><circle cx="42" cy="30" r="4.2" fill="#22C55E"/><circle cx="46" cy="42" r="4.2" fill="#A855F7"/><circle cx="20" cy="47" r="3.6" fill="#fff" stroke="#D99B4E" stroke-width="1.5"/>' +
      '<g transform="translate(36 44) rotate(-32)"><rect x="0" y="0" width="5" height="22" rx="2.5" fill="#B45309"/><path d="M0 20c0 6 5 6 5 0z" fill="#14B8A6"/></g>',

    pe:
      '<rect width="64" height="92" fill="#FFF4E6"/>' +
      '<path d="M0 64c18-10 46-10 64 0v10H0z" fill="#FED7AA"/>' +
      '<path d="M6 20c5-4 10-4 14 0" fill="none" stroke="#FB923C" stroke-width="2.4" stroke-linecap="round"/>' +
      '<circle cx="34" cy="36" r="19" fill="#FF922B" stroke="#D95F02" stroke-width="2.2"/>' +
      '<path d="M15 36h38M34 17v38M21 22c7 7 19 7 26 0M21 50c7-7 19-7 26 0" fill="none" stroke="#FFF4E6" stroke-width="2.4"/>' +
      '<path d="M11 52l2 4 4.4.6-3.2 3.1.8 4.3-4-2-4 2 .8-4.3-3.2-3.1 4.4-.6z" fill="#FACC15" stroke="#CA8A04" stroke-width="1.2"/>',

    moral:
      '<rect width="64" height="92" fill="#FFF0F5"/>' +
      '<circle cx="32" cy="33" r="22" fill="#FFE0EB" opacity=".8"/>' +
      '<path d="M32 52C14 39 14 21 24 20c4-.4 7 2 8 5 1-3 4-5.4 8-5 10 1 10 19-8 32z" fill="#FF6384" stroke="#E11D48" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M24 26c-2 2-3 5-2 8" fill="none" stroke="#FFD6E0" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M10 61c7-5 14-5 22-1 8-4 15-4 22 1" fill="none" stroke="#F59E0B" stroke-width="3.6" stroke-linecap="round"/>' +
      '<path d="M32 10v5M16 15l3 3M48 15l-3 3" stroke="#FBBF24" stroke-width="2.4" stroke-linecap="round"/>',

    practical_arts:
      '<rect width="64" height="92" fill="#F2FFE9"/>' +
      '<circle cx="48" cy="18" r="9" fill="#FEF08A"/>' +
      '<path d="M20 46h24l-3.5 19h-17z" fill="#D97736" stroke="#A14E1B" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="17" y="42" width="30" height="6" rx="2.5" fill="#E88B4A" stroke="#A14E1B" stroke-width="1.8"/>' +
      '<path d="M32 42V22" stroke="#228B44" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M32 32c-11 0-15-7-14-14 10 0 14 5 14 14z" fill="#4ADE80" stroke="#1F8A44" stroke-width="1.8"/>' +
      '<path d="M32 28c10 0 14-6 13-13-9 0-13 4-13 13z" fill="#86EFAC" stroke="#1F8A44" stroke-width="1.8"/>' +
      '<circle cx="32" cy="16" r="5" fill="#FF8FAB"/><circle cx="32" cy="16" r="2.2" fill="#FDE047"/>',

    right_life:
      '<rect width="64" height="92" fill="#FFFCE6"/>' +
      '<g stroke="#FBBF24" stroke-width="3" stroke-linecap="round"><path d="M32 7v6M32 59v6M8 36h6M50 36h6M15 19l4 4M45 49l4 4M49 19l-4 4M19 49l-4 4"/></g>' +
      '<circle cx="32" cy="36" r="18" fill="#FFD93D" stroke="#E59A00" stroke-width="2.2"/>' +
      '<circle cx="25.5" cy="32" r="2.6" fill="#6B3E00"/><circle cx="38.5" cy="32" r="2.6" fill="#6B3E00"/>' +
      '<circle cx="21" cy="37" r="3.2" fill="#FFA8A8" opacity=".7"/><circle cx="43" cy="37" r="3.2" fill="#FFA8A8" opacity=".7"/>' +
      '<path d="M24 41c4 6 12 6 16 0" fill="none" stroke="#6B3E00" stroke-width="2.8" stroke-linecap="round"/>',

    wise_life:
      '<rect width="64" height="92" fill="#EBF8FF"/>' +
      '<path d="M10 56c10-16 28-16 42-4-12 14-30 14-42 4z" fill="#7CE09B" stroke="#239047" stroke-width="1.8"/>' +
      '<circle cx="28" cy="31" r="15" fill="#fff" stroke="#2563EB" stroke-width="4"/>' +
      '<circle cx="28" cy="31" r="11" fill="#E0F2FE"/>' +
      '<ellipse cx="28" cy="32" rx="6" ry="5" fill="#EF4444"/><circle cx="22.5" cy="32" r="2.8" fill="#1E293B"/>' +
      '<circle cx="27" cy="30" r="1.3" fill="#1E293B"/><circle cx="31" cy="33" r="1.3" fill="#1E293B"/>' +
      '<path d="M39 42l14 15" stroke="#2563EB" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M39 42l14 15" stroke="#60A5FA" stroke-width="2.4" stroke-linecap="round"/>',

    joyful_life:
      '<rect width="64" height="92" fill="#FFF0FA"/>' +
      '<circle cx="15" cy="18" r="3" fill="#FBBF24"/><circle cx="52" cy="22" r="2.5" fill="#60A5FA"/><circle cx="49" cy="54" r="3" fill="#4ADE80"/>' +
      '<polygon points="32,10 50,30 32,46 14,30" fill="#FF6EB4" stroke="#DB2777" stroke-width="2" stroke-linejoin="round"/>' +
      '<polygon points="32,10 50,30 32,30" fill="#FF9AD0"/><polygon points="14,30 32,30 32,46" fill="#FFD166"/>' +
      '<path d="M32 10v36M14 30h36" stroke="#fff" stroke-width="2"/>' +
      '<path d="M32 46c-5 8 7 11 1 20" fill="none" stroke="#8B5CF6" stroke-width="2.5" stroke-linecap="round"/>' +
      '<polygon points="27,54 33,56 27,59" fill="#60A5FA"/><polygon points="37,60 31,62 37,65" fill="#FBBF24"/>',

    safety:
      '<rect width="64" height="92" fill="#FFF7E0"/>' +
      '<path d="M32 10l21 8v18c0 14-9 24-21 29C20 60 11 50 11 36V18z" fill="#FFB020" stroke="#D97706" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M32 16l15 6v13c0 10-6 18-15 22-9-4-15-12-15-22V22z" fill="#FFD25A"/>' +
      '<path d="M22 37l7 7 14-15" fill="none" stroke="#fff" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="22" cy="14" r="2.4" fill="#EF4444"/><circle cx="32" cy="12" r="2.4" fill="#FACC15"/><circle cx="42" cy="14" r="2.4" fill="#22C55E"/>',

    informatics:
      '<rect width="64" height="92" fill="#EEF3FF"/>' +
      '<rect x="8" y="14" width="48" height="34" rx="6" fill="#1E3A8A" stroke="#3B82F6" stroke-width="2.6"/>' +
      '<rect x="12" y="18" width="40" height="26" rx="3" fill="#DBEAFE"/>' +
      '<rect x="16" y="23" width="14" height="4.5" rx="2" fill="#3B82F6"/><rect x="33" y="23" width="12" height="4.5" rx="2" fill="#F59E0B"/>' +
      '<rect x="16" y="31" width="20" height="4.5" rx="2" fill="#10B981"/><rect x="39" y="31" width="8" height="4.5" rx="2" fill="#EC4899"/>' +
      '<path d="M26 48v9M38 48v9M20 57h24" stroke="#3B82F6" stroke-width="3.2" stroke-linecap="round"/>' +
      '<circle cx="52" cy="58" r="4" fill="#93C5FD"/>'
  };

  // 책 색(커버 바탕) · 칸 바탕(부드러운 두 색 그라데이션) — 색만으로 구분하지 않고 일러스트·글자도 함께 써요
  var PAL = { // [책 표지, 칸 바탕 연한 색, 칸 바탕 조금 진한 색, 글자색] — 파스텔 톤, 글자는 어두운 같은 계열로 대비를 지켜요
    korean: ['#FFFFFF', '#FFE6E1', '#FFC7BD', '#8F2F25'],
    math: ['#FFFFFF', '#DFEDFF', '#B7D3FF', '#1F4C99'],
    social: ['#FFFFFF', '#FFF2D3', '#FFDDA3', '#7F4B00'],
    science: ['#FFFFFF', '#DCF6E7', '#B2E8C9', '#1B6B43'],
    english: ['#FFFFFF', '#FFE3E8', '#FFC3CE', '#9B2C45'],
    music: ['#FFFFFF', '#EDE5FF', '#D2C4FA', '#4F2EA3'],
    art: ['#FFFFFF', '#FFE4F1', '#FBBFDC', '#972766'],
    pe: ['#FFFFFF', '#FFEBDA', '#FFD0A8', '#8A3B0E'],
    moral: ['#FFFFFF', '#FFE3EC', '#FFC4D7', '#9C2A53'],
    practical_arts: ['#FFFFFF', '#E8F7D8', '#CCEBA7', '#3B6411'],
    right_life: ['#FFFFFF', '#FFF7D1', '#FFEB96', '#715300'],
    wise_life: ['#FFFFFF', '#DBF2FF', '#AFDFFB', '#12578A'],
    joyful_life: ['#FFFFFF', '#FFE5F5', '#FBC0E5', '#8A2870'],
    safety: ['#FFFFFF', '#FFF0D0', '#FFDB91', '#7F4D00'],
    informatics: ['#FFFFFF', '#E3EAFF', '#C1D0FA', '#2B45A0']
  };
  var NOGRADE = { right_life: 1, wise_life: 1, joyful_life: 1, safety: 1 };

  // 학교 행사(교과서가 없는 날) — 깃발 줄 모양 카드. 이름은 선생님이 고르는 묶음(「학교 행사」)에 있는 것과 같아요
  var EVENTS = ['현장체험학습', '소풍', '운동회', '학예회', '발표회', '수업공개', '학부모 상담', '시험·평가', '입학식', '시업식', '종업식', '졸업식', '개학식', '방학식',
    '독서 행사', '안전교육', '보건교육', '성교육', '장애이해교육', '학교폭력예방교육', '환경교육', '생일 잔치', '영화 관람', '체험 부스', '나눔 행사', '재량휴업', '대체수업', '학급 행사'];
  function isEvent(name) { return EVENTS.indexOf(String(name || '').trim()) >= 0; }

  function eventCard(name, opts) {
    var sz = (opts && opts.size) === 'lg' ? ' ftb-lg' : '', len = String(name).replace(/\s/g, '').length;
    return '<span class="ftb ftb-event' + sz + '" role="img" aria-label="' + esc(name) + ', 학교 행사">' +
      '<svg class="ftb-flags" viewBox="0 0 140 38" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      '<path d="M-2 5C36 22 104 22 142 5" stroke="#8C5A2B" stroke-width="2.2" fill="none"/>' +
      '<polygon points="6,9 21,14 11,29" fill="#FF6B6B"/><polygon points="24,14 39,17 30,32" fill="#FFD147"/>' +
      '<polygon points="43,17 58,19 50,34" fill="#4DA6FF"/><polygon points="62,19 78,19 70,35" fill="#43C57E"/>' +
      '<polygon points="82,19 97,17 90,34" fill="#B388FF"/><polygon points="101,17 116,14 110,32" fill="#FF85B8"/>' +
      '<polygon points="119,14 134,9 129,29" fill="#FF9F43"/>' +
      '<circle cx="18" cy="34" r="1.8" fill="#FBBF24"/><circle cx="122" cy="33" r="1.8" fill="#FF85B8"/></svg>' +
      '<b class="ftb-nm ftb-nm-event' + (len > 4 ? ' ftb-nm-long' : '') + '">' + esc(name) + '</b><span class="ftb-evtag" aria-hidden="true">행사</span></span>';
  }

  function isBook(name) { return !!ART[slugOf(name)]; }

  function bookSvg(slug) { return '<svg viewBox="0 0 64 92" aria-hidden="true" focusable="false">' + ART[slug] + '</svg>'; }

  function notebook(name, opts) {
    var sz = (opts && opts.size) === 'lg' ? ' ftb-lg' : '';
    var len = String(name || '').length;
    return '<span class="ftb ftb-free' + sz + '" role="img" aria-label="' + esc(name) + ', 교과서가 없는 시간">' +
      '<span class="ftb-note" aria-hidden="true"><svg viewBox="0 0 64 92" focusable="false">' +
      '<rect x="50" y="16" width="9" height="14" rx="3" fill="#FF8FAB"/>' +
      '<rect x="50" y="34" width="9" height="14" rx="3" fill="#7CE09B"/>' +
      '<rect x="9" y="6" width="46" height="80" rx="6" fill="#FFFDF0" stroke="#C8AE4B" stroke-width="2.4"/>' +
      '<line x1="20" y1="8" x2="20" y2="84" stroke="#F8B4AE" stroke-width="1.6"/>' +
      '<g stroke="#9A7E24" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M5 18h8M5 32h8M5 46h8M5 60h8M5 74h8"/></g>' +
      '<g fill="#B59835"><circle cx="13" cy="18" r="2.2"/><circle cx="13" cy="32" r="2.2"/><circle cx="13" cy="46" r="2.2"/><circle cx="13" cy="60" r="2.2"/><circle cx="13" cy="74" r="2.2"/></g>' +
      '<path d="M24 24h24M24 35h24M24 46h18" stroke="#E5D99B" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M38 56l2.4 5 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z" fill="#FFB72B" stroke="#D97706" stroke-width="1.3" stroke-linejoin="round"/></svg></span>' +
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
    return '<span class="ftb ftb-' + slug + sz + '" style="--cv:' + pal[0] + ';--a:' + pal[1] + ';--b:' + pal[2] + ';--ink:' + pal[3] + '" role="img" aria-label="' + esc(name) + (showG ? ' ' + grade + '학년 교과서' : ' 교과서') + '">' +
      '<span class="ftb-book" aria-hidden="true">' + cover + '<i>' + esc(name.slice(0, 5)) + '</i></span>' +
      '<b class="ftb-nm' + (len > 3 ? ' ftb-nm-long' : '') + '">' + esc(name) + '</b>' +
      (showG ? '<span class="ftb-gr" aria-hidden="true">' + grade + '</span>' : '') + '</span>';
  }

  G.JMFlagTextbook = { card: card, isBook: isBook, isEvent: isEvent, slug: slugOf, EVENTS: EVENTS.slice() };
})(window);
