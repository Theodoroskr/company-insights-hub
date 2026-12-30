import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { getCountryPricing } from '../_shared/pricing-core.ts';
import { certificatesByEntity } from '../_shared/cyprus-certificates.ts';
import { getRates, trustedRate, SUPPORTED, type Currency } from '../_shared/fx.ts';
import { checkVies, parseVat } from '../_shared/vat.ts';
import {
  QuoteError, UPGRADE_SOURCE_SLUG, UPGRADE_TARGET_SLUG, quoteOrder, vatExemptFor,
  type QuoteCertificateOrder, type QuoteLine, type QuoteProduct,
} from '../_shared/order-pricing.ts';

// Creates a checkout order. The browser says WHAT is being ordered; every amount
// (line prices, VAT, total, exchange rate) is worked out here and stored as pending.
// Public: guests check out too. A signed-in caller is identified by their session only.

const PAID = ['paid', 'processing', 'completed', 'fulfilled', 'partial'];
const UPGRADE_WINDOW_MS = 30 * 24 * 3600 * 1000;

const Body = z.object({
  order_id: z.string().uuid(),
  order_ref: z.string().regex(/^ICG-\d{4}-\d{4}$/),
  tenant_id: z.string().uuid().nullable().optional(),
  display_currency: z.enum(SUPPORTED).default('EUR'),
  fx_rate_to_eur: z.number().positive().optional(),
  /** Total the customer was shown (EUR). The order is refused if ours differs. */
  expected_total: z.number().nonnegative(),
  email: z.string().trim().email().max(255).optional(),
  details: z.record(z.unknown()).default({}),
  items: z.array(z.object({
    id: z.string().uuid(),
    product_id: z.string().uuid(),
    company_id: z.string().uuid(),
    speed_code: z.string().max(40).nullable().optional(),
    screening_addon: z.boolean().default(false),
    fresh_investigation: z.boolean().default(true),
    is_upgrade: z.boolean().default(false),
  })).max(60).default([]),
  certificate_orders: z.array(z.object({
    certificates: z.array(z.object({ slug: z.string().max(80), apostille: z.boolean().default(false) })).min(1).max(40),
    urgent_delivery: z.boolean().default(false),
    courier_delivery: z.boolean().default(false),
  })).max(20).default([]),
  bundle_tiers: z.array(z.string().max(40)).max(20).default([]),
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

const CERT_PRICE_BY_SLUG = new Map<string, number>(
  Object.values(certificatesByEntity).flatMap((groups) => groups.flatMap((g) => g.certificates.map((c) => [c.slug, c.price] as [string, number]))),
);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: 'Invalid order', fields: parsed.error.flatten().fieldErrors }, 400);
  const body = parsed.data;
  if (body.items.length + body.certificate_orders.length + body.bundle_tiers.length === 0) {
    return json({ error: 'Your basket is empty.' }, 400);
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Who is ordering: a signed-in customer (from their session) or a guest.
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  const publicKeys = [Deno.env.get('SUPABASE_ANON_KEY'), Deno.env.get('SUPABASE_PUBLISHABLE_KEY'), req.headers.get('apikey')];
  let userId: string | null = null;
  if (token && !publicKeys.includes(token)) {
    const { data, error } = await db.auth.getUser(token);
    if (error || !data?.user) return json({ error: 'Your session has expired. Please sign in again.' }, 401);
    userId = data.user.id;
  }
  // Staff who set product prices cannot buy at prices they control (super admins excepted).
  if (userId) {
    const [edit, top] = await Promise.all([
      db.rpc('has_permission', { _user_id: userId, _section: 'products', _need_edit: true }),
      db.rpc('has_role', { _user_id: userId, _role: 'super_admin' }),
    ]);
    if (edit.data === true && top.data !== true) {
      return json({ error: 'Staff accounts that can change product prices cannot place orders. Please use a customer account.' }, 403);
    }
  }
  if (!userId && !body.email) return json({ error: 'A delivery email is required for guest checkout.' }, 400);
  if (body.bundle_tiers.length > 0 && !userId) return json({ error: 'Please sign in to buy credit bundles.' }, 401);

  try {
    // Site (decides the VAT rate) and admin-set prices
    let tenantSlug: string | null = null;
    if (body.tenant_id) {
      const { data: tenant } = await db.from('tenants').select('slug, is_active').eq('id', body.tenant_id).maybeSingle();
      if (!tenant || tenant.is_active === false) throw new QuoteError('This site cannot take orders right now.');
      tenantSlug = tenant.slug;
    }
    const pricing = { ...getCountryPricing(tenantSlug) };
    const { data: settings } = await db.from('pricing_settings').select('bundle_tiers, screening_addon_eur').eq('id', 'global').maybeSingle();
    const screeningPrice = Number.isFinite(Number(settings?.screening_addon_eur)) ? Number(settings!.screening_addon_eur) : pricing.screeningAddon;

    // Report lines: products and companies as stored, not as sent
    const productIds = [...new Set(body.items.map((i) => i.product_id))];
    const companyIds = [...new Set(body.items.map((i) => i.company_id))];
    const [{ data: products }, { data: companies }] = await Promise.all([
      productIds.length
        ? db.from('products').select('id, slug, base_price, service_fee, vat_on_full_price, vat_on_fee_only, available_speeds, screening_enabled, delivery_sla_hours, is_instant, is_active').in('id', productIds)
        : Promise.resolve({ data: [] as any[] }),
      companyIds.length
        ? db.from('companies').select('id, country_code').in('id', companyIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);
    const productById = new Map((products ?? []).map((p: any) => [p.id, p]));
    const companyById = new Map((companies ?? []).map((c: any) => [c.id, c]));

    const lines: QuoteLine[] = [];
    for (const item of body.items) {
      const product = productById.get(item.product_id) as (QuoteProduct & { is_active?: boolean }) | undefined;
      const company = companyById.get(item.company_id) as { id: string; country_code: string | null } | undefined;
      if (!product || product.is_active === false) throw new QuoteError('A report in your basket is no longer available. Please remove it and try again.');
      if (!company) throw new QuoteError('A company in your basket could not be found. Please remove it and add it again.');

      // Upgrade price only for a customer who really paid for the standard report recently
      let upgradeFromPrice: number | null = null;
      if (item.is_upgrade && product.slug === UPGRADE_TARGET_SLUG && userId) {
        const { data: owned } = await db
          .from('order_items')
          .select('unit_price, created_at, products:product_id!inner(slug), orders!inner(user_id, status)')
          .eq('company_id', company.id)
          .eq('orders.user_id', userId)
          .in('orders.status', PAID)
          .gte('created_at', new Date(Date.now() - UPGRADE_WINDOW_MS).toISOString())
          .order('created_at', { ascending: false })
          .limit(20);
        const rows = (owned ?? []) as any[];
        const standard = rows.find((r) => r.products?.slug === UPGRADE_SOURCE_SLUG);
        const already = rows.find((r) => r.products?.slug === UPGRADE_TARGET_SLUG);
        if (standard && !already) upgradeFromPrice = Number(standard.unit_price) || 0;
      }
      lines.push({
        id: item.id, product, companyId: company.id, countryCode: company.country_code,
        speedCode: item.speed_code ?? null, screeningAddon: item.screening_addon,
        freshInvestigation: item.fresh_investigation, upgradeFromPrice,
      });
    }

    // Certificates: prices from our own catalogue
    const certSlugs = [...new Set(body.certificate_orders.flatMap((o) => o.certificates.map((c) => c.slug)))];
    const { data: certProducts } = certSlugs.length
      ? await db.from('products').select('id, slug').in('slug', certSlugs)
      : { data: [] as any[] };
    const certIdBySlug = new Map((certProducts ?? []).map((p: any) => [p.slug, p.id]));
    const certificateOrders: QuoteCertificateOrder[] = body.certificate_orders.map((o) => ({
      urgentDelivery: o.urgent_delivery,
      courierDelivery: o.courier_delivery,
      certificates: o.certificates.map((c) => {
        const price = CERT_PRICE_BY_SLUG.get(c.slug);
        if (price === undefined) throw new QuoteError('A certificate in your basket is no longer available.');
        return { id: crypto.randomUUID(), slug: c.slug, price, apostille: c.apostille, productId: certIdBySlug.get(c.slug) ?? null };
      }),
    }));

    // Credit bundles at the admin-set price
    const tiers = Array.isArray(settings?.bundle_tiers) ? (settings!.bundle_tiers as any[]) : [];
    const bundles = body.bundle_tiers.map((tier) => {
      const t = tiers.find((x) => x?.tier === tier);
      if (!t || !(Number(t.pay) > 0)) throw new QuoteError('That credit bundle is no longer available.');
      return { tier, pay: Number(t.pay) };
    });

    // VAT: re-confirm an EU VAT number ourselves before dropping VAT
    const country = String(body.details.country ?? '');
    const isBusiness = body.details.isBusiness === true;
    let vatConfirmed = false;
    let vatUnavailable = false;
    if (pricing.vatRate > 0 && isBusiness) {
      const vat = parseVat(country, String(body.details.vatNumber ?? ''));
      if (vat) {
        const status = await checkVies(vat);
        vatConfirmed = status === 'valid';
        vatUnavailable = status === 'unavailable';
      }
    }
    const vatExempt = vatExemptFor({ country, isBusiness, vatConfirmed });

    const quote = quoteOrder({ pricing, vatExempt, screeningPrice, lines, certificateOrders, bundles });

    if (Math.abs(quote.total - body.expected_total) > 0.01) {
      const vatOnly = vatUnavailable && Math.abs(quote.subtotal - body.expected_total) <= 0.01;
      return json({
        error: vatOnly
          ? 'The EU VAT service could not confirm your VAT number just now, so VAT cannot be removed. Please try again in a moment.'
          : 'The prices in your basket are out of date. Please return to your cart, remove the items and add them again.',
        code: vatOnly ? 'vat_unconfirmed' : 'price_changed',
        total: quote.total,
      }, 409);
    }

    const currency = body.display_currency as Currency;
    const fx = currency === 'EUR' ? 1 : trustedRate((await getRates()).rates[currency], body.fx_rate_to_eur);

    const { error } = await db.rpc('create_checkout_order', {
      _order: {
        id: body.order_id,
        user_id: userId,
        tenant_id: body.tenant_id ?? null,
        order_ref: body.order_ref,
        subtotal: quote.subtotal,
        vat_amount: quote.vat,
        total: quote.total,
        display_currency: currency,
        fx_rate_to_eur: fx,
        guest_email: userId ? null : body.email,
        guest_details: userId ? null : body.details,
        bundle_tiers: bundles.map((b) => b.tier),
      },
      _items: quote.items,
    });
    if (error) {
      console.error('create_checkout_order failed:', error.message);
      return json({ error: 'We could not save your order. Please try again.' }, 500);
    }
    // A guest gets the private key of their order: it is the only proof they placed it.
    let accessToken: string | null = null;
    if (!userId) {
      const { data: saved } = await db.from('orders').select('access_token').eq('id', body.order_id).maybeSingle();
      accessToken = saved?.access_token ?? null;
    }
    return json({ order_id: body.order_id, access_token: accessToken, subtotal: quote.subtotal, vat_amount: quote.vat, total: quote.total, fx_rate_to_eur: fx });
  } catch (err) {
    if (err instanceof QuoteError) return json({ error: err.message, code: 'unavailable' }, 422);
    console.error('place-order failed:', err instanceof Error ? err.message : err);
    return json({ error: 'We could not place your order. Please try again.' }, 500);
  }
});
