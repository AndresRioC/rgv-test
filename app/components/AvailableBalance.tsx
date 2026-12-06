import { money } from "../lib/format";

/** The Available balance as a stat; a negative value shows as a shortfall. */
export default function AvailableBalance({ amount }: { amount: string }) {
  const shortfall = amount.startsWith("-");
  return (
    <div>
      <div className="stat-label">{shortfall ? "Shortfall" : "Available balance"}</div>
      <div className={`stat-value big num${shortfall ? " short" : ""}`}>{money(amount)}</div>
    </div>
  );
}
