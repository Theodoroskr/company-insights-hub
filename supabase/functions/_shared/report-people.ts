// Shared rules for reading people and names out of a delivered API4ALL report.
type R = Record<string, unknown>;

/**
 * A person has left only when the supplier marks them inactive or their end
 * date is already in the past. A future end date is the end of a current
 * mandate (common on Greek boards), not a resignation.
 */
export function isFormerOfficer(o: R, today: string = new Date().toISOString().slice(0, 10)): boolean {
  if (o.Active === 0 || o.Active === '0') return true;
  const end = typeof o.EndDate === 'string' ? o.EndDate.trim().slice(0, 10) : '';
  return /^\d{4}-\d{2}-\d{2}$/.test(end) ? end < today : end !== '';
}

const text = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/** Latin-character and trade names carried by a report, when they add something to the registered name. */
export function reportNames(report: unknown): { latinName?: string; tradeName?: string } {
  const c = (Array.isArray((report as R)?.Company) ? ((report as R).Company as R[])[0] : undefined) ?? {};
  const gen = (Array.isArray(c.GeneralInfo) ? (c.GeneralInfo as R[])[0] : undefined) ?? {};
  const names = Array.isArray(c.Names) ? (c.Names as R[]) : [];
  const registered = text(gen.Name);
  const latin = text(gen.NameInLatinCharacters)
    || text(names.find((n) => /registered/i.test(text(n.Description)))?.NameInLatinCharacters);
  const trade = names.find((n) => /trade/i.test(text(n.Description)) && !isFormerOfficer(n));
  const tradeName = text(trade?.NameInLatinCharacters) || text(trade?.Name);
  return {
    latinName: latin && latin.toUpperCase() !== registered.toUpperCase() ? latin : undefined,
    tradeName: tradeName && tradeName.toUpperCase() !== registered.toUpperCase() ? tradeName : undefined,
  };
}

/** Keeps the Latin and trade names on the company record so search and the public page can show them. */
// deno-lint-ignore no-explicit-any
export async function saveReportNames(supabase: any, companyId: string | null | undefined, report: unknown): Promise<void> {
  if (!companyId) return;
  const { latinName, tradeName } = reportNames(report);
  if (!latinName && !tradeName) return;
  try {
    const { data } = await supabase.from('companies').select('raw_source_json').eq('id', companyId).maybeSingle();
    const current = data?.raw_source_json && typeof data.raw_source_json === 'object' && !Array.isArray(data.raw_source_json)
      ? data.raw_source_json : {};
    const next = { ...current, ...(latinName ? { name_latin: latinName } : {}), ...(tradeName ? { trade_name: tradeName } : {}) };
    const { error } = await supabase.from('companies').update({ raw_source_json: next }).eq('id', companyId);
    if (error) console.error('[report-names] could not save names', { companyId, code: error.code });
  } catch (e) {
    console.error('[report-names] could not save names', { companyId, type: e instanceof Error ? e.name : 'unknown' });
  }
}
