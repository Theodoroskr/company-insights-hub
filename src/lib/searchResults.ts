import type { Company } from '@/types/database';

export function mergeSearchResults(previous: Company[], incoming: Company[], query: string): Company[] {
  const seen = new Set<string>();
  const normalized = query.trim().toLowerCase();
  const score = (company: Company) => company.reg_no?.toLowerCase() === normalized || company.name.toLowerCase() === normalized ? 0 : company.name.toLowerCase().startsWith(normalized) ? 1 : 2;
  return [...previous, ...incoming].filter(company => {
    const key = company.reg_no ? `${company.country_code?.toUpperCase()}:${company.reg_no.trim().toUpperCase()}` : company.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
}

export function isRegistrationQuery(query: string): boolean {
  return /\d{4,}/.test(query);
}
