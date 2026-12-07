# Remediation tracker

Branch: cleanup/repository-structure. Baseline: CI run 24. Main must remain unchanged.

## Phase 1 (in progress)
- [ ] SEC-01: Direct issue and return routes restricted to librarians; member requests retain the existing approval flow. Awaiting CI.
- [ ] SEC-02: Member-supplied due dates blocked by the route; authorized direct issue validates a future date. Awaiting CI.
- [ ] SEC-03: Global borrowing history restricted to staff. Awaiting CI.
- [ ] SEC-04: Borrowing and request projections exclude credential fields; user JSON serialization strips password and refresh token. Awaiting CI.
- [ ] SEC-05: Global user listing excludes credentials. Awaiting targeted regression.
- [ ] SEC-07: Global overdue and due-soon catalog routes restricted to staff. Awaiting targeted regression.
- [ ] VAL-03/04: Email and password validation implemented for registration and staff account creation; password change validates the new password. Awaiting regression.
- [ ] DEP: CI generates a non-force dependency candidate, audits it and publishes the manifests for review. Actual dependency changes not yet applied.
- [ ] Session revocation, rate limiting, request-field allowlists and remaining security review pending.

## Later phases
- [ ] DB-01/03/04: Concurrency, inventory consistency and nonexistent book references.
- [ ] VAL-01/02: Catalog quantities and inventory bounds.
- [ ] LOG-01: Consistent fines.
- [ ] ERR-01: JSON error handling.
- [ ] UI: Navigation, reports, browser workflows.
- [ ] Release: Final CI, documentation and user-approved merge.

A committed change is not a verified fix until the corresponding test passes.
