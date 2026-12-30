// Pure helpers for the EU VAT number check (shared with the unit tests).

export const EU_VAT_COUNTRIES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU',
  'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
]);

export type VatStatus = 'valid' | 'invalid' | 'unavailable';

export interface ParsedVat {
  /** Country code as the EU VAT service expects it (Greece is EL). */
  countryCode: string;
  number: string;
}

/**
 * Turns a billing country and a typed VAT number into what the EU service needs.
 * Returns null when the country is outside the EU or the number cannot be a VAT number.
 */
export function parseVat(country: string, raw: string): ParsedVat | null {
  const cc = (country ?? '').trim().toUpperCase();
  if (!EU_VAT_COUNTRIES.has(cc)) return null;
  const countryCode = cc === 'GR' ? 'EL' : cc;
  let number = (raw ?? '').toUpperCase().replace(/[\s.\-]/g, '');
  if (number.startsWith(countryCode)) number = number.slice(2);
  else if (cc === 'GR' && number.startsWith('GR')) number = number.slice(2);
  if (!/^[A-Z0-9+*]{2,12}$/.test(number) || !/\d/.test(number)) return null;
  return { countryCode, number };
}

/** Reads the EU service's answer; anything other than a clear yes/no counts as unavailable. */
export function readViesAnswer(body: unknown): VatStatus {
  const valid = (body as { valid?: unknown } | null)?.valid;
  if (valid === true) return 'valid';
  if (valid === false && !(body as { errorWrappers?: unknown[] }).errorWrappers?.length) return 'invalid';
  return 'unavailable';
}

const VIES_URL = 'https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number';

/** Asks the EU VIES service about one VAT number; any failure counts as unavailable. */
export async function checkVies(vat: ParsedVat): Promise<VatStatus> {
  try {
    const res = await fetch(VIES_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ countryCode: vat.countryCode, vatNumber: vat.number }),
      signal: AbortSignal.timeout(12_000),
    });
    return readViesAnswer(await res.json());
  } catch (err) {
    console.warn('VIES check failed:', err instanceof Error ? err.message : err);
    return 'unavailable';
  }
}
