// Display helpers for the pages. Money arrives from the API as a string with
// two decimals ("1250.00"), so it is formatted as text, never through a float.

/** "1250.00" -> "$1,250.00"; "-30.00" -> "−$30.00". */
export function money(amount: string): string {
  const negative = amount.startsWith("-");
  const [whole, cents = "00"] = (negative ? amount.slice(1) : amount).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "−" : ""}$${grouped}.${cents.padEnd(2, "0")}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-01" -> "Dec 1, 2026", with no time zone involved. */
export function date(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}
