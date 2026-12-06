"use client";

import { FormEvent, useState } from "react";
import type { BankAccountView, ExpenseView, PaymentView } from "@/app/types";
import ExpenseForm from "./ExpenseForm";

/** Calls an action route; pass the Expense's id so the page can follow it to its new section. */
export type Run = (
  path: string,
  body: Record<string, unknown>,
  expenseId?: number,
) => Promise<boolean>;

const COLUMNS = 7;

/**
 * One Expense. Which buttons show is decided by the server (canEdit, canDelete,
 * canPay) and by the Active Payment's status. The page holds no rules itself.
 */
export default function ExpenseRow({
  expense,
  bankAccounts,
  run,
}: {
  expense: ExpenseView;
  bankAccounts: BankAccountView[];
  run: Run;
}) {
  const [editing, setEditing] = useState(false);
  const active = expense.activePayment;
  // Every action on this row follows this Expense to the section it lands in.
  const act: Run = (path, body) => run(path, body, expense.id);

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = new FormData(event.currentTarget).get("amount");
    await act("/api/payments/add", { expenseId: expense.id, amount });
  }

  async function deleteExpense() {
    if (window.confirm(`Delete the Expense "${expense.description}"?`)) {
      await act("/api/expenses/delete", { id: expense.id });
    }
  }

  return (
    <>
      <tr>
        <td>{expense.date}</td>
        <td>{expense.description}</td>
        <td>{expense.supplier}</td>
        <td>{expense.amount}</td>
        <td>{expense.outstandingAmount}</td>
        <td>
          <PaymentList payments={expense.payments} />
        </td>
        <td>
          {expense.canEdit && (
            <button type="button" onClick={() => setEditing(!editing)}>
              Edit
            </button>
          )}
          {expense.canDelete && (
            <button type="button" onClick={deleteExpense}>
              Delete
            </button>
          )}
          {expense.canPay && (
            <form onSubmit={pay}>
              <input
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                defaultValue={expense.outstandingAmount}
                aria-label="Payment amount"
                required
              />
              <button type="submit">Pay</button>
            </form>
          )}
          {active?.status === "PENDING" && <PendingActions payment={active} run={act} />}
          {active?.status === "APPROVED" && (
            <ApprovedActions payment={active} bankAccounts={bankAccounts} run={act} />
          )}
        </td>
      </tr>
      {editing && (
        <tr>
          <td colSpan={COLUMNS}>
            <p>
              Edit Expense. The amount can&apos;t go below {expense.minimumAmount} (Made plus
              Approved).
            </p>
            <ExpenseForm
              initial={expense}
              submitLabel="Save Expense"
              onCancel={() => setEditing(false)}
              onSubmit={async (fields) => {
                const ok = await act("/api/expenses/edit", { id: expense.id, ...fields });
                if (ok) setEditing(false);
                return ok;
              }}
            />
          </td>
        </tr>
      )}
    </>
  );
}

/** The Expense's Payments. Canceled ones are left out: they're listed only in «Canceled Payments». */
function PaymentList({ payments }: { payments: PaymentView[] }) {
  const shown = payments.filter((p) => p.status !== "CANCELED");
  if (shown.length === 0) return <>None</>;
  return (
    <ul>
      {shown.map((p) => (
        <li key={p.id}>
          #{p.id}: {p.amount}, {p.status.toLowerCase()}
          {p.bankAccountName && ` from ${p.bankAccountName}`}
        </li>
      ))}
    </ul>
  );
}

function PendingActions({ payment, run }: { payment: PaymentView; run: Run }) {
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = new FormData(event.currentTarget).get("amount");
    await run("/api/payments/edit", { id: payment.id, amount });
  }
  return (
    <div>
      <p>Pending Payment #{payment.id}</p>
      <form onSubmit={save}>
        <input
          key={payment.amount}
          name="amount"
          type="number"
          step="0.01"
          min="0.01"
          defaultValue={payment.amount}
          aria-label="Pending Payment amount"
          required
        />
        <button type="submit">Save amount</button>
      </form>
      <button type="button" onClick={() => run("/api/payments/approve", { id: payment.id })}>
        Approve
      </button>
      <button type="button" onClick={() => run("/api/payments/delete", { id: payment.id })}>
        Delete Payment
      </button>
    </div>
  );
}

function ApprovedActions({
  payment,
  bankAccounts,
  run,
}: {
  payment: PaymentView;
  bankAccounts: BankAccountView[];
  run: Run;
}) {
  async function make(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const bankAccountId = new FormData(event.currentTarget).get("bankAccountId");
    await run("/api/payments/make", { id: payment.id, bankAccountId });
  }
  return (
    <div>
      <p>Approved Payment #{payment.id}</p>
      <form onSubmit={make}>
        <select name="bankAccountId" defaultValue="" aria-label="Bank Account to pay from">
          <option value="">Choose a Bank Account</option>
          {bankAccounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.balance})
            </option>
          ))}
        </select>
        <button type="submit">Make</button>
      </form>
      <button type="button" onClick={() => run("/api/payments/cancel", { id: payment.id })}>
        Cancel Payment
      </button>
    </div>
  );
}
