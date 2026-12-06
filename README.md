# Expense and Payment tracker

A Company signs in, records its **Expenses** and settles each one with **Payments**. A Payment goes from pending to **Approved**, then to **Made** or **Canceled**. Approving holds the amount against the Company's **Available balance**; Making debits one chosen **Bank Account**.

Built with Next.js (App Router route handlers), Prisma 7 and Postgres.

## Run it locally

```bash
yarn install
# .env needs DATABASE_URL (Postgres) and JWT_SECRET
yarn db:deploy     # apply migrations
yarn db:seed       # demo Company and its Bank Accounts (safe to run again)
yarn dev
```

Sign in at http://localhost:3000/login with **demo@example.com** / **demo-password**. The seed gives the demo Company three Bank Accounts: Checking 5000.00, Savings 12000.00, Petty Cash 300.00.

## Tests

```bash
yarn test
```

The tests run against a separate database: `TEST_DATABASE_URL` if set, otherwise your `DATABASE_URL` with `_test` added to the database name. The setup creates that database if it's missing, applies the migrations, and empties its tables before each test. It never touches the development database.

## Glossary

| Term | Meaning |
|---|---|
| **Company** | The organization that signs in (the `User` model). It sees only its own data. |
| **Expense** | A cost the Company incurred: description, supplier, amount (above 0), date. It can be Canceled once; a Canceled Expense is final. |
| **Payment** | Money paid toward one Expense: pending → Approved → Made or Canceled. |
| **Active Payment** | A pending or Approved Payment. An Expense has at most one; the database enforces this with a partial unique index. |
| **Available balance** | Sum of the Company's Bank Account balances minus its Approved Payments. It may be negative (a shortfall). |
| **Outstanding amount** | The Expense amount minus its Made Payments. |

**Sections.** Each Expense sits in the first section that applies: **Canceled** (the Expense was Canceled), **Paid** (Made Payments cover the amount), **Approved** (it has an Approved Payment), **Partially paid** (some Made, some still outstanding), **Pending approval** (anything else). The **Canceled** tab lists every cancelation: Canceled Expenses and Canceled Payments, newest first.

## Rules

| Action | Allowed when |
|---|---|
| Approve Expense | no Active Payment; Expense not Paid; 0 < amount ≤ Outstanding amount; amount ≤ Available balance. Creates the Payment already Approved |
| Pay (API only) | no Active Payment; Expense not Paid; amount > 0 |
| Edit / delete Payment | Payment is pending (edit: amount > 0) |
| Approve Payment | pending; amount ≤ Outstanding amount; amount ≤ Available balance |
| Make | Approved; the Bank Account is the Company's own and its balance alone covers the amount |
| Cancel | Approved. Releases the hold, changes no balance, final |
| Edit Expense | not Paid, not Canceled; new amount ≥ Made + Approved |
| Delete Expense | not Canceled; every Payment on it is pending (they're deleted with it) |
| Cancel Expense | not Paid and not already Canceled. Its Active Payment is Canceled with it (releasing any hold); Made Payments stay. Final: a Canceled Expense can't be edited, deleted, approved or paid |
| Add Bank Account | name required; balance defaults to 0.00 |
| Edit Bank Account | balance only; may make the Available balance negative |
| Delete Bank Account | it has no Made Payments; may make the Available balance negative |

Every refusal returns HTTP 400 with a `message`, and the page shows it.

## Docs

- [docs/flows.md](docs/flows.md): the Expense-to-Paid flowchart, the Payment states, how sections are decided, and the lock order inside a Make.
- [docs/database.md](docs/database.md): the ER diagram, what the database enforces, and the values computed rather than stored.
- The glossary and rules are in the sections above.

## Code layout

- `app/lib/domain/`: every business rule. `expense.ts` (sections, amounts, Expense actions), `payment.ts` (the Payment lifecycle), `balance.ts` (Available balance, Bank Accounts), `locks.ts` (row locks).
- `app/api/<module>/<action>/route.ts`: thin route handlers. Each one checks the session, validates the body, calls one domain function, and maps errors to a status: invalid input or a refused rule → 400, not signed in → 401, another Company's record → 404, anything else → 500.
- `app/bank-accounts/`, `app/expenses/`, `app/login/`: client pages that call the API, styled by `app/globals.css`. `app/lib/format.ts` formats money and dates for display.

Each Payment step runs in one transaction and locks rows in a fixed order (the Company's Bank Accounts, then the Expense, then the Payment), then re-reads the Payment before checking it. Two requests acting on the same Payment can't both succeed, and two Approvals can't spend the same money.

## API

All routes need the auth cookie (401 otherwise). Records belonging to another Company return 404. Mutations are `POST` with a JSON body; other methods return 405.

| Route | Body | Purpose |
|---|---|---|
| `POST /api/auth/register` | `{ name, email, password }` | Create a Company |
| `POST /api/auth/login` | `{ email, password }` | Sign in (sets the cookie) |
| `POST /api/auth/logout` | | Sign out |
| `GET /api/auth/me` | | The signed-in Company |
| `GET /api/bank_accounts/get` | | Bank Accounts and the Available balance |
| `POST /api/bank_accounts/add` | `{ name, balance? }` | Add a Bank Account (balance defaults to 0.00) |
| `POST /api/bank_accounts/edit` | `{ id, balance }` | Edit a balance |
| `POST /api/bank_accounts/delete` | `{ id }` | Delete a Bank Account with no Made Payments |
| `GET /api/expenses/get` | | Expenses with section, amounts and allowed actions; Canceled Payments; Available balance |
| `POST /api/expenses/add` | `{ description, supplier, amount, date }` | Create an Expense |
| `POST /api/expenses/edit` | `{ id, description, supplier, amount, date }` | Edit an Expense |
| `POST /api/expenses/delete` | `{ id }` | Delete an Expense |
| `POST /api/expenses/approve` | `{ id, amount }` | Approve in one step: creates an Approved Payment |
| `POST /api/expenses/cancel` | `{ id }` | Cancel an Expense (final); cancels its Active Payment too |
| `POST /api/payments/add` | `{ expenseId, amount }` | Pay: a pending Payment (two-step flow; the page uses `expenses/approve`) |
| `POST /api/payments/edit` | `{ id, amount }` | Edit a pending amount |
| `POST /api/payments/delete` | `{ id }` | Delete a pending Payment |
| `POST /api/payments/approve` | `{ id }` | Approve a pending Payment |
| `POST /api/payments/make` | `{ id, bankAccountId }` | Make from a Bank Account |
| `POST /api/payments/cancel` | `{ id }` | Cancel |
| `GET /api/health` | | Database check |

Amounts are strings with up to two decimals (`"125.50"`) and are handled as decimals throughout, never floats.

## Deploy

Any Node host with Postgres works (for example Vercel + Neon, or Render + Render Postgres).

- **Environment:** `DATABASE_URL`, `JWT_SECRET`
- **Build:** `yarn install && yarn prisma generate && yarn db:deploy && yarn db:seed && yarn build`
- **Start:** `yarn start`
