// ============================================================
// fx-rates
// Returns daily-cached EUR-base FX rates for the supported
// display currencies. Source: exchangerate.host (free, no key).
// ============================================================
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

import { FALLBACK, SUPPORTED, getRates } from "../_shared/fx.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const cache = await getRates();

    return new Response(
      JSON.stringify({
        base: "EUR",
        rates: cache.rates,
        fetched_at: new Date(cache.fetchedAt).toISOString(),
        supported: SUPPORTED,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ base: "EUR", rates: FALLBACK, error: message }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
