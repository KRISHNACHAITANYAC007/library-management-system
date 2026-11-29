# Library Management System

A full-stack course project for managing a library catalog and circulation. Express serves the web interface and API, and MongoDB stores application data.

[Hosted frontend](https://lms-nitkkr-library.netlify.app/)

## What the project covers

- Catalog search and book management for authorized library staff.
- Role-specific workflows for administrators, librarians, and library users.
- Borrowing and returns, including due-soon and overdue records.
- JWT-based sessions and bcrypt password hashing.

## Run locally

Install Node.js and npm, and make a MongoDB instance available. From the repository root, install dependencies with `npm ci`. Create a local `.env` file with the following settings.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Connection string for your local or development database |
| `ACCESS_TOKEN_SECRET` | Private signing secret for access tokens |
| `ACCESS_TOKEN_EXPIRY` | Access-token lifetime, for example `15m` |
| `REFRESH_TOKEN_SECRET` | Separate private signing secret for refresh tokens |
| `REFRESH_TOKEN_EXPIRY` | Refresh-token lifetime, for example `7d` |
| `PORT` | Optional server port. Defaults to `8000`. |
| `CORS_ORIGIN` | Frontend origin if serving the frontend separately |

Keep `.env` out of version control. Start the server with `npm start` or use `npm run dev` for automatic restarts during development. Express serves static assets from `public/` and mounts the API under `/api/`.

## API overview

| Route group | Responsibility |
| --- | --- |
| `/api/users` | User accounts and sessions |
| `/api/books` | Catalog and book management |
| `/api/borrow` | Circulation and borrowing records |
| `/api/request` | Requests |
| `/api/notification` | Notifications |

For a manual check, start the server against a development database, sign in with a test account, and verify catalog search and borrowing records. Use a librarian test account to check the catalog-management workflow. The current `npm test` script is a placeholder.
