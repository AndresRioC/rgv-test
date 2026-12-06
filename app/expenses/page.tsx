"use client";

import { useCallback, useEffect, useState } from "react";
import { useApi } from "../lib/client";
import {
  SECTION_LABELS,
  SECTION_ORDER,
  type BankAccountsResponse,
  type ExpensesResponse,
  type Section,
} from "../types";
import AvailableBalance from "../components/AvailableBalance";
import Message, { Notice } from "../components/Message";
import ExpenseForm from "./components/ExpenseForm";
import ExpenseRow from "./components/ExpenseRow";

type Tab = Section | "CANCELED";

export default function ExpensesPage() {
  const callApi = useApi();
  const [data, setData] = useState<ExpensesResponse | null>(null);
  const [accounts, setAccounts] = useState<BankAccountsResponse["bankAccounts"]>([]);
  const [tab, setTab] = useState<Tab>("PENDING_APPROVAL");
  const [notice, setNotice] = useState<Notice>(null);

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
      const result = await callApi<{ message: string; id?: number }>(path, body);
      setNotice(
        result.ok
          ? { kind: "info", text: result.data.message }
          : { kind: "error", text: result.message },
      );
      if (!result.ok) return false;

      const fresh = await load();
      const followId = expenseId ?? (path === "/api/expenses/add" ? result.data.id : undefined);
      const moved = fresh?.expenses.find((e) => e.id === followId);
      if (moved) setTab(moved.section);
      return true;
    },
    [callApi, load],
  );

  if (!data) {
    return (
      <>
        <h1>Expenses</h1>
        <Message notice={notice} />
        <p>Loading…</p>
      </>
    );
  }

  const count = (s: Section) => data.expenses.filter((e) => e.section === s).length;
  const shown = data.expenses.filter((e) => e.section === tab);

  return (
    <>
      <h1>Expenses</h1>
      <AvailableBalance amount={data.availableBalance} />
      <Message notice={notice} />

      <h2>New Expense</h2>
      <ExpenseForm submitLabel="Add Expense" onSubmit={(fields) => run("/api/expenses/add", { ...fields })} />

      <nav aria-label="Sections">
        {SECTION_ORDER.map((s) => (
          <button key={s} type="button" onClick={() => setTab(s)} aria-pressed={tab === s}>
            {SECTION_LABELS[s]} ({count(s)})
          </button>
        ))}
        <button type="button" onClick={() => setTab("CANCELED")} aria-pressed={tab === "CANCELED"}>
          Canceled Payments ({data.canceledPayments.length})
        </button>
      </nav>

      {tab === "CANCELED" ? (
        <section>
          <h2>Canceled Payments</h2>
          {data.canceledPayments.length === 0 ? (
            <p>No Canceled Payments.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Payment</th>
                  <th>Expense</th>
                  <th>Amount</th>
                  <th>Canceled at</th>
                </tr>
              </thead>
              <tbody>
                {data.canceledPayments.map((p) => (
                  <tr key={p.id}>
                    <td>#{p.id}</td>
                    <td>{p.expenseDescription}</td>
                    <td>{p.amount}</td>
                    <td>{new Date(p.updatedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : (
        <section>
          <h2>{SECTION_LABELS[tab]}</h2>
          {shown.length === 0 ? (
            <p>No Expenses in this section.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Supplier</th>
                  <th>Amount</th>
                  <th>Outstanding</th>
                  <th>Payments</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((expense) => (
                  <ExpenseRow key={expense.id} expense={expense} bankAccounts={accounts} run={run} />
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </>
  );
}
