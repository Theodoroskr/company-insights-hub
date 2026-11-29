import Api4AllReportPanel from '../components/report/Api4AllReportPanel';
import { isApi4AllBundle, normalizeApi4AllReport } from '../lib/api4all/normalize';
import { formatDelivery } from '@/lib/delivery';
import { useReportDates, getAvailability, formatArchiveDate, URGENT_LABEL } from '@/hooks/useReportAvailability';
import React, { useEffect, useState, useCallback } from 'react';
import { priceProduct, formatEur } from '../lib/pricing';
import { regionalCatalogue } from '../lib/regionalPricing';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Check, ShoppingCart, Lock, ShieldCheck, Printer, User as UserIcon, Building2, FileCheck } from 'lucide-react';
import PageLayout from '../components/layout/PageLayout';
import StatusBadge from '../components/ui/StatusBadge';
import GatedContent from '../components/ui/GatedContent';
import LoadingSkeleton from '../components/ui/LoadingSkeleton';
import CountryFlag from '../components/ui/CountryFlag';
import CoverageTierBadge from '../components/ui/CoverageTierBadge';
import { ProductIcon } from '../components/ui/ProductIcon';
import OrderReportModal from '../components/orders/OrderReportModal';
import SaveCompanyButton from '../components/company/SaveCompanyButton';
import UKCompanySections from '../components/company/UKCompanySections';
import UKRiskSummaryPanel from '../components/company/UKRiskSummaryPanel';
import UKCompanyFactsPanel from '../components/company/UKCompanyFactsPanel';
import UKComplianceScreeningPanel from '../components/company/UKComplianceScreeningPanel';
import IntelligenceKpiStrip from '../components/company/IntelligenceKpiStrip';
import DirectorRelationshipGraph from '../components/company/DirectorRelationshipGraph';
import CompanyChangeTimeline from '../components/company/CompanyChangeTimeline';
import { useTenant } from '../lib/tenant.tsx';
import { isProductVisibleForTenant } from '../lib/tenantConfig';
import { useCountries } from '../lib/countries';
import { useCart, SCREENING_ADDON_PRICE_EUR } from '../contexts/CartContext';
import { supabase } from '@/integrations/supabase/client';
import { companiesHouseUK } from '@/lib/companiesHouseUK/client';
import { resolveCorporatePscs, type RawPscLike } from '@/lib/companiesHouseUK/corporatePsc';
import { legalFormToEntityType } from '@/data/cyprusCertificates';
import { useCertificateCountries, certificatesAvailableFor } from '@/lib/certificateAvailability';
import type { Company, Product, ProductSpeed, DirectorEntry } from '../types/database';
import PurchaseStatusBanner, { type PurchaseInfo } from '@/components/company/PurchaseStatusBanner';
import { reportAccessUntil } from '@/lib/delivery';

// ── Helpers ──────────────────────────────────────────────────

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Partially mask a name: show first word + first letter of subsequent words */
function maskName(fullName: string): string {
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

function Breadcrumb({ companyName }: { companyName: string }) {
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

function SectionCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-lg border p-5 ${className}`}
      style={{ borderColor: 'var(--bg-border)', backgroundColor: '#fff' }}
    >
      {children}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-semibold text-base mb-3" style={{ color: 'var(--text-subheading)' }}>
      {children}
    </h2>
  );
}

function RecordBadge({ count }: { count: string }) {
  return (
    <span
      className="text-xs px-2 py-0.5 rounded-full ml-2"
      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
    >
      {count}
    </span>
  );
}

function PersonRow({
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

function ProductOrderRow({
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

  const companyForModal = company as unknown as import('../types/database').Company;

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

function ProductSection({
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

function CertificateMultiSelect({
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
function registryName(cc: string): string {
  const c = cc.toUpperCase();
  if (c === 'GB') return 'Companies House';
  if (c === 'CY') return 'Registrar of Companies';
  return 'National commercial register';
}

function DossierSummary({ company, countryInfo }: { company: Company; countryInfo?: { name: string; flag_emoji?: string | null; code: string } }) {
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

// ── Main page ─────────────────────────────────────────────────

export default function CompanyProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { tenant } = useTenant();
  const certCountries = useCertificateCountries();
  const { countries } = useCountries();

  const [company, setCompany] = useState<Company | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [affiliated, setAffiliated] = useState<Array<Company & { _sharedNames?: string[]; _relationship?: string }>>([]);
  const [personFilter, setPersonFilter] = useState<string | null>(null);
  const affiliatesRef = React.useRef<HTMLDivElement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [kybModalOpen, setKybModalOpen] = useState(false);
  const [kybModalProductOverride, setKybModalProductOverride] = useState<Product | null>(null);
  const [structureModalOpen, setStructureModalOpen] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [reportPsc, setReportPsc] = useState<Array<Record<string, unknown>>>([]);
  const [reportBundle, setReportBundle] = useState<Record<string, unknown> | null>(null);
  const [purchaseInfo, setPurchaseInfo] = useState<PurchaseInfo | null>(null);
  const [unlockedOrderItemId, setUnlockedOrderItemId] = useState<string | null>(null);
  const [hasEnhancedKyb, setHasEnhancedKyb] = useState(false);
  const [screeningPending, setScreeningPending] = useState(false);
  const [profileTab, setProfileTab] = useState<'overview' | 'compliance'>('overview');

  const getCountryInfo = (code: string) => {
    return countries.find((c) => c.code.toUpperCase() === code.toUpperCase());
  };

  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!slug || !tenant) return;

    async function load() {
      setIsLoading(true);

      // Use edge function to get company with stale-while-revalidate
      const { data: efData } = await supabase.functions.invoke('get-company', {
        body: { slug, tenant_id: tenant!.id },
      });

      if (!efData?.company) {
        setNotFound(true);
        setIsLoading(false);
        return;
      }

      const comp = efData.company as Company;
      setCompany(comp);

      // Fetch products
      const productsRes = await supabase
        .from('products')
        .select('*')
        .or(`tenant_id.eq.${tenant!.id},country_scope.eq.global,allowed_countries.cs.{${comp.country_code}}`)
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (productsRes.data) {
        // Scope the catalogue to the company's jurisdiction so e.g. UK-only
        // reports never appear on a Cyprus company profile.
        setProducts(
          regionalCatalogue(
            (productsRes.data as unknown as Product[])
              .map((p) => ({
                ...p,
                available_speeds: Array.isArray(p.available_speeds) ? p.available_speeds : [],
              }))
              .filter((p) => isProductVisibleForTenant(p, comp.country_code)),
            comp.country_code,
          )
        );
      }

      // Find affiliated companies by matching director / officer / PSC names
      const directors: DirectorEntry[] = Array.isArray(comp.directors_json) ? comp.directors_json : [];
      const namePool = new Set<string>();
      for (const d of directors) {
        if (d?.name) namePool.add(d.name.toUpperCase().trim());
      }
      // Also harvest from cached UK CH bundle (officers + psc on raw_source_json)
      const raw = (comp.raw_source_json ?? null) as { officers?: Array<{ name?: string }>; psc?: Array<{ name?: string }> } | null;
      if (Array.isArray(raw?.officers)) {
        for (const o of raw!.officers) if (o?.name) namePool.add(o.name.toUpperCase().trim());
      }
      if (Array.isArray(raw?.psc)) {
        for (const p of raw!.psc) if (p?.name) namePool.add(p.name.toUpperCase().trim());
      }

      const matches: Array<Company & { _sharedNames?: string[]; _relationship?: string }> = [];

      // 1. Corporate parents / beneficial owners declared as PSC at Companies House
      if (comp.country_code === 'GB' && comp.reg_no) {
        try {
          const pscRes = await companiesHouseUK.psc(comp.reg_no);
          const corporates = await resolveCorporatePscs(
            (pscRes.items ?? []) as RawPscLike[],
            tenant!.id,
          );
          const parentIds = corporates.map((c) => c.companyId).filter(Boolean) as string[];
          if (parentIds.length > 0) {
            const { data: parentRows } = await supabase
              .from('companies')
              .select('id, name, slug, reg_no, status, country_code, icg_code, directors_json, raw_source_json, tenant_id, vat_no, legal_form, registered_address, cached_at, meta_title, meta_description')
              .in('id', parentIds);
            for (const row of (parentRows ?? []) as unknown as Company[]) {
              const entry = corporates.find((c) => c.companyId === row.id);
              const control = (entry?.naturesOfControl ?? [])
                .slice(0, 1)
                .map((n) => n.replace(/-/g, ' '))
                .join('');
              matches.push({
                ...row,
                _relationship: control
                  ? `Corporate parent / beneficial owner · ${control}`
                  : 'Corporate parent / beneficial owner',
              });
            }
          }
        } catch {
          // Registry lookup is best-effort; name matching below still applies
        }
      }

      // 2. Companies sharing directors, officers or beneficial owners
      if (namePool.size > 0) {
        // Pull a generous candidate set from the same tenant (cached_at desc)
        const { data: affData } = await supabase
          .from('companies')
          .select('id, name, slug, reg_no, status, country_code, icg_code, directors_json, raw_source_json, tenant_id, vat_no, legal_form, registered_address, cached_at, meta_title, meta_description')
          .eq('tenant_id', tenant!.id)
          .neq('id', comp.id)
          .or('directors_json.not.is.null,raw_source_json.not.is.null')
          .order('cached_at', { ascending: false })
          .limit(300);

        if (affData) {
          for (const c of affData as unknown as Company[]) {
            if (matches.some((m) => m.id === c.id)) continue;
            const theirNames = new Set<string>();
            const theirDirectors: DirectorEntry[] = Array.isArray(c.directors_json) ? c.directors_json : [];
            for (const d of theirDirectors) if (d?.name) theirNames.add(d.name.toUpperCase().trim());
            const theirRaw = (c.raw_source_json ?? null) as { officers?: Array<{ name?: string }>; psc?: Array<{ name?: string }> } | null;
            if (Array.isArray(theirRaw?.officers)) {
              for (const o of theirRaw!.officers) if (o?.name) theirNames.add(o.name.toUpperCase().trim());
            }
            if (Array.isArray(theirRaw?.psc)) {
              for (const p of theirRaw!.psc) if (p?.name) theirNames.add(p.name.toUpperCase().trim());
            }
            const shared: string[] = [];
            for (const n of theirNames) if (namePool.has(n)) shared.push(n);
            if (shared.length > 0) {
              matches.push({ ...c, _sharedNames: shared });
            }
          }
        }
      }

      setAffiliated(matches.slice(0, 25));

      setIsLoading(false);
    }

    load();
  }, [slug, tenant]);

  // Unlock the profile if the signed-in user has any completed report for this company
  useEffect(() => {
    let cancelled = false;

    async function checkUnlock() {
      if (!company?.id) {
        setIsUnlocked(false);
        return;
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        if (!cancelled) { setIsUnlocked(false); setPurchaseInfo(null); }
        return;
      }

      const { data: rawData, error } = await supabase
        .from('order_items')
        .select('id, created_at, fulfillment_status, screening_addon, products:product_id(slug), orders!inner(id, order_ref, user_id, status), generated_reports(api4all_raw_json, generated_at, download_expires_at)')
        .eq('company_id', company.id)
        .eq('orders.user_id', session.user.id)
        .in('fulfillment_status', ['completed', 'fulfilled', 'delivered']);

      if (cancelled) return;
      // Access is time-limited: only items whose report access window is still open count.
      type Row = { id: string; created_at: string; orders?: { id: string; order_ref: string | null } | null; generated_reports?: Array<{ download_expires_at?: string | null }> | null };
      const now = Date.now();
      const withAccess = ((rawData ?? []) as unknown as Row[]).map((r) => ({ r, until: reportAccessUntil(r.created_at, r.generated_reports) }));
      const active = withAccess.filter((x) => x.until && x.until.getTime() > now);
      const latest = [...withAccess].sort((a, b) => (b.r.created_at ?? '').localeCompare(a.r.created_at ?? ''))[0];
      const pick = active.sort((a, b) => (b.r.created_at ?? '').localeCompare(a.r.created_at ?? ''))[0] ?? latest;
      setPurchaseInfo(pick && pick.until ? {
        orderId: pick.r.orders?.id ?? '',
        orderRef: pick.r.orders?.order_ref ?? null,
        purchasedAt: pick.r.created_at,
        accessUntil: pick.until.toISOString(),
        expired: active.length === 0,
      } : null);
      const data = active.map((x) => x.r) as unknown as typeof rawData;
      const SCREEN_ONLY = ['company-aml-screening', 'aml-screening-with-directors'];
      const allRows = (data ?? []) as unknown as Array<{ products?: { slug?: string } | null }>;
      // Standalone screening unlocks only the Compliance tab, not the report data
      const unlocked = !error && allRows.some((r) => !SCREEN_ONLY.includes(r.products?.slug ?? ''));
      const screenOnlyItem = !error ? allRows.find((r) => SCREEN_ONLY.includes(r.products?.slug ?? '')) as { id?: string } | undefined : undefined;
      setIsUnlocked(unlocked);
      if (!unlocked && screenOnlyItem?.id) {
        setHasEnhancedKyb(true);
        setUnlockedOrderItemId(screenOnlyItem.id);
        setReportPsc([]);
        setReportBundle(null);
        return;
      }

      // Pull PSC entries from the most recent generated report bundle
      if (unlocked && data) {
        type Item = {
          id: string;
          screening_addon?: boolean;
          products?: { slug?: string } | null;
          generated_reports?: Array<{ generated_at?: string; api4all_raw_json?: { psc?: unknown[] } }>;
        };
        const items = data as unknown as Item[];

        // Screening is unlocked if the user owns Enhanced UK KYB OR
        // any standard report with the paid screening add-on for this company.
        const enhanced = items.find((i) => i.products?.slug === 'enhanced-uk-kyb-report');
        const withScreeningAddon = items.find((i) => i.screening_addon === true)
          ?? items.find((i) => i.products?.slug === 'aml-screening-with-directors')
          ?? items.find((i) => i.products?.slug === 'company-aml-screening');
        setHasEnhancedKyb(!!enhanced || !!withScreeningAddon);

        // Prefer enhanced, then add-on item, else most recent
        let chosen: Item | null = enhanced ?? withScreeningAddon ?? null;
        let latestReport: { generated_at?: string; api4all_raw_json?: { psc?: unknown[] } } | null = null;

        if (chosen) {
          for (const r of chosen.generated_reports ?? []) {
            if (!latestReport || (r.generated_at ?? '') > (latestReport.generated_at ?? '')) latestReport = r;
          }
        } else {
          for (const item of items) {
            for (const r of item.generated_reports ?? []) {
              if (!latestReport || (r.generated_at ?? '') > (latestReport.generated_at ?? '')) {
                latestReport = r;
                chosen = item;
              }
            }
          }
        }

        setUnlockedOrderItemId(chosen?.id ?? null);
        const psc = (latestReport?.api4all_raw_json?.psc ?? []) as Array<Record<string, unknown>>;
        setReportPsc(psc);
        setReportBundle((latestReport?.api4all_raw_json ?? null) as Record<string, unknown> | null);
      } else {
        setReportPsc([]);
        setReportBundle(null);
        setUnlockedOrderItemId(null);
        setHasEnhancedKyb(false);
      }
    }

    checkUnlock();
    return () => {
      cancelled = true;
    };
  }, [company?.id]);

  // Paid screening (add-on or AML report) whose report is still being prepared
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!company?.id) return;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;
      const { data } = await supabase
        .from('order_items')
        .select('id, screening_addon, products:product_id(slug), orders!inner(user_id, status)')
        .eq('company_id', company.id)
        .eq('orders.user_id', session.user.id)
        .in('orders.status', ['paid', 'processing'])
        .not('fulfillment_status', 'in', '(completed,fulfilled,delivered,failed,cancelled)');
      if (cancelled) return;
      const rows = (data ?? []) as unknown as Array<{ screening_addon?: boolean; products?: { slug?: string } | null }>;
      setScreeningPending(rows.some((r) => r.screening_addon || ['enhanced-uk-kyb-report', 'company-aml-screening', 'aml-screening-with-directors'].includes(r.products?.slug ?? '')));
    })();
    return () => { cancelled = true; };
  }, [company?.id]);

  const handleFreshDataRequest = async () => {
    if (!company || !tenant || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await supabase.functions.invoke('search-companies', {
        body: {
          q: company.name,
          country: company.country_code.toLowerCase(),
          tenant_id: tenant.id,
          fresh: true,
        },
      });
      // Reload the page to show fresh data
      window.location.reload();
    } finally {
      setIsRefreshing(false);
    }
  };

  // ── Not found ──
  if (!isLoading && notFound) {
    return (
      <PageLayout>
        <div className="max-w-2xl mx-auto px-4 py-20 text-center">
          <Building2 className="w-14 h-14 mx-auto mb-6" style={{ color: 'var(--text-muted)' }} aria-hidden />
          <h1 className="text-2xl font-bold mb-3" style={{ color: 'var(--text-heading)' }}>
            Company not found
          </h1>
          <p className="text-sm mb-8" style={{ color: 'var(--text-muted)' }}>
            We couldn't find a company matching that profile URL.
          </p>
          <Link
            to="/company/search"
            className="px-6 py-3 rounded text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--brand-accent)', borderRadius: '6px' }}
          >
            Search Companies →
          </Link>
        </div>
      </PageLayout>
    );
  }

  // ── Loading ──
  if (isLoading || !company) {
    return (
      <PageLayout>
        <div className="max-w-6xl mx-auto px-4 py-8">
          <LoadingSkeleton lines={4} className="max-w-lg mb-8" />
          <div className="flex gap-6">
            <div className="flex-1 space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rounded-lg border p-5" style={{ borderColor: 'var(--bg-border)' }}>
                  <LoadingSkeleton lines={3} />
                </div>
              ))}
            </div>
            <div className="w-80 hidden lg:block">
              <div className="rounded-lg border p-5" style={{ borderColor: 'var(--bg-border)' }}>
                <LoadingSkeleton lines={6} />
              </div>
            </div>
          </div>
        </div>
      </PageLayout>
    );
  }

  const countryInfo = getCountryInfo(company.country_code);
  // When a delivered API4ALL report is owned, map its data into the fields every section reads.
  const a4a = isUnlocked && isApi4AllBundle(reportBundle) ? normalizeApi4AllReport(reportBundle) : null;
  const viewCompany: typeof company = a4a ? {
    ...company,
    registered_address: a4a.registeredAddress ?? company.registered_address,
    legal_form: a4a.legalForm ?? company.legal_form,
    cached_at: a4a.lastUpdated ?? company.cached_at,
    directors_json: a4a.officers.map((o) => ({ name: o.name, role: o.roles.join(' / ') })),
    raw_source_json: {
      ...((company.raw_source_json as Record<string, unknown>) ?? {}),
      incorporated_on: a4a.registrationDate,
      nature_of_business: a4a.activities[0]?.description
        ? a4a.activities[0].description.charAt(0) + a4a.activities[0].description.slice(1).toLowerCase()
        : undefined,
      psc: a4a.shareholders.map((s) => ({ name: s.name, kind: s.isCompany ? 'corporate' : 'individual' })),
    },
  } as typeof company : company;
  const a4aEvents = a4a ? [
    ...a4a.officers.filter((o) => o.appointed).map((o) => ({ date: o.appointed!, title: `${o.name} appointed`, detail: o.roles.join(' / '), kind: 'officer' as const })),
    ...a4a.charges.filter((c) => c.registered).map((c) => ({
      date: c.registered!, title: `${c.kind === 'mortgage' ? 'Mortgage' : 'Charge'} registered`,
      detail: [c.type !== 'Mortgage' ? c.type : c.number, c.amount !== undefined ? `${c.amount.toLocaleString('en-GB')} ${c.currency ?? ''}` : '', c.beneficiary].filter(Boolean).join(' · '),
      kind: 'charge' as const,
    })),
    ...a4a.dates.filter((x) => !/registration|start/i.test(x.label)).map((x) => ({ date: x.date, title: x.label, kind: 'filing' as const })),
  ] : undefined;
  const a4aFilingDates = a4a?.dates.filter((x) => !/registration|start/i.test(x.label)) ?? [];
  const reportProducts = products.filter((p) => p.type !== 'monitoring' && p.type !== 'certificate');
  const certificateProducts = certificatesAvailableFor(company?.country_code, certCountries)
    ? products.filter((p) => p.type === 'certificate')
    : [];
  const companyAmlProduct = products.find((p) => p.slug === 'company-aml-screening');
  const directorsAmlProduct = products.find((p) => p.slug === 'aml-screening-with-directors');
  const kybProduct = products.find((p) => p.type === 'kyb' || p.slug === 'cyprus-kyb-report');
  const enhancedKybProduct = products.find((p) => p.slug === 'enhanced-uk-kyb-report');
  const structureProduct =
    (company.country_code === 'CY' && products.find((p) => p.slug === 'cyprus-structure-report')) ||
    (company.country_code === 'GB' && products.find((p) => p.slug === 'uk-company-report')) ||
    products.find((p) => p.slug === 'global-structure-report') ||
    products.find((p) => p.slug?.includes('structure') || p.name?.toLowerCase().includes('structure')) ||
    undefined;
  const samplePdfUrl = products[0]?.sample_pdf_url ?? null;

  const openStructureModal = () => {
    if (structureProduct ?? reportProducts[0]) setStructureModalOpen(true);
    else document.getElementById('sidebar-products')?.scrollIntoView({ behavior: 'smooth' });
  };

  const focusAffiliatesByPerson = (name: string) => {
    if (!isUnlocked) {
      // Not unlocked → encourage purchase that reveals the data
      openStructureModal();
      return;
    }
    setPersonFilter(name.toUpperCase().trim());
    setTimeout(() => {
      affiliatesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const companySidebarShape = {
    id: company.id,
    icg_code: company.icg_code,
    name: company.name,
    reg_no: company.reg_no,
    slug: company.slug,
    country_code: company.country_code,
  };

  const orgSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: company.name,
    identifier: company.reg_no,
    legalName: company.name,
    address: {
      '@type': 'PostalAddress',
      addressCountry: company.country_code,
    },
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: '/' },
      { '@type': 'ListItem', position: 2, name: 'Search', item: '/search' },
      { '@type': 'ListItem', position: 3, name: company.name },
    ],
  };

  return (
    <PageLayout>
      <Helmet>
        <title>
          {company.name} — Company Profile | {tenant?.brand_name ?? 'Companies House'}
        </title>
        <meta
          name="description"
          content={`View registration details, directors and official reports for ${company.name} (Reg: ${company.reg_no ?? 'N/A'}). ${company.status ?? ''} company. Order reports instantly.`}
        />
        <link
          rel="canonical"
          href={tenant?.domain ? `https://${tenant.domain}/company/${company.slug ?? slug}` : `/company/${company.slug ?? slug}`}
        />
        <meta property="og:title" content={`${company.name} — Company Profile — ${tenant?.brand_name ?? 'Infocredit World'}`} />
        <meta property="og:description" content={`Registration details, directors and official reports for ${company.name}${company.status ? ` (${company.status})` : ''}.`} />
        <script type="application/ld+json">{JSON.stringify(orgSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>
      </Helmet>

      <div className="max-w-6xl mx-auto px-4 py-8">
        <Breadcrumb companyName={company.name} />
        {company.country_code?.toUpperCase() === 'GB' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-2 mb-2">
            <Link to="/uk" className="text-xs font-medium underline" style={{ color: 'var(--brand-accent)' }}>All UK company reports</Link>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-8">
          {/* ── MAIN CONTENT ── */}
          <div className="flex-1 min-w-0 space-y-4">

            {purchaseInfo && (
              <PurchaseStatusBanner
                info={purchaseInfo}
                onReorder={() => (kybProduct ? setKybModalOpen(true) : openStructureModal())}
              />
            )}

            {/* A — Company Header */}
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <h1
                  className="text-3xl font-bold uppercase"
                  style={{ color: 'var(--text-heading)', lineHeight: 1.1 }}
                >
                  {company.name}
                </h1>
                {company.status && <StatusBadge status={company.status} className="text-sm px-3 py-1" />}
                <SaveCompanyButton companyId={company.id} variant="full" stopPropagation={false} />
                {isUnlocked && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="print:hidden inline-flex items-center gap-2 px-3 py-1.5 text-sm font-semibold border rounded-md hover:opacity-90"
                    style={{ borderColor: 'var(--brand-accent)', color: 'var(--brand-accent)' }}
                  >
                    <Printer className="w-4 h-4" />
                    Print dossier
                  </button>
                )}
              </div>

              <DossierSummary company={viewCompany} countryInfo={countryInfo} />

              <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
                Last registry refresh:{' '}
                <span className="font-mono tabular-nums">{formatDate(company.cached_at)}</span>{' '}
                <button
                  className="ml-1 hover:underline disabled:opacity-50"
                  style={{ color: 'var(--brand-accent)' }}
                  onClick={handleFreshDataRequest}
                  disabled={isRefreshing}
                >
                  {isRefreshing ? 'Refreshing…' : 'Request fresh data →'}
                </button>
              </p>
            </div>

            {/* INTEL-1 — Dense KPI strip (6 tiles) */}
            <IntelligenceKpiStrip
              company={viewCompany}
              country={countryInfo}
              isUnlocked={isUnlocked}
            />

            {/* Profile tabs */}
            <div className="flex items-end gap-2 mb-4 border-b" style={{ borderColor: 'var(--bg-border)' }} role="tablist">
              <button
                role="tab"
                aria-selected={profileTab === 'overview'}
                onClick={() => setProfileTab('overview')}
                className="px-4 py-2 text-sm font-medium -mb-px border-b-2"
                style={{
                  borderColor: profileTab === 'overview' ? 'var(--brand-accent)' : 'transparent',
                  color: profileTab === 'overview' ? 'var(--brand-accent)' : 'var(--text-muted)',
                }}
              >
                Overview
              </button>
              <button
                role="tab"
                aria-selected={profileTab === 'compliance'}
                onClick={() => setProfileTab('compliance')}
                className="compliance-tab-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-semibold -mb-px"
                style={{ color: 'var(--text-main)' }}
              >
                {isUnlocked && unlockedOrderItemId
                  ? <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--brand-accent)' }} />
                  : <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--brand-accent)' }} />}
                Compliance &amp; AML
              </button>
            </div>

            {profileTab === 'overview' ? (
            <>
            {/* INTEL-2 — Director relationship graph */}
            <DirectorRelationshipGraph
              company={viewCompany}
              isUnlocked={isUnlocked}
              onUnlockClick={() => (kybProduct ? setKybModalOpen(true) : openStructureModal())}
            />

            {/* INTEL-3 — Change & activity timeline */}
            <CompanyChangeTimeline
              company={viewCompany}
              extraEvents={a4aEvents}
              isUnlocked={isUnlocked}
              onUnlockClick={() => (kybProduct ? setKybModalOpen(true) : openStructureModal())}
            />

            {/* B0 — UK Risk Summary (unlocked only) */}
            {isUnlocked && company.country_code === 'GB' && reportBundle && (
              <UKRiskSummaryPanel bundle={reportBundle} />
            )}

            {/* B0b — UK Company Facts (unlocked only) */}
            {isUnlocked && company.country_code === 'GB' && reportBundle && (
              <UKCompanyFactsPanel bundle={reportBundle} />
            )}
            {/* Delivered API4ALL structure report (Cyprus / global) */}
            {a4a && reportBundle && (
              <Api4AllReportPanel bundle={reportBundle} />
            )}


            {/* B — Compliance screening status */}
            <SectionCard>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div>
                  <p className="text-sm font-semibold mb-2" style={{ color: 'var(--text-subheading)' }}>
                    Screening status
                  </p>
                  <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold" style={{ backgroundColor: hasEnhancedKyb ? 'var(--status-active-bg)' : 'var(--bg-subtle)', color: hasEnhancedKyb ? 'var(--status-active)' : 'var(--text-muted)' }}>
                    {hasEnhancedKyb ? 'Screening available' : 'Not screened'}
                  </span>
                </div>
                <div className="flex-1 sm:border-l sm:pl-4 mt-3 sm:mt-0" style={{ borderColor: 'var(--bg-border)' }}>
<p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                    Check this company against sanctions, PEP and regulatory enforcement lists. Results are timestamped and saved to your account.
                  </p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {hasEnhancedKyb && (
                      <button
                        className="text-sm hover:underline font-semibold"
                        style={{ color: 'var(--brand-accent)' }}
                        onClick={() => setProfileTab('compliance')}
                      >
                        View screening results →
                      </button>
                    )}
                    {!hasEnhancedKyb && <>
                    {[companyAmlProduct, directorsAmlProduct].filter(Boolean).map((p) => (
                      <button
                        key={p!.id}
                        className="text-sm px-3 py-1.5 rounded-md border font-semibold hover:opacity-90"
                        style={{ borderColor: 'var(--brand-accent)', color: 'var(--brand-accent)' }}
                        onClick={() => { setKybModalProductOverride(p!); setKybModalOpen(true); }}
                      >
                        {p!.slug === 'company-aml-screening' ? 'Company only' : 'Company + directors'} · {formatEur(priceProduct(p!, 0).net, 0)} →
                      </button>
                    ))}
                    {!companyAmlProduct && !directorsAmlProduct && (
                      <button
                        className="text-sm hover:underline font-semibold"
                        style={{ color: 'var(--brand-accent)' }}
                        onClick={() => kybProduct ? setKybModalOpen(true) : document.getElementById('sidebar-products')?.scrollIntoView({ behavior: 'smooth' })}
                      >
                        Order Compliance &amp; AML Report →
                      </button>
                    )}
                    </>}
                  </div>
                </div>
              </div>

            </SectionCard>

            {/* C — Registered Address */}
            {!a4a && (<>
            <SectionCard>
              <SectionTitle>Registered Address</SectionTitle>
              <GatedContent
                isUnlocked={isUnlocked}
                message="Included in all paid reports"
              >
                <p className="text-sm" style={{ color: 'var(--text-body)' }}>
                  {company.registered_address ?? '—'}
                </p>
              </GatedContent>
            </SectionCard>

            {/* D — Directors & Secretaries */}
            <SectionCard>
              {(() => {
                const directors: DirectorEntry[] = Array.isArray(company.directors_json) ? company.directors_json : [];
                const directorEntries = directors.filter(d => d.role?.toLowerCase() !== 'secretary');
                const secretaryEntries = directors.filter(d => d.role?.toLowerCase() === 'secretary');
                const totalCount = directors.length || '2+';

                return (
                  <>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="font-semibold text-base" style={{ color: 'var(--text-subheading)' }}>
                        Directors & Secretaries
                        <RecordBadge count={`${totalCount} records`} />
                      </h2>
                    </div>

                    {/* Show partially masked names */}
                    {directors.length > 0 ? (
                      <>
                        {directorEntries.map((d, i) => (
                          <PersonRow
                            key={`dir-${i}`}
                            name={isUnlocked ? d.name : maskName(d.name)}
                            role="Director"
                            clickable={isUnlocked && !!d.name}
                            onClick={() => focusAffiliatesByPerson(d.name)}
                          />
                        ))}
                        {secretaryEntries.map((d, i) => (
                          <PersonRow
                            key={`sec-${i}`}
                            name={isUnlocked ? d.name : maskName(d.name)}
                            role="Secretary"
                            clickable={isUnlocked && !!d.name}
                            onClick={() => focusAffiliatesByPerson(d.name)}
                          />
                        ))}
                      </>
                    ) : (
                      <>
                        <PersonRow name="D████ N████" role="Director" />
                        <PersonRow name="S████ N████" role="Secretary" />
                      </>
                    )}

                    {!isUnlocked && (
                      <p className="text-sm italic mt-3" style={{ color: 'var(--text-muted)' }}>
                        Partial names shown. Full names, addresses and appointment dates
                        included in Structure Report.
                      </p>
                    )}

                    {/* Gated history */}
                    <div className="mt-3">
                      <GatedContent
                        isUnlocked={isUnlocked}
                        message="Order Structure Report to view full appointment details and addresses"
                        ctaLabel="Order Structure Report"
                        onCta={openStructureModal}
                      >
                        <div className="space-y-2 mt-2">
                          {[
                            'PREVIOUS DIRECTOR · Director · Resigned 2021',
                            'NOMINEE DIRECTOR · Director · Appointed 2019',
                            'FORMER SECRETARY · Secretary · Resigned 2020',
                          ].map((row, i) => (
                            <div
                              key={i}
                              className="text-sm py-2 border-b last:border-0"
                              style={{ color: 'var(--text-body)', borderColor: 'var(--bg-border)' }}
                            >
                              {row}
                            </div>
                          ))}
                        </div>
                      </GatedContent>
                    </div>
                  </>
                );
              })()}
            </SectionCard>
            </>)}

            {/* E — Shareholders (teaser only; real ownership shown via PSC for UK) */}
            {!isUnlocked && (
              <SectionCard>
                <div className="flex items-center mb-3">
                  <h2 className="font-semibold text-base" style={{ color: 'var(--text-subheading)' }}>
                    Shareholders
                    <RecordBadge count="1+ records" />
                  </h2>
                </div>
                <GatedContent
                  isUnlocked={false}
                  message="Order Structure Report to view full shareholder details, share percentages and addresses"
                  ctaLabel="Order Structure Report"
                  onCta={openStructureModal}
                >
                  <div className="space-y-2">
                    {[
                      '████████ HOLDINGS LTD · 100% shares · 1,000 shares',
                      'INDIVIDUAL SHAREHOLDER · Address: ████████████',
                    ].map((row, i) => (
                      <div
                        key={i}
                        className="text-sm py-2 border-b last:border-0"
                        style={{ color: 'var(--text-body)', borderColor: 'var(--bg-border)' }}
                      >
                        {row}
                      </div>
                    ))}
                  </div>
                </GatedContent>
              </SectionCard>
            )}

            {/* E (unlocked) — Real Shareholders/PSC from generated report bundle */}
            {isUnlocked && reportPsc.length > 0 && (
              <SectionCard>
                <div className="flex items-center mb-3">
                  <h2 className="font-semibold text-base" style={{ color: 'var(--text-subheading)' }}>
                    Shareholders &amp; Beneficial Owners
                    <RecordBadge count={`${reportPsc.length} record${reportPsc.length === 1 ? '' : 's'}`} />
                  </h2>
                </div>
                <div className="space-y-3">
                  {reportPsc.map((p, i) => {
                    const name = (p.name as string) ?? '—';
                    const kind = ((p.kind as string) ?? '').replace(/-/g, ' ');
                    const natures = (p.natures_of_control as string[] | undefined) ?? [];
                    const ceasedOn = p.ceased_on as string | undefined;
                    const notifiedOn = p.notified_on as string | undefined;
                    const addr = p.address as Record<string, string> | undefined;
                    const addressLine = addr
                      ? [addr.premises, addr.address_line_1, addr.locality, addr.postal_code, addr.country]
                          .filter(Boolean)
                          .join(', ')
                      : '';
                    const nationality = (p.nationality as string) ?? '';
                    const isCeased = !!ceasedOn;
                    return (
                      <div
                        key={i}
                        className="text-sm py-2 border-b last:border-0"
                        style={{ borderColor: 'var(--bg-border)', opacity: isCeased ? 0.6 : 1 }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          {name && name !== '—' ? (
                            <button
                              type="button"
                              onClick={() => focusAffiliatesByPerson(name)}
                              className="font-medium text-left hover:underline transition-colors group inline-flex items-center gap-1.5"
                              style={{ color: 'var(--brand-primary)' }}
                              title="Find related companies for this beneficial owner"
                            >
                              {name}
                              <span className="text-[10px] uppercase tracking-wider opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--text-muted)' }}>
                                Find related →
                              </span>
                            </button>
                          ) : (
                            <span className="font-medium" style={{ color: 'var(--text-body)' }}>{name}</span>
                          )}
                          {kind && (
                            <span
                              className="text-xs px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                            >
                              {kind}
                            </span>
                          )}
                        </div>
                        {natures.length > 0 && (
                          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                            {natures.map((n) => n.replace(/-/g, ' ')).join(' · ')}
                          </p>
                        )}
                        {addressLine && (
                          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            Address: {addressLine}
                          </p>
                        )}
                        {nationality && (
                          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            Nationality: {nationality}
                          </p>
                        )}
                        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          {isCeased ? `Ceased ${formatDate(ceasedOn)}` : `Notified ${formatDate(notifiedOn)}`}
                        </p>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
                  Source: Companies House UK · From your purchased report
                </p>
              </SectionCard>
            )}

            {/* F — Filings & Documents */}
            {company.country_code?.toUpperCase() === 'GB' && company.reg_no ? (
              <UKCompanySections
                companyNumber={company.reg_no}
                isUnlocked={isUnlocked}
                onOrderReport={openStructureModal}
              />
            ) : a4a ? (
              a4aFilingDates.length > 0 ? (
                <SectionCard>
                  <SectionTitle>Filings &amp; Documents</SectionTitle>
                  <div className="divide-y" style={{ borderColor: 'var(--bg-border)' }}>
                    {a4aFilingDates.map((filing, i) => (
                      <div key={`${filing.label}-${filing.date}-${i}`} className="flex items-center justify-between gap-4 py-2 text-sm">
                        <span style={{ color: 'var(--text-body)' }}>{filing.label}</span>
                        <span className="shrink-0" style={{ color: 'var(--text-muted)' }}>{formatDate(filing.date)}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs mt-3" style={{ color: 'var(--text-muted)' }}>
                    From your purchased report
                  </p>
                </SectionCard>
              ) : null
            ) : !isUnlocked ? (
              <SectionCard>
                <SectionTitle>Filings & Documents</SectionTitle>
                <p className="text-sm mb-3" style={{ color: 'var(--text-body)' }}>
                  This company has filed documents with the registry.
                  <br />
                  <span style={{ color: 'var(--text-muted)' }}>
                    Last filing: information available in full report
                  </span>
                </p>
                <GatedContent
                  isUnlocked={isUnlocked}
                  message="Order Structure Report to view all filings"
                  ctaLabel="Order Structure Report"
                  onCta={openStructureModal}
                >
                  <table className="w-full text-sm">
                    <tbody>
                      {[
                        ['Annual Return', '2024', '████████'],
                        ['Director Change', '2023', '████████'],
                        ['Address Change', '2022', '████████'],
                      ].map(([type, year, ref], i) => (
                        <tr
                          key={i}
                          className="border-b last:border-0"
                          style={{ borderColor: 'var(--bg-border)' }}
                        >
                          <td className="py-2 pr-4" style={{ color: 'var(--text-body)' }}>{type}</td>
                          <td className="py-2 pr-4" style={{ color: 'var(--text-muted)' }}>{year}</td>
                          <td className="py-2" style={{ color: 'var(--text-muted)' }}>{ref}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </GatedContent>
              </SectionCard>
            ) : null}

            {/* G — Affiliated Companies */}
            <SectionCard>
              <div ref={affiliatesRef} />
              <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                <SectionTitle>Potentially Affiliated Companies</SectionTitle>
                {personFilter && (
                  <button
                    type="button"
                    onClick={() => setPersonFilter(null)}
                    className="text-xs px-2.5 py-1 rounded-full border hover:opacity-80 transition-opacity"
                    style={{
                      borderColor: 'var(--brand-primary)',
                      backgroundColor: 'var(--brand-primary-bg)',
                      color: 'var(--brand-primary)',
                    }}
                  >
                    Filtered by: {personFilter} · clear ✕
                  </button>
                )}
              </div>
              <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>
                {personFilter
                  ? `Other companies linked to ${personFilter} as a director, officer or beneficial owner.`
                  : `Companies sharing directors, officers or beneficial owners with ${company.name}`}
              </p>

              {(() => {
                const filtered = personFilter
                  ? affiliated.filter((a) => (a._sharedNames ?? []).includes(personFilter))
                  : affiliated;

                if (filtered.length === 0) {
                  return (
                    <p className="text-sm italic" style={{ color: 'var(--text-muted)' }}>
                      {personFilter
                        ? `No other companies in our index are currently linked to ${personFilter}. Order the AML & Compliance report to run a deeper officer cross-check.`
                        : 'No affiliated companies found yet. More connections appear as companies are searched.'}
                    </p>
                  );
                }

                return (
                  <div className="space-y-2">
                    {filtered.map((aff) => {
                      const sharedNames = aff._sharedNames ?? [];
                      const display = isUnlocked
                        ? sharedNames
                        : sharedNames.map((n) => maskName(n));
                      return (
                        <div
                          key={aff.id}
                          className="flex items-center justify-between p-3 rounded border"
                          style={{ borderColor: 'var(--bg-border)' }}
                        >
                          <div>
                            <Link
                              to={`/company/${aff.slug ?? aff.id}`}
                              className="text-sm font-medium hover:underline"
                              style={{ color: 'var(--brand-accent)' }}
                            >
                              {aff.name}
                            </Link>
                            {aff.reg_no && (
                              <span className="ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                                {aff.reg_no}
                              </span>
                            )}
                            <p className="text-xs italic mt-0.5" style={{ color: 'var(--text-muted)' }}>
                              {aff._relationship
                                ? aff._relationship
                                : `via ${display.length > 0 ? display.join(', ') : 'shared person'}`}
                            </p>
                          </div>
                          {aff.status && <StatusBadge status={aff.status} />}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              <div className="flex flex-col gap-2 mt-4">
                <Link
                  to={`/company/search?q=${encodeURIComponent(company.name.split(/\s+/)[0])}${company.country_code ? `&country=${company.country_code.toLowerCase()}` : ''}`}
                  className="inline-block text-sm hover:underline"
                  style={{ color: 'var(--brand-accent)' }}
                >
                  Search other companies in the {company.name.split(/\s+/)[0]} group →
                </Link>
                {Array.isArray(company.directors_json) && company.directors_json.length > 0 && (
                  <Link
                    to={`/company/search?q=${encodeURIComponent(company.directors_json[0].name)}`}
                    className="inline-block text-sm hover:underline"
                    style={{ color: 'var(--brand-accent)' }}
                  >
                    Search companies linked to {company.directors_json[0].name} →
                  </Link>
                )}
              </div>
            </SectionCard>

            </>
            ) : (
              screeningPending && !hasEnhancedKyb ? (
                <SectionCard>
                  <div className="text-center py-8">
                    <p className="text-3xl mb-3">⏳</p>
                    <h3 className="text-lg font-semibold mb-2" style={{ color: 'var(--text-heading)' }}>
                      AML &amp; Compliance screening purchased
                    </h3>
                    <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
                      Your screening runs automatically as soon as the report is ready. Results will appear here.
                    </p>
                  </div>
                </SectionCard>
              ) : isUnlocked && unlockedOrderItemId ? (
                <UKComplianceScreeningPanel
                  orderItemId={unlockedOrderItemId}
                  isEnhanced={hasEnhancedKyb}
                  onUpgrade={() => {
                    setKybModalProductOverride(directorsAmlProduct ?? companyAmlProduct ?? enhancedKybProduct ?? null);
                    setKybModalOpen(true);
                  }}
                  upgradeLabel={directorsAmlProduct
                    ? `Add company + directors screening — ${formatEur(priceProduct(directorsAmlProduct, 0).net, 0)}`
                    : companyAmlProduct
                      ? `Add company screening — ${formatEur(priceProduct(companyAmlProduct, 0).net, 0)}`
                      : 'Add AML & Compliance screening'}
                />
              ) : (
                <SectionCard>
                  <div className="text-center py-8">
                    <Lock className="w-8 h-8 mx-auto mb-3" style={{ color: 'var(--text-muted)' }} aria-hidden />
                    <h3 className="font-semibold text-lg mb-2" style={{ color: 'var(--text-heading)' }}>
                      Compliance & AML screening
                    </h3>
                    <p className="text-sm max-w-md mx-auto mb-5" style={{ color: 'var(--text-muted)' }}>
                      Sanctions, PEP and adverse media checks on this company, its officers and owners.
                      Add AML &amp; Compliance screening (+€{SCREENING_ADDON_PRICE_EUR}) to any report at checkout,
                      or unlock it with the AML &amp; Compliance report.
                    </p>
                    <button
                      className="btn-primary px-5 py-2.5 rounded-md text-sm font-semibold"
                      style={{ background: 'var(--brand-accent)', color: 'var(--text-on-accent, #fff)' }}
                      onClick={() => {
                        const amlProduct = directorsAmlProduct ?? companyAmlProduct ?? (company.country_code === 'GB' ? enhancedKybProduct : undefined);
                        if (amlProduct) {
                          setKybModalProductOverride(amlProduct);
                          setKybModalOpen(true);
                        } else if (kybProduct) {
                          setKybModalOpen(true);
                        } else {
                          openStructureModal();
                        }
                      }}
                    >
                      See report options
                    </button>
                  </div>
                </SectionCard>
              )
            )}

              {(kybProduct || kybModalProductOverride) && (
                <OrderReportModal
                  isOpen={kybModalOpen}
                  onClose={() => { setKybModalOpen(false); setKybModalProductOverride(null); }}
                  preselectedProduct={(kybModalProductOverride ?? kybProduct)!}
                  preselectedCompany={company as unknown as import('../types/database').Company}
                />
              )}
            {/* H — Disclaimer */}
            <div
              className="mt-8 pt-6 text-xs italic"
              style={{
                borderTop: '1px solid var(--bg-border)',
                color: 'var(--text-muted)',
              }}
            >
              <p>{tenant?.footer_disclaimer}</p>
              <p className="mt-1">
                Source: Official company registry data. Last verified: {formatDate(company.cached_at)}.
              </p>
            </div>
          </div>

          {/* ── SIDEBAR ── */}
          <aside id="sidebar-products" className="w-full lg:w-80 shrink-0">
            <div className="lg:sticky lg:top-24 space-y-4">

              {/* Hero CTA — Most popular report */}
              {(() => {
                const heroProduct = structureProduct ?? reportProducts[0];
                if (!heroProduct) return null;
                const speeds: ProductSpeed[] = Array.isArray(heroProduct.available_speeds)
                  ? (heroProduct.available_speeds as ProductSpeed[])
                  : [];
                const price = priceProduct(heroProduct, 0, speeds[0]?.code).net;
                const companyForModal = company as unknown as import('../types/database').Company;

                return (
                  <div
                    className="rounded-lg p-5 relative overflow-hidden"
                    style={{
                      background: 'linear-gradient(135deg, var(--brand-primary), var(--brand-primary-dark, #0f2847))',
                      borderRadius: '10px',
                      boxShadow: '0 4px 24px rgba(0,0,0,0.12)',
                    }}
                  >
                    {/* Popular badge */}
                    <span
                      className="inline-block text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full mb-3"
                      style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: '#fff' }}
                    >
                      Most Popular
                    </span>

                    <h3 className="text-lg font-bold text-white leading-tight">
                      {heroProduct.name}
                    </h3>
                    <p className="text-sm mt-1 leading-relaxed" style={{ color: 'rgba(255,255,255,0.8)' }}>
                      for {company.name}
                    </p>

                    {/* Key features */}
                    <ul className="mt-3 space-y-1.5">
                      {(heroProduct.what_is_included ?? []).slice(0, 4).map((item, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs" style={{ color: 'rgba(255,255,255,0.9)' }}>
                          <span className="mt-0.5">✓</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Price */}
                    <div className="mt-4 flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-white">€{price.toFixed(0)}</span>
                      <span className="text-xs" style={{ color: 'rgba(255,255,255,0.7)' }}>
                        + VAT · {heroProduct.is_instant ? 'Instant delivery' : `Delivered in ${formatDelivery(heroProduct.delivery_sla_hours)}`}
                      </span>
                    </div>

                    {/* CTA button */}
                    <button
                      className="mt-4 w-full py-2.5 rounded-lg text-sm font-bold transition-all active:scale-[0.97]"
                      style={{
                        backgroundColor: 'var(--brand-accent)',
                        color: '#fff',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                      }}
                      onMouseOver={(e) => (e.currentTarget.style.backgroundColor = 'var(--brand-accent-hover)')}
                      onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'var(--brand-accent)')}
                      onClick={() => setStructureModalOpen(true)}
                    >
                      Order Now →
                    </button>

                    {/* View Example link */}
                    {heroProduct.sample_pdf_url && (
                      <a
                        href={heroProduct.sample_pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-1.5 mt-2.5 text-xs font-medium hover:underline"
                        style={{ color: 'rgba(255,255,255,0.85)' }}
                      >
                        View Example Report
                      </a>
                    )}

                    <OrderReportModal
                      isOpen={structureModalOpen}
                      onClose={() => setStructureModalOpen(false)}
                      preselectedProduct={heroProduct}
                      preselectedCompany={companyForModal}
                    />
                  </div>
                );
              })()}

              {/* Card 1 — All Reports + Certificates */}
              {(reportProducts.length > 0 || certificateProducts.length > 0) && (
                <div
                  className="rounded-lg border p-5"
                  style={{
                    borderColor: 'var(--bg-border)',
                    backgroundColor: 'var(--bg-subtle)',
                    borderRadius: '8px',
                  }}
                >
                  <h2 className="font-semibold text-base mb-0.5" style={{ color: 'var(--text-heading)' }}>
                    All Reports & Certificates
                  </h2>
                  <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
                    for {company.name}
                  </p>

                  {/* Order Reports section */}
                  {reportProducts.length > 0 && (
                    <ProductSection
                      title="Order Reports"
                      products={reportProducts}
                      company={companySidebarShape}
                    />
                  )}

                  {/* Certificates section — multi-select */}
                  {certificateProducts.length > 0 && (
                    <CertificateMultiSelect
                      products={certificateProducts}
                      company={companySidebarShape}
                    />
                  )}
                </div>
              )}

              {/* Card — Order Official Certificates (linked to /certificates) */}
              {(() => {
                if (!certificatesAvailableFor(company.country_code, certCountries) || company.country_code?.toUpperCase() !== 'CY') return null;
                const entityType = legalFormToEntityType(company.legal_form, company.reg_no);
                if (!entityType) return null;
                const params = new URLSearchParams({
                  entity: entityType,
                  companyName: company.name,
                  ...(company.reg_no ? { regNo: company.reg_no } : {}),
                });
                return (
                  <Link
                    to={`/certificates?${params.toString()}`}
                    className="block rounded-lg border-2 p-5 transition-all hover:shadow-md"
                    style={{
                      borderColor: 'var(--brand-accent)',
                      backgroundColor: 'rgba(59,130,246,0.04)',
                      borderRadius: '8px',
                    }}
                  >
                    <FileCheck className="w-6 h-6 mb-2" style={{ color: 'var(--brand-primary)' }} aria-hidden />
                    <h2 className="font-semibold" style={{ color: 'var(--text-heading)' }}>
                      Order Official Certificates
                    </h2>
                    <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                      Good Standing, Incorporation, Directors, Shareholders & more — delivered next working day
                    </p>
                    <span
                      className="inline-flex items-center gap-1 mt-3 text-sm font-semibold"
                      style={{ color: 'var(--brand-accent)' }}
                    >
                      Browse all certificates →
                    </span>
                  </Link>
                );
              })()}

              {/* Card 3 — Dicover internationally */}
              <div
                className="rounded-lg p-4"
                style={{ backgroundColor: 'var(--bg-subtle)', borderRadius: '8px' }}
              >
                <p className="text-sm" style={{ color: 'var(--text-body)' }}>
                  Looking for similar companies internationally?
                </p>
                <a
                  href={`https://www.infocreditworld.com/#${encodeURIComponent(company.name)}/blank&c`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-3 px-4 py-2 rounded text-sm font-medium text-white transition-all active:scale-95"
                  style={{ backgroundColor: 'var(--brand-accent)' }}
                >
                  Dicover ↗
                </a>
              </div>

              {/* Card 4 — Sample Report */}
              {samplePdfUrl && (
                <div
                  className="rounded-lg border p-4 text-center"
                  style={{ borderColor: 'var(--bg-border)', backgroundColor: '#fff', borderRadius: '8px' }}
                >
                  <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                    Not sure what's included?
                  </p>
                  <a
                    href={samplePdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium hover:underline mt-1 inline-block"
                    style={{ color: 'var(--brand-accent)' }}
                  >
                    Download sample report
                  </a>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </PageLayout>
  );
}
