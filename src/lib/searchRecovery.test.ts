import { describe, it, expect, vi } from 'vitest';
import { normalizeTenantId, searchWithTokenRetry, parseSearchResults, savedCompaniesQuery } from '../../supabase/functions/search-companies/searchSupport';

describe('registry search recovery', () => {
  it('accepts existing health probes without treating their marker as a tenant', () => {
    expect(normalizeTenantId('health-check')).toBe('');
    expect(normalizeTenantId(undefined)).toBe('');
    expect(normalizeTenantId('5e6d1018-54bc-4afe-8236-e71fb739b5d5')).toBe('5e6d1018-54bc-4afe-8236-e71fb739b5d5');
  });
  it('refreshes a rejected shared token and retries once', async () => {
    const tokens = vi.fn(async (refresh: boolean) => refresh ? 'renewed' : 'cached');
    const search = vi.fn().mockResolvedValueOnce(new Response('', { status: 401 })).mockResolvedValueOnce(new Response('{"results":[]}'));
    expect((await searchWithTokenRetry(tokens, search)).status).toBe(200);
    expect(tokens.mock.calls).toEqual([[false], [true]]);
    expect(search.mock.calls).toEqual([['cached'], ['renewed']]);
  });
  it('stops after one retry even if the renewed token is rejected', async () => {
    const search = vi.fn(async () => new Response('', { status: 403 }));
    expect((await searchWithTokenRetry(async () => 'token', search)).status).toBe(403);
    expect(search).toHaveBeenCalledTimes(2);
  });
  it('does not create more tokens for a non-auth supplier failure', async () => {
    const tokens = vi.fn(async () => 'token');
    expect((await searchWithTokenRetry(tokens, async () => new Response('', { status: 500 }))).status).toBe(500);
    expect(tokens).toHaveBeenCalledTimes(1);
  });
  it('does not report malformed supplier data as zero matches', () => {
    expect(() => parseSearchResults('Array()', 'CY')).toThrow();
    expect(() => parseSearchResults('{"error":"unavailable"}', 'CY')).toThrow();
    expect(parseSearchResults('{"results":[]}', 'CY')).toEqual([]);
  });
  it('rejects results from an unselected country', () => {
    expect(() => parseSearchResults('{"results":[{"code":"1","name":"Acme","country":"GB"}]}', 'CY')).toThrow();
  });
  it('reuses public saved matches across sites but only within the selected country', () => {
    const builder: any = {};
    for (const method of ['from', 'select', 'eq', 'or', 'order', 'limit']) builder[method] = vi.fn(() => builder);
    savedCompaniesQuery(builder, 'cy', 'softbot');
    expect(builder.eq.mock.calls).toEqual([['country_code', 'CY']]);
    expect(builder.or).toHaveBeenCalledWith('name.ilike.%softbot%,reg_no.ilike.%softbot%');
  });
});