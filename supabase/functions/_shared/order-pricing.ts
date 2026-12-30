// Prices a whole order on the backend from what was ordered (products, companies,
// options) — never from amounts the browser sends. Pure: used by place-order and unit tests.
import { getProductSpeeds, priceCertificateOrder, priceProduct, vatForNet, type CountryPricing, type PricedProduct } from './pricing-core.ts';
import { applyRegionalPricing, isRegionallyAvailable } from './regional-pricing.ts';
import { EU_VAT_COUNTRIES } from './vat.ts';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Reports whose price already includes compliance screening (no add-on). */
export const SCREENING_INCLUDED_SLUGS = new Set(['enhanced-uk-kyb-report']);
export const UPGRADE_TARGET_SLUG = 'enhanced-uk-kyb-report';
export const UPGRADE_SOURCE_SLUG = 'uk-company-report';

export class QuoteError extends Error {}

export interface QuoteProduct extends PricedProduct {
  id: string;
  slug: string;
  screening_enabled?: boolean | null;
  delivery_sla_hours?: number;
  is_instant?: boolean;
}

export interface QuoteLine {
  id: string;
  product: QuoteProduct;
  companyId: string | null;
  /** Country of the company the report is about (decides regional price). */
  countryCode: string | null;
  speedCode?: string | null;
  screeningAddon: boolean;
  freshInvestigation: boolean;
  /** Price already paid for the standard report this line upgrades; null/undefined = no upgrade. */
  upgradeFromPrice?: number | null;
}

export interface QuoteCertificateOrder {
  certificates: { id: string; slug: string; price: number; apostille: boolean; productId: string | null }[];
  urgentDelivery: boolean;
  courierDelivery: boolean;
}

export interface QuoteInput {
  pricing: CountryPricing;
  vatExempt: boolean;
  screeningPrice: number;
  lines: QuoteLine[];
  certificateOrders: QuoteCertificateOrder[];
  bundles: { tier: string; pay: number }[];
}

export interface QuotedItem {
  id: string;
  product_id: string | null;
  company_id: string | null;
  speed: string;
  fresh_investigation: boolean;
  unit_price: number;
  vat_amount: number;
  screening_addon: boolean;
  screening_price_eur: number;
}

export interface Quote { items: QuotedItem[]; subtotal: number; vat: number; total: number }

/**
 * Speed recorded on the order line and sent to the supplier: Urgent when the
 * customer chose (and paid for) an urgent speed, or when a fresh investigation
 * is requested (those are always ordered Urgent); otherwise Normal.
 */
export function lineSpeed(product: PricedProduct, line: Pick<QuoteLine, 'speedCode' | 'freshInvestigation'>): 'Urgent' | 'Normal' {
  const chosen = line.speedCode ? getProductSpeeds(product).find((s) => s.code === line.speedCode) : undefined;
  return line.freshInvestigation || (!!chosen && /urgent/i.test(chosen.code)) ? 'Urgent' : 'Normal';
}

export function quoteOrder(input: QuoteInput): Quote {
  const rate = input.vatExempt ? 0 : input.pricing.vatRate;
  const items: QuotedItem[] = [];
  let subtotal = 0;
  let vat = 0;

  for (const line of input.lines) {
    if (!isRegionallyAvailable(line.product, line.countryCode)) {
      throw new QuoteError('One of the reports in your basket is not available for that country.');
    }
    const product = applyRegionalPricing(line.product as QuoteProduct & { base_price: number }, line.countryCode);
    let net: number;
    let lineVat: number;
    if (typeof line.upgradeFromPrice === 'number' && product.slug === UPGRADE_TARGET_SLUG) {
      net = round2(Math.max(0, Number(product.base_price) - line.upgradeFromPrice));
      lineVat = vatForNet(product, net, rate);
    } else {
      const priced = priceProduct(product, rate, line.speedCode);
      net = priced.net;
      lineVat = priced.vat;
    }
    const screening = line.screeningAddon && product.screening_enabled === true && !SCREENING_INCLUDED_SLUGS.has(product.slug);
    const screeningPrice = screening ? input.screeningPrice : 0;
    items.push({
      id: line.id,
      product_id: product.id,
      company_id: line.companyId,
      speed: lineSpeed(product, line),
      fresh_investigation: line.freshInvestigation,
      unit_price: net,
      vat_amount: lineVat,
      screening_addon: screening,
      screening_price_eur: screeningPrice,
    });
    subtotal += net + screeningPrice; // screening add-on carries no VAT
    vat += lineVat;
  }

  const certPricing = { ...input.pricing, vatRate: rate };
  for (const order of input.certificateOrders) {
    if (order.certificates.length === 0) continue;
    const t = priceCertificateOrder(order, certPricing);
    const extrasPerCert = (t.urgent + t.courier) / order.certificates.length;
    for (const c of order.certificates) {
      const net = round2(c.price + certPricing.certificateServiceFee + (c.apostille ? certPricing.apostille : 0) + extrasPerCert);
      items.push({
        id: c.id,
        product_id: c.productId,
        company_id: null,
        speed: order.urgentDelivery ? 'Urgent' : 'Normal',
        fresh_investigation: false,
        unit_price: net,
        vat_amount: round2((net - c.price) * rate), // no VAT on the registry fee
        screening_addon: false,
        screening_price_eur: 0,
      });
    }
    subtotal += t.subtotal;
    vat += t.vat;
  }

  // Credit bundles: prepaid account credit, no VAT
  for (const b of input.bundles) subtotal += b.pay;

  subtotal = round2(subtotal);
  vat = round2(vat);
  return { items, subtotal, vat, total: round2(subtotal + vat) };
}

/**
 * VAT is dropped only for customers outside the EU, or EU businesses whose VAT
 * number the EU service confirmed. A missing country never exempts.
 */
export function vatExemptFor(input: { country: string; isBusiness: boolean; vatConfirmed: boolean }): boolean {
  const cc = (input.country ?? '').trim().toUpperCase();
  if (!cc) return false;
  if (!EU_VAT_COUNTRIES.has(cc)) return true;
  return input.isBusiness && input.vatConfirmed;
}
