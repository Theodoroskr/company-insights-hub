import React, { useEffect, useState } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, Briefcase, FileText, ShieldCheck, TrendingUp, Globe, AlertTriangle, Check, ExternalLink, Info } from 'lucide-react';
import PageLayout from '../components/layout/PageLayout';
import CountryFlag from '../components/ui/CountryFlag';
import CoverageTierBadge from '../components/ui/CoverageTierBadge';
import SearchWidget from '../components/search/SearchWidget';
import { supabase } from '../integrations/supabase/client';
import type { Country } from '../types/database';
import { getZoneTerms } from '../lib/regionalPricing';
import { formatDelivery } from '../lib/delivery';
import { getFlagTheme } from '../lib/flagTheme';
import { SOURCES, baselLevel, cpiLevel, type Level } from '../lib/countryRisk';
import { useCountryRisk } from '../lib/useCountryRisk';
import RiskDataDisclaimer from '../components/global/RiskDataDisclaimer';
import { CREDIT_BUNDLES, formatEur } from '../lib/pricing';

export default function CountryDashboardPage() {
  const { code } = useParams<{ code: string }>();
  const [country, setCountry] = useState<Country | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    setLoading(true);
    supabase
      .from('countries')
      .select('*')
      .eq('code', code.toUpperCase())
      .maybeSingle()
      .then(({ data }) => {
        if (data) setCountry(data as unknown as Country);
        else setNotFound(true);
        setLoading(false);
      });
  }, [code]);

  const risk = useCountryRisk(country ? (country.iso2 ?? country.code) : null);

  if (notFound) return <Navigate to="/" replace />;

  if (loading || !country) {
    return (
      <PageLayout>
        <div className="max-w-6xl mx-auto py-20 px-4">
          <div className="h-32 rounded-xl skeleton-shimmer" />
        </div>
      </PageLayout>
    );
  }

  const isEu = EU_MEMBERS.has((country.iso2 ?? country.code).toUpperCase());
  const flag = getFlagTheme(country.iso2 ?? country.code);
  const heroBg = 'var(--flag-hero)';
  const themeVars = { '--flag-hero': flag.hero, '--flag-accent': flag.accent } as React.CSSProperties;
  const stripeBar = (
    <div aria-hidden className="flex h-1.5 w-full">
      {flag.stripes.map((c, i) => <div key={i} className="flex-1" style={{ backgroundColor: c }} />)}
    </div>
  );

  const title = `${country.name} — Company Reports & Risk Profile | Infocredit World`;
  const description = `Order instant KYB and company reports for ${country.name}. Risk profile, sanctions screening, registry data and country risk dashboard.`;

  return (
    <PageLayout>
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={`https://infocreditworld.com/country/${country.code.toLowerCase()}`} />
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Country',
            name: country.name,
            identifier: country.iso2,
            description,
          })}
        </script>
      </Helmet>

      <div style={themeVars}>
      {stripeBar}
      {/* HERO */}
      <section className="py-16 md:py-20 px-4" style={{ background: heroBg }}>
        <div className="max-w-6xl mx-auto">
          <Link to="/" className="inline-flex items-center gap-2 text-sm mb-8 hover:underline" style={{ color: 'rgba(255,255,255,0.7)' }}>
            <ArrowLeft className="w-4 h-4" /> Back to global coverage
          </Link>

          <div className="flex flex-col md:flex-row items-start md:items-center gap-6 md:gap-10 mb-8">
            <div className="rounded-xl overflow-hidden shadow-2xl flex-shrink-0" style={{ border: '4px solid rgba(255,255,255,0.15)' }}>
              <CountryFlag iso2={country.iso2} emoji={country.flag_emoji} size="hero" rounded={false} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-3 flex-wrap">
                <CoverageTierBadge tier={country.coverage_tier} />
                <span className="text-xs px-2.5 py-1 rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.8)', border: '1px solid rgba(255,255,255,0.2)' }}>
                  {country.subregion ?? country.region}
                </span>
              </div>
              <h1 className="text-4xl md:text-6xl font-extrabold leading-none mb-3" style={{ color: '#fff' }}>
                {country.name}
              </h1>
              <p className="text-lg max-w-2xl" style={{ color: 'rgba(255,255,255,0.75)' }}>
                Instant company intelligence, KYB reports and risk profile for {country.name}.
                {country.coverage_tier === 'premium' && ' Real-time registry access — delivered in seconds.'}
                {country.coverage_tier === 'standard' && ' Verified registry data — typically delivered within 24 hours.'}
                {country.coverage_tier === 'on_request' && ' Specialist research via our local network — delivered in 2-5 business days.'}
              </p>
            </div>
          </div>

          {/* Search */}
          <div id="country-search" className="scroll-mt-24 bg-white/5 backdrop-blur rounded-xl p-4 border" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
            <p className="text-xs uppercase tracking-wider mb-3" style={{ color: 'rgba(255,255,255,0.6)' }}>
              {picked ? `${picked} — search the company in ${country.name}` : `Search any company in ${country.name}`}
            </p>
            <SearchWidget size="hero" isGlobal={false} defaultCountry={country.code} />
          </div>
        </div>
      </section>
      {stripeBar}

      {/* KEY FACTS */}
      <section className="px-4 pt-3" style={{ backgroundColor: '#fff' }}>
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-3 rounded-lg divide-y sm:divide-y-0 sm:divide-x" style={{ border: '1px solid var(--bg-border)', backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--bg-border)' }}>
          <FactCard icon={<Globe className="w-3.5 h-3.5" />} label="Region" value={`${country.region}${country.subregion ? ' · ' + country.subregion : ''}`} />
          <FactCard icon={<ShieldCheck className="w-3.5 h-3.5" />} label="Currency" value={country.currency_code ?? 'N/A'} />
          <FactCard icon={<AlertTriangle className="w-3.5 h-3.5" />} label="ISO code" value={country.iso2 ?? country.code} />
        </div>
      </section>

      {/* RISK BREAKDOWN */}
      <section className="pt-6 pb-8 px-4" style={{ backgroundColor: '#fff' }}>
        <div className="max-w-6xl mx-auto">
          <div>
            <div>
              <h2 className="text-xl font-bold mb-1" style={{ color: 'var(--text-heading)' }}>Risk profile</h2>
              <p className="text-sm mb-3" style={{ color: 'var(--text-muted)' }}>
                Taken from official lists and independent public indices. Each value shows its source and date.
              </p>
              {risk ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2">
                  <RiskRow
                    label="FATF status"
                    value={risk.fatf === 'black' ? 'High-risk — call for action ("black list")' : risk.fatf === 'grey' ? 'Under increased monitoring ("grey list")' : risk.fatf === 'suspended' ? 'Membership suspended' : 'Not listed'}
                    level={risk.fatf === 'black' || risk.fatf === 'suspended' ? 'high' : risk.fatf === 'grey' ? 'medium' : 'low'}
                    note={risk.fatf === 'suspended' ? 'FATF suspended this country\'s membership in February 2023. It is not on the FATF lists, but treat as high risk.' : undefined}
                    source={SOURCES.fatf}
                  />
                  <RiskRow
                    label="EU high-risk third country"
                    value={risk.euHighRisk ? 'Listed — enhanced due diligence required' : isEu ? 'Not applicable (EU member state)' : 'Not listed'}
                    level={risk.euHighRisk ? 'high' : 'low'}
                    source={SOURCES.eu}
                  />
                  <RiskRow
                    label="Country sanctions programmes"
                    value={risk.sanctions.length ? `Active: ${risk.sanctions.join(' · ')}` : 'None country-wide (EU / UN / OFAC)'}
                    note={risk.sanctions.length ? 'Scope varies by programme — screen each counterparty.' : 'Individual listings may still apply — screen each counterparty.'}
                    level={risk.sanctions.length ? 'high' : 'low'}
                    source={SOURCES.sanctions}
                  />
                  <RiskRow
                    label="Basel AML Index"
                    value={risk.basel !== null ? `${risk.basel.toFixed(2)} / 10 · rank ${risk.baselRank} of ${SOURCES.basel.total}` : 'Not ranked in the Public Edition'}
                    note="0 = lowest money-laundering risk, 10 = highest. Rank 1 is highest risk."
                    level={risk.basel !== null ? baselLevel(risk.basel) : null}
                    source={SOURCES.basel}
                  />
                  <RiskRow
                    label="Corruption Perceptions Index"
                    value={risk.cpi !== null ? `${risk.cpi} / 100 · rank ${risk.cpiRank} of ${SOURCES.cpi.total}` : 'Not scored'}
                    note="0 = highly corrupt, 100 = very clean."
                    level={risk.cpi !== null ? cpiLevel(risk.cpi) : null}
                    source={SOURCES.cpi}
                  />
                </div>
              ) : (
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Public risk indicators are not yet available for {country.name}.</p>
              )}
              <RiskDataDisclaimer className="mt-3" />
            </div>
          </div>
        </div>
      </section>

      {/* Available reports */}
      <section className="pt-10 pb-16 px-4 border-t" style={{ backgroundColor: '#fff', borderColor: 'var(--bg-border)' }}>
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-heading)' }}>Available reports for {country.name}</h2>
          <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
            All reports delivered as branded PDFs · Sourced from official registry data.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(() => {
              const z = getZoneTerms(country.iso2 ?? country.code);
              return [
                ...(z.profileSrp !== null
                  ? [{
                      icon: <FileText className="w-5 h-5" />,
                      name: 'Company Profile Report',
                      desc: 'Registration number, status, legal form, incorporation date, registered address, business activities, directors and shareholders as filed with the national register.',
                      sla: formatDelivery(z.profileSlaHours),
                      price: `€${z.profileSrp}`,
                    }]
                  : []),
                {
                  icon: <TrendingUp className="w-5 h-5" />,
                  name: 'Global Credit Report',
                  desc: 'Everything in the profile plus ownership and ultimate beneficial owners, filed financial figures, industry classification and a risk score for credit decisions.',
                  sla: formatDelivery(z.creditSlaHours),
                  price: `€${z.creditSrp}`,
                },
                {
                  icon: <ShieldCheck className="w-5 h-5" />,
                  name: 'Enhanced Due Diligence',
                  desc: 'Analyst-led investigation: full ownership chain to the ultimate beneficial owners, sanctions, PEP and enforcement screening, adverse media in local language and site verification.',
                  sla: formatDelivery(z.ddSlaHours),
                  price: `€${z.ddSrp}`,
                },
              ];
            })().map((r) => (
              <button
                type="button"
                key={r.name}
                onClick={() => {
                  setPicked(r.name);
                  document.getElementById('country-search')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  setTimeout(() => (document.querySelector('#country-search input') as HTMLInputElement | null)?.focus(), 400);
                }}
                className="text-left rounded-xl p-6 flex flex-col transition-all hover:shadow-md hover:-translate-y-0.5"
                style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--bg-border)' }}
              >
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg mb-3" style={{ backgroundColor: 'var(--flag-accent)', color: '#fff' }}>
                  {r.icon}
                </div>
                <h3 className="font-bold mb-1" style={{ color: 'var(--text-heading)' }}>{r.name}</h3>
                <p className="text-[13px] leading-snug" style={{ color: 'var(--text-muted)' }}>{r.desc}</p>
                <div className="flex items-center justify-between mt-3 pt-3 border-t" style={{ borderColor: 'var(--bg-border)', marginTop: 'auto' }}>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{r.sla}</span>
                  <span className="text-lg font-extrabold" style={{ color: 'var(--flag-accent)' }}>{r.price}</span>
                </div>
                <span className="mt-4 text-sm font-semibold" style={{ color: 'var(--flag-accent)' }}>
                  Find a company to order →
                </span>
              </button>
            ))}
          </div>
          <p className="text-xs mt-4" style={{ color: 'var(--text-muted)' }}>
            Choose a report, search the company, then pick the report on its page and add it to your basket.
          </p>
        </div>
      </section>
      {/* CTA: Credit bundles */}
      <section className="py-16 px-4" style={{ backgroundColor: 'var(--bg-subtle)' }}>
        <div className="max-w-5xl mx-auto">
          <div className="rounded-2xl p-8 md:p-12 text-white relative overflow-hidden" style={{ background: heroBg }}>
            <div className="relative z-10 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6 items-center">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-4" style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}>
                  <Briefcase className="w-3.5 h-3.5" />
                  Prepaid credit bundles
                </div>
                <h3 className="text-3xl font-extrabold mb-3 leading-tight" style={{ color: '#fff' }}>
                  Ordering several reports in {country.name} or across borders?
                </h3>
                <p className="text-base mb-4" style={{ color: 'rgba(255,255,255,0.8)' }}>
                  Top up your account once and pay for reports and screenings from your credit balance.
                </p>
                <ul className="space-y-1.5 text-sm" style={{ color: 'rgba(255,255,255,0.9)' }}>
                  {CREDIT_BUNDLES.map((t) => (
                    <li key={t.tier} className="flex items-center gap-2">
                      <Check className="w-4 h-4 flex-shrink-0" />
                      {t.name}: pay {formatEur(t.pay, 0)}{t.bonusPct > 0 ? `, get +${t.bonusPct}% bonus credit` : ''}
                    </li>
                  ))}
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 flex-shrink-0" />Valid on every country site for one year</li>
                </ul>
              </div>
              <div className="text-center md:text-right">
                <div className="text-xs uppercase tracking-wider mb-1" style={{ color: 'rgba(255,255,255,0.7)' }}>From</div>
                <div className="text-5xl font-extrabold mb-4">{formatEur(Math.min(...CREDIT_BUNDLES.map((t) => t.pay)), 0)}</div>
                <Link
                  to="/pricing?view=bundles"
                  className="inline-block px-6 py-3 rounded-lg font-semibold text-sm transition-all hover:scale-105"
                  style={{ backgroundColor: '#fff', color: 'var(--flag-hero)' }}
                >
                  View credit bundles →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
      </div>
    </PageLayout>
  );
}

function FactCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="px-3 py-2 flex items-center gap-2 min-w-0 text-sm" style={{ borderColor: 'var(--bg-border)' }}>
      <span className="flex-shrink-0" style={{ color: 'var(--flag-accent)' }}>{icon}</span>
      <span className="text-[10px] uppercase tracking-wider font-semibold flex-shrink-0" style={{ color: 'var(--text-muted)' }}>{label}</span>
      <span className="font-semibold truncate" style={{ color: 'var(--text-heading)' }}>{value}</span>
    </div>
  );
}

const EU_MEMBERS = new Set(['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE']);

const LEVEL_STYLE: Record<Level, { bg: string; fg: string; label: string }> = {
  low: { bg: 'hsl(142 70% 94%)', fg: 'hsl(142 70% 28%)', label: 'Low' },
  medium: { bg: 'hsl(38 92% 92%)', fg: 'hsl(32 90% 32%)', label: 'Medium' },
  high: { bg: 'hsl(0 84% 94%)', fg: 'hsl(0 72% 38%)', label: 'High' },
};

function RiskRow({ label, value, note, level, source }: {
  label: string; value: string; note?: string; level: Level | null;
  source: { name: string; short?: string; date: string; url: string; total?: number };
}) {
  const st = level ? LEVEL_STYLE[level] : null;
  return (
    <div className="relative rounded-lg p-2.5 flex flex-col gap-1 min-w-0" style={{ border: '1px solid var(--bg-border)', backgroundColor: 'var(--bg-subtle)' }}>
      {st && (
        <span className="absolute top-2 right-2 text-[10px] font-semibold px-1.5 py-0.5 rounded-full" style={{ backgroundColor: st.bg, color: st.fg }}>{st.label}</span>
      )}
      <div className="text-[10px] uppercase tracking-wider font-semibold pr-10" style={{ color: 'var(--text-muted)' }}>{label}</div>
      <div className="text-[13px] font-semibold leading-snug tabular-nums" style={{ color: 'var(--text-heading)' }}>{value}</div>
      <a href={source.url} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex items-center gap-1 text-[10px] leading-snug hover:underline" style={{ color: 'var(--flag-accent)' }}>
        <span className="truncate">{source.short ?? source.name} · {source.date}</span>
        <ExternalLink className="w-2.5 h-2.5 flex-shrink-0" />
        {note && <span title={note} className="inline-flex flex-shrink-0"><Info className="w-3 h-3 opacity-60" /></span>}
      </a>
    </div>
  );
}
