import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { parseVat, readViesAnswer, type VatStatus } from './vat.ts';

// Checks an EU VAT number against the European Commission's VIES service.
// Public (guests check out too), so it only ever answers valid / invalid / unavailable
// and never returns the registered name or address.

const VIES_URL = 'https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number';
const CACHE_MS = 10 * 60 * 1000;
const MAX_PER_MINUTE = 15;

const BodySchema = z.object({
  country: z.string().trim().length(2),
  vat_number: z.string().trim().min(4).max(20),
});

const cache = new Map<string, { status: VatStatus; at: number }>();
const hits = new Map<string, number[]>();

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function tooMany(ip: string, now: number): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_MINUTE;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let payload: unknown;
  try { payload = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const parsed = BodySchema.safeParse(payload);
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);

  const vat = parseVat(parsed.data.country, parsed.data.vat_number);
  // Not an EU country or not shaped like a VAT number: no need to ask the EU service.
  if (!vat) return json({ status: 'invalid' satisfies VatStatus });

  const now = Date.now();
  const key = `${vat.countryCode}${vat.number}`;
  const cached = cache.get(key);
  if (cached && now - cached.at < CACHE_MS) return json({ status: cached.status });

  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip, now)) return json({ error: 'Too many checks. Please wait a minute and try again.' }, 429);

  let status: VatStatus = 'unavailable';
  try {
    const res = await fetch(VIES_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ countryCode: vat.countryCode, vatNumber: vat.number }),
      signal: AbortSignal.timeout(12_000),
    });
    status = readViesAnswer(await res.json());
  } catch (err) {
    console.warn('VIES check failed:', err instanceof Error ? err.message : err);
  }

  // Only clear answers are remembered; an outage is retried on the next click.
  if (status !== 'unavailable') {
    if (cache.size > 2000) cache.clear();
    cache.set(key, { status, at: now });
  }
  return json({ status });
});
