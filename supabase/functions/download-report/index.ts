import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { renderStructuredReport } from './reportLayout.ts';
import { reportNames } from '../_shared/report-people.ts';
import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFFont } from 'https://esm.sh/pdf-lib@1.17.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Wording mirrors src/lib/reportDisclaimer.tsx — keep both in sync.
const FALLBACK_BRAND = 'Infocredit World';

function buildReportDisclaimerBody(brandName?: string | null): string {
  const brand = brandName?.trim() || FALLBACK_BRAND;
  const year = new Date().getFullYear();
  return [
    `This report was produced by ${brand}, an independent digital service operated by Infocredit Group Ltd, a company registered in the Republic of Cyprus under registration number HE4404.`,
    'The information contained in this report has been compiled from publicly available registry data and other third-party sources believed to be reliable; however, Infocredit Group Ltd makes no representation or warranty, express or implied, as to the accuracy, completeness, timeliness or fitness for any particular purpose of such information.',
    'This report does not constitute legal, financial or professional advice and must not be relied upon as such.',
    `© ${year} Infocredit Group Ltd. All rights reserved. Unauthorised reproduction, distribution or resale of this report is prohibited.`,
  ].join(' ');
}

type CoverDetails = { companyName: string; latinName?: string | null; productName: string; registrationNumber: string | null; meta: string };

// The built-in PDF fonts only cover Western European characters.
const winAnsi = (s: string) => String(s ?? '').replace(/[^\x20-\x7E\xA0-\xFF]/g, '').replace(/\s+/g, ' ').trim();

// A font that also prints Greek and Cyrillic, used for the company name on the cover.
const UNICODE_BOLD_URL = 'https://cdn.jsdelivr.net/gh/notofonts/notofonts.github.io@main/fonts/NotoSans/hinted/ttf/NotoSans-Bold.ttf';
let unicodeBoldBytes: Uint8Array | null = null;
async function embedUnicodeBold(doc: PDFDocument): Promise<PDFFont | null> {
  try {
    if (!unicodeBoldBytes) {
      const res = await fetch(UNICODE_BOLD_URL, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(`font ${res.status}`);
      unicodeBoldBytes = new Uint8Array(await res.arrayBuffer());
    }
    // deno-lint-ignore no-explicit-any
    const mod: any = await import('https://esm.sh/@pdf-lib/fontkit@1.1.1');
    const fontkit = mod.default ?? mod;
    doc.registerFontkit(fontkit);
    return await doc.embedFont(unicodeBoldBytes, { subset: true });
  } catch (e) {
    console.error('[download-report] cover font unavailable, using Latin name', e instanceof Error ? e.message : 'unknown');
    return null;
  }
}

function sanitizeFilename(input: string): string {
  const cleaned = input
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return cleaned || 'report';
}

function drawWordmark(page: PDFPage, font: PDFFont, bold: PDFFont, x: number, y: number, darkSurface = false) {
  const navy = darkSurface ? rgb(1, 1, 1) : rgb(0.063, 0.133, 0.235);
  const cyan = rgb(0, 0.663, 0.91);
  const size = 23;
  page.drawRectangle({ x, y: y + 14.5, width: 5, height: 5, color: cyan });
  page.drawRectangle({ x: x + 1, y, width: 3.2, height: 11.5, color: cyan });
  page.drawText('nfocredit', { x: x + 7, y, size, font, color: navy });
  const prefixWidth = font.widthOfTextAtSize('nfocredit', size);
  page.drawText('world', { x: x + 7 + prefixWidth, y, size, font: bold, color: cyan });
}

/** Adds branded cover/disclaimer pages around the untouched supplier PDF. */
async function brandReportPdf(
  pdfBytes: Uint8Array,
  disclaimer: string,
  details: CoverDetails,
): Promise<Uint8Array> {
  const existing = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const cover = doc.addPage([595.28, 841.89]);
  const coverWidth = cover.getWidth();
  const coverHeight = cover.getHeight();
  const navy = rgb(0.063, 0.133, 0.235);
  const cyan = rgb(0, 0.663, 0.91);
  cover.drawRectangle({ x: 0, y: coverHeight - 132, width: coverWidth, height: 132, color: navy });
  drawWordmark(cover, font, bold, 56, coverHeight - 76, true);
  cover.drawText('Company intelligence, worldwide.', {
    x: 56, y: coverHeight - 101, size: 10, font, color: rgb(0.82, 0.87, 0.93),
  });
  cover.drawText('COMPANY INTELLIGENCE REPORT', {
    x: 56, y: coverHeight - 214, size: 10, font: bold, color: cyan,
  });

  const wrapCover = (text: string, size: number, maxWidth: number, f: PDFFont = bold): string[] => {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
      const candidate = line ? `${line} ${word}` : word;
      if (f.widthOfTextAtSize(candidate, size) > maxWidth && line) {
        lines.push(line);
        line = word;
      } else line = candidate;
    }
    if (line) lines.push(line);
    return lines;
  };

  // Company name: as registered when it can be printed, otherwise in Latin characters.
  const registeredName = String(details.companyName ?? '').replace(/\s+/g, ' ').trim();
  const latinName = winAnsi(details.latinName ?? '');
  let titleFont = bold;
  let title = registeredName;
  let subtitle = '';
  if (winAnsi(registeredName) !== registeredName) {
    const uni = await embedUnicodeBold(doc);
    const set = uni ? new Set(uni.getCharacterSet()) : null;
    if (uni && set && [...registeredName].every((ch) => set.has(ch.codePointAt(0)!))) {
      titleFont = uni;
      subtitle = latinName;
    } else {
      title = latinName || winAnsi(registeredName) || 'Company report';
    }
  }
  const titleSize = title.length > 60 ? 20 : 28;
  let coverY = coverHeight - 260;
  for (const line of wrapCover(title, titleSize, coverWidth - 112, titleFont)) {
    cover.drawText(line, { x: 56, y: coverY, size: titleSize, font: titleFont, color: navy });
    coverY -= titleSize + 8;
  }
  if (subtitle) {
    coverY -= 2;
    for (const line of wrapCover(subtitle, 11, coverWidth - 112, font)) {
      cover.drawText(line, { x: 56, y: coverY, size: 11, font, color: rgb(0.4, 0.44, 0.5) });
      coverY -= 15;
    }
  }
  coverY -= 10;
  details = { ...details, productName: winAnsi(details.productName), registrationNumber: details.registrationNumber ? winAnsi(details.registrationNumber) : null, meta: winAnsi(details.meta) };
  disclaimer = disclaimer.split('\n').map(winAnsi).join('\n');
  cover.drawText(details.productName, { x: 56, y: coverY, size: 15, font, color: rgb(0.25, 0.3, 0.38) });
  coverY -= 30;
  if (details.registrationNumber) {
    cover.drawText(`Registration number: ${details.registrationNumber}`, {
      x: 56, y: coverY, size: 10, font, color: rgb(0.4, 0.44, 0.5),
    });
    coverY -= 18;
  }
  if (details.meta) cover.drawText(details.meta, { x: 56, y: coverY, size: 10, font, color: rgb(0.4, 0.44, 0.5) });
  cover.drawText('Prepared by Infocredit Group Ltd', { x: 56, y: 70, size: 10, font: bold, color: navy });
  cover.drawText('Cyprus company registration HE4404', {
    x: 56, y: 53, size: 9, font, color: rgb(0.4, 0.44, 0.5),
  });

  const originalPages = await doc.copyPages(existing, existing.getPageIndices());
  originalPages.forEach((p) => doc.addPage(p));

  const page = doc.addPage([595.28, 841.89]);
  const margin = 56;
  const maxWidth = page.getWidth() - margin * 2;
  let y = page.getHeight() - 75;

  drawWordmark(page, font, bold, margin, y);
  y -= 52;
  page.drawText('Disclaimer', { x: margin, y, size: 14, font: bold, color: navy });
  y -= 30;

  const wrap = (text: string, size: number): string[] => {
    const lines: string[] = [];
    for (const paragraph of text.split('\n')) {
      let line = '';
      for (const word of paragraph.split(' ')) {
        const candidate = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, size) > maxWidth) {
          if (line) lines.push(line);
          line = word;
        } else {
          line = candidate;
        }
      }
      if (line) lines.push(line);
      lines.push('');
    }
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return lines;
  };

  for (const line of wrap(disclaimer, 9.5)) {
    if (line === '') {
      y -= 8;
      continue;
    }
    page.drawText(line, { x: margin, y, size: 9.5, font, color: rgb(0.2, 0.2, 0.25) });
    y -= 14;
  }

  return doc.save();
}

async function buildJsonReportPdf(
  rawData: unknown,
  disclaimer: string,
  details: CoverDetails,
): Promise<Uint8Array> {
  const body = await renderStructuredReport(rawData, details.productName, details.meta);
  return brandReportPdf(body, disclaimer, details);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const token = url.searchParams.get('token');

    if (!token) {
      return new Response(JSON.stringify({ error: 'token query parameter is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Use service role so the function can read regardless of auth state
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { data: report, error } = await supabase
      .from('generated_reports')
      .select(`
        id, api4all_raw_json, pdf_storage_path, download_expires_at,
        report_type, generated_at,
        order_items:order_item_id(
          id,
          orders:order_id(order_ref),
          companies:company_id(name, reg_no, country_code, tenant_id),
          products:product_id(name, type)
        )
      `)
      .eq('download_token', token)
      .single();

    if (error || !report) {
      return new Response(JSON.stringify({ error: 'Report not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check expiry
    if (report.download_expires_at && new Date(report.download_expires_at) < new Date()) {
      return new Response(
        JSON.stringify({
          error: 'Download link has expired',
          expired_at: report.download_expires_at,
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const orderItem = report.order_items as unknown as {
      orders?: { order_ref: string | null } | null;
      companies?: { name: string; reg_no: string | null; country_code: string; tenant_id: string | null } | null;
      products?: { name: string; type: string } | null;
    } | null;

    let brandName: string | null = null;
    if (orderItem?.companies?.tenant_id) {
      const { data: tenant } = await supabase
        .from('tenants')
        .select('brand_name')
        .eq('id', orderItem.companies.tenant_id)
        .maybeSingle();
      brandName = tenant?.brand_name ?? null;
    }

    const generatedAt = report.generated_at ?? null;
    const orderRef = orderItem?.orders?.order_ref ?? null;
    const latinName = reportNames(report.api4all_raw_json).latinName ?? null;
    const fileCompany = sanitizeFilename(String(orderItem?.companies?.name ?? '')) === 'report' && latinName ? latinName : orderItem?.companies?.name;
    const disclaimer = buildReportDisclaimerBody(brandName);
    const metaParts: string[] = [];
    if (generatedAt) metaParts.push(`Generated: ${new Date(generatedAt).toLocaleDateString('en-GB')}`);
    if (orderRef) metaParts.push(`Order: ${orderRef}`);

    // If there's a PDF in storage, append the disclaimer page and serve the merged file
    if (report.pdf_storage_path) {
      const { data: signedUrl } = await supabase.storage
        .from('reports')
        .createSignedUrl(report.pdf_storage_path, 3600);

      if (signedUrl?.signedUrl) {
        try {
          const pdfRes = await fetch(signedUrl.signedUrl);
          if (pdfRes.ok) {
            const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());
            const fullText = metaParts.length ? `${disclaimer}\n\n${metaParts.join('  ·  ')}` : disclaimer;
            const mergedBytes = await brandReportPdf(pdfBytes, fullText, {
              companyName: orderItem?.companies?.name || 'Company report',
              latinName,
              productName: orderItem?.products?.name || 'Company intelligence report',
              registrationNumber: orderItem?.companies?.reg_no ?? null,
              meta: metaParts.join('  ·  '),
            });
            const base = [fileCompany, orderItem?.products?.name]
              .filter(Boolean)
              .map((s) => sanitizeFilename(String(s)))
              .join('-') || `report-${report.id}`;
            return new Response(mergedBytes, {
              headers: {
                ...corsHeaders,
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename="${base}.pdf"`,
              },
            });
          }
        } catch (pdfErr) {
          console.error('Failed to brand report PDF, falling back to redirect:', pdfErr);
        }
        // Fallback: serve the stored PDF untouched
        return Response.redirect(signedUrl.signedUrl, 302);
      }
    }

    // Reports stored as structured data are rendered as branded PDFs too.
    const fullText = metaParts.length ? `${disclaimer}\n\n${metaParts.join('  ·  ')}` : disclaimer;
    const details = {
      companyName: orderItem?.companies?.name || 'Company report',
      latinName,
      productName: orderItem?.products?.name || 'Company intelligence report',
      registrationNumber: orderItem?.companies?.reg_no ?? null,
      meta: metaParts.join('  ·  '),
    };
    const pdfBytes = await buildJsonReportPdf(report.api4all_raw_json, fullText, details);
    const base = [fileCompany, orderItem?.products?.name]
      .filter(Boolean)
      .map((s) => sanitizeFilename(String(s)))
      .join('-') || `report-${report.id}`;

    return new Response(pdfBytes, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${base}.pdf"`,
      },
    });
  } catch (err) {
    console.error('download-report error:', err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
