# Library Management System — testing and remediation audit

Baseline: 9b8fbd3e2ab4e06cf48c4f021b16fefe7e70c04d (cleanup branch), 2026-12-07.
Historical baseline CI: https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47748511853

**Historical baseline audit.** Findings describe the pre-remediation state. See [FINAL_TEST_REPORT.md](FINAL_TEST_REPORT.md) and [REMEDIATION.md](REMEDIATION.md) for current evidence.

## Runtime-confirmed application defects

| ID | Priority | Finding |
| --- | --- | --- |
| SEC-01 | Critical | Borrowing can bypass librarian approval. |
| SEC-03 | Critical | Borrowing history access is not properly scoped. |
| SEC-04 | Critical | Sensitive credential fields appear in borrowing-record responses. |
| DB-01 | High | Concurrent approval can issue more than one copy for one request. |
| DB-03 | High | Failed borrowing with invalid due date changes inventory. |
| DB-04 | Medium | Requests accept nonexistent book references. |
| VAL-01 | High | Fractional copy counts are accepted. |
| VAL-02 | High | Available copies can exceed total copies. |
| VAL-03 | Medium | Malformed email accepted at registration. |
| VAL-04 | High | Single-character passwords accepted at registration. |
| LOG-01 | High | Staff and member overdue fines disagree (6 vs 20 in fixture). |
| API-01 | Medium | Validation errors return HTML instead of the JSON API contract. |

All defects reproduced in isolated CI; no production testing. Failed parent-test cleanup after an unauthorized loan is a consequence of an existing defect, not counted separately.

## Other confirmed findings

- Four unresolved navigation destinations: about_us.html, contact-us.html, help.html, overdue_books.html.
- npm audit reports nine findings in the full dependency tree (2 critical, 4 high, 3 moderate); production-only audit reports five (2 critical, 2 high, 1 moderate), a subset, not additive. Review the audit job for package advisories and update compatible dependencies before deployment.
- Reports page requires an unimplemented dashboard API (documented in README).
- npm test remains a placeholder; CI invokes node --test directly.

## Code-review findings and open questions (not independently runtime-confirmed)

| ID | Finding / verification needed |
| --- | --- |
| SEC-02 | Server-defined due-date policy instead of accepting member-supplied dates. |
| SEC-05 | Global user listing should project safe fields only. |
| SEC-06 | Restrict book updates to explicitly permitted fields. |
| SEC-07 | Global due-soon and overdue records need role checks. |
| SEC-08 | Request listings should project safe user fields. |
| SEC-09 | Login rate limiting and password change/session revocation need review. |
| SEC-10 | Frontend login logs the full response; remove token-bearing console output. |
| SEC-11 | Access tokens survive logout until expiry; decide and document revocation policy. |
| SEC-12 | Refresh rotation uniqueness and concurrent refresh behavior need review. |
| DB-02 | Concurrent returns may restore inventory multiple times. |
| DB-05 | Duplicate active loans may be allowed through approval workflow. |
| DB-06 | User deletion and book deletion can leave orphaned historical references. |
| DB-07 | Request, record, inventory and notification changes need atomic consistency. |
| LOG-02 | Fine rounding and timezone policy differ; choose one policy. |
| UI-06 | Verify image field consistency across frontend pages. |
| UI-07 | Login help and forgot-password links are placeholders. |
| UI-08 | Verify expired session UX and clearing localStorage on logout. |
| CONFIG-01 | Validate required environment values at startup; document deployment settings. |
| TEST-01 | Expand browser tests to staff/admin, search, borrowing, errors and responsive layouts. |
| TEST-02 | Verify concurrent returns and duplicate active loans; previous test commit was blocked. |
| TEST-03 | Validate performance with populated data and representative load. |
| DEP-01 | Live deployment, HTTPS, production database and operational monitoring unverified. |

## Master checklist (scope-limited)

| Area | Status |
| --- | --- |
| 1. Repository structure | Cleanup branch prepared; main unchanged |
| 2. Dependencies and server startup | Startup passed; dependency audit separately failed |
| 3. Database connectivity | Passed in CI |
| 4. Frontend page availability | 26 pages served; four navigation links broken |
| 5. Authentication basics | Passed |
| 6. Book CRUD operations | Basic flow passed; validation defects |
| 7. Borrowing and return workflow | Basic flow passed; authorization and consistency defects |
| 8. Notifications and requests | Basic flow passed |
| 9. Security and authorization | Defects confirmed |
| 10. Database transaction consistency | Defects confirmed |
| 11. Input and quantity validation | Defects confirmed |
| 12. Concurrent approvals and returns | Approval defect confirmed; returns unverified |
| 13. Fine calculation | Inconsistent fine confirmed |
| 14. Session and token lifecycle | Basic refresh/logout passed; revocation/rotation edge cases open |
| 15. Error handling | JSON contract defect confirmed |
| 16. Browser UI | Chromium registration/login/member dashboard passed; other flows open |
| 17. Dependency audit | Failed |
| 18. Performance | Small local catalog baseline passed: 20 requests, concurrency 5, median 10 ms, p95 15 ms |
| 19. Configuration and deployment | Static configuration reviewed; live deployment unverified |
| 20. Consolidated audit report | Complete for current evidence; not exhaustive |

## Remediation order

1. Protect credentials and enforce server-side role and ownership checks.
2. Patch dependencies with compatible updates; verify lockfile and rerun audits.
3. Ensure transactional/atomic borrowing, returning and request processing; prevent duplicate active loans and repair inventory invariants. MongoDB multi-document transactions require appropriate replica-set configuration, including CI.
4. Enforce server-side validation, safe field allowlists and referential integrity.
5. Centralize fine policy and JSON error handling.
6. Harden sessions, frontend workflows and navigation; implement or remove unsupported reports/help features.
7. Expand tests, rerun all CI jobs, document production deployment, review PR before merging.

No application fixes or merge authorized by this audit. Existing red regression tests should be retained. Do not deploy with confirmed security defects. Production readiness is not established.
