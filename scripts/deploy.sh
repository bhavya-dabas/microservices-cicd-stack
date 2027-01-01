#!/usr/bin/env bash
# Deploys one image tag. If it does not become healthy, puts the previous one back.
# Usage: ./scripts/deploy.sh <image-tag>      SKIP_PULL=1 uses local images.
set -euo pipefail
cd "$(dirname "$0")/.."

new_tag="${1:?Usage: $0 <image-tag>}"
state_file=.deployed-tag
previous_tag="$(cat "$state_file" 2>/dev/null || true)"

compose() {
  IMAGE_TAG="$1" docker compose -f compose.yml -f compose.prod.yml "${@:2}"
}

# --wait returns an error unless every container becomes healthy in time.
start() {
  compose "$1" up --detach --no-build --wait --wait-timeout "${WAIT_TIMEOUT:-90}"
}

# A failed pull stops the script here, before anything running has changed.
[ -n "${SKIP_PULL:-}" ] || compose "$new_tag" pull

if start "$new_tag"; then
  echo "$new_tag" > "$state_file"
  echo "Deployed $new_tag."
  exit 0
fi

echo "$new_tag did not become healthy." >&2
compose "$new_tag" logs --tail 30 backend >&2 || true

if [ -z "$previous_tag" ]; then
  echo "No earlier deployment to return to." >&2
elif start "$previous_tag"; then
  echo "Rolled back to $previous_tag." >&2
else
  echo "Rollback to $previous_tag failed too. Manual action is needed." >&2
fi
exit 1
