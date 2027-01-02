"use client";
// App shell: sidebar on desktop, bottom nav on mobile, session guard.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getSession, getUser, endSession, loadJSON, KEYS, DEFAULT_SETTINGS } from "@/lib/store";
import { IconLogo, IconHome, IconUsers, IconSend, IconKey, IconGear, IconShield } from "./Icons";

const NAV = [
  { href: "/dashboard", label: "Overview", Icon: IconHome },
  { href: "/clients", label: "Clients", Icon: IconUsers },
  { href: "/notify", label: "Notifications", Icon: IconSend },
  { href: "/accounts", label: "My accounts", Icon: IconKey },
  { href: "/admin", label: "Admin", Icon: IconShield },
  { href: "/settings", label: "Settings", Icon: IconGear },
];

export default function Shell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useEffect(() => {
    const session = getSession();
    if (!session) {
      router.replace("/login");
      return;
    }
    setUser(getUser());
    setSettings((s) => ({ ...s, ...(loadJSON(KEYS.settings, {}) || {}) }));
    // Server session is the real gate (HttpOnly cookie); local marker is only a hint.
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((me) => {
        if (!me.authed) { endSession(); router.replace("/login"); return; }
        setReady(true);
      })
      .catch(() => setReady(true));
  }, [router]);

  if (!ready) {
    return (
      <div className="app-shell">
        <main className="app-main">
          <p className="muted" style={{ padding: 32 }}>Loading your workspace…</p>
        </main>
      </div>
    );
  }

  const trialStart = user?.trialStart ? new Date(user.trialStart) : new Date();
  const trialDaysLeft = Math.max(0, 7 - Math.floor((Date.now() - trialStart.getTime()) / 86400000));

  const logout = async () => {
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
    endSession();
    router.push("/");
  };

  return (
    <div className="app-shell">
      <aside className="side">
        <Link href="/" className="side-brand" aria-label="SubAlert home">
          <IconLogo size={30} />
          <span>Sub<em>Alert</em></span>
        </Link>

        <nav className="side-nav" aria-label="Workspace">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={pathname === href ? "active" : ""}>
              <Icon size={19} /> {label}
            </Link>
          ))}
        </nav>

        <div className="side-foot">
          <div className="trial-pill">
            <strong>{trialDaysLeft > 0 ? `${trialDaysLeft} day${trialDaysLeft === 1 ? "" : "s"} of free trial left` : "Free trial ended"}</strong>
            <span>Then $20 / year — everything included.</span>
            <Link href="/settings" className="trial-link">View plan</Link>
          </div>
          <p className="side-user">
            {settings.business || "My business"}
            <br />
            <span>{user?.email || ""}</span>
          </p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>Log out</button>
        </div>
      </aside>

      <main className="app-main">
        <header className="mobile-topbar">
          <span className="side-brand static"><IconLogo size={26} /><span>Sub<em>Alert</em></span></span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>Log out</button>
        </header>
        {children}
      </main>

      <nav className="bottom-nav" aria-label="Workspace">
        {NAV.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className={pathname === href ? "active" : ""}>
            <Icon size={21} />
            <span>{label === "Notifications" ? "Notify" : label === "My accounts" ? "Accounts" : label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
