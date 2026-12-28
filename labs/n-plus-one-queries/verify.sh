#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8082}"

for i in $(seq 1 30); do
  if curl -fsS "$BASE_URL/actuator/health" | grep -q '"status":"UP"'; then
    break
  fi
  sleep 1
done

summary="$(BASE_URL="$BASE_URL" ./load.sh)"
echo "$summary"

queries="$(echo "$summary" | sed -n 's/.*sqlQueries=\([0-9]*\).*/\1/p')"
if [ -n "$queries" ] && [ "$queries" -le 2 ]; then
  echo "PASS: /orders executed $queries SQL query(ies) (N+1 eliminated)"
  exit 0
else
  echo "FAIL: /orders executed ${queries:-unknown} SQL queries (expected <= 2, N+1 present)"
  exit 1
fi
