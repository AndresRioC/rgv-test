"use client";

import { usePathname, useRouter } from "next/navigation";
import { callApi } from "../lib/client";

export default function LogoutButton() {
  const router = useRouter();
  const pathname = usePathname();

  // Nobody is signed in on the login page, so there's nothing to log out of.
  if (pathname === "/login") return null;

  async function logout() {
    await callApi("/api/auth/logout", {});
    router.push("/login");
  }
  return (
    <button type="button" onClick={logout}>
      Log out
    </button>
  );
}
