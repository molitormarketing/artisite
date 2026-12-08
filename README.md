# Artisite

Your Claude artifact. Live.

Paste artifact code → get a shareable link. Artisite runs the hosting and database so users never touch GitHub, Vercel or Supabase.

## What works now (v0.1)

- Landing page (`/`)
- Publish page (`/new`): paste code, pick a link name, enter the publish key
- Live sites at `/s/<name>`, each run in a sandbox so it can't touch Artisite itself

## Setup

1. **Supabase**: create a project, open the SQL editor, run `supabase/schema.sql`.
2. **Vercel**: import this repo, then add these environment variables (see `.env.example`):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (Settings › API; server-only, never share it)
   - `PUBLISH_KEY` (any password you choose; needed to publish until accounts exist)
3. Deploy.

Local: `npm install`, copy `.env.example` to `.env.local`, `npm run dev`.

## Next

1. Storage shim: artifacts that save data keep working, backed by Supabase
2. AI calls for artifacts that ask Claude (e.g. reading a photo)
3. Accounts + payments
4. Custom domains
5. The Claude connector (publish straight from a chat)
