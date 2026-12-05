import { prisma } from "@/app/lib/db";
import {
  addPayment,
  approvePayment,
  cancelPayment,
  createExpense,
  makePayment,
} from "@/app/lib/domain";
import { expect } from "vitest";

export async function resetDatabase() {
  // Last line of defence: never empty a database other than the test one.
  const [{ current_database: connected }] = await prisma.$queryRaw<
    { current_database: string }[]
  >`SELECT current_database()`;
  const expected = process.env.EXPECTED_TEST_DATABASE;
  if (!expected || connected !== expected) {
    throw new Error(
      `Refusing to empty "${connected}": tests must run against "${expected ?? "a test database"}".`,
    );
  }
  await prisma.$executeRawUnsafe(
    "TRUNCATE payments, expenses, bank_accounts, users RESTART IDENTITY CASCADE",
  );
}

let companyCount = 0;

/** A Company with one Bank Account per balance given. */
export async function company(...balances: string[]) {
  companyCount += 1;
  const created = await prisma.user.create({
    data: {
      email: `company${companyCount}@example.com`,
      name: `Company ${companyCount}`,
      password: "not-used-in-these-tests",
      bankAccounts: {
        create: balances.map((balance, i) => ({
          name: `Account ${i + 1}`,
          accountNumber: `ACC-${companyCount}-${i + 1}`,
          balance,
        })),
      },
    },
    include: { bankAccounts: { orderBy: { id: "asc" } } },
  });
  return { id: created.id, accounts: created.bankAccounts };
}

export function expense(companyId: number, amount = "100.00") {
  return createExpense(companyId, {
    description: "Office chairs",
    supplier: "Acme",
    amount,
    date: "2026-12-01",
  });
}

// Test data is only ever built through the domain functions, never by setting
// a status field directly.

export function pending(companyId: number, expenseId: number, amount: string) {
  return addPayment(companyId, expenseId, amount);
}

export async function approved(companyId: number, expenseId: number, amount: string) {
  const p = await pending(companyId, expenseId, amount);
  return approvePayment(companyId, p.id);
}

export async function made(companyId: number, expenseId: number, amount: string, accountId: number) {
  const p = await approved(companyId, expenseId, amount);
  return makePayment(companyId, p.id, accountId);
}

export async function canceled(companyId: number, expenseId: number, amount: string) {
  const p = await approved(companyId, expenseId, amount);
  return cancelPayment(companyId, p.id);
}

export async function loadExpense(id: number) {
  return prisma.expense.findUniqueOrThrow({ where: { id }, include: { payments: true } });
}

export async function balanceOf(accountId: number) {
  const account = await prisma.bankAccount.findUniqueOrThrow({ where: { id: accountId } });
  return account.balance.toFixed(2);
}

export async function expectRefused(promise: Promise<unknown>, message: string) {
  await expect(promise).rejects.toMatchObject({ name: "Refused", message });
}
