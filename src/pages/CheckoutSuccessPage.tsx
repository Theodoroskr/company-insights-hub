import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, CreditCard, Sparkles, Download, Receipt, ClipboardList, Calendar, Zap, Clock, User as UserIcon, XCircle } from 'lucide-react';
import PageLayout from '../components/layout/PageLayout';
import { useTenant } from '../lib/tenant';
import { useCart } from '../contexts/CartContext';
import { supabase } from '@/integrations/supabase/client';
import { getStripeEnvironment } from '../lib/stripe';
import { isOrderPaymentFailed, isOrderPaymentSettled } from '../lib/checkoutPayment';
import { formatDelivery, expectedDeliveryDate } from '../lib/delivery';

interface SuccessData {
  orderRef: string;
  email: string;
  slaHours: number;
  isInstant: boolean;
  productNames?: string[];
  bundles?: { name: string; pay: number; bonus: number }[];
  paymentPending?: boolean;
}

interface CheckoutStatus {
  orderRef: string | null;
  orderStatus: string;
  paymentStatus: string;
  sessionStatus: string;
  trackToken?: string | null;
}

const eur = (n: number) => `€${n.toFixed(2)}`;

export default function CheckoutSuccessPage() {
  const { tenant } = useTenant();
  const { clearCart } = useCart();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const [data, setData] = useState<SuccessData | null>(null);
  // Guests prove the order is theirs with the private key they got when placing it
  const [guestToken] = useState<string | null>(() => sessionStorage.getItem('checkout_guest_token'));

  useEffect(() => {
    const raw = sessionStorage.getItem('checkout_success');
    if (raw) {
      setData(JSON.parse(raw));
      sessionStorage.removeItem('checkout_success');
    }
  }, []);

  const { data: payment, error: statusError } = useQuery<CheckoutStatus>({
    queryKey: ['checkout-session-status', sessionId, guestToken],
    enabled: !!sessionId,
    queryFn: async () => {
      const { data: result, error } = await supabase.functions.invoke('checkout-status', {
        body: { session_id: sessionId, environment: getStripeEnvironment(), ...(guestToken ? { access_token: guestToken } : {}) },
      });
      if (error) throw error;
      return result as CheckoutStatus;
    },
    refetchInterval: (query) => {
      const status = query.state.data?.orderStatus;
      return isOrderPaymentSettled(status) || isOrderPaymentFailed(status) ? false : 3000;
    },
  });

  const confirmed = sessionId
    ? isOrderPaymentSettled(payment?.orderStatus)
    : !!data && !data.paymentPending;
  const failed = sessionId ? isOrderPaymentFailed(payment?.orderStatus) : false;

  useEffect(() => {
    if (sessionId && confirmed) clearCart();
  }, [sessionId, confirmed, clearCart]);

  // Guests (no account) follow and download their order on a private order page
  const trackPath = payment?.trackToken ? `/order/${payment.trackToken}` : '/account/orders';
  const isGuest = !!payment?.trackToken;
  const orderRef = payment?.orderRef ?? data?.orderRef ?? `ICG-${new Date().getFullYear()}-XXXX`;
  const slaHours = data?.slaHours ?? 24;
  const isInstant = data?.isInstant ?? false;
  const productNames = data?.productNames ?? [];
  const bundles = data?.bundles ?? [];
  const totalCredit = bundles.reduce((s, b) => s + b.pay + b.bonus, 0);
  const creditOnly = bundles.length > 0 && productNames.length === bundles.length;
  const dueDate = isInstant ? null : expectedDeliveryDate(slaHours);

  return (
    <PageLayout>
      <Helmet>
        <title>{confirmed ? 'Order Confirmed' : 'Payment Status'} | {tenant?.brand_name ?? 'Companies House'}</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="flex justify-center mb-6">
          <div className="w-20 h-20 rounded-full flex items-center justify-center animate-fade-in-up" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            {confirmed ? (
              <CheckCircle className="w-12 h-12" style={{ color: 'var(--status-active)' }} />
            ) : failed ? (
              <XCircle className="w-12 h-12" style={{ color: 'var(--status-dissolved)' }} />
            ) : (
              <Clock className="w-12 h-12" style={{ color: 'var(--text-muted)' }} />
            )}
          </div>
        </div>

        <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-heading)' }}>
          {confirmed ? (creditOnly ? 'Credit Added!' : 'Order Confirmed!') : failed ? 'Payment not completed' : 'Confirming payment…'}
        </h1>

        <p className="text-base mb-1" style={{ color: 'var(--text-muted)' }}>
          Order reference:{' '}
          <span className="font-semibold" style={{ color: 'var(--text-heading)' }}>#{orderRef}</span>
        </p>

        {confirmed ? (
          <div className="mt-5 mb-6 rounded-lg p-5 text-sm space-y-2 text-left" style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--bg-border)' }}>
            {creditOnly ? (
              <>
                {bundles.map((b) => (
                  <div className="flex gap-3" key={b.name}>
                    <CreditCard className="w-4 h-4 shrink-0" aria-hidden />
                    <span style={{ color: 'var(--text-body)' }}>
                      <strong>{b.name} credit bundle</strong> — {eur(b.pay + b.bonus)} added
                      {b.bonus > 0 && <> ({eur(b.pay)} + {eur(b.bonus)} bonus)</>}
                    </span>
                  </div>
                ))}
                <div className="flex gap-3">
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden />
                  <span style={{ color: 'var(--text-body)' }}>
                    Your credit is ready to use on <strong>every country site</strong> · valid for <strong>one year</strong>
                  </span>
                </div>
                <div className="flex gap-3">
                  <Receipt className="w-4 h-4 shrink-0" aria-hidden />
                  <span style={{ color: 'var(--text-body)' }}>This purchase is listed in your account under <strong>Billing</strong></span>
                </div>
              </>
            ) : (
              <>
                {productNames.length > 0 && (
                  <div className="flex gap-3">
                    <ClipboardList className="w-4 h-4 shrink-0" aria-hidden />
                    <span style={{ color: 'var(--text-body)' }}>You ordered: <strong>{productNames.join(', ')}</strong></span>
                  </div>
                )}
                {bundles.length > 0 && (
                  <div className="flex gap-3">
                    <CreditCard className="w-4 h-4 shrink-0" aria-hidden />
                    <span style={{ color: 'var(--text-body)' }}>
                      <strong>{eur(totalCredit)}</strong> credit added to your account — ready to use on every country site
                    </span>
                  </div>
                )}
                <div className="flex gap-3">
                  <Download className="w-4 h-4 shrink-0" aria-hidden />
                  <span style={{ color: 'var(--text-body)' }}>
                    {isGuest
                      ? <>Your report appears on <Link to={trackPath} className="font-semibold underline" style={{ color: 'var(--brand-accent)' }}>your order page</Link> as soon as it is ready. Save that link — it is how you return to your order without an account.</>
                      : <>Your report appears in your account under <strong>Orders</strong> as soon as it is ready</>}
                  </span>
                </div>
                <div className="flex gap-3">
                  <Calendar className="w-4 h-4 shrink-0" aria-hidden />
                  <span style={{ color: 'var(--text-body)' }}>Downloads stay available for <strong>30 days</strong> from delivery</span>
                </div>
                <div className="flex gap-3">
                  {isInstant ? <Zap className="w-4 h-4 shrink-0" aria-hidden /> : <Clock className="w-4 h-4 shrink-0" aria-hidden />}
                  <span style={{ color: 'var(--text-body)' }}>
                    Estimated delivery: <strong>{formatDelivery(slaHours, isInstant)}</strong>
                    {dueDate && <> — by <strong>{dueDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</strong></>}
                  </span>
                </div>
                {dueDate && (
                  <div className="flex gap-3">
                    <UserIcon className="w-4 h-4 shrink-0" aria-hidden />
                    <span style={{ color: 'var(--text-body)' }}>A dedicated analyst will contact you within 1 business day to confirm your requirements.</span>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="mt-5 mb-6 rounded-lg p-5 text-sm text-left" style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--bg-border)' }}>
            <p style={{ color: 'var(--text-body)' }}>
              {failed
                ? 'Payment was not completed. No report has been delivered and no credit has been added. Return to checkout to try again.'
                : 'We are waiting for payment confirmation. If you have completed payment, this page will update automatically. Reports and credit become available only after confirmation.'}
            </p>
            {statusError && !failed && (
              <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>We could not check the status yet and will keep trying.</p>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {confirmed ? (
            creditOnly ? (
              <>
                <Link to="/account/billing" className="px-5 py-2.5 rounded text-sm font-semibold text-white transition-all active:scale-95" style={{ backgroundColor: 'var(--brand-accent)', borderRadius: '6px' }}>View my credit →</Link>
                <Link to="/" className="px-5 py-2.5 rounded text-sm font-medium border transition-all active:scale-95" style={{ borderColor: 'var(--bg-border)', color: 'var(--text-body)', backgroundColor: '#fff' }}>Order a report</Link>
              </>
            ) : (
              <>
                <Link to={trackPath} className="px-5 py-2.5 rounded text-sm font-semibold text-white transition-all active:scale-95" style={{ backgroundColor: 'var(--brand-accent)', borderRadius: '6px' }}>Track my order →</Link>
                <Link to="/" className="px-5 py-2.5 rounded text-sm font-medium border transition-all active:scale-95" style={{ borderColor: 'var(--bg-border)', color: 'var(--text-body)', backgroundColor: '#fff' }}>Order another report</Link>
              </>
            )
          ) : (
            <>
              {failed && (
                <Link to="/checkout/payment" className="px-5 py-2.5 rounded text-sm font-semibold text-white transition-all active:scale-95" style={{ backgroundColor: 'var(--brand-accent)', borderRadius: '6px' }}>Return to checkout</Link>
              )}
              <Link to="/" className="px-5 py-2.5 rounded text-sm font-medium border transition-all active:scale-95" style={{ borderColor: 'var(--bg-border)', color: 'var(--text-body)', backgroundColor: '#fff' }}>Back to home</Link>
            </>
          )}
        </div>
      </div>
    </PageLayout>
  );
}
