import { NextResponse } from "next/server";
import { userDb } from "@/lib/supabase-user";

// The link in the sign-in email lands here.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await userDb();
    await supabase.auth.exchangeCodeForSession(code);
  }
  return NextResponse.redirect(new URL("/dashboard", url.origin));
}
