/* 학교 프로필: 서울정문학교 (jeongmun) — docs/multischool-api.md
 * ※ 같은 내용의 JSON 사본: schools/jeongmun.json (허브가 읽어요). 고치면 둘 다 고쳐요(test/school/school.test.mjs 가 같은지 확인).
 * ※ 공개 저장소: 학생·교사 이름, 비밀번호·PIN·관리 번호, 연락처를 적지 않아요. */
(window.JM_SCHOOLS = window.JM_SCHOOLS || {})["jeongmun"] = {
  "id": "jeongmun",
  "v": 1,
  "name": "서울정문학교",
  "short": "정문",
  "boardName": "정문학교 상황판",
  "appShort": "정문 상황판",
  "atpt": "B10",
  "code": "7010457",
  "level": "sps",
  "courses": [
    "초등",
    "중학",
    "고등",
    "전공과"
  ],
  "address": "서울특별시 관악구 난향3길 31",
  "place": "서울 관악구",
  "lat": 37.4616,
  "lon": 126.9164,
  "kma": {
    "nx": 59,
    "ny": 124
  },
  "airStation": "관악구",
  "bell": null,
  "offDays": [],
  "character": "jeongmun",
  "scene": {
    "json": "img/scene/scene.json",
    "img": {},
    "horizon": null,
    "sky": null,
    "ground": null,
    "roof": null,
    "layout": null,
    "credit": "서울정문학교 자체 제작"
  },
  "features": {
    "weather": true,
    "dust": true,
    "meal": true,
    "tray": true,
    "trayPhotoGen": true,
    "calendar": true,
    "timetable": true,
    "dayopen": true,
    "daily": true,
    "gallery": true,
    "galleryUpload": true,
    "msgbox": true,
    "remote": true,
    "stats": true,
    "visitors": true,
    "jmNews": true,
    "eventBroadcast": true,
    "suggest": true,
    "hangul": true,
    "worksheets": true,
    "mascot": true,
    "busPhrase": true,
    "devnote": true
  },
  "services": {},
  "servers": {
    "msgApiUrl": "https://script.google.com/macros/s/AKfycbxSC22PKJbDyqv4n3xfYZqNpHkl0BdagWn_2jxgjCWDrT4HYdqB-f6BnVQK8Hx191clNg/exec",
    "statsUrl": "https://script.google.com/macros/s/AKfycbyGX2qjkpP_7jkTZNvsgrskO2ZiGbsyIlCcRV_XDXzkW-X7_ETXftBxjsA5-Tf1NWKiQg/exec",
    "visitorsUrl": "https://script.google.com/macros/s/AKfycbzaZfn8Of6zSHPE3W1LcEZ9DEczKskGIY8rXHONyM4GkhYoyg6NboR9Rpu4Frrw9swT/exec",
    "controlUrl": "",
    "galleryBase": "https://viceom81.github.io/jm-gallery/",
    "galleryBackend": "https://script.google.com/macros/s/AKfycbxSC22PKJbDyqv4n3xfYZqNpHkl0BdagWn_2jxgjCWDrT4HYdqB-f6BnVQK8Hx191clNg/exec"
  },
  "storagePrefix": "",
  "manifest": "manifest.webmanifest",
  "icon": "img/icon/favicon-32.png",
  "appleIcon": "img/icon/apple-touch-icon.png",
  "classFallback": null,
  "theme": {
    "accent": "#2f6f9f",
    "boardBg": "#cfe3ee"
  },
  "openchatUrl": "https://open.kakao.com/o/sm3JMk0i",
  "pbsBoard": {"name": "정문 PBS 게시판", "manifest": "pbs/manifest.json", "rect": {"x": 456, "y": 752, "w": 76, "h": 152}},
  "msgboxSchool": "",
  "schoolYear": {"year": 2026, "term": {"name": "2학기", "from": "20260820", "to": "20270108"}, "mealUntil": "20270108"},
  "check": []
};
