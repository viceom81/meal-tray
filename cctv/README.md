# 우리 학교 주변 CCTV (`cctv/`)

학교를 가운데에 두고 **공공 교통 CCTV**를 지도와 가까운 순 목록으로 보여 주는 페이지예요.

- 주소: https://viceom81.github.io/meal-tray/cctv/ (정문, 기본) · `?school=baebong` (배봉초)
- 학교 위치: 상황판 학교 프로필(`weather/schools/<id>.js`)의 `lat`·`lon`을 그대로 써요.
- 정문 상황판 화면·저장 키는 건드리지 않아요. 이 페이지 저장 앞말은 `labCctv.`예요.

## 무엇을 보여 주나요

1. **지도**: 학교 위치(천천히 퍼지는 물결), 1km·3km 점선 원, 찾은 CCTV 번호 표시. 지도 그림은 OpenStreetMap.
2. **가까운 CCTV 목록**: 국가교통정보센터(ITS) 오픈API `cctvInfo`로 학교 둘레 3→5→10→20km를 차례로 찾아요(자동). 누르면 위쪽에서 영상이 재생돼요(hls.js).
3. **공식 사이트 바로가기**: 서울 TOPIS, 도시교통정보센터(UTIC), 국가교통정보센터, 카카오맵, 네이버 지도.
   ITS는 고속도로·국도 위주라서 학교 바로 앞 시내 도로 CCTV는 TOPIS·UTIC 지도에서 더 많이 보여요.

방범용·개인 CCTV는 공개 대상이 아니라서 연결하지 않아요.

## 인증키 (비용 0원)

- 국가교통정보센터 공개 자료(https://www.its.go.kr/opendata/)에서 무료로 받아요.
- **저장소에 키를 넣지 않아요.** 두 가지 방법 중 하나를 써요.
  - 이 기기에 넣기: 페이지의 「⚙️ 영상 연결 설정」에 붙여 넣으면 그 기기 `localStorage`에만 저장돼요.
  - Apps Script 중계: `proxy/Code.gs`를 Apps Script 웹 앱으로 배포하고, 키는 「스크립트 속성」 `ITS_KEY`에 넣어요. 나온 `/exec` 주소를 설정에 붙여 넣어요. 브라우저에서 ITS에 바로 연결이 막힐 때, 또는 여러 기기에서 쓸 때 좋아요.
- 같은 질문은 10분 동안 기억(캐시)해서 호출 수를 줄여요.

## 쓴 라이브러리

- `vendor/leaflet.js` 1.9.4 (BSD-2, `LICENSE-leaflet.txt`)
- `vendor/hls.light.min.js` 1.7.5 (Apache-2.0, `LICENSE-hls.txt`)

## 시험

`node cctv/test/cctv.pw.mjs` (Playwright 필요) — 가짜 ITS 응답으로 지도·목록·정렬·오류 안내를 확인해요(인터넷의 진짜 ITS에는 연결하지 않아요).
