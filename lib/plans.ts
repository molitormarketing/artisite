export type Tier = "page" | "app" | "pro";

export const PLANS: Record<Tier, { name: string; cents: number; years: number | null; blurb: string }> = {
  page: { name: "Page", cents: 500, years: null, blurb: "Doesn't save data. Stays up." },
  app: { name: "App", cents: 1500, years: 1, blurb: "Saves data. 1 year, then $9/yr." },
  pro: { name: "Pro", cents: 2500, years: 1, blurb: "Your domain + AI credits. 1 year, then $15/yr." },
};

export const isTier = (t: unknown): t is Tier => t === "page" || t === "app" || t === "pro";
