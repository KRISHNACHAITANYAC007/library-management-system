# Library Management System

A full-stack course project for managing a library catalog and circulation. Express serves the web interface and API, and MongoDB stores application data.

The previous hosted demo is offline. Use the local setup below.

## What the project covers

- Catalog search and book management for authorized library staff.
- Role-specific workflows for administrators, librarians, and library users.
- Borrowing and returns, including due-soon and overdue records.
- JWT-based sessions and bcrypt password hashing.

## Run locally

Install Node.js 22 and npm, and make a MongoDB replica set (or Atlas cluster) available. Transactions require a replica set; a standalone MongoDB instance is not supported. For local development, start MongoDB with `mongod --replSet rs0 --bind_ip 127.0.0.1` and initialize once using `mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'`. Use an existing data directory if migrating a backed-up local database. See `docs/DATABASE_MIGRATION.md` before using an existing database. From the repository root, install dependencies with `npm ci`. Copy `.env.example` to `.env` and replace its placeholder values.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Connection string for your local or development database |
| `ACCESS_TOKEN_SECRET` | Private signing secret for access tokens |
| `ACCESS_TOKEN_EXPIRY` | Access-token lifetime, for example `15m` |
| `REFRESH_TOKEN_SECRET` | Separate private signing secret for refresh tokens |
| `REFRESH_TOKEN_EXPIRY` | Refresh-token lifetime, for example `7d` |
| `PORT` | Optional server port. Defaults to `8000`. |
| `CORS_ORIGIN` | Frontend origin if serving the frontend separately |

Keep `.env` out of version control. Start the server with `npm start` or use `npm run dev` for automatic restarts during development. Open http://localhost:8000 (or your configured port). Express serves the frontend and API from the same origin. The staff reports page uses live circulation statistics. Fine views show accrued and recorded fines; online payment is not implemented.

## Repository structure

```text
public/
  assets/
    css/          Shared styles
    js/           Shared API client and frontend helpers
    images/       Logos, gallery images and book-cover assets
  pages/
    home/         Landing page
    auth/         Login and registration
    admin/        Administration and user management
    catalog/      Book search and catalog management
    circulation/  Borrowing and request workflows
    librarian/    Librarian dashboard and reports
    member/       Student/faculty dashboard and personal records
src/
  controllers/    Request handlers
  db/             MongoDB connection
  middlewares/    Authentication and authorization
  models/         Mongoose schemas
  routers/        Express API routes
  utils/          Shared response and error utilities
```

Express serves the grouped HTML pages at their original URLs (for example, `/login.html` and `/book_search.html`). Shared assets use `/assets/css/`, `/assets/js/` and `/assets/images/`; existing root-level asset URLs remain supported for compatibility. Start the Express server rather than opening individual HTML files directly.

## API overview

| Route group | Responsibility |
| --- | --- |
| `/api/users` | User accounts and sessions |
| `/api/books` | Catalog and book management |
| `/api/borrow` | Circulation and borrowing records |
| `/api/request` | Requests |
| `/api/notification` | Notifications |

For a manual check, start the server against a development database, sign in with a test account, and verify catalog search and borrowing records. Use a librarian test account to check the catalog-management workflow. Run `npm test` for configuration unit tests; integration and performance tests require the isolated CI replica set. See `docs/DEPLOYMENT_READINESS.md` for production requirements. Production requires an HTTPS same-origin frontend, distinct strong signing secrets and explicit PUBLIC_ORIGIN. Local HTTP development uses non-Secure HttpOnly SameSite=Lax cookies; production cookies are Secure.
