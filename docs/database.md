# Database

Four tables in PostgreSQL, managed by Prisma migrations in `prisma/migrations/`. The Company is the auth user (`users`): one login per Company. Everything else belongs to a Company, directly or through its Expense.

## Entity relationships

```mermaid
erDiagram
    users ||--o{ bank_accounts : "owns (CASCADE)"
    users ||--o{ expenses : "owns (CASCADE)"
    expenses ||--o{ payments : "settled by (CASCADE)"
    bank_accounts |o--o{ payments : "pays, once Made (RESTRICT)"

    users {
        int id PK
        varchar email UK "login"
        varchar name "Company name"
        text password "bcrypt hash"
        int token_version
        timestamp createdAt
        timestamp updatedAt
    }
    bank_accounts {
        int id PK
        int owner_id FK "users.id"
        varchar name
        decimal balance "12,2"
    }
    expenses {
        int id PK
        int owner_id FK "users.id"
        varchar description
        varchar supplier
        decimal amount "12,2, above 0"
        date date
        timestamp canceled_at "null unless Canceled; final"
    }
    payments {
        int id PK
        int expense_id FK "expenses.id"
        decimal amount "12,2"
        payment_status status "pending, approved, made, canceled"
        int bank_account_id FK "null until Made"
        timestamp created_at
        timestamp updated_at
    }
```

## What the database enforces

| Rule | How |
|---|---|
| One Active Payment per Expense | Partial unique index `one_active_payment_per_expense` on `payments(expense_id) WHERE status IN ('pending', 'approved')`. It's hand-written in the first migration because Prisma can't declare partial indexes, so always apply migrations with `prisma migrate deploy`, never `db push`. |
| Deleting a Company deletes its data | `bank_accounts.owner_id` and `expenses.owner_id` are `ON DELETE CASCADE`. |
| Deleting an Expense deletes its Payments | `payments.expense_id` is `ON DELETE CASCADE`. The app only allows it when every Payment is pending. |
| A Bank Account that paid a Made Payment can't be deleted | `payments.bank_account_id` is `ON DELETE RESTRICT`. The app refuses first with a message. |
| Only known states | `payments.status` is the enum `payment_status` (`pending`, `approved`, `made`, `canceled`). A Payment is only `canceled` together with its Expense. |
| Exact money | Every amount and balance is `DECIMAL(12,2)`; the app handles them as decimals, never floats. |
| Unique login | `users.email` is unique. |

Every other rule (who can Approve, when an Expense can be edited, and so on) runs in `app/lib/domain/`, inside one transaction with row locks. See [flows.md](flows.md#make-and-the-lock-order).

## Computed, never stored

| Value | Computed as |
|---|---|
| Outstanding amount | the Expense amount minus its Made Payments |
| Minimum Expense amount | its Made plus Approved Payments (an edit can't go below it) |
| Available balance | the sum of the Company's Bank Account balances minus its Approved Payments; may be negative (a shortfall) |
| Section | Paid → Approved → Partially paid → Pending approval, the first that applies |

The Expenses page loads every Expense with its Payments (and their Bank Accounts) in one query and computes all of these from that.
