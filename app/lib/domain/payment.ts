import { Prisma, type Payment } from "@prisma/client";
import { prisma } from "../db";
import { availableBalance } from "./balance";
import { NotFound, Refused } from "./errors";
import {
  ExpenseWithPayments,
  checkCanTakePayment,
  outstandingAmount,
  refuseIf,
} from "./expense";
import { Tx, lockBankAccounts, lockExpense, lockPayment } from "./locks";
import { formatMoney, parseMoney, requirePositive } from "./money";

const ACTIVE_PAYMENT_MESSAGE = "This Expense already has an Active Payment.";

/**
 * Runs one Payment step in a transaction:
 *   1. checks the Payment is the Company's,
 *   2. locks Bank Accounts → Expense → Payment,
 *   3. reloads the Payment (and its Expense) so the step checks a fresh copy,
 *      never one a caller loaded earlier.
 */
async function withLockedPayment<T>(
  companyId: number,
  paymentId: number,
  step: (tx: Tx, payment: Payment, expense: ExpenseWithPayments) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const owned = await tx.payment.findFirst({
      where: { id: paymentId, expense: { ownerId: companyId } },
      select: { expenseId: true },
    });
    if (!owned) throw new NotFound("Payment");

    await lockBankAccounts(tx, companyId);
    await lockExpense(tx, companyId, owned.expenseId);
    await lockPayment(tx, paymentId);

    const expense = await tx.expense.findUniqueOrThrow({
      where: { id: owned.expenseId },
      include: { payments: true },
    });
    const payment = expense.payments.find((p) => p.id === paymentId);
    if (!payment) throw new NotFound("Payment");
    return step(tx, payment, expense);
  });
}

function isActivePaymentConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** Pay: adds a pending Payment to an Expense. */
export async function addPayment(companyId: number, expenseId: number, amountInput: unknown) {
  const amount = parseMoney(amountInput);
  try {
    return await prisma.$transaction(async (tx) => {
      if (!(await lockExpense(tx, companyId, expenseId))) throw new NotFound("Expense");
      const expense = await tx.expense.findUniqueOrThrow({
        where: { id: expenseId },
        include: { payments: true },
      });
      refuseIf(checkCanTakePayment(expense));
      requirePositive(amount);
      return tx.payment.create({ data: { expenseId, amount } });
    });
  } catch (error) {
    // Safety net: the database's partial unique index rejected a second Active Payment.
    if (isActivePaymentConflict(error)) throw new Refused(ACTIVE_PAYMENT_MESSAGE);
    throw error;
  }
}

export async function editPayment(companyId: number, paymentId: number, amountInput: unknown) {
  const amount = parseMoney(amountInput);
  return withLockedPayment(companyId, paymentId, async (tx, payment) => {
    if (payment.status !== "PENDING") throw new Refused("Only a pending Payment can be edited.");
    requirePositive(amount);
    return tx.payment.update({ where: { id: paymentId }, data: { amount } });
  });
}

export async function deletePayment(companyId: number, paymentId: number) {
  await withLockedPayment(companyId, paymentId, async (tx, payment) => {
    if (payment.status !== "PENDING") throw new Refused("Only a pending Payment can be deleted.");
    await tx.payment.delete({ where: { id: paymentId } });
  });
}

/** Approve: holds the amount against the Available balance. */
export async function approvePayment(companyId: number, paymentId: number) {
  return withLockedPayment(companyId, paymentId, async (tx, payment, expense) => {
    if (payment.status !== "PENDING") {
      throw new Refused("Approval refused: only a pending Payment can be Approved.");
    }
    if (payment.amount.lte(0)) {
      throw new Refused("Approval refused: the amount must be greater than zero.");
    }
    const outstanding = outstandingAmount(expense);
    if (payment.amount.gt(outstanding)) {
      throw new Refused(
        `Approval refused: the amount is above the Outstanding amount (${formatMoney(outstanding)}).`,
      );
    }
    const available = await availableBalance(companyId, tx);
    if (payment.amount.gt(available)) {
      throw new Refused(
        `Approval refused: the amount is above the Available balance (${formatMoney(available)}).`,
      );
    }
    return tx.payment.update({ where: { id: paymentId }, data: { status: "APPROVED" } });
  });
}

/** Make: debits the chosen Bank Account. */
export async function makePayment(companyId: number, paymentId: number, bankAccountId: unknown) {
  if (bankAccountId === undefined || bankAccountId === null || bankAccountId === "") {
    throw new Refused("Choose a Bank Account to make this Payment.");
  }
  const accountId = Number(bankAccountId);
  return withLockedPayment(companyId, paymentId, async (tx, payment) => {
    if (payment.status !== "APPROVED") {
      throw new Refused("Make refused: only an Approved Payment can be Made.");
    }
    const account = Number.isInteger(accountId)
      ? await tx.bankAccount.findUnique({ where: { id: accountId } })
      : null;
    if (!account || account.ownerId !== companyId) {
      throw new Refused("Make refused: that Bank Account belongs to another Company.");
    }
    if (account.balance.lt(payment.amount)) {
      throw new Refused("Make refused: the Bank Account balance can't cover the Payment amount.");
    }
    await tx.bankAccount.update({
      where: { id: account.id },
      data: { balance: { decrement: payment.amount } },
    });
    return tx.payment.update({
      where: { id: paymentId },
      data: { status: "MADE", bankAccountId: account.id },
    });
  });
}

/** Cancel: releases the hold. Final, and changes no balance. */
export async function cancelPayment(companyId: number, paymentId: number) {
  return withLockedPayment(companyId, paymentId, async (tx, payment) => {
    if (payment.status !== "APPROVED") {
      throw new Refused("Only an Approved Payment can be Canceled.");
    }
    return tx.payment.update({ where: { id: paymentId }, data: { status: "CANCELED" } });
  });
}
