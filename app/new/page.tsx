"use client";

import Link from "next/link";
import { useState } from "react";

const field: React.CSSProperties = {
  width: "100%", background: "#111", color: "#fff", border: "1px solid #333", borderRadius: 10,
  padding: "14px 16px", fontSize: 16, fontFamily: "inherit",
};
const label: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 8, fontSize: 15, color: "var(--grey)" };

export default function NewSite() {
  const [html, setHtml] = useState("");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setLink("");
    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ html, title, slug, key }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong.");
      else setLink(`${window.location.origin}${data.path}`);
    } catch {
      setError("Couldn't reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="wrap" style={{ paddingBlock: 40, maxWidth: 820 }}>
      <Link href="/" className="display" style={{ fontSize: 26, textDecoration: "none" }}>arti<span className="red">site</span></Link>
      <h1 className="display" style={{ fontSize: "clamp(36px, 5vw, 56px)", lineHeight: 1.05, margin: "40px 0 28px" }}>
        Artifact <span className="red">→</span> site
      </h1>

      {link ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <p style={{ fontSize: 20, margin: 0 }}>It&apos;s live.</p>
          <a href={link} target="_blank" rel="noopener" style={{ fontSize: 20, color: "var(--red)", overflowWrap: "anywhere" }}>{link}</a>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button className="btn btn-red" onClick={() => navigator.clipboard?.writeText(link)}>Copy link</button>
            <button className="btn" style={{ background: "#222", color: "#fff" }} onClick={() => { setLink(""); setHtml(""); setSlug(""); setTitle(""); }}>Publish another</button>
          </div>
        </div>
      ) : (
        <form onSubmit={publish} style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <label style={label}>Artifact code
            <textarea required value={html} onChange={(e) => setHtml(e.target.value)} rows={14} placeholder="<!DOCTYPE html>…" style={{ ...field, fontFamily: "ui-monospace, monospace", fontSize: 14 }} />
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 18 }}>
            <label style={label}>Site name
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Dad's BP log" style={field} />
            </label>
            <label style={label}>Link name (optional)
              <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="dads-bp" style={field} />
            </label>
          </div>
          <label style={label}>Publish key
            <input required type="password" value={key} onChange={(e) => setKey(e.target.value)} style={field} />
          </label>
          {error && <p role="alert" style={{ color: "var(--red)", margin: 0 }}>{error}</p>}
          <div><button className="btn btn-red" disabled={busy}>{busy ? "Publishing…" : "Make it live"}</button></div>
        </form>
      )}
    </main>
  );
}
