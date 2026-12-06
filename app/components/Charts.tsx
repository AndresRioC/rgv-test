import { money } from "../lib/format";

// Small charts drawn with plain HTML and CSS (no chart library). Money arrives
// as two-decimal strings; it is turned into a number only to size the bars,
// and every value is printed as text beside or inside its mark.

export interface BarRow {
  label: string;
  value: string; // money, "1250.00"
  note?: string; // shown on hover and to screen readers, e.g. "3 Expenses"
}

/** Horizontal bars, one series, all from the same left baseline. */
export function BarChart({ title, rows }: { title: string; rows: BarRow[] }) {
  const max = Math.max(0, ...rows.map((r) => Number(r.value)));
  return (
    <figure className="chart bar-chart">
      <figcaption className="chart-title">{title}</figcaption>
      {rows.map((row, i) => {
        const value = Number(row.value);
        const width = max > 0 && value > 0 ? (value / max) * 100 : 0;
        const description = `${row.label}: ${money(row.value)}${row.note ? `, ${row.note}` : ""}`;
        return (
          <div
            key={`${i}-${row.label}`}
            className="bar-row"
            title={description}
          >
            <span className="bar-label" title={description}>
              {row.label}
            </span>
            <span
              className="bar-track"
              role="img"
              aria-label={description}
              title={description}
            >
              {width > 0 && (
                <span className="bar" style={{ width: `${width}%` }} />
              )}
            </span>
            <span className="bar-value num" title={description}>
              {money(row.value)}
              {row.note && <span className="muted small"> · {row.note}</span>}
            </span>
          </div>
        );
      })}
    </figure>
  );
}

/**
 * One whole split into two parts: the money in the Bank Accounts that Approved
 * Payments hold, and what is still Available. A shortfall (Available below
 * zero) can't be drawn as a share, so it is said in words instead.
 */
export function HeldSplit({
  inAccounts,
  held,
  available,
}: {
  inAccounts: string;
  held: string;
  available: string;
}) {
  const total = Number(inAccounts);
  const heldN = Number(held);
  const availableN = Number(available);
  const parts = [
    { name: "Held by Approved", value: held, n: heldN, cls: "seg-held" },
    {
      name: "Available",
      value: available,
      n: availableN,
      cls: "seg-available",
    },
  ];
  const share = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

  return (
    <figure className="chart">
      <figcaption className="chart-title">
        Where the money in the accounts stands
      </figcaption>
      {availableN < 0 || total <= 0 ? (
        <p className="muted small" style={{ margin: 0 }}>
          {availableN < 0
            ? `Approved Payments hold ${money(held)}, more than the ${money(inAccounts)} in the accounts: a shortfall of ${money(available.replace("-", ""))}.`
            : "No money in the accounts yet."}
        </p>
      ) : (
        <>
          <div
            className="seg-bar"
            role="img"
            aria-label={parts
              .map((p) => `${p.name}: ${money(p.value)} (${share(p.n)}%)`)
              .join("; ")}
          >
            {parts
              .filter((p) => p.n > 0)
              .map((p) => (
                <span
                  key={p.name}
                  className={`seg ${p.cls}`}
                  style={{ flexGrow: p.n }}
                  title={`${p.name}: ${money(p.value)} (${share(p.n)}%)`}
                >
                  {share(p.n) >= 12 && `${share(p.n)}%`}
                </span>
              ))}
          </div>
          <ul className="legend">
            {parts.map((p) => (
              <li key={p.name}>
                <span className={`swatch ${p.cls}`} aria-hidden="true" />
                {p.name} <span className="num">{money(p.value)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </figure>
  );
}
