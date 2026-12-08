import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

function wrap(html: string) {
  // Artifacts are often fragments or React snippets; make sure there's a full document.
  if (/<html[\s>]/i.test(html)) return html;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${html}</body></html>`;
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = db();
  if (!supabase) return new Response("Not set up yet.", { status: 503 });

  const { data } = await supabase.from("sites").select("html").eq("slug", slug).maybeSingle();
  if (!data) return new Response("Site not found.", { status: 404, headers: { "content-type": "text/plain" } });

  return new Response(wrap(data.html), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      // Runs the user's page in its own sandboxed origin so it can't touch Artisite itself.
      "content-security-policy": "sandbox allow-scripts allow-forms allow-popups allow-modals allow-downloads",
      "x-content-type-options": "nosniff",
      "cache-control": "public, max-age=60",
    },
  });
}
