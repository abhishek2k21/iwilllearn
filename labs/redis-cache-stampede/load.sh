#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8084}"
REQUESTS="${REQUESTS:-30}"

# Start cold: delete the hot key and zero the DB-hit counter.
curl -fsS -X POST "$BASE_URL/reset" > /dev/null
sleep 1

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT

# Fire all requests at once, while the cache is still empty.
for i in $(seq 1 "$REQUESTS"); do
  curl -s -o "$tmpdir/body.$i" -w "%{http_code}" "$BASE_URL/hot-key" > "$tmpdir/code.$i" &
done
wait

ok=0
fail=0
for i in $(seq 1 "$REQUESTS"); do
  if [ "$(cat "$tmpdir/code.$i")" = "200" ]; then
    ok=$((ok + 1))
  else
    fail=$((fail + 1))
  fi
done

stats="$(curl -fsS "$BASE_URL/stats")"
db_hits="$(echo "$stats" | sed -n 's/.*"dbHits":\([0-9]*\).*/\1/p')"
echo "load_summary requests=$REQUESTS ok=$ok fail=$fail dbHits=${db_hits:-unknown}"
