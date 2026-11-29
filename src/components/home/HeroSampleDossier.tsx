import React, { useEffect, useState } from 'react';
import { ShieldCheck, FileText, Users } from 'lucide-react';

type Sample = { cc: string; register: string; name: string; regNo: string; form: string; officers: string; screening: string };

const SAMPLES: Sample[] = [
  { cc: 'GB', register: 'Companies House', name: 'NORTHGATE TRADING LIMITED', regNo: '09876543', form: 'Private limited company', officers: '4 officers · 2 PSC', screening: 'Clear' },
  { cc: 'CY', register: 'Registrar of Companies', name: 'AEGEAN MARITIME HOLDINGS LTD', regNo: 'HE312456', form: 'Private company limited by shares', officers: '3 directors · 1 secretary', screening: 'Clear' },
  { cc: 'AE', register: 'National commercial register', name: 'GULF ARC LOGISTICS LLC', regNo: '1048832', form: 'Limited liability company', officers: '2 managers', screening: 'Review' },
];

/** Clearly labelled example of a company dossier — illustrative names only, never real data. */
export default function HeroSampleDossier({ preferCountry }: { preferCountry?: string | null }) {
  const start = Math.max(0, SAMPLES.findIndex((s) => s.cc === preferCountry?.toUpperCase()));
  const [i, setI] = useState(start);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      setVisible(false);
      setTimeout(() => { setI((x) => (x + 1) % SAMPLES.length); setVisible(true); }, 300);
    }, 6000);
    return () => clearInterval(t);
  }, []);

  const s = SAMPLES[i];
  const rows: Array<[string, React.ReactNode]> = [
    ['Reg. No.', <span className="font-mono tabular-nums">{s.regNo}</span>],
    ['Legal form', s.form],
    ['Status', <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--status-active)' }} />Active</span>],
    ['Officers', <span className="inline-flex items-center gap-1.5"><Users className="w-3.5 h-3.5" aria-hidden />{s.officers}</span>],
    ['Screening', <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" style={{ color: s.screening === 'Clear' ? 'var(--status-active)' : 'var(--brand-accent)' }} aria-hidden />{s.screening}</span>],
  ];

  return (
    <div aria-label="Sample dossier" className="hidden lg:block text-left">
      <div className="rounded-lg overflow-hidden" style={{ background: '#fff', border: '1px solid rgba(255,255,255,0.14)', boxShadow: '0 24px 48px -24px rgba(0,0,0,0.6)' }}>
        <div className="flex items-center justify-between px-5 py-2.5 text-[11px] uppercase tracking-wider font-semibold" style={{ background: 'var(--bg-subtle)', borderBottom: '1px solid var(--bg-border)', color: 'var(--text-muted)' }}>
          <span className="inline-flex items-center gap-2" style={{ color: 'var(--text-heading)' }}>
            <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--brand-accent)' }} aria-hidden />
            Official register · {s.cc}
          </span>
          <span className="px-2 py-0.5 rounded" style={{ border: '1px solid var(--bg-border)' }}>Sample</span>
        </div>
        <div className="px-5 pt-4 pb-5 transition-opacity duration-300" style={{ opacity: visible ? 1 : 0 }}>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Source: {s.register}</p>
          <p className="mt-1 text-lg font-bold tracking-tight" style={{ color: 'var(--text-heading)' }}>{s.name}</p>
          <dl className="mt-4 divide-y" style={{ borderColor: 'var(--bg-border)' }}>
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2 text-sm" style={{ borderColor: 'var(--bg-border)' }}>
                <dt style={{ color: 'var(--text-muted)' }}>{k}</dt>
                <dd className="font-medium text-right" style={{ color: 'var(--text-heading)' }}>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium" style={{ background: 'var(--bg-subtle)', color: 'var(--text-heading)' }}>
            <FileText className="w-3.5 h-3.5" style={{ color: 'var(--brand-accent)' }} aria-hidden />
            Report ready · branded PDF
          </div>
        </div>
      </div>
      <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
        {SAMPLES.map((x, n) => (
          <span key={x.cc} className="h-1 rounded-full transition-all" style={{ width: n === i ? 18 : 6, background: n === i ? '#fff' : 'rgba(255,255,255,0.3)' }} />
        ))}
      </div>
    </div>
  );
}
