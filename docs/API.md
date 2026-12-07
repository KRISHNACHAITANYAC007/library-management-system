# API reference

Base: application origin (e.g. http://localhost:8000). Browser authentication uses same-origin HttpOnly cookies. API clients can send Authorization: Bearer <access-token>; cookie credentials take precedence. Refresh accepts a refresh cookie or JSON refreshToken. Do not log tokens.

JSON bodies use Content-Type: application/json; limit 16 KB. Standard success and failure envelopes:

```json
{"statusCode":200,"success":true,"data":{},"message":"Success"}
```
```json
{"statusCode":400,"success":false,"data":null,"message":"Invalid request data","errors":[]}
```

Access: Public = no access token; Auth = signed-in role, personal resources scoped to caller; Admin = admin only; Librarian = librarian only; Staff = admin or librarian. Admin does not inherit librarian-only permissions.

## Users and sessions

| Method | Path | Access | Body / response data | Success |
| --- | --- | --- | --- | --- |
| POST | /api/users/register | Public | fullName, username, email, password; student profile | 201 |
| POST | /api/users/login | Public | email, password; user and tokens, sets cookies | 200 |
| POST | /api/users/refresh-token | Refresh credential | refreshToken if no cookie; rotated tokens/cookies | 200 |
| POST | /api/users/logout | Auth | Revokes session, clears cookies | 200 |
| GET | /api/users/me | Auth | _id, fullName, username, email, role | 200 |
| PATCH | /api/users/me | Auth | fullName and/or username; safe profile | 200 |
| PATCH | /api/users/update/:id | Admin | fullName and/or username of non-admin user; safe profile | 200 |
| GET | /api/users/all-users | Admin | Safe user list including isActive | 200 |
| PATCH | /api/users/status/:id | Admin | isActive (boolean); safe account status | 200 |
| POST | /api/users/add | Admin | fullName, email, password, role; optional username | 201 |
| DELETE | /api/users/remove/:id | Admin | User ObjectId; blocks circulation history/pending requests | 200 |
| PATCH | /api/users/change-password | Auth | oldPassword, newPassword; revokes session | 200 |

Names max 120 characters, usernames max 80, email max 254; passwords min 8 characters and max 72 UTF-8 bytes. Roles: student, faculty, librarian, admin. Register/login/refresh are independently throttled. Login currently returns 404 for unknown account and 401 for incorrect password.

Profile editing accepts only `fullName` (120 characters maximum) and `username` (80 characters maximum, normalized lowercase). Empty edits, unknown fields, role/email/password/session/deactivation changes are rejected (400). Duplicate usernames return 409, including concurrent claims. Administrators can edit non-admin accounts; admin profiles are self-edit only. Email remains read-only because it is the sign-in and recovery identity. The last editor ID and timestamp are recorded internally without exposing credentials or audit metadata. Existing sessions remain valid for metadata-only changes; subsequent reads reflect the new name and username.

Account status: only administrators can deactivate/reactivate non-admin accounts using a strict boolean body. Repeating the current state is idempotent. Outstanding issued loans or pending requests prevent deactivation (409); resolve them first. Returned loans, notifications and user references remain intact. Existing documents without isActive are active by default. Deactivation and reactivation revoke access/refresh/reset tokens; inactive sign-in and protected API calls return 401, recovery requests retain the generic 202 response without sending a link. Invalid/used reset links return 400. Protected admin targets return 403; missing targets return 404. Legacy removal remains available only for active non-admin accounts without circulation references; the UI favors reversible deactivation. Account status version and last actor/time are private metadata.

## Password recovery

- POST /api/users/forgot-password (public): email; 202 generic response, identical for known/unknown valid emails, no token returned. Five requests per IP per 15 minutes, one new link per account per minute.
- POST /api/users/reset-password (public): token, newPassword; 200 on success, 400 for invalid/expired/used link or password validation, 429 throttled (12 attempts per IP per 15 minutes), 503 if recovery disabled. Existing access and refresh sessions revoked atomically. Links expire after 20 minutes. Only the SHA-256 digest is stored; a newer accepted request invalidates an earlier link. Links use a URL fragment and a configured origin, never the request Host header.

## Catalog

| Method | Path | Access | Body / response data | Success |
| --- | --- | --- | --- | --- |
| POST | /api/books/add-book | Librarian | Catalog fields below; created book | 201 |
| PATCH | /api/books/update-book/:bookId | Librarian | Nonempty subset of catalog fields | 200 |
| DELETE | /api/books/remove-book/:isbn_no | Librarian | Encoded ISBN; archive if no active loan/pending request | 200 |
| GET | /api/books/get-all-books | Auth | Nonarchived catalog | 200 |
| GET | /api/books/user-books | Auth | Books currently issued to caller | 200 |
| GET | /api/books/overdue-books | Staff | Overdue loan records | 200 |
| GET | /api/books/due-soon-books | Staff | Due-soon loan records | 200 |

Create requires title (max 300), author (max 200), unique isbn_no (max 100), branch (CSE, CE, IT, ME, EE, ECE, Other), publish_year (1 through next UTC year), totalCopies (nonnegative safe integer). Optional edition positive integer; coverImage string max 2048. Digit-only strings accepted for integer fields. availableCopies, archived and internal fields are not client-writable.

```json
{"title":"Algorithms","author":"Example Author","isbn_no":"DEMO-001","branch":"CSE","publish_year":2025,"edition":1,"totalCopies":3}
```

## Circulation

| Method | Path | Access | Body / response data | Success |
| --- | --- | --- | --- | --- |
| GET | /api/borrow/counter/members | Librarian | Active student/faculty IDs, names, usernames, roles | 200 |
| POST | /api/borrow/counter/issue | Librarian | memberId, bookId; record, resolvedRequestId | 201 |
| PATCH | /api/borrow/counter/return/:recordId | Librarian | memberId; record, resolvedRequestId | 200 |
| POST | /api/borrow/issue | Librarian | bookId, future dueDate string; caller's loan | 201 |
| PATCH | /api/borrow/return/:recordId | Librarian | Return caller's active loan | 200 |
| GET | /api/borrow/my-records | Auth | Personal loan history | 200 |
| GET | /api/borrow/my-issued | Auth | Personal active loans | 200 |
| GET | /api/borrow/my-overdue | Auth | Personal overdue loans | 200 |
| GET | /api/borrow/my-due-soon | Auth | Personal due-soon loans | 200 |
| GET | /api/borrow/issued-records | Librarian | Global active loans | 200 |
| GET | /api/borrow/all-records | Staff | Global history | 200 |
| GET | /api/borrow/overdue | Librarian | Global overdue loans | 200 |
| GET | /api/borrow/due-soon | Librarian | Global due-soon loans | 200 |

Counter endpoints accept only the listed ObjectId fields. Issue uses the server's 10-day loan period and stock/active-loan checks; return requires the selected member's active loan and finalizes overdue fine. Only active students/faculty are eligible. A matching pending request is approved and linked to the loan in the same transaction as stock, loan and one notification. No synthetic request is created when none exists. Competing approval/issue/return cannot duplicate stock changes. Legacy self-circulation endpoints retain their existing contracts. Loan fields: _id, user, book, issueDate, dueDate, returnDate, status, fine. Read endpoints populate book/user references as appropriate. Optional issuedBy/issuedByName/issueSource and returnedBy/returnedByName/returnSource identify the staff actor and request/counter/legacy source; older records may lack attribution. Approved requests may contain a loan ID. Use ISO 8601 dates. Members use requests, not direct issue/return. See [fine policy](BUSINESS_RULES.md).

## Requests

| Method | Path | Access | Body / response data | Success |
| --- | --- | --- | --- | --- |
| POST | /api/request/create | Auth | bookId, type issue/return/renew (renew also requires loanId); pending request | 200 |
| GET | /api/request/my | Auth | Own requests, populated books | 200 |
| DELETE | /api/request/cancel/:reqId | Auth | Mark own pending request cancelled (retain history) | 200 |
| GET | /api/request/all | Librarian | Requests with safe user/book projections | 200 |
| PATCH | /api/request/handle | Librarian | reqId, status approved/rejected | 200 |

Requests are retained with pending, approved, rejected or cancelled status. Approval/rejection and notification creation are atomic with circulation; cancellation retains the record without a staff notification. Terminal decisions cannot be repeated. Failed approval preserves the pending request. Both GET request endpoints accept optional ?status=pending|approved|rejected|cancelled; omitting it returns all history (newest first). Records include bookTitle snapshot, decidedAt, decidedBy, decidedByName and decidedByRole when available. Legacy records may lack metadata; no fabricated historical decisions. Staff attribution excludes credential fields. Issue requires no active loan for that book; return requires an active loan. Approval sets due date server-side.

## Notifications, reports and health

| Method | Path | Access | Response data | Success |
| --- | --- | --- | --- | --- |
| GET | /api/notification/loadNotifications | Auth | Own notifications | 200 |
| PATCH | /api/notification/:id | Auth | Mark own notification read | 200 |
| GET | /api/dashboard/stats | Staff | totalUsers, totalLibrarians, totalBooks, issuedBooks, overdueBooks, activeFines, pendingRequests, activity | 200 |
| GET | /health/live | Public | status: ok | 200 |
| GET | /health/ready | Public | status: ready/unavailable | 200/503 |

Health responses do not use the standard envelope. activity includes up to ten recent loan events. activeFines sums active overdue loans, not payment revenue. totalBooks counts catalog records, not copies.

## Errors

400 invalid data/malformed JSON; 401 missing/invalid session; 403 role/ownership/origin denial; 404 missing resource/API; 409 duplicate/conflicting state; 413 oversized body; 429 throttle; 500 sanitized internal failure. Foreign notification IDs return 404. Use HTTP statuses rather than message strings as the machine contract. No API version prefix or pagination yet.

### Renewals (Phase 8.3)
POST `/api/request/create` accepts `{bookId,type:"renew",loanId}` for the member's own active loan (student/faculty only). One approved renewal per loan; due date extends by 10 days from its previous due date. Pending renewals and returns are mutually exclusive; cancel the conflicting request first. Overdue, duplicate, stale and already renewed loans are rejected. Approval via existing `/api/request/handle` rechecks eligibility in a transaction; failure leaves the request pending for cancellation or rejection. Physical return cancels a pending renewal atomically and notifies the member. Request history retains loan ID, previousDueDate, renewedDueDate, decision metadata and cancellation reason; loan records expose renewalCount (legacy defaults to zero). No stock mutation on renewal. Existing issue/return contracts unchanged.

### Offline fine settlement (Phase 8.4)
- GET `/api/borrow/fines` (librarian): finalized positive fines with payment metadata and minimal member/book information.
- POST `/api/borrow/fines/:recordId/settle` (librarian): `{method:"cash"}` or `{method:"upi",reference:"123456789012"}`; 201 receipt. The amount is the stored finalized fine, never supplied by the client. 400 invalid fields/reference, 404 missing loan, 409 already paid, unfinalized/zero fine or duplicate UPI reference. Unique receipt ID and unique nonempty UPI reference are indexed. Payment, staff attribution and member notification commit atomically.
- GET `/api/borrow/fines/:recordId/receipt` (owner or librarian): recorded receipt; 404 if absent or unauthorized. Existing record endpoints include optional payment metadata. Accruing, finalized outstanding and paid totals are separate. Offline recording only, no payment provider verification, partial payment or refund. Inactive members may settle at the counter; cannot log in until reactivated.

### Bounded search (Phase 9.1)
New authenticated GET endpoints return the standard array `data` plus `pagination: {page,limit,total,totalPages}`. All accept `q` (literal case-insensitive text, max 100 characters), `page` (1–1000), `limit` (1–50, default 12), and an allowlisted `sort`. Invalid, repeated, unknown or structured query values return 400. Empty results have totalPages 0. Sorting uses an ID tie-breaker; changes between requests may shift offset pages. Search/count queries have a three-second database budget. Existing list endpoints retain their original array contracts for compatibility.
- `/api/books/search`: title, author, ISBN, exact numeric edition or full ID; optional branch (CSE, CE, IT, ME, EE, ECE, Other), availability (available/unavailable); sort title (default), titleDesc, author, year, availability. Archived books excluded.
- `/api/books/detail/:id`: authenticated active-catalog lookup by ID; 400 malformed, 404 missing/archived.
- `/api/users/search`: admin only, non-admin users; name, username, email or full ID, role (student/faculty/librarian), status (active/inactive); sort name (default), nameDesc, newest. Safe projection.
- `/api/request/search`: librarian only; request title snapshot, current book/member names, username, ISBN, type/status and actor name; filters status (pending/approved/rejected/cancelled), type (issue/return/renew); sort newest (default), oldest. Credential fields excluded. Omit filters to include all values.
