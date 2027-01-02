"use client";
// SubAlert is an admin-only workspace: there is no public self-signup.
// Before the admin account exists this page points to one-time setup;
// afterwards it simply directs to the admin login.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconLogo, IconCheck } from "@/components/Icons";

export default function SignupPage() {
  const router = useRouter();
  const [setupNeeded, setSetupNeeded] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((me) => {
        if (me.authed) router.replace("/dashboard");
        else setSetupNeeded(Boolean(me.setupNeeded));
      })
      .catch(() => {});
  }, [router]);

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
          <h1>{setupNeeded ? "Set up your admin account" : "Admin-only workspace"}</h1>
          <p className="sub">
            {setupNeeded
              ? "No admin account exists yet. Create the owner account (email + strong password) to secure this site — it takes 30 seconds and only you will know the password."
              : "SubAlert workspaces are private to their owner. Public sign-up is disabled to protect your clients and database — sign in with the admin account."}
          </p>
          <Link href="/login" className="btn btn-primary btn-lg btn-block">
            {setupNeeded ? "Create admin account & enter" : "Go to admin sign in"}
          </Link>
          <div className="demo-note">
            Your data lives in your own Supabase database. The admin password is hashed
            server-side (scrypt) — see <strong>docs/ADMIN-RESUME.md</strong> for access,
            recovery and security details.
          </div>
          <p className="auth-foot">Already set up? <Link href="/login">Sign in</Link></p>
        </div>
      </main>
    </div>
  );
}
