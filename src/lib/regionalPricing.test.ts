import { describe, it, expect } from 'vitest';
import { applyRegionalPricing, isRegionallyAvailable, getZoneTerms, regionalDeliveryHours } from './regionalPricing';

const p = (slug: string) => ({ slug, base_price: 1, delivery_sla_hours: 0, is_instant: true }) as any;

describe('regional pricing', () => {
  it('credit report is €150 in Middle East, €130 in Western Europe, €70 cost offshore', () => {
    expect(applyRegionalPricing(p('global-credit-report'), 'AE').base_price).toBe(150);
    expect(applyRegionalPricing(p('global-credit-report'), 'GR').base_price).toBe(130);
    expect(getZoneTerms('KY').creditCost).toBe(70);
  });
  it('profile report is €65 and unavailable in BM, BS, KY, VG', () => {
    expect(applyRegionalPricing(p('global-structure-report'), 'US').base_price).toBe(65);
    for (const c of ['BM', 'BS', 'KY', 'VG']) expect(isRegionallyAvailable(p('global-structure-report'), c)).toBe(false);
  });
  it('due diligence is €750 everywhere', () => {
    expect(applyRegionalPricing(p('edd-report'), 'BR').base_price).toBe(750);
  });
  it('ordered credit report shows the subject country delivery term, not the product default', () => {
    expect(regionalDeliveryHours('global-credit-report', 'RO', 0)).toBe(48);
    expect(regionalDeliveryHours('global-credit-report', 'AE', 0)).toBe(120);
    expect(regionalDeliveryHours('edd-report', 'GR', 0)).toBe(168);
    expect(regionalDeliveryHours('global-structure-report', 'RO', 24)).toBe(0);
  });
  it('own-registry products keep their own delivery term', () => {
    expect(regionalDeliveryHours('cyprus-credit-report', 'CY', 24)).toBe(24);
    expect(regionalDeliveryHours(null, 'RO', null)).toBeNull();
  });
});
