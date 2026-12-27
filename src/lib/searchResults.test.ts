import { describe, it, expect } from 'vitest';
import { mergeSearchResults, isRegistrationQuery } from './searchResults';
import type { Company } from '@/types/database';
const company = (id: string, name: string, country_code: string, reg_no: string) => ({ id, name, country_code, reg_no } as Company);
describe('country-first result presentation', () => {
  it('ranks exact names ahead of prefixes', () => {
    expect(mergeSearchResults([], [company('1', 'Acme Trading', 'GR', '1'), company('2', 'Acme', 'GR', '2')], 'Acme').map(c => c.id)).toEqual(['2', '1']);
  });
  it('ranks exact registration numbers first', () => {
    expect(mergeSearchResults([], [company('1', 'Alpha', 'GR', '12345678'), company('2', 'Zulu', 'GR', '1234')], '1234').map(c => c.id)).toEqual(['2', '1']);
  });
  it('merges same-country registration duplicates but keeps different jurisdictions distinct', () => {
    expect(mergeSearchResults([company('1', 'Acme', 'GR', '123')], [company('2', 'Acme', 'GR', '123'), company('3', 'Acme', 'CY', '123')], 'Acme').map(c => c.id)).toEqual(['1', '3']);
  });
  it('identifies registration searches for explicit international expansion only', () => {
    expect(isRegistrationQuery('HE 412389')).toBe(true);
    expect(isRegistrationQuery('Acme Trading')).toBe(false);
  });
});
