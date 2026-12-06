import type { BankAccount, Expense, Payment } from "@prisma/client";
import { prisma } from "../db";
import { availableBalance } from "./balance";
import { NotFound, Refused } from "./errors";
import { lockBankAccounts, lockExpense } from "./locks";
import { Decimal, formatMoney, parseMoney, requirePositive, sum } from "./money";
import { requireText } from "./text";
import type {
  CanceledPaymentView,
  ExpenseView,
  ExpensesResponse,
  PaymentView,
  Section,
} from "@/app/types";

export type ExpenseWithPayments = Expense & { payments: Payment[] };

// ---------------------------------------------------------------------------
// Questions. All of them work on an Expense whose Payments are already loaded,
// so the main page can answer them for every Expense without extra queries.
// ---------------------------------------------------------------------------

function totalWithStatus(expense: ExpenseWithPayments, status: Payment["status"]): Decimal {
  return sum(expense.payments.filter((p) => p.status === status).map((p) => p.amount));
}

export function madeAmount(expense: ExpenseWithPayments): Decimal {
  return totalWithStatus(expense, "MADE");
}

/** The Expense amount minus its Made Payments. */
export function outstandingAmount(expense: ExpenseWithPayments): Decimal {
  return expense.amount.minus(madeAmount(expense));
}

/** The lowest amount the Expense can be edited down to: Made plus Approved. */
export function minimumAmount(expense: ExpenseWithPayments): Decimal {
  return madeAmount(expense).plus(totalWithStatus(expense, "APPROVED"));
}

/** The pending or Approved Payment. There is at most one. */
export function activePayment(expense: ExpenseWithPayments): Payment | null {
  return expense.payments.find((p) => p.status === "PENDING" || p.status === "APPROVED") ?? null;
}

/** The first section that applies wins. A Canceled Expense stays Canceled. */
export function section(expense: ExpenseWithPayments): Section {
  if (expense.canceledAt) return "CANCELED";
  const made = madeAmount(expense);
  if (made.gte(expense.amount)) return "PAID";
  if (expense.payments.some((p) => p.status === "APPROVED")) return "APPROVED";
  if (made.gt(0)) return "PARTIALLY_PAID";
  return "PENDING_APPROVAL";
}

// ---------------------------------------------------------------------------
// Checks. Each returns the refusal message, or null when the action is allowed.
// The actions throw that message; the can* helpers turn it into a boolean for
// the page, so every rule and its message is written exactly once.
// ---------------------------------------------------------------------------

const CANCELED_MESSAGE = "A Canceled Expense is final and can't be changed.";

export function checkCanEdit(expense: ExpenseWithPayments): string | null {
  if (expense.canceledAt) return CANCELED_MESSAGE;
  if (section(expense) === "PAID") return "A Paid Expense can't be edited.";
  return null;
}

export function checkNewAmount(expense: ExpenseWithPayments, amount: Decimal): string | null {
  const minimum = minimumAmount(expense);
  if (amount.lt(minimum)) {
    return `Amount can't be below the Made plus Approved amount (${formatMoney(minimum)}).`;
  }
  return null;
}

export function checkCanDelete(expense: ExpenseWithPayments): string | null {
  if (expense.canceledAt) return CANCELED_MESSAGE;
  if (expense.payments.some((p) => p.status !== "PENDING")) {
    return "This Expense has a Made, Approved or Canceled Payment and can't be deleted.";
  }
  return null;
}

export function checkCanTakePayment(expense: ExpenseWithPayments): string | null {
  if (expense.canceledAt) return CANCELED_MESSAGE;
  if (activePayment(expense)) return "This Expense already has an Active Payment.";
  if (section(expense) === "PAID") return "A Paid Expense can't take a new Payment.";
  return null;
}

/** Any Expense that isn't Paid or already Canceled. */
export function checkCanCancel(expense: ExpenseWithPayments): string | null {
  if (expense.canceledAt) return "This Expense is already Canceled.";
  if (section(expense) === "PAID") return "A Paid Expense can't be Canceled.";
  return null;
}

export const canEdit = (e: ExpenseWithPayments) => checkCanEdit(e) === null;
export const canDelete = (e: ExpenseWithPayments) => checkCanDelete(e) === null;
export const canPay = (e: ExpenseWithPayments) => checkCanTakePayment(e) === null;
export const canCancel = (e: ExpenseWithPayments) => checkCanCancel(e) === null;

export function refuseIf(message: string | null): void {
  if (message) throw new Refused(message);
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export interface ExpenseInput {
  description?: unknown;
  supplier?: unknown;
  amount?: unknown;
  date?: unknown;
}

function parseDate(value: unknown): Date {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Refused("Date must be a valid date (YYYY-MM-DD).");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Refused("Date must be a valid date (YYYY-MM-DD).");
  }
  return date;
}

function parseExpenseInput(input: ExpenseInput) {
  const amount = parseMoney(input.amount);
  requirePositive(amount);
  return {
    description: requireText(input.description, "Description"),
    supplier: requireText(input.supplier, "Supplier"),
    amount,
    date: parseDate(input.date),
  };
}

export async function createExpense(companyId: number, input: ExpenseInput) {
  const data = parseExpenseInput(input);
  return prisma.expense.create({ data: { ...data, ownerId: companyId } });
}

export async function updateExpense(companyId: number, expenseId: number, input: ExpenseInput) {
  return prisma.$transaction(async (tx) => {
    if (!(await lockExpense(tx, companyId, expenseId))) throw new NotFound("Expense");
    const expense = await tx.expense.findUniqueOrThrow({
      where: { id: expenseId },
      include: { payments: true },
    });
    refuseIf(checkCanEdit(expense));
    const data = parseExpenseInput(input);
    refuseIf(checkNewAmount(expense, data.amount));
    return tx.expense.update({ where: { id: expenseId }, data });
  });
}

/** Deletes the Expense together with its pending Payments. */
export async function deleteExpense(companyId: number, expenseId: number) {
  await prisma.$transaction(async (tx) => {
    if (!(await lockExpense(tx, companyId, expenseId))) throw new NotFound("Expense");
    const expense = await tx.expense.findUniqueOrThrow({
      where: { id: expenseId },
      include: { payments: true },
    });
    refuseIf(checkCanDelete(expense));
    await tx.expense.delete({ where: { id: expenseId } });
  });
}

/**
 * Cancel an Expense. Final: nothing reactivates it. Its Active Payment, if any,
 * is Canceled with it (releasing an Approved hold); Made Payments stay as they
 * are. Locks the Bank Accounts first, like every step that changes the
 * Available balance.
 */
export async function cancelExpense(companyId: number, expenseId: number) {
  return prisma.$transaction(async (tx) => {
    await lockBankAccounts(tx, companyId);
    if (!(await lockExpense(tx, companyId, expenseId))) throw new NotFound("Expense");
    const expense = await tx.expense.findUniqueOrThrow({
      where: { id: expenseId },
      include: { payments: true },
    });
    refuseIf(checkCanCancel(expense));
    await tx.payment.updateMany({
      where: { expenseId, status: { in: ["PENDING", "APPROVED"] } },
      data: { status: "CANCELED" },
    });
    return tx.expense.update({ where: { id: expenseId }, data: { canceledAt: new Date() } });
  });
}

// ---------------------------------------------------------------------------
// Main page: one query for every Expense with its Payments and their Bank
// Accounts, then every value is computed from those loaded lists.
// ---------------------------------------------------------------------------

type PaymentWithAccount = Payment & { bankAccount: BankAccount | null };

function paymentView(p: PaymentWithAccount): PaymentView {
  return {
    id: p.id,
    expenseId: p.expenseId,
    amount: formatMoney(p.amount),
    status: p.status,
    bankAccountName: p.bankAccount?.name ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export async function listExpenses(companyId: number): Promise<ExpensesResponse> {
  const [expenses, available] = await Promise.all([
    prisma.expense.findMany({
      where: { ownerId: companyId },
      include: { payments: { include: { bankAccount: true }, orderBy: { id: "asc" } } },
      orderBy: [{ date: "desc" }, { id: "desc" }],
    }),
    availableBalance(companyId),
  ]);

  const canceledPayments: CanceledPaymentView[] = [];
  const views: ExpenseView[] = expenses.map((expense) => {
    for (const p of expense.payments) {
      if (p.status === "CANCELED") {
        canceledPayments.push({ ...paymentView(p), expenseDescription: expense.description });
      }
    }
    const active = activePayment(expense);
    return {
      id: expense.id,
      description: expense.description,
      supplier: expense.supplier,
      amount: formatMoney(expense.amount),
      date: expense.date.toISOString().slice(0, 10),
      payments: expense.payments.map(paymentView),
      section: section(expense),
      outstandingAmount: formatMoney(outstandingAmount(expense)),
      minimumAmount: formatMoney(minimumAmount(expense)),
      activePayment: active ? paymentView(active as PaymentWithAccount) : null,
      canEdit: canEdit(expense),
      canDelete: canDelete(expense),
      canPay: canPay(expense),
      canCancel: canCancel(expense),
      canceledAt: expense.canceledAt?.toISOString() ?? null,
    };
  });

  return { expenses: views, canceledPayments, availableBalance: formatMoney(available) };
}
