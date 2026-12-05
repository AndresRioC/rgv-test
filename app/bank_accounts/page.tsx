import Link from "next/link";

export function generateStaticParams() {}

export default function Page() {
  return (
    <html>
      <body>
        <nav>
          <ul>
            <Link href="/">Home</Link>
            <Link href="/expenses">Expenses</Link>
            <Link href="/bank_accounts">Bank Accounts</Link>
          </ul>
        </nav>
        <h1>Hello, Bank Accounts Page!</h1>
      </body>
    </html>
  );
}
