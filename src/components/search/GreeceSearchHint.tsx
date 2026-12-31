export default function GreeceSearchHint({ countries, inverse = false }: { countries: string[]; inverse?: boolean }) {
  if (!countries.some(country => country.toLowerCase() === 'gr')) return null;
  return (
    <p className="mt-2 text-xs leading-relaxed" style={{ color: inverse ? 'var(--text-inverse)' : 'var(--text-muted)' }}>
      Greece: use Greek script or a registration number for live registry searches. Latin letters also match saved company names.
    </p>
  );
}