# Feature completion roadmap

Baseline: `4276900`, Phase 6 CI [run 84](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47756373895), six jobs passed. Phase 1–6 complete within tested scope. Work is isolated from main; no deployment, merge or release.

| Task | Status | Acceptance / evidence |
| --- | --- | --- |
| 7.1 Secure password recovery | Complete (isolated CI) | Responsive request/reset pages, hashed random single-use links, expiry, generic response, throttling, SMTP fixture, password/session revocation, regression tests. |
| 7.2 Edit users | Complete (isolated CI) | Validated authorized updates, uniqueness, audit and regressions. |
| 7.3 Deactivate accounts | Complete (isolated CI) | Revoke sessions, protect circulation history, reject inactive access. |
| 8.1 Request history | Complete (isolated CI) | Persistent decisions, ownership, timestamps and staff attribution. |
| 8.2 Staff-assisted circulation | Complete (isolated CI) | Authorized issue/return for members, atomic stock and references. |
| 8.3 Renewals | Complete (isolated CI) | Defined renewal rule, approval, dates, conflicts and tests. |
| 8.4 Fine settlement | Complete (isolated CI) | Full finalized fine settlement, offline cash/external UPI, one payment per fine, unique receipt, actor/method/date/history/notification, printable receipt, no real online payment. |
| 9.1 Catalog usability | Candidate; CI pending | Search, filters, sort, pagination; stable contracts. |
| 9.2 UI/accessibility | Pending | Responsive layouts, keyboard access, clear error/loading states, no broken links. |
| 10.1 Docker | Pending | Repeatable app/replica-set local setup. |
| 10.2 Logging/monitoring | Pending | Sanitized logs and documented health/monitoring. |
| 10.3 Demo data | Pending | Synthetic sample catalog/accounts; safe public demo isolation. |
| 10.4 Final tests | Pending | All CI jobs pass; release gates reviewed. |
| 11.1 Review/merge | Pending approval | Owner approves exact verified commit; main protected until then. |
| 11.2 Deploy | Pending approval | HTTPS, secrets, real database migration/backup or fresh demo DB; verify hosting. |
| 11.3 Live tests | Pending | Smoke all roles and workflows, monitoring and rollback. |
| 11.4 Release/portfolio | Pending | README demo URL, screenshots, versioned release after approval. |

## Phase 7.1 decisions and remaining gates

- One maintained mail dependency (Nodemailer), SMTP TLS, trusted configured origin; no payment or other features added.
- 256-bit tokens, SHA-256 digest, 20-minute expiry, atomic consumption and session invalidation; no user-document TTL index.
- Request accepted before account lookup/email to avoid SMTP timing enumeration. Bounded in-process dispatch is best-effort; failed sends invalidate the token. Shared distributed throttling and durable mail delivery are outside this single-instance demo scope.
- Recovery disabled by default. No production SMTP credentials, email sending or deployment. Test SMTP is isolated to loopback under NODE_ENV=test.
- Verified application commit `e673a657da2de096095cab2bcc2faf12b3cfe0e6` on [CI run 86](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47759449919): all six jobs passed; 74 Node results (70 non-aggregate, four parent results), 31 served pages, zero broken links, zero audit findings, synthetic backup/restore passed. All three engines passed the new 390px recovery test. [Run 85](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47759300454) failed on a scoped admin test reference; follow-up commit corrected it and strengthened fixtures, CSS isolation and runtime validation tests. Production SMTP delivery remains a deployment gate; Phase 7.2 has not begun.

## Phase 7.2 decisions and evidence

- Self-profile editing for all four roles, admin-only editing of non-admin profiles; only name and username accepted. Email is read-only because it is the login/recovery identity; verified address changes are deliberately outside this small project scope. Role, credentials, and deactivation fields are protected. Unique index resolves competing claims; last editor and timestamp retained internally (not a full audit history).
- Responsive profile page and admin edit panel; shared frontend service; no new dependencies. Regression tests cover ownership, collisions, field allowlist, audit metadata and mobile flows. Phase 7.3 not started.
- Phase 7.1 documentation [CI run 87](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47759698189) passed all six jobs. Phase 7.2 verified on [CI run 88](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47760171551), application commit `17bc75c6c5e1e0357ccc41c2d0fcf30b0dbaa799`: six jobs passed, 78 Node test results (74 non-aggregate, four parents), 32 served pages, zero broken links, all three browser engines passed mobile own-profile/admin edit and password recovery, synthetic backup/restore passed. Phase 7.3 remains pending.

## Phase 7.3 decisions and evidence

- Admin-only reversible account status; existing records without isActive remain active. Protect administrators from status changes and legacy deletion; deactivated accounts retained. Deactivation requires no issued loans or pending requests, preventing stranded inventory and obligations. Returned loans and notifications remain intact.
- Revoke session and reset credentials atomically on status changes; account version prevents login attempts spanning deactivation/reactivation from creating a session. Password recovery remains generic for inactive accounts. Circulation user write locks serialize request/issue races; direct API access checked by existing middleware. Already-authorized non-circulation requests may finish; no global request cancellation or distributed session infrastructure introduced.
- Responsive Manage Users controls; no dependencies. Phase 7.2 documentation [CI run 89](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47760436550) passed. Phase 7.3 verified on [CI run 90](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47761251763), application commit `3db62f2a39cee7058efaf4deb2c66bcde8eec0af`: six jobs passed, 82 Node test results (78 non-aggregate, four parents), 32 served pages, zero broken links, zero dependency audit findings, all three engines passed mobile account status, profile and recovery tests. Synthetic backup/restore passed. Phase 7 is complete within isolated CI scope; Phase 8 remains pending.

## Phase 8.1 decisions and evidence

- Phase 7.3 documentation [CI run 91](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47761548219) passed. Keep existing endpoints, add optional status filter, persist terminal decisions in the existing collection; partial unique pending index remains authoritative. Decision metadata and title snapshots retained; old deleted records cannot be reconstructed. User deletion also protects decision actor references. Pending-only work queues stay pending-only. No new dependencies; Phase 8.2 not started. Verified on [CI run 92](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47762048298), application commit `3f43fb0d08f1bc309c252d79ecd136105c8a10c6`: six jobs passed; 86 Node test results (82 non-aggregate and four parent results), all three engines passed mobile history, prior account features passed regression, zero broken navigation links. Existing legacy records may lack decision metadata; no live migration or recovery of deleted history attempted.

## Phase 8.2 decisions and evidence

- Phase 8.1 documentation [CI run 93](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47762300044) passed. New librarian-only counter endpoints and UI for active students/faculty. Existing legacy self-circulation endpoints preserved. Staff attribution stored on new issues/returns including request approvals; prior history may lack attribution. A matching pending request is approved and linked atomically, no fabricated request if none exists. Shared service preserves stock, duplicate constraints and fine calculation. No dependencies, renewals, payments, deployment or merge. Verified application head `7430d509049d7726debaa5d65cbd3e3255290bf1` on [CI run 95](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47762933183): six jobs passed, 90 Node test results (86 non-aggregate, four parent results), 33 served pages, zero broken navigation, synthetic backup/restore passed. All three engines passed mobile counter issue and return. [Run 94](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47762837250) had a scoped member test reference error; corrected in follow-up commit. Phase 8.3 remains pending.

## Phase 8.3 decisions and evidence

- Phase 8.2 documentation [CI run 96](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47763229267) passed. Reuse persistent request history and loan-specific renewal count. One approved renewal, 10 days from prior due date, no overdue renewals. Member return and renewal pending requests conflict; physical return cancels renewal atomically. Staff decisions and notifications retained; failed approval rolls back. Legacy loans default to zero renewals. No dependencies, fine settlement, merge or deployment. Verified application head `fa55489b9a25e8f7e717ebee767f39e8b5b5b34d` on [CI run 97](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47763959980): six jobs passed; 94 Node test results (90 non-aggregate and four parent results), 33 served pages, zero broken navigation and zero dependency audit findings. All three browser engines passed mobile renewal request and approval; backend renewal limits, overdue restrictions, concurrency and physical return cancellation passed. Phase 8.4 remains pending.

## Phase 8.4 decisions and evidence

- Phase 8.3 documentation [CI run 98](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47764303017) passed. Embed one immutable payment record per finalized loan; unique receipt/reference indexes, server-derived amount, atomic notification, no external payment gateway. UPI reference format is a 12-digit RRN; verification is manual, not bank-integrated. Legacy finalized fines shown unpaid until reconciled. Inactive members may pay at the counter. Separate accruing/outstanding/paid totals and printable receipt UI. No new dependencies, partial payments, refunds, real payments, merge or deployment. Verified application head `1858e6f5deac1d576911c2ab13d48de635f3be39` on [CI run 99](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47765019183): six jobs passed; 98 Node test results (94 non-aggregate and four parent results), 34 served pages, zero broken navigation. All three engines passed mobile offline payment and member receipt, including invocation of print; physical printer output is not tested. Backend permissions, receipt ownership, concurrent settlement, duplicate UPI reference, and original fine preservation passed. Phase 8 complete within isolated CI; Phase 9 pending.

## Phase 9.1 decisions and evidence

- Phase 8.4 documentation [CI run 100](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47765289651) passed. Bounded new search endpoints for catalog, admin user management and librarian request history; migrated browse/manage/update books, Manage Users and Manage Requests screens. Existing list endpoints retain compatibility for dashboards, counter selectors and other existing workflows. Page size 12 default, maximum 50; page 1–1000; literal search up to 100 characters, allowlisted filters/sorts, unique ID sort tie-break, query time budget and supporting indexes. Offset pages stable for unchanged data, not snapshot-isolated under concurrent modifications. Case-insensitive substring search may scan data; no search cluster or additional dependencies. New book detail endpoint avoids loading whole catalog for editing. Candidate CI pending. Phase 9.2 not started.

- [CI run 101](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47766540805): smoke, audit and performance passed; all three browser jobs failed at fixture login, because the earlier recovery test changed the reused account password. Follow-up isolates the pagination member and explicitly checks login HTTP status. No production authentication changes; all regression assertions retained. Final CI pending.
