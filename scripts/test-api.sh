#!/bin/bash
# FluxSlate API smoke test
# Requires: FluxSlate running with the embedded REST API enabled
# (FLUXSLATE_API=1 at launch, or started on demand via the api_start IPC command).
# The API listens on 127.0.0.1:18425 and gates every route except /, /api and
# /api/health behind a runtime-generated X-Api-Token header.
#
# Token: generated per session inside the app (get_api_token IPC command) and
# never written to disk. To run the authenticated check, obtain the token from
# a running session and pass it via the environment:
#   FLUXSLATE_API_TOKEN=<token> ./test-api.sh

BASE="http://127.0.0.1:18425"
FAIL=0

echo "=== FluxSlate API smoke test ==="

# 1. /api/state without a token must be rejected
status=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/state" 2>/dev/null)
if [ "$status" = "401" ]; then
  echo "PASS: GET /api/state without token -> 401"
else
  echo "FAIL: GET /api/state without token -> $status (expected 401; is the app running with the API enabled?)"
  FAIL=$((FAIL+1))
fi

# 2. /api/state with a valid token must succeed (skipped when no token provided)
if [ -n "$FLUXSLATE_API_TOKEN" ]; then
  status=$(curl -s -o /dev/null -w "%{http_code}" -H "X-Api-Token: $FLUXSLATE_API_TOKEN" "$BASE/api/state" 2>/dev/null)
  if [ "$status" = "200" ]; then
    echo "PASS: GET /api/state with token -> 200"
  else
    echo "FAIL: GET /api/state with token -> $status (expected 200)"
    FAIL=$((FAIL+1))
  fi
else
  echo "SKIP: authenticated check (set FLUXSLATE_API_TOKEN to enable)"
fi

echo ""
[ "$FAIL" -eq 0 ] && echo "ALL TESTS PASS" || echo "$FAIL TEST(S) FAILED"
exit $FAIL
