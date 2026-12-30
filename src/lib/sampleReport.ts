type SampleProduct = { slug?: string | null; sample_pdf_url?: string | null };

const COMPANY_REPORTS = new Set([
  'structure', 'credit-online', 'due_diligence_report',
  'cyprus-structure-report', 'cyprus-kyb-report', 'global-structure-report',
  'global-credit-report', 'global-kyb-report', 'uk-company-report',
  'enhanced-uk-kyb-report', 'due-diligence-report', 'edd-report',
]);

/** Prefer an attached product sample; the fictional example covers company reports only. */
export function sampleReportUrl(product?: SampleProduct | null): string | null {
  if (!product) return null;
  if (product.sample_pdf_url) return product.sample_pdf_url;
  return COMPANY_REPORTS.has(product.slug ?? '') ? '/sample' : null;
}
