// Kept independent of Deno so recovery rules can be regression-tested.
export const COMPANY_FIELDS = 'id, icg_code, name, reg_no, vat_no, status, country_code, slug, cached_at, legal_form';

export function normalizeTenantId(value?: string): string {
  return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : '';
}

export async function searchWithTokenRetry(
  getToken: (refresh: boolean) => Promise<string>,
  search: (token: string) => Promise<Response>,
): Promise<Response> {
  const response = await search(await getToken(false));
  if (response.status !== 401 && response.status !== 403) return response;
  await response.body?.cancel();
  return search(await getToken(true));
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
    .or(`name.ilike.%${query}%,reg_no.ilike.%${query}%`)
    .order('name').order('id').limit(10);
}