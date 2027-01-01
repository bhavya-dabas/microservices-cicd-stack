#!/usr/bin/env bash
# Deploys one image tag. If it does not become healthy, puts the previous one back.
# When the tag is a commit SHA, the Compose files of that commit are used too.
# Usage: ./scripts/deploy.sh <image-tag>      SKIP_PULL=1 uses local images.
set -euo pipefail
cd "$(dirname "$0")/.."

state_file=.deployed-tag

compose() {
  IMAGE_TAG="$1" docker compose -f compose.yml -f compose.prod.yml "${@:2}"
}

use_files_of() {
  if [[ "$1" =~ ^[0-9a-f]{40}$ ]]; then
    git checkout --quiet --detach "$1"
  fi
}

# --wait returns an error unless every container becomes healthy in time. The
# proxy's health check covers the whole path to the database.
start() {
  compose "$1" up --detach --no-build --wait --wait-timeout "${WAIT_TIMEOUT:-90}"
}

main() {
  local new_tag="${1:?Usage: $0 <image-tag>}"
  local previous_tag
  previous_tag="$(cat "$state_file" 2>/dev/null || true)"

  use_files_of "$new_tag"
  if [ -z "${SKIP_PULL:-}" ] && ! compose "$new_tag" pull; then
    [ -z "$previous_tag" ] || use_files_of "$previous_tag"
    echo "Could not download $new_tag. Nothing was changed." >&2
    exit 1
  fi

  if start "$new_tag"; then
    echo "$new_tag" > "$state_file"
    echo "Deployed $new_tag."
    exit 0
  fi

  echo "$new_tag did not become healthy." >&2
  compose "$new_tag" logs --tail 20 proxy backend >&2 || true

  if [ -z "$previous_tag" ]; then
    echo "No earlier deployment to return to." >&2
    exit 1
  fi
  use_files_of "$previous_tag"
  if start "$previous_tag"; then
    echo "Rolled back to $previous_tag." >&2
  else
    echo "Rollback to $previous_tag failed too. Manual action is needed." >&2
  fi
  exit 1
}

# Bash reads main to its end before running it, so checking out another
# version of this file part-way through is safe.
main "$@"
