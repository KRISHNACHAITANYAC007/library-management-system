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
- [x] Selected mobile layout, three-engine browser checks and access-cookie expiry/refresh verified in Phase 5. Exhaustive visual/device review remains outside the tested scope; payment processing and automated password recovery not implemented.

Evidence: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47753357992
Run 66 (commit e5a9b856d60dc71b74129bb9f7f735582434fa7c): 33 passing backend subtests plus parent (34 results); six passing browser subtests plus parent (7 results); zero failures. All four CI jobs passed. Production and full npm audits reported zero findings. Performance baseline: 20 requests, concurrency 5, median 14 ms, p95 19 ms, maximum 20 ms. All 25 original audit findings addressed (12 application defects, 9 dependency findings, 4 broken links) within tested scope.

## Phase 5 — scoped isolated verification complete
- [x] Runtime configuration (4 tests), production-mode headers/cookies, browser origin policy, readiness/liveness and graceful shutdown verified (isolated HTTP inspection, not live TLS).
- [x] Backend regression: 34 subtests plus parent, all passing; 29 pages, no broken local navigation links. Dependency audits report zero findings.
- [x] Responsive CSS: dashboard, fine, due-soon and catalog pages fit the 390px viewport on all three engines. Firefox competing redirects resolved.
- [x] WebKit notification regression: explicit admin notification readiness before navigation and improved error reporting; final uncaught-error assertion passed without filtering.
- [x] Final browser matrix: Chromium, Firefox and WebKit each passed eight subtests plus parent (27 total results).
- [x] Expired access-cookie refresh and logout on all three engines; two isolated deployment tests covering production-mode startup, secure cookie flags, HSTS, one-winner refresh race, cross-origin rejection, graceful shutdown and disconnected readiness.
- [x] Synthetic mongodump/mongorestore rehearsal verified fixture data and unique-index restoration.
- [x] Final catalog load: 500/500 authenticated reads, 25 concurrency, 250 books, p50 74 ms, p95 122 ms, p99 166 ms, max 186 ms, 207 req/s.
- [x] All six CI jobs passed on run 78; no remaining regression failures in the tested scope.
Evidence: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47754790459
Verified application commit: d0f05983ba6d35ca25e87cbde26475591e1021bf. Run 78 recorded 69 passing Node test results including four aggregate parent tests (35 backend + 4 runtime + 2 deployment + 27 browser + 1 performance), plus the successful synthetic recovery check and dependency audits.
- [ ] Actual hosting, TLS, production backup/restore, existing database migration and real traffic capacity remain deployment gates; no deployment performed.

## Phase 6 — scoped documentation and release review complete
- [x] Professional README, repository organization review and installation guide.
- [x] Architecture, data model, API reference and business rules.
- [x] Deployment runbook, recovery limitations, unreleased changelog and consolidated test evidence.
- [x] Draft PR readiness assessment; no tag, merge or deployment.
- [x] Final CI on documentation candidate: run 82, all six jobs and 69 Node test results passed (65 non-aggregate plus four parents); no broken links, zero npm audit findings, synthetic recovery passed.
- [x] Verified all 34 API routes documented plus two health endpoints. Checked 23 relative Markdown links in primary docs; none missing. Compared Phase 6 candidate against Phase 5 closure: only 12 Markdown files changed.
- [x] Draft PR head/base verified; open, unmerged, mergeable. Main unchanged. Owner approval still required.

Final candidate evidence: [CI run 82](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47756081103). Tested commit 338f05ecb6b2a74a19c90b01ccd4f4b913af2238. Catalog load: 500/500 reads, 25 concurrency, 250 books, median 113 ms, p95 179 ms, p99 257 ms, max 284 ms, 140 req/s. Subsequent documentation-only evidence commit does not change tested application code.

## Outstanding release gates
- [ ] Existing database migration and physical stock reconciliation: audit and review before release.
- [ ] Residual UI review: exhaustive visual/device coverage, remaining placeholder/footer review and workflows outside automated scenarios.
- [ ] Production security follow-up: real TLS/proxy configuration, distributed rate limiting if multi-instance, broader security assessment. Isolated session concurrency/expiry, cookie and origin checks passed.
- [ ] Owner review and explicit approval before merge/deployment.

Phases 1–6 are complete against their implemented acceptance tests, not an exhaustive security certification. Run 82 was fully green including the three-engine browser matrix and isolated deployment checks. Production release remains gated by the outstanding items above. A committed change is not a verified fix until the corresponding test passes.

## Feature completion

The Phase 6 baseline remains frozen at `4276900`. New features are tracked separately in [FEATURE_COMPLETION.md](FEATURE_COMPLETION.md); no deployment or merge authorized.

Phase 7.1 completed in isolated CI on `feature/completion`: [run 86](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47759449919), all six jobs passed. See feature tracker for SMTP deployment gate. Phase 6 branch and main remain unchanged.

Phase 7.1 documentation-only run 87 passed all six jobs. Phase 7.2 completed in isolated [CI run 88](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47760171551), all six jobs passed. See FEATURE_COMPLETION.md for scope and evidence; no merge or deployment.

Phase 7.2 documentation CI run 89 passed all six jobs. Phase 7.3 completed in isolated [CI run 90](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47761251763), all six jobs passed. Phase 7 complete within tested scope; Phase 8 pending. See FEATURE_COMPLETION.md; no merge or deployment.

Phase 7.3 documentation CI run 91 passed. Phase 8.1 complete within isolated [CI run 92](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47762048298); six jobs passed. Persistent request history and pending-only queues verified. See FEATURE_COMPLETION.md; no merge or deployment.

Phase 8.1 documentation CI run 93 passed. Phase 8.2 complete within isolated [CI run 95](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47762933183); six jobs passed. Counter circulation, matching-request reconciliation and staff attribution verified. See FEATURE_COMPLETION.md; no merge or deployment.

Phase 8.2 documentation CI run 96 passed. Phase 8.3 complete within isolated [CI run 97](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47763959980); six jobs passed. Loan-bound renewal history, overdue restrictions and return conflicts verified. See FEATURE_COMPLETION.md; no merge or deployment.

Phase 8.3 documentation CI run 98 passed. Phase 8.4 complete within isolated [CI run 99](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47765019183); six jobs passed. Offline full settlement, unique receipts, member balances and concurrency verified. Phase 8 complete within tested scope; Phase 9 pending. See FEATURE_COMPLETION.md; no merge or deployment.

Phase 8.4 documentation CI run 100 passed all six jobs. Phase 9.1 complete within isolated [CI run 102](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47769971757); all six jobs passed. Bounded search, filters, sorting, pagination and legacy contracts verified. Run 101 fixture login failure corrected without changing production authentication. See FEATURE_COMPLETION.md; no merge or deployment.

Phase 9.1 documentation CI run 103 passed. Phase 9.2 UI/accessibility complete within isolated CI; evidence in FEATURE_COMPLETION.md; no merge or deployment.

Phase 9.2 run 105 confirmed all-page layout/accessibility audit in three engines, with two request workflow regressions remaining; corrected Manage Requests heading selector. [CI run 106](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47779914739) passed all six jobs at `16f6f794d8d78db8d7f11b9ea2a866b2d15c9056`; 105 Node test results, all three browser engines and 34 pages at three viewport widths, zero reported audit issues, broken links or dependency findings. Phase 9 complete within tested scope. Phase 10 not started.

Phase 9.2 documentation CI run 107 passed all six jobs. Phase 10.1 complete within isolated [CI run 108](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47781277248); all seven jobs passed. Container lifecycle, transaction persistence, startup configuration rejection, and existing regressions verified. Phase 10.2 pending; no deployment or merge.

Phase 10.1 documentation CI run 109 passed all seven jobs. Phase 10.2 logging/monitoring complete within isolated [CI run 110](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47785040701): seven successful job conclusions, 108 Node test results, actual Docker DB outage/recovery, privacy-safe application logs and shutdown verified. See FEATURE_COMPLETION.md for evidence and audit status discrepancy. Phase 10.3 pending; no merge or deployment.

Phase 10.2 documentation CI run 111 passed all seven jobs. Phase 10.3 complete within isolated [CI run 113](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47787195573): seven jobs passed, 114 Node test results, demo seeding, role permissions, circulation, browser and separate Docker project verified. See FEATURE_COMPLETION.md and DEMO_GUIDE.md. Phase 10.4 pending; no merge or deployment.

Phase 10.3 documentation CI run 114 passed all seven jobs. Phase 10.4 complete within isolated [CI run 116](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47790066795): all seven jobs, 116 Node results, role matrix, sanitized auth DB exceptions, tracked-tree checks, full synthetic restore, three browsers and both Docker setups passed. Phase 10 complete within tested scope; Phase 11 remains pending approval. See FEATURE_COMPLETION.md, FINAL_TEST_REPORT.md and RELEASE_REVIEW.md; no merge, deployment or release.


## Phase 11.1 — security review in progress

- [x] Baseline documentation CI run 117 verified (7/7 jobs, 116/116 results); exact baseline and comparison reviewed.
- [ ] Historical credential rotation/revocation and session invalidation confirmed by owner.
- [ ] Full-ref redacted history scan, asset rights, branch protection, final PR and owner approval.
- [ ] Verify CI on the updated documentation candidate before merge approval.

See [release review](RELEASE_REVIEW.md). Do not merge, deploy, publish or advance to Phase 11.2.

Phase 11.1 artwork remediation: replaced permission-unverified current image assets and external wallpaper with original local artwork; see [asset provenance](ASSET_PROVENANCE.md). Previous owner Gitleaks scans found two redacted JWT secrets; MongoDB exposure was separately identified. Main reports protected=true, individual required checks still need confirmation. Revocation, historical coverage, repository licensing and final candidate CI remain pending. No merge, deployment or history rewrite.

Phase 11.1 update (8 December 2026): main protection and all seven required status checks confirmed by owner screenshot; image candidate run 119 passed seven jobs. Owner and collaborator consent to ISC recorded; root LICENSE added. Expanded redacted Gitleaks scan ran (88 reported of 92 reachable commits; two JWT findings); four-count discrepancy remains unresolved. Historical MongoDB exposure, actual revocation/rotation, third-party notices, historic asset scope, new CI and final PR approval remain open. No merge or deployment.

## Phase 11.1 — current authoritative checkpoint

- [x] Phase 10.4 and runs 118–120 verified; 120 exact baseline logs inspected.
- [x] Main protection and seven required checks confirmed.
- [x] Independent redacted scan executed; coverage limitations explicitly retained.
- [x] Old JWT keys retired according to owner; fresh keys and any affected session invalidation required before future use.
- [x] Current 21 images replaced, provenance documented, ISC agreed and added.
- [x] Locked npm inventory and reproducible notice mechanism implemented.
- [ ] Verify new notice artifact, Docker distribution and all seven new CI jobs.
- [ ] Confirm actual MongoDB credential revocation; do not assume unused means revoked.
- [ ] Residual full-history coverage and historical asset rights disposition; separate distribution obligations and owner final PR/merge approval.

Owner confirmed old JWT secrets are no longer in use; retirement is owner-attested, not independently verified. Do not reuse either exposed key; generate separate fresh keys and invalidate any affected persisted sessions before future use. MongoDB credential revocation remains unconfirmed and blocks release clearance. Owner reports Step 4.1 done, but only partial output was supplied; 88 of 92 commits reported by expanded pre-artwork Gitleaks patch scan, two JWT findings, manual MongoDB exposure; exact four-count discrepancy and full-ref/blob coverage remain unverified.

No Phase 11.2 activity. See RELEASE_REVIEW.md for exact evidence.

## Phase 11.1 — verified checkpoint, superseding earlier pending CI/notice entries

- [x] Run 122 all seven jobs and raw logs verified.
- [x] npm dependency inventory, generated upstream notices, downloaded artifact integrity and Docker inclusion verified.
- [x] ISC and replacement current artwork verified; main branch protection confirmed.
- [x] Old JWT retirement owner-attested; prior scan limitation documented.
- [ ] MongoDB revocation confirmed by authorized owner.
- [ ] Residual historic secret/asset coverage disposition and separate distribution review as applicable.
- [ ] Documentation-only follow-up CI; actual candidate PR/mergeability and explicit owner approval.

**HOLD: MongoDB credential revocation remains unconfirmed.** Old JWT keys retired per owner attestation, not independently verified; fresh distinct keys and affected-session invalidation before future use. Prior expanded Gitleaks patch scan reported 88 of 92 commits and two JWT findings; manual MongoDB exposure confirmed. Owner reports further coverage check done but no complete output establishes the missing count or full blob/ref coverage. Historic image blobs remain in public history; rights/disposition and separate base image/tool distribution obligations are not cleared. Main protected and required checks confirmed by owner screenshot. Main `8e04719b17662f2021fb12f45528da3f0811aa50`, tested candidate 82 ahead, zero behind; draft PR #1 is a different branch. No actual release PR opened, mergeability not checked, no approval or authorization to merge or deploy. Documentation-only follow-up requires fresh CI.
