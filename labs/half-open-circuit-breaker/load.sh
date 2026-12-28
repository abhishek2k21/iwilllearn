#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8083}"

curl -fsS -X POST "$BASE_URL/reset" > /dev/null

# Trip breaker: 2 failures -> OPEN
c1=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/call?mode=fail")
c2=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/call?mode=fail")

# Wait past OPEN_WAIT_MS (1200ms) -> next call enters HALF_OPEN and fails
sleep 1.4
probe_fail=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/call?mode=fail")

# Wait past OPEN_WAIT_MS again and send healthy recovery call
sleep 1.4
recovery_code=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/call?mode=ok")
status_json=$(curl -fsS "$BASE_URL/status")

echo "load_summary trip=$c1,$c2 probe_fail=$probe_fail recovery_code=$recovery_code status=$status_json"
