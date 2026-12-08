import { db } from "@/lib/supabase";
import { isVisitor } from "@/lib/shim";

export const dynamic = "force-dynamic";

// Storage API for published sites. Sites run with an opaque origin ("null"), so this
// answers any origin and never uses cookies: the visitor id arrives in the body.
// Each call is one database round trip (public.site_data_op checks the plan and does the work).
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, x-artisite-visitor",
  "access-control-max-age": "86400",
};

const MAX_VALUE = 1024 * 1024;
const OPS = new Set(["get", "set", "delete", "list"]);
const ERRORS: Record<string, [string, number]> = {
  not_found: ["Site not found.", 404],
  no_save: ["This site's plan doesn't save data.", 402],
  too_many_keys: ["This site can keep up to 5000 keys per person.", 413],
  bad_op: ["Unknown operation.", 400],
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });
}
const fail = (error: string, status: number) => reply({ error }, status);

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

type Body = { op?: unknown; key?: unknown; value?: unknown; prefix?: unknown; shared?: unknown; visitor?: unknown };

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const admin = db();
  if (!admin) return fail("Artisite is still being set up.", 503);

  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body || typeof body.op !== "string" || !OPS.has(body.op)) return fail("Bad request.", 400);
  const op = body.op;

  const shared = body.shared === true;
  const visitor = body.visitor ?? req.headers.get("x-artisite-visitor");
  if (!shared && !isVisitor(visitor)) return fail("Missing visitor.", 400);
  const owner = shared ? "" : (visitor as string);

  const prefix = typeof body.prefix === "string" ? body.prefix : "";
  const key = typeof body.key === "string" ? body.key : "";
  if (op !== "list" && (key.length < 1 || key.length > 200)) return fail("Keys are 1–200 characters.", 400);
  if (op === "set") {
    if (typeof body.value !== "string") return fail("Values are text.", 400);
    if (new TextEncoder().encode(body.value).length > MAX_VALUE) return fail("That value is over 1 MB.", 413);
  }
  const value = op === "set" ? (body.value as string) : null;

  const { data, error } = await admin.rpc("site_data_op", {
    p_slug: slug, p_owner: owner, p_op: op, p_key: key || null, p_value: value, p_prefix: prefix,
  });
  if (error || !data) return fail("Storage is unavailable. Try again.", 500);
  if (data.error) {
    const [msg, status] = ERRORS[data.error] ?? ["Storage error.", 500];
    return fail(msg, status);
  }

  if (op === "list") return reply({ result: { keys: data.keys, prefix, shared } });
  if (op === "get") return reply({ result: data.found ? { key, value: data.value, shared } : null });
  if (op === "delete") return reply({ result: { key, deleted: true, shared } });
  return reply({ result: { key, value, shared } });
}
