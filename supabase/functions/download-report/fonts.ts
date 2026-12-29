import { StandardFonts, type PDFDocument, type PDFFont } from 'https://esm.sh/pdf-lib@1.17.1';
import { fitter } from './textFit.ts';

// Noto Sans prints Latin, Greek and Cyrillic; the built-in PDF fonts only cover Western European characters.
const SOURCES = [
  'https://cdn.jsdelivr.net/gh/notofonts/notofonts.github.io@main/fonts/NotoSans/hinted/ttf/NotoSans-',
  'https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/NotoSans/hinted/ttf/NotoSans-',
];
const cache: Record<string, Uint8Array> = {};

async function fontBytes(weight: 'Regular' | 'Bold'): Promise<Uint8Array> {
  if (cache[weight]) return cache[weight];
  let lastError: unknown;
  for (const base of SOURCES) {
    try {
      const res = await fetch(`${base}${weight}.ttf`, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(`font ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.byteLength < 100_000) throw new Error('font too small');
      return (cache[weight] = bytes);
    } catch (e) { lastError = e; }
  }
  throw lastError ?? new Error('font unavailable');
}

export interface ReportFonts {
  font: PDFFont; bold: PDFFont;
  /** True when the fonts print non-Latin scripts. */
  unicode: boolean;
  /** Drops (or simplifies) any character the fonts cannot print, so drawing never fails. */
  fit: (text: unknown) => string;
  /** True when nothing would be lost by printing this text. */
  canPrint: (text: unknown) => boolean;
}

/** Embeds fonts that print Greek and Cyrillic, falling back to the built-in fonts if they cannot be loaded. */
export async function embedReportFonts(doc: PDFDocument): Promise<ReportFonts> {
  try {
    const [regular, strong] = await Promise.all([fontBytes('Regular'), fontBytes('Bold')]);
    // deno-lint-ignore no-explicit-any
    const mod: any = await import('https://esm.sh/@pdf-lib/fontkit@1.1.1');
    doc.registerFontkit(mod.default ?? mod);
    const font = await doc.embedFont(regular, { subset: true });
    const bold = await doc.embedFont(strong, { subset: true });
    const boldSet = new Set(bold.getCharacterSet());
    const allowed = new Set(font.getCharacterSet().filter((c) => boldSet.has(c)));
    return { font, bold, unicode: true, ...fitter(allowed) };
  } catch (e) {
    console.error('[download-report] Unicode fonts unavailable, using built-in fonts', e instanceof Error ? e.message : 'unknown');
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    return { font, bold, unicode: false, ...fitter(new Set(font.getCharacterSet())) };
  }
}
