import React from 'react';
import { Database, Globe, ClipboardList } from 'lucide-react';
import { getCoverageSummary } from '../../lib/coverage';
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
  const coverage = getCoverageSummary(countries);
  if (!coverage.total) return null;
  const items = [
    { icon: Globe, label: 'Listed jurisdictions', value: String(coverage.total) },
    { icon: Database, label: 'Registry coverage', value: String(coverage.registry) },
    { icon: ClipboardList, label: 'By request', value: String(coverage.onRequest) },
  ];

  return (
    <div
      className="w-full" aria-label="Jurisdiction coverage summary"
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
      </div>
    </div>
  );
}
