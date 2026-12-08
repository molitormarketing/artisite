import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase-user";
import { PLANS, isTier } from "@/lib/plans";
import GoLive from "./GoLive";
import { TRIAL_CREDITS } from "@/lib/ai";

export const dynamic = "force-dynamic";

type Site = {
  id: string; slug: string; title: string; status: string; tier: string | null;
  draft_expires_at: string; live_until: string | null; created_at: string;
};

const day = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function state(s: Site) {
  const now = new Date();
  if (s.status === "live" && (!s.live_until || new Date(s.live_until) > now)) {
    return { label: "Live", color: "var(--red)", note: s.live_until ? `Renews ${day(s.live_until)}` : "No renewal" };
  }
  if (s.status === "live") return { label: "Expired", color: "#888", note: `Ended ${day(s.live_until!)}` };
  if (new Date(s.draft_expires_at) < now) return { label: "Preview expired", color: "#888", note: "Go live to bring it back" };
  return { label: "Draft", color: "#fff", note: `Free preview until ${day(s.draft_expires_at)}` };
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ live?: string }> }) {
  const { supabase, user } = await currentUser();
  if (!user) redirect("/login");
  const { live } = await searchParams;

  const { data } = await supabase
    .from("sites")
    .select("id, slug, title, status, tier, draft_expires_at, live_until, created_at")
    .order("created_at", { ascending: false });
  const sites = (data ?? []) as Site[];
  const { data: account } = await supabase.from("credit_accounts").select("balance").maybeSingle();

  return (
    <main className="wrap" style={{ paddingBlock: 32 }}>
      <header style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
        <Link href="/" className="display" style={{ fontSize: 26, textDecoration: "none" }}>arti<span className="red">site</span></Link>
        <div style={{ display: "flex", gap: 16, alignItems: "center", fontSize: 15, color: "var(--grey)" }}>
          <span style={{ overflowWrap: "anywhere" }}>{user.email}</span>
          <form action="/auth/signout" method="post"><button style={{ background: "none", border: 0, color: "#fff", textDecoration: "underline", cursor: "pointer", font: "inherit", minHeight: 44 }}>Sign out</button></form>
        </div>
      </header>

      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "end", gap: 16, margin: "40px 0 24px" }}>
        <div>
          <h1 className="display" style={{ fontSize: "clamp(36px, 5vw, 52px)", lineHeight: 1.05, margin: 0 }}>My sites</h1>
          <p style={{ margin: "8px 0 0", color: "var(--grey)", fontSize: 15 }}>
            AI credits: {account ? account.balance : `${TRIAL_CREDITS} free to start`}
          </p>
        </div>
        <Link href="/new" className="btn btn-red">New site</Link>
      </div>

      {live && <p style={{ background: "#1a0606", border: "1px solid var(--red)", borderRadius: 10, padding: "14px 16px", margin: "0 0 20px" }}>Payment received. Your site goes live within a minute.</p>}

      {sites.length === 0 ? (
        <div style={{ border: "1px dashed #333", borderRadius: 14, padding: "48px 24px", textAlign: "center", color: "var(--grey)" }}>
          <p style={{ fontSize: 18, margin: "0 0 18px" }}>No sites yet. Building and previewing is free.</p>
          <Link href="/new" className="btn btn-red">Paste your first artifact</Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 2, background: "var(--line)", border: "2px solid var(--line)", borderRadius: 14, overflow: "hidden" }}>
          {sites.map((s) => {
            const st = state(s);
            const isLive = st.label === "Live";
            return (
              <section key={s.id} style={{ background: "var(--black)", padding: "22px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                  <h2 className="display" style={{ fontSize: 24, margin: 0 }}>{s.title}</h2>
                  <span style={{ fontSize: 14, fontWeight: 600, color: st.color, whiteSpace: "nowrap" }}>
                    {st.label}{isTier(s.tier) ? ` · ${PLANS[s.tier].name}` : ""}
                  </span>
                </div>
                <p style={{ margin: 0, color: "var(--grey)", fontSize: 15 }}>{st.note}</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 18, fontSize: 15 }}>
                  {isLive
                    ? <a href={`/s/${s.slug}`} target="_blank" rel="noopener" style={{ color: "var(--red)" }}>/s/{s.slug}</a>
                    : <a href={`/p/${s.slug}`} target="_blank" rel="noopener">Preview</a>}
                  <a href={`/api/sites/${s.id}/export`}>Download code</a>
                  <a href={`/api/sites/${s.id}/export?format=json`}>Export all (JSON)</a>
                </div>
                {!isLive && <GoLive siteId={s.id} />}
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
