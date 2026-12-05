import { prisma } from "../db";
import { NotFound } from "./errors";
import { Db } from "./locks";
import { Decimal, ZERO, formatMoney, parseMoney } from "./money";
import type { BankAccountView } from "@/app/types";

/**
 * Sum of the Company's Bank Account balances minus its Approved Payments.
 * May be negative: that's a shortfall.
 */
export async function availableBalance(companyId: number, db: Db = prisma): Promise<Decimal> {
  const [accounts, approved] = await Promise.all([
    db.bankAccount.aggregate({ where: { ownerId: companyId }, _sum: { balance: true } }),
    db.payment.aggregate({
      where: { status: "APPROVED", expense: { ownerId: companyId } },
      _sum: { amount: true },
    }),
  ]);
  return (accounts._sum.balance ?? ZERO).minus(approved._sum.amount ?? ZERO);
}

export async function listBankAccounts(companyId: number) {
  const [accounts, available] = await Promise.all([
    prisma.bankAccount.findMany({ where: { ownerId: companyId }, orderBy: { id: "asc" } }),
    availableBalance(companyId),
  ]);
  const bankAccounts: BankAccountView[] = accounts.map((a) => ({
    id: a.id,
    name: a.name,
    accountNumber: a.accountNumber,
    balance: formatMoney(a.balance),
  }));
  return { bankAccounts, availableBalance: formatMoney(available) };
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
