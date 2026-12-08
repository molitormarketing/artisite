"use client";

import Link from "next/link";
import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const field: React.CSSProperties = {
  width: "100%", background: "#111", color: "#fff", border: "1px solid #333", borderRadius: 10,
  padding: "14px 16px", fontSize: 16, fontFamily: "inherit",
};

export default function Login() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    );
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <main className="wrap" style={{ paddingBlock: 40, maxWidth: 560 }}>
      <Link href="/" className="display" style={{ fontSize: 26, textDecoration: "none" }}>arti<span className="red">site</span></Link>
      <h1 className="display" style={{ fontSize: "clamp(36px, 5vw, 52px)", lineHeight: 1.05, margin: "40px 0 24px" }}>Sign in</h1>
      {sent ? (
        <p style={{ fontSize: 18, lineHeight: 1.5 }}>Check <strong>{email}</strong> for your sign-in link.</p>
      ) : (
        <form onSubmit={send} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 8, color: "var(--grey)" }}>Email
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} style={field} />
          </label>
          {error && <p role="alert" style={{ color: "var(--red)", margin: 0 }}>{error}</p>}
          <div><button className="btn btn-red" disabled={busy}>{busy ? "Sending…" : "Email me a link"}</button></div>
        </form>
      )}
    </main>
  );
}
