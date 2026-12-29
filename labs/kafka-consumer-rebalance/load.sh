#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8088}"
MESSAGES="${MESSAGES:-20}"
WAIT_SECONDS="${WAIT_SECONDS:-25}"

stat_field() {
  # $1 = stats JSON, $2 = field name; prints the number or empty
  echo "$1" | sed -n "s/.*\"$2\":\(-*[0-9]*\).*/\1/p"
}

# Zero the counters. Kafka offsets are NOT reset (see README), so the
# numbers below are deltas for this run's fresh, uniquely-id'd messages.
curl -fsS -X POST "$BASE_URL/reset" > /dev/null
sleep 1

curl -fsS -X POST "$BASE_URL/produce?n=$MESSAGES" > /dev/null

# Poll /stats for up to WAIT_SECONDS. Fixed config: 20 records in batches
# of 5 * 400ms = ~8s, no rebalance. Broken config: the first 20-record
# batch takes 8s, the member is expelled after 3s, offsets never commit,
# and the same records redeliver — processed keeps climbing past 20 with
# duplicates while distinctProcessed stays at 20 and rebalances grows.
# Stop early once a rebalance has clearly happened; otherwise wait the
# full window so a late rebalance cannot hide.
processed=0
distinct=0
rebalances=0
committed=-1
for i in $(seq 1 "$WAIT_SECONDS"); do
  sleep 1
  stats="$(curl -fsS "$BASE_URL/stats")"
  processed="$(stat_field "$stats" processed)"
  distinct="$(stat_field "$stats" distinctProcessed)"
  rebalances="$(stat_field "$stats" rebalances)"
  committed="$(stat_field "$stats" committedOffset)"
  if [ "${rebalances:-0}" -ge 1 ] && [ "${processed:-0}" -ge "$MESSAGES" ]; then
    break
  fi
done

echo "load_summary produced=$MESSAGES processed=${processed:-unknown} distinct=${distinct:-unknown} rebalances=${rebalances:-unknown} committedOffset=${committed:-unknown}"
