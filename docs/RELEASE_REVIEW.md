# Pull request and release readiness

Draft [PR #1](https://github.com/KRISHNACHAITANYAC007/library-management-system/pull/1) targets main from cleanup/repository-structure. Before Phase 6, GitHub reported open, draft, unmerged and mergeable: 42 commits, 98 changed files. Main verified at 8e04719b17662f2021fb12f45528da3f0811aa50. Recheck actual head before approving any merge.

## Repository review

29 HTML pages grouped by role/function; shared assets, backend layers, tests and operational scripts separated. .env and node_modules ignored; .env.example retained. Lockfile retained. No further relocation needed for the release candidate. Legacy src/constant.js contains an old placeholder connection string; review/remove in future cleanup. This is a current-tree review, not a full history secret scan or licensing audit.

## Checklist

- [x] Original 25 findings addressed in tested scenarios.
- [x] Phase 1–5 evidence recorded.
- [x] Architecture, API methods, roles and request/response contracts documented.
- [x] Installation, migration, deployment, recovery and limitations documented.
- [x] Release notes and consolidated test evidence prepared.
- [x] Final CI on documentation candidate: [CI run 82](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47756081103), all six jobs passed. Tested head 338f05ecb6b2a74a19c90b01ccd4f4b913af2238; compared with Phase 5 closure, only Markdown files changed. GitHub reports the PR open, draft, unmerged and mergeable; main unchanged.
- [ ] Owner review of changes and business-rule decisions (fine rate, archive policy, session model, HTTPS origin).
- [ ] Explicit owner approval before merge; keep draft.

Suitable for owner review following green final CI, not certified for production. Keep new features separate. Remaining gates: real backups/restore, migration, secrets, TLS/proxy, monitoring, capacity, exhaustive UI/accessibility/device and broader security review. Package version is 1.0.0; no tag or published release has been created.

## Current feature/completion release candidate (Phase 10.4)

The earlier draft PR #1 is historical and does not represent the new feature-completion head. No PR creation, merge, deployment or release is authorized in Phase 10.4. Main remains at `8e04719b17662f2021fb12f45528da3f0811aa50` as of baseline run 114. Final candidate [CI run 116](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47790066795) completed successfully at `69b3d76ca20b67e6953975495da95546861d5424`; all seven jobs passed.

### Isolated release gate

- [x] Prior Phase 1–10.3 evidence recorded; run 114 green.
- [x] Current-tree organization, dependency lockfile and documentation reviewed; unused legacy connection placeholder removed.
- [x] Final candidate all seven CI jobs pass, including role matrix, fault injection, full synthetic restore and both Docker setups.
- [ ] Confirm exact verified head and owner authorization before Phase 11.1; review actual PR/mergeability then, not historical PR #1.

### Production gates (not completed)

- [ ] Owner approves exact head, target and release scope, including distinct admin/librarian permissions and fine policy.
- [ ] Choose hosting, immutable reviewed image digests, secured external replica-set MongoDB with TLS, least-privilege credentials and firewall.
- [ ] Provision separate runtime secrets, proxy/HTTPS and correct origin; restrict app port; rotate any exposed historic credentials; review full Git history for secrets and applicable asset licenses.
- [ ] Establish actual backup/restore retention and RPO/RTO; approve migration after read-only inventory/reference audit with old writers stopped; ensure rollback compatibility.
- [ ] Verify actual SMTP if recovery enabled; provision log retention, restricted access, alerts and health probes; validate alert delivery.
- [ ] Verify representative production traffic/capacity and mixed load; review shared rate limiting before multiple instances.
- [ ] Review physical devices, assistive technology and broader security testing according to intended audience; automated tests are not certification.
- [ ] Decide local-only portfolio walkthrough versus a separately designed public sandbox. Never publish privileged demo credentials or use unauthenticated local MongoDB in production.
- [ ] Explicit separate approvals for merge and deployment; live smoke, rollback readiness, then release/portfolio publication.

No deployment or release performed. No claim of production-ready infrastructure.


## Phase 11.1 — release security review (7 December 2026)

**HOLD: owner-side security remediation and release approval outstanding.** Phase 10.4 documentation [run 117](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47790619261) verified application/documentation baseline `d0379bb5aebf2b2c387e2db01640e1e388deeb7d`: seven jobs, 116 passing Node results, zero npm audit findings, three browser engines and synthetic restore. Main was `8e04719b17662f2021fb12f45528da3f0811aa50`; baseline was 77 commits ahead, none behind. Draft PR #1 is not the feature candidate. This review is documentation-only; rerun CI on the resulting commit before approving it.

- [x] Review reachable commit listing (91 baseline commits) and available non-vendored added-line patches for credential-bearing database URLs, private keys and selected common token formats; review historical configuration snapshots. Historical sensitive configuration exposure confirmed. No sensitive values or direct historical file references are reproduced here.
- [ ] Owner revokes/rotates exposed credentials and invalidates affected sessions; record confirmation privately. Do not attempt authentication with old credentials. Inspect provider access/audit records and restrict network access. Generate distinct new signing secrets privately, never in tracked files or logs.
- [ ] Complete an independent redacted full-ref Git secret scan, including omitted/truncated historical patches, binary/archived content as applicable and any additional refs. Connector scans are targeted, not exhaustive. Git clone unavailable in this review; secret scanning and Dependabot alert APIs inaccessible. History rewrite, force push and provider changes are not authorized.
- [ ] Confirm main protection in GitHub settings; branch listing reports protected=false and rulesets empty; detailed protection API forbidden. Configure required review/checks, prohibit force push/deletion, and verify policy before merge.
- [ ] Confirm repository and asset licensing. GitHub reports no repository license, although package metadata declares ISC. Lockfile lists 108 dependency entries with MIT, MIT-0, Apache-2.0, BSD-2-Clause, BSD-3-Clause or ISC metadata; verify notices/obligations. Third-party image provenance and logo permission not established; replace or document rights for assets, including remote wallpaper reference. No license granted or assets altered by this review.
- [ ] Final independent security review and actual candidate PR mergeability; review owner business rules and approval. Keep production gates outstanding.

No merge, release, deployment, history rewrite or Phase 11.2 work authorized or performed.

## Phase 11.1 — original artwork replacement (8 December 2026)

Owner reported most former image assets originated from Google Images and authorized replacement. Removed 21 permission-unverified raster images from the candidate working tree, replacing them with original, code-authored SVG library illustrations and generic project marks. Replaced the remote wallpaper with local artwork; the generic campus mark is not an official institute logo. Compatibility aliases preserve old image URLs for existing pages and records. The artwork is illustrative, not a depiction of actual NIT Kurukshetra facilities. See [asset provenance](ASSET_PROVENANCE.md). Old image blobs remain in Git history; no history rewrite authorized. Repository license selection, dependency notices, historical credentials and final clearance remain pending. Run 118 was green at the preceding candidate; fresh CI is required for this change.

### Phase 11.1 — owner confirmations and ISC license (8 December 2026)

- [x] Run 119 passed all seven jobs at `7d141b86ca0155569dd627fdfbd82a073bc131e6` ([CI](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48032886613)). Fresh CI required for this license/documentation commit.
- [x] Main protection enabled; owner screenshot confirms all seven named GitHub Actions checks required, up-to-date branches and conversation resolution. Remaining rule settings were not independently inspected.
- [x] Owner confirms collaborator and owner agree to retain ISC; root LICENSE added for project-owned code, matching package metadata. Contributor collective copyright notice used. Third-party notices and historical asset rights are not waived.
- [x] Owner ran redacted independent Gitleaks patch scan including merge diffs: 88 reported scanned commits, two JWT findings, 92 reachable commits in local pre-artwork clone. Separate historical MongoDB credential exposure remains confirmed. Partial commit-list output is insufficient to explain the four-count discrepancy. No empty single-parent commits found by comparing the 92 reachable GitHub commit tree IDs; independent coverage limitation remains documented.
- [ ] Revoke exposed database credentials; rotate exposed signing keys and invalidate sessions as applicable. Owner evidence pending.
- [ ] Resolve scan-count discrepancy or record residual scope explicitly; review third-party license/notice obligations and historical asset exposure; exact new candidate CI and final PR review pending. No merge, deployment, release or history rewrite authorized.

## Phase 11.1 — independent clearance checkpoint (8 December 2026)

**HOLD — not approved for merge or release.** Run 120 passed all seven jobs at `cb095af7123aff7f1788ba3b870aab5671ff6f20` ([CI](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48034365647)); raw logs: 117 reported Node test results, zero failures/skips, all 21 new image paths and compatibility routes passed the HTTP regression, 306 automated page/viewport/engine checks with no reported issues, full six-collection synthetic restore matched, zero npm audit findings. Catalog 500 requests/concurrency 25/250 books p95 169 ms unpaginated and 58 ms paginated; not production capacity.

Owner confirmed old JWT secrets are no longer in use; retirement is owner-attested, not independently verified. Do not reuse either exposed key; generate separate fresh keys and invalidate any affected persisted sessions before future use. MongoDB credential revocation remains unconfirmed and blocks release clearance. Owner reports Step 4.1 done, but only partial output was supplied; 88 of 92 commits reported by expanded pre-artwork Gitleaks patch scan, two JWT findings, manual MongoDB exposure; exact four-count discrepancy and full-ref/blob coverage remain unverified.

- [x] Current bundled image replacement and ISC license verified in run 120.
- [x] Required branch status checks confirmed by owner screenshot; main protected.
- [x] Locked npm license inventory recorded (108 entries); notice generator, CI artifact and Docker distribution checks implemented. Actual generated bundle and new CI must still pass and be inspected.
- [ ] MongoDB revocation confirmation, residual history/asset scope and final release approval; actual PR mergeability once a candidate PR exists.

See [dependency licensing](THIRD_PARTY_LICENSES.md) and [prepared PR description](FINAL_PR_DESCRIPTION.md). Fresh CI required for this commit. No merge, deployment, release, force push, history rewrite or Phase 11.2 authorized.

Run 121 dependency notice step failed because the initial matcher did not locate Sift's license text. Follow-up recognizes prefixed upstream license filenames, keeping version/metadata and missing-text failure gates. Fresh cumulative CI required; no release clearance.

## Phase 11.1 — verified licensing checkpoint (8 December 2026)

CI run [122](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48036913922) succeeded on `ed34c36a9c788bd6d36dc818fa832836debf5e54`, all seven jobs and raw logs reviewed. Run 121's dependency-audit and Docker failures both originated in Sift's unrecognized MIT-LICENSE.txt; corrected without weakening the license requirement. Run 122: 117 reported Node results (113 non-aggregate, four parents), zero failures/skips, 306 automated page/viewport/engine checks with no reported issues, original artwork and compatibility routes passed, six synthetic collections/records/index definitions restored and matched, zero npm audit findings, 500-request catalog p95 180 ms unpaginated and 62 ms paginated at concurrency 25. Docker generated the 108-entry bundle, verified project LICENSE and notices within the image and passed both lifecycle tests. Artifact [16156863043](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48036913922/artifacts/16156863043) downloaded and extracted independently; ZIP integrity passed and SHA-256 matched GitHub `ccf81bb0fb24ff259cd2c2f6687ec746c259906e895cf18c35a25b27a8e2760f`. The 189796-byte notice text had 108 distinct package entries with upstream attribution, matching license distribution; Sift MIT-LICENSE.txt present, nested cookie-signature 1.0.6 uses upstream Readme.md license text. Text SHA-256 `0b36cd93d3e3ac6c1c66e38193c0fb8ba5b61d486b45ee6d3b5e2720792d4f3e`. This is a locked npm file-based review, not certification of all legal obligations or production capacity.

**HOLD: MongoDB credential revocation remains unconfirmed.** Old JWT keys retired per owner attestation, not independently verified; fresh distinct keys and affected-session invalidation before future use. Prior expanded Gitleaks patch scan reported 88 of 92 commits and two JWT findings; manual MongoDB exposure confirmed. Owner reports further coverage check done but no complete output establishes the missing count or full blob/ref coverage. Historic image blobs remain in public history; rights/disposition and separate base image/tool distribution obligations are not cleared. Main protected and required checks confirmed by owner screenshot. Main `8e04719b17662f2021fb12f45528da3f0811aa50`, tested candidate 82 ahead, zero behind; draft PR #1 is a different branch. No actual release PR opened, mergeability not checked, no approval or authorization to merge or deploy. Documentation-only follow-up requires fresh CI.
