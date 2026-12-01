# 코팅 카드 그림 묶음 (iconSet: 'cards')

공유 드라이브의 '과목명 코팅 카드' 그림을 쓰는 묶음 자리예요. 파일 이름은 `../<slug>.png`(새 그림)와 같아요
(예: `kor.png`, `math.png`). 여기에 없는 그림은 새 그림 → 일반 그림 순서로 저절로 바뀌어요.
바꾸는 곳: `js/config.js` 의 `timetable.iconSet` ('new' | 'cards') — 과목 이름 → slug 표는 `js/timetable-core.js` 의 `SUBJECTS`.
