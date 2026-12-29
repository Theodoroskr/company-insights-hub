// Kept independent of Deno so recovery rules can be regression-tested.
export const COMPANY_FIELDS = 'id, icg_code, name, reg_no, vat_no, status, country_code, slug, cached_at, legal_form, name_latin:raw_source_json->>name_latin';

export function normalizeTenantId(value?: string): string {
  return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : '';
}

export async function searchWithTokenRetry(
  getToken: (refresh: boolean) => Promise<string>,
  search: (token: string) => Promise<Response>,
): Promise<Response> {
  const token = await getToken(false);
  let response: Response;
  try {
    response = await search(token);
  } catch (error) {
    // A slow country registry is not a rejected credential. Retry once with
    // the same token instead of invalidating other parallel country lookups.
    const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : '';
    if (!['TimeoutError', 'AbortError'].includes(name)) throw error;
    return search(token);
  }
  if (response.status !== 401 && response.status !== 403) return response;
  await response.body?.cancel();
  return search(await getToken(true));
}

export function unavailableSearchResponse(saved: Array<Record<string, unknown>>, headers: HeadersInit): Response {
  // Unavailability is a handled search outcome, not a function crash or zero
  // matches. Keep the warning even when no saved companies exist.
  return new Response(JSON.stringify({
    results: saved, count: saved.length, source: 'cache',
    warning: 'Live registry lookup unavailable',
  }), { status: 200, headers });
}

export function parseSearchResults(text: string, country: string): Array<Record<string, any>> {
  const payload = JSON.parse(text);
  if (!payload || !Array.isArray(payload.results)) throw new Error('Invalid supplier search response');
  return payload.results.map((row: Record<string, any>) => {
    if (!row || typeof row.code !== 'string' || !row.code || typeof row.name !== 'string' || !row.name) {
      throw new Error('Invalid supplier company');
    }
    if (row.country && String(row.country).toUpperCase() !== country.toUpperCase()) {
      throw new Error('Supplier returned an unexpected country');
    }
    return row;
  });
}

// The caller uses an anonymous client: public RLS excludes inactive tenants.
export function savedCompaniesQuery(client: any, country: string, query: string) {
  return client.from('companies').select(COMPANY_FIELDS)
    .eq('country_code', country.toUpperCase())
    .or(`name.ilike.%${query}%,reg_no.ilike.%${query}%,raw_source_json->>name_latin.ilike.%${query}%`)
    .order('name').order('id').limit(10);
}