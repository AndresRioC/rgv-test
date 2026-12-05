"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { callApi } from "../lib/client";
import Message, { Notice } from "../components/Message";

export default function LoginPage() {
  const router = useRouter();
  const [notice, setNotice] = useState<Notice>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await callApi("/api/auth/login", {
      email: form.get("email"),
      password: form.get("password"),
    });
    if (!result.ok) return setNotice({ kind: "error", text: result.message });
    router.push("/bank-accounts");
  }

  return (
    <>
      <h1>Sign in</h1>
      <Message notice={notice} />
      <form onSubmit={submit}>
        <p>
          <label>
            Email <input name="email" type="email" required autoComplete="username" />
          </label>
        </p>
        <p>
          <label>
            Password{" "}
            <input name="password" type="password" required autoComplete="current-password" />
          </label>
        </p>
        <button type="submit">Sign in</button>
      </form>
    </>
  );
}
