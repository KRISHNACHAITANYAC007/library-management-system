# Library Management System

A full-stack campus library application for catalog management, member accounts, lending requests and circulation. Built with Node.js 22, Express 5, MongoDB/Mongoose, vanilla JavaScript, HTML and CSS.

**Status:** Unreleased Version 1.0 candidate. Automated acceptance tests passed in isolated CI. Production deployment and merge approval remain outstanding. The previous hosted demo is offline.

## Features

| Student / faculty | Librarian | Administrator |
| --- | --- | --- |
| Browse and search books | Manage catalog and stock | Manage accounts |
| Request issue/return | Approve/reject requests | View global borrowing history |
| Personal loans and fines | Monitor circulation | View reports |
| Notifications and sessions | Staff reports | Session management |

Server-side authorization is authoritative. Admin and librarian permissions are distinct.

## Quick start

Prerequisites: Node.js 22, npm, a transaction-capable MongoDB replica set and mongosh (or a suitable hosted development cluster).

```bash
git clone https://github.com/KRISHNACHAITANYAC007/library-management-system.git
cd library-management-system
git switch feature/completion
npm ci
```

Follow [local installation](docs/INSTALLATION.md) to initialize the database and configure secrets, then run npm start and open http://localhost:8000. Public registration creates students. See the installation guide for controlled staff setup. The frontend and API are served together; do not open individual HTML files directly.

## Architecture

```mermaid
flowchart LR
  Browser["HTML / CSS / JS"] --> Express["Express application"]
  Express --> Middleware["Session and role checks"]
  Middleware --> Controllers["API controllers"]
  Controllers --> Services["Circulation and fines"]
  Controllers --> Models["Mongoose models"]
  Services --> Models
  Models --> DB[("MongoDB replica set")]
```

```text
.github/workflows/  CI
docs/               Documentation and audit evidence
public/assets/      CSS, JavaScript and images
public/pages/       Role-specific and public pages
scripts/            Read-only inventory audit
src/config/         Runtime configuration
src/controllers/    HTTP handlers
src/db/             Database connection
src/middlewares/    Authentication, authorization and errors
src/models/         Schemas and indexes
src/routers/        API routing
src/services/       Circulation, fines and inventory audit
src/utils/          Validation and response helpers
tests/              Runtime, integration, browser, load and deployment
```

Legacy page and asset URLs remain supported.

## Verification

[CI run 114](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47787702430) passed all seven jobs: 114 Node test results (including four aggregate parents), three browser engines, 34 pages at three viewport widths, 1,000 populated-catalog reads across both APIs, isolated Docker recovery and zero npm audit findings at audit time. Final Phase 10.4 [CI run 116](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47790066795) passed all seven jobs and 116 Node test results, including expanded permission and full synthetic restore checks. See [final testing report](docs/FINAL_TEST_REPORT.md) for current evidence and limitations.

| Command | Scope |
| --- | --- |
| npm test | Runtime unit tests |
| npm run test:integration | Isolated MongoDB integration |
| npm run test:performance | Isolated catalog load |
| node --test tests/browser.test.mjs | Playwright browser tests |
| node --test tests/deployment.test.mjs | Isolated deployment checks |

Integration, performance, browser and deployment tests require the dedicated CI database; never use a live database.

## Documentation

- [Installation and test setup](docs/INSTALLATION.md)
- [Architecture](docs/ARCHITECTURE.md) and [business rules](docs/BUSINESS_RULES.md)
- [API reference](docs/API.md)
- [Deployment guide](docs/DEPLOYMENT_GUIDE.md), [readiness evidence](docs/DEPLOYMENT_READINESS.md) and [database migration](docs/DATABASE_MIGRATION.md)
- [Release notes](CHANGELOG.md), [testing report](docs/FINAL_TEST_REPORT.md) and [PR readiness](docs/RELEASE_REVIEW.md)
- [Master remediation tracker](docs/REMEDIATION.md) and [historical audit](docs/TESTING_AUDIT.md)

## Limitations

Actual production hosting, TLS, real-data migration, backup recovery, monitoring and broader device/security testing remain unverified. Online payment gateways, reservations and AI features are not implemented. Password recovery is verified in isolated Phase 7.1 CI and is disabled until trusted SMTP and origin configuration are provided. Processed requests leave the pending queue but are retained in request history (Phase 8.1 verified). Previously deleted requests cannot be recovered.

Do not commit secrets, tokens or database dumps. Keep new feature work separate from the remediation baseline.

## Password recovery (Phase 7.1 verified)

Enable `PASSWORD_RECOVERY_ENABLED=1` and configure `PUBLIC_ORIGIN`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM` privately. Production uses HTTPS links and authenticated SMTP over TLS. No real email is sent by CI; an isolated loopback fixture receives synthetic messages. See [feature completion tracker](docs/FEATURE_COMPLETION.md). [CI run 86](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47759449919) passed all six jobs. Actual delivery and deployment remain gates.

## Profile editing (Phase 7.2 verified)

All roles can edit their own name and username; administrators can edit non-admin accounts from Manage Users. Email (sign-in and recovery identity), roles and credentials are read-only in these flows. [CI run 88](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47760171551) passed all six jobs. See [feature tracker](docs/FEATURE_COMPLETION.md).

## Account status (Phase 7.3 verified)

Manage Users supports deactivation/reactivation of non-admin accounts. Outstanding loans and requests must be resolved before deactivation. Historical loans and notifications are retained; session/reset tokens are revoked. [CI run 90](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47761251763) passed all six jobs. See [feature tracker](docs/FEATURE_COMPLETION.md).

## Request history (Phase 8.1 verified)

Members see their own pending, approved, rejected and cancelled requests. Librarians can filter history and process only pending requests. Decisions retain timestamps, actor attribution and original book titles for new requests. [CI run 92](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47762048298) passed all six jobs. Historical deleted requests cannot be recovered.

## Counter circulation (Phase 8.2 verified)

Librarians can issue and return books for active students/faculty at the counter; matching pending requests are resolved atomically. Staff attribution and final fines are retained in borrowing history. [CI run 95](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47762933183) passed all six jobs. See [feature tracker](docs/FEATURE_COMPLETION.md).

## Book renewal (Phase 8.3 verified)

Members can request one 10-day extension per active, non-overdue loan. Librarians approve or reject through request history. Returns take priority and renewal never alters stock. [CI run 97](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47763959980) passed all six jobs. See [feature tracker](docs/FEATURE_COMPLETION.md).

## Offline fine settlement (Phase 8.4 verified)

Librarians record full finalized fines received by cash or external UPI; members view outstanding and paid totals and printable receipts. No online money collection. Use synthetic references in demos. [CI run 99](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47765019183) passed all six jobs. See [feature tracker](docs/FEATURE_COMPLETION.md).

## Catalog and management search (Phase 9.1 verified)

The catalog and key management screens use server-side search, filters, sorting and bounded pages. Existing list APIs are preserved for compatibility. [CI run 102](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47769971757) passed all six jobs. See [feature tracker](docs/FEATURE_COMPLETION.md).

## UI and accessibility (Phase 9.2 verified)

Shared responsive styling, keyboard navigation, form labels, page landmarks and accurate help content. [CI run 106](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47779914739) passed all six jobs, including automated checks across 34 pages at three viewport widths in all three browser engines. See [feature tracker](docs/FEATURE_COMPLETION.md) for verification scope and limitations.

## Docker (Phase 10.1 verified)

See [deployment guide](docs/DEPLOYMENT_GUIDE.md) for local Compose setup, persistent volumes and secret configuration. The local database is for development and isolated CI only, not production. The application image defaults to production; no live deployment has been performed.

[CI run 108](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47781277248) passed all seven jobs, including isolated Docker lifecycle and circulation persistence checks.

## Operational logging (Phase 10.2 verified)

Structured JSON logs, request correlation IDs, sanitized operation outcomes, database readiness and shutdown events. See [deployment guide](docs/DEPLOYMENT_GUIDE.md) and [feature tracker](docs/FEATURE_COMPLETION.md) for scope and verification.

[CI run 110](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47785040701) completed successfully with seven successful job conclusions, including privacy and Docker outage/recovery tests.

## Synthetic demo (Phase 10.3 verified)

An optional isolated local demo includes all four roles, a sample catalog, loan/request history, renewals, fines and a synthetic receipt. See [demo guide](docs/DEMO_GUIDE.md) for secure credential creation, setup, walkthrough and safe reset boundaries. No shared/default privileged passwords or automatic production seeding.

[CI run 113](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/47787195573) passed all seven jobs, including the demo backend, all three browser engines and separate Docker demo lifecycle.

## Release candidate (Phase 10.4)

Final release-gate tests and documentation are tracked in [FINAL_TEST_REPORT.md](docs/FINAL_TEST_REPORT.md) and [RELEASE_REVIEW.md](docs/RELEASE_REVIEW.md). Phases 1–10 are complete within isolated CI scope; the candidate is not deployed or merged. No live hosting readiness is claimed. Do not expose the local demo publicly.

## License

Project-owned source code is distributed under the [ISC License](LICENSE), consistent with package metadata and owner/collaborator consent. Third-party dependencies retain their own license and notice obligations. See [asset provenance](docs/ASSET_PROVENANCE.md) for current artwork and historical asset limitations. This license does not grant rights in third-party material or imply institutional endorsement.

Third-party npm inventory and reproducible attribution bundle: [dependency licensing](docs/THIRD_PARTY_LICENSES.md). The application Docker image includes the project license and generated npm notices; distribution of base images and other tools requires separate review.
