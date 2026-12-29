import { describe, it, expect } from 'vitest';
import { creditUpsellProduct } from './reportUpsell';

const credit = { slug: 'global-credit-report' };
const structure = { slug: 'global-structure-report' };

describe('credit report upsell on a purchased structure report', () => {
  it('offers the credit report when only the structure report is owned', () => {
    expect(creditUpsellProduct(['global-structure-report'], [structure, credit])).toBe(credit);
  });
  it('offers nothing when the credit report is already owned', () => {
    expect(creditUpsellProduct(['global-structure-report', 'global-credit-report'], [structure, credit])).toBeNull();
  });
  it('offers nothing when the owned report is not a structure report', () => {
    expect(creditUpsellProduct(['uk-company-report'], [structure, credit])).toBeNull();
  });
  it('offers nothing where no credit report is sold for the country', () => {
    expect(creditUpsellProduct(['global-structure-report'], [structure])).toBeNull();
  });
});
