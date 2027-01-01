#!/bin/sh
# Run by the NGINX image before it starts. PROXY_MODE is http or https.
set -e
cp "/etc/nginx/modes/$PROXY_MODE.conf" /etc/nginx/conf.d/default.conf
