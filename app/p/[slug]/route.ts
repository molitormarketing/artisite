import { db } from "@/lib/supabase";
import { htmlResponse, notice, withBadge } from "@/lib/serve";

export const dynamic = "force-dynamic";

// Free preview: drafts for 7 days, with a small Artisite badge.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const admin = db();
  if (!admin) return notice("Artisite is still being set up.", 503);

  const { data } = await admin.from("sites").select("html, status, draft_expires_at").eq("slug", slug).maybeSingle();
  if (!data) return notice("Preview not found.", 404);
  if (data.status === "draft" && new Date(data.draft_expires_at) < new Date()) {
    return notice("This preview has expired.", 410);
  }

  return htmlResponse(withBadge(data.html), "private, no-store");
}
