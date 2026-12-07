#!/bin/sh
set -eu
export COMPOSE_PROJECT_NAME=library_docker_ci LIBRARY_PORT=18000
export LIBRARY_SECRET_DIR="$(mktemp -d)"
cleanup() {
    docker compose down -v --remove-orphans
    rm -rf "$LIBRARY_SECRET_DIR"
}
trap cleanup EXIT
umask 077
openssl rand -hex 32 > "$LIBRARY_SECRET_DIR/access_token"
openssl rand -hex 32 > "$LIBRARY_SECRET_DIR/refresh_token"
# Local Compose bind-mounted secrets must be readable by container UID 1000.
chmod 0444 "$LIBRARY_SECRET_DIR/"*
docker compose config --quiet
docker compose build app
docker compose up -d --wait --wait-timeout 120
# Reject ambiguous secrets and production HTTP origin, without exposing values.
if docker compose run --rm --no-deps -e ACCESS_TOKEN_SECRET=invalid app; then
    echo "Ambiguous secret configuration unexpectedly accepted" >&2; exit 1
fi
if docker compose run --rm --no-deps -e NODE_ENV=production -e PUBLIC_ORIGIN=http://127.0.0.1:18000 app; then
    echo "Unsafe production origin unexpectedly accepted" >&2; exit 1
fi
node --test tests/docker.test.mjs
