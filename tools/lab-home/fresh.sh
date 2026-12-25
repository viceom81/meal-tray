#!/usr/bin/env bash
# 통합 관리 새 집에 넣을 점검 자료를 지금 것으로 다시 만들어요: bash tools/lab-home/fresh.sh <새 집 폴더>   (tools/store/send.sh 가 불러요)
# 저장소(main)에는 아무것도 올리지 않아요. 한 단계가 실패하면 그 자료만 앞의 것을 쓰고 화면에 날짜가 그대로 보여요.
set -euo pipefail
D="$1/data"; LIVE=https://jigu-lab.pages.dev/data; T=$(mktemp)
[ "$(git rev-parse --is-shallow-repository)" = false ] || git fetch -q --unshallow
for f in health.json datacheck.json; do # 용량 기록과 「마지막으로 정상이던 때」를 이어 가려고, 지금 새 집에 있는 것을 먼저 받아요
  if curl -fsS --max-time 20 "$LIVE/$f" -o "$T" && jq -e '.v == 1 and .generatedAt' "$T" >/dev/null 2>&1; then cp "$T" "$D/$f"; else echo "$f: 저장소에 있던 것에서 이어 가요"; fi
done
node tools/hub-health/auto-approve.mjs --out "$D/approved.json" || echo "::warning::정문 승인값을 확인하지 못해 앞의 것을 써요"
node tools/hub-health/collect.mjs --out "$D/health.json" & A=$!
timeout 240 node tools/hub-health/datacheck.mjs --out "$D/datacheck.json" & B=$!
wait $A || echo "::warning::점검 자료를 새로 만들지 못해 앞의 것을 써요"
wait $B || echo "::warning::공공데이터 점검을 마치지 못해 앞의 것을 써요"
