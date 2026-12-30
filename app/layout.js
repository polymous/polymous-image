import "./globals.css";

export const metadata = {
  title: "SubAlert — Never lose a customer to an expired subscription",
  description:
    "Track your Netflix, Disney+ and Prime Video clients in one place. WhatsApp + email expiry reminders, renewals in 1 tap. 7 days free, then $20/year.",
  manifest: "/manifest.webmanifest",
};

export const viewport = {
  themeColor: "#0b0d12",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
