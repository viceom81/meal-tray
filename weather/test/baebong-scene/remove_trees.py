# 배봉초 그림에서 오른쪽 현관 옆 뾰족한 상록수 두 그루(1600x1000 그림 좌표 x≈1417~1526, y≈702~838)를 지운 원본을 만들어요.
#   python3 weather/test/baebong-scene/remove_trees.py [원본 PNG] [나무 지운 PNG] [--compare 전후비교.png]
# 기본: schools/baebong/img/src/baebong_gemini_v2_emblem.png → …_notree.png (원본은 그대로 두고 새 파일로)
# 그 다음 make_plate_v2.py 에 새 PNG 와 --suffix _nt 를 주면 밤·낮·흐림·눈 판 12장이 같은 자리에서 같은 방식으로 나무 없이 다시 만들어져요.
# 방법: 나무 색(초록·짙은 올리브 윤곽)만 골라 마스크 → 벽·기둥 줄·벽판·창 둘레·턱 줄을 같은 줄 높이의 보이는 칸에서 이어 그림(그림 전체가 평평한 색이라 번짐 없음)
import os, sys
import numpy as np, cv2
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
args = [a for a in sys.argv[1:] if not a.startswith('--')]
SRC = args[0] if args else os.path.join(ROOT, 'schools/baebong/img/src/baebong_gemini_v2_emblem.png')
DST = args[1] if len(args) > 1 else os.path.join(ROOT, 'schools/baebong/img/src/baebong_gemini_v2_emblem_notree.png')
CMP = sys.argv[sys.argv.index('--compare') + 1] if '--compare' in sys.argv else None

S = np.array(Image.open(SRC).convert('RGB')).astype(np.float32)
H, W = S.shape[:2]; assert (W, H) == (1600, 1000)
R, G, B = S[..., 0], S[..., 1], S[..., 2]
lum = S @ np.array([.299, .587, .114], np.float32)
green = (G - R >= 8) | ((G >= R - 4) & (G - B >= 14) & (lum < 125))   # 잎 + 짙은 올리브 윤곽
tree = np.zeros((H, W), bool)
tree[698:802, 1418:1467] = green[698:802, 1418:1467]       # 왼쪽 나무(오른쪽 창 둘레·기둥 줄은 초록이 아님)
tree[698:808, 1478:1528] |= green[698:808, 1478:1528]      # 오른쪽 나무
tree[799:817, 1436:1449] = True                            # 왼쪽 나무 밑동(화단 풀 윗선 y≈817 위까지)
tree[800:839, 1497:1508] = True                            # 오른쪽 나무 밑동(화단 틀 윗선까지)
# 화단 풀(연한 노랑초록·꽃)은 지우지 않도록, 밑동 칸 밖 아래쪽(y>817)의 왼쪽 나무 쪽은 마스크에서 뺌
tree[817:, :1497] = False
m = cv2.dilate(tree.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))).astype(bool)
m[:, :1418] = False; m[:, 1529:] = False; m[:697] = False; m[839:] = False
m[817:, :1497] = False
m[806:, 1508:] = False                                      # 오른쪽 화단 풀·틀·모서리 줄은 건드리지 않음

A = S.copy()
def prof(x0, x1, y0=684, y1=699):      # 나무 위(보이는 칸) 세로 줄 무늬: 기둥 줄·벽판·벽(세로로 같은 모양)
    return np.median(S[y0:y1 + 1, x0:x1 + 1], axis=0)
P = np.zeros((W, 3), np.float32); P[1418:1530] = prof(1418, 1529)
EDGE = np.median(S[697:702, 1505:1510], axis=0)                 # 모서리 줄: 나무 윗끝 바로 위 줄들(노란 띠 아래)
WING = np.median(S[708:716, 1514:1520].reshape(-1, 3), axis=0)  # 오른쪽 동 크림 벽(노란 띠 밑)
CREAM = np.median(S[684:700, 1426:1441].reshape(-1, 3), axis=0)
panelref = S[:, 1470]                                       # 벽판 가운데 줄(어느 높이든 보이는 칸): 가로 이음 줄(y≈678·749) 포함
def wallval(x, y):
    if 1436 <= x <= 1452: return P[x]                                         # 기둥 줄 두 개와 그 사이
    if 1453 <= x <= 1506: return panelref[min(y, 810)] + (P[x] - P[1470])     # 벽판(왼쪽 밝은 띠 포함, 810 아래는 화단 풀이 보여 810 줄을 이어 씀)
    if 1505 <= x <= 1509: return EDGE[x - 1505]                              # 오른쪽 동 모서리 줄(어두운 세로선)
    if 1510 <= x <= 1519: return WING                                        # 오른쪽 동 크림 벽
    if x < 1436:
        if y >= 796: return S[y, 1414]                                       # 창 턱 밑 평평한 크림 벽(같은 줄)
        if x <= 1423 and y >= 778: return S[y, 1415]                         # 창 턱 줄(y≈782·790)을 같은 줄로 이어
        if x <= 1423: return S[744, x]                                       # 창 둘레 띠 이어 그림
        return CREAM
    # 1520 ~ 1528: 오른쪽 창 둘레·턱
    if 778 <= y <= 795 and x >= 1523: return S[y, 1527]
    if y < 778 and x >= 1523: return S[744, x]
    return WING
ys, xs = np.where(m)
for y, x in zip(ys, xs): A[y, x] = wallval(x, y)
# 오른쪽 나무 밑동 틈(x 1497~1509, y 806~838): 오른쪽 화단 풀은 원래 왼쪽 끝이 곧은 세로 가장자리라 그대로 두고,
#   풀 줄(y 806~833)의 틈은 벽 값(벽판·모서리 줄), 화단 틀(y≥834)은 거울로 이어 그림.
for y in range(806, 839):
    for x in range(1497, 1510):
        A[y, x] = wallval(x, y) if y <= 833 else S[y, 3019 - x]
fillzone = m.copy(); fillzone[806:839, 1497:1510] = True
m = fillzone
# 오른쪽 나무 밑동 옆 화단 풀 오른쪽 끝(x 1472~1497, y 814~833)에 원래 있던 흐린 얼룩(나무 밑동에 가려져 있었음)은,
#   왼쪽 27px 옆의 같은 풀 무늬를 옮겨 와 덮음 → 풀 끝이 얼룩 없이 둥글게 끝남
SM = np.zeros((H, W), bool); SM[814:834, 1472:1498] = True
for y in range(814, 834):
    for x in range(1472, 1498):
        t = min(1.0, (x - 1472) / 10.0)                    # 왼쪽 경계는 10px 에 걸쳐 서서히 이어 붙임
        A[y, x] = S[y, x] * (1 - t) + S[y, x - 27] * t
m = m | SM
# 가장자리 번짐 줄이기(마스크 경계 1px 부드럽게)
a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.8)[..., None]
out = np.clip(S * (1 - a) + A * a, 0, 255).astype(np.uint8)
out[~cv2.dilate(m.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)] = S[~cv2.dilate(m.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)].astype(np.uint8)
Image.fromarray(out).save(DST)
print('saved', DST, 'masked px', int(m.sum()))
if CMP:
    box = (1380, 640, 1600, 880); k = 4
    a0 = Image.fromarray(S.astype(np.uint8)).crop(box).resize(((box[2]-box[0])*k, (box[3]-box[1])*k), Image.LANCZOS)
    a1 = Image.fromarray(out).crop(box).resize(a0.size, Image.LANCZOS)
    c = Image.new('RGB', (a0.width * 2 + 10, a0.height), (255, 255, 255)); c.paste(a0, (0, 0)); c.paste(a1, (a0.width + 10, 0)); c.save(CMP)
