import { Prisma, PrismaClient } from "@prisma/client";

export type Db = PrismaClient | Prisma.TransactionClient;
export type Tx = Prisma.TransactionClient;

/*
 * Row locks for Postgres (SELECT … FOR UPDATE). Every action that changes a
 * Payment or an Expense takes its locks in this fixed order, so two requests
 * can never wait on each other in a circle:
 *
 *   1. the Company's Bank Accounts
 *   2. the Expense
 *   3. the Payment
 *
 * Locking the Bank Accounts first also serializes everything that reads the
 * Available balance, so two Approvals can't both spend the same money.
 */

export async function lockBankAccounts(tx: Tx, companyId: number) {
  await tx.$queryRaw`
    SELECT id FROM bank_accounts WHERE owner_id = ${companyId} ORDER BY id FOR UPDATE`;
}

/** Returns false when the Expense doesn't exist or isn't the Company's. */
export async function lockExpense(tx: Tx, companyId: number, expenseId: number) {
  const rows = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM expenses WHERE id = ${expenseId} AND owner_id = ${companyId} FOR UPDATE`;
  return rows.length > 0;
}

export async function lockPayment(tx: Tx, paymentId: number) {
  await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId} FOR UPDATE`;
}
