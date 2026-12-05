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
                </tr>
              ))}
            </tbody>
          </table>
          {data.bankAccounts.length === 0 && <p>No Bank Accounts yet.</p>}
        </>
      )}
    </>
  );
}
