// EUR-base exchange rates for the supported display currencies, cached per
// function instance. Shared by fx-rates (what the site shows) and place-order
// (what a card is charged) so both read the same source.

export const SUPPORTED = ["EUR", "GBP", "USD", "CHF", "AED"] as const;
export type Currency = typeof SUPPORTED[number];

// Conservative fallback rates (1 EUR = X CCY) used if upstream fails.
export const FALLBACK: Record<Currency, number> = { EUR: 1, GBP: 0.85, USD: 1.08, CHF: 0.96, AED: 3.97 };

let cache: { fetchedAt: number; rates: Record<Currency, number> } | null = null;
const TTL_MS = 6 * 60 * 60 * 1000;

async function fetchLive(): Promise<Record<Currency, number>> {
  const symbols = SUPPORTED.filter((c) => c !== "EUR").join(",");
  const res = await fetch(`https://api.exchangerate.host/latest?base=EUR&symbols=${symbols}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`fx upstream ${res.status}`);
  const r = ((await res.json())?.rates ?? {}) as Record<string, number>;
  const out: Record<Currency, number> = { ...FALLBACK };
  for (const c of SUPPORTED) if (c !== "EUR" && typeof r[c] === "number" && r[c] > 0) out[c] = r[c];
  return out;
}

export async function getRates(): Promise<{ fetchedAt: number; rates: Record<Currency, number> }> {
  const now = Date.now();
  if (!cache || now - cache.fetchedAt > TTL_MS) {
    try {
      cache = { fetchedAt: now, rates: await fetchLive() };
    } catch (e) {
      console.error("[fx] upstream failed, using fallback:", e);
      cache = { fetchedAt: now, rates: FALLBACK };
    }
  }
  return cache;
}

/**
 * The rate an order is charged at. The customer's displayed rate is kept when it is
 * within 5% of ours (so the charge matches what they saw); otherwise ours is used.
 */
export function trustedRate(serverRate: number, shownRate: unknown): number {
  const shown = Number(shownRate);
  if (!Number.isFinite(shown) || shown <= 0) return serverRate;
  return Math.abs(shown - serverRate) / serverRate <= 0.05 ? shown : serverRate;
}
