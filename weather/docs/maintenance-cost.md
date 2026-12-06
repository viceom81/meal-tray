# 정문학교 상황판 체계 — 운영 유지비 계산 (2026-12-07)

> 대상: `meal-tray` 저장소(상황판 `weather/`, 급식판 `tray/`, 달력 `calendar/`, 시간표 `timetable/`, 학습지 `ws/`·`weather/worksheet/`, 관리 앱 `weather/admin/`, 서버 `weather/notices-backend/`)와 `jm-gallery`(에이랩) 저장소.
> 방법: 코드에서 실제로 부르는 바깥 주소·새로고침 간격을 모두 찾고, 각 서비스의 공식 요금·한도 페이지를 2026-12 기준으로 확인했어요. 공식 페이지에서 확인 못 한 것은 「확인 못 함」으로 적었어요.
> 이 문서는 코드를 바꾸지 않아요(계산과 권고만).

---

## 1. 한눈에 결론

| 질문 | 답 |
|---|---|
| 지금 구조로 매달 드는 돈 | **0원** (교실 1~2대, 학교 30대 모두). 단, 급식 사진을 만드는 Gemini 이미지 API만 **새 메뉴가 생길 때 장당 약 57원**(US$0.039)이 들 수 있어요(2027-01-08까지만 돌게 되어 있음). |
| 언제부터 돈이 들거나 막히나 | ① 다른 학교와 나눠 **300대 규모**가 될 때(GitHub Pages 대역폭·Apps Script 개인 계정 한도·Open-Meteo 무료 한도를 넘을 수 있음), ② **학교 30대를 24시간 켜 둘 때**(Open-Meteo 무료 하루 10,000회를 학교 공용 IP 하나에서 넘을 수 있음), ③ 자연스러운 음성(TTS)·도메인·SNS 도구처럼 **선택 기능을 살 때**. |
| 돈이 들기 전에 할 일 | 아래 9장의 3가지: 날씨 자료를 한 곳에서 받아 나눠 주기 · Apps Script 서버를 학교 Workspace 계정으로(학교별 사본) · 「개발판」과 「교실 안정판」 나누기. |

환율은 **1달러 ≈ 1,450원**으로 어림했어요(바뀔 수 있음). 학교 수업일은 한 달 20일로 셌어요.

---

## 2. 계산 기준(가정)

- **기기 켜 두는 시간**: 기본은 하루 8시간(등교~하교). 24시간 켜 두는 경우를 따로 셌어요.
- **같은 학교 기기는 바깥에서 보면 IP 하나**(학교 인터넷 공유기 뒤)라고 봤어요. IP별 한도가 있는 서비스는 학교 전체가 한 덩어리로 세어져요.
- **한 번 전체 화면 받기(새로 켜기·새 판 반영)**: 약 5MB로 어림. 근거: `weather/index.html`이 부르는 js·css 143개가 압축 전 2.8MB(압축 후 약 0.8MB), 여기에 배경·마스코트·판 그림·소리·글꼴이 더해져요. 모든 파일 주소에 `?v=판번호`가 붙어서(`js/app.js`의 `V()`), **판 번호가 바뀌면 모든 기기가 전부 다시 받아요**.
- **새 판 확인**: `js/app.js`가 30분마다 + 매 교시 시작 2분 전·정각에 `index.html`을 확인(하루 약 50번, 작은 파일).
- **요즘 커밋 수**: 12/2 71회, 12/3 57회, 12/5 60회, 12/6 64회(한 시간에 최대 28회). 개발이 활발한 지금은 교실 기기가 하루에 여러 번 새 판을 받아요.

---

## 3. 코드에서 찾은 바깥 서비스 전체 목록

「기기 1대·하루 호출」은 8시간 켜 둔 기준 어림이에요.

| # | 서비스 | 무엇에 쓰나 | 코드 위치 | 호출 주기(코드) | 기기 1대·하루 | 무료 한도·요금(공식) | 상업적 이용 조건 | 출처 |
|---|---|---|---|---|---|---|---|---|
| 1 | **GitHub Pages** (`viceom81.github.io/meal-tray`, `/jm-gallery`) | 모든 화면 파일·그림·소리·급식 사진·에이랩 목록(index.json) | 저장소 전체, `weather/sw.js` | 켤 때 전체, 새 판 확인 30분+교시마다, 에이랩 목록 15분 | 평소 약 10MB, 개발이 많은 날 약 75MB | 무료. 사이트 최대 1GB, 저장소 권장 1GB, **대역폭 월 100GB(소프트)**, **빌드 시간당 10회(소프트, 지금처럼 브랜치 배포일 때 적용)** | 온라인 사업·전자상거래·SaaS용 무료 호스팅으로는 안 됨 → 학교 수업용은 해당 없음 | https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits |
| 2 | **GitHub Actions** | 평일 06:17 급식 사진 자동 생성(`.github/workflows/photos.yml`), Pages 빌드 | `.github/workflows/photos.yml` | 평일 하루 1회 + 커밋마다 Pages 빌드 | (기기와 무관) | **공개 저장소의 표준 러너는 무료** | — | https://docs.github.com/en/billing/concepts/product-billing/github-actions |
| 3 | **Google Gemini API** (`gemini-2.5-flash-image`) | 나이스 메뉴 중 사진이 없는 음식 그림 생성 | `tools/gen_photos.py` | 평일 1회, 빠진 사진만(한 번에 최대 60장), 2027-01-08까지 | (기기와 무관) | **무료 등급 없음**. 장당 US$0.039(일괄 처리 US$0.0195) | 유료 API | https://ai.google.dev/gemini-api/docs/pricing |
| 4 | **Open-Meteo 예보** (`api.open-meteo.com`) | 날씨 화면(시간 띠·이번 주·자세히) | `weather/js/api/weather-data.js` | 30분마다. 변수 34개 → **1번 부를 때 3.4회로 계산** | 16번 × 3.4 ≈ 54회 | 무료: **분당 600 · 시간당 5,000 · 하루 10,000 · 월 300,000회**, 변수 10개 넘으면 여러 번으로 셈 | **비상업만 무료.** 「구독·광고 없는 비영리 웹·앱」, 「교육 콘텐츠」는 비상업으로 명시 → 학교 무료 사용은 조건에 맞음. 한도는 **IP와 앱 기준** | https://open-meteo.com/en/pricing · https://open-meteo.com/en/terms |
| 5 | **Open-Meteo 예보(환경 엔진)** | 하늘빛·색 변화(`env-engine`) | `weather/js/env-engine.js` | 12분마다(화면 보일 때). 변수 27개 → 2.7회 | 40번 × 2.7 ≈ 108회 | (4와 같은 한도를 함께 씀) | (4와 같음) | 위와 같음 |
| 6 | **Open-Meteo 대기질** (`air-quality-api.open-meteo.com`, CAMS) | 미세먼지·초미세먼지 | `weather/js/api/weather-data.js` | 30분마다, 변수 4개 → 1회 | 16회 | (4와 같은 한도) | (4와 같음) | 위와 같음 |
| 7 | **나이스 교육정보 개방 포털** (`open.neis.go.kr`) | 급식 메뉴(급식판·학습지), 학사일정(전광판·달력·휴일), 특수학교 시간표 | 루트 `index.html`, `timetable/js/holidays.js`, `weather/js/news.js`, `weather/js/timetable-core.js` | 6시간 보관 후 다시(전광판·시간표), 급식은 열 때 | 약 20~60회(인증키 없이 「샘플 모드」라 한 번에 5줄씩 나눠 부름) | 이용료·일일 한도: **확인 못 함**(공식 안내 페이지에 한도 문구 없음, 「인증키가 필요합니다」만 확인) | 확인 못 함 | https://open.neis.go.kr/portal/guide/apiGuidePage.do |
| 8 | **Google Apps Script — 메시지함·원격 제어·에이랩 서버** (`script.google.com/.../exec`, `notices-backend/Code.gs`) | 원격 제어 읽기(`ctlGet`), 메시지함·개발자 노트, 에이랩 숨김 목록·올리기, 정문 소식(시트) | `js/remote-ctl.js`, `js/msgbox.js`, `js/gallery.js`, `js/notices.js` | 원격 제어 **수업 시간 60초(+0~20초)·그 밖 5분**, 메시지함 180초(관리자 60초), 에이랩 15분, 소식 30분 보관 | 약 550~700회 (24시간이면 1,150~1,600회) | 무료. 개인(gmail) / Workspace: **UrlFetch 20,000 / 100,000회·일**, **속성(Properties) 읽기·쓰기 50,000 / 500,000회·일**, 메일 수신자 100 / 1,500명·일, 실행 1회 6분, **동시 실행 사용자당 30개**. 웹 앱 호출 수 자체의 일일 한도는 공식 페이지에서 **확인 못 함** | 확인 못 함(무료 Google 계정 기능) | https://developers.google.com/apps-script/guides/services/quotas |
| 9 | **Google Apps Script — 방문자 수** (`VisitCounter.gs`, 별도 프로젝트) | 왼쪽 아래 방문자 알약 | `js/visitors.js` | 10분마다 + 입장 1회 | 약 49회 | (8과 같은 한도, 같은 배포 계정이면 동시 실행 30개를 함께 씀) | — | 위와 같음 |
| 10 | **Google Apps Script — 반별 사용 통계** (`Stats.gs`, 별도 프로젝트) | 반 이름+숫자 보내기 | `js/class-stats-sync.js` | 5~10분마다(실패 시 최대 1시간) | 약 48~96회 | (8과 같음) | — | 위와 같음 |
| 11 | **Google 시트·메일(MailApp)** | 소식·메시지·통계 저장, 관리자 알림 메일(10분 묶음) | `notices-backend/*.gs` | 서버 안에서 | — | 메일: 개인 100명/일, Workspace 1,500명/일 | — | 위와 같음 |
| 12 | **GitHub API** (`api.github.com`) | 에이랩 승인 파일을 jm-gallery에 올리기(서버가 토큰으로) | `notices-backend/Code.gs` | 올리기·승인 때만 | 0~수 회 | 무료(인증 요청 시간당 5,000회 — 일반 안내, 이번에 공식 페이지 재확인은 **못 함**) | — | — |
| 13 | **Google Drive / Docs** | 에이랩 설명서 PDF·영상, 행사 영상 미리보기·썸네일 | `js/gallery-core.js`, `js/event-media.js` | 열 때만 | 열 때만 | 개인 계정 **15GB 무료**. 학교(Education) **공용 100TB** | — | https://one.google.com/about/plans?hl=ko&gl=KR · https://knowledge.workspace.google.com/admin/getting-started/editions/overview-of-google-workspace-for-education-storage?hl=ko |
| 14 | **YouTube 임베드** (`youtube-nocookie.com`, `i.ytimg.com`) | 미세먼지 영상, 쉬는 시간 노래, 행사 영상 | `js/app.js`, `js/song-break.js`, `js/event-media.js` | 재생할 때만 | 재생할 때만 | API 키 없이 iframe만 씀. 요금 문구는 공식 문서에서 **확인 못 함**(기술 조건: 화면 200×200 이상) | 확인 못 함 | https://developers.google.com/youtube/terms/required-minimum-functionality |
| 15 | **브라우저 내장 음성(speechSynthesis)** | 마스코트·활동 안내 읽어 주기 | `js/weather-sound.js`, `js/voice.js` 등 30여 곳 | 말할 때 | 바깥 호출 없음 | **무료**(기기 안에서 만듦) | — | (브라우저 기능) |
| 16 | **Google Fonts** (`fonts.googleapis.com`) | Jua·Gothic A1·Gowun Dodum 글꼴 | 루트 `index.html`, 학습지, `timetable/index.html` | 열 때(브라우저가 보관) | 1~수 회 | 공식 무료 문구는 이번에 **확인 못 함** | 확인 못 함 | — |
| 17 | **jsDelivr CDN** (`cdn.jsdelivr.net`) | PptxGenJS — **저장소 안 파일이 없을 때만** 대신 받음 | 루트 `index.html` | 거의 없음 | 0회 | 「오픈 소스용 무료 CDN」 | — | https://www.jsdelivr.com/ |
| 18 | **abacus 카운터** (`abacus.jasoncameron.dev`) | 급식 학습지 만들기 화면의 이용 현황 숫자 | 루트 `index.html` | 그 화면을 열 때 **한 번에 약 20건** | 교사가 열 때만 | 「완전 무료」, **IP당 10초에 30건**, 보장(가동률) 없음 | 약관 없음 | https://v2.jasoncameron.dev/abacus/ |
| 19 | **Padlet** | 건의함(기둥 우체통) | `js/config.js` `suggestBox.url` | 열 때만 | 열 때만 | 무료(Neon): **패들렛 3개까지**, 첨부 20MB. 유료 가격은 **확인 못 함** | — | https://padlet.help/article/t0rudsk896-subscription-plans |
| 20 | (예비·지금 안 씀) **기상청 단기예보 / 에어코리아** (공공데이터포털) | 키를 넣거나 GitHub Actions JSON으로 바꾸면 사용 | `js/config.js`, `js/api/config.js`, `README-api.md` | — | 0회 | **무료**. 공공누리 기상청 제1유형 / 에어코리아 제3유형(변경금지). 일일 트래픽은 **확인 못 함** | 출처 표시 | https://www.data.go.kr/data/15084084/openapi.do · https://www.data.go.kr/data/15073861/openapi.do |
| 21 | (예비·지금 안 씀) **Cloudflare Worker 프록시** | 기상청 키 숨기기용 예시 | `js/config.js` `proxyUrl` | — | 0회 | 무료 하루 100,000건, 유료 월 최소 US$5 | — | https://developers.cloudflare.com/workers/platform/pricing/ |

> 코드에 **Firebase·Metricool·유료 TTS·자체 도메인은 없어요.** (Firebase는 에이랩에 실린 다른 앱 설명에만 나와요.) 갤러리에 올라온 프로그램은 CSP로 바깥 연결이 막혀 있어 추가 비용이 생기지 않아요.

---

## 4. 시나리오별 사용량과 무료 한도 비교

- (A) 사용자 교실 1~2대 · (B) 학교 전체 약 30대 · (C) 다른 학교에도 나눠 약 300대(학교 10곳 × 30대로 가정)
- ✅ 여유 · ⚠️ 한도 가까움/조건부 · ❌ 넘을 수 있음

| 항목 (한도) | A: 2대 | B: 30대 | C: 300대 |
|---|---|---|---|
| **GitHub Pages 대역폭** (월 100GB 소프트) | 평소 0.4GB · 개발 많은 달 3GB ✅ | 평소 6GB · 개발 많은 달 45GB ✅ | 평소 60GB ⚠️ · 개발 많은 달 **450GB ❌** |
| **GitHub Pages 빌드** (시간당 10회 소프트) | 기기 수와 무관. **이미 넘는 때가 있음**: 12/2 한 시간 커밋 28회, 최근 빌드 197회 중 24회 「취소됨」 ⚠️ | 같음 ⚠️ | 같음 ⚠️ |
| **Open-Meteo** (IP당 하루 10,000 · 월 300,000) | 하루 360회(24시간 켜면 1,070) ✅ | 8시간: 하루 **5,400회 · 월 108,000** ✅ / 24시간: 하루 **16,000회 ❌** · 월 48만 ❌ | 학교마다 IP가 달라 학교별로는 B와 같음. 다만 한도는 「IP와 **앱** 기준」이라 한 앱(같은 주소)으로 묶여 세어지면 하루 54,000~160,000회 **❌** |
| **Apps Script 메인 서버 호출** (공식 일일 한도 확인 못 함 · 동시 실행 30개) | 하루 1,100~1,400회 ✅ | 하루 1.6만~2.1만회(24시간이면 3.5만~4.8만) ✅ | 서버 하나를 같이 쓰면 하루 16만~21만회, 수업 중 초당 약 7~10건 → **동시 실행 30개에 걸릴 수 있음 ⚠️~❌** |
| **Apps Script 속성 읽기** (개인 50,000 · Workspace 500,000/일) — 메시지함·노트 확인 때마다 1번씩 | 하루 320~640회 ✅ | 하루 4,800~9,600회(24시간이면 1.4만~2.9만) ✅ | 하루 4.8만~9.6만회(24시간이면 14만~29만) → **개인 계정이면 ❌**, Workspace면 ✅ |
| **Apps Script UrlFetch** (개인 20,000 · Workspace 100,000/일) | 에이랩 올리기 때만 ✅ | ✅ | ✅ |
| **Apps Script 메일** (개인 100명 · Workspace 1,500명/일) | ✅ | ✅ | 알림이 많아지면 ⚠️ |
| **나이스 오픈API** | 하루 40~120회 — 한도 **확인 못 함** | 하루 600~1,800회 — 확인 못 함 | 하루 6,000~18,000회 — 확인 못 함 ⚠️ |
| **abacus 카운터** (IP당 10초에 30건) | ✅ | 교사 두 명이 같은 10초 안에 학습지 화면을 열면 잠깐 막힘(숫자만 「–」) ⚠️ | 학교마다 같음 ⚠️ |
| **Google Drive 용량** (개인 15GB / 학교 100TB 공용) | 지금 사용량 **확인 못 함** | 영상을 많이 올리면 개인 15GB ⚠️ | ⚠️ |
| **Padlet** (무료 3개) | ✅ | ✅ | 학교마다 건의함을 따로 만들면 계정마다 3개 ⚠️ |

---

## 5. 시나리오별 월·연 비용

| 항목 | A: 1~2대 (월 / 연) | B: 30대 (월 / 연) | C: 300대 (월 / 연) |
|---|---|---|---|
| GitHub Pages·Actions | 0원 / 0원 | 0원 / 0원 | 0원(단, 대역폭 소프트 한도 넘으면 GitHub이 줄이라고 연락할 수 있음 — 돈을 내는 상품이 아님) |
| Open-Meteo | 0원 | 0원(8시간 사용 때). 24시간이면 무료 한도 초과 → 고치거나 유료 | 지금 구조면 무료 한도 초과 가능 → 「9장 ①」로 고치면 0원. 유료(API Standard, 월 100만회)는 **가격 확인 못 함** |
| Apps Script·시트·메일 | 0원 | 0원 | 0원(학교마다 Workspace 계정에 서버 사본을 두면). 개인 계정 하나로는 한도 초과 가능 |
| 나이스·공공데이터포털 | 0원(이용료 확인 못 함, 공공데이터포털 기상·대기 API는 「무료」 확인) | 0원 | 0원 |
| Google Drive | 0원(15GB 안) | 0원(학교 계정이면 100TB 공용) | 0원(학교 계정) |
| YouTube·글꼴·jsDelivr·abacus·Padlet 무료·브라우저 음성 | 0원 | 0원 | 0원 |
| **Gemini 급식 사진** (장당 약 57원) | 새 메뉴 0~40장/월 → **0~2,300원**. 2027-01-08 뒤 0원 → 연 **약 0~3,000원** | 같음(기기 수와 무관) | 학교마다 급식 사진을 만들면 학교 수 × 같은 금액(학교 10곳이면 월 0~2.3만원) |
| (C에서 필요할 수 있음) Cloudflare Workers 유료 | — | — | 무료(하루 10만건)로 대부분 충분. 넘으면 월 US$5 ≈ 7,300원 / 연 약 8.7만원 |
| **합계** | **월 0원(사진 생기면 수천 원) / 연 0~3,000원** | **월 0원 / 연 0~3,000원** | **9장을 해 두면 월 0원대 / 그대로 두면 「돈」보다 먼저 「막힘」(한도 초과)** |

참고: 이미 만든 급식 사진 103장은 첫날(12/1) 한 번에 만든 것으로, 그 비용은 약 US$4(≈5,800원) 수준이에요(유료 결제가 켜진 키였다면). 그 뒤 평일 자동 실행은 13~22초로 끝나 새 사진을 거의 만들지 않았어요.

---

## 6. 선택 비용 (지금은 안 쓰지만, 사면 드는 돈)

| 선택 | 무엇이 좋아지나 | 요금(공식) | 이 체계에 맞춘 어림 | 출처 |
|---|---|---|---|---|
| **자연스러운 TTS** — Google Cloud Text-to-Speech | 브라우저 음성보다 자연스러운 목소리 | 매달 무료: Standard·WaveNet 400만 자, Neural2·Chirp 3 HD 100만 자. 넘으면 100만 자당 US$4 / 4 / 16 / 30 | 30대가 실시간으로 하루 6,000자씩 말하면 월 360만 자 → Standard·WaveNet 0원, Neural2 약 US$42(≈6만원), Chirp 3 HD 약 US$78(≈11만원). **자주 쓰는 문장을 미리 만들어 `sounds/voice/clips.json`(이미 지원)에 넣으면 거의 0원**. 키를 숨길 서버가 필요함 | https://cloud.google.com/text-to-speech/pricing |
| 자연스러운 TTS — 네이버 CLOVA Voice | 한국어 목소리 | **확인 못 함**(공식 상품 페이지에 가격 없음) | — | https://www.ncloud.com/product/aiService/clovaVoice |
| **도메인 구입** (예: 학교 이름 .com) | `viceom81.github.io/...` 대신 짧은 주소 | 예: Dynadot .com 1년 등록·갱신 US$11.62. Cloudflare Registrar는 「웃돈 없이 원가」(가격은 검색해야 나옴) | 연 약 1.7만원 | https://www.dynadot.com/ko/domain/com.html · https://www.cloudflare.com/products/registrar/ |
| **Metricool 유료** (인스타 홍보) | 예약 게시 무제한 등 | 무료: 브랜드 1개, **월 20개 게시 예약**. Starter: 연간 결제 월 US$20 / 월 결제 US$25(부가세 별도) | 월 약 2.9만~3.6만원 | https://metricool.com/pricing/ |
| Open-Meteo 상업 API | 하루 한도 없음, 전용 서버 | API Standard 월 100만회 — **가격 확인 못 함** | — | https://open-meteo.com/en/pricing |
| Cloudflare Workers 유료 | 프록시·캐시 서버 | 월 최소 US$5, 월 1,000만 요청 포함 | 월 약 7,300원 | https://developers.cloudflare.com/workers/platform/pricing/ |
| Google One 저장 공간 | 개인 드라이브 15GB 넘을 때 | **확인 못 함**(공식 페이지 가격이 화면에서만 불러와짐) | 학교 계정(100TB 공용)을 쓰면 필요 없음 | https://one.google.com/about/plans?hl=ko&gl=KR |
| Padlet 유료 | 건의함 패들렛 3개 넘게 | **확인 못 함** | 지금 1개라 필요 없음 | https://padlet.help/article/t0rudsk896-subscription-plans |

---

## 7. 개발 도구 (운영비와 별도 — 표시만)

상황판을 고치고 새 기능을 만드는 데 쓰는 Claude 구독료는 **교실 운영비가 아니에요**(구독을 멈춰도 상황판은 계속 돌아가요). 실제 요금제는 모르므로 공식 가격 범위만 적어요.

| 요금제 | 공식 가격(USD) | 원화 어림 | 출처 |
|---|---|---|---|
| Free | 0 | 0원 | https://claude.com/pricing |
| Pro | 연간 결제 월 $17($200 선결제) / 월 결제 $20 | 월 약 2.5만~2.9만원 | 위와 같음 |
| Max | 월 $100 | 월 약 14.5만원 | 위와 같음 |
| Ultra | 월 $200 | 월 약 29만원 | 위와 같음 |
| Team(1인 기준) | Standard 연간 $20 / 월 $25, Premium 연간 $100 / 월 $125 | 월 약 2.9만~18만원 | 위와 같음 |

(세금 포함 여부·원화 결제 금액은 확인 못 함.)

---

## 8. 확인 못 한 것

1. **나이스 오픈API**: 인증키 있을 때·없을 때 일일 호출 한도와 이용 조건(공식 안내 페이지에 문구 없음). 코드 주석(`weather/js/news.js`)에는 「인증키 없이 부르면 한 번에 5줄까지」라고 적혀 있어요.
2. **Apps Script 웹 앱 호출 수 자체의 일일 한도**(공식 쿼터 표에 없음, 동시 실행 30개만 확인).
3. **공공데이터포털 기상청·에어코리아 API의 일일 트래픽**(상세 페이지에 숫자 없음, 「무료」만 확인).
4. **유료 가격**: Open-Meteo API Standard, CLOVA Voice, Padlet 유료, Google One(한국 원화).
5. **Google Fonts·YouTube 임베드의 요금 문구**(공식 페이지에서 무료 문구를 찾지 못함 — API 키 없이 쓰는 방식이라 요금 청구 경로는 없음).
6. **실제 사용량**: Google Drive에 올린 영상 용량, GitHub Pages 실제 월 트래픽(저장소 설정 화면에서만 보임), Gemini API 키에 결제가 켜져 있는지, Apps Script를 개인 계정과 학교 계정 중 어디로 배포했는지(`DEPLOY.md`는 개인 계정 시트를 기준으로 설명).

---

## 9. 비용이 생기기 전에 해 둘 일 3가지

1. **날씨 자료를 「한 곳에서 받아 나눠 주기」** — 지금은 기기마다 Open-Meteo를 직접 불러요(기기 1대가 시간당 약 22회 분량). GitHub Actions(공개 저장소라 무료)가 30분마다 한 번 받아 `data/*.json`으로 올리고 기기는 그 파일만 읽게 하면, **기기가 300대가 되어도 Open-Meteo 호출은 하루 수십 번**으로 고정돼요. 이미 `js/api/config.js`에 `kma-json`·`airkorea-json` 자리가 있어 같은 방식으로 넓히면 되고, 기상청·에어코리아 키도 Secrets에만 둘 수 있어요. (환경 엔진 12분 호출도 같은 파일을 쓰게.)
2. **Apps Script 서버를 학교 Google Workspace 계정으로 옮기고, 다른 학교에는 「학교별 사본」으로** — Workspace는 속성 읽기·쓰기 50,000 → 500,000, UrlFetch 20,000 → 100,000, 메일 100 → 1,500명으로 한도가 10배예요. 다른 학교와 나눌 때는 한 서버를 300대가 함께 쓰지 말고 학교마다 자기 시트·서버를 두면 동시 실행 30개 문제도 피해요. 필요하면 원격 제어 확인 간격(지금 수업 중 60초)을 늘리는 것도 방법이에요.
3. **「개발판」과 「교실 안정판」 나누기** — 지금은 커밋할 때마다 Pages가 다시 빌드되고(한 시간 28회까지 있었음 → 시간당 10회 소프트 한도 초과, 빌드 24회 취소), 판 번호가 바뀔 때마다 모든 교실 기기가 화면 전체(약 5MB)를 다시 받아요. 개발은 별도 브랜치(또는 작업을 모아 한 번에 push)로 하고, 교실·다른 학교가 보는 주소는 **하루 한두 번만 바뀌는 안정판**으로 두면 빌드 한도와 대역폭(300대일 때 월 450GB → 60GB 수준)을 함께 줄일 수 있어요.

---

### 부록: 계산식

- Open-Meteo 기기 1대·1시간: 예보 2회 × 3.4 + 대기질 2회 × 1 + 환경 엔진 5회 × 2.7 ≈ **22.3회** → 8시간 약 180회, 24시간 약 535회.
- Apps Script 메인 서버 기기 1대·8시간: 원격 제어 약 330 + 메시지함·노트 160~320 + 에이랩 32 + 소식 16 ≈ **550~700회**. 속성 읽기는 메시지함·노트 확인 1번마다 1회(160~320회).
- GitHub Pages 기기 1대·하루: 평소 = 켜기 1회(5MB) + 새 판 확인·급식판 사진 등(약 5MB) ≈ 10MB / 개발 많은 날 = 새 판 반영 약 15회 × 5MB ≈ 75MB. 월 = × 20일 × 기기 수.
- Gemini: 새 사진 장 수 × US$0.039 × 1,450원.
