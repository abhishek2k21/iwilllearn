#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8087}"
REQUESTS="${REQUESTS:-10}"

# Start skewed: validator clock +45s ahead, counters zeroed.
curl -fsS -X POST "$BASE_URL/reset" > /dev/null

# Issue one fresh token (exp = real now + 30s) and reuse it for every call.
login="$(curl -fsS -X POST "$BASE_URL/login")"
token="$(echo "$login" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')"
if [ -z "$token" ]; then
  echo "load_summary requests=$REQUESTS ok=0 fail=$REQUESTS"
  echo "could not parse token from /login response: $login" >&2
  exit 1
fi

ok=0
fail=0
for i in $(seq 1 "$REQUESTS"); do
  code="$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $token" "$BASE_URL/protected")"
  if [ "$code" = "200" ]; then
    ok=$((ok + 1))
  else
    fail=$((fail + 1))
  fi
done

echo "load_summary requests=$REQUESTS ok=$ok fail=$fail"
