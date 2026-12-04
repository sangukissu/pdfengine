#!/usr/bin/env bash
set -euo pipefail

# Start persistent veraPDF REST daemon on localhost:8081 (admin :8082) in background
# FastAPI starts immediately on :8080 so Cloudflare Container readiness never times out.
if [ -d "/opt/verapdf-rest" ]; then
  VERAPDF_JAR=$(find /opt/verapdf-rest -maxdepth 2 -name "verapdf-rest*.jar" | head -n 1 || true)
  if [ -n "${VERAPDF_JAR}" ]; then
    echo "[start.sh] Launching veraPDF REST daemon: ${VERAPDF_JAR}" >&2
    cat > /tmp/verapdf-server.yml <<'EOF'
server:
  rootPath: '/api/*'
  applicationConnectors:
    - type: http
      port: 8081
      bindHost: 127.0.0.1
  adminConnectors:
    - type: http
      port: 8082
      bindHost: 127.0.0.1
logging:
  level: WARN
EOF
    mkdir -p /opt/verapdf-rest/config /app/config
    (
      set +e
      cd /opt/verapdf-rest
      while true; do
        java -Djava.awt.headless=true ${JAVA_OPTS:--Xms256m -Xmx1536m -XX:+UseSerialGC} -jar "${VERAPDF_JAR}" server /tmp/verapdf-server.yml
        exit_code=$?
        echo "[start.sh] verapdf-rest exited with code ${exit_code}; restarting in 2s..." >&2
        sleep 2
      done
    ) &
  else
    echo "[start.sh] ERROR: No verapdf-rest*.jar found in /opt/verapdf-rest" >&2
  fi
fi

exec uvicorn app.main:app --host 0.0.0.0 --port 8080 --workers 1
