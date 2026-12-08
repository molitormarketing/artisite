import { NextResponse } from "next/server";
import Stripe from "stripe";
import { currentUser } from "@/lib/supabase-user";
import { PLANS, isTier } from "@/lib/plans";

// Starts a Stripe Checkout to take a draft live on the chosen tier.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Payments aren't switched on yet." }, { status: 503 });

  const { supabase, user } = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const { siteId, tier } = (await req.json().catch(() => ({}))) as { siteId?: string; tier?: string };
  if (!siteId || !isTier(tier)) return NextResponse.json({ error: "Bad request." }, { status: 400 });

  const { data: site } = await supabase.from("sites").select("id, title, status").eq("id", siteId).maybeSingle();
  if (!site) return NextResponse.json({ error: "Site not found." }, { status: 404 });
  if (site.status === "live") return NextResponse.json({ error: "It's already live." }, { status: 409 });

  const plan = PLANS[tier];
  const origin = new URL(req.url).origin;
  const stripe = new Stripe(secret);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: user.email ?? undefined,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: plan.cents,
          product_data: { name: `Artisite ${plan.name}: ${site.title}`, description: plan.blurb },
        },
      },
    ],
    metadata: { site_id: site.id, tier, user_id: user.id },
    success_url: `${origin}/dashboard?live=1`,
    cancel_url: `${origin}/dashboard`,
  });

  return NextResponse.json({ url: session.url });
}
