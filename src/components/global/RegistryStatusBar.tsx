import React, { useMemo } from 'react';
import { Database, ShieldCheck, Landmark } from 'lucide-react';
import type { Country } from '../../types/database';

interface RegistryStatusBarProps {
  countries: Country[];
}

/**
 * RegistryStatusBar — static, factual coverage strip shown under the global hero.
 * Replaces the former simulated "live activity" ticker; every figure is derived
 * from the countries table, nothing is invented.
 */
export default function RegistryStatusBar({ countries }: RegistryStatusBarProps) {
  const covered = useMemo(
    () => countries.filter((c) => c.iso2 && c.coverage_tier !== 'on_request').length,
    [countries]
  );

  const items = [
    { icon: Database, label: 'Registry coverage', value: `${covered} jurisdictions` },
    { icon: Landmark, label: 'Source', value: 'Official company registers' },
    { icon: ShieldCheck, label: 'Screening', value: 'Sanctions · PEP · Adverse media' },
  ];

  return (
    <div
      className="w-full"
      style={{ backgroundColor: 'var(--bg-subtle)', borderTop: '1px solid var(--bg-border)', borderBottom: '1px solid var(--bg-border)' }}
    >
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
          {items.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-2 text-xs">
              <Icon className="w-3.5 h-3.5" style={{ color: 'var(--brand-primary)' }} aria-hidden />
              <span className="uppercase tracking-wider font-semibold" style={{ color: 'var(--text-muted)' }}>{label}</span>
              <span className="font-medium tabular-nums" style={{ color: 'var(--text-heading)' }}>{value}</span>
            </div>
          ))}
        </div>
        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Operated by Infocredit Group Ltd · Reg. <span className="font-mono tabular-nums">HE4404</span>
        </div>
      </div>
    </div>
  );
}
