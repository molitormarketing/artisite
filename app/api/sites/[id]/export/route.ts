import { currentUser } from "@/lib/supabase-user";
import { wrap } from "@/lib/serve";
import { db } from "@/lib/supabase";

// "Take it with you": the site's code as a ready-to-host index.html, or everything as JSON.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await currentUser();
  if (!user) return new Response("Sign in first.", { status: 401 });

  const { data: site } = await supabase
    .from("sites")
    .select("id, slug, title, html, status, tier, created_at, live_until")
    .eq("id", id)
    .maybeSingle();
  if (!site) return new Response("Not found.", { status: 404 });

  const format = new URL(req.url).searchParams.get("format");
  if (format === "json") {
    // Saved data has no public policies, so read it with the server key once ownership is checked above.
    const { data: rows } = (await db()?.from("site_data").select("owner, key, value, updated_at").eq("site_id", site.id).limit(50000)) ?? { data: [] };
    const data = {
      shared: (rows ?? []).filter((r) => r.owner === "").map(({ key, value, updated_at }) => ({ key, value, updated_at })),
      personal: (rows ?? []).filter((r) => r.owner !== ""),
    };
    return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), site, data }, null, 2), {
      headers: {
        "content-type": "application/json",
        "content-disposition": `attachment; filename="${site.slug}.json"`,
      },
    });
  }
  return new Response(wrap(site.html), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-disposition": `attachment; filename="${site.slug}-index.html"`,
    },
  });
}
