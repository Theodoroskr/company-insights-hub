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
