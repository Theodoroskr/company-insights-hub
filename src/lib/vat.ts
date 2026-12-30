// VAT exemption rule for checkout. The VAT number itself is checked by the
// `validate-vat` backend function against the EU VIES service.
import { EU_VAT_COUNTRIES } from '../../supabase/functions/validate-vat/vat';

export const isEuCountry = (country: string) => EU_VAT_COUNTRIES.has((country ?? '').toUpperCase());

/**
 * No VAT for customers outside the EU, or for EU businesses whose VAT number
 * the EU service confirmed. An unchecked, failed or still-running check never exempts.
 */
export function isVatExempt(input: { country: string; isBusiness: boolean; vatValidated: boolean | 'checking' }): boolean {
  if (!isEuCountry(input.country)) return true;
  return input.isBusiness && input.vatValidated === true;
}
