# PBS Step1 짧은 영상 2편 — 제미나이 · Flow(Veo) 요청서

카드뉴스 4쪽 「이렇게 규칙을 지켜요」 Step1(이야기 나눠요)에 쓸 **우리가 직접 만드는 짧은 영상 2편**이에요.
유튜브 영상 모음(외부 자료)과 별개로, 정이·무니가 나오는 정문학교 전용 영상이에요.

| 편 | 제목 | 길이 | 컷 | 하는 일 |
|---|---|---|---|---|
| 1편 | 왜 도구를 써요? | 약 24초 | 4컷(6초×4) | 손으로 먹으면 흘려요 → 숟가락은 국·밥, 젓가락은 반찬 → 정이·무니가 함께 먹어요 |
| 2편 | 뭘로 먹을까? | 약 24초 | 4컷(6초×4) | 음식 그림 → 숟가락/젓가락 고르기 예고 3문제 (정답 소리 안내 자리) |

- 말이 어려운 아이도 보도록: **글자 없는 그림 + 짧은 나레이션 + 큰 자막**. 영상 속에는 글자·로고·상표·실제 사람 얼굴이 없어요(자막은 편집 단계에서 넣어요).
- 사용자가 할 일은 **복사 → 붙여넣기 → 내려받기** 뿐이에요. 번호 순서대로만 하세요(맨 아래 「클릭 순서 한눈에」).

---

## 0. 준비물

1. **참고 이미지 4장을 먼저 제미나이(그리고 Flow)에 올려 주세요.** 저장소 안 실제 캐릭터 그림이에요(두 마리 모두 흰 토끼).
   - 정이: `weather/img/mascot/versions/v_hi_j.png` (분홍 물방울 리본, 빨간 망토, 갈색 털모자에 새싹)
   - 무니: `weather/img/mascot/versions/v_hi_m.png` (노란 꽃 장식, 파란 망토, 갈색 털모자에 새싹)
   - 둘이 함께 나온 그림(필요하면): `weather/img/mascot/mascot_idle.png`
   - 옷차림이 다른 정이·무니(참고용): `weather/img/people/person_mild.png`(정이) · `weather/img/people/person_mild_muni.png`(무니)
2. 이 글에서 **`[정이]`·`[무니]`** 라고 쓴 곳은 아래 「캐릭터 고정 문장」으로 그대로 바꿔 쓰면 돼요(이미 프롬프트 안에 넣어 두었어요).
3. 음악: **저작권 없는 음악만**(아래 4번 참고). 못 구하면 음악 없이 효과음·나레이션만 써요.

### 캐릭터 고정 문장 (모든 프롬프트에 이미 들어 있어요)

- 한국어: 「정이는 흰 토끼, 갈색 털모자에 초록 새싹, 분홍 물방울 리본, 빨간 망토. 무니는 흰 토끼, 갈색 털모자에 초록 새싹, 노란 꽃 장식, 파란 망토. 올려 준 참고 이미지와 똑같은 모습, 둥글고 귀여운 그림책 스타일.」
- 영문: `Jeongi is a white rabbit with a brown knit beanie with a green sprout, a pink polka-dot ribbon and a red cape. Muni is a white rabbit with a brown knit beanie with a green sprout, a yellow flower and a blue cape. Match the reference images exactly. Cute round storybook style, soft pastel colors.`

### 공통 영상 규칙 (Flow 프롬프트마다 마지막에 붙어 있어요)

`No text, no letters, no logos, no brand names, no real human faces, no hands or people; only the two rabbit characters. Soft pastel colors, gentle slow camera, bright kitchen/cafeteria, 16:9, 8 seconds or less.`

(손·사람은 안 나와요. 그릇은 식판·접시·국그릇·숟가락·젓가락만 나오고, 캐릭터가 직접 집어요.)

---

## 1편 「왜 도구를 써요?」 (약 24초, 4컷)

컷 구성: ① 손으로 먹다 흘려요(6초) → ② 숟가락으로 깨끗이(6초) → ③ 숟가락은 국·밥, 젓가락은 반찬(6초) → ④ 정이·무니 함께 먹어요(6초)

### 컷 1-1 · 손으로 먹으면 국을 흘려요 (6초)

**(1) 제미나이용 이미지 프롬프트(한국어)** — 참고 이미지 올린 뒤 붙여넣기
```
올려 준 참고 이미지의 정이(흰 토끼, 갈색 털모자에 초록 새싹, 분홍 물방울 리본, 빨간 망토)를 똑같이 그려 줘.
밝은 급식실 식탁. 정이가 식판 앞에서 맨손으로 국을 떠먹으려다 국물이 식탁에 흘러 난처한 표정(곤란해하는 얼굴, 땀방울 하나).
식판에는 밥, 국, 반찬 두 가지가 보이고 국물이 식탁에 조금 흘러 있어. 사람 손이나 사람 얼굴은 없고 정이만 나와.
글자·로고·상표 없음. 둥글고 귀여운 그림책 스타일, 부드러운 파스텔 색, 16:9 가로 그림.
```

**(2) Flow(Veo)용 영문 프롬프트** — 만든 이미지를 시작 프레임(Frames to Video / Image to Video)으로 올리고 붙여넣기
```
Jeongi, a white rabbit with a brown knit beanie with a green sprout, a pink polka-dot ribbon and a red cape (match the reference image exactly), sits at a bright school cafeteria table in front of a lunch tray with rice, soup and two side dishes. Jeongi scoops soup with bare paws, the soup spills a little onto the table, and Jeongi looks troubled and tilts head. Gentle slow push-in camera, soft morning light, cute round storybook style. Duration 6 seconds. No text, no letters, no logos, no brand names, no real human faces, no hands or people; only the rabbit character. Soft pastel colors, 16:9.
```

**(3) 자막·나레이션(짧게)**
- 자막: 「손으로 먹으면 국이 흘러요.」
- 나레이션: 「앗! 손으로 먹으면 국을 흘려요.」

### 컷 1-2 · 숟가락으로 먹으면 깨끗해요 (6초)

**(1) 제미나이용 이미지 프롬프트**
```
같은 급식실 식탁 장면. 올려 준 참고 이미지의 정이(분홍 물방울 리본, 빨간 망토 흰 토끼)가 이번에는 숟가락으로 국을 떠서 흘리지 않고 활짝 웃고 있어.
식판과 식탁이 깨끗하고, 숟가락 위 국물이 반짝여. 사람 손·얼굴 없음, 정이만. 글자·로고 없음.
둥글고 귀여운 그림책 스타일, 부드러운 파스텔 색, 16:9 가로 그림.
```

**(2) Flow(Veo)용 영문 프롬프트** (1-1 이미지의 마지막 프레임이 아니라 이 컷 이미지를 시작 프레임으로)
```
Jeongi, a white rabbit with a brown knit beanie with a green sprout, a pink polka-dot ribbon and a red cape (match the reference image exactly), holds a spoon and carefully lifts soup to its mouth without spilling, then smiles happily. The tray and table stay clean and tidy. Slight camera orbit from the left to the front, sparkling highlight on the spoon, cute round storybook style. Duration 6 seconds. No text, no letters, no logos, no brand names, no real human faces, no hands or people; only the rabbit character. Soft pastel colors, 16:9.
```

**(3) 자막·나레이션**
- 자막: 「숟가락으로 먹으면 깨끗해요.」
- 나레이션: 「숟가락으로 먹으면 깨끗해요!」

### 컷 1-3 · 숟가락은 국·밥, 젓가락은 반찬 (6초)

**(1) 제미나이용 이미지 프롬프트** (무니도 등장, 두 참고 이미지 모두 올려 주세요)
```
올려 준 참고 이미지의 정이(분홍 물방울 리본·빨간 망토)와 무니(노란 꽃 장식·파란 망토), 두 흰 토끼를 똑같이 그려 줘.
식판 위에 국과 밥은 숟가락, 반찬(멸치볶음, 계란말이)은 젓가락 옆에 놓인 모습. 정이는 숟가락을 들고 국그릇을 가리키고, 무니는 젓가락을 들고 반찬을 가리켜.
식판은 칸이 나뉜 학교 급식판, 사람 손·얼굴 없음. 글자·로고 없음.
둥글고 귀여운 그림책 스타일, 부드러운 파스텔 색, 16:9 가로 그림.
```

**(2) Flow(Veo)용 영문 프롬프트**
```
Two white rabbits side by side at a cafeteria table: Jeongi (brown knit beanie with a green sprout, pink polka-dot ribbon, red cape) holds a spoon and points it at the soup bowl and rice, then Muni (brown knit beanie with a green sprout, yellow flower, blue cape) holds chopsticks and points at the side dishes on the tray. Each nods happily. Gentle slow dolly-in on the tray, then a soft pan between the two characters. Cute round storybook style. Duration 6 seconds. Match the reference images exactly. No text, no letters, no logos, no brand names, no real human faces, no hands or people; only the two rabbit characters. Soft pastel colors, 16:9.
```

**(3) 자막·나레이션**
- 자막: 「숟가락은 국과 밥. 젓가락은 반찬.」
- 나레이션: 「숟가락은 국이랑 밥. 젓가락은 반찬!」

### 컷 1-4 · 정이·무니가 함께 먹어요 (6초)

**(1) 제미나이용 이미지 프롬프트**
```
올려 준 참고 이미지의 정이와 무니(두 흰 토끼, 정이는 분홍 물방울 리본·빨간 망토, 무니는 노란 꽃 장식·파란 망토)가 나란히 앉아 즐겁게 점심을 먹는 장면.
정이는 숟가락으로 밥을, 무니는 젓가락으로 반찬을 집어 먹고 둘 다 웃고 있어. 깨끗한 식판 두 개, 창밖으로 햇살.
사람 손·얼굴 없음. 글자·로고 없음. 둥글고 귀여운 그림책 스타일, 부드러운 파스텔 색, 16:9 가로 그림.
```

**(2) Flow(Veo)용 영문 프롬프트**
```
Jeongi (white rabbit, brown knit beanie with a green sprout, pink polka-dot ribbon, red cape) and Muni (white rabbit, brown knit beanie with a green sprout, yellow flower, blue cape) sit side by side eating lunch happily: Jeongi eats rice with a spoon, Muni picks a side dish with chopsticks, both smile and gently sway. Clean trays, warm sunlight through a window, slow pull-back camera ending on both smiling. Match the reference images exactly. Cute round storybook style. Duration 6 seconds. No text, no letters, no logos, no brand names, no real human faces, no hands or people; only the two rabbit characters. Soft pastel colors, 16:9.
```

**(3) 자막·나레이션**
- 자막: 「도구로 깨끗하게, 함께 먹어요.」
- 나레이션: 「도구를 바르게 쓰면 깨끗하고 맛있어요. 우리 함께 먹어요!」

### 1편 이어 붙이기 (4)

순서: 1-1 → 1-2 → 1-3 → 1-4 (컷 사이는 0.3초 부드럽게 겹치기 또는 그냥 이어 붙이기). 합계 약 24초.
- 나레이션 4줄을 컷마다 또박또박 녹음하거나(사용자 목소리) 편집기의 음성 읽기(TTS)를 써요. 컷 길이보다 짧게 끝나야 해요.
- 자막은 편집기에서 **큰 글씨(노란 글자·검은 테두리)**, 1컷에 1줄.
- 배경음악은 아래 4번 규칙을 지켜요.

---

## 2편 「뭘로 먹을까?」 (약 24초, 4컷)

컷 구성: ① 시작 인사·예고(6초) → ② 문제 1 국(6초) → ③ 문제 2 계란말이/멸치(6초) → ④ 문제 3 밥/콩자반(6초)
각 문제 컷에서 음식 그림이 나오고 정이·무니가 「숟가락? 젓가락?」 하고 고민해요. 정답은 **학생이 상황판에서 눌러 보거나 선생님이 말로 알려 주는 자리**(영상 속에는 정답을 꼭 알려 주지 않고 소리 안내 자리를 비워 둬요. 6번 「정답 소리 안내 자리」).

### 컷 2-1 · 인사·예고 (6초)

**(1) 제미나이용 이미지 프롬프트**
```
올려 준 참고 이미지의 정이(분홍 물방울 리본·빨간 망토)와 무니(노란 꽃 장식·파란 망토), 두 흰 토끼가 식탁 위에 숟가락과 젓가락 한 벌씩을 놓고 갸웃하며 서 있는 장면.
두 마리 모두 호기심 있는 표정, 머리 위에 물음표 말풍선(글자 없이 물음표 모양만). 밝은 급식실 배경, 사람 손·얼굴 없음.
둥글고 귀여운 그림책 스타일, 부드러운 파스텔 색, 16:9 가로 그림.
```

**(2) Flow(Veo)용 영문 프롬프트**
```
Jeongi (white rabbit, brown knit beanie with a green sprout, pink polka-dot ribbon, red cape) and Muni (white rabbit, brown knit beanie with a green sprout, yellow flower, blue cape) stand at a cafeteria table with one spoon and one pair of chopsticks laid out. They tilt their heads curiously, then look at the viewer and wave. Soft question-mark shaped bubbles (shapes only, no letters) float above them. Gentle slow push-in camera, bright cafeteria, cute round storybook style. Match the reference images exactly. Duration 6 seconds. No text, no letters, no logos, no brand names, no real human faces, no hands or people; only the two rabbit characters. Soft pastel colors, 16:9.
```

**(3) 자막·나레이션**
- 자막: 「뭘로 먹을까요?」
- 나레이션: 「안녕! 오늘은 뭘로 먹을까? 같이 골라 봐요.」

### 컷 2-2 · 문제 1: 국 (6초)

**(1) 제미나이용 이미지 프롬프트**
```
정이와 무니(참고 이미지 그대로)가 식탁 가운데에 놓인 김이 나는 국그릇(맑은 미역국)을 가운데 두고 숟가락과 젓가락을 번갈아 바라보며 고민하는 장면.
국그릇이 화면 가운데에 크고 선명하게 보여. 사람 손·얼굴 없음, 글자·로고 없음.
둥글고 귀여운 그림책 스타일, 부드러운 파스텔 색, 16:9 가로 그림.
```

**(2) Flow(Veo)용 영문 프롬프트**
```
Jeongi and Muni (white rabbits; Jeongi with brown knit beanie, green sprout, pink polka-dot ribbon, red cape; Muni with brown knit beanie, green sprout, yellow flower, blue cape; match the reference images exactly) look at a big steaming bowl of clear seaweed soup in the center of a cafeteria table, glancing back and forth between a spoon and chopsticks lying beside it. A gentle steam curl rises. Slow camera push-in on the soup bowl, then a hold for two seconds. Cute round storybook style. Duration 6 seconds. No text, no letters, no logos, no brand names, no real human faces, no hands or people; only the two rabbit characters. Soft pastel colors, 16:9.
```

**(3) 자막·나레이션**
- 자막: 「국은 뭘로 먹을까요?」
- 나레이션: 「국이에요. 숟가락? 젓가락?」 (정답 자리: 「숟가락!」)

### 컷 2-3 · 문제 2: 계란말이 (6초)

**(1) 제미나이용 이미지 프롬프트**
```
정이와 무니(참고 이미지 그대로)가 노란 계란말이 접시를 가운데 두고 숟가락과 젓가락을 번갈아 바라보며 고민하는 장면.
계란말이 접시가 화면 가운데에 크고 선명하게. 사람 손·얼굴 없음, 글자·로고 없음.
둥글고 귀여운 그림책 스타일, 부드러운 파스텔 색, 16:9 가로 그림.
```

**(2) Flow(Veo)용 영문 프롬프트**
```
Jeongi and Muni (white rabbits; Jeongi with brown knit beanie, green sprout, pink polka-dot ribbon, red cape; Muni with brown knit beanie, green sprout, yellow flower, blue cape; match the reference images exactly) look at a plate of sliced rolled omelet in the center of a cafeteria table, glancing back and forth between a spoon and chopsticks. Slow camera push-in on the plate, then a two-second hold. Cute round storybook style. Duration 6 seconds. No text, no letters, no logos, no brand names, no real human faces, no hands or people; only the two rabbit characters. Soft pastel colors, 16:9.
```

**(3) 자막·나레이션**
- 자막: 「계란말이는 뭘로 먹을까요?」
- 나레이션: 「계란말이예요. 숟가락? 젓가락?」 (정답 자리: 「젓가락!」)

### 컷 2-4 · 문제 3: 밥 (6초)

**(1) 제미나이용 이미지 프롬프트**
```
정이와 무니(참고 이미지 그대로)가 김이 나는 흰 쌀밥 그릇을 가운데 두고 숟가락과 젓가락을 번갈아 바라보며 고민하는 장면.
밥그릇이 화면 가운데에 크고 선명하게. 사람 손·얼굴 없음, 글자·로고 없음.
둥글고 귀여운 그림책 스타일, 부드러운 파스텔 색, 16:9 가로 그림.
```

**(2) Flow(Veo)용 영문 프롬프트**
```
Jeongi and Muni (white rabbits; Jeongi with brown knit beanie, green sprout, pink polka-dot ribbon, red cape; Muni with brown knit beanie, green sprout, yellow flower, blue cape; match the reference images exactly) look at a bowl of steaming white rice in the center of a cafeteria table, glancing back and forth between a spoon and chopsticks. At the end both give a cheerful thumbs-up pose with paws. Slow camera push-in, two-second hold. Cute round storybook style. Duration 6 seconds. No text, no letters, no logos, no brand names, no real human faces, no hands or people; only the two rabbit characters. Soft pastel colors, 16:9.
```

**(3) 자막·나레이션**
- 자막: 「밥은 뭘로 먹을까요?」
- 나레이션: 「밥이에요. 숟가락? 젓가락? 잘 골랐어요!」 (정답 자리: 「숟가락!」)

### 정답 소리 안내 자리 (6)

각 문제 컷의 **끝 2초**는 비워 두어요(정답이 나올 자리). 방법 두 가지 중 편한 것:
- 가) 영상에는 정답을 넣지 않고, 선생님이 멈춤 → 학생이 말하기 → 선생님이 「숟가락!」 하고 알려 줘요.
- 나) 편집기에서 컷 끝 2초에 정답 소리(나레이션 「숟가락!」 / 「젓가락!」 + 딩동)를 얹어요.

### 2편 이어 붙이기 (4)

순서: 2-1 → 2-2 → 2-3 → 2-4. 합계 약 24초. 컷 2-2~2-4 는 같은 모양이라 **같은 편집 틀을 복사**해서 쓰면 빨라요. 배경음악은 아래 규칙.

---

## 3. 제미나이 → Flow 사용 순서 (복사해 붙여넣기만)

**한 번 하고 나면 1편·2편이 모두 같은 방식이에요.**

1. 제미나이(웹)를 열고 **참고 이미지 올리기**: 정이 `v_hi_j.png`, 무니 `v_hi_m.png`(+`mascot_idle.png`). 
2. 「컷 1-1 (1) 제미나이용 이미지 프롬프트」를 복사해 붙여넣기 → 그림이 나오면 **다운로드**(파일 이름: `1-1.png`). 마음에 안 들면 「참고 이미지와 더 똑같이 다시」 한 줄만 쓰면 돼요.
3. 같은 대화에서 컷 1-2, 1-3, 1-4, 2-1 … 2-4 순서로 (1)을 하나씩 붙여넣고 그림 8장을 `1-1.png … 2-4.png` 로 받아요.
4. Flow(구글 Flow)를 열고 새 프로젝트를 만들어요. 영상 방식은 **「이미지로 영상 만들기(Frames to Video)」**.
5. `1-1.png` 를 시작 프레임으로 올리고 「컷 1-1 (2) Flow용 영문 프롬프트」를 붙여넣기. 길이는 **6초(안 되면 8초)**, 비율 16:9. 만들기 → 마음에 들면 **다운로드**(`1-1.mp4`).
6. 컷 1-2 … 2-4 도 같은 방법으로 8개를 받아요. (한 컷이 이상하면 그 컷만 「다시 만들기」)
7. 영상 8개를 편집기(CapCut, 무료 Clipchamp 등)에서 **1편 4개 → 이어 붙이기 → 자막·나레이션 → 내보내기 `step1-why-tool.mp4`**, **2편 4개 → `step1-which-tool.mp4`**.
8. 내보내기 설정은 아래 5번(작은 용량).

> 캐릭터가 컷마다 달라 보이면: 그림 단계(제미나이)에서 참고 이미지를 같이 올렸는지 먼저 확인하고, 안 되면 아래 「대안」으로 가요. 사람 손·얼굴·글자가 영상에 나오면 그 컷만 다시 만들어요(프롬프트 맨 끝 줄이 이미 막고 있어요).

## 3-2. Flow 에서 한 번에 안 될 때의 대안 (정지 이미지 + 천천히 움직임 + 소리)

영상 만들기(Veo)가 어렵거나 캐릭터가 계속 달라질 때는 **그림 4장 + 나레이션**으로 영상을 만들어요. 이것도 충분히 좋은 수업 자료예요.

1. 위 3번 1~3단계까지만 하면 그림이 `1-1.png … 1-4.png`(1편), `2-1.png … 2-4.png`(2편)로 준비돼요. (Flow 는 안 써도 돼요.)
2. 편집기(CapCut 등)에 그림 4장을 **컷당 6초**로 놓아요.
3. 각 그림에 **「확대/이동(켄 번스, Ken Burns)」**: 시작은 100%, 끝은 108~112%로 천천히 확대(또는 좌→우 살짝 이동). 컷 1-3 은 숟가락 쪽 → 젓가락 쪽으로 이동하면 좋아요.
4. 나레이션 4줄을 녹음하고(또는 음성 읽기), 자막을 큰 글씨로 넣어요.
5. 컷 사이에 「딩」 효과음(저작권 없는 것) 0.5초.
6. 내보내기는 5번 설정 그대로.

## 4. 배경음악 주의 (저작권)

- **저작권 없는 음악만** 써요: 직접 만든 음악, 편집기에 들어 있는 **상업 이용 가능(로열티 프리) 표시**가 있는 음악, 유튜브 오디오 라이브러리(무료 사용 표시), 공공누리 제1유형 등 **출처 표기 없이도 쓸 수 있다고 적힌 것**.
- 동요·유명 노래·유튜브 영상에서 뽑은 소리·게임 소리는 쓰지 않아요.
- 음악은 **작게**(나레이션보다 확실히 작게). 확신이 없으면 **음악 없이 효과음만**.
- 어떤 음악을 썼는지 이름·출처를 파일 옆 메모(`step1-why-tool.txt`)에 적어 둬요(저장소에 올리지 않아도 돼요).
- Veo 가 만든 영상 속 소리는 **끄고**(소리 없음으로 내보내기) 나레이션·효과음만 얹어요.

## 5. 영상 파일 규칙 (저장소에 넣을 때)

- 위치: **`weather/pbs/video/`** (없으면 만들어요).
- 파일 이름: **영문 소문자·숫자·`-` 만, 끝은 `.mp4`**. 예: `step1-why-tool.mp4`, `step1-which-tool.mp4`.
- 용량: **한 편 10MB 이하**(전 학급이 쓰는 화면이라 가벼워야 해요). 내보내기 설정: 가로 1280×720(또는 960×540), 초당 24~30프레임, 비트레이트 약 2~3Mbps(24초 ≈ 6~9MB), H.264 + AAC. 10MB 를 넘으면 해상도를 960×540 으로 낮춰요.
- 소리: 나레이션이 또렷하게, 마지막 0.5초는 조용하게.
- 영상 안에 글자(자막)는 넣어도 되지만 **상표·로고·실제 사람 얼굴·학생 모습은 넣지 않아요**(공개 저장소).
- 올리는 법(저장소 맨 위에서): 파일을 `weather/pbs/video/` 에 넣고 `weather/pbs/videos.json` 의 Step1 목록에 한 줄을 더해요(맨 앞에 두면 가장 쉬운 영상).
  ```json
  { "file": "step1-why-tool.mp4", "title": "왜 도구를 써요?", "cat": "ours", "note": "정이·무니가 알려 줘요" }
  ```
  (`id` 대신 `file` 을 써요. 영상 창에서 같은 창 안에 `video` 로 나오고, 누르기 전에는 재생하지 않아요.)
- 그 뒤 `docs/pbs-board.md` 의 「영상 바꾸는 법」 7번(시험·캐시 번호·올리기)을 따라요. 시험(`node weather/test/pbs/pbs-video.test.mjs`)이 파일 이름·10MB·`videos.json` 연결을 확인해 줘요.

## 클릭 순서 한눈에 (사용자용)

1. 제미나이 열기 → 참고 이미지 2~3장 올리기
2. 컷 1-1 … 2-4 「이미지 프롬프트」 8개를 차례로 붙여넣고 그림 8장 받기
3. Flow 열기 → 그림 1장 올리고 「Flow용 영문 프롬프트」 붙여넣기 → 영상 8개 받기 (안 되면 3-2 대안)
4. 편집기에서 1편·2편을 이어 붙이고 자막·나레이션·(무료)음악 → mp4 내보내기(10MB 이하)
5. 완성 mp4 두 개를 Claude 에게 주면 `weather/pbs/video/` 에 넣고 영상 창에 연결해 드려요.
