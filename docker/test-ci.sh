#!/bin/sh
set -eu
export COMPOSE_PROJECT_NAME=library_docker_ci LIBRARY_PORT=18000
export LIBRARY_SECRET_DIR="$(mktemp -d)"
base_secrets="$LIBRARY_SECRET_DIR"
demo_secrets="$(mktemp -d)"
cleanup() {
    COMPOSE_PROJECT_NAME=library_docker_ci LIBRARY_PORT=18000 LIBRARY_SECRET_DIR="$base_secrets" docker compose down -v --remove-orphans
    COMPOSE_PROJECT_NAME=library_demo_ci LIBRARY_PORT=18001 LIBRARY_SECRET_DIR="$demo_secrets" LIBRARY_DEMO_PASSWORD_FILE="$demo_secrets/demo-passwords.json" docker compose -f compose.yaml -f compose.demo.yaml --profile demo down -v --remove-orphans
    rm -rf "$base_secrets" "$demo_secrets"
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
# Verify the distributed app image preserves its project and npm attribution bundle.
docker compose exec -T app node --input-type=module -e 'import assert from "node:assert/strict"; import {readFileSync} from "node:fs"; const lock=JSON.parse(readFileSync("package-lock.json","utf8")); const notices=readFileSync("THIRD_PARTY_NOTICES.txt","utf8"); assert.match(readFileSync("LICENSE","utf8"),/^ISC License/); for(const [name,pkg] of Object.entries(lock.packages)){if(name)assert.ok(notices.includes(name+" | ")&&notices.includes("@"+pkg.version+" | "+pkg.license),name);} console.log("Application image license and notice bundle verified");'
# Reject ambiguous secrets and production HTTP origin, without exposing values.
if docker compose run --rm --no-deps -e ACCESS_TOKEN_SECRET=invalid app; then
    echo "Ambiguous secret configuration unexpectedly accepted" >&2; exit 1
fi
if docker compose run --rm --no-deps -e NODE_ENV=production -e PUBLIC_ORIGIN=http://127.0.0.1:18000 app; then
    echo "Unsafe production origin unexpectedly accepted" >&2; exit 1
fi
node --test tests/docker.test.mjs

# Separate Compose project, database and secret directory; never reuse regular fixture volumes.
export COMPOSE_PROJECT_NAME=library_demo_ci LIBRARY_PORT=18001 LIBRARY_SECRET_DIR="$demo_secrets"
export LIBRARY_DEMO_PASSWORD_FILE="$demo_secrets/demo-passwords.json" DEMO_CONFIRM=SEED_DISPOSABLE_LIBRARY_DEMO
openssl rand -hex 32 > "$demo_secrets/access_token"
openssl rand -hex 32 > "$demo_secrets/refresh_token"
node --input-type=module -e 'import {randomBytes} from "node:crypto"; import {writeFileSync} from "node:fs"; writeFileSync(process.env.LIBRARY_DEMO_PASSWORD_FILE,JSON.stringify(Object.fromEntries(["student","faculty","librarian","admin"].map(r=>[r,randomBytes(24).toString("hex")]))),{mode:0o600});'
chmod 0444 "$demo_secrets/"*
docker compose -f compose.yaml -f compose.demo.yaml config --quiet
docker compose -f compose.yaml -f compose.demo.yaml --profile demo build app demo-seed
node --test tests/demo.docker.test.mjs
