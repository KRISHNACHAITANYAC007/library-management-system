# Remediation tracker

Branch: cleanup/repository-structure. Baseline: CI run 24. Main must remain unchanged.

## Phase 1 (in progress)
- [ ] SEC-01: Direct issue and return routes restricted to librarians; member requests retain the existing approval flow. Verified on run 28; final regression pending.
- [ ] SEC-02: Member-supplied due dates blocked by the route; authorized direct issue validates a future date. Awaiting CI.
- [ ] SEC-03: Global borrowing history restricted to staff. Verified on run 28; final regression pending.
- [ ] SEC-04: Borrowing and request projections exclude credential fields; user JSON serialization strips password and refresh token. Borrowing regression passed on run 28; other projections and final regression pending.
- [ ] SEC-05: Global user listing excludes credentials. Awaiting targeted regression.
- [ ] SEC-07: Global overdue and due-soon catalog routes restricted to staff. Awaiting targeted regression.
- [ ] VAL-03/04: Email and password validation implemented for registration and staff account creation; password change validates the new password. Awaiting regression.
- [ ] DEP: Non-force lockfile updates committed from CI run 29's validated candidate. Candidate installation passed; production audit reported zero findings, full audit reported two moderate development findings (minimatch/nodemon). Final branch CI and dev-dependency remediation pending.
- [ ] Session revocation, rate limiting, request-field allowlists and remaining security review pending.

## Later phases
- [ ] DB-01/03/04: Concurrency, inventory consistency and nonexistent book references.
- [ ] VAL-01/02: Catalog quantities and inventory bounds.
- [ ] LOG-01: Consistent fines.
- [ ] ERR-01: JSON error handling.
- [ ] UI: Navigation, reports, browser workflows.
- [ ] Release: Final CI, documentation and user-approved merge.

A committed change is not a verified fix until the corresponding test passes.
