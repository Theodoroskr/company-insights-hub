import { useQuery } from '@tanstack/react-query';
import { mergeSearchResults, isRegistrationQuery } from '@/lib/searchResults';
import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Search, ExternalLink, FileText, Award, Landmark, ChevronRight } from 'lucide-react';
import PageLayout from '../components/layout/PageLayout';
import SaveCompanyButton from '../components/company/SaveCompanyButton';
import StatusBadge from '../components/ui/StatusBadge';
import LoadingSkeleton from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import InvestigationRequest from '../components/search/InvestigationRequest';
import GreeceSearchHint from '../components/search/GreeceSearchHint';
import { useTenant } from '../lib/tenant.tsx';
import { useCountries } from '../lib/countries';
import { supabase } from '@/integrations/supabase/client';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { MAX_SEARCH_COUNTRIES, resolveSearchCountries, toggleSearchCountry } from '@/lib/searchCountries';
import type { Company } from '../types/database';
import { useCertificateCountries, certificatesAvailableFor } from '@/lib/certificateAvailability';
import {
  legalFormToEntityType,
  getPrimaryCertificatesForEntity,
  entityTypeLabels,
  CERT_PRICE,
  type EntityType,
} from '@/data/cyprusCertificates';

const LEGAL_TYPE_OPTIONS = [
  'Business Name',
  'Limited Company',
  'Partnership',
  'Old Partnership',
  'Overseas Company',
];

export default function SearchResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const certCountries = useCertificateCountries();
  const { tenant } = useTenant();
  const { countries } = useCountries();

  const q = searchParams.get('q') ?? '';
  const countryParam = searchParams.get('country') ?? '';

  const [results, setResults] = useState<Company[]>([]);
  const [filtered, setFiltered] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [dataSource, setDataSource] = useState<'api4all' | 'cache' | null>(null);
  const [firstCachedAt, setFirstCachedAt] = useState<string | null>(null);

  // Sidebar state
  const [sidebarQuery, setSidebarQuery] = useState(q);
  const [legalTypeFilter, setLegalTypeFilter] = useState<string>('all');
  const [countrySearch, setCountrySearch] = useState('');
  const [multipleCountries, setMultipleCountries] = useState(false);
  const [countryPrompt, setCountryPrompt] = useState(false);
  const [countryView, setCountryView] = useState<string>('all');
  const searchGeneration = useRef(0);
  const isGlobal = tenant?.slug === 'icw';
  const selectedCountries = resolveSearchCountries(countryParam, isGlobal ? null : tenant?.country_code);
  const countryKey = selectedCountries.join(',');
  const sortedCountries = [...countries].sort((a, b) => a.name.localeCompare(b.name));
  const selectableCountries = sortedCountries.filter((c) => /^[a-z]{2}$/i.test(c.code));

  // Keep sidebarQuery in sync with URL param
  useEffect(() => {
    setSidebarQuery(q);
  }, [q]);

  const getCountryName = (code: string) => {
    const c = countries.find((x) => x.code.toUpperCase() === code.toUpperCase());
    return c ? `${c.flag_emoji ?? ''} ${c.name}` : code;
  };

  const [registryStatus, setRegistryStatus] = useState<Record<string, 'loading' | 'done' | 'error'>>({});

  useEffect(() => {
    const generation = ++searchGeneration.current;
    setResults([]);
    setDataSource(null);
    setFirstCachedAt(null);
    setLegalTypeFilter('all');
    setRegistryStatus({});
    if (!tenant || q.trim().length < 2 || !countryKey) {
      setIsLoading(false);
      return;
    }
    const codes = countryKey.split(',');
    setIsLoading(true);
    setRegistryStatus(Object.fromEntries(codes.map((cc) => [cc, 'loading'])));
    let anyLive = false;
    Promise.all(codes.map(async (cc) => {
      try {
        const { data, error } = await supabase.functions.invoke('search-companies', {
          body: { q, country: cc, tenant_id: tenant.id },
        });
        if (generation !== searchGeneration.current) return;
        const companies: Company[] = (data?.results ?? []).filter((company: Company) => company.country_code?.toLowerCase() === cc);
        if (data?.source === 'api4all') anyLive = true;
        setResults(previous => mergeSearchResults(previous, companies, q));
        if (error || data?.error || data?.warning) {
          setRegistryStatus(previous => ({ ...previous, [cc]: 'error' }));
          return;
        }
        setFirstCachedAt((previous) => previous ?? companies[0]?.cached_at ?? null);
        setRegistryStatus((previous) => ({ ...previous, [cc]: 'done' }));
      } catch {
        if (generation === searchGeneration.current) setRegistryStatus((previous) => ({ ...previous, [cc]: 'error' }));
      }
    })).finally(() => {
      if (generation !== searchGeneration.current) return;
      setDataSource(anyLive ? 'api4all' : 'cache');
      setIsLoading(false);
    });
    return () => { searchGeneration.current++; };
  }, [q, countryKey, tenant?.id]);

  useEffect(() => {
    if (selectedCountries.length > 1) setMultipleCountries(true);
  }, [countryKey]);

  const updateCountries = (codes: string[]) => {
    const params = new URLSearchParams(searchParams);
    if (codes.length) params.set('country', codes.join(','));
    else params.delete('country');
    setSearchParams(params);
    setCountryPrompt(false);
  };

  // Apply filters
  useEffect(() => {
    let f = [...results];
    if (legalTypeFilter !== 'all') {
      f = f.filter((c) => c.legal_form === legalTypeFilter);
    }
    if (countryView !== 'all') f = f.filter((c) => c.country_code?.toLowerCase() === countryView);
    setFiltered(f);
  }, [results, legalTypeFilter, countryView]);

  useEffect(() => {
    if (countryView !== 'all' && !selectedCountries.includes(countryView)) setCountryView('all');
  }, [countryKey]);

  const handleSidebarSearch = () => {
    const val = sidebarQuery.trim();
    if (isGlobal && selectedCountries.length === 0) {
      setCountryPrompt(true);
      return;
    }
    if (val) {
      const params: Record<string, string> = { q: val };
      if (countryKey) params.country = countryKey;
      setSearchParams(params);
    }
  };

  const handleReset = () => {
    setSidebarQuery('');
    setLegalTypeFilter('all');
    setCountrySearch('');
    setMultipleCountries(false);
    setCountryPrompt(false);
    setSearchParams({});
  };

  const savedSuggestions = useQuery({
    queryKey: ['saved-international-matches', q, countryKey],
    enabled: isGlobal && q.trim().length >= 2 && selectedCountries.length > 0 && !isRegistrationQuery(q),
    queryFn: async () => {
      const { data, error } = await supabase.from('companies')
        .select('id,name,slug,country_code,reg_no,status')
        .ilike('name', q.trim().replace(/[\\%_]/g, '\\$&'))
        .not('country_code', 'in', `(${selectedCountries.map(c => c.toUpperCase()).join(',')})`)
        .order('country_code').order('id').limit(4);
      if (error) throw error;
      return data ?? [];
    },
  });

  const retryFailed = async () => {
    const generation = searchGeneration.current;
    const codes = selectedCountries.filter(code => registryStatus[code] === 'error');
    setRegistryStatus(previous => ({ ...previous, ...Object.fromEntries(codes.map(code => [code, 'loading' as const])) }));
    await Promise.all(codes.map(async cc => {
      try {
        const { data, error } = await supabase.functions.invoke('search-companies', { body: { q, country: cc, tenant_id: tenant.id } });
        if (generation !== searchGeneration.current) return;
        const rows = (data?.results ?? []).filter((company: Company) => company.country_code?.toLowerCase() === cc);
        setResults(previous => mergeSearchResults(previous, rows, q));
        setRegistryStatus(previous => ({ ...previous, [cc]: error || data?.error || data?.warning ? 'error' : 'done' }));
      } catch {
        if (generation === searchGeneration.current) setRegistryStatus(previous => ({ ...previous, [cc]: 'error' }));
      }
    }));
  };

  const failedCountries = selectedCountries.filter((code) => registryStatus[code] === 'error');

  return (
    <PageLayout>
      <Helmet>
        <title>
          {q ? `Search results for "${q}"` : 'Search Companies'} —{' '}
          {tenant?.brand_name ?? 'Companies House'}
        </title>
        <meta
          name="description"
          content={`Found ${filtered.length} companies matching '${q}'. Search company registry data instantly.`}
        />
        <meta name="robots" content="noindex" />
      </Helmet>

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* ── LEFT SIDEBAR ── */}
          <aside className="w-full lg:w-[280px] shrink-0">
            <div
              className="rounded-lg border p-4 sticky top-24"
              style={{ borderColor: 'var(--bg-border)', backgroundColor: '#fff' }}
            >
              {/* Section: Search Company */}
              <h2 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-subheading)' }}>
                Search Company
              </h2>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={sidebarQuery}
                  onChange={(e) => setSidebarQuery(e.target.value)}
                  placeholder="Enter a Company name"
                  className="flex-1 min-w-0 border rounded-md px-3 py-2 text-sm outline-none focus:border-brand-accent transition-colors"
                  style={{ borderColor: 'var(--bg-border)', color: 'var(--text-body)' }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSidebarSearch();
                  }}
                />
                <Button variant="ghost"
                  onClick={handleSidebarSearch}
                  className="w-9 h-9 rounded-md flex items-center justify-center shrink-0 transition-opacity hover:opacity-80 active:scale-95"
                  style={{ backgroundColor: 'var(--text-heading)' }}
                  aria-label="Search"
                >
                  <Search className="w-4 h-4 text-white" />
                </Button>
              </div>

              <div className="mt-5">
                <GreeceSearchHint countries={selectedCountries} />
                {isGlobal ? (
                  <>
                    <Label htmlFor="search-country" className="text-sm font-medium">Country</Label>
                    {!multipleCountries && selectedCountries.length <= 1 && (
                      <select
                        id="search-country"
                        aria-label="Search country"
                        value={selectedCountries[0] ?? ''}
                        onChange={(event) => updateCountries(event.target.value ? [event.target.value] : [])}
                        className="mt-2 w-full rounded-md border border-input bg-background p-2 text-sm text-foreground"
                      >
                        <option value="">Select country</option>
                        {selectableCountries.map((country) => (
                          <option key={country.code} value={country.code.toLowerCase()}>{country.flag_emoji} {country.name}</option>
                        ))}
                      </select>
                    )}
                    <div className="mt-3 flex items-center gap-2">
                      <Checkbox id="multi-country" checked={multipleCountries} onCheckedChange={(checked) => {
                        setMultipleCountries(checked === true);
                        if (checked !== true && selectedCountries.length > 1) updateCountries(selectedCountries.slice(0, 1));
                      }} />
                      <Label htmlFor="multi-country" className="text-sm cursor-pointer">Search multiple countries</Label>
                    </div>
                    {multipleCountries && (
                      <div className="mt-3">
                        <p className="mb-2 text-xs text-muted-foreground" aria-live="polite">{selectedCountries.length}/{MAX_SEARCH_COUNTRIES} selected</p>
                        {selectedCountries.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-1.5">
                            {selectedCountries.map((code) => (
                              <span key={code} className="inline-flex max-w-full items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-xs text-foreground">
                                <span className="truncate">{getCountryName(code)}</span>
                                <button type="button" aria-label={`Remove ${code.toUpperCase()}`} onClick={() => updateCountries(selectedCountries.filter((c) => c !== code))} className="text-muted-foreground hover:text-foreground">×</button>
                              </span>
                            ))}
                          </div>
                        )}
                        <input aria-label="Filter countries" placeholder="Search countries…" value={countrySearch} onChange={(event) => setCountrySearch(event.target.value)} className="mb-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" />
                        <div className="max-h-60 overflow-y-auto space-y-2">
                          {selectableCountries.filter((country) => country.name.toLowerCase().includes(countrySearch.toLowerCase())).map((country) => {
                            const code = country.code.toLowerCase();
                            const checked = selectedCountries.includes(code);
                            return (
                              <div key={code} className="flex items-center gap-2">
                                <Checkbox id={`country-${code}`} checked={checked} disabled={!checked && selectedCountries.length >= MAX_SEARCH_COUNTRIES} onCheckedChange={() => updateCountries(toggleSearchCountry(selectedCountries, code))} />
                                <Label htmlFor={`country-${code}`} className="text-sm font-normal cursor-pointer">{country.flag_emoji} {country.name}</Label>
                              </div>
                            );
                          })}
                        </div>
                        {selectedCountries.length === MAX_SEARCH_COUNTRIES && <p className="mt-2 text-xs text-muted-foreground" role="status">Maximum 5 countries. Remove one to choose another.</p>}
                      </div>
                    )}
                    {(countryPrompt || selectedCountries.length === 0) && <p role="status" className="mt-2 text-sm text-muted-foreground">Please select a country.</p>}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">{getCountryName(tenant?.country_code ?? '')}</p>
                )}
              </div>

              {/* Section: Filters */}
              <div className="mt-6">
                <p className="text-sm font-medium mb-3" style={{ color: 'var(--text-subheading)' }}>
                  Filters
                </p>

                <RadioGroup
                  value={legalTypeFilter}
                  onValueChange={setLegalTypeFilter}
                  className="gap-2"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="all" id="lt-all" />
                    <Label htmlFor="lt-all" className="text-sm cursor-pointer font-normal" style={{ color: 'var(--text-body)' }}>
                      All types
                    </Label>
                  </div>
                  {LEGAL_TYPE_OPTIONS.map((type) => (
                    <div key={type} className="flex items-center gap-2">
                      <RadioGroupItem value={type} id={`lt-${type}`} />
                      <Label
                        htmlFor={`lt-${type}`}
                        className="text-sm cursor-pointer font-normal"
                        style={{ color: 'var(--text-body)' }}
                      >
                        {type}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>

              {/* International CTA */}
              <div
                className="mt-6 rounded-lg p-4"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <p className="text-sm" style={{ color: 'var(--text-body)' }}>
                  Looking for similar companies internationally?
                </p>
                <a
                  href={`https://www.infocreditworld.com/#${encodeURIComponent(q)}/blank&c`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-3 px-4 py-2 rounded text-sm font-medium text-white transition-all active:scale-95"
                  style={{ backgroundColor: 'var(--brand-accent)' }}
                >
                  Dicover <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {/* Reset */}
              <Button variant="ghost"
                onClick={handleReset}
                className="block w-full text-center text-sm mt-6 transition-opacity hover:opacity-70"
                style={{ color: 'var(--brand-accent)' }}
              >
                RESET
              </Button>
            </div>
          </aside>

          {/* ── RIGHT: Results ── */}
          <main className="flex-1 min-w-0">
            {/* Header */}
            <div className="mb-5">
              <h2 className="text-xl font-semibold mb-1" style={{ color: 'var(--text-heading)' }}>
                {selectedCountries.length === 1 ? `Results in ${getCountryName(selectedCountries[0])}` : 'Company search results'}
              </h2>
              {!isLoading && dataSource && (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {dataSource === 'api4all'
                    ? 'Live registry search'
                    : `Saved registry data · ${firstCachedAt ? new Date(firstCachedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : ''}`}
                </p>
              )}
              {Object.keys(registryStatus).length > 0 && (
                <div className="mt-2">
                  <p className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
                    {isLoading ? 'Searching' : 'Searched'} {selectedCountries.length} {selectedCountries.length === 1 ? 'country' : 'countries'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCountries.length > 1 && (
                      <button type="button" onClick={() => setCountryView('all')} aria-pressed={countryView === 'all'} className={`text-xs px-2 py-0.5 rounded-full border ${countryView === 'all' ? 'border-primary text-primary' : 'border-border text-foreground'}`}>
                        All · {results.length}
                      </button>
                    )}
                    {selectedCountries.map((cc) => {
                      const st = registryStatus[cc];
                      const count = results.filter((c) => c.country_code?.toUpperCase() === cc.toUpperCase()).length;
                      return (
                        <button
                          type="button"
                          key={cc}
                          disabled={selectedCountries.length < 2}
                          aria-pressed={countryView === cc}
                          onClick={() => setCountryView(countryView === cc ? 'all' : cc)}
                          className={`text-xs px-2 py-0.5 rounded-full border ${countryView === cc ? 'border-primary text-primary' : 'border-border text-foreground'}`}
                          style={{ opacity: st === 'loading' ? 0.6 : 1 }}
                        >
                          {getCountryName(cc)}{' '}
                          {st === 'loading' ? '…' : st === 'error' ? '· unavailable' : `· ${count}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {failedCountries.length > 0 && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-muted p-3 text-sm text-foreground">
              <span>Search temporarily unavailable for {failedCountries.map(getCountryName).join(', ')}. Any saved results remain below.</span>
              <Button variant="outline" size="sm" onClick={retryFailed}>Retry unavailable countries</Button>
            </div>}

            {/* Loading skeletons */}
            {isLoading && results.length === 0 && (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-lg border p-4"
                    style={{ borderColor: 'var(--bg-border)' }}
                  >
                    <LoadingSkeleton lines={2} />
                  </div>
                ))}
              </div>
            )}

            {/* Empty state */}
            {!isLoading && filtered.length === 0 && (
              selectedCountries.length === 0
                ? <p className="text-sm text-muted-foreground">Please select a country.</p>
                : failedCountries.length > 0
                  ? <p className="text-sm text-muted-foreground">We could not complete this lookup. Please retry above.</p>
                  : q.length >= 2 && results.length === 0
                    ? <div className="space-y-6">{selectedCountries.map((code) => <div key={code}><p className="mb-3 text-sm text-muted-foreground">No matches found in {getCountryName(code)}.</p><InvestigationRequest query={q} country={code} /></div>)}</div>
                    : <EmptyState message="No Companies yet" />
            )}

            {/* Results list — dense registry table */}
            {filtered.length > 0 && (
              <div className="rounded-lg border overflow-hidden" style={{ borderColor: 'var(--bg-border)', backgroundColor: '#fff' }}>
                <div
                  className="hidden xl:grid grid-cols-[minmax(0,1fr)_140px_120px_90px_190px] gap-4 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider border-b"
                  style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--bg-border)' }}
                >
                  <span>Company</span><span>Jurisdiction</span><span>Reg. No.</span><span>Status</span><span className="text-right">Actions</span>
                </div>
                <ul>
                  {filtered.map((company) => {
                    // Cyprus registrar certificates only apply to Cyprus companies
                    const entityType = company.country_code?.toUpperCase() === 'CY' && certificatesAvailableFor(company.country_code, certCountries)
                      ? legalFormToEntityType(company.legal_form, company.reg_no)
                      : null;
                    const profileUrl = `/company/${company.slug ?? company.id}`;
                    const code = company.country_code?.toUpperCase();
                    return (
                      <li
                        key={company.id}
                        data-testid="search-result-row"
                        className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_120px_100px_80px_160px] gap-x-4 gap-y-1.5 px-4 py-3 border-b last:border-b-0 items-center cursor-pointer transition-colors hover:bg-[var(--bg-subtle)]"
                        style={{ borderColor: 'var(--bg-border)' }}
                        onClick={() => navigate(profileUrl)}
                      >
                        <div className="min-w-0">
                          <Link
                            to={profileUrl}
                            onClick={(e) => e.stopPropagation()}
                            className="block text-sm font-semibold truncate hover:underline"
                            style={{ color: 'var(--text-heading)' }}
                          >
                            {company.name}
                          </Link>
                          {company.name_latin && (
                            <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{company.name_latin}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span
                              className="inline-flex items-center gap-1 whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border"
                              style={{ borderColor: 'var(--bg-border)', color: 'var(--text-muted)' }}
                              title="Data sourced from the official company register"
                            >
                              <Landmark className="w-3 h-3" aria-hidden />
                              Official register · {code}
                            </span>
                            {company.registered_address && <span className="text-xs text-muted-foreground">{company.registered_address}</span>}
                            {company.legal_form && (
                              <span className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{company.legal_form}</span>
                            )}
                            {entityType && (
                              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>· Certificates available</span>
                            )}
                          </div>
                        </div>
                        <div className="text-xs md:text-sm" style={{ color: 'var(--text-body)' }}>
                          {getCountryName(company.country_code)}
                        </div>
                        <div className="text-xs md:text-sm font-mono tabular-nums" style={{ color: 'var(--text-heading)' }}>
                          {company.reg_no ?? '—'}
                        </div>
                        <div>{company.status ? <StatusBadge status={company.status} /> : <span className="text-xs" style={{ color: 'var(--text-muted)' }}>—</span>}</div>
                        <div className="flex items-center gap-1.5 md:justify-end">
                          <SaveCompanyButton companyId={company.id} variant="icon" />
                          {entityType && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                const params = new URLSearchParams({
                                  entity: entityType,
                                  companyName: company.name,
                                  ...(company.reg_no ? { regNo: company.reg_no } : {}),
                                });
                                navigate(`/certificates?${params.toString()}`);
                              }}
                            >
                              Certificates
                            </Button>
                          )}
                          <Button
                            size="sm"
                            className="h-8 text-xs"
                            onClick={(e) => { e.stopPropagation(); navigate(profileUrl); }}
                          >
                            View company <ChevronRight className="w-3.5 h-3.5" aria-hidden />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {isGlobal && selectedCountries.length > 0 && !isRegistrationQuery(q) && (savedSuggestions.isError || (savedSuggestions.data?.length ?? 0) > 0) && <section aria-label="Also found in other countries" className="mt-6 border-t border-border pt-5">
              <h2 className="text-base font-semibold text-foreground">Also found in other countries</h2>
              <p className="mt-1 mb-3 text-xs text-muted-foreground">Exact-name matches from saved company records. No additional live searches have been run.</p>
              {savedSuggestions.isError ? <Button variant="outline" size="sm" onClick={() => savedSuggestions.refetch()}>Retry saved matches</Button> : <ul className="divide-y divide-border">
                {savedSuggestions.data?.slice(0, 3).map(company => <li key={company.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div><Link className="text-sm font-semibold text-foreground hover:underline" to={`/company/${company.slug ?? company.id}`}>{company.name}</Link><p className="mt-1 text-xs text-muted-foreground">{getCountryName(company.country_code)} · {company.reg_no ?? 'Registration number unavailable'}</p></div>
                  <Link to={`/company/${company.slug ?? company.id}`} className="text-xs font-medium text-primary hover:underline">View company</Link>
                </li>)}
              </ul>}
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setMultipleCountries(true)}>Search other countries</Button>
            </section>}
            {isGlobal && isRegistrationQuery(q) && selectedCountries.length === 1 && <Button variant="outline" size="sm" className="mt-5" onClick={() => setMultipleCountries(true)}>Search other countries</Button>}

            {isLoading && results.length > 0 && (
              <div className="mt-4">
                <LoadingSkeleton lines={2} />
              </div>
            )}
          </main>
        </div>
      </div>
    </PageLayout>
  );
}
