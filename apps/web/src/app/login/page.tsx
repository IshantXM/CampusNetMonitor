"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { securityApi } from "@/lib/api-client";
import { isIssueCategory } from "@/lib/issue-categories";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function Login() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const data = new FormData(event.currentTarget);
    try {
      await securityApi("auth/login", { email: data.get("email"), password: data.get("password") });
      const requested = new URLSearchParams(window.location.search).get("next") ?? "";
      const allowed = ["/dashboard", "/analytics", "/dashboard#overview", "/dashboard#alerts", "/dashboard#incident-centre",
        "/dashboard#devices", "/dashboard#topology", "/dashboard#model", "/dashboard#users", "/dashboard#new-report"]
      const filtered = /^\/dashboard\?category=([a-z_]+)#incident-centre$/.exec(requested);
      const destination = allowed.includes(requested) ? requested : filtered && isIssueCategory(filtered[1])
        ? `/dashboard?category=${filtered[1]}#incident-centre` : "/dashboard";
      router.replace(destination); router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Sign-in failed"); }
    finally { setBusy(false); }
  }
  return <main className="auth-screen"><Link href="/" className="text-button">← Campus Net Monitor</Link>
    <section className="auth-card"><h1>Staff sign in</h1><p>Authorized campus operations staff only.</p>
      <form className="release-form" onSubmit={submit}>
        <label>Email address<Input name="email" type="email" autoComplete="username" required maxLength={254}/></label>
        <label>Password<Input name="password" type="password" autoComplete="current-password" required maxLength={128}/></label>
        {error && <p role="alert" className="error-text">{error}</p>}
        <Button type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in securely"}</Button>
      </form>
      <p>Accounts are provisioned by an administrator. There is no public self-registration.</p>
    </section>
  </main>;
}
