import { NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase-user";

const MAX_BYTES = 2 * 1024 * 1024;
const SLUG = /^[a-z0-9][a-z0-9-]{2,39}$/;

function randomSlug() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

// Creates a free draft owned by the signed-in person.
export async function POST(req: Request) {
  const { supabase, user } = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  let body: { html?: string; title?: string; slug?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  const html = (body.html ?? "").trim();
  if (!html) return NextResponse.json({ error: "Paste your artifact code first." }, { status: 400 });
  if (new TextEncoder().encode(html).length > MAX_BYTES) {
    return NextResponse.json({ error: "That's over 2 MB." }, { status: 413 });
  }

  const slug = (body.slug ?? "").trim().toLowerCase() || randomSlug();
  if (!SLUG.test(slug)) {
    return NextResponse.json({ error: "Link name: 3–40 lowercase letters, numbers or dashes." }, { status: 400 });
  }

  const title = (body.title ?? "").trim().slice(0, 120) || "Untitled";
  const { data, error } = await supabase
    .from("sites")
    .insert({ user_id: user.id, slug, title, html })
    .select("id")
    .single();
  if (error) {
    const taken = error.code === "23505";
    return NextResponse.json({ error: taken ? "That link name is taken." : "Couldn't save." }, { status: taken ? 409 : 500 });
  }

  return NextResponse.json({ id: data.id, slug, preview: `/p/${slug}` });
}
