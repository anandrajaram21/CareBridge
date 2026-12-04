#!/usr/bin/env bash
# End-to-end check against a running CareBridge server: sign up, send a typed and a spoken request,
# and list them. Usage: scripts/e2e.sh [base-url]   (default http://localhost:8081)
set -euo pipefail
BASE="${1:-http://localhost:8081}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
json() { bun -e 'const v=JSON.parse(await Bun.stdin.text());console.log(eval("v"+process.argv[1]))' "$1"; }

echo "== health"
curl -sf "$BASE/api/health"; echo

EMAIL="e2e-$(date +%s)@example.com"
echo "== sign up $EMAIL"
TOKEN=$(curl -sf -X POST "$BASE/api/auth/signup" -H 'content-type: application/json' \
  -d "{\"name\":\"E2E Test\",\"email\":\"$EMAIL\",\"password\":\"e2e-password\"}" | json .token)

echo "== log in"
TOKEN=$(curl -sf -X POST "$BASE/api/auth/login" -H 'content-type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"e2e-password\"}" | json .token)
AUTH=(-H "authorization: Bearer $TOKEN")


echo "== typed request"
curl -sf -X POST "$BASE/api/requests" "${AUTH[@]}" -H 'content-type: application/json' \
  -d '{"text":"My blood pressure tablets are finished. Please get them from the pharmacy today."}' \
  | bun -e 'const r=JSON.parse(await Bun.stdin.text()).request;console.log({category:r.category,urgency:r.urgency,emergency:r.emergency,note:r.classificationNote})'

echo "== spoken request (transcribed on device, sent as text + original transcript)"
curl -sf -X POST "$BASE/api/requests" "${AUTH[@]}" -H 'content-type: application/json' \
  -d '{"source":"voice","language":"hi","transcript":"मुझे कल सुबह दो लीटर दूध और ब्रेड चाहिए।","text":"I need two liters of milk and bread tomorrow morning."}' \
  | bun -e 'const r=JSON.parse(await Bun.stdin.text()).request;console.log({source:r.source,language:r.language,text:r.text,transcript:r.transcript,category:r.category,urgency:r.urgency,note:r.classificationNote})'

echo "== history"
curl -sf "$BASE/api/requests" "${AUTH[@]}" \
  | bun -e 'for(const r of JSON.parse(await Bun.stdin.text()).requests)console.log(`${r.category.padEnd(14)} ${r.status.padEnd(9)} ${r.text}`)'
