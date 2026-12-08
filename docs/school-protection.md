# 학교별 보호 원칙

- 작성: 2026-12-08
- 목적: 정문·배봉초·앞으로 늘어날 모든 학교가 **각자 보호받고, 서로 절대 섞이지 않게** 하는 약속과 자동 검사.
- 짝 문서: 화면·저장소가 섞이지 않는 구조는 `docs/school-isolation.md`, 학교를 더하는 방법은 `docs/multischool-api.md`.
- 자동 검사: `node tools/school-guard/guard.mjs --school all`

## 1. 한눈에 보기 (선생님용)

학교는 **각자 자기 집**이 있어요. 이름표(이름·id), 서랍(저장 공간), 우체통(서버), 사진첩(자료 폴더)이 따로예요. 옆집 물건이 우리 집에 들어오면 안 되고, 우리 집 물건이 옆집에 가도 안 돼요.

지금 쓰는 학교(정문)는 **허락 없이 바뀌지 않아요.** 새 기능은 먼저 시험 학교에서 해 보고, 괜찮을 때만 조금씩 넓혀요.

## 2. 여덟 가지 원칙

### 원칙 1. 학교마다 자기 것을 가진다
학교는 자기 **이름·id·저장 접두어(서랍 이름표)·서버·자료 폴더**를 가져요. 다른 학교와 같이 쓰지 않아요.
같은 서버를 같이 쓸 수밖에 없다면(예: 메시지함 서버), 요청마다 「어느 학교인지」를 꼭 적어 보내고, **서버는 학교가 적히지 않은 요청을 받지 않아요.**

### 원칙 2. 한 학교의 파일에 다른 학교 것이 들어가지 않는다
정문 파일에 배봉초 이름·그림·주소·서버·NEIS 코드가 있으면 안 되고, 배봉초 파일에 정문 것이 있어도 안 돼요. 캐릭터(정이·무니)도 정문 것이에요.

### 원칙 3. 길을 잃으면 다른 학교로 열지 않고 안내만 한다 (닫힌 실패)
학교를 못 찾거나 학교 프로필이 깨졌을 때, 슬쩍 다른 학교(특히 정문)로 열지 않아요. 「학교를 찾을 수 없어요」 안내만 보여 줘요.
※ **현재 상태(2026-12-08 이후)**: 주소에 `?school=` 가 **적혀 있는데 모르는 학교**(오타 등)이면 정문으로 열지 않고 「이 주소의 학교를 찾을 수 없어요. 주소를 확인해 주세요.」 안내만 보여 줘요(학교 이름·캐릭터·정문 정보 없음). `?school=` 가 **없을 때** 정문이 열리는 것은 약속한 동작이라 그대로예요. 값이 빈 `?school=` 는 「지정 없음」으로 봐요. 검사 도구(G1)는 안내 처리 코드가 있는지 정적으로 확인해요. **아직 못 막는 것**: 학교 프로필 파일 자체가 깨져서 못 불러올 때(정문 프로필 파일이 없으면 내장 기본 정문 값으로 열려요).

### 원칙 4. 학교끼리 데이터를 읽지도 쓰지도 않는다
한 학교가 저장한 것(설정·사진·기록)을 다른 학교가 읽거나 덮어쓰지 않아요. 브라우저 저장 공간은 학교 접두어(`jm.sch.<id>:`)가 붙은 서랍에만 쓰고, 서버 요청에는 학교 값을 붙여요.

### 원칙 5. 공용 기능은 지구별 LAB 신호가 있을 때만, 단계별로 넓힌다
여러 학교가 함께 쓰는 기능(공용 코드)을 바꿀 때는:
1. 지구별 LAB에서 신호(승인)를 보낼 때만 반영해요.
2. **시험 학교 → 일부 학교 → 전체** 순서로 넓혀요.
3. 단계마다 시험을 통과해야 하고, 문제가 생기면 **바로 되돌릴 수 있어야** 해요.

### 원칙 6. 사용 중인 학교는 승인 없이 바뀌지 않는다
정문 보호 파일(프로필, 첫 화면, 공용 학교 구분 코드, 캐릭터·학교 그림·로고, 관리자 입구 등)은 **사람이 승인한 지문(해시)** 과 비교해요. 지문이 다르면 검사가 **실패**로 알려요. 의도한 변경이면 사람이 내용을 확인한 뒤 다시 승인해요.

### 원칙 7. 새 학교는 체크리스트를 통과해야 열린다
새 학교는 아래 체크리스트(검사 도구 E 항목)를 모두 통과한 뒤에야 `schools/index.json` 목록에 올려요. 목록에 없는 학교는 열리지 않아요.

### 원칙 8. 학교마다 자기 보호 항목을 적는다
학교는 「이것만은 지켜야 한다」는 항목을 가져요. 예) 정문 = 캐릭터(정이·무니)·학교 로고·관리자 PIN 입구, 배봉초 = 명판 디자인·학사일정·시정표 등.
지금은 `tools/school-guard/rules.json` 의 `schools.<id>.protectItems` 에 적어 두었고, 목표는 각 학교 프로필의 `protectItems` 로 옮기는 거예요(정문 프로필은 보호 파일이라 승인 후에 옮겨요). 배봉초 항목은 **초안**이니 확인해 주세요.

## 3. 새 학교 체크리스트

| 번호 | 확인 | 검사 |
|---|---|---|
| 1 | `weather/schools/<id>.json`·`.js`(같은 내용) 만들기, `index.json` 에는 **마지막에** 올리기 | A1·A2 |
| 2 | 필수 항목: id(파일 이름과 같게)·이름·`storagePrefix: "jm.sch.<id>:"`·서버 항목·manifest | A3 |
| 3 | 프로필에 PIN·비밀번호·토큰·연락처를 적지 않기 | A4 |
| 4 | 다른 학교 이름·id·주소·NEIS 코드·캐릭터·서버가 내 자료에 없기 | B1 |
| 5 | id·저장 접두어·manifest id·시작 주소가 다른 학교와 겹치지 않기 | C1~C3 |
| 6 | 서버를 같이 쓰면 `msgboxSchool` 로 학교 구분, 통계·방문자 주소는 따로 | C4·E3 |
| 7 | 각 화면 `<head>` 에 `schools/<id>.js` 한 줄 | E1 |
| 8 | 학교별 manifest(`id`·`start_url` 에 `?school=<id>`) | E2 |
| 9 | 자기 보호 항목 적기 | E4 |

## 4. 검사 도구 사용법

```
node tools/school-guard/guard.mjs --school all          # 전체 학교 결과표(통과/주의/실패)
node tools/school-guard/guard.mjs --school jeongmun     # 한 학교만
node tools/school-guard/guard.mjs --json out.json       # JSON 파일로도 저장
node tools/school-guard/guard.mjs --fail-on 주의        # 주의도 빨간불로(기본: 실패만, 없음=항상 0)
node --test tools/school-guard/test/guard.test.mjs      # 도구 시험(가짜 학교로 섞임 시험)
```

- 결과는 **통과 / 주의 / 실패** 세 가지예요. 실패가 있으면 종료 코드 1(GitHub 빨간불). 주의는 「사람이 한 번 봐 주세요」예요.
- 출력에는 이름·연락처·PIN·토큰·서버 주소의 **값을 쓰지 않아요.** 어느 파일 몇 번째 줄에 어떤 종류가 있는지만 알려 줘요(개인정보 점검 `tools/privacy-audit` 와 같은 방침).
- 검사 도구는 저장소를 **읽기만** 해요. 승인 파일은 자동으로 만들거나 고치지 않아요.
- GitHub 에서는 `.github/workflows/school-guard.yml` 이 push·PR 마다 돌려요.

### 정문 승인 파일 만들기·고치기 (사람이 직접)

처음에는 `tools/school-guard/approved.json` 이 없어서 정문 검사가 **주의**(승인 기록 없음)로 나와요. 지금 정문이 정상이라고 확인했다면:

```
node tools/school-guard/guard.mjs --approve jeongmun
git add tools/school-guard/approved.json && git commit -m "정문 보호 파일 승인 기록"
```

- 이미 기록이 있으면 거부해요. 의도한 변경을 확인한 뒤에만 `--approve jeongmun --force` 로 다시 승인해요.
- **누가 승인하나**: 정문을 책임지는 사람(학교 관리자). Claude 나 자동 도구가 혼자 승인하지 않아요.
- 승인할 때는 `git diff` 로 어떤 보호 파일이 바뀌었는지 먼저 확인하세요(검사 결과의 D1 에 바뀐 파일 목록이 나와요).

---

## 부록. 기술 자료

### A. 파일
| 경로 | 역할 |
|---|---|
| `tools/school-guard/guard.mjs` | 검사 본체(node, 의존성 없음). 함수도 export(시험에서 사용) |
| `tools/school-guard/rules.json` | 학교 전용 경로, 공유 서버 허용 목록, 보호 파일 목록, 학교 캐릭터·보호 항목 |
| `tools/school-guard/approved.json` | 사람이 승인한 보호 파일 해시(처음엔 없음, `--approve` 로 생성) |
| `tools/school-guard/test/guard.test.mjs` | node:test 시험(가짜 학교 저장소) |
| `.github/workflows/school-guard.yml` | push·PR 자동 실행 |

### B. 검사 항목
- **A1~A4 프로필**: index.json 등록 / `<id>.json` 과 `<id>.js` 내용 일치(JS 는 격리된 vm 에서 실행해 비교) / 필수 항목(id, name, storagePrefix, servers.msgApiUrl, manifest; 기본 학교가 아니면 `jm.sch.<id>:` 규칙) / 비밀 이름(pin·password·secret·token) 칸의 값, 이메일·전화번호 꼴.
- **B1 섞임**: 한 학교 전용 경로(`weather/schools/<id>.*`, `weather/schools/<id>/**`, `tray/photos_<id>/**`, `tray/data/<id>/**`, `data/<id>/**`, 학교별 추가 경로)의 글 파일에서 **다른 학교**의 이름(전체 이름·상황판 이름. 일반 낱말과 겹치는 약칭 「정문」은 제외)·id·NEIS 코드·주소·캐릭터·서버 주소(Apps Script 배포 id)를 찾아요. 예외는 `rules.json` 의 `allowMentions`(학교·파일·종류·이유)로 명시해요(현재 없음).
- **C1~C4 중복·공유**: id, 저장 접두어(빈 값은 기본 학교), manifest 의 resolve 된 id+start_url, 서버 주소. 공유 서버는 `sharedServers` 허용 목록에 있어야 해요. `needsSchoolField` 종류(예: `msgApiUrl`)는 비기본 학교의 `msgboxSchool` 이 비어 있지 않고 서로 달라야 하며 화면 코드(`msgbox.js schoolProbe`·`remote-ctl.js schoolOk`)가 있어야 하고, 통과해도 **주의**로 남겨요(서버 쪽 거부는 저장소만으로 확인 못 함). `intentional` 종류(예: `galleryBase`)는 이유를 적으면 통과.
- **D1 승인 해시**: `rules.json protect.<id>` 의 glob 이 가리키는 모든 파일의 sha256(글 파일은 CRLF→LF 정규화)을 `approved.json` 과 비교. 바뀜·없어짐·새 파일은 실패. `approval: required`(정문)는 승인 기록이 없으면 주의, `optional`(배봉초)는 기록이 있을 때만 비교.
- **E1~E4 체크리스트**: 학교 프로필 script 를 불러오는 모든 HTML 이 `schools/<id>.js` 도 불러오는지 / manifest 존재, 비기본 학교는 id·start_url 에 `school=<id>` / 비기본 학교의 `msgboxSchool`, 통계·방문자·원격 서버 주소 비중복 / 보호 항목 기록.
- **G0~G1 공용**: index.json 읽기와 기본 학교, 원칙 3(닫힌 실패) 정적 확인(`school.js` 의 안내 처리 코드 유무).
- **S1~S5 서비스**: 서비스 카탈로그 모양·owner 규칙·오타·기본 꺼짐·내장 표 일치(`docs/school-services.md`).

### C. 원칙과 검사의 대응, 그리고 아직 검사가 못 하는 것
| 원칙 | 검사 | 못 하는 것 |
|---|---|---|
| 1 | A3, C1~C4, E3 | 서버가 school 없는 요청을 실제로 거부하는지(서버 코드 확인 필요) |
| 2 | B1 | 그림·PDF 같은 글이 아닌 파일 안의 내용 |
| 3 | G1 | 정적 확인만(실제 동작은 `weather/test/school/` 시험이 확인) |
| 4 | A3(접두어), E3 | 화면 코드가 실제로 접두어 보관함만 쓰는지는 `weather/test/school/` 시험이 담당 |
| 5 | (사람의 절차) | 지구별 LAB 신호·단계별 배포·되돌리기는 배포 쪽 규칙이며 이 도구는 검사하지 않아요 |
| 6 | D1 | 승인 자체는 사람이 해요 |
| 7 | A1, E1~E4 | 목록 등록 전에 막는 자동 차단(CI 가 푸시 때 실패로 알림) |
| 8 | E4 | 프로필 `protectItems` 로 옮기기(정문 승인 후) |

### D. 규칙 고치기
- 새 학교: `rules.json` 의 `schools.<id>`(characters·approval·protectItems)와 필요하면 `protect.<id>` 를 추가해요.
- 공유 서버를 새로 허용: `sharedServers` 에 종류와 **이유**를 적어요. 이유 없는 허용은 하지 않아요.
- 정문 보호 파일을 늘리거나 줄이면 승인 해시가 달라지므로 다시 승인해야 해요.
