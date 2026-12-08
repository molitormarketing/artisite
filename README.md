# Artisite

Your Claude artifact. Live.

Paste artifact code → free preview → pay to go live. Artisite runs the hosting and database so users never touch GitHub, Vercel or Supabase, and they can take everything with them if they outgrow it.

## What works (v0.2)

- Landing page (`/`)
- Email sign-in (`/login`), no passwords
- Portal (`/dashboard`): every site with its status (Draft, Live, Expired), preview or live link, Go live buttons, code download and full JSON export
- New site (`/new`): paste code → free preview for 7 days at `/p/<name>` with an Artisite badge
- Go live with Stripe Checkout: Page $5 (stays up), App $15 (1 year), Pro $25 (1 year)
- Live sites at `/s/<name>`, each run in a sandbox so it can't touch Artisite itself

## Environment variables (Vercel › Settings › Environment Variables)

| Name | Where it comes from |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase › Settings › API (already set) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase › Settings › API Keys (already set) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase › Settings › API Keys, secret key |
| `STRIPE_SECRET_KEY` | Stripe › Developers › API keys |
| `STRIPE_WEBHOOK_SECRET` | Stripe › Developers › Webhooks, after adding the endpoint below |

Stripe webhook endpoint: `https://<your-domain>/api/stripe/webhook`, event `checkout.session.completed`.

Supabase › Authentication › URL Configuration: set Site URL to your Artisite address and add `https://<your-domain>/auth/callback` to Redirect URLs.

Database: `supabase/schema.sql`.

## Next

1. Saving data inside published apps (backed by Supabase)
2. AI calls for artifacts that ask Claude (e.g. reading a photo)
3. Yearly renewals
4. Custom domains
5. Marketplace with Stripe Connect
6. One-click move to the user's own GitHub, Vercel and Supabase
7. The Claude connector (publish straight from a chat)
