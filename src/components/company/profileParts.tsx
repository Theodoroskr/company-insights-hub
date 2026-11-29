// Shared pieces of the company profile page.
import Api4AllReportPanel from '../report/Api4AllReportPanel';
import { isApi4AllBundle, normalizeApi4AllReport } from '../../lib/api4all/normalize';
import { formatDelivery } from '@/lib/delivery';
import { useReportDates, getAvailability, formatArchiveDate, URGENT_LABEL } from '@/hooks/useReportAvailability';
import React, { useEffect, useState, useCallback } from 'react';
import { priceProduct, formatEur } from '../../lib/pricing';
import { regionalCatalogue } from '../../lib/regionalPricing';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Check, ShoppingCart, Lock, ShieldCheck, Printer, User as UserIcon, Building2, FileCheck } from 'lucide-react';
import PageLayout from '../layout/PageLayout';
import StatusBadge from '../ui/StatusBadge';
import GatedContent from '../ui/GatedContent';
import LoadingSkeleton from '../ui/LoadingSkeleton';
import CountryFlag from '../ui/CountryFlag';
import CoverageTierBadge from '../ui/CoverageTierBadge';
import { ProductIcon } from '../ui/ProductIcon';
import OrderReportModal from '../orders/OrderReportModal';
import SaveCompanyButton from './SaveCompanyButton';
import UKCompanySections from './UKCompanySections';
import UKRiskSummaryPanel from './UKRiskSummaryPanel';
import UKCompanyFactsPanel from './UKCompanyFactsPanel';
import UKComplianceScreeningPanel from './UKComplianceScreeningPanel';
import IntelligenceKpiStrip from './IntelligenceKpiStrip';
import DirectorRelationshipGraph from './DirectorRelationshipGraph';
import CompanyChangeTimeline from './CompanyChangeTimeline';
import { useTenant } from '../../lib/tenant.tsx';
import { isProductVisibleForTenant } from '../../lib/tenantConfig';
import { useCountries } from '../../lib/countries';
import { useCart, SCREENING_ADDON_PRICE_EUR } from '../../contexts/CartContext';
import { supabase } from '@/integrations/supabase/client';
import { companiesHouseUK } from '@/lib/companiesHouseUK/client';
import { resolveCorporatePscs, type RawPscLike } from '@/lib/companiesHouseUK/corporatePsc';
import { legalFormToEntityType } from '@/data/cyprusCertificates';
import { useCertificateCountries, certificatesAvailableFor } from '@/lib/certificateAvailability';
import type { Company, Product, ProductSpeed, DirectorEntry } from '../../types/database';
import PurchaseStatusBanner, { type PurchaseInfo } from '@/components/company/PurchaseStatusBanner';
import { reportAccessUntil } from '@/lib/delivery';

// ── Helpers ──────────────────────────────────────────────────

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Partially mask a name: show first word + first letter of subsequent words */
export function maskName(fullName: string): string {
  const words = fullName.trim().split(/\s+/);
  if (words.length <= 1) {
    // Single word: show first 3 chars + mask rest
    if (fullName.length <= 3) return fullName;
    return fullName.slice(0, 3) + '████';
  }
  // Show first word fully, mask rest (show first letter only)
  return words.map((w, i) => {
    if (i === 0) return w;
    if (w.length <= 1) return w;
    return w[0] + '████';
  }).join(' ');
}


// ── Sub-components ────────────────────────────────────────────

export function Breadcrumb({ companyName }: { companyName: string }) {
  return (
    <nav className="text-sm mb-4 flex items-center gap-1 flex-wrap" style={{ color: 'var(--text-muted)' }}>
      <Link to="/" className="hover:underline" style={{ color: 'var(--text-muted)' }}>Home</Link>
      <span>›</span>
      <Link to="/company/search" className="hover:underline" style={{ color: 'var(--text-muted)' }}>Search</Link>
      <span>›</span>
      <span style={{ color: 'var(--text-body)' }}>{companyName}</span>
    </nav>
  );
}

export function SectionCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-lg border p-5 ${className}`}
      style={{ borderColor: 'var(--bg-border)', backgroundColor: '#fff' }}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-semibold text-base mb-3" style={{ color: 'var(--text-subheading)' }}>
      {children}
    </h2>
  );
}

export function RecordBadge({ count }: { count: string }) {
  return (
    <span
      className="text-xs px-2 py-0.5 rounded-full ml-2"
      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
    >
      {count}
    </span>
  );
}

export function PersonRow({
  name,
  role,
  onClick,
  clickable = false,
}: {
  name: string;
  role: string;
  onClick?: () => void;
  clickable?: boolean;
}) {
  const Wrapper: React.ElementType = clickable ? 'button' : 'div';
  return (
    <Wrapper
      onClick={clickable ? onClick : undefined}
      className={`w-full flex items-center gap-3 py-2 border-b last:border-0 text-left ${
        clickable ? 'hover:bg-[var(--bg-subtle)] rounded-md px-2 -mx-2 transition-colors cursor-pointer group' : ''
      }`}
      style={{ borderColor: 'var(--bg-border)' }}
    >
      <UserIcon className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} aria-hidden />
      <span
        className="text-sm font-medium flex-1"
        style={{ color: clickable ? 'var(--brand-primary)' : 'var(--text-body)' }}
      >
        {name}
        {clickable && (
          <span className="ml-1.5 text-[10px] uppercase tracking-wider opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--text-muted)' }}>
            Find related →
          </span>
        )}
      </span>
      <span
        className="text-xs px-2 py-0.5 rounded-full"
        style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
      >
        {role}
      </span>
    </Wrapper>
  );
}

// ── Product sidebar card ──────────────────────────────────────

export function ProductOrderRow({
  product,
  company,
}: {
  product: Product;
  company: { id: string; icg_code: string; name: string; reg_no: string | null; slug: string | null; country_code: string };
}) {
  const speeds: ProductSpeed[] = Array.isArray(product.available_speeds)
    ? (product.available_speeds as ProductSpeed[])
    : [];
  const currentSpeed = speeds[0];
  const price = priceProduct(product, 0, currentSpeed?.code).net;
  const [modalOpen, setModalOpen] = useState(false);
  const dates = useReportDates(company.icg_code, company.country_code);
  const availability = getAvailability(product, dates);

  const companyForModal = company as unknown as import('../../types/database').Company;

  const handleSample = () => {
    if (product.sample_pdf_url) {
      window.open(product.sample_pdf_url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="py-3 border-b last:border-0" style={{ borderColor: 'var(--bg-border)' }}>
      {/* Name + delivery */}
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium inline-flex items-center gap-2" style={{ color: 'var(--text-heading)' }}>
          <ProductIcon type={product.type} size={15} />
          <span>{product.name}</span>
        </span>
        <span
          className="text-xs shrink-0"
          style={{ color: product.is_instant ? 'var(--status-active)' : 'var(--text-muted)' }}
        >
          {product.is_instant ? 'Instant' : formatDelivery(product.delivery_sla_hours)}
        </span>
      </div>
      {availability && availability.kind !== 'instant' && (
        <div className="mt-1 text-xs" style={{ color: availability.kind === 'archive' ? 'var(--status-active)' : 'var(--text-muted)' }}>
          {availability.kind === 'archive'
            ? `Instant copy available · last investigated ${formatArchiveDate(availability.date)}`
            : `On update · ${URGENT_LABEL}`}
        </div>
      )}

      {/* Price pill + buttons */}
      <div className="mt-2.5 flex items-center gap-2">
        {/* Price pill */}
        <span
          className="text-sm font-semibold text-center"
          style={{
            border: '1px solid var(--bg-border)',
            borderRadius: '999px',
            padding: '2px 10px',
            minWidth: '60px',
            color: 'var(--text-heading)',
            display: 'inline-block',
          }}
        >
          €{price.toFixed(0)}
        </span>

        {/* Sample button (outlined) */}
        {product.sample_pdf_url && (
          <button
            onClick={handleSample}
            className="px-3 py-1.5 rounded text-xs font-medium border transition-all active:scale-95 hover:bg-opacity-5"
            style={{
              borderColor: 'var(--brand-accent)',
              color: 'var(--brand-accent)',
              borderRadius: '6px',
            }}
          >
            Sample
          </button>
        )}

        {/* Order Now button */}
        <button
          className="ml-auto px-3 py-1.5 rounded text-xs font-semibold text-white transition-all active:scale-95"
          style={{ backgroundColor: 'var(--brand-accent)', borderRadius: '6px' }}
          onMouseOver={(e) => (e.currentTarget.style.backgroundColor = 'var(--brand-accent-hover)')}
          onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'var(--brand-accent)')}
          onClick={() => setModalOpen(true)}
        >
          Order Now
        </button>
      </div>

      <OrderReportModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        preselectedProduct={product}
        preselectedCompany={companyForModal}
      />
    </div>
  );
}

// ── Collapsible product section ───────────────────────────────

export function ProductSection({
  title,
  products,
  company,
  defaultVisible = 3,
}: {
  title: string;
  products: Product[];
  company: { id: string; icg_code: string; name: string; reg_no: string | null; slug: string | null; country_code: string };
  defaultVisible?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  if (products.length === 0) return null;

  const visible = expanded ? products : products.slice(0, defaultVisible);
  const hasMore = products.length > defaultVisible;

  return (
    <div>
      <h3 className="text-sm font-semibold mb-1" style={{ color: 'var(--text-subheading)' }}>
        {title}
      </h3>
      <div
        className="overflow-hidden transition-all duration-300"
        style={{ maxHeight: expanded ? `${products.length * 104}px` : `${defaultVisible * 104}px` }}
      >
        {visible.map((product) => (
          <ProductOrderRow key={product.id} product={product} company={company} />
        ))}
      </div>
      {hasMore && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-xs transition-opacity hover:opacity-70 flex items-center gap-1"
          style={{ color: 'var(--brand-accent)' }}
        >
          {expanded ? <>See less ∧</> : <>See more ∨</>}
        </button>
      )}
    </div>
  );
}

// ── Certificate Multi-Select (sidebar) ────────────────────────

export function CertificateMultiSelect({
  products,
  company,
}: {
  products: Product[];
  company: { id: string; icg_code: string; name: string; reg_no: string | null; slug: string | null; country_code: string };
}) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState(false);
  const { addItem } = useCart();
  const navigate = useNavigate();

  const visible = expanded ? products : products.slice(0, 3);
  const hasMore = products.length > 3;

  const toggle = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectAll = () => {
    if (selectedIds.size === products.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(products.map((p) => p.id)));
    }
  };

  const handleAddToCart = () => {
    const certs = products.filter((p) => selectedIds.has(p.id));
    for (const cert of certs) {
      const speeds: ProductSpeed[] = Array.isArray(cert.available_speeds)
        ? (cert.available_speeds as ProductSpeed[])
        : [];
      const speedCode = speeds[0]?.code ?? 'Normal';
      addItem(cert, company, speedCode);
    }
    navigate('/cart');
  };

  const totalPrice = products
    .filter((p) => selectedIds.has(p.id))
    .reduce((s, p) => s + priceProduct(p, 0).net, 0);

  return (
    <div className={products.length > 0 ? 'mt-4 pt-4 border-t' : ''} style={{ borderColor: 'var(--bg-border)' }}>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold" style={{ color: 'var(--text-subheading)' }}>
          Order Certificates
        </h3>
        <button
          onClick={selectAll}
          className="text-[11px] font-medium hover:underline"
          style={{ color: 'var(--brand-accent)' }}
        >
          {selectedIds.size === products.length ? 'Deselect All' : 'Select All'}
        </button>
      </div>

      <div className="space-y-0">
        {visible.map((product) => {
          const isSelected = selectedIds.has(product.id);
          return (
            <label
              key={product.id}
              className="flex items-center gap-2.5 py-2 border-b last:border-0 cursor-pointer transition-colors hover:bg-gray-50 rounded px-1 -mx-1"
              style={{ borderColor: 'var(--bg-border)' }}
              onClick={(e) => { e.preventDefault(); toggle(product.id); }}
            >
              <div
                className="w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all"
                style={{
                  borderColor: isSelected ? 'var(--brand-accent)' : 'var(--bg-border)',
                  backgroundColor: isSelected ? 'var(--brand-accent)' : 'transparent',
                }}
              >
                {isSelected && <Check className="w-3 h-3 text-white" />}
              </div>
              <span className="text-xs font-medium flex-1" style={{ color: 'var(--text-heading)' }}>
                {product.name}
              </span>
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                €{Number(product.base_price).toFixed(0)}{Number(product.service_fee ?? 0) > 0 ? ` + €${Number(product.service_fee).toFixed(0)}` : ''}
              </span>
            </label>
          );
        })}
      </div>

      {hasMore && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-xs transition-opacity hover:opacity-70 flex items-center gap-1"
          style={{ color: 'var(--brand-accent)' }}
        >
          {expanded ? <>See less ∧</> : <>See all {products.length} certificates ∨</>}
        </button>
      )}

      {selectedIds.size > 0 && (
        <div className="mt-3 pt-3 border-t" style={{ borderColor: 'var(--bg-border)' }}>
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {selectedIds.size} certificate{selectedIds.size > 1 ? 's' : ''} selected
            </span>
            <span className="text-sm font-bold" style={{ color: 'var(--text-heading)' }}>
              €{totalPrice.toFixed(0)}
            </span>
          </div>
          <button
            onClick={handleAddToCart}
            className="w-full py-2 rounded text-xs font-semibold text-white transition-all active:scale-95 flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'var(--brand-accent)', borderRadius: '6px' }}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Add to Cart — €{totalPrice.toFixed(0)}
          </button>
        </div>
      )}
    </div>
  );
}


// ── Dossier summary panel ─────────────────────────────────────
export function registryName(cc: string): string {
  const c = cc.toUpperCase();
  if (c === 'GB') return 'Companies House';
  if (c === 'CY') return 'Registrar of Companies';
  return 'National commercial register';
}

export function DossierSummary({ company, countryInfo }: { company: Company; countryInfo?: { name: string; flag_emoji?: string | null; code: string } }) {
  const raw = (company.raw_source_json ?? null) as { incorporated_on?: string; date_of_creation?: string } | null;
  const inc = raw?.incorporated_on ?? raw?.date_of_creation;
  const cc = company.country_code.toUpperCase();
  const cells: Array<[string, React.ReactNode]> = [
    ['Registration No.', company.reg_no ? <span className="font-mono tabular-nums">{company.reg_no}</span> : '—'],
    ['Legal form', company.legal_form || '—'],
    ['Jurisdiction', <span>{countryInfo?.name ?? cc} <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>{cc}</span></span>],
    ['Incorporated', inc ? <span className="font-mono tabular-nums">{formatDate(inc)}</span> : '—'],
  ];
  return (
    <section aria-label="Dossier summary" className="mt-3 rounded-lg border" style={{ borderColor: 'var(--bg-border)', backgroundColor: '#fff' }}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b text-xs" style={{ borderColor: 'var(--bg-border)', backgroundColor: 'var(--bg-subtle)' }}>
        <span className="inline-flex items-center gap-2 font-semibold uppercase tracking-wider" style={{ color: 'var(--text-heading)' }}>
          <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--brand-accent)' }} aria-hidden />
          Official register · {cc}
        </span>
        <span style={{ color: 'var(--text-muted)' }}>Source: {registryName(cc)}{countryInfo ? `, ${countryInfo.name}` : ''}</span>
      </div>
      <dl className="grid grid-cols-2 md:grid-cols-4">
        {cells.map(([label, value], i) => (
          <div key={label} className={`px-4 py-3 ${i > 0 ? 'md:border-l' : ''} ${i % 2 ? 'border-l md:border-l' : ''} ${i > 1 ? 'border-t md:border-t-0' : ''}`} style={{ borderColor: 'var(--bg-border)' }}>
            <dt className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{label}</dt>
            <dd className="mt-1 text-sm font-medium" style={{ color: 'var(--text-heading)' }}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

