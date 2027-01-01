#!/usr/bin/env bash
# Creates .env with random secrets. Never overwrites an existing one.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -e .env ]; then
  echo ".env already exists, leaving it unchanged."
  exit 0
fi

umask 077
sed -e "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" \
    -e "s/^MONGO_ROOT_PASSWORD=.*/MONGO_ROOT_PASSWORD=$(openssl rand -hex 24)/" \
    .env.example > .env
echo "Created .env with new random secrets."
