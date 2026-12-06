"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useApi } from "../lib/client";
import { money } from "../lib/format";
import type { BankAccountsResponse } from "../types";
import AvailableBalance from "../components/AvailableBalance";
import { BarChart, HeldSplit } from "../components/Charts";
import Message, { Notice } from "../components/Message";

export default function BankAccountsPage() {
  const callApi = useApi();
  const [data, setData] = useState<BankAccountsResponse | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  /** Loads the page data. Pass clearNotice to drop the last message once it loads. */
  const load = useCallback(
    (clearNotice = false) =>
      callApi<BankAccountsResponse>("/api/bank_accounts/get").then((result) => {
        if (result.ok) {
          setData(result.data);
          if (clearNotice) setNotice(null);
        } else {
          setNotice({ kind: "error", text: result.message });
        }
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

  /** Calls one action route, shows its message, and reloads on success. */
  async function run(path: string, body: Record<string, unknown>) {
    const result = await callApi(path, body);
    setNotice(
      result.ok
        ? { kind: "info", text: result.data.message }
        : { kind: "error", text: result.message },
    );
    if (result.ok) await load();
    return result.ok;
  }

  async function saveBalance(event: FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault();
    const balance = new FormData(event.currentTarget).get("balance");
    await run("/api/bank_accounts/edit", { id, balance });
  }

  async function deleteAccount(id: number, name: string) {
    if (window.confirm(`Delete the Bank Account "${name}"?`)) {
      await run("/api/bank_accounts/delete", { id });
    }
  }

  async function addAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const ok = await run("/api/bank_accounts/add", {
      name: form.get("name"),
      balance: form.get("balance"),
    });
    if (ok) formElement.reset();
  }

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Bank Accounts</h1>
          <p className="muted">
            Where Payments are made from. Approved Payments hold part of the
            balance.
          </p>
        </div>
        {data && (
          <div className="card stats">
            <div>
              <div className="stat-label">In accounts</div>
              <div className="stat-value num">{money(data.inAccounts)}</div>
            </div>
            <div>
              <div className="stat-label">Held by Approved</div>
              <div className="stat-value held num">
                {money(data.heldByApproved)}
              </div>
            </div>
            <AvailableBalance amount={data.availableBalance} />
          </div>
        )}
      </div>

      <Message notice={notice} />

      {!data ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          {data.bankAccounts.length > 0 && (
            <section className="card charts" aria-label="Charts">
              <BarChart
                title="Balance by Bank Account"
                rows={data.bankAccounts.map((a) => ({
                  label: a.name,
                  value: a.balance,
                  note:
                    a.madePaymentCount === 0
                      ? undefined
                      : `${a.madePaymentCount} Made`,
                }))}
              />
              <HeldSplit
                inAccounts={data.inAccounts}
                held={data.heldByApproved}
                available={data.availableBalance}
              />
            </section>
          )}
          <div className="split">
            <section
              className="card main table-wrap"
              aria-label="Bank Accounts"
            >
              {data.bankAccounts.length === 0 ? (
                <p className="empty">
                  No Bank Accounts yet. Add one to start making Payments.
                </p>
              ) : (
                <table className="table" style={{ minWidth: 560 }}>
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th className="right">Balance</th>
                      <th>New balance</th>
                      <th className="right">
                        <span className="visually-hidden">Delete</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.bankAccounts.map((account) => (
                      <tr key={account.id}>
                        <td>
                          <div className="title">{account.name}</div>
                          <div className="muted small">
                            {account.madePaymentCount === 0
                              ? "No Payments yet"
                              : `Paid ${account.madePaymentCount} Payment${account.madePaymentCount === 1 ? "" : "s"}`}
                          </div>
                        </td>
                        <td className="right num">{money(account.balance)}</td>
                        <td>
                          <form
                            onSubmit={(e) => saveBalance(e, account.id)}
                            className="actions"
                            style={{ justifyContent: "flex-start" }}
                          >
                            <input
                              key={account.balance}
                              className="input input-money num"
                              name="balance"
                              type="number"
                              step="0.01"
                              defaultValue={account.balance}
                              aria-label={`New balance for ${account.name}`}
                              required
                            />
                            <button type="submit" className="btn">
                              Save
                            </button>
                          </form>
                        </td>
                        <td className="right">
                          {account.canDelete ? (
                            <button
                              type="button"
                              className="btn btn-danger"
                              onClick={() =>
                                deleteAccount(account.id, account.name)
                              }
                            >
                              Delete
                            </button>
                          ) : (
                            <span className="muted small">
                              Has Made Payments
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="card side" aria-labelledby="add-account">
              <form onSubmit={addAccount} className="card-pad">
                <h2 id="add-account">Add a Bank Account</h2>
                <label className="field">
                  Name
                  <input
                    className="input"
                    name="name"
                    maxLength={200}
                    required
                  />
                </label>
                <label className="field">
                  Opening balance
                  <input
                    className="input num"
                    name="balance"
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                  />
                </label>
                <button type="submit" className="btn btn-primary">
                  Add Bank Account
                </button>
              </form>
            </section>
          </div>
        </>
      )}
    </main>
  );
}
