"use client";

import { useRouter } from "next/navigation";
import { callApi } from "../lib/client";

export default function LogoutButton() {
  const router = useRouter();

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
