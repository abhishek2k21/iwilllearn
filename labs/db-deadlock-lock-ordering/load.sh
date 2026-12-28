#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8086}"

out=$(curl -s -w "\n%{http_code} %{time_total}" -X POST "$BASE_URL/transfer" || echo -e "{}\n000 0")
meta=$(echo "$out" | tail -n1)
body=$(echo "$out" | sed '$d')
read -r code secs <<< "$meta"
ms=$(awk -v s="$secs" 'BEGIN { printf "%d", s * 1000 }')

deadlocks=$(echo "$body" | sed -n 's/.*"deadlocks":\([0-9]*\).*/\1/p')
completed=$(echo "$body" | sed -n 's/.*"completed":\([0-9]*\).*/\1/p')
echo "load_summary http=$code ms=$ms deadlocks=${deadlocks:-unknown} completed=${completed:-unknown} body=$body"
