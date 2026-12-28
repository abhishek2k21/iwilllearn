#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8084}"

for i in $(seq 1 30); do
  if curl -fsS "$BASE_URL/actuator/health" | grep -q '"status":"UP"'; then
    break
  fi
  sleep 1
done

summary="$(BASE_URL="$BASE_URL" ./load.sh)"
echo "$summary"

db_hits="$(echo "$summary" | sed -n 's/.*dbHits=\([0-9]*\).*/\1/p')"
if [ -n "$db_hits" ] && [ "$db_hits" -le 3 ]; then
  echo "PASS: $db_hits DB hit(s) for 30 concurrent cold-cache requests (stampede prevented)"
  exit 0
else
  echo "FAIL: ${db_hits:-unknown} DB hits for 30 concurrent cold-cache requests (expected <= 3, stampede present)"
  exit 1
fi
