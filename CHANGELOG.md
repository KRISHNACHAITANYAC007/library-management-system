# Changelog

## 1.0.0 — unreleased release candidate

Current candidate on feature/completion, built on cleanup/repository-structure; no release tag, merge or deployment.

### Added
- Grouped role-specific pages and assets, legacy URL compatibility, Help/About/Contact.
- Staff reports, current-user and notification-read APIs; live fines and requests.
- Transactional circulation, uniqueness constraints and read-only inventory audit.
- Runtime validation, health probes, security headers, origin protection and graceful shutdown.
- Three-engine browser, mobile, load, configuration, recovery and deployment checks.
- Architecture, API, installation, operations and release documentation.

### Fixed
- All 12 original runtime defects in tested scenarios: authorization, credential exposure, invalid quantities/accounts, nonexistent requests, concurrent approval, invalid-date inventory mutation, fine consistency and JSON errors.
- Four broken links and additional legacy UI field/search/rendering issues.
- Nine original dependency audit findings reduced to zero in verified CI.
- Session revocation, refresh rotation and expiry/logout.

### Behavior changes
- MongoDB replica set required; existing data must be audited before migration.
- One active session per account; older sessions require re-login.
- Book removal archives records and reserves ISBN; users with history/pending requests cannot be removed.
- Approved loans normally last ten days; INR 10 per started 24-hour overdue period. Historical settled fines remain unchanged.
- Same-origin HTTPS required in production; cookie policy and JSON errors standardized.

### Not included
Online payment gateways, reservations, AI features or production deployment. Offline fine settlement, opt-in password recovery and loan renewal are implemented. See [release gates](docs/RELEASE_REVIEW.md).

### Feature completion (Phases 7–10)

- Password recovery, profile editing and reversible account status.
- Persistent requests, staff counter circulation, renewal, offline fines and receipts.
- Bounded search/filter/sort, responsive accessibility improvements across 34 pages.
- Non-root Docker image, local replica-set Compose, structured privacy-safe logging, health and recovery checks, optional isolated synthetic demo.
- Final candidate security/role matrix, full synthetic backup/restore and release gate review; see [test report](docs/FINAL_TEST_REPORT.md).
