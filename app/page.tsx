import Link from "next/link";

const steps = [
  { n: "1", title: "Connect Claude", icon: <path d="M9 7V3M15 7V3M6 7h12v4a6 6 0 0 1-12 0zM12 17v4" /> },
  { n: "2", title: "Artifact → site to share", icon: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M9 14h6M13 12l2 2-2 2" /></> },
  { n: "3", title: "Add your domain", icon: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" /></> },
];

export default function Home() {
  return (
    <main style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header style={{ borderBottom: "1px solid var(--line)" }}>
        <div className="wrap" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 16, paddingBlock: 28 }}>
          <div className="display" style={{ fontSize: 26 }}>arti<span className="red">site</span></div>
          <nav style={{ display: "flex", gap: 24, alignItems: "center", fontSize: 15 }}>
            <a href="#how" style={{ textDecoration: "none", color: "var(--grey)" }}>How it works</a>
            <Link href="/dashboard" style={{ textDecoration: "none", border: "1px solid #fff", padding: "10px 18px", borderRadius: 999 }}>My sites</Link>
          </nav>
        </div>
      </header>

      <section className="wrap" style={{ paddingBlock: "clamp(56px, 9vw, 120px) clamp(48px, 6vw, 80px)", display: "flex", flexDirection: "column", gap: 28, width: "100%" }}>
        <h1 className="display" style={{ margin: 0, fontSize: "clamp(44px, 7vw, 96px)", lineHeight: 1, maxWidth: 900 }}>
          Your Claude artifact.<br /><span className="red">Live.</span>
        </h1>
        <p style={{ margin: 0, fontSize: 20, lineHeight: 1.5, color: "var(--grey)", maxWidth: 560 }}>No GitHub. No Vercel. No Supabase. Free to build. Pay when it goes live.</p>
        <div><Link href="/new" className="btn btn-red">Connect Claude</Link></div>
      </section>

      <section id="how" className="wrap" style={{ paddingBottom: "clamp(56px, 8vw, 96px)", width: "100%" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 2, background: "var(--line)", border: "2px solid var(--line)" }}>
          {steps.map((s) => (
            <div key={s.n} style={{ background: "var(--black)", padding: "36px 32px", display: "flex", flexDirection: "column", gap: 18, minHeight: 220 }}>
              <div className="display red" style={{ fontSize: 18 }}>{s.n}</div>
              <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{s.icon}</svg>
              <h2 className="display" style={{ margin: 0, fontSize: 30, lineHeight: 1.1 }}>{s.title}</h2>
            </div>
          ))}
        </div>
      </section>

      <section style={{ background: "#fff", color: "var(--black)", marginTop: "auto", paddingBlock: "clamp(40px, 6vw, 72px)" }}>
        <div className="wrap" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 24 }}>
          <div className="display" style={{ fontSize: "clamp(28px, 4vw, 44px)", lineHeight: 1.05 }}>From $5. Live today.</div>
          <Link href="/new" className="btn btn-black">Get started</Link>
        </div>
      </section>
    </main>
  );
}
