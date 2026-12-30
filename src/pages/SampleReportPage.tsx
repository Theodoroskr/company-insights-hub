import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, FileText, Info } from 'lucide-react';
import PageLayout from '../components/layout/PageLayout';

const directors = [
  ['Alex Morgan', 'Director', '15 March 2018'],
  ['Jordan Ellis', 'Director', '1 September 2021'],
  ['Taylor Reed', 'Company secretary', '15 March 2018'],
];
const owners = [
  ['Asterbridge Holdings Ltd (fictional)', 'Corporate shareholder', '70%'],
  ['Alex Morgan (fictional)', 'Individual shareholder', '30%'],
];
const financials = [
  ['Revenue', '€4,800,000', '€4,200,000'],
  ['Operating profit', '€420,000', '€350,000'],
  ['Net profit', '€310,000', '€255,000'],
  ['Total assets', '€3,100,000', '€2,850,000'],
  ['Total liabilities', '€1,200,000', '€1,150,000'],
  ['Shareholders’ equity', '€1,900,000', '€1,700,000'],
];

function ReportSection({ title, number, children }: { title: string; number: string; children: React.ReactNode }) {
  return <section className="overflow-hidden rounded-lg border" style={{ borderColor: 'var(--bg-border)', background: 'var(--bg-page)' }}>
    <h2 className="flex items-center gap-3 px-5 py-4 text-base font-semibold" style={{ background: 'var(--brand-dark)', color: 'var(--text-inverse)' }}>
      <span className="text-xs font-normal">{number}</span>{title}
    </h2>
    <div className="p-5 sm:p-6">{children}</div>
  </section>;
}

function ReportTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return <div className="overflow-x-auto">
    <table className="w-full text-left text-sm">
      <thead style={{ background: 'var(--bg-subtle)', color: 'var(--text-subheading)' }}><tr>{headers.map(h => <th key={h} scope="col" className="px-3 py-3 font-semibold">{h}</th>)}</tr></thead>
      <tbody>{rows.map((row, i) => <tr key={row[0]} style={{ background: i % 2 ? 'var(--bg-subtle)' : 'var(--bg-page)' }}>
        {row.map((cell, j) => j === 0 ? <th key={j} scope="row" className="px-3 py-3 font-medium align-top">{cell}</th> : <td key={j} className="px-3 py-3 align-top">{cell}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

export default function SampleReportPage() {
  return <PageLayout>
    <header style={{ background: 'var(--brand-dark)', color: 'var(--text-inverse)' }}>
      <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="mb-5 inline-flex items-center gap-2 rounded border px-3 py-1.5 text-xs font-semibold tracking-wide" style={{ borderColor: 'var(--text-inverse)' }}><FileText size={15} />SAMPLE — FICTIONAL DATA</div>
        <h1 className="text-3xl font-bold sm:text-4xl" style={{ color: 'var(--text-inverse)' }}>Sample company report</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed">Explore how company information can be presented in a report. All names, registration details and figures below are invented for illustration.</p>
      </div>
    </header>
    <div className="mx-auto max-w-5xl space-y-6 px-5 py-8 sm:px-8 sm:py-12" style={{ color: 'var(--text-body)' }}>
      <div className="flex items-start gap-3 rounded-lg border p-4 text-sm leading-relaxed" style={{ borderColor: 'var(--bg-border)', background: 'var(--bg-subtle)' }}>
        <Info className="mt-0.5 shrink-0" size={18} style={{ color: 'var(--brand-primary)' }} />
        <p>This is not an official registry document or a real credit assessment. Actual report content, financial information and availability vary by country and product. This combined example does not represent the inclusions of every report or certificate.</p>
      </div>
      <div className="flex items-start gap-4 py-2">
        <Building2 size={32} className="shrink-0" style={{ color: 'var(--brand-primary)' }} />
        <div><h2 className="text-2xl font-bold" style={{ color: 'var(--text-heading)' }}>Asterbridge Trading Ltd (fictional)</h2><p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>Illustrative company intelligence · Reference SAMPLE-001 · Example date: 30 December 2026</p></div>
      </div>
      <ReportSection number="01" title="Company identity">
        <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{[
          ['Registration number', 'SAMPLE-CY-001 (not a real registration)'],
          ['Jurisdiction', 'Cyprus (illustrative)'], ['Legal form', 'Private company limited by shares'],
          ['Company status', 'Active (fictional)'], ['Incorporation date', '15 March 2018'],
          ['Registered office', '10 Example Avenue, Sample City, Cyprus (fictional address)'],
          ['Principal activity', 'Wholesale distribution of commercial equipment'], ['Share capital', '€100,000 (illustrative)'],
        ].map(([label, value]) => <div key={label}><dt className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>{label}</dt><dd className="mt-1 text-sm font-medium">{value}</dd></div>)}</dl>
      </ReportSection>
      <ReportSection number="02" title="Directors and officers"><ReportTable headers={['Name (fictional)', 'Role', 'Appointed']} rows={directors} /></ReportSection>
      <ReportSection number="03" title="Ownership structure"><ReportTable headers={['Shareholder', 'Type', 'Holding']} rows={owners} /><p className="mt-4 text-xs" style={{ color: 'var(--text-muted)' }}>The example ownership totals 100%. No real individuals or companies are represented.</p></ReportSection>
      <ReportSection number="04" title="Financial overview"><p className="mb-4 text-sm">Illustrative annual figures in EUR. These are not filed accounts or verified financial statements.</p><ReportTable headers={['Financial measure', '2025 (example)', '2024 (example)']} rows={financials} /></ReportSection>
      <ReportSection number="05" title="Illustrative risk summary">
        <dl className="grid gap-5 sm:grid-cols-3">{[['Example risk band', 'Moderate'], ['Example credit limit', '€50,000'], ['Example payment terms', '30 days']].map(([label, value]) => <div key={label} className="rounded-lg p-4" style={{ background: 'var(--bg-subtle)' }}><dt className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>{label}</dt><dd className="mt-2 text-lg font-semibold" style={{ color: 'var(--text-heading)' }}>{value}</dd></div>)}</dl>
        <p className="mt-5 text-sm leading-relaxed">In this invented scenario, revenue and profitability have increased, while equity remains positive. An analyst might review payment history, current liabilities and recent registry changes before making a lending or trading decision.</p>
        <p className="mt-3 text-xs font-medium">Illustration only: no scoring model, registry verification or sanctions screening has been performed. This is not a credit recommendation.</p>
      </ReportSection>
      <div className="rounded-lg border p-6 sm:flex sm:items-center sm:justify-between sm:gap-6" style={{ borderColor: 'var(--bg-border)', background: 'var(--bg-subtle)' }}>
        <div><h2 className="text-lg font-semibold" style={{ color: 'var(--text-heading)' }}>Find the right report for your company</h2><p className="mt-2 text-sm">Review the available products and their specific inclusions before ordering.</p></div>
        <Link to="/pricing" className="mt-5 inline-flex shrink-0 items-center gap-2 rounded-md px-5 py-3 text-sm font-semibold sm:mt-0" style={{ background: 'var(--brand-accent)', color: 'var(--text-inverse)' }}>Explore reports <ArrowRight size={16} /></Link>
      </div>
    </div>
  </PageLayout>;
}
