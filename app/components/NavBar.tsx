"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import LogoutButton from "./LogoutButton";

/** The site navigation. Hidden on the login page, where nobody is signed in. */
export default function NavBar() {
  const pathname = usePathname();
  if (pathname === "/login") return null;

  return (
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
  );
}
