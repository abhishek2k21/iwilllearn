#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8081}"
CONCURRENCY="${CONCURRENCY:-8}"
DELAY_MS="${DELAY_MS:-1800}"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

for i in $(seq 1 "$CONCURRENCY"); do
  (
    code=$(curl -s -o /dev/null -w "%{http_code} %{time_total}" "$BASE_URL/checkout?delayMs=$DELAY_MS" || echo "000 0")
    echo "$code" > "$TMP_DIR/$i"
  ) &
done
wait

ok=0
fail=0
total_ms=0
for f in "$TMP_DIR"/*; do
  read -r code secs < "$f"
  ms=$(awk -v s="$secs" 'BEGIN { printf "%d", s * 1000 }')
  total_ms=$((total_ms + ms))
  if [ "$code" = "200" ]; then
    ok=$((ok + 1))
  else
    fail=$((fail + 1))
  fi
done

avg_ms=$((total_ms / CONCURRENCY))
echo "load_summary concurrency=$CONCURRENCY ok=$ok fail=$fail avg_ms=$avg_ms"
