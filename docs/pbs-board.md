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
