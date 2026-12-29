// Decides which Credit report to offer a customer who is viewing a
// Structure report they bought. Returns null when there is nothing to offer.
const STRUCTURE_SLUGS = ['cyprus-structure-report', 'global-structure-report'];
const CREDIT_SLUGS = ['cyprus-kyb-report', 'global-credit-report'];

export function creditUpsellProduct<T extends { slug?: string | null }>(
  ownedSlugs: string[],
  catalogue: T[],
): T | null {
  const ownsStructure = ownedSlugs.some((s) => STRUCTURE_SLUGS.includes(s));
  const ownsCredit = ownedSlugs.some((s) => CREDIT_SLUGS.includes(s));
  if (!ownsStructure || ownsCredit) return null;
  for (const slug of CREDIT_SLUGS) {
    const match = catalogue.find((p) => p.slug === slug);
    if (match) return match;
  }
  return null;
}
