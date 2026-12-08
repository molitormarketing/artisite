import { NextResponse } from "next/server";
import { userDb } from "@/lib/supabase-user";

// Links in Artisite emails (sign-in, confirm, reset password) land here.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next");
  // Only same-site paths, so the link can't send people elsewhere.
  const dest = next && /^\/[a-z0-9/_-]*$/i.test(next) && !next.startsWith("//") ? next : "/dashboard";
  if (code) {
    const supabase = await userDb();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL("/login?expired=1", url.origin));
  }
  return NextResponse.redirect(new URL(dest, url.origin));
}
