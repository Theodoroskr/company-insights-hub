import { PDFDocument, rgb, type PDFPage, type PDFFont } from 'https://esm.sh/pdf-lib@1.17.1';
import { embedReportFonts } from './fonts.ts';

import { isFormerOfficer, reportNames } from '../_shared/report-people.ts';

type Any = any;
const NAVY = rgb(0.063, 0.133, 0.235);
const CYAN = rgb(0, 0.663, 0.91);
const TEXT = rgb(0.17, 0.2, 0.26);
const MUTED = rgb(0.42, 0.46, 0.52);
const ZEBRA = rgb(0.96, 0.97, 0.98);
const W = 595.28, H = 841.89, M = 48;

// Keeps every script as supplied; characters a font cannot print are dropped when the text is drawn.
const clean = (v: unknown) => String(v ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
const asciiOnly = (v: unknown) => !/[^\x20-\x7E\xA0-\xFF]/.test(clean(v));
const arr = (v: unknown): Any[] => (Array.isArray(v) ? v : v && typeof v === 'object' ? [v] : []);
const has = (v: unknown) => clean(v) !== '';

export function fmtDate(v: unknown): string {
  const s = clean(v);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}
export function fmtNum(v: unknown): string {
  const s = clean(v);
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s).toLocaleString('en-GB', { maximumFractionDigits: 2 }) : s;
}
export function humanize(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
}
const personName = (p: Any) =>
  clean(p?.IsCompany ? p?.CompanyName : [p?.FirstName, p?.MiddleName, p?.LastName].filter(has).join(' ')) || clean(p?.CompanyName) || clean(p?.Name);

type Section = { title: string; kv?: [string, string][]; table?: { head: string[]; widths: number[]; rows: string[][] }; note?: string };

export function unwrapCompany(raw: Any): Any {
  if (raw?.Company && Array.isArray(raw.Company)) return raw.Company[0] ?? {};
  return raw ?? {};
}

const MAPPED = new Set(['Names', 'Capitals', 'Activities', 'GeneralInfo', 'Identifiers', 'Shareholders', 'Administrators', 'MortgagesCharges']);

/** Turns any nested value into readable "Label: value" lines; skips empties. */
export function flatten(v: unknown, prefix = ''): [string, string][] {
  if (v === null || v === undefined) return [];
  if (Array.isArray(v)) return v.flatMap((x, i) => flatten(x, v.length > 1 ? `${prefix} ${i + 1}`.trim() : prefix));
  if (typeof v === 'object') {
    return Object.entries(v as Record<string, unknown>).flatMap(([k, x]) =>
      flatten(x, prefix ? `${prefix} - ${humanize(k)}` : humanize(k)));
  }
  const s = /date/i.test(prefix) ? fmtDate(v) : clean(v);
  return s ? [[prefix || 'Value', s]] : [];
}

export function buildSections(raw: Any, canPrint: (v: unknown) => boolean = asciiOnly): Section[] {
  const c = unwrapCompany(raw);
  const g = arr(c.GeneralInfo)[0] ?? {};
  const out: Section[] = [];
  const kv = (pairs: [string, unknown][]) => pairs.map(([k, v]) => [k, clean(v)] as [string, string]).filter(([, v]) => v);

  const addr = arr(g.Address).find((a) => a?.Active !== 0) ?? arr(g.Address)[0];
  const address = addr ? [addr.Address, addr.City, addr.PostalCode, addr.Region, addr.Country].filter(has).map(clean).join(', ') : '';
  const regNo = clean(g.RegistrationNumber) || clean(arr(c.Identifiers).find((i) => /registration/i.test(i?.Description))?.Number);
  const dates = arr(g.CompanyDates).filter((d) => has(d?.Date));
  const regDate = dates.find((d) => /registration/i.test(d.Description))?.Date;
  const { latinName, tradeName } = reportNames({ Company: [c] });
  // Show the Latin name instead when the registered one cannot be printed with the available fonts.
  const printable = canPrint(g.Name);
  const overview = kv([
    ['Company name', printable || !latinName ? g.Name : latinName],
    ['Name in Latin characters', printable ? latinName : ''],
    ['Trade name', tradeName],
    ['Registration number', regNo],
    ['Status', arr(g.Status).map((s) => s?.Description).filter(has).join(', ')],
    ['Legal form', arr(g.LegalType).map((s) => s?.Description).filter(has).join(', ')],
    ['Registration date', fmtDate(regDate)],
    ['Registered address', address],
    ['VAT number', g.VATNumber],
    ['Website', g.Website],
    ['Last registry update', fmtDate(g.DateUpdated)],
  ]);
  const otherIds = arr(c.Identifiers).filter((i) => has(i?.Number) && clean(i.Number) !== regNo)
    .map((i) => [clean(i.Description) || 'Identifier', clean(i.Number)] as [string, string]);
  if (overview.length || otherIds.length) out.push({ title: 'Company overview', kv: [...overview, ...otherIds] });

  const names = arr(c.Names).filter((n) => has(n?.Name) && clean(n.Name) !== clean(g.Name) && !/trade/i.test(String(n?.Description ?? '')) && isFormerOfficer(n));
  if (names.length) out.push({ title: 'Former names', table: { head: ['Name', 'From', 'To'], widths: [0.6, 0.2, 0.2],
    rows: names.map((n) => [clean(n.Name), fmtDate(n.StartDate), fmtDate(n.EndDate)]) } });

  const acts = arr(c.Activities);
  const codes = acts.flatMap((a) => arr(a?.ActivityCode)).filter((x) => has(x?.Code) || has(x?.Description));
  const notes = acts.flatMap((a) => arr(a?.AdditionalInfo)).map((x) => clean(x?.Notes)).filter(Boolean);
  const freeText = acts.map((a) => clean(a?.CompanyActivities)).filter(Boolean);
  if (codes.length || freeText.length) out.push({ title: 'Business activities',
    table: codes.length ? { head: ['Code', 'Classification', 'Description'], widths: [0.14, 0.18, 0.68],
      rows: codes.map((x) => [clean(x.Code), clean(x.Type), clean(x.Description)]) } : undefined,
    note: [...freeText, ...notes].join(' ') || undefined });

  for (const cap of arr(c.Capitals)) {
    const cur = clean(cap?.Currency);
    const money = (v: unknown) => (has(v) ? `${cur} ${fmtNum(v)}`.trim() : '');
    const pairs = kv([
      ['Authorised capital', money(cap.AuthorisedCapital)], ['Issued capital', money(cap.IssuedCapital)],
      ['Paid-up capital', money(cap.PaidUpCapital)], ['Issued shares', fmtNum(cap.IssuedShares)],
      ['Nominal value per share', money(cap.NominalPrice)], ['Share description', cap.ShareDescription], ['Reference date', fmtDate(cap.ReferenceDate)],
    ]);
    if (pairs.length) { out.push({ title: 'Share capital', kv: pairs }); break; }
  }

  const admins = arr(c.Administrators).filter((p) => personName(p));
  if (admins.length) out.push({ title: 'Directors & officers', table: { head: ['Name', 'Role', 'Appointed', 'Term ends / ended', 'Status'],
    widths: [0.32, 0.24, 0.13, 0.18, 0.13],
    rows: admins.map((p) => [personName(p), clean(p.Position), fmtDate(p.StartDate), fmtDate(p.EndDate),
      isFormerOfficer(p) ? 'Former' : 'Active']) } });

  const holders = arr(c.Shareholders).filter((p) => personName(p));
  if (holders.length) out.push({ title: 'Shareholders', table: { head: ['Name', 'Shares', '%', 'Status'], widths: [0.52, 0.18, 0.14, 0.16],
    rows: holders.map((p) => [personName(p), fmtNum(p.IssuedShares), has(p.SharesPercentage) ? `${fmtNum(p.SharesPercentage)}%` : '',
      isFormerOfficer(p) ? 'Former' : 'Active']) } });

  const mc = arr(c.MortgagesCharges).flatMap((x) => [...arr(x?.Charges), ...arr(x?.Mortgages)]);
  const mcLines = mc.flatMap((x, i) => flatten(x, `Charge ${i + 1}`));
  if (mcLines.length) out.push({ title: 'Charges & mortgages', kv: mcLines });

  if (dates.length) out.push({ title: 'Key dates', kv: dates.map((d) => [clean(d.Description) || 'Date', fmtDate(d.Date)] as [string, string]) });

  const extra = Object.entries(c).filter(([k]) => !MAPPED.has(k)).flatMap(([k, v]) => flatten(v, humanize(k)));
  if (extra.length) out.push({ title: 'Additional registry data', kv: extra });
  return out;
}

function wrapText(text: string, font: PDFFont, size: number, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    let w = word;
    while (font.widthOfTextAtSize(w, size) > max && w.length > 1) { // hard-break very long tokens
      let n = w.length; while (n > 1 && font.widthOfTextAtSize(w.slice(0, n), size) > max) n--;
      if (line) { lines.push(line); line = ''; }
      lines.push(w.slice(0, n)); w = w.slice(n);
    }
    const cand = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(cand, size) > max && line) { lines.push(line); line = w; } else line = cand;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

export async function renderStructuredReport(raw: Any, productName: string, orderMeta: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const { font, bold, fit, canPrint } = await embedReportFonts(doc);
  const sections = buildSections(raw, canPrint);
  const width = W - M * 2;
  const wrap = (text: string, f: PDFFont, size: number, max: number) => wrapText(fit(text), f, size, max);
  let page: PDFPage; let y = 0;

  const newPage = () => {
    page = doc.addPage([W, H]);
    page.drawText('nfocredit', { x: M + 7, y: H - 40, size: 12, font, color: NAVY });
    page.drawRectangle({ x: M, y: H - 32, width: 3, height: 3, color: CYAN });
    page.drawRectangle({ x: M + 0.5, y: H - 40, width: 2, height: 6.5, color: CYAN });
    page.drawText('world', { x: M + 7 + font.widthOfTextAtSize('nfocredit', 12), y: H - 40, size: 12, font: bold, color: CYAN });
    const pn = fit(productName);
    page.drawText(pn, { x: W - M - font.widthOfTextAtSize(pn, 8.5), y: H - 38, size: 8.5, font, color: MUTED });
    page.drawLine({ start: { x: M, y: H - 50 }, end: { x: W - M, y: H - 50 }, thickness: 0.5, color: rgb(0.85, 0.87, 0.9) });
    y = H - 78;
  };
  const ensure = (h: number) => { if (y - h < 60) { newPage(); return true; } return false; };

  newPage();
  if (!sections.length) {
    page!.drawText('No structured registry data was supplied for this report.', { x: M, y, size: 10, font, color: TEXT });
  }
  for (const s of sections) {
    ensure(60);
    page!.drawRectangle({ x: M, y: y - 6, width, height: 22, color: NAVY });
    page!.drawText(fit(s.title.toUpperCase()), { x: M + 10, y: y + 1, size: 9.5, font: bold, color: rgb(1, 1, 1) });
    y -= 30;
    if (s.kv) {
      const lw = width * 0.32, vw = width - lw - 20;
      s.kv.forEach(([k, v], i) => {
        const kl = wrap(k, bold, 8.5, lw - 8), vl = wrap(v, font, 9, vw);
        const h = Math.max(kl.length, vl.length) * 12 + 8;
        ensure(h);
        if (i % 2 === 0) page!.drawRectangle({ x: M, y: y - h + 12, width, height: h, color: ZEBRA });
        kl.forEach((l, j) => page!.drawText(l, { x: M + 8, y: y - j * 12, size: 8.5, font: bold, color: MUTED }));
        vl.forEach((l, j) => page!.drawText(l, { x: M + lw + 12, y: y - j * 12, size: 9, font, color: TEXT }));
        y -= h;
      });
    }
    if (s.table) {
      const cols = s.table.widths.map((w) => w * width);
      const drawHead = () => {
        let x = M;
        s.table!.head.forEach((h, i) => { page!.drawText(fit(h.toUpperCase()), { x: x + 6, y, size: 7.5, font: bold, color: MUTED }); x += cols[i]; });
        y -= 6;
        page!.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: NAVY });
        y -= 13;
      };
      ensure(40); drawHead();
      s.table.rows.forEach((row, ri) => {
        const cells = row.map((c, i) => wrap(c, font, 8.5, cols[i] - 12));
        const h = Math.max(...cells.map((c) => c.length)) * 11.5 + 7;
        if (ensure(h)) drawHead();
        if (ri % 2 === 0) page!.drawRectangle({ x: M, y: y - h + 11, width, height: h, color: ZEBRA });
        let x = M;
        cells.forEach((lines, i) => { lines.forEach((l, j) => page!.drawText(l, { x: x + 6, y: y - j * 11.5, size: 8.5, font, color: TEXT })); x += cols[i]; });
        y -= h;
      });
    }
    if (s.note) {
      y -= 4;
      for (const l of wrap(s.note, font, 8, width)) { ensure(12); page!.drawText(l, { x: M, y, size: 8, font, color: MUTED }); y -= 11; }
    }
    y -= 18;
  }

  const pages = doc.getPages();
  const meta = fit(orderMeta);
  pages.forEach((p, i) => {
    const label = `Page ${i + 1} of ${pages.length}`;
    p.drawText(meta, { x: M, y: 30, size: 7.5, font, color: MUTED });
    p.drawText(label, { x: W - M - font.widthOfTextAtSize(label, 7.5), y: 30, size: 7.5, font, color: MUTED });
  });
  return doc.save();
}
