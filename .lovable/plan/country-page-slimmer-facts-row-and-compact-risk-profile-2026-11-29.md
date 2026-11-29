# Country page: slimmer facts row and compact risk profile

## Facts row (Region, Currency, ISO code)
- Move it right under the top section, with almost no gap.
- Make it one thin strip, about half its current height: small icon, label and value on one line, thin dividers between the three items, no separate boxes.

## Risk profile
- Less space above the heading and between the cards.
- Smaller cards: less padding, a smaller value line, and the note and source on tighter lines.
- Keep the two rows: three cards on top, two below.

## Technical details
- `src/pages/CountryDashboardPage.tsx` only.
- Facts section: `pt-8` becomes `pt-3`. Swap `FactCard` for a compact inline item (`py-2 px-3`, icon `w-3.5`, label and value on one line) inside a single bordered strip with `divide-x`.
- Risk section: `pt-12` becomes `pt-8`, card grid `gap-4` becomes `gap-3`, `RiskRow` padding `p-4` becomes `p-3`, value `text-sm` becomes `text-[13px]`, spacing between lines tightened.
