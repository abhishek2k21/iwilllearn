#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8085}"

healthy=0
for i in $(seq 1 30); do
  if curl -fsS "$BASE_URL/actuator/health" 2>/dev/null | grep -q '"status":"UP"'; then
    healthy=1
    break
  fi
  sleep 1
done
if [ "$healthy" != "1" ]; then
  echo "FAIL: app did not become healthy at $BASE_URL/actuator/health"
  exit 1
fi

summary="$(BASE_URL="$BASE_URL" ./load.sh)"
echo "$summary"

line="$(echo "$summary" | grep '^load_summary')"
queue_size="$(echo "$line" | sed -n 's/.*queueSize=\([0-9]*\).*/\1/p')"
rejected="$(echo "$line" | sed -n 's/.*rejected=\([0-9]*\).*/\1/p')"

if [ -n "$queue_size" ] && [ -n "$rejected" ] && [ "$queue_size" -le 10 ] && [ "$rejected" -gt 0 ]; then
  echo "PASS: queueSize=$queue_size (<= 10) and rejected=$rejected (> 0, backpressure visible)"
  exit 0
else
  echo "FAIL: queueSize=${queue_size:-unknown} rejected=${rejected:-unknown} (expected queueSize <= 10 and rejected > 0; unbounded queue absorbs everything)"
  exit 1
fi
