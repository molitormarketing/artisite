import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/supabase";
import { isVisitor } from "@/lib/shim";
import { LIMITS, TRIAL_CREDITS, creditsFor, pickModel } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Claude for published sites. The shim sends here whatever the page meant for
// api.anthropic.com/v1/messages (or window.claude.complete). We call Claude with
// Artisite's key and charge the site owner's credits. Answers look like the
// Messages API so the artifact's own code reads them unchanged.
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });
}
const fail = (type: string, message: string, status: number) => reply({ type: "error", error: { type, message } }, status);

const BEGIN_ERRORS: Record<string, [string, string, number]> = {
  not_found: ["not_found_error", "Site not found.", 404],
  no_ai: ["permission_error", "This site's plan doesn't include AI.", 402],
  no_credits: ["credits_error", "This site is out of AI credits. Its owner can add more on Artisite.", 402],
  rate_visitor: ["rate_limit_error", "Too many AI requests. Try again in a little while.", 429],
  rate_site: ["rate_limit_error", "This site has hit its daily AI limit. Try again tomorrow.", 429],
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

type Block = { type?: unknown; text?: unknown; source?: { type?: unknown; media_type?: unknown; data?: unknown; url?: unknown } };

// Keeps only what an artifact needs: text, images and PDFs. Returns the cleaned
// content and its text length, or null if something isn't allowed.
function cleanContent(content: unknown): { content: Anthropic.Beta.BetaContentBlockParam[] | string; chars: number } | null {
  if (typeof content === "string") return { content, chars: content.length };
  if (!Array.isArray(content)) return null;
  const out: Anthropic.Beta.BetaContentBlockParam[] = [];
  let chars = 0;
  for (const raw of content as Block[]) {
    if (raw?.type === "text" && typeof raw.text === "string") {
      out.push({ type: "text", text: raw.text });
      chars += raw.text.length;
    } else if ((raw?.type === "image" || raw?.type === "document") && raw.source) {
      const s = raw.source;
      if (s.type === "base64" && typeof s.data === "string" && typeof s.media_type === "string") {
        if (raw.type === "image" && /^image\/(png|jpeg|gif|webp)$/.test(s.media_type)) {
          out.push({ type: "image", source: { type: "base64", media_type: s.media_type as "image/png", data: s.data } });
        } else if (raw.type === "document" && s.media_type === "application/pdf") {
          out.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: s.data } });
        } else return null;
      } else if (s.type === "url" && typeof s.url === "string" && /^https:\/\//.test(s.url)) {
        out.push(raw.type === "image" ? { type: "image", source: { type: "url", url: s.url } } : { type: "document", source: { type: "url", url: s.url } });
      } else return null;
    } else return null;
  }
  return { content: out, chars };
}

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const admin = db();
  const key = process.env.ANTHROPIC_API_KEY;
  if (!admin || !key) return fail("api_error", "AI isn't switched on for Artisite yet.", 503);

  const raw = await req.text();
  if (raw.length > LIMITS.maxBodyBytes) return fail("request_too_large", "That request is too big.", 413);
  let body: { visitor?: unknown; req?: Record<string, unknown> };
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("invalid_request_error", "Bad request.", 400);
  }
  if (!isVisitor(body.visitor)) return fail("invalid_request_error", "Missing visitor.", 400);
  const r = body.req ?? {};

  // Rebuild the request from allowed parts only.
  if (!Array.isArray(r.messages) || r.messages.length === 0 || r.messages.length > 100) {
    return fail("invalid_request_error", "messages is required.", 400);
  }
  let chars = 0;
  const messages: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of r.messages as { role?: unknown; content?: unknown }[]) {
    if (m?.role !== "user" && m?.role !== "assistant") return fail("invalid_request_error", "Messages need a user or assistant role.", 400);
    const c = cleanContent(m.content);
    if (!c) return fail("invalid_request_error", "Only text, images and PDFs can be sent.", 400);
    chars += c.chars;
    messages.push({ role: m.role, content: c.content });
  }
  let system: string | undefined;
  if (typeof r.system === "string") system = r.system;
  else if (Array.isArray(r.system)) system = (r.system as Block[]).map((b) => (typeof b?.text === "string" ? b.text : "")).join("\n");
  chars += system?.length ?? 0;
  if (chars > LIMITS.maxTextChars) return fail("request_too_large", "That's too much text for one request.", 413);

  const model = pickModel(r.model);
  const asked = typeof r.max_tokens === "number" && r.max_tokens > 0 ? Math.floor(r.max_tokens) : 4000;
  const max_tokens = Math.min(Math.max(asked, 1024), LIMITS.maxTokens); // thinking shares this budget
  const format = (r.output_config as { format?: unknown } | undefined)?.format;

  const { data: begin, error: beginError } = await admin.rpc("ai_begin", {
    p_slug: slug, p_visitor: body.visitor, p_trial: TRIAL_CREDITS,
    p_per_hour: LIMITS.perVisitorPerHour, p_per_day: LIMITS.perSitePerDay,
  });
  if (beginError || !begin) return fail("api_error", "AI is unavailable. Try again.", 500);
  if (begin.error) {
    const [type, message, status] = BEGIN_ERRORS[begin.error] ?? ["api_error", "AI is unavailable.", 500];
    return fail(type, message, status);
  }

  const client = new Anthropic({ apiKey: key, maxRetries: 1 });
  let msg: Anthropic.Beta.BetaMessage;
  try {
    msg = await client.beta.messages.create({
      model,
      max_tokens,
      messages,
      ...(system ? { system } : {}),
      ...(format ? { output_config: { format: format as Anthropic.Beta.BetaJSONOutputFormat } } : {}),
      // Haiku has no server-side fallback; the others retry on another model if one declines.
      ...(model === "claude-haiku-5-5" ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
    });
  } catch (e) {
    if (e instanceof Anthropic.BadRequestError) return fail("invalid_request_error", "Claude couldn't read that request.", 400);
    if (e instanceof Anthropic.RateLimitError) return fail("rate_limit_error", "AI is busy. Try again in a moment.", 429);
    if (e instanceof Anthropic.APIError) return fail("api_error", "AI is unavailable. Try again.", 502);
    return fail("api_error", "AI is unavailable. Try again.", 502);
  }

  const u = msg.usage;
  const inTokens = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
  const outTokens = u.output_tokens ?? 0;
  const credits = creditsFor(msg.model, inTokens, outTokens);
  await admin.rpc("ai_charge", {
    p_user: begin.user_id, p_site: begin.site_id, p_visitor: body.visitor,
    p_credits: credits, p_model: msg.model, p_in: inTokens, p_out: outTokens,
  });

  // Artifacts read content[0].text, so send text blocks only (no thinking or fallback blocks).
  const text = msg.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => ({ type: "text" as const, text: b.text }));
  return reply({
    id: msg.id,
    type: "message",
    role: "assistant",
    model: msg.model,
    content: text.length ? text : [{ type: "text", text: "" }],
    stop_reason: msg.stop_reason,
    usage: { input_tokens: inTokens, output_tokens: outTokens },
  });
}
