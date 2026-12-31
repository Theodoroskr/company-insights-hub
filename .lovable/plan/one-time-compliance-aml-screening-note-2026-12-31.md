# One-time Compliance & AML screening note

## Change
The screening results already show a “Screened on” timestamp. Make this clearer by displaying a short note directly below the result heading:

“One-time screening completed on [screening date]. These results are a snapshot from that date and do not refresh automatically.”

Use the saved screening timestamp, not today's date. Show this completion note only for completed results, not pending or failed attempts. Keep it visible without expanding the detailed results.

## Scope
- Apply to the existing Compliance & AML results panel used on company profiles.
- Preserve existing screening, retry, staff re-run, purchase and access behaviour.
- Do not add refresh controls, scheduled checks or change report downloads.

## Verification
- Check a completed result in the preview on desktop and mobile, including the displayed saved date.
- Check that pending, failed and not-yet-screened states do not claim a completed check.
- Check the latest build result before reporting completion.

## Technical details
Update the timestamp area in `src/components/company/UKComplianceScreeningPanel.tsx`, reusing its existing date formatter and project colour variables. No data or server changes are required.
