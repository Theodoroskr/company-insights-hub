import React, { ReactNode } from 'react';
import { Lock } from 'lucide-react';

interface GatedContentProps {
  isUnlocked: boolean;
  message: string;
  children: ReactNode;
  ctaLabel?: string;
  onCta?: () => void;
}

export default function GatedContent({
  isUnlocked,
  message,
  children,
  ctaLabel,
  onCta,
}: GatedContentProps) {
  if (isUnlocked) {
    return <>{children}</>;
  }

  return (
    <div className="relative rounded-lg" style={{ minHeight: ctaLabel ? '180px' : '120px' }}>
      {/* Locked: the real content is never put on the page, only neutral placeholder lines */}
      <div className="space-y-3 py-2" style={{ filter: 'blur(4px)', pointerEvents: 'none', userSelect: 'none' }} aria-hidden="true">
        {['85%', '70%', '92%', '60%', '78%'].map((width, i) => (
          <div key={i} className="h-3 rounded" style={{ width, backgroundColor: 'var(--bg-border)' }} />
        ))}
      </div>

      {/* Lock overlay */}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-lg"
        style={{ backgroundColor: 'rgba(248, 250, 252, 0.9)' }}
      >
        <Lock className="w-6 h-6" style={{ color: 'var(--text-muted)' }} aria-label="Locked" />
        <p
          className="text-sm font-medium text-center max-w-xs px-4 leading-snug"
          style={{ color: 'var(--text-subheading)' }}
        >
          {message}
        </p>
        {ctaLabel && onCta && (
          <button
            onClick={onCta}
            className="mt-1 px-5 py-2 rounded text-sm font-semibold text-white transition-all active:scale-95"
            style={{
              backgroundColor: 'var(--brand-accent)',
              borderRadius: '6px',
            }}
            onMouseOver={(e) =>
              (e.currentTarget.style.backgroundColor = 'var(--brand-accent-hover)')
            }
            onMouseOut={(e) =>
              (e.currentTarget.style.backgroundColor = 'var(--brand-accent)')
            }
          >
            {ctaLabel}
          </button>
        )}
      </div>
    </div>
  );
}
