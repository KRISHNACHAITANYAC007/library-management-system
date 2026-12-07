# Installation and local verification

## Prerequisites and database

Use Node.js 22, npm, MongoDB 7 (CI baseline), mongosh and a fresh development database. MongoDB transactions require a replica set. For existing data follow [migration instructions](DATABASE_MIGRATION.md) before starting.

For a new local Docker database bound to loopback:

```bash
docker run -d --name library-dev-mongo -p 127.0.0.1:27017:27017 -v library-dev-data:/data/db mongo:7 --replSet rs0 --bind_ip_all
docker exec library-dev-mongo mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'
docker exec library-dev-mongo mongosh --eval 'db.hello().isWritablePrimary'
```

Wait for true; initiate only once on an uninitialized replica set. Alternatively use a locally configured mongod or an Atlas development cluster. Never expose this unauthenticated local container externally.

## Environment and startup

Copy .env.example to .env (PowerShell: Copy-Item .env.example .env; POSIX: cp .env.example .env). Generate two different secrets by running the following twice, then place them in the private environment file.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

| Variable | Development value / purpose |
| --- | --- |
| MONGODB_URI | mongodb://127.0.0.1:27017/library?replicaSet=rs0 |
| PORT | 8000 |
| NODE_ENV | development |
| ACCESS_TOKEN_SECRET | Generated secret |
| REFRESH_TOKEN_SECRET | Different generated secret |
| ACCESS_TOKEN_EXPIRY | 15m |
| REFRESH_TOKEN_EXPIRY | 7d |
| TRUST_PROXY | 0 |
| PUBLIC_ORIGIN | Optional locally; exact HTTPS origin in production |
| CORS_ORIGIN | Optional development origin; production must match PUBLIC_ORIGIN |

```bash
npm ci
npm start
```

Open http://localhost:8000. npm run dev enables Node watch mode. /health/live and /health/ready check service and database availability.

## Accounts

Registration creates students. There are no default administrator credentials. For a fresh local database, register an account you control, then have the authorized database operator set that exact account's role to admin using the database administration interface. Verify database and account identity first. Sign in again and use Add User to create separate librarian/faculty accounts. Never promote arbitrary accounts or use production passwords for development.

## Tests

npm test runs runtime unit tests without a DB. Integration, performance, browser and deployment tests deliberately require mongodb://127.0.0.1:27017/library_ci?replicaSet=rs0 and isolated CI secrets. Follow .github/workflows/smoke.yml, using a fresh database for each job. Never use your normal development or production data. Browser setup uses npm install --no-save --package-lock=false playwright and npx playwright install chromium (Linux CI uses --with-deps). BROWSER_ENGINE selects chromium, firefox or webkit.

## Troubleshooting

- Startup failure: check replica-set primary, URI, distinct signing secrets, token units and unique indexes.
- Login failure: use the Express-served page at the configured origin, not file URLs.
- 403: check role and origin. Admin and librarian privileges are distinct.
- 503 readiness: investigate database availability.
- Inventory problems: stop writers and perform the [read-only audit](DATABASE_MIGRATION.md).
