# Flows

How an Expense gets paid, how a Payment moves between states, how each Expense's section is decided, and what happens inside a Make. The rules behind every arrow live in `app/lib/domain/`; quoted names are what the app shows on screen.

## Expense to Paid

```mermaid
flowchart TD
    A["Company records an Expense<br/>description, supplier, amount, date"] --> B["«Pending approval»"]
    B -- "Edit or Delete while pending" --> B
    B --> E{"Approve (one step)<br/>no Active Payment, not Paid,<br/>amount > 0, ≤ Outstanding amount,<br/>≤ Available balance?"}
    E -- yes --> F["«Approved»<br/>an Approved Payment is created;<br/>its amount is held against the Available balance"]
    E -. "the message names the check that failed" .-> B
    F --> G{"Make<br/>does the chosen Bank Account<br/>alone cover the amount?"}
    G -- yes --> H["That account's balance is debited;<br/>the Payment becomes «Made»"]
    G -. "refused" .-> F
    H --> I{"Outstanding amount left?"}
    I -- yes --> J["«Partially paid»"]
    I -- no --> K["«Paid»<br/>locked: no edit, no Pay"]
    J -- "Approve again (partial payment)" --> E
    B -- "Cancel" --> CE["«Canceled» (final)<br/>its Approved Payment is Canceled too<br/>and the hold released; never reactivated"]
    F -- "Cancel" --> CE
    J -- "Cancel" --> CE

    classDef section fill:#e0e7ff,stroke:#1f2937
    classDef decision fill:#fef3c7,stroke:#1f2937
    classDef good fill:#dcfce7,stroke:#1f2937
    classDef cancel fill:#fee2e2,stroke:#b91c1c
    class CE cancel
    class B,F,J section
    class C,E,G,I decision
    class H,K good
```

## Payment states

```mermaid
stateDiagram-v2
    [*] --> Approved: approveExpense() (the page's Approve)
    [*] --> Pending: addPayment() (API only)
    Pending --> Pending: editPayment()
    Pending --> [*]: deletePayment() (only while pending)
    Pending --> Approved: approvePayment()
    Approved --> Made: makePayment(account)
    Pending --> Canceled: cancelExpense()
    Approved --> Canceled: cancelExpense()
    Made --> [*]
    Canceled --> [*]
    note right of Made: final, the Bank Account was debited
    note right of Canceled: final, only together with its Expense
```

| Action | Allowed from | Refused when | Effect |
|---|---|---|---|
| Approve Expense | Expense with no Active Payment | it already has an Active Payment; it is Paid; amount ≤ 0; amount > Outstanding amount; amount > Available balance | an Approved Payment; the amount is held |
| Pay (API only) | Expense with no Active Payment | it already has an Active Payment; it is Paid; amount ≤ 0 | a pending Payment |
| Approve Payment | pending | amount ≤ 0; amount > Outstanding amount; amount > Available balance | Approved; the amount is held |
| Make | Approved | no Bank Account chosen; the account is another Company's; its balance can't cover the amount | Made; that account is debited |
| Cancel | an Expense in Pending approval, Approved or Partially paid | it is Paid; it is already Canceled | the Expense moves to «Canceled» (final); its Active Payment is Canceled with it, releasing any hold; Made Payments stay |

## Section decision

Each Expense sits in exactly one section; the first check that applies wins. Canceling is always done to the whole Expense: there is no separate Payment cancel. A Canceled Expense always stays in «Canceled», newest first.

```mermaid
flowchart TD
    S([Expense with its Payments]) --> CX{"Expense Canceled?"}
    CX -- yes --> CAN["«Canceled»"]
    CX -- no --> P{"Made Payments cover<br/>the whole amount?"}
    P -- yes --> PAID["«Paid»"]
    P -- no --> A{"Has an Approved Payment?"}
    A -- yes --> APP["«Approved»"]
    A -- no --> M{"Has some Made Payment?"}
    M -- yes --> PART["«Partially paid»"]
    M -- no --> PEND["«Pending approval»"]
```

## Make, and the lock order

Every Payment step (and deleting a Bank Account) takes its row locks in the same order: **the Company's Bank Accounts, then the Expense, then the Payment**. Requests on the same data wait for each other instead of deadlocking, and two Makes (or two Approvals spending the same money) can't both succeed.

```mermaid
sequenceDiagram
    actor C as Company (browser)
    participant R as POST /api/payments/make
    participant D as makePayment()
    participant DB as Postgres

    C->>R: { id, bankAccountId }
    R->>R: getCurrentUser() from the token cookie, else 401
    R->>D: makePayment(companyId, id, bankAccountId)
    D->>DB: BEGIN
    D->>DB: find the Payment through its Expense's owner, else 404
    D->>DB: SELECT … FROM bank_accounts WHERE owner_id = company FOR UPDATE
    D->>DB: SELECT … FROM expenses WHERE id = expense FOR UPDATE
    D->>DB: SELECT … FROM payments WHERE id = payment FOR UPDATE
    D->>DB: reload the Payment and its Expense (fresh copy)
    alt not Approved, another Company's account, or balance too low
        D-->>R: Refused(message)
        R-->>C: 400 { message }
    else allowed
        D->>DB: UPDATE bank_accounts SET balance = balance - amount
        D->>DB: UPDATE payments SET status = 'made', bank_account_id = account
        D->>DB: COMMIT
        R-->>C: 200 { message: "Payment Made." }
    end
```
