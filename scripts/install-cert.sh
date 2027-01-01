#!/usr/bin/env bash
# Certbot deploy hook: copies the new certificate to certs/, where the proxy can
# read it. The links in Certbot's own folder do not work inside a container.
set -euo pipefail
cd "$(dirname "$0")/.."

mkdir -p certs
install -m 644 "$RENEWED_LINEAGE/fullchain.pem" certs/fullchain.pem
# 101 is the user that NGINX runs as in the container.
install -m 400 -o 101 -g 101 "$RENEWED_LINEAGE/privkey.pem" certs/privkey.pem
