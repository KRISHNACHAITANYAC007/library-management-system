# Consolidated remediation testing report

Evidence: 7 December 2026, application commit d0f05983ba6d35ca25e87cbde26475591e1021bf, [CI run 78](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47754790459). Isolated CI, not production verification.

| Metric | Initial audit | Verified baseline |
| --- | ---: | ---: |
| Runtime-confirmed defects | 12 | 0 remaining in original scenarios |
| Full dependency findings | 9 | 0 |
| Broken navigation links | 4 | 0 |
| HTML pages | 26 | 29 |
| Browser engines | 1 | 3 |
| CI jobs | 4 | 6 passed |

The 25 original findings are 12 runtime defects, nine full-tree audit findings and four missing links. Production-only audit findings were a subset.

## Finding traceability

| Finding | Verified outcome |
| --- | --- |
| SEC-01 | Member direct borrowing denied |
| SEC-03 | Global borrowing history staff-only |
| SEC-04 | Credential fields excluded from user projections |
| DB-01 | Concurrent approval issues at most one copy |
| DB-03 | Invalid date leaves stock unchanged; transaction rollback |
| DB-04 | Nonexistent book rejected |
| VAL-01 | Fractional quantities rejected |
| VAL-02 | Inventory bounds and reconciliation |
| VAL-03 | Invalid email rejected |
| VAL-04 | Short password rejected |
| LOG-01 | Shared fines and return settlement |
| API-01 / ERR-01 | JSON error contract |
| NAV | All four missing links repaired |
| DEP | Zero findings at audit time |

## Results

| Suite | Passing Node results |
| --- | ---: |
| Backend integration | 35 (34 subtests + parent) |
| Runtime | 4 |
| Deployment | 2 |
| Chromium | 9 (8 subtests + parent) |
| Firefox | 9 (8 subtests + parent) |
| WebKit | 9 (8 subtests + parent) |
| Performance | 1 |
| Total | 69 (65 non-aggregate + 4 parents) |

Production/full dependency audits and synthetic mongodump/mongorestore also passed. Browser scenarios cover registration/login, live fines/due soon, catalog request, notification ownership, librarian approval, reports, logout, punctuation/removal, four pages at 390px and expired-cookie refresh/logout.

| Load metric | Run 72 | Run 78 |
| --- | ---: | ---: |
| Successful reads | 500/500 | 500/500 |
| Concurrency | 25 | 25 |
| Catalog records | 250 | 250 |
| Median | 105 ms | 74 ms |
| p95 | 164 ms | 122 ms |
| p99 | 232 ms | 166 ms |
| Max | 261 ms | 186 ms |
| Throughput | 150 req/s | 207 req/s |

Batched authenticated reads on a small CI database; no sustained mixed workload or production capacity claim. Run-to-run variance is not necessarily code improvement.

## Evidence by phase

- [Baseline run 24](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47748511853)
- [Phase 1 run 36](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47750596559)
- [Phase 2 run 44](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47751543999)
- [Phase 3 run 52](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47752093750)
- [Phase 4 run 66](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47753357992)
- [Phase 5 run 78](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47754790459)
- Phase 6 documentation candidate: [CI run 82](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47756081103), commit 338f05ecb6b2a74a19c90b01ccd4f4b913af2238; all six jobs passed, 69 Node results (65 non-aggregate plus four parents), zero npm audit findings, synthetic recovery and navigation checks passed. All three engines returned 9/9. Final catalog load: 500/500 reads, concurrency 25, 250 records, p50 113 ms, p95 179 ms, p99 257 ms, max 284 ms, 140 req/s. This supersedes run 78 as the final tested candidate; variability illustrates why production capacity cannot be inferred from the CI benchmark.

## Limits

Hosting, actual TLS/proxy, production data recovery/migration and real traffic remain unverified. Selected mobile pages are not an exhaustive visual or device audit. Audit and regression tests are not penetration testing. At the historical Phase 6 baseline, no payments or automated password recovery. Both offline fine recording and opt-in recovery were subsequently implemented. See [release review](RELEASE_REVIEW.md).

## Phase 10.4 consolidated verification

Baseline: 7 December 2026, `3b6b967786116b4c975ae8c197e8a4c03ea26ba0`, [run 114](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47787702430), seven successful jobs. Earlier figures above are historical.

| Suite | Run 114 passing results |
| --- | ---: |
| Runtime | 5 |
| Logging/privacy | 2 |
| Backend integration | 43 |
| Deployment | 2 |
| Demo backend | 2 |
| Chromium | 19 |
| Firefox | 19 |
| WebKit | 19 |
| Performance | 1 |
| Docker | 2 |
| Total | 114 (110 non-aggregate, four parents) |

All 34 pages audited at 1280, 768 and 390 px across Chromium, Firefox and WebKit (306 page/width/engine checks); zero reported audit issues and broken navigation links. Role workflows include registration, login/refresh/logout, recovery with isolated SMTP, profile edits, account status, catalog/search, request history, counter issue/return, renewal, fines, receipts, notification ownership and staff reports. Backend tests verify concurrency, rollback, stock, uniqueness, ownership and authorization. Both Docker setups, database outage/recovery, configuration refusal, non-root execution, synthetic restore and sanitized logs passed. npm audit reported zero findings.

| Populated catalog load | Run 114 |
| --- | ---: |
| Unpaginated reads | 500/500 |
| Paginated reads | 500/500 |
| Concurrent requests | 25 |
| Catalog entries | 250 |
| Unpaginated p50 / p95 / p99 | 73 / 126 / 188 ms |
| Unpaginated max / throughput | 207 ms / 207 req/s |
| Paginated p95 / max | 59 / 72 ms |

Small isolated CI workload; not a sustained mixed read/write test or production capacity guarantee.

### Final candidate additions

- Explicit 75 read permission checks and 36 unauthorized write checks across anonymous, student, faculty, librarian and administrator contexts (within existing demo backend test).
- Auth database-failure sanitization and invalid-token checks, plus tracked-tree hygiene test. Targeted source patterns and file-name checks are not a comprehensive secret scan or penetration test.
- Full synthetic demo backup/restore comparison for six collections including documents and selected index properties (unique, sparse and partial filter). No real data was accessed.
- Current documentation reconciliation and removal of unused connection-string placeholder.

Final candidate CI evidence follows. See [release checklist](RELEASE_REVIEW.md). Real SMTP, external production monitoring, TLS, hosting, actual data migration/restore, production load, dependency image digest pinning, licensing/history secrets and full accessibility/penetration testing remain gates or review items.

### Final candidate results — run 116

- Final verification: [CI run 116](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47790066795) completed successfully at `69b3d76ca20b67e6953975495da95546861d5424`; all seven jobs passed. 116 Node results (112 non-aggregate and four parents): 5 runtime, 2 logging, 2 release-gate tests, 43 backend, 2 deployment, 2 demo backend, 19 per browser, 1 performance, 2 Docker. 75 read and 36 denied-write checks within demo test; six synthetic collections and record/index comparisons after restore passed; existing synthetic backup rehearsal retained. Three engines passed all 34 pages at three viewport widths (306 checks), all role demo walkthroughs, zero reported accessibility/layout issues, and no broken navigation. npm audit reported zero vulnerabilities. Both 500-request catalog workloads passed at concurrency 25, 250 books; unpaginated p95 192 ms/max 303 ms; paginated p95 82 ms/max 93 ms. Firefox reload race from run 115 resolved without weakening assertions. Phase 10 complete within isolated testing scope; no production certification, deployment, merge, release or Phase 11 action. See FINAL_TEST_REPORT.md and RELEASE_REVIEW.md for evidence and production gates.

| Suite | Passed / total |
| --- | ---: |
| Runtime | 5/5 |
| Logging/privacy | 2/2 |
| Release security and hygiene | 2/2 |
| Backend integration | 43/43 |
| Deployment | 2/2 |
| Demo backend | 2/2 |
| Chromium | 19/19 |
| Firefox | 19/19 |
| WebKit | 19/19 |
| Performance | 1/1 |
| Docker | 2/2 |
| **Total** | **116/116** |

| Load metric | Final run 116 |
| --- | ---: |
| Unpaginated requests | 500/500 |
| Paginated requests | 500/500 |
| Concurrency | 25 |
| Catalog entries | 250 |
| Unpaginated p50 / p95 / p99 | 119 / 192 / 273 ms |
| Unpaginated max / throughput | 303 ms / 131 req/s |
| Paginated p95 / max | 82 / 93 ms |

CI variance is expected; no production capacity claim. The full synthetic restore verifies record and selected index equivalence, not live backup RPO/RTO. Existing historical evidence remains above. Phase 10 closed within isolated scope; no merge or deployment.

## Phase 11.1 cumulative verification

CI run [122](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48036913922) succeeded on `ed34c36a9c788bd6d36dc818fa832836debf5e54`, all seven jobs and raw logs reviewed. Run 121's dependency-audit and Docker failures both originated in Sift's unrecognized MIT-LICENSE.txt; corrected without weakening the license requirement. Run 122: 117 reported Node results (113 non-aggregate, four parents), zero failures/skips, 306 automated page/viewport/engine checks with no reported issues, original artwork and compatibility routes passed, six synthetic collections/records/index definitions restored and matched, zero npm audit findings, 500-request catalog p95 180 ms unpaginated and 62 ms paginated at concurrency 25. Docker generated the 108-entry bundle, verified project LICENSE and notices within the image and passed both lifecycle tests. Artifact [16156863043](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48036913922/artifacts/16156863043) downloaded and extracted independently; ZIP integrity passed and SHA-256 matched GitHub `ccf81bb0fb24ff259cd2c2f6687ec746c259906e895cf18c35a25b27a8e2760f`. The 189796-byte notice text had 108 distinct package entries with upstream attribution, matching license distribution; Sift MIT-LICENSE.txt present, nested cookie-signature 1.0.6 uses upstream Readme.md license text. Text SHA-256 `0b36cd93d3e3ac6c1c66e38193c0fb8ba5b61d486b45ee6d3b5e2720792d4f3e`. This is a locked npm file-based review, not certification of all legal obligations or production capacity.

**HOLD: MongoDB credential revocation remains unconfirmed.** Old JWT keys retired per owner attestation, not independently verified; fresh distinct keys and affected-session invalidation before future use. Prior expanded Gitleaks patch scan reported 88 of 92 commits and two JWT findings; manual MongoDB exposure confirmed. Owner reports further coverage check done but no complete output establishes the missing count or full blob/ref coverage. Historic image blobs remain in public history; rights/disposition and separate base image/tool distribution obligations are not cleared. Main protected and required checks confirmed by owner screenshot. Main `8e04719b17662f2021fb12f45528da3f0811aa50`, tested candidate 82 ahead, zero behind; draft PR #1 is a different branch. No actual release PR opened, mergeability not checked, no approval or authorization to merge or deploy. Documentation-only follow-up requires fresh CI.
