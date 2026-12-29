#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8087}"

for i in $(seq 1 30); do
  if curl -fsS "$BASE_URL/actuator/health" | grep -q '"status":"UP"'; then
    break
  fi
  sleep 1
done

summary="$(BASE_URL="$BASE_URL" ./load.sh)"
echo "$summary"

ok="$(echo "$summary" | sed -n 's/.*ok=\([0-9]*\).*/\1/p')"
if [ -n "$ok" ] && [ "$ok" -ge 9 ]; then
  echo "PASS: $ok/10 fresh-token requests accepted despite the +45s validator clock skew (leeway applied)"
  exit 0
else
  echo "FAIL: ${ok:-unknown}/10 fresh-token requests accepted (expected >= 9, zero leeway rejects valid tokens)"
  exit 1
fi
