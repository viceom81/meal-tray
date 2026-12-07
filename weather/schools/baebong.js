/* 학교 프로필: 서울배봉초등학교 (baebong) — docs/multischool-api.md
 * ※ 같은 내용의 JSON 사본: schools/baebong.json (허브가 읽어요). 고치면 둘 다 고쳐요(test/school/school.test.mjs 가 같은지 확인).
 * ※ 공개 저장소: 학생·교사 이름, 비밀번호·PIN·관리 번호, 연락처를 적지 않아요. */
(window.JM_SCHOOLS = window.JM_SCHOOLS || {})["baebong"] = {
  "id": "baebong",
  "v": 1,
  "name": "서울배봉초등학교",
  "short": "배봉초",
  "boardName": "배봉초 상황판",
  "appShort": "배봉초 상황판",
  "atpt": "B10",
  "code": "7021095",
  "level": "els",
  "courses": [
    "초등"
  ],
  "address": "서울특별시 동대문구 사가정로 193",
  "place": "서울 동대문구",
  "lat": 37.578,
  "lon": 127.0625,
  "kma": {
    "nx": null,
    "ny": null
  },
  "airStation": "동대문구",
  "bell": {
    "courseTable": {
      "전체": "high",
      "초등": "high",
      "초저": "low"
    },
    "courseLabel": {
      "전체": "",
      "초등": "",
      "초저": ""
    },
    "courseOptions": [
      {
        "v": "초등",
        "t": "4~6학년"
      },
      {
        "v": "초저",
        "t": "1~3학년"
      }
    ],
    "gradeGroup": {
      "1": "low",
      "2": "low",
      "3": "low",
      "4": "high",
      "5": "high",
      "6": "high"
    },
    "tables": {
      "low": [
        {
          "from": "08:50",
          "to": "09:00",
          "label": "등교",
          "kind": "arrive"
        },
        {
          "from": "09:00",
          "to": "09:40",
          "label": "1교시"
        },
        {
          "from": "09:50",
          "to": "10:30",
          "label": "2교시"
        },
        {
          "from": "10:40",
          "to": "11:20",
          "label": "3교시"
        },
        {
          "from": "11:20",
          "to": "12:10",
          "label": "점심시간",
          "kind": "lunch"
        },
        {
          "from": "12:10",
          "to": "12:50",
          "label": "4교시"
        },
        {
          "from": "13:00",
          "to": "13:40",
          "label": "5교시"
        },
        {
          "from": "13:50",
          "to": "14:30",
          "label": "6교시"
        }
      ],
      "high": [
        {
          "from": "08:50",
          "to": "09:00",
          "label": "등교",
          "kind": "arrive"
        },
        {
          "from": "09:00",
          "to": "09:40",
          "label": "1교시"
        },
        {
          "from": "09:50",
          "to": "10:30",
          "label": "2교시"
        },
        {
          "from": "10:40",
          "to": "11:20",
          "label": "3교시"
        },
        {
          "from": "11:30",
          "to": "12:10",
          "label": "4교시"
        },
        {
          "from": "12:10",
          "to": "13:00",
          "label": "점심시간",
          "kind": "lunch"
        },
        {
          "from": "13:00",
          "to": "13:40",
          "label": "5교시"
        },
        {
          "from": "13:50",
          "to": "14:30",
          "label": "6교시"
        }
      ]
    },
    "dayLast": {
      "low": {
        "1": 5,
        "2": 6,
        "3": 5,
        "4": 5,
        "5": 5
      },
      "high": {
        "1": 6,
        "2": 6,
        "3": 5,
        "4": 6,
        "5": 6
      }
    },
    "leave": {
      "min": 10,
      "label": "하교",
      "say": "오늘 수업이 끝났어요. 집에 갈 준비를 해요"
    },
    "special": {
      "20261224": {
        "last": 4,
        "name": "겨울방학식"
      },
      "20270202": {
        "last": 4,
        "name": "개학식"
      },
      "20270212": {
        "last": 4,
        "name": "종업식·졸업식"
      }
    },
    "source": "2026 학교교육계획서 36쪽(docs/baebong-bell.md)"
  },
  "offDays": [
    [
      "2026-12-25",
      "2027-02-01"
    ],
    [
      "2027-02-13",
      "2027-02-28"
    ]
  ],
  "character": "neutral",
  "scene": {
    "json": "schools/baebong/scene.json",
    "img": {},
    "horizon": 0.455,
    "sky": null,
    "ground": null,
    "roof": [
      [
        0,
        403
      ],
      [
        67,
        401
      ],
      [
        133,
        403
      ],
      [
        200,
        398
      ],
      [
        267,
        408
      ],
      [
        333,
        415
      ],
      [
        400,
        437
      ],
      [
        467,
        439
      ],
      [
        533,
        441
      ],
      [
        600,
        441
      ],
      [
        667,
        442
      ],
      [
        733,
        467
      ],
      [
        800,
        463
      ],
      [
        867,
        463
      ],
      [
        933,
        475
      ],
      [
        1000,
        487
      ],
      [
        1067,
        480
      ],
      [
        1133,
        479
      ],
      [
        1200,
        479
      ],
      [
        1267,
        497
      ],
      [
        1333,
        509
      ],
      [
        1400,
        513
      ],
      [
        1467,
        518
      ],
      [
        1533,
        521
      ],
      [
        1599,
        525
      ]
    ],
    "layout": {
      "led": {
        "left": 140,
        "top": 914,
        "width": 1580
      },
      "suggestBox": {
        "x": 1300,
        "y": 730
      },
      "hideGalleryDoor": true
    },
    "credit": "서울배봉초등학교 홈페이지 상단 사진 바탕(사용 허락 확인 필요)"
  },
  "features": {
    "weather": true,
    "dust": true,
    "meal": true,
    "tray": true,
    "trayPhotoGen": false,
    "calendar": true,
    "timetable": true,
    "dayopen": true,
    "daily": true,
    "gallery": true,
    "galleryUpload": false,
    "msgbox": true,
    "remote": true,
    "stats": false,
    "visitors": false,
    "jmNews": false,
    "eventBroadcast": false,
    "suggest": false,
    "hangul": true,
    "worksheets": true,
    "mascot": false,
    "busPhrase": false,
    "devnote": false
  },
  "servers": {
    "msgApiUrl": "https://script.google.com/macros/s/AKfycbxSC22PKJbDyqv4n3xfYZqNpHkl0BdagWn_2jxgjCWDrT4HYdqB-f6BnVQK8Hx191clNg/exec",
    "statsUrl": "",
    "visitorsUrl": "",
    "controlUrl": "",
    "galleryBase": "https://viceom81.github.io/jm-gallery/",
    "galleryBackend": ""
  },
  "storagePrefix": "jm.sch.baebong:",
  "manifest": "schools/baebong/manifest.webmanifest",
  "theme": {
    "accent": "#2E7D32",
    "boardBg": "#d7ead2"
  },
  "openchatUrl": "https://open.kakao.com/o/sm3JMk0i",
  "msgboxSchool": "baebong",
  "icon": "schools/baebong/icon/icon-192.png",
  "appleIcon": "schools/baebong/icon/apple-touch-icon.png",
  "classFallback": {
    "초등": {
      "1": [
        1,
        2,
        3
      ],
      "2": [
        1,
        2,
        3
      ],
      "3": [
        1,
        2,
        3
      ],
      "4": [
        1,
        2,
        3
      ],
      "5": [
        1,
        2,
        3
      ],
      "6": [
        1,
        2,
        3
      ]
    }
  },
  "specialClass": {
    "name": "",
    "note": "특수학급 이름·반은 확인 필요(나이스 반 정보에 없음) — 2단계"
  },
  "check": [
    "lat",
    "lon",
    "bell.special-class",
    "airStation",
    "specialClass"
  ]
};
