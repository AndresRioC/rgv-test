import type { Metadata } from "next";
import Link from "next/link";
import LogoutButton from "./components/LogoutButton";

export const metadata: Metadata = {
  title: "Expense and Payment tracker",
  description: "Record Expenses and settle them with Payments.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <header>
          <nav>
            <ul>
              <li>
                <Link href="/bank-accounts">Bank Accounts</Link>
              </li>
              <li>
                <Link href="/expenses">Expenses</Link>
              </li>
              <li>
                <LogoutButton />
              </li>
            </ul>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
