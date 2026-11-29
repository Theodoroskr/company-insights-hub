import { describe, it, expect } from 'vitest';
import { getCountryRisk, baselLevel, cpiLevel } from './countryRisk';

describe('countryRisk', () => {
  it('reflects FATF Oct 2026 and EU list statuses', () => {
    expect(getCountryRisk('IR')?.fatf).toBe('black');
    expect(getCountryRisk('VN')?.fatf).toBe('grey');
    expect(getCountryRisk('BG')?.fatf).toBe('none'); // removed Oct 2026
    expect(getCountryRisk('RU')?.fatf).toBe('suspended');
    expect(getCountryRisk('RU')?.euHighRisk).toBe(true);
    expect(getCountryRisk('AE')?.euHighRisk).toBe(false); // removed 2025
  });
  it('bands index scores', () => {
    expect(baselLevel(3.99)).toBe('low');
    expect(baselLevel(6.11)).toBe('high');
    expect(cpiLevel(50)).toBe('medium');
    expect(cpiLevel(25)).toBe('high');
  });
});

import { applyRiskOverride, getCountryRisk as gcr } from './countryRisk';
describe('applyRiskOverride', () => {
  it('keeps built-in values when no override exists', () => {
    expect(applyRiskOverride(gcr('GR'), null)).toEqual(gcr('GR'));
  });
  it('replaces values with the staff override', () => {
    const r = applyRiskOverride(gcr('GR'), { country_code: 'GR', fatf: 'grey', eu_high_risk: true, sanctions: ['EU', 'XX'], basel: 5.1 as any, basel_rank: 90, cpi: 48, cpi_rank: 60 });
    expect(r).toEqual({ fatf: 'grey', euHighRisk: true, sanctions: ['EU'], basel: 5.1, baselRank: 90, cpi: 48, cpiRank: 60 });
  });
});
