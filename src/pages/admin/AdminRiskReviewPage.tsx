import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { AlertTriangle, CheckCircle2, ExternalLink, Search as SearchIcon } from 'lucide-react';
import AdminLayout from '../../components/layout/AdminLayout';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useMyAccess } from '@/lib/permissions';
import { COUNTRY_RISK, SOURCES, applyRiskOverride, type RiskOverrideRow } from '@/lib/countryRisk';

const db = supabase as any;
const SOURCE_NAMES: Record<string, string> = { fatf: SOURCES.fatf.short, eu: SOURCES.eu.short, sanctions: SOURCES.sanctions.short, basel: SOURCES.basel.short, cpi: SOURCES.cpi.short };
const fmt = (d?: string | null) => (d ? format(new Date(d), 'd MMM yyyy HH:mm') : '—');

function Card({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-xl border mb-6">
      <div className="px-5 py-4 border-b">
        <h2 className="font-semibold text-foreground">{title}</h2>
        <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Investigations() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-investigations'],
    queryFn: async () => {
      const { data, error } = await db.from('order_items')
        .select('id, order_id, fulfillment_status, created_at, sla_deadline, companies!inner(name, reg_no, country_code, icg_code), products(name), orders(order_ref, status, guest_email)')
        .like('companies.icg_code', 'INV:%')
        .neq('fulfillment_status', 'completed')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as any[];
    },
  });
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error) return <p className="text-sm text-red-600">Could not load investigation requests.</p>;
  if (!data?.length) return <p className="text-sm text-muted-foreground">No open investigation requests.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-muted-foreground border-b">
          <th className="py-2 pr-3">Requested</th><th className="pr-3">Company</th><th className="pr-3">Country</th><th className="pr-3">Product</th><th className="pr-3">Payment</th><th className="pr-3">Work status</th><th className="pr-3">Due</th><th></th>
        </tr></thead>
        <tbody>
          {data.map((r) => (
            <tr key={r.id} className="border-b last:border-0">
              <td className="py-2 pr-3 whitespace-nowrap">{fmt(r.created_at)}</td>
              <td className="pr-3"><div className="font-medium">{r.companies?.name}</div>{r.companies?.reg_no && <div className="text-xs text-muted-foreground font-mono">{r.companies.reg_no}</div>}</td>
              <td className="pr-3">{r.companies?.country_code}</td>
              <td className="pr-3">{r.products?.name ?? '—'}</td>
              <td className="pr-3 capitalize">{r.orders?.status ?? '—'}</td>
              <td className="pr-3 capitalize">{r.fulfillment_status ?? 'pending'}</td>
              <td className="pr-3 whitespace-nowrap">{fmt(r.sla_deadline)}</td>
              <td className="text-right"><Link to={`/admin/orders/${r.order_id}`} className="text-primary text-xs font-medium hover:underline">{r.orders?.order_ref ?? 'Open order'}</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SourceAlerts({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-risk-sources'],
    queryFn: async () => {
      const { data, error } = await db.from('risk_source_snapshots').select('*').order('source_key');
      if (error) throw error;
      return data as any[];
    },
  });
  const markReviewed = useMutation({
    mutationFn: async (key: string) => {
      const { data: s } = await supabase.auth.getSession();
      const { error } = await db.from('risk_source_snapshots').update({ reviewed_at: new Date().toISOString(), reviewed_by: s.session?.user.id }).eq('source_key', key);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-risk-sources'] }); toast({ title: 'Marked as reviewed' }); },
    onError: () => toast({ title: 'Could not save', variant: 'destructive' }),
  });
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!data?.length) return <p className="text-sm text-muted-foreground">The monthly check has not run yet. It runs on the 1st of each month at 06:00 UTC; the first run only records a starting point.</p>;
  return (
    <div className="divide-y">
      {data.map((s) => {
        const needsReview = !!s.last_error || (!!s.last_changed_at && (!s.reviewed_at || s.reviewed_at < s.last_changed_at));
        return (
          <div key={s.source_key} className="py-3 flex flex-wrap items-center gap-3">
            {needsReview ? <AlertTriangle className="w-4 h-4 text-amber-600" /> : <CheckCircle2 className="w-4 h-4 text-green-600" />}
            <div className="flex-1 min-w-[220px]">
              <a href={s.url} target="_blank" rel="noreferrer" className="font-medium text-sm inline-flex items-center gap-1 hover:underline">{SOURCE_NAMES[s.source_key] ?? s.source_key}<ExternalLink className="w-3 h-3" /></a>
              <div className="text-xs text-muted-foreground">
                Checked {fmt(s.last_checked_at)} · Last change {fmt(s.last_changed_at)} · Reviewed {fmt(s.reviewed_at)}
                {s.last_error && <span className="text-red-600"> · Could not be checked: {s.last_error}</span>}
              </div>
            </div>
            <span className={`text-xs px-2 py-0.5 rounded-full ${needsReview ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}>{needsReview ? 'Needs review' : 'Up to date'}</span>
            {canEdit && needsReview && (
              <button onClick={() => markReviewed.mutate(s.source_key)} disabled={markReviewed.isPending} className="text-xs border rounded-md px-3 py-1.5 hover:bg-muted">Mark reviewed</button>
            )}
          </div>
        );
      })}
    </div>
  );
}

const num = (v: string) => (v.trim() === '' ? null : Number(v));

function RiskEditor({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const [cc, setCc] = useState('');
  const [filter, setFilter] = useState('');
  const { data: overrides = [] } = useQuery({
    queryKey: ['admin-risk-overrides'],
    queryFn: async () => {
      const { data, error } = await db.from('country_risk_overrides').select('*');
      if (error) throw error;
      return data as (RiskOverrideRow & { note: string | null; updated_at: string })[];
    },
  });
  const byCc = useMemo(() => new Map(overrides.map((o) => [o.country_code, o])), [overrides]);
  const codes = useMemo(() => [...new Set([...Object.keys(COUNTRY_RISK), ...overrides.map((o) => o.country_code)])].sort(), [overrides]);
  const shown = codes.filter((c) => c.includes(filter.trim().toUpperCase()));

  const current = cc ? applyRiskOverride(COUNTRY_RISK[cc] ?? null, byCc.get(cc)) : null;
  const [form, setForm] = useState<any>(null);
  const open = (code: string) => {
    const r = applyRiskOverride(COUNTRY_RISK[code] ?? null, byCc.get(code));
    setCc(code);
    setForm({
      fatf: r?.fatf ?? 'none', eu: r?.euHighRisk ?? false, sanctions: r?.sanctions ?? [],
      basel: r?.basel?.toString() ?? '', baselRank: r?.baselRank?.toString() ?? '', cpi: r?.cpi?.toString() ?? '', cpiRank: r?.cpiRank?.toString() ?? '',
      note: byCc.get(code)?.note ?? '',
    });
  };

  const save = useMutation({
    mutationFn: async () => {
      const basel = num(form.basel), cpi = num(form.cpi);
      if (basel !== null && (isNaN(basel) || basel < 0 || basel > 10)) throw new Error('Basel score must be between 0 and 10');
      if (cpi !== null && (isNaN(cpi) || cpi < 0 || cpi > 100)) throw new Error('CPI score must be between 0 and 100');
      if (!form.note.trim()) throw new Error('Add a note saying what changed and the source');
      const { data: s } = await supabase.auth.getSession();
      const row = { country_code: cc, fatf: form.fatf, eu_high_risk: form.eu, sanctions: form.sanctions, basel, basel_rank: num(form.baselRank), cpi, cpi_rank: num(form.cpiRank), note: form.note.trim().slice(0, 500), updated_by: s.session?.user.id, updated_at: new Date().toISOString() };
      const { error } = await db.from('country_risk_overrides').upsert(row);
      if (error) throw error;
      await db.from('audit_logs').insert({ user_id: s.session?.user.id, action: 'country_risk_updated', entity_type: 'country', entity_id: cc, payload: row });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-risk-overrides'] }); qc.invalidateQueries({ queryKey: ['country-risk-override', cc] }); toast({ title: `Risk values saved for ${cc}` }); },
    onError: (e: any) => toast({ title: 'Could not save', description: e.message, variant: 'destructive' }),
  });
  const reset = useMutation({
    mutationFn: async () => { const { error } = await db.from('country_risk_overrides').delete().eq('country_code', cc); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-risk-overrides'] }); qc.invalidateQueries({ queryKey: ['country-risk-override', cc] }); setCc(''); setForm(null); toast({ title: 'Back to built-in values' }); },
  });

  const input = 'border rounded-md px-2 py-1.5 text-sm w-full';
  return (
    <div className="grid md:grid-cols-[220px_1fr] gap-5">
      <div>
        <div className="relative mb-2">
          <SearchIcon className="w-3.5 h-3.5 absolute left-2 top-2.5 text-muted-foreground" />
          <input aria-label="Filter countries" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="ISO code, e.g. GR" className={`${input} pl-7`} />
        </div>
        <div className="max-h-[420px] overflow-y-auto border rounded-md divide-y">
          {shown.map((c) => (
            <button key={c} onClick={() => open(c)} className={`w-full text-left px-3 py-1.5 text-sm flex justify-between hover:bg-muted ${c === cc ? 'bg-muted font-medium' : ''}`}>
              <span>{c}</span>{byCc.has(c) && <span className="text-[10px] uppercase text-primary">edited</span>}
            </button>
          ))}
        </div>
        {canEdit && (
          <button onClick={() => { const c = prompt('Two-letter ISO code of the country to add'); if (c && /^[A-Za-z]{2}$/.test(c)) open(c.toUpperCase()); }} className="mt-2 text-xs text-primary hover:underline">Add a country not in the list</button>
        )}
      </div>
      <div>
        {!form ? <p className="text-sm text-muted-foreground">Choose a country to see and change its risk values.</p> : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{cc} {byCc.has(cc) ? <span className="text-xs font-normal text-muted-foreground">· edited {fmt(byCc.get(cc)!.updated_at)}</span> : <span className="text-xs font-normal text-muted-foreground">· built-in values{current ? '' : ' (none)'}</span>}</h3>
              <Link to={`/country/${cc.toLowerCase()}`} target="_blank" className="text-xs text-primary hover:underline">View country page</Link>
            </div>
            <fieldset disabled={!canEdit} className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs">FATF status
                <select value={form.fatf} onChange={(e) => setForm({ ...form, fatf: e.target.value })} className={input}>
                  <option value="none">Not listed</option><option value="grey">Grey list (increased monitoring)</option><option value="black">Black list (call for action)</option><option value="suspended">Membership suspended</option>
                </select>
              </label>
              <label className="text-xs flex items-center gap-2 mt-5"><input type="checkbox" checked={form.eu} onChange={(e) => setForm({ ...form, eu: e.target.checked })} />On EU high-risk third countries list</label>
              <div className="text-xs sm:col-span-2">Country-wide sanctions
                <div className="flex gap-4 mt-1">
                  {['EU', 'UN', 'OFAC'].map((a) => (
                    <label key={a} className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={form.sanctions.includes(a)} onChange={(e) => setForm({ ...form, sanctions: e.target.checked ? [...form.sanctions, a] : form.sanctions.filter((x: string) => x !== a) })} />{a}</label>
                  ))}
                </div>
              </div>
              <label className="text-xs">Basel AML score (0–10, blank = not ranked)<input value={form.basel} onChange={(e) => setForm({ ...form, basel: e.target.value })} className={input} inputMode="decimal" /></label>
              <label className="text-xs">Basel rank (of {SOURCES.basel.total})<input value={form.baselRank} onChange={(e) => setForm({ ...form, baselRank: e.target.value })} className={input} inputMode="numeric" /></label>
              <label className="text-xs">CPI score (0–100, blank = not scored)<input value={form.cpi} onChange={(e) => setForm({ ...form, cpi: e.target.value })} className={input} inputMode="numeric" /></label>
              <label className="text-xs">CPI rank (of {SOURCES.cpi.total})<input value={form.cpiRank} onChange={(e) => setForm({ ...form, cpiRank: e.target.value })} className={input} inputMode="numeric" /></label>
              <label className="text-xs sm:col-span-2">What changed and source (required)<textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} rows={2} maxLength={500} className={input} /></label>
            </fieldset>
            {canEdit && (
              <div className="flex gap-2">
                <button onClick={() => save.mutate()} disabled={save.isPending} className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium">{save.isPending ? 'Saving…' : 'Save risk values'}</button>
                {byCc.has(cc) && <button onClick={() => reset.mutate()} className="border rounded-md px-4 py-2 text-sm">Revert to built-in values</button>}
              </div>
            )}
            <p className="text-xs text-muted-foreground">Saved values appear on the public country page straight away. The source dates shown on country pages stay as listed until updated in code.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminRiskReviewPage() {
  const { can } = useMyAccess();
  const canEdit = can('risk', true);
  return (
    <AdminLayout>
      <div className="max-w-6xl">
        <h1 className="text-2xl font-bold text-foreground mb-1">Investigations &amp; Risk Review</h1>
        <p className="text-sm text-muted-foreground mb-6">Open investigation requests, monthly risk source alerts, and country risk values.</p>
        <Card title="Open investigation requests" subtitle="Companies requested via Submit an Investigation that are not yet delivered."><Investigations /></Card>
        <Card title="Monthly risk source alerts" subtitle="Checked on the 1st of each month. A changed page means the published list or index may have been updated."><SourceAlerts canEdit={canEdit} /></Card>
        <Card title="Country risk values" subtitle="Edit the values shown in the risk profile on country pages."><RiskEditor canEdit={canEdit} /></Card>
      </div>
    </AdminLayout>
  );
}
