#!/bin/sh
# 개인정보 점검을 git push 직전에 자동으로 돌리는 훅을 설치해요.
#   설치:   sh tools/privacy-audit/install-hook.sh
#   제거:   sh tools/privacy-audit/install-hook.sh --uninstall
# 높음 항목이 있으면 push 가 멈춰요. (급할 때 한 번만 건너뛰기: git push --no-verify — 건너뛰었다면 꼭 보고서를 확인하세요)
# .git/hooks 는 저장소에 올라가지 않아서, 컴퓨터마다 한 번씩 이 스크립트를 실행해야 해요.
set -e
ROOT=$(git rev-parse --show-toplevel)
HOOK=$(git -C "$ROOT" rev-parse --git-path hooks)/pre-push
case "$HOOK" in /*) ;; *) HOOK="$ROOT/$HOOK" ;; esac
MARK="# privacy-audit-hook"

if [ "$1" = "--uninstall" ]; then
  if [ -f "$HOOK" ] && grep -q "$MARK" "$HOOK"; then
    rm "$HOOK"
    [ -f "$HOOK.before-privacy-audit" ] && mv "$HOOK.before-privacy-audit" "$HOOK"
    echo "훅을 지웠어요: $HOOK"
  else
    echo "지울 개인정보 점검 훅이 없어요."
  fi
  exit 0
fi

if ! command -v node >/dev/null 2>&1; then
  echo "node 가 없어서 설치만 해 두어요(push 할 때 node 가 없으면 점검을 건너뛰어요)."
fi

mkdir -p "$(dirname "$HOOK")"
if [ -f "$HOOK" ] && ! grep -q "$MARK" "$HOOK"; then
  cp "$HOOK" "$HOOK.before-privacy-audit"
  echo "기존 pre-push 훅을 $HOOK.before-privacy-audit 로 옮겨 두었어요."
fi

cat > "$HOOK" <<'HOOK_EOF'
#!/bin/sh
# privacy-audit-hook
ROOT=$(git rev-parse --show-toplevel)
if ! command -v node >/dev/null 2>&1; then
  echo "[개인정보 점검] node 가 없어 건너뛰어요."
  exit 0
fi
echo "[개인정보 점검] push 전에 검사해요…"
if ! node "$ROOT/tools/privacy-audit/audit.mjs" --school all --quiet --fail-on 높음; then
  echo ""
  echo "[개인정보 점검] 높음 항목이 있어 push 를 멈췄어요. 고친 뒤 다시 push 하세요."
  echo "  전체 보고서: node tools/privacy-audit/audit.mjs   (오탐이면 tools/privacy-audit/rules.json 허용 목록에 이유와 함께 등록)"
  exit 1
fi
# 이전에 쓰던 훅이 있었다면 이어서 실행
PREV="$(dirname "$0")/pre-push.before-privacy-audit"
if [ -x "$PREV" ]; then exec "$PREV" "$@"; fi
exit 0
HOOK_EOF
chmod +x "$HOOK"
echo "설치했어요: $HOOK"
echo "이제 git push 할 때마다 개인정보 점검이 먼저 돌고, 높음 항목이 있으면 멈춰요."
