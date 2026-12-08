import { db } from "@/lib/supabase";
import { LS_PREFIX, canSave, isVisitor } from "@/lib/shim";

export const dynamic = "force-dynamic";

// Storage API for published sites. Sites run with an opaque origin ("null"), so this
// answers any origin and never uses cookies: the visitor id arrives in the body.
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, x-artisite-visitor",
  "access-control-max-age": "86400",
};

const MAX_VALUE = 1024 * 1024;
const MAX_KEYS = 5000;

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });
}
const fail = (error: string, status: number) => reply({ error }, status);

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

type Body = { op?: string; key?: unknown; value?: unknown; prefix?: unknown; shared?: unknown; visitor?: unknown };

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const admin = db();
  if (!admin) return fail("Artisite is still being set up.", 503);

  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body || typeof body.op !== "string") return fail("Bad request.", 400);

  const shared = body.shared === true;
  const visitor = body.visitor ?? req.headers.get("x-artisite-visitor");
  if (!shared && !isVisitor(visitor)) return fail("Missing visitor.", 400);
  const owner = shared ? "" : (visitor as string);

  const { data: site } = await admin
    .from("sites")
    .select("id, status, tier, live_until, draft_expires_at")
    .eq("slug", slug)
    .maybeSingle();
  if (!site) return fail("Site not found.", 404);
  if (!canSave(site)) return fail("This site's plan doesn't save data.", 402);

  const rows = admin.from("site_data");
  const result = { shared };

  if (body.op === "list") {
    const prefix = typeof body.prefix === "string" ? body.prefix : "";
    let q = rows.select("key").eq("site_id", site.id).eq("owner", owner).order("key").limit(1000);
    if (prefix) q = q.like("key", `${prefix.replace(/[\\%_]/g, (c) => "\\" + c)}%`);
    const { data, error } = await q;
    if (error) return fail("Couldn't read.", 500);
    const keys = (data ?? []).map((r) => r.key).filter((k) => !k.startsWith(LS_PREFIX));
    return reply({ result: { ...result, keys, prefix } });
  }

  if (typeof body.key !== "string" || body.key.length < 1 || body.key.length > 200) {
    return fail("Keys are 1–200 characters.", 400);
  }
  const key = body.key;

  if (body.op === "get") {
    const { data, error } = await rows.select("value").eq("site_id", site.id).eq("owner", owner).eq("key", key).maybeSingle();
    if (error) return fail("Couldn't read.", 500);
    return reply({ result: data ? { ...result, key, value: data.value } : null });
  }

  if (body.op === "delete") {
    const { error } = await rows.delete().eq("site_id", site.id).eq("owner", owner).eq("key", key);
    if (error) return fail("Couldn't delete.", 500);
    return reply({ result: { ...result, key, deleted: true } });
  }

  if (body.op === "set") {
    if (typeof body.value !== "string") return fail("Values are text.", 400);
    if (new TextEncoder().encode(body.value).length > MAX_VALUE) return fail("That value is over 1 MB.", 413);

    const { count } = await rows.select("key", { count: "exact", head: true }).eq("site_id", site.id).eq("owner", owner);
    if ((count ?? 0) >= MAX_KEYS) {
      const { data: exists } = await rows.select("key").eq("site_id", site.id).eq("owner", owner).eq("key", key).maybeSingle();
      if (!exists) return fail(`This site can keep up to ${MAX_KEYS} keys per person.`, 413);
    }

    const { error } = await rows.upsert({ site_id: site.id, owner, key, value: body.value, updated_at: new Date().toISOString() });
    if (error) return fail("Couldn't save.", 500);
    return reply({ result: { ...result, key, value: body.value } });
  }

  return fail("Unknown operation.", 400);
}
