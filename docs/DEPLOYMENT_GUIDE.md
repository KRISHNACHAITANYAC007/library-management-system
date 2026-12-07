# Deployment guide — planned, not executed

## Preflight

Obtain owner approval of the exact release commit. Require green CI, Node.js 22, transaction-capable MongoDB with private networking, TLS and least-privilege credentials. Back up and audit existing data, resolve duplicates/orphans against real stock, and rehearse restore to an isolated DB. Choose an HTTPS origin and trusted reverse proxy. Restrict access to the application port. Plan monitoring, secrets, retention, enrollment and institutional branding permissions.

## Configuration

Install using npm ci --omit=dev. Supply secrets privately through the hosting platform. Illustrative template only:

```dotenv
NODE_ENV=production
PORT=8000
PUBLIC_ORIGIN=https://library.example
TRUST_PROXY=0
MONGODB_URI=<private replica-set URI>
ACCESS_TOKEN_SECRET=<random secret of at least 32 bytes>
REFRESH_TOKEN_SECRET=<different random secret of at least 32 bytes>
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d
```

PUBLIC_ORIGIN must be exact HTTPS origin without a trailing slash or path. Production CORS_ORIGIN must match it if configured. TRUST_PROXY=1 is for exactly one trusted proxy overwriting incoming forwarded headers. Other topologies need review. The process speaks HTTP behind TLS termination; secure headers/cookies are not TLS by themselves. Multi-instance deployment needs shared throttling.

## Future approved rollout

1. Freeze candidate commit and review release notes.
2. Back up existing data, stop old writers, approve migration using [database migration](DATABASE_MIGRATION.md).
3. Start npm start in a managed process; verify readiness and logs.
4. Configure HTTPS routing, bounded health probes and graceful SIGTERM.
5. In approved staging verify real cookies, login, roles, refresh/logout, catalog, issue/return, notifications, reports and responsive UI.
6. Test representative mixed workload, monitor DB saturation, errors and latency; establish service and recovery objectives.
7. Route production traffic only after explicit approval.

## Backup and rollback

Record backup time, app commit and configuration version. Restore to an isolated target first; verify indexes, references, loan counts and stock audit. Define retention, recovery time and recovery point objectives. On failure stop traffic/writes, assess old-code compatibility with changed indexes, session policies and data. Restore a tested compatible app/data pair only with operator approval; never blindly restore production.

## Outstanding gates

Actual hosting, DNS/TLS, secrets, real migration, production backup recovery, monitoring, capacity, exhaustive device/accessibility and security assessment are unverified. No deploy, release tag or merge has occurred. See [readiness evidence](DEPLOYMENT_READINESS.md).

## Docker (Phase 10.1 verified in isolated CI)

### Local development only

Prerequisites: Docker Engine/Desktop with Compose v2, a POSIX shell (WSL on Windows), and OpenSSL. From the repository root:

```sh
mkdir -p .secrets
chmod 700 .secrets
(umask 077; openssl rand -hex 32 > .secrets/access_token; openssl rand -hex 32 > .secrets/refresh_token)
chmod 0444 .secrets/access_token .secrets/refresh_token
docker compose up --build -d --wait
```

Do not regenerate existing secrets on routine startup. Open http://127.0.0.1:8000; optionally set LIBRARY_PORT before starting. The app is bound to loopback, MongoDB is on an internal network with no published port, and initialization waits for the writable primary using the stable service hostname. Local MongoDB has no authentication or TLS and must never be used for production or attached to untrusted containers. Docker administrators have access to data and secrets. Local files are mounted read-only; host directory access is restricted, file mode 0444 permits UID 1000 to read through local Compose's bind mounts. Never commit or copy these files into images. Recovery is disabled in local Compose by default. Use synthetic data only.

```sh
docker compose ps
docker compose logs app
docker compose stop
docker compose up -d --wait
docker compose down
```

Named MongoDB volumes persist across stop/down and recreation. Do not use down -v except for intentionally disposable data; it deletes volumes. If initialization fails, inspect existing replica configuration and logs, never force reconfiguration or delete data automatically. Local CI uses a dedicated project name, random secrets and port 18000 and deletes only its disposable volumes.

### Production application image (not deployed)

Build with docker build -t library-app:local .; image defaults to production and runs as node (UID 1000). Supply validated runtime environment via the platform and mounted secrets, not build arguments. MONGODB_URI, ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET, SMTP_PASSWORD each support a corresponding _FILE variable instead of the direct value; supplying both fails closed. Mount files readable by UID 1000. Set PUBLIC_ORIGIN to the exact HTTPS origin, provide separate random signing secrets, expiry values, and a secured external replica-set URI. Configure TLS termination and trusted proxy according to preflight. Do not publish the HTTP port publicly. Use a read-only root filesystem, dropped capabilities, no-new-privileges, init and at least 15 seconds shutdown grace. Health check uses /health/ready; /health/live is available. Base tags node:22-bookworm-slim and mongo:7 float within major versions; pin reviewed digests for immutable releases. Production hosting, TLS, real DB security, migration and capacity remain unverified.

Container verification: [CI run 108](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47781277248) passed all seven jobs. The local Compose lifecycle and circulation persistence were exercised with synthetic records; production infrastructure was not deployed or tested.
