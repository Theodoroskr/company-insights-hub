// ============================================================
// Edge Function: search-companies
// Searches API4All for companies, caches results in Supabase.
// ============================================================

import { createClient } from 'npm:@supabase/supabase-js@2';

import { corsHeaders as CORS } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { normalizeTenantId, parseSearchResults, savedCompaniesQuery, searchWithTokenRetry, unavailableSearchResponse } from './searchSupport.ts';

const API_BASE = 'https://v3.api4all.io/a4a/3.0/api';

// ── Supabase admin client (service role) ─────────────────────
function getSupabase() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } }
  );
}

// ── Token management ─────────────────────────────────────────
let tokenRefresh: Promise<string> | null = null;
async function getApiToken(sb: ReturnType<typeof getSupabase>, refresh = false): Promise<string> {
  // Reuse the shared token first; only mint a new one after rejection.
  if (!refresh) {
  const { data: tokenRow } = await sb
    .from('api4all_tokens')
    .select('access_token')
    .gt('expires_at', new Date(Date.now() + 5 * 60 * 1000).toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (tokenRow?.access_token) return tokenRow.access_token;
  }
  if (tokenRefresh) return tokenRefresh;
  tokenRefresh = mintApiToken(sb);
  try { return await tokenRefresh; } finally { tokenRefresh = null; }
}

async function mintApiToken(sb: ReturnType<typeof getSupabase>): Promise<string> {
  const projectCode = Deno.env.get('API4ALL_CLIENT_ID') || Deno.env.get('API4ALL_PROJECT_CODE') || '';
  const username = Deno.env.get('API4ALL_USERNAME') ?? '';
  const password = Deno.env.get('API4ALL_PASSWORD') ?? '';
  if (!projectCode || !username || !password) throw new Error('Supplier authentication is not configured');

  // GET /token/{project_code} with Basic Auth (username:password)
  const credentials = btoa(`${username}:${password}`);
  const res = await fetch(`${API_BASE}/token/${encodeURIComponent(projectCode)}`, {
    method: 'GET',
    headers: { Authorization: `Basic ${credentials}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`Supplier authentication HTTP ${res.status}`);
  }

  const json = await res.json();
  const token: string = json.access_token;
  if (typeof token !== 'string' || !token) throw new Error('Supplier returned no access token');
  const expiresIn: number = json.expires_in ?? 3600;

  await sb.from('api4all_tokens').insert({
    access_token: token,
    expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
    project_code: projectCode,
  });

  return token;
}

// ── Slug generation ───────────────────────────────────────────
function generateSlug(name: string, regNo: string | null): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = regNo
    ? '-' + regNo.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    : '';
  return base + suffix;
}

// ── Detect search type ────────────────────────────────────────
function isRegNoSearch(q: string): boolean {
  // Matches patterns like C1234, HE1234, BN123456, etc.
  return /^[A-Z]{1,4}\d+$/.test(q.trim().toUpperCase());
}

// ── Companies House UK search ─────────────────────────────────
const CH_BASE = 'https://api.company-information.service.gov.uk';

function chAuthHeader(): string {
  const key = (Deno.env.get('COMPANIES_HOUSE_UK_API_KEY') ?? '').trim();
  return 'Basic ' + btoa(`${key}:`);
}

async function searchCompaniesHouseUK(
  sb: ReturnType<typeof getSupabase>,
  q: string,
  tenantId: string,
): Promise<Array<Record<string, unknown>>> {
  const res = await fetch(
    `${CH_BASE}/search/companies?q=${encodeURIComponent(q)}&items_per_page=20`,
    { headers: { Authorization: chAuthHeader(), Accept: 'application/json' }, signal: AbortSignal.timeout(15_000) },
  );
  if (!res.ok) {
    throw new Error(`UK registry HTTP ${res.status}`);
  }
  const json = await res.json();
  const items: Array<{
    company_number: string;
    title: string;
    company_status?: string;
    company_type?: string;
    address_snippet?: string;
  }> = json.items ?? [];

  const upserted: Array<Record<string, unknown>> = [];

  for (const it of items) {
    const baseSlug = generateSlug(it.title, it.company_number);
    let finalSlug = baseSlug;
    let attempt = 1;
    const icgCode = `GB:${it.company_number}`;

    while (true) {
      const { data: existing } = await sb
        .from('companies')
        .select('id, icg_code')
        .eq('slug', finalSlug)
        .maybeSingle();
      if (!existing || existing.icg_code === icgCode) break;
      attempt++;
      finalSlug = `${baseSlug}-${attempt}`;
    }

    const row = {
      tenant_id: tenantId || null,
      icg_code: icgCode,
      country_code: 'GB',
      name: it.title,
      reg_no: it.company_number,
      status: it.company_status ?? null,
      legal_form: it.company_type ?? null,
      registered_address: it.address_snippet ?? null,
      slug: finalSlug,
      cached_at: new Date().toISOString(),
    };

    await keepExistingTenant(sb, row);
    const { data: upRow } = await sb
      .from('companies')
      .upsert(row, { onConflict: 'icg_code' })
      .select('id, icg_code, name, reg_no, vat_no, status, country_code, slug, cached_at, legal_form, name_latin:raw_source_json->>name_latin')
      .maybeSingle();

    if (upRow) upserted.push(upRow);
  }

  return upserted;
}

// ── Main handler ─────────────────────────────────────────────
// Strip PostgREST filter syntax characters so search text can't alter the query.
function safeFilter(v: string): string {
  return String(v).replace(/[,()"'\\%*:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
}

// Never re-assign an existing company to a caller-chosen tenant.
// deno-lint-ignore no-explicit-any
async function keepExistingTenant(sb: any, row: Record<string, unknown>) {
  const { data } = await sb.from('companies').select('id').eq('icg_code', row.icg_code as string).maybeSingle();
  if (data) delete row.tenant_id;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS });
  }

  try {
    const url = new URL(req.url);
    const input = req.method === 'POST' ? await req.json() : Object.fromEntries(url.searchParams);
    const parsed = z.object({
      q: z.string().trim().max(200).default(''),
      country: z.string().regex(/^[A-Za-z]{2}$/),
      tenant_id: z.string().max(100).optional().transform(normalizeTenantId),
      fresh: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
    }).safeParse(input);
    if (!parsed.success) return new Response(JSON.stringify({ error: 'Invalid search parameters', results: [], count: 0 }), {
      status: 400, headers: { ...CORS, 'Content-Type': 'application/json' },
    });
    const { q } = parsed.data;
    let tenantId = parsed.data.tenant_id ?? '';
    const country = parsed.data.country.toLowerCase();
    const force = parsed.data.fresh === true || parsed.data.fresh === 'true';

    if (!q || q.length < 2) {
      return new Response(JSON.stringify({ results: [], count: 0, source: 'cache' }), {
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }

    const sb = getSupabase();

    // New companies are only filed under a country site that exists and is switched on.
    if (tenantId) {
      const { data: site } = await sb.from('tenants').select('id').eq('id', tenantId).eq('is_active', true).maybeSingle();
      if (!site) tenantId = '';
    }

    // Read only public company metadata through the saved-search function, regardless of which site saved it.
    const publicClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { auth: { persistSession: false } });
    const { data: saved, error: cacheError } = await savedCompaniesQuery(publicClient, country, safeFilter(q));
    if (cacheError) console.error('[search-companies] public cache read failed', { country, code: cacheError.code });
    const cached = (saved ?? []).filter((row: { cached_at: string | null }) => row.cached_at && Date.parse(row.cached_at) > Date.now() - 24 * 60 * 60 * 1000);
    if (!force) {
      if (cached.length > 0) {
        const sorted = [...cached].sort((a, b) => {
          const aU = a.name.toUpperCase();
          const bU = b.name.toUpperCase();
          const qU = q.toUpperCase();
          const aScore = aU === qU ? 0 : aU.startsWith(qU) ? 1 : 2;
          const bScore = bU === qU ? 0 : bU.startsWith(qU) ? 1 : 2;
          return aScore !== bScore ? aScore - bScore : aU.localeCompare(bU);
        });

        return new Response(
          JSON.stringify({ results: sorted, count: sorted.length, source: 'cache' }),
          { headers: { ...CORS, 'Content-Type': 'application/json' } }
        );
      }
    }

    const countryCode = country;
    const unavailable = () => unavailableSearchResponse(saved ?? [], { ...CORS, 'Content-Type': 'application/json' });

    let rawResults: Array<Record<string, any>>;
    try {
      if (countryCode === 'gb') {
        const ukResults = await searchCompaniesHouseUK(sb, q, tenantId);
        return new Response(JSON.stringify({ results: ukResults, count: ukResults.length, source: 'api4all' }), {
          headers: { ...CORS, 'Content-Type': 'application/json' },
        });
      }
      const searchType = isRegNoSearch(q) ? 'reg_no' : 'name';
      const apiUrl = `${API_BASE}/search/${encodeURIComponent(countryCode)}/${searchType}/${encodeURIComponent(q)}`;
      const apiRes = await searchWithTokenRetry(
        refresh => getApiToken(sb, refresh),
        token => fetch(apiUrl, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
          signal: AbortSignal.timeout(15_000),
        }),
      );
      if (!apiRes.ok) {
        console.error('[search-companies] supplier HTTP failure', { country, status: apiRes.status });
        return unavailable();
      }
      rawResults = parseSearchResults(await apiRes.text(), country);
    } catch (err) {
      // Never log token values, credentials or upstream response bodies.
      console.error('[search-companies] registry lookup failed', { country, failure: err instanceof SyntaxError ? 'invalid JSON' : err instanceof Error ? err.message : 'unknown' });
      return unavailable();
    }

    if (rawResults.length === 0) {
      return new Response(
        JSON.stringify({ results: [], count: 0, source: 'api4all' }),
        { headers: { ...CORS, 'Content-Type': 'application/json' } }
      );
    }

    // ── 4. Upsert into companies table ──────────────────────
    const upserted: Array<Record<string, unknown>> = [];

    for (const r of rawResults) {
      const baseSlug = generateSlug(r.name, r.reg_no ?? null);

      // Check slug uniqueness — try base slug first, then append numbers
      let finalSlug = baseSlug;
      let attempt = 1;
      while (true) {
        const { data: existing } = await sb
          .from('companies')
          .select('id, icg_code')
          .eq('slug', finalSlug)
          .maybeSingle();

        if (!existing || existing.icg_code === r.code) break;
        attempt++;
        finalSlug = `${baseSlug}-${attempt}`;
      }

      const row = {
        tenant_id: tenantId || null,
        icg_code: r.code,
        country_code: (r.country ?? countryCode).toUpperCase(),
        name: r.name,
        reg_no: r.reg_no ?? null,
        vat_no: r.vat_no ?? null,
        status: r.status ?? null,
        legal_form: r.legal_form ?? null,
        slug: finalSlug,
        cached_at: new Date().toISOString(),
      };

      await keepExistingTenant(sb, row);
      const { data: upsertedRow } = await sb
        .from('companies')
        .upsert(row, { onConflict: 'icg_code' })
        .select('id, icg_code, name, reg_no, vat_no, status, country_code, slug, cached_at, legal_form, name_latin:raw_source_json->>name_latin')
        .maybeSingle();

      if (upsertedRow) upserted.push(upsertedRow);
    }

    return new Response(
      JSON.stringify({ results: upserted, count: upserted.length, source: 'api4all' }),
      { headers: { ...CORS, 'Content-Type': 'application/json' } }
    );
  } catch (err: unknown) {
    console.error('[search-companies] request failed', { type: err instanceof Error ? err.name : 'unknown' });
    return new Response(
      JSON.stringify({ error: 'Search temporarily unavailable', results: [], count: 0 }),
      { status: 500, headers: { ...CORS, 'Content-Type': 'application/json' } }
    );
  }
});
