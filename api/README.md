# API 도감 (`/api/`)

우리 앱이 쓰는 API를 모아 무료인지, 한도는 얼마인지, 어디에 어떻게 썼는지 알려 주는 화면이에요.
주소: https://viceom81.github.io/meal-tray/api/ · 한 API만 바로 열기: `/api/#neis`

## 새 API를 썼을 때 (계속 쌓는 법)
`data/apis.json` 만 고치면 화면이 저절로 바뀌어요.

1. `apis` 에 한 덩어리를 더해요. 이미 있는 API를 다른 앱에서도 쓰면 그 API의 `uses` 에 한 줄만 더해요.
2. `log` 맨 위에 날짜와 한 일을 한 줄 적고 `updated` 를 바꿔요.
3. 끝나는 날이나 요금이 바뀌는 날을 알면 `dates` 에 적어요. 지난 날짜는 화면에서 저절로 사라져요.
4. `node api/test/apis.test.mjs` 를 돌려요.

| 칸 | 적는 것 |
|---|---|
| `cost` | `free` 무료 · `limit` 무료인데 한도 있음 · `asis` 돈 안 내고 쓰지만 요금 문구를 못 찾음 · `paid` 돈이 듦 |
| `key` | `none` 필요 없음 · `optional` 없어도 됨 · `need` 필요 |
| `status` | 준비만 해 두고 안 쓰면 `ready` (쓰는 중이면 칸을 지워요) |
| `checked` | 공식 안내(`docs`)를 직접 확인한 날. 확인 못 한 것은 글에 「확인하지 못했어요」라고 적어요 |
| `hosts` | 코드가 부르는 바깥 주소. 시험이 이 칸을 봐요 |
| `icon` | `img/` 그림 이름 (viceom81/jm-gallery `covers/emoji` 에서 가져와요. fluent-emoji, MIT) |

**적지 않는 것**: 열쇠 값, 구글 시트 주소, 서버(`/exec`) 주소, 사람 이름, 연락처. 누구나 볼 수 있는 화면이에요.

## 빠뜨리지 않게 지키는 시험
`api/test/apis.test.mjs` 가 이 저장소 코드에서 바깥 주소를 모두 찾아요. 도감에도 없고 `test/links.json`(눌러서 여는 링크 목록)에도 없는 주소가 있으면 빨간불이 나요. GitHub 「자동 시험」이 PR마다 돌려요.
다른 저장소(업무 홈, 뭐 마실래?, 하모니 연주 등)는 이 시험이 보지 못해요. 거기서 새 API를 쓰면 손으로 더해요.
