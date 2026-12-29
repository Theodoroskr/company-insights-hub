import { describe, expect, it } from 'vitest';
import { fitter } from '../../supabase/functions/download-report/textFit';

const codes = (s: string) => new Set([...s].map((c) => c.codePointAt(0)!));
const LATIN = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.-';

describe('printing report text', () => {
  it('keeps Greek letters when the font has them', () => {
    const { fit, canPrint } = fitter(codes(LATIN + 'ΑΝΩΥΜΟΣ'));
    expect(fit('LOGICOM ΑΝΩΝΥΜΟΣ')).toBe('LOGICOM ΑΝΩΝΥΜΟΣ');
    expect(canPrint('LOGICOM ΑΝΩΝΥΜΟΣ')).toBe(true);
  });
  it('drops letters the font lacks instead of failing', () => {
    const { fit, canPrint } = fitter(codes(LATIN));
    expect(fit('LOGICOM ΑΝΩΝΥΜΟΣ A.E.')).toBe('LOGICOM A.E.');
    expect(canPrint('LOGICOM ΑΝΩΝΥΜΟΣ')).toBe(false);
  });
  it('keeps the base letter of an accented character the font lacks', () => {
    expect(fitter(codes(LATIN)).fit('Société Générale')).toBe('Societe Generale');
  });
});
