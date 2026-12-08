import Stripe from "stripe";
import { db } from "@/lib/supabase";
import { PLANS, isTier } from "@/lib/plans";
import { PRO_CREDITS } from "@/lib/ai";

// Stripe calls this after a payment. Only here does a site go live.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_SECRET_KEY;
  const whsec = process.env.STRIPE_WEBHOOK_SECRET;
  const admin = db();
  if (!secret || !whsec || !admin) return new Response("Not configured.", { status: 503 });

  const stripe = new Stripe(secret);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", whsec);
  } catch {
    return new Response("Bad signature.", { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const siteId = session.metadata?.site_id;
    const tier = session.metadata?.tier;
    if (session.payment_status === "paid" && siteId && isTier(tier)) {
      const years = PLANS[tier].years;
      const liveUntil = years ? new Date(Date.now() + years * 365 * 24 * 3600 * 1000).toISOString() : null;
      // neq("status","live") makes a retried webhook a no-op, so credits are granted once.
      const { data: changed, error } = await admin
        .from("sites")
        .update({ status: "live", tier, live_until: liveUntil, updated_at: new Date().toISOString() })
        .eq("id", siteId)
        .neq("status", "live")
        .select("user_id");
      if (error) return new Response("Couldn't update.", { status: 500 });
      const owner = changed?.[0]?.user_id;
      if (tier === "pro" && owner) {
        const { error: grantError } = await admin.rpc("credit_grant", { p_user: owner, p_amount: PRO_CREDITS, p_reason: "Pro plan" });
        if (grantError) return new Response("Couldn't add credits.", { status: 500 });
      }
    }
  }

  return new Response("ok");
}
