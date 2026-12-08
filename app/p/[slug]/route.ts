import { db } from "@/lib/supabase";
import { htmlResponse, notice, withBadge } from "@/lib/serve";
import { canSave, injectShim, preloadLocalStorage, shimTag, visitorCookie, visitorFrom } from "@/lib/shim";

export const dynamic = "force-dynamic";

// Free preview: drafts for 7 days, with a small Artisite badge. Saving works here too.
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const admin = db();
  if (!admin) return notice("Artisite is still being set up.", 503);

  const { data } = await admin
    .from("sites")
    .select("id, html, status, tier, live_until, draft_expires_at")
    .eq("slug", slug)
    .maybeSingle();
  if (!data) return notice("Preview not found.", 404);
  if (data.status === "draft" && new Date(data.draft_expires_at) < new Date()) {
    return notice("This preview has expired.", 410);
  }

  const visitor = visitorFrom(req);
  const save = canSave(data);
  const ls = save && !visitor.isNew ? await preloadLocalStorage(data.id, visitor.id) : {};
  const api = new URL(`/api/data/${slug}`, req.url).toString();
  const ai = new URL(`/api/ai/${slug}`, req.url).toString();
  const res = htmlResponse(injectShim(withBadge(data.html), shimTag({ api, ai, visitor: visitor.id, save, ls })), "private, no-store");
  if (visitor.isNew) res.headers.append("set-cookie", visitorCookie(visitor.id));
  return res;
}
