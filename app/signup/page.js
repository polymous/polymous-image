"use client";
// Owner ("sub-admin" seller) registration — invite-only.
// The platform superadmin creates an invite code in Admin → Platform;
// the seller opens /signup?invite=XXXX-XXXX and sets their OWN password.
// Without a valid invite this page explains that access is admin-issued.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getUser, startSession } from "@/lib/store";
import { IconLogo, IconCheck } from "@/components/Icons";

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({ code: "", business: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("invite") || params.get("code") || "";
    if (code) setForm((f) => ({ ...f, code: code.toUpperCase() }));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.code.trim()) return setError("Enter the invite code from the platform admin.");
    if (!form.email.includes("@")) return setError("Enter a valid email.");
    if (form.password.length < 10) return setError("Password must be at least 10 characters.");
    if (form.password !== form.confirm) return setError("Passwords do not match.");
    setBusy(true);
    try {
      const r = await (await fetch("/api/auth/register", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: form.code.trim(), email: form.email, password: form.password, business: form.business }),
      })).json();
      if (!r.ok) { setError(r.message || "Registration failed."); setBusy(false); return; }
      const existing = getUser();
      startSession({
        name: existing?.name || "",
        business: form.business.trim() || existing?.business || "My Streaming Shop",
        email: r.email,
        trialStart: existing?.trialStart || new Date().toISOString(),
      });
      router.push("/dashboard");
    } catch { setError("Network error — please try again."); setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-side">
        <Link href="/" className="side-brand"><IconLogo size={30} /><span>Sub<em>Alert</em></span></Link>
        <h2>Your own workspace, your own clients.</h2>
        <ul className="pts">
          <li><IconCheck size={18} /> Private client list — only you see it</li>
          <li><IconCheck size={18} /> WhatsApp + email expiry reminders</li>
          <li><IconCheck size={18} /> 7 days free to start</li>
        </ul>
      </div>

      <main className="auth-main">
        <div className="auth-card">
          <h1>Create your seller account</h1>
          <p className="sub">SubAlert accounts are issued by invitation. Enter the invite code you received from the platform admin, then choose your own password.</p>
          <form className="auth-form" onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="code">Invite code *</label>
              <input id="code" className="input" value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} placeholder="XXXX-XXXX" autoComplete="off" required />
            </div>
            <div className="field">
              <label htmlFor="business">Business name</label>
              <input id="business" className="input" value={form.business} onChange={(e) => set("business", e.target.value)} placeholder="e.g. My Streaming Shop" />
            </div>
            <div className="field">
              <label htmlFor="email">Your email *</label>
              <input id="email" type="email" className="input" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@yourshop.com" autoComplete="email" required />
            </div>
            <div className="field">
              <label htmlFor="password">Create password (10+ characters) *</label>
              <input id="password" type="password" className="input" value={form.password} onChange={(e) => set("password", e.target.value)} placeholder="A long, unique passphrase" autoComplete="new-password" required />
            </div>
            <div className="field">
              <label htmlFor="confirm">Confirm password *</label>
              <input id="confirm" type="password" className="input" value={form.confirm} onChange={(e) => set("confirm", e.target.value)} placeholder="Repeat it" autoComplete="new-password" required />
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? "Creating your workspace…" : "Create my workspace"}</button>
          </form>
          <div className="demo-note">
            No invite code yet? Ask the SubAlert admin to send you one (Admin → Platform → Create invite).
            Your password is hashed server-side — the admin cannot read it.
          </div>
          <p className="auth-foot">Already have an account? <Link href="/login">Sign in</Link></p>
        </div>
      </main>
    </div>
  );
}
