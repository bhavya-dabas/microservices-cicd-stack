#!/usr/bin/env bash
# Exercises the running stack from outside: page, API, database and login.
# Usage: ./scripts/smoke-test.sh [base-url]   CURL_OPTS=-k allows a self-signed certificate.
set -euo pipefail

base="${1:-http://localhost:8080}"
email="smoke-$(date +%s)-$RANDOM@example.com"
password='Sm0ke!test'

call() { curl --silent --show-error --fail --max-time 10 ${CURL_OPTS:-} "$@"; }
post() { call -H 'Content-Type: application/json' -d "$2" "$base$1"; }

call "$base/" | grep -q 'id="root"'
echo "ok  page loads"
call "$base/api/health/ready" | grep -q '"ok"'
echo "ok  API reaches the database"
post /api/user/signup "{\"name\":\"Smoke Test\",\"email\":\"$email\",\"password\":\"$password\"}" > /dev/null
echo "ok  sign-up"
token="$(post /api/user/login "{\"email\":\"$email\",\"password\":\"$password\"}" \
  | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')"
call -H "Authorization: Bearer $token" "$base/api/user/profile" | grep -q "$email"
echo "ok  login and profile"
