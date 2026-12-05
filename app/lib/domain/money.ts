import { Prisma } from "@prisma/client";
import { Refused } from "./errors";

export const Decimal = Prisma.Decimal;
export type Decimal = Prisma.Decimal;

export const ZERO = new Decimal(0);

export function sum(amounts: Decimal[]): Decimal {
  return amounts.reduce((total, a) => total.plus(a), ZERO);
}

export function formatMoney(amount: Decimal): string {
  return amount.toFixed(2);
}

/**
 * Turns user input into a Decimal. Anything that isn't a plain number with at
 * most two decimals is refused, so floats never reach the database.
 */
export function parseMoney(input: unknown, label = "Amount"): Decimal {
  const text = typeof input === "number" ? String(input) : input;
  if (typeof text !== "string" || !/^-?\d+(\.\d{1,2})?$/.test(text.trim())) {
    throw new Refused(`${label} must be a number with at most two decimals.`);
  }
  return new Decimal(text.trim());
}

export function requirePositive(amount: Decimal): void {
  if (amount.lte(0)) throw new Refused("Amount must be greater than zero.");
}
