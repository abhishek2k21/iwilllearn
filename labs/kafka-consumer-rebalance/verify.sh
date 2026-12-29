#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8088}"

for i in $(seq 1 30); do
  if curl -fsS "$BASE_URL/actuator/health" 2>/dev/null | grep -q '"status":"UP"'; then
    break
  fi
  sleep 1
done

summary="$(BASE_URL="$BASE_URL" ./load.sh)"
echo "$summary"

processed="$(echo "$summary" | sed -n 's/.*processed=\([0-9]*\).*/\1/p')"
rebalances="$(echo "$summary" | sed -n 's/.*rebalances=\([0-9]*\).*/\1/p')"

# PASS needs both: all 20 records processed AND no rebalance. Processed
# alone is not enough — on the broken config the consumer thread finishes
# the batch even after being expelled, so processed reaches 20 (then keeps
# growing with redelivered duplicates) while offsets never commit. The
# rebalance count is what exposes the loop. Exact counts can vary with
# timing; processed >= 20 with rebalances = 0 is the stable pass bar.
if [ -n "$processed" ] && [ "$processed" -ge 20 ] && [ "$rebalances" = "0" ]; then
  echo "PASS: processed=$processed rebalances=0 (batch fits inside max.poll.interval.ms, offsets commit)"
  exit 0
else
  echo "FAIL: processed=${processed:-unknown} rebalances=${rebalances:-unknown} (expected processed >= 20 and rebalances = 0; rebalance loop present)"
  exit 1
fi
