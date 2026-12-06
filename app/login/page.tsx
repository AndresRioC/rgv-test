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

  const registering = mode === "register";

  return (
    <main className="auth">
      <div className="auth-inner">
        <div className="auth-brand">
          <div className="brand">rgv</div>
          <p className="muted">Expense and Payment tracker</p>
        </div>

        <section className="card">
          <form onSubmit={registering ? register : signIn} className="card-pad">
            <h1 style={{ fontSize: 22 }}>{registering ? "Create an account" : "Sign in"}</h1>
            <Message notice={notice} />
            {registering && (
              <label className="field">
                Company name
                <input className="input input-lg" name="name" required maxLength={200} autoComplete="organization" />
              </label>
            )}
            <label className="field">
              Email
              <input
                className="input input-lg"
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete={registering ? "email" : "username"}
              />
            </label>
            <label className="field">
              Password
              <input
                className="input input-lg"
                name="password"
                type="password"
                required
                minLength={registering ? 8 : undefined}
                autoComplete={registering ? "new-password" : "current-password"}
              />
            </label>
            {registering && (
              <label className="field">
                Confirm password
                <input
                  className="input input-lg"
                  name="confirmPassword"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
              </label>
            )}
            <button type="submit" className="btn btn-primary btn-lg">
              {registering ? "Create account" : "Sign in"}
            </button>
          </form>
        </section>

        <p className="muted" style={{ textAlign: "center", margin: 0 }}>
          {registering ? "Already have an account? " : "New here? "}
          <button type="button" className="link-button" onClick={() => switchTo(registering ? "signIn" : "register")}>
            {registering ? "Sign in" : "Create an account"}
          </button>
        </p>
      </div>
    </main>
  );
}
