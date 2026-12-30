# Sample report page

## Goal
Give visitors a useful sample they can read on the website, using a made-up company and the existing report presentation. No PDF is needed.

## What will change
1. Add the missing `/sample` page so the footer’s **Sample Report** link opens a complete example rather than the not-found page.
2. Use **Asterbridge Trading Ltd (fictional)** with invented registration details, directors, ownership and financial figures. Mark the page **SAMPLE — FICTIONAL DATA**, with a disclaimer that it is not an official registry document or a real credit assessment.
3. Show company identity, directors, ownership, example financial information and an illustrative risk summary in clear sections. Explain that actual coverage varies by country and product; the example does not promise every section in every report.
4. Present the example directly on the page with navy section headings and readable tables. Do not add PDF generation, embedding or download controls.
5. Connect report-related sample buttons on product pages, pricing cards and company pages to this example when no product-specific sample exists. Preserve any product-specific sample supplied later. Do not present this generic company report as an official certificate sample or a sample of unrelated services.

## Technical details
- Add a sample page within the existing page structure and register `/sample` in `src/App.tsx`.
- Keep fictional sample data separate from real company and purchase records. No database schema change or supplier requests are needed.
- Use a shared sample-link resolver for eligible company report products, retaining `sample_pdf_url` as the preferred destination.
- Render the example as normal page content. Keep real report generation and paid access checks unchanged.
- Use **View sample report** wording for links to this page rather than download wording. Preserve existing product-specific sample links.
- Follow existing tenant colours and page layout; the example is available on both active sites.

## Verification
- Check `/sample` and the footer link in the running app on desktop and mobile.
- Exercise sample links on a report product page, pricing and a company page, including preservation of a supplied product-specific sample.
- Check that the example sections are populated, readable on mobile and clearly marked as fictional.
- Test sample-link eligibility so certificates and unrelated services do not inherit the company-report example.
- Confirm build checks and relevant tests pass.

## Scope boundaries
No PDF creation or download. No changes to prices, checkout, paid report access, fulfilment, country sites or unrelated navigation. The sample uses invented data only. Publishing will be needed for the new page to appear on the live site.
