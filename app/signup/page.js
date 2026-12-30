"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startSession } from "@/lib/store";
import { IconLogo, IconCheck } from "@/components/Icons";

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({ business: "", name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.business.trim()) return setError("Please enter your business name.");
    if (!form.email.includes("@")) return setError("Please enter a valid email address.");
    if (form.password.length < 4) return setError("Password must be at least 4 characters.");
    startSession({
      name: form.name.trim(),
      business: form.business.trim(),
      email: form.email.trim(),
      trialStart: new Date().toISOString(),
    });
    router.push("/dashboard");
  };

  return (
    <div className="auth-wrap">
      <div className="auth-side">
        <Link href="/" className="side-brand"><IconLogo size={30} /><span>Sub<em>Alert</em></span></Link>
        <h2>Never lose a renewal again.</h2>
        <ul className="pts">
          <li><IconCheck size={18} /> 7 days free — every feature</li>
          <li><IconCheck size={18} /> WhatsApp + email expiry alerts</li>
          <li><IconCheck size={18} /> Then $20/year, all included</li>
        </ul>
      </div>

      <main className="auth-main">
        <div className="auth-card">
          <h1>Create your account</h1>
          <p className="sub">Free for 7 days. No credit card, no invite code.</p>
          <form className="auth-form" onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="business">Business name *</label>
              <input id="business" className="input" value={form.business} onChange={(e) => set("business", e.target.value)} placeholder="e.g. My Streaming Shop" required />
            </div>
            <div className="field">
              <label htmlFor="name">Your name</label>
              <input id="name" className="input" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Your full name" autoComplete="name" />
            </div>
            <div className="field">
              <label htmlFor="email">Email *</label>
              <input id="email" type="email" className="input" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@yourshop.com" autoComplete="email" required />
            </div>
            <div className="field">
              <label htmlFor="password">Password *</label>
              <input id="password" type="password" className="input" value={form.password} onChange={(e) => set("password", e.target.value)} placeholder="At least 4 characters" autoComplete="new-password" required />
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="btn btn-primary btn-lg btn-block">Start my 7 free days</button>
          </form>
          <div className="demo-note">
            Demo workspace: we&apos;ll add a few sample clients so you can see expirations
            and reminders right away — delete them anytime from Settings.
          </div>
          <p className="auth-foot">Already have an account? <Link href="/login">Log in</Link></p>
        </div>
      </main>
    </div>
  );
}
