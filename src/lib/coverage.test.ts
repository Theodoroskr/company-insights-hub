import { describe, expect, it } from 'vitest';
import { getCoverageSummary } from './coverage';
import type { Country } from '../types/database';

describe('directory coverage summary', () => {
  it('keeps registry coverage and by-request jurisdictions separate', () => {
    const countries = [
      { iso2: 'GB', coverage_tier: 'premium' },
      { iso2: 'CY', coverage_tier: 'standard' },
      { iso2: 'RU', coverage_tier: 'on_request' },
    ] as Country[];
    expect(getCoverageSummary(countries)).toEqual({ total: 3, registry: 2, premium: 1, standard: 1, onRequest: 1 });
  });
  it('does not count duplicate or unidentified jurisdictions', () => {
    const countries = [
      { iso2: 'GB', coverage_tier: 'premium' },
      { iso2: 'gb', coverage_tier: 'premium' },
      { iso2: null, coverage_tier: 'standard' },
    ] as Country[];
    expect(getCoverageSummary(countries).total).toBe(1);
  });
});
