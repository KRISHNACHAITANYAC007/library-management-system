# Remediation tracker

Branch: cleanup/repository-structure. Baseline: CI run 24. Main must remain unchanged.

## Phase 1 — scoped remediation complete
Verified on CI runs 35 and 36, commit 2ed3e3336db466ff5ca9aa56d4fae3e9c239e081.
- [x] SEC-01/02: Librarian-only direct issue/return and due-date validation. Issue, invalid-date and member direct-return denial checks passed.
- [x] SEC-03/04/05/07: Staff-only global borrowing records and circulation summaries; credential-safe user/request projections. Regression passed.
- [x] VAL-03/04: Registration email and minimum password length checks. Regression passed.
- [x] DEP: Production and complete npm audit both reported zero findings. Replaced nodemon with Node watch mode; Node 22 CI installation passed.
- [x] Session revocation and refresh rotation: logout invalidates access, used refresh tokens are rejected, password changes revoke the old session. Regression passed. Existing sessions require re-login.
- [x] Auth throttling: per-process middleware unit test passed. Distributed store and reverse proxy configuration remain deployment decisions.
- [x] SEC-06: Catalog update field allowlist; unsupported fields rejected, permitted title update accepted. Inventory-above-total test now passes; total-stock reconciliation and core concurrency checks passed in Phase 2.
- [x] Removed full login response logging and added local user metadata cleanup on logout. Basic Chromium login/registration/dashboard passed; logout cleanup verified in Phase 4 run 64.
- [x] Phase 1 regression and dependency checks reviewed. Browser and performance jobs passed. No newly failing security assertions.

## Verification evidence
- Run 35: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47750591115
- Run 36: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47750596559
- Smoke: 16 passing subtests, 5 failing subtests, 1 failed parent (aggregate). No independent sixth failure.
- Performance: 20 requests, concurrency 5, median 13 ms, p95 17 ms, max 18 ms (small local test DB).
- Original runtime defects: 7/12 addressed in tested scenarios.
- Dependency findings: 9 to 0 at audit time; not a guarantee of complete security.

## Phase 2 — scoped remediation complete
- [x] DB-01/04: Concurrent approval and nonexistent-book request regressions passed (runs 40–42).
- [x] DB-03: Transaction rollback, concurrent issue/return, duplicate active loan prevention, stock reconciliation and archived-book history tests passed (runs 41–42).
- [x] VAL-01/02: Whole-number quantities and inventory bounds passed. Quantity changes reconcile against active loans.
- [x] Replica-set startup, read-only stock audit, basic browser/performance and Phase 1 regressions passed.
- [x] Failed approval preserves pending request, stock and notification count; unique pending-request index, book removal protection and protected user removal all passed (run 44).
- [ ] Existing data migration remains a deployment gate: backup, read-only audit and manual review before enabling indexes. No existing data changed.

Evidence: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47751271485
Run 42: 23 passing subtests, 2 failing subtests (fine calculation and API error format), 1 failed parent aggregate; zero dependency findings.
Final evidence: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47751543999
Run 44 (commit 9f10bd82245231bfe6c3b658dd1fb13adf0aed97): 26/28 backend subtests passed, including all newly added database checks. Two known Phase 3 failures and one failed parent aggregate; browser, performance and dependency audit jobs passed. Catalog baseline: 20 requests, concurrency 5, median 13 ms, p95 18 ms, maximum 18 ms. 10/12 original defects addressed.

## Phase 3 — scoped remediation complete
- [x] LOG-01: Shared fine policy (INR 10 per started 24-hour overdue period); boundary, consistent live-view, non-mutating read and atomic return settlement tests passed. Returned fines preserve historical amounts.
- [x] ERR-01: Central JSON error handling; original and expanded API error-contract tests passed.
- [x] Catalog metadata, numeric range and type validation passed.
- [x] Account identifier normalization, duplicate rejection and name-length validation passed.
- [x] Phase 1 and Phase 2 regression suite remains green.
- [x] Expanded backend, Chromium, performance and dependency CI passed on run 52.
Evidence: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47752093750
Run 52 (e393fb68b5839de94d91bbbc09c9965e40326c41): 33 passing subtests and 1 passing parent, zero failures; all four CI jobs passed; production and full npm audits reported zero findings. Catalog baseline: 20 requests at concurrency 5, median 10 ms, p95 14 ms, maximum 14 ms. All 12 original backend defects addressed in tested scenarios.
Business-rule decisions are documented in docs/BUSINESS_RULES.md. No payment implementation or retroactive fine migration.

## Phase 4 — scoped remediation complete
- [x] All four broken navigation links repaired; 29 pages served, no missing local links in runs 64 and 66.
- [x] Live member fines/due-soon dashboard, numeric edition search and request submission verified in Chromium.
- [x] Staff reports and transaction approval, notification read/ownership, admin report, member logout and protected-page redirect verified.
- [x] Additional legacy table rendering corrections, ISBN removal event handling and administrator overdue navigation committed. Catalog punctuation/removal regression passed in run 66.
- [x] Final backend, browser, performance and dependency CI passed on run 66.
- [ ] Comprehensive mobile/visual review, cross-browser checks, automatic refresh expiry and remaining security review deferred to Phase 5; payment processing and automated password recovery not implemented.

Evidence: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47753357992
Run 66 (commit e5a9b856d60dc71b74129bb9f7f735582434fa7c): 33 passing backend subtests plus parent (34 results); six passing browser subtests plus parent (7 results); zero failures. All four CI jobs passed. Production and full npm audits reported zero findings. Performance baseline: 20 requests, concurrency 5, median 14 ms, p95 19 ms, maximum 20 ms. All 25 original audit findings addressed (12 application defects, 9 dependency findings, 4 broken links) within tested scope.

## Phase 5 — implementation in progress
- [x] Runtime configuration, production-mode headers/cookies, browser origin policy, readiness/liveness and graceful shutdown verified in run 76 (isolated HTTP inspection, not live TLS).
- [x] Runtime tests 4/4, backend 35/35, health/header/origin integration and audit passed in run 72. Load: 500/500 reads, 25 concurrency, 250 books, p95 164 ms, p99 232 ms, 150 req/s.
- [x] Responsive CSS: 390px dashboard, fine, due-soon and catalog widths verified on all three engines. Firefox redirect issue resolved. Chromium and Firefox run 76 passed 9/9 each.
- [ ] WebKit run 76 passed eight individual scenarios including expired-session logout but failed the parent uncaught-error assertion for notification fetch. Added explicit admin notification readiness assertion before leaving dashboard and diagnostic page URL; rerun pending. No error filtering.
- [x] Expired access-cookie refresh and logout scenario passed on all three engines; isolated production-mode refresh race, shutdown, disconnected readiness and synthetic mongodump/mongorestore rehearsal passed (run 76).
- [x] Run 76 load: 500/500 authenticated reads, 25 concurrency, 250 books, p50 73 ms, p95 120 ms, p99 168 ms, max 188 ms, 210 req/s.
- [ ] Final browser matrix rerun on follow-up commit.
Evidence: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47754548370
- [ ] Real production infrastructure and data migration remain unverified; no deployment.

## Later phases
- [ ] Existing database migration and physical stock reconciliation: audit and review before release.
- [ ] UI follow-up: responsive and cross-browser checks, remaining placeholder/footer review and complete role-specific workflow coverage.
- [ ] Security follow-up: session concurrency/expiry, cookie/CSRF and deployment configuration review, distributed rate limiting as appropriate.
- [ ] Release: final CI, documentation and user-approved merge.

Phases 1–4 are complete against their implemented acceptance tests, not an exhaustive security certification. Run 66 was fully green including the expanded Phase 4 browser regression suite. A committed change is not a verified fix until the corresponding test passes.
