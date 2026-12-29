import { describe, expect, it } from 'vitest';
import { isCurrent, normalizeApi4AllReport } from './api4all/normalize';
import { isFormerOfficer, reportNames } from '../../supabase/functions/_shared/report-people';

const TODAY = '2026-12-29';

describe('who counts as a current director', () => {
  it('keeps a director whose term ends in the future', () => {
    const o = { Active: 1, EndDate: '2029-02-28' };
    expect(isCurrent(o, TODAY)).toBe(true);
    expect(isFormerOfficer(o, TODAY)).toBe(false);
  });
  it('drops a director whose end date has passed', () => {
    const o = { Active: 1, EndDate: '2024-02-28' };
    expect(isCurrent(o, TODAY)).toBe(false);
    expect(isFormerOfficer(o, TODAY)).toBe(true);
  });
  it('drops a director the supplier marks inactive', () => {
    const o = { Active: 0, EndDate: '' };
    expect(isCurrent(o, TODAY)).toBe(false);
    expect(isFormerOfficer(o, TODAY)).toBe(true);
  });
  it('keeps a director with no end date', () => {
    expect(isCurrent({ Active: 1, EndDate: '' }, TODAY)).toBe(true);
    expect(isFormerOfficer({ Active: 1, EndDate: '' }, TODAY)).toBe(false);
  });
});

describe('names taken from a delivered report', () => {
  const bundle = {
    Company: [{
      GeneralInfo: [{ Name: 'LOGICOM ΑΝΩΝΥΜΟΣ ΕΤΑΙΡΕΙΑ', NameInLatinCharacters: 'LOGICOM ANONYMOS ETAIREIA' }],
      Names: [
        { Name: 'LOGICOM ΑΝΩΝΥΜΟΣ ΕΤΑΙΡΕΙΑ', Description: 'Registered Name', NameInLatinCharacters: 'LOGICOM ANONYMOS ETAIREIA', EndDate: '' },
        { Name: 'LOGICOM A.E.Β.Ε. ', Description: 'Trade Name', NameInLatinCharacters: 'LOGICOM A.E.V.E.  ', EndDate: '' },
      ],
      Administrators: [
        { Active: 1, FirstName: 'FILIPPOS', LastName: 'ZAIMIS', Position: 'Chief Executive Officer', StartDate: '2024-02-29', EndDate: '2999-02-28' },
        { Active: 1, FirstName: 'OLD', LastName: 'MEMBER', Position: 'President', StartDate: '2010-01-01', EndDate: '2015-01-01' },
      ],
    }],
  };

  it('reads the Latin and trade names', () => {
    expect(reportNames(bundle)).toEqual({ latinName: 'LOGICOM ANONYMOS ETAIREIA', tradeName: 'LOGICOM A.E.V.E.' });
    const r = normalizeApi4AllReport(bundle)!;
    expect(r.latinName).toBe('LOGICOM ANONYMOS ETAIREIA');
    expect(r.tradeName).toBe('LOGICOM A.E.V.E.');
  });

  it('lists the serving director with the end of their term and leaves out the one who left', () => {
    const r = normalizeApi4AllReport(bundle)!;
    expect(r.officers.map((o) => o.name)).toEqual(['FILIPPOS ZAIMIS']);
    expect(r.officers[0].termEnds).toBe('2999-02-28');
  });

  it('gives no Latin name when it repeats the registered name', () => {
    expect(reportNames({ Company: [{ GeneralInfo: [{ Name: 'ACME LTD', NameInLatinCharacters: 'ACME LTD' }] }] })).toEqual({});
  });
});
