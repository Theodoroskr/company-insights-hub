import { describe, it, expect } from 'vitest';
import { maskName, personNames, redactCompany } from '../../supabase/functions/_shared/company-redact';

const company = {
  id: '1', name: 'ACME LTD', reg_no: '123', status: 'active', legal_form: 'ltd',
  registered_address: '1 High Street, London',
  directors_json: [{ name: 'FRANCIS, David', role: 'Director' }, { name: 'Mary Ann Smith', role: 'Secretary' }],
  raw_source_json: {
    incorporated_on: '2020-01-01', sic_codes: ['64204'], name_latin: 'ACME',
    registered_office_address: { address_line_1: '1 High Street' },
    officers: [{ name: 'JONES, Peter' }], psc: [{ name: 'HOLDCO LIMITED' }],
  },
};

describe('company details for visitors who have not bought a report', () => {
  it('removes the address and the raw registry data, keeping only harmless fields', () => {
    const shown = redactCompany(company);
    expect(shown.registered_address).toBeNull();
    expect(shown.raw_source_json).toEqual({ incorporated_on: '2020-01-01', sic_codes: ['64204'], name_latin: 'ACME' });
    expect(JSON.stringify(shown)).not.toContain('High Street');
  });
  it('shows partial names only, never a full director name', () => {
    const shown = redactCompany(company);
    expect(shown.directors_json).toEqual([
      { name: 'FRANCIS, D████', role: 'Director' },
      { name: 'Mary A████ S████', role: 'Secretary' },
    ]);
    const text = JSON.stringify(shown);
    for (const full of ['David', 'Smith', 'JONES', 'HOLDCO']) expect(text).not.toContain(full);
  });
  it('keeps the public facts untouched', () => {
    const shown = redactCompany(company);
    expect([shown.name, shown.reg_no, shown.status, shown.legal_form]).toEqual(['ACME LTD', '123', 'active', 'ltd']);
  });
  it('matches affiliated companies on full names, including officers and owners', () => {
    expect([...personNames(company)].sort()).toEqual(['FRANCIS, DAVID', 'HOLDCO LIMITED', 'JONES, PETER', 'MARY ANN SMITH']);
    expect(maskName('Smith')).toBe('Smi████');
  });
});
