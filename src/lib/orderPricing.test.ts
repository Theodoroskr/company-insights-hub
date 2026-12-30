import { describe, expect, it } from 'vitest';
import { quoteOrder, vatExemptFor, type QuoteLine } from '../../supabase/functions/_shared/order-pricing';
import { trustedRate } from '../../supabase/functions/_shared/fx';
import { getCountryPricing } from './pricing';

const cy = getCountryPricing('cy');
const icw = getCountryPricing('icw');
const product = (over: Record<string, unknown>) => ({ id: 'p1', slug: 'cyprus-kyb-report', base_price: 130, service_fee: 0, vat_on_full_price: true, vat_on_fee_only: false, available_speeds: [{ code: 'Normal', price_delta: 0 }, { code: 'Urgent', price_delta: 20 }], screening_enabled: true, ...over });
const line = (over: Partial<QuoteLine> = {}): QuoteLine => ({ id: 'l1', product: product({}), companyId: 'c1', countryCode: 'CY', speedCode: 'Normal', screeningAddon: false, freshInvestigation: true, ...over });
const quote = (lines: QuoteLine[], extra: Record<string, unknown> = {}) => quoteOrder({ pricing: cy, vatExempt: false, screeningPrice: 45, lines, certificateOrders: [], bundles: [], ...extra });

describe('server-side order pricing', () => {
  it('prices a Cyprus report from the stored price with 19% VAT', () => {
    expect(quote([line()])).toMatchObject({ subtotal: 130, vat: 24.7, total: 154.7 });
  });
  it('adds the speed surcharge and the screening add-on (no VAT on screening)', () => {
    const q = quote([line({ speedCode: 'Urgent', screeningAddon: true })]);
    expect(q).toMatchObject({ subtotal: 195, vat: 28.5, total: 223.5 });
    expect(q.items[0]).toMatchObject({ unit_price: 150, screening_addon: true, screening_price_eur: 45 });
  });
  it('ignores a screening add-on on a product that does not offer it', () => {
    const q = quote([line({ product: product({ screening_enabled: false }), screeningAddon: true })]);
    expect(q.subtotal).toBe(130);
    expect(q.items[0].screening_addon).toBe(false);
  });
  it('uses the regional price for the subject company country', () => {
    const credit = product({ slug: 'global-credit-report', base_price: 150, available_speeds: [] });
    const q = (cc: string) => quoteOrder({ pricing: icw, vatExempt: false, screeningPrice: 45, lines: [line({ product: credit, countryCode: cc })], certificateOrders: [], bundles: [] }).total;
    expect(q('GR')).toBe(130);
    expect(q('AE')).toBe(150);
  });
  it('refuses a Profile report for a country where it is not sold', () => {
    const profile = product({ slug: 'global-structure-report', base_price: 49, available_speeds: [] });
    expect(() => quote([line({ product: profile, countryCode: 'BM' })])).toThrow();
  });
  it('charges only the difference for a verified upgrade, and full price otherwise', () => {
    const enhanced = product({ slug: 'enhanced-uk-kyb-report', base_price: 59, available_speeds: [] });
    const run = (upgradeFromPrice: number | null) => quoteOrder({ pricing: icw, vatExempt: false, screeningPrice: 45, lines: [line({ product: enhanced, countryCode: 'GB', upgradeFromPrice })], certificateOrders: [], bundles: [] }).total;
    expect(run(30)).toBe(29);
    expect(run(null)).toBe(59);
  });
  it('prices certificates with service fee, apostille, urgent and courier', () => {
    const q = quote([], { certificateOrders: [{ urgentDelivery: true, courierDelivery: true, certificates: [
      { id: 'a', slug: 'certificate_good_standing', price: 40, apostille: false, productId: null },
      { id: 'b', slug: 'certificate_memorandum', price: 70, apostille: true, productId: null },
    ] }] });
    // 40 + 70 certificates, 2 x 40 service, 100 apostille, 2 x 20 urgent, 25 courier
    expect(q.subtotal).toBe(355);
    // VAT on everything except the 40 + 70 registry fees: 245 x 19%
    expect(q.vat).toBe(46.55);
    expect(q.items).toHaveLength(2);
  });
  it('charges the same for a certificate from a company page and from the Certificates page', () => {
    const cert = product({ slug: 'certificate_incorporation', base_price: 40, service_fee: 40, vat_on_full_price: false, vat_on_fee_only: true, available_speeds: [], screening_enabled: false });
    const fromCompanyPage = quote([line({ product: cert, speedCode: null })]);
    const fromCertificatesPage = quote([], { certificateOrders: [{ urgentDelivery: false, courierDelivery: false, certificates: [
      { id: 'a', slug: 'certificate_incorporation', price: 40, apostille: false, productId: null },
    ] }] });
    expect(fromCompanyPage).toMatchObject({ subtotal: 80, vat: 7.6, total: 87.6 });
    expect(fromCertificatesPage).toMatchObject({ subtotal: 80, vat: 7.6, total: 87.6 });
    expect(fromCertificatesPage.items[0]).toMatchObject({ unit_price: 80, vat_amount: 7.6 });
  });
  it('records a paid Urgent speed as Urgent and a Normal archive copy as Normal', () => {
    expect(quote([line({ speedCode: 'Urgent', freshInvestigation: false })]).items[0].speed).toBe('Urgent');
    expect(quote([line({ speedCode: 'Normal', freshInvestigation: false })]).items[0].speed).toBe('Normal');
    expect(quote([line({ speedCode: 'Normal', freshInvestigation: true })]).items[0].speed).toBe('Urgent');
  });
  it('adds credit bundles without VAT', () => {
    expect(quote([], { bundles: [{ tier: 'starter', pay: 250 }] })).toMatchObject({ subtotal: 250, vat: 0, total: 250 });
  });
  it('removes VAT from every line when the customer is exempt', () => {
    const q = quote([line()], { vatExempt: true });
    expect(q).toMatchObject({ subtotal: 130, vat: 0, total: 130 });
    expect(q.items[0].vat_amount).toBe(0);
  });
});

describe('who pays VAT', () => {
  it('keeps VAT for EU customers unless a business VAT number was confirmed', () => {
    expect(vatExemptFor({ country: 'DE', isBusiness: true, vatConfirmed: false })).toBe(false);
    expect(vatExemptFor({ country: 'DE', isBusiness: false, vatConfirmed: true })).toBe(false);
    expect(vatExemptFor({ country: 'DE', isBusiness: true, vatConfirmed: true })).toBe(true);
  });
  it('drops VAT outside the EU but never when the country is missing', () => {
    expect(vatExemptFor({ country: 'US', isBusiness: false, vatConfirmed: false })).toBe(true);
    expect(vatExemptFor({ country: '', isBusiness: false, vatConfirmed: false })).toBe(false);
  });
});

describe('exchange rate used for a card charge', () => {
  it('keeps the rate the customer saw only when it is close to ours', () => {
    expect(trustedRate(0.85, 0.86)).toBe(0.86);
    expect(trustedRate(0.85, 0.01)).toBe(0.85);
    expect(trustedRate(0.85, undefined)).toBe(0.85);
  });
});
