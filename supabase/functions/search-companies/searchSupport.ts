// Kept independent of Deno so recovery rules can be regression-tested.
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

// A prefix-only Greek registry response must not erase saved substring/Latin matches.
export function emptyRegistrySearchResponse(country: string, saved: Array<Record<string, unknown>>, headers: HeadersInit): Response {
  const results = country.toLowerCase() === 'gr' ? saved : [];
  return new Response(JSON.stringify({ results, count: results.length, source: results.length ? 'cache' : 'api4all' }), { headers });
}

// The database function applies active-site visibility and returns no private columns.
export function savedCompaniesQuery(client: any, country: string, query: string) {
  return client.rpc('search_saved_companies', {
    search_country: country.toUpperCase(),
    search_query: query,
  });
}
