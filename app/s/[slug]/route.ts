import { db } from "@/lib/supabase";
import { htmlResponse, notice, wrap } from "@/lib/serve";
import { canSave, injectShim, preloadLocalStorage, shimTag, visitorCookie, visitorFrom } from "@/lib/shim";

export const dynamic = "force-dynamic";

// The live site. Only paid, unexpired sites are served here.
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const admin = db();
  if (!admin) return notice("Artisite is still being set up.", 503);

  const { data } = await admin
    .from("sites")
    .select("id, html, status, tier, live_until, draft_expires_at")
    .eq("slug", slug)
    .maybeSingle();
  if (!data) return notice("Site not found.", 404);

  const expired = data.live_until && new Date(data.live_until) < new Date();
  if (data.status !== "live" || expired) return notice("This site isn't live right now.", 404);

  const visitor = visitorFrom(req);
  const save = canSave(data);
  const ls = save && !visitor.isNew ? await preloadLocalStorage(data.id, visitor.id) : {};
  const api = new URL(`/api/data/${slug}`, req.url).toString();
  const ai = new URL(`/api/ai/${slug}`, req.url).toString();
  const res = htmlResponse(injectShim(wrap(data.html), shimTag({ api, ai, visitor: visitor.id, save, ls })), "private, no-store");
  if (visitor.isNew) res.headers.append("set-cookie", visitorCookie(visitor.id));
  return res;
}
