"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getUser, startSession } from "@/lib/store";
import { IconLogo, IconCheck } from "@/components/Icons";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = (e) => {
    e.preventDefault();
    if (!email.includes("@")) return setError("Please enter a valid email address.");
    if (password.length < 4) return setError("Password must be at least 4 characters.");
    const existing = getUser();
    const user =
      existing?.email === email.trim()
        ? existing
        : {
            name: existing?.name || "",
            business: existing?.business || "My Streaming Shop",
            email: email.trim(),
            trialStart: existing?.trialStart || new Date().toISOString(),
          };
    startSession(user);
    router.push("/dashboard");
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
          <h1>Welcome back</h1>
          <p className="sub">Log in to see who needs a reminder today.</p>
          <form className="auth-form" onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourshop.com" autoComplete="email" required />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input id="password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="btn btn-primary btn-lg btn-block">Log in</button>
          </form>
          <div className="demo-note">
            Demo workspace: data is stored on this device only. Any email and password
            (4+ characters) opens your workspace — connect a database later to sync
            across devices (see README).
          </div>
          <p className="auth-foot">No account yet? <Link href="/signup">Start free for 7 days</Link></p>
        </div>
      </main>
    </div>
  );
}
