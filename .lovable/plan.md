# Sample report page and PDF

## Goal
Give visitors a useful sample they can read and download, using a made-up company and the existing report presentation.

## What will change
1. Add the missing `/sample` page so the footer’s **Sample Report** link opens a complete example rather than the not-found page.
2. Use **Asterbridge Trading Ltd (fictional)** with invented registration details, directors, ownership and financial figures. Mark the page and every PDF page **SAMPLE — FICTIONAL DATA**, with a disclaimer that it is not an official registry document or a real credit assessment.
3. Show company identity, directors, ownership, example financial information and an illustrative risk summary in clear sections. Explain that actual coverage varies by country and product; the example does not promise every section in every report.
4. Provide a working **Download sample PDF** button. Match the navy headings, sectioned tables, fonts and page numbering of the real report PDF.
5. Connect report-related sample buttons on product pages, pricing cards and company pages to this example when no product-specific sample exists. Preserve any product-specific sample supplied later. Do not present this generic company report as an official certificate sample or a sample of unrelated services.

## Technical details
- Add a sample page within the existing page structure and register `/sample` in `src/App.tsx`.
- Keep fictional sample data separate from real company and purchase records. No database schema change or supplier requests are needed.
- Use a shared sample-link resolver for eligible company report products, retaining `sample_pdf_url` as the preferred destination.
- Prebuild the PDF from fixed fictional data using the existing structured report renderer where practical. Keep real report generation and paid access checks unchanged.
- Serve the fixed PDF from `public/downloads/` with a same-origin download link. Render the web example as normal page content rather than relying on an embedded PDF viewer.
- Follow existing tenant colours and page layout; the example is available on both active sites.

## Verification
- Check `/sample` and the footer link in the running app on desktop and mobile.
- Exercise sample links on a report product page, pricing and a company page, including preservation of a supplied product-specific sample.
- Click the PDF download in the browser and confirm a non-empty, readable PDF is saved.
- Render every PDF page to images and check text wrapping, tables, page breaks, fonts and sample labels.
- Test sample-link eligibility so certificates and unrelated services do not inherit the company-report example.
- Confirm build checks and relevant tests pass.

## Scope boundaries
No changes to prices, checkout, paid report access, fulfilment, country sites or unrelated navigation. The sample uses invented data only. Publishing will be needed for the new page and download to appear on the live site.
