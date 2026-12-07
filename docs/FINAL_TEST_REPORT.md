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

Final candidate CI evidence pending. See [release checklist](RELEASE_REVIEW.md). Real SMTP, external production monitoring, TLS, hosting, actual data migration/restore, production load, dependency image digest pinning, licensing/history secrets and full accessibility/penetration testing remain gates or review items.
