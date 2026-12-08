# Prepared pull request — feature/completion → main

**Draft text only. HOLD: not approved for merge.**

## Summary

Complete Phases 1–10 of the Library Management System within isolated CI scope: authentication and role separation, transactional circulation/inventory, request history, account management, offline fines, server-side search/pagination, responsive pages, logging, Docker and isolated demo/restore. Phase 11.1 adds current image replacement, original project marks, ISC source license, dependency notice mechanism and explicit security gates.

## Testing

Run 120 passed all seven jobs at `cb095af7123aff7f1788ba3b870aab5671ff6f20` ([CI](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48034365647)); raw logs: 117 reported Node test results, zero failures/skips, all 21 new image paths and compatibility routes passed the HTTP regression, 306 automated page/viewport/engine checks with no reported issues, full six-collection synthetic restore matched, zero npm audit findings. Catalog 500 requests/concurrency 25/250 books p95 169 ms unpaginated and 58 ms paginated; not production capacity.

New notice implementation and documentation candidate require fresh seven-job CI and artifact inspection.

## Security and governance

Owner confirmed old JWT secrets are no longer in use; retirement is owner-attested, not independently verified. Do not reuse either exposed key; generate separate fresh keys and invalidate any affected persisted sessions before future use. MongoDB credential revocation remains unconfirmed and blocks release clearance. Owner reports Step 4.1 done, but only partial output was supplied; 88 of 92 commits reported by expanded pre-artwork Gitleaks patch scan, two JWT findings, manual MongoDB exposure; exact four-count discrepancy and full-ref/blob coverage remain unverified.

Main protection enabled and seven named checks confirmed by owner screenshot. Current unverified images replaced; historic blobs remain. No current tracked private environment file. No production infrastructure is certified.

## Migration and rollback

Use transaction-capable MongoDB; stop old writers, backup, run read-only inventory audit and resolve findings before approved migration. Preserve history and indexes. Restore compatible application/data pair only with explicit approval. See DATABASE_MIGRATION.md and DEPLOYMENT_GUIDE.md.

## Before merge

- [ ] MongoDB revocation independently confirmed or documented by authorized owner.
- [ ] Fresh candidate CI and notice artifact reviewed.
- [ ] Residual historical scan/asset scope disposition and separate distribution review as applicable.
- [ ] Open actual candidate PR and verify mergeability; explicit owner approval.

No merge, release or deployment requested by this draft.
