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
