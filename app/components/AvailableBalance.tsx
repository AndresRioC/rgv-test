/** The Available balance; a negative value shows as a shortfall. */
export default function AvailableBalance({ amount }: { amount: string }) {
  const shortfall = amount.startsWith("-");
  return (
    <p>
      Available balance: <strong>{amount}</strong>
      {shortfall && <strong> (shortfall of {amount.slice(1)})</strong>}
    </p>
  );
}
