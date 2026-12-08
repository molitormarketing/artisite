import { NextResponse } from "next/server";
import { userDb } from "@/lib/supabase-user";

export async function POST(req: Request) {
  const supabase = await userDb();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/", req.url), { status: 303 });
}
