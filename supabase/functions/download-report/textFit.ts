// Decides what a PDF font can print, so drawing text never fails on an unsupported character.
const tidy = (v: unknown) => String(v ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();

export function fitter(allowed: Set<number>) {
  const fit = (text: unknown) => {
    let out = '';
    for (const ch of tidy(text)) {
      if (allowed.has(ch.codePointAt(0)!)) { out += ch; continue; }
      for (const part of ch.normalize('NFKD')) if (allowed.has(part.codePointAt(0)!)) out += part;
    }
    return out.replace(/\s+/g, ' ').trim();
  };
  const canPrint = (text: unknown) => [...tidy(text)].every((ch) => allowed.has(ch.codePointAt(0)!));
  return { fit, canPrint };
}
