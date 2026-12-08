"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const field: React.CSSProperties = {
  width: "100%", background: "#111", color: "#fff", border: "1px solid #333", borderRadius: 10,
  padding: "14px 16px", fontSize: 16, fontFamily: "inherit",
};
const linkBtn: React.CSSProperties = {
  background: "none", border: 0, color: "#fff", textDecoration: "underline", cursor: "pointer",
  font: "inherit", fontSize: 15, padding: 0, minHeight: 44,
};

type Mode = "signin" | "signup" | "link" | "reset";

const TITLES: Record<Mode, string> = { signin: "Sign in", signup: "Create account", link: "Email me a link", reset: "Reset password" };
const BUTTONS: Record<Mode, string> = { signin: "Sign in", signup: "Create account", link: "Email me a link", reset: "Send reset link" };

function friendly(message: string) {
  const m = message.toLowerCase();
  if (m.includes("rate limit")) return "Too many emails sent. Wait a few minutes, or sign in with your password.";
  if (m.includes("invalid login")) return "That email and password don't match.";
  if (m.includes("not confirmed")) return "Confirm your email first: open the link we sent you.";
  if (m.includes("already registered")) return "You already have an account. Sign in instead.";
  return message;
}

export default function Login() {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("expired")) {
      setError("That link has expired or was already used. Sign in with your password, or ask for a new link.");
    }
  }, []);
  const [busy, setBusy] = useState(false);

  function go(m: Mode) {
    setMode(m); setError(""); setNote("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setNote("");
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    );
    const callback = `${window.location.origin}/auth/callback`;

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error) return window.location.assign("/dashboard");
      setError(friendly(error.message));
    } else if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: callback } });
      if (error) setError(friendly(error.message));
      else if (data.session) return window.location.assign("/dashboard");
      // Supabase answers an already-used email with an empty identity list and sends nothing.
      else if (data.user && data.user.identities?.length === 0) {
        setError("You already have an account. Sign in, or use Forgot password? to set a password.");
        setMode("signin");
      }
      else setNote(`Check ${email} to confirm your account, then sign in.`);
    } else if (mode === "link") {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: callback } });
      if (error) setError(friendly(error.message));
      else setNote(`Check ${email} for your sign-in link.`);
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${callback}?next=/account/password` });
      if (error) setError(friendly(error.message));
      else setNote(`Check ${email} for a link to set a new password.`);
    }
    setBusy(false);
  }

  const needsPassword = mode === "signin" || mode === "signup";

  return (
    <main className="wrap" style={{ paddingBlock: 40, maxWidth: 560 }}>
      <Link href="/" className="display" style={{ fontSize: 26, textDecoration: "none" }}>arti<span className="red">site</span></Link>
      <h1 className="display" style={{ fontSize: "clamp(36px, 5vw, 52px)", lineHeight: 1.05, margin: "40px 0 24px" }}>{TITLES[mode]}</h1>
      {note ? (
        <p role="status" style={{ fontSize: 18, lineHeight: 1.5 }}>{note}</p>
      ) : (
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 8, color: "var(--grey)" }}>Email
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} style={field} />
          </label>
          {needsPassword && (
            <label style={{ display: "flex", flexDirection: "column", gap: 8, color: "var(--grey)" }}>Password
              <input
                type="password" required minLength={mode === "signup" ? 8 : undefined}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password} onChange={(e) => setPassword(e.target.value)} style={field}
              />
              {mode === "signup" && <span style={{ fontSize: 14 }}>At least 8 characters.</span>}
            </label>
          )}
          {error && <p role="alert" style={{ color: "var(--red)", margin: 0 }}>{error}</p>}
          <div><button className="btn btn-red" disabled={busy}>{busy ? "One moment…" : BUTTONS[mode]}</button></div>
        </form>
      )}
      <nav aria-label="Other ways to sign in" style={{ display: "flex", flexWrap: "wrap", gap: "4px 20px", marginTop: 28, color: "var(--grey)" }}>
        {mode !== "signin" && <button type="button" style={linkBtn} onClick={() => go("signin")}>Sign in with password</button>}
        {mode !== "signup" && <button type="button" style={linkBtn} onClick={() => go("signup")}>Create an account</button>}
        {mode !== "link" && <button type="button" style={linkBtn} onClick={() => go("link")}>Email me a link instead</button>}
        {mode === "signin" && <button type="button" style={linkBtn} onClick={() => go("reset")}>Forgot password?</button>}
      </nav>
    </main>
  );
}
