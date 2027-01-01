FROM nginxinc/nginx-unprivileged:1.28-alpine
COPY routes.conf /etc/nginx/routes.conf
COPY http.conf https.conf /etc/nginx/modes/
COPY --chmod=755 select-mode.sh /docker-entrypoint.d/50-select-mode.sh
ENV PROXY_MODE=http
EXPOSE 8080 8443
# Goes through the proxy to the API and its database, over HTTPS when that is on.
HEALTHCHECK --interval=5s --timeout=4s --start-period=10s --retries=3 \
  CMD (curl -sk https://127.0.0.1:8443/api/health/ready || curl -s http://127.0.0.1:8080/api/health/ready) | grep -q '"ok"'
