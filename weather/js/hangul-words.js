/*
 * hangul-words.js — 「글자 짝꿍」 낱말 데이터 한 곳 + 공급자 인터페이스 (서울정문학교 정문학교 상황판)
 * ------------------------------------------------------------
 * 낱말 항목(약속 형식, docs/hangul-api.md) = { id, word, pic?(SVG 글 또는 그림 경로), emoji?, say?, level?, source:'meal'|'weather'|'day'|'subject'|'school'|'basic'…, chunks?:[…] }
 *   (+ 예전 칸 n·img·tag·levels·hasFinal 도 그대로 붙어요)
 *   · 그림은 정이·무니 결의 둥근 단순 SVG(독자 제작). 그림이 없는 낱말은 「글자 카드 + 출처 아이콘」 그림으로 대신해요(pic()).
 *   · 수준별 기본 목록(LISTS)은 여기 한 곳. 쉬움 = 2글자, 보통 = 2~3글자, 어려움 = 받침 낱말(감·곰 1글자 입문) → 3~6글자.
 *   · 긴 급식 낱말을 나누는 덩어리 사전 MEAL_CHUNKS 도 여기 한 곳(불러오면 JMHangulLogic.addChunks 로 넣어요).
 *
 * 공개 API
 *   JMHangulWords.provider(name, fn)   낱말 공급자 등록: fn(ctx) → 낱말 배열(문자열 또는 항목) 또는 Promise. fn 자리에 null 이면 지워요
 *   JMHangulWords.get(name)            공급자 이름('meal' 등) → Promise<항목[]>. (예전 쓰임) 한글 낱말을 주면 그 낱말 항목(동기, 없으면 null)
 *   JMHangulWords.all(ctx)             모든 공급자(+기본 낱말 'basic') → Promise<항목[]> (같은 낱말은 하나)
 *   JMHangulWords.item(word|항목, source)  낱말 하나를 약속 형식 항목으로(동기, 한글이 아니면 null)
 *   JMHangulWords.list({level, tag})   기본 목록(수준 id 'easy'|'normal'|'hard', 없으면 전부)
 *   JMHangulWords.defaults(level)      그 수준의 기본 순서 낱말 글 목록
 *   JMHangulWords.pic(word|항목)        그림 HTML(SVG 글 또는 <img> 또는 이모지 또는 글자 카드+출처 아이콘)
 *   JMHangulWords.emojiFor(word)       급식 낱말 → 어울리는 이모지(덩어리 기준, 없으면 '')
 *   JMHangulWords.SOURCES / sourceInfo(src)  출처 이름·아이콘(급식 🍽 · 날씨 · 요일 · 시간표 · 학교 · 기본)
 *   JMHangulWords.fromProviders(ctx)   (예전 쓰임, 동기) 동기 공급자들의 낱말을 모아 {words:[...], rejected:[{word, why}]}
 */
(function (root, factory) {
  var L = typeof module === 'object' && module.exports ? require('./hangul-logic.js') : root.JMHangulLogic;
  var api = factory(L);
  if (typeof module === 'object' && module.exports) module.exports = api; else root.JMHangulWords = api;
})(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';
  /* ===== 그림(목업 그림 재사용, 120×120 SVG) ===== */
  var S='stroke="#5B4636" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
  function sv(l,b){return '<svg viewBox="0 0 120 120" role="img" aria-label="'+l+'">'+b+'</svg>';}
  var PICS={
'아기':sv('아기','<ellipse cx="60" cy="102" rx="27" ry="13" fill="#BFE3F7" '+S+'/><circle cx="32" cy="62" r="7" fill="#FFD9B0" '+S+'/><circle cx="88" cy="62" r="7" fill="#FFD9B0" '+S+'/><circle cx="60" cy="62" r="30" fill="#FFD9B0" '+S+'/><path d="M52 34c2-9 14-9 16 0" fill="none" '+S+'/><circle cx="50" cy="63" r="3.2" fill="#5B4636"/><circle cx="70" cy="63" r="3.2" fill="#5B4636"/><circle cx="43" cy="73" r="5" fill="#FFB3A3"/><circle cx="77" cy="73" r="5" fill="#FFB3A3"/><path d="M54 76q6 6 12 0" fill="none" '+S+'/>'),
'우유':sv('우유','<path d="M38 46L48 26h24l10 20z" fill="#DDF1FC" '+S+'/><rect x="38" y="46" width="44" height="58" rx="6" fill="#fff" '+S+'/><rect x="41" y="62" width="38" height="24" fill="#DDF1FC"/><circle cx="52" cy="73" r="2.8" fill="#5B4636"/><circle cx="68" cy="73" r="2.8" fill="#5B4636"/><path d="M55 79q5 5 10 0" fill="none" '+S+'/><path d="M60 26V14" fill="none" '+S+'/>'),
'오이':sv('오이','<g transform="rotate(-28 60 62)"><rect x="14" y="44" width="92" height="36" rx="18" fill="#5DB35A" '+S+'/><circle cx="38" cy="56" r="2.6" fill="#A9DDA2"/><circle cx="60" cy="68" r="2.6" fill="#A9DDA2"/><circle cx="80" cy="55" r="2.6" fill="#A9DDA2"/><circle cx="94" cy="68" r="2.6" fill="#A9DDA2"/><path d="M106 60q8-2 9-9" fill="none" '+S+'/></g>'),
'나무':sv('나무','<rect x="52" y="70" width="16" height="36" rx="5" fill="#B07A4F" '+S+'/><circle cx="60" cy="42" r="26" fill="#6CC067" '+S+'/><circle cx="36" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="84" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="60" cy="42" r="23.5" fill="#6CC067"/><circle cx="36" cy="62" r="17.5" fill="#6CC067"/><circle cx="84" cy="62" r="17.5" fill="#6CC067"/><rect x="40" y="52" width="40" height="22" fill="#6CC067"/><circle cx="52" cy="38" r="4" fill="#F0805F"/><circle cx="72" cy="58" r="4" fill="#F0805F"/><circle cx="38" cy="64" r="4" fill="#F0805F"/>'),
'감':sv('감','<ellipse cx="60" cy="68" rx="36" ry="31" fill="#F7933A" '+S+'/><path d="M60 40L46 50l14-4 14 4zM30 52l16-2-8 10zM90 52l-16-2 8 10z" fill="#5DB35A" '+S+'/><path d="M60 38V24" fill="none" stroke="#7A5A3A" stroke-width="6"/><circle cx="48" cy="70" r="3" fill="#5B4636"/><circle cx="72" cy="70" r="3" fill="#5B4636"/><path d="M54 78q6 5 12 0" fill="none" '+S+'/><circle cx="41" cy="77" r="4.5" fill="#FFB3A3"/><circle cx="79" cy="77" r="4.5" fill="#FFB3A3"/>'),
'곰':sv('곰','<circle cx="33" cy="36" r="13" fill="#C99A6B" '+S+'/><circle cx="87" cy="36" r="13" fill="#C99A6B" '+S+'/><circle cx="33" cy="36" r="6" fill="#F2CDA6"/><circle cx="87" cy="36" r="6" fill="#F2CDA6"/><circle cx="60" cy="66" r="34" fill="#C99A6B" '+S+'/><ellipse cx="60" cy="79" rx="16" ry="12" fill="#F2CDA6" '+S+'/><ellipse cx="60" cy="73" rx="5.5" ry="4" fill="#5B4636"/><circle cx="46" cy="60" r="3.2" fill="#5B4636"/><circle cx="74" cy="60" r="3.2" fill="#5B4636"/><path d="M54 84q6 5 12 0" fill="none" '+S+'/>'),
'맑음':sv('맑음','<g stroke="#E39A00" stroke-width="6" stroke-linecap="round"><path d="M60 8v12M60 100v12M8 60h12M100 60h12M23 23l9 9M88 88l9 9M97 23l-9 9M32 88l-9 9"/></g><circle cx="60" cy="60" r="28" fill="#FFC83D" '+S+'/><circle cx="50" cy="56" r="3.2" fill="#5B4636"/><circle cx="70" cy="56" r="3.2" fill="#5B4636"/><path d="M52 68q8 7 16 0" fill="none" '+S+'/>'),
'비':sv('비','<path d="M34 70a18 18 0 010-36 24 24 0 0146-6 20 20 0 0112 42z" fill="#E4EEF6" '+S+'/><g fill="#4FA8E0" stroke="#21709E" stroke-width="3" stroke-linejoin="round"><path d="M38 82q-6 10 0 14 6-4 0-14z"/><path d="M60 86q-6 10 0 14 6-4 0-14z"/><path d="M82 82q-6 10 0 14 6-4 0-14z"/></g>'),
'바나나':sv('바나나','<path d="M28 30C24 74 54 102 96 92c8-2 10-10 3-12-26 0-44-20-46-50z" fill="#FFD84A" '+S+'/><rect x="26" y="20" width="22" height="14" rx="5" fill="#8A6A3A" '+S+'/>'),
'하마':sv('하마','<circle cx="34" cy="38" r="9" fill="#9FB4D6" '+S+'/><circle cx="86" cy="38" r="9" fill="#9FB4D6" '+S+'/><ellipse cx="60" cy="62" rx="42" ry="34" fill="#9FB4D6" '+S+'/><ellipse cx="60" cy="80" rx="32" ry="20" fill="#C9D8EE" '+S+'/><circle cx="48" cy="78" r="3.6" fill="#5B4636"/><circle cx="72" cy="78" r="3.6" fill="#5B4636"/><circle cx="44" cy="52" r="3.4" fill="#5B4636"/><circle cx="76" cy="52" r="3.4" fill="#5B4636"/><path d="M54 90q6 5 12 0" fill="none" '+S+'/>'),
'고구마':sv('고구마','<g transform="rotate(-22 60 62)"><path d="M12 64C12 44 38 40 62 44c28 4 46 6 44 20-2 14-30 22-56 18C30 78 12 78 12 64z" fill="#B5527A" '+S+'/><path d="M30 56q10-4 20 0M62 54q10-3 20 2M44 70q8 3 18 0" fill="none" stroke="#E8A0BE" stroke-width="3" stroke-linecap="round"/><path d="M106 64q8 0 10 6" fill="none" '+S+'/></g>'),
'오이지':sv('오이지','<rect x="34" y="18" width="52" height="14" rx="6" fill="#B4452A" '+S+'/><path d="M30 38h60v52q0 16-16 16H46q-16 0-16-16z" fill="#E4F2F7" '+S+'/><circle cx="50" cy="60" r="12" fill="#7CC878" '+S+'/><circle cx="50" cy="60" r="5" fill="#C9ECC4"/><circle cx="72" cy="72" r="12" fill="#7CC878" '+S+'/><circle cx="72" cy="72" r="5" fill="#C9ECC4"/><circle cx="52" cy="88" r="9" fill="#7CC878" '+S+'/><circle cx="52" cy="88" r="3.5" fill="#C9ECC4"/>'),
'자전거':sv('자전거','<circle cx="28" cy="82" r="22" fill="#fff" '+S+'/><circle cx="92" cy="82" r="22" fill="#fff" '+S+'/><path d="M28 82L52 50h28L92 82M52 50l14 32H28M80 50l-4-14" fill="none" stroke="#F0805F" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M44 44h16M70 34h16" fill="none" '+S+'/><circle cx="66" cy="82" r="4" fill="#5B4636"/>'),
'토마토':sv('토마토','<circle cx="60" cy="68" r="38" fill="#EE5B4B" '+S+'/><path d="M60 34L48 42l12-2 12 2zM38 42l14 2-8 8zM82 42l-14 2 8 8z" fill="#5DB35A" '+S+'/><path d="M60 34V22" fill="none" stroke="#7A5A3A" stroke-width="6" stroke-linecap="round"/><path d="M44 66q-2 8 3 14" fill="none" stroke="#FFB0A5" stroke-width="5" stroke-linecap="round"/>'),
'아버지':sv('아버지','<path d="M24 112c0-18 16-26 36-26s36 8 36 26z" fill="#6D8FB8" '+S+'/><path d="M52 88l8 16 8-16z" fill="#fff" '+S+'/><path d="M60 92l-3 10 3 6 3-6z" fill="#F0805F"/><circle cx="60" cy="52" r="28" fill="#FFD9B0" '+S+'/><path d="M32 50c-2-22 14-30 28-30s30 8 28 30c-6-10-16-14-28-14s-22 4-28 14z" fill="#5B4636" '+S+'/><circle cx="50" cy="56" r="3" fill="#5B4636"/><circle cx="70" cy="56" r="3" fill="#5B4636"/><path d="M52 68q8 7 16 0" fill="none" '+S+'/>'),
'도라지':sv('도라지','<path d="M60 70V108" fill="none" stroke="#5DB35A" stroke-width="6" stroke-linecap="round"/><path d="M60 94q22-4 30-18" fill="none" stroke="#5DB35A" stroke-width="5" stroke-linecap="round"/><path d="M60 14l14 20 24 2-16 18 6 24-28-10-28 10 6-24L22 36l24-2z" fill="#9A7BD6" '+S+'/><circle cx="60" cy="52" r="9" fill="#FFE27A" '+S+'/>'),
'호루라기':sv('호루라기','<rect x="12" y="52" width="48" height="24" rx="8" fill="#FFB800" '+S+'/><circle cx="76" cy="68" r="30" fill="#FFD84A" '+S+'/><circle cx="76" cy="68" r="10" fill="#fff" '+S+'/><circle cx="76" cy="26" r="9" fill="none" '+S+'/><path d="M76 35v7" fill="none" '+S+'/><path d="M26 58h20" fill="none" stroke="#8A5A00" stroke-width="3" stroke-linecap="round"/>'),
'하모니카':sv('하모니카','<rect x="10" y="38" width="100" height="46" rx="10" fill="#C9D2DC" '+S+'/><rect x="10" y="38" width="100" height="14" rx="8" fill="#F0805F" '+S+'/><g fill="#fff" stroke="#5B4636" stroke-width="2.6"><rect x="20" y="62" width="10" height="14" rx="3"/><rect x="34" y="62" width="10" height="14" rx="3"/><rect x="48" y="62" width="10" height="14" rx="3"/><rect x="62" y="62" width="10" height="14" rx="3"/><rect x="76" y="62" width="10" height="14" rx="3"/><rect x="90" y="62" width="10" height="14" rx="3"/></g>'),
'아이스크림':sv('아이스크림','<path d="M36 64h48L60 112z" fill="#E9B872" '+S+'/><path d="M46 78l14 18M60 70l8 18M74 78L60 96" fill="none" stroke="#B98A4A" stroke-width="2.4" stroke-linecap="round"/><circle cx="60" cy="52" r="26" fill="#FFC3D5" '+S+'/><circle cx="60" cy="30" r="18" fill="#BFEBD2" '+S+'/><circle cx="60" cy="14" r="6" fill="#EE5B4B" '+S+'/>'),
'도토리나무':sv('도토리나무','<rect x="52" y="70" width="16" height="36" rx="5" fill="#B07A4F" '+S+'/><circle cx="60" cy="42" r="26" fill="#6CC067" '+S+'/><circle cx="36" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="84" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="60" cy="42" r="23.5" fill="#6CC067"/><circle cx="36" cy="62" r="17.5" fill="#6CC067"/><circle cx="84" cy="62" r="17.5" fill="#6CC067"/><rect x="40" y="52" width="40" height="22" fill="#6CC067"/><g fill="#B07A4F" stroke="#5B4636" stroke-width="2.4"><ellipse cx="50" cy="40" rx="5.5" ry="7"/><ellipse cx="73" cy="58" rx="5.5" ry="7"/><ellipse cx="36" cy="64" rx="5.5" ry="7"/></g><g fill="#7A5A3A"><rect x="44.5" y="32" width="11" height="5" rx="2.5"/><rect x="67.5" y="50" width="11" height="5" rx="2.5"/><rect x="30.5" y="56" width="11" height="5" rx="2.5"/></g>'),
'자동차':sv('자동차','<path d="M14 80V66q0-8 8-10l14-4 12-16h28l14 16 14 4q8 2 8 10v14z" fill="#4FA8E0" '+S+'/><path d="M46 38h14v14H40zM66 38h8l10 14H66z" fill="#DDF1FC" '+S+'/><circle cx="36" cy="84" r="14" fill="#5B4636" '+S+'/><circle cx="36" cy="84" r="5" fill="#C9D2DC"/><circle cx="86" cy="84" r="14" fill="#5B4636" '+S+'/><circle cx="86" cy="84" r="5" fill="#C9D2DC"/>')
  };

  PICS['아이스크림콘']=PICS['아이스크림'].replace('aria-label="아이스크림"','aria-label="아이스크림콘"');

  /* ===== 수준별 기본 목록(순서가 곧 차례) ===== */
  var LISTS = {
    easy: ['아기', '우유', '오이', '나무', '하마'],
    normal: ['아기', '우유', '나무', '고구마', '오이지', '토마토', '바나나', '도라지', '아버지'],
    hard: ['감', '곰', '자전거', '자동차', '호루라기', '아이스크림', '하모니카', '도토리나무', '아이스크림콘']
  };
  var TAGS = { '아기': '사람', '아버지': '사람', '우유': '먹을 것', '오이': '먹을 것', '오이지': '먹을 것', '고구마': '먹을 것', '토마토': '먹을 것', '바나나': '먹을 것', '감': '먹을 것', '도라지': '먹을 것',
    '아이스크림': '먹을 것', '아이스크림콘': '먹을 것', '나무': '자연', '도토리나무': '자연', '하마': '동물', '곰': '동물', '자전거': '탈것', '자동차': '탈것', '호루라기': '물건', '하모니카': '물건' };
  var extra = {};   // provider·item 으로 들어온 그림 있는 낱말(낱말 → 항목)
  var providers = {};

  /* ===== 급식 낱말 덩어리 사전(1~4글자) — 긴 메뉴 이름을 덩어리로 나눌 때 씀(JMHangulLogic.splitWord) ===== */
  var MEAL_CHUNKS = [
    // 밥·죽
    '밥', '쌀밥', '현미밥', '잡곡밥', '흑미밥', '보리밥', '콩밥', '수수밥', '찹쌀밥', '기장밥', '귀리밥', '차조밥', '혼합잡곡', '볶음밥', '덮밥', '비빔밥', '주먹밥', '김밥', '유부초밥', '초밥', '오므라이스', '라이스', '카레', '짜장', '하이라이스', '죽', '누룽지', '현미', '흑미', '잡곡', '찹쌀', '친환경', '유기농',
    // 국·찌개·탕
    '국', '찌개', '탕', '전골', '수프', '스프', '맑은국', '된장국', '된장', '미역국', '미역', '콩나물국', '북엇국', '북어', '어묵국', '떡국', '만둣국', '무국', '뭇국', '육개장', '곰탕', '설렁탕', '갈비탕', '삼계탕', '감자탕', '매운탕', '해장국', '김치찌개', '된장찌개', '순두부', '부대찌개', '청국장', '닭개장', '시래기', '아욱', '근대', '배추국', '토란국', '홍합', '바지락', '조개', '계란국', '달걀국', '맑은',
    // 반찬 조리법
    '볶음', '무침', '조림', '구이', '찜', '전', '튀김', '부침', '부침개', '샐러드', '나물', '장조림', '강정', '탕수육', '탕수', '까스', '돈까스', '돈가스', '커틀릿', '스테이크', '너겟', '꼬치', '산적', '말이', '계란말이', '달걀말이', '잡채', '겉절이', '쌈', '쌈장', '양념', '간장', '고추장', '소스', '데리야끼', '불고기', '갈비', '찜닭', '닭갈비', '떡갈비', '제육', '수육', '보쌈', '족발', '함박', '함박스테이크', '미트볼', '동그랑땡', '완자', '전병', '부추전', '감자전', '김치전', '해물전', '동태전', '깻잎전',
    // 김치
    '김치', '배추김치', '깍두기', '총각김치', '열무김치', '백김치', '물김치', '나박김치', '오이소박이', '석박지', '갓김치', '파김치', '포기김치', '깍둑',
    // 고기·생선·알
    '고기', '돼지', '돼지고기', '소고기', '쇠고기', '닭', '닭고기', '오리', '오리고기', '돈육', '우육', '계육', '치킨', '햄', '소시지', '베이컨', '생선', '고등어', '삼치', '갈치', '꽁치', '연어', '참치', '명태', '동태', '코다리', '오징어', '낙지', '쭈꾸미', '주꾸미', '새우', '건새우', '멸치', '어묵', '맛살', '게맛살', '달걀', '계란', '메추리알', '메추리', '두부', '유부', '순대', '떡',
    // 채소·나물
    '감자', '고구마', '당근', '양파', '대파', '파', '마늘', '버섯', '팽이', '표고', '느타리', '새송이', '애호박', '호박', '가지', '오이', '무', '배추', '양배추', '상추', '깻잎', '시금치', '콩나물', '숙주', '고사리', '도라지', '취나물', '비름', '참나물', '브로콜리', '파프리카', '피망', '옥수수', '콩', '검은콩', '땅콩', '연근', '우엉', '마늘쫑', '꽈리고추', '고추', '부추', '미나리', '쑥갓', '청경채', '김', '파래', '다시마', '톳', '감자채', '무생채', '생채', '단무지', '장아찌', '피클', '숙주나물', '시금치나물', '콩나물무침',
    // 면·빵·분식
    '국수', '잔치국수', '칼국수', '우동', '라면', '쫄면', '냉면', '비빔국수', '짜장면', '짬뽕', '스파게티', '파스타', '토마토', '크림', '로제', '마카로니', '떡볶이', '라볶이', '만두', '군만두', '물만두', '찐만두', '김말이', '빵', '식빵', '토스트', '샌드위치', '햄버거', '버거', '피자', '핫도그', '또띠아', '부리또', '타코', '와플', '팬케이크', '머핀', '케이크', '쿠키', '도넛', '츄러스', '떡꼬치', '꿀떡', '인절미', '송편', '약밥', '찐빵',
    // 과일·후식·음료
    '사과', '배', '귤', '감귤', '오렌지', '바나나', '포도', '딸기', '수박', '참외', '멜론', '키위', '파인애플', '망고', '복숭아', '자두', '체리', '블루베리', '방울토마토', '감', '홍시', '석류', '과일', '후르츠', '칵테일', '젤리', '푸딩', '요구르트', '요거트', '우유', '두유', '주스', '음료', '식혜', '수정과', '아이스크림', '셔벗', '아이스', '스무디', '라떼', '초코', '초코우유', '딸기우유', '바나나우유', '치즈', '버터', '잼', '꿀', '시리얼', '견과', '견과류', '그래놀라',
    // 맛·꾸밈말
    '매콤', '달콤', '새콤', '고소', '바삭', '간장', '양념', '데친', '구운', '찐', '삶은', '맑은', '모둠', '모듬', '수제', '특식', '사랑', '정문', '오늘',
    // 더 넉넉히(부위·곁들임·자주 나오는 말)
    '소박이', '드레싱', '등심', '안심', '목살', '삼겹살', '다리살', '가슴살', '닭다리', '닭가슴살', '닭봉', '윙', '새우젓', '야채', '채소', '맛탕', '화채', '삼색', '오색', '해물', '해산물',
    '어린잎', '케일', '비트', '무순', '알배기', '얼갈이', '봄동', '냉이', '달래', '두릅', '머위', '곤드레', '시래기', '우거지', '무말랭이', '오이무침', '파채', '쪽파', '실파',
    '떡꼬치', '떡산적', '어묵볶음', '멸치볶음', '진미채', '쥐포', '김자반', '자반', '김가루', '깨', '참깨', '들깨', '들기름', '참기름', '후리가케', '비엔나', '스팸', '너비아니',
    '함박', '큐브', '스테이크', '바베큐', '바비큐', '훈제', '오리훈제', '데리', '칠리', '케첩', '마요', '머스타드', '허니', '갈릭', '치즈', '모짜렐라', '크림치즈',
    '국물', '육수', '건더기', '쌀국수', '월남쌈', '팟타이', '나시고랭', '마파두부', '깐풍기', '유린기', '양장피', '팔보채', '짜사이', '춘권', '딤섬',
    '나초', '감자튀김', '웨지감자', '해시브라운', '옥수수콘', '콘샐러드', '콘치즈', '마카롱', '타르트', '파이', '롤케이크', '카스텔라', '호떡', '붕어빵', '꽈배기', '약과', '강정',
    '미니', '왕', '꼬마', '반달', '모양', '한입', '수수', '찰', '흑임자', '단호박', '밤', '대추', '잣', '호두', '아몬드', '해바라기씨',
    // 2026-12-22 실제 급식 이름에서 잘못 잘리던 말
    '볶음탕', '닭볶음탕', '머위대', '유자', '묵은지', '소불고기', '백불고기', '순살', '잔멸치', '새우살', '수제비', '사골', '허브', '리코타', '직화', '우렁', '유채', '초무침', '일본식', '하이', '마크니', '임연수', '카레구이', '치커리', '샤브', '샤브샤브', '빈스', '모듬찌개', '실채', '묵은지찜', '주물럭', '닭다리살', '간장조림'
  ];
  MEAL_CHUNKS = MEAL_CHUNKS.filter(function (w, i, a) { return a.indexOf(w) === i && w.length <= 4; });   // 1~4글자만, 같은 것은 하나
  L.addChunks && L.addChunks(MEAL_CHUNKS);

  /* ===== 급식 낱말 이모지(그림이 없을 때 그림 칸에) — 낱말 안에서 가장 뒤에 나오는 덩어리 기준 ===== */
  var MEAL_EMOJI = { '밥': '🍚', '쌀밥': '🍚', '현미밥': '🍚', '잡곡밥': '🍚', '볶음밥': '🍛', '덮밥': '🍛', '비빔밥': '🍲', '카레': '🍛', '김밥': '🍙', '주먹밥': '🍙', '초밥': '🍣', '죽': '🥣',
    '국': '🍲', '찌개': '🍲', '탕': '🍲', '전골': '🍲', '수프': '🥣', '스프': '🥣', '김치': '🥬', '깍두기': '🥬', '배추': '🥬', '나물': '🥬', '시금치': '🥬', '샐러드': '🥗',
    '우유': '🥛', '두유': '🥛', '요구르트': '🥛', '요거트': '🥛', '주스': '🧃', '식혜': '🧃', '음료': '🧃', '빵': '🍞', '식빵': '🍞', '토스트': '🍞', '샌드위치': '🥪', '햄버거': '🍔', '버거': '🍔', '피자': '🍕', '핫도그': '🌭',
    '떡': '🍡', '떡볶이': '🍢', '어묵': '🍢', '만두': '🥟', '튀김': '🍤', '새우': '🍤', '닭': '🍗', '치킨': '🍗', '닭고기': '🍗', '고기': '🍖', '갈비': '🍖', '불고기': '🍖', '돈까스': '🍖', '돈가스': '🍖', '소시지': '🌭', '햄': '🍖',
    '생선': '🐟', '고등어': '🐟', '삼치': '🐟', '멸치': '🐟', '오징어': '🦑', '달걀': '🥚', '계란': '🥚', '두부': '⬜', '감자': '🥔', '고구마': '🍠', '옥수수': '🌽', '당근': '🥕', '오이': '🥒', '버섯': '🍄', '양파': '🧅', '마늘': '🧄', '브로콜리': '🥦', '고추': '🌶️', '가지': '🍆',
    '국수': '🍜', '칼국수': '🍜', '우동': '🍜', '라면': '🍜', '냉면': '🍜', '짜장면': '🍜', '스파게티': '🍝', '파스타': '🍝',
    '사과': '🍎', '배': '🍐', '귤': '🍊', '감귤': '🍊', '오렌지': '🍊', '바나나': '🍌', '포도': '🍇', '딸기': '🍓', '수박': '🍉', '참외': '🍈', '멜론': '🍈', '키위': '🥝', '파인애플': '🍍', '망고': '🥭', '복숭아': '🍑', '체리': '🍒', '토마토': '🍅', '방울토마토': '🍅',
    '케이크': '🍰', '쿠키': '🍪', '도넛': '🍩', '아이스크림': '🍦', '젤리': '🍬', '푸딩': '🍮', '치즈': '🧀', '꿀': '🍯' };
  /** 급식 낱말 → 이모지(낱말 속 가장 뒤에 끝나는 덩어리, 같으면 긴 쪽). 없으면 '' */
  function emojiFor(word) {
    word = String(word || ''); var best = null;
    Object.keys(MEAL_EMOJI).forEach(function (k) { var i = word.lastIndexOf(k); if (i < 0) return; var end = i + k.length; if (!best || end > best.end || end === best.end && k.length > best.k.length) best = { k: k, end: end }; });
    return best ? MEAL_EMOJI[best.k] : '';
  }
  /* ===== 출처(그림 없는 낱말의 출처 아이콘·「오늘의 낱말: 급식」 표시) ===== */
  var SOURCES = { meal: { name: '급식', icon: '🍽️' }, weather: { name: '날씨', icon: '🌤️' }, day: { name: '요일', icon: '📅' }, subject: { name: '시간표', icon: '📚' },
    school: { name: '학교', icon: '🏫' }, basic: { name: '기본 낱말', icon: '🔤' }, event: { name: '행사', icon: '🎉' }, season: { name: '계절', icon: '🍂' } };
  function sourceInfo(src) { return SOURCES[src] || (src ? { name: String(src), icon: '🔤' } : null); }

  function levelsOf(w) { return ['easy', 'normal', 'hard'].filter(function (id) { return LISTS[id].indexOf(w) >= 0 || L.fitsLevel(id, w) && !PICS[w]; }); }
  function make(w, o) {
    o = o || {};
    var e = { id: o.id || 'w-' + w, word: w, n: w.replace(/\s+/g, '').length, pic: o.pic || PICS[w] || null, img: o.img || null, tag: o.tag || TAGS[w] || '',
      levels: levelsOf(w).filter(function (id) { return L.fitsLevel(id, w); }), hasFinal: L.hasFinal(w), source: o.source || 'basic', say: o.say || w,
      chunks: Array.isArray(o.chunks) && o.chunks.length ? o.chunks.slice() : L.splitWord(w).map(function (c) { return c.text; }) };
    if (o.emoji) e.emoji = o.emoji; else if (!e.pic && !e.img && (o.source === 'meal')) { var em = emojiFor(w); if (em) e.emoji = em; }
    if (o.level != null) e.level = o.level;
    return e;
  }
  var TABLE = {};
  Object.keys(PICS).forEach(function (w) { if (L.wordOk(w)) TABLE[w] = make(w); });
  Object.keys(LISTS).forEach(function (id) { LISTS[id].forEach(function (w) { if (L.wordOk(w) && !TABLE[w]) TABLE[w] = make(w); }); });
  // 기본 목록에 있는 낱말은 그 수준에 반드시 속해요(감·곰 입문 포함)
  Object.keys(TABLE).forEach(function (w) { Object.keys(LISTS).forEach(function (id) { if (LISTS[id].indexOf(w) >= 0 && TABLE[w].levels.indexOf(id) < 0) TABLE[w].levels.push(id); }); });

  /** 낱말 하나 → 약속 형식 항목(동기). x = 낱말 글 또는 {word, …}. 한글이 아니면 정리(normalizeMenu)해 보고 그래도 아니면 null */
  function item(x, source) {
    if (x == null) return null;
    var o = typeof x === 'object' ? x : { word: x }, w = typeof o.word === 'string' ? o.word.trim().replace(/\s+/g, ' ') : '';
    if (!L.wordOk(w)) { w = L.normalizeMenuOne(w); if (!L.wordOk(w)) return null; }
    var src = o.source || source;
    if (typeof x === 'string' || (!o.pic && !o.img && !o.emoji && !o.say && !o.id && !o.chunks && o.level == null)) {
      if (extra[w] && (!src || extra[w].source === src)) return extra[w];
      if (TABLE[w] && (!src || src === 'basic')) return TABLE[w];
    }
    var base = TABLE[w], e = make(w, { id: o.id, pic: o.pic || (base && base.pic) || null, img: o.img, tag: o.tag || (base && base.tag), emoji: o.emoji, say: o.say, level: o.level, chunks: o.chunks, source: src || (base ? 'basic' : 'basic') });
    if (o.pic || o.img || o.emoji) extra[w] = e;
    return e;
  }
  /** 공급자 이름처럼 보이나(한글 완성 글자가 하나도 없는 글) */
  function looksName(x) { return typeof x === 'string' && !/[가-힣]/.test(x); }
  /** 공급자 낱말 불러오기 → Promise<항목[]> (공급자가 없거나 오류면 빈 배열) */
  function load(name, ctx) {
    var fn = providers[name];
    if (!fn && name === 'basic') fn = basicProvider;
    if (!fn) return Promise.resolve([]);
    var r; try { r = fn(ctx || {}); } catch (e) { return Promise.resolve([]); }
    return Promise.resolve(r).then(function (arr) { return normList(arr, name); }, function () { return []; });
  }
  function normList(arr, name) {
    var out = [], seen = {};
    function push(e) { if (!e || seen[e.word]) return; seen[e.word] = 1; out.push(e); }
    (Array.isArray(arr) ? arr : []).forEach(function (x) {
      var w = typeof x === 'string' ? x : x && x.word;
      if (typeof w === 'string' && !L.wordOk(w.trim())) {   // 「요구르트/바나나」처럼 여러 항목이 든 메뉴 글은 나눠요
        var parts = L.normalizeMenu(w);
        if (parts.length > 1) { parts.forEach(function (pw) { var c = {}; if (typeof x === 'object') for (var k in x) if (k !== 'id' && k !== 'chunks' && k !== 'say') c[k] = x[k]; c.word = pw; push(item(c, name)); }); return; }
      }
      push(item(x, name));
    });
    return out;
  }
  function basicProvider() { var out = []; ['easy', 'normal', 'hard'].forEach(function (id) { LISTS[id].forEach(function (w) { if (out.indexOf(w) < 0) out.push(w); }); }); return out; }
  /** get(name): 공급자 이름 → Promise<항목[]>. get(낱말): 예전 쓰임 그대로 낱말 항목(동기, 한글이 아니면 null) */
  function get(x) {
    if (typeof x === 'string' && (providers[x] || x === 'basic' || looksName(x))) return load(x);
    return item(x);
  }
  /** 모든 공급자 + 기본 낱말 → Promise<항목[]> (같은 낱말은 먼저 온 것 하나) */
  function all(ctx) {
    var names = Object.keys(providers).filter(function (n) { return n !== 'basic'; }).concat(['basic']);
    return Promise.all(names.map(function (n) { return load(n, ctx); })).then(function (lists) {
      var out = [], seen = {}; lists.forEach(function (l) { l.forEach(function (e) { if (!seen[e.word]) { seen[e.word] = 1; out.push(e); } }); }); return out;
    });
  }
  function list(o) {
    o = o || {}; var out = [], seen = {};
    function add(e) { if (!e || seen[e.word]) return; if (o.level && (e.levels || []).indexOf(o.level) < 0) return; if (o.tag && e.tag !== o.tag) return; seen[e.word] = 1; out.push(e); }
    if (o.level && LISTS[o.level]) LISTS[o.level].forEach(function (w) { add(item(w)); });
    Object.keys(TABLE).forEach(function (w) { add(TABLE[w]); });
    Object.keys(extra).forEach(function (w) { add(extra[w]); });
    return out;
  }
  function defaults(levelId) { return (LISTS[levelId] || []).filter(L.wordOk); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /** 그림 HTML: 항목의 pic(SVG 글이면 그대로, 아니면 그림 경로) → img → emoji → 글자 카드(+출처 아이콘) */
  function pic(x, o) {
    o = o || {};
    var e = x && typeof x === 'object' ? (x.word ? x : null) : item(x), w = e ? e.word : String(x == null ? '' : x);
    if (e && e.pic) return /^\s*</.test(e.pic) ? e.pic : '<img src="' + esc(e.pic) + '" alt="' + esc(w) + '">';
    if (e && e.img) return '<img src="' + esc(e.img) + '" alt="' + esc(w) + '">';
    if (e && e.emoji) return sv(w, '<circle cx="60" cy="60" r="50" fill="#FFF3D6" ' + S + '/><text x="60" y="82" font-size="62" text-anchor="middle">' + esc(e.emoji) + '</text>');
    var si = sourceInfo(o.source || (e && e.source !== 'basic' ? e.source : '')), ch = w.replace(/\s+/g, '').charAt(0);
    return sv(w, '<rect x="14" y="14" width="92" height="92" rx="20" fill="#FFE9B8" ' + S + '/><text x="60" y="80" font-size="52" text-anchor="middle" fill="#5B4636">' + esc(ch) + '</text>' +
      (si ? '<circle cx="96" cy="96" r="20" fill="#fff" ' + S + '/><text x="96" y="105" font-size="24" text-anchor="middle">' + esc(si.icon) + '</text>' : ''));
  }
  /** 공급자 등록: name 하나에 fn 하나(같은 이름은 바꿔 끼움). fn(ctx) → 배열 또는 Promise<배열>. fn 이 null 이면 지워요 */
  function provider(name, fn) { if (typeof name === 'string' && name && typeof fn === 'function') providers[name] = fn; else if (typeof name === 'string' && fn == null) delete providers[name]; }
  /** (예전 쓰임) 동기 공급자 낱말 모으기 — Promise 를 돌려주는 공급자는 건너뛰어요(get/all 을 쓰세요) */
  function fromProviders(ctx) {
    var words = [], rejected = [], seen = {};
    Object.keys(providers).forEach(function (name) {
      var arr; try { arr = providers[name](ctx || {}) || []; } catch (e) { rejected.push({ word: '(' + name + ')', why: '공급자 오류' }); return; }
      if (arr && typeof arr.then === 'function') return;
      (Array.isArray(arr) ? arr : []).forEach(function (it) {
        var w = typeof it === 'string' ? it : it && it.word, why = L.wordProblems(w);
        if (why.length) { rejected.push({ word: w, why: why[0] }); return; }
        if (seen[w]) return; seen[w] = 1;
        var e = item(typeof it === 'object' ? it : { word: w }, name) || make(w, { source: name }); e.provider = name;
        words.push(e);
      });
    });
    return { words: words, rejected: rejected };
  }
  return { LISTS: LISTS, PICS: PICS, MEAL_CHUNKS: MEAL_CHUNKS, MEAL_EMOJI: MEAL_EMOJI, SOURCES: SOURCES, sourceInfo: sourceInfo, emojiFor: emojiFor,
    get: get, load: load, all: all, item: item, list: list, defaults: defaults, pic: pic, provider: provider, fromProviders: fromProviders,
    providers: function () { return Object.keys(providers); }, has: function (n) { return !!providers[n]; } };
});
