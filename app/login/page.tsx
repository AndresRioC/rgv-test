"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { callApi } from "../lib/client";
import Message, { Notice } from "../components/Message";

type Mode = "signIn" | "register";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signIn");
  const [notice, setNotice] = useState<Notice>(null);

  function switchTo(next: Mode) {
    setMode(next);
    setNotice(null);
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await callApi("/api/auth/login", {
      email: form.get("email"),
      password: form.get("password"),
    });
    if (!result.ok) return setNotice({ kind: "error", text: result.message });
    router.push("/bank-accounts");
  }

  // Registering also signs the new Company in (the register route sets the cookie).
  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get("password") !== form.get("confirmPassword")) {
      return setNotice({ kind: "error", text: "Passwords don't match." });
    }
    const result = await callApi("/api/auth/register", {
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
    });
    if (!result.ok) return setNotice({ kind: "error", text: result.message });
    router.push("/bank-accounts");
  }

  if (mode === "register") {
    return (
      <>
        <h1>Create an account</h1>
        <Message notice={notice} />
        <form onSubmit={register}>
          <p>
            <label>
              Company name <input name="name" required maxLength={200} autoComplete="organization" />
            </label>
          </p>
          <p>
            <label>
              Email <input name="email" type="email" required maxLength={254} autoComplete="email" />
            </label>
          </p>
          <p>
            <label>
              Password{" "}
              <input name="password" type="password" required minLength={8} autoComplete="new-password" />
            </label>
          </p>
          <p>
            <label>
              Confirm password{" "}
              <input
                name="confirmPassword"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
              />
            </label>
          </p>
          <button type="submit">Create account</button>
        </form>
        <p>
          Already have an account?{" "}
          <button type="button" onClick={() => switchTo("signIn")}>
            Sign in
          </button>
        </p>
      </>
    );
  }

  return (
    <>
      <h1>Sign in</h1>
      <Message notice={notice} />
      <form onSubmit={signIn}>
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
      <p>
        New here?{" "}
        <button type="button" onClick={() => switchTo("register")}>
          Create an account
        </button>
      </p>
    </>
  );
}
