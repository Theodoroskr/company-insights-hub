import { describe, expect, it } from 'vitest';
import { sampleReportUrl } from './sampleReport';

describe('sample report destinations', () => {
  it('offers the website example for company reports', () => {
    for (const slug of ['structure', 'credit-online', 'due_diligence_report', 'cyprus-structure-report', 'cyprus-kyb-report', 'global-credit-report', 'global-structure-report', 'uk-company-report', 'enhanced-uk-kyb-report', 'due-diligence-report', 'edd-report']) {
      expect(sampleReportUrl({ slug })).toBe('/sample');
    }
  });
  it('preserves product-specific samples', () => {
    expect(sampleReportUrl({ slug: 'global-credit-report', sample_pdf_url: 'https://example.com/report.pdf' })).toBe('https://example.com/report.pdf');
  });
  it('does not offer company examples for certificates or unrelated services', () => {
    for (const slug of ['certificate_of_director', 'certificate_incorporation', 'company-aml-screening', 'sanctions-risk-snapshot', 'company-monitoring', 'certified-translation', 'industry', 'competitors']) {
      expect(sampleReportUrl({ slug })).toBeNull();
    }
    expect(sampleReportUrl(null)).toBeNull();
  });
});
