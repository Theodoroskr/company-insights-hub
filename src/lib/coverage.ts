import type { Country } from '../types/database';

/** Counts only identifiable jurisdictions, once, from the current directory. */
export function getCoverageSummary(countries: Country[]) {
  const unique = new Map(countries.filter(c => c.iso2).map(c => [c.iso2.toUpperCase(), c]));
  const listed = [...unique.values()];
  const premium = listed.filter(c => c.coverage_tier === 'premium').length;
  const standard = listed.filter(c => c.coverage_tier === 'standard').length;
  const onRequest = listed.filter(c => c.coverage_tier === 'on_request').length;
  return { total: listed.length, registry: premium + standard, premium, standard, onRequest };
}
