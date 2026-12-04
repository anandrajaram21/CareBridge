#!/usr/bin/env bash
# End-to-end check against a running CareBridge server: sign up, send a typed and a spoken request,
# and list them. Usage: scripts/e2e.sh [base-url]   (default http://localhost:8081)
set -euo pipefail
BASE="${1:-http://localhost:8081}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
json() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const v=JSON.parse(s);console.log(eval("v"+process.argv[1]))})' "$1"; }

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
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s).request;console.log({category:r.category,urgency:r.urgency,emergency:r.emergency,note:r.classificationNote})})'

echo "== spoken request (Hindi sample; the first one loads Whisper and can take a minute)"
curl -sf -X POST "$BASE/api/requests/voice" "${AUTH[@]}" -F "audio=@$ROOT/assets/samples/request-hi.wav;type=audio/wav" \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s).request;console.log({language:r.language,text:r.text,transcript:r.transcript,category:r.category,urgency:r.urgency,note:r.classificationNote})})'

echo "== history"
curl -sf "$BASE/api/requests" "${AUTH[@]}" \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const r of JSON.parse(s).requests)console.log(`${r.category.padEnd(14)} ${r.status.padEnd(9)} ${r.text}`)})'
