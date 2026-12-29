#!/usr/bin/env bash
# .github/workflows/store.yml 이 불러요. 창고(now + next 한 묶음) 또는 학교 집들을 클라우드플레어 Pages 에 올려요.
set -euo pipefail
API=https://api.cloudflare.com/client/v4
[ -n "${CLOUDFLARE_API_TOKEN:-}" ] || { echo "::error::비밀값 CF 가 없어요."; exit 1; }
cf() { curl -sS --retry 3 -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H 'Content-Type: application/json' "$@"; }
TOKEN_OK=$(cf "$API/user/tokens/verify")
[ "$(jq -r '.result.status // empty' <<<"$TOKEN_OK")" = active ] || { echo "::error::열쇠가 맞지 않아요. 새로 만들어 CF 에 다시 넣어 주세요. $(jq -c .errors <<<"$TOKEN_OK")"; exit 1; }
if [ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then # 계정 번호는 이 열쇠로 볼 수 있는 계정이 하나일 때만 저절로 찾아요
  for q in 'accounts|.result[]?.id' 'memberships|.result[]?.account.id'; do
    R=$(cf "$API/${q%%|*}")
    IDS=$(jq -r "${q#*|}" <<<"$R" | sort -u)
    [ "$(grep -c . <<<"$IDS")" = 1 ] && { CLOUDFLARE_ACCOUNT_ID=$IDS; break; }
    echo "${q%%|*}: $(grep -c . <<<"$IDS" || true)개 $(jq -c .errors <<<"$R")"
  done
  [ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ] || { echo "::error::열쇠는 맞지만 계정 번호를 찾지 못했어요. CLOUDFLARE_ACCOUNT_ID 를 넣어 주세요."; exit 1; }
fi
echo "::add-mask::$CLOUDFLARE_ACCOUNT_ID"
export CLOUDFLARE_ACCOUNT_ID
P="$API/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects"
WORK=$(mktemp -d)

# 프로젝트가 없으면 만들고, 그 정보를 INFO 에 담아요
project() {
  INFO=$(cf "$P/$1")
  if [ "$(jq -r .success <<<"$INFO")" != true ]; then
    [ "$(jq -r '.errors[0].code' <<<"$INFO")" = 8000007 ] || { echo "::error::$1 확인 실패: $(jq -c .errors <<<"$INFO")"; exit 1; } # 8000007 = 없는 프로젝트
    INFO=$(cf -X POST "$P" -d "{\"name\":\"$1\",\"production_branch\":\"main\"}")
    [ "$(jq -r .success <<<"$INFO")" = true ] || { echo "::error::$1 만들기 실패: $(jq -c .errors <<<"$INFO")"; exit 1; }
  fi
  HOST=$(jq -r .result.subdomain <<<"$INFO")
}
npx --yes wrangler@4 --version >/dev/null 2>&1 & # 올리는 도구를 미리 받아 둬요(판을 만드는 동안)
TOOL=$!
upload() { wait "$TOOL" 2>/dev/null || true; npx --yes wrangler@4 pages deploy "$1" --project-name "$2" --branch main --commit-dirty=true; }

# 선생님 혼자 쓰는 통합 관리 화면. 창고·학교 집은 건드리지 않아요
if [ "$WHAT" = "통합 관리 집 올리기" ]; then
  node tools/lab-home/build.mjs "$WORK/lab"
  bash tools/lab-home/fresh.sh "$WORK/lab"
  project jigu-lab
  [ "$HOST" = jigu-lab.pages.dev ] || { echo "::error::주소가 jigu-lab.pages.dev 가 아니에요($HOST). hub/js/place.js 를 이 주소로 고쳐 주세요."; exit 1; }
  upload "$WORK/lab" jigu-lab
  echo "- 통합 관리: https://$HOST" >> "$GITHUB_STEP_SUMMARY"
  exit 0
fi

project "$STORE"; STORE_URL="https://$HOST"
FRESH=$(jq -r '.result.canonical_deployment == null' <<<"$INFO")

# 학교 집: 올라가 있는 것과 다를 때만 올려요. houses <all|next|now>
houses() {
  local h id rest site ring
  for h in $(node -e "import('./tools/store/schools.mjs').then(m=>console.log(m.HOUSES.map(h=>h.id+':'+h.site+':'+(m.RINGS[h.id]||'now')).join(' ')))"); do
    id=${h%%:*}; rest=${h#*:}; site=${rest%%:*}; ring=${rest#*:}
    [ "$1" = all ] || [ "$ring" = "$1" ] || continue
    project "$site"
    node tools/store/build.mjs house "$id" "$WORK/$id" --store "$STORE_URL"
    if [ "$1" != all ] && same "$WORK/$id" "https://$HOST"; then echo "$id: 학교 집은 그대로예요"; else upload "$WORK/$id" "$site"; fi
    echo "- $id: https://$HOST" >> "$GITHUB_STEP_SUMMARY"
  done
}
same() { # 만든 폴더의 파일이 올라가 있는 것과 모두 같은지(_ 로 시작하는 파일은 주소로 볼 수 없어서 빼요. _worker.js 가 바뀌면 첫 화면도 바뀌어요)
  local f u
  while read -r f; do
    u=${f#"$1"/}; u=${u%index.html}
    curl -fsS --retry 2 --max-time 20 "$2/$u" 2>/dev/null | cmp -s - "$f" || return 1
  done < <(find "$1" -type f ! -name '_*')
}
if [ "$WHAT" = "학교 집 올리기" ]; then houses all; exit 0; fi

# 지금 창고에 어떤 판이 있는지는 창고의 version.json 이 알려 줘요. 못 읽으면 멈춰요(모르는 채로 덮어쓰지 않아요).
if [ "$FRESH" = true ]; then
  [ "$WHAT" = "시범에 보내기" ] || { echo "::error::창고가 비어 있어요. 먼저 시범에 보내 주세요."; exit 1; }
  NOW=$GITHUB_SHA; NEXT=$GITHUB_SHA; PREV=$GITHUB_SHA
else
  V=$(curl -fsS --retry 5 --retry-all-errors "$STORE_URL/version.json?$GITHUB_RUN_ID")
  NOW=$(jq -er .now <<<"$V"); NEXT=$(jq -er .next <<<"$V"); PREV=$(jq -er .prev <<<"$V")
  if [ "$WHAT" = "시범에 저절로 보내기" ]; then # 합치기 전에 미리 보라고 올려 둔 판은 덮지 않아요. 그 작업이 합쳐지면 그때 저절로 맞춰져요
    HOW=$(gh api "repos/$GITHUB_REPOSITORY/compare/$GITHUB_SHA...$NEXT" --jq .status)
    case "$HOW" in
      behind) WHAT="시범에 보내기" ;;
      *) echo "::notice::시범학교에 아직 안 합친 판(${NEXT:0:7}, $HOW)이 있거나 이미 같아서 그대로 뒀어요."; echo "- 시범학교는 그대로(${NEXT:0:7}, $HOW)" >> "$GITHUB_STEP_SUMMARY"; exit 0 ;;
    esac
  fi
  case "$WHAT" in
    "시범에 보내기") NEXT=$GITHUB_SHA ;;
    "모두에게 보내기") [ "$NOW" = "$NEXT" ] && { echo "::error::시범과 모두 쓰는 판이 이미 같아요."; exit 1; }; PREV=$NOW; NOW=$NEXT ;;
    "모두를 이전 판으로 되돌리기") [ "$NOW" = "$PREV" ] && { echo "::error::되돌릴 이전 판이 없어요."; exit 1; }; NOW=$PREV ;;
    *) echo "::error::모르는 일이에요: $WHAT"; exit 1 ;;
  esac
fi
make() { # 커밋 → 창고 한 판
  [[ "$1" =~ ^[0-9a-f]{40}$ ]] || { echo "::error::커밋 번호가 이상해요."; exit 1; }
  [ -d "$WORK/src-$1" ] || { git fetch -q --depth 1 origin "$1"; git worktree add -q --detach "$WORK/src-$1" "$1"; }
  node "$WORK/src-$1/tools/store/build.mjs" program "$WORK/site/$2" --label "${1:0:7}"
}
make "$NOW" now
make "$NEXT" next
node tools/store/build.mjs front "$WORK/site" --now "$NOW" --next "$NEXT" --prev "$PREV"
upload "$WORK/site" "$STORE"
node tools/store/check-live.mjs "$STORE_URL" --now "$NOW" --next "$NEXT" # 올라간 주소를 진짜로 열어 봐요. 안 맞으면 빨간불
[ "$WHAT" = "시범에 보내기" ] && houses next
[ "$WHAT" = "모두에게 보내기" ] && houses now # 여러 특수학급이 같이 쓰는 집도 달라졌으면 같이 올려요
echo "- 창고: $STORE_URL · 모두 ${NOW:0:7} · 시범 ${NEXT:0:7}" >> "$GITHUB_STEP_SUMMARY"
