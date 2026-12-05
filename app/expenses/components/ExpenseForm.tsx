"use client";

import { FormEvent } from "react";

export interface ExpenseFields {
  description: string;
  supplier: string;
  amount: string;
  date: string;
}

const EMPTY: ExpenseFields = { description: "", supplier: "", amount: "", date: "" };

/** Shared by "New Expense" and "Edit Expense". */
export default function ExpenseForm({
  initial = EMPTY,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: ExpenseFields;
  submitLabel: string;
  onSubmit: (fields: ExpenseFields) => Promise<boolean>;
  onCancel?: () => void;
}) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const ok = await onSubmit({
      description: String(form.get("description")),
      supplier: String(form.get("supplier")),
      amount: String(form.get("amount")),
      date: String(form.get("date")),
    });
    if (ok && initial === EMPTY) formElement.reset();
  }

  return (
    <form onSubmit={submit}>
      <label>
        Description{" "}
        <input name="description" defaultValue={initial.description} maxLength={200} required />
      </label>{" "}
      <label>
        Supplier <input name="supplier" defaultValue={initial.supplier} maxLength={200} required />
      </label>{" "}
      <label>
        Amount{" "}
        <input name="amount" type="number" step="0.01" min="0.01" defaultValue={initial.amount} required />
      </label>{" "}
      <label>
        Date <input name="date" type="date" defaultValue={initial.date} required />
      </label>{" "}
      <button type="submit">{submitLabel}</button>
      {onCancel && (
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      )}
    </form>
  );
}
