import React, { useEffect, useRef, useState as useStateReact } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FileCheck, Briefcase, FileText, Map as MapIcon, Building2, Users, Search, ClipboardList, Download, ArrowRight } from 'lucide-react';
import { ProductIcon } from '../components/ui/ProductIcon';
import PageLayout from '../components/layout/PageLayout';
import SearchWidget from '../components/search/SearchWidget';
import LoadingSkeleton from '../components/ui/LoadingSkeleton';
import PriceDisplay from '../components/ui/PriceDisplay';
import WorldCoverageMap from '../components/global/WorldCoverageMap';
import RegistryStatusBar from '../components/global/RegistryStatusBar';
import HeroSampleDossier from '../components/home/HeroSampleDossier';
import { useTenant } from '../lib/tenant';
import { useCountries } from '../lib/countries';
import { getTenantHero } from '../lib/tenantConfig';
import { supabase } from '../lib/supabase';
import type { Product } from '../types/database';
import { useState } from 'react';
import { getCoverageSummary } from '../lib/coverage';


function useScrollReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.style.opacity = '1';
          el.style.transform = 'translateY(0)';
          el.style.filter = 'blur(0px)';
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.filter = 'blur(4px)';
    el.style.transition = 'opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1), transform 0.6s cubic-bezier(0.16, 1, 0.3, 1), filter 0.6s cubic-bezier(0.16, 1, 0.3, 1)';
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return ref;
}

export default function HomePage() {
  const { tenant, isLoading: tenantLoading } = useTenant();
  const { countries } = useCountries();
  const location = useLocation();
  useEffect(() => {
    if (location.hash === '#country-coverage') document.getElementById('country-coverage')?.scrollIntoView();
  }, [location.hash, countries.length]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);

  const isGlobal = tenant?.slug === 'icw';
  const countryName = (() => {
    if (!tenant?.country_code) return '';
    const c = countries.find((x) => x.code === tenant.country_code);
    return c?.name ?? tenant.country_code;
  })();
  const hero = getTenantHero(tenant?.slug, tenant?.brand_name);
  const [heroCountry, setHeroCountry] = useState('');
  const coverage = getCoverageSummary(countries);
  const popular = ['CY', 'GB', 'GR', 'MT', 'RO', 'AE']
    .map((code) => countries.find((c) => c.code.toUpperCase() === code))
    .filter((c): c is NonNullable<typeof c> => !!c);
  const [typed, setTyped] = useState('');
  useEffect(() => {
    const full = hero.h1 ?? '';
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setTyped(full); return; }
    setTyped('');
    let n = 0;
    const t = setInterval(() => { n += 1; setTyped(full.slice(0, n)); if (n >= full.length) clearInterval(t); }, 50);
    return () => clearInterval(t);
  }, [hero.h1]);

  // Fetch products
  useEffect(() => {
    if (!tenant?.id) return;
    setProductsLoading(true);
    supabase
      .from('products')
      .select('*')
      .or(`tenant_id.eq.${tenant.id},country_scope.eq.global`)
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .then(({ data }) => {
        setProducts((data as unknown as Product[]) ?? []);
        setProductsLoading(false);
      });
  }, [tenant]);

  // Scroll reveal refs
  const productsRef = useScrollReveal();
  const howItWorksRef = useScrollReveal();

  return (
    <PageLayout>
      <Helmet>
        <title>{tenant?.meta_title ?? 'Infocredit World — Company Reports, KYB & Certificates'}</title>
        {tenant?.meta_description && (
          <meta name="description" content={tenant.meta_description} />
        )}
        {tenant?.domain && (
          <link rel="canonical" href={`https://${tenant.domain}/`} />
        )}
      </Helmet>

      {/* ═══════════════════════════════════════════════════
          SECTION 1 — HERO (solid institutional navy)
      ═══════════════════════════════════════════════════ */}
      <section className="relative z-20 isolate px-4 pt-12 pb-14 md:pt-16 md:pb-20">
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
          <div className="hero-mesh" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto grid lg:grid-cols-[1.6fr_1fr] gap-10 lg:gap-12 items-center">
          <div className="text-center lg:text-left">
            {tenantLoading ? (
              <div className="space-y-4 mb-10">
                <div className="h-12 rounded skeleton-shimmer w-3/4" style={{ opacity: 0.2 }} />
                <div className="h-6 rounded skeleton-shimmer w-1/2" style={{ opacity: 0.2 }} />
              </div>
            ) : (
              <>
                <div
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-7 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.08em] sm:tracking-[0.18em] animate-fade-in-up"
                  style={{ background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.85)', border: '1px solid rgba(255,255,255,0.14)' }}
                >
                  <span className="w-1.5 h-1.5 shrink-0 rounded-full" style={{ background: 'var(--status-active)' }} />
                  {isGlobal && coverage.total > 0
                    ? <span>Company intelligence · {coverage.total} listed jurisdictions</span>
                    : (hero.badge ?? 'Official registry data')}
                </div>

                <h1
                  className="font-extrabold tracking-tight mb-6 text-balance"
                  style={{ fontSize: 'clamp(2.5rem, 5.5vw, 4.75rem)', lineHeight: 1.02, letterSpacing: '-0.04em', color: '#ffffff', minHeight: '2.04em' }}
                  aria-label={hero.h1}
                >
                  <span aria-hidden>{typed}</span>
                  <span aria-hidden className="inline-block w-[3px] ml-1 align-baseline animate-pulse" style={{ height: '0.8em', background: 'var(--brand-accent)' }} />
                </h1>

                <p className="text-lg md:text-xl mb-10 max-w-xl mx-auto lg:mx-0 text-pretty animate-fade-in-up" style={{ color: 'rgba(226,232,240,0.78)', animationDelay: '160ms' }}>
                  {isGlobal && coverage.total > 0 ? 'Search for a company and order credit reports, ownership information and official documents.' : hero.subtitle}
                </p>
              </>
            )}

            <div className="relative z-30 max-w-3xl mx-auto lg:mx-0 lg:max-w-none lg:-mr-6 animate-fade-in-up" style={{ animationDelay: '240ms' }}>
              <div className="relative z-30 rounded-lg p-1.5" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)' }}>
                <SearchWidget key={heroCountry || 'none'} size="hero" isGlobal={isGlobal} defaultCountry={heroCountry} />
              </div>
            </div>

            {isGlobal && popular.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-center lg:justify-start gap-2 text-sm">
                <span style={{ color: 'rgba(255,255,255,0.55)' }}>Popular:</span>
                {popular.map((c) => {
                  const on = heroCountry.toUpperCase() === c.code.toUpperCase();
                  return (
                    <button
                      key={c.code}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setHeroCountry(on ? '' : c.code)}
                      className="px-3 py-1 rounded-full text-xs font-medium transition-colors"
                      style={{
                        color: on ? 'var(--brand-dark)' : 'rgba(255,255,255,0.85)',
                        background: on ? '#fff' : 'transparent',
                        border: '1px solid rgba(255,255,255,0.22)',
                      }}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            )}

            {!isGlobal && countryName && (
              <p className="mt-5 text-sm" style={{ color: 'rgba(255,255,255,0.55)' }}>
                Searching official registry data for {countryName}
              </p>
            )}
          </div>

          <div className="relative hidden lg:block lg:-translate-y-4">
            <div className="absolute -inset-y-28 left-[-30%] right-0 overflow-hidden pointer-events-none">
            <svg aria-hidden="true" data-testid="hero-globe" viewBox="0 0 600 600" className="absolute right-0 top-0 h-full w-full pointer-events-none" fill="none" style={{ color: 'var(--brand-accent)', opacity: 0.28 }}>
              <circle cx="300" cy="300" r="275" stroke="currentColor" />
              {[70, 140, 210].map(rx => <ellipse key={rx} cx="300" cy="300" rx={rx} ry="275" stroke="currentColor" />)}
              {[100, 190, 280, 370, 460].map(y => <path key={y} d={`M ${300 - Math.sqrt(275 ** 2 - (y - 300) ** 2)} ${y} Q 300 ${y + 65} ${300 + Math.sqrt(275 ** 2 - (y - 300) ** 2)} ${y}`} stroke="currentColor" />)}
              <path d="M25 300H575M300 25V575" stroke="currentColor" />
            </svg>
            </div>
            <div className="relative z-10">
            <HeroSampleDossier preferCountry={isGlobal ? heroCountry : tenant?.country_code} />
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Explore reports" className="border-b border-border bg-card">
        <div className="max-w-6xl mx-auto grid sm:grid-cols-3 px-4 py-3 sm:py-5 divide-y sm:divide-y-0 sm:divide-x divide-border">
          {[
            { label: 'Check credit risk', to: '/report?type=global-credit-report' },
            { label: 'Verify ownership', to: '/report?type=global-structure-report' },
            { label: 'Order official documents', to: '/certificates' },
          ].map(({ label, to }) => <Link key={label} to={to} className="flex items-center justify-between sm:justify-center gap-4 px-4 py-3 text-sm font-semibold text-primary hover:underline">{label}<ArrowRight className="w-4 h-4" aria-hidden /></Link>)}
        </div>
      </section>

      {/* One factual strip, sourced from the current directory. */}
      <RegistryStatusBar countries={isGlobal ? countries : countries.filter(c => c.code === tenant?.country_code)} />

      {/* ═══════════════════════════════════════════════════
          SECTION 2.5 — USE CASES + WORLD MAP (ICW only)
      ═══════════════════════════════════════════════════ */}
      {isGlobal && (
        <section
          className="py-20 px-4 relative overflow-hidden"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          {/* Decorative dot grid backdrop */}
          <div
            aria-hidden
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(15,36,68,0.08) 1px, transparent 0)',
              backgroundSize: '24px 24px',
            }}
          />

          <div className="max-w-6xl mx-auto relative">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold mb-3" style={{ color: 'var(--text-heading)' }}>
                Built for moments traditional providers can't serve
              </h2>
              <p className="text-base max-w-2xl mx-auto" style={{ color: 'var(--text-muted)' }}>
                One-off, cross-border and frontier-market intelligence — without procurement cycles, demos or annual contracts.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  icon: <Briefcase className="w-6 h-6" />,
                  tag: 'Cross-Border Counterparty Check',
                  title: 'Verify a foreign supplier in minutes',
                  desc: `Company reports across ${coverage.total} listed jurisdictions, with availability and delivery terms shown before ordering. For legal, finance and procurement teams checking international counterparties.`,
                  bullet: 'Typical use: M&A target screening, supplier onboarding, sanctions context.',
                },
                {
                  icon: <FileText className="w-6 h-6" />,
                  tag: 'Tender & Bid Pack',
                  title: 'Complete bid documentation in one click',
                  desc: 'Bundle Good Standing, Directors, Shareholders and Country Risk into a single download. Ready to attach to your tender response — branded PDFs, official sources.',
                  bullet: 'Typical use: Government tenders, RFP responses, banking facility applications.',
                },
                {
                  icon: <MapIcon className="w-6 h-6" />,
                  tag: 'Frontier Markets',
                  title: 'Coverage where others say "no data"',
                  desc: 'Deep network into emerging and frontier jurisdictions — Middle East, Africa, Caucasus, Central Asia. Heritage Infocredit relationships, not a re-seller of EU databases.',
                  bullet: 'Typical use: Trade finance, NGO due diligence, oil & gas, commodity trading.',
                },
              ].map(({ icon, tag, title, desc, bullet }) => (
                <div
                  key={tag}
                  className="rounded-xl p-7 transition-all hover:shadow-lg hover:-translate-y-1"
                  style={{
                    backgroundColor: '#fff',
                    border: '1px solid var(--bg-border)',
                  }}
                >
                  <div
                    className="inline-flex items-center justify-center w-11 h-11 rounded-lg mb-4"
                    style={{ backgroundColor: 'var(--brand-primary)', color: '#fff' }}
                  >
                    {icon}
                  </div>
                  <div
                    className="text-xs font-semibold uppercase tracking-wider mb-2"
                    style={{ color: 'var(--brand-accent)' }}
                  >
                    {tag}
                  </div>
                  <h3 className="text-lg font-bold mb-3" style={{ color: 'var(--text-heading)' }}>
                    {title}
                  </h3>
                  <p className="text-sm mb-4 leading-relaxed" style={{ color: 'var(--text-body)' }}>
                    {desc}
                  </p>
                  <p className="text-xs italic pt-3" style={{ color: 'var(--text-muted)', borderTop: '1px solid var(--bg-border)' }}>
                    {bullet}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════
          SECTION 2.6 — INTERACTIVE WORLD COVERAGE MAP (ICW only)
      ═══════════════════════════════════════════════════ */}
      {isGlobal && countries.length > 0 && (
        <section id="country-coverage" className="scroll-mt-20 py-20 px-4" style={{ backgroundColor: '#fff' }}>
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-10">
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-4"
                style={{ backgroundColor: 'var(--tier-premium-bg)', color: 'var(--tier-premium)' }}
              >
                <MapIcon className="w-3.5 h-3.5" />
                Jurisdiction directory
              </div>
              <h2 className="text-3xl md:text-4xl font-bold mb-3" style={{ color: 'var(--text-heading)' }}>
                The world, color-coded by data depth
              </h2>
              <p className="text-base max-w-2xl mx-auto" style={{ color: 'var(--text-muted)' }}>
                Explore our listed jurisdictions. Registry coverage and by-request availability are shown separately; delivery terms depend on the report and country.
              </p>
            </div>
            <WorldCoverageMap countries={countries} />
          </div>
        </section>
      )}


      {/* ═══════════════════════════════════════════════════
          SECTION 3 — OUR PRODUCTS & SERVICES (unified)
      ═══════════════════════════════════════════════════ */}
      <section ref={productsRef} className="py-16 px-4" style={{ backgroundColor: '#fff' }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2
              className="text-3xl font-bold mb-3"
              style={{ color: 'var(--text-heading)' }}
            >
              Our Products & Services
            </h2>
            <p className="text-base" style={{ color: 'var(--text-muted)' }}>
              Company intelligence reports, official certificates and professional services
            </p>
          </div>

          {/* ── Reports sub-section ── */}
          <h3 className="text-xl font-bold mb-5 flex items-center gap-2" style={{ color: 'var(--text-heading)' }}>
            <FileText className="w-5 h-5" style={{ color: 'var(--brand-primary)' }} aria-hidden /> Company Reports
          </h3>

          {productsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-14">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="rounded-lg border p-6"
                  style={{ borderColor: 'var(--bg-border)' }}
                >
                  <LoadingSkeleton lines={5} />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-10 mb-14">
              <p style={{ color: 'var(--text-muted)' }}>
                Products are loading — please connect Supabase and seed data.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-14">
              {products.map((product, i) => (
                <ProductCard key={product.id} product={product} delay={i * 80} />
              ))}
            </div>
          )}

          {/* ── Certificates sub-section ── */}
          {!isGlobal && (
            <>
              <h3 className="text-xl font-bold mb-5 flex items-center gap-2" style={{ color: 'var(--text-heading)' }}>
                <FileCheck className="w-5 h-5" style={{ color: 'var(--brand-primary)' }} aria-hidden /> Official Certificates
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                {[
                  {
                    icon: <Building2 className="w-7 h-7" aria-hidden />,
                    title: 'Company Certificates',
                    desc: 'Good Standing, Incorporation, Directors & Secretary, Shareholders, and 12+ more for Cyprus limited companies.',
                    count: '17 certificates',
                    link: '/certificates?entity=company',
                  },
                  {
                    icon: <Briefcase className="w-7 h-7" aria-hidden />,
                    title: 'Business Name Certificates',
                    desc: 'Registration, Good Standing, Address, Owner/Proprietor, and more for registered business names.',
                    count: '6 certificates',
                    link: '/certificates?entity=business_name',
                  },
                  {
                    icon: <Users className="w-7 h-7" aria-hidden />,
                    title: 'Partnership Certificates',
                    desc: 'Registration, Good Standing, Partners, Address, and more for registered partnerships.',
                    count: '6 certificates',
                    link: '/certificates?entity=partnership',
                  },
                ].map(({ icon, title, desc, count, link }) => (
                  <Link
                    key={title}
                    to={link}
                    className="rounded-xl border p-6 transition-all hover:shadow-md group"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--bg-border)',
                    }}
                  >
                    <div className="mb-3" style={{ color: 'var(--brand-primary)' }}>{icon}</div>
                    <h4 className="text-lg font-bold mb-2" style={{ color: 'var(--text-heading)' }}>
                      {title}
                    </h4>
                    <p className="text-sm mb-4" style={{ color: 'var(--text-body)' }}>
                      {desc}
                    </p>
                    <div className="flex items-center justify-between">
                      <span
                        className="text-xs font-medium px-2.5 py-1 rounded-full"
                        style={{ backgroundColor: '#fff', color: 'var(--text-muted)', border: '1px solid var(--bg-border)' }}
                      >
                        {count}
                      </span>
                      <span
                        className="text-sm font-semibold group-hover:gap-2 flex items-center gap-1 transition-all"
                        style={{ color: 'var(--brand-accent)' }}
                      >
                        View & Order →
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
              <div className="text-center mb-4">
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  All certificates: <strong>€40 + €40 service & delivery + VAT</strong> · Apostille available · Next working day delivery
                </p>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          SECTION 4 — HOW IT WORKS
      ═══════════════════════════════════════════════════ */}
      <section
        ref={howItWorksRef}
        className="py-16 px-4 text-center"
        style={{ backgroundColor: 'var(--bg-subtle)' }}
      >
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-bold mb-3" style={{ color: 'var(--text-heading)' }}>
            How It Works
          </h2>
          <p className="mb-12" style={{ color: 'var(--text-muted)' }}>
            Get the company intelligence you need in three simple steps
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {/* Connector lines on desktop */}
            <div className="hidden md:block absolute top-8 left-1/3 right-1/3 h-0.5" style={{ backgroundColor: 'var(--bg-border)' }} />

            {[
              {
                step: '1',
                icon: <Search className="w-6 h-6" aria-hidden />,
                title: 'Search',
                desc: 'Find any company by name or registration number in our global database',
              },
              {
                step: '2',
                icon: <ClipboardList className="w-6 h-6" aria-hidden />,
                title: 'Order',
                desc: 'Choose your report type and complete secure checkout in minutes',
              },
              {
                step: '3',
                icon: <Download className="w-6 h-6" aria-hidden />,
                title: 'Receive',
                desc: 'Download your report instantly or within the stated delivery time from your account or private order page',
              },
            ].map(({ step, icon, title, desc }) => (
              <div key={step} className="flex flex-col items-center gap-4">
                <div className="relative">
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: '#fff', border: '1px solid var(--bg-border)', color: 'var(--brand-primary)' }}
                  >
                    {icon}
                  </div>
                  <div
                    className="absolute -top-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    {step}
                  </div>
                </div>
                <h3
                  className="text-lg font-semibold"
                  style={{ color: 'var(--text-heading)' }}
                >
                  {title}
                </h3>
                <p className="text-sm max-w-xs" style={{ color: 'var(--text-body)' }}>
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PageLayout>
  );
}

// ── Product Card sub-component ──────────────────────────────

function ProductCard({ product, delay }: { product: Product; delay: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => {
            el.style.opacity = '1';
            el.style.transform = 'translateY(0)';
            el.style.filter = 'blur(0px)';
          }, delay);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.filter = 'blur(4px)';
    el.style.transition = 'opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1), transform 0.6s cubic-bezier(0.16, 1, 0.3, 1), filter 0.6s cubic-bezier(0.16, 1, 0.3, 1)';
    observer.observe(el);
    return () => observer.disconnect();
  }, [delay]);

  return (
    <div
      ref={ref}
      className="rounded-lg border p-6 flex flex-col group transition-all duration-200"
      style={{
        backgroundColor: '#fff',
        borderColor: 'var(--bg-border)',
        borderRadius: '8px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
      }}
      onMouseOver={(e) => {
        const el = e.currentTarget;
        el.style.boxShadow = '0 4px 20px rgba(0,0,0,0.1)';
        el.style.borderColor = 'var(--brand-accent)';
      }}
      onMouseOut={(e) => {
        const el = e.currentTarget;
        el.style.boxShadow = '0 1px 3px rgba(0,0,0,0.06)';
        el.style.borderColor = 'var(--bg-border)';
      }}
    >
      <div className="flex items-start gap-3 mb-3">
        <ProductIcon type={product.type} variant="tile" size={22} />
        <h3 className="text-xl font-semibold" style={{ color: 'var(--text-heading)' }}>
          {product.name}
        </h3>
      </div>

      {product.description && (
        <p className="text-sm mb-4" style={{ color: 'var(--text-body)' }}>
          {product.description.replace(/200\+ (countries|jurisdictions)/g, 'listed jurisdictions')}
        </p>
      )}

      {product.what_is_included?.length > 0 && (
        <ul className="space-y-2 mb-6 flex-1">
          {product.what_is_included.slice(0, 3).map((item, i) => (
            <li key={i} className="flex items-start gap-2 text-sm" style={{ color: 'var(--text-body)' }}>
              <span style={{ color: 'var(--status-active)', flexShrink: 0 }}>✓</span>
              {item}
            </li>
          ))}
          {product.what_is_included.length > 3 && (
            <li className="text-xs" style={{ color: 'var(--text-muted)' }}>
              + {product.what_is_included.length - 3} more included
            </li>
          )}
        </ul>
      )}

      <div className="flex items-center justify-between mt-auto pt-4"
        style={{ borderTop: '1px solid var(--bg-border)' }}
      >
        <div>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>from </span>
          <PriceDisplay basePrice={product.base_price} serviceFee={Number(product.service_fee ?? 0)} className="text-2xl" />
        </div>
        <Link
          to={
            (product.type as string) === 'certificate' || (product.type as string) === 'cert'
              ? '/certificates'
              : (product.type as string) === 'monitoring'
              ? '/account/monitoring'
              : `/report?type=${product.slug}`
          }
          className="text-sm font-semibold transition-colors"
          style={{ color: 'var(--brand-accent)' }}
          onMouseOver={(e) => (e.currentTarget.style.color = 'var(--brand-accent-hover)')}
          onMouseOut={(e) => (e.currentTarget.style.color = 'var(--brand-accent)')}
        >
          {(product.type as string) === 'certificate' || (product.type as string) === 'cert'
            ? 'Order Now →'
            : (product.type as string) === 'monitoring'
            ? 'Subscribe →'
            : 'Buy Report →'}
        </Link>
      </div>
    </div>
  );
}
