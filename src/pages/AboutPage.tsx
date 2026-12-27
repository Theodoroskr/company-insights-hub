import React from 'react';
import { Helmet } from 'react-helmet-async';
import PageLayout from '../components/layout/PageLayout';
import infocreditGroupLogo from '../assets/infocredit-group-logo.png.asset.json';
import { useTenant } from '../lib/tenant';
import iso18295Badge from '../assets/about-iso-18295.png.asset.json';
import iso9001Badge from '../assets/about-iso-9001.png.asset.json';
import iso22301Badge from '../assets/about-iso-22301.png.asset.json';
import iso27001Badge from '../assets/about-iso-27001.png.asset.json';
import innovativeSmeBadge from '../assets/about-innovative-sme-cyprus.jpg.asset.json';

const certifications = [
  {
    title: 'ISO 18295-1:2017 — Call Center & Contact Centre Services',
    image: iso18295Badge.url,
    alt: 'EURO CERT — Certified Management System, ISO 18295-1:2017',
    description:
      "Infocredit Group's Call Centre Cyprus continues its streak of success, achieving ISO 18295-1 certification for Customer Relationship Management (CRM). This milestone follows winning Gold for Best Contact Center at the prestigious Cyprus Customer Excellence Awards 2023.",
  },
  {
    title: 'ISO 9001:2015 — Quality Management System',
    image: iso9001Badge.url,
    alt: 'EURO CERT — Certified Management System, ISO 9001:2015',
    description:
      'At the heart of our management operations is our ISO 9001 Quality Management Systems (QMS) commitment. All business processes across the organisation are documented and subject to quality oversight by our internal quality team, staff and external partners and stakeholders.',
  },
  {
    title: 'ISO 22301:2019 — Business Continuity Management System',
    image: iso22301Badge.url,
    alt: 'EURO CERT — Certified Management System, ISO 22301:2019',
    description:
      'The COVID pandemic and other risks in an increasingly global world make a continuity plan essential. Our ISO 22301 certification is a testament to our commitment to keep serving customers even if a major disaster affects key staff, headquarters or other aspects of operations.',
  },
  {
    title: 'ISO/IEC 27001:2022 — Information Security Management System',
    image: iso27001Badge.url,
    alt: 'EURO CERT — Certified Management System, ISO/IEC 27001',
    description:
      'Given our operations in credit information, credit scoring and KYC/due diligence, our own information security standards must be robust enough to safeguard confidential data. We are certified for information security management and strictly follow all measures required to assure information security.',
  },
];

export default function AboutPage() {
  const { tenant } = useTenant();
  const brand = tenant?.brand_name ?? 'Companies House';

  return (
    <PageLayout>
      <Helmet>
        <title>About Infocredit Group | {brand}</title>
        <meta
          name="description"
          content="Since 1972, Infocredit Group has helped organisations understand risk, build trust and unlock growth through data, technology, artificial intelligence and regulatory expertise."
        />
      </Helmet>

      <section style={{ backgroundColor: 'var(--brand-primary)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)] lg:items-end">
            <div>
              <p
                className="text-xs font-semibold uppercase tracking-[0.24em]"
                style={{ color: 'color-mix(in srgb, var(--text-inverse) 72%, transparent)' }}
              >
                Since 1972
              </p>
              <h1
                className="mt-5 max-w-3xl text-4xl md:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.05]"
                style={{ color: 'var(--text-inverse)' }}
              >
                About Infocredit Group.
              </h1>
              <p
                className="mt-5 text-2xl md:text-3xl font-medium tracking-tight"
                style={{ color: 'var(--text-inverse)' }}
              >
                Turning Risk into Decisions.
              </p>
              <p
                className="mt-7 max-w-2xl text-lg leading-8"
                style={{ color: 'color-mix(in srgb, var(--text-inverse) 82%, transparent)' }}
              >
                For more than five decades, Infocredit Group has helped organisations make smarter, safer and faster business decisions.
              </p>
            </div>

            <div
              className="border-t pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12"
              style={{ borderColor: 'color-mix(in srgb, var(--text-inverse) 22%, transparent)' }}
            >
              <p
                className="text-xs font-semibold uppercase tracking-[0.2em]"
                style={{ color: 'color-mix(in srgb, var(--text-inverse) 62%, transparent)' }}
              >
                Today
              </p>
              <p
                className="mt-4 text-2xl md:text-3xl font-semibold tracking-tight"
                style={{ color: 'var(--text-inverse)' }}
              >
                The Risk Intelligence Company
              </p>
              <p
                className="mt-5 text-sm leading-7"
                style={{ color: 'color-mix(in srgb, var(--text-inverse) 72%, transparent)' }}
              >
                Data · Technology · Artificial intelligence · Regulatory expertise
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <img
              src={infocreditGroupLogo.url}
              alt="Infocredit Group"
              className="mb-10 h-auto w-[280px] max-w-full sm:w-[320px]"
            />
            <p
              className="text-xs font-semibold uppercase tracking-[0.2em]"
              style={{ color: 'var(--brand-accent)' }}
            >
              Our purpose
            </p>
            <h2
              className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight leading-tight"
              style={{ color: 'var(--text-heading)' }}
            >
              Complex information.<br />Actionable intelligence.
            </h2>
          </div>
          <div className="lg:col-span-8 max-w-3xl space-y-6 text-lg leading-8" style={{ color: 'var(--text-body)' }}>
            <p>
              Today, we are The Risk Intelligence Company—combining data, technology, artificial intelligence and regulatory expertise to help organisations understand risk, build trust and unlock growth.
            </p>
            <p>
              From financial institutions and multinational corporations to fintechs, governments and professional service firms, organisations rely on Infocredit to transform complex information into actionable intelligence that drives confident decisions.
            </p>
          </div>
        </div>
      </section>

      <section
        className="py-16 md:py-20 border-t"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--bg-border)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p
              className="text-xs font-semibold uppercase tracking-[0.2em]"
              style={{ color: 'var(--brand-accent)' }}
            >
              Certifications &amp; Recognitions
            </p>
            <h2
              className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight"
              style={{ color: 'var(--text-heading)' }}
            >
              Certified standards and innovation recognition.
            </h2>
            <p className="mt-5 text-lg leading-8" style={{ color: 'var(--text-body)' }}>
              Trust is built on independently verified standards and public recognition of our investment in innovation.
            </p>
          </div>

          <div className="mt-10 grid md:grid-cols-2 gap-5">
            {certifications.map((certification) => (
              <article
                key={certification.title}
                className="rounded-2xl border p-6 md:p-7"
                style={{ borderColor: 'var(--bg-border)', backgroundColor: 'var(--bg-page)' }}
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-5">
                  <img
                    src={certification.image}
                    alt={certification.alt}
                    className="h-20 w-36 shrink-0 object-contain object-left"
                    loading="lazy"
                  />
                  <h3 className="text-lg font-semibold leading-7" style={{ color: 'var(--text-heading)' }}>
                    {certification.title}
                  </h3>
                </div>
                <p className="mt-5 text-sm leading-7" style={{ color: 'var(--text-body)' }}>
                  {certification.description}
                </p>
              </article>
            ))}
          </div>

          <article
            className="mt-5 rounded-2xl border p-6 md:p-8 grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center"
            style={{ borderColor: 'var(--bg-border)', backgroundColor: 'var(--bg-page)' }}
          >
            <img
              src={innovativeSmeBadge.url}
              alt="Certificate of an Innovative SME — Deputy Ministry of Research, Innovation and Digital Policy, Republic of Cyprus"
              className="w-full h-auto"
              loading="lazy"
            />
            <div>
              <h3 className="text-xl font-semibold leading-8" style={{ color: 'var(--text-heading)' }}>
                Certificate of an Innovative SME — Republic of Cyprus
              </h3>
              <p className="mt-4 text-sm leading-7" style={{ color: 'var(--text-body)' }}>
                Infocredit Group Ltd is officially certified as an Innovative SME by the Deputy Ministry of Research, Innovation and Digital Policy of the Republic of Cyprus, recognising our continued investment in technology, AI-driven risk intelligence and digital innovation.
              </p>
            </div>
          </article>
        </div>
      </section>
    </PageLayout>
  );
}
