# Remediation tracker

Branch: cleanup/repository-structure. Baseline: CI run 24. Main must remain unchanged.

## Phase 1 (in progress)
- [x] SEC-01/02: Librarian-only direct issue/return and due-date validation; run 32 passed.
- [x] SEC-03/04/05/07: Staff-only global records and circulation summaries; credential-safe projections; run 32 passed.
- [x] VAL-03/04: Registration email and minimum password length checks; run 32 passed.
- [ ] DEP: Candidate from run 31 installed and reported zero production/full audit findings; manifests committed. Replaces nodemon with Node watch mode (Node 22 CI).
- [ ] Session revocation and refresh rotation: implementation committed; existing sessions require re-login after migration.
- [ ] Auth throttling: bounded per-process limits implemented; shared store/proxy setup remains a deployment decision.
- [ ] SEC-06: Catalog update field allowlist implemented; regression pending; total stock reconciliation remains Phase 2/3.
- [ ] Removed full login response logging and cleared local user metadata on logout; browser regression pending.
- [ ] Final security regression and full audit on current commit pending.

## Later phases
- [ ] DB-01/03/04: Concurrency, inventory consistency and nonexistent book references.
- [ ] VAL-01/02: Catalog quantities and inventory bounds.
- [ ] LOG-01: Consistent fines.
- [ ] ERR-01: JSON error handling.
- [ ] UI: Navigation, reports, browser workflows.
- [ ] Release: Final CI, documentation and user-approved merge.

A committed change is not a verified fix until the corresponding test passes.
