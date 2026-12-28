#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8082}"
REQUESTS="${REQUESTS:-5}"

total_ms=0
last_body=""
ok=0
fail=0

for i in $(seq 1 "$REQUESTS"); do
  out=$(curl -s -w "\n%{http_code} %{time_total}" "$BASE_URL/orders" || echo -e "{}\n000 0")
  meta=$(echo "$out" | tail -n1)
  body=$(echo "$out" | sed '$d')
  read -r code secs <<< "$meta"
  ms=$(awk -v s="$secs" 'BEGIN { printf "%d", s * 1000 }')
  total_ms=$((total_ms + ms))
  last_body="$body"
  if [ "$code" = "200" ]; then
    ok=$((ok + 1))
  else
    fail=$((fail + 1))
  fi
done

avg_ms=$((total_ms / REQUESTS))
sql_queries=$(echo "$last_body" | sed -n 's/.*"sqlQueries":\([0-9]*\).*/\1/p')
echo "load_summary requests=$REQUESTS ok=$ok fail=$fail avg_ms=$avg_ms sqlQueries=${sql_queries:-unknown}"
