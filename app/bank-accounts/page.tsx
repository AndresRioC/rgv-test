"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useApi } from "../lib/client";
import type { BankAccountsResponse } from "../types";
import AvailableBalance from "../components/AvailableBalance";
import Message, { Notice } from "../components/Message";

export default function BankAccountsPage() {
  const callApi = useApi();
  const [data, setData] = useState<BankAccountsResponse | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const load = useCallback(
    () =>
      callApi<BankAccountsResponse>("/api/bank_accounts/get").then((result) => {
        if (result.ok) setData(result.data);
        else setNotice({ kind: "error", text: result.message });
      }),
    [callApi],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function saveBalance(event: FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault();
    const balance = new FormData(event.currentTarget).get("balance");
    const result = await callApi("/api/bank_accounts/edit", { id, balance });
    setNotice(result.ok ? { kind: "info", text: result.data.message } : { kind: "error", text: result.message });
    if (result.ok) await load();
  }

  async function deleteAccount(id: number, name: string) {
    if (!window.confirm(`Delete the Bank Account "${name}"?`)) return;
    const result = await callApi("/api/bank_accounts/delete", { id });
    setNotice(result.ok ? { kind: "info", text: result.data.message } : { kind: "error", text: result.message });
    if (result.ok) await load();
  }

  async function addAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const result = await callApi("/api/bank_accounts/add", {
      name: form.get("name"),
      accountNumber: form.get("accountNumber"),
      balance: form.get("balance"),
    });
    setNotice(result.ok ? { kind: "info", text: result.data.message } : { kind: "error", text: result.message });
    if (result.ok) {
      formElement.reset();
      await load();
    }
  }

  return (
    <>
      <h1>Bank Accounts</h1>
      <Message notice={notice} />
      {!data ? (
        <p>Loading…</p>
      ) : (
        <>
          <AvailableBalance amount={data.availableBalance} />
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Account number</th>
                <th>Balance</th>
                <th>Edit balance</th>
                <th>Delete</th>
              </tr>
            </thead>
            <tbody>
              {data.bankAccounts.map((account) => (
                <tr key={account.id}>
                  <td>{account.name}</td>
                  <td>{account.accountNumber}</td>
                  <td>{account.balance}</td>
                  <td>
                    <form onSubmit={(e) => saveBalance(e, account.id)}>
                      <input
                        key={account.balance}
                        name="balance"
                        type="number"
                        step="0.01"
                        defaultValue={account.balance}
                        aria-label={`New balance for ${account.name}`}
                        required
                      />
                      <button type="submit">Save</button>
                    </form>
                  </td>
                  <td>
                    {account.canDelete ? (
                      <button type="button" onClick={() => deleteAccount(account.id, account.name)}>
                        Delete
                      </button>
                    ) : (
                      "Has Made Payments"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.bankAccounts.length === 0 && <p>No Bank Accounts yet.</p>}

          <h2>Add a Bank Account</h2>
          <form onSubmit={addAccount}>
            <label>
              Name <input name="name" maxLength={200} required />
            </label>{" "}
            <label>
              Account number <input name="accountNumber" maxLength={50} required />
            </label>{" "}
            <label>
              Opening balance{" "}
              <input name="balance" type="number" step="0.01" placeholder="0.00" />
            </label>{" "}
            <button type="submit">Add Bank Account</button>
          </form>
        </>
      )}
    </>
  );
}
