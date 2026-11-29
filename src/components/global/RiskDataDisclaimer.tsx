import React from 'react';
import { ShieldAlert } from 'lucide-react';

const DEFAULT_TITLE = 'Public data, not legal advice';

const DEFAULT_BODY =
  'Risk indicators and scores are compiled from publicly available lists and independent public indices — FATF, the EU high-risk third-country list, EU / UN / OFAC sanctions programmes, the Basel AML Index and the Transparency International Corruption Perceptions Index. They are provided for general information only, may not reflect the latest position, and do not constitute legal, compliance, financial or investment advice. Anti-money-laundering and sanctions obligations depend on the specific counterparty, its owners and the transaction in question: screen every party against the official lists and take qualified advice before acting.';

/**
 * Institutional notice used wherever public risk indicators are shown or priced.
 * Wording mirrors the report disclaimer: public sources, information only, no advice.
 */
export default function RiskDataDisclaimer({
  title = DEFAULT_TITLE,
  body = DEFAULT_BODY,
  className = '',
}: {
  title?: string;
  body?: string;
  className?: string;
}) {
  return (
    <div
      className={`rounded-lg border p-4 ${className}`}
      style={{ borderColor: 'var(--bg-border)', backgroundColor: 'var(--bg-subtle)' }}
      role="note"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex-shrink-0" style={{ color: 'var(--brand-accent)' }}>
          <ShieldAlert className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold" style={{ color: 'var(--text-heading)' }}>
            {title}
          </p>
          <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--text-body)' }}>
            {body}
          </p>
        </div>
      </div>
    </div>
  );
}
