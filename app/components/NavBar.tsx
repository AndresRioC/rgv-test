"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { callApi } from "../lib/client";
import type { User } from "../types";
import LogoutButton from "./LogoutButton";

const LINKS = [
  { href: "/bank-accounts", label: "Bank Accounts" },
  { href: "/expenses", label: "Expenses" },
];

/** The top bar. Hidden on the login page, where nobody is signed in. */
export default function NavBar() {
  const pathname = usePathname();
  const [companyName, setCompanyName] = useState<string | null>(null);
  const onLogin = pathname === "/login";

  // Re-read the signed-in Company whenever the page changes (e.g. after login).
  useEffect(() => {
    if (onLogin) return;
    callApi<{ user: User }>("/api/auth/me").then((result) => {
      setCompanyName(result.ok ? result.data.user.name : null);
    });
  }, [onLogin, pathname]);

  if (onLogin) return null;

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <span className="brand">rgv</span>
        <nav aria-label="Main">
          <ul className="nav">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} aria-current={pathname === link.href ? "page" : undefined}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="account">
          {companyName && <span>{companyName}</span>}
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
