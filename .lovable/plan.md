# Clean, readable report download

## Cause
When the supplier sends report data without its own PDF (as with Softbot, order ICG-2026-2057), the download prints the raw data dump word for word in code-style text, with brackets, quotes and field names like "ICGId".

## What the customer will get instead
A properly laid out branded report, same cover and disclaimer as now, with clear sections:

1. **Company overview**: name, registration number, status, legal form, registration date, registered address, last registry update.
2. **Former names**: name, from and to dates.
3. **Business activities**: code, classification and description, plus the source note.
4. **Share capital**: currency, authorised, issued and paid-up capital, nominal value.
5. **Directors & officers**: name, role, appointment and end dates, active or former.
6. **Shareholders**: name, shares and percentage, where provided.
7. **Charges / mortgages, key dates, other info**: shown only when present.

Rules:
- Empty fields and empty sections are left out. No "—" filler and no blank tables.
- Dates are shown as DD/MM/YYYY, and amounts with thousands separators.
- Each page has the Infocredit World header, the report name, the page number "Page X of Y" and the order number.
- Long tables carry over to the next page and repeat their headings.
- Any extra supplier fields not mapped above go into a final "Additional registry data" section as label: value lines, never raw code.
- UK reports and supplier-PDF reports stay as they are.

## Technical details
- `supabase/functions/download-report/index.ts`: replace `buildJsonReportPdf` with a structured renderer (pdf-lib, Helvetica and Helvetica-Bold, navy section bars, zebra tables, word-wrapped cells). Unwrap `Company[0]` the same way the screening and profile mapping do (GeneralInfo, Names, Activities, Capitals, Administrators, Shareholders, Charges, CompanyDates).
- A generic flattener turns unknown nested values into readable "Label: value" lines (camelCase becomes words).
- Redeploy the function, then download ICG-2026-2057 and check the PDF text and its page layout.
