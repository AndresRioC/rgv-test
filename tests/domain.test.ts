import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/app/lib/db";
import {
  addPayment,
  approveExpense,
  approvePayment,
  availableBalance,
  balanceSummary,
  cancelExpense,
  cancelPayment,
  createBankAccount,
  deleteBankAccount,
  listBankAccounts,
  deleteExpense,
  deletePayment,
  editPayment,
  listExpenses,
  makePayment,
  outstandingAmount,
  section,
  updateBankAccountBalance,
  updateExpense,
} from "@/app/lib/domain";
import {
  approved,
  balanceOf,
  canceled,
  company,
  expectRefused,
  expense,
  loadExpense,
  made,
  pending,
  resetDatabase,
} from "./helpers";

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const edit = (amount: string) => ({
  description: "Office chairs",
  supplier: "Acme",
  amount,
  date: "2026-12-01",
});

describe("sections", () => {
  it("puts an Expense with no Payment in Pending approval", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    expect(section(await loadExpense(e.id))).toBe("PENDING_APPROVAL");
  });

  it("keeps an Expense with a pending Payment in Pending approval", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await pending(c.id, e.id, "40.00");
    expect(section(await loadExpense(e.id))).toBe("PENDING_APPROVAL");
  });

  it("puts an Expense with an Approved Payment in Approved", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await approved(c.id, e.id, "40.00");
    expect(section(await loadExpense(e.id))).toBe("APPROVED");
  });

  it("puts a partly Made Expense in Partially paid", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "40.00", c.accounts[0].id);
    const loaded = await loadExpense(e.id);
    expect(section(loaded)).toBe("PARTIALLY_PAID");
    expect(outstandingAmount(loaded).toFixed(2)).toBe("60.00");
  });

  it("prefers Approved over Partially paid", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "40.00", c.accounts[0].id);
    await approved(c.id, e.id, "20.00");
    expect(section(await loadExpense(e.id))).toBe("APPROVED");
  });

  it("puts a fully Made Expense in Paid", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "40.00", c.accounts[0].id);
    await made(c.id, e.id, "60.00", c.accounts[0].id);
    expect(section(await loadExpense(e.id))).toBe("PAID");
  });

  it("returns Pending approval again after the only Approved Payment is Canceled", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await canceled(c.id, e.id, "40.00");
    expect(section(await loadExpense(e.id))).toBe("PENDING_APPROVAL");
  });
});

describe("Pay (add Payment)", () => {
  it("refuses a second Active Payment", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await pending(c.id, e.id, "40.00");
    await expectRefused(addPayment(c.id, e.id, "10.00"), "This Expense already has an Active Payment.");
  });

  it("refuses a new Payment on a Paid Expense", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "100.00", c.accounts[0].id);
    await expectRefused(addPayment(c.id, e.id, "10.00"), "A Paid Expense can't take a new Payment.");
  });

  it("refuses an amount of zero or less", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await expectRefused(addPayment(c.id, e.id, "0"), "Amount must be greater than zero.");
    await expectRefused(addPayment(c.id, e.id, "-5"), "Amount must be greater than zero.");
  });

  it("allows a new Payment after a partial Make", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "30.00", c.accounts[0].id);
    const p = await addPayment(c.id, e.id, "70.00");
    expect(p.status).toBe("PENDING");
  });

  it("allows a new Payment after a Cancel", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await canceled(c.id, e.id, "30.00");
    const p = await addPayment(c.id, e.id, "30.00");
    expect(p.status).toBe("PENDING");
  });

  it("does not find another Company's Expense", async () => {
    const mine = await company("1000.00");
    const other = await company("1000.00");
    const e = await expense(other.id);
    await expect(addPayment(mine.id, e.id, "10.00")).rejects.toMatchObject({ name: "NotFound" });
  });
});

describe("editing and deleting a pending Payment", () => {
  it("edits a pending amount", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await pending(c.id, e.id, "40.00");
    const updated = await editPayment(c.id, p.id, "55.50");
    expect(updated.amount.toFixed(2)).toBe("55.50");
  });

  it("refuses to edit a pending amount to zero", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await pending(c.id, e.id, "40.00");
    await expectRefused(editPayment(c.id, p.id, "0"), "Amount must be greater than zero.");
  });

  it("refuses to edit or delete a Payment that isn't pending", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await approved(c.id, e.id, "40.00");
    await expectRefused(editPayment(c.id, p.id, "10.00"), "Only a pending Payment can be edited.");
    await expectRefused(deletePayment(c.id, p.id), "Only a pending Payment can be deleted.");
  });

  it("deletes a pending Payment", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await pending(c.id, e.id, "40.00");
    await deletePayment(c.id, p.id);
    expect((await loadExpense(e.id)).payments).toHaveLength(0);
  });
});

describe("Approve", () => {
  it("holds the amount against the Available balance", async () => {
    const c = await company("1000.00", "500.00");
    const e = await expense(c.id);
    expect((await availableBalance(c.id)).toFixed(2)).toBe("1500.00");
    await approved(c.id, e.id, "100.00");
    expect((await availableBalance(c.id)).toFixed(2)).toBe("1400.00");
    expect(await balanceOf(c.accounts[0].id)).toBe("1000.00");
  });

  it("refuses an amount above the Outstanding amount", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "80.00", c.accounts[0].id);
    const p = await pending(c.id, e.id, "30.00");
    await expectRefused(
      approvePayment(c.id, p.id),
      "Approval refused: the amount is above the Outstanding amount (20.00).",
    );
  });

  it("refuses an amount above the Available balance", async () => {
    const c = await company("50.00");
    const e = await expense(c.id);
    const p = await pending(c.id, e.id, "60.00");
    await expectRefused(
      approvePayment(c.id, p.id),
      "Approval refused: the amount is above the Available balance (50.00).",
    );
  });

  it("counts other Approved Payments when checking the Available balance", async () => {
    const c = await company("100.00");
    const first = await expense(c.id);
    const second = await expense(c.id);
    await approved(c.id, first.id, "70.00");
    const p = await pending(c.id, second.id, "40.00");
    await expectRefused(
      approvePayment(c.id, p.id),
      "Approval refused: the amount is above the Available balance (30.00).",
    );
  });

  it("refuses to Approve a Payment that isn't pending", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await approved(c.id, e.id, "40.00");
    await expectRefused(
      approvePayment(c.id, p.id),
      "Approval refused: only a pending Payment can be Approved.",
    );
  });
});

describe("Approve in one step (approveExpense)", () => {
  it("creates the Payment already Approved, holds the amount and moves the Expense", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await approveExpense(c.id, e.id, "100.00");
    expect(p.status).toBe("APPROVED");
    expect(section(await loadExpense(e.id))).toBe("APPROVED");
    expect((await availableBalance(c.id)).toFixed(2)).toBe("900.00");
    expect(await balanceOf(c.accounts[0].id)).toBe("1000.00");
  });

  it("refuses with the message naming the check that failed", async () => {
    const c = await company("50.00");
    const e = await expense(c.id);
    await expectRefused(
      approveExpense(c.id, e.id, "0"),
      "Approval refused: the amount must be greater than zero.",
    );
    await expectRefused(
      approveExpense(c.id, e.id, "150.00"),
      "Approval refused: the amount is above the Outstanding amount (100.00).",
    );
    await expectRefused(
      approveExpense(c.id, e.id, "60.00"),
      "Approval refused: the amount is above the Available balance (50.00).",
    );
    expect((await loadExpense(e.id)).payments).toHaveLength(0);
  });

  it("refuses a second Active Payment and a Paid Expense", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await approveExpense(c.id, e.id, "40.00");
    await expectRefused(
      approveExpense(c.id, e.id, "10.00"),
      "This Expense already has an Active Payment.",
    );
    const paid = await expense(c.id);
    await made(c.id, paid.id, "100.00", c.accounts[0].id);
    await expectRefused(
      approveExpense(c.id, paid.id, "10.00"),
      "A Paid Expense can't take a new Payment.",
    );
  });

  it("approves the rest after a partial Make, then the Expense is Paid", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const first = await approveExpense(c.id, e.id, "30.00");
    await makePayment(c.id, first.id, c.accounts[0].id);
    expect(section(await loadExpense(e.id))).toBe("PARTIALLY_PAID");
    const rest = await approveExpense(c.id, e.id, "70.00");
    await makePayment(c.id, rest.id, c.accounts[0].id);
    expect(section(await loadExpense(e.id))).toBe("PAID");
    expect(await balanceOf(c.accounts[0].id)).toBe("900.00");
  });

  it("lets only one of two concurrent Approvals spend the same money", async () => {
    const c = await company("100.00");
    const first = await expense(c.id);
    const second = await expense(c.id);
    const results = await Promise.allSettled([
      approveExpense(c.id, first.id, "80.00"),
      approveExpense(c.id, second.id, "80.00"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await availableBalance(c.id)).toFixed(2)).toBe("20.00");
  });

  it("does not find another Company's Expense", async () => {
    const mine = await company("1000.00");
    const other = await company("1000.00");
    const e = await expense(other.id);
    await expect(approveExpense(mine.id, e.id, "10.00")).rejects.toMatchObject({
      name: "NotFound",
    });
  });
});

describe("balance summary", () => {
  it("splits the Available balance into what's in accounts and what's held", async () => {
    const c = await company("1000.00", "250.00");
    const e = await expense(c.id);
    await approveExpense(c.id, e.id, "80.00");
    const summary = await balanceSummary(c.id);
    expect(summary.inAccounts.toFixed(2)).toBe("1250.00");
    expect(summary.held.toFixed(2)).toBe("80.00");
    expect(summary.available.toFixed(2)).toBe("1170.00");
  });
});

describe("Make", () => {
  it("debits the chosen Bank Account and releases the hold", async () => {
    const c = await company("1000.00", "500.00");
    const e = await expense(c.id);
    const p = await made(c.id, e.id, "100.00", c.accounts[1].id);
    expect(p.status).toBe("MADE");
    expect(p.bankAccountId).toBe(c.accounts[1].id);
    expect(await balanceOf(c.accounts[0].id)).toBe("1000.00");
    expect(await balanceOf(c.accounts[1].id)).toBe("400.00");
    expect((await availableBalance(c.id)).toFixed(2)).toBe("1400.00");
  });

  it("asks for a Bank Account when none is chosen", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await approved(c.id, e.id, "40.00");
    await expectRefused(makePayment(c.id, p.id, ""), "Choose a Bank Account to make this Payment.");
  });

  it("refuses another Company's Bank Account", async () => {
    const mine = await company("1000.00");
    const other = await company("1000.00");
    const e = await expense(mine.id);
    const p = await approved(mine.id, e.id, "40.00");
    await expectRefused(
      makePayment(mine.id, p.id, other.accounts[0].id),
      "Make refused: that Bank Account belongs to another Company.",
    );
    expect(await balanceOf(other.accounts[0].id)).toBe("1000.00");
  });

  it("refuses when that one account can't cover the amount", async () => {
    const c = await company("1000.00", "10.00");
    const e = await expense(c.id);
    const p = await approved(c.id, e.id, "40.00");
    await expectRefused(
      makePayment(c.id, p.id, c.accounts[1].id),
      "Make refused: the Bank Account balance can't cover the Payment amount.",
    );
  });

  it("refuses to Make a pending Payment", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await pending(c.id, e.id, "40.00");
    await expectRefused(
      makePayment(c.id, p.id, c.accounts[0].id),
      "Make refused: only an Approved Payment can be Made.",
    );
  });
});

describe("Cancel", () => {
  it("releases the hold and changes no balance", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await approved(c.id, e.id, "100.00");
    expect((await availableBalance(c.id)).toFixed(2)).toBe("900.00");
    await cancelPayment(c.id, p.id);
    expect((await availableBalance(c.id)).toFixed(2)).toBe("1000.00");
    expect(await balanceOf(c.accounts[0].id)).toBe("1000.00");
  });

  it("refuses to Cancel a Payment that isn't Approved", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await pending(c.id, e.id, "40.00");
    await expectRefused(cancelPayment(c.id, p.id), "Only an Approved Payment can be Canceled.");
  });
});

describe("final states stay final", () => {
  it("never changes a Made Payment", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await made(c.id, e.id, "40.00", c.accounts[0].id);
    await expectRefused(cancelPayment(c.id, p.id), "Only an Approved Payment can be Canceled.");
    await expectRefused(
      approvePayment(c.id, p.id),
      "Approval refused: only a pending Payment can be Approved.",
    );
    await expectRefused(
      makePayment(c.id, p.id, c.accounts[0].id),
      "Make refused: only an Approved Payment can be Made.",
    );
    await expectRefused(editPayment(c.id, p.id, "1.00"), "Only a pending Payment can be edited.");
    await expectRefused(deletePayment(c.id, p.id), "Only a pending Payment can be deleted.");
  });

  it("never reactivates a Canceled Payment", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await canceled(c.id, e.id, "40.00");
    await expectRefused(
      approvePayment(c.id, p.id),
      "Approval refused: only a pending Payment can be Approved.",
    );
    await expectRefused(
      makePayment(c.id, p.id, c.accounts[0].id),
      "Make refused: only an Approved Payment can be Made.",
    );
    await expectRefused(cancelPayment(c.id, p.id), "Only an Approved Payment can be Canceled.");
    expect(await balanceOf(c.accounts[0].id)).toBe("1000.00");
  });
});

describe("Cancel an Expense", () => {
  it("moves a pending Expense to Canceled", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const result = await cancelExpense(c.id, e.id);
    expect(result.canceledAt).not.toBeNull();
    expect(section(await loadExpense(e.id))).toBe("CANCELED");
  });

  it("cancels its Approved Payment with it and releases the hold", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await approveExpense(c.id, e.id, "100.00");
    expect((await availableBalance(c.id)).toFixed(2)).toBe("900.00");
    await cancelExpense(c.id, e.id);
    const after = await loadExpense(e.id);
    expect(after.payments.map((p) => p.status)).toEqual(["CANCELED"]);
    expect((await availableBalance(c.id)).toFixed(2)).toBe("1000.00");
    expect(await balanceOf(c.accounts[0].id)).toBe("1000.00");
  });

  it("cancels a pending Payment with it too", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await pending(c.id, e.id, "40.00");
    await cancelExpense(c.id, e.id);
    expect((await loadExpense(e.id)).payments.map((p) => p.status)).toEqual(["CANCELED"]);
  });

  it("keeps Made Payments of a Partially paid Expense as they are", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "30.00", c.accounts[0].id);
    await cancelExpense(c.id, e.id);
    const after = await loadExpense(e.id);
    expect(after.payments.map((p) => p.status)).toEqual(["MADE"]);
    expect(section(after)).toBe("CANCELED");
    expect(await balanceOf(c.accounts[0].id)).toBe("970.00");
  });

  it("refuses a Paid Expense", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "100.00", c.accounts[0].id);
    await expectRefused(cancelExpense(c.id, e.id), "A Paid Expense can't be Canceled.");
  });

  it("is final: a Canceled Expense is never reactivated", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await cancelExpense(c.id, e.id);
    const final = "A Canceled Expense is final and can't be changed.";
    await expectRefused(cancelExpense(c.id, e.id), "This Expense is already Canceled.");
    await expectRefused(approveExpense(c.id, e.id, "10.00"), final);
    await expectRefused(addPayment(c.id, e.id, "10.00"), final);
    await expectRefused(updateExpense(c.id, e.id, edit("100.00")), final);
    await expectRefused(deleteExpense(c.id, e.id), final);
    expect(section(await loadExpense(e.id))).toBe("CANCELED");
  });

  it("shows on the main page as Canceled with no actions", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await approveExpense(c.id, e.id, "50.00");
    await cancelExpense(c.id, e.id);
    const data = await listExpenses(c.id);
    expect(data.expenses[0]).toMatchObject({
      section: "CANCELED",
      activePayment: null,
      canEdit: false,
      canDelete: false,
      canPay: false,
      canCancel: false,
    });
    expect(data.expenses[0].canceledAt).not.toBeNull();
    expect(data.canceledPayments).toHaveLength(1);
  });

  it("lets only one of a concurrent Cancel and Make win", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await approveExpense(c.id, e.id, "100.00");
    const results = await Promise.allSettled([
      cancelExpense(c.id, e.id),
      makePayment(c.id, p.id, c.accounts[0].id),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const after = await loadExpense(e.id);
    const paid = after.payments[0].status === "MADE";
    expect(section(after)).toBe(paid ? "PAID" : "CANCELED");
    expect(await balanceOf(c.accounts[0].id)).toBe(paid ? "900.00" : "1000.00");
  });

  it("does not find another Company's Expense", async () => {
    const mine = await company("1000.00");
    const other = await company("1000.00");
    const e = await expense(other.id);
    await expect(cancelExpense(mine.id, e.id)).rejects.toMatchObject({ name: "NotFound" });
  });
});

describe("editing and deleting an Expense", () => {
  it("refuses to edit a Paid Expense", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "100.00", c.accounts[0].id);
    await expectRefused(updateExpense(c.id, e.id, edit("200.00")), "A Paid Expense can't be edited.");
  });

  it("refuses an amount below the Made plus Approved amount", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "30.00", c.accounts[0].id);
    await approved(c.id, e.id, "20.00");
    await expectRefused(
      updateExpense(c.id, e.id, edit("49.99")),
      "Amount can't be below the Made plus Approved amount (50.00).",
    );
    const updated = await updateExpense(c.id, e.id, edit("50.00"));
    expect(updated.amount.toFixed(2)).toBe("50.00");
  });

  it("refuses an Expense amount of zero", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await expectRefused(updateExpense(c.id, e.id, edit("0")), "Amount must be greater than zero.");
  });

  it("deletes an Expense together with its pending Payment", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await pending(c.id, e.id, "40.00");
    await deleteExpense(c.id, e.id);
    expect(await prisma.payment.count()).toBe(0);
    expect(await prisma.expense.count()).toBe(0);
  });

  it("refuses to delete an Expense with an Approved, Made or Canceled Payment", async () => {
    const c = await company("1000.00");
    const message = "This Expense has a Made, Approved or Canceled Payment and can't be deleted.";

    const withApproved = await expense(c.id);
    await approved(c.id, withApproved.id, "10.00");
    await expectRefused(deleteExpense(c.id, withApproved.id), message);

    const withMade = await expense(c.id);
    await made(c.id, withMade.id, "10.00", c.accounts[0].id);
    await expectRefused(deleteExpense(c.id, withMade.id), message);

    const withCanceled = await expense(c.id);
    await canceled(c.id, withCanceled.id, "10.00");
    await expectRefused(deleteExpense(c.id, withCanceled.id), message);
  });
});

describe("Bank Accounts", () => {
  it("adds a Bank Account that counts toward the Available balance", async () => {
    const c = await company("100.00");
    const account = await createBankAccount(c.id, {
      name: "Payroll",
      balance: "250.50",
    });
    expect(account).toMatchObject({ name: "Payroll", balance: "250.50" });
    expect((await availableBalance(c.id)).toFixed(2)).toBe("350.50");
  });

  it("starts a new Bank Account at 0.00 when no balance is given", async () => {
    const c = await company();
    const account = await createBankAccount(c.id, { name: "Reserve" });
    expect(account.balance).toBe("0.00");
  });

  it("refuses a new Bank Account without a name or with a bad balance", async () => {
    const c = await company();
    await expectRefused(
      createBankAccount(c.id, { name: " " }),
      "Name is required.",
    );
    await expectRefused(
      createBankAccount(c.id, { name: "Bad", balance: "12.345" }),
      "Balance must be a number with at most two decimals.",
    );
  });

  it("lets a balance drop so the Available balance goes negative", async () => {
    const c = await company("100.00");
    const e = await expense(c.id);
    await approved(c.id, e.id, "80.00");
    await updateBankAccountBalance(c.id, c.accounts[0].id, "50.00");
    expect((await availableBalance(c.id)).toFixed(2)).toBe("-30.00");
  });

  it("deletes a Bank Account with no Made Payments, even if that leaves a shortfall", async () => {
    const c = await company("100.00", "50.00");
    const e = await expense(c.id, "150.00");
    await approved(c.id, e.id, "120.00");
    await deleteBankAccount(c.id, c.accounts[0].id);
    const { bankAccounts } = await listBankAccounts(c.id);
    expect(bankAccounts.map((a) => a.id)).toEqual([c.accounts[1].id]);
    expect((await availableBalance(c.id)).toFixed(2)).toBe("-70.00");
  });

  it("refuses to delete a Bank Account that paid a Made Payment", async () => {
    const c = await company("100.00", "50.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "40.00", c.accounts[0].id);
    const { bankAccounts } = await listBankAccounts(c.id);
    expect(bankAccounts.map((a) => a.canDelete)).toEqual([false, true]);
    await expectRefused(
      deleteBankAccount(c.id, c.accounts[0].id),
      "This Bank Account has Made Payments and can't be deleted.",
    );
  });

  it("does not delete another Company's Bank Account", async () => {
    const mine = await company("100.00");
    const other = await company("100.00");
    await expect(deleteBankAccount(mine.id, other.accounts[0].id)).rejects.toMatchObject({
      name: "NotFound",
    });
  });

  it("does not find another Company's Bank Account", async () => {
    const mine = await company("100.00");
    const other = await company("100.00");
    await expect(
      updateBankAccountBalance(mine.id, other.accounts[0].id, "1.00"),
    ).rejects.toMatchObject({ name: "NotFound" });
  });
});

describe("stale copies", () => {
  it("debits the account only once when the same Payment is Made twice", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await approved(c.id, e.id, "100.00");
    await makePayment(c.id, p.id, c.accounts[0].id);
    await expectRefused(
      makePayment(c.id, p.id, c.accounts[0].id),
      "Make refused: only an Approved Payment can be Made.",
    );
    expect(await balanceOf(c.accounts[0].id)).toBe("900.00");
  });

  it("lets only one of two concurrent Makes through", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await approved(c.id, e.id, "100.00");
    const results = await Promise.allSettled([
      makePayment(c.id, p.id, c.accounts[0].id),
      makePayment(c.id, p.id, c.accounts[0].id),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await balanceOf(c.accounts[0].id)).toBe("900.00");
  });

  it("lets only one of two concurrent Approvals spend the same money", async () => {
    const c = await company("100.00");
    const first = await expense(c.id);
    const second = await expense(c.id);
    const a = await pending(c.id, first.id, "80.00");
    const b = await pending(c.id, second.id, "80.00");
    const results = await Promise.allSettled([approvePayment(c.id, a.id), approvePayment(c.id, b.id)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await availableBalance(c.id)).toFixed(2)).toBe("20.00");
  });

  it("refuses a second Cancel", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    const p = await approved(c.id, e.id, "100.00");
    await cancelPayment(c.id, p.id);
    await expectRefused(cancelPayment(c.id, p.id), "Only an Approved Payment can be Canceled.");
  });
});

describe("database guard", () => {
  it("rejects a second Active Payment inserted directly", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await pending(c.id, e.id, "40.00");
    await expect(
      prisma.payment.create({ data: { expenseId: e.id, amount: "10.00" } }),
    ).rejects.toMatchObject({ code: "P2002" });
  });
});

describe("main page data", () => {
  it("returns sections, amounts, allowed actions and Canceled Payments", async () => {
    const c = await company("1000.00");
    const e = await expense(c.id);
    await made(c.id, e.id, "30.00", c.accounts[0].id);
    await canceled(c.id, e.id, "10.00");
    const data = await listExpenses(c.id);
    expect(data.availableBalance).toBe("970.00");
    expect(data.expenses[0]).toMatchObject({
      section: "PARTIALLY_PAID",
      outstandingAmount: "70.00",
      minimumAmount: "30.00",
      activePayment: null,
      canEdit: true,
      canDelete: false,
      canPay: true,
      canCancel: true,
      canceledAt: null,
    });
    expect(data.canceledPayments).toHaveLength(1);
    expect(data.canceledPayments[0]).toMatchObject({ amount: "10.00", expenseDescription: "Office chairs" });
  });

  it("only returns the Company's own Expenses", async () => {
    const mine = await company("1000.00");
    const other = await company("1000.00");
    await expense(other.id);
    expect((await listExpenses(mine.id)).expenses).toHaveLength(0);
  });
});
