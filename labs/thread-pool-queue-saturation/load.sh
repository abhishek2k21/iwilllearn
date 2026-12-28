#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8085}"
N="${N:-40}"

body=$(curl -fsS -X POST "$BASE_URL/submit?n=$N")
stats=$(curl -fsS "$BASE_URL/stats")

submitted=$(echo "$body" | sed -n 's/.*"submitted":\([0-9]*\).*/\1/p')
rejected=$(echo "$body" | sed -n 's/.*"rejected":\([0-9]*\).*/\1/p')
queue_size=$(echo "$body" | sed -n 's/.*"queueSize":\([0-9]*\).*/\1/p')

echo "submit_response $body"
echo "stats $stats"
echo "load_summary submitted=${submitted:-unknown} rejected=${rejected:-unknown} queueSize=${queue_size:-unknown}"
