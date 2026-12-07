# Local synthetic demo

Use this disposable, loopback-only demo for a portfolio walkthrough on your own machine. This is not a public multi-user sandbox. Never share administrator or librarian passwords publicly, reuse real passwords, use real student records, or connect this project to a production database. Use Docker Compose v2, Node 22 and OpenSSL in a POSIX shell (WSL on Windows).

## 1. Prepare dedicated secrets

From the repository root, create a new dedicated directory. Do not overwrite existing credentials; the following shell block refuses to continue if the directory already exists.

```sh
(umask 077
mkdir .secrets 2>/dev/null || test -d .secrets
mkdir .secrets/demo || exit 1
openssl rand -hex 32 > .secrets/demo/access_token
openssl rand -hex 32 > .secrets/demo/refresh_token
node --input-type=module -e 'import {randomBytes} from "node:crypto"; import {writeFileSync} from "node:fs"; writeFileSync(".secrets/demo/demo-passwords.json", JSON.stringify(Object.fromEntries(["student","faculty","librarian","admin"].map(r=>[r,randomBytes(24).toString("hex")]))), {mode:0o600});'
chmod 0444 .secrets/demo/*
)
```

The enclosing directory is private (0700); local Compose bind-mounted files need to be readable by container UID 1000. Do not commit, publish, paste into chat, or copy the secret files into images. Read the password file locally using a trusted editor. Each password is distinct. The seed-only container receives the password file; the normal application receives only signing secret files.

## 2. Seed and start

Use a dedicated project name, port and secrets directory every time. The ordinary compose.yaml remains unchanged.

```sh
export COMPOSE_PROJECT_NAME=library_demo
export LIBRARY_PORT=8001
export LIBRARY_SECRET_DIR=./.secrets/demo
export LIBRARY_DEMO_PASSWORD_FILE=./.secrets/demo/demo-passwords.json
export DEMO_CONFIRM=SEED_DISPOSABLE_LIBRARY_DEMO
docker compose -f compose.yaml -f compose.demo.yaml --profile demo build app demo-seed
docker compose -f compose.yaml -f compose.demo.yaml run --rm demo-seed
docker compose -f compose.yaml -f compose.demo.yaml up -d --wait app
unset DEMO_CONFIRM
```

Open http://127.0.0.1:8001/login.html. The seed runs only via explicit command and requires NODE_ENV development/test, an exact local library_demo replica-set URI, the confirmation and a four-role password JSON file. It rejects any unexpected collection or nonempty unmarked database. A version marker and all data commit together in a single transaction; repeat seeding returns already_seeded without changing data. Run the first seed before starting the app; do not run concurrent writes during initial seeding. A changed or incomplete marked dataset is not repaired automatically.

## 3. Accounts and walkthrough

| Role | Synthetic login email | Suggested demonstration |
|---|---|---|
| Student | student@library-demo.invalid | Two active loans, overdue return and pending renewal, finalized unpaid and paid fines, receipt |
| Faculty | faculty@library-demo.invalid | Approved renewal, pending issue, rejected/cancelled request history |
| Librarian | librarian@library-demo.invalid | Approve or reject pending requests, counter circulation, record offline fine, manage books |
| Administrator | admin@library-demo.invalid | Manage accounts, status changes and reports |

Passwords are never hard-coded. The database contains 12 sample books with fictional DEMO identifiers, 5 loans, 13 request records, 5 notifications and a synthetic paid receipt. Dates are relative to the initial seed time; due/overdue status changes with time. No real money is collected or payment references generated. Password recovery is disabled in local Compose. Use trusted local viewers only; logout after each role.

## 4. Stop and reset safely

```sh
docker compose -f compose.yaml -f compose.demo.yaml stop
docker compose -f compose.yaml -f compose.demo.yaml up -d --wait app
```

These preserve the dataset. To keep the old demo and get a fresh one, choose a new dedicated project name and unused port, create a new private secret directory and repeat setup. This is the recommended non-destructive reset. If deliberately discarding the old demo, first verify the exact project and volumes with docker compose ps and docker volume ls; back up anything worth keeping. Only if COMPOSE_PROJECT_NAME is the disposable library_demo project created above, run docker compose -f compose.yaml -f compose.demo.yaml --profile demo down -v. This deletes all volumes belonging to that project, including user changes. Never run it against ordinary development or production. Retain existing secrets securely or generate fresh ones in a new directory. Reseed only after verifying the new dedicated database is empty. No automatic reset endpoint or CLI exists.

## Limits

Local MongoDB is unauthenticated and reachable from authorized containers/host administrators; it is not production-ready. Strict URI and database checks reduce accidental mis-targeting but cannot identify a production database maliciously forwarded to the exact local endpoint. Never proxy production databases to it. Actual public demo isolation, shared multi-user access and production infrastructure are outside this phase.
