import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Download,
  FileCheck2,
  FileText,
  KeyRound,
  Network,
  Search,
  ShieldCheck,
} from 'lucide-react';
import PageLayout from '../components/layout/PageLayout';
import { useTenant } from '../lib/tenant';
import api4AllLogo from '../assets/api4all-logo.png.asset.json';

const apiDocsUrl = 'https://api4all.readme.io/v3.0/reference/introduction';
const sandboxUrl = 'https://infocreditgroup.com/demo';

const apiFacts = [
  { value: 'v3.0', label: 'REST API version' },
  { value: 'OAuth2', label: 'Token-based authentication' },
  { value: '3', label: 'Standardised report types' },
  { value: '135+', label: 'Countries of company data coverage' },
];

const dataTypes = [
  {
    icon: Search,
    title: 'Company search',
    description:
      'Find a business by registered or trading name, or by registration number, with the search scoped to a country.',
  },
  {
    icon: FileText,
    title: 'Credit reports',
    description:
      'Order a standardised credit report for a matched company and retrieve it for your credit review or archive.',
  },
  {
    icon: ShieldCheck,
    title: 'KYB reports',
    description:
      'Retrieve business identity, officers, ownership and risk-relevant verification data for onboarding and compliance.',
  },
  {
    icon: Network,
    title: 'Structure reports',
    description:
      'Map parents, subsidiaries and affiliations to understand the wider corporate group around a matched entity.',
  },
];

const steps = [
  {
    number: '01',
    icon: KeyRound,
    title: 'Authenticate',
    description: 'Create a project-scoped OAuth2 token and use it as a bearer token on every request.',
  },
  {
    number: '02',
    icon: Building2,
    title: 'Search and check',
    description: 'Resolve the company to a unique company code, then check which report types are available.',
  },
  {
    number: '03',
    icon: FileCheck2,
    title: 'Place the order',
    description: 'Order a Credit, KYB or Structure report using the company code and your own client reference.',
  },
  {
    number: '04',
    icon: Download,
    title: 'Retrieve the report',
    description: 'Track the asynchronous order by code and download the completed report by order ID.',
  },
];

const useCases = [
  {
    title: 'KYB onboarding',
    description: 'Verify a business, its officers and its ownership before opening accounts or approving merchants.',
  },
  {
    title: 'Credit decisioning',
    description: 'Attach a standardised credit report to the application file for review, decisioning and audit.',
  },
  {
    title: 'Supplier due diligence',
    description: 'Assess vendors with company, structure and credit information before contracts or payment setup.',
  },
];

function ExternalCta({
  href,
  children,
  primary = false,
}: {
  href: string;
  children: React.ReactNode;
  primary?: boolean;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center justify-center gap-2 rounded-md px-5 py-3 text-sm font-semibold transition-opacity hover:opacity-90"
      style={{
        backgroundColor: primary ? 'var(--brand-accent)' : 'transparent',
        color: 'var(--text-inverse)',
        border: `1px solid ${primary ? 'var(--brand-accent)' : 'color-mix(in srgb, var(--text-inverse) 35%, transparent)'}`,
      }}
    >
      {children}
      <ArrowUpRight className="h-4 w-4" aria-hidden />
    </a>
  );
}

export default function Api4AllPage() {
  const { tenant } = useTenant();
  const brand = tenant?.brand_name ?? 'Infocredit World';

  return (
    <PageLayout>
      <Helmet>
        <title>API4ALL company data API | {brand}</title>
        <meta
          name="description"
          content="Learn how Infocredit company data is powered by API4ALL and how to integrate company search, Credit, KYB and Structure reports through the API4ALL v3 REST API."
        />
      </Helmet>

      <section style={{ backgroundColor: 'var(--brand-primary)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)] lg:items-center">
            <div>
              <div
                className="inline-flex rounded-lg px-5 py-4"
                style={{ backgroundColor: 'var(--bg-page)' }}
              >
                <img src={api4AllLogo.url} alt="API4ALL" className="h-10 w-auto" />
              </div>
              <p
                className="mt-8 text-xs font-semibold uppercase tracking-[0.22em]"
                style={{ color: 'color-mix(in srgb, var(--text-inverse) 68%, transparent)' }}
              >
                Company data &amp; integrations
              </p>
              <h1
                className="mt-4 max-w-3xl text-4xl md:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.05]"
                style={{ color: 'var(--text-inverse)' }}
              >
                Company intelligence, available through one API.
              </h1>
              <p
                className="mt-6 max-w-2xl text-lg leading-8"
                style={{ color: 'color-mix(in srgb, var(--text-inverse) 80%, transparent)' }}
              >
                {brand} uses API4ALL for company search and selected Credit, KYB and Structure reports.
                API4ALL v3 also brings Infocredit company data into your own onboarding, credit and
                procurement workflows through one REST integration.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <ExternalCta href={apiDocsUrl} primary>View API documentation</ExternalCta>
                <ExternalCta href={sandboxUrl}>Request sandbox access</ExternalCta>
              </div>
            </div>

            <dl
              className="grid grid-cols-2 rounded-2xl border"
              style={{
                borderColor: 'color-mix(in srgb, var(--text-inverse) 18%, transparent)',
                backgroundColor: 'color-mix(in srgb, var(--text-inverse) 5%, transparent)',
              }}
            >
              {apiFacts.map((fact, index) => (
                <div
                  key={fact.label}
                  className="p-6 md:p-7"
                  style={{
                    borderTop: index > 1 ? '1px solid color-mix(in srgb, var(--text-inverse) 14%, transparent)' : undefined,
                    borderLeft: index % 2 === 1 ? '1px solid color-mix(in srgb, var(--text-inverse) 14%, transparent)' : undefined,
                  }}
                >
                  <dt
                    className="text-xs leading-5 uppercase tracking-wider"
                    style={{ color: 'color-mix(in srgb, var(--text-inverse) 62%, transparent)' }}
                  >
                    {fact.label}
                  </dt>
                  <dd
                    className="mt-2 text-3xl font-semibold tracking-tight"
                    style={{ color: 'var(--text-inverse)' }}
                  >
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section id="data-availability" className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--brand-accent)' }}>
              Data availability
            </p>
            <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight" style={{ color: 'var(--text-heading)' }}>
              Search, verify and retrieve company data.
            </h2>
            <p className="mt-5 text-lg leading-8" style={{ color: 'var(--text-body)' }}>
              Match a business first, check the reports available for that entity, then order the data your workflow needs.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {dataTypes.map(({ icon: Icon, title, description }) => (
              <article
                key={title}
                className="rounded-xl border p-6"
                style={{ borderColor: 'var(--bg-border)', backgroundColor: 'var(--bg-page)' }}
              >
                <Icon className="h-6 w-6" style={{ color: 'var(--brand-accent)' }} aria-hidden />
                <h3 className="mt-5 text-lg font-semibold" style={{ color: 'var(--text-heading)' }}>{title}</h3>
                <p className="mt-3 text-sm leading-7" style={{ color: 'var(--text-body)' }}>{description}</p>
              </article>
            ))}
          </div>

          <div
            className="mt-6 rounded-xl border p-5 text-sm leading-7"
            style={{ borderColor: 'var(--bg-border)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-body)' }}
          >
            <strong style={{ color: 'var(--text-heading)' }}>Availability varies by country, company and report type.</strong>{' '}
            The 135+ figure refers to API4ALL company-data coverage. Countries and reports currently offered for
            self-service purchase on {brand} may differ. Check availability for each entity before ordering.
          </div>
        </div>
      </section>

      <section className="py-16 md:py-20 border-t" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--bg-border)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--brand-accent)' }}>
              API access
            </p>
            <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight" style={{ color: 'var(--text-heading)' }}>
              Authenticate, search, order, retrieve.
            </h2>
            <p className="mt-5 text-lg leading-8" style={{ color: 'var(--text-body)' }}>
              API4ALL uses JSON request and response flows. Reports are ordered asynchronously, so your system can track an order and retrieve the finished report when it is ready.
            </p>
          </div>

          <ol className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {steps.map(({ number, icon: Icon, title, description }) => (
              <li
                key={number}
                className="rounded-xl border p-6"
                style={{ borderColor: 'var(--bg-border)', backgroundColor: 'var(--bg-page)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold" style={{ color: 'var(--brand-accent)' }}>{number}</span>
                  <Icon className="h-5 w-5" style={{ color: 'var(--text-muted)' }} aria-hidden />
                </div>
                <h3 className="mt-6 text-lg font-semibold" style={{ color: 'var(--text-heading)' }}>{title}</h3>
                <p className="mt-3 text-sm leading-7" style={{ color: 'var(--text-body)' }}>{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--brand-accent)' }}>
                Use cases
              </p>
              <h2 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight" style={{ color: 'var(--text-heading)' }}>
                Built for the systems your teams already use.
              </h2>
            </div>
            <div className="lg:col-span-8 grid gap-6 sm:grid-cols-3">
              {useCases.map((useCase) => (
                <article key={useCase.title} className="border-t pt-5" style={{ borderColor: 'var(--bg-border)' }}>
                  <h3 className="text-lg font-semibold" style={{ color: 'var(--text-heading)' }}>{useCase.title}</h3>
                  <p className="mt-3 text-sm leading-7" style={{ color: 'var(--text-body)' }}>{useCase.description}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section style={{ backgroundColor: 'var(--brand-primary)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 md:py-16">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            <div className="max-w-2xl">
              <h2 className="text-3xl md:text-4xl font-semibold tracking-tight" style={{ color: 'var(--text-inverse)' }}>
                Ready to integrate API4ALL?
              </h2>
              <p className="mt-4 text-base leading-7" style={{ color: 'color-mix(in srgb, var(--text-inverse) 76%, transparent)' }}>
                Explore the full API4ALL v3 reference, request sandbox access, or search company data on {brand}.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <ExternalCta href={apiDocsUrl} primary>View API docs</ExternalCta>
              <Link
                to="/company/search"
                className="inline-flex items-center justify-center gap-2 rounded-md px-5 py-3 text-sm font-semibold transition-opacity hover:opacity-90"
                style={{ color: 'var(--text-inverse)', border: '1px solid color-mix(in srgb, var(--text-inverse) 35%, transparent)' }}
              >
                Search company data
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PageLayout>
  );
}
