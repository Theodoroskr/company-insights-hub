// What a visitor who has not bought a report may see of a company record.
// The address, full director names and raw registry data are paid content.
// deno-lint-ignore-file no-explicit-any

/** Registry fields that are safe to show to everyone. */
const PUBLIC_RAW_KEYS = ["name_latin", "trade_name", "incorporated_on", "date_of_creation", "sic_codes", "nature_of_business"];

/** First word in full, later words reduced to their first letter. */
export function maskName(fullName: string): string {
  const words = String(fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    const only = words[0] ?? "";
    return only.length <= 3 ? only : only.slice(0, 3) + "████";
  }
  return words.map((w, i) => (i === 0 || w.length <= 1 ? w : w[0] + "████")).join(" ");
}

/** Upper-cased names of every director, officer and owner on the record. */
export function personNames(company: any): Set<string> {
  const names = new Set<string>();
  const add = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const p of list) {
      const name = typeof p === "string" ? p : p?.name;
      if (name) names.add(String(name).toUpperCase().trim());
    }
  };
  add(company?.directors_json);
  add(company?.raw_source_json?.officers);
  add(company?.raw_source_json?.psc);
  return names;
}

/** The record without paid details: no address, partial names, only harmless registry fields. */
export function redactCompany(company: any): any {
  const raw = company?.raw_source_json && typeof company.raw_source_json === "object" ? company.raw_source_json : {};
  const publicRaw: Record<string, unknown> = {};
  for (const k of PUBLIC_RAW_KEYS) if (raw[k] !== undefined && raw[k] !== null) publicRaw[k] = raw[k];
  const directors = Array.isArray(company?.directors_json) ? company.directors_json : [];
  return {
    ...company,
    registered_address: null,
    raw_source_json: publicRaw,
    directors_json: directors
      .map((d: any) => ({ name: maskName(typeof d === "string" ? d : d?.name ?? ""), role: (typeof d === "string" ? null : d?.role ?? d?.officer_role) ?? "Director" }))
      .filter((d: { name: string }) => d.name),
  };
}
