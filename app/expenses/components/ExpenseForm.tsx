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
    <form onSubmit={submit} className="card-pad">
      <div className="form-row">
        <label className="field">
          Description
          <input className="input" name="description" defaultValue={initial.description} maxLength={200} required />
        </label>
        <label className="field">
          Supplier
          <input className="input" name="supplier" defaultValue={initial.supplier} maxLength={200} required />
        </label>
        <label className="field">
          Amount
          <input
            className="input num"
            name="amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            defaultValue={initial.amount}
            required
          />
        </label>
        <label className="field">
          Date
          <input className="input" name="date" type="date" defaultValue={initial.date} required />
        </label>
      </div>
      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
