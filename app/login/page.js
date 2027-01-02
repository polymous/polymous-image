"use client";
// Protected admin login. First visit (no admin account in the database yet)
// shows a one-time "create the admin account" setup form — the owner chooses
// the email + password in their own browser; only a scrypt hash is stored
// server-side. After that, this page is a normal sign-in.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getUser, startSession } from "@/lib/store";
import { IconLogo, IconCheck } from "@/components/Icons";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState("loading"); // loading | login | setup
  const [business, setBusiness] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((me) => {
        if (me.authed) router.replace("/dashboard");
        else setMode(me.setupNeeded ? "setup" : "login");
      })
      .catch(() => setMode("login"));
  }, [router]);

  const enter = (userEmail, businessName) => {
    const existing = getUser();
    startSession({
      name: existing?.name || "",
      business: (businessName || existing?.business || "My Streaming Shop").trim() || "My Streaming Shop",
      email: userEmail,
      trialStart: existing?.trialStart || new Date().toISOString(),
    });
    router.push("/dashboard");
  };

  const doLogin = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const r = await (await fetch("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })).json();
      if (!r.ok) {
        if (r.setupNeeded) setMode("setup");
        setError(r.message || "Login failed.");
        setBusy(false); return;
      }
      enter(r.email, business);
    } catch { setError("Network error — please try again."); setBusy(false); }
  };

  const doSetup = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.includes("@")) { setError("Enter a valid admin email."); return; }
    if (password.length < 10) { setError("Password must be at least 10 characters."); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const r = await (await fetch("/api/auth/setup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })).json();
      if (!r.ok) { setError(r.message || "Setup failed."); setBusy(false); return; }
      enter(r.email, business);
    } catch { setError("Network error — please try again."); setBusy(false); }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-side">
        <Link href="/" className="side-brand"><IconLogo size={30} /><span>Sub<em>Alert</em></span></Link>
        <h2>Your renewals, handled.</h2>
        <ul className="pts">
          <li><IconCheck size={18} /> WhatsApp + email expiry reminders</li>
          <li><IconCheck size={18} /> Netflix · Disney+ · Prime Video</li>
          <li><IconCheck size={18} /> Renewals in 1 tap</li>
        </ul>
      </div>

      <main className="auth-main">
        <div className="auth-card">
          {mode === "setup" ? (
            <>
              <h1>Create your admin account</h1>
              <p className="sub">First-time setup — this takes 30 seconds, once. You are the owner/admin of this site. Choose a strong password only you will know; store it in a password manager.</p>
              <form className="auth-form" onSubmit={doSetup} noValidate>
                <div className="field">
                  <label htmlFor="business">Business name</label>
                  <input id="business" className="input" value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="e.g. My Streaming Shop" />
                </div>
                <div className="field">
                  <label htmlFor="email">Admin email *</label>
                  <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourshop.com" autoComplete="email" required />
                </div>
                <div className="field">
                  <label htmlFor="password">Create password (10+ characters) *</label>
                  <input id="password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="A long, unique passphrase" autoComplete="new-password" required />
                </div>
                <div className="field">
                  <label htmlFor="confirm">Confirm password *</label>
                  <input id="confirm" type="password" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat it" autoComplete="new-password" required />
                </div>
                {error && <p className="form-error" role="alert">{error}</p>}
                <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? "Creating…" : "Create admin account & enter"}</button>
              </form>
              <div className="demo-note">
                Security: your password is hashed on the server (scrypt) and never stored
                in plain text — not even we can read it. Session cookie is HttpOnly, 30 days on this device.
              </div>
            </>
          ) : (
            <>
              <h1>{mode === "loading" ? "Welcome back" : "Admin sign in"}</h1>
              <p className="sub">This workspace is protected. Sign in with the admin account to manage your clients, database and reminders.</p>
              <form className="auth-form" onSubmit={doLogin} noValidate>
                <div className="field">
                  <label htmlFor="email">Admin email</label>
                  <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourshop.com" autoComplete="email" required />
                </div>
                <div className="field">
                  <label htmlFor="password">Password</label>
                  <input id="password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••••••" autoComplete="current-password" required />
                </div>
                {error && <p className="form-error" role="alert">{error}</p>}
                <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy || mode === "loading"}>{busy ? "Signing in…" : "Sign in"}</button>
              </form>
              <div className="demo-note">
                Locked out? As database owner you can reset access any time — see
                <strong> docs/ADMIN-RESUME.md → Recovery</strong> in the repository (Supabase SQL Editor).
                Never share these credentials.
              </div>
              <p className="auth-foot">First time here? <Link href="/signup">Admin setup</Link></p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
