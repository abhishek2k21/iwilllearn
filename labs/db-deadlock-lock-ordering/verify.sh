#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8086}"

for i in $(seq 1 30); do
  if curl -fsS "$BASE_URL/actuator/health" 2>/dev/null | grep -q '"status":"UP"'; then
    break
  fi
  sleep 1
done

summary="$(BASE_URL="$BASE_URL" ./load.sh)"
echo "$summary"

deadlocks="$(echo "$summary" | sed -n 's/.*deadlocks=\([0-9]*\).*/\1/p')"
completed="$(echo "$summary" | sed -n 's/.*completed=\([0-9]*\).*/\1/p')"
if [ "$deadlocks" = "0" ] && [ "$completed" = "2" ]; then
  echo "PASS: both transfers completed, no deadlock (deadlocks=0 completed=2)"
  exit 0
else
  echo "FAIL: deadlocks=${deadlocks:-unknown} completed=${completed:-unknown} (expected deadlocks=0 completed=2)"
  exit 1
fi
