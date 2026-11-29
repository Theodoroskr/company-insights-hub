// Country page theme derived from each national flag's colours.
// Colours live here as data and are applied as CSS variables on the page.
const FLAG_COLOURS: Record<string, string[]> = {
  CY: ['#D57800', '#4E5B31', '#FFFFFF'], GR: ['#0D5EAF', '#FFFFFF'], MT: ['#CF142B', '#FFFFFF'],
  RO: ['#002B7F', '#FCD116', '#CE1126'], AE: ['#00732F', '#FFFFFF', '#000000', '#FF0000'],
  GB: ['#012169', '#FFFFFF', '#C8102E'], US: ['#3C3B6E', '#FFFFFF', '#B22234'],
  DE: ['#000000', '#DD0000', '#FFCE00'], FR: ['#0055A4', '#FFFFFF', '#EF4135'],
  IT: ['#009246', '#FFFFFF', '#CE2B37'], ES: ['#AA151B', '#F1BF00'], PT: ['#006600', '#FF0000'],
  NL: ['#AE1C28', '#FFFFFF', '#21468B'], BE: ['#000000', '#FDDA24', '#EF3340'],
  IE: ['#169B62', '#FFFFFF', '#FF883E'], AT: ['#ED2939', '#FFFFFF'], CH: ['#DA291C', '#FFFFFF'],
  SE: ['#006AA7', '#FECC00'], NO: ['#BA0C2F', '#FFFFFF', '#00205B'], DK: ['#C8102E', '#FFFFFF'],
  FI: ['#002F6C', '#FFFFFF'], PL: ['#FFFFFF', '#DC143C'], CZ: ['#11457E', '#FFFFFF', '#D7141A'],
  HU: ['#CE2939', '#FFFFFF', '#477050'], BG: ['#FFFFFF', '#00966E', '#D62612'],
  HR: ['#FF0000', '#FFFFFF', '#171796'], RS: ['#C6363C', '#0C4076', '#FFFFFF'],
  TR: ['#E30A17', '#FFFFFF'], UA: ['#0057B7', '#FFD700'], RU: ['#FFFFFF', '#0039A6', '#D52B1E'],
  LU: ['#ED2939', '#FFFFFF', '#00A1DE'], EE: ['#0072CE', '#000000', '#FFFFFF'],
  LV: ['#9E3039', '#FFFFFF'], LT: ['#FDB913', '#006A44', '#C1272D'], SK: ['#FFFFFF', '#0B4EA2', '#EE1C25'],
  SI: ['#FFFFFF', '#005DA4', '#ED1C24'], SA: ['#006C35', '#FFFFFF'], QA: ['#8A1538', '#FFFFFF'],
  IL: ['#0038B8', '#FFFFFF'], EG: ['#CE1126', '#FFFFFF', '#000000'], ZA: ['#007749', '#FFB81C', '#E03C31', '#001489'],
  NG: ['#008751', '#FFFFFF'], KE: ['#000000', '#BB0000', '#006600'], IN: ['#FF9933', '#FFFFFF', '#138808'],
  CN: ['#EE1C25', '#FFFF00'], JP: ['#FFFFFF', '#BC002D'], KR: ['#FFFFFF', '#CD2E3A', '#0047A0'],
  SG: ['#EF3340', '#FFFFFF'], HK: ['#DE2910', '#FFFFFF'], AU: ['#012169', '#FFFFFF', '#E4002B'],
  NZ: ['#012169', '#FFFFFF', '#C8102E'], CA: ['#D80621', '#FFFFFF'], MX: ['#006847', '#FFFFFF', '#CE1126'],
  BR: ['#009C3B', '#FFDF00', '#002776'], AR: ['#74ACDF', '#FFFFFF', '#F6B40E'],
  CL: ['#0039A6', '#FFFFFF', '#D52B1E'], CO: ['#FCD116', '#003893', '#CE1126'],
  BM: ['#C8102E', '#012169'], BS: ['#00778B', '#FFC72C', '#000000'], KY: ['#012169', '#C8102E'],
  VG: ['#012169', '#C8102E'],
};
const FALLBACK = ['#1B3A6B', '#FFFFFF', '#2563EB'];

const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
const mix = (hex: string, target: number, t: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (target - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

export interface FlagTheme { stripes: string[]; hero: string; accent: string }

export function getFlagTheme(iso2?: string | null): FlagTheme {
  const stripes = FLAG_COLOURS[(iso2 ?? '').toUpperCase()] ?? FALLBACK;
  // Strongest non-white, non-black colour drives the page
  const coloured = stripes.filter((c) => lum(c) < 0.9 && lum(c) > 0.08);
  const base = coloured[0] ?? FALLBACK[0];
  const accent = [...coloured].sort((a, b) => lum(a) - lum(b))[0] ?? base;
  return {
    stripes,
    hero: mix(base, 8, 0.55), // deep, readable shade of the flag colour
    accent: lum(accent) > 0.6 ? mix(accent, 0, 0.45) : accent, // readable on white
  };
}
