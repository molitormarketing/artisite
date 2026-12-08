import { db } from "@/lib/supabase";
import { htmlResponse, notice, wrap } from "@/lib/serve";

export const dynamic = "force-dynamic";

// The live site. Only paid, unexpired sites are served here.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const admin = db();
  if (!admin) return notice("Artisite is still being set up.", 503);

  const { data } = await admin.from("sites").select("html, status, live_until").eq("slug", slug).maybeSingle();
  if (!data) return notice("Site not found.", 404);

  const expired = data.live_until && new Date(data.live_until) < new Date();
  if (data.status !== "live" || expired) return notice("This site isn't live right now.", 404);

  return htmlResponse(wrap(data.html));
}
