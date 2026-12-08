"use client";

import { useState } from "react";
import { PLANS, type Tier } from "@/lib/plans";

export default function GoLive({ siteId }: { siteId: string }) {
  const [busy, setBusy] = useState<Tier | null>(null);
  const [error, setError] = useState("");

  async function pay(tier: Tier) {
    setBusy(tier); setError("");
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ siteId, tier }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.url) window.location.href = data.url;
    else { setError(data.error ?? "Something went wrong."); setBusy(null); }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {(Object.keys(PLANS) as Tier[]).map((t) => (
          <button key={t} className="btn" onClick={() => pay(t)} disabled={busy !== null} title={PLANS[t].blurb}
            style={{ minHeight: 44, fontSize: 15, padding: "0 16px", background: t === "app" ? "var(--red)" : "#222", color: "#fff" }}>
            {busy === t ? "Opening…" : `Go live · ${PLANS[t].name} $${PLANS[t].cents / 100}`}
          </button>
        ))}
      </div>
      {error && <p role="alert" style={{ color: "var(--red)", margin: 0, fontSize: 14 }}>{error}</p>}
    </div>
  );
}
