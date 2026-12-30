import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, Clock, Copy, Download, FileText } from 'lucide-react';
import PageLayout from '../components/layout/PageLayout';
import { useTenant } from '../lib/tenant';
import { supabase } from '@/integrations/supabase/client';

interface GuestOrderItem {
  id: string;
  product: string;
  type: string | null;
  company: string | null;
  ready: boolean;
  done: boolean;
  dueAt: string | null;
  downloadToken: string | null;
  expiresAt: string | null;
  expired: boolean;
}

interface GuestOrder {
  orderRef: string | null;
  status: string | null;
  paid: boolean;
  createdAt: string;
  items: GuestOrderItem[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/** Private order page for customers who bought without an account. */
export default function GuestOrderPage() {
  const { token } = useParams();
  const { tenant } = useTenant();
  const [copied, setCopied] = useState(false);
  const valid = !!token && UUID.test(token);

  const { data: order, isLoading, error } = useQuery<GuestOrder>({
    queryKey: ['guest-order', token],
    enabled: valid,
    retry: false,
    queryFn: async () => {
      const { data, error: fnError } = await supabase.functions.invoke('guest-order', { body: { token } });
      if (fnError) throw fnError;
      return data as GuestOrder;
    },
    // Keep checking while something is still being prepared
    refetchInterval: (query) => {
      const o = query.state.data;
      if (!o) return false;
      return o.status !== 'cancelled' && o.items.some((i) => !i.done) ? 15000 : false;
    },
  });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const download = (downloadToken: string) => {
    const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/download-report?token=${encodeURIComponent(downloadToken)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const notFound = !valid || (!!error && !order);

  return (
    <PageLayout>
      <Helmet>
        <title>Your order | {tenant?.brand_name ?? 'Infocredit World'}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="referrer" content="no-referrer" />
      </Helmet>

      <div className="max-w-2xl mx-auto px-4 py-12">
        {isLoading && valid ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Loading your order…</p>
        ) : notFound || !order ? (
          <div className="text-center py-10">
            <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-heading)' }}>Order not found</h1>
            <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
              This order link is not valid. If you bought with an account, sign in to see your orders.
            </p>
            <div className="flex gap-3 justify-center">
              <Link to="/account/orders" className="px-5 py-2.5 text-sm font-semibold text-white" style={{ backgroundColor: 'var(--brand-accent)', borderRadius: '6px' }}>My orders</Link>
              <Link to="/contact" className="px-5 py-2.5 text-sm font-medium border" style={{ borderColor: 'var(--bg-border)', color: 'var(--text-body)', borderRadius: '6px' }}>Contact us</Link>
            </div>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--text-heading)' }}>Order #{order.orderRef}</h1>
            <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
              Placed {day(order.createdAt)} ·{' '}
              {order.status === 'cancelled' ? 'Cancelled' : order.paid ? 'Payment received' : 'Waiting for payment confirmation'}
            </p>

            <div className="rounded-lg p-4 mb-6 flex items-center justify-between gap-4 flex-wrap text-sm" style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--bg-border)' }}>
              <span style={{ color: 'var(--text-body)' }}>
                Save this page's link. It is private to you and is how you return to this order without an account.
              </span>
              <button type="button" onClick={copyLink} className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium border rounded shrink-0" style={{ borderColor: 'var(--bg-border)', color: 'var(--text-body)', backgroundColor: 'hsl(var(--background))' }}>
                <Copy className="w-4 h-4" aria-hidden />
                {copied ? 'Link copied' : 'Copy link'}
              </button>
            </div>

            <ul className="space-y-3">
              {order.items.map((item) => (
                <li key={item.id} className="rounded-lg p-5" style={{ border: '1px solid var(--bg-border)', backgroundColor: 'hsl(var(--background))' }}>
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex gap-3 min-w-0">
                      <FileText className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--text-muted)' }} aria-hidden />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm" style={{ color: 'var(--text-heading)' }}>{item.product}</p>
                        {item.company && <p className="text-sm break-words" style={{ color: 'var(--text-muted)' }}>{item.company}</p>}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium shrink-0" style={{ color: item.done ? 'var(--status-active)' : 'var(--text-muted)' }}>
                      {item.done ? <CheckCircle className="w-4 h-4" aria-hidden /> : <Clock className="w-4 h-4" aria-hidden />}
                      {item.done ? 'Ready' : order.paid ? 'Being prepared' : 'Waiting for payment'}
                    </span>
                  </div>

                  {item.ready && item.downloadToken && (
                    <div className="mt-4 pt-4 border-t flex items-center justify-between gap-4 flex-wrap" style={{ borderColor: 'var(--bg-border)' }}>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {item.expiresAt ? `Available until ${day(item.expiresAt)}` : 'Available for 30 days from delivery'}
                      </p>
                      <button type="button" onClick={() => download(item.downloadToken!)} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded transition-all active:scale-95" style={{ backgroundColor: 'var(--brand-accent)' }}>
                        <Download className="w-4 h-4" aria-hidden />
                        Download report
                      </button>
                    </div>
                  )}
                  {item.expired && (
                    <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>The download period for this report ended on {day(item.expiresAt)}.</p>
                  )}
                  {!item.done && order.paid && (
                    <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {item.dueAt ? `Expected by ${day(item.dueAt)}. ` : ''}This page updates by itself when it is ready.
                    </p>
                  )}
                  {item.done && !item.ready && !item.expired && (
                    <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>Completed. Our team will be in touch about delivery.</p>
                  )}
                </li>
              ))}
            </ul>

            <p className="text-sm mt-8" style={{ color: 'var(--text-muted)' }}>
              Need help with this order? <Link to="/contact" className="underline" style={{ color: 'var(--brand-accent)' }}>Contact us</Link> and quote #{order.orderRef}.
            </p>
          </>
        )}
      </div>
    </PageLayout>
  );
}
