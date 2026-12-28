#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8081}"

for i in $(seq 1 30); do
  if curl -fsS "$BASE_URL/actuator/health" | grep -q '"status":"UP"'; then
    break
  fi
  sleep 1
done

summary="$(BASE_URL="$BASE_URL" ./load.sh)"
echo "$summary"

fail_count="$(echo "$summary" | sed -n 's/.*fail=\([0-9]*\).*/\1/p')"
if [ "${fail_count:-1}" -eq 0 ]; then
  echo "PASS: all concurrent checkouts succeeded with zero HikariCP pool timeouts"
  exit 0
else
  echo "FAIL: $fail_count concurrent checkout(s) failed due to HikariCP pool exhaustion"
  exit 1
fi
