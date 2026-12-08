# Prepared pull request — feature/completion → main

**Draft text only. HOLD: not approved for merge.**

## Summary

Complete Phases 1–10 of the Library Management System within isolated CI scope: authentication and role separation, transactional circulation/inventory, request history, account management, offline fines, server-side search/pagination, responsive pages, logging, Docker and isolated demo/restore. Phase 11.1 adds current image replacement, original project marks, ISC source license, dependency notice mechanism and explicit security gates.

## Testing

Run 120 passed all seven jobs at `cb095af7123aff7f1788ba3b870aab5671ff6f20` ([CI](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48034365647)); raw logs: 117 reported Node test results, zero failures/skips, all 21 new image paths and compatibility routes passed the HTTP regression, 306 automated page/viewport/engine checks with no reported issues, full six-collection synthetic restore matched, zero npm audit findings. Catalog 500 requests/concurrency 25/250 books p95 169 ms unpaginated and 58 ms paginated; not production capacity.

The notice implementation was verified in run 122; documentation-only follow-up requires fresh CI.

## Security and governance

Owner confirmed old JWT secrets are no longer in use; retirement is owner-attested, not independently verified. Do not reuse either exposed key; generate separate fresh keys and invalidate any affected persisted sessions before future use. MongoDB credential revocation remains unconfirmed and blocks release clearance. Owner reports Step 4.1 done, but only partial output was supplied; 88 of 92 commits reported by expanded pre-artwork Gitleaks patch scan, two JWT findings, manual MongoDB exposure; exact four-count discrepancy and full-ref/blob coverage remain unverified.

Main protection enabled and seven named checks confirmed by owner screenshot. Current unverified images replaced; historic blobs remain. No current tracked private environment file. No production infrastructure is certified.

## Migration and rollback

Use transaction-capable MongoDB; stop old writers, backup, run read-only inventory audit and resolve findings before approved migration. Preserve history and indexes. Restore compatible application/data pair only with explicit approval. See DATABASE_MIGRATION.md and DEPLOYMENT_GUIDE.md.

## Before merge

- [ ] MongoDB revocation independently confirmed or documented by authorized owner.
- [ ] Fresh documentation candidate CI reviewed (run 122 notice artifact already verified).
- [ ] Residual historical scan/asset scope disposition and separate distribution review as applicable.
- [ ] Open actual candidate PR and verify mergeability; explicit owner approval.

No merge, release or deployment requested by this draft.

## Latest verified evidence

CI run [122](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48036913922) succeeded on `ed34c36a9c788bd6d36dc818fa832836debf5e54`, all seven jobs and raw logs reviewed. Run 121's dependency-audit and Docker failures both originated in Sift's unrecognized MIT-LICENSE.txt; corrected without weakening the license requirement. Run 122: 117 reported Node results (113 non-aggregate, four parents), zero failures/skips, 306 automated page/viewport/engine checks with no reported issues, original artwork and compatibility routes passed, six synthetic collections/records/index definitions restored and matched, zero npm audit findings, 500-request catalog p95 180 ms unpaginated and 62 ms paginated at concurrency 25. Docker generated the 108-entry bundle, verified project LICENSE and notices within the image and passed both lifecycle tests. Artifact [16156863043](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48036913922/artifacts/16156863043) downloaded and extracted independently; ZIP integrity passed and SHA-256 matched GitHub `ccf81bb0fb24ff259cd2c2f6687ec746c259906e895cf18c35a25b27a8e2760f`. The 189796-byte notice text had 108 distinct package entries with upstream attribution, matching license distribution; Sift MIT-LICENSE.txt present, nested cookie-signature 1.0.6 uses upstream Readme.md license text. Text SHA-256 `0b36cd93d3e3ac6c1c66e38193c0fb8ba5b61d486b45ee6d3b5e2720792d4f3e`. This is a locked npm file-based review, not certification of all legal obligations or production capacity.

**HOLD: MongoDB credential revocation remains unconfirmed.** Old JWT keys retired per owner attestation, not independently verified; fresh distinct keys and affected-session invalidation before future use. Prior expanded Gitleaks patch scan reported 88 of 92 commits and two JWT findings; manual MongoDB exposure confirmed. Owner reports further coverage check done but no complete output establishes the missing count or full blob/ref coverage. Historic image blobs remain in public history; rights/disposition and separate base image/tool distribution obligations are not cleared. Main protected and required checks confirmed by owner screenshot. Main `8e04719b17662f2021fb12f45528da3f0811aa50`, tested candidate 82 ahead, zero behind; draft PR #1 is a different branch. No actual release PR opened, mergeability not checked, no approval or authorization to merge or deploy. Documentation-only follow-up requires fresh CI.
