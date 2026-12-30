import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Lock, Check } from 'lucide-react';
import PageLayout from '../components/layout/PageLayout';
import { useCart, SCREENING_ADDON_PRICE_EUR } from '../contexts/CartContext';
import { useTenant } from '../lib/tenant';
import { useCurrency } from '../contexts/CurrencyContext';
import { supabase } from '@/integrations/supabase/client';
import { getCountryPricing, priceCertificateOrder, formatEur } from '../lib/pricing';
import { useBilling } from '../lib/billing';
import { StripeEmbeddedCheckout } from '../components/StripeEmbeddedCheckout';

const CHECKOUT_STEPS = ['Cart', 'Details', 'Payment', 'Confirmation'];

function StepBar({ current }: { current: number }) {
  return (
    <div className="flex items-center justify-center gap-0 mb-8">
      {CHECKOUT_STEPS.map((step, i) => (
        <React.Fragment key={step}>
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
              style={{
                backgroundColor: i + 1 === current ? 'var(--brand-accent)' : i + 1 < current ? 'var(--status-active)' : 'var(--bg-subtle)',
                color: i + 1 <= current ? '#fff' : 'var(--text-muted)',
              }}
            >
              {i + 1 < current ? <Check className="w-3.5 h-3.5" /> : i + 1}
            </div>
            <span
              className="text-sm font-medium hidden sm:inline"
              style={{ color: i + 1 === current ? 'var(--brand-accent)' : 'var(--text-muted)' }}
            >
              {step}
            </span>
          </div>
          {i < CHECKOUT_STEPS.length - 1 && (
            <div
              className="w-12 sm:w-16 h-0.5 mx-1"
              style={{ backgroundColor: i + 1 < current ? 'var(--status-active)' : 'var(--bg-border)' }}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

export default function CheckoutPaymentPage() {
  const { tenant } = useTenant();
  const { items, certificateOrders, bundleOrders, subtotal: cartSubtotal, grandTotal, clearCart } = useCart();
  const { currency, rate, format } = useCurrency();
  const navigate = useNavigate();

  const [details, setDetails] = useState<Record<string, unknown> | null>(null);
  const [isPlacing, setIsPlacing] = useState(false);
  const [cardError, setCardError] = useState('');
  const [cardOrder, setCardOrder] = useState<{ orderId: string; orderRef: string } | null>(null);
  const billing = useBilling();
  const [method, setMethod] = useState<'card' | 'wallet' | 'invoice'>('card');
  const [po, setPo] = useState('');


  useEffect(() => {
    const raw = sessionStorage.getItem('checkout_details');
    if (raw) setDetails(JSON.parse(raw));
    else navigate('/checkout/details');
  }, [navigate]);

  if (items.length === 0 && certificateOrders.length === 0 && bundleOrders.length === 0) {
    return (
      <PageLayout>
        <div className="max-w-xl mx-auto py-20 text-center">
          <p style={{ color: 'var(--text-muted)' }}>Your cart is empty.</p>
          <Link to="/cart" className="text-sm mt-3 inline-block" style={{ color: 'var(--brand-accent)' }}>
            ← Return to cart
          </Link>
        </div>
      </PageLayout>
    );
  }

  const effectiveTotalEur = (details?.effectiveTotal as number) ?? grandTotal;
  const customerEmail = (details?.email as string) ?? '';

  const handlePlaceOrder = async () => {
    setCardError('');
    if (method === 'invoice' && billing.account?.po_required && !po.trim()) { setCardError('Please enter your PO reference'); return; }

    setIsPlacing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();

      // Credit bundles top up your account — they need a signed-in user and card payment
      if (bundleOrders.length > 0) {
        if (!session) throw new Error('Please sign in to buy credit bundles.');
        if (method !== 'card') throw new Error('Credit bundles must be paid by card.');
      }

      // Generate order reference
      const orderRef = `ICG-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      // Create order record (canonical EUR amounts; display currency snapshotted)
      const subtotal = cartSubtotal;
      const vatAmount = (details?.effectiveVat as number) ?? 0;
      const total = subtotal + vatAmount;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const orderId = crypto.randomUUID();
      const insertPayload: any = {
        id: orderId,
        tenant_id: tenant?.id ?? null,
        order_ref: orderRef,
        status: 'pending', // server always stores new orders as pending
        subtotal,
        vat_amount: vatAmount,
        total,
        currency: 'EUR',
        display_currency: currency,
        fx_rate_to_eur: rate,
        guest_email: session ? null : customerEmail,
        guest_details: session ? null : details,
        bundle_tiers: bundleOrders.map((b) => b.tier),
      };

      const orderData = { id: orderId };
      const createdItems: { id: string; slug?: string }[] = [];

      // Collect every line before saving the order and items atomically.
      const orderItems: Record<string, any>[] = (
        items.map((item) => {
          const itemId = crypto.randomUUID();
          createdItems.push({ id: itemId, slug: item.product.slug });
          return {
              id: itemId,
              order_id: orderData.id,
              product_id: item.product.id,
              company_id: item.company.id,
              // Fresh investigations are always ordered Urgent; archive copies are instant
              speed: item.freshInvestigation === false ? 'Normal' : 'Urgent',
              fresh_investigation: item.freshInvestigation !== false,
              unit_price: item.price,
              vat_amount: item.vatAmount,
              fulfillment_status: 'pending',
              screening_addon: item.screeningAddon,
              screening_price_eur: item.screeningAddon ? SCREENING_ADDON_PRICE_EUR : 0,
            };
        })
      );

      // Certificate lines: one order item per certificate, priced via the shared pricing module
      const pricing = getCountryPricing(tenant?.slug);
      const certSlugs = Array.from(new Set(certificateOrders.flatMap((o) => o.certificates.map((c) => c.slug))));
      if (certSlugs.length > 0) {
        const { data: certProducts } = await supabase.from('products').select('id, slug').in('slug', certSlugs);
        const idBySlug = new Map((certProducts ?? []).map((p) => [p.slug, p.id]));
        for (const o of certificateOrders) {
          const t = priceCertificateOrder(o, pricing);
          const n = o.certificates.length || 1;
          const extrasPerCert = (t.urgent + t.courier) / n;
          for (const c of o.certificates) {
            const net = Math.round((c.price + pricing.certificateServiceFee + (c.apostille ? pricing.apostille : 0) + extrasPerCert) * 100) / 100;
            orderItems.push({
              id: crypto.randomUUID(),
              order_id: orderData.id,
              product_id: idBySlug.get(c.slug) ?? null,
              company_id: null,
              speed: o.urgentDelivery ? 'Urgent' : 'Normal',
              fresh_investigation: false,
              unit_price: net,
              vat_amount: Math.round(net * pricing.vatRate * 100) / 100,
              fulfillment_status: 'pending',
              screening_addon: false,
              screening_price_eur: 0,
            });
          }
        }
      }

      // Ownership is derived on the server; guests never need to read the parent order.
      const { error: orderErr } = await supabase.rpc('create_checkout_order', {
        _order: insertPayload,
        _items: orderItems,
      });
      if (orderErr) throw new Error(`Could not create your order: ${orderErr.message}`);

      const successData = {
        orderRef,
        email: customerEmail,
        // Slowest item decides the promised delivery time
        slaHours: Math.max(certificateOrders.length ? 72 : 0, ...items.map((i) => (i.product?.is_instant ? 0 : i.product?.delivery_sla_hours ?? 24))),
        isInstant: certificateOrders.length === 0 && items.every((i) => i.product?.is_instant),
        productNames: [...items.map((i) => i.product?.name), ...certificateOrders.flatMap((o) => o.certificates.map((c) => `${c.name} — ${o.companyName}`)), ...bundleOrders.map((b) => `${b.name} credit bundle`)].filter(Boolean),
        bundles: bundleOrders.map((b) => ({ name: b.name, pay: b.pay, bonus: b.bonus })),
      };

      if (method === 'card') {
        // The order stays pending. The signed payment webhook settles it and
        // grants any credit bundles only after confirmed payment.
        sessionStorage.setItem('checkout_success', JSON.stringify({ ...successData, paymentPending: true }));
        setCardOrder({ orderId: orderData.id, orderRef });
        return;
      }

      // Credit / on-account payment is settled server-side before fulfilment starts
      const { error: payErr } = method === 'wallet'
        ? await (supabase as any).rpc('pay_order_with_wallet', { _order_id: orderData.id })
        : await (supabase as any).rpc('pay_order_on_account', { _order_id: orderData.id, _po: po });
      if (payErr) {
        // Customers cannot edit orders directly; the server closes the unpaid order
        // so a failed credit / on-account payment never leaves it stuck as pending.
        const { error: cancelErr } = await (supabase as any).rpc('cancel_unpaid_order', { _order_id: orderData.id });
        if (cancelErr) console.warn('Could not close the unpaid order:', cancelErr.message);
        throw new Error(payErr.message);
      }

      // Fulfilment starts only after the server-side credit/on-account settlement.
      // The payment step has already recorded a sending task, so if this first attempt
      // fails the background check retries it — the customer is not blocked.
      try {
        const { error: submitErr } = await supabase.functions.invoke('create-api4all-order', {
          body: { order_id: orderData.id },
        });
        if (submitErr) console.warn('Supplier submission not confirmed yet; it will be retried automatically:', submitErr.message);
      } catch (fulfillmentErr) {
        console.warn('Supplier submission not confirmed yet; it will be retried automatically:', fulfillmentErr);
      }

      // Instant fulfillment for UK Company Report items (no Stripe/API4All needed)
      try {
        const ukReportItemIds = createdItems.filter((it) => it.slug === 'uk-company-report').map((it) => it.id);

        await Promise.all(
          ukReportItemIds.map((id) =>
            supabase.functions.invoke('fulfill-uk-report', {
              body: { order_item_id: id },
            })
          )
        );
      } catch (ukErr) {
        console.warn('UK report fulfillment failed (will retry):', ukErr);
      }

      // Standalone AML screening runs right away (service verifies payment; background check retries)
      try {
        const ids = createdItems
          .filter((it) => ['company-aml-screening', 'aml-screening-with-directors'].includes(it.slug ?? ''))
          .map((it) => it.id);
        ids.forEach((id) => { supabase.functions.invoke('complyadvantage-screen', { body: { order_item_id: id } }); });
      } catch (scrErr) {
        console.warn('Screening start failed (will retry):', scrErr);
      }

      // Store success info for confirmation page
      sessionStorage.setItem('checkout_success', JSON.stringify(successData));

      clearCart();
      navigate('/checkout/success');
    } catch (err) {
      setCardError(err instanceof Error && err.message ? err.message : 'Payment failed. Please try again or contact support.');
    } finally {
      setIsPlacing(false);
    }
  };

  return (
    <PageLayout>
      <Helmet>
        <title>Checkout — Payment | {tenant?.brand_name ?? 'Companies House'}</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <div className="max-w-5xl mx-auto px-4 py-8">
        <StepBar current={3} />

        <div className="flex flex-col lg:flex-row gap-6">
          {/* ── Left: payment form ── */}
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-semibold mb-5" style={{ color: 'var(--text-heading)' }}>
              Payment Details
            </h2>

            {billing.userId && (billing.balance > 0 || billing.accountApproved) && (
              <div className="space-y-2 mb-4">
                {([
                  ['card', 'Pay by card', 'Visa, Mastercard, Amex', true],
                  ['wallet', 'Pay with account credit', `Balance ${formatEur(billing.balance)}`, billing.balance >= effectiveTotalEur],
                  ...(billing.accountApproved ? [['invoice', 'Pay on account (monthly invoice)', `${formatEur(billing.availableOnAccount)} available this month`, billing.availableOnAccount >= effectiveTotalEur]] : []),
                ] as [typeof method, string, string, boolean][]).map(([k, label, sub, ok]) => (
                  <label key={k} className={`flex items-center gap-3 border rounded-lg p-3 bg-card ${ok ? 'cursor-pointer' : 'opacity-50'}`}
                    style={{ borderColor: method === k ? 'var(--brand-accent)' : 'var(--bg-border)' }}>
                    <input type="radio" disabled={!ok} checked={method === k} onChange={() => { setMethod(k); setCardError(''); }} />
                    <span className="text-sm"><span className="font-medium" style={{ color: 'var(--text-heading)' }}>{label}</span>
                      <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>{ok ? sub : k === 'wallet' ? `${sub} — not enough credit` : `${sub} — limit reached`}</span></span>
                  </label>
                ))}
                {billing.balance > 0 && billing.balance < effectiveTotalEur && (
                  <Link to="/account/billing" className="text-xs" style={{ color: 'var(--brand-accent)' }}>Top up credit →</Link>
                )}
              </div>
            )}

            {method === 'invoice' && (
              <div className="rounded-lg border p-5 mb-4 bg-card" style={{ borderColor: 'var(--bg-border)' }}>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-body)' }}>
                  PO reference {billing.account?.po_required ? '(required)' : '(optional)'}
                </label>
                <input value={po} onChange={(e) => setPo(e.target.value)} maxLength={100} className="w-full border rounded-lg px-3 py-2.5 text-sm outline-none" style={{ borderColor: 'var(--bg-border)' }} />
                <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>Added to your end-of-month invoice for {billing.account?.company_name}.</p>
                {cardError && <div className="mt-3 text-sm" style={{ color: 'var(--status-dissolved)' }}>{cardError}</div>}
              </div>
            )}
            {method === 'wallet' && cardError && <div className="mb-4 text-sm" style={{ color: 'var(--status-dissolved)' }}>{cardError}</div>}

            {method === 'card' && !cardOrder && (
              <div className="rounded-lg border p-5 mb-4 bg-card" style={{ borderColor: 'var(--bg-border)' }}>
                <div className="flex items-start gap-2 text-sm" style={{ color: 'var(--text-body)' }}>
                  <Lock className="w-4 h-4 mt-0.5 shrink-0" />
                  <p>Continue to the secure payment form. Card details are handled by the payment provider and never stored by this site.</p>
                </div>
                {cardError && (
                  <div className="mt-3 text-sm px-3 py-2 rounded" style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--status-dissolved)' }}>
                    {cardError}
                  </div>
                )}
              </div>
            )}

            {method === 'card' && cardOrder && (
              <div className="mb-4">
                <h3 className="font-semibold text-base mb-1" style={{ color: 'var(--text-heading)' }}>
                  Complete secure payment
                </h3>
                <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>
                  Order #{cardOrder.orderRef} is pending until payment is confirmed.
                </p>
                <StripeEmbeddedCheckout
                  orderId={cardOrder.orderId}
                  returnUrl={`${window.location.origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`}
                />
              </div>
            )}

            <Link
              to="/checkout/details"
              className="text-sm"
              style={{ color: 'var(--text-muted)' }}
            >
              ← Back to Details
            </Link>
          </div>

          {/* ── Right: final summary ── */}
          <div className="w-full lg:w-80 shrink-0">
            <div
              className="rounded-lg border p-5 sticky top-24"
              style={{ borderColor: 'var(--bg-border)', backgroundColor: '#fff' }}
            >
              <h3 className="font-semibold text-base mb-4" style={{ color: 'var(--text-heading)' }}>
                Order Summary
              </h3>

              <div className="space-y-2 mb-3">
                {bundleOrders.map((b) => (
                  <div key={b.id} className="text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="truncate font-medium" style={{ color: 'var(--text-body)' }}>{b.name} credit bundle</span>
                      <span className="shrink-0" style={{ color: 'var(--text-heading)' }}>{format(b.pay)}</span>
                    </div>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>+{format(b.bonus)} bonus credit added after payment</span>
                  </div>
                ))}
                {certificateOrders.flatMap((o) => o.certificates.map((c) => (
                  <div key={o.id + c.slug} className="text-sm truncate font-medium" style={{ color: 'var(--text-body)' }}>
                    {c.name} — {o.companyName}
                  </div>
                )))}
                {items.map((item) => (
                  <div key={item.id} className="text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="truncate font-medium" style={{ color: 'var(--text-body)' }}>
                        {item.product.name}
                      </span>
                      <span className="shrink-0" style={{ color: 'var(--text-heading)' }}>
                        {format(item.price)}
                      </span>
                    </div>
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {item.company.name}
                    </span>
                    {item.screeningAddon && (
                      <div className="flex justify-between gap-2 mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                        <span>+ Compliance Screening</span>
                        <span>{format(SCREENING_ADDON_PRICE_EUR)}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {customerEmail && (
                <div
                  className="text-xs p-2.5 rounded mb-3"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                >
                  📧 Delivery to: <strong>{customerEmail}</strong>
                </div>
              )}

              <div
                className="border-t pt-3 space-y-1.5"
                style={{ borderColor: 'var(--bg-border)' }}
              >
                <div className="flex justify-between font-bold text-lg">
                  <span style={{ color: 'var(--text-heading)' }}>Total</span>
                  <span style={{ color: 'var(--brand-accent)' }}>{format(effectiveTotalEur)}</span>
                </div>
                <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {method === 'card' ? `Charged in ${currency} via Stripe.` : method === 'wallet' ? 'Deducted in EUR from your credit balance.' : 'Billed in EUR on your monthly invoice.'}
                </p>
              </div>

              <button
                type="button"
                onClick={handlePlaceOrder}
                disabled={isPlacing || (method === 'card' && !!cardOrder)}
                className="mt-4 w-full py-3 rounded font-semibold text-white text-sm transition-all active:scale-95 disabled:opacity-60"
                style={{ backgroundColor: 'var(--brand-accent)', borderRadius: '6px' }}
                onMouseOver={(e) => {
                  if (!isPlacing) e.currentTarget.style.backgroundColor = 'var(--brand-accent-hover)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--brand-accent)';
                }}
              >
                {isPlacing ? 'Processing…' : method === 'card' && cardOrder ? 'Complete payment above' : method === 'card' ? `Continue to secure payment — ${format(effectiveTotalEur)}` : `Place Order — ${format(effectiveTotalEur)}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}
