# Remediation tracker

Branch: cleanup/repository-structure. Baseline: CI run 24. Main must remain unchanged.

## Phase 1 — scoped remediation complete
Verified on CI runs 35 and 36, commit 2ed3e3336db466ff5ca9aa56d4fae3e9c239e081.
- [x] SEC-01/02: Librarian-only direct issue/return and due-date validation. Issue and invalid-date checks passed; direct return authorization still needs its own targeted test.
- [x] SEC-03/04/05/07: Staff-only global borrowing records and circulation summaries; credential-safe user/request projections. Regression passed.
- [x] VAL-03/04: Registration email and minimum password length checks. Regression passed.
- [x] DEP: Production and complete npm audit both reported zero findings. Replaced nodemon with Node watch mode; Node 22 CI installation passed.
- [x] Session revocation and refresh rotation: logout invalidates access, used refresh tokens are rejected, password changes revoke the old session. Regression passed. Existing sessions require re-login.
- [x] Auth throttling: per-process middleware unit test passed. Distributed store and reverse proxy configuration remain deployment decisions.
- [x] SEC-06: Catalog update field allowlist; unsupported fields rejected, permitted title update accepted. Inventory-above-total test now passes; total-stock reconciliation and concurrency remain open.
- [x] Removed full login response logging and added local user metadata cleanup on logout. Basic Chromium login/registration/dashboard passed; logout cleanup itself needs targeted browser verification.
- [x] Phase 1 regression and dependency checks reviewed. Browser and performance jobs passed. No newly failing security assertions.

## Verification evidence
- Run 35: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47750591115
- Run 36: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47750596559
- Smoke: 16 passing subtests, 5 failing subtests, 1 failed parent (aggregate). No independent sixth failure.
- Performance: 20 requests, concurrency 5, median 13 ms, p95 17 ms, max 18 ms (small local test DB).
- Original runtime defects: 7/12 addressed in tested scenarios.
- Dependency findings: 9 to 0 at audit time; not a guarantee of complete security.

## Phase 2 — implementation pending CI
- [ ] Transactional request approval/rejection, direct issue/return, stock reconciliation and notification writes.
- [ ] Unique active loan and pending request indexes; missing-book and invalid request validation.
- [ ] Historical book archiving, protected user removal and transactional quantity updates.
- [ ] Replica-set CI, migration guidance, read-only inventory audit, rollback/loan uniqueness/quantity/history regression tests committed; awaiting results.

## Later phases
- [ ] DB-01: Concurrent duplicate approvals.
- [ ] DB-04: Requests for nonexistent books.
- [ ] DB-03: Broader transaction atomicity, concurrent returns, duplicate active loans, orphaned records, inventory reconciliation. Invalid-date inventory regression passes.
- [ ] VAL-01: Fractional quantities. VAL-02: original direct availableCopies mutation test passes; enforce inventory bounds for every allowed update.
- [ ] LOG-01: Consistent fines.
- [ ] ERR-01: Structured JSON error handling.
- [ ] UI: Four broken navigation links, reports API, field mappings, full role-specific browser workflows including logout.
- [ ] Security follow-up: direct return authorization test, session concurrency/expiry, cookie/CSRF and deployment configuration review, distributed rate limiting as appropriate.
- [ ] Release: final CI, documentation and user-approved merge.

Phase 1 is complete against its implemented acceptance tests, not an exhaustive security certification. Overall CI remains red because five pre-existing defect assertions remain. A committed change is not a verified fix until the corresponding test passes.
