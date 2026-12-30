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

// ---- UK company reports (Companies House bundle saved by fulfill-uk-report) ----

const UK_COMPANY_TYPES: Record<string, string> = {
  ltd: 'Private limited company', plc: 'Public limited company', llp: 'Limited liability partnership',
  'private-unlimited': 'Private unlimited company', 'private-limited-guarant-nsc': 'Private company limited by guarantee without share capital',
  'private-limited-guarant-nsc-limited-exemption': 'Private company limited by guarantee without share capital (exempt from using "Limited")',
  'limited-partnership': 'Limited partnership', 'oversea-company': 'Overseas company', 'registered-overseas-entity': 'Registered overseas entity',
  'charitable-incorporated-organisation': 'Charitable incorporated organisation', 'community-interest-company': 'Community interest company',
  'scottish-partnership': 'Scottish qualifying partnership', 'royal-charter': 'Royal charter company', 'uk-establishment': 'UK establishment',
};
const UK_JURISDICTIONS: Record<string, string> = {
  'england-wales': 'England and Wales', wales: 'Wales', scotland: 'Scotland', 'northern-ireland': 'Northern Ireland',
  'united-kingdom': 'United Kingdom', 'european-union': 'European Union', 'non-eu': 'Outside the European Union',
};
const UK_ACCOUNT_TYPES: Record<string, string> = {
  'total-exemption-full': 'Total exemption (full accounts)', 'total-exemption-small': 'Total exemption (small company)',
  'micro-entity': 'Micro-entity accounts', 'unaudited-abridged': 'Unaudited abridged accounts', 'audit-exemption-subsidiary': 'Audit exemption (subsidiary)',
  'audited-abridged': 'Audited abridged accounts', small: 'Small company accounts', medium: 'Medium company accounts',
  full: 'Full accounts', group: 'Group accounts', dormant: 'Dormant company accounts', null: 'No accounts type available',
};

/** Registry codes such as "corporate-secretary" as plain words. */
export function ukLabel(v: unknown): string {
  const s = clean(v);
  if (!s) return '';
  return humanize(s.replace(/(\d+)-to-(\d+)-percent/g, '$1% to $2%').replace(/(\d+)-percent/g, '$1%'))
    .replace(/\bpsc\b/gi, 'PSC').replace(/\bllp\b/gi, 'LLP').replace(/\buk\b/gi, 'UK');
}
const ukAddress = (a: Any) => [a?.care_of, a?.po_box, a?.premises, a?.address_line_1, a?.address_line_2, a?.locality, a?.region, a?.postal_code, a?.country]
  .filter(has).map(clean).join(', ');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ukBorn = (d: Any) => (d?.year ? [MONTHS[Number(d.month) - 1], d.year].filter(has).join(' ') : '');
const natRes = (nat: unknown, res: unknown) => [clean(nat), has(res) ? `(resident in ${clean(res)})` : ''].filter(Boolean).join(' ');
const yesNo = (v: unknown) => (v === true ? 'Yes' : v === false ? 'No' : '');

/** One readable line per filing, e.g. "Accounts — Total exemption (full accounts), made up to 31/12/2025". */
export function ukFilingText(f: Any): string {
  const v = f?.description_values ?? {};
  const d = clean(f?.description);
  if (!d || d === 'legacy' || d === 'miscellaneous') return clean(v.description) || ukLabel(f?.category) || clean(f?.type);
  let text: string;
  const accounts = d.match(/^accounts-with-accounts-type-(.+)$/);
  if (accounts) text = `Accounts — ${UK_ACCOUNT_TYPES[accounts[1]] ?? ukLabel(accounts[1])}`;
  else text = ukLabel(d.replace(/-with-name(-termination-date|-change-date|-date|-appointment-date)?$/, '').replace(/-company\b/g, ''));
  const extras = [
    has(v.officer_name) ? clean(v.officer_name) : '',
    has(v.psc_name) ? clean(v.psc_name) : '',
    has(v.made_up_date) ? `made up to ${fmtDate(v.made_up_date)}` : '',
    has(v.appointment_date) ? `appointed ${fmtDate(v.appointment_date)}` : '',
    has(v.termination_date) ? `ended ${fmtDate(v.termination_date)}` : '',
    has(v.change_date) ? `effective ${fmtDate(v.change_date)}` : '',
    has(v.charge_number) ? `charge ${clean(v.charge_number)}` : '',
  ].filter(Boolean);
  return extras.length ? `${text}, ${extras.join(', ')}` : text;
}

export function isUkBundle(raw: Any): boolean {
  return raw?.source === 'companies-house-uk' && !!raw?.company && typeof raw.company === 'object';
}

export function buildUkSections(raw: Any): Section[] {
  const c = raw.company ?? {};
  const out: Section[] = [];
  const kv = (pairs: [string, unknown][]) => pairs.map(([k, v]) => [k, clean(v)] as [string, string]).filter(([, v]) => v);
  const type = clean(c.type);

  const overview = kv([
    ['Company name', c.company_name],
    ['Company number', c.company_number],
    ['Status', [ukLabel(c.company_status), ukLabel(c.company_status_detail)].filter(Boolean).join(' — ')],
    ['Company type', UK_COMPANY_TYPES[type] ?? ukLabel(type)],
    ['Jurisdiction', UK_JURISDICTIONS[clean(c.jurisdiction)] ?? ukLabel(c.jurisdiction)],
    ['Incorporated on', fmtDate(c.date_of_creation)],
    ['Dissolved on', fmtDate(c.date_of_cessation)],
    ['Registered office', ukAddress(c.registered_office_address)],
    ['Registered office in dispute', c.registered_office_is_in_dispute === true ? 'Yes' : ''],
    ['Nature of business (SIC codes)', arr(c.sic_codes).map(clean).filter(Boolean).join(', ')],
    ['Registered charges', yesNo(c.has_charges)],
    ['Insolvency history', yesNo(c.has_insolvency_history)],
    ['Report generated', fmtDate(raw.generated_at)],
  ]);
  if (overview.length) out.push({ title: 'Company overview', kv: overview });

  const former = arr(c.previous_company_names).filter((n) => has(n?.name));
  if (former.length) out.push({ title: 'Former names', table: { head: ['Name', 'From', 'To'], widths: [0.6, 0.2, 0.2],
    rows: former.map((n) => [clean(n.name), fmtDate(n.effective_from), fmtDate(n.ceased_on)]) } });

  const acc = c.accounts ?? {};
  const cs = c.confirmation_statement ?? {};
  const lastType = clean(acc.last_accounts?.type);
  const filingStatus = kv([
    ['Last accounts made up to', fmtDate(acc.last_accounts?.made_up_to)],
    ['Last accounts type', lastType ? UK_ACCOUNT_TYPES[lastType] ?? ukLabel(lastType) : ''],
    ['Next accounts made up to', fmtDate(acc.next_made_up_to ?? acc.next_accounts?.period_end_on)],
    ['Next accounts due by', fmtDate(acc.next_due ?? acc.next_accounts?.due_on)],
    ['Accounts overdue', yesNo(acc.overdue)],
    ['Last confirmation statement dated', fmtDate(cs.last_made_up_to)],
    ['Confirmation statement due by', fmtDate(cs.next_due)],
    ['Confirmation statement overdue', yesNo(cs.overdue)],
  ]);
  if (filingStatus.length) out.push({ title: 'Accounts & confirmation statement', kv: filingStatus });

  const officers = arr(raw.officers).filter((o) => has(o?.name));
  // Current officers first, then former ones
  officers.sort((a, b) => Number(has(a.resigned_on)) - Number(has(b.resigned_on)));
  if (officers.length) out.push({ title: 'Directors & officers', table: {
    head: ['Name', 'Role', 'Appointed', 'Resigned', 'Nationality', 'Born'], widths: [0.25, 0.14, 0.13, 0.13, 0.21, 0.14],
    rows: officers.map((o) => [clean(o.name), ukLabel(o.officer_role), fmtDate(o.appointed_on), fmtDate(o.resigned_on),
      natRes(o.nationality, o.country_of_residence), ukBorn(o.date_of_birth)]) },
    note: 'Dates of birth are shown as month and year, as published by Companies House.' });

  const psc = arr(raw.psc).filter((p) => has(p?.name) || has(p?.kind));
  if (psc.length) out.push({ title: 'Persons with significant control', table: {
    head: ['Name', 'Nature of control', 'Notified', 'Ceased', 'Nationality'], widths: [0.22, 0.31, 0.13, 0.13, 0.21],
    rows: psc.map((p) => [clean(p.name) || ukLabel(p.kind), arr(p.natures_of_control).map(ukLabel).filter(Boolean).join('; '),
      fmtDate(p.notified_on), fmtDate(p.ceased_on),
      natRes(p.nationality, clean(p.country_of_residence) || p.identification?.country_registered)]) } });
  else if (raw.psc !== undefined) out.push({ title: 'Persons with significant control', note: 'No persons with significant control are recorded at Companies House for this company.' });

  const charges = arr(raw.charges);
  if (charges.length) out.push({ title: 'Charges', table: {
    head: ['Charge', 'Status', 'Created', 'Satisfied', 'Persons entitled'], widths: [0.28, 0.13, 0.13, 0.13, 0.33],
    rows: charges.map((ch) => [clean(ch.classification?.description) || clean(ch.charge_code) || `Charge ${clean(ch.charge_number)}`,
      ukLabel(ch.status), fmtDate(ch.created_on), fmtDate(ch.satisfied_on), arr(ch.persons_entitled).map((x) => clean(x?.name)).filter(Boolean).join('; ')]) } });
  else if (raw.charges !== undefined) out.push({ title: 'Charges', note: 'No charges are registered against this company.' });

  const filings = arr(raw.filings).filter((f) => has(f?.date));
  if (filings.length) {
    const total = Number(raw.filings_total) || filings.length;
    out.push({ title: 'Filing history', table: { head: ['Date', 'Form', 'Filing'], widths: [0.14, 0.12, 0.74],
      rows: filings.map((f) => [fmtDate(f.date), clean(f.type), ukFilingText(f)]) },
      note: total > filings.length ? `Showing the ${filings.length} most recent of ${total} filings.` : undefined });
  }

  out.push({ title: 'Source', note: 'Data in this report is taken from the UK register of companies kept by Companies House, as held on the date the report was generated.' });
  return out;
}

export function buildSections(raw: Any, canPrint: (v: unknown) => boolean = asciiOnly): Section[] {
  if (isUkBundle(raw)) return buildUkSections(raw);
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
