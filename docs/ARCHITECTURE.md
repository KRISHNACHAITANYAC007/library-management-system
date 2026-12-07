# Architecture and data model

A single Express process serves static HTML and JSON APIs. The shared browser script calls same-origin /api routes. Middleware performs request limits, session/role validation and origin checks. Controllers validate input and orchestrate models and services.

| Component | Responsibility |
| --- | --- |
| src/index.js | Validate runtime, connect DB, listen, graceful shutdown |
| src/app.js | Static/legacy URLs, headers, CORS, API, health routes |
| src/config/runtime.js | Environment, cookies, browser-origin policy |
| src/middlewares | Session, role, throttle and error handling |
| src/controllers | HTTP contracts and domain orchestration |
| src/services/circulation.service.js | Transactions, locks and inventory mutations |
| src/services/fine.service.js | Fine and loan-duration policies |
| src/services/inventoryAudit.service.js | Read-only consistency audit |
| src/models | Schemas and indexes |

```mermaid
erDiagram
  USER ||--o{ BORROW_RECORD : borrows
  BOOK ||--o{ BORROW_RECORD : referenced_by
  USER ||--o{ REQUEST : submits
  BOOK ||--o{ REQUEST : requested
  USER ||--o{ NOTIFICATION : receives
```

| Entity | Fields and constraints |
| --- | --- |
| User | Unique normalized email/username, fullName, bcrypt password hash, role, sessionId, refreshToken, circulationVersion, account status/version and hashed reset credentials |
| Book | Unique ISBN, title, author, edition, branch, publish_year, coverImage, totalCopies, availableCopies, archived, circulationVersion |
| BorrowRecord | User/book, issueDate, dueDate, returnDate, status issued/returned, fine, staff attribution, renewal count and optional offline payment receipt; unique active user/book pair |
| Request | User/book, issue/return/renew type, status, decision and actor snapshots, optional loan and renewal dates; unique pending user/book/type |
| Notification | User, message, read flag, timestamps |

References use ObjectIds. Transaction logic protects normal writes; MongoDB does not provide relational foreign keys. Books are archived to preserve history; users with circulation history or pending requests cannot be deleted.

## Transaction flow

```mermaid
sequenceDiagram
  participant M as Member
  participant A as API
  participant L as Librarian
  participant D as MongoDB
  M->>A: Submit issue request
  A->>D: Validate and create pending request
  L->>A: Approve
  A->>D: Begin transaction and claim request
  A->>D: Lock book/user and verify stock
  A->>D: Create loan, reconcile stock, create notification
  A->>D: Commit together
  A-->>L: Success
```

Failure rolls back all transaction writes, including transition of the pending request. Return approval settles the fine and reconciles stock atomically. Available copies equal total copies minus active loans. Partial unique indexes back loan/request uniqueness. Approved loans normally last ten elapsed days; direct librarian self-issue accepts a future due date.

## Sessions and security

Registration creates students. Login verifies bcrypt passwords and establishes one active session per account. Protected routes check JWT session identifiers against the user record. Refresh rotation conditionally changes the stored token; concurrent refresh tests verify one winner. Logout/password changes revoke sessions. Login/refresh responses retain tokens for API clients; browsers use HttpOnly cookies and should not persist/log tokens. Production cookies are Secure and SameSite=Lax. Browser writes require trusted origin. Auth throttling is bounded per process and endpoint. Frontend page guards are convenience, not authorization.

## Operational constraints

Replica-set/sharded transactions and index initialization are required. Health readiness checks a writable primary or mongos and fails during shutdown drain. A single trusted reverse proxy may be configured explicitly. Distributed rate limits and broader load testing remain future work; bounded catalog/user/request search coexists with legacy list endpoints; dashboard counts are separate reads, not a transactional snapshot. See [API](API.md), [business rules](BUSINESS_RULES.md) and [deployment guide](DEPLOYMENT_GUIDE.md).

## Local operations

The non-root multi-stage image, local replica-set Compose and separate optional demo profile are documented in [deployment guide](DEPLOYMENT_GUIDE.md). JSON operational logs use fixed event categories, route templates and random request IDs, excluding user and credential data. The explicit demo seed uses a separate database and transactional version marker, never automatic startup seeding. No microservices or new monitoring infrastructure are required.
