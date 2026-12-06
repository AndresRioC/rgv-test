"use client";

import { FormEvent, useState } from "react";
import type { BankAccountView, ExpenseView, PaymentView } from "@/app/types";
import { date, money } from "@/app/lib/format";
import ExpenseForm from "./ExpenseForm";

/** Calls an action route; pass the Expense's id so the page can follow it to its new section. */
export type Run = (
  path: string,
  body: Record<string, unknown>,
  expenseId?: number,
) => Promise<boolean>;

export const COLUMNS = 6;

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

  // One step: the Payment is created already Approved, for the amount typed here.
  async function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = new FormData(event.currentTarget).get("amount");
    await act("/api/expenses/approve", { id: expense.id, amount });
  }

  async function deleteExpense() {
    if (window.confirm(`Delete the Expense "${expense.description}"?`)) {
      await act("/api/expenses/delete", { id: expense.id });
    }
  }

  // One Cancel for the whole Expense, from any tab but Paid. Final: the confirm
  // says so, because nothing reactivates a Canceled Expense.
  async function cancelExpense() {
    const message =
      `Cancel "${expense.description}"? It moves to Canceled and can't be reactivated.` +
      (active?.status === "APPROVED"
        ? ` Its Approved ${money(active.amount)} is released.`
        : "");
    if (window.confirm(message)) {
      await act("/api/expenses/cancel", { id: expense.id });
    }
  }

  return (
    <>
      <tr>
        <td>
          <div className="title">{expense.description}</div>
          <div className="muted small">{expense.supplier}</div>
        </td>
        <td>{date(expense.date)}</td>
        <td className="right num">{money(expense.amount)}</td>
        <td className="right num">
          {expense.canceledAt ? (
            <span className="muted">—</span>
          ) : (
            money(expense.outstandingAmount)
          )}
        </td>
        <td>
          <PaymentBadges payments={expense.payments} />
        </td>
        <td>
          <div className="actions">
            {expense.canPay && (
              <form onSubmit={approve} className="actions">
                <label className="inline-field">
                  Amount
                  <input
                    key={expense.outstandingAmount}
                    className="input input-money num"
                    name="amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    defaultValue={expense.outstandingAmount}
                    required
                  />
                </label>
                <button type="submit" className="btn btn-primary">
                  Approve
                </button>
              </form>
            )}
            {active?.status === "PENDING" && (
              <PendingActions payment={active} run={act} />
            )}
            {active?.status === "APPROVED" && (
              <ApprovedActions
                payment={active}
                bankAccounts={bankAccounts}
                run={act}
              />
            )}
            {expense.canEdit && (
              <button
                type="button"
                className="btn"
                onClick={() => setEditing(!editing)}
                aria-expanded={editing}
              >
                Edit
              </button>
            )}
            {expense.canDelete && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={deleteExpense}
              >
                Delete
              </button>
            )}
            {expense.canCancel && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={cancelExpense}
              >
                Cancel
              </button>
            )}
            {expense.canceledAt && (
              <span className="badge badge-canceled">
                Canceled {date(expense.canceledAt.slice(0, 10))}
              </span>
            )}
          </div>
        </td>
      </tr>
      {editing && (
        <tr>
          <td colSpan={COLUMNS} className="editing">
            <p className="muted small" style={{ margin: "0 0 -4px" }}>
              Editing «{expense.description}». The amount can&apos;t go below{" "}
              {money(expense.minimumAmount)} (Made plus Approved).
            </p>
            <ExpenseForm
              initial={expense}
              submitLabel="Save Expense"
              onCancel={() => setEditing(false)}
              onSubmit={async (fields) => {
                const ok = await act("/api/expenses/edit", {
                  id: expense.id,
                  ...fields,
                });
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

const BADGE: Record<
  Exclude<PaymentView["status"], "CANCELED">,
  [string, string]
> = {
  PENDING: ["badge-pending", "Pending"],
  APPROVED: ["badge-approved", "Approved"],
  MADE: ["badge-made", "Made"],
};

/** The Expense's Payments. A Payment Canceled with its Expense is left out: the row is in «Canceled». */
function PaymentBadges({ payments }: { payments: PaymentView[] }) {
  const shown = payments.filter((p) => p.status !== "CANCELED");
  if (shown.length === 0) return <span className="muted">—</span>;
  return (
    <div className="badges">
      {shown.map((p) => {
        const [cls, label] = BADGE[p.status as keyof typeof BADGE];
        return (
          <span key={p.id} className={`badge ${cls} num`}>
            {label} {money(p.amount)}
            {p.bankAccountName && ` · ${p.bankAccountName}`}
          </span>
        );
      })}
    </div>
  );
}

/** A Pending Payment from before Approve became one step: it can still be saved, approved or deleted. */
function PendingActions({ payment, run }: { payment: PaymentView; run: Run }) {
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = new FormData(event.currentTarget).get("amount");
    await run("/api/payments/edit", { id: payment.id, amount });
  }
  return (
    <>
      <form onSubmit={save} className="actions">
        <label className="inline-field">
          Amount
          <input
            key={payment.amount}
            className="input input-money num"
            name="amount"
            type="number"
            step="0.01"
            min="0.01"
            defaultValue={payment.amount}
            required
          />
        </label>
        <button type="submit" className="btn">
          Save
        </button>
      </form>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => run("/api/payments/approve", { id: payment.id })}
      >
        Approve
      </button>
      <button
        type="button"
        className="btn btn-danger"
        onClick={() => run("/api/payments/delete", { id: payment.id })}
      >
        Delete Payment
      </button>
    </>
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
    const bankAccountId = new FormData(event.currentTarget).get(
      "bankAccountId",
    );
    await run("/api/payments/make", { id: payment.id, bankAccountId });
  }
  return (
    <>
      <form onSubmit={make} className="actions">
        <label className="inline-field">
          Pay from
          <select
            className="select"
            name="bankAccountId"
            defaultValue=""
            required
          >
            <option value="" disabled>
              Choose…
            </option>
            {bankAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({money(a.balance)})
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-primary">
          Pay
        </button>
      </form>
    </>
  );
}
