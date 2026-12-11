# 우리 학교 주변 CCTV (`cctv/`)

학교를 가운데에 두고 **공공 교통 CCTV**를 지도와 가까운 순 목록으로 보여 주는 페이지예요.

- 주소: https://viceom81.github.io/meal-tray/cctv/ (정문, 기본) · `?school=baebong` (배봉초)
- 학교 위치: 상황판 학교 프로필(`weather/schools/<id>.js`)의 `lat`·`lon`을 그대로 써요.
- 정문 상황판 화면·저장 키는 건드리지 않아요. 이 페이지 저장 앞말은 `labCctv.`예요.

## 세 가지 보기 (위쪽 단추)

- **🏫 학교 주변**: 학교 둘레 CCTV(가까운 순)와 사고·공사 소식.
- **🚌 목적지 가는 길**(현장체험학습·이동): 출발(학교 또는 내 위치)과 목적지를 넣으면 길을 그리고,
  길에서 300m 안의 CCTV를 **출발에서 가까운 순**으로, 길 위의 사고·공사, 길이 지나는 도로의 빠르기(잘 가요·천천히·막혀요)를 보여 줘요.
  목적지는 이름으로 찾거나(Nominatim) 지도를 꾹 눌러(오른쪽 클릭) 골라요. 길은 OpenStreetMap 길찾기(routing.openstreetmap.de, 무료)로 그린 어림 길이라 실제 버스 길과 다를 수 있어요.
- **📍 지금 내 위치**: 기기 위치 둘레의 CCTV와 교통 소식. 위치는 저장하지 않고, ITS에는 둘레 상자 좌표만 보내요.

**🚦 실시간 교통 색**: 국가교통정보센터 지도 그림(WMTS)을 지도 위에 겹쳐요. 인증키 없이 보여요(확대 7~15단계, 오른쪽 위 단추로 켜고 끄기).

2026-12-12 선생님 크롬(github.io 주소)에서 확인한 것: ITS 오픈API·교통 색 그림·Nominatim·routing.openstreetmap.de 모두 브라우저에서 바로 연결돼요(중계 없어도 됨).
CCTV 종류 번호는 ITS 안내대로 1 HLS · 2 mp4 · 3 정지 영상 · 4 HLS(https) · 5 mp4(https)이고, 이 페이지는 4 → 1 순서로 물어봐요.

ITS 자료: `cctvInfo`(CCTV), `eventInfo`(사고·공사), `trafficInfo`(도로 빠르기 — 좌표가 없어 도로 이름별 평균으로 묶어요).
긴 길은 15km씩 나눠 물어봐서 한 번에 너무 큰 범위를 묻지 않아요.

## 학교 주변 보기 자세히

1. **지도**: 학교 위치(천천히 퍼지는 물결), 1km·3km 점선 원, 찾은 CCTV 번호 표시. 지도 그림은 OpenStreetMap.
2. **가까운 CCTV 목록**: 국가교통정보센터(ITS) 오픈API `cctvInfo`로 학교 둘레 3→5→10→20km를 차례로 찾아요(자동). 누르면 위쪽에서 영상이 재생돼요(hls.js).
3. **공식 사이트 바로가기**: 서울 TOPIS, 도시교통정보센터(UTIC), 국가교통정보센터, 카카오맵, 네이버 지도.
   ITS는 고속도로·국도 위주라서 학교 바로 앞 시내 도로 CCTV는 TOPIS·UTIC 지도에서 더 많이 보여요.

방범용·개인 CCTV는 공개 대상이 아니라서 연결하지 않아요.

## 인증키 (비용 0원)

- 국가교통정보센터 공개 자료(https://www.its.go.kr/opendata/)에서 무료로 받아요.
- **저장소에 키를 넣지 않아요.** 두 가지 방법 중 하나를 써요.
  - 이 기기에 넣기: 페이지의 「⚙️ 영상 연결 설정」에 붙여 넣으면 그 기기 `localStorage`에만 저장돼요.
  - Apps Script 중계: `proxy/Code.gs`를 Apps Script 웹 앱으로 배포하고, 키는 「스크립트 속성」 `ITS_KEY`에 넣어요. 나온 `/exec` 주소를 설정에 붙여 넣어요. 중계는 `endpoint=cctvInfo|eventInfo|trafficInfo` 세 가지만 넘겨줘요. 여러 기기에서 키 하나로 쓸 때 좋아요(선택).
- 같은 질문은 10분 동안 기억(캐시)해서 호출 수를 줄여요.

## 쓴 라이브러리

- `vendor/leaflet.js` 1.9.4 (BSD-2, `LICENSE-leaflet.txt`)
- `vendor/hls.light.min.js` 1.7.5 (Apache-2.0, `LICENSE-hls.txt`)

## 시험

`node cctv/test/cctv.pw.mjs` (Playwright 필요) — 가짜 ITS·길찾기·주소 찾기 응답과 가짜 위치로 세 가지 보기·정렬·오류 안내를 확인해요(진짜 서버에는 연결하지 않아요).
