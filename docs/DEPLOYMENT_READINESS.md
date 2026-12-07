# Deployment readiness (no deployment performed)

- Node 22; npm ci; MongoDB replica set; backup and audit existing data before migration.
- NODE_ENV=production, PUBLIC_ORIGIN=https://your-host.example (no trailing slash), distinct random signing secrets of at least 32 bytes, token lifetimes with explicit units, correct PORT.
- Serve the frontend and API on the same HTTPS origin. Production cookies are Secure, HttpOnly and SameSite=Lax. Local development uses HTTP-compatible cookies. Cross-origin browser writes are denied.
- TRUST_PROXY defaults to disabled; enable 1 only with exactly one trusted reverse proxy that strips or overwrites incoming forwarding headers. Rate limiting is local per process; use a shared store before multi-instance rollout.
- /health/live is process liveness; /health/ready verifies a writable replica-set primary or mongos and fails closed during drain. Configure external monitoring and a bounded probe timeout.
- Stop via SIGTERM for bounded graceful shutdown.
- No real production secrets, DNS, TLS, hosting, backups, restore, or deployment have been provisioned or validated. Do not expose the service until these are checked.
- Online payment gateways are unsupported. Password recovery is implemented and opt-in; real SMTP delivery remains unverified.

CI rehearses production-mode HTTP header inspection and process lifecycle on a separate loopback database, and mongodump/mongorestore on synthetic fixtures. This is not a TLS termination or real-data recovery test. Actual backup retention, restore time objectives and migration approval remain deployment gates.

Run 76 verified production-mode startup, cookie flags and HSTS headers, one-winner refresh rotation, cross-origin rejection, graceful shutdown, disconnected readiness (503), and synthetic backup/restore including a unique index. No live HTTPS endpoint or production database was used.

Final isolated verification: [run 78](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47754790459) passed all six jobs. See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for future rollout and rollback.

## Current feature-completion candidate

Phases 1–10 are complete within isolated CI; final [run 116](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47790066795) passed all seven jobs and 116 Node test results. Phase 11 remains pending approval. See [FINAL_TEST_REPORT.md](FINAL_TEST_REPORT.md) and [RELEASE_REVIEW.md](RELEASE_REVIEW.md) for current release gates. The earlier run 78 is historical evidence, not the current head. Local Compose is not production infrastructure. The synthetic demo is local-only; do not publish privileged credentials. No external log collection, alerts, actual SMTP, production migration, TLS or capacity measurements have been performed.
