import { describe, expect, it } from 'vitest';
import { isMajorSanctionsSource, matchScoreLabel, nameMatchLabel, sourceGroups } from './screeningPresentation';

describe('screening presentation', () => {
  it('keeps Ukraine NACP and unknown lists separate from major sanctions lists', () => {
    expect(sourceGroups(['ukraine-nacp-foreign-directors-in-russian-companies', 'unknown-list']).major).toEqual([]);
    expect(sourceGroups(['ukraine-nacp-individuals-identified-for-sanctioning']).other).toHaveLength(1);
    expect(isMajorSanctionsSource('ukraine-ofac-advisory')).toBe(false);
  });
  it('recognizes the stated major sources while preserving mixed source groups', () => {
    const sources = ['ofac-sdn-list', 'uk-hmt-sanctions', 'uk-ofsi-sanctions', 'eu-consolidated', 'un-consolidated', 'seco-sanctions'];
    expect(sources.every(isMajorSanctionsSource)).toBe(true);
    expect(sourceGroups([...sources, 'ukraine-nacp']).other).toEqual(['ukraine-nacp']);
    expect(sourceGroups(null)).toEqual({ major: [], other: [] });
  });
  it('describes name strength without confirming identity', () => {
    expect(nameMatchLabel('exact')).toBe('Exact name match');
    expect(nameMatchLabel('strong')).toBe('Strong name match');
    expect(nameMatchLabel(null)).toBe('Possible name match');
  });
  it('shows only valid similarity scores with the identity warning', () => {
    expect(matchScoreLabel(0.98)).toBe('98% (name similarity, not identity confirmation)');
    for (const value of [null, '0.98', NaN, -1, 98]) expect(matchScoreLabel(value)).toBeNull();
  });
});