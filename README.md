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
- Saving data (v0.3): Claude's `window.storage` (get/set/delete/list, personal or shared) works on App/Pro sites and free previews, stored in `site_data`. `localStorage` works too. Page sites keep data only until the tab closes. Export JSON includes saved data.
- AI (v0.4): sites that call Claude (`fetch` to api.anthropic.com/v1/messages or `window.claude.complete`) are routed to `/api/ai/<slug>` and paid with the owner's credits (25 free to start, +500 with Pro; 1 credit = 1¢ of cost × 1.5). Limits per visitor and per site in `lib/ai.ts`.

## Environment variables (Vercel › Settings › Environment Variables)

| Name | Where it comes from |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase › Settings › API (already set) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase › Settings › API Keys (already set) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase › Settings › API Keys, secret key |
| `STRIPE_SECRET_KEY` | Stripe › Developers › API keys |
| `ANTHROPIC_API_KEY` | Claude Console › API keys (pays for sites' AI calls) |
| `STRIPE_WEBHOOK_SECRET` | Stripe › Developers › Webhooks, after adding the endpoint below |

Stripe webhook endpoint: `https://<your-domain>/api/stripe/webhook`, event `checkout.session.completed`.

Supabase › Authentication › URL Configuration: set Site URL to your Artisite address and add `https://<your-domain>/auth/callback` to Redirect URLs.

Database: `supabase/schema.sql`.

## Next

1. Yearly renewals
2. Custom domains
3. Marketplace with Stripe Connect
4. One-click move to the user's own GitHub, Vercel and Supabase
5. The Claude connector (publish straight from a chat)
