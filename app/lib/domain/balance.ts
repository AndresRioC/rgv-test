import { Prisma, type BankAccount } from "@prisma/client";
import { prisma } from "../db";
import { NotFound, Refused } from "./errors";
import { requireText } from "./text";
import { Db, lockBankAccounts } from "./locks";
import { Decimal, ZERO, formatMoney, parseMoney } from "./money";
import type { BankAccountView } from "@/app/types";

/** What's in the Company's Bank Accounts, what Approved Payments hold, and what's left. */
export async function balanceSummary(companyId: number, db: Db = prisma) {
  const [accounts, approved] = await Promise.all([
    db.bankAccount.aggregate({ where: { ownerId: companyId }, _sum: { balance: true } }),
    db.payment.aggregate({
      where: { status: "APPROVED", expense: { ownerId: companyId } },
      _sum: { amount: true },
    }),
  ]);
  const inAccounts = accounts._sum.balance ?? ZERO;
  const held = approved._sum.amount ?? ZERO;
  return { inAccounts, held, available: inAccounts.minus(held) };
}

/**
 * Sum of the Company's Bank Account balances minus its Approved Payments.
 * May be negative: that's a shortfall.
 */
export async function availableBalance(companyId: number, db: Db = prisma): Promise<Decimal> {
  return (await balanceSummary(companyId, db)).available;
}

// ---------------------------------------------------------------------------
// Deleting. A Bank Account that paid a Made Payment keeps the record of where
// that money came from, so it can't be deleted (the database restricts it too).
// Payments only point at a Bank Account once they are Made.
// ---------------------------------------------------------------------------

export function checkCanDeleteBankAccount(madePaymentCount: number): string | null {
  if (madePaymentCount > 0) {
    return "This Bank Account has Made Payments and can't be deleted.";
  }
  return null;
}

function bankAccountView(account: BankAccount, madePaymentCount: number): BankAccountView {
  return {
    id: account.id,
    name: account.name,
    balance: formatMoney(account.balance),
    madePaymentCount,
    canDelete: checkCanDeleteBankAccount(madePaymentCount) === null,
  };
}

export async function listBankAccounts(companyId: number) {
  const [accounts, summary] = await Promise.all([
    prisma.bankAccount.findMany({
      where: { ownerId: companyId },
      include: { _count: { select: { payments: true } } },
      orderBy: { id: "asc" },
    }),
    balanceSummary(companyId),
  ]);
  const bankAccounts = accounts.map((a) => bankAccountView(a, a._count.payments));
  return {
    bankAccounts,
    inAccounts: formatMoney(summary.inAccounts),
    heldByApproved: formatMoney(summary.held),
    availableBalance: formatMoney(summary.available),
  };
}

export interface BankAccountInput {
  name?: unknown;
  balance?: unknown;
}

/** Adds a Bank Account to the Company. The balance defaults to 0.00. */
export async function createBankAccount(companyId: number, input: BankAccountInput) {
  const account = await prisma.bankAccount.create({
    data: {
      ownerId: companyId,
      name: requireText(input.name, "Name"),
      balance:
        input.balance === undefined || input.balance === ""
          ? ZERO
          : parseMoney(input.balance, "Balance"),
    },
  });
  return bankAccountView(account, 0);
}

/** Only the balance can change. A lower balance may make the Available balance negative. */
export async function updateBankAccountBalance(companyId: number, id: number, balance: unknown) {
  const newBalance = parseMoney(balance, "Balance");
  const { count } = await prisma.bankAccount.updateMany({
    where: { id, ownerId: companyId },
    data: { balance: newBalance },
  });
  if (count === 0) throw new NotFound("Bank Account");
}

/**
 * Deletes a Bank Account with no Made Payments. Its balance leaves the
 * Available balance, which may go negative (a shortfall), as with a balance edit.
 */
export async function deleteBankAccount(companyId: number, id: number) {
  try {
    await prisma.$transaction(async (tx) => {
      // Same first lock as every Payment step, so a Make can't debit this
      // account while it is being deleted.
      await lockBankAccounts(tx, companyId);
      const account = await tx.bankAccount.findFirst({
        where: { id, ownerId: companyId },
        include: { _count: { select: { payments: true } } },
      });
      if (!account) throw new NotFound("Bank Account");
      const refusal = checkCanDeleteBankAccount(account._count.payments);
      if (refusal) throw new Refused(refusal);
      await tx.bankAccount.delete({ where: { id } });
    });
  } catch (error) {
    // Safety net: the database's restrict rule rejected the delete.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      throw new Refused(checkCanDeleteBankAccount(1)!);
    }
    throw error;
  }
}
