import { describe, expect, it } from 'vitest';
import { isVatExempt } from './vat';
import { parseVat, readViesAnswer } from '../../supabase/functions/validate-vat/vat';

describe('VAT exemption at checkout', () => {
  it('charges VAT to an EU business until its VAT number is confirmed', () => {
    expect(isVatExempt({ country: 'CY', isBusiness: true, vatValidated: false })).toBe(false);
    expect(isVatExempt({ country: 'CY', isBusiness: true, vatValidated: 'checking' })).toBe(false);
    expect(isVatExempt({ country: 'CY', isBusiness: true, vatValidated: true })).toBe(true);
  });
  it('charges VAT to EU individuals and none to customers outside the EU', () => {
    expect(isVatExempt({ country: 'DE', isBusiness: false, vatValidated: true })).toBe(false);
    expect(isVatExempt({ country: 'US', isBusiness: false, vatValidated: false })).toBe(true);
  });
});

describe('VAT number check', () => {
  it('never confirms a number just because it is long enough', () => {
    expect(readViesAnswer({ valid: false })).toBe('invalid');
    expect(readViesAnswer({ valid: true })).toBe('valid');
  });
  it('treats an outage or unclear answer as not confirmed', () => {
    expect(readViesAnswer({ actionSucceed: false, errorWrappers: [{ error: 'MS_UNAVAILABLE' }] })).toBe('unavailable');
    expect(readViesAnswer({ valid: false, errorWrappers: [{ error: 'TIMEOUT' }] })).toBe('unavailable');
    expect(readViesAnswer(null)).toBe('unavailable');
  });
  it('prepares the number for the EU service', () => {
    expect(parseVat('CY', 'cy 1000-4404 T')).toEqual({ countryCode: 'CY', number: '10004404T' });
    expect(parseVat('GR', 'EL094014201')).toEqual({ countryCode: 'EL', number: '094014201' });
    expect(parseVat('GR', '094014201')).toEqual({ countryCode: 'EL', number: '094014201' });
  });
  it('rejects non-EU countries and text that is not a VAT number', () => {
    expect(parseVat('US', '123456789')).toBeNull();
    expect(parseVat('CY', 'abcdef')).toBeNull();
    expect(parseVat('CY', '1')).toBeNull();
  });
});
