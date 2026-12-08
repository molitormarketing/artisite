"use client";

import Link from "next/link";
import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const field: React.CSSProperties = {
  width: "100%", background: "#111", color: "#fff", border: "1px solid #333", borderRadius: 10,
  padding: "14px 16px", fontSize: 16, fontFamily: "inherit",
};

// Reached from a reset-password email (already signed in by /auth/callback).
export default function NewPassword() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    );
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(error.message.toLowerCase().includes("session") ? "This link has expired. Ask for a new one." : error.message);
    else window.location.assign("/dashboard");
  }

  return (
    <main className="wrap" style={{ paddingBlock: 40, maxWidth: 560 }}>
      <Link href="/" className="display" style={{ fontSize: 26, textDecoration: "none" }}>arti<span className="red">site</span></Link>
      <h1 className="display" style={{ fontSize: "clamp(36px, 5vw, 52px)", lineHeight: 1.05, margin: "40px 0 24px" }}>New password</h1>
      <form onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 8, color: "var(--grey)" }}>Password
          <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} style={field} />
          <span style={{ fontSize: 14 }}>At least 8 characters.</span>
        </label>
        {error && <p role="alert" style={{ color: "var(--red)", margin: 0 }}>{error}</p>}
        <div><button className="btn btn-red" disabled={busy}>{busy ? "Saving…" : "Save password"}</button></div>
      </form>
    </main>
  );
}
