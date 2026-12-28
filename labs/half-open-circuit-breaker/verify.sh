#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8083}"

for i in $(seq 1 30); do
  if curl -fsS "$BASE_URL/actuator/health" | grep -q '"status":"UP"'; then
    break
  fi
  sleep 1
done

summary="$(BASE_URL="$BASE_URL" ./load.sh)"
echo "$summary"

if echo "$summary" | grep -q 'recovery_code=200' && echo "$summary" | grep -q '"state":"CLOSED"'; then
  echo "PASS: HALF_OPEN permit was released and breaker recovered to CLOSED"
  exit 0
else
  echo "FAIL: breaker stuck in HALF_OPEN with leaked permit (recovery blocked)"
  exit 1
fi
