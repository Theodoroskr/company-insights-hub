import React, { useEffect, useState } from 'react';
import { sampleReportUrl } from '../lib/sampleReport';
import { priceProduct, formatEur } from '../lib/pricing';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Check, Clock, Zap, Star, ArrowRight, Award, Wallet, Building2 } from 'lucide-react';
import { CREDIT_BUNDLES } from '../lib/billing';
import PageLayout from '../components/layout/PageLayout';
import RiskDataDisclaimer from '../components/global/RiskDataDisclaimer';
import OrderReportModal from '../components/orders/OrderReportModal';
import { supabase } from '@/integrations/supabase/client';
import { useTenant } from '../lib/tenant';
import type { Product } from '../types/database';

export default function PricingPage() {
  const { tenant } = useTenant();
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = React.useState(false);
  React.useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);
  const goBundle = (tier: string | null) => {
    const target = tier ? `/account/billing?bundle=${tier}` : '/account/billing#invoicing';
    navigate(signedIn ? target : `/register?returnTo=${encodeURIComponent(target)}`);
  };
  const brand = tenant?.brand_name ?? 'Companies House';

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalProduct, setModalProduct] = useState<Product | null>(null);
  const [view, setView] = useState<'payg' | 'bundles'>(() => new URLSearchParams(window.location.search).get('view') === 'bundles' ? 'bundles' : 'payg');

  useEffect(() => {
    if (!tenant?.id) return;
    supabase
      .from('products')
      .select('*')
      .or(`tenant_id.eq.${tenant.id},country_scope.eq.global`)
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .then(({ data }) => {
        setProducts((data as unknown as Product[]) ?? []);
        setLoading(false);
      });
  }, [tenant?.id]);

  const isCert = (t: string) => t === 'certificate' || t === 'cert';
  const reports = products.filter((p) => !isCert(p.type) && p.type !== 'monitoring');
  const certificates = products.filter((p) => isCert(p.type));
  const services = products.filter((p) => p.type === 'monitoring');

  const formatPrice = (p: Product) => {
    return formatEur(priceProduct(p, 0).net);
  };

  const getDelivery = (p: Product) => {
    if (p.is_instant) return 'Instant';
    if (p.delivery_sla_hours) {
      if (p.delivery_sla_hours <= 24) return '24 hours';
      return `${Math.round(p.delivery_sla_hours / 24)} days`;
    }
    return 'Standard';
  };

  const ProductCard = ({ product, featured = false }: { product: Product; featured?: boolean }) => (
    <div
      className="relative rounded-xl border p-6 flex flex-col transition-shadow hover:shadow-lg"
      style={{
        borderColor: featured ? 'var(--brand-accent)' : 'var(--bg-border)',
        backgroundColor: 'var(--bg-surface)',
        borderWidth: featured ? '2px' : '1px',
      }}
    >
      {featured && (
        <div
          className="absolute -top-3 left-1/2 -translate-x-1/2 flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-bold text-white"
          style={{ backgroundColor: 'var(--brand-accent)' }}
        >
          <Star className="w-3 h-3" /> Most Popular
        </div>
      )}

      <h3 className="text-lg font-bold" style={{ color: 'var(--text-heading)' }}>
        {product.name}
      </h3>

      <p className="text-sm mt-1 flex-0 line-clamp-2" style={{ color: 'var(--text-muted)' }}>
        {product.description}
      </p>

      {/* Price */}
      <div className="mt-4">
        <span className="text-3xl font-extrabold" style={{ color: 'var(--text-heading)' }}>
          {formatPrice(product)}
        </span>
        <span className="text-sm ml-1" style={{ color: 'var(--text-muted)' }}>+ VAT</span>
      </div>

      {/* Delivery */}
      <div className="flex items-center gap-1.5 mt-3 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
        {product.is_instant ? (
          <Zap className="w-3.5 h-3.5" style={{ color: 'var(--status-active)' }} />
        ) : (
          <Clock className="w-3.5 h-3.5" />
        )}
        <span>Delivery: {getDelivery(product)}</span>
      </div>

      {/* Features */}
      <ul className="mt-4 space-y-2 flex-1">
        {(product.what_is_included ?? []).slice(0, 6).map((item, i) => (
          <li key={i} className="flex items-start gap-2 text-sm" style={{ color: 'var(--text-body)' }}>
            <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--status-active)' }} />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      {/* CTA */}
      <button
        onClick={() => setModalProduct(product)}
        className="mt-6 w-full py-2.5 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90 flex items-center justify-center gap-2"
        style={{
          backgroundColor: featured ? 'var(--brand-accent)' : 'var(--brand-primary)',
          color: '#fff',
        }}
      >
        Order Now <ArrowRight className="w-4 h-4" />
      </button>

      {sampleReportUrl(product) && (
        <Link
          to={sampleReportUrl(product)!}
          target={sampleReportUrl(product) === '/sample' ? undefined : '_blank'}
          rel="noopener noreferrer"
          className="text-xs text-center mt-2 font-medium underline"
          style={{ color: 'var(--brand-accent)' }}
        >
          View sample report
        </Link>
      )}
    </div>
  );

  const Section = ({ title, items }: { title: string; items: Product[] }) => {
    if (items.length === 0) return null;
    // Mark the first report as featured
    const featuredSlug = title === 'Reports' ? 'structure-report' : '';
    return (
      <div className="mb-16">
        <h2 className="text-2xl font-bold mb-6" style={{ color: 'var(--text-heading)' }}>
          {title}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              featured={p.slug === featuredSlug}
            />
          ))}
        </div>
      </div>
    );
  };

  return (
    <PageLayout>
      <Helmet>
        <title>Pricing | {brand}</title>
        <meta
          name="description"
          content={`Compare all company report and certificate prices from ${brand}. Instant delivery, official registry data.`}
        />
      </Helmet>

      {/* Hero */}
      <section className="py-16 px-4" style={{ backgroundColor: 'var(--brand-primary)' }}>
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-3xl md:text-4xl font-bold" style={{ color: '#fff' }}>
            Simple, Transparent Pricing
          </h1>
          <p className="mt-4 text-lg" style={{ color: 'rgba(255,255,255,0.8)' }}>
            All prices exclude VAT. No hidden fees, no subscriptions required.
          </p>

          {/* Pay-as-you-go / Prepaid bundles toggle */}
          <div className="mt-8 inline-flex rounded-full p-1" style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}>
            {([
              { key: 'payg' as const, label: 'Pay as you go' },
              { key: 'bundles' as const, label: 'Prepaid bundles' },
            ]).map((t) => (
              <button
                key={t.key}
                onClick={() => setView(t.key)}
                className="px-5 py-2 rounded-full text-sm font-semibold transition-all"
                style={
                  view === t.key
                    ? { backgroundColor: '#fff', color: 'var(--brand-primary)' }
                    : { color: 'rgba(255,255,255,0.85)' }
                }
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Content */}
      {view === 'payg' ? (
      <section className="py-12 px-4">
        <div className="max-w-6xl mx-auto">
          {loading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-80 rounded-xl animate-pulse"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                />
              ))}
            </div>
          ) : (
            <>
              <Section title="Reports" items={reports} />

              {/* Certificates CTA Banner */}
              <div className="mb-16">
                <div
                  className="rounded-xl border-2 p-8 md:p-10 flex flex-col md:flex-row items-center gap-6"
                  style={{
                    borderColor: 'var(--brand-accent)',
                    background: 'linear-gradient(135deg, rgba(37,99,235,0.04) 0%, rgba(37,99,235,0.08) 100%)',
                  }}
                >
                  <div className="flex items-center justify-center w-14 h-14 rounded-full shrink-0" style={{ backgroundColor: 'rgba(37,99,235,0.1)' }}>
                    <Award className="w-7 h-7" style={{ color: 'var(--brand-accent)' }} />
                  </div>
                  <div className="flex-1 text-center md:text-left">
                    <h2 className="text-xl font-bold" style={{ color: 'var(--text-heading)' }}>
                      Official Certificates — €40 each
                    </h2>
                    <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                      Order certified certificates from the Cyprus Registrar for Companies, Business Names and Partnerships. Apostille and urgent delivery available.
                    </p>
                  </div>
                  <button
                    onClick={() => navigate('/certificates')}
                    className="px-6 py-3 rounded-lg text-sm font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] flex items-center gap-2 shrink-0"
                    style={{ backgroundColor: 'var(--brand-accent)' }}
                  >
                    Browse Certificates <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <Section title="Services" items={services} />
            </>
          )}
        </div>
      </section>
      ) : (
      /* Prepaid bundles view */
      <section className="py-12 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl font-bold" style={{ color: 'var(--text-heading)' }}>
              Prepay once, order in one click
            </h2>
            <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
              Top up your account credit and spend it on any report, certificate or screening across every country site. Bonus credit is added instantly, and every purchase comes with an official VAT invoice.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-6 mb-16">
            {CREDIT_BUNDLES.map((x) => (
              <div
                key={x.tier}
                className="relative rounded-xl border p-6 flex flex-col transition-shadow hover:shadow-lg"
                style={{
                  borderColor: x.tier === 'professional' ? 'var(--brand-accent)' : 'var(--bg-border)',
                  backgroundColor: 'var(--bg-surface)',
                  borderWidth: x.tier === 'professional' ? '2px' : '1px',
                }}
              >
                {x.tier === 'professional' && (
                  <div
                    className="absolute -top-3 left-1/2 -translate-x-1/2 flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: 'var(--brand-accent)' }}
                  >
                    <Star className="w-3 h-3" /> Most Popular
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4" style={{ color: 'var(--brand-accent)' }} />
                  <h3 className="text-lg font-bold" style={{ color: 'var(--text-heading)' }}>{x.name}</h3>
                </div>
                <div className="mt-4">
                  <span className="text-3xl font-extrabold" style={{ color: 'var(--text-heading)' }}>
                    {formatEur(x.pay, 0)}
                  </span>
                  <span className="text-sm ml-1" style={{ color: 'var(--text-muted)' }}>one-time</span>
                </div>
                <ul className="mt-4 space-y-2 flex-1">
                  <li className="flex items-start gap-2 text-sm" style={{ color: 'var(--text-body)' }}>
                    <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--status-active)' }} />
                    <span><strong>+{x.bonusPct}% bonus</strong> — {formatEur(x.bonus)} extra credit</span>
                  </li>
                  <li className="flex items-start gap-2 text-sm" style={{ color: 'var(--text-body)' }}>
                    <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--status-active)' }} />
                    <span>You get <strong>{formatEur(x.pay + x.bonus)}</strong> to spend</span>
                    <span>Valid on every country site · valid for one year</span>
                  </li>
                  <li className="flex items-start gap-2 text-sm" style={{ color: 'var(--text-body)' }}>
                    <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--status-active)' }} />
                    <span>Valid on every country site · valid for one year</span>
                  </li>
                </ul>
                <button
                  onClick={() => goBundle(x.tier)}
                  className="mt-6 w-full py-2.5 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90 flex items-center justify-center gap-2"
                  style={{
                    backgroundColor: x.tier === 'professional' ? 'var(--brand-accent)' : 'var(--brand-primary)',
                    color: '#fff',
                  }}
                >
                  {signedIn ? 'Buy this bundle' : 'Create free account'} <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-xs text-center mt-2" style={{ color: 'var(--text-muted)' }}>
                  {signedIn ? 'Paid from My Account · Billing & Credits' : 'Sign up, then pay — your bundle is pre-selected'}
                </p>
              </div>
            ))}
          </div>

          {/* Enterprise invoicing banner */}
          <div
            className="rounded-xl border-2 p-8 md:p-10 flex flex-col md:flex-row items-center gap-6"
            style={{
              borderColor: 'var(--brand-accent)',
              background: 'linear-gradient(135deg, rgba(37,99,235,0.04) 0%, rgba(37,99,235,0.08) 100%)',
            }}
          >
            <div className="flex items-center justify-center w-14 h-14 rounded-full shrink-0" style={{ backgroundColor: 'rgba(37,99,235,0.1)' }}>
              <Building2 className="w-7 h-7" style={{ color: 'var(--brand-accent)' }} />
            </div>
            <div className="flex-1 text-center md:text-left">
              <h2 className="text-xl font-bold" style={{ color: 'var(--text-heading)' }}>
                Enterprise monthly invoicing
              </h2>
              <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                For firms ordering regularly: order now with a PO reference and pay one consolidated invoice at the end of each month. Subject to approval.
              </p>
            </div>
            <button
              onClick={() => goBundle(null)}
              className="px-6 py-3 rounded-lg text-sm font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] flex items-center gap-2 shrink-0"
              style={{ backgroundColor: 'var(--brand-accent)' }}
            >
              Apply after sign-up <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
      )}

      {/* Risk data disclaimer */}
      <section className="px-4 pb-10">
        <div className="max-w-4xl mx-auto">
          <RiskDataDisclaimer
            body="Prices for credit, due diligence and enhanced due diligence reports vary by the risk zone of the subject company's country. The risk indicators behind those zones are compiled from publicly available lists and independent public indices (FATF, the EU high-risk third-country list, EU / UN / OFAC sanctions programmes, the Basel AML Index and the Transparency International Corruption Perceptions Index). They are provided for general information only, may not reflect the latest position, and do not constitute legal, compliance, financial or investment advice. Screen every counterparty against the official lists and take qualified advice before acting."
          />
        </div>
      </section>

      {/* Trust strip */}
      <section className="py-10 px-4" style={{ borderTop: '1px solid var(--bg-border)' }}>
        <div className="max-w-4xl mx-auto grid sm:grid-cols-3 gap-8 text-center">
          {[
            { icon: <Zap className="w-6 h-6" />, title: 'Instant Delivery', desc: 'Digital reports delivered to your account in minutes' },
            { icon: <Check className="w-6 h-6" />, title: 'Official Data', desc: 'Sourced directly from the official registry' },
            { icon: <Clock className="w-6 h-6" />, title: 'Money-Back Guarantee', desc: 'Full refund if we can\'t deliver your report' },
          ].map(({ icon, title, desc }) => (
            <div key={title}>
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full mb-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <span style={{ color: 'var(--brand-accent)' }}>{icon}</span>
              </div>
              <h3 className="font-semibold text-sm" style={{ color: 'var(--text-heading)' }}>{title}</h3>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Order modal */}
      {modalProduct && (
        <OrderReportModal
          isOpen={!!modalProduct}
          onClose={() => setModalProduct(null)}
          preselectedProduct={modalProduct}
        />
      )}
    </PageLayout>
  );
}
