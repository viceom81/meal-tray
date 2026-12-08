# 정문 PBS 게시판 (긍정적행동지원 카드뉴스)

정문 화면(상황판) 입구 기둥 벽에 **벽걸이 세로 디지털 모니터**(검은 베젤·나사·그림자, 밤에는 화면 빛이 살짝 번짐)가 걸려 있어요. 위 큰 칸에 카드뉴스 쪽이 5초마다 부드럽게 돌아가고(1→4쪽 순환, 창이 열려 있거나 화면이 숨으면 쉼), 가운데 「정문 PBS · 12월」 이름표와 **이달의 학교규칙 한 줄**(manifest `rule`), 아래 쪽 점과 「눌러서 보기」 칩이 있어요. **누르면 바로 큰 창**에서 쪽 그림을 넘겨 봐요.
정문 프로필에만 켜져 있어요(배봉초 등 다른 학교에는 나타나지 않아요).

## 한눈에

| 무엇 | 어디 |
|---|---|
| 화면 코드 | `weather/js/pbs-board.js` · `weather/css/pbs-board.css` (`index.html` 에서 불러요) |
| 켜는 곳 | `weather/schools/jeongmun.js` 와 `jeongmun.json` 의 `pbsBoard` (두 파일은 항상 같게). 배봉 프로필에는 키 없음 |
| 이번 달 자료 | `weather/pbs/manifest.json` 한 곳 → 달 폴더 `weather/pbs/<YYYY-MM>/` (`p1~pN.webp` 큰 쪽 · `t1~tN.webp` 벽 모니터용 작은 쪽 · `pbs.pdf`) |
| 새 달 만들기 | `weather/tools/pbs-build.py` |
| 시험 | `node weather/test/pbs/pbs.test.mjs` (자료·연결) · `python3 weather/test/pbs/pbs.pw.py` (화면: 썸네일·창·넘기기·PDF 링크·닫기·다른 학교 없음·폰/폴드) |

## 누르면 어떻게 보이나

1. 모니터를 **한 번** 누르면 바로 큰 창이 열리고 1쪽이 크게 보여요. 창 열기·닫기·✕·바깥 누르기는 다른 창과 같은 규칙(`JMBoard`)이고, 사용 기록(`UsageLog`)이 자동으로 남아요(`pbs_open`·`pbs_board`·`pbs_pdf_open`·`pbs_pdf_save`).
2. 쪽 넘기기: 양옆의 큰 **이전/다음** 단추 · 쪽 번호(1·2·3·4) · 그림을 옆으로 밀기(스와이프) · 방향키. 마지막 쪽의 「다음」은 「처음」으로 바뀌어요.
3. **PDF 원본 열기**(새 탭) · **PDF 받기**(내려받기) 단추가 늘 같이 있어요.
4. PDF 를 창 안에 끼우지(iframe) 않아요 — 안드로이드 크롬·전자칠판에서 안 뜰 수 있어서, 쪽 그림(webp)이 기본이고 PDF 는 링크예요. 쪽 그림이 안 떠도(인터넷 불안) 안내 글과 PDF 단추는 그대로 보여요.
5. 첫 화면이 느려지지 않게: 화면이 다 뜬 뒤 한가할 때 `manifest.json`(작은 글)과 작은 쪽 그림 t1~tN(쪽당 약 10KB)만 받아요. 쪽 그림은 창을 열 때 1쪽, 그 뒤 다음 쪽 하나만 미리 받아요. PDF 는 단추를 눌러야 받아요.

## 다음 달에 바꾸는 법

저장소 맨 위 폴더에서(필요한 것: `pdftoppm`(poppler) + Python Pillow):

```bash
# 1) 새 달 PDF 를 쪽 그림·썸네일·원본·manifest 로 한 번에
python3 weather/tools/pbs-build.py "1월_긍정적행동지원_카드뉴스.pdf" \
  --month 2027-01 --title "1월 긍정적행동지원 카드뉴스" --rule "이달의 학교규칙 한 줄" \
  --alts "표지,규칙 가르치기,1월 학교규칙,이렇게 규칙을 지켜요" \
  --pdf-name "1월_긍정적행동지원_카드뉴스.pdf" --prune

# 2) 캐시 번호 올리기(전 학급 화면이 새 자료를 받게)
cd weather && node tools/bump-version.mjs && node tools/bump-version.mjs --check

# 3) 시험 → 확인 → 올리기
node test/pbs/pbs.test.mjs
python3 test/pbs/pbs.pw.py        # (저장소 맨 위에서: python3 weather/test/pbs/pbs.pw.py)
git add weather/pbs weather/index.html weather/js weather/worksheet   # 번호가 바뀐 파일 포함
git commit -m "PBS 게시판 1월 자료" && git pull --rebase --autostash && git push
```

- `--month` 를 안 쓰면 파일 이름의 「N월」과 오늘 날짜로 알아내요(12월에 「1월」 파일이면 다음 해 1월).
- 쪽은 1~12쪽까지. 쪽당 150KB 이하가 되도록 품질을 자동으로 낮춰요(보통 50~70KB). `--max-kb` · `--width` 로 바꿀 수 있어요.
- `--rule` 은 모니터 가운데 보이는 이달의 학교규칙 한 줄(짧게, 3줄 안). 생략하면 제목이 나와요.
- `--alts` 는 쪽마다 그림 설명(스크린 리더용 · 쪽 번호 단추 이름). 생략해도 돼요.
- `--prune` 은 이전 달 폴더를 지워요(용량 절약, 지난 PDF 는 git 기록에 남아요). 지난 달을 남기려면 빼요.
- 학생 이름·얼굴 사진이 든 자료는 올리지 않아요(공개 저장소). 올리기 전에 PDF 를 한 번 훑어 주세요.
- 한 달 용량은 PDF 크기 + 약 0.3MB(큰 쪽 4장 + 작은 쪽 4장). 이번 12월분: 약 2.1MB.

## 자리 바꾸기

기둥 벽(입구 왼쪽 기둥, 「소식」 띠 아래·「에이랩」 문과 안내판 사이) = 프로필 `pbsBoard.rect` `{x:456, y:752, w:76, h:152}`(무대 1920×1080 좌표).
다른 곳을 보고 싶으면 주소 뒤에 `?pbsrect=x,y,w,h` 를 붙여 미리 봐요(저장 안 함). 정하면 `jeongmun.js`·`jeongmun.json` 두 곳의 `rect` 를 같게 고쳐요.

## Step1 영상 보기 (유튜브 영상 모음 창)

카드뉴스 4쪽 「이렇게 규칙을 지켜요」의 Step1(이야기 나눠요: 식사도구를 쓰는 까닭, 음식에 맞는 도구 찾기)에서 쓸 **초저·유치원용 유튜브 영상 모음**이에요.

- **들어가는 길**: 기둥 벽 PBS 모니터를 눌러 큰 창을 열고 → 위쪽 주황 단추 **「▶ Step1 영상 보기」**. 영상 창 위쪽 「카드뉴스」 단추로 카드뉴스로 돌아와요. (목록 파일을 못 받으면 단추만 숨고 카드뉴스는 그대로예요.)
- **영상 창**(JMBoard 창 이름 `pbsvideo`, 기존 「양치·청결 영상」 창과 같은 카드 모양): 쉬운 앞 4개가 **큰 카드**(큼직한 제목·분류 칩·재생 단추), **「더 보기」**를 누르면 나머지가 나와요. 카드를 누르면 같은 창 안에서 `youtube-nocookie.com` 임베드(`?rel=0&modestbranding=1&playsinline=1`, 누르는 순간 재생)로 나오고, 아래에 「목록으로」 · 「다음 영상」 · 「YouTube 에서 보기」(새 탭, noopener)가 있어요. 임베드가 막힌 기기는 안내 글을 보고 「YouTube 에서 보기」를 눌러요.
- **자동재생 없음**: 창이 열릴 때는 영상이 없고(iframe 도 없음), 카드를 눌러야 시작해요. 창을 닫거나 목록으로 돌아가면 영상이 꺼져요(소리가 남지 않게).
- **소리 안내**: 창이 열리면(음성 안내가 켜져 있을 때) 「Step1 영상이에요. 보고 싶은 영상을 눌러 봐요.」, 카드 누를 때 딩동, 재생 중에는 상황판 배경 소리·음성을 잠시 꺼요(`JMBoard.duck`).
- **저작권**: 영상 파일·썸네일을 저장소에 복사하지 않아요. 유튜브 링크·임베드만, 썸네일은 `i.ytimg.com` 그림을 지연 로딩(안 오면 제목 글자 카드). 제목·채널 표기는 그대로 두고 창에 「출처: YouTube」를 보여요.
- **교사용**(`teacher: true`): 학생 화면에는 없고, **관리자 모드 기기**에서만 「선생님 자료」 접힘 칸(닫힌 채)에 나와요.
- **사용 기록**: `pbs_step1_video`(단추) · `pbs_video`(창) · `pbs_video_play` · `pbs_video_more` · `pbs_video_yt` · `pbs_video_back` (영상 주소·제목은 기록 안 함).
- 정문 프로필(`pbsBoard`)이 있는 학교에서만 켜져요. 배봉 등 다른 학교는 PBS 게시판이 없으니 영상 창도 없어요. 첫 화면에서는 `videos.json`·유튜브·썸네일을 받지 않고(PBS 큰 창을 열 때 작은 json 한 번), `index.html` 에 새 연결도 없어요.

## Step1~4 단추 (큰 창 머리 아래 한 줄)

PBS 큰 창 맨 위(제목·부제 아래)에 **Step1·2·3·4 단추 네 개**가 한 줄로 나란히 있어요(창 안 픽셀 높이 76px, 글자는 「Step 번호」+짧은 이름 두 줄이라 1280 폭·폰 세로에서도 안 잘려요). 카드뉴스 4쪽 「이렇게 규칙을 지켜요」의 Step1~4 와 같은 색(분홍·초록·파랑·노랑)이에요. 4쪽 한 장에 Step1~4 가 다 들어 있어서 **쪽 번호에 따라 단추를 강조하지는 않아요**(쪽 1~4 ↔ Step1~4 가 카드 구조와 맞지 않아서).

| 단추 | 카드 원문 | 연결 | 열리는 방식 |
|---|---|---|---|
| Step1 영상 보기 | 이야기 나눠요 | 유튜브 영상 모음 창(위 「Step1 영상 보기」) | 같은 큰 창 → 영상 창, 「카드뉴스」로 돌아옴 |
| Step2 미리 생각해요 | 생각해봐요 | `pbs/think/?from=pbs` (새로 만듦: 먹을 도구를 먼저 생각하고 고르기, 쉬움·보통·어려움) | 새 탭, 맨 위 「← 상황판으로」 |
| Step3 숟가락·젓가락 | 실천해요(요청에 따라 Step3) | `pbs/utensil/?from=pbs` (쉬움·보통·어려움) | 새 탭, 맨 위 「← 상황판으로」 |
| Step4 집에서도 | 집에서도(식탁 챙기기·스스로 먹기 약속) | `pbs/home/?from=pbs` (새로 만듦: 그림 카드 4장·스티커·가정 안내 인쇄 한 쪽) | 새 탭, 맨 위 「← 상황판으로」 |

- 새 탭으로 열리는 단추를 누르면 큰 창 위에 「새 탭에서 열렸어요. 다 하면 그 탭을 닫고 여기로 돌아와요.」 한 줄이 나와요. 창 안 iframe 은 쓰지 않아요.
- **준비 중**: 목록에서 `enabled:false`, 주소가 이상하거나(https·pbs 안 상대 주소 아니면), 영상 목록을 못 받은 Step1 은 **흐린 단추**가 되고, 누르면 「준비 중이에요. 선생님이 곧 열어 줄 거예요.」 한 줄만 나와요(아무 데도 안 가요).
- **사용 기록**(익명, 단추 종류만): `pbs_step1_video` · `pbs_step2` · `pbs_step3` · `pbs_step4` · 준비 중 단추는 `pbs_stepN_prep`. 주소·영상 이름은 기록 안 해요.
- 배봉 등 다른 학교는 PBS 게시판이 없어 이 단추도 없어요. 첫 화면에서는 `steps.json` 을 받지 않고 큰 창을 열 때 한 번(작은 json)만 받아요. 못 받으면 코드 안 기본 4개를 써요.

### Step 단추 바꾸는 법

목록은 `weather/pbs/steps.json` **한 곳**이에요(코드는 안 고쳐요).

```json
{ "n": 2, "kind": "link", "name": "이건 뭐예요?", "card": "생각해봐요", "icon": "think", "url": "https://…", "enabled": true }
```

- `n` 1~4 · `name` 단추 글자(짧게, 7글자 안쪽) · `card` 카드 원문 이름(소리 안내용 이름표) · `icon` `play|think|spoon|bin|home` · `kind` `video`(Step1 영상 창) 또는 `link`
- `url`: `https://…` 또는 `pbs/` 안 상대 주소(`utensil/?from=pbs`). 앱 주소를 바꾸려면 여기만 고쳐요.
- `enabled:false` → 「준비 중」 흐린 단추. 안내 문구는 `prepText`·`backText`.
- 시험·올리기: `node weather/test/pbs/pbs.test.mjs` · `python3 weather/test/pbs/pbs.pw.py` · `cd weather && node tools/bump-version.mjs && node tools/bump-version.mjs --check`

Step3 숟가락/젓가락 나누기는 승인되어 「시안」 꼬리표를 뗐어요(`docs/pbs-step2-4-plan.md` 설명은 그대로).

## 영상 바꾸는 법

영상 목록은 `weather/pbs/videos.json` **한 곳**이에요(코드는 안 고쳐요).

```json
{ "months": { "2026-12": { "step1": { "title": "Step1 이야기 나눠요", "easy": 4, "videos": [
  { "id": "mKHSrbiPXJo", "title": "영상 제목(유튜브 그대로)", "channel": "채널 이름(알면)", "cat": "tool", "note": "한 줄 설명(선택)" },
  { "id": "G0lgy1oMkS0", "title": "…", "cat": "teacher", "teacher": true }
] } } },
  "cats": { "tool": "도구 쓰는 법", "manner": "식사 예절", "teacher": "선생님 자료" } }
```

1. **바꾸기·더하기**: `videos` 안의 한 줄을 고쳐요. `id` 는 유튜브 주소 `watch?v=` 뒤의 **11글자**(예: `https://www.youtube.com/watch?v=rA1c3D5IS04` → `rA1c3D5IS04`). `title`·`channel` 은 유튜브에 적힌 그대로. 순서가 곧 **쉬운 순서**예요.
2. `easy` = 처음부터 큰 카드로 보일 개수(기본 4). 나머지는 「더 보기」 안에 들어가요. 학생용은 6개 이상으로 해요.
3. `cat`: `tool`(도구 쓰는 법) · `manner`(식사 예절) · `teacher`(선생님 자료). 분류 이름은 `cats` 에서 바꿔요.
4. **교사용**은 `"teacher": true`(학생 화면에는 안 나와요).
5. **새 달**: `months` 에 `"2027-01": { "step1": { … } }` 를 더해요(PBS `manifest.json` 의 `month` 와 같은 키). 이번 달 키가 없으면 가장 가까운 지난 달 목록을 써요.
6. **올리기 전 점검**: 유튜브에서 영상이 열리는지, **퍼가기(임베드) 허용**인지 한 번 눌러 봐요(막힌 영상은 창에서 안내 글 + 「YouTube 에서 보기」로만 보여요). 어린이 영상이라도 광고·추천 영상이 붙을 수 있으니 수업 전에 한 번 훑어봐요.
7. 시험·캐시·올리기(저장소 맨 위에서):

```bash
node weather/test/pbs/pbs-video.test.mjs      # 목록 구조(id 11자·중복·분류·교사용·6개 이상)
cd weather && node tools/bump-version.mjs && node tools/bump-version.mjs --check   # 캐시 번호(목록 json 이 새로 받아지게)
git add weather/pbs/videos.json weather/index.html weather/js weather/worksheet   # 번호가 바뀐 파일 포함
git commit -m "PBS Step1 영상 목록 바꿈" && git pull --rebase --autostash && git push
```

우리가 직접 만든 Step1 짧은 영상(mp4)을 넣는 규칙과 Flow·제미나이 요청서는 `docs/pbs-step1-flow-prompts.md` 를 보세요.


## 급식판(오늘의 급식판 차리기)과 이어지는 길 (Step3, 기본 꺼짐)

켜짐/꺼짐은 **`tray/data/pbs-link.json` 한 곳**(`enabled`·`menuMark`, 둘 다 기본 false — Step3 시안 승인 전). 켜려면 true 로 바꿔 올려요(캐시 번호는 `node weather/tools/bump-version.mjs`로).
- `enabled:true`: 급식판 차리기 위쪽 「식사도구 활동」 단추 → `weather/pbs/utensil/?from=tray&date=…&level=…`, 이 PBS 큰 창 위쪽 「오늘의 식판」 단추 → 상황판 안 급식판 창. 큰 창을 열 때만 json 을 받아요(첫 화면 요청 0).
- `menuMark:true`: 급식판 「오늘의 메뉴」 칸마다 작은 식사도구 표시(도구 판정은 `pbs/utensil/utensil.json` 을 같이 써요).
- 한 기기 미리 보기: 상황판·급식판 주소 뒤 `?pbslink=on`, 급식판 `?utensilmark=on`(정문만). 자세한 것은 `tray/README.md`. 사용 기록 `pbs_tray`.
