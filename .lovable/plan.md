# Show directors and the Latin name on delivered reports

## What happened with Logicom

The supplier delivered both items in the Structure report (order ICG-2026-3642). The app dropped them when displaying the report.

- Directors: the report lists three active board members (Chief Executive Officer, President, Vice President). Each has a term end date of 28 Feb 2029, which is when their current mandate expires. The app treats any end date as "this person has left", so all three were hidden.
- Latin name: the report carries the name in Latin characters ("LOGICOM ANONYMOS EMPORIKI KAI VIOMICHANIKI ETAIREIA ILEKTRONIKON KAI ILEKTROTECHNIKON PROIONTON") and a trade name ("LOGICOM A.E.V.E."). The app never reads those fields.

Two related problems found while checking:

- The AML screening on this order checked 1 entity only (the company). The three directors were skipped for the same end-date reason.
- The PDF download of this report fails, because the cover page cannot print Greek letters.

## Changes

1. Treat an officer as former only when the supplier marks them inactive or their end date is in the past. A future end date means a current mandate. Apply the same rule in the three places that decide it: the company page, the PDF report, and the AML screening.
2. Show the term end date next to current officers as "Term ends 28 Feb 2029" in the page and the PDF, so it is not mistaken for a resignation.
3. Show the Latin name under the company title on the company page and in the dossier summary, plus the trade name when there is one. Add both to the PDF report's company details.
4. Save the Latin name on the company record when a report arrives, so search results and the page title can show it for Greek and other non-Latin registers.
5. Make the PDF cover print Greek (and other non-Latin) names, using the Latin name as a fallback where a character cannot be printed, so the download works.
6. Re-run the AML screening for order ICG-2026-3642 so the three directors are screened. No supplier report is re-ordered and nothing is charged.

## Checks

- Tests for the officer rule: future end date = current, past end date = former, inactive flag = former.
- Open the Logicom page as a buyer and confirm three directors, the Latin name and the trade name appear.
- Download the Logicom PDF and confirm it opens with the directors listed as active.
- Confirm the re-run screening reports four entities screened.

## Technical details

- `src/lib/api4all/normalize.ts`: `active()` becomes `Active !== 0 && (!EndDate || EndDate >= today)`; add `latinName`, `tradeName`, and `termEnds` on officers; read `GeneralInfo[0].NameInLatinCharacters` and `Names[]`.
- `supabase/functions/complyadvantage-screen/index.ts` (line 86) and `supabase/functions/download-report/reportLayout.ts` (lines 105, 110): same date-aware rule, shared through a small helper in `supabase/functions/_shared/`.
- `supabase/functions/download-report/index.ts` `wrapCover`/`brandReportPdf`: standard PDF fonts are WinAnsi only; embed a Unicode font (or fall back to the Latin name) for the cover.
- `src/pages/CompanyProfilePage.tsx` and `DossierSummary`: render Latin and trade names from the normalized report.
- Poller/report storage: write `NameInLatinCharacters` into `companies.raw_source_json` when a report is stored. No schema change.
- Update the AML rule line in AGENTS.md: inactive = `Active === 0` or `EndDate` in the past.

## Optional ideas

- Re-screen other past orders where directors with future term dates were skipped. This needs a list from you first, since each re-run uses a screening.
