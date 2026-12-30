import Link from "next/link";
import { IconLogo, IconChat, IconMail, IconUsers, IconClock, IconRenew, IconKey, IconBell, IconCheck } from "@/components/Icons";

const PAINS = [
  {
    title: "You forget who renews today",
    text: "A client quietly expires, the account gets cut, and you lose the sale — and the customer.",
  },
  {
    title: "Excel and notebooks don't warn you",
    text: "A spreadsheet never tells you that three Disney+ clients end tomorrow. You find out too late.",
  },
  {
    title: "Writing every client one by one",
    text: "Same message, fifty times a week: name, service, date, price. It eats your day.",
  },
];

const FEATURES = [
  {
    Icon: IconUsers, cls: "",
    title: "All your clients in one clean list",
    text: "Name, WhatsApp, email, service, profile, price and expiry date. Search anyone in one second, filter by Netflix, Disney+ or Prime.",
  },
  {
    Icon: IconClock, cls: "red",
    title: "Expiry countdowns at a glance",
    text: "Every client is clearly Active, Expiring soon or Expired — with the exact number of days left. Nothing hides in a spreadsheet cell.",
  },
  {
    Icon: IconChat, cls: "wa",
    title: "WhatsApp reminders in 1 click",
    text: "The renewal message is already written for you — client name, service, end date and price included. You tap, WhatsApp opens, you send.",
  },
  {
    Icon: IconMail, cls: "",
    title: "Email notifications, automatically",
    text: "When a subscription expires, your client gets a clean renewal email. Connect a free Resend key and SubAlert sends it for you.",
  },
  {
    Icon: IconRenew, cls: "",
    title: "Renew in 1 tap",
    text: "Client paid? Tap Renew and their expiry extends by 30 days instantly — from today if they already expired, from the old date if not.",
  },
  {
    Icon: IconKey, cls: "",
    title: "Your own accounts, tracked too",
    text: "Follow the Netflix, Disney+ and Prime accounts you pay for, their renewal dates and how many profiles you've sold on each.",
  },
];

const FAQS = [
  {
    q: "What do I need to create an account?",
    a: "Just a business name, an email and a password. No invite code, no card — your first 7 days are completely free.",
  },
  {
    q: "How do the WhatsApp reminders work?",
    a: "Tap the green WhatsApp button next to a client and WhatsApp opens with the renewal message already written, with their name, service, expiry date and price. You just press send. Add a free Meta WhatsApp Cloud API key later and SubAlert can even send automatically.",
  },
  {
    q: "How do the email notifications work?",
    a: "Tap Email next to a client and the message opens ready in your mail app — or connect a free Resend account (3,000 emails/month) and SubAlert sends renewal emails automatically when a subscription expires.",
  },
  {
    q: "Is the trial really free?",
    a: "Yes. You get 7 days with every feature. After that it's $20 for a full year — less than $2 a month. Your clients stay saved even if you don't pay right away.",
  },
  {
    q: "Can other people see my clients?",
    a: "No. Your workspace is private to you — your client list, accounts and prices are yours alone.",
  },
  {
    q: "Can I put it on my phone like an app?",
    a: "Yes. SubAlert installs on Android from the browser, and on iPhone via Safari → Share → Add to Home Screen. Your clients are always in your pocket.",
  },
];

export default function Home() {
  return (
    <div className="landing">
      <div className="l-wrap">
        <nav className="l-nav">
          <Link href="/" className="l-logo"><IconLogo size={30} /> Sub<em>Alert</em></Link>
          <div className="l-nav-links">
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <a href="#services">Services</a>
            <a href="#pricing">Pricing</a>
            <a href="#faq">FAQ</a>
          </div>
          <div className="l-nav-cta">
            <Link href="/login" className="l-login">Log in</Link>
            <Link href="/signup" className="btn btn-primary btn-sm">Start free</Link>
          </div>
        </nav>

        {/* ── Hero ── */}
        <header className="l-hero">
          <span className="l-eyebrow"><IconBell size={14} /> For streaming subscription sellers</span>
          <h1 className="l-h1">Never lose a customer to an <span className="grad">expired subscription</span> again.</h1>
          <p className="l-sub">
            SubAlert tracks your Netflix, Disney+ and Prime Video clients in one place — and
            reminds them by WhatsApp and email before (and after) their subscription ends.
          </p>
          <div className="l-ctas">
            <Link href="/signup" className="btn btn-primary btn-lg">Start free for 7 days</Link>
            <a href="#how" className="btn btn-white btn-lg">See how it works</a>
          </div>
          <p className="l-fine">No card required · $20/year after · Works on your phone</p>

          <div className="svc-row" aria-label="Supported services">
            <span className="svc-word" style={{ color: "#F87171" }}>NETFLIX</span>
            <span className="svc-word" style={{ color: "#60A5FA" }}>Disney+</span>
            <span className="svc-word" style={{ color: "#38BDF8" }}>prime&nbsp;video</span>
          </div>

          {/* Mock preview */}
          <div className="mock" aria-hidden="true">
            <div className="mock-head">
              <span>Today&apos;s renewals</span>
              <span style={{ color: "#79829a", fontWeight: 600 }}>My Streaming Shop</span>
            </div>
            <div className="mock-stats">
              <div className="mock-stat"><div className="n">48</div><div className="l">Clients</div></div>
              <div className="mock-stat"><div className="n" style={{ color: "#fbbf24" }}>3</div><div className="l">Ending ≤ 3 days</div></div>
              <div className="mock-stat"><div className="n" style={{ color: "#f87171" }}>2</div><div className="l">Expired</div></div>
            </div>
            <div className="mock-row">
              <div>
                <span className="dot" style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: "#E50914" }} />
              </div>
              <div className="who"><b>Wideline D.</b><span>Netflix · Expired 2 days ago · HTG 300</span></div>
              <span className="mock-wa">WhatsApp reminder</span>
            </div>
            <div className="mock-row">
              <div>
                <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: "#1D4ED8" }} />
              </div>
              <div className="who"><b>Carlos M.</b><span>Disney+ · 1 day left · DOP 350</span></div>
              <span className="mock-wa">WhatsApp reminder</span>
            </div>
            <div className="mock-row">
              <div>
                <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: "#0284C7" }} />
              </div>
              <div className="who"><b>Sarah J.</b><span>Prime Video · 2 days left · USD 6</span></div>
              <span className="mock-wa">WhatsApp reminder</span>
            </div>
          </div>
        </header>

        {/* ── Pain ── */}
        <section className="l-section" style={{ paddingTop: 40 }}>
          <h2 className="l-h2">Tired of managing clients in a notebook?</h2>
          <div className="pain-grid">
            {PAINS.map((p) => (
              <div className="pain-card" key={p.title}>
                <h3 style={{ marginTop: 0 }}>{p.title}</h3>
                <p>{p.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Features ── */}
        <section className="l-section" id="features">
          <h2 className="l-h2">Everything you need, nothing you don&apos;t</h2>
          <p className="l-lead">A lighter, faster way to run your streaming business — built around one job: nobody expires without a reminder.</p>
          <div className="feat-grid">
            {FEATURES.map(({ Icon, cls, title, text }) => (
              <div className="feat-card" key={title}>
                <div className={`feat-icon ${cls}`}><Icon size={21} /></div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── How it works ── */}
        <section className="l-section" id="how">
          <h2 className="l-h2">Up and running in 3 steps</h2>
          <div className="steps">
            <div className="step">
              <div className="step-num">1</div>
              <h3>Create your free account</h3>
              <p>Your business name, an email, a password. You get 7 days free with every feature unlocked.</p>
            </div>
            <div className="step">
              <div className="step-num">2</div>
              <h3>Add your clients</h3>
              <p>Each client with their service, WhatsApp number, email, price and expiry date. Two minutes per client, less with the +30 days shortcut.</p>
            </div>
            <div className="step">
              <div className="step-num">3</div>
              <h3>Let SubAlert chase renewals</h3>
              <p>Every morning you see exactly who ends soon or expired — and you notify them on WhatsApp or email in 1 click.</p>
            </div>
          </div>
        </section>

        {/* ── Services ── */}
        <section className="l-section" id="services">
          <h2 className="l-h2">Built for the three you sell</h2>
          <div className="svc-cards">
            <div className="svc-card nf">
              <div className="word" style={{ color: "#E50914" }}>NETFLIX</div>
              <p>Profiles and slots with expiry countdowns, renewal prices in HTG, DOP or USD, and one-tap WhatsApp reminders when a profile is about to be cut.</p>
              <Link href="/signup" className="try" style={{ color: "#F87171" }}>Manage Netflix clients →</Link>
            </div>
            <div className="svc-card dp">
              <div className="word" style={{ color: "#60A5FA" }}>Disney+</div>
              <p>Track every Disney+ profile across Haiti and the Dominican Republic, with filters by service and country.</p>
              <Link href="/signup" className="try" style={{ color: "#93C5FD" }}>Manage Disney+ clients →</Link>
            </div>
            <div className="svc-card pv">
              <div className="word" style={{ color: "#38BDF8" }}>prime video</div>
              <p>Prime Video subscriptions get the same treatment: countdowns, morning digest and renewal messages ready to send.</p>
              <Link href="/signup" className="try" style={{ color: "#7DD3FC" }}>Manage Prime clients →</Link>
            </div>
          </div>
        </section>

        {/* ── Message preview ── */}
        <section className="l-section">
          <h2 className="l-h2">What your customer receives</h2>
          <p className="l-lead">No writing, no typos. The message is generated with their name, service, date and price — in English or Kreyòl.</p>
          <div className="msg-grid">
            <div className="msg-card">
              <h3><IconChat size={17} /> WhatsApp message</h3>
              <div className="wa-bubble">Bonjou Wideline, abònman Netflix ou fini depi Dec 28, 2026. Pou w kontinye gade, renouvle kounye a pou HTG 300 epi n ap aktive kont ou touswit. Reponn mesaj sa a pou w renouvle.

— My Streaming Shop</div>
            </div>
            <div className="msg-card">
              <h3><IconMail size={17} /> Email notification</h3>
              <p className="email-subj">Your Netflix subscription has expired</p>
              <p className="email-preview">Hello Wideline,

Your Netflix subscription expired on Dec 28, 2026.

To keep watching, renew now for HTG 300 and we will reactivate your account right away — just reply to this email or message us on WhatsApp.

Thank you,
My Streaming Shop</p>
            </div>
          </div>
        </section>

        {/* ── Pricing ── */}
        <section className="l-section" id="pricing">
          <h2 className="l-h2">One simple price</h2>
          <p className="l-lead">7 days free. Then one yearly payment — no tiers, no surprises.</p>
          <div className="plan-wrap">
            <div className="plan-card">
              <span className="l-eyebrow">7 days free trial</span>
              <div className="plan-price">$20 <span>/ year</span></div>
              <p style={{ color: "#9aa3ba", fontSize: 14.5 }}>Less than $2 per month</p>
              <ul className="plan-feats">
                <li><IconCheck size={17} /> Unlimited clients &amp; accounts</li>
                <li><IconCheck size={17} /> Netflix, Disney+ &amp; Prime Video</li>
                <li><IconCheck size={17} /> WhatsApp reminders in 1 click</li>
                <li><IconCheck size={17} /> Email expiry notifications</li>
                <li><IconCheck size={17} /> Morning renewal digest</li>
                <li><IconCheck size={17} /> Prices in HTG, DOP, USD or EUR</li>
              </ul>
              <Link href="/signup" className="btn btn-primary btn-lg btn-block">Start my 7 free days</Link>
              <p style={{ color: "#79829a", fontSize: 12.5, marginTop: 14 }}>Local payments accepted: MonCash, NatCash, Zelle or bank transfer.</p>
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section className="l-section" id="faq">
          <h2 className="l-h2">Questions?</h2>
          <div className="faq-list">
            {FAQS.map((f) => (
              <details className="faq-item" key={f.q}>
                <summary>{f.q}<span style={{ color: "#818cf8", fontSize: 20, lineHeight: 1 }}>+</span></summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ── Final CTA ── */}
        <section className="l-final">
          <h2 className="l-h2">Ready to stop losing renewals?</h2>
          <p className="l-lead" style={{ marginBottom: 28 }}>Create your account and add your first client in under a minute.</p>
          <Link href="/signup" className="btn btn-primary btn-lg">Start free for 7 days</Link>
        </section>
      </div>

      <footer className="l-footer">
        <div className="l-wrap">
          <Link href="/" className="l-logo" style={{ fontSize: 16 }}><IconLogo size={24} /> Sub<em>Alert</em></Link>
          <span>Streaming subscriptions, renewed on time — every time.</span>
          <span>Netflix, Disney+ &amp; Prime Video</span>
        </div>
      </footer>
    </div>
  );
}
