import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";

const MAX_BYTES = 2 * 1024 * 1024;
const SLUG = /^[a-z0-9][a-z0-9-]{2,39}$/;

function randomSlug() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export async function POST(req: Request) {
  const supabase = db();
  if (!supabase) {
    return NextResponse.json({ error: "Storage isn't set up yet (missing Supabase env vars)." }, { status: 503 });
  }

  let body: { html?: string; title?: string; slug?: string; key?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  if (!process.env.PUBLISH_KEY || body.key !== process.env.PUBLISH_KEY) {
    return NextResponse.json({ error: "Wrong publish key." }, { status: 401 });
  }

  const html = (body.html ?? "").trim();
  if (!html) return NextResponse.json({ error: "Paste your artifact code first." }, { status: 400 });
  if (new TextEncoder().encode(html).length > MAX_BYTES) {
    return NextResponse.json({ error: "That's over 2 MB." }, { status: 413 });
  }

  const slug = (body.slug ?? "").trim().toLowerCase() || randomSlug();
  if (!SLUG.test(slug)) {
    return NextResponse.json({ error: "Name: 3–40 lowercase letters, numbers or dashes." }, { status: 400 });
  }

  const title = (body.title ?? "").trim().slice(0, 120) || "Untitled";
  const { error } = await supabase.from("sites").insert({ slug, title, html });
  if (error) {
    const taken = error.code === "23505";
    return NextResponse.json({ error: taken ? "That name is taken." : "Couldn't save." }, { status: taken ? 409 : 500 });
  }

  return NextResponse.json({ slug, path: `/s/${slug}` });
}
