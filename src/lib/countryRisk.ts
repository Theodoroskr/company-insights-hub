/**
 * Country risk indicators taken from public sources. Each value is shown with
 * its source and date. Update SOURCES dates whenever a list is refreshed.
 */
export type FatfStatus = 'black' | 'grey' | 'suspended' | 'none';
export type SanctionsAuthority = 'EU' | 'UN' | 'OFAC';

export interface CountryRisk {
  fatf: FatfStatus;
  euHighRisk: boolean;
  sanctions: SanctionsAuthority[];
  basel: number | null;
  baselRank: number | null;
  cpi: number | null;
  cpiRank: number | null;
}

export const SOURCES = {
  fatf: { name: 'FATF public statements', short: 'FATF', date: '30 Oct 2026', url: 'https://www.fatf-gafi.org/en/topics/high-risk-and-other-monitored-jurisdictions.html' },
  eu: { name: 'EU Delegated Regulation 2016/1675 (as amended by 2026/83)', short: 'EU high-risk list', date: '29 Jan 2026', url: 'https://eur-lex.europa.eu/eli/reg_del/2016/1675' },
  sanctions: { name: 'EU Sanctions Map, UN Security Council, US OFAC', short: 'Sanctions lists', date: '29 Nov 2026', url: 'https://www.sanctionsmap.eu/' },
  basel: { name: 'Basel AML Index 2025 (Public Edition)', short: 'Basel AML Index', date: 'Dec 2025', url: 'https://index.baselgovernance.org/ranking', total: 177 },
  cpi: { name: 'Transparency International CPI 2025', short: 'CPI', date: 'Feb 2026', url: 'https://www.transparency.org/en/cpi/2025', total: 182 },
} as const;

export const COUNTRY_RISK: Record<string, CountryRisk> = {
  AL: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.36, baselRank: 138, cpi: 39, cpiRank: 91 },
  DZ: { fatf: 'none', euHighRisk: true, sanctions: [], basel: 6.82, baselRank: 15, cpi: 34, cpiRank: 109 },
  AR: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.44, baselRank: 135, cpi: 36, cpiRank: 104 },
  AM: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.98, baselRank: 163, cpi: 46, cpiRank: 65 },
  AU: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.13, baselRank: 150, cpi: 76, cpiRank: 12 },
  AT: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.28, baselRank: 141, cpi: 69, cpiRank: 21 },
  AZ: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.46, baselRank: 75, cpi: 30, cpiRank: 130 },
  BH: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.16, baselRank: 90, cpi: 50, cpiRank: 56 },
  BD: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.62, baselRank: 65, cpi: 24, cpiRank: 150 },
  BY: { fatf: 'none', euHighRisk: false, sanctions: ['EU', 'OFAC'], basel: 5.7, baselRank: 56, cpi: 31, cpiRank: 124 },
  BE: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.46, baselRank: 134, cpi: 69, cpiRank: 21 },
  BA: { fatf: 'grey', euHighRisk: false, sanctions: ['EU', 'OFAC'], basel: 5.54, baselRank: 69, cpi: 34, cpiRank: 109 },
  BR: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.4, baselRank: 80, cpi: 35, cpiRank: 107 },
  BG: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.0, baselRank: 101, cpi: 40, cpiRank: 84 },
  CA: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.61, baselRank: 125, cpi: 75, cpiRank: 16 },
  CL: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.28, baselRank: 142, cpi: 63, cpiRank: 31 },
  CN: { fatf: 'none', euHighRisk: false, sanctions: ['OFAC'], basel: 7.26, baselRank: 12, cpi: 43, cpiRank: 76 },
  CO: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.05, baselRank: 99, cpi: 37, cpiRank: 99 },
  HR: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.18, baselRank: 148, cpi: 47, cpiRank: 63 },
  CY: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.77, baselRank: 117, cpi: 55, cpiRank: 49 },
  CZ: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.82, baselRank: 167, cpi: 59, cpiRank: 39 },
  DK: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.18, baselRank: 174, cpi: 89, cpiRank: 1 },
  EG: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.22, baselRank: 87, cpi: 30, cpiRank: 130 },
  EE: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.25, baselRank: 173, cpi: 76, cpiRank: 12 },
  ET: { fatf: 'none', euHighRisk: false, sanctions: ['OFAC'], basel: 5.68, baselRank: 57, cpi: 38, cpiRank: 96 },
  FI: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.03, baselRank: 177, cpi: 88, cpiRank: 2 },
  FR: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.99, baselRank: 160, cpi: 66, cpiRank: 27 },
  GE: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.32, baselRank: 140, cpi: 50, cpiRank: 56 },
  DE: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.97, baselRank: 103, cpi: 77, cpiRank: 10 },
  GH: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.13, baselRank: 96, cpi: 43, cpiRank: 76 },
  GR: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.99, baselRank: 161, cpi: 50, cpiRank: 56 },
  HU: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.16, baselRank: 93, cpi: 40, cpiRank: 84 },
  IS: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.04, baselRank: 176, cpi: 77, cpiRank: 10 },
  IN: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.66, baselRank: 60, cpi: 39, cpiRank: 91 },
  ID: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.52, baselRank: 70, cpi: 34, cpiRank: 109 },
  IR: { fatf: 'black', euHighRisk: true, sanctions: ['EU', 'UN', 'OFAC'], basel: null, baselRank: null, cpi: 23, cpiRank: 153 },
  IQ: { fatf: 'grey', euHighRisk: false, sanctions: ['EU', 'UN', 'OFAC'], basel: 5.9, baselRank: 48, cpi: 28, cpiRank: 136 },
  IE: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.4, baselRank: 136, cpi: 76, cpiRank: 12 },
  IL: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.06, baselRank: 155, cpi: 62, cpiRank: 35 },
  IT: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.76, baselRank: 118, cpi: 53, cpiRank: 52 },
  JP: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.73, baselRank: 121, cpi: 71, cpiRank: 18 },
  JO: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.85, baselRank: 112, cpi: 50, cpiRank: 56 },
  KZ: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.18, baselRank: 89, cpi: 38, cpiRank: 96 },
  KE: { fatf: 'grey', euHighRisk: true, sanctions: [], basel: 6.6, baselRank: 23, cpi: 30, cpiRank: 130 },
  XK: { fatf: 'none', euHighRisk: false, sanctions: ['OFAC'], basel: null, baselRank: null, cpi: 43, cpiRank: 76 },
  KW: { fatf: 'grey', euHighRisk: false, sanctions: [], basel: 6.13, baselRank: 39, cpi: 46, cpiRank: 65 },
  KG: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.96, baselRank: 45, cpi: 26, cpiRank: 142 },
  LV: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.01, baselRank: 159, cpi: 60, cpiRank: 37 },
  LB: { fatf: 'grey', euHighRisk: true, sanctions: ['EU', 'UN', 'OFAC'], basel: 5.93, baselRank: 47, cpi: 23, cpiRank: 153 },
  LY: { fatf: 'none', euHighRisk: false, sanctions: ['EU', 'UN', 'OFAC'], basel: null, baselRank: null, cpi: 13, cpiRank: 177 },
  LT: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.03, baselRank: 158, cpi: 65, cpiRank: 28 },
  LU: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.97, baselRank: 164, cpi: 78, cpiRank: 8 },
  MY: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.6, baselRank: 66, cpi: 52, cpiRank: 54 },
  MT: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.15, baselRank: 95, cpi: 49, cpiRank: 60 },
  MX: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.52, baselRank: 71, cpi: 27, cpiRank: 141 },
  MD: { fatf: 'none', euHighRisk: false, sanctions: ['EU'], basel: 4.64, baselRank: 124, cpi: 42, cpiRank: 80 },
  ME: { fatf: 'none', euHighRisk: false, sanctions: ['OFAC'], basel: 4.33, baselRank: 139, cpi: 46, cpiRank: 65 },
  MA: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.04, baselRank: 100, cpi: 39, cpiRank: 91 },
  NL: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.53, baselRank: 129, cpi: 78, cpiRank: 8 },
  NZ: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.76, baselRank: 168, cpi: 81, cpiRank: 4 },
  NG: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 6.18, baselRank: 38, cpi: 26, cpiRank: 142 },
  MK: { fatf: 'none', euHighRisk: false, sanctions: ['OFAC'], basel: 4.2, baselRank: 147, cpi: 40, cpiRank: 84 },
  NO: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.73, baselRank: 169, cpi: 81, cpiRank: 4 },
  OM: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.25, baselRank: 143, cpi: 52, cpiRank: 54 },
  PK: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.63, baselRank: 63, cpi: 28, cpiRank: 136 },
  PE: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.88, baselRank: 110, cpi: 30, cpiRank: 130 },
  PH: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.48, baselRank: 74, cpi: 32, cpiRank: 120 },
  PL: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.49, baselRank: 132, cpi: 53, cpiRank: 52 },
  PT: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.83, baselRank: 166, cpi: 56, cpiRank: 46 },
  QA: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.25, baselRank: 86, cpi: 58, cpiRank: 41 },
  RO: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.81, baselRank: 114, cpi: 45, cpiRank: 70 },
  RU: { fatf: 'suspended', euHighRisk: true, sanctions: ['EU', 'OFAC'], basel: null, baselRank: null, cpi: 22, cpiRank: 157 },
  SA: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.87, baselRank: 50, cpi: 57, cpiRank: 45 },
  RS: { fatf: 'none', euHighRisk: false, sanctions: ['OFAC'], basel: 5.21, baselRank: 88, cpi: 33, cpiRank: 116 },
  SG: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.73, baselRank: 122, cpi: 84, cpiRank: 3 },
  SK: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.38, baselRank: 137, cpi: 48, cpiRank: 61 },
  SI: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.49, baselRank: 170, cpi: 58, cpiRank: 41 },
  ZA: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.63, baselRank: 64, cpi: 41, cpiRank: 81 },
  KR: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.51, baselRank: 130, cpi: 63, cpiRank: 31 },
  ES: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.24, baselRank: 144, cpi: 55, cpiRank: 49 },
  SD: { fatf: 'none', euHighRisk: false, sanctions: ['EU', 'UN', 'OFAC'], basel: null, baselRank: null, cpi: 14, cpiRank: 175 },
  SE: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 3.48, baselRank: 172, cpi: 80, cpiRank: 6 },
  CH: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.47, baselRank: 133, cpi: 80, cpiRank: 6 },
  SY: { fatf: 'grey', euHighRisk: true, sanctions: ['EU', 'OFAC'], basel: null, baselRank: null, cpi: 15, cpiRank: 172 },
  TJ: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 6.44, baselRank: 26, cpi: 19, cpiRank: 166 },
  TH: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.98, baselRank: 44, cpi: 33, cpiRank: 116 },
  TN: { fatf: 'none', euHighRisk: false, sanctions: ['EU'], basel: 4.75, baselRank: 119, cpi: 39, cpiRank: 91 },
  TR: { fatf: 'none', euHighRisk: false, sanctions: ['EU'], basel: 5.65, baselRank: 62, cpi: 31, cpiRank: 124 },
  TM: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 6.73, baselRank: 17, cpi: 17, cpiRank: 167 },
  UA: { fatf: 'none', euHighRisk: false, sanctions: ['EU', 'OFAC'], basel: 5.38, baselRank: 81, cpi: 36, cpiRank: 104 },
  AE: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 6.11, baselRank: 40, cpi: 69, cpiRank: 21 },
  GB: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.04, baselRank: 157, cpi: 70, cpiRank: 20 },
  US: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 4.83, baselRank: 113, cpi: 64, cpiRank: 29 },
  UZ: { fatf: 'none', euHighRisk: false, sanctions: [], basel: 5.27, baselRank: 85, cpi: 31, cpiRank: 124 },
  VE: { fatf: 'grey', euHighRisk: true, sanctions: ['EU', 'OFAC'], basel: 7.55, baselRank: 6, cpi: 10, cpiRank: 180 },
  VN: { fatf: 'grey', euHighRisk: true, sanctions: [], basel: 6.69, baselRank: 19, cpi: 41, cpiRank: 81 },
  YE: { fatf: 'grey', euHighRisk: true, sanctions: ['EU', 'UN', 'OFAC'], basel: null, baselRank: null, cpi: 13, cpiRank: 177 },
};

export function getCountryRisk(iso2?: string | null): CountryRisk | null {
  return iso2 ? COUNTRY_RISK[iso2.toUpperCase()] ?? null : null;
}

export type Level = 'low' | 'medium' | 'high';
/** Basel AML Index 0–10 (higher = riskier). Low/medium/high cut-offs are Infocredit's own banding. */
export const baselLevel = (s: number): Level => (s < 4 ? 'low' : s < 6 ? 'medium' : 'high');
/** CPI 0–100 (higher = cleaner). */
export const cpiLevel = (s: number): Level => (s >= 60 ? 'low' : s >= 40 ? 'medium' : 'high');

/** A staff-edited row from public.country_risk_overrides. */
export interface RiskOverrideRow {
  country_code: string;
  fatf: string;
  eu_high_risk: boolean;
  sanctions: string[] | null;
  basel: number | null;
  basel_rank: number | null;
  cpi: number | null;
  cpi_rank: number | null;
}

/** A staff override replaces the built-in values for that country entirely. */
export function applyRiskOverride(base: CountryRisk | null, o?: RiskOverrideRow | null): CountryRisk | null {
  if (!o) return base;
  const fatf = (['black', 'grey', 'suspended', 'none'] as const).find((f) => f === o.fatf) ?? 'none';
  return {
    fatf,
    euHighRisk: !!o.eu_high_risk,
    sanctions: (o.sanctions ?? []).filter((s): s is SanctionsAuthority => s === 'EU' || s === 'UN' || s === 'OFAC'),
    basel: o.basel === null ? null : Number(o.basel),
    baselRank: o.basel_rank,
    cpi: o.cpi,
    cpiRank: o.cpi_rank,
  };
}
