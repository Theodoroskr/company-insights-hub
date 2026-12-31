// Presentation only: never changes the supplier's saved hit classification.
export function isMajorSanctionsSource(source: string): boolean {
  const normalized = source.toLowerCase().replace(/[_\s]+/g, '-');
  return /^(?:ofac(?:-|$)|us-ofac(?:-|$)|uk-(?:hmt|ofsi)-|ofsi(?:-|$)|eu-(?:consolidated|sanctions)(?:-|$)|un-(?:consolidated|sanctions|security-council)(?:-|$)|seco(?:-|$)|ch-seco(?:-|$)|swiss-seco(?:-|$))/.test(normalized);
}

export function sourceGroups(sources: string[] | null) {
  const major = (sources ?? []).filter(isMajorSanctionsSource);
  const other = (sources ?? []).filter((source) => !isMajorSanctionsSource(source));
  return { major, other };
}

export function nameMatchLabel(strength: string | null): string {
  return strength ? `${strength.charAt(0).toUpperCase()}${strength.slice(1)} name match` : 'Possible name match';
}

export function matchScoreLabel(score: unknown): string | null {
  return typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 1
    ? `${Math.round(score * 100)}% (name similarity, not identity confirmation)`
    : null;
}