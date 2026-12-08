// "Ask Claude" inside published sites, paid for with the site owner's credits.
// Numbers here are Bee's to tune (pricing is a business call).

// 1 credit = 1 cent of Anthropic cost × MARKUP, rounded up, at least 1 per call.
export const MARKUP = 1.5;
export const TRIAL_CREDITS = 25; // once per account, on its first AI call
export const PRO_CREDITS = 500; // granted when a site goes live on Pro

export const LIMITS = {
  perVisitorPerHour: 30,
  perSitePerDay: 500,
  maxTokens: 8000, // output + thinking per call
  maxTextChars: 200_000, // text in a request (images are separate)
  maxBodyBytes: 4 * 1024 * 1024, // Vercel caps request bodies at 4.5 MB
};

// Artifacts name whatever model they were written with; map it to the current one of the same tier.
export function pickModel(requested: unknown) {
  const m = typeof requested === "string" ? requested.toLowerCase() : "";
  if (m.includes("haiku")) return "claude-haiku-5-5";
  if (m.includes("sonnet")) return "claude-sonnet-5-5";
  return "claude-opus-5-5";
}

// US dollars per million tokens (input, output). Cache reads/writes priced as input to stay conservative.
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-opus-5": [5, 25],
  "claude-sonnet-5": [2, 10],
  "claude-opus-4-8": [5, 25],
};

export function creditsFor(model: string, inputTokens: number, outputTokens: number) {
  const [pin, pout] = PRICES[model] ?? PRICES[Object.keys(PRICES).find((k) => model.startsWith(k)) ?? ""] ?? [5, 25];
  const dollars = (inputTokens * pin + outputTokens * pout) / 1_000_000;
  return Math.max(1, Math.ceil(dollars * 100 * MARKUP));
}
