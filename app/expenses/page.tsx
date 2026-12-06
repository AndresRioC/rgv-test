"use client";

import { useCallback, useEffect, useState } from "react";
import { useApi } from "../lib/client";
import { money } from "../lib/format";
import {
  SECTION_LABELS,
  SECTION_ORDER,
  type BankAccountsResponse,
  type ExpensesResponse,
  type Section,
} from "../types";
import AvailableBalance from "../components/AvailableBalance";
import { BarChart } from "../components/Charts";
import Message, { Notice } from "../components/Message";
import ExpenseForm from "./components/ExpenseForm";
import ExpenseRow from "./components/ExpenseRow";

export default function ExpensesPage() {
  const callApi = useApi();
  const [data, setData] = useState<ExpensesResponse | null>(null);
  const [accounts, setAccounts] = useState<
    BankAccountsResponse["bankAccounts"]
  >([]);
  const [tab, setTab] = useState<Section>("PENDING_APPROVAL");
  const [notice, setNotice] = useState<Notice>(null);
  const [formOpen, setFormOpen] = useState(false);

  /**
   * Loads the page data and returns the Expenses (null if they failed to load).
   * Pass clearNotice to drop the last message once it loads.
   */
  const load = useCallback(
    (clearNotice = false) =>
      Promise.all([
        callApi<ExpensesResponse>("/api/expenses/get"),
        callApi<BankAccountsResponse>("/api/bank_accounts/get"),
      ]).then(([expenses, bankAccounts]) => {
        if (bankAccounts.ok) setAccounts(bankAccounts.data.bankAccounts);
        if (!expenses.ok) {
          setNotice({ kind: "error", text: expenses.message });
          return null;
        }
        setData(expenses.data);
        if (clearNotice) setNotice(null);
        return expenses.data;
      }),
    [callApi],
  );

  // Next keeps a page alive (hidden) when you navigate away and shows it again
  // with its old state when you come back, re-running this effect. Clearing the
  // message on a successful load drops stale errors, such as "User not
  // authenticated" from before signing in.
  useEffect(() => {
    load(true);
  }, [load]);

  /**
   * Calls one action route, shows its message, and reloads the page data.
   * Then opens the tab of the section the Expense is now in, so it doesn't
   * vanish from view when it moves (for example Pending approval → Approved).
   * A new Expense is followed by the id the add route returns.
   */
  const run = useCallback(
    async (path: string, body: Record<string, unknown>, expenseId?: number) => {
      const result = await callApi<{ message: string; id?: number }>(
        path,
        body,
      );
      setNotice(
        result.ok
          ? { kind: "info", text: result.data.message }
          : { kind: "error", text: result.message },
      );
      if (!result.ok) return false;

      const fresh = await load();
      const followId =
        expenseId ??
        (path === "/api/expenses/add" ? result.data.id : undefined);
      const moved = fresh?.expenses.find((e) => e.id === followId);
      if (moved) setTab(moved.section);
      return true;
    },
    [callApi, load],
  );

  const count = (s: Section) =>
    data?.expenses.filter((e) => e.section === s).length ?? 0;

  /** Sums money strings exactly, in cents, so the chart's totals match the table's. */
  const total = (values: string[]) => {
    const cents = values.reduce(
      (acc, v) => acc + BigInt(v.replace(".", "")),
      BigInt(0),
    );
    const sign = cents < 0 ? "-" : "";
    const abs = (cents < 0 ? -cents : cents).toString().padStart(3, "0");
    return `${sign}${abs.slice(0, -2)}.${abs.slice(-2)}`;
  };
  const inSection = (s: Section) =>
    data?.expenses.filter((e) => e.section === s) ?? [];
  const plural = (n: number) => `${n} Expense${n === 1 ? "" : "s"}`;
  const shown = data?.expenses.filter((e) => e.section === tab) ?? [];

  /**
   * The «Canceled» tab lists every cancelation, newest first: each Canceled
   * Expense and each Canceled Payment (including one Canceled with its Expense).
   */
  const cancelations = data
    ? [
        ...data.expenses
          .filter((e) => e.canceledAt)
          .map((e) => ({
            key: `expense-${e.id}`,
            kind: "Expense",
            description: e.description,
            supplier: e.supplier,
            amount: e.amount,
            at: e.canceledAt as string,
            note: e.payments.some((p) => p.status === "MADE")
              ? "Its Made Payments were kept"
              : "",
          })),
        ...data.canceledPayments.map((p) => {
          const expense = data.expenses.find((e) => e.id === p.expenseId);
          return {
            key: `payment-${p.id}`,
            kind: "Payment",
            description: p.expenseDescription,
            supplier: expense?.supplier ?? "",
            amount: p.amount,
            at: p.updatedAt,
            note: expense?.canceledAt ? "Its Expense is Canceled too" : "",
          };
        }),
      ].sort((a, b) => b.at.localeCompare(a.at))
    : [];
  const tabCount = (s: Section) =>
    s === "CANCELED" ? cancelations.length : count(s);

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Expenses</h1>
          <p className="muted">
            Add an Expense, approve it, then make the Payment from a Bank
            Account.
          </p>
        </div>
        <div className="actions">
          {data && (
            <div className="card stats">
              <AvailableBalance amount={data.availableBalance} />
            </div>
          )}
          <button
            type="button"
            className={`btn btn-lg${formOpen ? "" : " btn-primary"}`}
            onClick={() => setFormOpen(!formOpen)}
            aria-expanded={formOpen}
          >
            {formOpen ? "Close form" : "+ New Expense"}
          </button>
        </div>
      </div>

      {formOpen && (
        <section className="card" aria-labelledby="new-expense">
          <h2 id="new-expense" style={{ padding: "20px 20px 0" }}>
            New Expense
          </h2>
          <ExpenseForm
            submitLabel="Add Expense"
            onCancel={() => setFormOpen(false)}
            onSubmit={async (fields) => {
              const ok = await run("/api/expenses/add", { ...fields });
              if (ok) setFormOpen(false);
              return ok;
            }}
          />
        </section>
      )}

      <Message notice={notice} />

      {!data ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          <section className="card charts" aria-label="Charts">
            <BarChart
              title="Expense amount by section"
              rows={SECTION_ORDER.map((s) => ({
                label: SECTION_LABELS[s],
                value: total(inSection(s).map((e) => e.amount)),
                note: plural(count(s)),
              }))}
            />
            <BarChart
              title="Still to pay (Outstanding amount)"
              rows={(
                ["PENDING_APPROVAL", "APPROVED", "PARTIALLY_PAID"] as Section[]
              ).map((s) => ({
                label: SECTION_LABELS[s],
                value: total(inSection(s).map((e) => e.outstandingAmount)),
                note: plural(count(s)),
              }))}
            />
          </section>

          <section className="card">
            <div className="tabs" role="toolbar" aria-label="Sections">
              {SECTION_ORDER.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="tab"
                  onClick={() => setTab(s)}
                  aria-pressed={tab === s}
                >
                  {SECTION_LABELS[s]}{" "}
                  <span className="count">{tabCount(s)}</span>
                </button>
              ))}
            </div>

            <div className="table-wrap">
              {tab === "CANCELED" ? (
                cancelations.length === 0 ? (
                  <p className="empty">Nothing has been Canceled.</p>
                ) : (
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Canceled</th>
                        <th>Expense</th>
                        <th className="right">Amount</th>
                        <th>Canceled at</th>
                        <th>Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cancelations.map((c) => (
                        <tr key={c.key}>
                          <td>
                            <span className="badge badge-canceled">
                              {c.kind}
                            </span>
                          </td>
                          <td>
                            <div className="title">{c.description}</div>
                            <div className="muted small">{c.supplier}</div>
                          </td>
                          <td className="right num">{money(c.amount)}</td>
                          <td>{new Date(c.at).toLocaleString()}</td>
                          <td className="muted small">{c.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              ) : shown.length === 0 ? (
                <p className="empty">No Expenses in {SECTION_LABELS[tab]}.</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>Expense</th>
                      <th>Date</th>
                      <th className="right">Amount</th>
                      <th className="right">Outstanding</th>
                      <th>Payment</th>
                      <th className="right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((expense) => (
                      <ExpenseRow
                        key={expense.id}
                        expense={expense}
                        bankAccounts={accounts}
                        run={run}
                      />
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
